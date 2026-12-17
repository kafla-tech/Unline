from datetime import date
from typing import Optional
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.database.session import get_academic_db
from app.models.academic import (
    Classroom,
    ClassroomType,
    Department,
    Faculty,
    Group,
    GroupMembership,
    Semester,
    Specialty,
    Student,
    Subject,
    Teacher,
    TeacherSubject,
    TeachingAssignment,
)
from app.models.auth import User, UserRole
from app.security.deps import get_client_ip, get_current_user, require_roles
from app.services.audit import log_audit_event

router = APIRouter(tags=["University Structure"])


# -----------------------------------------------------------------------------
# Schemas
# -----------------------------------------------------------------------------

class FacultyIn(BaseModel):
    name: str = Field(..., min_length=2, max_length=160)
    code: str = Field(..., min_length=2, max_length=24)
    description: Optional[str] = None
    dean_name: Optional[str] = None


class DepartmentIn(BaseModel):
    faculty_id: uuid.UUID
    name: str = Field(..., min_length=2, max_length=160)
    code: str = Field(..., min_length=2, max_length=24)
    head_name: Optional[str] = None


class SpecialtyIn(BaseModel):
    faculty_id: uuid.UUID
    department_id: Optional[uuid.UUID] = None
    name: str = Field(..., min_length=2, max_length=160)
    code: str = Field(..., min_length=2, max_length=32)
    degree_level: str = "Bachelor"
    duration_years: int = Field(default=4, ge=1, le=6)


class SemesterIn(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    academic_year: str = Field(..., min_length=4, max_length=20)
    term_number: int = Field(default=1, ge=1, le=3)
    start_date: date
    end_date: date
    is_active: bool = False
    grading_scale: str = "POINTS_100"


class GroupIn(BaseModel):
    specialty_id: uuid.UUID
    name: str = Field(..., min_length=2, max_length=48)
    course_year: int = Field(default=1, ge=1, le=6)
    admission_year: int = Field(default=2024, ge=2015, le=2040)
    curator_teacher_id: Optional[uuid.UUID] = None


class SubjectIn(BaseModel):
    name: str = Field(..., min_length=2, max_length=160)
    code: str = Field(..., min_length=2, max_length=32)
    department_id: Optional[uuid.UUID] = None
    credits: int = Field(default=3, ge=1, le=12)
    color_hex: str = Field(default="#3DDC97", pattern="^#[0-9A-Fa-f]{6}$")
    description: Optional[str] = None


class ClassroomIn(BaseModel):
    building: str = Field(..., min_length=1, max_length=64)
    room_number: str = Field(..., min_length=1, max_length=32)
    floor: int = Field(default=1, ge=-2, le=50)
    capacity: int = Field(default=30, ge=1, le=1000)
    classroom_type: ClassroomType = ClassroomType.SEMINAR_ROOM
    has_projector: bool = True
    has_computers: bool = False


class TeachingAssignmentIn(BaseModel):
    teacher_id: uuid.UUID
    group_id: uuid.UUID
    subject_id: uuid.UUID
    semester_id: uuid.UUID


# -----------------------------------------------------------------------------
# Faculties
# -----------------------------------------------------------------------------

@router.get("/faculties")
def list_faculties(
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_academic_db),
):
    items = db.query(Faculty).order_by(Faculty.name).all()
    return [
        {
            "id": str(f.id),
            "name": f.name,
            "code": f.code,
            "description": f.description,
            "dean_name": f.dean_name,
            "departments_count": len(f.departments),
            "specialties_count": len(f.specialties),
        }
        for f in items
    ]


@router.post("/faculties", status_code=status.HTTP_201_CREATED)
def create_faculty(
    payload: FacultyIn,
    request: Request,
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_academic_db),
):
    if db.query(Faculty).filter((Faculty.code == payload.code) | (Faculty.name == payload.name)).first():
        raise HTTPException(status_code=409, detail="Faculty with this name or code already exists")
    obj = Faculty(**payload.model_dump())
    db.add(obj)
    db.commit()
    db.refresh(obj)
    log_audit_event(
        db, actor_auth_user_id=admin.id, actor_username=admin.username,
        action="FACULTY_CREATED", entity_type="FACULTY", entity_id=obj.id,
        new_values=payload.model_dump(), ip_address=get_client_ip(request),
    )
    return {"id": str(obj.id), "name": obj.name, "code": obj.code, "description": obj.description, "dean_name": obj.dean_name}


@router.delete("/faculties/{faculty_id}")
def delete_faculty(
    faculty_id: uuid.UUID,
    request: Request,
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_academic_db),
):
    obj = db.query(Faculty).filter(Faculty.id == faculty_id).first()
    if not obj:
        raise HTTPException(status_code=404, detail="Faculty not found")
    if obj.departments or obj.specialties:
        raise HTTPException(status_code=409, detail="Cannot delete faculty with existing departments or specialties")
    db.delete(obj)
    db.commit()
    log_audit_event(
        db, actor_auth_user_id=admin.id, actor_username=admin.username,
        action="FACULTY_DELETED", entity_type="FACULTY", entity_id=faculty_id,
        ip_address=get_client_ip(request),
    )
    return {"message": "Faculty deleted"}


# -----------------------------------------------------------------------------
# Departments
# -----------------------------------------------------------------------------

@router.get("/departments")
def list_departments(
    faculty_id: Optional[uuid.UUID] = None,
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_academic_db),
):
    q = db.query(Department)
    if faculty_id:
        q = q.filter(Department.faculty_id == faculty_id)
    items = q.order_by(Department.name).all()
    return [
        {
            "id": str(d.id),
            "faculty_id": str(d.faculty_id),
            "faculty_name": d.faculty.name if d.faculty else "",
            "name": d.name,
            "code": d.code,
            "head_name": d.head_name,
        }
        for d in items
    ]


@router.post("/departments", status_code=status.HTTP_201_CREATED)
def create_department(
    payload: DepartmentIn,
    request: Request,
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_academic_db),
):
    if not db.query(Faculty).filter(Faculty.id == payload.faculty_id).first():
        raise HTTPException(status_code=404, detail="Faculty not found")
    if db.query(Department).filter(Department.code == payload.code).first():
        raise HTTPException(status_code=409, detail="Department code already exists")
    obj = Department(**payload.model_dump())
    db.add(obj)
    db.commit()
    db.refresh(obj)
    log_audit_event(
        db, actor_auth_user_id=admin.id, actor_username=admin.username,
        action="DEPARTMENT_CREATED", entity_type="DEPARTMENT", entity_id=obj.id,
        new_values={"name": obj.name, "code": obj.code}, ip_address=get_client_ip(request),
    )
    return {"id": str(obj.id), "faculty_id": str(obj.faculty_id), "name": obj.name, "code": obj.code, "head_name": obj.head_name}


# -----------------------------------------------------------------------------
# Specialties
# -----------------------------------------------------------------------------

@router.get("/specialties")
def list_specialties(
    faculty_id: Optional[uuid.UUID] = None,
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_academic_db),
):
    q = db.query(Specialty)
    if faculty_id:
        q = q.filter(Specialty.faculty_id == faculty_id)
    items = q.order_by(Specialty.name).all()
    return [
        {
            "id": str(s.id),
            "faculty_id": str(s.faculty_id),
            "faculty_name": s.faculty.name if s.faculty else "",
            "department_id": str(s.department_id) if s.department_id else None,
            "name": s.name,
            "code": s.code,
            "degree_level": s.degree_level,
            "duration_years": s.duration_years,
        }
        for s in items
    ]


@router.post("/specialties", status_code=status.HTTP_201_CREATED)
def create_specialty(
    payload: SpecialtyIn,
    request: Request,
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_academic_db),
):
    if not db.query(Faculty).filter(Faculty.id == payload.faculty_id).first():
        raise HTTPException(status_code=404, detail="Faculty not found")
    if db.query(Specialty).filter(Specialty.code == payload.code).first():
        raise HTTPException(status_code=409, detail="Specialty code already exists")
    obj = Specialty(**payload.model_dump())
    db.add(obj)
    db.commit()
    db.refresh(obj)
    log_audit_event(
        db, actor_auth_user_id=admin.id, actor_username=admin.username,
        action="SPECIALTY_CREATED", entity_type="SPECIALTY", entity_id=obj.id,
        new_values={"name": obj.name, "code": obj.code}, ip_address=get_client_ip(request),
    )
    return {"id": str(obj.id), "faculty_id": str(obj.faculty_id), "name": obj.name, "code": obj.code}


# -----------------------------------------------------------------------------
# Semesters
# -----------------------------------------------------------------------------

@router.get("/semesters")
def list_semesters(
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_academic_db),
):
    items = db.query(Semester).order_by(Semester.start_date.desc()).all()
    return [
        {
            "id": str(s.id),
            "name": s.name,
            "academic_year": s.academic_year,
            "term_number": s.term_number,
            "start_date": s.start_date.isoformat(),
            "end_date": s.end_date.isoformat(),
            "is_active": s.is_active,
            "grading_scale": s.grading_scale,
        }
        for s in items
    ]


@router.post("/semesters", status_code=status.HTTP_201_CREATED)
def create_semester(
    payload: SemesterIn,
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_academic_db),
):
    if payload.end_date <= payload.start_date:
        raise HTTPException(status_code=400, detail="Semester end_date must be after start_date")
    if payload.is_active:
        db.query(Semester).update({Semester.is_active: False})
    obj = Semester(**payload.model_dump())
    db.add(obj)
    db.commit()
    db.refresh(obj)
    return {
        "id": str(obj.id),
        "name": obj.name,
        "academic_year": obj.academic_year,
        "term_number": obj.term_number,
        "start_date": obj.start_date.isoformat(),
        "end_date": obj.end_date.isoformat(),
        "is_active": obj.is_active,
        "grading_scale": obj.grading_scale,
    }


# -----------------------------------------------------------------------------
# Groups & Students
# -----------------------------------------------------------------------------

@router.get("/groups")
def list_groups(
    specialty_id: Optional[uuid.UUID] = None,
    search: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_academic_db),
):
    q = db.query(Group).filter(Group.is_active.is_(True))
    if specialty_id:
        q = q.filter(Group.specialty_id == specialty_id)
    if search:
        q = q.filter(Group.name.ilike(f"%{search.strip()}%"))

    # Teacher only sees assigned groups
    if current_user.role == UserRole.TEACHER:
        teacher = db.query(Teacher).filter(Teacher.auth_user_id == current_user.id).first()
        if not teacher:
            return []
        assigned_gids = [
            ta.group_id
            for ta in db.query(TeachingAssignment).filter(TeachingAssignment.teacher_id == teacher.id).all()
        ]
        q = q.filter(Group.id.in_(assigned_gids))
    elif current_user.role == UserRole.STUDENT:
        student = db.query(Student).filter(Student.auth_user_id == current_user.id).first()
        if not student or not student.current_group_id:
            return []
        q = q.filter(Group.id == student.current_group_id)

    groups = q.order_by(Group.name).all()
    result = []
    for g in groups:
        st_count = db.query(Student).filter(Student.current_group_id == g.id).count()
        result.append({
            "id": str(g.id),
            "name": g.name,
            "specialty_id": str(g.specialty_id),
            "specialty_name": g.specialty.name if g.specialty else "",
            "faculty_name": g.specialty.faculty.name if (g.specialty and g.specialty.faculty) else "",
            "course_year": g.course_year,
            "admission_year": g.admission_year,
            "students_count": st_count,
        })
    return result


@router.post("/groups", status_code=status.HTTP_201_CREATED)
def create_group(
    payload: GroupIn,
    request: Request,
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_academic_db),
):
    if not db.query(Specialty).filter(Specialty.id == payload.specialty_id).first():
        raise HTTPException(status_code=404, detail="Specialty not found")
    if db.query(Group).filter(Group.name == payload.name).first():
        raise HTTPException(status_code=409, detail="Group name already exists")
    obj = Group(**payload.model_dump())
    db.add(obj)
    db.commit()
    db.refresh(obj)
    log_audit_event(
        db, actor_auth_user_id=admin.id, actor_username=admin.username,
        action="GROUP_CREATED", entity_type="GROUP", entity_id=obj.id,
        new_values={"name": obj.name, "course_year": obj.course_year}, ip_address=get_client_ip(request),
    )
    return {"id": str(obj.id), "name": obj.name, "specialty_id": str(obj.specialty_id), "course_year": obj.course_year}


@router.get("/groups/{group_id}/students")
def list_group_students(
    group_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_academic_db),
):
    if current_user.role == UserRole.STUDENT:
        st = db.query(Student).filter(Student.auth_user_id == current_user.id).first()
        if not st or st.current_group_id != group_id:
            raise HTTPException(status_code=403, detail="Cannot view students of another group")
    elif current_user.role == UserRole.TEACHER:
        tc = db.query(Teacher).filter(Teacher.auth_user_id == current_user.id).first()
        if not tc:
            raise HTTPException(status_code=403, detail="Teacher profile not found")
        has_access = (
            db.query(TeachingAssignment)
            .filter(TeachingAssignment.teacher_id == tc.id, TeachingAssignment.group_id == group_id)
            .first()
        )
        if not has_access:
            raise HTTPException(status_code=403, detail="You are not assigned to this group")

    students = db.query(Student).filter(Student.current_group_id == group_id).all()
    return [
        {
            "id": str(s.id),
            "auth_user_id": str(s.auth_user_id),
            "student_card_number": s.student_card_number,
            "full_name": s.profile.full_name if s.profile else "",
            "course_year": s.course_year,
            "status": s.status.value,
        }
        for s in students
    ]


@router.get("/students")
def list_students(
    group_id: Optional[uuid.UUID] = None,
    faculty_id: Optional[uuid.UUID] = None,
    search: Optional[str] = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=200),
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.TEACHER)),
    db: Session = Depends(get_academic_db),
):
    q = db.query(Student)
    if current_user.role == UserRole.TEACHER:
        tc = db.query(Teacher).filter(Teacher.auth_user_id == current_user.id).first()
        if not tc:
            return {"items": [], "total": 0}
        gids = [
            ta.group_id
            for ta in db.query(TeachingAssignment).filter(TeachingAssignment.teacher_id == tc.id).all()
        ]
        q = q.filter(Student.current_group_id.in_(gids))

    if group_id:
        q = q.filter(Student.current_group_id == group_id)
    if faculty_id:
        q = q.filter(Student.faculty_id == faculty_id)

    all_students = q.all()
    if search:
        term = search.strip().lower()
        all_students = [
            s for s in all_students
            if term in (s.profile.full_name.lower() if s.profile else "")
            or term in s.student_card_number.lower()
        ]

    total = len(all_students)
    sliced = all_students[(page - 1) * page_size : page * page_size]
    return {
        "total": total,
        "items": [
            {
                "id": str(s.id),
                "auth_user_id": str(s.auth_user_id),
                "student_card_number": s.student_card_number,
                "full_name": s.profile.full_name if s.profile else "",
                "faculty_id": str(s.faculty_id),
                "faculty_name": s.faculty.name if s.faculty else "",
                "specialty_id": str(s.specialty_id),
                "specialty_name": s.specialty.name if s.specialty else "",
                "group_id": str(s.current_group_id) if s.current_group_id else None,
                "group_name": s.group.name if s.group else None,
                "course_year": s.course_year,
                "status": s.status.value,
            }
            for s in sliced
        ],
    }


@router.get("/teachers")
def list_teachers(
    department_id: Optional[uuid.UUID] = None,
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_academic_db),
):
    q = db.query(Teacher).filter(Teacher.is_active.is_(True))
    if department_id:
        q = q.filter(Teacher.department_id == department_id)
    teachers = q.all()
    return [
        {
            "id": str(t.id),
            "auth_user_id": str(t.auth_user_id),
            "full_name": t.profile.full_name if t.profile else "",
            "department_id": str(t.department_id),
            "department_name": t.department.name if t.department else "",
            "position": t.position,
            "academic_degree": t.academic_degree,
        }
        for t in teachers
    ]


@router.post("/teaching-assignments", status_code=status.HTTP_201_CREATED)
def create_teaching_assignment(
    payload: TeachingAssignmentIn,
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_academic_db),
):
    existing = (
        db.query(TeachingAssignment)
        .filter(
            TeachingAssignment.teacher_id == payload.teacher_id,
            TeachingAssignment.group_id == payload.group_id,
            TeachingAssignment.subject_id == payload.subject_id,
            TeachingAssignment.semester_id == payload.semester_id,
        )
        .first()
    )
    if existing:
        return {"id": str(existing.id), "message": "Already assigned"}
    obj = TeachingAssignment(**payload.model_dump())
    db.add(obj)
    db.commit()
    db.refresh(obj)
    return {"id": str(obj.id)}


# -----------------------------------------------------------------------------
# Subjects & Classrooms
# -----------------------------------------------------------------------------

@router.get("/subjects")
def list_subjects(
    search: Optional[str] = None,
    group_id: Optional[uuid.UUID] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_academic_db),
):
    q = db.query(Subject)
    if current_user.role == UserRole.TEACHER:
        tc = db.query(Teacher).filter(Teacher.auth_user_id == current_user.id).first()
        if not tc:
            return []
        spec_sids = {
            ts.subject_id
            for ts in db.query(TeacherSubject).filter(TeacherSubject.teacher_id == tc.id).all()
        }
        if group_id:
            grp_sids = {
                ta.subject_id
                for ta in db.query(TeachingAssignment)
                .filter(TeachingAssignment.teacher_id == tc.id, TeachingAssignment.group_id == group_id)
                .all()
            }
            if not grp_sids:
                return []
            allowed_sids = (grp_sids & spec_sids) if spec_sids else grp_sids
            if not allowed_sids:
                allowed_sids = spec_sids
        else:
            allowed_sids = spec_sids or {
                ta.subject_id
                for ta in db.query(TeachingAssignment).filter(TeachingAssignment.teacher_id == tc.id).all()
            }
        if not allowed_sids:
            return []
        q = q.filter(Subject.id.in_(list(allowed_sids)))
    if search:
        term = f"%{search.strip()}%"
        q = q.filter((Subject.name.ilike(term)) | (Subject.code.ilike(term)))
    items = q.order_by(Subject.name).all()
    return [
        {
            "id": str(s.id),
            "name": s.name,
            "code": s.code,
            "department_id": str(s.department_id) if s.department_id else None,
            "credits": s.credits,
            "color_hex": s.color_hex,
            "description": s.description,
        }
        for s in items
    ]


@router.post("/subjects", status_code=status.HTTP_201_CREATED)
def create_subject(
    payload: SubjectIn,
    request: Request,
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_academic_db),
):
    if db.query(Subject).filter(Subject.code == payload.code).first():
        raise HTTPException(status_code=409, detail="Subject code already exists")
    obj = Subject(**payload.model_dump())
    db.add(obj)
    db.commit()
    db.refresh(obj)
    log_audit_event(
        db, actor_auth_user_id=admin.id, actor_username=admin.username,
        action="SUBJECT_CREATED", entity_type="SUBJECT", entity_id=obj.id,
        new_values={"name": obj.name, "code": obj.code, "color_hex": obj.color_hex},
        ip_address=get_client_ip(request),
    )
    return {
        "id": str(obj.id), "name": obj.name, "code": obj.code,
        "credits": obj.credits, "color_hex": obj.color_hex, "description": obj.description,
    }


@router.get("/classrooms")
def list_classrooms(
    building: Optional[str] = None,
    classroom_type: Optional[ClassroomType] = None,
    _user: User = Depends(get_current_user),
    db: Session = Depends(get_academic_db),
):
    q = db.query(Classroom).filter(Classroom.is_active.is_(True))
    if building:
        q = q.filter(Classroom.building.ilike(f"%{building.strip()}%"))
    if classroom_type:
        q = q.filter(Classroom.classroom_type == classroom_type)
    items = q.order_by(Classroom.building, Classroom.room_number).all()
    return [
        {
            "id": str(c.id),
            "building": c.building,
            "room_number": c.room_number,
            "floor": c.floor,
            "capacity": c.capacity,
            "classroom_type": c.classroom_type.value,
            "has_projector": c.has_projector,
            "has_computers": c.has_computers,
        }
        for c in items
    ]


@router.post("/classrooms", status_code=status.HTTP_201_CREATED)
def create_classroom(
    payload: ClassroomIn,
    request: Request,
    admin: User = Depends(require_roles(UserRole.ADMIN)),
    db: Session = Depends(get_academic_db),
):
    dup = (
        db.query(Classroom)
        .filter(Classroom.building == payload.building, Classroom.room_number == payload.room_number)
        .first()
    )
    if dup:
        raise HTTPException(status_code=409, detail="Classroom already exists in this building")
    obj = Classroom(**payload.model_dump())
    db.add(obj)
    db.commit()
    db.refresh(obj)
    log_audit_event(
        db, actor_auth_user_id=admin.id, actor_username=admin.username,
        action="CLASSROOM_CREATED", entity_type="CLASSROOM", entity_id=obj.id,
        new_values={"building": obj.building, "room_number": obj.room_number},
        ip_address=get_client_ip(request),
    )
    return {
        "id": str(obj.id), "building": obj.building, "room_number": obj.room_number,
        "floor": obj.floor, "capacity": obj.capacity, "classroom_type": obj.classroom_type.value,
    }
