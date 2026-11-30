const fs = require('fs');
const pdf = require('pdf-parse');

const pdfPath = 'C:/Users/mou1/Desktop/اختبار أمن الشبكات وحمايتها - 50 سؤالاً.pdf';
const dataBuffer = fs.readFileSync(pdfPath);

pdf(dataBuffer).then(function(data) {
  fs.writeFileSync('scripts/security_pdf_text.txt', data.text, 'utf8');
  console.log('PDF text extracted! Length:', data.text.length);
  console.log('Sample text:\n', data.text.substring(0, 1000));
}).catch(err => {
  console.error('PDF Parse Error:', err);
});
