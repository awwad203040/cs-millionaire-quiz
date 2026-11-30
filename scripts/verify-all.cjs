const fs = require('fs');
const { extractPdfTextWithHighlights } = require('../electron/pdfHighlightExtractor.cjs');

function fixArabicPresentationForms(str) {
  if (!str) return '';
  const hasPresentation = /[\uFB50-\uFDFF\uFE70-\uFEFF]/.test(str);
  if (!hasPresentation) return str;

  const nfkc = str.normalize('NFKC');
  return nfkc
    .split('\n')
    .map(line => {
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

    const sectionMatch =
      line.match(/^(?:الوحدة|القسم|الفصل|الموضوع|المجال|المحور|المادة|أساسيات)\s*([^:\n]+)[:\-]\s*(.+)/i) ||
      line.match(/^[\-—=]{3,}\s*(.+?)\s*[\-—=]{3,}$/);
    if (sectionMatch && !line.match(/^[أ-دA-Da-d1-4][\.\-\)]/) && !line.includes('سؤال')) {
      currentCategory = cleanText((sectionMatch[0] || '').replace(/[\-—=]+/g, ''));
      continue;
    }

    // Check Question Bank table format (e.g. line has tabs and starts with question number)
    const isTabbed = originalLine.includes('\t');
    const cols = isTabbed ? originalLine.split('\t').map(c => c.trim()).filter(Boolean) : [];

    // Bank Question detection
    const isBankQ = (cols.some(c => c.includes('سؤال') || c.includes('الؤال')) && cols.some(c => c.includes('#'))) ||
                    line.match(/^سؤال\s*#?\d+/i) ||
                    line.match(/^\d+#\s*سؤال/i);

    const qMatch = line.match(/^(?:(?:س(?:ؤال)?|q(?:uestion)?)\s*[\d\(\)]*[:\.\-]?\s*|(?:\(?\d{1,3}\)?)\s*[\.\-\)]\s*|#\s*\d{1,3}\s*[:\.\-]?\s*)(.+)/i);
    const optLetterMatch = line.match(/^[\(\[]?\s*([أ-دA-Da-d])\s*[\)\]\.\-\:\/]\s*(.+)/);

    if (isBankQ) {
      finalizeCurrentQ();
      const qCol = cols.length > 0 ? (cols.find(c => !c.includes('#') && !c.includes('(ن') && c.length > 5) || cols[1] || cols[0]) : line;
      currentQ = cleanText(qCol.replace(/سؤال\s*#?\d+\s*(من\s*\d+)?/g, '').replace(/\(ن\s*\d+\)\s*(سهل|متوسط|صعب|خبير)?/g, '').replace(/\(?(?:سهل|متوسط|صعب|خبير)\)?\s*\(?\d+\s*ن\)?/g, ''));
      continue;
    }

    if (qMatch && !optLetterMatch && !cols.some(c => letterMap[c] !== undefined && c.length === 1)) {
      finalizeCurrentQ();
      currentQ = cleanText(qMatch[1]);
      continue;
    }

    // Process Table Columns options if tabbed (e.g. col 0 is 'أ', col 1 is text...)
    if (currentQ && isTabbed && cols.some(c => letterMap[c] !== undefined && c.length === 1)) {
      let activeIdx = -1;
      for (const col of cols) {
        const colNorm = cleanText(col);
        if (letterMap[colNorm] !== undefined && colNorm.length === 1) {
          activeIdx = letterMap[colNorm];
        } else if (col.includes('✓') || col.includes('✅') || col.includes('الصحيحة')) {
          if (activeIdx >= 0) currentCorrectIdx = activeIdx;
        } else if (activeIdx >= 0) {
          currentOptions[activeIdx] = currentOptions[activeIdx] ? currentOptions[activeIdx] + ' ' + colNorm : colNorm;
        }
      }
      continue;
    }

    // Process inline options (e.g. "أ) ...   ب) ...")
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

    // Process single letter option line (e.g. "أ) ...")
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

    // Question / Option continuation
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
  console.log('=== TEST 1: CS 190 Questions Bank PDF ===');
  const csBuf = fs.readFileSync('بنك_اسئلة_الحاسب_الالي_من_سيربح_المليون.pdf');
  const csExtracted = await extractPdfTextWithHighlights(csBuf);
  const csQuestions = parseQuestionsFromText(csExtracted.text);
  console.log('CS 190 Total extracted:', csQuestions.length);
  if (csQuestions.length > 0) {
    console.log('Q1 Question:', csQuestions[0].question);
    console.log('Q1 Options:', csQuestions[0].options);
    console.log('Q1 Correct:', csQuestions[0].correctAnswerIndex, '->', csQuestions[0].options[csQuestions[0].correctAnswerIndex]);
    console.log('Last Q Question:', csQuestions[csQuestions.length - 1].question);
    console.log('Last Q Correct:', csQuestions[csQuestions.length - 1].correctAnswerIndex, '->', csQuestions[csQuestions.length - 1].options[csQuestions[csQuestions.length - 1].correctAnswerIndex]);
  }

  console.log('\n=== TEST 2: Physics 30 Questions PDF ===');
  const physBuf = fs.readFileSync('C:\\Users\\mou1\\Desktop\\أسئلة الاختيار من متعدد في الفيزياء.pdf');
  const physExtracted = await extractPdfTextWithHighlights(physBuf);
  const physQuestions = parseQuestionsFromText(physExtracted.text);
  console.log('Physics Total extracted:', physQuestions.length);
  if (physQuestions.length > 0) {
    console.log('Q1 Question:', physQuestions[0].question);
    console.log('Q1 Options:', physQuestions[0].options);
    console.log('Q1 Correct:', physQuestions[0].correctAnswerIndex, '->', physQuestions[0].options[physQuestions[0].correctAnswerIndex]);
    console.log('Last Q Question:', physQuestions[physQuestions.length - 1].question);
    console.log('Last Q Correct:', physQuestions[physQuestions.length - 1].correctAnswerIndex, '->', physQuestions[physQuestions.length - 1].options[physQuestions[physQuestions.length - 1].correctAnswerIndex]);
  }
}

run().catch(console.error);
