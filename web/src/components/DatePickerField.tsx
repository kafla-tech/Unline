import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import { useApp } from "../contexts/AppContext";
import { getDateLocale } from "../i18n/translations";

interface DatePickerFieldProps {
  value: string; // YYYY-MM-DD
  onChange: (nextIsoDate: string) => void;
  className?: string;
  align?: "left" | "right";
  compact?: boolean;
}

function parseIsoDate(iso: string): Date {
  const m = iso?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) {
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export const DatePickerField: React.FC<DatePickerFieldProps> = ({
  value,
  onChange,
  className = "",
  align = "left",
  compact = false,
}) => {
  const { lang, t } = useApp();
  const locale = getDateLocale(lang);

  const selectedDate = useMemo(() => parseIsoDate(value), [value]);
  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(() => selectedDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(() => selectedDate.getMonth());
  const [pos, setPos] = useState<{ top?: number; bottom?: number; left: number; openUp: boolean } | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  const POPOVER_W = 268;
  const POPOVER_EST_H = 340;

  const updatePosition = useCallback(() => {
    const btn = triggerRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 10;

    const spaceBelow = vh - rect.bottom - margin;
    const spaceAbove = rect.top - margin;
    const openUp = spaceBelow < POPOVER_EST_H && spaceAbove > spaceBelow;

    let left = align === "right" ? rect.right - POPOVER_W : rect.left;
    left = Math.max(margin, Math.min(left, vw - POPOVER_W - margin));

    if (openUp) {
      setPos({ bottom: Math.max(margin, vh - rect.top + 8), left, openUp: true });
    } else {
      setPos({ top: Math.max(margin, rect.bottom + 8), left, openUp: false });
    }
  }, [align]);

  useEffect(() => {
    if (open) {
      setViewYear(selectedDate.getFullYear());
      setViewMonth(selectedDate.getMonth());
    }
  }, [open, selectedDate]);

  useLayoutEffect(() => {
    if (!open) {
      setPos(null);
      return;
    }
    updatePosition();
    window.addEventListener("scroll", updatePosition, true);
    window.addEventListener("resize", updatePosition);
    return () => {
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
    };
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || popoverRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const weekdayHeaders = useMemo(() => {
    const sunShort = lang === "kk" ? "Жс" : lang === "en" ? "Sun" : "Вс";
    return [t("mon"), t("tue"), t("wed"), t("thu"), t("fri"), t("sat"), sunShort];
  }, [lang, t]);

  const todayIso = toIsoDate(new Date());

  const calendarCells = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    const startOffset = (firstOfMonth.getDay() + 6) % 7; // Monday = 0
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const prevMonthLastDay = new Date(viewYear, viewMonth, 0).getDate();

    const cells: Array<{ date: Date; iso: string; inMonth: boolean }> = [];

    for (let i = startOffset - 1; i >= 0; i--) {
      const d = new Date(viewYear, viewMonth - 1, prevMonthLastDay - i);
      cells.push({ date: d, iso: toIsoDate(d), inMonth: false });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(viewYear, viewMonth, day);
      cells.push({ date: d, iso: toIsoDate(d), inMonth: true });
    }
    while (cells.length < 42) {
      const nextDay = cells.length - (startOffset + daysInMonth) + 1;
      const d = new Date(viewYear, viewMonth + 1, nextDay);
      cells.push({ date: d, iso: toIsoDate(d), inMonth: false });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const monthHeading = useMemo(() => {
    const raw = new Date(viewYear, viewMonth, 1).toLocaleDateString(locale, {
      month: "long",
      year: "numeric",
    });
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  }, [viewYear, viewMonth, locale]);

  const displayLabel = useMemo(
    () =>
      selectedDate.toLocaleDateString(locale, {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
    [selectedDate, locale],
  );

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const pickDate = (d: Date) => {
    onChange(toIsoDate(d));
    setOpen(false);
  };

  const todayLabel = lang === "kk" ? "Бүгін" : lang === "en" ? "Today" : "Сегодня";
  const weekLabel = lang === "kk" ? "+7 күн" : lang === "en" ? "+7 days" : "+7 дн.";

  const popoverNode =
    open && pos
      ? createPortal(
          <div
            ref={popoverRef}
            className="uni-popover-enter fixed z-[120] w-[268px] rounded-2xl border border-[var(--border-strong)] bg-[var(--card)] p-3.5 shadow-[0_18px_42px_rgba(0,0,0,0.38)]"
            style={{
              left: `${pos.left}px`,
              top: pos.top !== undefined ? `${pos.top}px` : undefined,
              bottom: pos.bottom !== undefined ? `${pos.bottom}px` : undefined,
              transformOrigin: pos.openUp ? "bottom left" : "top left",
            }}
          >
            {/* Month Header */}
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="font-display text-xs font-extrabold text-[var(--text)]">{monthHeading}</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--secondary)] text-[var(--muted)] transition hover:border-[var(--border-strong)] hover:text-[var(--text)]"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--secondary)] text-[var(--muted)] transition hover:border-[var(--border-strong)] hover:text-[var(--text)]"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Weekday Row */}
            <div className="mb-1.5 grid grid-cols-7 text-center text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
              {weekdayHeaders.map((w) => (
                <div key={w} className="py-1">
                  {w}
                </div>
              ))}
            </div>

            {/* Days Grid */}
            <div className="grid grid-cols-7 gap-0.5 text-center">
              {calendarCells.map((cell) => {
                const isSelected = cell.iso === value;
                const isToday = cell.iso === todayIso;
                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() => pickDate(cell.date)}
                    className={`flex h-8 w-full items-center justify-center rounded-lg font-mono text-xs tabular-nums transition ${
                      isSelected
                        ? "bg-[var(--tea)] font-extrabold text-[var(--tea-text)]"
                        : isToday
                        ? "border border-[var(--rose-border)] bg-[var(--rose-bg)] font-extrabold text-[var(--text)]"
                        : cell.inMonth
                        ? "font-medium text-[var(--text)] hover:bg-[var(--secondary)]"
                        : "text-[var(--muted)]/45 hover:bg-[var(--secondary)]/60"
                    }`}
                  >
                    {cell.date.getDate()}
                  </button>
                );
              })}
            </div>

            {/* Quick Shortcuts Footer */}
            <div className="mt-3 flex items-center justify-between border-t border-dashed border-[var(--border-strong)] pt-2.5 text-[11px]">
              <button
                type="button"
                onClick={() => pickDate(new Date())}
                className="font-bold text-[var(--muted)] transition hover:text-[var(--text)]"
              >
                {todayLabel}
              </button>
              <button
                type="button"
                onClick={() => pickDate(new Date(Date.now() + 7 * 86400000))}
                className="rounded-md bg-[var(--rose-bg)] px-2 py-0.5 font-bold text-[var(--text)] transition hover:opacity-85"
              >
                {weekLabel}
              </button>
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <div className={`relative ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`uni-input flex w-full items-center justify-between gap-2 text-left text-xs font-semibold transition hover:border-[var(--border-strong)] ${
          compact ? "px-2.5 py-1.5" : "px-3 py-2"
        } ${open ? "border-[var(--plum-soft)] ring-2 ring-[var(--rose-bg)]" : ""}`}
      >
        <span className="truncate font-mono tabular-nums text-[var(--text)]">{displayLabel}</span>
        <Calendar className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]" />
      </button>

      {popoverNode}
    </div>
  );
};
