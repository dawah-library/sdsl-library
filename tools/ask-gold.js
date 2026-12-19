#!/usr/bin/env node
// اختبار دقة المساعد العلمي بأسئلة معروفة الإجابة (خطة ١٣ ديسمبر ٢٠٢٦، المرحلة الثالثة، البند الأخير)،
// مكمّل لـ tools/ask-eval.js (استرجاع ١٠٠ فتوى على الفهرس data/sx ليلًا): هذا يركّز على الكتب المصورة وجودة نصها، ويقيس الجواب نفسه أيضًا.
// «إعداد قائمة أسئلة معروفة الإجابة من كتب المكتبة، ومقارنة إجابات المساعد بها قبل تحسين النصوص وبعده».
//
// المجموعة الذهبية: أسئلة الاختبارات المراجَعة (data/quizzes، rev=1) ولكل سؤال جوابه الصحيح وصفحته في الكتاب،
// تُختار مرة واحدة وتُحفظ في data/qa/ask-eval/gold.json فتبقى هي نفسها في كل قياس لاحق.
//
// القياسان:
//  retrieval (بلا مفتاح ولا تكلفة، الافتراضي): هل يجد البحث نفسه الذي يستعمله المساعد (search.js) صفحةَ الجواب؟
//     - lib@8: الصفحة الصحيحة في أول ٨ نتائج عند البحث في مكتبة الدعوة كلها.
//     - book@3: الصفحة الصحيحة في أول ٣ نتائج عند البحث في الكتاب وحده (أشد تأثرًا بأخطاء التحويل الضوئي).
//  model (--model، يحتاج GEMINI_API_KEY): المساعد بموجّهه وأدواته يجيب السؤال بخياراته؛ يُقاس اختيار الجواب الصحيح،
//     وإحالته إلى صفحة الجواب (±١). نماذج Gemini المجانية؛ لا يستعمل Claude.
//
// الاستعمال: node tools/ask-gold.js [--model] [--brain on|off] [--limit 40] [--minutes 55] [--per 15] [--books id1,id2] [--regold]
//   --brain: مع «الذاكرة العلمية» (recall_knowledge من data/brain، كما في الموقع) أو بدونها، لقياس فائدة «العقل المتعلّم» (طلب المدير ١٩ ديسمبر).
//   --limit: عينة ثابتة موزعة على الكتب (لا تتغير بين القياسين)؛ --minutes: حد زمني يُحفظ عنده ما تم بدل أن يُلغى التشغيل كله (أُلغي قياس ١٣ ديسمبر عند ١٢٠ دقيقة).
// المخرجات: data/qa/ask-eval/<التاريخ>-<القياس>.json وسطر في docs/ask-gold.md (جدول المقارنة عبر الزمن).
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), D = path.join(ROOT, "data"), OUT = path.join(D, "qa", "ask-eval");
require(path.join(ROOT, "search.js")); const S = globalThis.SDSLSearch;
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i < 0 ? d : (process.argv[i + 1] && !process.argv[i + 1].startsWith("--") ? process.argv[i + 1] : true); };
const jl = (p, d) => { try { return JSON.parse(fs.readFileSync(p, "utf8")); } catch (e) { return d; } };

// اختيار حتمي (بذرة ثابتة) لعدد من أسئلة كل كتاب، موزعة على مستويات الصعوبة
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function buildGold(per, only) {
  const out = [];
  for (const f of fs.readdirSync(path.join(D, "quizzes")).filter(f => f.endsWith(".json")).sort()) {
    const d = jl(path.join(D, "quizzes", f), {}), qs = (d.qs || []).filter(q => q.type === "mcq" && q.rev && q.ok !== false && q.p && Array.isArray(q.opts) && q.opts.includes(q.a));
    if (!qs.length || (only && !only.includes(d.b))) continue;
    const r = rng([...d.b].reduce((a, c) => a * 31 + c.charCodeAt(0), 7)), pool = qs.slice().sort(() => r() - 0.5);
    pool.slice(0, per).forEach(q => out.push({ b: d.b, id: q.id, lvl: q.lvl, q: q.q, opts: q.opts, a: q.a, p: q.p }));
  }
  return out;
}
function loadLib(extra) {
  const cat = jl(path.join(D, "catalog.json"), {}), books = [];
  for (const b of (cat.books || []).filter(b => (b.col !== "turath" || extra.has(b.id)) && !b.demo)) {
    const t = jl(path.join(D, "books", b.id + ".json")) || jl(path.join(ROOT, "vols", b.id + ".json"));
    if (t && Array.isArray(t.pages)) books.push(Object.assign({}, b, { pages: t.pages, toc: t.toc, pl: t.pl }));
  }
  return { books, authors: cat.authors || [] };
}
const near = (ref, b, p, w) => { const m = /^(.+):(\d+)$/.exec(ref || ""); return !!m && m[1] === b && Math.abs(+m[2] - p) <= w; };

async function retrieval(gold, lib) {
  const rows = gold.map(g => {
    const q = g.q.replace(/[«»"]/g, " ");
    const col = (lib.books.find(b => b.id === g.b) || {}).col === "turath" ? "turath" : "dawah";  // كتب المكتبة العامة: يُبحث في قسمها (المحمَّل منه كتب الأسئلة وحدها)
    const all = S.search(lib, q, { col, k: 8 }).map(h => h.ref), one = S.search(lib, q, { bookId: g.b, k: 3 }).map(h => h.ref);
    return { b: g.b, id: g.id, lib8: all.some(r => near(r, g.b, g.p, 0)), book3: one.some(r => near(r, g.b, g.p, 0)) };
  });
  return rows;
}

// ---------- القياس بالنموذج: حلقة الأدوات نفسها التي في api/ask.js (Gemini)، والأدوات تُنفَّذ محليًّا ----------
async function gemini(body) {
  const key = process.env.GEMINI_API_KEY; if (!key) throw new Error("GEMINI_API_KEY غير مضبوط");
  for (const m of [process.env.GEMINI_MODEL, "gemini-flash-latest", "gemini-flash-lite-latest"].filter(Boolean)) {
    for (let t = 0; t < 3; t++) {
      const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + m + ":generateContent", { method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": key }, body: JSON.stringify(body) }).catch(() => null);
      if (r && r.ok) return r.json();
      if (r && r.status === 429) { await new Promise(ok => setTimeout(ok, 20000)); continue; }
      break;
    }
  }
  throw new Error("تعذر الاتصال بـ Gemini");
}
// الذاكرة العلمية محليًّا: مطابقة recall في askx.js (البطاقات وفهرسها من data/brain)
const crc = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return s => { let c = 0xFFFFFFFF; for (const b of Buffer.from(s, "utf8")) c = t[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }; })();
const P3 = /^[وفبلك](?=...)/, BR = path.join(D, "brain"), BRC = { ix: new Map(), sh: new Map() };
function recallLocal(lib, input) {
  const M = jl(path.join(BR, "_meta.json"), null); if (!M || !M.cards) return { note: "الذاكرة العلمية قيد البناء؛ استعمل search_library." };
  const ts = []; S.terms(String(input.query || "")).forEach(t => { ts.push(t); const v = t.replace(P3, ""); if (v !== t) ts.push(v); });
  const sc = new Map();
  for (const t of new Set(ts)) { const n = crc(t) % (M.ixn || 128); if (!BRC.ix.has(n)) BRC.ix.set(n, jl(path.join(BR, "ix", n + ".json"), {}));
    const post = BRC.ix.get(n)[t] || [], w = 1 / (1 + post.length / 50); post.forEach(i => sc.set(i, (sc.get(i) || 0) + w)); }
  const top = [...sc.entries()].sort((a, b) => b[1] - a[1]).slice(0, Math.min(8, +input.k || 6)).map(x => x[0]);
  if (!top.length) return { note: "لا شيء في الذاكرة العلمية لهذا؛ ابحث في النصوص بـ search_library." };
  const per = M.per || 500, out = [];
  for (const i of top) { const s = Math.floor(i / per); if (!BRC.sh.has(s)) BRC.sh.set(s, jl(path.join(BR, "cards", s + ".json"), [])); const c = BRC.sh.get(s)[i % per]; if (!c || (c.rv && c.rv.ok === 0)) continue;
    const b = lib.books.find(x => x.id === String(c.r || "").split(":")[0]);
    out.push({ question: c.q, answer: c.a, quote: c.s || undefined, ref: c.r, refs: c.rs, source: b ? b.title : undefined, kind: c.k === "faq" ? "سؤال متكرر أجيب سابقًا واستحسنه الأعضاء" : c.k, topic: c.t }); }
  return { cards: out, note: "خلاصات من قراءة المساعد السابقة للمكتبة: ابدأ بها لتوجيه البحث، ثم اقرأ المرجع بـ get_page وانقل من نصه لا من الخلاصة، ولا تعتمد بطاقة لم تتحقق من نصها." };
}
async function modelRun(gold, lib, brain, until) {
  const AG = require(path.join(ROOT, "lib", "ask-guard.js"));
  const tools = [{ functionDeclarations: S.TOOLS.filter(t => !(brain ? [] : ["recall_knowledge"]).concat(["quran_ayah", "find_ayah", "hadith_lookup", "word_meaning", "person_bio"]).includes(t.name)).map(t => ({ name: t.name, description: t.description, parameters: t.input_schema && Object.keys(t.input_schema.properties || {}).length ? JSON.parse(JSON.stringify(t.input_schema, (k, v) => Array.isArray(v) && k === "enum" ? v.filter(x => x !== "") : v)) : undefined })) }];
  const system = AG.wrapSystem((brain ? S.SYSTEM : S.SYSTEM.split("\n").filter(l => !l.startsWith("2ب.")).join("\n").replace(/وrecall_knowledge/g, "")) + "\n\nالمهمة: " + S.MODES.ask + "\nنطاق البحث: مكتبة الدعوة السلفية كاملة فقط.\nفي آخر جوابك سطر مستقل بالصيغة: الاختيار: <رقم الخيار الصحيح>");
  const rows = [];
  for (const g of gold) {
    if (Date.now() > until) { console.log("\nبلغ الحد الزمني: يُحفظ ما تم (" + rows.length + " من " + gold.length + ")"); break; }
    const q = g.q + "\n" + g.opts.map((o, i) => (i + 1) + ") " + o).join("\n") + "\nابحث في المكتبة ثم اختر الجواب الصحيح مع الإحالة.";
    const contents = [{ role: "user", parts: [{ text: q }] }]; let text = "";
    try {
      for (let round = 0; round < 5; round++) {
        const j = await gemini({ systemInstruction: { parts: [{ text: system }] }, contents, tools: round < 4 ? tools : undefined, generationConfig: { temperature: 0.2, maxOutputTokens: 3000 } });
        const parts = (((j.candidates || [])[0] || {}).content || {}).parts || [];
        const calls = parts.filter(p => p.functionCall);
        if (!calls.length) { text = parts.filter(p => p.text && !p.thought).map(p => p.text).join(""); break; }
        contents.push({ role: "model", parts });
        contents.push({ role: "user", parts: calls.map(c => { let res; try { res = c.functionCall.name === "recall_knowledge" ? recallLocal(lib, c.functionCall.args || {}) : S.runTool(lib, c.functionCall.name, c.functionCall.args || {}, { col: "dawah" }); } catch (e) { res = { error: e.message }; } return { functionResponse: { name: c.functionCall.name, response: { result: res } } }; }) });
      }
    } catch (e) { text = ""; }
    const m = /الاختيار\s*[:：]\s*([0-9٠-٩])/.exec(text), pick = m ? +String(m[1]).replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)) : 0;
    const refs = [...text.matchAll(/\[\[([^\]]+)\]\]/g)].map(x => x[1]);
    rows.push({ b: g.b, id: g.id, right: g.opts[pick - 1] === g.a, cited: refs.some(r => near(r, g.b, g.p, 1)), answered: !!text });
    process.stdout.write(rows[rows.length - 1].right ? "✓" : "✗");
  }
  process.stdout.write("\n");
  return rows;
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const gp = path.join(OUT, "gold.json"), only = typeof arg("books") === "string" ? arg("books").split(",") : null;
  let gold = jl(gp, null);
  if (!gold || arg("regold")) { gold = { date: new Date().toISOString().slice(0, 10), note: "أسئلة ثابتة للمقارنة قبل تحسين النصوص وبعده (tools/ask-gold.js)", items: buildGold(+arg("per", 15), only) }; fs.writeFileSync(gp, JSON.stringify(gold, null, 0)); }
  let items = only ? gold.items.filter(g => only.includes(g.b)) : gold.items;
  const lim = +arg("limit", 0); if (lim > 0 && lim < items.length) { const st = items.length / lim; items = Array.from({ length: lim }, (_, i) => items[Math.floor(i * st)]); }  // عينة ثابتة موزعة على الكتب
  const brain = String(arg("brain", "on")) !== "off", until = Date.now() + (+arg("minutes", 100)) * 60e3;
  const lib = loadLib(new Set(items.map(g => g.b))), mode = arg("model") ? (brain ? "model" : "model-nobrain") : "retrieval";
  const rows = mode !== "retrieval" ? await modelRun(items, lib, brain, until) : await retrieval(items, lib);
  const pct = (f) => rows.length ? Math.round(rows.filter(f).length / rows.length * 1000) / 10 : 0;
  const by = {}; rows.forEach(r => { (by[r.b] = by[r.b] || []).push(r); });
  const cls = (jl(path.join(D, "qa", "source-class.json"), {}).books) || {};
  const perBook = Object.entries(by).map(([b, rs]) => {
    const f = k => Math.round(rs.filter(r => r[k]).length / rs.length * 100);
    return mode !== "retrieval" ? { b, n: rs.length, c: (cls[b] || {}).c || "", right: f("right"), cited: f("cited") } : { b, n: rs.length, c: (cls[b] || {}).c || "", lib8: f("lib8"), book3: f("book3") };
  });
  const sum = mode !== "retrieval" ? { right: pct(r => r.right), cited: pct(r => r.cited) } : { lib8: pct(r => r.lib8), book3: pct(r => r.book3) };
  const day = new Date().toISOString().slice(0, 10), res = { date: day, mode, n: rows.length, sum, perBook, rows };
  fs.writeFileSync(path.join(OUT, day + "-" + mode + ".json"), JSON.stringify(res));
  const md = path.join(ROOT, "docs", "ask-gold.md");
  let doc = fs.existsSync(md) ? fs.readFileSync(md, "utf8") : "# اختبار دقة المساعد العلمي\n\n> يولّده `tools/ask-gold.js`. الأسئلة ثابتة في `data/qa/ask-eval/gold.json` (من أسئلة الاختبارات المراجَعة ولكل منها صفحة جوابه). يُعاد القياس بعد كل تحسين للنصوص ويُقارن بالسطر الأول.\n> retrieval: lib@8 الصفحة الصحيحة في أول ٨ نتائج من مكتبة الدعوة كلها، book@3 في أول ٣ من الكتاب نفسه. model: اختيار الجواب الصحيح، والإحالة إلى صفحته.\n\n| التاريخ | القياس | الأسئلة | النتيجة | تفصيل الكتب |\n|---|---|---|---|---|\n";
  const detail = perBook.map(p => p.b + (p.c ? " (" + p.c + ")" : "") + ": " + (mode !== "retrieval" ? p.right + "٪/" + p.cited + "٪" : p.lib8 + "٪/" + p.book3 + "٪")).join("، ");
  doc += "| " + day + " | " + mode + " | " + rows.length + " | " + (mode !== "retrieval" ? "صحيح " + sum.right + "٪، إحالة " + sum.cited + "٪" : "lib@8 " + sum.lib8 + "٪، book@3 " + sum.book3 + "٪") + " | " + detail + " |\n";
  fs.writeFileSync(md, doc);
  console.log(mode, rows.length, JSON.stringify(sum)); perBook.forEach(p => console.log(" ", JSON.stringify(p)));
})();
