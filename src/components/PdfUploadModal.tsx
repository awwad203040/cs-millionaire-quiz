import React, { useState, useRef, useMemo } from 'react';
import { 
  FileText, Upload, CheckCircle2, AlertCircle, Trash2, Check,
  X, Sparkles, RefreshCw, Layers, Edit3, HelpCircle, FolderPlus, Tag,
  CheckSquare, Square, ListFilter, BookOpen
} from 'lucide-react';
import { Question } from '../types';
import { parseQuestionsFromText, extractUniqueCategories } from '../services/pdfParser';

interface PdfUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onReplaceQuestions: (newQuestions: Question[], newCategories: string[], subjectName?: string, filePath?: string) => void;
  onMergeQuestions?: (newQuestions: Question[], newCategories: string[], subjectName?: string, filePath?: string) => void;
  currentQuestionsCount: number;
  availableCategories: string[];
  currentSubjectName?: string;
}

interface DetectedSectionInfo {
  name: string;
  count: number;
}

const deduceSubjectName = (name: string): string => {
  if (!name) return 'المسابقة';
  const lower = name.toLowerCase();
  if (lower.includes('فيزياء')) return 'الفيزياء';
  if (lower.includes('كيمياء')) return 'الكيمياء';
  if (lower.includes('أحياء') || lower.includes('احياء')) return 'الأحياء';
  if (lower.includes('رياضيات') || lower.includes('جبر') || lower.includes('هندسة')) return 'الرياضيات';
  if (lower.includes('علوم') || lower.includes('العلوم')) return 'العلوم';
  if (lower.includes('حاسب') || lower.includes('كمبيوتر') || lower.includes('تقنية المعلومات')) return 'الحاسب الآلي';
  if (lower.includes('لغة عربية') || lower.includes('عربي') || lower.includes('نحو')) return 'اللغة العربية';
  if (lower.includes('انجليزي') || lower.includes('إنجليزي') || lower.includes('english')) return 'اللغة الإنجليزية';
  if (lower.includes('تاريخ')) return 'التاريخ';
  if (lower.includes('جغرافيا')) return 'الجغرافيا';
  if (lower.includes('إسلامية') || lower.includes('دين') || lower.includes('توحيد') || lower.includes('فقه')) return 'التربية الإسلامية';
  
  let clean = name.replace(/\.[^/.]+$/, '');
  clean = clean.replace(/^(اسئلة|أسئلة|بنك\s+اسئلة|بنك\s+أسئلة|اختبار|امتحان)\s*(الاختيار\s+من\s+متعدد\s+في|في)?\s*/i, '');
  return clean.trim() || 'المسابقة';
};

async function extractPdfTextInBrowser(arrayBuf: ArrayBuffer): Promise<string> {
  const pdfjs: any = await import('pdfjs-dist');
  const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
  const doc = await pdfjs.getDocument({ data: new Uint8Array(arrayBuf) }).promise;
  const pages: string[] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const tc = await page.getTextContent();
    const lines = new Map<number, { x: number; str: string }[]>();
    for (const item of tc.items as any[]) {
      if (!item.str || !item.str.trim()) continue;
      const y = Math.round(item.transform[5] / 3.5) * 3.5;
      if (!lines.has(y)) lines.set(y, []);
      lines.get(y)!.push({ x: item.transform[4], str: item.str });
    }
    const pageText = Array.from(lines.entries())
      .sort((a, b) => b[0] - a[0])
      .map(([, items]) => {
        const hasArabic = items.some((i) => /[\u0600-\u06FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(i.str));
        items.sort((a, b) => (hasArabic ? b.x - a.x : a.x - b.x));
        return items.map((i) => i.str.trim()).filter(Boolean).join(' ');
      })
      .filter(Boolean)
      .join('\n');
    pages.push(pageText);
  }
  return pages.join('\n');
}

export const PdfUploadModal: React.FC<PdfUploadModalProps> = ({
  isOpen,
  onClose,
  onReplaceQuestions,
  onMergeQuestions,
  currentQuestionsCount,
  availableCategories,
  currentSubjectName,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileSizeStr, setFileSizeStr] = useState<string | null>(null);
  const [pagesCount, setPagesCount] = useState<number | null>(null);
  const [rawText, setRawText] = useState<string>('');
  const [rawExtractedQuestions, setRawExtractedQuestions] = useState<Question[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showRawText, setShowRawText] = useState(false);
  const [uploadedFilePath, setUploadedFilePath] = useState<string | null>(null);
  const [detectedSubject, setDetectedSubject] = useState<string>(currentSubjectName || 'المسابقة');

  // Distribution Mode: 'distribute' (multi-section) vs 'single' (single section)
  const [categoryMode, setCategoryMode] = useState<'distribute' | 'single'>('distribute');
  const [selectedSectionNames, setSelectedSectionNames] = useState<string[]>([]);

  // Single Section Settings
  const initialCategoryChoice = availableCategories.length > 0 ? availableCategories[0] : '__CUSTOM__';
  const [selectedCategoryChoice, setSelectedCategoryChoice] = useState<string>(initialCategoryChoice);
  const [customCategoryText, setCustomCategoryText] = useState<string>(
    availableCategories.length === 0 ? 'أسئلة المسابقة' : ''
  );

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Compute detected sections and question counts
  const detectedSections = useMemo<DetectedSectionInfo[]>(() => {
    const counts = new Map<string, number>();
    for (const q of rawExtractedQuestions) {
      const cat = (q.category || '').trim();
      if (cat) {
        counts.set(cat, (counts.get(cat) || 0) + 1);
      }
    }
    return Array.from(counts.entries()).map(([name, count]) => ({ name, count }));
  }, [rawExtractedQuestions]);

  // Compute the current single target category
  const getEffectiveSingleCategory = (): string => {
    if (selectedCategoryChoice === '__AUTO__') {
      return detectedSubject === 'الحاسب الآلي' ? 'أسئلة الحاسب الآلي' : `أسئلة ${detectedSubject}`;
    }
    if (selectedCategoryChoice === '__CUSTOM__') {
      return customCategoryText.trim() || 'قسم جديد';
    }
    return selectedCategoryChoice || (availableCategories[0] || 'أسئلة المسابقة');
  };

  const effectiveSingleCategory = getEffectiveSingleCategory();

  // Active questions ready to import based on mode
  const activeQuestions = useMemo<Question[]>(() => {
    if (categoryMode === 'distribute') {
      if (selectedSectionNames.length === 0) return [];
      return rawExtractedQuestions.filter(q => selectedSectionNames.includes((q.category || '').trim()));
    } else {
      const singleCat = getEffectiveSingleCategory();
      return rawExtractedQuestions.map(q => ({
        ...q,
        category: singleCat,
      }));
    }
  }, [
    rawExtractedQuestions, 
    categoryMode, 
    selectedSectionNames, 
    selectedCategoryChoice, 
    customCategoryText, 
    detectedSubject, 
    availableCategories
  ]);

  if (!isOpen) return null;

  // Process text and extract questions
  const handleProcessText = (text: string) => {
    try {
      const fallbackCat = getEffectiveSingleCategory();
      const extracted = parseQuestionsFromText(text, fallbackCat);
      setRawExtractedQuestions(extracted);

      // Detect sections
      const counts = new Map<string, number>();
      for (const q of extracted) {
        const c = (q.category || '').trim();
        if (c) counts.set(c, (counts.get(c) || 0) + 1);
      }
      const sections = Array.from(counts.entries()).map(([name, count]) => ({ name, count }));

      if (sections.length > 1) {
        setCategoryMode('distribute');
        setSelectedSectionNames(sections.map(s => s.name));
      } else {
        setCategoryMode('single');
        setSelectedSectionNames(sections.map(s => s.name));
      }

      if (extracted.length === 0) {
        setErrorMsg('لم يتم التعرف على أسئلة بتنسيق الخيارات المتعددة (أ، ب، ج، د). يمكنك فحص النص المستخرج وتعديله بالأسفل.');
      } else {
        setErrorMsg(null);
      }
    } catch (e: any) {
      setErrorMsg('حدث خطأ أثناء تحليل الأسئلة: ' + (e.message || ''));
    }
  };

  // Toggle section selection
  const handleToggleSection = (secName: string) => {
    setSelectedSectionNames(prev => 
      prev.includes(secName) ? prev.filter(s => s !== secName) : [...prev, secName]
    );
  };

  const handleSelectAllSections = () => {
    setSelectedSectionNames(detectedSections.map(s => s.name));
  };

  const handleDeselectAllSections = () => {
    setSelectedSectionNames([]);
  };

  // Changing single category selection
  const handleCategoryChoiceChange = (choice: string) => {
    setSelectedCategoryChoice(choice);
  };

  // Native File Picker or Browser Fallback
  const handleSelectFile = async () => {
    setErrorMsg(null);
    try {
      if (window.electronAPI?.selectAndReadPdf) {
        setIsLoading(true);
        const res = await window.electronAPI.selectAndReadPdf();
        setIsLoading(false);
        if (res.canceled) return;
        if (res.success && res.text) {
          const fName = res.fileName || 'ملف PDF';
          setFileName(fName);
          setUploadedFilePath(res.filePath || null);
          setPagesCount(res.pagesCount || 1);
          if (res.fileSize) {
            setFileSizeStr(`${Math.round(res.fileSize / 1024)} كيلوبايت`);
          }
          const inferredSubject = deduceSubjectName(fName);
          setDetectedSubject(inferredSubject);

          setRawText(res.text);
          handleProcessText(res.text);
        } else {
          setErrorMsg(res.message || 'تعذر قراءة ملف PDF.');
        }
      } else {
        fileInputRef.current?.click();
      }
    } catch (err: any) {
      setIsLoading(false);
      setErrorMsg('حدث خطأ أثناء فتح الملف: ' + err.message);
    }
  };

  const handleFileInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processFileObject(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    await processFileObject(file);
  };

  const processFileObject = async (file: File) => {
    setFileName(file.name);
    setFileSizeStr(`${Math.round(file.size / 1024)} كيلوبايت`);
    setErrorMsg(null);
    setIsLoading(true);

    const inferredSubject = deduceSubjectName(file.name);
    setDetectedSubject(inferredSubject);

    try {
      if (file.name.toLowerCase().endsWith('.pdf')) {
        const arrayBuf = await file.arrayBuffer();
        if (window.electronAPI?.parsePdfBuffer) {
          const res = await window.electronAPI.parsePdfBuffer(arrayBuf);
          if (res.success && res.text) {
            setRawText(res.text);
            setPagesCount(res.pagesCount || 1);
            handleProcessText(res.text);
          } else {
            setErrorMsg(res.message || 'فشل استخراج النصوص من ملف PDF');
          }
        } else {
          // Browser (no Electron): extract real PDF text with pdf.js instead of
          // reading the binary file as raw text, which yielded no questions.
          const text = await extractPdfTextInBrowser(arrayBuf);
          setRawText(text);
          handleProcessText(text);
        }
      } else {
        const text = await file.text();
        setRawText(text);
        handleProcessText(text);
      }
    } catch (err: any) {
      setErrorMsg('حدث خطأ أثناء قراءة الملف: ' + err.message);
    } finally {
      setIsLoading(false);
    }
  };

  // Question editing handlers
  const handleEditQuestionText = (qId: string, newText: string) => {
    setRawExtractedQuestions(prev => prev.map(q => q.id === qId ? { ...q, question: newText } : q));
  };

  const handleEditOptionText = (qId: string, optIdx: number, newText: string) => {
    setRawExtractedQuestions(prev => prev.map(q => {
      if (q.id === qId) {
        const newOptions = [...q.options] as [string, string, string, string];
        newOptions[optIdx] = newText;
        return { ...q, options: newOptions };
      }
      return q;
    }));
  };

  const handleSetCorrectOption = (qId: string, optIdx: number) => {
    setRawExtractedQuestions(prev => prev.map(q => {
      if (q.id === qId) {
        return {
          ...q,
          correctAnswerIndex: optIdx,
          explanation: `الإجابة الصحيحة هي: ${q.options[optIdx]}`,
        };
      }
      return q;
    }));
  };

  const handleDeleteQuestion = (qId: string) => {
    setRawExtractedQuestions(prev => prev.filter(q => q.id !== qId));
  };

  const handleEditQuestionCategory = (qId: string, newCat: string) => {
    setRawExtractedQuestions(prev => prev.map(q => q.id === qId ? { ...q, category: newCat } : q));
  };

  // Replace questions action
  const handleConfirmReplace = () => {
    if (activeQuestions.length === 0) {
      alert('يرجى تحديد قسم واحد على الأقل يحتوي على أسئلة لإضافتها.');
      return;
    }
    const finalSubject = detectedSubject.trim() || 'المسابقة';
    let summaryMsg = '';

    if (categoryMode === 'distribute') {
      summaryMsg = `المادة: ${finalSubject}\nطريقة التوزيع: توزيع تلقائي على أقسام الملف (${selectedSectionNames.length} قسماً مختاراً)\nإجمالي الأسئلة المحددة: ${activeQuestions.length} سؤالاً\n\nأمثلة على الأقسام المعتمدة:\n${selectedSectionNames.slice(0, 5).map(s => `• ${s}`).join('\n')}${selectedSectionNames.length > 5 ? `\n... وباقي الأقسام (${selectedSectionNames.length} قسماً)` : ''}`;
    } else {
      const targetCat = effectiveSingleCategory;
      summaryMsg = `المادة: ${finalSubject}\nالقسم المستهدف: ${targetCat}\nإجمالي الأسئلة: ${activeQuestions.length} سؤالاً`;
    }

    const confirmMsg = `هل أنت متأكد من استبدال بنك الأسئلة بالكامل؟\n\n${summaryMsg}\n\nسيتم استبدال الأسئلة الحالية (${currentQuestionsCount} سؤالاً) بالأسئلة المحددة الجديدة (${activeQuestions.length} سؤالاً).\nستظهر الأقسام تلقائياً في شاشات الإعداد وبنك الأسئلة مع الحفاظ على كافة الإعدادات.`;
    
    if (window.confirm(confirmMsg)) {
      const newCats = extractUniqueCategories(activeQuestions);
      const combinedCats = Array.from(new Set([...availableCategories, ...newCats]));
      onReplaceQuestions(activeQuestions, combinedCats, finalSubject, uploadedFilePath || undefined);
      onClose();
    }
  };

  // Merge questions action
  const handleConfirmMerge = () => {
    if (activeQuestions.length === 0) {
      alert('يرجى تحديد قسم واحد على الأقل يحتوي على أسئلة لإضافتها.');
      return;
    }
    const finalSubject = detectedSubject.trim() || undefined;
    let desc = '';
    if (categoryMode === 'distribute') {
      desc = `إضافة ودمج ${activeQuestions.length} سؤالاً موزعة عبر ${selectedSectionNames.length} قسماً`;
    } else {
      desc = `إضافة ودمج ${activeQuestions.length} سؤالاً في قسم "${effectiveSingleCategory}"`;
    }

    const confirmMsg = `هل تريد ${desc} مع الحفاظ على الأسئلة الحالية (${currentQuestionsCount} سؤالاً) في باقي الأقسام؟`;
    
    if (window.confirm(confirmMsg)) {
      const newCats = extractUniqueCategories(activeQuestions);
      const combinedCats = Array.from(new Set([...availableCategories, ...newCats]));
      if (onMergeQuestions) {
        onMergeQuestions(activeQuestions, combinedCats, finalSubject, uploadedFilePath || undefined);
      }
      onClose();
    }
  };

  // All category choices for individual question badge editor
  const allCategoryOptions = Array.from(new Set([
    ...availableCategories,
    effectiveSingleCategory,
    ...rawExtractedQuestions.map(q => q.category).filter(Boolean),
  ])).filter(Boolean);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-5 bg-slate-950/85 backdrop-blur-md animate-fadeIn">
      <div 
        className="w-full max-w-4xl max-h-[94vh] flex flex-col bg-slate-900 border-2 border-indigo-500/50 rounded-3xl shadow-2xl overflow-hidden animate-scaleUp text-slate-100"
        dir="rtl"
      >
        {/* Header */}
        <div className="p-4 sm:p-5 bg-gradient-to-r from-slate-900 via-indigo-950/80 to-slate-900 border-b border-slate-700/80 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 shadow-inner">
              <FileText className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-black text-transparent bg-clip-text bg-gradient-to-r from-indigo-200 via-white to-amber-300">
                رفع واستيراد بنك الأسئلة من ملف PDF
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                يدعم تقسيم الأسئلة وتوزيعها على أقسام متعددة تلقائياً أو وضعها في قسم محدد
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            title="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 custom-scrollbar">

          {/* Mode Switch Tabs */}
          <div className="p-1.5 rounded-2xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row gap-1.5 shadow-inner">
            <button
              type="button"
              onClick={() => setCategoryMode('distribute')}
              className={`flex-1 py-2.5 px-3 rounded-xl font-black text-xs sm:text-sm flex items-center justify-center gap-2 transition-all ${
                categoryMode === 'distribute'
                  ? 'bg-gradient-to-r from-indigo-600 via-indigo-500 to-indigo-600 text-white shadow-md shadow-indigo-600/40 ring-1 ring-indigo-400/50'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
              }`}
            >
              <Layers className="w-4 h-4 text-indigo-200" />
              <span>🎯 توزيع الأسئلة تلقائياً بحسب أقسام الملف</span>
              {detectedSections.length > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-indigo-900/80 text-amber-300 text-[11px] font-mono border border-indigo-400/40">
                  {detectedSections.length} أقسام مكتشفة
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setCategoryMode('single')}
              className={`flex-1 py-2.5 px-3 rounded-xl font-black text-xs sm:text-sm flex items-center justify-center gap-2 transition-all ${
                categoryMode === 'single'
                  ? 'bg-gradient-to-r from-indigo-600 via-indigo-500 to-indigo-600 text-white shadow-md shadow-indigo-600/40 ring-1 ring-indigo-400/50'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
              }`}
            >
              <FolderPlus className="w-4 h-4 text-indigo-200" />
              <span>📁 وضع كافة الأسئلة في قسم واحد محدد</span>
            </button>
          </div>

          {/* Section Mode Details */}
          {categoryMode === 'distribute' ? (
            /* MULTI-SECTION DISTRIBUTE MODE */
            <div className="p-4 rounded-2xl bg-gradient-to-r from-slate-950 via-indigo-950/30 to-slate-950 border border-indigo-500/30 shadow-lg space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-xl bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                    <ListFilter className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs sm:text-sm font-black text-indigo-200 flex items-center gap-1.5">
                      <span>تحديد أقسام الملف المراد استيرادها وتوزيع الأسئلة عليها:</span>
                      <span className="text-[11px] text-emerald-300 font-bold bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">
                        توزيع تلقائي
                      </span>
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      يمكنك تحديد الأقسام التي ترغب في تفعيلها، وسيتم توزيع كل مجموعة أسئلة في قسمها الخاص تلقائياً
                    </p>
                  </div>
                </div>

                {detectedSections.length > 0 && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleSelectAllSections}
                      className="px-2.5 py-1 rounded-lg bg-indigo-600/30 hover:bg-indigo-600/50 text-indigo-300 hover:text-white text-[11px] font-bold border border-indigo-500/30 transition-all flex items-center gap-1"
                    >
                      <CheckSquare className="w-3.5 h-3.5" />
                      <span>تحديد الكل ({detectedSections.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDeselectAllSections}
                      className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-rose-300 text-[11px] font-bold border border-slate-700 transition-all flex items-center gap-1"
                    >
                      <Square className="w-3.5 h-3.5" />
                      <span>إلغاء التحديد</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Sections Checkbox List */}
              {detectedSections.length > 0 ? (
                <div className="space-y-2 pt-1">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-[190px] overflow-y-auto custom-scrollbar p-1">
                    {detectedSections.map((sec, idx) => {
                      const isSelected = selectedSectionNames.includes(sec.name);
                      return (
                        <div
                          key={idx}
                          onClick={() => handleToggleSection(sec.name)}
                          className={`p-2.5 rounded-xl border flex items-center justify-between gap-2.5 cursor-pointer transition-all select-none ${
                            isSelected
                              ? 'bg-indigo-950/70 border-indigo-500/80 text-white shadow-sm shadow-indigo-500/20 ring-1 ring-indigo-500/40'
                              : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-300'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className={`w-5 h-5 rounded-lg flex items-center justify-center text-xs font-bold transition-colors ${
                              isSelected ? 'bg-indigo-500 text-white' : 'bg-slate-800 border border-slate-700 text-slate-500'
                            }`}>
                              {isSelected ? <Check className="w-3.5 h-3.5" /> : null}
                            </span>
                            <span className="text-xs font-bold truncate" title={sec.name}>
                              {sec.name}
                            </span>
                          </div>

                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-mono font-bold flex-shrink-0 ${
                            isSelected 
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' 
                              : 'bg-slate-800 text-slate-500'
                          }`}>
                            {sec.count} سؤالاً
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Summary bar */}
                  <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-[11px] text-slate-300 flex-wrap gap-2">
                    <span className="flex items-center gap-1.5">
                      <BookOpen className="w-3.5 h-3.5 text-amber-400" />
                      <span>
                        تم تحديد: <strong className="text-amber-300 font-mono">{selectedSectionNames.length}</strong> من أصل <strong className="text-slate-400 font-mono">{detectedSections.length}</strong> قسم ({activeQuestions.length} سؤالاً جاهزاً للاستيراد)
                      </span>
                    </span>
                    <span className="text-slate-400">
                      سيظهر كل قسم بشكل مستقل في لوحة التحكم وإعداد المسابقة
                    </span>
                  </div>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 text-center text-xs text-slate-400">
                  قم باختيار أو رفع ملف PDF أدناه لاكتشاف أقسام الملف وتوزيع الأسئلة عليها تلقائياً.
                </div>
              )}
            </div>
          ) : (
            /* SINGLE-SECTION MODE */
            <div className="p-4 rounded-2xl bg-gradient-to-r from-slate-950 via-indigo-950/30 to-slate-950 border border-indigo-500/30 shadow-lg space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-xl bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                    <Layers className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs sm:text-sm font-black text-indigo-200 flex items-center gap-1.5">
                      <span>تحديد القسم الموحد لكافة أسئلة هذا الملف:</span>
                      <span className="text-[11px] text-amber-300 font-bold bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-500/20">
                        قسم فردي
                      </span>
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      سيتم وضع جميع الأسئلة المستخرجة في قسم واحد محدد تختاره
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center pt-1">
                {/* Dropdown with existing categories */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-300 flex items-center gap-1">
                    <FolderPlus className="w-3.5 h-3.5 text-indigo-400" />
                    <span>اختر القسم المستهدف:</span>
                  </label>
                  <select
                    value={selectedCategoryChoice}
                    onChange={(e) => handleCategoryChoiceChange(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-indigo-500/40 text-slate-100 text-xs font-bold outline-none focus:border-indigo-400 cursor-pointer shadow-inner"
                  >
                    {availableCategories.length > 0 && (
                      <optgroup label="الأقسام المضافة مسبقاً في البرنامج">
                        {availableCategories.map((cat, idx) => (
                          <option key={idx} value={cat}>
                            📂 {cat}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    <optgroup label="خيارات إضافية">
                      <option value="__CUSTOM__">➕ كتابة قسم جديد يدوياً...</option>
                      <option value="__AUTO__">✨ استخراج اسم القسم تلقائياً من اسم الملف</option>
                    </optgroup>
                  </select>
                </div>

                {/* Custom input or summary display */}
                {selectedCategoryChoice === '__CUSTOM__' ? (
                  <div className="space-y-1 animate-fadeIn">
                    <label className="text-[11px] font-bold text-amber-300 flex items-center gap-1">
                      <Tag className="w-3.5 h-3.5 text-amber-400" />
                      <span>اكتب اسم القسم الجديد:</span>
                    </label>
                    <input
                      type="text"
                      value={customCategoryText}
                      onChange={(e) => setCustomCategoryText(e.target.value)}
                      placeholder="مثال: أسئلة الفيزياء - الوحدة الأولى..."
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-amber-500/50 text-amber-200 text-xs font-bold outline-none focus:border-amber-400 placeholder-slate-500 shadow-inner"
                      autoFocus
                    />
                  </div>
                ) : (
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-400">
                      القسم المعتمد حالياً للأسئلة:
                    </label>
                    <div className="px-3 py-2 rounded-xl bg-slate-950/80 border border-slate-800 text-amber-300 text-xs font-black flex items-center justify-between">
                      <span className="truncate">{effectiveSingleCategory}</span>
                      <span className="text-[10px] text-slate-400 font-normal mr-2 flex-shrink-0">
                        {selectedCategoryChoice === '__AUTO__' ? '(تلقائي)' : '(محدد)'}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
          
          {/* File Upload Dropzone */}
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={handleSelectFile}
            className={`border-2 border-dashed rounded-3xl p-6 text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-3 ${
              isDragging
                ? 'border-indigo-400 bg-indigo-950/40 scale-[1.01]'
                : 'border-slate-700 hover:border-indigo-400/80 bg-slate-950/60 hover:bg-slate-900/80'
            }`}
          >
            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={handleFileInputChange} 
              accept=".pdf,.txt,.json" 
              className="hidden" 
            />

            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500/20 to-purple-500/20 border border-indigo-400/30 flex items-center justify-center text-indigo-400 shadow-md">
              <Upload className="w-7 h-7" />
            </div>

            <div>
              <p className="text-sm sm:text-base font-black text-slate-200">
                اضغط هنا لاختيار ملف PDF من جهازك، أو اسحب وأفلت الملف هنا
              </p>
              <p className="text-xs text-slate-400 mt-1">
                يدعم ملفات PDF المحلية بالكامل دون الحاجة لأي اتصال بالإنترنت
              </p>
            </div>

            <button
              type="button"
              className="mt-1 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-md shadow-indigo-600/30 flex items-center gap-2 pointer-events-none"
            >
              <FileText className="w-4 h-4" />
              <span>استعراض واختيار الملف 📄</span>
            </button>
          </div>

          {/* Loading Indicator */}
          {isLoading && (
            <div className="p-4 rounded-2xl bg-indigo-950/40 border border-indigo-500/30 flex items-center justify-center gap-3 text-indigo-300 text-xs font-bold animate-pulse">
              <RefreshCw className="w-4 h-4 animate-spin" />
              <span>جاري استخراج وتحليل الأسئلة والأقسام من الملف محلياً دون إنترنت...</span>
            </div>
          )}

          {/* Loaded File Info Badge */}
          {fileName && !isLoading && (
            <div className="p-3 rounded-2xl bg-slate-950/80 border border-slate-700 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-bold text-indigo-400">📄 الملف المحدد:</span>
                <span className="font-mono text-slate-200 font-bold">{fileName}</span>
                {fileSizeStr && <span className="text-slate-400">({fileSizeStr})</span>}
                {pagesCount && (
                  <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 text-[11px]">
                    {pagesCount} صفحة
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowRawText(!showRawText);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-semibold transition-colors flex items-center gap-1"
                >
                  <Edit3 className="w-3 h-3" />
                  <span>{showRawText ? 'إخفاء النص المستخرج' : 'عرض / تعديل النص المستخرج'}</span>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleSelectFile();
                  }}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 text-[11px] font-semibold transition-colors"
                >
                  تغيير الملف 🔄
                </button>
              </div>
            </div>
          )}

          {/* Optional Raw Text Area */}
          {showRawText && (
            <div className="space-y-2 p-3.5 rounded-2xl bg-slate-950 border border-slate-700 animate-fadeIn">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-300">
                  النص المستخرج من الملف:
                </span>
                <button
                  type="button"
                  onClick={() => handleProcessText(rawText)}
                  className="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center gap-1"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>إعادة المسح والتحليل ⚡</span>
                </button>
              </div>
              <textarea
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                rows={6}
                className="w-full p-3 rounded-xl bg-slate-900 border border-slate-700 text-slate-200 text-xs font-mono leading-relaxed outline-none focus:border-indigo-400"
                placeholder="الصق نصوص الأسئلة هنا إذا كنت تريد..."
              />
            </div>
          )}

          {/* Error Message */}
          {errorMsg && (
            <div className="p-3.5 rounded-2xl bg-rose-950/60 border border-rose-500/40 text-rose-200 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="font-bold">{errorMsg}</p>
                <p className="text-[11px] text-rose-300/80 mt-1">
                  نصيحة: تأكد أن الملف يحتوي على أسئلة متبوعة بخيارات (أ، ب، ج، د)، أو اضغط على "عرض / تعديل النص المستخرج" بالأعلى للصق الأسئلة يدوياً.
                </p>
              </div>
            </div>
          )}

          {/* Subject Name Input & Tips */}
          {activeQuestions.length > 0 && (
            <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sky-300">اسم المادة / المسابقة:</span>
                  <input
                    type="text"
                    value={detectedSubject}
                    onChange={(e) => setDetectedSubject(e.target.value)}
                    className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-sky-200 font-bold outline-none focus:border-indigo-400 min-w-[140px]"
                    placeholder="مثال: الفيزياء، الحاسب..."
                  />
                </div>

                <div className="flex items-center gap-2">
                  <span className="font-bold text-amber-300">طريقة التوزيع:</span>
                  <span className="px-2.5 py-1 rounded-lg bg-amber-500/10 text-amber-300 border border-amber-500/30 font-bold">
                    {categoryMode === 'distribute' 
                      ? `توزيع تلقائي (${selectedSectionNames.length} قسم)` 
                      : `قسم فردي (${effectiveSingleCategory})`}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 text-slate-400 text-[11px]">
                <HelpCircle className="w-3.5 h-3.5 text-slate-400" />
                <span>يمكنك النقر على أي خيار بالأسفل لتعيينه كإجابة صحيحة مباشرة، أو تعديل قسم أي سؤال</span>
              </div>
            </div>
          )}

          {/* Extracted Questions Preview Section */}
          {activeQuestions.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-black text-emerald-400 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>تم تحديد ({activeQuestions.length}) سؤالاً جاهزاً للإضافة:</span>
                  </span>
                </div>
                <span className="text-[11px] text-slate-400">
                  الإجابة الصحيحة محددة باللون الأخضر ✓
                </span>
              </div>

              {/* Questions List */}
              <div className="space-y-2.5 max-h-[380px] overflow-y-auto custom-scrollbar p-1">
                {activeQuestions.map((q, qIdx) => (
                  <div 
                    key={q.id || qIdx}
                    className="p-3.5 rounded-2xl bg-slate-950/90 border border-slate-800 hover:border-indigo-500/40 transition-all space-y-2.5"
                  >
                    {/* Question Header */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 flex-1">
                        <span className="w-6 h-6 rounded-full bg-indigo-500/20 text-indigo-300 font-mono font-bold text-xs flex items-center justify-center flex-shrink-0">
                          {qIdx + 1}
                        </span>
                        <input
                          type="text"
                          dir="rtl"
                          style={{ unicodeBidi: 'isolate' }}
                          value={q.question}
                          onChange={(e) => handleEditQuestionText(q.id, e.target.value)}
                          className="w-full bg-transparent border-b border-dashed border-slate-700 hover:border-slate-500 focus:border-indigo-400 text-xs sm:text-sm font-black text-slate-100 outline-none pb-0.5"
                          placeholder="نص السؤال..."
                        />
                      </div>

                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        {/* Section Selector per Question */}
                        <select
                          value={q.category}
                          onChange={(e) => handleEditQuestionCategory(q.id, e.target.value)}
                          className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300 text-[10px] font-bold outline-none focus:border-indigo-400 cursor-pointer max-w-[170px] truncate"
                          title="تحديد أو تغيير قسم هذا السؤال"
                        >
                          {allCategoryOptions.map((cat, cIdx) => (
                            <option key={cIdx} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          onClick={() => handleDeleteQuestion(q.id)}
                          className="p-1 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-950/40 transition-colors"
                          title="حذف هذا السؤال"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* 4 Options Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {q.options.map((opt, optIdx) => {
                        const isCorrect = q.correctAnswerIndex === optIdx;
                        const letters = ['أ', 'ب', 'ج', 'د'];
                        return (
                          <div
                            key={optIdx}
                            onClick={() => handleSetCorrectOption(q.id, optIdx)}
                            className={`p-2 rounded-xl border flex items-center gap-2 cursor-pointer transition-all ${
                              isCorrect
                                ? 'bg-emerald-950/70 border-emerald-500/80 text-emerald-200 shadow-sm shadow-emerald-500/20 ring-1 ring-emerald-500/50'
                                : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:border-slate-700'
                            }`}
                          >
                            <span className={`w-5 h-5 rounded-lg flex items-center justify-center font-bold text-xs flex-shrink-0 ${
                              isCorrect ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-400'
                            }`}>
                              {letters[optIdx]}
                            </span>

                            <input
                              type="text"
                              dir="rtl"
                              style={{ unicodeBidi: 'isolate' }}
                              value={opt}
                              onClick={(e) => e.stopPropagation()}
                              onChange={(e) => handleEditOptionText(q.id, optIdx, e.target.value)}
                              className="w-full bg-transparent outline-none text-xs font-semibold"
                            />

                            {isCorrect && (
                              <span className="text-[10px] text-emerald-400 font-bold flex items-center gap-0.5 flex-shrink-0">
                                <Check className="w-3 h-3" />
                                <span>صح</span>
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>

        {/* Modal Footer with Action Buttons */}
        <div className="p-4 sm:p-5 bg-slate-950/95 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 flex-shrink-0">
          <div className="text-xs text-slate-400">
            {activeQuestions.length > 0 ? (
              <span>
                جاهز للاستيراد: <strong className="text-amber-300 font-bold">{activeQuestions.length} سؤالاً</strong>
                {categoryMode === 'distribute' ? (
                  <span> موزعة على <strong className="text-indigo-300 font-bold">{selectedSectionNames.length} قسماً</strong></span>
                ) : (
                  <span> في قسم <strong className="text-indigo-300 font-bold">"{effectiveSingleCategory}"</strong></span>
                )}
              </span>
            ) : (
              <span>اختر ملف PDF للبدء في استخراج الأسئلة وتوزيعها على الأقسام</span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs transition-colors"
            >
              إلغاء
            </button>

            {onMergeQuestions && activeQuestions.length > 0 && (
              <button
                type="button"
                onClick={handleConfirmMerge}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-700 to-indigo-800 hover:from-indigo-600 hover:to-indigo-700 text-white border border-indigo-500/50 font-bold text-xs flex items-center gap-1.5 transition-all shadow-md shadow-indigo-900/40"
                title="إضافة ودمج الأسئلة الجديدة مع الحفاظ على الأسئلة الحالية"
              >
                <span>➕ إضافة ودمج الأسئلة ({activeQuestions.length})</span>
              </button>
            )}

            {/* Prominent Main Replace Button */}
            <button
              type="button"
              disabled={activeQuestions.length === 0}
              onClick={handleConfirmReplace}
              className={`px-5 py-2.5 rounded-xl font-black text-xs sm:text-sm flex items-center gap-2 transition-all shadow-lg ${
                activeQuestions.length > 0
                  ? 'bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600 hover:from-emerald-400 hover:to-teal-400 text-slate-950 shadow-emerald-500/25 hover:scale-105 active:scale-95 cursor-pointer'
                  : 'bg-slate-800 text-slate-500 opacity-50 cursor-not-allowed'
              }`}
              title="استبدال بنك الأسئلة بالكامل بالأسئلة المستخرجة لتعمل مباشرة في المسابقة"
            >
              <RefreshCw className="w-4 h-4" />
              <span>
                🔄 استبدال بنك الأسئلة بالكامل ({activeQuestions.length})
              </span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
