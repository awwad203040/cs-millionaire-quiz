const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const rawHtml = fs.readFileSync('questions_export.html', 'utf8');

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// But in rawHtml, tags like <div class="..."> are structural.
// Let's re-run export-pdf.cjs with proper escapeHtml on question text and option texts!
console.log('Testing escaping on export-pdf.cjs');
