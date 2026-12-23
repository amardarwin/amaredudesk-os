/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState, useEffect, useRef } from 'react';
import { UserPlus, Trash2, Lock, AlertTriangle, Loader2, Pencil, X, Check, Users, GraduationCap, Printer, FileSpreadsheet, Upload } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { studentsService } from '../services/firestoreService';

// ─── HELPER FUNCTIONS ──────────────────────────────
const calculateAge = (dob: string): string => {
  if (!dob) return '—';
  const birth = new Date(dob);
  const today = new Date();
  let years = today.getFullYear() - birth.getFullYear();
  let months = today.getMonth() - birth.getMonth();
  if (months < 0) { years--; months += 12; }
  if (today.getDate() < birth.getDate()) {
    months--;
    if (months < 0) { years--; months += 12; }
  }
  if (years < 1) return `${months}m`;
  return months > 0 ? `${years}y ${months}m` : `${years}y`;
};

const calculateBMI = (height: string, weight: string): string => {
  const h = parseFloat(height);
  const w = parseFloat(weight);
  if (!h || !w || h <= 0 || w <= 0) return '—';
  return (w / ((h / 100) ** 2)).toFixed(1);
};

const getBMICategory = (bmi: string): { label: string; color: string } => {
  const val = parseFloat(bmi);
  if (isNaN(val)) return { label: '', color: '' };
  if (val < 16) return { label: 'Severely Underweight', color: '#dc2626' };
  if (val < 18.5) return { label: 'Underweight', color: '#ea580c' };
  if (val < 25) return { label: 'Normal', color: '#16a34a' };
  if (val < 30) return { label: 'Overweight', color: '#ea580c' };
  return { label: 'Obese', color: '#dc2626' };
};

const formatDateForPrint = (dob: string): string => {
  if (!dob) return '—';
  const parts = dob.split('-');
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : dob;
};

const StudentManager: React.FC = () => {
  const { user } = useAuth();
  const [cls, setCls] = useState(user?.inchargeClass || "10th");
  const [sec, setSec] = useState(user?.inchargeSection || "A");
  const [students, setStudents] = useState<any[]>([]);
  const [newStudent, setNewStudent] = useState({ rollNo: '', name: '', fatherName: '', dob: '', height: '', weight: '' });
  const [saving, setSaving] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editData, setEditData] = useState({ rollNo: '', name: '', fatherName: '', dob: '', height: '', weight: '' });
  const [classCounts, setClassCounts] = useState<Record<string, number>>({});
  const [importLoading, setImportLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const schoolId = user?.schoolId || 'SCHOOL001';

  const allClasses = ['6th','7th','8th','9th','10th'];
  const availableClasses = user?.role === 'INCHARGE' && user.inchargeClass ? [user.inchargeClass] : allClasses;
  const availableSections = user?.role === 'INCHARGE' && user.inchargeSection ? [user.inchargeSection] : ['A','B','C','D','E'];
  const isLocked = user?.role === 'INCHARGE';

  useEffect(() => {
    if (user?.role === 'INCHARGE') {
      if(user.inchargeClass) setCls(user.inchargeClass);
      if(user.inchargeSection) setSec(user.inchargeSection);
    }
  }, [user]);

  // Load students
  useEffect(() => {
    const load = async () => {
      setLoadingData(true);
      setStudents(await studentsService.getStudents(schoolId, cls, sec));
      setLoadingData(false);
    };
    load();
  }, [cls, sec, schoolId]);

  // Load class counts for dashboard
  useEffect(() => {
    const loadCounts = async () => {
      const counts: Record<string, number> = {};
      for (const c of allClasses) {
        for (const s of availableSections) {
          const key = `${c}-${s}`;
          const students = await studentsService.getStudents(schoolId, c, s);
          counts[key] = students.length;
        }
      }
      setClassCounts(counts);
    };
    loadCounts();
  }, [schoolId, saving]);

  const totalStudents = Object.values(classCounts).reduce((a, b) => a + b, 0);
  const currentCount = students.length;

  const addStudent = async () => {
    if (user?.role === 'INCHARGE' && (cls !== user.inchargeClass || sec !== user.inchargeSection)) { alert("❌ Security Alert!"); return; }
    if (!newStudent.rollNo || !newStudent.name) return alert("Roll No & Name required!");
    if (students.find(s => s.rollNo === newStudent.rollNo)) return alert(`❌ Roll No ${newStudent.rollNo} already exists!`);
    setSaving(true);
    const updated = [...students, { ...newStudent, id: Date.now().toString() }].sort((a,b) => Number(a.rollNo)-Number(b.rollNo));
    if (await studentsService.saveStudents(schoolId, cls, sec, updated)) {
      setStudents(updated);
      setNewStudent({ rollNo:'',name:'',fatherName:'',dob:'',height:'',weight:'' });
      alert("✅ Student Added!");
    } else alert("❌ Failed to save.");
    setSaving(false);
  };

  const deleteStudent = async (id: string) => {
    if (!confirm("Delete this student?")) return;
    setSaving(true);
    const updated = students.filter(s => s.id !== id);
    if (await studentsService.saveStudents(schoolId, cls, sec, updated)) setStudents(updated);
    else alert("❌ Failed.");
    setSaving(false);
  };

  const startEdit = (s: any) => {
    setEditingId(s.id);
    setEditData({ rollNo: s.rollNo, name: s.name, fatherName: s.fatherName || '', dob: s.dob || '', height: s.height || '', weight: s.weight || '' });
  };

  const cancelEdit = () => { setEditingId(null); };

  const saveEdit = async () => {
    if (!editData.rollNo || !editData.name) return alert("Roll No & Name required!");
    const duplicate = students.find(s => s.rollNo === editData.rollNo && s.id !== editingId);
    if (duplicate) return alert(`❌ Roll No ${editData.rollNo} already exists!`);
    setSaving(true);
    const updated = students.map(s => s.id === editingId ? { ...s, ...editData } : s).sort((a,b) => Number(a.rollNo)-Number(b.rollNo));
    if (await studentsService.saveStudents(schoolId, cls, sec, updated)) {
      setStudents(updated);
      setEditingId(null);
      alert("✅ Student Updated!");
    } else alert("❌ Failed.");
    setSaving(false);
  };

  // ─── EXCEL IMPORT ──────────────────────────────────
  const handleExcelImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportLoading(true);

    try {
      const XLSX = await import('xlsx');
      const data = await file.arrayBuffer();
      const workbook = XLSX.read(data, { type: 'array' });
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      const jsonData: any[] = XLSX.utils.sheet_to_json(worksheet, { defval: '' });

      if (jsonData.length === 0) {
        alert('❌ Excel file is empty or has no valid data.');
        setImportLoading(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
        return;
      }

      // Map Excel columns to student fields (flexible column name matching)
      const importedStudents: any[] = [];
      let skipped = 0;

      for (const row of jsonData) {
        const keys = Object.keys(row);
        const findCol = (patterns: string[]) => {
          const key = keys.find(k => patterns.some(p => k.toLowerCase().trim().includes(p)));
          return key ? String(row[key]).trim() : '';
        };

        const rollNo = findCol(['roll', 'rollno', 'roll no', 'sr', 'sr.', 'no.', 'no', 'क्रम']);
        const name = findCol(['student name', 'name', 'student', 'naam', 'ਨਾਮ', 'नाम']);
        const fatherName = findCol(['father', 'father name', 'pitaji', 'ਪਿਤਾ', 'पिता']);
        let dob = findCol(['dob', 'date of birth', 'birth', 'birthday', 'ਜਨਮ']);
        const height = findCol(['height', 'ht', 'ਕੱਦ', 'कद']);
        const weight = findCol(['weight', 'wt', 'ਭਾਰ', 'वजन']);

        // Try to parse DOB if it's a serial number (Excel date)
        if (dob && !isNaN(Number(dob)) && Number(dob) > 10000) {
          const excelDate = new Date((Number(dob) - 25569) * 86400 * 1000);
          dob = excelDate.toISOString().split('T')[0];
        }
        // Try to convert dd/mm/yyyy or dd-mm-yyyy to yyyy-mm-dd
        if (dob && /^\d{1,2}[/\-]\d{1,2}[/\-]\d{4}$/.test(dob)) {
          const parts = dob.split(/[/\-]/);
          dob = `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
        }

        if (!rollNo || !name) { skipped++; continue; }

        // Skip if roll number already exists
        const existingRoll = students.find(s => s.rollNo === rollNo);
        if (existingRoll) { skipped++; continue; }

        importedStudents.push({
          id: Date.now().toString() + Math.random().toString(36).slice(2, 6),
          rollNo,
          name,
          fatherName,
          dob,
          height,
          weight,
        });
      }

      if (importedStudents.length === 0) {
        alert(`❌ No new students to import.${skipped > 0 ? ` (${skipped} rows skipped — missing Roll/Name or duplicate Roll No)` : ''}`);
        setImportLoading(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
        return;
      }

      const merged = [...students, ...importedStudents].sort((a, b) => Number(a.rollNo) - Number(b.rollNo));
      setSaving(true);
      if (await studentsService.saveStudents(schoolId, cls, sec, merged)) {
        setStudents(merged);
        alert(`✅ Imported ${importedStudents.length} students!${skipped > 0 ? ` (${skipped} rows skipped)` : ''}`);
      } else {
        alert('❌ Failed to save imported students.');
      }
      setSaving(false);
    } catch (err) {
      console.error('Excel import error:', err);
      alert('❌ Failed to read Excel file. Please check the format.');
    }

    setImportLoading(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const downloadSampleExcel = async () => {
    try {
      const XLSX = await import('xlsx');
      const sampleData = [
        { 'Roll No': '1', 'Student Name': 'Gurpreet Singh', 'Father Name': 'Baldev Singh', 'DOB': '15/06/2012', 'Height (cm)': '142', 'Weight (kg)': '35' },
        { 'Roll No': '2', 'Student Name': 'Harmanpreet Kaur', 'Father Name': 'Jaswinder Singh', 'DOB': '22/03/2013', 'Height (cm)': '138', 'Weight (kg)': '32' },
      ];
      const ws = XLSX.utils.json_to_sheet(sampleData);
      ws['!cols'] = [{ wch: 8 }, { wch: 22 }, { wch: 22 }, { wch: 12 }, { wch: 12 }, { wch: 12 }];
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Students');
      XLSX.writeFile(wb, `Student_Import_Template_${cls}_${sec}.xlsx`);
    } catch (err) {
      console.error('Template download error:', err);
      alert('❌ Failed to generate template.');
    }
  };

  // ─── PROFESSIONAL PRINT ────────────────────────────
  const printStudentList = () => {
    if (students.length === 0) { alert('No students to print!'); return; }

    const rows = students.map((s, idx) => {
      const age = calculateAge(s.dob);
      const bmi = calculateBMI(s.height, s.weight);
      const bmiCat = getBMICategory(bmi);
      return `<tr class="${idx % 2 === 0 ? 'even' : ''}">
        <td class="sr">${idx + 1}</td>
        <td class="roll">${s.rollNo}</td>
        <td class="name">${s.name}</td>
        <td class="fname">${s.fatherName || '—'}</td>
        <td class="dob">${formatDateForPrint(s.dob)}</td>
        <td class="age">${age}</td>
        <td class="ht">${s.height || '—'}</td>
        <td class="wt">${s.weight || '—'}</td>
        <td class="bmi">${bmi}</td>
        <td class="bmi-cat" style="color:${bmiCat.color}">${bmiCat.label}</td>
      </tr>`;
    }).join('');

    // Calculate summary stats
    const bmiValues = students.map(s => parseFloat(calculateBMI(s.height, s.weight))).filter(v => !isNaN(v));
    const avgBMI = bmiValues.length > 0 ? (bmiValues.reduce((a, b) => a + b, 0) / bmiValues.length).toFixed(1) : '—';
    const underweight = bmiValues.filter(v => v < 18.5).length;
    const normal = bmiValues.filter(v => v >= 18.5 && v < 25).length;
    const overweight = bmiValues.filter(v => v >= 25).length;
    const bmiRecorded = bmiValues.length;
    const bmiMissing = students.length - bmiRecorded;

    const html = `<!DOCTYPE html><html><head><title>Student List</title>
    <style>
      @page { size: A4 landscape; margin: 8mm 6mm; }
      * { margin:0; padding:0; box-sizing:border-box; }
      body { font-family: 'Segoe UI', Tahoma, sans-serif; color:#1e293b; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
      
      .header { text-align:center; margin-bottom:8px; padding-bottom:6px; border-bottom:2.5px double #3b52a5; }
      .header h1 { font-size:18px; font-weight:900; color:#1e3a5f; letter-spacing:0.5px; }
      .header h2 { font-size:13px; font-weight:700; color:#475569; margin-top:3px; text-transform:uppercase; letter-spacing:1.5px; }
      
      .meta { display:flex; justify-content:space-between; font-size:10px; font-weight:600; color:#334155; margin:6px 0; }
      .meta span { background:#f1f5f9; padding:3px 10px; border-radius:4px; border:1px solid #e2e8f0; }
      
      table { width:100%; border-collapse:collapse; font-size:10px; margin-top:4px; }
      thead { display:table-header-group; }
      thead th { background:#3b52a5; color:#fff; font-weight:700; padding:6px 4px; text-align:center; font-size:9px; text-transform:uppercase; letter-spacing:0.4px; border:1px solid #2d4190; }
      tbody td { border:1px solid #cbd5e1; padding:5px 6px; text-align:center; vertical-align:middle; font-size:10px; line-height:1.5; }
      tr { page-break-inside:avoid; break-inside:avoid; }
      tr.even { background:#f8fafc; }
      
      .sr { width:28px; font-weight:600; color:#94a3b8; font-size:10px; }
      .roll { width:34px; font-weight:800; color:#334155; }
      .name { text-align:left; padding-left:6px; font-weight:700; color:#1e293b; white-space:nowrap; min-width:140px; }
      .fname { text-align:left; padding-left:6px; font-weight:500; color:#475569; white-space:nowrap; min-width:130px; }
      .dob { font-size:9px; color:#64748b; white-space:nowrap; }
      .age { font-weight:700; color:#7c3aed; }
      .ht, .wt { color:#475569; }
      .bmi { font-weight:800; color:#1e3a5f; }
      .bmi-cat { font-weight:700; font-size:9px; white-space:nowrap; }
      
      .summary { display:flex; gap:16px; margin-top:10px; padding:8px 12px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:6px; font-size:10px; flex-wrap:wrap; }
      .summary .stat { display:flex; flex-direction:column; align-items:center; }
      .summary .stat-label { font-size:8px; font-weight:600; color:#94a3b8; text-transform:uppercase; letter-spacing:0.5px; }
      .summary .stat-value { font-size:14px; font-weight:900; color:#1e3a5f; margin-top:1px; }
      .summary .stat-sub { font-size:8px; color:#64748b; }
      .stat-divider { width:1px; background:#e2e8f0; margin:0 4px; }
      
      .signatures { display:flex; justify-content:space-between; margin-top:20px; padding:0 30px; }
      .sig-block { text-align:center; font-size:11px; }
      .sig-line { width:120px; border-top:1.5px solid #334155; margin:0 auto 3px; }
      .sig-label { font-weight:700; color:#475569; }
      
      .generated { text-align:right; font-size:7px; color:#94a3b8; margin-top:6px; font-style:italic; }
    </style></head><body>
      <div class="header">
        <h1>GHS Deon Khera, Block Lambi (MKS)</h1>
        <h2>Student Nominal Roll with BMI Report</h2>
      </div>
      <div class="meta">
        <span>📋 Class: <b>${cls} (${sec})</b></span>
        <span>👥 Total Strength: <b>${students.length}</b></span>
        <span>📅 Date: <b>${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</b></span>
        <span>📊 Session: <b>2025-26</b></span>
      </div>
      <table>
        <thead>
          <tr>
            <th>Sr.</th>
            <th>Roll</th>
            <th>Student Name</th>
            <th>Father's Name</th>
            <th>DOB</th>
            <th>Age</th>
            <th>Ht (cm)</th>
            <th>Wt (kg)</th>
            <th>BMI</th>
            <th>BMI Status</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
      
      <div class="summary">
        <div class="stat">
          <span class="stat-label">Total Students</span>
          <span class="stat-value">${students.length}</span>
        </div>
        <div class="stat-divider"></div>
        <div class="stat">
          <span class="stat-label">Avg BMI</span>
          <span class="stat-value">${avgBMI}</span>
          <span class="stat-sub">${bmiRecorded} recorded${bmiMissing > 0 ? `, ${bmiMissing} missing` : ''}</span>
        </div>
        <div class="stat-divider"></div>
        <div class="stat">
          <span class="stat-label">Underweight</span>
          <span class="stat-value" style="color:#ea580c">${underweight}</span>
          <span class="stat-sub">BMI &lt; 18.5</span>
        </div>
        <div class="stat-divider"></div>
        <div class="stat">
          <span class="stat-label">Normal</span>
          <span class="stat-value" style="color:#16a34a">${normal}</span>
          <span class="stat-sub">18.5 – 24.9</span>
        </div>
        <div class="stat-divider"></div>
        <div class="stat">
          <span class="stat-label">Overweight</span>
          <span class="stat-value" style="color:#dc2626">${overweight}</span>
          <span class="stat-sub">BMI ≥ 25</span>
        </div>
      </div>
      
      <div class="signatures">
        <div class="sig-block"><div class="sig-line"></div><div class="sig-label">Class Incharge</div></div>
        <div class="sig-block"><div class="sig-line"></div><div class="sig-label">School Head</div></div>
      </div>
      <div class="generated">Generated on ${new Date().toLocaleString('en-IN')} by EduVig School ERP</div>
    </body></html>`;

    const w = window.open('', '_blank', 'width=1100,height=750');
    if (!w) { alert('Please allow pop-ups to print.'); return; }
    w.document.write(html);
    w.document.close();
    w.onafterprint = () => w.close();
    setTimeout(() => { w.focus(); w.print(); }, 500);
  };

  return (
    <div className="p-4 md:p-6 bg-slate-50 dark:bg-slate-900 min-h-screen">
      {/* ── DASHBOARD STATS ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        <div className="bg-gradient-to-br from-indigo-500 to-indigo-700 text-white p-4 rounded-xl shadow-lg">
          <div className="flex items-center gap-2 opacity-80 text-xs font-bold uppercase"><Users size={14}/> Total Students</div>
          <div className="text-3xl font-black mt-1">{totalStudents}</div>
          <div className="text-xs opacity-70 mt-1">All Classes</div>
        </div>
        <div className="bg-gradient-to-br from-emerald-500 to-emerald-700 text-white p-4 rounded-xl shadow-lg">
          <div className="flex items-center gap-2 opacity-80 text-xs font-bold uppercase"><GraduationCap size={14}/> {cls} ({sec})</div>
          <div className="text-3xl font-black mt-1">{currentCount}</div>
          <div className="text-xs opacity-70 mt-1">Current Class</div>
        </div>
        <div className="col-span-2 bg-white dark:bg-slate-800 p-4 rounded-xl shadow border border-slate-200 dark:border-slate-700">
          <div className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase mb-2">Class-wise Strength</div>
          <div className="flex flex-wrap gap-2">
            {allClasses.map(c => {
              const count = availableSections.reduce((sum, s) => sum + (classCounts[`${c}-${s}`] || 0), 0);
              return <span key={c} className={`px-3 py-1 rounded-full text-xs font-bold border ${c === cls ? 'bg-indigo-100 text-indigo-700 border-indigo-300 dark:bg-indigo-900 dark:text-indigo-300' : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-700 dark:text-slate-300 dark:border-slate-600'}`}>{c}: {count}</span>;
            })}
          </div>
        </div>
      </div>

      {/* ── CLASS/SECTION + ADD FORM + IMPORT ── */}
      <div className="bg-white dark:bg-slate-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 mb-6">
        <h2 className="text-lg font-bold text-slate-800 dark:text-white mb-4 flex items-center gap-2 flex-wrap">
          <UserPlus size={22} className="text-indigo-600"/>Manage Students
          {isLocked && <span className="text-xs bg-amber-100 text-amber-700 px-3 py-1 rounded-full flex items-center gap-1 border border-amber-200"><Lock size={10}/> {user?.inchargeClass}-{user?.inchargeSection}</span>}
          <span className="ml-auto text-xs bg-green-100 text-green-700 px-3 py-1 rounded-full border border-green-200 flex items-center gap-1"><div className="w-1.5 h-1.5 bg-green-600 rounded-full animate-pulse"></div>Cloud</span>
        </h2>

        <div className="flex gap-3 mb-4 flex-wrap">
          <div><label className="block text-xs font-bold text-slate-500 dark:text-slate-400 mb-1 uppercase">Class</label>
            <select value={cls} onChange={e=>setCls(e.target.value)} disabled={isLocked} className={`border p-2 rounded-lg w-28 font-bold dark:bg-slate-700 dark:text-white dark:border-slate-600 ${isLocked?'bg-slate-100 cursor-not-allowed':''}`}>{availableClasses.map(c=><option key={c}>{c}</option>)}</select></div>
          <div><label className="block text-xs font-bold text-slate-500 dark:text-slate-400 mb-1 uppercase">Section</label>
            <select value={sec} onChange={e=>setSec(e.target.value)} disabled={isLocked} className={`border p-2 rounded-lg w-28 font-bold dark:bg-slate-700 dark:text-white dark:border-slate-600 ${isLocked?'bg-slate-100 cursor-not-allowed':''}`}>{availableSections.map(s=><option key={s}>{s}</option>)}</select></div>
        </div>

        {/* ── MANUAL ADD ROW ── */}
        <div className="grid grid-cols-2 md:grid-cols-9 gap-2 mb-4">
          <input placeholder="Roll No" value={newStudent.rollNo} onChange={e=>setNewStudent({...newStudent,rollNo:e.target.value})} className="border p-2 rounded-lg dark:bg-slate-700 dark:text-white dark:border-slate-600" type="number"/>
          <input placeholder="Student Name" value={newStudent.name} onChange={e=>setNewStudent({...newStudent,name:e.target.value})} className="border p-2 rounded-lg md:col-span-2 dark:bg-slate-700 dark:text-white dark:border-slate-600"/>
          <input placeholder="Father's Name" value={newStudent.fatherName} onChange={e=>setNewStudent({...newStudent,fatherName:e.target.value})} className="border p-2 rounded-lg md:col-span-2 dark:bg-slate-700 dark:text-white dark:border-slate-600"/>
          <input type="date" title="DOB" value={newStudent.dob} onChange={e=>setNewStudent({...newStudent,dob:e.target.value})} className="border p-2 rounded-lg dark:bg-slate-700 dark:text-white dark:border-slate-600"/>
          <input placeholder="Ht (cm)" value={newStudent.height} onChange={e=>setNewStudent({...newStudent,height:e.target.value})} className="border p-2 rounded-lg dark:bg-slate-700 dark:text-white dark:border-slate-600" type="number"/>
          <input placeholder="Wt (kg)" value={newStudent.weight} onChange={e=>setNewStudent({...newStudent,weight:e.target.value})} className="border p-2 rounded-lg dark:bg-slate-700 dark:text-white dark:border-slate-600" type="number"/>
          <button onClick={addStudent} disabled={saving} className="bg-indigo-600 text-white p-2 rounded-lg hover:bg-indigo-700 font-bold flex justify-center items-center gap-2 transition shadow-lg shadow-indigo-200 dark:shadow-none disabled:opacity-50 col-span-2 md:col-span-1">
            {saving?<Loader2 size={16} className="animate-spin"/>:<UserPlus size={16}/>} Add
          </button>
        </div>

        {/* ── IMPORT EXCEL + PRINT BUTTONS ── */}
        <div className="flex flex-wrap gap-2 pt-3 border-t border-slate-200 dark:border-slate-700">
          {/* Hidden file input */}
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleExcelImport}
            className="hidden"
            id="excel-import-input"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={importLoading || saving}
            className="bg-emerald-600 text-white px-4 py-2.5 rounded-lg hover:bg-emerald-700 font-bold flex items-center gap-2 text-sm transition shadow-md disabled:opacity-50"
          >
            {importLoading ? <Loader2 size={16} className="animate-spin"/> : <Upload size={16}/>}
            Import Excel
          </button>
          <button
            onClick={downloadSampleExcel}
            className="bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 px-4 py-2.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-600 font-bold flex items-center gap-2 text-sm transition border border-slate-300 dark:border-slate-600"
          >
            <FileSpreadsheet size={16}/>
            Download Template
          </button>
          <div className="flex-1"></div>
          <button
            onClick={printStudentList}
            disabled={students.length === 0}
            className="bg-slate-800 dark:bg-indigo-600 text-white px-5 py-2.5 rounded-lg hover:bg-slate-900 dark:hover:bg-indigo-700 font-bold flex items-center gap-2 text-sm transition shadow-md disabled:opacity-50"
          >
            <Printer size={16}/> Print Student List
          </button>
        </div>
      </div>

      {/* ── STUDENT TABLE ── */}
      <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden">
        <div className="p-3 bg-slate-50 dark:bg-slate-750 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
          <span className="text-sm font-bold text-slate-600 dark:text-slate-300">{cls} ({sec}) — {currentCount} Students</span>
        </div>
        {loadingData ? (
          <div className="flex items-center justify-center py-16"><Loader2 size={32} className="text-indigo-400 animate-spin"/><span className="ml-3 text-slate-500">Loading...</span></div>
        ) : (
        <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead className="bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs uppercase">
            <tr><th className="p-3">Roll</th><th className="p-3">Name</th><th className="p-3">Father Name</th><th className="p-3">DOB</th><th className="p-3 text-center">Ht</th><th className="p-3 text-center">Wt</th><th className="p-3 text-center">Age</th><th className="p-3 text-center">BMI</th><th className="p-3 text-center" style={{width:120}}>Actions</th></tr>
          </thead>
          <tbody>
            {students.length > 0 ? students.map(s => (
              editingId === s.id ? (
                /* ── EDIT MODE ROW ── */
                <tr key={s.id} className="border-b bg-indigo-50 dark:bg-indigo-900/20">
                  <td className="p-2 border-r"><input type="number" value={editData.rollNo} onChange={e=>setEditData({...editData,rollNo:e.target.value})} className="w-full p-1.5 text-sm border border-indigo-300 rounded bg-white dark:bg-slate-700 dark:text-white font-bold text-center"/></td>
                  <td className="p-2 border-r"><input value={editData.name} onChange={e=>setEditData({...editData,name:e.target.value})} className="w-full p-1.5 text-sm border border-indigo-300 rounded bg-white dark:bg-slate-700 dark:text-white"/></td>
                  <td className="p-2 border-r"><input value={editData.fatherName} onChange={e=>setEditData({...editData,fatherName:e.target.value})} className="w-full p-1.5 text-sm border border-indigo-300 rounded bg-white dark:bg-slate-700 dark:text-white"/></td>
                  <td className="p-2 border-r"><input type="date" value={editData.dob} onChange={e=>setEditData({...editData,dob:e.target.value})} className="w-full p-1.5 text-sm border border-indigo-300 rounded bg-white dark:bg-slate-700 dark:text-white"/></td>
                  <td className="p-2 border-r"><input type="number" placeholder="cm" value={editData.height} onChange={e=>setEditData({...editData,height:e.target.value})} className="w-full p-1.5 text-sm border border-indigo-300 rounded bg-white dark:bg-slate-700 dark:text-white text-center" style={{width:60}}/></td>
                  <td className="p-2 border-r"><input type="number" placeholder="kg" value={editData.weight} onChange={e=>setEditData({...editData,weight:e.target.value})} className="w-full p-1.5 text-sm border border-indigo-300 rounded bg-white dark:bg-slate-700 dark:text-white text-center" style={{width:60}}/></td>
                  <td className="p-2 border-r text-center text-xs text-purple-500 font-bold">{calculateAge(editData.dob)}</td>
                  <td className="p-2 border-r text-center text-xs font-bold">{calculateBMI(editData.height, editData.weight)}</td>
                  <td className="p-2 text-center">
                    <div className="flex justify-center gap-1">
                      <button onClick={saveEdit} disabled={saving} className="bg-emerald-600 text-white p-1.5 rounded-lg hover:bg-emerald-700 transition disabled:opacity-50" title="Save"><Check size={16}/></button>
                      <button onClick={cancelEdit} className="bg-slate-400 text-white p-1.5 rounded-lg hover:bg-slate-500 transition" title="Cancel"><X size={16}/></button>
                    </div>
                  </td>
                </tr>
              ) : (
                /* ── NORMAL ROW ── */
                <tr key={s.id} className="border-b dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-750 transition">
                  <td className="p-3 font-bold text-indigo-900 dark:text-indigo-300">{s.rollNo}</td>
                  <td className="p-3 font-medium dark:text-white">{s.name}</td>
                  <td className="p-3 text-slate-600 dark:text-slate-400">{s.fatherName}</td>
                  <td className="p-3 text-slate-500 dark:text-slate-400">{s.dob ? s.dob.split('-').reverse().join('/') : '—'}</td>
                  <td className="p-3 text-center text-xs text-slate-500 dark:text-slate-400">{s.height || '—'}</td>
                  <td className="p-3 text-center text-xs text-slate-500 dark:text-slate-400">{s.weight || '—'}</td>
                  <td className="p-3 text-center">
                    <span className="text-xs font-bold text-purple-600 dark:text-purple-400">{calculateAge(s.dob)}</span>
                  </td>
                  <td className="p-3 text-center">
                    {(() => {
                      const bmi = calculateBMI(s.height, s.weight);
                      const cat = getBMICategory(bmi);
                      return bmi !== '—' ? (
                        <span className="text-xs font-bold" style={{ color: cat.color }} title={cat.label}>{bmi}</span>
                      ) : (
                        <span className="text-xs text-slate-300 dark:text-slate-600">—</span>
                      );
                    })()}
                  </td>
                  <td className="p-3 text-center">
                    <div className="flex justify-center gap-1">
                      <button onClick={()=>startEdit(s)} disabled={saving} className="text-indigo-500 hover:text-indigo-700 p-1.5 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 rounded-lg transition" title="Edit"><Pencil size={16}/></button>
                      <button onClick={()=>deleteStudent(s.id)} disabled={saving} className="text-red-400 hover:text-red-600 p-1.5 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition" title="Delete"><Trash2 size={16}/></button>
                    </div>
                  </td>
                </tr>
              )
            )) : (
              <tr><td colSpan={9} className="p-8 text-center text-slate-400 dark:text-slate-500">
                <AlertTriangle size={32} className="opacity-50 mx-auto mb-2"/>No students in {cls} ({sec})
              </td></tr>
            )}
          </tbody>
        </table>
        </div>
        )}
      </div>
    </div>
  );
};

export default StudentManager;