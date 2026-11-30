#!/usr/bin/env node
// عرض صفحة كتاب مقروءة: يأخذ spec.json ({html, w, h, states:[{k: فهرس الكلمة|-1, f: ملف الإطار}]}) ويصوّر إطارًا لكل حالة
// بتظليل الكلمة الجارية وشريط السطر الذي هي فيه. الاستعمال: node tools/read-video.js spec.json
// المتصفح: playwright إن وُجد (سير العمل)، وإلا puppeteer-core مع CHROME (التشغيل المحلي).
const fs = require("fs");
async function launch() {
  try { const { chromium } = require("playwright"); const b = await chromium.launch();
    return { b, page: async (w, h) => b.newPage({ viewport: { width: w, height: h } }), shot: (pg, f) => pg.screenshot({ path: f }) }; } catch (e) { }
  const p = require("puppeteer-core"); const b = await p.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox", "--allow-file-access-from-files"], headless: "new" });
  return { b, page: async (w, h) => { const pg = await b.newPage(); await pg.setViewport({ width: w, height: h, deviceScaleFactor: 1 }); return pg; }, shot: (pg, f) => pg.screenshot({ path: f }) };
}
(async () => {
  const S = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
  const L = await launch(), pg = await L.page(S.w, S.h);
  fs.writeFileSync(S.htmlFile, S.html);
  await pg.goto("file://" + S.htmlFile, { waitUntil: "load" }); await pg.evaluate(() => document.fonts.ready); await new Promise(r => setTimeout(r, 400));
  for (const st of S.states) {
    await pg.evaluate(k => { const W = [...document.querySelectorAll("#pg .w")]; W.forEach((e, i) => { e.classList.toggle("cur", i === k); e.classList.toggle("done", i < k); });
      const band = document.getElementById("band"), card = document.getElementById("pg");
      if (k >= 0 && W[k]) { const r = W[k].getBoundingClientRect(), c = card.getBoundingClientRect(); band.style.display = "block"; band.style.top = (r.top - c.top - 4) + "px"; band.style.height = (r.height + 8) + "px"; } else band.style.display = "none"; }, st.k);
    await L.shot(pg, st.f);
  }
  await L.b.close();
})();
