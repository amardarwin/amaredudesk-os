import React, { useState, useEffect } from 'react';
import { StorageService } from '../services/storage';
import { Apparatus, BrokenRecord, RecordStatus, UserRole } from '../types';
import { AlertTriangle, Plus, Trash2, CheckCircle, XCircle, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const BrokenRegister = () => {
  const { user, hasRole } = useAuth();
  const [records, setRecords] = useState<BrokenRecord[]>([]);
  const [apparatusList, setApparatusList] = useState<Apparatus[]>([]);
  const [isFormOpen, setIsFormOpen] = useState(false);

  const canVerify = hasRole([UserRole.LAB_INCHARGE]);
  const canApprove = hasRole([UserRole.SCHOOL_HEAD]);
  const canDelete = hasRole([UserRole.LAB_INCHARGE, UserRole.SCHOOL_HEAD]);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const brokenData = await StorageService.getBroken(); 
      setRecords(brokenData);

      const appData = await StorageService.getApparatus(); 
      setApparatusList(appData);
    } catch (error) {
      console.error("Broken records load karne mein error:", error);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!user) return;
    
    const formData = new FormData(e.currentTarget);
    
    const record: BrokenRecord = {
      id: Date.now().toString(),
      schoolCode: user.schoolCode, 
      date: formData.get('date') as string,
      apparatusId: formData.get('apparatusId') as string,
      quantity: Number(formData.get('quantity')),
      reason: formData.get('reason') as string,
      repairable: formData.get('repairable') === 'yes',
      remarks: formData.get('remarks') as string,
      teacherName: formData.get('teacherName') as string,
      createdBy: user.id,
      status: canVerify ? RecordStatus.VERIFIED : RecordStatus.SUBMITTED,
      verifiedBy: canVerify ? user.name : undefined,
    };

    await StorageService.addBroken(record); 
    await loadData(); 
    setIsFormOpen(false);
  };

  // ✅ NAYA: Delete aur Alarm wala Function
  const handleStatusChange = async (recordId: string, nextStatus: RecordStatus) => {
    if (!user) return;
    await StorageService.updateBrokenStatus(recordId, nextStatus, user);
    await loadData();
  };

  const handleDelete = async (recordId: string, itemName: string, qty: number) => {
    const confirmDelete = window.confirm(
      `⚠️ ALARM / WARNING!\n\nKya aap sach mein ${qty}x '${itemName}' ki tooti hui entry delete karna chahte hain?\n\nYeh karne se aapke Lab Stock mein wapas ${qty} piece automatic add ho jayenge!`
    );

    if (confirmDelete) {
      await StorageService.deleteBroken(recordId);
      await loadData(); 
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
           <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-200 flex items-center gap-2">
             <AlertTriangle className="text-red-500" />
             Broken / Lost Register
           </h1>
           <p className="text-gray-500 dark:text-gray-400 text-sm">Track damages and breakages</p>
        </div>
        <button 
          onClick={() => setIsFormOpen(true)}
          className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 shadow-sm"
        >
          <Plus size={18} /> Log Incident
        </button>
      </div>

      {isFormOpen && (
        <div className="bg-white dark:bg-slate-900 p-6 rounded-lg shadow-md border border-gray-200 dark:border-slate-800 transition-colors">
           <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase mb-1">Date</label>
                <input required type="date" name="date" title="Select date" className="w-full border rounded p-2" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase mb-1">Item</label>
                <select required name="apparatusId" title="Select apparatus" className="w-full border rounded p-2">
                  <option value="">Select Apparatus</option>
                  {apparatusList.map(a => <option key={a.id} value={a.id}>{a.name} ({a.specification})</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase mb-1">Quantity</label>
                <input required type="number" min="1" name="quantity" placeholder="Qty" className="w-full border rounded p-2" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase mb-1">Reason for Breakage</label>
                <input required name="reason" className="w-full border rounded p-2" placeholder="e.g. Slipped from hand" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase mb-1">Repairable?</label>
                <select name="repairable" title="Is item repairable" className="w-full border rounded p-2">
                  <option value="no">No</option>
                  <option value="yes">Yes</option>
                </select>
              </div>
               <div>
                <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase mb-1">Teacher Name</label>
                <input required name="teacherName" placeholder="Teacher name" className="w-full border rounded p-2" defaultValue={user?.name} />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase mb-1">Remarks</label>
                <textarea name="remarks" placeholder="Additional notes" className="w-full border rounded p-2" rows={2} />
              </div>

              <div className="md:col-span-2 flex justify-end gap-3 pt-2">
                 <button type="button" onClick={() => setIsFormOpen(false)} className="px-4 py-2 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:bg-slate-800 rounded">Cancel</button>
                 <button type="submit" className="px-6 py-2 bg-red-600 text-white rounded hover:bg-red-700">Save Record</button>
              </div>
           </form>
        </div>
      )}

      {/* Main List - FIXED FOR MOBILE SCROLL & TAILWIND WARNINGS */}
      <div className="bg-white dark:bg-slate-900 rounded-lg shadow-sm border border-gray-200 dark:border-slate-800 overflow-hidden w-full transition-colors">
        <div className="overflow-x-auto w-full">
          <table className="w-full text-left text-sm min-w-150"> 
            <thead className="bg-gray-50 dark:bg-slate-800 text-gray-600 dark:text-gray-300 uppercase">
               <tr>
                 <th className="p-3 whitespace-nowrap">Date</th>
                 <th className="p-3 min-w-37.5">Item</th>
                 <th className="p-3 text-right">Qty</th>
                 <th className="p-3 min-w-37.5">Reason</th>
                 <th className="p-3">Condition</th>
                 <th className="p-3">Approval Flow</th>
                 <th className="p-3 whitespace-nowrap">Teacher</th>
                 <th className="p-3 text-right">Action</th>
               </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-slate-800">
               {[...records].reverse().map(r => {
                 const item = apparatusList.find(a => a.id === r.apparatusId);
                 const itemName = item?.name || 'Unknown';
                 return (
                   <tr key={r.id} className="hover:bg-gray-50 dark:bg-slate-800 dark:hover:bg-slate-800/50">
                     <td className="p-3 whitespace-nowrap">{new Date(r.date).toLocaleDateString()}</td>
                     <td className="p-3 font-medium">{itemName}</td>
                     <td className="p-3 font-bold text-red-600 text-right">-{r.quantity}</td>
                     <td className="p-3">{r.reason}</td>
                     <td className="p-3">
                       {r.repairable 
                         ? <span className="text-yellow-600 bg-yellow-50 px-2 py-1 rounded text-xs">Repairable</span>
                         : <span className="text-gray-600 dark:text-gray-400 bg-gray-100 dark:bg-slate-800 px-2 py-1 rounded text-xs">Scrap</span>
                       }
                     </td>
                     <td className="p-3 whitespace-nowrap">
                       {(r.status || RecordStatus.SUBMITTED) === RecordStatus.SUBMITTED && (
                         <span className="text-amber-700 bg-amber-100 px-2 py-1 rounded-full text-xs font-bold">Pending Lab Incharge</span>
                       )}
                       {r.status === RecordStatus.VERIFIED && (
                         <span className="text-purple-700 bg-purple-100 px-2 py-1 rounded-full text-xs font-bold">Verified → Pending Head</span>
                       )}
                       {r.status === RecordStatus.APPROVED && (
                         <span className="text-emerald-700 bg-emerald-100 px-2 py-1 rounded-full text-xs font-bold">Approved by Head</span>
                       )}
                       {r.status === RecordStatus.REJECTED && (
                         <span className="text-red-700 bg-red-100 px-2 py-1 rounded-full text-xs font-bold">Rejected</span>
                       )}
                     </td>
                     <td className="p-3 whitespace-nowrap">{r.teacherName}</td>
                     <td className="p-3 text-right whitespace-nowrap">
                       <div className="inline-flex items-center gap-1">
                          {canVerify && (r.status || RecordStatus.SUBMITTED) === RecordStatus.SUBMITTED && (
                            <button
                              onClick={() => handleStatusChange(r.id, RecordStatus.VERIFIED)}
                              className="inline-flex items-center gap-1 bg-purple-600 hover:bg-purple-700 text-white px-2.5 py-1 rounded-lg text-xs font-bold"
                              title="Verify & Forward to School Head"
                            >
                              <ShieldCheck size={14} /> Verify
                            </button>
                          )}
                          {canApprove && r.status === RecordStatus.VERIFIED && (
                            <>
                              <button
                                onClick={() => handleStatusChange(r.id, RecordStatus.APPROVED)}
                                className="inline-flex items-center gap-1 bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1 rounded-lg text-xs font-bold"
                                title="Final Approve"
                              >
                                <CheckCircle size={14} /> Approve
                              </button>
                              <button
                                onClick={() => handleStatusChange(r.id, RecordStatus.REJECTED)}
                                className="inline-flex items-center gap-1 bg-rose-600 hover:bg-rose-700 text-white px-2.5 py-1 rounded-lg text-xs font-bold"
                                title="Reject"
                              >
                                <XCircle size={14} /> Reject
                              </button>
                            </>
                          )}
                          {canDelete && (
                            <button 
                               onClick={() => handleDelete(r.id, itemName, r.quantity)} 
                               className="text-red-500 hover:bg-red-50 p-1.5 rounded transition-colors"
                               title="Delete Entry"
                            >
                               <Trash2 size={16} />
                            </button>
                          )}
                       </div>
                     </td>
                   </tr>
                 );
               })}
               {records.length === 0 && <tr><td colSpan={8} className="p-6 text-center text-gray-400 dark:text-gray-500 dark:text-gray-400">No records found.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default BrokenRegister;