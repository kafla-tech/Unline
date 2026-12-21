window.renderDesignSystem = function (state) {
  const isLight = state.theme === "light";
  const swatches = [
    ["Background", isLight ? "#F1F5FA" : "#0A0D16", "var(--bg)"],
    ["Sidebar", isLight ? "#FFFFFF" : "#111725", "var(--sidebar)"],
    ["Card Surface", isLight ? "#FFFFFF" : "#151E2D", "var(--card)"],
    ["Secondary", isLight ? "#F3F7FD" : "#1A2638", "var(--secondary)"],
    ["Border", isLight ? "#DCE4F0" : "#273247", "var(--border)"],
    ["Mint Accent", isLight ? "#0F9F7F" : "#63E6C2", "var(--mint)"],
    ["Blue Accent", isLight ? "#3B6AF5" : "#6B91FF", "var(--blue)"],
    ["Purple Accent", isLight ? "#7856F5" : "#A58BFF", "var(--purple)"],
    ["Coral Accent", isLight ? "#E04B59" : "#FF8C91", "var(--coral)"],
    ["Yellow Accent", isLight ? "#C98810" : "#F3CB75", "var(--yellow)"]
  ];

  return `
    <div class="ds-container">
      <div style="display:flex;justify-content:space-between;align-items:end;flex-wrap:wrap;gap:16px">
        <div>
          <div class="eyebrow">UNILINE DESIGN SYSTEM · v2.0</div>
          <h1 style="font-size:clamp(26px,3.2vw,38px);margin-top:6px">Единая дизайн-система Website + Mobile</h1>
          <p class="muted" style="margin:6px 0 0;max-width:680px">
            Токены цветов для Dark и Light тем, типографика Manrope + DM Sans и полный каталог согласованных компонентов. Переключите тему в верхней панели, чтобы проверить контрастность в обоих режимах.
          </p>
        </div>
        <button class="btn btn-primary" onclick="openQuickModal('dialog')">Открыть пример Modal / Dialog</button>
      </div>

      <!-- 1. Colors -->
      <section class="card">
        <div class="card-head"><div><h3>01. Цветовые токены (${state.theme === 'dark' ? 'Premium Dark UI' : 'Crafted Light Theme'})</h3><span class="muted">Базовые поверхности и семантические акценты</span></div></div>
        <div class="swatch-grid">
          ${swatches.map(([name, hex, cssVar]) => `
            <div class="swatch">
              <div class="swatch-color" style="background:${cssVar}"></div>
              <div class="swatch-meta"><b>${name}</b><code style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${hex}</code><code style="display:block;font-size:10px;opacity:0.75">${cssVar}</code></div>
            </div>
          `).join("")}
        </div>
      </section>

      <!-- 2. Typography -->
      <section class="card">
        <div class="card-head"><h3>02. Типографика — Manrope (Display) & DM Sans (UI Body)</h3><span class="badge badge-mint">Scale 10px–42px</span></div>
        <div style="display:grid;gap:12px">
          <div style="display:flex;justify-content:space-between;align-items:baseline;border-bottom:1px solid var(--border);padding-bottom:10px">
            <span style="font:800 32px Manrope,sans-serif;letter-spacing:-0.03em">Весь университет — в одной линии.</span>
            <span class="muted">H1 · Manrope 800 · 32px</span>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:baseline;border-bottom:1px solid var(--border);padding-bottom:10px">
            <span style="font:800 22px Manrope,sans-serif">Твоя линия расписания сегодня</span>
            <span class="muted">H2 · Manrope 800 · 22px</span>
          </div>
          <div style="display:flex;justify-content:space-between;align-items:baseline">
            <span style="font:500 14px 'DM Sans',sans-serif;color:var(--text-soft)">Основной интерфейсный текст для карточек, таблиц, форм и описаний заданий.</span>
            <span class="muted">Body · DM Sans 500 · 14px</span>
          </div>
        </div>
      </section>

      <!-- 3. Buttons, Badges, Tabs, Inputs, Dropdowns -->
      <div class="grid-2">
        <section class="card" style="display:flex;flex-direction:column;gap:16px">
          <h3>03. Кнопки, бейджи, табы и переключатели</h3>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn btn-primary" onclick="showToast('Primary Button clicked')">Primary Action</button>
            <button class="btn btn-secondary" onclick="showToast('Secondary Button clicked')">Secondary</button>
            <button class="btn btn-ghost">Ghost Button</button>
            <button class="btn btn-danger">Danger Action</button>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <span class="badge badge-mint">● Идёт сейчас</span>
            <span class="badge badge-blue">Лекция</span>
            <span class="badge badge-purple">На проверке</span>
            <span class="badge badge-yellow">Перенесено</span>
            <span class="badge badge-coral">Дедлайн сегодня</span>
            <span class="badge badge-neutral">Завершено</span>
          </div>
          <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap">
            <div class="tabs">
              <button class="tab active">Линия</button>
              <button class="tab">Таблица</button>
              <button class="tab">Неделя</button>
            </div>
            <button class="switch ${state.toggles[0] ? 'on' : ''}" onclick="flipToggle(0)"></button>
            <button class="switch ${state.toggles[1] ? 'on' : ''}" onclick="flipToggle(1)"></button>
          </div>
        </section>

        <section class="card" style="display:flex;flex-direction:column;gap:12px">
          <h3>04. Поля ввода, выпадающие списки и прогресс</h3>
          <div class="input-icon-wrap">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
            <input class="input" placeholder="Поиск по предметам и аудиториям..."/>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
            <select class="select"><option>Группа ПОР-309</option><option>Группа SE-23-1</option><option>Группа IS-23-1</option></select>
            <input class="input" value="Ауд. 305 · Корпус A"/>
          </div>
          <div>
            <div style="display:flex;justify-content:space-between;font-size:11.5px;margin-bottom:5px"><span class="muted">Прогресс семестра</span><b>78%</b></div>
            <div class="progress"><span style="width:78%"></span></div>
          </div>
        </section>
      </div>

      <!-- 4. Empty State, Loading Skeleton State & Notification Card -->
      <div class="grid-3">
        <section class="card" style="text-align:center;padding:28px 18px">
          <div class="eyebrow" style="margin-bottom:10px">05. EMPTY STATE</div>
          <div style="width:52px;height:52px;margin:0 auto 10px;border-radius:16px;background:var(--mint-bg);color:var(--mint);display:grid;place-items:center;font-size:24px">⌁</div>
          <h3 style="font-size:15px">Поезда сегодня не ходят</h3>
          <p class="muted" style="font-size:12px;margin:6px 0 0">На выбранный день нет запланированных занятий.</p>
        </section>

        <section class="card" style="display:flex;flex-direction:column;gap:10px">
          <div class="eyebrow">06. LOADING SKELETON STATE</div>
          <div style="display:flex;gap:10px;align-items:center">
            <div class="skeleton" style="width:42px;height:42px;border-radius:12px"></div>
            <div style="flex:1;display:grid;gap:6px">
              <div class="skeleton" style="height:14px;width:70%"></div>
              <div class="skeleton" style="height:10px;width:45%"></div>
            </div>
          </div>
          <div class="skeleton" style="height:54px;width:100%"></div>
          <div class="skeleton" style="height:12px;width:85%"></div>
        </section>

        <section class="card" style="display:flex;flex-direction:column;gap:10px">
          <div class="eyebrow">07. NOTIFICATION & ALERT</div>
          <div style="padding:12px;border-radius:14px;background:var(--secondary);border-left:4px solid var(--mint)">
            <b style="font-size:13px">Пара перенесена в Ауд. 305</b>
            <div class="muted" style="font-size:11.5px;margin-top:3px">Базы данных · 09:30–10:50 · Проектор обновлён</div>
          </div>
          <div style="padding:12px;border-radius:14px;background:var(--coral-bg);border:1px solid rgba(255,140,145,0.3);color:var(--coral);font-size:12px;font-weight:700">
            ⚡ Конфликт расписания: Ауд. 305 уже занята группой SE-23-1
          </div>
        </section>
      </div>
    </div>
  `;
};
