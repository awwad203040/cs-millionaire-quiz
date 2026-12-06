const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');

const desktopDir = path.join(process.env.USERPROFILE, 'Desktop');
const folderToZipName = 'مشروع وملفات برنامج تحدي العباقرة';
const folderToZipPath = path.join(desktopDir, folderToZipName);
const outputZipPath = path.join(desktopDir, `${folderToZipName}.zip`);

console.log('Source folder:', folderToZipPath);
console.log('Target zip:', outputZipPath);

if (!fs.existsSync(folderToZipPath)) {
  console.error('Source folder does not exist!');
  process.exit(1);
}

// Remove redundant Setup installer inside folder 1 (already exists in folder 2)
const redundantSetup = path.join(folderToZipPath, '1- البرنامج جاهز للتشغيل مباشرة (أوفلاين بدون نت)', 'تحدي العباقرة في الحاسب Setup 1.0.0.exe');
if (fs.existsSync(redundantSetup)) {
  fs.unlinkSync(redundantSetup);
  console.log('Removed redundant Setup installer from folder 1.');
}

// Remove old zip if exists
if (fs.existsSync(outputZipPath)) {
  console.log('Removing old zip file...');
  fs.unlinkSync(outputZipPath);
}

console.log('Compressing with tar.exe...');
const cmd = `tar.exe -a -cf "${outputZipPath}" "${folderToZipName}"`;
console.log('Running cmd in Desktop dir:', cmd);

execSync(cmd, {
  cwd: desktopDir,
  stdio: 'inherit'
});

const stat = fs.statSync(outputZipPath);
console.log(`ZIP created successfully! Size: ${(stat.size / (1024 * 1024)).toFixed(2)} MB`);
