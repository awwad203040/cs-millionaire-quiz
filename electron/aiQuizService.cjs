const fs = require('fs');

const DIFFICULTY_POINTS = {
  easy: 100,
  medium: 200,
  hard: 300,
  expert: 500,
};

function cleanEndpointUrl(url) {
  return (url || 'http://127.0.0.1:11434').trim().replace(/\/+$/, '');
}

function cleanOptionText(raw) {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/^[\(\[]?\s*[أإاابجدهـA-Da-d1-4]\s*[\)\]\.\-\:\/،]\s*/i, '')
    .replace(/[✅✓✔☑]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanQuestionText(raw) {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/^(?:سؤال\s*#?\d+|س\s*\d+|\d+\s*[\.\-\)\:])\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeAiQuestions(rawList, fallbackCategory, difficultyMode) {
  if (!Array.isArray(rawList)) return [];
  const valid = [];
  const seenQuestions = new Set();
  const diffCycle = ['easy', 'medium', 'hard', 'expert'];

  rawList.forEach((item, idx) => {
    if (!item || typeof item !== 'object') return;
    const qText = cleanQuestionText(item.question || item.text || item.prompt || '');
    if (!qText || qText.length < 5) return;

    const normKey = qText.toLowerCase();
    if (seenQuestions.has(normKey)) return;

    const rawOpts = Array.isArray(item.options)
      ? item.options
      : Array.isArray(item.choices)
      ? item.choices
      : [];
    if (rawOpts.length < 4) return;

    const opts = rawOpts.slice(0, 4).map((o) => cleanOptionText(String(o ?? '')));
    if (opts.some((o) => !o)) return;
    if (new Set(opts.map((o) => o.toLowerCase())).size < 4) return;

    let correctIdx = Number(
      item.correctAnswerIndex ?? item.correctIndex ?? item.answerIndex ?? item.correct_answer_index ?? 0
    );
    if (!Number.isInteger(correctIdx) || correctIdx < 0 || correctIdx > 3) {
      correctIdx = 0;
    }

    let diff = String(item.difficulty || '').toLowerCase();
    if (difficultyMode && difficultyMode !== 'mixed' && DIFFICULTY_POINTS[difficultyMode]) {
      diff = difficultyMode;
    } else if (!DIFFICULTY_POINTS[diff]) {
      diff = diffCycle[idx % diffCycle.length];
    }

    const cat =
      typeof item.category === 'string' && item.category.trim()
        ? item.category.trim()
        : (fallbackCategory || 'أسئلة من الكتاب').trim();

    const explanation =
      typeof item.explanation === 'string' && item.explanation.trim()
        ? item.explanation.trim()
        : 'تم توليد هذا السؤال من محتوى الكتاب.';

    seenQuestions.add(normKey);
    valid.push({
      id: `ai-${Date.now()}-${valid.length + 1}-${Math.random().toString(36).slice(2, 6)}`,
      category: cat,
      difficulty: diff,
      question: qText,
      options: [opts[0], opts[1], opts[2], opts[3]],
      correctAnswerIndex: correctIdx,
      explanation,
      points: DIFFICULTY_POINTS[diff] || 200,
    });
  });

  return valid;
}

function parseJsonFromAiText(rawText) {
  if (!rawText || typeof rawText !== 'string') {
    throw new Error('استجابة فارغة من نموذج الذكاء الاصطناعي.');
  }
  let cleaned = rawText.trim();
  // Remove markdown ```json ... ``` fences if present
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();

  try {
    const parsed = JSON.parse(cleaned);
    return Array.isArray(parsed) ? parsed : (parsed.questions || parsed.items || []);
  } catch {
    // Attempt extracting JSON object or array substring
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        const obj = JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
        if (Array.isArray(obj.questions)) return obj.questions;
        if (Array.isArray(obj.items)) return obj.items;
      } catch {
        // continue to array fallback
      }
    }
    const firstArr = cleaned.indexOf('[');
    const lastArr = cleaned.lastIndexOf(']');
    if (firstArr !== -1 && lastArr > firstArr) {
      const arr = JSON.parse(cleaned.slice(firstArr, lastArr + 1));
      if (Array.isArray(arr)) return arr;
    }
    throw new Error('تعذر قراءة مخرجات الذكاء الاصطناعي بصيغة JSON صالحة.');
  }
}

function buildQuizPrompt({
  questionCount,
  categoryName,
  subjectName,
  difficultyMode,
  customPrompt,
  startPage,
  endPage,
  hasInlinePdf,
  textExcerpt,
}) {
  const diffInstruction =
    difficultyMode && difficultyMode !== 'mixed'
      ? `اجعل جميع الأسئلة بمستوى صعوبة "${difficultyMode}".`
      : 'نوّع مستويات الصعوبة بالتساوي قدر الإمكان بين: "easy" و"medium" و"hard" و"expert".';

  const pageScopeNote =
    startPage && endPage
      ? `النطاق المستهدف في الكتاب: من صفحة ${startPage} إلى صفحة ${endPage} فقط.`
      : '';

  const customNote = customPrompt && customPrompt.trim()
    ? `توجيه إضافي من المعلم: ${customPrompt.trim()}`
    : '';

  return `أنت خبير تربوي في إعداد أسئلة المسابقات التعليمية لمادة "${subjectName || 'المسابقة'}".
المطلوب: توليد ${questionCount} سؤال اختيار من متعدد بالضبط (أو أقرب عدد ممكن إذا كان النص قصيراً) اعتماداً حصراً على المحتوى العلمي المرفق من الكتاب، دون تأليف معلومات من خارج النص.
${pageScopeNote}
${diffInstruction}
القسم الافتراضي عند غياب عناوين وحدات أو أقسام في المحتوى: "${categoryName || 'أسئلة من الكتاب'}".
${customNote}

شروط صارمة لصياغة كل سؤال:
1. كل سؤال يحتوي على نص سؤال واضح ودقيق وخالٍ من الأخطاء الإملائية (دون ترقيم في بدايته مثل 1- أو س1).
2. كل سؤال له 4 خيارات بالضبط متميزة وغير مكررة، بدون حروف الترقيم في بداية الخيارات (لا تكتب أ) أو 1-).
3. تحديد رقم الإجابة الصحيحة في الحقل correctAnswerIndex من 0 إلى 3 (بحيث يطابق موضع الإجابة الصحيحة داخل options).
4. توزيع الأسئلة حسب الوحدات والأقسام الموجودة فعلاً في المحتوى: ضع في حقل category اسم الوحدة أو القسم أو الدرس الذي جاء منه السؤال كما هو مكتوب في الكتاب (مثال: "الوحدة الأولى: تقنية رقمية")، ووزّع الأسئلة على الوحدات والأقسام بنسب متناسبة مع حجم كل منها في المحتوى، ولا تضع كل الأسئلة في قسم واحد إذا كان المحتوى مقسماً إلى وحدات أو أقسام. إذا لم توجد عناوين وحدات أو أقسام في المحتوى فاستخدم القسم الافتراضي أعلاه.
5. كتابة شرح موجز (سطر واحد) في حقل explanation يوضح سبب صحة الإجابة من النص.
6. أرجع النتيجة بصيغة JSON فقط بهذا الهيكل الدقيق:
{
  "questions": [
    {
      "question": "نص السؤال هنا؟",
      "options": ["الخيار الأول", "الخيار الثاني", "الخيار الثالث", "الخيار الرابع"],
      "correctAnswerIndex": 0,
      "difficulty": "easy",
      "category": "اسم الوحدة أو القسم الذي جاء منه السؤال كما في الكتاب",
      "explanation": "توضيح الإجابة من الكتاب"
    }
  ]
}
${hasInlinePdf ? '\nملاحظة: اعتمد على ملف PDF المرفق والتزم بنطاق الصفحات المحدد أعلاه.' : `\nالمحتوى المقتبس من الكتاب:\n"""\n${textExcerpt}\n"""`}`;
}

function splitTextIntoChunks(text, maxChunkChars) {
  const cleaned = (text || '').trim();
  if (!cleaned) return [];
  if (cleaned.length <= maxChunkChars) return [cleaned];

  const chunks = [];
  let cursor = 0;
  while (cursor < cleaned.length) {
    let end = Math.min(cursor + maxChunkChars, cleaned.length);
    if (end < cleaned.length) {
      const lastNewline = cleaned.lastIndexOf('\n', end);
      if (lastNewline > cursor + maxChunkChars * 0.6) {
        end = lastNewline;
      }
    }
    const part = cleaned.slice(cursor, end).trim();
    if (part) chunks.push(part);
    cursor = end;
  }
  return chunks;
}

async function checkOllamaStatus(ollamaUrl) {
  const baseUrl = cleanEndpointUrl(ollamaUrl);
  try {
    const res = await fetch(`${baseUrl}/api/tags`, {
      method: 'GET',
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      return { ok: false, models: [], message: `استجابة غير متوقعة من Ollama (${res.status}).` };
    }
    const data = await res.json();
    const models = Array.isArray(data.models)
      ? data.models.map((m) => m.name || m.model).filter(Boolean)
      : [];
    return {
      ok: true,
      models,
      message: models.length > 0
        ? `تم الاتصال بنجاح (${models.length} نموذج متاح محلياً).`
        : 'تم الاتصال بـ Ollama لكن لم يتم العثور على نماذج محملة بعد.',
    };
  } catch (err) {
    return {
      ok: false,
      models: [],
      message: 'تعذر الاتصال بخادم Ollama المحلي. تأكد من تشغيل برنامج Ollama على جهازك.',
      error: err?.message,
    };
  }
}

const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const GEMINI_PRIORITY_ORDER = [
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-3-flash',
  'gemini-3.0-flash',
  'gemini-3.5-pro',
  'gemini-2.5-flash-lite',
  'gemini-2.5-flash',
  'gemini-2.5-pro',
];

function sortGeminiModels(ids) {
  return [...new Set(ids)].sort((a, b) => {
    const ia = GEMINI_PRIORITY_ORDER.indexOf(a);
    const ib = GEMINI_PRIORITY_ORDER.indexOf(b);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return b.localeCompare(a);
  });
}

async function fetchAvailableGeminiModels(apiKey) {
  const key = (apiKey || '').trim();
  if (!key) return { ok: false, models: [], error: 'مفتاح API فارغ.' };
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}`,
    { method: 'GET', signal: AbortSignal.timeout(10000) }
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return {
      ok: false,
      models: [],
      error: data?.error?.message || `HTTP ${res.status}`,
    };
  }
  const rawModels = Array.isArray(data.models) ? data.models : [];
  const usable = rawModels
    .filter((m) =>
      Array.isArray(m.supportedGenerationMethods) &&
      m.supportedGenerationMethods.includes('generateContent')
    )
    .map((m) => String(m.name || '').replace(/^models\//, ''))
    .filter((id) => /^gemini-/i.test(id) && !/(embedding|imagen|veo|tts|audio|live|aqa|robotics|computer-use)/i.test(id));
  return { ok: true, models: sortGeminiModels(usable) };
}

function isModelUnavailableError(msg) {
  return /no longer available|not found|not supported for generateContent|deprecated|update your code to use/i.test(msg || '');
}

function isTransientGeminiError(msg, status) {
  return (
    status === 429 ||
    status === 503 ||
    /high demand|overloaded|RESOURCE_EXHAUSTED|UNAVAILABLE|try again later/i.test(msg || '')
  );
}

function extractSuggestedModelFromError(msg, failedModel) {
  if (!msg) return null;
  const matches = [...msg.matchAll(/models\/([a-z0-9._-]+)/gi)].map((m) => m[1]);
  return matches.find((id) => id && id !== failedModel) || null;
}

async function invokeGeminiGenerateContent({ apiKey, model, parts, responseMimeType, maxOutputTokens }) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const generationConfig = { temperature: 0.4 };
  if (responseMimeType) generationConfig.responseMimeType = responseMimeType;
  if (maxOutputTokens) generationConfig.maxOutputTokens = maxOutputTokens;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts }],
      generationConfig,
    }),
    signal: AbortSignal.timeout(120000),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

async function testGeminiConnection(apiKey, model = DEFAULT_GEMINI_MODEL) {
  const key = (apiKey || '').trim();
  if (!key) {
    return { ok: false, message: 'يرجى إدخال مفتاح Gemini API أولاً.' };
  }
  const requestedModel = (model || DEFAULT_GEMINI_MODEL).trim();
  try {
    const listRes = await fetchAvailableGeminiModels(key);
    if (!listRes.ok) {
      return { ok: false, message: `فشل التحقق من مفتاح Gemini: ${listRes.error}` };
    }

    const availableModels = listRes.models.length > 0 ? listRes.models : [DEFAULT_GEMINI_MODEL];
    const candidates = sortGeminiModels([
      requestedModel,
      ...GEMINI_PRIORITY_ORDER.filter((m) => availableModels.includes(m)),
      ...availableModels,
    ]);

    for (const candidate of candidates.slice(0, 4)) {
      const ping = await invokeGeminiGenerateContent({
        apiKey: key,
        model: candidate,
        parts: [{ text: 'Reply with OK' }],
        maxOutputTokens: 4,
      });
      if (ping.ok) {
        return {
          ok: true,
          models: availableModels,
          selectedModel: candidate,
          message:
            candidate !== requestedModel
              ? `تم تفعيل المفتاح وتحديث النموذج تلقائياً إلى (${candidate}) ✅`
              : `المفتاح صالح والنموذج (${candidate}) جاهز للعمل ✅`,
        };
      }
      const detail = ping.data?.error?.message || `HTTP ${ping.status}`;
      if (!isModelUnavailableError(detail)) {
        return { ok: false, models: availableModels, message: `فشل التحقق من مفتاح Gemini: ${detail}` };
      }
    }

    return {
      ok: false,
      models: availableModels,
      message: 'تعذر العثور على نموذج Gemini متاح لهذا المفتاح حالياً.',
    };
  } catch (err) {
    return {
      ok: false,
      message: 'تعذر الوصول إلى خادم Gemini. تأكد من اتصال الإنترنت أو صحة المفتاح.',
      error: err?.message,
    };
  }
}

async function callGemini({ apiKey, model, prompt, pdfBase64 }) {
  const cleanKey = (apiKey || '').trim();
  if (!cleanKey) {
    throw new Error('مفتاح Gemini API مفقود. يرجى إدخال المفتاح في إعدادات الأداة أو لوحة المعلم.');
  }

  const parts = [];
  if (pdfBase64) {
    parts.push({
      inline_data: {
        mime_type: 'application/pdf',
        data: pdfBase64,
      },
    });
  }
  parts.push({ text: prompt });

  const tried = new Set();
  const queue = [(model || DEFAULT_GEMINI_MODEL).trim(), ...GEMINI_PRIORITY_ORDER];
  let lastError = 'تعذر الاتصال بنموذج Gemini.';

  while (queue.length > 0) {
    const currentModel = queue.shift();
    if (!currentModel || tried.has(currentModel)) continue;
    tried.add(currentModel);

    const result = await invokeGeminiGenerateContent({
      apiKey: cleanKey,
      model: currentModel,
      parts,
      responseMimeType: 'application/json',
    });

    if (result.ok) {
      const text = result.data?.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || '')
        .join('\n')
        .trim();
      if (!text) {
        throw new Error('لم يُرجع Gemini أي نص. جرّب تقليل عدد الصفحات أو تغيير النموذج.');
      }
      return parseJsonFromAiText(text);
    }

    const detail = result.data?.error?.message || `HTTP ${result.status}`;
    lastError = detail;
    if (isTransientGeminiError(detail, result.status)) {
      // Model overloaded / rate-limited: wait briefly, then try the next model.
      await new Promise((resolve) => setTimeout(resolve, 2000));
      if (tried.size >= 5) break;
      continue;
    }
    if (!isModelUnavailableError(detail)) {
      throw new Error(`خطأ من Gemini API: ${detail}`);
    }

    // Put Google's explicitly recommended replacement first, plus live available models
    const suggested = extractSuggestedModelFromError(detail, currentModel);
    if (suggested && !tried.has(suggested)) {
      queue.unshift(suggested);
    }
    if (tried.size === 1) {
      const listRes = await fetchAvailableGeminiModels(cleanKey).catch(() => ({ ok: false, models: [] }));
      if (listRes.ok && Array.isArray(listRes.models)) {
        for (const m of listRes.models) {
          if (!tried.has(m) && !queue.includes(m)) queue.push(m);
        }
      }
    }
    if (tried.size >= 5) break;
  }

  throw new Error(`خطأ من Gemini API: ${lastError}`);
}

function buildShuffledOptions(correctOpt, distractorPool) {
  const cleanCorrect = (correctOpt || '').replace(/\s+/g, ' ').trim();
  const seen = new Set([cleanCorrect.toLowerCase()]);
  const distractors = [];

  for (const cand of distractorPool) {
    const c = (cand || '').replace(/\s+/g, ' ').trim();
    if (!c || c.length < 2 || c.length > 160) continue;
    const key = c.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    distractors.push(c);
    if (distractors.length >= 3) break;
  }

  const genericFallbacks = [
    'لا ينطبق مما ورد في النص',
    'تخزين مؤقت غير مرتبط بالمفهوم',
    'إجراء إداري خارج نطاق الدرس',
    'معالجة يدوية غير رقمية',
  ];
  for (const fb of genericFallbacks) {
    if (distractors.length >= 3) break;
    if (!seen.has(fb.toLowerCase())) {
      seen.add(fb.toLowerCase());
      distractors.push(fb);
    }
  }

  const combined = [cleanCorrect, ...distractors.slice(0, 3)];
  // Fisher-Yates shuffle while tracking correct answer index
  let correctIndex = 0;
  const indices = [0, 1, 2, 3];
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  const finalOptions = indices.map((origIdx, newPos) => {
    if (origIdx === 0) correctIndex = newPos;
    return combined[origIdx];
  });
  return { options: finalOptions, correctIndex };
}

/**
 * 100% Built-in Offline Book-to-MCQ Generator (zero internet, zero external software).
 * Extracts definitions, key-value terms, functions, classifications, and fill-in-the-blank facts.
 */
function generateOfflineRuleBasedQuestions({
  textContent,
  questionCount,
  categoryName,
  difficultyMode,
}) {
  const cleanedLines = (textContent || '')
    .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) =>
      l.length >= 12 &&
      !/^\[صفحة\s*\d+\]$/.test(l) &&
      !/^--\s*\d+\s*of\s*\d+\s*--$/i.test(l) &&
      !/^(?:صفحة|page)\s*\d+$/i.test(l)
    );

  // Build clean sentences preserving line breaks for structured items
  const rawSentences = [];
  for (const line of cleanedLines) {
    const parts = line.split(/(?<=[\.!\؟؛])\s+/).map((s) => s.trim()).filter(Boolean);
    for (const p of parts) {
      if (p.length >= 18 && p.length <= 260) {
        rawSentences.push(p.replace(/^[\-\•\*●▪►\d\.\)\:]+\s*/, '').trim());
      }
    }
  }

  const defEntries = [];   // { term, desc, source }
  const funcEntries = [];  // { subject, action, source }
  const listEntries = [];  // { topic, items, source }
  const keyTerms = [];     // distinct short terms for blank-filling distractors

  for (const s of rawSentences) {
    // 1. Colon pairs: "المفهوم: الشرح"
    const colonMatch = s.match(/^([^:]{3,55}?)\s*:\s*([^:]{10,150})$/);
    if (colonMatch) {
      const term = colonMatch[1].trim();
      const desc = colonMatch[2].replace(/[\.؛]+$/, '').trim();
      if (term.split(/\s+/).length <= 7 && !/^\d+$/.test(term)) {
        defEntries.push({ term, desc, source: s });
        keyTerms.push(term);
        continue;
      }
    }

    // 2. Explicit definition verbs
    const defMatch = s.match(
      /^(.{3,50}?)\s+(?:هو|هي|يعني|تعني|عبارة عن|يُعرّف بأنه|تُعرف بأنها|يمثل|تمثل)\s+(.{8,140})$/
    );
    if (defMatch) {
      const term = defMatch[1].replace(/^(?:إن|أن|فإن|حيث)\s+/, '').trim();
      const desc = defMatch[2].replace(/[\.؛]+$/, '').trim();
      if (term.split(/\s+/).length <= 7 && desc.length >= 8) {
        defEntries.push({ term, desc, source: s });
        keyTerms.push(term);
        continue;
      }
    }

    // 3. Purpose / Function statements
    const funcMatch = s.match(
      /^(.{3,50}?)\s+(يستخدم في|يستخدم ل|تستخدم في|تستخدم ل|يساعد على|تساعد على|يهدف إلى|تهدف إلى|يقوم ب|تقوم ب)\s*(.{8,140})$/
    );
    if (funcMatch) {
      const subject = funcMatch[1].trim();
      const action = `${funcMatch[2]} ${funcMatch[3]}`.replace(/[\.؛]+$/, '').trim();
      if (subject.split(/\s+/).length <= 7) {
        funcEntries.push({ subject, action, source: s });
        keyTerms.push(subject);
        continue;
      }
    }

    // 4. Classification / Lists
    const listMatch = s.match(
      /^(.{3,55}?)\s+(?:من أنواع|من أمثلة|ينقسم إلى|تنقسم إلى|تشمل|يشمل|يتكون من|تتكون من)\s+(.{10,160})$/
    );
    if (listMatch) {
      const topic = listMatch[1].trim();
      const items = listMatch[2]
        .replace(/[\.؛]+$/, '')
        .split(/\s*[،,\/]\s*|\s+و(?=[أ-يA-Za-z]{3,})/)
        .map((x) => x.trim())
        .filter((x) => x.length >= 3 && x.length <= 50);
      if (items.length >= 2) {
        listEntries.push({ topic, items, source: s });
        items.forEach((it) => keyTerms.push(it));
      }
    }

    // Collect parenthetical terms e.g. "البت (Bit)" or quoted terms
    const parenMatches = [...s.matchAll(/([أ-يA-Za-z0-9\-\s]{3,30})\s*\(([A-Za-z0-9\-\s]{2,25})\)/g)];
    for (const pm of parenMatches) {
      keyTerms.push(`${pm[1].trim()} (${pm[2].trim()})`);
    }
  }

  const allDescPool = [...defEntries.map((d) => d.desc), ...funcEntries.map((f) => f.action)];
  const allTermPool = [...new Set([...keyTerms, ...defEntries.map((d) => d.term), ...funcEntries.map((f) => f.subject)])];

  const candidateQs = [];
  const usedStems = new Set();
  const diffCycle = ['easy', 'medium', 'hard', 'expert'];

  const pushCandidate = (question, correctOpt, distractorPool, explanation) => {
    const stemKey = question.toLowerCase();
    if (usedStems.has(stemKey)) return;
    const { options, correctIndex } = buildShuffledOptions(correctOpt, distractorPool);
    if (new Set(options.map((o) => o.toLowerCase())).size < 4) return;
    usedStems.add(stemKey);

    const idx = candidateQs.length;
    const diff =
      difficultyMode && difficultyMode !== 'mixed' && DIFFICULTY_POINTS[difficultyMode]
        ? difficultyMode
        : diffCycle[idx % diffCycle.length];

    candidateQs.push({
      id: `local-${Date.now()}-${idx + 1}-${Math.random().toString(36).slice(2, 6)}`,
      category: categoryName || 'أسئلة من الكتاب',
      difficulty: diff,
      question,
      options,
      correctAnswerIndex: correctIndex,
      explanation: `المرجع في الكتاب: ${explanation}`,
      points: DIFFICULTY_POINTS[diff] || 200,
    });
  };

  // Generate definition questions (forward & reverse)
  for (let i = 0; i < defEntries.length && candidateQs.length < questionCount; i++) {
    const entry = defEntries[i];
    const otherDescs = allDescPool.filter((d) => d !== entry.desc);
    pushCandidate(
      `ما المقصود بـ «${entry.term}»؟`,
      entry.desc,
      otherDescs,
      entry.source
    );
    if (candidateQs.length >= questionCount) break;
    if (i % 2 === 1 && allTermPool.length >= 4) {
      const otherTerms = allTermPool.filter((t) => t !== entry.term);
      pushCandidate(
        `ما المصطلح الذي يُعرّف بأنه: «${entry.desc}»؟`,
        entry.term,
        otherTerms,
        entry.source
      );
    }
  }

  // Generate function / purpose questions
  for (const f of funcEntries) {
    if (candidateQs.length >= questionCount) break;
    const otherFuncs = allDescPool.filter((d) => d !== f.action);
    pushCandidate(
      `ما الوظيفة أو الاستخدام الصحيح لـ «${f.subject}»؟`,
      f.action,
      otherFuncs,
      f.source
    );
  }

  // Generate list / classification questions
  for (const l of listEntries) {
    if (candidateQs.length >= questionCount) break;
    const correctItem = l.items[0];
    const distractorItems = allTermPool.filter((t) => !l.items.includes(t) && t !== l.topic);
    pushCandidate(
      `أيٌّ مما يلي يُعد ضمن مكونات أو أمثلة «${l.topic}»؟`,
      correctItem,
      distractorItems,
      l.source
    );
  }

  // Fallback: informative fill-in-the-blank MCQs from rich textbook sentences
  if (candidateQs.length < questionCount) {
    for (const s of rawSentences) {
      if (candidateQs.length >= questionCount) break;
      if (s.length < 30 || s.length > 165) continue;

      // Prefer blanking a known term inside the sentence, or a 5+ char key word
      let targetTerm = allTermPool.find((t) => t.length >= 4 && t.length <= 35 && s.includes(t));
      if (!targetTerm) {
        const words = s.split(/\s+/).filter((w) => /^[أ-يA-Za-z]{5,24}$/.test(w));
        if (words.length >= 4) {
          targetTerm = words[Math.floor(words.length / 2)];
        }
      }
      if (!targetTerm) continue;

      const blanked = s.replace(targetTerm, ' ( ........ ) ');
      if (blanked === s) continue;
      const otherTerms = allTermPool.filter((t) => t !== targetTerm && !s.includes(t));
      pushCandidate(
        `أكمل العبارة التالية وفقاً لمحتوى الكتاب:\n«${blanked}»`,
        targetTerm,
        otherTerms,
        s
      );
    }
  }

  return candidateQs.slice(0, questionCount);
}

async function callOllama({ ollamaUrl, model, prompt }) {
  const baseUrl = cleanEndpointUrl(ollamaUrl);
  let cleanModel = (model || 'qwen2.5:7b').trim();

  const sendChat = async (targetModel) => {
    let res;
    try {
      res = await fetch(`${baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: targetModel,
          stream: false,
          format: 'json',
          options: { temperature: 0.35 },
          messages: [
            {
              role: 'system',
              content: 'أنت مساعد تعليمي متخصص يُرجع مخرجات JSON صالحة فقط لأسئلة اختيار من متعدد باللغة العربية.',
            },
            {
              role: 'user',
              content: prompt,
            },
          ],
        }),
        signal: AbortSignal.timeout(180000),
      });
    } catch {
      throw new Error(
        `تعذر الاتصال بخادم Ollama المحلي (${baseUrl}). تأكد من تثبيت وتشغيل برنامج Ollama على جهازك أولاً، أو اختر وضع «المولّد المحلي المدمج ⚡» الذي يعمل أوفلاين بدون برامج إضافية.`
      );
    }
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  };

  let result = await sendChat(cleanModel);
  if (!result.ok) {
    const detail = result.data?.error || `HTTP ${result.status}`;
    if (/not found|try pulling/i.test(detail)) {
      const statusRes = await checkOllamaStatus(baseUrl);
      if (statusRes.ok && statusRes.models.length > 0) {
        result = await sendChat(statusRes.models[0]);
      }
    }
  }

  if (!result.ok) {
    const detail = result.data?.error || `HTTP ${result.status}`;
    throw new Error(`خطأ من Ollama المحلي: ${detail}`);
  }

  const text = result.data?.message?.content || result.data?.response || '';
  return parseJsonFromAiText(text);
}

async function generateAiQuestions(req, onProgress) {
  const provider =
    req.provider === 'ollama' || req.provider === 'local_builtin'
      ? req.provider
      : 'gemini';
  const totalCount = Math.max(1, Math.min(150, Number(req.questionCount) || 15));
  const categoryName = (req.categoryName || 'أسئلة من الكتاب').trim();
  const subjectName = (req.subjectName || 'المسابقة').trim();
  const difficultyMode = req.difficultyMode || 'mixed';
  const customPrompt = req.customPrompt || '';

  let allGenerated = [];

  if (provider === 'local_builtin') {
    if (req.useScannedPdf) {
      throw new Error(
        'ملف الـ PDF يبدو مصوراً (صور بدون نص قابل للنسخ). المولّد المحلي المدمج يحتاج نصاً قابلاً للقراءة؛ يمكنك لصق نص الدرس يدوياً أو استخدام وضع Gemini السحابي للكتب المصورة.'
      );
    }
    const sourceText = (req.textContent || '').trim();
    if (sourceText.length < 40) {
      throw new Error('النص المستخرج من النطاق المحدد قصير جداً لتوليد أسئلة. جرّب توسيع نطاق الصفحات أو لصق نص أطول.');
    }
    if (onProgress) {
      onProgress({
        currentBatch: 1,
        totalBatches: 1,
        generatedCount: 0,
        message: 'جاري تحليل نصوص الكتاب محلياً واستخراج الأسئلة بدون إنترنت...',
      });
    }
    return generateOfflineRuleBasedQuestions({
      textContent: sourceText,
      questionCount: totalCount,
      categoryName,
      difficultyMode,
    });
  }

  if (req.useScannedPdf) {
    if (provider === 'ollama') {
      throw new Error(
        'ملف الـ PDF يبدو مصوراً (صور بدون نص قابل للنسخ). الوضع المحلي (Ollama) يحتاج نصاً قابلاً للقراءة؛ يمكنك التبديل إلى وضع Gemini السحابي لقراءة الكتب المصورة مباشرةً أو لصق النص يدوياً.'
      );
    }

    let b64 = req.pdfBase64 || '';
    if (!b64 && req.filePath && fs.existsSync(req.filePath)) {
      const fileStat = fs.statSync(req.filePath);
      if (fileStat.size > 18 * 1024 * 1024) {
        throw new Error(
          'حجم ملف الـ PDF المصور يتجاوز 18 ميجابايت. يُرجى تقسيم الفصل المطلوب إلى ملف أصغر ثم رفعه.'
        );
      }
      b64 = fs.readFileSync(req.filePath).toString('base64');
    } else if (b64 && Buffer.byteLength(b64, 'base64') > 18 * 1024 * 1024) {
      throw new Error('حجم ملف الـ PDF المصور يتجاوز 18 ميجابايت. يُرجى رفع الفصل المطلوب فقط.');
    }

    if (!b64) {
      throw new Error('تعذر قراءة بيانات ملف الـ PDF المصور.');
    }

    if (onProgress) {
      onProgress({ currentBatch: 1, totalBatches: 1, generatedCount: 0, message: 'جاري إرسال الصفحات المصورة إلى Gemini لتوليد الأسئلة...' });
    }

    const prompt = buildQuizPrompt({
      questionCount: totalCount,
      categoryName,
      subjectName,
      difficultyMode,
      customPrompt,
      startPage: req.startPage,
      endPage: req.endPage,
      hasInlinePdf: true,
      textExcerpt: '',
    });

    const rawQs = await callGemini({
      apiKey: req.geminiApiKey,
      model: req.geminiModel,
      prompt,
      pdfBase64: b64,
    });
    allGenerated = normalizeAiQuestions(rawQs, categoryName, difficultyMode);
  } else {
    const sourceText = (req.textContent || '').trim();
    if (sourceText.length < 40) {
      throw new Error('النص المستخرج من النطاق المحدد قصير جداً لتوليد أسئلة. جرّب توسيع نطاق الصفحات أو لصق نص كافٍ.');
    }

    const maxCharsPerBatch = provider === 'gemini' ? 14000 : 5500;
    const chunks = splitTextIntoChunks(sourceText, maxCharsPerBatch);
    const maxBatches = Math.min(chunks.length, Math.max(1, Math.ceil(totalCount / 5)));
    const activeChunks = chunks.slice(0, maxBatches);

    let remaining = totalCount;
    for (let i = 0; i < activeChunks.length; i++) {
      const batchesLeft = activeChunks.length - i;
      const batchTarget = Math.max(1, Math.ceil(remaining / batchesLeft));

      if (onProgress) {
        onProgress({
          currentBatch: i + 1,
          totalBatches: activeChunks.length,
          generatedCount: allGenerated.length,
          message: `جاري توليد الدفعة ${i + 1} من ${activeChunks.length} (${provider === 'gemini' ? 'Gemini API' : 'Ollama المحلي'})...`,
        });
      }

      const prompt = buildQuizPrompt({
        questionCount: batchTarget,
        categoryName,
        subjectName,
        difficultyMode,
        customPrompt,
        startPage: req.startPage,
        endPage: req.endPage,
        hasInlinePdf: false,
        textExcerpt: activeChunks[i],
      });

      let rawQs;
      try {
        rawQs =
          provider === 'gemini'
            ? await callGemini({ apiKey: req.geminiApiKey, model: req.geminiModel, prompt })
            : await callOllama({ ollamaUrl: req.ollamaUrl, model: req.ollamaModel, prompt });
      } catch (err) {
        // Keep questions already generated; only fail if nothing succeeded.
        if (allGenerated.length === 0 && i === activeChunks.length - 1) throw err;
        continue;
      }

      const normalized = normalizeAiQuestions(rawQs, categoryName, difficultyMode);
      const existingSet = new Set(allGenerated.map((q) => q.question.toLowerCase()));
      for (const q of normalized) {
        if (!existingSet.has(q.question.toLowerCase())) {
          allGenerated.push(q);
          existingSet.add(q.question.toLowerCase());
        }
      }
      remaining = Math.max(0, totalCount - allGenerated.length);
      if (remaining <= 0) break;
    }
  }

  return allGenerated.slice(0, totalCount);
}

module.exports = {
  checkOllamaStatus,
  testGeminiConnection,
  generateAiQuestions,
};
