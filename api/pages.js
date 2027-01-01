// دالة خادم: روابط مؤقتة موقَّعة لصور صفحات الكتاب المصور في مخزن R2 الخاص.
// قرار المالك 73349588 (٧ ديسمبر ٢٠٢٦): تُعرض صور الصفحات لكل زائر بجوار النص، مع اسم الدار والمؤلف دون نسبتها إلينا، لكتب غير مخفية فقط.
// قرار المالك 73377350: تنزيل الكتاب المصور كاملًا (pdf=1) PDF لكل زائر أيضًا؛ الكتاب المخفي يبقى للأعضاء.
// GET /api/pages?b=<كتاب>&from=<أول صفحة>&n=<عدد>[&pdf=1]  مع ترويسة Authorization: Bearer <رمز الدخول>
// متغيرات Vercel: R2_ACCOUNT_ID، R2_ACCESS_KEY_ID، R2_SECRET_ACCESS_KEY، R2_BUCKET، SUPABASE_URL، SUPABASE_ANON_KEY
const crypto = require("crypto");
const fs = require("../lib/fs"), path = require("path");
let HID = null, HIDT = 0, SCN = null;
function dlOn() { try { return JSON.parse(fs.readFileSync(path.join(process.cwd(), "data/switches.json"), "utf8")).s.downloads === true; } catch (e) { return false; } }
// معرّفات الكتب المخفية من الفهرس (تُخزَّن دقيقة واحدة)؛ تعذّر القراءة يُعامل كأن الكتاب مخفي (فشل مغلق)
function hidden(b) {
  try {
    if (!HID || Date.now() - HIDT > 60e3) { const cat = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data/catalog.json"), "utf8")); SCN = new Set(cat.books.filter(x => x.scan && !x.hidden).map(x => x.scan)); /* مصورةٌ يعرضها كتاب ظاهر (scan) */ HID = new Map(cat.books.map(x => [x.id, { h: !!x.hidden && !SCN.has(x.id), n: x.img === "r2" ? (x.imgN | 0) : 0 }])); HIDT = Date.now(); }
    return HID.has(b) ? HID.get(b).h : true;
  } catch (e) { return true; }
}
// عدد الصفحات المنشورة للكتاب (imgN في الفهرس)؛ غير معروف = 0 (فشل مغلق)
function pageCount(b) { hidden(b); return (HID && HID.get(b) && HID.get(b).n) || 0; }
const E = k => (process.env[k] || "").trim();
const hmac = (k, s) => crypto.createHmac("sha256", k).update(s).digest();
const sha = s => crypto.createHash("sha256").update(s).digest("hex");
const enc = s => encodeURIComponent(s).replace(/[!'()*]/g, c => "%" + c.charCodeAt(0).toString(16).toUpperCase());

// توقيع رابط GET بطريقة AWS SigV4 (يقبلها R2)
function presign(key, ttl, extra) {
  const host = E("R2_ACCOUNT_ID") + ".r2.cloudflarestorage.com", now = new Date();
  const amz = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, ""), day = amz.slice(0, 8);
  const scope = `${day}/auto/s3/aws4_request`, path = "/" + E("R2_BUCKET") + (key ? "/" + key.split("/").map(enc).join("/") : "");
  const q = Object.assign({}, extra || {}, { "X-Amz-Algorithm": "AWS4-HMAC-SHA256", "X-Amz-Credential": E("R2_ACCESS_KEY_ID") + "/" + scope, "X-Amz-Date": amz, "X-Amz-Expires": String(ttl), "X-Amz-SignedHeaders": "host" });
  const qs = Object.keys(q).sort().map(k => enc(k) + "=" + enc(q[k])).join("&");
  const canon = ["GET", path, qs, "host:" + host + "\n", "host", "UNSIGNED-PAYLOAD"].join("\n");
  const sts = ["AWS4-HMAC-SHA256", amz, scope, sha(canon)].join("\n");
  const kSig = hmac(hmac(hmac(hmac("AWS4" + E("R2_SECRET_ACCESS_KEY"), day), "auto"), "s3"), "aws4_request");
  return `https://${host}${path}?${qs}&X-Amz-Signature=${crypto.createHmac("sha256", kSig).update(sts).digest("hex")}`;
}

async function isAdm(tok) {
  if (!tok) return false;
  try {
    const u = await fetch(E("SUPABASE_URL") + "/auth/v1/user", { headers: { apikey: E("SUPABASE_ANON_KEY"), Authorization: "Bearer " + tok } });
    const id = u.ok ? (await u.json()).id : "";
    if (id && /^[0-9a-f-]{36}$/i.test(id)) {
      const r = await fetch(E("SUPABASE_URL") + "/rest/v1/profiles?select=role&id=eq." + id, { headers: { apikey: E("SUPABASE_ANON_KEY"), Authorization: "Bearer " + tok } });
      const j = r.ok ? await r.json() : []; return !!(j[0] && j[0].role === "admin");
    }
  } catch (e) { return false; }
  return false;
}
function murihatItem(id) { try { const j = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data/murihat.json"), "utf8")); return (j.items || []).find(x => x.id === id) || null; } catch (e) { return null; } }
function murihatOpen() { try { return JSON.parse(fs.readFileSync(path.join(process.cwd(), "data/switches.json"), "utf8")).s.murihat === true; } catch (e) { return false; } }

module.exports = async (req, res) => {
  const out = (c, o) => { res.statusCode = c; res.setHeader("content-type", "application/json; charset=utf-8"); res.setHeader("cache-control", "private, no-store"); res.end(JSON.stringify(o)); };
  if (!E("R2_ACCOUNT_ID") || !E("R2_ACCESS_KEY_ID") || !E("R2_SECRET_ACCESS_KEY") || !E("R2_BUCKET")) return out(503, { message: "مخزن الكتب المصورة غير مهيأ بعد." });
  // فحص صحة مفاتيح المخزن (لا يكشف شيئًا): /api/pages?check=1
  if (new URL(req.url, "http://x").searchParams.get("check")) {
    const ob = new URL(req.url, "http://x").searchParams.get("obj") || "";
    if (/^[A-Za-z0-9_-]{1,80}$/.test(ob)) {  // هل نسخة الكتاب المصور وصورة صفحته الأولى محفوظتان في المخزن؟ (وجود فقط، بلا محتوى)
      const has = async k => (await fetch(presign(k, 60), { headers: { Range: "bytes=0-0" } })).ok;
      return out(200, { pdf: await has("books/" + ob + "/book.pdf"), p1: await has("books/" + ob + "/p0001.webp") });
    }
    try { const r = await fetch(presign("", 60, { "list-type": "2", "max-keys": "1" })); return out(r.ok ? 200 : 502, { ok: r.ok, status: r.status }); }
    catch (e) { return out(502, { ok: false, error: e.message }); }
  }
  // مرئيات المكتبة: GET /api/pages?mv=<معرّف المقطع>. المعتمد للزائر فقط إن فُتح المفتاح s.murihat؛ وغير ذلك للمدير (يُتحقق من دوره في الخادم). فشل = رفض
  { const mid = new URL(req.url, "http://x").searchParams.get("mv");
    if (mid !== null) {
      if (!/^[A-Za-z0-9_-]{1,80}$/.test(mid)) return out(400, { message: "مقطع غير صالح." });
      const it = murihatItem(mid); if (!it || !it.r2) return out(404, { message: "لا مقطع." });
      const pub = it.st === "approved" && murihatOpen();
      if (!pub && !(await isAdm(String(req.headers.authorization || "").replace(/^Bearer\s+/i, "")))) return out(401, { message: "هذا المقطع غير متاح." });
      const o = { src: presign("murihat/" + mid + "/" + it.r2, 3600), ttl: 3600 }; if (it.th) o.th = presign("murihat/" + mid + "/th.jpg", 3600);
      return out(200, o);
    } }
  const sp = new URL(req.url, "http://x").searchParams, b = sp.get("b") || "";
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(b)) return out(400, { message: "كتاب غير صالح." });
  const tok = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  // زائر بلا حساب: صور صفحات الكتب غير المخفية وتنزيلها؛ المخفي للأعضاء
  // الكتاب المخفي: للمدير فقط، يتحقق الخادم من دوره في profiles بصلاحية رمز المستخدم نفسه؛ أي فشل = رفض
  if (hidden(b)) {
    let ok = false;
    if (tok) { try {
      const u = await fetch(E("SUPABASE_URL") + "/auth/v1/user", { headers: { apikey: E("SUPABASE_ANON_KEY"), Authorization: "Bearer " + tok } });
      const id = u.ok ? (await u.json()).id : "";
      if (id && /^[0-9a-f-]{36}$/i.test(id)) {
        const r = await fetch(E("SUPABASE_URL") + "/rest/v1/profiles?select=role&id=eq." + id, { headers: { apikey: E("SUPABASE_ANON_KEY"), Authorization: "Bearer " + tok } });
        const j = r.ok ? await r.json() : []; ok = !!(j[0] && j[0].role === "admin");
      }
    } catch (e) { ok = false; } }
    if (!ok) return out(401, { message: "هذه النسخة غير متاحة." });
  }
  // تنزيل الكتاب المصور موقوف مؤقتًا بقرار المالك 73409790: المفتاح data/switches.json ← s.downloads=true يعيده (صور الصفحات للقراءة غير متأثرة)
  if (sp.get("pdf") && !dlOn()) return out(403, { message: "تنزيل الكتب موقوف مؤقتًا. القراءة في الموقع متاحة." });
  const cnt = pageCount(b); if (!cnt) return out(404, { message: "لا صور منشورة لهذا الكتاب." });
  const from = Math.max(1, parseInt(sp.get("from") || "1", 10)); if (from > cnt) return out(404, { message: "صفحة غير منشورة." });
  const n = Math.min(tok ? 30 : 12, cnt - from + 1, Math.max(1, parseInt(sp.get("n") || "10", 10)));
  const ttl = 3600, urls = {};
  for (let p = from; p < from + n; p++) urls[p] = presign(`books/${b}/p${String(p).padStart(4, "0")}.webp`, ttl);
  const o = { urls, ttl };
  if (sp.get("pdf")) o.pdf = presign(`books/${b}/book.pdf`, ttl, { "response-content-disposition": `attachment; filename="${b}.pdf"` });
  out(200, o);
};
