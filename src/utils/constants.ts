// Subjects ki list (Drawing Removed from High Level)
export const CLASS_SUBJECTS: Record<string, string[]> = {
  // Middle Level (6th-8th) - Includes Electives
  '6th': ['Punjabi', 'English', 'Hindi', 'Math', 'Science', 'SST', 'CSC', 'Phy. Edu.', 'Agri', 'Music'],
  '7th': ['Punjabi', 'English', 'Hindi', 'Math', 'Science', 'SST', 'CSC', 'Phy. Edu.', 'Agri', 'Music'],
  '8th': ['Punjabi', 'English', 'Hindi', 'Math', 'Science', 'SST', 'CSC', 'Phy. Edu.', 'Agri', 'Music'],
  
  // High Level (9th-10th) - Drawing Removed
  '9th': ['Punjabi A', 'Punjabi B', 'English', 'Hindi', 'Math', 'Science', 'SST', 'CSC', 'Phy. Edu.'],
  '10th': ['Punjabi A', 'Punjabi B', 'English', 'Hindi', 'Math', 'Science', 'SST', 'CSC', 'Phy. Edu.'],
};

// Exam Types
export const EXAM_TYPES = ['Bimonthly 1', 'Term 1', 'Bimonthly 2', 'Preboard', 'Final'];

// Elective Options for Middle Level (Agri/Music only, Drawing removed if not needed)
export const MIDDLE_ELECTIVES = ['Agri', 'Music']; 

// Ye wo subjects hain jinke number Grand Total mein nahi judenge
export const GRADING_SUBJECTS = ['CSC', 'Phy. Edu.', 'Agri', 'Music', 'Welcome Life'];

export const getExamLimits = (examType: string, subject: string, classLevel: string) => {
  if (examType === 'Bimonthly 1' || examType === 'Bimonthly 2') {
    return { theory: 20, cce: 0, total: 20, isSplit: false };
  }

  // High School Punjabi Logic
  const isHighSchool = ['9th', '10th'].includes(classLevel);
  const isPunjabiSpecial = ['Punjabi A', 'Punjabi B'].includes(subject);

  if (isHighSchool && isPunjabiSpecial) {
    return { theory: 65, cce: 10, total: 75, isSplit: true };
  }

  return { theory: 80, cce: 20, total: 100, isSplit: true };
};