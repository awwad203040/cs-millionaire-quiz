import { Question, GameSettings, AiConfig } from '../types';
import { DEFAULT_QUESTIONS, CATEGORIES } from '../data/defaultQuestions';
import { cleanQuestion, cleanOption } from './pdfParser';

const QUESTIONS_KEY = 'cs_millionaire_questions_v4';
const SETTINGS_KEY = 'cs_millionaire_settings_v5';
const CATEGORIES_KEY = 'cs_millionaire_categories_v1';
const SUBJECT_KEY = 'cs_millionaire_subject_v1';
const PASSWORD_KEY = 'cs_millionaire_password_v1';
const AI_CONFIG_KEY = 'cs_millionaire_ai_config_v1';
export const DEFAULT_PASSWORD = '9852002589';

export const DEFAULT_AI_CONFIG: AiConfig = {
  provider: 'gemini',
  geminiApiKey: '',
  geminiModel: 'gemini-3.5-flash-lite',
  ollamaUrl: 'http://127.0.0.1:11434',
  ollamaModel: 'qwen2.5:7b',
};

export const DEFAULT_SETTINGS: GameSettings = {
  gameMode: 'kahoot',
  timeLimitSeconds: 20, // 20 seconds for interactive race
  startingTeam: 'teamA',
  selectedCategories: [], // empty means all categories (190 questions)
  selectedDifficulties: ['easy', 'medium', 'hard', 'expert'],
  questionCount: 100, // 100 questions by default
  shuffleQuestions: true, // Default: Random selection across selected categories!
  shuffleOptions: false, // Keep options in the exact (أ، ب، ج، د) order as in the file
  enablePenalties: false,
  penaltyPoints: 50,
  safeMilestones: [5, 10],
  enabledLifelines: {
    fiftyFifty: true,
    teacherHint: true,
    extraTime: true,
    audienceVote: true,
  },
  audioSettings: {
    masterSound: true,
    music: true,
    sfx: true,
    ticking: true,
    volume: 0.8,
  },
  kahootSettings: {
    speedBonus: true,
    streakBonus: true,
    showOptionsOnDevices: true,
    maxPointsPerQuestion: 1000,
    shapesStyle: true,
  },
};

export const storageService = {
  getCategories(): string[] {
    try {
      const stored = localStorage.getItem(CATEGORIES_KEY);
      if (stored !== null) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          return parsed;
        }
      }
    } catch (e) {
      console.error('Failed to load categories', e);
    }
    return [...CATEGORIES];
  },

  saveCategories(categories: string[]): void {
    try {
      localStorage.setItem(CATEGORIES_KEY, JSON.stringify(categories));
    } catch (e) {
      console.error('Failed to save categories', e);
    }
  },

  getSubjectName(): string {
    try {
      const stored = localStorage.getItem(SUBJECT_KEY);
      if (stored && stored.trim()) {
        return stored.trim();
      }
    } catch (e) {
      console.error('Failed to load subject name', e);
    }
    return 'الحاسب الآلي';
  },

  saveSubjectName(name: string): void {
    try {
      const trimmed = name.trim();
      if (trimmed) {
        localStorage.setItem(SUBJECT_KEY, trimmed);
      }
    } catch (e) {
      console.error('Failed to save subject name', e);
    }
  },

  getPassword(): string {
    try {
      const stored = localStorage.getItem(PASSWORD_KEY);
      if (stored && stored.trim()) {
        return stored.trim();
      }
    } catch (e) {
      console.error('Failed to load password', e);
    }
    return DEFAULT_PASSWORD;
  },

  savePassword(password: string): void {
    try {
      const trimmed = password.trim();
      if (trimmed) {
        localStorage.setItem(PASSWORD_KEY, trimmed);
      }
    } catch (e) {
      console.error('Failed to save password', e);
    }
  },

  verifyPassword(candidate: string): boolean {
    return candidate === this.getPassword();
  },

  getQuestions(): Question[] {
    try {
      const stored = localStorage.getItem(QUESTIONS_KEY);
      if (stored !== null) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          if (parsed.length === 0) {
            return [];
          }
          const cleaned = parsed.map(q => ({
            ...q,
            question: cleanQuestion(q.question),
            options: Array.isArray(q.options) ? [
              cleanOption(q.options[0] || ''),
              cleanOption(q.options[1] || ''),
              cleanOption(q.options[2] || ''),
              cleanOption(q.options[3] || ''),
            ] as [string, string, string, string] : q.options,
          }));
          const needsSave = cleaned.some((q, i) => q.question !== parsed[i].question);
          if (needsSave) {
            this.saveQuestions(cleaned);
          }
          return cleaned;
        }
      }
    } catch (e) {
      console.error('Failed to load questions from storage', e);
    }
    // Default fallback (first run only)
    this.saveQuestions(DEFAULT_QUESTIONS);
    return DEFAULT_QUESTIONS;
  },

  saveQuestions(questions: Question[]): void {
    try {
      localStorage.setItem(QUESTIONS_KEY, JSON.stringify(questions));
    } catch (e) {
      console.error('Failed to save questions to storage', e);
    }
  },

  resetQuestionsToDefault(): Question[] {
    this.saveQuestions(DEFAULT_QUESTIONS);
    this.saveCategories([...CATEGORIES]);
    this.saveSubjectName('الحاسب الآلي');
    return DEFAULT_QUESTIONS;
  },

  getSettings(): GameSettings {
    try {
      const stored = localStorage.getItem(SETTINGS_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        const currentCats = this.getCategories().map(c => (c || '').trim());
        const rawSelected = Array.isArray(parsed.selectedCategories)
          ? parsed.selectedCategories.map((c: any) => typeof c === 'string' ? c.trim() : '').filter(Boolean)
          : [];
        const validCategories = rawSelected.length > 0 && currentCats.length > 0
          ? rawSelected.filter((c: string) => currentCats.some(cat => cat.toLowerCase() === c.toLowerCase()) || true)
          : rawSelected;
        const isInteractive = (parsed.gameMode || DEFAULT_SETTINGS.gameMode) !== 'classic';
        const resolvedTimeLimit = isInteractive
          ? (parsed.timeLimitSeconds === 60 ? 20 : (parsed.timeLimitSeconds || 20))
          : (parsed.timeLimitSeconds || 60);

        return {
          ...DEFAULT_SETTINGS,
          ...parsed,
          timeLimitSeconds: resolvedTimeLimit,
          selectedCategories: validCategories,
          shuffleQuestions: typeof parsed.shuffleQuestions === 'boolean' ? parsed.shuffleQuestions : true,
          audioSettings: {
            ...DEFAULT_SETTINGS.audioSettings,
            ...(parsed?.audioSettings || {}),
          },
          kahootSettings: {
            ...DEFAULT_SETTINGS.kahootSettings!,
            ...(parsed?.kahootSettings || {}),
          },
        };
      }
    } catch (e) {
      console.error('Failed to load settings', e);
    }
    return DEFAULT_SETTINGS;
  },

  saveSettings(settings: GameSettings): void {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch (e) {
      console.error('Failed to save settings', e);
    }
  },

  validateQuestion(q: any): string | null {
    if (!q || typeof q !== 'object') return 'كائن السؤال غير صالح.';
    if (!q.question || typeof q.question !== 'string' || q.question.trim().length < 5) {
      return 'نص السؤال قصير جداً أو مفقود.';
    }
    if (!q.category || typeof q.category !== 'string') {
      return 'تصنيف السؤال غير محدد.';
    }
    if (!['easy', 'medium', 'hard', 'expert'].includes(q.difficulty)) {
      return 'مستوى الصعوبة غير صالح (يجب أن يكون easy, medium, hard, expert).';
    }
    if (!Array.isArray(q.options) || q.options.length !== 4) {
      return 'يجب أن يحتوي السؤال على 4 خيارات بالضبط.';
    }
    for (let i = 0; i < 4; i++) {
      if (typeof q.options[i] !== 'string' || q.options[i].trim() === '') {
        return `الخيار رقم ${i + 1} فارغ أو غير صالح.`;
      }
    }
    // Check distinct options
    const uniqueOptions = new Set(q.options.map((o: string) => o.trim().toLowerCase()));
    if (uniqueOptions.size !== 4) {
      return 'يجب أن تكون الخيارات الأربعة مميزة وغير مكررة.';
    }
    if (
      typeof q.correctAnswerIndex !== 'number' ||
      q.correctAnswerIndex < 0 ||
      q.correctAnswerIndex > 3
    ) {
      return 'مؤشر الإجابة الصحيحة يجب أن يكون بين 0 و 3.';
    }
    return null; // valid
  },

  importQuestionsJSON(jsonString: string): { success: boolean; message: string; count?: number; newQuestions?: Question[] } {
    try {
      const data = JSON.parse(jsonString);
      const list = Array.isArray(data) ? data : data.questions;
      if (!Array.isArray(list) || list.length === 0) {
        return { success: false, message: 'الملف لا يحتوي على قائمة أسئلة صالحة.' };
      }

      const validQuestions: Question[] = [];
      const errors: string[] = [];

      list.forEach((item, idx) => {
        const error = this.validateQuestion(item);
        if (error) {
          errors.push(`السؤال ${idx + 1}: ${error}`);
        } else {
          validQuestions.push({
            id: item.id || `custom-${Date.now()}-${idx}`,
            category: item.category.trim(),
            difficulty: item.difficulty,
            points: Number(item.points) || (item.difficulty === 'easy' ? 100 : item.difficulty === 'medium' ? 200 : item.difficulty === 'hard' ? 300 : 500),
            question: item.question.trim(),
            options: [item.options[0].trim(), item.options[1].trim(), item.options[2].trim(), item.options[3].trim()],
            correctAnswerIndex: item.correctAnswerIndex,
            explanation: item.explanation?.trim() || 'لا يوجد شرح إضافي.',
            timeLimitSeconds: item.timeLimitSeconds,
          });
        }
      });

      if (validQuestions.length === 0) {
        return { success: false, message: `فشل الاستيراد:\n${errors.slice(0, 3).join('\n')}` };
      }

      // Merge with existing avoiding duplicate IDs
      const current = this.getQuestions();
      const currentIds = new Set(current.map(q => q.id));
      const filtered = validQuestions.filter(q => !currentIds.has(q.id));
      const combined = [...current, ...filtered];
      this.saveQuestions(combined);

      return {
        success: true,
        message: `تم بنجاح استيراد ${validQuestions.length} سؤالاً (${filtered.length} سؤال جديد أُضيف للبنك).`,
        count: validQuestions.length,
        newQuestions: combined,
      };
    } catch (e: any) {
      return { success: false, message: 'خطأ في قراءة ملف JSON: ' + (e?.message || 'صيغة غير صالحة') };
    }
  },

  exportQuestionsJSON(questions: Question[]): void {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(questions, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `cs_millionaire_questions_${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  },

  getAiConfig(): AiConfig {
    try {
      const stored = localStorage.getItem(AI_CONFIG_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        const rawModel = typeof parsed?.geminiModel === 'string' ? parsed.geminiModel.trim() : '';
        const deprecatedModels = new Set(['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash']);
        const resolvedModel = !rawModel || deprecatedModels.has(rawModel)
          ? DEFAULT_AI_CONFIG.geminiModel
          : rawModel;
        return {
          ...DEFAULT_AI_CONFIG,
          ...parsed,
          provider: parsed?.provider === 'ollama' || parsed?.provider === 'local_builtin' ? parsed.provider : 'gemini',
          geminiApiKey: typeof parsed?.geminiApiKey === 'string' ? parsed.geminiApiKey : '',
          geminiModel: resolvedModel,
          ollamaUrl: typeof parsed?.ollamaUrl === 'string' && parsed.ollamaUrl.trim() ? parsed.ollamaUrl.trim() : DEFAULT_AI_CONFIG.ollamaUrl,
          ollamaModel: typeof parsed?.ollamaModel === 'string' && parsed.ollamaModel.trim() ? parsed.ollamaModel.trim() : DEFAULT_AI_CONFIG.ollamaModel,
        };
      }
    } catch (e) {
      console.error('Failed to load AI config', e);
    }
    return { ...DEFAULT_AI_CONFIG };
  },

  saveAiConfig(config: AiConfig): void {
    try {
      localStorage.setItem(AI_CONFIG_KEY, JSON.stringify({
        ...DEFAULT_AI_CONFIG,
        ...config,
      }));
    } catch (e) {
      console.error('Failed to save AI config', e);
    }
  },
};
