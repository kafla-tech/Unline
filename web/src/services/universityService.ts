import { apiRequest } from "./api";
import type {
  Classroom,
  CreateUserPayload,
  Department,
  Faculty,
  Group,
  GroupStudent,
  PaginatedUsersResponse,
  Semester,
  Specialty,
  Subject,
  TeacherListItem,
  UserListItem,
} from "../types";

export const universityService = {
  getFaculties: () => apiRequest<Faculty[]>("/faculties"),
  getDepartments: () => apiRequest<Department[]>("/departments"),
  getSpecialties: () => apiRequest<Specialty[]>("/specialties"),
  getSemesters: () => apiRequest<Semester[]>("/semesters"),
  getGroups: () => apiRequest<Group[]>("/groups"),
  getGroupStudents: (groupId: string) => apiRequest<GroupStudent[]>(`/groups/${groupId}/students`),
  getTeachers: () => apiRequest<TeacherListItem[]>("/teachers"),
  getSubjects: (groupId?: string) => {
    const qs = groupId ? `?group_id=${encodeURIComponent(groupId)}` : "";
    return apiRequest<Subject[]>(`/subjects${qs}`);
  },
  getClassrooms: () => apiRequest<Classroom[]>("/classrooms"),

  getCatalog: async <T = Record<string, unknown>>(endpoint: string): Promise<T[]> => {
    const data = await apiRequest<T[] | { items: T[] }>(endpoint);
    return Array.isArray(data) ? data : data.items || [];
  },

  getUsers: (params: { role?: "STUDENT" | "TEACHER" | "ADMIN"; search?: string; page_size?: number } = {}) => {
    const qs = new URLSearchParams();
    if (params.role) qs.set("role", params.role);
    if (params.search?.trim()) qs.set("search", params.search.trim());
    qs.set("page_size", String(params.page_size ?? 200));
    const query = qs.toString();
    return apiRequest<PaginatedUsersResponse>(`/users?${query}`);
  },

  createUser: (payload: CreateUserPayload) =>
    apiRequest<UserListItem>("/users", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  setUserActive: (userId: string, isActive: boolean) =>
    apiRequest<UserListItem>(`/users/${userId}`, {
      method: "PATCH",
      body: JSON.stringify({ is_active: isActive }),
    }),

  resetUserPassword: (userId: string, newPassword: string) =>
    apiRequest<{ message: string }>(`/users/${userId}/reset-password`, {
      method: "POST",
      body: JSON.stringify({ new_password: newPassword, must_change_password: false }),
    }),
};
