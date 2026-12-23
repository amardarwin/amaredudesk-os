import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { 
  Lock, Mail, School, Eye, EyeOff, ArrowLeft, 
  ShieldCheck, Loader2, KeyRound, Send, UserPlus, Building2
} from 'lucide-react';

type ViewMode = 'login' | 'forgot' | 'setup';

const Login: React.FC = () => {
  const { login, resetPassword, setupHeadAccount, loginError, lockoutRemaining, isFirstTimeSetup, isDemoMode, loginDemo } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [view, setView] = useState<ViewMode>(isFirstTimeSetup ? 'setup' : 'login');
  const [resetEmail, setResetEmail] = useState('');
  const [resetMessage, setResetMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Setup form state
  const [setupName, setSetupName] = useState('');
  const [setupIsTimetableIncharge, setSetupIsTimetableIncharge] = useState(true);
  const [setupIsLabIncharge, setSetupIsLabIncharge] = useState(true);
  const [setupSchoolName, setSetupSchoolName] = useState('');
  const [setupSchoolId, setSetupSchoolId] = useState('');
  const [setupEmail, setSetupEmail] = useState('');
  const [setupPassword, setSetupPassword] = useState('');
  const [setupMessage, setSetupMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading || lockoutRemaining > 0) return;
    setIsLoading(true);
    await login(email, password);
    setIsLoading(false);
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    setIsLoading(true);
    setResetMessage(null);
    const result = await resetPassword(resetEmail);
    setResetMessage({ type: result.success ? 'success' : 'error', text: result.message });
    setIsLoading(false);
  };

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    setIsLoading(true);
    setSetupMessage(null);
    const result = await setupHeadAccount(setupEmail, setupPassword, setupName, setupSchoolId, { isLabIncharge: setupIsLabIncharge, isTimetableIncharge: setupIsTimetableIncharge, schoolName: setupSchoolName });
    setSetupMessage({ type: result.success ? 'success' : 'error', text: result.message });
    setIsLoading(false);
  };

  const isLocked = lockoutRemaining > 0;

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden" 
         style={{ background: 'linear-gradient(135deg, #0f172a 0%, #1e1b4b 40%, #312e81 70%, #1e1b4b 100%)' }}>
      
      {/* Animated background elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-80 h-80 rounded-full opacity-10"
             style={{ background: 'radial-gradient(circle, #818cf8 0%, transparent 70%)', animation: 'pulse 4s ease-in-out infinite' }} />
        <div className="absolute -bottom-32 -left-32 w-96 h-96 rounded-full opacity-8"
             style={{ background: 'radial-gradient(circle, #6366f1 0%, transparent 70%)', animation: 'pulse 6s ease-in-out infinite 1s' }} />
        <div className="absolute top-1/4 left-1/4 w-64 h-64 rounded-full opacity-5"
             style={{ background: 'radial-gradient(circle, #a78bfa 0%, transparent 70%)', animation: 'pulse 5s ease-in-out infinite 2s' }} />
        {/* Grid pattern overlay */}
        <div className="absolute inset-0 opacity-[0.03]"
             style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.1) 1px, transparent 1px)', backgroundSize: '60px 60px' }} />
      </div>

      <div className="w-full max-w-md mx-4 relative z-10">
        
        {/* ─── HEADER BADGE ─────────────────────── */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl mb-4 shadow-2xl"
               style={{ background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 50%, #a78bfa 100%)', boxShadow: '0 8px 32px rgba(99,102,241,0.4)' }}>
            <School size={40} className="text-white drop-shadow-lg" />
          </div>
          <h1 className="text-3xl font-black text-white tracking-tight" style={{ textShadow: '0 2px 10px rgba(0,0,0,0.3)' }}>
            School ERP
          </h1>
          <div className="flex items-center justify-center gap-1.5 mt-2">
            <ShieldCheck size={14} className="text-emerald-400" />
            <p className="text-indigo-300 text-sm font-medium">Secure Teacher Portal</p>
          </div>
        </div>

        {/* ─── CARD ─────────────────────────────── */}
        <div className="relative rounded-2xl overflow-hidden shadow-2xl"
             style={{ background: 'rgba(255,255,255,0.05)', backdropFilter: 'blur(24px)', border: '1px solid rgba(255,255,255,0.1)' }}>
          
          {/* Top accent bar */}
          <div className="h-1" style={{ background: 'linear-gradient(90deg, #6366f1, #8b5cf6, #a78bfa, #6366f1)', backgroundSize: '200% 100%', animation: 'shimmer 3s linear infinite' }} />

          <div className="p-8">
            {view === 'setup' ? (
              /* ─── FIRST TIME SETUP FORM ───────── */
              <div className="space-y-5">
                <div className="text-center">
                  <div className="inline-flex items-center justify-center w-14 h-14 rounded-xl mb-3"
                       style={{ background: 'rgba(16,185,129,0.15)', border: '1px solid rgba(16,185,129,0.2)' }}>
                    <UserPlus size={28} className="text-emerald-400" />
                  </div>
                  <h2 className="text-xl font-bold text-white">Register New School (UDISE)</h2>
                  <p className="text-indigo-300/70 text-sm mt-1">
                    Create your Admin (Head) account to get started
                  </p>
                </div>

                <form onSubmit={handleSetup} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-indigo-300 uppercase tracking-wider ml-1">Your Full Name</label>
                    <div className="relative group">
                      <UserPlus className="absolute left-3.5 top-3.5 text-indigo-400" size={18} />
                      <input type="text" value={setupName} onChange={e => setSetupName(e.target.value)} required
                        className="w-full pl-11 pr-4 py-3 rounded-xl font-medium text-white placeholder-indigo-400/50 outline-none transition-all"
                        style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.1)' }}
                        onFocus={e => { e.target.style.borderColor = 'rgba(16,185,129,0.5)'; e.target.style.boxShadow = '0 0 0 3px rgba(16,185,129,0.15)'; }}
                        onBlur={e => { e.target.style.borderColor = 'rgba(255,255,255,0.1)'; e.target.style.boxShadow = 'none'; }}
                        placeholder="e.g. Principal Singh" />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-indigo-300 uppercase tracking-wider ml-1">School Name</label>
                    <div className="relative">
                      <School className="absolute left-3.5 top-3 text-indigo-400" size={16} />
                      <input type="text" value={setupSchoolName} onChange={e => setSetupSchoolName(e.target.value)} required
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl text-sm font-medium text-white placeholder-indigo-400/50 outline-none"
                        style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.1)' }}
                        placeholder="e.g., Govt. High School Deon Khera" />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-indigo-300 uppercase tracking-wider ml-1">School ID</label>
                    <div className="relative group">
                      <Building2 className="absolute left-3.5 top-3.5 text-indigo-400" size={18} />
                      <input type="text" value={setupSchoolId} onChange={e => setSetupSchoolId(e.target.value)} required
                        className="w-full pl-11 pr-4 py-3 rounded-xl font-medium text-white placeholder-indigo-400/50 outline-none transition-all"
                        style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.1)' }}
                        onFocus={e => { e.target.style.borderColor = 'rgba(16,185,129,0.5)'; e.target.style.boxShadow = '0 0 0 3px rgba(16,185,129,0.15)'; }}
                        onBlur={e => { e.target.style.borderColor = 'rgba(255,255,255,0.1)'; e.target.style.boxShadow = 'none'; }}
                        placeholder="e.g. GHS001" />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-indigo-300 uppercase tracking-wider ml-1">Email Address</label>
                    <div className="relative group">
                      <Mail className="absolute left-3.5 top-3.5 text-indigo-400" size={18} />
                      <input type="email" value={setupEmail} onChange={e => setSetupEmail(e.target.value)} required
                        className="w-full pl-11 pr-4 py-3 rounded-xl font-medium text-white placeholder-indigo-400/50 outline-none transition-all"
                        style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.1)' }}
                        onFocus={e => { e.target.style.borderColor = 'rgba(16,185,129,0.5)'; e.target.style.boxShadow = '0 0 0 3px rgba(16,185,129,0.15)'; }}
                        onBlur={e => { e.target.style.borderColor = 'rgba(255,255,255,0.1)'; e.target.style.boxShadow = 'none'; }}
                        placeholder="admin@school.edu" autoComplete="email" />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-indigo-300 uppercase tracking-wider ml-1">Password</label>
                    <div className="relative group">
                      <Lock className="absolute left-3.5 top-3.5 text-indigo-400" size={18} />
                      <input type={showPassword ? 'text' : 'password'} value={setupPassword}
                        onChange={e => setSetupPassword(e.target.value)} required minLength={6}
                        className="w-full pl-11 pr-12 py-3 rounded-xl font-medium text-white placeholder-indigo-400/50 outline-none transition-all"
                        style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.1)' }}
                        onFocus={e => { e.target.style.borderColor = 'rgba(16,185,129,0.5)'; e.target.style.boxShadow = '0 0 0 3px rgba(16,185,129,0.15)'; }}
                        onBlur={e => { e.target.style.borderColor = 'rgba(255,255,255,0.1)'; e.target.style.boxShadow = 'none'; }}
                        placeholder="Min 6 characters" autoComplete="new-password" />
                      <button type="button" onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-3 p-0.5 rounded-lg text-indigo-400 hover:text-indigo-200 transition-colors" tabIndex={-1}>
                        {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                  </div>

                  {setupMessage && (
                    <div className="px-4 py-3 rounded-xl text-sm font-semibold text-center"
                         style={{
                           background: setupMessage.type === 'success' ? 'rgba(16,185,129,0.15)' : 'rgba(239,68,68,0.15)',
                           border: `1px solid ${setupMessage.type === 'success' ? 'rgba(16,185,129,0.3)' : 'rgba(239,68,68,0.3)'}`,
                           color: setupMessage.type === 'success' ? '#6ee7b7' : '#fca5a5',
                         }}>
                      {setupMessage.text}
                    </div>
                  )}

                  <div className="space-y-2 p-3 rounded-xl border border-indigo-400/20 bg-white/5 text-xs text-indigo-100">
                    <div className="font-bold text-indigo-300 uppercase tracking-wider text-[10px]">Additional Charges (if staff shortage)</div>
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input type="checkbox" checked={setupIsTimetableIncharge} onChange={e => setSetupIsTimetableIncharge(e.target.checked)} className="w-4 h-4 accent-emerald-500 rounded" />
                      <span>📅 I am also handling Timetable Incharge charge</span>
                    </label>
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input type="checkbox" checked={setupIsLabIncharge} onChange={e => setSetupIsLabIncharge(e.target.checked)} className="w-4 h-4 accent-emerald-500 rounded" />
                      <span>🧪 I am also handling Science Lab Incharge charge</span>
                    </label>
                  </div>

                  <button type="submit" disabled={isLoading}
                    className="w-full py-3.5 rounded-xl font-bold text-lg text-white flex items-center justify-center gap-2.5 transition-all active:scale-[0.98] disabled:opacity-50"
                    style={{ background: 'linear-gradient(135deg, #059669 0%, #10b981 100%)', boxShadow: '0 8px 24px rgba(16,185,129,0.35)' }}>
                    {isLoading ? <Loader2 size={22} className="animate-spin" /> : <ShieldCheck size={22} />}
                    {isLoading ? 'Creating Account...' : 'Create Admin Account'}
                  </button>
                </form>

                <button type="button" onClick={() => setView('login')}
                  className="w-full text-center text-sm font-medium text-indigo-400 hover:text-indigo-300 transition-colors py-1">
                  Already have an account? Login
                </button>
              </div>
            ) : view === 'login' ? (
              /* ─── LOGIN FORM ─────────────────── */
              <form onSubmit={handleLogin} className="space-y-5">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-indigo-300 uppercase tracking-wider ml-1">
                    Email Address
                  </label>
                  <div className="relative group">
                    <Mail className="absolute left-3.5 top-3.5 text-indigo-400 transition-colors group-focus-within:text-indigo-300" size={18} />
                    <input
                      type="email"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      required
                      disabled={isLocked}
                      className="w-full pl-11 pr-4 py-3 rounded-xl font-medium text-white placeholder-indigo-400/50 outline-none transition-all disabled:opacity-40"
                      style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.1)' }}
                      onFocus={e => { e.target.style.borderColor = 'rgba(99,102,241,0.5)'; e.target.style.boxShadow = '0 0 0 3px rgba(99,102,241,0.15)'; }}
                      onBlur={e => { e.target.style.borderColor = 'rgba(255,255,255,0.1)'; e.target.style.boxShadow = 'none'; }}
                      placeholder="name@school.edu"
                      autoComplete="email"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-indigo-300 uppercase tracking-wider ml-1">
                    Password
                  </label>
                  <div className="relative group">
                    <Lock className="absolute left-3.5 top-3.5 text-indigo-400 transition-colors group-focus-within:text-indigo-300" size={18} />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      required
                      disabled={isLocked}
                      className="w-full pl-11 pr-12 py-3 rounded-xl font-medium text-white placeholder-indigo-400/50 outline-none transition-all disabled:opacity-40"
                      style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.1)' }}
                      onFocus={e => { e.target.style.borderColor = 'rgba(99,102,241,0.5)'; e.target.style.boxShadow = '0 0 0 3px rgba(99,102,241,0.15)'; }}
                      onBlur={e => { e.target.style.borderColor = 'rgba(255,255,255,0.1)'; e.target.style.boxShadow = 'none'; }}
                      placeholder="••••••••"
                      autoComplete="current-password"
                    />
                    <button 
                      type="button" 
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-3 p-0.5 rounded-lg text-indigo-400 hover:text-indigo-200 transition-colors"
                      tabIndex={-1}
                    >
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                {/* Error Message */}
                {loginError && (
                  <div className="px-4 py-3 rounded-xl text-sm font-semibold text-center"
                       style={{ background: 'rgba(239,68,68,0.15)', border: '1px solid rgba(239,68,68,0.3)', color: '#fca5a5' }}>
                    {loginError}
                  </div>
                )}

                {/* Lockout Warning */}
                {isLocked && (
                  <div className="px-4 py-3 rounded-xl text-sm font-bold text-center flex items-center justify-center gap-2"
                       style={{ background: 'rgba(245,158,11,0.15)', border: '1px solid rgba(245,158,11,0.3)', color: '#fcd34d' }}>
                    <Lock size={16} />
                    Locked — Try again in {lockoutRemaining}s
                  </div>
                )}

                {/* Login Button */}
                <button
                  type="submit"
                  disabled={isLoading || isLocked}
                  className="w-full py-3.5 rounded-xl font-bold text-lg text-white flex items-center justify-center gap-2.5 transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
                  style={{ 
                    background: isLocked ? '#64748b' : 'linear-gradient(135deg, #6366f1 0%, #7c3aed 100%)',
                    boxShadow: isLocked ? 'none' : '0 8px 24px rgba(99,102,241,0.35)',
                  }}
                >
                  {isLoading ? (
                    <Loader2 size={22} className="animate-spin" />
                  ) : (
                    <ShieldCheck size={22} />
                  )}
                  {isLoading ? 'Authenticating...' : 'Secure Login'}
                </button>

                {/* Forgot Password Link */}
                <button
                  type="button"
                  onClick={() => { setView('forgot'); setResetMessage(null); setResetEmail(email); }}
                  className="w-full text-center text-sm font-medium text-indigo-400 hover:text-indigo-300 transition-colors py-1"
                >
                  <span className="flex items-center justify-center gap-1.5">
                    <KeyRound size={14} /> Forgot Password?
                  </span>
                </button>
              </form>
            ) : (
              /* ─── FORGOT PASSWORD FORM ───────── */
              <div className="space-y-5">
                <button
                  onClick={() => { setView('login'); setResetMessage(null); }}
                  className="flex items-center gap-1.5 text-indigo-400 hover:text-indigo-300 text-sm font-medium transition-colors"
                >
                  <ArrowLeft size={16} /> Back to Login
                </button>

                <div className="text-center">
                  <div className="inline-flex items-center justify-center w-14 h-14 rounded-xl mb-3"
                       style={{ background: 'rgba(99,102,241,0.15)', border: '1px solid rgba(99,102,241,0.2)' }}>
                    <KeyRound size={28} className="text-indigo-400" />
                  </div>
                  <h2 className="text-xl font-bold text-white">Reset Password</h2>
                  <p className="text-indigo-300/70 text-sm mt-1">
                    Enter your email and we'll send a reset link
                  </p>
                </div>

                <form onSubmit={handleForgotPassword} className="space-y-4">
                  <div className="relative group">
                    <Mail className="absolute left-3.5 top-3.5 text-indigo-400 transition-colors group-focus-within:text-indigo-300" size={18} />
                    <input
                      type="email"
                      value={resetEmail}
                      onChange={e => setResetEmail(e.target.value)}
                      required
                      className="w-full pl-11 pr-4 py-3 rounded-xl font-medium text-white placeholder-indigo-400/50 outline-none transition-all"
                      style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.1)' }}
                      onFocus={e => { e.target.style.borderColor = 'rgba(99,102,241,0.5)'; e.target.style.boxShadow = '0 0 0 3px rgba(99,102,241,0.15)'; }}
                      onBlur={e => { e.target.style.borderColor = 'rgba(255,255,255,0.1)'; e.target.style.boxShadow = 'none'; }}
                      placeholder="name@school.edu"
                      autoComplete="email"
                    />
                  </div>

                  {resetMessage && (
                    <div className="px-4 py-3 rounded-xl text-sm font-semibold text-center"
                         style={{
                           background: resetMessage.type === 'success' ? 'rgba(16,185,129,0.15)' : 'rgba(239,68,68,0.15)',
                           border: `1px solid ${resetMessage.type === 'success' ? 'rgba(16,185,129,0.3)' : 'rgba(239,68,68,0.3)'}`,
                           color: resetMessage.type === 'success' ? '#6ee7b7' : '#fca5a5',
                         }}>
                      {resetMessage.text}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full py-3.5 rounded-xl font-bold text-white flex items-center justify-center gap-2.5 transition-all active:scale-[0.98] disabled:opacity-50"
                    style={{ background: 'linear-gradient(135deg, #6366f1 0%, #7c3aed 100%)', boxShadow: '0 8px 24px rgba(99,102,241,0.35)' }}
                  >
                    {isLoading ? (
                      <Loader2 size={20} className="animate-spin" />
                    ) : (
                      <Send size={18} />
                    )}
                    {isLoading ? 'Sending...' : 'Send Reset Link'}
                  </button>
                </form>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-8 py-4 text-center" style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
            <p className="text-indigo-400/50 text-xs font-medium">
              🔒 Protected by Firebase Authentication
            </p>
            {view === 'login' && isDemoMode && (
              <div className="mb-5 p-3.5 rounded-2xl border border-emerald-400/40 bg-emerald-500/15 text-center space-y-2.5">
                <p className="text-xs font-bold text-emerald-200">
                  ⚡ Local Testing Mode Active (No Firebase API Keys Needed Yet)
                </p>
                <button
                  type="button"
                  onClick={loginDemo}
                  className="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm shadow-lg transition-all"
                >
                  🚀 Open AmaREduDesk OS (Local Preview)
                </button>
              </div>
            )}

            {view === 'login' && (
              <button onClick={() => { setSetupMessage(null); setView('setup'); }}
                className="mt-2.5 text-emerald-400/90 hover:text-emerald-300 text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 mx-auto">
                <Building2 size={13} /> New School? Register with UDISE / School Code
              </button>
            )}
          </div>
        </div>

        {/* Bottom branding */}
        <p className="text-center text-indigo-500/30 text-xs mt-6 font-medium">
          AmaREduDesk OS • Multi-School Platform
        </p>
      </div>

      {/* CSS animations */}
      <style>{`
        @keyframes pulse {
          0%, 100% { transform: scale(1); opacity: 0.1; }
          50% { transform: scale(1.1); opacity: 0.15; }
        }
        @keyframes shimmer {
          0% { background-position: 200% 0; }
          100% { background-position: -200% 0; }
        }
      `}</style>
    </div>
  );
};

export default Login;