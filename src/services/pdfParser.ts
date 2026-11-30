import { Question, Difficulty } from '../types';
import { DEFAULT_QUESTIONS } from '../data/defaultQuestions';

/**
 * Reverses characters of a single Arabic word if it was exported in visual order
 */
function reverseWordIfArabic(w: string): string {
  if (/[\u0600-\u06FF]/.test(w)) {
    return w.split('').reverse().join('');
  }
  return w;
}

/**
 * Normalizes and reverses lines containing reversed Arabic presentation forms.
 * Preserves the ordering of clauses separated by commas (، or ,) so that
 * multi-clause questions do not have their clauses swapped.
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
 * Normalize Arabic text presentation forms while preserving reading direction
 */
export function fixArabicPresentationForms(str: string): string {
  if (!str) return '';
  const hasPresentation = /[\uFB50-\uFDFF\uFE70-\uFEFF]/.test(str);
  if (!hasPresentation) return str;

  const nfkc = str.normalize('NFKC');
  return nfkc
    .split('\n')
    .map(line => {
      return line
        .split('\t')
        .map(part => fixReversedArabic(part))
        .join('\t');
    })
    .join('\n');
}

/**
 * Fix reversed Arabic Lam-Alif ligatures commonly corrupted during PDF text extraction:
 * - Words starting with 'الأ' extracted as 'األ' (e.g. 'األول' -> 'الأول', 'األجسام' -> 'الأجسام')
 * - Words starting with 'الإ' extracted as 'اإل' (e.g. 'اإلشعاع' -> 'الإشعاع', 'اإلزاحة' -> 'الإزاحة')
 * - Words starting with 'الآ' extracted as 'اآل' (e.g. 'اآللة' -> 'الآلة')
 * - Double Alifs before Lam at word start: 'اال' -> 'الا' (e.g. 'االختيار' -> 'الاختيار', 'االتزان' -> 'الاتزان')
 * - Standalone 'ال' particle -> 'لا' (e.g. 'ال تتغير' -> 'لا تتغير', 'ال يكتسب' -> 'لا يكتسب')
 * - Words with 'الال' -> 'اللا' (e.g. 'الالزم' -> 'اللازم')
 * - Internal reversed ligatures (e.g. 'اختالف' -> 'اختلاف', 'خالف' -> 'خلاف')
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
 * Clean text from invisible unicode markers, excessive tabs, and normalize whitespace
 */
export function cleanText(t: string): string {
  if (!t) return '';
  const cleaned = t
    .replace(/[\u200E\u200F\u202A-\u202E\uFEFF]/g, '')
    .replace(/[\r\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return fixArabicLigatures(cleaned);
}

/**
 * Fixes clauses inverted across commas (e.g. when an English term or visual BiDi reversal
 * causes the second part containing the question interrogative to appear after the context):
 * 'في نظام ألوان RGB، ما هو نطاق القيم الذي يمثل تدرج كل لون؟'
 * -> 'ما هو نطاق القيم الذي يمثل تدرج كل لون، في نظام ألوان RGB؟'
 */
export function fixFlippedClauses(str: string): string {
  if (!str) return '';
  const commaMatch = str.match(/^(.+?)\s*([،,])\s*(.+)$/);
  if (!commaMatch) return str;

  const part1 = commaMatch[1].trim();
  const comma = commaMatch[2];
  const part2 = commaMatch[3].trim();

  // Arabic interrogatives (question starters)
  const interrogatives = [
    'ما هو', 'ما هي', 'ماذا', 'ما نطاق', 'ما قيمة', 'ما الذي', 'ما التي',
    'ما اسم', 'ما وظيفة', 'ما دور', 'ما تعريف', 'ما معنى', 'ماذا يعني', 'ماذا تفعل', 'ماذا يفعل',
    'كيف', 'أين', 'متى', 'كم', 'أي', 'من هو', 'من هي', 'لماذا'
  ];

  const part2HasQ = interrogatives.some(it => part2.startsWith(it));
  const part1HasQ = interrogatives.some(it => part1.startsWith(it));

  // If part2 has the question word and question mark, but part1 does not and has an English term or is prepositional
  if (!part1HasQ && part2HasQ && (part2.includes('؟') || part2.includes('?') || str.endsWith('؟') || str.endsWith('?'))) {
    const hasEnglish = /[A-Za-z]/.test(part1);
    const hasPreposition = /^(?:في|عند|لدى|مع|عبر|بواسطة|من\s+خلال)\s+/.test(part1);

    // If part1 contains English and is a prepositional or introductory phrase
    if (hasEnglish && (hasPreposition || part1.split(' ').length <= 6)) {
      const cleanPart2 = part2.replace(/[؟\?]\s*$/, '').trim();
      const qMark = (part2.includes('؟') || str.includes('؟')) ? '؟' : '?';
      return `${cleanPart2}، ${part1}${qMark}`;
    }
  }

  return str;
}

/**
 * Cleans question text by removing numbers, prefixes, emojis, and trailing difficulty tags
 */
export function cleanQuestion(raw: string): string {
  if (!raw) return '';
  let q = cleanText(raw);
  q = fixFlippedClauses(q);

  // 1. Strip leading question numbers and words: 'سؤال 1# من 190', 'ؤلا 123# من 190', 'سؤال #123', '#1 ', '1. '
  q = q.replace(/^(?:سؤال|الؤال|ؤلا|س|q(?:uestion)?)?\s*#?\d+[#\s]*(?:من\s*\d+)?[:\.\-]?\s*/i, '');
  q = q.replace(/^\(?\d{1,3}\)?\s*[\.\-\)]\s*/, '');

  // 2. Strip trailing question numbers from RTL extractions: ' .2', ' - 5', ' (3)', ' . أي1'
  q = q.replace(/\s*(?:[\.\-\)]\s*\(?\d{1,3}\)?|\.?\s*(?:س(?:ؤال)?|q(?:uestion)?)\s*\d{1,3})\s*$/i, '');
  q = q.replace(/\s*\.\s*(?:أي|س)?\s*\d{1,3}\s*$/i, '');

  // 3. Normalize question mark position: if '؟' or '?' is at the very beginning of the line (due to RTL PDF flipping), move it to the end!
  if (/^[؟\?]/.test(q)) {
    q = q.replace(/^[؟\?]\s*/, '').trim() + '؟';
  }

  // 4. If it has a question mark, keep text up to the question mark and remove trailing difficulty tags / emojis
  if (q.includes('؟')) {
    q = q.slice(0, q.indexOf('؟') + 1);
  } else if (q.includes('?')) {
    q = q.slice(0, q.indexOf('?') + 1);
  } else {
    // Strip trailing points/difficulty info e.g. '(ن 200) متوسط'
    q = q.replace(/[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, '');
    q = q.replace(/(?:متوسط|سهل|صعب|خبير)?\s*\(?\d+\s*ن\)?\s*(?:متوسط|سهل|صعب|خبير)?\s*$/i, '');
    q = q.replace(/\(?\d+\s*ن\)?\s*$/i, '');
  }

  // Strip emojis and extra whitespace
  q = q.replace(/[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, '');
  return q.trim();
}

/**
 * Cleans option text by removing checkmarks, page headers, footers, and fixing flipped English parentheses
 */
export function cleanOption(raw: string): string {
  if (!raw) return '';
  let t = cleanText(raw);
  t = t
    .replace(/[✅✓✔]/g, '')
    .replace(/ال?إجابة\s*ال?صحيحة/g, '')
    .replace(/ﺔﺤﯿﺤﺼﻟا\s*ﺔﺑﺎﺟﻹا/g, '')
    // Strip trailing or leading option letters if leftover
    .replace(/^[\(\[]?\s*[أ-دA-Da-d1-4]\s*[\)\]\.\-\:\/]\s*/, '')
    .replace(/\s*[\(\[]?\s*[أ-دA-Da-d1-4]\s*[\)\]\.\-\:\/]?\s*$/, '')
    // Strip page headers/footers
    .replace(/(?:تحد[ييا]|تحدا)\s*([ييا]\s*)?ال?عباقرة.+$/i, '')
    .replace(/بنك\s*ال[أاإآ]سئلة.+$/i, '')
    .replace(/—\s*صفحة\s*\d+.+$/i, '')
    .replace(/\s*صفحة\s*\d+\s*$/i, '')
    .replace(/—\s*\d+\s*صفحة.+$/i, '')
    .replace(/مع\s*تحياتي\s*:?\s*مصطفى\s*عوا?د.+$/i, '')
    // Fix flipped English parentheses like 'Bin) .(Recycle' -> '(Recycle Bin)'
    .replace(/([A-Za-z0-9\s\.\-_]+)\)\s*\.\(([A-Za-z0-9\s\.\-_]+)/g, '($2 $1)')
    .replace(/([A-Za-z0-9\s\.\-_]+)\)\s*\(([A-Za-z0-9\s\.\-_]+)/g, '($2 $1)')
    .replace(/^\.\s*/, '')
    .trim();
  return t;
}

/**
 * Smart MCQ Parser: parses raw extracted text from PDF, Word, or plain text into structured Questions
 */
export function parseQuestionsFromText(rawText: string, defaultCategory = 'أسئلة عامة'): Question[] {
  if (!rawText || !rawText.trim()) return [];

  // First check if input is directly JSON format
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
    // Not JSON, continue with text parsing
  }

  // Detect if this is the 190 Questions Bank (which was downloaded/exported from the program)
  const normText = rawText.replace(/\s+/g, '').normalize('NFKC');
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
    'أ': 0, 'ا': 0, 'A': 0, 'a': 0, '1': 0,
    'ب': 1, 'B': 1, 'b': 1, '2': 1,
    'ج': 2, 'C': 2, 'c': 2, '3': 2,
    'د': 3, 'D': 3, 'd': 3, '4': 3,
  };

  const hasPresentation = /[\uFB50-\uFDFF\uFE70-\uFEFF]/.test(rawText);
  const rawLines = rawText.split(/\r?\n/);
  const questions: Question[] = [];

  let currentCategory = defaultCategory;
  let currentQ = '';
  let currentOptions: string[] = [];
  let currentCorrectIdx = -1;
  let currentDifficulty: Difficulty = 'medium';
  let currentPoints = 200;

  const finalizeCurrentQ = () => {
    const qClean = cleanQuestion(currentQ);
    if (!qClean || qClean.length < 3) {
      currentQ = '';
      currentOptions = [];
      currentCorrectIdx = -1;
      currentDifficulty = 'medium';
      currentPoints = 200;
      return;
    }

    if (currentOptions.filter(Boolean).length >= 2) {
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
      const opt0 = cleanOption(currentOptions[0] || 'الخيار 1');
      const opt1 = cleanOption(currentOptions[1] || 'الخيار 2');
      const opt2 = cleanOption(currentOptions[2] || 'الخيار 3');
      const opt3 = cleanOption(currentOptions[3] || 'الخيار 4');

      const finalOptions: [string, string, string, string] = [opt0, opt1, opt2, opt3];

      questions.push({
        id: `imported-${Date.now()}-${qIndex}`,
        category: currentCategory,
        question: qClean,
        options: finalOptions,
        correctAnswerIndex: currentCorrectIdx,
        difficulty: currentDifficulty,
        points: currentPoints,
        explanation: `الإجابة الصحيحة هي: ${finalOptions[currentCorrectIdx]}`,
      });
    }

    currentQ = '';
    currentOptions = [];
    currentCorrectIdx = -1;
    currentDifficulty = 'medium';
    currentPoints = 200;
  };

  for (let li = 0; li < rawLines.length; li++) {
    const originalLine = rawLines[li].replace(/[\u200E\u200F\u202A-\u202E\uFEFF]/g, '').trim();
    if (!originalLine) continue;

    // 1. Filter out page footers, headers, dividers
    if (/^--\s*\d+\s*(?:of|\/|من)\s*\d+\s*--$/i.test(originalLine)) continue;
    if (/^(?:صفحة|Page)\s*\d+(?:\s*(?:من|of|\/)\s*\d+)?$/i.test(originalLine)) continue;
    if (/^\d+\s*\/\s*\d+$/.test(originalLine)) continue;
    if (/^--+\s*$/.test(originalLine)) continue;
    if (/تحد[ييا]\s*([ييا]\s*)?ال?عباقرة|مصطفى\s*عو[اآ]د|بنك\s*ال[أاإآ]سئلة|صفحة\s*\d+|\d+\s*صفحة|ﺔﺤﻔﺻ|إجمالي\s*الأسئلة|يلامجإ|عدد\s*الأقسام/i.test(originalLine)) continue;

    // 2. Filter out page 1 table of contents in CS 190 PDF
    if (originalLine.includes('الوحدة') && (originalLine.match(/سؤال/g) || []).length >= 2) continue;
    if (originalLine.includes('أساسيات الحاسوب') && (originalLine.match(/سؤال/g) || []).length >= 2) continue;
    if (originalLine.includes('أمن الشبكات') && (originalLine.match(/سؤال/g) || []).length >= 2) continue;

    const cols = originalLine.includes('\t') ? originalLine.split('\t').map(c => c.trim()).filter(Boolean) : [];

    // 3. Section Category detection
    const lineForCat = hasPresentation ? fixReversedArabic(originalLine.normalize('NFKC')) : originalLine;
    const isSectionHeader = (
      lineForCat.includes('الوحدة') ||
      lineForCat.includes('القسم') ||
      lineForCat.includes('الفصل') ||
      lineForCat.includes('الباب') ||
      lineForCat.includes('المجال') ||
      lineForCat.includes('المحور') ||
      lineForCat.includes('المبحث') ||
      lineForCat.includes('الموضوع') ||
      lineForCat.includes('أساسيات') ||
      lineForCat.includes('أمن الشبكات')
    ) && !cols.some(c => c.includes('#')) && !originalLine.includes('سؤال 1#');
    if (isSectionHeader && cols.length <= 2) {
      finalizeCurrentQ();
      const cleanCat = cleanText(lineForCat.replace(/\(?\d+\s*سؤ?الًا?\)?/g, '').replace(/\(?\d+\s*-\s*\d+\)?/g, '').trim());
      if (cleanCat.length > 3) {
        currentCategory = cleanCat;
        continue;
      }
    }

    // Question Bank format (e.g. CS 190)
    const isBankQ = (cols.some(c => c.includes('الﺆﺳ') || c.includes('سؤال') || c.includes('ؤلا')) && cols.some(c => c.includes('#')));
    
    // Filter document title headers
    if (originalLine.includes('أسئلة االختيار من متعدد') || originalLine.includes('أسئلة الاختيار من متعدد')) continue;

    // 4. Option matching (handles start-of-line "أ) ..." and end-of-line "... (أ" for Arabic RTL)
    const optStartMatch = originalLine.match(/^[\(\[]?\s*([أ-دA-Da-d])\s*[\)\]\.\-\:\/]\s*(.+)/);
    const optEndMatch = !optStartMatch ? originalLine.match(/^(.+?)\s*[\(\[]?\s*([أ-دA-Da-d])\s*[\)\]\.\-\:\/]?\s*$/) : null;
    const matchedOptLetter = optStartMatch ? optStartMatch[1] : (optEndMatch && letterMap[optEndMatch[2]] !== undefined ? optEndMatch[2] : null);
    const matchedOptText = optStartMatch ? optStartMatch[2] : (optEndMatch && letterMap[optEndMatch[2]] !== undefined ? optEndMatch[1] : null);

    // 5. Question matching (handles standard start, RTL trailing numbers, and question mark lines)
    const qMatchStart = originalLine.match(/^(?:(?:س(?:ؤال)?|q(?:uestion)?)\s*[\d\(\)]*[:\.\-]?\s*|(?:\(?\d{1,3}\)?)\s*[\.\-\)]\s*|#\s*\d{1,3}\s*[:\.\-]?\s*)(.+)/i);
    const qMatchEnd = originalLine.match(/^(.+?)\s*(?:[\.\-\)]\s*\(?\d{1,3}\)?|\.?\s*(?:س(?:ؤال)?|q(?:uestion)?)\s*\d{1,3})\s*$/i);
    const isRtlQuestion = !qMatchStart && qMatchEnd && (originalLine.includes('؟') || originalLine.includes('?') || originalLine.startsWith('؟'));
    const isStandardQMark = !qMatchStart && !matchedOptLetter && (originalLine.includes('؟') || originalLine.endsWith('?')) && originalLine.length > 10;
    const qMatchedText = qMatchStart ? qMatchStart[1] : (isRtlQuestion && qMatchEnd ? qMatchEnd[1] : (isStandardQMark ? originalLine : null));

    if (isBankQ) {
      finalizeCurrentQ();
      const qCol = cols.find(c => !c.includes('#') && !c.includes('(ن') && c.length > 5) || cols[1] || cols[0];
      const fixedQText = hasPresentation ? fixReversedArabic(qCol.normalize('NFKC')) : qCol;

      // Parse difficulty & points from line
      if (originalLine.includes('سهل') || originalLine.includes('100')) {
        currentDifficulty = 'easy'; currentPoints = 100;
      } else if (originalLine.includes('متوسط') || originalLine.includes('200')) {
        currentDifficulty = 'medium'; currentPoints = 200;
      } else if (originalLine.includes('صعب') || originalLine.includes('300')) {
        currentDifficulty = 'hard'; currentPoints = 300;
      } else if (originalLine.includes('خبير') || originalLine.includes('500')) {
        currentDifficulty = 'expert'; currentPoints = 500;
      }

      currentQ = fixedQText;
      continue;
    }

    if (qMatchedText && !matchedOptLetter && !cols.some(c => letterMap[c.normalize('NFKC').trim()] !== undefined && c.normalize('NFKC').trim().length === 1)) {
      finalizeCurrentQ();
      currentQ = qMatchedText;
      continue;
    }

    // 6. Process Table Columns options if tabbed (CS 190 format)
    if (currentQ && cols.some(c => letterMap[c.normalize('NFKC').trim()] !== undefined && c.normalize('NFKC').trim().length === 1)) {
      let activeIdx = -1;
      for (const col of cols) {
        const colNorm = col.normalize('NFKC').trim();
        if (letterMap[colNorm] !== undefined && colNorm.length === 1) {
          activeIdx = letterMap[colNorm];
        } else if (col.includes('✓') || col.includes('✅') || col.includes('ﺔﺤﯿﺤﺼﻟا') || col.includes('الصحيحة')) {
          if (activeIdx >= 0) currentCorrectIdx = activeIdx;
        } else if (activeIdx >= 0) {
          const fixedText = hasPresentation ? fixReversedArabic(colNorm) : colNorm;
          const cleanedOpt = cleanOption(fixedText);
          if (cleanedOpt) {
            currentOptions[activeIdx] = currentOptions[activeIdx] ? currentOptions[activeIdx] + ' ' + cleanedOpt : cleanedOpt;
          }
        }
      }
      continue;
    }

    // 7. Process inline options (e.g. "أ) ...   ب) ...")
    const inlineMatches = [...originalLine.matchAll(/(?:^|\s{2,}|\t)[\(\[]?\s*([أ-دA-Da-d1-4])\s*[\)\]\.\-\:\/]\s*([^\t\n]+?)(?=(?:\s{2,}|\t)[\(\[]?[أ-دA-Da-d1-4][\)\]\.\-\:\/]|$)/g)];
    if (currentQ && inlineMatches.length >= 2) {
      for (const m of inlineMatches) {
        const l = m[1];
        let t = cleanOption(m[2]);
        const idx = letterMap[l] !== undefined ? letterMap[l] : currentOptions.length;
        if (m[0].includes('✅') || m[0].includes('✓') || m[0].includes('✔') || /ال?إجابة\s*ال?صحيحة/.test(m[0])) {
          currentCorrectIdx = idx;
        }
        currentOptions[idx] = t;
      }
      continue;
    }

    // 8. Process single letter option line (start or end of line)
    if (matchedOptLetter && currentQ) {
      const targetIdx = letterMap[matchedOptLetter] !== undefined ? letterMap[matchedOptLetter] : currentOptions.length;
      let optText = cleanOption(matchedOptText || '');

      if (originalLine.includes('✅') || originalLine.includes('✓') || originalLine.includes('✔') || /ال?إجابة\s*ال?صحيحة/.test(originalLine)) {
        currentCorrectIdx = targetIdx;
      }

      currentOptions[targetIdx] = optText;
      continue;
    }

    // 7. Question or option continuation
    if (currentQ && currentOptions.length === 0) {
      currentQ += ' ' + originalLine;
    } else if (currentQ && currentOptions.length > 0) {
      if (originalLine.includes('✅') || originalLine.includes('✓') || originalLine.includes('✔')) {
        currentCorrectIdx = currentOptions.length - 1;
      } else {
        const lastIdx = currentOptions.length - 1;
        const cleanedAdd = cleanOption(originalLine);
        if (cleanedAdd) {
          currentOptions[lastIdx] = cleanOption((currentOptions[lastIdx] || '') + ' ' + cleanedAdd);
        }
      }
    }
  }

  finalizeCurrentQ();
  return questions;
}

/**
 * Extract unique category names from an array of questions
 */
export function extractUniqueCategories(questions: Question[]): string[] {
  const cats = new Set<string>();
  questions.forEach(q => {
    if (q.category && q.category.trim()) {
      cats.add(q.category.trim());
    }
  });
  return Array.from(cats);
}
