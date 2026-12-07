// Polyfill DOMMatrix, ImageData, and Path2D in Electron/Node main process before loading pdf-parse
// so PDF text & operator extraction never fails if @napi-rs/canvas cannot load inside ASAR.
(function ensurePdfPolyfills() {
  if (typeof globalThis.DOMMatrix === 'undefined') {
    try {
      const canvasPkg = require('@napi-rs/canvas');
      if (canvasPkg && canvasPkg.DOMMatrix) {
        globalThis.DOMMatrix = canvasPkg.DOMMatrix;
        if (!globalThis.ImageData && canvasPkg.ImageData) globalThis.ImageData = canvasPkg.ImageData;
        if (!globalThis.Path2D && canvasPkg.Path2D) globalThis.Path2D = canvasPkg.Path2D;
      }
    } catch (e) {
      // Fallback to pure-JS DOMMatrix below
    }
  }

  if (typeof globalThis.DOMMatrix === 'undefined') {
    class PureDOMMatrix {
      constructor(init) {
        this.a = 1; this.b = 0; this.c = 0; this.d = 1; this.e = 0; this.f = 0;
        if (Array.isArray(init)) {
          if (init.length >= 6) {
            [this.a, this.b, this.c, this.d, this.e, this.f] = init.slice(0, 6).map(Number);
          }
        } else if (init && typeof init === 'object') {
          this.a = Number(init.a ?? 1); this.b = Number(init.b ?? 0);
          this.c = Number(init.c ?? 0); this.d = Number(init.d ?? 1);
          this.e = Number(init.e ?? 0); this.f = Number(init.f ?? 0);
        }
      }
      _mul(m1, m2) {
        return [
          m1.a * m2.a + m1.c * m2.b,
          m1.b * m2.a + m1.d * m2.b,
          m1.a * m2.c + m1.c * m2.d,
          m1.b * m2.c + m1.d * m2.d,
          m1.a * m2.e + m1.c * m2.f + m1.e,
          m1.b * m2.e + m1.d * m2.f + m1.f,
        ];
      }
      multiplySelf(other) {
        const o = other instanceof PureDOMMatrix ? other : new PureDOMMatrix(other);
        const [a, b, c, d, e, f] = this._mul(this, o);
        this.a = a; this.b = b; this.c = c; this.d = d; this.e = e; this.f = f;
        return this;
      }
      preMultiplySelf(other) {
        const o = other instanceof PureDOMMatrix ? other : new PureDOMMatrix(other);
        const [a, b, c, d, e, f] = this._mul(o, this);
        this.a = a; this.b = b; this.c = c; this.d = d; this.e = e; this.f = f;
        return this;
      }
      multiply(other) {
        return new PureDOMMatrix(this).multiplySelf(other);
      }
      translate(tx = 0, ty = 0) {
        return new PureDOMMatrix(this).multiplySelf([1, 0, 0, 1, tx, ty]);
      }
      scale(sx = 1, sy = sx) {
        return new PureDOMMatrix(this).multiplySelf([sx, 0, 0, sy, 0, 0]);
      }
      invertSelf() {
        const det = this.a * this.d - this.b * this.c;
        if (!det || !isFinite(det)) {
          this.a = NaN; this.b = NaN; this.c = NaN; this.d = NaN; this.e = NaN; this.f = NaN;
          return this;
        }
        const { a, b, c, d, e, f } = this;
        this.a = d / det;
        this.b = -b / det;
        this.c = -c / det;
        this.d = a / det;
        this.e = (c * f - d * e) / det;
        this.f = (b * e - a * f) / det;
        return this;
      }
      inverse() {
        return new PureDOMMatrix(this).invertSelf();
      }
      transformPoint(pt = {}) {
        const x = Number(pt.x ?? 0);
        const y = Number(pt.y ?? 0);
        return {
          x: this.a * x + this.c * y + this.e,
          y: this.b * x + this.d * y + this.f,
          z: Number(pt.z ?? 0),
          w: Number(pt.w ?? 1),
        };
      }
      static fromMatrix(other) {
        return new PureDOMMatrix(other);
      }
    }
    globalThis.DOMMatrix = PureDOMMatrix;
  }

  if (typeof globalThis.ImageData === 'undefined') {
    globalThis.ImageData = class ImageData {
      constructor(width, height) {
        this.width = width;
        this.height = height;
        this.data = new Uint8ClampedArray(Math.max(0, width * height * 4));
      }
    };
  }

  if (typeof globalThis.Path2D === 'undefined') {
    globalThis.Path2D = class Path2D {
      rect() {}
      addPath() {}
      moveTo() {}
      lineTo() {}
      closePath() {}
    };
  }
})();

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
  // Green highlight backgrounds (#d4edda, #dcfce7, #bbf7d0, #e8f5e9, #c8e6c9, #d1fae5, #28a745, #16a34a, etc.)
  const isGreen = g >= r + 10 && g >= b + 6 && g >= 60;
  // Bright yellow highlighter (#ffff00, #fef08a, #fef9c3) - exclude warm amber #fef3c7 badges
  const isBrightYellow = r >= 235 && g >= 235 && b <= 165 && (g - b) >= 75 && (r - g) <= 20;
  return isGreen || isBrightYellow;
}

/**
 * Reconstructs one horizontal line of PDF text items into logical reading segments.
 */
function reconstructSegments(rawItems) {
  if (!rawItems || rawItems.length === 0) return [];
  const items = [...rawItems];
  const lineHasArabic = items.some((it) => /[\u0600-\u06FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(it.str));

  if (lineHasArabic) {
    items.sort((a, b) => b.transform[4] - a.transform[4]);

    let li = 0;
    while (li < items.length) {
      const isPureLtr = (it) => {
        const s = it?.str?.trim() || '';
        return s.length > 0 && !/[\u0600-\u06FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(s) && /[A-Za-z0-9]/.test(s);
      };
      if (isPureLtr(items[li])) {
        let lj = li;
        while (lj < items.length && isPureLtr(items[lj])) {
          lj++;
        }
        if (lj - li > 1) {
          const ltrSlice = items.slice(li, lj);
          ltrSlice.sort((a, b) => a.transform[4] - b.transform[4]);
          for (let lk = 0; lk < ltrSlice.length; lk++) {
            items[li + lk] = ltrSlice[lk];
          }
        }
        li = lj;
      } else {
        li++;
      }
    }
  } else {
    items.sort((a, b) => a.transform[4] - b.transform[4]);
  }

  const segments = [];
  let curSeg = null;

  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const itMinX = it.transform[4];
    const itMaxX = itMinX + Math.max(it.width || 0, 2);

    if (!curSeg) {
      curSeg = { text: it.str, minX: itMinX, maxX: itMaxX };
      continue;
    }

    const prev = items[i - 1];
    const prevMinX = prev.transform[4];
    const prevMaxX = prevMinX + Math.max(prev.width || 0, 2);
    const horizGap = Math.max(itMinX - prevMaxX, prevMinX - itMaxX);

    if (horizGap > 24) {
      segments.push({ ...curSeg, centerX: (curSeg.minX + curSeg.maxX) / 2 });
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
  if (curSeg) {
    segments.push({ ...curSeg, centerX: (curSeg.minX + curSeg.maxX) / 2 });
  }
  return segments;
}

/**
 * Joins multi-line items inside a single table cell into clean reading text.
 */
function extractCellText(cellItems) {
  if (!cellItems || cellItems.length === 0) return '';
  const subLines = [];
  for (const it of cellItems) {
    const y = it.transform[5];
    let sl = subLines.find((l) => Math.abs(l.y - y) <= 3.5);
    if (!sl) {
      sl = { y, items: [] };
      subLines.push(sl);
    }
    sl.items.push(it);
  }
  subLines.sort((a, b) => b.y - a.y);
  return subLines
    .map((sl) => reconstructSegments(sl.items).map((s) => s.text.trim()).filter(Boolean).join(' '))
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeHeaderSegmentText(t) {
  return (t || '')
    .normalize('NFKC')
    .replace(/\u06CC/g, '\u064A')
    .replace(/[\u06A9\u06AA]/g, '\u0643')
    .replace(/[\u06BE\u06C1\u06D5]/g, '\u0647')
    .replace(/[\)\(]/g, (ch) => (ch === ')' ? '(' : ')')) // normalize RTL-mirrored parens cleanly for matching
    .trim();
}

/**
 * Detects whether a line's segments form an RTL MCQ table header (السؤال | الخيار (أ) / أ | ب | ج | د).
 * Returns exact column dividers if detected, else null.
 */
function detectTableHeaderColumns(segments) {
  if (!segments || segments.length < 4) return null;
  const findSeg = (rx) => segments.find((s) => {
    const norm = (s.text || '')
      .normalize('NFKC')
      .replace(/\u06CC/g, '\u064A')
      .replace(/[\u06A9\u06AA]/g, '\u0643')
      .replace(/[\u06BE\u06C1\u06D5]/g, '\u0647')
      .trim();
    return rx.test(norm);
  });

  const segA = findSeg(/^(?:(?:ال)?خيار\s*)?[\(\)\[\]]*\s*(?:أ|ا|A)\s*[\(\)\[\]]*$/i);
  const segB = findSeg(/^(?:(?:ال)?خيار\s*)?[\(\)\[\]]*\s*(?:ب|B)\s*[\(\)\[\]]*$/i);
  const segC = findSeg(/^(?:(?:ال)?خيار\s*)?[\(\)\[\]]*\s*(?:ج|C)\s*[\(\)\[\]]*$/i);
  const segD = findSeg(/^(?:(?:ال)?خيار\s*)?[\(\)\[\]]*\s*(?:د|D)\s*[\(\)\[\]]*$/i);
  const segQ = findSeg(/^(?:السؤال|الأسئلة|سؤال|Question)$/i);

  if (!segA || !segB || !segC || !segD) return null;
  if (!(segA.centerX > segB.centerX && segB.centerX > segC.centerX && segC.centerX > segD.centerX)) {
    return null;
  }
  if (segQ && segQ.centerX <= segA.centerX) return null;

  const avgOptWidth = (segA.centerX - segD.centerX) / 3;
  const boundAB = (segA.centerX + segB.centerX) / 2;
  const boundBC = (segB.centerX + segC.centerX) / 2;
  const boundCD = (segC.centerX + segD.centerX) / 2;
  const boundQA = segA.centerX + avgOptWidth * 0.5;

  return { boundQA, boundAB, boundBC, boundCD };
}

/**
 * Extracts text from PDF with CTM-aware vector highlight & color detection,
 * RTL-preserving line reconstruction, and native 5-column RTL MCQ table support.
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
    const pageCellBandsMap = new Map();

    // Scan each page's operators using exact CTM & fill color tracking
    for (let p = 1; p <= numPages; p++) {
      try {
        const page = await doc.getPage(p);
        const ops = await page.getOperatorList();
        const highlightRects = [];
        const cellBands = [];

        let stack = [];
        let ctm = [1, 0, 0, 1, 0, 0];
        let fillColor = '#000000';

        if (ops && ops.fnArray) {
          for (let i = 0; i < ops.fnArray.length; i++) {
            const fn = ops.fnArray[i];
            const args = ops.argsArray[i];

            if (fn === 10) {
              stack.push({ ctm: [...ctm], fillColor });
            } else if (fn === 11) {
              const prev = stack.pop();
              if (prev) {
                ctm = prev.ctm;
                fillColor = prev.fillColor;
              }
            } else if (fn === 12 && Array.isArray(args) && args.length >= 6) {
              ctm = mulMatrix(ctm, args);
            } else if (fn === 59 && args && args[0]) {
              fillColor = String(args[0]);
            } else if (fn === 57 || fn === 61 || fn === 93) {
              fillColor = '';
            } else if (fn === 91 && args && [20, 21, 22, 23, 24, 25, 26, 27].includes(args[0]) && args[2]) {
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
                const xs = corners.map((c) => c[0]);
                const ys = corners.map((c) => c[1]);
                const minX = Math.min(...xs);
                const maxX = Math.max(...xs);
                const minY = Math.min(...ys);
                const maxY = Math.max(...ys);
                const width = maxX - minX;
                const height = maxY - minY;

                const isFillOp = [22, 23, 24, 25, 26, 27].includes(args[0]);
                if (isFillOp && isHighlightFillColor(fillColor) && height >= 8 && height <= 140 && width >= 25 && width <= 565) {
                  highlightRects.push({ minX, maxX, minY, maxY, fillColor });
                }

                // Track table cell vertical row bands (excluding full-page frames)
                if (width >= 45 && width <= 280 && height >= 14 && height <= 150) {
                  if (!cellBands.some((u) => Math.abs(u.minY - minY) < 2 && Math.abs(u.maxY - maxY) < 2)) {
                    cellBands.push({ minY, maxY });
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
        if (cellBands.length > 0) {
          cellBands.sort((a, b) => b.maxY - a.maxY);
          pageCellBandsMap.set(p, cellBands);
        }
      } catch (e) {
        // Continue if page ops inspection fails
      }
    }

    const hasPresentationForms = /[\uFB50-\uFDFF\uFE70-\uFEFF]/.test(nativeText);

    if (!hasAnyHighlights && !hasPresentationForms) {
      return {
        text: nativeText,
        pagesCount: numPages,
      };
    }

    let fullText = '';
    for (let p = 1; p <= numPages; p++) {
      const page = await doc.getPage(p);
      const tc = await page.getTextContent();
      const highlightRects = pageHighlightMap.get(p) || [];
      const cellBands = pageCellBandsMap.get(p) || [];

      const items = (tc?.items || []).filter((it) => it.str && it.str.length > 0 && it.str.trim() !== '');
      const lines = [];
      for (const item of items) {
        const y = item.transform[5];
        let line = lines.find((l) => Math.abs(l.y - y) <= 3.5);
        if (!line) {
          line = { y, items: [] };
          lines.push(line);
        }
        line.items.push(item);
      }

      lines.sort((a, b) => b.y - a.y);

      let idx = 0;
      while (idx < lines.length) {
        const line = lines[idx];
        const segments = reconstructSegments(line.items);
        const tableCols = detectTableHeaderColumns(segments);

        if (tableCols) {
          const headerY = line.y;
          let nextBoundaryY = -Infinity;
          let nextTableIdx = lines.length;
          for (let j = idx + 1; j < lines.length; j++) {
            const jSegs = reconstructSegments(lines[j].items);
            if (detectTableHeaderColumns(jSegs)) {
              nextBoundaryY = lines[j].y;
              nextTableIdx = j;
              break;
            }
          }

          const tableRows = [];
          const candidateBands = cellBands.filter(
            (b) => b.maxY <= headerY - 3 && b.minY >= nextBoundaryY + 2
          );

          let prevMinY = headerY - 6;
          for (const b of candidateBands) {
            if (prevMinY - b.maxY > 22) break;
            tableRows.push(b);
            prevMinY = b.minY;
          }

          if (tableRows.length > 0) {
            const tableMinY = tableRows[tableRows.length - 1].minY;
            const tableMaxY = tableRows[0].maxY;

            for (const rowBand of tableRows) {
              const rowItems = [];
              for (let j = idx + 1; j < nextTableIdx; j++) {
                const ly = lines[j].y;
                if (ly >= rowBand.minY - 1.5 && ly <= rowBand.maxY + 1.5) {
                  rowItems.push(...lines[j].items);
                }
              }

              const colQ = [];
              const colA = [];
              const colB = [];
              const colC = [];
              const colD = [];

              for (const it of rowItems) {
                const cx = it.transform[4] + Math.max(it.width || 0, 2) / 2;
                if (cx >= tableCols.boundQA) colQ.push(it);
                else if (cx >= tableCols.boundAB) colA.push(it);
                else if (cx >= tableCols.boundBC) colB.push(it);
                else if (cx >= tableCols.boundCD) colC.push(it);
                else colD.push(it);
              }

              const qText = extractCellText(colQ);
              const optTexts = [
                extractCellText(colA),
                extractCellText(colB),
                extractCellText(colC),
                extractCellText(colD),
              ];

              let correctColIdx = -1;
              for (const r of highlightRects) {
                const rMidY = (r.minY + r.maxY) / 2;
                const rMidX = (r.minX + r.maxX) / 2;
                if (rMidY >= rowBand.minY - 2 && rMidY <= rowBand.maxY + 2) {
                  if (rMidX >= tableCols.boundAB && rMidX < tableCols.boundQA) correctColIdx = 0;
                  else if (rMidX >= tableCols.boundBC && rMidX < tableCols.boundAB) correctColIdx = 1;
                  else if (rMidX >= tableCols.boundCD && rMidX < tableCols.boundBC) correctColIdx = 2;
                  else if (rMidX < tableCols.boundCD) correctColIdx = 3;
                }
              }

              if (qText && optTexts.filter(Boolean).length >= 2) {
                const letters = ['أ', 'ب', 'ج', 'د'];
                fullText += qText + '\n';
                for (let oi = 0; oi < 4; oi++) {
                  const mark = oi === correctColIdx ? ' ✅' : '';
                  fullText += `${letters[oi]}) ${optTexts[oi]}${mark}\n`;
                }
              }
            }

            let consumedUntil = idx + 1;
            while (consumedUntil < nextTableIdx && lines[consumedUntil].y >= tableMinY - 1.5 && lines[consumedUntil].y <= tableMaxY + 1.5) {
              consumedUntil++;
            }
            while (consumedUntil < nextTableIdx && lines[consumedUntil].y >= tableMinY - 1.5) {
              consumedUntil++;
            }
            idx = consumedUntil;
            continue;
          }
        }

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
        idx++;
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

/**
 * Reconstructs clean reading text for a PDF page's getTextContent() items.
 */
function reconstructPagePlainText(items) {
  if (!items || items.length === 0) return '';
  const lines = [];
  for (const it of items) {
    if (!it || !it.str || !it.str.trim()) continue;
    const y = it.transform[5];
    let lineObj = lines.find((l) => Math.abs(l.y - y) <= 3.5);
    if (!lineObj) {
      lineObj = { y, items: [] };
      lines.push(lineObj);
    }
    lineObj.items.push(it);
  }
  lines.sort((a, b) => b.y - a.y);
  return lines
    .map((line) =>
      reconstructSegments(line.items)
        .map((s) => s.text.trim())
        .filter(Boolean)
        .join('  ')
    )
    .filter(Boolean)
    .join('\n');
}

/**
 * Extracts per-page plain text from a book/chapter PDF for AI question generation,
 * along with total page count and scanned-PDF detection.
 */
async function extractPdfPagesInfo(buffer) {
  const parser = new PDFParse({ data: Buffer.from(buffer) });
  await parser.load();
  const doc = parser.doc;
  const numPages = doc?.numPages || 1;
  const pages = [];

  for (let p = 1; p <= numPages; p++) {
    try {
      const page = await doc.getPage(p);
      const tc = await page.getTextContent();
      const pageText = reconstructPagePlainText(tc?.items || []);
      pages.push({ pageNumber: p, text: pageText });
    } catch {
      pages.push({ pageNumber: p, text: '' });
    }
  }

  const nonSpaceChars = pages.reduce(
    (sum, p) => sum + p.text.replace(/\s+/g, '').length,
    0
  );
  const avgCharsPerPage = numPages > 0 ? nonSpaceChars / numPages : 0;

  return {
    totalPages: numPages,
    pages,
    isLikelyScanned: avgCharsPerPage < 40,
  };
}

module.exports = {
  extractPdfTextWithHighlights,
  extractPdfPagesInfo,
};
