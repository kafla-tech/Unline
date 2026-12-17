import { apiRequest } from "./api";
import type {
  DashboardStats,
  PerformanceAnalytics,
  ScheduleInsights,
  StudentInsights,
} from "../types";

export const analyticsService = {
  getDashboard: () => apiRequest<DashboardStats>("/analytics/dashboard"),
  getPerformance: () => apiRequest<PerformanceAnalytics>("/analytics/performance"),
  getScheduleInsights: () => apiRequest<ScheduleInsights>("/analytics/schedule-insights"),
  getStudentInsights: () => apiRequest<StudentInsights>("/analytics/student-insights"),
};
