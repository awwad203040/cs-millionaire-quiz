const fs = require('fs');
const { PDFParse } = require('pdf-parse');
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
    .replace(/^\.\s*/, '') // leading dot from Arabic punctuation
    .trim();
  return t;
}

async function test() {
  const buf = fs.readFileSync('بنك_اسئلة_الحاسب_الالي_من_سيربح_المليون.pdf');
  const parser = new PDFParse({ data: buf });
  await parser.load();
  const res = await parser.getText();
  
  const letterMap = { 'أ': 0, 'ا': 0, 'ب': 1, 'ج': 2, 'د': 3 };
  const lines = res.text.split('\n');
  
  let currentCategory = 'أساسيات الحاسوب';
  let currentQ = null;
  const questions = [];
  
  for (let li = 0; li < lines.length; li++) {
    const rawLine = lines[li];
    const lineTrimmed = rawLine.trim();
    if (!lineTrimmed) continue;

    // Filter out page footers, headers, table of contents, and dividers
    if (/^--\s*\d+\s*(?:of|\/|من)\s*\d+\s*--$/i.test(lineTrimmed)) continue;
    if (/تحد[ييا]\s*([ييا]\s*)?ال?عباقرة|مصطفى\s*عو[اآ]د|بنك\s*ال[أاإآ]سئلة|صفحة\s*\d+|\d+\s*صفحة|ﺔﺤﻔﺻ|إجمالي\s*الأسئلة|يلامجإ|عدد\s*الأقسام/i.test(lineTrimmed)) continue;
    
    // Ignore page 1 table of contents summary (lines with multiple unit counts)
    if (lineTrimmed.includes('الوحدة') && (lineTrimmed.match(/سؤال/g) || []).length >= 2) continue;
    if (lineTrimmed.includes('أساسيات الحاسوب') && (lineTrimmed.match(/سؤال/g) || []).length >= 2) continue;
    if (lineTrimmed.includes('أمن الشبكات') && (lineTrimmed.match(/سؤال/g) || []).length >= 2) continue;

    const cols = lineTrimmed.split('\t').map(c => c.trim()).filter(Boolean);

    // Section Category detection
    const isSectionHeader = (lineTrimmed.includes('الوحدة') || lineTrimmed.includes('القسم') || lineTrimmed.includes('أساسيات') || lineTrimmed.includes('أمن الشبكات')) &&
                            !cols.some(c => c.includes('#')) && !lineTrimmed.includes('سؤال 1#');
    if (isSectionHeader && cols.length <= 2) {
      const catText = fixReversedArabic(lineTrimmed.normalize('NFKC'))
        .replace(/\(\d+\s*سؤ?الًا?\)/g, '')
        .replace(/\(\d+\s*-\s*\d+\)/g, '')
        .trim();
      if (catText.length > 5) {
        currentCategory = catText;
        continue;
      }
    }

    // Check if line is a question line
    const isQuestionLine = (cols.some(c => c.includes('الﺆﺳ') || c.includes('سؤال')) && cols.some(c => c.includes('#')));
    
    if (isQuestionLine) {
      if (currentQ && currentQ.options.filter(Boolean).length >= 2) {
        questions.push(currentQ);
      }
      
      const qCol = cols.find(c => !c.includes('#') && !c.includes('(ن') && c.length > 5) || cols[1] || cols[0];
      const fixedQText = fixReversedArabic(qCol.normalize('NFKC'));
      
      // Parse difficulty & points from question line
      let difficulty = 'medium';
      let points = 200;
      if (lineTrimmed.includes('سهل') || lineTrimmed.includes('100')) {
        difficulty = 'easy'; points = 100;
      } else if (lineTrimmed.includes('متوسط') || lineTrimmed.includes('200')) {
        difficulty = 'medium'; points = 200;
      } else if (lineTrimmed.includes('صعب') || lineTrimmed.includes('300')) {
        difficulty = 'hard'; points = 300;
      } else if (lineTrimmed.includes('خبير') || lineTrimmed.includes('500')) {
        difficulty = 'expert'; points = 500;
      }

      currentQ = {
        id: `q-${questions.length + 1}`,
        category: currentCategory,
        question: cleanQuestion(fixedQText),
        options: ['', '', '', ''],
        correctAnswerIndex: -1,
        difficulty,
        points,
      };
      continue;
    }

    // Process options
    if (currentQ && cols.length > 0) {
      let activeIdx = -1;
      for (const col of cols) {
        const colNorm = col.normalize('NFKC').trim();
        if (letterMap[colNorm] !== undefined && colNorm.length === 1) {
          activeIdx = letterMap[colNorm];
        } else if (col.includes('✓') || col.includes('ﺔﺤﯿﺤﺼﻟا') || col.includes('الصحيحة')) {
          if (activeIdx >= 0) currentQ.correctAnswerIndex = activeIdx;
        } else if (activeIdx >= 0) {
          const fixedText = cleanOption(fixReversedArabic(colNorm));
          if (fixedText) {
            currentQ.options[activeIdx] = currentQ.options[activeIdx] ? currentQ.options[activeIdx] + ' ' + fixedText : fixedText;
          }
        }
      }
    }
  }

  if (currentQ && currentQ.options.filter(Boolean).length >= 2) {
    questions.push(currentQ);
  }

  console.log('Total extracted:', questions.length);
  const q123 = questions[122];
  console.log('\n--- CLEAN QUESTION 123 ---');
  console.log('Question:', q123.question);
  console.log('Category:', q123.category);
  console.log('Difficulty:', q123.difficulty, 'Points:', q123.points);
  console.log('Option أ:', q123.options[0]);
  console.log('Option ب:', q123.options[1]);
  console.log('Option ج:', q123.options[2]);
  console.log('Option د:', q123.options[3]);
  console.log('Correct Answer Index:', q123.correctAnswerIndex, '->', q123.options[q123.correctAnswerIndex]);
}

test().catch(console.error);
