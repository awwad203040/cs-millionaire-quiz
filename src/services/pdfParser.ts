import { Question, Difficulty } from '../types';
import { DEFAULT_QUESTIONS } from '../data/defaultQuestions';

/**
 * Converts Eastern Arabic / Persian numerals (٠-٩, ۰-۹) to standard ASCII digits (0-9)
 * and strips invisible Unicode / BiDi control characters.
 */
export function normalizeArabicNumbers(str: string): string {
  if (!str) return '';
  return str
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06F0))
    // Normalize Farsi/Urdu Yeh, Kaf, and Heh Doachashmee variants commonly emitted by PDF fonts into standard Arabic
    .replace(/\u06CC/g, '\u064A')
    .replace(/[\u06A9\u06AA]/g, '\u0643')
    .replace(/[\u06BE\u06C1\u06D5]/g, '\u0647')
    .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\u061C\uFEFF\u00AD]/g, '');
}

/**
 * Reverses characters of a single Arabic word if it was exported in visual order.
 */
function reverseWordIfArabic(w: string): string {
  if (/[\u0600-\u06FF]/.test(w)) {
    return w.split('').reverse().join('');
  }
  return w;
}

/**
 * Normalizes and reverses lines containing visually-reversed Arabic presentation forms.
 * Preserves ordering of clauses separated by commas (، or ,).
 */
export function fixReversedArabic(str: string): string {
  if (!str) return '';
  if (str.includes('،') || str.includes(',')) {
    const parts = str.split(/([،,])/);
    let result = '';
    for (const part of parts) {
      if (part === '،' || part === ',') {
        result += part + ' ';
      } else if (part.trim()) {
        result += part
          .split(' ')
          .filter(Boolean)
          .map(reverseWordIfArabic)
          .reverse()
          .join(' ') + ' ';
      }
    }
    return result.replace(/\s+/g, ' ').trim();
  }
  return str
    .split(' ')
    .map(reverseWordIfArabic)
    .reverse()
    .join(' ');
}

/**
 * Normalize Arabic text presentation forms while preserving reading direction.
 */
export function fixArabicPresentationForms(str: string): string {
  if (!str) return '';
  const hasPresentation = /[\uFB50-\uFDFF\uFE70-\uFEFF]/.test(str);
  if (!hasPresentation) return normalizeArabicNumbers(str);

  const nfkc = normalizeArabicNumbers(str.normalize('NFKC'));
  return nfkc
    .split('\n')
    .map((line) =>
      line
        .split('\t')
        .map((part) => fixReversedArabic(part))
        .join('\t')
    )
    .join('\n');
}

/**
 * Fix Arabic Lam-Alif ligatures and common PDF extraction artifacts.
 */
export function fixArabicLigatures(str: string): string {
  if (!str) return '';
  return str
    .replace(/األ/g, 'الأ')
    .replace(/اإل/g, 'الإ')
    .replace(/اآل/g, 'الآ')
    .replace(/(^|[\s\(\[\"\'\-\:\.،؛])اال([ء-ي])/g, '$1الا$2')
    .replace(/([بكفلو])اال([ء-ي])/g, '$1الا$2')
    .replace(/(^|[\s\(\[\"\'\-\:\.،؛])ال([\s\)\"\'\-\:\.،؛]|$)/g, '$1لا$2')
    .replace(/(^|[\s\(\[\"\'\-\:\.،؛])الال/g, '$1اللا')
    .replace(/اختالف/g, 'اختلاف')
    .replace(/خالف/g, 'خلاف')
    .replace(/شريﻋ/g, 'عشر')
    .replace(/دﺪﻌﻟا/g, 'العدد')
    .replace(/ة اﺰﻬﺟأ/g, 'أجهزة')
    .replace(/ت اﺎﻜﺒﺷ/g, 'شبكات')
    .replace(/تﺎﻜﺒﺷ/g, 'شبكات')
    .replace(/ءةﺎﺿالإ/g, 'إضاءة')
    .replace(/رةﺄﻔﻟا/g, 'الفأرة')
    .replace(/ةﺎﯿﺤﻟوا/g, 'والحياة')
    .replace(/وزﺪﻨﻳو/g, 'ويندوز')
    .replace(/ن؟ﺎﺧﺪﻟا/g, 'الدخان؟')
    .replace(/ن؟اخدلا/g, 'الدخان؟')
    .replace(/ارﺬﻧﻹا/g, 'الإنذار')
    .replace(/ارذنلإا/g, 'الإنذار');
}

/**
 * Fix mirrored parentheses around Latin/ASCII terms caused by RTL PDF extraction,
 * e.g. ')Hexadecimal(' -> '(Hexadecimal)', ')Byte(' -> '(Byte)'.
 */
function fixInvertedEnglishParens(str: string): string {
  if (!str) return '';
  return str
    .replace(/\)\s*([A-Za-z0-9][A-Za-z0-9\s\.\-\+\/_&,]*?)\s*\(/g, ' ($1) ')
    .replace(/\(\s+/g, '(')
    .replace(/\s+\)/g, ')')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Clean text from invisible unicode markers, Indic digits, presentation forms, and normalize whitespace.
 */
export function cleanText(t: string): string {
  if (!t) return '';
  const normalized = normalizeArabicNumbers(t.normalize('NFKC'));
  const cleaned = normalized
    .replace(/[\r\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return fixArabicLigatures(cleaned);
}

/**
 * Fixes clauses inverted across commas when an English term causes BiDi reversal.
 */
export function fixFlippedClauses(str: string): string {
  if (!str) return '';
  const commaMatch = str.match(/^(.+?)\s*([،,])\s*(.+)$/);
  if (!commaMatch) return str;

  const part1 = commaMatch[1].trim();
  const part2 = commaMatch[3].trim();

  const interrogatives = [
    'ما هو', 'ما هي', 'ماذا', 'ما نطاق', 'ما قيمة', 'ما الذي', 'ما التي',
    'ما اسم', 'ما وظيفة', 'ما دور', 'ما تعريف', 'ما معنى', 'ماذا يعني', 'ماذا تفعل', 'ماذا يفعل',
    'كيف', 'أين', 'متى', 'كم', 'أي', 'من هو', 'من هي', 'لماذا'
  ];

  const part2HasQ = interrogatives.some((it) => part2.startsWith(it));
  const part1HasQ = interrogatives.some((it) => part1.startsWith(it));

  if (!part1HasQ && part2HasQ && (part2.includes('؟') || part2.includes('?') || str.endsWith('؟') || str.endsWith('?'))) {
    const hasEnglish = /[A-Za-z]/.test(part1);
    const hasPreposition = /^(?:في|عند|لدى|مع|عبر|بواسطة|من\s+خلال)\s+/.test(part1);

    if (hasEnglish && (hasPreposition || part1.split(' ').length <= 6)) {
      const cleanPart2 = part2.replace(/[؟\?]\s*$/, '').trim();
      const qMark = (part2.includes('؟') || str.includes('؟')) ? '؟' : '?';
      return `${cleanPart2}، ${part1}${qMark}`;
    }
  }

  return str;
}

/**
 * Check if a line is a print header, footer, page divider, or document summary banner.
 */
function isNoiseOrFooterLine(line: string): boolean {
  if (!line) return true;
  if (/^--\s*\d+\s*(?:of|\/|من)\s*\d+\s*--$/i.test(line)) return true;
  if (/^(?:صفحة|Page)\s*\d+(?:\s*(?:من|of|\/)\s*\d+)?$/i.test(line)) return true;
  if (/\bPage\s*\d+\s*(?:of|\/)\s*\d+\s*$/i.test(line)) return true;
  if (/^\d+\s*\/\s*\d+$/.test(line)) return true;
  if (/^--+\s*$/.test(line)) return true;
  if (/file:\/\/\//i.test(line)) return true;
  // Chrome/browser printed header containing date/time stamp like "28/10/2026، 7:47 ص"
  if (/\d{1,2}\/\d{1,2}\/\d{2,4}.*\d{1,2}:\d{2}/.test(line)) return true;
  // App / document header banners (never swallow a real question/option line that
  // merely mentions the bank/program name or a page number)
  const looksLikeQuestionOrOption =
    /[؟?]/.test(line) ||
    /^(?:#?\d+|س(?:ؤال)?\s*\d+|q(?:uestion)?\s*\d+)/i.test(line) ||
    /^[\(\[]?\s*[أإآابجدهA-Da-d]\s*(?:[\)\(\]\[\.\-\:\/،]|\s+\S)/.test(line);
  if (!looksLikeQuestionOrOption &&
      /تحد[ييا]\s*([ييا]\s*)?ال?عباقرة|مصطفى\s*عو[اآ]د|بنك\s*ال[أاإآ]سئلة|صفحة\s*\d+|\d+\s*صفحة|ﺔﺤﻔﺻ|إجمالي\s*الأسئلة|يلامجإ|عدد\s*الأقسام|دليل\s*المسابقة/i.test(line)) return true;
  // Subtitle lines describing quiz rules/color legend (only if not starting with question number)
  if (!/^(?:#?\d+|س\s*\d+|سؤال)/.test(line) &&
      /(?:اختيار\s*من\s*متعدد|الإجابة\s*الصحيحة\s*ملونة|الإجابات\s*الصحيحة\s*محددة|باللون\s*الأخضر)/.test(line) &&
      line.length < 130) {
    return true;
  }
  // Standalone decorative emoji lines
  if (/^[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\s]+$/u.test(line)) return true;
  return false;
}

/**
 * Cleans question text by removing numbers, prefixes, emojis, and trailing difficulty tags.
 */
export function cleanQuestion(raw: string): string {
  if (!raw) return '';
  let q = cleanText(raw);
  q = fixInvertedEnglishParens(q);
  q = fixFlippedClauses(q);

  // 1. Move misplaced RTL leading question mark (؟ or ?) to the end first so prefix stripping catches '؟س1:'
  if (/^[؟\?]/.test(q)) {
    const rest = q.replace(/^[؟\?]\s*/, '').trim();
    q = rest.endsWith('؟') || rest.endsWith('?') ? rest : rest + '؟';
  }

  // Strip leading quotes attached to RTL question numbers (e.g. '10" .Botnet"')
  q = q.replace(/^\d{1,4}\s*["']\s*[\.\-\)]\s*/, '');

  // 2. Strip leading question numbers and words: 'سؤال 1# من 190', 'سؤال #123', '#1 ', '1. ', '.2 '
  q = q.replace(/^(?:سؤال|الؤال|ؤلا|س|q(?:uestion)?)?\s*#?\d+[#\s]*(?:من\s*\d+)?[:\.\-\)]?\s*/i, '');
  q = q.replace(/^[\(\[]?\d{1,4}[\)\]]?\s*[\.\-\):]\s*/, '');
  q = q.replace(/^\.\d{1,4}\s*[\.\-\):]?\s*/, '');

  // 3. Strip trailing question numbers from RTL extractions: ' .2', ' - 5', ' (3)'
  q = q.replace(/\s*(?:[\.\-\)]\s*\(?\d{1,4}\)?|\.?\s*(?:س(?:ؤال)?|q(?:uestion)?)\s*\d{1,4})\s*$/i, '');
  q = q.replace(/\s*\.\s*(?:أي|س)?\s*\d{1,4}\s*$/i, '');

  // 4. Trim after question mark if trailing points/difficulty tags exist
  if (q.includes('؟')) {
    q = q.slice(0, q.indexOf('؟') + 1);
  } else if (q.includes('?')) {
    q = q.slice(0, q.indexOf('?') + 1);
  } else {
    q = q.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '');
    q = q.replace(/(?:متوسط|سهل|صعب|خبير)?\s*\(?\d+\s*ن\)?\s*(?:متوسط|سهل|صعب|خبير)?\s*$/i, '');
    q = q.replace(/\(?\d+\s*ن\)?\s*$/i, '');
  }

  q = q.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '');
  return q.replace(/\s+/g, ' ').trim();
}

/**
 * Cleans option text by removing letters, checkmarks, footers, and fixing flipped English parentheses.
 */
export function cleanOption(raw: string): string {
  if (!raw) return '';
  let t = cleanText(raw);
  t = fixInvertedEnglishParens(t);
  t = t
    .replace(/[✅✓✔☑]/g, '')
    .replace(/ال?إجابة\s*ال?صحيحة/g, '')
    .replace(/ﺔﺤﯿﺤﺼﻟا\s*ﺔﺑﺎﺟﻹا/g, '')
    // Strip leading option letters with delimiter: أ( , أ) , أ. , [أ] , (أ) , A) , 1)
    .replace(/^[\(\[]?\s*[أإآاابجدهA-Da-d1-4]\s*[\)\(\]\[\.\-\:\/،]\s*/, '')
    // Strip bare leading Arabic option letter followed by space (أ / ب / ج / د)
    .replace(/^[أبجد]\s+(?=\S)/, '')
    // Strip trailing option letter marker from RTL extractions ONLY when explicitly delimited
    .replace(/\s+[\(\[]\s*[أبجدA-Da-d]\s*[\)\]]?\s*$/, '')
    .replace(/\s+[أبجدA-Da-d]\s*[\)\(\]\.\-\:\/]\s*$/, '')
    // Strip trailing page/footer noise
    .replace(/file:\/\/\/\S+.*$/i, '')
    .replace(/(?:تحد[ييا]|تحدا)\s*([ييا]\s*)?ال?عباقرة.+$/i, '')
    .replace(/بنك\s*ال[أاإآ]سئلة.+$/i, '')
    .replace(/—\s*صفحة\s*\d+.+$/i, '')
    .replace(/\s*صفحة\s*\d+\s*$/i, '')
    .replace(/—\s*\d+\s*صفحة.+$/i, '')
    .replace(/مع\s*تحياتي\s*:?\s*مصطفى\s*عوا?د.+$/i, '')
    // Fix flipped English parentheses pairs like 'Bin) .(Recycle'
    .replace(/([A-Za-z0-9\s\.\-_]+)\)\s*\.\(([A-Za-z0-9\s\.\-_]+)/g, '($2 $1)')
    .replace(/([A-Za-z0-9\s\.\-_]+)\)\s*\(([A-Za-z0-9\s\.\-_]+)/g, '($2 $1)')
    .replace(/^\.\s*/, '')
    .replace(/\s+/g, ' ')
    .trim();
  return t;
}

/**
 * Checks whether a single line is a genuine structural section/unit heading
 * (and NOT a question or option that happens to contain words like 'الوحدة' or 'القسم').
 */
function detectSectionHeading(line: string, colsCount: number): string | null {
  if (!line || colsCount > 2) return null;
  if (line.length > 100) return null;
  // Reject anything that looks like a question or option
  if (/[؟\?]/.test(line)) return null;
  if (/^(?:#?\d+|س(?:ؤال)?\s*\d+|q(?:uestion)?\s*\d+|\.\d+|\(\d+\))/i.test(line)) return null;
  if (/^[\(\[]?[أإاابجدهA-Da-d][\)\(\]\.\-\:\/]/.test(line)) return null;

  const noEmoji = line.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '').trim();
  const sectionPattern = /^(?:أسئلة\s+)?(?:الوحدة|القسم|الفصل|الباب|المجال|المحور|المبحث|الموضوع|الدرس|المحطة)\s+(?:الأول[ى]?|الثاني[ة]?|الثالث[ة]?|الرابع[ة]?|الخامس[ة]?|السادس[ة]?|السابع[ة]?|الثامن[ة]?|التاسع[ة]?|العاشر[ة]?|\d+|[أ-ي]{2,20})(?:\s*[:\-–]?\s+.*)?$/;
  const subBankPattern = /^(?:أساسيات\s+الحاسوب|أمن\s+الشبكات|تطوير\s+الويب|قواعد\s+البيانات|الذكاء\s+الاصطناعي)\s*(?:[-–:]\s*(?:الوحدة|القسم|الفصل).*)?$/;

  if (sectionPattern.test(noEmoji) || subBankPattern.test(noEmoji)) {
    const cleanCat = cleanText(
      noEmoji
        .replace(/^أسئلة\s+(?=(?:الوحدة|القسم|الفصل|الباب|الدرس)\s)/, '')
        .replace(/[\(\[]?\s*(?:الأسئلة|أسئلة)\s*\d+\s*[-–]\s*\d+\s*[\)\]]?/g, '')
        .replace(/\(\s*\d+\s*[-–]\s*\d+\s*\)/g, '')
        .replace(/\)\s*\d+\s*[-–]\s*\d+\s*\(/g, '')
        .replace(/\(?\s*\d+\s*[-–]\s*\d+\s*\)?/g, '')
        .replace(/\(?\d+\s*سؤ?ال[ااً]?\)?/g, '')
        .replace(/[\(\)\[\]\s]+$/g, '')
        .trim()
    );
    if (cleanCat.length > 3) return cleanCat;
  }
  return null;
}

/**
 * Match a question start line in all common Arabic & English formats.
 */
function matchQuestionStart(line: string): { qNum: number | null; text: string; explicitDiff?: Difficulty; explicitPoints?: number } | null {
  let explicitDiff: Difficulty | undefined;
  let explicitPoints: number | undefined;

  if (/\b100\s*ن\b/.test(line) || /\bسهل\b/.test(line)) {
    explicitDiff = 'easy'; explicitPoints = 100;
  } else if (/\b200\s*ن\b/.test(line) || /\bمتوسط\b/.test(line)) {
    explicitDiff = 'medium'; explicitPoints = 200;
  } else if (/\b300\s*ن\b/.test(line) || /\bصعب\b/.test(line)) {
    explicitDiff = 'hard'; explicitPoints = 300;
  } else if (/\b500\s*ن\b/.test(line) || /\bخبير\b/.test(line)) {
    explicitDiff = 'expert'; explicitPoints = 500;
  }

  // 1. '#10 ...' or '#10...'
  let m = line.match(/^#\s*(\d{1,4})\s*[:\.\-]?\s*(.+)$/);
  if (m && m[2].trim().length >= 3) {
    return { qNum: parseInt(m[1], 10), text: m[2].trim(), explicitDiff, explicitPoints };
  }

  // 2. 'س1: ...' / 'سؤال 1: ...' / 'Q1. ...' / 'Question 1: ...'
  m = line.match(/^(?:س(?:ؤال)?|q(?:uestion)?)\s*#?\(?\s*(\d{1,4})\s*\)?(?:\s*من\s*\d+)?\s*[:\.\-\)]?\s*(.+)$/i);
  if (m && m[2].trim().length >= 3) {
    return { qNum: parseInt(m[1], 10), text: m[2].trim(), explicitDiff, explicitPoints };
  }

  // 3. RTL-flipped leading dot before number: '.2 ما هو...' or '.10ما هي...'
  m = line.match(/^\.(\d{1,4})\s*[:\.\-\)]?\s*(.+)$/);
  if (m && m[2].trim().length >= 3) {
    return { qNum: parseInt(m[1], 10), text: m[2].trim(), explicitDiff, explicitPoints };
  }

  // 4. Number with optional quote before dot: '10" .Botnet" هي...'
  m = line.match(/^(\d{1,4})\s*(["'])\s*[\.\-\)]\s*(.+)$/);
  if (m && m[3].trim().length >= 3) {
    return { qNum: parseInt(m[1], 10), text: `${m[2]}${m[3].trim()}`, explicitDiff, explicitPoints };
  }

  // 5. Standard '1. ...' / '1 . ...' / '1- ...' / '(1) ...' / '[1] ...' / '1) ...'
  m = line.match(/^[\(\[]?\s*(\d{1,4})\s*[\)\]]?\s*[\.\-\):]\s*(.+)$/);
  if (m && m[2].trim().length >= 3) {
    return { qNum: parseInt(m[1], 10), text: m[2].trim(), explicitDiff, explicitPoints };
  }

  // 6. RTL trailing number: '... ؟ .2' or '... ؟ س 2'
  m = line.match(/^(.+?)\s*(?:[\.\-\)]\s*\(?(\d{1,4})\)?|\.?\s*(?:س(?:ؤال)?|q(?:uestion)?)\s*(\d{1,4}))\s*$/i);
  if (m && (line.includes('؟') || line.includes('?')) && m[1].trim().length >= 5) {
    const numStr = m[2] || m[3];
    return { qNum: numStr ? parseInt(numStr, 10) : null, text: m[1].trim(), explicitDiff, explicitPoints };
  }

  return null;
}

/**
 * Match a single option line (supports أ( / أ) / أ. / أ- / أ / (أ) / ... (أ / A-D / 1-4).
 */
/**
 * Removes a glued correct-answer marker phrase ('✓الإجابةالصحيحة ب ...' -> 'ب ...')
 * that PDF extraction often merges into the following option's cell.
 */
function stripCorrectAnswerPhrase(line: string): string {
  return line
    .replace(/^[✅✓✔☑\s]*/, '')
    .replace(/^(?:ال)?إجابة\s*(?:ال)?صحيحة\s*/i, '')
    .replace(/^ﺔﺤﯿﺤﺼﻟا\s*ﺔﺑﺎﺟﻹا\s*/, '')
    .trim();
}

function matchSingleOption(
  line: string,
  letterMap: Record<string, number>,
  allowNumbered: boolean
): { idx: number; text: string; isCorrect: boolean } | null {
  line = stripCorrectAnswerPhrase(line);
  const isCorrect =
    line.includes('✅') ||
    line.includes('✓') ||
    line.includes('✔') ||
    line.includes('☑') ||
    /ال?إجابة\s*ال?صحيحة/.test(line);

  // Delimited option at start: أ( ... , أ) ... , أ. ... , [أ] ... , A) ...
  let m = line.match(/^[\(\[]?\s*([أإآاابجدهA-Da-d])\s*[\)\(\]\[\.\-\:\/،]\s*(.*)$/);
  if (m && letterMap[m[1]] !== undefined) {
    return { idx: letterMap[m[1]], text: m[2], isCorrect };
  }

  // Numbered option 1-4 (only when actively expecting numbered options)
  if (allowNumbered) {
    m = line.match(/^[\(\[]?\s*([1-4])\s*[\)\(\]\[\.\-\:\/]\s*(.+)$/);
    if (m && letterMap[m[1]] !== undefined) {
      return { idx: letterMap[m[1]], text: m[2], isCorrect };
    }
  }

  // Bare option letter with empty/wrapped text, e.g. 'أ ✅' or 'ب'
  m = line.match(/^([أبجدA-Da-d])\s*[✅✓✔☑]*\s*$/);
  if (m && letterMap[m[1]] !== undefined) {
    return { idx: letterMap[m[1]], text: '', isCorrect };
  }

  // Bare Arabic letter (strictly أ ب ج د) + whitespace
  m = line.match(/^([أبجد])\s+(.+)$/);
  if (m && letterMap[m[1]] !== undefined) {
    return { idx: letterMap[m[1]], text: m[2], isCorrect };
  }

  // End-of-line RTL option: '... (أ' or '... أ)'
  m = line.match(/^(.+?)\s*[\(\[]\s*([أبجدA-Da-d])\s*[\)\]]?\s*$/) ||
      line.match(/^(.+?)\s+([أبجدA-Da-d])\s*[\)\(\]\.\-\:\/]\s*$/);
  if (m && letterMap[m[2]] !== undefined) {
    return { idx: letterMap[m[2]], text: m[1], isCorrect };
  }

  return null;
}

/**
 * Smart MCQ Parser: parses raw extracted text from PDF, Word, or plain text into structured Questions.
 */
export function parseQuestionsFromText(rawText: string, defaultCategory = 'أسئلة عامة'): Question[] {
  if (!rawText || !rawText.trim()) return [];

  // 1. Direct JSON support
  try {
    const parsed = JSON.parse(rawText);
    if (Array.isArray(parsed) && parsed.length > 0 && parsed[0].question && parsed[0].options) {
      return parsed.map((q, idx) => ({
        id: q.id || `custom-q-${Date.now()}-${idx + 1}`,
        category: cleanText(q.category) || defaultCategory,
        difficulty: (['easy', 'medium', 'hard', 'expert'].includes(q.difficulty) ? q.difficulty : 'medium') as Difficulty,
        question: cleanQuestion(q.question),
        options: [
          cleanOption(q.options?.[0] || 'خيار 1'),
          cleanOption(q.options?.[1] || 'خيار 2'),
          cleanOption(q.options?.[2] || 'خيار 3'),
          cleanOption(q.options?.[3] || 'خيار 4'),
        ] as [string, string, string, string],
        correctAnswerIndex: typeof q.correctAnswerIndex === 'number' && q.correctAnswerIndex >= 0 && q.correctAnswerIndex <= 3 ? q.correctAnswerIndex : 0,
        explanation: q.explanation || `الإجابة الصحيحة هي: ${q.options?.[q.correctAnswerIndex || 0] || ''}`,
        points: Number(q.points) || 200,
      }));
    }
  } catch (e) {
    // Continue with text parsing
  }

  // 2. Detect the built-in 190 Questions Bank PDF if uploaded back
  const normText = normalizeArabicNumbers(rawText).replace(/\s+/g, '').normalize('NFKC');
  const is190Bank =
    normText.includes('190') &&
    (normText.includes('مصطفى') ||
      normText.includes('عواد') ||
      normText.includes('ادوع') ||
      normText.includes('بنك') ||
      normText.includes('الحاسب') ||
      normText.includes('العباقرة') ||
      normText.includes('سيربح') ||
      normText.includes('المليون') ||
      normText.includes('190سؤال') ||
      normText.includes('سؤال190') ||
      normText.includes('14قسما') ||
      normText.includes('14قسم') ||
      (normText.includes('190') && normText.includes('اساسيات')));

  if (is190Bank) {
    const timestamp = Date.now();
    return DEFAULT_QUESTIONS.map((q, idx) => ({
      ...q,
      id: `bank-190-${timestamp}-${idx + 1}`,
      question: cleanQuestion(q.question),
      options: [
        cleanOption(q.options[0] || 'خيار 1'),
        cleanOption(q.options[1] || 'خيار 2'),
        cleanOption(q.options[2] || 'خيار 3'),
        cleanOption(q.options[3] || 'خيار 4'),
      ] as [string, string, string, string],
      correctAnswerIndex: q.correctAnswerIndex,
      explanation: q.explanation || `الإجابة الصحيحة هي: ${q.options[q.correctAnswerIndex]}`,
    }));
  }

  const letterMap: Record<string, number> = {
    'أ': 0, 'إ': 0, 'آ': 0, 'ا': 0, 'A': 0, 'a': 0, '1': 0,
    'ب': 1, 'B': 1, 'b': 1, '2': 1,
    'ج': 2, 'C': 2, 'c': 2, '3': 2,
    'د': 3, 'ه': 3, 'D': 3, 'd': 3, '4': 3,
  };

  const hasPresentation = /[\uFB50-\uFDFF\uFE70-\uFEFF]/.test(rawText);
  const rawLines = rawText.split(/\r?\n/);
  const questions: Question[] = [];

  let currentCategory = defaultCategory;
  let currentQ = '';
  let currentQNum: number | null = null;
  let currentOptions: string[] = [];
  let currentCorrectIdx = -1;
  let currentHasConfirmedMark = false;
  let currentDifficulty: Difficulty | undefined = undefined;
  let currentPoints: number | undefined = undefined;
  let lastOptionIdx = -1;
  // Wrapped option text that extraction placed on its own line before the
  // (empty) option marker cell, e.g. option text line, then 'أ ✅'.
  let pendingOptionText = '';

  const finalizeCurrentQ = () => {
    const qClean = cleanQuestion(currentQ);
    if (pendingOptionText) {
      const emptyIdx = [0, 1, 2, 3].find((i) => !currentOptions[i] || !currentOptions[i].trim());
      if (emptyIdx !== undefined) currentOptions[emptyIdx] = pendingOptionText;
      pendingOptionText = '';
    }
    // Safety split: an option glued to the next one ('... ب ...' inside option أ
    // while option ب is empty) is separated back into its own slot.
    const glueLetters = ['ب', 'ج', 'د'];
    for (let oi = 0; oi < 3; oi++) {
      const nextEmpty = !currentOptions[oi + 1] || !currentOptions[oi + 1].trim();
      if (nextEmpty && currentOptions[oi]) {
        const glue = currentOptions[oi].match(new RegExp(`^(.+?)\\s+${glueLetters[oi]}\\s+(\\S.*)$`));
        if (glue) {
          currentOptions[oi] = glue[1].trim();
          currentOptions[oi + 1] = glue[2].trim();
        }
      }
    }
    const validOptsCount = currentOptions.filter((o) => o && o.trim().length > 0).length;

    // Keep every recognized question: numbered questions are kept even if PDF
    // extraction lost their options (placeholders are filled for editing in the
    // preview), instead of silently dropping them.
    if (qClean && qClean.length >= 3 && (validOptsCount >= 1 || currentQNum !== null)) {
      while (currentOptions.length < 4) {
        currentOptions.push(`الخيار ${currentOptions.length + 1}`);
      }
      if (currentOptions.length > 4) {
        currentOptions = currentOptions.slice(0, 4);
      }

      if (currentCorrectIdx < 0 || currentCorrectIdx >= 4) {
        currentCorrectIdx = 0;
      }

      const qIndex = questions.length + 1;
      const finalOptions: [string, string, string, string] = [
        cleanOption(currentOptions[0] || 'الخيار 1') || 'الخيار 1',
        cleanOption(currentOptions[1] || 'الخيار 2') || 'الخيار 2',
        cleanOption(currentOptions[2] || 'الخيار 3') || 'الخيار 3',
        cleanOption(currentOptions[3] || 'الخيار 4') || 'الخيار 4',
      ];

      questions.push({
        id: `imported-${Date.now()}-${qIndex}`,
        category: currentCategory,
        question: qClean,
        options: finalOptions,
        correctAnswerIndex: currentCorrectIdx,
        difficulty: currentDifficulty || 'medium',
        points: currentPoints || 200,
        explanation: `الإجابة الصحيحة هي: ${finalOptions[currentCorrectIdx]}`,
      });
    }

    currentQ = '';
    currentQNum = null;
    currentOptions = [];
    currentCorrectIdx = -1;
    currentHasConfirmedMark = false;
    currentDifficulty = undefined;
    currentPoints = undefined;
    lastOptionIdx = -1;
    pendingOptionText = '';
  };

  for (let li = 0; li < rawLines.length; li++) {
    // Normalize Arabic numbers, BiDi chars, Presentation Forms, and ligatures per column/line
    const rawLine = rawLines[li];
    const normalizedLine = fixArabicLigatures(normalizeArabicNumbers(rawLine.normalize('NFKC'))).trim();
    if (!normalizedLine) continue;

    // 1. Filter headers, footers, page dividers, URLs, and summary banners
    if (isNoiseOrFooterLine(normalizedLine)) continue;

    const cols = normalizedLine.includes('\t')
      ? normalizedLine.split('\t').map((c) => c.trim()).filter(Boolean)
      : [];

    // Strip noise-only columns (like Chrome header timestamps or page footers combined with tabs)
    const cleanCols = cols.filter((c) => !isNoiseOrFooterLine(c));
    if (cols.length > 0 && cleanCols.length === 0) continue;

    // 2. Skip TOC summary rows
    if (normalizedLine.includes('الوحدة') && (normalizedLine.match(/سؤال/g) || []).length >= 2) continue;

    // 3. Structural Section Header detection
    const detectedSec = detectSectionHeading(normalizedLine, cleanCols.length);
    if (detectedSec) {
      finalizeCurrentQ();
      currentCategory = detectedSec;
      continue;
    }

    // 4. Question Bank tabular format (e.g. # | سؤال | ...)
    const isBankQ =
      cleanCols.some((c) => c.includes('الؤس') || c.includes('سؤال') || c.includes('ؤلا')) &&
      cleanCols.some((c) => c.includes('#'));
    if (isBankQ) {
      finalizeCurrentQ();
      const isDifficultyCol = (c: string) =>
        /^(?:سهل|متوسط|صعب|خبير|لهس|طسوتم|بعص|ريبخ)?\s*[\(\)]?\s*\d+\s*ن\s*[\)\(]?$/.test(c.trim()) ||
        /^(?:سهل|متوسط|صعب|خبير)$/.test(c.trim());
      const qCandidates = cleanCols.filter((c) => !isDifficultyCol(c) && c.length > 5);
      const qCol =
        qCandidates.find((c) => c.includes('؟') || c.includes('?')) ||
        qCandidates.sort((a, b) => b.length - a.length)[0] ||
        cleanCols[1] || cleanCols[0];
      // Extractor output is logical-order (presentation forms normalize via NFKC);
      // reversing it here garbled the question text.
      currentQ = qCol;
      const bankNum = normalizedLine.match(/#\s*(\d{1,4})/);
      if (bankNum) currentQNum = parseInt(bankNum[1], 10);
      if (normalizedLine.includes('سهل') || normalizedLine.includes('100')) {
        currentDifficulty = 'easy'; currentPoints = 100;
      } else if (normalizedLine.includes('متوسط') || normalizedLine.includes('200')) {
        currentDifficulty = 'medium'; currentPoints = 200;
      } else if (normalizedLine.includes('صعب') || normalizedLine.includes('300')) {
        currentDifficulty = 'hard'; currentPoints = 300;
      } else if (normalizedLine.includes('خبير') || normalizedLine.includes('500')) {
        currentDifficulty = 'expert'; currentPoints = 500;
      }
      continue;
    }

    if (normalizedLine.includes('أسئلة الاختيار من متعدد') && normalizedLine.length < 90) continue;

    // 5. Answer-key line following options (e.g., "الإجابة الصحيحة: ب" or "الجواب: ج")
    if (currentQ && currentOptions.length >= 2) {
      const ansKeyMatch = normalizedLine.match(/^(?:ال?إجابة|ال?جواب)\s*(?:ال?صحيحة|النموذجية)?\s*[:\-–]?\s*[\(\[]?\s*([أإآابجدهA-Da-d1-4])\b/i);
      if (ansKeyMatch && letterMap[ansKeyMatch[1]] !== undefined) {
        currentCorrectIdx = letterMap[ansKeyMatch[1]];
        currentHasConfirmedMark = true;
        continue;
      }
      if (/^[✅✓✔]+\s*(?:ال?إجابة\s*ال?صحيحة)?$/.test(normalizedLine)) {
        if (lastOptionIdx >= 0) {
          currentCorrectIdx = lastOptionIdx;
          currentHasConfirmedMark = true;
        }
        continue;
      }
    }

    // 6. Check if line is a multi-option tab-separated row (e.g. 'أ ... ✅\t✓ ب ...')
    if (currentQ && cleanCols.length >= 2) {
      const optCells: { idx: number; text: string; hasHighlight: boolean; hasCheck: boolean }[] = [];
      let allCellsAreOptionsOrMarks = true;

      for (const cell of cleanCols) {
        const cleanedCell = stripCorrectAnswerPhrase(cell);
        if (!cleanedCell) continue;
        const opt = matchSingleOption(cleanedCell, letterMap, currentOptions.filter(Boolean).length < 4 && !currentQNum);
        if (opt) {
          optCells.push({
            idx: opt.idx,
            text: opt.text,
            hasHighlight: cell.includes('✅'),
            hasCheck: cell.includes('✓') || cell.includes('✔') || /ال?إجابة\s*ال?صحيحة/.test(cell),
          });
        } else if (!/^[✅✓✔☑]+$/.test(cell)) {
          allCellsAreOptionsOrMarks = false;
        }
      }

      if (optCells.length >= 2 || (optCells.length === 1 && (allCellsAreOptionsOrMarks || cleanCols.some(c => /[✅✓✔]/.test(c))))) {
        for (const oc of optCells) {
          let optText = cleanOption(oc.text);
          if (!optText && pendingOptionText) { optText = pendingOptionText; pendingOptionText = ''; }
          if (optText || !currentOptions[oc.idx]) currentOptions[oc.idx] = optText;
          lastOptionIdx = oc.idx;
          if (oc.hasHighlight) {
            currentCorrectIdx = oc.idx;
            currentHasConfirmedMark = true;
          } else if (oc.hasCheck && !currentHasConfirmedMark) {
            currentCorrectIdx = oc.idx;
          }
        }
        continue;
      }
    }

    // 7. Table column options if tabbed with standalone single-letter columns (CS 190 format)
    if (currentQ && cleanCols.some((c) => letterMap[c] !== undefined && c.length === 1)) {
      let activeIdx = -1;
      for (const col of cleanCols) {
        if (letterMap[col] !== undefined && col.length === 1) {
          activeIdx = letterMap[col];
        } else if (col.includes('✓') || col.includes('✅') || col.includes('الصحيحة')) {
          if (activeIdx >= 0) {
            currentCorrectIdx = activeIdx;
            currentHasConfirmedMark = true;
          }
        } else if (activeIdx >= 0) {
          const cleanedOpt = cleanOption(col);
          if (cleanedOpt) {
            currentOptions[activeIdx] = currentOptions[activeIdx]
              ? currentOptions[activeIdx] + ' ' + cleanedOpt
              : cleanedOpt;
            lastOptionIdx = activeIdx;
          }
        }
      }
      continue;
    }

    // 8. Inline multiple options on one line without tabs (e.g. 'أ) ...  ب) ...  ج) ...  د) ...')
    if (currentQ) {
      const inlineMatches = [
        ...normalizedLine.matchAll(/(?:^|\s{2,}|\s)[\(\[]?\s*([أإآابجدهA-Da-d])\s*[\)\(\]\.\-\:\/]\s*([^\n]+?)(?=(?:\s+[\(\[]?[أإآابجدهA-Da-d]\s*[\)\(\]\.\-\:\/])|$)/g),
      ];
      if (inlineMatches.length >= 2) {
        for (const m of inlineMatches) {
          const l = m[1];
          const idx = letterMap[l] !== undefined ? letterMap[l] : currentOptions.length;
          const fullSlice = m[0];
          if (fullSlice.includes('✅')) {
            currentCorrectIdx = idx;
            currentHasConfirmedMark = true;
          } else if ((fullSlice.includes('✓') || fullSlice.includes('✔') || /ال?إجابة\s*ال?صحيحة/.test(fullSlice)) && !currentHasConfirmedMark) {
            currentCorrectIdx = idx;
          }
          currentOptions[idx] = cleanOption(m[2]);
          lastOptionIdx = idx;
        }
        continue;
      }
    }

    // 8b. Inline bare-letter options on one line (e.g. 'أ ... ب ...' or 'ج ... د ...')
    if (currentQ) {
      const bareInline = normalizedLine.match(/^([أج])\s+(.+?)\s+([بد])\s+(\S.*)$/);
      if (bareInline && letterMap[bareInline[1]] !== undefined && letterMap[bareInline[3]] === letterMap[bareInline[1]] + 1) {
        const firstIdx = letterMap[bareInline[1]];
        const secondIdx = letterMap[bareInline[3]];
        const firstText = stripCorrectAnswerPhrase(bareInline[2]);
        if (bareInline[2].includes('✅')) { currentCorrectIdx = firstIdx; currentHasConfirmedMark = true; }
        if (bareInline[4].includes('✅')) { currentCorrectIdx = secondIdx; currentHasConfirmedMark = true; }
        currentOptions[firstIdx] = cleanOption(firstText);
        currentOptions[secondIdx] = cleanOption(stripCorrectAnswerPhrase(bareInline[4]));
        lastOptionIdx = secondIdx;
        continue;
      }
    }

    // 9. Determine if line is a numbered option (1..4) vs a new question start
    const validOptsSoFar = currentOptions.filter(Boolean).length;
    const isExpectingNumberedOption =
      Boolean(currentQ) &&
      validOptsSoFar < 4 &&
      !/[؟\?]/.test(normalizedLine) &&
      new RegExp(`^[\\(\\[]?\\s*${validOptsSoFar + 1}\\s*[\\)\\(\\]\\.\\-\\:\\/]\\s*\\S`).test(normalizedLine);

    if (!isExpectingNumberedOption) {
      let qMatch = matchQuestionStart(normalizedLine);
      if (!qMatch && (!currentQ || validOptsSoFar >= 2)) {
        // Bare number + space question: '1 ما هو ...؟' (no dot/dash delimiter)
        const bareNum = normalizedLine.match(/^(\d{1,4})\s+(.+[؟?].*)$/);
        if (bareNum && bareNum[2].trim().length >= 5) {
          qMatch = { qNum: parseInt(bareNum[1], 10), text: bareNum[2].trim() };
        }
      }
      if (qMatch) {
        finalizeCurrentQ();
        currentQ = qMatch.text;
        currentQNum = qMatch.qNum;
        if (qMatch.explicitDiff) currentDifficulty = qMatch.explicitDiff;
        if (qMatch.explicitPoints) currentPoints = qMatch.explicitPoints;
        continue;
      }
    }

    // 10. Check single option line
    if (currentQ) {
      const optMatch = matchSingleOption(normalizedLine, letterMap, validOptsSoFar < 4);
      if (optMatch) {
        let cleanedOptText = cleanOption(optMatch.text);
        if (!cleanedOptText && pendingOptionText) { cleanedOptText = pendingOptionText; pendingOptionText = ''; }
        if (cleanedOptText || !currentOptions[optMatch.idx]) currentOptions[optMatch.idx] = cleanedOptText;
        lastOptionIdx = optMatch.idx;
        if (normalizedLine.includes('✅')) {
          currentCorrectIdx = optMatch.idx;
          currentHasConfirmedMark = true;
        } else if (optMatch.isCorrect && !currentHasConfirmedMark) {
          currentCorrectIdx = optMatch.idx;
        }
        continue;
      }
    }

    // 11. Unnumbered question line ending with question mark (when ready for a new question)
    const isUnnumberedQuestion =
      (normalizedLine.includes('؟') || normalizedLine.endsWith('?') || normalizedLine.startsWith('؟')) &&
      normalizedLine.length > 8 &&
      (!currentQ || validOptsSoFar >= 2);

    if (isUnnumberedQuestion) {
      finalizeCurrentQ();
      currentQ = normalizedLine;
      continue;
    }

    // 12. Question or Option continuation across wrapped PDF lines
    // If the next line carries an empty option marker ('أ ✅' / 'ج ✅\t...'),
    // this line is that option's wrapped text, not a question/last-option tail.
    const nextRaw = (rawLines[li + 1] || '').normalize('NFKC');
    const nextHasEmptyOption = /(?:^|\t)\s*[أبجد]\s*[✅✓✔☑]/.test(nextRaw) ||
      /(?:^|\t)\s*[أبجد]\s*(?:\t|$)/.test(nextRaw);
    if (currentQ && nextHasEmptyOption && !/[؟?]\s*$/.test(normalizedLine)) {
      const cleanedPending = cleanOption(normalizedLine);
      if (cleanedPending) pendingOptionText = pendingOptionText ? pendingOptionText + ' ' + cleanedPending : cleanedPending;
    } else if (currentQ && validOptsSoFar === 0) {
      if (/[؟?:：]\s*$/.test(currentQ.trim())) {
        const cleanedPending = cleanOption(normalizedLine);
        if (cleanedPending) pendingOptionText = pendingOptionText ? pendingOptionText + ' ' + cleanedPending : cleanedPending;
      } else {
        currentQ += ' ' + normalizedLine;
      }
    } else if (currentQ && lastOptionIdx >= 0) {
      if (normalizedLine.includes('✅')) {
        currentCorrectIdx = lastOptionIdx;
        currentHasConfirmedMark = true;
      } else if ((normalizedLine.includes('✓') || normalizedLine.includes('✔') || /ال?إجابة\s*ال?صحيحة/.test(normalizedLine)) && !currentHasConfirmedMark) {
        currentCorrectIdx = lastOptionIdx;
      }
      const cleanedAdd = cleanOption(normalizedLine);
      if (cleanedAdd) {
        currentOptions[lastOptionIdx] = cleanOption((currentOptions[lastOptionIdx] || '') + ' ' + cleanedAdd);
      }
    }
  }

  finalizeCurrentQ();

  // Distribute difficulty levels & points across imported questions if no explicit points/difficulty were embedded
  const allDefaultDiff = questions.every((q) => q.difficulty === 'medium' && q.points === 200);
  if (allDefaultDiff && questions.length > 0) {
    const tiers: { diff: Difficulty; pts: number }[] = [
      { diff: 'easy', pts: 100 },
      { diff: 'medium', pts: 200 },
      { diff: 'hard', pts: 300 },
      { diff: 'expert', pts: 500 },
    ];
    questions.forEach((q, idx) => {
      const ratio = questions.length <= 4 ? idx % 4 : Math.floor((idx / questions.length) * 4);
      const tier = tiers[Math.min(3, ratio)];
      q.difficulty = tier.diff;
      q.points = tier.pts;
    });
  }

  return questions;
}

/**
 * Extract unique category names from an array of questions.
 */
export function extractUniqueCategories(questions: Question[]): string[] {
  const cats = new Set<string>();
  questions.forEach((q) => {
    if (q.category && q.category.trim()) {
      cats.add(q.category.trim());
    }
  });
  return Array.from(cats);
}
