// استدراك تاريخ الصدور الأصلي للمقالات والبيانات والفتاوى التي بلا تاريخ (d) في data/articles/index.json
// من صفحاتها الأصلية (u)، بتاريخ tools/page-date.js. طلب المدير ٢٩ نوفمبر: لا يُعرض تاريخ الإضافة كأنه تاريخ البيان.
// كل موقع في مسار مستقل متتابع بمهلة بين الطلبات، والمواقع معًا بالتوازي، وبحد لكل موقع في كل تشغيل (FILL_PER_HOST)؛
// وما لم يثبت تاريخه يُسجَّل في data/date-fill.json فلا يُعاد قبل ٣٠ يومًا. الاستخدام: node tools/fill-dates.js
const fs = require("fs"), path = require("path"), { pageDate } = require("./page-date.js");
const DATA = path.join(__dirname, "..", "data"), IDX = path.join(DATA, "articles", "index.json"), LOG = path.join(DATA, "date-fill.json");
const PER_HOST = +(process.env.FILL_PER_HOST || 150), DELAY = +(process.env.FILL_DELAY_MS || 1200), RETRY_DAYS = 30;
const read = (p, d) => { try { return JSON.parse(fs.readFileSync(p, "utf8")); } catch (e) { return d; } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const UA = { "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36", "accept-language": "ar,en;q=0.8" };
async function get(u) { const r = await fetch(u, { headers: UA, redirect: "follow", signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error("HTTP " + r.status); return r.text(); }

(async () => {
  const idx = read(IDX, { items: [] }), log = read(LOG, { v: 1, tried: {} }), now = Date.now(), today = new Date().toISOString().slice(0, 10);
  const due = x => { const t = log.tried[x.id]; return !t || now - Date.parse(t) > RETRY_DAYS * 864e5; };
  const todo = idx.items.filter(x => !x.d && (x.col || "dawah") !== "turath" && /^https?:\/\//.test(x.u || "") && due(x));
  const hosts = {}; for (const x of todo) { let h; try { h = new URL(x.u).host.replace(/^www\./, ""); } catch (e) { continue; } (hosts[h] = hosts[h] || []).push(x); }
  let found = 0, miss = 0, errs = 0;
  await Promise.all(Object.entries(hosts).map(async ([h, list]) => {
    let blocked = 0;
    for (const x of list.slice(0, PER_HOST)) {
      try { const d = pageDate(await get(x.u), x.t, x.ad || today);
        if (d) { x.d = d; delete log.tried[x.id]; found++; } else { log.tried[x.id] = new Date().toISOString(); miss++; } blocked = 0; }
      catch (e) { errs++; console.log(`[${h}] ${x.u}: ${e.message}`); if (/HTTP 4(03|29)/.test(e.message) && ++blocked >= 3) { console.log(`[${h}] يرفض الطلبات الآن؛ توقف.`); break; } }
      await sleep(DELAY);
    }
    console.log(`[${h}] بانتظار التاريخ: ${list.length}`);
  }));
  if (found) fs.writeFileSync(IDX, JSON.stringify(idx));
  fs.writeFileSync(LOG, JSON.stringify(log));
  console.log(`تواريخ الصدور: ثبت ${found}، لم يثبت ${miss}، أخطاء ${errs} (من ${todo.length} مادة بلا تاريخ)`);
})();
