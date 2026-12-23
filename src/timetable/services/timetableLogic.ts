import { MasterTimetable, Teacher, Day, Substitution, Subject } from '../types';
import { DAYS, PERIODS } from '../constants';

// ─────────────────────────────────────────────────────────────
// CONSTANTS
// ─────────────────────────────────────────────────────────────

export const GRADING_SUBJECTS: Subject[] = ['Computer', 'Phy Edu', 'Art', 'W.L.'];
export const CORE_SUBJECTS: Subject[] = ['Math', 'Science', 'English', 'SST'];
export const SENIOR_CLASSES = ['8th', '9th', '10th'];
export const BEFORE_RECESS = [1, 2, 3, 4, 5];
export const AFTER_RECESS = [6, 7, 8];

/**
 * SCIENCE PERIOD RULES (Updated):
 *
 * Class 8th, 9th, 10th → Periods 1-5 ONLY (before recess) — STRICT
 *   + 9th  → 1 period at Period 8 per week (different day from fixed slot TUE)
 *   + 10th → 1 period at Period 8 per week (different day from fixed slot FRI)
 *
 * Class 6th → Periods 6, 7 (after recess)
 * Class 7th → Periods 6, 7 (after recess)
 *
 * Fixed slots (non-negotiable):
 *   Class 10th → Science → Friday    → Period 3
 *   Class 9th  → Science → Tuesday   → Period 2
 *   Class 8th  → Science → Wednesday → Period 2
 */

export const FIXED_SCIENCE_SLOTS = [
  { classId: '10th', subject: 'Science' as Subject, day: Day.FRI, period: 3 },
  { classId: '9th', subject: 'Science' as Subject, day: Day.TUE, period: 2 },
  { classId: '8th', subject: 'Science' as Subject, day: Day.WED, period: 2 },
];

// Science period preferences per class
export const SCIENCE_PERIOD_RULES: Record<string, { preferred: number[]; strict: boolean }> = {
  '6th': { preferred: [6, 7], strict: true }, // After recess P6-P7
  '7th': { preferred: [6, 7], strict: true }, // After recess P6-P7
  '8th': { preferred: [1, 2, 3, 4, 5], strict: true }, // Before recess STRICT
  '9th': { preferred: [1, 2, 3, 4, 5], strict: true }, // Before recess STRICT
  '10th': { preferred: [1, 2, 3, 4, 5], strict: true }, // Before recess STRICT
};

const WEEKDAYS: Day[] = [Day.MON, Day.TUE, Day.WED, Day.THU, Day.FRI];

// ─────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────

export const isTeacherBusy = (
  teacherId: string, day: Day, period: number,
  masterTimetable: MasterTimetable, substitutions: Substitution[]
): boolean => {
  if (masterTimetable?.[day]?.[period]?.[teacherId]) return true;
  if (substitutions?.some(s => s.substituteTeacherId === teacherId && s.period === period && s.day === day)) return true;
  return false;
};

export const calculateConsecutiveStreak = (
  teacherId: string, day: Day, period: number,
  masterTimetable: MasterTimetable, substitutions: Substitution[]
): number => {
  let streak = 1;
  for (let p = period - 1; p >= 1; p--) {
    if (isTeacherBusy(teacherId, day, p, masterTimetable, substitutions)) streak++; else break;
  }
  for (let p = period + 1; p <= 8; p++) {
    if (isTeacherBusy(teacherId, day, p, masterTimetable, substitutions)) streak++; else break;
  }
  return streak;
};

export const countConsecutiveWithSubs = (
  teacherId: string, day: Day, period: number,
  timetable: MasterTimetable, substitutions: Substitution[]
): number => {
  let count = 1;
  for (let p = period - 1; p >= 1; p--) {
    if (isTeacherBusy(teacherId, day, p, timetable, substitutions)) count++; else break;
  }
  for (let p = period + 1; p <= 8; p++) {
    if (isTeacherBusy(teacherId, day, p, timetable, substitutions)) count++; else break;
  }
  return count;
};

export const isHMTeacher = (teacher: Teacher): boolean => {
  const keywords = ['HM', 'Principal', 'Head Master', 'Head Mistress'];
  return keywords.some(k =>
    teacher.name.toUpperCase().includes(k.toUpperCase()) ||
    (teacher.designation || '').toUpperCase().includes(k.toUpperCase())
  );
};

export const isGrading = (subject: Subject): boolean => GRADING_SUBJECTS.includes(subject);
export const isCore = (subject: Subject): boolean => CORE_SUBJECTS.includes(subject);

const countConsecutiveTeaching = (
  teacherId: string, day: Day, period: number, timetable: MasterTimetable
): number => {
  let count = 1;
  for (let p = period - 1; p >= 1; p--) {
    if (timetable[day]?.[p]?.[teacherId]) count++; else break;
  }
  for (let p = period + 1; p <= 8; p++) {
    if (timetable[day]?.[p]?.[teacherId]) count++; else break;
  }
  return count;
};

const getTeacherDayLoad = (teacherId: string, day: Day, timetable?: MasterTimetable) => {
  const before = BEFORE_RECESS.filter(p => !!timetable?.[day]?.[p]?.[teacherId]).length;
  const after = AFTER_RECESS.filter(p => !!timetable?.[day]?.[p]?.[teacherId]).length;
  return { before, after, total: before + after };
};

const allAfterRecessBusy = (teacherId: string, day: Day, timetable?: MasterTimetable): boolean =>
  AFTER_RECESS.every(p => !!timetable?.[day]?.[p]?.[teacherId]);

const slotFree = (day: Day, period: number, classId: string, teacherId: string, timetable?: MasterTimetable): boolean => {
  if (timetable?.[day]?.[period]?.[teacherId]) return false;
  if (Object.values(timetable?.[day]?.[period] || {}).some((e: any) => e.classId === classId)) return false;
  return true;
};

// ─────────────────────────────────────────────────────────────
// SMART SUBSTITUTE
// ─────────────────────────────────────────────────────────────

export const findSmartSubstitute = (
  absentTeacherId: string, day: Day, period: number,
  classId: string, subject: Subject,
  masterTimetable: MasterTimetable, teachers: Teacher[],
  existingSubstitutions: Substitution[]
): { teacher: Teacher | null; isViolation: boolean; streak: number; reason?: string } => {
  const freeTeachers = teachers.filter(t =>
    t.id !== absentTeacherId &&
    !isTeacherBusy(t.id, day, period, masterTimetable, existingSubstitutions)
  );
  if (freeTeachers.length === 0) return { teacher: null, isViolation: false, streak: 0 };

  const scored = freeTeachers.map(t => {
    const streakIfAssigned = countConsecutiveWithSubs(t.id, day, period, masterTimetable, existingSubstitutions);
    const isViolation = streakIfAssigned > 3;
    const isHM = isHMTeacher(t);
    const { before, after } = getTeacherDayLoad(t.id, day, masterTimetable);
    const totalSubsToday = existingSubstitutions.filter(s => s.substituteTeacherId === t.id).length;
    let score = 0;
    if (t.subjects.includes(subject)) score += 150;
    if (t.classInchargeOf === classId) score += 80;
    if (isHM) score -= 300;
    if (streakIfAssigned > 3) score -= 999;
    if (AFTER_RECESS.includes(period) && allAfterRecessBusy(t.id, day, masterTimetable)) score -= 400;
    if (before > 0 && after > 0) score += 30;
    score -= totalSubsToday * 20;
    score -= (before + after) * 5;
    return { teacher: t, score, isViolation, streak: streakIfAssigned, isHM };
  });

  const nonHM = scored.filter(s => !s.isHM).sort((a, b) => b.score - a.score);
  const hmOnly = scored.filter(s => s.isHM).sort((a, b) => b.score - a.score);
  const best = nonHM.filter(s => !s.isViolation)[0] || nonHM[0] || hmOnly[0];
  if (!best) return { teacher: null, isViolation: false, streak: 0 };
  return { teacher: best.teacher, isViolation: best.isViolation, streak: best.streak };
};

// ─────────────────────────────────────────────────────────────
// ADJUSTMENT VALIDATOR
// ─────────────────────────────────────────────────────────────

export interface AdjustmentValidation {
  allowed: boolean; warnings: string[]; errors: string[];
}

export const validateAdjustmentAssignment = (
  substituteTeacherId: string, day: Day, period: number,
  masterTimetable: MasterTimetable, teachers: Teacher[], existingSubstitutions: Substitution[]
): AdjustmentValidation => {
  const warnings: string[] = [];
  const errors: string[] = [];
  const teacher = teachers.find(t => t.id === substituteTeacherId);
  if (!teacher) return { allowed: false, warnings, errors: ['Teacher not found'] };

  if (isTeacherBusy(substituteTeacherId, day, period, masterTimetable, existingSubstitutions)) {
    errors.push(`${teacher.name} is already busy in Period ${period} on ${day}.`);
    return { allowed: false, warnings, errors };
  }
  const streak = countConsecutiveWithSubs(substituteTeacherId, day, period, masterTimetable, existingSubstitutions);
  if (streak > 3) {
    warnings.push(`⚠️ ${teacher.name} would have ${streak} CONSECUTIVE periods on ${day} P${period}. Max 3 recommended.`);
  } else if (streak === 3) {
    warnings.push(`${teacher.name} will reach 3 consecutive periods on ${day}.`);
  }
  if (isHMTeacher(teacher)) warnings.push(`${teacher.name} is HM/Principal. Prefer another teacher.`);
  if (AFTER_RECESS.includes(period) && allAfterRecessBusy(substituteTeacherId, day, masterTimetable)) {
    errors.push(`${teacher.name} already has all 3 after-recess periods on ${day}.`);
    return { allowed: false, warnings, errors };
  }
  const { before, after } = getTeacherDayLoad(substituteTeacherId, day, masterTimetable);
  if (BEFORE_RECESS.includes(period) && after === 0 && before >= 2)
    warnings.push(`${teacher.name} will have ${before + 1} morning periods with none after recess.`);
  return { allowed: errors.length === 0, warnings, errors };
};

// ─────────────────────────────────────────────────────────────
// SLOT SCORING
// ─────────────────────────────────────────────────────────────

const scoreSlot = (
  teacher: Teacher, day: Day, period: number,
  asn: { classId: string; subject: Subject }, timetable: MasterTimetable
): number => {
  const { before, after } = getTeacherDayLoad(teacher.id, day, timetable);
  const isAfter = AFTER_RECESS.includes(period);
  const isBefore = BEFORE_RECESS.includes(period);
  const isSenior = SENIOR_CLASSES.includes(asn.classId);
  const gradingSubject = isGrading(asn.subject);
  const isScience = asn.subject === 'Science';

  let score = 100;

  // Hard blocks
  if (gradingSubject && period === 1) return -9999;
  if (isHMTeacher(teacher) && period === 1) return -9999;
  if (countConsecutiveTeaching(teacher.id, day, period, timetable) > 3) return -9999;
  if (isAfter && allAfterRecessBusy(teacher.id, day, timetable)) return -9999;

  // ── SCIENCE STRICT RULES ──────────────────────────────────
  if (isScience) {
    const rule = SCIENCE_PERIOD_RULES[asn.classId];
    if (rule) {
      if (rule.strict && !rule.preferred.includes(period)) return -9999; // Hard block
      if (rule.preferred.includes(period)) score += 200; // Strong preference
    }
    return score;
  }

  // Grading → specific slots
  if (gradingSubject) {
    if (day === Day.SAT && period === 7) score += 100;
    else if (day !== Day.SAT && period === 8) score += 80;
    else if (period === 7) score += 40;
    else if (period === 6) score += 20;
    else score -= 50;
    return score;
  }

  // Balance nudges
  if (after === 0 && isAfter) score += 50;
  if (before === 0 && isBefore) score += 50;
  if (before >= 4 && after === 0 && isBefore) score -= 40;

  // Core subjects for senior → morning
  if (isSenior && isCore(asn.subject) && isBefore) score += 30;
  if (isSenior && isCore(asn.subject) && isAfter) score -= 20;

  return score;
};

// ─────────────────────────────────────────────────────────────
// PHASE 1: Incharge Rule
// ─────────────────────────────────────────────────────────────

const applyInchargeRule = (timetable: MasterTimetable, teachers: Teacher[]): void => {
  teachers.forEach(teacher => {
    if (!teacher.classInchargeOf) return;
    const cls = teacher.classInchargeOf;
    const asn = teacher.assignments?.find(a => a.classId === cls);
    const subject = (asn?.subject || teacher.subjects?.[0] || 'Free Period') as Subject;
    DAYS.forEach((day: Day) => {
      if (!timetable[day]) timetable[day] = {} as any;
      if (!timetable[day][1]) timetable[day][1] = {};
      const slot = timetable[day][1];
      Object.keys(slot).forEach(tid => { if (slot[tid].classId === cls && tid !== teacher.id) delete slot[tid]; });
      if (slot[teacher.id] && slot[teacher.id].classId !== cls) delete slot[teacher.id];
      slot[teacher.id] = { classId: cls, subject, teacherId: teacher.id };
    });
  });
};

// ─────────────────────────────────────────────────────────────
// PHASE 2: Fixed Science Slots
// ─────────────────────────────────────────────────────────────

const applyFixedScienceSlots = (timetable: MasterTimetable, teachers: Teacher[]): void => {
  FIXED_SCIENCE_SLOTS.forEach(({ classId, subject, day, period }) => {
    const teacher = teachers.find(t => t.assignments?.some(a => a.classId === classId && a.subject === subject));
    if (!teacher) return;
    if (!timetable[day]) timetable[day] = {} as any;
    if (!timetable[day][period]) timetable[day][period] = {};
    const slot = timetable[day][period];
    Object.keys(slot).forEach(tid => { if (slot[tid].classId === classId) delete slot[tid]; });
    if (slot[teacher.id] && slot[teacher.id].classId !== classId) delete slot[teacher.id];
    slot[teacher.id] = { classId, subject, teacherId: teacher.id };
    console.log(`📌 Fixed Science: ${teacher.name} → ${classId} on ${day} P${period}`);
  });
};

// ─────────────────────────────────────────────────────────────
// PHASE 3: Science for ALL classes
// 8th/9th/10th → Periods 1-5 (STRICT)
// 6th/7th      → Periods 6-7 (STRICT)
// 9th/10th     → additionally 1 period at P8 per week
// ─────────────────────────────────────────────────────────────

const applyScienceRules = (timetable: MasterTimetable, teachers: Teacher[]): void => {

  // ── Senior Science (8th/9th/10th) → P1-P5 ──────────────
  ['8th', '9th', '10th'].forEach(classId => {
    const teacher = teachers.find(t => t.assignments?.some(a => a.classId === classId && a.subject === 'Science'));
    if (!teacher) return;
    const asn = teacher.assignments.find(a => a.classId === classId && a.subject === 'Science');
    if (!asn) return;

    let assigned = DAYS.reduce((count, day) =>
      count + PERIODS.filter(p =>
        timetable[day]?.[p]?.[teacher.id]?.classId === classId &&
        timetable[day]?.[p]?.[teacher.id]?.subject === 'Science'
      ).length, 0
    );

    // Assign remaining in P1-P5 only (fixed slots already done)
    for (const day of DAYS) {
      if (assigned >= asn.periodsPerWeek) break;
      for (const p of [2, 3, 4, 5, 1]) { // prefer 2-5, allow 1 as fallback
        if (!slotFree(day, p, classId, teacher.id, timetable)) continue;
        timetable[day][p][teacher.id] = { classId, subject: 'Science', teacherId: teacher.id };
        assigned++;
        break;
      }
    }
  });

  // ── 9th/10th: 1 period at P8 per week (different day from fixed) ─
  ['9th', '10th'].forEach(classId => {
    const teacher = teachers.find(t => t.assignments?.some(a => a.classId === classId && a.subject === 'Science'));
    if (!teacher) return;

    const fixedDay = FIXED_SCIENCE_SLOTS.find(s => s.classId === classId)?.day;
    const availDays = DAYS.filter(d => d !== fixedDay);

    // Check if P8 already assigned this week
    const alreadyP8 = availDays.some(day =>
      timetable[day]?.[8]?.[teacher.id]?.classId === classId &&
      timetable[day]?.[8]?.[teacher.id]?.subject === 'Science'
    );
    if (alreadyP8) return;

    for (const day of availDays) {
      if (slotFree(day, 8, classId, teacher.id, timetable)) {
        if (!timetable[day][8]) timetable[day][8] = {};
        timetable[day][8][teacher.id] = { classId, subject: 'Science', teacherId: teacher.id };
        console.log(`🔬 Science P8: ${teacher.name} → ${classId} on ${day} P8`);
        break;
      }
    }
  });

  // ── 6th/7th Science → P6 or P7 only ────────────────────
  ['6th', '7th'].forEach(classId => {
    const teacher = teachers.find(t => t.assignments?.some(a => a.classId === classId && a.subject === 'Science'));
    if (!teacher) return;
    const asn = teacher.assignments.find(a => a.classId === classId && a.subject === 'Science');
    if (!asn) return;

    let assigned = DAYS.reduce((count, day) =>
      count + PERIODS.filter(p =>
        timetable[day]?.[p]?.[teacher.id]?.classId === classId &&
        timetable[day]?.[p]?.[teacher.id]?.subject === 'Science'
      ).length, 0
    );

    for (const day of DAYS) {
      if (assigned >= asn.periodsPerWeek) break;
      for (const p of [6, 7]) {
        if (!slotFree(day, p, classId, teacher.id, timetable)) continue;
        if (!timetable[day][p]) timetable[day][p] = {};
        timetable[day][p][teacher.id] = { classId, subject: 'Science', teacherId: teacher.id };
        assigned++;
        break;
      }
    }

    // Fallback: P8 if P6/P7 not available
    for (const day of DAYS) {
      if (assigned >= asn.periodsPerWeek) break;
      if (!slotFree(day, 8, classId, teacher.id, timetable)) continue;
      if (!timetable[day][8]) timetable[day][8] = {};
      timetable[day][8][teacher.id] = { classId, subject: 'Science', teacherId: teacher.id };
      assigned++;
    }
  });
};

// ─────────────────────────────────────────────────────────────
// PHASE 4: Grading Subjects — SAT P7 | Weekdays P8
// ─────────────────────────────────────────────────────────────

const applyGradingRule = (timetable: MasterTimetable, teachers: Teacher[]): void => {
  teachers.forEach(teacher => {
    teacher.assignments?.forEach(asn => {
      if (!isGrading(asn.subject)) return;

      let assigned = DAYS.reduce((count, day) =>
        count + PERIODS.filter(p => timetable[day]?.[p]?.[teacher.id]?.classId === asn.classId).length, 0
      );

      // SAT → P7
      if (assigned < asn.periodsPerWeek && slotFree(Day.SAT, 7, asn.classId, teacher.id, timetable)) {
        if (!timetable[Day.SAT][7]) timetable[Day.SAT][7] = {};
        timetable[Day.SAT][7][teacher.id] = { classId: asn.classId, subject: asn.subject, teacherId: teacher.id };
        assigned++;
      }

      // Weekdays P8 then P7
      for (const p of [8, 7]) {
        for (const day of WEEKDAYS) {
          if (assigned >= asn.periodsPerWeek) break;
          if (!slotFree(day, p, asn.classId, teacher.id, timetable)) continue;
          if (!timetable[day][p]) timetable[day][p] = {};
          timetable[day][p][teacher.id] = { classId: asn.classId, subject: asn.subject, teacherId: teacher.id };
          assigned++;
        }
      }
    });
  });
};

// ─────────────────────────────────────────────────────────────
// PHASE 5: Remaining periods
// ─────────────────────────────────────────────────────────────

const assignRemainingPeriods = (timetable: MasterTimetable, teachers: Teacher[]): void => {
  teachers.forEach(teacher => {
    teacher.assignments?.forEach(asn => {
      // Skip Science and Grading — handled above
      if (isGrading(asn.subject) || asn.subject === 'Science') return;

      let assigned = DAYS.reduce((count, day) =>
        count + PERIODS.filter(p =>
          timetable[day]?.[p]?.[teacher.id]?.classId === asn.classId &&
          timetable[day]?.[p]?.[teacher.id]?.subject === asn.subject
        ).length, 0
      );
      if (assigned >= asn.periodsPerWeek) return;

      const isSenior = SENIOR_CLASSES.includes(asn.classId);
      const periodCandidates = isSenior && isCore(asn.subject)
        ? [2, 3, 4, 5, 6, 1, 7, 8]
        : [2, 3, 4, 5, 6, 1, 7, 8];

      for (const day of DAYS) {
        if (assigned >= asn.periodsPerWeek) break;
        const scored = periodCandidates
          .map(p => ({ p, score: scoreSlot(teacher, day, p, asn, timetable) }))
          .filter(s => s.score > -100)
          .sort((a, b) => b.score - a.score);

        for (const { p } of scored) {
          if (p === 1 && teacher.classInchargeOf === asn.classId) continue;
          if (!slotFree(day, p, asn.classId, teacher.id, timetable)) continue;
          if (!timetable[day][p]) timetable[day][p] = {};
          timetable[day][p][teacher.id] = { classId: asn.classId, subject: asn.subject, teacherId: teacher.id };
          assigned++;
          break;
        }
      }

      // Fallback
      if (assigned < asn.periodsPerWeek) {
        for (const day of DAYS) {
          if (assigned >= asn.periodsPerWeek) break;
          for (const p of PERIODS) {
            if (p === 1 && teacher.classInchargeOf === asn.classId) continue;
            if (!slotFree(day, p, asn.classId, teacher.id, timetable)) continue;
            if (!timetable[day][p]) timetable[day][p] = {};
            timetable[day][p][teacher.id] = { classId: asn.classId, subject: asn.subject, teacherId: teacher.id };
            assigned++;
            break;
          }
        }
      }
    });
  });
};

// ─────────────────────────────────────────────────────────────
// MAIN: generateBaseTimetable
// ─────────────────────────────────────────────────────────────

export const generateBaseTimetable = (teachers: Teacher[]): MasterTimetable => {
  const timetable: MasterTimetable = {} as MasterTimetable;
  DAYS.forEach(day => { timetable[day] = {}; PERIODS.forEach(p => { timetable[day][p] = {}; }); });

  console.log('📌 P1: Incharge rule...');
  applyInchargeRule(timetable, teachers);

  console.log('📌 P2: Fixed Science slots (10th/FRI/P3, 9th/TUE/P2, 8th/WED/P2)...');
  applyFixedScienceSlots(timetable, teachers);

  console.log('📌 P3: Science all classes (8/9/10→P1-5, 6/7→P6-7, 9/10→P8 once)...');
  applyScienceRules(timetable, teachers);

  console.log('📌 P4: Grading subjects (SAT→P7, weekdays→P8)...');
  applyGradingRule(timetable, teachers);

  console.log('📌 P5: Remaining periods...');
  assignRemainingPeriods(timetable, teachers);

  console.log('📌 P6: Re-enforce hard rules...');
  applyInchargeRule(timetable, teachers);
  applyFixedScienceSlots(timetable, teachers);

  console.log('✅ generateBaseTimetable complete');
  return timetable;
};