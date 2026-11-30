import React, { useEffect, useState, useRef } from 'react';
import confetti from 'canvas-confetti';
import { CheckCircle2, XCircle, Clock, ArrowLeft, Trophy, Info, Award, Zap, Users } from 'lucide-react';
import { Question, TeamState, PlayerResponse } from '../types';

interface AnswerModalProps {
  isOpen: boolean;
  isCorrect: boolean;
  isTimeout: boolean;
  question: Question;
  selectedOptionIndex: number | null;
  pointsAwarded: number;
  activeTeam: TeamState;
  onNextQuestion: () => void;
  isLastQuestion: boolean;
  streak?: number;
  audienceVotes?: Record<number, number>;
  isInteractiveMode?: boolean;
  isKahootMode?: boolean;
  questionResponses?: PlayerResponse[];
  teamAName?: string;
  teamBName?: string;
  lastRemoteAnswerer?: string | null;
}

const SHAPES_CONFIG = [
  { shape: '▲', label: 'أ', bg: 'bg-rose-600 text-white border-rose-400', barColor: 'bg-rose-500' },
  { shape: '◆', label: 'ب', bg: 'bg-blue-600 text-white border-blue-400', barColor: 'bg-blue-500' },
  { shape: '●', label: 'ج', bg: 'bg-amber-500 text-slate-950 border-amber-300', barColor: 'bg-amber-400' },
  { shape: '■', label: 'د', bg: 'bg-emerald-600 text-white border-emerald-400', barColor: 'bg-emerald-500' },
];

export const AnswerModal: React.FC<AnswerModalProps> = ({
  isOpen,
  isCorrect,
  isTimeout,
  question,
  selectedOptionIndex,
  pointsAwarded,
  activeTeam,
  onNextQuestion,
  isLastQuestion,
  streak,
  audienceVotes,
  isInteractiveMode,
  isKahootMode = true,
  questionResponses = [],
  teamAName = 'فريق العباقرة',
  teamBName = 'فريق المبدعين',
  lastRemoteAnswerer,
}) => {
  const activeInteractive = isInteractiveMode !== undefined ? isInteractiveMode : isKahootMode;
  const [secondsRemaining, setSecondsRemaining] = useState<number>(3);
  const onNextQuestionRef = useRef(onNextQuestion);
  onNextQuestionRef.current = onNextQuestion;

  const hasMultiplayerResponses = questionResponses && questionResponses.length > 0;
  const correctResponses = questionResponses
    .filter((r) => r.isCorrect)
    .sort((a, b) => (a.rank || 99) - (b.rank || 99));

  const teamAPoints = questionResponses
    .filter((r) => r.teamId === 'teamA')
    .reduce((sum, r) => sum + (r.pointsEarned || 0), 0);

  const teamBPoints = questionResponses
    .filter((r) => r.teamId === 'teamB')
    .reduce((sum, r) => sum + (r.pointsEarned || 0), 0);

  // Auto transition after 3 seconds
  useEffect(() => {
    if (!isOpen) return;

    setSecondsRemaining(3);

    const interval = setInterval(() => {
      setSecondsRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          onNextQuestionRef.current();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && (isCorrect || correctResponses.length > 0)) {
      // Fire confetti burst!
      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#ffd700', '#10b981', '#38bdf8', '#f59e0b'],
      });
    }
  }, [isOpen, isCorrect, correctResponses.length]);

  if (!isOpen) return null;

  let title = 'إجابة صحيحة!';
  let titleColor = 'text-emerald-400';
  let borderColor = 'border-emerald-500/50';
  let glowColor = 'shadow-emerald-500/20';
  let Icon = CheckCircle2;

  if (isTimeout && !hasMultiplayerResponses) {
    title = 'انتهى الوقت!';
    titleColor = 'text-amber-400';
    borderColor = 'border-amber-500/50';
    glowColor = 'shadow-amber-500/20';
    Icon = Clock;
  } else if (!isCorrect && !hasMultiplayerResponses) {
    title = 'إجابة غير صحيحة!';
    titleColor = 'text-rose-400';
    borderColor = 'border-rose-500/50';
    glowColor = 'shadow-rose-500/20';
    Icon = XCircle;
  } else if (hasMultiplayerResponses) {
    title = correctResponses.length > 0 ? 'نتائج إجابات المتسابقين السريعة ⚡' : 'انتهى وقت السؤال';
    titleColor = correctResponses.length > 0 ? 'text-amber-300' : 'text-slate-300';
    borderColor = 'border-amber-500/50';
    glowColor = 'shadow-amber-500/20';
    Icon = Trophy;
  }

  const correctOptionText = question.options[question.correctAnswerIndex];
  const selectedOptionText = selectedOptionIndex !== null ? question.options[selectedOptionIndex] : null;

  const getRankBadge = (rank?: number) => {
    switch (rank) {
      case 1:
        return { label: 'الأول 🥇', bg: 'bg-amber-500 text-slate-950 font-black' };
      case 2:
        return { label: 'الثاني 🥈', bg: 'bg-slate-300 text-slate-950 font-black' };
      case 3:
        return { label: 'الثالث 🥉', bg: 'bg-amber-700 text-white font-black' };
      case 4:
        return { label: 'الرابع 🏅', bg: 'bg-sky-600 text-white font-bold' };
      default:
        return { label: `المركز ${rank || ''}`, bg: 'bg-slate-700 text-slate-200' };
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/85 backdrop-blur-md animate-fadeIn overflow-y-auto">
      <div className={`relative w-full max-w-2xl bg-gradient-to-b from-slate-900 via-game-navy to-slate-950 rounded-3xl border-2 ${borderColor} shadow-2xl ${glowColor} p-4 sm:p-6 select-none text-right overflow-hidden my-auto max-h-[95vh] flex flex-col justify-between`}>
        
        {/* Decorative background glow */}
        <div className="absolute top-0 right-1/2 transform translate-x-1/2 w-48 h-24 bg-gradient-to-b from-amber-500/10 to-transparent blur-2xl pointer-events-none" />

        {/* Header with Result Icon & Title */}
        <div className="flex flex-col items-center text-center mb-4">
          <div className="p-2.5 rounded-2xl bg-slate-800/80 border border-slate-700 mb-2 shadow-inner">
            <Icon className={`w-10 h-10 ${titleColor} animate-bounce-soft`} />
          </div>
          
          <h2 className={`text-xl md:text-2xl font-black ${titleColor} tracking-tight`}>
            {title}
          </h2>

          {/* Prominent Giant Contestant Name Banner */}
          {lastRemoteAnswerer && (
            <div className="mt-2.5 py-2 px-5 rounded-2xl bg-gradient-to-r from-amber-500/25 via-yellow-500/35 to-amber-500/25 border-2 border-amber-400 shadow-xl shadow-amber-500/25 flex items-center justify-center gap-3 animate-bounce-soft">
              <span className="text-2xl">🎓</span>
              <span className="text-sm font-bold text-slate-200">المتسابق المجيب:</span>
              <span className="text-xl md:text-3xl font-black text-amber-300 drop-shadow-[0_2px_8px_rgba(251,191,36,0.6)]">
                {lastRemoteAnswerer}
              </span>
            </div>
          )}

          {/* If Classic Mode: Points feedback for single active team */}
          {!hasMultiplayerResponses && (
            <div className="mt-2 flex items-center gap-2 bg-slate-950/60 px-4 py-1.5 rounded-full border border-slate-800 text-xs">
              <span className="text-slate-400 font-medium">الفريق:</span>
              <span className="font-bold text-slate-100">{activeTeam.name}</span>
              <span className="text-slate-600">|</span>
              <span className="font-mono font-bold text-amber-300">
                {pointsAwarded > 0 ? `+${pointsAwarded}` : pointsAwarded < 0 ? `${pointsAwarded}` : '0'} نقطة
              </span>
            </div>
          )}

          {/* Streak & Progression Feedback */}
          {streak && streak > 1 && (
            <div className="mt-1.5 text-xs font-black text-amber-300 bg-amber-950/80 px-3.5 py-0.5 rounded-full border border-amber-500/60 shadow-md shadow-amber-500/20 flex items-center gap-1.5 animate-pulse">
              <span>🔥 سلسلة إجابات متتالية: {streak} إجابات صحيحة متتالية!</span>
            </div>
          )}
        </div>

        {/* Multiplayer Speed Leaderboard for Interactive Mode */}
        {hasMultiplayerResponses && (
          <div className="mb-3 p-3 rounded-2xl bg-slate-950/80 border border-amber-500/40 shadow-inner">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2 mb-2">
              <span className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                <Trophy className="w-4 h-4 text-amber-400" />
                <span>ترتيب أسرع الإجابات الصحيحة ونقاط المتسابقين:</span>
              </span>
              <span className="text-[11px] font-bold text-slate-400">
                ({correctResponses.length} إجابة صحيحة)
              </span>
            </div>

            {/* List of correct contestants ranked by speed */}
            {correctResponses.length > 0 ? (
              <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1 custom-scrollbar">
                {correctResponses.map((r, i) => {
                  const rankInfo = getRankBadge(r.rank || (i + 1));
                  const isTeamA = r.teamId === 'teamA';
                  const isTeamB = r.teamId === 'teamB';
                  return (
                    <div
                      key={r.playerId + i}
                      className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded-md text-[10px] ${rankInfo.bg}`}>
                          {rankInfo.label}
                        </span>
                        <span className="text-sm md:text-base font-black text-amber-300 tracking-wide">{r.playerName}</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          isTeamA ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40' :
                          isTeamB ? 'bg-pink-500/20 text-pink-300 border border-pink-500/40' :
                          'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        }`}>
                          {isTeamA ? teamAName : isTeamB ? teamBName : 'الجمهور'}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-slate-400 font-mono">
                          {r.timeElapsedSeconds ? `${r.timeElapsedSeconds}ث` : ''}
                        </span>
                        <span className="font-mono font-black text-amber-300 text-sm bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-500/30">
                          +{r.pointsEarned} نقطة
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-3 text-center text-xs text-rose-300 font-bold bg-rose-950/40 rounded-xl border border-rose-500/30">
                لم يتم تسجيل أي إجابة صحيحة في هذا السؤال
              </div>
            )}

            {/* Summation of points added to each team */}
            <div className="mt-2.5 pt-2 border-t border-slate-800 grid grid-cols-2 gap-2 text-center text-xs">
              <div className="p-1.5 rounded-xl bg-sky-950/50 border border-sky-500/40">
                <span className="text-[10px] text-sky-300 font-bold block mb-0.5">مجموع نقاط {teamAName}:</span>
                <span className="text-sm font-black text-sky-200 font-mono">+{teamAPoints} نقطة</span>
              </div>
              <div className="p-1.5 rounded-xl bg-pink-950/50 border border-pink-500/40">
                <span className="text-[10px] text-pink-300 font-bold block mb-0.5">مجموع نقاط {teamBName}:</span>
                <span className="text-sm font-black text-pink-200 font-mono">+{teamBPoints} نقطة</span>
              </div>
            </div>
          </div>
        )}

        {/* Answer Breakdown */}
        <div className="space-y-2.5 mb-4">
          
          {/* Correct Answer Box */}
          <div className="p-3 rounded-2xl bg-emerald-950/40 border border-emerald-500/40 flex items-start gap-3">
            <div className={`h-8 px-2.5 rounded-xl ${SHAPES_CONFIG[question.correctAnswerIndex].bg} font-black flex items-center justify-center gap-1 text-sm flex-shrink-0 mt-0.5 shadow-sm`}>
              {activeInteractive && <span>{SHAPES_CONFIG[question.correctAnswerIndex].shape}</span>}
              <span>{SHAPES_CONFIG[question.correctAnswerIndex].label}</span>
            </div>
            <div>
              <span className="text-xs font-bold text-emerald-400 block mb-0.5">الإجابة الصحيحة:</span>
              <p className="text-sm md:text-base font-bold text-slate-100">{correctOptionText}</p>
            </div>
          </div>

          {/* Your Selected Answer if incorrect in single player */}
          {!hasMultiplayerResponses && !isCorrect && !isTimeout && selectedOptionIndex !== null && (
            <div className="p-3 rounded-2xl bg-rose-950/40 border border-rose-500/40 flex items-start gap-3">
              <div className={`h-8 px-2.5 rounded-xl ${SHAPES_CONFIG[selectedOptionIndex].bg} font-black flex items-center justify-center gap-1 text-sm flex-shrink-0 mt-0.5 shadow-sm`}>
                {activeInteractive && <span>{SHAPES_CONFIG[selectedOptionIndex].shape}</span>}
                <span>{SHAPES_CONFIG[selectedOptionIndex].label}</span>
              </div>
              <div>
                <span className="text-xs font-bold text-rose-400 block mb-0.5">إجابتكم المختارة:</span>
                <p className="text-sm md:text-base font-medium text-slate-300 line-through">{selectedOptionText}</p>
              </div>
            </div>
          )}

          {/* Participant Vote Distribution if Audience lifeline was used */}
          {audienceVotes && (audienceVotes[0] + audienceVotes[1] + audienceVotes[2] + audienceVotes[3] > 0) && (
            <div className="p-2.5 rounded-2xl bg-slate-900/80 border border-slate-700">
              <span className="text-[11px] font-bold text-slate-400 block mb-1.5 text-center">📊 إحصائية تصويت المشاركين</span>
              <div className="grid grid-cols-4 gap-2 text-center">
                {SHAPES_CONFIG.map((kShape, i) => {
                  const votes = audienceVotes[i] || 0;
                  const total = (audienceVotes[0] || 0) + (audienceVotes[1] || 0) + (audienceVotes[2] || 0) + (audienceVotes[3] || 0) || 1;
                  const pct = Math.round((votes / total) * 100);
                  const isCorrectChoice = question.correctAnswerIndex === i;
                  return (
                    <div key={i} className="flex flex-col items-center gap-1">
                      <div className="w-full bg-slate-800 rounded-lg h-10 flex flex-col justify-end p-1 relative overflow-hidden">
                        <div 
                          className={`w-full rounded-md transition-all duration-500 ${kShape.barColor} ${isCorrectChoice ? 'ring-2 ring-emerald-400' : 'opacity-80'}`}
                          style={{ height: `${Math.max(15, pct)}%` }}
                        />
                        <span className="absolute inset-0 flex items-center justify-center font-bold text-xs text-white drop-shadow">
                          {votes}
                        </span>
                      </div>
                      <span className={`text-[10px] font-bold ${kShape.bg} px-1.5 py-0.5 rounded-md`}>
                        {kShape.shape} {kShape.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Educational Explanation */}
          {question.explanation && (
            <div className="p-3 rounded-2xl bg-slate-900/80 border border-amber-500/30 text-xs text-slate-300 flex items-start gap-2.5">
              <Info className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
              <div className="leading-relaxed">
                <span className="font-bold text-amber-300 block mb-0.5">الشرح والتوضيح العلمي:</span>
                <p>{question.explanation}</p>
              </div>
            </div>
          )}

        </div>

        {/* Action Button: Next Question with Countdown and Manual Click */}
        <div className="flex flex-col items-center gap-1.5 pt-2 border-t border-slate-800">
          <button
            onClick={() => onNextQuestionRef.current()}
            className="w-full sm:w-auto px-8 py-2.5 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 font-black text-sm sm:text-base shadow-xl shadow-amber-500/20 flex items-center justify-center gap-2 transition-transform hover:scale-105 active:scale-95 cursor-pointer"
          >
            <span>{isLastQuestion ? 'عرض النتائج النهائية' : 'السؤال التالي'}</span>
            <span className="font-mono text-xs bg-slate-950/20 px-2 py-0.5 rounded-full font-black">
              ({secondsRemaining}ث)
            </span>
            <ArrowLeft className="w-4 h-4" />
          </button>
          
          <span className="text-[10px] text-slate-400 font-medium">
            * سيتم الانتقال تلقائياً خلال {secondsRemaining} ثوانٍ أو اضغط على الزر للمتابعة فوراً
          </span>
        </div>

      </div>
    </div>
  );
};

export default AnswerModal;
