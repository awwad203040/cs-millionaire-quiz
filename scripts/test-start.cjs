const { execSync } = require('child_process');

try {
  execSync('"C:\\Users\\mou1\\Desktop\\برنامج تحدي العباقرة في الحاسب\\تحدي العباقرة في الحاسب.exe"', {
    stdio: 'pipe',
    timeout: 3000
  });
} catch (e) {
  console.log('Status:', e.status);
  console.log('stdout:', e.stdout ? e.stdout.toString() : '');
  console.log('stderr:', e.stderr ? e.stderr.toString() : '');
}
