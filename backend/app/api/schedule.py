from datetime import date, datetime, time, timedelta
from typing import Optional
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from fpdf import FPDF
from icalendar import Calendar, Event
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.database.session import get_academic_db
from app.models.academic import (
    Classroom,
    ClassroomType,
    Group,
    LessonType,
    NotificationType,
    ScheduleException,
    ScheduleExceptionType,
    ScheduleTemplate,
    Semester,
    Student,
    Subject,
    Teacher,
    TeacherSubject,
    TeachingAssignment,
    WeekParity,
)
from app.models.auth import User, UserRole
from app.security.deps import get_client_ip, get_current_user, require_roles
from app.services.audit import log_audit_event
from app.services.notifications import notify_group_students
from app.services.schedule import check_schedule_conflicts, find_free_classrooms

router = APIRouter(prefix="/schedule", tags=["Smart Schedule"])


class ScheduleCreateIn(BaseModel):
    semester_id: uuid.UUID
    subject_id: uuid.UUID
    group_id: uuid.UUID
    teacher_id: uuid.UUID
    classroom_id: uuid.UUID
    day_of_week: int = Field(..., ge=1, le=6)
    start_time: time
    end_time: time
    lesson_type: LessonType = LessonType.LECTURE
    week_parity: WeekParity = WeekParity.ALL
    effective_from: date
    effective_to: date
    description: Optional[str] = None


class ScheduleUpdateIn(BaseModel):
    classroom_id: Optional[uuid.UUID] = None
    teacher_id: Optional[uuid.UUID] = None
    day_of_week: Optional[int] = Field(default=None, ge=1, le=6)
    start_time: Optional[time] = None
    end_time: Optional[time] = None
    lesson_type: Optional[LessonType] = None
    week_parity: Optional[WeekParity] = None
    description: Optional[str] = None


class ScheduleExceptionIn(BaseModel):
    original_date: date
    exception_type: ScheduleExceptionType
    new_date: Optional[date] = None
    new_start_time: Optional[time] = None
    new_end_time: Optional[time] = None
    new_classroom_id: Optional[uuid.UUID] = None
    new_teacher_id: Optional[uuid.UUID] = None
    reason: str = Field(..., min_length=3, max_length=255)


class RoomBookingIn(BaseModel):
    classroom_id: uuid.UUID
    group_id: uuid.UUID
    subject_id: uuid.UUID
    booking_date: date
    start_time: time
    end_time: time
    lesson_type: LessonType = LessonType.PRACTICE
    note: Optional[str] = Field(default=None, max_length=240)


def _serialize_template(tpl: ScheduleTemplate, target_date: Optional[date] = None) -> dict:
    start_t = tpl.start_time
    end_t = tpl.end_time
    room = tpl.classroom
    teacher = tpl.teacher
    status_label = "SCHEDULED"
    exc_history = []

    sorted_excs = sorted(tpl.exceptions, key=lambda e: e.created_at, reverse=True)
    for exc in sorted_excs:
        exc_history.append({
            "id": str(exc.id),
            "original_date": exc.original_date.isoformat(),
            "exception_type": exc.exception_type.value,
            "new_date": exc.new_date.isoformat() if exc.new_date else None,
            "new_start_time": exc.new_start_time.strftime("%H:%M") if exc.new_start_time else None,
            "new_end_time": exc.new_end_time.strftime("%H:%M") if exc.new_end_time else None,
            "reason": exc.reason,
            "created_at": exc.created_at.isoformat(),
        })

    if target_date:
        matching = [e for e in sorted_excs if e.original_date == target_date]
        if matching:
            latest = matching[0]
            status_label = latest.exception_type.value
            if latest.new_start_time:
                start_t = latest.new_start_time
            if latest.new_end_time:
                end_t = latest.new_end_time

    duration_min = int(
        (datetime.combine(date.today(), end_t) - datetime.combine(date.today(), start_t)).total_seconds() // 60
    )

    return {
        "id": str(tpl.id),
        "semester_id": str(tpl.semester_id),
        "subject_id": str(tpl.subject_id),
        "subject_name": tpl.subject.name if tpl.subject else "",
        "subject_code": tpl.subject.code if tpl.subject else "",
        "color_hex": tpl.subject.color_hex if tpl.subject else "#3DDC97",
        "group_id": str(tpl.group_id),
        "group_name": tpl.group.name if tpl.group else "",
        "teacher_id": str(tpl.teacher_id),
        "teacher_name": teacher.profile.full_name if (teacher and teacher.profile) else "",
        "classroom_id": str(tpl.classroom_id),
        "building": room.building if room else "",
        "room_number": room.room_number if room else "",
        "day_of_week": tpl.day_of_week,
        "start_time": start_t.strftime("%H:%M"),
        "end_time": end_t.strftime("%H:%M"),
        "duration_minutes": duration_min,
        "lesson_type": tpl.lesson_type.value,
        "week_parity": tpl.week_parity.value,
        "effective_from": tpl.effective_from.isoformat(),
        "effective_to": tpl.effective_to.isoformat(),
        "description": tpl.description,
        "status": status_label,
        "exceptions": exc_history,
    }


@router.get("")
def get_schedule(
    group_id: Optional[uuid.UUID] = None,
    teacher_id: Optional[uuid.UUID] = None,
    classroom_id: Optional[uuid.UUID] = None,
    subject_id: Optional[uuid.UUID] = None,
    day_of_week: Optional[int] = Query(default=None, ge=1, le=6),
    target_date: Optional[date] = None,
    lesson_type: Optional[LessonType] = None,
    search: Optional[str] = None,
    only_mine: bool = False,
    all_rooms: bool = False,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_academic_db),
):
    q = db.query(ScheduleTemplate).filter(ScheduleTemplate.is_active.is_(True))
    current_teacher_id: Optional[uuid.UUID] = None

    # Strict RBAC scope: students may ONLY access their own group's schedule
    if current_user.role == UserRole.STUDENT:
        st = db.query(Student).filter(Student.auth_user_id == current_user.id).first()
        if not st or not st.current_group_id:
            return []
        if group_id and group_id != st.current_group_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Students cannot view schedules of other groups",
            )
        group_id = st.current_group_id
    elif current_user.role == UserRole.TEACHER:
        tc = db.query(Teacher).filter(Teacher.auth_user_id == current_user.id).first()
        if tc:
            current_teacher_id = tc.id
            if only_mine or (not all_rooms and not teacher_id and not group_id and not classroom_id):
                teacher_id = tc.id

    if group_id:
        q = q.filter(ScheduleTemplate.group_id == group_id)
    if teacher_id:
        q = q.filter(ScheduleTemplate.teacher_id == teacher_id)
    if classroom_id:
        q = q.filter(ScheduleTemplate.classroom_id == classroom_id)
    if subject_id:
        q = q.filter(ScheduleTemplate.subject_id == subject_id)
    if day_of_week:
        q = q.filter(ScheduleTemplate.day_of_week == day_of_week)
    if target_date:
        q = q.filter(
            ScheduleTemplate.day_of_week == target_date.isoweekday(),
            ScheduleTemplate.effective_from <= target_date,
            ScheduleTemplate.effective_to >= target_date,
        )
    if lesson_type:
        q = q.filter(ScheduleTemplate.lesson_type == lesson_type)

    templates = q.order_by(ScheduleTemplate.day_of_week, ScheduleTemplate.start_time).all()
    serialized = []
    for t in templates:
        item = _serialize_template(t, target_date)
        if current_teacher_id is not None:
            item["is_my_lesson"] = t.teacher_id == current_teacher_id
        serialized.append(item)

    if search:
        term = search.strip().lower()
        serialized = [
            item for item in serialized
            if term in item["subject_name"].lower()
            or term in item["teacher_name"].lower()
            or term in item["room_number"].lower()
            or term in item["group_name"].lower()
            or term in item["building"].lower()
        ]

    return serialized


@router.get("/conflicts")
def preview_conflicts(
    day_of_week: int = Query(..., ge=1, le=6),
    start_time: time = Query(...),
    end_time: time = Query(...),
    teacher_id: uuid.UUID = Query(...),
    classroom_id: uuid.UUID = Query(...),
    group_id: uuid.UUID = Query(...),
    week_parity: WeekParity = WeekParity.ALL,
    effective_from: date = Query(...),
    effective_to: date = Query(...),
    exclude_template_id: Optional[uuid.UUID] = None,
    _user: User = Depends(require_roles(UserRole.ADMIN, UserRole.TEACHER)),
    db: Session = Depends(get_academic_db),
):
    conflicts = check_schedule_conflicts(
        db,
        day_of_week=day_of_week,
        start_time=start_time,
        end_time=end_time,
        teacher_id=teacher_id,
        classroom_id=classroom_id,
        group_id=group_id,
        week_parity=week_parity,
        effective_from=effective_from,
        effective_to=effective_to,
        exclude_template_id=exclude_template_id,
    )
    return {"has_conflicts": len(conflicts) > 0, "conflicts": conflicts}


@router.get("/free-classrooms")
def get_free_classrooms(
    target_date: date = Query(...),
    start_time: time = Query(...),
    end_time: time = Query(...),
    building: Optional[str] = None,
    min_capacity: Optional[int] = Query(default=None, ge=1),
    classroom_type: Optional[ClassroomType] = None,
    _user: User = Depends(require_roles(UserRole.ADMIN, UserRole.TEACHER)),
    db: Session = Depends(get_academic_db),
):
    if end_time <= start_time:
        raise HTTPException(status_code=400, detail="end_time must be after start_time")
    rooms = find_free_classrooms(
        db,
        target_date=target_date,
        start_time=start_time,
        end_time=end_time,
        building=building,
        min_capacity=min_capacity,
        classroom_type=classroom_type,
    )
    return [
        {
            "id": str(r.id),
            "building": r.building,
            "room_number": r.room_number,
            "floor": r.floor,
            "capacity": r.capacity,
            "classroom_type": r.classroom_type.value,
            "has_projector": r.has_projector,
            "has_computers": r.has_computers,
            "status": "AVAILABLE",
        }
        for r in rooms
    ]


@router.post("", status_code=status.HTTP_201_CREATED)
def create_schedule_entry(
    payload: ScheduleCreateIn,
    request: Request,
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.TEACHER)),
    db: Session = Depends(get_academic_db),
):
    if current_user.role == UserRole.TEACHER:
        tc = db.query(Teacher).filter(Teacher.auth_user_id == current_user.id).first()
        if not tc or tc.id != payload.teacher_id:
            raise HTTPException(status_code=403, detail="Teachers can only schedule their own classes")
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
            raise HTTPException(status_code=403, detail="You are not assigned to teach this subject to this group")

    conflicts = check_schedule_conflicts(
        db,
        day_of_week=payload.day_of_week,
        start_time=payload.start_time,
        end_time=payload.end_time,
        teacher_id=payload.teacher_id,
        classroom_id=payload.classroom_id,
        group_id=payload.group_id,
        week_parity=payload.week_parity,
        effective_from=payload.effective_from,
        effective_to=payload.effective_to,
    )
    if conflicts:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"message": "Schedule conflict detected", "conflicts": conflicts},
        )

    tpl = ScheduleTemplate(**payload.model_dump())
    db.add(tpl)
    db.commit()
    db.refresh(tpl)

    log_audit_event(
        db,
        actor_auth_user_id=current_user.id,
        actor_username=current_user.username,
        action="SCHEDULE_CREATED",
        entity_type="SCHEDULE_TEMPLATE",
        entity_id=tpl.id,
        new_values={"day_of_week": tpl.day_of_week, "start": tpl.start_time.strftime("%H:%M"), "group_id": str(tpl.group_id)},
        ip_address=get_client_ip(request),
    )

    return _serialize_template(tpl)


@router.patch("/{template_id}")
def update_schedule_entry(
    template_id: uuid.UUID,
    payload: ScheduleUpdateIn,
    request: Request,
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.TEACHER)),
    db: Session = Depends(get_academic_db),
):
    tpl = db.query(ScheduleTemplate).filter(ScheduleTemplate.id == template_id).first()
    if not tpl:
        raise HTTPException(status_code=404, detail="Schedule entry not found")

    if current_user.role == UserRole.TEACHER:
        tc = db.query(Teacher).filter(Teacher.auth_user_id == current_user.id).first()
        if not tc or tpl.teacher_id != tc.id:
            raise HTTPException(status_code=403, detail="Teachers can only modify their own classes")
        if payload.teacher_id is not None and payload.teacher_id != tc.id:
            raise HTTPException(status_code=403, detail="Only administrators can replace the teacher of a class")

    new_day = payload.day_of_week or tpl.day_of_week
    new_start = payload.start_time or tpl.start_time
    new_end = payload.end_time or tpl.end_time
    new_room = payload.classroom_id or tpl.classroom_id
    new_teacher = payload.teacher_id or tpl.teacher_id
    new_parity = payload.week_parity or tpl.week_parity

    conflicts = check_schedule_conflicts(
        db,
        day_of_week=new_day,
        start_time=new_start,
        end_time=new_end,
        teacher_id=new_teacher,
        classroom_id=new_room,
        group_id=tpl.group_id,
        week_parity=new_parity,
        effective_from=tpl.effective_from,
        effective_to=tpl.effective_to,
        exclude_template_id=tpl.id,
    )
    if conflicts:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={"message": "Schedule conflict detected", "conflicts": conflicts},
        )

    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(tpl, k, v)
    db.commit()
    db.refresh(tpl)

    log_audit_event(
        db,
        actor_auth_user_id=current_user.id,
        actor_username=current_user.username,
        action="SCHEDULE_UPDATED",
        entity_type="SCHEDULE_TEMPLATE",
        entity_id=tpl.id,
        ip_address=get_client_ip(request),
    )
    return _serialize_template(tpl)


@router.delete("/{template_id}")
def delete_schedule_entry(
    template_id: uuid.UUID,
    request: Request,
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_academic_db),
):
    tpl = db.query(ScheduleTemplate).filter(ScheduleTemplate.id == template_id).first()
    if not tpl:
        raise HTTPException(status_code=404, detail="Schedule entry not found")
    tpl.is_active = False
    db.commit()
    log_audit_event(
        db,
        actor_auth_user_id=admin.id,
        actor_username=admin.username,
        action="SCHEDULE_DELETED",
        entity_type="SCHEDULE_TEMPLATE",
        entity_id=tpl.id,
        ip_address=get_client_ip(request),
    )
    return {"message": "Schedule entry archived"}


@router.post("/{template_id}/exceptions", status_code=status.HTTP_201_CREATED)
def create_schedule_exception(
    template_id: uuid.UUID,
    payload: ScheduleExceptionIn,
    request: Request,
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.TEACHER)),
    db: Session = Depends(get_academic_db),
):
    tpl = db.query(ScheduleTemplate).filter(ScheduleTemplate.id == template_id).first()
    if not tpl:
        raise HTTPException(status_code=404, detail="Schedule entry not found")

    if current_user.role == UserRole.TEACHER:
        tc = db.query(Teacher).filter(Teacher.auth_user_id == current_user.id).first()
        if not tc or tpl.teacher_id != tc.id:
            raise HTTPException(status_code=403, detail="Cannot reschedule or cancel another teacher's class")
        if payload.exception_type == ScheduleExceptionType.TEACHER_REPLACED or payload.new_teacher_id:
            raise HTTPException(status_code=403, detail="Only administrators can replace a teacher")

    exc = ScheduleException(
        template_id=tpl.id,
        original_date=payload.original_date,
        exception_type=payload.exception_type,
        new_date=payload.new_date,
        new_start_time=payload.new_start_time,
        new_end_time=payload.new_end_time,
        new_classroom_id=payload.new_classroom_id,
        new_teacher_id=payload.new_teacher_id,
        reason=payload.reason,
        created_by_auth_id=current_user.id,
    )
    db.add(exc)
    db.commit()
    db.refresh(exc)

    # Notify students and teacher
    subj_name = tpl.subject.name if tpl.subject else "Lesson"
    if payload.exception_type == ScheduleExceptionType.CANCELLED:
        notif_type = NotificationType.SCHEDULE_CANCELLED
        title = f"Занятие отменено: {subj_name}"
        body = f"{subj_name} ({payload.original_date.isoformat()}) отменено. Причина: {payload.reason}"
    elif payload.exception_type == ScheduleExceptionType.ROOM_CHANGED:
        notif_type = NotificationType.ROOM_CHANGED
        title = f"Изменена аудитория: {subj_name}"
        body = f"Для {subj_name} ({payload.original_date.isoformat()}) изменен кабинет. Причина: {payload.reason}"
    else:
        notif_type = NotificationType.SCHEDULE_MOVED
        new_t = payload.new_start_time.strftime("%H:%M") if payload.new_start_time else tpl.start_time.strftime("%H:%M")
        title = f"Перенос занятия: {subj_name}"
        body = f"{subj_name} перенесено с {tpl.start_time.strftime('%H:%M')} на {new_t}. Причина: {payload.reason}"

    extra = [tpl.teacher.auth_user_id] if tpl.teacher else []
    notify_group_students(
        db,
        group_id=tpl.group_id,
        notification_type=notif_type,
        title=title,
        body=body,
        related_entity_type="SCHEDULE_EXCEPTION",
        related_entity_id=exc.id,
        extra_user_ids=extra,
    )

    log_audit_event(
        db,
        actor_auth_user_id=current_user.id,
        actor_username=current_user.username,
        action=f"SCHEDULE_{payload.exception_type.value}",
        entity_type="SCHEDULE_EXCEPTION",
        entity_id=exc.id,
        new_values={"template_id": str(tpl.id), "reason": payload.reason},
        ip_address=get_client_ip(request),
    )
    return _serialize_template(tpl, payload.original_date)


@router.get("/export/ics")
def export_schedule_ics(
    group_id: Optional[uuid.UUID] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_academic_db),
):
    items = get_schedule(group_id=group_id, current_user=current_user, db=db)
    cal = Calendar()
    cal.add("prodid", "-//UniLine University Management System//EN")
    cal.add("version", "2.0")

    today = date.today()
    monday = today - timedelta(days=today.weekday())

    for item in items:
        ev = Event()
        ev.add("summary", f"{item['subject_name']} ({item['lesson_type']})")
        day_date = monday + timedelta(days=item["day_of_week"] - 1)
        sh, sm = map(int, item["start_time"].split(":"))
        eh, em = map(int, item["end_time"].split(":"))
        ev.add("dtstart", datetime.combine(day_date, time(sh, sm)))
        ev.add("dtend", datetime.combine(day_date, time(eh, em)))
        ev.add("location", f"{item['building']} - {item['room_number']}")
        ev.add("description", f"Teacher: {item['teacher_name']} | Group: {item['group_name']}")
        cal.add_component(ev)

    return Response(
        content=cal.to_ical(),
        media_type="text/calendar",
        headers={"Content-Disposition": "attachment; filename=uniline_schedule.ics"},
    )


@router.get("/export/pdf")
def export_schedule_pdf(
    group_id: Optional[uuid.UUID] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_academic_db),
):
    items = get_schedule(group_id=group_id, current_user=current_user, db=db)
    pdf = FPDF()
    pdf.add_page()
    pdf.set_font("Helvetica", "B", 16)
    pdf.cell(0, 10, "UniLine - Weekly Schedule", ln=True)
    pdf.set_font("Helvetica", "", 10)
    day_names = {1: "Mon", 2: "Tue", 3: "Wed", 4: "Thu", 5: "Fri", 6: "Sat"}

    for item in items:
        line = (
            f"{day_names.get(item['day_of_week'], '')} "
            f"{item['start_time']}-{item['end_time']} | "
            f"{item['subject_code']} | Room {item['building']}-{item['room_number']} | "
            f"{item['group_name']} ({item['lesson_type']})"
        )
        pdf.cell(0, 8, line.encode("latin-1", "replace").decode("latin-1"), ln=True)

    return Response(
        content=bytes(pdf.output()),
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=uniline_schedule.pdf"},
    )


@router.post("/book-room", status_code=status.HTTP_201_CREATED)
def book_classroom(
    payload: RoomBookingIn,
    request: Request,
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.TEACHER)),
    db: Session = Depends(get_academic_db),
):
    if payload.end_time <= payload.start_time:
        raise HTTPException(status_code=400, detail="End time must be after start time")

    dow = payload.booking_date.isoweekday()
    if dow > 6:
        raise HTTPException(status_code=400, detail="Sunday bookings are not available — pick Mon–Sat")

    room = db.query(Classroom).filter(Classroom.id == payload.classroom_id, Classroom.is_active.is_(True)).first()
    if not room:
        raise HTTPException(status_code=404, detail="Classroom not found")
    grp = db.query(Group).filter(Group.id == payload.group_id).first()
    if not grp:
        raise HTTPException(status_code=404, detail="Group not found")
    subj = db.query(Subject).filter(Subject.id == payload.subject_id).first()
    if not subj:
        raise HTTPException(status_code=404, detail="Subject not found")

    if current_user.role == UserRole.TEACHER:
        tc = db.query(Teacher).filter(Teacher.auth_user_id == current_user.id).first()
        if not tc:
            raise HTTPException(status_code=403, detail="Teacher profile not found")
        teaches_group = (
            db.query(TeachingAssignment)
            .filter(TeachingAssignment.teacher_id == tc.id, TeachingAssignment.group_id == grp.id)
            .first()
        )
        spec_sids = {
            ts.subject_id for ts in db.query(TeacherSubject).filter(TeacherSubject.teacher_id == tc.id).all()
        }
        teaches_subject = (subj.id in spec_sids) if spec_sids else bool(
            db.query(TeachingAssignment)
            .filter(TeachingAssignment.teacher_id == tc.id, TeachingAssignment.subject_id == subj.id)
            .first()
        )
        if not (teaches_group and teaches_subject):
            raise HTTPException(status_code=403, detail="You can only book rooms for your own group and subject")
    else:
        tc = db.query(Teacher).first()
        if not tc:
            raise HTTPException(status_code=400, detail="No teacher available")

    # Check if teacher already has an active slot for this same group+subject at overlapping time -> move room
    existing_same = (
        db.query(ScheduleTemplate)
        .filter(
            ScheduleTemplate.is_active.is_(True),
            ScheduleTemplate.teacher_id == tc.id,
            ScheduleTemplate.group_id == grp.id,
            ScheduleTemplate.subject_id == subj.id,
            ScheduleTemplate.day_of_week == dow,
            ScheduleTemplate.start_time < payload.end_time,
            ScheduleTemplate.end_time > payload.start_time,
        )
        .first()
    )

    # Check classroom conflict (another class occupies this room on that day & overlapping time)
    room_conflict = (
        db.query(ScheduleTemplate)
        .filter(
            ScheduleTemplate.is_active.is_(True),
            ScheduleTemplate.classroom_id == room.id,
            ScheduleTemplate.day_of_week == dow,
            ScheduleTemplate.start_time < payload.end_time,
            ScheduleTemplate.end_time > payload.start_time,
            *([] if not existing_same else [ScheduleTemplate.id != existing_same.id]),
        )
        .first()
    )
    if room_conflict:
        occ_subj = room_conflict.subject.name if room_conflict.subject else ""
        occ_grp = room_conflict.group.name if room_conflict.group else ""
        occ_tc = room_conflict.teacher.profile.full_name if (room_conflict.teacher and room_conflict.teacher.profile) else ""
        raise HTTPException(
            status_code=409,
            detail=(
                f"Аудитория {room.room_number} уже занята в {room_conflict.start_time.strftime('%H:%M')}–"
                f"{room_conflict.end_time.strftime('%H:%M')}: {occ_subj} ({occ_grp}, {occ_tc})"
            ),
        )

    clean_note = (payload.note or "").strip()
    date_label = payload.booking_date.strftime("%d.%m.%Y")
    time_label = f"{payload.start_time.strftime('%H:%M')}–{payload.end_time.strftime('%H:%M')}"
    teacher_name = tc.profile.full_name if tc.profile else current_user.username
    moved_existing = False

    if existing_same:
        old_room_label = (
            f"{existing_same.classroom.building}, каб. {existing_same.classroom.room_number}"
            if existing_same.classroom
            else ""
        )
        existing_same.classroom_id = room.id
        existing_same.start_time = payload.start_time
        existing_same.end_time = payload.end_time
        existing_same.lesson_type = payload.lesson_type
        existing_same.description = f"[BOOKED {payload.booking_date.isoformat()}] {clean_note or 'Перенос аудитории'}"
        db.add(
            ScheduleException(
                schedule_template_id=existing_same.id,
                original_date=payload.booking_date,
                exception_type=ScheduleExceptionType.ROOM_CHANGED,
                new_classroom_id=room.id,
                reason=clean_note or f"Перенос из {old_room_label} в {room.building}, каб. {room.room_number}",
                created_by_auth_id=current_user.id,
            )
        )
        tpl = existing_same
        moved_existing = True
    else:
        active_sem = db.query(Semester).filter(Semester.is_active.is_(True)).first() or db.query(Semester).first()
        if not active_sem:
            raise HTTPException(status_code=400, detail="No active semester found")
        tpl = ScheduleTemplate(
            semester_id=active_sem.id,
            subject_id=subj.id,
            group_id=grp.id,
            teacher_id=tc.id,
            classroom_id=room.id,
            day_of_week=dow,
            start_time=payload.start_time,
            end_time=payload.end_time,
            lesson_type=payload.lesson_type,
            week_parity=WeekParity.ALL,
            effective_from=active_sem.start_date,
            effective_to=active_sem.end_date,
            description=f"[BOOKED {payload.booking_date.isoformat()}] {clean_note or 'Бронирование аудитории'}",
            is_active=True,
        )
        db.add(tpl)
        db.flush()

    notif_title = f"Аудитория {room.room_number} ({room.building}) · {subj.name}"
    body_lines = [
        f"Аудитория: {room.building}, каб. {room.room_number}",
        f"Когда: {date_label} · {time_label}",
        f"Преподаватель: {teacher_name}",
        f"Группа: {grp.name}",
    ]
    if clean_note:
        body_lines.append(f"Сообщение: {clean_note}")
    notif_body = "\n".join(body_lines)

    notify_group_students(
        db,
        group_id=grp.id,
        notification_type=NotificationType.ROOM_CHANGED,
        title=notif_title,
        body=notif_body,
        related_entity_type="SCHEDULE",
        related_entity_id=tpl.id,
    )
    students_count = db.query(Student).filter(Student.current_group_id == grp.id).count()
    db.commit()
    db.refresh(tpl)

    log_audit_event(
        db,
        actor_auth_user_id=current_user.id,
        actor_username=current_user.username,
        action="ROOM_BOOKED",
        entity_type="SCHEDULE_TEMPLATE",
        entity_id=tpl.id,
        new_values={
            "classroom": f"{room.building} {room.room_number}",
            "group": grp.name,
            "subject": subj.name,
            "date": payload.booking_date.isoformat(),
            "time": time_label,
        },
        ip_address=get_client_ip(request),
    )

    item = _serialize_template(tpl)
    item["is_my_lesson"] = True
    return {
        "booking": item,
        "notified_students": students_count,
        "moved_existing": moved_existing,
    }


@router.delete("/book-room/{template_id}")
def cancel_room_booking(
    template_id: uuid.UUID,
    request: Request,
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.TEACHER)),
    db: Session = Depends(get_academic_db),
):
    tpl = db.query(ScheduleTemplate).filter(ScheduleTemplate.id == template_id, ScheduleTemplate.is_active.is_(True)).first()
    if not tpl:
        raise HTTPException(status_code=404, detail="Booking not found")

    if current_user.role == UserRole.TEACHER:
        tc = db.query(Teacher).filter(Teacher.auth_user_id == current_user.id).first()
        if not tc or tpl.teacher_id != tc.id:
            raise HTTPException(status_code=403, detail="You can only cancel your own room bookings")

    if not (tpl.description or "").startswith("[BOOKED"):
        raise HTTPException(status_code=400, detail="Only teacher-created room bookings can be cancelled here")

    room_label = f"{tpl.classroom.building}, каб. {tpl.classroom.room_number}" if tpl.classroom else ""
    subj_name = tpl.subject.name if tpl.subject else ""
    tpl.is_active = False

    notify_group_students(
        db,
        group_id=tpl.group_id,
        notification_type=NotificationType.SCHEDULE_CANCELLED,
        title=f"Отмена брони: {room_label}",
        body=f"Бронирование {room_label} ({tpl.start_time.strftime('%H:%M')}–{tpl.end_time.strftime('%H:%M')}, {subj_name}) отменено преподавателем.",
        related_entity_type="SCHEDULE",
        related_entity_id=tpl.id,
    )
    db.commit()

    log_audit_event(
        db,
        actor_auth_user_id=current_user.id,
        actor_username=current_user.username,
        action="ROOM_BOOKING_CANCELLED",
        entity_type="SCHEDULE_TEMPLATE",
        entity_id=tpl.id,
        ip_address=get_client_ip(request),
    )
    return {"message": "Booking cancelled"}
