// دالة خادم Vercel: تذكير الأعضاء بوردهم اليومي وإرسال إشعارات المكتبة إلى أجهزتهم (Web Push).
// يستدعيها GitHub Actions كل ساعة (.github/workflows/remind.yml). استدعاؤها آمن ومتكرر:
// كل مشروع قراءة يُذكَّر مرة واحدة في اليوم على الأكثر، وكل إشعار عام يُرسل مرة واحدة.
// متغيرات البيئة في Vercel: SUPABASE_URL، و SUPABASE_SECRET_KEY (أو SUPABASE_SERVICE_ROLE_KEY)
// مفاتيح VAPID تُشتق تلقائيًا من المفتاح السري فلا تحتاج إعدادًا إضافيًا.
const crypto = require("crypto");
const SITE = (process.env.SITE_URL || "https://dawahlibrary.org").replace(/\/?$/, "/");
const b64u = b => Buffer.from(b).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
function vapid() {
  const sec = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VAPID_SEED;
  if (!sec) return null;
  const priv = crypto.createHash("sha256").update("dawah-vapid:" + sec).digest();
  const ec = crypto.createECDH("prime256v1"); ec.setPrivateKey(priv);
  return { publicKey: b64u(ec.getPublicKey()), privateKey: b64u(priv) };
}
const sbKey = () => process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
async function sb(path, opt = {}) {
  const key = sbKey();
  const h = { apikey: key, "Content-Type": "application/json", Prefer: "return=representation" };
  if (!/^sb_/.test(key)) h.Authorization = "Bearer " + key;
  const r = await fetch(process.env.SUPABASE_URL + "/rest/v1/" + path, Object.assign({ headers: h }, opt));
  const t = await r.text(); if (!r.ok) throw new Error(path.split("?")[0] + ": " + r.status + " " + t.slice(0, 200));
  return t ? JSON.parse(t) : null;
}
// إدراج أو تحديث (upsert) بلا المساس بالأعمدة غير المرسلة
async function sbUp(table, row) {
  const key = sbKey(), h = { apikey: key, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=minimal" };
  if (!/^sb_/.test(key)) h.Authorization = "Bearer " + key;
  const r = await fetch(process.env.SUPABASE_URL + "/rest/v1/" + table, { method: "POST", headers: h, body: JSON.stringify(row) });
  if (!r.ok) throw new Error(table + ": " + r.status + " " + (await r.text()).slice(0, 200));
}
const inList = ids => "(" + ids.map(x => '"' + String(x).replace(/"/g, "") + '"').join(",") + ")";

/* البريد: يعمل متى ضُبط RESEND_API_KEY (يرسل من noreply@dawahlibrary.org بعد توثيق النطاق في Resend)، أو متغيرات SMTP_HOST وSMTP_USER وSMTP_PASS.
   ضوابط بريد الأعضاء (اعتماد المدير، ديسمبر ٢٠٢٦): رسالة واحدة يوميًّا للعضو كحد أقصى مهما تعددت الأسباب (علامة notify_state «mail:UID»)،
   ومن ألغى نوع «member» من رابط الإلغاء لا يصله بريد الأعضاء، وكل رسالة فيها رابط إلغاء بضغطة وترويسة List-Unsubscribe، والقالب بهوية الموقع. */
let MAILER, MAILDOM;
const escH_ = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const MAIL_HEAD = t => `<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;max-width:520px;margin:auto;padding:24px;border:1px solid #e5e1d8;border-radius:14px;background:#fffdf8;color:#222;line-height:1.9">
<p style="text-align:center;margin:0 0 4px"><img src="https://dawahlibrary.org/assets/logo-sdsl-128.png" width="72" height="72" alt="" style="border-radius:50%"></p>
<h2 style="color:#0f5c4d;margin:0 0 8px;text-align:center;font-family:Amiri,'Traditional Arabic',serif;font-size:22px">مكتبة الدعوة السلفية الرقمية</h2><h3 style="margin:0 0 10px;color:#7a6a4a">${escH_(t)}</h3>`;
const MAIL_FOOT = inner => `<p style="font-size:12px;color:#999">«من سلك طريقًا يلتمس فيه علمًا سهّل الله له به طريقًا إلى الجنة». ${inner}</p></div>`;
async function mailer() {
  const resend = process.env.RESEND_API_KEY;
  if (resend) {
    MAILER = { sendMail: async m => { const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: "Bearer " + resend, "Content-Type": "application/json" }, body: JSON.stringify(m) }); if (!r.ok) throw new Error("resend " + r.status + " " + (await r.text()).slice(0, 200)); } };
    const today = new Date().toISOString().slice(0, 10); // لا إرسال قبل توثيق النطاق (يفحص مرة في اليوم داخل التشغيلة)
    if (MAILDOM && MAILDOM.d === today) return MAILDOM.ok;
    let ok = false;
    try { const r = await fetch("https://api.resend.com/domains", { headers: { Authorization: "Bearer " + resend } }); if (r.ok) { const j = await r.json(); ok = ((j && j.data) || []).some(d => d.name === (process.env.MAIL_DOMAIN || "dawahlibrary.org") && d.status === "verified"); } } catch (e) {}
    MAILDOM = { d: today, ok }; return ok;
  }
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) return false;
  if (MAILER === undefined) { try { const nm = require(process.env.SDSL_MAILER_MODULE || "nodemailer"), port = +(process.env.SMTP_PORT || 465); MAILER = nm.createTransport({ host: process.env.SMTP_HOST, port, secure: port === 465, auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } }); } catch (e) { MAILER = null; } }
  return !!MAILER;
}
const mailFrom = () => process.env.MAIL_FROM || process.env.SMTP_FROM || (process.env.RESEND_API_KEY ? "مكتبة الدعوة السلفية الرقمية <noreply@dawahlibrary.org>" : `"مكتبة الدعوة السلفية الرقمية" <${process.env.SMTP_USER}>`);
/* بوابة العضو: بريده موجود، وتفضيلاته تسمح (mail !== false)، ولم يُرسل له اليوم، واشتراك «member» قائم غير ملغى */
async function mailGate(uid) {
  const key = sbKey(), h = { apikey: key }; if (!/^sb_/.test(key)) h.Authorization = "Bearer " + key;
  const u = await (await fetch(process.env.SUPABASE_URL + "/auth/v1/admin/users/" + uid, { headers: h })).json();
  if (!u || !u.email) return { ok: false };
  const today = new Date().toISOString().slice(0, 10);
  try { const r = (await sb("member_prefs?select=mail&user_id=eq." + uid)) || []; const p = r[0]; if (p && p.mail === false) return { ok: false }; } catch (e) {}
  try { const r = (await sb("notify_state?k=eq.mail:" + uid + "&select=v")) || []; if (r[0] && r[0].v && r[0].v.d === today) return { ok: false }; } catch (e) {}
  let token = null;
  try { const r = (await sb("subscribers?select=token,kinds,unsub_at&email=eq." + encodeURIComponent(String(u.email).toLowerCase()))) || []; const s = r[0]; if (s) { if (s.unsub_at || !(s.kinds || []).includes("member")) return { ok: false }; token = s.token; } } catch (e) {}
  return { ok: true, email: u.email, token };
}
const mailHeaders = token => token ? { "List-Unsubscribe": "<" + SITE + "api/notify?unsub=" + token + "&k=member>" } : undefined;
async function markMail(uid) { try { await sbUp("notify_state", { k: "mail:" + uid, v: { d: new Date().toISOString().slice(0, 10) }, at: new Date().toISOString() }); } catch (e) {} }
async function mailTo(uid, title, body, url, pid, pr) {
  if (!(await mailer())) return false;
  const g = await mailGate(uid); if (!g.ok) return false;
  const pct = pr.total ? Math.round(pr.read / pr.total * 100) : 0, link = SITE + "#" + url, edit = SITE + "#/paths/" + encodeURIComponent(pid);
  const unsub = g.token ? `<a href="${SITE}api/notify?unsub=${g.token}&k=member">إلغاء البريد بضغطة</a> • ` : "";
  const html = MAIL_HEAD(title) + `<p>${escH_(body)}.</p>
<div style="background:#eee;border-radius:8px;height:10px;overflow:hidden"><div style="background:#0f5c4d;height:10px;width:${pct}%"></div></div><p style="font-size:13px;color:#666">قرأت ${pct}٪ من المسار، وبقي ${pr.left} صفحة.</p>
<p style="text-align:center;margin:22px 0"><a href="${link}" style="background:#0f5c4d;color:#fff;padding:12px 26px;border-radius:10px;text-decoration:none;font-weight:bold">ابدأ وردك الآن</a></p>` + MAIL_FOOT(unsub + `لإيقاف التذكير بالبريد أو تغيير وقته: <a href="${edit}">خطة المسار</a>، وتتحكم في كل الأنواع من <a href="${SITE}#/account">حسابي</a>.`);
  await MAILER.sendMail({ from: mailFrom(), to: g.email, subject: title, text: body + "\n" + link, html, headers: mailHeaders(g.token) });
  await markMail(uid); return true;
}
/* بريد عام للعضو: تذكير القراءة الجماعية، والحث على المواصلة، والتحفيز الأسبوعي */
async function mailMsg(uid, title, body, url, btn) {
  if (!(await mailer())) return false;
  const g = await mailGate(uid); if (!g.ok) return false;
  const link = SITE + "#" + String(url).replace(/^#/, "");
  const unsub = g.token ? `<a href="${SITE}api/notify?unsub=${g.token}&k=member">إلغاء البريد بضغطة</a> • ` : "";
  const html = MAIL_HEAD(title) + `<p>${escH_(body)}</p>
<p style="text-align:center;margin:22px 0"><a href="${link}" style="background:#0f5c4d;color:#fff;padding:12px 26px;border-radius:10px;text-decoration:none;font-weight:bold">${escH_(btn || "افتح المكتبة")}</a></p>` + MAIL_FOOT(unsub + `لإيقاف هذا النوع أو تغييره: <a href="${SITE}#/account">حسابي ← الإشعارات والبريد</a>.`);
  await MAILER.sendMail({ from: mailFrom(), to: g.email, subject: title, text: body + "\n" + link, html, headers: mailHeaders(g.token) });
  await markMail(uid); return true;
}
mailTo.ready = mailer;
// وقت القاهرة (مواعيد القراءة الجماعية بتوقيتها)
function cairo(d) {
  const P = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", weekday: "short", hour12: false }).formatToParts(d).map(x => [x.type, x.value]));
  return { date: `${P.year}-${P.month}-${P.day}`, min: (+P.hour % 24) * 60 + +P.minute, hour: +P.hour % 24, wd: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(P.weekday) };
}
const MOTIV = [
  ["✦ طلب العلم عبادة", "قال ﷺ: «من سلك طريقًا يلتمس فيه علمًا سهّل الله له به طريقًا إلى الجنة». اجعل لك اليوم نصيبًا من القراءة ولو صفحات قليلة."],
  ["📖 القليل الدائم", "«أحب الأعمال إلى الله أدومها وإن قل». عشر صفحات كل يوم تختم بها في السنة عشرات الكتب بإذن الله."],
  ["🔥 علو الهمة", "قال ابن الجوزي: «من علامة كمال العقل علو الهمة». ارفع همتك، وابدأ اليوم كتابًا كنت تؤجله."],
  ["🌿 العلم قبل القول والعمل", "بوّب البخاري: «باب العلم قبل القول والعمل». تعلّم ما تصح به عبادتك ومعاملتك؛ مكتبتك بين يديك."],
  ["⏳ الوقت رأس مالك", "قال الحسن البصري: «يا ابن آدم إنما أنت أيام، كلما ذهب يوم ذهب بعضك». اغتنم وقتك بقراءة نافعة."],
  ["🤝 القراءة مع الرفقة", "شارك في القراءة الجماعية؛ فالرفقة الصالحة تعين على المواصلة، والمذاكرة تثبّت العلم."],
  ["✍️ قيّد العلم", "«قيّدوا العلم بالكتاب». دوّن فوائدك وأنت تقرأ، واستعن بالتعليقات والعلامات في المكتبة."],
];
module.exports = async (req, res) => {
  if (require("../lib/rate").limited(req, "remind", 10, 60 * 60e3)) return res.status(429).json({ ok: false });
  res.setHeader("cache-control", "no-store");
  const q = req.query || {};
  const v = vapid();
  if (q.key) return res.status(v ? 200 : 503).json(v ? { publicKey: v.publicKey } : { message: "أضف SUPABASE_SECRET_KEY في إعدادات Vercel لتفعيل إشعارات الجهاز." });
  if (!(await require("../lib/switch").on("notify"))) return res.status(200).json({ ok: true, paused: true, message: "التذكير والإشعارات موقوفة من الإدارة" });
  if (!v || !process.env.SUPABASE_URL) return res.status(503).json({ message: "الإعداد ناقص: SUPABASE_URL و SUPABASE_SECRET_KEY" });
  let webpush = null;
  try { webpush = require("web-push"); webpush.setVapidDetails(SITE, v.publicKey, v.privateKey); } catch (e) { console.warn("web-push", e.message); }
  const now = new Date(), H = now.getUTCHours(), todayUTC = now.toISOString().slice(0, 10), log = { plans: 0, notified: 0, pushed: 0, removed: 0, broadcasts: 0 };
  async function pushTo(subs, payload) {
    if (!webpush) return;
    for (const s of subs) {
      try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 6 * 3600 }); log.pushed++; }
      catch (e) { if (e.statusCode === 404 || e.statusCode === 410) { try { await sb("push_subs?endpoint=eq." + encodeURIComponent(s.endpoint), { method: "DELETE" }); log.removed++; } catch (x) {} } }
    }
  }
  try {
    // 1) تذكير الورد اليومي
    const plans = await sb(`reading_plans?select=*&active=eq.true&hour_utc=lte.${H}&or=(last_sent.is.null,last_sent.lt.${todayUTC})&limit=500`);
    const due = (plans || []).filter(p => {
      const off = (p.tz_offset || 0) * 60000, localToday = new Date(now.getTime() + off).toISOString().slice(0, 10);
      const lr = p.last_read ? new Date(new Date(p.last_read).getTime() + off).toISOString().slice(0, 10) : "";
      return lr !== localToday;
    });
    log.plans = due.length;
    if (due.length) {
      const subs = await sb("push_subs?select=*&user_id=in." + inList([...new Set(due.map(p => p.user_id))]));
      for (const p of due) {
        const at = p.last_page || p.start_page || 1, url = "/book/" + p.book_id + "/" + at;
        const title = "وردك اليوم من «" + (p.title || "كتابك") + "»", body = (p.daily === 1 ? "صفحة واحدة" : p.daily === 2 ? "صفحتان" : p.daily <= 10 ? p.daily + " صفحات" : p.daily + " صفحة") + " — تابع من صفحة " + at;
        await sb("notifications", { method: "POST", body: JSON.stringify({ user_id: p.user_id, title, body, url: "#" + url }) });
        log.notified++;
        await pushTo((subs || []).filter(s => s.user_id === p.user_id), { title, body, url, tag: "plan-" + p.book_id });
      }
      // لا نحدّث إلا من أُرسل إليهم فعلًا، ونعلّم الباقين كذلك حتى لا يتكرر فحصهم اليوم
    }
    for (const p of plans || []) await sb(`reading_plans?user_id=eq.${p.user_id}&book_id=eq.${encodeURIComponent(p.book_id)}`, { method: "PATCH", body: JSON.stringify({ last_sent: todayUTC }) });
    // 1-ب) تذكير ورد المسارات العلمية (جدول study_paths): في وقت العضو، إلا يوم إجازته أو إن قرأ اليوم أو أتم المسار
    try {
      const rows = await sb(`study_paths?select=user_id,id,title,plan,progress,tz_offset,last_sent&hour_utc=lte.${H}&or=(last_sent.is.null,last_sent.lt.${todayUTC})&limit=500`);
      const dueP = (rows || []).filter(r => {
        const pl = r.plan || {}, pr = r.progress || {}; if (pl.mode !== "timed" || !pr.next || !pr.left) return false;
        const loc = new Date(now.getTime() + (r.tz_offset || 0) * 60000), lt = loc.toISOString().slice(0, 10);
        if ((pl.off || []).includes(loc.getUTCDay())) return false;
        return pr.last !== lt;
      });
      log.paths = dueP.length;
      if (dueP.length) {
        const subs = await sb("push_subs?select=*&user_id=in." + inList([...new Set(dueP.map(r => r.user_id))]));
        for (const r of dueP) {
          const pr = r.progress, d = pr.daily || 10, pg = d === 1 ? "صفحة واحدة" : d === 2 ? "صفحتان" : d <= 10 ? d + " صفحات" : d + " صفحة";
          const url = "/book/" + pr.next.id + "/" + pr.next.p, title = "وردك اليوم من مسار «" + (r.title || "مسارك") + "»", body = pg + " — تابع «" + pr.next.t + "» من صفحة " + pr.next.p;
          await sb("notifications", { method: "POST", body: JSON.stringify({ user_id: r.user_id, title, body, url: "#" + url }) });
          await pushTo((subs || []).filter(s => s.user_id === r.user_id), { title, body, url, tag: "spath-" + r.id });
          if (r.plan.email !== false) { try { if (await mailTo(r.user_id, title, body, url, r.id, pr)) log.emailed = (log.emailed || 0) + 1; } catch (e) { console.error("mail", e.message); } }
        }
      }
      for (const r of rows || []) await sb(`study_paths?user_id=eq.${r.user_id}&id=eq.${encodeURIComponent(r.id)}`, { method: "PATCH", body: JSON.stringify({ last_sent: todayUTC }) });
    } catch (e) { if (!/study_paths/.test(e.message)) console.error("paths", e.message); log.paths = "غير مفعّل: " + String(e.message).slice(0, 80); }
    // 1-ج) الاشتراك التلقائي للأعضاء (طلب المدير، ٢٠ نوفمبر ٢٠٢٦) — تفضيلات العضو في member_prefs (لا صف = الكل مفعّل)
    const C = cairo(now); let MAILN = 0; const MAILCAP = +(process.env.SDSL_MAIL_RUN || 90);
    const prefsOf = async ids => { const m = {}; if (!ids.length) return m; try { (await sb("member_prefs?select=*&user_id=in." + inList(ids)) || []).forEach(p => m[p.user_id] = p); } catch (e) { } return m; };
    const allow = (p, kind, ch) => !p || (!(p.off || []).includes(kind) && (ch === "mail" ? p.mail !== false : ch === "push" ? p.push !== false : true));
    async function tell(uids, kind, title, body, url, btn, tag) {  // إشعار في الحساب + الجهاز + البريد بحسب التفضيلات
      uids = [...new Set(uids)]; if (!uids.length) return; const P = await prefsOf(uids), subs = await sb("push_subs?select=*&user_id=in." + inList(uids));
      for (const u of uids) {
        if (!allow(P[u], kind)) continue;
        await sb("notifications", { method: "POST", body: JSON.stringify({ user_id: u, title, body, url: "#" + url.replace(/^#/, "") }) });
        if (allow(P[u], kind, "push")) await pushTo((subs || []).filter(s => s.user_id === u), { title, body, url: url.replace(/^#/, ""), tag });
        if (allow(P[u], kind, "mail") && MAILN < MAILCAP) { try { if (await mailMsg(u, title, body, url, btn)) { MAILN++; log.emailed = (log.emailed || 0) + 1; } } catch (e) { console.error("mail", e.message); } }
      }
    }
    const state = async k => { try { const [r] = await sb("notify_state?k=eq." + k + "&select=v"); return r ? r.v : null; } catch (e) { return undefined; } };
    const setState = (k, v) => sbUp("notify_state", { k, v, at: new Date().toISOString() });
    const getSite = async p => { try { const r = await fetch(SITE + p + "?t=" + Date.now()); return r.ok ? await r.json() : null; } catch (e) { return null; } };
    // تذكير القراءة الجماعية قبل موعدها بثلاث ساعات (الموعد بتوقيت القاهرة؛ مرة في اليوم لكل مجموعة)
    try {
      const G = await sb(`group_reads?select=id,book_id,title,owner,start_date,days,week_days,read_time,remind_on&status=eq.active&limit=300`);
      log.groups = 0;
      for (const g of G || []) {
        if (g.remind_on === C.date || !/^\d{1,2}:\d{2}/.test(g.read_time || "")) continue;
        const [tpart, lpart] = String(g.read_time).split("|"), lead = Math.min(Math.max(+lpart || 180, 15), 2880), [hh, mm] = tpart.split(":").map(Number), diff = hh * 60 + mm - C.min; if (!(diff > 0 && diff <= lead)) continue;
        const d0 = Date.parse(g.start_date + "T00:00:00Z"), dt = Date.parse(C.date + "T00:00:00Z"); if (dt < d0) continue;
        const wd = (g.week_days || []).filter(x => x >= 0 && x <= 6); let k;
        if (wd.length && wd.length < 7) { if (!wd.includes(C.wd)) continue; k = 0; for (let t = d0; t <= dt; t += 864e5) if (wd.includes(new Date(t).getUTCDay())) k++; }
        else k = Math.round((dt - d0) / 864e5) + 1;
        if (k < 1 || k > g.days) continue;
        const mem = (await sb(`group_members?select=user_id&group_id=eq.${g.id}&status=eq.joined`) || []).map(x => x.user_id).concat([g.owner]);
        await sb("group_reads?id=eq." + g.id, { method: "PATCH", body: JSON.stringify({ remind_on: C.date }) });
        await tell(mem, "group", "⏰ القراءة الجماعية بعد قليل: «" + g.title + "»", "موعد ورد اليوم (" + k + " من " + g.days + ") الساعة " + tpart + " بتوقيت القاهرة. استعد وشارك إخوانك.", "/group/" + g.id, "افتح المجموعة", "grp-" + g.id);
        log.groups++;
      }
    } catch (e) { if (!/remind_on|group_reads/.test(e.message)) console.error("groups", e.message); log.groups = "غير مفعّل: " + String(e.message).slice(0, 80); }
    // تذكير ورد الحفظ اليومي (hifz_plans، ترحيل 2026-11-27-hifz.sql): مرة في اليوم لكل متن لم يُحفظ ورده اليوم، في ساعة العضو المختارة (بتوقيت UTC محسوبة عند حفظ الخطة)
    try {
      const todayU = now.toISOString().slice(0, 10), HU = now.getUTCHours();
      const hp = await sb(`hifz_plans?select=*&active=eq.true&hour_utc=lte.${HU}&or=(last_sent.is.null,last_sent.lt.${todayU})&limit=500`); log.hifz = 0;
      const byUser = {}; for (const p of hp || []) if (p.last_done !== todayU && (p.total || 0) > (p.done || 0)) (byUser[p.user_id] = byUser[p.user_id] || []).push(p);
      for (const [u, L] of Object.entries(byUser)) {
        const t = L.length === 1 ? "«" + (L[0].title || "متنك") + "»" : L.length + " متون";
        await tell([u], "hifz", "📿 وردك اليومي من الحفظ", "حان موعد ورد اليوم من " + t + ". القليل الدائم خير من الكثير المنقطع.", "/hifz?t=mine", "افتح خطة الحفظ", "hifz-" + todayU); log.hifz++;
      }
      for (const p of hp || []) await sb(`hifz_plans?user_id=eq.${p.user_id}&matn_id=eq.${encodeURIComponent(p.matn_id)}`, { method: "PATCH", body: JSON.stringify({ last_sent: todayU }) });
    } catch (e) { if (!/hifz_plans/.test(e.message)) console.error("hifz", e.message); log.hifz = "غير مفعّل: " + String(e.message).slice(0, 80); }
    // متابعة الأبناء في الطلائع (tala_kids، ترحيل 2026-11-28-tala-kids.sql — طلب المدير ٢٨ نوفمبر): الساعة ١٩ بتوقيت القاهرة
    // تنبيه الوالد إن انقطع ابنه عن الدراسة مدة يختارها (٣ أيام افتراضًا، مرة كل مدة)، وتقرير أسبوعي يوم الجمعة بما أتمه كل ابن
    if (C.hour === 19 || q.force === "tala") try {
      const todayU = now.toISOString().slice(0, 10), days = d => d ? Math.floor((now - Date.parse(d)) / 864e5) : null;
      const K = await sb("tala_kids?select=user_id,kid_id,name,g,lessons,last_at,created_at,remind,remind_days,last_sent,week_sent,wk_base&limit=3000") || []; log.tala = 0;
      const by = {}, of = u => (by[u] = by[u] || { idle: [], week: [] });
      for (const k of K) {
        if (k.remind === false) continue; const rd = k.remind_days || 3, idle = days(k.last_at || k.created_at), since = k.last_sent ? days(k.last_sent) : 99;
        if (idle !== null && idle >= rd && since >= rd) of(k.user_id).idle.push(Object.assign(k, { idle }));
        if (C.wd === 5 && k.week_sent !== todayU) of(k.user_id).week.push(k);
      }
      const nm = k => k.name;
      for (const [u, B] of Object.entries(by)) {
        if (B.idle.length) {
          await tell([u], "tala", "🌱 الطلائع: تذكير بدرس اليوم", "لم يدرس في الطلائع منذ مدة: " + B.idle.map(k => nm(k) + " (" + k.idle + " يومًا)").join("، ") + ". شجّعه على درس قصير اليوم؛ فالقليل الدائم خير من الكثير المنقطع.", "/talaea/parents", "افتح ركن الوالدين", "tala-idle-" + todayU);
          for (const k of B.idle) await sb(`tala_kids?user_id=eq.${u}&kid_id=eq.${encodeURIComponent(k.kid_id)}`, { method: "PATCH", body: JSON.stringify({ last_sent: todayU }) }); log.tala++;
        }
        if (B.week.length) {
          await tell([u], "tala", "📊 تقرير الطلائع الأسبوعي", B.week.map(k => nm(k) + ": " + Math.max(0, (k.lessons || 0) - (k.wk_base || 0)) + " قراءة ودرسًا هذا الأسبوع (المجموع " + (k.lessons || 0) + ")").join("؛ ") + ".", "/talaea/parents", "افتح ركن الوالدين", "tala-week-" + todayU);
          for (const k of B.week) await sb(`tala_kids?user_id=eq.${u}&kid_id=eq.${encodeURIComponent(k.kid_id)}`, { method: "PATCH", body: JSON.stringify({ week_sent: todayU, wk_base: k.lessons || 0 }) }); log.tala++;
        }
      }
    } catch (e) { if (!/tala_kids/.test(e.message)) console.error("tala", e.message); log.tala = "غير مفعّل: " + String(e.message).slice(0, 80); }
    // جديد المكتبة والصوتيات والإذاعة: إعلان يومي (الساعة ١٨ بتوقيت القاهرة) بما أُضيف منذ آخر إعلان
    if (C.hour === 18 || q.force === "new") try {
      const seen = await state("seen");
      if (seen !== undefined) {
        const [cat, au] = await Promise.all([getSite("data/catalog.json"), getSite("data/audio/_list.json")]);
        const bk = ((cat && cat.books) || []).filter(b => !b.hidden && !b.demo && !((b.vol || 0) > 1)), aus = Object.entries(au || {}).filter(([, x]) => x && x.ok && !x.preview);
        if (!seen) await setState("seen", { books: bk.map(b => b.id), audio: aus.map(([k]) => k) });
        else {
          const sb0 = new Set(seen.books || []), sa0 = new Set(seen.audio || []), nb = bk.filter(b => !sb0.has(b.id)), na = aus.filter(([k]) => !sa0.has(k));
          const ttl = b => b.setTitle || b.title;
          if (nb.length) await sb("broadcasts", { method: "POST", body: JSON.stringify({ kind: "new", title: nb.length === 1 ? "📚 جديد المكتبة: «" + ttl(nb[0]) + "»" : "📚 " + nb.length + " كتب ومواد جديدة في المكتبة", body: nb.slice(0, 6).map(ttl).join("، ").slice(0, 400), url: nb.length === 1 ? "#/book/" + nb[0].id + "/1" : "#/library?s=new" }) });
          if (na.length) await sb("broadcasts", { method: "POST", body: JSON.stringify({ kind: "audio", title: na.length === 1 ? "🎧 انضم إلى الصوتيات والإذاعة: «" + (na[0][1].t || "") + "»" : "🎧 " + na.length + " كتب مسموعة جديدة في الصوتيات والإذاعة", body: na.slice(0, 6).map(([, x]) => x.t).join("، ").slice(0, 400), url: na.length === 1 ? "#/audio/" + na[0][0] : "#/audio" }) });
          if (nb.length || na.length || (seen.books || []).length !== bk.length) await setState("seen", { books: bk.map(b => b.id), audio: aus.map(([k]) => k) });
          log.newBooks = nb.length; log.newAudio = na.length;
        }
      }
    } catch (e) { console.error("new", e.message); }
    // رسائل تحفيزية: السبت والاثنين والأربعاء الساعة ٨ صباحًا بتوقيت القاهرة، بالتناوب بين رسائل ثابتة ووصايا العلم من كتب المكتبة
    let motivMsg = null;
    if ((C.hour === 8 && [6, 1, 3].includes(C.wd)) || q.force === "motiv") try {
      const st = (await state("motiv")) || { i: 0 };
      if (st.d !== C.date) {
        let t, b, u = "/";
        if (st.i % 2 === 0) [t, b] = MOTIV[(st.i / 2) % MOTIV.length];
        else { const Q = ((await getSite("data/quotes.json")) || {}).items || [], x = Q.length ? Q[((st.i - 1) / 2) % Q.length] : null; if (x) { t = "✦ من وصايا العلم والقراءة"; b = "«" + x.t.slice(0, 220) + "» — " + (x.title || "") + "، ص " + x.p; u = "/book/" + x.b + "/" + x.p; } else [t, b] = MOTIV[0]; }
        motivMsg = { t, b, u };
        await sb("broadcasts", { method: "POST", body: JSON.stringify({ kind: "motiv", title: t, body: b, url: "#" + u }) });
        await setState("motiv", { i: st.i + 1, d: C.date }); log.motiv = 1;
      }
    } catch (e) { console.error("motiv", e.message); }
    // التحفيز البريدي: الاثنين ٨ صباحًا كحد أقصى أسبوعيًّا (ضمن حد الرسالة اليومية للعضو)؛ إن تجاوزت قاعدة الأعضاء الحصة اليومية بقي داخل التطبيق
    if ((C.wd === 1 && C.hour === 8) || q.force === "motivmail") try {
      const stm = (await state("motivmail")) || {};
      if (stm.d !== C.date || q.force === "motivmail") {
        let cnt = null;
        try { const hh = { apikey: sbKey(), Prefer: "count=exact", Range: "0-0" }; if (!/^sb_/.test(sbKey())) hh.Authorization = "Bearer " + sbKey();
          const r = await fetch(process.env.SUPABASE_URL + "/rest/v1/member_prefs?select=user_id", { method: "HEAD", headers: hh }); const m = /\/(\d+)$/.exec(r.headers.get("content-range") || ""); cnt = m ? +m[1] : null; } catch (e) {}
        if (cnt !== null && cnt <= 85) {
          const mm = motivMsg || { t: MOTIV[0][0], b: MOTIV[0][1], u: "/" };
          const h2 = { apikey: sbKey() }; if (!/^sb_/.test(sbKey())) h2.Authorization = "Bearer " + sbKey();
          const us = await (await fetch(process.env.SUPABASE_URL + "/auth/v1/admin/users?per_page=1000&page=1", { headers: h2 })).json();
          const list = (Array.isArray(us) ? us : (us && us.users) || []).filter(x => x.email && x.email_confirmed_at).map(x => x.id);
          const Pm = await prefsOf(list); let nm = 0;
          for (const mu of list) { if (MAILN >= MAILCAP) break; if (!allow(Pm[mu], "motiv", "mail")) continue;
            try { if (await mailMsg(mu, mm.t, mm.b, mm.u, "افتح المكتبة")) { MAILN++; nm++; log.emailed = (log.emailed || 0) + 1; } } catch (e) { console.error("mail", e.message); } }
          log.motivmail = nm;
        } else log.motivmail = "تخطّي: قاعدة الأعضاء أكبر من حصة اليوم، بقي التحفيز داخل التطبيق";
        await setState("motivmail", { d: C.date });
      }
    } catch (e) { console.error("motivmail", e.message); }
    // الحث على مواصلة القراءة: من انقطع أسبوعًا (آخر قراءة بين ٧ و٩٠ يومًا)، مرة في الأسبوع على الأكثر، الساعة ١٩ بتوقيت القاهرة
    if (C.hour === 19 || q.force === "nudge") try {
      const from = new Date(now - 90 * 864e5).toISOString(), to = new Date(now - 7 * 864e5).toISOString();
      const R = await sb(`book_reads?select=user_id,book_id,last_page,last_at&last_at=gte.${from}&order=last_at.desc&limit=5000`);
      const last = {}; (R || []).forEach(r => { if (!last[r.user_id]) last[r.user_id] = r; });
      const cand = Object.values(last).filter(r => r.last_at < to), P = await prefsOf(cand.map(r => r.user_id).slice(0, 400)), wk = new Date(now - 7 * 864e5).toISOString().slice(0, 10);
      const due = cand.filter(r => !(P[r.user_id] && P[r.user_id].last_nudge && P[r.user_id].last_nudge > wk)).slice(0, 80);
      const cat = due.length ? await getSite("data/catalog.json") : null, T = id => (((cat && cat.books) || []).find(b => b.id === id) || {}).title || "كتابك";
      for (const r of due) {
        await sbUp("member_prefs", { user_id: r.user_id, last_nudge: todayUTC });
        await tell([r.user_id], "read", "📖 اشتقنا إلى قراءتك", "توقفتَ في «" + T(r.book_id) + "» عند صفحة " + (r.last_page || 1) + ". عُد إليه اليوم ولو بصفحات يسيرة؛ فالقليل الدائم خير من الكثير المنقطع.", "/book/" + r.book_id + "/" + (r.last_page || 1), "تابع القراءة", "nudge");
      }
      log.nudged = due.length;
    } catch (e) { if (!/member_prefs|book_reads/.test(e.message)) console.error("nudge", e.message); }
    // 2) الإشعارات العامة من المشرفين والإعلانات الآلية (من أوقف نوعها في تفضيلاته لا تصله على جهازه)
    const bc = await sb("broadcasts?select=*&pushed=eq.false&order=created_at.asc&limit=5");
    if (bc && bc.length) {
      const all = await sb("push_subs?select=*&limit=5000");
      let offP = []; try { offP = await sb("member_prefs?select=user_id,push,off&or=(push.eq.false,off.neq.{})&limit=5000") || []; } catch (e) { }
      for (const b of bc) {
        await sb("broadcasts?id=eq." + b.id, { method: "PATCH", body: JSON.stringify({ pushed: true }) });
        const no = new Set(offP.filter(p => p.push === false || (b.kind && (p.off || []).includes(b.kind))).map(p => p.user_id));
        await pushTo((all || []).filter(s => !no.has(s.user_id)), { title: b.title, body: b.body || "", url: (b.url || "/").replace(/^#/, ""), tag: "bc-" + b.id });
        log.broadcasts++;
      }
    }
    return res.status(200).json(Object.assign({ ok: true, hourUTC: H, webpush: !!webpush }, log));
  } catch (e) {
    console.error(e);
    return res.status(500).json({ message: String(e.message || e) });
  }
};
