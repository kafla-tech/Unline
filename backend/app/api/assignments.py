from datetime import datetime, timezone
from pathlib import Path
from typing import Optional
import uuid

from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile, status
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.database.session import get_academic_db
from app.models.academic import (
    Assignment,
    AssignmentStatus,
    FileAsset,
    Grade,
    Group,
    NotificationType,
    Semester,
    Student,
    Subject,
    Submission,
    Teacher,
    TeacherSubject,
    TeachingAssignment,
)
from app.models.auth import User, UserRole
from app.security.deps import get_client_ip, get_current_user, require_roles
from app.services.audit import log_audit_event
from app.services.notifications import create_notification, notify_group_students
from app.services.schedule import compute_letter_grade

router = APIRouter(tags=["Assignments & Files"])

ALLOWED_MIME_TYPES = {
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.ms-powerpoint",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "application/zip",
    "text/plain",
    "image/png",
    "image/jpeg",
    "image/webp",
}


class AssignmentCreateIn(BaseModel):
    subject_id: uuid.UUID
    group_id: uuid.UUID
    title: str = Field(..., min_length=3, max_length=200)
    description: str = Field(..., min_length=3)
    due_at: datetime
    max_score: float = Field(default=100.0, gt=0, le=1000)
    attachment_file_id: Optional[uuid.UUID] = None


class SubmissionCreateIn(BaseModel):
    answer_text: Optional[str] = None
    file_asset_id: Optional[uuid.UUID] = None


class SubmissionReviewIn(BaseModel):
    student_id: uuid.UUID
    score: float = Field(..., ge=0, le=1000)
    teacher_comment: Optional[str] = None


@router.post("/files/upload", status_code=status.HTTP_201_CREATED)
async def upload_file(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_academic_db),
):
    settings = get_settings()
    if file.content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(status_code=400, detail=f"Unsupported file MIME type: {file.content_type}")

    data = await file.read()
    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    if len(data) > max_bytes:
        raise HTTPException(status_code=413, detail=f"File exceeds max size of {settings.MAX_UPLOAD_SIZE_MB} MB")

    ext = Path(file.filename or "file.bin").suffix[:12]
    stored_name = f"{uuid.uuid4().hex}{ext}"
    dest = settings.storage_path / stored_name
    dest.write_bytes(data)

    asset = FileAsset(
        uploaded_by_auth_user_id=current_user.id,
        original_filename=(file.filename or "attachment")[:255],
        stored_filename=stored_name,
        mime_type=file.content_type or "application/octet-stream",
        size_bytes=len(data),
    )
    db.add(asset)
    db.commit()
    db.refresh(asset)
    return {
        "id": str(asset.id),
        "original_filename": asset.original_filename,
        "mime_type": asset.mime_type,
        "size_bytes": asset.size_bytes,
    }


@router.get("/files/{file_id}")
def download_file(
    file_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_academic_db),
):
    asset = db.query(FileAsset).filter(FileAsset.id == file_id).first()
    if not asset:
        raise HTTPException(status_code=404, detail="File not found")

    # Students cannot download another student's private submission file
    if current_user.role == UserRole.STUDENT:
        sub = db.query(Submission).filter(Submission.file_asset_id == asset.id).first()
        if sub:
            st = db.query(Student).filter(Student.auth_user_id == current_user.id).first()
            if not st or sub.student_id != st.id:
                raise HTTPException(status_code=403, detail="Access denied to this file")

    path = get_settings().storage_path / asset.stored_filename
    if not path.exists():
        raise HTTPException(status_code=404, detail="Stored file missing")
    return FileResponse(path=str(path), media_type=asset.mime_type, filename=asset.original_filename)


@router.get("/assignments")
def list_assignments(
    group_id: Optional[uuid.UUID] = None,
    subject_id: Optional[uuid.UUID] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_academic_db),
):
    q = db.query(Assignment)
    student_obj = None

    if current_user.role == UserRole.STUDENT:
        student_obj = db.query(Student).filter(Student.auth_user_id == current_user.id).first()
        if not student_obj or not student_obj.current_group_id:
            return []
        q = q.filter(Assignment.group_id == student_obj.current_group_id)
    elif current_user.role == UserRole.TEACHER:
        tc = db.query(Teacher).filter(Teacher.auth_user_id == current_user.id).first()
        if not tc:
            return []
        q = q.filter(Assignment.teacher_id == tc.id)
        if group_id:
            q = q.filter(Assignment.group_id == group_id)
    else:
        if group_id:
            q = q.filter(Assignment.group_id == group_id)

    if subject_id:
        q = q.filter(Assignment.subject_id == subject_id)

    assignments = q.order_by(Assignment.due_at.asc()).all()
    now = datetime.now(timezone.utc)
    result = []
    for a in assignments:
        subj = db.query(Subject).filter(Subject.id == a.subject_id).first()
        grp = db.query(Group).filter(Group.id == a.group_id).first()
        tc = db.query(Teacher).filter(Teacher.id == a.teacher_id).first()
        sub_count = db.query(Submission).filter(Submission.assignment_id == a.id).count()

        my_sub = None
        due = a.due_at.replace(tzinfo=timezone.utc) if a.due_at.tzinfo is None else a.due_at
        derived_status = AssignmentStatus.OVERDUE.value if due < now else AssignmentStatus.NEW.value

        if student_obj:
            sub = (
                db.query(Submission)
                .filter(Submission.assignment_id == a.id, Submission.student_id == student_obj.id)
                .first()
            )
            if sub:
                derived_status = sub.status.value
                my_sub = {
                    "id": str(sub.id),
                    "answer_text": sub.answer_text,
                    "file_asset_id": str(sub.file_asset_id) if sub.file_asset_id else None,
                    "status": sub.status.value,
                    "score": sub.score,
                    "teacher_comment": sub.teacher_comment,
                    "submitted_at": sub.submitted_at.isoformat(),
                }
        else:
            subs_for_a = db.query(Submission).filter(Submission.assignment_id == a.id).all()
            pending_review = sum(1 for s in subs_for_a if s.status == AssignmentStatus.SUBMITTED)
            checked_cnt = sum(1 for s in subs_for_a if s.status == AssignmentStatus.CHECKED)
            total_grp_students = db.query(Student).filter(Student.current_group_id == a.group_id).count()
            if pending_review > 0:
                derived_status = AssignmentStatus.SUBMITTED.value
            elif checked_cnt > 0 and (total_grp_students == 0 or checked_cnt >= total_grp_students):
                derived_status = AssignmentStatus.CHECKED.value

        result.append({
            "id": str(a.id),
            "subject_id": str(a.subject_id),
            "subject_name": subj.name if subj else "",
            "subject_color": subj.color_hex if subj else "#3DDC97",
            "group_id": str(a.group_id),
            "group_name": grp.name if grp else "",
            "teacher_id": str(a.teacher_id),
            "teacher_name": tc.profile.full_name if (tc and tc.profile) else "",
            "title": a.title,
            "description": a.description,
            "due_at": a.due_at.isoformat(),
            "max_score": a.max_score,
            "attachment_file_id": str(a.attachment_file_id) if a.attachment_file_id else None,
            "status": derived_status,
            "submissions_count": sub_count,
            "my_submission": my_sub,
            "created_at": a.created_at.isoformat(),
        })
    return result


@router.post("/assignments", status_code=status.HTTP_201_CREATED)
def create_assignment(
    payload: AssignmentCreateIn,
    request: Request,
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.TEACHER)),
    db: Session = Depends(get_academic_db),
):
    if current_user.role == UserRole.TEACHER:
        tc = db.query(Teacher).filter(Teacher.auth_user_id == current_user.id).first()
        if not tc:
            raise HTTPException(status_code=403, detail="Teacher profile not found")
        assigned = (
            db.query(TeachingAssignment)
            .filter(
                TeachingAssignment.teacher_id == tc.id,
                TeachingAssignment.group_id == payload.group_id,
                TeachingAssignment.subject_id == payload.subject_id,
            )
            .first()
        )
        if not assigned:
            teaches_group = (
                db.query(TeachingAssignment)
                .filter(
                    TeachingAssignment.teacher_id == tc.id,
                    TeachingAssignment.group_id == payload.group_id,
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
                raise HTTPException(status_code=403, detail="You are not assigned to this group and subject")
        teacher_id = tc.id
    else:
        tc = db.query(Teacher).first()
        if not tc:
            raise HTTPException(status_code=400, detail="No teacher exists")
        teacher_id = tc.id

    active_sem = db.query(Semester).filter(Semester.is_active.is_(True)).first()
    obj = Assignment(
        subject_id=payload.subject_id,
        group_id=payload.group_id,
        teacher_id=teacher_id,
        semester_id=active_sem.id if active_sem else None,
        title=payload.title,
        description=payload.description,
        due_at=payload.due_at,
        max_score=payload.max_score,
        attachment_file_id=payload.attachment_file_id,
    )
    db.add(obj)
    db.commit()
    db.refresh(obj)

    notify_group_students(
        db,
        group_id=payload.group_id,
        notification_type=NotificationType.ASSIGNMENT_PUBLISHED,
        title=f"Новое задание: {payload.title}",
        body=f"Срок сдачи: {payload.due_at.strftime('%d.%m.%Y %H:%M')}",
        related_entity_type="ASSIGNMENT",
        related_entity_id=obj.id,
    )

    log_audit_event(
        db,
        actor_auth_user_id=current_user.id,
        actor_username=current_user.username,
        action="ASSIGNMENT_CREATED",
        entity_type="ASSIGNMENT",
        entity_id=obj.id,
        new_values={"title": obj.title, "group_id": str(obj.group_id)},
        ip_address=get_client_ip(request),
    )
    return {"id": str(obj.id), "title": obj.title, "due_at": obj.due_at.isoformat()}


@router.post("/assignments/{assignment_id}/submit", status_code=status.HTTP_201_CREATED)
def submit_assignment(
    assignment_id: uuid.UUID,
    payload: SubmissionCreateIn,
    current_user: User = Depends(require_roles(UserRole.STUDENT)),
    db: Session = Depends(get_academic_db),
):
    student = db.query(Student).filter(Student.auth_user_id == current_user.id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student profile not found")

    assignment = db.query(Assignment).filter(Assignment.id == assignment_id).first()
    if not assignment:
        raise HTTPException(status_code=404, detail="Assignment not found")
    if assignment.group_id != student.current_group_id:
        raise HTTPException(status_code=403, detail="This assignment is not for your group")

    sub = (
        db.query(Submission)
        .filter(Submission.assignment_id == assignment.id, Submission.student_id == student.id)
        .first()
    )
    if sub:
        sub.answer_text = payload.answer_text
        if payload.file_asset_id:
            sub.file_asset_id = payload.file_asset_id
        sub.status = AssignmentStatus.SUBMITTED
        sub.submitted_at = datetime.now(timezone.utc)
    else:
        sub = Submission(
            assignment_id=assignment.id,
            student_id=student.id,
            answer_text=payload.answer_text,
            file_asset_id=payload.file_asset_id,
            status=AssignmentStatus.SUBMITTED,
        )
        db.add(sub)
    db.commit()
    db.refresh(sub)
    return {"id": str(sub.id), "status": sub.status.value, "submitted_at": sub.submitted_at.isoformat()}


@router.get("/assignments/{assignment_id}/submissions")
def list_submissions(
    assignment_id: uuid.UUID,
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.TEACHER)),
    db: Session = Depends(get_academic_db),
):
    assignment = db.query(Assignment).filter(Assignment.id == assignment_id).first()
    if not assignment:
        raise HTTPException(status_code=404, detail="Assignment not found")
    if current_user.role == UserRole.TEACHER:
        tc = db.query(Teacher).filter(Teacher.auth_user_id == current_user.id).first()
        if not tc or assignment.teacher_id != tc.id:
            raise HTTPException(status_code=403, detail="Cannot view submissions for another teacher's assignment")

    subs = db.query(Submission).filter(Submission.assignment_id == assignment_id).all()
    sub_by_student = {s.student_id: s for s in subs}
    group_students = (
        db.query(Student)
        .filter(Student.current_group_id == assignment.group_id)
        .all()
    )

    rows = []
    seen_ids: set[uuid.UUID] = set()
    for st in group_students:
        seen_ids.add(st.id)
        s = sub_by_student.get(st.id)
        rows.append(
            {
                "id": str(s.id) if s else f"pending-{st.id}",
                "student_id": str(st.id),
                "student_name": st.profile.full_name if st.profile else st.student_card_number,
                "answer_text": s.answer_text if s else None,
                "file_asset_id": str(s.file_asset_id) if (s and s.file_asset_id) else None,
                "status": s.status.value if s else "NOT_SUBMITTED",
                "has_submitted": s is not None,
                "score": s.score if s else None,
                "teacher_comment": s.teacher_comment if s else None,
                "submitted_at": s.submitted_at.isoformat() if s else None,
            }
        )

    for s in subs:
        if s.student_id in seen_ids:
            continue
        st = db.query(Student).filter(Student.id == s.student_id).first()
        rows.append(
            {
                "id": str(s.id),
                "student_id": str(s.student_id),
                "student_name": st.profile.full_name if (st and st.profile) else "",
                "answer_text": s.answer_text,
                "file_asset_id": str(s.file_asset_id) if s.file_asset_id else None,
                "status": s.status.value,
                "has_submitted": True,
                "score": s.score,
                "teacher_comment": s.teacher_comment,
                "submitted_at": s.submitted_at.isoformat(),
            }
        )

    order_rank = {"SUBMITTED": 0, "NOT_SUBMITTED": 1, "CHECKED": 2}
    rows.sort(key=lambda r: (order_rank.get(r["status"], 9), r["student_name"]))
    return rows


@router.post("/assignments/{assignment_id}/review")
def review_submission(
    assignment_id: uuid.UUID,
    payload: SubmissionReviewIn,
    request: Request,
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.TEACHER)),
    db: Session = Depends(get_academic_db),
):
    assignment = db.query(Assignment).filter(Assignment.id == assignment_id).first()
    if not assignment:
        raise HTTPException(status_code=404, detail="Assignment not found")

    teacher_id = assignment.teacher_id
    if current_user.role == UserRole.TEACHER:
        tc = db.query(Teacher).filter(Teacher.auth_user_id == current_user.id).first()
        if not tc or assignment.teacher_id != tc.id:
            raise HTTPException(status_code=403, detail="Cannot review another teacher's assignment")
        teacher_id = tc.id

    sub = (
        db.query(Submission)
        .filter(Submission.assignment_id == assignment_id, Submission.student_id == payload.student_id)
        .first()
    )
    if not sub:
        student_check = db.query(Student).filter(Student.id == payload.student_id).first()
        if not student_check:
            raise HTTPException(status_code=404, detail="Student not found")
        sub = Submission(
            assignment_id=assignment_id,
            student_id=payload.student_id,
            answer_text="Сдано на занятии / проверено преподавателем",
            status=AssignmentStatus.CHECKED,
            score=payload.score,
            teacher_comment=payload.teacher_comment,
            reviewed_at=datetime.now(timezone.utc),
            reviewed_by_teacher_id=teacher_id,
        )
        db.add(sub)
        db.flush()
    else:
        sub.score = payload.score
        sub.teacher_comment = payload.teacher_comment
        sub.status = AssignmentStatus.CHECKED
        sub.reviewed_at = datetime.now(timezone.utc)
        sub.reviewed_by_teacher_id = teacher_id

    # Also record grade in journal
    sem_id = assignment.semester_id
    if not sem_id:
        sem = db.query(Semester).filter(Semester.is_active.is_(True)).first() or db.query(Semester).first()
        sem_id = sem.id if sem else None

    if sem_id:
        db.add(
            Grade(
                student_id=payload.student_id,
                subject_id=assignment.subject_id,
                teacher_id=teacher_id,
                semester_id=sem_id,
                assignment_id=assignment.id,
                score=payload.score,
                max_score=assignment.max_score,
                letter_grade=compute_letter_grade(payload.score, assignment.max_score),
                grade_type="ASSIGNMENT",
                comment=payload.teacher_comment,
            )
        )

    student = db.query(Student).filter(Student.id == payload.student_id).first()
    if student:
        create_notification(
            db,
            recipient_auth_user_id=student.auth_user_id,
            notification_type=NotificationType.GRADE_POSTED,
            title=f"Задание проверено: {assignment.title}",
            body=f"Оценка: {payload.score}/{assignment.max_score}. {payload.teacher_comment or ''}".strip(),
            related_entity_type="ASSIGNMENT",
            related_entity_id=assignment.id,
        )

    db.commit()
    log_audit_event(
        db,
        actor_auth_user_id=current_user.id,
        actor_username=current_user.username,
        action="ASSIGNMENT_REVIEWED",
        entity_type="SUBMISSION",
        entity_id=sub.id,
        new_values={"score": payload.score},
        ip_address=get_client_ip(request),
    )
    return {"id": str(sub.id), "status": sub.status.value, "score": sub.score}
