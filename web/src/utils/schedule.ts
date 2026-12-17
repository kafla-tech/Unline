import { ScheduleItem } from "../types";

export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

export function getCurrentMinutes(date: Date = new Date()): number {
  return date.getHours() * 60 + date.getMinutes();
}

export function getTodayDayOfWeek(date: Date = new Date()): number {
  const dow = date.getDay();
  return dow === 0 ? 1 : dow;
}

export function countLessonsByDay(items: ScheduleItem[]): Record<number, number> {
  const map: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
  items.forEach((it) => {
    map[it.day_of_week] = (map[it.day_of_week] || 0) + 1;
  });
  return map;
}

export function filterAndSortScheduleByDay(items: ScheduleItem[], selectedDay: number): ScheduleItem[] {
  const filtered = selectedDay === 0 ? items : items.filter((i) => i.day_of_week === selectedDay);
  return [...filtered].sort(
    (a, b) => a.day_of_week - b.day_of_week || toMinutes(a.start_time) - toMinutes(b.start_time)
  );
}

export function findCurrentLesson(
  dayItems: ScheduleItem[],
  isViewingToday: boolean,
  nowMin: number
): ScheduleItem | null {
  if (!isViewingToday) return null;
  return dayItems.find((i) => nowMin >= toMinutes(i.start_time) && nowMin < toMinutes(i.end_time)) || null;
}

export function findNextLesson(
  dayItems: ScheduleItem[],
  isViewingToday: boolean,
  nowMin: number
): ScheduleItem | null {
  if (!isViewingToday) return null;
  return dayItems.find((i) => toMinutes(i.start_time) > nowMin) || null;
}

export function getBreakMinutes(prev: ScheduleItem | null, current: ScheduleItem): number {
  if (!prev || prev.day_of_week !== current.day_of_week) return 0;
  return toMinutes(current.start_time) - toMinutes(prev.end_time);
}
