import React, { useState, useEffect } from 'react';
import { 
  Question, TeamState, GameSettings, ScreenState, AnswerHistoryRecord, PlayerInfo 
} from './types';
import { storageService, DEFAULT_SETTINGS } from './services/storage';
import { soundService } from './services/sound';
import { Navbar } from './components/Navbar';
import { WelcomeScreen } from './components/Screens/WelcomeScreen';
import { SetupScreen } from './components/Screens/SetupScreen';
import { GameScreen } from './components/Screens/GameScreen';
import { ResultsScreen } from './components/Screens/ResultsScreen';
import { QuestionBankScreen } from './components/Screens/QuestionBankScreen';
import { InstructionsModal } from './components/InstructionsModal';
import { PasswordModal } from './components/PasswordModal';
import { TeacherDashboard } from './components/TeacherDashboard';
import { JoinGameModal } from './components/JoinGameModal';
import { PdfUploadModal } from './components/PdfUploadModal';
import { AiBookQuizModal } from './components/AiBookQuizModal';
import { BulkDeleteModal } from './components/BulkDeleteModal';
import { extractUniqueCategories } from './services/pdfParser';

export function isCategoryMatching(qCategory: string, selectedCategory: string): boolean {
  const qNorm = (qCategory || '').trim().normalize('NFKC').replace(/\s+/g, ' ').toLowerCase();
  const sNorm = (selectedCategory || '').trim().normalize('NFKC').replace(/\s+/g, ' ').toLowerCase();
  if (!qNorm || !sNorm) return false;
  if (qNorm === sNorm) return true;
  if (qNorm.startsWith(sNorm + ':') || qNorm.startsWith(sNorm + ' -') || qNorm.startsWith(sNorm + ' ')) return true;
  if (sNorm.startsWith(qNorm + ':') || sNorm.startsWith(qNorm + ' -') || sNorm.startsWith(qNorm + ' ')) return true;
  return false;
}

const INITIAL_TEAM_A: TeamState = {
  id: 'teamA',
  name: 'فريق العباقرة',
  score: 0,
  correctCount: 0,
  incorrectCount: 0,
  unansweredCount: 0,
  attemptedCount: 0,
  streak: 0,
  lastPointsEarned: 0,
  lifelines: {
    fiftyFifty: true,
    teacherHint: true,
    extraTime: true,
    audienceVote: true,
  },
  color: 'sky',
};

const INITIAL_TEAM_B: TeamState = {
  id: 'teamB',
  name: 'فريق المبدعين',
  score: 0,
  correctCount: 0,
  incorrectCount: 0,
  unansweredCount: 0,
  attemptedCount: 0,
  streak: 0,
  lastPointsEarned: 0,
  lifelines: {
    fiftyFifty: true,
    teacherHint: true,
    extraTime: true,
    audienceVote: true,
  },
  color: 'pink',
};

export const App: React.FC = () => {
  // Global States
  const [currentScreen, setCurrentScreen] = useState<ScreenState>('welcome');
  const [questionsBank, setQuestionsBank] = useState<Question[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [subjectName, setSubjectName] = useState<string>('الحاسب الآلي');
  const [gameQuestions, setGameQuestions] = useState<Question[]>([]);
  const [settings, setSettings] = useState<GameSettings>(DEFAULT_SETTINGS);

  // Teams States
  const [teamA, setTeamA] = useState<TeamState>(INITIAL_TEAM_A);
  const [teamB, setTeamB] = useState<TeamState>(INITIAL_TEAM_B);

  // Modals & Navigation
  const [isInstructionsOpen, setIsInstructionsOpen] = useState(false);
  const [isJoinModalOpen, setIsJoinModalOpen] = useState(false);
  const [isPdfUploadModalOpen, setIsPdfUploadModalOpen] = useState(false);
  const [isAiQuizModalOpen, setIsAiQuizModalOpen] = useState(false);
  const [isBulkDeleteModalOpen, setIsBulkDeleteModalOpen] = useState(false);
  const [lastGameHistory, setLastGameHistory] = useState<AnswerHistoryRecord[]>([]);
  const [registeredPlayers, setRegisteredPlayers] = useState<PlayerInfo[]>([]);

  // Real-time synchronization of registered players from mobile devices
  useEffect(() => {
    const cleanup = window.electronAPI?.onPlayersUpdated?.((players) => {
      setRegisteredPlayers(players);
    });
    return () => {
      if (cleanup) cleanup();
    };
  }, []);

  // Password-protected navigation for settings & question bank
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [pendingScreen, setPendingScreen] = useState<ScreenState | null>(null);
  const [passwordTargetTitle, setPasswordTargetTitle] = useState('إعدادات البرنامج');
  const [isTeacherDashboardOpen, setIsTeacherDashboardOpen] = useState(false);
  const [isPendingTeacherDashboard, setIsPendingTeacherDashboard] = useState(false);
  const [isPendingPdfUpload, setIsPendingPdfUpload] = useState(false);
  const [isPendingAiQuiz, setIsPendingAiQuiz] = useState(false);

  const handleNavigate = (targetScreen: ScreenState) => {
    if (targetScreen === 'setup' || targetScreen === 'bank') {
      setPendingScreen(targetScreen);
      setPasswordTargetTitle(targetScreen === 'setup' ? 'إعدادات وتخصيص المسابقة' : 'بنك الأسئلة');
      setIsPasswordModalOpen(true);
    } else {
      setCurrentScreen(targetScreen);
    }
  };

  const handleOpenTeacherDashboardRequest = () => {
    setIsPendingTeacherDashboard(true);
    setPasswordTargetTitle('لوحة تحكم وإشراف المعلم');
    setIsPasswordModalOpen(true);
  };

  const handleOpenPdfUploadRequest = () => {
    setIsPendingPdfUpload(true);
    setPasswordTargetTitle('رفع واستيراد الأسئلة من ملف PDF');
    setIsPasswordModalOpen(true);
  };

  const handleOpenAiQuizRequest = () => {
    setIsPendingAiQuiz(true);
    setPasswordTargetTitle('توليد أسئلة من كتاب بالذكاء الاصطناعي');
    setIsPasswordModalOpen(true);
  };

  const handlePasswordSuccess = () => {
    if (isPendingAiQuiz) {
      setIsAiQuizModalOpen(true);
      setIsPendingAiQuiz(false);
    } else if (isPendingPdfUpload) {
      setIsPdfUploadModalOpen(true);
      setIsPendingPdfUpload(false);
    } else if (isPendingTeacherDashboard) {
      setIsTeacherDashboardOpen(true);
      setIsPendingTeacherDashboard(false);
    } else if (pendingScreen) {
      setCurrentScreen(pendingScreen);
      setPendingScreen(null);
    }
    setIsPasswordModalOpen(false);
  };

  const handlePasswordCancel = () => {
    setIsPendingAiQuiz(false);
    setIsPendingPdfUpload(false);
    setIsPendingTeacherDashboard(false);
    setPendingScreen(null);
    setIsPasswordModalOpen(false);
  };

  // Sound sync
  const [masterSound, setMasterSound] = useState(true);

  // Initialize from storage on mount
  useEffect(() => {
    const loadedQuestions = storageService.getQuestions();
    const loadedSettings = storageService.getSettings();
    const loadedCategories = storageService.getCategories();
    const loadedSubject = storageService.getSubjectName();
    setQuestionsBank(loadedQuestions);
    setCategories(loadedCategories);
    setSubjectName(loadedSubject);
    setSettings(loadedSettings);
    setMasterSound(loadedSettings.audioSettings.masterSound);

    soundService.updateSettings(
      loadedSettings.audioSettings.masterSound,
      loadedSettings.audioSettings.music,
      loadedSettings.audioSettings.sfx,
      loadedSettings.audioSettings.ticking,
      loadedSettings.audioSettings.volume
    );
  }, []);

  const handleToggleSound = () => {
    const nextVal = !masterSound;
    setMasterSound(nextVal);
    const updatedSettings = {
      ...settings,
      audioSettings: { ...settings.audioSettings, masterSound: nextVal },
    };
    setSettings(updatedSettings);
    storageService.saveSettings(updatedSettings);
    soundService.updateSettings(
      nextVal,
      settings.audioSettings.music,
      settings.audioSettings.sfx,
      settings.audioSettings.ticking,
      settings.audioSettings.volume
    );
    if (nextVal) {
      soundService.playClick();
    }
  };

  // Fisher-Yates robust shuffle function
  const shuffleArray = <T,>(arr: T[]): T[] => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  // Prepare and shuffle questions for competition session
  const prepareSessionQuestions = (
    bank: Question[],
    currSettings: GameSettings
  ): Question[] => {
    const selectedCats = (currSettings.selectedCategories || [])
      .map(c => (c || '').trim())
      .filter(Boolean);

    let pool: Question[] = [];

    // 1. Filter by category
    if (selectedCats.length > 0) {
      // Find all questions belonging strictly to the selected categories
      const categoryQuestions = bank.filter(q =>
        selectedCats.some(sel => isCategoryMatching(q.category, sel))
      );

      if (categoryQuestions.length > 0) {
        // Try filtering by difficulty inside the selected category questions
        if (currSettings.selectedDifficulties && currSettings.selectedDifficulties.length > 0) {
          const diffFiltered = categoryQuestions.filter(q =>
            currSettings.selectedDifficulties.includes(q.difficulty)
          );
          // If difficulty filter matches some questions, use them; otherwise preserve ALL questions from the selected category!
          pool = diffFiltered.length > 0 ? diffFiltered : categoryQuestions;
        } else {
          pool = categoryQuestions;
        }
      } else {
        // STRICT: If no questions matched the selected categories, DO NOT fallback to unselected categories!
        pool = [];
      }
    } else {
      // If no category is specified (all categories active):
      if (currSettings.selectedDifficulties && currSettings.selectedDifficulties.length > 0) {
        const diffFiltered = bank.filter(q =>
          currSettings.selectedDifficulties.includes(q.difficulty)
        );
        pool = diffFiltered.length > 0 ? diffFiltered : [...bank];
      } else {
        pool = [...bank];
      }
    }

    // Only fallback if NO categories were selected at all and difficulty filter yielded 0
    if (pool.length === 0 && selectedCats.length === 0) {
      pool = [...bank];
    }

    // If pool is empty (e.g. selected category had no questions), return empty array immediately
    if (pool.length === 0) {
      return [];
    }

    // 2. Randomize questions across the selected categories if shuffleQuestions is enabled (default)
    let selected = [...pool];
    if (currSettings.shuffleQuestions !== false) {
      selected = shuffleArray(selected);
    }

    // 3. Take desired count
    selected = selected.slice(0, currSettings.questionCount);

    // 4. Shuffle options only if explicitly enabled in settings (default false to preserve exact uploaded order)
    if (currSettings.shuffleOptions === true) {
      selected = selected.map((q) => {
        const correctText = q.options[q.correctAnswerIndex];
        const shuffled = shuffleArray(q.options);
        const newCorrectIdx = shuffled.indexOf(correctText);
        return {
          ...q,
          options: shuffled as [string, string, string, string],
          correctAnswerIndex: newCorrectIdx,
        };
      });
    }

    return selected;
  };

  // Save Settings from SetupScreen without starting game
  const handleSaveSettings = (
    newSettings: GameSettings,
    nameA?: string,
    nameB?: string
  ) => {
    setSettings(newSettings);
    storageService.saveSettings(newSettings);
    if (nameA && nameA.trim()) setTeamA(prev => ({ ...prev, name: nameA.trim() }));
    if (nameB && nameB.trim()) setTeamB(prev => ({ ...prev, name: nameB.trim() }));
    soundService.updateSettings(
      newSettings.audioSettings.masterSound,
      newSettings.audioSettings.music,
      newSettings.audioSettings.sfx,
      newSettings.audioSettings.ticking,
      newSettings.audioSettings.volume
    );
  };

  // Start Competition
  const handleStartGameWithSettings = (
    newSettings: GameSettings,
    nameA: string,
    nameB: string
  ) => {
    const sessionQs = prepareSessionQuestions(questionsBank, newSettings);
    if (sessionQs.length === 0) {
      alert('عذراً، الأقسام المحددة لا تحتوي على أي أسئلة في بنك الأسئلة حالياً. يرجى اختيار قسم يحتوي على أسئلة لبدء المسابقة.');
      return;
    }

    setSettings(newSettings);
    storageService.saveSettings(newSettings);
    soundService.updateSettings(
      newSettings.audioSettings.masterSound,
      newSettings.audioSettings.music,
      newSettings.audioSettings.sfx,
      newSettings.audioSettings.ticking,
      newSettings.audioSettings.volume
    );

    // Reset teams
    setTeamA({
      ...INITIAL_TEAM_A,
      name: nameA,
    });
    setTeamB({
      ...INITIAL_TEAM_B,
      name: nameB,
    });

    setGameQuestions(sessionQs);
    setCurrentScreen('game');
    setIsJoinModalOpen(true);
  };

  // Quick Start directly from Welcome with selected competition mode
  const handleQuickStart = (mode: 'classic' | 'kahoot' = 'kahoot') => {
    const freshSettings = storageService.getSettings();
    const activeSettings: GameSettings = {
      ...freshSettings,
      ...settings,
      selectedCategories: settings.selectedCategories.length > 0 
        ? settings.selectedCategories 
        : freshSettings.selectedCategories,
      gameMode: mode,
      timeLimitSeconds: mode === 'classic' ? 40 : 20,
    };
    handleStartGameWithSettings(activeSettings, teamA.name, teamB.name);
  };

  // Restart same game
  const handleRestartSameGame = () => {
    const sessionQs = prepareSessionQuestions(questionsBank, settings);
    if (sessionQs.length === 0) {
      alert('عذراً، الأقسام المحددة لا تحتوي على أي أسئلة في بنك الأسئلة حالياً. يرجى اختيار قسم يحتوي على أسئلة لبدء المسابقة.');
      return;
    }

    setTeamA({
      ...INITIAL_TEAM_A,
      name: teamA.name,
    });
    setTeamB({
      ...INITIAL_TEAM_B,
      name: teamB.name,
    });

    setGameQuestions(sessionQs);
    setCurrentScreen('game');
  };

  // Competition Ended
  const handleGameEnd = (history: AnswerHistoryRecord[]) => {
    setLastGameHistory(history);
    setCurrentScreen('results');
  };

  const handleUpdateCategories = (newCategories: string[]) => {
    setCategories(newCategories);
    storageService.saveCategories(newCategories);
  };

  const handleUpdateQuestionsBank = (updated: Question[]) => {
    setQuestionsBank(updated);
    storageService.saveQuestions(updated);
  };

  const handleReplaceQuestionsBank = (
    newQuestions: Question[], 
    newCategories: string[], 
    newSubject?: string,
    filePath?: string
  ) => {
    setQuestionsBank(newQuestions);
    setCategories(newCategories);
    storageService.saveQuestions(newQuestions);
    storageService.saveCategories(newCategories);
    const subToSave = newSubject && newSubject.trim() ? newSubject.trim() : subjectName;
    if (newSubject && newSubject.trim()) {
      setSubjectName(subToSave);
      storageService.saveSubjectName(subToSave);
    }
    const newCats = extractUniqueCategories(newQuestions);
    const validSelected = settings.selectedCategories.filter(sc => 
      newCats.some(nc => isCategoryMatching(nc, sc))
    );
    const updatedSettings = {
      ...settings,
      selectedCategories: validSelected.length > 0 ? validSelected : newCats,
    };
    setSettings(updatedSettings);
    storageService.saveSettings(updatedSettings);
    const sessionQs = prepareSessionQuestions(newQuestions, updatedSettings);
    setGameQuestions(sessionQs);

    if ((window as any).electronAPI?.setActiveBankPdf) {
      (window as any).electronAPI.setActiveBankPdf({
        pdfPath: filePath,
        subjectName: subToSave,
        count: newQuestions.length,
      });
    }
  };

  const handleMergeQuestionsBank = (
    newQuestions: Question[], 
    newCategories: string[], 
    newSubject?: string,
    filePath?: string
  ) => {
    const merged = [...questionsBank, ...newQuestions];
    setQuestionsBank(merged);
    setCategories(newCategories);
    storageService.saveQuestions(merged);
    storageService.saveCategories(newCategories);
    const subToSave = newSubject && newSubject.trim() ? newSubject.trim() : subjectName;
    if (newSubject && newSubject.trim()) {
      setSubjectName(subToSave);
      storageService.saveSubjectName(subToSave);
    }
    const sessionQs = prepareSessionQuestions(merged, settings);
    setGameQuestions(sessionQs);

    if ((window as any).electronAPI?.setActiveBankPdf) {
      (window as any).electronAPI.setActiveBankPdf({
        pdfPath: filePath,
        subjectName: subToSave,
        count: merged.length,
      });
    }
  };

  const handleUpdateSubjectName = (newSub: string) => {
    setSubjectName(newSub);
    storageService.saveSubjectName(newSub);
  };

  const handleApplyBulkDelete = (nextQuestions: Question[], nextCategories: string[]) => {
    setQuestionsBank(nextQuestions);
    setCategories(nextCategories);
    storageService.saveQuestions(nextQuestions);
    storageService.saveCategories(nextCategories);

    // Keep all existing game settings untouched except filtering removed categories from selectedCategories
    const updatedSelectedCats = settings.selectedCategories.filter((sel) =>
      nextCategories.some((nc) => isCategoryMatching(nc, sel))
    );
    const updatedSettings: GameSettings = {
      ...settings,
      selectedCategories: updatedSelectedCats,
    };
    setSettings(updatedSettings);
    storageService.saveSettings(updatedSettings);
    setGameQuestions(prepareSessionQuestions(nextQuestions, updatedSettings));
  };

  return (
    <div className="h-screen bg-game-dark text-slate-100 flex flex-col select-none overflow-hidden">
      
      {/* Top Navigation Bar */}
      <Navbar
        currentScreen={currentScreen}
        onNavigate={handleNavigate}
        masterSound={masterSound}
        onToggleSound={handleToggleSound}
        onOpenTeacherDashboard={handleOpenTeacherDashboardRequest}
        onOpenInstructions={() => setIsInstructionsOpen(true)}
        onOpenQrCode={() => setIsJoinModalOpen(true)}
        onOpenPdfUpload={handleOpenPdfUploadRequest}
        onOpenAiQuiz={handleOpenAiQuizRequest}
        isGameActive={currentScreen === 'game'}
        subjectName={subjectName}
      />

      {/* Main Screen Content */}
      <main className="flex-1 overflow-y-auto flex flex-col">
        {currentScreen === 'welcome' && (
          <WelcomeScreen
            onStartGame={handleQuickStart}
            onNavigate={handleNavigate}
            onOpenInstructions={() => setIsInstructionsOpen(true)}
            totalQuestionsCount={questionsBank.length}
            subjectName={subjectName}
            teamAName={teamA.name}
            teamBName={teamB.name}
            selectedCategories={settings.selectedCategories}
            allQuestions={questionsBank}
          />
        )}

        {currentScreen === 'setup' && (
          <SetupScreen
            initialSettings={settings}
            teamAName={teamA.name}
            teamBName={teamB.name}
            onSaveSettings={handleSaveSettings}
            onSaveAndStart={handleStartGameWithSettings}
            onCancel={(updatedSettings, nameA, nameB) => {
              if (updatedSettings) {
                handleSaveSettings(updatedSettings, nameA, nameB);
              }
              setCurrentScreen('welcome');
            }}
            totalAvailableQuestions={questionsBank.length}
            categories={categories}
            allQuestions={questionsBank}
            onUpdateCategories={handleUpdateCategories}
            onUpdateQuestions={handleUpdateQuestionsBank}
            onOpenPdfUpload={handleOpenPdfUploadRequest}
            onOpenBulkDelete={() => setIsBulkDeleteModalOpen(true)}
          />
        )}

        {currentScreen === 'game' && (
          <GameScreen
            questions={gameQuestions}
            settings={settings}
            teamA={teamA}
            teamB={teamB}
            onUpdateTeamA={setTeamA}
            onUpdateTeamB={setTeamB}
            onGameEnd={handleGameEnd}
            onOpenInstructions={() => setIsInstructionsOpen(true)}
            categories={categories}
            allQuestions={questionsBank}
            onUpdateCategories={handleUpdateCategories}
            onUpdateQuestions={handleUpdateQuestionsBank}
            subjectName={subjectName}
            onUpdateSubjectName={handleUpdateSubjectName}
            registeredPlayers={registeredPlayers}
          />
        )}

        {currentScreen === 'results' && (
          <ResultsScreen
            teamA={teamA}
            teamB={teamB}
            history={lastGameHistory}
            totalQuestions={gameQuestions.length}
            onRestartSameGame={handleRestartSameGame}
            onNewSetup={() => handleNavigate('setup')}
          />
        )}

        {currentScreen === 'bank' && (
          <QuestionBankScreen
            questions={questionsBank}
            categories={categories}
            onUpdateCategories={handleUpdateCategories}
            onUpdateQuestions={handleUpdateQuestionsBank}
            onBack={() => setCurrentScreen('welcome')}
            onOpenPdfUpload={handleOpenPdfUploadRequest}
            onOpenAiQuiz={handleOpenAiQuizRequest}
            onOpenBulkDelete={() => setIsBulkDeleteModalOpen(true)}
            subjectName={subjectName}
            onUpdateSubjectName={handleUpdateSubjectName}
          />
        )}
      </main>

      {/* Instructions / Rules Modal */}
      <InstructionsModal
        isOpen={isInstructionsOpen}
        onClose={() => setIsInstructionsOpen(false)}
      />

      {/* Settings & Bank Password Protection Modal */}
      <PasswordModal
        isOpen={isPasswordModalOpen}
        onSuccess={handlePasswordSuccess}
        onCancel={handlePasswordCancel}
        targetTitle={passwordTargetTitle}
      />

      {/* Global Teacher Control Dashboard Modal */}
      <TeacherDashboard
        isOpen={isTeacherDashboardOpen}
        onClose={() => setIsTeacherDashboardOpen(false)}
        teamA={teamA}
        teamB={teamB}
        onAdjustScore={(teamId, delta) => {
          if (teamId === 'teamA') {
            setTeamA(prev => ({ ...prev, score: Math.max(0, prev.score + delta) }));
          } else {
            setTeamB(prev => ({ ...prev, score: Math.max(0, prev.score + delta) }));
          }
        }}
        categories={categories}
        questions={questionsBank}
        onUpdateCategories={handleUpdateCategories}
        onUpdateQuestions={handleUpdateQuestionsBank}
        subjectName={subjectName}
        onUpdateSubjectName={handleUpdateSubjectName}
        onOpenAiQuizGenerator={() => setIsAiQuizModalOpen(true)}
        onOpenBulkDelete={() => setIsBulkDeleteModalOpen(true)}
        onUpdateTeamName={(teamId, newName) => {
          if (teamId === 'teamA') {
            setTeamA(prev => ({ ...prev, name: newName }));
          } else {
            setTeamB(prev => ({ ...prev, name: newName }));
          }
        }}
      />

      {/* QR Code & Mobile / Tablet Join Modal */}
      <JoinGameModal
        isOpen={isJoinModalOpen}
        onClose={() => setIsJoinModalOpen(false)}
        teamAName={teamA.name}
        teamBName={teamB.name}
        registeredPlayers={registeredPlayers}
      />

      {/* PDF Question Bank Uploader & Instant Replacement Modal */}
      <PdfUploadModal
        isOpen={isPdfUploadModalOpen}
        onClose={() => setIsPdfUploadModalOpen(false)}
        onReplaceQuestions={handleReplaceQuestionsBank}
        onMergeQuestions={handleMergeQuestionsBank}
        currentQuestionsCount={questionsBank.length}
        availableCategories={categories}
        currentSubjectName={subjectName}
      />

      {/* Dual AI Book-to-Quiz Generator Modal (Gemini API + Local Ollama) */}
      <AiBookQuizModal
        isOpen={isAiQuizModalOpen}
        onClose={() => setIsAiQuizModalOpen(false)}
        onReplaceQuestions={handleReplaceQuestionsBank}
        onMergeQuestions={handleMergeQuestionsBank}
        currentQuestionsCount={questionsBank.length}
        availableCategories={categories}
        currentSubjectName={subjectName}
      />

      {/* Bulk Delete Questions / Categories Modal */}
      <BulkDeleteModal
        isOpen={isBulkDeleteModalOpen}
        onClose={() => setIsBulkDeleteModalOpen(false)}
        questions={questionsBank}
        categories={categories}
        onApplyDelete={handleApplyBulkDelete}
        onOpenPdfUpload={() => setIsPdfUploadModalOpen(true)}
        onOpenAiQuiz={() => setIsAiQuizModalOpen(true)}
      />

    </div>
  );
};

export default App;
