import React, { useState, useEffect, useMemo, useRef } from 'react';
import MasterTableView from './components/MasterTableView';
import AdjustmentPanel from './components/AdjustmentPanel';
import TeachersListView from './components/TeachersListView';
import ClassesView from './components/ClassesView';
import SlipsView from './components/SlipsView';
import SettingsView from './components/SettingsView';
import { IosPrintModal } from './components/IosPrintModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { DAYS, PERIODS, INITIAL_CLASS_REQUIREMENTS } from './constants';
import { Teacher, MasterTimetable, Substitution, Day, Subject, SchoolSettings, ClassRequirement } from './types';
import { generateBaseTimetable } from './services/timetableLogic';
import { validateTimetable } from './services/validationLogic';
import { triggerPrint } from './utils/printHelper';
import { loadLocalState, pushCloudSection, subscribeCloudSection, setActiveSchoolId } from '../services/cloudSync';
import {
  Grid3X3, UserMinus, Users, GraduationCap, FileText, Settings,
  Sparkles, FileDown, Lock, Unlock, AlertTriangle, CheckCircle2,
  Download, Upload, Wand2
} from 'lucide-react';

export interface TimetableStats {
  facultyCount: number;
  substitutionsCount: number;
  clashCount: number;
  classesCount: number;
}

interface TimetableWorkspaceProps {
  currentUser: { uid?: string; id?: string; name: string; role: string; schoolId?: string; subject?: string; isTimetableIncharge?: boolean; isLabIncharge?: boolean };
  schoolSettings: SchoolSettings;
  setSchoolSettings: (s: SchoolSettings) => void;
  onStatsChange?: (stats: TimetableStats) => void;
  onToast?: (msg: string) => void;
}

const DEMO_TEACHERS: Teacher[] = [
  {
    id: 'T1',
    name: 'Amarjeet Singh',
    designation: 'Science Master',
    subjects: ['Science', 'Math'],
    weeklyLimit: 32,
    classInchargeOf: '10th',
    assignments: [
      { classId: '10th', subject: 'Science', periodsPerWeek: 6 },
      { classId: '9th', subject: 'Science', periodsPerWeek: 6 },
      { classId: '8th', subject: 'Science', periodsPerWeek: 6 },
    ],
  },
  {
    id: 'T2',
    name: 'Gurpreet Kaur',
    designation: 'Math Mistress',
    subjects: ['Math', 'Science'],
    weeklyLimit: 32,
    classInchargeOf: '9th',
    assignments: [
      { classId: '10th', subject: 'Math', periodsPerWeek: 6 },
      { classId: '9th', subject: 'Math', periodsPerWeek: 6 },
      { classId: '8th', subject: 'Math', periodsPerWeek: 6 },
    ],
  },
  {
    id: 'T3',
    name: 'Harwinder Singh',
    designation: 'English Master',
    subjects: ['English', 'SST'],
    weeklyLimit: 32,
    classInchargeOf: '8th',
    assignments: [
      { classId: '10th', subject: 'English', periodsPerWeek: 6 },
      { classId: '9th', subject: 'English', periodsPerWeek: 6 },
      { classId: '7th', subject: 'English', periodsPerWeek: 6 },
    ],
  },
  {
    id: 'T4',
    name: 'Manjit Kaur',
    designation: 'Punjabi Mistress',
    subjects: ['Punjabi', 'Hindi'],
    weeklyLimit: 32,
    classInchargeOf: '7th',
    assignments: [
      { classId: '10th', subject: 'Punjabi', periodsPerWeek: 6 },
      { classId: '8th', subject: 'Punjabi', periodsPerWeek: 6 },
      { classId: '6th', subject: 'Punjabi', periodsPerWeek: 6 },
    ],
  },
  {
    id: 'T5',
    name: 'Rajdeep Sharma',
    designation: 'SS Master',
    subjects: ['SST', 'Hindi'],
    weeklyLimit: 32,
    classInchargeOf: '6th',
    assignments: [
      { classId: '10th', subject: 'SST', periodsPerWeek: 6 },
      { classId: '9th', subject: 'SST', periodsPerWeek: 6 },
      { classId: '6th', subject: 'SST', periodsPerWeek: 6 },
    ],
  },
  {
    id: 'T6',
    name: 'Simranjit Kaur',
    designation: 'Computer Faculty',
    subjects: ['Computer', 'Math'],
    weeklyLimit: 30,
    assignments: [
      { classId: '10th', subject: 'Computer', periodsPerWeek: 4 },
      { classId: '9th', subject: 'Computer', periodsPerWeek: 4 },
      { classId: '7th', subject: 'Math', periodsPerWeek: 6 },
      { classId: '6th', subject: 'Math', periodsPerWeek: 6 },
    ],
  },
];

function createEmptyTimetable(): MasterTimetable {
  const empty = {} as MasterTimetable;
  DAYS.forEach((day) => {
    empty[day] = {};
    PERIODS.forEach((p) => {
      empty[day][p] = {};
    });
  });
  return empty;
}

function sanitizeTimetable(tt: MasterTimetable | undefined, teacherList: Teacher[]): MasterTimetable {
  const clean = createEmptyTimetable();
  if (!tt) return clean;
  const validIds = new Set(teacherList.map((t) => t.id));
  DAYS.forEach((day) => {
    PERIODS.forEach((p) => {
      const slot = tt[day]?.[p];
      if (!slot) return;
      Object.entries(slot).forEach(([tId, entry]) => {
        if (entry && (validIds.size === 0 || validIds.has(tId))) {
          clean[day][p][tId] = entry;
        }
      });
    });
  });
  return clean;
}

const SUB_TABS = [
  { id: 'master', label: 'Master Grid', icon: Grid3X3 },
  { id: 'adjustment', label: 'Daily Adjustments', icon: UserMinus },
  { id: 'teachers', label: 'Faculty & Load', icon: Users },
  { id: 'classes', label: 'Classes & Subjects', icon: GraduationCap },
  { id: 'slips', label: 'Teacher Slips', icon: FileText },
  { id: 'settings', label: 'Timetable Settings', icon: Settings },
] as const;

export const TimetableWorkspace: React.FC<TimetableWorkspaceProps> = ({
  currentUser,
  schoolSettings,
  setSchoolSettings,
  onStatsChange,
  onToast,
}) => {
  const saved = useMemo(() => loadLocalState('timetableState', null), []);

  const [subTab, setSubTab] = useState<'master' | 'adjustment' | 'teachers' | 'classes' | 'slips' | 'settings'>('master');
  const [teachers, setTeachers] = useState<Teacher[]>(() =>
    saved?.teachers?.length ? saved.teachers : DEMO_TEACHERS
  );
  const [requirements, setRequirements] = useState<ClassRequirement[]>(() =>
    saved?.requirements?.length ? saved.requirements : INITIAL_CLASS_REQUIREMENTS
  );
  const [timetable, setTimetable] = useState<MasterTimetable>(() => {
    if (saved?.timetable && Object.keys(saved.timetable).length > 0) return saved.timetable;
    return generateBaseTimetable(DEMO_TEACHERS);
  });
  const [substitutions, setSubstitutions] = useState<Substitution[]>(() => saved?.substitutions || []);
  const [isInchargeUnlocked, setIsInchargeUnlocked] = useState<boolean>(true);
  const backupInputRef = useRef<HTMLInputElement>(null);

  const normalizedRole = (currentUser.role || '').toUpperCase();
  const canManageTimetable = Boolean(currentUser.isTimetableIncharge) || normalizedRole === 'TIMETABLE_INCHARGE';
  const schoolId = currentUser.schoolId || 'SCHOOL001';
  const isInchargeMode = canManageTimetable && isInchargeUnlocked;

  const validationIssues = useMemo(
    () => validateTimetable(timetable || createEmptyTimetable(), teachers),
    [timetable, teachers]
  );

  // Track last synced snapshot to prevent infinite Firestore push <-> onSnapshot echo loop
  const lastSyncedJsonRef = useRef<string>('');
  const skipNextPushRef = useRef<boolean>(false);
  const hasHydratedRemoteRef = useRef<boolean>(false);

  // Persist locally & push to Firebase Firestore ONLY when local state genuinely changed
  useEffect(() => {
    const payload = {
      teachers,
      requirements,
      schoolSettings,
      timetable,
      substitutions,
      isInchargeMode: isInchargeUnlocked,
    };
    const serialized = JSON.stringify(payload);

    if (skipNextPushRef.current) {
      skipNextPushRef.current = false;
      lastSyncedJsonRef.current = serialized;
      return;
    }

    // Avoid overwriting existing cloud data with default DEMO data on first mount
    if (!hasHydratedRemoteRef.current && !saved?.timetable) {
      return;
    }

    if (serialized === lastSyncedJsonRef.current) {
      return;
    }

    const timer = setTimeout(() => {
      lastSyncedJsonRef.current = serialized;
      setActiveSchoolId(schoolId);
      pushCloudSection('timetableState', payload, schoolId);
    }, 600);
    return () => clearTimeout(timer);
  }, [teachers, requirements, schoolSettings, timetable, substitutions, isInchargeUnlocked, schoolId]);

  // Listen for real-time Firestore updates from other devices
  useEffect(() => {
    setActiveSchoolId(schoolId);
    const unsub = subscribeCloudSection('timetableState', (remote: any) => {
      hasHydratedRemoteRef.current = true;
      if (!remote) return;
      const cleanTeachers: Teacher[] = remote.teachers || teachers;
      const cleanTimetable = remote.timetable ? sanitizeTimetable(remote.timetable, cleanTeachers) : undefined;
      const remoteNormalized = {
        teachers: remote.teachers,
        requirements: remote.requirements,
        schoolSettings: remote.schoolSettings,
        timetable: cleanTimetable,
        substitutions: remote.substitutions,
        isInchargeMode: remote.isInchargeMode,
      };
      const remoteSerialized = JSON.stringify(remoteNormalized);
      if (remoteSerialized === lastSyncedJsonRef.current) {
        return; // Already in sync — do not re-render or re-push
      }
      skipNextPushRef.current = true;
      lastSyncedJsonRef.current = remoteSerialized;
      if (remote.teachers) setTeachers(remote.teachers);
      if (remote.requirements) setRequirements(remote.requirements);
      if (cleanTimetable) setTimetable(cleanTimetable);
      if (remote.substitutions) setSubstitutions(remote.substitutions);
      if (remote.schoolSettings) setSchoolSettings(remote.schoolSettings);
    }, schoolId);
    const fallbackTimer = setTimeout(() => {
      hasHydratedRemoteRef.current = true;
    }, 1500);
    return () => {
      clearTimeout(fallbackTimer);
      unsub();
    };
  }, [schoolId, setSchoolSettings]);

  // Report live stats back to Overview dashboard
  useEffect(() => {
    onStatsChange?.({
      facultyCount: teachers.length,
      substitutionsCount: substitutions.length,
      clashCount: validationIssues.filter((i) => i.type === 'ERROR').length,
      classesCount: requirements.length,
    });
  }, [teachers.length, substitutions.length, validationIssues, requirements.length, onStatsChange]);

  const guardAdmin = <T extends (...args: any[]) => void>(fn: T) => (...args: Parameters<T>) => {
    if (!isInchargeMode) {
      onToast?.('Read-Only Mode: Only the designated Timetable Incharge can edit the timetable.');
      return;
    }
    fn(...args);
  };

  const handleAutoGenerate = guardAdmin(() => {
    if (teachers.length === 0) {
      onToast?.('Add faculty members in Faculty & Load first.');
      setSubTab('teachers');
      return;
    }
    const generated = generateBaseTimetable(teachers);
    setTimetable(generated);
    onToast?.('Clash-free Master Timetable generated automatically!');
  });

  const handleUpdateCell = guardAdmin((day: Day, period: number, teacherId: string, classId: string, subject: Subject) => {
    setTimetable((prev) => {
      const next = JSON.parse(JSON.stringify(prev || createEmptyTimetable()));
      if (!next[day]) next[day] = {};
      if (!next[day][period]) next[day][period] = {};
      next[day][period][teacherId] = { classId, subject, teacherId };
      return next;
    });
  });

  const handleClearCell = guardAdmin((day: Day, period: number, teacherId: string) => {
    setTimetable((prev) => {
      const next = JSON.parse(JSON.stringify(prev || createEmptyTimetable()));
      if (next[day]?.[period]?.[teacherId]) delete next[day][period][teacherId];
      return next;
    });
  });

  const handleClearClass = guardAdmin((classId: string) => {
    setTimetable((prev) => {
      const next = JSON.parse(JSON.stringify(prev || createEmptyTimetable()));
      DAYS.forEach((d) =>
        PERIODS.forEach((p) => {
          Object.keys(next[d]?.[p] || {}).forEach((tId) => {
            if (next[d][p][tId].classId === classId) delete next[d][p][tId];
          });
        })
      );
      return next;
    });
  });

  const handleClearTeacherSchedule = guardAdmin((teacherId: string) => {
    setTimetable((prev) => {
      const next = JSON.parse(JSON.stringify(prev || createEmptyTimetable()));
      DAYS.forEach((d) =>
        PERIODS.forEach((p) => {
          if (next[d]?.[p]?.[teacherId]) delete next[d][p][teacherId];
        })
      );
      return next;
    });
  });

  const handleAddTeacher = guardAdmin((t: Teacher) => {
    setTeachers((prev) => [...prev, t]);
    onToast?.(`Added faculty member: ${t.name}`);
  });

  const handleUpdateTeacher = guardAdmin((u: Teacher) => {
    setTeachers((prev) => prev.map((t) => (t.id === u.id ? u : t)));
    onToast?.(`Updated faculty member: ${u.name}`);
  });

  const handleDeleteTeacher = guardAdmin((teacherId: string) => {
    setTeachers((prev) => prev.filter((t) => t.id !== teacherId));
    setTimetable((prev) => {
      const next = JSON.parse(JSON.stringify(prev || createEmptyTimetable()));
      DAYS.forEach((d) =>
        PERIODS.forEach((p) => {
          if (next[d]?.[p]?.[teacherId]) delete next[d][p][teacherId];
        })
      );
      return next;
    });
    setSubstitutions((prev) =>
      prev.filter((s) => s.absentTeacherId !== teacherId && s.substituteTeacherId !== teacherId)
    );
    onToast?.('Removed faculty member and cleared their timetable slots.');
  });

  const handleUpdateRequirement = guardAdmin((classId: string, subject: Subject, periods: number) => {
    setRequirements((prev) =>
      prev.map((req) => {
        if (req.classId !== classId) return req;
        const exists = req.requirements.find((r) => r.subject === subject);
        if (exists) {
          return {
            ...req,
            requirements: req.requirements.map((r) =>
              r.subject === subject ? { ...r, periodsPerWeek: periods } : r
            ),
          };
        }
        return { ...req, requirements: [...req.requirements, { subject, periodsPerWeek: periods }] };
      })
    );
  });

  const handleAddSubstitution = guardAdmin((s: Substitution) => {
    setSubstitutions((prev) => [...prev, s]);
  });

  const handleUpdateSubstitution = guardAdmin((id: string, u: Partial<Substitution>) => {
    setSubstitutions((prev) => prev.map((s) => (s.id === id ? { ...s, ...u } : s)));
  });

  const handleRemoveSubstitution = guardAdmin((id: string) => {
    setSubstitutions((prev) => prev.filter((s) => s.id !== id));
  });

  const handleExportBackup = () => {
    const payload = {
      teachers,
      requirements,
      schoolSettings,
      timetable,
      substitutions,
      exportedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `AmaREduDesk_Timetable_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onToast?.('Timetable JSON backup downloaded!');
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(String(ev.target?.result || '{}'));
        const nextTeachers: Teacher[] = parsed.teachers || teachers;
        const nextReqs: ClassRequirement[] = parsed.requirements || requirements;
        const nextSubs: Substitution[] = parsed.substitutions || [];
        const nextSettings: SchoolSettings = parsed.schoolSettings || schoolSettings;
        const nextTimetable = parsed.timetable ? sanitizeTimetable(parsed.timetable, nextTeachers) : timetable;

        hasHydratedRemoteRef.current = true;
        skipNextPushRef.current = false;
        setTeachers(nextTeachers);
        setRequirements(nextReqs);
        setTimetable(nextTimetable);
        setSubstitutions(nextSubs);
        if (parsed.schoolSettings) setSchoolSettings(nextSettings);

        const cleanPayload = {
          teachers: nextTeachers,
          requirements: nextReqs,
          schoolSettings: nextSettings,
          timetable: nextTimetable,
          substitutions: nextSubs,
          isInchargeMode: isInchargeUnlocked,
        };
        lastSyncedJsonRef.current = JSON.stringify(cleanPayload);
        setActiveSchoolId(schoolId);
        pushCloudSection('timetableState', cleanPayload, schoolId);
        onToast?.('Existing SmartEduDesk Timetable backup restored & synced cleanly!');
      } catch {
        onToast?.('Invalid JSON backup file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const errorCount = validationIssues.filter((i) => i.type === 'ERROR').length;

  return (
    <div className="space-y-5">
      {/* Top Action & Sub-Navigation Bar */}
      <div className="no-print bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-indigo-100 text-indigo-700 dark:bg-indigo-900/50 dark:text-indigo-300">
              <Sparkles size={13} /> SmartEduDesk Timetable Engine
            </span>
            {errorCount === 0 ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
                <CheckCircle2 size={13} /> 0 Clashes
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300">
                <AlertTriangle size={13} /> {errorCount} Clash{errorCount > 1 ? 'es' : ''}
              </span>
            )}
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
                isInchargeMode
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
              }`}
            >
              {isInchargeMode ? <Unlock size={12} /> : <Lock size={12} />}
              {isInchargeMode ? 'Timetable Incharge Active' : 'Read-Only (Timetable Incharge Only)'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canManageTimetable && (
              <>
                <button
                  onClick={handleAutoGenerate}
                  disabled={!isInchargeMode}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-bold shadow-sm transition"
                >
                  <Wand2 size={14} /> Auto-Generate
                </button>
                <button
                  onClick={() => setIsInchargeUnlocked((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                >
                  {isInchargeUnlocked ? <Lock size={14} /> : <Unlock size={14} />}
                  {isInchargeUnlocked ? 'Lock' : 'Unlock'}
                </button>
                <button
                  onClick={() => backupInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                  title="Restore JSON backup from your previous Timetable app"
                >
                  <Upload size={14} /> Import JSON
                </button>
                <input
                  ref={backupInputRef}
                  type="file"
                  accept=".json"
                  onChange={handleImportBackup}
                  className="hidden"
                />
              </>
            )}
            <button
              onClick={handleExportBackup}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800 transition"
            >
              <Download size={14} /> Backup JSON
            </button>
            <button
              onClick={() => triggerPrint({ tab: subTab, title: `AmaREduDesk - ${subTab.toUpperCase()}` })}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-xs font-bold hover:opacity-90 transition"
            >
              <FileDown size={14} /> Print / PDF
            </button>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          {SUB_TABS.map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setSubTab(t.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                  active
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <Icon size={15} />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Timetable Sub-Module */}
      <ErrorBoundary key={subTab}>
        {subTab === 'master' && (
          <MasterTableView
            teachers={teachers}
            timetable={timetable}
            validationIssues={validationIssues}
            onUpdateCell={handleUpdateCell}
            onClearCell={handleClearCell}
            onClearClass={handleClearClass}
            onClearTeacherSchedule={handleClearTeacherSchedule}
            isInchargeMode={isInchargeMode}
          />
        )}
        {subTab === 'adjustment' && (
          <AdjustmentPanel
            teachers={teachers}
            timetable={timetable}
            substitutions={substitutions}
            onAddSubstitution={handleAddSubstitution}
            onUpdateSubstitution={handleUpdateSubstitution}
            onRemoveSubstitution={handleRemoveSubstitution}
            isInchargeMode={isInchargeMode}
          />
        )}
        {subTab === 'teachers' && (
          <TeachersListView
            teachers={teachers}
            onAddTeacher={handleAddTeacher}
            onUpdateTeacher={handleUpdateTeacher}
            onDeleteTeacher={handleDeleteTeacher}
            timetable={timetable}
            substitutions={substitutions}
            isInchargeMode={isInchargeMode}
          />
        )}
        {subTab === 'classes' && (
          <ClassesView
            requirements={requirements}
            teachers={teachers}
            timetable={timetable}
            schoolSettings={schoolSettings}
            onUpdateRequirement={handleUpdateRequirement}
            isInchargeMode={isInchargeMode}
          />
        )}
        {subTab === 'slips' && (
          <SlipsView
            teachers={teachers}
            timetable={timetable}
            schoolSettings={schoolSettings}
          />
        )}
        {subTab === 'settings' && (
          <SettingsView
            schoolSettings={schoolSettings}
            setSchoolSettings={setSchoolSettings}
            isInchargeMode={isInchargeMode}
            onToggleInchargeMode={canManageTimetable ? () => setIsInchargeUnlocked((v) => !v) : undefined}
            currentUser={{ ...currentUser, role: canManageTimetable ? 'incharge' : 'teacher' }}
          />
        )}
      </ErrorBoundary>

      <IosPrintModal />
    </div>
  );
};

export default TimetableWorkspace;
