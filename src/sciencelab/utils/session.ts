// 1. Current Session Pata Karne Ka Function
export const getCurrentSession = (): string => {
  const today = new Date();
  const currentYear = today.getFullYear();
  const currentMonth = today.getMonth(); // 0 = Jan, 1 = Feb, 2 = Mar, 3 = Apr

  // Agar mahina April (3) ya usse aage ka hai
  if (currentMonth >= 3) {
    return `${currentYear}-${currentYear + 1}`;
  } 
  // Agar mahina Jan, Feb, ya March hai
  else {
    return `${currentYear - 1}-${currentYear}`;
  }
};

// 2. Dropdown ke liye Future aur Past Sessions ki List Banane Ka Function
export const generateSessionList = (startYear: number = 2024, futureYears: number = 4): string[] => {
  const currentSession = getCurrentSession();
  const currentStartYear = parseInt(currentSession.split('-')[0]);
  
  const sessions = [];
  
  // NAYA LOGIC: Current year mein 'futureYears' (jaise 4 saal) jod kar loop chalayenge
  const endYear = currentStartYear + futureYears; 

  for (let year = endYear; year >= startYear; year--) {
    sessions.push(`${year}-${year + 1}`);
  }
  
  return sessions;
};