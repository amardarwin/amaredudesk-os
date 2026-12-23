export enum Category {
  PHYSICS = 'Physics',
  CHEMISTRY = 'Chemistry',
  BIOLOGY = 'Biology',
  GENERAL = 'General'
}

export enum Unit {
  PIECES = 'pcs',
  SETS = 'sets',
  BOTTLES = 'bottles',
  BOXES = 'boxes',
  PACKETS = 'packets'
}

export enum UsageType {
  REUSABLE = 'Reusable',
  CONSUMABLE = 'Consumable'
}

export enum UserRole {
  SCIENCE_TEACHER = 'SCIENCE_TEACHER',
  LAB_INCHARGE = 'LAB_INCHARGE',
  SCHOOL_HEAD = 'SCHOOL_HEAD',
  SUPER_ADMIN = 'SUPER_ADMIN' // ✅ NAYA ROLE
}

export enum RecordStatus {
  DRAFT = 'DRAFT',
  SUBMITTED = 'SUBMITTED',
  VERIFIED = 'VERIFIED',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED'
}

export interface School {
  id: string;
  name: string;
  address: string;
  academicYear: string;
  establishedYear: string;
}

export interface User {
  id: string;
  name: string;
  email?: string;
  role: string; // Backend sends single role string, e.g. 'SCHOOL_HEAD'
  schoolCode: string; // School UDISE code from backend
  schoolId?: string;
  assignedClasses?: string[]; // Legacy field (localStorage setup flow)
}

export interface Apparatus {
  id: string;
  schoolCode?: string;
  name: string;
  category: Category;
  specification: string;
  totalQuantity: number;
  unit: Unit;
  minQuantity: number;
  location?: string;
}

export interface Purchase {
  id: string;
  schoolCode?: string;
  date: string;
  apparatusId: string;
  quantity: number;
  supplier: string;
  billNumber: string;
  costPerUnit: number;
  totalCost: number;
  academicYear: string;
  createdBy: string;
}

export interface UsageRecord {
  id: string;
  schoolCode?: string;
  date: string;
  className: string;
  chapter: string;
  activity: string;
  apparatusUsed: { apparatusId: string; quantity: number }[];
  usageType: UsageType;
  
  // Workflow Fields
  status: RecordStatus;
  
  // Creator
  createdBy: string; 
  teacherName: string; 
  
  // Verification (Lab In-Charge)
  verifiedBy?: string; 
  verifiedAt?: string;
  verificationRemarks?: string;

  // Approval (Head)
  approvedBy?: string; 
  approvedAt?: string;
  approvalRemarks?: string;
  
  // Audit Field for Edge Cases (e.g., Head approving own record)
  isSelfApproved?: boolean;
  auditNote?: string;
}

export interface BrokenRecord {
  id: string;
  schoolCode?: string;
  date: string;
  apparatusId: string;
  quantity: number;
  reason: string;
  repairable: boolean;
  remarks: string;
  teacherName: string;
  createdBy: string;
  status?: RecordStatus;
  verifiedBy?: string;
  verifiedAt?: string;
  approvedBy?: string;
  approvedAt?: string;
}

export interface SchoolSettings {
  schoolId: string;
  schoolName: string;
  labName: string;
  currentAcademicYear: string;
  headOfSchool: string;
}