import { apiRequest } from "./api";
import type {
  AnnouncementItem,
  AssignmentItem,
  AttendanceRecordItem,
  AttendanceSummary,
  AuditLogItem,
  CreateGradePayload,
  GradeItem,
  NotificationsResponse,
  PersonalNoteItem,
  QrGenerateResult,
  UpdateGradePayload,
} from "../types";

export const academicService = {
  getGrades: (params: { group_id?: string; subject_id?: string } = {}) => {
    const qs = new URLSearchParams();
    if (params.group_id) qs.set("group_id", params.group_id);
    if (params.subject_id) qs.set("subject_id", params.subject_id);
    const query = qs.toString();
    return apiRequest<GradeItem[]>(query ? `/grades?${query}` : "/grades");
  },

  createGrade: (payload: CreateGradePayload) =>
    apiRequest<GradeItem>("/grades", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateGrade: (gradeId: string, payload: UpdateGradePayload) =>
    apiRequest<GradeItem>(`/grades/${gradeId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  getAttendance: () => apiRequest<AttendanceRecordItem[]>("/attendance"),
  getAttendanceSummary: () => apiRequest<AttendanceSummary>("/attendance/summary"),

  generateAttendanceQr: (templateId: string, sessionDate: string, ttlMinutes = 10) =>
    apiRequest<QrGenerateResult>("/attendance/qr/generate", {
      method: "POST",
      body: JSON.stringify({
        schedule_template_id: templateId,
        session_date: sessionDate,
        ttl_minutes: ttlMinutes,
      }),
    }),

  checkInAttendanceQr: (qrToken: string) =>
    apiRequest("/attendance/qr/check-in", {
      method: "POST",
      body: JSON.stringify({ qr_token: qrToken }),
    }),

  updateAttendanceRecord: (
    recordId: string,
    payload: { status: "PRESENT" | "LATE" | "ABSENT" | "EXCUSED"; note?: string },
  ) =>
    apiRequest(`/attendance/${recordId}`, {
      method: "PATCH",
      body: JSON.stringify({ ...payload, confirmed_by_teacher: true }),
    }),

  markGroupAttendance: (payload: {
    schedule_template_id: string;
    session_date: string;
    records: Array<{ student_id: string; status: "PRESENT" | "LATE" | "ABSENT" | "EXCUSED"; note?: string }>;
  }) =>
    apiRequest<{ session_id: string; saved_records: number }>("/attendance", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getAssignments: () => apiRequest<AssignmentItem[]>("/assignments"),

  submitAssignment: (assignmentId: string, answerText: string) =>
    apiRequest(`/assignments/${assignmentId}/submit`, {
      method: "POST",
      body: JSON.stringify({ answer_text: answerText }),
    }),

  createAssignment: (payload: {
    subject_id: string;
    group_id: string;
    title: string;
    description: string;
    due_at: string;
    max_score?: number;
  }) =>
    apiRequest<{ id: string; title: string; due_at: string }>("/assignments", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getAssignmentSubmissions: (assignmentId: string) =>
    apiRequest<
      Array<{
        id: string;
        student_id: string;
        student_name: string;
        answer_text?: string | null;
        status: string;
        has_submitted?: boolean;
        score?: number | null;
        teacher_comment?: string | null;
        submitted_at?: string | null;
      }>
    >(`/assignments/${assignmentId}/submissions`),

  reviewAssignmentSubmission: (
    assignmentId: string,
    payload: { student_id: string; score: number; teacher_comment?: string },
  ) =>
    apiRequest(`/assignments/${assignmentId}/review`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getAnnouncements: () => apiRequest<AnnouncementItem[]>("/announcements"),

  createAnnouncement: (payload: {
    title: string;
    content: string;
    target_type: string;
    target_id?: string | null;
  }) =>
    apiRequest<AnnouncementItem>("/announcements", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getNotifications: () => apiRequest<NotificationsResponse>("/notifications"),

  markNotificationRead: (notificationId: string) =>
    apiRequest(`/notifications/${notificationId}/read`, { method: "PATCH" }),

  markAllNotificationsRead: () =>
    apiRequest("/notifications/read-all", { method: "POST" }),

  getNotes: () => apiRequest<PersonalNoteItem[]>("/notes"),

  createNote: (payload: { title: string; content?: string; schedule_template_id?: string }) =>
    apiRequest<PersonalNoteItem>("/notes", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateNote: (noteId: string, payload: { is_completed?: boolean; title?: string; content?: string }) =>
    apiRequest<PersonalNoteItem>(`/notes/${noteId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  deleteNote: (noteId: string) =>
    apiRequest(`/notes/${noteId}`, { method: "DELETE" }),

  getAuditLogs: () => apiRequest<AuditLogItem[]>("/audit-logs"),

  chatAssistant: (
    message: string,
    history: Array<{ role: "user" | "assistant"; text: string }>,
  ) =>
    apiRequest<{
      provider: string;
      model: string;
      text: string;
      card?: {
        tag: string;
        metric?: string | null;
        title: string;
        meta: string;
        lines?: string[];
        tone?: "default" | "security" | "success";
        actionLabel?: string | null;
        actionSection?: string | null;
      } | null;
      advice?: {
        title?: string | null;
        text: string;
        pills?: string[];
        links?: Array<{ label: string; url: string }>;
      } | null;
    }>("/assistant/chat", {
      method: "POST",
      body: JSON.stringify({ message, history }),
    }),
};
