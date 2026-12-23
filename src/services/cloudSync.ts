import { doc, setDoc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';

const UNIFIED_STORAGE_KEY = 'amaredudesk_allinone_v1';
const LEGACY_TIMETABLE_KEY = 'smartedudesk_v2_storage';

let activeSchoolId = 'SCHOOL001';

export function setActiveSchoolId(schoolId?: string) {
  if (schoolId) activeSchoolId = schoolId;
}

export function getActiveSchoolId() {
  return activeSchoolId;
}

export function isFirebaseConfigured(): boolean {
  const apiKey = import.meta.env.VITE_FIREBASE_API_KEY;
  const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID;
  return Boolean(
    apiKey &&
    projectId &&
    !String(apiKey).includes('your_api_key') &&
    !String(projectId).includes('your_project')
  );
}

function getFirestoreCollection(sectionKey: string): string {
  if (sectionKey === 'timetableState') return 'timetable_data';
  if (sectionKey === 'scienceLabState') return 'sciencelab_data';
  return 'portal_data';
}

function getSchoolStorageKey(schoolId?: string): string {
  const sid = (schoolId || activeSchoolId || 'SCHOOL001').trim().toUpperCase();
  return `${UNIFIED_STORAGE_KEY}_${sid}`;
}

export function loadLocalState<T = any>(sectionKey: string, fallback: T, schoolId?: string): T {
  try {
    const sid = (schoolId || activeSchoolId || 'SCHOOL001').trim().toUpperCase();
    // 1. Try school-scoped storage key first (prevents cross-school data mixing on shared devices)
    const scopedRaw = localStorage.getItem(getSchoolStorageKey(sid));
    if (scopedRaw) {
      const parsed = JSON.parse(scopedRaw);
      if (parsed && parsed[sectionKey] !== undefined) {
        return parsed[sectionKey] as T;
      }
    }
    // 2. Seamless backward-compatible fallback for existing SCHOOL001 local data
    if (sid === 'SCHOOL001') {
      const raw = localStorage.getItem(UNIFIED_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed[sectionKey] !== undefined) {
          return parsed[sectionKey] as T;
        }
      }
      if (sectionKey === 'timetableState') {
        const legacy = localStorage.getItem(LEGACY_TIMETABLE_KEY);
        if (legacy) return JSON.parse(legacy) as T;
      }
    }
  } catch (e) {
    console.warn('Local load error:', e);
  }
  return fallback;
}

export function saveLocalState(sectionKey: string, data: any, schoolId?: string) {
  try {
    const sid = (schoolId || activeSchoolId || 'SCHOOL001').trim().toUpperCase();
    const scopedKey = getSchoolStorageKey(sid);
    const raw = localStorage.getItem(scopedKey);
    const parsed = raw ? JSON.parse(raw) : {};
    parsed[sectionKey] = data;
    parsed.schoolId = sid;
    parsed.updatedAt = new Date().toISOString();
    localStorage.setItem(scopedKey, JSON.stringify(parsed));

    // Keep legacy mirror only for default SCHOOL001 backward compatibility
    if (sid === 'SCHOOL001' && sectionKey === 'timetableState') {
      localStorage.setItem(LEGACY_TIMETABLE_KEY, JSON.stringify(data));
    }
  } catch (e) {
    console.warn('Local save error:', e);
  }
}

export async function pushCloudSection(sectionKey: string, data: any, schoolId?: string) {
  saveLocalState(sectionKey, data, schoolId);
  if (!isFirebaseConfigured()) {
    return { synced: false, mode: 'local' };
  }
  try {
    const sid = schoolId || activeSchoolId || 'SCHOOL001';
    const col = getFirestoreCollection(sectionKey);
    const ref = doc(db, 'schools', sid, col, 'main');
    await setDoc(ref, { payload: data, updatedAt: new Date().toISOString() }, { merge: true });
    return { synced: true, mode: 'cloud' };
  } catch (err: any) {
    console.warn('Cloud sync deferred (offline or unauthenticated):', err?.message || err);
    return { synced: false, mode: 'offline-queued' };
  }
}

export function subscribeCloudSection(sectionKey: string, onData: (payload: any) => void, schoolId?: string) {
  if (!isFirebaseConfigured()) return () => {};
  try {
    const sid = schoolId || activeSchoolId || 'SCHOOL001';
    const col = getFirestoreCollection(sectionKey);
    const ref = doc(db, 'schools', sid, col, 'main');
    return onSnapshot(
      ref,
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          if (d?.payload) {
            saveLocalState(sectionKey, d.payload, sid);
            onData(d.payload);
          }
        }
      },
      (err) => {
        console.warn('Cloud listener paused:', err?.message || err);
      }
    );
  } catch {
    return () => {};
  }
}
