const fs = require('fs');
const path = require('path');
const pngToIco = require('png-to-ico');

const srcDir = path.join(__dirname, '..', 'assets', 'iconset', 'icons', 'png');

if (!fs.existsSync(srcDir)) {
  console.error('❌ Icon source folder not found:', srcDir);
  process.exit(1);
}

let files = fs.readdirSync(srcDir)
  .filter(f => f.toLowerCase().endsWith('.png'))
  .map(f => ({
    path: path.join(srcDir, f),
    size: parseInt(f.match(/\d+/)) || 0
  }))
  .filter(f => f.size <= 256)  // 🐍
  .sort((a, b) => a.size - b.size)
  .map(f => f.path);

if (files.length === 0) {
  console.error('❌ No valid PNGs found below 256x256.');
  process.exit(1);
}

console.log(`🧩 Generating NSIS-safe .ico from ${files.length} PNGs...`);

pngToIco(files)
  .then(buf => {
    const outPath = path.join(__dirname, '..', 'assets', 'icon.ico');
    fs.writeFileSync(outPath, buf);
    console.log('✅ NSIS-safe icon.ico created:', outPath);
  })
  .catch(err => {
    console.error('❌ Failed to generate icon:', err);
    process.exit(1);
  });
 // 🐍🐍🐍🐍🐍🐍🐍🐍🐍🐍