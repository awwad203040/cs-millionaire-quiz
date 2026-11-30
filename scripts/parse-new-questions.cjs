const fs = require('fs');
const path = require('path');

const htmlPath = 'C:/Users/mou1/Downloads/deepseek_html_20261028_0b6d0b.html';
const html = fs.readFileSync(htmlPath, 'utf8');

// Parse question blocks
const qBlockRegex = /<div class="question-block">([\s\S]*?)<\/div>\s*<\/div>/g;
let match;
const questions = [];

// Clean text helper
function cleanText(t) {
  return t
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

// Find all units and their positions
const unitHeaders = [];
const unitHeaderRegex = /<h2 class="unit-title">(.*?)<\/h2>/g;
let uMatch;
while ((uMatch = unitHeaderRegex.exec(html)) !== null) {
  unitHeaders.push({
    index: uMatch.index,
    title: cleanText(uMatch[1]),
  });
}

function getUnitForIndex(index) {
  for (let i = unitHeaders.length - 1; i >= 0; i--) {
    if (index >= unitHeaders[i].index) {
      return unitHeaders[i].title;
    }
  }
  return unitHeaders[0].title;
}

while ((match = qBlockRegex.exec(html)) !== null) {
  const blockIndex = match.index;
  const blockContent = match[1];
  const unitTitle = getUnitForIndex(blockIndex);

  // Extract question text
  const qTextMatch = /<div class="question-text">([\s\S]*?)<\/div>/.exec(blockContent);
  if (!qTextMatch) continue;

  let rawQText = cleanText(qTextMatch[1]);
  // Remove leading question numbers like "1. ", "23. ", etc.
  const cleanQText = rawQText.replace(/^\d+[\.\-\)]\s*/, '').trim();

  // Extract options
  const optionsDivMatch = /<div class="options">([\s\S]*)/.exec(blockContent);
  if (!optionsDivMatch) continue;

  const rawOptions = optionsDivMatch[1];
  const spanRegex = /<span([^>]*)>([\s\S]*?)<\/span>/g;
  let spanMatch;
  const options = [];
  let correctIndex = -1;

  while ((spanMatch = spanRegex.exec(rawOptions)) !== null) {
    const isCorrect = spanMatch[1].includes('correct-answer');
    let optText = cleanText(spanMatch[2]);
    // Remove option prefixes like "أ) ", "أ( ", "ب) ", etc.
    optText = optText.replace(/^[أ-د][\)\(]\s*/, '').trim();

    if (isCorrect) {
      correctIndex = options.length;
    }
    options.push(optText);
  }

  if (options.length === 4 && correctIndex >= 0) {
    questions.push({
      num: questions.length + 1,
      unit: unitTitle,
      question: cleanQText,
      options: options,
      correctAnswerIndex: correctIndex,
    });
  } else {
    console.warn(`Question ${questions.length + 1} has ${options.length} options, correct: ${correctIndex}`);
  }
}

console.log(`Parsed ${questions.length} questions.`);

// Verify categories count
const catCounts = {};
questions.forEach(q => {
  catCounts[q.unit] = (catCounts[q.unit] || 0) + 1;
});
console.log('Category distribution:', catCounts);

// Write JSON for review
fs.writeFileSync(path.join(__dirname, 'parsed-100-questions.json'), JSON.stringify(questions, null, 2), 'utf8');
