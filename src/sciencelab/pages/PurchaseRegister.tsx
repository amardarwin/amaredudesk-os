import React, { useState, useEffect } from 'react';
import { StorageService } from '../services/storage';
import { Purchase, UserRole } from '../types';
import { PlusCircle, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const PurchaseRegister = () => {
  const { user, hasRole } = useAuth();
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [isFormOpen, setIsFormOpen] = useState(false);

  // ✅ SECURITY LOCK: Sirf LAB_INCHARGE aur SUPER_ADMIN hi delete kar sakte hain
  const canDelete = hasRole([UserRole.LAB_INCHARGE, UserRole.SUPER_ADMIN]);

  const loadData = async () => {
    try {
      const purchaseData = await StorageService.getPurchases();
      setPurchases(purchaseData);
    } catch (error) {
      console.error("Data load error:", error);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!user) return;

    const formData = new FormData(e.currentTarget);
    const qty = Number(formData.get('quantity'));
    const cost = Number(formData.get('costPerUnit'));

    const newPurchase: Purchase = {
      id: Date.now().toString(),
      schoolCode: user.schoolCode, 
      date: formData.get('date') as string,
      // Ab hum ID ki jagah direct item ka naam save kar rahe hain (Decoupled from Stock)
      apparatusId: formData.get('apparatusId') as string, 
      quantity: qty,
      supplier: formData.get('supplier') as string,
      billNumber: formData.get('billNumber') as string,
      costPerUnit: cost,
      totalCost: qty * cost,
      academicYear: formData.get('academicYear') as string,
      createdBy: user.id,
    };

    await StorageService.addPurchase(newPurchase);
    await loadData(); // Naya data wapas layega
    setIsFormOpen(false);
  };

  // ✅ Delete aur Alarm wala Function
  const handleDelete = async (purchaseId: string, itemName: string, qty: number) => {
    // 🚨 ALARM / WARNING Box
    const confirmDelete = window.confirm(
      `⚠️ ALARM / WARNING!\n\nKya aap sach mein ${qty}x '${itemName}' ki purchase entry delete karna chahte hain?\n\nYeh action wapas nahi hoga!`
    );

    if (confirmDelete) {
      await StorageService.deletePurchase(purchaseId);
      await loadData(); // Table wapas refresh ho jayegi
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
           <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-200">Purchase Register</h1>
           <p className="text-gray-500 dark:text-gray-400 text-sm">Log new bills and purchase history</p>
        </div>
        <button 
          onClick={() => setIsFormOpen(true)}
          className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 shadow-sm"
        >
          <PlusCircle size={18} /> Add Entry
        </button>
      </div>

      {isFormOpen && (
        <div className="bg-white dark:bg-slate-900 p-6 rounded-lg shadow-md border border-gray-200 dark:border-slate-800 animate-in fade-in slide-in-from-top-4 transition-colors">
           <h3 className="font-bold text-lg mb-4 dark:text-white">New Purchase Entry</h3>
           <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase mb-1">Date</label>
                <input required type="date" name="date" title="Select date" className="w-full border rounded p-2" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase mb-1">Academic Year</label>
                <input required name="academicYear" defaultValue="2024-2025" placeholder="e.g. 2024-2025" className="w-full border rounded p-2" />
              </div>
              
              {/* ✅ NAYA: Dropdown hata kar simple Text Box laga diya */}
              <div>
                <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase mb-1">Item Name</label>
                <input 
                  required 
                  type="text" 
                  name="apparatusId" 
                  title="Enter Item Name" 
                  placeholder="e.g. Beaker 250ml Borosilicate" 
                  className="w-full border dark:border-slate-700 rounded p-2 bg-white dark:bg-slate-800 dark:text-white" 
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase mb-1">Supplier Name</label>
                <input required name="supplier" className="w-full border rounded p-2" placeholder="e.g. Science World" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase mb-1">Bill Number</label>
                <input required name="billNumber" placeholder="e.g. INV-001" className="w-full border rounded p-2" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase mb-1">Quantity</label>
                <input required type="number" min="1" name="quantity" placeholder="0" className="w-full border rounded p-2" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 dark:text-gray-400 uppercase mb-1">Cost Per Unit (₹)</label>
                <input required type="number" min="0" step="0.01" name="costPerUnit" placeholder="0.00" className="w-full border rounded p-2" />
              </div>
              <div className="md:col-span-2 lg:col-span-3 flex justify-end gap-3 mt-4">
                 <button type="button" onClick={() => setIsFormOpen(false)} className="px-4 py-2 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:bg-slate-800 rounded">Cancel</button>
                 <button type="submit" className="px-6 py-2 bg-green-600 text-white rounded hover:bg-green-700">Save Record</button>
              </div>
           </form>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 rounded-lg shadow-sm border border-gray-200 dark:border-slate-800 overflow-hidden transition-colors">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 dark:bg-slate-800 text-gray-600 dark:text-gray-400 uppercase">
               <tr>
                 <th className="p-3">Date</th>
                 <th className="p-3">Item Name</th>
                 <th className="p-3">Supplier / Bill</th>
                 <th className="p-3 text-right">Qty</th>
                 <th className="p-3 text-right">Cost</th>
                 <th className="p-3 text-right">Action</th>
               </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {[...purchases].reverse().map(p => {
                // ✅ Ab hum direct typed kiya hua naam table mein dikhayenge
                const itemName = p.apparatusId; 
                
                return (
                  <tr key={p.id} className="hover:bg-gray-50 dark:bg-slate-800 dark:hover:bg-slate-800/50">
                    <td className="p-3">{new Date(p.date).toLocaleDateString('en-GB')}</td>
                    <td className="p-3 font-medium text-gray-800 dark:text-gray-200">{itemName}</td>
                    <td className="p-3">
                      <div>{p.supplier}</div>
                      <div className="text-xs text-gray-500 dark:text-gray-400">Bill: {p.billNumber}</div>
                    </td>
                    <td className="p-3 text-right font-bold text-green-600">+{p.quantity}</td>
                    <td className="p-3 text-right dark:text-gray-300">₹{p.totalCost.toFixed(2)}</td>
                    <td className="p-3 text-right">
                       {/* ✅ Delete Button sirf LAB_INCHARGE aur SUPER_ADMIN ke liye */}
                       {canDelete && (
                       <button 
                          onClick={() => handleDelete(p.id, itemName, p.quantity)} 
                          className="text-red-500 hover:bg-red-50 p-2 rounded transition-colors"
                          title="Delete Entry"
                       >
                          <Trash2 size={18} />
                       </button>
                       )}
                    </td>
                  </tr>
                );
              })}
              {purchases.length === 0 && <tr><td colSpan={6} className="p-6 text-center text-gray-400 dark:text-gray-500 dark:text-gray-400">No purchase records found.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default PurchaseRegister;