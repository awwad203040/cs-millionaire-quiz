const fs = require('fs');

// 1. Read existing 100 questions from defaultQuestions.ts
const existingContent = fs.readFileSync('src/data/defaultQuestions.ts', 'utf8');

// 2. Read parsed deepseek 40 questions
const deepseek40 = JSON.parse(fs.readFileSync('scripts/parsed_deepseek_40.json', 'utf8'));

// 3. Read security 50 questions
const securityFile = fs.readFileSync('scripts/security-50.cjs', 'utf8');

console.log('Existing file size:', existingContent.length);
console.log('Deepseek questions:', deepseek40.length);
