import { UserRole } from "./auth";

export interface Faculty {
  id: string;
  code: string;
  name: string;
  dean_name?: string | null;
  description?: string | null;
}

export interface Department {
  id: string;
  code: string;
  name: string;
  faculty_id?: string;
  faculty_name?: string | null;
  head_name?: string | null;
}

export interface Specialty {
  id: string;
  code: string;
  name: string;
  faculty_id?: string;
  faculty_name?: string | null;
  degree_level: string;
  duration_years?: number;
}

export interface Semester {
  id: string;
  name: string;
  academic_year: string;
  term_number: number;
  start_date: string;
  end_date: string;
  is_active: boolean;
}

export interface Group {
  id: string;
  name: string;
  specialty_id?: string;
  specialty_name?: string | null;
  course_year: number;
  students_count?: number;
}

export interface Subject {
  id: string;
  code: string;
  name: string;
  credits: number;
  color_hex: string;
  description?: string | null;
}

export interface Classroom {
  id: string;
  building: string;
  room_number: string;
  floor?: number;
  capacity: number;
  classroom_type: string;
  has_projector?: boolean;
  has_computers?: boolean;
}

export interface TeacherListItem {
  id: string;
  full_name: string;
  department_id?: string;
  department_name?: string | null;
  position?: string;
}

export interface GroupStudent {
  id: string;
  full_name: string;
  student_card_number: string;
  status?: string;
}

export interface UserListItem {
  id: string;
  username: string;
  email: string;
  role: UserRole;
  is_active: boolean;
  is_super_admin?: boolean;
  full_name: string;
  student_card_number?: string | null;
  group_name?: string | null;
  department_name?: string | null;
}

export interface PaginatedUsersResponse {
  items: UserListItem[];
  total?: number;
}

export interface CreateUserPayload {
  username: string;
  email: string;
  password: string;
  role: UserRole;
  first_name: string;
  last_name: string;
  faculty_id?: string;
  specialty_id?: string;
  group_id?: string;
  department_id?: string;
}
