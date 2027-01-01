// دالة خادم Vercel: الحفظ في مستودع GitHub نيابة عن المشرفين المسجلين بحساباتهم، بلا مفتاح على أجهزتهم.
// متغيرات البيئة في Vercel:
//   GITHUB_WRITE_TOKEN  مفتاح GitHub (Fine-grained) بصلاحية Contents: Read and write على المستودع فقط
//   SUPABASE_URL و SUPABASE_ANON_KEY  للتحقق من أن صاحب الطلب مدير أو محرر
//   GITHUB_REPO (اختياري، الافتراضي dawah-library/sdsl-library)
const REPO = process.env.GITHUB_REPO || "dawah-library/sdsl-library";
const ALLOWED = /^\/(contents\/(data|vols|ocr-inbox|pdf|assets\/posts|assets\/authors|assets\/covers|updates)\/[^?]+(\?ref=[\w.-]+)?)?$/;

// المستودع عام: لا يُكتب بريد المشرف في رسائل الحفظ، بل صفته ومعرّف مختصر لا يكشف هويته
const ROLE_AR = w => (w.role === "admin" ? "مشرف" : w.role === "delegate" ? "مفوَّض" : "محرر") + " #" + String(w.id || "").slice(0, 6);
// صلاحيات التفويض (profiles.perms): العضو المفوَّض يكتب في مسارات خدمته فقط
const PERM_PATHS = { shubuhat: /^(data\/shubuhat-intake\.json$|data\/shubuhat-resources\.json$|data\/shubuhat-inbox\/)/, tafrigh_upload: /^(data\/books\/|data\/catalog\.json$|ocr-inbox\/|pdf\/|data\/transcribe\/_queue\.json$|data\/transcribe\/series\/_ask\.json$|data\/transcribe\/in\/|data\/tfedit\/_queue\.json$)/, translate: /^data\/tr\/(?!_queue)/, translate_admin: /^data\/(tr\/|tr-config\.json$)/, video: /^data\/video\/(_queue|_list|_lexicon)\.json$|^data\/video\/drafts\//, tala: /^data\/(tala[\w-]*\.json|tala\/|video\/_queue\.json$)/, majalla: /^data\/(majalla\.json|majalla\/)/, ask_cfg: /^data\/ask-config\.json$/, kutub_review: /^data\/(proof\/|review-requests\.json$)/, audio_upload: /^data\/audio\/(_queue|_lexicon)\.json$/, radio: /^data\/radio\.json$/, upload: /^(data\/books\/|data\/articles\/|ocr-inbox\/|pdf\/|data\/catalog\.json$)/, edit: /^(data\/books\/|data\/articles\/|vols\/|data\/catalog\.json$|data\/tashkeel\/)/, kurrasa: /^data\/kurrasa\//, tashjir: /^data\/tashjir\//, manage: /^(data\/(catalog\.json|articles\/index\.json|admin-log\.json|removed\/_log\.json|review-requests\.json|tashkeel\/_queue\.json|proof\/_queue\.json|kurrasa\/|tashjir\/|summ\/|quizzes\/|qa\/|tashkeel\/|tr\/|video\/_list\.json$|majalla\.json$|paths\.json$|audio\/(_queue|_list)\.json$|books\/[^/]+\.json$)|ocr-inbox\/[^/]+\.redo$)/, convert: /^(ocr-inbox\/|pdf\/|data\/review-requests\.json$|data\/tashkeel\/_queue\.json$|data\/transcribe\/_queue\.json$|data\/transcribe\/series\/_ask\.json$|data\/transcribe\/in\/)/ };
const cleanP = p => String(p).replace(/^\/?contents\//, "").replace(/\?.*$/, "");
const DEL_OK = /^data\/(books|kurrasa|tashjir|summ|quizzes|qa|tashkeel\/[^/]+|tr\/[^/]+)\/(?!_)[^/]+\.json$/;
// فرق الأقسام (secteams.js): مفاتيح القسم في switches.json وطلبات تطويره في dev-requests.json، ويتحقق من مضمونها teamGuard
const TEAMS = require("../secteams.js"), TEAM_FILES = /^data\/(switches|dev-requests)\.json$/;
const delegateOk = (who, p) => who.role !== "delegate" || ((who.teams || []).length && TEAM_FILES.test(cleanP(p))) || who.perms.some(k => PERM_PATHS[k] && PERM_PATHS[k].test(String(p).replace(/^\/?contents\//, "").replace(/\?.*$/, "")));
async function staffOf(req) {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_ANON_KEY;
  const tok = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!url || !key || !tok) return null;
  const u = await fetch(url + "/auth/v1/user", { headers: { apikey: key, Authorization: "Bearer " + tok } });
  if (!u.ok) return null;
  const user = await u.json(); if (!user || !user.id) return null;
  const p = await fetch(url + "/rest/v1/profiles?select=role,perms&id=eq." + encodeURIComponent(user.id), { headers: { apikey: key, Authorization: "Bearer " + tok } });
  const rows = p.ok ? await p.json() : [];
  const role = rows[0] && rows[0].role === "partner" ? "admin" : rows[0] && rows[0].role;
  const raw = (rows[0] && rows[0].perms) || [], teams = TEAMS.teamsOf(raw).map(t => t.k), perms = TEAMS.expand(raw).filter(k => PERM_PATHS[k]);
  if (/^(admin|editor)$/.test(role || "")) return { id: user.id, email: user.email, role, partner: rows[0].role === "partner", perms, teams };
  return perms.length || teams.length ? { id: user.id, email: user.email, role: "delegate", perms, teams } : null;
}


// شريك المدير: كل صلاحيات الإدارة، عدا حذف الملفات، وحذف مصادر الموقع (data/sources.json) أو المواقع والخدمات التشغيلية المتصلة به،
// وتعطيل الموقع أو مهامه الآلية كلها (مفاتيح all_jobs وsite)، وطلبات حذف المدير الأصلي تُمنع في قاعدة البيانات (guard_roles).
const PROTECT = /^(data\/sources\.json|data\/switches\.json|data\/ask-config\.json|data\/offline\.json|wrangler\.toml|vercel\.json)$/;
async function partnerGuard(who, p, text) {
  if (!who.partner) return null; p = String(p).replace(/^\/?contents\//, "").replace(/\?.*$/, "");
  if (!PROTECT.test(p) || typeof text !== "string") return null;
  let nw; try { nw = JSON.parse(text); } catch (e) { return null; }
  let old = null; try { const r = await fetch("https://raw.githubusercontent.com/" + REPO + "/main/" + p); if (r.ok) old = await r.json(); } catch (e) { }
  if (!old) return null;
  if (p === "data/sources.json") { const ids = x => new Set(((x && x.sources) || []).map(y => y.id || y.url)); const a = ids(old), b = ids(nw); for (const k of a) if (!b.has(k)) return "شريك المدير لا يحذف مصادر الموقع؛ يمكنه إيقاف المصدر أو تعديله."; }
  if (p === "data/switches.json") { const o = (old.s || {}), n = (nw.s || {}); for (const k of ["all_jobs", "site", "ask", "track"]) if (n[k] === false && o[k] !== false) return "تعطيل الموقع أو مهامه الأساسية للمدير الأصلي وحده."; }
  if (p === "data/ask-config.json" || p === "data/offline.json") { const ks = x => Object.keys(x || {}); if (ks(old).some(k => !(k in nw))) return "لا يحذف الشريك إعدادات الخدمات التشغيلية."; }
  return null;
}
// عضو فريق القسم: لا يغيّر في المفاتيح إلا مفاتيح أقسامه، ولا في طلبات التطوير إلا إضافة طلب لقسمه (بانتظار إذن المدير) أو متابعة طلب قسمه
async function teamGuard(who, p, text) {
  p = cleanP(p); if (who.role !== "delegate" && !(who.role === "editor" && p === "data/dev-requests.json")) return null;
  if (!TEAM_FILES.test(p)) return null;
  let nw; try { nw = JSON.parse(text); } catch (e) { return "ملف غير صالح."; }
  let old = {}; try { const r = await fetch("https://raw.githubusercontent.com/" + REPO + "/main/" + p + "?t=" + Date.now()); if (r.ok) old = await r.json(); } catch (e) { return "تعذر التحقق؛ أعد المحاولة."; }
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  if (p === "data/switches.json") {
    const ok = new Set(TEAMS.switchesOf(who.teams.map(k => "t_" + k))), o = old.s || {}, n = nw.s || {};
    for (const k of new Set(Object.keys(o).concat(Object.keys(n)))) if ((o[k] === false) !== (n[k] === false) && !ok.has(k)) return "لا تملك تشغيل «" + k + "» أو إيقافه؛ مفاتيح أقسامك فقط.";
    const ro = Object.assign({}, old, { s: 0 }), rn = Object.assign({}, nw, { s: 0 }); if (!same(ro, rn)) return "يُعدَّل من هذا الملف مفاتيح أقسامك فقط.";
    return null;
  }
  const O = (old.items || []), N = (nw.items || []), byId = new Map(O.map(x => [x.id, x]));
  for (const x of O) if (!N.some(y => y.id === x.id)) return "لا يحذف عضو الفريق طلبات التطوير.";
  for (const y of N) {
    const x = byId.get(y.id);
    if (!x) { if (!who.teams.includes(y.sec) || y.st !== "await" || y.by !== "team" || String(y.t || "").length > 4000) return "طلب جديد لقسمك بحالة «بانتظار إذن المدير» فقط."; continue; }
    if (same(x, y)) continue;
    const hx = x.h || [], hy = y.h || [];
    if (!who.teams.includes(x.sec) || hy.length < hx.length || !same(hx, hy.slice(0, hx.length)) || !same(Object.assign({}, x, { h: 0 }), Object.assign({}, y, { h: 0 })) || hy.slice(hx.length).some(h => h.by !== "team")) return "يضيف عضو الفريق متابعات على طلبات قسمه فقط.";
  }
  if (!same(Object.assign({}, old, { items: 0 }), Object.assign({}, nw, { items: 0 }))) return "يُعدَّل من هذا الملف طلبات قسمك فقط.";
  return null;
}
const b64t = s => { try { return Buffer.from(String(s || ""), "base64").toString("utf8"); } catch (e) { return ""; } };
const GHH = () => ({ Authorization: "Bearer " + process.env.GITHUB_WRITE_TOKEN, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "Content-Type": "application/json", "User-Agent": "sdsl-library" });
async function gh(path, method, body) {
  const r = await fetch("https://api.github.com/repos/" + REPO + path, { method: method || "GET", headers: GHH(), body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.message || ("GitHub " + r.status)); e.status = r.status; throw e; }
  return j;
}
async function batch(req, res, who) {
  if (req.method !== "POST") return res.status(405).json({ message: "طريقة غير مسموحة." });
  const b = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
  const files = Array.isArray(b.files) ? b.files : [];
  if (!files.length || files.length > 60) return res.status(400).json({ message: "عدد الملفات بين ١ و٦٠ في الدفعة." });
  for (const f of files) {
    const p = String(f.path || "");
    if (p === "data/dev-requests.json" && who.role !== "admin" && !(who.teams || []).length) return res.status(403).json({ message: "طلبات المساعد التقني للمدير وحده." });
    if (p === "data/audio/_queue.json" && !(who.role === "admin" && !who.partner)) return res.status(403).json({ message: "طلبات التحويل الصوتي للمالك وحده، بطلب مباشر منه (94763311)." });
    if (!ALLOWED.test("/contents/" + p) || !delegateOk(who, p) || /(^|\/)\.\.(\/|$)/.test(p) || (typeof f.text !== "string" && typeof f.b64 !== "string"))
      return res.status(400).json({ message: "مسار غير مسموح: " + p });
    const ft = typeof f.text === "string" ? f.text : b64t(f.b64), pg = await partnerGuard(who, p, ft) || await teamGuard(who, p, ft); if (pg) return res.status(403).json({ message: pg });
  }
  const branch = String(b.branch || "main").replace(/[^\w.-]/g, "");
  const message = String(b.message || "حفظ دفعة من صفحة الإدارة") + "\n\nبواسطة: " + ROLE_AR(who);
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const ref = await gh("/git/ref/heads/" + branch), base = await gh("/git/commits/" + ref.object.sha);
      const tree = [];
      for (const f of files) {
        const blob = await gh("/git/blobs", "POST", typeof f.b64 === "string" ? { content: f.b64, encoding: "base64" } : { content: f.text, encoding: "utf-8" });
        tree.push({ path: String(f.path), mode: "100644", type: "blob", sha: blob.sha });
      }
      const t = await gh("/git/trees", "POST", { base_tree: base.tree.sha, tree });
      const c = await gh("/git/commits", "POST", { message, tree: t.sha, parents: [ref.object.sha] });
      await gh("/git/refs/heads/" + branch, "PATCH", { sha: c.sha, force: false });
      try { const _m = String(b.message || "").split("\n")[0]; await require("../lib/nrouter").event("admin-save", _m, "🛠️ <b>حفظ من الإدارة</b>: " + require("../lib/tg").escH(_m) + " (" + files.length + " ملفات)", null, "routine"); } catch (e) { }
      res.setHeader("cache-control", "no-store");
      return res.status(200).json({ ok: true, commit: c.sha, files: files.length });
    } catch (e) {
      if (e.status === 422 && attempt < 2) continue; // تقدّم الفرع أثناء الحفظ: أعد على الأحدث
      return res.status(e.status && e.status < 500 ? e.status : 502).json({ message: "تعذر الحفظ: " + e.message });
    }
  }
}

const handler = async (req, res) => {
  try {
    if (!process.env.GITHUB_WRITE_TOKEN) return res.status(503).json({ message: "لم يُضبط مفتاح الحفظ (GITHUB_WRITE_TOKEN) على الخادم بعد." });
    const who = await staffOf(req);
    if (!who) return res.status(403).json({ message: "هذه العملية للمشرفين فقط. سجّل الدخول بحساب الإدارة." });
    // حفظ عدة ملفات في إيداع واحد (رفع المجلدات والكتب الكبيرة): ?batch=1 بطريقة POST
    // {message, files:[{path, text}|{path, b64}]} — كل مسار يُتحقق منه بالقائمة المسموحة نفسها، فلا يكتب خارجها
    if (new URL(req.url, "http://x").searchParams.get("batch") === "1") return batch(req, res, who);
    const path = String((req.query && req.query.p) || new URL(req.url, "http://x").searchParams.get("p") || "");
    if (!ALLOWED.test(path)) return res.status(400).json({ message: "مسار غير مسموح." });
    if (req.method === "PUT" && !delegateOk(who, path)) return res.status(403).json({ message: "صلاحيتك المفوَّضة لا تشمل هذا الملف." });
    // طلبات المساعد التقني (الوكيل البرمجي) يكتبها المدير وشركاؤه وحدهم
    if (req.method !== "GET" && /^\/contents\/data\/dev-requests\.json/.test(path) && who.role !== "admin" && !(who.role === "delegate" && (who.teams || []).length && req.method === "PUT")) return res.status(403).json({ message: "طلبات المساعد التقني للمدير وحده." });
    if (req.method !== "GET" && /^\/contents\/data\/audio\/_queue\.json/.test(path) && !(who.role === "admin" && !who.partner)) return res.status(403).json({ message: "طلبات التحويل الصوتي للمالك وحده، بطلب مباشر منه (94763311)." });
    if (!["GET", "PUT", "DELETE"].includes(req.method)) return res.status(405).json({ message: "طريقة غير مسموحة." });
    // الحذف النهائي: للمدير الأصلي، ولمن منحه صلاحية «manage» في ملفات المحتوى التعليمي وحدها (نص الكتاب، والكراسة، والتشجير، والاختصار، والاختبار، والأسئلة، والتشكيل، والترجمة)
    if (req.method === "DELETE" && !(who.role === "admin" && !who.partner) && !((who.perms || []).includes("manage") && DEL_OK.test(cleanP(path)))) return res.status(403).json({ message: "الحذف النهائي للمدير ولمن يفوّضه بصلاحية إدارة المحتوى." });
    let body;
    if (req.method === "PUT" || req.method === "DELETE") {
      const b = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
      if (req.method === "PUT") { const pg = await partnerGuard(who, path, b64t(b.content)) || await teamGuard(who, path, b64t(b.content)); if (pg) return res.status(403).json({ message: pg }); }
      b.message = String(b.message || "تعديل من صفحة الإدارة") + "\n\nبواسطة: " + ROLE_AR(who);
      body = JSON.stringify(b);
    }
    const accept = String(req.headers.accept || "").includes("raw") ? "application/vnd.github.raw+json" : "application/vnd.github+json";
    const r = await fetch("https://api.github.com/repos/" + REPO + path, {
      method: req.method, body,
      headers: { Authorization: "Bearer " + process.env.GITHUB_WRITE_TOKEN, Accept: accept, "X-GitHub-Api-Version": "2022-11-28", "Content-Type": "application/json", "User-Agent": "sdsl-library" }
    });
    const text = await r.text();
    if ((req.method === "PUT" || req.method === "DELETE") && r.ok) {  // إشعار تليجرام بحفظ الإدارة (عدا أجزاء الملفات)
      const msg = String((JSON.parse(body).message || "")).split("\n")[0];
      if (!/\(جزء \d+\)|^رابط كتاب|^إعدادات كتاب/.test(msg) && !/^\/contents\/(assets\/authors\/|data\/author-photos\.json$)/.test(path)) { // صورة المؤلف: إشعار واحد من إيداع الفهرس فقط، لا لكل ملف
        try { await require("../lib/nrouter").event("admin-save", msg, "🛠️ <b>حفظ من الإدارة</b>: " + require("../lib/tg").escH(msg), null, "routine"); } catch (e) { }
      }
    }
    res.setHeader("content-type", r.headers.get("content-type") || "application/json");
    res.setHeader("cache-control", "no-store");
    return res.status(r.status).end(text);
  } catch (e) {
    console.error(e);
    return res.status(500).json({ message: "خطأ في خادم الحفظ." });
  }
};

module.exports = handler;
module.exports.teamGuard = teamGuard;
