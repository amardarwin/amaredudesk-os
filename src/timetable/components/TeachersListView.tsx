import React, { useState, useMemo } from 'react';
import { Teacher, Subject, TeacherAssignment, MasterTimetable, Substitution, Day } from '../types';
import { Search, UserPlus, ShieldCheck, BookOpen, Clock, Users, X, CheckCircle2, Trash2, Printer, Plus, Edit3, Lock, Unlock, KeyRound, Loader2, UserMinus, AlertTriangle } from 'lucide-react';
import { adminResetStaffPin, deactivateStaff } from '../services/api';
import { DAYS, PERIODS } from '../constants';
import { triggerPrint } from '../utils/printHelper';

interface TeachersListViewProps {
  teachers: Teacher[];
  onAddTeacher?: (teacher: Teacher) => void;
  onUpdateTeacher?: (teacher: Teacher) => void;
  onDeleteTeacher?: (teacherId: string) => void;
  timetable?: MasterTimetable | null;
  substitutions?: Substitution[];
  isInchargeMode?: boolean;
}

const TeachersListView: React.FC<TeachersListViewProps> = ({ teachers, onAddTeacher, onUpdateTeacher, onDeleteTeacher, timetable, substitutions = [], isInchargeMode = false }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingTeacherId, setEditingTeacherId] = useState<string | null>(null);

  const [showResetModal, setShowResetModal] = useState(false);
  const [resetTargetName, setResetTargetName] = useState('');
  const [resetLoginId, setResetLoginId] = useState('');
  const [resetPin, setResetPin] = useState('');
  const [isResetting, setIsResetting] = useState(false);
  const [resetError, setResetError] = useState('');

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Teacher | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');

  const [newTeacher, setNewTeacher] = useState({
    name: '', designation: 'Master', subjects: [] as Subject[], assignments: [] as TeacherAssignment[], weeklyLimit: 23, classInchargeOf: ''
  });

  const [currentAsn, setCurrentAsn] = useState({ classId: '6th', subject: '' as Subject, periods: 6 });

  const availableSubjects = ['Math', 'Science', 'English', 'SST', 'Punjabi', 'Hindi', 'Computer', 'Phy Edu', 'Agri', 'W.L.', 'Art', 'Physics'] as Subject[];
  const availableClasses = ['6th', '7th', '8th', '9th', '10th', 'Level 1', 'Level 2', 'Level 3'];
  const LEVEL_SUBJECTS: Subject[] = ['English', 'Punjabi', 'Math'];
  const isLevelClass = (classId: string) => classId.startsWith('Level');

  const handleEditClick = (teacher: Teacher) => {
    if (!isInchargeMode) return;
    setEditingTeacherId(teacher.id);
    setNewTeacher({
      name: teacher.name, designation: teacher.designation, subjects: teacher.subjects,
      assignments: teacher.assignments, weeklyLimit: teacher.weeklyLimit, classInchargeOf: teacher.classInchargeOf || ''
    });
    setShowAddModal(true);
  };

  const handleResetPinClick = (teacher: Teacher) => {
    if (!isInchargeMode) return;
    setResetTargetName(teacher.name); setResetLoginId(''); setResetPin(''); setResetError(''); setShowResetModal(true);
  };

  const handleDeleteClick = (teacher: Teacher) => {
    if (!isInchargeMode) return;
    setDeleteTarget(teacher);
    setDeleteConfirmText('');
    setShowDeleteModal(true);
  };

  // Calculate impact of deleting a teacher
  const getDeleteImpact = (teacherId: string) => {
    let timetableSlots = 0;
    if (timetable) {
      DAYS.forEach(d => PERIODS.forEach(p => {
        if (timetable[d]?.[p]?.[teacherId]) timetableSlots++;
      }));
    }
    const subCount = substitutions.filter(s =>
      s.absentTeacherId === teacherId || s.substituteTeacherId === teacherId
    ).length;
    const teacher = teachers.find(t => t.id === teacherId);
    const isClassIncharge = teacher?.classInchargeOf || null;
    return { timetableSlots, subCount, isClassIncharge };
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const teacherName = deleteTarget.name;
    onDeleteTeacher?.(deleteTarget.id);
    setShowDeleteModal(false);
    setDeleteTarget(null);
    setDeleteConfirmText('');
    // Also deactivate their login account in background
    const result = await deactivateStaff(teacherName);
    if (result.deactivated) {
      console.log(`✅ Login deactivated for: ${teacherName}`);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetLoginId.trim()) { setResetError("Please enter the teacher's registered ID/Mobile."); return; }
    if (resetPin.length !== 4) { setResetError("PIN must be exactly 4 digits."); return; }
    setIsResetting(true); setResetError('');
    try {
      await adminResetStaffPin(resetLoginId.trim(), resetPin);
      alert(`PIN for ${resetTargetName} has been successfully reset!`);
      setShowResetModal(false);
    } catch (err: any) { setResetError(err.message || "Failed to reset PIN. Ensure the Mobile/ID is correct."); }
    finally { setIsResetting(false); }
  };

  const handlePinChange = (val: string, setter: (v: string) => void) => {
    const numbersOnly = val.replace(/[^0-9]/g, '');
    if (numbersOnly.length <= 4) setter(numbersOnly);
  };

  const filteredTeachers = (teachers || []).filter(t =>
    (t.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (t.subjects || []).some(s => (s || '').toLowerCase().includes(searchQuery.toLowerCase())) ||
    (t.designation || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  const chunks = [];
  for (let i = 0; i < filteredTeachers.length; i += 6) {
    chunks.push(filteredTeachers.slice(i, i + 6));
  }

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isInchargeMode) return;
    if (!newTeacher.name) { alert("Please enter a faculty name."); return; }
    if (newTeacher.subjects.length === 0) { alert("Please select at least one subject."); return; }

    const teacherObj: Teacher = {
      id: editingTeacherId || `T${Date.now().toString().slice(-3)}`,
      name: newTeacher.name, designation: newTeacher.designation, subjects: newTeacher.subjects,
      weeklyLimit: newTeacher.weeklyLimit, assignments: newTeacher.assignments,
      classInchargeOf: newTeacher.classInchargeOf === 'None' || !newTeacher.classInchargeOf ? undefined : newTeacher.classInchargeOf
    };

    if (editingTeacherId) onUpdateTeacher?.(teacherObj); else onAddTeacher?.(teacherObj);
    setNewTeacher({ name: '', designation: 'Master', subjects: [], assignments: [], weeklyLimit: 23, classInchargeOf: '' });
    setEditingTeacherId(null); setShowAddModal(false);
  };

  const addAssignmentToTeacher = () => {
    if (!currentAsn.subject) { alert("Please select a subject."); return; }
    setNewTeacher(prev => ({ ...prev, assignments: [...prev.assignments, { classId: currentAsn.classId, subject: currentAsn.subject, periodsPerWeek: currentAsn.periods }] }));
  };

  const removeAssignmentFromTeacher = (idx: number) => setNewTeacher(prev => ({ ...prev, assignments: prev.assignments.filter((_, i) => i !== idx) }));

  const toggleSubject = (s: Subject) => {
    setNewTeacher(prev => {
      const isSelected = prev.subjects.includes(s);
      const nextSubjects = isSelected ? prev.subjects.filter(x => x !== s) : [...prev.subjects, s];
      if (!isSelected && nextSubjects.length === 1) setCurrentAsn(cur => ({ ...cur, subject: s }));
      return { ...prev, subjects: nextSubjects };
    });
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500 transition-colors">

      <style type="text/css" media="print">
        {`
          @page {  margin: 8mm; } 
          * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
        `}
      </style>

      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div>
          <h1 className="text-3xl font-black text-gray-900 dark:text-white tracking-tight print:text-black">Faculty Database</h1>
          <p className="text-gray-500 dark:text-gray-400 font-medium print:text-gray-600">Manage staff, define subject expertise, and set class-wise period loads.</p>
        </div>
        <div className="flex gap-4 w-full md:w-auto no-print">
          <button onClick={() => triggerPrint({ tab: 'teachers', title: 'Faculty Directory & Duty Cards' })} className="flex items-center gap-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 px-6 py-3 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-700 transition-all font-black shadow-sm">
            <Printer size={18} /> Print List
          </button>
          <div className="relative flex-1 md:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500" size={18} />
            <input type="text" placeholder="Search faculty..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="w-full pl-10 pr-4 py-3 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-white rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all shadow-sm font-bold placeholder:text-gray-400 dark:placeholder:text-gray-500" />
          </div>
          {isInchargeMode ? (
            <button onClick={() => { setEditingTeacherId(null); setNewTeacher({ name: '', designation: 'Master', subjects: [], assignments: [], weeklyLimit: 23, classInchargeOf: '' }); setShowAddModal(true); }}
              className="bg-indigo-600 text-white px-8 py-3 rounded-xl hover:bg-indigo-700 transition-all shadow-xl shadow-indigo-100 dark:shadow-none flex items-center gap-2 font-black whitespace-nowrap">
              <UserPlus size={18} /> Add Faculty
            </button>
          ) : (
            <div className="flex items-center gap-2 px-6 py-3 bg-gray-100 dark:bg-gray-800 text-gray-400 dark:text-gray-500 rounded-xl border border-dashed border-gray-300 dark:border-gray-700 font-bold text-xs"><Lock size={14} /> Locked</div>
          )}
        </div>
      </div>

      <div className="space-y-8 print:space-y-0 print:block">
        {chunks.map((chunk, chunkIdx) => (
          <div key={chunkIdx} className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 print:grid print:grid-cols-2 print:gap-3 print:mb-0 print:content-start ${chunkIdx === chunks.length - 1 ? '' : 'break-after-page'}`}>
            <div className="hidden print:block col-span-full text-center border-b-2 border-gray-200 pb-1 mb-1 mt-1">
              <h1 className="text-xl font-black uppercase tracking-tight text-indigo-900">Faculty Database — Page {chunkIdx + 1}</h1>
            </div>

            {chunk.map(t => (
              <div key={t.id} className="bg-white dark:bg-gray-800 p-6 rounded-[2rem] border border-gray-100 dark:border-gray-700 shadow-sm hover:shadow-xl transition-colors group relative print:border-gray-200 print:break-inside-avoid print:bg-white print:p-3 print:rounded-2xl print:shadow-sm">

                {isInchargeMode && (
                  <div className="flex justify-end gap-2 mb-4 no-print">
                    <button onClick={() => handleDeleteClick(t)} className="p-2.5 bg-orange-100 dark:bg-orange-900/40 text-orange-600 dark:text-orange-400 rounded-xl hover:bg-orange-200 hover:text-orange-700 transition-all shadow-sm border border-orange-200 dark:border-orange-800/50" title="Transfer / Remove Staff"><UserMinus size={18} /></button>
                    <button onClick={() => handleResetPinClick(t)} className="p-2.5 bg-red-100 dark:bg-red-900/40 text-red-600 dark:text-red-400 rounded-xl hover:bg-red-200 hover:text-red-700 transition-all shadow-sm border border-red-200 dark:border-red-800/50" title="Reset Teacher PIN"><KeyRound size={18} /></button>
                    <button onClick={() => handleEditClick(t)} className="p-2.5 bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 rounded-xl hover:bg-indigo-200 hover:text-indigo-700 transition-all shadow-sm border border-indigo-200 dark:border-indigo-800/50" title="Edit Teacher"><Edit3 size={18} /></button>
                  </div>
                )}

                <div className="flex items-center gap-4 mb-6 print:mb-2 print:gap-3">
                  <div className="w-14 h-14 bg-indigo-600 rounded-2xl flex items-center justify-center text-white font-black text-xl shadow-lg print:shadow-none print:w-10 print:h-10 print:text-base print:rounded-xl">
                    {t.name.split(' ').map(n => n[0]).join('').slice(0, 2)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-black text-lg text-gray-900 dark:text-white leading-tight print:text-gray-900 print:text-base truncate">{t.name}</h3>
                    <p className="text-indigo-600 dark:text-indigo-400 font-black text-[10px] uppercase tracking-[0.2em] print:text-indigo-600">{t.designation}</p>
                  </div>
                  <div className="ml-auto text-right shrink-0">
                    <div className="text-[9px] font-black text-gray-400 dark:text-gray-500 uppercase print:text-gray-400">Limit</div>
                    <div className="text-xl font-black text-gray-900 dark:text-white leading-none print:text-gray-900 print:text-lg">{t.weeklyLimit}</div>
                  </div>
                </div>

                <div className="space-y-5 print:space-y-2.5">
                  <div className="flex items-start gap-3 print:gap-2">
                    <BookOpen className="text-gray-400 dark:text-gray-500 mt-0.5 shrink-0 print:text-gray-400 print:w-3.5 print:h-3.5" size={14} />
                    <div>
                      <div className="text-[9px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-1.5 print:text-gray-400 print:mb-1">Expertise</div>
                      <div className="flex flex-wrap gap-1.5">
                        {t.subjects.map((s, i) => (
                          <span key={i} className="bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-400 px-2.5 py-1 rounded-lg text-[10px] font-black border border-indigo-100 dark:border-indigo-800/50 uppercase print:bg-indigo-50 print:text-indigo-700 print:border-indigo-100 print:px-2 print:py-0.5">{s}</span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-start gap-3 pt-4 border-t border-gray-50 dark:border-gray-700 print:border-gray-100 print:pt-2 print:gap-2">
                    <Clock className="text-gray-400 dark:text-gray-500 mt-0.5 shrink-0 print:text-gray-400 print:w-3.5 print:h-3.5" size={14} />
                    <div className="flex-1">
                      <div className="text-[9px] font-black text-gray-400 dark:text-gray-500 uppercase tracking-widest mb-2 print:text-gray-400 print:mb-1">Class Assignments</div>
                      <div className="grid grid-cols-1 gap-1.5 print:grid-cols-2">
                        {t.assignments.map((asn, i) => (
                          <div key={i} className="flex items-center justify-between bg-gray-50 dark:bg-gray-900 px-3 py-2 rounded-xl border border-gray-100 dark:border-gray-700 print:bg-gray-50 print:border-gray-100 print:px-2 print:py-1">
                            <span className="text-[11px] font-black text-gray-800 dark:text-gray-300 print:text-gray-800">{isLevelClass(asn.classId) ? `${asn.classId} — ${asn.subject}` : `${asn.classId}: ${asn.subject}`}</span>
                            <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 bg-white dark:bg-gray-800 px-1.5 py-0.5 rounded shadow-sm print:bg-white print:text-indigo-600">{asn.periodsPerWeek} P</span>
                          </div>
                        ))}
                        {t.assignments.length === 0 && <span className="text-[10px] text-gray-400 dark:text-gray-500 italic font-medium print:text-gray-400">No direct classes assigned</span>}
                      </div>
                    </div>
                  </div>

                  {t.classInchargeOf && (
                    <div className="p-3 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400 rounded-2xl text-[10px] font-black flex items-center gap-2 border border-emerald-100 dark:border-emerald-800/30 print:bg-emerald-50 print:text-emerald-700 print:border-emerald-100 print:rounded-xl print:p-2 print:mt-1">
                      <ShieldCheck size={14} className="print:w-3.5 print:h-3.5" /> In-charge: {t.classInchargeOf}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {filteredTeachers.length === 0 && chunkIdx === 0 && (
              <div className="col-span-full py-24 text-center bg-gray-50 dark:bg-gray-800/50 rounded-[3rem] border-2 border-dashed border-gray-200 dark:border-gray-700">
                <Users size={64} className="mx-auto text-gray-200 dark:text-gray-600 mb-4" />
                <h3 className="text-2xl font-black text-gray-400 dark:text-gray-500">Empty Database</h3>
                <p className="text-gray-400 dark:text-gray-500 font-medium max-w-sm mx-auto">Start by adding teachers and assigning them classes to generate your master timetable.</p>
              </div>
            )}
          </div>
        ))}
      </div>

      {showResetModal && isInchargeMode && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/50 backdrop-blur-md no-print animate-in fade-in duration-300">
          <div className="bg-white dark:bg-gray-900 rounded-[2.5rem] shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 border border-transparent dark:border-gray-800 transition-colors">
            <div className="p-8 border-b dark:border-gray-800 flex justify-between items-center bg-red-500 text-white">
              <div>
                <h3 className="text-2xl font-black tracking-tight">Reset Staff PIN</h3>
                <p className="text-red-100 text-[10px] font-black uppercase tracking-[0.2em] mt-1">Admin Security Action</p>
              </div>
              <button aria-label="Close modal" onClick={() => setShowResetModal(false)} className="bg-white/10 hover:bg-white/20 p-2.5 rounded-2xl transition-all"><X size={28} /></button>
            </div>

            <form onSubmit={handleResetSubmit} className="p-8 space-y-6">
              <div className="text-center mb-4">
                <div className="inline-flex items-center justify-center w-16 h-16 bg-red-100 dark:bg-red-900/30 text-red-500 dark:text-red-400 rounded-full mb-3">
                  <KeyRound size={32} />
                </div>
                <h4 className="font-black text-gray-900 dark:text-white text-lg">{resetTargetName}</h4>
                <p className="text-xs text-gray-500 dark:text-gray-400 font-medium mt-1">Generate a new 4-digit PIN for this faculty member.</p>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-widest">Teacher's Registered Mobile/ID</label>
                <input required type="text" value={resetLoginId} onChange={(e) => setResetLoginId(e.target.value)} className="w-full bg-gray-50 dark:bg-gray-800 border-2 border-gray-200 dark:border-gray-700 text-gray-900 dark:text-white font-bold rounded-2xl px-4 py-3 focus:ring-2 focus:ring-red-500 outline-none transition-all shadow-sm placeholder:text-gray-400 dark:placeholder:text-gray-500" placeholder="Enter Mobile or Employee ID" />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-widest flex items-center gap-1"><Unlock size={12} /> New 4-Digit PIN</label>
                <input required type="password" maxLength={4} inputMode="numeric" value={resetPin} onChange={(e) => handlePinChange(e.target.value, setResetPin)} className="w-full bg-white dark:bg-gray-800 border-2 border-gray-200 dark:border-gray-700 text-gray-900 dark:text-white font-black tracking-[0.7em] text-2xl rounded-2xl px-4 py-3 focus:ring-2 focus:ring-red-500 outline-none transition-all shadow-sm text-center placeholder:text-gray-300 dark:placeholder:text-gray-600" placeholder="••••" />
              </div>

              {resetError && (
                <div className="bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800/50 text-red-600 dark:text-red-400 text-xs font-bold p-3 rounded-xl flex items-center gap-2">
                  <Lock size={14} /> {resetError}
                </div>
              )}

              <button type="submit" disabled={isResetting} className="w-full py-4 mt-2 bg-red-500 text-white rounded-2xl font-black text-lg shadow-xl shadow-red-200 dark:shadow-none hover:bg-red-600 active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-70">
                {isResetting ? <><Loader2 className="animate-spin" size={24} /> Processing...</> : <><KeyRound size={22} /> Force Reset PIN</>}
              </button>
            </form>
          </div>
        </div>
      )}

      {showAddModal && isInchargeMode && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center p-6 bg-black/50 backdrop-blur-md no-print animate-in fade-in duration-300">
          <div className="bg-white dark:bg-gray-900 rounded-[2.5rem] shadow-2xl w-full max-w-3xl overflow-hidden animate-in zoom-in-95 flex flex-col max-h-[90vh] border border-transparent dark:border-gray-800 transition-colors">
            <div className="p-8 border-b dark:border-gray-800 flex justify-between items-center bg-indigo-600 dark:bg-indigo-700 text-white transition-colors">
              <div>
                <h3 className="text-2xl font-black tracking-tight">{editingTeacherId ? 'Edit Faculty Member' : 'Register New Faculty'}</h3>
                <p className="text-indigo-100 text-[10px] font-black uppercase tracking-[0.3em] mt-1">Staff Panel</p>
              </div>
              <button aria-label="Close modal" onClick={() => setShowAddModal(false)} className="bg-white/10 hover:bg-white/20 p-2.5 rounded-2xl transition-all"><X size={28} /></button>
            </div>

            <form onSubmit={handleAddSubmit} className="p-8 space-y-8 overflow-y-auto flex-1">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div>
                  <label className="block text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase mb-2.5 tracking-widest">Full Name</label>
                  <input required type="text" value={newTeacher.name} onChange={e => setNewTeacher(p => ({ ...p, name: e.target.value }))} className="w-full border-0 bg-gray-50 dark:bg-gray-800 dark:text-white rounded-2xl px-5 py-4 font-black text-lg outline-none ring-2 ring-transparent focus:ring-indigo-500 transition-all shadow-sm placeholder:text-gray-300 dark:placeholder:text-gray-600" placeholder="e.g. Amarjeet Singh" />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase mb-2.5 tracking-widest">Designation</label>
                  <select aria-label="Select Designation" value={newTeacher.designation} onChange={e => setNewTeacher(p => ({ ...p, designation: e.target.value }))} className="w-full border-0 bg-gray-50 dark:bg-gray-800 dark:text-white rounded-2xl px-5 py-4 font-black outline-none focus:ring-2 focus:ring-indigo-500 transition-all shadow-sm">
                    <option>Master</option><option>Mistress</option><option>HM</option><option>Principal</option><option>Lecturer</option><option>Guest Faculty</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div>
                  <label className="block text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase mb-2.5 tracking-widest">Total Periods / Week Limit</label>
                  <input aria-label="Weekly Limit" placeholder="0" type="number" min="1" max="48" value={newTeacher.weeklyLimit} onChange={e => setNewTeacher(p => ({ ...p, weeklyLimit: parseInt(e.target.value) || 0 }))} className="w-full border-0 bg-gray-50 dark:bg-gray-800 dark:text-white rounded-2xl px-5 py-4 font-black outline-none focus:ring-2 focus:ring-indigo-500 transition-all shadow-sm" />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase mb-2.5 tracking-widest">Class In-charge Responsibility</label>
                  <select aria-label="Select Class In-charge" value={newTeacher.classInchargeOf} onChange={e => setNewTeacher(p => ({ ...p, classInchargeOf: e.target.value }))} className="w-full border-0 bg-gray-50 dark:bg-gray-800 dark:text-white rounded-2xl px-5 py-4 font-black outline-none focus:ring-2 focus:ring-indigo-500 transition-all shadow-sm">
                    <option value="">None (General Staff)</option>
                    {availableClasses.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-black text-gray-400 dark:text-gray-500 uppercase mb-4 tracking-widest">Qualified Subjects (Expertise)</label>
                <div className="flex flex-wrap gap-2">
                  {availableSubjects.map(s => (
                    <button key={s} type="button" onClick={() => toggleSubject(s)} className={`px-5 py-2.5 rounded-xl text-[12px] font-black border-2 transition-all ${newTeacher.subjects.includes(s) ? 'bg-indigo-600 border-indigo-600 text-white shadow-lg scale-105' : 'bg-white dark:bg-gray-800 border-gray-100 dark:border-gray-700 text-gray-400 dark:text-gray-500 hover:border-indigo-200 dark:hover:border-indigo-700'}`}>{s}</button>
                  ))}
                </div>
              </div>

              <div className="bg-indigo-50/50 dark:bg-indigo-900/10 p-8 rounded-[2rem] border-2 border-dashed border-indigo-100 dark:border-indigo-800/50 space-y-6 transition-colors">
                <div className="flex justify-between items-center">
                  <h4 className="text-[10px] font-black text-indigo-700 dark:text-indigo-400 uppercase tracking-widest">Direct Class Assignments</h4>
                  <span className="text-[9px] font-bold text-indigo-400 dark:text-indigo-500 italic">This data drives the Automatic Timetable</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
                  <div className="sm:col-span-1">
                    <label className="block text-[9px] font-black text-gray-400 dark:text-gray-500 mb-1.5 uppercase">Class</label>
                    <select aria-label="Select Class" value={currentAsn.classId} onChange={e => setCurrentAsn(p => ({ ...p, classId: e.target.value }))} className="w-full border-0 bg-white dark:bg-gray-800 dark:text-white rounded-xl px-4 py-3 text-sm font-black shadow-sm transition-colors">
                      {availableClasses.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div className="sm:col-span-1">
                    <label className="block text-[9px] font-black text-gray-400 dark:text-gray-500 mb-1.5 uppercase">Subject</label>
                    <select aria-label="Select Subject" value={currentAsn.subject} onChange={e => setCurrentAsn(p => ({ ...p, subject: e.target.value as Subject }))} className="w-full border-0 bg-white dark:bg-gray-800 dark:text-white rounded-xl px-4 py-3 text-sm font-black shadow-sm transition-colors">
                      <option value="">Select...</option>
                      {(isLevelClass(currentAsn.classId) ? newTeacher.subjects.filter(s => LEVEL_SUBJECTS.includes(s)) : newTeacher.subjects).map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                  <div className="sm:col-span-1">
                    <label className="block text-[9px] font-black text-gray-400 dark:text-gray-500 mb-1.5 uppercase">P/Week</label>
                    <input aria-label="Periods per Week" placeholder="0" type="number" min="1" max="12" value={currentAsn.periods} onChange={e => setCurrentAsn(p => ({ ...p, periods: parseInt(e.target.value) || 0 }))} className="w-full border-0 bg-white dark:bg-gray-800 dark:text-white rounded-xl px-4 py-3 text-sm font-black shadow-sm transition-colors" />
                  </div>
                  <button aria-label="Add assignment" type="button" onClick={addAssignmentToTeacher} className="bg-indigo-600 text-white p-3 rounded-xl hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100 dark:shadow-none flex items-center justify-center">
                    <Plus size={24} />
                  </button>
                </div>

                <div className="space-y-3">
                  {newTeacher.assignments.map((asn, i) => (
                    <div key={i} className="flex justify-between items-center bg-white dark:bg-gray-800 px-6 py-4 rounded-2xl border border-indigo-100 dark:border-gray-700 shadow-sm animate-in slide-in-from-left-2 transition-colors">
                      <div className="flex items-center gap-5">
                        <span className="w-10 h-10 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-400 rounded-xl flex items-center justify-center font-black text-xs">{asn.classId}</span>
                        <div>
                          <div className="text-sm font-black text-gray-800 dark:text-gray-200">{asn.subject}</div>
                          <div className="text-[10px] font-bold text-gray-400 dark:text-gray-500">{asn.periodsPerWeek} Dedicated Periods</div>
                        </div>
                      </div>
                      <button aria-label="Remove assignment" type="button" onClick={() => removeAssignmentFromTeacher(i)} className="text-red-300 dark:text-red-500/70 hover:text-red-500 p-2 transition-colors"><Trash2 size={20} /></button>
                    </div>
                  ))}
                  {newTeacher.assignments.length === 0 && <div className="text-center py-6 text-[10px] font-black text-gray-300 dark:text-gray-600 uppercase italic">No manual assignments added yet.</div>}
                </div>
              </div>

              <div className="sticky bottom-0 pt-4 bg-white dark:bg-gray-900 transition-colors">
                <button type="submit" className="w-full py-5 bg-indigo-600 text-white rounded-[2rem] font-black text-xl shadow-2xl shadow-indigo-200 dark:shadow-none hover:bg-indigo-700 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-3">
                  <CheckCircle2 size={28} />
                  {editingTeacherId ? 'Update Faculty Details' : 'Register Faculty Member'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Transfer / Delete Confirmation Modal */}
      {showDeleteModal && isInchargeMode && deleteTarget && (() => {
        const impact = getDeleteImpact(deleteTarget.id);
        return (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-6 bg-black/50 backdrop-blur-md no-print animate-in fade-in duration-300">
            <div className="bg-white dark:bg-gray-900 rounded-[2.5rem] shadow-2xl w-full max-w-lg overflow-hidden animate-in zoom-in-95 border border-transparent dark:border-gray-800 transition-colors">
              {/* Header */}
              <div className="p-8 border-b dark:border-gray-800 flex justify-between items-center bg-gradient-to-r from-orange-500 to-red-500 text-white">
                <div>
                  <h3 className="text-2xl font-black tracking-tight">Transfer / Remove Staff</h3>
                  <p className="text-orange-100 text-[10px] font-black uppercase tracking-[0.2em] mt-1">This action cannot be undone</p>
                </div>
                <button aria-label="Close modal" onClick={() => { setShowDeleteModal(false); setDeleteTarget(null); }} className="bg-white/10 hover:bg-white/20 p-2.5 rounded-2xl transition-all"><X size={28} /></button>
              </div>

              <div className="p-8 space-y-6">
                {/* Teacher Info */}
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 bg-orange-100 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400 rounded-2xl flex items-center justify-center font-black text-xl">
                    {deleteTarget.name.split(' ').map(n => n[0]).join('').slice(0, 2)}
                  </div>
                  <div>
                    <h4 className="font-black text-lg text-gray-900 dark:text-white">{deleteTarget.name}</h4>
                    <p className="text-orange-600 dark:text-orange-400 font-black text-[10px] uppercase tracking-[0.2em]">{deleteTarget.designation}</p>
                  </div>
                </div>

                {/* Impact Summary */}
                <div className="bg-red-50 dark:bg-red-900/20 rounded-2xl p-5 space-y-3 border border-red-100 dark:border-red-800/30">
                  <div className="flex items-center gap-2 text-red-600 dark:text-red-400">
                    <AlertTriangle size={18} />
                    <span className="font-black text-sm uppercase tracking-wider">Impact Summary</span>
                  </div>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between items-center">
                      <span className="text-gray-600 dark:text-gray-400 font-bold">Timetable Slots to Remove</span>
                      <span className={`font-black px-3 py-1 rounded-lg text-xs ${impact.timetableSlots > 0 ? 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-400' : 'bg-gray-100 dark:bg-gray-800 text-gray-400'}`}>{impact.timetableSlots}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-gray-600 dark:text-gray-400 font-bold">Substitution Records</span>
                      <span className={`font-black px-3 py-1 rounded-lg text-xs ${impact.subCount > 0 ? 'bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-400' : 'bg-gray-100 dark:bg-gray-800 text-gray-400'}`}>{impact.subCount}</span>
                    </div>
                    {impact.isClassIncharge && (
                      <div className="flex justify-between items-center">
                        <span className="text-gray-600 dark:text-gray-400 font-bold">Class Incharge of</span>
                        <span className="font-black px-3 py-1 rounded-lg text-xs bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-400">{impact.isClassIncharge} (will be vacant)</span>
                      </div>
                    )}
                    {deleteTarget.assignments.length > 0 && (
                      <div className="flex justify-between items-center">
                        <span className="text-gray-600 dark:text-gray-400 font-bold">Class Assignments</span>
                        <span className="font-black px-3 py-1 rounded-lg text-xs bg-orange-100 dark:bg-orange-900/40 text-orange-700 dark:text-orange-400">{deleteTarget.assignments.length} removed</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Confirmation Input */}
                <div className="space-y-2">
                  <label className="text-[11px] font-black text-gray-500 dark:text-gray-400 uppercase tracking-widest">Type teacher's name to confirm: <span className="text-red-500">{deleteTarget.name}</span></label>
                  <input
                    type="text"
                    value={deleteConfirmText}
                    onChange={(e) => setDeleteConfirmText(e.target.value)}
                    className="w-full bg-gray-50 dark:bg-gray-800 border-2 border-gray-200 dark:border-gray-700 text-gray-900 dark:text-white font-bold rounded-2xl px-4 py-3 focus:ring-2 focus:ring-red-500 outline-none transition-all shadow-sm placeholder:text-gray-400 dark:placeholder:text-gray-500"
                    placeholder={`Type "${deleteTarget.name}" to confirm`}
                  />
                </div>

                {/* Action Buttons */}
                <div className="flex gap-3">
                  <button
                    onClick={() => { setShowDeleteModal(false); setDeleteTarget(null); }}
                    className="flex-1 py-4 bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 rounded-2xl font-black text-sm hover:bg-gray-200 dark:hover:bg-gray-700 transition-all"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleConfirmDelete}
                    disabled={deleteConfirmText.trim().toLowerCase() !== deleteTarget.name.trim().toLowerCase()}
                    className="flex-1 py-4 bg-gradient-to-r from-orange-500 to-red-500 text-white rounded-2xl font-black text-sm shadow-xl shadow-red-200 dark:shadow-none hover:from-orange-600 hover:to-red-600 active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed disabled:shadow-none"
                  >
                    <UserMinus size={18} /> Confirm Transfer & Remove
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};

export default TeachersListView;