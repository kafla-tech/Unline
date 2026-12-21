window.renderWebsite = function (state) {
  const D = window.UNILINE_DATA;
  const role = D.roles[state.role];

  // Strictly role-scoped navigation — zero irrelevant features for Teacher or Admin
  const navByRole = {
    student: [
      { group: "УЧЁБА", id: "dashboard", icon: "◫", label: "Dashboard" },
      { group: "УЧЁБА", id: "schedule", icon: "⌁", label: "Smart Schedule" },
      { group: "УЧЁБА", id: "courses", icon: "▤", label: "Мои курсы" },
      { group: "УЧЁБА", id: "assignments", icon: "✓", label: "Задания", badge: "3" },
      { group: "УЧЁБА", id: "grades", icon: "★", label: "Мои оценки" },
      { group: "УЧЁБА", id: "attendance", icon: "◷", label: "Посещаемость" },
      { group: "КАМПУС", id: "teachers", icon: "◈", label: "Преподаватели" },
      { group: "КАМПУС", id: "groups", icon: "♧", label: "Моя группа" },
      { group: "КАМПУС", id: "classrooms", icon: "⌖", label: "Аудитории" },
      { group: "АККАУНТ", id: "notifications", icon: "◉", label: "Уведомления", badge: String(state.notifications.filter(n => n.unread).length || "") },
      { group: "АККАУНТ", id: "profile", icon: "◐", label: "Профиль" },
      { group: "АККАУНТ", id: "settings", icon: "⚙", label: "Настройки" }
    ],
    teacher: [
      { group: "ПРЕПОДАВАНИЕ", id: "dashboard", icon: "◫", label: "Dashboard" },
      { group: "ПРЕПОДАВАНИЕ", id: "schedule", icon: "⌁", label: "Мои занятия" },
      { group: "ПРЕПОДАВАНИЕ", id: "grades", icon: "★", label: "Журнал оценок" },
      { group: "ПРЕПОДАВАНИЕ", id: "attendance", icon: "◷", label: "Отметка посещаемости" },
      { group: "ПРЕПОДАВАНИЕ", id: "assignments", icon: "✓", label: "Проверка работ", badge: "14" },
      { group: "МОИ ГРУППЫ", id: "groups", icon: "♧", label: "Назначенные группы" },
      { group: "МОИ ГРУППЫ", id: "students", icon: "◎", label: "Студенты групп" },
      { group: "МОИ ГРУППЫ", id: "classrooms", icon: "⌖", label: "Room Finder" },
      { group: "СИСТЕМА", id: "notifications", icon: "◉", label: "Уведомления", badge: String(state.notifications.filter(n => n.unread).length || "") },
      { group: "СИСТЕМА", id: "profile", icon: "◐", label: "Профиль и консультации" },
      { group: "СИСТЕМА", id: "settings", icon: "⚙", label: "Настройки" }
    ],
    admin: [
      { group: "УПРАВЛЕНИЕ", id: "dashboard", icon: "◫", label: "Dashboard" },
      { group: "УПРАВЛЕНИЕ", id: "schedule", icon: "⌁", label: "Редактор расписания" },
      { group: "УПРАВЛЕНИЕ", id: "students", icon: "◎", label: "Студенты" },
      { group: "УПРАВЛЕНИЕ", id: "teachers", icon: "◈", label: "Преподаватели" },
      { group: "УПРАВЛЕНИЕ", id: "groups", icon: "♧", label: "Группы и потоки" },
      { group: "УПРАВЛЕНИЕ", id: "classrooms", icon: "⌖", label: "Аудитории / Room Finder" },
      { group: "КОНТРОЛЬ", id: "grades", icon: "★", label: "Контроль успеваемости" },
      { group: "КОНТРОЛЬ", id: "attendance", icon: "◷", label: "Мониторинг посещаемости" },
      { group: "КОНТРОЛЬ", id: "analytics", icon: "◰", label: "Аналитика вуза" },
      { group: "СИСТЕМА", id: "notifications", icon: "◉", label: "Объявления и алерты", badge: String(state.notifications.filter(n => n.unread).length || "") },
      { group: "СИСТЕМА", id: "profile", icon: "◐", label: "Админ и Audit Log" },
      { group: "СИСТЕМА", id: "settings", icon: "⚙", label: "Настройки системы" }
    ]
  };

  const roleItems = navByRole[state.role] || navByRole.student;
  const grouped = {};
  roleItems.forEach(item => {
    if (!grouped[item.group]) grouped[item.group] = [];
    grouped[item.group].push(item);
  });

  const collapseIcon = state.sidebarCollapsed
    ? `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M9 3v18"/><path d="m14 9 3 3-3 3"/></svg>`
    : `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M9 3v18"/><path d="m16 15-3-3 3-3"/></svg>`;

  const sidebarHtml = `
    <aside class="web-sidebar">
      <div class="side-top-row" style="display:flex;align-items:center;justify-content:${state.sidebarCollapsed ? 'center' : 'space-between'};margin-bottom:8px;padding:0 4px">
        ${state.sidebarCollapsed ? '' : `<span class="eyebrow" style="font-size:9.5px">НЕДЕЛЯ 15 · B</span>`}
        <button class="sidebar-toggle-btn" title="${state.sidebarCollapsed ? 'Развернуть меню' : 'Свернуть меню'}" onclick="toggleSidebar()">${collapseIcon}</button>
      </div>
      ${Object.entries(grouped).map(([grp, items]) => `
        <div class="side-group-label">${grp}</div>
        ${items.map(it => `
          <button class="side-nav-item ${state.webPage === it.id ? 'active' : ''}" data-tooltip="${it.label}" onclick="setWebPage('${it.id}')">
            <span class="nav-ico">${it.icon}</span>
            <span>${it.label}</span>
            ${it.badge ? `<span class="nav-badge">${it.badge}</span>` : ''}
          </button>
        `).join('')}
      `).join('')}
      <div class="side-semester-card">
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;font-weight:700">
          <span>Осень 2026</span>
          <span style="color:var(--mint)">78%</span>
        </div>
        <div class="progress" style="margin:7px 0 6px;height:5px"><span style="width:78%"></span></div>
        <div class="muted" style="font-size:10.5px">До сессии 19 дней · Неделя B</div>
      </div>
      <div class="side-profile" onclick="setWebPage('profile')">
        <div class="avatar ${role.avatarClass}">${role.initials}</div>
        <div class="side-profile-meta" style="min-width:0">
          <div style="font-size:12.5px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${role.shortName}</div>
          <div class="muted" style="font-size:10.5px">${role.subtitle}</div>
        </div>
        <span class="side-profile-meta" style="margin-left:auto;color:var(--muted)">⌄</span>
      </div>
    </aside>
  `;

  const unreadCount = state.notifications.filter(n => n.unread).length;
  const pageTitleMap = {
    dashboard: state.role === "admin" ? "Панель администратора" : state.role === "teacher" ? "Кабинет преподавателя" : `Добрый день, ${role.firstName} 👋`,
    schedule: state.role === "admin" ? "Редактор расписания кампуса" : state.role === "teacher" ? "Мои учебные занятия" : "Smart Schedule — Линия метро",
    courses: "Мои курсы и дисциплины",
    assignments: state.role === "teacher" ? "Выданные задания и проверка работ" : "Задания и дедлайны",
    grades: state.role === "teacher" ? "Электронный журнал оценок" : state.role === "admin" ? "Контроль успеваемости университета" : "Мои оценки и GPA",
    attendance: state.role === "teacher" ? "Отметка посещаемости групп" : state.role === "admin" ? "Мониторинг посещаемости вуза" : "Моя посещаемость и QR",
    students: state.role === "teacher" ? "Студенты моих групп" : "Реестр студентов университета",
    teachers: "Преподаватели и кафедры",
    groups: state.role === "student" ? "Моя учебная группа" : state.role === "teacher" ? "Назначенные учебные группы" : "Учебные группы и потоки",
    classrooms: "Аудитории и Room Finder",
    notifications: state.role === "admin" ? "Объявления университета и алерты" : "Центр уведомлений",
    analytics: "Университетская аналитика",
    profile: state.role === "teacher" ? "Профиль преподавателя и консультации" : state.role === "admin" ? "Профиль администратора и Audit Log" : "Личный профиль и ID-карта",
    settings: "Настройки платформы"
  };

  const quickMenuHtml = state.role === "student"
    ? `
      <button class="dropdown-item" onclick="openQuickModal('qr')">⌁ Сканировать QR-отметку</button>
      <button class="dropdown-item" onclick="setWebPage('profile');closeDropdowns()">📝 Добавить личную заметку</button>
      <button class="dropdown-item" onclick="setWebPage('classrooms');closeDropdowns()">⌖ Найти аудиторию</button>
      <button class="dropdown-item" onclick="showToast('Расписание экспортировано в UniLine_Schedule.ics');closeDropdowns()">↓ Экспорт расписания (.ICS)</button>
    `
    : state.role === "teacher"
    ? `
      <button class="dropdown-item" onclick="openQuickModal('qr')">⌁ Сгенерировать QR для пары</button>
      <button class="dropdown-item" onclick="setWebPage('grades');closeDropdowns()">★ Выставить оценки группе</button>
      <button class="dropdown-item" onclick="openQuickModal('lesson')">＋ Выдать новое задание</button>
      <button class="dropdown-item" onclick="setWebPage('classrooms');closeDropdowns()">⌖ Найти свободную аудиторию</button>
    `
    : `
      <button class="dropdown-item" onclick="openQuickModal('student')">＋ Добавить студента / учётку</button>
      <button class="dropdown-item" onclick="openQuickModal('lesson')">＋ Добавить пару (проверка конфликтов)</button>
      <button class="dropdown-item" onclick="setWebPage('classrooms');closeDropdowns()">⌖ Room Finder (свободные ауд.)</button>
      <button class="dropdown-item" onclick="showToast('Резервная копия БД uniline_auth + uniline_academic создана');closeDropdowns()">↓ Backup баз данных</button>
    `;

  const headerHtml = `
    <div class="web-header">
      <div style="display:flex;align-items:center;gap:12px;flex:1;min-width:220px;flex-wrap:wrap">
        <div class="input-icon-wrap web-header-search">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
          <input class="input" style="padding-right:52px" value="${state.webSearch}" oninput="setWebSearch(this.value)" placeholder="Поиск по расписанию, группам..." />
          <button class="kbd-chip" title="Command Palette (Ctrl+K)" onclick="openCommandPalette()">⌘K</button>
        </div>
        <span class="micro-ticker-pill">
          <span class="live-pulse"></span>
          <span id="liveClockVal">${state.clockText || '18:05:12'}</span>
          <span style="opacity:0.4">|</span>
          <span style="color:var(--mint)">Неделя 15 (B)</span>
        </span>
      </div>
      <div class="web-header-actions">
        <button class="copy-chip" title="Скопировать ID" onclick="copyText('${role.studentId}', this)">${role.studentId} ⧉</button>
        <button class="icon-btn" title="Уведомления" onclick="setWebPage('notifications')">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>
          ${unreadCount ? `<span class="dot"></span>` : ''}
        </button>
        <div class="dropdown-wrap">
          <button class="btn btn-primary" onclick="toggleDropdown('quickActionsMenu')">＋ Быстрое действие ⌄</button>
          <div class="dropdown-menu" id="quickActionsMenu">
            ${quickMenuHtml}
          </div>
        </div>
      </div>
    </div>
  `;

  let pageHtml = "";
  switch (state.webPage) {
    case "dashboard": pageHtml = renderWebDashboard(state, D, role); break;
    case "schedule": pageHtml = renderWebSchedule(state, D); break;
    case "courses": pageHtml = renderWebCourses(state, D); break;
    case "assignments": pageHtml = renderWebAssignments(state, D); break;
    case "grades": pageHtml = renderWebGrades(state, D); break;
    case "attendance": pageHtml = renderWebAttendance(state, D); break;
    case "students": pageHtml = renderWebStudents(state, D); break;
    case "teachers": pageHtml = renderWebTeachers(state, D); break;
    case "groups": pageHtml = renderWebGroups(state, D); break;
    case "classrooms": pageHtml = renderWebClassrooms(state, D); break;
    case "notifications": pageHtml = renderWebNotifications(state, D); break;
    case "analytics": pageHtml = renderWebAnalytics(state, D); break;
    case "profile": pageHtml = renderWebProfile(state, D, role); break;
    case "settings": pageHtml = renderWebSettings(state, D); break;
    default: pageHtml = renderWebDashboard(state, D, role);
  }

  return `
    <div class="web-shell ${state.sidebarCollapsed ? 'collapsed' : ''}">
      ${sidebarHtml}
      <main class="web-main">
        ${headerHtml}
        <div style="display:flex;justify-content:space-between;align-items:end;flex-wrap:wrap;gap:12px">
          <div>
            <h2 style="font-size:24px;font-weight:800">${pageTitleMap[state.webPage] || "UniLine"}</h2>
            <p class="muted" style="margin:4px 0 0">${role.faculty} · ${role.group}</p>
          </div>
          <div style="display:flex;gap:8px;align-items:center">
            ${state.webPage === 'dashboard' && state.role === 'student' ? `<span class="badge badge-yellow">🔥 Стрик: 12 дней без пропусков</span>` : ''}
            ${state.webPage === 'dashboard' ? `<button class="btn btn-secondary btn-sm" onclick="setWebPage('schedule')">Открыть полную линию →</button>` : ''}
          </div>
        </div>
        ${pageHtml}
      </main>
    </div>
  `;
};

/* ---------- HELPER: METRO TIMELINE RENDERER ---------- */
function buildMetroHtml(lessons, compact = false) {
  if (!lessons.length) {
    return `
      <div style="text-align:center;padding:42px 16px">
        <div style="width:62px;height:62px;margin:0 auto 14px;border-radius:18px;background:var(--mint-bg);color:var(--mint);display:grid;place-items:center;font-size:28px">⌁</div>
        <h3 style="font-size:17px;font-weight:800">Поезда сегодня не ходят. Отдыхай!</h3>
        <p class="muted" style="margin:6px 0 0">На выбранный день занятий нет — идеальное время для отдыха или проектов.</p>
      </div>
    `;
  }
  const toMin = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
  let html = `<div class="metro-wrap"><div class="metro-rail"></div>`;
  lessons.forEach((l, idx) => {
    if (idx > 0 && lessons[idx - 1].day === l.day) {
      const gap = toMin(l.start) - toMin(lessons[idx - 1].end);
      if (gap > 0) {
        html += `
          <div class="metro-break">
            <div class="metro-break-dot"></div>
            <div class="metro-break-pill">☕ ${lessons[idx - 1].end} – ${l.start} · Перерыв ${gap} мин</div>
          </div>
        `;
      }
    }
    const statusClass = l.status === "past" ? "is-past" : l.status === "now" ? "is-now" : "";
    const statusBadge = l.status === "now"
      ? `<span class="badge badge-mint"><span class="live-pulse"></span> ВЫ ЗДЕСЬ · Осталось ${l.remaining || 24} мин</span>`
      : l.status === "past"
      ? `<span class="badge badge-neutral">✓ Завершено</span>`
      : `<span class="badge badge-blue">Скоро</span>`;

    html += `
      <div class="metro-item ${statusClass}" style="--station-color:${l.color}">
        <div class="metro-node-col"><div class="metro-dot"></div></div>
        <div class="metro-card" onclick="openLessonModal('${l.id}')">
          <div style="min-width:0">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
              <strong style="font-size:${compact ? '13.5px' : '14.5px'}">${l.subject}</strong>
              <span class="badge badge-neutral" style="font-size:10px">${l.type}</span>
              ${statusBadge}
            </div>
            <div class="muted" style="margin-top:5px;font-size:11.5px">
              ${l.teacher} · ${l.building}, ${l.room} · <b style="color:var(--text-soft)">${l.group}</b>
            </div>
            ${l.history && !compact ? `<div style="margin-top:6px;font-size:11px;color:var(--yellow)">⚡ ${l.history}</div>` : ''}
          </div>
          <div style="text-align:right;flex-shrink:0">
            <div style="font:800 13.5px Manrope,sans-serif">${l.start}</div>
            <div class="muted" style="font-size:11px">${l.end}</div>
          </div>
        </div>
      </div>
    `;
  });
  return html + `</div>`;
}

function buildCalendarHtml() {
  const daysHead = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map(d => `<div class="cal-head">${d}</div>`).join("");
  let cells = "";
  for (let i = 1; i <= 31; i++) {
    const cls = i === 16 ? "today" : [18, 23].includes(i) ? "exam" : [4, 9, 14, 21, 25].includes(i) ? "event" : "";
    const tip = i === 16 ? "Сегодня · 5 пар" : i === 18 ? "Дедлайн проекта" : i === 23 ? "Рубежный контроль" : "";
    cells += `<div class="cal-day ${cls}" title="${tip}" onclick="showToast('Декабрь ${i}: ${tip || 'Учебный день по расписанию'}')">${i}</div>`;
  }
  return `<div class="cal-grid">${daysHead}${cells}</div>`;
}

function buildSparkline(points, color) {
  return `
    <svg class="sparkline" viewBox="0 0 70 24" fill="none">
      <path d="${points}" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  `;
}

/* ---------- 1. DASHBOARD (ROLE-SPECIFIC + RICH SAAS MICRO-WIDGETS) ---------- */
function renderWebDashboard(state, D, role) {
  const todayLessons = D.schedule.filter(l => l.day === 3);
  const avatarStack = `
    <div class="avatar-stack" title="В аудитории сейчас">
      <span style="background:var(--mint)">МК</span>
      <span style="background:var(--blue)">АИ</span>
      <span style="background:var(--purple)">АО</span>
      <span style="background:var(--yellow)">+21</span>
    </div>
  `;

  if (state.role === "admin") {
    return `
      <!-- Live Campus Infrastructure Strip (Vercel / Linear inspired) -->
      <div class="live-strip">
        <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
          <span class="badge badge-mint"><span class="live-pulse"></span> КАМПУС ОНЛАЙН</span>
          <span class="muted" style="font-size:12px"><b style="color:var(--text)">uniline_auth</b> ● OK</span>
          <span class="muted" style="font-size:12px"><b style="color:var(--text)">uniline_academic</b> ● OK</span>
          <span class="muted" style="font-size:12px">Конфликтов расписания: <b style="color:var(--mint)">0</b></span>
          <span class="muted" style="font-size:12px">Backup: <b style="color:var(--text)">03:00 ✓</b></span>
        </div>
        <div style="display:flex;gap:8px">
          <button class="btn btn-secondary btn-sm" onclick="setWebPage('classrooms')">⌖ 18 своб. ауд.</button>
          <button class="btn btn-primary btn-sm" onclick="showToast('Проверка расписания завершена: 342 занятия, 0 конфликтов')">⚡ Проверить конфликты</button>
        </div>
      </div>

      <div class="stats-grid-6">
        <div class="stat-card" style="--glow:var(--mint)"><div class="stat-top-row"><span class="stat-label">Студенты</span><span class="stat-ico">◎</span></div><strong class="stat-value">1 248</strong><div class="stat-bottom-row"><span class="stat-trend">↑ +12%</span>${buildSparkline("M2 20 L18 16 L34 17 L50 9 L68 4", "var(--mint)")}</div></div>
        <div class="stat-card" style="--glow:var(--blue)"><div class="stat-top-row"><span class="stat-label">Преподаватели</span><span class="stat-ico">◈</span></div><strong class="stat-value">124</strong><div class="stat-bottom-row"><span class="stat-trend">↑ +2%</span>${buildSparkline("M2 18 L22 17 L44 14 L68 10", "var(--blue)")}</div></div>
        <div class="stat-card" style="--glow:var(--purple)"><div class="stat-top-row"><span class="stat-label">Группы</span><span class="stat-ico">♧</span></div><strong class="stat-value">86</strong><div class="stat-bottom-row"><span class="stat-trend">4 фак.</span>${buildSparkline("M2 16 L24 14 L46 12 L68 8", "var(--purple)")}</div></div>
        <div class="stat-card" style="--glow:var(--yellow)"><div class="stat-top-row"><span class="stat-label">Пар сегодня</span><span class="stat-ico">⌁</span></div><strong class="stat-value">342</strong><div class="stat-bottom-row"><span class="stat-trend">0 конфл.</span>${buildSparkline("M2 14 L18 8 L36 15 L52 6 L68 10", "var(--yellow)")}</div></div>
        <div class="stat-card" style="--glow:var(--mint)"><div class="stat-top-row"><span class="stat-label">Явка вуза</span><span class="stat-ico">◷</span></div><strong class="stat-value">94%</strong><div class="stat-bottom-row"><span class="stat-trend">↑ +1.4%</span>${buildSparkline("M2 19 L20 15 L38 12 L54 9 L68 5", "var(--mint)")}</div></div>
        <div class="stat-card" style="--glow:var(--blue)"><div class="stat-top-row"><span class="stat-label">Успеваемость</span><span class="stat-ico">★</span></div><strong class="stat-value">4.7</strong><div class="stat-bottom-row"><span class="stat-trend">↑ +0.1</span>${buildSparkline("M2 18 L24 15 L44 11 L68 6", "var(--blue)")}</div></div>
      </div>

      <div class="grid-3">
        <div class="card">
          <div class="card-head"><div><h3>Статистика университета</h3><span class="muted">Динамика за семестр</span></div><span class="badge badge-mint">Live</span></div>
          <svg viewBox="0 0 320 140" style="width:100%;height:160px;overflow:visible">
            <defs>
              <linearGradient id="areaMint" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="var(--mint)" stop-opacity="0.3"/><stop offset="100%" stop-color="var(--mint)" stop-opacity="0"/></linearGradient>
            </defs>
            <g stroke="var(--border)" stroke-dasharray="3 4" stroke-width="1"><line x1="0" y1="30" x2="320" y2="30"/><line x1="0" y1="70" x2="320" y2="70"/><line x1="0" y1="110" x2="320" y2="110"/></g>
            <path d="M0 95 C45 80, 70 86, 110 62 C150 38, 195 58, 240 32 C275 18, 295 20, 320 12 L320 130 L0 130 Z" fill="url(#areaMint)"/>
            <path d="M0 95 C45 80, 70 86, 110 62 C150 38, 195 58, 240 32 C275 18, 295 20, 320 12" fill="none" stroke="var(--mint)" stroke-width="3" stroke-linecap="round"/>
            <path d="M0 112 C45 96, 80 104, 125 82 C170 66, 215 74, 260 52 C290 42, 305 38, 320 32" fill="none" stroke="var(--purple)" stroke-width="3" stroke-linecap="round"/>
          </svg>
          <div style="display:flex;gap:14px;font-size:11.5px;margin-top:8px">
            <span style="color:var(--mint)">● Посещаемость</span>
            <span style="color:var(--purple)">● Успеваемость</span>
          </div>
        </div>

        <div class="card" style="display:flex;flex-direction:column;align-items:center;justify-content:space-between">
          <div class="card-head" style="width:100%"><h3>Распределение оценок</h3><span class="muted">Осень 2026</span></div>
          <div class="ring-chart" style="width:142px;height:142px;background:conic-gradient(var(--mint) 0 62%, var(--yellow) 62% 90%, var(--blue) 90% 100%)">
            <div class="ring-chart-val" style="font-size:28px">4.7<small>Средний</small></div>
          </div>
          <div style="display:flex;gap:12px;flex-wrap:wrap;justify-content:center;font-size:11.5px;margin-top:12px">
            <span style="color:var(--mint)">● Отлично 62%</span>
            <span style="color:var(--yellow)">● Хорошо 28%</span>
            <span style="color:var(--blue)">● Удовл. 10%</span>
          </div>
        </div>

        <div class="card">
          <div class="card-head"><div><h3>Загрузка аудиторий</h3><span class="muted">По часам дня (%)</span></div><button class="btn btn-secondary btn-sm" onclick="setWebPage('classrooms')">Room Finder</button></div>
          <div style="display:flex;align-items:flex-end;gap:10px;height:165px;padding-top:10px">
            ${[["8ч", 68, "var(--blue)"], ["10ч", 92, "var(--mint)"], ["12ч", 84, "var(--mint)"], ["14ч", 74, "var(--purple)"], ["16ч", 52, "var(--blue)"], ["18ч", 28, "var(--yellow)"]].map(([lbl, pct, col]) => `
              <div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:6px;height:100%;justify-content:flex-end">
                <span style="font-size:10px;font-weight:700;color:var(--muted)">${pct}%</span>
                <div style="width:100%;height:${pct}%;background:linear-gradient(180deg,${col},transparent);border-top:3px solid ${col};border-radius:8px 8px 4px 4px"></div>
                <span style="font-size:11px;color:var(--muted)">${lbl}</span>
              </div>
            `).join("")}
          </div>
        </div>
      </div>

      <div class="grid-2-1">
        <div class="card">
          <div class="card-head"><div><h3>Линия расписания кампуса (Live)</h3><span class="muted">Среда · 16 декабря · Поток ПОР-309</span></div><button class="btn btn-secondary btn-sm" onclick="setWebPage('schedule')">Редактор →</button></div>
          ${buildMetroHtml(todayLessons.slice(0, 4), true)}
        </div>
        <div class="card">
          <div class="card-head"><h3>Свободные аудитории сейчас</h3><span class="badge badge-mint">4 свободно</span></div>
          <div style="display:grid;gap:10px">
            ${D.classrooms.filter(c => c.free).map(c => `
              <div style="padding:12px;border-radius:13px;background:var(--secondary);border:1px solid var(--border);display:flex;justify-content:space-between;align-items:center">
                <div><strong>${c.code} · ${c.type}</strong><div class="muted" style="font-size:11px">${c.building} · ${c.cap} мест</div></div>
                <button class="btn btn-secondary btn-sm" onclick="showToast('Аудитория ${c.code} забронирована на 14:00')">Бронь</button>
              </div>
            `).join("")}
          </div>
        </div>
      </div>
    `;
  }

  if (state.role === "teacher") {
    return `
      <!-- Live Teaching Strip -->
      <div class="live-strip">
        <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap">
          <span class="badge badge-mint"><span class="live-pulse"></span> ИДЁТ ПАРА · <span id="lessonCountdown">${state.countdownText || '24:12'}</span></span>
          <div>
            <b style="font-size:13.5px">Базы данных PostgreSQL · Группа ПОР-309</b>
            <div class="muted" style="font-size:11.5px">Ауд. 305 · По QR отметились <b style="color:var(--mint)">22 / 26</b> студентов</div>
          </div>
          ${avatarStack}
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn btn-secondary btn-sm" onclick="openLessonModal('l2')">🎫 Проездной</button>
          <button class="btn btn-primary btn-sm" onclick="openQuickModal('qr')">⌁ Показать QR</button>
        </div>
      </div>

      <div class="stats-grid-4">
        <div class="stat-card" style="--glow:var(--mint)"><div class="stat-top-row"><span class="stat-label">Пары сегодня</span><span class="stat-ico">⌁</span></div><strong class="stat-value">03</strong><div class="stat-bottom-row"><span class="stat-trend">● Ауд. 305</span>${buildSparkline("M2 16 L22 10 L44 14 L68 6", "var(--mint)")}</div></div>
        <div class="stat-card" style="--glow:var(--coral)"><div class="stat-top-row"><span class="stat-label">На проверке</span><span class="stat-ico">✓</span></div><strong class="stat-value">14</strong><div class="stat-bottom-row"><span style="font-size:11px;font-weight:700;color:var(--coral)">● 4 новых</span>${buildSparkline("M2 10 L24 14 L46 9 L68 18", "var(--coral)")}</div></div>
        <div class="stat-card" style="--glow:var(--blue)"><div class="stat-top-row"><span class="stat-label">Явка моих групп</span><span class="stat-ico">◷</span></div><strong class="stat-value">91%</strong><div class="stat-bottom-row"><span class="stat-trend">↗ +3%</span>${buildSparkline("M2 20 L22 15 L44 11 L68 5", "var(--blue)")}</div></div>
        <div class="stat-card" style="--glow:var(--yellow)"><div class="stat-top-row"><span class="stat-label">Мои студенты</span><span class="stat-ico">♧</span></div><strong class="stat-value">118</strong><div class="stat-bottom-row"><span class="stat-trend">4 группы</span>${buildSparkline("M2 14 L24 14 L46 12 L68 10", "var(--yellow)")}</div></div>
      </div>
      <div class="grid-2-1">
        <div class="card">
          <div class="card-head"><div><h3>Мои пары сегодня</h3><span class="muted">Среда · 16 декабря</span></div><button class="btn btn-primary btn-sm" onclick="openQuickModal('qr')">⌁ Создать QR пары</button></div>
          ${buildMetroHtml(todayLessons.slice(0, 4), true)}
        </div>
        <div class="card">
          <div class="card-head"><div><h3>Работы на проверку</h3><span class="muted">Очередь сдачи</span></div><button class="btn btn-secondary btn-sm" onclick="setWebPage('assignments')">Все →</button></div>
          <div style="display:grid;gap:10px;min-width:0">
            ${D.assignments.slice(0, 4).map(a => `
              <div style="padding:12px;border-radius:13px;background:var(--secondary);border:1px solid var(--border);display:flex;align-items:center;gap:10px;min-width:0;overflow:hidden">
                <div style="width:36px;height:36px;border-radius:10px;background:var(--purple-bg);color:var(--purple);display:grid;place-items:center;font-weight:800;flex-shrink:0">${a.icon}</div>
                <div style="min-width:0;flex:1;overflow:hidden"><div style="font-size:12.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${a.title}</div><div class="muted" style="font-size:11px">${a.group} · Сдали ${a.submissions}</div></div>
                <button class="btn btn-secondary btn-sm" style="flex-shrink:0" onclick="openSubmitModal('${a.id}')">Оценить</button>
              </div>
            `).join("")}
          </div>
        </div>
      </div>
    `;
  }

  // STUDENT DASHBOARD — ENRICHED WITH LIVE STATION STRIP, SPARKLINES & BENTO MATERIALS
  return `
    <!-- Live Station Focus Strip -->
    <div class="live-strip">
      <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;flex:1;min-width:240px">
        <span class="badge badge-mint"><span class="live-pulse"></span> ВЫ ЗДЕСЬ · <span id="lessonCountdown">${state.countdownText || '24:12'}</span></span>
        <div style="min-width:180px;flex:1">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px">
            <b style="font-size:13.5px">Базы данных PostgreSQL · Ауд. 305</b>
            <span class="muted" style="font-size:11px">68% пары</span>
          </div>
          <div class="progress" style="height:5px;margin-top:6px"><span style="width:68%"></span></div>
        </div>
        ${avatarStack}
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn btn-secondary btn-sm" onclick="openLessonModal('l2')">🎫 Проездной</button>
        <button class="btn btn-primary btn-sm" onclick="openQuickModal('qr')">⌁ QR-чек-ин</button>
      </div>
    </div>

    <div class="stats-grid-4">
      <div class="stat-card" style="--glow:var(--mint)"><div class="stat-top-row"><span class="stat-label">Занятий сегодня</span><span class="stat-ico">⌁</span></div><strong class="stat-value">05</strong><div class="stat-bottom-row"><span class="stat-trend">● Ауд. 305</span>${buildSparkline("M2 18 L18 12 L34 15 L52 7 L68 9", "var(--mint)")}</div></div>
      <div class="stat-card" style="--glow:var(--blue)"><div class="stat-top-row"><span class="stat-label">Средний балл</span><span class="stat-ico">★</span></div><strong class="stat-value">${role.gpa}</strong><div class="stat-bottom-row"><span class="stat-trend">↗ +2.4</span>${buildSparkline("M2 20 L18 17 L36 14 L52 9 L68 4", "var(--blue)")}</div></div>
      <div class="stat-card" style="--glow:var(--purple)"><div class="stat-top-row"><span class="stat-label">Посещаемость</span><span class="stat-ico">◷</span></div><strong class="stat-value">${role.attendance}%</strong><div class="stat-bottom-row"><span class="stat-trend">🔥 12 дн.</span>${buildSparkline("M2 15 L20 13 L38 14 L54 8 L68 6", "var(--purple)")}</div></div>
      <div class="stat-card" style="--glow:var(--coral)"><div class="stat-top-row"><span class="stat-label">Активные задания</span><span class="stat-ico">✓</span></div><strong class="stat-value">03</strong><div class="stat-bottom-row"><span style="font-size:11px;font-weight:700;color:var(--coral)">1 сегодня</span>${buildSparkline("M2 8 L22 12 L44 10 L68 18", "var(--coral)")}</div></div>
    </div>

    <div class="grid-2-1">
      <section class="card">
        <div class="card-head">
          <div><h3>Твоя линия сегодня</h3><span class="muted">Среда · 16 декабря · ${role.group}</span></div>
          <button class="btn btn-secondary btn-sm" onclick="setWebPage('schedule')">Вся неделя →</button>
        </div>
        ${buildMetroHtml(todayLessons, true)}
      </section>

      <section class="card" style="display:flex;flex-direction:column;justify-content:space-between">
        <div>
          <div class="card-head">
            <div><h3>Нужно сделать</h3><span class="muted">Ближайшие дедлайны</span></div>
            <button class="btn btn-ghost btn-sm" onclick="setWebPage('assignments')">Канбан →</button>
          </div>
          <div style="display:grid;gap:10px;min-width:0">
            ${D.assignments.slice(0, 4).map(a => `
              <div style="display:flex;gap:11px;align-items:center;padding:12px;border-radius:14px;background:var(--secondary);border:1px solid var(--border);cursor:pointer;min-width:0;overflow:hidden" onclick="openSubmitModal('${a.id}')">
                <div style="width:36px;height:36px;border-radius:11px;background:var(--purple-bg);color:${a.color};display:grid;place-items:center;font-weight:800;flex-shrink:0">${a.icon}</div>
                <div style="min-width:0;flex:1;overflow:hidden">
                  <div style="font-size:12.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${a.title}</div>
                  <div class="muted" style="font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${a.subject}</div>
                </div>
                <span class="badge ${a.status === 'urgent' ? 'badge-coral' : 'badge-yellow'}" style="flex-shrink:0">${a.due.split(',')[0]}</span>
              </div>
            `).join("")}
          </div>
        </div>
        <div style="margin-top:18px;padding-top:14px;border-top:1px solid var(--border)">
          <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:8px">
            <span class="muted">Выполнено за семестр</span><strong>18 / 24 (75%)</strong>
          </div>
          <div class="progress"><span style="width:75%"></span></div>
        </div>
      </section>
    </div>

    <div class="grid-3">
      <section class="card">
        <div class="card-head"><h3>Посещаемость</h3><span class="badge badge-mint">Осень 2026</span></div>
        <div style="display:flex;align-items:center;gap:18px">
          <div class="ring-chart" style="width:94px;height:94px;background:conic-gradient(var(--mint) 0 92%, var(--border) 92%)">
            <div class="ring-chart-val" style="font-size:20px">92%<small>Явка</small></div>
          </div>
          <div style="display:grid;gap:6px;font-size:12px;flex:1">
            <div style="display:flex;justify-content:space-between"><span class="muted">● Был</span><strong style="color:var(--mint)">46</strong></div>
            <div style="display:flex;justify-content:space-between"><span class="muted">● Опоздал</span><strong style="color:var(--yellow)">3</strong></div>
            <div style="display:flex;justify-content:space-between"><span class="muted">● Пропуск</span><strong style="color:var(--coral)">1</strong></div>
          </div>
        </div>
      </section>

      <section class="card">
        <div class="card-head"><h3>Закреплённые материалы</h3><span class="muted">PDF · Слайды</span></div>
        <div style="display:grid;gap:8px">
          ${[
            ["PDF", "Лекция 11: Индексы PostgreSQL", "2.4 МБ", "var(--mint)"],
            ["ZIP", "Шаблон Compose + Room DB", "1.1 МБ", "var(--purple)"],
            ["DOC", "Методичка: Модель угроз STRIDE", "840 КБ", "var(--coral)"]
          ].map(([ext, title, sz, col]) => `
            <div onclick="showToast('Скачивание: ${title}')" style="display:flex;align-items:center;gap:10px;padding:9px 11px;border-radius:11px;background:var(--secondary);border:1px solid var(--border);cursor:pointer;min-width:0">
              <span style="padding:3px 6px;border-radius:6px;font-size:9.5px;font-weight:800;background:var(--card);color:${col};border:1px solid var(--border)">${ext}</span>
              <div style="min-width:0;flex:1;overflow:hidden"><div style="font-size:12px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${title}</div><div class="muted" style="font-size:10px">${sz}</div></div>
              <span class="muted">↓</span>
            </div>
          `).join("")}
        </div>
      </section>

      <section class="card">
        <div class="card-head"><h3>Декабрь 2026</h3><span class="muted">● Сегодня</span></div>
        ${buildCalendarHtml()}
      </section>
    </div>
  `;
}

/* ---------- 2. SMART SCHEDULE ---------- */
function renderWebSchedule(state, D) {
  const q = state.webSearch.trim().toLowerCase();
  const filtered = D.schedule.filter(l => {
    const matchDay = state.schedDay === 0 || l.day === state.schedDay;
    const matchType = state.schedType === "ALL" || l.type === state.schedType;
    const matchQ = !q || l.subject.toLowerCase().includes(q) || l.teacher.toLowerCase().includes(q) || l.room.toLowerCase().includes(q);
    return matchDay && matchType && matchQ;
  });

  return `
    <div class="card" style="padding:16px">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:14px">
        <div class="tabs">
          <button class="tab ${state.schedMode === 'line' ? 'active' : ''}" onclick="setSchedMode('line')">⌁ Линия метро</button>
          <button class="tab ${state.schedMode === 'table' ? 'active' : ''}" onclick="setSchedMode('table')">▤ Таблица</button>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <select class="select" style="width:auto" onchange="setSchedType(this.value)">
            ${["ALL", "Лекция", "Практика", "Лабораторная", "Семинар"].map(tp => `<option value="${tp}" ${state.schedType === tp ? 'selected' : ''}>${tp === 'ALL' ? 'Все типы занятий' : tp}</option>`).join("")}
          </select>
          <button class="btn btn-secondary btn-sm" onclick="showToast('Экспорт PDF готов: UniLine_Week.pdf')">↓ PDF</button>
          ${state.role !== 'student' ? `<button class="btn btn-primary btn-sm" onclick="openQuickModal('lesson')">＋ Добавить пару</button>` : ''}
        </div>
      </div>

      <div class="day-strip">
        ${D.days.map(d => {
          const cnt = D.schedule.filter(l => l.day === d.id).length;
          return `
            <button class="day-pill ${state.schedDay === d.id ? 'active' : ''}" onclick="setSchedDay(${d.id})">
              <strong>${d.short} ${d.num}</strong>
              <span>${cnt ? cnt + ' пар' : 'Отдых'}</span>
            </button>
          `;
        }).join("")}
        <button class="day-pill ${state.schedDay === 0 ? 'active' : ''}" onclick="setSchedDay(0)">
          <strong>Неделя</strong>
          <span>${D.schedule.length} пар</span>
        </button>
      </div>
    </div>

    ${state.schedMode === 'line' ? `
      <div class="card">
        <div class="card-head">
          <div>
            <h3>${state.schedDay === 0 ? 'Вся учебная неделя' : D.days.find(d => d.id === state.schedDay)?.full}</h3>
            <span class="muted">Нажмите на любую станцию, чтобы открыть билет занятия</span>
          </div>
          <span class="badge badge-mint"><span class="live-pulse"></span> ВЫ ЗДЕСЬ: Базы данных (09:30–10:50)</span>
        </div>
        ${buildMetroHtml(filtered, false)}
      </div>
    ` : `
      <div class="table-wrap">
        <table class="uni-table">
          <thead><tr><th>День</th><th>Время</th><th>Дисциплина</th><th>Тип</th><th>Преподаватель</th><th>Аудитория</th><th>Статус</th></tr></thead>
          <tbody>
            ${filtered.map(l => `
              <tr style="cursor:pointer" onclick="openLessonModal('${l.id}')">
                <td><b>${D.days.find(d => d.id === l.day)?.short}</b></td>
                <td style="font-weight:800;color:var(--mint)">${l.start} – ${l.end}</td>
                <td><span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${l.color};margin-right:8px"></span><b>${l.subject}</b></td>
                <td><span class="badge badge-neutral">${l.type}</span></td>
                <td class="muted">${l.teacher}</td>
                <td>${l.building}, ${l.room}</td>
                <td>${l.status === 'now' ? '<span class="badge badge-mint">Идёт сейчас</span>' : l.status === 'past' ? '<span class="badge badge-neutral">Завершено</span>' : '<span class="badge badge-blue">Запланировано</span>'}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    `}
  `;
}

/* ---------- 3. COURSES ---------- */
function renderWebCourses(state, D) {
  return `
    <div class="grid-3">
      ${D.courses.map(c => `
        <div class="card" style="display:flex;flex-direction:column;gap:12px;border-top:3px solid ${c.color}">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <span class="badge badge-neutral">${c.code} · ${c.credits} ECTS</span>
            <span class="badge badge-mint">${c.grade}</span>
          </div>
          <div>
            <h3 style="font-size:16px">${c.name}</h3>
            <div class="muted" style="margin-top:4px">${c.teacher}</div>
          </div>
          <div>
            <div style="display:flex;justify-content:space-between;font-size:11.5px;margin-bottom:6px">
              <span class="muted">${c.modules}</span><b>${c.progress}%</b>
            </div>
            <div class="progress"><span style="width:${c.progress}%;background:${c.color}"></span></div>
          </div>
          <div style="padding:10px 12px;border-radius:11px;background:var(--secondary);font-size:11.5px">
            <span class="muted">Следующая тема:</span> <b style="display:block;margin-top:2px">${c.next}</b>
          </div>
          <button class="btn btn-secondary btn-sm" onclick="showToast('Открыт силлабус и материалы курса: ${c.name}')">Материалы курса →</button>
        </div>
      `).join("")}
    </div>
  `;
}

/* ---------- 4. ASSIGNMENTS (CARDS + LINEAR-STYLE KANBAN BOARD) ---------- */
function renderWebAssignments(state, D) {
  const filter = state.assignTab || "all";
  const view = state.assignView || "kanban";
  const list = D.assignments.filter(a => filter === "all" ? true : filter === "active" ? a.status !== "checked" : a.status === "checked");

  const cardItem = (a) => `
    <div class="card" style="padding:15px;display:flex;flex-direction:column;gap:10px">
      <div style="display:flex;justify-content:space-between;align-items:start;gap:8px">
        <span style="font-size:11px;font-weight:700;color:${a.color}">${a.subject}</span>
        <span class="badge ${a.status === 'urgent' ? 'badge-coral' : a.status === 'checked' ? 'badge-mint' : a.status === 'review' ? 'badge-purple' : 'badge-blue'}" style="font-size:10px">${a.statusLabel}</span>
      </div>
      <h3 style="font-size:14px">${a.title}</h3>
      <div style="display:flex;justify-content:space-between;font-size:11.5px;color:var(--muted)">
        <span>До: <b style="color:var(--text)">${a.due}</b></span>
        <span>${a.score !== null ? `<b style="color:var(--mint)">${a.score}/${a.maxScore}</b>` : `${a.maxScore} б.`}</span>
      </div>
      <button class="btn ${a.status === 'checked' ? 'btn-secondary' : 'btn-primary'} btn-sm" style="width:100%" onclick="openSubmitModal('${a.id}')">
        ${state.role === 'student' ? (a.status === 'checked' ? 'Посмотреть отзыв' : 'Сдать работу') : `Проверить (${a.submissions})`}
      </button>
    </div>
  `;

  return `
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px">
      <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">
        <div class="tabs">
          <button class="tab ${view === 'kanban' ? 'active' : ''}" onclick="setAssignView('kanban')">◫ Канбан</button>
          <button class="tab ${view === 'grid' ? 'active' : ''}" onclick="setAssignView('grid')">▤ Сетка</button>
        </div>
        ${view === 'grid' ? `
          <div class="tabs">
            <button class="tab ${filter === 'all' ? 'active' : ''}" onclick="setAssignTab('all')">Все (${D.assignments.length})</button>
            <button class="tab ${filter === 'active' ? 'active' : ''}" onclick="setAssignTab('active')">Активные (4)</button>
            <button class="tab ${filter === 'checked' ? 'active' : ''}" onclick="setAssignTab('checked')">Завершённые (2)</button>
          </div>
        ` : ''}
      </div>
      ${state.role !== 'student' ? `<button class="btn btn-primary btn-sm" onclick="openQuickModal('lesson')">＋ Новое задание</button>` : ''}
    </div>

    ${view === 'kanban' ? `
      <div class="kanban-grid">
        <div class="kanban-col">
          <div class="kanban-head"><span style="color:var(--coral)">● В работе / Новые</span><span class="badge badge-coral">3</span></div>
          ${D.assignments.filter(a => a.status === 'urgent' || a.status === 'progress').map(cardItem).join("")}
        </div>
        <div class="kanban-col">
          <div class="kanban-head"><span style="color:var(--purple)">● На проверке</span><span class="badge badge-purple">1</span></div>
          ${D.assignments.filter(a => a.status === 'review').map(cardItem).join("")}
        </div>
        <div class="kanban-col">
          <div class="kanban-head"><span style="color:var(--mint)">● Проверено</span><span class="badge badge-mint">2</span></div>
          ${D.assignments.filter(a => a.status === 'checked').map(cardItem).join("")}
        </div>
      </div>
    ` : `
      <div class="grid-2">${list.map(cardItem).join("")}</div>
    `}
  `;
}

/* ---------- 5. GRADES (ROLE-SPECIFIC: STUDENT GPA / TEACHER JOURNAL / ADMIN MONITORING) ---------- */
function renderWebGrades(state, D) {
  // TEACHER: Electronic Gradebook with GROUP TABS × STUDENTS × DATES
  if (state.role === "teacher") {
    const groupNames = Object.keys(D.groupRosters);
    const activeGrp = state.teacherGroup || groupNames[0];
    const roster = D.groupRosters[activeGrp] || [];
    const dates = state.journalDates || ["02 дек", "05 дек", "09 дек", "12 дек", "16 дек"];
    const activeSubject = state.teacherSubject || "Базы данных PostgreSQL";

    const getCellScore = (stId, dateLbl) => state.gradeJournal?.[`${activeGrp}|${activeSubject}|${stId}|${dateLbl}`];
    const cellCls = (val) => {
      if (val == null) return "";
      if (val >= 90) return "filled-high";
      if (val >= 75) return "filled-mid";
      if (val >= 60) return "filled-warn";
      return "filled-low";
    };

    return `
      <div class="card" style="padding:16px;display:flex;flex-direction:column;gap:14px">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px">
          <div>
            <span class="badge badge-mint">Электронный журнал · по группам и датам</span>
            <h3 style="margin-top:6px;font-size:16px">Кликните по студенту или дате, чтобы выставить оценку</h3>
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
            <select class="select" style="width:auto" onchange="setTeacherSubject(this.value)">
              ${["Базы данных PostgreSQL", "Архитектура ПО", "Разработка ПО (Kotlin)"].map(sb => `<option value="${sb}" ${activeSubject === sb ? 'selected' : ''}>${sb}</option>`).join("")}
            </select>
            <button class="btn btn-secondary btn-sm" onclick="addJournalDate()">＋ Дата</button>
            <button class="btn btn-primary btn-sm" onclick="showToast('Журнал группы ${activeGrp} синхронизирован со студентами')">✓ Сохранить</button>
          </div>
        </div>

        <!-- GROUP TABS -->
        <div class="group-tabs-row">
          ${groupNames.map(g => `
            <button class="group-tab-btn ${activeGrp === g ? 'active' : ''}" onclick="setTeacherGroup('${g}')">
              <span>${g}</span>
              <span class="cnt">${D.groupRosters[g].length} студ.</span>
            </button>
          `).join("")}
        </div>
      </div>

      <div class="table-wrap">
        <table class="uni-table">
          <thead>
            <tr>
              <th style="min-width:210px">Студент (${activeGrp})</th>
              ${dates.map(d => `<th style="text-align:center;min-width:74px">${d}</th>`).join("")}
              <th style="text-align:center;min-width:90px">Средний</th>
            </tr>
          </thead>
          <tbody>
            ${roster.map(st => {
              const vals = dates.map(d => getCellScore(st.id, d)).filter(v => v != null);
              const avg = vals.length ? (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1) : "—";
              const latestDate = dates[dates.length - 1];
              return `
                <tr>
                  <td>
                    <button style="text-align:left;width:100%" onclick="openGradeCellModal('${activeGrp}','${st.id}','${st.name}','${latestDate}')">
                      <b style="color:var(--text)">${st.name}</b>
                      <div class="muted" style="font-family:monospace;font-size:10.5px">${st.card} · Явка ${st.att}</div>
                    </button>
                  </td>
                  ${dates.map(d => {
                    const val = getCellScore(st.id, d);
                    return `
                      <td style="text-align:center">
                        <button class="grade-cell-btn ${cellCls(val)}" onclick="openGradeCellModal('${activeGrp}','${st.id}','${st.name}','${d}')">
                          ${val != null ? val : '+'}
                        </button>
                      </td>
                    `;
                  }).join("")}
                  <td style="text-align:center">
                    <span class="badge badge-mint" style="font-size:12px">${avg}${avg !== '—' ? '%' : ''}</span>
                  </td>
                </tr>
              `;
            }).join("")}
          </tbody>
        </table>
      </div>
    `;
  }

  // ADMIN: University-wide academic performance control (NO personal GPA!)
  if (state.role === "admin") {
    return `
      <div class="stats-grid-4">
        <div class="stat-card" style="--glow:var(--mint)"><span class="stat-label">Средний балл по вузу</span><strong class="stat-value">4.7</strong><span class="stat-trend">↑ +0.1 к прошлому сем.</span></div>
        <div class="stat-card" style="--glow:var(--blue)"><span class="stat-label">Отличники (A / A-)</span><strong class="stat-value">62%</strong><span class="stat-trend">774 студента</span></div>
        <div class="stat-card" style="--glow:var(--yellow)"><span class="stat-label">Хорошисты (B)</span><strong class="stat-value">28%</strong><span class="stat-trend">349 студентов</span></div>
        <div class="stat-card" style="--glow:var(--coral)"><span class="stat-label">Зона риска (&lt;60%)</span><strong class="stat-value">3.2%</strong><span style="font-size:11px;font-weight:700;color:var(--coral)">40 студентов</span></div>
      </div>

      <div class="card">
        <div class="card-head">
          <div><h3>Контроль успеваемости по группам</h3><span class="muted">Аудит выставленных оценок и экспорт ведомостей</span></div>
          <button class="btn btn-primary btn-sm" onclick="showToast('Экспортирована сводная ведомость UniLine_Grades_2026.xlsx')">↓ Экспорт отчёта</button>
        </div>
        <div class="table-wrap">
          <table class="uni-table">
            <thead><tr><th>Группа</th><th>Специальность</th><th>Куратор</th><th>Студентов</th><th>Средний балл</th><th>Посещаемость</th></tr></thead>
            <tbody>
              ${D.groups.map(g => `
                <tr>
                  <td><b style="color:${g.accent}">${g.name}</b></td>
                  <td>${g.specialty}</td>
                  <td class="muted">${g.curator}</td>
                  <td>${g.students}</td>
                  <td><span class="badge badge-mint">${g.avgGpa}%</span></td>
                  <td>${g.att}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  // STUDENT: Personal GPA, trend chart & grades table
  const scale = state.gradeScale || "100";
  return `
    <div class="grid-2-1">
      <div class="card">
        <div class="card-head">
          <div><h3>Динамика моей успеваемости</h3><span class="muted">Сентябрь — Декабрь 2026</span></div>
          <div class="tabs">
            <button class="tab ${scale === '100' ? 'active' : ''}" onclick="setGradeScale('100')">100 б.</button>
            <button class="tab ${scale === '5' ? 'active' : ''}" onclick="setGradeScale('5')">5.0</button>
            <button class="tab ${scale === 'abc' ? 'active' : ''}" onclick="setGradeScale('abc')">A–F</button>
          </div>
        </div>
        <svg viewBox="0 0 420 150" style="width:100%;height:175px">
          <g stroke="var(--border)" stroke-dasharray="3 4"><line x1="0" y1="30" x2="420" y2="30"/><line x1="0" y1="80" x2="420" y2="80"/><line x1="0" y1="130" x2="420" y2="130"/></g>
          <path d="M10 105 L90 92 L175 96 L255 64 L335 48 L410 26" fill="none" stroke="var(--mint)" stroke-width="3.5" stroke-linecap="round"/>
          ${[[10,105,"81"],[90,92,"84"],[175,96,"83"],[255,64,"89"],[335,48,"92"],[410,26,"96"]].map(([x,y,v]) => `
            <circle cx="${x}" cy="${y}" r="5.5" fill="var(--bg)" stroke="var(--mint)" stroke-width="3"/>
            <text x="${x}" y="${y-12}" fill="var(--muted)" font-size="11" text-anchor="middle" font-weight="700">${v}</text>
          `).join("")}
        </svg>
      </div>
      <div class="card" style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px">
        <div class="ring-chart" style="width:146px;height:146px;background:conic-gradient(var(--mint) 0 64%, var(--blue) 64% 90%, var(--yellow) 90% 100%)">
          <div class="ring-chart-val" style="font-size:28px">${scale === '5' ? '4.8' : scale === 'abc' ? 'A-' : '89.7'}<small>Мой средний</small></div>
        </div>
        <div style="display:flex;gap:14px;font-size:12px">
          <span style="color:var(--mint)">● Отлично 64%</span>
          <span style="color:var(--blue)">● Хорошо 26%</span>
          <span style="color:var(--yellow)">● Удовл. 10%</span>
        </div>
      </div>
    </div>

    <div class="table-wrap">
      <table class="uni-table">
        <thead><tr><th>Предмет</th><th>Преподаватель</th><th>Тип</th><th>Оценка</th><th>Дата</th><th>Комментарий</th></tr></thead>
        <tbody>
          ${D.grades.map(g => `
            <tr>
              <td><span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${g.color};margin-right:8px"></span><b>${g.subject}</b></td>
              <td class="muted">${g.teacher}</td>
              <td><span class="badge badge-neutral">${g.type}</span></td>
              <td><span class="badge badge-mint" style="font-size:12.5px">${scale === '5' ? g.gpa5 : scale === 'abc' ? g.letter : g.score + ' / 100'}</span></td>
              <td class="muted">${g.date}</td>
              <td class="muted">${g.comment}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;
}

/* ---------- 6. ATTENDANCE (ROLE-SPECIFIC: MARK ROLL / CAMPUS STATS / PERSONAL) ---------- */
function renderWebAttendance(state, D) {
  if (state.role === "teacher") {
    return `
      <div class="card" style="padding:16px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px">
        <div>
          <h3 style="font-size:16px">Отметка посещаемости · Базы данных PostgreSQL</h3>
          <span class="muted">Среда, 16 декабря · 09:30–10:50 · Группа ПОР-309 · Ауд. 305</span>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn btn-primary btn-sm" onclick="openQuickModal('qr')">⌁ Сгенерировать QR-код (10 мин)</button>
          <button class="btn btn-secondary btn-sm" onclick="showToast('Ведомость посещаемости сохранена')">✓ Сохранить отметки</button>
        </div>
      </div>

      <div class="table-wrap">
        <table class="uni-table">
          <thead><tr><th>Студент</th><th>Студбилет</th><th>Статус присутствия</th><th>Способ</th></tr></thead>
          <tbody>
            ${D.students.slice(0, 6).map((st, i) => {
              const cur = state.teacherAttendance[i] || "PRESENT";
              return `
                <tr>
                  <td><b>${st.name}</b></td>
                  <td class="muted" style="font-family:monospace">${st.card}</td>
                  <td>
                    <div style="display:flex;gap:6px">
                      ${[["PRESENT","Присут.","badge-mint"],["LATE","Опоздал","badge-yellow"],["ABSENT","Пропуск","badge-coral"]].map(([k, lbl, cls]) => `
                        <button onclick="setStudentAttendance(${i},'${k}')" class="btn btn-sm ${cur === k ? 'btn-primary' : 'btn-secondary'}" style="padding:5px 10px;font-size:11px">${lbl}</button>
                      `).join("")}
                    </div>
                  </td>
                  <td class="muted">${i < 2 ? "QR-скан ✓" : "Вручную"}</td>
                </tr>
              `;
            }).join("")}
          </tbody>
        </table>
      </div>
    `;
  }

  if (state.role === "admin") {
    return `
      <div class="stats-grid-4">
        <div class="stat-card" style="--glow:var(--mint)"><span class="stat-label">Посещаемость вуза</span><strong class="stat-value">94%</strong><span class="stat-trend">↑ +1.4% за неделю</span></div>
        <div class="stat-card" style="--glow:var(--blue)"><span class="stat-label">QR-отметок сегодня</span><strong class="stat-value">1 084</strong><span class="stat-trend">86% от явки</span></div>
        <div class="stat-card" style="--glow:var(--yellow)"><span class="stat-label">Опоздания сегодня</span><strong class="stat-value">42</strong><span class="muted">3.4%</span></div>
        <div class="stat-card" style="--glow:var(--coral)"><span class="stat-label">Пропуски без причины</span><strong class="stat-value">31</strong><span style="font-size:11px;font-weight:700;color:var(--coral)">Требуют внимания</span></div>
      </div>
      <div class="card">
        <div class="card-head"><h3>Посещаемость по группам университета</h3><button class="btn btn-secondary btn-sm" onclick="showToast('Отчёт по посещаемости выгружен в CSV')">↓ Экспорт CSV</button></div>
        <div style="display:grid;gap:14px">
          ${D.groups.map(g => `
            <div>
              <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:6px">
                <b>${g.name} · ${g.specialty}</b>
                <b style="color:${g.accent}">${g.att}</b>
              </div>
              <div class="progress"><span style="width:${g.att};background:${g.accent}"></span></div>
            </div>
          `).join("")}
        </div>
      </div>
    `;
  }

  return `
    <div class="grid-2">
      <div class="card" style="display:flex;align-items:center;gap:24px;flex-wrap:wrap">
        <div class="ring-chart" style="width:136px;height:136px;background:conic-gradient(var(--mint) 0 88%, var(--yellow) 88% 94%, var(--coral) 94% 100%)">
          <div class="ring-chart-val" style="font-size:26px">92%<small>Семестр</small></div>
        </div>
        <div style="flex:1;display:grid;gap:8px">
          <h3 style="font-size:16px">Моя посещаемость и QR-чек-ин</h3>
          <div class="muted">Присутствовал: <b style="color:var(--mint)">46</b> · Опоздал: <b style="color:var(--yellow)">3</b> · Пропуски: <b style="color:var(--coral)">1</b></div>
          <button class="btn btn-primary btn-sm" style="width:fit-content;margin-top:4px" onclick="openQuickModal('qr')">⌁ Отметиться по QR-коду</button>
        </div>
      </div>

      <div class="card">
        <div class="card-head"><h3>Карта посещений (последние 6 недель)</h3><span class="muted">Пн — Сб</span></div>
        <div style="display:grid;grid-template-columns:repeat(12,1fr);gap:6px">
          ${Array.from({ length: 36 }, (_, i) => {
            const bg = i === 14 ? "var(--coral)" : [7, 22, 31].includes(i) ? "var(--yellow)" : "var(--mint)";
            const op = i % 6 === 5 ? 0.35 : 0.85;
            return `<div title="Занятие #${i+1}" style="height:22px;border-radius:6px;background:${bg};opacity:${op}"></div>`;
          }).join("")}
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-head"><h3>Посещаемость по предметам</h3><span class="muted">Фактические отметки</span></div>
      <div style="display:grid;gap:14px">
        ${D.attendanceBySubject.map(s => `
          <div>
            <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:6px">
              <b>${s.subject}</b>
              <span><b style="color:${s.color}">${s.rate}%</b> <span class="muted">(✓${s.present} · ⏱${s.late} · ✕${s.absent})</span></span>
            </div>
            <div class="progress"><span style="width:${s.rate}%;background:${s.color}"></span></div>
          </div>
        `).join("")}
      </div>
    </div>
  `;
}

/* ---------- 7. STUDENTS ---------- */
function renderWebStudents(state, D) {
  const q = state.webSearch.trim().toLowerCase();
  const rows = D.students.filter(s => !q || s.name.toLowerCase().includes(q) || s.group.toLowerCase().includes(q) || s.card.toLowerCase().includes(q));
  return `
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <span class="badge badge-mint">Всего: ${rows.length}</span>
        <span class="badge badge-blue">ФИТ: 7</span>
        <span class="badge badge-purple">ФЕН: 1</span>
      </div>
      ${state.role === 'admin' ? `<button class="btn btn-primary btn-sm" onclick="openQuickModal('student')">＋ Добавить студента</button>` : ''}
    </div>
    <div class="table-wrap">
      <table class="uni-table">
        <thead><tr><th>Студент</th><th>Студбилет</th><th>Группа</th><th>Курс</th><th>Ср. балл</th><th>Посещаемость</th><th>Статус</th></tr></thead>
        <tbody>
          ${rows.map(s => `
            <tr>
              <td><b>${s.name}</b></td>
              <td class="muted" style="font-family:monospace">${s.card}</td>
              <td><span class="badge badge-blue">${s.group}</span></td>
              <td>${s.course} курс</td>
              <td><b style="color:var(--mint)">${s.gpa}</b></td>
              <td>${s.att}</td>
              <td><span class="badge ${s.status === 'Отличник' ? 'badge-mint' : s.status === 'Внимание' ? 'badge-coral' : 'badge-neutral'}">${s.status}</span></td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;
}

/* ---------- 8. TEACHERS ---------- */
function renderWebTeachers(state, D) {
  return `
    <div class="grid-3">
      ${D.teachers.map(t => `
        <div class="card" style="display:flex;flex-direction:column;gap:12px">
          <div style="display:flex;align-items:center;gap:12px">
            <div class="avatar" style="background:${t.color};color:var(--on-accent)">${t.initials}</div>
            <div>
              <h3 style="font-size:14.5px">${t.name}</h3>
              <div class="muted" style="font-size:11.5px">${t.role}</div>
            </div>
          </div>
          <div class="muted" style="font-size:12px">${t.dept}</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            ${t.subjects.map(sub => `<span class="badge badge-neutral">${sub}</span>`).join("")}
          </div>
          <div style="padding:10px 12px;border-radius:11px;background:var(--secondary);font-size:11.5px;display:flex;justify-content:space-between">
            <span>Консультации: <b>${t.office}</b></span>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:12px">
            <span class="muted">Нагрузка: <b>${t.load}</b></span>
            <span class="badge badge-yellow">★ ${t.rating}</span>
          </div>
        </div>
      `).join("")}
    </div>
  `;
}

/* ---------- 9. GROUPS (SCOPED BY ROLE) ---------- */
function renderWebGroups(state, D) {
  const list = state.role === "student" ? D.groups.slice(0, 1) : state.role === "teacher" ? D.groups.slice(0, 4) : D.groups;
  return `
    <div class="grid-3">
      ${list.map(g => `
        <div class="card" style="border-left:4px solid ${g.accent};display:flex;flex-direction:column;gap:12px">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <h3 style="font-size:18px;color:${g.accent}">${g.name}</h3>
            <span class="badge badge-neutral">${g.course} курс · ${g.students} студ.</span>
          </div>
          <div style="font-size:13px;font-weight:600">${g.specialty} <span class="muted">(${g.faculty})</span></div>
          <div class="muted" style="font-size:12px">Куратор: <b style="color:var(--text-soft)">${g.curator}</b></div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
            <div style="padding:10px;border-radius:11px;background:var(--secondary)"><div class="muted" style="font-size:10px">Ср. балл группы</div><b style="font-size:16px;color:var(--mint)">${g.avgGpa}</b></div>
            <div style="padding:10px;border-radius:11px;background:var(--secondary)"><div class="muted" style="font-size:10px">Посещаемость</div><b style="font-size:16px;color:var(--blue)">${g.att}</b></div>
          </div>
          <button class="btn btn-secondary btn-sm" onclick="setWebPage('schedule');showToast('Показано расписание группы ${g.name}')">Расписание группы →</button>
        </div>
      `).join("")}
    </div>
  `;
}

/* ---------- 10. CLASSROOMS / ROOM FINDER ---------- */
function renderWebClassrooms(state, D) {
  const onlyFree = state.roomsOnlyFree;
  const list = D.classrooms.filter(c => !onlyFree || c.free);
  return `
    <div class="card" style="padding:16px;display:flex;gap:12px;flex-wrap:wrap;align-items:center;justify-content:space-between">
      <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">
        <span class="badge badge-mint">Room Finder</span>
        <input type="date" class="input" style="width:auto" value="2026-12-16"/>
        <select class="select" style="width:auto"><option>14:00 – 15:30</option><option>10:30 – 12:00</option><option>16:00 – 17:30</option></select>
        <select class="select" style="width:auto"><option>Все корпуса</option><option>Корпус A</option><option>Корпус B</option></select>
      </div>
      <button class="btn ${onlyFree ? 'btn-primary' : 'btn-secondary'} btn-sm" onclick="toggleRoomsFree()">${onlyFree ? '✓ Только свободные' : 'Показать только свободные'}</button>
    </div>

    <div class="grid-3">
      ${list.map(c => `
        <div class="card" style="display:flex;flex-direction:column;gap:10px">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <h3 style="font-size:18px">${c.code}</h3>
            <span class="badge ${c.free ? 'badge-mint' : 'badge-coral'}">${c.free ? '● Свободна' : '● Занята'}</span>
          </div>
          <div class="muted">${c.building} · ${c.floor} этаж · <b>${c.cap} мест</b> · ${c.type}</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">${c.equip.map(e => `<span class="badge badge-neutral">${e}</span>`).join("")}</div>
          <div style="display:flex;gap:4px;margin-top:4px" title="Загруженность с 8:00 до 18:00">
            ${c.load.map((busy, i) => `<div style="flex:1;height:8px;border-radius:4px;background:${busy ? 'var(--coral)' : 'var(--mint)'};opacity:${busy ? 0.8 : 0.35}" title="${8 + i*2}:00"></div>`).join("")}
          </div>
          <button class="btn ${c.free ? 'btn-primary' : 'btn-secondary'} btn-sm" onclick="showToast('${c.free ? 'Аудитория ' + c.code + ' успешно забронирована!' : 'Аудитория ' + c.code + ' сейчас занята парой'}')">${c.free ? 'Забронировать' : 'Посмотреть занятость'}</button>
        </div>
      `).join("")}
    </div>
  `;
}

/* ---------- 11. NOTIFICATIONS ---------- */
function renderWebNotifications(state) {
  const unread = state.notifications.filter(n => n.unread).length;
  return `
    <div style="display:flex;justify-content:space-between;align-items:center">
      <span class="badge badge-mint">Непрочитанных: ${unread}</span>
      <button class="btn btn-secondary btn-sm" onclick="markAllRead()">✓ Отметить все прочитанными</button>
    </div>
    <div style="display:grid;gap:10px">
      ${state.notifications.map(n => `
        <div class="card" style="padding:16px;border-left:4px solid ${n.color};opacity:${n.unread ? 1 : 0.72};display:flex;justify-content:space-between;gap:14px;align-items:start">
          <div>
            <div style="display:flex;align-items:center;gap:8px">
              <strong style="font-size:14px">${n.title}</strong>
              ${n.unread ? `<span class="badge badge-mint">Новое</span>` : ''}
            </div>
            <p class="muted" style="margin:6px 0 0;line-height:1.5">${n.body}</p>
          </div>
          <span class="muted" style="white-space:nowrap;font-size:11px">${n.time}</span>
        </div>
      `).join("")}
    </div>
  `;
}

/* ---------- 12. ANALYTICS ---------- */
function renderWebAnalytics(state, D) {
  return `
    <div class="grid-2">
      <div class="card">
        <div class="card-head"><div><h3>Успеваемость по группам (%)</h3><span class="muted">Сравнение потоков</span></div><span class="badge badge-mint">Осень 2026</span></div>
        <div style="display:grid;gap:12px">
          ${D.groups.map(g => `
            <div>
              <div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:5px"><b>${g.name} · ${g.specialty}</b><b style="color:${g.accent}">${g.avgGpa}%</b></div>
              <div class="progress"><span style="width:${g.avgGpa}%;background:${g.accent}"></span></div>
            </div>
          `).join("")}
        </div>
      </div>

      <div class="card">
        <div class="card-head"><div><h3>Schedule Insights</h3><span class="muted">Анализ загруженности на фактических данных</span></div><span class="badge badge-purple">Smart AI</span></div>
        <div style="display:grid;gap:10px">
          <div style="padding:13px;border-radius:13px;background:var(--secondary);border-left:3px solid var(--coral)">
            <b style="font-size:13px">Пиковый день: Среда (5 пар у ПОР-309)</b>
            <div class="muted" style="font-size:11.5px;margin-top:3px">Рекомендуется переносить дополнительные консультации на вторник или пятницу.</div>
          </div>
          <div style="padding:13px;border-radius:13px;background:var(--secondary);border-left:3px solid var(--mint)">
            <b style="font-size:13px">Свободные окна кампуса: 14:30 – 16:00</b>
            <div class="muted" style="font-size:11.5px;margin-top:3px">В Корпусе A свободно 64% лекционных аудиторий.</div>
          </div>
          <div style="padding:13px;border-radius:13px;background:var(--secondary);border-left:3px solid var(--blue)">
            <b style="font-size:13px">Конфликтов расписания: 0</b>
            <div class="muted" style="font-size:11.5px;margin-top:3px">Все 342 занятия проверены на пересечения преподавателей, групп и кабинетов.</div>
          </div>
        </div>
      </div>
    </div>
  `;
}

/* ---------- 13. PROFILE (ROLE-SPECIFIC RIGHT PANEL: NOTES / OFFICE HOURS / AUDIT LOG) ---------- */
function renderWebProfile(state, D, role) {
  const rightPanel = state.role === "student"
    ? `
      <div class="card" style="display:flex;flex-direction:column;justify-content:space-between">
        <div>
          <div class="card-head"><h3>Личные приватные заметки</h3><span class="badge badge-purple">🔒 Только для вас</span></div>
          <div style="display:grid;gap:8px">
            ${state.notes.map((n, i) => `
              <div style="display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:12px;background:var(--secondary)">
                <input type="checkbox" ${n.done ? 'checked' : ''} onchange="toggleNote(${i})"/>
                <span style="flex:1;font-size:12.5px;${n.done ? 'text-decoration:line-through;color:var(--muted)' : ''}">${n.text}</span>
              </div>
            `).join("")}
          </div>
        </div>
        <div style="display:flex;gap:8px;margin-top:14px">
          <input id="newNoteInput" class="input" placeholder="Новая заметка к паре..."/>
          <button class="btn btn-primary btn-sm" onclick="addNoteFromWeb()">＋</button>
        </div>
      </div>
    `
    : state.role === "teacher"
    ? `
      <div class="card" style="display:flex;flex-direction:column;gap:14px">
        <div class="card-head"><h3>Часы консультаций (Office Hours)</h3><span class="badge badge-mint">Активно</span></div>
        <div style="padding:13px;border-radius:13px;background:var(--secondary);border-left:3px solid var(--mint)">
          <b>Среда · 16:00 – 18:00</b>
          <div class="muted" style="font-size:11.5px;margin-top:3px">Корпус A, Ауд. 305 · Записано 3 студента</div>
        </div>
        <div style="padding:13px;border-radius:13px;background:var(--secondary);border-left:3px solid var(--blue)">
          <b>Пятница · 14:00 – 15:30</b>
          <div class="muted" style="font-size:11.5px;margin-top:3px">Онлайн / Кафедра ПИ · Свободно</div>
        </div>
        <button class="btn btn-primary btn-sm" onclick="showToast('Новое окно консультации добавлено в расписание')">＋ Добавить слот консультации</button>
      </div>
    `
    : `
      <div class="card" style="display:flex;flex-direction:column;gap:10px">
        <div class="card-head"><h3>Журнал аудита (Audit Log)</h3><span class="badge badge-purple">Только Admin</span></div>
        ${[
          ["SCHEDULE_MOVED", "Ауд. 301 → 305 (ПОР-309)", "15 мин назад"],
          ["USER_CREATED", "Студент UL-2026-0412 (SE-24-1)", "2 часа назад"],
          ["GRADE_UPDATED", "Изменение оценки #842 (проверено)", "Вчера, 18:40"],
          ["DB_BACKUP", "uniline_auth + uniline_academic", "Вчера, 03:00"]
        ].map(([act, det, tm]) => `
          <div style="padding:10px 12px;border-radius:12px;background:var(--secondary);font-size:12px">
            <div style="display:flex;justify-content:space-between"><b style="color:var(--mint);font-family:monospace">${act}</b><span class="muted" style="font-size:10.5px">${tm}</span></div>
            <div class="muted" style="margin-top:3px">${det}</div>
          </div>
        `).join("")}
      </div>
    `;

  return `
    <div class="grid-2-1">
      <div class="card" style="padding:0;overflow:hidden">
        <div style="height:110px;background:linear-gradient(120deg, var(--mint), var(--blue), var(--purple));opacity:0.85"></div>
        <div style="padding:0 24px 24px;margin-top:-36px">
          <div class="avatar ${role.avatarClass}" style="width:72px;height:72px;font-size:24px;border:4px solid var(--card)">${role.initials}</div>
          <h2 style="margin-top:12px;font-size:22px">${role.name}</h2>
          <div class="muted">${role.subtitle} · ${role.email}</div>
          <div class="grid-2" style="margin-top:18px">
            <div style="padding:12px;border-radius:12px;background:var(--secondary)"><div class="muted" style="font-size:11px">Подразделение</div><b>${role.faculty}</b></div>
            <div style="padding:12px;border-radius:12px;background:var(--secondary)"><div class="muted" style="font-size:11px">ID карты</div><b style="font-family:monospace">${role.studentId}</b></div>
            <div style="padding:12px;border-radius:12px;background:var(--secondary)"><div class="muted" style="font-size:11px">${state.role === 'student' ? 'Специальность' : 'Профиль'}</div><b>${role.specialty}</b></div>
            <div style="padding:12px;border-radius:12px;background:var(--secondary)"><div class="muted" style="font-size:11px">Статус</div><b style="color:var(--mint)">● Активен</b></div>
          </div>
        </div>
      </div>

      ${rightPanel}
    </div>
  `;
}

/* ---------- 14. SETTINGS ---------- */
function renderWebSettings(state) {
  return `
    <div class="grid-2">
      <div class="card" style="display:flex;flex-direction:column;gap:16px">
        <h3>Внешний вид и локализация</h3>
        <div style="display:flex;justify-content:space-between;align-items:center">
          <div><b>Тема оформления</b><div class="muted">Premium Dark UI / Продуманная Light Theme</div></div>
          <button class="btn btn-secondary btn-sm" onclick="toggleTheme()">${state.theme === 'dark' ? '☾ Dark → Light' : '☼ Light → Dark'}</button>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center">
          <div><b>Язык интерфейса</b><div class="muted">Русский, Қазақша, English</div></div>
          <div class="tabs">
            ${["RU", "KK", "EN"].map(l => `<button class="tab ${state.lang === l ? 'active' : ''}" onclick="setLang('${l}')">${l}</button>`).join("")}
          </div>
        </div>
      </div>

      <div class="card" style="display:flex;flex-direction:column;gap:14px">
        <h3>Уведомления и безопасность</h3>
        ${[
          ["Переносы и отмены пар", "Мгновенные push-уведомления", true],
          ["Новые оценки в журнале", "Сообщать о проверке работ", true],
          ["Напоминание о дедлайне за 24ч", "Календарь заданий", true],
          ["Офлайн-синхронизация Android", "Кэшировать расписание локально", true]
        ].map(([t, sub, on], idx) => `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:12px">
            <div><b style="font-size:13px">${t}</b><div class="muted" style="font-size:11.5px">${sub}</div></div>
            <button class="switch ${state.toggles[idx] ? 'on' : ''}" onclick="flipToggle(${idx})" aria-label="${t}"></button>
          </div>
        `).join("")}
      </div>
    </div>
  `;
}
