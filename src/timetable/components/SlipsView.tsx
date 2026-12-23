import React, { useState } from 'react';
import { Teacher, MasterTimetable, Day, SchoolSettings } from '../types';
import { DAYS, PERIODS, PERIOD_TIMINGS } from '../constants';
import { FileText, Printer, Search, FileDown } from 'lucide-react';
import { triggerPrint } from '../utils/printHelper';
import { exportFullPageSheetsPdf, PaperSize, PageOrientation, PrintColorMode } from '../../utils/pdfPrintEngine';

interface SlipsViewProps {
  teachers: Teacher[];
  timetable: MasterTimetable;
  schoolSettings?: SchoolSettings;
}

const SlipsView: React.FC<SlipsViewProps> = ({ teachers, timetable, schoolSettings }) => {
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>('ALL');
  const [paperSize, setPaperSize] = useState<PaperSize>('a4');
  const [printLayout, setPrintLayout] = useState<PageOrientation>('landscape');
  const [colorMode, setColorMode] = useState<PrintColorMode>('color');

  const displayedTeachers = selectedTeacherId === 'ALL'
    ? teachers
    : teachers.filter(t => t.id === selectedTeacherId);

  const handleExportSlipsPdf = () => {
    const pages = displayedTeachers.map(teacher => {
      const headers = ['DAY', ...PERIODS.map(p => `P${p}`)];
      let totalAssigned = 0;
      const rows = DAYS.map(day => {
        const dayCells = PERIODS.map(p => {
          const entry = timetable?.[day]?.[p]?.[teacher.id];
          if (!entry) return '—';
          totalAssigned++;
          return `${entry.classId}\n${entry.subject}`;
        });
        return [day, ...dayCells];
      });
      return {
        title: `TEACHER TIMETABLE — ${teacher.name}`,
        subtitle: `${schoolSettings?.name || 'AmaREduDesk OS'}  •  ${teacher.designation || 'Faculty'}${teacher.classInchargeOf ? `  •  Class ${teacher.classInchargeOf} Incharge` : ''}`,
        badgeText: `Weekly Load: ${totalAssigned} Periods`,
        headers,
        rows,
        footerLeft: `Date: ${new Date().toLocaleDateString('en-GB')}`,
        footerCenter: 'Teacher Sign: ___________________',
        footerRight: 'HM / Principal: ___________________',
      };
    });
    exportFullPageSheetsPdf({
      pages,
      paperSize,
      orientation: printLayout,
      colorMode,
      filename: `Teacher_Timetable_${displayedTeachers.length === 1 ? displayedTeachers[0].name.replace(/\s+/g, '_') : 'All_Teachers'}_${paperSize.toUpperCase()}_${printLayout}.pdf`,
    });
  };
  const getDisplayDesignation = (teacher: Teacher) => {
    if (!teacher || !teacher.name) return null;
    const rankKeywords = ['HM', 'Principal', 'Head Master', 'Head Mistress'];
    const nameUpper = (teacher.name || '').toUpperCase();
    const desigUpper = (teacher.designation || '').toUpperCase();
    const hasRankInName = rankKeywords.some(keyword => nameUpper.includes(keyword.toUpperCase()));
    const titlesToHide = ['MASTER', 'MISTRESS', 'HM', 'PRINCIPAL', 'HEAD MASTER', 'HEAD MISTRESS'];

    if (hasRankInName && titlesToHide.includes(desigUpper)) return null;
    return teacher.designation || null;
  };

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
    <div className="space-y-8 print:space-y-0 print:block transition-colors duration-300">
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
          .slip-print-sheet {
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
          .slip-print-table-wrap {
            flex: 1 1 auto !important;
            display: flex !important;
            flex-direction: column !important;
            min-height: 0 !important;
          }
          .slip-print-table {
            height: 100% !important;
            width: 100% !important;
            table-layout: fixed !important;
          }
          .slip-print-table tbody tr {
            height: calc(100% / 6) !important;
          }
        `}
      </style>

      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 no-print">
        <div>
          <h1 className="text-3xl font-black text-gray-900 dark:text-white tracking-tight">Schedule Slips</h1>
          <p className="text-gray-500 dark:text-gray-400 font-medium">Generate individual weekly timetables for faculty</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select aria-label="Select teacher" value={selectedTeacherId} onChange={(e) => setSelectedTeacherId(e.target.value)} className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-800 dark:text-white px-2.5 py-2.5 rounded-xl font-bold text-xs">
            <option value="ALL">All Teachers (1/Page)</option>
            {teachers.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
          <select aria-label="Paper size" value={paperSize} onChange={(e) => setPaperSize(e.target.value as PaperSize)} className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-800 dark:text-white px-2.5 py-2.5 rounded-xl font-bold text-xs">
            <option value="a4">A4</option>
            <option value="a3">A3</option>
            <option value="legal">Legal</option>
          </select>
          <select aria-label="Orientation" value={printLayout} onChange={(e) => setPrintLayout(e.target.value as PageOrientation)} className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-800 dark:text-white px-2.5 py-2.5 rounded-xl font-bold text-xs">
            <option value="landscape">Landscape</option>
            <option value="portrait">Portrait</option>
          </select>
          <select aria-label="Color mode" value={colorMode} onChange={(e) => setColorMode(e.target.value as PrintColorMode)} className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-800 dark:text-white px-2.5 py-2.5 rounded-xl font-bold text-xs">
            <option value="color">🎨 Colorful</option>
            <option value="bw">⬛ Pure B&amp;W</option>
          </select>
          <button onClick={handleExportSlipsPdf} className="bg-emerald-600 text-white px-4 py-2.5 rounded-xl font-black text-xs sm:text-sm hover:bg-emerald-700 transition-all shadow-md flex items-center gap-2">
            <FileDown size={18} /> Save Full-Page PDF
          </button>
          <button onClick={() => triggerPrint({ tab: 'slips', title: 'Faculty Schedule Slips' })} className="bg-indigo-600 text-white px-4 py-2.5 rounded-xl font-black text-xs sm:text-sm hover:bg-indigo-700 transition-all shadow-md flex items-center gap-2">
            <Printer size={18} /> Print
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 no-print">
        <div className="bg-white dark:bg-gray-800 p-6 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm relative overflow-hidden flex items-center gap-4 transition-colors">
          <div className="bg-indigo-50 dark:bg-indigo-900/30 p-4 rounded-xl text-indigo-600 dark:text-indigo-400">
            <FileText size={32} />
          </div>
          <div>
            <h4 className="font-black text-gray-900 dark:text-white">Weekly Teacher Slip</h4>
            <p className="text-xs text-gray-500 dark:text-gray-400 font-medium">Contains all 6 working days on a single page.</p>
          </div>
        </div>
      </div>

      {/* PRINT CONTENT */}
      <div className="space-y-16 print:space-y-0 print:block">
        {displayedTeachers.map((teacher, idx) => {
          const desig = getDisplayDesignation(teacher);
          const isLast = idx === displayedTeachers.length - 1;
          return (
            <div key={teacher.id} className={`${isLast ? '' : 'break-after-page'} break-inside-avoid print:block print:pt-0 print:pb-0`}>
              <div className="slip-print-sheet bg-white dark:bg-gray-900 p-10 border-4 border-black dark:border-gray-700 print:p-3 print:border-2 print:border-black print:mb-0 relative overflow-hidden transition-colors">
                <div className="absolute top-4 right-4 text-[10px] font-black uppercase text-gray-400 dark:text-gray-500 no-print">Teacher ID: {teacher.id}</div>

                <div className="text-center border-b-4 border-black dark:border-gray-700 print:border-black pb-6 mb-8 print:pb-2 print:mb-2">
                  <h2 className="text-3xl font-black uppercase tracking-tighter text-gray-900 dark:text-white print:text-black print:text-xl">
                    {schoolSettings?.name || 'GHS Deon Khera'}
                  </h2>
                  {schoolSettings?.address && (
                    <div className="text-[10px] font-black uppercase tracking-widest text-gray-600 dark:text-gray-400 mt-1 no-print">
                      {schoolSettings.address}
                    </div>
                  )}
                  <div className="text-lg font-bold bg-black dark:bg-gray-800 text-white inline-block px-6 py-1 mt-4 print:bg-black print:text-white print:mt-1 print:text-xs print:px-4 print:py-0.5">
                    Individual Weekly Schedule
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-8 mb-10 print:mb-2 print:gap-4">
                  <div className="space-y-1">
                    <div className="text-xs font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest print:text-xs">Name of Faculty</div>
                    <div className="text-2xl font-black text-gray-900 dark:text-white border-b-2 border-gray-200 dark:border-gray-700 pb-1 print:text-black print:text-base print:pb-0.5">{teacher.name}</div>
                  </div>
                  <div className="space-y-1 text-right">
                    <div className="text-xs font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest print:text-xs">Designation</div>
                    <div className="text-xl font-bold text-gray-900 dark:text-white border-b-2 border-gray-200 dark:border-gray-700 pb-1 print:text-black print:text-sm print:pb-0.5">{desig || 'Faculty'}</div>
                  </div>
                </div>

                <div className="slip-print-table-wrap overflow-hidden border-2 border-black dark:border-gray-700 print:border-black">
                  <table className="slip-print-table w-full text-center text-sm border-collapse print:table-fixed">
                    <thead className="bg-black dark:bg-gray-800 text-white font-black text-xs uppercase print:bg-white print:text-black">
                      <tr className="print:border-b-2 print:border-black">
                        <th className="p-3 border border-black dark:border-gray-700 print:border-black print:text-xs print:font-black print:py-1 print:px-1">Day</th>
                        {PERIODS.map(p => (
                          <th key={p} className="p-3 border border-black dark:border-gray-700 print:border-black print:text-xs print:font-black print:py-1 print:px-1">P{p}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="font-bold">
                      {DAYS.map(day => (
                        <tr key={day} className="border-b-2 border-black dark:border-gray-700 print:border-black last:border-0">
                          <td className="p-3 border-r-2 border-black dark:border-gray-700 bg-gray-50 dark:bg-gray-800/50 text-gray-900 dark:text-white font-black print:text-black print:bg-gray-50 print:text-xs print:py-1.5 print:px-1">{day}</td>
                          {PERIODS.map(p => {
                            const entry = timetable[day]?.[p]?.[teacher.id];
                            return (
                              <td key={p} className="p-3 border-r-2 border-black dark:border-gray-700 print:border-black last:border-0 h-16 print:h-auto print:p-1">
                                {entry ? (
                                  <div>
                                    <div className="font-black text-gray-900 dark:text-white print:font-black text-lg print:text-lg print:text-black print:leading-tight">{entry.classId}</div>
                                    <div className="text-[10px] print:text-xs uppercase font-bold text-gray-500 dark:text-indigo-400 print:font-semibold print:text-gray-800 print:leading-snug">{entry.subject}</div>
                                  </div>
                                ) : (
                                  <span className="text-gray-300 dark:text-gray-600 font-black print:text-gray-400 print:text-base">-</span>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="mt-16 print:mt-2 flex justify-between items-end shrink-0">
                  <div className="space-y-0.5">
                    <div className="text-[10px] font-black uppercase text-gray-400 dark:text-gray-500 print:text-xs">Generation Meta</div>
                    <div className="text-xs font-bold text-gray-900 dark:text-gray-300 print:text-sm">System Date: {new Date().toLocaleDateString('en-GB')}</div>
                    <div className="text-xs font-bold text-gray-900 dark:text-gray-300 print:text-sm">Total Weekly Load: {teacher.weeklyLimit} / 48 Periods</div>
                  </div>
                  <div className="text-center space-y-1">
                    <div className="w-48 h-px bg-black dark:bg-gray-500 mx-auto print:bg-black print:w-48" />
                    <div className="text-[10px] font-black uppercase tracking-widest text-gray-900 dark:text-gray-400 print:text-black print:text-xs">Principal / HM Signature</div>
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

export default SlipsView;