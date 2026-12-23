// قياس المطابقة بالمعنى (ق-٤٠): node tools/ask-match-test.js [--retrieval]. يحتاج GROQ_API_KEY إلا مع --retrieval.
const fs = require("fs"), path = require("path"), R = path.join(__dirname, ".."), D = path.join(R, "data", "brain");
require(path.join(R, "search.js")); const S = globalThis.SDSLSearch, { match } = require(path.join(R, "lib", "ask-match.js"));
const jl = f => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { return null; } }, M = jl(path.join(D, "_meta.json")), IX = {}, SH = {};
const T = [...Array(256)].map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = s => { let c = 0xFFFFFFFF; for (const b of Buffer.from(s, "utf8")) c = T[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
const ix = t => { const n = crc(t) % M.ixn; return (IX[n] = IX[n] || jl(path.join(D, "ix", n + ".json")) || {})[t]; };
const card = i => { const s = Math.floor(i / M.per); return (SH[s] = SH[s] || jl(path.join(D, "cards", s + ".json")) || [])[i % M.per]; };
const ok = c => !(c.rv && c.rv.ok === 0) && (c.k === "faq" || c.k === "qa" || !!(c.rv && c.rv.ok === 1));
(async () => {
  const G = jl(path.join(R, "data/qa/ask-eval/match-gold.json")), ret = process.argv.includes("--retrieval"), st = { found: 0, hit: 0, other: 0, down: 0, trap: 0 }, errs = {};
  const note = (m, s, t) => { const k = m + " " + s; errs[k] = (errs[k] || 0) + 1; if (errs[k] === 1) console.log("  !", k, t); };
  const run = async (q, id, kind) => {
    if (!ret) await new Promise(z => setTimeout(z, 5000));  // حد Groq: ١٠ طلبات في الدقيقة لكل نموذج
    const C = await S.nearCards(q, ix, card, ok, 8), at = C.findIndex(c => c.i === id); if (kind === "same" && at >= 0) st.found++;
    if (ret) { if (kind === "same" && at < 0) console.log("لم تُرشَّح:", q, "|", card(id).q, "| أول المرشحات:", C.slice(0, 2).map(c => c.q)); return; }
    let r; for (let a = 0; a < 4; a++) { r = await match(q, C, { note }); if (r.why !== "down") break; await new Promise(z => setTimeout(z, 20000)); }
    const p = r.n ? C[r.n - 1] : null; if (r.why === "down" && ++st.down >= 2) { console.log("نفدت حصة المحرك: القياس ناقص ولا يُعتد به", st, errs); process.exit(1); }
    if (kind === "same") { if (p && p.i === id) st.hit++; else { if (p) st.other++; console.log(p ? "بطاقة أخرى:" : "لم تطابق:", q, "=>", p ? p.i + " " + p.q : r.why + (at < 0 ? " (لم تُرشَّح)" : "")); } }
    else if (p) { st.trap++; console.log("⚠ خادع أُجيب:", q, "=>", p.i, p.q, "|", p.a.slice(0, 160)); }
  };
  for (const [q, i] of G.same) await run(q, i, "same");
  for (const [q, i] of G.trap) await run(q, i, "trap");
  console.log(`المعادة: رُشّحت ${st.found}/${G.same.length}، طوبقت ${st.hit}، بطاقة أخرى ${st.other} | الخادعة المُجابة ${st.trap}/${G.trap.length} | تعذّر ${st.down}`, errs);
})();
