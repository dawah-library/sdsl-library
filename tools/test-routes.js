// كل قسم في موجّه الواجهة (routeNow في app.js) يجب أن يكون في ROUTES بـ api/page.js، وإلا أجاب الخادم عنه بـ٤٠٤
const fs = require("fs"), A = fs.readFileSync(__dirname + "/../app.js", "utf8"), P = fs.readFileSync(__dirname + "/../api/page.js", "utf8");
const i = A.indexOf("function routeNow()"), S = A.slice(i, A.indexOf("function toPath", i) > 0 ? A.indexOf("function toPath", i) : A.indexOf("const toPath", i));
const R = new Set(P.match(/const ROUTES = new Set\("([^"]+)"/)[1].split(" "));
const V = [...S.matchAll(/\bv==="([a-z-]+)"/g)].map(m => m[1]).concat([...S.match(/AL=\{([^}]*)\}/)[1].matchAll(/(\w+):/g)].map(m => m[1]));
const miss = [...new Set(V)].filter(v => !R.has(v));
if (V.length < 50 || miss.length) { console.error("✗ أقسام ليست في ROUTES بـ api/page.js: " + miss.join("، ")); process.exit(1); }
console.log("الأقسام مطابقة: " + R.size);
