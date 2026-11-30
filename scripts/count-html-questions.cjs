const fs = require('fs');

const html = fs.readFileSync('questions_export.html', 'utf8');
const qMatches = [...html.matchAll(/class="q-number">سؤال #(\d+)/g)];
console.log('Total question cards in questions_export.html:', qMatches.length);
if (qMatches.length > 0) {
  console.log('First question:', qMatches[0][1]);
  console.log('Last question in html:', qMatches[qMatches.length - 1][1]);
}
