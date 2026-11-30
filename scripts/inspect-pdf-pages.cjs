const fs = require('fs');
const { PDFParse } = require('pdf-parse');

const pdfPath = 'C:/Users/mou1/Desktop/بنك_اسئلة_الحاسب_الالي_من_سيربح_المليون.pdf';
const dataBuffer = fs.readFileSync(pdfPath);

async function run() {
  const parser = new PDFParse({ data: dataBuffer });
  await parser.load();
  const textObj = await parser.getText();
  const text = textObj.text || '';
  
  // check pages count
  console.log('Pages count in textObj.pages:', textObj.pages?.length || textObj.total);
  
  // print text from last page
  if (textObj.pages && textObj.pages.length > 0) {
    const lastPage = textObj.pages[textObj.pages.length - 1];
    console.log('Last page text sample:\n', lastPage.text ? lastPage.text.substring(0, 1000) : 'no text in last page');
  }

  // search for numbers
  const nums = [...text.matchAll(/#(\d+)/g)].map(m => parseInt(m[1]));
  console.log('Total numbers with #:', nums.length);
  if (nums.length > 0) {
    console.log('Min num:', Math.min(...nums), 'Max num:', Math.max(...nums));
  }
}

run().catch(console.error);
