const fs = require('fs');
const { PDFParse } = require('pdf-parse');

const pdfPath = 'C:/Users/mou1/Desktop/اختبار أمن الشبكات وحمايتها - 50 سؤالاً.pdf';
const dataBuffer = fs.readFileSync(pdfPath);

async function run() {
  const parser = new PDFParse({ data: dataBuffer });
  await parser.load();
  const textObj = await parser.getText();
  fs.writeFileSync('scripts/security_pdf_raw.txt', textObj.text, 'utf8');
  console.log('Saved security_pdf_raw.txt! Total length:', textObj.text.length);
}

run().catch(console.error);
