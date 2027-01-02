// دالة خادم Vercel: روابط رفع مؤقتة إلى مخزن R2 لمهام GitHub Actions في مستودع المكتبة فقط.
// تثبت المهمة هويتها برمز OIDC من GitHub (لا مفاتيح في GitHub)، فيتحقق الخادم من توقيعه ومن أنه صادر لمستودعنا وفرعه الرئيس.
// POST /api/r2put  { keys: ["books/<id>/p0001.webp", ...] }  مع ترويسة Authorization: Bearer <رمز OIDC>
const crypto = require("crypto");
const { verifyOidc } = require("../lib/oidc");
const E = k => (process.env[k] || "").trim();
const hmac = (k, s) => crypto.createHmac("sha256", k).update(s).digest();
const sha = s => crypto.createHash("sha256").update(s).digest("hex");
const enc = s => encodeURIComponent(s).replace(/[!'()*]/g, c => "%" + c.charCodeAt(0).toString(16).toUpperCase());

function presignGet(key, ttl) { return presignPut(key, ttl, "GET"); }
function presignPut(key, ttl, method) {
  const host = E("R2_ACCOUNT_ID") + ".r2.cloudflarestorage.com";
  const amz = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, ""), day = amz.slice(0, 8);
  const scope = `${day}/auto/s3/aws4_request`, path = "/" + E("R2_BUCKET") + "/" + key.split("/").map(enc).join("/");
  const q = { "X-Amz-Algorithm": "AWS4-HMAC-SHA256", "X-Amz-Credential": E("R2_ACCESS_KEY_ID") + "/" + scope, "X-Amz-Date": amz, "X-Amz-Expires": String(ttl), "X-Amz-SignedHeaders": "host" };
  const qs = Object.keys(q).sort().map(k => enc(k) + "=" + enc(q[k])).join("&");
  const canon = [method || "PUT", path, qs, "host:" + host + "\n", "host", "UNSIGNED-PAYLOAD"].join("\n");
  const sts = ["AWS4-HMAC-SHA256", amz, scope, sha(canon)].join("\n");
  const kSig = hmac(hmac(hmac(hmac("AWS4" + E("R2_SECRET_ACCESS_KEY"), day), "auto"), "s3"), "aws4_request");
  return `https://${host}${path}?${qs}&X-Amz-Signature=${crypto.createHmac("sha256", kSig).update(sts).digest("hex")}`;
}

module.exports = async (req, res) => {
  const out = (c, o) => { res.statusCode = c; res.setHeader("content-type", "application/json; charset=utf-8"); res.setHeader("cache-control", "no-store"); res.end(JSON.stringify(o)); };
  // GET ?f=<اسم الملف>: رابط تنزيل مؤقت (10 دقائق) لكتاب في صندوق الرفع الخاص (Supabase Storage)، لمهام التحويل فقط.
  // (دُمج هنا لأن خطة Vercel المجانية تسمح باثنتي عشرة دالة فقط)
  if (req.method === "GET" && /[?&]adx=1/.test(req.url || "")) {
    // فهرس بحث الإدارة (الصفحات الإدارية والكتب المخفية): للمشرفين فقط (admin/editor) وبتحقق الخادم من الدور، ولا يوجد في أي ملف عام.
    const u = await require("../lib/auth").userOf(req).catch(() => null); if (!u || !/^(admin|editor)$/.test(u.role || "")) return out(401, { message: "staff only" });
    try { return out(200, { items: await require("../lib/adminidx").build() }); } catch (e) { return out(502, { message: "adx failed" }); }
  }
  if (req.method === "GET" && /[?&]pv(pdf)?=/.test(req.url || "")) {
    // قارئ المراجعة الخاص: نص صفحة أو رابط مصورة من prep/ للمشرفين فقط (admin/editor برمز دخول الموقع)؛ لا يُنسخ إلى المستودع العام.
    const u = await require("../lib/auth").userOf(req); if (!u || !/^(admin|editor)$/.test(u.role || "")) return out(401, { message: "staff only" });
    const sp = new URL(req.url, "http://x").searchParams, pdf = sp.get("pvpdf") || "", pv = sp.get("pv") || "";
    if (pdf) { if (!/^[A-Za-z0-9_-]{1,40}$/.test(pdf)) return out(400, { message: "bad id" }); return out(200, { url: presignGet("prep/" + pdf + "/book.pdf", 900) }); }
    const m = /^([A-Za-z0-9_-]{1,40}):(\d{1,4})$/.exec(pv); if (!m) return out(400, { message: "bad page" });
    try { const r = await fetch(presignGet("prep/" + m[1] + "/txt/p" + m[2].padStart(4, "0") + ".txt", 300)); if (!r.ok) return out(404, { message: "no page" }); return out(200, { text: await r.text() }); } catch (e) { return out(502, { message: "fetch failed" }); }
  }
  if (req.method === "GET") {
    try { await verifyOidc(String(req.headers.authorization || "").replace(/^Bearer\s+/i, "")); } catch (e) { return out(403, { message: "forbidden", why: String((e && e.message) || e).slice(0, 40) }); }  // سبب الرفض يظهر لصاحب الرمز وحده، ليمكن تشخيص الشرط الساقط
    const bk = new URL(req.url, "http://x").searchParams.get("pdf") || "";
    if (bk) {  // نسخة الكتاب المصور من مخزن R2 الخاص (لإعادة التحويل أو إكمال المراجعة)
      if (!/^[A-Za-z0-9_-]{1,80}$/.test(bk)) return out(400, { message: "bad id" });
      return out(200, { url: presignGet("books/" + bk + "/book.pdf", 900) });
    }
    const dbd = new URL(req.url, "http://x").searchParams.get("db") || "";
    if (dbd) {  // نسخة قاعدة البيانات الاحتياطية (backups/db/<التاريخ>.json.gz) لاختبار الاستعادة
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dbd)) return out(400, { message: "bad date" });
      return out(200, { url: presignGet("backups/db/" + dbd + ".json.gz", 900) });
    }
    const prp = new URL(req.url, "http://x").searchParams.get("prep") || "";
    if (prp) {  // النسخة المصورة في مسار التجهيز الخاص (prep/<id>/book.pdf) لمهام التحويل المجاني
      if (!/^[A-Za-z0-9_-]{1,80}$/.test(prp)) return out(400, { message: "bad id" });
      return out(200, { url: presignGet("prep/" + prp + "/book.pdf", 900) });
    }
    const prm = new URL(req.url, "http://x").searchParams.get("prepm") || "";
    if (prm) {  // بيانات كتاب مسار التجهيز (prep/<id>/meta.json) لمتابعة التقدم والاستئناف
      if (!/^[A-Za-z0-9_-]{1,80}$/.test(prm)) return out(400, { message: "bad id" });
      return out(200, { url: presignGet("prep/" + prm + "/meta.json", 900) });
    }
    const prs = new URL(req.url, "http://x").searchParams.get("prepts") || "";
    if (prs) {  // روابط قراءة لصفحات متتالية دفعة واحدة <id>:<من>-<إلى> (حتى ١٠٠٠ صفحة): استدعاء دالة واحد بدل استدعاء لكل صفحة
      const mm = /^([A-Za-z0-9_-]{1,80}):(\d{1,5})-(\d{1,5})$/.exec(prs);
      if (!mm || +mm[3] < +mm[2] || +mm[3] - +mm[2] >= 1000) return out(400, { message: "bad range" });
      const urls = {}; for (let i = +mm[2]; i <= +mm[3]; i++) urls[i] = presignGet("prep/" + mm[1] + "/txt/p" + String(i).padStart(4, "0") + ".txt", 3600);
      return out(200, { urls });
    }
    const prt = new URL(req.url, "http://x").searchParams.get("prept") || "";
    if (prt) {  // صفحة نص واحدة من مسار التجهيز (prep/<id>/txt/pNNNN.txt) للمعاينة والتدقيق — بصيغة <id>:NNNN
      const mm = /^([A-Za-z0-9_-]{1,80}):(\d{1,5})$/.exec(prt);
      if (!mm) return out(400, { message: "bad ref" });
      return out(200, { url: presignGet("prep/" + mm[1] + "/txt/p" + mm[2].padStart(4, "0") + ".txt", 900) });
    }
    const rf = new URL(req.url, "http://x").searchParams.get("rf") || "";
    if (rf) {  // نسخة الملف المؤرشفة في R2 (inbox-archive/<الاسم>): تنزيل بلا رسوم نقل، للمهام أولًا
      if (!/^(up[0-9a-z]{4,30}\.pdf|au[0-9a-z]{4,30}\.(mp3|m4a|aac|ogg|opus|wav|webm|flac|amr|3gp|mp4|mov|mkv|avi|wmv|mpeg|mpg)|[A-Za-z0-9._-]{1,120}\.json)$/.test(rf)) return out(400, { message: "bad name" });
      return out(200, { url: presignGet("inbox-archive/" + rf, 900) });
    }
    const ex = new URL(req.url, "http://x").searchParams.get("ex") || "";
    if (ex) {  // توقيع قراءة لمفتاح نص أو فهرس كتاب (books|idx|tfedit)/<id>.json — للتحقق من الوجود بنطاق bytes=0-0 بلا جلسة بشرية
      if (!/^(books|idx|tfedit)\/[A-Za-z0-9_-]{1,80}\.json$/.test(ex)) return out(400, { message: "bad key" });
      return out(200, { url: presignGet(ex, 900), key: ex });
    }
    const name = new URL(req.url, "http://x").searchParams.get("f") || "";
    if (!/^(up[0-9a-z]{4,30}\.pdf|au[0-9a-z]{4,30}\.(mp3|m4a|aac|ogg|opus|wav|webm|flac|amr|3gp|mp4|mov|mkv|avi|wmv|mpeg|mpg))$/.test(name)) return out(400, { message: "bad name" });
    const key = E("SUPABASE_SECRET_KEY") || E("SUPABASE_SERVICE_ROLE_KEY");
    // المفاتيح الجديدة (sb_secret_) تُقبل في ترويسة apikey وحدها، وبعض خوادم التخزين تطلبها في Authorization أيضًا: نجرّب الطريقتين
    let last = "";
    for (const auth of [false, true]) {
      const h = { apikey: key, "content-type": "application/json" };
      if (auth || !/^sb_/.test(key)) h.Authorization = "Bearer " + key;
      const r = await fetch(E("SUPABASE_URL").replace(/\/+$/, "") + "/storage/v1/object/sign/inbox/" + name, { method: "POST", headers: h, body: JSON.stringify({ expiresIn: 600 }) });
      const j = await r.json().catch(() => ({}));
      const su = j.signedURL || j.signedUrl;
      if (r.ok && su) return out(200, { url: /^https?:/.test(su) ? su : E("SUPABASE_URL").replace(/\/+$/, "") + "/storage/v1" + su });
      last = r.status + " " + String(j.message || j.error || "").slice(0, 80);
      if (!/^sb_/.test(key)) break;
    }
    return out(404, { message: "not found", detail: last });
  }
  if (req.method === "DELETE") {
    // حذف كتاب من مسار التجهيز الخاص (prep/<id>/) بأمر المالك — لمهام Actions فقط برمز OIDC
    try { await verifyOidc(String(req.headers.authorization || "").replace(/^Bearer\s+/i, "")); } catch (e) { return out(403, { message: "forbidden", why: String((e && e.message) || e).slice(0, 40) }); }  // سبب الرفض يظهر لصاحب الرمز وحده، ليمكن تشخيص الشرط الساقط
    const prd = new URL(req.url, "http://x").searchParams.get("prep") || "";
    if (!/^[A-Za-z0-9_-]{1,80}$/.test(prd)) return out(400, { message: "bad id" });
    const np = Math.min(2000, parseInt(new URL(req.url, "http://x").searchParams.get("pages") || "0", 10) || 0);
    const dk = ["prep/" + prd + "/book.pdf", "prep/" + prd + "/meta.json"];
    for (let i = 1; i <= np; i++) dk.push("prep/" + prd + "/txt/p" + String(i).padStart(4, "0") + ".txt");
    const durls = {}; dk.forEach(k => { durls[k] = presignPut(k, 900, "DELETE"); });
    return out(200, { urls: durls });
  }
  if (req.method !== "POST") return out(405, { message: "POST فقط" });
  if (!E("R2_ACCOUNT_ID") || !E("R2_ACCESS_KEY_ID") || !E("R2_SECRET_ACCESS_KEY") || !E("R2_BUCKET")) return out(503, { message: "R2 غير مهيأ" });
  try { await verifyOidc(String(req.headers.authorization || "").replace(/^Bearer\s+/i, "")); }
  catch (e) { return out(403, { message: "هوية غير مقبولة: " + e.message }); }
  let body = req.body;
  if (!body || typeof body !== "object") { const ch = []; for await (const c of req) ch.push(c); try { body = JSON.parse(Buffer.concat(ch).toString() || "{}"); } catch (e) { body = {}; } }
  // فحص وجود نصوص وفهارس الكتب: روابط قراءة موقّعة لمجموعة مفاتيح (حتى 200) في استدعاء واحد،
  // فيجري سير العمل الفحص بنطاق bytes=0-0 على R2 مباشرة (بلا جلسة بشرية وبلا استهلاك حد الاستدعاءات الفرعية للدالة).
  const chk = (Array.isArray(body.check) ? body.check : []).filter(k => typeof k === "string" && /^(books|idx|tfedit)\/[A-Za-z0-9_-]{1,80}\.json$/.test(k)).slice(0, 200);
  if (chk.length) { const cu = {}; chk.forEach(k => { cu[k] = presignGet(k, 900); }); return out(200, { check: cu }); }
  // صور الكتب وملفاتها، والنسخة الاحتياطية الأسبوعية لقاعدة البيانات (tools/db-backup.py)
  const keys = (body.keys || []).filter(k => /^murihat\/[A-Za-z0-9_-]{1,80}\/(video\.(mp4|webm|mov)|th\.jpg)$/.test(k) || /^books\/[A-Za-z0-9_-]{1,80}\/(p\d{4}\.webp|book\.pdf)$/.test(k) || /^(books|idx|tfedit)\/[A-Za-z0-9_-]{1,80}\.json$/.test(k) || /^backups\/db\/\d{4}-\d{2}-\d{2}\.json\.gz$/.test(k) || /^inbox-archive\/[A-Za-z0-9._-]{1,120}$/.test(k) || /^prep\/[A-Za-z0-9_-]{1,80}\/(book\.pdf|book\.epub|meta\.json|txt\/p\d{5}\.txt|txt\/p\d{4}\.txt)$/.test(k)).slice(0, 200);
  const urls = {}; keys.forEach(k => { urls[k] = presignPut(k, 3600); });
  out(200, { urls });
};
