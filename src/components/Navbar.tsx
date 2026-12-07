import React from 'react';
import { Volume2, VolumeX, Maximize2, Minimize2, BookOpen, Database, Settings2, ShieldCheck, Home, QrCode, FileText, Bot } from 'lucide-react';
import { ScreenState } from '../types';

interface NavbarProps {
  currentScreen: ScreenState;
  onNavigate: (screen: ScreenState) => void;
  masterSound: boolean;
  onToggleSound: () => void;
  onOpenTeacherDashboard?: () => void;
  onOpenInstructions: () => void;
  onOpenQrCode?: () => void;
  isGameActive: boolean;
  subjectName?: string;
  onOpenPdfUpload?: () => void;
  onOpenAiQuiz?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentScreen,
  onNavigate,
  masterSound,
  onToggleSound,
  onOpenTeacherDashboard,
  onOpenInstructions,
  onOpenQrCode,
  onOpenPdfUpload,
  onOpenAiQuiz,
  isGameActive,
  subjectName = 'الحاسب الآلي',
}) => {
  const [isFullscreen, setIsFullscreen] = React.useState(false);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
        setIsFullscreen(false);
      }
    }
  };

  const handleHomeClick = () => {
    if (isGameActive && currentScreen === 'game') {
      if (window.confirm('هل أنت متأكد من العودة للشاشة الرئيسية؟ سيتم إنهاء المسابقة الحالية.')) {
        onNavigate('welcome');
      }
    } else {
      onNavigate('welcome');
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-gradient-to-r from-slate-950 via-game-navy to-slate-950 border-b border-amber-500/30 shadow-md px-3 py-1 backdrop-blur-md flex-shrink-0">
      <div className="max-w-[1650px] mx-auto flex items-center justify-between">
        
        {/* Logo & Title */}
        <div 
          onClick={handleHomeClick}
          className="flex items-center gap-2 cursor-pointer group"
          title="العودة للشاشة الرئيسية"
        >
          <div className="flex items-center -space-x-2 space-x-reverse">
            <div className="w-8 h-8 md:w-9 md:h-9 rounded-full bg-gradient-to-tr from-sky-600 via-sky-400 to-amber-300 p-0.5 shadow-sm shadow-sky-500/30 overflow-hidden flex-shrink-0 bg-white">
              <img
                src="./school_logo.png"
                alt="شعار مدارس رؤية المستقبل"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="w-8 h-8 md:w-9 md:h-9 rounded-full bg-gradient-to-tr from-amber-600 via-amber-400 to-yellow-200 p-0.5 shadow-sm shadow-amber-500/30 overflow-hidden flex-shrink-0">
              <img
                src="./logo.jpg"
                alt="أ. مصطفى عواد"
                className="w-full h-full object-cover object-top rounded-full"
              />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <h1 className="text-sm md:text-base font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-amber-400 to-yellow-300 drop-shadow-sm leading-tight group-hover:brightness-110 transition-all">
                تحدي العباقرة
              </h1>
              <span className="text-xs md:text-sm font-bold text-amber-300">
                — قسم الحاسب الآلي
              </span>
              <span className="text-[11px] md:text-xs text-slate-300 font-medium">
                (إعداد: مصطفى عواد)
              </span>
            </div>
            <p className="text-[10px] text-amber-300/80 hidden sm:block">
              مسابقة من سيربح المليون في {subjectName} بين فريقين
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-1.5">
          
          {/* Quick Home button if not on welcome */}
          {currentScreen !== 'welcome' && (
            <button
              onClick={handleHomeClick}
              className="px-2 py-1 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-medium flex items-center gap-1 border border-slate-700 transition-colors"
              title="الشاشة الرئيسية"
            >
              <Home className="w-4 h-4 text-amber-400" />
              <span className="hidden md:inline">الرئيسية</span>
            </button>
          )}

          {/* Question Bank */}
          <button
            onClick={() => onNavigate('bank')}
            className={`px-2.5 py-1.5 rounded-lg text-xs md:text-sm font-medium flex items-center gap-1.5 border transition-colors ${
              currentScreen === 'bank'
                ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold shadow-md shadow-amber-500/30'
                : 'bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white border-slate-700'
            }`}
            title="بنك الأسئلة"
          >
            <Database className="w-4 h-4 text-amber-400" />
            <span className="hidden md:inline">بنك الأسئلة</span>
          </button>

          {/* PDF Questions Upload Button */}
          {onOpenPdfUpload && (
            <button
              onClick={onOpenPdfUpload}
              className="px-2.5 py-1.5 rounded-lg bg-purple-500/15 hover:bg-purple-500/25 text-purple-300 hover:text-white border border-purple-500/40 text-xs md:text-sm font-bold flex items-center gap-1.5 transition-all shadow-sm cursor-pointer"
              title="رفع ملف PDF واستبدال الأسئلة فوراً"
            >
              <FileText className="w-4 h-4 text-purple-400" />
              <span className="hidden sm:inline">رفع PDF 📥</span>
            </button>
          )}

          {/* AI Book-to-Quiz Generator Button */}
          {onOpenAiQuiz && (
            <button
              onClick={onOpenAiQuiz}
              className="px-2.5 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 hover:text-white border border-cyan-500/40 text-xs md:text-sm font-bold flex items-center gap-1.5 transition-all shadow-sm cursor-pointer"
              title="توليد أسئلة من كتاب بالذكاء الاصطناعي"
            >
              <Bot className="w-4 h-4 text-cyan-400" />
              <span className="hidden sm:inline">توليد بالذكاء ✨</span>
            </button>
          )}

          {/* Instructions */}
          <button
            onClick={onOpenInstructions}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white text-xs md:text-sm font-medium flex items-center gap-1.5 border border-slate-700 transition-colors"
            title="قواعد المسابقة"
          >
            <BookOpen className="w-4 h-4 text-cyan-400" />
            <span className="hidden md:inline">التعليمات</span>
          </button>

          {/* QR Code / Mobile Join Button */}
          {onOpenQrCode && (
            <button
              onClick={onOpenQrCode}
              className="px-2.5 py-1.5 rounded-lg bg-sky-500/10 hover:bg-sky-500/20 text-sky-300 border border-sky-500/40 text-xs md:text-sm font-semibold flex items-center gap-1.5 transition-all shadow-sm"
              title="عرض باركود انضمام الأجهزة اللوحية"
            >
              <QrCode className="w-4 h-4 text-sky-400" />
              <span className="hidden sm:inline">الباركود 📱</span>
            </button>
          )}

          {/* Teacher Dashboard Trigger (Always visible or in game) */}
          {onOpenTeacherDashboard && (
            <button
              onClick={onOpenTeacherDashboard}
              className="px-2.5 py-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/40 text-xs md:text-sm font-semibold flex items-center gap-1.5 transition-all shadow-sm"
              title="لوحة تحكم المعلم"
            >
              <ShieldCheck className="w-4 h-4 text-amber-400 animate-pulse" />
              <span>لوحة المعلم</span>
            </button>
          )}

          {/* Sound Toggle */}
          <button
            onClick={onToggleSound}
            className={`p-2 rounded-lg border transition-colors ${
              masterSound
                ? 'bg-emerald-950/60 text-emerald-400 border-emerald-500/40 hover:bg-emerald-900/60'
                : 'bg-rose-950/60 text-rose-400 border-rose-500/40 hover:bg-rose-900/60'
            }`}
            title={masterSound ? 'كتم الصوت' : 'تشغيل الصوت'}
          >
            {masterSound ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          {/* Fullscreen Toggle */}
          <button
            onClick={toggleFullscreen}
            className="p-2 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 transition-colors"
            title={isFullscreen ? 'الخروج من ملء الشاشة' : 'ملء الشاشة للعرض الصفي'}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>

      </div>
    </header>
  );
};
