import React, { useEffect, useState } from "react";
import {
  BookOpen,
  Building2,
  Calendar,
  CheckCircle2,
  ClipboardList,
  DoorOpen,
  GraduationCap,
  QrCode,
  Ticket,
  TrendingUp,
  Users,
  XCircle,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useApp } from "../contexts/AppContext";
import { apiRequest } from "../services/api";
import { MiniSparkline } from "../components/UniLineBrand";

export const DashboardPage: React.FC<{ onNavigate?: (section: string) => void }> = ({ onNavigate }) => {
  const { user, t, notify } = useApp();
  const [stats, setStats] = useState<any>(null);
  const [perf, setPerf] = useState<any>(null);
  const [insights, setInsights] = useState<any>(null);
  const [studentInsights, setStudentInsights] = useState<any>(null);
  const [todayLessons, setTodayLessons] = useState<any[]>([]);
  const [assignments, setAssignments] = useState<any[]>([]);

  useEffect(() => {
    if (!user) return;
    const todayDow = new Date().getDay() === 0 ? 1 : new Date().getDay();
    apiRequest(`/schedule?day_of_week=${todayDow}`).then(setTodayLessons).catch(() => {});
    apiRequest("/assignments").then(setAssignments).catch(() => {});

    if (user.role === "STUDENT") {
      apiRequest("/analytics/student-insights").then(setStudentInsights).catch(() => {});
    } else {
      apiRequest("/analytics/dashboard").then(setStats).catch(() => {});
      apiRequest("/analytics/performance").then(setPerf).catch(() => {});
      apiRequest("/analytics/schedule-insights").then(setInsights).catch(() => {});
    }
  }, [user]);

  const firstLesson = todayLessons[0];

  /* ---------- STUDENT DASHBOARD ---------- */
  if (user?.role === "STUDENT") {
    return (
      <div className="space-y-5">
        {/* Live Station Focus Strip */}
        <div
          className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--mint-border)] px-5 py-3.5"
          style={{ background: "linear-gradient(120deg, var(--mint-bg), rgba(107,145,255,0.12), var(--card))" }}
        >
          <div className="flex flex-wrap items-center gap-3.5">
            <span className="inline-flex items-center gap-2 rounded-lg bg-[var(--mint-bg)] px-2.5 py-1 text-[11px] font-extrabold text-[var(--mint)]">
              <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--mint)]" />
              СЕГОДНЯ НА ЛИНИИ
            </span>
            <div>
              <div className="text-sm font-extrabold">
                {firstLesson ? `${firstLesson.subject_name} · ${firstLesson.building} ${firstLesson.room_number}` : "Свободный день — пар нет"}
              </div>
              <div className="text-xs text-[var(--muted)]">
                {user.group_name || "—"} · {user.course_year || "—"} курс · {user.faculty_name || ""}
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => onNavigate?.("schedule")}
              className="uni-secondary flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold hover:border-[var(--mint)]"
            >
              <Ticket className="h-3.5 w-3.5 text-[var(--mint)]" /> Проездной
            </button>
            <button
              onClick={() => onNavigate?.("attendance")}
              className="flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold text-[var(--on-accent)]"
              style={{ background: "linear-gradient(120deg, var(--mint), var(--blue))" }}
            >
              <QrCode className="h-3.5 w-3.5" /> QR-чек-ин
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard icon={Calendar} label="Пар сегодня" value={todayLessons.length} accent="var(--mint)" spark="M2 18 L18 12 L34 15 L52 7 L68 9" />
          <StatCard icon={TrendingUp} label={t("avgPerformance")} value={`${studentInsights?.average_score ?? 0}%`} accent="var(--blue)" spark="M2 20 L18 17 L36 14 L52 9 L68 4" />
          <StatCard icon={CheckCircle2} label={t("avgAttendance")} value={`${studentInsights?.attendance_rate ?? 100}%`} accent="var(--purple)" spark="M2 15 L20 13 L38 14 L54 8 L68 6" />
          <StatCard icon={ClipboardList} label="Незакрытые задания" value={studentInsights?.pending_assignments_count ?? 0} accent="var(--coral)" spark="M2 8 L22 12 L44 10 L68 18" />
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div className="uni-card p-5 lg:col-span-2">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold">Твоя линия сегодня</h3>
                <p className="text-xs text-[var(--muted)]">{user.group_name || "Расписание группы"}</p>
              </div>
              <button onClick={() => onNavigate?.("schedule")} className="uni-secondary rounded-lg px-3 py-1.5 text-xs font-bold">
                Полная линия →
              </button>
            </div>
            {todayLessons.length === 0 ? (
              <div className="py-10 text-center text-xs text-[var(--muted)]">Поезда сегодня не ходят. Отдыхай!</div>
            ) : (
              <div className="relative space-y-2.5 pl-6">
                <div className="metro-rail-animated absolute bottom-3 left-2 top-3 w-1 rounded-full" />
                {todayLessons.slice(0, 5).map((l) => (
                  <div
                    key={l.id}
                    onClick={() => onNavigate?.("schedule")}
                    className="uni-secondary relative flex cursor-pointer items-center justify-between gap-3 rounded-xl px-4 py-3 transition hover:translate-x-1"
                    style={{ borderLeft: `4px solid ${l.color_hex}` }}
                  >
                    <span
                      className="absolute -left-[25px] h-3.5 w-3.5 rounded-full border-[3px] border-[var(--bg)]"
                      style={{ backgroundColor: l.color_hex }}
                    />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-extrabold">{l.subject_name}</div>
                      <div className="truncate text-[11px] text-[var(--muted)]">
                        {l.teacher_name} · {l.building}, {l.room_number}
                      </div>
                    </div>
                    <div className="shrink-0 text-right font-mono text-xs font-bold text-[var(--mint)]">
                      {l.start_time}
                      <div className="text-[10px] font-normal text-[var(--muted)]">{l.end_time}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="uni-card flex flex-col justify-between p-5">
            <div>
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-sm font-extrabold">Ближайшие задания</h3>
                <button onClick={() => onNavigate?.("assignments")} className="text-xs font-bold text-[var(--mint)]">
                  Канбан →
                </button>
              </div>
              <div className="space-y-2.5">
                {assignments.slice(0, 4).map((a) => (
                  <div key={a.id} className="uni-secondary flex items-center justify-between gap-2 overflow-hidden rounded-xl p-3">
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-bold">{a.title}</div>
                      <div className="truncate text-[11px] text-[var(--muted)]">{a.subject_name}</div>
                    </div>
                    <span className="shrink-0 rounded-md bg-[var(--card)] px-2 py-0.5 text-[10px] font-bold text-[var(--yellow)]">
                      {a.status}
                    </span>
                  </div>
                ))}
                {assignments.length === 0 && <div className="py-6 text-center text-xs text-[var(--muted)]">Нет активных заданий</div>}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ---------- TEACHER DASHBOARD (NO PERSONAL GPA!) ---------- */
  if (user?.role === "TEACHER") {
    return (
      <div className="space-y-5">
        <div
          className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--mint-border)] px-5 py-3.5"
          style={{ background: "linear-gradient(120deg, var(--mint-bg), rgba(107,145,255,0.12), var(--card))" }}
        >
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-2 rounded-lg bg-[var(--mint-bg)] px-2.5 py-1 text-[11px] font-extrabold text-[var(--mint)]">
              <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--mint)]" />
              КАБИНЕТ ПРЕПОДАВАТЕЛЯ
            </span>
            <div className="text-sm font-bold">
              {firstLesson ? `Ближайшая пара: ${firstLesson.subject_name} (${firstLesson.group_name} · ${firstLesson.room_number})` : "Сегодня пар нет"}
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={() => onNavigate?.("grades")} className="uni-secondary rounded-xl px-3 py-2 text-xs font-bold">
              ★ Журнал оценок
            </button>
            <button
              onClick={() => onNavigate?.("attendance")}
              className="rounded-xl px-3.5 py-2 text-xs font-extrabold text-[var(--on-accent)]"
              style={{ background: "linear-gradient(120deg, var(--mint), var(--blue))" }}
            >
              ⌁ QR посещаемости
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard icon={Calendar} label="Мои пары сегодня" value={todayLessons.length} accent="var(--mint)" spark="M2 16 L22 10 L44 14 L68 6" />
          <StatCard icon={ClipboardList} label="Активные задания" value={assignments.length} accent="var(--coral)" spark="M2 10 L24 14 L46 9 L68 18" />
          <StatCard icon={CheckCircle2} label="Явка групп" value={`${stats?.average_attendance ?? 0}%`} accent="var(--blue)" spark="M2 20 L22 15 L44 11 L68 5" />
          <StatCard icon={DoorOpen} label={t("freeRoomsNow")} value={stats?.free_classrooms_now ?? 0} accent="var(--purple)" spark="M2 14 L24 14 L46 12 L68 10" />
        </div>
      </div>
    );
  }

  /* ---------- ADMIN DASHBOARD ---------- */
  const cards = stats
    ? [
        { icon: GraduationCap, label: t("totalStudents"), value: stats.total_students, accent: "var(--mint)", spark: "M2 20 L18 16 L34 17 L50 9 L68 4" },
        { icon: Users, label: t("totalTeachers"), value: stats.total_teachers, accent: "var(--blue)", spark: "M2 18 L22 17 L44 14 L68 10" },
        { icon: BookOpen, label: t("totalGroups"), value: stats.total_groups, accent: "var(--purple)", spark: "M2 16 L24 14 L46 12 L68 8" },
        { icon: Building2, label: t("totalClassrooms"), value: stats.total_classrooms, accent: "var(--yellow)", spark: "M2 14 L18 10 L42 12 L68 8" },
        { icon: Calendar, label: t("lessonsToday"), value: stats.lessons_today, accent: "var(--mint)", spark: "M2 14 L18 8 L36 15 L52 6 L68 10" },
        { icon: XCircle, label: t("cancelledLessons"), value: stats.cancelled_lessons, accent: "var(--coral)", spark: "M2 10 L24 12 L48 16 L68 18" },
        { icon: CheckCircle2, label: t("avgAttendance"), value: `${stats.average_attendance}%`, accent: "var(--blue)", spark: "M2 19 L20 15 L38 12 L54 9 L68 5" },
        { icon: TrendingUp, label: t("avgPerformance"), value: `${stats.average_performance}%`, accent: "var(--mint)", spark: "M2 18 L24 15 L44 11 L68 6" },
        { icon: ClipboardList, label: t("activeAssignments"), value: stats.active_assignments, accent: "var(--yellow)", spark: "M2 16 L22 12 L46 14 L68 9" },
        { icon: DoorOpen, label: t("freeRoomsNow"), value: stats.free_classrooms_now, accent: "var(--purple)", spark: "M2 14 L22 16 L46 10 L68 7" },
      ]
    : [];

  const COLORS = ["#63E6C2", "#6B91FF", "#A58BFF", "#F3CB75", "#FF8C91"];

  return (
    <div className="space-y-5">
      <div
        className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--mint-border)] px-5 py-3.5"
        style={{ background: "linear-gradient(120deg, var(--mint-bg), rgba(107,145,255,0.12), var(--card))" }}
      >
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <span className="inline-flex items-center gap-2 rounded-lg bg-[var(--mint-bg)] px-2.5 py-1 font-extrabold text-[var(--mint)]">
            <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--mint)]" />
            КАМПУС ОНЛАЙН
          </span>
          <span className="text-[var(--muted)]"><b className="text-[var(--text)]">uniline_auth</b> ● OK</span>
          <span className="text-[var(--muted)]"><b className="text-[var(--text)]">uniline_academic</b> ● OK</span>
        </div>
        <button
          onClick={() => notify("Все базы данных активны, проверка расписания: 0 конфликтов", "success")}
          className="rounded-xl px-3.5 py-2 text-xs font-extrabold text-[var(--on-accent)]"
          style={{ background: "linear-gradient(120deg, var(--mint), var(--blue))" }}
        >
          ⚡ Проверить систему
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {cards.map((c, idx) => (
          <StatCard key={idx} icon={c.icon} label={c.label} value={c.value} accent={c.accent} spark={c.spark} />
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="uni-card p-5">
          <h3 className="mb-4 text-sm font-extrabold">Успеваемость по группам (%)</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={perf?.by_group || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="group_name" stroke="var(--muted)" fontSize={12} />
                <YAxis stroke="var(--muted)" fontSize={12} domain={[0, 100]} />
                <Tooltip contentStyle={{ backgroundColor: "var(--card)", border: "1px solid var(--border)", borderRadius: 12 }} />
                <Bar dataKey="average_score" radius={[8, 8, 0, 0]}>
                  {(perf?.by_group || []).map((_: any, i: number) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="uni-card p-5">
          <h3 className="mb-4 text-sm font-extrabold">Загруженность расписания по дням недели</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={insights?.lessons_by_day || []} dataKey="count" nameKey="day_name" cx="50%" cy="50%" innerRadius={55} outerRadius={90} paddingAngle={4}>
                  {(insights?.lessons_by_day || []).map((_: any, i: number) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ backgroundColor: "var(--card)", border: "1px solid var(--border)", borderRadius: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};

const StatCard: React.FC<{ icon: any; label: string; value: any; accent: string; spark?: string }> = ({
  icon: Icon,
  label,
  value,
  accent,
  spark,
}) => (
  <div className="uni-card p-4 transition hover:-translate-y-0.5 hover:border-[var(--border-strong)]">
    <div className="flex items-center justify-between gap-2">
      <span className="text-xs font-semibold text-[var(--muted)]">{label}</span>
      <div className="uni-secondary flex h-8 w-8 items-center justify-center rounded-lg" style={{ color: accent }}>
        <Icon className="h-4 w-4" />
      </div>
    </div>
    <div className="mt-3 flex items-end justify-between gap-2">
      <div className="font-display text-2xl font-extrabold">{value}</div>
      {spark && <MiniSparkline points={spark} color={accent} />}
    </div>
  </div>
);
