import React, { useEffect, useMemo, useState } from "react";
import { Bell, Calendar, Check, CheckCircle2, Plus, QrCode, Send, Trash2, X } from "lucide-react";
import { useApp } from "../contexts/AppContext";
import { apiRequest } from "../services/api";

/* ============================================================================
   1. GRADES PAGE — GROUP TABS x STUDENTS x DATES MATRIX GRADEBOOK (Teacher/Admin)
      + Personal GPA & Grades view (Student)
   ============================================================================ */
export const GradesPage: React.FC = () => {
  const { user, notify } = useApp();
  const [grades, setGrades] = useState<any[]>([]);
  const [groups, setGroups] = useState<any[]>([]);
  const [activeGroupId, setActiveGroupId] = useState<string>("");
  const [groupStudents, setGroupStudents] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [activeSubjectId, setActiveSubjectId] = useState<string>("");

  // Dates columns for gradebook matrix (YYYY-MM-DD)
  const [dates, setDates] = useState<string[]>(() => {
    const today = new Date();
    const list: string[] = [];
    for (let i = 4; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i * 3);
      list.push(d.toISOString().slice(0, 10));
    }
    return list;
  });
  const [newDateInput, setNewDateInput] = useState(() => new Date().toISOString().slice(0, 10));

  // Modal state when clicking a student or a cell (student + date)
  const [editingCell, setEditingCell] = useState<{
    student: any;
    date: string;
    existingGrade?: any;
  } | null>(null);
  const [scoreInput, setScoreInput] = useState<number>(95);
  const [typeInput, setTypeInput] = useState<string>("PRACTICE");
  const [commentInput, setCommentInput] = useState<string>("");
  const [saving, setSaving] = useState(false);

  const loadGrades = async (grpId?: string, subjId?: string) => {
    const qs = new URLSearchParams();
    if (grpId) qs.set("group_id", grpId);
    if (subjId) qs.set("subject_id", subjId);
    const data = await apiRequest<any[]>(`/grades?${qs.toString()}`);
    setGrades(data);
    // Include any existing grade dates automatically
    const existingDates = Array.from(new Set(data.map((g) => g.graded_at.slice(0, 10))));
    if (existingDates.length > 0) {
      setDates((prev) => Array.from(new Set([...prev, ...existingDates])).sort());
    }
  };

  useEffect(() => {
    if (!user) return;
    if (user.role === "STUDENT") {
      apiRequest<any[]>("/grades").then(setGrades).catch(() => {});
      return;
    }
    apiRequest<any[]>("/groups")
      .then((gList) => {
        setGroups(gList);
        if (gList[0]) setActiveGroupId(gList[0].id);
      })
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    if (!activeGroupId || user?.role === "STUDENT") return;
    apiRequest<any[]>(`/groups/${activeGroupId}/students`).then(setGroupStudents).catch(() => setGroupStudents([]));
    apiRequest<any[]>(`/subjects?group_id=${activeGroupId}`)
      .then((sList) => {
        setSubjects(sList);
        const nextSubj = sList[0]?.id || "";
        setActiveSubjectId(nextSubj);
      })
      .catch(() => setSubjects([]));
  }, [activeGroupId, user]);

  useEffect(() => {
    if (!activeGroupId || user?.role === "STUDENT") return;
    loadGrades(activeGroupId, activeSubjectId || undefined).catch(() => {});
  }, [activeGroupId, activeSubjectId, user]);

  // Map: `${student_id}|${YYYY-MM-DD}` -> grade
  const cellMap = useMemo(() => {
    const m: Record<string, any> = {};
    grades.forEach((g) => {
      const key = `${g.student_id}|${g.graded_at.slice(0, 10)}`;
      if (!m[key]) m[key] = g;
    });
    return m;
  }, [grades]);

  const openCellEditor = (student: any, dateStr: string) => {
    const existing = cellMap[`${student.id}|${dateStr}`];
    setEditingCell({ student, date: dateStr, existingGrade: existing });
    setScoreInput(existing ? Math.round(existing.score) : 90);
    setTypeInput(existing?.grade_type || "PRACTICE");
    setCommentInput(existing?.comment || "");
  };

  const handleSaveGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCell || !activeSubjectId) {
      notify("Выберите предмет для выставления оценки", "error");
      return;
    }
    setSaving(true);
    try {
      if (editingCell.existingGrade) {
        await apiRequest(`/grades/${editingCell.existingGrade.id}`, {
          method: "PATCH",
          body: JSON.stringify({ score: scoreInput, comment: commentInput }),
        });
        notify(`Оценка обновлена: ${editingCell.student.full_name} → ${scoreInput}`, "success");
      } else {
        await apiRequest("/grades", {
          method: "POST",
          body: JSON.stringify({
            student_id: editingCell.student.id,
            subject_id: activeSubjectId,
            score: scoreInput,
            max_score: 100,
            grade_type: typeInput,
            comment: commentInput,
            graded_at: `${editingCell.date}T12:00:00Z`,
          }),
        });
        notify(`Оценка выставлена: ${editingCell.student.full_name} (${editingCell.date}) → ${scoreInput}`, "success");
      }
      setEditingCell(null);
      await loadGrades(activeGroupId, activeSubjectId);
    } catch (err: any) {
      notify(err.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const addDateColumn = () => {
    if (!newDateInput) return;
    setDates((prev) => Array.from(new Set([...prev, newDateInput])).sort());
    notify(`Добавлена колонка даты ${newDateInput}`, "info");
  };

  const formatShortDate = (iso: string) => {
    const d = new Date(`${iso}T00:00:00`);
    return d.toLocaleDateString("ru-RU", { day: "2-digit", month: "short" });
  };

  /* ---------- STUDENT PERSONAL GRADES VIEW ---------- */
  if (user?.role === "STUDENT") {
    const avg = grades.length
      ? (grades.reduce((acc, g) => acc + g.percentage, 0) / grades.length).toFixed(1)
      : "0.0";
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="uni-card p-5">
            <div className="text-xs font-semibold text-[var(--muted)]">Средний балл</div>
            <div className="mt-1 font-display text-3xl font-extrabold text-[var(--mint)]">{avg}%</div>
          </div>
          <div className="uni-card p-5">
            <div className="text-xs font-semibold text-[var(--muted)]">Всего оценок</div>
            <div className="mt-1 font-display text-3xl font-extrabold">{grades.length}</div>
          </div>
          <div className="uni-card p-5">
            <div className="text-xs font-semibold text-[var(--muted)]">Отличных (A / A-)</div>
            <div className="mt-1 font-display text-3xl font-extrabold text-[var(--blue)]">
              {grades.filter((g) => g.percentage >= 90).length}
            </div>
          </div>
        </div>

        <div className="uni-card overflow-x-auto">
          <table className="uni-table">
            <thead>
              <tr>
                <th>Предмет</th>
                <th>Балл</th>
                <th>Оценка</th>
                <th>Тип</th>
                <th>Комментарий</th>
                <th>Дата</th>
              </tr>
            </thead>
            <tbody>
              {grades.map((g) => (
                <tr key={g.id}>
                  <td className="font-bold">
                    <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: g.subject_color }} />
                    {g.subject_name}
                  </td>
                  <td className="font-mono font-bold text-[var(--mint)]">
                    {g.score} / {g.max_score}
                  </td>
                  <td>
                    <span className="rounded-md bg-[var(--mint-bg)] px-2 py-0.5 font-extrabold text-[var(--mint)]">
                      {g.letter_grade}
                    </span>
                  </td>
                  <td className="text-[var(--muted)]">{g.grade_type}</td>
                  <td className="text-[var(--muted)]">{g.comment || "—"}</td>
                  <td className="text-[var(--muted)]">{new Date(g.graded_at).toLocaleDateString("ru-RU")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  /* ---------- TEACHER / ADMIN GROUP-TABS x DATES ELECTRONIC JOURNAL ---------- */
  return (
    <div className="space-y-4">
      {/* Group Tabs */}
      <div className="uni-card p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--mint)]">
              Электронный журнал · Вкладки групп
            </div>
            <div className="text-xs text-[var(--muted)]">
              Выберите группу, затем кликните на студента или ячейку даты для выставления оценки
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={activeSubjectId}
              onChange={(e) => setActiveSubjectId(e.target.value)}
              className="uni-input px-3 py-2 text-xs font-bold"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={newDateInput}
                onChange={(e) => setNewDateInput(e.target.value)}
                className="uni-input px-2.5 py-1.5 text-xs"
              />
              <button
                onClick={addDateColumn}
                className="uni-secondary flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold hover:border-[var(--mint)]"
              >
                <Plus className="h-3.5 w-3.5 text-[var(--mint)]" /> Дата
              </button>
            </div>
          </div>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {groups.map((g) => {
            const active = g.id === activeGroupId;
            return (
              <button
                key={g.id}
                onClick={() => setActiveGroupId(g.id)}
                className={`flex shrink-0 items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-extrabold transition ${
                  active
                    ? "border-[var(--mint)] bg-[var(--mint)] text-[var(--on-accent)] shadow-md"
                    : "border-[var(--border)] bg-[var(--secondary)] text-[var(--text)] hover:border-[var(--mint-border)]"
                }`}
              >
                <span>{g.name}</span>
                <span className={`rounded-md px-1.5 py-0.5 text-[10px] ${active ? "bg-black/15" : "bg-[var(--card)] text-[var(--muted)]"}`}>
                  {g.students_count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Students x Dates Matrix Table */}
      <div className="uni-card overflow-x-auto">
        <table className="uni-table">
          <thead>
            <tr>
              <th className="sticky left-0 z-10 bg-[var(--secondary)]">Студент ({groupStudents.length})</th>
              {dates.map((d) => (
                <th key={d} className="text-center">
                  <div className="inline-flex items-center gap-1">
                    <Calendar className="h-3 w-3 text-[var(--mint)]" />
                    {formatShortDate(d)}
                  </div>
                </th>
              ))}
              <th className="text-right">Средний</th>
            </tr>
          </thead>
          <tbody>
            {groupStudents.map((st) => {
              const stGrades = grades.filter((g) => g.student_id === st.id);
              const avg = stGrades.length
                ? Math.round(stGrades.reduce((a, b) => a + b.score, 0) / stGrades.length)
                : null;
              return (
                <tr key={st.id}>
                  <td
                    className="sticky left-0 z-10 cursor-pointer bg-[var(--card)] font-bold hover:text-[var(--mint)]"
                    onClick={() => openCellEditor(st, dates[dates.length - 1])}
                  >
                    <div>{st.full_name}</div>
                    <div className="font-mono text-[10px] font-normal text-[var(--muted)]">{st.student_card_number}</div>
                  </td>
                  {dates.map((d) => {
                    const g = cellMap[`${st.id}|${d}`];
                    return (
                      <td key={d} className="text-center">
                        <button
                          onClick={() => openCellEditor(st, d)}
                          title={g ? `${g.score}/${g.max_score} (${g.letter_grade}) — кликните для редактирования` : "Кликните чтобы поставить оценку"}
                          className={`min-w-[54px] rounded-xl border px-2.5 py-1.5 font-mono text-xs font-extrabold transition ${
                            g
                              ? g.score >= 90
                                ? "border-[var(--mint-border)] bg-[var(--mint-bg)] text-[var(--mint)]"
                                : g.score >= 75
                                ? "border-[var(--blue)]/30 bg-[var(--blue-bg)] text-[var(--blue)]"
                                : "border-[var(--yellow)]/40 bg-[var(--yellow-bg)] text-[var(--yellow)]"
                              : "border-dashed border-[var(--border)] bg-transparent text-[var(--muted)] hover:border-[var(--mint)] hover:text-[var(--mint)]"
                          }`}
                        >
                          {g ? `${Math.round(g.score)}` : "+"}
                        </button>
                      </td>
                    );
                  })}
                  <td className="text-right font-mono font-extrabold text-[var(--mint)]">
                    {avg !== null ? `${avg}%` : "—"}
                  </td>
                </tr>
              );
            })}
            {groupStudents.length === 0 && (
              <tr>
                <td colSpan={dates.length + 2} className="py-10 text-center text-xs text-[var(--muted)]">
                  В этой группе пока нет студентов
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Modal: Assign / Edit Grade for Student on Selected Date */}
      {editingCell && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
          onClick={(e) => { if (e.target === e.currentTarget) setEditingCell(null); }}
        >
          <form onSubmit={handleSaveGrade} className="uni-card w-full max-w-md space-y-4 p-6">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--mint)]">
                  {editingCell.existingGrade ? "Редактировать оценку" : "Выставить оценку"} · {formatShortDate(editingCell.date)}
                </div>
                <h3 className="mt-1 text-lg font-extrabold">{editingCell.student.full_name}</h3>
                <div className="text-xs text-[var(--muted)]">{editingCell.student.student_card_number}</div>
              </div>
              <button
                type="button"
                onClick={() => setEditingCell(null)}
                className="uni-secondary flex h-8 w-8 items-center justify-center rounded-lg text-[var(--muted)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <div className="mb-1.5 text-xs font-bold text-[var(--muted)]">Быстрый выбор балла</div>
              <div className="grid grid-cols-4 gap-2">
                {[100, 95, 90, 85, 80, 75, 70, 60].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setScoreInput(val)}
                    className={`rounded-xl border py-2 font-mono text-xs font-extrabold transition ${
                      scoreInput === val
                        ? "border-[var(--mint)] bg-[var(--mint)] text-[var(--on-accent)]"
                        : "border-[var(--border)] bg-[var(--secondary)] hover:border-[var(--mint)]"
                    }`}
                  >
                    {val}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[11px] font-bold text-[var(--muted)]">Точный балл (0–100)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={scoreInput}
                  onChange={(e) => setScoreInput(Number(e.target.value))}
                  className="uni-input w-full px-3 py-2 text-sm font-bold"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-[var(--muted)]">Тип оценки</label>
                <select value={typeInput} onChange={(e) => setTypeInput(e.target.value)} className="uni-input w-full px-3 py-2 text-xs font-bold">
                  <option value="PRACTICE">Практика</option>
                  <option value="LAB">Лабораторная</option>
                  <option value="MIDTERM">Рубежный контроль</option>
                  <option value="EXAM">Экзамен</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-[var(--muted)]">Комментарий студенту</label>
              <input
                value={commentInput}
                onChange={(e) => setCommentInput(e.target.value)}
                placeholder="Отличная работа на паре!"
                className="uni-input w-full px-3 py-2.5 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setEditingCell(null)} className="uni-secondary rounded-xl px-4 py-2.5 text-xs font-bold">
                Отмена
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl px-5 py-2.5 text-xs font-extrabold text-[var(--on-accent)] disabled:opacity-50"
                style={{ background: "linear-gradient(120deg, var(--mint), var(--blue))" }}
              >
                {saving ? "..." : "Сохранить оценку"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
   2. ATTENDANCE PAGE
   ============================================================================ */
export const AttendancePage: React.FC = () => {
  const { user, notify } = useApp();
  const [records, setRecords] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [schedule, setSchedule] = useState<any[]>([]);
  const [qrResult, setQrResult] = useState<any>(null);
  const [qrInput, setQrInput] = useState("");

  const load = () => {
    apiRequest("/attendance").then(setRecords).catch(() => {});
    apiRequest("/attendance/summary").then(setSummary).catch(() => {});
  };

  useEffect(() => {
    load();
    if (user?.role !== "STUDENT") {
      apiRequest("/schedule").then(setSchedule).catch(() => {});
    }
  }, [user]);

  const generateQr = async (templateId: string) => {
    try {
      const res = await apiRequest("/attendance/qr/generate", {
        method: "POST",
        body: JSON.stringify({
          schedule_template_id: templateId,
          session_date: new Date().toISOString().slice(0, 10),
          ttl_minutes: 10,
        }),
      });
      setQrResult(res);
      notify("Временный QR-токен сгенерирован на 10 мин", "success");
    } catch (err: any) {
      notify(err.message, "error");
    }
  };

  const submitQr = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest("/attendance/qr/check-in", {
        method: "POST",
        body: JSON.stringify({ qr_token: qrInput.trim() }),
      });
      notify("Посещаемость отмечена по QR!", "success");
      setQrInput("");
      load();
    } catch (err: any) {
      notify(err.message, "error");
    }
  };

  return (
    <div className="space-y-4">
      {summary && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div className="uni-card p-4">
            <div className="text-xs text-[var(--muted)]">Посещаемость</div>
            <div className="mt-1 font-display text-2xl font-extrabold text-[var(--mint)]">{summary.attendance_rate}%</div>
          </div>
          <div className="uni-card p-4">
            <div className="text-xs text-[var(--muted)]">Present</div>
            <div className="mt-1 font-display text-2xl font-extrabold">{summary.present}</div>
          </div>
          <div className="uni-card p-4">
            <div className="text-xs text-[var(--muted)]">Late</div>
            <div className="mt-1 font-display text-2xl font-extrabold text-[var(--yellow)]">{summary.late}</div>
          </div>
          <div className="uni-card p-4">
            <div className="text-xs text-[var(--muted)]">Absent</div>
            <div className="mt-1 font-display text-2xl font-extrabold text-[var(--coral)]">{summary.absent}</div>
          </div>
          <div className="uni-card p-4">
            <div className="text-xs text-[var(--muted)]">Excused</div>
            <div className="mt-1 font-display text-2xl font-extrabold text-[var(--blue)]">{summary.excused}</div>
          </div>
        </div>
      )}

      {user?.role === "STUDENT" ? (
        <form onSubmit={submitQr} className="uni-card flex gap-2 p-4">
          <input
            value={qrInput}
            onChange={(e) => setQrInput(e.target.value)}
            placeholder="Вставьте QR-токен занятия (UNILINE-QR-...)"
            className="uni-input flex-1 px-3 py-2 text-xs"
          />
          <button
            type="submit"
            className="flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold text-[var(--on-accent)]"
            style={{ background: "linear-gradient(120deg, var(--mint), var(--blue))" }}
          >
            <QrCode className="h-4 w-4" /> Отметиться
          </button>
        </form>
      ) : (
        <div className="uni-card p-4">
          <div className="mb-2 text-xs font-extrabold">Генерация временного QR-кода для занятия:</div>
          <div className="flex flex-wrap gap-2">
            {schedule.slice(0, 6).map((s) => (
              <button
                key={s.id}
                onClick={() => generateQr(s.id)}
                className="uni-secondary flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold hover:border-[var(--mint)]"
              >
                <QrCode className="h-3.5 w-3.5 text-[var(--mint)]" /> {s.subject_name} ({s.group_name})
              </button>
            ))}
          </div>
          {qrResult && (
            <div className="mt-3 rounded-xl border border-[var(--mint-border)] bg-[var(--mint-bg)] p-3 font-mono text-xs font-bold text-[var(--mint)]">
              QR Token: {qrResult.qr_token} (действует до {new Date(qrResult.expires_at).toLocaleTimeString()})
            </div>
          )}
        </div>
      )}

      <div className="uni-card overflow-x-auto">
        <table className="uni-table">
          <thead>
            <tr>
              <th>Дата</th>
              <th>Студент</th>
              <th>Предмет</th>
              <th>Статус</th>
              <th>Способ</th>
            </tr>
          </thead>
          <tbody>
            {records.map((r) => (
              <tr key={r.id}>
                <td className="font-mono">{r.session_date}</td>
                <td className="font-bold">{r.student_name}</td>
                <td className="text-[var(--muted)]">{r.subject_name}</td>
                <td>
                  <span
                    className="rounded-md px-2 py-0.5 text-[10px] font-extrabold"
                    style={{
                      background:
                        r.status === "PRESENT" ? "var(--mint-bg)" : r.status === "LATE" ? "var(--yellow-bg)" : "var(--coral-bg)",
                      color:
                        r.status === "PRESENT" ? "var(--mint)" : r.status === "LATE" ? "var(--yellow)" : "var(--coral)",
                    }}
                  >
                    {r.status}
                  </span>
                </td>
                <td className="text-[var(--muted)]">{r.marked_via_qr ? "QR" : "Manual"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

/* ============================================================================
   3. ASSIGNMENTS PAGE (KANBAN + GRID)
   ============================================================================ */
export const AssignmentsPage: React.FC = () => {
  const { user, notify } = useApp();
  const [items, setItems] = useState<any[]>([]);
  const [answerMap, setAnswerMap] = useState<Record<string, string>>({});
  const [viewMode, setViewMode] = useState<"kanban" | "grid">("kanban");

  const load = () => apiRequest("/assignments").then(setItems).catch(() => {});
  useEffect(() => {
    load();
  }, []);

  const submitWork = async (id: string) => {
    try {
      await apiRequest(`/assignments/${id}/submit`, {
        method: "POST",
        body: JSON.stringify({ answer_text: answerMap[id] || "Работа выполнена" }),
      });
      notify("Задание отправлено на проверку", "success");
      load();
    } catch (err: any) {
      notify(err.message, "error");
    }
  };

  const renderCard = (a: any) => (
    <div key={a.id} className="uni-card p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <span className="text-[11px] font-bold uppercase" style={{ color: a.subject_color }}>
            {a.subject_name} · {a.group_name}
          </span>
          <h3 className="mt-1 text-sm font-extrabold">{a.title}</h3>
        </div>
        <span className="uni-secondary shrink-0 rounded-lg px-2 py-0.5 text-[10px] font-bold text-[var(--yellow)]">
          {a.status}
        </span>
      </div>
      <p className="mt-2 line-clamp-2 text-xs text-[var(--muted)]">{a.description}</p>
      <div className="mt-3 flex items-center justify-between text-[11px] text-[var(--muted)]">
        <span>До: {new Date(a.due_at).toLocaleDateString()}</span>
        <span>Макс: {a.max_score}</span>
      </div>

      {user?.role === "STUDENT" && a.status !== "CHECKED" && (
        <div className="mt-3 flex gap-2">
          <input
            value={answerMap[a.id] || ""}
            onChange={(e) => setAnswerMap({ ...answerMap, [a.id]: e.target.value })}
            placeholder="Ответ или ссылка..."
            className="uni-input flex-1 px-3 py-1.5 text-xs"
          />
          <button
            onClick={() => submitWork(a.id)}
            className="flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-extrabold text-[var(--on-accent)]"
            style={{ background: "linear-gradient(120deg, var(--mint), var(--blue))" }}
          >
            <Send className="h-3.5 w-3.5" /> Сдать
          </button>
        </div>
      )}
    </div>
  );

  const todoItems = items.filter((i) => i.status === "NEW" || i.status === "IN_PROGRESS" || i.status === "OVERDUE");
  const reviewItems = items.filter((i) => i.status === "SUBMITTED");
  const doneItems = items.filter((i) => i.status === "CHECKED");

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="uni-secondary inline-flex gap-1 rounded-xl p-1">
          <button
            onClick={() => setViewMode("kanban")}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              viewMode === "kanban" ? "bg-[var(--mint)] text-[var(--on-accent)]" : "text-[var(--muted)]"
            }`}
          >
            ◫ Канбан
          </button>
          <button
            onClick={() => setViewMode("grid")}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              viewMode === "grid" ? "bg-[var(--mint)] text-[var(--on-accent)]" : "text-[var(--muted)]"
            }`}
          >
            ▤ Сетка
          </button>
        </div>
        <span className="text-xs text-[var(--muted)]">Всего заданий: {items.length}</span>
      </div>

      {viewMode === "kanban" ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="uni-secondary space-y-3 rounded-2xl p-3.5">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-2 text-xs font-extrabold text-[var(--coral)]">
              <span>● В работе / Новые</span>
              <span>{todoItems.length}</span>
            </div>
            {todoItems.map(renderCard)}
          </div>
          <div className="uni-secondary space-y-3 rounded-2xl p-3.5">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-2 text-xs font-extrabold text-[var(--purple)]">
              <span>● На проверке</span>
              <span>{reviewItems.length}</span>
            </div>
            {reviewItems.map(renderCard)}
          </div>
          <div className="uni-secondary space-y-3 rounded-2xl p-3.5">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-2 text-xs font-extrabold text-[var(--mint)]">
              <span>● Проверено</span>
              <span>{doneItems.length}</span>
            </div>
            {doneItems.map(renderCard)}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">{items.map(renderCard)}</div>
      )}
    </div>
  );
};

/* ============================================================================
   4. ANNOUNCEMENTS, NOTIFICATIONS, NOTES, AUDIT LOGS & SETTINGS
   ============================================================================ */
export const AnnouncementsPage: React.FC = () => {
  const { user, notify } = useApp();
  const [items, setItems] = useState<any[]>([]);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");

  const load = () => apiRequest("/announcements").then(setItems).catch(() => {});
  useEffect(() => {
    load();
  }, []);

  const publish = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest("/announcements", {
        method: "POST",
        body: JSON.stringify({ title, content, target_type: "UNIVERSITY" }),
      });
      setTitle("");
      setContent("");
      notify("Объявление опубликовано", "success");
      load();
    } catch (err: any) {
      notify(err.message, "error");
    }
  };

  return (
    <div className="space-y-4">
      {user?.role === "ADMIN" && (
        <form onSubmit={publish} className="uni-card space-y-3 p-4">
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Заголовок объявления" className="uni-input w-full p-2.5 text-xs" />
          <textarea required value={content} onChange={(e) => setContent(e.target.value)} placeholder="Текст объявления..." rows={3} className="uni-input w-full p-2.5 text-xs" />
          <button
            type="submit"
            className="rounded-xl px-4 py-2 text-xs font-extrabold text-[var(--on-accent)]"
            style={{ background: "linear-gradient(120deg, var(--mint), var(--blue))" }}
          >
            Опубликовать для университета
          </button>
        </form>
      )}
      <div className="space-y-3">
        {items.map((a) => (
          <div key={a.id} className="uni-card p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-extrabold">{a.title}</h3>
              <span className="rounded-md bg-[var(--blue-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--blue)]">
                {a.target_type}
              </span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">{a.content}</p>
            <div className="mt-3 text-[11px] text-[var(--muted)]">
              {a.author_name} · {new Date(a.created_at).toLocaleString()}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const NotificationsPage: React.FC = () => {
  const { notify } = useApp();
  const [data, setData] = useState<{ unread_count: number; items: any[] }>({ unread_count: 0, items: [] });

  const load = () => apiRequest("/notifications").then(setData).catch(() => {});
  useEffect(() => {
    load();
  }, []);

  const readAll = async () => {
    await apiRequest("/notifications/read-all", { method: "POST" });
    notify("Все уведомления прочитаны", "success");
    load();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-extrabold">
          <Bell className="h-4 w-4 text-[var(--mint)]" /> Непрочитанных: {data.unread_count}
        </div>
        <button onClick={readAll} className="uni-secondary rounded-xl px-3 py-1.5 text-xs font-bold hover:border-[var(--mint)]">
          Прочитать все
        </button>
      </div>
      <div className="space-y-2.5">
        {data.items.map((n) => (
          <div
            key={n.id}
            className="uni-card p-4"
            style={{
              borderLeftWidth: 4,
              borderLeftColor: n.is_read ? "var(--border)" : "var(--mint)",
              opacity: n.is_read ? 0.78 : 1,
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-extrabold">{n.title}</span>
              <span className="text-[10px] text-[var(--muted)]">{new Date(n.created_at).toLocaleString()}</span>
            </div>
            <p className="mt-1 text-xs text-[var(--muted)]">{n.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

export const NotesPage: React.FC = () => {
  const { notify } = useApp();
  const [notes, setNotes] = useState<any[]>([]);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");

  const load = () => apiRequest("/notes").then(setNotes).catch(() => {});
  useEffect(() => {
    load();
  }, []);

  const createNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await apiRequest("/notes", { method: "POST", body: JSON.stringify({ title, content }) });
    setTitle("");
    setContent("");
    notify("Личная заметка сохранена 🔒", "success");
    load();
  };

  const toggleDone = async (n: any) => {
    await apiRequest(`/notes/${n.id}`, { method: "PATCH", body: JSON.stringify({ is_completed: !n.is_completed }) });
    load();
  };

  const remove = async (id: string) => {
    await apiRequest(`/notes/${id}`, { method: "DELETE" });
    load();
  };

  return (
    <div className="space-y-4">
      <form onSubmit={createNote} className="uni-card flex flex-wrap gap-2 p-4">
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Новая личная заметка..." className="uni-input flex-1 px-3 py-2 text-xs" />
        <input value={content} onChange={(e) => setContent(e.target.value)} placeholder="Детали (видны только вам)" className="uni-input flex-1 px-3 py-2 text-xs" />
        <button
          type="submit"
          className="flex items-center gap-1 rounded-xl px-4 py-2 text-xs font-extrabold text-[var(--on-accent)]"
          style={{ background: "linear-gradient(120deg, var(--mint), var(--blue))" }}
        >
          <Plus className="h-4 w-4" /> Добавить
        </button>
      </form>
      <div className="space-y-2">
        {notes.map((n) => (
          <div key={n.id} className="uni-card flex items-center justify-between p-4">
            <div className="flex items-center gap-3">
              <button onClick={() => toggleDone(n)} className={`rounded-lg p-1 ${n.is_completed ? "text-[var(--mint)]" : "text-[var(--muted)]"}`}>
                {n.is_completed ? <CheckCircle2 className="h-5 w-5" /> : <Check className="h-5 w-5" />}
              </button>
              <div>
                <div className={`text-sm font-bold ${n.is_completed ? "text-[var(--muted)] line-through" : ""}`}>
                  {n.title}
                </div>
                {n.content && <div className="text-xs text-[var(--muted)]">{n.content}</div>}
              </div>
            </div>
            <button onClick={() => remove(n.id)} className="text-[var(--muted)] hover:text-[var(--coral)]">
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

export const AuditLogsPage: React.FC = () => {
  const [logs, setLogs] = useState<any[]>([]);
  useEffect(() => {
    apiRequest("/audit-logs").then(setLogs).catch(() => {});
  }, []);

  return (
    <div className="uni-card overflow-x-auto">
      <table className="uni-table">
        <thead>
          <tr>
            <th>Время</th>
            <th>Пользователь</th>
            <th>Действие</th>
            <th>Сущность</th>
            <th>IP</th>
          </tr>
        </thead>
        <tbody>
          {logs.map((l) => (
            <tr key={l.id}>
              <td className="font-mono text-[var(--muted)]">{new Date(l.created_at).toLocaleString()}</td>
              <td className="font-bold">{l.actor_username || "system"}</td>
              <td className="font-mono font-bold text-[var(--mint)]">{l.action}</td>
              <td className="text-[var(--muted)]">{l.entity_type}</td>
              <td className="font-mono text-[var(--muted)]">{l.ip_address || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export const SettingsPage: React.FC = () => {
  const { lang, setLang, dark, toggleTheme, notify } = useApp();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest("/auth/change-password", {
        method: "POST",
        body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
      });
      setCurrentPassword("");
      setNewPassword("");
      notify("Пароль успешно изменен", "success");
    } catch (err: any) {
      notify(err.message, "error");
    }
  };

  return (
    <div className="max-w-xl space-y-5">
      <div className="uni-card p-5">
        <h3 className="mb-3 text-sm font-extrabold">Язык интерфейса</h3>
        <div className="flex gap-2">
          {(["ru", "kk", "en"] as const).map((l) => (
            <button
              key={l}
              onClick={() => setLang(l)}
              className={`rounded-xl px-4 py-2 text-xs font-extrabold uppercase transition ${
                lang === l
                  ? "bg-[var(--mint)] text-[var(--on-accent)]"
                  : "uni-secondary text-[var(--muted)] hover:text-[var(--text)]"
              }`}
            >
              {l}
            </button>
          ))}
        </div>
      </div>

      <div className="uni-card p-5">
        <h3 className="mb-3 text-sm font-extrabold">Оформление</h3>
        <button onClick={toggleTheme} className="uni-secondary rounded-xl px-4 py-2.5 text-xs font-bold hover:border-[var(--mint)]">
          Текущая тема: {dark ? "Dark (Premium)" : "Light (Daylight)"} — Переключить
        </button>
      </div>

      <form onSubmit={changePassword} className="uni-card space-y-3 p-5">
        <h3 className="text-sm font-extrabold">Смена пароля</h3>
        <input type="password" required placeholder="Текущий пароль" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className="uni-input w-full p-2.5 text-xs" />
        <input type="password" required minLength={8} placeholder="Новый пароль (мин. 8 символов)" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="uni-input w-full p-2.5 text-xs" />
        <button
          type="submit"
          className="rounded-xl px-4 py-2 text-xs font-extrabold text-[var(--on-accent)]"
          style={{ background: "linear-gradient(120deg, var(--mint), var(--blue))" }}
        >
          Обновить пароль
        </button>
      </form>
    </div>
  );
};
