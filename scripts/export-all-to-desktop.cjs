const fs = require('fs');
const path = require('path');

const desktopDir = path.join(process.env.USERPROFILE, 'Desktop');
const masterExportDir = path.join(desktopDir, 'مشروع وملفات برنامج تحدي العباقرة');

console.log('Target master folder:', masterExportDir);

if (!fs.existsSync(masterExportDir)) {
  fs.mkdirSync(masterExportDir, { recursive: true });
}

function copyRecursive(src, dest) {
  if (!fs.existsSync(dest)) fs.mkdirSync(dest, { recursive: true });
  const entries = fs.readdirSync(src, { withFileTypes: true });
  for (const entry of entries) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'temp_asar') continue;
      copyRecursive(s, d);
    } else {
      fs.copyFileSync(s, d);
    }
  }
}

// 1. Copy Running App folder
const appReadyDir = path.join(masterExportDir, '1- البرنامج جاهز للتشغيل مباشرة (أوفلاين بدون نت)');
console.log('Copying ready-to-run app...');
const currentAppDir = path.join(desktopDir, 'برنامج تحدي العباقرة في الحاسب');
if (fs.existsSync(currentAppDir)) {
  copyRecursive(currentAppDir, appReadyDir);
} else {
  const unpackedDir = path.join(__dirname, '..', 'release', 'win-unpacked');
  if (fs.existsSync(unpackedDir)) copyRecursive(unpackedDir, appReadyDir);
}

// 2. Copy Setup Installer
const setupDir = path.join(masterExportDir, '2- ملف التثبيت Setup (للنسخ والتوزيع)');
if (!fs.existsSync(setupDir)) fs.mkdirSync(setupDir, { recursive: true });
console.log('Copying setup installer...');
const installerSrc = path.join(__dirname, '..', 'release', 'تحدي العباقرة في الحاسب Setup 1.0.0.exe');
if (fs.existsSync(installerSrc)) {
  fs.copyFileSync(installerSrc, path.join(setupDir, 'تحدي العباقرة في الحاسب Setup 1.0.0.exe'));
}

// 3. Copy Question Bank PDF
const pdfDir = path.join(masterExportDir, '3- بنك الأسئلة المعتمد (PDF)');
if (!fs.existsSync(pdfDir)) fs.mkdirSync(pdfDir, { recursive: true });
console.log('Copying PDF question bank...');
const pdfSrc = path.join(__dirname, '..', 'بنك_اسئلة_الحاسب_الالي_من_سيربح_المليون.pdf');
if (fs.existsSync(pdfSrc)) {
  fs.copyFileSync(pdfSrc, path.join(pdfDir, 'بنك_اسئلة_الحاسب_الالي_من_سيربح_المليون.pdf'));
}

// 4. Copy Clean Source Code
const sourceDir = path.join(masterExportDir, '4- السورس كود الكامل للمشروع (Source Code)');
console.log('Copying source code...');
const projectRoot = path.join(__dirname, '..');
const dirsToCopy = ['src', 'electron', 'public', 'scripts', 'dist'];
for (const d of dirsToCopy) {
  const s = path.join(projectRoot, d);
  if (fs.existsSync(s)) {
    copyRecursive(s, path.join(sourceDir, d));
  }
}

const filesToCopy = [
  'index.html',
  'package.json',
  'package-lock.json',
  'tsconfig.json',
  'tsconfig.node.json',
  'vite.config.ts',
  'tailwind.config.js',
  'postcss.config.js',
  'README.md',
  'تشغيل_المسابقة.bat',
  'تشغيل_المسابقة_مباشر.vbs'
];

for (const f of filesToCopy) {
  const s = path.join(projectRoot, f);
  if (fs.existsSync(s)) {
    fs.copyFileSync(s, path.join(sourceDir, f));
  }
}

// 5. Create Readme file in master export folder
const readmeContent = `========================================================================
برنامج تحدي العباقرة (مع تحياتي: مصطفى عواد) — من سيربح المليون في الحاسب
========================================================================

محتويات هذا المجلد:
------------------------------------------------------------------------
1. مجلد "1- البرنامج جاهز للتشغيل مباشرة (أوفلاين بدون نت)":
   - يحتوي على البرنامج مجمّعاً وجاهزاً للتشغيل فوراً.
   - لتشغيل البرنامج: اضغط مرتين على ملف "تحدي العباقرة في الحاسب.exe".
   - يعمل 100% بدون أي اتصال بالإنترنت (Offline).
   - كلمة مرور لوحة التحكم وبنك الأسئلة: 9852002589

2. مجلد "2- ملف التثبيت Setup (للنسخ والتوزيع)":
   - يحتوي على ملف "تحدي العباقرة في الحاسب Setup 1.0.0.exe".
   - يمكنك نقله بفلاش ميموري وتثبيته على أي جهاز حاسب بنظام ويندوز بنقرة واحدة.

3. مجلد "3- بنك الأسئلة المعتمد (PDF)":
   - ملف PDF الأصلي لبنك أسئلة الحاسب الآلي (190 سؤالاً مقسمة على 14 قسماً).
   - يمكنك استيراده أو إضافة ملفات جديدة في أي وقت.

4. مجلد "4- السورس كود الكامل للمشروع (Source Code)":
   - يحتوي على الكود المصدري الكامل للمشروع (React + TypeScript + Tailwind CSS + Electron).
   - يمكنك فتحه بواسطة VS Code أو أي محرر أكواد للتعديل والتطوير في المستقبل.

مع خالص التحيات والتقدير: أ. مصطفى عواد
========================================================================
`;

fs.writeFileSync(path.join(masterExportDir, 'اقرأني - دليل الملفات.txt'), readmeContent, 'utf8');

console.log('EXPORT TO DESKTOP COMPLETED SUCCESSFULLY!');
