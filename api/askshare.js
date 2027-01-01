// مشاركة إجابات المساعد العلمي برابط (ق-٩١): GET ?id= يقرؤها أي زائر بلا حساب ولا حصة؛
// وPOST للعضو: إنشاء الرابط (بختم الجواب من api/ask.js)، وop=del يلغي به العضو رابطه، وop=hide تحجب به الإدارة.
const SH = require("../lib/ask-share.js"), RATE = require("../lib/rate.js"), { userOf } = require("../lib/auth.js");
module.exports = async (req, res) => {
  const out = (c, o, cc) => { res.setHeader("cache-control", cc || "no-store"); return res.status(c).json(o); };
  try {
    if (req.method === "GET") {
      const x = await SH.get((req.query || {}).id);
      return x ? out(200, x, "public, max-age=60") : out(404, { error: "هذه الإجابة غير متاحة: أُلغي رابطها أو لم يكتمل نسخه." });
    }
    if (req.method !== "POST") return out(405, { error: "طلب غير مدعوم" });
    const b = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
    const u = await userOf(req); if (!u) return out(401, { error: "سجّل الدخول لتنشئ رابطًا." });
    if (RATE.limited(req, "askshare", 40, 36e5)) return out(429, { error: "كثرت الطلبات، حاول بعد قليل." });
    const staff = /^(admin|editor)$/.test(u.role), ret = { Prefer: "return=representation" };
    if (b.op === "del" || b.op === "hide") {
      if (!SH.ID.test(String(b.id || ""))) return out(400, { error: "رابط غير صالح" });
      if (b.op === "hide" && !staff) return out(403, { error: "للإدارة فقط" });
      const r = b.op === "hide" ? await SH.sb("?id=eq." + b.id, { method: "PATCH", headers: ret, body: '{"hid":true}' }) : await SH.sb("?id=eq." + b.id + "&hid=is.false&uid=eq." + encodeURIComponent(u.id), { method: "DELETE", headers: ret });
      if (!r.ok) return out(502, { error: "تعذّر التنفيذ، أعد المحاولة." });
      return (await r.json()).length ? out(200, { ok: true }) : out(404, { error: "لم يوجد رابط لك بهذا الرقم." });
    }
    if (await require("../lib/switch").stopped("ask_share", res, "مشاركة الإجابات")) return;
    if (!SH.verify(b.q, b.a, b.sg)) return out(400, { error: "تعذّر التحقق من هذه الإجابة، فأعد السؤال ثم شارك الجواب الجديد." });
    const q = SH.showQ(SH.normQ(b.q)), a = SH.normA(b.a), id = SH.idOf(b.q, a), refs = [...new Set([...a.matchAll(/\[\[([\w.-]+:\d+)\]\]/g)].map(m => m[1]))].slice(0, 80);
    const r = await SH.sb("?on_conflict=id", { method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=minimal" }, body: JSON.stringify({ id, uid: u.id, q, a, mode: String(b.mode || "").slice(0, 20), refs, nosrc: b.nosrc === true, badq: b.badq === true }) });
    if (!r.ok) return out(502, { error: "تعذّر حفظ الإجابة، أعد المحاولة." });
    const c = await SH.sb("?select=uid,hid&id=eq." + id), row = c.ok ? (await c.json())[0] : null;
    if (!row) return out(502, { error: "تعذّر حفظ الإجابة، أعد المحاولة." });
    if (row.hid) return out(403, { error: "حجبت إدارة المكتبة مشاركة هذه الإجابة." });
    return out(200, { id, mine: row.uid === u.id });
  } catch (e) { console.error("askshare:", e && e.message); return out(502, { error: "تعذّر الوصول إلى الإجابة الآن، أعد المحاولة." }); }
};
