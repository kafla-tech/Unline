const state = {
  mode: "web", // web | app | system
  theme: "light", // dark | light
  role: "student", // student | teacher | admin
  lang: "RU",
  webPage: "dashboard",
  webSearch: "",
  schedDay: 3, // Wednesday (Today)
  schedMode: "line",
  schedType: "ALL",
  assignTab: "all",
  assignView: "kanban",
  sidebarCollapsed: false,
  countdownSec: 24 * 60 + 12,
  clockText: new Date().toLocaleTimeString("ru-RU"),
  countdownText: "24:12",
  gradeScale: "100",
  roomsOnlyFree: false,
  teacherGroup: "ПОР-309",
  teacherSubject: "Базы данных PostgreSQL",
  journalDates: ["02 дек", "05 дек", "09 дек", "12 дек", "16 дек"],
  mobileJournalDate: "16 дек",
  gradeJournal: {
    "ПОР-309|Базы данных PostgreSQL|por1|02 дек": 88,
    "ПОР-309|Базы данных PostgreSQL|por1|09 дек": 92,
    "ПОР-309|Базы данных PostgreSQL|por1|16 дек": 95,
    "ПОР-309|Базы данных PostgreSQL|por2|02 дек": 96,
    "ПОР-309|Базы данных PostgreSQL|por2|09 дек": 94,
    "ПОР-309|Базы данных PostgreSQL|por2|16 дек": 98,
    "ПОР-309|Базы данных PostgreSQL|por3|05 дек": 84,
    "ПОР-309|Базы данных PostgreSQL|por3|12 дек": 89,
    "ПОР-309|Базы данных PostgreSQL|por4|02 дек": 91,
    "ПОР-309|Базы данных PostgreSQL|por4|16 дек": 93,
    "ПОР-309|Базы данных PostgreSQL|por5|05 дек": 76,
    "ПОР-309|Базы данных PostgreSQL|por6|09 дек": 100,
    "SE-23-1|Базы данных PostgreSQL|se1|02 дек": 90,
    "SE-23-1|Базы данных PostgreSQL|se1|12 дек": 94,
    "SE-23-1|Базы данных PostgreSQL|se2|05 дек": 72,
    "SE-23-1|Базы данных PostgreSQL|se3|09 дек": 97,
    "SE-23-1|Базы данных PostgreSQL|se4|16 дек": 88,
    "IS-23-1|Базы данных PostgreSQL|is1|02 дек": 98,
    "IS-23-1|Базы данных PostgreSQL|is1|16 дек": 96,
    "IS-23-1|Базы данных PostgreSQL|is2|09 дек": 85,
    "IS-23-1|Базы данных PostgreSQL|is3|12 дек": 92
  },
  teacherGrades: { 0: 88, 1: 94, 2: 90, 3: 78, 4: 96, 5: 84 },
  teacherAttendance: { 0: "PRESENT", 1: "PRESENT", 2: "PRESENT", 3: "LATE", 4: "PRESENT", 5: "ABSENT" },
  lessonNotes: {
    l2: "Сдать практическую №6 до 23:59",
    l3: "Повторить сортировки и StateFlow"
  },
  mobileScreen: "home",
  mobileDay: 3,
  mobileSchedMode: "line",
  mobileLessonId: "l3",
  mobileAssignTab: "active",
  onboardStep: 0,
  toggles: [true, true, true, true],
  notifications: JSON.parse(JSON.stringify(window.UNILINE_DATA.notifications)),
  notes: [
    { text: "Подготовить SQL-индексы к практической №6", done: false },
    { text: "Проверить Jetpack Compose Room перед парой", done: true },
    { text: "Подготовить 3 слайда на английском", done: false }
  ]
};

const allowedWebPages = {
  student: ["dashboard","schedule","courses","assignments","grades","attendance","teachers","groups","classrooms","notifications","profile","settings"],
  teacher: ["dashboard","schedule","grades","attendance","assignments","groups","students","classrooms","notifications","profile","settings"],
  admin: ["dashboard","schedule","students","teachers","groups","classrooms","grades","attendance","analytics","notifications","profile","settings"]
};

const allowedMobileScreens = {
  student: ["splash","onboarding","login","register","home","schedule","weekly","lesson_details","courses","assignments","grades","attendance","notifications","profile","settings"],
  teacher: ["splash","login","home","schedule","weekly","lesson_details","courses","assignments","grades","attendance","notifications","profile","settings"],
  admin: ["splash","login","home","schedule","weekly","lesson_details","courses","grades","attendance","notifications","profile","settings"]
};

function renderApp() {
  document.body.classList.toggle("light", state.theme === "light");

  // Guard against showing a page that doesn't belong to the active role
  if (!allowedWebPages[state.role].includes(state.webPage)) {
    state.webPage = "dashboard";
  }
  if (!allowedMobileScreens[state.role].includes(state.mobileScreen)) {
    state.mobileScreen = "home";
  }

  document.querySelectorAll("[data-mode-btn]").forEach(b => {
    b.classList.toggle("active", b.getAttribute("data-mode-btn") === state.mode);
  });
  document.querySelectorAll("[data-role-btn]").forEach(b => {
    b.classList.toggle("active", b.getAttribute("data-role-btn") === state.role);
  });
  const themeLabel = document.getElementById("themeLabel");
  if (themeLabel) themeLabel.textContent = state.theme === "dark" ? "☼ Light" : "☾ Dark";

  document.getElementById("section-web").classList.toggle("active", state.mode === "web");
  document.getElementById("section-app").classList.toggle("active", state.mode === "app");
  document.getElementById("section-system").classList.toggle("active", state.mode === "system");

  if (state.mode === "web") {
    document.getElementById("section-web").innerHTML = window.renderWebsite(state);
  } else if (state.mode === "app") {
    document.getElementById("section-app").innerHTML = window.renderMobileApp(state);
  } else {
    document.getElementById("section-system").innerHTML = window.renderDesignSystem(state);
  }
}

/* Global Interactive Actions */
window.setMode = (m) => { state.mode = m; renderApp(); };
window.setRole = (r) => {
  state.role = r;
  showToast(`Роль переключена: ${window.UNILINE_DATA.roles[r].label}`);
  renderApp();
};
window.toggleTheme = () => {
  state.theme = state.theme === "dark" ? "light" : "dark";
  renderApp();
};
window.setLang = (l) => { state.lang = l; showToast(`Язык интерфейса: ${l}`); renderApp(); };
window.setWebPage = (p) => { state.webPage = p; closeDropdowns(); renderApp(); };
window.setWebSearch = (v) => { state.webSearch = v; renderApp(); };
window.setSchedDay = (d) => { state.schedDay = d; renderApp(); };
window.setSchedMode = (m) => { state.schedMode = m; renderApp(); };
window.setSchedType = (t) => { state.schedType = t; renderApp(); };
window.setAssignTab = (t) => { state.assignTab = t; renderApp(); };
window.setAssignView = (v) => { state.assignView = v; renderApp(); };
window.toggleSidebar = () => { state.sidebarCollapsed = !state.sidebarCollapsed; renderApp(); };
window.copyText = (txt, btn) => {
  if (navigator.clipboard) navigator.clipboard.writeText(txt).catch(() => {});
  if (btn) {
    const orig = btn.innerHTML;
    btn.innerHTML = "✓ Скопировано";
    btn.style.color = "var(--mint)";
    setTimeout(() => { btn.innerHTML = orig; btn.style.color = ""; }, 1400);
  }
  showToast(`Скопировано в буфер: ${txt}`);
};

/* Linear / Raycast Command Palette (Ctrl+K / Cmd+K) */
window.openCommandPalette = () => {
  const cmds = [
    { ico: "🎫", lbl: "Открыть «Проездной» текущей пары (Ауд. 305)", hint: "Билет", act: "closeModal();openLessonModal('l2')" },
    { ico: "⌁", lbl: "Перейти к Smart Schedule (Линия метро)", hint: "Страница", act: "closeModal();setMode('web');setWebPage('schedule')" },
    { ico: "⌖", lbl: "Найти свободную аудиторию (Room Finder)", hint: "Кампус", act: "closeModal();setMode('web');setWebPage('classrooms')" },
    { ico: "◷", lbl: "Открыть QR-код посещаемости", hint: "QR", act: "closeModal();openQuickModal('qr')" },
    { ico: "◫", lbl: "Открыть Канбан-доску заданий", hint: "Задания", act: "closeModal();setMode('web');setAssignView('kanban');setWebPage('assignments')" },
    { ico: "📱", lbl: "Переключиться на Mobile App (15 экранов)", hint: "Режим", act: "closeModal();setMode('app')" },
    { ico: "◐", lbl: "Переключить тему (Dark / Light)", hint: "Тема", act: "closeModal();toggleTheme()" },
    { ico: "◈", lbl: "Сменить роль: Студент / Преподаватель / Админ", hint: "Роль", act: "closeModal();setRole(state.role==='student'?'teacher':state.role==='teacher'?'admin':'student')" }
  ];
  window._cmdList = cmds;
  openModal(`
    <div style="padding:14px 16px;border-bottom:1px solid var(--border);display:flex;align-items:center;gap:10px">
      <span style="color:var(--mint);font-weight:800">⌘</span>
      <input id="cmdSearchInput" class="input" style="border:0;background:transparent;padding:4px 0;font-size:14px" placeholder="Введите команду, страницу или аудиторию..." oninput="filterCommands(this.value)" autofocus />
      <span class="badge badge-neutral" style="font-size:10px">ESC</span>
    </div>
    <div id="cmdResults" style="padding:8px;max-height:360px;overflow-y:auto;display:grid;gap:3px">
      ${renderCmdItems(cmds)}
    </div>
  `);
  setTimeout(() => document.getElementById("cmdSearchInput")?.focus(), 40);
};

function renderCmdItems(list) {
  if (!list.length) return `<div class="muted" style="padding:20px;text-align:center">Ничего не найдено</div>`;
  return list.map(c => `
    <button class="cmd-item" onclick="${c.act}">
      <span><span style="margin-right:10px">${c.ico}</span>${c.lbl}</span>
      <span class="badge badge-neutral" style="font-size:10px">${c.hint}</span>
    </button>
  `).join("");
}

window.filterCommands = (q) => {
  const term = q.trim().toLowerCase();
  const filtered = (window._cmdList || []).filter(c => c.lbl.toLowerCase().includes(term) || c.hint.toLowerCase().includes(term));
  const box = document.getElementById("cmdResults");
  if (box) box.innerHTML = renderCmdItems(filtered);
};

document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    openCommandPalette();
  } else if (e.key === "Escape") {
    closeModal();
    closeDropdowns();
  }
});

// Live ticking clock & lesson countdown without full re-render
setInterval(() => {
  state.clockText = new Date().toLocaleTimeString("ru-RU");
  if (state.countdownSec > 0) state.countdownSec -= 1;
  const mm = String(Math.floor(state.countdownSec / 60)).padStart(2, "0");
  const ss = String(state.countdownSec % 60).padStart(2, "0");
  state.countdownText = `${mm}:${ss}`;
  const clk = document.getElementById("liveClockVal");
  if (clk) clk.textContent = state.clockText;
  const cnt = document.getElementById("lessonCountdown");
  if (cnt) cnt.textContent = state.countdownText;
}, 1000);
window.setGradeScale = (s) => { state.gradeScale = s; renderApp(); };
window.toggleRoomsFree = () => { state.roomsOnlyFree = !state.roomsOnlyFree; renderApp(); };
window.setTeacherGroup = (g) => { state.teacherGroup = g; renderApp(); };
window.setTeacherSubject = (s) => { state.teacherSubject = s; renderApp(); };
window.setMobileJournalDate = (d) => { state.mobileJournalDate = d; renderApp(); };
window.addJournalDate = () => {
  const nextNum = 17 + Math.max(0, state.journalDates.length - 5);
  const label = `${nextNum} дек`;
  if (!state.journalDates.includes(label)) {
    state.journalDates.push(label);
    state.mobileJournalDate = label;
    showToast(`Добавлена колонка даты: ${label}`);
    renderApp();
  }
};
window.openGradeCellModal = (grp, stId, stName, dateLbl) => {
  const subj = state.teacherSubject || "Базы данных PostgreSQL";
  const key = `${grp}|${subj}|${stId}|${dateLbl}`;
  const cur = state.gradeJournal[key] ?? 90;
  openModal(`
    <div style="padding:20px;display:flex;flex-direction:column;gap:14px">
      <div style="display:flex;justify-content:space-between;align-items:center">
        <div>
          <span class="badge badge-mint">${grp} · ${dateLbl}</span>
          <h3 style="margin-top:6px;font-size:17px">${stName}</h3>
          <div class="muted" style="font-size:11.5px">${subj}</div>
        </div>
        <button class="btn btn-ghost btn-sm" onclick="closeModal()">✕</button>
      </div>
      <div>
        <div class="muted" style="font-size:11px;font-weight:700;margin-bottom:6px">Быстрый выбор балла</div>
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px">
          ${[100, 95, 90, 85, 80, 75, 70, 60].map(v => `
            <button class="btn btn-secondary btn-sm" onclick="document.getElementById('gradeModalInput').value=${v}">${v}</button>
          `).join("")}
        </div>
      </div>
      <div>
        <label class="muted" style="font-size:11px;font-weight:700">Точный балл (0–100)</label>
        <input id="gradeModalInput" type="number" min="0" max="100" class="input" style="margin-top:5px;font-weight:800;font-size:16px" value="${cur}"/>
      </div>
      <div>
        <label class="muted" style="font-size:11px;font-weight:700">Комментарий студенту</label>
        <input id="gradeModalComment" class="input" style="margin-top:5px" placeholder="Отличная работа на практике!"/>
      </div>
      <div style="display:flex;gap:8px">
        <button class="btn btn-primary" style="flex:1" onclick="saveGradeCell('${grp}','${stId}','${dateLbl}')">✓ Выставить оценку</button>
        <button class="btn btn-secondary" onclick="closeModal()">Отмена</button>
      </div>
    </div>
  `);
};
window.saveGradeCell = (grp, stId, dateLbl) => {
  const subj = state.teacherSubject || "Базы данных PostgreSQL";
  const el = document.getElementById("gradeModalInput");
  const val = Math.max(0, Math.min(100, Number(el?.value ?? 90)));
  state.gradeJournal[`${grp}|${subj}|${stId}|${dateLbl}`] = val;
  closeModal();
  showToast(`Оценка ${val} б. выставлена за ${dateLbl}`);
  renderApp();
};
window.adjustTeacherGrade = (idx, delta) => {
  const cur = state.teacherGrades[idx] ?? 85;
  state.teacherGrades[idx] = Math.max(0, Math.min(100, cur + delta));
  renderApp();
};
window.setStudentAttendance = (idx, status) => {
  state.teacherAttendance[idx] = status;
  renderApp();
};
window.saveLessonNote = (lessonId, text) => {
  state.lessonNotes[lessonId] = text;
  showToast("Личная заметка сохранена 🔒");
};
window.setMobileScreen = (scr) => { state.mobileScreen = scr; renderApp(); };
window.setMobileDay = (d) => { state.mobileDay = d; renderApp(); };
window.setMobileSchedMode = (m) => { state.mobileSchedMode = m; renderApp(); };
window.setMobileAssignTab = (t) => { state.mobileAssignTab = t; renderApp(); };
window.setOnboardStep = (step) => { state.onboardStep = step; renderApp(); };
window.openMobileLesson = (id) => { state.mobileLessonId = id; state.mobileScreen = "lesson_details"; renderApp(); };
window.flipToggle = (idx) => { state.toggles[idx] = !state.toggles[idx]; renderApp(); };
window.toggleNote = (idx) => { state.notes[idx].done = !state.notes[idx].done; renderApp(); };
window.addNoteFromWeb = () => {
  const el = document.getElementById("newNoteInput");
  if (!el || !el.value.trim()) return;
  state.notes.unshift({ text: el.value.trim(), done: false });
  showToast("Личная заметка сохранена");
  renderApp();
};
window.markAllRead = () => {
  state.notifications.forEach(n => n.unread = false);
  showToast("Все уведомления отмечены прочитанными");
  renderApp();
};

/* Dropdowns */
window.toggleDropdown = (id) => {
  const el = document.getElementById(id);
  if (el) el.classList.toggle("open");
};
window.closeDropdowns = () => {
  document.querySelectorAll(".dropdown-menu.open").forEach(el => el.classList.remove("open"));
};
document.addEventListener("click", (e) => {
  if (!e.target.closest(".dropdown-wrap")) closeDropdowns();
});

/* Modals */
function openModal(html) {
  const box = document.getElementById("modalContent");
  const wrap = document.getElementById("modalBackdrop");
  box.innerHTML = html;
  wrap.classList.add("open");
}
window.closeModal = () => {
  document.getElementById("modalBackdrop").classList.remove("open");
};

/* Signature "Проездной" Metro Pass Modal in Website */
window.openLessonModal = (id) => {
  const D = window.UNILINE_DATA;
  const l = D.schedule.find(x => x.id === id);
  if (!l) return;
  const dayLessons = D.schedule.filter(x => x.day === l.day);
  const savedNote = state.lessonNotes[l.id] ?? l.note ?? "";

  openModal(`
    <div style="padding:20px;background:var(--bg)">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
        <div>
          <div class="muted" style="font-size:12px">Детали пары</div>
          <h2 style="font-size:26px;font-weight:800;margin-top:2px">Проездной</h2>
        </div>
        <button class="icon-btn" onclick="closeModal()">✕</button>
      </div>

      ${D.renderPassTicketHtml(l, dayLessons, state.role, 'var(--bg)')}

      ${l.history ? `<div style="margin-top:12px;padding:10px 12px;border-radius:12px;background:var(--yellow-bg);color:var(--yellow);font-size:12px">⚡ ${l.history}</div>` : ''}

      ${state.role === "student" ? `
        <div class="pass-note-box">
          <div class="pass-note-label">Личная заметка <span>🔒</span> видишь только ты</div>
          <input class="pass-note-input" value="${savedNote.replace(/"/g, '&quot;')}" placeholder="Повторить сортировки..." onchange="saveLessonNote('${l.id}', this.value)" />
        </div>
      ` : state.role === "teacher" ? `
        <div style="display:flex;gap:10px;margin-top:16px">
          <button class="btn btn-primary" style="flex:1" onclick="closeModal();openQuickModal('qr')">⌁ Открыть QR пары</button>
          <button class="btn btn-secondary" onclick="closeModal();setWebPage('attendance')">✓ Перекличка</button>
        </div>
      ` : `
        <div style="display:flex;gap:10px;margin-top:16px">
          <button class="btn btn-primary" style="flex:1" onclick="closeModal();openQuickModal('lesson')">⚙ Изменить ауд. / время</button>
          <button class="btn btn-secondary" onclick="closeModal()">Закрыть</button>
        </div>
      `}
    </div>
  `);
};

window.openSubmitModal = (id) => {
  const a = window.UNILINE_DATA.assignments.find(x => x.id === id);
  if (!a) return;
  const isTeacher = state.role === "teacher";
  openModal(`
    <div style="padding:18px 20px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center">
      <div><div class="eyebrow">${a.subject}</div><h3 style="margin-top:4px">${a.title}</h3></div>
      <button class="icon-btn" onclick="closeModal()">✕</button>
    </div>
    <div style="padding:20px;display:grid;gap:12px">
      <div class="muted">${isTeacher ? `Сдали: <b style="color:var(--text)">${a.submissions}</b> · Группа ${a.group}` : `Дедлайн: <b style="color:var(--text)">${a.due}</b> · Макс. балл: <b>${a.maxScore}</b>`}</div>
      ${isTeacher ? `
        <input class="input" type="number" value="95" placeholder="Оценка (0–100)"/>
        <textarea class="input" rows="3" placeholder="Комментарий преподавателя студенту..."></textarea>
      ` : `
        <textarea class="input" rows="4" placeholder="Добавьте комментарий к решению или ссылку на репозиторий..."></textarea>
        <div style="padding:14px;border-radius:13px;border:1.5px dashed var(--border-strong);text-align:center;color:var(--muted);font-size:12px">
          📎 Перетащите PDF / ZIP файл сюда (до 25 МБ)
        </div>
      `}
      <div style="display:flex;gap:10px;justify-content:flex-end">
        <button class="btn btn-secondary" onclick="closeModal()">Отмена</button>
        <button class="btn btn-primary" onclick="closeModal();showToast('${isTeacher ? 'Оценка и комментарий сохранены в журнале' : 'Работа по заданию отправлена на проверку!'}')">${isTeacher ? 'Выставить оценку' : 'Отправить на проверку'}</button>
      </div>
    </div>
  `);
};

window.openQuickModal = (kind) => {
  closeDropdowns();
  if (kind === "qr") {
    openModal(`
      <div style="padding:18px 20px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center">
        <h3>⌁ ${state.role === 'teacher' ? 'QR-код пары для студентов' : 'QR-посещаемость занятия'}</h3>
        <button class="icon-btn" onclick="closeModal()">✕</button>
      </div>
      <div style="padding:24px;text-align:center;display:grid;gap:14px">
        <div style="width:168px;height:168px;margin:0 auto;border-radius:20px;background:#fff;padding:14px;display:grid;grid-template-columns:repeat(7,1fr);gap:4px">
          ${Array.from({length:49},(_,i)=>`<div style="border-radius:2px;background:${(i%2===0||i%5===0||i<7||i>41)?'#0A0D16':'#fff'}"></div>`).join("")}
        </div>
        <div>
          <b style="font-size:15px">Базы данных PostgreSQL · Ауд. 305</b>
          <div class="muted" style="font-size:12px;margin-top:4px">Токен: <code>UNILINE-QR-8F3A-9C21</code> · Действует 09:48</div>
        </div>
        <button class="btn btn-primary" onclick="closeModal();showToast('${state.role === 'teacher' ? 'QR-сессия активна для группы ПОР-309' : 'Посещаемость успешно отмечена!'}')">${state.role === 'teacher' ? 'Обновить QR-токен' : 'Подтвердить отметку'}</button>
      </div>
    `);
    return;
  }
  openModal(`
    <div style="padding:18px 20px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center">
      <h3>${kind === 'student' ? 'Добавить студента' : kind === 'dialog' ? 'Подтверждение действия (Dialog)' : 'Быстрое создание записи'}</h3>
      <button class="icon-btn" onclick="closeModal()">✕</button>
    </div>
    <div style="padding:20px;display:grid;gap:12px">
      <input class="input" placeholder="Название / ФИО"/>
      <select class="select"><option>Группа ПОР-309</option><option>Группа SE-23-1</option><option>Группа IS-23-1</option></select>
      <input class="input" placeholder="Аудитория или комментарий"/>
      <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:6px">
        <button class="btn btn-secondary" onclick="closeModal()">Отмена</button>
        <button class="btn btn-primary" onclick="closeModal();showToast('Изменения сохранены в прототипе')">Сохранить</button>
      </div>
    </div>
  `);
};

/* Toasts */
window.showToast = (message) => {
  const stack = document.getElementById("toastStack");
  const el = document.createElement("div");
  el.className = "toast";
  el.innerHTML = `<span style="color:var(--mint)">●</span><span>${message}</span>`;
  stack.appendChild(el);
  setTimeout(() => { el.remove(); }, 3200);
};

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("brandLogoSlot").innerHTML = window.UNILINE_DATA.logoSvg(24);
  renderApp();
});
