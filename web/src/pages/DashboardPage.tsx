import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  QrCode,
  Ticket,
  TrendingUp,
  Users,
  Zap,
} from "lucide-react";
import { useApp } from "../contexts/AppContext";
import { getDateLocale } from "../i18n/translations";
import {
  localizeAssignmentTitle,
  localizeBuilding,
  localizeOrgName,
  localizeSubject,
} from "../i18n/academic";
import { academicService, analyticsService, getErrorMessage, scheduleService, universityService } from "../services";
import { API_BASE_URL } from "../services/api";
import { SemesterProgressCard } from "../components/SemesterProgressCard";
import {
  filterAndSortScheduleByDay,
  findCurrentLesson,
  findNextLesson,
  getCurrentMinutes,
  getTodayDayOfWeek,
} from "../utils/schedule";
import type {
  AssignmentItem,
  AuditLogItem,
  DashboardStats,
  PerformanceAnalytics,
  PersonalNoteItem,
  ScheduleInsights,
  ScheduleItem,
  StudentInsights,
} from "../types";

const WEEKDAY_KEYS = [
  { id: 1, shortKey: "mon", fullKey: "monFull" },
  { id: 2, shortKey: "tue", fullKey: "tueFull" },
  { id: 3, shortKey: "wed", fullKey: "wedFull" },
  { id: 4, shortKey: "thu", fullKey: "thuFull" },
  { id: 5, shortKey: "fri", fullKey: "friFull" },
  { id: 6, shortKey: "sat", fullKey: "satFull" },
] as const;

function getDateForWeekday(dayOfWeek: number): Date {
  const now = new Date();
  const currentIsoDow = now.getDay() === 0 ? 7 : now.getDay();
  const monday = new Date(now);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(now.getDate() - (currentIsoDow - 1));
  const target = new Date(monday);
  target.setDate(monday.getDate() + (dayOfWeek - 1));
  return target;
}

export const DashboardPage: React.FC<{
  onNavigate?: (section: string) => void;
  semesterHiddenForFlight?: boolean;
}> = ({ onNavigate, semesterHiddenForFlight = false }) => {
  const { user, lang, t, dark, notify } = useApp();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [perf, setPerf] = useState<PerformanceAnalytics | null>(null);
  const [insights, setInsights] = useState<ScheduleInsights | null>(null);
  const [studentInsights, setStudentInsights] = useState<StudentInsights | null>(null);
  const [weekLessons, setWeekLessons] = useState<ScheduleItem[]>([]);
  const [todayLessons, setTodayLessons] = useState<ScheduleItem[]>([]);
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [notes, setNotes] = useState<PersonalNoteItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [subjectsCount, setSubjectsCount] = useState<number>(0);
  const [dbCheckState, setDbCheckState] = useState<"idle" | "checking" | "ok" | "error">("idle");
  const [dbLatencyMs, setDbLatencyMs] = useState<number | null>(null);
  const [studentLoaded, setStudentLoaded] = useState(false);

  const todayDow = getTodayDayOfWeek();
  const [selectedDay, setSelectedDay] = useState<number>(todayDow);
  const [adminSelectedDay, setAdminSelectedDay] = useState<number>(Math.min(Math.max(todayDow, 1), 6));
  const [nowMin, setNowMin] = useState(() => getCurrentMinutes());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMin(getCurrentMinutes()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const reloadNotes = useCallback(() => {
    academicService.getNotes().then(setNotes).catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) return;
    let active = true;
    academicService.getAssignments().then((d) => active && setAssignments(d)).catch(() => {});

    if (user.role === "STUDENT") {
      Promise.allSettled([
        scheduleService.getSchedule().then((d) => {
          if (!active) return;
          setWeekLessons(d);
          setTodayLessons(filterAndSortScheduleByDay(d, todayDow));
        }),
        analyticsService.getStudentInsights().then((d) => active && setStudentInsights(d)),
        academicService.getNotes().then((d) => active && setNotes(d)),
      ]).finally(() => {
        if (active) setStudentLoaded(true);
      });
    } else if (user.role === "TEACHER") {
      Promise.allSettled([
        scheduleService.getSchedule().then((d) => {
          if (!active) return;
          setWeekLessons(d);
          setTodayLessons(filterAndSortScheduleByDay(d, todayDow));
        }),
        analyticsService.getDashboard().then((d) => active && setStats(d)),
        academicService.getNotes().then((d) => active && setNotes(d)),
      ]).finally(() => {
        if (active) setStudentLoaded(true);
      });
    } else {
      scheduleService
        .getSchedule({ all_rooms: true })
        .then((d) => {
          if (!active) return;
          setWeekLessons(d);
          setTodayLessons(filterAndSortScheduleByDay(d, todayDow));
        })
        .catch(() => {});
      analyticsService.getDashboard().then((d) => active && setStats(d)).catch(() => {});
      analyticsService.getPerformance().then((d) => active && setPerf(d)).catch(() => {});
      analyticsService.getScheduleInsights().then((d) => active && setInsights(d)).catch(() => {});
      academicService.getAuditLogs().then((d) => active && setAuditLogs(d)).catch(() => {});
      universityService.getSubjects().then((d) => active && setSubjectsCount(d.length)).catch(() => {});
    }
    return () => {
      active = false;
    };
  }, [user, todayDow]);

  const adminDayBars = useMemo(() => {
    const countsByDow = new Map<number, number>();
    for (const l of weekLessons) {
      countsByDow.set(l.day_of_week, (countsByDow.get(l.day_of_week) || 0) + 1);
    }
    const useSchedule = weekLessons.length > 0;
    const raw = WEEKDAY_KEYS.map((d, idx) => {
      const fromInsights = insights?.lessons_by_day?.[idx]?.count ?? 0;
      const count = useSchedule ? countsByDow.get(d.id) || 0 : fromInsights;
      return {
        id: d.id,
        shortLabel: t(d.shortKey),
        fullLabel: t(d.fullKey),
        count,
        isToday: d.id === todayDow,
      };
    });
    const maxCount = Math.max(...raw.map((r) => r.count), 1);
    return raw.map((r) => ({
      ...r,
      pct: Math.max(14, Math.round((r.count / maxCount) * 96)),
    }));
  }, [weekLessons, insights, todayDow, t]);

  const adminWeeklyTotal = useMemo(
    () => adminDayBars.reduce((acc, d) => acc + d.count, 0),
    [adminDayBars]
  );

  const adminLessonMix = useMemo(() => {
    const total = weekLessons.length;
    if (total === 0) {
      return [
        { key: "LECTURE", label: t("adminLectures"), pct: 46, color: "var(--tea)" },
        { key: "PRACTICE", label: t("adminPractices"), pct: 33, color: "var(--blue)" },
        { key: "LAB", label: t("adminLabs"), pct: 21, color: "var(--coral)" },
      ];
    }
    const counts = { LECTURE: 0, PRACTICE: 0, LAB: 0, OTHER: 0 };
    for (const l of weekLessons) {
      const lt = (l.lesson_type || "").toUpperCase();
      if (lt === "LECTURE") counts.LECTURE += 1;
      else if (lt === "PRACTICE") counts.PRACTICE += 1;
      else if (lt === "LAB") counts.LAB += 1;
      else counts.OTHER += 1;
    }
    const items = [
      { key: "LECTURE", label: t("adminLectures"), count: counts.LECTURE, color: "var(--tea)" },
      { key: "PRACTICE", label: t("adminPractices"), count: counts.PRACTICE, color: "var(--blue)" },
      { key: "LAB", label: t("adminLabs"), count: counts.LAB, color: "var(--coral)" },
    ];
    if (counts.OTHER > 0) {
      items.push({ key: "OTHER", label: t("adminOtherTypes"), count: counts.OTHER, color: "var(--purple)" });
    }
    return items.map((item) => ({
      key: item.key,
      label: item.label,
      pct: Math.round((item.count / total) * 100),
      color: item.color,
    }));
  }, [weekLessons, t]);

  const handlePingDatabases = useCallback(async () => {
    setDbCheckState("checking");
    const started = performance.now();
    try {
      const healthUrl = `${API_BASE_URL.replace(/\/api\/v1\/?$/, "")}/health`;
      const res = await fetch(healthUrl);
      const ms = Math.max(1, Math.round(performance.now() - started));
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setDbLatencyMs(ms);
      setDbCheckState("ok");
      notify(`${t("adminDbOkToast")} (${ms} ms)`, "success");
    } catch {
      setDbCheckState("error");
      notify(t("loadError") || "Database check failed", "error");
    } finally {
      window.setTimeout(() => setDbCheckState("idle"), 2400);
    }
  }, [notify, t]);

  const currentLesson = useMemo(() => findCurrentLesson(todayLessons, true, nowMin), [todayLessons, nowMin]);
  const nextLesson = useMemo(() => findNextLesson(todayLessons, true, nowMin), [todayLessons, nowMin]);
  const activeLesson = currentLesson || nextLesson || todayLessons[0];

  const selectedDayLessons = useMemo(
    () => filterAndSortScheduleByDay(weekLessons, selectedDay),
    [weekLessons, selectedDay]
  );

  const dateLocale = getDateLocale(lang);
  const selectedDate = useMemo(() => getDateForWeekday(selectedDay), [selectedDay]);
  const selectedDayKey = WEEKDAY_KEYS.find((d) => d.id === selectedDay) || WEEKDAY_KEYS[0];
  const selectedDayFull = t(selectedDayKey.fullKey);
  const selectedMonthName = selectedDate.toLocaleDateString(dateLocale, { month: "long" });

  const handleToggleNote = async (note: PersonalNoteItem) => {
    try {
      await academicService.updateNote(note.id, { is_completed: !note.is_completed });
      reloadNotes();
    } catch (err: unknown) {
      notify(getErrorMessage(err, "Ошибка обновления заметки"), "error");
    }
  };

  /* ---------- STUDENT DASHBOARD — "WARM PAPER STATIONERY" (VARIANT 3) ---------- */
  if (user?.role === "STUDENT") {
    const heroSubtitle = currentLesson
      ? `${currentLesson.start_time} — ${currentLesson.end_time} · ${t("nowInRoom")}`
      : nextLesson
      ? `${nextLesson.start_time} — ${nextLesson.end_time} · ${t("nextLessonLow")}`
      : activeLesson
      ? `${activeLesson.start_time} — ${activeLesson.end_time} · ${t("todayBySchedule")}`
      : t("freeDayLow");

    return (
      <div className="space-y-6 pt-1">
        {/* Editorial Stationery Date Masthead */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex items-end gap-4">
            <div className="font-display text-5xl font-extrabold leading-none tabular-nums tracking-tighter text-[var(--text)]">
              {selectedDate.getDate()}
            </div>
            <div className="pb-0.5">
              <div className="font-display text-base font-extrabold leading-tight text-[var(--text)]">
                {selectedDayFull}, {selectedMonthName}
              </div>
              <div className="mt-0.5 text-xs text-[var(--muted)]">
                {[
                  user.group_name ? `${t("groupLabel")} ${user.group_name}` : null,
                  user.course_year ? `${user.course_year} ${t("courseWord")}` : null,
                  user.faculty_name ? localizeOrgName(user.faculty_name, lang) : null,
                ]
                  .filter(Boolean)
                  .join(" · ") || t("appTitle")}
              </div>
            </div>
          </div>

          {/* Horizontal Underline Day Strip */}
          <div className="flex flex-wrap items-center gap-1 border-b border-[var(--border)]">
            {WEEKDAY_KEYS.map((d) => {
              const active = selectedDay === d.id;
              return (
                <button
                  key={d.id}
                  onClick={() => setSelectedDay(d.id)}
                  className={`border-b-2 px-3 py-2 text-xs transition ${
                    active
                      ? "rounded-t-lg border-[var(--text)] bg-[var(--rose-bg)] font-extrabold text-[var(--text)]"
                      : "border-transparent font-medium text-[var(--muted)] hover:text-[var(--text)]"
                  }`}
                >
                  {t(d.shortKey)}
                </button>
              );
            })}
          </div>
        </div>

        {/* Main 8+4 Asymmetric Paper Grid */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left 8 Cols: Matte Plum Band + Flat Split Paper Sheet */}
          <div className="flex flex-col gap-5 lg:col-span-8">
            {/* Flat Matte Plum Focus Band */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--hero-border)] bg-[var(--hero-bg)] px-6 py-5 text-[var(--hero-text)]">
              <div className="space-y-1">
                <div className="font-mono text-xs text-[var(--hero-muted)]">{heroSubtitle}</div>
                <div className="font-display text-xl font-extrabold tracking-tight text-[var(--hero-text)]">
                  {activeLesson ? localizeSubject(activeLesson.subject_name, lang, activeLesson.subject_code) : t("noLessonsToday")}
                </div>
                <div className="text-xs text-[var(--hero-muted)]">
                  {activeLesson
                    ? `${localizeBuilding(activeLesson.building, lang)}, ${t("cabShort")} ${activeLesson.room_number} · ${activeLesson.teacher_name}`
                    : t("freeDayStudentSub")}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => onNavigate?.("schedule")}
                  className="uni-btn-hero-outline flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold"
                >
                  <Ticket className="h-3.5 w-3.5" /> {t("passBtn")}
                </button>
                <button
                  onClick={() => onNavigate?.("attendance")}
                  className="uni-btn-tea flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-extrabold"
                >
                  <QrCode className="h-3.5 w-3.5" /> {t("qrCheckinBtn")}
                </button>
              </div>
            </div>

            {/* Flat Paper Split Sheet: Schedule + Assignments */}
            <div className="grid min-h-[286px] flex-1 grid-cols-1 divide-y divide-[var(--border)] rounded-xl border border-[var(--border)] bg-[var(--card)] sm:grid-cols-2 sm:divide-x sm:divide-y-0">
              {/* Left Half: Day Schedule */}
              <div className="space-y-4 p-6">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
                    {t("daySchedule")}
                  </span>
                  <button
                    onClick={() => onNavigate?.("schedule")}
                    className="text-xs font-medium text-[var(--muted)] transition hover:text-[var(--text)]"
                  >
                    {t("fullWeekArrow")}
                  </button>
                </div>

                {!studentLoaded ? (
                  <div className="space-y-4">
                    {[0, 1, 2].map((i) => (
                      <div key={i} className="flex items-start gap-4 opacity-40">
                        <div className="h-3.5 w-11 rounded bg-[var(--secondary)]" />
                        <div className="flex-1 space-y-1.5 border-l-2 border-[var(--border)] pl-3">
                          <div className="h-4 w-3/4 rounded bg-[var(--secondary)]" />
                          <div className="h-3 w-1/2 rounded bg-[var(--secondary)]" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : selectedDayLessons.length === 0 ? (
                  <div className="py-10 text-xs text-[var(--muted)]">{t("freeDayPrefix")}</div>
                ) : (
                  <div className="space-y-4">
                    {selectedDayLessons.map((lesson) => {
                      const isHighlighted =
                        selectedDay === todayDow &&
                        (currentLesson ? currentLesson.id === lesson.id : activeLesson?.id === lesson.id);
                      return (
                        <div
                          key={lesson.id}
                          onClick={() => onNavigate?.("schedule")}
                          className="group flex cursor-pointer items-start gap-4"
                        >
                          <div className="w-12 shrink-0 pt-0.5 font-mono text-xs tabular-nums text-[var(--muted)]">
                            {lesson.start_time}
                          </div>
                          <div
                            className={`flex-1 border-l-2 pl-3 transition ${
                              isHighlighted
                                ? "border-[var(--text)]"
                                : "border-[var(--border)] group-hover:border-[var(--border-strong)]"
                            }`}
                          >
                            <div
                              className={`inline-block text-sm font-bold leading-snug text-[var(--text)] ${
                                isHighlighted ? "-mx-1.5 rounded bg-[var(--rose-bg)] px-1.5 py-0.5" : ""
                              }`}
                            >
                              {localizeSubject(lesson.subject_name, lang, lesson.subject_code)}
                            </div>
                            <div className="mt-1 text-xs text-[var(--muted)]">
                              {localizeBuilding(lesson.building, lang)}, {lesson.room_number} · {lesson.teacher_name}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Right Half: Assignments + Clean Text Summary */}
              <div className="flex flex-col justify-between gap-5 p-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
                      {t("assignments")}
                    </span>
                    <button
                      onClick={() => onNavigate?.("assignments")}
                      className="text-xs font-medium text-[var(--muted)] transition hover:text-[var(--text)]"
                    >
                      {t("kanbanArrow")}
                    </button>
                  </div>

                  {assignments.length === 0 ? (
                    <div className="py-6 text-xs text-[var(--muted)]">{t("noActiveTasks")}</div>
                  ) : (
                    <div className="space-y-3.5">
                      {assignments.slice(0, 4).map((a) => {
                        const isDone = a.status === "CHECKED" || a.status === "SUBMITTED";
                        return (
                          <div
                            key={a.id}
                            onClick={() => onNavigate?.("assignments")}
                            className={`cursor-pointer transition hover:opacity-80 ${isDone ? "opacity-60" : ""}`}
                          >
                            <div className={`text-sm font-bold text-[var(--text)] ${isDone ? "line-through" : ""}`}>
                              {localizeAssignmentTitle(a.title, lang)}
                            </div>
                            <div className="mt-0.5 text-xs text-[var(--muted)]">
                              {localizeSubject(a.subject_name, lang)} · {t("dueWord")}{" "}
                              {new Date(a.due_at).toLocaleDateString(dateLocale, { day: "2-digit", month: "short" })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between border-t border-[var(--border)] pt-3.5 text-xs tabular-nums text-[var(--muted)]">
                  <span>
                    {t("attendanceWord")}{" "}
                    <b className="font-bold text-[var(--text)]">{studentInsights?.attendance_rate ?? 100}%</b>
                  </span>
                  <span>
                    {t("averageWord")} <b className="font-bold text-[var(--text)]">{studentInsights?.average_score ?? 0}%</b>
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Right 4 Cols: Paper Margin Notes */}
          <div className="flex flex-col justify-between gap-5 rounded-xl border border-[var(--border)] bg-[var(--card)] p-6 lg:col-span-4">
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
                    {t("marginNotesTitle")}
                  </div>
                  <button
                    onClick={() => onNavigate?.("notes")}
                    className="text-xs font-medium text-[var(--muted)] transition hover:text-[var(--text)]"
                  >
                    {t("openArrow")}
                  </button>
                </div>
                <div className="mt-1 text-xs text-[var(--muted)]">{t("privateNotesHint")}</div>
              </div>

              {notes.length === 0 ? (
                <div className="border-b border-dashed border-[var(--border-strong)] py-4 text-xs text-[var(--muted)]">
                  {t("emptyNotesPrefix")}{" "}
                  <button
                    onClick={() => onNavigate?.("notes")}
                    className="font-bold text-[var(--text)] underline"
                  >
                    {t("notes")}
                  </button>
                  .
                </div>
              ) : (
                <div className="space-y-0.5">
                  {notes.slice(0, 6).map((note) => (
                    <button
                      key={note.id}
                      onClick={() => handleToggleNote(note)}
                      className="flex w-full items-start gap-2.5 border-b border-dashed border-[var(--border-strong)] py-2.5 text-left text-xs transition hover:opacity-80"
                    >
                      <span className="mt-0.5 shrink-0 font-mono text-[var(--muted)]">
                        {note.is_completed ? "—" : "○"}
                      </span>
                      <span
                        className={`leading-relaxed text-[var(--text)] ${
                          note.is_completed ? "line-through opacity-50" : ""
                        }`}
                      >
                        {note.title}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-[var(--border)] pt-3.5 text-xs tabular-nums text-[var(--muted)]">
              <span>{t("activeNotesCount")}: {notes.filter((n) => !n.is_completed).length}</span>
              <span>{t("doneNotesCount")}: {notes.filter((n) => n.is_completed).length}</span>
            </div>
          </div>
        </div>

        {/* Full-Width Semester Progress Band (flies in from Left Sidebar) */}
        <SemesterProgressCard variant="dashboard" hiddenForFlight={semesterHiddenForFlight} />
      </div>
    );
  }

  /* ---------- TEACHER DASHBOARD — "WARM PAPER STATIONERY" ---------- */
  if (user?.role === "TEACHER") {
    const heroSubtitle = currentLesson
      ? `${currentLesson.start_time} — ${currentLesson.end_time} · ${t("nowClassRunning")}`
      : nextLesson
      ? `${nextLesson.start_time} — ${nextLesson.end_time} · ${t("nextLessonLow")}`
      : activeLesson
      ? `${activeLesson.start_time} — ${activeLesson.end_time} · ${t("todayBySchedule")}`
      : t("freeDayLow");

    const teacherGroupsCount = new Set(weekLessons.map((l) => l.group_name)).size;

    return (
      <div className="space-y-6 pt-1">
        {/* Editorial Stationery Date Masthead */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex items-end gap-4">
            <div className="font-display text-5xl font-extrabold leading-none tabular-nums tracking-tighter text-[var(--text)]">
              {selectedDate.getDate()}
            </div>
            <div className="pb-0.5">
              <div className="font-display text-base font-extrabold leading-tight text-[var(--text)]">
                {selectedDayFull}, {selectedMonthName}
              </div>
              <div className="mt-0.5 text-xs text-[var(--muted)]">
                {[
                  t("teacherCabinet"),
                  user.department_name
                    ? localizeOrgName(user.department_name, lang)
                    : user.faculty_name
                    ? localizeOrgName(user.faculty_name, lang)
                    : null,
                  teacherGroupsCount > 0 ? `${t("groupsInLoad")}: ${teacherGroupsCount}` : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </div>
            </div>
          </div>

          {/* Horizontal Underline Day Strip */}
          <div className="flex flex-wrap items-center gap-1 border-b border-[var(--border)]">
            {WEEKDAY_KEYS.map((d) => {
              const active = selectedDay === d.id;
              return (
                <button
                  key={d.id}
                  onClick={() => setSelectedDay(d.id)}
                  className={`border-b-2 px-3 py-2 text-xs transition ${
                    active
                      ? "rounded-t-lg border-[var(--text)] bg-[var(--rose-bg)] font-extrabold text-[var(--text)]"
                      : "border-transparent font-medium text-[var(--muted)] hover:text-[var(--text)]"
                  }`}
                >
                  {t(d.shortKey)}
                </button>
              );
            })}
          </div>
        </div>

        {/* Main 8+4 Asymmetric Paper Grid */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left 8 Cols */}
          <div className="flex flex-col gap-5 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--hero-border)] bg-[var(--hero-bg)] px-6 py-5 text-[var(--hero-text)]">
              <div className="space-y-1">
                <div className="font-mono text-xs text-[var(--hero-muted)]">{heroSubtitle}</div>
                <div className="font-display text-xl font-extrabold tracking-tight text-[var(--hero-text)]">
                  {activeLesson ? localizeSubject(activeLesson.subject_name, lang, activeLesson.subject_code) : t("noLessonsToday")}
                </div>
                <div className="text-xs text-[var(--hero-muted)]">
                  {activeLesson
                    ? `${t("groupLabel")} ${activeLesson.group_name} · ${localizeBuilding(activeLesson.building, lang)}, ${t("cabShort")} ${activeLesson.room_number}`
                    : t("freeDayTeacherSub")}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => onNavigate?.("grades")}
                  className="uni-btn-hero-outline flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold"
                >
                  <BookOpen className="h-3.5 w-3.5" /> {t("gradeJournal")}
                </button>
                <button
                  onClick={() => onNavigate?.("attendance")}
                  className="uni-btn-tea flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-extrabold"
                >
                  <QrCode className="h-3.5 w-3.5" /> {t("qrAttendanceBtn")}
                </button>
              </div>
            </div>

            {/* Flat Paper Split Sheet */}
            <div className="grid min-h-[286px] flex-1 grid-cols-1 divide-y divide-[var(--border)] rounded-xl border border-[var(--border)] bg-[var(--card)] sm:grid-cols-2 sm:divide-x sm:divide-y-0">
              {/* Left Half: Day Classes */}
              <div className="space-y-4 p-6">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
                    {t("myDayLessons")}
                  </span>
                  <button
                    onClick={() => onNavigate?.("schedule")}
                    className="text-xs font-medium text-[var(--muted)] transition hover:text-[var(--text)]"
                  >
                    {t("fullWeekArrow")}
                  </button>
                </div>

                {!studentLoaded ? (
                  <div className="space-y-4">
                    {[0, 1, 2].map((i) => (
                      <div key={i} className="flex items-start gap-4 opacity-40">
                        <div className="h-3.5 w-11 rounded bg-[var(--secondary)]" />
                        <div className="flex-1 space-y-1.5 border-l-2 border-[var(--border)] pl-3">
                          <div className="h-4 w-3/4 rounded bg-[var(--secondary)]" />
                          <div className="h-3 w-1/2 rounded bg-[var(--secondary)]" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : selectedDayLessons.length === 0 ? (
                  <div className="py-10 text-xs text-[var(--muted)]">{t("freeDayPrefix")}</div>
                ) : (
                  <div className="space-y-4">
                    {selectedDayLessons.map((lesson) => {
                      const isHighlighted =
                        selectedDay === todayDow &&
                        (currentLesson ? currentLesson.id === lesson.id : activeLesson?.id === lesson.id);
                      return (
                        <div
                          key={lesson.id}
                          onClick={() => onNavigate?.("schedule")}
                          className="group flex cursor-pointer items-start gap-4"
                        >
                          <div className="w-12 shrink-0 pt-0.5 font-mono text-xs tabular-nums text-[var(--muted)]">
                            {lesson.start_time}
                          </div>
                          <div
                            className={`flex-1 border-l-2 pl-3 transition ${
                              isHighlighted
                                ? "border-[var(--text)]"
                                : "border-[var(--border)] group-hover:border-[var(--border-strong)]"
                            }`}
                          >
                            <div
                              className={`inline-block text-sm font-bold leading-snug text-[var(--text)] ${
                                isHighlighted ? "-mx-1.5 rounded bg-[var(--rose-bg)] px-1.5 py-0.5" : ""
                              }`}
                            >
                              {localizeSubject(lesson.subject_name, lang, lesson.subject_code)}
                            </div>
                            <div className="mt-1 text-xs text-[var(--muted)]">
                              {lesson.group_name} · {localizeBuilding(lesson.building, lang)}, {lesson.room_number}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Right Half */}
              <div className="flex flex-col justify-between gap-5 p-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
                      {t("assignmentReview")}
                    </span>
                    <button
                      onClick={() => onNavigate?.("assignments")}
                      className="text-xs font-medium text-[var(--muted)] transition hover:text-[var(--text)]"
                    >
                      {t("allTasksArrow")}
                    </button>
                  </div>

                  {assignments.length === 0 ? (
                    <div className="py-6 text-xs text-[var(--muted)]">{t("noActiveTasks")}</div>
                  ) : (
                    <div className="space-y-3.5">
                      {assignments.slice(0, 4).map((a) => (
                        <div
                          key={a.id}
                          onClick={() => onNavigate?.("assignments")}
                          className="cursor-pointer transition hover:opacity-80"
                        >
                          <div className="text-sm font-bold text-[var(--text)]">{localizeAssignmentTitle(a.title, lang)}</div>
                          <div className="mt-0.5 text-xs text-[var(--muted)]">
                            {localizeSubject(a.subject_name, lang)} · {t("dueWord")}{" "}
                            {new Date(a.due_at).toLocaleDateString(dateLocale, { day: "2-digit", month: "short" })}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between border-t border-[var(--border)] pt-3.5 text-xs tabular-nums text-[var(--muted)]">
                  <span>
                    {t("groupAttendanceWord")} <b className="font-bold text-[var(--text)]">{stats?.average_attendance ?? 100}%</b>
                  </span>
                  <span>
                    {t("freeRoomsShort")} <b className="font-bold text-[var(--text)]">{stats?.free_classrooms_now ?? 0}</b>
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Right 4 Cols */}
          <div className="flex flex-col justify-between gap-5 rounded-xl border border-[var(--border)] bg-[var(--card)] p-6 lg:col-span-4">
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
                    {t("daySummaryNotes")}
                  </div>
                  <button
                    onClick={() => onNavigate?.("groups")}
                    className="text-xs font-medium text-[var(--muted)] transition hover:text-[var(--text)]"
                  >
                    {t("groupsArrow")}
                  </button>
                </div>
                <div className="mt-1 text-xs text-[var(--muted)]">{t("teacherQuickSub")}</div>
              </div>

              <div className="divide-y divide-dashed divide-[var(--border-strong)] text-xs">
                <div className="flex justify-between py-2">
                  <span className="text-[var(--muted)]">{t("lessonsTodayShort")}</span>
                  <span className="font-mono font-bold text-[var(--text)]">{todayLessons.length}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-[var(--muted)]">{t("lessonsWeekShort")}</span>
                  <span className="font-mono font-bold text-[var(--text)]">{weekLessons.length}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-[var(--muted)]">{t("activeAssignments")}</span>
                  <span className="font-mono font-bold text-[var(--text)]">{assignments.length}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-[var(--muted)]">{t("avgAttendance")}</span>
                  <span className="font-mono font-bold text-[var(--text)]">{stats?.average_attendance ?? 0}%</span>
                </div>
              </div>

              {notes.length > 0 && (
                <div className="space-y-1 pt-2">
                  <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
                    {t("notes")}
                  </div>
                  {notes.slice(0, 3).map((note) => (
                    <button
                      key={note.id}
                      onClick={() => handleToggleNote(note)}
                      className="flex w-full items-start gap-2 border-b border-dashed border-[var(--border-strong)] py-2 text-left text-xs transition hover:opacity-80"
                    >
                      <span className="mt-0.5 shrink-0 font-mono text-[var(--muted)]">
                        {note.is_completed ? "—" : "○"}
                      </span>
                      <span className={note.is_completed ? "line-through opacity-50" : "text-[var(--text)]"}>
                        {note.title}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-[var(--border)] pt-3.5 text-xs text-[var(--muted)]">
              <button
                onClick={() => onNavigate?.("classrooms")}
                className="font-medium transition hover:text-[var(--text)]"
              >
                {t("classroomsArrow")}
              </button>
              <button
                onClick={() => onNavigate?.("assistant")}
                className="font-semibold text-[var(--text)] transition hover:opacity-80"
              >
                {t("aiArrow")}
              </button>
            </div>
          </div>
        </div>

        {/* Full-Width Semester Progress Band */}
        <SemesterProgressCard variant="dashboard" hiddenForFlight={semesterHiddenForFlight} />
      </div>
    );
  }

  /* ---------- ADMIN DASHBOARD (HYBRID 1 + 7: VUEXY PULSE × EXECUTIVE BENTO) ---------- */
  const adminFirstName =
    user?.profile?.first_name ||
    user?.profile?.full_name?.trim().split(/\s+/)[1] ||
    user?.username ||
    "Admin";
  const activeDayBar = adminDayBars.find((d) => d.id === adminSelectedDay) || adminDayBars[0];
  const attendanceRate = Math.min(100, Math.max(0, Math.round(stats?.average_attendance ?? 0)));
  const totalUsersCount = (stats?.total_students ?? 0) + (stats?.total_teachers ?? 0) + 2;
  const freeRoomsPct =
    stats && stats.total_classrooms > 0
      ? Math.min(100, Math.round((stats.free_classrooms_now / stats.total_classrooms) * 100))
      : 100;
  const activeTasksPct = Math.min(100, Math.max(12, (stats?.active_assignments ?? 0) * 10));
  const groupCountDisplay = stats?.total_groups ?? perf?.by_group?.length ?? 0;

  // 30 radial segments for the Vuexy-style Attendance Gauge (-120°..+120°)
  const gaugeSegments = Array.from({ length: 30 }, (_, idx) => {
    const litCount = Math.round((attendanceRate / 100) * 30);
    const angle = -120 + (idx / 29) * 240;
    const isLit = idx < litCount;
    const ratio = idx / 29;
    const color = !isLit
      ? "var(--secondary)"
      : ratio < 0.38
      ? "var(--purple)"
      : ratio < 0.72
      ? "var(--coral)"
      : "var(--tea)";
    return { idx, angle, color };
  });

  const formatAuditTime = (iso: string) => {
    try {
      return new Date(iso).toLocaleTimeString(dateLocale, { hour: "2-digit", minute: "2-digit" });
    } catch {
      return "";
    }
  };

  return (
    <div className="space-y-4">
      {/* ROW 1: Campus Hero (6 cols) + 2 Wave KPI Cards (3 + 3 cols) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Hero Card */}
        <div
          className="relative flex flex-col justify-between overflow-hidden rounded-2xl border p-6 lg:col-span-6"
          style={{
            background: dark
              ? "linear-gradient(135deg, #2d2137 0%, #3c2b49 100%)"
              : "linear-gradient(135deg, #FFFFFF 0%, #FCE4EC 100%)",
            borderColor: "var(--hero-border)",
            color: "var(--hero-text)",
            boxShadow: "var(--shadow-hero)",
          }}
        >
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[11px] font-bold"
                  style={{ backgroundColor: "var(--tea-badge-bg)", color: "var(--tea)" }}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--tea)]" />
                  {t("adminCampusOnline")}
                </span>
                <span className="font-mono text-[11px]" style={{ color: "var(--hero-muted)" }}>
                  uniline_auth ● OK · uniline_academic ● OK
                </span>
              </div>
              <h2 className="mt-3.5 font-display text-xl font-extrabold tracking-tight">
                {t("adminWelcome")}, {adminFirstName}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed" style={{ color: "var(--hero-muted)" }}>
                {t("adminHeroSummaryToday")}{" "}
                <b className="text-[var(--hero-text)]">
                  {stats?.lessons_today ?? todayLessons.length} {t("lessonsUnit")}
                </b>{" "}
                · {groupCountDisplay} {t("adminHeroGroupsWord")},{" "}
                {(stats?.cancelled_lessons ?? 0) === 0
                  ? t("adminHeroNoCancellations")
                  : `${t("adminHeroCancelled")}: ${stats?.cancelled_lessons}`}
                . {t("adminHeroFreeRooms")}{" "}
                <b className="text-[var(--tea)]">
                  {stats?.free_classrooms_now ?? 0} / {stats?.total_classrooms ?? 0}
                </b>
                .
              </p>
            </div>
            <div
              className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-2xl font-mono text-sm font-black sm:flex"
              style={{ backgroundColor: "var(--hero-badge-bg)", color: "var(--tea)" }}
            >
              UL
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handlePingDatabases}
              disabled={dbCheckState === "checking"}
              className="uni-btn-tea inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold transition active:scale-[0.98]"
            >
              <Zap className="h-3.5 w-3.5" />
              {dbCheckState === "checking"
                ? t("adminCheckingDb")
                : dbCheckState === "ok" && dbLatencyMs !== null
                ? `✓ 2 БД OK (${dbLatencyMs} ms)`
                : t("adminCheckDb")}
            </button>
            <button
              type="button"
              onClick={() => onNavigate?.("schedule")}
              className="rounded-xl px-3.5 py-2 text-xs font-semibold transition hover:opacity-90"
              style={{
                backgroundColor: dark ? "rgba(255, 255, 255, 0.11)" : "#FFFFFF",
                border: dark ? undefined : "1px solid var(--border)",
                color: "var(--hero-text)",
              }}
            >
              {t("schedule")} →
            </button>
            <button
              type="button"
              onClick={() => onNavigate?.("users")}
              className="rounded-xl px-3.5 py-2 text-xs font-semibold transition hover:opacity-90"
              style={{
                backgroundColor: dark ? "rgba(255, 255, 255, 0.07)" : "rgba(233, 30, 120, 0.08)",
                color: dark ? "var(--hero-muted)" : "var(--accent)",
              }}
            >
              {t("adminNewUserShort")}
            </button>
          </div>
        </div>

        {/* Wave KPI 1: Campus Contingent */}
        <button
          type="button"
          onClick={() => onNavigate?.("users")}
          className="uni-card group flex flex-col justify-between overflow-hidden rounded-2xl text-left transition hover:border-[var(--border-strong)] lg:col-span-3"
        >
          <div className="p-5 pb-2">
            <div className="flex items-center justify-between gap-2">
              <div
                className="flex h-9 w-9 items-center justify-center rounded-xl"
                style={{ backgroundColor: "var(--mint-bg)", color: "var(--mint)" }}
              >
                <Users className="h-4 w-4" />
              </div>
              <span
                className="rounded-lg px-2 py-0.5 font-mono text-[11px] font-bold"
                style={{ backgroundColor: "var(--mint-bg)", color: "var(--mint)" }}
              >
                {groupCountDisplay} {t("adminHeroGroupsWord")}
              </span>
            </div>
            <div className="mt-3.5 flex items-baseline gap-2 tabular-nums">
              <span className="font-mono text-2xl font-extrabold text-[var(--text)]">
                {stats?.total_students ?? 0}
              </span>
              <span className="text-xs text-[var(--muted)]">
                {t("adminStudentsShort")} · <b className="text-[var(--text)]">{stats?.total_teachers ?? 0}</b>{" "}
                {t("adminTeachersShort")}
              </span>
            </div>
            <div className="mt-0.5 text-xs text-[var(--muted)]">{t("adminContingent")}</div>
          </div>
          <svg viewBox="0 0 240 56" className="h-14 w-full" preserveAspectRatio="none">
            <defs>
              <linearGradient id="adminWaveTea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={dark ? "#c5cb83" : "#2E9E6B"} stopOpacity="0.32" />
                <stop offset="100%" stopColor={dark ? "#c5cb83" : "#2E9E6B"} stopOpacity="0" />
              </linearGradient>
            </defs>
            <path
              d="M0 44 C 40 24, 80 34, 125 18 S 190 26, 240 10 L240 56 L0 56 Z"
              fill="url(#adminWaveTea)"
            />
            <path
              d="M0 44 C 40 24, 80 34, 125 18 S 190 26, 240 10"
              fill="none"
              stroke="var(--mint)"
              strokeWidth="2.4"
            />
          </svg>
        </button>

        {/* Wave KPI 2: Average Performance */}
        <button
          type="button"
          onClick={() => onNavigate?.("grades")}
          className="uni-card group flex flex-col justify-between overflow-hidden rounded-2xl text-left transition hover:border-[var(--border-strong)] lg:col-span-3"
        >
          <div className="p-5 pb-2">
            <div className="flex items-center justify-between gap-2">
              <div
                className="flex h-9 w-9 items-center justify-center rounded-xl"
                style={{ backgroundColor: "var(--blue-bg)", color: "var(--blue)" }}
              >
                <TrendingUp className="h-4 w-4" />
              </div>
              <span
                className="rounded-lg px-2 py-0.5 font-mono text-[11px] font-bold"
                style={{ backgroundColor: "var(--blue-bg)", color: "var(--blue)" }}
              >
                {subjectsCount || 15} {t("adminSubjectsShort")}
              </span>
            </div>
            <div className="mt-3.5 flex items-baseline gap-2 tabular-nums">
              <span className="font-mono text-2xl font-extrabold text-[var(--text)]">
                {stats ? `${stats.average_performance}%` : "—"}
              </span>
              {perf?.by_group && perf.by_group.length > 0 && (
                <span className="font-mono text-[11px] font-bold" style={{ color: "var(--mint)" }}>
                  {perf.by_group.length} {t("adminHeroGroupsWord")}
                </span>
              )}
            </div>
            <div className="mt-0.5 text-xs text-[var(--muted)]">{t("avgPerformance")}</div>
          </div>
          <svg viewBox="0 0 240 56" className="h-14 w-full" preserveAspectRatio="none">
            <defs>
              <linearGradient id="adminWaveBlue" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={dark ? "#9fb2d6" : "#4F6FA8"} stopOpacity="0.32" />
                <stop offset="100%" stopColor={dark ? "#9fb2d6" : "#4F6FA8"} stopOpacity="0" />
              </linearGradient>
            </defs>
            <path
              d="M0 40 C 45 30, 90 14, 140 24 S 195 10, 240 14 L240 56 L0 56 Z"
              fill="url(#adminWaveBlue)"
            />
            <path
              d="M0 40 C 45 30, 90 14, 140 24 S 195 10, 240 14"
              fill="none"
              stroke="var(--blue)"
              strokeWidth="2.4"
            />
          </svg>
        </button>
      </div>

      {/* ROW 2: Bento 5 + 4 + 3 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* COL 1 (5 cols): Weekly Schedule Load Bars + 2x2 Progress Metrics */}
        <div className="uni-card flex flex-col justify-between space-y-5 rounded-2xl p-5 lg:col-span-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-sm font-extrabold text-[var(--text)]">{t("adminWeeklyLoad")}</div>
              <div className="mt-0.5 text-xs text-[var(--muted)]">
                {activeDayBar?.fullLabel}
                {activeDayBar?.isToday ? ` (${t("adminTodayTag")})` : ""}:{" "}
                <b className="text-[var(--text)]">
                  {activeDayBar?.count ?? 0} {t("lessonsUnit")}
                </b>{" "}
                · {t("adminTotalPerWeek")} {adminWeeklyTotal}
              </div>
            </div>
            <span className="shrink-0 rounded-lg border border-[var(--border)] bg-[var(--secondary)] px-2.5 py-1 font-mono text-[11px] text-[var(--muted)]">
              {t("weekShort")}
            </span>
          </div>

          {/* Interactive Bars */}
          <div className="flex h-36 items-end justify-between gap-2.5 pt-3">
            {adminDayBars.map((d) => {
              const isSelected = d.id === adminSelectedDay;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setAdminSelectedDay(d.id)}
                  className="group flex h-full flex-1 flex-col items-center justify-end gap-1.5"
                >
                  <span
                    className={`font-mono text-[10px] tabular-nums transition ${
                      isSelected ? "font-extrabold text-[var(--text)]" : "text-[var(--muted)]"
                    }`}
                  >
                    {d.count}
                  </span>
                  <div
                    className="w-5 rounded-t-lg transition-all duration-200 sm:w-6"
                    style={{
                      height: `${d.pct}%`,
                      backgroundColor: isSelected ? "var(--tea)" : "var(--purple)",
                      opacity: isSelected ? 1 : dark ? 0.45 : 0.35,
                    }}
                  />
                  <span
                    className={`font-mono text-[10px] transition ${
                      isSelected ? "font-extrabold text-[var(--text)]" : "text-[var(--muted)]"
                    }`}
                  >
                    {d.shortLabel}
                  </span>
                </button>
              );
            })}
          </div>

          {/* 2x2 Progress Bars */}
          <div className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-[var(--border)] pt-4 text-xs">
            <div>
              <div className="flex justify-between">
                <span className="text-[var(--muted)]">{t("adminSemesterLabel")}</span>
                <b className="font-mono text-[var(--text)]">78%</b>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--secondary)]">
                <div className="h-full rounded-full" style={{ width: "78%", backgroundColor: "var(--purple)" }} />
              </div>
            </div>
            <div>
              <div className="flex justify-between">
                <span className="text-[var(--muted)]">{t("classrooms")}</span>
                <b className="font-mono text-[var(--text)]">
                  {stats?.free_classrooms_now ?? 0} / {stats?.total_classrooms ?? 0}
                </b>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--secondary)]">
                <div className="h-full rounded-full" style={{ width: `${freeRoomsPct}%`, backgroundColor: "var(--tea)" }} />
              </div>
            </div>
            <div>
              <div className="flex justify-between">
                <span className="text-[var(--muted)]">{t("activeAssignments")}</span>
                <b className="font-mono text-[var(--text)]">{stats?.active_assignments ?? 0}</b>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--secondary)]">
                <div className="h-full rounded-full" style={{ width: `${activeTasksPct}%`, backgroundColor: "var(--yellow)" }} />
              </div>
            </div>
            <div>
              <div className="flex justify-between">
                <span className="text-[var(--muted)]">{t("cancelledLessons")}</span>
                <b
                  className="font-mono"
                  style={{ color: (stats?.cancelled_lessons ?? 0) === 0 ? "var(--mint)" : "var(--coral)" }}
                >
                  {stats?.cancelled_lessons ?? 0}
                </b>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--secondary)]">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: (stats?.cancelled_lessons ?? 0) === 0 ? "100%" : "45%",
                    backgroundColor: (stats?.cancelled_lessons ?? 0) === 0 ? "var(--blue)" : "var(--coral)",
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* COL 2 (4 cols): Segmented Attendance Gauge + Lesson Type Breakdown */}
        <div className="uni-card flex flex-col justify-between space-y-3 rounded-2xl p-5 lg:col-span-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-sm font-extrabold text-[var(--text)]">{t("adminAttendanceAndStructure")}</div>
              <div className="mt-0.5 text-xs text-[var(--muted)]">{t("adminAvgAcrossGroups")}</div>
            </div>
            <span
              className="rounded-lg px-2 py-0.5 font-mono text-[11px] font-bold"
              style={{ backgroundColor: "var(--yellow-bg)", color: "var(--yellow)" }}
            >
              Live
            </span>
          </div>

          {/* 30-Segment Radial Gauge */}
          <div className="flex items-center justify-center py-1">
            <svg viewBox="0 0 220 146" className="h-36 w-56">
              {gaugeSegments.map((seg) => (
                <rect
                  key={seg.idx}
                  x="107.5"
                  y="14"
                  width="5"
                  height="15"
                  rx="2.2"
                  fill={seg.color}
                  transform={`rotate(${seg.angle} 110 98)`}
                />
              ))}
              <text x="110" y="84" textAnchor="middle" fill="var(--muted)" fontSize="10.5">
                {t("avgAttendance")}
              </text>
              <text
                x="110"
                y="113"
                textAnchor="middle"
                fill="var(--text)"
                fontSize="27"
                fontWeight="800"
                fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              >
                {attendanceRate}%
              </text>
            </svg>
          </div>

          {/* Lesson Type Structure */}
          <div className="space-y-2 border-t border-[var(--border)] pt-3 text-xs">
            {adminLessonMix.map((row) => (
              <div key={row.key} className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-[var(--text)]">
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: row.color }} />
                  {row.label}
                </span>
                <span className="font-mono font-bold text-[var(--text)]">{row.pct}%</span>
              </div>
            ))}
          </div>
        </div>

        {/* COL 3 (3 cols): Quick Control + Recent Audit Feed */}
        <div className="uni-card flex flex-col justify-between space-y-4 rounded-2xl p-5 text-xs lg:col-span-3">
          <div className="space-y-2.5">
            <div className="text-sm font-extrabold text-[var(--text)]">{t("adminQuickControl")}</div>
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => onNavigate?.("users")}
                className="flex w-full items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--secondary)] px-3 py-2 font-semibold text-[var(--text)] transition hover:bg-[var(--rose-bg)]"
              >
                <span>{t("users")}</span>
                <span className="font-mono text-[var(--muted)]">{totalUsersCount} →</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate?.("classrooms")}
                className="flex w-full items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--secondary)] px-3 py-2 font-semibold text-[var(--text)] transition hover:bg-[var(--rose-bg)]"
              >
                <span>{t("classrooms")}</span>
                <span className="font-mono text-[var(--muted)]">{stats?.total_classrooms ?? 0} →</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate?.("grades")}
                className="flex w-full items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--secondary)] px-3 py-2 font-semibold text-[var(--text)] transition hover:bg-[var(--rose-bg)]"
              >
                <span>{t("adminGroupsAndGrades")}</span>
                <span className="font-mono text-[var(--muted)]">{groupCountDisplay} →</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate?.("notifications")}
                className="flex w-full items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--secondary)] px-3 py-2 font-semibold text-[var(--text)] transition hover:bg-[var(--rose-bg)]"
              >
                <span>{t("adminBroadcast")}</span>
                <span className="font-mono text-[var(--muted)]">+</span>
              </button>
            </div>
          </div>

          <div className="space-y-2 border-t border-[var(--border)] pt-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                {t("adminRecentAudit")}
              </span>
              <button
                type="button"
                onClick={() => onNavigate?.("audit")}
                className="font-semibold text-[var(--muted)] transition hover:text-[var(--text)]"
              >
                {t("adminAllArrow")}
              </button>
            </div>
            {auditLogs.length === 0 ? (
              <div className="py-1 text-[11px] text-[var(--muted)]">{t("adminNoAuditYet")}</div>
            ) : (
              <div className="space-y-1.5 text-[11px]">
                {auditLogs.slice(0, 3).map((log) => (
                  <div key={log.id} className="flex items-center justify-between gap-2">
                    <span className="truncate text-[var(--text)]">
                      <b className="font-mono text-[var(--mint)]">{log.action.split("_")[0]}</b> ·{" "}
                      {log.actor_username || log.entity_type}
                    </span>
                    <span className="shrink-0 font-mono text-[var(--muted)]">
                      {formatAuditTime(log.created_at)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
