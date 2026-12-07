import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Bot,
  Check,
  CheckCircle2,
  Cpu,
  Download,
  Eye,
  EyeOff,
  FileText,
  Globe,
  HelpCircle,
  Loader2,
  RefreshCw,
  Settings,
  Sparkles,
  Trash2,
  Upload,
  WifiOff,
  X,
} from 'lucide-react';
import { AiConfig, AiDifficultyMode, AiProvider, Difficulty, Question } from '../types';
import { storageService } from '../services/storage';
import {
  buildPageRangeText,
  checkOllamaConnection,
  exportGeneratedQuestionsJson,
  generateQuestionsWithAi,
  verifyGeminiApiKey,
} from '../services/aiQuizClient';

interface AiBookQuizModalProps {
  isOpen: boolean;
  onClose: () => void;
  onMergeQuestions: (
    newQuestions: Question[],
    updatedCategories: string[],
    subjectName?: string
  ) => void;
  onReplaceQuestions: (
    newQuestions: Question[],
    updatedCategories: string[],
    subjectName?: string
  ) => void;
  availableCategories: string[];
  currentSubjectName?: string;
  currentQuestionsCount: number;
}

const GEMINI_MODELS = [
  { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite (سريع وموصى به)' },
  { id: 'gemini-3.5-flash', label: 'Gemini 3.5 Flash (دقة أعلى)' },
  { id: 'gemini-3.5-pro', label: 'Gemini 3.5 Pro (للكتب العلمية المعقدة)' },
  { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro' },
];

const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: 'سهل',
  medium: 'متوسط',
  hard: 'صعب',
  expert: 'خبير',
};

const DIFFICULTY_POINTS: Record<Difficulty, number> = {
  easy: 100,
  medium: 200,
  hard: 300,
  expert: 500,
};

function deduceBookTitle(fileName: string): string {
  return fileName
    .replace(/\.(pdf|txt)$/i, '')
    .replace(/[_-]+/g, ' ')
    .trim();
}

export const AiBookQuizModal: React.FC<AiBookQuizModalProps> = ({
  isOpen,
  onClose,
  onMergeQuestions,
  onReplaceQuestions,
  availableCategories,
  currentSubjectName = 'الحاسب الآلي',
  currentQuestionsCount,
}) => {
  const [aiConfig, setAiConfig] = useState<AiConfig>(() => storageService.getAiConfig());
  const [showApiKey, setShowApiKey] = useState(false);
  const [showSettingsPanel, setShowSettingsPanel] = useState(false);
  const [geminiModels, setGeminiModels] = useState<string[]>([]);
  const [ollamaModels, setOllamaModels] = useState<string[]>([]);
  const [statusFeedback, setStatusFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [isTestingConn, setIsTestingConn] = useState(false);

  // Source book / text states
  const [bookFileName, setBookFileName] = useState('');
  const [bookFilePath, setBookFilePath] = useState<string | undefined>(undefined);
  const [bookPdfBase64, setBookPdfBase64] = useState<string | undefined>(undefined);
  const [bookPages, setBookPages] = useState<{ pageNumber: number; text: string }[]>([]);
  const [totalPages, setTotalPages] = useState(0);
  const [startPage, setStartPage] = useState(1);
  const [endPage, setEndPage] = useState(1);
  const [isLikelyScanned, setIsLikelyScanned] = useState(false);
  const [manualText, setManualText] = useState('');
  const [useManualText, setUseManualText] = useState(false);
  const [isInspectingFile, setIsInspectingFile] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  // Generation parameters
  const [questionCount, setQuestionCount] = useState(15);
  const [categoryName, setCategoryName] = useState('أسئلة من الكتاب');
  const [subjectName, setSubjectName] = useState(currentSubjectName);
  const [difficultyMode, setDifficultyMode] = useState<AiDifficultyMode>('mixed');
  const [customPrompt, setCustomPrompt] = useState('');

  // Progress & results
  const [isGenerating, setIsGenerating] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [generatedQuestions, setGeneratedQuestions] = useState<Question[]>([]);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const saved = storageService.getAiConfig();
    setAiConfig(saved);
    setSubjectName(currentSubjectName);
    setShowSettingsPanel(saved.provider === 'gemini' && !saved.geminiApiKey.trim());
    setStatusFeedback(null);
    setErrorMsg(null);
    setSuccessMsg(null);
  }, [isOpen, currentSubjectName]);

  useEffect(() => {
    if (!isOpen || !window.electronAPI?.onAiProgress) return;
    const unsub = window.electronAPI.onAiProgress((p) => {
      setProgressText(p.message || 'جاري توليد الأسئلة...');
    });
    return () => unsub();
  }, [isOpen]);

  const selectedRangeText = useMemo(() => {
    if (useManualText) return manualText.trim();
    return buildPageRangeText(bookPages, startPage, endPage);
  }, [useManualText, manualText, bookPages, startPage, endPage]);

  if (!isOpen) return null;

  const updateAndSaveConfig = (patch: Partial<AiConfig>) => {
    setAiConfig((prev) => {
      const next = { ...prev, ...patch };
      storageService.saveAiConfig(next);
      return next;
    });
  };

  const handleProviderChange = (provider: AiProvider) => {
    updateAndSaveConfig({ provider });
    setStatusFeedback(null);
    setErrorMsg(null);
    if (provider === 'gemini' && !aiConfig.geminiApiKey.trim()) {
      setShowSettingsPanel(true);
    }
  };

  const handleVerifyGemini = async () => {
    setIsTestingConn(true);
    setStatusFeedback(null);
    storageService.saveAiConfig(aiConfig);
    const res = await verifyGeminiApiKey(aiConfig.geminiApiKey, aiConfig.geminiModel);
    if (res.models && res.models.length > 0) {
      setGeminiModels(res.models);
    }
    if (res.selectedModel && res.selectedModel !== aiConfig.geminiModel) {
      updateAndSaveConfig({ geminiModel: res.selectedModel });
    }
    setStatusFeedback({ ok: res.ok, msg: res.message });
    setIsTestingConn(false);
  };

  const handleCheckOllama = async () => {
    setIsTestingConn(true);
    setStatusFeedback(null);
    storageService.saveAiConfig(aiConfig);
    const res = await checkOllamaConnection(aiConfig.ollamaUrl);
    if (res.models.length > 0) {
      setOllamaModels(res.models);
      if (!res.models.includes(aiConfig.ollamaModel)) {
        updateAndSaveConfig({ ollamaModel: res.models[0] });
      }
    }
    setStatusFeedback({ ok: res.ok, msg: res.message });
    setIsTestingConn(false);
  };

  const applyInspectedBook = (info: {
    fileName: string;
    filePath?: string;
    pdfBase64?: string;
    totalPages: number;
    pages: { pageNumber: number; text: string }[];
    isLikelyScanned: boolean;
  }) => {
    setBookFileName(info.fileName);
    setBookFilePath(info.filePath);
    setBookPdfBase64(info.pdfBase64);
    setBookPages(info.pages);
    setTotalPages(info.totalPages);
    setStartPage(1);
    setEndPage(Math.min(info.totalPages, 25));
    setIsLikelyScanned(info.isLikelyScanned);
    setUseManualText(false);
    setErrorMsg(null);

    const title = deduceBookTitle(info.fileName);
    if (title) {
      setCategoryName(title.slice(0, 60));
    }
  };

  const handleSelectBook = async () => {
    setErrorMsg(null);
    if (window.electronAPI?.selectBookPdf) {
      try {
        setIsInspectingFile(true);
        const res = await window.electronAPI.selectBookPdf();
        setIsInspectingFile(false);
        if (res.canceled) return;
        if (!res.success || !res.pages) {
          setErrorMsg(res.message || 'تعذر قراءة ملف الكتاب.');
          return;
        }
        applyInspectedBook({
          fileName: res.fileName || 'كتاب.pdf',
          filePath: res.filePath,
          totalPages: res.totalPages || res.pages.length || 1,
          pages: res.pages,
          isLikelyScanned: Boolean(res.isLikelyScanned),
        });
      } catch (err: any) {
        setIsInspectingFile(false);
        setErrorMsg(err?.message || 'حدث خطأ أثناء فتح الملف.');
      }
    } else {
      fileInputRef.current?.click();
    }
  };

  const processBrowserFile = async (file: File) => {
    setErrorMsg(null);
    setIsInspectingFile(true);
    try {
      if (file.name.toLowerCase().endsWith('.pdf')) {
        const buf = await file.arrayBuffer();
        const bytes = new Uint8Array(buf);
        let binary = '';
        for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
        const base64Str = btoa(binary);

        if (window.electronAPI?.inspectBookPdfBuffer) {
          const res = await window.electronAPI.inspectBookPdfBuffer(buf);
          if (!res.success || !res.pages) {
            setErrorMsg(res.message || 'تعذر تحليل صفحات ملف PDF.');
            return;
          }
          applyInspectedBook({
            fileName: file.name,
            pdfBase64: base64Str,
            totalPages: res.totalPages || res.pages.length || 1,
            pages: res.pages,
            isLikelyScanned: Boolean(res.isLikelyScanned),
          });
        } else {
          setErrorMsg('يتطلب تحليل PDF تشغيل البرنامج عبر تطبيق سطح المكتب (Electron).');
        }
      } else {
        const text = await file.text();
        applyInspectedBook({
          fileName: file.name,
          totalPages: 1,
          pages: [{ pageNumber: 1, text }],
          isLikelyScanned: false,
        });
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر قراءة الملف المختار.');
    } finally {
      setIsInspectingFile(false);
    }
  };

  const handleGenerate = async (overrideProvider?: AiProvider) => {
    const activeProvider = overrideProvider || aiConfig.provider;
    setErrorMsg(null);
    setSuccessMsg(null);

    if (activeProvider === 'gemini' && !aiConfig.geminiApiKey.trim()) {
      setShowSettingsPanel(true);
      setErrorMsg('يرجى إدخال مفتاح Gemini API أولاً في خانة الإعدادات بالأعلى.');
      return;
    }

    const useScanned = !useManualText && isLikelyScanned;
    if (!useScanned && selectedRangeText.length < 40) {
      setErrorMsg('يرجى رفع كتاب/ملف أو لصق نص كافٍ من الدرس لتوليد الأسئلة.');
      return;
    }

    const nextCfg = overrideProvider ? { ...aiConfig, provider: overrideProvider } : aiConfig;
    if (overrideProvider) {
      setAiConfig(nextCfg);
    }
    storageService.saveAiConfig(nextCfg);
    setIsGenerating(true);
    setProgressText(
      activeProvider === 'gemini'
        ? 'جاري إرسال المحتوى إلى Gemini لصياغة الأسئلة...'
        : activeProvider === 'ollama'
        ? 'جاري تشغيل النموذج المحلي (Ollama) لتوليد الأسئلة...'
        : 'جاري تحليل الكتاب محلياً واستخراج الأسئلة بدون إنترنت...'
    );

    const res = await generateQuestionsWithAi({
      provider: activeProvider,
      geminiApiKey: nextCfg.geminiApiKey,
      geminiModel: nextCfg.geminiModel,
      ollamaUrl: nextCfg.ollamaUrl,
      ollamaModel: nextCfg.ollamaModel,
      filePath: bookFilePath,
      pdfBase64: bookPdfBase64,
      textContent: selectedRangeText,
      startPage: useManualText ? undefined : startPage,
      endPage: useManualText ? undefined : endPage,
      questionCount,
      categoryName: categoryName.trim() || 'أسئلة من الكتاب',
      subjectName: subjectName.trim() || currentSubjectName,
      difficultyMode,
      customPrompt,
      useScannedPdf: useScanned,
    });

    setIsGenerating(false);
    setProgressText('');

    if (!res.success || !res.questions || res.questions.length === 0) {
      setErrorMsg(res.message || 'لم يتمكن الذكاء الاصطناعي من توليد أسئلة صالحة من هذا المحتوى.');
      return;
    }

    setGeneratedQuestions(res.questions);
    setSuccessMsg(`تم توليد ${res.questions.length} سؤالاً بنجاح! يمكنك مراجعتها وتعديلها أو دمجها بالأسفل.`);
  };

  const handleSetCorrectOption = (qId: string, optIdx: number) => {
    setGeneratedQuestions((prev) =>
      prev.map((q) => (q.id === qId ? { ...q, correctAnswerIndex: optIdx } : q))
    );
  };

  const handleEditQuestion = (qId: string, text: string) => {
    setGeneratedQuestions((prev) =>
      prev.map((q) => (q.id === qId ? { ...q, question: text } : q))
    );
  };

  const handleEditOption = (qId: string, optIdx: number, text: string) => {
    setGeneratedQuestions((prev) =>
      prev.map((q) => {
        if (q.id !== qId) return q;
        const opts = [...q.options] as [string, string, string, string];
        opts[optIdx] = text;
        return { ...q, options: opts };
      })
    );
  };

  const handleEditDifficulty = (qId: string, diff: Difficulty) => {
    setGeneratedQuestions((prev) =>
      prev.map((q) =>
        q.id === qId ? { ...q, difficulty: diff, points: DIFFICULTY_POINTS[diff] } : q
      )
    );
  };

  const handleDeleteQuestion = (qId: string) => {
    setGeneratedQuestions((prev) => prev.filter((q) => q.id !== qId));
  };

  const buildMergedCategories = (qs: Question[]): string[] => {
    const set = new Set(availableCategories);
    qs.forEach((q) => {
      if (q.category.trim()) set.add(q.category.trim());
    });
    return Array.from(set);
  };

  const handleSaveJsonFile = async () => {
    if (generatedQuestions.length === 0) return;
    const safeCat = (categoryName || 'ai_questions').replace(/[^\w\u0600-\u06FF-]+/g, '_');
    const res = await exportGeneratedQuestionsJson(generatedQuestions, `${safeCat}.json`);
    if (res.success && !res.canceled) {
      setSuccessMsg(
        res.filePath
          ? `تم حفظ ملف الأسئلة بنجاح في: ${res.filePath}`
          : 'تم تصدير ملف الأسئلة (JSON) بنجاح ✅'
      );
    }
  };

  const handleConfirmMerge = () => {
    if (generatedQuestions.length === 0) return;
    onMergeQuestions(
      generatedQuestions,
      buildMergedCategories(generatedQuestions),
      subjectName.trim() || currentSubjectName
    );
    onClose();
  };

  const handleConfirmReplace = () => {
    if (generatedQuestions.length === 0) return;
    const uniqueCats = Array.from(
      new Set(generatedQuestions.map((q) => q.category.trim()).filter(Boolean))
    );
    onReplaceQuestions(
      generatedQuestions,
      uniqueCats.length > 0 ? uniqueCats : ['أسئلة من الكتاب'],
      subjectName.trim() || currentSubjectName
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/90 backdrop-blur-md animate-fadeIn select-none text-right"
      dir="rtl"
    >
      <div className="bg-slate-900 border-2 border-cyan-500/40 rounded-3xl w-full max-w-5xl max-h-[92vh] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 bg-gradient-to-l from-cyan-950/80 via-slate-900 to-indigo-950/80 border-b border-cyan-500/30 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-cyan-500 to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-cyan-500/30">
              <Bot className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base sm:text-xl font-black text-white flex items-center gap-2">
                <span>توليد أسئلة من الكتاب بالذكاء الاصطناعي</span>
                <Sparkles className="w-4 h-4 text-amber-400" />
              </h2>
              <p className="text-xs text-cyan-200/80">
                ارفع كتاباً أو حدد صفحات منه ليحوّلها الذكاء الاصطناعي إلى أسئلة ويدمجها في المسابقة أو يحفظها كملف
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
            title="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4 custom-scrollbar flex-1">
          {/* Provider Switcher */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => handleProviderChange('local_builtin')}
              className={`p-3.5 rounded-2xl border-2 text-right transition-all flex items-start gap-3 ${
                aiConfig.provider === 'local_builtin'
                  ? 'bg-amber-950/50 border-amber-400 shadow-lg shadow-amber-500/15'
                  : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="p-2 rounded-xl bg-amber-500/20 text-amber-300 mt-0.5">
                <Sparkles className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-black text-xs sm:text-sm text-white">محلي مدمج (أوفلاين فوري ⚡)</span>
                  {aiConfig.provider === 'local_builtin' && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black">
                      مُفعّل
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-300 mt-1">
                  يعمل فوراً بدون إنترنت وبدون تثبيت برامج خارجية أو مفاتيح عبر تحليل نصوص الكتاب.
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleProviderChange('gemini')}
              className={`p-3.5 rounded-2xl border-2 text-right transition-all flex items-start gap-3 ${
                aiConfig.provider === 'gemini'
                  ? 'bg-indigo-950/70 border-cyan-400 shadow-lg shadow-cyan-500/15'
                  : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="p-2 rounded-xl bg-cyan-500/20 text-cyan-300 mt-0.5">
                <Globe className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-black text-xs sm:text-sm text-white">Gemini API (سحابي)</span>
                  {aiConfig.provider === 'gemini' && (
                    <span className="px-2 py-0.5 rounded-full bg-cyan-500 text-slate-950 text-[10px] font-black">
                      مُفعّل
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-300 mt-1">
                  ذكاء اصطناعي سحابي عالي الدقة + يدعم الكتب النصية والمصوّرة (Scanned PDF).
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleProviderChange('ollama')}
              className={`p-3.5 rounded-2xl border-2 text-right transition-all flex items-start gap-3 ${
                aiConfig.provider === 'ollama'
                  ? 'bg-emerald-950/60 border-emerald-400 shadow-lg shadow-emerald-500/15'
                  : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-300 mt-0.5">
                <WifiOff className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-black text-xs sm:text-sm text-white">Ollama (نموذج محلي)</span>
                  {aiConfig.provider === 'ollama' && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-slate-950 text-[10px] font-black">
                      مُفعّل
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-300 mt-1">
                  أوفلاين عبر برنامج Ollama المحلي إذا كان مثبّتاً ويعمل على جهازك.
                </p>
              </div>
            </button>
          </div>

          {/* Connection Settings Toggle Bar (shown for Gemini & Ollama) */}
          {aiConfig.provider !== 'local_builtin' && (
          <div className="rounded-2xl bg-slate-950/80 border border-slate-800 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowSettingsPanel(!showSettingsPanel)}
              className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-bold text-slate-300 hover:bg-slate-900/80 transition-colors"
            >
              <span className="flex items-center gap-2">
                <Settings className="w-4 h-4 text-cyan-400" />
                <span>
                  {aiConfig.provider === 'gemini'
                    ? `إعدادات Gemini API (${aiConfig.geminiApiKey ? 'المفتاح محفوظ محلياً ✓' : 'يلزم إدخال المفتاح'}) — ${aiConfig.geminiModel}`
                    : `إعدادات Ollama المحلي (${aiConfig.ollamaUrl} — ${aiConfig.ollamaModel})`}
                </span>
              </span>
              <span className="text-cyan-400 text-[11px]">
                {showSettingsPanel ? 'إخفاء الإعدادات ▲' : 'تعديل / فحص الاتصال ▼'}
              </span>
            </button>

            {showSettingsPanel && (
              <div className="p-4 border-t border-slate-800 space-y-3 bg-slate-900/50">
                {aiConfig.provider === 'gemini' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                    <div className="sm:col-span-6 space-y-1">
                      <label className="text-xs font-bold text-slate-300 block">
                        مفتاح Gemini API (يُحفظ محلياً على جهازك فقط):
                      </label>
                      <div className="relative">
                        <input
                          type={showApiKey ? 'text' : 'password'}
                          dir="ltr"
                          value={aiConfig.geminiApiKey}
                          onChange={(e) => updateAndSaveConfig({ geminiApiKey: e.target.value })}
                          placeholder="AIzaSy..."
                          className="w-full px-3 py-2 pl-9 rounded-xl bg-slate-950 border border-slate-700 text-xs text-slate-100 font-mono outline-none focus:border-cyan-400"
                        />
                        <button
                          type="button"
                          onClick={() => setShowApiKey(!showApiKey)}
                          className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-cyan-300"
                        >
                          {showApiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <div className="sm:col-span-4 space-y-1">
                      <label className="text-xs font-bold text-slate-300 block">النموذج:</label>
                      <select
                        value={aiConfig.geminiModel}
                        onChange={(e) => updateAndSaveConfig({ geminiModel: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-slate-100 font-bold outline-none focus:border-cyan-400"
                      >
                        {(geminiModels.length > 0
                          ? Array.from(new Set([aiConfig.geminiModel, ...geminiModels])).map((id) => ({
                              id,
                              label: GEMINI_MODELS.find((m) => m.id === id)?.label || id,
                            }))
                          : GEMINI_MODELS
                        ).map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-2">
                      <button
                        type="button"
                        onClick={handleVerifyGemini}
                        disabled={isTestingConn}
                        className="w-full px-3 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 disabled:opacity-50"
                      >
                        {isTestingConn ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                        <span>فحص وحفظ</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                    <div className="sm:col-span-5 space-y-1">
                      <label className="text-xs font-bold text-slate-300 block">عنوان خادم Ollama المحلي:</label>
                      <input
                        type="text"
                        dir="ltr"
                        value={aiConfig.ollamaUrl}
                        onChange={(e) => updateAndSaveConfig({ ollamaUrl: e.target.value })}
                        placeholder="http://127.0.0.1:11434"
                        className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-slate-100 font-mono outline-none focus:border-emerald-400"
                      />
                    </div>

                    <div className="sm:col-span-4 space-y-1">
                      <label className="text-xs font-bold text-slate-300 block">اسم النموذج المثبّت:</label>
                      {ollamaModels.length > 0 ? (
                        <select
                          value={aiConfig.ollamaModel}
                          onChange={(e) => updateAndSaveConfig({ ollamaModel: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-slate-100 font-mono outline-none focus:border-emerald-400"
                        >
                          {ollamaModels.map((m) => (
                            <option key={m} value={m}>
                              {m}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="text"
                          dir="ltr"
                          value={aiConfig.ollamaModel}
                          onChange={(e) => updateAndSaveConfig({ ollamaModel: e.target.value })}
                          placeholder="qwen2.5:7b"
                          className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-slate-100 font-mono outline-none focus:border-emerald-400"
                        />
                      )}
                    </div>

                    <div className="sm:col-span-3">
                      <button
                        type="button"
                        onClick={handleCheckOllama}
                        disabled={isTestingConn}
                        className="w-full px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 disabled:opacity-50"
                      >
                        {isTestingConn ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Cpu className="w-3.5 h-3.5" />}
                        <span>فحص وجلب النماذج</span>
                      </button>
                    </div>
                  </div>
                )}

                {statusFeedback && (
                  <div
                    className={`p-2.5 rounded-xl text-xs font-bold flex items-center gap-2 ${
                      statusFeedback.ok
                        ? 'bg-emerald-950/60 border border-emerald-500/40 text-emerald-300'
                        : 'bg-rose-950/60 border border-rose-500/40 text-rose-300'
                    }`}
                  >
                    {statusFeedback.ok ? <CheckCircle2 className="w-4 h-4 flex-shrink-0" /> : <AlertCircle className="w-4 h-4 flex-shrink-0" />}
                    <span>{statusFeedback.msg}</span>
                  </div>
                )}

                <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
                  <HelpCircle className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                  <span>
                    {aiConfig.provider === 'gemini'
                      ? 'يمكنك الحصول على مفتاح Gemini API مجاناً من Google AI Studio (aistudio.google.com) وحفظه هنا أو من تبويب الذكاء الاصطناعي في لوحة المعلم.'
                      : 'لتشغيل نموذج ذكاء اصطناعي خارجي أوفلاين: ثبّت Ollama على جهازك ثم نفّذ (ollama pull qwen2.5:7b) مرة واحدة — أو اختر "محلي مدمج" للعمل دون أي تثبيت.'}
                  </span>
                </p>
              </div>
            )}
          </div>
          )}

          {/* Book Upload / Page Range / Manual Text */}
          <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs sm:text-sm font-black text-amber-300 flex items-center gap-2">
                <BookOpen className="w-4 h-4" />
                <span>1. مصدر المحتوى (ملف الكتاب PDF / نص من الدرس):</span>
              </span>
              <button
                type="button"
                onClick={() => setUseManualText(!useManualText)}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 text-[11px] font-bold transition-colors"
              >
                {useManualText ? 'العودة لرفع ملف PDF 📄' : 'أو لصق نص جزء من الكتاب يدوياً ✏️'}
              </button>
            </div>

            {!useManualText ? (
              <>
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={async (e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file) await processBrowserFile(file);
                  }}
                  onClick={handleSelectBook}
                  className={`border-2 border-dashed rounded-2xl p-4 text-center cursor-pointer transition-all flex flex-col sm:flex-row items-center justify-center gap-3 ${
                    isDragging
                      ? 'border-cyan-400 bg-cyan-950/30'
                      : 'border-slate-700 hover:border-cyan-400/70 bg-slate-900/60'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.txt"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) await processBrowserFile(f);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                  />
                  <div className="w-11 h-11 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-300">
                    {isInspectingFile ? <Loader2 className="w-5 h-5 animate-spin" /> : <Upload className="w-5 h-5" />}
                  </div>
                  <div className="text-right">
                    <p className="text-xs sm:text-sm font-black text-slate-100">
                      {bookFileName ? `الكتاب المحدد: ${bookFileName}` : 'اضغط لاختيار كتاب PDF أو ملف نصي (أو اسحبه وأفلته هنا)'}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {totalPages > 0
                        ? `تم فحص الكتاب بنجاح (${totalPages} صفحة) — ${isLikelyScanned ? 'كتاب مصوّر (يُعالج مباشرة بـ Gemini)' : 'كتاب نصي جاهز لتحديد الصفحات'}`
                        : 'يمكنك رفع كتاب كامل ثم اختيار نطاق الصفحات المطلوبة فقط'}
                    </p>
                  </div>
                </div>

                {totalPages > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center p-3 rounded-xl bg-slate-900/80 border border-slate-800 text-xs">
                    <div className="sm:col-span-3 flex items-center gap-2">
                      <span className="text-slate-300 font-bold">من صفحة:</span>
                      <input
                        type="number"
                        min={1}
                        max={totalPages}
                        value={startPage}
                        onChange={(e) => setStartPage(Math.max(1, Math.min(totalPages, Number(e.target.value) || 1)))}
                        className="w-20 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-slate-100 font-mono font-bold text-center outline-none focus:border-cyan-400"
                      />
                    </div>
                    <div className="sm:col-span-3 flex items-center gap-2">
                      <span className="text-slate-300 font-bold">إلى صفحة:</span>
                      <input
                        type="number"
                        min={1}
                        max={totalPages}
                        value={endPage}
                        onChange={(e) => setEndPage(Math.max(1, Math.min(totalPages, Number(e.target.value) || 1)))}
                        className="w-20 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-slate-100 font-mono font-bold text-center outline-none focus:border-cyan-400"
                      />
                    </div>
                    <div className="sm:col-span-6 text-[11px] text-slate-300 flex flex-wrap items-center justify-between gap-2">
                      <span>
                        {isLikelyScanned
                          ? '📷 PDF مصوّر: سيقرأه Gemini مباشرة في النطاق المحدد'
                          : `📝 النص المستخرج في النطاق: ${selectedRangeText.length.toLocaleString()} حرف`}
                      </span>
                      <button
                        type="button"
                        onClick={() => setEndPage(totalPages)}
                        className="text-cyan-400 hover:underline font-bold"
                      >
                        تحديد كامل الكتاب ({totalPages})
                      </button>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <textarea
                rows={5}
                value={manualText}
                onChange={(e) => setManualText(e.target.value)}
                placeholder="الصق هنا نص الدرس أو الفصل الذي تريد توليد أسئلة منه..."
                className="w-full p-3 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-100 leading-relaxed outline-none focus:border-cyan-400"
              />
            )}
          </div>

          {/* Generation Options */}
          <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-3">
            <span className="text-xs sm:text-sm font-black text-amber-300 flex items-center gap-2">
              <FileText className="w-4 h-4" />
              <span>2. خيارات الأسئلة المولّدة:</span>
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
              <div className="space-y-1">
                <label className="font-bold text-slate-300 block">عدد الأسئلة المطلوبة:</label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={questionCount}
                    onChange={(e) => setQuestionCount(Math.max(1, Math.min(100, Number(e.target.value) || 10)))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-slate-100 font-mono font-bold outline-none focus:border-cyan-400"
                  />
                  {[10, 20, 30].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setQuestionCount(n)}
                      className={`px-2 py-2 rounded-lg font-mono font-bold text-[11px] border ${
                        questionCount === n
                          ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                          : 'bg-slate-800 text-slate-300 border-slate-700'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-300 block">القسم / الوحدة:</label>
                <input
                  type="text"
                  list="ai-existing-categories"
                  value={categoryName}
                  onChange={(e) => setCategoryName(e.target.value)}
                  placeholder="مثال: الوحدة الأولى"
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-amber-200 font-bold outline-none focus:border-cyan-400"
                />
                <datalist id="ai-existing-categories">
                  {availableCategories.map((c, idx) => (
                    <option key={idx} value={c} />
                  ))}
                </datalist>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-300 block">اسم المادة:</label>
                <input
                  type="text"
                  value={subjectName}
                  onChange={(e) => setSubjectName(e.target.value)}
                  placeholder="مثال: التقنية الرقمية"
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sky-200 font-bold outline-none focus:border-cyan-400"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-300 block">مستوى الصعوبة:</label>
                <select
                  value={difficultyMode}
                  onChange={(e) => setDifficultyMode(e.target.value as AiDifficultyMode)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-slate-100 font-bold outline-none focus:border-cyan-400"
                >
                  <option value="mixed">متنوع متدرج (سهل ← خبير)</option>
                  <option value="easy">سهل (100 نقطة)</option>
                  <option value="medium">متوسط (200 نقطة)</option>
                  <option value="hard">صعب (300 نقطة)</option>
                  <option value="expert">خبير (500 نقطة)</option>
                </select>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center pt-1">
              <input
                type="text"
                value={customPrompt}
                onChange={(e) => setCustomPrompt(e.target.value)}
                placeholder="توجيه اختياري للذكاء الاصطناعي (مثال: ركّز على التعاريف والأمثلة العملية...)"
                className="flex-1 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-200 outline-none focus:border-cyan-400"
              />
              <button
                type="button"
                onClick={() => handleGenerate()}
                disabled={isGenerating}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 via-indigo-500 to-purple-600 hover:from-cyan-400 hover:to-purple-500 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-cyan-500/25 transition-all disabled:opacity-50 cursor-pointer"
              >
                {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                <span>{isGenerating ? 'جاري التوليد...' : `توليد ${questionCount} سؤالاً الآن ✨`}</span>
              </button>
            </div>
          </div>

          {/* Live Progress */}
          {isGenerating && (
            <div className="p-3.5 rounded-2xl bg-cyan-950/50 border border-cyan-500/40 text-cyan-200 text-xs font-bold flex items-center gap-2.5 animate-pulse">
              <Loader2 className="w-4 h-4 animate-spin text-cyan-400" />
              <span>{progressText || 'جاري تحليل المحتوى وتوليد الأسئلة...'}</span>
            </div>
          )}

          {/* Error / Success Feedback */}
          {errorMsg && (
            <div className="p-3.5 rounded-2xl bg-rose-950/60 border border-rose-500/50 text-rose-200 text-xs font-bold flex flex-col gap-2">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
              {aiConfig.provider === 'ollama' && !isLikelyScanned && (
                <div className="pr-6">
                  <button
                    type="button"
                    onClick={() => handleGenerate('local_builtin')}
                    className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs flex items-center gap-1.5 transition-colors shadow"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>التبديل للمولّد المحلي المدمج وتوليد الأسئلة الآن ⚡</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {successMsg && (
            <div className="p-3.5 rounded-2xl bg-emerald-950/60 border border-emerald-500/50 text-emerald-200 text-xs font-bold flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Generated Questions Preview */}
          {generatedQuestions.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-black text-emerald-400">
                  معاينة الأسئلة المولّدة ({generatedQuestions.length} سؤالاً)
                </span>
                <span className="text-[11px] text-slate-400">
                  انقر على أي خيار لتعيينه إجابة صحيحة، أو عدّل النص مباشرة
                </span>
              </div>

              <div className="space-y-2.5 max-h-[340px] overflow-y-auto custom-scrollbar p-1">
                {generatedQuestions.map((q, qIdx) => (
                  <div
                    key={q.id}
                    className="p-3.5 rounded-2xl bg-slate-950/90 border border-slate-800 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 flex-1">
                        <span className="w-6 h-6 rounded-full bg-cyan-500/20 text-cyan-300 font-mono font-bold text-xs flex items-center justify-center flex-shrink-0">
                          {qIdx + 1}
                        </span>
                        <input
                          type="text"
                          value={q.question}
                          onChange={(e) => handleEditQuestion(q.id, e.target.value)}
                          className="w-full bg-transparent border-b border-dashed border-slate-700 focus:border-cyan-400 text-xs sm:text-sm font-black text-slate-100 outline-none pb-0.5"
                        />
                      </div>

                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        <select
                          value={q.difficulty}
                          onChange={(e) => handleEditDifficulty(q.id, e.target.value as Difficulty)}
                          className="px-2 py-1 rounded-lg bg-slate-800 border border-slate-700 text-amber-300 text-[10px] font-bold outline-none"
                        >
                          {(['easy', 'medium', 'hard', 'expert'] as Difficulty[]).map((d) => (
                            <option key={d} value={d}>
                              {DIFFICULTY_LABELS[d]}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => handleDeleteQuestion(q.id)}
                          className="p-1 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-950/40"
                          title="حذف السؤال"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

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
                                ? 'bg-emerald-950/70 border-emerald-500/80 text-emerald-200'
                                : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:border-slate-700'
                            }`}
                          >
                            <span
                              className={`w-5 h-5 rounded-lg flex items-center justify-center font-bold text-xs flex-shrink-0 ${
                                isCorrect ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-400'
                              }`}
                            >
                              {letters[optIdx]}
                            </span>
                            <input
                              type="text"
                              value={opt}
                              onClick={(e) => e.stopPropagation()}
                              onChange={(e) => handleEditOption(q.id, optIdx, e.target.value)}
                              className="w-full bg-transparent outline-none text-xs font-semibold"
                            />
                            {isCorrect && <Check className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />}
                          </div>
                        );
                      })}
                    </div>

                    {q.explanation && (
                      <p className="text-[11px] text-slate-400 pr-8">
                        💡 {q.explanation}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 sm:p-5 bg-slate-950/95 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 flex-shrink-0">
          <div className="text-xs text-slate-400">
            {generatedQuestions.length > 0 ? (
              <span>
                جاهز للحفظ أو الدمج: <strong className="text-cyan-300">{generatedQuestions.length} سؤالاً</strong> (الحالي بالبنك: {currentQuestionsCount})
              </span>
            ) : (
              <span>اختر كتاباً وحدد عدد الأسئلة ثم اضغط على "توليد"</span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs"
            >
              إغلاق
            </button>

            {generatedQuestions.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={handleSaveJsonFile}
                  className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-sky-300 border border-sky-500/40 font-bold text-xs flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>حفظ كملف JSON 💾</span>
                </button>

                <button
                  type="button"
                  onClick={handleConfirmMerge}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-md"
                >
                  <span>➕ دمج مع بنك الأسئلة ({generatedQuestions.length})</span>
                </button>

                <button
                  type="button"
                  onClick={handleConfirmReplace}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-md"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>🔄 استبدال البنك ({generatedQuestions.length})</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
