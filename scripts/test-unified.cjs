const fs = require('fs');
const { extractPdfTextWithHighlights } = require('../electron/pdfHighlightExtractor.cjs');

function reverseWordIfArabic(w) {
  if (/[\u0600-\u06FF]/.test(w)) {
    return w.split('').reverse().join('');
  }
  return w;
}

function fixReversedArabic(str) {
  if (!str) return '';
  return str.split(' ').map(reverseWordIfArabic).reverse().join(' ');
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

function cleanQuestion(raw) {
  if (!raw) return '';
  let q = cleanText(raw);
  
  // 1. Strip leading question numbers and words: 'سؤال 1# من 190', 'ؤلا 123# من 190', 'سؤال #123', '#1 ', '1. '
  q = q.replace(/^(?:سؤال|الؤال|ؤلا|س)?\s*#?\d+[#\s]*(?:من\s*\d+)?[:\.\-]?\s*/i, '');
  q = q.replace(/^\(?\d{1,3}\)?\s*[\.\-\)]\s*/, '');
  
  // 2. If it has a question mark, keep text up to the question mark and remove trailing difficulty tags / emojis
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

function cleanOption(raw) {
  if (!raw) return '';
  let t = cleanText(raw);
  t = t
    .replace(/[✅✓✔]/g, '')
    .replace(/ال?إجابة\s*ال?صحيحة/g, '')
    .replace(/ﺔﺤﯿﺤﺼﻟا\s*ﺔﺑﺎﺟﻹا/g, '')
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

function parseQuestionsFromText(rawText, defaultCategory = 'أسئلة عامة') {
  if (!rawText || !rawText.trim()) return [];

  const letterMap = {
    'أ': 0, 'ا': 0, 'A': 0, 'a': 0, '1': 0,
    'ب': 1, 'B': 1, 'b': 1, '2': 1,
    'ج': 2, 'C': 2, 'c': 2, '3': 2,
    'د': 3, 'D': 3, 'd': 3, '4': 3,
  };

  const hasPresentation = /[\uFB50-\uFDFF\uFE70-\uFEFF]/.test(rawText);
  const rawLines = rawText.split(/\r?\n/);
  const questions = [];

  let currentCategory = defaultCategory;
  let currentQ = '';
  let currentOptions = [];
  let currentCorrectIdx = -1;
  let currentDifficulty = 'medium';
  let currentPoints = 200;

  const finalizeCurrentQ = () => {
    const qClean = cleanQuestion(currentQ);
    if (!qClean || qClean.length < 3) {
      currentQ = ''; currentOptions = []; currentCorrectIdx = -1; return;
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

      const finalOptions = [opt0, opt1, opt2, opt3];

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

    currentQ = ''; currentOptions = []; currentCorrectIdx = -1;
    currentDifficulty = 'medium'; currentPoints = 200;
  };

  for (let li = 0; li < rawLines.length; li++) {
    const originalLine = rawLines[li].replace(/[\u200E\u200F\u202A-\u202E\uFEFF]/g, '').trim();
    if (!originalLine) continue;

    // Filter out page footers, headers, dividers
    if (/^--\s*\d+\s*(?:of|\/|من)\s*\d+\s*--$/i.test(originalLine)) continue;
    if (/^(?:صفحة|Page)\s*\d+(?:\s*(?:من|of|\/)\s*\d+)?$/i.test(originalLine)) continue;
    if (/^\d+\s*\/\s*\d+$/.test(originalLine)) continue;
    if (/^--+\s*$/.test(originalLine)) continue;
    if (/تحد[ييا]\s*([ييا]\s*)?ال?عباقرة|مصطفى\s*عو[اآ]د|بنك\s*ال[أاإآ]سئلة|صفحة\s*\d+|\d+\s*صفحة|ﺔﺤﻔﺻ|إجمالي\s*الأسئلة|يلامجإ|عدد\s*الأقسام/i.test(originalLine)) continue;

    // Filter out page 1 table of contents in CS 190 PDF
    if (originalLine.includes('الوحدة') && (originalLine.match(/سؤال/g) || []).length >= 2) continue;
    if (originalLine.includes('أساسيات الحاسوب') && (originalLine.match(/سؤال/g) || []).length >= 2) continue;
    if (originalLine.includes('أمن الشبكات') && (originalLine.match(/سؤال/g) || []).length >= 2) continue;

    const cols = originalLine.includes('\t') ? originalLine.split('\t').map(c => c.trim()).filter(Boolean) : [];

    // Document / Category detection
    const lineForCat = hasPresentation ? fixReversedArabic(originalLine.normalize('NFKC')) : originalLine;
    const isSectionHeader = (lineForCat.includes('الوحدة') || lineForCat.includes('القسم') || lineForCat.includes('أساسيات') || lineForCat.includes('أمن الشبكات')) &&
                            !cols.some(c => c.includes('#')) && !originalLine.includes('سؤال 1#');
    if (isSectionHeader && cols.length <= 2) {
      const fixedCat = lineForCat;
      const cleanCat = cleanText(fixedCat.replace(/\(\d+\s*سؤ?الًا?\)/g, '').replace(/\(\d+\s*-\s*\d+\)/g, '').trim());
      if (cleanCat.length > 4) {
        currentCategory = cleanCat;
        continue;
      }
    }

    // Question Bank format (e.g. CS 190)
    const isBankQ = (cols.some(c => c.includes('الﺆﺳ') || c.includes('سؤال') || c.includes('ؤلا')) && cols.some(c => c.includes('#')));
    
    // Standard Question format (e.g. Physics)
    const qMatch = originalLine.match(/^(?:(?:س(?:ؤال)?|q(?:uestion)?)\s*[\d\(\)]*[:\.\-]?\s*|(?:\(?\d{1,3}\)?)\s*[\.\-\)]\s*|#\s*\d{1,3}\s*[:\.\-]?\s*)(.+)/i);
    const optLetterMatch = originalLine.match(/^[\(\[]?\s*([أ-دA-Da-d])\s*[\)\]\.\-\:\/]\s*(.+)/);

    if (isBankQ) {
      finalizeCurrentQ();
      const qCol = cols.find(c => !c.includes('#') && !c.includes('(ن') && c.length > 5) || cols[1] || cols[0];
      const fixedQText = hasPresentation ? fixReversedArabic(qCol.normalize('NFKC')) : qCol;

      // Parse difficulty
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

    if (qMatch && !optLetterMatch && !cols.some(c => letterMap[c] !== undefined && c.length === 1)) {
      finalizeCurrentQ();
      currentQ = qMatch[1];
      continue;
    }

    // Process Table Columns options if tabbed (CS 190 format)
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

    // Process inline options (e.g. "أ) ...   ب) ...")
    const inlineMatches = [...originalLine.matchAll(/(?:^|\s{2,}|\t)[\(\[]?\s*([أ-دA-Da-d])\s*[\)\]\.\-\:\/]\s*([^\t\n]+?)(?=(?:\s{2,}|\t)[\(\[]?[أ-دA-Da-d][\)\]\.\-\:\/]|$)/g)];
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

    // Process single letter option line (Physics format: "أ) ...")
    if (optLetterMatch && currentQ) {
      const optLetter = optLetterMatch[1];
      let optText = cleanOption(optLetterMatch[2]);
      const targetIdx = letterMap[optLetter] !== undefined ? letterMap[optLetter] : currentOptions.length;

      if (originalLine.includes('✅') || originalLine.includes('✓') || originalLine.includes('✔') || /ال?إجابة\s*ال?صحيحة/.test(originalLine)) {
        currentCorrectIdx = targetIdx;
      }

      currentOptions[targetIdx] = optText;
      continue;
    }

    // Question or option continuation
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

async function run() {
  console.log('=== TEST 1: CS 190 Questions Bank PDF ===');
  const csBuf = fs.readFileSync('بنك_اسئلة_الحاسب_الالي_من_سيربح_المليون.pdf');
  const csExt = await extractPdfTextWithHighlights(csBuf);
  const csQs = parseQuestionsFromText(csExt.text);
  console.log('CS 190 Total:', csQs.length);
  
  const q123 = csQs.find(q => q.question.includes('تذهب الملفات') || q.options.some(o => o.includes('المحذوفات')));
  console.log('\n--- QUESTION 123 ---');
  console.log('Question:', q123.question);
  console.log('Category:', q123.category);
  console.log('Difficulty:', q123.difficulty, 'Points:', q123.points);
  console.log('Options:');
  console.log('  أ:', q123.options[0]);
  console.log('  ب:', q123.options[1]);
  console.log('  ج:', q123.options[2]);
  console.log('  د:', q123.options[3]);
  console.log('Correct Answer Index:', q123.correctAnswerIndex, '->', q123.options[q123.correctAnswerIndex]);

  console.log('\n=== TEST 2: Physics 30 Questions PDF ===');
  const physBuf = fs.readFileSync('C:\\Users\\mou1\\Desktop\\أسئلة الاختيار من متعدد في الفيزياء.pdf');
  const physExt = await extractPdfTextWithHighlights(physBuf);
  const physQs = parseQuestionsFromText(physExt.text);
  console.log('Physics Total:', physQs.length);
  console.log('Q1 Question:', physQs[0].question);
  console.log('Q1 Options:', physQs[0].options);
  console.log('Q1 Correct:', physQs[0].correctAnswerIndex, '->', physQs[0].options[physQs[0].correctAnswerIndex]);
}

run().catch(console.error);
