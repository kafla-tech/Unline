export interface GradeItem {
  id: string;
  student_id: string;
  student_name?: string;
  subject_id: string;
  subject_name: string;
  subject_color?: string;
  score: number;
  max_score: number;
  percentage: number;
  letter_grade: string;
  grade_type: string;
  comment?: string | null;
  graded_at: string;
}

export interface CreateGradePayload {
  student_id: string;
  subject_id: string;
  score: number;
  max_score: number;
  grade_type: string;
  comment: string;
  graded_at: string;
}

export interface UpdateGradePayload {
  score: number;
  comment: string;
}

export interface AttendanceRecordItem {
  id: string;
  session_date: string;
  student_name: string;
  subject_name: string;
  status: "PRESENT" | "ABSENT" | "LATE" | "EXCUSED" | string;
  marked_via_qr: boolean;
  note?: string | null;
}

export interface AttendanceSummary {
  attendance_rate: number;
  present: number;
  late: number;
  absent: number;
  excused: number;
}

export interface QrGenerateResult {
  qr_token: string;
  expires_at: string;
}

export interface AssignmentItem {
  id: string;
  title: string;
  description: string;
  subject_name: string;
  subject_color?: string;
  group_name: string;
  status: "NEW" | "IN_PROGRESS" | "SUBMITTED" | "CHECKED" | "OVERDUE" | string;
  due_at: string;
  max_score: number;
}

export interface AnnouncementItem {
  id: string;
  title: string;
  content: string;
  target_type: string;
  author_name: string;
  created_at: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  is_read: boolean;
  created_at: string;
}

export interface NotificationsResponse {
  unread_count: number;
  items: NotificationItem[];
}

export interface PersonalNoteItem {
  id: string;
  title: string;
  content?: string;
  is_completed: boolean;
  schedule_template_id?: string | null;
  created_at?: string;
}

export interface AuditLogItem {
  id: string;
  actor_username?: string | null;
  action: string;
  entity_type: string;
  ip_address?: string | null;
  created_at: string;
}

export interface DashboardStats {
  total_students: number;
  total_teachers: number;
  total_groups: number;
  total_classrooms: number;
  lessons_today: number;
  cancelled_lessons: number;
  average_attendance: number;
  average_performance: number;
  active_assignments: number;
  free_classrooms_now: number;
}

export interface PerformanceAnalytics {
  by_group: Array<{
    group_name: string;
    average_score: number;
  }>;
}

export interface ScheduleInsights {
  lessons_by_day: Array<{
    day_name: string;
    count: number;
  }>;
}

export interface StudentInsights {
  average_score: number;
  attendance_rate: number;
  pending_assignments_count: number;
}
