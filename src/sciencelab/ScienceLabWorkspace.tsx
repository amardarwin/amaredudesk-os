import React, { useState, useRef, useEffect } from 'react';
import { LabAuthProvider } from './context/AuthContext';
import Dashboard from './pages/Dashboard';
import Inventory from './pages/Inventory';
import PurchaseRegister from './pages/PurchaseRegister';
import UsageRegister from './pages/UsageRegister';
import BrokenRegister from './pages/BrokenRegister';
import Reports from './pages/Reports';
import SettingsPage from './pages/SettingsPage';
import { StorageService } from './services/storage';
import { setActiveSchoolId, subscribeCloudSection } from '../services/cloudSync';
import {
  LayoutDashboard, FlaskConical, ShoppingCart, ClipboardList,
  AlertTriangle, FileText, Settings, Download, Upload
} from 'lucide-react';

interface ScienceLabWorkspaceProps {
  currentUser: { uid?: string; id?: string; name: string; email?: string; role: string; schoolId?: string; isLabIncharge?: boolean; assignments?: { classLevel: string; section?: string; subject?: string }[] };
  onToast?: (msg: string) => void;
}

const LAB_TABS = [
  { id: 'dashboard', label: 'Lab Dashboard', icon: LayoutDashboard },
  { id: 'inventory', label: 'Stock Inventory', icon: FlaskConical },
  { id: 'usage', label: 'Usage Register', icon: ClipboardList },
  { id: 'purchase', label: 'Purchase Register', icon: ShoppingCart },
  { id: 'broken', label: 'Broken Register', icon: AlertTriangle },
  { id: 'reports', label: 'Audit Reports', icon: FileText },
  { id: 'settings', label: 'Lab Settings', icon: Settings },
] as const;

type LabTabId = (typeof LAB_TABS)[number]['id'];

export const ScienceLabWorkspace: React.FC<ScienceLabWorkspaceProps> = ({ currentUser, onToast }) => {
  const [subTab, setSubTab] = useState<LabTabId>('dashboard');
  const [refreshKey, setRefreshKey] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setActiveSchoolId(currentUser.schoolId || 'SCHOOL001');
    const unsub = subscribeCloudSection('scienceLabState', () => {
      setRefreshKey((k) => k + 1);
    }, currentUser.schoolId || 'SCHOOL001');
    return () => unsub();
  }, [currentUser.schoolId]);

  const handleNavigate = (target: string) => {
    const valid = LAB_TABS.find((t) => t.id === target);
    setSubTab(valid ? valid.id : 'dashboard');
  };

  const handleExport = () => {
    const data = StorageService.exportFullBackup();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `AmaREduDesk_ScienceLab_Backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onToast?.('Science Lab JSON backup downloaded!');
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(String(ev.target?.result || '{}'));
        StorageService.importFullBackup(parsed);
        setRefreshKey((k) => k + 1);
        onToast?.('Science Lab records restored from backup!');
      } catch {
        onToast?.('Invalid Science Lab JSON backup file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <LabAuthProvider portalUser={currentUser} onNavigateTab={handleNavigate}>
      <div className="space-y-5">
        {/* Sub-Navigation & Backup Bar */}
        <div className="no-print bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
              <FlaskConical size={13} /> Science Lab Record &amp; Stock Register (Offline-First)
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-700 transition"
              >
                <Upload size={13} /> Import Lab JSON
              </button>
              <input ref={fileRef} type="file" accept=".json" onChange={handleImport} className="hidden" />
              <button
                onClick={handleExport}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-700 transition"
              >
                <Download size={13} /> Backup Lab JSON
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-slate-700">
            {LAB_TABS.map((t) => {
              const Icon = t.icon;
              const active = subTab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setSubTab(t.id)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                    active
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600'
                  }`}
                >
                  <Icon size={15} />
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Science Lab Page */}
        <div key={`${subTab}-${refreshKey}`}>
          {subTab === 'dashboard' && <Dashboard />}
          {subTab === 'inventory' && <Inventory />}
          {subTab === 'usage' && <UsageRegister />}
          {subTab === 'purchase' && <PurchaseRegister />}
          {subTab === 'broken' && <BrokenRegister />}
          {subTab === 'reports' && <Reports />}
          {subTab === 'settings' && <SettingsPage />}
        </div>
      </div>
    </LabAuthProvider>
  );
};

export default ScienceLabWorkspace;
