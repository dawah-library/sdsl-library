// دالة خادم Vercel: نشر «مختارة» من كتاب في المكتبة باسم عضو.
// النشر مقصور على الاقتباس من الكتب: يتحقق الخادم من أن النص المقتبس موجود فعلًا في الصفحة المذكورة من الكتاب،
// ولا يقبل كلامًا شخصيًا. لا يستطيع العضو الكتابة في الجدول مباشرة؛ الخادم وحده يكتب بمفتاح الخدمة.
// POST /api/mpost  { b: معرف الكتاب, p: رقم الصفحة, t: النص المقتبس }  مع ترويسة Authorization: Bearer <رمز الدخول>
const fs = require("../lib/fs"), path = require("path");
const ROOT = process.cwd();
let CAT = null;
const norm = s => String(s || "").replace(/[ً-ْٰـ]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
  .replace(/[^ء-يa-zA-Z0-9٠-٩]+/g, " ").replace(/\s+/g, " ").trim();
const sbKey = () => process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
async function sb(p, opt = {}) {
  const key = sbKey(), h = { apikey: key, "Content-Type": "application/json", Prefer: "return=representation" };
  if (!/^sb_/.test(key)) h.Authorization = "Bearer " + key;
  const r = await fetch(process.env.SUPABASE_URL + "/rest/v1/" + p, Object.assign({ headers: h }, opt));
  const t = await r.text(); if (!r.ok) throw new Error(r.status + " " + t.slice(0, 200));
  return t ? JSON.parse(t) : null;
}
async function shard(b, origin) {
  if (!b.vf) { try { return JSON.parse(fs.readFileSync(path.join(ROOT, "data/books", b.id + ".json"), "utf8")); } catch (e) { } }
  try { const r = await fetch((b.vf ? "https://raw.githubusercontent.com/" + (process.env.GITHUB_REPO || "dawah-library/sdsl-library") + "/main/vols/" : origin + "/data/books/") + encodeURIComponent(b.id) + ".json"); if (r.ok) return await r.json(); } catch (e) { }
  return null;
}
async function body(req) {
  if (req.body && typeof req.body === "object") return req.body;
  const chunks = []; for await (const c of req) chunks.push(c);
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"); } catch (e) { return {}; }
}
const CAT0 = () => { if (!CAT) { try { CAT = JSON.parse(fs.readFileSync(path.join(ROOT, "data/catalog.json"), "utf8")); } catch (e) { } } return CAT; };
const out = (res, code, o) => { res.statusCode = code; res.setHeader("content-type", "application/json; charset=utf-8"); res.end(JSON.stringify(o)); };

module.exports = async (req, res) => {
  if (req.method !== "POST") return out(res, 405, { message: "POST فقط" });
  if (require("../lib/rate").limited(req, "mpost", 30, 10 * 60e3)) return out(res, 429, { message: "طلبات كثيرة، حاول بعد قليل." });
  if (!process.env.SUPABASE_URL || !sbKey()) return out(res, 503, { message: "الخادم غير مهيأ للنشر بعد." });
  const tok = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!tok) return out(res, 401, { message: "سجّل الدخول أولًا." });
  const u = await fetch(process.env.SUPABASE_URL + "/auth/v1/user", { headers: { apikey: process.env.SUPABASE_ANON_KEY || sbKey(), Authorization: "Bearer " + tok } });
  if (!u.ok) return out(res, 401, { message: "انتهت الجلسة؛ سجّل الدخول من جديد." });
  const user = await u.json();
  // الأعضاء الموقوفون عن النشر في مجتمع المكتبة (تحددهم الإدارة)
  try { const ban = await sb("community_bans?select=until,reason&user_id=eq." + user.id); const x = ban && ban[0];
    if (x && (!x.until || Date.parse(x.until) > Date.now())) return out(res, 403, { message: "أوقفت إدارة المكتبة النشر من حسابك" + (x.until ? " حتى " + String(x.until).slice(0, 10) : "") + (x.reason ? ": " + x.reason : ".") }); } catch (e) { }
  // إعدادات المجتمع: إيقاف النشر مؤقتًا، أو المراجعة قبل الظهور
  let cset = {}, staff = false, prof = null;
  try { const r = await sb("app_settings?select=value&key=eq.community_open"); cset = (r && r[0] && r[0].value) || {}; const pr = await sb("profiles?select=role,author_id&id=eq." + user.id); prof = pr && pr[0]; staff = !!(prof && /^(admin|partner|editor)$/.test(prof.role)); } catch (e) { }
  if (cset.closed && !staff) return out(res, 403, { message: "النشر في مجتمع المكتبة متوقف مؤقتًا بقرار الإدارة." });
  const q0 = await body(req);
  // حساب الشيخ (عضو مميز بموافقة الإدارة): ينشر ما يشاء نصًا حرًا، ويظهر في «منشورات المشايخ» وفي المجتمع
  if (q0.free) {
    if (!prof || !/^(sheikh|premium|editor|partner|admin)$/.test(prof.role)) return out(res, 403, { message: "النشر الحر لحسابات المشايخ والأعضاء المميزين المعتمدين من الإدارة فقط." });
    const text = String(q0.text || "").replace(/\r/g, "").trim();
    if (text.length < 10 || text.length > 6000) return out(res, 400, { message: "اكتب منشورًا بين ١٠ و٦٠٠٠ حرف." });
    const isSh = prof.role === "sheikh"; let nm = isSh ? "الشيخ" : "عضو";
    if (!isSh) { try { const pg0 = await sb("profiles?select=name&id=eq." + user.id); if (pg0 && pg0[0] && pg0[0].name) nm = pg0[0].name; } catch (e) { } }
    try { const pg = await sb("member_pages?select=name&user_id=eq." + user.id); if (pg && pg[0] && isSh) nm = pg[0].name; if (isSh && prof.author_id && CAT0()) { const a = CAT0().authors.find(x => x.id === prof.author_id); if (a) nm = a.name; } } catch (e) { }
    try {
      const r = await sb("member_posts", { method: "POST", body: JSON.stringify({ user_id: user.id, user_name: nm, body: text, quote: null, sheikh: isSh, author_id: prof.author_id || null }) });
      try { const { notify, escH } = require("../lib/tg"); await require("../lib/nrouter").event("community-post", nm + "|" + text.slice(0, 60), `🕌 <b>منشور جديد من ${isSh ? "حساب شيخ" : "عضو مميز"}</b>: ${escH(nm)}\n${escH(text.slice(0, 300))}`, "#/posts?k=posts", "important"); } catch (e) { }
      return out(res, 200, { post: r[0] });
    } catch (e) { console.error("mpost free", e.message); return out(res, 500, { message: "تعذر النشر الآن." }); }
  }
  const q = q0, bid = String(q.b || "").slice(0, 80), p = parseInt(q.p, 10), t = String(q.t || "").replace(/\s+/g, " ").trim();
  if (!bid || !(p > 0) || t.length < 20) return out(res, 400, { message: "حدّد فقرة من الكتاب (عشرون حرفًا على الأقل)." });
  if (t.length > 1500) return out(res, 400, { message: "المختارة طويلة؛ الحد ١٥٠٠ حرف." });
  if (!CAT) CAT = JSON.parse(fs.readFileSync(path.join(ROOT, "data/catalog.json"), "utf8"));
  const b = CAT.books.find(x => x.id === bid);
  if (!b) return out(res, 404, { message: "الكتاب غير موجود في المكتبة." });
  const origin = "https://" + (req.headers.host || "dawahlibrary.org"), sh = await shard(b, origin);
  if (!sh || !sh.pages) return out(res, 503, { message: "تعذر التحقق من نص الكتاب الآن." });
  // المقتبس يجب أن يكون من الصفحة نفسها (أو ممتدًا إلى التالية)
  const hay = norm((sh.pages[p - 1] || "") + " " + (sh.pages[p] || "")), needle = norm(t);
  if (!needle || !hay.includes(needle)) return out(res, 422, { message: "النشر مقصور على المختارات من الكتب: حدّد النص من صفحة الكتاب نفسها دون تغيير." });
  const au = (CAT.authors.find(a => a.id === b.authorId) || {}).name || "";
  const pl = sh.pl && sh.pl[p - 1] || "";
  let name = "عضو";
  try { const pg = await sb("member_pages?select=name&user_id=eq." + user.id); if (pg && pg[0]) name = pg[0].name; else name = (user.user_metadata && (user.user_metadata.name || user.user_metadata.full_name)) || name; } catch (e) { }
  // حد بسيط لمنع الإغراق: عشرون مختارة في الساعة
  try { const since = new Date(Date.now() - 3600e3).toISOString(); const n = await sb("member_posts?select=id&user_id=eq." + user.id + "&created_at=gte." + since); if (n && n.length >= 20) return out(res, 429, { message: "بلغت حد النشر لهذه الساعة؛ حاول لاحقًا." }); } catch (e) { }
  const row = { user_id: user.id, user_name: name, body: "", quote: { b: bid, p, pl, t, title: b.setTitle || b.title, au } };
  if (cset.premod && !staff) { row.hidden = true; row.hidden_reason = "بانتظار مراجعة الإدارة"; }
  try {
    const r = await sb("member_posts", { method: "POST", body: JSON.stringify(row) });
    try { const { notify, escH } = require("../lib/tg"); await require("../lib/nrouter").event("community-post", name + "|" + t.slice(0, 60), `📖 <b>منشور جديد في مجتمع المكتبة</b> من ${escH(name)}\n«${escH(t.slice(0, 200))}${t.length > 200 ? "…" : ""}»\n— ${escH(row.quote.title)}\n<a href="https://dawahlibrary.org/community?k=admin">مراقبة المجتمع</a>`, "#/community?k=admin", "important"); } catch (e) { }
    return out(res, 200, { post: r[0], pending: !!row.hidden });
  }
  catch (e) { console.error("mpost", e.message); return out(res, 500, { message: "تعذر النشر الآن." }); }
};
