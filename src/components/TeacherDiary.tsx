import React, { useState, useEffect } from 'react';
import type { DiaryLang } from './diaryTranslations';
import T from './diaryTranslations';
import { useAuth } from '../context/AuthContext';
import { diaryService } from '../services/firestoreService';
import { Send, CheckCircle, Clock, FileEdit, X, Eye, Mic, MicOff, Zap, Calendar } from 'lucide-react';

type DiaryEntry = { id: string; period: string; classLevel: string; subject: string; topic: string; };
type DiaryStatus = 'DRAFT' | 'SUBMITTED' | 'APPROVED';
type DiaryDayData = { date: string; dayType: 'Regular' | 'Non-Teaching'; nonTeachingReason: string; dayReport: string; entries: DiaryEntry[]; language?: DiaryLang; teacherUid?: string; teacherName?: string; savedAt?: string; status?: DiaryStatus; approvedAt?: string; approvedBy?: string; headRemarks?: string; };

const PERIOD_OPTIONS = ["Morning Assembly","1st Period","2nd Period","3rd Period","4th Period","Break / Recess","5th Period","6th Period","7th Period","8th Period","Zero Period","Free / Vacant","Arrangement","Checking Period","Library Duty","Stay Back"];
const CLASS_OPTIONS = ["-","6th","7th","8th","9th","10th","11th","12th"];
const SUBJECT_OPTIONS = ["-","Math","Science","English","SST","Hindi","Punjabi","CSC","Phy. Edu.","Notebook Checking","Test Prep","Other"];
const NT_REASONS_KEYS: Array<'examDuty'|'ptm'|'function'|'holiday'|'other'> = ['examDuty','ptm','function','holiday','other'];
const NT_REASONS_VALUES = ["Exam Duty","PTM","Function","Holiday","Other"];

const TeacherDiary: React.FC = () => {
  const { user } = useAuth();
  const schoolId = user?.schoolId || 'SCHOOL001';
  const schoolName = "GHS Deon Khera, Block Lambi (MKS)";
  const schoolNamePa = "ਸ ਹ ਸ ਦਿਉਣ ਖੇੜਾ, ਬਲਾਕ ਲੰਬੀ (ਸ੍ਰੀ ਮੁਕਤਸਰ ਸਾਹਿਬ)";
  const [lang, setLang] = useState<DiaryLang>('en');
  const t = (key: keyof typeof T) => { const v = T[key]; return typeof v === 'object' && 'en' in v ? (v as any)[lang] : v; };
  const fontClass = lang === 'pa' ? "font-['Noto_Sans_Gurmukhi']" : '';
  const [, setLoadingDiaries] = useState(false);
  const [, setSavingDiary] = useState(false);

  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [dayType, setDayType] = useState<'Regular'|'Non-Teaching'>('Regular');
  const [nonTeachingReason, setNonTeachingReason] = useState('Exam Duty');
  const [dayReport, setDayReport] = useState('');
  const [entries, setEntries] = useState<DiaryEntry[]>([
    { id:'1', period:'1st Period', classLevel:'10th', subject:'Math', topic:'' },
    { id:'2', period:'2nd Period', classLevel:'9th', subject:'Science', topic:'' },
    { id:'3', period:'3rd Period', classLevel:'-', subject:'-', topic:'' },
    { id:'4', period:'4th Period', classLevel:'-', subject:'-', topic:'' },
    { id:'5', period:'5th Period', classLevel:'-', subject:'-', topic:'' },
    { id:'6', period:'6th Period', classLevel:'-', subject:'-', topic:'' },
    { id:'7', period:'7th Period', classLevel:'-', subject:'-', topic:'' },
    { id:'8', period:'8th Period', classLevel:'-', subject:'-', topic:'' },
  ]);

  const [savedDiaries, setSavedDiaries] = useState<DiaryDayData[]>([]);
  const [selectedForPrint, setSelectedForPrint] = useState<string[]>([]);
  const [printOrientation, setPrintOrientation] = useState<'portrait'|'landscape'>('portrait');
  // ─── VOICE TYPING (Web Speech API) ─────────────────
  const [activeVoiceId, setActiveVoiceId] = useState<string|null>(null);
  const recognitionRef = React.useRef<any>(null);

  const stopVoice = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    setActiveVoiceId(null);
  };

  const startVoice = (targetId: string, onResult: (text: string) => void) => {
    stopVoice();
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) { alert(t('voiceNotSupported')); return; }
    const recognition = new SpeechRecognition();
    recognition.lang = lang === 'pa' ? 'pa-IN' : 'en-IN';
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.onresult = (event: any) => {
      let transcript = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) transcript += event.results[i][0].transcript;
      }
      if (transcript) onResult(transcript.trim());
    };
    recognition.onerror = () => stopVoice();
    recognition.onend = () => { setActiveVoiceId(null); recognitionRef.current = null; };
    recognitionRef.current = recognition;
    setActiveVoiceId(targetId);
    recognition.start();
  };

  const toggleVoiceForEntry = (entryId: string) => {
    if (activeVoiceId === `entry_${entryId}`) stopVoice();
    else startVoice(`entry_${entryId}`, (text) => {
      setEntries(prev => prev.map(e => e.id === entryId ? { ...e, topic: e.topic ? `${e.topic} ${text}` : text } : e));
    });
  };

  const toggleVoiceForReport = () => {
    if (activeVoiceId === 'dayReport') stopVoice();
    else startVoice('dayReport', (text) => { setDayReport(prev => prev ? `${prev} ${text}` : text); });
  };

  useEffect(() => { return () => { if (recognitionRef.current) recognitionRef.current.stop(); }; }, []);

  // ─── SMART PASTE ────────────────────────────────────
  type SmartPastePreviewRow = { date: string; period: string; classLevel: string; subject: string; topic: string; isHoliday: boolean };
  const [showSmartPaste, setShowSmartPaste] = useState(false);
  const [spStartDate, setSpStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [spEndDate, setSpEndDate] = useState('');
  const [spText, setSpText] = useState('');
  const [spPreview, setSpPreview] = useState<SmartPastePreviewRow[]>([]);
  const [spSaving, setSpSaving] = useState(false);

  // Generate date range array
  const generateDateRange = (start: string, end: string): string[] => {
    const dates: string[] = [];
    const d = new Date(start);
    const endD = new Date(end);
    while (d <= endD) {
      dates.push(d.toISOString().split('T')[0]);
      d.setDate(d.getDate() + 1);
    }
    return dates;
  };

  // Check if a line is a holiday marker
  const isHolidayLine = (line: string): boolean => {
    const l = line.trim().toLowerCase();
    return l === 'holiday' || l === 'ਛੁੱਟੀ' || l === 'छुट्टी' || l === 'ਛੁਟੀ';
  };

  // Period number to PERIOD_OPTIONS key
  const periodNumToKey = (num: string): string => {
    const n = num.trim();
    const map: Record<string, string> = {
      '1':'1st Period','2':'2nd Period','3':'3rd Period','4':'4th Period',
      '5':'5th Period','6':'6th Period','7':'7th Period','8':'8th Period',
      '0':'Zero Period','morning':'Morning Assembly','free':'Free / Vacant',
      'arrangement':'Arrangement','checking':'Checking Period','library':'Library Duty','stay':'Stay Back',
    };
    // Try direct match first
    if (map[n]) return map[n];
    // Try matching "1st Period", "2nd Period" etc.
    const found = PERIOD_OPTIONS.find(p => p.toLowerCase().startsWith(n.toLowerCase()));
    if (found) return found;
    return map[n] || '1st Period';
  };

  // Match subject name to SUBJECT_OPTIONS
  const matchSubject = (raw: string): string => {
    const l = raw.trim().toLowerCase();
    const subjectMap: Record<string, string> = {
      'math':'Math','maths':'Math','mathematics':'Math','गणित':'Math','ਗਣਿਤ':'Math',
      'science':'Science','sci':'Science','विज्ञान':'Science','ਵਿਗਿਆਨ':'Science',
      'english':'English','eng':'English','अंग्रेज़ी':'English','ਅੰਗਰੇਜ਼ੀ':'English',
      'sst':'SST','social':'SST','social science':'SST','ਸਮਾਜਿਕ ਵਿਗਿਆਨ':'SST',
      'hindi':'Hindi','हिंदी':'Hindi','ਹਿੰਦੀ':'Hindi',
      'punjabi':'Punjabi','ਪੰਜਾਬੀ':'Punjabi','पंजाबी':'Punjabi',
      'csc':'CSC','computer':'CSC','comp':'CSC','ਕੰਪਿਊਟਰ':'CSC',
      'phy. edu.':'Phy. Edu.','pe':'Phy. Edu.','physical':'Phy. Edu.','ਸਰੀਰਕ ਸਿੱਖਿਆ':'Phy. Edu.',
      'notebook checking':'Notebook Checking','ਕਾਪੀ ਚੈਕਿੰਗ':'Notebook Checking',
      'test prep':'Test Prep','ਟੈਸਟ ਤਿਆਰੀ':'Test Prep',
      'other':'Other','ਹੋਰ':'Other',
    };
    if (subjectMap[l]) return subjectMap[l];
    // Direct match in SUBJECT_OPTIONS
    const found = SUBJECT_OPTIONS.find(s => s.toLowerCase() === l);
    return found || 'Other';
  };

  // Parse block header: "1 | 10th | Science" or "3rd Period | 9th | Math"
  const parseBlockHeader = (line: string): { period: string; classLevel: string; subject: string } | null => {
    const trimmed = line.trim();
    const parts = trimmed.split(/[|]/).map(p => p.trim());
    if (parts.length >= 3) {
      // Format: Period | Class | Subject
      const period = periodNumToKey(parts[0].replace(/(?:st|nd|rd|th)\s*period/i, '').trim() || parts[0]);
      const classRaw = parts[1].replace(/th|ਵੀਂ/gi, '').trim();
      const classMap: Record<string, string> = { '6':'6th','7':'7th','8':'8th','9':'9th','10':'10th','11':'11th','12':'12th' };
      const classLevel = classMap[classRaw] || parts[1].trim();
      const subject = matchSubject(parts[2]);
      if (CLASS_OPTIONS.includes(classLevel)) {
        return { period: PERIOD_OPTIONS.includes(period) ? period : periodNumToKey(parts[0]), classLevel, subject };
      }
    }
    return null;
  };

  // Parse text into preview rows
  const parseSmartPaste = () => {
    if (!spStartDate || !spEndDate) { alert(lang === 'pa' ? 'ਮਿਤੀ ਚੁਣੋ' : 'Please select dates'); return; }
    const dates = generateDateRange(spStartDate, spEndDate);
    if (dates.length === 0) { alert(lang === 'pa' ? 'ਗ਼ਲਤ ਮਿਤੀ ਰੇਂਜ' : 'Invalid date range'); return; }

    const lines = spText.split('\n');
    const blocks: { period: string; classLevel: string; subject: string; topics: string[] }[] = [];
    let current: { period: string; classLevel: string; subject: string } | null = null;
    let currentTopics: string[] = [];

    for (const line of lines) {
      const header = parseBlockHeader(line);
      if (header) {
        if (current && currentTopics.length > 0) {
          blocks.push({ ...current, topics: [...currentTopics] });
        }
        current = header;
        currentTopics = [];
      } else if (current && line.trim()) {
        currentTopics.push(line.trim());
      }
    }
    if (current && currentTopics.length > 0) {
      blocks.push({ ...current, topics: currentTopics });
    }

    if (blocks.length === 0) {
      alert(t('smartPasteError'));
      return;
    }

    // Build preview rows
    const preview: SmartPastePreviewRow[] = [];
    for (const block of blocks) {
      for (let i = 0; i < Math.min(block.topics.length, dates.length); i++) {
        const topic = block.topics[i];
        const holiday = isHolidayLine(topic);
        preview.push({
          date: dates[i],
          period: block.period,
          classLevel: block.classLevel,
          subject: block.subject,
          topic: holiday ? (t('holidaySkipped') as string) : topic,
          isHoliday: holiday,
        });
      }
    }
    setSpPreview(preview);
  };

  // Save Smart Paste data to Firestore with merge
  const handleSmartPasteSave = async () => {
    if (!user || spPreview.length === 0) return;
    setSpSaving(true);

    // Group preview by date
    const byDate: Record<string, SmartPastePreviewRow[]> = {};
    for (const row of spPreview) {
      if (row.isHoliday) continue; // Skip holidays
      if (!byDate[row.date]) byDate[row.date] = [];
      byDate[row.date].push(row);
    }

    let savedCount = 0;
    const newDiaries: any[] = [];

    for (const [dateStr, rows] of Object.entries(byDate)) {
      // Build new entries for this date from Smart Paste
      const newEntries: DiaryEntry[] = rows.map((r, idx) => ({
        id: `sp_${idx + 1}`,
        period: r.period,
        classLevel: r.classLevel,
        subject: r.subject,
        topic: r.topic,
      }));

      // Fetch existing diary to merge
      const existing = await diaryService.getDiary(schoolId, user.uid, dateStr);

      let mergedEntries: DiaryEntry[];
      if (existing && existing.entries) {
        // Merge: replace entries with same period+classLevel, keep others
        mergedEntries = [...existing.entries];
        for (const ne of newEntries) {
          const existIdx = mergedEntries.findIndex(
            e => e.period === ne.period && e.classLevel === ne.classLevel
          );
          if (existIdx >= 0) {
            mergedEntries[existIdx] = ne;
          } else {
            mergedEntries.push({ ...ne, id: (mergedEntries.length + 1).toString() });
          }
        }
      } else {
        mergedEntries = newEntries;
      }

      // Re-number IDs
      mergedEntries = mergedEntries.map((e, i) => ({ ...e, id: (i + 1).toString() }));

      const diaryData: any = {
        date: dateStr,
        dayType: 'Regular' as const,
        nonTeachingReason: '',
        dayReport: existing?.dayReport || '',
        entries: mergedEntries,
        language: lang,
        teacherUid: user.uid,
        teacherName: user.name,
        savedAt: new Date().toISOString(),
        status: existing?.status || 'DRAFT',
      };

      const ok = await diaryService.saveDiary(schoolId, user.uid, diaryData);
      if (ok) {
        savedCount++;
        newDiaries.push(diaryData);
      }
    }

    // Update local savedDiaries state
    if (newDiaries.length > 0) {
      setSavedDiaries(prev => {
        const updated = [...prev];
        for (const nd of newDiaries) {
          const idx = updated.findIndex(d => d.date === nd.date && (d.teacherUid === user.uid || !d.teacherUid));
          if (idx >= 0) updated[idx] = nd;
          else updated.push(nd);
        }
        return updated.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      });
    }

    setSpSaving(false);
    setShowSmartPaste(false);
    setSpText('');
    setSpPreview([]);
    alert(`✅ ${savedCount} ${t('smartPasteSuccess')}`);
  };

  // Load diaries from Firestore (HEAD sees all, others see own)
  useEffect(() => {
    const load = async () => {
      if (!user) return;
      setLoadingDiaries(true);
      const diaries = user.role === 'HEAD'
        ? await diaryService.getAllDiaries(schoolId)
        : await diaryService.getTeacherDiaries(schoolId, user.uid);
      setSavedDiaries(diaries as DiaryDayData[]);
      setLoadingDiaries(false);
    };
    load();
  }, [user, schoolId]);

  const handleSave = async () => {
    if (!user) return;
    // Check if diary is already submitted/approved — teachers cannot overwrite
    const existing = savedDiaries.find(d => d.date === date && d.teacherUid === user.uid);
    if (existing && existing.status && existing.status !== 'DRAFT' && user.role !== 'HEAD') {
      alert('❌ This diary is already submitted. Cannot edit.');
      return;
    }
    setSavingDiary(true);
    const newEntry: DiaryDayData = { date, dayType, nonTeachingReason, dayReport, entries, language: lang, teacherUid: user.uid, teacherName: user.name, savedAt: new Date().toISOString(), status: 'DRAFT' };
    const ok = await diaryService.saveDiary(schoolId, user.uid, newEntry as any);
    if (ok) {
      const updated = savedDiaries.filter(d => !(d.date === date && (d.teacherUid === user.uid || !d.teacherUid)));
      updated.push(newEntry);
      updated.sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      setSavedDiaries(updated);
      alert(t('savedOk'));
    } else alert('❌ Failed to save.');
    setSavingDiary(false);
  };

  const handleSubmitToHead = async (diary: DiaryDayData) => {
    if (!user) return;
    const uid = diary.teacherUid || user.uid;
    if (!confirm('Submit this diary to Head for approval? You won\'t be able to edit it after.')) return;
    const updatedDiary = { ...diary, teacherUid: uid, teacherName: diary.teacherName || user.name, status: 'SUBMITTED' as DiaryStatus, savedAt: new Date().toISOString() };
    const ok = await diaryService.saveDiary(schoolId, uid, updatedDiary as any);
    if (ok) {
      setSavedDiaries(prev => prev.map(d => d.date === diary.date && (d.teacherUid === uid || !d.teacherUid) ? updatedDiary : d));
      alert('✅ Diary submitted to Head!');
    } else alert('❌ Failed to submit. Check your connection.');
  };

  const handleApprove = async (diary: DiaryDayData) => {
    if (!user || user.role !== 'HEAD') return alert('Only HEAD can approve.');
    const uid = diary.teacherUid || '';
    if (!uid) return alert('❌ Cannot identify teacher. Ask them to re-save the diary.');
    const updatedDiary = { ...diary, status: 'APPROVED' as DiaryStatus, approvedAt: new Date().toISOString(), approvedBy: user.name };
    const ok = await diaryService.saveDiary(schoolId, uid, updatedDiary as any);
    if (ok) {
      setSavedDiaries(prev => prev.map(d => d.date === diary.date && d.teacherUid === uid ? updatedDiary : d));
      alert('✅ Diary Approved!');
    } else alert('❌ Failed.');
  };

  const handleDelete = async (targetDate: string, ownerUid?: string) => {
    if(confirm(`${t('confirmDelete')} ${targetDate}?`)) {
      const uid = ownerUid || user?.uid || '';
      await diaryService.deleteDiary(schoolId, uid, targetDate);
      setSavedDiaries(prev => prev.filter(d => !(d.date === targetDate && (d.teacherUid === uid || !d.teacherUid))));
      if(date === targetDate) setDayReport('');
    }
  };

  const loadDiary = (diary: DiaryDayData) => {
    setDate(diary.date); setDayType(diary.dayType); setNonTeachingReason(diary.nonTeachingReason);
    setDayReport(diary.dayReport); setEntries(diary.entries);
    if(diary.language) setLang(diary.language);
  };

  const getPrintStyles = (isLandscape: boolean) => `
    @page { size: ${isLandscape ? 'A4 landscape' : 'A4 portrait'}; margin: 12mm 10mm; }
    * { margin:0; padding:0; box-sizing:border-box; }
    body { font-family: 'Noto Sans Gurmukhi','Segoe UI',Tahoma,sans-serif; color:#1e293b; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
    .print-page { width:100%; display:${isLandscape?'flex':'block'}; gap:0; }
    .diary-half { ${isLandscape?'width:50%;padding:0 12px;':'width:100%;'} page-break-inside:avoid; }
    .diary-half+.diary-half { border-left:2px dashed #cbd5e1; }
    .school-header { text-align:center; margin-bottom:8px; padding-bottom:6px; border-bottom:2.5px double #3b82f6; }
    .school-name { font-size:${isLandscape?'13px':'18px'}; font-weight:900; color:#1e3a5f; letter-spacing:0.5px; }
    .school-name-pa { font-size:${isLandscape?'11px':'15px'}; font-weight:700; color:#334155; margin-top:2px; }
    .diary-title { font-size:${isLandscape?'10px':'13px'}; font-weight:700; color:#475569; margin-top:2px; text-transform:uppercase; letter-spacing:1.5px; }
    .lang-badge { display:inline-block; font-size:${isLandscape?'7px':'8px'}; background:#eef2ff; color:#4338ca; padding:1px 6px; border-radius:3px; margin-top:3px; font-weight:600; letter-spacing:0.5px; }
    .meta-row { display:flex; justify-content:space-between; align-items:center; margin:8px 0; font-size:${isLandscape?'9px':'11px'}; font-weight:600; color:#334155; }
    .meta-row span { background:#f1f5f9; padding:3px 10px; border-radius:4px; border:1px solid #e2e8f0; }
    table { width:100%; border-collapse:collapse; margin-top:6px; font-size:${isLandscape?'8.5px':'10.5px'}; }
    thead th { background:#3b52a5; color:white; font-weight:700; padding:${isLandscape?'4px 3px':'7px 6px'}; text-align:center; text-transform:uppercase; font-size:${isLandscape?'7.5px':'9px'}; letter-spacing:0.5px; }
    tbody td { padding:${isLandscape?'3px 4px':'5px 6px'}; border:1px solid #e2e8f0; text-align:center; vertical-align:middle; }
    tbody tr:nth-child(even) { background:#f8fafc; }
    td.topic { text-align:left; font-style:italic; color:#475569; }
    td.period { font-weight:700; color:#1e3a5f; }
    .report-section { margin-top:10px; padding:10px; border:1px solid #e2e8f0; border-radius:6px; background:#fafbfc; }
    .report-section h4 { font-size:${isLandscape?'9px':'11px'}; font-weight:700; color:#3b52a5; margin-bottom:6px; }
    .report-section p { font-size:${isLandscape?'8.5px':'10.5px'}; line-height:1.6; color:#334155; white-space:pre-wrap; }
    .signatures { display:flex; justify-content:space-between; margin-top:${isLandscape?'20px':'40px'}; padding-top:8px; }
    .sig-block { text-align:center; font-size:${isLandscape?'8px':'10px'}; }
    .sig-line { width:${isLandscape?'90px':'140px'}; border-top:1.5px solid #334155; margin:0 auto 4px; }
    .sig-label { font-weight:700; color:#475569; }
  `;

  const buildDiaryHTML = (data: DiaryDayData): string => {
    const L = data.language || lang;
    const tl = (key: keyof typeof T) => { const v = T[key]; return typeof v === 'object' && 'en' in v ? (v as any)[L] : v; };
    const fmtDate = data.date.split('-').reverse().join('-');
    const typeLabel = data.dayType === 'Regular' ? tl('regularTeaching') : (T[NT_REASONS_KEYS[NT_REASONS_VALUES.indexOf(data.nonTeachingReason)] || 'other'] as any)?.[L] || data.nonTeachingReason;
    const sName = L === 'pa' ? schoolNamePa : schoolName;
    const langLabel = L === 'pa' ? 'ਪੰਜਾਬੀ' : 'English';

    let bodyContent = '';
    if(data.dayType === 'Regular') {
      const rows = data.entries.map(e => {
        const pLabel = T.periods[e.period]?.[L] || e.period;
        const cLabel = T.classes[e.classLevel]?.[L] || e.classLevel;
        const sLabel = T.subjects[e.subject]?.[L] || e.subject;
        return `<tr><td class="period">${pLabel}</td><td>${cLabel}</td><td>${sLabel}</td><td class="topic">${e.topic||'—'}</td></tr>`;
      }).join('');
      bodyContent = `<table><thead><tr><th style="width:18%">${tl('period')}</th><th style="width:7%">${tl('class')}</th><th style="width:14%">${tl('subject')}</th><th>${tl('topicWorkDone')}</th></tr></thead><tbody>${rows}</tbody></table>`;
    } else {
      bodyContent = `<div class="report-section"><h4>${tl('activityReport')} (${typeLabel})</h4><p>${data.dayReport||tl('noReport')}</p></div>`;
    }

    return `<div class="diary-half">
      <div class="school-header">
        <div class="school-name">${sName}</div>
        <div class="diary-title">${tl('diaryTitle')}</div>
        <div class="lang-badge">${langLabel}</div>
      </div>
      <div class="meta-row"><span>📅 ${tl('date')}: ${fmtDate}</span><span>📋 ${tl('type')}: ${typeLabel}</span></div>
      ${bodyContent}
      <div class="signatures">
        <div class="sig-block"><div class="sig-line"></div><div class="sig-label">${tl('teacherSig')}</div></div>
        <div class="sig-block"><div class="sig-line"></div><div class="sig-label">${tl('principalSig')}</div></div>
      </div>
    </div>`;
  };

  const openPrintWindow = (bodyHTML: string, isLandscape: boolean) => {
    // Remove old print iframe if exists
    const oldFrame = document.getElementById('diary-print-frame');
    if (oldFrame) oldFrame.remove();

    const iframe = document.createElement('iframe');
    iframe.id = 'diary-print-frame';
    iframe.style.position = 'fixed';
    iframe.style.top = '-10000px';
    iframe.style.left = '-10000px';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = 'none';
    document.body.appendChild(iframe);

    const iframeDoc = iframe.contentWindow?.document;
    if (!iframeDoc) return;

    iframeDoc.open();
    iframeDoc.write(`<!DOCTYPE html><html><head><title>Teacher Diary</title><link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Gurmukhi:wght@400;500;600;700;800;900&display=swap" rel="stylesheet"/><style>${getPrintStyles(isLandscape)}</style></head><body><div class="print-page">${bodyHTML}</div></body></html>`);
    iframeDoc.close();

    // Wait for font to load then print
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    }, 700);
  };

  const printDiary = () => {
    const currentData: DiaryDayData = { date, dayType, nonTeachingReason, dayReport, entries, language: lang };
    openPrintWindow(buildDiaryHTML(currentData), printOrientation === 'landscape');
  };

  const printSelectedDiaries = () => {
    if(selectedForPrint.length === 0) { alert(t('selectAtLeast1')); return; }
    if(selectedForPrint.length > 2) { alert(t('selectMax2')); return; }
    const isLandscape = selectedForPrint.length === 2;
    let bodyHTML = '';
    for(const diaryDate of selectedForPrint) {
      const data = savedDiaries.find(d => d.date === diaryDate);
      if(data) bodyHTML += buildDiaryHTML(data);
    }
    openPrintWindow(bodyHTML, isLandscape);
  };

  const togglePrintSelection = (d: string) => {
    if(selectedForPrint.includes(d)) setSelectedForPrint(prev => prev.filter(i => i !== d));
    else if(selectedForPrint.length >= 2) alert(t('max2Selected'));
    else setSelectedForPrint(prev => [...prev, d]);
  };

  const updateEntry = (id: string, field: keyof DiaryEntry, value: string) => setEntries(prev => prev.map(e => e.id === id ? {...e,[field]:value} : e));
  const addNewRow = () => setEntries([...entries, { id:(entries.length+1).toString(), period:'Free / Vacant', classLevel:'-', subject:'-', topic:'' }]);
  const deleteRow = (id: string) => setEntries(entries.filter(e => e.id !== id));

  const pLabel = (key: string) => T.periods[key]?.[lang] || key;
  const cLabel = (key: string) => T.classes[key]?.[lang] || key;
  const sLabel = (key: string) => T.subjects[key]?.[lang] || key;

  return (
    <div className={`max-w-7xl mx-auto p-4 md:p-6 space-y-6 bg-white min-h-screen ${fontClass}`}>

      {/* HEADER */}
      <div className="flex flex-col md:flex-row justify-between items-start gap-4 border-b pb-4">
        <div>
          <h2 className="text-2xl font-black text-slate-800">{t('title')}</h2>
          <p className="text-slate-500 font-bold text-sm">{t('subtitle')}</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {/* 🌐 LANGUAGE TOGGLE */}
          <div className="flex bg-amber-50 rounded-lg p-0.5 border-2 border-amber-300 shadow-sm">
            <button onClick={() => setLang('en')} className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${lang==='en' ? 'bg-amber-500 text-white shadow-sm' : 'text-amber-700 hover:text-amber-900'}`}>
              English
            </button>
            <button onClick={() => setLang('pa')} className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all font-['Noto_Sans_Gurmukhi'] ${lang==='pa' ? 'bg-amber-500 text-white shadow-sm' : 'text-amber-700 hover:text-amber-900'}`}>
              ਪੰਜਾਬੀ
            </button>
          </div>

          <button onClick={handleSave} className="px-5 py-2 bg-green-600 text-white font-bold rounded-lg shadow hover:bg-green-700 transition flex items-center gap-2">
            {t('save')}
          </button>
          <button onClick={() => { setShowSmartPaste(true); setSpPreview([]); setSpText(''); }} className="px-5 py-2 bg-purple-600 text-white font-bold rounded-lg shadow hover:bg-purple-700 transition flex items-center gap-2">
            <Zap size={16}/> {t('smartPaste')}
          </button>
          <div className="flex bg-slate-100 rounded-lg p-0.5 border border-slate-200">
            <button onClick={() => setPrintOrientation('portrait')} className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${printOrientation==='portrait' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
              {t('portrait')}
            </button>
            <button onClick={() => setPrintOrientation('landscape')} className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${printOrientation==='landscape' ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
              {t('landscape')}
            </button>
          </div>
          <button onClick={printDiary} className="px-5 py-2 bg-indigo-600 text-white font-bold rounded-lg shadow hover:bg-indigo-700 transition flex items-center gap-2">
            {t('printCurrent')}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

        {/* INPUT FORM */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex flex-wrap gap-4 items-center justify-between">
            <input type="date" value={date} onChange={e => setDate(e.target.value)} aria-label="Diary date" className="p-2 border-2 border-slate-200 rounded-lg font-bold text-slate-700 outline-none focus:border-indigo-500"/>
            <div className="flex gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="radio" name="dayType" value="Regular" checked={dayType==='Regular'} onChange={() => setDayType('Regular')} className="w-4 h-4 text-indigo-600"/>
                <span className="font-semibold text-sm">{t('regular')}</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="radio" name="dayType" value="Non-Teaching" checked={dayType==='Non-Teaching'} onChange={() => setDayType('Non-Teaching')} className="w-4 h-4 text-indigo-600"/>
                <span className="font-semibold text-sm">{t('nonTeaching')}</span>
              </label>
            </div>
          </div>

          {dayType === 'Regular' ? (
            <div className="space-y-4">
              <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
                <table className="w-full text-left">
                  <thead className="bg-indigo-50 border-b border-indigo-100">
                    <tr>
                      <th className="p-3 text-indigo-900 font-bold text-xs w-32 text-center">{t('period')}</th>
                      <th className="p-3 text-indigo-900 font-bold text-xs w-20 text-center">{t('class')}</th>
                      <th className="p-3 text-indigo-900 font-bold text-xs w-32 text-center">{t('subject')}</th>
                      <th className="p-3 text-indigo-900 font-bold text-xs">{t('workDone')}</th>
                      <th className="p-3 text-indigo-900 font-bold text-xs w-10"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {entries.map(entry => (
                      <tr key={entry.id} className="hover:bg-slate-50">
                        <td className="p-1"><select aria-label="Period" value={entry.period} onChange={e => updateEntry(entry.id,'period',e.target.value)} className="w-full p-1 text-sm border border-slate-200 rounded text-center outline-none">{PERIOD_OPTIONS.map(o => <option key={o} value={o}>{pLabel(o)}</option>)}</select></td>
                        <td className="p-1"><select aria-label="Class" value={entry.classLevel} onChange={e => updateEntry(entry.id,'classLevel',e.target.value)} className="w-full p-1 text-sm border border-slate-200 rounded text-center outline-none">{CLASS_OPTIONS.map(o => <option key={o} value={o}>{cLabel(o)}</option>)}</select></td>
                        <td className="p-1"><select aria-label="Subject" value={entry.subject} onChange={e => updateEntry(entry.id,'subject',e.target.value)} className="w-full p-1 text-sm border border-slate-200 rounded text-center outline-none">{SUBJECT_OPTIONS.map(o => <option key={o} value={o}>{sLabel(o)}</option>)}</select></td>
                        <td className="p-1">
                          <div className="flex items-center gap-1">
                            <input aria-label="Topic" type="text" value={entry.topic} onChange={e => updateEntry(entry.id,'topic',e.target.value)} className="w-full p-1 text-sm border border-slate-200 rounded outline-none" placeholder={lang==='pa'?'ਵਿਸ਼ਾ ਲਿਖੋ...':'Type topic...'}/>
                            <button
                              onClick={() => toggleVoiceForEntry(entry.id)}
                              className={`flex-shrink-0 p-1 rounded-full transition-all ${
                                activeVoiceId === `entry_${entry.id}`
                                  ? 'bg-red-500 text-white animate-pulse shadow-lg shadow-red-200'
                                  : 'text-slate-400 hover:text-indigo-600 hover:bg-indigo-50'
                              }`}
                              title={activeVoiceId === `entry_${entry.id}` ? t('listening') as string : t('tapToSpeak') as string}
                            >
                              {activeVoiceId === `entry_${entry.id}` ? <MicOff size={14}/> : <Mic size={14}/>}
                            </button>
                          </div>
                        </td>
                        <td className="p-1 text-center"><button onClick={() => deleteRow(entry.id)} className="text-red-400 font-bold hover:text-red-600">×</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <button onClick={addNewRow} className="text-xs font-bold text-indigo-600 hover:underline">{t('addRow')}</button>
            </div>
          ) : (
            <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 space-y-4">
              <div className="flex flex-col gap-1">
                <label className="font-bold text-sm text-slate-700">{t('reason')}</label>
                <select aria-label="Non-teaching reason" value={nonTeachingReason} onChange={e => setNonTeachingReason(e.target.value)} className="p-2 border rounded font-semibold text-sm">
                  {NT_REASONS_VALUES.map((r,i) => <option key={r} value={r}>{(T[NT_REASONS_KEYS[i]] as any)[lang]}</option>)}
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-sm text-slate-700">{t('report')}</label>
                  <button
                    onClick={toggleVoiceForReport}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      activeVoiceId === 'dayReport'
                        ? 'bg-red-500 text-white animate-pulse shadow-lg shadow-red-200'
                        : 'bg-indigo-50 text-indigo-600 hover:bg-indigo-100 border border-indigo-200'
                    }`}
                  >
                    {activeVoiceId === 'dayReport' ? <><MicOff size={14}/> {t('listening')}</> : <><Mic size={14}/> {t('voiceType')}</>}
                  </button>
                </div>
                <textarea rows={6} value={dayReport} onChange={e => setDayReport(e.target.value)} className="w-full p-2 border rounded text-sm" placeholder={t('writeReport') as string}/>
              </div>
            </div>
          )}
        </div>

        {/* SAVED DIARIES */}
        <div className="bg-slate-50 p-6 rounded-2xl border border-slate-200 h-fit">
          <h3 className="text-lg font-black text-slate-700 mb-4">{t('savedDiaries')}</h3>
          {savedDiaries.length === 0 ? (
            <p className="text-sm text-slate-400 italic">{t('noSavedData')}</p>
          ) : (
            <div className="space-y-3">
              <p className="text-xs font-bold text-indigo-600 mb-2">{t('selectToPrint')}</p>
              {savedDiaries.map(diary => {
                const st = diary.status || 'DRAFT';
                const statusBadge = st === 'APPROVED'
                  ? <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full border border-emerald-200"><CheckCircle size={10}/> Approved</span>
                  : st === 'SUBMITTED'
                  ? <span className="flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full border border-amber-200"><Clock size={10}/> Submitted</span>
                  : <span className="flex items-center gap-1 text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full border border-slate-200"><FileEdit size={10}/> Draft</span>;
                return (
                <div key={`${diary.date}_${diary.teacherUid||''}`} className={`p-3 rounded-lg border ${selectedForPrint.includes(diary.date)?'bg-indigo-50 border-indigo-500':'bg-white border-slate-200'}`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <input type="checkbox" aria-label={`Select diary ${diary.date}`} checked={selectedForPrint.includes(diary.date)} onChange={() => togglePrintSelection(diary.date)} className="w-4 h-4 accent-indigo-600"/>
                      <div onClick={() => loadDiary(diary)} className="cursor-pointer">
                        {user?.role === 'HEAD' && (
                          <p className="text-xs font-bold text-indigo-600 mb-0.5">👤 {diary.teacherName || 'Unknown Teacher'}</p>
                        )}
                        <p className="font-bold text-slate-800 text-sm">{diary.date.split('-').reverse().join('-')}</p>
                        <p className="text-xs text-slate-500">{diary.dayType} {diary.language === 'pa' ? '· ਪੰਜਾਬੀ' : '· EN'}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      {statusBadge}
                      {/* Teacher: Submit to Head (only if DRAFT) */}
                      {user?.role !== 'HEAD' && st === 'DRAFT' && (
                        <button onClick={() => handleSubmitToHead(diary)} className="text-xs text-blue-600 hover:text-blue-800 font-bold p-1 hover:bg-blue-50 rounded" title="Submit to Head"><Send size={14}/></button>
                      )}
                      {/* HEAD: Approve (only if SUBMITTED) */}
                      {user?.role === 'HEAD' && st === 'SUBMITTED' && (
                        <button onClick={() => handleApprove(diary)} className="text-xs text-emerald-600 hover:text-emerald-800 font-bold p-1 hover:bg-emerald-50 rounded" title="Approve"><CheckCircle size={14}/></button>
                      )}
                      {/* Delete only if DRAFT or HEAD */}
                      {(st === 'DRAFT' || user?.role === 'HEAD') && (
                        <button onClick={() => handleDelete(diary.date, diary.teacherUid)} className="text-xs text-red-400 hover:text-red-600 font-bold p-1">{t('del')}</button>
                      )}
                    </div>
                  </div>
                  {/* Show approval info */}
                  {st === 'APPROVED' && diary.approvedBy && (
                    <p className="text-[10px] text-emerald-600 mt-1 ml-7">✓ Approved by {diary.approvedBy}</p>
                  )}
                </div>
              );})}
              <button onClick={printSelectedDiaries} disabled={selectedForPrint.length===0} className={`w-full py-3 rounded-lg font-bold text-white shadow transition mt-4 ${selectedForPrint.length===0?'bg-slate-300 cursor-not-allowed':'bg-slate-800 hover:bg-slate-900'}`}>
                {t('printSelected')} ({selectedForPrint.length})
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ═══ SMART PASTE MODAL ═══ */}
      {showSmartPaste && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={() => setShowSmartPaste(false)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            {/* Modal Header */}
            <div className="flex items-center justify-between p-5 border-b border-slate-200 bg-gradient-to-r from-purple-50 to-indigo-50 rounded-t-2xl">
              <div>
                <h3 className="text-xl font-black text-slate-800 flex items-center gap-2">
                  <Zap size={22} className="text-purple-600"/> {t('smartPasteTitle')}
                </h3>
                <p className="text-xs text-slate-500 font-semibold mt-1">
                  {lang === 'pa' ? 'ਜਮਾਤ ਦਾ ਨਾਂ ਲਿਖੋ, ਹੇਠਾਂ ਹਰ ਦਿਨ ਦਾ ਟਾਪਿਕ ਲਿਖੋ। Holiday ਲਿਖੋ ਜੇ ਛੁੱਟੀ ਹੈ।' : 'Write class name, below it write each day\'s topic. Write "Holiday" to skip a date.'}
                </p>
              </div>
              <button onClick={() => setShowSmartPaste(false)} className="p-2 hover:bg-white/80 rounded-lg transition">
                <X size={20} className="text-slate-500"/>
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-4">
              {/* Date Range */}
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-bold text-slate-600 flex items-center gap-1"><Calendar size={12}/> {t('startDate')}</label>
                  <input type="date" value={spStartDate} onChange={e => setSpStartDate(e.target.value)} className="p-2 border-2 border-slate-200 rounded-lg font-bold text-sm text-slate-700 outline-none focus:border-purple-500"/>
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs font-bold text-slate-600 flex items-center gap-1"><Calendar size={12}/> {t('endDate')}</label>
                  <input type="date" value={spEndDate} onChange={e => setSpEndDate(e.target.value)} className="p-2 border-2 border-slate-200 rounded-lg font-bold text-sm text-slate-700 outline-none focus:border-purple-500"/>
                </div>
              </div>

              {/* Date range info */}
              {spStartDate && spEndDate && (
                <p className="text-xs font-semibold text-indigo-600 bg-indigo-50 px-3 py-1.5 rounded-lg inline-block">
                  📅 {generateDateRange(spStartDate, spEndDate).length} {t('datesGenerated')}: {spStartDate.split('-').reverse().join('-')} → {spEndDate.split('-').reverse().join('-')}
                </p>
              )}

              {/* Example Format */}
              <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
                <p className="text-xs font-bold text-slate-600 mb-2">📝 {lang === 'pa' ? 'ਨਮੂਨਾ:' : 'Example Format:'} <span className="text-purple-600">Period | Class | Subject</span></p>
                <pre className="text-xs text-slate-700 font-mono bg-white p-3 rounded-lg border border-slate-100 leading-relaxed overflow-x-auto">{`1 | 10th | Science
Chemical Reactions explained.
Revision of symbols.
Holiday
Displacement reactions.
Practice problems.
Test preparation.

2 | 9th | Math
Algebra basics.
Linear equations.
Holiday
Quadratic equations.
Practice problems.
Revision test.

3 | 8th | English
Essay writing.
Grammar - tenses.
Holiday
Reading comprehension.
Vocabulary.
Creative writing.`}</pre>
              </div>

              {/* Textarea */}
              <div>
                <textarea
                  rows={10}
                  value={spText}
                  onChange={e => { setSpText(e.target.value); setSpPreview([]); }}
                  className="w-full p-4 border-2 border-slate-200 rounded-xl text-sm font-mono focus:border-purple-500 focus:ring-2 focus:ring-purple-100 outline-none transition resize-none"
                  placeholder={t('pasteSchedule') as string}
                />
              </div>

              {/* Parse Button */}
              <button
                onClick={parseSmartPaste}
                disabled={!spText.trim() || !spStartDate || !spEndDate}
                className={`px-5 py-2.5 font-bold rounded-lg transition flex items-center gap-2 text-sm ${spText.trim() && spStartDate && spEndDate ? 'bg-amber-500 text-white hover:bg-amber-600 shadow' : 'bg-slate-100 text-slate-400 cursor-not-allowed'}`}
              >
                <Eye size={16}/> {t('previewBeforeSave')}
              </button>

              {/* Preview Table (Date-wise) */}
              {spPreview.length > 0 && (
                <div className="space-y-3">
                  <h4 className="text-sm font-black text-slate-700 flex items-center gap-2">
                    <Eye size={16} className="text-purple-600"/> {t('preview')} — {spPreview.filter(r => !r.isHoliday).length} entries, {spPreview.filter(r => r.isHoliday).length} holidays skipped
                  </h4>
                  <div className="bg-white rounded-xl shadow-sm border border-purple-200 overflow-hidden">
                    <table className="w-full text-left">
                      <thead className="bg-purple-50 border-b border-purple-100">
                        <tr>
                          <th className="p-2.5 text-purple-900 font-bold text-xs text-center w-28">{t('date')}</th>
                          <th className="p-2.5 text-purple-900 font-bold text-xs text-center w-20">{t('class')}</th>
                          <th className="p-2.5 text-purple-900 font-bold text-xs text-center w-24">{t('periodNumber')}</th>
                          <th className="p-2.5 text-purple-900 font-bold text-xs text-center w-24">{t('selectSubject')}</th>
                          <th className="p-2.5 text-purple-900 font-bold text-xs">{t('workDone')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {spPreview.map((row, idx) => (
                          <tr key={idx} className={row.isHoliday ? 'bg-amber-50/60' : 'hover:bg-purple-50/50'}>
                            <td className="p-2.5 text-center text-xs font-bold text-slate-700">{row.date.split('-').reverse().join('-')}</td>
                            <td className="p-2.5 text-center text-xs font-semibold text-slate-600">{row.isHoliday ? '—' : pLabel(row.period)}</td>
                            <td className="p-2.5 text-center text-xs font-semibold text-slate-600">{cLabel(row.classLevel)}</td>
                            <td className="p-2.5 text-center text-xs font-semibold text-slate-500">{row.isHoliday ? '—' : sLabel(row.subject)}</td>
                            <td className={`p-2.5 text-xs ${row.isHoliday ? 'text-amber-600 font-bold' : 'text-slate-600 italic'}`}>{row.topic}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Save Button */}
                  <button
                    onClick={handleSmartPasteSave}
                    disabled={spSaving}
                    className={`w-full py-3 font-bold rounded-xl shadow-lg transition flex items-center justify-center gap-2 text-sm ${
                      spSaving
                        ? 'bg-slate-400 text-white cursor-not-allowed'
                        : 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white hover:from-purple-700 hover:to-indigo-700'
                    }`}
                  >
                    {spSaving ? <><Clock size={18} className="animate-spin"/> {t('processing')}</> : <><CheckCircle size={18}/> {t('processAndSave')}</>}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TeacherDiary;
