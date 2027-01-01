// دالة خادم: نص الكتاب المخفي (وفهرسه) من مخزن R2 الخاص، خلف تحقق إداري في الخادم.
// GET /api/booktext?b=<id>[&idx=1]   مع Authorization: Bearer <رمز الدخول>
// GET /api/booktext?b=<id>&draft=1   مسودة التفريغ من tfedit/<id>.json (للموظفين دائمًا، مخفيًا كان الكتاب أو ظاهرًا)
// GET /api/booktext?b=<id>&check=1   وجود الكائن فقط (بلا محتوى)، للمشغّل والتحقق
// مفاتيح المخزن: books/<id>.json (النص) و idx/<id>.json (الفهرس).
// المتغيرات: R2_ACCOUNT_ID، R2_ACCESS_KEY_ID، R2_SECRET_ACCESS_KEY، R2_BUCKET،
//            SUPABASE_URL، SUPABASE_ANON_KEY، و(للتسجيل) SUPABASE_SECRET_KEY
// قاعدة الفشل: أي شك في الهوية أو في الدور = رفض. والكتاب غير المخفي لا يُخدَم من هنا
// (يبقى على مساره العام data/books/<id>.json) حتى لا يصير هذا المسار بابًا خلفيًا يلتف على حاجز آخر.
const crypto = require("crypto");
const fs = require("../lib/fs"), path = require("path");

const E = k => (process.env[k] || "").trim();
const hmac = (k, s) => crypto.createHmac("sha256", k).update(s).digest();
const sha = s => crypto.createHash("sha256").update(s).digest("hex");
const enc = s => encodeURIComponent(s).replace(/[!'()*]/g, c => "%" + c.charCodeAt(0).toString(16).toUpperCase());

// توقيع رابط GET بطريقة AWS SigV4 (نفس دالة api/pages.js، مقصورة على ما نحتاجه)
function presign(key, ttl) {
  const host = E("R2_ACCOUNT_ID") + ".r2.cloudflarestorage.com", now = new Date();
  const amz = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, ""), day = amz.slice(0, 8);
  const scope = `${day}/auto/s3/aws4_request`, p = "/" + E("R2_BUCKET") + "/" + key.split("/").map(enc).join("/");
  const q = { "X-Amz-Algorithm": "AWS4-HMAC-SHA256", "X-Amz-Credential": E("R2_ACCESS_KEY_ID") + "/" + scope, "X-Amz-Date": amz, "X-Amz-Expires": String(ttl), "X-Amz-SignedHeaders": "host" };
  const qs = Object.keys(q).sort().map(k => enc(k) + "=" + enc(q[k])).join("&");
  const canon = ["GET", p, qs, "host:" + host + "\n", "host", "UNSIGNED-PAYLOAD"].join("\n");
  const sts = ["AWS4-HMAC-SHA256", amz, scope, sha(canon)].join("\n");
  const kSig = hmac(hmac(hmac(hmac("AWS4" + E("R2_SECRET_ACCESS_KEY"), day), "auto"), "s3"), "aws4_request");
  return `https://${host}${p}?${qs}&X-Amz-Signature=${crypto.createHmac("sha256", kSig).update(sts).digest("hex")}`;
}

// الكتاب المخفي كما في الفهرس: تعذّر القراءة أو غياب المعرّف = ليس مخفيًا هنا (فلا نخدمه من هذا المسار)
function isHidden(b) {
  try {
    const cat = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data/catalog.json"), "utf8"));
    const x = (cat.books || []).find(y => y.id === b);
    return !!(x && x.hidden);
  } catch (e) { return false; }
}

// من هو صاحب الرمز؟ الدور يُقرأ من profiles بصلاحية رمز المستخدم نفسه، لا من أي راية في المتصفح.
// المقبول: admin، editor، والمفوَّض الذي يملك edit أو tafrigh_upload.
async function who(tok) {
  if (!tok) return null;
  try {
    const u = await fetch(E("SUPABASE_URL") + "/auth/v1/user", { headers: { apikey: E("SUPABASE_ANON_KEY"), Authorization: "Bearer " + tok } });
    if (!u.ok) return null;
    const id = (await u.json()).id;
    if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return null;
    const r = await fetch(E("SUPABASE_URL") + "/rest/v1/profiles?select=role,perms&id=eq." + id, { headers: { apikey: E("SUPABASE_ANON_KEY"), Authorization: "Bearer " + tok } });
    const rows = r.ok ? await r.json() : [], row = rows[0] || {};
    const role = row.role === "partner" ? "admin" : row.role, perms = Array.isArray(row.perms) ? row.perms : [];
    if (role === "admin" || role === "editor") return { id, role };
    if (perms.includes("edit") || perms.includes("tafrigh_upload")) return { id, role: "delegate" };
    return null;
  } catch (e) { return null; }
}

// تسجيل القراءة الإدارية في Supabase (صف لكل قراءة؛ الحجم صغير: إدارة فقط). فشل التسجيل لا يمنع القراءة.
async function logRead(who, b, kind) {
  const url = E("SUPABASE_URL"), key = E("SUPABASE_SECRET_KEY");
  if (!url || !key) return;
  const k = "bt:" + new Date().toISOString().slice(0, 10) + ":" + Math.random().toString(36).slice(2, 10);
  const v = { b, u: String(who.id).slice(0, 8), r: who.role, k: kind, t: new Date().toISOString() };
  const p = fetch(url + "/rest/v1/notify_state", { method: "POST", headers: { apikey: key, Authorization: "Bearer " + key, "content-type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify({ k, v }) }).catch(() => { });
  try { await Promise.race([p, new Promise(r => setTimeout(r, 800))]); } catch (e) { }
}

module.exports = async (req, res) => {
  const out = (c, o) => { res.statusCode = c; res.setHeader("content-type", "application/json; charset=utf-8"); res.setHeader("cache-control", "private, no-store"); res.setHeader("vary", "authorization"); res.end(JSON.stringify(o)); };
  if (!E("R2_ACCOUNT_ID") || !E("R2_ACCESS_KEY_ID") || !E("R2_SECRET_ACCESS_KEY") || !E("R2_BUCKET")) return out(503, { message: "مخزن النصوص غير مهيأ بعد." });
  const sp = new URL(req.url, "http://x").searchParams, b = sp.get("b") || "";
  if (!/^[A-Za-z0-9_.-]{1,80}$/.test(b)) return out(400, { message: "كتاب غير صالح." });
  const draft = sp.get("draft") === "1";
  if (!draft && !isHidden(b)) return out(404, { message: "هذا الكتاب ليس مخفيًا؛ نصه على مساره العام." });
  const tok = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  const me = await who(tok);
  if (!me) return out(401, { message: "نص هذا الكتاب للإدارة والمحررين." });
  const kind = draft ? "draft" : (sp.get("idx") ? "idx" : "text");
  const key = draft ? "tfedit/" + b + ".json" : ((kind === "idx" ? "idx/" : "books/") + b + ".json");
  if (sp.get("check")) {
    try { const r = await fetch(presign(key, 60), { headers: { Range: "bytes=0-0" } }); return out(200, { book: b, kind, exists: r.ok, status: r.status }); }
    catch (e) { return out(502, { book: b, kind, exists: false, error: String(e && e.message || e) }); }
  }
  let r;
  try { r = await fetch(presign(key, 60)); } catch (e) { return out(502, { message: "تعذر الوصول إلى المخزن." }); }
  if (r.status === 404) return out(404, { message: kind === "draft" ? "لا مسودة لهذا الكتاب في المخزن." : (kind === "idx" ? "لا فهرس لهذا الكتاب في المخزن." : "لا نص لهذا الكتاب في المخزن.") });
  if (!r.ok) return out(502, { message: "تعذر قراءة النص من المخزن (" + r.status + ")." });
  const body = Buffer.from(await r.arrayBuffer());
  await logRead(me, b, kind);
  res.statusCode = 200;
  res.setHeader("content-type", "application/json; charset=utf-8");
  res.setHeader("cache-control", "private, no-store");
  res.setHeader("vary", "authorization");
  res.end(body);
};
