import React, { useRef } from 'react';
import { SchoolSettings } from '../types';
import { Building2, Save, Trash2, Shield, Printer, Download, CheckCircle2, Lock, Unlock, UserCheck, Upload, MapPin } from 'lucide-react';
import { triggerPrint } from '../utils/printHelper';

interface SettingsViewProps {
  schoolSettings?: SchoolSettings;
  setSchoolSettings?: (settings: SchoolSettings) => void;
  onFactoryReset?: () => void;
  isInchargeMode?: boolean;
  onToggleInchargeMode?: () => void;
  currentUser?: any;
}

const SettingsView: React.FC<SettingsViewProps> = ({
  schoolSettings = { name: '', address: '', session: '' },
  setSchoolSettings = (settings: SchoolSettings) => { },
  onFactoryReset,
  isInchargeMode = false,
  onToggleInchargeMode,
  currentUser
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const json = event.target?.result as string;
        const parsed = JSON.parse(json);
        if (parsed && confirm("Restore backup? This will overwrite your current settings and data.")) {
          localStorage.setItem('smartedudesk_v2_storage', json);
          window.location.reload();
        }
      } catch (err) { alert("Error: Invalid backup file."); }
    };
    reader.readAsText(file);
  };

  // Teachers can't toggle incharge mode
  const canToggle = currentUser?.role !== 'teacher' && onToggleInchargeMode;

  return (
    <div className="max-w-5xl mx-auto space-y-10 animate-in fade-in duration-500 transition-colors">
      <style type="text/css" media="print">
        {`@page {  margin: 8mm; } * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }`}
      </style>
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-4xl font-black text-gray-900 dark:text-white tracking-tight">System Configuration</h1>
          <p className="text-gray-500 dark:text-gray-400 font-medium">Define school identity and manage academic session data.</p>
        </div>
        <div className="flex gap-3 no-print">
          <button onClick={() => triggerPrint({ tab: 'settings', title: 'System Configuration' })} className="flex items-center gap-2 bg-white dark:bg-gray-800 border-2 border-gray-100 dark:border-gray-700 text-gray-700 dark:text-gray-300 px-6 py-3 rounded-2xl hover:bg-gray-50 dark:hover:bg-gray-700 transition-all font-black shadow-sm">
            <Printer size={20} /> Print Status
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
        <div className="lg:col-span-2 space-y-8">

          {/* 🔥 INCHARGE MODE TOGGLE — Yeh ab kaam karega! */}
          <div className={`p-8 rounded-3xl border-2 transition-all ${isInchargeMode ? 'bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800/50 shadow-xl shadow-emerald-100/50 dark:shadow-none' : 'bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800/50 shadow-xl shadow-amber-100/50 dark:shadow-none'}`}>
            <div className="flex items-start gap-6">
              <div className={`p-5 rounded-[1.5rem] shadow-sm border ${isInchargeMode ? 'bg-white dark:bg-gray-800 text-emerald-600 dark:text-emerald-400 border-emerald-100 dark:border-gray-700' : 'bg-white dark:bg-gray-800 text-amber-600 dark:text-amber-400 border-amber-100 dark:border-gray-700'}`}>
                {isInchargeMode ? <Unlock size={32} /> : <Lock size={32} />}
              </div>
              <div className="flex-1">
                <h4 className={`text-xl font-black uppercase tracking-tight ${isInchargeMode ? 'text-emerald-900 dark:text-emerald-400' : 'text-amber-900 dark:text-amber-400'}`}>
                  {isInchargeMode ? 'Incharge Mode Unlocked' : 'Incharge Controls Locked'}
                </h4>
                <p className={`text-sm font-medium mt-1 mb-6 ${isInchargeMode ? 'text-emerald-700 dark:text-emerald-500' : 'text-amber-700 dark:text-amber-500'}`}>
                  {isInchargeMode ? 'All administrative actions are enabled. Aap ab teachers add kar sakte hain aur schedule generate kar sakte hain.' : 'System is in Read-Only mode. Click the button below to unlock editing.'}
                </p>
                
                {/* 🔥 TOGGLE BUTTON — Previously missing, now added! */}
                {canToggle && (
                  <button
                    onClick={onToggleInchargeMode}
                    className={`flex items-center gap-3 px-8 py-3.5 rounded-2xl font-black text-sm uppercase tracking-wider transition-all shadow-lg active:scale-95 ${
                      isInchargeMode
                        ? 'bg-amber-500 hover:bg-amber-600 text-white shadow-amber-200 dark:shadow-none'
                        : 'bg-emerald-500 hover:bg-emerald-600 text-white shadow-emerald-200 dark:shadow-none'
                    }`}
                  >
                    {isInchargeMode ? (
                      <><Lock size={18} /> Lock System (Read-Only)</>
                    ) : (
                      <><Unlock size={18} /> Unlock Incharge Mode</>
                    )}
                  </button>
                )}
                
                {currentUser?.role === 'teacher' && (
                  <p className="text-xs font-bold text-gray-400 dark:text-gray-500 mt-2 italic">
                    Staff members cannot toggle this. Contact your School Head or Incharge.
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className={`bg-white dark:bg-gray-800 p-10 rounded-3xl shadow-sm border border-gray-100 dark:border-gray-700 space-y-8 transition-colors ${!isInchargeMode ? 'opacity-50 pointer-events-none' : ''}`}>
            <div className="flex items-center gap-3 text-indigo-600 dark:text-indigo-400 font-black text-xs uppercase tracking-[0.2em]">
              <Building2 size={18} /> Institutional Identity
            </div>
            <div className="grid grid-cols-1 gap-8">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div>
                  <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">School Name</label>
                  <input type="text" value={schoolSettings.name} onChange={(e) => setSchoolSettings({ ...schoolSettings, name: e.target.value })} disabled={!isInchargeMode} className="w-full text-xl text-gray-900 dark:text-white font-black p-4 bg-gray-50 dark:bg-gray-900 border-0 rounded-2xl focus:ring-4 focus:ring-indigo-500/10 outline-none disabled:opacity-60 transition-colors" placeholder="e.g. GHS Deon Khera" />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">Academic Session</label>
                  <input type="text" value={schoolSettings.session} onChange={(e) => setSchoolSettings({ ...schoolSettings, session: e.target.value })} disabled={!isInchargeMode} className="w-full text-base text-gray-900 dark:text-white font-bold p-4 bg-gray-50 dark:bg-gray-900 border-0 rounded-2xl focus:ring-4 focus:ring-indigo-500/10 outline-none disabled:opacity-60 transition-colors" placeholder="2024-25" />
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-black text-gray-400 uppercase tracking-widest mb-2">School Address</label>
                <input type="text" value={schoolSettings.address} onChange={(e) => setSchoolSettings({ ...schoolSettings, address: e.target.value })} disabled={!isInchargeMode} className="w-full text-base text-gray-900 dark:text-white font-bold p-4 bg-gray-50 dark:bg-gray-900 border-0 rounded-2xl focus:ring-4 focus:ring-indigo-500/10 outline-none disabled:opacity-60 transition-colors" placeholder="e.g. Deon Khera, Punjab" />
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-8">
          <div className="bg-white dark:bg-gray-800 p-10 rounded-3xl shadow-sm border border-gray-100 dark:border-gray-700 sticky top-24 transition-colors">
            <div className="text-center space-y-6">
              <div className="w-32 h-32 bg-indigo-600 rounded-[2.5rem] mx-auto flex items-center justify-center text-white font-black text-5xl shadow-2xl border-8 border-white dark:border-gray-800 transition-all">
                {schoolSettings.name.charAt(0).toUpperCase()}
              </div>
              <div>
                <h4 className="text-2xl font-black text-gray-900 dark:text-white leading-tight">{schoolSettings.name}</h4>
                <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.3em] mt-2">Public Brand Identity</p>
              </div>
              <div className="h-px bg-gray-100 dark:bg-gray-700 w-full" />
              <div className="space-y-4">
                <div className="text-xs font-bold text-gray-500 dark:text-gray-400 text-left px-2 flex items-start gap-2">
                  <MapPin size={14} className="mt-0.5 text-gray-300 dark:text-gray-600 shrink-0" />
                  <div><span className="block text-[9px] font-black text-gray-300 dark:text-gray-500 uppercase mb-1">Address</span>{schoolSettings.address || 'Not Configured'}</div>
                </div>
                <div className="text-xs font-bold text-gray-500 dark:text-gray-400 text-left px-2">
                  <span className="block text-[9px] font-black text-gray-300 dark:text-gray-500 uppercase mb-1">Session</span>{schoolSettings.session}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SettingsView;