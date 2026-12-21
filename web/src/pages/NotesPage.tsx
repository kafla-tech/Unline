import React, { useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";
import { useApp } from "../contexts/AppContext";
import { getDateLocale, type Lang } from "../i18n/translations";
import { academicService, getErrorMessage } from "../services";
import type { PersonalNoteItem } from "../types";

type NoteFilter = "ALL" | "ACTIVE" | "DONE";

function formatNoteDate(iso: string | undefined, lang: Lang): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(getDateLocale(lang), { day: "2-digit", month: "short" });
}

export const NotesPage: React.FC = () => {
  const { notify, t, lang } = useApp();
  const [notes, setNotes] = useState<PersonalNoteItem[]>([]);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState<NoteFilter>("ALL");
  const [search, setSearch] = useState("");

  const load = () => academicService.getNotes().then(setNotes).catch(() => {});

  useEffect(() => {
    load();
  }, []);

  const counts = useMemo(
    () => ({
      all: notes.length,
      active: notes.filter((n) => !n.is_completed).length,
      done: notes.filter((n) => n.is_completed).length,
    }),
    [notes]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes.filter((n) => {
      if (filter === "ACTIVE" && n.is_completed) return false;
      if (filter === "DONE" && !n.is_completed) return false;
      if (q) {
        return `${n.title} ${n.content || ""}`.toLowerCase().includes(q);
      }
      return true;
    });
  }, [notes, filter, search]);

  const createNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
    try {
      await academicService.createNote({ title: title.trim(), content: content.trim() });
      setTitle("");
      setContent("");
      notify("Личная заметка сохранена", "success");
      load();
    } catch (err: unknown) {
      notify(getErrorMessage(err, "Ошибка создания заметки"), "error");
    } finally {
      setSaving(false);
    }
  };

  const toggleDone = async (n: PersonalNoteItem) => {
    try {
      await academicService.updateNote(n.id, { is_completed: !n.is_completed });
      load();
    } catch (err: unknown) {
      notify(getErrorMessage(err, "Ошибка обновления заметки"), "error");
    }
  };

  const remove = async (id: string) => {
    try {
      await academicService.deleteNote(id);
      load();
    } catch (err: unknown) {
      notify(getErrorMessage(err, "Ошибка удаления заметки"), "error");
    }
  };

  const filterTabs: Array<{ id: NoteFilter; label: string }> = [
    { id: "ALL", label: `${t("all")} (${counts.all})` },
    { id: "ACTIVE", label: `${t("tabActive")} (${counts.active})` },
    { id: "DONE", label: `${t("tabDone")} (${counts.done})` },
  ];

  const isFiltered = search.trim().length > 0 || filter !== "ALL";

  return (
    <div className="space-y-5 pt-1">
      {/* Warm Notebook Masthead */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-end gap-4">
          <div className="font-display text-5xl font-extrabold leading-none tabular-nums tracking-tighter text-[var(--text)]">
            {counts.active}
          </div>
          <div className="pb-0.5">
            <div className="font-display text-base font-extrabold leading-tight text-[var(--text)]">
              {t("notes")}
            </div>
            <div className="mt-0.5 text-xs tabular-nums text-[var(--muted)]">
              {t("privateSectionSub")} · {t("activeNotesCount")}: {counts.active}
            </div>
          </div>
        </div>

        {/* Clean Wrapped Filter Tabs — Zero Scrollbars, Always Highlighted */}
        <div className="flex flex-wrap items-center gap-1 border-b border-[var(--border)]">
          {filterTabs.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id)}
                className={`border-b-2 px-3 py-2 text-xs transition ${
                  active
                    ? "rounded-t-lg border-[var(--text)] bg-[var(--rose-bg)] font-extrabold text-[var(--text)]"
                    : "border-transparent font-medium text-[var(--muted)] hover:text-[var(--text)]"
                }`}
              >
                {tab.label}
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
            placeholder={t("searchNotesPlaceholder")}
            className="min-w-0 flex-1 bg-transparent text-xs text-[var(--text)] outline-none placeholder:text-[var(--muted)]"
          />
          {search.trim() && (
            <button
              onClick={() => setSearch("")}
              className="text-xs font-semibold text-[var(--muted)] transition hover:text-[var(--text)]"
            >
              {t("reset")}
            </button>
          )}
        </div>
        <span className="text-xs font-semibold text-[var(--mint)]">{t("isolatedByAccount")}</span>
      </div>

      {/* Main 8+4 Split: Notes Sheet (Left) + New Note Margin Card (Right) */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-6 lg:col-span-8">
          <div className="mb-4 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
              {t("notesHeading")}
            </span>
            <span className="text-xs tabular-nums text-[var(--muted)]">{filtered.length} {t("entriesWord")}</span>
          </div>

          {filtered.length === 0 ? (
            <div className="py-12 text-center">
              <div className="font-display text-base font-extrabold text-[var(--text)]">
                {isFiltered ? t("noNotesFound") : t("notesEmptyTitle")}
              </div>
              <p className="mt-1 text-xs text-[var(--muted)]">
                {isFiltered ? t("noGradesFiltered") : t("notesEmptySub")}
              </p>
              {isFiltered && (
                <button
                  onClick={() => {
                    setSearch("");
                    setFilter("ALL");
                  }}
                  className="mt-4 border-b border-[var(--text)] pb-0.5 text-xs font-bold text-[var(--text)]"
                >
                  {t("resetFilters")}
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-dashed divide-[var(--border-strong)]">
              {filtered.map((n) => (
                <div
                  key={n.id}
                  className="flex items-start justify-between gap-4 py-3.5 first:pt-0 last:pb-0"
                >
                  <button
                    type="button"
                    onClick={() => toggleDone(n)}
                    className="group flex min-w-0 flex-1 items-start gap-3.5 text-left transition"
                  >
                    <span
                      className="mt-0.5 shrink-0 font-mono text-sm"
                      style={{ color: n.is_completed ? "var(--mint)" : "var(--muted)" }}
                    >
                      {n.is_completed ? "—" : "○"}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div
                        className={`text-sm font-bold leading-snug text-[var(--text)] ${
                          n.is_completed ? "line-through opacity-55" : "group-hover:underline"
                        }`}
                      >
                        {n.title}
                      </div>
                      {n.content && (
                        <p
                          className={`mt-1 text-xs leading-relaxed text-[var(--muted)] ${
                            n.is_completed ? "opacity-45" : ""
                          }`}
                        >
                          {n.content}
                        </p>
                      )}
                    </div>
                  </button>

                  <div className="flex shrink-0 items-center gap-3 pt-0.5">
                    {n.created_at && (
                      <span className="font-mono text-xs tabular-nums text-[var(--muted)]">
                        {formatNoteDate(n.created_at, lang)}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => remove(n.id)}
                      title={t("delete")}
                      className="text-[var(--coral)] opacity-55 transition hover:opacity-100"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right 4 Cols: Sticky New Note Margin Card */}
        <div className="lg:sticky lg:top-5 lg:col-span-4">
          <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--card)]">
            <div className="bg-[var(--hero-bg)] px-5 py-4 text-[var(--hero-text)]">
              <div className="font-mono text-[11px] uppercase tracking-wider text-[var(--hero-muted)]">
                {t("newNoteTag")}
              </div>
              <h2 className="mt-1 font-display text-base font-extrabold leading-snug text-[var(--hero-text)]">
                {t("addNoteBtn")}
              </h2>
            </div>

            <div className="space-y-4 p-5 text-xs">
              <form onSubmit={createNote} className="space-y-3.5">
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t("noteTitlePlaceholder")}
                  className="w-full border-b border-[var(--text)] bg-transparent pb-1.5 text-xs font-bold text-[var(--text)] outline-none placeholder:text-[var(--muted)]"
                />
                <textarea
                  rows={3}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder={t("noteContentPlaceholder")}
                  className="w-full resize-none border-b border-[var(--border-strong)] bg-transparent pb-1.5 text-xs text-[var(--text)] outline-none placeholder:text-[var(--muted)]"
                />
                <button
                  type="submit"
                  disabled={saving || !title.trim()}
                  className="uni-btn-tea w-full rounded-lg py-2.5 text-xs font-extrabold disabled:opacity-50"
                >
                  {saving ? t("saving") : t("saveNoteBtn")}
                </button>
              </form>

              <div className="space-y-1.5 border-t border-dashed border-[var(--border-strong)] pt-3.5">
                <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--muted)]">
                  {t("privacyNotesTitle")}
                </div>
                <p className="leading-relaxed text-[var(--muted)]">
                  {t("privacyNotesDesc")}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
