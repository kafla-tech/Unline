import React, { useEffect, useMemo, useState } from "react";
import { Calendar, Plus, X } from "lucide-react";
import { useApp } from "../contexts/AppContext";
import { DatePickerField } from "../components/DatePickerField";
import { SelectField } from "../components/SelectField";
import { getDateLocale } from "../i18n/translations";
import { getSubjectSearchTokens, localizeSeedText, localizeSubject } from "../i18n/academic";
import { academicService, getErrorMessage, scheduleService, universityService } from "../services";
import type { GradeItem, Group, GroupStudent, ScheduleItem, Subject } from "../types";

type StudentGradeFilter = "ALL" | "EXCELLENT" | "PRACTICE" | "LAB" | "MIDTERM" | "EXAM";

export const GradesPage: React.FC = () => {
  const { user, notify, t, lang } = useApp();
  const formatGradeType = (raw: string): string => {
    const code = raw?.toUpperCase();
    if (code === "PRACTICE") return t("filterPractice");
    if (code === "LAB") return t("filterLab");
    if (code === "MIDTERM") return t("filterMidterm");
    if (code === "EXAM") return t("filterExam");
    return raw || t("scoreLabel");
  };
  const [grades, setGrades] = useState<GradeItem[]>([]);
  const [schedule, setSchedule] = useState<ScheduleItem[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [activeGroupId, setActiveGroupId] = useState<string>("");
  const [groupStudents, setGroupStudents] = useState<GroupStudent[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [activeSubjectId, setActiveSubjectId] = useState<string>("");

  // Student notebook states
  const [studentFilter, setStudentFilter] = useState<StudentGradeFilter>("ALL");
  const [studentSearch, setStudentSearch] = useState("");
  const [selectedGradeId, setSelectedGradeId] = useState<string | null>(null);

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

  const [editingCell, setEditingCell] = useState<{
    student: GroupStudent;
    date: string;
    existingGrade?: GradeItem;
  } | null>(null);
  const [scoreInput, setScoreInput] = useState<number>(95);
  const [typeInput, setTypeInput] = useState<string>("PRACTICE");
  const [commentInput, setCommentInput] = useState<string>("");
  const [saving, setSaving] = useState(false);

  const loadGrades = async (grpId?: string, subjId?: string) => {
    const data = await academicService.getGrades({ group_id: grpId, subject_id: subjId });
    setGrades(data);
    const existingDates = Array.from(new Set(data.map((g) => g.graded_at.slice(0, 10))));
    if (existingDates.length > 0) {
      setDates((prev) => Array.from(new Set([...prev, ...existingDates])).sort());
    }
  };

  useEffect(() => {
    if (!user) return;
    if (user.role === "STUDENT") {
      academicService.getGrades().then(setGrades).catch(() => {});
      scheduleService.getSchedule().then(setSchedule).catch(() => {});
      return;
    }
    universityService
      .getGroups()
      .then((gList) => {
        setGroups(gList);
        if (gList[0]) setActiveGroupId(gList[0].id);
      })
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    if (!activeGroupId || user?.role === "STUDENT") return;
    universityService.getGroupStudents(activeGroupId).then(setGroupStudents).catch(() => setGroupStudents([]));
    universityService
      .getSubjects(activeGroupId)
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

  const cellMap = useMemo(() => {
    const m: Record<string, GradeItem> = {};
    grades.forEach((g) => {
      const key = `${g.student_id}|${g.graded_at.slice(0, 10)}`;
      if (!m[key]) m[key] = g;
    });
    return m;
  }, [grades]);

  // Student filtered grades & subject metadata lookup
  const subjectMetaMap = useMemo(() => {
    const map: Record<string, { code: string; teacher: string }> = {};
    schedule.forEach((s) => {
      if (!map[s.subject_name]) {
        map[s.subject_name] = { code: s.subject_code, teacher: s.teacher_name };
      }
    });
    return map;
  }, [schedule]);

  const sortedStudentGrades = useMemo(
    () => [...grades].sort((a, b) => new Date(b.graded_at).getTime() - new Date(a.graded_at).getTime()),
    [grades]
  );

  const filteredStudentGrades = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    return sortedStudentGrades.filter((g) => {
      if (studentFilter === "EXCELLENT" && g.percentage < 90) return false;
      if (studentFilter !== "ALL" && studentFilter !== "EXCELLENT" && g.grade_type.toUpperCase() !== studentFilter) {
        return false;
      }
      if (q) {
        const meta = subjectMetaMap[g.subject_name];
        const haystack = `${getSubjectSearchTokens(g.subject_name, meta?.code)} ${g.comment || ""} ${localizeSeedText(g.comment, lang)} ${formatGradeType(g.grade_type)} ${g.letter_grade}`.toLowerCase();
        return haystack.includes(q);
      }
      return true;
    });
  }, [sortedStudentGrades, studentFilter, studentSearch, subjectMetaMap, lang]);

  useEffect(() => {
    if (user?.role !== "STUDENT") return;
    if (filteredStudentGrades.length === 0) {
      setSelectedGradeId(null);
      return;
    }
    if (!filteredStudentGrades.some((g) => g.id === selectedGradeId)) {
      setSelectedGradeId(filteredStudentGrades[0].id);
    }
  }, [user, filteredStudentGrades, selectedGradeId]);

  const selectedGrade = useMemo(
    () => filteredStudentGrades.find((g) => g.id === selectedGradeId) || filteredStudentGrades[0] || null,
    [filteredStudentGrades, selectedGradeId]
  );

  const openCellEditor = (student: GroupStudent, dateStr: string) => {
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
        await academicService.updateGrade(editingCell.existingGrade.id, {
          score: scoreInput,
          comment: commentInput,
        });
        notify(`Оценка обновлена: ${editingCell.student.full_name} → ${scoreInput}`, "success");
      } else {
        await academicService.createGrade({
          student_id: editingCell.student.id,
          subject_id: activeSubjectId,
          score: scoreInput,
          max_score: 100,
          grade_type: typeInput,
          comment: commentInput,
          graded_at: `${editingCell.date}T12:00:00Z`,
        });
        notify(`Оценка выставлена: ${editingCell.student.full_name} (${editingCell.date}) → ${scoreInput}`, "success");
      }
      setEditingCell(null);
      await loadGrades(activeGroupId, activeSubjectId);
    } catch (err: unknown) {
      notify(getErrorMessage(err, "Ошибка сохранения оценки"), "error");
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
    const d = new Date(iso.includes("T") ? iso : `${iso}T00:00:00`);
    return d.toLocaleDateString(getDateLocale(lang), { day: "2-digit", month: "short" });
  };

  /* ---------- STUDENT WARM NOTEBOOK VIEW (VARIANT 1: GRADEBOOK + MARGIN) ---------- */
  if (user?.role === "STUDENT") {
    const avg = grades.length
      ? (grades.reduce((acc, g) => acc + g.percentage, 0) / grades.length).toFixed(1)
      : "0.0";
    const excellentCount = grades.filter((g) => g.percentage >= 90).length;
    const isFiltered = studentSearch.trim().length > 0 || studentFilter !== "ALL";

    const filterTabs: Array<{ id: StudentGradeFilter; label: string }> = [
      { id: "ALL", label: t("all") },
      { id: "EXCELLENT", label: t("filterExcellent") },
      { id: "PRACTICE", label: t("filterPractice") },
      { id: "LAB", label: t("filterLab") },
      { id: "MIDTERM", label: t("filterMidterm") },
      { id: "EXAM", label: t("filterExam") },
    ];

    const sameSubjectGrades = selectedGrade
      ? sortedStudentGrades.filter((g) => g.subject_name === selectedGrade.subject_name)
      : [];
    const selectedMeta = selectedGrade ? subjectMetaMap[selectedGrade.subject_name] : undefined;

    return (
      <div className="space-y-5 pt-1">
        {/* Warm Notebook Masthead */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex items-end gap-4">
            <div className="font-display text-5xl font-extrabold leading-none tabular-nums tracking-tighter text-[var(--text)]">
              {avg}
              <span className="text-2xl font-bold text-[var(--muted)]">%</span>
            </div>
            <div className="pb-0.5">
              <div className="font-display text-base font-extrabold leading-tight text-[var(--text)]">
                {t("gradebookTitle")}
              </div>
              <div className="mt-0.5 text-xs tabular-nums text-[var(--muted)]">
                {[
                  `${t("totalGrades")}: ${grades.length}`,
                  `${t("excellentShort")} (A / A-): ${excellentCount}`,
                  user.group_name || null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </div>
            </div>
          </div>

          {/* Clean Wrapped Filter Tabs — Zero Scrollbars, Always Highlighted */}
          <div className="flex flex-wrap items-center gap-1 border-b border-[var(--border)]">
            {filterTabs.map((tab) => {
              const active = studentFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setStudentFilter(tab.id)}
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
              value={studentSearch}
              onChange={(e) => setStudentSearch(e.target.value)}
              placeholder={t("searchGradesPlaceholder")}
              className="min-w-0 flex-1 bg-transparent text-xs text-[var(--text)] outline-none placeholder:text-[var(--muted)]"
            />
            {studentSearch.trim() && (
              <button
                onClick={() => setStudentSearch("")}
                className="text-xs font-semibold text-[var(--muted)] transition hover:text-[var(--text)]"
              >
                {t("reset")}
              </button>
            )}
          </div>
          <span className="text-xs tabular-nums text-[var(--muted)]">
            {t("shownOf")}: <b className="text-[var(--text)]">{filteredStudentGrades.length}</b> {t("ofWord")} {grades.length}
          </span>
        </div>

        {/* Main 8+4 Split: Grades Sheet (Left) + Margin Card (Right) */}
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
          {/* Left 8 Cols: Grade List */}
          <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-6 lg:col-span-8">
            <div className="mb-4 flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
                {t("gradesSheet")}
              </span>
              <span className="text-xs text-[var(--muted)]">{t("semesterFall")}</span>
            </div>

            {filteredStudentGrades.length === 0 ? (
              <div className="py-12 text-center">
                <div className="font-display text-base font-extrabold text-[var(--text)]">
                  {t("noGradesFound")}
                </div>
                <p className="mt-1 text-xs text-[var(--muted)]">
                  {isFiltered ? t("noGradesFiltered") : t("noGradesYet")}
                </p>
                {isFiltered && (
                  <button
                    onClick={() => {
                      setStudentSearch("");
                      setStudentFilter("ALL");
                    }}
                    className="mt-4 border-b border-[var(--text)] pb-0.5 text-xs font-bold text-[var(--text)]"
                  >
                    {t("resetFilters")}
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {filteredStudentGrades.map((g) => {
                  const isSel = selectedGrade?.id === g.id;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setSelectedGradeId(g.id)}
                      className="group flex w-full items-start gap-4 text-left transition"
                    >
                      <div
                        className={`w-14 shrink-0 pt-0.5 font-mono text-xs tabular-nums ${
                          isSel ? "text-[var(--text)]" : "text-[var(--muted)]"
                        }`}
                      >
                        <div className={isSel ? "font-extrabold" : "font-semibold"}>
                          {formatShortDate(g.graded_at)}
                        </div>
                        <div className="opacity-75">{g.letter_grade}</div>
                      </div>

                      <div
                        className={`flex-1 border-l-2 pl-3.5 transition ${
                          isSel
                            ? "border-[var(--text)]"
                            : "border-[var(--border)] group-hover:border-[var(--border-strong)]"
                        }`}
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <span
                            className={`text-sm font-bold leading-snug text-[var(--text)] ${
                              isSel ? "-mx-1.5 rounded bg-[var(--rose-bg)] px-1.5 py-0.5" : ""
                            }`}
                          >
                            {localizeSubject(g.subject_name, lang, subjectMetaMap[g.subject_name]?.code)}
                          </span>
                          <span className="font-mono text-sm font-extrabold tabular-nums text-[var(--text)]">
                            {Math.round(g.score)}{" "}
                            <span className="text-xs font-normal text-[var(--muted)]">/ {g.max_score}</span>
                          </span>
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--muted)]">
                          <span>{formatGradeType(g.grade_type)}</span>
                          {g.comment && (
                            <>
                              <span>·</span>
                              <span className="truncate">{localizeSeedText(g.comment, lang)}</span>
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

          {/* Right 4 Cols: Selected Grade Margin Card */}
          <div className="lg:sticky lg:top-5 lg:col-span-4">
            {selectedGrade ? (
              <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--card)]">
                <div className="flex items-start justify-between gap-3 bg-[var(--hero-bg)] px-5 py-4 text-[var(--hero-text)]">
                  <div className="min-w-0">
                    <div className="font-mono text-[11px] uppercase tracking-wider text-[var(--hero-muted)]">
                      {[selectedMeta?.code || null, formatShortDate(selectedGrade.graded_at)]
                        .filter(Boolean)
                        .join(" · ")}
                    </div>
                    <h2 className="mt-1 font-display text-base font-extrabold leading-snug text-[var(--hero-text)]">
                      {localizeSubject(selectedGrade.subject_name, lang, selectedMeta?.code)}
                    </h2>
                  </div>
                  <div
                    className="shrink-0 rounded-lg px-2.5 py-1.5 font-mono text-2xl font-extrabold leading-none"
                    style={{ backgroundColor: "var(--hero-badge-bg)" }}
                  >
                    {selectedGrade.letter_grade}
                  </div>
                </div>

                <div className="space-y-3 p-5 text-xs">
                  <div className="flex justify-between gap-3 border-b border-[var(--border)] pb-2">
                    <span className="text-[var(--muted)]">{t("scoreLabel")}</span>
                    <span className="font-mono font-extrabold tabular-nums text-[var(--text)]">
                      {selectedGrade.score} / {selectedGrade.max_score} ({Math.round(selectedGrade.percentage)}%)
                    </span>
                  </div>

                  <div className="flex justify-between gap-3 border-b border-[var(--border)] pb-2">
                    <span className="text-[var(--muted)]">{t("workType")}</span>
                    <span className="font-bold text-[var(--text)]">{formatGradeType(selectedGrade.grade_type)}</span>
                  </div>

                  {selectedMeta?.teacher && (
                    <div className="flex justify-between gap-3 border-b border-[var(--border)] pb-2">
                      <span className="text-[var(--muted)]">{t("colTeacher")}</span>
                      <span className="text-right font-bold text-[var(--text)]">{selectedMeta.teacher}</span>
                    </div>
                  )}

                  <div className="pt-1">
                    <div className="mb-1 text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--muted)]">
                      {t("teacherCommentTitle")}
                    </div>
                    <p className="leading-relaxed text-[var(--text)]">
                      {selectedGrade.comment ? localizeSeedText(selectedGrade.comment, lang) : t("noCommentLeft")}
                    </p>
                  </div>

                  {sameSubjectGrades.length > 0 && (
                    <div className="space-y-1.5 border-t border-dashed border-[var(--border-strong)] pt-3">
                      <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--muted)]">
                        {t("allSubjectGrades")} ({sameSubjectGrades.length})
                      </div>
                      {sameSubjectGrades.slice(0, 5).map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-2 border-b border-dashed border-[var(--border)] py-1 font-mono text-xs last:border-b-0"
                        >
                          <span className="text-[var(--muted)]">
                            {formatShortDate(item.graded_at)} · {formatGradeType(item.grade_type)}
                          </span>
                          <span className="font-bold tabular-nums text-[var(--text)]">
                            {Math.round(item.percentage)}% ({item.letter_grade})
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-[var(--border)] bg-[var(--card)] p-6 text-xs text-[var(--muted)]">
                {t("selectGradeHint")}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  /* ---------- TEACHER / ADMIN WARM NOTEBOOK JOURNAL MATRIX (8+4) ---------- */
  const activeGroupObj = groups.find((g) => g.id === activeGroupId);
  const activeSubjectObj = subjects.find((s) => s.id === activeSubjectId);
  const groupAvg = grades.length
    ? Math.round(grades.reduce((acc, g) => acc + g.score, 0) / grades.length)
    : 0;

  return (
    <div className="space-y-5 pt-1">
      {/* Warm Notebook Masthead + Wrapped Group Tabs */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-end gap-4">
          <div className="font-display text-5xl font-extrabold leading-none tabular-nums tracking-tighter text-[var(--text)]">
            {groupAvg}
            <span className="text-2xl font-bold text-[var(--muted)]">%</span>
          </div>
          <div className="pb-0.5">
            <div className="font-display text-base font-extrabold leading-tight text-[var(--text)]">
              {t("gradeJournal")}
            </div>
            <div className="mt-0.5 text-xs text-[var(--muted)]">
              {[
                activeGroupObj ? `${t("groupLabel")} ${activeGroupObj.name}` : null,
                activeSubjectObj ? localizeSubject(activeSubjectObj.name, lang, activeSubjectObj.code) : null,
                `${t("studentsWord")}: ${groupStudents.length}`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </div>
          </div>
        </div>

        {/* Wrapped Dusty Rose Group Tabs */}
        <div className="flex flex-wrap items-center gap-1 border-b border-[var(--border)]">
          {groups.map((g) => {
            const active = g.id === activeGroupId;
            return (
              <button
                key={g.id}
                onClick={() => {
                  setActiveGroupId(g.id);
                  setEditingCell(null);
                }}
                className={`border-b-2 px-3 py-2 text-xs transition ${
                  active
                    ? "rounded-t-lg border-[var(--text)] bg-[var(--rose-bg)] font-extrabold text-[var(--text)]"
                    : "border-transparent font-medium text-[var(--muted)] hover:text-[var(--text)]"
                }`}
              >
                {g.name}
                <span className="ml-1.5 font-mono text-[10px] opacity-70">{g.students_count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Quiet Underlined Toolbar: Subject Selector + Add Date Column */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-semibold text-[var(--muted)]">{t("colSubject")}:</span>
            <SelectField
              compact
              value={activeSubjectId}
              onChange={(next) => {
                setActiveSubjectId(next);
                setEditingCell(null);
              }}
              className="min-w-[215px]"
              options={subjects.map((s) => ({
                value: s.id,
                label: localizeSubject(s.name, lang, s.code),
                meta: s.code,
              }))}
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <DatePickerField
            compact
            align="right"
            value={newDateInput}
            onChange={setNewDateInput}
            className="w-[152px]"
          />
          <button
            onClick={addDateColumn}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 py-1.5 text-xs font-bold text-[var(--text)] transition hover:border-[var(--border-strong)]"
          >
            <Plus className="h-3.5 w-3.5" /> {t("addDateBtn")}
          </button>
        </div>
      </div>

      {/* Main 8+4 Split: Matrix Journal Sheet (Left) + Sticky Margin Grading Form (Right) */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        {/* Left 8 Cols: Flat Paper Journal Table */}
        <div className="overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--card)] lg:col-span-8">
          <table className="uni-table">
            <thead>
              <tr>
                <th className="sticky left-0 z-10 bg-[var(--secondary)]">{t("studentCol")} ({groupStudents.length})</th>
                {dates.map((d) => (
                  <th key={d} className="text-center">
                    <div className="inline-flex items-center gap-1 font-mono">
                      <Calendar className="h-3 w-3 text-[var(--muted)]" />
                      {formatShortDate(d)}
                    </div>
                  </th>
                ))}
                <th className="text-right">{t("averageCol")}</th>
              </tr>
            </thead>
            <tbody>
              {groupStudents.map((st) => {
                const stGrades = grades.filter((g) => g.student_id === st.id);
                const avg = stGrades.length
                  ? Math.round(stGrades.reduce((a, b) => a + b.score, 0) / stGrades.length)
                  : null;
                const isSelectedStudent = editingCell?.student.id === st.id;
                return (
                  <tr key={st.id} className={isSelectedStudent ? "bg-[var(--rose-bg)]/40" : ""}>
                    <td
                      className="sticky left-0 z-10 cursor-pointer bg-[var(--card)] font-bold transition hover:opacity-80"
                      onClick={() => openCellEditor(st, dates[dates.length - 1])}
                    >
                      <div className={isSelectedStudent ? "-mx-1.5 inline-block rounded bg-[var(--rose-bg)] px-1.5 py-0.5" : ""}>
                        {st.full_name}
                      </div>
                      <div className="font-mono text-[10px] font-normal text-[var(--muted)]">
                        {st.student_card_number}
                      </div>
                    </td>
                    {dates.map((d) => {
                      const g = cellMap[`${st.id}|${d}`];
                      const isCellSelected = editingCell?.student.id === st.id && editingCell?.date === d;
                      return (
                        <td key={d} className="text-center">
                          <button
                            onClick={() => openCellEditor(st, d)}
                            title={
                              g
                                ? `${g.score}/${g.max_score} (${g.letter_grade}) — кликните для редактирования`
                                : "Кликните, чтобы поставить оценку"
                            }
                            className={`min-w-[48px] rounded-lg border px-2 py-1 font-mono text-xs font-extrabold transition ${
                              isCellSelected
                                ? "border-[var(--text)] bg-[var(--rose-bg)] text-[var(--text)]"
                                : g
                                ? g.score >= 90
                                  ? "border-[var(--mint-border)] bg-[var(--mint-bg)] text-[var(--mint)]"
                                  : g.score >= 75
                                  ? "border-[var(--border)] bg-[var(--secondary)] text-[var(--text)]"
                                  : "border-[var(--coral)]/40 bg-[var(--coral-bg)] text-[var(--coral)]"
                                : "border-dashed border-[var(--border)] bg-transparent text-[var(--muted)] hover:border-[var(--border-strong)] hover:text-[var(--text)]"
                            }`}
                          >
                            {g ? `${Math.round(g.score)}` : "+"}
                          </button>
                        </td>
                      );
                    })}
                    <td className="text-right font-mono font-extrabold text-[var(--text)]">
                      {avg !== null ? `${avg}%` : "—"}
                    </td>
                  </tr>
                );
              })}
              {groupStudents.length === 0 && (
                <tr>
                  <td colSpan={dates.length + 2} className="py-10 text-center text-xs text-[var(--muted)]">
                    {t("noStudentsInGroup")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Right 4 Cols: Sticky Margin Grading Editor */}
        <div className="lg:sticky lg:top-5 lg:col-span-4">
          {editingCell ? (
            <form
              onSubmit={handleSaveGrade}
              className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--card)]"
            >
              <div className="flex items-start justify-between gap-2 bg-[var(--hero-bg)] px-5 py-4 text-[var(--hero-text)]">
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-widest text-[var(--hero-muted)]">
                    {editingCell.existingGrade ? t("editingGrade") : t("newGrade")} · {formatShortDate(editingCell.date)}
                  </div>
                  <h3 className="mt-1 font-display text-base font-extrabold leading-snug text-[var(--hero-text)]">
                    {editingCell.student.full_name}
                  </h3>
                  <div className="mt-0.5 font-mono text-xs text-[var(--hero-muted)]">
                    {editingCell.student.student_card_number}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingCell(null)}
                  className="rounded-lg p-1 text-[var(--hero-muted)] transition hover:bg-white/10 hover:text-[var(--hero-text)]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-4 p-5 text-xs">
                <div>
                  <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                    {t("quickScore")}
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[100, 95, 90, 85, 80, 75, 70, 60].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setScoreInput(val)}
                        className={`rounded-lg border py-1.5 font-mono text-xs font-extrabold transition ${
                          scoreInput === val
                            ? "border-[var(--text)] bg-[var(--rose-bg)] text-[var(--text)]"
                            : "border-[var(--border)] bg-[var(--secondary)] text-[var(--muted)] hover:text-[var(--text)]"
                        }`}
                      >
                        {val}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                      {t("exactScore")}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={scoreInput}
                      onChange={(e) => setScoreInput(Number(e.target.value))}
                      className="uni-input w-full px-3 py-2 font-mono text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                      {t("workType")}
                    </label>
                    <SelectField
                      value={typeInput}
                      onChange={setTypeInput}
                      staticWhenSingle={false}
                      options={[
                        { value: "PRACTICE", label: t("filterPractice") },
                        { value: "LAB", label: t("filterLab") },
                        { value: "MIDTERM", label: t("filterMidterm") },
                        { value: "EXAM", label: t("filterExam") },
                      ]}
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[var(--muted)]">
                    {t("studentComment")}
                  </label>
                  <input
                    value={commentInput}
                    onChange={(e) => setCommentInput(e.target.value)}
                    placeholder={t("commentPlaceholder")}
                    className="uni-input w-full px-3 py-2 text-xs"
                  />
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="uni-btn-tea w-full rounded-xl py-2.5 text-xs font-extrabold disabled:opacity-50"
                >
                  {saving ? t("saving") : t("saveGrade")}
                </button>
              </div>
            </form>
          ) : (
            <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--card)]">
              <div className="bg-[var(--hero-bg)] px-5 py-4 text-[var(--hero-text)]">
                <div className="font-mono text-[10px] uppercase tracking-widest text-[var(--hero-muted)]">
                  {t("electronicJournal")}
                </div>
                <div className="mt-1 font-display text-base font-extrabold text-[var(--hero-text)]">
                  {activeGroupObj ? `${t("groupLabel")} ${activeGroupObj.name}` : t("selectCellPrompt")}
                </div>
                <div className="mt-0.5 text-xs text-[var(--hero-muted)]">
                  {activeSubjectObj ? localizeSubject(activeSubjectObj.name, lang, activeSubjectObj.code) : t("academicDiscipline")}
                </div>
              </div>
              <div className="space-y-3 p-5 text-xs">
                <div className="divide-y divide-dashed divide-[var(--border-strong)]">
                  <div className="flex justify-between py-2 first:pt-0">
                    <span className="text-[var(--muted)]">{t("studentsWord")}</span>
                    <span className="font-mono font-bold text-[var(--text)]">{groupStudents.length}</span>
                  </div>
                  <div className="flex justify-between py-2">
                    <span className="text-[var(--muted)]">{t("gradesIssued")}</span>
                    <span className="font-mono font-bold text-[var(--text)]">{grades.length}</span>
                  </div>
                  <div className="flex justify-between py-2">
                    <span className="text-[var(--muted)]">{t("avgScoreLabel")}</span>
                    <span className="font-mono font-bold text-[var(--text)]">{groupAvg}%</span>
                  </div>
                </div>
                <p className="border-t border-[var(--border)] pt-3 leading-relaxed text-[var(--muted)]">
                  {t("journalHint")}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
