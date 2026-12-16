window.renderMobileApp = function (state) {
  const D = window.UNILINE_DATA;
  const role = D.roles[state.role];

  // Role-tailored screen catalog (zero student-only features on Teacher or Admin!)
  const screensByRole = {
    student: [
      { id: "splash", num: "01", name: "Splash Screen", cat: "Старт" },
      { id: "onboarding", num: "02", name: "Onboarding", cat: "Знакомство" },
      { id: "login", num: "03", name: "Login", cat: "Авторизация" },
      { id: "register", num: "04", name: "Registration", cat: "Аккаунт" },
      { id: "home", num: "05", name: "Home Dashboard", cat: "Главный экран" },
      { id: "schedule", num: "06", name: "Smart Schedule", cat: "Линия / Таблица" },
      { id: "weekly", num: "07", name: "Weekly Schedule", cat: "Вся неделя" },
      { id: "lesson_details", num: "08", name: "Проездной (Детали)", cat: "Билет пары" },
      { id: "courses", num: "09", name: "Мои курсы", cat: "Дисциплины" },
      { id: "assignments", num: "10", name: "Задания", cat: "Сдача работ" },
      { id: "grades", num: "11", name: "Мои оценки (GPA)", cat: "Успеваемость" },
      { id: "attendance", num: "12", name: "Посещаемость", cat: "QR-чек-ин" },
      { id: "notifications", num: "13", name: "Notifications", cat: "Уведомления" },
      { id: "profile", num: "14", name: "Profile", cat: "Студбилет" },
      { id: "settings", num: "15", name: "Settings", cat: "Настройки" }
    ],
    teacher: [
      { id: "splash", num: "01", name: "Splash Screen", cat: "Старт" },
      { id: "login", num: "02", name: "Login", cat: "Вход преподавателя" },
      { id: "home", num: "03", name: "Teacher Home", cat: "Пары и проверки" },
      { id: "schedule", num: "04", name: "Мои занятия", cat: "Линия / Таблица" },
      { id: "weekly", num: "05", name: "Weekly Schedule", cat: "Неделя" },
      { id: "lesson_details", num: "06", name: "Проездной пары", cat: "Управление парой" },
      { id: "courses", num: "07", name: "Мои группы", cat: "4 потока" },
      { id: "assignments", num: "08", name: "Проверка работ", cat: "Очередь 14" },
      { id: "grades", num: "09", name: "Журнал оценок", cat: "Выставить баллы" },
      { id: "attendance", num: "10", name: "Отметка и QR", cat: "Перекличка" },
      { id: "notifications", num: "11", name: "Notifications", cat: "Уведомления" },
      { id: "profile", num: "12", name: "Профиль и часы", cat: "Office Hours" },
      { id: "settings", num: "13", name: "Settings", cat: "Настройки" }
    ],
    admin: [
      { id: "splash", num: "01", name: "Splash Screen", cat: "Старт" },
      { id: "login", num: "02", name: "Admin Login", cat: "Авторизация" },
      { id: "home", num: "03", name: "Admin Dashboard", cat: "Сводка кампуса" },
      { id: "schedule", num: "04", name: "Контроль расписания", cat: "Линия / Таблица" },
      { id: "weekly", num: "05", name: "Weekly Overview", cat: "Загрузка недели" },
      { id: "lesson_details", num: "06", name: "Проездной пары", cat: "Редактировать" },
      { id: "courses", num: "07", name: "Группы и потоки", cat: "86 групп" },
      { id: "grades", num: "08", name: "Аналитика оценок", cat: "По вузу" },
      { id: "attendance", num: "09", name: "Мониторинг явки", cat: "Кампус 94%" },
      { id: "notifications", num: "10", name: "Объявления", cat: "Рассылка" },
      { id: "profile", num: "11", name: "Admin & Audit Log", cat: "Журнал действий" },
      { id: "settings", num: "12", name: "Settings", cat: "Система" }
    ]
  };

  const screens = screensByRole[state.role] || screensByRole.student;
  const hideBottomNav = ["splash", "onboarding", "login", "register"].includes(state.mobileScreen);
  const bodyHtml = renderPhoneContent(state, D, role);

  const navItems = state.role === "teacher"
    ? [
        { id: "home", ico: "⌂", lbl: "Главная" },
        { id: "schedule", ico: "⌁", lbl: "Пары" },
        { id: "grades", ico: "★", lbl: "Журнал" },
        { id: "attendance", ico: "◷", lbl: "QR" },
        { id: "profile", ico: "◉", lbl: "Профиль" }
      ]
    : state.role === "admin"
    ? [
        { id: "home", ico: "◫", lbl: "Дашборд" },
        { id: "schedule", ico: "⌁", lbl: "Пары" },
        { id: "courses", ico: "♧", lbl: "Группы" },
        { id: "notifications", ico: "🔔", lbl: "Алерты" },
        { id: "profile", ico: "◉", lbl: "Админ" }
      ]
    : [
        { id: "home", ico: "⌂", lbl: "Главная" },
        { id: "schedule", ico: "⌁", lbl: "Линия" },
        { id: "assignments", ico: "✓", lbl: "Задания" },
        { id: "notifications", ico: "🔔", lbl: "Алерты" },
        { id: "profile", ico: "◉", lbl: "Профиль" }
      ];

  return `
    <div class="mobile-studio">
      <div>
        <div class="eyebrow">UNILINE / NATIVE ANDROID EXPERIENCE · ${role.label.toUpperCase()}</div>
        <h1 style="font-size:clamp(28px,3.2vw,40px);font-weight:800;margin:8px 0 12px;line-height:1.12">
          Твой кампус.<br>Всегда под рукой.
        </h1>
        <p class="muted" style="font-size:14px;max-width:560px;line-height:1.65;margin:0">
          Самостоятельное мобильное приложение с чистым ролевым разделением: у <b>Студента</b> — проездной с личной заметкой, GPA и сдача работ; у <b>Преподавателя</b> — журнал выставления оценок, QR-генератор и проверка работ (без личного GPA); у <b>Администратора</b> — мониторинг кампуса, группы и Audit Log.
        </p>

        <div style="display:flex;align-items:center;justify-content:space-between;margin-top:24px;flex-wrap:wrap;gap:10px">
          <div style="font:800 13px Manrope,sans-serif;letter-spacing:0.4px">ЭКРАНЫ ДЛЯ РОЛИ: ${role.label.toUpperCase()} (${screens.length})</div>
          <span class="badge badge-mint">Кликайте по экранам и внутри телефона</span>
        </div>

        <div class="screen-picker-grid">
          ${screens.map(s => `
            <button class="screen-btn ${state.mobileScreen === s.id ? 'active' : ''}" onclick="setMobileScreen('${s.id}')">
              <span class="num">${s.num} · ${s.cat}</span>
              <span class="name">${s.name}</span>
            </button>
          `).join("")}
        </div>
      </div>

      <div class="phone-stage">
        <div class="phone-frame">
          <div class="phone-notch"></div>
          <div class="phone-status">
            <span>9:41</span>
            <span>5G · ●●● 94%</span>
          </div>
          <div class="phone-body ${hideBottomNav ? 'no-nav' : ''}">
            ${bodyHtml}
          </div>
          ${hideBottomNav ? '' : `
            <nav class="phone-bottom-nav">
              ${navItems.map(n => `
                <button class="pnav-btn ${state.mobileScreen === n.id ? 'active' : ''}" onclick="setMobileScreen('${n.id}')">
                  <span style="font-size:17px;line-height:1">${n.ico}</span>
                  <span>${n.lbl}</span>
                </button>
              `).join("")}
            </nav>
          `}
        </div>
      </div>
    </div>
  `;
};

function renderPhoneContent(state, D, role) {
  const s = state.mobileScreen;
  const todayLessons = D.schedule.filter(l => l.day === 3);

  // 1. SPLASH SCREEN
  if (s === "splash") {
    return `
      <div style="min-height:700px;display:flex;flex-direction:column;justify-content:space-between;text-align:center;padding:34px 10px 10px;background:radial-gradient(circle at 50% 25%, var(--mint-bg), transparent 55%)">
        <div style="margin-top:40px">
          <div style="width:84px;height:84px;margin:0 auto 20px;border-radius:26px;background:linear-gradient(135deg,var(--mint-bg),var(--blue-bg));border:1.5px solid var(--mint-border);display:grid;place-items:center;box-shadow:0 16px 40px rgba(99,230,194,0.22)">
            ${D.logoSvg(46)}
          </div>
          <h1 style="font-size:34px;font-weight:800">UniLine</h1>
          <p class="muted" style="font-size:14px;margin-top:8px">Твой университет в твоих руках</p>
        </div>

        <svg viewBox="0 0 340 160" style="width:100%;margin:20px 0">
          <defs>
            <linearGradient id="campGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="var(--blue)" stop-opacity="0.35"/><stop offset="100%" stop-color="var(--mint)" stop-opacity="0.06"/></linearGradient>
          </defs>
          <path d="M10 150 V90 L40 90 V70 L70 70 V90 L110 90 V55 L170 25 L230 55 V90 L270 90 V72 L300 72 V90 L330 90 V150 Z" fill="url(#campGrad)" stroke="var(--mint)" stroke-opacity="0.45" stroke-width="1.5"/>
          <g fill="var(--yellow)" opacity="0.75">
            <rect x="135" y="75" width="10" height="14" rx="2"/><rect x="155" y="75" width="10" height="14" rx="2"/><rect x="175" y="75" width="10" height="14" rx="2"/><rect x="195" y="75" width="10" height="14" rx="2"/>
            <rect x="135" y="102" width="10" height="14" rx="2"/><rect x="155" y="102" width="10" height="14" rx="2"/><rect x="175" y="102" width="10" height="14" rx="2"/><rect x="195" y="102" width="10" height="14" rx="2"/>
          </g>
          <path d="M25 148 H315" stroke="var(--mint)" stroke-width="3" stroke-linecap="round"/>
          <circle cx="80" cy="148" r="5" fill="var(--mint)"/><circle cx="170" cy="148" r="6" fill="var(--blue)"/><circle cx="260" cy="148" r="5" fill="var(--purple)"/>
        </svg>

        <div>
          <button class="btn btn-primary" style="width:100%;padding:15px;font-size:15px;border-radius:16px" onclick="setMobileScreen('${state.role === 'student' ? 'onboarding' : 'login'}')">Начать</button>
          <div class="muted" style="font-size:11px;margin-top:12px">Версия 2.0 · Design System Concept</div>
        </div>
      </div>
    `;
  }

  // 2. ONBOARDING
  if (s === "onboarding") {
    const slides = [
      { badge: "01 / SMART SCHEDULE", title: "Расписание как линия метро", desc: "Каждая пара — станция со своим проездным билетом, временем, кабинетом и перерывами.", ico: "⌁", col: "var(--mint)" },
      { badge: "02 / GRADES & QR", title: "Оценки и QR-посещаемость", desc: "Отмечайся на лекции за 2 секунды по QR-коду и следи за успеваемостью в реальном времени.", ico: "★", col: "var(--blue)" },
      { badge: "03 / CAMPUS IN ONE LINE", title: "Задания и офлайн-режим", desc: "Получай напоминания о дедлайнах и открывай расписание даже без интернета.", ico: "✓", col: "var(--purple)" }
    ];
    const idx = state.onboardStep || 0;
    const cur = slides[idx];
    return `
      <div style="min-height:690px;display:flex;flex-direction:column;justify-content:space-between;padding:12px 4px">
        <div style="display:flex;justify-content:flex-end">
          <button class="btn btn-ghost btn-sm" onclick="setMobileScreen('login')">Пропустить</button>
        </div>
        <div style="text-align:center;padding:10px">
          <div style="width:110px;height:110px;margin:0 auto 24px;border-radius:32px;background:var(--card);border:1.5px solid ${cur.col};display:grid;place-items:center;font-size:44px;color:${cur.col};box-shadow:0 18px 40px rgba(0,0,0,0.28)">
            ${cur.ico}
          </div>
          <span class="badge badge-mint">${cur.badge}</span>
          <h2 style="font-size:24px;margin:14px 0 10px">${cur.title}</h2>
          <p class="muted" style="font-size:13.5px;line-height:1.6">${cur.desc}</p>
        </div>
        <div>
          <div style="display:flex;justify-content:center;gap:8px;margin-bottom:20px">
            ${slides.map((_, i) => `<span onclick="setOnboardStep(${i})" style="cursor:pointer;height:8px;width:${i === idx ? '26px' : '8px'};border-radius:99px;background:${i === idx ? 'var(--mint)' : 'var(--border-strong)'};transition:0.2s"></span>`).join("")}
          </div>
          <button class="btn btn-primary" style="width:100%;padding:14px;border-radius:16px" onclick="${idx < 2 ? `setOnboardStep(${idx + 1})` : `setMobileScreen('login')`}">
            ${idx < 2 ? 'Далее →' : 'Перейти ко входу'}
          </button>
        </div>
      </div>
    `;
  }

  // 3. LOGIN
  if (s === "login") {
    return `
      <div style="padding:18px 4px;display:flex;flex-direction:column;gap:14px">
        <div style="text-align:center;margin:10px 0 6px">
          <div style="width:58px;height:58px;margin:0 auto 12px;border-radius:18px;background:var(--mint-bg);border:1px solid var(--mint-border);display:grid;place-items:center">${D.logoSvg(32)}</div>
          <h2 style="font-size:23px">Вход в UniLine</h2>
          <div class="muted" style="font-size:12px;margin-top:4px">${role.label} · Единый аккаунт университета</div>
        </div>
        <div><label class="muted" style="font-size:11px;font-weight:700">Логин или Email</label><input class="input" style="margin-top:5px" value="${role.email}"/></div>
        <div><label class="muted" style="font-size:11px;font-weight:700">Пароль</label><input class="input" type="password" style="margin-top:5px" value="••••••••••••"/></div>
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px">
          <label style="display:flex;align-items:center;gap:6px"><input type="checkbox" checked/> Запомнить меня</label>
          <a href="#" onclick="event.preventDefault();showToast('Ссылка сброса отправлена на почту')">Забыли пароль?</a>
        </div>
        <button class="btn btn-primary" style="width:100%;padding:14px;border-radius:15px;font-size:14px" onclick="setMobileScreen('home');showToast('Добро пожаловать, ${role.firstName}!')">Войти как ${role.label}</button>
        ${state.role === 'student' ? `<button class="btn btn-secondary" style="width:100%;border-radius:15px" onclick="setMobileScreen('register')">Активировать студбилет</button>` : ''}
        <div style="text-align:center;margin-top:6px">
          <span class="muted" style="font-size:11.5px">Язык: </span>
          ${["RU", "KK", "EN"].map(l => `<button class="btn btn-ghost btn-sm" style="padding:4px 8px;color:${state.lang === l ? 'var(--mint)' : 'var(--muted)'}" onclick="setLang('${l}')">${l}</button>`).join("")}
        </div>
      </div>
    `;
  }

  // 4. REGISTRATION
  if (s === "register") {
    return `
      <div style="padding:10px 4px;display:flex;flex-direction:column;gap:12px">
        <button class="btn btn-ghost btn-sm" style="width:fit-content;padding-left:0" onclick="setMobileScreen('login')">← Назад</button>
        <h2 style="font-size:22px">Регистрация студента</h2>
        <div class="muted" style="font-size:12px">Активация университетского профиля по студбилету</div>
        <input class="input" placeholder="ФИО (например, Мирас Касымов)"/>
        <input class="input" placeholder="Номер студбилета (UL-2026-...)"/>
        <input class="input" placeholder="Университетский Email"/>
        <select class="select"><option>Группа ПОР-309 (Software Eng)</option><option>Группа SE-23-1</option><option>Группа IS-23-1</option></select>
        <input class="input" type="password" placeholder="Придумайте пароль"/>
        <button class="btn btn-primary" style="width:100%;padding:14px;border-radius:15px;margin-top:4px" onclick="setMobileScreen('home');showToast('Аккаунт активирован!')">Зарегистрироваться</button>
      </div>
    `;
  }

  // 5. HOME DASHBOARD — STRICTLY TAILORED PER ROLE (NO GPA FOR TEACHER OR ADMIN!)
  if (s === "home") {
    const heroBanner = state.role === "teacher"
      ? `
        <div class="phone-banner" style="cursor:pointer" onclick="openMobileLesson('l2')">
          <div style="font-size:9.5px;font-weight:800;letter-spacing:1.3px;color:var(--phone-banner-eyebrow)">● ТЕКУЩАЯ ПАРА · ИДЁТ СЕЙЧАС</div>
          <div style="font:800 17px Manrope,sans-serif;margin:6px 0 4px">Базы данных · ПОР-309</div>
          <div style="font-size:11.5px;color:var(--phone-banner-sub)">09:30 – 10:50 · Ауд. 305 · 24 из 26 студентов</div>
        </div>
      `
      : state.role === "admin"
      ? `
        <div class="phone-banner" style="cursor:pointer" onclick="setMobileScreen('schedule')">
          <div style="font-size:9.5px;font-weight:800;letter-spacing:1.3px;color:var(--phone-banner-eyebrow)">● МОНИТОРИНГ КАМПУСА LIVE</div>
          <div style="font:800 17px Manrope,sans-serif;margin:6px 0 4px">342 занятия · 0 конфликтов</div>
          <div style="font-size:11.5px;color:var(--phone-banner-sub)">Свободных аудиторий сейчас: 18 · Все системы ОК</div>
        </div>
      `
      : `
        <div class="phone-banner" style="cursor:pointer" onclick="openMobileLesson('l2')">
          <div style="font-size:9.5px;font-weight:800;letter-spacing:1.3px;color:var(--phone-banner-eyebrow)">● БЛИЖАЙШАЯ ПАРА · ЧЕРЕЗ 12 МИН</div>
          <div style="font:800 17px Manrope,sans-serif;margin:6px 0 4px">Базы данных PostgreSQL</div>
          <div style="font-size:11.5px;color:var(--phone-banner-sub)">09:30 – 10:50 · Корпус A, Ауд. 305 · Мусабеков М.</div>
        </div>
      `;

    const kpiRow = state.role === "teacher"
      ? `
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">
          <div style="padding:12px 8px;border-radius:15px;background:var(--card);border:1px solid var(--border);text-align:center">
            <b style="font:800 20px Manrope,sans-serif;color:var(--mint)">${role.lessonsToday}</b>
            <div class="muted" style="font-size:10px;margin-top:2px">Пары сегодня</div>
          </div>
          <div style="padding:12px 8px;border-radius:15px;background:var(--card);border:1px solid var(--border);text-align:center;cursor:pointer" onclick="setMobileScreen('assignments')">
            <b style="font:800 20px Manrope,sans-serif;color:var(--coral)">${role.pendingReviews}</b>
            <div class="muted" style="font-size:10px;margin-top:2px">На проверке</div>
          </div>
          <div style="padding:12px 8px;border-radius:15px;background:var(--card);border:1px solid var(--border);text-align:center;cursor:pointer" onclick="setMobileScreen('courses')">
            <b style="font:800 20px Manrope,sans-serif;color:var(--blue)">${role.groupsCount}</b>
            <div class="muted" style="font-size:10px;margin-top:2px">Мои группы</div>
          </div>
        </div>
      `
      : state.role === "admin"
      ? `
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">
          <div style="padding:12px 8px;border-radius:15px;background:var(--card);border:1px solid var(--border);text-align:center">
            <b style="font:800 19px Manrope,sans-serif;color:var(--mint)">${role.totalStudents}</b>
            <div class="muted" style="font-size:10px;margin-top:2px">Студентов</div>
          </div>
          <div style="padding:12px 8px;border-radius:15px;background:var(--card);border:1px solid var(--border);text-align:center;cursor:pointer" onclick="setMobileScreen('attendance')">
            <b style="font:800 19px Manrope,sans-serif;color:var(--blue)">${role.campusAttendance}%</b>
            <div class="muted" style="font-size:10px;margin-top:2px">Явка вуза</div>
          </div>
          <div style="padding:12px 8px;border-radius:15px;background:var(--card);border:1px solid var(--border);text-align:center;cursor:pointer" onclick="setMobileScreen('courses')">
            <b style="font:800 19px Manrope,sans-serif;color:var(--purple)">${role.freeRoomsNow}</b>
            <div class="muted" style="font-size:10px;margin-top:2px">Своб. ауд.</div>
          </div>
        </div>
      `
      : `
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">
          <div style="padding:12px 8px;border-radius:15px;background:var(--card);border:1px solid var(--border);text-align:center">
            <b style="font:800 20px Manrope,sans-serif;color:var(--mint)">05</b>
            <div class="muted" style="font-size:10px;margin-top:2px">Пар сегодня</div>
          </div>
          <div style="padding:12px 8px;border-radius:15px;background:var(--card);border:1px solid var(--border);text-align:center;cursor:pointer" onclick="setMobileScreen('attendance')">
            <b style="font:800 20px Manrope,sans-serif;color:var(--blue)">${role.attendance}%</b>
            <div class="muted" style="font-size:10px;margin-top:2px">Посещаемость</div>
          </div>
          <div style="padding:12px 8px;border-radius:15px;background:var(--card);border:1px solid var(--border);text-align:center;cursor:pointer" onclick="setMobileScreen('grades')">
            <b style="font:800 20px Manrope,sans-serif;color:var(--purple)">${role.gpa5}</b>
            <div class="muted" style="font-size:10px;margin-top:2px">Средний балл</div>
          </div>
        </div>
      `;

    const quickRow = state.role === "teacher"
      ? [["attendance","◷","QR пары"],["grades","★","Журнал"],["courses","♧","Группы"],["assignments","✓","Работы"]]
      : state.role === "admin"
      ? [["courses","♧","Группы"],["grades","◰","Отчёты"],["attendance","◷","Явка"],["weekly","📅","Неделя"]]
      : [["courses","▤","Курсы"],["grades","★","Оценки"],["attendance","◷","QR-чек"],["weekly","📅","Неделя"]];

    return `
      <div style="display:flex;flex-direction:column;gap:14px">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <div>
            <div class="eyebrow" style="font-size:9.5px">СРЕДА, 16 ДЕКАБРЯ</div>
            <h2 style="font-size:22px;margin-top:2px">Привет, ${role.firstName}!</h2>
            <span class="badge badge-mint" style="margin-top:4px">${role.subtitle}</span>
          </div>
          <div class="avatar ${role.avatarClass}" style="width:44px;height:44px;cursor:pointer" onclick="setMobileScreen('profile')">${role.initials}</div>
        </div>

        ${heroBanner}
        ${kpiRow}

        <div style="display:flex;justify-content:space-between;align-items:center">
          <b style="font:800 14px Manrope,sans-serif">${state.role === 'teacher' ? 'Мои пары сегодня' : state.role === 'admin' ? 'Линия кампуса' : 'Сегодня на линии'}</b>
          <button style="color:var(--mint);font-size:11.5px;font-weight:700" onclick="setMobileScreen('schedule')">Все пары →</button>
        </div>

        <div style="display:grid;gap:8px">
          ${todayLessons.slice(0, 3).map(l => `
            <div style="display:flex;gap:10px;align-items:stretch;cursor:pointer" onclick="openMobileLesson('${l.id}')">
              <div style="width:42px;font-size:11px;font-weight:700;color:var(--muted);padding-top:10px">${l.start}</div>
              <div style="flex:1;padding:11px 12px;border-radius:14px;background:var(--card);border:1px solid var(--border);border-left:3.5px solid ${l.color}">
                <div style="display:flex;justify-content:space-between;align-items:center">
                  <b style="font-size:12.5px">${l.subject}</b>
                  ${l.status === 'now' ? `<span class="badge badge-mint" style="font-size:9px;padding:2px 6px">СЕЙЧАС</span>` : ''}
                </div>
                <div class="muted" style="font-size:10.5px;margin-top:3px">${state.role === 'teacher' ? `${l.group} · ${l.room}` : `${l.teacher} · ${l.room}`}</div>
              </div>
            </div>
          `).join("")}
        </div>

        <b style="font:800 14px Manrope,sans-serif;margin-top:2px">Быстрый доступ</b>
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px">
          ${quickRow.map(([scr, ico, lbl]) => `
            <button onclick="setMobileScreen('${scr}')" style="padding:12px 4px;border-radius:14px;background:var(--card);border:1px solid var(--border);display:flex;flex-direction:column;align-items:center;gap:5px">
              <span style="font-size:18px;color:var(--mint)">${ico}</span>
              <span style="font-size:10px;font-weight:700">${lbl}</span>
            </button>
          `).join("")}
        </div>
      </div>
    `;
  }

  // 6. SMART SCHEDULE (MOBILE METRO LINE + TABLE)
  if (s === "schedule") {
    const dayLessons = D.schedule.filter(l => l.day === state.mobileDay);
    const toMin = t => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
    return `
      <div style="display:flex;flex-direction:column;gap:12px">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <h2 style="font-size:21px">${state.role === 'teacher' ? 'Мои занятия' : state.role === 'admin' ? 'Расписание вуза' : 'Расписание'}</h2>
          <button class="btn btn-secondary btn-sm" onclick="setMobileScreen('weekly')">Неделя</button>
        </div>

        <div class="tabs" style="width:100%;display:grid;grid-template-columns:1fr 1fr">
          <button class="tab ${state.mobileSchedMode === 'line' ? 'active' : ''}" onclick="setMobileSchedMode('line')">⌁ Линия</button>
          <button class="tab ${state.mobileSchedMode === 'table' ? 'active' : ''}" onclick="setMobileSchedMode('table')">▤ Таблица</button>
        </div>

        <div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px;padding-bottom:2px">
          ${D.days.map(d => `
            <button onclick="setMobileDay(${d.id})" style="padding:8px 2px;border-radius:12px;border:1px solid ${state.mobileDay === d.id ? 'var(--mint)' : 'var(--border)'};background:${state.mobileDay === d.id ? 'var(--mint)' : 'var(--card)'};color:${state.mobileDay === d.id ? 'var(--on-accent)' : 'var(--text)'};display:flex;flex-direction:column;align-items:center">
              <span style="font-size:9.5px;font-weight:700">${d.short}</span>
              <b style="font-size:12.5px">${d.num}</b>
            </button>
          `).join("")}
        </div>

        ${state.mobileDay === 3 ? `<div style="font-size:11.5px;font-weight:800;color:var(--yellow);display:flex;align-items:center;gap:6px"><span class="live-pulse" style="background:var(--yellow)"></span> Вы здесь · Базы данных (осталось 24 мин)</div>` : ''}

        ${!dayLessons.length ? `
          <div style="text-align:center;padding:50px 14px">
            <div style="font-size:36px;color:var(--mint);margin-bottom:10px">⌁</div>
            <b style="font-size:15px">Поезда сегодня не ходят. Отдыхай!</b>
            <div class="muted" style="font-size:12px;margin-top:6px">Свободный день без пар</div>
          </div>
        ` : state.mobileSchedMode === 'line' ? `
          <div style="position:relative;padding-left:2px">
            <div style="position:absolute;left:12px;top:16px;bottom:16px;width:4px;border-radius:99px;background:linear-gradient(var(--blue),var(--mint),var(--purple),var(--yellow))"></div>
            ${dayLessons.map((l, idx) => {
              const gap = idx > 0 ? toMin(l.start) - toMin(dayLessons[idx - 1].end) : 0;
              return `
                ${gap > 0 ? `<div style="display:flex;align-items:center;gap:12px;margin:4px 0 8px 6px"><span style="width:10px;height:10px;border-radius:50%;background:var(--muted);border:2px solid var(--phone-bg);z-index:2"></span><span style="font-size:10.5px;color:var(--muted)">Перерыв · ${dayLessons[idx-1].end}–${l.start} (${gap} мин)</span></div>` : ''}
                <div style="display:flex;gap:12px;align-items:flex-start;margin-bottom:10px;cursor:pointer" onclick="openMobileLesson('${l.id}')">
                  <span style="width:18px;height:18px;margin-top:12px;margin-left:5px;border-radius:50%;border:4px solid ${l.color};background:var(--phone-bg);z-index:2;flex-shrink:0;${l.status === 'now' ? 'box-shadow:0 0 0 5px var(--mint-bg)' : ''}"></span>
                  <div style="flex:1;padding:12px;border-radius:16px;background:var(--card);border:1px solid ${l.status === 'now' ? 'var(--mint)' : 'var(--border)'};opacity:${l.status === 'past' ? 0.68 : 1}">
                    <div style="display:flex;justify-content:space-between;align-items:center">
                      <b style="font-size:13px">${l.subject}</b>
                      <span style="font-size:11px;font-weight:800;color:${l.color}">${l.start}</span>
                    </div>
                    <div class="muted" style="font-size:11px;margin-top:3px">${l.start} – ${l.end} · ${l.room} · ${state.role === 'teacher' ? l.group : l.type}</div>
                  </div>
                </div>
              `;
            }).join("")}
          </div>
        ` : `
          <div style="display:grid;gap:8px">
            ${dayLessons.map(l => `
              <div onclick="openMobileLesson('${l.id}')" style="display:flex;justify-content:space-between;align-items:center;padding:12px;border-radius:14px;background:var(--card);border:1px solid var(--border);cursor:pointer">
                <div><b style="font-size:13px">${l.subject}</b><div class="muted" style="font-size:11px">${state.role === 'teacher' ? l.group : l.teacher} · ${l.room}</div></div>
                <div style="text-align:right"><b style="font-size:12px;color:var(--mint)">${l.start}</b><div class="muted" style="font-size:10px">${l.end}</div></div>
              </div>
            `).join("")}
          </div>
        `}
      </div>
    `;
  }

  // 7. WEEKLY SCHEDULE
  if (s === "weekly") {
    return `
      <div style="display:flex;flex-direction:column;gap:12px">
        <div style="display:flex;align-items:center;gap:8px">
          <button class="btn btn-secondary btn-sm" onclick="setMobileScreen('schedule')">←</button>
          <h2 style="font-size:20px">Обзор недели</h2>
        </div>
        ${D.days.map(d => {
          const items = D.schedule.filter(l => l.day === d.id);
          return `
            <div onclick="setMobileDay(${d.id});setMobileScreen('schedule')" style="padding:13px;border-radius:16px;background:var(--card);border:1px solid ${d.id === 3 ? 'var(--mint)' : 'var(--border)'};cursor:pointer">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
                <b style="font-size:13.5px">${d.full}</b>
                <span class="badge ${items.length ? 'badge-mint' : 'badge-neutral'}">${items.length} пар</span>
              </div>
              <div style="display:flex;gap:5px;flex-wrap:wrap">
                ${items.length ? items.map(l => `<span style="font-size:10px;padding:3px 7px;border-radius:7px;background:var(--secondary);border-left:2.5px solid ${l.color}">${l.start} ${l.subject.split(' ')[0]}</span>`).join("") : `<span class="muted" style="font-size:11px">Выходной день</span>`}
              </div>
            </div>
          `;
        }).join("")}
      </div>
    `;
  }

  // 8. LESSON DETAILS — SIGNATURE "ПРОЕЗДНОЙ" METRO PASS TICKET (MATCHING REFERENCE SCREENSHOT!)
  if (s === "lesson_details") {
    const l = D.schedule.find(x => x.id === state.mobileLessonId) || D.schedule[2];
    const dayLessons = D.schedule.filter(x => x.day === l.day);
    const savedNote = state.lessonNotes[l.id] ?? l.note ?? "";

    return `
      <div style="display:flex;flex-direction:column;gap:12px">
        <button class="btn btn-secondary btn-sm" style="width:fit-content;border-radius:12px" onclick="setMobileScreen('schedule')">← Назад</button>
        <div>
          <div class="muted" style="font-size:12px">Детали пары</div>
          <h1 style="font-size:28px;font-weight:800;margin-top:2px">Проездной</h1>
        </div>

        ${D.renderPassTicketHtml(l, dayLessons, state.role, 'var(--phone-bg)')}

        ${state.role === "student" ? `
          <div class="pass-note-box">
            <div class="pass-note-label">Личная заметка <span>🔒</span> видишь только ты</div>
            <input class="pass-note-input" value="${savedNote.replace(/"/g, '&quot;')}" placeholder="Например: повторить сортировки..." onchange="saveLessonNote('${l.id}', this.value)" />
          </div>
        ` : state.role === "teacher" ? `
          <div style="display:grid;gap:8px;margin-top:4px">
            <button class="btn btn-primary" style="width:100%;padding:13px;border-radius:14px" onclick="openQuickModal('qr')">⌁ Открыть QR посещаемости</button>
            <button class="btn btn-secondary" style="width:100%;padding:12px;border-radius:14px" onclick="setMobileScreen('attendance')">✓ Перекличка группы ${l.group}</button>
          </div>
        ` : `
          <div style="display:grid;gap:8px;margin-top:4px">
            <button class="btn btn-primary" style="width:100%;padding:13px;border-radius:14px" onclick="openQuickModal('lesson')">⚙ Изменить аудиторию / время</button>
            <button class="btn btn-secondary" style="width:100%;padding:12px;border-radius:14px" onclick="showToast('Замена преподавателя доступна в редакторе расписания')">↺ Заменить преподавателя</button>
          </div>
        `}
      </div>
    `;
  }

  // 9. COURSES (STUDENT) / MY GROUPS (TEACHER) / CAMPUS GROUPS (ADMIN)
  if (s === "courses") {
    if (state.role === "teacher" || state.role === "admin") {
      const list = state.role === "teacher" ? D.groups.slice(0, 4) : D.groups;
      return `
        <div style="display:flex;flex-direction:column;gap:12px">
          <h2 style="font-size:21px">${state.role === 'teacher' ? 'Мои группы' : 'Группы университета'}</h2>
          ${list.map(g => `
            <div style="padding:14px;border-radius:16px;background:var(--card);border:1px solid var(--border);border-left:4px solid ${g.accent}">
              <div style="display:flex;justify-content:space-between;align-items:center">
                <b style="font-size:15px;color:${g.accent}">${g.name}</b>
                <span class="badge badge-neutral" style="font-size:10px">${g.students} студ.</span>
              </div>
              <div class="muted" style="font-size:11.5px;margin-top:3px">${g.specialty} · ${g.course} курс</div>
              <div style="display:flex;justify-content:space-between;margin-top:8px;font-size:11.5px">
                <span>Ср. балл: <b style="color:var(--mint)">${g.avgGpa}</b></span>
                <span>Явка: <b style="color:var(--blue)">${g.att}</b></span>
              </div>
            </div>
          `).join("")}
        </div>
      `;
    }
    return `
      <div style="display:flex;flex-direction:column;gap:12px">
        <h2 style="font-size:21px">Мои курсы</h2>
        ${D.courses.map(c => `
          <div style="padding:14px;border-radius:16px;background:var(--card);border:1px solid var(--border);border-left:4px solid ${c.color}">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <span class="muted" style="font-size:10.5px;font-weight:700">${c.code} · ${c.credits} ECTS</span>
              <span class="badge badge-mint" style="font-size:10px">${c.grade}</span>
            </div>
            <b style="font-size:14px;display:block;margin-top:4px">${c.name}</b>
            <div class="muted" style="font-size:11px;margin:3px 0 9px">${c.teacher}</div>
            <div class="progress"><span style="width:${c.progress}%;background:${c.color}"></span></div>
          </div>
        `).join("")}
      </div>
    `;
  }

  // 10. ASSIGNMENTS (STUDENT: SUBMIT / TEACHER: REVIEW)
  if (s === "assignments") {
    const tab = state.mobileAssignTab || "active";
    const list = D.assignments.filter(a => tab === "active" ? a.status !== "checked" : a.status === "checked");
    return `
      <div style="display:flex;flex-direction:column;gap:12px">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <h2 style="font-size:21px">${state.role === 'teacher' ? 'Проверка работ' : 'Задания'}</h2>
          ${state.role === 'teacher' ? `<button class="btn btn-primary btn-sm" onclick="openQuickModal('lesson')">＋ Выдать</button>` : ''}
        </div>
        <div class="tabs" style="width:100%;display:grid;grid-template-columns:1fr 1fr">
          <button class="tab ${tab === 'active' ? 'active' : ''}" onclick="setMobileAssignTab('active')">${state.role === 'teacher' ? 'На проверке (4)' : 'Активные (4)'}</button>
          <button class="tab ${tab === 'done' ? 'active' : ''}" onclick="setMobileAssignTab('done')">Завершённые (2)</button>
        </div>
        ${list.map(a => `
          <div style="padding:14px;border-radius:16px;background:var(--card);border:1px solid var(--border);display:flex;flex-direction:column;gap:8px">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <span style="font-size:11px;font-weight:700;color:${a.color}">${a.subject}</span>
              <span class="badge ${a.status === 'urgent' ? 'badge-coral' : a.status === 'checked' ? 'badge-mint' : 'badge-blue'}" style="font-size:10px">${state.role === 'teacher' ? `Сдали ${a.submissions}` : a.statusLabel}</span>
            </div>
            <b style="font-size:13.5px">${a.title}</b>
            <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;color:var(--muted)">
              <span>До ${a.due}</span>
              <button class="btn btn-primary btn-sm" onclick="openSubmitModal('${a.id}')">
                ${state.role === 'teacher' ? 'Оценить →' : (a.status === 'checked' ? `${a.score} б.` : 'Сдать →')}
              </button>
            </div>
          </div>
        `).join("")}
      </div>
    `;
  }

  // 11. GRADES (STUDENT: MY GPA / TEACHER: GROUP-TABS GRADEBOOK BY DATES / ADMIN: CAMPUS OVERVIEW)
  if (s === "grades") {
    if (state.role === "teacher") {
      const groupNames = Object.keys(D.groupRosters);
      const activeGrp = state.teacherGroup || groupNames[0];
      const roster = D.groupRosters[activeGrp] || [];
      const dates = state.journalDates || ["02 дек", "05 дек", "09 дек", "12 дек", "16 дек"];
      const activeDate = state.mobileJournalDate || dates[dates.length - 1];
      const activeSubject = state.teacherSubject || "Базы данных PostgreSQL";

      return `
        <div style="display:flex;flex-direction:column;gap:11px">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <h2 style="font-size:20px">Журнал оценок</h2>
            <span class="badge badge-mint">${activeDate}</span>
          </div>

          <!-- Group Tabs -->
          <div style="display:flex;gap:6px;overflow-x:auto;padding-bottom:2px">
            ${groupNames.map(g => `
              <button onclick="setTeacherGroup('${g}')" style="padding:7px 12px;border-radius:11px;font-size:11.5px;font-weight:800;white-space:nowrap;border:1px solid ${activeGrp === g ? 'var(--mint)' : 'var(--border)'};background:${activeGrp === g ? 'var(--mint)' : 'var(--card)'};color:${activeGrp === g ? 'var(--on-accent)' : 'var(--text)'}">
                ${g} (${D.groupRosters[g].length})
              </button>
            `).join("")}
          </div>

          <!-- Date Pills -->
          <div style="display:flex;gap:5px;overflow-x:auto;padding-bottom:2px">
            ${dates.map(d => `
              <button onclick="setMobileJournalDate('${d}')" style="padding:6px 10px;border-radius:9px;font-size:10.5px;font-weight:700;white-space:nowrap;border:1px solid ${activeDate === d ? 'var(--blue)' : 'var(--border)'};background:${activeDate === d ? 'var(--blue-bg)' : 'var(--secondary)'};color:${activeDate === d ? 'var(--blue)' : 'var(--muted)'}">
                ${d}
              </button>
            `).join("")}
          </div>

          <div class="muted" style="font-size:11px">${activeSubject} · Нажмите на студента для оценки:</div>
          ${roster.map(st => {
            const val = state.gradeJournal?.[`${activeGrp}|${activeSubject}|${st.id}|${activeDate}`];
            return `
              <div onclick="openGradeCellModal('${activeGrp}','${st.id}','${st.name}','${activeDate}')" style="cursor:pointer;display:flex;justify-content:space-between;align-items:center;padding:12px;border-radius:14px;background:var(--card);border:1px solid var(--border)">
                <div style="min-width:0;flex:1">
                  <b style="font-size:12.5px">${st.name}</b>
                  <div class="muted" style="font-size:10.5px">${st.card} · Явка ${st.att}</div>
                </div>
                <span class="badge ${val != null ? 'badge-mint' : 'badge-neutral'}" style="min-width:48px;justify-content:center;font-size:12.5px">${val != null ? val : '+ Оценка'}</span>
              </div>
            `;
          }).join("")}
        </div>
      `;
    }

    if (state.role === "admin") {
      return `
        <div style="display:flex;flex-direction:column;gap:14px">
          <h2 style="font-size:20px">Успеваемость вуза</h2>
          <div style="padding:16px;border-radius:18px;background:var(--card);border:1px solid var(--border);display:flex;align-items:center;gap:16px">
            <div class="ring-chart" style="width:102px;height:102px;background:conic-gradient(var(--mint) 0 62%, var(--yellow) 62% 90%, var(--blue) 90% 100%)">
              <div class="ring-chart-val" style="font-size:22px">4.7<small>По вузу</small></div>
            </div>
            <div style="display:grid;gap:6px;font-size:11.5px">
              <span style="color:var(--mint)">● Отлично <b>62%</b></span>
              <span style="color:var(--yellow)">● Хорошо <b>28%</b></span>
              <span style="color:var(--blue)">● Удовл. <b>10%</b></span>
            </div>
          </div>
          ${D.groups.map(g => `
            <div style="display:flex;justify-content:space-between;align-items:center;padding:12px 14px;border-radius:14px;background:var(--card);border:1px solid var(--border)">
              <div><b style="font-size:13px">${g.name}</b><div class="muted" style="font-size:10.5px">${g.specialty}</div></div>
              <span class="badge badge-mint">${g.avgGpa}%</span>
            </div>
          `).join("")}
        </div>
      `;
    }

    // STUDENT
    return `
      <div style="display:flex;flex-direction:column;gap:14px">
        <h2 style="font-size:21px">Моя успеваемость</h2>
        <div class="tabs" style="width:100%;display:grid;grid-template-columns:1fr 1fr 1fr">
          <button class="tab active">Семестр</button><button class="tab" onclick="showToast('Показан учебный год 2026')">Год</button><button class="tab" onclick="showToast('Показано всё время обучения')">Всё время</button>
        </div>
        <div style="padding:16px;border-radius:18px;background:var(--card);border:1px solid var(--border);display:flex;align-items:center;gap:16px">
          <div class="ring-chart" style="width:102px;height:102px;background:conic-gradient(var(--mint) 0 62%, var(--blue) 62% 90%, var(--yellow) 90% 100%)">
            <div class="ring-chart-val" style="font-size:22px">4.8<small>Мой GPA</small></div>
          </div>
          <div style="display:grid;gap:6px;font-size:11.5px">
            <span style="color:var(--mint)">● Отлично <b>62%</b></span>
            <span style="color:var(--blue)">● Хорошо <b>28%</b></span>
            <span style="color:var(--yellow)">● Удовл. <b>10%</b></span>
          </div>
        </div>
        <div style="padding:14px;border-radius:18px;background:var(--card);border:1px solid var(--border)">
          <b style="font-size:13px">Динамика успеваемости</b>
          <svg viewBox="0 0 300 90" style="width:100%;height:95px;margin-top:6px">
            <path d="M5 68 L65 55 L125 60 L185 36 L245 28 L295 14" fill="none" stroke="var(--mint)" stroke-width="3" stroke-linecap="round"/>
            <circle cx="295" cy="14" r="5" fill="var(--mint)"/>
          </svg>
        </div>
        <b style="font-size:13.5px">Предметы</b>
        ${D.grades.map(g => `
          <div style="display:flex;justify-content:space-between;align-items:center;padding:12px 14px;border-radius:14px;background:var(--card);border:1px solid var(--border)">
            <div><b style="font-size:12.5px">${g.subject}</b><div class="muted" style="font-size:10.5px">${g.type} · ${g.date}</div></div>
            <span class="badge badge-mint" style="font-size:13px">${g.gpa5}</span>
          </div>
        `).join("")}
      </div>
    `;
  }

  // 12. ATTENDANCE (ROLE-SPECIFIC)
  if (s === "attendance") {
    if (state.role === "teacher") {
      return `
        <div style="display:flex;flex-direction:column;gap:12px">
          <h2 style="font-size:20px">Отметка посещаемости</h2>
          <button class="btn btn-primary" style="width:100%;border-radius:14px;padding:13px" onclick="openQuickModal('qr')">⌁ Сгенерировать QR для ПОР-309</button>
          <div class="muted" style="font-size:11.5px">Базы данных · Ауд. 305 · Ручная перекличка:</div>
          ${D.students.slice(0, 5).map((st, i) => {
            const cur = state.teacherAttendance[i] || "PRESENT";
            return `
              <div style="display:flex;justify-content:space-between;align-items:center;padding:11px 12px;border-radius:14px;background:var(--card);border:1px solid var(--border)">
                <b style="font-size:12px">${st.name.split(' ')[0]} ${st.name.split(' ')[1]?.[0] || ''}.</b>
                <div style="display:flex;gap:5px">
                  ${[["PRESENT","П"],["LATE","О"],["ABSENT","Н"]].map(([k, lbl]) => `
                    <button onclick="setStudentAttendance(${i},'${k}')" style="width:30px;height:28px;border-radius:8px;font-size:11px;font-weight:800;background:${cur===k?'var(--mint)':'var(--secondary)'};color:${cur===k?'var(--on-accent)':'var(--muted)'}">${lbl}</button>
                  `).join("")}
                </div>
              </div>
            `;
          }).join("")}
        </div>
      `;
    }

    if (state.role === "admin") {
      return `
        <div style="display:flex;flex-direction:column;gap:12px">
          <h2 style="font-size:20px">Мониторинг явки вуза</h2>
          <div style="padding:16px;border-radius:18px;background:var(--card);border:1px solid var(--border);text-align:center">
            <div class="ring-chart" style="margin:0 auto;width:108px;height:108px;background:conic-gradient(var(--mint) 0 94%, var(--border) 94%)">
              <div class="ring-chart-val" style="font-size:24px">94%<small>Кампус</small></div>
            </div>
            <div class="muted" style="font-size:11.5px;margin-top:10px">1 084 QR-отметок сегодня</div>
          </div>
          ${D.groups.map(g => `
            <div style="padding:12px;border-radius:14px;background:var(--card);border:1px solid var(--border)">
              <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:6px"><b>${g.name}</b><b style="color:${g.accent}">${g.att}</b></div>
              <div class="progress"><span style="width:${g.att};background:${g.accent}"></span></div>
            </div>
          `).join("")}
        </div>
      `;
    }

    return `
      <div style="display:flex;flex-direction:column;gap:14px">
        <h2 style="font-size:21px">Моя посещаемость</h2>
        <div style="padding:18px;border-radius:20px;background:var(--card);border:1px solid var(--border);text-align:center">
          <div class="ring-chart" style="margin:0 auto;width:116px;height:116px;background:conic-gradient(var(--mint) 0 92%, var(--border) 92%)">
            <div class="ring-chart-val" style="font-size:24px">92%<small>Семестр</small></div>
          </div>
          <div style="display:flex;justify-content:center;gap:14px;margin-top:14px;font-size:11.5px">
            <span style="color:var(--mint)">✓ 46</span>
            <span style="color:var(--yellow)">⏱ 3</span>
            <span style="color:var(--coral)">✕ 1</span>
          </div>
          <button class="btn btn-primary" style="width:100%;margin-top:14px;border-radius:14px" onclick="openQuickModal('qr')">⌁ Сканировать QR-код пары</button>
        </div>
        ${D.attendanceBySubject.map(a => `
          <div style="padding:12px 14px;border-radius:14px;background:var(--card);border:1px solid var(--border)">
            <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:6px"><b>${a.subject}</b><b style="color:${a.color}">${a.rate}%</b></div>
            <div class="progress"><span style="width:${a.rate}%;background:${a.color}"></span></div>
          </div>
        `).join("")}
      </div>
    `;
  }

  // 13. NOTIFICATIONS
  if (s === "notifications") {
    return `
      <div style="display:flex;flex-direction:column;gap:10px">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <h2 style="font-size:21px">${state.role === 'admin' ? 'Объявления' : 'Уведомления'}</h2>
          <button style="color:var(--mint);font-size:11.5px;font-weight:700" onclick="markAllRead()">Прочитать все</button>
        </div>
        ${state.role === 'admin' ? `<button class="btn btn-primary btn-sm" style="width:100%" onclick="openQuickModal('lesson')">＋ Опубликовать объявление на весь вуз</button>` : ''}
        ${state.notifications.map(n => `
          <div style="padding:13px;border-radius:16px;background:var(--card);border:1px solid ${n.unread ? 'var(--mint-border)' : 'var(--border)'};border-left:3.5px solid ${n.color}">
            <div style="display:flex;justify-content:space-between;gap:8px"><b style="font-size:12.5px">${n.title}</b><span class="muted" style="font-size:10px;white-space:nowrap">${n.time}</span></div>
            <div class="muted" style="font-size:11.5px;margin-top:4px">${n.body}</div>
          </div>
        `).join("")}
      </div>
    `;
  }

  // 14. PROFILE (ROLE-SPECIFIC MENU — NO STUDENT ITEMS ON TEACHER/ADMIN)
  if (s === "profile") {
    const menuRows = state.role === "teacher"
      ? [
          ["⚙", "Настройки приложения", "setMobileScreen('settings')"],
          ["♧", "Мои учебные группы (4)", "setMobileScreen('courses')"],
          ["★", "Журнал оценок", "setMobileScreen('grades')"],
          ["◷", "Отметка посещаемости и QR", "setMobileScreen('attendance')"],
          ["🕒", "Консультации: " + role.officeHours, "showToast('Часы консультаций открыты для записи студентов')"]
        ]
      : state.role === "admin"
      ? [
          ["⚙", "Настройки системы", "setMobileScreen('settings')"],
          ["♧", "Учебные группы (86)", "setMobileScreen('courses')"],
          ["◰", "Аналитика успеваемости", "setMobileScreen('grades')"],
          ["◷", "Мониторинг посещаемости", "setMobileScreen('attendance')"],
          ["🛡", "Журнал аудита (Audit Log)", "showToast('Записано 148 административных событий за неделю')"]
        ]
      : [
          ["⚙", "Настройки приложения", "setMobileScreen('settings')"],
          ["▤", "Мои курсы и дисциплины", "setMobileScreen('courses')"],
          ["★", "Мои оценки и GPA", "setMobileScreen('grades')"],
          ["◷", "Моя посещаемость и QR", "setMobileScreen('attendance')"],
          ["◐", `Тема: ${state.theme === 'dark' ? 'Тёмная' : 'Светлая'}`, "toggleTheme()"]
        ];

    const idStats = state.role === "teacher"
      ? [["Группы", role.groupsCount], ["Студенты", role.studentsCount], ["Явка", role.groupAttendanceAvg + "%"]]
      : state.role === "admin"
      ? [["Студенты", role.totalStudents], ["Группы", role.totalGroups], ["Явка", role.campusAttendance + "%"]]
      : [["Курс", role.course], ["Явка", role.attendance + "%"], ["Средний", role.gpa5]];

    return `
      <div style="display:flex;flex-direction:column;gap:13px">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <h2 style="font-size:21px">Профиль</h2>
          <span class="badge badge-neutral" style="font-family:monospace;font-size:10.5px">${role.studentId}</span>
        </div>

        <!-- Digital UniLine Campus ID Card -->
        <div class="phone-banner" style="padding:16px;border-radius:22px;display:flex;flex-direction:column;gap:14px">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <span style="display:inline-flex;align-items:center;gap:6px;font-size:9.5px;font-weight:800;letter-spacing:1.3px;color:var(--phone-banner-eyebrow)">${D.logoSvg(16)} UNILINE CAMPUS ID</span>
            <span class="badge badge-mint" style="font-size:9px;padding:3px 7px">● АКТИВЕН</span>
          </div>
          <div style="display:flex;align-items:center;gap:12px">
            <div class="avatar ${role.avatarClass}" style="width:56px;height:56px;font-size:19px;border:2.5px solid var(--mint)">${role.initials}</div>
            <div style="min-width:0;flex:1">
              <div style="font:800 17px Manrope,sans-serif;color:var(--phone-banner-text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${role.name}</div>
              <div style="font-size:11.5px;font-weight:700;color:var(--mint);margin-top:2px">${role.subtitle}</div>
              <div style="font-size:10.5px;color:var(--phone-banner-sub);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${role.email}</div>
            </div>
          </div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;padding:9px 6px;border-radius:14px;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.12);text-align:center">
            ${idStats.map(([lbl, val]) => `
              <div><b style="font:800 14.5px Manrope,sans-serif;color:var(--phone-banner-text)">${val}</b><div style="font-size:9.5px;color:var(--phone-banner-sub)">${lbl}</div></div>
            `).join("")}
          </div>
        </div>

        <div style="border-radius:18px;background:var(--card);border:1px solid var(--border);overflow:hidden">
          ${menuRows.map(([ico, lbl, act]) => `
            <button onclick="${act}" style="width:100%;padding:13px 14px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;font-size:12.5px;font-weight:600;text-align:left">
              <span style="display:flex;align-items:center;gap:10px"><span style="width:30px;height:30px;border-radius:9px;background:var(--mint-bg);color:var(--mint);display:grid;place-items:center;font-size:13px">${ico}</span>${lbl}</span>
              <span class="muted">›</span>
            </button>
          `).join("")}
        </div>
        <button class="btn btn-danger" style="width:100%;padding:13px;border-radius:14px" onclick="setMobileScreen('login');showToast('Вы вышли из аккаунта')">Выйти из аккаунта</button>
      </div>
    `;
  }

  // 15. SETTINGS
  return `
    <div style="display:flex;flex-direction:column;gap:14px">
      <div style="display:flex;align-items:center;gap:8px">
        <button class="btn btn-secondary btn-sm" onclick="setMobileScreen('profile')">←</button>
        <h2 style="font-size:20px">Настройки</h2>
      </div>
      <div style="padding:14px;border-radius:16px;background:var(--card);border:1px solid var(--border);display:grid;gap:14px">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <div><b style="font-size:13px">Светлая тема</b><div class="muted" style="font-size:11px">Адаптивная палитра</div></div>
          <button class="switch ${state.theme === 'light' ? 'on' : ''}" onclick="toggleTheme()"></button>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center">
          <div><b style="font-size:13px">Push-уведомления</b><div class="muted" style="font-size:11px">Переносы пар и события</div></div>
          <button class="switch ${state.toggles[0] ? 'on' : ''}" onclick="flipToggle(0)"></button>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center">
          <div><b style="font-size:13px">Offline Mode (Room)</b><div class="muted" style="font-size:11px">Кэш обновлён 2 мин назад</div></div>
          <button class="switch ${state.toggles[3] ? 'on' : ''}" onclick="flipToggle(3)"></button>
        </div>
      </div>
      <div style="padding:14px;border-radius:16px;background:var(--card);border:1px solid var(--border)">
        <b style="font-size:13px;display:block;margin-bottom:10px">Язык приложения</b>
        <div class="tabs" style="width:100%;display:grid;grid-template-columns:1fr 1fr 1fr">
          ${["RU", "KK", "EN"].map(l => `<button class="tab ${state.lang === l ? 'active' : ''}" onclick="setLang('${l}')">${l}</button>`).join("")}
        </div>
      </div>
    </div>
  `;
}
