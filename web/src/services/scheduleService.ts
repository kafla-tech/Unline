import { apiBlobRequest, apiRequest } from "./api";
import type {
  FreeClassroom,
  RoomBookingPayload,
  RoomBookingResponse,
  ScheduleCreatePayload,
  ScheduleItem,
  ScheduleQueryParams,
} from "../types";

export const scheduleService = {
  getSchedule: (params: ScheduleQueryParams = {}) => {
    const qs = new URLSearchParams();
    if (params.group_id) qs.set("group_id", params.group_id);
    if (params.teacher_id) qs.set("teacher_id", params.teacher_id);
    if (params.classroom_id) qs.set("classroom_id", params.classroom_id);
    if (params.subject_id) qs.set("subject_id", params.subject_id);
    if (params.day_of_week) qs.set("day_of_week", String(params.day_of_week));
    if (params.target_date) qs.set("target_date", params.target_date);
    if (params.lesson_type) qs.set("lesson_type", params.lesson_type);
    if (params.search?.trim()) qs.set("search", params.search.trim());
    if (params.only_mine) qs.set("only_mine", "true");
    if (params.all_rooms) qs.set("all_rooms", "true");
    const query = qs.toString();
    return apiRequest<ScheduleItem[]>(query ? `/schedule?${query}` : "/schedule");
  },

  createEntry: (payload: ScheduleCreatePayload) =>
    apiRequest<ScheduleItem>("/schedule", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  bookClassroom: (payload: RoomBookingPayload) =>
    apiRequest<RoomBookingResponse>("/schedule/book-room", {
      method: "POST",
      body: JSON.stringify({
        ...payload,
        start_time: payload.start_time.length === 5 ? `${payload.start_time}:00` : payload.start_time,
        end_time: payload.end_time.length === 5 ? `${payload.end_time}:00` : payload.end_time,
      }),
    }),

  cancelRoomBooking: (templateId: string) =>
    apiRequest<{ message: string }>(`/schedule/book-room/${templateId}`, {
      method: "DELETE",
    }),

  getFreeClassrooms: (targetDate: string, startTime: string, endTime: string) => {
    const qs = new URLSearchParams({
      target_date: targetDate,
      start_time: startTime.length === 5 ? `${startTime}:00` : startTime,
      end_time: endTime.length === 5 ? `${endTime}:00` : endTime,
    });
    return apiRequest<FreeClassroom[]>(`/schedule/free-classrooms?${qs.toString()}`);
  },

  exportSchedule: async (fmt: "ics" | "pdf", groupId?: string) => {
    const qs = groupId ? `?group_id=${encodeURIComponent(groupId)}` : "";
    const blob = await apiBlobRequest(`/schedule/export/${fmt}${qs}`);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `uniline_schedule.${fmt}`;
    a.click();
    URL.revokeObjectURL(url);
  },
};
