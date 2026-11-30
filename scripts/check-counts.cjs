const fs = require('fs');

const html = fs.readFileSync('questions_export.html', 'utf8');
const cards = html.match(/class="question-card"/g) || [];
console.log('Cards in questions_export.html:', cards.length);

const qNums = html.match(/سؤال #\d+/g) || [];
console.log('Question numbers count:', qNums.length);
if (qNums.length > 0) {
  console.log('First:', qNums[0]);
  console.log('Last:', qNums[qNums.length - 1]);
}

const { DEFAULT_QUESTIONS } = require('./defaultQuestions.cjs');
console.log('Questions in defaultQuestions.cjs:', DEFAULT_QUESTIONS.length);

const rawHtml = fs.readFileSync('C:/Users/mou1/Downloads/deepseek_html_20261028_0b6d0b.html', 'utf8');
const originalBlocks = rawHtml.match(/class="question-block"/g) || [];
console.log('Original blocks in source file:', originalBlocks.length);
