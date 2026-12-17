import React, { useEffect, useMemo, useState } from "react";
import { MapPin, Plus } from "lucide-react";
import { useApp } from "../../contexts/AppContext";
import { SelectField } from "../../components/SelectField";
import { getDateLocale } from "../../i18n/translations";
import { localizeBuilding, localizeLessonType, localizeSubject } from "../../i18n/academic";
import { useSchedule } from "../../hooks/useSchedule";
import type { ScheduleItem } from "../../types";
import { filterAndSortScheduleByDay, getBreakMinutes, toMinutes } from "../../utils/schedule";
import { LessonQuickNoteBox } from "./LessonQuickNoteBox";
import { RoomFinderModal } from "./RoomFinderModal";
import { AddScheduleModal } from "./AddScheduleModal";

const WEEKDAY_KEYS: Record<number, { shortKey: string; fullKey: string }> = {
  1: { shortKey: "mon", fullKey: "monFull" },
  2: { shortKey: "tue", fullKey: "tueFull" },
  3: { shortKey: "wed", fullKey: "wedFull" },
  4: { shortKey: "thu", fullKey: "thuFull" },
  5: { shortKey: "fri", fullKey: "friFull" },
  6: { shortKey: "sat", fullKey: "satFull" },
};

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

export const SmartSchedulePage: React.FC = () => {
  const { user, lang, t } = useApp();
  const {
    items,
    mode,
    setMode,
    todayDow,
    selectedDay,
    setSelectedDay,
    search,
    setSearch,
    selectedGroup,
    setSelectedGroup,
    teacherScope,
    setTeacherScope,
    groups,
    subjects,
    teachers,
    classrooms,
    semesters,
    nowMin,
    dayItems,
    isViewingToday,
    currentLesson,
    nextLesson,
    reloadSchedule,
    exportSchedule,
  } = useSchedule();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showRoomFinder, setShowRoomFinder] = useState(false);

  const isSearching = search.trim().length > 0;

  // When searching, show all matches across the entire week so nothing is hidden behind a single day filter
  const visibleItems = useMemo(() => {
    if (isSearching) {
      return filterAndSortScheduleByDay(items, 0);
    }
    return dayItems;
  }, [isSearching, items, dayItems]);

  // Keep a valid lesson selected for the right-hand "Проездной" margin card
  useEffect(() => {
    if (visibleItems.length === 0) {
      setSelectedId(null);
      return;
    }
    const stillVisible = visibleItems.some((l) => l.id === selectedId);
    if (!stillVisible) {
      const preferred =
        (currentLesson && visibleItems.find((l) => l.id === currentLesson.id)) || visibleItems[0];
      setSelectedId(preferred.id);
    }
  }, [visibleItems, selectedId, currentLesson]);

  const selectedLesson: ScheduleItem | null = useMemo(
    () => visibleItems.find((l) => l.id === selectedId) || visibleItems[0] || null,
    [visibleItems, selectedId]
  );

  const days = [
    { id: 1, label: t("mon") },
    { id: 2, label: t("tue") },
    { id: 3, label: t("wed") },
    { id: 4, label: t("thu") },
    { id: 5, label: t("fri") },
    { id: 6, label: t("sat") },
    { id: 0, label: t("allWeek") },
  ];

  const selectedDate = useMemo(
    () => (selectedDay === 0 ? getDateForWeekday(todayDow) : getDateForWeekday(selectedDay)),
    [selectedDay, todayDow]
  );
  const selectedMonthName = selectedDate.toLocaleDateString(getDateLocale(lang), { month: "long" });
  const mastheadNumber = selectedDay === 0 ? "15" : String(selectedDate.getDate());
  const selectedDayFull = WEEKDAY_KEYS[selectedDay] ? t(WEEKDAY_KEYS[selectedDay].fullKey) : t("schedule");
  const mastheadTitle = selectedDay === 0 ? t("fullWeekTitle") : `${selectedDayFull}, ${selectedMonthName}`;

  const isTeacher = user?.role === "TEACHER";
  const activeGroupLabel =
    selectedGroup
      ? groups.find((g) => g.id === selectedGroup)?.name || t("groupLabel")
      : user?.group_name || (isTeacher ? (teacherScope === "MINE" ? t("allMyGroups") : t("allGroups")) : t("allGroups"));

  const myLessonsCountInView = useMemo(
    () => visibleItems.filter((l) => l.is_my_lesson).length,
    [visibleItems],
  );

  const handleTeacherScopeChange = (nextScope: "MINE" | "GROUP") => {
    setTeacherScope(nextScope);
    if (nextScope === "GROUP" && !selectedGroup && groups.length > 0) {
      setSelectedGroup(groups[0].id);
    }
  };

  return (
    <div className="space-y-5 pt-1">
      {/* Warm Notebook Calendar Masthead + Day Tabs (No Scrollbars, Always Highlighted) */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-end gap-4">
          <div className="font-display text-5xl font-extrabold leading-none tabular-nums tracking-tighter text-[var(--text)]">
            {mastheadNumber}
          </div>
          <div className="pb-0.5">
            <div className="font-display text-base font-extrabold leading-tight text-[var(--text)]">
              {mastheadTitle}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--muted)]">
              <span>
                {isTeacher
                  ? teacherScope === "MINE"
                    ? `${t("myLessonsMode")} · ${activeGroupLabel}`
                    : `${t("groupScheduleMode")} ${activeGroupLabel}`
                  : `${t("scheduleOf")} ${activeGroupLabel}`}
              </span>
              <span>·</span>
              <button
                onClick={() => setMode("LINE")}
                className={`transition ${mode === "LINE" ? "font-extrabold text-[var(--text)] underline" : "hover:text-[var(--text)]"}`}
              >
                {t("lineMode")}
              </button>
              <button
                onClick={() => setMode("TABLE")}
                className={`transition ${mode === "TABLE" ? "font-extrabold text-[var(--text)] underline" : "hover:text-[var(--text)]"}`}
              >
                {t("tableMode")}
              </button>
              <span>·</span>
              <button onClick={() => exportSchedule("ics")} className="transition hover:text-[var(--text)]">
                ICS
              </button>
              <button onClick={() => exportSchedule("pdf")} className="transition hover:text-[var(--text)]">
                PDF
              </button>
            </div>
          </div>
        </div>

        {/* Clean Day Strip — wraps cleanly, zero scrollbars, clear active highlight */}
        <div className="flex flex-wrap items-center gap-1 border-b border-[var(--border)]">
          {days.map((d) => {
            const active = !isSearching && selectedDay === d.id;
            return (
              <button
                key={d.id}
                onClick={() => {
                  setSelectedDay(d.id);
                  if (isSearching) setSearch("");
                }}
                className={`border-b-2 px-3 py-2 text-xs transition ${
                  active
                    ? "rounded-t-lg border-[var(--text)] bg-[var(--rose-bg)] font-extrabold text-[var(--text)]"
                    : "border-transparent font-medium text-[var(--muted)] hover:text-[var(--text)]"
                }`}
              >
                {d.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Quiet Underlined Search & Role Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
        <div className="flex min-w-[220px] flex-1 items-center gap-2">
          <span className="text-xs font-semibold text-[var(--muted)]">{t("searchLabel")}</span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isTeacher ? t("searchSchedTeacher") : t("searchSchedStudent")}
            className="min-w-0 flex-1 bg-transparent text-xs text-[var(--text)] outline-none placeholder:text-[var(--muted)]"
          />
          {isSearching && (
            <button
              onClick={() => setSearch("")}
              className="text-xs font-semibold text-[var(--muted)] transition hover:text-[var(--text)]"
            >
              {t("reset")}
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          {isTeacher && (
            <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--secondary)] p-0.5">
              <button
                type="button"
                onClick={() => handleTeacherScopeChange("MINE")}
                className={`rounded-md px-2.5 py-1 text-xs transition ${
                  teacherScope === "MINE"
                    ? "bg-[var(--rose-bg)] font-extrabold text-[var(--text)]"
                    : "font-medium text-[var(--muted)] hover:text-[var(--text)]"
                }`}
              >
                {t("myLessonsMode")}
              </button>
              <button
                type="button"
                onClick={() => handleTeacherScopeChange("GROUP")}
                className={`rounded-md px-2.5 py-1 text-xs transition ${
                  teacherScope === "GROUP"
                    ? "bg-[var(--rose-bg)] font-extrabold text-[var(--text)]"
                    : "font-medium text-[var(--muted)] hover:text-[var(--text)]"
                }`}
              >
                {t("groupScheduleMode")}
              </button>
            </div>
          )}

          {groups.length > 0 && user?.role !== "STUDENT" && (
            <SelectField
              compact
              align="right"
              value={selectedGroup}
              onChange={setSelectedGroup}
              staticWhenSingle={false}
              className="min-w-[148px]"
              options={[
                {
                  value: "",
                  label: isTeacher && teacherScope === "MINE" ? t("allMyGroups") : t("allGroups"),
                },
                ...groups.map((g) => ({ value: g.id, label: g.name, meta: `${g.students_count}` })),
              ]}
            />
          )}

          {(user?.role === "ADMIN" || user?.role === "TEACHER") && (
            <>
              <button
                onClick={() => setShowRoomFinder(true)}
                className="flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--card)] px-2.5 py-1.5 text-xs font-semibold text-[var(--text)] transition hover:border-[var(--border-strong)]"
              >
                <MapPin className="h-3.5 w-3.5 text-[var(--muted)]" />
                {t("roomFinder")}
              </button>
              <button
                onClick={() => setShowAddModal(true)}
                className="uni-btn-tea flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-extrabold"
              >
                <Plus className="h-3.5 w-3.5" />
                {t("add")}
              </button>
            </>
          )}

          <span className="text-[var(--muted)]">
            {isSearching ? (
              <>
                {t("foundInWeek")}: <b className="text-[var(--text)]">{visibleItems.length}</b>
              </>
            ) : isTeacher ? (
              teacherScope === "GROUP" ? (
                myLessonsCountInView > 0 ? (
                  <span className="font-bold text-[var(--mint)]">
                    {t("yourLessonsInView")}: {myLessonsCountInView}
                  </span>
                ) : (
                  <span>{t("noYourLessonsHere")}</span>
                )
              ) : (
                t("onlyYourLessons")
              )
            ) : (
              t("publicData")
            )}
          </span>
        </div>
      </div>

      {/* Subtle Matte Plum Live Banner (only when viewing today & active/next class exists) */}
      {!isSearching && isViewingToday && (currentLesson || nextLesson) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--hero-border)] bg-[var(--hero-bg)] px-5 py-3 text-xs text-[var(--hero-text)]">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono text-[var(--hero-muted)]">
              {currentLesson
                ? `${currentLesson.start_time}–${currentLesson.end_time} · ${t("nowShort")}`
                : nextLesson
                ? `${nextLesson.start_time}–${nextLesson.end_time} · ${t("nextShort")}`
                : ""}
            </span>
            <span className="font-display text-sm font-extrabold">
              {localizeSubject((currentLesson || nextLesson)?.subject_name, lang, (currentLesson || nextLesson)?.subject_code)}
            </span>
            <span className="text-[var(--hero-muted)]">
              {localizeBuilding((currentLesson || nextLesson)?.building, lang)}, {t("cabShort")}{" "}
              {(currentLesson || nextLesson)?.room_number}
            </span>
          </div>
          <span className="font-mono font-bold text-[var(--tea)]">
            {currentLesson
              ? `${t("leftMinutes")} ${toMinutes(currentLesson.end_time) - nowMin} ${t("minShort")}`
              : nextLesson
              ? `${t("inMinutes")} ${toMinutes(nextLesson.start_time) - nowMin} ${t("minShort")}`
              : ""}
          </span>
        </div>
      )}

      {/* Main 8+4 Split: Notebook Sheet (Left) + Inline Margin "Проездной" (Right) */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        {/* Left 8 Cols: Schedule Sheet or Ledger Table */}
        <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-6 lg:col-span-8">
          <div className="mb-4 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
              {isSearching
                ? `${t("searchLabel")} «${search.trim()}»`
                : selectedDay === 0
                ? t("fullWeekTitle")
                : selectedDayFull}
            </span>
            <span className="text-xs tabular-nums text-[var(--muted)]">
              {visibleItems.length} {t("lessonsUnit")}
            </span>
          </div>

          {visibleItems.length === 0 ? (
            <div className="py-14 text-center">
              <div className="font-display text-base font-extrabold text-[var(--text)]">
                {isSearching
                  ? t("noMatches")
                  : isTeacher && teacherScope === "MINE" && selectedGroup
                  ? `${t("noYourLessonsInGroup")} ${activeGroupLabel}`
                  : t("freeDayTitle")}
              </div>
              <p className="mt-1 text-xs text-[var(--muted)]">
                {isSearching ? t("noMatchesSub") : t("noLessonsDaySub")}
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-center gap-4">
                {isSearching ? (
                  <button
                    onClick={() => setSearch("")}
                    className="border-b border-[var(--text)] pb-0.5 text-xs font-bold text-[var(--text)]"
                  >
                    {t("resetSearch")}
                  </button>
                ) : (
                  <>
                    <button
                      onClick={() => setSelectedDay(0)}
                      className="border-b border-[var(--text)] pb-0.5 text-xs font-bold text-[var(--text)]"
                    >
                      {t("showFullWeek")}
                    </button>
                    {isTeacher && teacherScope === "MINE" && selectedGroup && (
                      <button
                        onClick={() => handleTeacherScopeChange("GROUP")}
                        className="border-b border-[var(--muted)] pb-0.5 text-xs font-semibold text-[var(--muted)] transition hover:border-[var(--text)] hover:text-[var(--text)]"
                      >
                        {t("viewFullGroupSchedule")} {activeGroupLabel}
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          ) : mode === "LINE" ? (
            <div className="space-y-4">
              {visibleItems.map((lesson, idx) => {
                const isSelected = selectedLesson?.id === lesson.id;
                const isNow = currentLesson?.id === lesson.id;
                const prev = idx > 0 ? visibleItems[idx - 1] : null;
                const breakMins = !isSearching && selectedDay !== 0 ? getBreakMinutes(prev, lesson) : 0;

                return (
                  <React.Fragment key={lesson.id}>
                    {breakMins > 0 && prev && (
                      <div className="border-b border-dashed border-[var(--border-strong)] pb-2 pl-16 text-xs text-[var(--muted)]">
                        {breakMins >= 30 ? `${t("windowLabel")} ${breakMins} ${t("minShort")}` : `${t("breakLabel")} ${breakMins} ${t("minShort")}`} · {prev.end_time}–
                        {lesson.start_time}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => setSelectedId(lesson.id)}
                      className="group flex w-full items-start gap-4 text-left transition"
                    >
                      <div
                        className={`w-12 shrink-0 pt-0.5 font-mono text-xs tabular-nums ${
                          isSelected ? "text-[var(--text)]" : "text-[var(--muted)]"
                        }`}
                      >
                        <div className={isSelected ? "font-extrabold" : "font-semibold"}>{lesson.start_time}</div>
                        <div className="opacity-75">
                          {selectedDay === 0 || isSearching
                            ? WEEKDAY_KEYS[lesson.day_of_week]
                              ? t(WEEKDAY_KEYS[lesson.day_of_week].shortKey)
                              : lesson.end_time
                            : lesson.end_time}
                        </div>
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
                            {localizeSubject(lesson.subject_name, lang, lesson.subject_code)}
                          </span>
                          <span className="font-mono text-xs font-semibold text-[var(--text)]">
                            {localizeBuilding(lesson.building, lang)}, {lesson.room_number}
                          </span>
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--muted)]">
                          <span>{lesson.teacher_name}</span>
                          <span>·</span>
                          <span>{localizeLessonType(lesson.lesson_type, lang)}</span>
                          {user?.role !== "STUDENT" && (
                            <>
                              <span>·</span>
                              <span className="font-mono font-semibold text-[var(--text)]">{lesson.group_name}</span>
                            </>
                          )}
                          {isTeacher && teacherScope === "GROUP" && lesson.is_my_lesson && (
                            <span className="rounded bg-[var(--mint-bg)] px-1.5 py-0.5 text-[10px] font-extrabold text-[var(--mint)]">
                              {t("yourLessonBadge")}
                            </span>
                          )}
                          {isNow && <span className="font-bold text-[var(--mint)]">· {t("nowOngoing")}</span>}
                        </div>
                      </div>
                    </button>
                  </React.Fragment>
                );
              })}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border)] text-[var(--muted)]">
                    <th className="px-3 py-2.5 font-bold uppercase tracking-wider">{t("colTime")}</th>
                    <th className="px-3 py-2.5 font-bold uppercase tracking-wider">{t("colSubject")}</th>
                    <th className="px-3 py-2.5 font-bold uppercase tracking-wider">{t("colFormat")}</th>
                    <th className="px-3 py-2.5 font-bold uppercase tracking-wider">
                      {isTeacher ? t("colGroup") : t("colTeacher")}
                    </th>
                    <th className="px-3 py-2.5 text-right font-bold uppercase tracking-wider">{t("colRoom")}</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleItems.map((l) => {
                    const isSelected = selectedLesson?.id === l.id;
                    return (
                      <tr
                        key={l.id}
                        onClick={() => setSelectedId(l.id)}
                        className={`cursor-pointer border-b border-[var(--border)] transition last:border-b-0 ${
                          isSelected ? "bg-[var(--rose-bg)]/55" : "hover:bg-[var(--card-hover)]"
                        }`}
                      >
                        <td className="px-3 py-3 font-mono font-bold tabular-nums text-[var(--text)]">
                          {(selectedDay === 0 || isSearching) && WEEKDAY_KEYS[l.day_of_week] && (
                            <span className="mr-1.5 text-[var(--muted)]">
                              {t(WEEKDAY_KEYS[l.day_of_week].shortKey)}
                            </span>
                          )}
                          {l.start_time}–{l.end_time}
                        </td>
                        <td className="px-3 py-3 font-bold text-[var(--text)]">
                          <span className={isSelected ? "-mx-1.5 rounded bg-[var(--rose-bg)] px-1.5 py-0.5" : ""}>
                            {localizeSubject(l.subject_name, lang, l.subject_code)}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-[var(--muted)]">{localizeLessonType(l.lesson_type, lang)}</td>
                        <td className={`px-3 py-3 ${isTeacher ? "font-mono font-bold text-[var(--text)]" : "text-[var(--muted)]"}`}>
                          {isTeacher ? l.group_name : l.teacher_name}
                        </td>
                        <td className="px-3 py-3 text-right font-mono font-bold text-[var(--text)]">
                          {localizeBuilding(l.building, lang)}, {l.room_number}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right 4 Cols */}
        <div className="lg:sticky lg:top-5 lg:col-span-4">
          {selectedLesson ? (
            <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--card)]">
              <div className="bg-[var(--hero-bg)] px-5 py-4 text-[var(--hero-text)]">
                <div className="font-mono text-[11px] uppercase tracking-wider text-[var(--hero-muted)]">
                  {isTeacher
                    ? `${t("lessonCardTitle")} · ${selectedLesson.group_name}`
                    : `${t("passBtn")} · ${selectedLesson.subject_code}`}
                </div>
                <h2 className="mt-1 font-display text-base font-extrabold leading-snug text-[var(--hero-text)]">
                  {localizeSubject(selectedLesson.subject_name, lang, selectedLesson.subject_code)}
                </h2>
              </div>

              <div className="space-y-3 p-5 text-xs">
                <div className="flex justify-between gap-3 border-b border-[var(--border)] pb-2">
                  <span className="text-[var(--muted)]">{t("colTime")}</span>
                  <span className="font-mono font-bold text-[var(--text)]">
                    {WEEKDAY_KEYS[selectedLesson.day_of_week] ? t(WEEKDAY_KEYS[selectedLesson.day_of_week].shortKey) : ""} ·{" "}
                    {selectedLesson.start_time}–{selectedLesson.end_time}
                  </span>
                </div>
                <div className="flex justify-between gap-3 border-b border-[var(--border)] pb-2">
                  <span className="text-[var(--muted)]">{t("roomLabel")}</span>
                  <span className="font-bold text-[var(--text)]">
                    {localizeBuilding(selectedLesson.building, lang)}, {t("cabShort")} {selectedLesson.room_number}
                  </span>
                </div>
                <div className="flex justify-between gap-3 border-b border-[var(--border)] pb-2">
                  <span className="text-[var(--muted)]">{t("colTeacher")}</span>
                  <span className="text-right font-bold text-[var(--text)]">{selectedLesson.teacher_name}</span>
                </div>
                <div className="flex justify-between gap-3 border-b border-[var(--border)] pb-2">
                  <span className="text-[var(--muted)]">{t("colGroup")}</span>
                  <span className="font-mono font-bold text-[var(--text)]">{selectedLesson.group_name}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-[var(--muted)]">{t("colFormat")}</span>
                  <span className="font-bold text-[var(--text)]">
                    {localizeLessonType(selectedLesson.lesson_type, lang)} ({selectedLesson.duration_minutes} {t("minShort")})
                  </span>
                </div>

                {selectedLesson.exceptions.length > 0 && (
                  <div className="rounded-lg border border-[var(--yellow)]/30 bg-[var(--yellow-bg)] p-3 text-xs text-[var(--yellow)]">
                    <div className="font-bold">История изменений:</div>
                    {selectedLesson.exceptions.map((e) => (
                      <div key={e.id} className="mt-1">
                        [{e.exception_type}] {e.original_date}: {e.reason}
                      </div>
                    ))}
                  </div>
                )}

                {(user?.role === "STUDENT" || isTeacher) && (
                  <LessonQuickNoteBox
                    templateId={selectedLesson.id}
                    subjectName={selectedLesson.subject_name}
                  />
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-6 text-xs">
              <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
                {isTeacher ? t("lessonCardTitle") : t("passBtn")}
              </div>
              <p className="mt-2 leading-relaxed text-[var(--muted)]">
                {t("noLessonsDaySub")}
              </p>
            </div>
          )}
        </div>
      </div>

      {showRoomFinder && <RoomFinderModal onClose={() => setShowRoomFinder(false)} />}

      {showAddModal && (
        <AddScheduleModal
          groups={groups}
          subjects={subjects}
          teachers={teachers}
          classrooms={classrooms}
          semesters={semesters}
          onClose={() => setShowAddModal(false)}
          onCreated={() => {
            setShowAddModal(false);
            reloadSchedule();
          }}
        />
      )}
    </div>
  );
};
