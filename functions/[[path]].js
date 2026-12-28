// صفحات الموقع على Cloudflare Pages: نفس عمل إعادة التوجيه في vercel.json —
// صفحة index.html مع عنوان ووصف ونص مناسب لكل كتاب أو مقال (api/page.js) لمحركات البحث ومعاينة الروابط.
// الملفات الثابتة (js/css/data/الصور…) مستثناة من هذه الدالة في _routes.json فلا تُحسب طلباتها.
import { run } from "./_lib/adapter.js";
import { secure } from "./_lib/sec.js";
import page from "../api/page.js";
import sitemap from "../api/sitemap.js";
import feed from "../api/feed.js";
import privacy from "../api/privacy.js";

const SCAN = /(?:\.(?:php|asp|aspx|jsp|cgi|env|ini|bak|sql)$|^\/(?:wp-|\.git|\.env|cgi-bin|xmlrpc))/i;
const REDIR = [[/^\/author\/w73\/?$/, "/author/w53", 301], [/^\/book\/umda(?:\/.*)?$/, "/book/umdafiqh/1", 302]];

// عدّاد استدعاءات الدالة (الحد المجاني ١٠٠ ألف يوميًا بتوقيت UTC): يتجمّع في الذاكرة ويُرسل دفعات إلى جدول notify_state (k=fn:اليوم:عشوائي)؛
// القراءة المجمّعة من /__fnstat. هو حدّ أدنى (قد تضيع دفعة عند انتهاء العملية)، ويُقارَن بلوحة Cloudflare عند توفرها.
// ومعه تصنيف بلا بيانات شخصية لمعرفة مصدر الاستهلاك: أول جزء من المسار (by)، وعدد طلبات محركات البحث والزواحف المعلنة (bot)
let CN = 0, CI = 0, CT = Date.now(), CB = {}, CBOT = 0;
const BOTS = /bot|crawl|spider|slurp|facebookexternalhit|bytespider|gptbot|claudebot|ccbot|ahrefs|semrush|mj12|petal|yandex|baidu/i;
function count(ctx, p) {
  CN++; if (/^\/book\/[^/]+\/(?!1$)\d+/.test(p)) CI++;
  const seg = (/^\/([a-z0-9_-]{1,20})(?=\/|$)/i.exec(p) || [, /\.[a-z0-9]{2,5}$/i.test(p) ? "(file)" : "(root)"])[1].toLowerCase();
  CB[seg] = (CB[seg] || 0) + 1; if (BOTS.test(ctx.request.headers.get("user-agent") || "")) CBOT++;
  const e = ctx.env || {}, key = e.SUPABASE_SECRET_KEY, url = e.SUPABASE_URL;
  if (!key || !url || (CN < 10 && Date.now() - CT < 60000)) return;
  const n = CN, i = CI, by = CB, bot = CBOT; CN = 0; CI = 0; CB = {}; CBOT = 0; CT = Date.now();
  const k = "fn:" + new Date().toISOString().slice(0, 10) + ":" + Math.random().toString(36).slice(2, 10);
  ctx.waitUntil(fetch(url + "/rest/v1/notify_state", { method: "POST", headers: { apikey: key, Authorization: "Bearer " + key, "content-type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify({ k, v: { n, i, by, bot } }) }).catch(() => { }));
}
async function fnstat(ctx) {
  const e = ctx.env || {}, key = e.SUPABASE_SECRET_KEY, url = e.SUPABASE_URL;
  if (!key || !url) return new Response(JSON.stringify({ ok: false, why: "no-key" }), { status: 503, headers: { "content-type": "application/json" } });
  const out = { ok: true, note: "حدّ أدنى للاستدعاءات (UTC)", days: {} };
  for (const d of [0, 1]) {
    const day = new Date(Date.now() - d * 864e5).toISOString().slice(0, 10);
    // Supabase لا يعيد أكثر من ألف صف في الرد مهما كان limit (كان العدد يقف عند ١٠٠٠ دفعة فينقص عن الواقع): تُقرأ الصفوف ألفًا ألفًا، حتى ٢٠ ألفًا
    const pg = o => fetch(url + "/rest/v1/notify_state?select=v&order=k&k=like." + encodeURIComponent("fn:" + day + ":%") + "&limit=1000&offset=" + o, { headers: { apikey: key, Authorization: "Bearer " + key, Prefer: "count=exact" } });
    const r0 = await pg(0), all = +((r0.headers.get("content-range") || "").split("/")[1]) || 0, rows = r0.ok ? await r0.json() : [], step = rows.length || 1000, offs = [];
    for (let o = step; o < all && offs.length < 19; o += step) offs.push(o);
    (await Promise.all(offs.map(o => pg(o).then(r => r.ok ? r.json() : []).catch(() => [])))).forEach(x => rows.push(...x));
    out.days[day] = { total_flushes: all, partial: !r0.ok || rows.length < all, n: rows.reduce((a, x) => a + ((x.v || {}).n || 0), 0), inner_book: rows.reduce((a, x) => a + ((x.v || {}).i || 0), 0), flushes: rows.length };
  }
  return new Response(JSON.stringify(out), { headers: { "content-type": "application/json", "cache-control": "public, max-age=0, s-maxage=60", "x-robots-tag": "noindex" } });
}
export async function onRequest(ctx) { const p = new URL(ctx.request.url).pathname; count(ctx, p); if (p === "/__fnstat") return secure(await fnstat(ctx)); const r = await handle(ctx), h = new Headers(r.headers); h.set("x-fn", "1"); return secure(new Response(r.body, { status: r.status, statusText: r.statusText, headers: h })); }

async function handle(ctx) {
  const u = new URL(ctx.request.url), p = u.pathname;
  if (u.hostname === "www.dawahlibrary.org" || u.hostname.endsWith(".pages.dev") && ctx.env.CANONICAL_REDIRECT === "1")
    return Response.redirect("https://dawahlibrary.org" + p + u.search, 301);
  for (const [rx, to, c] of REDIR) if (rx.test(p)) return Response.redirect(new URL(to, u).href, c);
  if (p === "/googlec47f7da6c5ab49dc.html") return new Response("google-site-verification: googlec47f7da6c5ab49dc.html", { status: 200, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=3600" } }); // تحقق ملكية Search Console: يُخدَم من الدالة لأن Pages يحوّل ملف .html الثابت بـ 308
  if (SCAN.test(p)) { const r = await ctx.env.ASSETS.fetch(new URL("/404.html", u)); return new Response(r.body, { status: 404, headers: r.headers }); }
  if (p === "/sitemap.xml") return run(sitemap, ctx, { url: "/api/sitemap", preload: ["data/catalog.json"], retry: true });
  if (p === "/feed.xml") return run(feed, ctx, { url: "/api/feed", preload: ["data/catalog.json"], retry: true });
  if (p === "/privacy" || p === "/privacy.html") return run(privacy, ctx, { url: "/api/privacy", preload: ["privacy.html"], retry: true });
  if (/\.[a-z0-9]{2,5}$/i.test(p)) return ctx.next(); // ملف ثابت غير مستثنى صراحة
  const sub = p.replace(/^\/+/, "/");
  const r = await run(page, ctx, { url: "/api/page?__p=" + encodeURIComponent(sub) + (u.search ? "&" + u.search.slice(1) : ""), preload: ["index.html", "data/catalog.json", "data/covers.json", "data/og-ids.json", "data/og-sections.json", "data/text-gate.json"], retry: true });
  if (u.hostname.endsWith(".pages.dev")) { // النسخة على نطاق Cloudflare الفرعي لا تُفهرس: المعتمد dawahlibrary.org وحده
    const h = new Headers(r.headers); h.set("X-Robots-Tag", "noindex"); return new Response(r.body, { status: r.status, headers: h }); }
  return r;
}
