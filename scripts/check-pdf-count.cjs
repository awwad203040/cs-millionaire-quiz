const fs = require('fs');
const { PDFParse } = require('pdf-parse');

const pdfPath = 'C:/Users/mou1/Desktop/بنك_اسئلة_الحاسب_الالي_من_سيربح_المليون.pdf';
const dataBuffer = fs.readFileSync(pdfPath);

async function run() {
  const parser = new PDFParse({ data: dataBuffer });
  await parser.load();
  const textObj = await parser.getText();
  const text = textObj.text || '';
  
  const matches = [...text.matchAll(/سؤال #(\d+)/g)];
  console.log('Total matches of "سؤال #":', matches.length);
  if (matches.length > 0) {
    console.log('First in PDF:', matches[0][1]);
    console.log('Last in PDF:', matches[matches.length - 1][1]);
  }
}

run().catch(console.error);
