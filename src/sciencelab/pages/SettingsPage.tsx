import React, { useState, useEffect } from 'react';
import { StorageService } from '../services/storage';
import { SchoolSettings } from '../types';
import { Loader2 } from 'lucide-react';

const SettingsPage = () => {
  const [settings, setSettings] = useState<SchoolSettings>({} as SchoolSettings);
  const [saved, setSaved] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadSettings = async () => {
      setIsLoading(true);
      const data = await StorageService.getSettings();
      setSettings(data);
      setIsLoading(false);
    };
    loadSettings();
  }, []);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    await StorageService.saveSettings(settings);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-64 space-y-4">
        <Loader2 className="animate-spin text-blue-600" size={40} />
        <p className="text-gray-500 dark:text-gray-400 animate-pulse font-medium">Loading Settings...</p>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
       <div>
           <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-200">System Settings</h1>
           <p className="text-gray-500 dark:text-gray-400 text-sm">Configure school details for reports</p>
       </div>

       <div className="bg-white dark:bg-slate-900 p-6 rounded-lg shadow-sm border border-gray-200 dark:border-slate-700">
         <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">School Name</label>
              <input 
                required 
                value={settings.schoolName || ''} 
                onChange={e => setSettings({...settings, schoolName: e.target.value})} 
                placeholder="Enter school name"
                className="w-full border rounded p-2" 
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Laboratory Name</label>
              <input 
                required 
                value={settings.labName || ''} 
                onChange={e => setSettings({...settings, labName: e.target.value})} 
                placeholder="e.g. Science Laboratory"
                className="w-full border rounded p-2" 
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Current Academic Year</label>
              <input 
                required 
                value={settings.currentAcademicYear || ''} 
                onChange={e => setSettings({...settings, currentAcademicYear: e.target.value})} 
                placeholder="e.g. 2025-26"
                className="w-full border rounded p-2" 
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Head of School (Principal)</label>
              <input 
                required 
                value={settings.headOfSchool || ''} 
                onChange={e => setSettings({...settings, headOfSchool: e.target.value})} 
                placeholder="Enter principal name"
                className="w-full border rounded p-2" 
              />
            </div>
            <div className="pt-4 flex items-center justify-between">
              {saved && <span className="text-green-600 text-sm font-medium animate-pulse">Settings Saved Successfully!</span>}
              <button type="submit" className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700 ml-auto">
                Save Settings
              </button>
            </div>
         </form>
       </div>
       
       <div className="bg-green-50 p-4 rounded text-sm text-green-800">
         <p><strong>✅ Cloud Sync:</strong> Settings are now saved to MongoDB. They will stay the same whether you use mobile or laptop.</p>
       </div>
    </div>
  );
};

export default SettingsPage;