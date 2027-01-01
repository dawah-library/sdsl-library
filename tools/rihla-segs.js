// مقاطع القراءة في رحلة التفسير كما يقطّعها الموقع نفسه (LISTEN.segs): {المقطع: {مفتاح النص: النص المشكول}} للأركان المسجَّلة وحدها — tools/voice-auto.py
// node tools/rihla-segs.js <ملف الخرج> 1:1 78:17 …   (يحتاج playwright)
const { chromium } = require('playwright'), { spawn } = require('child_process'), fs = require('fs'), [out, ...ids] = process.argv.slice(2), P = 8917;
(async () => {
  const s = spawn('python3', ['-m', 'http.server', String(P)], { stdio: 'ignore' }), O = {}; await new Promise(r => setTimeout(r, 1200)); const b = await chromium.launch();
  const SEC = JSON.parse(fs.readFileSync('data/tafsir/audio.json', 'utf8')).sec;
  for (const id of ids) try {
    const p = await (await b.newContext({ serviceWorkers: 'block', viewport: { width: 430, height: 930 } })).newPage();
    await p.route('**/raw.githubusercontent.com/**', r => { const m = r.request().url().match(/main\/(data\/[^?]+)/), f = m && decodeURIComponent(m[1]); return f && fs.existsSync(f) ? r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(f) }) : r.continue(); });
    await p.goto(`http://localhost:${P}/#/mushaf?t=rihla&r=${id}`); await p.waitForSelector('.snb .sns', { state: 'attached', timeout: 60000 }); await p.waitForTimeout(3000);
    O[id] = await p.evaluate(async SEC => { const R = {}; document.querySelectorAll('.snb .sns').forEach(d => d.open = true);
      for (const d of document.querySelectorAll('.snb .sns')) if (SEC.includes(d.dataset.k)) for (const e of LISTEN.from(d, 'p, li, dl > div')) for (const g of await LISTEN.segs(e)) if (!g.q && g.k) R[g.k] = g.t; return R; }, SEC);
    await p.close();
  } catch (e) { console.log(id, e.message.slice(0, 200)); }
  fs.writeFileSync(out, JSON.stringify(O)); await b.close(); s.kill();
})();
