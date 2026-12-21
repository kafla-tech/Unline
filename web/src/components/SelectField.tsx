import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";

export interface SelectOption {
  value: string;
  label: string;
  meta?: string;
}

interface SelectFieldProps {
  value: string;
  options: SelectOption[];
  onChange: (nextValue: string) => void;
  placeholder?: string;
  className?: string;
  align?: "left" | "right";
  compact?: boolean;
  /** When true (default), renders a clean read-only badge if options.length === 1 */
  staticWhenSingle?: boolean;
}

export const SelectField: React.FC<SelectFieldProps> = ({
  value,
  options,
  onChange,
  placeholder = "—",
  className = "",
  align = "left",
  compact = false,
  staticWhenSingle = true,
}) => {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top?: number; bottom?: number; left: number; width: number; openUp: boolean } | null>(
    null,
  );
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const selected = options.find((o) => o.value === value) || options[0] || null;

  const updatePosition = useCallback(() => {
    const btn = triggerRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 10;
    const width = Math.max(rect.width, 190);
    const estH = Math.min(options.length * 38 + 16, 260);

    const spaceBelow = vh - rect.bottom - margin;
    const spaceAbove = rect.top - margin;
    const openUp = spaceBelow < estH && spaceAbove > spaceBelow;

    let left = align === "right" ? rect.right - width : rect.left;
    left = Math.max(margin, Math.min(left, vw - width - margin));

    if (openUp) {
      setPos({ bottom: Math.max(margin, vh - rect.top + 6), left, width, openUp: true });
    } else {
      setPos({ top: Math.max(margin, rect.bottom + 6), left, width, openUp: false });
    }
  }, [align, options.length]);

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
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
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

  if (staticWhenSingle && options.length === 1) {
    const only = options[0];
    return (
      <div
        className={`flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--secondary)] text-xs font-bold text-[var(--text)] ${
          compact ? "px-3 py-1.5" : "px-3 py-2"
        } ${className}`}
      >
        <span className="truncate">{only.label}</span>
        {only.meta && <span className="shrink-0 font-mono text-[10px] text-[var(--muted)]">{only.meta}</span>}
      </div>
    );
  }

  const menuNode =
    open && pos
      ? createPortal(
          <div
            ref={menuRef}
            role="listbox"
            className="uni-popover-enter fixed z-[130] max-h-[260px] overflow-y-auto rounded-xl border border-[var(--border-strong)] bg-[var(--card)] p-1.5 shadow-[0_16px_38px_rgba(0,0,0,0.34)]"
            style={{
              left: `${pos.left}px`,
              top: pos.top !== undefined ? `${pos.top}px` : undefined,
              bottom: pos.bottom !== undefined ? `${pos.bottom}px` : undefined,
              width: `${pos.width}px`,
              transformOrigin: pos.openUp ? "bottom left" : "top left",
            }}
          >
            {options.map((opt) => {
              const isSel = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSel}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition ${
                    isSel
                      ? "bg-[var(--rose-bg)] font-extrabold text-[var(--text)]"
                      : "font-medium text-[var(--text)] hover:bg-[var(--secondary)]"
                  }`}
                >
                  <span className="min-w-0 flex-1 truncate">{opt.label}</span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    {opt.meta && <span className="font-mono text-[10px] text-[var(--muted)]">{opt.meta}</span>}
                    {isSel && <Check className="h-3.5 w-3.5 text-[var(--tea-accent)]" />}
                  </span>
                </button>
              );
            })}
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
        className={`uni-input flex w-full items-center justify-between gap-2 text-left text-xs font-bold transition hover:border-[var(--border-strong)] ${
          compact ? "px-3 py-1.5" : "px-3 py-2"
        } ${open ? "border-[var(--plum-soft)] ring-2 ring-[var(--rose-bg)]" : ""}`}
      >
        <span className="min-w-0 flex-1 truncate text-[var(--text)]">{selected?.label || placeholder}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-[var(--muted)] transition-transform duration-150 ${
            open ? "rotate-180 text-[var(--text)]" : ""
          }`}
        />
      </button>
      {menuNode}
    </div>
  );
};
