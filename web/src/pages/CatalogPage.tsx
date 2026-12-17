import React, { useEffect, useMemo, useState } from "react";
import { useApp } from "../contexts/AppContext";
import {
  localizeBuilding,
  localizeOrgName,
  localizeRoomType,
  localizeSeedText,
  localizeSubject,
} from "../i18n/academic";
import { universityService } from "../services";
import type { CatalogColumn } from "../config/navigation";

interface CatalogPageProps {
  endpoint: string;
  title: string;
  columns: CatalogColumn[];
}

export const CatalogPage: React.FC<CatalogPageProps> = ({ endpoint, title, columns }) => {
  const { t, lang } = useApp();

  const formatCell = (key: string, val: unknown): string => {
    if (val === null || val === undefined || val === "") return "—";
    const s = String(val);
    if (key === "building") return localizeBuilding(s, lang);
    if (key === "classroom_type") return localizeRoomType(s, lang);
    if (key === "faculty_name" || key === "department_name" || key === "specialty_name") {
      return localizeOrgName(s, lang);
    }
    if (key === "position") return localizeSeedText(s, lang);
    if (key === "name") {
      const subj = localizeSubject(s, lang);
      if (subj !== s) return subj;
      const org = localizeOrgName(s, lang);
      if (org !== s) return org;
    }
    return s;
  };
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<"sheet" | "table">("sheet");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setSearch("");
    setSelectedKey(null);
    universityService
      .getCatalog<Record<string, unknown>>(endpoint)
      .then((d) => {
        if (!active) return;
        setRows(d);
        if (d.length > 0) setSelectedKey(String(d[0].id ?? 0));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [endpoint]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      columns.some((c) => {
        const raw = String(r[c.key] ?? "").toLowerCase();
        const loc = formatCell(c.key, r[c.key]).toLowerCase();
        return raw.includes(q) || loc.includes(q);
      }),
    );
  }, [rows, columns, search, lang]);

  useEffect(() => {
    if (filteredRows.length === 0) {
      setSelectedKey(null);
      return;
    }
    const stillExists = filteredRows.some((r, idx) => String(r.id ?? idx) === selectedKey);
    if (!stillExists) {
      setSelectedKey(String(filteredRows[0].id ?? 0));
    }
  }, [filteredRows, selectedKey]);

  const selectedRow = useMemo(
    () => filteredRows.find((r, idx) => String(r.id ?? idx) === selectedKey) || filteredRows[0] || null,
    [filteredRows, selectedKey],
  );

  const primaryCol = columns[0];
  const secondaryCol = columns[1];

  return (
    <div className="space-y-5 pt-1">
      {/* Warm Notebook Masthead */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-end gap-4">
          <div className="font-display text-5xl font-extrabold leading-none tabular-nums tracking-tighter text-[var(--text)]">
            {rows.length}
          </div>
          <div className="pb-0.5">
            <div className="font-display text-base font-extrabold leading-tight text-[var(--text)]">{title}</div>
            <div className="mt-0.5 text-xs text-[var(--muted)]">UniLine · {t("semesterFall")}</div>
          </div>
        </div>

        {/* Quiet Sheet / Table Toggle */}
        <div className="flex items-center gap-1 border-b border-[var(--border)]">
          {(
            [
              { id: "sheet", label: t("lineMode") },
              { id: "table", label: t("tableMode") },
            ] as const
          ).map((mode) => {
            const active = viewMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => setViewMode(mode.id)}
                className={`border-b-2 px-3 py-2 text-xs transition ${
                  active
                    ? "rounded-t-lg border-[var(--text)] bg-[var(--rose-bg)] font-extrabold text-[var(--text)]"
                    : "border-transparent font-medium text-[var(--muted)] hover:text-[var(--text)]"
                }`}
              >
                {mode.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Quiet Underlined Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
        <div className="flex min-w-[220px] flex-1 items-center gap-2">
          <span className="text-xs font-semibold text-[var(--muted)]">{t("searchLabel")}</span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("search")}
            className="min-w-0 flex-1 bg-transparent text-xs text-[var(--text)] outline-none placeholder:text-[var(--muted)]"
          />
          {search.trim() && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="text-xs font-semibold text-[var(--muted)] transition hover:text-[var(--text)]"
            >
              {t("reset")}
            </button>
          )}
        </div>
        <span className="text-xs tabular-nums text-[var(--muted)]">
          {t("shownOf")}: <b className="text-[var(--text)]">{filteredRows.length}</b> {t("ofWord")} {rows.length}
        </span>
      </div>

      {viewMode === "table" ? (
        <div className="overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--card)]">
          <table className="uni-table">
            <thead>
              <tr>
                {columns.map((c) => (
                  <th key={c.key}>{c.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((r, i) => (
                <tr key={String(r.id ?? i)}>
                  {columns.map((c) => (
                    <td key={c.key} className="font-medium">
                      {formatCell(c.key, r[c.key])}
                    </td>
                  ))}
                </tr>
              ))}
              {filteredRows.length === 0 && (
                <tr>
                  <td colSpan={columns.length} className="py-10 text-center text-xs text-[var(--muted)]">
                    {t("noMatchesSub")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      ) : (
        /* Main 8+4 Split: Paper List (Left) + Sticky Margin Passport (Right) */
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-6 lg:col-span-8">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
                {title}
              </span>
              <span className="text-xs text-[var(--muted)]">{filteredRows.length} {t("entriesWord")}</span>
            </div>

            {filteredRows.length === 0 ? (
              <div className="py-12 text-center">
                <div className="font-display text-base font-extrabold text-[var(--text)]">{t("noRecordsFound")}</div>
                <p className="mt-1 text-xs text-[var(--muted)]">{t("noMatchesSub")}</p>
              </div>
            ) : (
              <div className="divide-y divide-dashed divide-[var(--border-strong)]">
                {filteredRows.map((r, idx) => {
                  const key = String(r.id ?? idx);
                  const active = key === String(selectedRow?.id ?? "");
                  const primaryText = primaryCol ? formatCell(primaryCol.key, r[primaryCol.key]) : "—";
                  const secondaryText = secondaryCol ? formatCell(secondaryCol.key, r[secondaryCol.key]) : "";
                  const trailingCol = columns.length > 2 ? columns[columns.length - 1] : null;
                  const trailingText = trailingCol ? formatCell(trailingCol.key, r[trailingCol.key]) : "";

                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSelectedKey(key)}
                      className="flex w-full items-center justify-between gap-4 py-3 text-left transition hover:opacity-85"
                    >
                      <div className="min-w-0">
                        <span
                          className={`inline-block text-sm font-bold text-[var(--text)] ${
                            active ? "-mx-1.5 rounded bg-[var(--rose-bg)] px-1.5 py-0.5 font-extrabold" : ""
                          }`}
                        >
                          {primaryText}
                        </span>
                        {secondaryText && (
                          <div className="mt-0.5 truncate text-xs text-[var(--muted)]">{secondaryText}</div>
                        )}
                      </div>
                      {trailingCol && (
                        <div className="shrink-0 text-right font-mono text-xs text-[var(--muted)]">
                          <span className="font-bold text-[var(--text)]">{trailingText}</span>{" "}
                          <span className="hidden sm:inline">{trailingCol.label.toLowerCase()}</span>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right 4 Cols: Sticky Margin Passport */}
          <div className="lg:sticky lg:top-5 lg:col-span-4">
            <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--card)]">
              <div className="bg-[var(--hero-bg)] px-5 py-4 text-[var(--hero-text)]">
                <div className="font-mono text-[10px] uppercase tracking-widest text-[var(--hero-muted)]">
                  {title.toUpperCase()}
                </div>
                <div className="mt-1 font-display text-base font-extrabold text-[var(--hero-text)]">
                  {selectedRow && primaryCol ? formatCell(primaryCol.key, selectedRow[primaryCol.key]) : "—"}
                </div>
                {selectedRow && secondaryCol && (
                  <div className="mt-0.5 text-xs text-[var(--hero-muted)]">
                    {formatCell(secondaryCol.key, selectedRow[secondaryCol.key])}
                  </div>
                )}
              </div>

              <div className="p-5 text-xs">
                {selectedRow ? (
                  <div className="divide-y divide-dashed divide-[var(--border-strong)]">
                    {columns.map((c) => (
                      <div key={c.key} className="flex items-baseline justify-between gap-3 py-2 first:pt-0 last:pb-0">
                        <span className="text-[var(--muted)]">{c.label}</span>
                        <span className="text-right font-bold text-[var(--text)]">
                          {formatCell(c.key, selectedRow[c.key])}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[var(--muted)]">{t("noRecordsFound")}</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
