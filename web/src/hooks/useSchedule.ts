import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useApp } from "../contexts/AppContext";
import { getSubjectSearchTokens, localizeBuilding, localizeLessonType } from "../i18n/academic";
import { getErrorMessage, scheduleService, universityService } from "../services";
import type {
  Classroom,
  Group,
  ScheduleItem,
  ScheduleViewMode,
  Semester,
  Subject,
  TeacherListItem,
} from "../types";
import {
  countLessonsByDay,
  filterAndSortScheduleByDay,
  findCurrentLesson,
  findNextLesson,
  getCurrentMinutes,
  getTodayDayOfWeek,
} from "../utils/schedule";
import { useDebouncedValue } from "./useDebouncedValue";

export function useSchedule() {
  const { user, notify } = useApp();
  const [allItems, setAllItems] = useState<ScheduleItem[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [mode, setMode] = useState<ScheduleViewMode>("LINE");
  const todayDow = getTodayDayOfWeek();
  const [selectedDay, setSelectedDay] = useState<number>(todayDow);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 250);
  const [selectedGroup, setSelectedGroup] = useState<string>("");
  const [teacherScope, setTeacherScope] = useState<"MINE" | "GROUP">("MINE");

  const [groups, setGroups] = useState<Group[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [teachers, setTeachers] = useState<TeacherListItem[]>([]);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [semesters, setSemesters] = useState<Semester[]>([]);

  const [nowMin, setNowMin] = useState(() => getCurrentMinutes());
  const requestIdRef = useRef(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMin(getCurrentMinutes());
    }, 30000);
    return () => window.clearInterval(timer);
  }, []);

  const loadSchedule = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setLoading(true);
    try {
      const onlyMine = user?.role === "TEACHER" && teacherScope === "MINE";
      const data = await scheduleService.getSchedule({
        group_id: selectedGroup || undefined,
        only_mine: onlyMine || undefined,
      });
      if (reqId === requestIdRef.current) {
        setAllItems(data);
      }
    } catch (e: unknown) {
      if (reqId === requestIdRef.current) {
        notify(getErrorMessage(e, "Ошибка загрузки расписания"), "error");
      }
    } finally {
      if (reqId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [user?.role, teacherScope, selectedGroup, notify]);

  useEffect(() => {
    let active = true;
    if (user?.role === "ADMIN" || user?.role === "TEACHER") {
      universityService.getGroups().then((d) => active && setGroups(d)).catch(() => {});
      universityService.getSubjects().then((d) => active && setSubjects(d)).catch(() => {});
      universityService.getTeachers().then((d) => active && setTeachers(d)).catch(() => {});
      universityService.getClassrooms().then((d) => active && setClassrooms(d)).catch(() => {});
      universityService.getSemesters().then((d) => active && setSemesters(d)).catch(() => {});
    } else {
      setGroups([]);
      setSelectedGroup("");
    }
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    loadSchedule();
  }, [loadSchedule]);

  const items = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    if (!q) return allItems;
    return allItems.filter((item) => {
      const hay = [
        getSubjectSearchTokens(item.subject_name, item.subject_code),
        item.teacher_name,
        item.group_name,
        item.room_number,
        item.building,
        localizeBuilding(item.building, "kk"),
        localizeBuilding(item.building, "en"),
        item.lesson_type,
        localizeLessonType(item.lesson_type, "ru"),
        localizeLessonType(item.lesson_type, "kk"),
        localizeLessonType(item.lesson_type, "en"),
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [allItems, debouncedSearch]);

  const dayCounts = useMemo(() => countLessonsByDay(items), [items]);
  const dayItems = useMemo(() => filterAndSortScheduleByDay(items, selectedDay), [items, selectedDay]);

  const isViewingToday = selectedDay === todayDow;
  const currentLesson = useMemo(
    () => findCurrentLesson(dayItems, isViewingToday, nowMin),
    [dayItems, isViewingToday, nowMin]
  );
  const nextLesson = useMemo(
    () => findNextLesson(dayItems, isViewingToday, nowMin),
    [dayItems, isViewingToday, nowMin]
  );

  const exportSchedule = useCallback(
    async (fmt: "ics" | "pdf") => {
      try {
        await scheduleService.exportSchedule(fmt, selectedGroup || undefined);
      } catch (e: unknown) {
        notify(getErrorMessage(e, "Ошибка экспорта расписания"), "error");
      }
    },
    [selectedGroup, notify]
  );

  return {
    items,
    loading,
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
    dayCounts,
    dayItems,
    isViewingToday,
    currentLesson,
    nextLesson,
    reloadSchedule: loadSchedule,
    exportSchedule,
  };
}
