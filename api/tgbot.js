// بوت المكتبة العام في تليجرام (البند ١٩ من «ما بقي من أفكار المكتبة»، قرار المالك ٦٠٧٩٤٤٧٨): يجيب السائل من نصوص المكتبة نفسها.
// بوت مستقل عن بوت إشعارات الإدارة (lib/tg.js يقرأ رسائله بـ getUpdates، والخطاف يعطّل ذلك)، فرمزه في TGQA_BOT_TOKEN.
// إنشاء البوت ورمزه من BotFather يبقيان للمالك؛ ثم يضيف TGQA_BOT_TOKEN وTGQA_SECRET (أي نص عشوائي) في متغيرات Cloudflare Pages،
// ويفتح المدير /api/tgbot?setup=1 وهو مسجل (أو زر «تفعيل بوت المكتبة» في الإدارة) فيُضبط الخطاف والأوامر.
// الجواب بلا نموذج لغوي ولا حصة: أقرب المواضع من الفهرس المقلوب نفسه (data/sx) بكتابها وصفحتها ورابطها،
// مع رابطين للسؤال نفسه في «الناقل الموثّق» (نقول حرفية) و«المساعد العلمي».
require("../search.js");
const fs = require("../lib/fs"), path = require("path");
const E = k => (process.env[k] || "").trim();
const SITE = () => (E("SITE_URL") || "https://dawahlibrary.org").replace(/\/$/, "");
const SS = globalThis.SDSLSearch;
const escH = s => String(s == null ? "" : s).replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
const P3 = /^[وفبلك](?=...)/;
let CRC = null;
const crc = s => { if (!CRC) { CRC = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c >>> 0; } } let c = 0xFFFFFFFF; for (const b of new TextEncoder().encode(s)) c = CRC[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
let DOCS = null, DOCS_AT = 0, CAT = null;
const getJ = async (base, p) => { try { const r = await fetch(base + "/" + p); return r.ok ? await r.json() : null; } catch (e) { return null; } };
function catalog() {
  if (CAT) return CAT;
  try { const c = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data/catalog.json"), "utf8")); CAT = { books: new Map((c.books || []).map(b => [b.id, b])), authors: new Map((c.authors || []).map(a => [a.id, a.name])) }; } catch (e) { CAT = { books: new Map(), authors: new Map() }; }
  return CAT;
}
// أقرب الصفحات: الطريقة نفسها في askx.js (درجة idf وتغطية كلمات السؤال)، مختصرة للخادم
async function nearest(base, q, k = 5) {
  if (!DOCS || Date.now() - DOCS_AT > 3600e3) { DOCS = await getJ(base, "data/sx/_docs.json"); DOCS_AT = Date.now(); }
  const D = DOCS; if (!D) return null;
  const ts = SS.terms(q); if (!ts.length) return [];
  const C = catalog(), N = D.n || 1, score = new Map(); let idfAll = 0;
  const shard = async t => { const n = crc(t) % (D.shards || 2048), s = await getJ(base, "data/sx/" + n + ".json"); return s && s[t]; };
  await Promise.all(ts.map(async (t, j) => {
    let e = await shard(t); if ((!e || !e[1]) && P3.test(t)) e = await shard(t.replace(P3, "")); if (!e || !e[1]) return;
    const idf = Math.log(1 + (N + 1) / (e[0] + .5)); idfAll += idf;
    e[1].split(" ").forEach(x => { const [kk, p, f] = x.split("."), id = D.k[kk]; if (!id) return; const key = id + ":" + p, v = score.get(key) || { s: 0, m: new Set(), i: 0 }; v.s += idf * (1 + Math.log(+f || 1)); if (!v.m.has(j)) v.i += idf; v.m.add(j); score.set(key, v); });
  }));
  const ok = id => { const b = C.books.get(id); return b && !b.hidden && !b.demo; };
  const seen = new Map();
  return [...score].map(([key, v]) => [key, v.s * Math.pow(idfAll ? v.i / idfAll : 0, 2)]).filter(([key]) => ok(key.split(":")[0])).sort((a, b) => b[1] - a[1])
    .filter(([key]) => { const id = key.split(":")[0], n = seen.get(id) || 0; seen.set(id, n + 1); return n < 2; }).slice(0, k)
    .map(([key]) => { const [id, p] = key.split(":"), b = C.books.get(id); return { id, p: +p, t: b.setTitle && b.vol && !String(b.title).includes(b.setTitle) ? b.setTitle + " (" + b.title + ")" : b.title, a: C.authors.get(b.authorId) || "" }; });
}
async function tg(method, body) {
  const r = await fetch("https://api.telegram.org/bot" + E("TGQA_BOT_TOKEN") + "/" + method, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body || {}) });
  return r.json().catch(() => ({}));
}
const HELLO = "السلام عليكم ورحمة الله.\nأنا بوت <b>مكتبة الدعوة السلفية الرقمية</b>: اكتب سؤالك أو موضوعًا تبحث عنه، فأدلّك على أقرب المواضع في كتب المكتبة ومقالاتها وفتاواها بالكتاب والصفحة.\nلا أُفتي ولا أصوغ جوابًا من عندي؛ أنقلك إلى نصوص أهل العلم في مواضعها.";
async function answer(base, text) {
  const q = String(text || "").replace(/^\/\w+(@\w+)?\s*/, "").trim().slice(0, 200);
  if (!q || /^\/(start|help)/.test(text)) return HELLO;
  if (q.length < 3) return "اكتب سؤالًا أو كلمتين على الأقل.";
  const L = await nearest(base, q);
  const site = SITE(), enc = encodeURIComponent(q);
  const tail = `\n\n📜 <a href="${site}/#/naql?q=${enc}">النقول الحرفية بصفحاتها</a>  •  🤖 <a href="${site}/#/ask?q=${enc}">اسأل المساعد العلمي</a>`;
  if (L === null) return "تعذر الوصول إلى فهرس المكتبة الآن، أعد المحاولة بعد قليل." + tail;
  if (!L.length) return `لم أجد في نصوص المكتبة موضعًا يجمع كلمات: «${escH(q)}». جرّب كلمات أخرى.` + tail;
  return `أقرب المواضع في المكتبة لسؤالك «${escH(q)}»:\n\n` + L.map((x, i) => `${i + 1}. <a href="${site}/book/${encodeURIComponent(x.id)}/${x.p}">${escH(x.t)}</a>${x.a ? " — " + escH(x.a) : ""} (صفحة ${x.p})`).join("\n") + tail;
}
module.exports = async (req, res) => {
  const out = (c, o) => { res.statusCode = c; res.setHeader("content-type", "application/json; charset=utf-8"); res.setHeader("cache-control", "no-store"); res.end(JSON.stringify(o)); };
  if (!E("TGQA_BOT_TOKEN")) return out(200, { ok: false, message: "أنشئ بوتًا من BotFather، ثم أضف TGQA_BOT_TOKEN وTGQA_SECRET في متغيرات Cloudflare Pages وأعد النشر." });
  const base = "https://" + (req.headers["x-forwarded-host"] || req.headers.host || "dawahlibrary.org");
  if (req.method !== "POST") {
    const { userOf } = require("../lib/auth"); const u = await userOf(req);
    if (!u || u.role !== "admin") return out(403, { message: "للمدير فقط." });
    const me = await tg("getMe"); if (!me.ok) return out(200, { ok: false, message: "رمز البوت غير صحيح." });
    if (!(req.query || {}).setup) { const w = await tg("getWebhookInfo"); return out(200, { ok: true, bot: me.result.username, webhook: (w.result || {}).url || "", pending: (w.result || {}).pending_update_count || 0 }); }
    if (!E("TGQA_SECRET")) return out(200, { ok: false, message: "أضف TGQA_SECRET (نص عشوائي من حروف وأرقام) ثم أعد المحاولة." });
    const set = await tg("setWebhook", { url: base + "/api/tgbot", secret_token: E("TGQA_SECRET"), allowed_updates: ["message"], drop_pending_updates: true });
    await tg("setMyCommands", { commands: [{ command: "start", description: "التعريف بالبوت" }, { command: "help", description: "كيف أسأل" }] });
    await tg("setMyDescription", { description: "يدلّك على أقرب المواضع في كتب مكتبة الدعوة السلفية الرقمية ومقالاتها وفتاواها بالكتاب والصفحة." });
    return out(200, { ok: !!set.ok, bot: me.result.username, message: set.ok ? "فُعّل البوت: @" + me.result.username : (set.description || "تعذر ضبط الخطاف") });
  }
  // الخطاف: يُقبل من تليجرام وحده بالرمز السري
  if (!E("TGQA_SECRET") || req.headers["x-telegram-bot-api-secret-token"] !== E("TGQA_SECRET")) return out(403, { ok: false });
  const m = (req.body || {}).message; if (!m || !m.chat || typeof m.text !== "string") return out(200, { ok: true });
  if (m.chat.type !== "private" && !/^\//.test(m.text) && !(m.entities || []).some(e => e.type === "mention")) return out(200, { ok: true });  // في المجموعات: يجيب إذا ذُكر أو بأمر فقط
  try { await tg("sendMessage", { chat_id: m.chat.id, text: await answer(base, m.text), parse_mode: "HTML", disable_web_page_preview: true, reply_to_message_id: m.message_id }); } catch (e) { }
  out(200, { ok: true });
};
module.exports.answer = answer;
