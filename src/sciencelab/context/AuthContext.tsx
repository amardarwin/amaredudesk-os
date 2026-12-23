import React, { createContext, useContext } from 'react';
import { User, UserRole } from '../types';

interface LabAuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  hasRole: (allowedRoles: (UserRole | string)[]) => boolean;
  navigateTab: (path: string) => void;
}

const LabAuthContext = createContext<LabAuthContextType>({
  user: null,
  isAuthenticated: false,
  isLoading: false,
  hasRole: () => false,
  navigateTab: () => {},
});

export function mapPortalRoleToLabRole(portalRole: string, isLabIncharge?: boolean): UserRole {
  const r = (portalRole || '').toUpperCase();
  if (r === 'HEAD' || r === 'SCHOOL_HEAD') return UserRole.SCHOOL_HEAD;
  if (isLabIncharge || r === 'LAB_INCHARGE') return UserRole.LAB_INCHARGE;
  return UserRole.SCIENCE_TEACHER;
}

export const LabAuthProvider: React.FC<{
  portalUser: { uid?: string; id?: string; name: string; email?: string; role: string; schoolId?: string; isLabIncharge?: boolean; assignments?: { classLevel: string; section?: string; subject?: string }[] };
  onNavigateTab: (tab: string) => void;
  children: React.ReactNode;
}> = ({ portalUser, onNavigateTab, children }) => {
  const schoolCode = portalUser.schoolId || 'SCHOOL001';
  const mappedUser: User = {
    id: portalUser.uid || portalUser.id || 'u1',
    name: portalUser.name,
    email: portalUser.email || '',
    role: mapPortalRoleToLabRole(portalUser.role, portalUser.isLabIncharge),
    schoolCode,
    schoolId: schoolCode,
    assignedClasses: Array.from(new Set(
      (portalUser.assignments || [])
        .map(a => String(a.classLevel || '').replace(/[^0-9]/g, ''))
        .filter(Boolean)
    )),
  };

  const hasRole = (allowedRoles: (UserRole | string)[]) => {
    if (!mappedUser || !mappedUser.role) return false;
    if (mappedUser.role === UserRole.SUPER_ADMIN || mappedUser.role === 'SUPER_ADMIN') return true;
    // Dual-hat support: if School Head also holds Science Lab Incharge charge (staff shortage), grant BOTH powers
    if (mappedUser.role === UserRole.SCHOOL_HEAD && portalUser.isLabIncharge) {
      if (allowedRoles.includes(UserRole.LAB_INCHARGE) || allowedRoles.includes(UserRole.SCHOOL_HEAD)) {
        return true;
      }
    }
    return allowedRoles.includes(mappedUser.role as UserRole);
  };

  return (
    <LabAuthContext.Provider
      value={{
        user: mappedUser,
        isAuthenticated: true,
        isLoading: false,
        hasRole,
        navigateTab: onNavigateTab,
      }}
    >
      {children}
    </LabAuthContext.Provider>
  );
};

export const useAuth = () => useContext(LabAuthContext);

export const LabLink: React.FC<{
  to: string;
  className?: string;
  children: React.ReactNode;
}> = ({ to, className, children }) => {
  const { navigateTab } = useAuth();
  const target = to.replace(/^\//, '') || 'dashboard';
  return (
    <button type="button" onClick={() => navigateTab(target)} className={className}>
      {children}
    </button>
  );
};
