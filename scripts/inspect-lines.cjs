const fs = require('fs');

const raw = fs.readFileSync('scripts/security_pdf_raw.txt', 'utf8');

// The characters in security_pdf_raw.txt are reversed visually per word/run.
// Let's inspect lines 1 to 50
const lines = raw.split('\n');
console.log('Total lines:', lines.length);
for (let i = 0; i < 40; i++) {
  console.log(`L${i+1}: ${lines[i]}`);
}
