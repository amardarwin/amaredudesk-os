import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import Login from './components/Login';
import StudentManager from './components/StudentManager';
import AttendanceManager from './components/AttendanceManager';
import MarksEntry from './components/MarksEntry';
import TeacherDiary from './components/TeacherDiary';
import UserManagement from './components/UserManagement';
import { 
  Users, Calendar, Award, BookOpen, GraduationCap, 
  LayoutDashboard, LogOut, School, ShieldCheck, Loader2, UserCog,
  Menu, X, Sun, Moon, Clock, CheckCircle, Send, BarChart, FlaskConical, Download, Upload
} from 'lucide-react';
import ResultAnalytics from './components/ResultAnalytics';
import TimetableWorkspace from './timetable/TimetableWorkspace';
import ScienceLabWorkspace from './sciencelab/ScienceLabWorkspace';

// --- MAIN DASHBOARD COMPONENT ---
const Dashboard: React.FC = () => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [activeDashboard, setActiveDashboard] = useState<'home' | 'students' | 'attendance' | 'marks' | 'diary' | 'users' | 'analytics' | 'timetable' | 'sciencelab'>('home');
  const [stats, setStats] = useState({ total: 0, attendance: 0, pass: 0 });
  const [diaryStats, setDiaryStats] = useState({ total: 0, submitted: 0, approved: 0, pendingList: [] as any[] });
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [toast, setToast] = useState('');
  const [backupBusy, setBackupBusy] = useState(false);
  const fullBackupInputRef = React.useRef<HTMLInputElement>(null);
  const [schoolSettings, setSchoolSettings] = useState({
    name: 'Govt. High School (AmaЯEduDesk)',
    address: 'Punjab, India',
    session: '2026-27',
  });

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const handleFullExport = async () => {
    if (!user) return;
    setBackupBusy(true);
    try {
      const { exportFullSchoolBackup } = await import('./utils/fullSchoolBackup');
      const schoolId = user.schoolId || 'SCHOOL001';
      const data = await exportFullSchoolBackup(schoolId, user.uid);
      showToast(`Backup downloaded! (${Object.keys(data.students).length} class lists, ${Object.keys(data.marks).length} marks, ${data.diaries.length} diaries)`);
    } catch (e) {
      console.error(e);
      showToast('Failed to export full backup.');
    } finally {
      setBackupBusy(false);
    }
  };

  const handleFullImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setBackupBusy(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const { importFullSchoolBackup } = await import('./utils/fullSchoolBackup');
      const schoolId = user.schoolId || 'SCHOOL001';
      const res = await importFullSchoolBackup(schoolId, parsed, user.uid, user.name);
      showToast(`Restored! ${res.studentsDocs} student lists, ${res.marksDocs} marks, ${res.attendanceDocs} attendance, ${res.diariesCount} diaries.`);
      setTimeout(() => window.location.reload(), 1200);
    } catch (err) {
      console.error(err);
      showToast('Invalid backup JSON file or restore error.');
    } finally {
      setBackupBusy(false);
      e.target.value = '';
    }
  };

  useEffect(() => {
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  const navigate = (view: typeof activeDashboard) => {
    setActiveDashboard(view);
    setSidebarOpen(false);
  };

  useEffect(() => {
    const loadStats = async () => {
      if (!user) return;
      const { studentsService, diaryService } = await import('./services/firestoreService');
      const schoolId = user.schoolId || 'SCHOOL001';
      const classes = ['6th','7th','8th','9th','10th'];
      const sections = ['A','B','C','D','E'];
      let totalStudents = 0;
      for (const c of classes) {
        for (const s of sections) {
          const students = await studentsService.getStudents(schoolId, c, s);
          totalStudents += students.length;
        }
      }
      setStats({ total: totalStudents, attendance: 0, pass: 0 });

      // Load diary stats (HEAD sees all, others see own)
      try {
        const diaries = user.role === 'HEAD'
          ? await diaryService.getAllDiaries(schoolId)
          : await diaryService.getTeacherDiaries(schoolId, user.uid);
        const submitted = diaries.filter((d: any) => d.status === 'SUBMITTED');
        const approved = diaries.filter((d: any) => d.status === 'APPROVED');
        setDiaryStats({
          total: diaries.length,
          submitted: submitted.length,
          approved: approved.length,
          pendingList: submitted.slice(0, 5),
        });
      } catch (e) {
        console.warn('Failed to load diary stats:', e);
      }
    };
    loadStats();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid, user?.role, activeDashboard]);

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-900 font-sans transition-colors duration-300">
      
      {/* 🌑 MOBILE OVERLAY */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 xl:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* 📱 SIDEBAR */}
      <div className={`no-print fixed xl:sticky top-0 h-screen w-64 shrink-0 bg-indigo-950 text-white flex flex-col shadow-2xl z-50 transition-transform duration-300 ease-in-out ${sidebarOpen ? 'translate-x-0' : '-translate-x-full xl:translate-x-0'}`}>
        <div className="p-6 border-b border-indigo-900 bg-indigo-900/30">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-yellow-400 rounded-lg shadow-lg"><GraduationCap size={24} className="text-indigo-950" /></div>
            <div className="flex-1 min-w-0">
              <h1 className="text-sm font-bold text-white leading-tight truncate">{user?.name}</h1>
              <p className="text-[10px] text-indigo-300 uppercase tracking-widest mt-1">{user?.role} Portal</p>
            </div>
            <button onClick={() => setSidebarOpen(false)} className="xl:hidden p-1 rounded-lg hover:bg-indigo-800 transition">
              <X size={20} />
            </button>
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-2 mt-2 overflow-y-auto">
          <button onClick={() => navigate('home')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition-all ${activeDashboard === 'home' ? 'bg-indigo-600 shadow-lg' : 'hover:bg-indigo-900/50 text-indigo-200 hover:text-white'}`}>
            <LayoutDashboard size={20}/> Overview
          </button>

          <button onClick={() => navigate('students')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition-all ${activeDashboard === 'students' ? 'bg-indigo-600 shadow-lg' : 'hover:bg-indigo-900/50 text-indigo-200 hover:text-white'}`}>
            <Users size={20}/> Student Manager
          </button>

          <button onClick={() => navigate('attendance')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition-all ${activeDashboard === 'attendance' ? 'bg-indigo-600 shadow-lg' : 'hover:bg-indigo-900/50 text-indigo-200 hover:text-white'}`}>
            <Calendar size={20}/> Attendance
          </button>

          <button onClick={() => navigate('marks')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition-all ${activeDashboard === 'marks' ? 'bg-indigo-600 shadow-lg' : 'hover:bg-indigo-900/50 text-indigo-200 hover:text-white'}`}>
            <Award size={20}/> Marks & Results
          </button>

          <button onClick={() => navigate('analytics')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition-all ${activeDashboard === 'analytics' ? 'bg-indigo-600 shadow-lg' : 'hover:bg-indigo-900/50 text-indigo-200 hover:text-white'}`}>
            <BarChart size={20}/> Result Analytics
          </button>

          <button onClick={() => navigate('diary')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition-all ${activeDashboard === 'diary' ? 'bg-indigo-600 shadow-lg' : 'hover:bg-indigo-900/50 text-indigo-200 hover:text-white'}`}>
            <BookOpen size={20}/> Teacher Diary
          </button>

          <button onClick={() => navigate('timetable')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition-all ${activeDashboard === 'timetable' ? 'bg-indigo-600 shadow-lg' : 'hover:bg-indigo-900/50 text-indigo-200 hover:text-white'}`}>
            <Clock size={20}/> Timetable &amp; Adjust
          </button>

          <button onClick={() => navigate('sciencelab')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition-all ${activeDashboard === 'sciencelab' ? 'bg-indigo-600 shadow-lg' : 'hover:bg-indigo-900/50 text-indigo-200 hover:text-white'}`}>
            <FlaskConical size={20}/> Science Lab
          </button>

          {user?.role === 'HEAD' && (
            <button onClick={() => navigate('users')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition-all ${activeDashboard === 'users' ? 'bg-indigo-600 shadow-lg' : 'hover:bg-indigo-900/50 text-indigo-200 hover:text-white'}`}>
              <UserCog size={20}/> User Management
            </button>
          )}
        </nav>

        <div className="p-4 border-t border-indigo-900">
            <button onClick={logout} className="w-full flex items-center justify-center gap-2 bg-red-600/90 hover:bg-red-600 text-white py-2.5 rounded-xl text-sm font-bold transition shadow-lg">
              <LogOut size={16} /> Secure Logout
            </button>
        </div>
      </div>

      {/* 🖥️ MAIN CONTENT AREA */}
      <div className="flex-1 overflow-auto min-w-0">
        <header className="no-print bg-white dark:bg-slate-800 h-14 xl:h-16 border-b dark:border-slate-700 flex items-center justify-between px-4 xl:px-8 sticky top-0 z-20 shadow-sm transition-colors duration-300">
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} className="xl:hidden p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition text-slate-700 dark:text-slate-200">
              <Menu size={22} />
            </button>
            <h2 className="text-lg xl:text-xl font-bold text-slate-800 dark:text-slate-100 capitalize flex items-center gap-2">
              {activeDashboard === 'home' ? 'School Overview' : activeDashboard === 'timetable' ? 'Timetable & Adjustment System' : activeDashboard === 'sciencelab' ? 'Science Lab Record System' : activeDashboard.replace('_', ' ')}
            </h2>
          </div>
          <div className="flex items-center gap-2">
             <button onClick={toggleTheme} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition text-slate-600 dark:text-yellow-400" title="Toggle theme">
               {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
             </button>
             <div className={`px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1 ${isOnline ? 'bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-400' : 'bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300'}`}>
               <div className={`w-2 h-2 rounded-full ${isOnline ? 'bg-green-600 dark:bg-green-400 animate-pulse' : 'bg-amber-500'}`}></div> {isOnline ? 'Online' : 'Offline Mode'}
             </div>
          </div>
        </header>

        <main className="p-4 lg:p-8">
          {activeDashboard === 'home' && (
             <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-in fade-in zoom-in duration-300">
                <div className="bg-gradient-to-br from-blue-500 to-blue-600 p-6 rounded-2xl shadow-lg text-white">
                   <div className="flex justify-between items-start">
                      <div>
                         <p className="text-blue-100 text-sm font-medium">Total Students</p>
                         <h3 className="text-3xl font-black mt-1">{stats.total}</h3>
                      </div>
                      <div className="p-2 bg-white/20 rounded-lg"><Users size={24}/></div>
                   </div>
                </div>
                <div className="bg-gradient-to-br from-emerald-500 to-emerald-600 p-6 rounded-2xl shadow-lg text-white">
                   <div className="flex justify-between items-start">
                      <div>
                         <p className="text-emerald-100 text-sm font-medium">Avg. Attendance</p>
                         <h3 className="text-3xl font-black mt-1">{stats.attendance}%</h3>
                      </div>
                      <div className="p-2 bg-white/20 rounded-lg"><Calendar size={24}/></div>
                   </div>
                </div>
                <div className="bg-gradient-to-br from-purple-500 to-purple-600 p-6 rounded-2xl shadow-lg text-white">
                   <div className="flex justify-between items-start">
                      <div>
                         <p className="text-purple-100 text-sm font-medium">Result Pass Rate</p>
                         <h3 className="text-3xl font-black mt-1">{stats.pass}%</h3>
                      </div>
                      <div className="p-2 bg-white/20 rounded-lg"><Award size={24}/></div>
                   </div>
                </div>

                {/* Diary Stats Row */}
                <div className="bg-gradient-to-br from-amber-500 to-amber-600 p-6 rounded-2xl shadow-lg text-white">
                   <div className="flex justify-between items-start">
                      <div>
                         <p className="text-amber-100 text-sm font-medium">Total Diaries</p>
                         <h3 className="text-3xl font-black mt-1">{diaryStats.total}</h3>
                      </div>
                      <div className="p-2 bg-white/20 rounded-lg"><BookOpen size={24}/></div>
                   </div>
                </div>
                <div className="bg-gradient-to-br from-orange-500 to-orange-600 p-6 rounded-2xl shadow-lg text-white">
                   <div className="flex justify-between items-start">
                      <div>
                         <p className="text-orange-100 text-sm font-medium">Pending Review</p>
                         <h3 className="text-3xl font-black mt-1">{diaryStats.submitted}</h3>
                      </div>
                      <div className="p-2 bg-white/20 rounded-lg"><Clock size={24}/></div>
                   </div>
                </div>
                <div className="bg-gradient-to-br from-teal-500 to-teal-600 p-6 rounded-2xl shadow-lg text-white">
                   <div className="flex justify-between items-start">
                      <div>
                         <p className="text-teal-100 text-sm font-medium">Approved</p>
                         <h3 className="text-3xl font-black mt-1">{diaryStats.approved}</h3>
                      </div>
                      <div className="p-2 bg-white/20 rounded-lg"><CheckCircle size={24}/></div>
                   </div>
                </div>

                {/* Pending Diary Submissions (HEAD only) */}
                {user?.role === 'HEAD' && diaryStats.pendingList.length > 0 && (
                  <div className="col-span-1 md:col-span-3 bg-white dark:bg-slate-800 p-6 rounded-2xl border border-amber-200 dark:border-amber-800 shadow-sm">
                    <h3 className="text-lg font-bold text-slate-800 dark:text-white mb-3 flex items-center gap-2"><Send size={18} className="text-amber-600"/> Diaries Pending Approval</h3>
                    <div className="space-y-2">
                      {diaryStats.pendingList.map((d: any, i: number) => (
                        <div key={i} className="flex items-center justify-between p-3 bg-amber-50 dark:bg-amber-900/20 rounded-lg border border-amber-100 dark:border-amber-800">
                          <div>
                            <span className="font-bold text-slate-800 dark:text-white text-sm">{d.teacherName || 'Teacher'}</span>
                            <span className="text-xs text-slate-500 dark:text-slate-400 ml-2">{d.date?.split('-').reverse().join('/')}</span>
                            <span className="text-xs text-slate-400 ml-2">{d.dayType}</span>
                          </div>
                          <button onClick={() => navigate('diary')} className="text-xs bg-indigo-600 text-white px-3 py-1 rounded-full font-bold hover:bg-indigo-700">Review →</button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="col-span-1 md:col-span-3 bg-white dark:bg-slate-800 p-8 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm mt-4 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors duration-300">
                    <div>
                        <h2 className="text-2xl font-bold text-slate-800 dark:text-white">Welcome back, {user?.name}! 👋</h2>
                        <p className="text-slate-500 dark:text-slate-400 mt-1">You are logged in as <span className="font-bold text-indigo-600 dark:text-indigo-400">{user?.role}</span>. Manage your tasks efficiently.</p>
                    </div>
                    {user?.role === 'HEAD' && (
                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          onClick={handleFullExport}
                          disabled={backupBusy}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold shadow-md transition"
                        >
                          <Download size={16} /> {backupBusy ? 'Working...' : 'Export All Data (JSON)'}
                        </button>
                        <button
                          onClick={() => fullBackupInputRef.current?.click()}
                          disabled={backupBusy}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold shadow-md transition"
                        >
                          <Upload size={16} /> Import All Data (JSON)
                        </button>
                        <input
                          ref={fullBackupInputRef}
                          type="file"
                          accept=".json"
                          onChange={handleFullImport}
                          className="hidden"
                        />
                      </div>
                    )}
                </div>
             </div>
          )}

          {activeDashboard === 'students' && <StudentManager />}
          {activeDashboard === 'attendance' && <AttendanceManager />}
          {activeDashboard === 'marks' && <MarksEntry />}
          {activeDashboard === 'analytics' && <ResultAnalytics />}
          {activeDashboard === 'diary' && <TeacherDiary />}
          {activeDashboard === 'users' && <UserManagement />}
          {activeDashboard === 'timetable' && user && (
            <TimetableWorkspace
              currentUser={user}
              schoolSettings={schoolSettings}
              setSchoolSettings={setSchoolSettings}
              onToast={showToast}
            />
          )}
          {activeDashboard === 'sciencelab' && user && (
            <ScienceLabWorkspace
              currentUser={user}
              onToast={showToast}
            />
          )}
          {toast && (
            <div className="no-print fixed bottom-5 right-5 z-50 bg-indigo-950 text-white px-4 py-2.5 rounded-xl shadow-xl text-xs font-bold border border-indigo-700">
              {toast}
            </div>
          )}
        </main>
      </div>
    </div>
  );
};

const AppContent: React.FC = () => {
  const { user, loading } = useAuth();

  // Firebase auth loading — show splash screen
  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-900">
        <div className="p-4 bg-indigo-600 rounded-2xl shadow-2xl mb-6" style={{ boxShadow: '0 8px 32px rgba(99,102,241,0.4)' }}>
          <School size={48} className="text-white" />
        </div>
        <div className="flex items-center gap-3">
          <Loader2 size={20} className="text-indigo-400 animate-spin" />
          <p className="text-indigo-300 font-medium text-sm">Initializing Secure Session...</p>
        </div>
        <div className="flex items-center gap-1.5 mt-4">
          <ShieldCheck size={12} className="text-emerald-500" />
          <p className="text-slate-500 text-xs">Protected by Firebase Authentication</p>
        </div>
      </div>
    );
  }

  return user ? <Dashboard /> : <Login />;
};

const App: React.FC = () => {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </ThemeProvider>
  );
};

export default App;