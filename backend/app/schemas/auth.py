from datetime import datetime
from typing import Optional
import uuid
from pydantic import BaseModel, EmailStr, Field

from app.models.auth import UserRole


class LoginRequest(BaseModel):
    identifier: str = Field(..., min_length=2, max_length=255, description="Username or email")
    password: str = Field(..., min_length=4, max_length=128)
    device_name: str = Field(default="Web Client", max_length=128)


class RefreshRequest(BaseModel):
    refresh_token: str = Field(..., min_length=16)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=4, max_length=128)
    new_password: str = Field(..., min_length=8, max_length=128)


class ResetPasswordRequest(BaseModel):
    new_password: str = Field(..., min_length=8, max_length=128)
    must_change_password: bool = True


class ProfileOut(BaseModel):
    id: uuid.UUID
    auth_user_id: uuid.UUID
    first_name: str
    last_name: str
    middle_name: Optional[str] = None
    full_name: str
    phone: Optional[str] = None
    avatar_url: Optional[str] = None
    bio: Optional[str] = None
    preferred_language: str
    theme_mode: str

    model_config = {"from_attributes": True}


class ProfileUpdateRequest(BaseModel):
    phone: Optional[str] = Field(default=None, max_length=32)
    avatar_url: Optional[str] = Field(default=None, max_length=500)
    bio: Optional[str] = Field(default=None, max_length=1000)
    preferred_language: Optional[str] = Field(default=None, pattern="^(ru|kk|en)$")
    theme_mode: Optional[str] = Field(default=None, pattern="^(dark|light|system)$")
    fcm_token: Optional[str] = Field(default=None, max_length=512)


class UserMeOut(BaseModel):
    id: uuid.UUID
    username: str
    email: str
    role: UserRole
    is_active: bool
    is_super_admin: bool
    must_change_password: bool
    last_login: Optional[datetime] = None
    profile: Optional[ProfileOut] = None
    student_id: Optional[uuid.UUID] = None
    group_id: Optional[uuid.UUID] = None
    group_name: Optional[str] = None
    faculty_name: Optional[str] = None
    specialty_name: Optional[str] = None
    course_year: Optional[int] = None
    teacher_id: Optional[uuid.UUID] = None
    department_name: Optional[str] = None


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserMeOut


class SessionOut(BaseModel):
    id: uuid.UUID
    device_name: str
    ip_address: Optional[str] = None
    created_at: datetime
    expires_at: datetime
    revoked_at: Optional[datetime] = None

    model_config = {"from_attributes": True}


class UserCreateRequest(BaseModel):
    username: str = Field(..., min_length=3, max_length=64)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    role: UserRole
    is_super_admin: bool = False
    must_change_password: bool = True
    first_name: str = Field(..., min_length=1, max_length=80)
    last_name: str = Field(..., min_length=1, max_length=80)
    middle_name: Optional[str] = Field(default=None, max_length=80)
    phone: Optional[str] = None
    # Student-specific optional fields
    student_card_number: Optional[str] = None
    faculty_id: Optional[uuid.UUID] = None
    specialty_id: Optional[uuid.UUID] = None
    group_id: Optional[uuid.UUID] = None
    course_year: int = 1
    # Teacher-specific optional fields
    department_id: Optional[uuid.UUID] = None
    position: str = "Lecturer"
    academic_degree: Optional[str] = None
    subject_ids: list[uuid.UUID] = Field(default_factory=list)


class UserUpdateRequest(BaseModel):
    email: Optional[EmailStr] = None
    is_active: Optional[bool] = None
    role: Optional[UserRole] = None
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    middle_name: Optional[str] = None
    phone: Optional[str] = None
    group_id: Optional[uuid.UUID] = None
    course_year: Optional[int] = None
    position: Optional[str] = None


class UserListItem(BaseModel):
    id: uuid.UUID
    username: str
    email: str
    role: UserRole
    is_active: bool
    is_super_admin: bool
    must_change_password: bool
    created_at: datetime
    last_login: Optional[datetime] = None
    full_name: str = ""
    student_card_number: Optional[str] = None
    group_name: Optional[str] = None
    department_name: Optional[str] = None
