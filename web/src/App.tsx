import React, { useEffect, useState } from "react";
import {
  Award,
  Bell,
  BookOpen,
  Building2,
  Calendar,
  CheckSquare,
  ClipboardList,
  Copy,
  DoorOpen,
  GraduationCap,
  Layers,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  ScrollText,
  Search,
  Settings,
  StickyNote,
  Sun,
  Users,
} from "lucide-react";
import { AppProvider, useApp } from "./contexts/AppContext";
import { LoginPage } from "./pages/LoginPage";
import { DashboardPage } from "./pages/DashboardPage";
import { SmartSchedulePage } from "./features/schedule/SmartSchedulePage";
import { CatalogPage, UsersPage } from "./pages/UniversityAdminPages";
import {
  AnnouncementsPage,
  AssignmentsPage,
  AttendancePage,
  AuditLogsPage,
  GradesPage,
  NotesPage,
  NotificationsPage,
  SettingsPage,
} from "./pages/AcademicPages";
import { UniLineLogo } from "./components/UniLineBrand";

const Shell: React.FC = () => {
  const { user, loading, logout, t, dark, toggleTheme, notify } = useApp();
  const [section, setSection] = useState("dashboard");
  const [collapsed, setCollapsed] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState("");
  const [clock, setClock] = useState(() => new Date().toLocaleTimeString("ru-RU"));

  useEffect(() => {
    const timer = setInterval(() => setClock(new Date().toLocaleTimeString("ru-RU")), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((o) => !o);
      } else if (e.key === "Escape") {
        setCmdOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-[var(--muted)]">
        Загрузка UniLine...
      </div>
    );
  }

  if (!user) return <LoginPage />;

  const isAdmin = user.role === "ADMIN";
  const isTeacher = user.role === "TEACHER";
  const isStudent = user.role === "STUDENT";

  // Strictly role-scoped navigation (no irrelevant screens for Teacher / Admin)
  const navItems = [
    { id: "dashboard", label: t("dashboard"), icon: LayoutDashboard, show: true },
    { id: "schedule", label: t("schedule"), icon: Calendar, show: true },
    { id: "users", label: t("users"), icon: Users, show: isAdmin },
    { id: "students", label: t("students"), icon: GraduationCap, show: isAdmin },
    { id: "teachers", label: t("teachers"), icon: Users, show: isAdmin },
    { id: "faculties", label: t("faculties"), icon: Building2, show: isAdmin },
    { id: "departments", label: t("departments"), icon: Layers, show: isAdmin },
    { id: "specialties", label: t("specialties"), icon: BookOpen, show: isAdmin },
    { id: "groups", label: t("groups"), icon: Users, show: true },
    { id: "subjects", label: t("subjects"), icon: BookOpen, show: isAdmin || isStudent },
    { id: "classrooms", label: t("classrooms"), icon: DoorOpen, show: isAdmin || isTeacher },
    { id: "grades", label: isTeacher ? "Журнал оценок" : t("grades"), icon: Award, show: true },
    { id: "attendance", label: isTeacher ? "Отметка явки" : t("attendance"), icon: CheckSquare, show: true },
    { id: "assignments", label: isTeacher ? "Проверка работ" : t("assignments"), icon: ClipboardList, show: isStudent || isTeacher },
    { id: "announcements", label: t("announcements"), icon: Megaphone, show: true },
    { id: "notifications", label: t("notifications"), icon: Bell, show: true },
    { id: "notes", label: t("notes"), icon: StickyNote, show: isStudent },
    { id: "audit", label: t("auditLogs"), icon: ScrollText, show: isAdmin },
    { id: "settings", label: t("settings"), icon: Settings, show: true },
  ].filter((x) => x.show);

  const filteredCmds = navItems.filter((n) => n.label.toLowerCase().includes(cmdQuery.trim().toLowerCase()));

  const renderContent = () => {
    switch (section) {
      case "dashboard":
        return <DashboardPage onNavigate={setSection} />;
      case "schedule":
        return <SmartSchedulePage />;
      case "users":
        return <UsersPage />;
      case "students":
        return <UsersPage roleFilter="STUDENT" />;
      case "teachers":
        return <UsersPage roleFilter="TEACHER" />;
      case "faculties":
        return <CatalogPage endpoint="/faculties" title={t("faculties")} columns={[{ key: "code", label: "Код" }, { key: "name", label: "Название" }, { key: "dean_name", label: "Декан" }]} />;
      case "departments":
        return <CatalogPage endpoint="/departments" title={t("departments")} columns={[{ key: "code", label: "Код" }, { key: "name", label: "Кафедра" }, { key: "faculty_name", label: "Факультет" }, { key: "head_name", label: "Зав. кафедрой" }]} />;
      case "specialties":
        return <CatalogPage endpoint="/specialties" title={t("specialties")} columns={[{ key: "code", label: "Код" }, { key: "name", label: "Специальность" }, { key: "faculty_name", label: "Факультет" }, { key: "degree_level", label: "Степень" }]} />;
      case "groups":
        return <CatalogPage endpoint="/groups" title={t("groups")} columns={[{ key: "name", label: "Группа" }, { key: "specialty_name", label: "Специальность" }, { key: "course_year", label: "Курс" }, { key: "students_count", label: "Студентов" }]} />;
      case "subjects":
        return <CatalogPage endpoint="/subjects" title={t("subjects")} columns={[{ key: "code", label: "Код" }, { key: "name", label: "Предмет" }, { key: "credits", label: "Кредиты" }, { key: "color_hex", label: "Цвет линии" }]} />;
      case "classrooms":
        return <CatalogPage endpoint="/classrooms" title={t("classrooms")} columns={[{ key: "building", label: "Корпус" }, { key: "room_number", label: "Кабинет" }, { key: "capacity", label: "Вместимость" }, { key: "classroom_type", label: "Тип" }]} />;
      case "grades":
        return <GradesPage />;
      case "attendance":
        return <AttendancePage />;
      case "assignments":
        return <AssignmentsPage />;
      case "announcements":
        return <AnnouncementsPage />;
      case "notifications":
        return <NotificationsPage />;
      case "notes":
        return <NotesPage />;
      case "audit":
        return <AuditLogsPage />;
      case "settings":
        return <SettingsPage />;
      default:
        return <DashboardPage onNavigate={setSection} />;
    }
  };

  const copyHandle = () => {
    navigator.clipboard?.writeText(user.username).catch(() => {});
    notify(`Логин ${user.username} скопирован`, "success");
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-[1520px] flex-col gap-5 p-4 lg:flex-row lg:p-6">
      {/* Desktop Collapsible Sidebar / Tablet Horizontal Strip */}
      <aside
        className={`uni-card flex shrink-0 flex-row items-center gap-1.5 overflow-x-auto p-2.5 transition-all lg:sticky lg:top-6 lg:h-[calc(100vh-48px)] lg:flex-col lg:items-stretch lg:overflow-visible ${
          collapsed ? "lg:w-[74px] lg:items-center lg:px-2.5 lg:py-4" : "lg:w-[252px] lg:p-4"
        }`}
      >
        {/* Brand + Collapse Toggle */}
        <div
          className={`hidden items-center lg:flex ${
            collapsed ? "w-full justify-center border-b border-[var(--border)] pb-3" : "justify-between border-b border-[var(--border)] pb-3.5"
          }`}
        >
          {!collapsed && (
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--mint-border)] bg-[var(--mint-bg)]">
                <UniLineLogo size={20} />
              </div>
              <div>
                <div className="font-display text-base font-extrabold leading-tight">UniLine</div>
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--mint)]">{user.role}</div>
              </div>
            </div>
          )}
          <button
            onClick={() => setCollapsed((c) => !c)}
            title={collapsed ? "Развернуть меню" : "Свернуть меню"}
            className={`uni-secondary flex items-center justify-center rounded-xl text-[var(--muted)] transition hover:border-[var(--mint-border)] hover:text-[var(--mint)] ${
              collapsed ? "h-11 w-11" : "h-8 w-8"
            }`}
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
        </div>

        {/* Navigation Items */}
        <nav className={`flex flex-1 flex-row gap-1 lg:mt-2 lg:flex-col lg:overflow-y-auto ${collapsed ? "lg:items-center" : ""}`}>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                title={item.label}
                onClick={() => setSection(item.id)}
                className={`flex shrink-0 items-center gap-3 rounded-xl text-xs font-bold transition ${
                  collapsed ? "h-11 w-11 justify-center p-0" : "px-3 py-2.5"
                } ${
                  active
                    ? "border border-[var(--mint-border)] bg-[var(--mint-bg)] text-[var(--mint)]"
                    : "text-[var(--muted)] hover:bg-[var(--secondary)] hover:text-[var(--text)]"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        {/* Semester Progress Mini-Widget */}
        {!collapsed && (
          <div className="uni-secondary mt-2 hidden rounded-xl p-3 lg:block">
            <div className="flex items-center justify-between text-[11px] font-bold">
              <span>Осень 2026</span>
              <span className="text-[var(--mint)]">78%</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--card)]">
              <div className="h-full w-[78%] rounded-full" style={{ background: "linear-gradient(90deg, var(--mint), var(--blue))" }} />
            </div>
            <div className="mt-1 text-[10px] text-[var(--muted)]">Неделя 15 (B) · До сессии 19 дн.</div>
          </div>
        )}

        {/* Profile Footer */}
        <div className={`hidden border-t border-[var(--border)] pt-3 lg:block ${collapsed ? "w-full" : ""}`}>
          {!collapsed && (
            <div className="uni-secondary mb-2 rounded-xl px-3 py-2">
              <div className="truncate text-xs font-extrabold">{user.profile?.full_name || user.username}</div>
              <div className="truncate text-[11px] text-[var(--muted)]">{user.email}</div>
            </div>
          )}
          <button
            onClick={logout}
            title={t("logout")}
            className={`flex items-center justify-center gap-2 rounded-xl border border-[var(--border)] text-xs font-bold text-[var(--coral)] transition hover:bg-[var(--coral)]/10 ${
              collapsed ? "mx-auto h-11 w-11 p-0" : "w-full py-2"
            }`}
          >
            <LogOut className="h-4 w-4" /> {!collapsed && t("logout")}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="min-w-0 flex-1 space-y-5">
        <header className="uni-card flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => setCmdOpen(true)}
              className="uni-secondary flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs text-[var(--muted)] transition hover:border-[var(--mint)]"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Быстрый переход...</span>
              <kbd className="rounded-md border border-[var(--border-strong)] bg-[var(--card)] px-1.5 py-0.5 font-mono text-[10px] font-bold">
                ⌘K
              </kbd>
            </button>
            <div className="uni-secondary hidden items-center gap-2 rounded-xl px-3 py-2 font-mono text-xs font-bold sm:inline-flex">
              <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--mint)]" />
              <span>{clock}</span>
              <span className="opacity-40">|</span>
              <span className="text-[var(--mint)]">Неделя 15 (B)</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={copyHandle}
              className="uni-secondary hidden items-center gap-1.5 rounded-xl px-2.5 py-2 font-mono text-[11px] font-bold hover:border-[var(--mint)] sm:inline-flex"
            >
              @{user.username} <Copy className="h-3 w-3 opacity-70" />
            </button>
            <button
              onClick={toggleTheme}
              title="Переключить тему"
              className="uni-secondary flex h-9 w-9 items-center justify-center rounded-xl hover:border-[var(--mint)]"
            >
              {dark ? <Sun className="h-4 w-4 text-[var(--yellow)]" /> : <Moon className="h-4 w-4 text-[var(--blue)]" />}
            </button>
            <button
              onClick={() => setSection("notifications")}
              className="uni-secondary flex h-9 w-9 items-center justify-center rounded-xl hover:border-[var(--mint)]"
            >
              <Bell className="h-4 w-4" />
            </button>
          </div>
        </header>

        <div className="flex items-end justify-between gap-2">
          <div>
            <h1 className="font-display text-2xl font-extrabold tracking-tight">
              {navItems.find((n) => n.id === section)?.label || "UniLine"}
            </h1>
            <p className="text-xs text-[var(--muted)]">
              {user.faculty_name || user.department_name || "UniLine University Management System"}
            </p>
          </div>
        </div>

        {renderContent()}
      </main>

      {/* Command Palette (Ctrl+K / Cmd+K) */}
      {cmdOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 px-4 pt-24 backdrop-blur-sm"
          onClick={(e) => { if (e.target === e.currentTarget) setCmdOpen(false); }}
        >
          <div className="uni-card w-full max-w-lg overflow-hidden">
            <div className="flex items-center gap-3 border-b border-[var(--border)] px-4 py-3">
              <Search className="h-4 w-4 text-[var(--mint)]" />
              <input
                autoFocus
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="Перейти к разделу или действию..."
                className="w-full bg-transparent text-sm outline-none"
              />
              <span className="uni-secondary rounded px-1.5 py-0.5 text-[10px] font-bold text-[var(--muted)]">ESC</span>
            </div>
            <div className="max-h-72 space-y-1 overflow-y-auto p-2">
              {filteredCmds.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setSection(item.id);
                      setCmdOpen(false);
                      setCmdQuery("");
                    }}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-xs font-bold transition hover:bg-[var(--mint-bg)] hover:text-[var(--mint)]"
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4" /> {item.label}
                    </span>
                    <span className="text-[10px] text-[var(--muted)]">Перейти →</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const App: React.FC = () => (
  <AppProvider>
    <Shell />
  </AppProvider>
);

export default App;
