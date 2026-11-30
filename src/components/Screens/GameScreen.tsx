import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ShieldCheck, Zap } from 'lucide-react';
import { 
  Question, TeamState, TeamId, GameSettings, AnswerHistoryRecord, PlayerInfo, PlayerResponse 
} from '../../types';
import { CountdownTimer } from '../CountdownTimer';
import { TeamDashboard } from '../TeamDashboard';
import { ProgressLadder } from '../ProgressLadder';
import { QuestionCard } from '../QuestionCard';
import { AnswerModal } from '../AnswerModal';
import { LifelinesBar } from '../LifelinesBar';
import { AudiencePollModal } from '../AudiencePollModal';
import { TeacherHintModal } from '../TeacherHintModal';
import { TeacherDashboard } from '../TeacherDashboard';
import { soundService } from '../../services/sound';

interface GameScreenProps {
  questions: Question[];
  settings: GameSettings;
  teamA: TeamState;
  teamB: TeamState;
  onUpdateTeamA: (team: TeamState) => void;
  onUpdateTeamB: (team: TeamState) => void;
  onGameEnd: (history: AnswerHistoryRecord[]) => void;
  onOpenInstructions: () => void;
  categories: string[];
  allQuestions: Question[];
  onUpdateCategories: (newCategories: string[]) => void;
  onUpdateQuestions?: (newQuestions: Question[]) => void;
  subjectName?: string;
  onUpdateSubjectName?: (name: string) => void;
  registeredPlayers?: PlayerInfo[];
}

export const GameScreen: React.FC<GameScreenProps> = ({
  questions,
  settings,
  teamA,
  teamB,
  onUpdateTeamA,
  onUpdateTeamB,
  onGameEnd,
  categories,
  allQuestions,
  onUpdateCategories,
  onUpdateQuestions,
  subjectName,
  onUpdateSubjectName,
  registeredPlayers = [],
}) => {
  // Game session states
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [activeTeamId, setActiveTeamId] = useState<TeamId>(settings.startingTeam);
  const [history, setHistory] = useState<AnswerHistoryRecord[]>([]);
  const [lastRemoteAnswerer, setLastRemoteAnswerer] = useState<string | null>(null);

  // Interactive race multiplayer responses
  const [questionResponses, setQuestionResponses] = useState<PlayerResponse[]>([]);
  const [latestAnswerAlert, setLatestAnswerAlert] = useState<{
    name: string;
    teamName: string;
    teamId: string;
    rank?: number;
    points: number;
    isCorrect: boolean;
  } | null>(null);

  // Timer states: 20s for interactive race, 40s for classic race
  const isInteractive = settings.gameMode !== 'classic';
  const effectiveTimeLimit = isInteractive ? 20 : (settings.timeLimitSeconds && settings.timeLimitSeconds !== 20 ? settings.timeLimitSeconds : 40);
  const [timeLeft, setTimeLeft] = useState(effectiveTimeLimit);
  const [isPaused, setIsPaused] = useState(true); // Paused initially for 6 seconds on question 1
  const [initialDelaySeconds, setInitialDelaySeconds] = useState<number>(6);

  // Lifelines interactive states
  const [eliminatedOptions, setEliminatedOptions] = useState<number[]>([]);
  const [isAudienceModalOpen, setIsAudienceModalOpen] = useState(false);
  const [isHintModalOpen, setIsHintModalOpen] = useState(false);
  const [isTeacherDashboardOpen, setIsTeacherDashboardOpen] = useState(false);
  const [audienceLiveVotes, setAudienceLiveVotes] = useState<Record<number, number>>({ 0: 0, 1: 0, 2: 0, 3: 0 });

  // Answer selection & feedback states
  const [selectedOptionIndex, setSelectedOptionIndex] = useState<number | null>(null);
  const [isAnswerSubmitted, setIsAnswerSubmitted] = useState(false);
  const [isAnswerModalOpen, setIsAnswerModalOpen] = useState(false);
  const [pointsAwarded, setPointsAwarded] = useState(0);
  const [isTimeoutOccurred, setIsTimeoutOccurred] = useState(false);

  const currentQuestion = questions[currentQuestionIndex];
  const activeTeam = activeTeamId === 'teamA' ? teamA : teamB;

  // Refs for real-time tablet IPC callbacks
  const activeTeamIdRef = useRef(activeTeamId);
  activeTeamIdRef.current = activeTeamId;
  const isAnswerSubmittedRef = useRef(isAnswerSubmitted);
  isAnswerSubmittedRef.current = isAnswerSubmitted;
  const isPausedRef = useRef(isPaused);
  isPausedRef.current = isPaused;
  const timeLeftRef = useRef(timeLeft);
  timeLeftRef.current = timeLeft;

  const onUpdateTeamARef = useRef(onUpdateTeamA);
  onUpdateTeamARef.current = onUpdateTeamA;
  const onUpdateTeamBRef = useRef(onUpdateTeamB);
  onUpdateTeamBRef.current = onUpdateTeamB;
  const teamARef = useRef(teamA);
  teamARef.current = teamA;
  const teamBRef = useRef(teamB);
  teamBRef.current = teamB;
  const currentQuestionRef = useRef(currentQuestion);
  currentQuestionRef.current = currentQuestion;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const registeredPlayersRef = useRef(registeredPlayers);
  registeredPlayersRef.current = registeredPlayers;
  const questionResponsesRef = useRef<PlayerResponse[]>([]);
  questionResponsesRef.current = questionResponses;

  const initialTeamAScoreRef = useRef(teamA.score);
  const initialTeamBScoreRef = useRef(teamB.score);
  const accumulatedTeamAPtsRef = useRef(0);
  const accumulatedTeamBPtsRef = useRef(0);

  // 6 seconds delay on Question 1 when competition launches with barcode
  useEffect(() => {
    setIsPaused(true);
    setInitialDelaySeconds(6);

    let count = 6;
    const interval = setInterval(() => {
      count -= 1;
      setInitialDelaySeconds(count);
      if (count <= 0) {
        clearInterval(interval);
        setIsPaused(false);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  const lastActiveQuestionIndexRef = useRef<number>(-1);

  // Reset timer & state when question index actually changes
  useEffect(() => {
    // Prevent re-resetting timer and answers if question index hasn't changed
    if (lastActiveQuestionIndexRef.current === currentQuestionIndex) {
      return;
    }
    lastActiveQuestionIndexRef.current = currentQuestionIndex;

    setTimeLeft(effectiveTimeLimit);
    setSelectedOptionIndex(null);
    setIsAnswerSubmitted(false);
    setIsAnswerModalOpen(false);
    setEliminatedOptions([]);
    setIsTimeoutOccurred(false);
    setLastRemoteAnswerer(null);
    setQuestionResponses([]);
    setLatestAnswerAlert(null);
    
    initialTeamAScoreRef.current = teamA.score;
    initialTeamBScoreRef.current = teamB.score;
    accumulatedTeamAPtsRef.current = 0;
    accumulatedTeamBPtsRef.current = 0;
    
    // Unpause immediately for question 2 onwards
    if (currentQuestionIndex > 0) {
      setIsPaused(false);
    }

    setAudienceLiveVotes({ 0: 0, 1: 0, 2: 0, 3: 0 });

    // Start thinking suspense music when a new question is displayed and students begin thinking
    soundService.playThinkingMusic(true);

    return () => {
      soundService.stopThinkingMusic();
    };
  }, [currentQuestionIndex, currentQuestion, settings.timeLimitSeconds, effectiveTimeLimit]);

  // Sync game state to local server so connected tablets see the current question and turns in real-time
  useEffect(() => {
    if (window.electronAPI?.updateGameState) {
      window.electronAPI.updateGameState({
        currentQuestion: currentQuestion ? {
          id: currentQuestion.id,
          category: currentQuestion.category,
          question: currentQuestion.question,
          options: currentQuestion.options,
          difficulty: currentQuestion.difficulty,
          points: currentQuestion.points,
          timeLimitSeconds: effectiveTimeLimit,
          correctAnswerIndex: currentQuestion.correctAnswerIndex,
        } : null,
        questionNumber: currentQuestionIndex + 1,
        activeTeamId,
        teamAName: teamA.name,
        teamBName: teamB.name,
        teamAScore: teamA.score,
        teamBScore: teamB.score,
        teamAStreak: teamA.streak || 0,
        teamBStreak: teamB.streak || 0,
        isPollActive: isAudienceModalOpen,
        isAnswerSubmitted,
        gameMode: settings.gameMode || 'kahoot',
        showOptionsOnDevices: settings.kahootSettings?.showOptionsOnDevices ?? true,
      });
    }
  }, [currentQuestion, activeTeamId, isAudienceModalOpen, isAnswerSubmitted, teamA.name, teamB.name, teamA.score, teamB.score, teamA.streak, teamB.streak, settings.gameMode, settings.kahootSettings]);

  // Stable tick callback to prevent interval disruption
  const handleTick = useCallback((t: number) => {
    setTimeLeft(t);
  }, []);

  // Handle Pause / Resume with synchronized thinking music
  const handleTogglePause = () => {
    setIsPaused((prev) => {
      const next = !prev;
      if (next) {
        soundService.pauseThinkingMusic();
      } else {
        soundService.resumeThinkingMusic();
      }
      return next;
    });
  };

  // Overall game progress calculation
  const totalQuestions = questions.length;
  const overallProgress = totalQuestions > 0 ? Math.round((currentQuestionIndex / totalQuestions) * 100) : 0;

  // Handle Option Selection
  const handleSelectOption = (index: number) => {
    if (isAnswerSubmitted || timeLeft <= 0 || isPaused) return;

    soundService.playClick();
    setSelectedOptionIndex(index);
    setIsAnswerSubmitted(true);
    setIsPaused(true); // Stop timer immediately

    const isCorrect = index === currentQuestion.correctAnswerIndex;
    let earned = 0;
    const isInteractive = settings.gameMode !== 'classic';
    let newStreak = activeTeam.streak || 0;

    if (isCorrect) {
      newStreak += 1;
      if (isInteractive && (settings.interactiveSettings?.speedBonus !== false && settings.kahootSettings?.speedBonus !== false)) {
        // Speed Calculation:
        const totalTime = effectiveTimeLimit;
        const timeElapsed = Math.max(0, totalTime - timeLeft);
        const speedRatio = Math.max(0, Math.min(1, timeElapsed / totalTime));
        const maxPts = settings.interactiveSettings?.maxPointsPerQuestion || settings.kahootSettings?.maxPointsPerQuestion || 1000;
        const speedPoints = Math.round((1 - (speedRatio / 2)) * maxPts);
        
        // Streak bonus (+100 for 2nd correct, +200 for 3rd, etc. up to +500)
        const streakBonus = (settings.interactiveSettings?.streakBonus !== false && settings.kahootSettings?.streakBonus !== false) && newStreak > 1 
          ? Math.min(500, (newStreak - 1) * 100) 
          : 0;
        earned = speedPoints + streakBonus;
      } else {
        earned = currentQuestion.points;
      }
      soundService.playCorrect();

      // Update active team
      const updatedTeam = {
        ...activeTeam,
        score: activeTeam.score + earned,
        correctCount: activeTeam.correctCount + 1,
        attemptedCount: activeTeam.attemptedCount + 1,
        streak: newStreak,
        lastPointsEarned: earned,
      };
      if (activeTeamId === 'teamA') onUpdateTeamA(updatedTeam);
      else onUpdateTeamB(updatedTeam);
    } else {
      newStreak = 0;
      earned = settings.enablePenalties ? -settings.penaltyPoints : 0;
      soundService.playIncorrect();

      // Update active team
      const updatedTeam = {
        ...activeTeam,
        score: Math.max(0, activeTeam.score + earned),
        incorrectCount: activeTeam.incorrectCount + 1,
        attemptedCount: activeTeam.attemptedCount + 1,
        streak: 0,
        lastPointsEarned: earned,
      };
      if (activeTeamId === 'teamA') onUpdateTeamA(updatedTeam);
      else onUpdateTeamB(updatedTeam);
    }

    setPointsAwarded(earned);

    // Save record to history
    const record: AnswerHistoryRecord = {
      questionNumber: currentQuestionIndex + 1,
      questionId: currentQuestion.id,
      questionText: currentQuestion.question,
      category: currentQuestion.category,
      difficulty: currentQuestion.difficulty,
      teamId: activeTeamId,
      selectedOptionIndex: index,
      correctOptionIndex: currentQuestion.correctAnswerIndex,
      isCorrect,
      pointsEarned: earned,
      timeSpentSeconds: effectiveTimeLimit - timeLeft,
    };
    setHistory((prev) => [...prev, record]);

    // Delay modal slightly so user sees the highlighted choice
    setTimeout(() => {
      setIsAnswerModalOpen(true);
    }, 700);
  };

  const handleSelectOptionRef = useRef(handleSelectOption);
  handleSelectOptionRef.current = handleSelectOption;

  // End question in Interactive Mode
  const handleEndInteractiveQuestion = () => {
    if (isAnswerSubmittedRef.current) return;
    soundService.stopThinkingMusic();
    setIsAnswerSubmitted(true);
    setIsPaused(true);
    setSelectedOptionIndex(null);

    const responses = questionResponsesRef.current.length > 0 ? questionResponsesRef.current : questionResponses;
    const teamAPts = responses.filter(r => r.teamId === 'teamA').reduce((sum, r) => sum + (r.pointsEarned || 0), 0);
    const teamBPts = responses.filter(r => r.teamId === 'teamB').reduce((sum, r) => sum + (r.pointsEarned || 0), 0);
    const teamACorrect = responses.some(r => r.teamId === 'teamA' && r.isCorrect);
    const teamBCorrect = responses.some(r => r.teamId === 'teamB' && r.isCorrect);

    if (teamAPts > 0 || teamACorrect) {
      onUpdateTeamARef.current({
        ...teamARef.current,
        score: initialTeamAScoreRef.current + teamAPts,
        correctCount: teamACorrect ? teamARef.current.correctCount + 1 : teamARef.current.correctCount,
        lastPointsEarned: teamAPts,
      });
    }

    if (teamBPts > 0 || teamBCorrect) {
      onUpdateTeamBRef.current({
        ...teamBRef.current,
        score: initialTeamBScoreRef.current + teamBPts,
        correctCount: teamBCorrect ? teamBRef.current.correctCount + 1 : teamBRef.current.correctCount,
        lastPointsEarned: teamBPts,
      });
    }

    const record: AnswerHistoryRecord = {
      questionNumber: currentQuestionIndex + 1,
      questionId: currentQuestion.id,
      questionText: currentQuestion.question,
      category: currentQuestion.category,
      difficulty: currentQuestion.difficulty,
      teamId: activeTeamId,
      selectedOptionIndex: null,
      correctOptionIndex: currentQuestion.correctAnswerIndex,
      isCorrect: responses.some(r => r.isCorrect),
      pointsEarned: teamAPts + teamBPts,
      timeSpentSeconds: effectiveTimeLimit - timeLeft,
    };
    setHistory((prev) => [...prev, record]);

    setTimeout(() => {
      setIsAnswerModalOpen(true);
    }, 500);
  };

  const handleEndInteractiveQuestionRef = useRef(handleEndInteractiveQuestion);
  handleEndInteractiveQuestionRef.current = handleEndInteractiveQuestion;

  // Listen to remote answers from tablets and votes from mobile audience
  useEffect(() => {
    if (!window.electronAPI) return;

    const cleanupAnswer = window.electronAPI.onTeamAnswer?.((data) => {
      if (!data || isAnswerSubmittedRef.current || timeLeftRef.current <= 0) return;
      const currQ = currentQuestionRef.current;
      if (!currQ) return;

      // Cancel initial delay on Question 1 if an answer arrives so game responds immediately
      setIsPaused(false);
      setInitialDelaySeconds(0);

      if (settingsRef.current.gameMode === 'classic') {
        // Classic mode: single turn / first buzzer answer
        const pName = data.playerName || (data.teamId === 'teamA' ? teamARef.current.name : teamBRef.current.name);
        const targetTeamName = data.teamId === 'teamA' ? teamARef.current.name : data.teamId === 'teamB' ? teamBRef.current.name : (activeTeamIdRef.current === 'teamA' ? teamARef.current.name : teamBRef.current.name);
        const isCorrect = data.choice === currQ.correctAnswerIndex;

        setLastRemoteAnswerer(pName);
        setLatestAnswerAlert({
          name: pName,
          teamName: targetTeamName,
          teamId: data.teamId || activeTeamIdRef.current,
          points: isCorrect ? currQ.points : 0,
          isCorrect,
        });

        handleSelectOptionRef.current(data.choice);
      } else {
        // Interactive Race Mode: open for all contestants from both teams
        const pId = data.playerId || (data.playerName ? `name_${data.playerName}` : `team_${data.teamId}_${Date.now()}`);
        const pName = data.playerName || (data.teamId === 'teamA' ? teamARef.current.name : teamBRef.current.name);
        const targetTeamName = data.teamId === 'teamA' ? teamARef.current.name : data.teamId === 'teamB' ? teamBRef.current.name : 'الجمهور';

        const prev = questionResponsesRef.current;
        if (prev.some((r) => r.playerId === pId)) return;

        const isCorrect = data.choice === currQ.correctAnswerIndex;
        const existingCorrectCount = prev.filter((r) => r.isCorrect).length;
        const rank = isCorrect ? existingCorrectCount + 1 : undefined;

        let pts = 0;
        if (isCorrect) {
          // Speed rank tiered points:
          // 1st: 1000, 2nd: 800, 3rd: 650, 4th: 500, 5th+: 400
          let basePoints = 1000;
          if (rank === 2) basePoints = 800;
          else if (rank === 3) basePoints = 650;
          else if (rank === 4) basePoints = 500;
          else if (rank && rank >= 5) basePoints = 400;

          const totalTime = effectiveTimeLimit;
          const speedRatio = Math.max(0, Math.min(1, timeLeftRef.current / totalTime));
          const speedBonus = Math.round(speedRatio * 200);
          pts = basePoints + speedBonus;

          soundService.playCorrect();
        } else {
          pts = 0;
          soundService.playIncorrect();
        }

        // Live accumulation of points for teams without race condition
        if (isCorrect && pts > 0) {
          if (data.teamId === 'teamA') {
            accumulatedTeamAPtsRef.current += pts;
            onUpdateTeamARef.current({
              ...teamARef.current,
              score: initialTeamAScoreRef.current + accumulatedTeamAPtsRef.current,
              correctCount: teamARef.current.correctCount + (existingCorrectCount === 0 ? 1 : 0),
              attemptedCount: teamARef.current.attemptedCount + 1,
              lastPointsEarned: pts,
            });
          } else if (data.teamId === 'teamB') {
            accumulatedTeamBPtsRef.current += pts;
            onUpdateTeamBRef.current({
              ...teamBRef.current,
              score: initialTeamBScoreRef.current + accumulatedTeamBPtsRef.current,
              correctCount: teamBRef.current.correctCount + (existingCorrectCount === 0 ? 1 : 0),
              attemptedCount: teamBRef.current.attemptedCount + 1,
              lastPointsEarned: pts,
            });
          }
        }

        setLastRemoteAnswerer(pName);
        setLatestAnswerAlert({
          name: pName,
          teamName: targetTeamName,
          teamId: data.teamId,
          rank,
          points: pts,
          isCorrect,
        });

        const newRecord: PlayerResponse = {
          playerId: pId,
          playerName: pName,
          teamId: data.teamId as any,
          choice: data.choice,
          isCorrect,
          pointsEarned: pts,
          rank,
          timeElapsedSeconds: effectiveTimeLimit - timeLeftRef.current,
          timestamp: Date.now(),
        };

        const updatedResponses = [...prev, newRecord];
        questionResponsesRef.current = updatedResponses;
        setQuestionResponses(updatedResponses);

        // Keep question open for all students to answer!
        // Only auto-end if 3 or more players are registered and every single one answered (with 3s buffer)
        const totalRegistered = registeredPlayersRef.current.length;
        if (totalRegistered >= 3 && updatedResponses.length >= totalRegistered) {
          setTimeout(() => {
            if (!isAnswerSubmittedRef.current) {
              handleEndInteractiveQuestionRef.current();
            }
          }, 3000);
        }
      }
    });

    const cleanupVote = window.electronAPI.onAudienceVote?.((votes) => {
      setAudienceLiveVotes(votes);
    });

    return () => {
      if (cleanupAnswer) cleanupAnswer();
      if (cleanupVote) cleanupVote();
    };
  }, []);

  // Handle Timeout
  const handleTimeout = () => {
    if (isAnswerSubmitted) return;

    if (settings.gameMode !== 'classic') {
      handleEndInteractiveQuestion();
      return;
    }

    soundService.stopThinkingMusic();
    soundService.playIncorrect();

    setIsAnswerSubmitted(true);
    setIsPaused(true);
    setIsTimeoutOccurred(true);
    setSelectedOptionIndex(null);

    // Update active team
    const updatedTeam = {
      ...activeTeam,
      unansweredCount: activeTeam.unansweredCount + 1,
      attemptedCount: activeTeam.attemptedCount + 1,
    };
    if (activeTeamId === 'teamA') onUpdateTeamA(updatedTeam);
    else onUpdateTeamB(updatedTeam);

    setPointsAwarded(0);

    // Record timeout in history
    const record: AnswerHistoryRecord = {
      questionNumber: currentQuestionIndex + 1,
      questionId: currentQuestion.id,
      questionText: currentQuestion.question,
      category: currentQuestion.category,
      difficulty: currentQuestion.difficulty,
      teamId: activeTeamId,
      selectedOptionIndex: null,
      correctOptionIndex: currentQuestion.correctAnswerIndex,
      isCorrect: false,
      pointsEarned: 0,
      timeSpentSeconds: effectiveTimeLimit,
    };
    setHistory((prev) => [...prev, record]);

    setTimeout(() => {
      setIsAnswerModalOpen(true);
    }, 700);
  };

  // Next Question or End Game
  const handleNextQuestion = () => {
    setIsAnswerModalOpen(false);
    soundService.stopCorrect();
    setQuestionResponses([]);
    setLatestAnswerAlert(null);

    if (currentQuestionIndex + 1 >= totalQuestions) {
      // Completed all questions!
      onGameEnd(history);
    } else {
      // Switch turn to the other team automatically
      setActiveTeamId((prev) => (prev === 'teamA' ? 'teamB' : 'teamA'));
      setCurrentQuestionIndex((prev) => prev + 1);
    }
  };

  // Lifeline 1: 50:50
  const handleUseFiftyFifty = () => {
    if (!activeTeam.lifelines.fiftyFifty || isAnswerSubmitted || eliminatedOptions.length > 0) return;

    soundService.playLifeline();
    const correctIdx = currentQuestion.correctAnswerIndex;
    const wrongIndices = [0, 1, 2, 3].filter((i) => i !== correctIdx);
    
    // Pick 2 random wrong options to eliminate
    const shuffledWrong = wrongIndices.sort(() => 0.5 - Math.random());
    const toEliminate = [shuffledWrong[0], shuffledWrong[1]];
    setEliminatedOptions(toEliminate);

    // Mark lifeline used
    const updatedTeam = {
      ...activeTeam,
      lifelines: { ...activeTeam.lifelines, fiftyFifty: false },
    };
    if (activeTeamId === 'teamA') onUpdateTeamA(updatedTeam);
    else onUpdateTeamB(updatedTeam);
  };

  // Lifeline 2: Teacher Hint
  const handleUseTeacherHint = () => {
    if (!activeTeam.lifelines.teacherHint || isAnswerSubmitted) return;
    soundService.playLifeline();
    setIsHintModalOpen(true);

    const updatedTeam = {
      ...activeTeam,
      lifelines: { ...activeTeam.lifelines, teacherHint: false },
    };
    if (activeTeamId === 'teamA') onUpdateTeamA(updatedTeam);
    else onUpdateTeamB(updatedTeam);
  };

  // Lifeline 3: Extra Time (+15s)
  const handleUseExtraTime = () => {
    if (!activeTeam.lifelines.extraTime || isAnswerSubmitted) return;
    soundService.playLifeline();
    setTimeLeft((prev) => prev + 15);

    const updatedTeam = {
      ...activeTeam,
      lifelines: { ...activeTeam.lifelines, extraTime: false },
    };
    if (activeTeamId === 'teamA') onUpdateTeamA(updatedTeam);
    else onUpdateTeamB(updatedTeam);
  };

  // Lifeline 4: Audience Poll
  const handleUseAudienceVote = () => {
    if (!activeTeam.lifelines.audienceVote || isAnswerSubmitted) return;
    soundService.playLifeline();
    setIsAudienceModalOpen(true);

    const updatedTeam = {
      ...activeTeam,
      lifelines: { ...activeTeam.lifelines, audienceVote: false },
    };
    if (activeTeamId === 'teamA') onUpdateTeamA(updatedTeam);
    else onUpdateTeamB(updatedTeam);
  };

  // Manual Turn Switch
  const handleManualSwitchTurn = () => {
    setActiveTeamId((prev) => (prev === 'teamA' ? 'teamB' : 'teamA'));
  };

  // Teacher Skip Question
  const handleSkipQuestion = () => {
    if (currentQuestionIndex + 1 < totalQuestions) {
      setCurrentQuestionIndex((prev) => prev + 1);
    } else {
      onGameEnd(history);
    }
  };

  // Teacher Adjust Score
  const handleAdjustScore = (teamId: TeamId, delta: number) => {
    if (teamId === 'teamA') {
      onUpdateTeamA({ ...teamA, score: Math.max(0, teamA.score + delta) });
    } else {
      onUpdateTeamB({ ...teamB, score: Math.max(0, teamB.score + delta) });
    }
  };

  if (!currentQuestion) {
    return (
      <div className="min-h-[calc(100vh-65px)] flex items-center justify-center">
        <p className="text-amber-400 font-bold">جاري تحميل الأسئلة...</p>
      </div>
    );
  }

  // Compute team-specific histories, participants, and total allocated questions
  const teamAHistory = history.filter((h) => h.teamId === 'teamA');
  const teamBHistory = history.filter((h) => h.teamId === 'teamB');
  const teamAPlayers = registeredPlayers.filter((p) => p.teamId === 'teamA');
  const teamBPlayers = registeredPlayers.filter((p) => p.teamId === 'teamB');

  const isTeamAStarting = settings.startingTeam === 'teamA';
  const totalTeamAQuestions = isTeamAStarting
    ? Math.ceil(totalQuestions / 2)
    : Math.floor(totalQuestions / 2);
  const totalTeamBQuestions = isTeamAStarting
    ? Math.floor(totalQuestions / 2)
    : Math.ceil(totalQuestions / 2);

  const handleUpdateTeamName = (teamId: TeamId, newName: string) => {
    if (teamId === 'teamA') {
      onUpdateTeamA({ ...teamA, name: newName });
    } else {
      onUpdateTeamB({ ...teamB, name: newName });
    }
  };

  return (
    <div className="max-w-[1650px] w-full mx-auto p-1 sm:p-1.5 md:p-2 flex-1 flex flex-col justify-between gap-1 md:gap-1.5 select-none overflow-hidden">
      
      {/* Top Section: Live Scoreboards for Team A & Team B */}
      <div className="flex-shrink-0">
        <TeamDashboard
          teamA={teamA}
          teamB={teamB}
          activeTeam={activeTeamId}
          totalGameQuestions={totalQuestions}
          onSwitchTurn={handleManualSwitchTurn}
        />
      </div>

      {/* Main 3-Column Arena:
          Right: Team A (فريق العباقرة) Ladder - Slim & Compact
          Center: Main Game Play Arena - Large & Prominent (fills majority of screen)
          Left: Team B (فريق المبدعين) Ladder - Slim & Compact
      */}
      <div className="flex-1 flex flex-col lg:flex-row items-stretch justify-center gap-1.5 md:gap-2 w-full min-h-0 overflow-hidden">
        
        {/* Right Side (Natural Right in RTL): Team A (فريق العباقرة) Ladder */}
        <div className="order-2 lg:order-1 w-full lg:w-[200px] xl:w-[215px] flex-shrink-0 h-full flex flex-col justify-between">
          <ProgressLadder
            team={teamA}
            isActiveTeam={activeTeamId === 'teamA'}
            totalTeamQuestions={totalTeamAQuestions}
            teamHistory={teamAHistory}
            safeMilestones={settings.safeMilestones}
            colorTheme="sky"
            side="right"
          />
          {teamAPlayers.length > 0 && (
            <div className="mt-1 p-1 rounded-xl bg-sky-950/70 border border-sky-500/30 text-center">
              <span className="text-[10px] text-sky-300 font-bold block mb-0.5">أعضاء الفريق ({teamAPlayers.length}):</span>
              <div className="flex flex-wrap gap-1 justify-center max-h-12 overflow-y-auto custom-scrollbar">
                {teamAPlayers.map((p) => (
                  <span key={p.id} className="px-1.5 py-0.5 rounded bg-sky-900/60 text-sky-200 text-[10px] font-semibold truncate max-w-[85px]">
                    {p.name}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Center: Main Game Play Arena (Expands to fill most of the screen) */}
        <div className="order-1 lg:order-2 flex-1 min-w-0 flex flex-col justify-between gap-1.5 md:gap-2 h-full overflow-y-auto custom-scrollbar">
          
          {/* Timer & Lifelines Row */}
          <div className="flex-shrink-0 flex flex-col sm:flex-row items-center justify-between gap-1.5 bg-slate-900/60 p-1 px-2 rounded-xl border border-slate-800">
            {/* Lifelines for Active Team */}
            <div className="flex-1 w-full">
              <LifelinesBar
                activeTeam={activeTeam}
                settings={settings}
                onUseFiftyFifty={handleUseFiftyFifty}
                onUseTeacherHint={handleUseTeacherHint}
                onUseExtraTime={handleUseExtraTime}
                onUseAudienceVote={handleUseAudienceVote}
                disabled={isAnswerSubmitted || isPaused}
              />
            </div>

            {/* Central Circular Animated Timer & Manual Reveal Button */}
            <div className="flex-shrink-0 flex items-center gap-2">
              {settings.gameMode !== 'classic' && !isAnswerSubmitted && (
                <button
                  type="button"
                  onClick={handleEndInteractiveQuestion}
                  className="py-1.5 px-3 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 text-slate-950 font-black text-xs shadow-md shadow-amber-500/20 flex items-center gap-1.5 transition-all hover:scale-105 active:scale-95 cursor-pointer"
                  title="إنهاء وقت السؤال وكشف درجات المتسابقين"
                >
                  <Zap className="w-3.5 h-3.5 fill-current" />
                  <span>كشف النتيجة والدرجات ({questionResponses.length})</span>
                </button>
              )}

              <CountdownTimer
                totalSeconds={effectiveTimeLimit}
                timeLeft={timeLeft}
                isPaused={isPaused}
                delayNotice={initialDelaySeconds > 0 && currentQuestionIndex === 0 ? `يبدأ بعد ${initialDelaySeconds}ث` : undefined}
                onTick={handleTick}
                onTimeout={handleTimeout}
                onTogglePause={handleTogglePause}
                onAddSeconds={(s) => setTimeLeft((prev) => prev + s)}
                onResetTimer={() => setTimeLeft(effectiveTimeLimit)}
                allowTeacherControls={true}
                tickingSoundEnabled={settings.audioSettings.ticking && settings.audioSettings.masterSound}
              />
            </div>
          </div>

          {/* Initial 6-second preparation alert banner */}
          {initialDelaySeconds > 0 && currentQuestionIndex === 0 && (
            <div className="py-1 px-3 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-300 text-xs font-bold text-center animate-pulse flex items-center justify-center gap-2">
              <span>⏳ استعد لبدء المسابقة.. يبدأ عداد وقت السؤال الأول بعد {initialDelaySeconds} ثوانٍ</span>
            </div>
          )}

          {/* Prominent Giant Contestant Answer Alert Banner */}
          {latestAnswerAlert && (
            <div className={`py-3 px-5 rounded-2xl border-2 shadow-2xl animate-bounce-soft flex flex-wrap items-center justify-center gap-3 text-center ${
              latestAnswerAlert.isCorrect
                ? 'bg-gradient-to-r from-emerald-950/95 via-slate-900 to-emerald-950/95 border-emerald-400 text-emerald-100 shadow-emerald-500/25'
                : 'bg-gradient-to-r from-rose-950/95 via-slate-900 to-rose-950/95 border-rose-400 text-rose-100 shadow-rose-500/25'
            }`}>
              <div className="flex items-center gap-2.5">
                <span className="text-2xl animate-pulse">⚡</span>
                <span className="text-sm md:text-base font-bold text-slate-300">أجاب المتسابق:</span>
                <span className="text-xl md:text-3xl font-black text-amber-300 px-3.5 py-1 rounded-xl bg-amber-500/20 border border-amber-400/60 shadow-lg drop-shadow-[0_2px_8px_rgba(245,158,11,0.5)]">
                  {latestAnswerAlert.name}
                </span>
                <span className="text-xs md:text-sm font-extrabold px-3 py-1 rounded-full bg-slate-800 text-sky-300 border border-slate-700">
                  {latestAnswerAlert.teamName}
                </span>
              </div>

              {latestAnswerAlert.isCorrect ? (
                <span className="bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 px-3.5 py-1 rounded-full text-xs md:text-sm font-black shadow-md">
                  {latestAnswerAlert.rank === 1 ? 'الأول 🥇 (+1000ن)' :
                   latestAnswerAlert.rank === 2 ? 'الثاني 🥈 (+800ن)' :
                   latestAnswerAlert.rank === 3 ? 'الثالث 🥉 (+650ن)' :
                   latestAnswerAlert.rank ? `المركز ${latestAnswerAlert.rank} (+${latestAnswerAlert.points}ن)` :
                   `إجابة صحيحة 🎯 (+${latestAnswerAlert.points}ن)`}
                </span>
              ) : (
                <span className="bg-rose-600 text-white px-3.5 py-1 rounded-full text-xs md:text-sm font-black shadow-md">
                  إجابة غير صحيحة ❌
                </span>
              )}
            </div>
          )}

          {/* Live response counter in interactive mode */}
          {settings.gameMode !== 'classic' && !isAnswerSubmitted && questionResponses.length > 0 && (
            <div className="py-2 px-4 rounded-xl bg-gradient-to-r from-amber-500/20 via-sky-500/20 to-amber-500/20 border-2 border-amber-400/60 shadow-lg flex items-center justify-between animate-fadeIn">
              <div className="flex items-center gap-2">
                <Zap className="w-5 h-5 text-amber-400 fill-current animate-bounce" />
                <span className="text-sm md:text-base font-black text-amber-300">
                  تم استلام إجابات ({questionResponses.length} {registeredPlayers.length > 0 ? `من ${registeredPlayers.length}` : ''}) متسابق ⚡
                </span>
              </div>
              <button
                type="button"
                onClick={handleEndInteractiveQuestion}
                className="px-4 py-1.5 bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 text-slate-950 font-black rounded-xl text-xs md:text-sm shadow-md transition-transform active:scale-95 cursor-pointer"
              >
                كشف النتيجة والدرجات فوراً 🚀
              </button>
            </div>
          )}

          {/* Question & 4 Answers Arena */}
          <QuestionCard
            question={currentQuestion}
            questionNumber={currentQuestionIndex + 1}
            totalQuestions={totalQuestions}
            activeTeam={activeTeam}
            onSelectOption={handleSelectOption}
            eliminatedOptionIndices={eliminatedOptions}
            selectedOptionIndex={selectedOptionIndex}
            revealedCorrectIndex={isAnswerSubmitted ? currentQuestion.correctAnswerIndex : null}
            isAnswerSubmitted={isAnswerSubmitted}
            disabled={isPaused || timeLeft <= 0}
            isInteractiveMode={settings.gameMode !== 'classic'}
          />

          {/* Overall Game Progress Bar & Teacher Quick Button */}
          <div className="bg-slate-950/70 py-1.5 px-3 rounded-xl border border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-2">
            <div className="flex-1 w-full">
              <div className="flex justify-between items-center text-[11px] font-semibold text-slate-400 mb-1">
                <span>تقدم المسابقة: السؤال {currentQuestionIndex + 1} من {totalQuestions}</span>
                <span className="font-mono text-amber-300 font-bold">{overallProgress}%</span>
              </div>
              <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-500 to-yellow-400 transition-all duration-500"
                  style={{ width: `${overallProgress}%` }}
                />
              </div>
            </div>

            <button
              onClick={() => setIsTeacherDashboardOpen(true)}
              className="px-2.5 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[11px] font-bold flex items-center gap-1 transition-all self-stretch sm:self-auto justify-center flex-shrink-0"
              title="فتح لوحة تحكم وإشراف المعلم"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
              <span>لوحة المعلم</span>
            </button>
          </div>

        </div>

        {/* Left Side (Natural Left in RTL): Team B (فريق المبدعين) Ladder */}
        <div className="order-3 lg:order-3 w-full lg:w-[210px] xl:w-[225px] flex-shrink-0 h-full flex flex-col justify-between">
          <ProgressLadder
            team={teamB}
            isActiveTeam={activeTeamId === 'teamB'}
            totalTeamQuestions={totalTeamBQuestions}
            teamHistory={teamBHistory}
            safeMilestones={settings.safeMilestones}
            colorTheme="pink"
            side="left"
          />
          {teamBPlayers.length > 0 && (
            <div className="mt-1 p-1 rounded-xl bg-pink-950/70 border border-pink-500/30 text-center">
              <span className="text-[10px] text-pink-300 font-bold block mb-0.5">أعضاء الفريق ({teamBPlayers.length}):</span>
              <div className="flex flex-wrap gap-1 justify-center max-h-12 overflow-y-auto custom-scrollbar">
                {teamBPlayers.map((p) => (
                  <span key={p.id} className="px-1.5 py-0.5 rounded bg-pink-900/60 text-pink-200 text-[10px] font-semibold truncate max-w-[85px]">
                    {p.name}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

      </div>

      {/* Answer Modal Feedback Overlay */}
      <AnswerModal
        isOpen={isAnswerModalOpen}
        isCorrect={selectedOptionIndex === currentQuestion.correctAnswerIndex || (questionResponses.length > 0 && questionResponses.some(r => r.isCorrect))}
        isTimeout={isTimeoutOccurred}
        question={currentQuestion}
        selectedOptionIndex={selectedOptionIndex}
        pointsAwarded={pointsAwarded}
        activeTeam={activeTeam}
        onNextQuestion={handleNextQuestion}
        isLastQuestion={currentQuestionIndex + 1 >= totalQuestions}
        streak={activeTeam.streak}
        audienceVotes={audienceLiveVotes}
        isInteractiveMode={settings.gameMode !== 'classic'}
        questionResponses={questionResponses}
        teamAName={teamA.name}
        teamBName={teamB.name}
        lastRemoteAnswerer={lastRemoteAnswerer}
      />

      {/* Lifeline: Audience Poll Modal */}
      <AudiencePollModal
        isOpen={isAudienceModalOpen}
        onClose={() => setIsAudienceModalOpen(false)}
        options={currentQuestion.options}
        correctIndex={currentQuestion.correctAnswerIndex}
        realVotes={audienceLiveVotes}
      />

      {/* Lifeline: Teacher Hint Modal */}
      <TeacherHintModal
        isOpen={isHintModalOpen}
        onClose={() => setIsHintModalOpen(false)}
        hint={currentQuestion.explanation}
        category={currentQuestion.category}
      />

      {/* Teacher Control Dashboard Modal */}
      <TeacherDashboard
        isOpen={isTeacherDashboardOpen}
        onClose={() => setIsTeacherDashboardOpen(false)}
        isPaused={isPaused}
        onTogglePause={handleTogglePause}
        activeTeamId={activeTeamId}
        onSwitchTurn={handleManualSwitchTurn}
        onAddSeconds={(s) => setTimeLeft((prev) => prev + s)}
        onResetTimer={() => setTimeLeft(effectiveTimeLimit)}
        onSkipQuestion={handleSkipQuestion}
        teamA={teamA}
        teamB={teamB}
        onAdjustScore={handleAdjustScore}
        onEndGameSafely={() => onGameEnd(history)}
        categories={categories}
        questions={allQuestions}
        onUpdateCategories={onUpdateCategories}
        onUpdateQuestions={onUpdateQuestions}
        subjectName={subjectName}
        onUpdateSubjectName={onUpdateSubjectName}
        onUpdateTeamName={handleUpdateTeamName}
      />

    </div>
  );
};
