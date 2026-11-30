const fs = require('fs');
const { PDFParse } = require('pdf-parse');

function fixArabicPresentationForms(str) {
  if (!str) return '';
  const hasPresentation = /[\uFB50-\uFDFF\uFE70-\uFEFF]/.test(str);
  if (!hasPresentation) return str;

  const nfkc = str.normalize('NFKC');
  return nfkc
    .split('\n')
    .map(line => {
      // If line has tabs, process each column
      return line.split('\t').map(part => {
        const words = part.split(' ');
        return words
          .map(w => (/[\u0600-\u06FF]/.test(w) ? w.split('').reverse().join('') : w))
          .reverse()
          .join(' ');
      }).join('\t');
    })
    .join('\n');
}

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

  const text = fixArabicLigatures(fixArabicPresentationForms(rawText));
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

      const opt0 = currentOptions[0] || 'الخيار 1';
      const opt1 = currentOptions[1] || 'الخيار 2';
      const opt2 = currentOptions[2] || 'الخيار 3';
      const opt3 = currentOptions[3] || 'الخيار 4';

      const finalOptions = [
        cleanText(opt0.replace(/[✅✓✔]/g, '').trim()),
        cleanText(opt1.replace(/[✅✓✔]/g, '').trim()),
        cleanText(opt2.replace(/[✅✓✔]/g, '').trim()),
        cleanText(opt3.replace(/[✅✓✔]/g, '').trim()),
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

    // Category / Section header: e.g. "الوحدة الأولى: ..." or "أساسيات الحاسوب - القسم الأول: ..."
    const sectionMatch =
      line.match(/^(?:الوحدة|القسم|الفصل|الموضوع|المجال|المحور|المادة|أساسيات)\s*([^:\n]+)[:\-]\s*(.+)/i) ||
      line.match(/^[\-—=]{3,}\s*(.+?)\s*[\-—=]{3,}$/);
    if (sectionMatch && !line.match(/^[أ-دA-Da-d1-4][\.\-\)]/) && !line.includes('سؤال')) {
      currentCategory = cleanText((sectionMatch[0] || '').replace(/[\-—=]+/g, ''));
      continue;
    }

    // Question Bank PDF format: e.g. "سؤال 1# من 190 ..." or "سؤال 1# ..." or "1# السؤال ..."
    const bankQMatch = line.match(/(?:سؤال|الؤال|س)?\s*#?(\d+)[#\s]*(?:من\s*\d+)?\s*(?:السؤال|الؤال|سؤال|س)?\s*[:\.\-]?\s*(.+)/i);
    // Standard Question pattern: "1. ..." or "س1: ..."
    const qMatch = line.match(/^(?:(?:س(?:ؤال)?|q(?:uestion)?)\s*[\d\(\)]*[:\.\-]?\s*|(?:\(?\d{1,3}\)?)\s*[\.\-\)]\s*|#\s*\d{1,3}\s*[:\.\-]?\s*)(.+)/i);
    const optLetterMatch = line.match(/^[\(\[]?\s*([أ-دA-Da-d])\s*[\)\]\.\-\:\/\t\s]\s*(.+)/);

    if ((bankQMatch && !optLetterMatch && (line.includes('سؤال') || line.includes('#'))) || (qMatch && !optLetterMatch)) {
      finalizeCurrentQ();
      const rawQ = bankQMatch ? bankQMatch[2] : qMatch[1];
      currentQ = cleanText((rawQ || '').replace(/\(ن\s*\d+\)\s*(سهل|متوسط|صعب|خبير)?/g, '').replace(/\(?(?:سهل|متوسط|صعب|خبير)\)?\s*\(?\d+\s*ن\)?/g, ''));
      continue;
    }

    // In-line tab-separated or multi-space options: e.g. "أ  خيار 1    ب  خيار 2"
    if (currentQ && (originalLine.includes('\t') || originalLine.match(/[أA]\s+.+[بB]\s+/))) {
      const parts = originalLine.split(/\t|\s{3,}/).map(p => p.trim()).filter(Boolean);
      let matchedAny = false;
      for (const p of parts) {
        const subOpt = p.match(/^[\(\[]?\s*([أ-دA-Da-d])\s*[\)\]\.\-\:\/\s]?\s*(.+)/);
        if (subOpt) {
          const l = subOpt[1];
          let t = cleanText(subOpt[2]);
          const idx = letterMap[l] !== undefined ? letterMap[l] : currentOptions.length;
          if (p.includes('✅') || p.includes('✓') || p.includes('✔') || /ال?إجابة\s*ال?صحيحة/.test(p)) {
            currentCorrectIdx = idx;
            t = t.replace(/[✅✓✔]/g, '').replace(/ال?إجابة\s*ال?صحيحة/g, '').trim();
          }
          currentOptions[idx] = t;
          matchedAny = true;
        }
      }
      if (matchedAny) continue;
    }

    // Single letter option line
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

    if (currentQ && currentOptions.length === 0) {
      currentQ += ' ' + line;
    } else if (currentQ && currentOptions.length > 0) {
      if (line.includes('✅') || line.includes('✓') || line.includes('✔')) {
        currentCorrectIdx = currentOptions.length - 1;
      } else {
        const lastIdx = currentOptions.length - 1;
        currentOptions[lastIdx] = cleanText((currentOptions[lastIdx] || '') + ' ' + line);
      }
    }
  }

  finalizeCurrentQ();
  return questions;
}

async function run() {
  const buf = fs.readFileSync('بنك_اسئلة_الحاسب_الالي_من_سيربح_المليون.pdf');
  const parser = new PDFParse({ data: buf });
  await parser.load();
  const textObj = await parser.getText();
  
  console.log('Parsing 190 questions...');
  const questions = parseQuestionsFromText(textObj.text);
  console.log('Total extracted questions:', questions.length);
  if (questions.length > 0) {
    console.log('Sample Q1:');
    console.log('Question:', questions[0].question);
    console.log('Options:', questions[0].options);
    console.log('Correct Answer Index:', questions[0].correctAnswerIndex, '->', questions[0].options[questions[0].correctAnswerIndex]);
    
    console.log('\nSample Q2:');
    console.log('Question:', questions[1].question);
    console.log('Options:', questions[1].options);
    console.log('Correct Answer Index:', questions[1].correctAnswerIndex, '->', questions[1].options[questions[1].correctAnswerIndex]);

    console.log('\nLast Question:');
    const last = questions[questions.length - 1];
    console.log('Question:', last.question);
    console.log('Options:', last.options);
    console.log('Correct Answer Index:', last.correctAnswerIndex, '->', last.options[last.correctAnswerIndex]);
  }
}

run().catch(console.error);
