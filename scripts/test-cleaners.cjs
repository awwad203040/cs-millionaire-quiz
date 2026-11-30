const fs = require('fs');
const { extractPdfTextWithHighlights } = require('../electron/pdfHighlightExtractor.cjs');

// Test cleaning up question text, options, and footers
function cleanQuestionText(raw) {
  if (!raw) return '';
  return raw
    // Strip leading question markers: 'سؤال 1# من 190', 'ؤلا 123# من 190', 'سؤال #123', '123 . '
    .replace(/^(?:سؤال|الؤال|ؤلا|س)?\s*#?\d+[#\s]*(?:من\s*\d+)?[:\.\-]?\s*/i, '')
    // Strip trailing difficulty & points & emojis: '🗑 متوسط 200) ن(', '(ن 200) متوسط', etc.
    .replace(/[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, '')
    .replace(/(?:متوسط|سهل|صعب|خبير)?\s*\(?\d+\s*ن\)?\s*(?:متوسط|سهل|صعب|خبير)?\s*$/i, '')
    .replace(/\(?\d+\s*ن\)?\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanOptionText(raw) {
  if (!raw) return '';
  let t = raw
    // Strip checkmarks
    .replace(/[✅✓✔]/g, '')
    .replace(/ال?إجابة\s*ال?صحيحة/g, '')
    .replace(/ﺔﺤﯿﺤﺼﻟا\s*ﺔﺑﺎﺟﻹا/g, '')
    // Strip page footers and headers if attached
    .replace(/تحد[ييا]\s*العباقرة.+$/i, '')
    .replace(/بنك\s*الأسئلة\s*الشامل.+$/i, '')
    .replace(/—\s*صفحة\s*\d+.+$/i, '')
    .replace(/\s*صفحة\s*\d+\s*$/i, '')
    .replace(/—\s*\d+\s*صفحة.+$/i, '')
    .replace(/مع\s*تحياتي\s*:?\s*مصطفى\s*عوا?د.+$/i, '')
    // Fix flipped English parentheses like 'Bin) .(Recycle' -> '(Recycle Bin)'
    .replace(/([A-Za-z0-9\s\.\-_]+)\)\s*\.\(([A-Za-z0-9\s\.\-_]+)/g, '($2 $1)')
    .replace(/([A-Za-z0-9\s\.\-_]+)\)\s*\(([A-Za-z0-9\s\.\-_]+)/g, '($2 $1)')
    .replace(/\s+/g, ' ')
    .trim();
  return t;
}

console.log('Testing Q123 question cleaner:');
const sampleQ = 'ؤلا 123# من 190 أين تذھب الملفات التي نقوم بحذفھا من على سطح المكتب؟ 🗑 متوسط 200) ن(';
console.log('Before:', sampleQ);
console.log('After :', cleanQuestionText(sampleQ));

console.log('\nTesting Q123 option 4 cleaner:');
const sampleOpt4 = 'إلى مجلد \"جهاا زلكمبيوتر\". تحدا يلعباقرة في الحاسب )مع تحياتي :مصطفى عودا( — بنك ألاسئلة الشامل 190) سؤلا\u0000 ً( — صفحة 11';
console.log('Before:', sampleOpt4);
console.log('After :', cleanOptionText(sampleOpt4));

console.log('\nTesting Q123 option 3 (English parentheses):');
const sampleOpt3 = 'إلى سلة المحذوفات Bin) .(Recycle';
console.log('Before:', sampleOpt3);
console.log('After :', cleanOptionText(sampleOpt3));
