// Firestore Data Types

export type UserRole = 'student' | 'faculty' | 'admin';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  photoURL?: string;
  department?: string;
  rollNumber?: string; // For students
  employeeId?: string; // For faculty
  createdAt: Date;
}

export interface Class {
  id: string;
  name: string;
  subject: string;
  facultyId: string;
  facultyName: string;
  department: string;
  semester: number;
  students: string[]; // Array of student UIDs
  createdAt: Date;
}

export interface AttendanceRecord {
  studentId: string;
  studentName: string;
  status: 'present' | 'absent' | 'late';
}

export interface AttendanceSession {
  id: string;
  classId: string;
  className: string;
  date: string; // ISO date string
  records: AttendanceRecord[];
  markedBy: string; // facultyId
  markedAt: Date;
  totalPresent: number;
  totalAbsent: number;
}

export interface QRSession {
  id: string;
  classId: string;
  className: string;
  date: string;
  generatedAt: Date;
  expiresAt: Date;
  markedStudents: string[];
  active: boolean;
}

export interface AttendanceSummary {
  studentId: string;
  classId: string;
  totalClasses: number;
  attended: number;
  percentage: number;
}

export interface AIInsight {
  type: 'warning' | 'success' | 'info';
  message: string;
}

export interface AIResponse {
  summary: string;
  insights: AIInsight[];
  suggestions: string[];
}

// Advanced Features
export interface Notice {
  id: string;
  title: string;
  content: string;
  type: 'info' | 'warning' | 'alert';
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  targetRole?: UserRole | 'all';
  createdAt: any;
}

export interface TimetableEntry {
  id: string;
  classId: string;
  className: string;
  subject: string;
  facultyId: string;
  facultyName: string;
  day: 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday';
  startTime: string; // e.g., "09:00 AM"
  endTime: string;
  roomNumber: string;
  department: string;
  semester: number;
}

export interface ActivityLog {
  id: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  action: string;
  timestamp: any;
  metadata?: Record<string, any>;
}
