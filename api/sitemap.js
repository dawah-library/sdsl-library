// خريطة الموقع لمحركات البحث (/sitemap.xml) وملف robots.txt
const fs = require("../lib/fs"), path = require("path");
const read = p => JSON.parse(fs.readFileSync(path.join(process.cwd(), p), "utf8"));
const x = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
module.exports = (req, res) => {
  const base = (process.env.SITE_URL || "https://dawahlibrary.org").replace(/\/$/, "") + "/";
  res.setHeader("cache-control", "public, max-age=0, s-maxage=21600, stale-while-revalidate=300");
  if (/robots=1/.test(req.url || "")) {
    res.setHeader("content-type", "text/plain; charset=utf-8");
    return res.status(200).end(`User-agent: *\nAllow: /$\nAllow: /book/*/1$\nDisallow: /book/*/\nDisallow: /api/\nDisallow: /au/\nDisallow: /admin\nDisallow: /account\nDisallow: /favs\n\nSitemap: ${base}sitemap.xml\n`);
  }
  const cat = read("data/catalog.json"); let arts = [], posts = [];
  try { arts = read("data/articles/index.json").items || []; } catch (e) { }
  try { posts = (read("data/posts.json").items || []).filter(p => !p.hide); } catch (e) { }
  const urls = [];
  const add = (p, d, pr) => urls.push(`<url><loc>${x(base + p)}</loc>${d ? `<lastmod>${x(String(d).slice(0, 10))}</lastmod>` : ""}${pr ? `<priority>${pr}</priority>` : ""}</url>`);
  const upd = cat.version ? new Date(+cat.version).toISOString() : null; // آخر تحديث للفهرس: يدعو محركات البحث لإعادة الزحف
  add("", upd, "1.0");
  ["start", "mawsim/ramadan", "library?c=dawah", "library?c=turath", "articles", "fatawa", "bayanat", "furqan", "ithra", "majalla", "alam", "tafrighat", "posts", "authors", "tarajim", "about", "dawah", "history", "contact", "ask", "talaea", "tashjir", "qa", "releases", "quizzes", "summary", "paths", "hifz", "audio", "radio"].forEach(p => add(p, upd, "0.8"));
  cat.books.filter(b => !b.demo && !b.hidden).forEach(b => add("book/" + b.id + "/1", b.added || upd, b.col === "dawah" ? "0.9" : "0.7"));
  // صفحات فصول الكتب الثابتة (tools/kitab.py): في الخريطة المسجلة نفسها عند Google، فلا تحتاج إضافة يدوية (ق-٧٣)
  try { const K = read("data/kitab.json"); add("kitab/", upd, "0.8"); Object.keys(K).forEach(i => { add("kitab/" + i + "/", null, "0.8"); K[i].forEach((_, n) => add("kitab/" + i + "/" + (n + 1), null, "0.7")); }); } catch (e) { }
  arts.filter(a => !a.h).forEach(a => add("book/" + a.id + "/1", a.d || (a.ad ? a.ad : upd), "0.6"));
  cat.authors.filter(a => !a.mergedInto).forEach(a => add("author/" + a.id, upd, "0.6")); // المدموج يُفهرس بالسجل الموحَّد
  posts.filter(p => !p.demo).forEach(p => add("post/" + p.id, p.date || upd, "0.4"));
  try { (read("data/shubuhat.json").items || []).filter(c => !c.hidden && c.st !== "review").forEach(c => add("shubuhat/" + c.id, null, "0.6")); } catch (e) { } // بطاقات شبهات: المنشورة فقط (المحجوبة وقيد المراجعة مستثناة بشرط القسم)
  for (let i = 1; i <= 114; i++) add("mushaf/" + i, null, "0.7"); // سور المصحف
  try { (read("data/hadith/index.json").items || []).forEach(h => add("hadith/x/" + h[0], null, "0.5")); } catch (e) { } // الأربعون ورياض الصالحين وبلوغ المرام
  res.setHeader("content-type", "application/xml; charset=utf-8");
  res.status(200).end(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>`);
};
