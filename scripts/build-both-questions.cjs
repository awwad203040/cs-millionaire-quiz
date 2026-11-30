const fs = require('fs');
const path = require('path');

const parsedQuestions = require('./parsed-100-questions.json');

const CATEGORIES = [
  'الوحدة الأولى: أساسيات علم أجهزة الحاسب',
  'الوحدة الثانية: العمل عبر الإنترنت',
  'الوحدة الثالثة: التقنية والحياة',
  'الوحدة الرابعة: البرمجة باستخدام لغة ترميز النص التشعبي (HTML)',
];

const unitShort = {
  'الوحدة الأولى: أساسيات علم أجهزة الحاسب': 'u1',
  'الوحدة الثانية: العمل عبر الإنترنت': 'u2',
  'الوحدة الثالثة: التقنية والحياة': 'u3',
  'الوحدة الرابعة: البرمجة باستخدام لغة ترميز النص التشعبي (HTML)': 'u4',
};

// Group by unit
const grouped = {};
CATEGORIES.forEach(c => grouped[c] = []);
parsedQuestions.forEach(q => {
  if (grouped[q.unit]) {
    grouped[q.unit].push(q);
  }
});

const allQuestions = [];

CATEGORIES.forEach(category => {
  const list = grouped[category];
  const prefix = unitShort[category];
  
  list.forEach((q, idx) => {
    let difficulty = 'easy';
    let points = 100;
    if (idx >= 7 && idx < 14) {
      difficulty = 'medium';
      points = 200;
    } else if (idx >= 14 && idx < 20) {
      difficulty = 'hard';
      points = 300;
    } else if (idx >= 20) {
      difficulty = 'expert';
      points = 500;
    }

    const correctOption = q.options[q.correctAnswerIndex];
    const explanation = `الإجابة الصحيحة هي: ${correctOption}.`;
    const numStr = String(idx + 1).padStart(2, '0');

    allQuestions.push({
      id: `${prefix}-${numStr}`,
      category: category,
      difficulty: difficulty,
      points: points,
      question: q.question,
      options: q.options,
      correctAnswerIndex: q.correctAnswerIndex,
      explanation: explanation,
    });
  });
});

console.log(`Generated ${allQuestions.length} questions across ${CATEGORIES.length} units.`);

// 1. Output src/data/defaultQuestions.ts
const tsContent = `import { Question } from '../types';

export const CATEGORIES = [
${CATEGORIES.map(c => `  '${c}',`).join('\n')}
] as const;

export const DEFAULT_QUESTIONS: Question[] = ${JSON.stringify(allQuestions, null, 2)};
`;

const tsPath = path.join(__dirname, '..', 'src', 'data', 'defaultQuestions.ts');
fs.writeFileSync(tsPath, tsContent, 'utf8');
console.log(`Saved TS file to ${tsPath}`);

// 2. Output scripts/defaultQuestions.cjs
const cjsContent = `const CATEGORIES = [
${CATEGORIES.map(c => `  '${c}',`).join('\n')}
];

const DEFAULT_QUESTIONS = ${JSON.stringify(allQuestions, null, 2)};

module.exports = {
  CATEGORIES,
  DEFAULT_QUESTIONS,
};
`;

const cjsPath = path.join(__dirname, 'defaultQuestions.cjs');
fs.writeFileSync(cjsPath, cjsContent, 'utf8');
console.log(`Saved CJS file to ${cjsPath}`);
