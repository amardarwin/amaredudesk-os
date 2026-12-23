import React, { useState, useMemo, useEffect } from 'react';
import { Teacher, MasterTimetable, Day, Substitution, Subject, TimetableEntry, BreakDuty } from '../types';
import { findSmartSubstitute, calculateConsecutiveStreak, isTeacherBusy, validateAdjustmentAssignment } from '../services/timetableLogic';
import { DAYS, PERIODS } from '../constants';
import { UserMinus, CheckCircle2, AlertCircle, FileText, Printer, ShieldCheck, MousePointer2, Plus, ListChecks, UserCog, UserCheck, FileDown, GraduationCap, Trash2, Lock, AlertTriangle, LayoutGrid, Clock, X } from 'lucide-react';
import { triggerPrint } from '../utils/printHelper';
import { exportAdjustmentGridPdf, exportAdjustmentSlipsPdf, PaperSize, PageOrientation, PrintColorMode, GridCellMeta } from '../../utils/pdfPrintEngine';

type LeaveType = 'full' | '1/3-morning' | '1/3-evening' | 'half-am' | 'half-pm';
type AbsenceReason = 'leave' | 'duty';
const ABSENCE_REASON_LABELS: Record<AbsenceReason, string> = { 'leave': 'On Leave', 'duty': 'On Duty' };
const ABSENCE_REASON_SHORT: Record<AbsenceReason, string> = { 'leave': 'Leave', 'duty': 'Duty' };
const LEAVE_LABELS: Record<LeaveType, string> = {
  'full': 'Full Day',
  '1/3-morning': '1/3 Morning (P1-3)',
  '1/3-evening': '1/3 Evening (P6-8)',
  'half-am': 'First Half (P1-4)',
  'half-pm': 'Second Half (P5-8)',
};
const LEAVE_PERIODS: Record<LeaveType, number[]> = {
  'full': [1, 2, 3, 4, 5, 6, 7, 8],
  '1/3-morning': [1, 2, 3],
  '1/3-evening': [6, 7, 8],
  'half-am': [1, 2, 3, 4],
  'half-pm': [5, 6, 7, 8],
};
const LEAVE_SHORT: Record<LeaveType, string> = {
  'full': 'Full',
  '1/3-morning': '⅓ AM',
  '1/3-evening': '⅓ PM',
  'half-am': '½ AM',
  'half-pm': '½ PM',
};

const getDisplayDesignation = (teacher?: Teacher | null) => {
  if (!teacher || !teacher.name) return null;
  const rankKeywords = ['HM', 'Principal', 'Head Master', 'Head Mistress'];
  const nameUpper = (teacher.name || '').toUpperCase();
  const desig = (teacher.designation || '').toUpperCase();
  if (rankKeywords.some(k => nameUpper.includes(k.toUpperCase())) && ['MASTER', 'MISTRESS', 'HM', 'PRINCIPAL', 'HEAD MASTER', 'HEAD MISTRESS'].includes(desig)) return null;
  return teacher.designation || null;
};

interface AdjustmentPanelProps {
  teachers: Teacher[]; timetable: MasterTimetable; substitutions: Substitution[];
  onAddSubstitution: (sub: Substitution) => void;
  onUpdateSubstitution?: (subId: string, updates: Partial<Substitution>) => void;
  onRemoveSubstitution?: (subId: string) => void; isInchargeMode?: boolean;
}

const AdjustmentPanel: React.FC<AdjustmentPanelProps> = ({ teachers, timetable, substitutions, onAddSubstitution, onUpdateSubstitution, onRemoveSubstitution, isInchargeMode = false }) => {
  const [absentTeachers, setAbsentTeachers] = useState<Record<string, LeaveType>>({});
  const [absenceReasons, setAbsenceReasons] = useState<Record<string, AbsenceReason>>({});
  const absentTeacherIds = Object.keys(absentTeachers);
  const [showAbsentDropdown, setShowAbsentDropdown] = useState(false);
  const [selectedDay, setSelectedDay] = useState<Day>(DAYS[0] as Day);
  const [showManual, setShowManual] = useState(false);
  const [manualPeriod, setManualPeriod] = useState<number>(1);
  const [manualSubstituteId, setManualSubstituteId] = useState('');
  const [manualClassId, setManualClassId] = useState<string>('');
  const [manualAbsentId, setManualAbsentId] = useState<string>('');
  const [validationWarning, setValidationWarning] = useState<string>('');
  const [printMode, setPrintMode] = useState<'slips' | 'grid'>(() => {
    if (typeof window !== 'undefined') {
      const mode = new URLSearchParams(window.location.search).get('mode');
      if (mode === 'grid' || mode === 'slips') return mode;
    }
    return 'slips';
  });
  const [showPreview, setShowPreview] = useState<'grid' | 'slips' | null>(null);
  const [pdfPaperSize, setPdfPaperSize] = useState<PaperSize>('a4');
  const [pdfOrientation, setPdfOrientation] = useState<PageOrientation>('landscape');
  const [pdfColorMode, setPdfColorMode] = useState<PrintColorMode>('color');

  const handleSaveOnePagePdf = (mode: 'grid' | 'slips') => {
    const dateLabel = new Date().toLocaleDateString('en-GB');
    const onLeave = absentTeacherIds.filter(id => (absenceReasons[id] || 'leave') === 'leave');
    const onDuty = absentTeacherIds.filter(id => (absenceReasons[id] || 'leave') === 'duty');
    const footerLines: string[] = [];
    if (onLeave.length > 0) {
      footerLines.push('ON LEAVE: ' + onLeave.map(id => {
        const t = teachers.find(x => x.id === id);
        return t ? `${t.name} (${LEAVE_SHORT[absentTeachers[id]] || absentTeachers[id]})` : '';
      }).filter(Boolean).join(', '));
    }
    if (onDuty.length > 0) {
      footerLines.push('ON DUTY: ' + onDuty.map(id => {
        const t = teachers.find(x => x.id === id);
        return t ? `${t.name} (${LEAVE_SHORT[absentTeachers[id]] || absentTeachers[id]})` : '';
      }).filter(Boolean).join(', '));
    }
    if (breakDuties.length > 0) {
      footerLines.push('BREAK DUTIES: ' + breakDuties.map(bd => `${bd.dutyName} (${teachers.find(t => t.id === bd.teacherId)?.name || '—'})`).join(', '));
    }

    if (mode === 'slips') {
      const daySubs = substitutions.filter(s => s.day === selectedDay);
      exportAdjustmentSlipsPdf({
        schoolTitle: 'AmaREduDesk OS — School Timetable',
        dayLabel: selectedDay,
        dateLabel,
        headers: ['Period', 'Class', 'Subject', 'Substitute Teacher', 'Absent / Note'],
        rows: daySubs.map(s => [
          `P${s.period}`,
          s.classId,
          String(s.originalSubject),
          teachers.find(t => t.id === s.substituteTeacherId)?.name || s.substituteTeacherId,
          s.reason || (teachers.find(t => t.id === s.absentTeacherId)?.name || '—'),
        ]),
        footerLines,
        paperSize: pdfPaperSize,
        orientation: pdfOrientation,
        colorMode: pdfColorMode,
      });
      return;
    }

    // Grid Mode — Full 1-Page Auto-Fit Vector PDF
    const headers: string[] = ['TEACHER'];
    if (hasAnyZeroDuty) headers.push('P0');
    activePeriods.forEach(p => headers.push(mindfulnessMode && p === 1 ? 'P1 (MIND)' : `P${p}`));

    const daySubs = substitutions.filter(s => s.day === selectedDay);
    const rows = teachers.map(teacher => {
      const isTeacherAbsent = Boolean(absentTeachers[teacher.id]);
      const leaveShort = absentTeachers[teacher.id] ? (LEAVE_SHORT[absentTeachers[teacher.id]] || absentTeachers[teacher.id]) : '';
      const reasonTag = (absenceReasons[teacher.id] || 'leave') === 'duty' ? 'Duty' : 'Leave';
      const teacherLabel = isTeacherAbsent ? `${teacher.name}\n(${reasonTag}: ${leaveShort})` : teacher.name;

      const cells: GridCellMeta[] = [];
      if (hasAnyZeroDuty) {
        const zd = (zeroDuties[teacher.id] || '').trim();
        cells.push({ text: zd || '—', kind: zd ? 'zero' : 'empty' });
      }

      const teacherSubs = daySubs.filter(s => s.substituteTeacherId === teacher.id);
      activePeriods.forEach(p => {
        const isAbsentP = isAbsentForPeriod(teacher.id, p);
        const isFreedReg = Boolean(deletedRegularKeys[`${selectedDay}|${p}|${teacher.id}`]);
        const regularEntry = isFreedReg ? undefined : adjustedTimetable?.[selectedDay]?.[p]?.[teacher.id];
        const periodSubs = teacherSubs.filter(s => s.period === p);

        if (isAbsentP) {
          const isDuty = (absenceReasons[teacher.id] || 'leave') === 'duty';
          const origReg = adjustedTimetable?.[selectedDay]?.[p]?.[teacher.id];
          if (origReg) {
            const coveredBy = daySubs.find(s => s.absentTeacherId === teacher.id && s.period === p);
            const covName = coveredBy ? (teachers.find(t => t.id === coveredBy.substituteTeacherId)?.name.split(' ')[0] || '') : '';
            cells.push({
              text: `${origReg.classId} ${origReg.subject}${covName ? `\n-> ${covName}` : ''}`,
              kind: isDuty ? 'duty' : 'leave',
              strikethrough: true,
            });
          } else {
            cells.push({ text: isDuty ? 'DUTY' : 'LEAVE', kind: isDuty ? 'duty' : 'leave' });
          }
          return;
        }

        if (periodSubs.length > 0) {
          const isMindfulness = mindfulnessMode && p === 1;
          const isInterchange = periodSubs.some(s => s.kind === 'interchange');
          const isDual = periodSubs.some(s => s.kind === 'dual') || (Boolean(regularEntry) && periodSubs.length > 0) || periodSubs.length > 1;
          const lines: string[] = [];
          if (regularEntry) lines.push(`${regularEntry.classId} ${regularEntry.subject}`);
          periodSubs.forEach(sub => {
            const tag = isDual ? '[DUAL]' : (sub.kind === 'interchange' ? '[INT]' : (isMindfulness ? '[MIND]' : '[ADJ]'));
            lines.push(`${sub.classId} ${isMindfulness ? 'Mindfulness' : sub.originalSubject} ${tag}`);
          });
          cells.push({
            text: lines.join('\n'),
            kind: isDual ? 'dual' : (isInterchange ? 'interchange' : (isMindfulness ? 'mindfulness' : 'adjusted')),
          });
        } else if (regularEntry) {
          cells.push({ text: `${regularEntry.classId}\n${regularEntry.subject}`, kind: 'regular' });
        } else {
          cells.push({ text: '—', kind: 'empty' });
        }
      });

      return { teacherLabel, cells };
    });

    exportAdjustmentGridPdf({
      schoolTitle: 'AmaREduDesk OS — School Timetable',
      dayLabel: selectedDay,
      dateLabel,
      headers,
      rows,
      footerLines,
      paperSize: pdfPaperSize,
      orientation: pdfOrientation,
      colorMode: pdfColorMode,
    });
  };

  // 🧘 Mindfulness Activity Mode
  const [mindfulnessMode, setMindfulnessMode] = useState(() => {
    try {
      return localStorage.getItem('smartedu_mindfulness_mode') === 'true';
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem('smartedu_mindfulness_mode', String(mindfulnessMode));
    } catch {
      // Storage unavailable or restricted
    }
  }, [mindfulnessMode]);

  const activePeriods = useMemo(() => mindfulnessMode ? [1, 2, 3, 4, 5, 6, 7, 8, 9] : PERIODS, [mindfulnessMode]);

  // Shifted timetable: when mindfulness ON, master P1-8 → adjustment P2-9, P1 = empty (mindfulness)
  const adjustedTimetable = useMemo(() => {
    if (!mindfulnessMode) return timetable || ({} as MasterTimetable);
    const shifted = {} as MasterTimetable;
    DAYS.forEach(day => {
      shifted[day] = {};
      shifted[day][1] = {};
      PERIODS.forEach(p => { shifted[day][p + 1] = timetable?.[day]?.[p] || {}; });
    });
    return shifted;
  }, [mindfulnessMode, timetable]);

  const getActiveLeavePeriods = (leaveType: LeaveType): number[] => {
    if (!mindfulnessMode) return LEAVE_PERIODS[leaveType];
    return ({
      'full': [1, 2, 3, 4, 5, 6, 7, 8, 9],
      '1/3-morning': [1, 2, 3],
      '1/3-evening': [7, 8, 9],
      'half-am': [1, 2, 3, 4, 5],
      'half-pm': [6, 7, 8, 9],
    } as Record<LeaveType, number[]>)[leaveType];
  };

  const activeLeaveLabels: Record<LeaveType, string> = mindfulnessMode ? {
    'full': 'Full Day',
    '1/3-morning': '1/3 Morning (P1-3)',
    '1/3-evening': '1/3 Evening (P7-9)',
    'half-am': 'First Half (P1-5)',
    'half-pm': 'Second Half (P6-9)',
  } : LEAVE_LABELS;

  const [mindfulnessDraft, setMindfulnessDraft] = useState<Record<string, string>>({});

  // ⚡ Emergency Dual-Class Mode (allows 2 classes per teacher in the same period when <5 teachers present)
  const [dualClassMode, setDualClassMode] = useState(false);

  // 0️⃣ Zero Period (P0) Duty (Conditional Print: prints ONLY when at least 1 P0 duty is assigned)
  const [showZeroPeriod, setShowZeroPeriod] = useState(false);
  const [zeroDuties, setZeroDuties] = useState<Record<string, string>>({});
  const [zeroTeacherId, setZeroTeacherId] = useState('');
  const [zeroDutyText, setZeroDutyText] = useState('');
  const hasAnyZeroDuty = useMemo(() => Object.values(zeroDuties).some(v => v && v.trim().length > 0), [zeroDuties]);

  // ☕ Manual Break / Recess Duties (typed duty name + teacher dropdown)
  const [breakDuties, setBreakDuties] = useState<BreakDuty[]>([]);
  const [breakDutyName, setBreakDutyName] = useState('');
  const [breakDutyTeacherId, setBreakDutyTeacherId] = useState('');

  // 🔄 Period Interchange (Swap) + Delete Regular Period (for present teachers)
  const [showInterchange, setShowInterchange] = useState(false);
  const [intPeriod, setIntPeriod] = useState<number>(1);
  const [intTeacherA, setIntTeacherA] = useState('');
  const [intTeacherB, setIntTeacherB] = useState('');
  const [deletedRegularKeys, setDeletedRegularKeys] = useState<Record<string, boolean>>({}); // key: `${day}|${period}|${teacherId}`

  const handleAssignZeroDuty = () => {
    if (!isInchargeMode || !zeroTeacherId || !zeroDutyText.trim()) return;
    setZeroDuties(prev => ({ ...prev, [zeroTeacherId]: zeroDutyText.trim() }));
    setZeroDutyText('');
  };

  const handleRemoveZeroDuty = (tid: string) => {
    if (!isInchargeMode) return;
    setZeroDuties(prev => { const next = { ...prev }; delete next[tid]; return next; });
  };

  const handleAddBreakDuty = () => {
    if (!isInchargeMode || !breakDutyName.trim() || !breakDutyTeacherId) return;
    setBreakDuties(prev => [...prev, { id: `bd-${Date.now()}`, dutyName: breakDutyName.trim(), teacherId: breakDutyTeacherId }]);
    setBreakDutyName('');
  };

  const handleRemoveBreakDuty = (id: string) => {
    if (!isInchargeMode) return;
    setBreakDuties(prev => prev.filter(d => d.id !== id));
  };

  const handleInterchangePeriods = () => {
    if (!isInchargeMode) return;
    if (!intTeacherA || !intTeacherB || intTeacherA === intTeacherB) {
      alert('Please select two different present teachers to interchange.');
      return;
    }
    if (isAbsentForPeriod(intTeacherA, intPeriod) || isAbsentForPeriod(intTeacherB, intPeriod)) {
      alert('Both teachers must be present in this period to interchange.');
      return;
    }
    const entryA = adjustedTimetable?.[selectedDay]?.[intPeriod]?.[intTeacherA];
    const entryB = adjustedTimetable?.[selectedDay]?.[intPeriod]?.[intTeacherB];
    if (!entryA && !entryB) {
      alert('Both selected teachers are free in this period — nothing to interchange.');
      return;
    }
    const nameA = teachers.find(t => t.id === intTeacherA)?.name || 'Teacher A';
    const nameB = teachers.find(t => t.id === intTeacherB)?.name || 'Teacher B';
    const ts = Date.now();
    // Free original regular entries so they don't duplicate
    setDeletedRegularKeys(prev => ({
      ...prev,
      [`${selectedDay}|${intPeriod}|${intTeacherA}`]: true,
      [`${selectedDay}|${intPeriod}|${intTeacherB}`]: true,
    }));
    // Swap: Teacher B gets A's class, Teacher A gets B's class
    if (entryA) {
      onAddSubstitution({
        id: `int-${ts}-a`,
        date: new Date().toLocaleDateString(),
        day: selectedDay,
        absentTeacherId: intTeacherA,
        period: intPeriod,
        classId: entryA.classId,
        originalSubject: entryA.subject,
        substituteTeacherId: intTeacherB,
        reason: `Interchange with ${nameA}`,
        isOverride: true,
        kind: 'interchange',
      });
    }
    if (entryB) {
      onAddSubstitution({
        id: `int-${ts}-b`,
        date: new Date().toLocaleDateString(),
        day: selectedDay,
        absentTeacherId: intTeacherB,
        period: intPeriod,
        classId: entryB.classId,
        originalSubject: entryB.subject,
        substituteTeacherId: intTeacherA,
        reason: `Interchange with ${nameB}`,
        isOverride: true,
        kind: 'interchange',
      });
    }
    alert(`🔄 Interchanged P${intPeriod} between ${nameA} and ${nameB}!`);
  };

  const handleDeleteRegularPeriod = () => {
    if (!isInchargeMode || !intTeacherA) {
      alert('Select a teacher and period to delete/free.');
      return;
    }
    const key = `${selectedDay}|${intPeriod}|${intTeacherA}`;
    setDeletedRegularKeys(prev => ({ ...prev, [key]: true }));
    // Also remove any interchange/manual subs for this teacher in this period
    substitutions
      .filter(s => s.day === selectedDay && s.period === intPeriod && s.substituteTeacherId === intTeacherA)
      .forEach(s => onRemoveSubstitution?.(s.id));
  };

  const handleRestoreRegularPeriod = (key: string) => {
    if (!isInchargeMode) return;
    setDeletedRegularKeys(prev => { const next = { ...prev }; delete next[key]; return next; });
  };

  const availableClasses = ['6th', '7th', '8th', '9th', '10th', 'Level 1', 'Level 2', 'Level 3', 'Special Duty'];

  // Helper: check if a teacher is absent for a given period
  const isAbsentForPeriod = (teacherId: string, period: number): boolean => {
    const leaveType = absentTeachers[teacherId];
    if (!leaveType) return false;
    return getActiveLeavePeriods(leaveType).includes(period);
  };

  // Auto-select the first absent teacher for manual mode when list changes
  useEffect(() => {
    if (absentTeacherIds.length > 0 && !absentTeacherIds.includes(manualAbsentId)) {
      setManualAbsentId(absentTeacherIds[0]);
    } else if (absentTeacherIds.length === 0) {
      setManualAbsentId('');
    }
  }, [absentTeacherIds]);

  useEffect(() => {
    if (manualAbsentId && manualPeriod) {
      const entry = adjustedTimetable[selectedDay]?.[manualPeriod]?.[manualAbsentId];
      setManualClassId(entry ? entry.classId : (mindfulnessMode && manualPeriod === 1 ? '' : 'Special Duty'));
    }
    setValidationWarning('');
  }, [manualAbsentId, manualPeriod, selectedDay, adjustedTimetable, mindfulnessMode]);

  useEffect(() => {
    if (!manualSubstituteId || !manualPeriod) { setValidationWarning(''); return; }
    const check = validateAdjustmentAssignment(manualSubstituteId, selectedDay, manualPeriod, adjustedTimetable, teachers, substitutions);
    if (!check.allowed) {
      if (dualClassMode) {
        const hasReg = Boolean(adjustedTimetable[selectedDay]?.[manualPeriod]?.[manualSubstituteId]) && !deletedRegularKeys[`${selectedDay}|${manualPeriod}|${manualSubstituteId}`];
        const subCount = substitutions.filter(s => s.day === selectedDay && s.period === manualPeriod && s.substituteTeacherId === manualSubstituteId).length;
        if ((hasReg ? 1 : 0) + subCount < 2) {
          setValidationWarning(`⚡ Emergency Dual-Class Mode: This teacher will take 2 classes in P${manualPeriod}.`);
          return;
        }
        setValidationWarning(`❌ Max 2 classes reached for this teacher in P${manualPeriod}.`);
        return;
      }
      setValidationWarning(`❌ ${check.errors.join(' | ')}`);
    } else if (check.warnings.length) {
      setValidationWarning(`⚠️ ${check.warnings.join(' | ')}`);
    } else {
      setValidationWarning('');
    }
  }, [manualSubstituteId, manualPeriod, selectedDay, adjustedTimetable, teachers, substitutions, dualClassMode, deletedRegularKeys]);

  const availableSubstitutes = useMemo(() => {
    if (!manualPeriod) return [];
    return teachers.filter(t => {
      if (isAbsentForPeriod(t.id, manualPeriod)) return false;
      if (dualClassMode) {
        const hasReg = Boolean(adjustedTimetable[selectedDay]?.[manualPeriod]?.[t.id]) && !deletedRegularKeys[`${selectedDay}|${manualPeriod}|${t.id}`];
        const subCount = substitutions.filter(s => s.day === selectedDay && s.period === manualPeriod && s.substituteTeacherId === t.id).length;
        return (hasReg ? 1 : 0) + subCount < 2;
      }
      return !isTeacherBusy(t.id, selectedDay, manualPeriod, adjustedTimetable, substitutions);
    });
  }, [teachers, absentTeachers, manualPeriod, selectedDay, adjustedTimetable, substitutions]);

  const toggleAbsentTeacher = (id: string) => {
    setAbsentTeachers(prev => {
      const copy = { ...prev };
      if (copy[id]) {
        delete copy[id];
        setAbsenceReasons(r => { const rc = { ...r }; delete rc[id]; return rc; });
      } else {
        copy[id] = 'full';
        setAbsenceReasons(r => ({ ...r, [id]: 'leave' }));
      }
      return copy;
    });
  };

  const setLeaveType = (id: string, type: LeaveType) => {
    setAbsentTeachers(prev => ({ ...prev, [id]: type }));
  };

  const setAbsenceReason = (id: string, reason: AbsenceReason) => {
    setAbsenceReasons(prev => ({ ...prev, [id]: reason }));
  };

  const handleMarkAbsent = () => {
    if (!isInchargeMode || absentTeacherIds.length === 0) return;
    let totalFound = 0, totalBlocked = 0; const allBlockedPeriods: string[] = [];

    // Collect all substitutions that will be generated across all absent teachers
    // so that findSmartSubstitute can consider them
    let runningSubstitutions = [...substitutions];

    // 🔄 CONFLICT DETECTION: If a teacher who was previously assigned as a substitute
    // is NOW marked absent for certain periods, remove those conflicted substitutions
    // so they can be re-generated with a different available teacher.
    // This handles the scenario where adjustments are done in the morning, and later
    // a teacher takes half-day / one-third / full-day leave during school hours.
    const conflictedSubs = runningSubstitutions.filter(s =>
      s.day === selectedDay && isAbsentForPeriod(s.substituteTeacherId, s.period)
    );
    let totalReassigned = 0;
    if (conflictedSubs.length > 0) {
      // Remove conflicted subs — they'll be re-generated in the loop below
      conflictedSubs.forEach(s => onRemoveSubstitution?.(s.id));
      runningSubstitutions = runningSubstitutions.filter(s =>
        !conflictedSubs.some(cs => cs.id === s.id)
      );
    }

    for (const absentId of absentTeacherIds) {
      const absentTeacher = teachers.find(t => t.id === absentId);
      let foundCount = 0, blockedCount = 0; const blockedPeriods: string[] = [];

      const leaveType = absentTeachers[absentId];
      const absentPeriods = getActiveLeavePeriods(leaveType || 'full');

      activePeriods.forEach(period => {
        if (mindfulnessMode && period === 1) return; // 🧘 Mindfulness is manual-only
        if (!absentPeriods.includes(period)) return; // Skip periods teacher is present
        const entry = adjustedTimetable[selectedDay]?.[period]?.[absentId];
        if (!entry) return;
        foundCount++;
        const existing = runningSubstitutions.find(s => s.absentTeacherId === absentId && s.period === period && s.day === selectedDay);
        if (existing) return;

        // Check if this period was freed up by conflict detection (counts as re-assignment)
        const wasConflicted = conflictedSubs.some(cs => cs.absentTeacherId === absentId && cs.period === period);

        // Filter out teachers who are absent for THIS period
        const filteredTeachers = teachers.filter(t => !isAbsentForPeriod(t.id, period));
        const { teacher: substitute, isViolation } = findSmartSubstitute(absentId, selectedDay, period, entry.classId, entry.subject, adjustedTimetable, filteredTeachers, runningSubstitutions);

        if (!substitute) {
          if (dualClassMode) {
            // Emergency Dual-Class Mode: allow assigning a 2nd class to a present teacher with only 1 class in this period
            const dualCandidate = filteredTeachers.find(t => {
              const hasReg = Boolean(adjustedTimetable[selectedDay]?.[period]?.[t.id]) && !deletedRegularKeys[`${selectedDay}|${period}|${t.id}`];
              const subCount = runningSubstitutions.filter(s => s.day === selectedDay && s.period === period && s.substituteTeacherId === t.id).length;
              return (hasReg ? 1 : 0) + subCount <= 1;
            });
            if (dualCandidate) {
              const dualSub: Substitution = {
                id: `dual-${Date.now()}-${absentId}-${period}`,
                date: new Date().toLocaleDateString(),
                day: selectedDay,
                absentTeacherId: absentId,
                period,
                classId: entry.classId,
                originalSubject: entry.subject,
                substituteTeacherId: dualCandidate.id,
                reason: 'Emergency Dual-Class',
                isOverride: true,
                kind: 'dual',
              };
              onAddSubstitution(dualSub);
              runningSubstitutions = [...runningSubstitutions, dualSub];
              return;
            }
          }
          blockedCount++;
          blockedPeriods.push(`P${period}${wasConflicted ? ' (re-assign failed)' : ''}`);
          return;
        }

        const check = validateAdjustmentAssignment(substitute.id, selectedDay, period, adjustedTimetable, teachers, runningSubstitutions);
        if (!check.allowed) {
          const fallback = filteredTeachers.find(t => {
            if (t.id === substitute.id || isTeacherBusy(t.id, selectedDay, period, adjustedTimetable, runningSubstitutions)) return false;
            return validateAdjustmentAssignment(t.id, selectedDay, period, adjustedTimetable, teachers, runningSubstitutions).allowed;
          });
          if (!fallback) { blockedCount++; blockedPeriods.push(`P${period} (rule violation)`); return; }
          const newSub = { id: `auto-${Date.now()}-${absentId}-${period}`, date: new Date().toLocaleDateString(), day: selectedDay, absentTeacherId: absentId, period, classId: entry.classId, originalSubject: entry.subject, substituteTeacherId: fallback.id, reason: wasConflicted ? 'Auto (re-assigned)' : 'Auto (fallback)', isOverride: false };
          onAddSubstitution(newSub);
          runningSubstitutions = [...runningSubstitutions, newSub];
          if (wasConflicted) totalReassigned++;
          return;
        }
        const newSub = { id: `auto-${Date.now()}-${absentId}-${period}`, date: new Date().toLocaleDateString(), day: selectedDay, absentTeacherId: absentId, period, classId: entry.classId, originalSubject: entry.subject, substituteTeacherId: substitute.id, reason: wasConflicted ? 'Re-assigned' : 'Leave', isOverride: isViolation };
        onAddSubstitution(newSub);
        runningSubstitutions = [...runningSubstitutions, newSub];
        if (wasConflicted) totalReassigned++;
      });

      totalFound += foundCount;
      totalBlocked += blockedCount;
      if (blockedPeriods.length > 0) allBlockedPeriods.push(`${absentTeacher?.name}: ${blockedPeriods.join(', ')}`);
      if (foundCount === 0) allBlockedPeriods.push(`${absentTeacher?.name}: No classes on ${selectedDay}`);
    }

    // Build result message
    const reassignNote = totalReassigned > 0 ? `\n🔄 ${totalReassigned} period(s) re-assigned (substitute became absent).` : '';
    const conflictNote = conflictedSubs.length > totalReassigned ? `\n⚠️ ${conflictedSubs.length - totalReassigned} conflicted slip(s) removed (could not re-assign).` : '';

    if (totalFound === 0 && allBlockedPeriods.length > 0) alert(`Note:\n${allBlockedPeriods.join('\n')}${reassignNote}${conflictNote}`);
    else if (totalBlocked > 0) alert(`✅ Slips generated for ${totalFound - totalBlocked} period(s).${reassignNote}${conflictNote}\n\n⚠️ Issues:\n${allBlockedPeriods.join('\n')}\nPlease assign manually.`);
    else if (totalFound > 0) alert(`✅ All ${totalFound} period(s) assigned successfully for ${absentTeacherIds.length} absent teacher(s).${reassignNote}${conflictNote}`);
    else if (conflictedSubs.length > 0) alert(`🔄 ${totalReassigned} conflicted period(s) re-assigned.${conflictNote}`);
  };

  const handleManualAssign = () => {
    if (!isInchargeMode) return;
    if (absentTeacherIds.length === 0) { alert("Select absent teacher(s) first."); return; }
    if (!manualAbsentId) { alert("Select which absent teacher to assign for."); return; }
    if (!manualSubstituteId || !manualPeriod || !manualClassId) { alert("Select Period, Class, and Substitute."); return; }
    // Prevent assigning a teacher who is absent for this period as substitute
    if (isAbsentForPeriod(manualSubstituteId, manualPeriod)) { alert("❌ This teacher is absent for this period! Cannot assign."); return; }

    const check = validateAdjustmentAssignment(manualSubstituteId, selectedDay, manualPeriod, adjustedTimetable, teachers, substitutions);
    let isDualAssign = false;
    if (!check.allowed) {
      if (dualClassMode) {
        const hasReg = Boolean(adjustedTimetable[selectedDay]?.[manualPeriod]?.[manualSubstituteId]) && !deletedRegularKeys[`${selectedDay}|${manualPeriod}|${manualSubstituteId}`];
        const subCount = substitutions.filter(s => s.day === selectedDay && s.period === manualPeriod && s.substituteTeacherId === manualSubstituteId).length;
        if ((hasReg ? 1 : 0) + subCount < 2) {
          isDualAssign = true;
        } else {
          alert(`❌ Even in Emergency Dual-Class Mode, a teacher cannot take more than 2 classes in P${manualPeriod}.`);
          return;
        }
      } else {
        alert(`❌ Cannot Assign:\n\n${check.errors.join('\n')}\n\nTip: Enable "Emergency Dual-Class Mode" if staff < 5.`);
        return;
      }
    }
    // Warnings are shown visually on screen — manual override proceeds directly

    const entry = adjustedTimetable[selectedDay]?.[manualPeriod]?.[manualAbsentId];
    const existingIndex = substitutions.findIndex(s => s.absentTeacherId === manualAbsentId && s.period === manualPeriod && s.day === selectedDay);

    if (existingIndex !== -1) {
      onUpdateSubstitution?.(substitutions[existingIndex].id, { substituteTeacherId: manualSubstituteId, classId: manualClassId, reason: isDualAssign ? 'Emergency Dual-Class (Manual)' : 'Manual Override (Updated)', isOverride: true, kind: isDualAssign ? 'dual' : 'adjustment' });
    } else {
      onAddSubstitution({ id: `manual-${Date.now()}`, date: new Date().toLocaleDateString(), day: selectedDay, absentTeacherId: manualAbsentId, period: manualPeriod, classId: manualClassId, originalSubject: (mindfulnessMode && manualPeriod === 1) ? 'Free Period' as Subject : (entry?.subject || 'Free Period' as Subject), substituteTeacherId: manualSubstituteId, reason: isDualAssign ? 'Emergency Dual-Class' : ((mindfulnessMode && manualPeriod === 1) ? 'Mindfulness Duty' : 'Manual Override'), isOverride: true, kind: isDualAssign ? 'dual' : 'adjustment' });
    }
    setManualSubstituteId(''); setValidationWarning('');
  };

  // 🧘 Mindfulness Period 1 — Manual Assignment Handler
  const handleMindfulnessAssign = (classId: string) => {
    if (!isInchargeMode) return;
    const teacherId = mindfulnessDraft[classId];
    if (!teacherId) { alert('Select a teacher first.'); return; }
    const incharge = teachers.find(t => t.classInchargeOf === classId);
    const existing = substitutions.find(s => s.period === 1 && s.classId === classId && s.day === selectedDay);
    if (existing) {
      onUpdateSubstitution?.(existing.id, { substituteTeacherId: teacherId, reason: 'Mindfulness Duty' });
    } else {
      onAddSubstitution({
        id: `mindfulness-${Date.now()}-${classId}`,
        date: new Date().toLocaleDateString(),
        day: selectedDay,
        absentTeacherId: incharge?.id || `mindfulness-${classId}`,
        period: 1,
        classId,
        originalSubject: 'Free Period' as Subject,
        substituteTeacherId: teacherId,
        reason: 'Mindfulness Duty',
        isOverride: false,
      });
    }
    setMindfulnessDraft(prev => { const next = { ...prev }; delete next[classId]; return next; });
  };

  const getWorkloadDots = (teacherId: string, day: Day, period: number) => {
    const streak = calculateConsecutiveStreak(teacherId, day, period, adjustedTimetable, substitutions);
    return (
      <div className="flex gap-1 mt-1">
        {[1, 2, 3].map(i => <div key={i} className={`w-2 h-2 rounded-full ${streak >= i ? (i === 3 ? 'bg-red-500' : i === 2 ? 'bg-yellow-500' : 'bg-green-500') : 'bg-gray-200 dark:bg-gray-700'}`} />)}
        {streak > 3 && <span className="text-[10px] text-red-600 dark:text-red-400 font-bold ml-1">LIMIT!</span>}
      </div>
    );
  };

  const subSummary = (substitutions || []).reduce((acc, sub) => {
    if (!sub) return acc;
    const teacher = (teachers || []).find(t => t && t.id === sub.substituteTeacherId);
    if (!teacher) return acc;
    if (!acc[teacher.id]) acc[teacher.id] = { name: teacher.name, count: 0, classes: [] };
    acc[teacher.id].count++; acc[teacher.id].classes.push(`${sub.classId || ''} (P${sub.period || ''})`); return acc;
  }, {} as Record<string, { name: string, count: number, classes: string[] }>);

  const daySubstitutions = (substitutions || []).filter(s => s && s.day === selectedDay).sort((a, b) => ((a?.period || 0) - (b?.period || 0)));

  // Build unique substitute teacher IDs for the grid view
  const gridTeacherIds = useMemo(() => {
    const ids = new Set<string>();
    daySubstitutions.forEach(s => { if (s?.substituteTeacherId) ids.add(s.substituteTeacherId); });
    return Array.from(ids);
  }, [daySubstitutions]);

  return (
    <div className="space-y-6 print-portrait transition-colors duration-300">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 no-print">
        {/* UI Panel (Hidden in Print) */}
        <div className="lg:col-span-1 space-y-4 no-print">
          <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 relative transition-colors">
            {!isInchargeMode && (
              <div className="absolute inset-0 z-10 bg-white/40 dark:bg-black/40 backdrop-blur-[2px] rounded-xl flex items-center justify-center">
                <div className="bg-white dark:bg-gray-800 p-4 rounded-2xl shadow-xl border border-gray-100 dark:border-gray-700 text-center max-w-[80%]">
                  <Lock className="mx-auto text-amber-500 mb-2" size={24} />
                  <p className="text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-widest">Incharge Lock Active</p>
                  <p className="text-[9px] text-gray-400 dark:text-gray-500 mt-1">Unlock in Settings to adjust duties.</p>
                </div>
              </div>
            )}
            <h3 className="text-lg font-bold mb-4 flex items-center gap-2 dark:text-white">
              <UserMinus className="text-red-500 dark:text-red-400" size={20} /> Attendance Control
            </h3>

            {/* 🧘 Mindfulness Activity Toggle */}
            <div className={`flex items-center justify-between p-3 rounded-xl mb-4 border-2 transition-all ${mindfulnessMode ? 'bg-teal-50 dark:bg-teal-900/20 border-teal-200 dark:border-teal-800' : 'bg-gray-50 dark:bg-gray-900 border-gray-100 dark:border-gray-700'}`}>
              <div className="flex items-center gap-2">
                <span className="text-lg">🧘</span>
                <div>
                  <div className={`text-[10px] font-black uppercase tracking-widest ${mindfulnessMode ? 'text-teal-700 dark:text-teal-400' : 'text-gray-500 dark:text-gray-400'}`}>Mindfulness Mode</div>
                  <div className="text-[9px] text-gray-400 dark:text-gray-500 font-medium">{mindfulnessMode ? '9 Periods Active (P1 = Mindfulness)' : '8 Periods (Normal)'}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMindfulnessMode(!mindfulnessMode)}
                disabled={!isInchargeMode}
                className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors disabled:opacity-50 ${mindfulnessMode ? 'bg-teal-500' : 'bg-gray-300 dark:bg-gray-600'}`}
              >
                <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition-transform ${mindfulnessMode ? 'translate-x-6' : 'translate-x-1'}`} />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase mb-1 tracking-widest">Teacher(s) on Leave</label>
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowAbsentDropdown(!showAbsentDropdown)}
                    className="w-full border dark:border-gray-600 rounded-lg px-3 py-2.5 bg-gray-50 dark:bg-gray-900 dark:text-white font-medium focus:ring-2 focus:ring-indigo-500 outline-none transition-colors text-left flex items-center justify-between"
                  >
                    <span className={absentTeacherIds.length === 0 ? 'text-gray-400' : 'text-gray-900 dark:text-white'}>
                      {absentTeacherIds.length === 0
                        ? 'Select Faculty Member(s)...'
                        : `${absentTeacherIds.length} teacher(s) selected`}
                    </span>
                    <span className="text-gray-400 text-xs">▼</span>
                  </button>
                  {showAbsentDropdown && (
                    <div className="absolute z-50 mt-1 w-full bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg shadow-xl max-h-56 overflow-y-auto">
                      {absentTeacherIds.length > 0 && (
                        <button
                          type="button"
                          onClick={() => { setAbsentTeachers({}); setAbsenceReasons({}); setShowAbsentDropdown(false); }}
                          className="w-full px-3 py-2 text-[10px] font-black text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 uppercase tracking-widest text-left border-b border-gray-100 dark:border-gray-700"
                        >
                          ✕ Clear All
                        </button>
                      )}
                      {teachers.map(t => (
                        <label
                          key={t.id}
                          className={`flex items-center gap-3 px-3 py-2.5 cursor-pointer hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition-colors border-b border-gray-50 dark:border-gray-700/50 ${absentTeacherIds.includes(t.id) ? 'bg-red-50/50 dark:bg-red-900/10' : ''}`}
                        >
                          <input
                            type="checkbox"
                            checked={absentTeacherIds.includes(t.id)}
                            onChange={() => toggleAbsentTeacher(t.id)}
                            className="w-4 h-4 rounded border-gray-300 text-red-500 focus:ring-red-500 accent-red-500"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="text-xs font-bold text-gray-900 dark:text-white truncate">{t.name}</div>
                            {getDisplayDesignation(t) && <div className="text-[9px] font-medium text-gray-400 dark:text-gray-500 uppercase">{getDisplayDesignation(t)}</div>}
                          </div>
                          {absentTeacherIds.includes(t.id) && (
                            <div className="flex flex-col gap-1" onClick={e => e.stopPropagation()}>
                              <select
                                aria-label={`Absence reason for ${t.name}`}
                                value={absenceReasons[t.id] || 'leave'}
                                onClick={e => e.stopPropagation()}
                                onChange={e => { e.stopPropagation(); setAbsenceReason(t.id, e.target.value as AbsenceReason); }}
                                className="text-[9px] font-black text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-900/30 border border-orange-200 dark:border-orange-800 rounded px-1.5 py-0.5 outline-none cursor-pointer"
                              >
                                {(Object.entries(ABSENCE_REASON_LABELS) as [AbsenceReason, string][]).map(([key, label]) => (
                                  <option key={key} value={key}>{label}</option>
                                ))}
                              </select>
                              <select
                                aria-label={`Leave type for ${t.name}`}
                                value={absentTeachers[t.id] || 'full'}
                                onClick={e => e.stopPropagation()}
                                onChange={e => { e.stopPropagation(); setLeaveType(t.id, e.target.value as LeaveType); }}
                                className="text-[9px] font-black text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded px-1.5 py-0.5 outline-none cursor-pointer"
                              >
                                {(Object.entries(activeLeaveLabels) as [LeaveType, string][]).map(([key, label]) => (
                                  <option key={key} value={key}>{label}</option>
                                ))}
                              </select>
                            </div>
                          )}
                        </label>
                      ))}
                      <button
                        type="button"
                        onClick={() => setShowAbsentDropdown(false)}
                        className="w-full px-3 py-2.5 text-[10px] font-black text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 uppercase tracking-widest text-center"
                      >
                        Done ✓
                      </button>
                    </div>
                  )}
                </div>
                {absentTeacherIds.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {absentTeacherIds.map(id => {
                      const t = teachers.find(x => x.id === id);
                      return t ? (
                        <span key={id} className={`inline-flex items-center gap-1 text-[10px] font-black px-2 py-1 rounded-md ${(absenceReasons[id] || 'leave') === 'duty' ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400' : 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400'}`}>
                          {t.name}
                          <span className="text-[8px] opacity-70 ml-0.5">{ABSENCE_REASON_SHORT[absenceReasons[id] || 'leave']} · {LEAVE_SHORT[absentTeachers[id]]}</span>
                          <button type="button" onClick={() => toggleAbsentTeacher(id)} className="hover:text-red-900 dark:hover:text-red-300">×</button>
                        </span>
                      ) : null;
                    })}
                  </div>
                )}
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase mb-1 tracking-widest">Adjust for Day</label>
                <select aria-label="Select day" value={selectedDay} onChange={e => setSelectedDay(e.target.value as Day)} className="w-full border dark:border-gray-600 rounded-lg px-3 py-2.5 bg-gray-50 dark:bg-gray-900 dark:text-white font-medium focus:ring-2 focus:ring-indigo-500 outline-none transition-colors">
                  {DAYS.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
              <div className="pt-2 flex flex-col gap-2">
                <button onClick={handleMarkAbsent} disabled={absentTeacherIds.length === 0 || !isInchargeMode} className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-black py-3.5 px-4 rounded-xl transition-all disabled:opacity-50 flex items-center justify-center gap-2">
                  <ShieldCheck size={18} /> Auto-Generate Slips
                </button>
                <button onClick={() => setShowManual(!showManual)} disabled={!isInchargeMode} className={`font-black py-2.5 px-4 rounded-xl transition-all flex items-center justify-center gap-2 border-2 ${showManual ? 'bg-gray-800 dark:bg-gray-700 text-white border-gray-800 dark:border-gray-700' : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-100 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700'} disabled:opacity-50`}>
                  <Plus size={16} /> {showManual ? 'Hide Manual Entry' : 'Manual Period Override'}
                </button>
              </div>

              {showManual && isInchargeMode && (
                <div className="mt-4 p-5 bg-[#F9FAFF] dark:bg-indigo-900/10 rounded-xl border border-indigo-100 dark:border-indigo-800/50 shadow-sm transition-colors">
                  <h4 className="text-xs font-black text-indigo-700 dark:text-indigo-400 mb-4 flex items-center gap-2 uppercase tracking-widest"><UserCog size={14} /> Manual Period Duty</h4>
                  <div className="space-y-4">
                    {absentTeacherIds.length > 1 && (
                      <div>
                        <label className="block text-[10px] font-black text-indigo-400 uppercase mb-1 tracking-wider">Assign For (Absent Teacher)</label>
                        <select aria-label="Select absent teacher" value={manualAbsentId} onChange={e => setManualAbsentId(e.target.value)} className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2.5 text-sm bg-white dark:bg-gray-800 font-bold text-gray-700 dark:text-white outline-none focus:ring-2 focus:ring-red-500">
                          {absentTeacherIds.map(id => { const t = teachers.find(x => x.id === id); return <option key={id} value={id}>{t?.name || id}</option>; })}
                        </select>
                      </div>
                    )}
                    <div>
                      <label className="block text-[10px] font-black text-indigo-400 uppercase mb-1 tracking-wider">Select Period</label>
                      <select aria-label="Select period" value={manualPeriod} onChange={e => setManualPeriod(Number(e.target.value))} className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2.5 text-sm bg-white dark:bg-gray-800 font-bold text-gray-700 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500">
                        {activePeriods.map(p => <option key={p} value={p}>{mindfulnessMode && p === 1 ? 'Period 1 (🧘 Mindfulness)' : `Period ${p}`}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-black text-indigo-400 uppercase mb-1 tracking-wider">Select Class</label>
                      <select aria-label="Select class" value={manualClassId} onChange={e => setManualClassId(e.target.value)} className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2.5 text-sm bg-white dark:bg-gray-800 font-bold text-gray-700 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500">
                        {availableClasses.map(c => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-black text-indigo-400 uppercase mb-1 tracking-wider">Select Substitute</label>
                      <select aria-label="Select substitute teacher" value={manualSubstituteId} onChange={e => setManualSubstituteId(e.target.value)} className="w-full border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2.5 text-sm bg-white dark:bg-gray-800 font-bold text-gray-700 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500">
                        <option value="">{availableSubstitutes.length > 0 ? "Choose available teacher..." : "No free teachers"}</option>
                        {availableSubstitutes.map(t => {
                          const reg = !deletedRegularKeys[`${selectedDay}|${manualPeriod}|${t.id}`] ? adjustedTimetable?.[selectedDay]?.[manualPeriod]?.[t.id] : undefined;
                          const subC = substitutions.filter(s => s.day === selectedDay && s.period === manualPeriod && s.substituteTeacherId === t.id).length;
                          const isBusyNow = Boolean(reg) || subC > 0;
                          const dualHint = isBusyNow ? ` [⚡ Dual: has ${reg ? `${reg.classId} ${reg.subject}` : '1 adj'}]` : '';
                          return <option key={t.id} value={t.id}>{t.name}{getDisplayDesignation(t) ? ` (${getDisplayDesignation(t)})` : ''}{dualHint}</option>;
                        })}
                      </select>
                    </div>
                    {validationWarning && (
                      <div className={`flex items-start gap-2 p-3 rounded-lg text-[11px] font-bold leading-snug ${validationWarning.startsWith('❌') ? 'bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400' : 'bg-amber-50 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400'}`}>
                        <AlertTriangle size={14} className="flex-shrink-0 mt-0.5" /><span>{validationWarning}</span>
                      </div>
                    )}
                    <button onClick={handleManualAssign} disabled={absentTeacherIds.length === 0 || !manualSubstituteId || validationWarning.startsWith('❌')} className="w-full bg-indigo-500 hover:bg-indigo-600 text-white text-[13px] font-black py-3 px-4 rounded-xl transition-all disabled:opacity-50 flex items-center justify-center gap-2">
                      <CheckCircle2 size={16} /> {validationWarning.startsWith('⚡') ? 'Assign Dual-Class Manually ⚡' : 'Assign Duty Manually'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 🧘 Mindfulness Duty Assignment Section */}
          {mindfulnessMode && isInchargeMode && (
            <div className="bg-gradient-to-br from-teal-50 to-cyan-50 dark:from-teal-900/20 dark:to-cyan-900/20 p-6 rounded-xl shadow-sm border-2 border-teal-200 dark:border-teal-800/50 transition-colors">
              <h4 className="text-xs font-black text-teal-700 dark:text-teal-400 mb-1 flex items-center gap-2 uppercase tracking-widest">
                <span className="text-lg">🧘</span> Period 1 — Mindfulness Duty
              </h4>
              <p className="text-[9px] text-teal-600 dark:text-teal-500 font-medium mb-4">Manually assign a teacher for each class daily. This period is not auto-generated.</p>
              <div className="space-y-2">
                {availableClasses.filter(c => c !== 'Special Duty').map(classId => {
                  const existingSub = daySubstitutions.find(s => s.period === 1 && s.classId === classId);
                  const assignedTeacher = existingSub ? teachers.find(t => t.id === existingSub.substituteTeacherId) : null;
                  const freeTeachers = teachers.filter(t => {
                    if (isAbsentForPeriod(t.id, 1)) return false;
                    return !isTeacherBusy(t.id, selectedDay, 1, adjustedTimetable, substitutions);
                  });
                  return (
                    <div key={classId} className={`flex items-center gap-3 p-3 rounded-lg border transition-all ${existingSub ? 'bg-teal-100/50 dark:bg-teal-900/30 border-teal-300 dark:border-teal-700' : 'bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700'}`}>
                      <span className="text-xs font-black text-gray-900 dark:text-white w-16 shrink-0">{classId}</span>
                      {existingSub ? (
                        <div className="flex items-center gap-2 flex-1">
                          <CheckCircle2 size={14} className="text-teal-600 dark:text-teal-400 shrink-0" />
                          <span className="text-xs font-black text-teal-700 dark:text-teal-400">{assignedTeacher?.name || '—'}</span>
                          <button type="button" onClick={() => onRemoveSubstitution?.(existingSub.id)} className="ml-auto p-1 text-red-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded transition-all"><Trash2 size={12} /></button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 flex-1">
                          <select
                            aria-label={`Mindfulness teacher for ${classId}`}
                            value={mindfulnessDraft[classId] || ''}
                            onChange={e => setMindfulnessDraft(prev => ({ ...prev, [classId]: e.target.value }))}
                            className="flex-1 border border-gray-200 dark:border-gray-600 rounded-lg px-2 py-1.5 text-xs bg-white dark:bg-gray-800 font-bold text-gray-700 dark:text-white outline-none focus:ring-2 focus:ring-teal-500"
                          >
                            <option value="">{freeTeachers.length > 0 ? 'Select teacher...' : 'No free teachers'}</option>
                            {freeTeachers.map(t => <option key={t.id} value={t.id}>{t.name}{getDisplayDesignation(t) ? ` (${getDisplayDesignation(t)})` : ''}</option>)}
                          </select>
                          <button
                            type="button"
                            onClick={() => handleMindfulnessAssign(classId)}
                            disabled={!mindfulnessDraft[classId]}
                            className="bg-teal-500 hover:bg-teal-600 text-white text-[10px] font-black px-3 py-1.5 rounded-lg transition-all disabled:opacity-40 shrink-0"
                          >
                            Assign
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              {(() => {
                const assignedCount = availableClasses.filter(c => c !== 'Special Duty').filter(c => daySubstitutions.some(s => s.period === 1 && s.classId === c)).length;
                const totalCount = availableClasses.filter(c => c !== 'Special Duty').length;
                return (
                  <div className={`mt-3 text-[10px] font-black uppercase tracking-widest text-center py-2 rounded-lg ${assignedCount === totalCount ? 'bg-teal-200 dark:bg-teal-800/50 text-teal-800 dark:text-teal-300' : 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400'}`}>
                    {assignedCount === totalCount ? `✅ All ${totalCount} classes assigned` : `${assignedCount}/${totalCount} classes assigned — ${totalCount - assignedCount} pending`}
                  </div>
                );
              })()}
            </div>
          )}

          <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 no-print transition-colors">
            <h4 className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-4 flex items-center gap-2"><ListChecks size={14} className="text-indigo-600 dark:text-indigo-400" /> Duty Load Summary</h4>
            <div className="space-y-2">
              {Object.keys(subSummary).length === 0 ? (
                <div className="text-[10px] text-gray-400 dark:text-gray-500 italic font-medium px-2">No active adjustments.</div>
              ) : (
                (Object.entries(subSummary) as [string, { name: string, count: number, classes: string[] }][]).map(([id, data]) => (
                  <div key={id} className="flex justify-between items-center p-2.5 rounded-lg bg-gray-50 dark:bg-gray-900 border border-gray-100 dark:border-gray-700 transition-colors">
                    <div>
                      <div className="text-xs font-black text-gray-900 dark:text-white">{data.name}</div>
                      <div className="text-[9px] text-gray-500 dark:text-gray-400 font-bold">{data.classes.join(', ')}</div>
                    </div>
                    <div className="text-xs font-black bg-indigo-600 dark:bg-indigo-500 text-white px-2 py-1 rounded-md">+{data.count}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 space-y-6 no-print">
          <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 min-h-[400px] transition-colors">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-lg font-black flex items-center gap-2 dark:text-white"><CheckCircle2 className="text-green-500 dark:text-green-400" size={20} /> Generated Slips</h3>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setPrintMode('grid');
                    setShowPreview('grid');
                  }}
                  disabled={daySubstitutions.length === 0}
                  className="flex items-center gap-2 text-xs font-black bg-gray-800 dark:bg-gray-700 text-white px-4 py-3 rounded-xl hover:bg-gray-900 transition-all shadow-md disabled:opacity-40"
                >
                  <LayoutGrid size={16} /> Grid View
                </button>
                <button
                  onClick={() => {
                    setPrintMode('slips');
                    setShowPreview('slips');
                  }}
                  className="flex items-center gap-2 text-xs font-black bg-indigo-600 text-white px-5 py-3 rounded-xl hover:bg-indigo-700 transition-all shadow-md"
                >
                  <FileDown size={16} /> Slip View
                </button>
              </div>
            </div>

            <div className="space-y-4">
              {daySubstitutions.length === 0 ? (
                <div className="text-center py-24 border-2 border-dashed rounded-2xl border-gray-100 dark:border-gray-700">
                  <div className="w-16 h-16 bg-gray-50 dark:bg-gray-900 text-gray-200 dark:text-gray-600 rounded-full flex items-center justify-center mx-auto mb-4"><FileText size={32} /></div>
                  <div className="text-gray-400 dark:text-gray-500 mb-2 font-black text-lg">No Adjustments Found</div>
                  <p className="text-xs text-gray-400 dark:text-gray-600 font-medium">Select an absent teacher to auto-generate.</p>
                </div>
              ) : (
                daySubstitutions.map(sub => {
                  const absentT = teachers.find(t => t.id === sub.absentTeacherId);
                  return (
                    <div key={sub.id} className={`flex flex-col sm:flex-row sm:items-center justify-between p-4 border-2 rounded-2xl bg-white dark:bg-gray-800 transition-all hover:shadow-lg ${sub.isOverride ? 'border-indigo-100 dark:border-indigo-900/50 bg-indigo-50/20 dark:bg-indigo-900/10' : 'border-gray-100 dark:border-gray-700'}`}>
                      <div className="flex gap-5 items-center">
                        <div className={`w-14 h-14 rounded-2xl shadow-inner border-2 flex items-center justify-center font-black text-xl shrink-0 ${sub.isOverride ? 'bg-indigo-600 text-white border-indigo-700' : 'bg-gray-50 dark:bg-gray-900 text-indigo-600 dark:text-indigo-400 border-indigo-50 dark:border-gray-700'}`}>{sub.period}</div>
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-black text-lg text-gray-900 dark:text-white leading-none">{sub.classId}</span>
                            <span className="text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest">{(mindfulnessMode && sub.period === 1) ? '🧘 Mindfulness' : sub.originalSubject}</span>
                          </div>
                          <div className="text-xs flex flex-wrap gap-2 items-center font-bold">
                            <span className="line-through text-red-400 dark:text-red-500 opacity-60 italic">{absentT?.name}</span>
                            <span className="text-gray-300 dark:text-gray-600">→</span>
                            <div className="relative">
                              <select aria-label="Override substitute teacher" disabled={!isInchargeMode} value={sub.substituteTeacherId} onChange={e => onUpdateSubstitution?.(sub.id, { substituteTeacherId: e.target.value, reason: 'Manual' })} className={`appearance-none bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-400 font-black px-2 py-1 rounded-md pr-8 outline-none border border-indigo-100 dark:border-indigo-800/50 disabled:opacity-80`}>
                                {teachers.map(t => <option key={t.id} value={t.id} disabled={isAbsentForPeriod(t.id, sub.period)}>{t.name}</option>)}
                              </select>
                            </div>
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-2 mt-4 sm:mt-0">
                        {isInchargeMode && (<button aria-label="Remove adjustment" onClick={() => onRemoveSubstitution?.(sub.id)} className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-all"><Trash2 size={16} /></button>)}
                        <div className="text-right"><div className="text-[9px] font-black text-gray-400 dark:text-gray-500 uppercase leading-none">Status</div>{getWorkloadDots(sub.substituteTeacherId, selectedDay, sub.period)}</div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ═══════ PHASE 2: INTERCHANGE, ZERO PERIOD, BREAK DUTY & DUAL-CLASS CONTROLS ═══════ */}
      {isInchargeMode && (
        <div className="no-print mt-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-700 pb-3">
            <h3 className="text-sm font-extrabold text-slate-800 dark:text-white flex items-center gap-2">
              ⚡ Smart Controls: Interchange, Break Duty, Zero Period &amp; Dual-Class
            </h3>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <label className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-bold cursor-pointer select-none ${dualClassMode ? 'bg-orange-100 dark:bg-orange-950/60 border-orange-500 text-orange-900 dark:text-orange-200' : 'bg-slate-50 dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200'}`}>
                <input type="checkbox" checked={dualClassMode} onChange={e => setDualClassMode(e.target.checked)} className="accent-orange-600" />
                <span>Emergency Dual-Class (&lt;5 Staff)</span>
              </label>
              <label className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-bold cursor-pointer select-none ${showZeroPeriod ? 'bg-sky-100 dark:bg-sky-950/60 border-sky-500 text-sky-900 dark:text-sky-200' : 'bg-slate-50 dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200'}`}>
                <input type="checkbox" checked={showZeroPeriod} onChange={e => setShowZeroPeriod(e.target.checked)} className="accent-sky-600" />
                <span>Zero Period (P0){hasAnyZeroDuty ? ' • Active' : ''}</span>
              </label>
              <button type="button" onClick={() => setShowInterchange(v => !v)} className={`px-3 py-1.5 rounded-xl border font-bold ${showInterchange ? 'bg-amber-100 dark:bg-amber-950/60 border-amber-500 text-amber-900 dark:text-amber-200' : 'bg-slate-50 dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200'}`}>
                🔄 Interchange / Delete Period
              </button>
            </div>
          </div>

          {/* 🔄 Interchange / Delete Regular Period Panel */}
          {showInterchange && (
            <div className="bg-amber-50/70 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-700 rounded-xl p-3 space-y-2.5">
              <div className="text-xs font-extrabold text-amber-900 dark:text-amber-200">
                🔄 Swap Regular Period Between 2 Present Teachers (Light Yellow) or Delete/Free a Regular Period
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <select value={intPeriod} onChange={e => setIntPeriod(Number(e.target.value))} className="border border-amber-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg px-2.5 py-2 text-xs font-bold">
                  {activePeriods.map(p => <option key={p} value={p}>Period P{p}</option>)}
                </select>
                <select value={intTeacherA} onChange={e => setIntTeacherA(e.target.value)} className="border border-amber-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg px-2.5 py-2 text-xs font-semibold">
                  <option value="">— Select Teacher A —</option>
                  {teachers.filter(t => !isAbsentForPeriod(t.id, intPeriod)).map(t => {
                    const reg = adjustedTimetable?.[selectedDay]?.[intPeriod]?.[t.id];
                    return <option key={t.id} value={t.id}>{t.name} ({reg ? `${reg.classId} ${reg.subject}` : 'Free'})</option>;
                  })}
                </select>
                <select value={intTeacherB} onChange={e => setIntTeacherB(e.target.value)} className="border border-amber-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg px-2.5 py-2 text-xs font-semibold">
                  <option value="">— Swap With Teacher B —</option>
                  {teachers.filter(t => t.id !== intTeacherA && !isAbsentForPeriod(t.id, intPeriod)).map(t => {
                    const reg = adjustedTimetable?.[selectedDay]?.[intPeriod]?.[t.id];
                    return <option key={t.id} value={t.id}>{t.name} ({reg ? `${reg.classId} ${reg.subject}` : 'Free'})</option>;
                  })}
                </select>
                <div className="flex gap-1.5">
                  <button type="button" onClick={handleInterchangePeriods} className="flex-1 bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold text-xs px-2.5 py-2 rounded-lg">⇄ Swap</button>
                  <button type="button" onClick={handleDeleteRegularPeriod} className="bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs px-2.5 py-2 rounded-lg" title="Delete/Free Teacher A's regular period for today">🗑️ Free</button>
                </div>
              </div>
              {Object.keys(deletedRegularKeys).length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {Object.keys(deletedRegularKeys).map(k => {
                    const [d, p, tid] = k.split('|');
                    const tn = teachers.find(t => t.id === tid)?.name || tid;
                    return (
                      <span key={k} className="inline-flex items-center gap-1 bg-white dark:bg-slate-800 border border-amber-400 text-[11px] font-bold px-2 py-0.5 rounded-full text-slate-800 dark:text-slate-200">
                        {d} P{p}: {tn} (Freed)
                        <button type="button" onClick={() => handleRestoreRegularPeriod(k)} className="text-emerald-600 hover:underline ml-1">Restore</button>
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 0️⃣ Zero Period (P0) Duty Assignment Panel */}
          {showZeroPeriod && (
            <div className="bg-sky-50/70 dark:bg-sky-950/30 border border-sky-300 dark:border-sky-700 rounded-xl p-3 space-y-2">
              <div className="text-xs font-extrabold text-sky-900 dark:text-sky-200">
                0️⃣ Zero Period (P0) Duty — Prints ONLY when at least one duty is assigned
              </div>
              <div className="flex flex-wrap gap-2">
                <select value={zeroTeacherId} onChange={e => setZeroTeacherId(e.target.value)} className="border border-sky-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg px-2.5 py-1.5 text-xs font-semibold">
                  <option value="">— Select Teacher —</option>
                  {teachers.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
                <input type="text" value={zeroDutyText} onChange={e => setZeroDutyText(e.target.value)} placeholder="Zero Period Duty (e.g., Assembly, 10th Extra Test)" className="flex-1 min-w-[200px] border border-sky-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg px-3 py-1.5 text-xs" />
                <button type="button" onClick={handleAssignZeroDuty} className="bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs px-3 py-1.5 rounded-lg">+ Assign P0</button>
              </div>
              {hasAnyZeroDuty && (
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(zeroDuties).filter(([, v]) => v).map(([tid, duty]) => (
                    <span key={tid} className="inline-flex items-center gap-1.5 bg-sky-100 dark:bg-sky-900/50 border border-sky-400 text-sky-950 dark:text-sky-100 text-xs font-bold px-2.5 py-1 rounded-full">
                      {teachers.find(t => t.id === tid)?.name}: {duty}
                      <button type="button" onClick={() => handleRemoveZeroDuty(tid)} className="text-rose-600 font-black">×</button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ☕ Manual Break / Recess Duty Bar */}
          <div className="bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 rounded-xl p-3 space-y-2">
            <div className="text-xs font-extrabold text-indigo-900 dark:text-indigo-200">
              ☕ Break / Recess Duty Assignment (Manual — Prints in Adjustment Footer)
            </div>
            <div className="flex flex-wrap gap-2">
              <input type="text" value={breakDutyName} onChange={e => setBreakDutyName(e.target.value)} placeholder="Type duty name (e.g., Playground, Mid-Day Meal, Main Gate)" className="flex-1 min-w-[210px] border border-indigo-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg px-3 py-1.5 text-xs" />
              <select value={breakDutyTeacherId} onChange={e => setBreakDutyTeacherId(e.target.value)} className="border border-indigo-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg px-2.5 py-1.5 text-xs font-semibold">
                <option value="">— Select Teacher —</option>
                {teachers.filter(t => absentTeachers[t.id] !== 'full').map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              <button type="button" onClick={handleAddBreakDuty} className="bg-indigo-700 hover:bg-indigo-800 text-white font-bold text-xs px-3 py-1.5 rounded-lg">+ Assign Break Duty</button>
            </div>
            {breakDuties.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {breakDuties.map(bd => (
                  <span key={bd.id} className="inline-flex items-center gap-1.5 bg-white dark:bg-slate-800 border border-indigo-300 dark:border-indigo-600 text-indigo-950 dark:text-indigo-100 text-xs font-bold px-2.5 py-1 rounded-full">
                    {bd.dutyName}: <span className="text-indigo-700 dark:text-indigo-300">{teachers.find(t => t.id === bd.teacherId)?.name}</span>
                    <button type="button" onClick={() => handleRemoveBreakDuty(bd.id)} className="text-rose-600 font-black">×</button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ═══════ IN-APP PREVIEW OVERLAY ═══════ */}
      {showPreview && (
        <div className="fixed inset-0 z-50 bg-white dark:bg-gray-900 overflow-auto transition-all duration-300 no-print" style={{ WebkitOverflowScrolling: 'touch' }}>
          {/* Preview Header Bar */}
          <div className="sticky top-0 z-10 bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700 px-4 py-3 flex items-center justify-between shadow-sm">
            <div className="flex items-center gap-3">
              {showPreview === 'grid' ? <LayoutGrid size={18} className="text-gray-700 dark:text-gray-300" /> : <FileDown size={18} className="text-indigo-600 dark:text-indigo-400" />}
              <div>
                <h3 className="text-sm font-black text-gray-900 dark:text-white leading-tight">{showPreview === 'grid' ? 'Daily Adjustment Timetable Grid' : 'Adjustment Duty Slips'}</h3>
                <p className="text-[10px] font-bold text-gray-400 dark:text-gray-500">{selectedDay} — {new Date().toLocaleDateString('en-GB')}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={pdfPaperSize}
                onChange={e => setPdfPaperSize(e.target.value as PaperSize)}
                className="text-xs font-bold border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-xl px-2.5 py-2"
                title="Paper Size"
              >
                <option value="a4">A4</option>
                <option value="a3">A3</option>
                <option value="legal">Legal</option>
              </select>
              <select
                value={pdfOrientation}
                onChange={e => setPdfOrientation(e.target.value as PageOrientation)}
                className="text-xs font-bold border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-xl px-2.5 py-2"
                title="Page Orientation"
              >
                <option value="landscape">Landscape</option>
                <option value="portrait">Portrait</option>
              </select>
              <select
                value={pdfColorMode}
                onChange={e => setPdfColorMode(e.target.value as PrintColorMode)}
                className="text-xs font-bold border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white rounded-xl px-2.5 py-2"
                title="Print Color Mode"
              >
                <option value="color">🎨 Colorful (B&amp;W Friendly)</option>
                <option value="bw">⬛ Pure B&amp;W Ink-Saver</option>
              </select>
              <button
                onClick={() => handleSaveOnePagePdf(showPreview)}
                className="flex items-center gap-1.5 text-xs font-black bg-emerald-600 text-white px-3.5 py-2.5 rounded-xl hover:bg-emerald-700 transition-all shadow-md"
                title="Direct 1-Page Auto-Fit PDF (Works on iPhone, Android & PC)"
              >
                <FileDown size={14} /> Save 1-Page PDF
              </button>
              <button
                onClick={() => {
                  triggerPrint({ tab: 'adjustment', mode: showPreview, title: showPreview === 'grid' ? 'Daily Adjustment Timetable Grid' : 'Adjustment Duty Slips' });
                }}
                className="flex items-center gap-1.5 text-xs font-black bg-indigo-600 text-white px-3.5 py-2.5 rounded-xl hover:bg-indigo-700 transition-all shadow-md"
              >
                <Printer size={14} /> Print
              </button>
              <button
                onClick={() => setShowPreview(null)}
                className="p-2.5 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700 transition-all"
                aria-label="Close preview"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Preview Content */}
          <div className="p-4 sm:p-6 max-w-5xl mx-auto">
            {showPreview === 'slips' && daySubstitutions.length > 0 && (
              <div>
                <div className="text-center mb-8 border-b-2 border-gray-900 dark:border-gray-200 pb-4">
                  <h1 className="text-2xl font-black uppercase tracking-widest text-gray-900 dark:text-white">Adjustment Duty List</h1>
                  <p className="text-sm font-bold text-gray-700 dark:text-gray-300 mt-2">
                    Day: {selectedDay} &nbsp;|&nbsp; Date: {new Date().toLocaleDateString('en-GB')}
                  </p>
                </div>

                <table className="w-full text-sm border-collapse border-2 border-gray-900 dark:border-gray-300">
                  <thead>
                    <tr className="font-black uppercase text-center border-b-2 border-gray-900 dark:border-gray-300 text-gray-900 dark:text-white bg-white dark:bg-gray-900">
                      <th className="border-r-2 border-gray-900 dark:border-gray-300 p-3 w-20">Period</th>
                      <th className="border-r-2 border-gray-900 dark:border-gray-300 p-3 w-24">Class</th>
                      <th className="border-r-2 border-gray-900 dark:border-gray-300 p-3">Subject</th>
                      <th className="border-r-2 border-gray-900 dark:border-gray-300 p-3 text-left pl-4">Absent Teacher</th>
                      <th className="border-r-2 border-gray-900 dark:border-gray-300 p-3 text-left pl-4">Adjusted Teacher</th>
                      <th className="p-3 w-32">Signature</th>
                    </tr>
                  </thead>
                  <tbody>
                    {daySubstitutions.map((sub) => {
                      const absentT = teachers.find(t => t.id === sub.absentTeacherId);
                      const subT = teachers.find(t => t.id === sub.substituteTeacherId);
                      return (
                        <tr key={sub.id} className="text-center border-b border-gray-900 dark:border-gray-300 last:border-b-0 bg-white dark:bg-gray-900">
                          <td className="border-r border-gray-900 dark:border-gray-300 p-3 font-black text-lg text-gray-900 dark:text-white">{sub.period}</td>
                          <td className="border-r border-gray-900 dark:border-gray-300 p-3 font-black text-base text-gray-900 dark:text-white">{sub.classId}</td>
                          <td className="border-r border-gray-900 dark:border-gray-300 p-3 font-bold text-gray-900 dark:text-white uppercase text-xs tracking-widest">{(mindfulnessMode && sub.period === 1) ? '🧘 Mindfulness' : sub.originalSubject}</td>
                          <td className="border-r border-gray-900 dark:border-gray-300 p-3 font-medium text-left pl-4 text-gray-900 dark:text-white">{absentT?.name || '—'}</td>
                          <td className="border-r border-gray-900 dark:border-gray-300 p-3 font-black text-left pl-4 text-gray-900 dark:text-white">{subT?.name || '—'}</td>
                          <td className="p-3"></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>

                {absentTeacherIds.length > 0 && (
                  <div className="mt-6 text-[10px] font-bold text-gray-900 dark:text-white">
                    {(() => {
                      const onLeave = absentTeacherIds.filter(id => (absenceReasons[id] || 'leave') === 'leave');
                      const onDuty = absentTeacherIds.filter(id => (absenceReasons[id] || 'leave') === 'duty');
                      return (
                        <>
                          {onLeave.length > 0 && (
                            <div><span className="font-black uppercase tracking-wider">On Leave: </span>{onLeave.map(id => { const t = teachers.find(t => t.id === id); return t ? `${t.name} (${LEAVE_SHORT[absentTeachers[id]]})` : null; }).filter(Boolean).join(', ')}</div>
                          )}
                          {onDuty.length > 0 && (
                            <div className="mt-0.5"><span className="font-black uppercase tracking-wider">On Duty: </span>{onDuty.map(id => { const t = teachers.find(t => t.id === id); return t ? `${t.name} (${LEAVE_SHORT[absentTeachers[id]]})` : null; }).filter(Boolean).join(', ')}</div>
                          )}
                        </>
                      );
                    })()}
                  </div>
                )}

                <div className="mt-12 flex justify-between text-xs font-bold uppercase tracking-widest text-gray-900 dark:text-white px-8">
                  <div className="text-center w-48 border-t border-gray-900 dark:border-gray-300 pt-2">Incharge Sign</div>
                  <div className="text-center w-48 border-t border-gray-900 dark:border-gray-300 pt-2">HM / Principal Sign</div>
                </div>
              </div>
            )}

            {showPreview === 'grid' && daySubstitutions.length > 0 && (
              <div>
                <div className="text-center mb-4 border-b-2 border-gray-900 dark:border-gray-200 pb-2">
                  <h1 className="text-lg font-black uppercase tracking-widest text-gray-900 dark:text-white">Daily Adjustment Timetable</h1>
                  <p className="text-xs font-bold text-gray-700 dark:text-gray-300">
                    Day: {selectedDay} &nbsp;|&nbsp; Date: {new Date().toLocaleDateString('en-GB')}
                  </p>
                  <p className="text-[10px] text-gray-600 dark:text-gray-400 mt-0.5 font-bold">
                    Regular = Normal &nbsp;|&nbsp;
                    <span className="font-black bg-emerald-100 dark:bg-emerald-900/40 px-1 rounded">★ ADJUSTMENT = BOLD + SHADED</span>
                    &nbsp;|&nbsp;
                    <span style={{ textDecoration: 'line-through' }}>Absent = Strikethrough</span>
                  </p>
                </div>

                <div className="overflow-x-auto -mx-4 sm:mx-0">
                  <table className="w-full text-[12px] border-collapse border-2 border-gray-900 dark:border-gray-300 min-w-[920px]">
                    <thead>
                      <tr className="font-black uppercase text-center border-b-2 border-gray-900 dark:border-gray-300 bg-white dark:bg-gray-900 text-gray-900 dark:text-white">
                        <th className="border-r-2 border-gray-900 dark:border-gray-300 p-2 text-left" style={{ width: '130px' }}>Teacher</th>
                        {hasAnyZeroDuty && <th className="border-r border-gray-900 dark:border-gray-300 p-2 bg-sky-100 dark:bg-sky-900/40">P0</th>}{activePeriods.map(p => <th key={p} className="border-r border-gray-900 dark:border-gray-300 p-2">{mindfulnessMode && p === 1 ? '🧘P1' : `P${p}`}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {teachers.map(teacher => {
                        const isMarkedAbsent = absentTeacherIds.includes(teacher.id);
                        const leaveType = absentTeachers[teacher.id];
                        const teacherAdjSubs = daySubstitutions.filter(s => s.substituteTeacherId === teacher.id);
                        const hasAdjustment = teacherAdjSubs.length > 0;

                        return (
                          <tr key={teacher.id} className={`border-b border-gray-900 dark:border-gray-300 text-center ${isMarkedAbsent && leaveType === 'full' ? 'bg-gray-100 dark:bg-gray-800' : 'bg-white dark:bg-gray-900'}`}>
                            <td className={`border-r-2 border-gray-900 dark:border-gray-300 p-2 text-left text-[12px] ${isMarkedAbsent ? 'text-gray-500 dark:text-gray-500' : 'text-gray-900 dark:text-white font-bold'}`}>
                              {isMarkedAbsent ? (
                                <>{leaveType === 'full' ? (
                                  <span style={{ textDecoration: 'line-through' }}>{teacher.name}</span>
                                ) : (
                                  <>{teacher.name}</>
                                )}
                                <div className="text-[7px] font-black text-gray-400 uppercase">{leaveType ? (LEAVE_SHORT[leaveType] || leaveType) : ''}</div>
                                </>
                              ) : (
                                <>{teacher.name}{hasAdjustment && <span className="text-[8px] font-black ml-1">★</span>}</>
                              )}
                            </td>
                            {hasAnyZeroDuty && (
                              <td className="border-r border-gray-900 dark:border-gray-300 p-1.5 bg-sky-50 dark:bg-sky-950/30 font-bold text-[10.5px]">
                                {zeroDuties[teacher.id] || '—'}
                              </td>
                            )}
                            {activePeriods.map(p => {
                              const isAbsentThisPeriod = isAbsentForPeriod(teacher.id, p);
                              const periodSubs = teacherAdjSubs.filter(s => s.period === p);
                              const adjustmentSub = periodSubs[0];
                              const isFreedReg = Boolean(deletedRegularKeys[`${selectedDay}|${p}|${teacher.id}`]);
                              const regularEntry = isFreedReg ? undefined : adjustedTimetable?.[selectedDay]?.[p]?.[teacher.id];

                              if (isAbsentThisPeriod) {
                                if (regularEntry) {
                                  return (
                                    <td key={p} className="border-r border-gray-900 dark:border-gray-300 p-1.5 bg-gray-100 dark:bg-gray-800">
                                      <div style={{ textDecoration: 'line-through' }} className="text-[11px] text-gray-400 leading-tight">{regularEntry.classId}</div>
                                      <div style={{ textDecoration: 'line-through', fontSize: '9px' }} className="text-gray-300 dark:text-gray-600 uppercase">{regularEntry.subject}</div>
                                    </td>
                                  );
                                }
                                return <td key={p} className="border-r border-gray-900 dark:border-gray-300 p-1.5 bg-gray-100 dark:bg-gray-800 text-gray-300 dark:text-gray-600">—</td>;
                              }

                              if (periodSubs.length > 0) {
                                const isMindfulness = mindfulnessMode && p === 1;
                                const isInterchange = periodSubs.some(s => s.kind === 'interchange');
                                const isDual = periodSubs.some(s => s.kind === 'dual') || (regularEntry && periodSubs.length > 0) || periodSubs.length > 1;
                                const cellBg = isDual
                                  ? 'bg-orange-100 dark:bg-orange-900/40'
                                  : isInterchange
                                    ? 'bg-amber-100 dark:bg-amber-900/40'
                                    : isMindfulness
                                      ? 'bg-teal-100 dark:bg-teal-900/40'
                                      : 'bg-emerald-100 dark:bg-emerald-900/40';
                                return (
                                  <td key={p} className={`border-r border-gray-900 dark:border-gray-300 p-1.5 ${cellBg}`}>
                                    {regularEntry && (
                                      <div className="pb-0.5 mb-0.5 border-b border-dashed border-orange-400">
                                        <div className="font-bold text-gray-900 dark:text-white text-[11px] leading-tight">{regularEntry.classId}</div>
                                        <div className="text-[8.5px] uppercase text-gray-700 dark:text-gray-300">{regularEntry.subject}</div>
                                      </div>
                                    )}
                                    {periodSubs.map((sub, si) => (
                                      <div key={sub.id} className={si > 0 ? 'pt-0.5 mt-0.5 border-t border-dashed border-orange-400' : ''}>
                                        <div className="font-black text-gray-900 dark:text-white text-[11.5px] leading-tight">
                                          {sub.classId} {sub.kind === 'interchange' ? '⇄' : (isDual ? '⚡' : '')}
                                        </div>
                                        <div className="font-black text-gray-900 dark:text-white uppercase tracking-wider" style={{ fontSize: '8.5px' }}>
                                          {isMindfulness ? '🧘' : sub.originalSubject}
                                        </div>
                                      </div>
                                    ))}
                                  </td>
                                );
                              } else if (regularEntry) {
                                return (
                                  <td key={p} className="border-r border-gray-900 dark:border-gray-300 p-1.5">
                                    <div className="text-[11px] text-gray-900 dark:text-white font-medium leading-tight">{regularEntry.classId}</div>
                                    <div className="text-[9px] text-gray-600 dark:text-gray-400 font-normal uppercase">{regularEntry.subject}</div>
                                  </td>
                                );
                              } else {
                                return <td key={p} className="border-r border-gray-900 dark:border-gray-300 p-1.5 text-gray-400 dark:text-gray-600">—</td>;
                              }
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="mt-3 text-[10px] font-bold text-gray-900 dark:text-white border-t border-gray-900 dark:border-gray-300 pt-1">
                  {(() => {
                    const onLeave = absentTeacherIds.filter(id => (absenceReasons[id] || 'leave') === 'leave');
                    const onDuty = absentTeacherIds.filter(id => (absenceReasons[id] || 'leave') === 'duty');
                    return (
                      <>
                        {onLeave.length > 0 && (
                          <div><span className="font-black uppercase tracking-wider">On Leave: </span>{onLeave.map(id => { const t = teachers.find(t => t.id === id); return t ? `${t.name} (${LEAVE_SHORT[absentTeachers[id]] || absentTeachers[id] || 'Leave'})` : null; }).filter(Boolean).join(', ')}</div>
                        )}
                        {onDuty.length > 0 && (
                          <div className="mt-0.5"><span className="font-black uppercase tracking-wider">On Duty: </span>{onDuty.map(id => { const t = teachers.find(t => t.id === id); return t ? `${t.name} (${LEAVE_SHORT[absentTeachers[id]] || absentTeachers[id] || 'Duty'})` : null; }).filter(Boolean).join(', ')}</div>
                        )}
                        {breakDuties.length > 0 && (
                          <div className="mt-0.5"><span className="font-black uppercase tracking-wider">Break Duties: </span>{breakDuties.map(bd => `${bd.dutyName} (${teachers.find(t => t.id === bd.teacherId)?.name || '—'})`).join(', ')}</div>
                        )}
                        {absentTeacherIds.length === 0 && breakDuties.length === 0 && <span>—</span>}
                      </>
                    );
                  })()}
                </div>

                <div className="mt-8 flex justify-between text-xs font-bold uppercase tracking-widest text-gray-900 dark:text-white px-8">
                  <div className="text-center w-48 border-t border-gray-900 dark:border-gray-300 pt-2">Incharge Sign</div>
                  <div className="text-center w-48 border-t border-gray-900 dark:border-gray-300 pt-2">HM / Principal Sign</div>
                </div>
              </div>
            )}

            {daySubstitutions.length === 0 && (
              <div className="text-center py-24">
                <div className="text-gray-400 dark:text-gray-500 font-black text-lg">No Adjustments Found</div>
                <p className="text-xs text-gray-400 dark:text-gray-600 font-medium mt-2">Generate slips first, then view here.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Print Styles — switch between portrait (slips) and landscape (grid) */}
      <style type="text/css" media="print">
        {`
          @page {  margin: ${printMode === 'grid' ? '4mm 6mm 4mm 6mm' : '5mm 8mm 10mm 8mm'}; } 
          * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          .no-print { display: none !important; height: 0 !important; overflow: hidden !important; margin: 0 !important; padding: 0 !important; }
          .print-slips { display: ${printMode === 'slips' ? 'block' : 'none'} !important; }
          .print-grid { display: ${printMode === 'grid' ? 'block' : 'none'} !important; }
        `}
      </style>

      {/* ═══════ PRINT MODE 1: Slip View (existing) ═══════ */}
      {daySubstitutions.length > 0 && (
        <div className="print-slips" style={{ display: 'none' }}>

          <div className="text-center mb-8 border-b-2 border-black pb-4">
            <h1 className="text-2xl font-black uppercase tracking-widest text-black print:text-black">Adjustment Duty List</h1>
            <p className="text-sm font-bold text-black print:text-black mt-2">
              Day: {selectedDay} &nbsp;|&nbsp; Date: {new Date().toLocaleDateString('en-GB')}
            </p>
          </div>

          <table className="w-full text-sm border-collapse border-2 border-black print:border-black">
            <thead>
              <tr className="font-black uppercase text-center border-b-2 border-black text-black print:text-black bg-white print:bg-white">
                <th className="border-r-2 border-black print:border-black p-3 w-20">Period</th>
                <th className="border-r-2 border-black print:border-black p-3 w-24">Class</th>
                <th className="border-r-2 border-black print:border-black p-3">Subject</th>
                <th className="border-r-2 border-black print:border-black p-3 text-left pl-4">Absent Teacher</th>
                <th className="border-r-2 border-black print:border-black p-3 text-left pl-4">Adjusted Teacher</th>
                <th className="p-3 w-32">Signature</th>
              </tr>
            </thead>
            <tbody>
              {daySubstitutions.map((sub, idx) => {
                const absentT = teachers.find(t => t.id === sub.absentTeacherId);
                const subT = teachers.find(t => t.id === sub.substituteTeacherId);
                return (
                  <tr key={sub.id} className="text-center border-b border-black print:border-black last:border-b-0 bg-white print:bg-white">
                    <td className="border-r border-black print:border-black p-3 font-black text-lg text-black print:text-black">{sub.period}</td>
                    <td className="border-r border-black print:border-black p-3 font-black text-base text-black print:text-black">{sub.classId}</td>
                    <td className="border-r border-black print:border-black p-3 font-bold text-black print:text-black uppercase text-xs tracking-widest">{(mindfulnessMode && sub.period === 1) ? '🧘 Mindfulness' : sub.originalSubject}</td>
                    <td className="border-r border-black print:border-black p-3 font-medium text-left pl-4 text-black print:text-black">{absentT?.name || '—'}</td>
                    <td className="border-r border-black print:border-black p-3 font-black text-left pl-4 text-black print:text-black">{subT?.name || '—'}</td>
                    <td className="p-3"></td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {absentTeacherIds.length > 0 && (
            <div className="mt-6 text-[10px] font-bold text-black print:text-black">
              {(() => {
                const onLeave = absentTeacherIds.filter(id => (absenceReasons[id] || 'leave') === 'leave');
                const onDuty = absentTeacherIds.filter(id => (absenceReasons[id] || 'leave') === 'duty');
                return (
                  <>
                    {onLeave.length > 0 && (
                      <div><span className="font-black uppercase tracking-wider">On Leave: </span>{onLeave.map(id => { const t = teachers.find(t => t.id === id); return t ? `${t.name} (${LEAVE_SHORT[absentTeachers[id]]})` : null; }).filter(Boolean).join(', ')}</div>
                    )}
                    {onDuty.length > 0 && (
                      <div className="mt-0.5"><span className="font-black uppercase tracking-wider">On Duty: </span>{onDuty.map(id => { const t = teachers.find(t => t.id === id); return t ? `${t.name} (${LEAVE_SHORT[absentTeachers[id]]})` : null; }).filter(Boolean).join(', ')}</div>
                    )}
                  </>
                );
              })()}
            </div>
          )}

          <div className="mt-12 flex justify-between text-xs font-bold uppercase tracking-widest text-black print:text-black px-8">
            <div className="text-center w-48 border-t border-black print:border-black pt-2">Incharge Sign</div>
            <div className="text-center w-48 border-t border-black print:border-black pt-2">HM / Principal Sign</div>
          </div>
        </div>
      )}

      {/* ═══════ PRINT MODE 2: Day-Period Grid View (ALL TEACHERS) ═══════ */}
      {daySubstitutions.length > 0 && (
        <div className="print-grid" style={{ display: 'none' }}>

          <div className="text-center mb-2 border-b-2 border-black pb-2">
            <h1 className="text-lg font-black uppercase tracking-widest text-black">Daily Adjustment Timetable</h1>
            <p className="text-xs font-bold text-black">
              Day: {selectedDay} &nbsp;|&nbsp; Date: {new Date().toLocaleDateString('en-GB')}
            </p>
            <p className="text-[10px] text-gray-600 mt-0.5 font-bold">
              Regular = Normal &nbsp;|&nbsp;
              <span style={{ fontWeight: 900, backgroundColor: '#d1fae5', padding: '0 4px' }}>★ ADJUSTMENT = BOLD + SHADED</span>
              &nbsp;|&nbsp;
              <span style={{ textDecoration: 'line-through' }}>Absent = Strikethrough</span>
            </p>
          </div>

          <table className="w-full text-[12px] border-collapse border-2 border-black">
            <thead>
              <tr className="font-black uppercase text-center border-b-2 border-black bg-white text-black">
                <th className="border-r-2 border-black p-2 text-left" style={{ width: '130px' }}>Teacher</th>
                {hasAnyZeroDuty && <th className="border-r border-black p-2 bg-sky-100">P0</th>}{activePeriods.map(p => <th key={p} className="border-r border-black p-2">{mindfulnessMode && p === 1 ? '🧘P1' : `P${p}`}</th>)}
              </tr>
            </thead>
            <tbody>
              {teachers.map(teacher => {
                const isMarkedAbsent = absentTeacherIds.includes(teacher.id);
                const leaveType = absentTeachers[teacher.id];
                const teacherAdjSubs = daySubstitutions.filter(s => s.substituteTeacherId === teacher.id);
                const hasAdjustment = teacherAdjSubs.length > 0;

                return (
                  <tr key={teacher.id} className={`border-b border-black text-center ${isMarkedAbsent && leaveType === 'full' ? 'bg-gray-100' : 'bg-white'}`}>
                    <td className={`border-r-2 border-black p-2 text-left text-[12px] ${isMarkedAbsent ? 'text-gray-500' : 'text-black font-bold'}`}>
                      {isMarkedAbsent ? (
                        <>{leaveType === 'full' ? (
                          <span style={{ textDecoration: 'line-through' }}>{teacher.name}</span>
                        ) : (
                          <>{teacher.name}</>
                        )}
                        <div className="text-[7px] font-black text-gray-400 uppercase">{leaveType ? (LEAVE_SHORT[leaveType] || leaveType) : ''}</div>
                        </>
                      ) : (
                        <>{teacher.name}{hasAdjustment && <span className="text-[8px] font-black ml-1">★</span>}</>
                      )}
                    </td>
                    {hasAnyZeroDuty && (
                            <td className="border-r border-black p-1 bg-sky-50 font-bold text-[10px]">
                              {zeroDuties[teacher.id] || '—'}
                            </td>
                          )}
                          {activePeriods.map(p => {
                      const isAbsentThisPeriod = isAbsentForPeriod(teacher.id, p);
                      const periodSubs = teacherAdjSubs.filter(s => s.period === p);
                      const isFreedReg = Boolean(deletedRegularKeys[`${selectedDay}|${p}|${teacher.id}`]);
                      const origRegularEntry = adjustedTimetable?.[selectedDay]?.[p]?.[teacher.id];
                      const regularEntry = isFreedReg ? undefined : origRegularEntry;

                      if (isAbsentThisPeriod) {
                        if (origRegularEntry) {
                          const coveredBy = daySubstitutions.find(s => s.absentTeacherId === teacher.id && s.period === p);
                          const covName = coveredBy ? (teachers.find(t => t.id === coveredBy.substituteTeacherId)?.name.split(' ')[0] || '') : '';
                          return (
                            <td key={p} className="border-r border-black p-1.5 bg-gray-100">
                              <div style={{ textDecoration: 'line-through' }} className="text-[11px] text-gray-500 leading-tight">{origRegularEntry.classId}</div>
                              <div style={{ textDecoration: 'line-through', fontSize: '9px' }} className="text-gray-400 uppercase">{origRegularEntry.subject}</div>
                              {covName && <div style={{ fontSize: '8px', fontWeight: 700 }} className="text-gray-700 mt-0.5">→ {covName}</div>}
                            </td>
                          );
                        }
                        return <td key={p} className="border-r border-black p-1.5 bg-gray-100 text-gray-400">—</td>;
                      }

                      if (periodSubs.length > 0) {
                        const isMindfulness = mindfulnessMode && p === 1;
                        const isInterchange = periodSubs.some(s => s.kind === 'interchange');
                        const isDual = periodSubs.some(s => s.kind === 'dual') || (Boolean(regularEntry) && periodSubs.length > 0) || periodSubs.length > 1;
                        const bgHex = isDual ? '#ffedd5' : (isInterchange ? '#fef9c3' : (isMindfulness ? '#ccfbf1' : '#d1fae5'));
                        return (
                          <td key={p} className="border-r border-black p-1" style={{ backgroundColor: bgHex }}>
                            {regularEntry && (
                              <div style={{ borderBottom: '1px solid #000000', paddingBottom: '2px', marginBottom: '2px' }}>
                                <div style={{ fontWeight: 800 }} className="text-black text-[10.5px] leading-tight">{regularEntry.classId}</div>
                                <div style={{ fontSize: '8.5px' }} className="text-black uppercase">{regularEntry.subject}</div>
                              </div>
                            )}
                            {periodSubs.map((sub, si) => (
                              <div key={sub.id} style={si > 0 ? { borderTop: '1px solid #000000', paddingTop: '2px', marginTop: '2px' } : undefined}>
                                <div style={{ fontWeight: 900 }} className="text-black text-[11px] leading-tight">
                                  {sub.classId} {sub.kind === 'interchange' ? '⇄' : (isDual ? '[DUAL]' : '')}
                                </div>
                                <div style={{ fontWeight: 900, fontSize: '8.5px' }} className="text-black uppercase tracking-wider">
                                  {isMindfulness ? '🧘' : sub.originalSubject}
                                </div>
                              </div>
                            ))}
                          </td>
                        );
                      } else if (regularEntry) {
                        // Normal timetable entry
                        return (
                          <td key={p} className="border-r border-black p-1.5">
                            <div className="text-[11px] text-black font-medium leading-tight">{regularEntry.classId}</div>
                            <div className="text-[9px] text-gray-600 font-normal uppercase">{regularEntry.subject}</div>
                          </td>
                        );
                      } else {
                        return <td key={p} className="border-r border-black p-1.5 text-gray-400">—</td>;
                      }
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>

          <div className="mt-2 text-[10px] font-bold text-black border-t border-black pt-1">
            {(() => {
              const onLeave = absentTeacherIds.filter(id => (absenceReasons[id] || 'leave') === 'leave');
              const onDuty = absentTeacherIds.filter(id => (absenceReasons[id] || 'leave') === 'duty');
              return (
                <>
                  {onLeave.length > 0 && (
                    <div><span className="font-black uppercase tracking-wider">On Leave: </span>{onLeave.map(id => { const t = teachers.find(t => t.id === id); return t ? `${t.name} (${LEAVE_SHORT[absentTeachers[id]] || absentTeachers[id] || 'Leave'})` : null; }).filter(Boolean).join(', ')}</div>
                  )}
                  {onDuty.length > 0 && (
                    <div className="mt-0.5"><span className="font-black uppercase tracking-wider">On Duty: </span>{onDuty.map(id => { const t = teachers.find(t => t.id === id); return t ? `${t.name} (${LEAVE_SHORT[absentTeachers[id]] || absentTeachers[id] || 'Duty'})` : null; }).filter(Boolean).join(', ')}</div>
                  )}
                  {breakDuties.length > 0 && (
                          <div className="mt-0.5"><span className="font-black uppercase tracking-wider">Break Duties: </span>{breakDuties.map(bd => `${bd.dutyName} (${teachers.find(t => t.id === bd.teacherId)?.name || '—'})`).join(', ')}</div>
                        )}
                        {absentTeacherIds.length === 0 && breakDuties.length === 0 && <span>—</span>}
                </>
              );
            })()}
          </div>

          <div className="mt-8 flex justify-between text-xs font-bold uppercase tracking-widest text-black px-8">
            <div className="text-center w-48 border-t border-black pt-2">Incharge Sign</div>
            <div className="text-center w-48 border-t border-black pt-2">HM / Principal Sign</div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdjustmentPanel;