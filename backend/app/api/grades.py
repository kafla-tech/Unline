from datetime import datetime, timezone
from typing import Optional
import uuid

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.database.session import get_academic_db
from app.models.academic import (
    Grade,
    GradeHistory,
    NotificationType,
    Semester,
    Student,
    Subject,
    Teacher,
    TeacherSubject,
    TeachingAssignment,
)
from app.models.auth import User, UserRole
from app.security.deps import get_client_ip, get_current_user, require_roles
from app.services.audit import log_audit_event
from app.services.notifications import create_notification
from app.services.schedule import compute_letter_grade

router = APIRouter(prefix="/grades", tags=["Grades & Electronic Journal"])


class GradeCreateIn(BaseModel):
    student_id: uuid.UUID
    subject_id: uuid.UUID
    semester_id: Optional[uuid.UUID] = None
    assignment_id: Optional[uuid.UUID] = None
    score: float = Field(..., ge=0, le=1000)
    max_score: float = Field(default=100.0, gt=0, le=1000)
    grade_type: str = Field(default="REGULAR", max_length=48)
    comment: Optional[str] = Field(default=None, max_length=1000)
    graded_at: Optional[datetime] = None


class GradeUpdateIn(BaseModel):
    score: Optional[float] = Field(default=None, ge=0, le=1000)
    max_score: Optional[float] = Field(default=None, gt=0, le=1000)
    comment: Optional[str] = Field(default=None, max_length=1000)


def _serialize_grade(g: Grade, db: Session) -> dict:
    student = db.query(Student).filter(Student.id == g.student_id).first()
    subject = db.query(Subject).filter(Subject.id == g.subject_id).first()
    teacher = db.query(Teacher).filter(Teacher.id == g.teacher_id).first()
    semester = db.query(Semester).filter(Semester.id == g.semester_id).first()
    return {
        "id": str(g.id),
        "student_id": str(g.student_id),
        "student_name": student.profile.full_name if (student and student.profile) else "",
        "group_name": student.group.name if (student and student.group) else "",
        "subject_id": str(g.subject_id),
        "subject_name": subject.name if subject else "",
        "subject_color": subject.color_hex if subject else "#3DDC97",
        "teacher_id": str(g.teacher_id),
        "teacher_name": teacher.profile.full_name if (teacher and teacher.profile) else "",
        "semester_id": str(g.semester_id),
        "semester_name": semester.name if semester else "",
        "assignment_id": str(g.assignment_id) if g.assignment_id else None,
        "score": g.score,
        "max_score": g.max_score,
        "percentage": round((g.score / g.max_score) * 100.0, 2) if g.max_score > 0 else 0.0,
        "letter_grade": g.letter_grade or compute_letter_grade(g.score, g.max_score),
        "grade_type": g.grade_type,
        "comment": g.comment,
        "graded_at": g.graded_at.isoformat(),
    }


@router.get("")
def list_grades(
    student_id: Optional[uuid.UUID] = None,
    subject_id: Optional[uuid.UUID] = None,
    group_id: Optional[uuid.UUID] = None,
    semester_id: Optional[uuid.UUID] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_academic_db),
):
    q = db.query(Grade)

    if current_user.role == UserRole.STUDENT:
        st = db.query(Student).filter(Student.auth_user_id == current_user.id).first()
        if not st:
            return []
        if student_id and student_id != st.id:
            raise HTTPException(status_code=403, detail="Students can only view their own grades")
        q = q.filter(Grade.student_id == st.id)
    elif current_user.role == UserRole.TEACHER:
        tc = db.query(Teacher).filter(Teacher.auth_user_id == current_user.id).first()
        if not tc:
            return []
        allowed_gids = [
            ta.group_id
            for ta in db.query(TeachingAssignment).filter(TeachingAssignment.teacher_id == tc.id).all()
        ]
        allowed_student_ids = [
            s.id for s in db.query(Student).filter(Student.current_group_id.in_(allowed_gids)).all()
        ]
        q = q.filter(Grade.student_id.in_(allowed_student_ids))
        if student_id:
            if student_id not in allowed_student_ids:
                raise HTTPException(status_code=403, detail="Student is not in your assigned groups")
            q = q.filter(Grade.student_id == student_id)
    else:
        if student_id:
            q = q.filter(Grade.student_id == student_id)

    if subject_id:
        q = q.filter(Grade.subject_id == subject_id)
    if semester_id:
        q = q.filter(Grade.semester_id == semester_id)
    if group_id:
        g_student_ids = [s.id for s in db.query(Student).filter(Student.current_group_id == group_id).all()]
        q = q.filter(Grade.student_id.in_(g_student_ids))

    grades = q.order_by(Grade.graded_at.desc()).all()
    return [_serialize_grade(g, db) for g in grades]


@router.get("/{grade_id}")
def get_grade(
    grade_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_academic_db),
):
    g = db.query(Grade).filter(Grade.id == grade_id).first()
    if not g:
        raise HTTPException(status_code=404, detail="Grade not found")
    if current_user.role == UserRole.STUDENT:
        st = db.query(Student).filter(Student.auth_user_id == current_user.id).first()
        if not st or g.student_id != st.id:
            raise HTTPException(status_code=403, detail="Access denied to another student's grade")
    return _serialize_grade(g, db)


@router.post("", status_code=status.HTTP_201_CREATED)
def create_grade(
    payload: GradeCreateIn,
    request: Request,
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.TEACHER)),
    db: Session = Depends(get_academic_db),
):
    student = db.query(Student).filter(Student.id == payload.student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found")

    if current_user.role == UserRole.TEACHER:
        tc = db.query(Teacher).filter(Teacher.auth_user_id == current_user.id).first()
        if not tc:
            raise HTTPException(status_code=403, detail="Teacher profile not found")
        assigned = (
            db.query(TeachingAssignment)
            .filter(
                TeachingAssignment.teacher_id == tc.id,
                TeachingAssignment.group_id == student.current_group_id,
                TeachingAssignment.subject_id == payload.subject_id,
            )
            .first()
        )
        if not assigned:
            teaches_group = (
                db.query(TeachingAssignment)
                .filter(
                    TeachingAssignment.teacher_id == tc.id,
                    TeachingAssignment.group_id == student.current_group_id,
                )
                .first()
            )
            teaches_subject = (
                db.query(TeacherSubject)
                .filter(
                    TeacherSubject.teacher_id == tc.id,
                    TeacherSubject.subject_id == payload.subject_id,
                )
                .first()
            )
            if not (teaches_group and teaches_subject):
                raise HTTPException(status_code=403, detail="You are not assigned to grade this student for this subject")
        teacher_id = tc.id
    else:
        tc = db.query(Teacher).first()
        if not tc:
            raise HTTPException(status_code=400, detail="No teacher record exists")
        teacher_id = tc.id

    semester_id = payload.semester_id
    if not semester_id:
        active_sem = db.query(Semester).filter(Semester.is_active.is_(True)).first() or db.query(Semester).first()
        if not active_sem:
            raise HTTPException(status_code=400, detail="No semester found")
        semester_id = active_sem.id

    letter = compute_letter_grade(payload.score, payload.max_score)
    grade = Grade(
        student_id=payload.student_id,
        subject_id=payload.subject_id,
        teacher_id=teacher_id,
        semester_id=semester_id,
        assignment_id=payload.assignment_id,
        score=payload.score,
        max_score=payload.max_score,
        letter_grade=letter,
        grade_type=payload.grade_type,
        comment=payload.comment,
        graded_at=payload.graded_at or datetime.now(timezone.utc),
    )
    db.add(grade)
    db.flush()

    db.add(
        GradeHistory(
            grade_id=grade.id,
            old_score=None,
            new_score=payload.score,
            old_comment=None,
            new_comment=payload.comment,
            changed_by_auth_id=current_user.id,
        )
    )

    subj = db.query(Subject).filter(Subject.id == payload.subject_id).first()
    create_notification(
        db,
        recipient_auth_user_id=student.auth_user_id,
        notification_type=NotificationType.GRADE_POSTED,
        title=f"Новая оценка: {subj.name if subj else 'Предмет'}",
        body=f"Выставлена оценка {payload.score}/{payload.max_score} ({letter}).",
        related_entity_type="GRADE",
        related_entity_id=grade.id,
    )
    db.commit()
    db.refresh(grade)

    log_audit_event(
        db,
        actor_auth_user_id=current_user.id,
        actor_username=current_user.username,
        action="GRADE_CREATED",
        entity_type="GRADE",
        entity_id=grade.id,
        new_values={"student_id": str(student.id), "score": grade.score, "letter": letter},
        ip_address=get_client_ip(request),
    )
    return _serialize_grade(grade, db)


@router.patch("/{grade_id}")
def update_grade(
    grade_id: uuid.UUID,
    payload: GradeUpdateIn,
    request: Request,
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.TEACHER)),
    db: Session = Depends(get_academic_db),
):
    grade = db.query(Grade).filter(Grade.id == grade_id).first()
    if not grade:
        raise HTTPException(status_code=404, detail="Grade not found")

    if current_user.role == UserRole.TEACHER:
        tc = db.query(Teacher).filter(Teacher.auth_user_id == current_user.id).first()
        if not tc or grade.teacher_id != tc.id:
            raise HTTPException(status_code=403, detail="Cannot edit another teacher's grade")

    old_score = grade.score
    old_comment = grade.comment

    if payload.score is not None:
        grade.score = payload.score
    if payload.max_score is not None:
        grade.max_score = payload.max_score
    if payload.comment is not None:
        grade.comment = payload.comment
    grade.letter_grade = compute_letter_grade(grade.score, grade.max_score)

    db.add(
        GradeHistory(
            grade_id=grade.id,
            old_score=old_score,
            new_score=grade.score,
            old_comment=old_comment,
            new_comment=grade.comment,
            changed_by_auth_id=current_user.id,
        )
    )
    db.commit()
    db.refresh(grade)

    log_audit_event(
        db,
        actor_auth_user_id=current_user.id,
        actor_username=current_user.username,
        action="GRADE_UPDATED",
        entity_type="GRADE",
        entity_id=grade.id,
        old_values={"score": old_score, "comment": old_comment},
        new_values={"score": grade.score, "comment": grade.comment},
        ip_address=get_client_ip(request),
    )
    return _serialize_grade(grade, db)


@router.get("/{grade_id}/history")
def get_grade_history(
    grade_id: uuid.UUID,
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.TEACHER)),
    db: Session = Depends(get_academic_db),
):
    items = db.query(GradeHistory).filter(GradeHistory.grade_id == grade_id).order_by(GradeHistory.changed_at.desc()).all()
    return [
        {
            "id": str(h.id),
            "old_score": h.old_score,
            "new_score": h.new_score,
            "old_comment": h.old_comment,
            "new_comment": h.new_comment,
            "changed_by_auth_id": str(h.changed_by_auth_id),
            "changed_at": h.changed_at.isoformat(),
        }
        for h in items
    ]
