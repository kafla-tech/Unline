from datetime import date, datetime, timedelta, timezone
import secrets
from typing import Optional
import uuid

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.database.session import get_academic_db
from app.models.academic import (
    AttendanceRecord,
    AttendanceSession,
    AttendanceStatus,
    NotificationType,
    ScheduleTemplate,
    Student,
    Teacher,
    TeacherSubject,
)
from app.models.auth import User, UserRole
from app.security.deps import get_client_ip, get_current_user, require_roles
from app.services.audit import log_audit_event
from app.services.notifications import create_notification

router = APIRouter(prefix="/attendance", tags=["Attendance & QR Check-in"])


class AttendanceMarkItem(BaseModel):
    student_id: uuid.UUID
    status: AttendanceStatus
    note: Optional[str] = Field(default=None, max_length=255)


class AttendanceBulkMarkIn(BaseModel):
    schedule_template_id: uuid.UUID
    session_date: date
    records: list[AttendanceMarkItem]


class AttendanceUpdateIn(BaseModel):
    status: AttendanceStatus
    confirmed_by_teacher: Optional[bool] = True
    note: Optional[str] = Field(default=None, max_length=255)


class QrGenerateIn(BaseModel):
    schedule_template_id: uuid.UUID
    session_date: date
    ttl_minutes: int = Field(default=10, ge=1, le=60)


class QrCheckIn(BaseModel):
    qr_token: str = Field(..., min_length=16, max_length=128)


def _teacher_allowed_subject_ids(teacher_id: uuid.UUID, db: Session) -> set[uuid.UUID]:
    return {
        ts.subject_id
        for ts in db.query(TeacherSubject).filter(TeacherSubject.teacher_id == teacher_id).all()
    }


def _teacher_allowed_template_ids(teacher_id: uuid.UUID, db: Session) -> list[uuid.UUID]:
    spec_sids = _teacher_allowed_subject_ids(teacher_id, db)
    templates = db.query(ScheduleTemplate).filter(ScheduleTemplate.teacher_id == teacher_id).all()
    if spec_sids:
        return [t.id for t in templates if t.subject_id in spec_sids]
    return [t.id for t in templates]


def _assert_teacher_owns_template(tc: Optional[Teacher], tpl: Optional[ScheduleTemplate], db: Session) -> None:
    if not tc or not tpl or tpl.teacher_id != tc.id:
        raise HTTPException(
            status_code=403,
            detail="You can only manage attendance for your own subjects",
        )
    spec_sids = _teacher_allowed_subject_ids(tc.id, db)
    if spec_sids and tpl.subject_id not in spec_sids:
        raise HTTPException(
            status_code=403,
            detail="You can only manage attendance for your own subjects",
        )


@router.get("")
def list_attendance(
    student_id: Optional[uuid.UUID] = None,
    schedule_template_id: Optional[uuid.UUID] = None,
    session_date: Optional[date] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_academic_db),
):
    q = db.query(AttendanceRecord).join(AttendanceSession)

    if current_user.role == UserRole.STUDENT:
        st = db.query(Student).filter(Student.auth_user_id == current_user.id).first()
        if not st:
            return []
        if student_id and student_id != st.id:
            raise HTTPException(status_code=403, detail="Students can only view their own attendance")
        q = q.filter(AttendanceRecord.student_id == st.id)
    elif current_user.role == UserRole.TEACHER:
        tc = db.query(Teacher).filter(Teacher.auth_user_id == current_user.id).first()
        if not tc:
            return []
        my_tpl_ids = _teacher_allowed_template_ids(tc.id, db)
        if not my_tpl_ids:
            return []
        q = q.filter(AttendanceSession.schedule_template_id.in_(my_tpl_ids))
        if student_id:
            q = q.filter(AttendanceRecord.student_id == student_id)
    else:
        if student_id:
            q = q.filter(AttendanceRecord.student_id == student_id)

    if schedule_template_id:
        q = q.filter(AttendanceSession.schedule_template_id == schedule_template_id)
    if session_date:
        q = q.filter(AttendanceSession.session_date == session_date)

    records = q.order_by(AttendanceSession.session_date.desc()).all()
    out = []
    for r in records:
        sess = r.session
        tpl = db.query(ScheduleTemplate).filter(ScheduleTemplate.id == sess.schedule_template_id).first()
        st = db.query(Student).filter(Student.id == r.student_id).first()
        out.append({
            "id": str(r.id),
            "session_id": str(r.session_id),
            "schedule_template_id": str(sess.schedule_template_id),
            "session_date": sess.session_date.isoformat(),
            "subject_name": tpl.subject.name if (tpl and tpl.subject) else "",
            "group_name": tpl.group.name if (tpl and tpl.group) else "",
            "student_id": str(r.student_id),
            "student_name": st.profile.full_name if (st and st.profile) else "",
            "status": r.status.value,
            "marked_via_qr": r.marked_via_qr,
            "confirmed_by_teacher": r.confirmed_by_teacher,
            "note": r.note,
            "marked_at": r.marked_at.isoformat(),
        })
    return out


@router.get("/summary")
def get_attendance_summary(
    student_id: Optional[uuid.UUID] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_academic_db),
):
    q = db.query(AttendanceRecord).join(AttendanceSession)
    if current_user.role == UserRole.STUDENT:
        st = db.query(Student).filter(Student.auth_user_id == current_user.id).first()
        if not st:
            return {"total": 0, "present": 0, "absent": 0, "late": 0, "excused": 0, "attendance_rate": 0.0}
        q = q.filter(AttendanceRecord.student_id == st.id)
    elif current_user.role == UserRole.TEACHER:
        tc = db.query(Teacher).filter(Teacher.auth_user_id == current_user.id).first()
        if not tc:
            return {"total": 0, "present": 0, "absent": 0, "late": 0, "excused": 0, "attendance_rate": 100.0}
        my_tpl_ids = _teacher_allowed_template_ids(tc.id, db)
        if not my_tpl_ids:
            return {"total": 0, "present": 0, "absent": 0, "late": 0, "excused": 0, "attendance_rate": 100.0}
        q = q.filter(AttendanceSession.schedule_template_id.in_(my_tpl_ids))
        if student_id:
            q = q.filter(AttendanceRecord.student_id == student_id)
    elif student_id:
        q = q.filter(AttendanceRecord.student_id == student_id)

    records = q.all()
    total = len(records)
    present = sum(1 for r in records if r.status == AttendanceStatus.PRESENT)
    late = sum(1 for r in records if r.status == AttendanceStatus.LATE)
    absent = sum(1 for r in records if r.status == AttendanceStatus.ABSENT)
    excused = sum(1 for r in records if r.status == AttendanceStatus.EXCUSED)
    rate = round(((present + late) / total) * 100.0, 1) if total > 0 else 100.0
    return {
        "total": total,
        "present": present,
        "absent": absent,
        "late": late,
        "excused": excused,
        "attendance_rate": rate,
    }


@router.post("", status_code=status.HTTP_201_CREATED)
def mark_attendance(
    payload: AttendanceBulkMarkIn,
    request: Request,
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.TEACHER)),
    db: Session = Depends(get_academic_db),
):
    tpl = db.query(ScheduleTemplate).filter(ScheduleTemplate.id == payload.schedule_template_id).first()
    if not tpl:
        raise HTTPException(status_code=404, detail="Schedule entry not found")

    if current_user.role == UserRole.TEACHER:
        tc = db.query(Teacher).filter(Teacher.auth_user_id == current_user.id).first()
        _assert_teacher_owns_template(tc, tpl, db)
        teacher_id = tc.id
    else:
        teacher_id = tpl.teacher_id

    session = (
        db.query(AttendanceSession)
        .filter(
            AttendanceSession.schedule_template_id == tpl.id,
            AttendanceSession.session_date == payload.session_date,
        )
        .first()
    )
    if not session:
        session = AttendanceSession(
            schedule_template_id=tpl.id,
            session_date=payload.session_date,
            opened_by_teacher_id=teacher_id,
        )
        db.add(session)
        db.flush()

    saved = 0
    for item in payload.records:
        st = db.query(Student).filter(Student.id == item.student_id).first()
        if not st or st.current_group_id != tpl.group_id:
            continue
        rec = (
            db.query(AttendanceRecord)
            .filter(AttendanceRecord.session_id == session.id, AttendanceRecord.student_id == item.student_id)
            .first()
        )
        if rec:
            rec.status = item.status
            rec.note = item.note
            rec.confirmed_by_teacher = True
            rec.marked_by_auth_id = current_user.id
        else:
            rec = AttendanceRecord(
                session_id=session.id,
                student_id=item.student_id,
                status=item.status,
                note=item.note,
                marked_via_qr=False,
                confirmed_by_teacher=True,
                marked_by_auth_id=current_user.id,
            )
            db.add(rec)
        if item.status == AttendanceStatus.ABSENT:
            create_notification(
                db,
                recipient_auth_user_id=st.auth_user_id,
                notification_type=NotificationType.ATTENDANCE_UPDATED,
                title="Обновление посещаемости",
                body=f"Отмечен пропуск по предмету {tpl.subject.name if tpl.subject else ''} ({payload.session_date.isoformat()}).",
                related_entity_type="ATTENDANCE",
                related_entity_id=session.id,
            )
        saved += 1

    db.commit()
    log_audit_event(
        db,
        actor_auth_user_id=current_user.id,
        actor_username=current_user.username,
        action="ATTENDANCE_MARKED",
        entity_type="ATTENDANCE_SESSION",
        entity_id=session.id,
        new_values={"count": saved, "date": payload.session_date.isoformat()},
        ip_address=get_client_ip(request),
    )
    return {"session_id": str(session.id), "saved_records": saved}


@router.patch("/{record_id}")
def update_attendance_record(
    record_id: uuid.UUID,
    payload: AttendanceUpdateIn,
    request: Request,
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.TEACHER)),
    db: Session = Depends(get_academic_db),
):
    rec = db.query(AttendanceRecord).filter(AttendanceRecord.id == record_id).first()
    if not rec:
        raise HTTPException(status_code=404, detail="Attendance record not found")

    if current_user.role == UserRole.TEACHER:
        tc = db.query(Teacher).filter(Teacher.auth_user_id == current_user.id).first()
        sess = rec.session
        tpl = (
            db.query(ScheduleTemplate).filter(ScheduleTemplate.id == sess.schedule_template_id).first()
            if sess
            else None
        )
        _assert_teacher_owns_template(tc, tpl, db)

    old_status = rec.status.value
    rec.status = payload.status
    if payload.confirmed_by_teacher is not None:
        rec.confirmed_by_teacher = payload.confirmed_by_teacher
    if payload.note is not None:
        rec.note = payload.note
    db.commit()

    log_audit_event(
        db,
        actor_auth_user_id=current_user.id,
        actor_username=current_user.username,
        action="ATTENDANCE_UPDATED",
        entity_type="ATTENDANCE_RECORD",
        entity_id=rec.id,
        old_values={"status": old_status},
        new_values={"status": rec.status.value},
        ip_address=get_client_ip(request),
    )
    return {"id": str(rec.id), "status": rec.status.value, "confirmed_by_teacher": rec.confirmed_by_teacher}


@router.post("/qr/generate")
def generate_qr_code(
    payload: QrGenerateIn,
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.TEACHER)),
    db: Session = Depends(get_academic_db),
):
    tpl = db.query(ScheduleTemplate).filter(ScheduleTemplate.id == payload.schedule_template_id).first()
    if not tpl:
        raise HTTPException(status_code=404, detail="Schedule entry not found")

    if current_user.role == UserRole.TEACHER:
        tc = db.query(Teacher).filter(Teacher.auth_user_id == current_user.id).first()
        _assert_teacher_owns_template(tc, tpl, db)
        teacher_id = tc.id
    else:
        teacher_id = tpl.teacher_id

    session = (
        db.query(AttendanceSession)
        .filter(
            AttendanceSession.schedule_template_id == tpl.id,
            AttendanceSession.session_date == payload.session_date,
        )
        .first()
    )
    if not session:
        session = AttendanceSession(
            schedule_template_id=tpl.id,
            session_date=payload.session_date,
            opened_by_teacher_id=teacher_id,
        )
        db.add(session)

    token = f"UNILINE-QR-{secrets.token_urlsafe(24)}"
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=payload.ttl_minutes)
    session.qr_token = token
    session.qr_expires_at = expires_at
    db.commit()
    db.refresh(session)

    return {
        "session_id": str(session.id),
        "qr_token": token,
        "expires_at": expires_at.isoformat(),
        "ttl_minutes": payload.ttl_minutes,
    }


@router.post("/qr/check-in")
def qr_check_in(
    payload: QrCheckIn,
    current_user: User = Depends(require_roles(UserRole.STUDENT)),
    db: Session = Depends(get_academic_db),
):
    student = db.query(Student).filter(Student.auth_user_id == current_user.id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student profile not found")

    session = db.query(AttendanceSession).filter(AttendanceSession.qr_token == payload.qr_token).first()
    if not session:
        raise HTTPException(status_code=404, detail="Invalid QR code")

    now = datetime.now(timezone.utc)
    exp = session.qr_expires_at
    if exp and exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)
    if not exp or exp < now or session.is_closed:
        raise HTTPException(status_code=410, detail="QR code has expired")

    tpl = db.query(ScheduleTemplate).filter(ScheduleTemplate.id == session.schedule_template_id).first()
    if not tpl or student.current_group_id != tpl.group_id:
        raise HTTPException(status_code=403, detail="You do not belong to the group for this class")

    existing = (
        db.query(AttendanceRecord)
        .filter(AttendanceRecord.session_id == session.id, AttendanceRecord.student_id == student.id)
        .first()
    )
    if existing:
        raise HTTPException(status_code=409, detail="Attendance already recorded for this session")

    rec = AttendanceRecord(
        session_id=session.id,
        student_id=student.id,
        status=AttendanceStatus.PRESENT,
        marked_via_qr=True,
        confirmed_by_teacher=False,  # Teacher can confirm or correct
        marked_by_auth_id=current_user.id,
    )
    db.add(rec)
    db.commit()
    return {
        "message": "Checked in successfully via QR",
        "record_id": str(rec.id),
        "status": rec.status.value,
        "confirmed_by_teacher": rec.confirmed_by_teacher,
    }
