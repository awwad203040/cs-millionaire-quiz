const fs = require('fs');

const htmlPath = 'C:/Users/mou1/Downloads/deepseek_html_20261101_d11ce2.html';
const html = fs.readFileSync(htmlPath, 'utf8');

console.log('HTML Length:', html.length);
const secMatches = [...html.matchAll(/class="section-title"[^>]*>([\s\S]*?)<\/div>/g)];
console.log('Sections:');
secMatches.forEach(m => console.log(m[1].trim()));

const qMatches = [...html.matchAll(/class="question"[^>]*>([\s\S]*?)<\/div>/g)];
console.log('Questions count:', qMatches.length);
if (qMatches.length > 0) {
  console.log('Sample question 1:', qMatches[0][1].trim());
}
