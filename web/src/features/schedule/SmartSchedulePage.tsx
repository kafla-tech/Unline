import React, { useEffect, useMemo, useState } from "react";
import {
  Clock,
  Coffee,
  Download,
  GitCommitVertical,
  MapPin,
  Plus,
  Search,
  Table2,
  TrainFront,
  User,
  X,
} from "lucide-react";
import { useApp } from "../../contexts/AppContext";
import { API_BASE_URL, apiRequest, getAccessToken } from "../../services/api";
import { MetroPassTicket } from "../../components/UniLineBrand";

interface ScheduleItem {
  id: string;
  subject_name: string;
  subject_code: string;
  color_hex: string;
  group_id: string;
  group_name: string;
  teacher_id: string;
  teacher_name: string;
  classroom_id: string;
  building: string;
  room_number: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  duration_minutes: number;
  lesson_type: string;
  week_parity: string;
  description?: string;
  status: string;
  exceptions: any[];
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

export const SmartSchedulePage: React.FC = () => {
  const { user, t, notify } = useApp();
  const [items, setItems] = useState<ScheduleItem[]>([]);
  const [mode, setMode] = useState<"LINE" | "TABLE">("LINE");
  const todayDow = new Date().getDay() === 0 ? 1 : new Date().getDay();
  const [selectedDay, setSelectedDay] = useState<number>(todayDow);
  const [search, setSearch] = useState("");
  const [groups, setGroups] = useState<any[]>([]);
  const [selectedGroup, setSelectedGroup] = useState<string>("");
  const [ticket, setTicket] = useState<ScheduleItem | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showRoomFinder, setShowRoomFinder] = useState(false);

  const [subjects, setSubjects] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [classrooms, setClassrooms] = useState<any[]>([]);
  const [semesters, setSemesters] = useState<any[]>([]);

  const [nowMin, setNowMin] = useState(() => {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  });

  useEffect(() => {
    const timer = setInterval(() => {
      const d = new Date();
      setNowMin(d.getHours() * 60 + d.getMinutes());
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  const loadSchedule = async () => {
    const params = new URLSearchParams();
    if (selectedGroup) params.set("group_id", selectedGroup);
    if (search.trim()) params.set("search", search.trim());
    try {
      const data = await apiRequest<ScheduleItem[]>(`/schedule?${params.toString()}`);
      setItems(data);
    } catch (e: any) {
      notify(e.message, "error");
    }
  };

  useEffect(() => {
    apiRequest("/groups").then(setGroups).catch(() => {});
    if (user?.role === "ADMIN" || user?.role === "TEACHER") {
      apiRequest("/subjects").then(setSubjects).catch(() => {});
      apiRequest("/teachers").then(setTeachers).catch(() => {});
      apiRequest("/classrooms").then(setClassrooms).catch(() => {});
      apiRequest("/semesters").then(setSemesters).catch(() => {});
    }
  }, [user]);

  useEffect(() => {
    loadSchedule();
  }, [selectedGroup, search]);

  const dayCounts = useMemo(() => {
    const map: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
    items.forEach((it) => {
      map[it.day_of_week] = (map[it.day_of_week] || 0) + 1;
    });
    return map;
  }, [items]);

  const dayItems = useMemo(() => {
    const filtered = selectedDay === 0 ? items : items.filter((i) => i.day_of_week === selectedDay);
    return [...filtered].sort((a, b) => a.day_of_week - b.day_of_week || toMinutes(a.start_time) - toMinutes(b.start_time));
  }, [items, selectedDay]);

  const isViewingToday = selectedDay === todayDow;
  const currentLesson = useMemo(() => {
    if (!isViewingToday) return null;
    return dayItems.find((i) => nowMin >= toMinutes(i.start_time) && nowMin < toMinutes(i.end_time)) || null;
  }, [dayItems, isViewingToday, nowMin]);

  const nextLesson = useMemo(() => {
    if (!isViewingToday) return null;
    return dayItems.find((i) => toMinutes(i.start_time) > nowMin) || null;
  }, [dayItems, isViewingToday, nowMin]);

  const days = [
    { id: 1, label: t("mon") },
    { id: 2, label: t("tue") },
    { id: 3, label: t("wed") },
    { id: 4, label: t("thu") },
    { id: 5, label: t("fri") },
    { id: 6, label: t("sat") },
    { id: 0, label: t("allWeek") },
  ];

  const handleExport = (fmt: "ics" | "pdf") => {
    const token = getAccessToken();
    const qs = selectedGroup ? `?group_id=${selectedGroup}` : "";
    fetch(`${API_BASE_URL}/schedule/export/${fmt}${qs}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.blob())
      .then((blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `uniline_schedule.${fmt}`;
        a.click();
        URL.revokeObjectURL(url);
      });
  };

  return (
    <div className="space-y-5">
      {/* Top Toolbar */}
      <div className="uni-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="uni-secondary flex rounded-xl p-1">
            <button
              onClick={() => setMode("LINE")}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold transition ${
                mode === "LINE" ? "bg-[var(--mint)] text-[var(--on-accent)]" : "text-[var(--muted)] hover:text-[var(--text)]"
              }`}
            >
              <GitCommitVertical className="h-3.5 w-3.5" />
              {t("lineMode")}
            </button>
            <button
              onClick={() => setMode("TABLE")}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold transition ${
                mode === "TABLE" ? "bg-[var(--mint)] text-[var(--on-accent)]" : "text-[var(--muted)] hover:text-[var(--text)]"
              }`}
            >
              <Table2 className="h-3.5 w-3.5" />
              {t("tableMode")}
            </button>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--muted)]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("search")}
              className="uni-input py-2 pl-9 pr-3 text-xs"
            />
          </div>

          {groups.length > 0 && user?.role !== "STUDENT" && (
            <select
              value={selectedGroup}
              onChange={(e) => setSelectedGroup(e.target.value)}
              className="uni-input px-3 py-2 text-xs font-semibold"
            >
              <option value="">Все группы</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => handleExport("ics")}
            className="uni-secondary flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold hover:border-[var(--mint)]"
          >
            <Download className="h-3.5 w-3.5 text-[var(--blue)]" />
            ICS
          </button>
          <button
            onClick={() => handleExport("pdf")}
            className="uni-secondary flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold hover:border-[var(--mint)]"
          >
            <Download className="h-3.5 w-3.5 text-[var(--yellow)]" />
            PDF
          </button>
          {(user?.role === "ADMIN" || user?.role === "TEACHER") && (
            <>
              <button
                onClick={() => setShowRoomFinder(true)}
                className="flex items-center gap-1.5 rounded-xl border border-[var(--blue)]/40 bg-[var(--blue-bg)] px-3 py-2 text-xs font-extrabold text-[var(--blue)]"
              >
                <MapPin className="h-3.5 w-3.5" />
                {t("roomFinder")}
              </button>
              <button
                onClick={() => setShowAddModal(true)}
                className="flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold text-[var(--on-accent)]"
                style={{ background: "linear-gradient(120deg, var(--mint), var(--blue))" }}
              >
                <Plus className="h-3.5 w-3.5" />
                {t("add")}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Day Pills with Lesson Count */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {days.map((d) => {
          const active = selectedDay === d.id;
          const cnt = d.id === 0 ? items.length : dayCounts[d.id] || 0;
          return (
            <button
              key={d.id}
              onClick={() => setSelectedDay(d.id)}
              className={`flex min-w-[80px] flex-col items-center rounded-xl border px-3.5 py-2.5 transition ${
                active
                  ? "border-[var(--mint)] bg-[var(--mint)] text-[var(--on-accent)] shadow-md"
                  : "border-[var(--border)] bg-[var(--card)] text-[var(--text)] hover:border-[var(--mint-border)]"
              }`}
            >
              <span className="text-xs font-extrabold">{d.label}</span>
              <span className={`mt-0.5 text-[10px] ${active ? "opacity-85" : "text-[var(--muted)]"}`}>{cnt} пар</span>
            </button>
          );
        })}
      </div>

      {/* YOU ARE HERE Banner */}
      {isViewingToday && (currentLesson || nextLesson) && (
        <div
          className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--mint-border)] p-4"
          style={{ background: "linear-gradient(120deg, var(--mint-bg), var(--card))" }}
        >
          <div className="flex items-center gap-3">
            <span className="relative flex h-3 w-3">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--mint)] opacity-75" />
              <span className="relative inline-flex h-3 w-3 rounded-full bg-[var(--mint)]" />
            </span>
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-widest text-[var(--mint)]">
                {currentLesson ? t("youAreHere") : t("nextClass")}
              </div>
              <div className="text-sm font-extrabold">
                {currentLesson
                  ? `${currentLesson.subject_name} · ${currentLesson.building} ${currentLesson.room_number} (${
                      toMinutes(currentLesson.end_time) - nowMin
                    } ${t("minutesLeft")})`
                  : nextLesson
                  ? `${nextLesson.subject_name} в ${nextLesson.start_time} (через ${
                      toMinutes(nextLesson.start_time) - nowMin
                    } мин)`
                  : ""}
              </div>
            </div>
          </div>
          {currentLesson && nextLesson && (
            <div className="text-xs text-[var(--muted)]">
              {t("nextClass")}: <span className="font-bold text-[var(--text)]">{nextLesson.subject_name}</span> ({nextLesson.start_time})
            </div>
          )}
        </div>
      )}

      {/* Empty State */}
      {dayItems.length === 0 ? (
        <div className="uni-card flex flex-col items-center justify-center py-16 text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--mint-bg)] text-[var(--mint)]">
            <TrainFront className="h-8 w-8" />
          </div>
          <h3 className="text-lg font-extrabold">{t("noTrainsToday")}</h3>
          <p className="mt-1 text-xs text-[var(--muted)]">На выбранный день занятия не запланированы.</p>
        </div>
      ) : mode === "LINE" ? (
        <div className="relative space-y-2.5 pl-6">
          <div className="metro-rail-animated absolute bottom-6 left-[18px] top-6 w-1 rounded-full" />
          {dayItems.map((lesson, idx) => {
            const isNow = currentLesson?.id === lesson.id;
            const prev = idx > 0 && dayItems[idx - 1].day_of_week === lesson.day_of_week ? dayItems[idx - 1] : null;
            const breakMins = prev ? toMinutes(lesson.start_time) - toMinutes(prev.end_time) : 0;

            return (
              <React.Fragment key={lesson.id}>
                {breakMins > 0 && (
                  <div className="relative flex items-center gap-3 py-1 pl-4 text-xs text-[var(--muted)]">
                    <div className="absolute -left-[11px] h-2.5 w-2.5 rounded-full border-2 border-[var(--border-strong)] bg-[var(--bg)]" />
                    <span className="uni-secondary inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold">
                      <Coffee className="h-3.5 w-3.5 text-[var(--yellow)]" />
                      {prev?.end_time}–{lesson.start_time} · {t("breakLabel")} ({breakMins} мин)
                    </span>
                  </div>
                )}

                <div
                  onClick={() => setTicket(lesson)}
                  className="uni-card relative cursor-pointer p-4 transition hover:translate-x-1"
                  style={{
                    borderColor: isNow ? "var(--mint)" : "var(--border)",
                    borderLeftWidth: 4,
                    borderLeftColor: lesson.color_hex,
                  }}
                >
                  <div
                    className="absolute -left-[35px] top-6 h-5 w-5 rounded-full border-4 border-[var(--bg)]"
                    style={{ backgroundColor: lesson.color_hex }}
                  />

                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-extrabold">{lesson.subject_name}</span>
                        <span
                          className="rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase"
                          style={{ backgroundColor: `${lesson.color_hex}25`, color: lesson.color_hex }}
                        >
                          {lesson.lesson_type}
                        </span>
                        {isNow && (
                          <span className="rounded-md bg-[var(--mint)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--on-accent)]">
                            {t("youAreHere")}
                          </span>
                        )}
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-[var(--muted)]">
                        <span className="flex items-center gap-1">
                          <User className="h-3.5 w-3.5" />
                          {lesson.teacher_name}
                        </span>
                        <span className="flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5" />
                          {lesson.building}, ауд. {lesson.room_number}
                        </span>
                        <span className="uni-secondary rounded px-1.5 py-0.5 font-mono text-[11px] font-bold">
                          {lesson.group_name}
                        </span>
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="flex items-center gap-1.5 font-mono text-sm font-extrabold">
                        <Clock className="h-3.5 w-3.5 text-[var(--mint)]" />
                        {lesson.start_time} – {lesson.end_time}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[var(--muted)]">{lesson.duration_minutes} мин</div>
                    </div>
                  </div>
                </div>
              </React.Fragment>
            );
          })}
        </div>
      ) : (
        <div className="uni-card overflow-x-auto">
          <table className="uni-table">
            <thead>
              <tr>
                <th>Время</th>
                <th>Предмет</th>
                <th>Тип</th>
                <th>Группа</th>
                <th>Преподаватель</th>
                <th>Аудитория</th>
              </tr>
            </thead>
            <tbody>
              {dayItems.map((l) => (
                <tr key={l.id} onClick={() => setTicket(l)} className="cursor-pointer">
                  <td className="font-mono font-extrabold text-[var(--mint)]">
                    {l.start_time}–{l.end_time}
                  </td>
                  <td className="font-bold">
                    <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: l.color_hex }} />
                    {l.subject_name}
                  </td>
                  <td className="text-[var(--muted)]">{l.lesson_type}</td>
                  <td className="font-mono font-bold">{l.group_name}</td>
                  <td className="text-[var(--muted)]">{l.teacher_name}</td>
                  <td>
                    {l.building} {l.room_number}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Signature White "Проездной" Metro Pass Modal */}
      {ticket && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={(e) => { if (e.target === e.currentTarget) setTicket(null); }}
        >
          <div className="w-full max-w-md rounded-3xl border border-[var(--border-strong)] bg-[var(--bg)] p-5 shadow-2xl">
            <div className="mb-3.5 flex items-center justify-between">
              <div>
                <div className="text-xs text-[var(--muted)]">Детали пары</div>
                <h2 className="font-display text-2xl font-extrabold">Проездной</h2>
              </div>
              <button
                onClick={() => setTicket(null)}
                className="uni-secondary flex h-9 w-9 items-center justify-center rounded-xl text-[var(--muted)] hover:text-[var(--text)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <MetroPassTicket
              stationIndex={Math.max(1, dayItems.findIndex((x) => x.id === ticket.id) + 1)}
              totalStations={Math.max(1, dayItems.length)}
              subjectName={ticket.subject_name}
              colorHex={ticket.color_hex}
              timeRange={`${ticket.start_time} – ${ticket.end_time}`}
              roomLabel={`${ticket.room_number}, ${ticket.building}`}
              teacherName={ticket.teacher_name}
              groupName={ticket.group_name}
              lessonType={ticket.lesson_type}
              role={user?.role || "STUDENT"}
              perfBg="var(--bg)"
            />

            {ticket.exceptions.length > 0 && (
              <div className="mt-3 rounded-xl border border-[var(--yellow)]/30 bg-[var(--yellow-bg)] p-3 text-xs text-[var(--yellow)]">
                <div className="font-bold">История изменений:</div>
                {ticket.exceptions.map((e) => (
                  <div key={e.id} className="mt-1">
                    [{e.exception_type}] {e.original_date}: {e.reason}
                  </div>
                ))}
              </div>
            )}

            {user?.role === "STUDENT" && (
              <LessonQuickNoteBox templateId={ticket.id} subjectName={ticket.subject_name} />
            )}
          </div>
        </div>
      )}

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
            loadSchedule();
          }}
        />
      )}
    </div>
  );
};

const LessonQuickNoteBox: React.FC<{ templateId: string; subjectName: string }> = ({ templateId, subjectName }) => {
  const { notify } = useApp();
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!text.trim()) return;
    setSaving(true);
    try {
      await apiRequest("/notes", {
        method: "POST",
        body: JSON.stringify({ title: `${subjectName}: ${text.trim()}`, schedule_template_id: templateId }),
      });
      setText("");
      notify("Личная заметка сохранена 🔒", "success");
    } catch (e: any) {
      notify(e.message, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-4">
      <div className="mb-1.5 text-xs font-semibold text-[var(--muted)]">Личная заметка 🔒 видишь только ты</div>
      <div className="flex gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Повторить сортировки..."
          className="uni-input flex-1 px-3.5 py-2.5 text-xs"
        />
        <button
          onClick={save}
          disabled={saving || !text.trim()}
          className="rounded-xl px-4 py-2 text-xs font-extrabold text-[var(--on-accent)] disabled:opacity-50"
          style={{ background: "linear-gradient(120deg, var(--mint), var(--blue))" }}
        >
          Ок
        </button>
      </div>
    </div>
  );
};

const RoomFinderModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [targetDate, setTargetDate] = useState(new Date().toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("10:30");
  const [rooms, setRooms] = useState<any[]>([]);

  const searchRooms = async () => {
    const data = await apiRequest(
      `/schedule/free-classrooms?target_date=${targetDate}&start_time=${startTime}:00&end_time=${endTime}:00`
    );
    setRooms(data);
  };

  useEffect(() => {
    searchRooms().catch(() => {});
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="uni-card w-full max-w-2xl p-6">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-extrabold">Room Finder — Свободные аудитории</h3>
          <button onClick={onClose} className="uni-secondary flex h-8 w-8 items-center justify-center rounded-lg text-[var(--muted)]">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-4">
          <input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} className="uni-input px-3 py-2 text-xs" />
          <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="uni-input px-3 py-2 text-xs" />
          <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className="uni-input px-3 py-2 text-xs" />
          <button
            onClick={searchRooms}
            className="rounded-xl px-4 py-2 text-xs font-extrabold text-[var(--on-accent)]"
            style={{ background: "linear-gradient(120deg, var(--mint), var(--blue))" }}
          >
            Найти
          </button>
        </div>
        <div className="grid max-h-72 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">
          {rooms.map((r) => (
            <div key={r.id} className="uni-secondary rounded-xl border-[var(--mint-border)] p-3">
              <div className="text-sm font-extrabold text-[var(--mint)]">
                {r.building} {r.room_number}
              </div>
              <div className="text-[11px] text-[var(--muted)]">
                Мест: {r.capacity} · {r.classroom_type}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

const AddScheduleModal: React.FC<{
  groups: any[];
  subjects: any[];
  teachers: any[];
  classrooms: any[];
  semesters: any[];
  onClose: () => void;
  onCreated: () => void;
}> = ({ groups, subjects, teachers, classrooms, semesters, onClose, onCreated }) => {
  const { notify } = useApp();
  const [form, setForm] = useState({
    semester_id: semesters[0]?.id || "",
    subject_id: subjects[0]?.id || "",
    group_id: groups[0]?.id || "",
    teacher_id: teachers[0]?.id || "",
    classroom_id: classrooms[0]?.id || "",
    day_of_week: 1,
    start_time: "09:00",
    end_time: "10:30",
    lesson_type: "LECTURE",
    week_parity: "ALL",
    effective_from: "2026-09-01",
    effective_to: "2027-02-28",
    description: "",
  });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest("/schedule", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          start_time: `${form.start_time}:00`,
          end_time: `${form.end_time}:00`,
        }),
      });
      notify("Занятие добавлено в расписание", "success");
      onCreated();
    } catch (err: any) {
      notify(err.message, "error");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <form onSubmit={submit} className="uni-card w-full max-w-lg space-y-3 p-6">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-extrabold">Новое занятие (с проверкой конфликтов)</h3>
          <button type="button" onClick={onClose} className="uni-secondary flex h-8 w-8 items-center justify-center rounded-lg text-[var(--muted)]">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3 text-xs">
          <select value={form.subject_id} onChange={(e) => setForm({ ...form, subject_id: e.target.value })} className="uni-input p-2.5">
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <select value={form.group_id} onChange={(e) => setForm({ ...form, group_id: e.target.value })} className="uni-input p-2.5">
            {groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
          <select value={form.teacher_id} onChange={(e) => setForm({ ...form, teacher_id: e.target.value })} className="uni-input p-2.5">
            {teachers.map((tc) => <option key={tc.id} value={tc.id}>{tc.full_name}</option>)}
          </select>
          <select value={form.classroom_id} onChange={(e) => setForm({ ...form, classroom_id: e.target.value })} className="uni-input p-2.5">
            {classrooms.map((c) => <option key={c.id} value={c.id}>{c.building} {c.room_number}</option>)}
          </select>
          <select value={form.day_of_week} onChange={(e) => setForm({ ...form, day_of_week: Number(e.target.value) })} className="uni-input p-2.5">
            <option value={1}>Понедельник</option>
            <option value={2}>Вторник</option>
            <option value={3}>Среда</option>
            <option value={4}>Четверг</option>
            <option value={5}>Пятница</option>
            <option value={6}>Суббота</option>
          </select>
          <select value={form.lesson_type} onChange={(e) => setForm({ ...form, lesson_type: e.target.value })} className="uni-input p-2.5">
            <option value="LECTURE">LECTURE</option>
            <option value="PRACTICE">PRACTICE</option>
            <option value="LAB">LAB</option>
            <option value="SEMINAR">SEMINAR</option>
          </select>
          <input type="time" value={form.start_time} onChange={(e) => setForm({ ...form, start_time: e.target.value })} className="uni-input p-2.5" />
          <input type="time" value={form.end_time} onChange={(e) => setForm({ ...form, end_time: e.target.value })} className="uni-input p-2.5" />
        </div>
        <button
          type="submit"
          className="w-full rounded-xl py-2.5 text-xs font-extrabold text-[var(--on-accent)]"
          style={{ background: "linear-gradient(120deg, var(--mint), var(--blue))" }}
        >
          Сохранить занятие
        </button>
      </form>
    </div>
  );
};
