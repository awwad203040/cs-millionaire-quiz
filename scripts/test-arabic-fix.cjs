const fs = require('fs');
const path = require('path');

const text = fs.readFileSync(path.join(__dirname, 'user_uploaded_pdf_text.txt'), 'utf8');

function fixArabicLigatures(str) {
  if (!str) return '';
  return str
    // 1. Fix inverted start-of-word Lam-Alif ligatures:
    // 'األ' -> 'الأ', 'اإل' -> 'الإ', 'اآل' -> 'الآ'
    .replace(/األ/g, 'الأ')
    .replace(/اإل/g, 'الإ')
    .replace(/اآل/g, 'الآ')
    // 2. Fix double Alif before Lam at start of word:
    // 'اال' at beginning of word or after preposition -> 'الا' (e.g. 'االختيار' -> 'الاختيار', 'االتزان' -> 'الاتزان')
    .replace(/(^|[\s\(\[\"\'\-\:\.،؛])اال([ء-ي])/g, '$1الا$2')
    .replace(/([بكفلو])اال([ء-ي])/g, '$1الا$2')
    // 3. Fix standalone 'ال' particle -> 'لا' (e.g. 'ال تتغير' -> 'لا تتغير', 'ال يكتسب' -> 'لا يكتسب')
    .replace(/(^|[\s\(\[\"\'\-\:\.،؛])ال([\s\)\"\'\-\:\.،؛]|$)/g, '$1لا$2')
    // 4. Fix 'الال' -> 'اللا' (e.g. 'الالزم' -> 'اللازم')
    .replace(/(^|[\s\(\[\"\'\-\:\.،؛])الال/g, '$1اللا')
    // 5. Fix common reversed lam-alif words: اختالف -> اختلاف
    .replace(/اختالف/g, 'اختلاف')
    .replace(/خالف/g, 'خلاف');
}

const fixed = fixArabicLigatures(text);
const lines = fixed.split('\n');
console.log('Sample fixed lines:');
console.log('L1:', lines[0]);
console.log('L4:', lines[3]);
console.log('L8:', lines[7]);
console.log('L35:', lines[34]);
console.log('L40:', lines[39]);
console.log('L50:', lines[49]);
console.log('L58:', lines[57]);
console.log('L63:', lines[62]);
console.log('L66:', lines[65]);
console.log('L71:', lines[70]);
console.log('L72:', lines[71]);
console.log('L115:', lines[114]);
console.log('L120:', lines[119]);
