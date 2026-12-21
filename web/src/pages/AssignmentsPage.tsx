import React, { useEffect, useMemo, useState } from "react";
import { Check, Plus, Send, X } from "lucide-react";
import { useApp } from "../contexts/AppContext";
import { DatePickerField } from "../components/DatePickerField";
import { SelectField } from "../components/SelectField";
import { getDateLocale, type Lang } from "../i18n/translations";
import {
  getSubjectSearchTokens,
  localizeAssignmentTitle,
  localizeSeedText,
  localizeSubject,
} from "../i18n/academic";
import { academicService, getErrorMessage, universityService } from "../services";
import type { AssignmentItem, Group, Subject } from "../types";

interface SubmissionRow {
  id: string;
  student_id: string;
  student_name: string;
  answer_text?: string | null;
  status: string;
  has_submitted?: boolean;
  score?: number | null;
  teacher_comment?: string | null;
  submitted_at?: string | null;
}

type AssignmentFilter = "ALL" | "TODO" | "SUBMITTED" | "CHECKED";
type AssignmentView = "LIST" | "KANBAN";

function formatDue(iso: string, lang: Lang): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(getDateLocale(lang), { day: "2-digit", month: "short" });
}

export const AssignmentsPage: React.FC = () => {
  const { user, notify, t, lang } = useApp();

  const statusMeta = useMemo<
    Record<string, { label: string; bucket: "TODO" | "SUBMITTED" | "CHECKED"; color: string }>
  >(
    () => ({
      NEW: { label: t("statusNew"), bucket: "TODO", color: "var(--yellow)" },
      IN_PROGRESS: { label: t("statusInProgress"), bucket: "TODO", color: "var(--blue)" },
      OVERDUE: { label: t("statusOverdue"), bucket: "TODO", color: "var(--coral)" },
      SUBMITTED: { label: t("statusSubmitted"), bucket: "SUBMITTED", color: "var(--purple)" },
      CHECKED: { label: t("statusChecked"), bucket: "CHECKED", color: "var(--mint)" },
    }),
    [t],
  );

  const getStatusMeta = (status: string) =>
    statusMeta[status?.toUpperCase()] || { label: status, bucket: "TODO" as const, color: "var(--muted)" };
  const [items, setItems] = useState<AssignmentItem[]>([]);
  const [answerMap, setAnswerMap] = useState<Record<string, string>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<AssignmentView>("LIST");
  const [filter, setFilter] = useState<AssignmentFilter>("ALL");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Teacher-exclusive: create assignment & review student submissions
  const isTeacher = user?.role === "TEACHER";
  const isStaff = user?.role === "TEACHER" || user?.role === "ADMIN";
  const [showCreate, setShowCreate] = useState(false);
  const [teacherGroups, setTeacherGroups] = useState<Group[]>([]);
  const [teacherSubjects, setTeacherSubjects] = useState<Subject[]>([]);
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newGroupId, setNewGroupId] = useState("");
  const [newSubjectId, setNewSubjectId] = useState("");
  const [newDueDate, setNewDueDate] = useState(() => {
    const d = new Date(Date.now() + 7 * 86400000);
    return d.toISOString().slice(0, 10);
  });
  const [newMaxScore, setNewMaxScore] = useState(100);
  const [creating, setCreating] = useState(false);

  const [submissions, setSubmissions] = useState<SubmissionRow[]>([]);
  const [loadingSubs, setLoadingSubs] = useState(false);
  const [reviewScores, setReviewScores] = useState<Record<string, number>>({});
  const [reviewComments, setReviewComments] = useState<Record<string, string>>({});
  const [reviewingId, setReviewingId] = useState<string | null>(null);

  const load = () => academicService.getAssignments().then(setItems).catch(() => {});

  useEffect(() => {
    load();
    if (isStaff) {
      universityService
        .getGroups()
        .then((gList) => {
          setTeacherGroups(gList);
          if (gList[0]) setNewGroupId((prev) => prev || gList[0].id);
        })
        .catch(() => setTeacherGroups([]));
    }
  }, [isStaff]);

  useEffect(() => {
    if (!isStaff || !newGroupId) {
      setTeacherSubjects([]);
      return;
    }
    let active = true;
    universityService
      .getSubjects(newGroupId)
      .then((sList) => {
        if (!active) return;
        setTeacherSubjects(sList);
        setNewSubjectId((prev) => (sList.some((s) => s.id === prev) ? prev : sList[0]?.id || ""));
      })
      .catch(() => active && setTeacherSubjects([]));
    return () => {
      active = false;
    };
  }, [isStaff, newGroupId]);

  const counts = useMemo(
    () => ({
      todo: items.filter((i) => getStatusMeta(i.status).bucket === "TODO").length,
      submitted: items.filter((i) => getStatusMeta(i.status).bucket === "SUBMITTED").length,
      checked: items.filter((i) => getStatusMeta(i.status).bucket === "CHECKED").length,
    }),
    [items]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      const meta = getStatusMeta(item.status);
      if (filter !== "ALL" && meta.bucket !== filter) return false;
      if (q) {
        return `${item.title} ${localizeAssignmentTitle(item.title, lang)} ${getSubjectSearchTokens(item.subject_name)} ${item.group_name} ${item.description} ${meta.label}`
          .toLowerCase()
          .includes(q);
      }
      return true;
    });
  }, [items, filter, search, lang, statusMeta]);

  useEffect(() => {
    if (filtered.length === 0) {
      setSelectedId(null);
      return;
    }
    if (!filtered.some((i) => i.id === selectedId)) {
      setSelectedId(filtered[0].id);
    }
  }, [filtered, selectedId]);

  const selected = useMemo(
    () => filtered.find((i) => i.id === selectedId) || filtered[0] || null,
    [filtered, selectedId]
  );

  // Load student submissions for the selected assignment when logged in as Teacher/Admin
  useEffect(() => {
    if (!isStaff || !selected) {
      setSubmissions([]);
      return;
    }
    let active = true;
    setLoadingSubs(true);
    academicService
      .getAssignmentSubmissions(selected.id)
      .then((rows) => {
        if (!active) return;
        setSubmissions(rows);
        const initScores: Record<string, number> = {};
        const initComments: Record<string, string> = {};
        rows.forEach((r) => {
          initScores[r.student_id] = r.score != null ? Math.round(r.score) : Math.round(selected.max_score * 0.9);
          initComments[r.student_id] = r.teacher_comment || "";
        });
        setReviewScores(initScores);
        setReviewComments(initComments);
      })
      .catch(() => active && setSubmissions([]))
      .finally(() => active && setLoadingSubs(false));
    return () => {
      active = false;
    };
  }, [isStaff, selected]);

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newDesc.trim() || !newGroupId || !newSubjectId || creating) return;
    setCreating(true);
    try {
      await academicService.createAssignment({
        subject_id: newSubjectId,
        group_id: newGroupId,
        title: newTitle.trim(),
        description: newDesc.trim(),
        due_at: `${newDueDate}T23:59:00Z`,
        max_score: newMaxScore,
      });
      notify("Задание опубликовано и отправлено группе", "success");
      setNewTitle("");
      setNewDesc("");
      setShowCreate(false);
      load();
    } catch (err: unknown) {
      notify(getErrorMessage(err, "Ошибка публикации задания"), "error");
    } finally {
      setCreating(false);
    }
  };

  const handleReviewSubmission = async (sub: SubmissionRow) => {
    if (!selected || reviewingId) return;
    setReviewingId(sub.student_id);
    try {
      const score = reviewScores[sub.student_id] ?? Math.round(selected.max_score * 0.9);
      const comment = (reviewComments[sub.student_id] || "").trim();
      await academicService.reviewAssignmentSubmission(selected.id, {
        student_id: sub.student_id,
        score,
        teacher_comment: comment || undefined,
      });
      notify(`Работа проверена: ${sub.student_name} → ${score} б.`, "success");
      const updated = await academicService.getAssignmentSubmissions(selected.id);
      setSubmissions(updated);
      load();
    } catch (err: unknown) {
      notify(getErrorMessage(err, "Ошибка проверки работы"), "error");
    } finally {
      setReviewingId(null);
    }
  };

  const submitWork = async (id: string, e?: React.FormEvent) => {
    e?.preventDefault();
    if (submittingId) return;
    setSubmittingId(id);
    try {
      await academicService.submitAssignment(id, (answerMap[id] || "").trim() || "Работа выполнена");
      notify("Задание отправлено на проверку", "success");
      setAnswerMap((prev) => ({ ...prev, [id]: "" }));
      load();
    } catch (err: unknown) {
      notify(getErrorMessage(err, "Ошибка отправки задания"), "error");
    } finally {
      setSubmittingId(null);
    }
  };

  const filterTabs: Array<{ id: AssignmentFilter; label: string }> = [
    { id: "ALL", label: t("all") },
    { id: "TODO", label: `${t("inProgressFilter")} (${counts.todo})` },
    { id: "SUBMITTED", label: `${t("inReviewLabel")} (${counts.submitted})` },
    { id: "CHECKED", label: `${t("checkedLabel")} (${counts.checked})` },
  ];

  const isFiltered = search.trim().length > 0 || filter !== "ALL";

  const kanbanCols: Array<{ key: "TODO" | "SUBMITTED" | "CHECKED"; title: string; color: string }> = [
    { key: "TODO", title: t("kanbanTodoCol"), color: "var(--coral)" },
    { key: "SUBMITTED", title: t("inReviewLabel"), color: "var(--purple)" },
    { key: "CHECKED", title: t("checkedLabel"), color: "var(--mint)" },
  ];

  return (
    <div className="space-y-5 pt-1">
      {/* Warm Notebook Masthead */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-end gap-4">
          <div className="font-display text-5xl font-extrabold leading-none tabular-nums tracking-tighter text-[var(--text)]">
            {isTeacher ? items.length : counts.todo}
          </div>
          <div className="pb-0.5">
            <div className="font-display text-base font-extrabold leading-tight text-[var(--text)]">
              {isTeacher ? t("reviewAndTasks") : t("studyAssignments")}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs tabular-nums text-[var(--muted)]">
              <span>{isTeacher ? `${t("totalTasksLabel")}: ${items.length}` : `${t("toSubmitLabel")}: ${counts.todo}`}</span>
              <span>·</span>
              <span>{t("inReviewLabel")}: {counts.submitted}</span>
              <span>·</span>
              <span>{t("checkedLabel")}: {counts.checked}</span>
              <span>·</span>
              <button
                onClick={() => setViewMode("LIST")}
                className={`transition ${viewMode === "LIST" ? "font-extrabold text-[var(--text)] underline" : "hover:text-[var(--text)]"}`}
              >
                {t("lineMode")}
              </button>
              <button
                onClick={() => setViewMode("KANBAN")}
                className={`transition ${viewMode === "KANBAN" ? "font-extrabold text-[var(--text)] underline" : "hover:text-[var(--text)]"}`}
              >
                {t("kanbanLabel")}
              </button>
              {isStaff && (
                <>
                  <span>·</span>
                  <button
                    type="button"
                    onClick={() => setShowCreate((s) => !s)}
                    className="inline-flex items-center gap-1 font-bold text-[var(--text)] underline transition hover:opacity-80"
                  >
                    <Plus className="h-3 w-3" /> {t("newTaskBtn")}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Clean Wrapped Filter Tabs — Zero Scrollbars, Always Highlighted */}
        {viewMode === "LIST" && (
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
        )}
      </div>

      {/* Teacher-only inline Create Assignment Form */}
      {isStaff && showCreate && (
        <form
          onSubmit={handleCreateAssignment}
          className="space-y-4 rounded-xl border border-[var(--border-strong)] bg-[var(--card)] p-5"
        >
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
                {t("newTaskForGroup")}
              </div>
              <div className="mt-0.5 text-xs text-[var(--muted)]">
                {t("newTaskNotifySub")}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="rounded-lg p-1 text-[var(--muted)] transition hover:text-[var(--text)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            {/* Group Selector (auto static badge if teacher has 1 group) */}
            <div className="sm:col-span-3">
              <SelectField
                value={newGroupId}
                onChange={setNewGroupId}
                options={teacherGroups.map((g) => ({
                  value: g.id,
                  label: g.name,
                  meta: `${g.students_count}`,
                }))}
              />
            </div>

            {/* Subject Selector (auto static badge if teacher teaches 1 subject in this group) */}
            <div className="sm:col-span-5">
              <SelectField
                value={newSubjectId}
                onChange={setNewSubjectId}
                options={teacherSubjects.map((s) => ({
                  value: s.id,
                  label: localizeSubject(s.name, lang, s.code),
                  meta: s.code,
                }))}
              />
            </div>

            {/* Warm Notebook Custom Date Picker */}
            <div className="sm:col-span-4">
              <DatePickerField value={newDueDate} onChange={setNewDueDate} align="right" />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <input
              required
              minLength={3}
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder={t("taskTitlePlaceholder")}
              className="uni-input px-3 py-2 text-xs sm:col-span-9"
            />
            <div className="relative sm:col-span-3">
              <input
                type="number"
                inputMode="numeric"
                min={10}
                max={1000}
                value={newMaxScore}
                onChange={(e) => setNewMaxScore(Number(e.target.value))}
                placeholder={t("maxScorePlaceholder")}
                className="uni-input w-full py-2 pl-3 pr-12 font-mono text-xs font-bold tabular-nums"
              />
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[11px] font-semibold text-[var(--muted)]">
                {t("ptsShort")}
              </span>
            </div>
          </div>

          <textarea
            required
            minLength={3}
            rows={2}
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            placeholder={t("taskDescPlaceholder")}
            className="uni-input w-full px-3 py-2 text-xs"
          />

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="rounded-lg border border-[var(--border)] px-3.5 py-2 text-xs font-bold text-[var(--muted)] transition hover:text-[var(--text)]"
            >
              {t("cancel")}
            </button>
            <button
              type="submit"
              disabled={creating || !newGroupId || !newSubjectId}
              className="uni-btn-tea rounded-lg px-4 py-2 text-xs font-extrabold disabled:opacity-50"
            >
              {creating ? t("publishingBtn") : t("publishTaskBtn")}
            </button>
          </div>
        </form>
      )}

      {/* Quiet Underlined Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
        <div className="flex min-w-[220px] flex-1 items-center gap-2">
          <span className="text-xs font-semibold text-[var(--muted)]">{t("searchLabel")}</span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("searchTasksPlaceholder")}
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
        <span className="text-xs tabular-nums text-[var(--muted)]">
          {t("shownOf")}: <b className="text-[var(--text)]">{filtered.length}</b> {t("ofWord")} {items.length}
        </span>
      </div>

      {viewMode === "LIST" ? (
        /* Main 8+4 Split: for Staff, Review Workspace is 8 cols Left & Assignments List is 4 cols sticky Right */
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
          <div
            className={`rounded-xl border border-[var(--border)] bg-[var(--card)] p-6 ${
              isStaff ? "lg:sticky lg:top-5 lg:order-2 lg:col-span-4" : "lg:col-span-8"
            }`}
          >
            <div className="mb-4 flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
                {t("taskListTitle")}
              </span>
              <span className="text-xs text-[var(--muted)]">{user?.group_name || t("allGroups")}</span>
            </div>

            {filtered.length === 0 ? (
              <div className="py-12 text-center">
                <div className="font-display text-base font-extrabold text-[var(--text)]">
                  {t("noTasksFound")}
                </div>
                <p className="mt-1 text-xs text-[var(--muted)]">
                  {isFiltered ? t("noTasksFiltered") : t("noTasksYet")}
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
              <div className="space-y-4">
                {filtered.map((item) => {
                  const st = getStatusMeta(item.status);
                  const isSel = selected?.id === item.id;
                  const isOverdue = item.status === "OVERDUE";
                  const isDone = item.status === "CHECKED";
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      className={`group flex w-full items-start gap-4 text-left transition ${isDone ? "opacity-65" : ""}`}
                    >
                      <div
                        className="w-14 shrink-0 pt-0.5 font-mono text-xs tabular-nums"
                        style={{
                          color: isOverdue ? "var(--coral)" : isSel ? "var(--text)" : "var(--muted)",
                        }}
                      >
                        <div className={isSel || isOverdue ? "font-extrabold" : "font-semibold"}>
                          {formatDue(item.due_at, lang)}
                        </div>
                        <div className="opacity-75">{item.max_score} {t("ptsShort")}</div>
                      </div>

                      <div
                        className="flex-1 border-l-2 pl-3.5 transition"
                        style={{
                          borderColor: isOverdue
                            ? "var(--coral)"
                            : isSel
                            ? "var(--text)"
                            : "var(--border)",
                        }}
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <span
                            className={`text-sm font-bold leading-snug text-[var(--text)] ${
                              isSel ? "-mx-1.5 rounded bg-[var(--rose-bg)] px-1.5 py-0.5" : ""
                            } ${isDone ? "line-through" : ""}`}
                          >
                            {localizeAssignmentTitle(item.title, lang)}
                          </span>
                          <span className="text-xs font-extrabold" style={{ color: st.color }}>
                            {st.label}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-[var(--muted)]">
                          <span>{localizeSubject(item.subject_name, lang)}</span>
                          {user?.role !== "STUDENT" && (
                            <>
                              <span>·</span>
                              <span className="font-mono font-semibold text-[var(--text)]">{item.group_name}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Assignment Details + Submissions Workspace (8 cols Left for Staff, 4 cols Sticky Right for Student) */}
          <div className={isStaff ? "lg:order-1 lg:col-span-8" : "lg:sticky lg:top-5 lg:col-span-4"}>
            {selected ? (
              <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--card)]">
                <div className="bg-[var(--hero-bg)] px-5 py-4 text-[var(--hero-text)]">
                  <div className="font-mono text-[11px] uppercase tracking-wider text-[var(--hero-muted)]">
                    {t("dueWord")} {formatDue(selected.due_at, lang)} · {t("maxShort")} {selected.max_score} {t("ptsShort")}
                  </div>
                  <h2 className="mt-1 font-display text-base font-extrabold leading-snug text-[var(--hero-text)]">
                    {localizeAssignmentTitle(selected.title, lang)}
                  </h2>
                </div>

                <div className="space-y-3.5 p-5 text-xs">
                  <div className="flex justify-between gap-3 border-b border-[var(--border)] pb-2">
                    <span className="text-[var(--muted)]">{t("colSubject")}</span>
                    <span className="text-right font-bold text-[var(--text)]">{localizeSubject(selected.subject_name, lang)}</span>
                  </div>

                  <div className="flex justify-between gap-3 border-b border-[var(--border)] pb-2">
                    <span className="text-[var(--muted)]">{t("groupLabel")}</span>
                    <span className="font-mono font-bold text-[var(--text)]">{selected.group_name}</span>
                  </div>

                  <div className="flex justify-between gap-3 border-b border-[var(--border)] pb-2">
                    <span className="text-[var(--muted)]">{t("statusLabel")}</span>
                    <span className="font-extrabold" style={{ color: getStatusMeta(selected.status).color }}>
                      {getStatusMeta(selected.status).label}
                    </span>
                  </div>

                  <div>
                    <div className="mb-1 text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--muted)]">
                      {t("descriptionTitle")}
                    </div>
                    <p className="leading-relaxed text-[var(--text)]">{localizeSeedText(selected.description, lang)}</p>
                  </div>

                  {user?.role === "STUDENT" && selected.status !== "CHECKED" && (
                    <form
                      onSubmit={(e) => submitWork(selected.id, e)}
                      className="space-y-3 border-t border-dashed border-[var(--border-strong)] pt-3.5"
                    >
                      <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--muted)]">
                        {t("submitWorkTitle")}
                      </div>
                      <input
                        value={answerMap[selected.id] || ""}
                        onChange={(e) => setAnswerMap((prev) => ({ ...prev, [selected.id]: e.target.value }))}
                        placeholder={t("submitPlaceholder")}
                        className="w-full border-b border-[var(--text)] bg-transparent pb-1.5 text-xs text-[var(--text)] outline-none placeholder:text-[var(--muted)]"
                      />
                      <button
                        type="submit"
                        disabled={submittingId === selected.id}
                        className="uni-btn-tea flex w-full items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-extrabold disabled:opacity-50"
                      >
                        <Send className="h-3.5 w-3.5" />
                        {submittingId === selected.id ? t("sendingBtn") : t("submitBtn")}
                      </button>
                    </form>
                  )}

                  {user?.role === "STUDENT" && selected.status === "CHECKED" && (
                    <div className="border-t border-dashed border-[var(--border-strong)] pt-3 font-bold text-[var(--mint)]">
                      {t("checkedByTeacher")}
                    </div>
                  )}

                  {/* Teacher-exclusive: Review Student Submissions right on the margin */}
                  {isStaff && (
                    <div className="space-y-3 border-t border-dashed border-[var(--border-strong)] pt-3.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--muted)]">
                          {t("groupStudentsTitle")} ({submissions.length})
                        </span>
                      </div>

                      {loadingSubs ? (
                        <div className="text-[11px] text-[var(--muted)]">{t("loadingStudents")}</div>
                      ) : submissions.length === 0 ? (
                        <div className="text-[11px] text-[var(--muted)]">
                          {t("noStudentsToGrade")}
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                          {submissions.map((sub) => (
                            <div
                              key={sub.id}
                              className="space-y-2 rounded-lg border border-[var(--border)] bg-[var(--secondary)]/60 p-3"
                            >
                              <div className="flex items-baseline justify-between gap-2">
                                <span className="font-bold text-[var(--text)]">{sub.student_name}</span>
                                <span
                                  className="font-mono text-[11px] font-extrabold"
                                  style={{
                                    color:
                                      sub.status === "CHECKED"
                                        ? "var(--mint)"
                                        : sub.status === "SUBMITTED"
                                        ? "var(--purple)"
                                        : "var(--muted)",
                                  }}
                                >
                                  {sub.status === "CHECKED"
                                    ? `${sub.score ?? 0} ${t("ptsShort")} ✓`
                                    : sub.status === "SUBMITTED"
                                    ? t("submittedOnline")
                                    : t("noOnlineAnswer")}
                                </span>
                              </div>
                              {sub.answer_text && (
                                <p className="text-[11px] leading-relaxed text-[var(--muted)]">
                                  {sub.answer_text}
                                </p>
                              )}
                              <div className="flex items-center gap-1.5 pt-1">
                                <input
                                  type="number"
                                  inputMode="numeric"
                                  min={0}
                                  max={selected.max_score}
                                  value={reviewScores[sub.student_id] ?? 90}
                                  onChange={(e) =>
                                    setReviewScores((prev) => ({
                                      ...prev,
                                      [sub.student_id]: Number(e.target.value),
                                    }))
                                  }
                                  className="uni-input w-14 px-2 py-1.5 text-center font-mono text-xs font-bold tabular-nums"
                                  title={t("scoreLabel")}
                                />
                                <input
                                  value={reviewComments[sub.student_id] ?? ""}
                                  onChange={(e) =>
                                    setReviewComments((prev) => ({
                                      ...prev,
                                      [sub.student_id]: e.target.value,
                                    }))
                                  }
                                  placeholder={t("commentShortPlaceholder")}
                                  className="uni-input min-w-0 flex-1 px-2 py-1 text-xs"
                                />
                                <button
                                  type="button"
                                  disabled={reviewingId === sub.student_id}
                                  onClick={() => handleReviewSubmission(sub)}
                                  className="uni-btn-tea inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-extrabold disabled:opacity-50"
                                >
                                  <Check className="h-3 w-3" />
                                  {reviewingId === sub.student_id ? "..." : t("gradeActionBtn")}
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-6 text-xs text-[var(--muted)]">
                {isStaff ? t("selectTaskStaffHint") : t("selectTaskStudentHint")}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Flat 3-Column Paper Kanban Sheet */
        <div className="grid grid-cols-1 divide-y divide-[var(--border)] rounded-xl border border-[var(--border)] bg-[var(--card)] lg:grid-cols-3 lg:divide-x lg:divide-y-0">
          {kanbanCols.map((col) => {
            const colItems = items.filter((i) => {
              const meta = getStatusMeta(i.status);
              if (meta.bucket !== col.key) return false;
              const q = search.trim().toLowerCase();
              if (!q) return true;
              return `${i.title} ${i.subject_name} ${i.description}`.toLowerCase().includes(q);
            });
            return (
              <div key={col.key} className="space-y-4 p-5">
                <div className="flex items-center justify-between border-b border-[var(--border)] pb-2.5">
                  <span className="text-[11px] font-extrabold uppercase tracking-[0.12em]" style={{ color: col.color }}>
                    {col.title}
                  </span>
                  <span className="font-mono text-xs font-bold tabular-nums text-[var(--muted)]">
                    {colItems.length}
                  </span>
                </div>

                {colItems.length === 0 ? (
                  <div className="py-8 text-center text-xs italic text-[var(--muted)]">{t("emptyCol")}</div>
                ) : (
                  <div className="divide-y divide-[var(--border)]">
                    {colItems.map((a) => (
                      <div key={a.id} className="space-y-2 py-3.5 first:pt-0 last:pb-0">
                        <div className="flex items-baseline justify-between gap-2 text-xs text-[var(--muted)]">
                          <span className="truncate">{localizeSubject(a.subject_name, lang)}</span>
                          <span className="shrink-0 font-mono">{t("dueWord")} {formatDue(a.due_at, lang)}</span>
                        </div>
                        <div className="text-sm font-bold text-[var(--text)]">{localizeAssignmentTitle(a.title, lang)}</div>
                        <p className="line-clamp-2 text-xs leading-relaxed text-[var(--muted)]">
                          {localizeSeedText(a.description, lang)}
                        </p>
                        {user?.role === "STUDENT" && a.status !== "CHECKED" && (
                          <form onSubmit={(e) => submitWork(a.id, e)} className="flex items-center gap-2 pt-1">
                            <input
                              value={answerMap[a.id] || ""}
                              onChange={(e) => setAnswerMap((prev) => ({ ...prev, [a.id]: e.target.value }))}
                              placeholder={t("submitShortPlaceholder")}
                              className="min-w-0 flex-1 border-b border-[var(--text)] bg-transparent pb-1 text-xs text-[var(--text)] outline-none placeholder:text-[var(--muted)]"
                            />
                            <button
                              type="submit"
                              disabled={submittingId === a.id}
                              className="uni-btn-tea rounded-lg px-3 py-1.5 text-xs font-extrabold disabled:opacity-50"
                            >
                              {t("submitShortBtn")}
                            </button>
                          </form>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
