const { PDFParse } = require('pdf-parse');
const fs = require('fs');

async function extractPdfTextWithHighlights(buffer) {
  const parser = new PDFParse({ data: buffer });
  await parser.load();
  const doc = parser.doc;
  const numPages = doc.numPages;

  let fullText = '';

  for (let p = 1; p <= numPages; p++) {
    const page = await doc.getPage(p);
    const tc = await page.getTextContent();
    const ops = await page.getOperatorList();

    // 1. Find highlight rectangles
    const highlightRects = [];
    for (let i = 0; i < ops.fnArray.length; i++) {
      if (ops.fnArray[i] === 91) {
        const args = ops.argsArray[i];
        if (args && args[0] === 23 && args[2]) {
          const b = args[2];
          const y1 = Number(b[1] ?? b['1']);
          const y2 = Number(b[3] ?? b['3']);
          const minY = Math.min(y1, y2);
          const maxY = Math.max(y1, y2);
          const height = maxY - minY;
          if (height >= 6 && height <= 35) {
            highlightRects.push({ minY, maxY });
          }
        }
      }
    }

    // 2. Group text items by line Y coordinate
    const items = tc.items.filter(it => it.str && it.str.trim());
    const lines = [];
    for (const item of items) {
      const y = item.transform[5];
      let line = lines.find(l => Math.abs(l.y - y) <= 4);
      if (!line) {
        line = { y, items: [] };
        lines.push(line);
      }
      line.items.push(item);
    }

    // Sort lines top to bottom
    lines.sort((a, b) => b.y - a.y);

    for (const line of lines) {
      // Sort items within line from right to left (descending X for Arabic)
      line.items.sort((a, b) => b.transform[4] - a.transform[4]);
      let lineStr = line.items.map(it => it.str).join(' ');

      // Check if this line is highlighted
      const isHighlighted = highlightRects.some(r => {
        return line.y >= r.minY - 5 && line.y <= r.maxY + 5;
      });

      if (isHighlighted && /^[\(\[]?\s*[أ-دA-Da-d1-4]\s*[\.	\-\)\:]/.test(lineStr.trim())) {
        lineStr += ' ✅';
      }

      fullText += lineStr + '\n';
    }

    fullText += `\n-- ${p} of ${numPages} --\n\n`;
  }

  return { text: fullText, numPages };
}

async function run() {
  const buf = fs.readFileSync('C:\\Users\\mou1\\Desktop\\أسئلة الاختيار من متعدد في الفيزياء.pdf');
  const res = await extractPdfTextWithHighlights(buf);
  
  // Show lines with checkmarks
  const checkmarked = res.text.split('\n').filter(l => l.includes('✅'));
  console.log('Total checkmarked lines found:', checkmarked.length);
  console.log('ALL checkmarked lines:');
  checkmarked.forEach((l, idx) => console.log(`${idx + 1}: ${l}`));
}

run().catch(console.error);
