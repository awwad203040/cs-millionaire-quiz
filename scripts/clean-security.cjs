const fs = require('fs');

const raw = fs.readFileSync('scripts/security_pdf_raw.txt', 'utf8');

// Filter out header/footer lines:
const filteredLines = raw.split('\n').filter(line => {
  const t = line.trim();
  if (!t) return false;
  if (t.includes('file:///C:/Users/mou1/Desktop')) return false;
  if (t.includes('-- ') && t.includes(' of 18 --')) return false;
  if (t.includes('ص') && t.includes('2026/11/1')) return false;
  return true;
});

fs.writeFileSync('scripts/security_lines_clean.txt', filteredLines.join('\n'), 'utf8');
console.log('Cleaned lines:', filteredLines.length);
