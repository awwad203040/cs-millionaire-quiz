const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const { DEFAULT_QUESTIONS, CATEGORIES } = require('./defaultQuestions.cjs');

console.log(`Loaded ${DEFAULT_QUESTIONS.length} questions from question bank across ${CATEGORIES.length} categories.`);

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// Group questions by category
const categoriesMap = {};
CATEGORIES.forEach(cat => {
  categoriesMap[cat] = [];
});
DEFAULT_QUESTIONS.forEach(q => {
  if (!categoriesMap[q.category]) {
    categoriesMap[q.category] = [];
  }
  categoriesMap[q.category].push(q);
});

const difficultyArabic = {
  easy: 'سهل (100 ن)',
  medium: 'متوسط (200 ن)',
  hard: 'صعب (300 ن)',
  expert: 'خبير (500 ن)',
};

const letters = ['أ', 'ب', 'ج', 'د'];

// Embed teacher logo in base64 if available
let logoBase64 = '';
const logoPath = path.join(__dirname, '..', 'public', 'logo.jpg');
if (fs.existsSync(logoPath)) {
  const logoBuf = fs.readFileSync(logoPath);
  logoBase64 = `data:image/jpeg;base64,${logoBuf.toString('base64')}`;
}

const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <title>بنك أسئلة الحاسب الآلي الشامل — ${DEFAULT_QUESTIONS.length} سؤالاً كاملة مع الإجابات النموذجية (مع تحياتي :مصطفى عواد)</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 8mm 9mm 10mm 9mm;
      @bottom-center {
        content: "تحدي العباقرة في الحاسب (مع تحياتي :مصطفى عواد) — بنك الأسئلة الشامل (${DEFAULT_QUESTIONS.length} سؤالاً) — صفحة " counter(page);
        font-family: 'Cairo', 'Segoe UI', Tahoma, sans-serif;
        font-size: 7.5pt;
        color: #64748b;
        font-weight: 700;
      }
    }

    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }

    body {
      font-family: 'Cairo', 'Segoe UI', Tahoma, sans-serif;
      margin: 0;
      padding: 0;
      background-color: #ffffff;
      color: #0f172a;
      font-size: 8.5pt;
      line-height: 1.35;
      direction: rtl;
    }

    /* Compact Header Bar */
    .header-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border: 1.5px solid #d97706;
      background: linear-gradient(135deg, #09132b 0%, #1e293b 100%);
      color: #ffffff;
      padding: 7px 12px;
      border-radius: 8px;
      margin-bottom: 6px;
      box-shadow: 0 2px 6px rgba(0,0,0,0.12);
    }

    .header-right {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .header-logo {
      width: 44px;
      height: 44px;
      border-radius: 50%;
      border: 2px solid #ffd700;
      object-fit: cover;
      object-position: top;
      flex-shrink: 0;
      box-shadow: 0 0 8px rgba(255, 215, 0, 0.4);
    }

    .header-title {
      font-size: 13.5pt;
      font-weight: 900;
      color: #fbbf24;
      margin: 0;
      letter-spacing: -0.3px;
      line-height: 1.2;
    }

    .header-subtitle {
      font-size: 8pt;
      color: #cbd5e1;
      margin: 2px 0 0 0;
      font-weight: 600;
    }

    .header-stats {
      text-align: left;
      font-size: 8pt;
      font-weight: 700;
      color: #fef08a;
      line-height: 1.35;
      border-right: 1px solid rgba(251, 191, 36, 0.3);
      padding-right: 10px;
      margin-right: 10px;
      flex-shrink: 0;
    }

    /* Categories Index Grid */
    .units-index-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 4px;
      margin-bottom: 7px;
      page-break-after: avoid;
    }

    .unit-index-card {
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 5px;
      padding: 3px 6px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
    }

    .idx-title {
      font-size: 7.2pt;
      font-weight: 800;
      color: #0f172a;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .idx-range {
      font-size: 7pt;
      font-weight: 700;
      color: #0369a1;
      background: #e0f2fe;
      padding: 1px 5px;
      border-radius: 3px;
      white-space: nowrap;
      flex-shrink: 0;
    }

    /* Unit Section Header */
    .unit-header {
      background: #fef3c7;
      border-right: 4px solid #d97706;
      border-bottom: 1px solid #fde68a;
      padding: 4px 9px;
      font-size: 9.5pt;
      font-weight: 800;
      color: #92400e;
      margin: 8px 0 4px 0;
      border-radius: 4px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      break-after: avoid;
      page-break-after: avoid;
    }

    .unit-count {
      font-size: 8pt;
      font-weight: 700;
      color: #b45309;
    }

    /* Question Row / Card */
    .question-card {
      border: 1px solid #cbd5e1;
      border-radius: 5px;
      padding: 3.5px 7px;
      margin-bottom: 3.5px;
      background: #ffffff;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .question-top {
      display: flex;
      align-items: baseline;
      gap: 6px;
      margin-bottom: 3px;
    }

    .q-number {
      font-weight: 900;
      color: #b45309;
      background: #fef3c7;
      border: 1px solid #fde68a;
      padding: 0 5px;
      border-radius: 3px;
      font-size: 7.8pt;
      flex-shrink: 0;
    }

    .question-text {
      font-size: 8.7pt;
      font-weight: 800;
      color: #0f172a;
      flex: 1;
      margin: 0;
      line-height: 1.3;
    }

    .q-diff {
      font-size: 7.2pt;
      font-weight: 700;
      color: #64748b;
      background: #f1f5f9;
      padding: 0.5px 5px;
      border-radius: 3px;
      flex-shrink: 0;
    }

    /* 4 Options Grid (2x2) */
    .options-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 2.5px 6px;
    }

    .option-item {
      display: flex;
      align-items: center;
      gap: 5px;
      padding: 2px 6px;
      border-radius: 4px;
      border: 1px solid #e2e8f0;
      background: #f8fafc;
      font-size: 8pt;
      color: #334155;
      line-height: 1.25;
    }

    .opt-letter {
      width: 14px;
      height: 14px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      border-radius: 3px;
      font-weight: 800;
      font-size: 7.5pt;
      background: #e2e8f0;
      color: #475569;
      flex-shrink: 0;
    }

    /* Correct Answer Distinct Styling */
    .option-correct {
      border: 1.5px solid #16a34a !important;
      background-color: #dcfce7 !important;
      color: #14532d !important;
      font-weight: 800;
    }

    .option-correct .opt-letter {
      background-color: #16a34a !important;
      color: #ffffff !important;
    }

    .correct-tag {
      margin-right: auto;
      font-size: 7pt;
      background: #16a34a;
      color: #ffffff;
      padding: 0 4px;
      border-radius: 3px;
      font-weight: 800;
      flex-shrink: 0;
    }

    .doc-end-card {
      margin-top: 8px;
      padding: 8px 12px;
      background: #f0fdf4;
      border: 1.5px solid #86efac;
      border-radius: 6px;
      text-align: center;
      font-weight: 800;
      font-size: 9pt;
      color: #166534;
      break-inside: avoid;
    }
  </style>
</head>
<body>

  <!-- Top Header -->
  <div class="header-bar">
    <div class="header-right">
      ${logoBase64 ? `<img src="${logoBase64}" class="header-logo" alt="شعار المسابقة" />` : ''}
      <div>
        <h1 class="header-title">تحدي العباقرة في الحاسب (مع تحياتي :مصطفى عواد) — بنك الأسئلة الشامل</h1>
        <p class="header-subtitle">جميع الأسئلة الـ ${DEFAULT_QUESTIONS.length} كاملة ومقسمة حسب الأقسام مع الخيارات الأربعة والإجابات الصحيحة ملونة ومحددة</p>
      </div>
    </div>
    <div class="header-stats">
      <div>📚 إجمالي الأسئلة: ${DEFAULT_QUESTIONS.length} سؤالاً</div>
      <div>🏷️ عدد الأقسام: ${CATEGORIES.length} قسماً مستقلاً</div>
    </div>
  </div>

  <!-- Categories Index Grid -->
  <div class="units-index-grid">
    ${Object.entries(categoriesMap).map(([catName, qList]) => `
      <div class="unit-index-card">
        <span class="idx-title">${escapeHtml(catName)}</span>
        <span class="idx-range">${qList.length} سؤالاً</span>
      </div>
    `).join('')}
  </div>

  <!-- Questions Section -->
  <div class="content-body">
    ${Object.entries(categoriesMap).map(([unitName, qList]) => `
      <div class="unit-header">
        <span>${escapeHtml(unitName)}</span>
        <span class="unit-count">(${qList.length} سؤالاً)</span>
      </div>

      ${qList.map((q) => {
        const globalNum = DEFAULT_QUESTIONS.indexOf(q) + 1;
        return `
          <div class="question-card">
            <div class="question-top">
              <span class="q-number">سؤال #${globalNum} من ${DEFAULT_QUESTIONS.length}</span>
              <span class="question-text">${escapeHtml(q.question)}</span>
              <span class="q-diff">${escapeHtml(difficultyArabic[q.difficulty] || q.difficulty)}</span>
            </div>

            <div class="options-grid">
              ${q.options.map((opt, oIdx) => {
                const isCorrect = oIdx === q.correctAnswerIndex;
                return `
                  <div class="option-item ${isCorrect ? 'option-correct' : ''}">
                    <span class="opt-letter">${letters[oIdx]}</span>
                    <span>${escapeHtml(opt)}</span>
                    ${isCorrect ? '<span class="correct-tag">✓ الإجابة الصحيحة</span>' : ''}
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        `;
      }).join('')}
    `).join('')}
  </div>

  <div class="doc-end-card">
    ✓ تم بحمد الله اكتمال بنك الأسئلة بالكامل: ${DEFAULT_QUESTIONS.length} سؤالاً موثقة ومعتمدة مع إجاباتها الصحيحة لجميع الأقسام الـ ${CATEGORIES.length} (مع تحياتي :مصطفى عواد)
  </div>

</body>
</html>`;

const htmlPath = path.join(__dirname, '..', 'questions_export.html');
fs.writeFileSync(htmlPath, html, 'utf8');

// Target Desktop and Local PDF Paths
const desktopPdfPath = 'C:\\Users\\mou1\\Desktop\\بنك_اسئلة_الحاسب_الالي_من_سيربح_المليون.pdf';
const localPdfPath = path.join(__dirname, '..', 'بنك_اسئلة_الحاسب_الالي_من_سيربح_المليون.pdf');
const desktopAppPdfPath = 'C:\\Users\\mou1\\Desktop\\برنامج تحدي العباقرة في الحاسب\\بنك_اسئلة_الحاسب_الالي_من_سيربح_المليون.pdf';

const chromePath = 'C:\\Program Files\\Google\\Chrome\Application\\chrome.exe';
const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const browserPath = fs.existsSync(chromePath) ? chromePath : edgePath;

const tempUserData = path.join(process.env.TEMP || 'C:\\Windows\\Temp', `pdf_export_${Date.now()}`);
const tempPdfPath = path.join(process.env.TEMP || 'C:\\Windows\\Temp', `full_questions_${Date.now()}.pdf`);

const command = `"${browserPath}" --headless --disable-gpu --user-data-dir="${tempUserData}" --run-all-compositor-stages-before-draw --no-pdf-header-footer --print-to-pdf="${tempPdfPath}" "file:///${htmlPath.replace(/\\/g, '/')}"`;

console.log(`Rendering ${DEFAULT_QUESTIONS.length} questions to PDF via ${path.basename(browserPath)}...`);
execSync(command);

// Copy from tempPdfPath to destinations
fs.copyFileSync(tempPdfPath, desktopPdfPath);
fs.copyFileSync(tempPdfPath, localPdfPath);
const publicPdfPath = path.join(__dirname, '..', 'public', 'questions_bank.pdf');
fs.copyFileSync(tempPdfPath, publicPdfPath);

if (fs.existsSync(path.dirname(desktopAppPdfPath))) {
  fs.copyFileSync(tempPdfPath, desktopAppPdfPath);
}

// Clean temp
try {
  fs.unlinkSync(tempPdfPath);
  fs.rmSync(tempUserData, { recursive: true, force: true });
} catch(e) {}

// Check final page count
const pdfBuffer = fs.readFileSync(desktopPdfPath);
const pageMatches = pdfBuffer.toString('latin1').match(/\/Type\s*\/Page[^s]/g);
const totalPages = pageMatches ? pageMatches.length : 'unknown';

console.log('====================================================');
console.log(`SUCCESS! Complete ${DEFAULT_QUESTIONS.length}-Question PDF generated successfully (${totalPages} pages):`);
console.log('1. Directly on Desktop:', desktopPdfPath);
console.log('2. Inside Desktop App folder:', desktopAppPdfPath);
console.log('3. In Project directory:', localPdfPath);
console.log('4. In Public directory (for in-app download):', publicPdfPath);
console.log('====================================================');
