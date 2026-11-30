import React, { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { 
  Trophy, RotateCcw, Settings, Download, CheckCircle2, 
  XCircle, HelpCircle, BarChart3, AlertOctagon, Sparkles 
} from 'lucide-react';
import { TeamState, AnswerHistoryRecord } from '../../types';
import { soundService } from '../../services/sound';

interface ResultsScreenProps {
  teamA: TeamState;
  teamB: TeamState;
  history: AnswerHistoryRecord[];
  totalQuestions: number;
  onRestartSameGame: () => void;
  onNewSetup: () => void;
}

export const ResultsScreen: React.FC<ResultsScreenProps> = ({
  teamA,
  teamB,
  history,
  totalQuestions,
  onRestartSameGame,
  onNewSetup,
}) => {
  const isTie = teamA.score === teamB.score;
  const winner = teamA.score > teamB.score ? teamA : teamB;
  const runnerUp = teamA.score > teamB.score ? teamB : teamA;

  useEffect(() => {
    soundService.playWinner();

    // Celebration confetti waves
    const end = Date.now() + 2.5 * 1000;
    const colors = ['#ffd700', '#38bdf8', '#ec4899', '#10b981'];

    (function frame() {
      confetti({
        particleCount: 4,
        angle: 60,
        spread: 55,
        origin: { x: 0 },
        colors: colors,
      });
      confetti({
        particleCount: 4,
        angle: 120,
        spread: 55,
        origin: { x: 1 },
        colors: colors,
      });

      if (Date.now() < end) {
        requestAnimationFrame(frame);
      }
    })();
  }, []);

  // Compute category statistics
  const categoryStats: Record<string, { total: number; correct: number }> = {};
  history.forEach(item => {
    if (!categoryStats[item.category]) {
      categoryStats[item.category] = { total: 0, correct: 0 };
    }
    categoryStats[item.category].total += 1;
    if (item.isCorrect) {
      categoryStats[item.category].correct += 1;
    }
  });

  // Find strongest category (highest accuracy with at least 1 correct)
  let bestCategory = '—';
  let bestPct = -1;
  Object.entries(categoryStats).forEach(([cat, stat]) => {
    const pct = Math.round((stat.correct / stat.total) * 100);
    if (pct > bestPct) {
      bestPct = pct;
      bestCategory = `${cat} (${pct}%)`;
    }
  });

  // Find questions with most errors
  const incorrectQuestions = history.filter(h => !h.isCorrect);

  const teamAAnswered = teamA.correctCount + teamA.incorrectCount;
  const teamBAnswered = teamB.correctCount + teamB.incorrectCount;
  const teamAAccuracy = teamAAnswered > 0 ? Math.round((teamA.correctCount / teamAAnswered) * 100) : 0;
  const teamBAccuracy = teamBAnswered > 0 ? Math.round((teamB.correctCount / teamBAnswered) * 100) : 0;

  const handleExportResults = () => {
    const reportData = {
      title: 'تقرير مسابقة تحدي العباقرة (مع تحياتي :مصطفى عواد) — من سيربح المليون في الحاسب',
      date: new Date().toLocaleString('ar-SA'),
      isTie,
      winner: isTie ? 'تعادل' : winner.name,
      teamA: {
        name: teamA.name,
        score: teamA.score,
        correct: teamA.correctCount,
        incorrect: teamA.incorrectCount,
        unanswered: teamA.unansweredCount,
        accuracy: `${teamAAccuracy}%`,
      },
      teamB: {
        name: teamB.name,
        score: teamB.score,
        correct: teamB.correctCount,
        incorrect: teamB.incorrectCount,
        unanswered: teamB.unansweredCount,
        accuracy: `${teamBAccuracy}%`,
      },
      strongestCategory: bestCategory,
      totalQuestionsPlayed: history.length,
      history,
    };

    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(reportData, null, 2));
    const a = document.createElement('a');
    a.href = dataStr;
    a.download = `quiz_competition_results_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  return (
    <div className="min-h-[calc(100vh-65px)] max-w-4xl mx-auto p-4 md:p-6 select-none animate-fadeIn text-right">
      
      {/* Winner Podium Section */}
      <div className="relative rounded-3xl bg-gradient-to-b from-slate-900 via-game-navy to-slate-950 border-2 border-amber-500/60 shadow-2xl p-6 md:p-8 text-center mb-8 overflow-hidden">
        
        {/* Animated 3-Step Podium */}
        <div className="flex items-end justify-center gap-3 sm:gap-6 mb-8 mt-2 pt-4 px-2">
          
          {/* 2nd Place (Silver) */}
          <div className="flex flex-col items-center flex-1 max-w-[170px] animate-fadeIn">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-slate-800 border-2 border-slate-400 flex items-center justify-center text-xl sm:text-2xl shadow-lg mb-2">
              🥈
            </div>
            <span className="text-xs sm:text-sm font-black text-slate-300 truncate w-full block mb-1">
              {runnerUp.name}
            </span>
            <span className="text-[11px] font-mono font-bold text-slate-400 mb-2">
              {runnerUp.score.toLocaleString('ar-EG')} نقطة
            </span>
            <div className="w-full h-24 sm:h-28 bg-gradient-to-t from-slate-800 to-slate-700 rounded-t-2xl border-t-4 border-slate-400 flex items-center justify-center shadow-lg">
              <span className="text-2xl sm:text-3xl font-black text-slate-300">2</span>
            </div>
          </div>

          {/* 1st Place (Gold Champion) */}
          <div className="flex flex-col items-center flex-1 max-w-[210px] animate-bounce-soft">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-gradient-to-tr from-amber-500 via-amber-300 to-yellow-200 p-1 shadow-2xl shadow-amber-500/50 mb-2">
              <div className="w-full h-full rounded-full bg-slate-950 flex items-center justify-center">
                <Trophy className="w-8 h-8 sm:w-10 sm:h-10 text-amber-400" />
              </div>
            </div>
            <span className="text-sm sm:text-base font-black text-amber-300 truncate w-full block mb-1">
              👑 {winner.name}
            </span>
            <span className="text-xs sm:text-sm font-mono font-black text-yellow-300 mb-2 bg-amber-950/60 px-3 py-0.5 rounded-full border border-amber-500/40">
              {winner.score.toLocaleString('ar-EG')} نقطة ⚡
            </span>
            <div className="w-full h-32 sm:h-40 bg-gradient-to-t from-amber-600 via-amber-500 to-yellow-400 rounded-t-2xl border-t-4 border-yellow-200 flex flex-col items-center justify-center shadow-2xl">
              <span className="text-4xl sm:text-5xl font-black text-slate-950 drop-shadow">1</span>
              <span className="text-[11px] font-black text-slate-950 uppercase tracking-widest mt-1">بطل التحدي</span>
            </div>
          </div>

          {/* 3rd Place (Bronze / Audience) */}
          <div className="flex flex-col items-center flex-1 max-w-[170px] animate-fadeIn">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-slate-800 border-2 border-amber-700 flex items-center justify-center text-xl sm:text-2xl shadow-lg mb-2">
              🥉
            </div>
            <span className="text-xs sm:text-sm font-black text-amber-600 truncate w-full block mb-1">
              الجمهور والمتفاعلون
            </span>
            <span className="text-[11px] font-mono font-bold text-amber-500 mb-2">
              تفاعل ومشاركة ممتازة
            </span>
            <div className="w-full h-16 sm:h-20 bg-gradient-to-t from-amber-950 to-amber-900 rounded-t-2xl border-t-4 border-amber-700 flex items-center justify-center shadow-lg">
              <span className="text-2xl sm:text-3xl font-black text-amber-400">3</span>
            </div>
          </div>

        </div>

        {isTie ? (
          <div>
            <span className="text-xs uppercase font-bold text-amber-400 tracking-widest block mb-1">
              نتيجة استثنائية مشرفة
            </span>
            <h2 className="text-3xl md:text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-amber-400 to-yellow-300">
              تعادل الفريقين العبقريين! 🤝
            </h2>
            <p className="text-sm text-slate-300 mt-2 font-medium">
              أداء مذهل وتنافس قوي انتهى بتعادل النتيجة بـ {teamA.score.toLocaleString('ar-EG')} نقطة لكل فريق!
            </p>
          </div>
        ) : (
          <div>
            <span className="text-xs uppercase font-bold text-amber-400 tracking-widest block mb-1 flex items-center justify-center gap-1.5">
              <Sparkles className="w-4 h-4 fill-amber-400" />
              <span>بطل مسابقة تحدي العباقرة (مع تحياتي :مصطفى عواد)</span>
            </span>
            <h2 className="text-3xl md:text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-amber-400 to-yellow-300 drop-shadow-md">
              فوز {winner.name} 🏆
            </h2>
            <p className="text-sm md:text-base text-amber-200/90 mt-2 font-bold">
              مبارك الفوز والتميز المستحق برصيد {winner.score.toLocaleString('ar-EG')} نقطة!
            </p>
          </div>
        )}

      </div>

      {/* Side-by-side Final Score Comparison */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        
        {/* Team A Card */}
        <div className={`p-5 rounded-3xl border shadow-xl ${
          !isTie && winner.id === 'teamA' 
            ? 'bg-sky-950/50 border-sky-400 ring-2 ring-sky-500/30' 
            : 'bg-slate-900/90 border-slate-700'
        }`}>
          <div className="flex items-center justify-between border-b border-slate-700/60 pb-3 mb-3">
            <h3 className="text-lg font-black text-sky-400 flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-sky-400" />
              <span>{teamA.name}</span>
            </h3>
            <span className="text-2xl font-black text-amber-300 font-mono">
              {teamA.score.toLocaleString('ar-EG')} <span className="text-xs">نقطة</span>
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center text-xs mb-3">
            <div className="bg-emerald-950/30 border border-emerald-500/20 p-2 rounded-xl">
              <span className="text-emerald-400 block font-bold">صحيحة</span>
              <span className="font-mono text-base font-black text-emerald-300">{teamA.correctCount}</span>
            </div>
            <div className="bg-rose-950/30 border border-rose-500/20 p-2 rounded-xl">
              <span className="text-rose-400 block font-bold">خاطئة</span>
              <span className="font-mono text-base font-black text-rose-300">{teamA.incorrectCount}</span>
            </div>
            <div className="bg-amber-950/30 border border-amber-500/20 p-2 rounded-xl">
              <span className="text-amber-400 block font-bold">فوات وقت</span>
              <span className="font-mono text-base font-black text-amber-300">{teamA.unansweredCount}</span>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs bg-slate-950/60 p-2.5 rounded-xl border border-slate-800">
            <span className="text-slate-400 font-medium">نسبة دقة الإجابات:</span>
            <span className="font-mono font-bold text-sky-300 text-sm">{teamAAccuracy}%</span>
          </div>
        </div>

        {/* Team B Card */}
        <div className={`p-5 rounded-3xl border shadow-xl ${
          !isTie && winner.id === 'teamB' 
            ? 'bg-pink-950/50 border-pink-400 ring-2 ring-pink-500/30' 
            : 'bg-slate-900/90 border-slate-700'
        }`}>
          <div className="flex items-center justify-between border-b border-slate-700/60 pb-3 mb-3">
            <h3 className="text-lg font-black text-pink-400 flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-pink-400" />
              <span>{teamB.name}</span>
            </h3>
            <span className="text-2xl font-black text-amber-300 font-mono">
              {teamB.score.toLocaleString('ar-EG')} <span className="text-xs">نقطة</span>
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center text-xs mb-3">
            <div className="bg-emerald-950/30 border border-emerald-500/20 p-2 rounded-xl">
              <span className="text-emerald-400 block font-bold">صحيحة</span>
              <span className="font-mono text-base font-black text-emerald-300">{teamB.correctCount}</span>
            </div>
            <div className="bg-rose-950/30 border border-rose-500/20 p-2 rounded-xl">
              <span className="text-rose-400 block font-bold">خاطئة</span>
              <span className="font-mono text-base font-black text-rose-300">{teamB.incorrectCount}</span>
            </div>
            <div className="bg-amber-950/30 border border-amber-500/20 p-2 rounded-xl">
              <span className="text-amber-400 block font-bold">فوات وقت</span>
              <span className="font-mono text-base font-black text-amber-300">{teamB.unansweredCount}</span>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs bg-slate-950/60 p-2.5 rounded-xl border border-slate-800">
            <span className="text-slate-400 font-medium">نسبة دقة الإجابات:</span>
            <span className="font-mono font-bold text-pink-300 text-sm">{teamBAccuracy}%</span>
          </div>
        </div>

      </div>

      {/* Classroom Insights & Error Analysis */}
      <div className="p-5 rounded-3xl bg-slate-900/90 border border-slate-700 shadow-xl mb-8 space-y-4">
        <h3 className="text-base font-black text-amber-300 flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-amber-400" />
          <span>التحليل التعليمي للمسابقة</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          
          <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800">
            <span className="text-slate-400 block mb-1">أقوى مجال معرفي في المسابقة:</span>
            <span className="text-base font-black text-emerald-400 font-sans">{bestCategory}</span>
          </div>

          <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800">
            <span className="text-slate-400 block mb-1">عدد الأسئلة التي تحتاج مراجعة صفية:</span>
            <span className="text-base font-black text-rose-400 font-mono">
              {incorrectQuestions.length} من {history.length} سؤالاً
            </span>
          </div>

        </div>

        {/* Incorrect Questions quick recap if any */}
        {incorrectQuestions.length > 0 && (
          <div className="pt-2 border-t border-slate-800">
            <span className="text-xs font-bold text-slate-300 block mb-2">
              عينة من الأسئلة التي تعثر فيها الطلاب للمراجعة:
            </span>
            <div className="space-y-1.5 max-h-40 overflow-y-auto custom-scrollbar">
              {incorrectQuestions.slice(0, 4).map((item, idx) => (
                <div key={idx} className="p-2 rounded-xl bg-slate-950/60 border border-slate-800 text-xs flex items-center justify-between">
                  <span className="text-slate-300 truncate max-w-[400px]">{item.questionText}</span>
                  <span className="text-amber-400 font-semibold">{item.category}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center justify-center gap-3">
        
        <button
          onClick={onRestartSameGame}
          className="px-6 py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm flex items-center gap-2 transition-transform hover:scale-105 active:scale-95 shadow-lg shadow-amber-500/20"
        >
          <RotateCcw className="w-4 h-4" />
          <span>إعادة التحدي بنفس الإعدادات</span>
        </button>

        <button
          onClick={onNewSetup}
          className="px-6 py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-bold text-sm flex items-center gap-2 border border-slate-700 transition-colors"
        >
          <Settings className="w-4 h-4 text-amber-400" />
          <span>إعداد مسابقة جديدة</span>
        </button>

        <button
          onClick={handleExportResults}
          className="px-6 py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-100 font-bold text-sm flex items-center gap-2 border border-slate-700 transition-colors"
        >
          <Download className="w-4 h-4 text-sky-400" />
          <span>تصدير تقرير النتائج (JSON)</span>
        </button>

      </div>

    </div>
  );
};
