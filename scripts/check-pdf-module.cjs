const fs = require('fs');
const pdfModule = require('pdf-parse');
console.log('pdfModule keys:', Object.keys(pdfModule));

const parse = typeof pdfModule === 'function' ? pdfModule : (pdfModule.default || pdfModule.PDFParse);
console.log('parse type:', typeof parse);
