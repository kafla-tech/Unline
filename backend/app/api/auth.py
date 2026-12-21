from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.database.session import get_academic_db, get_auth_db
from app.models.academic import Profile, Student, Teacher
from app.models.auth import User, UserSession
from app.schemas.auth import (
    ChangePasswordRequest,
    LoginRequest,
    ProfileOut,
    ProfileUpdateRequest,
    RefreshRequest,
    SessionOut,
    TokenResponse,
    UserMeOut,
)
from app.security.crypto import (
    create_access_token,
    generate_refresh_token,
    hash_password,
    hash_refresh_token,
    verify_password,
)
from app.security.deps import get_client_ip, get_current_user
from app.services.audit import log_audit_event

router = APIRouter(prefix="/auth", tags=["Authentication"])


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _as_utc(dt: Optional[datetime]) -> Optional[datetime]:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def build_user_me(user: User, academic_db: Session) -> UserMeOut:
    profile = academic_db.query(Profile).filter(Profile.auth_user_id == user.id).first()
    student = academic_db.query(Student).filter(Student.auth_user_id == user.id).first()
    teacher = academic_db.query(Teacher).filter(Teacher.auth_user_id == user.id).first()

    return UserMeOut(
        id=user.id,
        username=user.username,
        email=user.email,
        role=user.role,
        is_active=user.is_active,
        is_super_admin=user.is_super_admin,
        must_change_password=user.must_change_password,
        last_login=user.last_login,
        profile=ProfileOut.model_validate(profile) if profile else None,
        student_id=student.id if student else None,
        group_id=student.current_group_id if student else None,
        group_name=student.group.name if (student and student.group) else None,
        faculty_name=student.faculty.name if (student and student.faculty) else None,
        specialty_name=student.specialty.name if (student and student.specialty) else None,
        course_year=student.course_year if student else None,
        teacher_id=teacher.id if teacher else None,
        department_name=teacher.department.name if (teacher and teacher.department) else None,
    )


@router.post("/login", response_model=TokenResponse)
def login(
    payload: LoginRequest,
    request: Request,
    auth_db: Session = Depends(get_auth_db),
    academic_db: Session = Depends(get_academic_db),
):
    settings = get_settings()
    now = _utcnow()
    identifier = payload.identifier.strip()

    user = (
        auth_db.query(User)
        .filter(or_(User.username == identifier, User.email == identifier.lower()))
        .first()
    )

    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")

    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is deactivated")

    locked_until = _as_utc(user.locked_until)
    if locked_until and locked_until > now:
        remaining = int((locked_until - now).total_seconds() // 60) + 1
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Account temporarily locked due to too many failed attempts. Try again in {remaining} min.",
        )

    if not verify_password(payload.password, user.password_hash):
        user.failed_login_attempts += 1
        if user.failed_login_attempts >= settings.MAX_LOGIN_ATTEMPTS:
            user.locked_until = now + timedelta(minutes=settings.LOCKOUT_MINUTES)
            user.failed_login_attempts = 0
        auth_db.commit()
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")

    user.failed_login_attempts = 0
    user.locked_until = None
    user.last_login = now

    raw_refresh = generate_refresh_token()
    session_obj = UserSession(
        user_id=user.id,
        refresh_token_hash=hash_refresh_token(raw_refresh),
        device_name=payload.device_name[:128],
        ip_address=get_client_ip(request),
        user_agent=(request.headers.get("user-agent") or "")[:255],
        expires_at=now + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
    )
    auth_db.add(session_obj)
    auth_db.commit()

    access_token = create_access_token(
        user_id=user.id,
        username=user.username,
        role=user.role.value,
        is_super_admin=user.is_super_admin,
    )

    return TokenResponse(
        access_token=access_token,
        refresh_token=raw_refresh,
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=build_user_me(user, academic_db),
    )


@router.post("/refresh", response_model=TokenResponse)
def refresh_tokens(
    payload: RefreshRequest,
    request: Request,
    auth_db: Session = Depends(get_auth_db),
    academic_db: Session = Depends(get_academic_db),
):
    settings = get_settings()
    now = _utcnow()
    token_hash = hash_refresh_token(payload.refresh_token)

    session_obj = (
        auth_db.query(UserSession)
        .filter(UserSession.refresh_token_hash == token_hash)
        .first()
    )
    if not session_obj or session_obj.revoked_at is not None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or revoked refresh token")

    expires_at = _as_utc(session_obj.expires_at)
    if expires_at and expires_at < now:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh token expired")

    user = auth_db.query(User).filter(User.id == session_obj.user_id).first()
    if not user or not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="User is inactive")

    # Rotate refresh token securely
    session_obj.revoked_at = now
    new_raw_refresh = generate_refresh_token()
    new_session = UserSession(
        user_id=user.id,
        refresh_token_hash=hash_refresh_token(new_raw_refresh),
        device_name=session_obj.device_name,
        ip_address=get_client_ip(request),
        user_agent=(request.headers.get("user-agent") or "")[:255],
        expires_at=now + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
    )
    auth_db.add(new_session)
    auth_db.commit()

    access_token = create_access_token(
        user_id=user.id,
        username=user.username,
        role=user.role.value,
        is_super_admin=user.is_super_admin,
    )

    return TokenResponse(
        access_token=access_token,
        refresh_token=new_raw_refresh,
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=build_user_me(user, academic_db),
    )


@router.post("/logout")
def logout(
    payload: RefreshRequest,
    auth_db: Session = Depends(get_auth_db),
):
    token_hash = hash_refresh_token(payload.refresh_token)
    session_obj = auth_db.query(UserSession).filter(UserSession.refresh_token_hash == token_hash).first()
    if session_obj and session_obj.revoked_at is None:
        session_obj.revoked_at = _utcnow()
        auth_db.commit()
    return {"message": "Logged out successfully"}


@router.post("/logout-all")
def logout_all_devices(
    current_user: User = Depends(get_current_user),
    auth_db: Session = Depends(get_auth_db),
):
    now = _utcnow()
    sessions = (
        auth_db.query(UserSession)
        .filter(UserSession.user_id == current_user.id, UserSession.revoked_at.is_(None))
        .all()
    )
    for s in sessions:
        s.revoked_at = now
    auth_db.commit()
    return {"message": f"Revoked {len(sessions)} active sessions"}


@router.get("/sessions", response_model=list[SessionOut])
def list_my_sessions(
    current_user: User = Depends(get_current_user),
    auth_db: Session = Depends(get_auth_db),
):
    return (
        auth_db.query(UserSession)
        .filter(UserSession.user_id == current_user.id)
        .order_by(UserSession.created_at.desc())
        .limit(20)
        .all()
    )


@router.post("/change-password")
def change_password(
    payload: ChangePasswordRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    auth_db: Session = Depends(get_auth_db),
    academic_db: Session = Depends(get_academic_db),
):
    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Current password is incorrect")
    if payload.current_password == payload.new_password:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="New password must differ from current password")

    current_user.password_hash = hash_password(payload.new_password)
    current_user.must_change_password = False
    auth_db.commit()

    log_audit_event(
        academic_db,
        actor_auth_user_id=current_user.id,
        actor_username=current_user.username,
        action="PASSWORD_CHANGED",
        entity_type="USER",
        entity_id=current_user.id,
        ip_address=get_client_ip(request),
    )
    return {"message": "Password changed successfully"}


@router.get("/me", response_model=UserMeOut)
def get_me(
    current_user: User = Depends(get_current_user),
    academic_db: Session = Depends(get_academic_db),
):
    return build_user_me(current_user, academic_db)


@router.patch("/me/profile", response_model=ProfileOut)
def update_my_profile(
    payload: ProfileUpdateRequest,
    current_user: User = Depends(get_current_user),
    academic_db: Session = Depends(get_academic_db),
):
    profile = academic_db.query(Profile).filter(Profile.auth_user_id == current_user.id).first()
    if not profile:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Profile not found")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(profile, field, value)
    academic_db.commit()
    academic_db.refresh(profile)
    return ProfileOut.model_validate(profile)
