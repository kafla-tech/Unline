"""Development Seed Script for UniLine (Section 28 Specification).

Creates:
- 2 Faculties
- 3 Departments
- 4 Specialties
- 6 Groups (SE-23-1, SE-23-2, SE-24-1, IS-23-1, CS-23-1, AM-24-1)
- 10 Teachers
- 60 Students
- 15 Subjects (with UniLine Metro colors)
- 20 Classrooms
- 2 Semesters
- Full conflict-free weekly schedule
- Assignments, grades, attendance records, announcements, calendar events
- Dev accounts (ONLY allowed when APP_ENV=development)
"""
from datetime import date, datetime, time, timedelta, timezone
import sys

from app.core.config import get_settings
from app.database.session import AcademicSessionLocal, AuthSessionLocal, init_all_databases
from app.models.academic import (
    Announcement,
    AnnouncementTarget,
    Assignment,
    AttendanceRecord,
    AttendanceSession,
    AttendanceStatus,
    CalendarEvent,
    Classroom,
    ClassroomType,
    Department,
    Faculty,
    Grade,
    Group,
    GroupMembership,
    LessonType,
    Notification,
    NotificationType,
    PersonalNote,
    Profile,
    ScheduleTemplate,
    Semester,
    Specialty,
    Student,
    Subject,
    Teacher,
    TeacherSubject,
    TeachingAssignment,
    WeekParity,
)
from app.models.auth import User, UserRole
from app.security.crypto import hash_password
from app.services.schedule import compute_letter_grade


def run_seed() -> None:
    settings = get_settings()
    if settings.APP_ENV != "development":
        print("[ABORT] Seed script is strictly allowed only in APP_ENV=development.")
        sys.exit(1)

    init_all_databases()
    auth_db = AuthSessionLocal()
    db = AcademicSessionLocal()

    try:
        if db.query(Faculty).count() > 0:
            print("[INFO] Database already seeded. Skipping.")
            return

        print("[SEED] Populating UniLine development data...")

        # 1. Admins (Super Admin + Regular Admin)
        super_admin = User(
            username="superadmin",
            email="superadmin@uniline.edu",
            password_hash=hash_password("UniLineSuper!2026"),
            role=UserRole.ADMIN,
            is_active=True,
            is_super_admin=True,
            must_change_password=False,
        )
        regular_admin = User(
            username="dean_admin",
            email="dean@uniline.edu",
            password_hash=hash_password("UniLineAdmin!2026"),
            role=UserRole.ADMIN,
            is_active=True,
            is_super_admin=False,
            must_change_password=False,
        )
        auth_db.add_all([super_admin, regular_admin])
        auth_db.commit()
        auth_db.refresh(super_admin)
        auth_db.refresh(regular_admin)

        db.add_all([
            Profile(auth_user_id=super_admin.id, first_name="Арман", last_name="Нурланов", middle_name="Серикович"),
            Profile(auth_user_id=regular_admin.id, first_name="Динара", last_name="Алимова", middle_name="Кайратовна"),
        ])

        # 2. 2 Faculties
        f_it = Faculty(
            name="Факультет информационных технологий",
            code="FIT",
            description="Подготовка инженеров ПО, специалистов по кибербезопасности и ИС",
            dean_name="проф. Тимур Сагынтаев",
        )
        f_eng = Faculty(
            name="Факультет инженерии и естественных наук",
            code="FENS",
            description="Прикладная математика, физика и инженерные системы",
            dean_name="проф. Елена Соколова",
        )
        db.add_all([f_it, f_eng])
        db.flush()

        # 3. 3 Departments
        d_se = Department(faculty_id=f_it.id, name="Кафедра программной инженерии", code="DSE", head_name="доц. Кайрат Беков")
        d_is = Department(faculty_id=f_it.id, name="Кафедра информационных систем и ИБ", code="DIS", head_name="доц. Асель Муратова")
        d_math = Department(faculty_id=f_eng.id, name="Кафедра высшей математики и физики", code="DMP", head_name="проф. Игорь Волков")
        db.add_all([d_se, d_is, d_math])
        db.flush()

        # 4. 4 Specialties
        sp_se = Specialty(faculty_id=f_it.id, department_id=d_se.id, name="Software Engineering", code="6B06101")
        sp_is = Specialty(faculty_id=f_it.id, department_id=d_is.id, name="Information Systems", code="6B06102")
        sp_cs = Specialty(faculty_id=f_it.id, department_id=d_is.id, name="Cybersecurity", code="6B06301")
        sp_am = Specialty(faculty_id=f_eng.id, department_id=d_math.id, name="Applied Mathematics", code="6B05401")
        db.add_all([sp_se, sp_is, sp_cs, sp_am])
        db.flush()

        # 5. 2 Semesters
        sem_prev = Semester(
            name="Весна 2026",
            academic_year="2025-2026",
            term_number=2,
            start_date=date(2026, 1, 15),
            end_date=date(2026, 6, 15),
            is_active=False,
        )
        sem_curr = Semester(
            name="Осень 2026",
            academic_year="2026-2027",
            term_number=1,
            start_date=date(2026, 9, 1),
            end_date=date(2027, 2, 28),
            is_active=True,
        )
        db.add_all([sem_prev, sem_curr])
        db.flush()

        # 6. 6 Groups
        groups_spec = [
            ("SE-23-1", sp_se, 3, 2023),
            ("SE-23-2", sp_se, 3, 2023),
            ("SE-24-1", sp_se, 2, 2024),
            ("IS-23-1", sp_is, 3, 2023),
            ("CS-23-1", sp_cs, 3, 2023),
            ("AM-24-1", sp_am, 2, 2024),
        ]
        groups: list[Group] = []
        for gname, sp, yr, adm in groups_spec:
            g = Group(name=gname, specialty_id=sp.id, course_year=yr, admission_year=adm)
            db.add(g)
            groups.append(g)
        db.flush()

        # 7. 15 Subjects (Metro colors)
        subjects_spec = [
            ("Высшая математика", "MATH101", d_math, 4, "#4DA8FF"),
            ("Программирование на Kotlin", "CS201", d_se, 5, "#3DDC97"),
            ("Физика", "PHYS102", d_math, 4, "#A78BFA"),
            ("Английский язык (IT)", "ENG105", d_is, 3, "#FFC857"),
            ("Алгоритмы и структуры данных", "CS202", d_se, 5, "#3DDC97"),
            ("Базы данных PostgreSQL", "DB301", d_is, 4, "#4DA8FF"),
            ("Компьютерные сети", "NET302", d_is, 4, "#FF6B6B"),
            ("Операционные системы", "OS303", d_se, 4, "#A78BFA"),
            ("Веб-разработка React & TS", "WEB304", d_se, 4, "#3DDC97"),
            ("Криптография и защита", "SEC305", d_is, 4, "#FF6B6B"),
            ("Машинное обучение", "AI401", d_se, 5, "#A78BFA"),
            ("Архитектура ПО", "ARCH402", d_se, 4, "#4DA8FF"),
            ("Теория вероятностей", "PROB201", d_math, 3, "#4DA8FF"),
            ("Дискретная математика", "DM104", d_math, 3, "#FFC857"),
            ("Управление IT-проектами", "PM308", d_is, 3, "#FFC857"),
        ]
        subjects: list[Subject] = []
        for name, code, dept, cr, col in subjects_spec:
            s = Subject(name=name, code=code, department_id=dept.id, credits=cr, color_hex=col)
            db.add(s)
            subjects.append(s)
        db.flush()

        # 8. 20 Classrooms
        classrooms: list[Classroom] = []
        for idx in range(1, 21):
            bldg = "Корпус A" if idx <= 10 else "Корпус B"
            floor = ((idx - 1) % 4) + 1
            num = f"{floor}0{(idx % 9) + 1}" if idx <= 10 else f"{floor}1{(idx % 9) + 1}"
            ctype = (
                ClassroomType.LECTURE_HALL if idx % 4 == 1
                else ClassroomType.COMPUTER_LAB if idx % 4 == 2
                else ClassroomType.SEMINAR_ROOM if idx % 4 == 3
                else ClassroomType.PHYSICS_LAB
            )
            c = Classroom(
                building=bldg,
                room_number=num,
                floor=floor,
                capacity=80 if ctype == ClassroomType.LECTURE_HALL else 32,
                classroom_type=ctype,
                has_projector=True,
                has_computers=(ctype == ClassroomType.COMPUTER_LAB),
            )
            db.add(c)
            classrooms.append(c)
        db.flush()

        # 9. 10 Teachers
        teacher_names = [
            ("Айдар", "Сарсенов", d_se, "Старший преподаватель"),
            ("Елена", "Ковалева", d_math, "Профессор"),
            ("Даурен", "Жунусов", d_se, "Доцент"),
            ("Мария", "Петрова", d_is, "Старший преподаватель"),
            ("Нурсултан", "Ахметов", d_is, "Доцент"),
            ("Олег", "Смирнов", d_math, "Доцент"),
            ("Гульназ", "Токтарова", d_se, "Преподаватель"),
            ("Тимур", "Ибрагимов", d_is, "Старший преподаватель"),
            ("Анна", "Морозова", d_math, "Преподаватель"),
            ("Ерлан", "Касымов", d_se, "Доцент"),
        ]
        teachers: list[Teacher] = []
        for i, (fn, ln, dept, pos) in enumerate(teacher_names, start=1):
            u = User(
                username=f"teacher{i}",
                email=f"teacher{i}@uniline.edu",
                password_hash=hash_password("Teacher!2026"),
                role=UserRole.TEACHER,
                is_active=True,
            )
            auth_db.add(u)
            auth_db.flush()
            prof = Profile(auth_user_id=u.id, first_name=fn, last_name=ln)
            db.add(prof)
            db.flush()
            tc = Teacher(auth_user_id=u.id, profile_id=prof.id, department_id=dept.id, position=pos)
            db.add(tc)
            db.flush()
            teachers.append(tc)
            # Assign 2 subjects per teacher
            db.add(TeacherSubject(teacher_id=tc.id, subject_id=subjects[(i - 1) % len(subjects)].id))
            db.add(TeacherSubject(teacher_id=tc.id, subject_id=subjects[(i + 4) % len(subjects)].id))
        auth_db.commit()

        # 10. 60 Students (10 per group)
        first_names = ["Алишер", "Аружан", "Данияр", "Мадина", "Санжар", "Айгерим", "Максим", "София", "Бекзат", "Камила"]
        last_names = ["Омаров", "Искакова", "Сериков", "Ким", "Абдрахманов", "Попова", "Тлеуов", "Жаксылыкова", "Рахимов", "Ли"]
        students: list[Student] = []
        s_counter = 1
        for g in groups:
            sp = db.query(Specialty).filter(Specialty.id == g.specialty_id).first()
            for j in range(10):
                u = User(
                    username=f"student{s_counter}",
                    email=f"student{s_counter}@uniline.edu",
                    password_hash=hash_password("Student!2026"),
                    role=UserRole.STUDENT,
                    is_active=True,
                )
                auth_db.add(u)
                auth_db.flush()
                prof = Profile(
                    auth_user_id=u.id,
                    first_name=first_names[j % len(first_names)],
                    last_name=last_names[(j + s_counter) % len(last_names)],
                )
                db.add(prof)
                db.flush()
                st = Student(
                    auth_user_id=u.id,
                    profile_id=prof.id,
                    student_card_number=f"UL-2026-{s_counter:04d}",
                    faculty_id=sp.faculty_id,
                    specialty_id=sp.id,
                    current_group_id=g.id,
                    course_year=g.course_year,
                )
                db.add(st)
                db.flush()
                db.add(GroupMembership(student_id=st.id, group_id=g.id, specialty_id=sp.id, reason="Enrollment"))
                students.append(st)
                s_counter += 1
        auth_db.commit()

        # 11. Teaching Assignments & Full Conflict-Free Weekly Schedule (Mon-Fri, 3 slots/day)
        slots = [
            (time(9, 0), time(10, 30)),
            (time(10, 45), time(12, 15)),
            (time(13, 0), time(14, 30)),
            (time(14, 45), time(16, 15)),
        ]
        lesson_types = [LessonType.LECTURE, LessonType.PRACTICE, LessonType.LAB, LessonType.SEMINAR]
        templates: list[ScheduleTemplate] = []
        ta_keys: set[tuple] = set()

        for g_idx, g in enumerate(groups):
            for day in range(1, 6):  # Mon..Fri
                for slot_idx in range(3):
                    subj = subjects[(g_idx * 2 + day + slot_idx) % len(subjects)]
                    tc = teachers[(g_idx + slot_idx * 2) % len(teachers)]
                    room = classrooms[(g_idx * 3 + slot_idx) % len(classrooms)]
                    # Ensure no teacher conflict across groups in same day+slot: offset teacher uniquely by g_idx
                    tc = teachers[(g_idx + (day + slot_idx) % 4) % len(teachers)]
                    # Better guaranteed unique teacher & room per (day, slot_idx):
                    tc = teachers[(g_idx + slot_idx) % len(teachers)]
                    room = classrooms[(g_idx * 3 + slot_idx) % len(classrooms)]
                    if g_idx >= len(teachers):
                        continue

                    ta_key = (tc.id, g.id, subj.id, sem_curr.id)
                    if ta_key not in ta_keys:
                        ta_keys.add(ta_key)
                        db.add(TeachingAssignment(teacher_id=tc.id, group_id=g.id, subject_id=subj.id, semester_id=sem_curr.id))

                    tpl = ScheduleTemplate(
                        semester_id=sem_curr.id,
                        subject_id=subj.id,
                        group_id=g.id,
                        teacher_id=tc.id,
                        classroom_id=room.id,
                        day_of_week=day,
                        start_time=slots[slot_idx][0],
                        end_time=slots[slot_idx][1],
                        lesson_type=lesson_types[(day + slot_idx) % len(lesson_types)],
                        week_parity=WeekParity.ALL,
                        effective_from=sem_curr.start_date,
                        effective_to=sem_curr.end_date,
                        description=f"Плановое занятие по курсу {subj.name}",
                    )
                    db.add(tpl)
                    templates.append(tpl)

        # Ensure primary demo teacher (teacher1) teaches across 3 distinct groups for multi-tab Gradebook
        for extra_g in groups[:3]:
            for extra_s in subjects[:2]:
                ta_key = (teachers[0].id, extra_g.id, extra_s.id, sem_curr.id)
                if ta_key not in ta_keys:
                    ta_keys.add(ta_key)
                    db.add(TeachingAssignment(teacher_id=teachers[0].id, group_id=extra_g.id, subject_id=extra_s.id, semester_id=sem_curr.id))
        db.flush()

        # 12. Sample Assignments, Grades, Attendance, Announcements, Calendar Events
        now_utc = datetime.now(timezone.utc)
        for i in range(6):
            g = groups[i]
            subj = subjects[i]
            tc = teachers[i]
            asgn = Assignment(
                subject_id=subj.id,
                group_id=g.id,
                teacher_id=tc.id,
                semester_id=sem_curr.id,
                title=f"Лабораторная работа #{i + 1}: {subj.name}",
                description="Выполнить практическое задание согласно методическим указаниям и прикрепить отчет в PDF.",
                due_at=now_utc + timedelta(days=3 + i),
                max_score=100.0,
            )
            db.add(asgn)

        # Grades for first 20 students
        for idx, st in enumerate(students[:20]):
            for k in range(3):
                score = float(78 + ((idx * 7 + k * 5) % 22))
                subj = subjects[(idx + k) % 6]
                db.add(
                    Grade(
                        student_id=st.id,
                        subject_id=subj.id,
                        teacher_id=teachers[k].id,
                        semester_id=sem_curr.id,
                        score=score,
                        max_score=100.0,
                        letter_grade=compute_letter_grade(score, 100.0),
                        grade_type="MIDTERM" if k == 2 else "PRACTICE",
                        comment="Отличная работа!" if score >= 90 else "Хороший результат.",
                    )
                )

        # Attendance for first 3 templates
        for tpl in templates[:3]:
            sess = AttendanceSession(
                schedule_template_id=tpl.id,
                session_date=date.today() - timedelta(days=1),
                opened_by_teacher_id=tpl.teacher_id,
            )
            db.add(sess)
            db.flush()
            grp_students = [s for s in students if s.current_group_id == tpl.group_id]
            for idx, st in enumerate(grp_students):
                st_status = (
                    AttendanceStatus.PRESENT if idx < 7
                    else AttendanceStatus.LATE if idx == 7
                    else AttendanceStatus.ABSENT
                )
                db.add(
                    AttendanceRecord(
                        session_id=sess.id,
                        student_id=st.id,
                        status=st_status,
                        marked_by_auth_id=super_admin.id,
                    )
                )

        # Announcements
        db.add_all([
            Announcement(
                author_auth_user_id=super_admin.id,
                title="Добро пожаловать в UniLine 2026!",
                content="Единая цифровая платформа университета запущена. Расписание в стиле метро, оценки, QR-посещаемость и задания теперь доступны на Android и в веб-портале.",
                target_type=AnnouncementTarget.UNIVERSITY,
                is_pinned=True,
            ),
            Announcement(
                author_auth_user_id=regular_admin.id,
                title="Неделя рубежного контроля",
                content="Рубежный контроль #1 пройдет на следующей неделе. Проверьте календарь экзаменов и дедлайнов в личном кабинете.",
                target_type=AnnouncementTarget.FACULTY,
                target_id=f_it.id,
            ),
        ])

        # Sample personal note & notification for student1
        db.add(
            PersonalNote(
                owner_auth_user_id=students[0].auth_user_id,
                title="Подготовить лабораторную по Kotlin",
                content="Проверить работу Jetpack Compose и Retrofit перед парой.",
                due_date=date.today() + timedelta(days=2),
            )
        )
        db.add(
            Notification(
                recipient_auth_user_id=students[0].auth_user_id,
                notification_type=NotificationType.SYSTEM,
                title="Добро пожаловать в UniLine",
                body="Ваше расписание на осенний семестр 2026 уже доступно в режиме Metro Line.",
            )
        )

        # Calendar Events
        db.add_all([
            CalendarEvent(
                title="Экзамен: Программирование на Kotlin",
                description="Итоговый экзамен, аудитория A-102",
                event_type="EXAM",
                start_at=now_utc + timedelta(days=14),
                end_at=now_utc + timedelta(days=14, hours=2),
                group_id=groups[0].id,
                subject_id=subjects[1].id,
                created_by_auth_user_id=super_admin.id,
            ),
            CalendarEvent(
                title="День открытых дверей IT-факультета",
                description="Главный актовый зал, Корпус A",
                event_type="UNIVERSITY_EVENT",
                start_at=now_utc + timedelta(days=7),
                end_at=now_utc + timedelta(days=7, hours=3),
                created_by_auth_user_id=super_admin.id,
            ),
        ])

        db.commit()
        print("[SEED] Completed successfully!")
        print("       Dev SuperAdmin: superadmin / UniLineSuper!2026")
        print("       Dev Admin:      dean_admin / UniLineAdmin!2026")
        print("       Dev Teacher:    teacher1   / Teacher!2026")
        print("       Dev Student:    student1   / Student!2026")
    finally:
        auth_db.close()
        db.close()


if __name__ == "__main__":
    run_seed()
