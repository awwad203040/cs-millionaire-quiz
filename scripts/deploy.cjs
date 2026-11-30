const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const sourceDir = path.join(__dirname, '..', 'release', 'win-unpacked');
const destDir = 'C:\\Users\\mou1\\Desktop\\برنامج تحدي العباقرة في الحاسب';

if (!fs.existsSync(destDir)) {
  fs.mkdirSync(destDir, { recursive: true });
}

console.log('Copying release files to Desktop folder...');
function copyRecursive(src, dest) {
  const entries = fs.readdirSync(src, { withFileTypes: true });
  for (const entry of entries) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      if (!fs.existsSync(destPath)) {
        fs.mkdirSync(destPath, { recursive: true });
      }
      copyRecursive(srcPath, destPath);
    } else {
      try {
        fs.copyFileSync(srcPath, destPath);
      } catch (err) {
        if (err.code === 'EBUSY' || err.code === 'UNKNOWN' || err.code === 'EPERM') {
          console.warn(`File currently locked by running process, skipping: ${entry.name}`);
        } else {
          throw err;
        }
      }
    }
  }
}

copyRecursive(sourceDir, destDir);
console.log('Copied all application files.');

// Also copy the PDF bank
const pdfSource = path.join(__dirname, '..', 'بنك_اسئلة_الحاسب_الالي_من_سيربح_المليون.pdf');
if (fs.existsSync(pdfSource)) {
  fs.copyFileSync(pdfSource, path.join(destDir, 'بنك_اسئلة_الحاسب_الالي_من_سيربح_المليون.pdf'));
  fs.copyFileSync(pdfSource, path.join(destDir, 'questions_bank.pdf'));
  
  const resourcesDir = path.join(destDir, 'resources');
  if (fs.existsSync(resourcesDir)) {
    fs.copyFileSync(pdfSource, path.join(resourcesDir, 'questions_bank.pdf'));
  }
  console.log('Copied questions PDF to Desktop folder and resources.');
}

// Also copy cloudflared.exe for instant online tunneling
const cloudflaredSource = path.join(__dirname, '..', 'node_modules', 'cloudflared', 'bin', 'cloudflared.exe');
if (fs.existsSync(cloudflaredSource)) {
  try {
    fs.copyFileSync(cloudflaredSource, path.join(destDir, 'cloudflared.exe'));
    const resourcesDir = path.join(destDir, 'resources');
    if (fs.existsSync(resourcesDir)) {
      fs.copyFileSync(cloudflaredSource, path.join(resourcesDir, 'cloudflared.exe'));
    }
    console.log('Copied cloudflared.exe to Desktop folder and resources.');
  } catch (err) {
    console.log('cloudflared.exe currently in use, skipping.');
  }
}

// Copy the installer (.exe) directly to Desktop and into the folder
const installerName = 'تحدي العباقرة في الحاسب Setup 1.0.0.exe';
const installerSource = path.join(__dirname, '..', 'release', installerName);
if (fs.existsSync(installerSource)) {
  fs.copyFileSync(installerSource, path.join('C:\\Users\\mou1\\Desktop', installerName));
  fs.copyFileSync(installerSource, path.join(destDir, installerName));
  console.log('Copied Installer EXE directly to Desktop and into app folder.');
}

// Create shortcut using VBScript temporary file to avoid encoding issues
const shortcutVbs = path.join(__dirname, 'create_shortcut.vbs');
const targetExe = path.join(destDir, 'تحدي العباقرة في الحاسب.exe');
const shortcutPath = 'C:\\Users\\mou1\\Desktop\\تحدي العباقرة - الحاسب الآلي.lnk';

const vbsContent = [
  'Set oWS = WScript.CreateObject("WScript.Shell")',
  'sLinkFile = "' + shortcutPath + '"',
  'Set oLink = oWS.CreateShortcut(sLinkFile)',
  'oLink.TargetPath = "' + targetExe + '"',
  'oLink.WorkingDirectory = "' + destDir + '"',
  'oLink.Description = "تحدي العباقرة في الحاسب"',
  'oLink.Save'
].join('\r\n');

fs.writeFileSync(shortcutVbs, vbsContent, 'utf16le'); // VBScript UTF-16LE handles Unicode natively
try {
  execSync(`cscript //nologo "${shortcutVbs}"`);
  console.log('Desktop shortcut created/updated successfully at:', shortcutPath);
} catch (e) {
  console.error('Shortcut error:', e.message);
} finally {
  if (fs.existsSync(shortcutVbs)) fs.unlinkSync(shortcutVbs);
}

console.log('DEPLOYMENT COMPLETE!');
