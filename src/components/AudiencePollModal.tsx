import React from 'react';
import { Users, X, Signal } from 'lucide-react';

interface AudiencePollModalProps {
  isOpen: boolean;
  onClose: () => void;
  options: [string, string, string, string];
  correctIndex: number;
  realVotes?: Record<number, number>;
}

const OPTION_LETTERS = ['أ', 'ب', 'ج', 'د'];

export const AudiencePollModal: React.FC<AudiencePollModalProps> = ({
  isOpen,
  onClose,
  options,
  correctIndex,
  realVotes,
}) => {
  if (!isOpen) return null;

  // Calculate votes: either from real mobile/tablet votes or smart simulation
  let votes = [0, 0, 0, 0];
  let totalRealVotes = 0;
  let isLive = false;

  if (realVotes) {
    totalRealVotes = (realVotes[0] || 0) + (realVotes[1] || 0) + (realVotes[2] || 0) + (realVotes[3] || 0);
  }

  if (totalRealVotes > 0) {
    isLive = true;
    votes = [0, 1, 2, 3].map((idx) => {
      const count = realVotes?.[idx] || 0;
      return Math.round((count / totalRealVotes) * 100);
    });
  } else {
    // Generate realistic simulated votes favoring the correct answer
    const correctPct = 58;
    const remaining = 100 - correctPct;
    const p1 = Math.round(remaining * 0.45);
    const p2 = Math.round(remaining * 0.35);
    const p3 = remaining - p1 - p2;

    const otherPcts = [p1, p2, p3];
    let otherIdx = 0;
    votes = [0, 1, 2, 3].map((idx) => {
      if (idx === correctIndex) return correctPct;
      return otherPcts[otherIdx++];
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn">
      <div className="relative w-full max-w-lg bg-gradient-to-b from-slate-900 via-game-navy to-slate-950 rounded-3xl border border-amber-500/50 shadow-2xl p-6 text-right select-none">
        
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 left-4 p-1.5 rounded-xl bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2 text-amber-400">
            <Users className="w-5 h-5" />
            <h3 className="text-lg font-black">تصويت الجمهور والزملاء في القاعة</h3>
          </div>
          {isLive && (
            <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-bold animate-pulse">
              <Signal className="w-3.5 h-3.5 text-emerald-400" />
              <span>مباشر: {totalRealVotes} صوت</span>
            </div>
          )}
        </div>

        <p className="text-xs text-amber-300/70 mb-6">
          {isLive 
            ? `* يتم استقبال وتحديث التصويت مباشرة من جوالات الطلاب المتصلة بالباركود (${totalRealVotes} مشارك).`
            : '* تنبيه: هذه النتائج محاكاة إحصائية تعليمية لآراء الطلاب في القاعة (أو قم بمسح الباركود للتصويت الحي).'}
        </p>

        {/* Bar Chart */}
        <div className="space-y-4 mb-6">
          {options.map((opt, idx) => {
            const pct = votes[idx];
            const realCount = realVotes?.[idx] || 0;
            return (
              <div key={idx} className="space-y-1">
                <div className="flex justify-between items-center text-xs font-bold">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-md bg-slate-800 text-amber-400 flex items-center justify-center text-[11px] border border-slate-700">
                      {OPTION_LETTERS[idx]}
                    </span>
                    <span className="text-slate-200 truncate max-w-[280px]">{opt}</span>
                    {isLive && realCount > 0 && (
                      <span className="text-[10px] text-slate-400">({realCount} صوت)</span>
                    )}
                  </div>
                  <span className="font-mono text-amber-300 text-sm">{pct}%</span>
                </div>

                {/* Progress Bar */}
                <div className="w-full h-3 bg-slate-800/80 rounded-full overflow-hidden border border-slate-700">
                  <div
                    className={`h-full rounded-full transition-all duration-700 ${
                      idx === correctIndex 
                        ? 'bg-gradient-to-r from-emerald-500 to-emerald-400' 
                        : 'bg-gradient-to-r from-sky-600 to-blue-500'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Dismiss Button */}
        <div className="flex justify-center">
          <button
            onClick={onClose}
            className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm transition-colors shadow-md shadow-amber-500/20"
          >
            العودة للسؤال ومتابعة التحدي
          </button>
        </div>

      </div>
    </div>
  );
};
