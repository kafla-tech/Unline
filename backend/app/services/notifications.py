import uuid
from typing import Iterable, Optional
from sqlalchemy.orm import Session

from app.models.academic import Notification, NotificationType, Student


def create_notification(
    academic_db: Session,
    *,
    recipient_auth_user_id: uuid.UUID,
    notification_type: NotificationType,
    title: str,
    body: str,
    related_entity_type: Optional[str] = None,
    related_entity_id: Optional[uuid.UUID] = None,
) -> Notification:
    notif = Notification(
        recipient_auth_user_id=recipient_auth_user_id,
        notification_type=notification_type,
        title=title,
        body=body,
        related_entity_type=related_entity_type,
        related_entity_id=related_entity_id,
    )
    academic_db.add(notif)
    return notif


def notify_users(
    academic_db: Session,
    *,
    recipient_auth_user_ids: Iterable[uuid.UUID],
    notification_type: NotificationType,
    title: str,
    body: str,
    related_entity_type: Optional[str] = None,
    related_entity_id: Optional[uuid.UUID] = None,
) -> int:
    seen: set[uuid.UUID] = set()
    count = 0
    for uid in recipient_auth_user_ids:
        if uid in seen:
            continue
        seen.add(uid)
        create_notification(
            academic_db,
            recipient_auth_user_id=uid,
            notification_type=notification_type,
            title=title,
            body=body,
            related_entity_type=related_entity_type,
            related_entity_id=related_entity_id,
        )
        count += 1
    academic_db.commit()
    return count


def notify_group_students(
    academic_db: Session,
    *,
    group_id: uuid.UUID,
    notification_type: NotificationType,
    title: str,
    body: str,
    related_entity_type: Optional[str] = None,
    related_entity_id: Optional[uuid.UUID] = None,
    extra_user_ids: Optional[Iterable[uuid.UUID]] = None,
) -> int:
    students = academic_db.query(Student).filter(Student.current_group_id == group_id).all()
    uids = [s.auth_user_id for s in students]
    if extra_user_ids:
        uids.extend(extra_user_ids)
    return notify_users(
        academic_db,
        recipient_auth_user_ids=uids,
        notification_type=notification_type,
        title=title,
        body=body,
        related_entity_type=related_entity_type,
        related_entity_id=related_entity_id,
    )
