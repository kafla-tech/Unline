import React, { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useApp } from "../../contexts/AppContext";
import { localizeSubject } from "../../i18n/academic";
import { getErrorMessage, scheduleService } from "../../services";
import type { Classroom, Group, ScheduleCreatePayload, Semester, Subject, TeacherListItem } from "../../types";

interface AddScheduleModalProps {
  groups: Group[];
  subjects: Subject[];
  teachers: TeacherListItem[];
  classrooms: Classroom[];
  semesters: Semester[];
  onClose: () => void;
  onCreated: () => void;
}

export const AddScheduleModal: React.FC<AddScheduleModalProps> = ({
  groups,
  subjects,
  teachers,
  classrooms,
  semesters,
  onClose,
  onCreated,
}) => {
  const { notify, lang } = useApp();
  const [form, setForm] = useState<ScheduleCreatePayload>({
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

  useEffect(() => {
    setForm((prev) => ({
      ...prev,
      semester_id: prev.semester_id || semesters[0]?.id || "",
      subject_id: prev.subject_id || subjects[0]?.id || "",
      group_id: prev.group_id || groups[0]?.id || "",
      teacher_id: prev.teacher_id || teachers[0]?.id || "",
      classroom_id: prev.classroom_id || classrooms[0]?.id || "",
    }));
  }, [semesters, subjects, groups, teachers, classrooms]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await scheduleService.createEntry({
        ...form,
        start_time: form.start_time.length === 5 ? `${form.start_time}:00` : form.start_time,
        end_time: form.end_time.length === 5 ? `${form.end_time}:00` : form.end_time,
      });
      notify("Занятие добавлено в расписание", "success");
      onCreated();
    } catch (err: unknown) {
      notify(getErrorMessage(err, "Ошибка добавления занятия"), "error");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
      <form onSubmit={submit} className="uni-card w-full max-w-lg space-y-3 p-6">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-extrabold">Новое занятие (с проверкой конфликтов)</h3>
          <button type="button" onClick={onClose} className="uni-secondary flex h-8 w-8 items-center justify-center rounded-lg text-[var(--muted)]">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3 text-xs">
          {subjects.length === 1 ? (
            <div className="flex items-center rounded-xl border border-[var(--border)] bg-[var(--secondary)] px-3 py-2.5 font-bold text-[var(--text)]">
              {localizeSubject(subjects[0].name, lang, subjects[0].code)}
            </div>
          ) : (
            <select value={form.subject_id} onChange={(e) => setForm({ ...form, subject_id: e.target.value })} className="uni-input p-2.5">
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {localizeSubject(s.name, lang, s.code)}
                </option>
              ))}
            </select>
          )}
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
        <button type="submit" className="uni-btn-tea w-full rounded-xl py-2.5 text-xs font-extrabold">
          Сохранить занятие
        </button>
      </form>
    </div>
  );
};
