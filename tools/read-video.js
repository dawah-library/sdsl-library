#!/usr/bin/env node
// عرض صفحة كتاب مقروءة: يأخذ spec.json ({html, w, h, states:[{k: فهرس الكلمة|-1, f: ملف الإطار}]}) ويصوّر إطارًا لكل حالة
// بتظليل الكلمة الجارية وشريط السطر الذي هي فيه. الاستعمال: node tools/read-video.js spec.json
const fs = require("fs"), p = require("puppeteer-core");
(async () => {
  const S = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
  const b = await p.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox", "--allow-file-access-from-files"], headless: "new" });
  const pg = await b.newPage(); await pg.setViewport({ width: S.w, height: S.h, deviceScaleFactor: 1 });
  fs.writeFileSync(S.htmlFile, S.html); await pg.goto("file://" + S.htmlFile, { waitUntil: "load" }); await pg.evaluate(() => document.fonts.ready); await new Promise(r => setTimeout(r, 400));
  for (const st of S.states) {
    await pg.evaluate(k => { const W = [...document.querySelectorAll("#pg .w")]; W.forEach((e, i) => { e.classList.toggle("cur", i === k); e.classList.toggle("done", i < k); });
      const band = document.getElementById("band"), card = document.getElementById("pg");
      if (k >= 0 && W[k]) { const r = W[k].getBoundingClientRect(), c = card.getBoundingClientRect(); band.style.display = "block"; band.style.top = (r.top - c.top - 4) + "px"; band.style.height = (r.height + 8) + "px"; } else band.style.display = "none"; }, st.k);
    await pg.screenshot({ path: st.f });
  }
  await b.close();
})();
