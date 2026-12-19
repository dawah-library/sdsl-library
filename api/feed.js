// خلاصة RSS لآخر مواد المكتبة (/feed.xml) — تُولَّد حيًا من فهرس المقالات كخريطة الموقع — 94439071
const fs = require("../lib/fs"), path = require("path");
const read = p => JSON.parse(fs.readFileSync(path.join(process.cwd(), p), "utf8"));
const x = s => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
module.exports = (req, res) => {
  const base = (process.env.SITE_URL || "https://dawahlibrary.org").replace(/\/$/, "") + "/";
  const SITE = "مكتبة الدعوة السلفية الرقمية";
  let items = [], cat = { authors: [], topics: [] };
  try { items = read("data/articles/index.json").items || []; } catch (e) { }
  try { cat = read("data/catalog.json"); } catch (e) { }
  const A = {}, T = {};
  (cat.authors || []).forEach(a => A[a.id] = a.name || "");
  (cat.topics || []).forEach(t => T[t.id] = t.name || "");
  const list = items.filter(a => !a.h && (a.col || "dawah") === "dawah")
    .sort((a, b) => String(b.d || b.ad || "").localeCompare(String(a.d || a.ad || ""))).slice(0, 50);
  const pd = d => { const t = Date.parse(d + "T00:00:00Z"); return isNaN(t) ? "" : `<pubDate>${new Date(t).toUTCString()}</pubDate>`; };
  const body = list.map(a => {
    const link = base + "book/" + a.id + "/1";
    return `<item><title>${x(a.t)}</title><link>${x(link)}</link><guid isPermaLink="true">${x(link)}</guid>`
      + (A[a.a] ? `<dc:creator>${x(A[a.a])}</dc:creator>` : "")
      + (T[a.tp] ? `<category>${x(T[a.tp])}</category>` : "")
      + (a.d ? pd(a.d) : "") + `</item>`;
  }).join("\n");
  res.setHeader("content-type", "application/rss+xml; charset=utf-8");
  res.setHeader("cache-control", "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400");
  res.status(200).end(`<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">\n<channel><title>${x(SITE)}</title><link>${x(base)}</link><description>جديد مقالات وفتاوى ${x(SITE)}</description><language>ar</language><atom:link href="${x(base + "feed.xml")}" rel="self" type="application/rss+xml"/>\n${body}\n</channel>\n</rss>`);
};
