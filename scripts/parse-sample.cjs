const fs = require('fs');

const html = fs.readFileSync('C:/Users/mou1/Downloads/deepseek_html_20261101_d11ce2.html', 'utf8');

const qBlocks = [...html.matchAll(/<div class="question">([\s\S]*?)<\/div>\s*<\/div>/g)];
console.log('Question blocks found:', qBlocks.length);
if (qBlocks.length > 0) {
  console.log('Block 0:\n', qBlocks[0][0]);
}
