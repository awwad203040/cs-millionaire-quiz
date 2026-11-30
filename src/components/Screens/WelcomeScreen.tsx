import React from 'react';
import { Play, Settings2, Database, BookOpen, Flame, Trophy, Smartphone, Sparkles, Layers } from 'lucide-react';
import { ScreenState, Question } from '../../types';
import { isCategoryMatching } from '../../App';

interface WelcomeScreenProps {
  onStartGame: (mode: 'classic' | 'kahoot') => void;
  onNavigate: (screen: ScreenState) => void;
  onOpenInstructions: () => void;
  totalQuestionsCount: number;
  subjectName?: string;
  teamAName?: string;
  teamBName?: string;
  selectedCategories?: string[];
  allQuestions?: Question[];
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  onStartGame,
  onNavigate,
  onOpenInstructions,
  totalQuestionsCount,
  subjectName = 'الحاسب الآلي',
  teamAName = 'فريق العباقرة',
  teamBName = 'فريق المبدعين',
  selectedCategories = [],
  allQuestions = [],
}) => {
  const activeQuestionsCount = React.useMemo(() => {
    if (!allQuestions || allQuestions.length === 0) return 0;
    if (selectedCategories.length === 0) return allQuestions.length;
    return allQuestions.filter(q =>
      selectedCategories.some(sel => isCategoryMatching(q.category, sel))
    ).length;
  }, [allQuestions, selectedCategories]);

  const activeCategoryLabel = React.useMemo(() => {
    if (!selectedCategories || selectedCategories.length === 0) {
      return 'كافة أقسام المنهج (شامل)';
    }
    if (selectedCategories.length === 1) {
      return selectedCategories[0];
    }
    return `${selectedCategories.length} أقسام محددة للمسابقة`;
  }, [selectedCategories]);

  const handleModeClick = (mode: 'classic' | 'kahoot') => {
    if (activeQuestionsCount === 0) {
      alert(`عذراً، القسم المعتمد حالياً (${activeCategoryLabel}) لا يحتوي على أي أسئلة في بنك الأسئلة.\nيرجى الدخول إلى "إعداد وتخصيص المسابقة" واختيار قسم تتوفر فيه أسئلة للبدء.`);
      return;
    }
    onStartGame(mode);
  };
  return (
    <div className="flex-1 flex flex-col items-center justify-center p-2.5 sm:p-4 select-none relative overflow-hidden">
      
      {/* Background Studio Lights Effects */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[350px] bg-gradient-to-tr from-amber-500/15 via-rose-500/10 to-sky-500/10 blur-3xl pointer-events-none rounded-full" />
      <div className="absolute -bottom-20 left-10 w-72 h-72 bg-sky-600/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-20 right-10 w-72 h-72 bg-pink-600/10 rounded-full blur-3xl pointer-events-none" />

      {/* Hero Container */}
      <div className="max-w-3xl sm:max-w-4xl w-full text-center relative z-10 flex flex-col items-center my-auto py-1 sm:py-2">
        
        {/* School Logo & Teacher Photo Circular Medallions Side-by-Side */}
        <div className="flex items-center justify-center gap-5 sm:gap-7 mb-2 sm:mb-2.5">
          
          {/* School Logo Medallion (مدارس رؤية المستقبل الأهلية) */}
          <div 
            className="relative group cursor-pointer" 
            onClick={() => onNavigate('welcome')} 
            title="مدارس رؤية المستقبل الأهلية"
          >
            <div className="w-20 h-20 sm:w-24 sm:h-24 md:w-28 md:h-28 rounded-full bg-gradient-to-tr from-sky-600 via-sky-400 to-amber-300 p-1 sm:p-1.5 shadow-xl shadow-sky-500/30 group-hover:scale-105 transition-all duration-300">
              <div className="w-full h-full rounded-full overflow-hidden border-2 border-sky-300 shadow-inner bg-white flex items-center justify-center p-1 sm:p-2">
                <img
                  src="./school_logo.png"
                  alt="مدارس رؤية المستقبل الأهلية"
                  className="w-full h-full object-contain drop-shadow-sm transition-transform duration-300 group-hover:scale-105"
                />
              </div>
            </div>
            <div className="absolute -inset-1 rounded-full border border-sky-400/50 animate-pulse pointer-events-none" />
          </div>

          {/* Teacher Personal Photo Circular Medallion (أ. مصطفى عواد) */}
          <div 
            className="relative group cursor-pointer" 
            onClick={() => onNavigate('welcome')} 
            title="أ. مصطفى عواد"
          >
            <div className="w-20 h-20 sm:w-24 sm:h-24 md:w-28 md:h-28 rounded-full bg-gradient-to-tr from-amber-600 via-amber-400 to-yellow-200 p-1 sm:p-1.5 shadow-xl shadow-amber-500/30 group-hover:scale-105 transition-all duration-300">
              <div className="w-full h-full rounded-full overflow-hidden border-2 border-amber-300/90 shadow-inner bg-slate-950 flex items-center justify-center">
                <img
                  src="./logo.jpg"
                  alt="أ. مصطفى عواد"
                  className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                />
              </div>
            </div>
            <div className="absolute -inset-1 rounded-full border border-amber-400/50 animate-pulse pointer-events-none" />
          </div>

        </div>

        {/* Main Title Hierarchy */}
        <div className="flex flex-col items-center justify-center mb-1.5 sm:mb-2">
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-amber-400 to-yellow-300 drop-shadow-lg tracking-tight leading-tight">
            تحدي العباقرة
          </h1>
          <h2 className="text-sm sm:text-base md:text-lg font-black text-amber-300 drop-shadow-sm mt-0.5">
            قسم الحاسب الآلي
          </h2>
          <h3 className="text-xs sm:text-sm font-bold text-slate-300 drop-shadow">
            إعداد: مصطفى عواد
          </h3>
        </div>

        {/* Subject Display Area */}
        <div className="w-full max-w-xl mx-auto my-1.5 py-1.5 sm:py-2 px-5 rounded-xl bg-slate-900/90 border border-amber-500/50 shadow-md backdrop-blur-md">
          <div className="flex items-center justify-center gap-2 flex-wrap text-center">
            <span className="text-sm sm:text-base font-black text-slate-100 drop-shadow-sm">
              من سيربح المليون في
            </span>
            <span className="text-sm sm:text-base md:text-xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-amber-400 to-yellow-300 drop-shadow-md">
              {subjectName}
            </span>
          </div>
        </div>

        {/* Active Section / Category Display Badge */}
        <div className="w-full max-w-xl mx-auto mb-2 px-3.5 py-1.5 rounded-lg bg-slate-900/90 border border-amber-500/40 shadow-sm flex items-center justify-between text-xs sm:text-sm">
          <div className="flex items-center gap-2 truncate">
            <Layers className="w-4 h-4 text-amber-400 flex-shrink-0" />
            <span className="text-amber-300 font-bold flex-shrink-0">القسم المعتمد:</span>
            <span className="font-black text-slate-100 truncate" title={activeCategoryLabel}>
              {activeCategoryLabel}
            </span>
          </div>

          <div className="flex items-center gap-2 flex-shrink-0 mr-2">
            <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-mono font-bold text-[11px] sm:text-xs border border-amber-500/30">
              {activeQuestionsCount} سؤالاً
            </span>
            <button
              onClick={() => onNavigate('setup')}
              className="text-xs font-bold text-sky-400 hover:text-sky-300 underline"
              title="تخصيص أو تغيير القسم من لوحة الإعداد"
            >
              تغيير ⚙️
            </button>
          </div>
        </div>

        {/* Team Avatars Banner */}
        <div className="flex items-center justify-center gap-2.5 mb-2 w-full max-w-md">
          <div className="flex-1 py-1 px-3 rounded-lg bg-gradient-to-r from-sky-950/70 via-sky-900/50 to-slate-900 border border-sky-500/50 flex items-center justify-center gap-1.5 backdrop-blur-sm shadow-sm">
            <div className="w-2 h-2 rounded-full bg-sky-400 animate-ping flex-shrink-0" />
            <span className="font-black text-sky-200 text-xs sm:text-sm truncate">
              {teamAName}
            </span>
          </div>

          <div className="text-transparent bg-clip-text bg-gradient-to-r from-amber-300 to-yellow-400 font-black text-xs sm:text-sm drop-shadow">
            VS
          </div>

          <div className="flex-1 py-1 px-3 rounded-lg bg-gradient-to-r from-pink-950/70 via-pink-900/50 to-slate-900 border border-pink-500/50 flex items-center justify-center gap-1.5 backdrop-blur-sm shadow-sm">
            <div className="w-2 h-2 rounded-full bg-pink-400 animate-ping flex-shrink-0" />
            <span className="font-black text-pink-200 text-xs sm:text-sm truncate">
              {teamBName}
            </span>
          </div>
        </div>

        {/* 2 Distinct Competition Mode Selection Cards */}
        <div className="w-full max-w-3xl sm:max-w-4xl mb-2 sm:mb-2.5">
          <div className="text-xs sm:text-sm font-bold text-amber-300/90 mb-1 flex items-center justify-center gap-1">
            <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400" />
            <span>اختر نوع السباق الذي ترغب في إقامته:</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3.5 text-right">
            
            {/* Mode 1: Classic Millionaire Quiz */}
            <div
              onClick={() => handleModeClick('classic')}
              className="p-3 sm:p-3.5 rounded-xl bg-gradient-to-b from-slate-900 via-game-navy to-slate-950 border border-amber-500/60 hover:border-amber-400 shadow-md hover:shadow-amber-500/20 cursor-pointer transition-all hover:scale-[1.01] active:scale-[0.99] group flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-1">
                  <div className="p-1 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-400 group-hover:scale-110 transition-transform">
                    <Trophy className="w-4 h-4 sm:w-5 sm:h-5" />
                  </div>
                  <span className="text-[10px] sm:text-xs font-black px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    النمط الكلاسيكي
                  </span>
                </div>
                <h4 className="font-black text-amber-200 text-xs sm:text-sm md:text-base mb-0.5">
                  1. سباق سيربح المليون الكلاسيكي
                </h4>
                <p className="text-[11px] sm:text-xs text-slate-300 leading-snug line-clamp-2">
                  سلم درجات تصاعدي حتى المليون، وسائل مساعدة كلاسيكية (50:50، تلميح المعلم، وقت إضافي، تصويت الجمهور)، وواجهة ذهبية.
                </p>
              </div>

              <div className="mt-2 pt-1 border-t border-slate-800 flex items-center justify-between text-xs sm:text-sm">
                <span className="font-bold text-amber-400 flex items-center gap-1">
                  <Play className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current" />
                  <span>بدء السباق الكلاسيكي</span>
                </span>
                <span className="text-[10px] sm:text-xs text-slate-400">15 درجة</span>
              </div>
            </div>

            {/* Mode 2: Live Interactive Quiz */}
            <div
              onClick={() => handleModeClick('kahoot')}
              className="p-3 sm:p-3.5 rounded-xl bg-gradient-to-b from-rose-950/40 via-slate-900 to-indigo-950/40 border border-rose-500/60 hover:border-rose-400 shadow-md hover:shadow-rose-500/20 cursor-pointer transition-all hover:scale-[1.01] active:scale-[0.99] group flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-1">
                  <div className="p-1 rounded-lg bg-rose-500/20 border border-rose-500/40 text-rose-400 group-hover:scale-110 transition-transform">
                    <Flame className="w-4 h-4 sm:w-5 sm:h-5 text-rose-400 animate-pulse" />
                  </div>
                  <span className="text-[10px] sm:text-xs font-black px-2 py-0.5 rounded-full bg-rose-600 text-white shadow-sm">
                    السباق التفاعلي المباشر
                  </span>
                </div>
                <h4 className="font-black text-rose-200 text-xs sm:text-sm md:text-base mb-0.5">
                  2. السباق التفاعلي المباشر
                </h4>
                <p className="text-[11px] sm:text-xs text-slate-300 leading-snug line-clamp-2">
                  مسح الباركود، تسجيل المتسابقين واختيار الفرق بالجوالات، الأشكال التفاعلية (🔺 🔷 🟡 🟩)، نقاط سرعة متدرجة وتجميع نقاط الفرق.
                </p>
              </div>

              <div className="mt-2 pt-1 border-t border-slate-800 flex items-center justify-between text-xs sm:text-sm">
                <span className="font-bold text-rose-300 flex items-center gap-1">
                  <Smartphone className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  <span>بدء السباق التفاعلي المباشر</span>
                </span>
                <span className="text-[10px] sm:text-xs text-amber-400 font-bold">⚡ سرعة + تجميع النقاط</span>
              </div>
            </div>

          </div>
        </div>

        {/* Secondary Actions (Setup & Customization) */}
        <div className="flex items-center justify-center gap-2 w-full max-w-sm mb-1.5">
          <button
            onClick={() => onNavigate('setup')}
            className="flex-1 py-2 px-3.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-amber-500/50 hover:border-amber-400 text-amber-300 hover:text-amber-200 font-bold text-xs sm:text-sm shadow-sm flex items-center justify-center gap-1.5 transition-all hover:scale-105 active:scale-95"
          >
            <Settings2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400" />
            <span>تخصيص وإعداد الأسئلة والمؤقت</span>
          </button>
        </div>

        {/* Sub Links (Question Bank & Rules) */}
        <div className="flex items-center justify-center gap-3.5 text-xs text-slate-400">
          <button
            onClick={() => onNavigate('bank')}
            className="flex items-center gap-1 hover:text-amber-300 transition-colors"
          >
            <Database className="w-3.5 h-3.5 text-amber-400" />
            <span>بنك الأسئلة ({totalQuestionsCount || 190} سؤالاً)</span>
          </button>

          <span className="text-slate-600">•</span>

          <button
            onClick={onOpenInstructions}
            className="flex items-center gap-1 hover:text-amber-300 transition-colors"
          >
            <BookOpen className="w-3.5 h-3.5 text-cyan-400" />
            <span>قواعد المسابقة والمساعدات</span>
          </button>
        </div>

      </div>

    </div>
  );
};

export default WelcomeScreen;

