export interface Student {
  _id: string;
  name: string;
  email: string;
}

export interface Lesson {
  _id?: string;
  title?: string;
  name?: string;
  coachName?: string;
  coachId: string | null | { _id: string; name: string; email?: string };
  branchId?: string | { _id: string; name: string; address: string; phone: string };
  date: string | Date;
  startTime?: string;
  endTime?: string;
  time?: string;
  type?: string;
  students?: Student[];
  maxParticipants?: number;
  __v?: number;
}

export interface Branch {
  _id: string;
  name: string;
  address: string;
  phone: string;
  latitude?: number;
  longitude?: number;
}

export type Role = "user" | "trainer" | "admin";

/** A user as the admin sees it in the users list */
export interface AdminUser {
  _id: string;
  name: string;
  email: string;
  role: Role;
  isPaid?: boolean;
  registrationDate?: string;
  lessons?: Lesson[];
}

/** Response of GET /admin/dashboard */
export interface DashboardData {
  totals: { totalUsers: number; totalLessons: number; totalBranches: number };
  branchesOccupancy: {
    _id: string;
    name: string;
    address: string;
    phone: string;
    activeRegistrations: number;
    lessonsCount: number;
  }[];
  trainersOccupancy: {
    trainerId: string;
    trainerName: string;
    trainerEmail: string;
    lessonsCount: number;
    studentsCount: number;
  }[];
  usersLessons: { _id: string; name: string; email: string; role: Role; lessonsCount: number }[];
}

/** Read the message of a caught error, or use the fallback */
export const errorMessage = (error: unknown, fallback: string) =>
  (error instanceof Error && error.message) || fallback;