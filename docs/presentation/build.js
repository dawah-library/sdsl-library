// يبني العرض التعريفي PDF (صفحات أفقية ١٦٠٠×٩٠٠) ولقطات معاينة: node docs/presentation/build.js [--png]
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');
const ROOT = path.resolve(__dirname, '../..');
(async () => {
  const srv = spawn('python3', ['-m', 'http.server', '8766'], { cwd: ROOT, stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 1200));
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
    await p.goto('http://localhost:8766/docs/presentation/deck.html', { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready);
    await p.pdf({ path: path.join(__dirname, 'dawah-library-presentation.pdf'), width: '1600px', height: '900px', printBackground: true, preferCSSPageSize: true });
    if (process.argv.includes('--png')) {
      const out = process.argv[process.argv.indexOf('--png') + 1] || '/tmp';
      await p.emulateMedia({ media: 'print' });
      const n = await p.$$eval('section.s', s => s.length);
      for (let i = 0; i < n; i++) { const el = (await p.$$('section.s'))[i]; await el.screenshot({ path: `${out}/slide-${String(i + 1).padStart(2, '0')}.png` }); }
    }
    console.log('ok');
  } finally { await b.close(); srv.kill(); }
})();
