import React, { useState, useEffect } from 'react';
import { StorageService } from '../services/storage';
import { GeminiService } from '../services/geminiService';
import { useAuth } from '../context/AuthContext';
import { Apparatus, UsageRecord, UsageType, RecordStatus, UserRole } from '../types';
import { Sparkles, Plus, Trash2, Eye, CheckCircle, XCircle, Send, ShieldAlert } from 'lucide-react';

const UsageRegister = () => {
  const { user, hasRole } = useAuth();
  const [usageList, setUsageList] = useState<UsageRecord[]>([]);
  const [apparatusList, setApparatusList] = useState<Apparatus[]>([]);
  
  // UI States
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [viewRecord, setViewRecord] = useState<UsageRecord | null>(null);
  
  // Modal for Verify/Approve/Reject with Audit Note
  const [actionModal, setActionModal] = useState<{ 
      id: string, 
      action: 'VERIFY' | 'APPROVE' | 'REJECT',
      isSelfApproval?: boolean 
  } | null>(null);
  
  // AI Helper
  const [isLoadingAI, setIsLoadingAI] = useState(false);
  const [teacherNote, setTeacherNote] = useState('');

  // Form Data
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [className, setClassName] = useState('9');
  const [chapter, setChapter] = useState('');
  const [activity, setActivity] = useState('');
  const [usageType, setUsageType] = useState<UsageType>(UsageType.REUSABLE);
  const [selectedItems, setSelectedItems] = useState<{apparatusId: string, quantity: number}[]>([]);

  useEffect(() => {
    loadData();
  }, [user]); 

  const loadData = async () => {
    if (!user) return;
    
    let data: UsageRecord[] = [];
    
    // Visibility Rules
    if (hasRole([UserRole.SCHOOL_HEAD, UserRole.LAB_INCHARGE])) {
      data = await StorageService.getUsage(); 
    } else {
      data = await StorageService.getUsage(user.id); 
    }
    
    setUsageList(data);
    
    const apps = await StorageService.getApparatus();
    setApparatusList(apps);
  };

  const handleAIProcess = async () => {
    if (!teacherNote) return;
    setIsLoadingAI(true);
    const result = await GeminiService.processNote(teacherNote, apparatusList.map(a => a.name));
    setIsLoadingAI(false);

    if (result) {
      if (result.className) setClassName(String(result.className));
      if (result.chapter) setChapter(result.chapter);
      if (result.activity) setActivity(result.activity);
      if (result.usageType) setUsageType(result.usageType === 'Consumable' ? UsageType.CONSUMABLE : UsageType.REUSABLE);
      
      if (result.apparatusUsed && Array.isArray(result.apparatusUsed)) {
        const mappedItems: {apparatusId: string, quantity: number}[] = [];
        result.apparatusUsed.forEach((aiItem: any) => {
           const matchedApparatus = apparatusList.find(a => a.name.toLowerCase() === aiItem.name.toLowerCase());
           if (matchedApparatus) {
             mappedItems.push({ apparatusId: matchedApparatus.id, quantity: Number(aiItem.quantity) || 1 });
           }
        });
        setSelectedItems(mappedItems);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent, status: RecordStatus = RecordStatus.DRAFT) => {
    e.preventDefault();
    if (!user) return;
    
    const newRecord: UsageRecord = {
      id: Date.now().toString(),
      schoolCode: user.schoolCode,
      date,
      className,
      chapter,
      activity,
      apparatusUsed: selectedItems,
      usageType,
      teacherName: user.name,
      createdBy: user.id,
      status
    };
    
    await StorageService.addUsage(newRecord); 
    await loadData();
    setIsFormOpen(false);
    resetForm();
  };

  const handleActionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionModal || !user) return;
    
    const formData = new FormData(e.target as HTMLFormElement);
    const remarks = formData.get('remarks') as string;
    const auditNote = formData.get('auditNote') as string;
    
    let newStatus = RecordStatus.DRAFT;
    if (actionModal.action === 'VERIFY') newStatus = RecordStatus.VERIFIED;
    if (actionModal.action === 'APPROVE') newStatus = RecordStatus.APPROVED;
    if (actionModal.action === 'REJECT') newStatus = RecordStatus.REJECTED;

    await StorageService.updateUsageStatus(actionModal.id, newStatus, user, remarks, auditNote); 
    await loadData();
    setActionModal(null);
  };

  const handleTeacherSubmit = async (id: string) => {
    if (!user) return;
    await StorageService.updateUsageStatus(id, RecordStatus.SUBMITTED, user); 
    await loadData();
  };

  const resetForm = () => {
    setTeacherNote('');
    setSelectedItems([]);
    setChapter('');
    setActivity('');
  };
  
  const addItemRow = () => { if (apparatusList.length > 0) setSelectedItems([...selectedItems, { apparatusId: apparatusList[0].id, quantity: 1 }]); };
  const updateItemRow = (index: number, field: 'apparatusId' | 'quantity', value: any) => { const newItems = [...selectedItems]; newItems[index] = { ...newItems[index], [field]: value }; setSelectedItems(newItems); };
  const removeItemRow = (index: number) => { const newItems = [...selectedItems]; newItems.splice(index, 1); setSelectedItems(newItems); };

  const sortedList = [...usageList].sort((a, b) => Number(b.id) - Number(a.id));

  const isTeacher = hasRole([UserRole.SCIENCE_TEACHER]);
  const isInCharge = hasRole([UserRole.LAB_INCHARGE]);
  const isHead = hasRole([UserRole.SCHOOL_HEAD]);

  const StatusBadge = ({ status }: { status: RecordStatus }) => {
    const styles = {
      [RecordStatus.DRAFT]: 'bg-gray-100 dark:bg-slate-800 text-gray-600 dark:text-gray-400 border border-gray-200 dark:border-slate-700',
      [RecordStatus.SUBMITTED]: 'bg-blue-50 text-blue-700 border border-blue-200',
      [RecordStatus.VERIFIED]: 'bg-purple-50 text-purple-700 border border-purple-200',
      [RecordStatus.APPROVED]: 'bg-green-50 text-green-700 border border-green-200',
      [RecordStatus.REJECTED]: 'bg-red-50 text-red-700 border border-red-200',
    };
    return <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider ${styles[status]}`}>{status}</span>;
  };

  return (
    <div className="space-y-6">
       <div className="flex justify-between items-center">
        <div>
           <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-200">Practical & Usage Register</h1>
           <p className="text-gray-500 dark:text-gray-400 text-sm">
             {isHead ? 'School-wide Records' : 'My Lab Activities'}
           </p>
        </div>
        
        {(isTeacher || isInCharge) && (
          <button 
            onClick={() => setIsFormOpen(true)}
            className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 shadow-sm"
          >
            <Plus size={18} /> New Record
          </button>
        )}
      </div>

      {isFormOpen && (
        <div className="bg-white dark:bg-slate-900 p-6 rounded-lg shadow-md border border-gray-200 dark:border-slate-700">
          <div className="mb-6 bg-slate-50 p-4 rounded-lg border border-slate-200">
             <label className="flex items-center gap-2 text-sm font-bold text-slate-700 mb-2">
               <Sparkles size={16} className="text-yellow-500" /> AI Auto-Fill
             </label>
             <div className="flex gap-2">
               <input 
                 value={teacherNote}
                 onChange={(e) => setTeacherNote(e.target.value)}
                 className="flex-1 border rounded p-2 text-sm"
                 placeholder="Describe the activity..."
               />
               <button onClick={handleAIProcess} disabled={isLoadingAI} className="bg-slate-800 text-white px-4 py-2 rounded text-sm hover:bg-slate-700 disabled:opacity-50">
                 {isLoadingAI ? 'Thinking...' : 'Fill'}
               </button>
             </div>
          </div>

          <form onSubmit={(e) => handleSubmit(e, RecordStatus.DRAFT)} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
               <div><label className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase">Class</label><select required title="Select class" value={className} onChange={e => setClassName(e.target.value)} className="w-full border rounded p-2">{((!isHead && !isInCharge && user?.assignedClasses && user.assignedClasses.length > 0) ? user.assignedClasses : ['6','7','8','9','10']).map(c => <option key={c} value={c}>Class {c}</option>)}</select></div>
               <div><label className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase">Date</label><input required type="date" title="Select date" value={date} onChange={e => setDate(e.target.value)} className="w-full border rounded p-2" /></div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div><label className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase">Chapter</label><input required placeholder="Enter chapter" value={chapter} onChange={e => setChapter(e.target.value)} className="w-full border rounded p-2" /></div>
              <div><label className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase">Activity</label><input required placeholder="Enter activity" value={activity} onChange={e => setActivity(e.target.value)} className="w-full border rounded p-2" /></div>
            </div>

            <div className="border-t pt-4">
              <label className="text-xs font-bold text-gray-500 dark:text-gray-400 uppercase mb-2 block">Apparatus</label>
              {selectedItems.map((item, idx) => (
                <div key={idx} className="flex gap-2 mb-2 items-center">
                  <select title="Select apparatus" value={item.apparatusId} onChange={e => updateItemRow(idx, 'apparatusId', e.target.value)} className="flex-1 border rounded p-2 text-sm">
                    {apparatusList.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                  </select>
                  <input type="number" min="1" placeholder="Qty" value={item.quantity} onChange={e => updateItemRow(idx, 'quantity', Number(e.target.value))} className="w-24 border rounded p-2 text-sm" />
                  <button type="button" title="Remove item" onClick={() => removeItemRow(idx)} className="text-red-500 hover:bg-red-50 p-2"><Trash2 size={16} /></button>
                </div>
              ))}
              <button type="button" onClick={addItemRow} className="text-sm text-blue-600 hover:underline flex items-center gap-1 mt-2"><Plus size={14} /> Add Item</button>
            </div>

             <div className="flex justify-end gap-3 pt-4">
                 <button type="button" onClick={() => setIsFormOpen(false)} className="px-4 py-2 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:bg-slate-800 rounded">Cancel</button>
                 <button type="submit" className="px-6 py-2 bg-slate-800 text-white rounded hover:bg-slate-900">Save Draft</button>
              </div>
          </form>
        </div>
      )}

      {/* Main List - FIXED FOR MOBILE SCROLL & TAILWIND WARNINGS */}
      <div className="bg-white dark:bg-slate-900 rounded-lg shadow-sm border border-gray-200 dark:border-slate-700 overflow-hidden w-full">
        <div className="overflow-x-auto w-full">
          <table className="w-full text-left text-sm min-w-150"> 
            <thead className="bg-gray-50 dark:bg-slate-800 text-gray-600 dark:text-gray-400 uppercase">
               <tr>
                 <th className="p-3">Status</th>
                 <th className="p-3 whitespace-nowrap">Date</th>
                 <th className="p-3 min-w-37.5">Activity</th>
                 <th className="p-3 whitespace-nowrap">Teacher</th>
                 <th className="p-3 text-right">Action</th>
               </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
               {sortedList.map(u => {
                 const isOwnRecord = u.createdBy === user?.id;
                 return (
                 <tr key={u.id} className="hover:bg-gray-50 dark:bg-slate-800">
                   <td className="p-3"><StatusBadge status={u.status} /></td>
                   <td className="p-3 whitespace-nowrap">{new Date(u.date).toLocaleDateString('en-GB')}</td>
                   <td className="p-3"><p className="font-medium text-gray-800 dark:text-gray-200 line-clamp-1">{u.activity}</p></td>
                   <td className="p-3 text-gray-600 dark:text-gray-400 whitespace-nowrap">{u.teacherName}</td>
                   <td className="p-3 text-right">
                     <div className="flex justify-end gap-2">
                       <button title="View Details" onClick={() => setViewRecord(u)} className="text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:bg-slate-800 p-1 rounded"><Eye size={18} /></button>
                       
                       {(isTeacher || isInCharge) && isOwnRecord && u.status === RecordStatus.DRAFT && (
                          <button title="Submit" onClick={() => handleTeacherSubmit(u.id)} className="text-green-500 hover:bg-green-100 p-1 rounded"><Send size={18} /></button>
                       )}
                       
                       {isInCharge && u.status === RecordStatus.SUBMITTED && (
                         <button onClick={() => setActionModal({ id: u.id, action: 'VERIFY', isSelfApproval: isOwnRecord })} className="bg-purple-100 text-purple-700 px-2 py-1 rounded text-xs font-bold hover:bg-purple-200">Verify</button>
                       )}

                       {/* School Head APPROVE/REJECT */}
                       {isHead && (u.status === RecordStatus.VERIFIED || u.status === RecordStatus.SUBMITTED) && (
                         <div className="flex gap-1">
                           <button title="Approve" onClick={() => setActionModal({ id: u.id, action: 'APPROVE', isSelfApproval: isOwnRecord })} className="bg-green-100 text-green-700 p-1 rounded hover:bg-green-200"><CheckCircle size={18} /></button>
                           <button title="Reject" onClick={() => setActionModal({ id: u.id, action: 'REJECT' })} className="bg-red-100 text-red-700 p-1 rounded hover:bg-red-200"><XCircle size={18} /></button>
                         </div>
                       )}
                     </div>
                   </td>
                 </tr>
                 )
               })}
            </tbody>
          </table>
        </div> 
      </div>

      {/* Details Modal */}
      {viewRecord && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
           <div className="bg-white dark:bg-slate-900 rounded-xl shadow-xl max-w-lg w-full p-6">
              <div className="flex justify-between items-start mb-4">
                 <h2 className="text-xl font-bold">{viewRecord.activity}</h2>
                 <button title="Close" onClick={() => setViewRecord(null)}><XCircle className="text-gray-400 hover:text-red-500"/></button>
              </div>
              
              {viewRecord.isSelfApproved && (
                  <div className="mb-4 bg-amber-50 border border-amber-200 p-2 rounded flex items-start gap-2 text-amber-800 text-xs">
                      <ShieldAlert size={16} className="shrink-0 mt-0.5" />
                      <div>
                          <strong>Self-Approved Record</strong>
                          <p>{viewRecord.auditNote}</p>
                      </div>
                  </div>
              )}

              <div className="space-y-3 text-sm">
                 <div className="grid grid-cols-2 gap-2">
                    <p className="text-gray-500 dark:text-gray-400">Class: <span className="text-gray-800 dark:text-gray-200 font-semibold">{viewRecord.className}</span></p>
                    <p className="text-gray-500 dark:text-gray-400">Date: <span className="text-gray-800 dark:text-gray-200 font-semibold">{viewRecord.date}</span></p>
                 </div>
                 <div className="border-t pt-2">
                    <p className="font-semibold mb-1">Apparatus Used:</p>
                    {viewRecord.apparatusUsed.map((item, i) => {
                       const app = apparatusList.find(a => a.id === item.apparatusId);
                       return <div key={i} className="text-gray-600 dark:text-gray-400">• {app?.name}: {item.quantity}</div>
                    })}
                 </div>
                 <div className="border-t pt-2 bg-gray-50 dark:bg-slate-800 p-2 rounded">
                    <p className="text-xs text-gray-500 dark:text-gray-400 uppercase font-bold mb-1">Workflow History</p>
                    <p className="text-xs text-gray-700 dark:text-gray-300">Created by: {viewRecord.teacherName}</p>
                    {viewRecord.verifiedBy && <p className="text-xs text-purple-700">✓ Verified by {viewRecord.verifiedBy} on {new Date(viewRecord.verifiedAt!).toLocaleDateString()}</p>}
                    {viewRecord.approvedBy && <p className="text-xs text-green-700">✓ Approved by {viewRecord.approvedBy} on {new Date(viewRecord.approvedAt!).toLocaleDateString()}</p>}
                 </div>
              </div>
           </div>
        </div>
      )}

      {/* Action / Audit Modal */}
      {actionModal && (
         <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white dark:bg-slate-900 rounded-xl shadow-xl max-w-md w-full p-6">
               <h3 className="font-bold text-lg mb-2 capitalize">{actionModal.action.toLowerCase()} Record</h3>
               
               <form onSubmit={handleActionSubmit}>
                  {actionModal.isSelfApproval && actionModal.action === 'APPROVE' && (
                      <div className="bg-red-50 border border-red-200 p-3 rounded mb-3 text-sm text-red-700">
                          <p className="font-bold flex items-center gap-1"><ShieldAlert size={16}/> Self-Approval Detected</p>
                          <p className="mt-1">You are approving a record you created. An <strong>Audit Note</strong> is mandatory for inspection purposes.</p>
                          <div className="mt-2">
                              <label className="block text-xs font-bold uppercase mb-1">Audit / Exception Note</label>
                              <textarea required name="auditNote" className="w-full border border-red-300 rounded p-2 text-sm" placeholder="e.g. Single Science Teacher in School" rows={2}></textarea>
                          </div>
                      </div>
                  )}
               
                  <label className="block text-sm text-gray-600 dark:text-gray-400 mb-1">Remarks (Optional)</label>
                  <textarea name="remarks" className="w-full border rounded p-2 text-sm" rows={2} placeholder="Enter comments..."></textarea>
                  
                  <div className="flex justify-end gap-2 mt-4">
                     <button type="button" onClick={() => setActionModal(null)} className="px-3 py-1 text-gray-500 dark:text-gray-400">Cancel</button>
                     <button type="submit" className="px-4 py-1 bg-blue-600 text-white rounded">Confirm</button>
                  </div>
               </form>
            </div>
         </div>
      )}
    </div>
  );
};

export default UsageRegister;