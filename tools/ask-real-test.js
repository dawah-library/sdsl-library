// اختبار حيّ للمساعد العلمي (ق-٤١): متصفح + فهرس data/sx + api/ask.js نفسه + النموذج الحقيقي. يفحص توازن المصادر وشكل الجواب وصحة المراجع والنقول.
// يلزم: GEMINI_API_KEY، وdata/sx مبني (python3 tools/build-sx.py)، وPlaywright. --dry: البحث وحده بلا نموذج. --only 1,3
// --samples [--q "س١|س٢"]: أسئلة «هكذا يجيب المساعد» المعروضة للزائر قبل التسجيل (ق-٧٧)؛ يُطبع كل جواب سطرًا SAMPLE::{json} ومعه نص كل موضع أحال إليه، ليُقابَل قبل حفظه في data/ask-samples.json
"use strict";
const path = require("path"), http = require("http"), fs = require("fs"), R = path.join(__dirname, ".."), DRY = process.argv.includes("--dry"), SMP = process.argv.includes("--samples");
const only = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1].split(",").map(Number) : null;
const CASES = SMP ? (process.argv.includes("--q") ? process.argv[process.argv.indexOf("--q") + 1] : "ما شروط التوبة؟|كيف أبدأ في طلب العلم؟").split("|").map(q => [q.trim(), "brief"]) : DRY && process.argv.includes("--q") ? process.argv[process.argv.indexOf("--q") + 1].split("|").map(q => [q, "generated"]) : [["ما حكم صلاة الوتر؟ وما أدلته؟", "generated"], ["ما حكم صلاة الوتر؟ وما أدلته؟", "brief"], ["ما حكم صلاة الوتر؟ وما أدلته؟", "composed"], ["ما حكم صلاة الوتر؟ وما أدلته؟", "guide"],
  ["ما ضوابط هجر المبتدع؟", "jami"], ["ما ضوابط هجر المبتدع؟", "generated", "dfirst"], ["ما شروط لا إله إلا الله؟", "brief", "turath"], ["أريد مقالات أقرأ فيها عن تربية الأبناء", "generated"]];
process.env.SUPABASE_URL = "https://sb.test"; process.env.SUPABASE_ANON_KEY = "a"; process.env.SUPABASE_SECRET_KEY = "s";
const F = global.fetch, J = o => new Response(JSON.stringify(o), { headers: { "content-type": "application/json" } });
global.fetch = (u, o) => { u = String(u && u.url || u); if (u.includes("sb.test")) return Promise.resolve(u.includes("/auth/") ? J({ id: "t1" }) : u.includes("profiles") ? J([{ role: "admin", perms: [] }]) : J([])); return F(u, o); };
require("../search.js"); const handler = DRY ? null : require("../api/ask.js");
const MIME = { ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".html": "text/html" };
const srv = http.createServer((q, s) => { const f = path.join(R, decodeURIComponent(q.url.split("?")[0]).replace(/\/$/, "/index.html")); if (!f.startsWith(R)) return s.writeHead(403).end();
  fs.stat(f, (e, st) => { if (e || !st.isFile()) return s.writeHead(404).end(); const m = /bytes=(\d+)-(\d+)/.exec(q.headers.range || ""), h = { "content-type": MIME[path.extname(f)] || "application/octet-stream" };
    if (m) { s.writeHead(206, Object.assign(h, { "content-range": `bytes ${m[1]}-${m[2]}/${st.size}` })); fs.createReadStream(f, { start: +m[1], end: Math.min(+m[2], st.size - 1) }).pipe(s); } else { s.writeHead(200, h); fs.createReadStream(f).pipe(s); } }); });
const run = body => new Promise(done => { const out = []; let st = 200; const res = { writeHead(x) { st = x; }, setHeader() { }, write(x) { out.push(x); return true; }, end(x) { if (x) out.push(x); done({ st, b: out.join(""), ct: "application/x-ndjson" }); }, status(x) { st = x; return { json(o) { done({ st, b: JSON.stringify(o), ct: "application/json" }); } }; } };
  handler({ method: "POST", headers: { authorization: "Bearer t" }, body }, res).catch(e => done({ st: 500, b: JSON.stringify({ error: String(e.message) }), ct: "application/json" })); });
(async () => {
  await new Promise(r => srv.listen(8765, r)); const { chromium } = require("playwright"), b = await chromium.launch(); let bad = 0;
  try {
    const p = await b.newPage(); let calls = 0;
    await p.route(u => !u.href.startsWith("http://localhost:8765"), async r => { const m = /raw\.githubusercontent\.com\/[^/]+\/[^/]+\/main\/([^?]+)/.exec(r.request().url()); if (!m) return r.abort();
      const x = await F("http://localhost:8765/" + m[1], { headers: r.request().headers().range ? { range: r.request().headers().range } : {} }).catch(() => null); if (!x || !x.ok) return r.abort();
      const h = { "content-type": x.headers.get("content-type"), "access-control-allow-origin": "*", "access-control-expose-headers": "content-range" }; if (x.headers.get("content-range")) h["content-range"] = x.headers.get("content-range");
      return r.fulfill({ status: x.status, headers: h, body: Buffer.from(await x.arrayBuffer()) }).catch(() => { }); });
    await p.route("**/api/ask", async r => { const body = JSON.parse(r.request().postData()); if (!body.contents) return r.fulfill({ json: { n: 0 } }); calls++; const tr = Date.now(), x = await run(body); console.log("  جولة", calls, ((x.b.match(/"model":"([^"]+)"/) || [])[1] || ""), Date.now() - tr + "ms"); if (x.st !== 200) console.log("  خادم", x.st, x.b.slice(0, 200)); await r.fulfill({ status: x.st, contentType: x.ct, body: x.b }).catch(() => { }); });
    await p.goto("http://localhost:8765/#/ask"); await p.waitForFunction(() => { try { return !!SX.searchBal && lib.books.length > 1000; } catch (e) { return false; } }, null, { timeout: 60000 }); await p.waitForTimeout(4000);
    await p.evaluate(() => { window.__tool = SX.runTool; window.__seen = {}; SX.runTool = async (n, a, s) => { const r = await __tool(n, a, s); (JSON.stringify(r).match(/"ref":"[^"]+"/g) || []).forEach(x => { __seen[x.slice(7, -1)] = 1; }); return r; }; });
    for (let i = 0; i < CASES.length; i++) {
      if (only && !only.includes(i + 1)) continue; const [q, form, src] = CASES[i], t = Date.now(); calls = 0;
      const o = await p.evaluate(async ([q, form, src, DRY]) => {
        const count = refs => refs.reduce((m, r) => { const k = B(r.split(":")[0]); const c = k ? bc(k) : "مجهول"; m[c] = (m[c] || 0) + 1; return m; }, {});
        if (DRY) { const h = await SX.runTool("search_library", { query: q, k: 9 }, { col: src === "turath" ? src : "", bal: src !== "dfirst" }); return { cols: count((Array.isArray(h) ? h : []).map(x => x.ref)), a: (Array.isArray(h) ? h : []).map(x => x.collection + " | " + x.book + " | " + x.text.replace(/\s+/g, " ").slice(0, 90)).join("\n") }; }
        Auth.token = "t"; __seen = {}; localStorage.setItem("askx_o", JSON.stringify({ form, src: src || "auto" })); try { await caches.delete("sdsl-ask-v1"); } catch (e) { }
        let a; const oo = { mode: "ask", col: "", turns: [{ role: "user", content: q }], onText() { }, onStatus() { } }; try { a = await AI.viaServer(oo); } catch (e) { return { err: JSON.stringify(e).slice(0, 300) }; }
        const refs = [...new Set([...a.matchAll(/\[\[([^\]\s]+?:\d+)\]\]/g)].map(x => x[1]))]; const src2 = []; for (const r of refs) { const [id, n] = r.split(":"); let b = B(id); if (!b) continue; try { b = await loadBook(id) || b; } catch (e) { } src2.push({ r, t: b.setTitle || b.title, a: (A(b.authorId) || {}).name || "", l: PL(b, +n - 1) || "", d: b.date || "", x: plain((b.pages || [])[n - 1] || "").slice(0, 4000) }); }
        return { a, src: src2, m: (oo.meta || {}).model || (oo.meta || {}).engine || "", refs: refs.length, cols: count(refs), seen: count(Object.keys(__seen)), ghost: refs.filter(r => !__seen[r]), unq: /تنبيه توثيق/.test(a), cutx: /انقطع الجواب قبل تمامه/.test(a) };
      }, [q, form, src, DRY]);
      if (SMP && !o.err) console.log("SAMPLE::" + JSON.stringify({ q, a: o.a, m: o.m, ghost: o.ghost, unq: o.unq, src: o.src }));
      const s = Math.round((Date.now() - t) / 1000); if (o.err || (o.ghost || []).length || o.unq || o.cutx) bad++;
      console.log(`\n=== ${i + 1}. ${q} | ${form} | ${src || "متوازن"} | ${s} ث، ${calls} جولات`); if (o.err) { console.log("✗", o.err); continue; }
      console.log("مراجع الجواب", JSON.stringify(o.cols), DRY ? "" : `ما عُرض عليه ${JSON.stringify(o.seen)} | مراجع لم تظهر في النتائج: ${o.ghost.length ? o.ghost.join(" ") : "لا"} | نقل غير مطابق: ${o.unq ? "نعم" : "لا"} | ${o.a.length} حرف | ${o.m}${o.cutx ? " | منقطع" : ""}`); console.log(o.a.slice(0, DRY ? 1500 : 5000));
    }
  } finally { await b.close(); srv.close(); }
  console.log("\nالحالات المتعثرة:", bad); process.exit(0);
})();
