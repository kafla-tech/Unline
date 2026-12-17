import type React from "react";
import {
  Award,
  Bell,
  BookOpen,
  Building2,
  Calendar,
  CheckSquare,
  ClipboardList,
  DoorOpen,
  Layers,
  LayoutDashboard,
  ScrollText,
  StickyNote,
  User,
  Users,
} from "lucide-react";
import { AssistantPenIcon } from "../components/AssistantPenIcon";
import type { UserRole } from "../types";

export type SectionId =
  | "dashboard"
  | "schedule"
  | "users"
  | "students"
  | "teachers"
  | "faculties"
  | "departments"
  | "specialties"
  | "groups"
  | "subjects"
  | "classrooms"
  | "grades"
  | "attendance"
  | "assignments"
  | "announcements"
  | "notifications"
  | "notes"
  | "assistant"
  | "audit"
  | "settings";

export interface NavItem {
  id: SectionId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

export interface CatalogColumn {
  key: string;
  label: string;
}

export interface CatalogConfig {
  endpoint: string;
  titleKey: string;
  columns: CatalogColumn[];
}

export const CATALOG_CONFIGS: Partial<Record<SectionId, CatalogConfig>> = {
  faculties: {
    endpoint: "/faculties",
    titleKey: "faculties",
    columns: [
      { key: "code", label: "Код" },
      { key: "name", label: "Название" },
      { key: "dean_name", label: "Декан" },
    ],
  },
  departments: {
    endpoint: "/departments",
    titleKey: "departments",
    columns: [
      { key: "code", label: "Код" },
      { key: "name", label: "Кафедра" },
      { key: "faculty_name", label: "Факультет" },
      { key: "head_name", label: "Зав. кафедрой" },
    ],
  },
  specialties: {
    endpoint: "/specialties",
    titleKey: "specialties",
    columns: [
      { key: "code", label: "Код" },
      { key: "name", label: "Специальность" },
      { key: "faculty_name", label: "Факультет" },
      { key: "degree_level", label: "Степень" },
    ],
  },
  groups: {
    endpoint: "/groups",
    titleKey: "groups",
    columns: [
      { key: "name", label: "Группа" },
      { key: "specialty_name", label: "Специальность" },
      { key: "course_year", label: "Курс" },
      { key: "students_count", label: "Студентов" },
    ],
  },
  classrooms: {
    endpoint: "/classrooms",
    titleKey: "classrooms",
    columns: [
      { key: "building", label: "Корпус" },
      { key: "room_number", label: "Кабинет" },
      { key: "capacity", label: "Вместимость" },
      { key: "classroom_type", label: "Тип" },
    ],
  },
};

export function getNavItems(role: UserRole, t: (key: string) => string): NavItem[] {
  const isAdmin = role === "ADMIN";
  const isTeacher = role === "TEACHER";
  const isStudent = role === "STUDENT";

  const items: Array<NavItem & { show: boolean }> = [
    { id: "dashboard", label: t("dashboard"), icon: LayoutDashboard, show: true },
    { id: "schedule", label: t("schedule"), icon: Calendar, show: true },
    { id: "users", label: t("users"), icon: Users, show: isAdmin },
    { id: "faculties", label: t("faculties"), icon: Building2, show: isAdmin },
    { id: "departments", label: t("departments"), icon: Layers, show: isAdmin },
    { id: "specialties", label: t("specialties"), icon: BookOpen, show: isAdmin },
    { id: "groups", label: t("groups"), icon: Users, show: isAdmin || isTeacher },
    { id: "subjects", label: t("subjects"), icon: BookOpen, show: isAdmin || isStudent },
    { id: "classrooms", label: t("classrooms"), icon: DoorOpen, show: isAdmin || isTeacher },
    { id: "grades", label: isTeacher ? t("gradeJournal") : t("grades"), icon: Award, show: true },
    { id: "attendance", label: isTeacher ? t("attendanceControl") : t("attendance"), icon: CheckSquare, show: true },
    { id: "assignments", label: isTeacher ? t("assignmentReview") : t("assignments"), icon: ClipboardList, show: isStudent || isTeacher },
    { id: "notifications", label: t("notifications"), icon: Bell, show: true },
    { id: "notes", label: t("notes"), icon: StickyNote, show: isStudent },
    { id: "assistant", label: t("assistant"), icon: AssistantPenIcon, show: true },
    { id: "audit", label: t("auditLogs"), icon: ScrollText, show: isAdmin },
  ];

  return items.filter((item) => item.show).map(({ show: _show, ...rest }) => rest);
}

export function getAccountNavItem(t: (key: string) => string): NavItem {
  return {
    id: "settings",
    label: t("personalCabinetAndSettings"),
    icon: User,
  };
}

export function getInitialSectionFromHash(): SectionId {
  const raw = window.location.hash.replace(/^#\/?/, "").trim();
  if (!raw) return "dashboard";
  return raw as SectionId;
}
