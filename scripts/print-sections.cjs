const fs = require('fs');

const html = fs.readFileSync('C:/Users/mou1/Downloads/deepseek_html_20261101_d11ce2.html', 'utf8');

const regex = /<div class="section-title[^"]*">([\s\S]*?)<\/div>/g;
const matches = [...html.matchAll(regex)];
console.log('Sections:');
matches.forEach((m, i) => console.log(i + 1, m[1].replace(/<[^>]+>/g, '').trim()));
