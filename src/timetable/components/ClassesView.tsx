import React, { useState } from 'react';
import { ClassRequirement, Teacher, MasterTimetable, TimetableEntry, SchoolSettings, Subject } from '../types';
import { DAYS, PERIODS } from '../constants';
import { GraduationCap, BookOpen, Clock, Edit2, Check, AlertTriangle, FileDown, Lock, Layers, Printer } from 'lucide-react';
import { triggerPrint } from '../utils/printHelper';
import { exportFullPageSheetsPdf, PaperSize, PrintColorMode } from '../../utils/pdfPrintEngine';

interface ClassesViewProps {
  requirements: ClassRequirement[];
  teachers: Teacher[];
  timetable: MasterTimetable;
  schoolSettings?: SchoolSettings;
  onUpdateRequirement?: (classId: string, subject: Subject, periods: number) => void;
  isInchargeMode?: boolean;
}

const LEVEL_ELIGIBLE_CLASSES = ['6th', '7th', '8th'];
const LEVEL_CLASSES = ['Level 1', 'Level 2', 'Level 3'];
const LEVEL_PERIODS = [1, 2, 3, 4]; // First 4 periods occupied by Level students

const ClassesView: React.FC<ClassesViewProps> = ({ requirements, teachers, timetable, schoolSettings, onUpdateRequirement, isInchargeMode = false }) => {
  const [editingClass, setEditingClass] = useState<string | null>(null);
  const [printLayout, setPrintLayout] = useState<'landscape' | 'portrait'>('landscape');
  const [paperSize, setPaperSize] = useState<PaperSize>('a4');
  const [colorMode, setColorMode] = useState<PrintColorMode>('color');

  // Track which Level is overlaid on each eligible class (empty = own timetable)
  const [levelOverlay, setLevelOverlay] = useState<Record<string, string>>({});

  // Check if any Level class has timetable data — if none, the level system is not in use
  const isLevelSystemActive = LEVEL_CLASSES.some(levelId =>
    DAYS.some(day => PERIODS.some(p =>
      (Object.values(timetable[day]?.[p] || {}) as TimetableEntry[]).some(e => e.classId === levelId)
    ))
  );

  // Filter out Level classes from the main list (they show inside 6th-8th)
  const displayRequirements = isLevelSystemActive
    ? requirements.filter(r => !LEVEL_CLASSES.includes(r.classId))
    : requirements;

  const handleExportClassPdf = () => {
    const pages = displayRequirements.map(req => {
      const incharge = teachers.find(t => t.classInchargeOf === req.classId);
      const totalPeriods = (req.requirements || []).reduce((acc, r) => acc + r.periodsPerWeek, 0);
      const headers = ['DAY', ...PERIODS.map(p => `P${p}`)];
      const rows = DAYS.map(day => {
        const dayCells = PERIODS.map(p => {
          const periodEntries = Object.values(timetable?.[day]?.[p] || {}) as TimetableEntry[];
          const entry = periodEntries.find(e => e.classId === req.classId);
          if (!entry) return '—';
          const tName = teachers.find(t => t.id === entry.teacherId)?.name || '';
          return `${entry.subject}\n${tName}`;
        });
        return [day, ...dayCells];
      });
      return {
        title: `CLASS ${req.classId} — WEEKLY TIMETABLE`,
        subtitle: `${schoolSettings?.name || 'AmaREduDesk OS'}  •  Class Incharge: ${incharge ? incharge.name : '—'}`,
        badgeText: `Weekly Load: ${totalPeriods} Periods`,
        headers,
        rows,
        footerLeft: `Date: ${new Date().toLocaleDateString('en-GB')}`,
        footerCenter: 'Class Incharge: ___________________',
        footerRight: 'HM / Principal: ___________________',
      };
    });
    exportFullPageSheetsPdf({
      pages,
      paperSize,
      orientation: printLayout,
      colorMode,
      filename: `Class_Timetables_${paperSize.toUpperCase()}_${printLayout}.pdf`,
    });
  };

  const hasTimetableData = timetable && Object.keys(timetable).length > 0 && DAYS.some(day =>
    timetable[day] && PERIODS.some(p => timetable[day]?.[p] && Object.keys(timetable[day][p]).length > 0)
  );

  const getPrintSheetHeightMm = () => {
    const dims: Record<PaperSize, [number, number]> = {
      a4: [210, 297],
      a3: [297, 420],
      legal: [216, 356],
    };
    const [shortSide, longSide] = dims[paperSize] || dims.a4;
    const pageHeight = printLayout === 'landscape' ? shortSide : longSide;
    return pageHeight - 24; // 6mm top + 6mm bottom margin + 12mm zero-spillover buffer
  };
  const printSheetHeightMm = getPrintSheetHeightMm();

  return (
    <div className="space-y-8 animate-in fade-in duration-500 print:space-y-0 print:block transition-colors">
      <style type="text/css" media="print">
        {`
          @page { size: ${paperSize} ${printLayout}; margin: 6mm; }
          * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          .no-print { display: none !important; height: 0 !important; margin: 0 !important; padding: 0 !important; }
          html, body, #root, main, header, section, .space-y-5, .space-y-6, .space-y-8, .space-y-16 {
            margin-top: 0 !important;
            padding-top: 0 !important;
            margin-bottom: 0 !important;
            padding-bottom: 0 !important;
          }
          body > div, #root > div, #root main > div {
            padding-top: 0 !important;
            margin-top: 0 !important;
          }
          main, #root main {
            padding: 0 !important;
            margin: 0 !important;
          }
          .space-y-5 > *, .space-y-6 > *, .space-y-8 > *, .space-y-16 > * {
            margin-top: 0 !important;
            margin-bottom: 0 !important;
          }
          .break-after-page { page-break-after: always !important; break-after: page !important; }
          .cls-print-sheet {
            height: ${printSheetHeightMm}mm !important;
            max-height: ${printSheetHeightMm}mm !important;
            display: flex !important;
            flex-direction: column !important;
            box-sizing: border-box !important;
            overflow: hidden !important;
            page-break-inside: avoid !important;
            break-inside: avoid !important;
            ${colorMode === 'bw' ? 'filter: grayscale(100%) contrast(1.15) !important;' : ''}
          }
          .cls-print-body {
            flex: 1 1 auto !important;
            display: flex !important;
            flex-direction: column !important;
            min-height: 0 !important;
          }
          .cls-print-table-wrap {
            flex: 1 1 auto !important;
            display: flex !important;
            flex-direction: column !important;
            min-height: 0 !important;
          }
          .cls-print-table {
            height: 100% !important;
            width: 100% !important;
            table-layout: fixed !important;
          }
          .cls-print-table tbody tr {
            height: calc(100% / 6) !important;
          }
        `}
      </style>

      {/* Top Header */}
      <div className="flex justify-between items-end no-print">
        <div>
          <h1 className="text-3xl font-black text-gray-900 dark:text-white tracking-tight">Academic Configuration</h1>
          <p className="text-gray-500 dark:text-gray-400 font-medium">Define period load for each class and subject</p>
        </div>

        <div className="flex items-center gap-3">
          <select aria-label="Select print layout" value={printLayout} onChange={(e) => setPrintLayout(e.target.value as 'landscape' | 'portrait')}
            className="bg-white dark:bg-gray-800 border-2 border-indigo-100 dark:border-gray-700 text-indigo-900 dark:text-white text-sm font-bold py-3 px-4 rounded-xl outline-none focus:border-indigo-500 transition-all cursor-pointer">
            <option value="landscape">📄 Landscape (Recommended)</option>
            <option value="portrait">📄 Portrait</option>
          </select>
          <select aria-label="Paper size" value={paperSize} onChange={(e) => setPaperSize(e.target.value as PaperSize)} className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-800 dark:text-white px-3 py-2.5 rounded-xl font-bold text-xs">
            <option value="a4">A4</option>
            <option value="a3">A3</option>
            <option value="legal">Legal</option>
          </select>
          <select aria-label="Print color mode" value={colorMode} onChange={(e) => setColorMode(e.target.value as PrintColorMode)} className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-800 dark:text-white px-3 py-2.5 rounded-xl font-bold text-xs">
            <option value="color">🎨 Colorful (B&amp;W Friendly)</option>
            <option value="bw">⬛ Pure B&amp;W</option>
          </select>
          <button onClick={handleExportClassPdf} className="bg-emerald-600 text-white px-4 py-2.5 rounded-xl font-black text-xs sm:text-sm hover:bg-emerald-700 transition-all shadow-md flex items-center gap-2">
            <FileDown size={18} /> Save Full-Page PDF
          </button>
          <button onClick={() => triggerPrint({ tab: 'classes', title: 'Class Timetables' })} className="bg-indigo-600 text-white px-4 py-2.5 rounded-xl font-black text-xs sm:text-sm hover:bg-indigo-700 transition-all shadow-md flex items-center gap-2">
            <Printer size={18} /> Print
          </button>
        </div>
      </div>

      {!hasTimetableData && (
        <div className="bg-amber-50 dark:bg-amber-900/20 border-2 border-amber-200 dark:border-amber-800/50 p-6 rounded-2xl flex items-center gap-4 no-print transition-colors">
          <AlertTriangle size={24} className="text-amber-600 dark:text-amber-500 shrink-0" />
          <div>
            <h4 className="text-sm font-black text-amber-900 dark:text-amber-400 uppercase">No Timetable Generated Yet</h4>
            <p className="text-xs text-amber-700 dark:text-amber-500/80 font-medium">Classwise timetables will appear here after you generate the master timetable.</p>
          </div>
        </div>
      )}

      {/* All Classes Grid */}
      <div className="grid grid-cols-1 gap-12 print:block print:gap-0">
        {displayRequirements.map((req, idx) => {
          const incharge = teachers.find(t => t.classInchargeOf === req.classId);
          const isEligibleForLevel = isLevelSystemActive && LEVEL_ELIGIBLE_CLASSES.includes(req.classId);
          const selectedLevel = levelOverlay[req.classId] || '';
          const totalPeriods = DAYS.reduce((acc, day) => acc + PERIODS.reduce((pAcc, p) => {
            const hasClass = (Object.values(timetable[day]?.[p] || {}) as TimetableEntry[]).some(e => e.classId === req.classId);
            return pAcc + (hasClass ? 1 : 0);
          }, 0), 0);
          const isEditing = editingClass === req.classId && isInchargeMode;
          // 🔥 FIXED CRASH HERE (Fallback to empty array if requirements missing)
          const safeRequirements = req.requirements || [];
          const isLast = idx === displayRequirements.length - 1;

          return (
            <div key={req.classId} className={`cls-print-sheet ${isLast ? '' : 'break-after-page'} bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden group hover:shadow-xl transition-all break-inside-avoid print:border-2 print:border-black print:rounded-none print:shadow-none print:mb-0 print:bg-white`}>

              <div className="p-6 bg-gradient-to-r from-indigo-600 to-indigo-700 dark:from-indigo-800 dark:to-indigo-900 text-white flex justify-between items-center print:from-white print:to-white print:text-black print:border-b-2 print:border-black print:p-2.5 transition-colors">
                <div className="flex items-center gap-4">
                  <div className="bg-white/20 p-3 rounded-xl backdrop-blur-md print:bg-black print:text-white print:p-2"><GraduationCap size={24} /></div>
                  <div>
                    <h3 className="text-2xl font-black tracking-tight flex items-center gap-3 print:text-2xl">
                      Class {req.classId}
                      {isInchargeMode ? (
                        <button onClick={() => setEditingClass(isEditing ? null : req.classId)} className="no-print bg-white/10 p-1.5 rounded-lg hover:bg-white/20 transition-all">
                          {isEditing ? <Check size={16} /> : <Edit2 size={16} />}
                        </button>
                      ) : (
                        <span className="no-print bg-black/10 p-1.5 rounded-lg text-white/50" title="Unlock in Settings to edit"><Lock size={16} /></span>
                      )}
                    </h3>
                    <div className="text-xs font-bold opacity-80 uppercase tracking-widest">{schoolSettings?.name}</div>
                    {isEligibleForLevel && (
                      <div className="flex items-center gap-2 mt-1 no-print">
                        <Layers size={12} className="opacity-70" />
                        <select
                          aria-label={`Select level for ${req.classId}`}
                          value={selectedLevel}
                          onChange={e => setLevelOverlay(prev => ({ ...prev, [req.classId]: e.target.value }))}
                          className="bg-white/20 backdrop-blur-md border border-white/30 text-white text-[11px] font-black px-2 py-1 rounded-lg outline-none cursor-pointer appearance-none pr-6"
                          style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='3'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E")`, backgroundRepeat: 'no-repeat', backgroundPosition: 'right 6px center' }}
                        >
                          <option value="" className="text-black">Own Timetable</option>
                          {LEVEL_CLASSES.map(lc => <option key={lc} value={lc} className="text-black">{lc} (P1-P4)</option>)}
                        </select>
                      </div>
                    )}
                  </div>
                </div>
                <div className="text-right flex items-center gap-6">
                  {incharge && (
                    <div className="text-right">
                      <div className="text-[12px] font-black opacity-70 uppercase tracking-widest print:text-black">Class In-charge</div>
                      <div className="font-black text-sm print:text-xl">{incharge.name}</div>
                    </div>
                  )}
                  <div className="h-10 w-px bg-white/20 print:bg-black" />
                  <div className="text-right">
                    <div className="text-2xl font-black print:text-2xl">{totalPeriods}</div>
                    <div className="text-[12px] font-bold opacity-70 uppercase print:text-black">Weekly Goal</div>
                  </div>
                </div>
              </div>

              <div className="cls-print-body p-6 space-y-8 print:p-3 print:space-y-2">
                {isEditing && isInchargeMode && (
                  <div className="no-print bg-indigo-50/50 dark:bg-indigo-900/20 p-6 rounded-2xl border border-indigo-100 dark:border-indigo-800/50 animate-in slide-in-from-top-2">
                    <h4 className="text-xs font-black text-indigo-900 dark:text-indigo-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                      <Clock size={14} /> Update Period Counts for Class {req.classId}
                    </h4>
                    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
                      {safeRequirements.map(sub => (
                        <div key={sub.subject} className="space-y-1">
                          <label className="text-[10px] font-black text-gray-500 dark:text-gray-400 uppercase">{sub.subject}</label>
                          <input aria-label={`Periods for ${sub.subject}`} placeholder="0" type="number" min="0" max="12" value={sub.periodsPerWeek} onChange={(e) => onUpdateRequirement?.(req.classId, sub.subject, parseInt(e.target.value) || 0)}
                            className="w-full border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 dark:text-white rounded-lg px-3 py-2 text-sm font-bold focus:ring-2 focus:ring-indigo-500 outline-none" />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="cls-print-table-wrap tt-scroll-wrap overflow-x-auto print:overflow-visible">
                  <table className="cls-print-table w-full border-collapse border-2 border-black dark:border-gray-700 print:border-black text-center text-xs print:table-fixed">
                    <thead className="bg-gray-100 dark:bg-gray-900 font-black uppercase text-gray-600 dark:text-gray-400 print:bg-gray-100 print:text-black print:text-xs">
                      <tr>
                        <th className="p-2 border-2 border-black dark:border-gray-700 print:border-black w-24 print:w-12 print:p-1">Day</th>
                        {PERIODS.map(p => <th key={p} className="p-2 border-2 border-black dark:border-gray-700 print:border-black print:p-1">P{p}</th>)}
                      </tr>
                    </thead>
                    <tbody className="font-bold dark:text-white print:text-black">
                      {DAYS.map(day => (
                        <tr key={day}>
                          <td className="p-2 border-2 border-black dark:border-gray-700 print:border-black bg-gray-50 dark:bg-gray-900 print:bg-white font-black print:text-sm whitespace-nowrap print:p-1.5 print:w-16">{day}</td>
                          {PERIODS.map(p => {
                            // Determine if this cell should show Level overlay data
                            const isLevelPeriod = isEligibleForLevel && selectedLevel && LEVEL_PERIODS.includes(p);
                            const displayClassId = isLevelPeriod ? selectedLevel : req.classId;
                            const classEntry = (Object.values(timetable[day]?.[p] || {}) as TimetableEntry[]).find(e => e.classId === displayClassId);
                            const teacher = classEntry ? teachers.find(t => t.id === classEntry.teacherId) : null;
                            return (
                              <td key={p} className={`p-1 border-2 border-black dark:border-gray-700 print:border-black h-16 min-w-[92px] transition-all print:min-w-0 print:p-1 print:overflow-hidden ${isLevelPeriod ? 'bg-emerald-50 dark:bg-emerald-900/20 print:bg-emerald-50' : !classEntry ? 'bg-gray-50 dark:bg-gray-800/50 print:bg-gray-50' : 'bg-white dark:bg-gray-800 print:bg-white'}`}>
                                {classEntry ? (
                                  <div className="flex flex-col items-center justify-center h-full space-y-1">
                                    <div className={`font-black print:font-extrabold text-[11px] print:text-[15px] print:break-words leading-tight uppercase ${isLevelPeriod ? 'text-emerald-600 dark:text-emerald-400 print:text-black' : 'text-indigo-600 dark:text-indigo-400 print:text-black'}`}>{classEntry.subject}</div>
                                    <div className="text-[10px] text-gray-500 dark:text-gray-400 print:text-gray-800 font-medium print:font-semibold italic whitespace-nowrap print:whitespace-normal print:break-words print:text-[11px] print:leading-tight">{teacher?.name}</div>
                                    {isLevelPeriod && <div className="text-[8px] font-black text-emerald-500 dark:text-emerald-400 uppercase tracking-wider print:text-gray-600">{selectedLevel}</div>}
                                  </div>
                                ) : (
                                  <div className="flex items-center justify-center h-full"><span className="text-gray-300 dark:text-gray-600 font-bold text-lg print:text-xl">—</span></div>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="hidden print:flex justify-between items-end pt-3 mt-1 shrink-0">
                  <div className="text-[10px] font-bold text-black">
                    Date: {new Date().toLocaleDateString("en-GB")}
                  </div>
                  <div className="text-center space-y-1">
                    <div className="w-44 h-px bg-black mx-auto" />
                    <div className="text-[10px] font-black uppercase tracking-widest text-black">Headmaster / Principal Signature</div>
                  </div>
                </div>

                <div className="no-print space-y-4">
                  <div className="flex items-center gap-2 text-gray-400 dark:text-gray-500 font-black text-xs uppercase tracking-wider">
                    <BookOpen size={14} /> Assigned vs Goal
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {safeRequirements.map(sub => (
                      <div key={sub.subject} className="flex items-center gap-3 px-3 py-1.5 rounded-lg bg-gray-50 dark:bg-gray-900 border border-gray-100 dark:border-gray-700">
                        <span className="font-bold text-gray-700 dark:text-gray-300 text-xs">{sub.subject}</span>
                        <span className="text-[10px] font-black text-indigo-600 dark:text-indigo-400 bg-white dark:bg-gray-800 px-1.5 py-0.5 rounded border border-indigo-100 dark:border-gray-600">{sub.periodsPerWeek}</span>
                      </div>
                    ))}
                    {safeRequirements.length === 0 && (
                      <div className="text-xs text-gray-400 dark:text-gray-600 italic font-medium">No subject requirements configured yet.</div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default ClassesView;