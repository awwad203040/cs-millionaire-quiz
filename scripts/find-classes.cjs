const fs = require('fs');

const html = fs.readFileSync('C:/Users/mou1/Downloads/deepseek_html_20261101_d11ce2.html', 'utf8');

const classMatches = [...html.matchAll(/class="([^"]+)"/g)].map(m => m[1]);
console.log('Unique classes:', [...new Set(classMatches)]);
