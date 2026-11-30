const fs = require('fs');
const { PDFParse } = require('pdf-parse');

const pdfPath = 'C:/Users/mou1/Desktop/اختبار أمن الشبكات وحمايتها - 50 سؤالاً.pdf';
const dataBuffer = fs.readFileSync(pdfPath);

async function run() {
  const parser = new PDFParse({ data: dataBuffer });
  await parser.load();
  const textObj = await parser.getText();
  console.log('textObj type:', typeof textObj);
  console.log('textObj keys:', Object.keys(textObj || {}));
  console.log('toString:', String(textObj).substring(0, 500));
  if (textObj.text) {
    console.log('textObj.text:', textObj.text.substring(0, 500));
  }
}

run().catch(console.error);
