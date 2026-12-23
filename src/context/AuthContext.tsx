/* eslint-disable react-refresh/only-export-components */
import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  sendPasswordResetEmail,
  createUserWithEmailAndPassword,
  getAuth,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  getDocs,
  query,
  where,
} from 'firebase/firestore';
import { initializeApp } from 'firebase/app';
import { auth, db, isFirebaseReady } from '../firebase';
import type { User, Role, TeachingAssignment } from '../types';

// ─── BRUTE FORCE PROTECTION CONFIG ────────────────────
const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 60_000; // 60 seconds

// ─── SECONDARY FIREBASE APP (for creating users without logging out admin) ──
let secondaryApp: ReturnType<typeof initializeApp> | null = null;
function getSecondaryAuth() {
  if (!secondaryApp) {
    const config = {
      apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
      authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
      storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
      messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
      appId: import.meta.env.VITE_FIREBASE_APP_ID,
    };
    secondaryApp = initializeApp(config, 'SecondaryApp');
  }
  return getAuth(secondaryApp);
}

// ─── NEW USER CREATION PAYLOAD ────────────────────────
export interface CreateUserPayload {
  email: string;
  password: string;
  name: string;
  role: Role;
  schoolId: string;
  inchargeClass?: string;
  inchargeSection?: string;
  isLabIncharge?: boolean;
  isTimetableIncharge?: boolean;
  assignments?: TeachingAssignment[];
}

// ─── CONTEXT TYPE ─────────────────────────────────────
interface AuthContextType {
  user: User | null;
  loading: boolean;
  loginError: string;
  lockoutRemaining: number;
  isFirstTimeSetup: boolean;
  isDemoMode: boolean;
  loginDemo: () => void;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ success: boolean; message: string }>;
  setupHeadAccount: (email: string, password: string, name: string, schoolId: string, charges?: { isLabIncharge?: boolean; isTimetableIncharge?: boolean; schoolName?: string }) => Promise<{ success: boolean; message: string }>;
  createTeacherAccount: (payload: CreateUserPayload) => Promise<{ success: boolean; message: string }>;
  getAllUsers: () => Promise<User[]>;
  updateUserProfile: (uid: string, data: Partial<User>) => Promise<{ success: boolean; message: string }>;
  toggleUserStatus: (uid: string, disabled: boolean) => Promise<{ success: boolean; message: string }>;
  deleteUser: (uid: string) => Promise<{ success: boolean; message: string }>;
}

const AuthContext = createContext<AuthContextType>(null!);

// ─── AUTH PROVIDER ────────────────────────────────────
export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [loginError, setLoginError] = useState('');
  const [loginAttempts, setLoginAttempts] = useState(0);
  const [lockoutUntil, setLockoutUntil] = useState(0);
  const [lockoutRemaining, setLockoutRemaining] = useState(0);
  const [isFirstTimeSetup, setIsFirstTimeSetup] = useState(false);

  // ── Lockout countdown timer ──
  useEffect(() => {
    if (lockoutUntil <= Date.now()) {
      setLockoutRemaining(0);
      return;
    }
    const interval = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((lockoutUntil - Date.now()) / 1000));
      setLockoutRemaining(remaining);
      if (remaining <= 0) {
        clearInterval(interval);
        setLoginAttempts(0);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [lockoutUntil]);

  // ── Check if this is first-time setup ──
  useEffect(() => {
    if (!isFirebaseReady) {
      setIsFirstTimeSetup(false);
      return;
    }
    const checkFirstTime = async () => {
      try {
        const configDoc = await getDoc(doc(db, 'app_config', 'setup'));
        setIsFirstTimeSetup(!configDoc.exists());
      } catch {
        setIsFirstTimeSetup(true);
      }
    };
    checkFirstTime();
  }, []);

  // ── Local Demo Login (works without Firebase API keys) ──
  const loginDemo = useCallback(() => {
    const demoUser: User = {
      uid: 'local-demo-head',
      email: 'head@amaredudesk.local',
      username: 'head',
      name: 'Demo Headmaster (Local Preview)',
      role: 'HEAD',
      schoolId: 'SCHOOL001',
      schoolName: 'AmaREduDesk OS — Local Preview School',
      disabled: false,
      isLabIncharge: true,
      isTimetableIncharge: true,
      assignments: [],
      createdAt: new Date().toISOString(),
      lastLogin: new Date().toISOString(),
    };
    try { localStorage.setItem('amaredudesk_local_demo_user', JSON.stringify(demoUser)); } catch {}
    setUser(demoUser);
    setLoginError('');
    setLoading(false);
  }, []);

  // ── Firebase Auth State Listener ──
  useEffect(() => {
    if (!isFirebaseReady) {
      try {
        const saved = localStorage.getItem('amaredudesk_local_demo_user');
        if (saved) setUser(JSON.parse(saved));
      } catch {}
      setLoading(false);
      return;
    }
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        try {
          const userDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
          if (userDoc.exists()) {
            const userData = userDoc.data() as Omit<User, 'uid' | 'email'>;

            if (userData.disabled) {
              await signOut(auth);
              setUser(null);
              setLoginError('Your account has been disabled. Contact the administrator.');
              setLoading(false);
              return;
            }

            const fullUser: User = {
              ...userData,
              uid: firebaseUser.uid,
              email: firebaseUser.email || '',
            };
            setUser(fullUser);

            // Update last login timestamp
            await updateDoc(doc(db, 'users', firebaseUser.uid), {
              lastLogin: new Date().toISOString(),
            }).catch(() => {}); // Non-critical
          } else {
            console.warn('User authenticated but no Firestore profile found');
            await signOut(auth);
            setUser(null);
          }
        } catch (err) {
          console.error('Error fetching user profile:', err);
          setUser(null);
        }
      } else {
        setUser(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // ── LOGIN ──
  const login = useCallback(async (email: string, password: string): Promise<boolean> => {
    if (lockoutUntil > Date.now()) {
      setLoginError(`Too many failed attempts. Try again in ${Math.ceil((lockoutUntil - Date.now()) / 1000)}s`);
      return false;
    }

    setLoginError('');

    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      setLoginAttempts(0);
      setLockoutUntil(0);
      return true;
    } catch (err: unknown) {
      const newAttempts = loginAttempts + 1;
      setLoginAttempts(newAttempts);

      if (newAttempts >= MAX_LOGIN_ATTEMPTS) {
        const lockTime = Date.now() + LOCKOUT_DURATION_MS;
        setLockoutUntil(lockTime);
        setLoginError(`Account locked for 60 seconds due to too many failed attempts.`);
        return false;
      }

      const firebaseError = err as { code?: string };
      switch (firebaseError.code) {
        case 'auth/invalid-email':
          setLoginError('Please enter a valid email address.');
          break;
        case 'auth/user-disabled':
          setLoginError('This account has been disabled. Contact administrator.');
          break;
        case 'auth/user-not-found':
        case 'auth/wrong-password':
        case 'auth/invalid-credential':
          setLoginError(`Invalid email or password. (${MAX_LOGIN_ATTEMPTS - newAttempts} attempts remaining)`);
          break;
        case 'auth/too-many-requests':
          setLoginError('Too many login attempts. Please try again later.');
          break;
        case 'auth/network-request-failed':
          setLoginError('Network error. Please check your internet connection.');
          break;
        default:
          setLoginError('Login failed. Please try again.');
      }
      return false;
    }
  }, [loginAttempts, lockoutUntil]);

  // ── LOGOUT ──
  const logout = useCallback(async () => {
    try {
      localStorage.removeItem('amaredudesk_local_demo_user');
      if (!isFirebaseReady) { setUser(null); return; }
      await signOut(auth);
      setUser(null);
      setLoginError('');
    } catch (err) {
      console.error('Logout error:', err);
    }
  }, []);

  // ── FORGOT PASSWORD ──
  const resetPassword = useCallback(async (email: string): Promise<{ success: boolean; message: string }> => {
    try {
      await sendPasswordResetEmail(auth, email.trim());
      return { success: true, message: 'Password reset link sent! Check your email inbox.' };
    } catch (err: unknown) {
      const firebaseError = err as { code?: string };
      switch (firebaseError.code) {
        case 'auth/user-not-found':
          return { success: true, message: 'If this email is registered, a reset link has been sent.' };
        case 'auth/invalid-email':
          return { success: false, message: 'Please enter a valid email address.' };
        case 'auth/too-many-requests':
          return { success: false, message: 'Too many requests. Please try again later.' };
        default:
          return { success: false, message: 'Failed to send reset email. Try again.' };
      }
    }
  }, []);

  // ── MULTI-SCHOOL REGISTRATION (Register any new School via unique UDISE / School Code) ──
  const setupHeadAccount = useCallback(async (
    email: string, password: string, name: string, schoolId: string, charges?: { isLabIncharge?: boolean; isTimetableIncharge?: boolean; schoolName?: string }
  ): Promise<{ success: boolean; message: string }> => {
    try {
      const normalizedSchoolId = (schoolId || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
      if (!normalizedSchoolId || normalizedSchoolId.length < 4) {
        return { success: false, message: 'Please enter a valid School / UDISE Code (at least 4 characters).' };
      }

      // Check if this UDISE / School Code is already registered (prevents school hijacking)
      const schoolRef = doc(db, 'schools', normalizedSchoolId);
      const existingSchool = await getDoc(schoolRef);
      if (existingSchool.exists()) {
        return {
          success: false,
          message: `School code "${normalizedSchoolId}" is already registered. Please ask your School Head for your login account.`
        };
      }

      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);

      await setDoc(doc(db, 'users', cred.user.uid), {
        email: email.trim().toLowerCase(),
        username: email.split('@')[0],
        name: name.trim(),
        role: 'HEAD',
        schoolId: normalizedSchoolId,
        schoolName: (charges?.schoolName || '').trim() || `School ${normalizedSchoolId}`,
        disabled: false,
        isLabIncharge: charges?.isLabIncharge ?? true,
        isTimetableIncharge: charges?.isTimetableIncharge ?? true,
        assignments: [],
        createdAt: new Date().toISOString(),
        lastLogin: new Date().toISOString(),
      });

      await setDoc(schoolRef, {
        schoolId: normalizedSchoolId,
        schoolName: (charges?.schoolName || '').trim() || `School ${normalizedSchoolId}`,
        headUid: cred.user.uid,
        headName: name.trim(),
        headEmail: email.trim().toLowerCase(),
        createdAt: new Date().toISOString(),
      });

      await setDoc(doc(db, 'app_config', 'setup'), {
        completed: true,
        lastRegisteredAt: new Date().toISOString(),
      }, { merge: true });

      setIsFirstTimeSetup(false);
      return { success: true, message: `School "${normalizedSchoolId}" registered! You are now logged in as Head.` };
    } catch (err: unknown) {
      const firebaseError = err as { code?: string };
      switch (firebaseError.code) {
        case 'auth/email-already-in-use':
          return { success: false, message: 'This email is already registered.' };
        case 'auth/weak-password':
          return { success: false, message: 'Password must be at least 6 characters.' };
        case 'auth/invalid-email':
          return { success: false, message: 'Please enter a valid email address.' };
        default:
          console.error('Setup error:', err);
          return { success: false, message: 'Setup failed. Check Firebase config and try again.' };
      }
    }
  }, []);

  // ── CREATE TEACHER ACCOUNT (HEAD only) ──
  // Uses a SECONDARY Firebase App so the admin stays logged in!
  const createTeacherAccount = useCallback(async (payload: CreateUserPayload): Promise<{ success: boolean; message: string }> => {
    if (!user || user.role !== 'HEAD') {
      return { success: false, message: 'Only the Head/Admin can create accounts.' };
    }

    try {
      // Use secondary auth instance — admin stays logged in!
      const secondaryAuth = getSecondaryAuth();
      let newUserCred;

      try {
        newUserCred = await createUserWithEmailAndPassword(secondaryAuth, payload.email.trim(), payload.password);
      } catch (err: unknown) {
        const firebaseError = err as { code?: string };
        switch (firebaseError.code) {
          case 'auth/email-already-in-use':
            return { success: false, message: 'This email is already registered.' };
          case 'auth/weak-password':
            return { success: false, message: 'Password must be at least 6 characters.' };
          case 'auth/invalid-email':
            return { success: false, message: 'Please enter a valid email address.' };
          default:
            return { success: false, message: 'Failed to create account. Please try again.' };
        }
      }

      const newUid = newUserCred.user.uid;

      // Create user profile document in Firestore
      await setDoc(doc(db, 'users', newUid), {
        email: payload.email.trim().toLowerCase(),
        username: payload.email.split('@')[0],
        name: payload.name.trim(),
        role: payload.role,
        schoolId: payload.schoolId || user.schoolId,
        disabled: false,
        inchargeClass: payload.inchargeClass || null,
        inchargeSection: payload.inchargeSection || null,
        isLabIncharge: Boolean(payload.isLabIncharge),
        isTimetableIncharge: Boolean(payload.isTimetableIncharge),
        assignments: payload.assignments || [],
        createdAt: new Date().toISOString(),
        createdBy: user.uid,
        lastLogin: null,
      });

      // Sign out the secondary auth (cleanup)
      await signOut(secondaryAuth);

      return {
        success: true,
        message: `✅ Account created for ${payload.name}! They can login with: ${payload.email}`,
      };
    } catch (err) {
      console.error('Create account error:', err);
      return { success: false, message: 'An unexpected error occurred. Please try again.' };
    }
  }, [user]);

  // ── GET ALL USERS (HEAD only) ──
  const getAllUsers = useCallback(async (): Promise<User[]> => {
    if (!user || user.role !== 'HEAD') return [];

    try {
      const q = query(
        collection(db, 'users'),
        where('schoolId', '==', user.schoolId)
      );
      const snapshot = await getDocs(q);
      return snapshot.docs.map(doc => ({
        ...doc.data(),
        uid: doc.id,
      })) as User[];
    } catch (err) {
      console.error('Failed to fetch users:', err);
      return [];
    }
  }, [user]);

  // ── UPDATE USER PROFILE (HEAD only) ──
  const updateUserProfile = useCallback(async (uid: string, data: Partial<User>): Promise<{ success: boolean; message: string }> => {
    if (!user || user.role !== 'HEAD') {
      return { success: false, message: 'Only the Head/Admin can update profiles.' };
    }

    try {
      const { uid: _uid, email: _email, ...safeData } = data;
      await updateDoc(doc(db, 'users', uid), { ...safeData });
      if (uid === user.uid) {
        setUser(prev => prev ? { ...prev, ...safeData } : prev);
      }
      return { success: true, message: 'Profile updated successfully.' };
    } catch (err) {
      console.error('Update profile error:', err);
      return { success: false, message: 'Failed to update profile.' };
    }
  }, [user]);

  // ── TOGGLE USER ENABLED/DISABLED (HEAD only) ──
  const toggleUserStatus = useCallback(async (uid: string, disabled: boolean): Promise<{ success: boolean; message: string }> => {
    if (!user || user.role !== 'HEAD') {
      return { success: false, message: 'Only the Head/Admin can manage account status.' };
    }

    if (uid === user.uid) {
      return { success: false, message: 'You cannot disable your own account.' };
    }

    if (disabled) {
      const snap = await getDocs(collection(db, 'users'));
      const activeHeads = snap.docs.filter(d => d.data().role === 'HEAD' && !d.data().disabled);
      const targetDoc = snap.docs.find(d => d.id === uid);
      if (targetDoc?.data().role === 'HEAD' && activeHeads.length <= 1) {
        return { success: false, message: 'Cannot disable the last active HEAD account. Promote a new HEAD first.' };
      }
    }

    try {
      await updateDoc(doc(db, 'users', uid), { disabled });
      return { success: true, message: disabled ? 'Account disabled.' : 'Account re-enabled.' };
    } catch (err) {
      console.error('Toggle status error:', err);
      return { success: false, message: 'Failed to update account status.' };
    }
  }, [user]);

  // ── DELETE USER (HEAD only) ──
  const deleteUser = useCallback(async (uid: string): Promise<{ success: boolean; message: string }> => {
    if (!user || user.role !== 'HEAD') {
      return { success: false, message: 'Only the Head/Admin can delete accounts.' };
    }

    if (uid === user.uid) {
      return { success: false, message: 'You cannot delete your own account.' };
    }

    try {
      await deleteDoc(doc(db, 'users', uid));
      return { success: true, message: 'User account deleted successfully.' };
    } catch (err) {
      console.error('Delete user error:', err);
      return { success: false, message: 'Failed to delete user account.' };
    }
  }, [user]);

  return (
    <AuthContext.Provider value={{
      user,
      loading,
      loginError,
      lockoutRemaining,
      isFirstTimeSetup,
      isDemoMode: !isFirebaseReady,
      loginDemo,
      login,
      logout,
      resetPassword,
      setupHeadAccount,
      createTeacherAccount,
      getAllUsers,
      updateUserProfile,
      toggleUserStatus,
      deleteUser,
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);