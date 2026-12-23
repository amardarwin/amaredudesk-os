export type Role = 'HEAD' | 'INCHARGE' | 'TEACHER';
export type ApprovalStatus = 'PENDING' | 'SUBMITTED' | 'APPROVED';

export interface TeachingAssignment {
  classLevel: string;
  section: string;
  subject: string;
}

export interface User {
  uid: string;          // Firebase Auth UID
  email: string;        // Login email
  username: string;     // Display username (kept for backward compat)
  name: string;
  role: Role;
  schoolId: string;
  schoolName?: string;
  disabled?: boolean;   // Account disabled by HEAD
  // For Incharges:
  inchargeClass?: string;
  inchargeSection?: string;
  // Additional School Charges (assigned by HEAD in User Management):
  isLabIncharge?: boolean;
  isTimetableIncharge?: boolean;
  // For Everyone who teaches:
  assignments?: TeachingAssignment[];
  // Metadata
  createdAt?: string;
  lastLogin?: string;
}

export interface Student {
  id: string;
  rollNo: string;
  name: string;
  classLevel: string;
  fatherName: string;
}