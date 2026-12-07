export type Difficulty = 'easy' | 'medium' | 'hard' | 'expert';

export interface Question {
  id: string;
  category: string;
  difficulty: Difficulty;
  question: string;
  options: [string, string, string, string];
  correctAnswerIndex: number; // 0 to 3
  explanation: string;
  points: number;
  timeLimitSeconds?: number;
}

export type TeamId = 'teamA' | 'teamB';

export interface TeamLifelines {
  fiftyFifty: boolean;   // true if still available
  teacherHint: boolean;
  extraTime: boolean;
  audienceVote: boolean;
}

export interface TeamState {
  id: TeamId;
  name: string;
  score: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  attemptedCount: number;
  lifelines: TeamLifelines;
  color: string;
  streak?: number;
  lastPointsEarned?: number;
}

export interface InteractiveSettings {
  speedBonus: boolean;
  streakBonus: boolean;
  showOptionsOnDevices: boolean;
  maxPointsPerQuestion: number; // default 1000
  shapesStyle: boolean;
}

export type KahootSettings = InteractiveSettings;

export interface GameSettings {
  gameMode?: 'interactive' | 'classic' | 'kahoot';
  timeLimitSeconds: number; // default 60
  startingTeam: TeamId;
  selectedCategories: string[];
  selectedDifficulties: Difficulty[];
  questionCount: number; // e.g. 15
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  enablePenalties: boolean;
  penaltyPoints: number; // e.g. 50
  safeMilestones: number[]; // e.g. [5, 10]
  enabledLifelines: {
    fiftyFifty: boolean;
    teacherHint: boolean;
    extraTime: boolean;
    audienceVote: boolean;
  };
  audioSettings: {
    masterSound: boolean;
    music: boolean; // Background thinking music
    sfx: boolean; // Answer & reaction sound effects
    ticking: boolean; // Timer ticking sound
    volume: number; // 0 to 1
  };
  kahootSettings?: InteractiveSettings;
  interactiveSettings?: InteractiveSettings;
}

export interface AnswerHistoryRecord {
  questionNumber: number;
  questionId: string;
  questionText: string;
  category: string;
  difficulty: Difficulty;
  teamId: TeamId;
  selectedOptionIndex: number | null; // null if timeout
  correctOptionIndex: number;
  isCorrect: boolean;
  pointsEarned: number;
  timeSpentSeconds: number;
}

export interface PlayerResponse {
  playerId: string;
  playerName: string;
  teamId: 'teamA' | 'teamB' | 'audience';
  choice: number;
  isCorrect: boolean;
  pointsEarned: number;
  rank?: number; // 1 for first correct, 2 for second, etc.
  timeElapsedSeconds: number;
  timestamp: number;
}

export interface PlayerInfo {
  id: string;
  name: string;
  teamId: 'teamA' | 'teamB' | 'audience';
  joinedAt?: number;
  score?: number;
  streak?: number;
}

export type ScreenState = 'welcome' | 'setup' | 'game' | 'results' | 'bank';

export type AiProvider = 'gemini' | 'ollama' | 'local_builtin';

export type AiDifficultyMode = 'mixed' | Difficulty;

export interface AiConfig {
  provider: AiProvider;
  geminiApiKey: string;
  geminiModel: string;
  ollamaUrl: string;
  ollamaModel: string;
}

export interface BookPdfInspectResult {
  success: boolean;
  canceled?: boolean;
  filePath?: string;
  fileName?: string;
  fileSize?: number;
  totalPages?: number;
  pages?: { pageNumber: number; text: string }[];
  isLikelyScanned?: boolean;
  message?: string;
}

export interface AiGenerateRequest {
  provider: AiProvider;
  geminiApiKey?: string;
  geminiModel?: string;
  ollamaUrl?: string;
  ollamaModel?: string;
  filePath?: string;
  pdfBase64?: string;
  textContent?: string;
  startPage?: number;
  endPage?: number;
  questionCount: number;
  categoryName: string;
  subjectName?: string;
  difficultyMode: AiDifficultyMode;
  customPrompt?: string;
  useScannedPdf?: boolean;
}
