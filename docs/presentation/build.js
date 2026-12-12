// يبني العرض التعريفي PDF: الأفقي ١٦٠٠×٩٠٠، و--mobile نسخة الهاتف الطولية ٩٠٠×١٦٠٠؛ و--png <مجلد> لقطات معاينة
// node docs/presentation/build.js [--mobile] [--png <dir>]
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const M = process.argv.includes('--mobile');
const [W, Hh] = M ? [900, 1600] : [1600, 900];
(async () => {
  const srv = spawn('python3', ['-m', 'http.server', '8766'], { cwd: ROOT, stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 1200));
  const b = await chromium.launch();
  try {
    const p = await b.newPage({ viewport: { width: W, height: Hh } });
    await p.goto('http://localhost:8766/docs/presentation/' + (M ? 'deck-m.html' : 'deck.html'), { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.ready);
    await p.pdf({ path: path.join(__dirname, M ? 'dawah-library-presentation-mobile.pdf' : 'dawah-library-presentation.pdf'), width: W + 'px', height: Hh + 'px', printBackground: true, preferCSSPageSize: true });
    if (process.argv.includes('--png')) {
      const out = process.argv[process.argv.indexOf('--png') + 1] || '/tmp';
      await p.emulateMedia({ media: 'print' });
      const n = await p.$$eval('section.s', s => s.length);
      for (let i = 0; i < n; i++) { const el = (await p.$$('section.s'))[i]; await el.screenshot({ path: `${out}/slide-${String(i + 1).padStart(2, '0')}.png` }); }
    }
    console.log('ok');
  } finally { await b.close(); srv.kill(); }
})();
