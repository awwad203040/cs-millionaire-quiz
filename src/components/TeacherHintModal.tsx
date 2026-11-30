import React from 'react';
import { Lightbulb, X } from 'lucide-react';

interface TeacherHintModalProps {
  isOpen: boolean;
  onClose: () => void;
  hint: string;
  category: string;
}

export const TeacherHintModal: React.FC<TeacherHintModalProps> = ({
  isOpen,
  onClose,
  hint,
  category,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn">
      <div className="relative w-full max-w-md bg-gradient-to-b from-slate-900 via-game-navy to-slate-950 rounded-3xl border border-amber-500/50 shadow-2xl p-6 text-right select-none">
        
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 left-4 p-1.5 rounded-xl bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-2 mb-3 text-amber-400">
          <div className="p-2 rounded-xl bg-amber-500/20 border border-amber-500/40">
            <Lightbulb className="w-6 h-6 text-amber-400 animate-pulse" />
          </div>
          <div>
            <h3 className="text-lg font-black text-amber-300">تلميح المعلم التعليمي</h3>
            <span className="text-xs text-slate-400">مجال السؤال: {category}</span>
          </div>
        </div>

        {/* Hint Content */}
        <div className="p-4 rounded-2xl bg-amber-950/30 border border-amber-500/30 text-slate-200 text-sm leading-relaxed mb-6">
          <p className="font-semibold text-amber-200">
            {hint || 'فكّر في المفهوم الجوهري للوظيفة الأساسية للمصطلح، واربطه بما درسناه في الفصل!'}
          </p>
        </div>

        {/* Close button */}
        <div className="flex justify-center">
          <button
            onClick={onClose}
            className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm transition-colors shadow-md shadow-amber-500/20"
          >
            فهمت التلميح، شكرًا أستاذ!
          </button>
        </div>

      </div>
    </div>
  );
};
