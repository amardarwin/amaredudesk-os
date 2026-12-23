import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import type { User, Role, TeachingAssignment } from '../types';
import { CLASS_SUBJECTS } from '../utils/constants';
import {
  UserPlus, Users, Shield, ShieldCheck, ShieldAlert,
  Loader2, CheckCircle2, XCircle, ChevronDown, ChevronUp,
  Mail, Lock, BookOpen, GraduationCap, ToggleLeft, ToggleRight,
  AlertTriangle, Pencil, Save, X, Trash2
, ArrowRightLeft } from 'lucide-react';

const SECTIONS = ['A', 'B', 'C', 'D'];
const CLASS_LEVELS = Object.keys(CLASS_SUBJECTS);

const RoleBadge: React.FC<{ role: Role }> = ({ role }) => {
  const config = {
    HEAD: { bg: 'bg-amber-100', text: 'text-amber-700', border: 'border-amber-200', icon: ShieldAlert, label: 'Head' },
    INCHARGE: { bg: 'bg-blue-100', text: 'text-blue-700', border: 'border-blue-200', icon: ShieldCheck, label: 'Incharge' },
    TEACHER: { bg: 'bg-emerald-100', text: 'text-emerald-700', border: 'border-emerald-200', icon: Shield, label: 'Teacher' },
  }[role];
  const Icon = config.icon;
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold ${config.bg} ${config.text} border ${config.border}`}>
      <Icon size={12} /> {config.label}
    </span>
  );
};

const UserManagement: React.FC = () => {
  const { user, createTeacherAccount, getAllUsers, updateUserProfile, toggleUserStatus, deleteUser } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingUid, setEditingUid] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{ uid: string; name: string } | null>(null);
  const [handoverSource, setHandoverSource] = useState<User | null>(null);
  const [handoverTargetUid, setHandoverTargetUid] = useState('');
  const [disableAfterHandover, setDisableAfterHandover] = useState(true);
  const [handingOver, setHandingOver] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Create form state
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState<Role>('TEACHER');
  const [newInchargeClass, setNewInchargeClass] = useState('');
  const [newInchargeSection, setNewInchargeSection] = useState('');
  const [newIsLabIncharge, setNewIsLabIncharge] = useState(false);
  const [newIsTimetableIncharge, setNewIsTimetableIncharge] = useState(false);
  const [newAssignments, setNewAssignments] = useState<TeachingAssignment[]>([]);
  const [creating, setCreating] = useState(false);

  // Edit form state
  const [editName, setEditName] = useState('');
  const [editRole, setEditRole] = useState<Role>('TEACHER');
  const [editInchargeClass, setEditInchargeClass] = useState('');
  const [editInchargeSection, setEditInchargeSection] = useState('');
  const [editIsLabIncharge, setEditIsLabIncharge] = useState(false);
  const [editIsTimetableIncharge, setEditIsTimetableIncharge] = useState(false);
  const [editAssignments, setEditAssignments] = useState<TeachingAssignment[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => { fetchUsers(); }, []);

  useEffect(() => {
    if (toast) { const t = setTimeout(() => setToast(null), 4000); return () => clearTimeout(t); }
  }, [toast]);

  const fetchUsers = async () => {
    setLoadingUsers(true);
    const data = await getAllUsers();
    setUsers(data);
    setLoadingUsers(false);
  };

  const clearPreviousIncharge = async (excludeUid: string | null, clearTT: boolean, clearLab: boolean) => {
    for (const u of users) {
      if (excludeUid && u.uid === excludeUid) continue;
      const updates: Partial<User> = {};
      if (clearTT && u.isTimetableIncharge) updates.isTimetableIncharge = false;
      if (clearLab && u.isLabIncharge) updates.isLabIncharge = false;
      if (Object.keys(updates).length > 0) {
        await updateUserProfile(u.uid, updates);
      }
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    if (newIsTimetableIncharge || newIsLabIncharge) {
      await clearPreviousIncharge(null, newIsTimetableIncharge, newIsLabIncharge);
    }
    const result = await createTeacherAccount({
      email: newEmail, password: newPassword, name: newName, role: newRole,
      schoolId: user?.schoolId || 'SCHOOL001',
      inchargeClass: newRole === 'INCHARGE' ? newInchargeClass : undefined,
      inchargeSection: newRole === 'INCHARGE' ? newInchargeSection : undefined,
      isLabIncharge: newIsLabIncharge,
      isTimetableIncharge: newIsTimetableIncharge,
      assignments: newAssignments.length > 0 ? newAssignments : undefined,
    });
    setToast({ type: result.success ? 'success' : 'error', text: result.message });
    if (result.success) {
      resetCreateForm();
      fetchUsers();
    }
    setCreating(false);
  };

  const resetCreateForm = () => {
    setNewEmail(''); setNewPassword(''); setNewName('');
    setNewRole('TEACHER'); setNewInchargeClass(''); setNewInchargeSection(''); setNewIsLabIncharge(false); setNewIsTimetableIncharge(false);
    setNewAssignments([]); setShowCreateForm(false);
  };

  const startEditing = (u: User) => {
    setEditingUid(u.uid); setEditName(u.name); setEditRole(u.role);
    setEditInchargeClass(u.inchargeClass || ''); setEditInchargeSection(u.inchargeSection || ''); setEditIsLabIncharge(Boolean(u.isLabIncharge)); setEditIsTimetableIncharge(Boolean(u.isTimetableIncharge));
    setEditAssignments(u.assignments || []);
  };

  const handleSaveEdit = async () => {
    if (!editingUid) return;
    setSaving(true);
    if (editIsTimetableIncharge || editIsLabIncharge) {
      await clearPreviousIncharge(editingUid, editIsTimetableIncharge, editIsLabIncharge);
    }
    const result = await updateUserProfile(editingUid, {
      name: editName, role: editRole,
      inchargeClass: editRole === 'INCHARGE' ? editInchargeClass : undefined,
      inchargeSection: editRole === 'INCHARGE' ? editInchargeSection : undefined,
      isLabIncharge: editIsLabIncharge,
      isTimetableIncharge: editIsTimetableIncharge,
      assignments: editAssignments,
    });
    setToast({ type: result.success ? 'success' : 'error', text: result.message });
    if (result.success) { setEditingUid(null); fetchUsers(); }
    setSaving(false);
  };

  const handleCompleteHandover = async () => {
    if (!handoverSource || !handoverTargetUid) return;
    const target = users.find(u => u.uid === handoverTargetUid);
    if (!target) return;
    setHandingOver(true);
    try {
      const existing = target.assignments || [];
      const incoming = handoverSource.assignments || [];
      const mergedAssignments = [...existing];
      for (const a of incoming) {
        if (!mergedAssignments.some(e => e.classLevel === a.classLevel && e.section === a.section && e.subject === a.subject)) {
          mergedAssignments.push(a);
        }
      }

      const targetUpdates: Partial<User> = {
        assignments: mergedAssignments,
        isTimetableIncharge: Boolean(target.isTimetableIncharge || handoverSource.isTimetableIncharge),
        isLabIncharge: Boolean(target.isLabIncharge || handoverSource.isLabIncharge),
      };
      if (handoverSource.role === 'INCHARGE' && handoverSource.inchargeClass) {
        if (target.role === 'TEACHER') targetUpdates.role = 'INCHARGE';
        targetUpdates.inchargeClass = handoverSource.inchargeClass;
        targetUpdates.inchargeSection = handoverSource.inchargeSection || 'A';
      }

      await updateUserProfile(target.uid, targetUpdates);
      await updateUserProfile(handoverSource.uid, {
        isTimetableIncharge: false,
        isLabIncharge: false,
        inchargeClass: undefined,
        inchargeSection: undefined,
        assignments: [],
      });
      if (disableAfterHandover && handoverSource.uid !== user?.uid) {
        await toggleUserStatus(handoverSource.uid, true);
      }

      setFeedback({ type: 'success', text: `Handover complete: duties transferred from ${handoverSource.name} to ${target.name}.` });
      setHandoverSource(null);
      setHandoverTargetUid('');
      await fetchUsers();
    } catch {
      setFeedback({ type: 'error', text: 'Failed to complete duty handover.' });
    } finally {
      setHandingOver(false);
    }
  };

  const handleToggleStatus = async (uid: string, currentDisabled: boolean) => {
    const result = await toggleUserStatus(uid, !currentDisabled);
    setToast({ type: result.success ? 'success' : 'error', text: result.message });
    if (result.success) fetchUsers();
  };

  const handleDeleteUser = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    const result = await deleteUser(confirmDelete.uid);
    setToast({ type: result.success ? 'success' : 'error', text: result.message });
    if (result.success) fetchUsers();
    setDeleting(false);
    setConfirmDelete(null);
  };

  const addAssignment = (list: TeachingAssignment[], setter: (a: TeachingAssignment[]) => void) => {
    setter([...list, { classLevel: '6th', section: 'A', subject: CLASS_SUBJECTS['6th'][0] }]);
  };

  const updateAssignment = (
    list: TeachingAssignment[], setter: (a: TeachingAssignment[]) => void,
    index: number, field: keyof TeachingAssignment, value: string
  ) => {
    const updated = [...list];
    updated[index] = { ...updated[index], [field]: value };
    if (field === 'classLevel') {
      const subjects = CLASS_SUBJECTS[value] || [];
      updated[index].subject = subjects[0] || '';
    }
    setter(updated);
  };

  const removeAssignment = (list: TeachingAssignment[], setter: (a: TeachingAssignment[]) => void, index: number) => {
    setter(list.filter((_, i) => i !== index));
  };

  const AssignmentEditor: React.FC<{
    assignments: TeachingAssignment[];
    setAssignments: (a: TeachingAssignment[]) => void;
  }> = ({ assignments, setAssignments }) => (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Teaching Assignments</label>
        <button type="button" onClick={() => addAssignment(assignments, setAssignments)}
          className="text-xs font-bold text-indigo-600 hover:text-indigo-700 flex items-center gap-1">
          <UserPlus size={12} /> Add
        </button>
      </div>
      {assignments.map((a, i) => (
        <div key={i} className="flex gap-2 items-center">
          <select value={a.classLevel} onChange={e => updateAssignment(assignments, setAssignments, i, 'classLevel', e.target.value)}
            aria-label="Class level" className="flex-1 p-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-medium">
            {CLASS_LEVELS.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          <select value={a.section} onChange={e => updateAssignment(assignments, setAssignments, i, 'section', e.target.value)}
            aria-label="Section" className="w-20 p-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-medium">
            {SECTIONS.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          <select value={a.subject} onChange={e => updateAssignment(assignments, setAssignments, i, 'subject', e.target.value)}
            aria-label="Subject" className="flex-1 p-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-medium">
            {(CLASS_SUBJECTS[a.classLevel] || []).map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          <button type="button" onClick={() => removeAssignment(assignments, setAssignments, i)}
            title="Remove assignment" className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
            <X size={16} />
          </button>
        </div>
      ))}
      {assignments.length === 0 && (
        <p className="text-xs text-slate-400 italic text-center py-2">No assignments added yet</p>
      )}
    </div>
  );

  if (user?.role !== 'HEAD') {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <ShieldAlert size={48} className="text-red-300 mx-auto mb-3" />
          <p className="text-slate-500 font-bold">Access Denied</p>
          <p className="text-slate-400 text-sm">Only the Head/Admin can manage users.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Toast */}
      {toast && (
        <div className={`fixed top-4 right-4 z-50 flex items-center gap-2 px-5 py-3 rounded-xl shadow-2xl text-sm font-bold animate-in slide-in-from-right duration-300 ${
          toast.type === 'success' ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'
        }`}>
          {toast.type === 'success' ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
          {toast.text}
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-black text-slate-800 flex items-center gap-2">
            <Users size={28} /> User Management
          </h2>
          <p className="text-slate-500 text-sm mt-1">Create and manage teacher accounts securely</p>
        </div>
        <button onClick={() => setShowCreateForm(!showCreateForm)}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm transition-all shadow-lg active:scale-95 ${
            showCreateForm
              ? 'bg-slate-200 text-slate-600 shadow-none'
              : 'bg-indigo-600 text-white shadow-indigo-200 hover:bg-indigo-700'
          }`}>
          {showCreateForm ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          {showCreateForm ? 'Cancel' : 'New Account'}
        </button>
      </div>

      {/* Create Form */}
      {showCreateForm && (
        <div className="bg-white rounded-2xl border-2 border-indigo-100 p-6 shadow-lg">
          <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
            <UserPlus size={20} className="text-indigo-600" /> Create New Account
          </h3>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Full Name</label>
                <div className="relative">
                  <GraduationCap className="absolute left-3 top-2.5 text-slate-400" size={16} />
                  <input type="text" value={newName} onChange={e => setNewName(e.target.value)} required
                    className="w-full pl-9 p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-indigo-500 outline-none"
                    placeholder="Teacher's full name" />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Email</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-2.5 text-slate-400" size={16} />
                  <input type="email" value={newEmail} onChange={e => setNewEmail(e.target.value)} required
                    className="w-full pl-9 p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-indigo-500 outline-none"
                    placeholder="teacher@school.edu" />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Temporary Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-2.5 text-slate-400" size={16} />
                  <input type="text" value={newPassword} onChange={e => setNewPassword(e.target.value)} required minLength={6}
                    className="w-full pl-9 p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-indigo-500 outline-none"
                    placeholder="Min 6 characters" />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Role</label>
                <select value={newRole} onChange={e => setNewRole(e.target.value as Role)}
                  aria-label="Role" className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-indigo-500 outline-none">
                  <option value="TEACHER">Teacher</option>
                  <option value="INCHARGE">Class Incharge</option>
                  <option value="HEAD">Head / Admin</option>
                </select>
              </div>
            </div>

            {newRole === 'INCHARGE' && (
              <div className="grid grid-cols-2 gap-4 p-3 bg-blue-50 rounded-xl border border-blue-100">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-blue-600 uppercase tracking-wider">Incharge Class</label>
                  <select value={newInchargeClass} onChange={e => setNewInchargeClass(e.target.value)}
                    aria-label="Incharge class" className="w-full p-2.5 bg-white border border-blue-200 rounded-xl text-sm font-medium">
                    <option value="">Select</option>
                    {CLASS_LEVELS.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-blue-600 uppercase tracking-wider">Incharge Section</label>
                  <select value={newInchargeSection} onChange={e => setNewInchargeSection(e.target.value)}
                    aria-label="Incharge section" className="w-full p-2.5 bg-white border border-blue-200 rounded-xl text-sm font-medium">
                    <option value="">Select</option>
                    {SECTIONS.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200">
              <label className="flex items-center gap-2.5 cursor-pointer text-sm font-semibold text-slate-700">
                <input type="checkbox" checked={newIsTimetableIncharge} onChange={e => setNewIsTimetableIncharge(e.target.checked)} className="w-4 h-4 accent-indigo-600 rounded" />
                <span>📅 Timetable Incharge (Full Edit Power)</span>
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer text-sm font-semibold text-slate-700">
                <input type="checkbox" checked={newIsLabIncharge} onChange={e => setNewIsLabIncharge(e.target.checked)} className="w-4 h-4 accent-emerald-600 rounded" />
                <span>🧪 Science Lab Incharge (Verify &amp; Stock)</span>
              </label>
            </div>

            <AssignmentEditor assignments={newAssignments} setAssignments={setNewAssignments} />

            <div className="flex items-center gap-3 pt-2">
              <button type="submit" disabled={creating}
                className="flex items-center gap-2 px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-sm shadow-lg shadow-indigo-200 transition-all active:scale-95 disabled:opacity-50">
                {creating ? <Loader2 size={16} className="animate-spin" /> : <UserPlus size={16} />}
                {creating ? 'Creating...' : 'Create Account'}
              </button>
              <div className="flex items-center gap-1.5 text-xs text-amber-600 bg-amber-50 px-3 py-2 rounded-lg border border-amber-100">
                <AlertTriangle size={14} />
                <span className="font-medium">You'll need to re-login after creating a user</span>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Users List */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 bg-slate-50">
          <h3 className="font-bold text-slate-700 flex items-center gap-2">
            <BookOpen size={18} /> Registered Accounts
            <span className="ml-auto text-xs text-slate-400 font-medium">{users.length} users</span>
          </h3>
        </div>

        {loadingUsers ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 size={32} className="text-indigo-400 animate-spin" />
          </div>
        ) : users.length === 0 ? (
          <div className="text-center py-16">
            <Users size={48} className="text-slate-200 mx-auto mb-3" />
            <p className="text-slate-400 font-medium">No users found</p>
            <p className="text-slate-300 text-sm">Create the first account to get started</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {users.map(u => (
              <div key={u.uid} className={`px-6 py-4 transition-colors ${u.disabled ? 'bg-red-50/50 opacity-60' : 'hover:bg-slate-50'}`}>
                {editingUid === u.uid ? (
                  /* ── EDIT MODE ── */
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <input type="text" value={editName} onChange={e => setEditName(e.target.value)}
                        className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-indigo-500 outline-none"
                        placeholder="Full Name" />
                      <select value={editRole} onChange={e => setEditRole(e.target.value as Role)}
                        aria-label="Edit role" className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium">
                        <option value="TEACHER">Teacher</option>
                        <option value="INCHARGE">Class Incharge</option>
                        <option value="HEAD">Head / Admin</option>
                      </select>
                      <div className="flex gap-2">
                        <button onClick={handleSaveEdit} disabled={saving}
                          className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2 bg-emerald-600 text-white rounded-xl text-sm font-bold hover:bg-emerald-700 transition-all disabled:opacity-50">
                          {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Save
                        </button>
                        <button onClick={() => setEditingUid(null)} title="Cancel editing"
                          className="px-4 py-2 bg-slate-200 text-slate-600 rounded-xl text-sm font-bold hover:bg-slate-300 transition-all">
                          <X size={14} />
                        </button>
                      </div>
                    </div>
                    {editRole === 'INCHARGE' && (
                      <div className="grid grid-cols-2 gap-3">
                        <select value={editInchargeClass} onChange={e => setEditInchargeClass(e.target.value)}
                          aria-label="Edit incharge class" className="p-2 bg-blue-50 border border-blue-200 rounded-lg text-sm font-medium">
                          <option value="">Incharge Class</option>
                          {CLASS_LEVELS.map(c => <option key={c} value={c}>{c}</option>)}
                        </select>
                        <select value={editInchargeSection} onChange={e => setEditInchargeSection(e.target.value)}
                          aria-label="Edit incharge section" className="p-2 bg-blue-50 border border-blue-200 rounded-lg text-sm font-medium">
                          <option value="">Section</option>
                          {SECTIONS.map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                      <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-700">
                        <input type="checkbox" checked={editIsTimetableIncharge} onChange={e => setEditIsTimetableIncharge(e.target.checked)} className="w-4 h-4 accent-indigo-600 rounded" />
                        <span>📅 Timetable Incharge (Full Edit Power)</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-700">
                        <input type="checkbox" checked={editIsLabIncharge} onChange={e => setEditIsLabIncharge(e.target.checked)} className="w-4 h-4 accent-emerald-600 rounded" />
                        <span>🧪 Science Lab Incharge (Verify &amp; Stock)</span>
                      </label>
                    </div>
                    <AssignmentEditor assignments={editAssignments} setAssignments={setEditAssignments} />
                  </div>
                ) : (
                  /* ── VIEW MODE ── */
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm ${
                        u.disabled ? 'bg-red-100 text-red-400' : 'bg-indigo-100 text-indigo-600'
                      }`}>
                        {u.name?.charAt(0)?.toUpperCase() || '?'}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-800">{u.name}</span>
                          <RoleBadge role={u.role} />
                          {u.isTimetableIncharge && (
                            <span className="text-[11px] font-bold text-purple-700 bg-purple-100 border border-purple-200 px-2 py-0.5 rounded-full">Timetable Incharge</span>
                          )}
                          {u.isLabIncharge && (
                            <span className="text-[11px] font-bold text-emerald-700 bg-emerald-100 border border-emerald-200 px-2 py-0.5 rounded-full">Science Lab Incharge</span>
                          )}
                          {u.disabled && (
                            <span className="text-xs font-bold text-red-500 bg-red-100 px-2 py-0.5 rounded-full">Disabled</span>
                          )}
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5">{u.email}</p>
                        {u.assignments && u.assignments.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1">
                            {u.assignments.map((a, i) => (
                              <span key={i} className="text-[10px] font-medium bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded">
                                {a.classLevel}-{a.section} {a.subject}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {u.uid !== user?.uid && (
                        <>
                          <button onClick={() => startEditing(u)}
                            className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                            title="Edit">
                            <Pencil size={16} />
                          </button>
                          {!u.disabled && u.uid !== user?.uid && (
                            <button
                              onClick={() => { setHandoverSource(u); setHandoverTargetUid(''); setDisableAfterHandover(true); }}
                              className="p-2 text-indigo-500 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg transition-colors"
                              title="Transfer / Handover duties to another staff member"
                            >
                              <ArrowRightLeft size={18} />
                            </button>
                          )}
                          <button onClick={() => handleToggleStatus(u.uid, !!u.disabled)}
                            className={`p-2 rounded-lg transition-colors ${
                              u.disabled
                                ? 'text-emerald-400 hover:text-emerald-600 hover:bg-emerald-50'
                                : 'text-red-300 hover:text-red-600 hover:bg-red-50'
                            }`}
                            title={u.disabled ? 'Enable account' : 'Disable account'}>
                            {u.disabled ? <ToggleLeft size={20} /> : <ToggleRight size={20} />}
                          </button>
                          <button onClick={() => setConfirmDelete({ uid: u.uid, name: u.name })}
                            className="p-2 text-slate-300 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Delete account">
                            <Trash2 size={16} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {handoverSource && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                <ArrowRightLeft size={20} className="text-indigo-600" /> Staff Transfer / Handover
              </h3>
              <button onClick={() => setHandoverSource(null)} className="p-1 text-slate-400 hover:text-slate-600 rounded-lg"><X size={18} /></button>
            </div>
            <p className="text-sm text-slate-600">
              Transfer Class Incharge, Subject Assignments, Timetable &amp; Science Lab charges from <span className="font-bold text-slate-800">{handoverSource.name}</span> to a replacement staff member without losing any historical records.
            </p>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Select Replacement Staff Member</label>
              <select
                value={handoverTargetUid}
                onChange={e => setHandoverTargetUid(e.target.value)}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">-- Choose Active Staff --</option>
                {users.filter(x => !x.disabled && x.uid !== handoverSource.uid).map(x => (
                  <option key={x.uid} value={x.uid}>{x.name} ({x.role})</option>
                ))}
              </select>
            </div>
            <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 bg-amber-50 border border-amber-200 p-3 rounded-xl cursor-pointer">
              <input type="checkbox" checked={disableAfterHandover} onChange={e => setDisableAfterHandover(e.target.checked)} className="w-4 h-4 accent-amber-600 rounded" />
              <span>Disable {handoverSource.name}&apos;s login after handover (recommended — preserves Diary &amp; Lab audit history)</span>
            </label>
            <div className="flex items-center gap-3 pt-2">
              <button onClick={() => setHandoverSource(null)} disabled={handingOver} className="flex-1 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-sm">Cancel</button>
              <button
                onClick={handleCompleteHandover}
                disabled={handingOver || !handoverTargetUid}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-sm disabled:opacity-50"
              >
                {handingOver ? <Loader2 size={16} className="animate-spin" /> : <ArrowRightLeft size={16} />}
                Complete Handover
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl p-6 max-w-sm w-full mx-4 animate-in zoom-in-95 duration-200">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center">
                <Trash2 size={20} className="text-red-600" />
              </div>
              <div>
                <h4 className="font-bold text-slate-800">Delete Account</h4>
                <p className="text-xs text-slate-400">This action cannot be undone</p>
              </div>
            </div>
            <p className="text-sm text-slate-600 mb-5">
              Are you sure you want to delete <span className="font-bold text-slate-800">{confirmDelete.name}</span>'s account? They will no longer be able to log in.
            </p>
            <div className="flex gap-3">
              <button onClick={() => setConfirmDelete(null)} disabled={deleting}
                className="flex-1 px-4 py-2.5 bg-slate-100 text-slate-600 rounded-xl text-sm font-bold hover:bg-slate-200 transition-all">
                Cancel
              </button>
              <button onClick={handleDeleteUser} disabled={deleting}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-red-600 text-white rounded-xl text-sm font-bold hover:bg-red-700 transition-all disabled:opacity-50">
                {deleting ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserManagement;
