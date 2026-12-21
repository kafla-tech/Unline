export type UserRole = "ADMIN" | "TEACHER" | "STUDENT";

export type PreferredLanguage = "ru" | "kk" | "en";

export type ThemeMode = "dark" | "light" | "system";

export interface UserProfile {
  id: string;
  first_name: string;
  last_name: string;
  middle_name?: string | null;
  full_name: string;
  phone?: string | null;
  preferred_language: PreferredLanguage;
  theme_mode: ThemeMode;
}

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  is_active: boolean;
  is_super_admin: boolean;
  must_change_password: boolean;
  last_login?: string | null;
  profile?: UserProfile | null;
  student_id?: string | null;
  group_id?: string | null;
  group_name?: string | null;
  faculty_name?: string | null;
  specialty_name?: string | null;
  course_year?: number | null;
  teacher_id?: string | null;
  department_name?: string | null;
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  user: AuthUser;
}

export interface LoginPayload {
  identifier: string;
  password: string;
  device_name?: string;
}

export interface ChangePasswordPayload {
  current_password: string;
  new_password: string;
}
