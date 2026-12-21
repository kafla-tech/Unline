from collections import Counter, defaultdict
from datetime import date, datetime, time, timezone
from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database.session import get_academic_db
from app.models.academic import (
    Assignment,
    AttendanceRecord,
    AttendanceStatus,
    AuditLog,
    Classroom,
    Faculty,
    Grade,
    Group,
    ScheduleException,
    ScheduleExceptionType,
    ScheduleTemplate,
    Student,
    Subject,
    Submission,
    Teacher,
)
from app.models.auth import User, UserRole
from app.security.deps import get_current_user, require_roles
from app.services.schedule import find_free_classrooms

router = APIRouter(tags=["Analytics & Audit Logs"])


@router.get("/analytics/dashboard")
def get_dashboard_analytics(
    _user: User = Depends(require_roles(UserRole.ADMIN, UserRole.TEACHER)),
    db: Session = Depends(get_academic_db),
):
    today = date.today()
    today_dow = today.isoweekday()
    now_time = datetime.now().time()

    total_students = db.query(Student).count()
    total_teachers = db.query(Teacher).count()
    total_groups = db.query(Group).filter(Group.is_active.is_(True)).count()
    total_subjects = db.query(Subject).count()
    total_classrooms = db.query(Classroom).filter(Classroom.is_active.is_(True)).count()

    lessons_today = (
        db.query(ScheduleTemplate)
        .filter(ScheduleTemplate.is_active.is_(True), ScheduleTemplate.day_of_week == today_dow)
        .count()
    )
    cancelled_lessons = (
        db.query(ScheduleException)
        .filter(ScheduleException.exception_type == ScheduleExceptionType.CANCELLED)
        .count()
    )

    att_records = db.query(AttendanceRecord).all()
    att_total = len(att_records)
    att_present = sum(1 for r in att_records if r.status in (AttendanceStatus.PRESENT, AttendanceStatus.LATE))
    avg_attendance = round((att_present / att_total) * 100.0, 1) if att_total > 0 else 0.0

    grades = db.query(Grade).all()
    avg_performance = (
        round(sum((g.score / g.max_score) * 100.0 for g in grades if g.max_score > 0) / len(grades), 1)
        if grades
        else 0.0
    )

    now_utc = datetime.now(timezone.utc)
    active_assignments = db.query(Assignment).filter(Assignment.due_at >= now_utc).count()
    overdue_assignments = db.query(Assignment).filter(Assignment.due_at < now_utc).count()

    end_check = time(min(now_time.hour + 1, 23), now_time.minute)
    if end_check <= now_time:
        end_check = time(23, 59)
    free_now = find_free_classrooms(db, target_date=today, start_time=now_time, end_time=end_check)

    return {
        "total_students": total_students,
        "total_teachers": total_teachers,
        "total_groups": total_groups,
        "total_subjects": total_subjects,
        "total_classrooms": total_classrooms,
        "lessons_today": lessons_today,
        "cancelled_lessons": cancelled_lessons,
        "average_attendance": avg_attendance,
        "average_performance": avg_performance,
        "active_assignments": active_assignments,
        "overdue_assignments": overdue_assignments,
        "free_classrooms_now": len(free_now),
    }


@router.get("/analytics/performance")
def get_performance_analytics(
    _admin: User = Depends(require_roles(UserRole.ADMIN, UserRole.TEACHER)),
    db: Session = Depends(get_academic_db),
):
    grades = db.query(Grade).all()
    by_group: dict[str, list[float]] = defaultdict(list)
    by_faculty: dict[str, list[float]] = defaultdict(list)

    students_map = {s.id: s for s in db.query(Student).all()}
    for g in grades:
        if g.max_score <= 0:
            continue
        pct = (g.score / g.max_score) * 100.0
        st = students_map.get(g.student_id)
        if st:
            if st.group:
                by_group[st.group.name].append(pct)
            if st.faculty:
                by_faculty[st.faculty.name].append(pct)

    return {
        "by_group": [
            {"group_name": name, "average_score": round(sum(vals) / len(vals), 1), "grades_count": len(vals)}
            for name, vals in sorted(by_group.items())
        ],
        "by_faculty": [
            {"faculty_name": name, "average_score": round(sum(vals) / len(vals), 1), "grades_count": len(vals)}
            for name, vals in sorted(by_faculty.items())
        ],
    }


@router.get("/analytics/attendance")
def get_attendance_analytics(
    _admin: User = Depends(require_roles(UserRole.ADMIN, UserRole.TEACHER)),
    db: Session = Depends(get_academic_db),
):
    records = db.query(AttendanceRecord).all()
    status_counts = Counter(r.status.value for r in records)
    return {
        "total_records": len(records),
        "breakdown": [
            {"status": s.value, "count": status_counts.get(s.value, 0)}
            for s in AttendanceStatus
        ],
    }


@router.get("/analytics/rooms")
def get_room_analytics(
    _admin: User = Depends(require_roles(UserRole.ADMIN, UserRole.TEACHER)),
    db: Session = Depends(get_academic_db),
):
    templates = db.query(ScheduleTemplate).filter(ScheduleTemplate.is_active.is_(True)).all()
    room_usage = Counter(t.classroom_id for t in templates)
    classrooms = db.query(Classroom).filter(Classroom.is_active.is_(True)).all()
    return [
        {
            "classroom_id": str(c.id),
            "label": f"{c.building} {c.room_number}",
            "capacity": c.capacity,
            "weekly_lessons": room_usage.get(c.id, 0),
        }
        for c in sorted(classrooms, key=lambda x: room_usage.get(x.id, 0), reverse=True)
    ]


@router.get("/analytics/schedule-insights")
def get_schedule_insights(
    _admin: User = Depends(require_roles(UserRole.ADMIN, UserRole.TEACHER)),
    db: Session = Depends(get_academic_db),
):
    templates = db.query(ScheduleTemplate).filter(ScheduleTemplate.is_active.is_(True)).all()
    day_load = Counter(t.day_of_week for t in templates)
    teacher_load = Counter(t.teacher_id for t in templates)
    room_load = Counter(t.classroom_id for t in templates)

    day_names = {1: "Понедельник", 2: "Вторник", 3: "Среда", 4: "Четверг", 5: "Пятница", 6: "Суббота"}
    busiest_day = max(day_load.items(), key=lambda x: x[1])[0] if day_load else None
    teachers_map = {t.id: t.profile.full_name if t.profile else str(t.id) for t in db.query(Teacher).all()}
    rooms_map = {c.id: f"{c.building} {c.room_number}" for c in db.query(Classroom).all()}

    return {
        "lessons_by_day": [
            {"day": d, "day_name": day_names[d], "count": day_load.get(d, 0)}
            for d in range(1, 7)
        ],
        "busiest_day": day_names.get(busiest_day) if busiest_day else None,
        "teacher_workload": [
            {"teacher_name": teachers_map.get(tid, "Unknown"), "weekly_lessons": cnt}
            for tid, cnt in teacher_load.most_common(10)
        ],
        "most_used_rooms": [
            {"room": rooms_map.get(rid, "Unknown"), "weekly_lessons": cnt}
            for rid, cnt in room_load.most_common(10)
        ],
    }


@router.get("/analytics/student-insights")
def get_student_insights(
    current_user: User = Depends(require_roles(UserRole.STUDENT)),
    db: Session = Depends(get_academic_db),
):
    st = db.query(Student).filter(Student.auth_user_id == current_user.id).first()
    if not st:
        return {}

    grades = db.query(Grade).filter(Grade.student_id == st.id).order_by(Grade.graded_at.asc()).all()
    avg_score = (
        round(sum((g.score / g.max_score) * 100.0 for g in grades if g.max_score > 0) / len(grades), 1)
        if grades
        else 0.0
    )

    att = db.query(AttendanceRecord).filter(AttendanceRecord.student_id == st.id).all()
    att_rate = (
        round(
            (sum(1 for a in att if a.status in (AttendanceStatus.PRESENT, AttendanceStatus.LATE)) / len(att)) * 100.0,
            1,
        )
        if att
        else 100.0
    )

    assignments = (
        db.query(Assignment).filter(Assignment.group_id == st.current_group_id).all()
        if st.current_group_id
        else []
    )
    submitted_ids = {s.assignment_id for s in db.query(Submission).filter(Submission.student_id == st.id).all()}
    pending_assignments = [a for a in assignments if a.id not in submitted_ids]

    lessons = (
        db.query(ScheduleTemplate)
        .filter(ScheduleTemplate.group_id == st.current_group_id, ScheduleTemplate.is_active.is_(True))
        .all()
        if st.current_group_id
        else []
    )
    day_counts = Counter(l.day_of_week for l in lessons)
    busiest_day = max(day_counts.items(), key=lambda x: x[1])[0] if day_counts else None

    return {
        "average_score": avg_score,
        "attendance_rate": att_rate,
        "total_grades": len(grades),
        "pending_assignments_count": len(pending_assignments),
        "busiest_day_of_week": busiest_day,
        "grade_trend": [
            {"date": g.graded_at.strftime("%Y-%m-%d"), "percentage": round((g.score / g.max_score) * 100.0, 1)}
            for g in grades[-10:]
        ],
    }


@router.get("/audit-logs")
def list_audit_logs(
    action: Optional[str] = None,
    entity_type: Optional[str] = None,
    limit: int = Query(default=100, ge=1, le=500),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_academic_db),
):
    q = db.query(AuditLog)
    if action:
        q = q.filter(AuditLog.action.ilike(f"%{action}%"))
    if entity_type:
        q = q.filter(AuditLog.entity_type.ilike(f"%{entity_type}%"))
    logs = q.order_by(AuditLog.created_at.desc()).limit(limit).all()
    return [
        {
            "id": str(l.id),
            "actor_username": l.actor_username,
            "action": l.action,
            "entity_type": l.entity_type,
            "entity_id": l.entity_id,
            "old_values": l.old_values,
            "new_values": l.new_values,
            "ip_address": l.ip_address,
            "created_at": l.created_at.isoformat(),
        }
        for l in logs
    ]
