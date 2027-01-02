// فحص نظام العزو الموحد (ق-٩٩، docs/azw-policy.md) باللمس على شاشة هاتف: node tools/test-azw.js [مجلد اللقطات]
// يشغّل خادمًا محليًّا بنفسه ثم يغلقه. لكل قسم: ضغطة تفتح نافذة العزو، وضغط مطوّل ينزل إلى الحاشية، ورقمها يعيد إلى النص، والضغط المطوّل عليه يفتح المصدر.
const { chromium, devices } = require("playwright"), { spawn } = require("child_process"), fs = require("fs"), path = require("path"), A = require("assert");
const ROOT = path.join(__dirname, ".."), PORT = +process.env.PORT || 8767, U = `http://localhost:${PORT}/`, shots = process.argv[2];
const PAGES = [["شرح السنة", "#/hadith?t=sharh&r=bukhari:60", ".snb"], ["رحلة التفسير", "#/mushaf?t=rihla&r=1:1", ".snb"], ["الموسوعات", "#/mawsua/fiqh/fiqh-1-1-1", ".mwart"], ["الشبهات", "#/shubuhat/s52", ".shbk"],
  ["الخطب", "#/khutab/k-ed786e46?m=1", ".khtext"], ["دروس البداية", "#/talaea/bidaya?l=b2-tafsir-05", ".bdl"], ["البرامج الدراسية", "#/barnamaj/bidaya?l=b3-aqida-01&s=s0", "#app"], ["صفحة الحديث", "#/hadith/k/bukhari/60", "#app"],
  ["المساعد", "#/ask", ".aismp"], ["شروح المتون (أرقام)", "#/book/fiqhsunna-v01/" + 27, "#rb"], ["تفسير المصحف (أرقام)", "#/mushaf/t/5?k=ibnkathir", "#mtr"]];
(async () => {
  const sv = spawn("python3", ["-m", "http.server", String(PORT)], { cwd: ROOT, stdio: "ignore" }); let br, bad = 0;
  try {
    await new Promise(r => setTimeout(r, 1200)); br = await chromium.launch();
    const cx = await br.newContext({ ...devices["iPhone 13"], serviceWorkers: "block" });
    await cx.route(u => u.hostname !== "localhost", r => { const u = new URL(r.request().url()), m = /^\/dawah-library\/sdsl-library\/main\/(.+)/.exec(u.pathname), f = m && path.join(ROOT, decodeURIComponent(m[1])); return f && fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), contentType: "application/json", headers: { "access-control-allow-origin": "*" } }) : r.abort(); });
    const p = await cx.newPage(), cdp = await cx.newCDPSession(p), errs = []; p.on("pageerror", e => errs.push(e.message));
    const at = async l => { await l.evaluate(e => e.scrollIntoView({ block: "center", behavior: "instant" })); await p.waitForTimeout(150); const b = await l.boundingBox(); return { x: b.x + Math.min(b.width, 24) / 2 + (b.width > 24 ? b.width - 24 : 0), y: b.y + Math.min(b.height / 2, 16) }; };
    const press = async (l, ms) => { const q = await at(l); await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [q] }); await p.waitForTimeout(ms); await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await p.waitForTimeout(ms > 400 ? 900 : 350); };
    const inView = s => p.evaluate(q => { const e = document.querySelector(q); if (!e) return false; const r = e.getBoundingClientRect(); return r.height > 0 && r.top < innerHeight && r.bottom > 0; }, s);
    const shot = n => shots && p.screenshot({ path: path.join(shots, n + ".png"), scale: "css" });
    const only = process.env.ONLY;
    for (const [name, url, box] of PAGES) { if (only && !only.split(",").some(o => name.includes(o))) continue; try {
      errs.length = 0; await p.goto("about:blank"); await p.goto(U + url); const M = p.locator(`${box} [data-az]`); await M.first().waitFor({ state: "attached", timeout: 15000 }); await p.waitForTimeout(1200);
      await p.evaluate(b => document.querySelectorAll(b + " details").forEach(d => d.open = true), box); await p.waitForTimeout(300);
      const vis = p.locator(`${box} [data-az]:visible`), n = await vis.count(); A.ok(n, "لا علامات ظاهرة"); const m = vis.nth(Math.min(1, n - 1)), id = (await m.getAttribute("data-az")).split(" ")[0], sel = "#" + id, cite = await m.getAttribute("data-cite");
      const bare = await p.evaluate(b => [...document.querySelectorAll(b + " [data-az]")].filter(x => x.dataset.az.split(" ").some(i => !document.getElementById(i))).length, box); A.equal(bare, 0, "علامات بلا مدخل في الحاشية: " + bare);
      await press(m, 60); A.ok(await p.locator(cite ? "#shbmod" : ".cpop .azp").first().isVisible(), "الضغطة تفتح النافذة"); await p.waitForTimeout(400); await shot(name + "-نافذة");
      await press(p.locator("[data-azgo]:visible").first(), 60); await p.waitForTimeout(900); A.equal(await p.locator(".cpop,#shbmod").count(), 0, "تُغلق النافذة عند النزول"); A.ok(await inView(sel), "زر النافذة ينزل إلى الحاشية");
      await press(m, 700); A.equal(await p.locator(".cpop,#shbmod").count(), 0, "الضغط المطوّل لا يفتح النافذة"); A.ok(await inView(sel), "الضغط المطوّل ينزل إلى الحاشية"); await shot(name + "-حاشية");
      await press(p.locator(sel + " .azb"), 60); await m.evaluate(e => new Promise((ok, no) => { let k = 0; const t = setInterval(() => { const r = e.getBoundingClientRect(); if (r.top > 0 && r.bottom < innerHeight) { clearInterval(t); ok(); } else if (++k > 50) { clearInterval(t); no(Error("الرقم لا يعيد إلى النص")); } }, 100); }));
      let opened = "—"; if (await p.locator(sel + ' .azt a[href^="#/book/"]').count()) { const h = await p.locator(sel + " .azt a").first().getAttribute("href"); await press(p.locator(sel + " .azb"), 700); opened = await p.evaluate(() => decodeURIComponent(location.pathname + location.hash)); A.ok(opened.includes(h.slice(1).split("?")[0]), "الضغط المطوّل على الرقم يفتح المصدر: " + opened + " ≠ " + h); }
      A.ok(!errs.length, "أخطاء: " + errs.join(" | ")); console.log(`✓ ${name}: ${n} علامة، وفُتح ${opened}`);
    } catch (e) { bad++; await shot("خطأ-" + name); console.log(`✗ ${name}: ${String(e.message).split("\n")[0]}`, errs.slice(0, 2)); } }
    if (!only || only.includes("التعليق")) try { // التعليق في كتاب: رقم في المتن، ونافذة، ونزول إلى الحاشية، وعودة
      await p.goto("about:blank"); await p.goto(U + "#/book/pf2a3a079/6"); const m = p.locator(".cbn[data-fn]").first(); await m.waitFor({ timeout: 15000 }); await p.waitForTimeout(3000); await press(m, 60); A.ok(await p.locator(".cpop").isVisible(), "نافذة التعليق"); await shot("كتاب-تعليق");
      await press(p.locator("[data-azfn]"), 60); await p.waitForTimeout(700); A.ok(await inView(".fnb .fnbk"), "زر الحاشية"); await press(m, 700); A.equal(await p.locator(".cpop").count(), 0); A.ok(await inView(".fnb .fnbk"), "الضغط المطوّل");
      await press(p.locator(".fnb .fnbk").first(), 60); await p.waitForTimeout(700); A.ok(await inView(".cbn[data-fn]"), "العودة إلى المتن"); console.log("✓ تعليق الكتاب برقمه"); } catch (e) { bad++; await shot("خطأ-كتاب"); console.log("✗ الكتاب: " + e.message.split("\n")[0]); }
  } finally { if (br) await br.close(); sv.kill(); }
  process.exit(bad ? 1 : 0);
})();
