// مشاركة إجابات المساعد العلمي (ق-٩١): الختم والمعرّف والقراءة من الجدول.
// الختم (HMAC) يصدره api/ask.js مع ختام كل جواب على السؤال والجواب معًا، ولا يقبل api/askshare.js نشر جواب إلا بختمه؛
// فلا يستطيع أحد أن ينشر باسم المكتبة كلامًا لم يكتبه المساعد. والمفتاح مشتق من مفتاح الخدمة، فلا سر جديد يُضبط.
"use strict";
const crypto = require("crypto");
const E = k => String(process.env[k] || "").trim();
const secret = () => { const k = E("SUPABASE_SECRET_KEY") || E("SUPABASE_SERVICE_ROLE_KEY"); return k ? crypto.createHash("sha256").update("ask-share|" + k).digest() : null; };
// مطابقة لـ splitRefs في askx.js: المتصفح يفك «[[أ:1، ب:2]]» قبل حفظ الجواب، فيُختم المفكوك
const splitRefs = a => String(a || "").replace(/\[\[([^\[\]]+:\d+(?:\s*[,،؛;]\s*[^\[\]\s]+:\d+)+)\]\]/g, (m, x) => x.split(/[,،؛;]/).map(r => "[[" + r.trim() + "]]").join(" "));
const normQ = q => String(q || "").trim().slice(0, 3000), normA = a => splitRefs(a).trim();
const MAXA = 80000;
function sign(q, a) { const s = secret(); q = normQ(q); a = normA(a); return s && q && a.length >= 30 && a.length <= MAXA ? crypto.createHmac("sha256", s).update(q + "\u0000" + a).digest("hex").slice(0, 40) : ""; }
function verify(q, a, sg) { const w = sign(q, a); return !!w && typeof sg === "string" && sg.length === w.length && crypto.timingSafeEqual(Buffer.from(w), Buffer.from(sg)); }
// سؤال العضو الأخير في المحادثة: لا نتائج الأدوات، ولا طلب «مراجعة النقول» الذي يرسله المتصفح بعد الجواب
function questionOf(contents) { for (let i = contents.length - 1; i >= 0; i--) { const c = contents[i]; if (c.role !== "user") continue; const t = c.parts.filter(p => typeof p.text === "string").map(p => p.text).join("\n").trim(); if (t && !t.startsWith("راجعتُ نقولك على النصوص")) return t; } return ""; }
// يلف دالة الكتابة إلى المتصفح: يجمع ما خرج فعلًا (بعد مرشّح التسريب) ويضع ختمه sg في حدث الختام. لا يُختم جواب منقطع ولا جولة بحث
function sealer(write, q, skip) { let acc = "", calls = false;
  return o => { if (o && o.t === "text") acc += o.v; else if (o && o.t === "replace") acc = String(o.v || ""); else if (o && o.t === "calls") calls = true;
    else if (o && o.t === "done" && !calls && !/انقطع الجواب قبل تمامه/.test(acc) && !(skip || []).includes(acc.trim())) { const sg = sign(q, acc); if (sg) o = Object.assign({}, o, { sg }); }
    return write(o); }; }
const idOf = (q, a) => BigInt("0x" + crypto.createHash("sha256").update(normQ(q) + "\u0000" + normA(a)).digest("hex")).toString(36).slice(0, 12);
// السؤال المعروض بلا نص الصفحة المرفقة به آليًّا عند «اسأل عن هذه الصفحة»
const showQ = q => String(q || "").split("\n\nالنص المطلوب (المرجع ")[0].trim();
const ID = /^[a-z0-9]{12}$/;
function sb(path, opt) { const url = E("SUPABASE_URL"), key = E("SUPABASE_SECRET_KEY") || E("SUPABASE_SERVICE_ROLE_KEY"); if (!url || !key) return Promise.reject(new Error("no-db"));
  return fetch(url + "/rest/v1/ask_share" + path, Object.assign({}, opt, { headers: Object.assign({ apikey: key, "content-type": "application/json" }, /^sb_/.test(key) ? {} : { Authorization: "Bearer " + key }, (opt && opt.headers) || {}), signal: AbortSignal.timeout(6000) })); }
// null = غير موجود أو محجوب؛ وتعذر القراءة خطأ يُرمى (فلا يقال للزائر إن الرابط محذوف وهو قائم)
async function get(id) { if (!ID.test(String(id || ""))) return null; const r = await sb("?select=id,at,q,a,mode,nosrc,badq&hid=is.false&id=eq." + id); if (!r.ok) throw new Error("db " + r.status); return (await r.json())[0] || null; }
module.exports = { sign, verify, sealer, questionOf, splitRefs, normQ, normA, idOf, showQ, sb, get, ID };
