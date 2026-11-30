const fs = require('fs');
const path = require('path');
const { PDFParse } = require('pdf-parse');

async function extractPdfTextWithHighlights(buffer) {
  const parser = new PDFParse({ data: Buffer.from(buffer) });
  await parser.load();
  const textObj = await parser.getText();
  const doc = parser.doc;
  const numPages = doc?.numPages || textObj.pages?.length || 1;

  let combinedText = '';

  for (let p = 1; p <= numPages; p++) {
    let pageText = textObj.pages?.[p - 1]?.text || '';
    
    // Check if there are highlight rectangles on this page
    try {
      const page = await doc.getPage(p);
      const ops = await page.getOperatorList();
      const tc = await page.getTextContent();

      const highlightRects = [];
      if (ops && ops.fnArray) {
        for (let i = 0; i < ops.fnArray.length; i++) {
          if (ops.fnArray[i] === 91) {
            const args = ops.argsArray[i];
            if (args && (args[0] === 23 || args[0] === 24) && args[2]) {
              const b = args[2];
              const y1 = Number(b[1] ?? b['1']);
              const y2 = Number(b[3] ?? b['3']);
              if (!isNaN(y1) && !isNaN(y2)) {
                const minY = Math.min(y1, y2);
                const maxY = Math.max(y1, y2);
                const height = maxY - minY;
                if (height >= 6 && height <= 40) {
                  highlightRects.push({ minY, maxY });
                }
              }
            }
          }
        }
      }

      if (highlightRects.length > 0) {
        // Find text items overlapping each highlight rectangle
        for (const r of highlightRects) {
          const matchingItems = (tc?.items || []).filter(it => {
            const y = it.transform?.[5];
            return it.str && it.str.trim() && y >= r.minY - 5 && y <= r.maxY + 5;
          });
          const optStr = matchingItems.map(it => it.str).join(' ').trim();
          
          if (optStr) {
            // Find in pageText lines and append ' ✅'
            const lines = pageText.split('\n');
            let matched = false;
            for (let li = 0; li < lines.length; li++) {
              const l = lines[li];
              // Match by option letter or text content
              const firstPart = optStr.slice(0, Math.min(15, optStr.length)).trim();
              if (firstPart && l.includes(firstPart)) {
                if (!lines[li].includes('✅')) {
                  lines[li] += ' ✅';
                  matched = true;
                  break;
                }
              }
            }
            if (matched) {
              pageText = lines.join('\n');
            }
          }
        }
      }
    } catch (e) {
      console.warn(`Page ${p} highlight inspection skipped:`, e.message);
    }

    combinedText += pageText + `\n\n-- ${p} of ${numPages} --\n\n`;
  }

  return { text: combinedText, pagesCount: numPages };
}

async function run() {
  console.log('--- Testing 1: Physics PDF ---');
  const physBuf = fs.readFileSync('C:\\Users\\mou1\\Desktop\\أسئلة الاختيار من متعدد في الفيزياء.pdf');
  const physRes = await extractPdfTextWithHighlights(physBuf);
  const physCheck = physRes.text.split('\n').filter(l => l.includes('✅'));
  console.log('Physics total checkmarked lines:', physCheck.length);
  console.log('First 3:', physCheck.slice(0, 3));

  console.log('\n--- Testing 2: CS 190 Questions Bank PDF ---');
  const csBuf = fs.readFileSync('بنك_اسئلة_الحاسب_الالي_من_سيربح_المليون.pdf');
  const csRes = await extractPdfTextWithHighlights(csBuf);
  console.log('CS text length:', csRes.text.length, 'pages:', csRes.pagesCount);
  console.log('CS snippet (first 5 lines):');
  console.log(csRes.text.split('\n').slice(0, 5).join('\n'));
}

run().catch(console.error);
