import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, X, Play, Pause, ArrowRightLeft, Clock, SkipForward, 
  RotateCcw, StopCircle, AlertTriangle, Layers, Edit3, Trash2, 
  Check, Plus, FolderPlus, Sparkles, CheckCircle2, BookOpen, Users,
  Lock, KeyRound, Eye, EyeOff, Bot, Globe, Cpu, Loader2 
} from 'lucide-react';
import { TeamState, TeamId, Question, AiConfig } from '../types';
import { storageService } from '../services/storage';
import { checkOllamaConnection, verifyGeminiApiKey } from '../services/aiQuizClient';
import { isCategoryMatching } from '../App';

interface TeacherDashboardProps {
  isOpen: boolean;
  onClose: () => void;
  isPaused?: boolean;
  onTogglePause?: () => void;
  activeTeamId?: TeamId;
  onSwitchTurn?: () => void;
  onAddSeconds?: (sec: number) => void;
  onResetTimer?: () => void;
  onSkipQuestion?: () => void;
  teamA: TeamState;
  teamB: TeamState;
  onAdjustScore?: (teamId: TeamId, delta: number) => void;
  onEndGameSafely?: () => void;
  categories: string[];
  questions: Question[];
  onUpdateCategories: (newCategories: string[]) => void;
  onUpdateQuestions?: (newQuestions: Question[]) => void;
  subjectName?: string;
  onUpdateSubjectName?: (name: string) => void;
  onUpdateTeamName?: (teamId: TeamId, newName: string) => void;
  onOpenAiQuizGenerator?: () => void;
  onOpenBulkDelete?: () => void;
}

export const TeacherDashboard: React.FC<TeacherDashboardProps> = ({
  isOpen,
  onClose,
  isPaused = false,
  onTogglePause,
  activeTeamId = 'teamA',
  onSwitchTurn,
  onAddSeconds,
  onResetTimer,
  onSkipQuestion,
  teamA,
  teamB,
  onAdjustScore,
  onEndGameSafely,
  categories = [],
  questions = [],
  onUpdateCategories,
  onUpdateQuestions,
  subjectName = 'الحاسب الآلي',
  onUpdateSubjectName,
  onUpdateTeamName,
  onOpenAiQuizGenerator,
  onOpenBulkDelete,
}) => {
  // Tabs: 'controls' | 'categories' | 'security' | 'ai'
  const [activeTab, setActiveTab] = useState<'controls' | 'categories' | 'security' | 'ai'>('controls');

  // AI settings state
  const [aiConfig, setAiConfig] = useState<AiConfig>(() => storageService.getAiConfig());
  const [showGeminiKey, setShowGeminiKey] = useState(false);
  const [ollamaModels, setOllamaModels] = useState<string[]>([]);
  const [aiTestMsg, setAiTestMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [isTestingAi, setIsTestingAi] = useState(false);

  // Password change state
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showOldPassword, setShowOldPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  // Subject Name State
  const [subjectInput, setSubjectInput] = useState(subjectName);

  // Team Names State
  const [isEditingTeamA, setIsEditingTeamA] = useState(false);
  const [teamANameInput, setTeamANameInput] = useState(teamA.name);

  const [isEditingTeamB, setIsEditingTeamB] = useState(false);
  const [teamBNameInput, setTeamBNameInput] = useState(teamB.name);

  // Category management state
  const [newCatName, setNewCatName] = useState('');
  const [editingCatIndex, setEditingCatIndex] = useState<number | null>(null);
  const [editingCatName, setEditingCatName] = useState('');
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  useEffect(() => {
    setSubjectInput(subjectName);
  }, [subjectName]);

  useEffect(() => {
    setTeamANameInput(teamA.name);
  }, [teamA.name]);

  useEffect(() => {
    setTeamBNameInput(teamB.name);
  }, [teamB.name]);

  if (!isOpen) return null;

  const handleEndGame = () => {
    if (window.confirm('هل أنت متأكد من رغبتك في إنهاء المسابقة الآن والانتقال للنتائج النهائية وتكريم الفائز؟')) {
      onEndGameSafely?.();
      onClose();
    }
  };

  const handleSkipQuestion = () => {
    if (window.confirm('هل تود تخطي هذا السؤال واستبداله بسؤال آخر دون احتساب خطأ على الفريق؟')) {
      onSkipQuestion?.();
      onClose();
    }
  };

  // Subject Name Saver
  const handleSaveSubject = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = subjectInput.trim();
    if (!trimmed) {
      setFeedbackMessage('لا يمكن أن يكون اسم المادة فارغاً');
      return;
    }
    onUpdateSubjectName?.(trimmed);
    setFeedbackMessage(`تم تحديث اسم المادة إلى "${trimmed}" بنجاح ✅`);
    setTimeout(() => setFeedbackMessage(null), 3500);
  };

  // Team Name Saver
  const handleSaveTeamName = (teamId: TeamId) => {
    if (teamId === 'teamA') {
      const trimmed = teamANameInput.trim();
      if (!trimmed) return;
      onUpdateTeamName?.('teamA', trimmed);
      setIsEditingTeamA(false);
      setFeedbackMessage(`تم تعديل اسم الفريق الأول إلى "${trimmed}" بنجاح ✅`);
    } else {
      const trimmed = teamBNameInput.trim();
      if (!trimmed) return;
      onUpdateTeamName?.('teamB', trimmed);
      setIsEditingTeamB(false);
      setFeedbackMessage(`تم تعديل اسم الفريق الثاني إلى "${trimmed}" بنجاح ✅`);
    }
    setTimeout(() => setFeedbackMessage(null), 3500);
  };

  // Categories actions
  const handleAddCategory = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = newCatName.trim();
    if (!trimmed) {
      setFeedbackMessage('يرجى كتابة اسم القسم أولاً');
      return;
    }
    if (categories.includes(trimmed)) {
      setFeedbackMessage('هذا القسم موجود بالفعل مسبقاً');
      return;
    }
    const updated = [...categories, trimmed];
    onUpdateCategories(updated);
    setNewCatName('');
    setFeedbackMessage(`تمت إضافة قسم "${trimmed}" بنجاح ✅`);
    setTimeout(() => setFeedbackMessage(null), 3500);
  };

  const handleStartEdit = (index: number, name: string) => {
    setEditingCatIndex(index);
    setEditingCatName(name);
  };

  const handleSaveEdit = (index: number) => {
    const oldName = categories[index];
    const trimmed = editingCatName.trim();
    if (!trimmed) {
      setFeedbackMessage('لا يمكن أن يكون اسم القسم فارغاً');
      return;
    }
    if (trimmed !== oldName && categories.includes(trimmed)) {
      setFeedbackMessage('يوجد قسم آخر بنفس هذا الاسم');
      return;
    }

    const updatedCategories = [...categories];
    updatedCategories[index] = trimmed;
    onUpdateCategories(updatedCategories);

    // Update questions matching oldName
    if (onUpdateQuestions && questions.length > 0 && trimmed !== oldName) {
      const updatedQuestions = questions.map((q) =>
        q.category === oldName ? { ...q, category: trimmed } : q
      );
      onUpdateQuestions(updatedQuestions);
    }

    setEditingCatIndex(null);
    setEditingCatName('');
    setFeedbackMessage(`تم تعديل اسم القسم إلى "${trimmed}" وتحديث أسئلته بنجاح ✅`);
    setTimeout(() => setFeedbackMessage(null), 3500);
  };

  const handleDeleteCategory = (catName: string) => {
    if (categories.length <= 1) {
      alert('يجب الإبقاء على قسم واحد على الأقل في البرنامج');
      return;
    }

    const count = questions.filter((q) => q.category === catName).length;
    let msg = `هل أنت متأكد من حذف قسم "${catName}"؟`;
    if (count > 0) {
      msg += `\nتنبيه: يحتوي هذا القسم على (${count}) أسئلة. سيتم نقل هذه الأسئلة إلى أول قسم متبقٍ تلقائياً لضمان عدم ضياعها.`;
    }

    if (window.confirm(msg)) {
      const updatedCategories = categories.filter((c) => c !== catName);
      onUpdateCategories(updatedCategories);

      if (onUpdateQuestions && count > 0) {
        const fallbackCat = updatedCategories[0];
        const updatedQuestions = questions.map((q) =>
          q.category === catName ? { ...q, category: fallbackCat } : q
        );
        onUpdateQuestions(updatedQuestions);
      }

      setFeedbackMessage(`تم حذف قسم "${catName}" بنجاح 🗑️`);
      setTimeout(() => setFeedbackMessage(null), 3500);
    }
  };

  // Change Password Action
  const handleChangePassword = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    // 1. Verify old password
    if (!oldPassword) {
      setPasswordError('يرجى إدخال كلمة المرور الحالية (القديمة) أولاً.');
      return;
    }

    if (!storageService.verifyPassword(oldPassword)) {
      setPasswordError('كلمة المرور الحالية (القديمة) غير صحيحة! يرجى التأكد وإعادة المحاولة.');
      return;
    }

    // 2. Validate new password
    const trimmedNew = newPassword.trim();
    if (!trimmedNew || trimmedNew.length < 4) {
      setPasswordError('يرجى كتابة كلمة مرور جديدة لا تقل عن 4 خانات (أحرف أو أرقام).');
      return;
    }

    // 3. Confirm matching
    if (trimmedNew !== confirmPassword.trim()) {
      setPasswordError('كلمة المرور الجديدة وتأكيدها غير متطابقين!');
      return;
    }

    // 4. Save new password
    storageService.savePassword(trimmedNew);
    setOldPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setPasswordSuccess('تم تغيير كلمة المرور بنجاح وحفظها! كلمة المرور الجديدة معتمدة الآن لكافة أقسام وإعدادات البرنامج ✅');
    setTimeout(() => setPasswordSuccess(null), 5000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn">
      <div className="relative w-full max-w-2xl bg-gradient-to-b from-slate-900 via-game-navy to-slate-950 rounded-3xl border-2 border-amber-500/60 shadow-2xl p-5 md:p-7 text-right select-none max-h-[90vh] overflow-y-auto custom-scrollbar">
        
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 left-4 p-2 rounded-xl bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-3 border-b border-amber-500/20 pb-4 mb-4">
          <div className="p-2.5 rounded-2xl bg-amber-500/20 border border-amber-500/40">
            <ShieldCheck className="w-7 h-7 text-amber-400" />
          </div>
          <div>
            <h2 className="text-xl md:text-2xl font-black text-amber-300">لوحة تحكم وإشراف المعلم</h2>
            <p className="text-xs text-amber-300/70">تعديل اسم المادة وأسماء الفرق، والتحكيم وإدارة الأقسام، وتغيير كلمة المرور</p>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center gap-2 mb-4 border-b border-slate-800 pb-3 flex-wrap">
          <button
            onClick={() => setActiveTab('controls')}
            className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-2 transition-all ${
              activeTab === 'controls'
                ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/30'
                : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>التحكم والمادة والفرق</span>
          </button>

          <button
            onClick={() => setActiveTab('categories')}
            className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-2 transition-all ${
              activeTab === 'categories'
                ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/30'
                : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>إدارة وتعديل الأقسام والوحدات ({categories.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('security')}
            className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-2 transition-all ${
              activeTab === 'security'
                ? 'bg-amber-500 text-slate-950 shadow-md shadow-amber-500/30'
                : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <KeyRound className="w-4 h-4" />
            <span>تغيير كلمة المرور 🔐</span>
          </button>

          <button
            onClick={() => {
              setAiConfig(storageService.getAiConfig());
              setAiTestMsg(null);
              setActiveTab('ai');
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-black flex items-center gap-2 transition-all ${
              activeTab === 'ai'
                ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/30'
                : 'bg-slate-800/80 text-cyan-300 hover:bg-slate-700'
            }`}
          >
            <Bot className="w-4 h-4" />
            <span>الذكاء الاصطناعي 🤖</span>
          </button>
        </div>

        {/* Feedback Message */}
        {feedbackMessage && (
          <div className="mb-4 p-3 rounded-xl bg-amber-500/20 border border-amber-500/50 text-amber-200 text-xs font-bold flex items-center gap-2 animate-fadeIn">
            <CheckCircle2 className="w-4 h-4 text-amber-400 flex-shrink-0" />
            <span>{feedbackMessage}</span>
          </div>
        )}

        {/* TAB 1: Live Game Controls, Subject Name, and Team Names */}
        {activeTab === 'controls' && (
          <div className="space-y-4">
            
            {/* 1. Subject Name Customization */}
            <div className="bg-slate-950/70 p-3.5 rounded-2xl border border-amber-500/40 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4 text-amber-400" />
                  <span>تعديل اسم المادة الدراسية للمسابقة:</span>
                </span>
                <span className="text-[11px] font-bold text-amber-400 bg-amber-500/10 px-2.5 py-0.5 rounded-lg border border-amber-500/30">
                  المادة الحالية: {subjectName}
                </span>
              </div>

              <form onSubmit={handleSaveSubject} className="flex items-center gap-2">
                <input
                  type="text"
                  value={subjectInput}
                  onChange={(e) => setSubjectInput(e.target.value)}
                  placeholder="مثال: الحاسب الآلي، الرياضيات، العلوم، التقنية الرقمية..."
                  className="flex-1 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-100 font-bold focus:outline-none focus:border-amber-400"
                />
                <button
                  type="submit"
                  className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-xs flex items-center gap-1 shadow-md transition-all flex-shrink-0"
                >
                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                  <span>حفظ اسم المادة</span>
                </button>
              </form>
            </div>

            {/* 2. Teams Names and Score Adjustments */}
            <div>
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-amber-400" />
                <span>إدارة الفرق وتعديل أسمائها ودرجاتها:</span>
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                
                {/* Team A Card */}
                <div className="p-3 rounded-2xl bg-slate-900/80 border border-sky-500/30 space-y-2">
                  <div className="flex items-center justify-between">
                    {isEditingTeamA ? (
                      <div className="flex items-center gap-1.5 flex-1 ml-2">
                        <input
                          type="text"
                          value={teamANameInput}
                          onChange={(e) => setTeamANameInput(e.target.value)}
                          className="flex-1 px-2 py-1 rounded-lg bg-slate-950 border border-sky-400 text-xs text-sky-200 font-bold focus:outline-none"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveTeamName('teamA')}
                          className="p-1 rounded-lg bg-emerald-500 text-slate-950 hover:bg-emerald-400"
                          title="حفظ"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTeamANameInput(teamA.name);
                            setIsEditingTeamA(false);
                          }}
                          className="p-1 rounded-lg bg-slate-800 text-slate-400 hover:text-white"
                          title="إلغاء"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-black text-sky-400 block">{teamA.name}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setTeamANameInput(teamA.name);
                            setIsEditingTeamA(true);
                          }}
                          className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-300 border border-slate-700"
                          title="تعديل اسم الفريق"
                        >
                          <Edit3 className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                    <span className="text-base font-black text-slate-100 font-mono">{teamA.score} نقطة</span>
                  </div>

                  {/* Score Adjustment Buttons */}
                  <div className="flex items-center justify-end gap-1.5 pt-1 border-t border-slate-800/80">
                    <span className="text-[10px] text-slate-400 ml-auto">تعديل النقاط:</span>
                    <button
                      onClick={() => onAdjustScore?.('teamA', 100)}
                      className="px-2 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 border border-emerald-500/30 font-bold text-xs"
                      title="+100 نقطة"
                    >
                      +100
                    </button>
                    <button
                      onClick={() => onAdjustScore?.('teamA', -100)}
                      className="px-2 py-1 rounded-lg bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 border border-rose-500/30 font-bold text-xs"
                      title="-100 نقطة"
                    >
                      -100
                    </button>
                  </div>
                </div>

                {/* Team B Card */}
                <div className="p-3 rounded-2xl bg-slate-900/80 border border-pink-500/30 space-y-2">
                  <div className="flex items-center justify-between">
                    {isEditingTeamB ? (
                      <div className="flex items-center gap-1.5 flex-1 ml-2">
                        <input
                          type="text"
                          value={teamBNameInput}
                          onChange={(e) => setTeamBNameInput(e.target.value)}
                          className="flex-1 px-2 py-1 rounded-lg bg-slate-950 border border-pink-400 text-xs text-pink-200 font-bold focus:outline-none"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveTeamName('teamB')}
                          className="p-1 rounded-lg bg-emerald-500 text-slate-950 hover:bg-emerald-400"
                          title="حفظ"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setTeamBNameInput(teamB.name);
                            setIsEditingTeamB(false);
                          }}
                          className="p-1 rounded-lg bg-slate-800 text-slate-400 hover:text-white"
                          title="إلغاء"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-black text-pink-400 block">{teamB.name}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setTeamBNameInput(teamB.name);
                            setIsEditingTeamB(true);
                          }}
                          className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-pink-300 border border-slate-700"
                          title="تعديل اسم الفريق"
                        >
                          <Edit3 className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                    <span className="text-base font-black text-slate-100 font-mono">{teamB.score} نقطة</span>
                  </div>

                  {/* Score Adjustment Buttons */}
                  <div className="flex items-center justify-end gap-1.5 pt-1 border-t border-slate-800/80">
                    <span className="text-[10px] text-slate-400 ml-auto">تعديل النقاط:</span>
                    <button
                      onClick={() => onAdjustScore?.('teamB', 100)}
                      className="px-2 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 border border-emerald-500/30 font-bold text-xs"
                      title="+100 نقطة"
                    >
                      +100
                    </button>
                    <button
                      onClick={() => onAdjustScore?.('teamB', -100)}
                      className="px-2 py-1 rounded-lg bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 border border-rose-500/30 font-bold text-xs"
                      title="-100 نقطة"
                    >
                      -100
                    </button>
                  </div>
                </div>

              </div>
            </div>

            {/* 3. Timer and Flow Controls */}
            {onTogglePause && (
              <div>
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">التحكم في التوقيت والجريان</h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  
                  {/* Pause / Resume */}
                  <button
                    onClick={onTogglePause}
                    className={`p-2.5 rounded-2xl border flex flex-col items-center justify-center gap-1 transition-all font-bold text-xs ${
                      isPaused
                        ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-300 hover:bg-emerald-900/60'
                        : 'bg-amber-950/60 border-amber-500/50 text-amber-300 hover:bg-amber-900/60'
                    }`}
                  >
                    {isPaused ? <Play className="w-4 h-4 text-emerald-400" /> : <Pause className="w-4 h-4 text-amber-400" />}
                    <span>{isPaused ? 'استئناف' : 'إيقاف مؤقت'}</span>
                  </button>

                  {/* Add +15 Seconds */}
                  <button
                    onClick={() => onAddSeconds?.(15)}
                    className="p-2.5 rounded-2xl border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-200 flex flex-col items-center justify-center gap-1 transition-all font-bold text-xs"
                  >
                    <Clock className="w-4 h-4 text-sky-400" />
                    <span>+15 ثانية</span>
                  </button>

                  {/* Add +30 Seconds */}
                  <button
                    onClick={() => onAddSeconds?.(30)}
                    className="p-2.5 rounded-2xl border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-200 flex flex-col items-center justify-center gap-1 transition-all font-bold text-xs"
                  >
                    <Clock className="w-4 h-4 text-cyan-400" />
                    <span>+30 ثانية</span>
                  </button>

                  {/* Reset Question Timer */}
                  <button
                    onClick={onResetTimer}
                    className="p-2.5 rounded-2xl border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-slate-200 flex flex-col items-center justify-center gap-1 transition-all font-bold text-xs"
                  >
                    <RotateCcw className="w-4 h-4 text-amber-400" />
                    <span>إعادة العداد</span>
                  </button>

                </div>
              </div>
            )}

            {/* 4. Turn & Question Actions */}
            {onSwitchTurn && (
              <div>
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">التحكيم وتبديل الأدوار</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  
                  {/* Switch Turn Manually */}
                  <button
                    onClick={onSwitchTurn}
                    className="p-3 rounded-2xl border border-sky-500/40 bg-sky-950/40 hover:bg-sky-900/40 text-sky-200 flex items-center justify-between transition-all font-bold text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <ArrowRightLeft className="w-4 h-4 text-sky-400" />
                      <div className="text-right">
                        <span className="block font-black text-xs">تبديل الدور للفريق الآخر</span>
                        <span className="text-[10px] text-sky-300/70">
                          الدور الحالي: {activeTeamId === 'teamA' ? teamA.name : teamB.name}
                        </span>
                      </div>
                    </div>
                    <span className="text-[11px] bg-sky-500 text-slate-950 font-black px-2 py-0.5 rounded-lg">تبديل</span>
                  </button>

                  {/* Skip Defective Question */}
                  <button
                    onClick={handleSkipQuestion}
                    className="p-3 rounded-2xl border border-amber-500/40 bg-amber-950/40 hover:bg-amber-900/40 text-amber-200 flex items-center justify-between transition-all font-bold text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <SkipForward className="w-4 h-4 text-amber-400" />
                      <div className="text-right">
                        <span className="block font-black text-xs">تخطي هذا السؤال</span>
                        <span className="text-[10px] text-amber-300/70">استبداله بسؤال آخر دون أثر على النتيجة</span>
                      </div>
                    </div>
                    <span className="text-[11px] bg-amber-500 text-slate-950 font-black px-2 py-0.5 rounded-lg">تخطي</span>
                  </button>

                </div>
              </div>
            )}

            {/* 5. End Game Safely */}
            {onEndGameSafely && (
              <div className="border-t border-slate-800 pt-3 flex items-center justify-between">
                <div className="flex items-center gap-2 text-rose-400 text-xs">
                  <AlertTriangle className="w-4 h-4" />
                  <span>إنهاء المسابقة قبل اكتمال الأسئلة</span>
                </div>

                <button
                  onClick={handleEndGame}
                  className="px-3.5 py-1.5 rounded-xl bg-rose-600/80 hover:bg-rose-600 text-white font-bold text-xs flex items-center gap-1.5 transition-colors shadow-md"
                >
                  <StopCircle className="w-4 h-4" />
                  <span>إنهاء واعتماد النتائج</span>
                </button>
              </div>
            )}

          </div>
        )}

        {/* TAB 2: Manage Categories and Units */}
        {activeTab === 'categories' && (
          <div className="space-y-4 animate-fadeIn">
            
            {/* Add Category Form */}
            <form onSubmit={handleAddCategory} className="bg-slate-950/70 p-3 rounded-2xl border border-amber-500/30 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-amber-300 flex items-center gap-1.5">
                  <FolderPlus className="w-4 h-4 text-amber-400" />
                  <span>إضافة قسم / وحدة دراسية جديدة:</span>
                </span>
                <span className="text-[11px] text-slate-400">
                  إجمالي الأقسام الحالية: {categories.length}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="مثال: الذكاء الاصطناعي، الأمن السيبراني، قواعد البيانات..."
                  className="flex-1 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-200 text-xs focus:outline-none focus:border-amber-400"
                />
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-xs flex items-center gap-1.5 transition-all shadow-md flex-shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>إضافة القسم</span>
                </button>
              </div>
            </form>

            {/* Categories List */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  قائمة الأقسام الحالية (تعديل الأسماء أو الحذف):
                </h4>
                {onOpenBulkDelete && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenBulkDelete();
                    }}
                    className="px-3 py-1.5 rounded-xl bg-rose-950/60 hover:bg-rose-900/70 text-rose-200 border border-rose-500/40 text-xs font-bold flex items-center gap-1.5 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                    <span>حذف جميع الأسئلة أو الأقسام 🗑️</span>
                  </button>
                )}
              </div>

              <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1 custom-scrollbar">
                {categories.map((cat, index) => {
                  const qCount = questions.filter((q) => isCategoryMatching(q.category, cat)).length;
                  const isEditing = editingCatIndex === index;

                  return (
                    <div
                      key={index}
                      className="p-2.5 rounded-2xl bg-slate-900/90 border border-slate-800 hover:border-slate-700 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 transition-all"
                    >
                      {/* Name / Edit input */}
                      {isEditing ? (
                        <div className="flex-1 flex items-center gap-2">
                          <input
                            type="text"
                            value={editingCatName}
                            onChange={(e) => setEditingCatName(e.target.value)}
                            className="flex-1 px-3 py-1 rounded-lg bg-slate-950 border border-amber-400 text-xs text-amber-200 focus:outline-none font-bold"
                            autoFocus
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveEdit(index)}
                            className="p-1.5 rounded-lg bg-emerald-500 text-slate-950 hover:bg-emerald-400 transition-colors"
                            title="حفظ التعديل"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCatIndex(null);
                              setEditingCatName('');
                            }}
                            className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white transition-colors"
                            title="إلغاء"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2.5">
                          <span className="w-6 h-6 rounded-lg bg-amber-500/20 text-amber-300 text-xs font-black flex items-center justify-center border border-amber-500/30">
                            {index + 1}
                          </span>
                          <div>
                            <span className="font-bold text-slate-100 text-xs md:text-sm block">
                              {cat}
                            </span>
                            <span className="text-[11px] text-slate-400">
                              يحتوي على: <span className="font-bold text-amber-300 font-mono">{qCount}</span> أسئلة
                            </span>
                          </div>
                        </div>
                      )}

                      {/* Action buttons */}
                      {!isEditing && (
                        <div className="flex items-center gap-1.5 self-end sm:self-center">
                          <button
                            type="button"
                            onClick={() => handleStartEdit(index, cat)}
                            className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-300 hover:text-sky-200 text-xs font-bold flex items-center gap-1 border border-slate-700 transition-colors"
                            title="تعديل اسم القسم وتحديث كافة أسئلته المرتبطة"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>تعديل الاسم</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteCategory(cat)}
                            className="px-2.5 py-1 rounded-lg bg-rose-950/40 hover:bg-rose-900/50 text-rose-300 text-xs font-bold flex items-center gap-1 border border-rose-500/30 transition-colors"
                            title="حذف هذا القسم"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>حذف</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800 text-[11px] text-slate-400 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400 flex-shrink-0" />
              <span>
                ملاحظة: عند تعديل اسم أي قسم يتم تحديث تصنيف كافة الأسئلة التابعة له في بنك الأسئلة تلقائياً وفوراً مع الحفاظ على كل الإعدادات.
              </span>
            </div>

          </div>
        )}

        {/* TAB 3: Change Password & Security */}
        {activeTab === 'security' && (
          <div className="space-y-4 animate-fadeIn">
            {/* Header / Info Box */}
            <div className="p-4 rounded-2xl bg-slate-950/70 border border-amber-500/40 space-y-2">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30">
                  <Lock className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-amber-300">
                    تغيير كلمة مرور الإدارة والتحكم:
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    كلمة المرور هذه تحمي: بنك الأسئلة، إعدادات المسابقة، لوحة المعلم، ورفع واستيراد ملفات الأسئلة PDF.
                  </p>
                </div>
              </div>
            </div>

            {/* Error Message */}
            {passwordError && (
              <div className="p-3.5 rounded-2xl bg-rose-950/60 border border-rose-500/50 text-rose-200 text-xs font-bold flex items-center gap-2 animate-fadeIn">
                <AlertTriangle className="w-4 h-4 text-rose-400 flex-shrink-0" />
                <span>{passwordError}</span>
              </div>
            )}

            {/* Success Message */}
            {passwordSuccess && (
              <div className="p-3.5 rounded-2xl bg-emerald-950/60 border border-emerald-500/50 text-emerald-200 text-xs font-bold flex items-center gap-2 animate-fadeIn">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                <span>{passwordSuccess}</span>
              </div>
            )}

            {/* Change Password Form */}
            <form onSubmit={handleChangePassword} className="space-y-3.5 bg-slate-900/80 p-4 sm:p-5 rounded-2xl border border-slate-800">
              {/* Old Password */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300 flex items-center justify-between">
                  <span>1. كلمة المرور الحالية (القديمة):</span>
                  <span className="text-[10px] text-slate-400 font-mono">(الافتراضية: 9852002589)</span>
                </label>
                <div className="relative">
                  <input
                    type={showOldPassword ? 'text' : 'password'}
                    value={oldPassword}
                    onChange={(e) => setOldPassword(e.target.value)}
                    placeholder="أدخل كلمة المرور الحالية..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs font-bold text-slate-100 outline-none focus:border-amber-400 pl-10"
                    dir="ltr"
                  />
                  <button
                    type="button"
                    onClick={() => setShowOldPassword(!showOldPassword)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-amber-400 transition-colors"
                  >
                    {showOldPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* New Password */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300">
                  2. كلمة المرور الجديدة:
                </label>
                <div className="relative">
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="أدخل كلمة المرور الجديدة (4 خانات على الأقل)..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs font-bold text-slate-100 outline-none focus:border-amber-400 pl-10"
                    dir="ltr"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-amber-400 transition-colors"
                  >
                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Confirm New Password */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300">
                  3. تأكيد كلمة المرور الجديدة:
                </label>
                <div className="relative">
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="أعد كتابة كلمة المرور الجديدة للتأكيد..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs font-bold text-slate-100 outline-none focus:border-amber-400 pl-10"
                    dir="ltr"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-amber-400 transition-colors"
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Submit Button */}
              <div className="pt-2">
                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 via-amber-600 to-amber-500 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 transition-all hover:scale-[1.01] active:scale-[0.99] cursor-pointer"
                >
                  <Check className="w-4 h-4 stroke-[3]" />
                  <span>تأكيد وحفظ كلمة المرور الجديدة</span>
                </button>
              </div>
            </form>

            <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800 text-[11px] text-slate-400 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400 flex-shrink-0" />
              <span>
                ملاحظة: سيتم تطبيق كلمة المرور الجديدة فوراً وستحتاج لإدخالها عند الدخول إلى بنك الأسئلة أو الإعدادات أو لوحة المعلم لاحقاً.
              </span>
            </div>
          </div>
        )}

        {/* TAB 4: AI Settings (Gemini API + Ollama Offline) */}
        {activeTab === 'ai' && (
          <div className="space-y-4 animate-fadeIn">
            <div className="p-4 rounded-2xl bg-slate-950/70 border border-cyan-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                  <Bot className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-cyan-300">
                    إعدادات الذكاء الاصطناعي لتوليد الأسئلة من الكتب
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    يتم حفظ مفتاح Gemini وإعدادات Ollama محلياً على جهازك فقط.
                  </p>
                </div>
              </div>

              {onOpenAiQuizGenerator && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAiQuizGenerator();
                  }}
                  className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white font-black text-xs flex items-center gap-1.5 shadow-md"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>فتح أداة توليد الأسئلة ✨</span>
                </button>
              )}
            </div>

            <div className="space-y-3.5 bg-slate-900/80 p-4 rounded-2xl border border-slate-800">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300 block">الوضع الافتراضي المفضل:</label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const next = { ...aiConfig, provider: 'local_builtin' as const };
                      setAiConfig(next);
                      storageService.saveAiConfig(next);
                    }}
                    className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 ${
                      aiConfig.provider === 'local_builtin'
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>محلي مدمج ⚡</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = { ...aiConfig, provider: 'gemini' as const };
                      setAiConfig(next);
                      storageService.saveAiConfig(next);
                    }}
                    className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 ${
                      aiConfig.provider === 'gemini'
                        ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                        : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    <Globe className="w-4 h-4" />
                    <span>Gemini API (سحابي)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = { ...aiConfig, provider: 'ollama' as const };
                      setAiConfig(next);
                      storageService.saveAiConfig(next);
                    }}
                    className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 ${
                      aiConfig.provider === 'ollama'
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                        : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    <Cpu className="w-4 h-4" />
                    <span>Ollama (محلي أوفلاين)</span>
                  </button>
                </div>
              </div>

              {/* Gemini API Key Section */}
              <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2.5">
                <span className="text-xs font-black text-cyan-300 block">إعدادات Gemini API:</span>
                <div className="relative">
                  <input
                    type={showGeminiKey ? 'text' : 'password'}
                    dir="ltr"
                    value={aiConfig.geminiApiKey}
                    onChange={(e) => setAiConfig({ ...aiConfig, geminiApiKey: e.target.value })}
                    placeholder="أدخل مفتاح Gemini API (AIzaSy...)"
                    className="w-full px-3 py-2 pl-9 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-100 font-mono outline-none focus:border-cyan-400"
                  />
                  <button
                    type="button"
                    onClick={() => setShowGeminiKey(!showGeminiKey)}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-cyan-300"
                  >
                    {showGeminiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <div className="flex flex-wrap gap-2 items-center">
                  <select
                    value={aiConfig.geminiModel}
                    onChange={(e) => setAiConfig({ ...aiConfig, geminiModel: e.target.value })}
                    className="flex-1 min-w-[180px] px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-100 font-bold outline-none"
                  >
                    <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite (موصى به)</option>
                    <option value="gemini-3.5-flash">gemini-3.5-flash</option>
                    <option value="gemini-3.5-pro">gemini-3.5-pro</option>
                    <option value="gemini-2.5-pro">gemini-2.5-pro</option>
                  </select>
                  <button
                    type="button"
                    disabled={isTestingAi}
                    onClick={async () => {
                      setIsTestingAi(true);
                      storageService.saveAiConfig(aiConfig);
                      const res = await verifyGeminiApiKey(aiConfig.geminiApiKey, aiConfig.geminiModel);
                      if (res.selectedModel && res.selectedModel !== aiConfig.geminiModel) {
                        const updated = { ...aiConfig, geminiModel: res.selectedModel };
                        setAiConfig(updated);
                        storageService.saveAiConfig(updated);
                      }
                      setAiTestMsg({ ok: res.ok, text: res.message });
                      setIsTestingAi(false);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs flex items-center gap-1.5"
                  >
                    {isTestingAi ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                    <span>حفظ وفحص Gemini</span>
                  </button>
                </div>
              </div>

              {/* Ollama Section */}
              <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2.5">
                <span className="text-xs font-black text-emerald-300 block">إعدادات Ollama المحلي (أوفلاين 100%):</span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    dir="ltr"
                    value={aiConfig.ollamaUrl}
                    onChange={(e) => setAiConfig({ ...aiConfig, ollamaUrl: e.target.value })}
                    placeholder="http://127.0.0.1:11434"
                    className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-100 font-mono outline-none"
                  />
                  {ollamaModels.length > 0 ? (
                    <select
                      value={aiConfig.ollamaModel}
                      onChange={(e) => setAiConfig({ ...aiConfig, ollamaModel: e.target.value })}
                      className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-100 font-mono outline-none"
                    >
                      {ollamaModels.map((m) => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      dir="ltr"
                      value={aiConfig.ollamaModel}
                      onChange={(e) => setAiConfig({ ...aiConfig, ollamaModel: e.target.value })}
                      placeholder="qwen2.5:7b"
                      className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-100 font-mono outline-none"
                    />
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isTestingAi}
                    onClick={async () => {
                      setIsTestingAi(true);
                      storageService.saveAiConfig(aiConfig);
                      const res = await checkOllamaConnection(aiConfig.ollamaUrl);
                      if (res.models.length > 0) {
                        setOllamaModels(res.models);
                        if (!res.models.includes(aiConfig.ollamaModel)) {
                          const updated = { ...aiConfig, ollamaModel: res.models[0] };
                          setAiConfig(updated);
                          storageService.saveAiConfig(updated);
                        }
                      }
                      setAiTestMsg({ ok: res.ok, text: res.message });
                      setIsTestingAi(false);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5"
                  >
                    <Cpu className="w-3.5 h-3.5" />
                    <span>فحص Ollama وجلب النماذج</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      storageService.saveAiConfig(aiConfig);
                      setAiTestMsg({ ok: true, text: 'تم حفظ إعدادات الذكاء الاصطناعي بنجاح ✅' });
                    }}
                    className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs"
                  >
                    حفظ الكل 💾
                  </button>
                </div>
              </div>

              {aiTestMsg && (
                <div
                  className={`p-3 rounded-xl text-xs font-bold flex items-center gap-2 ${
                    aiTestMsg.ok
                      ? 'bg-emerald-950/60 border border-emerald-500/50 text-emerald-300'
                      : 'bg-rose-950/60 border border-rose-500/50 text-rose-300'
                  }`}
                >
                  {aiTestMsg.ok ? <CheckCircle2 className="w-4 h-4 flex-shrink-0" /> : <AlertTriangle className="w-4 h-4 flex-shrink-0" />}
                  <span>{aiTestMsg.text}</span>
                </div>
              )}
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
