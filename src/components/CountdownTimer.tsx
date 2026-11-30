import React, { useEffect, useRef } from 'react';
import { Play, Pause, Plus, RotateCcw } from 'lucide-react';
import { soundService } from '../services/sound';

interface CountdownTimerProps {
  totalSeconds: number;
  timeLeft: number;
  isPaused: boolean;
  delayNotice?: string;
  onTick: (newTime: number) => void;
  onTimeout: () => void;
  onTogglePause: () => void;
  onAddSeconds: (seconds: number) => void;
  onResetTimer: () => void;
  allowTeacherControls?: boolean;
  tickingSoundEnabled?: boolean;
}

export const CountdownTimer: React.FC<CountdownTimerProps> = ({
  totalSeconds,
  timeLeft,
  isPaused,
  delayNotice,
  onTick,
  onTimeout,
  onTogglePause,
  onAddSeconds,
  onResetTimer,
  allowTeacherControls = true,
  tickingSoundEnabled = true,
}) => {
  const lastTimeRef = useRef<number>(timeLeft);
  const timeoutCalledRef = useRef<boolean>(false);
  const onTickRef = useRef(onTick);
  onTickRef.current = onTick;
  const onTimeoutRef = useRef(onTimeout);
  onTimeoutRef.current = onTimeout;

  useEffect(() => {
    lastTimeRef.current = timeLeft;
    if (timeLeft > 0) {
      timeoutCalledRef.current = false;
    }
  }, [timeLeft]);

  useEffect(() => {
    if (isPaused || timeLeft <= 0) return;

    const interval = setInterval(() => {
      const next = lastTimeRef.current - 1;
      if (next <= 0) {
        lastTimeRef.current = 0;
        onTickRef.current(0);
        if (!timeoutCalledRef.current) {
          timeoutCalledRef.current = true;
          soundService.playTimeout();
          onTimeoutRef.current();
        }
      } else {
        lastTimeRef.current = next;
        onTickRef.current(next);

        // Sound cues
        if (tickingSoundEnabled) {
          if (next <= 10) {
            soundService.playTick(true); // Urgent tick
          } else if (next <= 20) {
            soundService.playTick(false);
          }
        }
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [isPaused, tickingSoundEnabled]);

  // Color calculation
  const fraction = Math.max(0, Math.min(1, timeLeft / (totalSeconds || 60)));
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - fraction * circumference;

  let strokeColor = '#10b981'; // Green / Calm
  let textColor = 'text-emerald-400';
  let glowColor = 'rgba(16, 185, 129, 0.3)';

  if (timeLeft <= 10) {
    strokeColor = '#ef4444'; // Red / Urgent
    textColor = 'text-rose-500 animate-pulse';
    glowColor = 'rgba(239, 68, 68, 0.6)';
  } else if (timeLeft <= 20) {
    strokeColor = '#f59e0b'; // Amber / Warning
    textColor = 'text-amber-400';
    glowColor = 'rgba(245, 158, 11, 0.4)';
  }

  return (
    <div className="flex flex-col items-center justify-center select-none flex-shrink-0">
      <div className="relative w-12 h-12 md:w-14 md:h-14 flex items-center justify-center">
        
        {/* Glow backdrop */}
        <div 
          className="absolute inset-1 rounded-full transition-all duration-500 blur-sm pointer-events-none"
          style={{ backgroundColor: glowColor }}
        />

        {/* SVG Circle Progress */}
        <svg className="w-full h-full transform -rotate-90">
          {/* Background circle */}
          <circle
            cx="50%"
            cy="50%"
            r={radius}
            stroke="#1e293b"
            strokeWidth="4.5"
            fill="transparent"
          />
          {/* Progress circle */}
          <circle
            cx="50%"
            cy="50%"
            r={radius}
            stroke={strokeColor}
            strokeWidth="4.5"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            fill="transparent"
            className="transition-all duration-700 ease-linear"
          />
        </svg>

        {/* Center Time Display */}
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className={`text-base md:text-lg font-black font-mono tracking-tight ${textColor} transition-colors leading-none`}>
            {timeLeft}
          </span>
          <span className={`text-[7.5px] font-semibold uppercase mt-0.5 ${delayNotice ? 'text-amber-400 font-bold animate-pulse' : 'text-slate-400'}`}>
            {delayNotice || (isPaused ? 'موقّف' : 'ثانية')}
          </span>
        </div>

      </div>

      {/* Optional In-Place Teacher Quick Controls */}
      {allowTeacherControls && (
        <div className="flex items-center gap-0.5 mt-0.5 bg-slate-900/90 border border-slate-700/60 rounded-full px-1 py-0.5 shadow-sm">
          <button
            onClick={onTogglePause}
            className="p-0.5 rounded-full hover:bg-slate-800 text-slate-300 hover:text-white transition-colors"
            title={isPaused ? 'استئناف الوقت' : 'إيقاف مؤقت'}
          >
            {isPaused ? <Play className="w-3 h-3 text-emerald-400" /> : <Pause className="w-3 h-3 text-amber-400" />}
          </button>
          <button
            onClick={() => onAddSeconds(15)}
            className="px-1.5 py-0.25 rounded-full hover:bg-slate-800 text-slate-300 hover:text-amber-300 text-[10px] font-bold flex items-center gap-0.5 border border-slate-700 transition-colors"
            title="إضافة 15 ثانية للوقت"
          >
            <Plus className="w-2.5 h-2.5 text-amber-400" />
            <span>15ث</span>
          </button>
          <button
            onClick={onResetTimer}
            className="p-0.5 rounded-full hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition-colors"
            title="إعادة ضبط الوقت للبداية"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
        </div>
      )}
    </div>
  );
};
