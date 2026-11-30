const fs = require('fs');
const path = require('path');

function fixArabicLigatures(str) {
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
    .replace(/خالف/g, 'خلاف');
}

function cleanText(t) {
  if (!t) return '';
  const cleaned = t
    .replace(/[\u200E\u200F\u202A-\u202E\uFEFF]/g, '')
    .replace(/[\r\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return fixArabicLigatures(cleaned);
}

function parseQuestionsFromText(rawText, defaultCategory = 'أسئلة عامة') {
  if (!rawText || !rawText.trim()) return [];

  const text = fixArabicLigatures(rawText);
  const questions = [];
  const rawLines = text.split(/\r?\n/);

  let currentCategory = defaultCategory;
  let currentQ = '';
  let currentOptions = [];
  let currentCorrectIdx = -1;
  let currentExplanation = '';

  const finalizeCurrentQ = () => {
    const qClean = cleanText(currentQ);
    if (!qClean || qClean.length < 3) {
      currentQ = ''; currentOptions = []; currentCorrectIdx = -1; currentExplanation = ''; return;
    }

    if (currentOptions.length >= 2) {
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
      const difficulty = qIndex % 3 === 0 ? 'hard' : qIndex % 2 === 0 ? 'medium' : 'easy';
      const points = difficulty === 'easy' ? 100 : difficulty === 'medium' ? 200 : 300;

      // CRASH HAPPENED HERE:
      const finalOptions = [
        cleanText((currentOptions[0] || '').replace(/[✅✓✔]/g, '')),
        cleanText((currentOptions[1] || '').replace(/[✅✓✔]/g, '')),
        cleanText((currentOptions[2] || '').replace(/[✅✓✔]/g, '')),
        cleanText((currentOptions[3] || '').replace(/[✅✓✔]/g, '')),
      ];

      questions.push({
        id: `imported-${Date.now()}-${qIndex}`,
        category: currentCategory,
        question: qClean,
        options: finalOptions,
        correctAnswerIndex: currentCorrectIdx,
        difficulty,
        points,
        explanation: currentExplanation || `الإجابة الصحيحة هي: ${finalOptions[currentCorrectIdx]}`,
      });
    }

    currentQ = ''; currentOptions = []; currentCorrectIdx = -1; currentExplanation = '';
  };

  const letterMap = {
    'أ': 0, 'ا': 0, 'A': 0, 'a': 0, '1': 0,
    'ب': 1, 'B': 1, 'b': 1, '2': 1,
    'ج': 2, 'C': 2, 'c': 2, '3': 2,
    'د': 3, 'D': 3, 'd': 3, '4': 3,
  };

  for (let i = 0; i < rawLines.length; i++) {
    const originalLine = rawLines[i].replace(/[\u200E\u200F\u202A-\u202E\uFEFF]/g, '').trim();
    if (!originalLine) continue;

    if (/^--\s*\d+\s*(?:of|\/|من)\s*\d+\s*--$/i.test(originalLine)) continue;
    if (/^(?:صفحة|Page)\s*\d+(?:\s*(?:من|of|\/)\s*\d+)?$/i.test(originalLine)) continue;
    if (/^\d+\s*\/\s*\d+$/.test(originalLine)) continue;
    if (/^--+\s*$/.test(originalLine)) continue;

    const line = cleanText(originalLine);

    if (!currentQ && questions.length === 0 && (line.includes('أسئلة') || line.includes('اختبار') || line.includes('امتحان')) && !line.match(/^[1-9]/)) {
      currentCategory = line;
      continue;
    }

    const sectionMatch =
      line.match(/^(?:الوحدة|القسم|الفصل|الموضوع|المجال|المحور|المادة)\s*([^:\n]+)[:\-]\s*(.+)/i) ||
      line.match(/^[\-—=]{3,}\s*(.+?)\s*[\-—=]{3,}$/);
    if (sectionMatch && !line.match(/^[أ-دA-Da-d1-4][\.\-\)]/)) {
      currentCategory = cleanText((sectionMatch[0] || '').replace(/[\-—=]+/g, ''));
      continue;
    }

    // Question Bank PDF format: e.g. "سؤال 1# من 190 ..." or "1# السؤال ..." or "سؤال 1#"
    const bankQMatch = line.match(/(?:\d+\s*من\s*)?#?(\d+)[#\s]*\s*(?:السؤال|الؤال|سؤال|س)\s*[:\.\-]?\s*(.+)/i) ||
                       line.match(/سؤال\s*(\d+)#?\s*(?:من\s*\d+)?[:\.\-]?\s*(.+)/i);
    if (bankQMatch) {
      finalizeCurrentQ();
      currentQ = (bankQMatch[2] || bankQMatch[1] || '').replace(/\(ن\s*\d+\)\s*(سهل|متوسط|صعب|خبير)?/g, '').replace(/\(?(?:سهل|متوسط|صعب|خبير)\)?\s*\(?\d+\s*ن\)?/g, '').trim();
      continue;
    }

    // In-line multiple options: "أ ... ب ..." or "ج ... د ..."
    const inlineMatches = [...line.matchAll(/(?:^|\s{2,}|\t)[\(\[]?\s*([أ-دA-Da-d])\s*[\)\]\.\-\:\/]\s*([^\t\n]+?)(?=(?:\s{2,}|\t)[\(\[]?[أ-دA-Da-d][\)\]\.\-\:\/]|$)/g)];
    if (currentQ && inlineMatches.length >= 2) {
      for (const m of inlineMatches) {
        const l = m[1];
        let t = cleanText(m[2]);
        const idx = letterMap[l] !== undefined ? letterMap[l] : currentOptions.length;
        if (t.includes('✅') || t.includes('✓') || t.includes('✔') || /ال?إجابة\s*ال?صحيحة/.test(t)) {
          currentCorrectIdx = idx;
          t = t.replace(/[✅✓✔]/g, '').replace(/ال?إجابة\s*ال?صحيحة/g, '').trim();
        }
        currentOptions[idx] = t;
      }
      continue;
    }

    const optLetterMatch = line.match(/^[\(\[]?\s*([أ-دA-Da-d])\s*[\)\]\.\-\:\/]\s*(.+)/);
    if (optLetterMatch && currentQ) {
      const optLetter = optLetterMatch[1];
      let optText = cleanText(optLetterMatch[2]);
      const targetIdx = letterMap[optLetter] !== undefined ? letterMap[optLetter] : currentOptions.length;

      if (line.includes('✅') || optText.includes('✅') || optText.includes('✓') || optText.includes('✔') || /ال?إجابة\s*ال?صحيحة/.test(optText)) {
        currentCorrectIdx = targetIdx;
        optText = optText.replace(/[✅✓✔]/g, '').replace(/ال?إجابة\s*ال?صحيحة/g, '').trim();
      }

      currentOptions[targetIdx] = optText;
      continue;
    }

    const qMatch = line.match(/^(?:(?:س(?:ؤال)?|q(?:uestion)?)\s*[\d\(\)]*[:\.\-]?\s*|(?:\(?\d{1,3}\)?)\s*[\.\-\)]\s*|#\s*\d{1,3}\s*[:\.\-]?\s*)(.+)/i);
    if (qMatch && !optLetterMatch) {
      finalizeCurrentQ();
      currentQ = cleanText(qMatch[1]);
      continue;
    }

    if (currentQ && currentOptions.length === 0) {
      currentQ += ' ' + line;
    } else if (currentQ && currentOptions.length > 0) {
      if (line.includes('✅') || line.includes('✓') || line.includes('✔')) {
        currentCorrectIdx = currentOptions.length - 1;
      } else {
        const lastIdx = currentOptions.length - 1;
        currentOptions[lastIdx] = cleanText(currentOptions[lastIdx] + ' ' + line);
      }
    }
  }

  finalizeCurrentQ();
  return questions;
}

const rawText = fs.readFileSync(path.join(__dirname, 'extracted_190.txt'), 'utf8');
const questions = parseQuestionsFromText(rawText);
console.log('Total extracted questions from 190 bank:', questions.length);
if (questions.length > 0) {
  console.log('Q1:', questions[0]);
  console.log('Q10:', questions[9]);
  console.log('Q100:', questions[99]);
  console.log('Q190:', questions[questions.length - 1]);
}
