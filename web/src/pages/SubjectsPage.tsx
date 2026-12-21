import React, { useEffect, useMemo, useState } from "react";
import { useApp } from "../contexts/AppContext";
import {
  getSubjectSearchTokens,
  localizeAssignmentTitle,
  localizeBuilding,
  localizeLessonType,
  localizeSubject,
} from "../i18n/academic";
import { academicService, scheduleService, universityService } from "../services";
import { getTodayDayOfWeek } from "../utils/schedule";
import type { AssignmentItem, GradeItem, ScheduleItem, Subject } from "../types";

type SubjectFilter = "ALL" | "TODAY" | "TASKS" | "HEAVY";

const DAY_KEYS: Record<number, string> = {
  1: "mon",
  2: "tue",
  3: "wed",
  4: "thu",
  5: "fri",
  6: "sat",
};

interface EnrichedSubject extends Subject {
  teacher: string;
  hasTodayClass: boolean;
  nextClassLabel: string;
  scheduleSlots: ScheduleItem[];
  averageScore: number | null;
  pendingAssignments: AssignmentItem[];
}

export const SubjectsPage: React.FC<{ onNavigate?: (section: string) => void }> = ({ onNavigate }) => {
  const { user, t, lang } = useApp();
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [schedule, setSchedule] = useState<ScheduleItem[]>([]);
  const [grades, setGrades] = useState<GradeItem[]>([]);
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [search, setSearch] = useState("");
  const [filterMode, setFilterMode] = useState<SubjectFilter>("ALL");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const todayDow = getTodayDayOfWeek();

  useEffect(() => {
    let active = true;
    universityService.getSubjects().then((d) => active && setSubjects(d)).catch(() => {});
    scheduleService.getSchedule().then((d) => active && setSchedule(d)).catch(() => {});
    academicService.getAssignments().then((d) => active && setAssignments(d)).catch(() => {});
    if (user?.role === "STUDENT") {
      academicService.getGrades().then((d) => active && setGrades(d)).catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [user]);

  const enriched: EnrichedSubject[] = useMemo(() => {
    return subjects.map((sub) => {
      const slots = schedule
        .filter((item) => item.subject_id === sub.id || item.subject_code === sub.code || item.subject_name === sub.name)
        .sort((a, b) => a.day_of_week - b.day_of_week || a.start_time.localeCompare(b.start_time));

      const teacherNames = Array.from(new Set(slots.map((s) => s.teacher_name).filter(Boolean)));
      const teacher = teacherNames.length > 0 ? teacherNames.join(", ") : "—";

      const hasTodayClass = slots.some((s) => s.day_of_week === todayDow);
      const upcomingSlot =
        slots.find((s) => s.day_of_week >= todayDow) || slots[0] || null;
      const nextClassLabel = upcomingSlot
        ? `${DAY_KEYS[upcomingSlot.day_of_week] ? t(DAY_KEYS[upcomingSlot.day_of_week]) : ""} · ${upcomingSlot.start_time}, ${localizeBuilding(upcomingSlot.building, lang)} ${upcomingSlot.room_number}`.trim()
        : "—";

      const subGrades = grades.filter((g) => g.subject_id === sub.id || g.subject_name === sub.name);
      const averageScore =
        subGrades.length > 0
          ? Math.round(subGrades.reduce((sum, g) => sum + g.percentage, 0) / subGrades.length)
          : null;

      const pendingAssignments = assignments.filter(
        (a) => a.subject_name === sub.name && a.status !== "CHECKED"
      );

      return {
        ...sub,
        teacher,
        hasTodayClass,
        nextClassLabel,
        scheduleSlots: slots,
        averageScore,
        pendingAssignments,
      };
    });
  }, [subjects, schedule, grades, assignments, todayDow, t, lang]);

  const totalCredits = useMemo(() => subjects.reduce((sum, s) => sum + (s.credits || 0), 0), [subjects]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enriched.filter((s) => {
      if (filterMode === "TODAY" && !s.hasTodayClass) return false;
      if (filterMode === "TASKS" && s.pendingAssignments.length === 0) return false;
      if (filterMode === "HEAVY" && s.credits < 5) return false;
      if (q) {
        return `${getSubjectSearchTokens(s.name, s.code)} ${s.teacher} ${s.description || ""}`.toLowerCase().includes(q);
      }
      return true;
    });
  }, [enriched, filterMode, search]);

  useEffect(() => {
    if (filtered.length === 0) {
      setSelectedId(null);
      return;
    }
    if (!filtered.some((s) => s.id === selectedId)) {
      setSelectedId(filtered[0].id);
    }
  }, [filtered, selectedId]);

  const selected = useMemo(
    () => filtered.find((s) => s.id === selectedId) || filtered[0] || null,
    [filtered, selectedId]
  );

  const filterTabs: Array<{ id: SubjectFilter; label: string }> = [
    { id: "ALL", label: t("all") },
    { id: "TODAY", label: t("lessonsToday") },
    { id: "TASKS", label: t("assignments") },
    { id: "HEAVY", label: `5+ ${t("creditsWord")}` },
  ];

  const isFiltered = search.trim().length > 0 || filterMode !== "ALL";

  return (
    <div className="space-y-5 pt-1">
      {/* Warm Notebook Masthead */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-end gap-4">
          <div className="font-display text-5xl font-extrabold leading-none tabular-nums tracking-tighter text-[var(--text)]">
            {subjects.length}
          </div>
          <div className="pb-0.5">
            <div className="font-display text-base font-extrabold leading-tight text-[var(--text)]">
              {t("subjectsHeading")}
            </div>
            <div className="mt-0.5 text-xs text-[var(--muted)]">
              {[
                t("semesterFall"),
                `${totalCredits} ${t("creditsWord")}`,
                user?.group_name || null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </div>
          </div>
        </div>

        {/* Clean Wrapped Filter Tabs — Zero Scrollbars, Always Highlighted */}
        <div className="flex flex-wrap items-center gap-1 border-b border-[var(--border)]">
          {filterTabs.map((tab) => {
            const active = filterMode === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setFilterMode(tab.id)}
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
            placeholder={t("searchSubjectsPlaceholder")}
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
          {t("shownOf")}: <b className="text-[var(--text)]">{filtered.length}</b> {t("ofWord")} {subjects.length}
        </span>
      </div>

      {/* Main 8+4 Split: Subject Index (Left) + Margin Passport (Right) */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        {/* Left 8 Cols: Subject Index Sheet */}
        <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-6 lg:col-span-8">
          <div className="mb-4 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
              {t("subjectsIndex")}
            </span>
            <span className="text-xs tabular-nums text-[var(--muted)]">{totalCredits} {t("creditsWord")}</span>
          </div>

          {filtered.length === 0 ? (
            <div className="py-12 text-center">
              <div className="font-display text-base font-extrabold text-[var(--text)]">
                {t("noSubjectsFound")}
              </div>
              <p className="mt-1 text-xs text-[var(--muted)]">
                {t("noMatchesSub")}
              </p>
              {isFiltered && (
                <button
                  onClick={() => {
                    setSearch("");
                    setFilterMode("ALL");
                  }}
                  className="mt-4 border-b border-[var(--text)] pb-0.5 text-xs font-bold text-[var(--text)]"
                >
                  {t("resetFilters")}
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {filtered.map((sub) => {
                const isSelected = selected?.id === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setSelectedId(sub.id)}
                    className="group flex w-full items-start gap-4 text-left transition"
                  >
                    <div
                      className={`w-16 shrink-0 pt-0.5 font-mono text-xs tabular-nums ${
                        isSelected ? "text-[var(--text)]" : "text-[var(--muted)]"
                      }`}
                    >
                      <div className={isSelected ? "font-extrabold" : "font-semibold"}>{sub.code}</div>
                      <div className="opacity-75">{sub.credits} {t("creditsShort")}</div>
                    </div>

                    <div
                      className={`flex-1 border-l-2 pl-3.5 transition ${
                        isSelected
                          ? "border-[var(--text)]"
                          : "border-[var(--border)] group-hover:border-[var(--border-strong)]"
                      }`}
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span
                          className={`text-sm font-bold leading-snug text-[var(--text)] ${
                            isSelected ? "-mx-1.5 rounded bg-[var(--rose-bg)] px-1.5 py-0.5" : ""
                          }`}
                        >
                          {localizeSubject(sub.name, lang, sub.code)}
                        </span>
                        {sub.averageScore !== null && (
                          <span className="font-mono text-xs font-bold tabular-nums text-[var(--text)]">
                            {sub.averageScore}%
                          </span>
                        )}
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--muted)]">
                        <span>{sub.teacher}</span>
                        <span>·</span>
                        <span>{sub.nextClassLabel}</span>
                        {sub.pendingAssignments.length > 0 && (
                          <span className="font-bold text-[var(--yellow)]">
                            · {sub.pendingAssignments.length} {t("tasksShort")}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right 4 Cols: Margin Discipline Passport */}
        <div className="lg:sticky lg:top-5 lg:col-span-4">
          {selected ? (
            <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--card)]">
              <div className="bg-[var(--hero-bg)] px-5 py-4 text-[var(--hero-text)]">
                <div className="font-mono text-[11px] uppercase tracking-wider text-[var(--hero-muted)]">
                  {t("disciplineTag")} · {selected.code}
                </div>
                <h2 className="mt-1 font-display text-base font-extrabold leading-snug text-[var(--hero-text)]">
                  {localizeSubject(selected.name, lang, selected.code)}
                </h2>
              </div>

              <div className="space-y-3 p-5 text-xs">
                {selected.description && (
                  <p className="border-b border-[var(--border)] pb-3 leading-relaxed text-[var(--muted)]">
                    {selected.description}
                  </p>
                )}

                <div className="flex justify-between gap-3 border-b border-[var(--border)] pb-2">
                  <span className="text-[var(--muted)]">{t("colTeacher")}</span>
                  <span className="text-right font-bold text-[var(--text)]">{selected.teacher}</span>
                </div>

                <div className="flex justify-between gap-3 border-b border-[var(--border)] pb-2">
                  <span className="text-[var(--muted)]">{t("creditsLabel")}</span>
                  <span className="font-mono font-bold tabular-nums text-[var(--text)]">
                    {selected.credits} ECTS
                  </span>
                </div>

                {selected.averageScore !== null && (
                  <div className="flex justify-between gap-3 border-b border-[var(--border)] pb-2">
                    <span className="text-[var(--muted)]">{t("currentScoreLabel")}</span>
                    <span className="font-mono font-extrabold tabular-nums text-[var(--mint)]">
                      {selected.averageScore}%
                    </span>
                  </div>
                )}

                {/* Weekly Schedule Slots */}
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--muted)]">
                      {t("weeklyLessonsLabel")}
                    </span>
                    <button
                      onClick={() => onNavigate?.("schedule")}
                      className="text-[11px] font-medium text-[var(--muted)] transition hover:text-[var(--text)]"
                    >
                      {t("toScheduleArrow")}
                    </button>
                  </div>

                  {selected.scheduleSlots.length === 0 ? (
                    <div className="py-1 text-[var(--muted)]">{t("noWeeklyLessonsHint")}</div>
                  ) : (
                    <div>
                      {selected.scheduleSlots.map((slot) => (
                        <div
                          key={slot.id}
                          className="flex items-center justify-between gap-2 border-b border-dashed border-[var(--border-strong)] py-1.5 font-mono text-xs last:border-b-0"
                        >
                          <span className="font-bold text-[var(--text)]">
                            {DAY_KEYS[slot.day_of_week] ? t(DAY_KEYS[slot.day_of_week]) : ""} {slot.start_time}
                          </span>
                          <span className="text-[var(--muted)]">
                            {localizeLessonType(slot.lesson_type, lang)} · {localizeBuilding(slot.building, lang)} {slot.room_number}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Active Assignments for This Subject */}
                {selected.pendingAssignments.length > 0 && (
                  <div className="space-y-1.5 border-t border-dashed border-[var(--border-strong)] pt-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--muted)]">
                        {t("activeAssignments")}
                      </span>
                      <button
                        onClick={() => onNavigate?.("assignments")}
                        className="text-[11px] font-medium text-[var(--muted)] transition hover:text-[var(--text)]"
                      >
                        {t("kanbanArrow")}
                      </button>
                    </div>
                    {selected.pendingAssignments.slice(0, 3).map((a) => (
                      <div key={a.id} className="font-bold text-[var(--yellow)]">
                        {localizeAssignmentTitle(a.title, lang)}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-6 text-xs text-[var(--muted)]">
              {t("selectSubjectHint")}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
