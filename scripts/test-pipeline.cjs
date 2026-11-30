const fs = require('fs');
const path = require('path');
const { PDFParse } = require('pdf-parse');

async function extractPdfTextWithHighlights(buffer) {
  const parser = new PDFParse({ data: buffer });
  await parser.load();
  const doc = parser.doc;
  const numPages = doc.numPages;

  let fullText = '';

  for (let p = 1; p <= numPages; p++) {
    const page = await doc.getPage(p);
    const tc = await page.getTextContent();
    const ops = await page.getOperatorList();

    // 1. Find highlight rectangles
    const highlightRects = [];
    for (let i = 0; i < ops.fnArray.length; i++) {
      if (ops.fnArray[i] === 91) {
        const args = ops.argsArray[i];
        if (args && args[0] === 23 && args[2]) {
          const b = args[2];
          const y1 = Number(b[1] ?? b['1']);
          const y2 = Number(b[3] ?? b['3']);
          const minY = Math.min(y1, y2);
          const maxY = Math.max(y1, y2);
          const height = maxY - minY;
          if (height >= 6 && height <= 35) {
            highlightRects.push({ minY, maxY });
          }
        }
      }
    }

    // 2. Group text items by line Y coordinate
    const items = tc.items.filter(it => it.str && it.str.trim());
    const lines = [];
    for (const item of items) {
      const y = item.transform[5];
      let line = lines.find(l => Math.abs(l.y - y) <= 4);
      if (!line) {
        line = { y, items: [] };
        lines.push(line);
      }
      line.items.push(item);
    }

    // Sort lines top to bottom
    lines.sort((a, b) => b.y - a.y);

    for (const line of lines) {
      // Sort items within line from right to left (descending X for Arabic)
      line.items.sort((a, b) => b.transform[4] - a.transform[4]);
      let lineStr = line.items.map(it => it.str).join(' ');

      // Check if this line is highlighted
      const isHighlighted = highlightRects.some(r => {
        return line.y >= r.minY - 5 && line.y <= r.maxY + 5;
      });

      if (isHighlighted && /^[\(\[]?\s*[أ-دA-Da-d1-4]\s*[\.\t\-\)\:]/.test(lineStr.trim())) {
        lineStr += ' ✅';
      }

      fullText += lineStr + '\n';
    }

    fullText += `\n-- ${p} of ${numPages} --\n\n`;
  }

  return { text: fullText, numPages };
}

function fixArabicLigatures(str) {
  if (!str) return '';
  return str
    // 1. Fix inverted start-of-word Lam-Alif ligatures: 'األ' -> 'الأ', 'اإل' -> 'الإ', 'اآل' -> 'الآ'
    .replace(/األ/g, 'الأ')
    .replace(/اإل/g, 'الإ')
    .replace(/اآل/g, 'الآ')
    // 2. Fix double Alif before Lam at start of word:
    .replace(/(^|[\s\(\[\"\'\-\:\.،؛])اال([ء-ي])/g, '$1الا$2')
    .replace(/([بكفلو])اال([ء-ي])/g, '$1الا$2')
    // 3. Fix standalone 'ال' particle -> 'لا'
    .replace(/(^|[\s\(\[\"\'\-\:\.،؛])ال([\s\)\"\'\-\:\.،؛]|$)/g, '$1لا$2')
    // 4. Fix 'الال' -> 'اللا'
    .replace(/(^|[\s\(\[\"\'\-\:\.،؛])الال/g, '$1اللا')
    // 5. Fix common reversed lam-alif words: اختالف -> اختلاف
    .replace(/اختالف/g, 'اختلاف')
    .replace(/خالف/g, 'خلاف');
}

function cleanText(t) {
  if (!t) return '';
  return t
    .replace(/[\u200E\u200F\u202A-\u202E\uFEFF]/g, '')
    .replace(/[\r\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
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
      while (currentOptions.length < 4) currentOptions.push(`الخيار ${currentOptions.length + 1}`);
      if (currentOptions.length > 4) currentOptions = currentOptions.slice(0, 4);
      if (currentCorrectIdx < 0 || currentCorrectIdx >= 4) currentCorrectIdx = 0;

      const qIndex = questions.length + 1;
      const difficulty = qIndex % 3 === 0 ? 'hard' : qIndex % 2 === 0 ? 'medium' : 'easy';
      const points = difficulty === 'easy' ? 100 : difficulty === 'medium' ? 200 : 300;

      questions.push({
        id: `imported-${Date.now()}-${qIndex}`,
        category: currentCategory,
        question: qClean,
        options: [
          cleanText(currentOptions[0]),
          cleanText(currentOptions[1]),
          cleanText(currentOptions[2]),
          cleanText(currentOptions[3]),
        ],
        correctAnswerIndex: currentCorrectIdx,
        difficulty,
        points,
        explanation: currentExplanation || `الإجابة الصحيحة هي: ${cleanText(currentOptions[currentCorrectIdx])}`,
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

    const optLetterMatch = line.match(/^[\(\[]?\s*([أ-دA-Da-d])\s*[\)\]\.\-\:\/]\s*(.+)/);
    if (optLetterMatch && currentQ) {
      const optLetter = optLetterMatch[1];
      let optText = cleanText(optLetterMatch[2]);
      const targetIdx = letterMap[optLetter] !== undefined ? letterMap[optLetter] : currentOptions.length;

      if (optText.includes('✅') || optText.includes('✓') || optText.includes('✔') || /ال?إجابة\s*ال?صحيحة/.test(optText)) {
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

    const optNumMatch = line.match(/^[\(\[]?\s*([1-4])\s*[\)\]\.\-\:\/]\s*(.+)/);
    if (optNumMatch && currentQ && currentOptions.length < 4 && !line.includes('؟') && !line.includes('?')) {
      const optNum = parseInt(optNumMatch[1], 10) - 1;
      let optText = cleanText(optNumMatch[2]);
      if (optText.includes('✅') || optText.includes('✓') || optText.includes('✔')) {
        currentCorrectIdx = optNum;
        optText = optText.replace(/[✅✓✔]/g, '').trim();
      }
      currentOptions[optNum] = optText;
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

async function run() {
  const buf = fs.readFileSync('C:\\Users\\mou1\\Desktop\\أسئلة الاختيار من متعدد في الفيزياء.pdf');
  const extracted = await extractPdfTextWithHighlights(buf);
  const questions = parseQuestionsFromText(extracted.text);
  console.log('Total parsed questions:', questions.length);
  
  const letters = ['أ', 'ب', 'ج', 'د'];
  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    const letter = letters[q.correctAnswerIndex];
    const ansText = q.options[q.correctAnswerIndex];
    console.log(`Q${i+1}: Ans=[${letter}] (${ansText})`);
  }
}

run().catch(console.error);
