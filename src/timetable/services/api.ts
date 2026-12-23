// Unified School Portal adapter for Timetable staff actions
// Replaces standalone Express backend calls so TeachersListView works offline-first and with Firebase

export async function adminResetStaffPin(loginId: string, newPin: string): Promise<{ success: boolean }> {
  try {
    const key = 'amaredudesk_staff_pins';
    const existing = JSON.parse(localStorage.getItem(key) || '{}');
    existing[loginId] = { pin: newPin, updatedAt: new Date().toISOString() };
    localStorage.setItem(key, JSON.stringify(existing));
    return { success: true };
  } catch {
    return { success: false };
  }
}

export async function deactivateStaff(teacherName: string): Promise<{ deactivated: boolean }> {
  try {
    const key = 'amaredudesk_deactivated_staff';
    const existing: string[] = JSON.parse(localStorage.getItem(key) || '[]');
    if (!existing.includes(teacherName)) {
      existing.push(teacherName);
      localStorage.setItem(key, JSON.stringify(existing));
    }
    return { deactivated: true };
  } catch {
    return { deactivated: false };
  }
}
