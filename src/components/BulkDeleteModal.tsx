import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Check,
  CheckCircle2,
  Database,
  FileText,
  Layers,
  Save,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { Question } from '../types';
import { isCategoryMatching } from '../App';

type DeleteScope =
  | 'all_questions'
  | 'all_categories'
  | 'selected_categories'
  | 'both';

interface BulkDeleteModalProps {
  isOpen: boolean;
  onClose: () => void;
  questions: Question[];
  categories: string[];
  onApplyDelete: (nextQuestions: Question[], nextCategories: string[]) => void;
  onOpenPdfUpload?: () => void;
  onOpenAiQuiz?: () => void;
}

export const BulkDeleteModal: React.FC<BulkDeleteModalProps> = ({
  isOpen,
  onClose,
  questions,
  categories,
  onApplyDelete,
  onOpenPdfUpload,
  onOpenAiQuiz,
}) => {
  const [scope, setScope] = useState<DeleteScope>('all_questions');
  const [selectedCats, setSelectedCats] = useState<string[]>([]);
  const [deleteLinkedQuestions, setDeleteLinkedQuestions] = useState(true);
  const [savedSummary, setSavedSummary] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setSavedSummary(null);
    setSelectedCats([]);
    setDeleteLinkedQuestions(true);
    setScope(questions.length > 0 ? 'all_questions' : 'all_categories');
  }, [isOpen, questions.length]);

  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const cat of categories) {
      map.set(
        cat,
        questions.filter((q) => isCategoryMatching(q.category, cat)).length
      );
    }
    return map;
  }, [categories, questions]);

  const previewOutcome = useMemo(() => {
    if (scope === 'all_questions') {
      return {
        nextQuestions: [] as Question[],
        nextCategories: [...categories],
        removedQuestions: questions.length,
        removedCategories: 0,
      };
    }

    if (scope === 'all_categories') {
      const nextQs = deleteLinkedQuestions ? [] : [...questions];
      return {
        nextQuestions: nextQs,
        nextCategories: [] as string[],
        removedQuestions: deleteLinkedQuestions ? questions.length : 0,
        removedCategories: categories.length,
      };
    }

    if (scope === 'selected_categories') {
      const targetSet = new Set(selectedCats);
      const nextCats = categories.filter((c) => !targetSet.has(c));
      const nextQs = deleteLinkedQuestions
        ? questions.filter(
            (q) => !selectedCats.some((sel) => isCategoryMatching(q.category, sel))
          )
        : [...questions];
      return {
        nextQuestions: nextQs,
        nextCategories: nextCats,
        removedQuestions: questions.length - nextQs.length,
        removedCategories: categories.length - nextCats.length,
      };
    }

    // 'both'
    return {
      nextQuestions: [] as Question[],
      nextCategories: [] as string[],
      removedQuestions: questions.length,
      removedCategories: categories.length,
    };
  }, [scope, categories, questions, selectedCats, deleteLinkedQuestions]);

  if (!isOpen) return null;

  const toggleSelectedCategory = (cat: string) => {
    setSelectedCats((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const hasNothingToDelete =
    previewOutcome.removedQuestions === 0 && previewOutcome.removedCategories === 0;

  const handleSaveAndDelete = () => {
    if (hasNothingToDelete) return;
    onApplyDelete(previewOutcome.nextQuestions, previewOutcome.nextCategories);
    setSavedSummary(
      `تم الحفظ بنجاح: تمت إزالة ${previewOutcome.removedQuestions} سؤالاً و ${previewOutcome.removedCategories} قسماً مع الحفاظ الكامل على جميع إعدادات المسابقة ✅`
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/90 backdrop-blur-md animate-fadeIn select-none text-right"
      dir="rtl"
    >
      <div className="bg-slate-900 border-2 border-rose-500/50 rounded-3xl w-full max-w-2xl max-h-[90vh] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 bg-gradient-to-l from-rose-950/80 via-slate-900 to-slate-950 border-b border-rose-500/30 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-rose-400">
              <Trash2 className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base sm:text-xl font-black text-white">
                حذف الأسئلة أو الأقسام وحفظ التغييرات
              </h2>
              <p className="text-xs text-rose-200/80">
                اختر ما تريد إزالته لتفريغ البنك وإضافة أسئلة جديدة مع الحفاظ على كافة الإعدادات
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
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 custom-scrollbar flex-1">
          {/* Current Bank Snapshot */}
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-2xl bg-slate-950/80 border border-slate-800 flex items-center justify-between">
              <span className="text-slate-400 font-bold flex items-center gap-1.5">
                <Database className="w-4 h-4 text-amber-400" />
                <span>الأسئلة الحالية:</span>
              </span>
              <span className="font-mono font-black text-amber-300 text-sm">
                {questions.length} سؤالاً
              </span>
            </div>
            <div className="p-3 rounded-2xl bg-slate-950/80 border border-slate-800 flex items-center justify-between">
              <span className="text-slate-400 font-bold flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-sky-400" />
                <span>الأقسام الحالية:</span>
              </span>
              <span className="font-mono font-black text-sky-300 text-sm">
                {categories.length} قسماً
              </span>
            </div>
          </div>

          {/* 4 Selection Options */}
          <div className="space-y-2.5">
            <span className="text-xs font-black text-slate-300 block">
              حدّد نوع الحذف المطلوب:
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setScope('all_questions');
                  setSavedSummary(null);
                }}
                className={`p-3 rounded-2xl border-2 text-right transition-all ${
                  scope === 'all_questions'
                    ? 'bg-rose-950/50 border-rose-400 shadow-md'
                    : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-black text-xs text-white">1. حذف جميع الأسئلة فقط</span>
                  {scope === 'all_questions' && <Check className="w-4 h-4 text-rose-400" />}
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  يفرّغ الأسئلة ({questions.length}) ويبقي الأقسام ({categories.length}) والإعدادات كما هي.
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setScope('all_categories');
                  setSavedSummary(null);
                }}
                className={`p-3 rounded-2xl border-2 text-right transition-all ${
                  scope === 'all_categories'
                    ? 'bg-rose-950/50 border-rose-400 shadow-md'
                    : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-black text-xs text-white">2. حذف جميع الأقسام</span>
                  {scope === 'all_categories' && <Check className="w-4 h-4 text-rose-400" />}
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  يزيل جميع الأقسام ({categories.length}) مع خيار حذف أو إبقاء أسئلتها.
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setScope('selected_categories');
                  setSavedSummary(null);
                }}
                className={`p-3 rounded-2xl border-2 text-right transition-all ${
                  scope === 'selected_categories'
                    ? 'bg-rose-950/50 border-rose-400 shadow-md'
                    : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-black text-xs text-white">3. حذف أقسام محددة تختارها</span>
                  {scope === 'selected_categories' && <Check className="w-4 h-4 text-rose-400" />}
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  حدد أقساماً معينة بالاسم لحذفها وحدها أو مع أسئلتها.
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setScope('both');
                  setSavedSummary(null);
                }}
                className={`p-3 rounded-2xl border-2 text-right transition-all ${
                  scope === 'both'
                    ? 'bg-rose-950/60 border-rose-500 shadow-md'
                    : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-black text-xs text-white">4. حذف الكل (الأسئلة + الأقسام)</span>
                  {scope === 'both' && <Check className="w-4 h-4 text-rose-400" />}
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  تصفير الأسئلة والأقسام معاً للبدء بمنهج جديد مع حفظ كل الإعدادات.
                </p>
              </button>
            </div>
          </div>

          {/* Linked questions toggle when deleting categories */}
          {(scope === 'all_categories' || scope === 'selected_categories') && (
            <label className="p-3 rounded-2xl bg-slate-950/80 border border-slate-800 flex items-center gap-2.5 cursor-pointer text-xs">
              <input
                type="checkbox"
                checked={deleteLinkedQuestions}
                onChange={(e) => setDeleteLinkedQuestions(e.target.checked)}
                className="w-4 h-4 accent-rose-500 rounded"
              />
              <span className="font-bold text-slate-200">
                حذف الأسئلة التابعة لهذه الأقسام أيضاً (إلغاء التحديد يُبقي الأسئلة في البنك)
              </span>
            </label>
          )}

          {/* Specific Categories Picker */}
          {scope === 'selected_categories' && (
            <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-amber-300">
                  اختر الأقسام المراد إزالتها ({selectedCats.length} محدد):
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedCats([...categories])}
                    className="text-sky-400 hover:underline font-bold text-[11px]"
                  >
                    تحديد الكل
                  </button>
                  <span className="text-slate-600">|</span>
                  <button
                    type="button"
                    onClick={() => setSelectedCats([])}
                    className="text-slate-400 hover:underline font-bold text-[11px]"
                  >
                    إلغاء التحديد
                  </button>
                </div>
              </div>

              {categories.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-3">
                  لا توجد أقسام حالياً.
                </p>
              ) : (
                <div className="max-h-[190px] overflow-y-auto space-y-1.5 custom-scrollbar pr-1">
                  {categories.map((cat) => {
                    const checked = selectedCats.includes(cat);
                    const count = categoryCounts.get(cat) || 0;
                    return (
                      <label
                        key={cat}
                        className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 cursor-pointer transition-all text-xs ${
                          checked
                            ? 'bg-rose-950/40 border-rose-500/60 text-rose-100'
                            : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSelectedCategory(cat)}
                            className="w-4 h-4 accent-rose-500 rounded flex-shrink-0"
                          />
                          <span className="font-bold truncate">{cat}</span>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-slate-800 text-amber-300 font-mono text-[11px] flex-shrink-0">
                          {count} سؤالاً
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Impact & Settings Preservation Notice */}
          <div className="p-3.5 rounded-2xl bg-amber-950/30 border border-amber-500/40 space-y-1.5 text-xs">
            <div className="flex items-center gap-2 font-black text-amber-300">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <span>
                ملخص العملية عند الحفظ: حذف ({previewOutcome.removedQuestions}) سؤالاً و ({previewOutcome.removedCategories}) قسماً
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-emerald-300 font-bold">
              <ShieldCheck className="w-4 h-4 flex-shrink-0" />
              <span>
                سيتم الحفاظ التام على جميع إعدادات البرنامج (المؤقت، الصوت، وسائل المساعدة، كلمة المرور، أسماء الفرق، وإعدادات الذكاء الاصطناعي).
              </span>
            </div>
          </div>

          {/* Post-save success & quick-add actions */}
          {savedSummary && (
            <div className="p-3.5 rounded-2xl bg-emerald-950/60 border border-emerald-500/50 space-y-3 animate-fadeIn">
              <div className="flex items-center gap-2 text-emerald-200 text-xs font-bold">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                <span>{savedSummary}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {onOpenPdfUpload && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenPdfUpload();
                    }}
                    className="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs flex items-center gap-1.5"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>إضافة أسئلة من ملف PDF 📥</span>
                  </button>
                )}
                {onOpenAiQuiz && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAiQuiz();
                    }}
                    className="px-3 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs flex items-center gap-1.5"
                  >
                    <Bot className="w-3.5 h-3.5" />
                    <span>توليد أسئلة جديدة بالذكاء ✨</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 sm:p-5 bg-slate-950/95 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 flex-shrink-0">
          <span className="text-[11px] text-slate-400">
            يمكنك دائماً استعادة البنك الافتراضي لاحقاً من «استعادة الافتراضي».
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs"
            >
              إغلاق
            </button>
            <button
              type="button"
              disabled={hasNothingToDelete}
              onClick={handleSaveAndDelete}
              className={`px-5 py-2 rounded-xl font-black text-xs sm:text-sm flex items-center gap-2 transition-all shadow-lg ${
                hasNothingToDelete
                  ? 'bg-slate-800 text-slate-500 opacity-50 cursor-not-allowed'
                  : 'bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white shadow-rose-600/30 cursor-pointer'
              }`}
            >
              <Save className="w-4 h-4" />
              <span>حفظ وتأكيد الإزالة 💾</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
