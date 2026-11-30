import React, { useState, useEffect } from 'react';
import { Question, TeamState, TeamId } from '../types';
import { Award, Layers, Sparkles } from 'lucide-react';

interface QuestionCardProps {
  question: Question;
  questionNumber: number;
  totalQuestions: number;
  activeTeam: TeamState;
  onSelectOption: (index: number) => void;
  eliminatedOptionIndices: number[]; // From 50:50 lifeline
  selectedOptionIndex: number | null;
  revealedCorrectIndex: number | null; // For after answering
  isAnswerSubmitted: boolean;
  disabled: boolean;
  isInteractiveMode?: boolean;
  isKahootMode?: boolean;
}

const INTERACTIVE_OPTIONS = [
  { shape: '▲', label: 'أ', name: 'مثلث', baseBorder: 'border-rose-500/60', baseBg: 'bg-gradient-to-r from-rose-950/60 via-slate-900/90 to-slate-900/95', badgeBg: 'bg-rose-600 text-white border-rose-400 shadow-rose-600/40' },
  { shape: '◆', label: 'ب', name: 'معين', baseBorder: 'border-blue-500/60', baseBg: 'bg-gradient-to-r from-blue-950/60 via-slate-900/90 to-slate-900/95', badgeBg: 'bg-blue-600 text-white border-blue-400 shadow-blue-600/40' },
  { shape: '●', label: 'ج', name: 'دائرة', baseBorder: 'border-amber-500/60', baseBg: 'bg-gradient-to-r from-amber-950/60 via-slate-900/90 to-slate-900/95', badgeBg: 'bg-amber-500 text-slate-950 border-amber-300 shadow-amber-500/40' },
  { shape: '■', label: 'د', name: 'مربع', baseBorder: 'border-emerald-500/60', baseBg: 'bg-gradient-to-r from-emerald-950/60 via-slate-900/90 to-slate-900/95', badgeBg: 'bg-emerald-600 text-white border-emerald-400 shadow-emerald-600/40' },
];

const CLASSIC_OPTIONS = [
  { shape: '', label: 'أ', name: 'أ', baseBorder: 'border-amber-500/50', baseBg: 'bg-gradient-to-r from-slate-900 via-game-navy to-slate-950', badgeBg: 'bg-gradient-to-tr from-amber-600 to-yellow-400 text-slate-950 border-amber-300 shadow-amber-500/40' },
  { shape: '', label: 'ب', name: 'ب', baseBorder: 'border-amber-500/50', baseBg: 'bg-gradient-to-r from-slate-900 via-game-navy to-slate-950', badgeBg: 'bg-gradient-to-tr from-amber-600 to-yellow-400 text-slate-950 border-amber-300 shadow-amber-500/40' },
  { shape: '', label: 'ج', name: 'ج', baseBorder: 'border-amber-500/50', baseBg: 'bg-gradient-to-r from-slate-900 via-game-navy to-slate-950', badgeBg: 'bg-gradient-to-tr from-amber-600 to-yellow-400 text-slate-950 border-amber-300 shadow-amber-500/40' },
  { shape: '', label: 'د', name: 'د', baseBorder: 'border-amber-500/50', baseBg: 'bg-gradient-to-r from-slate-900 via-game-navy to-slate-950', badgeBg: 'bg-gradient-to-tr from-amber-600 to-yellow-400 text-slate-950 border-amber-300 shadow-amber-500/40' },
];

export const QuestionCard: React.FC<QuestionCardProps> = ({
  question,
  questionNumber,
  totalQuestions,
  activeTeam,
  onSelectOption,
  eliminatedOptionIndices,
  selectedOptionIndex,
  revealedCorrectIndex,
  isAnswerSubmitted,
  disabled,
  isInteractiveMode = true,
  isKahootMode,
}) => {
  const activeInteractive = isKahootMode !== undefined ? isKahootMode : isInteractiveMode;
  // Sequential glowing index cycling 0 -> 1 -> 2 -> 3 (أ -> ب -> ج -> د) during thinking
  const [activeGlowIndex, setActiveGlowIndex] = useState<number>(0);

  const isThinking = !isAnswerSubmitted && selectedOptionIndex === null && !disabled;

  useEffect(() => {
    if (!isThinking) return;

    const interval = setInterval(() => {
      setActiveGlowIndex((prev) => (prev + 1) % 4);
    }, 750); // Shifts smoothly through each option

    return () => clearInterval(interval);
  }, [isThinking]);
  const getDifficultyBadge = (diff: string) => {
    switch (diff) {
      case 'easy':
        return { label: 'مستوى سهل', color: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' };
      case 'medium':
        return { label: 'مستوى متوسط', color: 'bg-sky-500/20 text-sky-300 border-sky-500/40' };
      case 'hard':
        return { label: 'مستوى صعب', color: 'bg-amber-500/20 text-amber-300 border-amber-500/40' };
      case 'expert':
        return { label: 'مستوى خبير', color: 'bg-rose-500/20 text-rose-300 border-rose-500/40' };
      default:
        return { label: diff, color: 'bg-slate-500/20 text-slate-300 border-slate-500/40' };
    }
  };

  const diffBadge = getDifficultyBadge(question.difficulty);

  return (
    <div className="w-full flex flex-col gap-2 md:gap-2.5 select-none">
      
      {/* Active Team / Mode Banner */}
      <div className={`w-full py-1 px-3 rounded-xl flex items-center justify-between border backdrop-blur-md shadow-sm transition-all ${
        activeInteractive
          ? 'bg-gradient-to-r from-amber-950/70 via-slate-900 to-sky-950/70 border-amber-500/50 text-amber-200'
          : activeTeam.id === 'teamA'
          ? 'bg-sky-950/50 border-sky-500/50 text-sky-200'
          : 'bg-pink-950/50 border-pink-500/50 text-pink-200'
      }`}>
        <div className="flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 animate-spin text-amber-400" />
          {activeInteractive ? (
            <div className="flex items-center gap-1.5">
              <span className="text-xs md:text-sm font-black text-amber-300">
                ⚡ سباق تفاعلي مباشر:
              </span>
              <span className="text-xs md:text-sm font-bold text-slate-200">
                السؤال متاح لكلا الفريقين معاً (الأسرع يكسب فريقه أعلى النقاط)
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <span className="text-xs md:text-sm font-semibold">الدور على:</span>
              <span className="text-xs md:text-sm font-black underline decoration-amber-400 decoration-2 underline-offset-4">
                {activeTeam.name}
              </span>
              {activeTeam.streak && activeTeam.streak > 1 ? (
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 animate-pulse">
                  🔥 x{activeTeam.streak} متتالية!
                </span>
              ) : null}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-xs font-mono font-bold bg-slate-900/80 px-2.5 py-0.5 rounded-lg border border-slate-700">
            سؤال {questionNumber} من {totalQuestions}
          </span>
        </div>
      </div>

      {/* Question Box (Sleek, Prominent & Perfectly Fills Space) */}
      <div className="relative group">
        <div className="relative bg-gradient-to-b from-slate-900 via-game-navy to-slate-950 border-2 border-amber-500/80 rounded-2xl md:rounded-3xl p-3.5 sm:p-4 md:p-5 shadow-2xl text-center min-h-[105px] sm:min-h-[120px] md:min-h-[130px] flex flex-col justify-center items-center">
          
          {/* Metadata badges row */}
          <div className="flex flex-wrap items-center justify-center gap-2 mb-2 sm:mb-2.5">
            {/* Category */}
            <span className="px-3 py-0.5 sm:py-1 rounded-full text-xs sm:text-sm font-bold bg-slate-800/90 text-slate-200 border border-slate-700 flex items-center gap-1.5 shadow-sm">
              <Layers className="w-3.5 h-3.5 text-amber-400" />
              <span>{question.category}</span>
            </span>

            {/* Difficulty */}
            <span className={`px-3 py-0.5 sm:py-1 rounded-full text-xs sm:text-sm font-bold border shadow-sm ${diffBadge.color}`}>
              {diffBadge.label}
            </span>

            {/* Points / Speed badge */}
            <span className="px-3 py-0.5 sm:py-1 rounded-full text-xs sm:text-sm font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 flex items-center gap-1.5 shadow-sm">
              <Award className="w-3.5 h-3.5 text-amber-400" />
              <span>{activeInteractive ? 'حتى 1000 نقطة سرعة ⚡' : `${question.points} نقطة`}</span>
            </span>
          </div>

          {/* Question Text (Large, Clear & Prominent) */}
          <h2 
            dir="rtl"
            style={{ unicodeBidi: 'isolate' }}
            className="text-lg sm:text-2xl md:text-3xl font-black text-slate-100 leading-relaxed tracking-normal max-w-4xl mx-auto drop-shadow-md text-center"
          >
            {question.question}
          </h2>

        </div>
      </div>

      {/* Answer Options Grid (4 Buttons) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 md:gap-3 pt-0.5">
        {question.options.map((optionText, idx) => {
          const optConfig = activeInteractive ? INTERACTIVE_OPTIONS[idx] : CLASSIC_OPTIONS[idx];
          const isEliminated = eliminatedOptionIndices.includes(idx);
          const isSelected = selectedOptionIndex === idx;
          const isCorrect = revealedCorrectIndex === idx;
          const isWrongSelected = isSelected && revealedCorrectIndex !== null && revealedCorrectIndex !== idx;

          let btnStyle = `${optConfig.baseBg} ${optConfig.baseBorder} text-slate-100 hover:border-white hover:scale-[1.01] hover:shadow-lg cursor-pointer`;
          let letterBg = optConfig.badgeBg;

          const isCurrentlyGlowing = isThinking && !isEliminated && activeGlowIndex === idx;

          if (isEliminated) {
            btnStyle = 'opacity-20 cursor-not-allowed bg-slate-950 border-slate-800 text-slate-600 line-through';
            letterBg = 'bg-slate-900 text-slate-700 border-slate-800';
          } else if (isCorrect) {
            btnStyle = 'bg-emerald-950/95 border-emerald-400 text-emerald-100 ring-2 ring-emerald-500/50 shadow-xl shadow-emerald-500/30 font-bold animate-pulse scale-[1.02]';
            letterBg = 'bg-emerald-500 text-slate-950 border-emerald-400 shadow-emerald-500/50';
          } else if (isWrongSelected) {
            btnStyle = 'bg-rose-950/95 border-rose-500 text-rose-100 ring-2 ring-rose-500/50 shadow-xl shadow-rose-500/30 font-bold';
            letterBg = 'bg-rose-500 text-white border-rose-400 shadow-rose-500/50';
          } else if (isSelected) {
            btnStyle = 'bg-amber-950/90 border-amber-400 text-amber-100 ring-2 ring-amber-500/40 font-bold shadow-lg';
            letterBg = 'bg-amber-400 text-slate-950 border-amber-300';
          } else if (isCurrentlyGlowing) {
            btnStyle = `animate-thinking-glow text-amber-100 cursor-pointer scale-[1.015] ${optConfig.baseBorder}`;
            letterBg = `${optConfig.badgeBg} ring-2 ring-white/50 scale-105`;
          } else if (revealedCorrectIndex !== null && !isCorrect) {
            btnStyle = 'opacity-40 bg-slate-950 border-slate-800 text-slate-400';
          }

          return (
            <button
              key={idx}
              disabled={disabled || isEliminated || isAnswerSubmitted}
              onClick={() => onSelectOption(idx)}
              className={`relative flex items-center gap-3 py-2.5 px-3.5 sm:py-3 sm:px-4 md:py-3.5 md:px-5 rounded-xl md:rounded-2xl border-2 transition-all duration-200 text-right group ${btnStyle}`}
            >
              {/* Option Badge */}
              <div className={`h-9 px-2.5 sm:h-10 sm:px-3 rounded-xl flex items-center justify-center gap-1.5 font-black text-sm sm:text-base md:text-lg border shadow-sm flex-shrink-0 transition-transform ${letterBg}`}>
                {activeInteractive && optConfig.shape && (
                  <span className="text-sm sm:text-base font-black">{optConfig.shape}</span>
                )}
                <span className="text-xs sm:text-sm font-bold opacity-90">{optConfig.label}</span>
              </div>

              {/* Option Text */}
              <span 
                dir="rtl"
                style={{ unicodeBidi: 'isolate' }}
                className="text-sm sm:text-base md:text-lg font-bold flex-1 leading-snug text-right"
              >
                {optionText}
              </span>

              {/* Status Indicator Icon */}
              {isCorrect && (
                <span className="text-emerald-400 font-black text-lg md:text-xl px-0.5 animate-bounce">
                  ✓
                </span>
              )}
              {isWrongSelected && (
                <span className="text-rose-400 font-black text-lg md:text-xl px-0.5">
                  ✕
                </span>
              )}
            </button>
          );
        })}
      </div>

    </div>
  );
};
