/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable react-hooks/exhaustive-deps */
import React, { useState, useEffect } from 'react';
import { Save, Printer, FileText, List, Lock, CheckCircle, Send } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { ApprovalStatus } from '../types';
import { studentsService, marksService, approvalService, attendanceService } from '../services/firestoreService';

const CLASS_SUBJECTS: any = {
  '6th': ['Math', 'Science', 'English', 'SST', 'Hindi', 'Punjabi', 'CSC', 'Phy. Edu.', 'Agri'],
  '7th': ['Math', 'Science', 'English', 'SST', 'Hindi', 'Punjabi', 'CSC', 'Phy. Edu.', 'Agri'],
  '8th': ['Math', 'Science', 'English', 'SST', 'Hindi', 'Punjabi', 'CSC', 'Phy. Edu.', 'Agri'],
  '9th': ['Math', 'Science', 'English', 'SST', 'Hindi', 'Punjabi A', 'Punjabi B', 'CSC', 'Phy. Edu.'],
  '10th': ['Math', 'Science', 'English', 'SST', 'Hindi', 'Punjabi A', 'Punjabi B', 'CSC', 'Phy. Edu.']
};

const SUBJECT_ABBREVIATIONS: any = { 
  "Math": "MAT", "Science": "SCI", "English": "ENG", "SST": "SST", "Hindi": "HIN", 
  "Punjabi": "PBI", "Punjabi A": "PBI-A", "Punjabi B": "PBI-B", "CSC": "CSC", 
  "Agri": "AGR", "Phy. Edu.": "PHY" 
};

const GRADING_SUBJECTS = ['CSC', 'Phy. Edu.', 'Agri', 'Welcome Life', 'Drawing'];
const EXAM_TYPES = ['Bimonthly 1', 'Term 1', 'Bimonthly 2', 'Preboard', 'Final'];
// Dynamic session calculation — must match AttendanceManager logic
const generateSessions = (): string[] => {
  const now = new Date();
  const startYear = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
  const sessions: string[] = [];
  for (let i = 0; i < 6; i++) {
    const y = startYear + i;
    sessions.push(`${y}-${(y + 1).toString().slice(2)}`);
  }
  return sessions;
};
const SESSION_OPTIONS = generateSessions();
const MONTHS_LIST = ["April", "May", "June", "July", "August", "September", "October", "November", "December", "January", "February", "March"];
const CO_SCHOLASTIC_AREAS = ["Work Education", "Art Education", "Health & Phy. Edu.", "Discipline", "Cleanliness", "Uniform"];
const GRADES_LIST = ["A", "B", "C", "D", "E"];

// --- HELPER FUNCTIONS ---
const getExamLimits = (examType: string, subject: string, classLevel: string) => {
  const isGradingSub = GRADING_SUBJECTS.includes(subject);
  const isHighSchool = ['9th', '10th'].includes(classLevel);
  const isPunjabiSpecial = ['Punjabi A', 'Punjabi B'].includes(subject);
  if (examType === 'Bimonthly 1' || examType === 'Bimonthly 2') return { theory: 20, total: 20, showCCE: false, showPrac: false };
  if (examType === 'Term 1' || examType === 'Preboard') {
    if (isGradingSub) return { theory: 50, total: 50, showCCE: false, showPrac: false };
    if (isHighSchool && isPunjabiSpecial) return { theory: 65, total: 65, showCCE: false, showPrac: false };
    return { theory: 80, total: 80, showCCE: false, showPrac: false };
  }
  if (examType === 'Final') {
      if (isGradingSub) return { theory: 50, cce: 10, practical: 40, total: 100, showCCE: true, showPrac: true };
      if (isHighSchool && isPunjabiSpecial) return { theory: 65, cce: 10, total: 75, showCCE: true, showPrac: false };
      return { theory: 80, cce: 20, total: 100, showCCE: true, showPrac: false };
  }
  return { theory: 100, total: 100, showCCE: false, showPrac: false };
};

const formatDate = (dateStr: string) => {
    if(!dateStr) return "-";
    const parts = dateStr.split('-');
    return parts.length === 3 ? `${parts[2]}-${parts[1]}-${parts[0]}` : dateStr;
};

const calculateBMI = (h: string, w: string) => {
    const height = parseFloat(h); const weight = parseFloat(w);
    return (!height || !weight) ? "-" : (weight / ((height / 100) ** 2)).toFixed(1);
};

const calculateGrade = (obt: number, max: number) => {
    if(!max || max === 0) return "-";
    const p = (obt / max) * 100;
    if(p > 90) return "A+"; if(p > 80) return "A"; if(p > 70) return "B+"; if(p > 60) return "B";
    if(p > 50) return "C+"; if(p > 40) return "C"; if(p >= 33) return "D"; return "E"; 
};

const getRemarks = (p: number) => {
    if(p > 90) return "Outstanding Performance!"; if(p > 80) return "Excellent Work.";
    if(p > 60) return "Good, keep improving."; return "Needs more focus on studies.";
};

const MarksEntry: React.FC = () => {
  const { user } = useAuth();
  const schoolName = "GHS Deon Khera, Block Lambi (MKS)";
  const schoolId = user?.schoolId || 'SCHOOL001';
  
  const [cls, setCls] = useState("10th"); 
  const [sec, setSec] = useState("A"); 
  const [exam, setExam] = useState("Final");
  const [session, setSession] = useState(SESSION_OPTIONS[0]);
  const [students, setStudents] = useState<any[]>([]); 
  const [marks, setMarks] = useState<any>({});
  const [sub, setSub] = useState(""); 
  const [status, setStatus] = useState<ApprovalStatus>('PENDING');
  const [, setLoadingData] = useState(false);
  const [, setSavingData] = useState(false);
  const [attCache, setAttCache] = useState<any>({});

  const limits = getExamLimits(exam, sub, cls);

  // Load attendance cache for report cards
  useEffect(() => {
    const loadAtt = async () => {
      const cache: any = {};
      for (const mon of MONTHS_LIST) {
        cache[mon] = await attendanceService.getAttendance(schoolId, cls, sec, mon, session);
      }
      setAttCache(cache);
    };
    loadAtt();
  }, [cls, sec, schoolId, session]);

  const getAttendanceStats = (studentId: string, examType: string) => {
    let targetMonths: string[] = [];
    if (examType === 'Bimonthly 1') targetMonths = MONTHS_LIST.slice(0, 2);
    else if (examType === 'Term 1') targetMonths = MONTHS_LIST.slice(0, 5);
    else if (examType === 'Bimonthly 2') targetMonths = MONTHS_LIST.slice(5, 7);
    else if (examType === 'Preboard') targetMonths = MONTHS_LIST.slice(0, 9);
    else targetMonths = MONTHS_LIST;
    let totalAtt = 0, maxMeetings = 0;
    // Parse session year for accurate days-in-month calculation
    const sessionStartYear = parseInt(session.split('-')[0]);
    targetMonths.forEach(mon => {
      const data = attCache[mon] || { attendance: {}, holidays: [] };
      // Get actual days in this month (April=index 0 in MONTHS_LIST)
      const monthIndex = MONTHS_LIST.indexOf(mon);
      // April(0)–December(8) → sessionStartYear, January(9)–March(11) → sessionStartYear+1
      const year = monthIndex > 8 ? sessionStartYear + 1 : sessionStartYear;
      const jsMonth = (monthIndex + 3) % 12; // Convert: April=3, May=4, ..., March=2
      const daysInMonth = new Date(year, jsMonth + 1, 0).getDate();
      const holidayCount = data.holidays?.length || 0;
      const workingDays = daysInMonth - holidayCount;
      if (workingDays > 0) {
        maxMeetings += workingDays * 2;
        const record = data.attendance?.[studentId] || {};
        Object.values(record).forEach((s: any) => { if (s === 'P') totalAtt += 2; else if (s === 'H') totalAtt += 1; });
      }
    });
    return { obtained: totalAtt, total: maxMeetings };
  };

  // --- ACCESS CONTROL ---
  const canEdit = () => {
    if (user?.role === 'HEAD') return true;
    if (status === 'SUBMITTED') return false;
    if (status === 'APPROVED') return false;

    // Incharge of THIS class? Full access
    if (user?.inchargeClass === cls && user?.inchargeSection === sec) return true;

    // Subject Teacher for THIS subject in this class? (works for INCHARGE + TEACHER)
    const assignment = user?.assignments?.find(a => 
      a.classLevel === cls && a.section === sec && a.subject === sub
    );
    if (assignment) return true;

    return false;
  };

  const getAvailableSubjects = () => {
    const allSubjects = CLASS_SUBJECTS[cls] || [];
    // HEAD sees all
    if (user?.role === 'HEAD') return [...allSubjects, "Co-Scholastic (Grades)"];
    
    // For this class, check BOTH incharge status AND assignments
    const isMyInchargeClass = user?.inchargeClass === cls && user?.inchargeSection === sec;
    
    // Get subjects from teaching assignments for THIS class
    const assignedSubs = (user?.assignments || [])
        .filter(a => a.classLevel === cls && a.section === sec)
        .map(a => a.subject);
    
    if (isMyInchargeClass) {
        // Incharge gets ALL subjects + Co-Scholastic for their own class
        return [...allSubjects, "Co-Scholastic (Grades)"];
    }
    
    // For other classes, show only assigned subjects
    return assignedSubs.length > 0 ? assignedSubs : [];
  };

  const availableSubjects = getAvailableSubjects();

  useEffect(() => {
    const loadData = async () => {
        setLoadingData(true);
        const s = await studentsService.getStudents(schoolId, cls, sec);
        setStudents(s);
        const m = await marksService.getMarks(schoolId, cls, sec, exam);
        setMarks(m);
        const approval = await approvalService.getStatus(schoolId, cls, sec, exam, sub);
        setStatus(approval.status);
        if (!availableSubjects.includes(sub) && sub !== "Co-Scholastic (Grades)") {
            if (availableSubjects.length > 0) setSub(availableSubjects[0]);
            else setSub(""); 
        }
        setLoadingData(false);
    };
    loadData();
  }, [cls, sec, exam, sub, user]); 

  const save = async () => { setSavingData(true); const ok = await marksService.saveMarks(schoolId, cls, sec, exam, marks, user?.uid||''); setSavingData(false); if(ok) alert("✅ Marks Saved to Cloud!"); else alert("❌ Failed to save."); };
  
  const handleChange = (id:string, f:string, v:string) => {
      const val = v==="" ? "" : parseInt(v);
      const m = JSON.parse(JSON.stringify(marks)); if(!m[id]) m[id]={}; if(!m[id][sub]) m[id][sub]={}; m[id][sub][f]=val; setMarks(m);
  };
  
  const handleCoScholasticChange = (id: string, area: string, val: string) => {
      const m = {...marks}; if(!m[id]) m[id]={}; if(!m[id]['CO_SCHOLASTIC']) m[id]['CO_SCHOLASTIC']={}; m[id]['CO_SCHOLASTIC'][area] = val; setMarks(m);
  };

  const handleSubmitToHead = async () => {
      if(confirm("Are you sure? Marks will be locked for approval.")) {
          const ok = await approvalService.submitForApproval(schoolId, cls, sec, exam, sub, user?.uid||'');
          if(ok) { setStatus('SUBMITTED'); alert("✅ Submitted to School Head successfully."); }
          else alert("❌ Failed to submit.");
      }
  };

  const handleApprove = async () => {
      const ok = await approvalService.approve(schoolId, cls, sec, exam, sub, user?.uid||'');
      if(ok) { setStatus('APPROVED'); alert("✅ Results Approved and Published."); }
      else alert("❌ Failed to approve.");
  };

  const getStudentResult = (studentId: string) => {
      let gt = 0; let mgt = 0; let failCount = 0;
      CLASS_SUBJECTS[cls].forEach((subj: string) => {
          const lim = getExamLimits(exam, subj, cls);
          const rec = marks[studentId]?.[subj] || {};
          const total = (Number(rec.theory)||0) + (Number(rec.cce)||0) + (Number(rec.practical)||0);
          if (!GRADING_SUBJECTS.includes(subj)) { gt += total; mgt += lim.total; if (total < (lim.total * 0.33)) failCount++; }
      });
      const per = mgt > 0 ? (gt / mgt) * 100 : 0;
      return { gt, mgt, per: Number(per.toFixed(2)), failCount };
  };

  // --- PRINT HELPER (single print, no duplicates) ---
  const openPrintWindow = (html: string) => {
    const w = window.open('', '_blank', 'width=960,height=700');
    if (!w) { alert('Please allow pop-ups to print.'); return; }
    w.document.write(html); w.document.close();
    w.onafterprint = () => w.close();
    setTimeout(() => { w.focus(); w.print(); }, 500);
  };

  const basePrintCSS = (landscape = false, studentCount = 0) => {
    // Dynamic font sizing — larger & clearer for easy reading
    const baseFontTh = landscape 
      ? (studentCount > 50 ? 8 : studentCount > 35 ? 8.5 : 9.5) 
      : (studentCount > 45 ? 10 : studentCount > 30 ? 11 : 12);
    const baseFontTd = landscape 
      ? (studentCount > 50 ? 8.5 : studentCount > 35 ? 9 : 10) 
      : (studentCount > 45 ? 10.5 : studentCount > 30 ? 11.5 : 13);
    const cellPad = landscape 
      ? (studentCount > 40 ? '4px 2px' : '5px 3px') 
      : (studentCount > 35 ? '5px 4px' : '7px 6px');
    const hdrH1 = landscape ? 15 : 20;
    const hdrH2 = landscape ? 12 : 15;
    const hdrP = landscape ? 10 : 12;
    
    return `
    @page { size: A4 ${landscape ? 'landscape' : 'portrait'}; margin: ${landscape ? '5mm 4mm 8mm 4mm' : '8mm 10mm 10mm 10mm'}; }
    * { margin:0; padding:0; box-sizing:border-box; }
    body { font-family:'Segoe UI',Tahoma,sans-serif; color:#1e293b; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
    .hdr { text-align:center; margin-bottom:8px; padding-bottom:6px; border-bottom:2.5px double #3b52a5; }
    .hdr h1 { font-size:${hdrH1}px; font-weight:900; color:#1e3a5f; }
    .hdr h2 { font-size:${hdrH2}px; font-weight:700; color:#475569; margin-top:3px; text-transform:uppercase; letter-spacing:1px; }
    .hdr p { font-size:${hdrP}px; font-weight:600; color:#64748b; margin-top:4px; }
    table { width:100%; border-collapse:collapse; margin-top:6px; }
    thead { display:table-header-group; }
    tbody { display:table-row-group; }
    tfoot { display:table-footer-group; }
    th { background:#3b52a5; color:#fff; font-weight:700; padding:${cellPad}; text-align:center; font-size:${baseFontTh}px; text-transform:uppercase; letter-spacing:0.3px; border:1px solid #2d4190; }
    td { border:1px solid #cbd5e1; padding:${cellPad}; text-align:center; font-size:${baseFontTd}px; line-height:1.5; color:#1e293b; }
    tr { page-break-inside:avoid; break-inside:avoid; }
    tr:nth-child(even) { background:#f8fafc; }
    .name-col { text-align:left; padding-left:6px; font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:${landscape ? '110px' : '180px'}; }
    .total-col { font-weight:800; color:#1e3a5f; background:#eef2ff; }
    .footer-section { page-break-inside:avoid; break-inside:avoid; margin-top:10px; }
    .sigs { display:flex; justify-content:space-between; margin-top:${landscape ? '20' : '35'}px; padding:0 30px; }
    .sig { text-align:center; font-size:${landscape ? '10' : '12'}px; }
    .sig-ln { width:${landscape ? '110' : '140'}px; border-top:1.5px solid #334155; margin:0 auto 4px; }
    .sig-lb { font-weight:700; color:#475569; }
  `;};

  // --- PRINT 1: SUBJECT LIST (Portrait) ---
  const printSubjectList = () => {
    const isCo = sub === 'Co-Scholastic (Grades)';
    const cols = isCo ? CO_SCHOLASTIC_AREAS : ['Theory', limits.showPrac && 'Prac', limits.showCCE && 'CCE', 'Total'].filter(Boolean) as string[];
    const bands = { b25:0, r25_40:0, r40_60:0, r60_75:0, a75:0 };
    const rows = students.map((s, i) => {
      if (isCo) {
        const cells = CO_SCHOLASTIC_AREAS.map(a => `<td>${marks[s.id]?.['CO_SCHOLASTIC']?.[a] || '-'}</td>`).join('');
        return `<tr class="${i%2===0?'':''}"><td>${s.rollNo}</td><td class="name-col">${s.name}</td>${cells}</tr>`;
      }
      const rec = marks[s.id]?.[sub] || {};
      const total = (Number(rec.theory)||0) + (Number(rec.cce)||0) + (Number(rec.practical)||0);
      const per = limits.total > 0 ? (total/limits.total)*100 : 0;
      if(per<25) bands.b25++; else if(per<40) bands.r25_40++; else if(per<60) bands.r40_60++; else if(per<75) bands.r60_75++; else bands.a75++;
      let cells = `<td>${rec.theory||'-'}</td>`;
      if (limits.showPrac) cells += `<td>${rec.practical||'-'}</td>`;
      if (limits.showCCE) cells += `<td>${rec.cce||'-'}</td>`;
      cells += `<td class="total-col">${total||'-'}</td>`;
      return `<tr><td>${s.rollNo}</td><td class="name-col">${s.name}</td>${cells}</tr>`;
    }).join('');
    const thCols = cols.map(c => `<th>${c}</th>`).join('');
    const bandHTML = isCo ? '' : `
      <div class="footer-section">
      <table style="width:50%;margin-top:10px;font-size:8px">
        <tr><th>Range</th><th>Count</th><th>Range</th><th>Count</th></tr>
        <tr><td>Below 25%</td><td>${bands.b25}</td><td>60-75%</td><td>${bands.r60_75}</td></tr>
        <tr><td>25-40%</td><td>${bands.r25_40}</td><td>Above 75%</td><td>${bands.a75}</td></tr>
        <tr><td>40-60%</td><td>${bands.r40_60}</td><td>Total</td><td style="font-weight:800">${students.length}</td></tr>
      </table>
      </div>`;
    openPrintWindow(`<!DOCTYPE html><html><head><title>${sub} List</title><style>${basePrintCSS(false, students.length)}</style></head><body>
      <div class="hdr"><h1>${schoolName}</h1><h2>${sub} Marks List</h2><p>Class: ${cls} (${sec}) | Exam: ${exam} | Session: ${session} | Strength: ${students.length}</p></div>
      <table><thead><tr><th>Roll</th><th>Name</th>${thCols}</tr></thead><tbody>${rows}</tbody></table>
      ${bandHTML}
      <div class="footer-section"><div class="sigs"><div class="sig"><div class="sig-ln"></div><div class="sig-lb">Subject Teacher</div></div><div class="sig"><div class="sig-ln"></div><div class="sig-lb">School Head</div></div></div></div>
    </body></html>`);
  };

  // --- PRINT 2: GAZETTE (Landscape) ---
  const printGazette = () => {
    const subjects = CLASS_SUBJECTS[cls];
    const ranked = students.map(s => ({ ...s, ...getStudentResult(s.id) })).sort((a: any,b: any) => b.gt - a.gt);
    const rankMap: any = {}; ranked.forEach((s: any, i: number) => rankMap[s.id] = i + 1);
    const thSubj = subjects.map((s: string) => `<th>${SUBJECT_ABBREVIATIONS[s]||s}</th>`).join('');
    const rows = students.map((s: any) => {
      const res = getStudentResult(s.id);
      const cells = subjects.map((subj: string) => {
        const rec = marks[s.id]?.[subj] || {};
        const t = (Number(rec.theory)||0)+(Number(rec.cce)||0)+(Number(rec.practical)||0);
        return `<td>${t||'-'}</td>`;
      }).join('');
      const pClass = res.per >= 33 ? 'font-weight:700' : 'font-weight:900;text-decoration:underline';
      return `<tr><td>${s.rollNo}</td><td class="name-col">${s.name}</td>${cells}<td class="total-col">${res.gt}</td><td style="${pClass}">${res.per}%</td><td style="font-weight:900;background:#eef2ff">${res.failCount>0?'FAIL':rankMap[s.id]}</td></tr>`;
    }).join('');
    openPrintWindow(`<!DOCTYPE html><html><head><title>Gazette</title><style>${basePrintCSS(true, students.length)}</style></head><body>
      <div class="hdr"><h1>${schoolName}</h1><h2>Master Gazette</h2><p>Exam: ${exam} | Class: ${cls} (${sec}) | Session: ${session} | Strength: ${students.length}</p></div>
      <table><thead><tr><th>Roll</th><th>Name</th>${thSubj}<th>Total</th><th>%</th><th>Rank</th></tr></thead><tbody>${rows}</tbody></table>
      <div class="footer-section"><div class="sigs"><div class="sig"><div class="sig-ln"></div><div class="sig-lb">Class Incharge</div></div><div class="sig"><div class="sig-ln"></div><div class="sig-lb">School Head</div></div></div></div>
    </body></html>`);
  };

  // --- PRINT 3: REPORT CARDS (Portrait, 1 per page) ---
  const printReportCards = () => {
    const ranked = students.map(s => ({ ...s, ...getStudentResult(s.id) })).sort((a: any,b: any) => b.gt - a.gt);
    const rankMap: any = {}; ranked.forEach((s: any, i: number) => rankMap[s.id] = i + 1);
    const cards = students.map((student: any) => {
      const res = getStudentResult(student.id);
      const att = getAttendanceStats(student.id, exam);
      const co = marks[student.id]?.['CO_SCHOLASTIC'] || {};
      const subjRows = CLASS_SUBJECTS[cls].map((subj: string) => {
        const lim = getExamLimits(exam, subj, cls); const rec = marks[student.id]?.[subj] || {};
        const tot = (Number(rec.theory)||0)+(Number(rec.cce)||0)+(Number(rec.practical)||0);
        return `<tr><td class="name-col">${subj}</td><td>${lim.total}</td><td>${rec.theory||'0'}</td><td>${lim.showPrac?(rec.practical||'0'):'-'}</td><td>${lim.showCCE?(rec.cce||'0'):'-'}</td><td class="total-col">${tot}</td><td style="font-weight:700">${calculateGrade(tot,lim.total)}</td></tr>`;
      }).join('');
      const coRows = `<tr><td>Work Education</td><td>${co["Work Education"]||'-'}</td><td>Discipline</td><td>${co["Discipline"]||'-'}</td></tr>
        <tr><td>Art Education</td><td>${co["Art Education"]||'-'}</td><td>Cleanliness</td><td>${co["Cleanliness"]||'-'}</td></tr>
        <tr><td>Health/Phy Ed</td><td>${co["Health & Phy. Edu."]||'-'}</td><td>Uniform</td><td>${co["Uniform"]||'-'}</td></tr>`;
      return `<div class="card">
        <div class="hdr"><h1>${schoolName}</h1><h2>Academic Report Card</h2><p>Session: ${session} | Exam: ${exam}</p></div>
        <div class="info"><div><b>Roll:</b> ${student.rollNo}</div><div><b>Name:</b> ${student.name}</div><div><b>Father:</b> ${student.fatherName}</div><div><b>Class:</b> ${cls} (${sec})</div><div><b>DOB:</b> ${formatDate(student.dob)}</div><div><b>BMI:</b> ${calculateBMI(student.height,student.weight)}</div></div>
        <table><thead><tr><th>Subject</th><th>Max</th><th>Theory</th><th>Prac</th><th>CCE</th><th>Obt.</th><th>Grade</th></tr></thead><tbody>${subjRows}</tbody></table>
        <div class="co-title">Co-Scholastic Assessment</div>
        <table class="co-tbl"><tbody>${coRows}</tbody></table>
        <div class="summary">
          <div class="sum-row"><span>Total: <b>${res.gt} / ${res.mgt}</b></span><span>Percentage: <b>${res.per}%</b></span><span>Rank: <b>${res.failCount>0?'Fail':rankMap[student.id]}/${students.length}</b></span><span>Attendance: <b>${att.obtained}/${att.total}</b></span></div>
          <div class="remarks">Remarks: <i>${getRemarks(res.per)}</i></div>
        </div>
        <div class="sigs"><div class="sig"><div class="sig-ln"></div><div class="sig-lb">Class Incharge</div></div><div class="sig"><div class="sig-ln"></div><div class="sig-lb">Parent Sign</div></div><div class="sig"><div class="sig-ln"></div><div class="sig-lb">School Head</div></div></div>
      </div>`;
    }).join('');
    openPrintWindow(`<!DOCTYPE html><html><head><title>Report Cards</title><style>
      ${basePrintCSS(false, 0)}
      .card { page-break-after:always; page-break-inside:avoid; break-inside:avoid; padding:10px; border:2px solid #334155; border-radius:4px; }
      .card:last-child { page-break-after:auto; }
      .info { display:flex; flex-wrap:wrap; gap:8px 24px; margin:12px 0; font-size:12px; padding:10px; background:#f8fafc; border-radius:4px; border:1px solid #e2e8f0; }
      .co-title { font-size:12px; font-weight:700; color:#3b52a5; margin:12px 0 5px; text-transform:uppercase; }
      .co-tbl td { font-size:11px; padding:5px 8px; line-height:1.4; }
      .summary { margin:14px 0; padding:12px; border:2px solid #3b52a5; border-radius:6px; background:#eef2ff; }
      .sum-row { display:flex; justify-content:space-between; font-size:13px; flex-wrap:wrap; gap:6px; }
      .remarks { margin-top:10px; font-size:12px; color:#475569; }
    </style></head><body>${cards}</body></html>`);
  };

  return (
    <div className="p-6 bg-slate-50 min-h-screen">
       <div className="bg-white p-4 rounded-xl shadow mb-6 flex flex-wrap gap-4 items-center justify-between">
         <div className="flex flex-wrap gap-2 items-center">
             <select value={exam} onChange={e=>setExam(e.target.value)} className="border p-2 rounded font-bold bg-slate-50">{EXAM_TYPES.map(e=><option key={e}>{e}</option>)}</select>
             <select value={cls} onChange={e=>setCls(e.target.value)} className="border p-2 rounded bg-slate-50">{Object.keys(CLASS_SUBJECTS).map(c=><option key={c}>{c}</option>)}</select>
             <select value={sec} onChange={e=>setSec(e.target.value)} className="border p-2 rounded bg-slate-50">{["A","B","C","D","E"].map(s=><option key={s}>{s}</option>)}</select>
             <select value={session} onChange={e=>setSession(e.target.value)} className="border p-2 rounded font-bold text-indigo-700">{SESSION_OPTIONS.map(s=><option key={s} value={s}>{s}</option>)}</select>
             <select value={sub} onChange={e=>setSub(e.target.value)} className="border p-2 rounded text-indigo-700 font-bold border-indigo-200">
                {availableSubjects.length > 0 ? (
                    availableSubjects.map((s:string)=><option key={s}>{s}</option>)
                ) : <option>No Access</option>}
             </select>
         </div>

         <div className="flex gap-2 items-center">
             {canEdit() ? (
                 <button onClick={save} className="bg-green-600 text-white px-4 py-2 rounded flex gap-2 hover:bg-green-700 shadow"><Save size={18}/> Save</button>
             ) : (
                 <span className="flex items-center gap-1 text-xs font-bold text-amber-600 bg-amber-50 px-3 py-1 rounded-full border border-amber-200">
                    <Lock size={12}/> View Only
                 </span>
             )}

             {status === 'PENDING' && (user?.role === 'TEACHER' || user?.role === 'INCHARGE') && (
                 <button onClick={handleSubmitToHead} className="bg-blue-600 text-white px-4 py-2 rounded flex gap-2 hover:bg-blue-700 shadow"><Send size={18}/> Submit to Head</button>
             )}
             
             {status === 'SUBMITTED' && user?.role === 'HEAD' && (
                 <button onClick={handleApprove} className="bg-purple-600 text-white px-4 py-2 rounded flex gap-2 hover:bg-purple-700 shadow"><CheckCircle size={18}/> Approve</button>
             )}

             {status === 'APPROVED' && (
                 <span className="flex items-center gap-1 text-xs font-bold text-green-600 bg-green-50 px-3 py-1 rounded-full border border-green-200">
                    <CheckCircle size={12}/> Approved
                 </span>
             )}
         </div>

         <div className="flex gap-2">
             <button onClick={printSubjectList} className="bg-gray-600 text-white px-3 py-2 rounded flex gap-2 text-sm hover:bg-gray-700"><List size={16}/> Subject Print</button>
             
             {(user?.role === 'HEAD' || (user?.role === 'INCHARGE' && user.inchargeClass === cls)) && (
                 <>
                    <button onClick={printGazette} className="bg-slate-700 text-white px-3 py-2 rounded flex gap-2 text-sm hover:bg-slate-800"><Printer size={16}/> Gazette</button>
                    <button onClick={printReportCards} className="bg-indigo-600 text-white px-3 py-2 rounded flex gap-2 text-sm hover:bg-indigo-700"><FileText size={16}/> Cards</button>
                 </>
             )}
         </div>
       </div>

       <div className={`bg-white rounded-xl shadow border border-slate-200 overflow-auto ${!canEdit() ? 'opacity-90' : ''}`}>
          {availableSubjects.length === 0 ? (
              <div className="p-10 text-center text-slate-400 font-bold">You do not have access to this class/subject.</div>
          ) : (
          <table className="w-full text-left border-collapse">
             <thead>
                 <tr className="bg-slate-100 text-sm uppercase">
                     <th className="p-3 border w-16">Roll</th><th className="p-3 border w-48">Name</th>
                     {sub === 'Co-Scholastic (Grades)' ? CO_SCHOLASTIC_AREAS.map(a => <th key={a} className="p-3 border text-center">{a}</th>) : (
                         <><th className="p-3 border text-center">Theory</th>{limits.showPrac && <th className="p-3 border text-center">Prac</th>}{limits.showCCE && <th className="p-3 border text-center">CCE</th>}<th className="p-3 border text-center bg-indigo-50">Total</th></>
                     )}
                 </tr>
             </thead>
             <tbody>
                {students.map(s => {
                    const rec = marks[s.id]?.[sub] || {};
                    const total = (Number(rec.theory)||0) + (Number(rec.cce)||0) + (Number(rec.practical)||0);
                    return (
                    <tr key={s.id} className="border-b hover:bg-slate-50 transition-colors">
                        <td className="p-3 border font-bold text-slate-800">{s.rollNo}</td><td className="p-3 border font-medium text-slate-700">{s.name}</td>
                        {sub === 'Co-Scholastic (Grades)' ? CO_SCHOLASTIC_AREAS.map(a => (
                                <td key={a} className="p-1 border text-center">
                                    <select disabled={!canEdit()} className="w-full p-2 bg-transparent outline-none font-bold text-indigo-600 disabled:text-gray-400" value={marks[s.id]?.['CO_SCHOLASTIC']?.[a] || ''} onChange={(e) => handleCoScholasticChange(s.id, a, e.target.value)}><option value="">-</option>{GRADES_LIST.map(g => <option key={g} value={g}>{g}</option>)}</select>
                                </td>
                            )) : (
                            <>
                                <td className="p-1 border text-center"><input disabled={!canEdit()} type="number" className="w-full p-2 text-center outline-none bg-transparent focus:bg-white disabled:bg-slate-50" value={rec.theory||''} onChange={e=>handleChange(s.id,'theory',e.target.value)}/></td>
                                {limits.showPrac && <td className="p-1 border text-center"><input disabled={!canEdit()} type="number" className="w-full p-2 text-center outline-none bg-transparent" value={rec.practical||''} onChange={e=>handleChange(s.id,'practical',e.target.value)}/></td>}
                                {limits.showCCE && <td className="p-1 border text-center"><input disabled={!canEdit()} type="number" className="w-full p-2 text-center outline-none bg-transparent" value={rec.cce||''} onChange={e=>handleChange(s.id,'cce',e.target.value)}/></td>}
                                <td className="p-3 border text-center font-bold text-indigo-700 bg-indigo-50">{total > 0 ? total : '-'}</td>
                            </>
                        )}
                    </tr>
                )})}
             </tbody>
          </table>
          )}
       </div>
    </div>
  );
};

export default MarksEntry;