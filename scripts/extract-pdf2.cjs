const fs = require('fs');
const { PDFParse } = require('pdf-parse');

const pdfPath = 'C:/Users/mou1/Desktop/اختبار أمن الشبكات وحمايتها - 50 سؤالاً.pdf';
const dataBuffer = fs.readFileSync(pdfPath);

async function run() {
  const parser = new PDFParse({ data: dataBuffer });
  await parser.load();
  const text = await parser.getText();
  fs.writeFileSync('scripts/security_pdf_text.txt', text, 'utf8');
  console.log('Text extracted! Length:', text.length);
  console.log('Sample text:\n', text.substring(0, 500));
}

run().catch(console.error);
