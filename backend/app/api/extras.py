from datetime import date, datetime, time
from typing import Optional
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.database.session import get_academic_db
from app.models.academic import (
    Announcement,
    AnnouncementTarget,
    Assignment,
    CalendarEvent,
    Classroom,
    Favorite,
    Group,
    Notification,
    NotificationType,
    OfficeHour,
    PersonalNote,
    Profile,
    Student,
    Subject,
    Teacher,
    TeachingAssignment,
)
from app.models.auth import User, UserRole
from app.security.deps import get_current_user, require_roles
from app.services.notifications import notify_group_students, notify_users

router = APIRouter(tags=["Notes, Announcements, Notifications & Calendar"])


# -----------------------------------------------------------------------------
# Personal Notes (Strictly Private to Owner)
# -----------------------------------------------------------------------------

class NoteCreateIn(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    content: str = ""
    schedule_template_id: Optional[uuid.UUID] = None
    subject_id: Optional[uuid.UUID] = None
    due_date: Optional[date] = None


class NoteUpdateIn(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=200)
    content: Optional[str] = None
    is_completed: Optional[bool] = None
    due_date: Optional[date] = None


@router.get("/notes")
def list_my_notes(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_academic_db),
):
    notes = (
        db.query(PersonalNote)
        .filter(PersonalNote.owner_auth_user_id == current_user.id)
        .order_by(PersonalNote.is_completed.asc(), PersonalNote.created_at.desc())
        .all()
    )
    return [
        {
            "id": str(n.id),
            "title": n.title,
            "content": n.content,
            "is_completed": n.is_completed,
            "schedule_template_id": str(n.schedule_template_id) if n.schedule_template_id else None,
            "subject_id": str(n.subject_id) if n.subject_id else None,
            "due_date": n.due_date.isoformat() if n.due_date else None,
            "created_at": n.created_at.isoformat(),
        }
        for n in notes
    ]


@router.post("/notes", status_code=status.HTTP_201_CREATED)
def create_note(
    payload: NoteCreateIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_academic_db),
):
    note = PersonalNote(owner_auth_user_id=current_user.id, **payload.model_dump())
    db.add(note)
    db.commit()
    db.refresh(note)
    return {
        "id": str(note.id),
        "title": note.title,
        "content": note.content,
        "is_completed": note.is_completed,
        "created_at": note.created_at.isoformat(),
    }


@router.get("/notes/{note_id}")
def get_note(
    note_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_academic_db),
):
    note = db.query(PersonalNote).filter(PersonalNote.id == note_id).first()
    if not note:
        raise HTTPException(status_code=404, detail="Note not found")
    if note.owner_auth_user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Personal notes are strictly private to their owner")
    return {
        "id": str(note.id),
        "title": note.title,
        "content": note.content,
        "is_completed": note.is_completed,
        "due_date": note.due_date.isoformat() if note.due_date else None,
    }


@router.patch("/notes/{note_id}")
def update_note(
    note_id: uuid.UUID,
    payload: NoteUpdateIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_academic_db),
):
    note = db.query(PersonalNote).filter(PersonalNote.id == note_id).first()
    if not note:
        raise HTTPException(status_code=404, detail="Note not found")
    if note.owner_auth_user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Personal notes are strictly private to their owner")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(note, k, v)
    db.commit()
    db.refresh(note)
    return {"id": str(note.id), "title": note.title, "content": note.content, "is_completed": note.is_completed}


@router.delete("/notes/{note_id}")
def delete_note(
    note_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_academic_db),
):
    note = db.query(PersonalNote).filter(PersonalNote.id == note_id).first()
    if not note:
        raise HTTPException(status_code=404, detail="Note not found")
    if note.owner_auth_user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Personal notes are strictly private to their owner")
    db.delete(note)
    db.commit()
    return {"message": "Note deleted"}


# -----------------------------------------------------------------------------
# Favorites
# -----------------------------------------------------------------------------

class FavoriteIn(BaseModel):
    entity_type: str = Field(..., pattern="^(SUBJECT|ASSIGNMENT|ANNOUNCEMENT|TEACHER)$")
    entity_id: uuid.UUID


@router.get("/favorites")
def list_favorites(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_academic_db),
):
    favs = db.query(Favorite).filter(Favorite.owner_auth_user_id == current_user.id).all()
    return [{"id": str(f.id), "entity_type": f.entity_type, "entity_id": str(f.entity_id)} for f in favs]


@router.post("/favorites/toggle")
def toggle_favorite(
    payload: FavoriteIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_academic_db),
):
    existing = (
        db.query(Favorite)
        .filter(
            Favorite.owner_auth_user_id == current_user.id,
            Favorite.entity_type == payload.entity_type,
            Favorite.entity_id == payload.entity_id,
        )
        .first()
    )
    if existing:
        db.delete(existing)
        db.commit()
        return {"favorited": False}
    db.add(Favorite(owner_auth_user_id=current_user.id, entity_type=payload.entity_type, entity_id=payload.entity_id))
    db.commit()
    return {"favorited": True}


# -----------------------------------------------------------------------------
# Announcements
# -----------------------------------------------------------------------------

class AnnouncementCreateIn(BaseModel):
    title: str = Field(..., min_length=3, max_length=200)
    content: str = Field(..., min_length=3)
    target_type: AnnouncementTarget = AnnouncementTarget.UNIVERSITY
    target_id: Optional[uuid.UUID] = None
    is_pinned: bool = False


@router.get("/announcements")
def list_announcements(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_academic_db),
):
    all_items = (
        db.query(Announcement)
        .filter(Announcement.is_published.is_(True))
        .order_by(Announcement.is_pinned.desc(), Announcement.created_at.desc())
        .all()
    )

    if current_user.role == UserRole.STUDENT:
        st = db.query(Student).filter(Student.auth_user_id == current_user.id).first()
        visible = []
        for a in all_items:
            if a.target_type == AnnouncementTarget.UNIVERSITY:
                visible.append(a)
            elif st and a.target_type == AnnouncementTarget.FACULTY and a.target_id == st.faculty_id:
                visible.append(a)
            elif st and a.target_type == AnnouncementTarget.SPECIALTY and a.target_id == st.specialty_id:
                visible.append(a)
            elif st and a.target_type == AnnouncementTarget.GROUP and a.target_id == st.current_group_id:
                visible.append(a)
        items = visible
    else:
        items = all_items

    out = []
    for a in items:
        prof = db.query(Profile).filter(Profile.auth_user_id == a.author_auth_user_id).first()
        out.append({
            "id": str(a.id),
            "title": a.title,
            "content": a.content,
            "author_name": prof.full_name if prof else "Administration",
            "target_type": a.target_type.value,
            "target_id": str(a.target_id) if a.target_id else None,
            "is_pinned": a.is_pinned,
            "created_at": a.created_at.isoformat(),
        })
    return out


@router.post("/announcements", status_code=status.HTTP_201_CREATED)
def create_announcement(
    payload: AnnouncementCreateIn,
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.TEACHER)),
    db: Session = Depends(get_academic_db),
):
    if current_user.role == UserRole.TEACHER:
        if payload.target_type != AnnouncementTarget.GROUP or not payload.target_id:
            raise HTTPException(status_code=403, detail="Teachers can only publish announcements to their assigned groups")
        tc = db.query(Teacher).filter(Teacher.auth_user_id == current_user.id).first()
        has_group = tc and db.query(TeachingAssignment).filter(
            TeachingAssignment.teacher_id == tc.id,
            TeachingAssignment.group_id == payload.target_id,
        ).first()
        if not has_group:
            raise HTTPException(status_code=403, detail="You are not assigned to this group")

    ann = Announcement(
        author_auth_user_id=current_user.id,
        title=payload.title,
        content=payload.content,
        target_type=payload.target_type,
        target_id=payload.target_id,
        is_pinned=payload.is_pinned,
    )
    db.add(ann)
    db.commit()
    db.refresh(ann)

    if payload.target_type == AnnouncementTarget.GROUP and payload.target_id:
        notify_group_students(
            db,
            group_id=payload.target_id,
            notification_type=NotificationType.ANNOUNCEMENT,
            title=f"Объявление: {payload.title}",
            body=payload.content[:180],
            related_entity_type="ANNOUNCEMENT",
            related_entity_id=ann.id,
        )
    elif payload.target_type == AnnouncementTarget.UNIVERSITY:
        all_uids = [p.auth_user_id for p in db.query(Profile).all() if p.auth_user_id != current_user.id]
        notify_users(
            db,
            recipient_auth_user_ids=all_uids,
            notification_type=NotificationType.ANNOUNCEMENT,
            title=f"Объявление: {payload.title}",
            body=payload.content[:180],
            related_entity_type="ANNOUNCEMENT",
            related_entity_id=ann.id,
        )

    return {"id": str(ann.id), "title": ann.title, "created_at": ann.created_at.isoformat()}


# -----------------------------------------------------------------------------
# Notifications
# -----------------------------------------------------------------------------

@router.get("/notifications")
def list_notifications(
    unread_only: bool = False,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_academic_db),
):
    q = db.query(Notification).filter(Notification.recipient_auth_user_id == current_user.id)
    if unread_only:
        q = q.filter(Notification.is_read.is_(False))
    items = q.order_by(Notification.created_at.desc()).limit(100).all()
    unread_count = (
        db.query(Notification)
        .filter(Notification.recipient_auth_user_id == current_user.id, Notification.is_read.is_(False))
        .count()
    )
    return {
        "unread_count": unread_count,
        "items": [
            {
                "id": str(n.id),
                "type": n.notification_type.value,
                "title": n.title,
                "body": n.body,
                "related_entity_type": n.related_entity_type,
                "related_entity_id": str(n.related_entity_id) if n.related_entity_id else None,
                "is_read": n.is_read,
                "created_at": n.created_at.isoformat(),
            }
            for n in items
        ],
    }


@router.patch("/notifications/{notification_id}/read")
def mark_notification_read(
    notification_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_academic_db),
):
    n = db.query(Notification).filter(Notification.id == notification_id).first()
    if not n or n.recipient_auth_user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Notification not found")
    n.is_read = True
    db.commit()
    return {"id": str(n.id), "is_read": True}


@router.post("/notifications/read-all")
def mark_all_notifications_read(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_academic_db),
):
    db.query(Notification).filter(
        Notification.recipient_auth_user_id == current_user.id,
        Notification.is_read.is_(False),
    ).update({Notification.is_read: True})
    db.commit()
    return {"message": "All notifications marked as read"}


# -----------------------------------------------------------------------------
# Calendar Events & Office Hours & Global Search
# -----------------------------------------------------------------------------

class CalendarEventIn(BaseModel):
    title: str = Field(..., min_length=2, max_length=200)
    description: Optional[str] = None
    event_type: str = Field(default="UNIVERSITY_EVENT", pattern="^(EXAM|TEST|HOLIDAY|UNIVERSITY_EVENT)$")
    start_at: datetime
    end_at: datetime
    group_id: Optional[uuid.UUID] = None
    subject_id: Optional[uuid.UUID] = None
    classroom_id: Optional[uuid.UUID] = None


@router.get("/calendar")
def list_calendar_events(
    event_type: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_academic_db),
):
    q = db.query(CalendarEvent)
    if event_type:
        q = q.filter(CalendarEvent.event_type == event_type)
    if current_user.role == UserRole.STUDENT:
        st = db.query(Student).filter(Student.auth_user_id == current_user.id).first()
        if st and st.current_group_id:
            q = q.filter((CalendarEvent.group_id.is_(None)) | (CalendarEvent.group_id == st.current_group_id))
    events = q.order_by(CalendarEvent.start_at.asc()).all()
    return [
        {
            "id": str(e.id),
            "title": e.title,
            "description": e.description,
            "event_type": e.event_type,
            "start_at": e.start_at.isoformat(),
            "end_at": e.end_at.isoformat(),
            "group_id": str(e.group_id) if e.group_id else None,
        }
        for e in events
    ]


@router.post("/calendar", status_code=status.HTTP_201_CREATED)
def create_calendar_event(
    payload: CalendarEventIn,
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.TEACHER)),
    db: Session = Depends(get_academic_db),
):
    ev = CalendarEvent(created_by_auth_user_id=current_user.id, **payload.model_dump())
    db.add(ev)
    db.commit()
    db.refresh(ev)
    return {"id": str(ev.id), "title": ev.title, "event_type": ev.event_type}


@router.get("/search")
def global_search(
    q: str = Query(..., min_length=2, max_length=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_academic_db),
):
    term = f"%{q.strip()}%"
    subjects = db.query(Subject).filter((Subject.name.ilike(term)) | (Subject.code.ilike(term))).limit(8).all()
    classrooms = db.query(Classroom).filter((Classroom.room_number.ilike(term)) | (Classroom.building.ilike(term))).limit(8).all()
    if current_user.role == UserRole.STUDENT:
        st = db.query(Student).filter(Student.auth_user_id == current_user.id).first()
        if st and st.current_group_id:
            groups = (
                db.query(Group)
                .filter(Group.id == st.current_group_id, Group.name.ilike(term))
                .limit(1)
                .all()
            )
        else:
            groups = []
    else:
        groups = db.query(Group).filter(Group.name.ilike(term)).limit(8).all()
    announcements = db.query(Announcement).filter(Announcement.title.ilike(term)).limit(8).all()
    teachers = [
        t for t in db.query(Teacher).all()
        if t.profile and q.strip().lower() in t.profile.full_name.lower()
    ][:8]

    return {
        "subjects": [{"id": str(s.id), "name": s.name, "code": s.code, "color_hex": s.color_hex} for s in subjects],
        "teachers": [{"id": str(t.id), "full_name": t.profile.full_name, "position": t.position} for t in teachers],
        "groups": [{"id": str(g.id), "name": g.name} for g in groups],
        "classrooms": [{"id": str(c.id), "label": f"{c.building} {c.room_number}", "capacity": c.capacity} for c in classrooms],
        "announcements": [{"id": str(a.id), "title": a.title} for a in announcements],
    }


class OfficeHourIn(BaseModel):
    day_of_week: int = Field(..., ge=1, le=6)
    start_time: time
    end_time: time
    location: str = Field(..., min_length=2, max_length=120)


@router.get("/office-hours")
def list_office_hours(
    teacher_id: Optional[uuid.UUID] = None,
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_academic_db),
):
    q = db.query(OfficeHour).filter(OfficeHour.is_active.is_(True))
    if teacher_id:
        q = q.filter(OfficeHour.teacher_id == teacher_id)
    items = q.order_by(OfficeHour.day_of_week, OfficeHour.start_time).all()
    return [
        {
            "id": str(oh.id),
            "teacher_id": str(oh.teacher_id),
            "day_of_week": oh.day_of_week,
            "start_time": oh.start_time.strftime("%H:%M"),
            "end_time": oh.end_time.strftime("%H:%M"),
            "location": oh.location,
        }
        for oh in items
    ]


@router.post("/office-hours", status_code=status.HTTP_201_CREATED)
def create_office_hour(
    payload: OfficeHourIn,
    current_user: User = Depends(require_roles(UserRole.TEACHER)),
    db: Session = Depends(get_academic_db),
):
    tc = db.query(Teacher).filter(Teacher.auth_user_id == current_user.id).first()
    if not tc:
        raise HTTPException(status_code=404, detail="Teacher profile not found")
    oh = OfficeHour(teacher_id=tc.id, **payload.model_dump())
    db.add(oh)
    db.commit()
    db.refresh(oh)
    return {"id": str(oh.id), "location": oh.location}
