import { collection, doc, getDoc, getDocs, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { loadLocalState, pushCloudSection } from '../services/cloudSync';

export interface FullSchoolBackup {
  version: string;
  exportedAt: string;
  sourceSchoolId: string;
  students: Record<string, any>;
  marks: Record<string, any>;
  attendance: Record<string, any>;
  approval: Record<string, any>;
  diaries: Array<{ teacherUid: string; teacherName?: string; date: string; data: any }>;
  timetableState: any | null;
  scienceLabState: any | null;
  portalData: any | null;
}

const readCollectionMap = async (schoolId: string, subcol: string): Promise<Record<string, any>> => {
  const result: Record<string, any> = {};
  try {
    const snap = await getDocs(collection(db, `schools/${schoolId}`, subcol));
    snap.docs.forEach((d) => {
      result[d.id] = d.data();
    });
  } catch (err) {
    console.warn(`Backup skip ${subcol}:`, err);
  }
  return result;
};

export async function exportFullSchoolBackup(schoolId: string, currentUserUid?: string): Promise<FullSchoolBackup> {
  const backup: FullSchoolBackup = {
    version: 'AmaREduDesk-Full-Backup-v1',
    exportedAt: new Date().toISOString(),
    sourceSchoolId: schoolId,
    students: {},
    marks: {},
    attendance: {},
    approval: {},
    diaries: [],
    timetableState: null,
    scienceLabState: null,
    portalData: null,
  };

  if (db) {
    backup.students = await readCollectionMap(schoolId, 'students');
    backup.marks = await readCollectionMap(schoolId, 'marks');
    backup.attendance = await readCollectionMap(schoolId, 'attendance');
    backup.approval = await readCollectionMap(schoolId, 'approval');

    // Collect diaries for all known users (+ current user UID just in case)
    const uidSet = new Set<string>();
    const uidNames: Record<string, string> = {};
    if (currentUserUid) uidSet.add(currentUserUid);
    try {
      const usersSnap = await getDocs(collection(db, 'users'));
      usersSnap.docs.forEach((u) => {
        uidSet.add(u.id);
        uidNames[u.id] = (u.data() as any)?.name || '';
      });
    } catch (err) {
      console.warn('Backup skip users scan:', err);
    }

    for (const uid of uidSet) {
      try {
        const snap = await getDocs(collection(db, `schools/${schoolId}`, 'diaries', uid, 'entries'));
        snap.docs.forEach((d) => {
          const data = d.data();
          backup.diaries.push({
            teacherUid: uid,
            teacherName: data?.teacherName || uidNames[uid] || '',
            date: d.id,
            data,
          });
        });
      } catch {
        // User has no diary entries
      }
    }

    // Also include Timetable, Science Lab, and Portal section docs
    try {
      const ttSnap = await getDoc(doc(db, 'schools', schoolId, 'timetable_data', 'main'));
      if (ttSnap.exists()) backup.timetableState = ttSnap.data()?.payload ?? ttSnap.data();
    } catch {}
    try {
      const labSnap = await getDoc(doc(db, 'schools', schoolId, 'sciencelab_data', 'main'));
      if (labSnap.exists()) backup.scienceLabState = labSnap.data()?.payload ?? labSnap.data();
    } catch {}
    try {
      const pSnap = await getDoc(doc(db, 'schools', schoolId, 'portal_data', 'main'));
      if (pSnap.exists()) backup.portalData = pSnap.data()?.payload ?? pSnap.data();
    } catch {}
  }

  // Fallback to localStorage for timetable/lab if Firestore didn't have them
  if (!backup.timetableState) {
    backup.timetableState = loadLocalState('timetableState', null, schoolId);
  }
  if (!backup.scienceLabState) {
    backup.scienceLabState = loadLocalState('scienceLabState', null, schoolId);
  }

  // Trigger browser download
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `AmaREduDesk_Full_School_Backup_${schoolId}_${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);

  return backup;
}

export async function importFullSchoolBackup(
  schoolId: string,
  backup: FullSchoolBackup,
  fallbackUserUid: string,
  fallbackUserName: string
): Promise<{ studentsDocs: number; marksDocs: number; attendanceDocs: number; diariesCount: number }> {
  const counts = { studentsDocs: 0, marksDocs: 0, attendanceDocs: 0, diariesCount: 0 };
  if (!db) throw new Error('Firebase is not connected.');

  // 1. Restore Students
  for (const [docId, data] of Object.entries(backup.students || {})) {
    await setDoc(doc(db, `schools/${schoolId}`, 'students', docId), data);
    counts.studentsDocs++;
  }

  // 2. Restore Marks
  for (const [docId, data] of Object.entries(backup.marks || {})) {
    await setDoc(doc(db, `schools/${schoolId}`, 'marks', docId), data);
    counts.marksDocs++;
  }

  // 3. Restore Attendance
  for (const [docId, data] of Object.entries(backup.attendance || {})) {
    await setDoc(doc(db, `schools/${schoolId}`, 'attendance', docId), data);
    counts.attendanceDocs++;
  }

  // 4. Restore Approvals
  for (const [docId, data] of Object.entries(backup.approval || {})) {
    await setDoc(doc(db, `schools/${schoolId}`, 'approval', docId), data);
  }

  // 5. Restore Teacher Diaries (smart UID remap by matching name if moving between Firebase projects!)
  const nameToUid: Record<string, string> = {};
  const existingUids = new Set<string>();
  try {
    const usersSnap = await getDocs(collection(db, 'users'));
    usersSnap.docs.forEach((u) => {
      existingUids.add(u.id);
      const nm = String((u.data() as any)?.name || '').trim().toLowerCase();
      if (nm) nameToUid[nm] = u.id;
    });
  } catch {}

  for (const item of backup.diaries || []) {
    if (!item?.date || !item?.data) continue;
    let targetUid = item.teacherUid;
    if (!existingUids.has(targetUid)) {
      const nm = String(item.teacherName || item.data?.teacherName || '').trim().toLowerCase();
      targetUid = (nm && nameToUid[nm]) || fallbackUserUid;
    }
    await setDoc(doc(db, `schools/${schoolId}`, 'diaries', targetUid, 'entries', item.date), {
      ...item.data,
      teacherUid: targetUid,
      teacherName: item.teacherName || item.data?.teacherName || fallbackUserName,
    });
    counts.diariesCount++;
  }

  // 6. Restore Timetable & Science Lab (if present)
  if (backup.timetableState) {
    await pushCloudSection('timetableState', backup.timetableState, schoolId);
  }
  if (backup.scienceLabState) {
    await pushCloudSection('scienceLabState', backup.scienceLabState, schoolId);
  }

  return counts;
}
