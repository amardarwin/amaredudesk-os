// ============================================================
// 🔥 FIRESTORE DATA SERVICE
// ============================================================
// Replaces ALL localStorage operations with Firestore cloud storage
// Ensures multi-teacher data sharing and persistence
// ============================================================

import {
  doc,
  getDoc,
  setDoc,
  collection,
  getDocs,
  deleteDoc,
  query,
  where,
} from 'firebase/firestore';
import { db } from '../firebase';

// ─── TYPES ────────────────────────────────────────────────

export interface StudentRecord {
  id: string;
  rollNo: string;
  name: string;
  fatherName: string;
  dob?: string;
  height?: string;
  weight?: string;
}

export interface AttendanceData {
  attendance: Record<string, Record<string, string>>; // { studentId: { date: status } }
  holidays: { day: number; name: string }[];
}

export interface ApprovalRecord {
  status: 'PENDING' | 'SUBMITTED' | 'APPROVED';
  submittedBy?: string;
  submittedAt?: string;
  approvedBy?: string;
  approvedAt?: string;
}

export interface DiaryEntry {
  id: string;
  period: string;
  classLevel: string;
  subject: string;
  topic: string;
}

export interface DiaryDayData {
  date: string;
  dayType: 'Regular' | 'Non-Teaching';
  nonTeachingReason: string;
  dayReport: string;
  entries: DiaryEntry[];
  language?: 'en' | 'pa';
  teacherUid: string;
  teacherName: string;
  savedAt: string;
  status?: 'DRAFT' | 'SUBMITTED' | 'APPROVED';
  approvedBy?: string;
}

// ─── HELPER: Get school data path ────────────────────────

const schoolPath = (schoolId: string) => `schools/${schoolId}`;

// ════════════════════════════════════════════════════════════
// 📚 STUDENTS
// ════════════════════════════════════════════════════════════

export const studentsService = {
  /** Get all students for a class+section */
  async getStudents(schoolId: string, cls: string, sec: string): Promise<StudentRecord[]> {
    try {
      const docRef = doc(db, schoolPath(schoolId), 'students', `${cls}_${sec}`);
      const snap = await getDoc(docRef);
      if (snap.exists()) {
        const data = snap.data();
        return (data.list || []).sort((a: StudentRecord, b: StudentRecord) =>
          Number(a.rollNo) - Number(b.rollNo)
        );
      }
      return [];
    } catch (err) {
      console.error('Failed to fetch students:', err);
      return [];
    }
  },

  /** Save entire student list for a class+section */
  async saveStudents(schoolId: string, cls: string, sec: string, students: StudentRecord[]): Promise<boolean> {
    try {
      const docRef = doc(db, schoolPath(schoolId), 'students', `${cls}_${sec}`);
      await setDoc(docRef, { list: students, updatedAt: new Date().toISOString() });
      return true;
    } catch (err) {
      console.error('Failed to save students:', err);
      return false;
    }
  },
};

// ════════════════════════════════════════════════════════════
// 📊 MARKS
// ════════════════════════════════════════════════════════════

export const marksService = {
  /** Get marks data for class+section+exam */
  async getMarks(schoolId: string, cls: string, sec: string, exam: string): Promise<Record<string, any>> {
    try {
      const docRef = doc(db, schoolPath(schoolId), 'marks', `${cls}_${sec}_${exam}`);
      const snap = await getDoc(docRef);
      if (snap.exists()) {
        return snap.data().marks || {};
      }
      return {};
    } catch (err) {
      console.error('Failed to fetch marks:', err);
      return {};
    }
  },

  /** Save marks data */
  async saveMarks(
    schoolId: string, cls: string, sec: string, exam: string,
    marks: Record<string, any>, savedBy: string
  ): Promise<boolean> {
    try {
      const docRef = doc(db, schoolPath(schoolId), 'marks', `${cls}_${sec}_${exam}`);
      await setDoc(docRef, {
        marks,
        updatedAt: new Date().toISOString(),
        updatedBy: savedBy,
      });
      return true;
    } catch (err) {
      console.error('Failed to save marks:', err);
      return false;
    }
  },
};

// ════════════════════════════════════════════════════════════
// 📅 ATTENDANCE
// ════════════════════════════════════════════════════════════

export const attendanceService = {
  /** Get attendance data for class+section+month+session */
  async getAttendance(
    schoolId: string, cls: string, sec: string, month: string, session: string
  ): Promise<AttendanceData> {
    try {
      const docRef = doc(db, schoolPath(schoolId), 'attendance', `${cls}_${sec}_${month}_${session}`);
      const snap = await getDoc(docRef);
      if (snap.exists()) {
        const data = snap.data();
        return {
          attendance: data.attendance || {},
          holidays: data.holidays || [],
        };
      }
      return { attendance: {}, holidays: [] };
    } catch (err) {
      console.error('Failed to fetch attendance:', err);
      return { attendance: {}, holidays: [] };
    }
  },

  /** Save attendance + holidays */
  async saveAttendance(
    schoolId: string, cls: string, sec: string, month: string, session: string,
    data: AttendanceData, savedBy: string
  ): Promise<boolean> {
    try {
      const docRef = doc(db, schoolPath(schoolId), 'attendance', `${cls}_${sec}_${month}_${session}`);
      await setDoc(docRef, {
        ...data,
        updatedAt: new Date().toISOString(),
        updatedBy: savedBy,
      });
      return true;
    } catch (err) {
      console.error('Failed to save attendance:', err);
      return false;
    }
  },
};

// ════════════════════════════════════════════════════════════
// ✅ APPROVAL STATUS
// ════════════════════════════════════════════════════════════

export const approvalService = {
  /** Get approval status */
  async getStatus(
    schoolId: string, cls: string, sec: string, exam: string, subject: string
  ): Promise<ApprovalRecord> {
    try {
      const docRef = doc(db, schoolPath(schoolId), 'approval', `${cls}_${sec}_${exam}_${subject}`);
      const snap = await getDoc(docRef);
      if (snap.exists()) {
        return snap.data() as ApprovalRecord;
      }
      return { status: 'PENDING' };
    } catch (err) {
      console.error('Failed to fetch approval status:', err);
      return { status: 'PENDING' };
    }
  },

  /** Submit marks for approval (Teacher/Incharge → Head) */
  async submitForApproval(
    schoolId: string, cls: string, sec: string, exam: string, subject: string,
    submittedBy: string
  ): Promise<boolean> {
    try {
      const docRef = doc(db, schoolPath(schoolId), 'approval', `${cls}_${sec}_${exam}_${subject}`);
      await setDoc(docRef, {
        status: 'SUBMITTED',
        submittedBy,
        submittedAt: new Date().toISOString(),
      });
      return true;
    } catch (err) {
      console.error('Failed to submit for approval:', err);
      return false;
    }
  },

  /** Approve marks (Head only) */
  async approve(
    schoolId: string, cls: string, sec: string, exam: string, subject: string,
    approvedBy: string
  ): Promise<boolean> {
    try {
      const docRef = doc(db, schoolPath(schoolId), 'approval', `${cls}_${sec}_${exam}_${subject}`);
      await setDoc(docRef, {
        status: 'APPROVED',
        approvedBy,
        approvedAt: new Date().toISOString(),
      }, { merge: true });
      return true;
    } catch (err) {
      console.error('Failed to approve:', err);
      return false;
    }
  },
};

// ════════════════════════════════════════════════════════════
// 📓 TEACHER DIARY
// ════════════════════════════════════════════════════════════

export const diaryService = {
  /** Get a single diary entry by date */
  async getDiary(schoolId: string, teacherUid: string, date: string): Promise<DiaryDayData | null> {
    try {
      const docRef = doc(db, schoolPath(schoolId), 'diaries', teacherUid, 'entries', date);
      const snap = await getDoc(docRef);
      if (snap.exists()) return snap.data() as DiaryDayData;
      return null;
    } catch (err) {
      console.error('Failed to fetch diary:', err);
      return null;
    }
  },

  /** Get all diary entries for a teacher */
  async getTeacherDiaries(schoolId: string, teacherUid: string): Promise<DiaryDayData[]> {
    try {
      const colRef = collection(db, schoolPath(schoolId), 'diaries', teacherUid, 'entries');
      const snap = await getDocs(colRef);
      const diaries = snap.docs.map(d => ({ ...d.data() } as DiaryDayData));
      return diaries.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    } catch (err) {
      console.error('Failed to fetch diaries:', err);
      return [];
    }
  },

  /** Get ALL diaries from ALL teachers (HEAD only) */
  async getAllDiaries(schoolId: string): Promise<DiaryDayData[]> {
    try {
      const allDiaries: DiaryDayData[] = [];

      // Query users scoped to this schoolId (required by multi-school Firestore security rules)
      const usersRef = query(collection(db, 'users'), where('schoolId', '==', schoolId));
      const usersSnap = await getDocs(usersRef);

      for (const userDoc of usersSnap.docs) {
        const uid = userDoc.id;
        const userName = (userDoc.data() as any).name || 'Unknown';
        try {
          const colRef = collection(db, schoolPath(schoolId), 'diaries', uid, 'entries');
          const snap = await getDocs(colRef);
          snap.docs.forEach(d => {
            const data = d.data();
            allDiaries.push({
              ...data,
              teacherUid: uid,
              teacherName: data.teacherName || userName,
            } as DiaryDayData);
          });
        } catch {
          // Skip users with no diary entries
        }
      }

      return allDiaries.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    } catch (err) {
      console.error('Failed to fetch all diaries:', err);
      return [];
    }
  },

  /** Save a diary entry */
  async saveDiary(schoolId: string, teacherUid: string, diary: DiaryDayData): Promise<boolean> {
    try {
      const docRef = doc(db, schoolPath(schoolId), 'diaries', teacherUid, 'entries', diary.date);
      await setDoc(docRef, {
        ...diary,
        savedAt: new Date().toISOString(),
      });
      return true;
    } catch (err) {
      console.error('Failed to save diary:', err);
      return false;
    }
  },

  /** Delete a diary entry */
  async deleteDiary(schoolId: string, teacherUid: string, date: string): Promise<boolean> {
    try {
      const docRef = doc(db, schoolPath(schoolId), 'diaries', teacherUid, 'entries', date);
      await deleteDoc(docRef);
      return true;
    } catch (err) {
      console.error('Failed to delete diary:', err);
      return false;
    }
  },
};
