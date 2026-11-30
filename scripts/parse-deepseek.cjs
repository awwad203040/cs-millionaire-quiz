const fs = require('fs');

const raw = fs.readFileSync('C:/Users/mou1/Downloads/deepseek_html_20261101_d11ce2.html', 'utf8');

// Parse sections
const secMatches = [...raw.matchAll(/<div class="section-title[^"]*">([\s\S]*?)<\/div>/g)];
const sections = secMatches.map(m => m[1].replace(/<[^>]+>/g, '').trim());

console.log('Sections found in deepseek html:', sections);

// We need to parse questions and map them to their corresponding section
// Let's find index of each section in raw HTML
const secPositions = secMatches.map(m => ({
  title: m[1].replace(/<[^>]+>/g, '').trim(),
  index: m.index
}));

// Find questions
const qRegex = /<div class="question">([\s\S]*?)<\/ul>\s*<\/div>/g;
const questions = [];

let match;
while ((match = qRegex.exec(raw)) !== null) {
  const block = match[1];
  const qIndex = match.index;
  
  // Find which section this question belongs to
  let currentSec = sections[0];
  for (const s of secPositions) {
    if (qIndex > s.index) {
      currentSec = s.title;
    }
  }

  // Extract question text
  const qTextMatch = block.match(/<div class="question-text">([\s\S]*?)<\/div>/);
  let qText = qTextMatch ? qTextMatch[1].replace(/<[^>]+>/g, '').trim() : '';
  // remove leading number like "1. " or "2. "
  qText = qText.replace(/^\d+[\.\-\s]+/, '').trim();

  // Extract options
  const optRegex = /<li([^>]*)>([\s\S]*?)<\/li>/g;
  const options = [];
  let correctIndex = 0;
  let oMatch;
  let oIdx = 0;
  while ((oMatch = optRegex.exec(block)) !== null) {
    const isCorrect = oMatch[1].includes('correct-answer');
    let optText = oMatch[2].replace(/<[^>]+>/g, '').trim();
    // remove leading letter like "أ) " or "ب) "
    optText = optText.replace(/^[أ-يa-zA-Z][\)\.\-\s]+/, '').trim();
    options.push(optText);
    if (isCorrect) {
      correctIndex = oIdx;
    }
    oIdx++;
  }

  questions.push({
    category: currentSec,
    question: qText,
    options,
    correctAnswerIndex: correctIndex,
    explanation: `الإجابة الصحيحة هي: ${options[correctIndex] || ''}.`
  });
}

console.log('Parsed deepseek questions:', questions.length);
fs.writeFileSync('scripts/parsed_deepseek_40.json', JSON.stringify(questions, null, 2), 'utf8');
console.log('Sample question 1:', JSON.stringify(questions[0], null, 2));
console.log('Sample question 40:', JSON.stringify(questions[39], null, 2));
