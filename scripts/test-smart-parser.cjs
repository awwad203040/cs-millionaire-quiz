const fs = require('fs');
const { PDFParse } = require('pdf-parse');

function cleanText(t) {
  if (!t) return '';
  return t
    .replace(/[\u200E\u200F\u202A-\u202E]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function fixArabicPresentationForms(str) {
  if (!str) return '';
  const hasPresentation = /[\uFB50-\uFDFF\uFE70-\uFEFF]/.test(str);
  if (!hasPresentation) return str;
  const nfkc = str.normalize('NFKC');
  return nfkc.split('\n').map(line => {
    const words = line.split(' ');
    return words.map(w => /[\u0600-\u06FF]/.test(w) ? w.split('').reverse().join('') : w).reverse().join(' ');
  }).join('\n');
}

function parseQuestionsFromText(rawText, defaultCategory = 'أسئلة عامة') {
  if (!rawText || !rawText.trim()) return [];

  const text = fixArabicPresentationForms(rawText);
  const questions = [];

  // Check if text is JSON
  try {
    const parsed = JSON.parse(rawText);
    if (Array.isArray(parsed) && parsed.length > 0 && parsed[0].question && parsed[0].options) {
      return parsed.map((q, idx) => ({
        id: q.id || `imported-${Date.now()}-${idx + 1}`,
        category: q.category || defaultCategory,
        difficulty: q.difficulty || 'medium',
        question: cleanText(q.question),
        options: (q.options || []).slice(0, 4).map(cleanText),
        correctAnswerIndex: typeof q.correctAnswerIndex === 'number' ? q.correctAnswerIndex : 0,
        explanation: q.explanation || `الإجابة الصحيحة هي: ${q.options?.[q.correctAnswerIndex || 0]}`,
        points: q.points || 200,
      }));
    }
  } catch (e) {}

  // Parse text line by line
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);

  let currentCategory = defaultCategory;
  let currentQ = null;
  let currentOptions = [];
  let currentCorrectIdx = -1;
  let currentExplanation = '';

  const finalizeCurrentQ = () => {
    if (!currentQ) return;
    
    if (currentOptions.length >= 2) {
      while (currentOptions.length < 4) {
        currentOptions.push(`خيار ${currentOptions.length + 1}`);
      }
      if (currentOptions.length > 4) {
        currentOptions = currentOptions.slice(0, 4);
      }

      if (currentCorrectIdx < 0 || currentCorrectIdx >= 4) {
        currentCorrectIdx = 0;
      }

      questions.push({
        id: `imported-${Date.now()}-${questions.length + 1}`,
        category: currentCategory,
        question: cleanText(currentQ),
        options: [
          cleanText(currentOptions[0]),
          cleanText(currentOptions[1]),
          cleanText(currentOptions[2]),
          cleanText(currentOptions[3]),
        ],
        correctAnswerIndex: currentCorrectIdx,
        difficulty: (questions.length % 3 === 0 ? 'hard' : questions.length % 2 === 0 ? 'medium' : 'easy'),
        points: (currentCorrectIdx === 0 ? 100 : currentCorrectIdx === 1 ? 200 : currentCorrectIdx === 2 ? 300 : 500),
        explanation: currentExplanation || `الإجابة الصحيحة هي: ${cleanText(currentOptions[currentCorrectIdx])}`
      });
    }

    currentQ = null;
    currentOptions = [];
    currentCorrectIdx = -1;
    currentExplanation = '';
  };

  const letterMap = {
    'أ': 0, 'ا': 0, 'A': 0, 'a': 0,
    'ب': 1, 'B': 1, 'b': 1,
    'ج': 2, 'C': 2, 'c': 2,
    'د': 3, 'D': 3, 'd': 3,
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Check for Section / Category headers
    const sectionMatch = line.match(/^(?:الوحدة|القسم|الفصل|الموضوع|المجال|المحور)\s*([^:\n]+)[:\-]\s*(.+)/i) ||
                         line.match(/^[\-—=]{2,}\s*(.+?)\s*[\-—=]{2,}$/);
    if (sectionMatch && !line.match(/^[أ-دA-Da-d][\.\-\)]/)) {
      currentCategory = cleanText(sectionMatch[0].replace(/[\-—=]+/g, ''));
      continue;
    }

    // Check for Answer line
    const ansMatch = line.match(/(?:الإجابة|الاجابة|الجواب|الحل|Correct\s*Answer|Answer)[:\-]\s*([أ-دA-Da-d1-4]|.+)/i);
    if (ansMatch) {
      const ansTarget = ansMatch[1].trim();
      if (letterMap[ansTarget[0]] !== undefined) {
        currentCorrectIdx = letterMap[ansTarget[0]];
      } else if (['1', '2', '3', '4'].includes(ansTarget[0])) {
        currentCorrectIdx = parseInt(ansTarget[0], 10) - 1;
      } else {
        const foundIdx = currentOptions.findIndex(o => o.includes(ansTarget) || ansTarget.includes(o));
        if (foundIdx >= 0) currentCorrectIdx = foundIdx;
      }
      currentExplanation = cleanText(line);
      continue;
    }

    // Check if line is Question Bank PDF format:
    // e.g. "190 من 1# السؤال ..." or "1# السؤال ..."
    const bankQMatch = line.match(/(?:\d+\s*من\s*)?#?(\d+)[#\s]*\s*(?:السؤال|الؤال|سؤال|س)\s*[:\.\-]?\s*(.+)/i);
    if (bankQMatch) {
      finalizeCurrentQ();
      currentQ = bankQMatch[2].replace(/\(ن\s*\d+\)\s*(سهل|متوسط|صعب|خبير)?/g, '').trim();
      continue;
    }

    // Check for general Question line:
    // e.g. "1. ما هو...", "س1: ...", "السؤال الأول: ..."
    // Must NOT look like an option
    const qMatch = line.match(/^(?:س(?:ؤال)?\s*[\d\(\)]*[:\.\-]?\s*|\d{1,3}[\.\-\)]\s*)(.+)/i);
    const isExplicitOption = /^[\(\[]?([أ-دA-Da-d])[\)\]\.\-\s]\s*(.+)/.test(line);

    if (qMatch && !isExplicitOption) {
      // If we already had a question and collected options, this is clearly the next question
      if (currentQ && currentOptions.length >= 2) {
        finalizeCurrentQ();
        currentQ = qMatch[1];
        continue;
      } else if (!currentQ) {
        currentQ = qMatch[1];
        continue;
      }
    }

    // Check for Options:
    // Case 1: Letter prefix (أ, ب, ج, د or A, B, C, D)
    const optLetterMatch = line.match(/^[\(\[]?([أ-دA-Da-d])[\)\]\.\-\s]\s*(.+)/);
    if (optLetterMatch && currentQ) {
      const optLetter = optLetterMatch[1];
      let optText = optLetterMatch[2];
      const targetIdx = letterMap[optLetter] !== undefined ? letterMap[optLetter] : currentOptions.length;

      if (optText.includes('✅') || optText.includes('✓') || optText.includes('✔') || /ال?إجابة\s*ال?صحيحة/.test(optText)) {
        currentCorrectIdx = targetIdx;
        optText = optText.replace(/[✅✓✔]/g, '').replace(/ال?إجابة\s*ال?صحيحة/g, '').trim();
      }

      currentOptions[targetIdx] = optText;
      continue;
    }

    // Case 2: In-line options tab-separated or multi-option line (like: "أ ... ب ...")
    if (currentQ && (line.includes('\t') || line.match(/[أA]\s+.+[بB]\s+/))) {
      // split by tabs or multiple spaces
      const parts = line.split(/\t|\s{3,}/).map(p => p.trim()).filter(Boolean);
      let matchedAny = false;
      for (const p of parts) {
        const subOpt = p.match(/^[\(\[]?([أ-دA-Da-d])[\)\]\.\-\s]?\s*(.+)/);
        if (subOpt) {
          const l = subOpt[1];
          let t = subOpt[2];
          const idx = letterMap[l] !== undefined ? letterMap[l] : currentOptions.length;
          if (t.includes('✅') || t.includes('✓') || t.includes('✔') || /ال?إجابة\s*ال?صحيحة/.test(t)) {
            currentCorrectIdx = idx;
            t = t.replace(/[✅✓✔]/g, '').replace(/ال?إجابة\s*ال?صحيحة/g, '').trim();
          }
          currentOptions[idx] = t;
          matchedAny = true;
        }
      }
      if (matchedAny) continue;
    }

    // Case 3: Numbered options (1, 2, 3, 4) if question is already established
    const optNumMatch = line.match(/^[\(\[]?([1-4])[\)\]\.\-\s]\s*(.+)/);
    if (optNumMatch && currentQ && currentOptions.length < 4 && !line.includes('؟')) {
      const optNum = parseInt(optNumMatch[1], 10) - 1;
      let optText = optNumMatch[2];
      if (optText.includes('✅') || optText.includes('✓') || optText.includes('✔')) {
        currentCorrectIdx = optNum;
        optText = optText.replace(/[✅✓✔]/g, '').trim();
      }
      currentOptions[optNum] = optText;
      continue;
    }

    // Continuation of question or options
    if (currentQ && currentOptions.length === 0) {
      currentQ += ' ' + line;
    } else if (currentQ && currentOptions.length > 0) {
      // If line contains checkmark, it applies to the last option
      if (line.includes('✅') || line.includes('✓') || line.includes('✔') || /ال?إجابة\s*ال?صحيحة/.test(line)) {
        currentCorrectIdx = currentOptions.length - 1;
      }
    } else if (!currentQ && (line.includes('؟') || line.includes('?'))) {
      finalizeCurrentQ();
      currentQ = line;
    }
  }

  finalizeCurrentQ();
  return questions;
}

async function testWithBank() {
  const buf = fs.readFileSync('public/questions_bank.pdf');
  const parser = new PDFParse({ data: buf });
  await parser.load();
  const textObj = await parser.getText();
  const qs = parseQuestionsFromText(textObj.text);
  console.log('Total Questions Parsed from PDF:', qs.length);
  if (qs.length > 0) {
    console.log('Sample Q1:', JSON.stringify(qs[0], null, 2));
    console.log('Sample Q2:', JSON.stringify(qs[1], null, 2));
    console.log('Sample Last:', JSON.stringify(qs[qs.length - 1], null, 2));
  }
}

testWithBank().catch(console.error);
