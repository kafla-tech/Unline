import React, { useCallback, useEffect, useState } from "react";
import { useApp } from "../../contexts/AppContext";
import { academicService, getErrorMessage } from "../../services";
import type { PersonalNoteItem } from "../../types";

interface LessonQuickNoteBoxProps {
  templateId: string;
  subjectName: string;
}

export const LessonQuickNoteBox: React.FC<LessonQuickNoteBoxProps> = ({ templateId, subjectName }) => {
  const { notify, t } = useApp();
  const [notes, setNotes] = useState<PersonalNoteItem[]>([]);
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);

  const loadNotes = useCallback(() => {
    academicService
      .getNotes()
      .then((all) => {
        const matched = all.filter(
          (n) => n.schedule_template_id === templateId || n.title.toLowerCase().startsWith(subjectName.toLowerCase())
        );
        setNotes(matched);
      })
      .catch(() => {});
  }, [templateId, subjectName]);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || saving) return;
    setSaving(true);
    try {
      await academicService.createNote({
        title: `${subjectName}: ${text.trim()}`,
        schedule_template_id: templateId,
      });
      setText("");
      notify("Личная заметка сохранена", "success");
      loadNotes();
    } catch (err: unknown) {
      notify(getErrorMessage(err, "Не удалось сохранить заметку"), "error");
    } finally {
      setSaving(false);
    }
  };

  const toggleDone = async (note: PersonalNoteItem) => {
    try {
      await academicService.updateNote(note.id, { is_completed: !note.is_completed });
      loadNotes();
    } catch (err: unknown) {
      notify(getErrorMessage(err, "Ошибка обновления заметки"), "error");
    }
  };

  return (
    <div className="space-y-2.5 border-t border-dashed border-[var(--border-strong)] pt-3.5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--muted)]">
          {t("lessonQuickNoteTitle")}
        </span>
        <span className="text-[11px] text-[var(--muted)]">{t("onlyYouBadge")}</span>
      </div>

      {notes.length > 0 && (
        <div className="space-y-1">
          {notes.slice(0, 4).map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => toggleDone(n)}
              className="flex w-full items-start gap-2 border-b border-dashed border-[var(--border)] py-1.5 text-left text-xs transition hover:opacity-80"
            >
              <span className="font-mono text-[var(--muted)]">{n.is_completed ? "—" : "○"}</span>
              <span className={n.is_completed ? "text-[var(--muted)] line-through" : "text-[var(--text)]"}>
                {n.title.replace(`${subjectName}: `, "")}
              </span>
            </button>
          ))}
        </div>
      )}

      <form onSubmit={save} className="flex items-center gap-2 border-b border-[var(--text)] pb-1 pt-0.5">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t("lessonQuickNotePlaceholder")}
          className="min-w-0 flex-1 bg-transparent text-xs text-[var(--text)] outline-none placeholder:text-[var(--muted)]"
        />
        <button
          type="submit"
          disabled={saving || !text.trim()}
          title={t("saveNoteBtn")}
          className="px-1 text-xs font-extrabold text-[var(--text)] disabled:opacity-35"
        >
          ↵
        </button>
      </form>
    </div>
  );
};
