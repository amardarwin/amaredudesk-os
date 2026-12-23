/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { Save, Printer, Lock, Calendar, Trash2, Zap, FileText } from 'lucide-react';
import { attendanceService } from '../services/firestoreService';


// Generate academic sessions: current year + next 5
const generateSessions = (): string[] => {
  const now = new Date();
  // Academic year starts in April: if month >= April, current session = thisYear-nextYear
  const startYear = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
  const sessions: string[] = [];
  for (let i = 0; i < 6; i++) {
    const y = startYear + i;
    sessions.push(`${y}-${(y + 1).toString().slice(2)}`);
  }
  return sessions;
};
const SESSION_OPTIONS = generateSessions();
const MONTHS = ["April", "May", "June", "July", "August", "September", "October", "November", "December", "January", "February", "March"];

interface Holiday {
  day: number;
  name: string;
}

const AttendanceManager: React.FC = () => {
  const { user } = useAuth();
  const schoolId = user?.schoolId || 'SCHOOL001';
  
  // Basic State
  const [cls, setCls] = useState(user?.inchargeClass || "10th");
  const [sec, setSec] = useState(user?.inchargeSection || "A");
  const [session, setSession] = useState(SESSION_OPTIONS[0]);
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [currentMonth, setCurrentMonth] = useState(MONTHS[(new Date().getMonth() - 3 + 12) % 12]);
  const [view, setView] = useState<'register' | 'abstract'>('register');
  const [, setLoadingData] = useState(false);
  const [, setSavingData] = useState(false);

  // Holiday Input State
  const [holDay, setHolDay] = useState('');
  const [holName, setHolName] = useState('');

  // Data State
  const [students, setStudents] = useState<any[]>([]);
  const [attendance, setAttendance] = useState<any>({});
  const [holidays, setHolidays] = useState<Holiday[]>([]);
  
  const isLocked = user?.role === 'INCHARGE';

  // LOCK LOGIC
  useEffect(() => {
    if (isLocked && user) {
      if(user.inchargeClass) setCls(user.inchargeClass);
      if(user.inchargeSection) setSec(user.inchargeSection);
    }
  }, [user, isLocked]);

  // DATA LOADING FROM FIRESTORE
  useEffect(() => {
    const loadData = async () => {
        setLoadingData(true);
        // Load Students from Firestore
        const { studentsService } = await import('../services/firestoreService');
        const s = await studentsService.getStudents(schoolId, cls, sec);
        setStudents(s);

        // Load Attendance & Holidays from Firestore
        const data = await attendanceService.getAttendance(schoolId, cls, sec, currentMonth, session);
        setAttendance(data.attendance || {});
        setHolidays(data.holidays || []);
        setLoadingData(false);
    };
    loadData();
  }, [cls, sec, currentMonth, session, schoolId]);

  // --- HOLIDAY FUNCTIONS ---
  const addHoliday = () => {
      if(!holDay || !holName) return alert("Please enter Day and Holiday Name");
      const dayNum = parseInt(holDay);
      if(dayNum < 1 || dayNum > 31) return alert("Invalid Day");
      
      const newHols = [...holidays.filter(h => h.day !== dayNum), { day: dayNum, name: holName }].sort((a,b) => a.day - b.day);
      setHolidays(newHols);
      setHolDay(''); setHolName('');
  };

  const removeHoliday = (day: number) => {
      setHolidays(holidays.filter(h => h.day !== day));
  };

  const autoFillSundays = () => {
      const monthIndex = MONTHS.indexOf(currentMonth);
      // Parse year from session string like "2025-26"
      const sessionStartYear = parseInt(session.split('-')[0]);
      // April–December = startYear, January–March = startYear + 1
      const year = monthIndex > 8 ? sessionStartYear + 1 : sessionStartYear;
      const jsMonth = (monthIndex + 3) % 12;
      
      const newHols = [...holidays];
      const days = new Date(year, jsMonth + 1, 0).getDate();
      
      for (let d = 1; d <= days; d++) {
          const dayInfo = new Date(year, jsMonth, d);
          if (dayInfo.getDay() === 0) { // 0 is Sunday
              if(!newHols.find(h => h.day === d)) {
                  newHols.push({ day: d, name: 'Sunday' });
              }
          }
      }
      setHolidays(newHols.sort((a,b) => a.day - b.day));
  };

  // --- ATTENDANCE MARKING ---
  const handleAttendanceChange = (studentId: string, status: string) => {
    const dayNum = parseInt(date.split('-')[2]);
    if (holidays.find(h => h.day === dayNum)) {
        alert("Cannot mark attendance on a Holiday! Remove holiday first.");
        return;
    }
    setAttendance((prev: any) => ({
      ...prev,
      [studentId]: { ...prev[studentId], [date]: status }
    }));
  };

  const markAll = (status: string) => {
    const dayNum = parseInt(date.split('-')[2]);
    if (holidays.find(h => h.day === dayNum)) return alert("Today is marked as Holiday!");

    const newAtt = { ...attendance };
    students.forEach(s => {
      if (!newAtt[s.id]) newAtt[s.id] = {};
      newAtt[s.id][date] = status;
    });
    setAttendance(newAtt);
  };

  const saveAll = async () => {
    setSavingData(true);
    const ok = await attendanceService.saveAttendance(schoolId, cls, sec, currentMonth, session, { attendance, holidays }, user?.uid||'');
    setSavingData(false);
    if(ok) alert("✅ Attendance & Holidays Saved to Cloud!");
    else alert("❌ Failed to save. Check connection.");
  };

  // --- STATS CALCULATION (Current Month) ---
  const calculateStats = (studentId: string) => {
      const records = attendance[studentId] || {};
      let p = 0, a = 0, l = 0, h = 0, points = 0;
      Object.values(records).forEach((val: any) => {
          if (val === 'P') { p++; points += 2; }
          else if (val === 'A') { a++; }
          else if (val === 'L') { l++; }
          else if (val === 'H') { h++; points += 1; }
      });
      return { p, a, l, h, points };
  };

  // --- PREVIOUS MONTHS STATS (cached from Firestore) ---
  const [prevMonthsCache, setPrevMonthsCache] = useState<any>({});
  useEffect(() => {
    const loadPrev = async () => {
      const cache: any = {};
      const currentIdx = MONTHS.indexOf(currentMonth);
      for (let i = 0; i < currentIdx; i++) {
        cache[MONTHS[i]] = await attendanceService.getAttendance(schoolId, cls, sec, MONTHS[i], session);
      }
      setPrevMonthsCache(cache);
    };
    loadPrev();
  }, [cls, sec, currentMonth, session, schoolId]);

  const calculatePreviousStats = (studentId: string) => {
      const currentIdx = MONTHS.indexOf(currentMonth);
      let totalPrevPoints = 0;
      for (let i = 0; i < currentIdx; i++) {
          const data = prevMonthsCache[MONTHS[i]];
          const attData = data?.attendance || {};
          if (attData[studentId]) {
              Object.values(attData[studentId]).forEach((val: any) => {
                  if (val === 'P') totalPrevPoints += 2;
                  else if (val === 'H') totalPrevPoints += 1;
              });
          }
      }
      return totalPrevPoints;
  };

  // --- PRINT HELPER (single print, no duplicates) ---
  const openPrintWindow = (html: string, _isLandscape: boolean) => {
    const w = window.open('', '_blank', 'width=1000,height=750');
    if (!w) { alert('Please allow pop-ups to print.'); return; }
    w.document.write(html);
    w.document.close();
    w.onafterprint = () => w.close();
    setTimeout(() => { w.focus(); w.print(); }, 500);
  };

  // --- PRINT REGISTER (Landscape) ---
  const printRegister = () => {
    const days = Array.from({length: 31}, (_, i) => i + 1);
    const totalStudents = students.length;

    // Dynamic font sizing — larger & clearer for easy reading
    const fontSize = totalStudents > 50 ? 7.5 : totalStudents > 40 ? 8 : totalStudents > 30 ? 9 : 10;
    const thFontSize = fontSize - 0.5;
    const cellPad = totalStudents > 40 ? '3px 2px' : '4px 2px';
    const thPad = totalStudents > 40 ? '4px 2px' : '5px 3px';

    const headerCells = days.map(d => `<th>${d}</th>`).join('');
    const bodyRows = students.map((s, idx) => {
      const stats = calculateStats(s.id);
      const prev = calculatePreviousStats(s.id);
      const grand = stats.points + prev;

      const dayCells = days.map(d => {
        const hol = holidays.find(h => h.day === d);
        if (hol) return `<td class="hol">H</td>`;
        const st = Object.entries(attendance[s.id] || {}).find(([key]) => key.endsWith(`-${d.toString().padStart(2,'0')}`))?.[1];
        const display = st === 'H' ? 'HD' : (st || '');
        const cls2 = st === 'P' ? 'st-p' : st === 'A' ? 'st-a' : st === 'L' ? 'st-l' : st === 'H' ? 'st-hd' : '';
        return `<td class="${cls2}">${display}</td>`;
      }).join('');

      return `<tr class="${idx % 2 === 0 ? 'even' : ''}">
        <td class="roll">${s.rollNo}</td>
        <td class="name">${s.name}</td>
        ${dayCells}
        <td class="total">${stats.points}</td>
        <td class="total">${prev}</td>
        <td class="grand">${grand}</td>
      </tr>`;
    }).join('');

    const holList = holidays.map(h => `${h.day}-${h.name}`).join(', ');
    const totalPages = Math.ceil(totalStudents / (totalStudents > 40 ? 35 : 28));

    const html = `<!DOCTYPE html><html><head><title>Attendance Register</title>
    <style>
      @page { size: A4 landscape; margin: 5mm 4mm 8mm 4mm; }
      * { margin:0; padding:0; box-sizing:border-box; }
      body { font-family: 'Segoe UI', Tahoma, sans-serif; color:#1e293b; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
      
      /* --- HEADER --- */
      .header { text-align:center; margin-bottom:8px; padding-bottom:6px; border-bottom:2.5px double #3b52a5; }
      .header h1 { font-size:15px; font-weight:900; color:#1e3a5f; letter-spacing:0.5px; }
      .header h2 { font-size:11px; font-weight:700; color:#475569; margin-top:3px; text-transform:uppercase; letter-spacing:1.5px; }
      .meta { display:flex; justify-content:space-between; font-size:10px; font-weight:600; color:#334155; margin:6px 0; }
      .meta span { background:#f1f5f9; padding:3px 10px; border-radius:4px; border:1px solid #e2e8f0; }
      
      /* --- TABLE --- */
      table { width:100%; border-collapse:collapse; font-size:${fontSize}px; }
      thead { display:table-header-group; }
      tbody { display:table-row-group; }
      tfoot { display:table-footer-group; }
      th { background:#3b52a5; color:#fff; font-weight:700; padding:${thPad}; text-align:center; font-size:${thFontSize}px; letter-spacing:0.3px; border:1px solid #2d4190; }
      td { border:1px solid #cbd5e1; padding:${cellPad}; text-align:center; vertical-align:middle; font-size:${fontSize}px; line-height:1.4; color:#1e293b; }
      tr { page-break-inside:avoid; break-inside:avoid; }
      tr.even { background:#f8fafc; }
      .roll { font-weight:700; width:24px; color:#334155; }
      .name { text-align:left; padding-left:4px; font-weight:600; white-space:nowrap; min-width:70px; max-width:100px; overflow:hidden; text-overflow:ellipsis; }
      .st-p { font-weight:800; }
      .st-a { font-weight:900; text-decoration:underline; }
      .st-l { font-weight:700; font-style:italic; }
      .st-hd { font-weight:700; }
      .hol { background:#f1f5f9; font-weight:600; color:#94a3b8; }
      .total { font-weight:800; color:#1e3a5f; background:#eef2ff; }
      .grand { font-weight:900; color:#fff; background:#3b52a5; }
      
      /* --- FOOTER --- */
      .footer-section { page-break-inside:avoid; break-inside:avoid; margin-top:8px; }
      .legend { font-size:9px; color:#475569; }
      .legend span { margin-right:10px; font-weight:700; }
      .holidays-row { font-size:8px; color:#64748b; margin-top:4px; }
      .signatures { display:flex; justify-content:space-between; margin-top:18px; padding:0 30px; }
      .sig-block { text-align:center; font-size:10px; }
      .sig-line { width:110px; border-top:1.5px solid #334155; margin:0 auto 3px; }
      .sig-label { font-weight:700; color:#475569; }
      
      @media print {
        body { counter-reset: page-num; }
      }
    </style></head><body>
      <div class="header">
        <h1>GHS Deon Khera, Block Lambi (MKS)</h1>
        <h2>Attendance Register</h2>
      </div>
      <div class="meta">
        <span>📋 Class: <b>${cls} (${sec})</b></span>
        <span>📅 Month: <b>${currentMonth}</b></span>
        <span>📊 Session: <b>${session}</b></span>
        <span>👥 Strength: <b>${totalStudents}</b>${totalPages > 1 ? ' | Multi-page' : ''}</span>
      </div>
      <table>
        <thead>
          <tr><th>Roll</th><th>Name</th>${headerCells}<th>Tot</th><th>Prev</th><th>Grand</th></tr>
        </thead>
        <tbody>${bodyRows}</tbody>
      </table>
      <div class="footer-section">
        <div class="legend">
          <span>P = Present (2pts)</span>
          <span><u>A</u> = Absent</span>
          <span><i>L</i> = Leave</span>
          <span>HD = Half Day (1pt)</span>
          <span>H = Holiday</span>
        </div>
        ${holList ? `<div class="holidays-row">Holidays: ${holList}</div>` : ''}
        <div class="signatures">
          <div class="sig-block"><div class="sig-line"></div><div class="sig-label">Class Incharge</div></div>
          <div class="sig-block"><div class="sig-line"></div><div class="sig-label">School Head</div></div>
        </div>
      </div>
    </body></html>`;

    openPrintWindow(html, true);
  };

  // --- PRINT ABSTRACT (Portrait) ---
  const printAbstract = () => {
    const startStrength = students.length;
    const newAdmissions = 0;
    const endStrength = startStrength + newAdmissions;
    const instituteOpened = 31 - holidays.length;
    const totalMeetings = instituteOpened * 2;
    let totalAttendance = 0;
    students.forEach(s => { totalAttendance += calculateStats(s.id).points; });
    const avgAttendance = totalMeetings > 0 ? (totalAttendance / totalMeetings).toFixed(2) : '0.00';
    const percentage = (totalMeetings * endStrength) > 0
      ? ((totalAttendance / (totalMeetings * endStrength)) * 100).toFixed(2) + '%' : '0%';

    // Build student-wise attendance summary rows for detailed report
    const studentRows = students.map((s, idx) => {
      const stats = calculateStats(s.id);
      const prev = calculatePreviousStats(s.id);
      return `<tr class="${idx % 2 === 0 ? '' : 'alt'}">
        <td class="sr">${s.rollNo}</td>
        <td style="text-align:left;padding-left:8px;font-weight:600;">${s.name}</td>
        <td class="val">${stats.p}</td>
        <td class="val">${stats.a}</td>
        <td class="val">${stats.l}</td>
        <td class="val">${stats.h}</td>
        <td class="val" style="font-weight:800;background:#eef2ff;">${stats.points}</td>
        <td class="val">${prev}</td>
        <td class="val" style="font-weight:900;background:#3b52a5;color:#fff;">${stats.points + prev}</td>
      </tr>`;
    }).join('');

    const summaryRows = [
      ['1', 'Start Strength', startStrength],
      ['2', 'New Admission', newAdmissions],
      ['3', 'Struck Off / SLC', '0'],
      ['4', 'End Strength', endStrength],
      ['5', 'Institute Opened (Working Days)', instituteOpened],
      ['6', 'Total Meetings', totalMeetings],
      ['7', 'Total Attendance (Points)', totalAttendance],
      ['8', 'Average Attendance', avgAttendance],
      ['9', 'Attendance Percentage', percentage],
    ].map(([sr, label, val]) => `
      <tr><td class="sr">${sr}</td><td class="label">${label}</td><td class="val">${val}</td></tr>
    `).join('');

    // Dynamic font for student list based on count — larger for readability
    const detailFont = students.length > 40 ? 9.5 : students.length > 25 ? 10.5 : 11.5;

    const html = `<!DOCTYPE html><html><head><title>Monthly Abstract</title>
    <style>
      @page { size: A4 portrait; margin: 8mm 10mm 10mm 10mm; }
      * { margin:0; padding:0; box-sizing:border-box; }
      body { font-family: 'Segoe UI', Tahoma, sans-serif; color:#1e293b; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
      .header { text-align:center; margin-bottom:10px; padding-bottom:6px; border-bottom:2.5px double #3b52a5; }
      .header h1 { font-size:20px; font-weight:900; color:#1e3a5f; }
      .header h2 { font-size:15px; font-weight:700; color:#475569; margin-top:3px; text-transform:uppercase; letter-spacing:1.5px; }
      .header p { font-size:12px; font-weight:600; color:#64748b; margin-top:3px; }
      
      /* Summary table */
      .summary-table { width:100%; border-collapse:collapse; margin-top:12px; }
      .summary-table th { background:#3b52a5; color:#fff; font-weight:700; padding:10px 8px; text-align:center; font-size:12px; text-transform:uppercase; letter-spacing:0.5px; border:1px solid #2d4190; }
      .summary-table td { border:1px solid #cbd5e1; padding:9px 10px; font-size:13px; line-height:1.4; }
      .summary-table tr:nth-child(even) { background:#f8fafc; }
      .sr { width:40px; text-align:center; font-weight:700; color:#64748b; }
      .label { font-weight:600; }
      .val { width:110px; text-align:center; font-weight:800; color:#1e3a5f; font-size:14px; }
      .alt { background:#f8fafc; }
      
      /* Detail table */
      .section-title { font-size:13px; font-weight:800; color:#1e3a5f; margin:14px 0 5px; text-transform:uppercase; letter-spacing:0.5px; border-bottom:1.5px solid #3b52a5; padding-bottom:4px; }
      .detail-table { width:100%; border-collapse:collapse; margin-top:4px; font-size:${detailFont}px; }
      .detail-table thead { display:table-header-group; }
      .detail-table th { background:#3b52a5; color:#fff; font-weight:700; padding:6px 4px; text-align:center; font-size:${detailFont}px; text-transform:uppercase; border:1px solid #2d4190; }
      .detail-table td { border:1px solid #cbd5e1; padding:5px 4px; text-align:center; font-size:${detailFont}px; line-height:1.4; }
      .detail-table tr { page-break-inside:avoid; break-inside:avoid; }
      
      /* Footer */
      .footer-section { page-break-inside:avoid; break-inside:avoid; }
      .signatures { display:flex; justify-content:space-between; margin-top:30px; padding:0 30px; }
      .sig-block { text-align:center; font-size:12px; }
      .sig-line { width:140px; border-top:1.5px solid #334155; margin:0 auto 4px; }
      .sig-label { font-weight:700; color:#475569; }
    </style></head><body>
      <div class="header">
        <h1>GHS Deon Khera, Block Lambi (MKS)</h1>
        <h2>Monthly Abstract (Goshwara)</h2>
        <p>Class: ${cls} (${sec}) &nbsp;|&nbsp; Month: ${currentMonth} &nbsp;|&nbsp; Session: ${session}</p>
      </div>
      
      <table class="summary-table">
        <thead><tr><th>Sr.</th><th>Particulars</th><th>Value</th></tr></thead>
        <tbody>${summaryRows}</tbody>
      </table>
      
      <div class="section-title">Student-wise Attendance Detail</div>
      <table class="detail-table">
        <thead>
          <tr><th>Roll</th><th>Student Name</th><th>P</th><th>A</th><th>L</th><th>HD</th><th>Month Pts</th><th>Prev Pts</th><th>Grand</th></tr>
        </thead>
        <tbody>${studentRows}</tbody>
      </table>
      
      <div class="footer-section">
        <div class="signatures">
          <div class="sig-block"><div class="sig-line"></div><div class="sig-label">Class Incharge</div></div>
          <div class="sig-block"><div class="sig-line"></div><div class="sig-label">School Head</div></div>
        </div>
      </div>
    </body></html>`;

    openPrintWindow(html, false);
  };

  return (
    <div className="p-6 bg-slate-50 min-h-screen">
      {/* HEADER */}
      <div className="bg-white p-4 rounded-xl shadow mb-6 flex flex-wrap gap-4 items-center justify-between">
        <div className="flex gap-4 items-center flex-wrap">
           <div className="flex gap-2">
              <select value={cls} onChange={e=>setCls(e.target.value)} disabled={isLocked} className={`border p-2 rounded font-bold ${isLocked?'bg-gray-100 text-gray-500':''}`}>{['6th','7th','8th','9th','10th'].map(c=><option key={c}>{c}</option>)}</select>
              <select value={sec} onChange={e=>setSec(e.target.value)} disabled={isLocked} className={`border p-2 rounded font-bold ${isLocked?'bg-gray-100 text-gray-500':''}`}>{['A','B','C','D','E'].map(s=><option key={s}>{s}</option>)}</select>
           </div>
           <select value={currentMonth} onChange={e=>setCurrentMonth(e.target.value)} className="border p-2 rounded font-bold text-indigo-700">{MONTHS.map(m=><option key={m}>{m}</option>)}</select>
           <select aria-label="Session" value={session} onChange={e=>setSession(e.target.value)} className="border p-2 rounded font-bold text-indigo-700">{SESSION_OPTIONS.map(s=><option key={s} value={s}>{s}</option>)}</select>
           
           <div className="bg-slate-100 p-1 rounded-lg flex">
               <button onClick={()=>setView('register')} className={`px-3 py-1 rounded text-sm font-bold flex gap-2 items-center ${view==='register'?'bg-white shadow text-indigo-600':''}`}>
                 <Calendar size={14}/> Register
               </button>
               <button onClick={()=>setView('abstract')} className={`px-3 py-1 rounded text-sm font-bold flex gap-2 items-center ${view==='abstract'?'bg-white shadow text-indigo-600':''}`}>
                 <FileText size={14}/> Abstract
               </button>
           </div>
        </div>

        <div className="flex gap-2">
           <button onClick={saveAll} className="bg-green-600 text-white px-3 py-2 rounded flex gap-2 text-sm shadow hover:bg-green-700"><Save size={16}/> Save</button>
           {view === 'register' ? (
               <button onClick={printRegister} className="bg-slate-700 text-white px-3 py-2 rounded flex gap-2 text-sm shadow hover:bg-slate-800"><Printer size={16}/> Print PDF</button>
           ) : (
               <button onClick={printAbstract} className="bg-purple-700 text-white px-3 py-2 rounded flex gap-2 text-sm shadow hover:bg-purple-800"><Printer size={16}/> Print Abstract</button>
           )}
        </div>
      </div>

      {view === 'register' ? (
      <>
        {/* HOLIDAY SYSTEM UI */}
        <div className="bg-red-50 p-4 rounded-xl border border-red-100 mb-4">
            <h4 className="text-red-700 font-bold text-sm mb-3">Add Holiday</h4>
            <div className="flex flex-wrap gap-3 items-center">
                <input 
                  type="number" placeholder="Day" value={holDay} onChange={e=>setHolDay(e.target.value)} 
                  className="w-20 p-2 border rounded text-sm"
                />
                <input 
                  type="text" placeholder="Name (e.g., Sunday)" value={holName} onChange={e=>setHolName(e.target.value)} 
                  className="w-48 p-2 border rounded text-sm"
                />
                <button onClick={addHoliday} className="bg-red-600 text-white px-4 py-2 rounded text-sm font-bold hover:bg-red-700">Add</button>
                <button onClick={autoFillSundays} className="bg-orange-500 text-white px-4 py-2 rounded text-sm font-bold hover:bg-orange-600 flex items-center gap-2"><Zap size={14}/> Auto Sundays</button>
            </div>
            
            <div className="flex flex-wrap gap-2 mt-3">
                {holidays.map(h => (
                    <div key={h.day} className="bg-white border border-red-200 text-red-600 px-3 py-1 rounded-full text-xs font-bold flex items-center gap-2 shadow-sm">
                        {h.day}: {h.name}
                        <button onClick={() => removeHoliday(h.day)} className="hover:text-red-800"><Trash2 size={12}/></button>
                    </div>
                ))}
            </div>
        </div>

        {/* REGISTER GRID */}
        <div className="bg-white rounded-xl shadow border border-slate-200 overflow-hidden">
            <div className="p-3 bg-slate-50 border-b flex justify-between items-center">
                <span className="font-bold text-slate-700 flex items-center gap-2">{isLocked && <Lock size={14} className="text-amber-500"/>} Mark Attendance for: <input type="date" value={date} onChange={e=>setDate(e.target.value)} className="bg-transparent border-b border-slate-300 outline-none text-indigo-700" /></span>
                <div className="flex gap-2">
                    <button onClick={()=>markAll('P')} className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded hover:bg-green-200">All P</button>
                    <button onClick={()=>markAll('A')} className="text-xs bg-red-100 text-red-700 px-2 py-1 rounded hover:bg-red-200">All A</button>
                </div>
            </div>
            <div className="overflow-auto max-h-[500px]">
            <table className="w-full text-left border-collapse">
                <thead className="bg-slate-50 sticky top-0 z-10">
                <tr>
                    <th className="p-3 border-b w-16">Roll</th>
                    <th className="p-3 border-b">Name</th>
                    <th className="p-3 border-b text-center">Status</th>
                    <th className="p-3 border-b text-center w-32">Summary</th>
                </tr>
                </thead>
                <tbody>
                {students.map(s => {
                    const status = attendance[s.id]?.[date] || '';
                    const stats = calculateStats(s.id);
                    return (
                    <tr key={s.id} className="border-b hover:bg-slate-50">
                        <td className="p-3 font-bold text-slate-600">{s.rollNo}</td>
                        <td className="p-3 font-medium">{s.name}</td>
                        <td className="p-2 text-center">
                            {(() => {
                                const cycle = ['P','A','L','H'];
                                const nextStatus = status === '' ? 'P' : cycle[(cycle.indexOf(status) + 1) % cycle.length] || 'P';
                                const colorMap: Record<string, string> = {
                                    'P': 'bg-green-600 text-white shadow-lg',
                                    'A': 'bg-red-600 text-white shadow-lg',
                                    'L': 'bg-blue-500 text-white shadow-lg',
                                    'H': 'bg-yellow-500 text-white shadow-lg',
                                };
                                return (
                                    <button 
                                        onClick={() => handleAttendanceChange(s.id, nextStatus)}
                                        className={`w-10 h-10 rounded-full font-bold text-sm transition-all duration-150 active:scale-90 ${status ? colorMap[status] || 'bg-slate-200 text-slate-500' : 'bg-slate-100 text-slate-400 border-2 border-dashed border-slate-300'}`}
                                    >
                                        {status || '—'}
                                    </button>
                                );
                            })()}
                        </td>
                        <td className="p-3 text-center text-xs font-mono text-slate-500">
                            <span className="font-bold text-indigo-600">Pts:{stats.points}</span>
                        </td>
                    </tr>
                    )})}
                </tbody>
            </table>
            </div>
        </div>
      </>
      ) : (
        /* OLD STYLE ABSTRACT VIEW */
        <div className="bg-white rounded-xl shadow border border-slate-200 p-8 flex justify-center">
            <div className="w-full max-w-2xl border border-slate-800 p-1">
                <div className="text-center mb-6">
                    <h2 className="text-xl font-bold uppercase text-slate-800 underline">Monthly Abstract (Goshwara)</h2>
                    <p className="text-slate-600 font-bold mt-1">Class: {cls} ({sec}) | Month: {currentMonth}</p>
                </div>
                
                <table className="w-full border-collapse border border-slate-800 text-sm">
                    <thead>
                        <tr className="bg-slate-200">
                            <th className="border border-slate-800 p-2 w-12 text-center">Sr</th>
                            <th className="border border-slate-800 p-2 text-left">Particulars</th>
                            <th className="border border-slate-800 p-2 w-32 text-center">Value</th>
                        </tr>
                    </thead>
                    <tbody>
                        {[
                           ["1", "Start Strength", students.length],
                           ["2", "New Admission", "0"],
                           ["3", "Struck Off/SLC", "0"],
                           ["4", "End Strength", students.length],
                           ["5", "Institute Opened", 31 - holidays.length],
                           ["6", "Total Meetings", (31 - holidays.length) * 2],
                           ["7", "Total Attendance", students.reduce((acc, s) => acc + calculateStats(s.id).points, 0)],
                           ["8", "Avg Attendance", ((31 - holidays.length) * 2) > 0 ? (students.reduce((acc, s) => acc + calculateStats(s.id).points, 0) / ((31 - holidays.length) * 2)).toFixed(2) : "0.00"],
                           ["9", "Percentage (%)", ((students.reduce((acc, s) => acc + calculateStats(s.id).points, 0)) / (((31 - holidays.length) * 2) * students.length) * 100).toFixed(2) + "%"]
                        ].map(([sr, label, val]) => (
                            <tr key={sr}>
                                <td className="border border-slate-800 p-2 text-center">{sr}</td>
                                <td className="border border-slate-800 p-2 font-bold">{label}</td>
                                <td className="border border-slate-800 p-2 text-center font-bold text-indigo-900">{val}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>

                <div className="flex justify-between mt-16 px-10 font-bold text-slate-800">
                    <div>Class Incharge</div>
                    <div>School Head</div>
                </div>
            </div>
        </div>
      )}
    </div>
  );
};

export default AttendanceManager;