import React, { useState, useEffect, useRef } from 'react';
import { Lock, KeyRound, Eye, EyeOff, AlertCircle, X, ShieldAlert } from 'lucide-react';
import { storageService, DEFAULT_PASSWORD } from '../services/storage';

interface PasswordModalProps {
  isOpen: boolean;
  onSuccess: () => void;
  onCancel: () => void;
  targetTitle?: string;
}

export const SETTINGS_PASSWORD = DEFAULT_PASSWORD;

export const PasswordModal: React.FC<PasswordModalProps> = ({
  isOpen,
  onSuccess,
  onCancel,
  targetTitle = 'إعدادات البرنامج',
}) => {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setPassword('');
      setError(false);
      setShowPassword(false);
      setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (storageService.verifyPassword(password)) {
      setError(false);
      onSuccess();
    } else {
      setError(true);
      setPassword('');
      inputRef.current?.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onCancel();
    }
  };

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-fadeIn select-none"
      onKeyDown={handleKeyDown}
    >
      <div className="relative w-full max-w-md bg-gradient-to-b from-slate-900 via-game-navy to-slate-950 rounded-3xl border-2 border-amber-500/60 shadow-2xl p-6 sm:p-8 text-right overflow-hidden shadow-amber-500/10">
        
        {/* Decorative Top Accent */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500" />

        {/* Close Button */}
        <button
          onClick={onCancel}
          className="absolute top-4 left-4 p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
          title="إلغاء"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header Icon */}
        <div className="flex flex-col items-center text-center mb-6 pt-2">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-amber-500/20 to-yellow-500/10 border-2 border-amber-400/50 flex items-center justify-center shadow-lg shadow-amber-500/20 mb-3">
            <Lock className="w-8 h-8 text-amber-400 animate-pulse" />
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-amber-400 to-yellow-300">
            الدخول إلى {targetTitle}
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 mt-1.5">
            يرجى إدخال كلمة المرور المخصصة للوصول إلى لوحة التحكم والتعديل
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <label className="block text-xs sm:text-sm font-bold text-amber-300/90 text-right">
              كلمة المرور
            </label>
            <div className="relative flex items-center">
              <KeyRound className="absolute right-3.5 w-5 h-5 text-slate-400 pointer-events-none" />
              <input
                ref={inputRef}
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError(false);
                }}
                placeholder="أدخل كلمة المرور..."
                className={`w-full py-3.5 pr-11 pl-11 rounded-xl bg-slate-950/80 border text-slate-100 placeholder-slate-500 text-center text-lg tracking-wider font-mono focus:outline-none transition-all ${
                  error 
                    ? 'border-rose-500 focus:border-rose-400 shadow-md shadow-rose-500/20 ring-1 ring-rose-500' 
                    : 'border-slate-700 focus:border-amber-400 focus:ring-1 focus:ring-amber-400'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute left-3 p-1 rounded-lg text-slate-400 hover:text-slate-200 transition-colors"
                title={showPassword ? 'إخفاء' : 'إظهار'}
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>

            {/* Error Message */}
            {error && (
              <div className="flex items-center gap-2 text-rose-400 text-xs sm:text-sm font-semibold mt-2 animate-shake justify-center">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>كلمة المرور غير صحيحة، يرجى المحاولة مرة أخرى!</span>
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-3 pt-2">
            <button
              type="submit"
              className="flex-1 py-3.5 px-4 rounded-xl bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 font-black text-sm sm:text-base shadow-lg shadow-amber-500/25 transition-all hover:scale-[1.02] active:scale-95 flex items-center justify-center gap-2"
            >
              <span>تأكيد الدخول</span>
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="py-3.5 px-5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white font-bold text-sm sm:text-base border border-slate-700 transition-all active:scale-95"
            >
              إلغاء
            </button>
          </div>
        </form>

      </div>
    </div>
  );
};
