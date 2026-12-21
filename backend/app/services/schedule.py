from datetime import date, datetime, time, timedelta
from typing import Any, Optional
import uuid

from sqlalchemy.orm import Session

from app.models.academic import (
    Classroom,
    ClassroomType,
    ScheduleException,
    ScheduleExceptionType,
    ScheduleTemplate,
    WeekParity,
)


def times_overlap(start_a: time, end_a: time, start_b: time, end_b: time) -> bool:
    return start_a < end_b and start_b < end_a


def parities_overlap(p1: WeekParity, p2: WeekParity) -> bool:
    return p1 == WeekParity.ALL or p2 == WeekParity.ALL or p1 == p2


def dates_overlap(from_a: date, to_a: date, from_b: date, to_b: date) -> bool:
    return from_a <= to_b and from_b <= to_a


def get_week_parity_for_date(target_date: date) -> WeekParity:
    iso_week = target_date.isocalendar().week
    return WeekParity.A if iso_week % 2 == 1 else WeekParity.B


def check_schedule_conflicts(
    db: Session,
    *,
    day_of_week: int,
    start_time: time,
    end_time: time,
    teacher_id: uuid.UUID,
    classroom_id: uuid.UUID,
    group_id: uuid.UUID,
    week_parity: WeekParity,
    effective_from: date,
    effective_to: date,
    exclude_template_id: Optional[uuid.UUID] = None,
) -> list[dict[str, Any]]:
    conflicts: list[dict[str, Any]] = []

    if end_time <= start_time:
        conflicts.append({
            "type": "INVALID_DURATION",
            "message": "End time must be strictly after start time.",
        })
        return conflicts

    duration_minutes = (
        datetime.combine(date.today(), end_time) - datetime.combine(date.today(), start_time)
    ).total_seconds() / 60
    if duration_minutes < 30 or duration_minutes > 300:
        conflicts.append({
            "type": "INVALID_DURATION",
            "message": f"Lesson duration ({int(duration_minutes)} min) must be between 30 and 300 minutes.",
        })

    if effective_to < effective_from:
        conflicts.append({
            "type": "INVALID_DATE_RANGE",
            "message": "Effective end date must be on or after start date.",
        })
        return conflicts

    query = db.query(ScheduleTemplate).filter(
        ScheduleTemplate.is_active.is_(True),
        ScheduleTemplate.day_of_week == day_of_week,
    )
    if exclude_template_id:
        query = query.filter(ScheduleTemplate.id != exclude_template_id)

    candidates = query.all()
    for tpl in candidates:
        if not parities_overlap(week_parity, tpl.week_parity):
            continue
        if not dates_overlap(effective_from, effective_to, tpl.effective_from, tpl.effective_to):
            continue
        if not times_overlap(start_time, end_time, tpl.start_time, tpl.end_time):
            continue

        if tpl.classroom_id == classroom_id:
            conflicts.append({
                "type": "CLASSROOM_CONFLICT",
                "template_id": str(tpl.id),
                "message": f"Classroom is already booked from {tpl.start_time.strftime('%H:%M')} to {tpl.end_time.strftime('%H:%M')}.",
            })
        if tpl.teacher_id == teacher_id:
            conflicts.append({
                "type": "TEACHER_CONFLICT",
                "template_id": str(tpl.id),
                "message": f"Teacher already has a class from {tpl.start_time.strftime('%H:%M')} to {tpl.end_time.strftime('%H:%M')}.",
            })
        if tpl.group_id == group_id:
            conflicts.append({
                "type": "GROUP_CONFLICT",
                "template_id": str(tpl.id),
                "message": f"Group already has a class from {tpl.start_time.strftime('%H:%M')} to {tpl.end_time.strftime('%H:%M')}.",
            })

    return conflicts


def find_free_classrooms(
    db: Session,
    *,
    target_date: date,
    start_time: time,
    end_time: time,
    building: Optional[str] = None,
    min_capacity: Optional[int] = None,
    classroom_type: Optional[ClassroomType] = None,
) -> list[Classroom]:
    day_of_week = target_date.isoweekday()
    parity = get_week_parity_for_date(target_date)

    # Active templates on that day
    templates = (
        db.query(ScheduleTemplate)
        .filter(
            ScheduleTemplate.is_active.is_(True),
            ScheduleTemplate.day_of_week == day_of_week,
            ScheduleTemplate.effective_from <= target_date,
            ScheduleTemplate.effective_to >= target_date,
        )
        .all()
    )

    exceptions_by_tpl: dict[uuid.UUID, ScheduleException] = {}
    day_exceptions = (
        db.query(ScheduleException)
        .filter(
            (ScheduleException.original_date == target_date) | (ScheduleException.new_date == target_date)
        )
        .order_by(ScheduleException.created_at.desc())
        .all()
    )
    for exc in day_exceptions:
        if exc.template_id not in exceptions_by_tpl:
            exceptions_by_tpl[exc.template_id] = exc

    occupied_classroom_ids: set[uuid.UUID] = set()

    for tpl in templates:
        if not parities_overlap(parity, tpl.week_parity):
            continue
        exc = exceptions_by_tpl.get(tpl.id)
        if exc and exc.original_date == target_date:
            if exc.exception_type == ScheduleExceptionType.CANCELLED:
                continue
            if exc.exception_type == ScheduleExceptionType.RESCHEDULED and exc.new_date and exc.new_date != target_date:
                continue
            eff_start = exc.new_start_time or tpl.start_time
            eff_end = exc.new_end_time or tpl.end_time
            eff_room = exc.new_classroom_id or tpl.classroom_id
        else:
            eff_start = tpl.start_time
            eff_end = tpl.end_time
            eff_room = tpl.classroom_id

        if times_overlap(start_time, end_time, eff_start, eff_end):
            occupied_classroom_ids.add(eff_room)

    # Also check classes rescheduled INTO target_date from another date
    for exc in day_exceptions:
        if exc.exception_type == ScheduleExceptionType.RESCHEDULED and exc.new_date == target_date:
            tpl = exc.template
            eff_start = exc.new_start_time or tpl.start_time
            eff_end = exc.new_end_time or tpl.end_time
            eff_room = exc.new_classroom_id or tpl.classroom_id
            if times_overlap(start_time, end_time, eff_start, eff_end):
                occupied_classroom_ids.add(eff_room)

    q = db.query(Classroom).filter(Classroom.is_active.is_(True))
    if building:
        q = q.filter(Classroom.building.ilike(f"%{building}%"))
    if min_capacity:
        q = q.filter(Classroom.capacity >= min_capacity)
    if classroom_type:
        q = q.filter(Classroom.classroom_type == classroom_type)
    if occupied_classroom_ids:
        q = q.filter(Classroom.id.notin_(occupied_classroom_ids))

    return q.order_by(Classroom.building, Classroom.room_number).all()


def compute_letter_grade(score: float, max_score: float = 100.0) -> str:
    if max_score <= 0:
        return "N/A"
    pct = (score / max_score) * 100.0
    if pct >= 95:
        return "A"
    if pct >= 90:
        return "A-"
    if pct >= 85:
        return "B+"
    if pct >= 80:
        return "B"
    if pct >= 75:
        return "B-"
    if pct >= 70:
        return "C+"
    if pct >= 65:
        return "C"
    if pct >= 60:
        return "C-"
    if pct >= 55:
        return "D+"
    if pct >= 50:
        return "D"
    return "F"
