const fs = require('fs');

// Load deepseek 40 questions
const deepseek40 = JSON.parse(fs.readFileSync('scripts/parsed_deepseek_40.json', 'utf8'));

// Format deepseek categories with unified naming:
// "أساسيات الحاسوب - القسم الأول: مقدمة عن الحاسوب وتاريخه (1 - 8)"
deepseek40.forEach((q, idx) => {
  let cat = q.category;
  // clean up emoji
  cat = cat.replace(/[🟢🟡🔵🟠🔴]/g, '').trim();
  q.category = `أساسيات الحاسوب - ${cat}`;
  q.id = `basics-${String(idx + 1).padStart(2, '0')}`;
  
  // Assign points and difficulty
  if (idx < 10) {
    q.difficulty = 'easy';
    q.points = 100;
  } else if (idx < 25) {
    q.difficulty = 'medium';
    q.points = 200;
  } else if (idx < 35) {
    q.difficulty = 'hard';
    q.points = 300;
  } else {
    q.difficulty = 'expert';
    q.points = 500;
  }
});

// Load security 50 questions
const secScript = fs.readFileSync('scripts/security-50.cjs', 'utf8');
// extract questions array using Function or regex
const match = secScript.match(/export const SECURITY_50_QUESTIONS: RawQ\[\] = (\[[\s\S]*?\]);/);
if (!match) throw new Error('Could not match SECURITY_50_QUESTIONS');

const sec50 = eval(match[1]);
console.log('Evaluated sec50:', sec50.length);

sec50.forEach((q, idx) => {
  q.id = `security-${String(idx + 1).padStart(2, '0')}`;
  if (idx < 10) {
    q.difficulty = 'easy';
    q.points = 100;
  } else if (idx < 25) {
    q.difficulty = 'medium';
    q.points = 200;
  } else if (idx < 40) {
    q.difficulty = 'hard';
    q.points = 300;
  } else {
    q.difficulty = 'expert';
    q.points = 500;
  }
});

// Extract existing 100 questions from defaultQuestions.ts
const existingContent = fs.readFileSync('src/data/defaultQuestions.ts', 'utf8');
const exMatch = existingContent.match(/export const DEFAULT_QUESTIONS: Question\[\] = (\[[\s\S]*?\]);/);
if (!exMatch) throw new Error('Could not match DEFAULT_QUESTIONS');

const existing100 = eval(exMatch[1]);
console.log('Existing 100 count:', existing100.length);

// Merge all
const allQuestions = [...existing100, ...deepseek40, ...sec50];
console.log('Total merged questions:', allQuestions.length);

// Collect all unique categories in natural order
const allCategories = [...new Set(allQuestions.map(q => q.category))];
console.log('Total categories:', allCategories.length);
console.log('Categories list:\n', allCategories);

// Build new defaultQuestions.ts
const newFileContent = `import { Question } from '../types';

export const CATEGORIES = ${JSON.stringify(allCategories, null, 2)} as const;

export const DEFAULT_QUESTIONS: Question[] = ${JSON.stringify(allQuestions, null, 2)};
`;

fs.writeFileSync('src/data/defaultQuestions.ts', newFileContent, 'utf8');
console.log('Wrote updated src/data/defaultQuestions.ts successfully!');
