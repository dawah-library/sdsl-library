// فحص البرامج الدراسية (barnamaj.js): الفهرس متزامن مع البطاقات، وقفل الدروس بالتتابع، والمسودة لا تظهر للزائر.
const fs = require("fs"), path = require("path"), assert = require("assert"), R = path.join(__dirname, "..");
let admin = false;
global.CFG = {}; global.S = {}; global.isAdmin = () => admin; global.saveS = () => {}; global.Prefs = { push() {} };
global.document = { addEventListener() {} }; global.esc = s => String(s);
const BRN = require(path.join(R, "barnamaj.js")), { lessonsState, shuf, GAP } = BRN._t;
const P = JSON.parse(fs.readFileSync(path.join(R, "data/barnamaj/bidaya.json"), "utf8"));
assert.strictEqual(P.courses.length, P.stat.c); assert.ok(P.stat.l > 100);
for (const c of P.courses) for (const x of c.lessons) if (!x.na) assert.ok(fs.existsSync(path.join(R, "data/bidaya/l", x.id + ".json")), "بطاقة مفقودة " + x.id);
const c = { lessons: [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }] }, I = { a: { st: "ok" }, b: { st: "draft" }, c: { st: "ok" }, d: { st: "ok" } };
let L = lessonsState(c, I);
assert.deepStrictEqual(L.map(x => [x.v, x.o]), [[true, true], [false, false], [true, false], [true, false]], "الزائر: الأول مفتوح وحده والمسودة مخفية");
S.brn = { l: { a: { ok: 1 } } }; L = lessonsState(c, I);
assert.deepStrictEqual(L.map(x => x.o), [true, false, true, false], "بعد اجتياز الأول يُفتح التالي المعتمد متخطيًا المسودة");
admin = true; L = lessonsState(c, I); assert.ok(L.every(x => x.v && x.o), "المشرف يرى كل شيء مفتوحًا");
assert.deepStrictEqual(shuf([1, 2, 3, 4, 5], 7), shuf([1, 2, 3, 4, 5], 7)); assert.deepStrictEqual([...shuf([1, 2, 3, 4, 5], 7)].sort(), [1, 2, 3, 4, 5]);
assert.deepStrictEqual(GAP, [1, 3, 7]);
console.log("test-barnamaj: ناجح");
