const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const tempDir = path.join(__dirname, '..', 'temp_asar');
const asarTarget = path.join(__dirname, '..', 'release', 'win-unpacked', 'resources', 'app.asar');
const distSrc = path.join(__dirname, '..', 'dist');
const electronSrc = path.join(__dirname, '..', 'electron');

if (!fs.existsSync(tempDir)) {
  console.log('1. Extracting app.asar to temp_asar...');
  execSync(`npx.cmd asar extract "${asarTarget}" "${tempDir}"`, { stdio: 'inherit' });
}

console.log('2. Copying updated dist and electron to temp_asar...');
function copyRecursive(src, dest) {
  if (!fs.existsSync(dest)) fs.mkdirSync(dest, { recursive: true });
  const entries = fs.readdirSync(src, { withFileTypes: true });
  for (const entry of entries) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyRecursive(s, d);
    } else {
      fs.copyFileSync(s, d);
    }
  }
}

copyRecursive(distSrc, path.join(tempDir, 'dist'));
copyRecursive(electronSrc, path.join(tempDir, 'electron'));
console.log('Copied updated dist and electron.');

console.log('3. Packing temp_asar into app.asar...');
execSync(`npx.cmd asar pack "${tempDir}" "${asarTarget}"`, { stdio: 'inherit' });
console.log('Repacked app.asar successfully.');

console.log('4. Deploying to Desktop...');
require('./deploy.cjs');

console.log('5. Cleaning up temp_asar...');
fs.rmSync(tempDir, { recursive: true, force: true });
console.log('ALL DONE SUCCESSFULLY!');
