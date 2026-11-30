const fs = require('fs');
const { PDFParse } = require('pdf-parse');

const pdfPath = 'C:/Users/mou1/Desktop/بنك_اسئلة_الحاسب_الالي_من_سيربح_المليون.pdf';
const dataBuffer = fs.readFileSync(pdfPath);

async function run() {
  const parser = new PDFParse({ data: dataBuffer });
  await parser.load();
  const textObj = await parser.getText();
  const text = textObj.text || '';
  
  // Look for question numbers
  const found = [];
  for (let i = 1; i <= 190; i++) {
    // text in pdf has "190 ﻦﻣ 1#" or "190 ﻦﻣ X#"
    if (text.includes(`${i}#`) || text.includes(`#${i}`)) {
      found.push(i);
    }
  }
  console.log('Total questions verified in PDF:', found.length, 'out of 190');
  console.log('First 5:', found.slice(0, 5));
  console.log('Last 5:', found.slice(-5));
}

run().catch(console.error);
