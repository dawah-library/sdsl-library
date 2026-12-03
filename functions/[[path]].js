// صفحات الموقع على Cloudflare Pages: نفس عمل إعادة التوجيه في vercel.json —
// صفحة index.html مع عنوان ووصف ونص مناسب لكل كتاب أو مقال (api/page.js) لمحركات البحث ومعاينة الروابط.
// الملفات الثابتة (js/css/data/الصور…) مستثناة من هذه الدالة في _routes.json فلا تُحسب طلباتها.
import { run } from "./_lib/adapter.js";
import { secure } from "./_lib/sec.js";
import page from "../api/page.js";
import sitemap from "../api/sitemap.js";

const SCAN = /(?:\.(?:php|asp|aspx|jsp|cgi|env|ini|bak|sql)$|^\/(?:wp-|\.git|\.env|cgi-bin|xmlrpc))/i;
const REDIR = [[/^\/author\/w73\/?$/, "/author/w53", 301], [/^\/book\/umda(?:\/.*)?$/, "/book/umdafiqh/1", 302]];

export async function onRequest(ctx) { return secure(await handle(ctx)); }

async function handle(ctx) {
  const u = new URL(ctx.request.url), p = u.pathname;
  if (u.hostname === "www.dawahlibrary.org" || u.hostname.endsWith(".pages.dev") && ctx.env.CANONICAL_REDIRECT === "1")
    return Response.redirect("https://dawahlibrary.org" + p + u.search, 301);
  for (const [rx, to, c] of REDIR) if (rx.test(p)) return Response.redirect(new URL(to, u).href, c);
  if (p === "/googlec47f7da6c5ab49dc.html") return new Response("google-site-verification: googlec47f7da6c5ab49dc.html", { status: 200, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=3600" } }); // تحقق ملكية Search Console: يُخدَم من الدالة لأن Pages يحوّل ملف .html الثابت بـ 308
  if (SCAN.test(p)) { const r = await ctx.env.ASSETS.fetch(new URL("/404.html", u)); return new Response(r.body, { status: 404, headers: r.headers }); }
  if (p === "/sitemap.xml") return run(sitemap, ctx, { url: "/api/sitemap", preload: ["data/catalog.json"], retry: true });
  if (/\.[a-z0-9]{2,5}$/i.test(p)) return ctx.next(); // ملف ثابت غير مستثنى صراحة
  const sub = p.replace(/^\/+/, "/");
  const r = await run(page, ctx, { url: "/api/page?__p=" + encodeURIComponent(sub) + (u.search ? "&" + u.search.slice(1) : ""), preload: ["index.html", "data/catalog.json", "data/covers.json", "data/og-ids.json"], retry: true });
  if (u.hostname.endsWith(".pages.dev")) { // النسخة على نطاق Cloudflare الفرعي لا تُفهرس: المعتمد dawahlibrary.org وحده
    const h = new Headers(r.headers); h.set("X-Robots-Tag", "noindex"); return new Response(r.body, { status: r.status, headers: h }); }
  return r;
}
