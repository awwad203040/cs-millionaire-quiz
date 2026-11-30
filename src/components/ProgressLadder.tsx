import React, { useRef, useEffect } from 'react';
import { Shield, Check, Trophy, Sparkles, Star } from 'lucide-react';
import { TeamState, AnswerHistoryRecord } from '../types';

interface ProgressLadderProps {
  team: TeamState;
  isActiveTeam: boolean;
  totalTeamQuestions: number;
  teamHistory: AnswerHistoryRecord[];
  safeMilestones?: number[];
  colorTheme: 'sky' | 'pink';
  side: 'right' | 'left';
}

const MILLIONAIRE_15 = [
  '100', '200', '300', '500', '1,000',
  '2,000', '4,000', '8,000', '16,000', '32,000',
  '64,000', '125,000', '250,000', '500,000', '1,000,000'
];

export const ProgressLadder: React.FC<ProgressLadderProps> = ({
  team,
  isActiveTeam,
  totalTeamQuestions,
  teamHistory,
  safeMilestones = [],
  colorTheme,
  side,
}) => {
  const totalStages = Math.max(1, totalTeamQuestions);
  // Generate stages from top (stage totalStages) down to bottom (stage 1)
  const stages = Array.from({ length: totalStages }, (_, i) => totalStages - i);

  // The current active stage index for this team:
  // Determined by how many correct questions they have answered!
  // If team answered wrong, correctCount did NOT increase, so they STAY on the same stage!
  // Only when they answer correctly does correctCount increase, advancing them to the next stage!
  const currentStageIndex = Math.min(team.correctCount, totalStages - 1);
  const isLadderCompleted = team.correctCount >= totalStages;

  const activeRowRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to active or latest stage
  useEffect(() => {
    activeRowRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [currentStageIndex, isActiveTeam]);

  // Compute milestones if not provided or custom
  const milestones = safeMilestones.length > 0
    ? safeMilestones
    : totalStages <= 15
      ? [5, 10, totalStages]
      : [Math.round(totalStages * 0.33), Math.round(totalStages * 0.66), totalStages];

  // Colors based on theme
  const isSky = colorTheme === 'sky';
  const accentBorder = isSky ? 'border-sky-500/50' : 'border-pink-500/50';
  const glowShadow = isSky
    ? (isActiveTeam ? 'shadow-2xl shadow-sky-500/30 ring-2 ring-sky-400/50' : 'shadow-lg shadow-sky-500/10')
    : (isActiveTeam ? 'shadow-2xl shadow-pink-500/30 ring-2 ring-pink-400/50' : 'shadow-lg shadow-pink-500/10');

  const getPointsLabel = (stageIndex: number): string => {
    if (totalStages <= 15) {
      return MILLIONAIRE_15[Math.min(stageIndex, MILLIONAIRE_15.length - 1)];
    }
    if (stageIndex === totalStages - 1) return '1,000,000';
    const ratio = (stageIndex + 1) / totalStages;
    const value = Math.round(Math.pow(ratio, 2.2) * 10000) * 100;
    const clamped = Math.max((stageIndex + 1) * 100, value);
    return clamped >= 1000 ? clamped.toLocaleString('en-US') : `${clamped}`;
  };

  const progressPercent = totalStages > 0 ? Math.round((Math.min(team.correctCount, totalStages) / totalStages) * 100) : 0;

  return (
    <div className={`bg-gradient-to-b from-slate-950 via-game-navy to-slate-950 rounded-xl md:rounded-2xl p-1.5 md:p-2 border-2 transition-all duration-300 flex flex-col h-full min-h-[300px] max-h-[calc(100vh-170px)] w-full select-none overflow-hidden ${accentBorder} ${glowShadow}`}>
      
      {/* Header: Team Identity & Status */}
      <div className={`border-b pb-1.5 mb-1.5 ${isSky ? 'border-sky-500/30' : 'border-pink-500/30'}`}>
        <div className="flex items-center justify-between mb-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <div className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${isSky ? 'bg-sky-400' : 'bg-pink-400'} ${isActiveTeam ? 'animate-ping' : ''}`} />
            <h4 className={`font-black text-xs md:text-sm truncate ${isSky ? 'text-sky-300' : 'text-pink-300'}`}>
              سلم {team.name}
            </h4>
          </div>
          <span className={`text-[9px] md:text-[10px] font-black px-2 py-0.5 rounded-full flex-shrink-0 ${
            isActiveTeam
              ? (isSky ? 'bg-sky-500 text-slate-950 animate-pulse font-black' : 'bg-pink-500 text-white animate-pulse font-black')
              : 'bg-slate-800 text-slate-400'
          }`}>
            {isActiveTeam ? '🎯 دور الفريق' : '⏳ انتظار'}
          </span>
        </div>

        {/* Score & Progress Counters */}
        <div className="flex items-center justify-between text-[10px] md:text-[11px] font-bold text-slate-300 bg-slate-900/90 px-2 py-1 rounded-lg border border-slate-800">
          <span className="flex items-center gap-1">
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-amber-300 font-mono text-xs md:text-sm font-black">{team.score}</span> ن
          </span>
          <span className="text-slate-500">|</span>
          <span className="text-emerald-400 font-mono text-xs md:text-sm font-black" title="الدرجات المُنجزة">
            ✓ {team.correctCount} / {totalStages}
          </span>
        </div>
      </div>

      {/* Ladder Scroll Area */}
      <div className="flex-1 overflow-y-auto space-y-1 pr-0.5 custom-scrollbar">
        {stages.map((stageNum) => {
          const stageIndex = stageNum - 1; // 0-based
          const isPassed = stageIndex < team.correctCount;
          const isCurrentRung = !isLadderCompleted && stageIndex === currentStageIndex;
          const isCurrentActive = isActiveTeam && isCurrentRung;
          const isCurrentWaiting = !isActiveTeam && isCurrentRung;
          const isMilestone = milestones.includes(stageNum) || stageNum === totalStages;
          const isTopStage = stageNum === totalStages;

          const pointsLabel = getPointsLabel(stageIndex);

          // Check if this team's most recent answer was incorrect while standing on this stage
          const lastAttempt = teamHistory.length > 0 ? teamHistory[teamHistory.length - 1] : null;
          const hadFailedAttemptOnCurrent = isCurrentRung && lastAttempt && !lastAttempt.isCorrect;

          let rowClasses = 'bg-slate-900/50 text-slate-400 border-slate-800/80';
          let textColor = 'text-slate-300';

          if (isPassed) {
            rowClasses = 'bg-emerald-950/70 border-emerald-500/60 text-emerald-300 font-black shadow-sm';
            textColor = 'text-emerald-300';
          } else if (isCurrentActive) {
            rowClasses = isSky
              ? 'bg-gradient-to-r from-sky-500/35 via-sky-400/25 to-sky-500/35 border-sky-400 text-sky-100 font-black shadow-lg shadow-sky-500/40 animate-pulse ring-2 ring-sky-400/80'
              : 'bg-gradient-to-r from-pink-500/35 via-pink-400/25 to-pink-500/35 border-pink-400 text-pink-100 font-black shadow-lg shadow-pink-500/40 animate-pulse ring-2 ring-pink-400/80';
            textColor = isSky ? 'text-sky-100' : 'text-pink-100';
          } else if (isCurrentWaiting) {
            rowClasses = 'bg-slate-800/80 border-slate-600 text-amber-200 font-bold';
            textColor = 'text-amber-200';
          } else if (isMilestone) {
            rowClasses = 'bg-amber-950/40 border-amber-500/50 text-amber-300 font-black';
            textColor = 'text-amber-300';
          }

          return (
            <div
              key={stageNum}
              ref={(isCurrentActive || isCurrentWaiting) ? activeRowRef : undefined}
              className={`flex items-center justify-between px-2 py-1 rounded-lg border text-xs transition-all ${rowClasses}`}
            >
              {/* Stage Left: Stage Number, Milestones & Status Icons */}
              <div className="flex items-center gap-1.5 min-w-0">
                <span className={`w-5 text-center font-mono text-xs md:text-sm font-black ${
                  isCurrentActive 
                    ? (isSky ? 'text-sky-200' : 'text-pink-200')
                    : isPassed 
                      ? 'text-emerald-400'
                      : isMilestone ? 'text-amber-400' : 'text-slate-400'
                }`}>
                  {stageNum}
                </span>

                {isMilestone && (
                  <span title="محطة أمان" className="flex-shrink-0">
                    <Shield className="w-3.5 h-3.5 text-amber-400 fill-amber-400/20" />
                  </span>
                )}

                {isPassed && (
                  <span className="flex-shrink-0" title="تم اجتياز هذه الدرجة بنجاح">
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  </span>
                )}

                {hadFailedAttemptOnCurrent && (
                  <span className="text-[8px] px-1 py-0.5 rounded bg-rose-500/20 border border-rose-500/50 text-rose-300 font-bold flex-shrink-0" title="خطأ في المحاولة السابقة: يظل الفريق على نفس الدرجة حتى يجيب بشكل صحيح">
                    ثبات
                  </span>
                )}
              </div>

              {/* Stage Right: Prize Point Value (Enlarged Numbers) */}
              <div className="flex items-center gap-1 font-mono text-xs md:text-sm font-black flex-shrink-0">
                <span className={`${textColor} tracking-tight`}>
                  {pointsLabel}
                </span>
                {isTopStage && (
                  <span className="text-[8px] bg-gradient-to-r from-amber-500 to-yellow-300 text-slate-950 px-1 py-0.5 rounded font-sans font-black shadow-sm">
                    القمة 🏆
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer: Mini Progress Bar */}
      <div className={`mt-2 pt-1.5 border-t ${isSky ? 'border-sky-500/20' : 'border-pink-500/20'}`}>
        <div className="flex justify-between items-center text-[10px] md:text-xs text-slate-400 font-bold mb-1">
          <span>إنجاز الفريق</span>
          <span className={`font-mono font-black text-xs md:text-sm ${isSky ? 'text-sky-300' : 'text-pink-300'}`}>
            {progressPercent}%
          </span>
        </div>
        <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
          <div
            className={`h-full transition-all duration-500 ${
              isSky 
                ? 'bg-gradient-to-r from-sky-500 to-cyan-300' 
                : 'bg-gradient-to-r from-pink-500 to-rose-300'
            }`}
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

    </div>
  );
};

export default ProgressLadder;
