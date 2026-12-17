export type LessonType = "LECTURE" | "PRACTICE" | "LAB" | "SEMINAR" | "EXAM" | "CONSULTATION";

export type WeekParity = "ALL" | "A" | "B";

export type ScheduleViewMode = "LINE" | "TABLE";

export interface ScheduleExceptionItem {
  id: string;
  original_date: string;
  exception_type: string;
  new_date?: string | null;
  new_start_time?: string | null;
  new_end_time?: string | null;
  reason: string;
  created_at: string;
}

export interface ScheduleItem {
  id: string;
  semester_id?: string;
  subject_id?: string;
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
  effective_from?: string;
  effective_to?: string;
  description?: string | null;
  status: string;
  is_my_lesson?: boolean;
  exceptions: ScheduleExceptionItem[];
}

export interface FreeClassroom {
  id: string;
  building: string;
  room_number: string;
  floor: number;
  capacity: number;
  classroom_type: string;
  has_projector: boolean;
  has_computers: boolean;
  status: string;
}

export interface ScheduleQueryParams {
  group_id?: string;
  teacher_id?: string;
  classroom_id?: string;
  subject_id?: string;
  day_of_week?: number;
  target_date?: string;
  lesson_type?: LessonType;
  search?: string;
  only_mine?: boolean;
  all_rooms?: boolean;
}

export interface RoomBookingPayload {
  classroom_id: string;
  group_id: string;
  subject_id: string;
  booking_date: string;
  start_time: string;
  end_time: string;
  lesson_type: string;
  note?: string;
}

export interface RoomBookingResponse {
  booking: ScheduleItem;
  notified_students: number;
  moved_existing: boolean;
}

export interface ScheduleCreatePayload {
  semester_id: string;
  subject_id: string;
  group_id: string;
  teacher_id: string;
  classroom_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  lesson_type: string;
  week_parity: string;
  effective_from: string;
  effective_to: string;
  description: string;
}
