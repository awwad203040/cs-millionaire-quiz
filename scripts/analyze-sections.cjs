const fs = require('fs');

const htmlPath = 'C:/Users/mou1/Downloads/deepseek_html_20261101_d11ce2.html';
const html = fs.readFileSync(htmlPath, 'utf8');

const regex = /<div class="section-header">([\s\S]*?)<\/div>/g;
const matches = [...html.matchAll(regex)];
console.log('Section headers found:', matches.length);
matches.forEach((m, i) => console.log(i, m[1].replace(/<[^>]+>/g, '').trim()));
