// جذع كل كلمة من كلمات الفهرس وجذرها بالمحلل نفسه الذي يستعمله المتصفح (armorph.js)، لبناء قوائم «المشتقات» و«الجذر» في الفهرس الكامل.
// الاستعمال: node tools/sx-morph.js <ملف الكلمات سطرًا سطرًا> <ملف الناتج: جذع<TAB>جذر لكل سطر بالترتيب نفسه>
const fs = require("fs"), path = require("path");
require(path.join(__dirname, "..", "armorph.js"));
const A = globalThis.ARMORPH, [inp, out] = process.argv.slice(2);
const ws = fs.readFileSync(inp, "utf8").split("\n"), res = new Array(ws.length);
for (let i = 0; i < ws.length; i++) { const w = ws[i]; res[i] = /^[ء-ي]{2,}$/.test(w) ? A.stem(w) + "\t" + A.root(w) : "\t"; }
fs.writeFileSync(out, res.join("\n"));
