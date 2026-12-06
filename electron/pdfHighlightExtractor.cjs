const { PDFParse } = require('pdf-parse');

function mulMatrix(m1, m2) {
  return [
    m1[0] * m2[0] + m1[2] * m2[1],
    m1[1] * m2[0] + m1[3] * m2[1],
    m1[0] * m2[2] + m1[2] * m2[3],
    m1[1] * m2[2] + m1[3] * m2[3],
    m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
    m1[1] * m2[4] + m1[3] * m2[5] + m1[5],
  ];
}

function applyMatrix(m, x, y) {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
}

function parseHexColor(colorVal) {
  if (!colorVal || typeof colorVal !== 'string') return null;
  const hex = colorVal.trim().toLowerCase();
  const m = hex.match(/^#([0-9a-f]{6})$/);
  if (!m) return null;
  return {
    r: parseInt(m[1].slice(0, 2), 16),
    g: parseInt(m[1].slice(2, 4), 16),
    b: parseInt(m[1].slice(4, 6), 16),
  };
}

function isHighlightFillColor(colorVal) {
  const rgb = parseHexColor(colorVal);
  if (!rgb) return false;
  const { r, g, b } = rgb;
  // Green highlight backgrounds (#d4edda, #dcfce7, #e8f5e9, #c8e6c9, #d1fae5, #28a745, #16a34a, etc.)
  const isGreen = g >= r + 10 && g >= b + 6 && g >= 60;
  // Bright yellow highlighter (#ffff00, #fef08a, #fef9c3) - exclude warm amber #fef3c7 badges
  const isBrightYellow = r >= 235 && g >= 235 && b <= 165 && (g - b) >= 75 && (r - g) <= 20;
  return isGreen || isBrightYellow;
}

function isGreenTextColor(colorVal) {
  const rgb = parseHexColor(colorVal);
  if (!rgb) return false;
  const { r, g, b } = rgb;
  return g >= r + 15 && g >= b + 10 && g >= 70;
}

/**
 * Extracts text from PDF with CTM-aware vector highlight & color detection
 * and RTL-preserving line/column reconstruction.
 */
async function extractPdfTextWithHighlights(buffer) {
  try {
    const parser = new PDFParse({ data: Buffer.from(buffer) });
    await parser.load();
    const doc = parser.doc;
    const numPages = doc?.numPages || 1;
    const textObj = await parser.getText();
    const nativeText = textObj?.text || '';

    let hasAnyHighlights = false;
    const pageHighlightMap = new Map();

    // Scan each page's operators using exact CTM & fill color tracking
    for (let p = 1; p <= numPages; p++) {
      try {
        const page = await doc.getPage(p);
        const ops = await page.getOperatorList();
        const highlightRects = [];

        let stack = [];
        let ctm = [1, 0, 0, 1, 0, 0];
        let fillColor = '#000000';

        if (ops && ops.fnArray) {
          for (let i = 0; i < ops.fnArray.length; i++) {
            const fn = ops.fnArray[i];
            const args = ops.argsArray[i];

            if (fn === 10) {
              // save
              stack.push({ ctm: [...ctm], fillColor });
            } else if (fn === 11) {
              // restore
              const prev = stack.pop();
              if (prev) {
                ctm = prev.ctm;
                fillColor = prev.fillColor;
              }
            } else if (fn === 12 && Array.isArray(args) && args.length >= 6) {
              // transform
              ctm = mulMatrix(ctm, args);
            } else if (fn === 59 && args && args[0]) {
              // setFillRGBColor
              fillColor = String(args[0]);
            } else if (fn === 57 || fn === 61 || fn === 93) {
              // setFillGray / setFillCMYKColor / setFillTransparent
              fillColor = '';
            } else if (fn === 91 && args && [22, 23, 24, 25, 26, 27].includes(args[0]) && args[2]) {
              // constructPath with a fill paintOp
              if (isHighlightFillColor(fillColor)) {
                const b = args[2];
                const x1 = Number(b[0] ?? b['0']);
                const y1 = Number(b[1] ?? b['1']);
                const x2 = Number(b[2] ?? b['2']);
                const y2 = Number(b[3] ?? b['3']);
                if (!isNaN(x1) && !isNaN(y1) && !isNaN(x2) && !isNaN(y2)) {
                  const corners = [
                    applyMatrix(ctm, x1, y1),
                    applyMatrix(ctm, x2, y1),
                    applyMatrix(ctm, x1, y2),
                    applyMatrix(ctm, x2, y2),
                  ];
                  const xs = corners.map(c => c[0]);
                  const ys = corners.map(c => c[1]);
                  const minX = Math.min(...xs);
                  const maxX = Math.max(...xs);
                  const minY = Math.min(...ys);
                  const maxY = Math.max(...ys);
                  const width = maxX - minX;
                  const height = maxY - minY;
                  if (height >= 8 && height <= 120 && width >= 25 && width <= 565) {
                    highlightRects.push({ minX, maxX, minY, maxY, fillColor });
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

    const hasPresentationForms = /[\uFB50-\uFDFF\uFE70-\uFEFF]/.test(nativeText);

    // If no highlights AND no Arabic presentation forms, return clean native text directly
    if (!hasAnyHighlights && !hasPresentationForms) {
      return {
        text: nativeText,
        pagesCount: numPages,
      };
    }

    // Reconstruct lines with RTL-aware ordering, accurate physical gaps, and X/Y highlight matching
    let fullText = '';
    for (let p = 1; p <= numPages; p++) {
      const page = await doc.getPage(p);
      const tc = await page.getTextContent();
      const highlightRects = pageHighlightMap.get(p) || [];

      const items = (tc?.items || []).filter(it => it.str && it.str.length > 0 && it.str.trim() !== '');
      const lines = [];
      for (const item of items) {
        const y = item.transform[5];
        let line = lines.find(l => Math.abs(l.y - y) <= 3.5);
        if (!line) {
          line = { y, items: [] };
          lines.push(line);
        }
        line.items.push(item);
      }

      // Sort lines from top to bottom
      lines.sort((a, b) => b.y - a.y);

      for (const line of lines) {
        // Check whether this line is primarily RTL Arabic
        const lineHasArabic = line.items.some(it => /[\u0600-\u06FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(it.str));

        if (lineHasArabic) {
          // Sort items from right to left (descending X)
          line.items.sort((a, b) => b.transform[4] - a.transform[4]);

          // Contiguous runs of purely Latin/numeric items keep LTR ascending-X order
          let li = 0;
          while (li < line.items.length) {
            const isPureLtr = (it) => {
              const s = it?.str?.trim() || '';
              return s.length > 0 && !/[\u0600-\u06FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(s) && /[A-Za-z0-9]/.test(s);
            };
            if (isPureLtr(line.items[li])) {
              let lj = li;
              while (lj < line.items.length && isPureLtr(line.items[lj])) {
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
        } else {
          // Pure LTR line: sort left to right
          line.items.sort((a, b) => a.transform[4] - b.transform[4]);
        }

        // Group items into horizontal segments separated by large column/tab gaps (> 22pt)
        const segments = [];
        let curSeg = null;

        for (let i = 0; i < line.items.length; i++) {
          const it = line.items[i];
          const itMinX = it.transform[4];
          const itMaxX = itMinX + Math.max(it.width || 0, 2);

          if (!curSeg) {
            curSeg = { text: it.str, minX: itMinX, maxX: itMaxX };
            continue;
          }

          const prev = line.items[i - 1];
          const prevMinX = prev.transform[4];
          const prevMaxX = prevMinX + Math.max(prev.width || 0, 2);
          // Physical horizontal gap regardless of whether segment runs RTL or LTR
          const horizGap = Math.max(itMinX - prevMaxX, prevMinX - itMaxX);

          if (horizGap > 24) {
            segments.push(curSeg);
            curSeg = { text: it.str, minX: itMinX, maxX: itMaxX };
          } else {
            if (horizGap > 1.8 && !curSeg.text.endsWith(' ') && !it.str.startsWith(' ')) {
              curSeg.text += ' ';
            }
            curSeg.text += it.str;
            curSeg.minX = Math.min(curSeg.minX, itMinX);
            curSeg.maxX = Math.max(curSeg.maxX, itMaxX);
          }
        }
        if (curSeg) segments.push(curSeg);

        // Attach ✅ only to the exact segment (option) whose X/Y bounds fall inside a green/yellow highlight box
        const renderedSegs = segments.map((seg) => {
          let segStr = seg.text;
          const normSeg = segStr.normalize('NFKC').trim();
          const isInsideHighlight = highlightRects.some((r) => {
            const yMatch = line.y >= r.minY - 5 && line.y <= r.maxY + 5;
            const xOverlap = seg.maxX >= r.minX - 10 && seg.minX <= r.maxX + 10;
            return yMatch && xOverlap;
          });

          const isOptSegment =
            /^[\(\[]?\s*[أإاابجدهA-Da-d1-4]\s*(?:[\(\)\[\]\.\-\:\/،]|\s|$)/.test(normSeg) ||
            /[\(\[]?\s*[أإاابجدهA-Da-d1-4]\s*[\)\]\.\-\:\/]?\s*$/.test(normSeg);

          if (isInsideHighlight && isOptSegment && !/[✅✓✔]/.test(normSeg)) {
            segStr += ' ✅';
          }
          return segStr;
        });

        fullText += renderedSegs.join('\t') + '\n';
      }

      fullText += `\n-- ${p} of ${numPages} --\n\n`;
    }

    return {
      text: fullText || nativeText,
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
