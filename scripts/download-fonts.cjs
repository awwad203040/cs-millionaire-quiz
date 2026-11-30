const fs = require('fs');
const path = require('path');
const https = require('https');

const fontsDir = path.join(__dirname, '..', 'public', 'fonts');
if (!fs.existsSync(fontsDir)) {
  fs.mkdirSync(fontsDir, { recursive: true });
}

const fonts = [
  { name: 'cairo-400.ttf', url: 'https://fonts.gstatic.com/s/cairo/v31/SLXgc1nY6HkvangtZmpQdkhzfH5lkSs2SgRjCAGMQ1z0hOA-W1Q.ttf' },
  { name: 'cairo-600.ttf', url: 'https://fonts.gstatic.com/s/cairo/v31/SLXgc1nY6HkvangtZmpQdkhzfH5lkSs2SgRjCAGMQ1z0hD45W1Q.ttf' },
  { name: 'cairo-700.ttf', url: 'https://fonts.gstatic.com/s/cairo/v31/SLXgc1nY6HkvangtZmpQdkhzfH5lkSs2SgRjCAGMQ1z0hAc5W1Q.ttf' },
  { name: 'cairo-800.ttf', url: 'https://fonts.gstatic.com/s/cairo/v31/SLXgc1nY6HkvangtZmpQdkhzfH5lkSs2SgRjCAGMQ1z0hGA5W1Q.ttf' },
  { name: 'cairo-900.ttf', url: 'https://fonts.gstatic.com/s/cairo/v31/SLXgc1nY6HkvangtZmpQdkhzfH5lkSs2SgRjCAGMQ1z0hEk5W1Q.ttf' },
  { name: 'tajawal-400.ttf', url: 'https://fonts.gstatic.com/s/tajawal/v12/Iura6YBj_oCad4k1rzY.ttf' },
  { name: 'tajawal-500.ttf', url: 'https://fonts.gstatic.com/s/tajawal/v12/Iurf6YBj_oCad4k1l8KiLrY.ttf' },
  { name: 'tajawal-700.ttf', url: 'https://fonts.gstatic.com/s/tajawal/v12/Iurf6YBj_oCad4k1l4qkLrY.ttf' },
  { name: 'tajawal-800.ttf', url: 'https://fonts.gstatic.com/s/tajawal/v12/Iurf6YBj_oCad4k1l5anLrY.ttf' },
  { name: 'tajawal-900.ttf', url: 'https://fonts.gstatic.com/s/tajawal/v12/Iurf6YBj_oCad4k1l7KmLrY.ttf' },
];

function downloadFont(f) {
  return new Promise((resolve, reject) => {
    const dest = path.join(fontsDir, f.name);
    const file = fs.createWriteStream(dest);
    https.get(f.url, (response) => {
      response.pipe(file);
      file.on('finish', () => {
        file.close(() => {
          console.log(`Downloaded ${f.name}`);
          resolve();
        });
      });
    }).on('error', (err) => {
      fs.unlink(dest, () => {});
      reject(err);
    });
  });
}

async function main() {
  for (const font of fonts) {
    await downloadFont(font);
  }
  console.log('All fonts downloaded successfully!');
}

main().catch(console.error);
