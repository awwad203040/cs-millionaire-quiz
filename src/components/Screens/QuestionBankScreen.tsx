import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { 
  Database, Plus, Download, Upload, RotateCcw, Search, 
  Trash2, Edit3, ArrowRight, X, Check, AlertCircle, FileText,
  ArrowLeftRight, Sparkles, RefreshCw, Eraser, ExternalLink, CheckCircle2, Bot 
} from 'lucide-react';
import { Question, Difficulty } from '../../types';
import { CATEGORIES } from '../../data/defaultQuestions';
import { storageService } from '../../services/storage';

interface QuestionBankScreenProps {
  questions: Question[];
  onUpdateQuestions: (updated: Question[]) => void;
  onBack: () => void;
  categories?: string[];
  onUpdateCategories?: (cats: string[]) => void;
  onOpenPdfUpload?: () => void;
  onOpenAiQuiz?: () => void;
  onOpenBulkDelete?: () => void;
  subjectName?: string;
  onUpdateSubjectName?: (name: string) => void;
}

export const QuestionBankScreen: React.FC<QuestionBankScreenProps> = ({
  questions,
  onUpdateQuestions,
  onBack,
  categories = CATEGORIES as unknown as string[],
  onUpdateCategories,
  onOpenPdfUpload,
  onOpenAiQuiz,
  onOpenBulkDelete,
  subjectName = 'الحاسب الآلي',
  onUpdateSubjectName,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>('all');
  
  // Add / Edit Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Form fields
  const [formCategory, setFormCategory] = useState<string>(categories[0] || CATEGORIES[0]);
  const [formDifficulty, setFormDifficulty] = useState<Difficulty>('medium');
  const [formQuestion, setFormQuestion] = useState('');
  const [formOptions, setFormOptions] = useState<[string, string, string, string]>(['', '', '', '']);
  const [formCorrectIndex, setFormCorrectIndex] = useState(0);
  const [formExplanation, setFormExplanation] = useState('');
  const [formPoints, setFormPoints] = useState(200);

  // PDF download & feedback states
  const [isPdfDownloading, setIsPdfDownloading] = useState(false);
  const [pdfSuccessPath, setPdfSuccessPath] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const filteredQuestions = questions.filter(q => {
    const matchesSearch = q.question.toLowerCase().includes(searchTerm.toLowerCase()) ||
      q.explanation?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = selectedCategory === 'all' || q.category === selectedCategory;
    const matchesDifficulty = selectedDifficulty === 'all' || q.difficulty === selectedDifficulty;
    return matchesSearch && matchesCategory && matchesDifficulty;
  });

  const handleOpenAddModal = () => {
    setEditingQuestion(null);
    setFormCategory(categories[0] || '');
    setFormDifficulty('medium');
    setFormQuestion('');
    setFormOptions(['', '', '', '']);
    setFormCorrectIndex(0);
    setFormExplanation('');
    setFormPoints(200);
    setFormError(null);
    setIsModalOpen(true);
  };

  // Quick switch correct answer from question card list directly
  const handleQuickSwitchCorrect = (questionId: string, newCorrectIndex: number) => {
    const updated = questions.map(q => {
      if (q.id === questionId) {
        return { ...q, correctAnswerIndex: newCorrectIndex };
      }
      return q;
    });
    storageService.saveQuestions(updated);
    onUpdateQuestions(updated);
  };

  // Swap options in the edit modal
  const handleSwapOptions = (idx1: number, idx2: number) => {
    const copy = [...formOptions] as [string, string, string, string];
    const temp = copy[idx1];
    copy[idx1] = copy[idx2];
    copy[idx2] = temp;
    setFormOptions(copy);

    // If one of the swapped options was the correct answer, update the index to follow it
    if (formCorrectIndex === idx1) {
      setFormCorrectIndex(idx2);
    } else if (formCorrectIndex === idx2) {
      setFormCorrectIndex(idx1);
    }
  };

  // Clear specific option text so the user can easily type a replacement
  const handleClearOption = (idx: number) => {
    const copy = [...formOptions] as [string, string, string, string];
    copy[idx] = '';
    setFormOptions(copy);
  };

  // Clear question text
  const handleClearQuestion = () => {
    setFormQuestion('');
  };

  // Lock body scroll when modal is open to ensure modal remains perfectly fixed and centered
  useEffect(() => {
    if (isModalOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isModalOpen]);

  const handleOpenEditModal = (q: Question) => {
    setEditingQuestion(q);
    setFormCategory(q.category);
    setFormDifficulty(q.difficulty);
    setFormQuestion(q.question);
    setFormOptions([...q.options] as [string, string, string, string]);
    setFormCorrectIndex(q.correctAnswerIndex);
    setFormExplanation(q.explanation || '');
    setFormPoints(q.points);
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleSaveQuestion = (e: React.FormEvent) => {
    e.preventDefault();

    const newQuestionObj: Question = {
      id: editingQuestion ? editingQuestion.id : `custom-${Date.now()}`,
      category: formCategory,
      difficulty: formDifficulty,
      question: formQuestion.trim(),
      options: [
        formOptions[0].trim(),
        formOptions[1].trim(),
        formOptions[2].trim(),
        formOptions[3].trim(),
      ],
      correctAnswerIndex: formCorrectIndex,
      explanation: formExplanation.trim(),
      points: Number(formPoints) || 100,
    };

    const validationError = storageService.validateQuestion(newQuestionObj);
    if (validationError) {
      setFormError(validationError);
      return;
    }

    let updated: Question[];
    if (editingQuestion) {
      updated = questions.map(q => q.id === editingQuestion.id ? newQuestionObj : q);
    } else {
      updated = [newQuestionObj, ...questions];
    }

    if (onUpdateCategories && newQuestionObj.category && !categories.includes(newQuestionObj.category)) {
      onUpdateCategories([...categories, newQuestionObj.category]);
    }
    storageService.saveQuestions(updated);
    onUpdateQuestions(updated);
    setIsModalOpen(false);
  };

  const handleDeleteQuestion = (id: string) => {
    if (window.confirm('هل أنت متأكد من حذف هذا السؤال من بنك الأسئلة؟')) {
      const updated = questions.filter(q => q.id !== id);
      storageService.saveQuestions(updated);
      onUpdateQuestions(updated);
    }
  };

  const handleResetToDefault = () => {
    if (window.confirm('هل أنت متأكد من استعادة بنك الأسئلة الافتراضي؟ سيتم الحفاظ على بنك أسئلة الحاسب الآلي المعتمد (190 سؤالاً).')) {
      const defs = storageService.resetQuestionsToDefault();
      if (onUpdateSubjectName) {
        onUpdateSubjectName('الحاسب الآلي');
      }
      if ((window as any).electronAPI?.setActiveBankPdf) {
        (window as any).electronAPI.setActiveBankPdf({ resetToDefault: true });
      }
      onUpdateQuestions(defs);
    }
  };

  const handleExportJSON = () => {
    storageService.exportQuestionsJSON(questions);
  };

  const handleDownloadPDF = async () => {
    setIsPdfDownloading(true);
    setPdfSuccessPath(null);
    try {
      if ((window as any).electronAPI?.downloadPdf) {
        const res = await (window as any).electronAPI.downloadPdf({
          questions,
          subjectName: subjectName || 'المسابقة',
        });
        if (res.success && res.filePath) {
          setPdfSuccessPath(res.filePath);
        } else if (!res.canceled) {
          alert('تعذر حفظ ملف PDF: ' + (res.message || 'خطأ غير معروف'));
        }
      } else {
        // Fallback for browser mode: fetch as Blob to avoid broken direct relative link
        const res = await fetch('./questions_bank.pdf');
        if (!res.ok) throw new Error('فشل قراءة ملف PDF');
        const blob = await res.blob();
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = blobUrl;
        const subSanitized = (subjectName || 'المسابقة').replace(/\s+/g, '_');
        a.download = `بنك_اسئلة_${subSanitized}_(${questions.length}_سؤالا).pdf`;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
          URL.revokeObjectURL(blobUrl);
          a.remove();
        }, 1000);
        setPdfSuccessPath('تم تحميل وحفظ الملف بنجاح في مجلد التنزيلات');
      }
    } catch (err: any) {
      console.error(err);
      alert('حدث خطأ أثناء تحميل الملف: ' + (err.message || ''));
    } finally {
      setIsPdfDownloading(false);
    }
  };

  const handleOpenPdfDirectly = async () => {
    try {
      if ((window as any).electronAPI?.openPdf) {
        const res = await (window as any).electronAPI.openPdf(undefined, {
          questions,
          subjectName: subjectName || 'المسابقة',
        });
        if (!res.success) {
          alert(res.message || 'تعذر فتح الملف.');
        }
      } else {
        window.open('./questions_bank.pdf', '_blank');
      }
    } catch (err: any) {
      alert('تعذر فتح الملف: ' + (err.message || ''));
    }
  };

  const handleImportFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        const res = storageService.importQuestionsJSON(content);
        if (res.success && res.newQuestions) {
          alert(res.message);
          onUpdateQuestions(res.newQuestions);
        } else {
          alert(res.message);
        }
      }
    };
    reader.readAsText(file);
    e.target.value = ''; // Reset input
  };

  return (
    <div className="min-h-[calc(100vh-65px)] max-w-6xl mx-auto p-4 md:p-6 select-none text-right">
      
      {/* Hidden file input */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleImportFileChange}
        accept=".json"
        className="hidden"
      />

      {/* Screen Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-amber-500/20 pb-4 mb-6">
        <div>
          <div className="flex items-center gap-2">
            <Database className="w-6 h-6 text-amber-400" />
            <h2 className="text-2xl md:text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-200 to-amber-400">
              بنك أسئلة {subjectName || 'المسابقة'}
            </h2>
            <span className="text-xs bg-amber-500/20 text-amber-300 px-2.5 py-0.5 rounded-full font-bold border border-amber-500/40">
              {questions.length} سؤالاً
            </span>
          </div>
          <p className="text-xs md:text-sm text-slate-400 mt-1">
            إدارة كاملة للأسئلة: إضافة وتعديل وحذف، واستيراد وتصدير ملفات JSON
          </p>
        </div>

        {/* Action buttons */}
        <div className="flex flex-wrap items-center gap-2">
          
          <button
            onClick={handleOpenAddModal}
            className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs flex items-center gap-1.5 transition-colors shadow-md shadow-amber-500/20"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة سؤال جديد</span>
          </button>

          {onOpenPdfUpload && (
            <button
              onClick={onOpenPdfUpload}
              className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-purple-600 via-indigo-600 to-purple-600 hover:from-purple-500 hover:to-indigo-500 text-white font-black text-xs flex items-center gap-1.5 shadow-md shadow-purple-600/30 transition-all hover:scale-105 active:scale-95 cursor-pointer"
              title="رفع ملف PDF واستخراج الأسئلة منه واستبدالها بنقرة زر"
            >
              <Upload className="w-4 h-4 text-purple-200" />
              <span>رفع ملف أسئلة PDF واستبدالها 📥</span>
            </button>
          )}

          {onOpenAiQuiz && (
            <button
              onClick={onOpenAiQuiz}
              className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 text-white font-black text-xs flex items-center gap-1.5 shadow-md shadow-cyan-600/30 transition-all hover:scale-105 active:scale-95 cursor-pointer"
              title="توليد أسئلة من كتاب PDF بالذكاء الاصطناعي ودمجها"
            >
              <Bot className="w-4 h-4 text-cyan-200" />
              <span>توليد أسئلة من كتاب بالذكاء ✨</span>
            </button>
          )}

          <button
            onClick={handleDownloadPDF}
            disabled={isPdfDownloading}
            className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-500 hover:to-rose-600 text-white font-bold text-xs flex items-center gap-1.5 transition-all shadow-md shadow-rose-600/30 hover:scale-105 active:scale-95 disabled:opacity-50"
            title={`تحميل وطباعة بنك أسئلة ${subjectName || 'المسابقة'} (${questions.length} سؤالاً) بصيغة PDF كاملة ومقسمة مع الإجابات النموذجية`}
          >
            <FileText className="w-4 h-4 text-white" />
            <span>{isPdfDownloading ? 'جاري الحفظ...' : `تحميل بنك الأسئلة PDF (${questions.length} سؤالاً)`}</span>
          </button>

          <button
            onClick={handleOpenPdfDirectly}
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 hover:text-amber-200 font-bold text-xs flex items-center gap-1.5 border border-amber-500/30 transition-colors shadow-sm"
            title="فتح وقراءة ملف PDF مباشرة ببرنامج قراءة الكتب والملفات"
          >
            <ExternalLink className="w-4 h-4 text-amber-400" />
            <span>فتح ملف PDF مباشرة 📖</span>
          </button>

          <button
            onClick={handleExportJSON}
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center gap-1.5 border border-slate-700 transition-colors"
            title="تصدير بنك الأسئلة الحالي إلى ملف JSON"
          >
            <Download className="w-4 h-4 text-sky-400" />
            <span>تصدير JSON</span>
          </button>

          <button
            onClick={() => fileInputRef.current?.click()}
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center gap-1.5 border border-slate-700 transition-colors"
            title="استيراد أسئلة جديدة من ملف JSON"
          >
            <Upload className="w-4 h-4 text-emerald-400" />
            <span>استيراد JSON</span>
          </button>

          {onOpenBulkDelete && (
            <button
              onClick={onOpenBulkDelete}
              className="px-3 py-2 rounded-xl bg-rose-950/60 hover:bg-rose-900/70 text-rose-200 hover:text-white text-xs font-bold flex items-center gap-1.5 border border-rose-500/40 transition-colors shadow-sm"
              title="حذف جميع الأسئلة أو الأقسام (أو أقسام محددة) وحفظ التغيير لإضافة أسئلة جديدة"
            >
              <Trash2 className="w-4 h-4 text-rose-400" />
              <span>حذف الأسئلة / الأقسام 🗑️</span>
            </button>
          )}

          <button
            onClick={handleResetToDefault}
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-slate-200 text-xs font-semibold flex items-center gap-1.5 border border-slate-700 transition-colors"
            title="استعادة بنك الأسئلة المعتمد الافتراضي"
          >
            <RotateCcw className="w-4 h-4" />
            <span>استعادة الافتراضي</span>
          </button>

          <button
            onClick={onBack}
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold flex items-center gap-1.5 transition-colors border border-slate-700"
          >
            <ArrowRight className="w-4 h-4" />
            <span>العودة</span>
          </button>

        </div>
      </div>

      {/* PDF Success Download Banner */}
      {pdfSuccessPath && (
        <div className="p-3.5 mb-6 rounded-2xl bg-emerald-950/90 border border-emerald-500/60 text-emerald-200 text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xl animate-fadeIn">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />
            <div>
              <p className="font-black text-emerald-300 text-sm">✓ تم حفظ ملف PDF بالكامل بنجاح وفق ترتيب الأقسام الـ 14 مع الإجابات النموذجية!</p>
              <p className="text-[11px] text-emerald-200/80 mt-0.5 select-all font-mono dir-ltr text-right">{pdfSuccessPath}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              onClick={() => {
                if ((window as any).electronAPI?.openPdf) {
                  (window as any).electronAPI.openPdf(pdfSuccessPath);
                } else {
                  window.open('./questions_bank.pdf', '_blank');
                }
              }}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs transition-colors shadow-md flex items-center gap-1"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>فتح ملف PDF الآن</span>
            </button>
            <button
              onClick={() => setPdfSuccessPath(null)}
              className="px-2.5 py-1.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 text-xs"
            >
              إغلاق ✕
            </button>
          </div>
        </div>
      )}

      {/* Filters & Search Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6 bg-slate-900/80 p-3.5 rounded-2xl border border-slate-700 shadow-md">
        
        {/* Search */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="بحث في نص السؤال أو الشرح..."
            className="w-full pr-9 pl-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-amber-400"
          />
        </div>

        {/* Category Filter */}
        <div>
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-amber-400"
          >
            <option value="all">كافة الأقسام والوحدات ({categories.length} قسماً - {questions.length} سؤالاً)</option>
            {categories.map(c => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        {/* Difficulty Filter */}
        <div>
          <select
            value={selectedDifficulty}
            onChange={(e) => setSelectedDifficulty(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-amber-400"
          >
            <option value="all">كافة مستويات الصعوبة</option>
            <option value="easy">سهل (100 نقطة)</option>
            <option value="medium">متوسط (200 نقطة)</option>
            <option value="hard">صعب (300 نقطة)</option>
            <option value="expert">خبير (500 نقطة)</option>
          </select>
        </div>

      </div>

      {/* Questions Cards List */}
      <div className="space-y-3">
        {/* Quick Instructions Banner */}
        <div className="p-3 rounded-2xl bg-gradient-to-r from-amber-500/15 via-emerald-500/10 to-transparent border border-amber-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="p-1 px-2 rounded-lg bg-amber-400 text-slate-950 font-black flex-shrink-0">
              صلاحية التعديل السريع:
            </span>
            <span className="text-amber-200 font-bold">
              يمكنك تبديل الإجابة الصحيحة لأي سؤال فوراً بنقرة واحدة على أي خيار أدناه (أ / ب / ج / د)، أو النقر على "تعديل السؤال" لتعديل نص السؤال والخيارات كاملاً.
            </span>
          </div>
          <span className="text-emerald-400 font-black flex-shrink-0 bg-emerald-950/80 px-2 py-0.5 rounded-lg border border-emerald-500/40">
            ✓ التبديل والحفظ فوري
          </span>
        </div>

        {filteredQuestions.length === 0 ? (
          <div className="text-center py-16 bg-slate-900/40 rounded-3xl border border-dashed border-slate-800">
            <Database className="w-12 h-12 text-slate-600 mx-auto mb-2" />
            <p className="text-slate-400 font-bold text-sm">لا توجد أسئلة تطابق معايير البحث الحالية.</p>
          </div>
        ) : (
          filteredQuestions.map((q, idx) => {
            const letters = ['أ', 'ب', 'ج', 'د'];
            return (
              <div
                key={q.id}
                className="p-4 md:p-5 rounded-2xl bg-slate-900/90 border border-slate-800 hover:border-amber-500/50 transition-all shadow-md flex flex-col md:flex-row items-start md:items-center justify-between gap-4"
              >
                
                {/* Content */}
                <div className="flex-1 space-y-2.5 w-full">
                  
                  {/* Badges */}
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-mono font-bold text-slate-400 bg-slate-950 px-2 py-0.5 rounded-md border border-slate-800">
                      #{idx + 1}
                    </span>
                    <span className="text-[11px] font-bold text-amber-300 bg-amber-500/10 px-2.5 py-0.5 rounded-md border border-amber-500/30">
                      {q.category}
                    </span>
                    <span className="text-[11px] font-bold text-sky-300 bg-sky-500/10 px-2.5 py-0.5 rounded-md border border-sky-500/30">
                      {q.difficulty === 'easy' ? 'سهل' : q.difficulty === 'medium' ? 'متوسط' : q.difficulty === 'hard' ? 'صعب' : 'خبير'}
                    </span>
                    <span className="text-[11px] font-bold text-slate-300 bg-slate-800 px-2 py-0.5 rounded-md">
                      {q.points} نقطة
                    </span>
                    <span className="text-[11px] font-black text-emerald-400 bg-emerald-950/70 border border-emerald-500/40 px-2.5 py-0.5 rounded-md mr-auto flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" />
                      <span>الإجابة الصحيحة: ({letters[q.correctAnswerIndex]})</span>
                    </span>
                  </div>

                  {/* Question Text */}
                  <h4 
                    dir="rtl"
                    style={{ unicodeBidi: 'isolate' }}
                    className="text-base md:text-lg font-black text-slate-100 leading-snug"
                  >
                    {q.question}
                  </h4>

                  {/* Interactive Options Pills (Click to switch correct answer!) */}
                  <div>
                    <div className="text-[11px] text-amber-300/80 font-bold mb-1.5 flex items-center gap-1">
                      <ArrowLeftRight className="w-3.5 h-3.5 text-amber-400" />
                      <span>انقر على أي خيار أدناه لتبديل الإجابة الصحيحة إليه مباشرة:</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                      {q.options.map((opt, oIdx) => {
                        const isCorrect = oIdx === q.correctAnswerIndex;
                        return (
                          <button
                            key={oIdx}
                            type="button"
                            onClick={() => handleQuickSwitchCorrect(q.id, oIdx)}
                            title={`انقر لجعل الخيار (${letters[oIdx]}) هو الإجابة الصحيحة للسؤال`}
                            className={`p-2 rounded-xl border flex items-center justify-between gap-2 text-right transition-all group ${
                              isCorrect
                                ? 'bg-emerald-950/80 text-emerald-100 border-emerald-400 shadow-lg shadow-emerald-500/20 ring-2 ring-emerald-400/50'
                                : 'bg-slate-950/80 hover:bg-slate-800 text-slate-300 border-slate-800 hover:border-amber-400/60 cursor-pointer'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className={`w-6 h-6 rounded-lg flex items-center justify-center text-xs font-black flex-shrink-0 ${
                                isCorrect ? 'bg-emerald-500 text-slate-950 shadow-sm' : 'bg-slate-800 text-amber-400 group-hover:bg-amber-400 group-hover:text-slate-950 transition-colors'
                              }`}>
                                {letters[oIdx]}
                              </span>
                              <span className="truncate text-xs font-bold">{opt}</span>
                            </div>
                            {isCorrect ? (
                              <span className="text-[10px] font-black text-emerald-400 flex items-center gap-0.5 flex-shrink-0 bg-emerald-900/60 px-1.5 py-0.5 rounded border border-emerald-500/50">
                                <Check className="w-3 h-3" />
                                <span>صحيحة</span>
                              </span>
                            ) : (
                              <span className="text-[10px] text-slate-500 group-hover:text-amber-300 font-bold flex-shrink-0 transition-colors">
                                تعيين كصحيحة
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Explanation */}
                  {q.explanation && (
                    <p className="text-xs text-slate-400 leading-relaxed pt-1 bg-slate-950/60 p-2 rounded-xl border border-slate-800">
                      💡 <b className="text-slate-300">الشرح والتوضيح:</b> {q.explanation}
                    </p>
                  )}

                </div>

                {/* Edit / Delete Actions */}
                <div className="flex md:flex-col items-center gap-2 self-stretch md:self-center justify-end flex-shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-slate-800">
                  <button
                    onClick={() => handleOpenEditModal(q)}
                    className="flex-1 md:flex-initial px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/40 text-xs font-bold flex items-center justify-center gap-1.5 transition-all shadow-sm hover:scale-105"
                    title="تعديل نص السؤال والخيارات والشرح كاملاً"
                  >
                    <Edit3 className="w-4 h-4 text-amber-400" />
                    <span>تعديل السؤال</span>
                  </button>
                  <button
                    onClick={() => handleDeleteQuestion(q.id)}
                    className="p-2 rounded-xl bg-slate-800 hover:bg-rose-950/50 text-slate-400 hover:text-rose-400 border border-slate-700 hover:border-rose-500/50 transition-colors"
                    title="حذف السؤال"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

              </div>
            );
          })
        )}
      </div>

      {/* Add / Edit Modal - Mounted directly via createPortal to document.body */}
      {isModalOpen && createPortal(
        <div 
          className="fixed inset-0 z-[99999] flex items-center justify-center p-3 sm:p-4 bg-slate-950/85 backdrop-blur-md overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsModalOpen(false);
          }}
        >
          <div className="relative w-full max-w-2xl bg-gradient-to-b from-slate-900 via-game-navy to-slate-950 rounded-3xl border-2 border-amber-500/70 shadow-2xl p-5 md:p-7 text-right select-none my-auto max-h-[92vh] overflow-y-auto custom-scrollbar shadow-amber-500/20">
            
            <button
              onClick={() => setIsModalOpen(false)}
              className="absolute top-4 left-4 p-2 rounded-xl bg-slate-800 text-slate-400 hover:text-white transition-colors"
              title="إغلاق النافذة"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 mb-4 border-b border-slate-800 pb-3">
              <div className="p-2 rounded-xl bg-amber-500/20 border border-amber-500/40">
                <Edit3 className="w-5 h-5 text-amber-400" />
              </div>
              <div>
                <h3 className="text-lg md:text-xl font-black text-amber-300">
                  {editingQuestion ? 'تعديل السؤال والخيارات والإجابة' : 'إضافة سؤال جديد لبنك الأسئلة'}
                </h3>
                <p className="text-[11px] text-slate-400">
                  يمكنك تعديل نص السؤال، أو حذف أي إجابة واستبدالها بإجابة ثانية، وتحديد الإجابة الصحيحة
                </p>
              </div>
            </div>

            {formError && (
              <div className="p-3 mb-4 rounded-xl bg-rose-950/60 border border-rose-500/50 text-rose-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleSaveQuestion} className="space-y-4 text-xs">
              
              {/* Category & Difficulty */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-slate-300 block mb-1">القسم / المجال الدراسي:</label>
                  <input
                    type="text"
                    list="qb-categories-datalist"
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    placeholder="اختر قسماً أو اكتب اسم قسم جديد..."
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-slate-100 focus:outline-none focus:border-amber-400"
                    required
                  />
                  <datalist id="qb-categories-datalist">
                    {categories.map(c => <option key={c} value={c} />)}
                  </datalist>
                </div>

                <div>
                  <label className="font-bold text-slate-300 block mb-1">مستوى الصعوبة:</label>
                  <select
                    value={formDifficulty}
                    onChange={(e) => {
                      const val = e.target.value as Difficulty;
                      setFormDifficulty(val);
                      setFormPoints(val === 'easy' ? 100 : val === 'medium' ? 200 : val === 'hard' ? 300 : 500);
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-slate-100"
                  >
                    <option value="easy">سهل (Easy)</option>
                    <option value="medium">متوسط (Medium)</option>
                    <option value="hard">صعب (Hard)</option>
                    <option value="expert">خبير (Expert)</option>
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-300 block mb-1">النقاط:</label>
                  <input
                    type="number"
                    value={formPoints}
                    onChange={(e) => setFormPoints(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-slate-100"
                  />
                </div>
              </div>

              {/* Question Text */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold text-slate-300 block">نص السؤال:</label>
                  <button
                    type="button"
                    onClick={handleClearQuestion}
                    className="text-[11px] text-rose-400 hover:text-rose-300 font-bold flex items-center gap-1 transition-colors"
                    title="مسح نص السؤال لكتابة سؤال بديل"
                  >
                    <Eraser className="w-3.5 h-3.5" />
                    <span>مسح نص السؤال</span>
                  </button>
                </div>
                <textarea
                  value={formQuestion}
                  onChange={(e) => setFormQuestion(e.target.value)}
                  required
                  rows={3}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-slate-100 focus:outline-none focus:border-amber-400 text-sm leading-relaxed"
                  placeholder="اكتب نص السؤال هنا بدقة..."
                />
              </div>

              {/* Correct Answer Selection & Quick Swap Bar */}
              <div className="bg-slate-950/80 p-3.5 rounded-2xl border border-amber-500/40 space-y-3">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                  <label className="font-black text-amber-300 text-sm flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-400" />
                    <span>تحديد وتبديل الإجابة الصحيحة بنقرة واحدة:</span>
                  </label>
                  <span className="text-xs text-emerald-400 font-black bg-emerald-950/80 px-2.5 py-0.5 rounded-lg border border-emerald-500/40">
                    الإجابة الصحيحة الحالية: ({['أ', 'ب', 'ج', 'د'][formCorrectIndex]})
                  </span>
                </div>

                {/* 4 Big Selector Buttons */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {['أ', 'ب', 'ج', 'د'].map((letter, idx) => {
                    const isSelected = formCorrectIndex === idx;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setFormCorrectIndex(idx)}
                        className={`py-2 px-3 rounded-xl border-2 font-black text-xs flex items-center justify-center gap-1.5 transition-all ${
                          isSelected
                            ? 'bg-emerald-500 text-slate-950 border-emerald-300 shadow-lg shadow-emerald-500/30 scale-105'
                            : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-amber-400 hover:bg-slate-800'
                        }`}
                      >
                        {isSelected && <Check className="w-4 h-4 stroke-[3]" />}
                        <span>الخيار ({letter}) هو الصحيح</span>
                      </button>
                    );
                  })}
                </div>

                {/* Quick Swapping Buttons */}
                <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
                  <span className="font-bold text-slate-400 flex items-center gap-1">
                    <ArrowLeftRight className="w-3.5 h-3.5 text-sky-400" />
                    <span>تبديل أماكن الخيارات:</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => handleSwapOptions(0, 1)}
                    className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-sky-300 border border-slate-700 text-[11px] font-bold transition-colors"
                  >
                    تبديل (أ) ⇄ (ب)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwapOptions(1, 2)}
                    className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-sky-300 border border-slate-700 text-[11px] font-bold transition-colors"
                  >
                    تبديل (ب) ⇄ (ج)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwapOptions(2, 3)}
                    className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-sky-300 border border-slate-700 text-[11px] font-bold transition-colors"
                  >
                    تبديل (ج) ⇄ (د)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwapOptions(0, 2)}
                    className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-sky-300 border border-slate-700 text-[11px] font-bold transition-colors"
                  >
                    تبديل (أ) ⇄ (ج)
                  </button>
                </div>
              </div>

              {/* 4 Options Inputs with Clear & Replace Buttons */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-slate-300 block">
                    نصوص الخيارات الأربعة (يمكنك حذف أي إجابة واستبدالها بإجابة ثانية):
                  </label>
                  <span className="text-[11px] text-amber-300">
                    💡 استخدم زر "مسح الإجابة" لحذف الخيار فوراً وكتابة بديل
                  </span>
                </div>
                {['أ', 'ب', 'ج', 'د'].map((letter, idx) => {
                  const isSelected = formCorrectIndex === idx;
                  return (
                    <div
                      key={idx}
                      className={`flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-2 rounded-xl border transition-all ${
                        isSelected ? 'bg-emerald-950/40 border-emerald-500/60 shadow-sm' : 'bg-slate-900/60 border-slate-800'
                      }`}
                    >
                      {/* Option Letter button to select as correct */}
                      <button
                        type="button"
                        onClick={() => setFormCorrectIndex(idx)}
                        className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-sm transition-all flex-shrink-0 shadow-sm ${
                          isSelected ? 'bg-emerald-500 text-slate-950 ring-2 ring-emerald-300 scale-105' : 'bg-slate-800 text-amber-400 hover:bg-amber-400 hover:text-slate-950'
                        }`}
                        title="انقر لجعل هذا الخيار هو الإجابة الصحيحة"
                      >
                        {letter}
                      </button>

                      {/* Text Input */}
                      <input
                        type="text"
                        value={formOptions[idx]}
                        onChange={(e) => {
                          const copy = [...formOptions] as [string, string, string, string];
                          copy[idx] = e.target.value;
                          setFormOptions(copy);
                        }}
                        required
                        placeholder={`اكتب نص الإجابة البديلة للخيار (${letter})...`}
                        className={`flex-1 px-3 py-2 rounded-xl bg-slate-950 border text-slate-100 text-xs focus:outline-none ${
                          isSelected ? 'border-emerald-500 focus:border-emerald-400 font-bold' : 'border-slate-700 focus:border-amber-400'
                        }`}
                      />

                      {/* Clear / Delete Button for this option */}
                      <button
                        type="button"
                        onClick={() => handleClearOption(idx)}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/25 text-rose-400 hover:text-rose-300 border border-rose-500/30 text-[11px] font-bold flex items-center justify-center gap-1 flex-shrink-0 transition-colors"
                        title="حذف نص هذه الإجابة لكتابة إجابة بديلة ثانية"
                      >
                        <Eraser className="w-3.5 h-3.5" />
                        <span>مسح الإجابة</span>
                      </button>

                      {/* Status / Make Correct Toggle */}
                      {isSelected ? (
                        <span className="text-[11px] font-black text-emerald-400 flex items-center justify-center gap-1 flex-shrink-0 px-2.5 py-1 bg-emerald-950/80 rounded-lg border border-emerald-500/40">
                          <Check className="w-3.5 h-3.5" />
                          <span>صحيحة ✓</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setFormCorrectIndex(idx)}
                          className="text-[11px] text-slate-400 hover:text-emerald-300 font-bold px-2.5 py-1 rounded bg-slate-800/80 hover:bg-emerald-950/40 border border-slate-700 hover:border-emerald-500/40 flex-shrink-0 transition-colors text-center"
                        >
                          اجعلها صحيحة
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Explanation */}
              <div>
                <label className="font-bold text-slate-300 block mb-1">الشرح العلمي للإجابة (يظهر للطلاب بعد الإجابة):</label>
                <textarea
                  value={formExplanation}
                  onChange={(e) => setFormExplanation(e.target.value)}
                  rows={2}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-slate-100 text-xs focus:outline-none focus:border-amber-400"
                  placeholder="شرح موجز يعزز استيعاب المفهوم..."
                />
              </div>

              {/* Submit / Cancel Buttons */}
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold transition-colors"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 font-black shadow-lg shadow-amber-500/20 transition-all hover:scale-105 active:scale-95 flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4 stroke-[3]" />
                  <span>حفظ التعديلات في بنك الأسئلة</span>
                </button>
              </div>

            </form>

          </div>
        </div>,
        document.body
      )}

    </div>
  );
};
