// فحص تباين الألوان (WCAG 2.1): يمر على كل عنصر نصي ظاهر في الصفحة، ويحسب لون الخلفية الفعلي بالصعود في الأصول
// (ومزج الشفافية)، ويبلغ عن كل نص نسبة تباينه أقل من ٤٫٥ (أو ٣ للنص الكبير ≥ ٢٤px أو ≥ ١٨٫٧px عريض).
// الخلفيات المتدرجة والصور: يأخذ أفتح لون في التدرج وأغمقه ويحسب أسوأ الحالتين، والصور تُعلَّم «غير مقيس».
// الاستخدام: node tools/contrast-check.js "#/talaea/mag?n=1" "#/library" ...  (يشغّل الخادم المحلي بنفسه)
const { chromium, devices } = require("playwright"); const { spawn } = require("child_process"); const path = require("path");
const routes = process.argv.slice(2).length ? process.argv.slice(2) : ["#/talaea/mag", "#/talaea/mag?n=1"];
(async () => {
  const srv = spawn("python3", ["-m", "http.server", "8766"], { cwd: path.join(__dirname, ".."), stdio: "ignore" }); await new Promise(r => setTimeout(r, 1500));
  const b = await chromium.launch(); let total = 0;
  try {
    for (const scheme of ["light", "dark"]) {
      const c = await b.newContext({ ...devices["iPhone 13"], deviceScaleFactor: 1, colorScheme: scheme }), p = await c.newPage();
      if (process.env.SKIN) await p.addInitScript(k => { try { const o = JSON.parse(localStorage.getItem("set") || "{}"); o.skin = k; localStorage.setItem("set", JSON.stringify(o)); } catch (e) { } }, process.env.SKIN); // SKIN=fajr لفحص قالب
      for (const r of routes) {
        await p.goto("http://localhost:8766/" + r); await p.waitForTimeout(3500);
        await p.evaluate(() => document.querySelectorAll(".tmmore[hidden],details").forEach(e => { if (e.tagName === "DETAILS") e.open = true; else e.hidden = false; }));
        const bad = await p.evaluate(() => {
          const P = s => { const k = String(s).match(/color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+))?\)/); if (k) return [k[1] * 255, k[2] * 255, k[3] * 255, k[4] != null ? +k[4] : 1]; const m = String(s).match(/rgba?\(([^)]+)\)/); if (!m) return null; const a = m[1].split(/[\s,\/]+/).filter(Boolean).map(Number); return [a[0], a[1], a[2], a.length > 3 ? a[3] : 1]; };
          const L = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
          const ratio = (a, b) => { const x = L(a), y = L(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
          const mix = (top, bot) => [0, 1, 2].map(i => top[i] * top[3] + bot[i] * (1 - top[3])).concat(1);
          // الخلفية الفعلية: طبقات الأصول من الأقرب، وكل تدرج يعطي احتمالين (أفتح/أغمق)
          function bgs(el) {
            const layers = []; let e = el;
            while (e && e.nodeType === 1) { const cs = getComputedStyle(e);
              if (cs.backgroundImage && cs.backgroundImage !== "none") { const cols = (cs.backgroundImage.match(/rgba?\([^)]+\)|color\(srgb[^)]+\)/g) || []).map(P).filter(Boolean);
                if (/url\(/.test(cs.backgroundImage) && !cols.length) return null;
                if (cols.length) { const op = cols.filter(c => c[3] >= .99);
                  // طبقات متعددة: إن وُجد في الصورة لون معتم فهو الأساس، والشفاف فوقه (لا يُخلط الشفاف بخلفية الصفحة)
                  if (op.length) { const tr = cols.filter(c => c[3] < .99 && c[3] > 0); layers.push({ g: op.flatMap(o => [o].concat(tr.map(t => mix(t, o)))) }); break; }
                  layers.push({ g: cols }); } }
              const bc = P(cs.backgroundColor); if (bc && bc[3] > 0) { layers.push({ c: bc }); if (bc[3] >= .99) break; }
              e = e.parentElement; }
            const base = (() => { const v = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim(), d = document.createElement("i"); d.style.color = v || "#fff"; document.body.appendChild(d); const c = P(getComputedStyle(d).color); d.remove(); return c || [255, 255, 255, 1]; })();
            let out = [base];  // أساس الصفحة: لون --bg في الموقع (الخلفية الحقيقية تحت تدرجات body)
            for (const l of layers.reverse()) { const tops = l.g || [l.c]; out = out.flatMap(b => tops.map(t => mix(t, b))); }
            return out;
          }
          const res = [], seen = new Set();
          for (const el of document.querySelectorAll("main *, #view *, body > div *")) {
            if (!el.childNodes.length || ![...el.childNodes].some(n => n.nodeType === 3 && /[\p{L}\p{N}]/u.test(n.textContent))) continue;  // الرموز التعبيرية وحدها لا يحكمها لون النص
            const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue; const cs = getComputedStyle(el); if (cs.visibility === "hidden" || +cs.opacity === 0) continue;
            if (el.closest("svg,.tmcover.ph .tmphoto,[aria-hidden=true]")) continue;
            const fg = P(cs.color); if (!fg) continue; const B = bgs(el); if (!B) continue;
            const big = parseFloat(cs.fontSize) >= 24 || (parseFloat(cs.fontSize) >= 18.66 && +cs.fontWeight >= 700), need = big ? 3 : 4.5;
            const worst = Math.min(...B.map(b => ratio(mix(fg, b), b)));
            if (worst < need) { const t = el.textContent.trim().slice(0, 40), k = el.className + "|" + t; if (seen.has(k)) continue; seen.add(k);
              res.push({ r: +worst.toFixed(2), need, cls: (el.tagName.toLowerCase() + "." + String(el.className).split(" ").slice(0, 2).join(".")).slice(0, 40), sec: (el.closest("[id^=tm-],section,[class*=tm]") || {}).id || (el.closest("[class]") || {}).className, t }); }
          }
          return res;
        });
        total += bad.length; console.log(`\n== ${scheme} ${r}: ${bad.length} نص منخفض التباين`); bad.slice(0, 40).forEach(x => console.log(` ${x.r}/${x.need} ${x.cls} [${String(x.sec).slice(0, 30)}] «${x.t}»`));
      }
      await c.close();
    }
  } finally { await b.close(); srv.kill(); }
  console.log("\nالمجموع:", total); process.exitCode = total ? 1 : 0;
})();
