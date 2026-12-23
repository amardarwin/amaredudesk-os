import React, { useState, useRef, useCallback } from "react";
import {
  Teacher,
  MasterTimetable,
  Day,
  ValidationIssue,
  Subject,
} from "../types";
import { DAYS, PERIODS } from "../constants";
import { calculateConsecutiveStreak } from "../services/timetableLogic";
import { exportFullPageSheetsPdf } from "../../utils/pdfPrintEngine";
import {
  AlertTriangle,
  X,
  UserCog,
  Lock,
  Flame,
  Trash2,
  RotateCcw,
  UserMinus,
  LayoutGrid,
  FileDown,
} from "lucide-react";

interface MasterTableViewProps {
  teachers: Teacher[];
  timetable: MasterTimetable;
  validationIssues?: ValidationIssue[];
  onUpdateCell?: (
    day: Day,
    period: number,
    teacherId: string,
    classId: string,
    subject: Subject,
  ) => void;
  onClearCell?: (day: Day, period: number, teacherId: string) => void;
  onClearClass?: (classId: string) => void;
  onClearTeacherSchedule?: (teacherId: string) => void;
  isInchargeMode?: boolean;
}

const getDisplayDesignation = (teacher?: Teacher | null) => {
  if (!teacher || !teacher.name) return null;
  const rankKeywords = ["HM", "Principal", "Head Master", "Head Mistress"];
  const nameUpper = (teacher.name || '').toUpperCase();
  const desigUpper = (teacher.designation || '').toUpperCase();
  if (
    rankKeywords.some((keyword) => nameUpper.includes(keyword.toUpperCase())) &&
    [
      "MASTER",
      "MISTRESS",
      "HM",
      "PRINCIPAL",
      "HEAD MASTER",
      "HEAD MISTRESS",
    ].includes(desigUpper)
  )
    return null;
  return teacher.designation || null;
};

const LEVEL_CLASSES = ['Level 1', 'Level 2', 'Level 3'];
const LEVEL_SUBJECTS: Subject[] = ['English', 'Punjabi', 'Math'];
const isLevelClass = (classId: string) => classId.startsWith('Level');

const MasterTableView: React.FC<MasterTableViewProps> = ({
  teachers,
  timetable,
  validationIssues = [],
  onUpdateCell,
  onClearCell,
  onClearClass,
  onClearTeacherSchedule,
  isInchargeMode = false,
}) => {
  const [editingCell, setEditingCell] = useState<{
    day: Day;
    period: number;
    teacherId: string;
  } | null>(null);
  // Unified state: when a class is selected and needs a subject picker
  const [pendingClassForSubject, setPendingClassForSubject] = useState<{
    classId: string;
    subjects: Subject[];
    isLevel: boolean;
  } | null>(null);
  const [focusClass, setFocusClass] = useState<string | "ALL">("ALL");
  const [viewMode, setViewMode] = useState<"weekly" | "daily" | "consolidated" | "class-consolidated">("weekly");

  // Auto-set printMode based on viewMode
  const printMode = (viewMode === 'consolidated' || viewMode === 'class-consolidated') ? 'consolidated' : 'normal';

  // Day number mapping for consolidated grid
  const DAY_NUM: Record<string, number> = { MON: 1, TUE: 2, WED: 3, THU: 4, FRI: 5, SAT: 6 };

  // 🔥 iOS FIX: Synchronous ref to guard against blur race condition.
  // On iOS Safari/PWA, the native select picker fires onBlur BEFORE React
  // can process the state update from onChange → handleClassSelected.
  // This ref updates immediately (synchronously) so the blur handler can
  // reliably detect that a subject picker transition is in progress.
  const pendingSubjectRef = useRef(false);

  // 🔥 FIX 1: State to track which day is selected in Daily View
  const [selectedDay, setSelectedDay] = useState<Day>(DAYS[0]);

  const getIssuesForCell = (
    day: Day,
    period: number,
    teacherId: string,
    classId?: string,
  ) =>
    validationIssues.filter(
      (i) =>
        i.location?.day === day &&
        i.location?.period === period &&
        (i.location?.teacherId === teacherId ||
          (classId && i.location?.classId === classId)),
    );
  const getMaxStreakForDay = (teacherId: string, day: Day) => {
    let max = 0,
      cur = 0;
    PERIODS.forEach((p) => {
      if (timetable[day]?.[p]?.[teacherId]) {
        cur++;
        if (cur > max) max = cur;
      } else cur = 0;
    });
    return max;
  };

  const getLoadDots = (streak: number) => {
    if (streak === 0) return null;
    const color =
      streak >= 3
        ? "bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]"
        : streak === 2
          ? "bg-yellow-400 shadow-[0_0_8px_rgba(250,204,21,0.5)]"
          : "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]";
    return (
      <div className="flex gap-1 mt-1 justify-center no-print">
        {Array.from({ length: Math.min(streak, 3) }).map((_, i) => (
          <div key={i} className={`w-1.5 h-1.5 rounded-full ${color}`} />
        ))}
        {streak > 3 && (
          <div className="w-1.5 h-1.5 rounded-full bg-red-800 animate-pulse" />
        )}
      </div>
    );
  };

  const handleSaveEdit = useCallback((classId: string, subject: Subject) => {
    if (!isInchargeMode) return;
    if (editingCell && onUpdateCell) {
      if (classId === "CLEAR")
        onClearCell?.(
          editingCell.day,
          editingCell.period,
          editingCell.teacherId,
        );
      else
        onUpdateCell(
          editingCell.day,
          editingCell.period,
          editingCell.teacherId,
          classId,
          subject,
        );
      pendingSubjectRef.current = false;
      setEditingCell(null);
      setPendingClassForSubject(null);
    }
  }, [isInchargeMode, editingCell, onUpdateCell, onClearCell]);

  /** Get subjects a teacher can teach for a given class */
  const getSubjectsForClass = (teacher: Teacher, classId: string): Subject[] => {
    if (isLevelClass(classId)) {
      // For Level classes, show only level-eligible subjects the teacher can teach
      return LEVEL_SUBJECTS.filter((s) => teacher.subjects.includes(s));
    }
    // For regular classes, find all assignments for this class
    const matchingAssignments = teacher.assignments.filter((a) => a.classId === classId);
    if (matchingAssignments.length > 0) {
      return matchingAssignments.map((a) => a.subject);
    }
    // Fallback: teacher's general subjects
    return teacher.subjects.length > 0 ? teacher.subjects : ["Free Period" as Subject];
  };

  const handleClassSelected = useCallback((teacher: Teacher, classId: string) => {
    if (classId === "CLEAR") {
      handleSaveEdit("CLEAR", "Free Period" as Subject);
      return;
    }

    const subjects = getSubjectsForClass(teacher, classId);

    if (subjects.length === 1) {
      // Only one subject → auto-select
      handleSaveEdit(classId, subjects[0]);
    } else if (subjects.length > 1) {
      // Multiple subjects → show subject picker
      // 🔥 iOS FIX: Set ref SYNCHRONOUSLY before React processes the state update.
      // This ensures the class-select's onBlur handler (which fires before React
      // re-renders on iOS) will see that a subject picker is incoming.
      pendingSubjectRef.current = true;
      setPendingClassForSubject({
        classId,
        subjects,
        isLevel: isLevelClass(classId),
      });
    } else {
      // No subjects found — use first teacher subject or Free Period
      handleSaveEdit(classId, teacher.subjects[0] || ("Free Period" as Subject));
    }
  }, [handleSaveEdit]);

  const renderPeriodCell = (teacher: Teacher, day: Day, period: number) => {
    const entry = timetable[day]?.[period]?.[teacher.id];
    const cellIssues = getIssuesForCell(
      day,
      period,
      teacher.id,
      entry?.classId,
    );
    const hasError = cellIssues.some((i) => i.type === "ERROR");
    const isEditing =
      editingCell?.day === day &&
      editingCell?.period === period &&
      editingCell?.teacherId === teacher.id;
    const isDimmed =
      focusClass !== "ALL" && entry && entry.classId !== focusClass;
    const streakIfAssigned = calculateConsecutiveStreak(
      teacher.id,
      day,
      period,
      timetable,
      [],
    );
    const showsWarning = !entry && streakIfAssigned >= 3;

    return (
      <td
        key={period}
        onClick={() =>
          isInchargeMode &&
          !isEditing &&
          setEditingCell({ day, period, teacherId: teacher.id })
        }
        className={`p-1 border-r border-black min-w-[110px] h-16 print:h-[40px] print:p-0 transition-all relative text-center
          ${entry ? "bg-white dark:bg-gray-800" : "bg-gray-50/30 dark:bg-gray-900/50"}
          ${hasError ? "bg-red-50 dark:bg-red-900/20" : ""}
          ${isEditing && isInchargeMode ? "ring-2 ring-indigo-500 z-40 bg-white dark:bg-gray-800 shadow-xl" : ""}
          ${isDimmed ? "opacity-20 grayscale" : "opacity-100"} ${isInchargeMode ? "cursor-pointer" : "cursor-default"}
          print:border print:border-black print:bg-white print:opacity-100 print:grayscale-0`}
      >
        {isEditing && isInchargeMode ? (
          <div className="p-1 space-y-1 no-print">
            {pendingClassForSubject ? (
              /* 🔥 iOS FIX: Use BUTTONS instead of a <select> for the subject picker.
               * On iOS, a second <select> opening immediately after the first one closes
               * causes a blur cascade that closes everything before the user can interact.
               * Buttons are immune to this problem — they render inline, need no native
               * picker modal, and their onClick fires reliably on touch. */
              <div className="flex flex-col gap-1">
                <div className={`text-[9px] font-black uppercase text-center py-0.5 rounded ${pendingClassForSubject.isLevel ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>
                  Subject for {pendingClassForSubject.classId}
                </div>
                {pendingClassForSubject.subjects.map((s) => (
                  <button
                    key={s}
                    type="button"
                    className={`w-full text-[10px] font-black border-2 rounded p-1.5 text-left transition-colors bg-white text-black active:scale-95 ${
                      pendingClassForSubject.isLevel
                        ? 'border-amber-400 hover:bg-amber-50 active:bg-amber-100'
                        : 'border-emerald-400 hover:bg-emerald-50 active:bg-emerald-100'
                    }`}
                    onPointerDown={(e) => {
                      // Prevent any blur from firing before our handler runs
                      e.preventDefault();
                    }}
                    onClick={() => {
                      handleSaveEdit(pendingClassForSubject.classId, s);
                    }}
                  >
                    {s}
                  </button>
                ))}
                <button
                  type="button"
                  className="w-full text-[9px] font-bold text-gray-400 border border-gray-200 rounded p-1 mt-0.5 hover:bg-gray-50 active:bg-gray-100"
                  onPointerDown={(e) => e.preventDefault()}
                  onClick={() => {
                    pendingSubjectRef.current = false;
                    setPendingClassForSubject(null);
                    setEditingCell(null);
                  }}
                >
                  ✕ Cancel
                </button>
              </div>
            ) : (
              <select aria-label="Select class or action"
                autoFocus
                className="w-full text-[10px] font-black border-2 rounded p-1 outline-none bg-white text-black border-indigo-600"
                onChange={(e) => {
                  const s = e.target.value;
                  if (!s) return;
                  handleClassSelected(teacher, s);
                }}
                onBlur={() => {
                  // 🔥 iOS FIX: Check the SYNCHRONOUS ref, not async state.
                  // On iOS, onBlur fires before React processes the state update
                  // from handleClassSelected. The ref was set synchronously in
                  // handleClassSelected, so it's always up-to-date here.
                  setTimeout(() => {
                    if (!pendingSubjectRef.current) {
                      setEditingCell(null);
                      setPendingClassForSubject(null);
                    }
                  }, 300);
                }}
              >
                <option value="">Select...</option>
                <option value="CLEAR" className="text-red-500 font-bold">
                  CLEAR
                </option>
                {["6th", "7th", "8th", "9th", "10th"].map((c) => (
                  <option key={c} value={c}>
                    Class {c}
                  </option>
                ))}
                <option disabled>──────</option>
                {LEVEL_CLASSES.map((c) => (
                  <option key={c} value={c}>
                    {c} (6-8)
                  </option>
                ))}
              </select>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center h-full">
            {entry ? (
              <>
                <div
                  className={`font-black text-base leading-none print:text-black print:text-[16px] print:font-extrabold ${isLevelClass(entry.classId) ? "text-amber-600 dark:text-amber-400" : !isDimmed && focusClass !== "ALL" ? "text-indigo-600 dark:text-indigo-400 scale-110" : "text-gray-900 dark:text-white"}`}
                >
                  {entry.classId}
                </div>
                <div className={`text-[9px] print:text-[14px] font-black print:font-bold uppercase tracking-tighter mt-1 print:mt-0.5 print:text-black ${isLevelClass(entry.classId) ? "text-amber-500 dark:text-amber-500" : "text-gray-400 dark:text-gray-500"}`}>
                  {entry.subject}
                </div>
              </>
            ) : (
              <span className="text-gray-200 dark:text-gray-700 font-black print:text-black">
                -
              </span>
            )}
            {hasError && (
              <div className="absolute top-1 right-1 no-print">
                <AlertTriangle size={12} className="text-red-500" />
              </div>
            )}
          </div>
        )}
      </td>
    );
  };

  const chunks = [];
  for (let i = 0; i < teachers.length; i += 2)
    chunks.push(teachers.slice(i, i + 2));

  // 🔥 FIX 2: Chunk array for Daily View (Shows 12 teachers per page in print)
  const dailyChunks = [];
  for (let i = 0; i < teachers.length; i += 12)
    dailyChunks.push(teachers.slice(i, i + 12));

  return (
    <div className="space-y-6 transition-colors">
      <style type="text/css" media="print">
        {`@page {  margin: ${printMode === 'consolidated' ? '4mm 5mm 4mm 5mm' : '12mm 5mm'} !important; } * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          .print-consolidated { display: ${printMode === 'consolidated' ? 'block' : 'none'} !important; }
          .print-normal { display: ${printMode === 'normal' ? 'block' : 'none'} !important; }
          .no-print { display: none !important; height: 0 !important; overflow: hidden !important; margin: 0 !important; padding: 0 !important; }
        `}
      </style>

      {/* Controls (Hidden in Print) */}
      <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-100 dark:border-gray-700 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4 no-print transition-colors">
        <div className="flex flex-wrap items-center gap-4 w-full md:w-auto">
          <div className="flex items-center gap-1 bg-gray-100 dark:bg-gray-900 p-1 rounded-lg border border-gray-200 dark:border-gray-700">
            <button
              onClick={() => setViewMode("weekly")}
              className={`px-3 py-1.5 text-[10px] font-black uppercase rounded transition-all ${viewMode === "weekly" ? "bg-white dark:bg-gray-800 shadow text-indigo-600 dark:text-indigo-400" : "text-gray-500 hover:text-gray-700 dark:text-gray-400"}`}
            >
              Weekly Grid
            </button>
            <button
              onClick={() => setViewMode("consolidated")}
              className={`px-3 py-1.5 text-[10px] font-black uppercase rounded transition-all ${viewMode === "consolidated" ? "bg-white dark:bg-gray-800 shadow text-indigo-600 dark:text-indigo-400" : "text-gray-500 hover:text-gray-700 dark:text-gray-400"}`}
            >
              Consolidated Grid
            </button>
            <button
              onClick={() => setViewMode("class-consolidated")}
              className={`px-3 py-1.5 text-[10px] font-black uppercase rounded transition-all ${viewMode === "class-consolidated" ? "bg-white dark:bg-gray-800 shadow text-emerald-600 dark:text-emerald-400" : "text-gray-500 hover:text-gray-700 dark:text-gray-400"}`}
            >
              Class Consolidated
            </button>
          </div>

          <div className="flex items-center gap-1 bg-gray-100 dark:bg-gray-900 p-1 rounded-lg border border-gray-200 dark:border-gray-700">
            <button
              onClick={() => setViewMode("daily")}
              className={`px-3 py-1.5 text-[10px] font-black uppercase rounded transition-all ${viewMode === "daily" ? "bg-white dark:bg-gray-800 shadow text-indigo-600 dark:text-indigo-400" : "text-gray-500 hover:text-gray-700 dark:text-gray-400"}`}
            >
              Daily (Consolidated)
            </button>
          </div>

          {/* Day Selector — visible in Daily Mode only */}
          {viewMode === "daily" && (
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {DAYS.map((day) => (
                <button
                  key={day}
                  onClick={() => setSelectedDay(day)}
                  className={`px-3 py-1.5 text-[10px] font-black uppercase rounded-md transition-all ${
                    selectedDay === day
                      ? "bg-indigo-600 text-white shadow-md"
                      : "bg-gray-50 dark:bg-gray-800 text-gray-500 border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-700"
                  }`}
                >
                  {day}
                </button>
              ))}
            </div>
          )}
        </div>
        </div>

      {/* View Mode Rendering */}
      {viewMode === "weekly" && (
        // ======================= WEEKLY VIEW =======================
        <div className="space-y-8 print:space-y-0">
          {chunks.map((chunk, chunkIndex) => (
            <div
              key={chunkIndex}
              className="page-break print:block print:py-0 print:m-0"
            >
              <div className="mb-2 hidden print:block text-center border-b-2 border-black pb-1">
                <h1 className="text-xl font-black text-black uppercase tracking-tight">
                  Master Timetable Grid
                </h1>
                <p className="text-[10px] font-bold text-gray-800">
                  Full view of teacher assignments across the week (Page{" "}
                  {chunkIndex + 1})
                </p>
              </div>

              <div className="tt-scroll-wrap overflow-x-auto bg-white dark:bg-gray-900 rounded-lg shadow-2xl border-4 border-black print:shadow-none print:border-0 print:mb-0 transition-colors">
                <table className="w-full text-xs border-collapse print:border-2 print:border-black">
                  <thead>
                    <tr className="bg-black dark:bg-gray-800 text-white font-black uppercase text-center border-b-4 border-black print:bg-white print:text-black transition-colors">
                      <th className="p-4 border-r border-black text-left sticky left-0 bg-black dark:bg-gray-800 z-30 w-56 print:border print:border-black print:p-1.5 print:w-48 print:bg-white print:text-black">
                        Teacher Directory
                      </th>
                      <th className="p-4 border-r border-black w-24 print:border print:border-black print:p-1.5 print:bg-white print:text-black">
                        Day
                      </th>
                      {PERIODS.map((p) => (
                        <th
                          key={p}
                          className="p-4 border-r border-black min-w-[110px] print:border print:border-black print:p-1.5 print:bg-white print:text-black"
                        >
                          P{p}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {chunk.map((teacher, idxInChunk) => {
                      const teacherIndex = chunkIndex * 2 + idxInChunk;
                      return (
                        <React.Fragment key={teacher.id}>
                          {DAYS.map((day, dIdx) => (
                            <tr
                              key={`${teacher.id}-${day}`}
                              className={`border-b border-black hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors ${dIdx === DAYS.length - 1 ? "border-b-4 print:border-b-4" : "print:border-b"}`}
                            >
                              {dIdx === 0 && (
                                <td
                                  rowSpan={6}
                                  className="p-4 border-r border-black font-medium sticky left-0 bg-white dark:bg-gray-900 z-20 print:border print:border-black print:shadow-none print:p-1.5 print:bg-white"
                                >
                                  <div className="flex flex-col gap-1">
                                    <span className="text-[9px] font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-widest mb-1 flex justify-between print:text-black">
                                      Staff #{teacherIndex + 1}
                                    </span>
                                    <div className="font-black text-gray-900 dark:text-white text-sm print:text-black">
                                      {teacher.name}
                                    </div>
                                    {getDisplayDesignation(teacher) && (
                                      <div className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-tighter print:text-black">
                                        {getDisplayDesignation(teacher)}
                                      </div>
                                    )}
                                    <div className="mt-2 text-[9px] font-black bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 px-2 py-0.5 rounded-md inline-block print:text-black print:border print:border-black">
                                      Limit: {teacher.weeklyLimit}P
                                    </div>
                                  </div>
                                </td>
                              )}
                              <td className="p-3 border-r border-black text-center bg-gray-50 dark:bg-gray-800/50 print:bg-white print:border print:border-black print:p-0">
                                <span className="font-black text-gray-900 dark:text-white uppercase print:text-black print:text-xs">
                                  {day}
                                </span>
                                <div className="no-print">
                                  {getLoadDots(
                                    getMaxStreakForDay(teacher.id, day),
                                  )}
                                </div>
                              </td>
                              {PERIODS.map((period) =>
                                renderPeriodCell(teacher, day, period),
                              )}
                            </tr>
                          ))}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}

      {viewMode === "daily" && (
        // ======================= DAILY VIEW =======================
        <div className="space-y-8 print:space-y-0">
          {dailyChunks.map((chunk, chunkIndex) => (
            <div
              key={chunkIndex}
              className="page-break print:block print:py-0 print:m-0"
            >
              <div className="mb-2 hidden print:block text-center border-b-2 border-black pb-1">
                <h1 className="text-xl font-black text-black uppercase tracking-tight">
                  Daily Timetable - {selectedDay}
                </h1>
                <p className="text-[10px] font-bold text-gray-800">
                  Consolidated view for {selectedDay} (Page {chunkIndex + 1})
                </p>
              </div>

              <div className="tt-scroll-wrap overflow-x-auto bg-white dark:bg-gray-900 rounded-lg shadow-2xl border-4 border-black print:shadow-none print:border-0 print:mb-0 transition-colors">
                <table className="w-full text-xs border-collapse print:border-2 print:border-black">
                  <thead>
                    <tr className="bg-black dark:bg-gray-800 text-white font-black uppercase text-center border-b-4 border-black print:bg-white print:text-black transition-colors">
                      <th className="p-4 border-r border-black text-left sticky left-0 bg-black dark:bg-gray-800 z-30 w-56 print:border print:border-black print:p-1.5 print:w-48 print:bg-white print:text-black">
                        Teacher Directory
                      </th>
                      {PERIODS.map((p) => (
                        <th
                          key={p}
                          className="p-4 border-r border-black min-w-[110px] print:border print:border-black print:p-1.5 print:bg-white print:text-black"
                        >
                          P{p}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {chunk.map((teacher, idxInChunk) => {
                      const teacherIndex = chunkIndex * 12 + idxInChunk;
                      return (
                        <tr
                          key={teacher.id}
                          className="border-b border-black hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors print:border-b"
                        >
                          <td className="p-4 border-r border-black font-medium sticky left-0 bg-white dark:bg-gray-900 z-20 print:border print:border-black print:shadow-none print:p-1.5 print:bg-white">
                            <div className="flex flex-col gap-1">
                              <span className="text-[9px] font-black text-indigo-600 dark:text-indigo-400 uppercase tracking-widest mb-1 flex justify-between print:text-black">
                                Staff #{teacherIndex + 1}
                              </span>
                              <div className="font-black text-gray-900 dark:text-white text-sm print:text-black">
                                {teacher.name}
                              </div>
                              {getDisplayDesignation(teacher) && (
                                <div className="text-[10px] font-bold text-gray-400 dark:text-gray-500 uppercase tracking-tighter print:text-black">
                                  {getDisplayDesignation(teacher)}
                                </div>
                              )}
                              <div className="mt-2 text-[9px] font-black bg-gray-100 dark:bg-gray-800 text-gray-500 dark:text-gray-400 px-2 py-0.5 rounded-md inline-block print:text-black print:border print:border-black">
                                Limit: {teacher.weeklyLimit}P
                              </div>
                            </div>
                          </td>
                          {/* 🔥 FIX 5: Render exact periods for the SELECTED DAY only */}
                          {PERIODS.map((period) =>
                            renderPeriodCell(teacher, selectedDay, period),
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ======================= CONSOLIDATED WEEKLY GRID ======================= */}
      {viewMode === "consolidated" && (() => {
        type CellGroup = { classId: string; subject: string; days: number[] };
        const buildConsolidated = (teacher: Teacher, period: number): CellGroup[] => {
          const groups: Record<string, CellGroup> = {};
          DAYS.forEach(day => {
            const entry = timetable[day]?.[period]?.[teacher.id];
            if (!entry) return;
            const key = `${entry.classId}|${entry.subject}`;
            if (!groups[key]) groups[key] = { classId: entry.classId, subject: entry.subject, days: [] };
            groups[key].days.push(DAY_NUM[day] || 0);
          });
          return Object.values(groups);
        };

        return (
          <div className="print-consolidated print:bg-white print:text-black">
            <div className="text-center mb-3 border-b-2 border-black pb-2 hidden print:block">
              <h1 className="text-lg font-black text-black uppercase tracking-widest">Consolidated Weekly Timetable</h1>
              <p className="text-[9px] font-bold text-gray-600">1=MON  2=TUE  3=WED  4=THU  5=FRI  6=SAT</p>
            </div>

            <div className="tt-scroll-wrap overflow-x-auto bg-white dark:bg-gray-900 rounded-lg shadow-2xl border-4 border-black print:shadow-none print:border-2 print:mb-0 transition-colors">
              <table className="w-full text-xs border-collapse print:text-[9px]">
                <thead>
                  <tr className="bg-black dark:bg-gray-800 text-white font-black uppercase text-center border-b-4 border-black print:bg-white print:text-black print:border-b-2">
                    <th className="p-3 border-r border-black text-left sticky left-0 bg-black dark:bg-gray-800 z-30 w-48 print:p-1 print:bg-white print:text-black print:w-[110px] print:border-r-2">Teacher</th>
                    {PERIODS.map(p => <th key={p} className="p-3 border-r border-black print:p-1">P{p}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {teachers.map(teacher => (
                    <tr key={teacher.id} className="border-b border-black text-center bg-white dark:bg-gray-900 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors" style={{ breakInside: 'avoid', pageBreakInside: 'avoid' }}>
                      <td className="p-3 border-r border-black text-left sticky left-0 bg-white dark:bg-gray-900 z-20 print:p-1 print:border-r-2">
                        <div className="font-black text-sm text-gray-900 dark:text-white print:text-[10px] print:text-black">{teacher.name}</div>
                        {getDisplayDesignation(teacher) && <div className="text-[9px] font-bold text-gray-400 dark:text-gray-500 uppercase print:text-[7px] print:text-gray-500">{getDisplayDesignation(teacher)}</div>}
                      </td>
                      {PERIODS.map(p => {
                        const groups = buildConsolidated(teacher, p);
                        if (groups.length === 0) {
                          return <td key={p} className="p-2 border-r border-black text-gray-200 dark:text-gray-700 print:p-0.5 print:text-gray-300">—</td>;
                        }
                        return (
                          <td key={p} className="p-2 border-r border-black align-middle text-center print:p-0.5">
                            {groups.map((g, gi) => (
                              <div key={gi} className={`text-center ${gi > 0 ? 'mt-1 pt-1 border-t border-gray-200 dark:border-gray-700 print:mt-0.5 print:pt-0.5 print:border-gray-300' : ''}`}>
                                <div className="text-sm font-black text-gray-900 dark:text-white leading-tight print:text-[10px] print:text-black">{g.classId}</div>
                                <div className="text-[9px] font-bold text-gray-400 dark:text-gray-500 uppercase print:text-[7px] print:text-gray-600">{g.subject}</div>
                                <div className="text-[10px] font-black text-indigo-600 dark:text-indigo-400 print:text-[8px] print:text-gray-500">{g.days.join(',')}</div>
                              </div>
                            ))}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      })()}

      {/* ======================= CLASS CONSOLIDATED GRID (Periods 1-8 x Classes 6th-10th) ======================= */}
      {viewMode === "class-consolidated" && (() => {
        const defaultClasses = ["6th", "7th", "8th", "9th", "10th"];
        const extraClasses = new Set<string>();
        DAYS.forEach(day => {
          PERIODS.forEach(p => {
            Object.values(timetable[day]?.[p] || {}).forEach(entry => {
              if (entry?.classId && !defaultClasses.includes(entry.classId)) {
                extraClasses.add(entry.classId);
              }
            });
          });
        });
        const allClasses = [...defaultClasses, ...Array.from(extraClasses)];

        type ClassCellGroup = { subject: string; teacherName: string; days: number[] };
        const buildClassConsolidated = (classId: string, period: number): ClassCellGroup[] => {
          const groups: Record<string, ClassCellGroup> = {};
          DAYS.forEach(day => {
            Object.values(timetable[day]?.[period] || {}).forEach(entry => {
              if (!entry || entry.classId !== classId) return;
              const tName = teachers.find(t => t.id === entry.teacherId)?.name || entry.teacherId;
              const key = `${entry.subject}|${entry.teacherId}`;
              if (!groups[key]) groups[key] = { subject: entry.subject, teacherName: tName, days: [] };
              const dNum = DAY_NUM[day] || 0;
              if (!groups[key].days.includes(dNum)) groups[key].days.push(dNum);
            });
          });
          return Object.values(groups);
        };

        const handleExportClassConsolidatedPdf = () => {
          const headers = ["PERIOD", ...allClasses.map(c => `Class ${c}`)];
          const rows = PERIODS.map(p => {
            const cells = allClasses.map(cls => {
              const groups = buildClassConsolidated(cls, p);
              if (groups.length === 0) return "—";
              return groups.map(g => `${g.subject}\n${g.teacherName} (${g.days.join(",")})`).join("\n---\n");
            });
            return [`P${p}`, ...cells];
          });
          exportFullPageSheetsPdf({
            pages: [{
              title: "CLASS CONSOLIDATED MASTER TIMETABLE",
              subtitle: "AmaREduDesk OS  •  1=MON  2=TUE  3=WED  4=THU  5=FRI  6=SAT",
              badgeText: `${allClasses.length} Classes  •  ${PERIODS.length} Periods`,
              headers,
              rows,
              footerLeft: `Date: ${new Date().toLocaleDateString("en-GB")}`,
              footerCenter: "Timetable Incharge: ___________________",
              footerRight: "HM / Principal: ___________________",
            }],
            paperSize: "a4",
            orientation: "landscape",
            colorMode: "color",
            filename: `Class_Consolidated_Timetable_${new Date().toISOString().slice(0, 10)}.pdf`,
          });
        };

        return (
          <div className="print-consolidated print:bg-white print:text-black space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 no-print bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 px-4 py-2.5 rounded-xl">
              <div className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                Class Consolidated Grid (Periods P1–P8 × Classes) • <span className="font-mono text-[11px]">1=MON, 2=TUE, 3=WED, 4=THU, 5=FRI, 6=SAT</span>
              </div>
              <button
                type="button"
                onClick={handleExportClassConsolidatedPdf}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-sm transition"
              >
                <FileDown size={14} /> Save 1-Page PDF
              </button>
            </div>

            <div className="text-center mb-3 border-b-2 border-black pb-2 hidden print:block">
              <h1 className="text-lg font-black text-black uppercase tracking-widest">Class Consolidated Master Timetable</h1>
              <p className="text-[9px] font-bold text-gray-600">1=MON  2=TUE  3=WED  4=THU  5=FRI  6=SAT</p>
            </div>

            <div className="tt-scroll-wrap overflow-x-auto bg-white dark:bg-gray-900 rounded-lg shadow-2xl border-4 border-black print:shadow-none print:border-2 print:mb-0 transition-colors">
              <table className="w-full text-xs border-collapse print:text-[9px]">
                <thead>
                  <tr className="bg-black dark:bg-gray-800 text-white font-black uppercase text-center border-b-4 border-black print:bg-white print:text-black print:border-b-2">
                    <th className="p-3 border-r border-black text-center sticky left-0 bg-black dark:bg-gray-800 z-30 w-24 print:p-1 print:bg-white print:text-black print:w-16 print:border-r-2">Period</th>
                    {allClasses.map(cls => (
                      <th key={cls} className="p-3 border-r border-black min-w-[130px] print:p-1 print:min-w-0">
                        Class {cls}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {PERIODS.map(p => (
                    <tr key={p} className="border-b border-black text-center bg-white dark:bg-gray-900 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors" style={{ breakInside: 'avoid', pageBreakInside: 'avoid' }}>
                      <td className="p-3 border-r border-black text-center font-black text-base sticky left-0 bg-gray-50 dark:bg-gray-800 text-indigo-700 dark:text-indigo-300 z-20 print:p-1 print:bg-white print:text-black print:text-xs print:border-r-2">
                        P{p}
                      </td>
                      {allClasses.map(cls => {
                        const groups = buildClassConsolidated(cls, p);
                        if (groups.length === 0) {
                          return <td key={cls} className="p-2 border-r border-black text-gray-200 dark:text-gray-700 print:p-0.5 print:text-gray-300">—</td>;
                        }
                        return (
                          <td key={cls} className="p-2 border-r border-black align-middle text-center print:p-0.5">
                            {groups.map((g, gi) => (
                              <div key={gi} className={`text-center ${gi > 0 ? 'mt-1.5 pt-1.5 border-t border-gray-200 dark:border-gray-700 print:mt-0.5 print:pt-0.5 print:border-gray-300' : ''}`}>
                                <div className="text-sm font-black text-gray-900 dark:text-white leading-tight print:text-[10px] print:text-black">{g.subject}</div>
                                <div className="text-[11px] font-bold text-gray-600 dark:text-gray-300 print:text-[8px] print:text-gray-700">{g.teacherName}</div>
                                <div className="text-[10px] font-black text-emerald-600 dark:text-emerald-400 print:text-[8px] print:text-gray-500">{g.days.join(',')}</div>
                              </div>
                            ))}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      })()}
    </div>
  );
};

export default MasterTableView;
