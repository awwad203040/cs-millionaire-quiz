import React from 'react';
import { Scissors, Lightbulb, Clock, Users, Check, Lock } from 'lucide-react';
import { TeamState, GameSettings } from '../types';

interface LifelinesBarProps {
  activeTeam: TeamState;
  settings: GameSettings;
  onUseFiftyFifty: () => void;
  onUseTeacherHint: () => void;
  onUseExtraTime: () => void;
  onUseAudienceVote: () => void;
  disabled: boolean;
}

export const LifelinesBar: React.FC<LifelinesBarProps> = ({
  activeTeam,
  settings,
  onUseFiftyFifty,
  onUseTeacherHint,
  onUseExtraTime,
  onUseAudienceVote,
  disabled,
}) => {
  const { lifelines } = activeTeam;
  const { enabledLifelines } = settings;

  const lifelinesList = [
    {
      id: 'fiftyFifty',
      name: 'حذف إجابتين (50:50)',
      icon: Scissors,
      enabled: enabledLifelines.fiftyFifty,
      available: lifelines.fiftyFifty,
      onClick: onUseFiftyFifty,
      description: 'حذف خيارين خاطئين من الخيارات الأربعة',
    },
    {
      id: 'teacherHint',
      name: 'تلميح المعلم',
      icon: Lightbulb,
      enabled: enabledLifelines.teacherHint,
      available: lifelines.teacherHint,
      onClick: onUseTeacherHint,
      description: 'عرض إشارة توضيحية علمية دون كشف الجواب',
    },
    {
      id: 'extraTime',
      name: 'وقت إضافي (+15ث)',
      icon: Clock,
      enabled: enabledLifelines.extraTime,
      available: lifelines.extraTime,
      onClick: onUseExtraTime,
      description: 'إضافة 15 ثانية فورية لعداد الوقت',
    },
    {
      id: 'audienceVote',
      name: 'تصويت الجمهور',
      icon: Users,
      enabled: enabledLifelines.audienceVote,
      available: lifelines.audienceVote,
      onClick: onUseAudienceVote,
      description: 'استطلاع رأي قاعة الطلاب (محاكاة إحصائية)',
    },
  ];

  const visibleLifelines = lifelinesList.filter(l => l.enabled);
  if (visibleLifelines.length === 0) return null;

  return (
    <div className="w-full bg-slate-950/70 border border-slate-800 rounded-lg p-0.5 px-1.5 backdrop-blur-md select-none">
      <div className="flex flex-wrap items-center justify-between gap-1">
        
        {/* Title */}
        <div className="text-[9.5px] font-bold text-amber-400/90 flex items-center gap-1">
          <span>المساعدات ({activeTeam.name}):</span>
        </div>

        {/* Buttons List */}
        <div className="flex flex-wrap items-center gap-1">
          {visibleLifelines.map((item) => {
            const Icon = item.icon;
            const isUsable = item.available && !disabled;

            let btnClass = 'bg-slate-900 border-amber-500/40 text-amber-300 hover:border-amber-400 hover:bg-slate-800 shadow-sm';
            if (!item.available) {
              btnClass = 'bg-slate-950 border-slate-800 text-slate-600 cursor-not-allowed opacity-40 line-through';
            } else if (disabled) {
              btnClass = 'bg-slate-900/60 border-slate-800 text-slate-500 cursor-not-allowed';
            }

            return (
              <button
                key={item.id}
                disabled={!isUsable}
                onClick={item.onClick}
                className={`relative px-1.5 py-0.5 rounded-md border text-[9.5px] sm:text-[10px] font-bold flex items-center gap-1 transition-all duration-200 ${btnClass}`}
                title={item.available ? item.description : 'تم استخدام وسيلة المساعدة مسبقاً'}
              >
                <Icon className={`w-2.5 h-2.5 ${item.available ? 'text-amber-400' : 'text-slate-600'}`} />
                <span>{item.name}</span>

                {!item.available && (
                  <span className="text-[8px] bg-slate-800 text-slate-400 px-1 rounded font-sans">
                    تمت
                  </span>
                )}
              </button>
            );
          })}
        </div>

      </div>
    </div>
  );
};
