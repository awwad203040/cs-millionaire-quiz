const { PDFParse } = require('pdf-parse');

/**
 * Extracts text from PDF with intelligent vector highlight detection.
 * If a PDF uses vector highlight/shading rectangles behind correct answers (like Word exports),
 * it detects them and appends ' ✅' to the correct option.
 * If a PDF has no vector highlights (like table-based PDFs or pre-formatted quizzes),
 * it returns the clean original text directly.
 */
async function extractPdfTextWithHighlights(buffer) {
  try {
    const parser = new PDFParse({ data: Buffer.from(buffer) });
    await parser.load();
    const doc = parser.doc;
    const numPages = doc?.numPages || 1;
    const textObj = await parser.getText();

    // Check if there are any vector highlight rectangles in this document
    let hasAnyHighlights = false;
    const pageHighlightMap = new Map();

    for (let p = 1; p <= numPages; p++) {
      try {
        const page = await doc.getPage(p);
        const ops = await page.getOperatorList();
        const highlightRects = [];

        if (ops && ops.fnArray) {
          for (let i = 0; i < ops.fnArray.length; i++) {
            if (ops.fnArray[i] === 91) {
              const args = ops.argsArray[i];
              if (args && args[2]) {
                const b = args[2];
                const x1 = Number(b[0] ?? b['0']);
                const y1 = Number(b[1] ?? b['1']);
                const x2 = Number(b[2] ?? b['2']);
                const y2 = Number(b[3] ?? b['3']);
                if (!isNaN(y1) && !isNaN(y2)) {
                  const minY = Math.min(y1, y2);
                  const maxY = Math.max(y1, y2);
                  const height = maxY - minY;
                  const width = !isNaN(x1) && !isNaN(x2) ? Math.abs(x2 - x1) : 100;
                  if (height >= 6 && height <= 55 && width >= 30) {
                    highlightRects.push({ minY, maxY });
                  }
                }
              }
            }
          }
        }

        if (highlightRects.length > 0) {
          hasAnyHighlights = true;
          pageHighlightMap.set(p, highlightRects);
        }
      } catch (e) {
        // Continue if page ops inspection fails
      }
    }

    // If no vector highlights exist in the entire PDF (e.g. 190 questions bank), return clean native text!
    if (!hasAnyHighlights) {
      return {
        text: textObj.text || '',
        pagesCount: numPages,
      };
    }

    // If vector highlights exist (e.g. Physics PDF), construct highlighted text
    let fullText = '';
    for (let p = 1; p <= numPages; p++) {
      const page = await doc.getPage(p);
      const tc = await page.getTextContent();
      const highlightRects = pageHighlightMap.get(p) || [];

      // Group text items by line Y coordinate
      const items = (tc?.items || []).filter(it => it.str && it.str.trim());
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

      // Sort lines from top to bottom
      lines.sort((a, b) => b.y - a.y);

      for (const line of lines) {
        // Sort items within line from right to left (descending X for Arabic RTL)
        line.items.sort((a, b) => b.transform[4] - a.transform[4]);

        // In Arabic lines, any contiguous run of Latin/numeric items must maintain LTR reading order (ascending X)
        let li = 0;
        while (li < line.items.length) {
          const isLtr = (it) => it && /^[A-Za-z0-9\.\-_]+$/.test(it.str.trim());
          if (isLtr(line.items[li])) {
            let lj = li;
            while (lj < line.items.length && isLtr(line.items[lj])) {
              lj++;
            }
            if (lj - li > 1) {
              const ltrSlice = line.items.slice(li, lj);
              ltrSlice.sort((a, b) => a.transform[4] - b.transform[4]);
              for (let lk = 0; lk < ltrSlice.length; lk++) {
                line.items[li + lk] = ltrSlice[lk];
              }
            }
            li = lj;
          } else {
            li++;
          }
        }

        let lineStr = '';
        for (let i = 0; i < line.items.length; i++) {
          const it = line.items[i];
          if (i > 0) {
            const prev = line.items[i - 1];
            const prevX = prev.transform[4];
            const currX = it.transform[4];
            const dist = Math.abs(prevX - currX) - (prev.width || 0);
            if (dist > 3 || it.str.startsWith(' ') || prev.str.endsWith(' ')) {
              if (!lineStr.endsWith(' ') && !it.str.startsWith(' ')) lineStr += ' ';
            }
          }
          lineStr += it.str;
        }

        // Check if line is highlighted
        const isHighlighted = highlightRects.some(r => {
          return line.y >= r.minY - 5 && line.y <= r.maxY + 5;
        });

        const isOptLine =
          /^[\(\[]?\s*[أ-دA-Da-d1-4]\s*[\.\t\-\)\:]/.test(lineStr.trim()) ||
          /[\(\[]?\s*[أ-دA-Da-d1-4]\s*[\)\]\.\-\:\/]?\s*$/.test(lineStr.trim());

        if (isHighlighted && isOptLine) {
          lineStr += ' ✅';
        }

        fullText += lineStr + '\n';
      }

      fullText += `\n-- ${p} of ${numPages} --\n\n`;
    }

    return {
      text: fullText || textObj.text || '',
      pagesCount: numPages,
    };
  } catch (err) {
    console.warn('extractPdfTextWithHighlights error, using fallback:', err);
    const { PDFParse } = require('pdf-parse');
    const parser = new PDFParse({ data: Buffer.from(buffer) });
    await parser.load();
    const textObj = await parser.getText();
    return {
      text: textObj.text || '',
      pagesCount: parser.doc?.numPages || 1,
    };
  }
}

module.exports = {
  extractPdfTextWithHighlights,
};
