// موجّه الإشعارات الموحد (اعتماد المدير 43218472، ١ ديسمبر ٢٠٢٦):
// - إشعار واحد لكل عملية، ومنع تكرار نفس الحدث (kind+entity) خلال ٢٤ ساعة.
// - أولويات: critical فوري (تليجرام + جرس + دفع)؛ important جرس فوري + ملخص تليجرام كل ٣ ساعات؛
//   routine تجميع ١٥ دقيقة في رسالة واحدة (جرس + تليجرام) + ملخص يومي ٩ مساء.
// - كل حدث يُسجَّل في سجل اليوم (log:<date>) حتى المكتوم، لعرضه في «الإدارة ← الإشعارات».
const tg = require("./tg");
const DAY = 24 * 3600e3, MERGE = 15 * 60e3;
const now = () => Date.now();
const stGet = async k => { try { const r = (await tg.sb("notify_state?k=eq." + encodeURIComponent(k) + "&select=v")) || []; return r[0] ? r[0].v : null; } catch (e) { return null; } };
const stSet = (k, v) => tg.sb("notify_state", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ k, v, at: new Date().toISOString() }) }).catch(() => {});
async function logDay(kind, entity, via) {
  const k = "log:" + new Date().toISOString().slice(0, 10);
  const v = (await stGet(k)) || { items: [] };
  v.items = (v.items || []).concat([[new Date().toISOString(), kind, entity, via]]).slice(-120);
  await stSet(k, v);
}
async function deduped(kind, entity) {
  const fp = "fp:" + kind + ":" + String(entity || "").slice(0, 120), v = await stGet(fp);
  if (v && v.t && now() - v.t < DAY) return true;
  await stSet(fp, { t: now() });
  return false;
}
async function buffer(k, line) {
  const v = (await stGet(k)) || { lines: [], since: 0 };
  if (!v.lines.length) v.since = now();
  v.lines = v.lines.concat([String(line).slice(0, 300)]).slice(-40);
  await stSet(k, v);
  return v;
}
async function flush(k, send) {
  const v = await stGet(k);
  if (!v || !v.lines || !v.lines.length) return 0;
  await stSet(k, { lines: [], since: 0 });  // يمنع الإرسال المزدوج عند التزاحم
  const lines = v.lines, n = lines.length;
  const body = n === 1 ? lines[0] : "<b>" + n + " أحداث:</b>\n" + lines.map((l, i) => (i + 1) + ") " + l).join("\n");
  await send(body);
  return n;
}
const tgSend = (text, url) => tg.notify(text, { url, quiet: true });        // تليجرام فقط (بلا دفع ولا جرس)
const bellSend = (text, url) => require("./push").adminPush(tg.sb, text, url, true); // جرس الموقع فقط
// الحدث الموحد: kind نوعه، entity كيانه (لبصمة المنع)، text نص HTML للعرض، url رابطه، prio أولويته
async function event(kind, entity, text, url, prio) {
  prio = prio || "important";
  try { if (await deduped(kind, entity)) { await logDay(kind, entity, "مُنع تكرارًا"); return { via: "dedup" }; } } catch (e) {}
  const line = tg.escH ? String(text).replace(/<[^>]+>/g, "").replace(/\n+/g, " — ").slice(0, 240) : String(text).slice(0, 240);
  if (prio === "critical") { await tg.notify(text, { url }); await logDay(kind, entity, "فوري"); return { via: "instant" }; }
  if (prio === "important") {
    try { await bellSend(text, url); } catch (e) {}
    await buffer("buf:imp", line);
    await logDay(kind, entity, "جرس + ملخص ٣س");
    return { via: "bell+digest3h" };
  }
  const v = await buffer("buf:rt", line);
  let via = "مخزن ١٥د";
  if (v.since && now() - v.since >= MERGE) {
    const n = await flush("buf:rt", async body => { try { await bellSend("🛠️ " + body, url); } catch (e) {} await tgSend("🛠️ " + body, url); await buffer("buf:day", body); });
    if (n) via = "مدمج (" + n + ")";
  }
  await logDay(kind, entity, via);
  return { via };
}
// تستدعيها المهام المجدولة: kind = "3h" كل ٣ ساعات، "daily" الملخص اليومي ٩ مساء
async function digest(kind) {
  let out = {};
  if (kind === "3h" || kind === "daily") {
    out.rt = await flush("buf:rt", async body => { try { await bellSend("🛠️ " + body); } catch (e) {} await tgSend("🛠️ " + body); await buffer("buf:day", body); });
    out.imp = await flush("buf:imp", body => tgSend("📌 <b>ملخص الأحداث المهمة:</b>\n" + body));
  }
  if (kind === "daily") out.day = await flush("buf:day", body => tgSend("🌙 <b>ملخص يومك في المكتبة:</b>\n" + body));
  return out;
}
module.exports = { event, digest };
