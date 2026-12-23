export type DiaryLang = 'en' | 'pa';

const T = {
  // Header
  title: { en: '✍️ Smart Teacher Diary', pa: '✍️ ਅਧਿਆਪਕ ਡਾਇਰੀ' },
  subtitle: { en: 'Create, Save & Print (2 Days/Page)', pa: 'ਬਣਾਓ, ਸੇਵ ਕਰੋ ਅਤੇ ਪ੍ਰਿੰਟ ਕਰੋ (2 ਦਿਨ/ਪੰਨਾ)' },
  save: { en: 'Save', pa: 'ਸੇਵ' },
  portrait: { en: 'Portrait', pa: 'ਪੋਰਟਰੇਟ' },
  landscape: { en: 'Landscape', pa: 'ਲੈਂਡਸਕੇਪ' },
  printCurrent: { en: 'Print Current', pa: 'ਮੌਜੂਦਾ ਪ੍ਰਿੰਟ' },

  // Day type
  regular: { en: 'Regular', pa: 'ਰੈਗੂਲਰ' },
  nonTeaching: { en: 'Non-Teaching', pa: 'ਗ਼ੈਰ-ਅਧਿਆਪਨ' },

  // Table headers
  period: { en: 'Period', pa: 'ਪੀਰੀਅਡ' },
  class: { en: 'Class', pa: 'ਜਮਾਤ' },
  subject: { en: 'Subject', pa: 'ਵਿਸ਼ਾ' },
  workDone: { en: 'Work Done', pa: 'ਕੀਤਾ ਕੰਮ' },
  topicWorkDone: { en: 'Topic / Work Done', pa: 'ਉਪ-ਵਿਸ਼ਾ / ਕੀਤਾ ਕੰਮ' },
  addRow: { en: '+ Add Row', pa: '+ ਕਤਾਰ ਜੋੜੋ' },

  // Non-teaching
  reason: { en: 'Reason:', pa: 'ਕਾਰਨ:' },
  report: { en: 'Report:', pa: 'ਰਿਪੋਰਟ:' },
  writeReport: { en: 'Write report...', pa: 'ਰਿਪੋਰਟ ਲਿਖੋ...' },

  // Non-teaching reasons
  examDuty: { en: 'Exam Duty', pa: 'ਪ੍ਰੀਖਿਆ ਡਿਊਟੀ' },
  ptm: { en: 'PTM', pa: 'ਪੀ.ਟੀ.ਐੱਮ.' },
  function: { en: 'Function', pa: 'ਸਮਾਗਮ' },
  holiday: { en: 'Holiday', pa: 'ਛੁੱਟੀ' },
  other: { en: 'Other', pa: 'ਹੋਰ' },

  // Saved diaries
  savedDiaries: { en: '📂 Saved Diaries', pa: '📂 ਸੇਵ ਕੀਤੀਆਂ ਡਾਇਰੀਆਂ' },
  noSavedData: { en: 'No saved data yet. Click "Save" after filling.', pa: 'ਅਜੇ ਕੋਈ ਸੇਵ ਡਾਟਾ ਨਹੀਂ। ਭਰਨ ਤੋਂ ਬਾਅਦ "ਸੇਵ" ਦਬਾਓ।' },
  selectToPrint: { en: 'Select any 2 to Print (Landscape)', pa: 'ਪ੍ਰਿੰਟ ਲਈ 2 ਚੁਣੋ (ਲੈਂਡਸਕੇਪ)' },
  printSelected: { en: '🖨️ Print Selected', pa: '🖨️ ਚੁਣੇ ਪ੍ਰਿੰਟ ਕਰੋ' },
  del: { en: 'Del', pa: 'ਮਿਟਾਓ' },

  // Print
  diaryTitle: { en: "Teacher's Daily Diary", pa: 'ਅਧਿਆਪਕ ਦੀ ਰੋਜ਼ਾਨਾ ਡਾਇਰੀ' },
  date: { en: 'Date', pa: 'ਮਿਤੀ' },
  type: { en: 'Type', pa: 'ਕਿਸਮ' },
  regularTeaching: { en: 'Regular Teaching', pa: 'ਰੈਗੂਲਰ ਅਧਿਆਪਨ' },
  activityReport: { en: 'Activity / Duty Report', pa: 'ਗਤੀਵਿਧੀ / ਡਿਊਟੀ ਰਿਪੋਰਟ' },
  noReport: { en: 'No report written.', pa: 'ਕੋਈ ਰਿਪੋਰਟ ਨਹੀਂ ਲਿਖੀ।' },
  teacherSig: { en: "Teacher's Signature", pa: 'ਅਧਿਆਪਕ ਦੇ ਦਸਤਖ਼ਤ' },
  principalSig: { en: "Principal's Signature", pa: 'ਮੁੱਖ ਅਧਿਆਪਕ ਦੇ ਦਸਤਖ਼ਤ' },

  // Alerts
  savedOk: { en: '✅ Data Saved Successfully!', pa: '✅ ਡਾਟਾ ਸਫ਼ਲਤਾ ਨਾਲ ਸੇਵ ਹੋ ਗਿਆ!' },
  confirmDelete: { en: 'Are you sure you want to delete diary for', pa: 'ਕੀ ਤੁਸੀਂ ਇਸ ਮਿਤੀ ਦੀ ਡਾਇਰੀ ਮਿਟਾਉਣਾ ਚਾਹੁੰਦੇ ਹੋ:' },
  selectAtLeast1: { en: 'Please select at least 1 day to print.', pa: 'ਪ੍ਰਿੰਟ ਲਈ ਘੱਟੋ-ਘੱਟ 1 ਦਿਨ ਚੁਣੋ।' },
  selectMax2: { en: 'Please select maximum 2 days for one landscape page.', pa: 'ਇੱਕ ਲੈਂਡਸਕੇਪ ਪੰਨੇ ਲਈ ਵੱਧ ਤੋਂ ਵੱਧ 2 ਦਿਨ ਚੁਣੋ।' },
  allowPopups: { en: 'Please allow pop-ups to print.', pa: 'ਪ੍ਰਿੰਟ ਲਈ ਪੌਪ-ਅੱਪ ਆਗਿਆ ਦਿਓ।' },
  max2Selected: { en: 'You can select maximum 2 days to print side-by-side.', pa: 'ਤੁਸੀਂ ਵੱਧ ਤੋਂ ਵੱਧ 2 ਦਿਨ ਚੁਣ ਸਕਦੇ ਹੋ।' },

  // Smart Paste
  smartPaste: { en: '⚡ Smart Paste', pa: '⚡ ਸਮਾਰਟ ਪੇਸਟ' },
  smartPasteTitle: { en: 'Smart Paste — Fill Entire Week at Once', pa: 'ਸਮਾਰਟ ਪੇਸਟ — ਪੂਰਾ ਹਫ਼ਤਾ ਇੱਕੋ ਵਾਰ ਭਰੋ' },
  startDate: { en: 'Start Date', pa: 'ਸ਼ੁਰੂ ਮਿਤੀ' },
  endDate: { en: 'End Date', pa: 'ਆਖ਼ਰੀ ਮਿਤੀ' },
  periodNumber: { en: 'Period', pa: 'ਪੀਰੀਅਡ' },
  selectSubject: { en: 'Subject', pa: 'ਵਿਸ਼ਾ' },
  pasteSchedule: { en: 'Paste class-wise schedule here...', pa: 'ਜਮਾਤ-ਅਨੁਸਾਰ ਸ਼ਡਿਊਲ ਇੱਥੇ ਪੇਸਟ ਕਰੋ...' },
  processAndSave: { en: '🚀 Process & Save', pa: '🚀 ਪ੍ਰੋਸੈੱਸ ਕਰੋ ਤੇ ਸੇਵ ਕਰੋ' },
  processing: { en: 'Processing...', pa: 'ਪ੍ਰੋਸੈੱਸ ਹੋ ਰਿਹਾ ਹੈ...' },
  smartPasteSuccess: { en: 'diary entries saved successfully!', pa: 'ਡਾਇਰੀ ਐਂਟਰੀਆਂ ਸਫ਼ਲਤਾ ਨਾਲ ਸੇਵ ਹੋਈਆਂ!' },
  smartPasteError: { en: 'Could not detect any classes. Please check the format.', pa: 'ਕੋਈ ਜਮਾਤ ਨਹੀਂ ਮਿਲੀ। ਕਿਰਪਾ ਕਰਕੇ ਫਾਰਮੈਟ ਚੈੱਕ ਕਰੋ।' },
  holidaySkipped: { en: 'Holiday — skipped', pa: 'ਛੁੱਟੀ — ਛੱਡਿਆ' },
  classesDetected: { en: 'classes detected', pa: 'ਜਮਾਤਾਂ ਮਿਲੀਆਂ' },
  datesGenerated: { en: 'dates in range', pa: 'ਮਿਤੀਆਂ' },
  previewBeforeSave: { en: 'Preview before saving', pa: 'ਸੇਵ ਤੋਂ ਪਹਿਲਾਂ ਝਲਕ' },
  close: { en: 'Close', pa: 'ਬੰਦ ਕਰੋ' },
  preview: { en: 'Preview', pa: 'ਝਲਕ' },

  // Voice Typing
  voiceType: { en: '🎤 Voice Type', pa: '🎤 ਬੋਲ ਕੇ ਲਿਖੋ' },
  listening: { en: 'Listening...', pa: 'ਸੁਣ ਰਿਹਾ ਹੈ...' },
  voiceNotSupported: { en: 'Voice typing is not supported in this browser. Please use Chrome.', pa: 'ਇਸ ਬ੍ਰਾਊਜ਼ਰ ਵਿੱਚ ਵੌਇਸ ਟਾਈਪਿੰਗ ਸਪੋਰਟ ਨਹੀਂ ਹੈ। ਕਿਰਪਾ ਕਰਕੇ Chrome ਵਰਤੋ।' },
  tapToSpeak: { en: 'Tap 🎤 and speak', pa: '🎤 ਦਬਾਓ ਤੇ ਬੋਲੋ' },

  // Period options (Punjabi equivalents)
  periods: {
    'Morning Assembly': { en: 'Morning Assembly', pa: 'ਸਵੇਰ ਦੀ ਸਭਾ' },
    '1st Period': { en: '1st Period', pa: 'ਪਹਿਲਾਂ ਪੀਰੀਅਡ' },
    '2nd Period': { en: '2nd Period', pa: 'ਦੂਜਾ ਪੀਰੀਅਡ' },
    '3rd Period': { en: '3rd Period', pa: 'ਤੀਸਰਾ ਪੀਰੀਅਡ' },
    '4th Period': { en: '4th Period', pa: 'ਚੌਥਾ ਪੀਰੀਅਡ' },
    'Break / Recess': { en: 'Break / Recess', pa: 'ਛੁੱਟੀ / ਬ੍ਰੇਕ' },
    '5th Period': { en: '5th Period', pa: 'ਪੰਜਵਾਂ ਪੀਰੀਅਡ' },
    '6th Period': { en: '6th Period', pa: 'ਛੇਵਾਂ ਪੀਰੀਅਡ' },
    '7th Period': { en: '7th Period', pa: 'ਸੱਤਵਾਂ ਪੀਰੀਅਡ' },
    '8th Period': { en: '8th Period', pa: 'ਅੱਠਵਾਂ ਪੀਰੀਅਡ' },
    'Zero Period': { en: 'Zero Period', pa: 'ਜ਼ੀਰੋ ਪੀਰੀਅਡ' },
    'Free / Vacant': { en: 'Free / Vacant', pa: 'ਖ਼ਾਲੀ ਪੀਰੀਅਡ' },
    'Arrangement': { en: 'Arrangement', pa: 'ਪ੍ਰਬੰਧ' },
    'Checking Period': { en: 'Checking Period', pa: 'ਚੈਕਿੰਗ ਪੀਰੀਅਡ' },
    'Library Duty': { en: 'Library Duty', pa: 'ਲਾਇਬ੍ਰੇਰੀ ਡਿਊਟੀ' },
    'Stay Back': { en: 'Stay Back', pa: 'ਸਟੇ ਬੈਕ' },
  } as Record<string, { en: string; pa: string }>,

  subjects: {
    '-': { en: '-', pa: '-' },
    'Math': { en: 'Math', pa: 'ਗਣਿਤ' },
    'Science': { en: 'Science', pa: 'ਵਿਗਿਆਨ' },
    'English': { en: 'English', pa: 'ਅੰਗਰੇਜ਼ੀ' },
    'SST': { en: 'SST', pa: 'ਸਮਾਜਿਕ ਵਿਗਿਆਨ' },
    'Hindi': { en: 'Hindi', pa: 'ਹਿੰਦੀ' },
    'Punjabi': { en: 'Punjabi', pa: 'ਪੰਜਾਬੀ' },
    'CSC': { en: 'CSC', pa: 'ਕੰਪਿਊਟਰ' },
    'Phy. Edu.': { en: 'Phy. Edu.', pa: 'ਸਰੀਰਕ ਸਿੱਖਿਆ' },
    'Notebook Checking': { en: 'Notebook Checking', pa: 'ਕਾਪੀ ਚੈਕਿੰਗ' },
    'Test Prep': { en: 'Test Prep', pa: 'ਟੈਸਟ ਤਿਆਰੀ' },
    'Other': { en: 'Other', pa: 'ਹੋਰ' },
  } as Record<string, { en: string; pa: string }>,

  classes: {
    '-': { en: '-', pa: '-' },
    '6th': { en: '6th', pa: '6ਵੀਂ' },
    '7th': { en: '7th', pa: '7ਵੀਂ' },
    '8th': { en: '8th', pa: '8ਵੀਂ' },
    '9th': { en: '9th', pa: '9ਵੀਂ' },
    '10th': { en: '10th', pa: '10ਵੀਂ' },
    '11th': { en: '11th', pa: '11ਵੀਂ' },
    '12th': { en: '12th', pa: '12ਵੀਂ' },
  } as Record<string, { en: string; pa: string }>,
};

export default T;
