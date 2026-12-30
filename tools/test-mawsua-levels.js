// فحص مستويات القراءة وخريطة الباب في الموسوعات كلها (ق-٦٧): node tools/test-mawsua-levels.js [مجلد اللقطات]
// يشغّل خادمًا محليًّا بنفسه ثم يغلقه. يفتح مادة من كل موسوعة، ومواد مختارة من الفقه.
const { chromium } = require("playwright"), { spawn } = require("child_process"), fs = require("fs"), path = require("path"), A = require("assert");
const ROOT = path.join(__dirname, ".."), PORT = 8766, U = `http://localhost:${PORT}/`, shots = process.argv[2];
const J = p => JSON.parse(fs.readFileSync(path.join(ROOT, p)));
(async () => {
  const sv = spawn("python3", ["-m", "http.server", String(PORT)], { cwd: ROOT, stdio: "ignore" }); let br, bad = 0, n = 0;
  try {
    await new Promise(r => setTimeout(r, 1200)); br = await chromium.launch();
    const ctx = await br.newContext({ viewport: { width: 1200, height: 900 }, serviceWorkers: "block" });
    await ctx.route(u => u.hostname !== "localhost", r => r.abort());
    // المواد غير المعتمدة تُفحص هنا كأنها معتمدة (في المتصفح وحده، ولا يتغير ملف)، ليشمل الفحص الموسوعات كلها
    await ctx.route(/data\/mawsua\/\w+\/(_tree|e\/[^.]+)\.json/, async r => { const f = path.join(ROOT, decodeURIComponent(new URL(r.request().url()).pathname)); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: "" });
      const o = JSON.parse(fs.readFileSync(f)); if (o.b) o.b.forEach(b => b.f.forEach(x => x.m.forEach(m => { if (m.e) m.ok = 1; }))); else o.ok = 1; return r.fulfill({ json: o }); });
    const jobs = [];
    for (const k of fs.readdirSync(path.join(ROOT, "data/mawsua")).filter(k => fs.existsSync(path.join(ROOT, "data/mawsua", k, "_tree.json")))) {
      const L = J(`data/mawsua/${k}/_tree.json`).b.flatMap(b => b.f.flatMap(f => f.m)).filter(m => m.e);
      const has = L.filter(m => fs.existsSync(path.join(ROOT, `data/mawsua/${k}/e/${m.id}.json`)));
      for (const m of k === "fiqh" ? [has[0], has[has.length >> 1], has[has.length - 1]] : [has[0], has[has.length - 1]].slice(0, has.length)) jobs.push([k, m.id]);
    }
    const run = async () => { const p = await ctx.newPage(), errs = []; p.on("pageerror", e => errs.push(e.message));
      for (let j; j = jobs.shift();) { const [k, id] = j; try {
        errs.length = 0; await p.goto("about:blank"); await p.goto(U + `#/mawsua/${k}/${id}`); await p.waitForSelector(".mwart h2", { timeout: 25000 }); await p.waitForSelector(".lsnb,[data-lsn]", { timeout: 1500 }).catch(() => {}); await p.waitForTimeout(150);
        const st = () => p.evaluate(() => { const a = document.querySelector(".mwart"), vis = q => [...a.querySelectorAll(q)].filter(e => e.getClientRects().length).length;
          return { lv: a.dataset.mwlv, btn: [...a.querySelectorAll('[data-mw="lv"]')].map(b => b.dataset.v).join(""), len: a.innerText.replace(/🔊 استمع|🖨[^\n]*/g, "").replace(/\s+/g, " ").trim().length, m: vis('[data-mwl="m"]'), a: vis('[data-mwl="a"]'), src: vis(".mwsrc"), note: vis(".mwlvn") }; });
        const full = await st(); let line = `${k}/${id} [${full.btn || "بلا أزرار"}] ${full.len}`;
        if (k === "talaea") A.equal(full.btn, "", "الطلائع بلا مستويات"); else A.equal(full.lv, "a", "الأصل المادة كاملة");
        A.equal(full.note, 0); let last = full.len;
        for (const v of ["m", "b"]) if (full.btn.includes(v)) { await p.click(`[data-mw="lv"][data-v="${v}"]`); const s = await st(); line += ` ← ${v} ${s.len}`;
          A.ok(s.len < last, "المستوى الأدنى أقصر"); last = s.len; A.equal(s.a, 0); A.equal(s.src, 1, "المصادر باقية"); if (v === "b") { A.equal(s.m, 0); A.equal(s.note, 1); } }
        if (full.btn.includes("b")) { await p.click('[data-mw="lvup"]'); A.notEqual((await st()).lv, "b"); }
        if (full.btn) { await p.click('[data-mw="lv"][data-v="a"]'); A.equal((await st()).len, full.len, "العودة إلى الكامل بلا نقص"); }
        await p.click(".mwart .mwmapd summary"); A.equal(await p.locator(".mwart .mwmm.cur").count(), 1, "المسألة معلَّمة في الخريطة");
        A.ok(!errs.length, "أخطاء: " + errs.join(" | ")); n++; console.log("✓ " + line);
      } catch (e) { bad++; console.log(`✗ ${k}/${id}: ${String(e.message).split("\n")[0]}`); } } await p.close(); };
    await run(); // صفحة واحدة: الاختيار محفوظ على الجهاز ومشترك بين الصفحات
    const p = await ctx.newPage(); // الحفظ بين الموسوعات، والرابط بمستوى، وخريطة الباب في صفحة الموسوعة
    await p.goto(U + "#/mawsua/fiqh"); await p.waitForSelector(".mwtree"); await p.evaluate(() => localStorage.setItem("mw_lv", "b"));
    await p.click(".mwtree details[open] > .mwmapd > summary"); await p.waitForSelector(".mwtree .mwmap");
    const b0 = J("data/mawsua/fiqh/_tree.json").b[0]; A.equal(await p.locator(".mwtree .mwmm").count(), b0.f.reduce((a, f) => a + f.m.length, 0)); console.log("✓ خريطة الباب كاملة المسائل");
    if (shots) { fs.mkdirSync(shots, { recursive: true }); await p.locator(".mwtree .mwmap").first().scrollIntoViewIfNeeded(); await p.screenshot({ path: shots + "/map-desktop.png" }); }
    const ids = { fiqh: null, aqeeda: null, tarikh: null, tafsir: null };
    for (const k in ids) { const m = J(`data/mawsua/${k}/_tree.json`).b.flatMap(b => b.f.flatMap(f => f.m)).filter(m => m.e && (J(`data/mawsua/${k}/e/${m.id}.json`).fq || {}).aqwal)[1];
      await p.setViewportSize(k === "aqeeda" || k === "fiqh" ? { width: 390, height: 844 } : { width: 1200, height: 900 });
      await p.goto("about:blank"); await p.goto(U + `#/mawsua/${k}/${m.id}`); await p.waitForSelector(".mwart h2"); await p.waitForTimeout(300);
      const o = await p.evaluate(() => [document.querySelector(".mwart").dataset.mwlv, document.documentElement.scrollWidth - innerWidth]); console.log(`${k}: المستوى المحفوظ ${o[0]}، التجاوز الأفقي ${o[1]}`); A.ok(o[1] <= 1, "تجاوز أفقي");
      if (shots) { await p.locator(".mwart h2").first().evaluate(e => scrollTo(0, e.getBoundingClientRect().top + scrollY - 90)); await p.screenshot({ path: `${shots}/${k}.png` });
        if (k === "aqeeda") { await p.click(".mwart .mwmapd summary"); await p.locator(".mwart .mwmap").evaluate(e => scrollTo(0, e.getBoundingClientRect().top + scrollY - 90)); await p.screenshot({ path: shots + "/map-mobile.png" }); } } }
  } catch (e) { bad++; console.log("✗ " + e.message); } finally { if (br) await br.close(); sv.kill(); }
  console.log(`نجح ${n}، وتعثر ${bad}`); process.exit(bad ? 1 : 0);
})();
