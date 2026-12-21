import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useApp } from "../contexts/AppContext";
import {
  CATALOG_CONFIGS,
  getAccountNavItem,
  getInitialSectionFromHash,
  getNavItems,
  SectionId,
} from "../config/navigation";
import { getDateLocale } from "../i18n/translations";
import { useClock } from "../hooks/useClock";
import { useSmartAssistant } from "../hooks/useSmartAssistant";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import { CommandPalette } from "./CommandPalette";
import { AssistantDrawer } from "../components/AssistantDrawer";
import {
  RectBox,
  SemesterFlightGhost,
  SemesterFlightState,
} from "../components/SemesterProgressCard";
import { LoginPage } from "../pages/LoginPage";
import { DashboardPage } from "../pages/DashboardPage";
import { SmartSchedulePage } from "../features/schedule/SmartSchedulePage";
import { UsersPage } from "../pages/UsersPage";
import { CatalogPage } from "../pages/CatalogPage";
import { ClassroomsPage } from "../pages/ClassroomsPage";
import { SubjectsPage } from "../pages/SubjectsPage";
import { GradesPage } from "../pages/GradesPage";
import { AttendancePage } from "../pages/AttendancePage";
import { AssignmentsPage } from "../pages/AssignmentsPage";
import { InboxPage } from "../pages/InboxPage";
import { NotesPage } from "../pages/NotesPage";
import { AssistantPage } from "../pages/AssistantPage";
import { AuditLogsPage } from "../pages/AuditLogsPage";
import { SettingsPage } from "../pages/SettingsPage";

export const AppShell: React.FC = () => {
  const { user, loading, logout, lang, t, dark, toggleTheme, notify } = useApp();
  const [section, setSectionState] = useState<SectionId>(() => getInitialSectionFromHash());
  const [collapsed, setCollapsed] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [assistantDrawerOpen, setAssistantDrawerOpen] = useState(false);
  const clock = useClock(getDateLocale(lang));
  const assistant = useSmartAssistant(user, lang);

  const [semesterFlight, setSemesterFlight] = useState<SemesterFlightState | null>(null);
  const [semesterTargetHidden, setSemesterTargetHidden] = useState(false);
  const [ghostFadingOut, setGhostFadingOut] = useState(false);
  const pendingFlightRef = useRef<{ from: RectBox; toDashboard: boolean } | null>(null);
  const ghostRef = useRef<HTMLDivElement | null>(null);
  const pageFlowRef = useRef<HTMLDivElement | null>(null);
  const flightTimersRef = useRef<number[]>([]);
  const flightIdRef = useRef(0);

  const hasNotebookDashboard = user?.role === "STUDENT" || user?.role === "TEACHER";
  const semesterOnDashboard = hasNotebookDashboard && section === "dashboard";

  const clearFlightTimers = useCallback(() => {
    flightTimersRef.current.forEach((id) => window.clearTimeout(id));
    flightTimersRef.current = [];
  }, []);

  const setSection = useCallback(
    (next: SectionId) => {
      if (next !== section && hasNotebookDashboard) {
        const fromDashboard = section === "dashboard";
        const toDashboard = next === "dashboard";
        const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
        if (fromDashboard !== toDashboard && !reduceMotion) {
          const sourceEl =
            ghostRef.current ||
            document.querySelector<HTMLElement>(`[data-semester-card="${fromDashboard ? "dashboard" : "sidebar"}"]`);
          if (sourceEl) {
            const rect = sourceEl.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0) {
              clearFlightTimers();
              pendingFlightRef.current = {
                from: { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
                toDashboard,
              };
              setSemesterTargetHidden(true);
            }
          }
        }
      }

      setSectionState(next);
      const targetHash = `#${next}`;
      if (window.location.hash !== targetHash) {
        window.history.replaceState(null, "", targetHash);
      }
    },
    [section, hasNotebookDashboard, clearFlightTimers],
  );

  useLayoutEffect(() => {
    const pending = pendingFlightRef.current;
    if (!pending) return;
    pendingFlightRef.current = null;

    const targetSelector = `[data-semester-card="${pending.toDashboard ? "dashboard" : "sidebar"}"]`;
    const measureTarget = (): RectBox | null => {
      const el = document.querySelector<HTMLElement>(targetSelector);
      if (!el) return null;
      const rawRect = el.getBoundingClientRect();
      if (rawRect.width === 0 || rawRect.height === 0) return null;
      let offsetX = 0;
      if (pending.toDashboard && pageFlowRef.current) {
        const transform = window.getComputedStyle(pageFlowRef.current).transform;
        if (transform && transform !== "none" && typeof DOMMatrixReadOnly !== "undefined") {
          offsetX = new DOMMatrixReadOnly(transform).m41;
        }
      }
      return {
        left: rawRect.left - offsetX,
        top: rawRect.top,
        width: rawRect.width,
        height: rawRect.height,
      };
    };

    const initialTo = measureTarget();
    if (!initialTo) {
      setSemesterTargetHidden(false);
      setSemesterFlight(null);
      return;
    }

    flightIdRef.current += 1;
    const currentId = flightIdRef.current;
    setGhostFadingOut(false);
    setSemesterFlight({
      id: currentId,
      from: pending.from,
      to: initialTo,
      toDashboard: pending.toDashboard,
    });

    // Live-retrack landing box if async data changes layout height mid-flight
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined" && pageFlowRef.current) {
      ro = new ResizeObserver(() => {
        const nextTo = measureTarget();
        if (!nextTo) return;
        setSemesterFlight((prev) =>
          prev && prev.id === currentId ? { ...prev, to: nextTo } : prev,
        );
      });
      ro.observe(pageFlowRef.current);
    }

    const revealTimer = window.setTimeout(() => {
      setSemesterTargetHidden(false);
      setGhostFadingOut(true);
    }, 355);
    const cleanupTimer = window.setTimeout(() => {
      ro?.disconnect();
      setSemesterFlight(null);
      setGhostFadingOut(false);
    }, 490);

    flightTimersRef.current = [revealTimer, cleanupTimer];
    return () => {
      ro?.disconnect();
    };
  }, [semesterOnDashboard]);

  useEffect(() => clearFlightTimers, [clearFlightTimers]);

  const navItems = useMemo(() => (user ? getNavItems(user.role, t) : []), [user, t]);
  const commandNavItems = useMemo(() => [...navItems, getAccountNavItem(t)], [navItems, t]);

  useEffect(() => {
    if (!user) return;
    const isAllowed = section === "settings" || navItems.some((item) => item.id === section);
    if (!isAllowed) {
      setSection("dashboard");
    }
  }, [user, navItems, section, setSection]);

  useEffect(() => {
    const onHashChange = () => {
      setSectionState(getInitialSectionFromHash());
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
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
        {t("loadingApp")}
      </div>
    );
  }

  if (!user) return <LoginPage />;

  const renderContent = () => {
    if (section === "classrooms") {
      return <ClassroomsPage />;
    }
    const catalog = CATALOG_CONFIGS[section];
    if (catalog) {
      return <CatalogPage endpoint={catalog.endpoint} title={t(catalog.titleKey)} columns={catalog.columns} />;
    }

    switch (section) {
      case "dashboard":
        return (
          <DashboardPage
            onNavigate={(s) => setSection(s as SectionId)}
            semesterHiddenForFlight={semesterTargetHidden}
          />
        );
      case "schedule":
        return <SmartSchedulePage />;
      case "subjects":
        return <SubjectsPage onNavigate={(s) => setSection(s as SectionId)} />;
      case "users":
        return <UsersPage />;
      case "students":
        return <UsersPage roleFilter="STUDENT" />;
      case "teachers":
        return <UsersPage roleFilter="TEACHER" />;
      case "grades":
        return <GradesPage />;
      case "attendance":
        return <AttendancePage />;
      case "assignments":
        return <AssignmentsPage />;
      case "announcements":
        return <InboxPage initialTab="ANNOUNCEMENTS" />;
      case "notifications":
        return <InboxPage initialTab="NOTIFICATIONS" />;
      case "notes":
        return <NotesPage />;
      case "assistant":
        return (
          <AssistantPage
            messages={assistant.messages}
            busy={assistant.busy}
            onSend={assistant.sendMessage}
            onReset={assistant.resetChat}
            onNavigate={setSection}
          />
        );
      case "audit":
        return <AuditLogsPage />;
      case "settings":
        return <SettingsPage />;
      default:
        return (
          <DashboardPage
            onNavigate={(s) => setSection(s as SectionId)}
            semesterHiddenForFlight={semesterTargetHidden}
          />
        );
    }
  };

  const copyHandle = () => {
    navigator.clipboard?.writeText(user.username).catch(() => {});
    notify(`Логин ${user.username} скопирован`, "success");
  };

  const roleEyebrow =
    user.role === "STUDENT"
      ? "UNILINE / УМНОЕ РАСПИСАНИЕ СТУДЕНТА"
      : user.role === "TEACHER"
      ? "UNILINE / КАБИНЕТ ПРЕПОДАВАТЕЛЯ"
      : "UNILINE / ПАНЕЛЬ АДМИНИСТРАТОРА";

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <Sidebar
        user={user}
        navItems={navItems}
        section={section}
        collapsed={collapsed}
        onSelectSection={setSection}
        onToggleCollapsed={() => setCollapsed((c) => !c)}
        onLogout={logout}
        logoutLabel={t("logout")}
        hideSemesterCard={semesterOnDashboard}
        semesterHiddenForFlight={semesterTargetHidden}
      />

      <main className="mx-auto w-full max-w-[1320px] min-w-0 flex-1 space-y-5 overflow-x-clip px-4 py-4 sm:px-7 sm:py-5">
        <TopBar
          username={user.username}
          clock={clock}
          dark={dark}
          assistantActive={assistantDrawerOpen || section === "assistant"}
          onOpenAssistant={() => {
            if (section === "assistant") {
              setAssistantDrawerOpen(false);
            } else {
              setAssistantDrawerOpen((open) => !open);
            }
          }}
          onOpenCommandPalette={() => setCmdOpen(true)}
          onCopyHandle={copyHandle}
          onToggleTheme={toggleTheme}
          onOpenNotifications={() => setSection("notifications")}
        />

        <div key={section} ref={pageFlowRef} className="uni-page-flow space-y-5">
          {!(hasNotebookDashboard && section === "dashboard") &&
            !CATALOG_CONFIGS[section] &&
            section !== "grades" &&
            section !== "schedule" &&
            section !== "subjects" &&
            section !== "attendance" &&
            section !== "assignments" &&
            section !== "notifications" &&
            section !== "announcements" &&
            section !== "notes" &&
            section !== "assistant" &&
            section !== "settings" && (
            <div className="pt-1">
              <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
                {roleEyebrow}
              </div>
              <h1 className="mt-1 font-display text-3xl font-extrabold tracking-tight text-[var(--text)]">
                {navItems.find((n) => n.id === section)?.label || "UniLine"}
              </h1>
              <p className="mt-0.5 text-xs text-[var(--muted)]">
                {user.faculty_name || user.department_name || "UniLine University Management System"}
              </p>
            </div>
          )}

          {renderContent()}
        </div>
      </main>

      <CommandPalette
        open={cmdOpen}
        navItems={commandNavItems}
        onClose={() => setCmdOpen(false)}
        onSelect={setSection}
      />

      <AssistantDrawer
        open={assistantDrawerOpen}
        messages={assistant.messages}
        busy={assistant.busy}
        onClose={() => setAssistantDrawerOpen(false)}
        onSend={assistant.sendMessage}
        onOpenFullPage={() => {
          setAssistantDrawerOpen(false);
          setSection("assistant");
        }}
        onNavigate={setSection}
      />

      {semesterFlight && (
        <SemesterFlightGhost
          flight={semesterFlight}
          ghostRef={ghostRef}
          fadingOut={ghostFadingOut}
        />
      )}
    </div>
  );
};
