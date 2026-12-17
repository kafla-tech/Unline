import React, { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarCheck, Monitor, Projector, Users, X } from "lucide-react";
import { useApp } from "../contexts/AppContext";
import { DatePickerField } from "../components/DatePickerField";
import { SelectField } from "../components/SelectField";
import {
  localizeBuilding,
  localizeLessonType,
  localizeRoomType,
  localizeSubject,
} from "../i18n/academic";
import { getErrorMessage, scheduleService, universityService } from "../services";
import type { Classroom, Group, ScheduleItem, Subject } from "../types";
import { getCurrentMinutes, getTodayDayOfWeek, toMinutes } from "../utils/schedule";

type FeatureFilter = "ALL" | "FREE" | "COMPUTERS" | "PROJECTOR";
type PassportTab = "SCHEDULE" | "BOOK";

const DAY_KEYS: Record<number, string> = {
  1: "mon",
  2: "tue",
  3: "wed",
  4: "thu",
  5: "fri",
  6: "sat",
};

const TIME_SLOTS = [
  { id: "09:00-10:30", start: "09:00", end: "10:30" },
  { id: "10:45-12:15", start: "10:45", end: "12:15" },
  { id: "13:00-14:30", start: "13:00", end: "14:30" },
  { id: "14:45-16:15", start: "14:45", end: "16:15" },
  { id: "16:30-18:00", start: "16:30", end: "18:00" },
];

function getWeekdayFromIso(iso: string): number {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return getTodayDayOfWeek();
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const dow = d.getDay();
  return dow === 0 ? 7 : dow;
}

export const ClassroomsPage: React.FC = () => {
  const { user, t, lang, notify } = useApp();
  const canBook = user?.role === "TEACHER" || user?.role === "ADMIN";

  const [rooms, setRooms] = useState<Classroom[]>([]);
  const [allSchedule, setAllSchedule] = useState<ScheduleItem[]>([]);
  const [selectedBuilding, setSelectedBuilding] = useState<string>("ALL");
  const [featureFilter, setFeatureFilter] = useState<FeatureFilter>("ALL");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [freeRoomIds, setFreeRoomIds] = useState<Set<string> | null>(null);

  // Passport tabs & schedule view
  const [passportTab, setPassportTab] = useState<PassportTab>("SCHEDULE");
  const [scheduleScope, setScheduleScope] = useState<"TODAY" | "WEEK">("TODAY");

  // Teacher / Admin booking form state
  const [teacherGroups, setTeacherGroups] = useState<Group[]>([]);
  const [teacherSubjects, setTeacherSubjects] = useState<Subject[]>([]);
  const [bookGroupId, setBookGroupId] = useState("");
  const [bookSubjectId, setBookSubjectId] = useState("");
  const [bookDate, setBookDate] = useState(() => {
    const now = new Date();
    if (now.getDay() === 0) now.setDate(now.getDate() + 1); // shift Sun -> Mon
    return now.toISOString().slice(0, 10);
  });
  const [bookSlotId, setBookSlotId] = useState(TIME_SLOTS[3].id);
  const [bookLessonType, setBookLessonType] = useState("PRACTICE");
  const [bookNote, setBookNote] = useState("");
  const [bookingBusy, setBookingBusy] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const todayDow = getTodayDayOfWeek();
  const nowMin = getCurrentMinutes();

  const reloadAllSchedules = useCallback(() => {
    scheduleService
      .getSchedule({ all_rooms: true })
      .then(setAllSchedule)
      .catch(() => {});

    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const endDate = new Date(now.getTime() + 45 * 60000);
    const endH = String(endDate.getHours()).padStart(2, "0");
    const endM = String(endDate.getMinutes()).padStart(2, "0");
    scheduleService
      .getFreeClassrooms(now.toISOString().slice(0, 10), `${hh}:${mm}`, `${endH}:${endM}`)
      .then((freeList) => setFreeRoomIds(new Set(freeList.map((r) => r.id))))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    universityService
      .getClassrooms()
      .then((list) => {
        if (!active) return;
        setRooms(list);
        if (list.length > 0) setSelectedId((prev) => prev || list[0].id);
      })
      .catch(() => {});

    reloadAllSchedules();

    if (canBook) {
      universityService
        .getGroups()
        .then((gList) => {
          if (!active) return;
          setTeacherGroups(gList);
          if (gList[0]) setBookGroupId((prev) => prev || gList[0].id);
        })
        .catch(() => {});
    }

    return () => {
      active = false;
    };
  }, [canBook, reloadAllSchedules]);

  useEffect(() => {
    if (!canBook || !bookGroupId) {
      setTeacherSubjects([]);
      return;
    }
    let active = true;
    universityService
      .getSubjects(bookGroupId)
      .then((sList) => {
        if (!active) return;
        setTeacherSubjects(sList);
        setBookSubjectId((prev) => (sList.some((s) => s.id === prev) ? prev : sList[0]?.id || ""));
      })
      .catch(() => active && setTeacherSubjects([]));
    return () => {
      active = false;
    };
  }, [canBook, bookGroupId]);

  // Index schedule entries by classroom_id for fast card & passport rendering
  const scheduleByRoom = useMemo(() => {
    const map = new Map<string, ScheduleItem[]>();
    allSchedule.forEach((slot) => {
      const arr = map.get(slot.classroom_id) || [];
      arr.push(slot);
      map.set(slot.classroom_id, arr);
    });
    map.forEach((arr) =>
      arr.sort((a, b) =>
        a.day_of_week !== b.day_of_week
          ? a.day_of_week - b.day_of_week
          : toMinutes(a.start_time) - toMinutes(b.start_time),
      ),
    );
    return map;
  }, [allSchedule]);

  const buildings = useMemo(
    () => Array.from(new Set(rooms.map((r) => r.building).filter(Boolean))).sort(),
    [rooms],
  );

  const isRoomFree = useCallback(
    (roomId: string) => (freeRoomIds ? freeRoomIds.has(roomId) : true),
    [freeRoomIds],
  );

  const filteredRooms = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rooms.filter((r) => {
      if (selectedBuilding !== "ALL" && r.building !== selectedBuilding) return false;
      if (featureFilter === "FREE" && !isRoomFree(r.id)) return false;
      if (featureFilter === "COMPUTERS" && !r.has_computers) return false;
      if (featureFilter === "PROJECTOR" && !r.has_projector) return false;
      if (q) {
        const roomSlots = scheduleByRoom.get(r.id) || [];
        const slotHay = roomSlots
          .map((s) => `${s.subject_name} ${localizeSubject(s.subject_name, lang, s.subject_code)} ${s.group_name} ${s.teacher_name}`)
          .join(" ");
        const hay = `${r.building} ${localizeBuilding(r.building, lang)} ${r.room_number} ${localizeRoomType(r.classroom_type, lang)} ${r.capacity} ${r.floor} ${slotHay}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });
  }, [rooms, selectedBuilding, featureFilter, search, isRoomFree, scheduleByRoom, lang]);

  useEffect(() => {
    if (filteredRooms.length === 0) {
      setSelectedId(null);
      return;
    }
    if (!filteredRooms.some((r) => r.id === selectedId)) {
      setSelectedId(filteredRooms[0].id);
    }
  }, [filteredRooms, selectedId]);

  const selectedRoom = useMemo(
    () => filteredRooms.find((r) => r.id === selectedId) || filteredRooms[0] || null,
    [filteredRooms, selectedId],
  );

  const roomSchedule = useMemo(
    () => (selectedRoom ? scheduleByRoom.get(selectedRoom.id) || [] : []),
    [selectedRoom, scheduleByRoom],
  );

  const todayRoomLessons = useMemo(
    () => roomSchedule.filter((l) => l.day_of_week === todayDow),
    [roomSchedule, todayDow],
  );

  const freeCount = freeRoomIds ? rooms.filter((r) => freeRoomIds.has(r.id)).length : rooms.length;

  // Check slot occupancy for selectedRoom on bookDate's weekday
  const bookDow = getWeekdayFromIso(bookDate);
  const slotConflictMap = useMemo(() => {
    const map: Record<string, ScheduleItem | null> = {};
    TIME_SLOTS.forEach((slot) => {
      const sMin = toMinutes(slot.start);
      const eMin = toMinutes(slot.end);
      const conflict =
        roomSchedule.find(
          (item) =>
            item.day_of_week === bookDow &&
            toMinutes(item.start_time) < eMin &&
            toMinutes(item.end_time) > sMin,
        ) || null;
      map[slot.id] = conflict;
    });
    return map;
  }, [roomSchedule, bookDow]);

  // Auto-select first free time slot when changing room or date
  useEffect(() => {
    if (slotConflictMap[bookSlotId]) {
      const firstFree = TIME_SLOTS.find((s) => !slotConflictMap[s.id]);
      if (firstFree) setBookSlotId(firstFree.id);
    }
  }, [slotConflictMap, bookSlotId]);

  const handleBookRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRoom || !bookGroupId || !bookSubjectId || bookingBusy) return;
    const chosenSlot = TIME_SLOTS.find((s) => s.id === bookSlotId) || TIME_SLOTS[0];
    setBookingBusy(true);
    try {
      const res = await scheduleService.bookClassroom({
        classroom_id: selectedRoom.id,
        group_id: bookGroupId,
        subject_id: bookSubjectId,
        booking_date: bookDate,
        start_time: chosenSlot.start,
        end_time: chosenSlot.end,
        lesson_type: bookLessonType,
        note: bookNote.trim() || undefined,
      });
      notify(`${t("bookingSuccessPrefix")} ${res.notified_students}`, "success");
      setBookNote("");
      setPassportTab("SCHEDULE");
      setScheduleScope("WEEK");
      reloadAllSchedules();
    } catch (err: unknown) {
      notify(getErrorMessage(err, "Error"), "error");
    } finally {
      setBookingBusy(false);
    }
  };

  const handleCancelBooking = async (templateId: string) => {
    if (cancellingId) return;
    setCancellingId(templateId);
    try {
      await scheduleService.cancelRoomBooking(templateId);
      notify(t("cancelBookingTitle"), "info");
      reloadAllSchedules();
    } catch (err: unknown) {
      notify(getErrorMessage(err, "Error"), "error");
    } finally {
      setCancellingId(null);
    }
  };

  const displayedPassportLessons =
    scheduleScope === "TODAY" ? todayRoomLessons : roomSchedule;

  const lessonTypeOptions = useMemo(
    () => [
      { value: "PRACTICE", label: localizeLessonType("PRACTICE", lang) },
      { value: "LECTURE", label: localizeLessonType("LECTURE", lang) },
      { value: "LAB", label: localizeLessonType("LAB", lang) },
      { value: "SEMINAR", label: localizeLessonType("SEMINAR", lang) },
    ],
    [lang],
  );

  return (
    <div className="space-y-5 pt-1">
      {/* Warm Notebook Masthead + Building Tabs */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-end gap-4">
          <div className="font-display text-5xl font-extrabold leading-none tabular-nums tracking-tighter text-[var(--text)]">
            {rooms.length}
          </div>
          <div className="pb-0.5">
            <div className="font-display text-base font-extrabold leading-tight text-[var(--text)]">
              {t("classroomsHeading")}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-[var(--muted)]">
              <span className="font-bold text-[var(--mint)]">
                {t("freeNowLabel")}: {freeCount}
              </span>
              <span>·</span>
              <span>
                {t("buildingsLabel")}: {buildings.length}
              </span>
            </div>
          </div>
        </div>

        {/* Wrapped Dusty Rose Building Tabs */}
        <div className="flex flex-wrap items-center gap-1 border-b border-[var(--border)]">
          {["ALL", ...buildings].map((b) => {
            const active = selectedBuilding === b;
            return (
              <button
                key={b}
                type="button"
                onClick={() => setSelectedBuilding(b)}
                className={`border-b-2 px-3 py-2 text-xs transition ${
                  active
                    ? "rounded-t-lg border-[var(--text)] bg-[var(--rose-bg)] font-extrabold text-[var(--text)]"
                    : "border-transparent font-medium text-[var(--muted)] hover:text-[var(--text)]"
                }`}
              >
                {b === "ALL" ? t("allBuildings") : localizeBuilding(b, lang)}
              </button>
            );
          })}
        </div>
      </div>

      {/* Quiet Underlined Search + Feature Chips */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
        <div className="flex min-w-[200px] flex-1 items-center gap-2">
          <span className="text-xs font-semibold text-[var(--muted)]">{t("searchLabel")}</span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("searchRoomsPlaceholder")}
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

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {(
            [
              { id: "ALL", label: t("all") },
              { id: "FREE", label: t("filterFree") },
              { id: "COMPUTERS", label: t("filterPc") },
              { id: "PROJECTOR", label: t("filterProjector") },
            ] as const
          ).map((f) => {
            const act = featureFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setFeatureFilter(f.id)}
                className={`rounded-lg border px-2.5 py-1 text-[11px] transition ${
                  act
                    ? "border-[var(--border-strong)] bg-[var(--rose-bg)] font-extrabold text-[var(--text)]"
                    : "border-[var(--border)] bg-[var(--card)] font-medium text-[var(--muted)] hover:text-[var(--text)]"
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main 8+4 Split: Visual Classroom Grid (Left) + Room Passport & Booking (Right) */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        <div className="lg:col-span-8">
          {filteredRooms.length === 0 ? (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-12 text-center">
              <div className="font-display text-base font-extrabold text-[var(--text)]">{t("noRoomsFound")}</div>
              <p className="mt-1 text-xs text-[var(--muted)]">{t("noMatchesSub")}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {filteredRooms.map((room) => {
                const isSel = selectedRoom?.id === room.id;
                const free = isRoomFree(room.id);
                const slots = scheduleByRoom.get(room.id) || [];
                const todaySlots = slots.filter((s) => s.day_of_week === todayDow);
                const activeSlot =
                  todaySlots.find((s) => nowMin >= toMinutes(s.start_time) && nowMin <= toMinutes(s.end_time)) ||
                  todaySlots.find((s) => toMinutes(s.start_time) > nowMin) ||
                  todaySlots[0] ||
                  slots[0] ||
                  null;
                const isLiveNow = Boolean(
                  activeSlot &&
                    activeSlot.day_of_week === todayDow &&
                    nowMin >= toMinutes(activeSlot.start_time) &&
                    nowMin <= toMinutes(activeSlot.end_time),
                );

                return (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => setSelectedId(room.id)}
                    className={`flex flex-col justify-between rounded-xl border p-4 text-left transition ${
                      isSel
                        ? "border-[var(--text)] bg-[var(--rose-bg)]/55"
                        : "border-[var(--border)] bg-[var(--card)] hover:border-[var(--border-strong)]"
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                            {localizeBuilding(room.building, lang)} · {room.floor} {t("floorWord")}
                          </div>
                          <div className="mt-0.5 font-display text-lg font-extrabold text-[var(--text)]">
                            {t("colRoom")} {room.room_number}
                          </div>
                          <div className="text-xs text-[var(--muted)]">{localizeRoomType(room.classroom_type, lang)}</div>
                        </div>
                        <span
                          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-extrabold"
                          style={{
                            backgroundColor: free ? "var(--mint-bg)" : "var(--coral-bg)",
                            color: free ? "var(--mint)" : "var(--coral)",
                          }}
                        >
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: free ? "var(--mint)" : "var(--coral)" }}
                          />
                          {free ? t("roomFree") : t("roomBusy")}
                        </span>
                      </div>

                      {/* Immediate Lesson Preview directly on Room Card */}
                      <div className="mt-3 rounded-lg border border-[var(--border)] bg-[var(--secondary)]/65 px-3 py-2 text-[11px]">
                        {activeSlot ? (
                          <div className="space-y-0.5">
                            <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                              <span className="font-bold text-[var(--text)]">
                                {activeSlot.day_of_week !== todayDow && DAY_KEYS[activeSlot.day_of_week]
                                  ? `${t(DAY_KEYS[activeSlot.day_of_week])} · `
                                  : ""}
                                {activeSlot.start_time}–{activeSlot.end_time}
                                {isLiveNow && (
                                  <span className="ml-1.5 text-[var(--mint)]">· {t("nowShort")}</span>
                                )}
                              </span>
                              <span className="rounded bg-[var(--rose-bg)] px-1.5 py-0.5 font-extrabold text-[var(--text)]">
                                {activeSlot.group_name}
                              </span>
                            </div>
                            <div className="truncate font-bold text-[var(--text)]">
                              {localizeSubject(activeSlot.subject_name, lang, activeSlot.subject_code)}
                            </div>
                            <div className="truncate text-[10px] text-[var(--muted)]">
                              {activeSlot.teacher_name} · {localizeLessonType(activeSlot.lesson_type, lang)}
                            </div>
                          </div>
                        ) : (
                          <div className="text-[var(--muted)]">{t("freeTodayRoom")}</div>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-[var(--border-strong)] pt-2.5 text-[11px] text-[var(--muted)]">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 font-semibold text-[var(--text)]">
                          <Users className="h-3 w-3 text-[var(--muted)]" /> {room.capacity} {t("seatsWord")}
                        </span>
                        {room.has_computers && (
                          <span className="inline-flex items-center gap-1 rounded bg-[var(--secondary)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text)]">
                            <Monitor className="h-3 w-3" /> {t("filterPc")}
                          </span>
                        )}
                        {room.has_projector && (
                          <span className="inline-flex items-center gap-1 rounded bg-[var(--secondary)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--text)]">
                            <Projector className="h-3 w-3" /> {t("filterProjector")}
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-[10px]">
                        {slots.length} {t("lessonsUnit")}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right 4 Cols: Sticky Room Passport + Live Booking */}
        <div className="lg:sticky lg:top-5 lg:col-span-4">
          {selectedRoom ? (
            <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--card)]">
              <div className="bg-[var(--hero-bg)] px-5 py-4 text-[var(--hero-text)]">
                <div className="font-mono text-[10px] uppercase tracking-widest text-[var(--hero-muted)]">
                  {t("roomPassportTag")} · {localizeBuilding(selectedRoom.building, lang)}
                </div>
                <div className="mt-1 flex items-baseline justify-between gap-2">
                  <h2 className="font-display text-lg font-extrabold text-[var(--hero-text)]">
                    {t("colRoom")} {selectedRoom.room_number}
                  </h2>
                  <span
                    className="font-mono text-xs font-extrabold"
                    style={{ color: isRoomFree(selectedRoom.id) ? "var(--tea)" : "var(--rose)" }}
                  >
                    ● {isRoomFree(selectedRoom.id) ? t("roomFree") : t("roomBusy")}
                  </span>
                </div>
                <div className="mt-0.5 text-xs text-[var(--hero-muted)]">
                  {localizeRoomType(selectedRoom.classroom_type, lang)} · {selectedRoom.capacity} {t("seatsWord")}
                </div>
              </div>

              {/* Clean 2-Tab Switch for Teachers / Admins */}
              {canBook && (
                <div className="grid grid-cols-2 border-b border-[var(--border)] bg-[var(--secondary)] p-1 text-[11px]">
                  {(
                    [
                      { id: "SCHEDULE", label: t("tabRoomSchedule") },
                      { id: "BOOK", label: t("tabBookRoom") },
                    ] as const
                  ).map((tab) => {
                    const act = passportTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setPassportTab(tab.id)}
                        className={`rounded-lg py-1.5 transition ${
                          act
                            ? "bg-[var(--rose-bg)] font-extrabold text-[var(--text)]"
                            : "font-medium text-[var(--muted)] hover:text-[var(--text)]"
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {passportTab === "SCHEDULE" || !canBook ? (
                <div className="space-y-4 p-5 text-xs">
                  <div className="divide-y divide-dashed divide-[var(--border-strong)]">
                    <div className="flex justify-between py-1.5 first:pt-0">
                      <span className="text-[var(--muted)]">{t("floorWord")}</span>
                      <span className="font-bold text-[var(--text)]">{selectedRoom.floor}</span>
                    </div>
                    <div className="flex justify-between py-1.5">
                      <span className="text-[var(--muted)]">{t("equipmentLabel")}</span>
                      <span className="text-right font-bold text-[var(--text)]">
                        {[
                          selectedRoom.has_projector ? t("filterProjector") : null,
                          selectedRoom.has_computers ? t("filterPc") : null,
                        ]
                          .filter(Boolean)
                          .join(" · ") || t("equipmentBasic")}
                      </span>
                    </div>
                  </div>

                  {/* Room Schedule with Today / Week toggle */}
                  <div className="space-y-2.5 border-t border-[var(--border)] pt-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--muted)]">
                        {t("occupancyLabel")} ({displayedPassportLessons.length})
                      </span>
                      <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--secondary)] p-0.5 text-[10px]">
                        <button
                          type="button"
                          onClick={() => setScheduleScope("TODAY")}
                          className={`rounded-md px-2 py-0.5 transition ${
                            scheduleScope === "TODAY"
                              ? "bg-[var(--rose-bg)] font-extrabold text-[var(--text)]"
                              : "font-medium text-[var(--muted)]"
                          }`}
                        >
                          {t("todayShort")}
                        </button>
                        <button
                          type="button"
                          onClick={() => setScheduleScope("WEEK")}
                          className={`rounded-md px-2 py-0.5 transition ${
                            scheduleScope === "WEEK"
                              ? "bg-[var(--rose-bg)] font-extrabold text-[var(--text)]"
                              : "font-medium text-[var(--muted)]"
                          }`}
                        >
                          {t("allWeek")}
                        </button>
                      </div>
                    </div>

                    {displayedPassportLessons.length === 0 ? (
                      <div className="space-y-2 py-3 text-center text-[var(--muted)]">
                        <div>{scheduleScope === "TODAY" ? t("freeTodayRoom") : t("noWeeklyLessonsHint")}</div>
                        {canBook && (
                          <button
                            type="button"
                            onClick={() => setPassportTab("BOOK")}
                            className="uni-btn-tea inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-extrabold"
                          >
                            <CalendarCheck className="h-3.5 w-3.5" /> {t("tabBookRoom")}
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="max-h-80 divide-y divide-dashed divide-[var(--border-strong)] overflow-y-auto pr-1">
                        {displayedPassportLessons.map((slot) => {
                          const isLive =
                            slot.day_of_week === todayDow &&
                            nowMin >= toMinutes(slot.start_time) &&
                            nowMin <= toMinutes(slot.end_time);
                          const isBooked = (slot.description || "").startsWith("[BOOKED");
                          const canCancel = canBook && isBooked && (user?.role === "ADMIN" || slot.is_my_lesson);
                          return (
                            <div key={slot.id} className="py-2.5 first:pt-0">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono text-[11px] font-bold text-[var(--text)]">
                                  {DAY_KEYS[slot.day_of_week] ? `${t(DAY_KEYS[slot.day_of_week])} · ` : ""}
                                  {slot.start_time}–{slot.end_time}
                                </span>
                                <div className="flex items-center gap-1.5">
                                  {isBooked && (
                                    <span className="rounded bg-[var(--mint-bg)] px-1.5 py-0.5 font-mono text-[9px] font-extrabold text-[var(--mint)]">
                                      {t("bookedBadge")}
                                    </span>
                                  )}
                                  <span className="rounded bg-[var(--rose-bg)] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[var(--text)]">
                                    {slot.group_name}
                                  </span>
                                  {canCancel && (
                                    <button
                                      type="button"
                                      disabled={cancellingId === slot.id}
                                      onClick={() => handleCancelBooking(slot.id)}
                                      title={t("cancelBookingTitle")}
                                      className="rounded p-0.5 text-[var(--coral)] opacity-70 transition hover:opacity-100"
                                    >
                                      <X className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>
                              <div className="mt-1 font-bold text-[var(--text)]">
                                {localizeSubject(slot.subject_name, lang, slot.subject_code)}
                                {isLive && (
                                  <span className="ml-1.5 text-[10px] font-bold text-[var(--mint)]">
                                    · {t("nowShort")}
                                  </span>
                                )}
                              </div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] text-[var(--muted)]">
                                <span>{slot.teacher_name}</span>
                                <span>·</span>
                                <span>{localizeLessonType(slot.lesson_type, lang)}</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                /* Interactive Teacher Room Booking Form */
                <form onSubmit={handleBookRoom} className="space-y-3.5 p-5 text-xs">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                        {t("colGroup")}
                      </label>
                      <SelectField
                        compact
                        value={bookGroupId}
                        onChange={setBookGroupId}
                        options={teacherGroups.map((g) => ({
                          value: g.id,
                          label: g.name,
                          meta: `${g.students_count}`,
                        }))}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                        {t("colFormat")}
                      </label>
                      <SelectField
                        compact
                        value={bookLessonType}
                        onChange={setBookLessonType}
                        options={lessonTypeOptions}
                        staticWhenSingle={false}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                      {t("colSubject")}
                    </label>
                    <SelectField
                      compact
                      value={bookSubjectId}
                      onChange={setBookSubjectId}
                      options={teacherSubjects.map((s) => ({
                        value: s.id,
                        label: localizeSubject(s.name, lang, s.code),
                        meta: s.code,
                      }))}
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                      {t("dateLabel")}
                    </label>
                    <DatePickerField compact value={bookDate} onChange={setBookDate} />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                      {t("timeSlotLabel")}
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {TIME_SLOTS.map((slot) => {
                        const conflict = slotConflictMap[slot.id];
                        const active = bookSlotId === slot.id;
                        return (
                          <button
                            key={slot.id}
                            type="button"
                            disabled={Boolean(conflict)}
                            onClick={() => setBookSlotId(slot.id)}
                            title={
                              conflict
                                ? `${conflict.group_name} · ${localizeSubject(conflict.subject_name, lang, conflict.subject_code)} (${conflict.teacher_name})`
                                : undefined
                            }
                            className={`rounded-lg border px-2 py-1.5 text-left transition ${
                              conflict
                                ? "cursor-not-allowed border-[var(--border)] bg-[var(--secondary)]/40 opacity-50"
                                : active
                                ? "border-[var(--text)] bg-[var(--rose-bg)] font-extrabold text-[var(--text)]"
                                : "border-[var(--border)] bg-[var(--secondary)] text-[var(--text)] hover:border-[var(--border-strong)]"
                            }`}
                          >
                            <div className="font-mono text-[11px] font-bold tabular-nums">
                              {slot.start}–{slot.end}
                            </div>
                            <div className="truncate text-[10px] text-[var(--muted)]">
                              {conflict ? `${t("slotBusyShort")} · ${conflict.group_name}` : t("roomFree")}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <input
                    value={bookNote}
                    onChange={(e) => setBookNote(e.target.value)}
                    placeholder={t("bookingNotePlaceholder")}
                    className="uni-input w-full px-3 py-2 text-xs"
                  />

                  <button
                    type="submit"
                    disabled={bookingBusy || !bookGroupId || !bookSubjectId || Boolean(slotConflictMap[bookSlotId])}
                    className="uni-btn-tea flex w-full items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-extrabold disabled:opacity-45"
                  >
                    <CalendarCheck className="h-3.5 w-3.5" />
                    {bookingBusy ? t("bookingBtnBusy") : t("bookAndNotifyBtn")}
                  </button>
                </form>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-6 text-xs text-[var(--muted)]">
              {t("noRoomsFound")}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
