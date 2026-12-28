/* ملف الطفل في «الطلائع» (TKID، ق-٥٤، طلب المدير ٢٨ ديسمبر ٢٠٢٦): كل ما يكسبه الطفل يُحفظ باسمه وحده.
   S.talaK[معرّف الطفل] = { done, log, stage, tw, hf (القرآن), hd (الحديث), hq, wk, x }، وفي x ما كان مشتركًا بين الإخوة على الجهاز:
     stars النجوم، act الأنشطة، ml المجالس، daily مسابقة اليوم، best أفضل النتائج، qs القصص، tm نجوم التمارين، tq إجاباتها، mag المجلة.
   والزائر بلا ملف يبقى على S.tala كما كان، ويُنقل ما جمعه إلى أول ملف يُنشأ.
   merge(قاعدة، محلي، بعيد): دمج ثلاثي، والقاعدة آخر ما حُفظ في الحساب، فلا يمحو جهازٌ تقدم جهاز. الفحص: tools/test-talakid.js */
const TKID = (() => {
  const XF = ["stars", "act", "ml", "daily", "best", "qs"], HF = ["done", "log", "stage", "tw", "hf", "hd", "hq", "wk", "hs", "sh", "pc", "rv", "ut", "qp", "x"];
  const T = () => (S.tala = S.tala || { stars: 0, done: {} }), K = () => (S.talaK = S.talaK || {});
  const kid = () => { const L = T().kids || []; return L.find(x => x.id === T().cur) || L[0] || null; };
  const copy = v => v == null ? v : JSON.parse(JSON.stringify(v)), full = v => v != null && (typeof v === "object" ? Object.keys(v).length > 0 : !!v);
  const lsTm = () => { try { return JSON.parse(localStorage.getItem("tmr_st") || "{}"); } catch (e) { return {}; } };
  /* النقل مرة واحدة: من لا x له من الأبناء ينال نسخة مما كان مشتركًا (فلا ينقص على أحد شيء كان يراه)، ثم يستقل كل واحد */
  function mig() {
    const t = T(), L = t.kids || [], N = L.filter(k => !(K()[k.id] || {}).x); if (!N.length) return;
    const first = L.length === N.length, R = S.talaH || {}, k0 = kid();
    if (first && !R.moved && (R.done || R.log)) { if (!K()[k0.id]) K()[k0.id] = { done: R.done || {}, log: R.log || [], stage: R.stage, qd: R.qd, tw: R.tw }; R.moved = 1; S.talaH = R; }
    if (first && K()._) { K()[k0.id] = Object.assign({}, K()._, K()[k0.id] || {}); delete K()._; }
    if (first && (t.p || {})._) { t.p[k0.id] = t.p[k0.id] || t.p._; delete t.p._; }
    const old = {}; if (first) { XF.forEach(f => { if (full(t[f])) old[f] = t[f]; }); if (full(lsTm())) old.tm = lsTm(); if (full(S.tmag)) old.mag = S.tmag; }
    N.forEach(k => { const h = (K()[k.id] = K()[k.id] || {}); h.x = copy(old); });
    if (first) { XF.forEach(f => delete t[f]); t.stars = 0; delete S.tmag; try { localStorage.removeItem("tmr_st"); } catch (e) { } }
    saveS();
  }
  // تقدم الطفل الحالي؛ وللزائر المشترك على الجهاز
  const st = () => { const k = kid(); if (!k) { const t = T(); t.stars = t.stars || 0; return t; } mig(); const x = K()[k.id].x; x.stars = x.stars || 0; return x; };
  const star = n => { const s = st(); s.stars += n; saveS(); const el = document.getElementById("tstars"); if (el) el.textContent = toAr(s.stars); };
  const mag = () => kid() ? (st().mag = st().mag || {}) : (S.tmag = S.tmag || {});

  /* ---------- الدمج ---------- */
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), obj = v => v && typeof v === "object" && !Array.isArray(v);
  const TOG = new Set(["act", "ml"]), UNI = new Set(["log", "wk", "done"]);   // ما يُلغى تعليمه يُحذف مفتاحه؛ والقوائم التي تُجمع
  function m3(b, l, r, key, up) {
    if (r == null) return l; if (l == null) return r; if (key === "stars" && typeof l === "number") return b == null ? Math.max(l, r) : Math.max(l, r, l + r - b);   // قبل المساواة: قد يكسب الجهازان العدد نفسه
    if (!obj(l) && same(l, r)) return l;
    if (Array.isArray(l) && Array.isArray(r) && (UNI.has(key) || UNI.has(up))) { const s = new Set(); return r.concat(l).filter(z => { const j = z && z.q ? z.q + z.at : JSON.stringify(z); return s.has(j) ? false : s.add(j); }); }
    if (obj(l) && obj(r)) {
      if (l.last && r.last && ("due" in l || "due" in r)) return l.last === r.last ? ((l.lvl || 0) >= (r.lvl || 0) ? l : r) : l.last > r.last ? l : r;   // ورد محفوظ: آخر مراجعة
      const o = {}; new Set([...Object.keys(r), ...Object.keys(l)]).forEach(k => {
        if (TOG.has(key) && b && k in b && (!(k in l) || !(k in r))) return;   // ألغاه أحد الجهازين
        const v = m3((b || {})[k], l[k], r[k], k, key); if (v !== undefined) o[k] = v; });
      if ("streak" in o && l.last !== r.last) o.streak = ((l.last || "") > (r.last || "") ? l : r).streak || 0;
      return o;
    }
    if (b != null) { if (same(l, b)) return r; if (same(r, b)) return l; }
    if (typeof l === "number" && typeof r === "number") return Math.max(l, r);
    if (key === "last") return String(l) > String(r) ? l : r;
    return Array.isArray(l) && Array.isArray(r) && r.length > l.length ? r : l;
  }
  // حقل غائب عن الحساب (نسخة أقدم من الموقع على جهاز آخر) لا يُعد حذفًا
  function merge(b, l, r) {
    b = b || {}; l = l || {}; r = r || {}; const o = {};
    HF.forEach(f => { let v; if (f === "tw") { const B = b.tw, L = l.tw, R = r.tw; v = !R ? L : !L ? R : same(L, R) || (B && same(R, B)) ? L : B && same(L, B) ? R : TWK.merge(L, R); } else v = m3(b[f], l[f], r[f], f, ""); if (v != null) o[f] = v; });
    if (o.log) o.log = o.log.slice().sort((p, q) => String(p.at || "").localeCompare(String(q.at || ""))).slice(-150);
    ["hf", "hd"].forEach(f => { if (o[f] && o[f].log) o[f].log = o[f].log.slice().sort((p, q) => String(p[0]).localeCompare(String(q[0]))).slice(-300); });
    return o;
  }
  const pack = h => { const o = {}; HF.forEach(f => { if (h && h[f] != null) o[f] = h[f]; }); if (o.log) o.log = o.log.slice(-150); return copy(o); };
  /* أبناء كل حساب له وحده: من كان لحساب آخر على هذا الجهاز يُنحّى حتى يعود صاحبه، فلا ينتقل إلى حساب غيره */
  function own(uid) {
    const t = T(), all = (t.kids || []).concat(t.oth || []), mine = all.filter(k => !k.u || k.u === uid), oth = all.filter(k => k.u && k.u !== uid);
    const ch = !same(mine.map(k => k.id), (t.kids || []).map(k => k.id)); t.kids = mine; if (oth.length) t.oth = oth; else delete t.oth;
    if (!mine.some(k => k.id === t.cur)) t.cur = (mine[0] || {}).id; return ch;
  }
  function del(id) { const t = T(); t.kids = (t.kids || []).filter(x => x.id !== id); if (t.p) delete t.p[id]; ["sq", "qseen"].forEach(f => { if (t[f]) delete t[f][id]; }); delete K()[id]; (t.del = t.del || {})[id] = 1; if (t.cur === id) t.cur = (t.kids[0] || {}).id; saveS(); }
  const n = o => Object.keys(o || {}).length;
  function sum(id) { const h = K()[id] || {}, x = h.x || {}, q = Object.values(x.tq || {}).flatMap(o => Object.values(o));
    return { stars: x.stars || 0, tm: q.filter(Boolean).length, tl: n(x.tq), daily: n(x.daily), qs: n(x.qs), hf: n((h.hf || {}).m), hd: n((h.hd || {}).m), act: n(x.act) }; }
  function line(id) { const s = sum(id), L = [["⭐ النجوم", s.stars], ["✏️ إجابات التمارين الصحيحة", s.tm], ["🎯 أيام مسابقة اليوم", s.daily], ["📚 القصص", s.qs], ["📖 أوراد القرآن المحفوظة", s.hf], ["📜 الأحاديث المحفوظة", s.hd], ["✅ الأنشطة", s.act]].filter(a => a[1]);
    return `<p class="mut tkline">${L.length ? L.map(([a, b]) => `${a}: <b>${toAr(b)}</b>`).join("، ") : "لم يبدأ بعد في التمارين والألعاب."}</p>`; }
  return { st, star, mag, mig, merge, m3, pack, own, del, sum, line, kid };
})();
if (typeof module !== "undefined") module.exports = TKID;
