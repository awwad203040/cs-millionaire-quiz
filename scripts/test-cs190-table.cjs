const fs = require('fs');
const { PDFParse } = require('pdf-parse');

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

async function test() {
  const buf = fs.readFileSync('بنك_اسئلة_الحاسب_الالي_من_سيربح_المليون.pdf');
  const parser = new PDFParse({ data: buf });
  await parser.load();
  const res = await parser.getText();
  
  const letterMap = { 'أ': 0, 'ا': 0, 'ب': 1, 'ج': 2, 'د': 3 };
  const lines = res.text.split('\n');
  
  let currentQ = null;
  const questions = [];
  
  for (const rawLine of lines) {
    const cols = rawLine.split('\t').map(c => c.trim()).filter(Boolean);
    if (!cols.length) continue;
    
    // Check if line is a question line
    if (cols.some(c => c.includes('الﺆﺳ') || c.includes('سؤال')) && cols.some(c => c.includes('#'))) {
      if (currentQ && currentQ.options.filter(Boolean).length >= 2) {
        questions.push(currentQ);
      }
      const qCol = cols.find(c => !c.includes('#') && !c.includes('(ن') && c.length > 5) || cols[1] || cols[0];
      currentQ = {
        question: fixReversedArabic(qCol.normalize('NFKC')),
        options: ['', '', '', ''],
        correctIdx: -1
      };
      continue;
    }
    
    // Check if line contains options
    if (currentQ) {
      let activeIdx = -1;
      for (const col of cols) {
        const colNorm = col.normalize('NFKC').trim();
        if (letterMap[colNorm] !== undefined && colNorm.length === 1) {
          activeIdx = letterMap[colNorm];
        } else if (col.includes('✓') || col.includes('ﺔﺤﯿﺤﺼﻟا') || col.includes('الصحيحة')) {
          if (activeIdx >= 0) currentQ.correctIdx = activeIdx;
        } else if (activeIdx >= 0) {
          const fixedText = fixReversedArabic(colNorm);
          currentQ.options[activeIdx] = currentQ.options[activeIdx] ? currentQ.options[activeIdx] + ' ' + fixedText : fixedText;
        }
      }
    }
  }
  if (currentQ && currentQ.options.filter(Boolean).length >= 2) {
    questions.push(currentQ);
  }
  
  console.log('Total extracted questions from ALL 16 pages:', questions.length);
  if (questions.length > 0) {
    console.log('\nQ1:');
    console.log('Question:', questions[0].question);
    console.log('Options:', questions[0].options);
    console.log('Correct:', questions[0].correctIdx, '->', questions[0].options[questions[0].correctIdx]);
    
    console.log('\nQ2:');
    console.log('Question:', questions[1].question);
    console.log('Options:', questions[1].options);
    console.log('Correct:', questions[1].correctIdx, '->', questions[1].options[questions[1].correctIdx]);

    console.log('\nQ10:');
    console.log('Question:', questions[9].question);
    console.log('Options:', questions[9].options);
    console.log('Correct:', questions[9].correctIdx, '->', questions[9].options[questions[9].correctIdx]);

    console.log('\nLast Question (Q190):');
    const last = questions[questions.length - 1];
    console.log('Question:', last.question);
    console.log('Options:', last.options);
    console.log('Correct:', last.correctIdx, '->', last.options[last.correctIdx]);
  }
}

test().catch(console.error);
