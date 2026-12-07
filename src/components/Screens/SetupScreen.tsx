import React, { useState } from 'react';
import { 
  Play, ArrowRight, Volume2, Clock, Award, Scissors, Check, 
  Users, Sparkles, Edit3, Trash2, Plus, FolderPlus, CheckCircle2, X, FileText 
} from 'lucide-react';
import { GameSettings, TeamId, Difficulty, Question } from '../../types';
import { CATEGORIES } from '../../data/defaultQuestions';
import { soundService } from '../../services/sound';
import { isCategoryMatching } from '../../App';

interface SetupScreenProps {
  initialSettings: GameSettings;
  teamAName: string;
  teamBName: string;
  onSaveSettings?: (settings: GameSettings, teamAName: string, teamBName: string) => void;
  onSaveAndStart: (settings: GameSettings, teamAName: string, teamBName: string) => void;
  onCancel: (settings?: GameSettings, teamAName?: string, teamBName?: string) => void;
  totalAvailableQuestions: number;
  categories?: string[];
  allQuestions?: Question[];
  onUpdateCategories?: (newCategories: string[]) => void;
  onUpdateQuestions?: (newQuestions: Question[]) => void;
  onOpenPdfUpload?: () => void;
  onOpenBulkDelete?: () => void;
}

export const SetupScreen: React.FC<SetupScreenProps> = ({
  initialSettings,
  teamAName: defaultTeamA,
  teamBName: defaultTeamB,
  onSaveSettings,
  onSaveAndStart,
  onCancel,
  totalAvailableQuestions,
  categories = CATEGORIES as unknown as string[],
  allQuestions = [],
  onUpdateCategories,
  onUpdateQuestions,
  onOpenPdfUpload,
  onOpenBulkDelete,
}) => {
  const [settings, setSettings] = useState<GameSettings>(initialSettings);
  const [teamA, setTeamA] = useState(defaultTeamA);
  const [teamB, setTeamB] = useState(defaultTeamB);

  // Category management states
  const [newCategoryName, setNewCategoryName] = useState('');
  const [editingCategoryIndex, setEditingCategoryIndex] = useState<number | null>(null);
  const [editingCategoryName, setEditingCategoryName] = useState('');
  const [categoryFeedback, setCategoryFeedback] = useState<string | null>(null);

  const normalizeCat = (s: string) =>
    (s || '').trim().normalize('NFKC').replace(/\s+/g, ' ').toLowerCase();

  // Selected questions count based on category
  const selectedQuestionsCount = React.useMemo(() => {
    if (!allQuestions || allQuestions.length === 0) return 0;
    if (settings.selectedCategories.length === 0) return allQuestions.length;
    return allQuestions.filter(q =>
      settings.selectedCategories.some(sel => isCategoryMatching(q.category, sel))
    ).length;
  }, [allQuestions, settings.selectedCategories]);

  // Category Toggle
  const handleCategoryToggle = (cat: string) => {
    let updated: string[];
    // If currently all categories are considered active (empty array):
    if (settings.selectedCategories.length === 0) {
      // User is selecting THIS specific category only!
      updated = [cat];
    } else if (settings.selectedCategories.includes(cat)) {
      updated = settings.selectedCategories.filter(c => c !== cat);
    } else {
      updated = [...settings.selectedCategories, cat];
    }
    const newSettings = { ...settings, selectedCategories: updated };
    setSettings(newSettings);
    onSaveSettings?.(newSettings, teamA, teamB);
  };

  // Select ONLY this single category and deselect all others
  const handleSelectOnlyCategory = (cat: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const newSettings = { ...settings, selectedCategories: [cat] };
    setSettings(newSettings);
    onSaveSettings?.(newSettings, teamA, teamB);
    setCategoryFeedback(`تم اعتماد قسم "${cat}" فقط للمسابقة 🎯`);
    setTimeout(() => setCategoryFeedback(null), 3000);
  };

  // Select ALL categories
  const handleSelectAllCategories = () => {
    const newSettings = { ...settings, selectedCategories: [] }; // Empty means all
    setSettings(newSettings);
    onSaveSettings?.(newSettings, teamA, teamB);
    setCategoryFeedback('تم تحديد كافة الأقسام والمجالات للمسابقة (شامل لكافة الأسئلة) 📚');
    setTimeout(() => setCategoryFeedback(null), 3000);
  };

  // Deselect All / Pick first category
  const handleClearCategories = () => {
    const defaultCat = categories.length > 0 ? [categories[0]] : [];
    const newSettings = { ...settings, selectedCategories: defaultCat };
    setSettings(newSettings);
    onSaveSettings?.(newSettings, teamA, teamB);
    setCategoryFeedback(defaultCat[0] ? `تم تحديد قسم واحد فقط: "${defaultCat[0]}" 🎯` : 'تم إلغاء التحديد');
    setTimeout(() => setCategoryFeedback(null), 3000);
  };

  const handleSaveAndExit = () => {
    onSaveSettings?.(settings, teamA, teamB);
    onCancel(settings, teamA, teamB);
  };

  const handleBack = () => {
    onSaveSettings?.(settings, teamA, teamB);
    onCancel(settings, teamA, teamB);
  };

  const handleAddCategory = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = newCategoryName.trim();
    if (!trimmed) {
      setCategoryFeedback('يرجى كتابة اسم القائمة أولاً');
      return;
    }
    if (categories.includes(trimmed)) {
      setCategoryFeedback('هذه القائمة موجودة بالفعل مسبقاً');
      return;
    }
    const updated = [...categories, trimmed];
    if (onUpdateCategories) {
      onUpdateCategories(updated);
    }
    setSettings(prev => ({
      ...prev,
      selectedCategories: prev.selectedCategories.length === 0 ? [] : [...prev.selectedCategories, trimmed]
    }));
    setNewCategoryName('');
    setCategoryFeedback(`تمت إضافة قائمة "${trimmed}" بنجاح ✅`);
    setTimeout(() => setCategoryFeedback(null), 3000);
  };

  const handleStartEdit = (index: number, name: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingCategoryIndex(index);
    setEditingCategoryName(name);
  };

  const handleSaveEdit = (index: number, e: React.MouseEvent | React.FormEvent) => {
    if (e) e.stopPropagation();
    const oldName = categories[index];
    const trimmed = editingCategoryName.trim();
    if (!trimmed) {
      setCategoryFeedback('لا يمكن أن يكون اسم القائمة فارغاً');
      return;
    }
    if (trimmed !== oldName && categories.includes(trimmed)) {
      setCategoryFeedback('يوجد قائمة أخرى بنفس هذا الاسم');
      return;
    }

    const updatedCategories = [...categories];
    updatedCategories[index] = trimmed;
    if (onUpdateCategories) {
      onUpdateCategories(updatedCategories);
    }

    setSettings(prev => ({
      ...prev,
      selectedCategories: prev.selectedCategories.map(c => c === oldName ? trimmed : c)
    }));

    if (onUpdateQuestions && allQuestions && allQuestions.length > 0 && trimmed !== oldName) {
      const updatedQuestions = allQuestions.map(q => 
        q.category === oldName ? { ...q, category: trimmed } : q
      );
      onUpdateQuestions(updatedQuestions);
    }

    setEditingCategoryIndex(null);
    setEditingCategoryName('');
    setCategoryFeedback(`تم تعديل اسم القائمة إلى "${trimmed}" وتحديث أسئلتها بنجاح ✅`);
    setTimeout(() => setCategoryFeedback(null), 3000);
  };

  const handleDeleteCategory = (catName: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (categories.length <= 1) {
      alert('يجب الإبقاء على قائمة واحدة على الأقل');
      return;
    }

    const count = allQuestions ? allQuestions.filter(q => q.category === catName).length : 0;
    let confirmMsg = `هل أنت متأكد من حذف قائمة "${catName}"؟`;
    if (count > 0) {
      confirmMsg += `\nتنبيه: تحتوي هذه القائمة على (${count}) أسئلة. سيتم نقل هذه الأسئلة إلى أول قائمة متبقية تلقائياً لحمايتها من الضياع.`;
    }

    if (window.confirm(confirmMsg)) {
      const updatedCategories = categories.filter(c => c !== catName);
      if (onUpdateCategories) {
        onUpdateCategories(updatedCategories);
      }

      setSettings(prev => ({
        ...prev,
        selectedCategories: prev.selectedCategories.filter(c => c !== catName)
      }));

      if (onUpdateQuestions && allQuestions && count > 0) {
        const fallbackCat = updatedCategories[0];
        const updatedQuestions = allQuestions.map(q =>
          q.category === catName ? { ...q, category: fallbackCat } : q
        );
        onUpdateQuestions(updatedQuestions);
      }

      setCategoryFeedback(`تم حذف قائمة "${catName}" بنجاح 🗑️`);
      setTimeout(() => setCategoryFeedback(null), 3000);
    }
  };

  const handleDifficultyToggle = (diff: Difficulty) => {
    let updated: Difficulty[];
    if (settings.selectedDifficulties.includes(diff)) {
      if (settings.selectedDifficulties.length === 1) return; // Keep at least one
      updated = settings.selectedDifficulties.filter(d => d !== diff);
    } else {
      updated = [...settings.selectedDifficulties, diff];
    }
    setSettings({ ...settings, selectedDifficulties: updated });
  };

  const handleLifelineToggle = (key: keyof GameSettings['enabledLifelines']) => {
    setSettings({
      ...settings,
      enabledLifelines: {
        ...settings.enabledLifelines,
        [key]: !settings.enabledLifelines[key],
      },
    });
  };

  const [isTestingThinking, setIsTestingThinking] = useState(false);

  const handleTestCorrectSound = () => {
    soundService.playCorrect();
  };

  const handleTestWrongSound = () => {
    soundService.playIncorrect();
  };

  const handleToggleTestThinking = () => {
    if (isTestingThinking) {
      soundService.stopThinkingMusic();
      setIsTestingThinking(false);
    } else {
      soundService.playThinkingMusic();
      setIsTestingThinking(true);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedQuestionsCount === 0) {
      alert('عذراً، الأقسام المحددة لا تحتوي على أي أسئلة في بنك الأسئلة حالياً. يرجى اختيار قسم يحتوي على أسئلة لبدء المسابقة.');
      return;
    }
    onSaveSettings?.(settings, teamA.trim() || 'فريق العباقرة', teamB.trim() || 'فريق المبدعين');
    onSaveAndStart(settings, teamA.trim() || 'فريق العباقرة', teamB.trim() || 'فريق المبدعين');
  };

  return (
    <div className="min-h-[calc(100vh-65px)] max-w-4xl mx-auto p-4 md:p-6 select-none animate-fadeIn text-right">
      
      {/* Page Header */}
      <div className="flex items-center justify-between border-b border-amber-500/20 pb-4 mb-6 flex-wrap gap-3">
        <div>
          <h2 className="text-2xl md:text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-200 to-amber-400">
            إعداد وتخصيص المسابقة
          </h2>
          <p className="text-xs md:text-sm text-slate-400">
            اضبط أسماء الفرق، عدد الأسئلة، المؤقت، وسائل المساعدة ونظام التحكيم
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleSaveAndExit}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-black flex items-center gap-1.5 shadow-md transition-all hover:scale-105 active:scale-95 cursor-pointer"
            title="حفظ كافة الإعدادات والعودة إلى الشاشة الرئيسية"
          >
            <Check className="w-4 h-4 stroke-[3]" />
            <span>حفظ الإعدادات والعودة</span>
          </button>

          <button
            type="button"
            onClick={handleBack}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
            <span>رجوع</span>
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        
        {/* 1. Teams Configuration */}
        <div className="p-5 rounded-3xl bg-slate-900/90 border border-slate-700 shadow-xl space-y-4">
          <h3 className="text-base font-black text-amber-300 flex items-center gap-2">
            <Users className="w-5 h-5 text-amber-400" />
            <span>1. الفرق المتنافسة وترتيب البداية</span>
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Team A */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-sky-400 block">اسم الفريق الأول (أ):</label>
              <input
                type="text"
                value={teamA}
                onChange={(e) => setTeamA(e.target.value)}
                required
                className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-sky-500/40 text-slate-100 font-bold text-sm focus:outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-500/20"
                placeholder="فريق العباقرة"
              />
            </div>

            {/* Team B */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-pink-400 block">اسم الفريق الثاني (ب):</label>
              <input
                type="text"
                value={teamB}
                onChange={(e) => setTeamB(e.target.value)}
                required
                className="w-full px-4 py-2.5 rounded-xl bg-slate-950 border border-pink-500/40 text-slate-100 font-bold text-sm focus:outline-none focus:border-pink-400 focus:ring-2 focus:ring-pink-500/20"
                placeholder="فريق المبدعين"
              />
            </div>
          </div>

          {/* Starting Team Selector */}
          <div className="pt-2">
            <span className="text-xs font-bold text-slate-300 block mb-2">الفريق الذي يبدأ السؤال الأول:</span>
            <div className="grid grid-cols-2 gap-3 max-w-md">
              <button
                type="button"
                onClick={() => setSettings({ ...settings, startingTeam: 'teamA' })}
                className={`py-2 px-3 rounded-xl border text-xs font-black transition-all ${
                  settings.startingTeam === 'teamA'
                    ? 'bg-sky-500 text-slate-950 border-sky-400 shadow-md shadow-sky-500/30'
                    : 'bg-slate-950 text-slate-400 border-slate-800 hover:border-slate-700'
                }`}
              >
                يبدأ {teamA || 'الفريق الأول'}
              </button>
              <button
                type="button"
                onClick={() => setSettings({ ...settings, startingTeam: 'teamB' })}
                className={`py-2 px-3 rounded-xl border text-xs font-black transition-all ${
                  settings.startingTeam === 'teamB'
                    ? 'bg-pink-500 text-white border-pink-400 shadow-md shadow-pink-500/30'
                    : 'bg-slate-950 text-slate-400 border-slate-800 hover:border-slate-700'
                }`}
              >
                يبدأ {teamB || 'الفريق الثاني'}
              </button>
            </div>
          </div>
        </div>

        {/* 2. Questions & Categories */}
        <div className="p-5 rounded-3xl bg-slate-900/90 border border-slate-700 shadow-xl space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div>
              <h3 className="text-base font-black text-amber-300 flex items-center gap-2">
                <Award className="w-5 h-5 text-amber-400" />
                <span>2. بنك الأسئلة والمجالات والقوائم الدراسية</span>
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                يمكنك تحديد القوائم المطلوبة للمسابقة، أو إضافة قائمة جديدة، أو تعديل وحذف أي قائمة
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap flex-shrink-0">
              {onOpenPdfUpload && (
                <button
                  type="button"
                  onClick={onOpenPdfUpload}
                  className="text-xs font-bold text-white px-3 py-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 transition-all shadow-md flex items-center gap-1.5 cursor-pointer"
                  title="رفع ملف PDF واستخراج الأسئلة واستبدالها فوراً"
                >
                  <FileText className="w-3.5 h-3.5 text-purple-200" />
                  <span>رفع ملف أسئلة PDF واستبدالها 📥</span>
                </button>
              )}
              {onOpenBulkDelete && (
                <button
                  type="button"
                  onClick={onOpenBulkDelete}
                  className="text-xs font-bold text-rose-200 px-3 py-1.5 rounded-xl bg-rose-950/60 hover:bg-rose-900/70 border border-rose-500/40 transition-all flex items-center gap-1.5 cursor-pointer"
                  title="حذف جميع الأسئلة أو الأقسام (أو أقسام محددة) وحفظ التغيير"
                >
                  <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                  <span>حذف الأسئلة / الأقسام 🗑️</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleSelectAllCategories}
                className="text-xs font-bold text-amber-300 hover:text-amber-200 px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 transition-all flex items-center gap-1 cursor-pointer"
                title="تحديد كافة الأقسام والمجالات في المسابقة"
              >
                <span>تحديد كافة الأقسام (الكل) 📚</span>
              </button>
              {settings.selectedCategories.length > 0 && (
                <button
                  type="button"
                  onClick={handleSelectAllCategories}
                  className="text-xs font-bold text-slate-400 hover:text-rose-300 px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-rose-950/40 border border-slate-700 hover:border-rose-500/30 transition-all flex items-center gap-1 cursor-pointer"
                  title="العودة للوضع الشامل لكافة الأقسام"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>العودة للوضع الشامل</span>
                </button>
              )}
            </div>
          </div>

          {/* Active Category Selection Banner */}
          <div className="p-3.5 rounded-2xl bg-gradient-to-r from-slate-950 via-amber-950/20 to-slate-950 border-2 border-amber-500/50 shadow-lg flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <span className="w-3 h-3 rounded-full bg-emerald-400 animate-ping flex-shrink-0" />
              <div className="text-xs">
                <span className="font-bold text-slate-300">القسم المعتمد للمسابقة حالياً: </span>
                <span className="font-black text-amber-300 text-xs sm:text-sm">
                  {settings.selectedCategories.length === 0
                    ? `كافة الأقسام (${categories.length} قسماً شامل لكافة الأسئلة)`
                    : settings.selectedCategories.length === 1
                    ? `"${settings.selectedCategories[0]}" (قسم مخصص ومحدد)`
                    : `(${settings.selectedCategories.length}) أقسام محددة للمسابقة`}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-shrink-0">
              <span className="text-[11px] text-slate-400">الأسئلة المتوفرة لهذا الاختيار:</span>
              <span className="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 font-mono font-black text-xs border border-emerald-500/40 shadow-sm">
                {selectedQuestionsCount} سؤالاً فقط
              </span>
            </div>
          </div>

          {/* Add Category / List Form */}
          <form onSubmit={handleAddCategory} className="bg-slate-950/70 p-3 rounded-2xl border border-amber-500/30 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="flex items-center gap-2 flex-1">
              <FolderPlus className="w-4 h-4 text-amber-400 flex-shrink-0" />
              <input
                type="text"
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder="اكتب اسم القائمة أو الوحدة الجديدة هنا..."
                className="flex-1 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-amber-400"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 transition-all shadow-md flex-shrink-0"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              <span>إضافة قائمة جديدة</span>
            </button>
          </form>

          {/* Feedback message */}
          {categoryFeedback && (
            <div className="p-2.5 rounded-xl bg-amber-500/20 border border-amber-500/50 text-amber-200 text-xs font-bold flex items-center gap-2 animate-fadeIn">
              <CheckCircle2 className="w-4 h-4 text-amber-400 flex-shrink-0" />
              <span>{categoryFeedback}</span>
            </div>
          )}

          {/* Categories Grid with full readability, edit, delete, and select */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 max-h-[380px] overflow-y-auto pr-1 custom-scrollbar">
            {categories.map((cat, idx) => {
              const isSelected = settings.selectedCategories.length === 0 || settings.selectedCategories.includes(cat);
              const isEditing = editingCategoryIndex === idx;
              const qCount = allQuestions ? allQuestions.filter(q => isCategoryMatching(q.category, cat)).length : 0;

              if (isEditing) {
                return (
                  <div
                    key={cat + idx}
                    className="p-2.5 rounded-2xl border-2 border-amber-400 bg-slate-950 shadow-md flex flex-col gap-2"
                  >
                    <span className="text-[10px] text-amber-300 font-bold">تعديل اسم القائمة:</span>
                    <input
                      type="text"
                      value={editingCategoryName}
                      onChange={(e) => setEditingCategoryName(e.target.value)}
                      className="w-full px-2.5 py-1 rounded-lg bg-slate-900 border border-amber-400 text-xs text-amber-200 font-bold focus:outline-none"
                      autoFocus
                    />
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => handleSaveEdit(idx, e)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black flex items-center gap-1 transition-colors"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>حفظ</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingCategoryIndex(null);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold flex items-center gap-1 transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>إلغاء</span>
                      </button>
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={cat}
                  onClick={() => handleCategoryToggle(cat)}
                  className={`p-2.5 rounded-2xl border cursor-pointer select-none transition-all flex flex-col justify-between gap-2 ${
                    isSelected
                      ? 'bg-amber-500/20 text-amber-200 border-amber-500/50 shadow-sm'
                      : 'bg-slate-950/60 text-slate-400 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  {/* Top row: Checkbox + Name */}
                  <div className="flex items-start gap-2">
                    <div className={`w-4 h-4 rounded-md border flex items-center justify-center flex-shrink-0 mt-0.5 transition-all ${
                      isSelected
                        ? 'bg-amber-500 border-amber-400 text-slate-950'
                        : 'border-slate-600 bg-slate-900'
                    }`}>
                      {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                    </div>
                    <span className="font-bold text-xs text-right leading-snug flex-1 break-words">
                      {cat}
                    </span>
                  </div>

                  {/* Bottom row: Question count & Actions (Edit / Delete / Pick Only) */}
                  <div className="flex items-center justify-between pt-1 border-t border-slate-800/80 gap-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] text-slate-400 font-mono">
                        {qCount > 0 ? `${qCount} سؤال` : 'قسم مخصص'}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => handleSelectOnlyCategory(cat, e)}
                        className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border transition-all ${
                          settings.selectedCategories.length === 1 && settings.selectedCategories[0] === cat
                            ? 'bg-amber-500 text-slate-950 border-amber-400 font-black shadow-sm'
                            : 'bg-amber-500/10 hover:bg-amber-500/25 text-amber-300 border-amber-500/30'
                        }`}
                        title="اختيار هذا القسم فقط للمسابقة واستبعاد باقي الأقسام"
                      >
                        {settings.selectedCategories.length === 1 && settings.selectedCategories[0] === cat
                          ? 'القسم المعتمد ✓'
                          : 'اختيار هذا فقط 🎯'}
                      </button>
                    </div>

                    <div className="flex items-center gap-1 flex-shrink-0">
                      <button
                        type="button"
                        onClick={(e) => handleStartEdit(idx, cat, e)}
                        className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-300 hover:text-sky-200 border border-slate-700 transition-colors"
                        title="تعديل اسم القائمة"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleDeleteCategory(cat, e)}
                        className="p-1 rounded-lg bg-rose-950/50 hover:bg-rose-900/60 text-rose-300 border border-rose-500/30 transition-colors"
                        title="حذف هذه القائمة"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Random Question Draw Mode */}
          <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2 mt-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-400" />
                <span>طريقة اختيار وسحب الأسئلة:</span>
              </span>
              <span className="text-[11px] font-bold text-amber-400">
                {settings.shuffleQuestions ? '🎲 اختيار عشوائي ذكي (متجدد دائماً)' : '📋 ترتيب تسلسلي بحسب المنهج'}
              </span>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setSettings({ ...settings, shuffleQuestions: true })}
                className={`p-2.5 rounded-xl border text-xs font-bold transition-all flex items-center justify-between ${
                  settings.shuffleQuestions
                    ? 'bg-amber-500/25 text-amber-200 border-amber-400 ring-1 ring-amber-400/50 shadow-md shadow-amber-500/20'
                    : 'bg-slate-900 text-slate-400 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="text-base">🎲</span>
                  <div className="text-right">
                    <p className="font-black text-amber-300">سحب عشوائي من الأقسام المحددة (تلقائي)</p>
                    <p className="text-[10px] text-slate-300 font-normal">اختيار عشوائي متجدد في كل مسابقة</p>
                  </div>
                </div>
                {settings.shuffleQuestions && <Check className="w-4 h-4 text-amber-400 flex-shrink-0" />}
              </button>

              <button
                type="button"
                onClick={() => setSettings({ ...settings, shuffleQuestions: false })}
                className={`p-2.5 rounded-xl border text-xs font-bold transition-all flex items-center justify-between ${
                  !settings.shuffleQuestions
                    ? 'bg-amber-500/25 text-amber-200 border-amber-400 ring-1 ring-amber-400/50 shadow-md shadow-amber-500/20'
                    : 'bg-slate-900 text-slate-400 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="text-base">📋</span>
                  <div className="text-right">
                    <p className="font-black text-slate-200">ترتيب تسلسلي للمنهج</p>
                    <p className="text-[10px] text-slate-400 font-normal">عرض الأسئلة بالترتيب المسجل بالبنك</p>
                  </div>
                </div>
                {!settings.shuffleQuestions && <Check className="w-4 h-4 text-amber-400 flex-shrink-0" />}
              </button>
            </div>
          </div>

          {/* Length & Difficulties */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            {/* Question Count */}
            <div>
              <label className="text-xs font-bold text-slate-300 block mb-1.5">
                عدد الأسئلة في المسابقة:
              </label>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                {Array.from(new Set([15, 25, 50, 100, totalAvailableQuestions])).sort((a, b) => a - b).map((count) => (
                  <button
                    type="button"
                    key={count}
                    onClick={() => setSettings({ ...settings, questionCount: count })}
                    className={`py-2 px-1 rounded-xl border text-xs font-black transition-all ${
                      settings.questionCount === count
                        ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-md shadow-amber-500/30'
                        : 'bg-slate-950 text-slate-400 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    {count === totalAvailableQuestions ? `${count} (الكل)` : `${count} سؤال`}
                  </button>
                ))}
              </div>
            </div>

            {/* Difficulties */}
            <div>
              <label className="text-xs font-bold text-slate-300 block mb-1.5">
                مستويات الصعوبة المسموحة:
              </label>
              <div className="grid grid-cols-4 gap-2">
                {[
                  { id: 'easy' as Difficulty, label: 'سهل' },
                  { id: 'medium' as Difficulty, label: 'متوسط' },
                  { id: 'hard' as Difficulty, label: 'صعب' },
                  { id: 'expert' as Difficulty, label: 'خبير' },
                ].map((diff) => {
                  const isSel = settings.selectedDifficulties.includes(diff.id);
                  return (
                    <button
                      type="button"
                      key={diff.id}
                      onClick={() => handleDifficultyToggle(diff.id)}
                      className={`py-2 rounded-xl border text-xs font-bold transition-all ${
                        isSel
                          ? 'bg-slate-800 text-amber-300 border-amber-500/50'
                          : 'bg-slate-950 text-slate-500 border-slate-800'
                      }`}
                    >
                      {diff.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* 3. Timer & Lifelines Settings */}
        <div className="p-5 rounded-3xl bg-slate-900/90 border border-slate-700 shadow-xl space-y-4">
          <h3 className="text-base font-black text-amber-300 flex items-center gap-2">
            <Clock className="w-5 h-5 text-amber-400" />
            <span>3. عداد الوقت ووسائل المساعدة</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            
            {/* Timer Options */}
            <div>
              <label className="text-xs font-bold text-slate-300 block mb-1.5">
                زمن التفكير لكل سؤال:
              </label>
              <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
                {[20, 30, 40, 60, 90].map((sec) => (
                  <button
                    type="button"
                    key={sec}
                    onClick={() => setSettings({ ...settings, timeLimitSeconds: sec })}
                    className={`py-2 rounded-xl border text-xs font-bold transition-all ${
                      settings.timeLimitSeconds === sec
                        ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-md shadow-amber-500/20'
                        : 'bg-slate-950 text-slate-400 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    {sec}ث
                  </button>
                ))}
              </div>
            </div>

            {/* Lifelines toggles */}
            <div>
              <label className="text-xs font-bold text-slate-300 block mb-1.5">
                تفعيل وسائل المساعدة للفرق:
              </label>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {[
                  { key: 'fiftyFifty' as const, label: '✂️ حذف إجابتين' },
                  { key: 'teacherHint' as const, label: '💡 تلميح المعلم' },
                  { key: 'extraTime' as const, label: '⏰ وقت إضافي (+15ث)' },
                  { key: 'audienceVote' as const, label: '👥 تصويت الجمهور' },
                ].map((item) => {
                  const active = settings.enabledLifelines[item.key];
                  return (
                    <button
                      type="button"
                      key={item.key}
                      onClick={() => handleLifelineToggle(item.key)}
                      className={`p-2 rounded-xl border text-right transition-all flex items-center justify-between ${
                        active
                          ? 'bg-slate-800 text-amber-300 border-amber-500/40 font-bold'
                          : 'bg-slate-950 text-slate-500 border-slate-800'
                      }`}
                    >
                      <span>{item.label}</span>
                      {active && <Check className="w-3.5 h-3.5 text-amber-400" />}
                    </button>
                  );
                })}
              </div>
            </div>

          </div>

          {/* Penalties toggle */}
          <div className="pt-2 border-t border-slate-800 flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-slate-200 block">نظام الخصم عند الإجابة الخاطئة (Penalties)</span>
              <span className="text-[11px] text-slate-400">الافتراضي: 0 نقطة دون خصم، يمكنك تفعيل خصم 50 نقطة</span>
            </div>
            <button
              type="button"
              onClick={() => setSettings({ ...settings, enablePenalties: !settings.enablePenalties })}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all ${
                settings.enablePenalties
                  ? 'bg-rose-950 text-rose-300 border-rose-500/50'
                  : 'bg-slate-950 text-slate-400 border-slate-800'
              }`}
            >
              {settings.enablePenalties ? 'مفعل (-50 نقطة)' : 'معطل (0 نقطة)'}
            </button>
          </div>
        </div>

        {/* 4. Interactive Mode Settings */}
        <div className="p-5 rounded-3xl bg-slate-900/90 border border-amber-500/40 shadow-xl space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-b border-slate-700/60 pb-3">
            <h3 className="text-base font-black text-amber-300 flex items-center gap-2">
              <span className="text-xl">🎮</span>
              <span>4. إعدادات السباق التفاعلي المباشر (التنافس الجماعي بالأجهزة)</span>
            </h3>
            <span className="text-xs px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold">
              تفاعل الأجهزة اللوحية والسرعة
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            {/* Game Mode Toggle */}
            <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800 flex flex-col justify-between gap-2">
              <span className="font-bold text-slate-300">نمط المسابقة:</span>
              <button
                type="button"
                onClick={() => {
                  const newMode = settings.gameMode === 'classic' ? 'kahoot' : 'classic';
                  setSettings({
                    ...settings,
                    gameMode: newMode,
                    timeLimitSeconds: newMode !== 'classic' ? 20 : (settings.timeLimitSeconds === 20 ? 60 : settings.timeLimitSeconds),
                  });
                }}
                className={`w-full py-2 px-2.5 rounded-xl border font-black transition-all ${
                  settings.gameMode !== 'classic'
                    ? 'bg-gradient-to-r from-rose-600 to-amber-600 text-white border-amber-400 shadow-md'
                    : 'bg-slate-800 text-slate-300 border-slate-700'
                }`}
              >
                {settings.gameMode !== 'classic' ? '🎮 السباق التفاعلي المباشر' : '🏆 نمط المليون الكلاسيكي'}
              </button>
            </div>

            {/* Speed Bonus Toggle */}
            <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800 flex flex-col justify-between gap-2">
              <span className="font-bold text-slate-300">نقاط السرعة (Speed Bonus):</span>
              <button
                type="button"
                onClick={() => setSettings({
                  ...settings,
                  kahootSettings: {
                    ...settings.kahootSettings!,
                    speedBonus: !settings.kahootSettings?.speedBonus,
                  },
                })}
                className={`w-full py-2 px-2.5 rounded-xl border font-bold transition-all ${
                  settings.kahootSettings?.speedBonus !== false
                    ? 'bg-emerald-950/70 text-emerald-300 border-emerald-500/50'
                    : 'bg-slate-950 text-slate-500 border-slate-800'
                }`}
              >
                {settings.kahootSettings?.speedBonus !== false ? '⚡ مفعلة (حتى 1000ن)' : 'ثابتة (حسب صعوبة السؤال)'}
              </button>
            </div>

            {/* Streak Bonus Toggle */}
            <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800 flex flex-col justify-between gap-2">
              <span className="font-bold text-slate-300">مكافأة الإجابات المتتالية:</span>
              <button
                type="button"
                onClick={() => setSettings({
                  ...settings,
                  kahootSettings: {
                    ...settings.kahootSettings!,
                    streakBonus: !settings.kahootSettings?.streakBonus,
                  },
                })}
                className={`w-full py-2 px-2.5 rounded-xl border font-bold transition-all ${
                  settings.kahootSettings?.streakBonus !== false
                    ? 'bg-amber-950/70 text-amber-300 border-amber-500/50'
                    : 'bg-slate-950 text-slate-500 border-slate-800'
                }`}
              >
                {settings.kahootSettings?.streakBonus !== false ? '🔥 مفعلة (+100ن لكل تتابع)' : 'معطلة'}
              </button>
            </div>

            {/* Show Answers on Devices */}
            <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800 flex flex-col justify-between gap-2">
              <span className="font-bold text-slate-300">أجهزة الطلاب والجمهور:</span>
              <button
                type="button"
                onClick={() => setSettings({
                  ...settings,
                  kahootSettings: {
                    ...settings.kahootSettings!,
                    showOptionsOnDevices: !settings.kahootSettings?.showOptionsOnDevices,
                  },
                })}
                className={`w-full py-2 px-2.5 rounded-xl border font-bold transition-all ${
                  settings.kahootSettings?.showOptionsOnDevices !== false
                    ? 'bg-sky-950/70 text-sky-300 border-sky-500/50'
                    : 'bg-slate-950 text-slate-500 border-slate-800'
                }`}
              >
                {settings.kahootSettings?.showOptionsOnDevices !== false ? '📱 إظهار نصوص الخيارات' : '🔺 أزرار الأشكال فقط'}
              </button>
            </div>
          </div>
        </div>

        {/* 5. Audio Settings */}
        <div className="p-5 rounded-3xl bg-slate-900/90 border border-slate-700 shadow-xl space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
            <h3 className="text-base font-black text-amber-300 flex items-center gap-2">
              <Volume2 className="w-5 h-5 text-amber-400" />
              <span>5. المؤثرات الصوتية وموسيقى التفكير والحماس</span>
            </h3>

            {/* Test buttons row */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleToggleTestThinking}
                className={`text-xs font-bold px-3 py-1.5 rounded-xl border transition-colors ${
                  isTestingThinking
                    ? 'bg-amber-500 text-slate-950 border-amber-400 animate-pulse'
                    : 'bg-amber-500/20 text-amber-300 border-amber-500/40 hover:bg-amber-500/30'
                }`}
                title="فحص موسيقى التفكير الرسمية للمسابقة"
              >
                {isTestingThinking ? '⏹ إيقاف موسيقى التفكير' : '🎵 فحص موسيقى التفكير'}
              </button>

              <button
                type="button"
                onClick={handleTestCorrectSound}
                className="text-xs font-bold px-3 py-1.5 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/30 transition-colors"
                title="فحص صقفة الجمهور وموسيقى الإجابة الصحيحة الشيقة"
              >
                👏 فحص صقفة ونغمة الفوز
              </button>

              <button
                type="button"
                onClick={handleTestWrongSound}
                className="text-xs font-bold px-3 py-1.5 rounded-xl bg-rose-500/20 text-rose-300 border border-rose-500/40 hover:bg-rose-500/30 transition-colors"
                title="فحص نغمة الخسارة والإجابة الخاطئة"
              >
                ⚠️ فحص نغمة الخسارة
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            {/* Master Sound */}
            <button
              type="button"
              onClick={() => setSettings({
                ...settings,
                audioSettings: { ...settings.audioSettings, masterSound: !settings.audioSettings.masterSound }
              })}
              className={`p-3 rounded-2xl border text-center font-bold transition-all ${
                settings.audioSettings.masterSound
                  ? 'bg-emerald-950/60 text-emerald-300 border-emerald-500/40'
                  : 'bg-rose-950/60 text-rose-300 border-rose-500/40'
              }`}
            >
              الصوت العام: {settings.audioSettings.masterSound ? 'مفعل' : 'مكتوم'}
            </button>

            {/* Background Thinking Music */}
            <button
              type="button"
              onClick={() => setSettings({
                ...settings,
                audioSettings: { ...settings.audioSettings, music: !settings.audioSettings.music }
              })}
              className={`p-3 rounded-2xl border text-center font-bold transition-all ${
                settings.audioSettings.music
                  ? 'bg-amber-950/60 text-amber-300 border-amber-500/40'
                  : 'bg-slate-950 text-slate-500 border-slate-800'
              }`}
            >
              موسيقى التفكير: {settings.audioSettings.music ? 'مفعلة 🎵' : 'معطلة'}
            </button>

            {/* SFX */}
            <button
              type="button"
              onClick={() => setSettings({
                ...settings,
                audioSettings: { ...settings.audioSettings, sfx: !settings.audioSettings.sfx }
              })}
              className={`p-3 rounded-2xl border text-center font-bold transition-all ${
                settings.audioSettings.sfx
                  ? 'bg-slate-800 text-sky-300 border-sky-500/40'
                  : 'bg-slate-950 text-slate-500 border-slate-800'
              }`}
            >
              مؤثرات التقييم: {settings.audioSettings.sfx ? 'مفعلة' : 'معطلة'}
            </button>

            {/* Ticking */}
            <button
              type="button"
              onClick={() => setSettings({
                ...settings,
                audioSettings: { ...settings.audioSettings, ticking: !settings.audioSettings.ticking }
              })}
              className={`p-3 rounded-2xl border text-center font-bold transition-all ${
                settings.audioSettings.ticking
                  ? 'bg-slate-800 text-amber-300 border-amber-500/40'
                  : 'bg-slate-950 text-slate-500 border-slate-800'
              }`}
            >
              دقات العداد (آخر 10ث): {settings.audioSettings.ticking ? 'مفعلة' : 'معطلة'}
            </button>
          </div>
        </div>

        {/* Action Button: Start Competition */}
        <div className="flex justify-center pt-2">
          <button
            type="submit"
            className="w-full sm:w-auto px-10 py-4 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 font-black text-lg shadow-2xl shadow-amber-500/30 flex items-center justify-center gap-3 transition-transform hover:scale-105 active:scale-95"
          >
            <Play className="w-6 h-6 fill-slate-950" />
            <span>حفظ الإعدادات وبدء التحدي الآن</span>
          </button>
        </div>

      </form>
    </div>
  );
};
