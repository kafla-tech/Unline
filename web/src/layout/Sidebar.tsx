import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronRight, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { UniLineLogo } from "../components/UniLineBrand";
import { SemesterProgressCard } from "../components/SemesterProgressCard";
import { useApp } from "../contexts/AppContext";
import type { NavItem, SectionId } from "../config/navigation";
import type { AuthUser } from "../types";

interface SidebarProps {
  user: AuthUser;
  navItems: NavItem[];
  section: SectionId;
  collapsed: boolean;
  onSelectSection: (section: SectionId) => void;
  onToggleCollapsed: () => void;
  onLogout?: () => void;
  logoutLabel?: string;
  hideSemesterCard?: boolean;
  semesterHiddenForFlight?: boolean;
}

function getUserInitials(user: AuthUser): string {
  const raw = (user.profile?.full_name || user.username || "U").trim();
  const parts = raw.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return raw.slice(0, 2).toUpperCase();
}

interface PillRect {
  top: number;
  left: number;
  width: number;
  height: number;
  visible: boolean;
}

const INITIAL_PILL: PillRect = { top: 0, left: 0, width: 0, height: 0, visible: false };

export const Sidebar: React.FC<SidebarProps> = ({
  user,
  navItems,
  section,
  collapsed,
  onSelectSection,
  onToggleCollapsed,
  onLogout,
  logoutLabel,
  hideSemesterCard = false,
  semesterHiddenForFlight = false,
}) => {
  const { t } = useApp();
  const navRef = useRef<HTMLElement | null>(null);
  const btnRefs = useRef<Partial<Record<SectionId, HTMLButtonElement | null>>>({});
  const hasMeasuredRef = useRef(false);

  const [activePill, setActivePill] = useState<PillRect>(INITIAL_PILL);
  const [animateActive, setAnimateActive] = useState(false);
  const [hoverPill, setHoverPill] = useState<PillRect>(INITIAL_PILL);

  const measureButton = useCallback((id: SectionId): PillRect | null => {
    const btn = btnRefs.current[id];
    if (!btn) return null;
    return {
      top: btn.offsetTop,
      left: btn.offsetLeft,
      width: btn.offsetWidth,
      height: btn.offsetHeight,
      visible: true,
    };
  }, []);

  const syncActivePill = useCallback(
    (animate: boolean) => {
      const rect = measureButton(section);
      if (!rect) {
        setActivePill((prev) => (prev.visible ? { ...prev, visible: false } : prev));
        return;
      }
      setAnimateActive(animate);
      setActivePill(rect);
    },
    [measureButton, section],
  );

  // Measure active pill on section change (animate only after initial mount)
  useLayoutEffect(() => {
    const shouldAnimate = hasMeasuredRef.current;
    syncActivePill(shouldAnimate);
    hasMeasuredRef.current = true;
  }, [section, navItems, syncActivePill]);

  // Re-sync instantly when sidebar collapses/expands or resizes
  useLayoutEffect(() => {
    setHoverPill((prev) => (prev.visible ? { ...prev, visible: false } : prev));
    syncActivePill(false);
    const frame = requestAnimationFrame(() => syncActivePill(false));
    return () => cancelAnimationFrame(frame);
  }, [collapsed, syncActivePill]);

  useEffect(() => {
    const navEl = navRef.current;
    if (!navEl) return;
    const onResize = () => syncActivePill(false);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(onResize) : null;
    ro?.observe(navEl);
    window.addEventListener("resize", onResize);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", onResize);
    };
  }, [syncActivePill]);

  const handleHover = (id: SectionId) => {
    const rect = measureButton(id);
    if (rect) {
      setHoverPill(rect);
    }
  };

  const clearHover = () => {
    setHoverPill((prev) => (prev.visible ? { ...prev, visible: false } : prev));
  };

  return (
    <aside
      className={`flex shrink-0 flex-row items-center gap-1.5 overflow-x-auto border-b border-[var(--border)] bg-[var(--sidebar)] p-2.5 transition-all lg:sticky lg:top-0 lg:h-screen lg:flex-col lg:items-stretch lg:overflow-visible lg:border-b-0 lg:border-r ${
        collapsed ? "lg:w-[76px] lg:items-center lg:px-2.5 lg:py-4" : "lg:w-[244px] lg:px-4 lg:py-5"
      }`}
    >
      {/* Brand + Collapse Toggle */}
      <div
        className={`hidden items-center lg:flex ${
          collapsed ? "w-full justify-center pb-3" : "justify-between pb-4"
        }`}
      >
        {!collapsed && (
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-9 w-9 items-center justify-center rounded-xl"
              style={{ backgroundColor: "var(--logo-box-bg)" }}
            >
              <UniLineLogo size={20} />
            </div>
            <div>
              <div className="font-display text-[15px] font-extrabold leading-tight text-[var(--text)]">UniLine</div>
              <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--muted)]">
                {t(`role${user.role}`)}
              </div>
            </div>
          </div>
        )}
        <button
          onClick={onToggleCollapsed}
          title={collapsed ? t("expandMenu") : t("collapseMenu")}
          className={`flex items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--secondary)] text-[var(--muted)] transition hover:border-[var(--border-strong)] hover:text-[var(--text)] ${
            collapsed ? "h-10 w-10" : "h-7 w-7"
          }`}
        >
          {collapsed ? <PanelLeftOpen className="h-3.5 w-3.5" /> : <PanelLeftClose className="h-3.5 w-3.5" />}
        </button>
      </div>

      {/* Navigation Items with Magnetic Hover & Sliding Active Pill */}
      <nav
        ref={navRef}
        onMouseLeave={clearHover}
        className={`relative flex flex-1 flex-row gap-1 lg:mt-1 lg:flex-col lg:overflow-y-auto ${
          collapsed ? "lg:items-center" : ""
        }`}
      >
        {/* Magnetic Hover Pill */}
        <span
          aria-hidden="true"
          className="uni-nav-hover-pill pointer-events-none absolute left-0 top-0 z-0 rounded-xl"
          style={{
            width: `${hoverPill.width}px`,
            height: `${hoverPill.height}px`,
            transform: `translate3d(${hoverPill.left}px, ${hoverPill.top}px, 0)`,
            opacity: hoverPill.visible ? 1 : 0,
          }}
        />

        {/* Sliding Active Dusty Rose Pill */}
        <span
          aria-hidden="true"
          className={`uni-nav-active-pill pointer-events-none absolute left-0 top-0 z-[1] rounded-xl ${
            animateActive ? "" : "no-motion"
          }`}
          style={{
            width: `${activePill.width}px`,
            height: `${activePill.height}px`,
            transform: `translate3d(${activePill.left}px, ${activePill.top}px, 0)`,
            opacity: activePill.visible ? 1 : 0,
          }}
        />

        {navItems.map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              ref={(el) => {
                btnRefs.current[item.id] = el;
              }}
              title={collapsed ? item.label : undefined}
              onClick={() => onSelectSection(item.id)}
              onMouseEnter={() => handleHover(item.id)}
              onFocus={() => handleHover(item.id)}
              onBlur={clearHover}
              className={`group relative z-10 flex shrink-0 items-center gap-3 rounded-xl text-[13px] transition-colors duration-150 active:scale-[0.985] ${
                collapsed ? "h-10 w-10 justify-center p-0" : "px-3 py-2"
              } ${
                active
                  ? "font-bold text-[var(--text)]"
                  : "font-medium text-[var(--muted)] hover:text-[var(--text)]"
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 transition-transform duration-150 ${
                  collapsed ? "" : "group-hover:translate-x-[1.5px]"
                } ${active ? "text-[var(--text)]" : "opacity-80"}`}
              />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </button>
          );
        })}
      </nav>

      {/* Semester Progress Mini-Widget (moves to Dashboard when on Dashboard) */}
      {!collapsed && !hideSemesterCard && (
        <SemesterProgressCard variant="sidebar" hiddenForFlight={semesterHiddenForFlight} />
      )}

      {/* Personal Cabinet / Account Footer */}
      <div className={`mt-3 shrink-0 lg:border-t lg:border-[var(--border)] lg:pt-3 ${collapsed ? "lg:w-full" : ""}`}>
        {collapsed ? (
          <button
            onClick={() => onSelectSection("settings")}
            title={user.role === "TEACHER" ? t("teacherCabinet") : t("personalCabinet")}
            className={`mx-auto flex h-10 w-10 items-center justify-center rounded-xl text-xs font-extrabold transition active:scale-95 ${
              section === "settings"
                ? "bg-[var(--rose-bg)] text-[var(--text)] ring-1 ring-[var(--border-strong)]"
                : "bg-[var(--secondary)] text-[var(--text)] hover:bg-[var(--rose-bg)]"
            }`}
          >
            {getUserInitials(user)}
          </button>
        ) : (
          <button
            onClick={() => onSelectSection("settings")}
            className={`group flex w-full items-center gap-2.5 rounded-xl border p-2 text-left transition active:scale-[0.985] ${
              section === "settings"
                ? "border-[var(--border-strong)] bg-[var(--rose-bg)] text-[var(--text)]"
                : "border-transparent hover:bg-[var(--nav-hover-pill)]"
            }`}
          >
            <div
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[11px] font-extrabold tracking-tight ${
                section === "settings"
                  ? "bg-[var(--card)] text-[var(--text)]"
                  : "bg-[var(--rose-bg)] text-[var(--text)]"
              }`}
            >
              {getUserInitials(user)}
            </div>
            <div className="hidden min-w-0 flex-1 lg:block">
              <div className="truncate text-xs font-extrabold text-[var(--text)]">
                {user.profile?.full_name || user.username}
              </div>
              <div className="truncate text-[10px] text-[var(--muted)]">
                {user.role === "TEACHER"
                  ? t("teacherCabinet")
                  : `${t("personalCabinet")}${user.group_name ? ` · ${user.group_name}` : ""}`}
              </div>
            </div>
            <ChevronRight className="hidden h-3.5 w-3.5 shrink-0 text-[var(--muted)] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[var(--text)] lg:block" />
          </button>
        )}
      </div>
    </aside>
  );
};
