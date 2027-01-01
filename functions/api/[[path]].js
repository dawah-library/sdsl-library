// كل طلبات /api/* على Cloudflare Pages: تُوجَّه إلى ملفات api/*.js نفسها عبر المهايئ.
import { run } from "../_lib/adapter.js";
import { SEC } from "../_lib/sec.js";
import ask from "../../api/ask.js";
import askshare from "../../api/askshare.js";
import gh from "../../api/gh.js";
import imp from "../../api/import.js";
import mpost from "../../api/mpost.js";
import notify from "../../api/notify.js";
import page from "../../api/page.js";
import pages from "../../api/pages.js";
import r2put from "../../api/r2put.js";
import remind from "../../api/remind.js";
import sitemap from "../../api/sitemap.js";
import tglink from "../../api/tglink.js";
import translate from "../../api/translate.js";
import edit from "../../api/edit.js";
import drafts from "../../api/drafts.js";
import tpl from "../../api/tpl.js";
import fbr from "../../api/fbr.js";
import tgbot from "../../api/tgbot.js";
import booktext from "../../api/booktext.js";
import bookwrite from "../../api/bookwrite.js";

// المساعد العلمي: وسيط خفيف، والبحث في المتصفح على الفهرس المقلوب data/sx (انظر askx.js)
const H = { gh, import: imp, mpost, notify, page, pages, r2put, remind, sitemap, tglink, translate, ask, askshare, edit, fbr, drafts, tpl, tgbot, booktext, bookwrite };
const DATA = { booktext: ["data/catalog.json"], bookwrite: ["data/catalog.json"], pages: ["data/catalog.json", "data/switches.json"], page: ["index.html", "data/catalog.json"], sitemap: ["data/catalog.json"], translate: ["data/catalog.json"], mpost: ["data/catalog.json"], tgbot: ["data/catalog.json"] };

// تحديد معدل عام لكل عنوان IP (بذاكرة العملية: أفضل جهد لا حصر دقيق). سقف سخي لا يمس الزائر العادي؛ محركات البحث الكبرى مستثناة.
// ما عدا ذلك لكل واجهة حدودها الخاصة بالمستخدم (ask/edit...).
const RL = new Map();
const BOT = /googlebot|bingbot|duckduckbot|yandex|applebot|baiduspider|facebookexternalhit|twitterbot|whatsapp|telegrambot|slackbot|linkedinbot/i;
function over(ip, name, ua) {
  if (BOT.test(ua || "")) return 0;
  const now = Date.now(), W = 60e3, cap = /^(page|pages|sitemap)$/.test(name) ? 300 : 120;
  if (RL.size > 5000) for (const [k, v] of RL) if (now - v.t > W) RL.delete(k);
  const k = ip + "|" + (cap === 300 ? "p" : "o");
  let e = RL.get(k);
  if (!e || now - e.t > W) { e = { t: now, n: 0 }; RL.set(k, e); }
  e.n++;
  return e.n > cap ? Math.max(1, Math.ceil((e.t + W - now) / 1000)) : 0;
}

// عدّاد استدعاءات /api لكل واجهة (كان عدّاد الموقع يحصي الصفحات وحدها، فلم يُعرف من استنفد حصة ٢٨ ديسمبر):
// يتجمع في الذاكرة ويُرسل دفعات إلى notify_state بالمفتاح fa:اليوم:عشوائي والقيمة {n, by:{الواجهة:العدد}}. حدّ أدنى لا حصر دقيق.
let AN = 0, AB = {}, AT = Date.now();
function countApi(ctx, name) {
  AN++; AB[name] = (AB[name] || 0) + 1;
  const e = ctx.env || {}, key = e.SUPABASE_SECRET_KEY, url = e.SUPABASE_URL;
  if (!key || !url || (AN < 25 && Date.now() - AT < 60000)) return;
  const v = { n: AN, by: AB }; AN = 0; AB = {}; AT = Date.now();
  const k = "fa:" + new Date().toISOString().slice(0, 10) + ":" + Math.random().toString(36).slice(2, 10);
  try { ctx.waitUntil(fetch(url + "/rest/v1/notify_state", { method: "POST", headers: { apikey: key, Authorization: "Bearer " + key, "content-type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify({ k, v }) }).catch(() => { })); } catch (e) { }
}

export async function onRequest(ctx) {
  // CORS للنطاق الرئيس فقط: تنداء /api من dawahlibrary.org إلى هذا النطاق البديل عند تعذر الأول (بلا كوكيز، التفويض برمز Bearer من الصفحة نفسها)
  const origin = (ctx.env && ctx.env.API_CORS_ORIGIN) || "https://dawahlibrary.org";
  const CORS = { "access-control-allow-origin": origin, "access-control-allow-methods": "GET, POST, OPTIONS", "access-control-allow-headers": "content-type, authorization", "access-control-max-age": "86400", vary: "origin" };
  if (ctx.request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  const name = String((ctx.params.path || [])[0] || "").replace(/\.js$/, "");
  const h = H[name];
  countApi(ctx, h ? name : "?");
  const wait = h ? over(ctx.request.headers.get("cf-connecting-ip") || "-", name, ctx.request.headers.get("user-agent")) : 0;
  if (wait) return new Response(JSON.stringify({ message: "كثرت الطلبات، أعد المحاولة بعد قليل." }), { status: 429, headers: Object.assign({ "content-type": "application/json; charset=utf-8", "retry-after": String(wait), "x-robots-tag": "noindex" }, CORS, SEC) });
  if (!h) return new Response(JSON.stringify({ message: "غير موجود" }), { status: 404, headers: Object.assign({ "content-type": "application/json; charset=utf-8" }, CORS) });
  const res = await run(h, ctx, { preload: DATA[name] || [], retry: name === "page" || name === "sitemap" });
  res.headers.set("x-robots-tag", "noindex");
  for (const k in SEC) if (!res.headers.has(k)) res.headers.set(k, SEC[k]);
  for (const k in CORS) if (!res.headers.has(k)) res.headers.set(k, CORS[k]);
  return res;
}
