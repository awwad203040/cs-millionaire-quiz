import React from 'react';
import { BookOpen, X, Trophy, Clock, Scissors, ShieldCheck, Users, Lightbulb } from 'lucide-react';

interface InstructionsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const InstructionsModal: React.FC<InstructionsModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn">
      <div className="relative w-full max-w-2xl bg-gradient-to-b from-slate-900 via-game-navy to-slate-950 rounded-3xl border border-amber-500/50 shadow-2xl p-6 md:p-8 text-right select-none max-h-[88vh] overflow-y-auto custom-scrollbar">
        
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 left-4 p-2 rounded-xl bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-3 border-b border-amber-500/20 pb-4 mb-6">
          <div className="p-2.5 rounded-2xl bg-amber-500/20 border border-amber-500/40">
            <BookOpen className="w-7 h-7 text-amber-400" />
          </div>
          <div>
            <h2 className="text-xl md:text-2xl font-black text-amber-300">دليل وقواعد مسابقة تحدي العباقرة (مع تحياتي :مصطفى عواد)</h2>
            <p className="text-xs text-amber-300/70">كل ما تحتاج لمعرفته لإدارة وتحدي من سيربح المليون في الحاسب</p>
          </div>
        </div>

        {/* Rules Content */}
        <div className="space-y-6 text-sm text-slate-300 leading-relaxed">
          
          {/* Rule 1: Two Teams */}
          <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-700">
            <h3 className="font-bold text-amber-300 text-base mb-1.5 flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-400" />
              <span>1. نظام التنافس بين الفريقين</span>
            </h3>
            <p>
              تجري المسابقة بين فريقين (فريق العباقرة وفريق المبدعين). يتناوب الفريقان على الإجابة تلقائياً سؤالاً بسؤال. 
              يُمنع الفريق غير النشط من اختيار الإجابة أثناء دور منافسه.
            </p>
          </div>

          {/* Rule 2: Timer */}
          <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-700">
            <h3 className="font-bold text-amber-300 text-base mb-1.5 flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-400" />
              <span>2. عداد الوقت (60 ثانية)</span>
            </h3>
            <p>
              لكل سؤال عداد تنازلي مدته 60 ثانية (قابلة للتعديل). يتغير لون العداد للبرتقالي عند آخر 20 ثانية، وللأحمر مع صوت دقات عند آخر 10 ثوانٍ. 
              عند انتهاء الوقت يُسجل السؤال "فوات إجابة" وينتقل الدور للفريق التالي.
            </p>
          </div>

          {/* Rule 3: Lifelines */}
          <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-700">
            <h3 className="font-bold text-amber-300 text-base mb-2 flex items-center gap-2">
              <Scissors className="w-4 h-4 text-amber-400" />
              <span>3. وسائل المساعدة (مرة واحدة لكل فريق)</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <div className="p-2 rounded-xl bg-slate-800/80 border border-slate-700">
                <span className="font-bold text-amber-400 block mb-0.5">✂️ حذف إجابتين (50:50)</span>
                <span>إزالة خيارين خاطئين ليتبقى خياران فقط.</span>
              </div>
              <div className="p-2 rounded-xl bg-slate-800/80 border border-slate-700">
                <span className="font-bold text-amber-400 block mb-0.5">💡 تلميح المعلم</span>
                <span>عرض إرشاد مفاهيمي ذكي من المعلم للوصول للحل.</span>
              </div>
              <div className="p-2 rounded-xl bg-slate-800/80 border border-slate-700">
                <span className="font-bold text-amber-400 block mb-0.5">⏰ وقت إضافي (+15 ثانية)</span>
                <span>إضافة 15 ثانية إضافية للتفكير في السؤال.</span>
              </div>
              <div className="p-2 rounded-xl bg-slate-800/80 border border-slate-700">
                <span className="font-bold text-amber-400 block mb-0.5">👥 تصويت الجمهور</span>
                <span>استطلاع إحصائي لآراء الفصل حول الخيارات.</span>
              </div>
            </div>
          </div>

          {/* Rule 4: Teacher Dashboard */}
          <div className="p-4 rounded-2xl bg-slate-900/80 border border-amber-500/30">
            <h3 className="font-bold text-amber-300 text-base mb-1.5 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-amber-400" />
              <span>4. صلاحيات المعلم والتحكيم المباشر</span>
            </h3>
            <p>
              يستطيع المعلم في أي لحظة الضغط على زر <strong className="text-amber-400">لوحة المعلم</strong> لإيقاف الوقت مؤقتاً، تبديل الأدوار يدوياً، تخطي أي سؤال، أو تعديل النقاط بالزيادة والنقصان وضمان نزاهة التنافس.
            </p>
          </div>

        </div>

        {/* Close Button */}
        <div className="mt-6 flex justify-center">
          <button
            onClick={onClose}
            className="px-8 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm transition-colors shadow-md shadow-amber-500/20"
          >
            جاهزون للتحدي!
          </button>
        </div>

      </div>
    </div>
  );
};
