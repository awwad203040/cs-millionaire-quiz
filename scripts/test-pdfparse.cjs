const fs = require('fs');
const { PDFParse } = require('pdf-parse');

const pdfPath = 'C:/Users/mou1/Desktop/اختبار أمن الشبكات وحمايتها - 50 سؤالاً.pdf';
const dataBuffer = fs.readFileSync(pdfPath);

console.log('PDFParse type:', typeof PDFParse);
console.log('PDFParse properties:', Object.getOwnPropertyNames(PDFParse.prototype || {}));

// Check if PDFParse is a class
try {
  const parser = new PDFParse();
  console.log('parser methods:', Object.getOwnPropertyNames(Object.getPrototypeOf(parser)));
} catch (e) {
  console.log('new PDFParse failed:', e.message);
}
