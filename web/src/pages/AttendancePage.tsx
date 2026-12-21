import React, { useEffect, useMemo, useState } from "react";
import { Copy, QrCode } from "lucide-react";
import { useApp } from "../contexts/AppContext";
import { DatePickerField } from "../components/DatePickerField";
import { SelectField } from "../components/SelectField";
import { getDateLocale, type Lang } from "../i18n/translations";
import { getSubjectSearchTokens, localizeSubject } from "../i18n/academic";
import { academicService, getErrorMessage, scheduleService, universityService } from "../services";
import type { AttendanceRecordItem, AttendanceSummary, GroupStudent, QrGenerateResult, ScheduleItem } from "../types";

type AttendanceFilter = "ALL" | "ABSENT" | "EXCUSED" | "LATE" | "PRESENT";
type AttendanceStatusValue = "PRESENT" | "LATE" | "ABSENT" | "EXCUSED";
type TeacherMarginTab = "EDIT" | "ROLL" | "QR";

function formatShortDate(iso: string, lang: Lang): string {
  const d = new Date(iso.includes("T") ? iso : `${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(getDateLocale(lang), { day: "2-digit", month: "short" });
}

export const AttendancePage: React.FC = () => {
  const { user, notify, t, lang } = useApp();

  const statusMeta = useMemo<Record<string, { code: string; label: string; color: string }>>(
    () => ({
      PRESENT: { code: "+", label: t("stPresent"), color: "var(--mint)" },
      LATE: { code: lang === "en" ? "L" : lang === "kk" ? "К" : "О", label: t("stLate"), color: "var(--yellow)" },
      ABSENT: { code: lang === "en" ? "A" : lang === "kk" ? "Ж" : "Н", label: t("stAbsent"), color: "var(--coral)" },
      EXCUSED: { code: lang === "en" ? "S" : "Б", label: t("stExcused"), color: "var(--blue)" },
    }),
    [t, lang],
  );

  const getStatusMeta = (status: string) =>
    statusMeta[status?.toUpperCase()] || { code: "·", label: status, color: "var(--muted)" };
  const [records, setRecords] = useState<AttendanceRecordItem[]>([]);
  const [summary, setSummary] = useState<AttendanceSummary | null>(null);
  const [schedule, setSchedule] = useState<ScheduleItem[]>([]);
  const [qrResult, setQrResult] = useState<QrGenerateResult | null>(null);
  const [qrInput, setQrInput] = useState("");
  const [submittingQr, setSubmittingQr] = useState(false);

  const [filter, setFilter] = useState<AttendanceFilter>("ALL");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Teacher-exclusive manual attendance editing & group roll-call
  const [teacherTab, setTeacherTab] = useState<TeacherMarginTab>("EDIT");
  const [editStatus, setEditStatus] = useState<AttendanceStatusValue>("PRESENT");
  const [editNote, setEditNote] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const [rollLessonId, setRollLessonId] = useState("");
  const [rollDate, setRollDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [rollStudents, setRollStudents] = useState<GroupStudent[]>([]);
  const [rollStatuses, setRollStatuses] = useState<Record<string, AttendanceStatusValue>>({});
  const [savingRoll, setSavingRoll] = useState(false);

  const load = () => {
    academicService.getAttendance().then(setRecords).catch(() => {});
    academicService.getAttendanceSummary().then(setSummary).catch(() => {});
  };

  useEffect(() => {
    load();
    if (user?.role !== "STUDENT") {
      const isTeacherRole = user?.role === "TEACHER";
      Promise.all([
        scheduleService.getSchedule(isTeacherRole ? { only_mine: true } : undefined),
        isTeacherRole ? universityService.getSubjects() : Promise.resolve(null),
      ])
        .then(([slots, mySubjects]) => {
          const allowedSubjIds = mySubjects && mySubjects.length > 0 ? new Set(mySubjects.map((s) => s.id)) : null;
          const scopedSlots = allowedSubjIds
            ? slots.filter((slot) => !slot.subject_id || allowedSubjIds.has(slot.subject_id))
            : slots;
          setSchedule(scopedSlots);
          if (scopedSlots.length > 0) {
            setRollLessonId((prev) => (scopedSlots.some((s) => s.id === prev) ? prev : scopedSlots[0].id));
          } else {
            setRollLessonId("");
          }
        })
        .catch(() => {});
    }
  }, [user]);

  const sortedRecords = useMemo(
    () => [...records].sort((a, b) => b.session_date.localeCompare(a.session_date)),
    [records]
  );

  const counts = useMemo(() => {
    if (summary) {
      return {
        rate: Math.round(summary.attendance_rate),
        present: summary.present,
        late: summary.late,
        absent: summary.absent,
        excused: summary.excused,
      };
    }
    const present = records.filter((r) => r.status === "PRESENT").length;
    const late = records.filter((r) => r.status === "LATE").length;
    const absent = records.filter((r) => r.status === "ABSENT").length;
    const excused = records.filter((r) => r.status === "EXCUSED").length;
    const denom = Math.max(1, records.length - excused);
    return {
      rate: records.length ? Math.round(((present + late) / denom) * 100) : 100,
      present,
      late,
      absent,
      excused,
    };
  }, [summary, records]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sortedRecords.filter((r) => {
      if (filter !== "ALL" && r.status.toUpperCase() !== filter) return false;
      if (q) {
        const meta = getStatusMeta(r.status);
        const hay = `${getSubjectSearchTokens(r.subject_name)} ${r.student_name} ${r.session_date} ${formatShortDate(r.session_date, lang)} ${meta.label} ${meta.code} ${r.note || ""}`.toLowerCase();
        return hay.includes(q);
      }
      return true;
    });
  }, [sortedRecords, filter, search, statusMeta, lang]);

  useEffect(() => {
    if (filtered.length === 0) {
      setSelectedId(null);
      return;
    }
    if (!filtered.some((r) => r.id === selectedId)) {
      setSelectedId(filtered[0].id);
    }
  }, [filtered, selectedId]);

  const selectedRecord = useMemo(
    () => filtered.find((r) => r.id === selectedId) || filtered[0] || null,
    [filtered, selectedId],
  );

  useEffect(() => {
    if (!selectedRecord) return;
    const st = selectedRecord.status.toUpperCase();
    if (st === "PRESENT" || st === "LATE" || st === "ABSENT" || st === "EXCUSED") {
      setEditStatus(st);
    }
    setEditNote(selectedRecord.note || "");
  }, [selectedRecord]);

  const rollLesson = useMemo(
    () => schedule.find((s) => s.id === rollLessonId) || schedule[0] || null,
    [schedule, rollLessonId],
  );

  useEffect(() => {
    if (user?.role === "STUDENT" || !rollLesson?.group_id) {
      setRollStudents([]);
      return;
    }
    let active = true;
    universityService
      .getGroupStudents(rollLesson.group_id)
      .then((list) => {
        if (!active) return;
        setRollStudents(list);
        const init: Record<string, AttendanceStatusValue> = {};
        list.forEach((st) => {
          init[st.id] = "PRESENT";
        });
        setRollStatuses(init);
      })
      .catch(() => active && setRollStudents([]));
    return () => {
      active = false;
    };
  }, [user, rollLesson?.group_id]);

  const isTeacher = user?.role === "TEACHER";
  const [activeQrLabel, setActiveQrLabel] = useState<string>("");

  const handleSaveRecordEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRecord || savingEdit) return;
    setSavingEdit(true);
    try {
      await academicService.updateAttendanceRecord(selectedRecord.id, {
        status: editStatus,
        note: editNote.trim() || undefined,
      });
      notify(`Явка обновлена: ${selectedRecord.student_name} → ${getStatusMeta(editStatus).label}`, "success");
      load();
    } catch (err: unknown) {
      notify(getErrorMessage(err, "Ошибка обновления явки"), "error");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleSaveRollCall = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rollLesson || rollStudents.length === 0 || savingRoll) return;
    setSavingRoll(true);
    try {
      await academicService.markGroupAttendance({
        schedule_template_id: rollLesson.id,
        session_date: rollDate,
        records: rollStudents.map((st) => ({
          student_id: st.id,
          status: rollStatuses[st.id] || "PRESENT",
        })),
      });
      notify(`Ведомость явки сохранена (${rollLesson.group_name}, ${rollDate})`, "success");
      load();
    } catch (err: unknown) {
      notify(getErrorMessage(err, "Ошибка сохранения ведомости"), "error");
    } finally {
      setSavingRoll(false);
    }
  };

  const generateQr = async (lesson: ScheduleItem) => {
    try {
      const res = await academicService.generateAttendanceQr(
        lesson.id,
        new Date().toISOString().slice(0, 10),
        10,
      );
      setQrResult(res);
      setActiveQrLabel(`${localizeSubject(lesson.subject_name, lang, lesson.subject_code)} · ${lesson.group_name}`);
      notify(`QR-код для ${lesson.group_name} сгенерирован на 10 мин`, "success");
    } catch (err: unknown) {
      notify(getErrorMessage(err, "Ошибка генерации QR"), "error");
    }
  };

  const copyQrToken = () => {
    if (!qrResult) return;
    navigator.clipboard?.writeText(qrResult.qr_token).catch(() => {});
    notify("QR-код скопирован в буфер обмена", "success");
  };

  const submitQr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!qrInput.trim() || submittingQr) return;
    setSubmittingQr(true);
    try {
      await academicService.checkInAttendanceQr(qrInput.trim());
      notify("Посещаемость отмечена по QR!", "success");
      setQrInput("");
      load();
    } catch (err: unknown) {
      notify(getErrorMessage(err, "Ошибка отметки по QR"), "error");
    } finally {
      setSubmittingQr(false);
    }
  };

  const filterTabs: Array<{ id: AttendanceFilter; label: string }> = [
    { id: "ALL", label: t("all") },
    { id: "ABSENT", label: `${t("filterAbsent")} (${counts.absent})` },
    { id: "EXCUSED", label: `${t("stExcused")} (${counts.excused})` },
    { id: "LATE", label: `${t("stLate")} (${counts.late})` },
    { id: "PRESENT", label: t("stPresent") },
  ];

  const isFiltered = search.trim().length > 0 || filter !== "ALL";

  return (
    <div className="space-y-5 pt-1">
      {/* Warm Notebook Masthead */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-end gap-4">
          <div className="font-display text-5xl font-extrabold leading-none tabular-nums tracking-tighter text-[var(--text)]">
            {counts.rate}
            <span className="text-2xl font-bold text-[var(--muted)]">%</span>
          </div>
          <div className="pb-0.5">
            <div className="font-display text-base font-extrabold leading-tight text-[var(--text)]">
              {isTeacher ? t("groupAttendanceControl") : t("attendance")}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs tabular-nums text-[var(--muted)]">
              <span>{t("stPresent")}: {counts.present}</span>
              <span>·</span>
              <span>{t("stLate")}: {counts.late}</span>
              <span>·</span>
              <span className="font-bold text-[var(--coral)]">{t("stAbsent")}: {counts.absent}</span>
              <span>·</span>
              <span className="font-bold text-[var(--blue)]">{t("stExcused")}: {counts.excused}</span>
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
            placeholder={isTeacher ? t("searchAttTeacher") : t("searchAttStudent")}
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
          {t("recordsCount")}: <b className="text-[var(--text)]">{filtered.length}</b>
        </span>
      </div>

      {/* Main 8+4 Split: Attendance Log (Left) + QR Check-in Margin Card (Right) */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        {/* Left 8 Cols: Attendance Notebook Log */}
        <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-6 lg:col-span-8">
          <div className="mb-4 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
              {t("attendanceLog")}
            </span>
            <span className="text-xs text-[var(--muted)]">
              {user?.role === "STUDENT" ? t("onlyYourMarks") : t("groupsLog")}
            </span>
          </div>

          {filtered.length === 0 ? (
            <div className="py-12 text-center">
              <div className="font-display text-base font-extrabold text-[var(--text)]">
                {t("noRecordsFound")}
              </div>
              <p className="mt-1 text-xs text-[var(--muted)]">
                {isFiltered ? t("noAttFiltered") : t("noAttYet")}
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
              {filtered.map((rec) => {
                const st = getStatusMeta(rec.status);
                const isSel = selectedId === rec.id;
                const isAbsent = rec.status === "ABSENT";
                return (
                  <button
                    key={rec.id}
                    type="button"
                    onClick={() => setSelectedId(rec.id)}
                    className="group flex w-full items-start gap-4 text-left transition"
                  >
                    <div
                      className={`w-14 shrink-0 pt-0.5 font-mono text-xs tabular-nums ${
                        isSel ? "text-[var(--text)]" : "text-[var(--muted)]"
                      }`}
                    >
                      <div className={isSel ? "font-extrabold" : "font-semibold"}>
                        {formatShortDate(rec.session_date, lang)}
                      </div>
                      <div className="font-extrabold" style={{ color: st.color }}>
                        {st.code}
                      </div>
                    </div>

                    <div
                      className="flex-1 border-l-2 pl-3.5 transition"
                      style={{
                        borderColor: isAbsent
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
                          }`}
                        >
                          {localizeSubject(rec.subject_name, lang)}
                        </span>
                        <span className="text-xs font-extrabold" style={{ color: st.color }}>
                          {st.label}
                        </span>
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--muted)]">
                        {user?.role !== "STUDENT" && (
                          <>
                            <span className="font-semibold text-[var(--text)]">{rec.student_name}</span>
                            <span>·</span>
                          </>
                        )}
                        <span>{t("methodWord")}: {rec.marked_via_qr ? "QR" : t("methodManual")}</span>
                        {rec.note && (
                          <>
                            <span>·</span>
                            <span>{rec.note}</span>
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

        {/* Right 4 Cols: Sticky QR Check-in / Generator Margin Card */}
        <div className="lg:sticky lg:top-5 lg:col-span-4">
          {user?.role === "STUDENT" ? (
            <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--card)]">
              <div className="bg-[var(--hero-bg)] px-5 py-4 text-[var(--hero-text)]">
                <div className="font-mono text-[11px] uppercase tracking-wider text-[var(--hero-muted)]">
                  {t("qrCheckinBtn")} · TTL 10 {t("minShort")}
                </div>
                <h2 className="mt-1 font-display text-base font-extrabold leading-snug text-[var(--hero-text)]">
                  {t("qrCheckinHeader")}
                </h2>
              </div>

              <div className="space-y-4 p-5 text-xs">
                <form onSubmit={submitQr} className="space-y-3">
                  <input
                    value={qrInput}
                    onChange={(e) => setQrInput(e.target.value)}
                    placeholder={t("qrPlaceholder")}
                    className="w-full border-b border-[var(--text)] bg-transparent pb-1.5 font-mono text-xs text-[var(--text)] outline-none placeholder:text-[var(--muted)]"
                  />
                  <button
                    type="submit"
                    disabled={submittingQr || !qrInput.trim()}
                    className="uni-btn-tea flex w-full items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-extrabold disabled:opacity-50"
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    {submittingQr ? "..." : t("checkInBtn")}
                  </button>
                </form>

                <div className="space-y-2 border-t border-dashed border-[var(--border-strong)] pt-3.5">
                  <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--muted)]">
                    {t("sessionAdmission")}
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[var(--muted)]">{t("yourAttendance")}</span>
                    <span
                      className="font-mono font-extrabold tabular-nums"
                      style={{ color: counts.rate >= 75 ? "var(--mint)" : "var(--coral)" }}
                    >
                      {counts.rate}% ({t("threshold75")})
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[var(--muted)]">{t("unexcusedAbsent")}</span>
                    <span className="font-mono font-extrabold tabular-nums text-[var(--coral)]">
                      {counts.absent}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[var(--muted)]">{t("excusedShortRow")}</span>
                    <span className="font-mono font-extrabold tabular-nums text-[var(--blue)]">
                      {counts.excused}
                    </span>
                  </div>
                  <p className="pt-1 leading-relaxed text-[var(--muted)]">
                    {t("excusedNote")}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--card)]">
              <div className="bg-[var(--hero-bg)] px-5 py-4 text-[var(--hero-text)]">
                <div className="font-mono text-[10px] uppercase tracking-widest text-[var(--hero-muted)]">
                  {t("teacherPanelTag")}
                </div>
                <h2 className="mt-1 font-display text-base font-extrabold leading-snug text-[var(--hero-text)]">
                  {teacherTab === "EDIT"
                    ? t("fixAttendanceTitle")
                    : teacherTab === "ROLL"
                    ? t("markGroupTitle")
                    : t("qrForLessonTitle")}
                </h2>
              </div>

              {/* Clean 3-tab Switch inside Teacher Margin */}
              <div className="grid grid-cols-3 border-b border-[var(--border)] bg-[var(--secondary)] p-1 text-[11px]">
                {(
                  [
                    { id: "EDIT", label: t("tabFix") },
                    { id: "ROLL", label: t("tabRoll") },
                    { id: "QR", label: t("tabQr") },
                  ] as const
                ).map((tab) => {
                  const act = teacherTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setTeacherTab(tab.id)}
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

              {teacherTab === "EDIT" && (
                <form onSubmit={handleSaveRecordEdit} className="space-y-4 p-5 text-xs">
                  {selectedRecord ? (
                    <>
                      <div className="space-y-1 border-b border-dashed border-[var(--border-strong)] pb-3">
                        <div className="font-bold text-[var(--text)]">{selectedRecord.student_name}</div>
                        <div className="text-[11px] text-[var(--muted)]">
                          {localizeSubject(selectedRecord.subject_name, lang)} · {formatShortDate(selectedRecord.session_date, lang)}
                        </div>
                      </div>

                      <div>
                        <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                          {t("newStatusLabel")}
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          {(["PRESENT", "LATE", "ABSENT", "EXCUSED"] as const).map((code) => {
                            const meta = statusMeta[code];
                            const act = editStatus === code;
                            return (
                              <button
                                key={code}
                                type="button"
                                onClick={() => setEditStatus(code)}
                                className={`rounded-lg border px-2.5 py-2 text-left text-xs font-bold transition ${
                                  act
                                    ? "border-[var(--text)] bg-[var(--rose-bg)] text-[var(--text)]"
                                    : "border-[var(--border)] bg-[var(--secondary)] text-[var(--muted)] hover:text-[var(--text)]"
                                }`}
                              >
                                <span className="mr-1.5 font-mono font-extrabold" style={{ color: meta.color }}>
                                  {meta.code}
                                </span>
                                {meta.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                          {t("noteOptional")}
                        </label>
                        <input
                          value={editNote}
                          onChange={(e) => setEditNote(e.target.value)}
                          placeholder={t("optionalCommentPlaceholder")}
                          className="uni-input w-full px-3 py-2 text-xs"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={savingEdit}
                        className="uni-btn-tea w-full rounded-xl py-2.5 text-xs font-extrabold disabled:opacity-50"
                      >
                        {savingEdit ? t("saving") : t("saveChangeBtn")}
                      </button>
                    </>
                  ) : (
                    <div className="py-4 text-[var(--muted)]">
                      {t("selectAttHint")}
                    </div>
                  )}
                </form>
              )}

              {teacherTab === "ROLL" && (
                <form onSubmit={handleSaveRollCall} className="space-y-3.5 p-5 text-xs">
                  <div className="space-y-2">
                    <SelectField
                      compact
                      value={rollLessonId}
                      onChange={setRollLessonId}
                      options={schedule.map((s) => ({
                        value: s.id,
                        label: `${s.group_name} · ${localizeSubject(s.subject_name, lang, s.subject_code)}`,
                        meta: s.start_time,
                      }))}
                    />
                    <DatePickerField compact value={rollDate} onChange={setRollDate} />
                  </div>

                  <div className="max-h-60 divide-y divide-dashed divide-[var(--border-strong)] overflow-y-auto pr-1">
                    {rollStudents.map((st) => {
                      const cur = rollStatuses[st.id] || "PRESENT";
                      return (
                        <div key={st.id} className="flex items-center justify-between gap-2 py-2">
                          <span className="truncate font-semibold text-[var(--text)]">{st.full_name}</span>
                          <div className="flex shrink-0 gap-1">
                            {(["PRESENT", "LATE", "ABSENT", "EXCUSED"] as const).map((code) => {
                              const meta = statusMeta[code];
                              const act = cur === code;
                              return (
                                <button
                                  key={code}
                                  type="button"
                                  title={meta.label}
                                  onClick={() => setRollStatuses((prev) => ({ ...prev, [st.id]: code }))}
                                  className={`h-7 w-7 rounded-md border font-mono text-[11px] font-extrabold transition ${
                                    act
                                      ? "border-[var(--text)] bg-[var(--rose-bg)]"
                                      : "border-[var(--border)] bg-[var(--secondary)] opacity-60 hover:opacity-100"
                                  }`}
                                  style={{ color: act ? meta.color : "var(--muted)" }}
                                >
                                  {meta.code}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                    {rollStudents.length === 0 && (
                      <div className="py-3 text-[var(--muted)]">{t("noStudentsForLesson")}</div>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={savingRoll || rollStudents.length === 0}
                    className="uni-btn-tea w-full rounded-xl py-2.5 text-xs font-extrabold disabled:opacity-50"
                  >
                    {savingRoll ? t("saving") : t("saveRollBtn")}
                  </button>
                </form>
              )}

              {teacherTab === "QR" && (
                <div className="space-y-3 p-5 text-xs">
                  <div className="text-[11px] text-[var(--muted)]">
                    {t("selectLessonQrHint")}
                  </div>
                  <div className="space-y-1.5">
                    {schedule.slice(0, 6).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => generateQr(s)}
                        className="flex w-full items-center justify-between gap-2 border-b border-dashed border-[var(--border-strong)] py-2 text-left transition hover:opacity-80 last:border-b-0"
                      >
                        <span className="truncate font-bold text-[var(--text)]">
                          {localizeSubject(s.subject_name, lang, s.subject_code)}
                        </span>
                        <span className="shrink-0 font-mono text-[var(--muted)]">{s.group_name}</span>
                      </button>
                    ))}
                    {schedule.length === 0 && (
                      <div className="py-2 text-[var(--muted)]">{t("noScheduleLessons")}</div>
                    )}
                  </div>

                  {qrResult && (
                    <div className="space-y-2 rounded-xl border border-[var(--rose-border)] bg-[var(--rose-bg)] p-3.5 text-xs text-[var(--text)]">
                      {activeQrLabel && (
                        <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                          {activeQrLabel}
                        </div>
                      )}
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-mono text-xs font-extrabold">{qrResult.qr_token}</span>
                        <button
                          type="button"
                          onClick={copyQrToken}
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[var(--card)] px-2 py-1 text-[10px] font-bold text-[var(--text)] transition hover:opacity-85"
                        >
                          <Copy className="h-3 w-3" /> {t("copyBtn")}
                        </button>
                      </div>
                      <div className="text-[11px] text-[var(--muted)]">
                        {t("validUntil")} {new Date(qrResult.expires_at).toLocaleTimeString(getDateLocale(lang))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
