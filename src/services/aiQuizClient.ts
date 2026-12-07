import { AiGenerateRequest, Question } from '../types';
import { storageService } from './storage';

/**
 * Joins text from PDF pages within the inclusive [startPage, endPage] range.
 */
export function buildPageRangeText(
  pages: { pageNumber: number; text: string }[],
  startPage: number,
  endPage: number
): string {
  if (!pages || pages.length === 0) return '';
  const lo = Math.max(1, Math.min(startPage, endPage));
  const hi = Math.max(lo, Math.max(startPage, endPage));
  return pages
    .filter((p) => p.pageNumber >= lo && p.pageNumber <= hi)
    .map((p) => `[صفحة ${p.pageNumber}]\n${p.text || ''}`)
    .join('\n\n')
    .trim();
}

export async function checkOllamaConnection(
  ollamaUrl: string
): Promise<{ ok: boolean; models: string[]; message: string }> {
  if (window.electronAPI?.checkOllamaStatus) {
    return window.electronAPI.checkOllamaStatus(ollamaUrl);
  }
  const cleanUrl = (ollamaUrl || 'http://127.0.0.1:11434').trim().replace(/\/+$/, '');
  try {
    const res = await fetch(`${cleanUrl}/api/tags`);
    if (!res.ok) {
      return { ok: false, models: [], message: `فشل الاتصال بـ Ollama (${res.status}).` };
    }
    const data = await res.json();
    const models = Array.isArray(data.models)
      ? data.models.map((m: any) => m.name || m.model).filter(Boolean)
      : [];
    return {
      ok: true,
      models,
      message: models.length > 0
        ? `تم الاتصال بنجاح (${models.length} نموذج متاح محلياً).`
        : 'تم الاتصال بـ Ollama لكن لا توجد نماذج محملة.',
    };
  } catch {
    return {
      ok: false,
      models: [],
      message: 'تعذر الاتصال بخادم Ollama المحلي. تأكد من تشغيل البرنامج على جهازك.',
    };
  }
}

export async function verifyGeminiApiKey(
  apiKey: string,
  model = 'gemini-3.5-flash-lite'
): Promise<{ ok: boolean; message: string; models?: string[]; selectedModel?: string }> {
  if (window.electronAPI?.testGeminiKey) {
    return window.electronAPI.testGeminiKey({ apiKey, model });
  }
  const key = (apiKey || '').trim();
  if (!key) {
    return { ok: false, message: 'يرجى إدخال مفتاح Gemini API أولاً.' };
  }
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}?key=${encodeURIComponent(key)}`
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, message: data?.error?.message || `خطأ (${res.status})` };
    }
    return { ok: true, selectedModel: model, message: `المفتاح صالح والنموذج (${model}) جاهز للعمل ✅` };
  } catch {
    return { ok: false, message: 'تعذر الوصول إلى خادم Gemini. تأكد من اتصال الإنترنت.' };
  }
}

export async function generateQuestionsWithAi(
  req: AiGenerateRequest
): Promise<{ success: boolean; questions?: Question[]; message?: string }> {
  if (window.electronAPI?.generateAiQuestions) {
    return window.electronAPI.generateAiQuestions(req);
  }
  return {
    success: false,
    message: 'يتطلب توليد الأسئلة تشغيل البرنامج عبر تطبيق سطح المكتب (Electron).',
  };
}

export async function exportGeneratedQuestionsJson(
  questions: Question[],
  defaultName?: string
): Promise<{ success: boolean; canceled?: boolean; filePath?: string; message?: string }> {
  if (window.electronAPI?.saveQuestionsJson) {
    return window.electronAPI.saveQuestionsJson({ questions, defaultName });
  }
  storageService.exportQuestionsJSON(questions);
  return { success: true };
}
