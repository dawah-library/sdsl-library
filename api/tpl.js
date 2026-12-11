// أصول معرض قوالب الاستوديو الداخلي (معاينات صامتة ومصغّرات القوالب الجديدة): تُحفظ في مخزن Supabase الخاص
// (bucket studio-assets، غير عام) وتُقدَّم بروابط موقَّعة قصيرة العمر لطاقم التحرير فقط (admin/editor) —
// لا تدخل المستودع العام ولا تتاح للجمهور برابط مباشر، ولا تُنشر في مكتبة المرئيات ولا زر العرض.
const E = k => (process.env[k] || "").trim();
const NAMES = ["T09_title", "T10_quote", "T11_promo", "T12_story"];
module.exports = async (req, res) => {
  const out = (c, o) => { res.statusCode = c; res.setHeader("content-type", "application/json; charset=utf-8"); res.setHeader("cache-control", "no-store"); res.end(JSON.stringify(o)); };
  const key = E("SUPABASE_SECRET_KEY") || E("SUPABASE_SERVICE_ROLE_KEY"), base = E("SUPABASE_URL").replace(/\/+$/, "");
  if (!key || !base) return out(503, { message: "مخزن الاستوديو الخاص غير مهيأ على الخادم." });
  const u = await require("../lib/auth").userOf(req).catch(() => null);
  if (!u || !/^(admin|editor)$/.test(u.role || "")) return out(403, { message: "أصول المعرض للإدارة وفريق التحرير فقط." });
  const paths = NAMES.flatMap(n => ["tpl/preview_" + n + ".mp4", "tpl/thumb_" + n + ".png"]);
  try {
    const r = await fetch(base + "/storage/v1/object/sign/studio-assets", { method: "POST", headers: Object.assign({ apikey: key, "content-type": "application/json" }, /^sb_/.test(key) ? {} : { Authorization: "Bearer " + key }), body: JSON.stringify({ expiresIn: 300, paths }) });
    if (!r.ok) return out(502, { message: "تعذر توقيع الروابط: " + r.status });
    const j = await r.json(), items = {}; NAMES.forEach(n => { items[n] = {}; });
    for (const x of Array.isArray(j) ? j : []) {
      if (!x.signedURL) continue;
      const m = /^tpl\/(preview|thumb)_(T\d+_\w+)\.(mp4|png)$/.exec(x.path || "");
      if (m && items[m[2]]) items[m[2]][m[1]] = base + "/storage/v1" + x.signedURL;
    }
    return out(200, { items });
  } catch (e) { return out(502, { message: "تعذر: " + (e.message || e) }); }
};
