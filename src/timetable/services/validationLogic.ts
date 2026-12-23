import { MasterTimetable, Teacher, ValidationIssue, Day, Subject, Substitution } from '../types';
import { DAYS, PERIODS } from '../constants';
import {
  isHMTeacher, isGrading, isCore,
  SENIOR_CLASSES, BEFORE_RECESS, AFTER_RECESS,
  FIXED_SCIENCE_SLOTS, SCIENCE_PERIOD_RULES,
  isTeacherBusy, countConsecutiveWithSubs
} from './timetableLogic';

export const validateTimetable = (
  timetable: MasterTimetable,
  teachers: Teacher[]
): ValidationIssue[] => {
  const issues: ValidationIssue[] = [];

  const classesToCheck = Array.from(
    new Set(teachers.flatMap(t => t.assignments?.map(a => a.classId) || []))
  );

  DAYS.forEach(day => {
    PERIODS.forEach(period => {
      const entries = Object.entries(timetable[day]?.[period] || {});
      const classEntries = entries.map(([, e]) => e.classId);

      // 1. Class double-booked
      const classUsage: Record<string, string[]> = {};
      entries.forEach(([tId, entry]) => {
        if (!classUsage[entry.classId]) classUsage[entry.classId] = [];
        classUsage[entry.classId].push(tId);
      });
      Object.entries(classUsage).forEach(([cId, tIds]) => {
        if (tIds.length > 1) issues.push({
          id: `conf-${day}-${period}-${cId}`, type: 'ERROR',
          message: `Class ${cId} has ${tIds.length} teachers at once on ${day} P${period}!`,
          location: { day, period, classId: cId }
        });
      });

      // 2. Vacant period
      classesToCheck.forEach(cId => {
        if (!classEntries.includes(cId)) issues.push({
          id: `vacant-${day}-${period}-${cId}`, type: 'ERROR',
          message: `Vacant: Class ${cId} has no teacher on ${day} P${period}.`,
          location: { day, period, classId: cId }
        });
      });

      // 3. Grading in Period 1
      entries.forEach(([tId, entry]) => {
        if (isGrading(entry.subject) && period === 1) issues.push({
          id: `grading-p1-${day}-${tId}`, type: 'ERROR',
          message: `${entry.subject} (grading) MUST NOT be in Period 1 on ${day}.`,
          location: { day, period: 1, teacherId: tId, classId: entry.classId }
        });
      });

      // 4. HM in Period 1
      entries.forEach(([tId]) => {
        const teacher = teachers.find(t => t.id === tId);
        if (teacher && isHMTeacher(teacher) && period === 1) issues.push({
          id: `hm-p1-${day}-${tId}`, type: 'WARNING',
          message: `HM/Principal ${teacher.name} is in Period 1 on ${day}.`,
          location: { day, period: 1, teacherId: tId }
        });
      });

      // ── SCIENCE PERIOD RULE CHECKS ──────────────────────

      // 5. 8th/9th/10th Science must be in P1-P5
      entries.forEach(([tId, entry]) => {
        if (entry.subject === 'Science' && SENIOR_CLASSES.includes(entry.classId) && period > 5) {
          issues.push({
            id: `sci-senior-late-${day}-${period}-${tId}`, type: 'ERROR',
            message: `SCIENCE RULE: Class ${entry.classId} Science MUST be in Periods 1-5. Found on ${day} P${period}.`,
            location: { day, period, classId: entry.classId, teacherId: tId }
          });
        }
      });

      // 6. 6th/7th Science must be in P6 or P7
      entries.forEach(([tId, entry]) => {
        if (entry.subject === 'Science' &&
          (entry.classId === '6th' || entry.classId === '7th') &&
          (period < 6 || period > 7)) {
          // Allow P8 as fallback but warn
          if (period === 8) {
            issues.push({
              id: `sci-junior-p8-${day}-${period}-${tId}`, type: 'WARNING',
              message: `Class ${entry.classId} Science should be in P6 or P7. Found in P8 on ${day} (fallback used).`,
              location: { day, period, classId: entry.classId, teacherId: tId }
            });
          } else {
            issues.push({
              id: `sci-junior-wrong-${day}-${period}-${tId}`, type: 'ERROR',
              message: `SCIENCE RULE: Class ${entry.classId} Science should be in Periods 6 or 7. Found on ${day} P${period}.`,
              location: { day, period, classId: entry.classId, teacherId: tId }
            });
          }
        }
      });

      // 7. Grading on SAT → P7
      if (day === Day.SAT) {
        entries.forEach(([tId, entry]) => {
          if (isGrading(entry.subject) && period !== 7) issues.push({
            id: `grading-sat-${period}-${tId}`, type: 'WARNING',
            message: `${entry.subject} on Saturday should be Period 7, not P${period}.`,
            location: { day, period, teacherId: tId, classId: entry.classId }
          });
        });
      }

      // 8. Grading on weekdays → P7 or P8
      if (day !== Day.SAT) {
        entries.forEach(([tId, entry]) => {
          if (isGrading(entry.subject) && period < 7) issues.push({
            id: `grading-weekday-${day}-${period}-${tId}`, type: 'WARNING',
            message: `${entry.subject} on ${day} should be P7 or P8, found P${period}.`,
            location: { day, period, teacherId: tId, classId: entry.classId }
          });
        });
      }
    });

    // Per-teacher day-level checks
    teachers.forEach(teacher => {
      const assignedPeriods = PERIODS.filter(p => !!timetable[day]?.[p]?.[teacher.id]);
      if (assignedPeriods.length === 0) return;

      const beforeCount = assignedPeriods.filter(p => BEFORE_RECESS.includes(p)).length;
      const afterCount = assignedPeriods.filter(p => AFTER_RECESS.includes(p)).length;

      // 9. Max 3 consecutive teaching
      let teachStreak = 0;
      PERIODS.forEach(period => {
        if (timetable[day]?.[period]?.[teacher.id]) {
          teachStreak++;
          if (teachStreak > 3) issues.push({
            id: `streak-teach-${day}-${period}-${teacher.id}`, type: 'WARNING',
            message: `${teacher.name} has ${teachStreak} consecutive teaching periods on ${day}. Max 3.`,
            location: { day, period, teacherId: teacher.id }
          });
        } else { teachStreak = 0; }
      });

      // 10. Max 2 consecutive free
      let freeStreak = 0, freeStart = 0;
      PERIODS.forEach(period => {
        if (!timetable[day]?.[period]?.[teacher.id]) {
          if (freeStreak === 0) freeStart = period;
          freeStreak++;
          if (freeStreak > 2) issues.push({
            id: `streak-free-${day}-${period}-${teacher.id}`, type: 'WARNING',
            message: `${teacher.name} has ${freeStreak} consecutive free periods on ${day} (P${freeStart}-P${period}).`,
            location: { day, period, teacherId: teacher.id }
          });
        } else { freeStreak = 0; freeStart = 0; }
      });

      // 11. All before recess only
      if (beforeCount >= 3 && afterCount === 0) issues.push({
        id: `all-before-${day}-${teacher.id}`, type: 'WARNING',
        message: `${teacher.name} has ALL ${beforeCount} periods BEFORE recess on ${day}. Must have 1 after.`,
        location: { day, period: 1, teacherId: teacher.id }
      });

      // 12. Completely vacant after recess
      if (beforeCount >= 2 && afterCount === 0) issues.push({
        id: `vacant-after-${day}-${teacher.id}`, type: 'WARNING',
        message: `${teacher.name} is completely vacant after recess on ${day}.`,
        location: { day, period: 6, teacherId: teacher.id }
      });

      // 13. All 3 after-recess continuous
      if (AFTER_RECESS.every(p => !!timetable[day]?.[p]?.[teacher.id])) issues.push({
        id: `all-after-${day}-${teacher.id}`, type: 'WARNING',
        message: `${teacher.name} has ALL 3 after-recess periods (P6,P7,P8) on ${day}. Break continuity.`,
        location: { day, period: 6, teacherId: teacher.id }
      });
    });
  });

  // 14. Incharge Period 1 Rule
  teachers.forEach(teacher => {
    if (!teacher.classInchargeOf) return;
    DAYS.forEach(day => {
      const p1 = timetable[day]?.[1];
      if (!p1) { issues.push({ id: `incharge-missing-${day}-${teacher.id}`, type: 'ERROR', message: `Period 1 missing on ${day} — Incharge ${teacher.name} unverified.`, location: { day, period: 1, teacherId: teacher.id } }); return; }
      const entry = p1[teacher.id];
      if (!entry) issues.push({ id: `incharge-absent-${day}-${teacher.id}`, type: 'ERROR', message: `INCHARGE RULE: ${teacher.name} NOT in Period 1 on ${day}.`, location: { day, period: 1, teacherId: teacher.id, classId: teacher.classInchargeOf } });
      else if (entry.classId !== teacher.classInchargeOf) issues.push({ id: `incharge-wrong-${day}-${teacher.id}`, type: 'ERROR', message: `INCHARGE RULE: ${teacher.name} in P1 on ${day} teaching ${entry.classId}, not ${teacher.classInchargeOf}.`, location: { day, period: 1, teacherId: teacher.id, classId: teacher.classInchargeOf } });
      const conflict = Object.entries(p1).find(([tid, e]) => tid !== teacher.id && e.classId === teacher.classInchargeOf);
      if (conflict) { const other = teachers.find(t => t.id === conflict[0]); issues.push({ id: `incharge-conflict-${day}-${teacher.id}`, type: 'ERROR', message: `INCHARGE CONFLICT: ${other?.name || conflict[0]} in P1 of ${teacher.classInchargeOf} on ${day}. Belongs to ${teacher.name}.`, location: { day, period: 1, teacherId: conflict[0], classId: teacher.classInchargeOf } }); }
    });
  });

  // 15. Fixed Science Slots
  FIXED_SCIENCE_SLOTS.forEach(({ classId, subject, day, period }) => {
    const hasEntry = Object.values(timetable[day]?.[period] || {}).some(e => e.classId === classId && e.subject === subject);
    if (!hasEntry) issues.push({ id: `fixed-sci-${day}-${period}-${classId}`, type: 'ERROR', message: `FIXED SLOT VIOLATED: Class ${classId} Science MUST be on ${day} P${period}.`, location: { day, period, classId } });
  });

  // 16. 9th/10th must have 1 Science at P8 per week
  ['9th', '10th'].forEach(classId => {
    const hasP8 = DAYS.some(day =>
      Object.values(timetable[day]?.[8] || {}).some(e => e.classId === classId && e.subject === 'Science')
    );
    if (!hasP8) issues.push({
      id: `sci-p8-missing-${classId}`, type: 'WARNING',
      message: `Class ${classId} Science should have 1 period at P8 somewhere in the week.`,
      location: { day: Day.MON, period: 8, classId }
    });
  });

  // 17. Weekly limit
  teachers.forEach(teacher => {
    let total = 0;
    DAYS.forEach(day => PERIODS.forEach(p => { if (timetable[day]?.[p]?.[teacher.id]) total++; }));
    if (total > teacher.weeklyLimit) issues.push({
      id: `overload-${teacher.id}`, type: 'WARNING',
      message: `${teacher.name} has ${total} periods this week — exceeds limit of ${teacher.weeklyLimit}.`,
      location: { day: Day.MON, period: 1, teacherId: teacher.id }
    });
  });

  return issues;
};

// ─────────────────────────────────────────────────────────────
// ADJUSTMENT VALIDATION
// ─────────────────────────────────────────────────────────────

export const validateAdjustments = (
  timetable: MasterTimetable, teachers: Teacher[], substitutions: Substitution[]
): ValidationIssue[] => {
  const issues: ValidationIssue[] = [];
  const subsByDay = new Map<Day, Substitution[]>();
  substitutions.forEach(sub => {
    if (!subsByDay.has(sub.day)) subsByDay.set(sub.day, []);
    subsByDay.get(sub.day)!.push(sub);
  });

  subsByDay.forEach((daySubs, day) => {
    teachers.forEach(teacher => {
      const teacherSubs = daySubs.filter(s => s.substituteTeacherId === teacher.id);
      if (teacherSubs.length === 0) return;

      teacherSubs.forEach(sub => {
        const period = sub.period;
        const streak = countConsecutiveWithSubs(teacher.id, day, period, timetable, daySubs);
        if (streak > 3) issues.push({ id: `adj-streak-${day}-${period}-${teacher.id}`, type: 'ERROR', message: `ADJUSTMENT: ${teacher.name} would have ${streak} consecutive periods on ${day} P${period}. Max 3.`, location: { day, period, teacherId: teacher.id } });
        if (isHMTeacher(teacher)) issues.push({ id: `adj-hm-${day}-${period}-${teacher.id}`, type: 'WARNING', message: `ADJUSTMENT: HM/Principal ${teacher.name} assigned as substitute on ${day} P${period}.`, location: { day, period, teacherId: teacher.id } });
        if (timetable[day]?.[period]?.[teacher.id]) issues.push({ id: `adj-busy-${day}-${period}-${teacher.id}`, type: 'ERROR', message: `ADJUSTMENT CONFLICT: ${teacher.name} already has a class on ${day} P${period}.`, location: { day, period, teacherId: teacher.id } });
      });

      let freeStreak = 0, freeStart = 0;
      PERIODS.forEach(p => {
        const busy = isTeacherBusy(teacher.id, day, p, timetable, daySubs);
        if (!busy) {
          if (freeStreak === 0) freeStart = p;
          freeStreak++;
          if (freeStreak > 2) issues.push({ id: `adj-free-${day}-${p}-${teacher.id}`, type: 'WARNING', message: `ADJUSTMENT: ${teacher.name} has ${freeStreak} consecutive free periods on ${day} (P${freeStart}-P${p}).`, location: { day, period: p, teacherId: teacher.id } });
        } else { freeStreak = 0; freeStart = 0; }
      });
    });
  });

  return issues;
};