import React, { useEffect, useState } from 'react';
import { StorageService } from '../services/storage';
import { useAuth } from '../context/AuthContext';
import { Apparatus, UsageRecord, RecordStatus, UserRole } from '../types';
import { AlertCircle, FlaskConical, Layers, History, Clock, CheckCircle, FileText, Loader2, CalendarRange } from 'lucide-react';
import { LabLink as Link } from '../context/AuthContext';
import { getCurrentSession, generateSessionList } from '../utils/session';

const Dashboard = () => {
  const { user, hasRole } = useAuth();
  const [apparatus, setApparatus] = useState<Apparatus[]>([]);
  const [usage, setUsage] = useState<UsageRecord[]>([]);
  const [lowStock, setLowStock] = useState<Apparatus[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [selectedSession, setSelectedSession] = useState(getCurrentSession());
  const sessionsList = generateSessionList(2024);

  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      try {
        const [appData, usageData] = await Promise.all([
          StorageService.getApparatus(),
          StorageService.getUsage()
        ]);
        
        setApparatus(appData);
        setLowStock(appData.filter((item: Apparatus) => item.totalQuantity <= item.minQuantity));
        
        const [startYear, endYear] = selectedSession.split('-');
        const sessionStartDate = new Date(`${startYear}-04-01`);
        const sessionEndDate = new Date(`${endYear}-03-31`);

        const filteredUsage = usageData.filter((record: UsageRecord) => {
           const recordDate = new Date(record.date);
           return recordDate >= sessionStartDate && recordDate <= sessionEndDate;
        });

        setUsage(filteredUsage);
      } catch (error) {
        console.error("Dashboard par data laane mein error:", error);
      } finally {
        setIsLoading(false);
      }
    };

    loadData();
  }, [selectedSession]);

  const pendingApprovals = usage.filter(u => u.status === RecordStatus.VERIFIED).length;
  const pendingVerifications = usage.filter(u => u.status === RecordStatus.SUBMITTED).length;
  const myDrafts = usage.filter(u => u.createdBy === user?.id && u.status === RecordStatus.DRAFT).length;
  const myTotal = usage.filter(u => u.createdBy === user?.id).length;

  const getRoleWidgets = () => {
    if (user?.role === UserRole.SCHOOL_HEAD) {
      return [
        { label: 'Pending Approvals', value: pendingApprovals, icon: <Clock size={24} className="text-orange-500" />, color: 'bg-orange-50 dark:bg-orange-950/40', borderColor: 'border-orange-100 dark:border-orange-900/50' },
        { label: 'Total Verified Records', value: usage.filter(u => u.status === RecordStatus.APPROVED).length, icon: <CheckCircle size={24} className="text-green-500" />, color: 'bg-green-50 dark:bg-green-950/40', borderColor: 'border-green-100 dark:border-green-900/50' },
        { label: 'Total Inventory Items', value: apparatus.length, icon: <FlaskConical size={24} className="text-blue-500" />, color: 'bg-blue-50 dark:bg-blue-950/40', borderColor: 'border-blue-100 dark:border-blue-900/50' },
      ];
    }
    if (user?.role === UserRole.LAB_INCHARGE) {
      return [
        { label: 'Pending Verifications', value: pendingVerifications, icon: <Clock size={24} className="text-purple-500" />, color: 'bg-purple-50 dark:bg-purple-950/40', borderColor: 'border-purple-100 dark:border-purple-900/50' },
        { label: 'Low Stock Alerts', value: lowStock.length, icon: <AlertCircle size={24} className="text-red-500" />, color: 'bg-red-50 dark:bg-red-950/40', borderColor: 'border-red-100 dark:border-red-900/50' },
        { label: 'Total Inventory', value: apparatus.length, icon: <FlaskConical size={24} className="text-blue-500" />, color: 'bg-blue-50 dark:bg-blue-950/40', borderColor: 'border-blue-100 dark:border-blue-900/50' },
      ];
    }
    return [
      { label: 'My Drafts', value: myDrafts, icon: <FileText size={24} className="text-gray-500 dark:text-gray-400" />, color: 'bg-gray-50 dark:bg-gray-800/50', borderColor: 'border-gray-100 dark:border-gray-700' },
      { label: 'My Submitted Records', value: myTotal, icon: <Layers size={24} className="text-blue-500" />, color: 'bg-blue-50 dark:bg-blue-950/40', borderColor: 'border-blue-100 dark:border-blue-900/50' },
      { label: 'Inventory Search', value: apparatus.length, icon: <FlaskConical size={24} className="text-green-500" />, color: 'bg-green-50 dark:bg-green-950/40', borderColor: 'border-green-100 dark:border-green-900/50' },
    ];
  };

  const formatDate = (dateString: string | undefined | null) => {
    if (!dateString) return "No Date";
    return new Date(dateString).toLocaleDateString('en-GB');
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-full min-h-[50vh] space-y-4">
        <Loader2 className="animate-spin text-blue-600" size={40} />
        <p className="text-gray-500 dark:text-gray-400 animate-pulse font-medium">Loading Dashboard Data...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      
      {/* Header with Session Dropdown */}
      <div className="flex justify-between items-center bg-white dark:bg-slate-900 p-4 rounded-xl shadow-sm border border-gray-100 dark:border-slate-800 transition-colors">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 dark:text-white">Welcome, {user?.name}</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">Dashboard Overview • {formatDate(new Date().toISOString())}</p>
        </div>
        
        <div className="flex items-center gap-3 bg-blue-50/50 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/50 py-2 px-4 rounded-lg">
          <CalendarRange size={18} className="text-blue-600 dark:text-blue-400" />
          <div className="flex flex-col">
            <label className="text-[10px] font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">Academic Session</label>
            <select 
              title="Select academic session"
              value={selectedSession}
              onChange={(e) => setSelectedSession(e.target.value)}
              className="text-sm font-bold text-gray-800 dark:text-white bg-transparent outline-none cursor-pointer"
            >
              {sessionsList.map((session) => (
                <option key={session} value={session} className="dark:bg-slate-800">{session}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {getRoleWidgets().map((stat, idx) => (
          <div key={idx} className={`${stat.color} p-6 rounded-xl shadow-sm border ${stat.borderColor} flex items-center justify-between hover:shadow-md transition-all`}>
            <div>
              <p className="text-gray-600 dark:text-gray-300 text-sm font-medium">{stat.label}</p>
              <p className="text-3xl font-bold mt-2 text-gray-800 dark:text-white">{stat.value}</p>
            </div>
            <div className="p-3 bg-white dark:bg-slate-800 rounded-full shadow-sm">
              {stat.icon}
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {hasRole([UserRole.LAB_INCHARGE]) && (
          <div className="bg-white dark:bg-slate-900 p-6 rounded-xl shadow-sm border border-gray-200 dark:border-slate-800 transition-colors">
            <div className="flex justify-between items-center mb-4">
              <h2 className="font-bold text-lg text-gray-800 dark:text-white flex items-center gap-2">
                <AlertCircle size={18} className="text-red-500" />
                Low Stock Alerts
              </h2>
              <Link to="/inventory" className="text-blue-600 dark:text-blue-400 text-sm hover:underline">Manage Stock</Link>
            </div>
            {lowStock.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-gray-50 dark:bg-slate-800 text-gray-500 dark:text-gray-400">
                    <tr>
                      <th className="p-2">Item Name</th>
                      <th className="p-2">Current</th>
                      <th className="p-2">Min. Req</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lowStock.slice(0, 5).map(item => (
                      <tr key={item.id} className="border-b dark:border-slate-800 last:border-0">
                        <td className="p-2 font-medium dark:text-gray-200">{item.name}</td>
                        <td className="p-2 text-red-600 font-bold">{item.totalQuantity} {item.unit}</td>
                        <td className="p-2 text-gray-500 dark:text-gray-400">{item.minQuantity}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-gray-400 dark:text-gray-500 dark:text-gray-400 text-center py-4">Stock levels are healthy.</p>
            )}
          </div>
        )}

        <div className="bg-white dark:bg-slate-900 p-6 rounded-xl shadow-sm border border-gray-200 dark:border-slate-800 lg:col-span-1 transition-colors">
           <div className="flex justify-between items-center mb-4">
            <h2 className="font-bold text-lg text-gray-800 dark:text-white flex items-center gap-2">
              <History size={18} className="text-blue-500" />
              Recent Activities ({selectedSession})
            </h2>
             <Link to="/usage" className="text-blue-600 dark:text-blue-400 text-sm hover:underline">View All</Link>
          </div>
          {usage.length > 0 ? (
             <div className="space-y-4">
               {usage
                  .filter(u => !hasRole([UserRole.SCHOOL_HEAD, UserRole.LAB_INCHARGE]) ? u.createdBy === user?.id : true)
                  .slice(-5).reverse().map(u => (
                 <div key={u.id} className="flex items-start gap-3 pb-3 border-b dark:border-slate-800 last:border-0 last:pb-0">
                   <div className={`text-[10px] font-bold px-2 py-1 rounded w-16 text-center shrink-0
                      ${u.status === RecordStatus.APPROVED ? 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400' : ''}
                      ${u.status === RecordStatus.VERIFIED ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-400' : ''}
                      ${u.status === RecordStatus.SUBMITTED ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-400' : ''}
                      ${u.status === RecordStatus.REJECTED ? 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400' : ''}
                      ${u.status === RecordStatus.DRAFT ? 'bg-gray-100 dark:bg-slate-800 text-gray-700 dark:text-gray-300 dark:bg-gray-800 dark:text-gray-400' : ''}
                   `}>
                     {u.status}
                   </div>
                   <div className="min-w-0">
                     <p className="font-medium text-gray-800 dark:text-gray-200 truncate">{u.activity}</p>
                     <p className="text-xs text-gray-500 dark:text-gray-400">{formatDate(u.date)} • {u.teacherName}</p>
                   </div>
                 </div>
               ))}
             </div>
          ) : (
            <p className="text-gray-400 dark:text-gray-500 dark:text-gray-400 text-center py-4">No records found for {selectedSession}.</p>
          )}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;