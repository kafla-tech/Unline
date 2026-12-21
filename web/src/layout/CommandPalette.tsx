import React, { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { useApp } from "../contexts/AppContext";
import type { NavItem, SectionId } from "../config/navigation";

interface CommandPaletteProps {
  open: boolean;
  navItems: NavItem[];
  onClose: () => void;
  onSelect: (section: SectionId) => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({ open, navItems, onClose, onSelect }) => {
  const { t } = useApp();
  const [query, setQuery] = useState("");

  const filtered = useMemo(
    () => navItems.filter((n) => n.label.toLowerCase().includes(query.trim().toLowerCase())),
    [navItems, query]
  );

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 px-4 pt-24 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
          setQuery("");
        }
      }}
    >
      <div className="uni-card w-full max-w-lg overflow-hidden">
        <div className="flex items-center gap-3 border-b border-[var(--border)] px-4 py-3">
          <Search className="h-4 w-4 text-[var(--muted)]" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("cmdPlaceholder")}
            className="w-full bg-transparent text-sm text-[var(--text)] outline-none placeholder:text-[var(--muted)]"
          />
          <span className="uni-secondary rounded px-1.5 py-0.5 text-[10px] font-bold text-[var(--muted)]">ESC</span>
        </div>
        <div className="max-h-72 space-y-1 overflow-y-auto p-2">
          {filtered.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onSelect(item.id);
                  onClose();
                  setQuery("");
                }}
                className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-xs font-bold text-[var(--text)] transition hover:bg-[var(--rose-bg)]"
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 text-[var(--muted)]" /> {item.label}
                </span>
                <span className="text-[10px] text-[var(--muted)]">{t("goArrow")}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
