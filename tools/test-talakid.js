// فحص حفظ تقدم الأبناء (ق-٥٤): node tools/test-talakid.js
const store = {}; global.S = {}; global.saveS = () => { }; global.toAr = x => String(x); global.document = { getElementById: () => null };
global.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } };
global.TWK = { merge: (a, b) => Object.assign({}, a, b) };
const K = require("../talakid.js"), A = require("assert"); let n = 0; const t = (m, f) => { f(); n++; console.log("✓ " + m); };
t("النقل لا يُنقص أحدًا ثم يستقل كل طفل", () => { S.tala = { stars: 9, act: { a: 1 }, daily: { d: 5 }, kids: [{ id: "a" }, { id: "b" }], cur: "a" }; S.tmag = { a: { q: 1 } }; store.tmr_st = '{"l":2}';
  K.star(1); S.tala.cur = "b"; A.equal(K.st().stars, 9); K.st().act.z = 1; A.equal(S.talaK.a.x.stars, 10); A.ok(!S.talaK.a.x.act.z); A.equal(S.talaK.a.x.tm.l, 2); A.ok(!store.tmr_st && !S.tmag); });
t("ما جمعه الزائر ينتقل إلى أول ملف", () => { S = global.S = { tala: { stars: 0 }, talaK: { _: { hf: { m: { u: 1 } } } } }; K.star(4); S.tala.kids = [{ id: "n" }]; A.equal(K.st().stars, 4); A.ok(S.talaK.n.hf.m.u); });
t("نجوم الجهازين تُجمع", () => A.equal(K.merge({ x: { stars: 10 } }, { x: { stars: 13 } }, { x: { stars: 15 } }).x.stars, 18));
t("ولو كسب الجهازان العدد نفسه", () => A.equal(K.merge({ x: { stars: 10 } }, { x: { stars: 12 } }, { x: { stars: 12 } }).x.stars, 14));
t("إلغاء التعليم يثبت، وتقدم الجهاز الآخر يبقى", () => { const m = K.merge({ x: { act: { a: 1, b: 1 } } }, { x: { act: { b: 1 } } }, { x: { act: { a: 1, b: 1, c: 1 } } }); A.deepEqual(m.x.act, { b: 1, c: 1 }); });
t("نسخة أقدم على جهاز آخر لا تمحو الحفظ", () => A.ok(K.merge({ hf: { m: { u: 1 } }, x: { stars: 3 } }, { hf: { m: { u: 1 } }, x: { stars: 3 } }, { done: {}, stage: null }).hf.m.u));
t("الورد المحفوظ: آخر مراجعة، والسلسلة معها", () => { const w = (l, lv) => ({ last: l, lvl: lv, due: l }), m = K.merge(null, { hf: { m: { u: w("2026-12-02", 0), v: w("2026-12-01", 1) }, last: "2026-12-02", streak: 1, log: [["2026-12-02", "u", "r1"]] } }, { hf: { m: { u: w("2026-12-01", 3) }, last: "2026-12-01", streak: 5, log: [["2026-12-01", "u", "n"]] } });
  A.equal(m.hf.m.u.lvl, 0); A.ok(m.hf.m.v); A.equal(m.hf.streak, 1); A.equal(m.hf.log.length, 2); });
t("الدروس من الجهازين تُجمع", () => A.deepEqual(K.merge({}, { done: { t1: ["a"] } }, { done: { t1: ["b"], t2: ["c"] } }).done, { t1: ["b", "a"], t2: ["c"] }));
t("أبناء حساب لا ينتقلون إلى غيره ويعودون لصاحبه", () => { S = global.S = { tala: { kids: [{ id: "a", u: "U1" }], cur: "a" } }; K.own("U2"); A.equal(S.tala.kids.length, 0); K.own("U1"); A.equal(S.tala.kids[0].id, "a"); A.ok(!S.tala.oth); });
console.log("نجح " + n);
