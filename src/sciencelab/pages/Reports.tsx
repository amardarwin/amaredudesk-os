import React, { useState, useEffect } from 'react';
import { StorageService } from '../services/storage';
import { Apparatus, Purchase, UsageRecord, BrokenRecord, RecordStatus, SchoolSettings, UserRole } from '../types';
import { Printer, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext'; // ✅ NAYA: AuthContext import kiya

type ReportType = 'STOCK' | 'PURCHASE' | 'USAGE' | 'BROKEN' | 'PRACTICAL';

const Reports = () => {
  const { user, hasRole } = useAuth(); // ✅ NAYA: User aur uski power check karne ke liye
  const [activeReport, setActiveReport] = useState<ReportType>('STOCK');
  const [selectedClass, setSelectedClass] = useState('10');
  const [isLoading, setIsLoading] = useState(true);
  
  // State variables
  const [settings, setSettings] = useState<SchoolSettings>({} as SchoolSettings);
  const [apparatus, setApparatus] = useState<Apparatus[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [usage, setUsage] = useState<UsageRecord[]>([]);
  const [broken, setBroken] = useState<BrokenRecord[]>([]);

  // ✅ NAYA: Check karna ki user Boss/Incharge hai ya normal teacher
  const isLabInchargeOrHigher = hasRole([UserRole.LAB_INCHARGE, UserRole.SCHOOL_HEAD, 'SUPER_ADMIN' as UserRole]);

  useEffect(() => {
    const loadAllData = async () => {
      setIsLoading(true);
      try {
        const [settingsData, appData, purchaseData, usageData, brokenData] = await Promise.all([
          StorageService.getSettings(),
          StorageService.getApparatus(),
          StorageService.getPurchases(),
          StorageService.getUsage(),
          StorageService.getBroken()
        ]);

        setSettings(settingsData);

        setApparatus(appData);
        
        // ✅ NAYA LOGIC: Agar normal Science Teacher hai, toh sirf uska apna data dikhao
        if (!isLabInchargeOrHigher && user) {
          // Normal teacher ko sirf uske naam/ID wale records hi milenge
          setUsage(usageData.filter(u => u.teacherName === user.name || (u as any).createdBy === user.id));
          setBroken(brokenData.filter(b => b.teacherName === user.name || (b as any).createdBy === user.id));
          setPurchases([]); // Normal teacher ko purchase (paisa/bill) nahi dikhega
        } else {
          // Boss/Incharge ko sab dikhega
          setUsage(usageData);
          setBroken(brokenData);
          setPurchases(purchaseData);
        }

      } catch (error) {
        console.error("Reports load karne mein error:", error);
      } finally {
        setIsLoading(false);
      }
    };

    loadAllData();
  }, [user, isLabInchargeOrHigher]);
  
  const handlePrint = () => {
    window.print();
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-GB');
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-64 space-y-4">
        <Loader2 className="animate-spin text-blue-600" size={40} />
        <p className="text-gray-500 dark:text-gray-400 animate-pulse font-medium">Generating Reports from Database...</p>
      </div>
    );
  }

  const ReportHeader = ({ title }: { title: string }) => (
    <div className="hidden print:block mb-6 text-center border-b pb-4">
      <h1 className="text-2xl font-bold uppercase tracking-wide">{settings.schoolName || 'School Name'}</h1>
      <h2 className="text-xl font-semibold mt-1">{settings.labName || 'Science Lab'}</h2>
      <h3 className="text-lg mt-2 underline font-serif">{title}</h3>
      <p className="text-sm mt-1 italic">Academic Session: {settings.currentAcademicYear}</p>
    </div>
  );

  const ReportFooter = () => (
    <div className="hidden print:flex justify-between mt-12 pt-8 text-sm page-break-avoid">
      <div className="text-center w-1/3">
        <div className="h-16 mb-2"></div>
        <p className="border-t border-black px-4 pt-2 font-bold">Lab In-Charge</p>
        <p className="text-[10px] text-gray-500 dark:text-gray-400 uppercase">Verification Signature</p>
      </div>
      <div className="text-center w-1/3">
        <div className="h-16 mb-2"></div>
        <p className="border-t border-black px-4 pt-2 font-bold">Science Teacher</p>
        <p className="text-[10px] text-gray-500 dark:text-gray-400 uppercase">Authenticated By</p>
      </div>
      <div className="text-center w-1/3">
         <div className="h-16 mb-2"></div>
        <p className="border-t border-black px-4 pt-2 font-bold">Principal / Head</p>
        <p className="text-[10px] text-gray-500 dark:text-gray-400 uppercase">Office Seal & Sign</p>
      </div>
    </div>
  );

  // ✅ NAYA: Tabs ko permission ke hisaab se filter kiya
  const reportTabs = [
    { id: 'STOCK', label: 'Stock Register', show: true }, 
    { id: 'PURCHASE', label: 'Purchase Register', show: isLabInchargeOrHigher }, // Sirf Incharge/Head ke liye
    { id: 'BROKEN', label: 'Broken/Consumed', show: true }, 
    { id: 'PRACTICAL', label: 'Practical Log Book', show: true }
  ].filter(tab => tab.show);

  return (
    <div className="space-y-6">
      <div className="no-print flex justify-between items-center bg-white dark:bg-slate-900 p-4 rounded-xl shadow-sm border">
          <div>
            <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-200 tracking-tight">Register & Reports</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">Official records for inspection and audit</p>
          </div>
          <button onClick={handlePrint} className="bg-slate-900 hover:bg-black text-white px-6 py-2.5 rounded-lg flex items-center gap-2 shadow-md transition-all active:scale-95">
            <Printer size={18} /> Print Report
          </button>
      </div>

      <div className="no-print flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
          {reportTabs.map((type) => (
            <button 
              key={type.id} 
              onClick={() => setActiveReport(type.id as ReportType)} 
              className={`px-5 py-2.5 rounded-full text-sm font-semibold whitespace-nowrap transition-all ${activeReport === type.id ? 'bg-blue-600 text-white shadow-lg' : 'bg-white dark:bg-slate-900 text-gray-600 dark:text-gray-400 border hover:border-blue-300'}`}
            >
              {type.label}
            </button>
          ))}
      </div>
        
      {activeReport === 'PRACTICAL' && (
         <div className="no-print flex items-center gap-3 bg-amber-50 border border-amber-200 p-4 rounded-xl text-sm text-amber-900">
             <span className="font-bold">Filter by Class:</span>
             <div className="flex gap-2">
               {['6','7','8','9','10'].map(c => (
                 <button 
                  key={c} 
                  onClick={() => setSelectedClass(c)}
                  className={`w-10 h-10 rounded-lg border font-bold transition-all ${selectedClass === c ? 'bg-amber-600 text-white border-amber-700' : 'bg-white dark:bg-slate-900 text-amber-800 hover:bg-amber-100'}`}
                 >
                   {c}
                 </button>
               ))}
             </div>
         </div>
      )}

      {/* Actual Report Sheet */}
      <div className="bg-white dark:bg-slate-900 p-10 shadow-2xl min-h-[29.7cm] rounded-sm print:shadow-none print:p-0 transition-opacity duration-500">
        
        {/* STOCK REPORT */}
        {activeReport === 'STOCK' && (
          <div className="animate-in fade-in duration-300">
            <ReportHeader title="ANNUAL STOCK REGISTER" />
            <table className="w-full text-left border-collapse border-2 border-black text-xs">
              <thead>
                <tr className="bg-gray-100 dark:bg-slate-800 print:bg-gray-100 dark:bg-slate-800">
                  <th className="border-2 border-black p-2 w-10 text-center">S.No</th>
                  <th className="border-2 border-black p-2">Description of Apparatus</th>
                  <th className="border-2 border-black p-2">Specifications</th>
                  <th className="border-2 border-black p-2 text-center">Category</th>
                  <th className="border-2 border-black p-2 text-center w-24">Quantity in Hand</th>
                  <th className="border-2 border-black p-2 text-center">Location</th>
                </tr>
              </thead>
              <tbody>
                {apparatus.map((item, idx) => (
                  <tr key={item.id} className="print:break-inside-avoid">
                    <td className="border border-black p-2 text-center font-mono">{idx + 1}</td>
                    <td className="border border-black p-2 font-bold">{item.name}</td>
                    <td className="border border-black p-2">{item.specification}</td>
                    <td className="border border-black p-2 text-center">{item.category}</td>
                    <td className="border border-black p-2 text-center font-bold bg-gray-50 dark:bg-slate-800">{item.totalQuantity} {item.unit}</td>
                    <td className="border border-black p-2 text-center">{item.location}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <ReportFooter />
          </div>
        )}

        {/* PURCHASE REPORT (Sirf Incharge/Head ke liye) */}
        {activeReport === 'PURCHASE' && isLabInchargeOrHigher && (
          <div className="animate-in fade-in duration-300">
             <ReportHeader title="EQUIPMENT PROCUREMENT REGISTER" />
             <table className="w-full text-left border-collapse border-2 border-black text-xs">
              <thead>
                <tr className="bg-gray-100 dark:bg-slate-800">
                  <th className="border-2 border-black p-2">Purchase Date</th>
                  <th className="border-2 border-black p-2">Item Name</th>
                  <th className="border-2 border-black p-2">Supplier & Bill Reference</th>
                  <th className="border-2 border-black p-2 text-center">Qty</th>
                  <th className="border-2 border-black p-2 text-center">Cost (₹)</th>
                </tr>
              </thead>
              <tbody>
                {purchases.map((p) => {
                  const item = apparatus.find(a => a.id === p.apparatusId);
                  return (
                    <tr key={p.id}>
                      <td className="border border-black p-2 font-mono">{formatDate(p.date)}</td>
                      <td className="border border-black p-2 font-bold">{item?.name || 'Unknown Item'}</td>
                      <td className="border border-black p-2">{p.supplier} <br/> <span className="text-[10px] font-mono">Bill No: {p.billNumber}</span></td>
                      <td className="border border-black p-2 text-center font-bold">{p.quantity}</td>
                      <td className="border border-black p-2 text-center font-mono">{Number(p.totalCost).toLocaleString('en-IN')}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <ReportFooter />
          </div>
        )}

        {/* BROKEN REPORT */}
        {activeReport === 'BROKEN' && (
          <div className="animate-in fade-in duration-300">
             <ReportHeader title="CONSUMABLE & BROKEN REGISTER" />
             <table className="w-full text-left border-collapse border-2 border-black text-xs">
              <thead>
                <tr className="bg-gray-100 dark:bg-slate-800">
                  <th className="border-2 border-black p-2">Date</th>
                  <th className="border-2 border-black p-2">Apparatus Item</th>
                  <th className="border-2 border-black p-2 text-center">Qty</th>
                  <th className="border-2 border-black p-2">Nature of Damage / Reason</th>
                  <th className="border-2 border-black p-2">Reported By</th>
                </tr>
              </thead>
              <tbody>
                {broken.map((b) => {
                  const item = apparatus.find(a => a.id === b.apparatusId);
                  return (
                    <tr key={b.id}>
                      <td className="border border-black p-2 font-mono">{formatDate(b.date)}</td>
                      <td className="border border-black p-2 font-bold">{item?.name}</td>
                      <td className="border border-black p-2 text-center">{b.quantity}</td>
                      <td className="border border-black p-2 italic">{b.reason}</td>
                      <td className="border border-black p-2 font-medium">{b.teacherName}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <ReportFooter />
          </div>
        )}

         {/* PRACTICAL RECORD */}
         {activeReport === 'PRACTICAL' && (
          <div className="animate-in fade-in duration-300">
             <ReportHeader title={`PRACTICAL WORK LOG - CLASS ${selectedClass}`} />
             <table className="w-full text-left border-collapse border-2 border-black text-[11px]">
              <thead>
                <tr className="bg-gray-100 dark:bg-slate-800">
                  <th className="border-2 border-black p-2 text-center">No.</th>
                  <th className="border-2 border-black p-2">Date</th>
                  <th className="border-2 border-black p-2">Experiment / Activity Title</th>
                  <th className="border-2 border-black p-2">Apparatus Consumed/Used</th>
                  <th className="border-2 border-black p-2 text-center">Status</th>
                </tr>
              </thead>
              <tbody>
                {usage
                  .filter(u => u.className === selectedClass && u.status === RecordStatus.APPROVED)
                  .map((u, idx) => (
                    <tr key={u.id} className="print:break-inside-avoid">
                      <td className="border border-black p-2 text-center font-mono">{idx + 1}</td>
                      <td className="border border-black p-2 whitespace-nowrap">{formatDate(u.date)}</td>
                      <td className="border border-black p-2">
                          <p className="font-bold">{u.activity}</p>
                          <p className="text-[9px] text-gray-500 dark:text-gray-400 uppercase">Chapter: {u.chapter}</p>
                          {u.isSelfApproved && (
                              <div className="text-[9px] text-red-600 font-bold mt-1 uppercase border-t border-red-100 pt-1">
                                  * Audit: {u.auditNote}
                              </div>
                          )}
                      </td>
                      <td className="border border-black p-2">
                        <ul className="list-disc ml-4">
                          {u.apparatusUsed.map((i, index) => {
                              const item = apparatus.find(a => a.id === i.apparatusId);
                              return <li key={index} className="text-[10px]">{item?.name} ({i.quantity})</li>
                          })}
                        </ul>
                      </td>
                      <td className="border border-black p-2 text-[9px] font-mono leading-tight">
                        Teacher: {u.teacherName.split(' ')[0]}<br/>
                        Verified: {u.verifiedBy?.split(' ')[0] || 'Auto'}<br/>
                        Signed: OK
                      </td>
                    </tr>
                ))}
                {usage.filter(u => u.className === selectedClass && u.status === RecordStatus.APPROVED).length === 0 && (
                  <tr>
                    <td colSpan={5} className="p-10 text-center text-gray-400 italic bg-gray-50 dark:bg-slate-800">
                      No verified & approved practical records found for Class {selectedClass}.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            <ReportFooter />
          </div>
        )}
      </div>
    </div>
  );
};

export default Reports;