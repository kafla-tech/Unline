import uuid
from typing import Any, Optional
from sqlalchemy.orm import Session

from app.models.academic import AuditLog

SENSITIVE_KEYS = {"password", "password_hash", "refresh_token", "access_token", "token", "secret"}


def _sanitize(data: Optional[dict[str, Any]]) -> Optional[dict[str, Any]]:
    if not data:
        return None
    cleaned: dict[str, Any] = {}
    for k, v in data.items():
        if k.lower() in SENSITIVE_KEYS:
            cleaned[k] = "[REDACTED]"
        elif isinstance(v, uuid.UUID):
            cleaned[k] = str(v)
        else:
            cleaned[k] = v
    return cleaned


def log_audit_event(
    academic_db: Session,
    *,
    actor_auth_user_id: Optional[uuid.UUID],
    actor_username: Optional[str],
    action: str,
    entity_type: str,
    entity_id: Optional[Any] = None,
    old_values: Optional[dict[str, Any]] = None,
    new_values: Optional[dict[str, Any]] = None,
    ip_address: Optional[str] = None,
) -> AuditLog:
    entry = AuditLog(
        actor_auth_user_id=actor_auth_user_id,
        actor_username=actor_username,
        action=action,
        entity_type=entity_type,
        entity_id=str(entity_id) if entity_id is not None else None,
        old_values=_sanitize(old_values),
        new_values=_sanitize(new_values),
        ip_address=ip_address,
    )
    academic_db.add(entry)
    academic_db.commit()
    return entry
