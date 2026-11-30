import React from 'react';
import { TeamState, TeamId } from '../types';
import { CheckCircle2, XCircle, HelpCircle, Trophy, ArrowRightLeft, Sparkles } from 'lucide-react';

interface TeamDashboardProps {
  teamA: TeamState;
  teamB: TeamState;
  activeTeam: TeamId;
  totalGameQuestions: number;
  onSwitchTurn?: () => void;
  allowManualSwitch?: boolean;
}

export const TeamDashboard: React.FC<TeamDashboardProps> = ({
  teamA,
  teamB,
  activeTeam,
  totalGameQuestions,
  onSwitchTurn,
  allowManualSwitch = true,
}) => {
  const renderTeamCard = (team: TeamState, isTeamA: boolean) => {
    const isActive = activeTeam === team.id;
    
    // Accuracy calculation: Correct / (Correct + Incorrect) * 100
    const totalAnswered = team.correctCount + team.incorrectCount;
    const accuracy = totalAnswered > 0 ? Math.round((team.correctCount / totalAnswered) * 100) : 0;

    // Team progress calculation: Completed turns / total questions allocated
    const allocatedQuestions = Math.ceil(totalGameQuestions / 2) || 1;
    const teamProgress = Math.min(100, Math.round((team.attemptedCount / allocatedQuestions) * 100));

    const baseBorder = isTeamA ? 'border-sky-500/30' : 'border-pink-500/30';
    const activeBorder = isTeamA
      ? 'border-sky-400 ring-2 ring-sky-500/30 shadow-lg shadow-sky-500/20'
      : 'border-pink-400 ring-2 ring-pink-500/30 shadow-lg shadow-pink-500/20';

    const bgGradient = isTeamA
      ? 'bg-gradient-to-br from-slate-900/95 via-sky-950/30 to-slate-900/95'
      : 'bg-gradient-to-br from-slate-900/95 via-pink-950/30 to-slate-900/95';

    const accentTextColor = isTeamA ? 'text-sky-300' : 'text-pink-300';
    const progressFill = isTeamA ? 'bg-gradient-to-r from-sky-500 to-cyan-400' : 'bg-gradient-to-r from-pink-500 to-rose-400';

    return (
      <div
        className={`relative rounded-xl p-2 transition-all duration-300 border ${
          isActive ? activeBorder : baseBorder
        } ${bgGradient} backdrop-blur-md flex-1 min-w-[240px]`}
      >
        {/* Active Turn Floating Ribbon */}
        {isActive && (
          <div className="absolute -top-3 left-1/2 transform -translate-x-1/2 z-10">
            <span className={`inline-flex items-center gap-1 px-3 py-0.5 rounded-full text-xs font-black tracking-wide uppercase shadow-md ${
              isTeamA ? 'bg-sky-500 text-slate-950 shadow-sky-500/40' : 'bg-pink-500 text-white shadow-pink-500/40'
            } animate-bounce-soft`}>
              <Sparkles className="w-3 h-3 fill-current" />
              <span>الدور الحالي</span>
            </span>
          </div>
        )}

        {/* Card Header: Name & Score */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-800/80 pb-1.5 mb-1.5">
          <div className="flex items-center gap-2 min-w-0">
            <div className={`w-2.5 h-2.5 rounded-full ${isTeamA ? 'bg-sky-400' : 'bg-pink-400'} flex-shrink-0 shadow-sm`} />
            <h3 className={`font-black text-sm sm:text-base md:text-lg truncate tracking-tight ${accentTextColor}`}>
              {team.name}
            </h3>
          </div>

          <div className="flex items-center gap-1.5 flex-shrink-0">
            {team.streak && team.streak > 1 ? (
              <span className="text-xs font-black bg-amber-500/20 text-amber-300 border border-amber-500/50 px-2 py-0.5 rounded-full flex items-center gap-0.5 animate-pulse">
                <span>🔥</span>
                <span>x{team.streak}</span>
              </span>
            ) : null}
            <div className="flex items-center gap-1.5 bg-slate-950/90 px-2 py-0.5 rounded-lg border border-amber-500/40 shadow-inner">
              <Trophy className="w-4 h-4 text-amber-400" />
              <span className="text-base md:text-lg font-black text-amber-300 font-mono leading-none">
                {team.score.toLocaleString('ar-EG')}
              </span>
              <span className="text-xs text-amber-400 font-extrabold">ن</span>
            </div>
          </div>
        </div>

        {/* Live Counters Grid */}
        <div className="grid grid-cols-4 gap-1.5 mb-1.5 text-center">
          {/* Correct */}
          <div className="bg-emerald-950/50 border border-emerald-500/30 rounded-lg py-1 px-1 flex items-center justify-center gap-1.5 shadow-sm">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
            <span className="text-xs md:text-sm text-emerald-300 font-extrabold font-mono">صح: {team.correctCount}</span>
          </div>

          {/* Incorrect */}
          <div className="bg-rose-950/50 border border-rose-500/30 rounded-lg py-1 px-1 flex items-center justify-center gap-1.5 shadow-sm">
            <XCircle className="w-3.5 h-3.5 text-rose-400 flex-shrink-0" />
            <span className="text-xs md:text-sm text-rose-300 font-extrabold font-mono">خطأ: {team.incorrectCount}</span>
          </div>

          {/* Unanswered */}
          <div className="bg-amber-950/50 border border-amber-500/30 rounded-lg py-1 px-1 flex items-center justify-center gap-1.5 shadow-sm">
            <HelpCircle className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />
            <span className="text-xs md:text-sm text-amber-300 font-extrabold font-mono">فوات: {team.unansweredCount}</span>
          </div>

          {/* Total Attempted */}
          <div className="bg-slate-800/60 border border-slate-700/50 rounded-lg py-1 px-1 flex items-center justify-center gap-1.5 shadow-sm">
            <span className="text-xs md:text-sm text-slate-200 font-extrabold font-mono">كل: {team.attemptedCount}</span>
          </div>
        </div>

        {/* Compact Progress Bar */}
        <div className="flex items-center gap-2 text-xs md:text-sm text-slate-300 font-bold">
          <span className="flex-shrink-0">الدقة: <b className="text-white font-mono">{accuracy}%</b></span>
          <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden border border-slate-700/50">
            <div
              className={`h-full ${progressFill} transition-all duration-500`}
              style={{ width: `${teamProgress}%` }}
            />
          </div>
          <span className="flex-shrink-0">التقدم: <b className="text-white font-mono">{teamProgress}%</b></span>
        </div>

      </div>
    );
  };

  return (
    <div className="w-full flex items-center gap-2 md:gap-3">
      {renderTeamCard(teamA, true)}

      {/* Turn Switch Button */}
      {allowManualSwitch && onSwitchTurn && (
        <button
          onClick={onSwitchTurn}
          className="group flex flex-col items-center justify-center gap-1 px-3 py-1.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-amber-500/40 text-amber-300 hover:text-white shadow-sm hover:scale-105 active:scale-95 transition-all text-xs font-black flex-shrink-0"
          title="تبديل الدور يدوياً بين الفريقين"
        >
          <ArrowRightLeft className="w-4 h-4 text-amber-400 group-hover:rotate-180 transition-transform" />
          <span className="whitespace-nowrap">تبديل</span>
        </button>
      )}

      {renderTeamCard(teamB, false)}
    </div>
  );
};

export default TeamDashboard;
