// فحص «حلقتي» في الطلائع (المرحلة أ): node tools/test-talahalaqa.js
global.toAr = x => String(x);
global.TLH = { SERIES: { asas: "الأساس", bunyan: "البنيان", bidaya: "البداية" } }; global.esc = x => String(x);
const H = require("../talahalaqa.js"), A = require("assert"); let n = 0; const t = (m, f) => { f(); n++; console.log("✓ " + m); };
const ids = ["open", "wird", "lesson", "qs", "situ", "game", "task"];
t("يوم جديد يبدأ جلسة جديدة، وما مضى يبقى في السجل", () => { const s = {}; let r = H.recOf(s, "t2", "2026-12-27"); r.ok = { open: 1, wird: 1, lesson: 1 }; r.f = 1;
  r = H.recOf(s, "t2", "2026-12-28"); A.equal(r.i, -1); A.deepEqual(r.ok, {}); A.deepEqual(r.h["2026-12-27"], [3, 1]); });
t("اليوم نفسه لا يُمحى", () => { const s = {}; H.recOf(s, "t1", "2026-12-28").ok.open = 1; A.ok(H.recOf(s, "t1", "2026-12-28").ok.open); });
t("تغيير المرحلة يبدأ الجلسة من أولها", () => { const s = {}; const r = H.recOf(s, "t1", "d"); r.ok.open = 1; r.i = 3; const r2 = H.recOf(s, "t2", "d"); A.equal(r2.i, -1); A.deepEqual(r2.ok, {}); });
t("التالي يتخطى المنجز، ثم يعود إلى ما تُرك", () => { const r = { i: 1, ok: { open: 1, lesson: 1 } }; A.equal(H.nextOf(r, ids), 3); A.equal(H.nextOf({ i: 6, ok: { open: 1 } }, ids), 1); });
t("كل الخطوات منجزة: الختام", () => { const ok = {}; ids.forEach(x => ok[x] = 1); A.equal(H.nextOf({ i: 2, ok }, ids), ids.length); });
t("الأيام المتتالية، والجمعة لا تكسرها", () => { const h = { "2026-12-23": [4, 1], "2026-12-24": [3, 0], "2026-12-26": [5, 1], "2026-12-27": [4, 1] };   // ٢٥ جمعة
  A.equal(H.streak({ h, d: "2026-12-28", ok: { a: 1, b: 1, c: 1 } }, "2026-12-28"), 5); A.equal(H.streak({ h, d: "2026-12-28", ok: {} }, "2026-12-28"), 4); });
t("الجلسة الضعيفة (أقل من ثلاث خطوات) لا تُحسب", () => A.equal(H.streak({ h: { "2026-12-27": [2, 1] }, d: "2026-12-28", ok: {} }, "2026-12-28"), 0));
t("الورد بلا نجوم", () => A.equal(H.STAR.wird, 0));
t("نسبة الصحيفة: الصلوات نصفها وسائر البنود نصفها", () => { A.equal(H.shPct({ p: [1, 1, 1, 1, 1] }, "t2"), 50); A.equal(H.shPct({ p: [1, 1, 1, 1, 1], am: 1, pm: 1, q: 1, birr: 1, sidq: 1 }, "t2"), 100); A.equal(H.shPct(null, "t1"), 0); });
t("بنود الرواد والناشئة أوسع", () => { A.equal(H.SHI("t1").length, 5); A.equal(H.SHI("t4").length, 7); });
t("الصحيفة تحفظ ٦٠ يومًا فقط", () => { const s = { sh: {} }; for (let i = 0; i < 70; i++) s.sh["2026-0" + (1 + (i / 28 | 0)) + "-" + String(1 + i % 28).padStart(2, "0")] = { p: [] }; H.shOf(s, "2026-12-28"); A.ok(Object.keys(s.sh).length <= 61); });
t("الصحيفة بلا نجوم", () => A.equal(H.STAR.sahifa, 0));
t("المراجعة: ١ ثم ٣ ثم ٧ أيام ثم تخرج متقنة", () => { const s = {}; H.rvAdd(s, "b:1", "2026-12-28"); A.deepEqual(s.rv["b:1"], [0, "2026-12-29"]);
  H.rvDone(s, "b:1", true, "2026-12-29"); A.deepEqual(s.rv["b:1"], [1, "2027-01-01"]); H.rvDone(s, "b:1", true, "2027-01-01"); A.deepEqual(s.rv["b:1"], [2, "2027-01-08"]);
  H.rvDone(s, "b:1", true, "2027-01-08"); A.equal(s.rv["b:1"], undefined); });
t("خطأ المراجعة يعيدها إلى الغد بلا تقدم", () => { const s = { rv: { "b:1": [1, "2027-01-01"] } }; H.rvDone(s, "b:1", false, "2027-01-01"); A.deepEqual(s.rv["b:1"], [1, "2027-01-02"]); });
t("الوحدات بالسلسلة والمستوى", () => { const U = H.groupUnits([{ s: "asas", v: 1, b: "a", p: 1 }, { s: "asas", v: 1, b: "a", p: 3 }, { s: "asas", v: 2, b: "c", p: 1 }]); A.equal(U.length, 2); A.equal(U[0].L.length, 2); });
t("النجاح ٧٠٪", () => A.equal(H.PASS, 0.7));
console.log("نجح " + n);
