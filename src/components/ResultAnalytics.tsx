import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { studentsService, marksService } from '../services/firestoreService';
import { 
  BarChart, PieChart, Users, Award, AlertTriangle, Lightbulb 
} from 'lucide-react';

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
const EXAM_TYPES = ['Bimonthly', 'Term 1', 'Preboard', 'Final'];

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

const getExamLimits = (examType: string, subject: string, classLevel: string) => {
  const isGradingSub = GRADING_SUBJECTS.includes(subject);
  const isHighSchool = ['9th', '10th'].includes(classLevel);
  const isPunjabiSpecial = ['Punjabi A', 'Punjabi B'].includes(subject);
  if (examType === 'Bimonthly') return { theory: 20, total: 20, showCCE: false, showPrac: false };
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

const ResultAnalytics: React.FC = () => {
  const { user } = useAuth();
  const schoolId = user?.schoolId || 'SCHOOL001';

  const [cls, setCls] = useState("10th"); 
  const [sec, setSec] = useState("A"); 
  const [exam, setExam] = useState("Final");
  const [session, setSession] = useState(SESSION_OPTIONS[0]);
  
  const [students, setStudents] = useState<any[]>([]); 
  const [marks, setMarks] = useState<any>({});
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'subjects' | 'toppers' | 'fail'>('overview');

  useEffect(() => {
    const loadData = async () => {
        setLoading(true);
        const s = await studentsService.getStudents(schoolId, cls, sec);
        setStudents(s);
        const m = await marksService.getMarks(schoolId, cls, sec, exam);
        setMarks(m);
        setLoading(false);
    };
    loadData();
  }, [cls, sec, exam, session, schoolId]);

  // --- Compute Analytics Data ---
  const isSenior = ['9th', '10th'].includes(cls);
  const failPer = isSenior ? 0.33 : 0.25;
  const subjects = CLASS_SUBJECTS[cls] || [];
  const nonGradingSubjects = subjects.filter((s: string) => !GRADING_SUBJECTS.includes(s));
  
  let grandMax = 0;
  nonGradingSubjects.forEach((subj: string) => {
    grandMax += getExamLimits(exam, subj, cls).total;
  });

  const processedStudents = students.map(s => {
    let gt = 0;
    let mgt = 0;
    let failCount = 0;
    const failedSubjects: string[] = [];
    const subjectMarks: any = {};

    subjects.forEach((subj: string) => {
      const lim = getExamLimits(exam, subj, cls);
      const rec = marks[s.id]?.[subj] || {};
      const total = (Number(rec.theory)||0) + (Number(rec.cce)||0) + (Number(rec.practical)||0);
      subjectMarks[subj] = total;

      if (!GRADING_SUBJECTS.includes(subj)) {
        gt += total;
        mgt += lim.total;
        if (total < (lim.total * failPer)) {
          failCount++;
          failedSubjects.push(subj);
        }
      }
    });

    const per = mgt > 0 ? (gt / mgt) * 100 : 0;
    const isPass = failCount === 0;
    
    let division = 'Fail';
    if (isPass) {
      if (per >= 60) division = '1st';
      else if (per >= 45) division = '2nd';
      else division = '3rd';
    }

    return {
      ...s,
      gt,
      mgt,
      per: Number(per.toFixed(2)),
      failCount,
      failedSubjects,
      isPass,
      division,
      subjectMarks
    };
  });

  const passStudents = processedStudents.filter(s => s.isPass).sort((a, b) => b.gt - a.gt);
  passStudents.forEach((s, i) => s.rank = i + 1);

  // General Stats
  const totalCount = processedStudents.length;
  const passCount = passStudents.length;
  const failCount = totalCount - passCount;
  const passPct = totalCount > 0 ? ((passCount / totalCount) * 100).toFixed(1) : '0.0';
  const avgMarks = passCount > 0 ? Math.round(passStudents.reduce((acc, s) => acc + s.gt, 0) / passCount) : 0;
  const highestMarks = passCount > 0 ? passStudents[0].gt : 0;
  const highestStudent = passCount > 0 ? passStudents[0] : null;

  // Division Count
  const divCount = {
    '1st': processedStudents.filter(s => s.division === '1st').length,
    '2nd': processedStudents.filter(s => s.division === '2nd').length,
    '3rd': processedStudents.filter(s => s.division === '3rd').length,
    'Fail': failCount
  };

  // Range Distribution (Pass only)
  const ranges = {
    '90-100%': passStudents.filter(s => s.per >= 90).length,
    '80-89%': passStudents.filter(s => s.per >= 80 && s.per < 90).length,
    '70-79%': passStudents.filter(s => s.per >= 70 && s.per < 80).length,
    '60-69%': passStudents.filter(s => s.per >= 60 && s.per < 70).length,
    'Below 60%': passStudents.filter(s => s.per < 60).length,
  };

  // Subject Averages
  const subjAvg: any = {};
  nonGradingSubjects.forEach((subj: string) => {
    const vals = passStudents.map(s => s.subjectMarks[subj]);
    subjAvg[subj] = vals.length > 0 ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : 0;
  });

  // Fail Subjects
  const subjFail: any = {};
  nonGradingSubjects.forEach((subj: string) => subjFail[subj] = 0);
  processedStudents.forEach(s => {
    s.failedSubjects.forEach((fs: string) => {
      if (subjFail[fs] !== undefined) subjFail[fs]++;
    });
  });

  // UI Components
  const StatCard = ({ label, value, sub, color, icon }: any) => (
    <div className={`bg-white rounded-xl p-5 shadow-sm border border-slate-200 border-t-4 ${color} relative overflow-hidden transition-transform hover:-translate-y-1`}>
      <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">{label}</div>
      <div className="text-3xl font-black text-slate-800 font-serif">{value}</div>
      <div className="text-xs text-slate-500 mt-2">{sub}</div>
      <div className="absolute right-4 top-1/2 -translate-y-1/2 opacity-10">{icon}</div>
    </div>
  );

  const DonutChart = () => {
    const data = [
      { label: '1st Div', val: divCount['1st'], col: '#27ae60' },
      { label: '2nd Div', val: divCount['2nd'], col: '#2980b9' },
      { label: '3rd Div', val: divCount['3rd'], col: '#f39c12' },
      { label: 'Fail', val: divCount['Fail'], col: '#e85d75' },
    ];
    const total = data.reduce((a, b) => a + b.val, 0) || 1;
    let offset = 0;
    
    return (
      <div className="flex items-center gap-6">
        <svg width="140" height="140" viewBox="0 0 140 140" className="-rotate-90">
          <circle cx="70" cy="70" r="60" fill="none" stroke="#f1f5f9" strokeWidth="20" />
          {data.map((d, i) => {
            const dash = (d.val / total) * 377; // 2 * PI * 60 = 377
            const gap = 377 - dash;
            const currentOffset = offset;
            offset += (d.val / total);
            return d.val > 0 ? (
              <circle key={i} cx="70" cy="70" r="60" fill="none" stroke={d.col} strokeWidth="20"
                strokeDasharray={`${dash} ${gap}`} strokeDashoffset={-(currentOffset * 377)} />
            ) : null;
          })}
        </svg>
        <div className="flex flex-col gap-2">
          {data.map((d, i) => (
            <div key={i} className="flex items-center gap-2 text-sm">
              <div className="w-3 h-3 rounded" style={{ backgroundColor: d.col }}></div>
              <span className="text-slate-600 font-medium">{d.label}</span>
              <span className="ml-auto font-bold text-slate-800">{d.val}</span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const BarChartVertical = ({ data, max }: { data: {label:string, val:number, col:string}[], max: number }) => (
    <div className="flex items-end gap-2 h-48 pb-6 border-b border-slate-200 relative">
      {data.map((d, i) => (
        <div key={i} className="flex-1 flex flex-col items-center gap-2 relative group">
          <div className="w-full rounded-t-md transition-all relative" style={{ height: `${Math.max(2, (d.val / max) * 100)}%`, backgroundColor: d.col }}>
            <div className="opacity-0 group-hover:opacity-100 absolute -top-8 left-1/2 -translate-x-1/2 bg-slate-800 text-white text-xs px-2 py-1 rounded transition-opacity whitespace-nowrap">
              {d.val}
            </div>
          </div>
          <div className="text-[10px] text-slate-500 font-bold text-center absolute -bottom-6 truncate w-full">{d.label}</div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="p-4 lg:p-8 bg-slate-50 min-h-screen">
      {/* Top Controls */}
      <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 mb-6 flex flex-wrap gap-4 justify-between items-center">
        <div className="flex flex-wrap gap-3 items-center">
          <select value={exam} onChange={e=>setExam(e.target.value)} className="border p-2 rounded-lg font-bold bg-slate-50 text-slate-700 outline-none focus:border-indigo-500">{EXAM_TYPES.map(e=><option key={e}>{e}</option>)}</select>
          <select value={cls} onChange={e=>setCls(e.target.value)} className="border p-2 rounded-lg bg-slate-50 outline-none focus:border-indigo-500">{Object.keys(CLASS_SUBJECTS).map(c=><option key={c}>{c}</option>)}</select>
          <select value={sec} onChange={e=>setSec(e.target.value)} className="border p-2 rounded-lg bg-slate-50 outline-none focus:border-indigo-500">{["A","B","C","D","E"].map(s=><option key={s}>{s}</option>)}</select>
          <select value={session} onChange={e=>setSession(e.target.value)} className="border p-2 rounded-lg font-bold text-indigo-700 bg-indigo-50 outline-none focus:border-indigo-500">{SESSION_OPTIONS.map(s=><option key={s} value={s}>{s}</option>)}</select>
        </div>
        <div className="flex gap-2 bg-slate-100 p-1 rounded-lg overflow-x-auto">
          <button onClick={()=>setActiveTab('overview')} className={`whitespace-nowrap px-4 py-2 rounded-md text-sm font-bold transition-colors ${activeTab === 'overview' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>Overview</button>
          <button onClick={()=>setActiveTab('subjects')} className={`whitespace-nowrap px-4 py-2 rounded-md text-sm font-bold transition-colors ${activeTab === 'subjects' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>Subjects</button>
          <button onClick={()=>setActiveTab('toppers')} className={`whitespace-nowrap px-4 py-2 rounded-md text-sm font-bold transition-colors ${activeTab === 'toppers' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>Toppers</button>
          <button onClick={()=>setActiveTab('fail')} className={`whitespace-nowrap px-4 py-2 rounded-md text-sm font-bold transition-colors ${activeTab === 'fail' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>Fail Analysis</button>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center p-20"><div className="animate-spin w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full"></div></div>
      ) : (
        <div className="space-y-6">
          
          {/* OVERVIEW TAB */}
          {activeTab === 'overview' && (
            <>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                <StatCard label="Total Students" value={totalCount} sub="Enrolled" color="border-t-indigo-900" icon={<Users size={48}/>} />
                <StatCard label="Pass %" value={`${passPct}%`} sub={`${passCount} passed`} color="border-t-emerald-500" icon={<Award size={48}/>} />
                <StatCard label="Avg Marks" value={avgMarks} sub={`Out of ${grandMax}`} color="border-t-teal-500" icon={<BarChart size={48}/>} />
                <StatCard label="Highest Marks" value={highestMarks} sub={highestStudent?.name || '-'} color="border-t-yellow-500" icon={<Award size={48}/>} />
                <StatCard label="Total Fails" value={failCount} sub="Needs improvement" color="border-t-rose-500" icon={<AlertTriangle size={48}/>} />
                <StatCard label="Grand Max" value={grandMax} sub="Total Possible" color="border-t-blue-500" icon={<Lightbulb size={48}/>} />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                  <h3 className="text-slate-800 font-bold mb-6 flex items-center gap-2"><PieChart size={18} className="text-indigo-600"/> Division Distribution</h3>
                  <DonutChart />
                </div>
                
                <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                  <h3 className="text-slate-800 font-bold mb-6 flex items-center gap-2"><BarChart size={18} className="text-indigo-600"/> Percentage Range Distribution</h3>
                  <BarChartVertical 
                    data={Object.entries(ranges).map(([k, v], i) => ({ label: k, val: v, col: ['#27ae60','#2980b9','#0fb8ad','#f39c12','#e85d75'][i] }))} 
                    max={Math.max(...Object.values(ranges), 1)} 
                  />
                </div>
              </div>
            </>
          )}

          {/* SUBJECTS TAB */}
          {activeTab === 'subjects' && (
            <div className="grid grid-cols-1 gap-6">
              <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                <h3 className="text-slate-800 font-bold mb-6">Subject Average Marks (Pass Students)</h3>
                <div className="space-y-4">
                  {nonGradingSubjects.map((subj: string, i: number) => {
                    const max = getExamLimits(exam, subj, cls).total;
                    const avg = subjAvg[subj] || 0;
                    const pct = max > 0 ? (avg / max) * 100 : 0;
                    const color = ['#e8b84b','#2980b9','#27ae60','#8e44ad','#e85d75','#0fb8ad', '#34495e'][i % 7];
                    return (
                      <div key={subj} className="flex items-center gap-4">
                        <div className="w-32 text-sm font-bold text-slate-600 truncate">{subj}</div>
                        <div className="flex-1 h-3 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: color }}></div>
                        </div>
                        <div className="w-16 text-right font-bold text-slate-800">{avg} <span className="text-[10px] text-slate-400 font-normal">/ {max}</span></div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TOPPERS TAB */}
          {activeTab === 'toppers' && (
            <div>
              <h2 className="text-xl font-bold text-slate-800 mb-4 flex items-center gap-2">🏆 Top 10 Students</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {passStudents.slice(0, 10).map((s, i) => (
                  <div key={s.id} className="bg-white p-5 rounded-xl shadow-sm border border-slate-200 flex items-center gap-4 hover:shadow-md transition-shadow">
                    <div className={`w-12 h-12 rounded-full flex items-center justify-center font-black text-xl ${i===0?'bg-yellow-400 text-yellow-900':i===1?'bg-slate-300 text-slate-800':i===2?'bg-orange-300 text-orange-900':'bg-slate-100 text-slate-500'}`}>
                      {i + 1}
                    </div>
                    <div className="flex-1">
                      <h4 className="font-bold text-slate-800 leading-tight">{s.name}</h4>
                      <p className="text-xs text-slate-500">Roll: {s.rollNo}</p>
                    </div>
                    <div className="text-right">
                      <div className="text-xl font-black text-indigo-900">{s.gt}</div>
                      <div className="text-xs font-bold text-emerald-600">{s.per}%</div>
                    </div>
                  </div>
                ))}
                {passStudents.length === 0 && <p className="text-slate-500 col-span-3">No passing students available.</p>}
              </div>
            </div>
          )}

          {/* FAIL ANALYSIS TAB */}
          {activeTab === 'fail' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                <h3 className="text-slate-800 font-bold mb-6 flex items-center gap-2"><AlertTriangle className="text-rose-500" size={18}/> Subject-wise Failures</h3>
                <div className="space-y-4">
                  {nonGradingSubjects.map((subj: string) => {
                    const count = subjFail[subj] || 0;
                    const maxCount = Math.max(...Object.values(subjFail) as number[], 1);
                    const pct = (count / maxCount) * 100;
                    return (
                      <div key={subj} className="flex items-center gap-4">
                        <div className="w-32 text-sm font-bold text-slate-600 truncate">{subj}</div>
                        <div className="flex-1 h-3 bg-slate-100 rounded-full overflow-hidden">
                          <div className="h-full rounded-full transition-all bg-rose-500" style={{ width: `${pct}%` }}></div>
                        </div>
                        <div className="w-8 text-right font-bold text-rose-600">{count}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
              
              <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
                <h3 className="text-slate-800 font-bold mb-6">Failed Students Detailed List</h3>
                <div className="overflow-auto max-h-96 pr-2">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-slate-500 sticky top-0">
                      <tr>
                        <th className="py-2 px-3">Roll</th>
                        <th className="py-2 px-3">Name</th>
                        <th className="py-2 px-3">Failed Subjects</th>
                      </tr>
                    </thead>
                    <tbody>
                      {processedStudents.filter(s => !s.isPass).map(s => (
                        <tr key={s.id} className="border-b border-slate-100 hover:bg-rose-50/50">
                          <td className="py-3 px-3 font-medium text-slate-600">{s.rollNo}</td>
                          <td className="py-3 px-3 font-bold text-slate-800">{s.name}</td>
                          <td className="py-3 px-3">
                            <div className="flex flex-wrap gap-1">
                              {s.failedSubjects.map((fs: string) => (
                                <span key={fs} className="px-2 py-0.5 bg-rose-100 text-rose-700 rounded text-xs font-bold">{SUBJECT_ABBREVIATIONS[fs] || fs}</span>
                              ))}
                            </div>
                          </td>
                        </tr>
                      ))}
                      {failCount === 0 && <tr><td colSpan={3} className="py-4 text-center text-emerald-600 font-bold">No failed students! 🎉</td></tr>}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

        </div>
      )}
    </div>
  );
};

export default ResultAnalytics;
