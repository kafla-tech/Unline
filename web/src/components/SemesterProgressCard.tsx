import React, { useEffect, useState } from "react";
import { useApp } from "../contexts/AppContext";

export interface RectBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface SemesterFlightState {
  id: number;
  from: RectBox;
  to: RectBox;
  toDashboard: boolean;
}

interface SemesterProgressCardProps {
  variant: "sidebar" | "dashboard";
  hiddenForFlight?: boolean;
}

export const SemesterProgressCard: React.FC<SemesterProgressCardProps> = ({
  variant,
  hiddenForFlight = false,
}) => {
  const { t } = useApp();

  const milestones = [
    { key: "start", label: t("msStart"), done: true, pos: 0, align: "start" as const },
    { key: "mid1", label: t("msMid1"), done: true, pos: 34, align: "center" as const },
    { key: "mid2", label: t("msMid2"), done: true, pos: 56, align: "center" as const },
    { key: "now", label: t("msNow"), current: true, pos: 78, align: "center" as const },
    { key: "exams", label: t("msExams"), done: false, pos: 100, align: "end" as const },
  ];

  if (variant === "sidebar") {
    return (
      <div
        data-semester-card="sidebar"
        className={`mt-3 hidden rounded-xl border border-[var(--border)] bg-[var(--secondary)] p-3 transition-opacity duration-150 lg:block ${
          hiddenForFlight ? "opacity-0" : "opacity-100"
        }`}
      >
        <div className="flex items-center justify-between text-[11px] font-bold text-[var(--text)]">
          <span>{t("semesterFall")}</span>
          <span className="font-mono text-[var(--muted)]">78%</span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--border)]">
          <div className="h-full w-[78%] rounded-full bg-[var(--plum-soft)] dark:bg-[var(--rose)]" />
        </div>
        <div className="mt-1.5 text-[10px] text-[var(--muted)]">{t("semesterCompactSub")}</div>
      </div>
    );
  }

  return (
    <div
      data-semester-card="dashboard"
      className={`rounded-xl border border-[var(--border)] bg-[var(--card)] px-6 py-5 transition-opacity duration-150 ${
        hiddenForFlight ? "opacity-0" : "opacity-100"
      }`}
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
            {t("semesterHeader")}
          </div>
          <div className="mt-1 font-display text-lg font-extrabold tracking-tight text-[var(--text)]">
            {t("semesterFullSub")}
          </div>
        </div>
        <div className="flex items-baseline gap-2.5 tabular-nums">
          <span className="font-display text-2xl font-extrabold leading-none text-[var(--text)]">78%</span>
          <span className="text-xs text-[var(--muted)]">{t("weeksProgress")}</span>
        </div>
      </div>

      {/* Progress Track — Variant 2: Ink Diamond Pen Nib (45°) */}
      <div className="relative mt-5 h-1.5 overflow-visible rounded-full bg-[var(--border)]">
        <div className="h-full w-[78%] rounded-full bg-[var(--plum-soft)] dark:bg-[var(--rose)]" />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[2px] border-2 border-[var(--card)] bg-[var(--tea)]"
          style={{ left: "78%" }}
        />
      </div>

      {/* Crisp Hairline Tick Marks aligned above Milestones (Desktop / Tablet) */}
      <div className="relative mt-2 hidden h-10 text-[11px] sm:block">
        {milestones.map((m) => (
          <div
            key={m.key}
            className={`absolute top-0 flex flex-col ${
              m.align === "start"
                ? "left-0 items-start"
                : m.align === "end"
                ? "right-0 items-end"
                : "-translate-x-1/2 items-center"
            }`}
            style={m.align === "center" ? { left: `${m.pos}%` } : undefined}
          >
            <span
              aria-hidden="true"
              className={
                m.current
                  ? "h-2.5 w-[1.5px] bg-[var(--tea)]"
                  : "h-2 w-px bg-[var(--border-strong)]"
              }
            />
            <span
              className={
                m.current
                  ? "mt-1 whitespace-nowrap rounded-md bg-[var(--rose-bg)] px-2 py-0.5 font-bold text-[var(--text)]"
                  : m.done
                  ? "mt-1.5 whitespace-nowrap font-medium text-[var(--muted)]"
                  : "mt-1.5 whitespace-nowrap font-bold text-[var(--text)]"
              }
            >
              {m.done ? "✓ " : ""}
              {m.label}
            </span>
          </div>
        ))}
      </div>

      {/* Clean Wrapped Milestones Fallback for Narrow Mobile */}
      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 text-[11px] sm:hidden">
        {milestones.map((m) => (
          <span
            key={m.key}
            className={
              m.current
                ? "rounded bg-[var(--rose-bg)] px-2 py-0.5 font-bold text-[var(--text)]"
                : m.done
                ? "font-medium text-[var(--muted)]"
                : "font-semibold text-[var(--text)]"
            }
          >
            {m.done ? "✓ " : ""}
            {m.label}
          </span>
        ))}
      </div>
    </div>
  );
};

export const SemesterFlightGhost: React.FC<{
  flight: SemesterFlightState;
  ghostRef: React.RefObject<HTMLDivElement>;
  fadingOut?: boolean;
}> = ({ flight, ghostRef, fadingOut = false }) => {
  const { t } = useApp();
  const [landed, setLanded] = useState(false);

  useEffect(() => {
    setLanded(false);
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => setLanded(true));
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [flight.id]);

  const box = landed ? flight.to : flight.from;
  const expandedLook = landed ? flight.toDashboard : !flight.toDashboard;

  return (
    <div
      ref={ghostRef}
      aria-hidden="true"
      className="pointer-events-none fixed z-[70] overflow-hidden rounded-xl border border-[var(--border)]"
      style={{
        left: `${box.left}px`,
        top: `${box.top}px`,
        width: `${box.width}px`,
        height: `${box.height}px`,
        opacity: fadingOut ? 0 : 1,
        backgroundColor: expandedLook ? "var(--card)" : "var(--secondary)",
        boxShadow: landed ? "0 2px 10px rgba(0,0,0,0.06)" : "0 14px 32px rgba(0,0,0,0.2)",
        transition:
          "left 380ms cubic-bezier(0.22, 1, 0.36, 1), top 380ms cubic-bezier(0.22, 1, 0.36, 1), width 380ms cubic-bezier(0.22, 1, 0.36, 1), height 380ms cubic-bezier(0.22, 1, 0.36, 1), background-color 280ms ease, box-shadow 320ms ease, opacity 130ms ease",
        willChange: "left, top, width, height, opacity",
      }}
    >
      <div className={`flex h-full flex-col justify-center ${expandedLook ? "px-6 py-5" : "p-3"}`}>
        <div className="flex items-center justify-between gap-2 text-xs font-bold text-[var(--text)]">
          <span className="truncate">{expandedLook ? t("semesterHeader") : t("semesterFall")}</span>
          <span className="shrink-0 font-mono text-[var(--muted)]">78%</span>
        </div>
        <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-[var(--border)]">
          <div className="h-full w-[78%] rounded-full bg-[var(--plum-soft)] dark:bg-[var(--rose)]" />
        </div>
        <div className="mt-2 truncate text-[11px] text-[var(--muted)]">{t("semesterCompactSub")}</div>
      </div>
    </div>
  );
};
