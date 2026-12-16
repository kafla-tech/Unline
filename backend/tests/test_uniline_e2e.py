import os
import tempfile
from datetime import date, datetime, timedelta, timezone

# Use isolated temporary dual databases for tests
_tmp = tempfile.mkdtemp(prefix="uniline_test_")
os.environ["APP_ENV"] = "test"
os.environ["AUTH_DATABASE_URL"] = f"sqlite:///{os.path.join(_tmp, 'auth_test.db').replace(os.sep, '/')}"
os.environ["ACADEMIC_DATABASE_URL"] = f"sqlite:///{os.path.join(_tmp, 'academic_test.db').replace(os.sep, '/')}"

from fastapi.testclient import TestClient  # noqa: E402
from app.cli import create_super_admin  # noqa: E402
from app.database.session import init_all_databases  # noqa: E402
from app.main import app  # noqa: E402

init_all_databases()
create_super_admin("root_admin", "root@uniline.edu", "SuperSecret!123", "Root", "Admin")
client = TestClient(app)


def _login(identifier: str, password: str) -> dict:
    res = client.post("/api/v1/auth/login", json={"identifier": identifier, "password": password, "device_name": "pytest"})
    assert res.status_code == 200, res.text
    return res.json()


def _hdr(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def test_full_university_lifecycle_and_security():
    # --- TEST 1: Admin creates university entities ---
    admin_auth = _login("root_admin", "SuperSecret!123")
    ah = _hdr(admin_auth["access_token"])

    # Refresh token rotation check
    ref = client.post("/api/v1/auth/refresh", json={"refresh_token": admin_auth["refresh_token"]})
    assert ref.status_code == 200
    # Reusing old refresh token must fail
    ref_old = client.post("/api/v1/auth/refresh", json={"refresh_token": admin_auth["refresh_token"]})
    assert ref_old.status_code == 401

    fac = client.post("/api/v1/faculties", json={"name": "IT Faculty", "code": "ITF"}, headers=ah)
    assert fac.status_code == 201
    fac_id = fac.json()["id"]

    dept = client.post("/api/v1/departments", json={"faculty_id": fac_id, "name": "SE Dept", "code": "SED"}, headers=ah)
    assert dept.status_code == 201
    dept_id = dept.json()["id"]

    spec = client.post("/api/v1/specialties", json={"faculty_id": fac_id, "department_id": dept_id, "name": "Software Eng", "code": "SE01"}, headers=ah)
    assert spec.status_code == 201
    spec_id = spec.json()["id"]

    sem = client.post("/api/v1/semesters", json={
        "name": "Fall 2026", "academic_year": "2026-2027", "term_number": 1,
        "start_date": "2026-09-01", "end_date": "2027-01-31", "is_active": True
    }, headers=ah)
    assert sem.status_code == 201
    sem_id = sem.json()["id"]

    grp1 = client.post("/api/v1/groups", json={"specialty_id": spec_id, "name": "SE-23-1", "course_year": 3}, headers=ah)
    grp2 = client.post("/api/v1/groups", json={"specialty_id": spec_id, "name": "SE-23-2", "course_year": 3}, headers=ah)
    assert grp1.status_code == 201 and grp2.status_code == 201
    g1_id, g2_id = grp1.json()["id"], grp2.json()["id"]

    subj = client.post("/api/v1/subjects", json={"name": "Kotlin Mobile", "code": "KOT101", "color_hex": "#3DDC97"}, headers=ah)
    assert subj.status_code == 201
    subj_id = subj.json()["id"]

    room1 = client.post("/api/v1/classrooms", json={"building": "A", "room_number": "101", "capacity": 40}, headers=ah)
    room2 = client.post("/api/v1/classrooms", json={"building": "A", "room_number": "102", "capacity": 40}, headers=ah)
    assert room1.status_code == 201 and room2.status_code == 201
    r1_id, r2_id = room1.json()["id"], room2.json()["id"]

    # Create Teacher & 2 Students
    u_tc = client.post("/api/v1/users", json={
        "username": "tc_test", "email": "tc@uniline.edu", "password": "Password!123", "role": "TEACHER",
        "first_name": "Aidar", "last_name": "Sarsenov", "department_id": dept_id, "must_change_password": False
    }, headers=ah)
    assert u_tc.status_code == 201

    u_st1 = client.post("/api/v1/users", json={
        "username": "st1_test", "email": "st1@uniline.edu", "password": "Password!123", "role": "STUDENT",
        "first_name": "Alisher", "last_name": "Omarov", "faculty_id": fac_id, "specialty_id": spec_id, "group_id": g1_id,
        "must_change_password": False
    }, headers=ah)
    u_st2 = client.post("/api/v1/users", json={
        "username": "st2_test", "email": "st2@uniline.edu", "password": "Password!123", "role": "STUDENT",
        "first_name": "Aruzhan", "last_name": "Iskakova", "faculty_id": fac_id, "specialty_id": spec_id, "group_id": g2_id,
        "must_change_password": False
    }, headers=ah)
    assert u_st1.status_code == 201 and u_st2.status_code == 201

    tc_auth = _login("tc_test", "Password!123")
    st1_auth = _login("st1_test", "Password!123")
    st2_auth = _login("st2_test", "Password!123")
    th, s1h, s2h = _hdr(tc_auth["access_token"]), _hdr(st1_auth["access_token"]), _hdr(st2_auth["access_token"])

    tc_id = tc_auth["user"]["teacher_id"]
    st1_id = st1_auth["user"]["student_id"]

    # Assign teacher to group 1 + subject
    ta = client.post("/api/v1/teaching-assignments", json={
        "teacher_id": tc_id, "group_id": g1_id, "subject_id": subj_id, "semester_id": sem_id
    }, headers=ah)
    assert ta.status_code == 201

    # --- TEST 2 & 6: Schedule creation & Conflict detection ---
    sch1 = client.post("/api/v1/schedule", json={
        "semester_id": sem_id, "subject_id": subj_id, "group_id": g1_id, "teacher_id": tc_id, "classroom_id": r1_id,
        "day_of_week": 1, "start_time": "09:00:00", "end_time": "10:30:00",
        "lesson_type": "LECTURE", "week_parity": "ALL",
        "effective_from": "2026-09-01", "effective_to": "2027-01-31"
    }, headers=ah)
    assert sch1.status_code == 201
    tpl_id = sch1.json()["id"]

    # Conflict: same room at same time for group 2 -> MUST BE 409
    sch_conflict = client.post("/api/v1/schedule", json={
        "semester_id": sem_id, "subject_id": subj_id, "group_id": g2_id, "teacher_id": tc_id, "classroom_id": r1_id,
        "day_of_week": 1, "start_time": "09:30:00", "end_time": "11:00:00",
        "lesson_type": "PRACTICE", "week_parity": "ALL",
        "effective_from": "2026-09-01", "effective_to": "2027-01-31"
    }, headers=ah)
    assert sch_conflict.status_code == 409

    # Room finder: Monday 2026-12-14 09:00-10:30 -> room1 occupied, room2 free
    free_rooms = client.get("/api/v1/schedule/free-classrooms", params={
        "target_date": "2026-12-14", "start_time": "09:00:00", "end_time": "10:30:00"
    }, headers=ah)
    assert free_rooms.status_code == 200
    free_ids = [r["id"] for r in free_rooms.json()]
    assert r2_id in free_ids and r1_id not in free_ids

    # Student 1 sees class in schedule
    st1_sch = client.get("/api/v1/schedule", headers=s1h)
    assert st1_sch.status_code == 200 and len(st1_sch.json()) == 1

    # --- TEST 3 & 4: Teacher grades, QR attendance, assignments; Student submits & creates note ---
    qr_gen = client.post("/api/v1/attendance/qr/generate", json={
        "schedule_template_id": tpl_id, "session_date": date.today().isoformat(), "ttl_minutes": 10
    }, headers=th)
    assert qr_gen.status_code == 200
    qr_token = qr_gen.json()["qr_token"]

    # Student 2 (wrong group) tries QR -> MUST BE 403
    bad_qr = client.post("/api/v1/attendance/qr/check-in", json={"qr_token": qr_token}, headers=s2h)
    assert bad_qr.status_code == 403

    # Student 1 checks in -> 200, duplicate check-in -> 409
    ok_qr = client.post("/api/v1/attendance/qr/check-in", json={"qr_token": qr_token}, headers=s1h)
    assert ok_qr.status_code == 200
    dup_qr = client.post("/api/v1/attendance/qr/check-in", json={"qr_token": qr_token}, headers=s1h)
    assert dup_qr.status_code == 409

    # Teacher posts grade for Student 1
    gr = client.post("/api/v1/grades", json={
        "student_id": st1_id, "subject_id": subj_id, "score": 95, "max_score": 100, "comment": "Great!"
    }, headers=th)
    assert gr.status_code == 201
    grade_id = gr.json()["id"]

    # Teacher creates assignment & Student 1 submits
    asgn = client.post("/api/v1/assignments", json={
        "subject_id": subj_id, "group_id": g1_id, "title": "Lab 1", "description": "Build Compose UI",
        "due_at": (datetime.now(timezone.utc) + timedelta(days=5)).isoformat(), "max_score": 100
    }, headers=th)
    assert asgn.status_code == 201
    asgn_id = asgn.json()["id"]

    sub = client.post(f"/api/v1/assignments/{asgn_id}/submit", json={"answer_text": "Done!"}, headers=s1h)
    assert sub.status_code == 201

    # Student 1 creates personal note
    note = client.post("/api/v1/notes", json={"title": "Secret Study Note", "content": "Review Room DB"}, headers=s1h)
    assert note.status_code == 201
    note_id = note.json()["id"]

    # --- TEST 5: Teacher reschedules class -> Student gets notification ---
    exc = client.post(f"/api/v1/schedule/{tpl_id}/exceptions", json={
        "original_date": "2026-12-14", "exception_type": "RESCHEDULED",
        "new_start_time": "11:00:00", "new_end_time": "12:30:00", "reason": "Room maintenance"
    }, headers=th)
    assert exc.status_code == 201
    notifs = client.get("/api/v1/notifications", headers=s1h)
    assert notifs.status_code == 200
    assert any(n["type"] == "SCHEDULE_MOVED" for n in notifs.json()["items"])

    # --- TEST 7: Security & Isolation checks ---
    # Student 2 cannot read Student 1's grade directly
    assert client.get(f"/api/v1/grades/{grade_id}", headers=s2h).status_code == 403
    assert client.get("/api/v1/grades", params={"student_id": st1_id}, headers=s2h).status_code == 403
    # Student 2 cannot read Student 1's personal note
    assert client.get(f"/api/v1/notes/{note_id}", headers=s2h).status_code == 403
    # Teacher cannot view unassigned group 2 students
    assert client.get(f"/api/v1/groups/{g2_id}/students", headers=th).status_code == 403
    # Student cannot elevate own role or access admin users list
    assert client.get("/api/v1/users", headers=s1h).status_code == 403
    assert client.patch(f"/api/v1/users/{st1_auth['user']['id']}", json={"role": "ADMIN"}, headers=s1h).status_code == 403

    # Analytics & Audit logs work with real DB data
    dash = client.get("/api/v1/analytics/dashboard", headers=ah)
    assert dash.status_code == 200
    assert dash.json()["total_students"] == 2
    audits = client.get("/api/v1/audit-logs", headers=ah)
    assert audits.status_code == 200 and len(audits.json()) >= 5
