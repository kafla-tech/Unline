from datetime import datetime, timezone
from typing import Optional
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.database.session import get_academic_db, get_auth_db
from app.models.academic import (
    Department,
    Faculty,
    Group,
    GroupMembership,
    Profile,
    Specialty,
    Student,
    Teacher,
    TeacherSubject,
)
from app.models.auth import User, UserRole, UserSession
from app.schemas.auth import ResetPasswordRequest, UserCreateRequest, UserListItem, UserUpdateRequest
from app.security.crypto import hash_password
from app.security.deps import get_client_ip, require_roles
from app.services.audit import log_audit_event

router = APIRouter(prefix="/users", tags=["Users Management"])


@router.get("", response_model=dict)
def list_users(
    role: Optional[UserRole] = None,
    search: Optional[str] = None,
    is_active: Optional[bool] = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=200),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
    auth_db: Session = Depends(get_auth_db),
    academic_db: Session = Depends(get_academic_db),
):
    q = auth_db.query(User)
    if role:
        q = q.filter(User.role == role)
    if is_active is not None:
        q = q.filter(User.is_active == is_active)
    if search:
        term = f"%{search.strip()}%"
        q = q.filter(or_(User.username.ilike(term), User.email.ilike(term)))

    total = q.count()
    users = q.order_by(User.created_at.desc()).offset((page - 1) * page_size).limit(page_size).all()

    user_ids = [u.id for u in users]
    profiles = {
        p.auth_user_id: p
        for p in academic_db.query(Profile).filter(Profile.auth_user_id.in_(user_ids)).all()
    }
    students = {
        s.auth_user_id: s
        for s in academic_db.query(Student).filter(Student.auth_user_id.in_(user_ids)).all()
    }
    teachers = {
        t.auth_user_id: t
        for t in academic_db.query(Teacher).filter(Teacher.auth_user_id.in_(user_ids)).all()
    }

    items: list[UserListItem] = []
    for u in users:
        prof = profiles.get(u.id)
        st = students.get(u.id)
        tc = teachers.get(u.id)
        items.append(
            UserListItem(
                id=u.id,
                username=u.username,
                email=u.email,
                role=u.role,
                is_active=u.is_active,
                is_super_admin=u.is_super_admin,
                must_change_password=u.must_change_password,
                created_at=u.created_at,
                last_login=u.last_login,
                full_name=prof.full_name if prof else u.username,
                student_card_number=st.student_card_number if st else None,
                group_name=st.group.name if (st and st.group) else None,
                department_name=tc.department.name if (tc and tc.department) else None,
            )
        )

    return {"items": items, "total": total, "page": page, "page_size": page_size}


@router.post("", response_model=UserListItem, status_code=status.HTTP_201_CREATED)
def create_user(
    payload: UserCreateRequest,
    request: Request,
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    auth_db: Session = Depends(get_auth_db),
    academic_db: Session = Depends(get_academic_db),
):
    if payload.role == UserRole.ADMIN and not admin.is_super_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only a super admin can create another administrator account",
        )

    existing = (
        auth_db.query(User)
        .filter(or_(User.username == payload.username, User.email == payload.email.lower()))
        .first()
    )
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Username or email already exists")

    # Validate academic references before creating auth user
    if payload.role == UserRole.STUDENT:
        if not payload.faculty_id or not payload.specialty_id:
            raise HTTPException(status_code=400, detail="faculty_id and specialty_id are required for students")
        if not academic_db.query(Faculty).filter(Faculty.id == payload.faculty_id).first():
            raise HTTPException(status_code=404, detail="Faculty not found")
        if not academic_db.query(Specialty).filter(Specialty.id == payload.specialty_id).first():
            raise HTTPException(status_code=404, detail="Specialty not found")
        if payload.group_id and not academic_db.query(Group).filter(Group.id == payload.group_id).first():
            raise HTTPException(status_code=404, detail="Group not found")

    if payload.role == UserRole.TEACHER:
        if not payload.department_id:
            raise HTTPException(status_code=400, detail="department_id is required for teachers")
        if not academic_db.query(Department).filter(Department.id == payload.department_id).first():
            raise HTTPException(status_code=404, detail="Department not found")

    auth_user = User(
        username=payload.username.strip(),
        email=payload.email.lower().strip(),
        password_hash=hash_password(payload.password),
        role=payload.role,
        is_active=True,
        is_super_admin=payload.is_super_admin if (payload.role == UserRole.ADMIN and admin.is_super_admin) else False,
        must_change_password=payload.must_change_password,
    )
    auth_db.add(auth_user)
    auth_db.commit()
    auth_db.refresh(auth_user)

    profile = Profile(
        auth_user_id=auth_user.id,
        first_name=payload.first_name.strip(),
        last_name=payload.last_name.strip(),
        middle_name=payload.middle_name.strip() if payload.middle_name else None,
        phone=payload.phone,
    )
    academic_db.add(profile)
    academic_db.flush()

    student_card = None
    group_name = None
    dept_name = None

    if payload.role == UserRole.STUDENT:
        card_num = payload.student_card_number or f"STU-{str(auth_user.id)[:8].upper()}"
        student = Student(
            auth_user_id=auth_user.id,
            profile_id=profile.id,
            student_card_number=card_num,
            faculty_id=payload.faculty_id,
            specialty_id=payload.specialty_id,
            current_group_id=payload.group_id,
            course_year=payload.course_year,
        )
        academic_db.add(student)
        academic_db.flush()
        if payload.group_id:
            academic_db.add(
                GroupMembership(
                    student_id=student.id,
                    group_id=payload.group_id,
                    specialty_id=payload.specialty_id,
                    reason="Initial enrollment",
                )
            )
            grp = academic_db.query(Group).filter(Group.id == payload.group_id).first()
            group_name = grp.name if grp else None
        student_card = card_num

    elif payload.role == UserRole.TEACHER:
        teacher = Teacher(
            auth_user_id=auth_user.id,
            profile_id=profile.id,
            department_id=payload.department_id,
            position=payload.position,
            academic_degree=payload.academic_degree,
        )
        academic_db.add(teacher)
        academic_db.flush()
        for sid in payload.subject_ids:
            academic_db.add(TeacherSubject(teacher_id=teacher.id, subject_id=sid))
        dept = academic_db.query(Department).filter(Department.id == payload.department_id).first()
        dept_name = dept.name if dept else None

    academic_db.commit()

    log_audit_event(
        academic_db,
        actor_auth_user_id=admin.id,
        actor_username=admin.username,
        action="USER_CREATED",
        entity_type="USER",
        entity_id=auth_user.id,
        new_values={"username": auth_user.username, "role": auth_user.role.value, "email": auth_user.email},
        ip_address=get_client_ip(request),
    )

    return UserListItem(
        id=auth_user.id,
        username=auth_user.username,
        email=auth_user.email,
        role=auth_user.role,
        is_active=auth_user.is_active,
        is_super_admin=auth_user.is_super_admin,
        must_change_password=auth_user.must_change_password,
        created_at=auth_user.created_at,
        last_login=auth_user.last_login,
        full_name=profile.full_name,
        student_card_number=student_card,
        group_name=group_name,
        department_name=dept_name,
    )


@router.patch("/{user_id}", response_model=UserListItem)
def update_user(
    user_id: uuid.UUID,
    payload: UserUpdateRequest,
    request: Request,
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    auth_db: Session = Depends(get_auth_db),
    academic_db: Session = Depends(get_academic_db),
):
    user = auth_db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    old_snapshot = {"role": user.role.value, "is_active": user.is_active, "email": user.email}

    if payload.role is not None and payload.role != user.role:
        if payload.role == UserRole.ADMIN and not admin.is_super_admin:
            raise HTTPException(status_code=403, detail="Only super admin can promote a user to ADMIN")
        user.role = payload.role

    if payload.email is not None:
        user.email = payload.email.lower().strip()
    if payload.is_active is not None:
        user.is_active = payload.is_active
        if not payload.is_active:
            # Revoke active sessions immediately when blocking a user
            now = datetime.now(timezone.utc)
            for s in auth_db.query(UserSession).filter(UserSession.user_id == user.id, UserSession.revoked_at.is_(None)):
                s.revoked_at = now

    auth_db.commit()

    profile = academic_db.query(Profile).filter(Profile.auth_user_id == user.id).first()
    if profile:
        if payload.first_name is not None:
            profile.first_name = payload.first_name.strip()
        if payload.last_name is not None:
            profile.last_name = payload.last_name.strip()
        if payload.middle_name is not None:
            profile.middle_name = payload.middle_name.strip()
        if payload.phone is not None:
            profile.phone = payload.phone

    student = academic_db.query(Student).filter(Student.auth_user_id == user.id).first()
    if student:
        if payload.course_year is not None:
            student.course_year = payload.course_year
        if payload.group_id is not None and payload.group_id != student.current_group_id:
            now = datetime.now(timezone.utc)
            prev_mem = (
                academic_db.query(GroupMembership)
                .filter(GroupMembership.student_id == student.id, GroupMembership.left_at.is_(None))
                .first()
            )
            if prev_mem:
                prev_mem.left_at = now
            student.current_group_id = payload.group_id
            academic_db.add(
                GroupMembership(
                    student_id=student.id,
                    group_id=payload.group_id,
                    specialty_id=student.specialty_id,
                    reason="Admin group transfer",
                )
            )
            log_audit_event(
                academic_db,
                actor_auth_user_id=admin.id,
                actor_username=admin.username,
                action="STUDENT_TRANSFERRED",
                entity_type="STUDENT",
                entity_id=student.id,
                new_values={"new_group_id": str(payload.group_id)},
                ip_address=get_client_ip(request),
            )

    teacher = academic_db.query(Teacher).filter(Teacher.auth_user_id == user.id).first()
    if teacher and payload.position is not None:
        teacher.position = payload.position

    academic_db.commit()

    log_audit_event(
        academic_db,
        actor_auth_user_id=admin.id,
        actor_username=admin.username,
        action="USER_UPDATED" if user.is_active else "USER_BLOCKED",
        entity_type="USER",
        entity_id=user.id,
        old_values=old_snapshot,
        new_values={"role": user.role.value, "is_active": user.is_active, "email": user.email},
        ip_address=get_client_ip(request),
    )

    return UserListItem(
        id=user.id,
        username=user.username,
        email=user.email,
        role=user.role,
        is_active=user.is_active,
        is_super_admin=user.is_super_admin,
        must_change_password=user.must_change_password,
        created_at=user.created_at,
        last_login=user.last_login,
        full_name=profile.full_name if profile else user.username,
        student_card_number=student.student_card_number if student else None,
        group_name=student.group.name if (student and student.group) else None,
        department_name=teacher.department.name if (teacher and teacher.department) else None,
    )


@router.post("/{user_id}/reset-password")
def admin_reset_password(
    user_id: uuid.UUID,
    payload: ResetPasswordRequest,
    request: Request,
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    auth_db: Session = Depends(get_auth_db),
    academic_db: Session = Depends(get_academic_db),
):
    user = auth_db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    user.password_hash = hash_password(payload.new_password)
    user.must_change_password = payload.must_change_password
    user.failed_login_attempts = 0
    user.locked_until = None
    now = datetime.now(timezone.utc)
    for s in auth_db.query(UserSession).filter(UserSession.user_id == user.id, UserSession.revoked_at.is_(None)):
        s.revoked_at = now
    auth_db.commit()

    log_audit_event(
        academic_db,
        actor_auth_user_id=admin.id,
        actor_username=admin.username,
        action="PASSWORD_RESET_BY_ADMIN",
        entity_type="USER",
        entity_id=user.id,
        ip_address=get_client_ip(request),
    )
    return {"message": "Password reset successfully"}


@router.delete("/{user_id}")
def deactivate_user(
    user_id: uuid.UUID,
    request: Request,
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    auth_db: Session = Depends(get_auth_db),
    academic_db: Session = Depends(get_academic_db),
):
    """Soft-deactivate user to preserve academic history (grades, attendance, submissions)."""
    user = auth_db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if user.id == admin.id:
        raise HTTPException(status_code=400, detail="Cannot deactivate your own admin account")

    user.is_active = False
    now = datetime.now(timezone.utc)
    for s in auth_db.query(UserSession).filter(UserSession.user_id == user.id, UserSession.revoked_at.is_(None)):
        s.revoked_at = now
    auth_db.commit()

    log_audit_event(
        academic_db,
        actor_auth_user_id=admin.id,
        actor_username=admin.username,
        action="USER_DEACTIVATED",
        entity_type="USER",
        entity_id=user.id,
        ip_address=get_client_ip(request),
    )
    return {"message": "User deactivated; academic history preserved"}
