// دالة خادم: كتابة نص الكتاب المخفي (وفهرسه) في مخزن R2 الخاص — لا في المستودع العام.
// POST /api/bookwrite  {b, op:"page"|"full"|"del", i?, text?, pages?, toc?, pl?, rev}
//   Authorization: Bearer <رمز الدخول>  — تحقق خادمي كـ/api/booktext (admin، editor، أو مفوَّض edit/tafrigh_upload)
//   rev: رقم النسخة التي قرأها العميل. اختلافه = 409 ومعه rev الحالي (لا كتابة صامتة فوق تعديل غيره).
// مفاتيح المخزن: books/<id>.json، والمانيفست books/_manifest.json.
// المتغيرات: R2_ACCOUNT_ID، R2_ACCESS_KEY_ID، R2_SECRET_ACCESS_KEY، R2_BUCKET، SUPABASE_URL، SUPABASE_ANON_KEY، SUPABASE_SECRET_KEY
const crypto = require("crypto");
const fs = require("../lib/fs"), path = require("path");

const E = k => (process.env[k] || "").trim();
const hmac = (k, s) => crypto.createHmac("sha256", k).update(s).digest();
const sha = s => crypto.createHash("sha256").update(s).digest("hex");
const enc = s => encodeURIComponent(s).replace(/[!'()*]/g, c => "%" + c.charCodeAt(0).toString(16).toUpperCase());

function presign(key, ttl, method) {
  const host = E("R2_ACCOUNT_ID") + ".r2.cloudflarestorage.com", now = new Date();
  const amz = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, ""), day = amz.slice(0, 8);
  const scope = `${day}/auto/s3/aws4_request`, p = "/" + E("R2_BUCKET") + "/" + key.split("/").map(enc).join("/");
  const q = { "X-Amz-Algorithm": "AWS4-HMAC-SHA256", "X-Amz-Credential": E("R2_ACCESS_KEY_ID") + "/" + scope, "X-Amz-Date": amz, "X-Amz-Expires": String(ttl), "X-Amz-SignedHeaders": "host" };
  const qs = Object.keys(q).sort().map(k => enc(k) + "=" + enc(q[k])).join("&");
  const canon = [method || "GET", p, qs, "host:" + host + "\n", "host", "UNSIGNED-PAYLOAD"].join("\n");
  const sts = ["AWS4-HMAC-SHA256", amz, scope, sha(canon)].join("\n");
  const kSig = hmac(hmac(hmac(hmac("AWS4" + E("R2_SECRET_ACCESS_KEY"), day), "auto"), "s3"), "aws4_request");
  return `https://${host}${p}?${qs}&X-Amz-Signature=${crypto.createHmac("sha256", kSig).update(sts).digest("hex")}`;
}

function isHidden(b) {
  try {
    const cat = JSON.parse(fs.readFileSync(path.join(process.cwd(), "data/catalog.json"), "utf8"));
    const x = (cat.books || []).find(y => y.id === b);
    return !!(x && x.hidden);
  } catch (e) { return false; }
}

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

async function audit(who, b, op, rev) {
  const url = E("SUPABASE_URL"), key = E("SUPABASE_SECRET_KEY");
  if (!url || !key) return;
  const k = "bw:" + new Date().toISOString().slice(0, 10) + ":" + Math.random().toString(36).slice(2, 10);
  const v = { b, u: String(who.id).slice(0, 8), r: who.role, op, rev, t: new Date().toISOString() };
  const p = fetch(url + "/rest/v1/notify_state", { method: "POST", headers: { apikey: key, Authorization: "Bearer " + key, "content-type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify({ k, v }) }).catch(() => { });
  try { await Promise.race([p, new Promise(r => setTimeout(r, 800))]); } catch (e) { }
}

const MKEY = "books/_manifest.json";
async function getJSON(key) {
  const r = await fetch(presign(key, 60, "GET"));
  if (r.status === 404) return null;
  if (!r.ok) throw new Error("read " + r.status);
  return JSON.parse(await r.text());
}
async function putJSON(key, obj) {
  const body = Buffer.from(JSON.stringify(obj), "utf8");
  const r = await fetch(presign(key, 60, "PUT"), { method: "PUT", headers: { "content-type": "application/json" }, body });
  if (!r.ok) throw new Error("write " + r.status);
  return body;
}
async function touchManifest(b, entry) {
  try {
    const m = (await getJSON(MKEY)) || { v: 1, at: "", books: {} };
    m.books = m.books || {};
    if (entry === null) delete m.books[b]; else m.books[b] = entry;
    m.at = new Date().toISOString();
    await putJSON(MKEY, m);
  } catch (e) { /* المانيفست مساعد لا حاكم: فشل تحديثه لا يُفشل الكتابة */ }
}

module.exports = async (req, res) => {
  const out = (c, o) => { res.statusCode = c; res.setHeader("content-type", "application/json; charset=utf-8"); res.setHeader("cache-control", "private, no-store"); res.setHeader("vary", "authorization"); res.end(JSON.stringify(o)); };
  if (req.method !== "POST") return out(405, { message: "POST فقط" });
  if (!E("R2_ACCOUNT_ID") || !E("R2_ACCESS_KEY_ID") || !E("R2_SECRET_ACCESS_KEY") || !E("R2_BUCKET")) return out(503, { message: "مخزن النصوص غير مهيأ بعد." });
  let body = req.body;
  if (!body || typeof body !== "object") { const ch = []; for await (const c of req) ch.push(c); try { body = JSON.parse(Buffer.concat(ch).toString() || "{}"); } catch (e) { body = {}; } }
  const b = String(body.b || ""), op = String(body.op || "");
  if (!/^[A-Za-z0-9_.-]{1,80}$/.test(b)) return out(400, { message: "كتاب غير صالح." });
  if (!/^(page|full|del)$/.test(op)) return out(400, { message: "عملية غير معروفة." });
  if (!isHidden(b)) return out(409, { message: "هذا الكتاب ليس مخفيًا؛ نصه في المستودع ويُحرَّر عبر GitHub كما هو." });
  const me = await who(String(req.headers.authorization || "").replace(/^Bearer\s+/i, ""));
  if (!me) return out(401, { message: "الكتابة في نص الكتب المخفية للإدارة والمحررين." });

  const key = "books/" + b + ".json";
  let cur;
  try { cur = await getJSON(key); } catch (e) { return out(502, { message: "تعذر قراءة النص من المخزن." }); }
  const rev = (cur && +cur.rev) || 0;
  if (+body.rev !== rev) return out(409, { message: "تغيّرت النسخة أثناء تحريرك. أعد التحميل ثم احفظ.", rev, at: cur && cur.at });

  if (op === "del") {
    const r = await fetch(presign(key, 60, "DELETE"), { method: "DELETE" });
    if (!r.ok && r.status !== 404) return out(502, { message: "تعذر الحذف (" + r.status + ")." });
    await touchManifest(b, null);
    await audit(me, b, "del", rev);
    return out(200, { ok: true, b, op, rev: rev + 1 });
  }
  if (!cur && op === "page") return out(404, { message: "لا نص محفوظ لهذا الكتاب بعد؛ استعمل full." });
  const obj = cur || { id: b, pages: [], toc: [] };
  if (op === "page") {
    const i = parseInt(body.i, 10);
    if (!(i >= 0)) return out(400, { message: "رقم صفحة غير صالح." });
    if (!Array.isArray(obj.pages)) obj.pages = [];
    while (obj.pages.length <= i) obj.pages.push("");
    obj.pages[i] = String(body.text == null ? "" : body.text);
  } else {
    if (!Array.isArray(body.pages)) return out(400, { message: "pages مطلوبة." });
    obj.pages = body.pages.map(x => (x == null ? "" : String(x)));
    if (Array.isArray(body.toc)) obj.toc = body.toc;
    if (Array.isArray(body.pl)) obj.pl = body.pl;
  }
  obj.rev = rev + 1; obj.at = new Date().toISOString();
  let written;
  try { written = await putJSON(key, obj); } catch (e) { return out(502, { message: "تعذر الحفظ في المخزن." }); }
  await touchManifest(b, { sha256: sha(written), bytes: written.length, rev: obj.rev, at: obj.at });
  await audit(me, b, op, obj.rev);
  return out(200, { ok: true, b, op, rev: obj.rev, bytes: written.length, pages: obj.pages.length });
};
