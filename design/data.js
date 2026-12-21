window.UNILINE_DATA = {
  logoSvg: (size = 24) => `
    <svg width="${size}" height="${size}" viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="ulGrad" x1="6" y1="6" x2="42" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="var(--mint)"/>
          <stop offset="100%" stop-color="var(--blue)"/>
        </linearGradient>
      </defs>
      <path d="M10 7v21a14 14 0 0 0 28 0V15M20 7v21a4 4 0 0 0 8 0V15" stroke="url(#ulGrad)" stroke-width="5.5" stroke-linecap="round"/>
      <circle cx="38" cy="8.5" r="3.5" fill="var(--mint)"/>
    </svg>
  `,

  roles: {
    student: {
      id: "student",
      label: "Студент",
      name: "Мирас Касымов",
      shortName: "Мирас К.",
      firstName: "Мирас",
      initials: "МК",
      avatarClass: "",
      subtitle: "Студент · ПОР-309",
      group: "ПОР-309",
      faculty: "Факультет информационных технологий",
      specialty: "Software Engineering",
      course: "3 курс",
      studentId: "UL-2024-0309",
      email: "m.kasymov@uniline.edu",
      gpa: "87.4",
      gpa5: "4.8",
      attendance: 92
    },
    teacher: {
      id: "teacher",
      label: "Преподаватель",
      name: "Мусабеков Марат Алиевич",
      shortName: "Мусабеков М.",
      firstName: "Марат",
      initials: "ММ",
      avatarClass: "avatar-mint",
      subtitle: "Доцент · Кафедра ПИ",
      group: "4 группы · 118 студ.",
      faculty: "Факультет информационных технологий",
      specialty: "Базы данных и архитектура ПО",
      course: "Стаж 9 лет",
      studentId: "EMP-1042",
      email: "m.musabekov@uniline.edu",
      lessonsToday: "03",
      pendingReviews: 14,
      groupsCount: 4,
      studentsCount: 118,
      officeHours: "Ср 16:00–18:00 · Ауд. 305",
      groupAttendanceAvg: 91
    },
    admin: {
      id: "admin",
      label: "Администратор",
      name: "Нурланов Арман Серикович",
      shortName: "Нурланов А.",
      firstName: "Арман",
      initials: "АН",
      avatarClass: "avatar-purple",
      subtitle: "Главный администратор",
      group: "Деканат и ИТ-центр",
      faculty: "Администрация университета",
      specialty: "Управление учебным процессом",
      course: "Super Admin",
      studentId: "ADM-0001",
      email: "admin@uniline.edu",
      totalStudents: "1 248",
      totalTeachers: 124,
      totalGroups: 86,
      lessonsToday: 342,
      campusAttendance: 94,
      freeRoomsNow: 18
    }
  },

  barcodePattern: [3,1,2,1,4,1,1,2,3,1,2,2,1,3,1,1,2,4,1,2,1,3,1,2,1,1,3,2,1,4,1,2,1,3,2,1,2,1,3,1,2,3],

  renderPassTicketHtml: (lesson, dayLessons, roleId, perfBg) => {
    const idx = Math.max(1, dayLessons.findIndex(x => x.id === lesson.id) + 1);
    const total = Math.max(idx, dayLessons.length);
    const bars = window.UNILINE_DATA.barcodePattern
      .map(w => `<span style="flex:${w} 0 ${w * 2}px"></span>`)
      .join("");
    const headerBg = lesson.colorHex || "#3DDC97";

    return `
      <div class="pass-ticket" style="--perf-bg:${perfBg}">
        <div class="pass-ticket-head" style="background:${headerBg}">
          <div class="pass-ticket-station">СТАНЦИЯ ${idx} ИЗ ${total}</div>
          <h3 class="pass-ticket-title">${lesson.subject}</h3>
        </div>
        <div class="pass-ticket-body">
          <div class="pass-ticket-row"><span class="lbl">Время</span><span class="val">${lesson.start} – ${lesson.end}</span></div>
          <div class="pass-ticket-row"><span class="lbl">Аудитория</span><span class="val">${lesson.room.replace(/^(Ауд\.|Каб\.|Лаб\.)\s*/i, '')}, ${lesson.building}</span></div>
          ${roleId === "teacher"
            ? `<div class="pass-ticket-row"><span class="lbl">Группа</span><span class="val">${lesson.group} (26 студ.)</span></div>`
            : `<div class="pass-ticket-row"><span class="lbl">Преподаватель</span><span class="val">${lesson.teacher}</span></div>`
          }
          ${roleId === "admin"
            ? `<div class="pass-ticket-row"><span class="lbl">Группа</span><span class="val">${lesson.group}</span></div>`
            : ''
          }
          <div class="pass-ticket-row"><span class="lbl">Тип</span><span class="val">${lesson.type}</span></div>
        </div>
        <div class="pass-ticket-perf"><div class="pass-ticket-dash"></div></div>
        <div class="pass-barcode">
          <div class="pass-barcode-bars">${bars}</div>
        </div>
      </div>
    `;
  },

  days: [
    { id: 1, short: "Пн", num: 14, full: "Понедельник, 14 декабря" },
    { id: 2, short: "Вт", num: 15, full: "Вторник, 15 декабря" },
    { id: 3, short: "Ср", num: 16, full: "Среда, 16 декабря" },
    { id: 4, short: "Чт", num: 17, full: "Четверг, 17 декабря" },
    { id: 5, short: "Пт", num: 18, full: "Пятница, 18 декабря" },
    { id: 6, short: "Сб", num: 19, full: "Суббота, 19 декабря" },
    { id: 7, short: "Вс", num: 20, full: "Воскресенье, 20 декабря" }
  ],

  schedule: [
    // Среда (Сегодня — 16 декабря)
    {
      id: "l1", day: 3, start: "08:00", end: "09:20", subject: "Высшая математика",
      type: "Лекция", teacher: "Ковалева Е.В.", room: "Ауд. 201", building: "Корпус A",
      group: "ПОР-309", color: "var(--blue)", colorHex: "#6B91FF", status: "past",
      topic: "Кратные интегралы и теорема Стокса", note: "Повторить формулу Грина перед практикой"
    },
    {
      id: "l2", day: 3, start: "09:30", end: "10:50", subject: "Базы данных PostgreSQL",
      type: "Лекция", teacher: "Мусабеков М.А.", room: "Ауд. 305", building: "Корпус A",
      group: "ПОР-309", color: "var(--mint)", colorHex: "#63E6C2", status: "now", remaining: 24,
      topic: "Индексы B-Tree, GIN, оптимизация EXPLAIN ANALYZE",
      note: "Сдать практическую №6 до 23:59",
      history: "Кабинет изменён с 301 на 305 (проектор в ремонте)"
    },
    {
      id: "l3", day: 3, start: "11:05", end: "12:25", subject: "Разработка ПО (Kotlin)",
      type: "Практика", teacher: "Сарсенов А.К.", room: "Каб. 412", building: "Корпус B",
      group: "ПОР-309", color: "var(--purple)", colorHex: "#A58BFF", status: "upcoming",
      topic: "Jetpack Compose: StateFlow, Room и Offline-First", note: "Принести ноутбук с Android Studio"
    },
    {
      id: "l4", day: 3, start: "13:00", end: "14:20", subject: "Информационная безопасность",
      type: "Лабораторная", teacher: "Ахметов Н.Б.", room: "Лаб. 218", building: "Корпус B",
      group: "ПОР-309", color: "var(--coral)", colorHex: "#FF8C91", status: "upcoming",
      topic: "Анализ модели угроз STRIDE и защита JWT-сессий", note: "Отчет по лабораторной №4"
    },
    {
      id: "l5", day: 3, start: "14:35", end: "15:55", subject: "Английский язык (IT)",
      type: "Практика", teacher: "Петрова М.С.", room: "Каб. 106", building: "Корпус A",
      group: "ПОР-309", color: "var(--yellow)", colorHex: "#F3CB75", status: "upcoming",
      topic: "Technical Presentation & Product Pitching", note: "Подготовить слайды на 3 минуты"
    },
    // Понедельник
    {
      id: "l6", day: 1, start: "09:00", end: "10:20", subject: "Алгоритмы и структуры данных",
      type: "Лекция", teacher: "Жунусов Д.Е.", room: "Ауд. 104", building: "Корпус A",
      group: "ПОР-309", color: "var(--mint)", colorHex: "#63E6C2", status: "past",
      topic: "Динамическое программирование и графы"
    },
    {
      id: "l7", day: 1, start: "10:35", end: "11:55", subject: "Операционные системы",
      type: "Лабораторная", teacher: "Смирнов О.П.", room: "Лаб. 310", building: "Корпус B",
      group: "ПОР-309", color: "var(--purple)", colorHex: "#A58BFF", status: "past",
      topic: "Планировщик процессов Linux и потоки"
    },
    {
      id: "l8", day: 1, start: "12:30", end: "13:50", subject: "Веб-разработка React & TS",
      type: "Практика", teacher: "Токтарова Г.Н.", room: "Каб. 404", building: "Корпус B",
      group: "ПОР-309", color: "var(--blue)", colorHex: "#6B91FF", status: "past",
      topic: "Дизайн-системы и кастомные хуки"
    },
    // Вторник
    {
      id: "l9", day: 2, start: "09:00", end: "10:20", subject: "Компьютерные сети",
      type: "Лекция", teacher: "Ибрагимов Т.Р.", room: "Ауд. 205", building: "Корпус A",
      group: "ПОР-309", color: "var(--coral)", colorHex: "#FF8C91", status: "past",
      topic: "Маршрутизация BGP, TLS 1.3 и DNSSEC"
    },
    {
      id: "l10", day: 2, start: "10:35", end: "11:55", subject: "Базы данных PostgreSQL",
      type: "Лабораторная", teacher: "Мусабеков М.А.", room: "Лаб. 401", building: "Корпус B",
      group: "ПОР-309", color: "var(--mint)", colorHex: "#63E6C2", status: "past",
      topic: "Транзакции, уровни изоляции MVCC"
    },
    // Четверг
    {
      id: "l11", day: 4, start: "09:30", end: "10:50", subject: "Машинное обучение",
      type: "Лекция", teacher: "Касымов Е.Т.", room: "Ауд. 101", building: "Корпус A",
      group: "ПОР-309", color: "var(--purple)", colorHex: "#A58BFF", status: "upcoming",
      topic: "Градиентный бустинг и нейронные сети"
    },
    {
      id: "l12", day: 4, start: "11:05", end: "12:25", subject: "Архитектура ПО",
      type: "Семинар", teacher: "Мусабеков М.А.", room: "Ауд. 308", building: "Корпус A",
      group: "ПОР-309", color: "var(--mint)", colorHex: "#63E6C2", status: "upcoming",
      topic: "Clean Architecture, CQRS и микросервисы"
    },
    {
      id: "l13", day: 4, start: "13:15", end: "14:35", subject: "Управление IT-проектами",
      type: "Практика", teacher: "Морозова А.Д.", room: "Каб. 214", building: "Корпус A",
      group: "ПОР-309", color: "var(--yellow)", colorHex: "#F3CB75", status: "upcoming",
      topic: "Agile-спринты, оценка задач и ретроспектива"
    },
    // Пятница
    {
      id: "l14", day: 5, start: "10:00", end: "11:20", subject: "Веб-разработка React & TS",
      type: "Лабораторная", teacher: "Токтарова Г.Н.", room: "Лаб. 404", building: "Корпус B",
      group: "ПОР-309", color: "var(--blue)", colorHex: "#6B91FF", status: "upcoming",
      topic: "Защита интерактивного прототипа UniLine"
    },
    {
      id: "l15", day: 5, start: "11:35", end: "12:55", subject: "Разработка ПО (Kotlin)",
      type: "Лекция", teacher: "Сарсенов А.К.", room: "Ауд. 305", building: "Корпус A",
      group: "ПОР-309", color: "var(--mint)", colorHex: "#63E6C2", status: "upcoming",
      topic: "Coroutines, Flow и тестирование Compose UI"
    },
    // Суббота
    {
      id: "l16", day: 6, start: "10:00", end: "11:20", subject: "Проектный практикум",
      type: "Консультация", teacher: "Мусабеков М.А.", room: "Коворкинг 102", building: "Корпус B",
      group: "ПОР-309", color: "var(--purple)", colorHex: "#A58BFF", status: "upcoming",
      topic: "Ревью дипломных и семестровых проектов"
    }
    // Воскресенье (day: 7) пусто — для демонстрации фирменного Empty State «Поезда сегодня не ходят»!
  ],

  courses: [
    { id: "c1", code: "DB-301", name: "Базы данных PostgreSQL", teacher: "Мусабеков М.А.", credits: 5, progress: 82, grade: "94 (A)", color: "var(--mint)", modules: "10 / 12 модулей", next: "Индексы и планы запросов" },
    { id: "c2", code: "SE-304", name: "Разработка ПО (Kotlin)", teacher: "Сарсенов А.К.", credits: 5, progress: 76, grade: "91 (A-)", color: "var(--purple)", modules: "9 / 12 модулей", next: "Offline Sync & WorkManager" },
    { id: "c3", code: "WEB-302", name: "Веб-разработка React & TS", teacher: "Токтарова Г.Н.", credits: 4, progress: 88, grade: "96 (A)", color: "var(--blue)", modules: "11 / 12 модулей", next: "Анимации и производительность" },
    { id: "c4", code: "SEC-305", name: "Информационная безопасность", teacher: "Ахметов Н.Б.", credits: 4, progress: 68, grade: "84 (B)", color: "var(--coral)", modules: "8 / 12 модулей", next: "Криптография и OAuth 2.1" },
    { id: "c5", code: "AI-401", name: "Машинное обучение", teacher: "Касымов Е.Т.", credits: 5, progress: 60, grade: "86 (B+)", color: "var(--purple)", modules: "7 / 12 модулей", next: "Трансформеры и эмбеддинги" },
    { id: "c6", code: "ENG-205", name: "Английский язык (IT)", teacher: "Петрова М.С.", credits: 3, progress: 90, grade: "89 (B+)", color: "var(--yellow)", modules: "11 / 12 модулей", next: "Финальная презентация" }
  ],

  assignments: [
    { id: "a1", title: "SQL · Практическая №6 (Оптимизация)", subject: "Базы данных PostgreSQL", teacher: "Мусабеков М.А.", group: "ПОР-309", due: "Сегодня, 23:59", status: "urgent", statusLabel: "Новое", maxScore: 100, score: null, color: "var(--mint)", icon: "⌘", submissions: "18 / 26" },
    { id: "a2", title: "Модель угроз STRIDE для REST API", subject: "Информационная безопасность", teacher: "Ахметов Н.Б.", group: "ПОР-309", due: "Завтра, 18:00", status: "progress", statusLabel: "В процессе", maxScore: 100, score: null, color: "var(--blue)", icon: "◈", submissions: "12 / 26" },
    { id: "a3", title: "SPA-приложение: Компоненты и роутинг", subject: "Веб-разработка React & TS", teacher: "Токтарова Г.Н.", group: "ПОР-309", due: "18 дек, 23:59", status: "review", statusLabel: "На проверке", maxScore: 100, score: null, color: "var(--purple)", icon: "✦", submissions: "24 / 26" },
    { id: "a4", title: "Essay: My future career in Software Eng", subject: "Английский язык (IT)", teacher: "Петрова М.С.", group: "ПОР-309", due: "20 дек, 20:00", status: "progress", statusLabel: "В процессе", maxScore: 50, score: null, color: "var(--yellow)", icon: "文", submissions: "15 / 26" },
    { id: "a5", title: "Лабораторная №5: Room + Coroutines", subject: "Разработка ПО (Kotlin)", teacher: "Сарсенов А.К.", group: "ПОР-309", due: "12 дек", status: "checked", statusLabel: "Проверено", maxScore: 100, score: 96, color: "var(--mint)", icon: "✓", submissions: "26 / 26" },
    { id: "a6", title: "Алгоритм Дейкстры и A* визуализация", subject: "Алгоритмы и структуры данных", teacher: "Жунусов Д.Е.", group: "ПОР-309", due: "10 дек", status: "checked", statusLabel: "Проверено", maxScore: 100, score: 92, color: "var(--blue)", icon: "✓", submissions: "25 / 26" }
  ],

  grades: [
    { subject: "Веб-разработка React & TS", teacher: "Токтарова Г.Н.", score: 96, gpa5: 5.0, letter: "A", type: "Проект", date: "14 дек", comment: "Отличная дизайн-система и чистый TypeScript!", color: "var(--blue)" },
    { subject: "Базы данных PostgreSQL", teacher: "Мусабеков М.А.", score: 94, gpa5: 4.9, letter: "A", type: "Рубежный #2", date: "12 дек", comment: "Грамотное использование составных индексов.", color: "var(--mint)" },
    { subject: "Разработка ПО (Kotlin)", teacher: "Сарсенов А.К.", score: 91, gpa5: 4.8, letter: "A-", type: "Лабораторная", date: "10 дек", comment: "Отлично реализован оффлайн-кэш Room.", color: "var(--purple)" },
    { subject: "Английский язык (IT)", teacher: "Петрова М.С.", score: 89, gpa5: 4.6, letter: "B+", type: "Презентация", date: "08 дек", comment: "Уверенная речь, уточнить пару терминов.", color: "var(--yellow)" },
    { subject: "Машинное обучение", teacher: "Касымов Е.Т.", score: 86, gpa5: 4.5, letter: "B+", type: "Практика", date: "05 дек", comment: "Хорошая валидация модели и графики.", color: "var(--purple)" },
    { subject: "Информационная безопасность", teacher: "Ахметов Н.Б.", score: 82, gpa5: 4.3, letter: "B", type: "Тест", date: "02 дек", comment: "Повторить раздел про PKI и сертификаты.", color: "var(--coral)" }
  ],

  attendanceBySubject: [
    { subject: "Базы данных PostgreSQL", present: 14, late: 1, absent: 0, rate: 98, color: "var(--mint)" },
    { subject: "Разработка ПО (Kotlin)", present: 13, late: 0, absent: 1, rate: 93, color: "var(--purple)" },
    { subject: "Веб-разработка React & TS", present: 12, late: 1, absent: 0, rate: 96, color: "var(--blue)" },
    { subject: "Информационная безопасность", present: 10, late: 1, absent: 2, rate: 84, color: "var(--coral)" },
    { subject: "Английский язык (IT)", present: 11, late: 0, absent: 1, rate: 91, color: "var(--yellow)" }
  ],

  groupRosters: {
    "ПОР-309": [
      { id: "por1", name: "Мирас Касымов", card: "UL-2024-0309", att: "92%" },
      { id: "por2", name: "Аружан Искакова", card: "UL-2024-0310", att: "97%" },
      { id: "por3", name: "Тимур Бекетов", card: "UL-2024-0311", att: "89%" },
      { id: "por4", name: "Диана Сейтова", card: "UL-2024-0312", att: "95%" },
      { id: "por5", name: "Ерлан Нурпеисов", card: "UL-2024-0313", att: "84%" },
      { id: "por6", name: "Камила Жумабаева", card: "UL-2024-0314", att: "98%" }
    ],
    "SE-23-1": [
      { id: "se1", name: "Алишер Омаров", card: "UL-2023-1101", att: "91%" },
      { id: "se2", name: "Данияр Сериков", card: "UL-2023-1102", att: "81%" },
      { id: "se3", name: "Айгерим Тлегенова", card: "UL-2023-1103", att: "96%" },
      { id: "se4", name: "Максим Волков", card: "UL-2023-1104", att: "93%" },
      { id: "se5", name: "Нурсултан Садыков", card: "UL-2023-1105", att: "88%" }
    ],
    "IS-23-1": [
      { id: "is1", name: "Мадина Ким", card: "UL-2023-2201", att: "99%" },
      { id: "is2", name: "Санжар Абдрахманов", card: "UL-2023-2202", att: "88%" },
      { id: "is3", name: "София Попова", card: "UL-2023-2203", att: "95%" },
      { id: "is4", name: "Бекзат Рахимов", card: "UL-2023-2204", att: "86%" },
      { id: "is5", name: "Алина Чернова", card: "UL-2023-2205", att: "94%" }
    ]
  },

  students: [
    { name: "Мирас Касымов", card: "UL-2024-0309", group: "ПОР-309", faculty: "ФИТ", course: 3, gpa: "87.4", att: "92%", status: "Активен" },
    { name: "Аружан Искакова", card: "UL-2024-0310", group: "ПОР-309", faculty: "ФИТ", course: 3, gpa: "94.2", att: "97%", status: "Активен" },
    { name: "Алишер Омаров", card: "UL-2024-0311", group: "SE-23-1", faculty: "ФИТ", course: 3, gpa: "89.1", att: "91%", status: "Активен" },
    { name: "Данияр Сериков", card: "UL-2024-0312", group: "SE-23-1", faculty: "ФИТ", course: 3, gpa: "78.6", att: "81%", status: "Внимание" },
    { name: "Мадина Ким", card: "UL-2024-0315", group: "IS-23-1", faculty: "ФИТ", course: 3, gpa: "96.0", att: "99%", status: "Отличник" },
    { name: "Санжар Абдрахманов", card: "UL-2024-0318", group: "CS-23-1", faculty: "ФИТ", course: 3, gpa: "84.5", att: "88%", status: "Активен" },
    { name: "София Попова", card: "UL-2025-0402", group: "SE-24-1", faculty: "ФИТ", course: 2, gpa: "91.8", att: "95%", status: "Активен" },
    { name: "Бекзат Рахимов", card: "UL-2025-0411", group: "AM-24-1", faculty: "ФЕН", course: 2, gpa: "82.0", att: "86%", status: "Академ. отпуск" }
  ],

  teachers: [
    { name: "Мусабеков Марат Алиевич", dept: "Кафедра программной инженерии", role: "Доцент, PhD", subjects: ["Базы данных", "Архитектура ПО"], load: "18 ч/нед", office: "Ср 16:00–18:00 · А-305", rating: "4.9", initials: "ММ", color: "var(--mint)" },
    { name: "Сарсенов Айдар Кайратович", dept: "Кафедра программной инженерии", role: "Старший преподаватель", subjects: ["Kotlin Android", "Мобильные системы"], load: "16 ч/нед", office: "Чт 15:00–17:00 · B-412", rating: "4.8", initials: "АС", color: "var(--purple)" },
    { name: "Токтарова Гульназ Нурлановна", dept: "Кафедра программной инженерии", role: "Преподаватель", subjects: ["React & TypeScript", "UI/UX Engineering"], load: "14 ч/нед", office: "Пт 14:00–16:00 · B-404", rating: "4.9", initials: "ГТ", color: "var(--blue)" },
    { name: "Ахметов Нурсултан Болатович", dept: "Кафедра ИС и кибербезопасности", role: "Доцент", subjects: ["Инф. безопасность", "Криптография"], load: "16 ч/нед", office: "Вт 14:00–16:00 · B-218", rating: "4.7", initials: "НА", color: "var(--coral)" },
    { name: "Ковалева Елена Викторовна", dept: "Кафедра высшей математики", role: "Профессор, д.ф.-м.н.", subjects: ["Высшая математика", "Диф. уравнения"], load: "20 ч/нед", office: "Пн 13:00–15:00 · А-201", rating: "4.8", initials: "ЕК", color: "var(--blue)" },
    { name: "Петрова Мария Сергеевна", dept: "Кафедра иностранных языков", role: "Старший преподаватель", subjects: ["Английский IT", "Академ. письмо"], load: "15 ч/нед", office: "Ср 16:00–17:30 · А-106", rating: "4.9", initials: "МП", color: "var(--yellow)" }
  ],

  groups: [
    { name: "ПОР-309", specialty: "Software Engineering", faculty: "ФИТ", course: 3, students: 26, curator: "Мусабеков М.А.", avgGpa: "87.4", att: "92%", accent: "var(--mint)" },
    { name: "SE-23-1", specialty: "Software Engineering", faculty: "ФИТ", course: 3, students: 28, curator: "Сарсенов А.К.", avgGpa: "89.2", att: "94%", accent: "var(--blue)" },
    { name: "IS-23-1", specialty: "Information Systems", faculty: "ФИТ", course: 3, students: 24, curator: "Токтарова Г.Н.", avgGpa: "85.6", att: "89%", accent: "var(--purple)" },
    { name: "CS-23-1", specialty: "Cybersecurity", faculty: "ФИТ", course: 3, students: 22, curator: "Ахметов Н.Б.", avgGpa: "88.0", att: "93%", accent: "var(--coral)" },
    { name: "SE-24-1", specialty: "Software Engineering", faculty: "ФИТ", course: 2, students: 30, curator: "Жунусов Д.Е.", avgGpa: "84.1", att: "90%", accent: "var(--yellow)" },
    { name: "AM-24-1", specialty: "Applied Mathematics", faculty: "ФЕН", course: 2, students: 20, curator: "Ковалева Е.В.", avgGpa: "86.9", att: "91%", accent: "var(--mint)" }
  ],

  classrooms: [
    { code: "A-201", building: "Корпус A", floor: 2, cap: 120, type: "Лекционная", free: true, equip: ["Проектор 4K", "Микрофон"], load: [1, 1, 0, 1, 0, 0] },
    { code: "A-203", building: "Корпус A", floor: 2, cap: 80, type: "Лекционная", free: true, equip: ["Проектор", "Маркерная доска"], load: [0, 1, 1, 0, 1, 0] },
    { code: "A-305", building: "Корпус A", floor: 3, cap: 60, type: "Семинарская", free: false, equip: ["Smart TV", "Кондиционер"], load: [1, 1, 1, 1, 0, 0] },
    { code: "B-401", building: "Корпус B", floor: 4, cap: 32, type: "Компьютерный класс", free: true, equip: ["32 ПК", "Проектор"], load: [1, 0, 0, 1, 1, 0] },
    { code: "B-412", building: "Корпус B", floor: 4, cap: 30, type: "Компьютерный класс", free: false, equip: ["30 Mac/PC", "Wi-Fi 6"], load: [0, 1, 1, 1, 1, 0] },
    { code: "B-218", building: "Корпус B", floor: 2, cap: 28, type: "Лаборатория ИБ", free: true, equip: ["Стенд сетей", "Сервер"], load: [0, 0, 1, 1, 0, 0] }
  ],

  notifications: [
    { id: "n1", type: "schedule", title: "Изменена аудитория: Базы данных", body: "Пара в 09:30 перенесена из Ауд. 301 в Ауд. 305 (Корпус A). Причина: обслуживание проектора.", time: "15 мин назад", unread: true, color: "var(--yellow)" },
    { id: "n2", type: "grade", title: "Новая оценка: 96 / 100 (A)", body: "Токтарова Г.Н. проверила «Веб-разработка React & TS» — Отличная дизайн-система!", time: "2 часа назад", unread: true, color: "var(--mint)" },
    { id: "n3", type: "assignment", title: "Дедлайн сегодня в 23:59", body: "Не забудьте сдать «SQL · Практическая №6» по курсу Базы данных PostgreSQL.", time: "4 часа назад", unread: true, color: "var(--coral)" },
    { id: "n4", type: "announcement", title: "Неделя рубежного контроля №2", body: "Деканат ФИТ напоминает о графике сдачи рубежных работ с 21 по 26 декабря.", time: "Вчера, 17:20", unread: false, color: "var(--blue)" },
    { id: "n5", type: "attendance", title: "Посещаемость подтверждена по QR", body: "Вы отмечены как Present на лекции «Высшая математика» (08:00).", time: "Сегодня, 08:04", unread: false, color: "var(--purple)" }
  ]
};
