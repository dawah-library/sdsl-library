// اختبار حيّ (ق-٥٩): هل يقرأ المساعد صورة صفحة كتاب لم يكتمل تدقيق نصه؟ رابط الصورة الموقَّع من الموقع ← api/ask ← النموذج الحقيقي. طلب واحد لكل صفحة.
// يلزم: GEMINI_API_KEY. التشغيل: node tools/ask-page-test.js [كتاب:صفحة ...]، أو ask-gold.yml mode=page
"use strict";
const fs = require("fs"), path = require("path"), R = path.join(__dirname, ".."); process.chdir(R);
process.env.SUPABASE_URL = "https://sb.test"; process.env.SUPABASE_ANON_KEY = "a"; process.env.SUPABASE_SECRET_KEY = "s"; delete process.env.GROQ_API_KEY;
const F = global.fetch, J = o => new Response(JSON.stringify(o), { headers: { "content-type": "application/json" } });
global.fetch = (u, o) => { u = String(u && u.url || u); if (u.includes("sb.test")) return Promise.resolve(u.includes("/auth/") ? J({ id: "t1" }) : u.includes("profiles") ? J([{ role: "member", perms: [] }]) : J([])); return F(u, o); };
require("../search.js"); const ask = require("../api/ask.js");
const run = (h, req) => new Promise(done => { const out = []; const res = { setHeader() { }, writeHead(x) { res.statusCode = x; }, write(x) { out.push(x); return true; }, end(x) { if (x) out.push(x); done({ st: res.statusCode, b: out.join("") }); }, status(x) { res.statusCode = x; return { json: o => res.end(JSON.stringify(o)) }; } }; Promise.resolve(h(req, res)).catch(e => done({ st: 500, b: String(e.message) })); });
(async () => {
  let bad = 0; const refs = process.argv.slice(2).filter(x => /:/.test(x)); if (!refs.length) refs.push("p4f6e01ac:20", "p103dc12a:60");
  const cat = JSON.parse(fs.readFileSync("data/catalog.json", "utf8")).books;
  for (const ref of refs) {
    const [id, p] = ref.split(":"), b = cat.find(x => x.id === id), d = JSON.parse(fs.readFileSync("data/books/" + id + ".json", "utf8")), n = d.pmap && d.pmap[p - 1] || +p;
    const g = await F("https://dawahlibrary.org/api/pages?b=" + id + "&from=" + n + "&n=1", { headers: { "user-agent": "Mozilla/5.0" } }).then(r => r.text()).catch(e => String(e)); let u = ""; try { u = JSON.parse(g).urls[n]; } catch (e) { }
    if (!u) { console.log("✗ لا رابط", ref, g.slice(0, 200)); bad++; continue; }
    { const x = new URL(u); process.env.R2_ACCOUNT_ID = x.host.split(".")[0]; process.env.R2_BUCKET = x.pathname.split("/")[1]; }
    const contents = [{ role: "user", parts: [{ text: "انقل لي أول ثلاث جمل من متن الصفحة " + ref + " من كتاب «" + b.title + "» بحروفها، ثم اذكر معناها في سطر." }] }, { role: "model", parts: [{ text: "أقرأ الصفحة." }] }, { role: "user", parts: [{ text: "النص الآلي للصفحة: " + d.pages[p - 1].slice(0, 3000) }, { pimg: { u, ref } }] }];
    const r = await run(ask, { method: "POST", headers: { authorization: "Bearer t" }, body: { v: 2, mode: "ask", engine: "gemini", contents, round: 1, last: true } });
    const ev = r.b.split("\n").filter(Boolean).map(l => { try { return JSON.parse(l); } catch (e) { return {}; } }), a = ev.reduce((x, e) => e.t === "text" ? x + e.v : e.t === "replace" ? e.v : x, "");
    console.log("==== " + ref + " (صورة " + n + ") حالة " + r.st + " " + ((ev.find(e => e.model) || {}).model || "") + "\n-- النص الآلي: " + d.pages[p - 1].slice(0, 400) + "\n-- الجواب: " + a.slice(0, 1500)); const er = ev.find(e => e.t === "error"); if (er || !a) { bad++; console.log("✗", JSON.stringify(er || r.b.slice(0, 300))); }
  }
  process.exit(bad ? 1 : 0);
})();
