// الاستجلاب الدوري من المصادر الأساسية الأخرى والمصادر الإثرائية (الباب الرابع من وثيقة التطوير)
// — لا ينشر شيئًا مباشرة: كل مادة جديدة تُوضع في قائمة مراجعة إدارية data/import-review.json بحالة pending،
//   ويعتمدها المشرف من «الإدارة ← مراجعة المستجلب» فتُضاف إلى المقالات بقسمها ومصدرها ومؤلفها (ب4-12، ب4-13، ب4-40، ب4-44).
// — يحفظ المصدر الأصلي ورابطه وتاريخ النشر (ب4-11)، ويمنع التكرار داخل المصدر وبين المصادر بالعنوان والنص (ب4-8، ب4-37، ب4-38)،
//   ويتخطى التهاني والتعازي والأخبار والمقاطع المرئية بلا نص (ب4-9، ب4-10)، ويسجّل وقت المراجعة ونتائجها وأخطاءها (ب4-35، ب4-41، ب4-42).
// المصادر وإعداداتها في data/sources.json (تُعدَّل من الإدارة)؛ المصدر الموقوف أو المحجوب (403) يُسجَّل ولا يوقف غيره.
// الاستخدام: node tools/source-import.js [معرّف_المصدر | معرّفات,بفواصل | fb لحسابات فيسبوك وحدها | web لمصادر الويب فقط | new للمواقع المضافة حديثًا]
const fs = require("fs"), path = require("path");
const { loadSourceConfig, validateSourceConfig, readFbImportState, mergeFbState, saveJson } = require("./source-config.js");
const ROOT = path.join(__dirname, ".."), DATA = path.join(ROOT, "data");
const SRC = path.join(DATA, "sources.json"), Q = path.join(DATA, "import-review.json"), IDX = path.join(DATA, "articles", "index.json");
const FB_STATE = path.join(DATA, "fb-import-state.json");
const FA = require("./fb-author.js"), PD = require("./page-date.js"), CATP = path.join(DATA, "catalog.json"); let _cat = null;
// نسبة منشور فيسبوك إلى صاحبه: aid المصدر، وإلا مطابقة الاسم، وإلا مؤلف مقترح جديد (لا يُنشر باسم المكتبة)؛ لا يمس الجلب نفسه
function fbAuthor(s) {
  if (s.aid) return s.aid;
  _cat = _cat || readJSON(CATP, null); if (!_cat) return "";
  const r = FA.resolveAuthor(s, _cat); if (!r) return "";
  s.aid = r.aid;
  if (r.created) { _cat.version = Date.now(); fs.writeFileSync(CATP, JSON.stringify(_cat)); }
  if (r.near && r.near.length) FA.saveReview([{ src: s.id, aid: r.aid, name: s.author || s.name, near: r.near, at: new Date().toISOString() }]);
  return r.aid;
}
const readJSON = (p, d) => { try { return JSON.parse(fs.readFileSync(p, "utf8")); } catch (e) { return d; } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const norm = s => String(s || "").replace(/[ً-ْـ​-‏‪-‮﻿]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/\s+/g, " ").trim();
const T = t => norm(String(t || "").replace(/\(?من تراث الدعوة\)?/g, "").replace(/[«»"'()\[\]،,.:؛؟!\-–—]/g, " "));
const decode = s => String(s).replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n)).replace(/&lt;/g, "<").replace(/&gt;/g, ">");
// ترويسات متصفح عادي (بعض الخوادم تقطع الاتصال مع وكلاء غير معروفين)، مع إعادة المحاولة عند الانقطاع المؤقت
const UA = { "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36", "accept": "text/html,application/xhtml+xml,application/xml;q=0.9,application/json;q=0.8,*/*;q=0.7", "accept-language": "ar,en;q=0.8" };
// احترام robots.txt للمصادر الإثرائية (robots:true): يُمنع ما يمنعه الموقع لكل الزواحف (User-agent: *)، ويُحترم Crawl-delay
// المصدر الجاري لكل مسار من المسارات المتوازية (AsyncLocalStorage لا متغير عام: المسارات تتداخل فيتبدّل المتغير العام بينها)
const ALS = new (require("async_hooks").AsyncLocalStorage)(), RB = {};
async function robotsOk(u) {
  const o = new URL(u); let r = RB[o.origin];
  if (!r) { r = RB[o.origin] = { dis: [], allow: [], delay: 0 };
    try { const t = await (await fetch(o.origin + "/robots.txt", { headers: UA, signal: AbortSignal.timeout(15000) })).text(); let on = false;
      for (const l0 of t.split(/\r?\n/)) { const l = l0.replace(/#.*/, "").trim(), m = l.match(/^([\w-]+)\s*:\s*(.*)$/); if (!m) continue; const k = m[1].toLowerCase(), v = m[2].trim();
        if (k === "user-agent") on = v === "*"; else if (on && k === "disallow" && v) r.dis.push(v); else if (on && k === "allow" && v) r.allow.push(v); else if (on && k === "crawl-delay") r.delay = Math.max(r.delay, +v || 0); } } catch (e) { } }
  const pth = o.pathname + o.search, d = r.dis.filter(x => pth.startsWith(x.replace(/\*$/, ""))).sort((a, b) => b.length - a.length)[0], a = r.allow.filter(x => pth.startsWith(x)).sort((x, y) => y.length - x.length)[0];
  return !d || (a && a.length >= d.length);
}
const get0 = (...a) => get(...a);
async function get(u, tries = 3) {
  const CUR = ALS.getStore();
  if (CUR && (CUR.robots || CUR.col === "ithra")) { if (!(await robotsOk(u))) throw new Error("HTTP 410 robots"); const dl = (RB[new URL(u).origin] || {}).delay; if (dl && (CUR.delayMs || 0) < dl * 1000) CUR.delayMs = dl * 1000; }
  for (let t = 1; ; t++) {
    try { const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 45000); const r = await fetch(u, { headers: UA, redirect: "follow", signal: ac.signal }); const body = await r.text(); clearTimeout(tm); if (!r.ok) throw new Error("HTTP " + r.status); return body; }
    catch (e) { if (t >= tries || /HTTP 4(03|04|10)/.test(e.message)) throw e; await sleep(3000 * t); }
  }
}
// رابط مطلق مرمّز (URL يرمّز الحروف العربية في المسار) أو "" إن تعذر
const encURL = (u, b) => { try { const x = new URL(u, b); return x.origin + x.pathname + x.search; } catch (e) { return ""; } };
const shingles = s => { const w = norm(s).split(" "), o = new Set(); for (let i = 0; i + 3 <= w.length; i++) o.add(w.slice(i, i + 3).join(" ")); return o; };
const jacc = (a, b) => { let c = 0; b.forEach(x => a.has(x) && c++); return c / Math.max(1, a.size + b.size - c); };

// النص الرئيس للصفحة: أكثف كتلة فقرات عربية (بلا قوائم الروابط والقوائم الجانبية)
function mainText(html, sel) {
  let h = html.replace(/<!--[\s\S]*?-->/g, " ").replace(/<(script|style|nav|footer|aside|noscript)[\s\S]*?<\/\1>/gi, " ");
  if (sel) { const m = h.match(new RegExp(sel, "i")); if (m) h = m[1] || m[0]; }
  const blocks = [];
  h.split(/<\/(?:div|section|article|td)>/i).forEach(b => {
    const links = (b.match(/<a\b/gi) || []).length, paras = b.split(/<\/p>|<br\s*\/?>|\n/i).map(x => decode(x.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim()).filter(x => (x.match(/[ء-ي]/g) || []).length > 25);
    const len = paras.join(" ").length; if (len > 300 && links < len / 120) blocks.push({ len, paras });
  });
  blocks.sort((a, b) => b.len - a.len);
  return blocks.length ? cssOut(blocks[0].paras.join("\n")) : "";
}
function meta(html, prop) { const m = html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']*)["']`, "i")) || html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${prop}["']`, "i")); return m ? decode(m[1]).trim() : ""; }

// نص من محتوى HTML جاهز (من واجهة ووردبريس أو خلاصة RSS)
const htmlText = h => cssOut(decode(String(h).replace(/<!--[\s\S]*?-->/g, " ").replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ").replace(/<\/(p|div|h\d|li|blockquote)>|<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, " ")).split("\n").map(x => x.replace(/\s+/g, " ").trim()).filter(Boolean).join("\n"));
// أسطر تنسيق Word المتسربة (mso-…، font-family…) تُحذف، ويُنظَّف السطر منها
const cssOut = t => t.split("\n").map(l => l.replace(/[\w-]+\s*:\s*[^;:\u0600-\u06FF]{1,60};/g, " ").replace(/\s+/g, " ").trim()).filter(l => (l.match(/[\u0621-\u064A]/g) || []).length > 3 && !/mso-|font-family|text-align|line-height/i.test(l)).join("\n");
const tag = (x, n) => { const m = x.match(new RegExp(`<${n}[^>]*>([\\s\\S]*?)<\/${n}>`, "i")); return m ? m[1].replace(/^<!\[CDATA\[|\]\]>$/g, "").trim() : ""; };
// الاكتشاف الآلي لطريقة الجلب من رابط الموقع: واجهة ووردبريس ← خلاصة RSS ← خريطة الموقع ← روابط الصفحات المحددة (lists/linkRx) ← روابط الرئيسية
// فيسبوك: واجهة Graph الرسمية إن وُجد رمز (السر FB_TOKENS: {"معرّف المصدر": "الرمز"} أو FB_PAGE_TOKEN)، وإلا صندوق «الزائر بلا حساب» (fb-harvest.js)
async function fbDiscover(s, ctx, L) {
  let toks = {}; try { toks = JSON.parse(process.env.FB_TOKENS || "{}"); } catch (e) { }
  const tok = toks[s.id] || toks[s.fb] || process.env.FB_PAGE_TOKEN, out = []; out.mode = "fb";
  if (!tok) { // بلا رمز: منشورات «الزائر بلا حساب» (tools/fb-harvest.js كل ساعة ← data/fb-inbox.json)
    const box = ctx.fbBox || (ctx.fbBox = readJSON(path.join(DATA, "fb-inbox.json"), { items: [] }));
    const nShared = box.items.filter(p => p.src === s.id && p.shared).length; if (nShared) L("استُبعد " + nShared + " منشورًا مشارَكًا عن حساب آخر (لا يُنسب لصاحب الحساب)");
    box.items.filter(p => p.src === s.id && !p.shared).forEach(p => { const msg = String(p.text); out.push({ id: p.k, u: p.u, video: !!p.video, title: msg.split("\n")[0].slice(0, 90), date: new Date(p.t * 1000).toISOString().slice(0, 10), author: s.author || "", html: msg.split("\n").map(l => "<p>" + l.replace(/[<>&]/g, c => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" })[c]) + "</p>").join("") }); });
    out.mode = out.length ? "fb-web" : "fb-notoken"; if (!out.length) L("لا منشورات في صندوق الزائر بعد (fb-harvest)"); return out; }
  try { const j = JSON.parse(await get("https://graph.facebook.com/v19.0/" + encodeURIComponent(s.fb) + "/posts?fields=id,message,created_time,permalink_url&limit=" + (s.perRun || 25) + "&access_token=" + encodeURIComponent(tok), 1));
    (j.data || []).filter(p => p.message).forEach(p => { const msg = String(p.message); out.push({ id: "p" + String(p.id).replace(/\D/g, "").slice(-14), u: p.permalink_url || "https://www.facebook.com/" + p.id, title: msg.split("\n")[0].slice(0, 90), date: String(p.created_time || "").slice(0, 10), author: s.author || "", html: msg.split("\n").map(l => "<p>" + l.replace(/[<>&]/g, c => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" })[c]) + "</p>").join("") }); }); }
  catch (e) { ctx.errors.push({ src: s.id, url: "graph.facebook.com/" + s.fb, err: e.message }); L("تعذر Graph: " + e.message); }
  return out;
}
async function discover(s, ctx, L) {
  if (s.type === "facebook") return fbDiscover(s, ctx, L);
  const base = (s.base || "").replace(/\/$/, ""), out = []; out.mode = "";
  const fail = (u, e) => { ctx.errors.push({ src: s.id, url: u, err: e.message }); L(`تعذر ${u}: ${e.message}`); if (/HTTP 403/.test(e.message)) out.err = 1; };
  if (base && s.mode !== "html") {
    try { const j = JSON.parse(await get(base + "/wp-json/wp/v2/posts?per_page=" + (s.perRun || 30) + (s.wpCats ? "&categories=" + s.wpCats : "") + "&_embed=author&_fields=id,date,link,title,content,_embedded,_links", 1));
      if (Array.isArray(j) && j.length) { j.forEach(p => out.push({ id: "wp" + p.id, u: p.link, title: decode(htmlText(p.title && p.title.rendered || "")), date: String(p.date || "").slice(0, 10), html: p.content && p.content.rendered || "", author: ((p._embedded && p._embedded.author && p._embedded.author[0]) || {}).name || "" })); out.mode = "wp-json"; return out; } } catch (e) { }
    for (const f of ["/feed", "/rss", "/feed.xml", "/rss.xml", "/ar/feed"]) {
      try { const x = await get(base + f, 1); if (!/<(rss|feed)\b/i.test(x)) continue;
        x.split(/<item\b|<entry\b/i).slice(1).forEach(it => { const u = decode(tag(it, "link") || ((it.match(/<link[^>]+href=["']([^"']+)/) || [])[1] || "")); if (!u) return;
          out.push({ u, title: decode(htmlText(tag(it, "title"))), date: (Date.parse(tag(it, "pubDate") || tag(it, "updated") || tag(it, "published")) ? new Date(tag(it, "pubDate") || tag(it, "updated") || tag(it, "published")).toISOString().slice(0, 10) : ""), html: tag(it, "content:encoded") || "" }); });
        if (out.length) { out.mode = "rss"; out.forEach(e => { if (htmlText(e.html).length < 600) delete e.html; }); return out; } } catch (e) { if (/403/.test(e.message)) { fail(base + f, e); break; } }
    }
  }
  // خلاصات RSS صريحة للمصدر (feeds): تُجرَّب أولًا أيًّا كان mode، وتُصفّى روابطها بـ linkRx إن وُجد — بديل حين تحجب صفحات الأقسام الزاحف (403) وتبقى الخلاصة متاحة
  if ((s.feeds || []).length) {
    const frx = s.linkRx ? new RegExp(s.linkRx) : null;
    for (const f of s.feeds) {
      try { const x = await get(f, 1); if (!/<(rss|feed)\b/i.test(x)) { L(`ليست خلاصة: ${f}`); continue; }
        x.split(/<item\b|<entry\b/i).slice(1).forEach(it => { const u = decode(tag(it, "link") || ((it.match(/<link[^>]+href=["']([^"']+)/) || [])[1] || "")).trim(); if (!u || (frx && !frx.test(u) && !frx.test(encURL(u, f)))) return; if (out.some(e => e.u === u)) return;
          const dt = tag(it, "pubDate") || tag(it, "updated") || tag(it, "published"); out.push({ u, title: decode(htmlText(tag(it, "title"))), date: Date.parse(dt) ? new Date(dt).toISOString().slice(0, 10) : "", html: tag(it, "content:encoded") || "" }); });
      } catch (e) { fail(f, e); }
    }
    if (out.length) { out.mode = "rss"; out.forEach(e => { if (htmlText(e.html).length < 600) delete e.html; }); return out; }
  }
  const lists = (s.lists && s.lists.length ? s.lists : base ? [base + "/"] : []), rx = new RegExp(s.linkRx || (base ? base.replace(/[.]/g, "\\.") + "/[^\"'\\s<>#?]*\\d{3,}[^\"'\\s<>#?]*" : "$^"), "g");
  for (const lp of lists) {
    try { const h = await get(lp);
      if (!s.linkRx) { // روابط المقالات من الصفحة: الموقع نفسه، وفي مسارها رقم، لا أقسام ولا وسوم ولا صفحات تالية
        for (const m of h.matchAll(/href=["']([^"'#]+)["']/g)) { let u; try { u = new URL(decode(m[1]), lp); } catch (e) { continue; }
          if (u.host.replace(/^www\./, "") !== new URL(lp).host.replace(/^www\./, "") || !/\d{3,}/.test(u.pathname) || /\/(category|tag|page|author|search|wp-content|uploads)\//i.test(u.pathname) || /\.(jpg|png|pdf|mp3|mp4)$/i.test(u.pathname) || (s.skipRx && new RegExp(s.skipRx).test(u.pathname))) continue;
          const v = u.origin + u.pathname; if (!out.some(e => e.u === v)) out.push({ u: v }); }
        await sleep(s.delayMs || 1500); continue; }
      let m; while ((m = rx.exec(h))) { const u = decode(m[0].startsWith("http") ? m[0] : new URL(m[0], lp).href); if (!out.some(e => e.u === u)) out.push({ u }); }
      // روابط بحروف عربية غير مرمّزة في href (مثل رواق: /articles/اللوبي-…) لا يطابقها linkRx المكتوب على الصيغة المرمّزة %D8…: يُطابَق الرابط بعد ترميزه أيضًا
      const rx1 = new RegExp(s.linkRx);
      for (const hm of h.matchAll(/href=["']([^"'#]+)["']/g)) { const raw = decode(hm[1]), eu = encURL(raw, lp); if (!eu || rx1.test(raw)) continue; const mm = eu.match(rx1); if (!mm) continue;
        const u = mm[0].startsWith("http") ? mm[0] : new URL(mm[0], lp).href; if (!out.some(e => e.u === u)) out.push({ u }); } }
    catch (e) { fail(lp, e); }
    await sleep(s.delayMs || 1500);
  }
  if (!out.length && base) { // خريطة الموقع: أحدث الروابط
    try { let x = await get(base + "/sitemap.xml", 1); const sub = [...x.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]); if (/<sitemapindex/i.test(x) && sub.length) x = await get(sub.filter(u => /post|article|news/i.test(u)).pop() || sub[0], 1);
      [...x.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => decode(m[1])).filter(u => /\d{3,}|\/\d{4}\//.test(u)).slice(-(s.perRun || 40)).reverse().forEach(u => out.push({ u })); if (out.length) out.mode = "sitemap"; } catch (e) { }
  } else if (out.length) out.mode = "html";
  return out;
}

// اسم الموقع المضاف من «إضافة موقع» بالرابط وحده (autoName): من og:site_name أو واجهة ووردبريس أو عنوان الرئيسية، مرة واحدة
async function siteName(s, L) {
  const base = (s.base || "").replace(/\/$/, ""); if (!base) return;
  let n = "";
  try { const j = JSON.parse(await get(base + "/wp-json", 1)); n = decode(String(j.name || "")).trim(); } catch (e) { }
  if (!n) try { const h = await get(base + "/", 1); n = meta(h, "og:site_name") || decode(((h.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "")).replace(/\s+/g, " ").trim().split(/\s+[|\-–—»:]\s+/)[0]; } catch (e) { }
  n = n.replace(/\s+/g, " ").trim().slice(0, 80);
  if (n && /[\u0600-\u06FFA-Za-z]/.test(n)) { s.name = n; if (!s.siteSuffix) s.siteSuffix = n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); L("اسم الموقع: " + n); delete s.autoName; } // وإن تعذر بقي الاسم النطاقَ وأُعيدت المحاولة في الاستجلاب التالي
}

const runSource = (s, ctx) => ALS.run(s, () => runSource_(s, ctx));
async function runSource_(s, ctx) {
  const st = s.state || (s.state = {}), log = []; const L = m => { log.push(m); console.log(`[${s.id}] ${m}`); };
  if (s.autoName) await siteName(s, L);
  const seen = new Set(st.seen || []); let added = 0, skipped = 0, errs = 0;
  const ents = await discover(s, ctx, L), links = ents.map(e => e.u);
  st.mode = ents.mode || st.mode; if (ents.err) errs++;
  L(`روابط: ${links.length} (${ents.mode || "—"})`); st.links = links.length; // صفر روابط = الاستجلاب متعطل (يُخفى المصدر عن الزوار حتى يعمل)
  const keyOf = en => String(en.id || (s.key === "url" ? [require("crypto").createHash("md5").update(en.u).digest("hex").slice(0, 12)] : null) || (en.u.match(/\d{3,}/) || [require("crypto").createHash("md5").update(en.u).digest("hex").slice(0, 10)])[0]);
  // غير المرئي أولًا ثم الحد: كان الحد يُطبَّق على أول الروابط (الأحدث) فإن رُئيت كلها لم يُستورد شيء من بقية الأرشيف المكتشَف (٢٠ نوفمبر)
  for (const en of ents.filter(e => !seen.has(keyOf(e))).slice(0, s.perRun || 40)) {
    const u = en.u, key = keyOf(en); if (seen.has(key)) continue;
    try {
      const html = en.html || await get(u); if (!en.html) await sleep(s.delayMs || 1500);
      let title = en.title || meta(html, "og:title") || decode((html.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || ""); title = title.replace(new RegExp("\\s*[-|–]\\s*(" + (s.siteSuffix || "$^") + ").*$"), "").trim();
      let author = en.author || meta(html, "author") || meta(html, "article:author") || ((html.match(/(?:بقلم|كتبه|الكاتب)\s*[:：]\s*([^<\n]{3,40})/) || [])[1] || "").trim(); if (/^https?:|حزب النور|السلفي|^admin$/i.test(author)) author = ""; const am = title.match(/[.،]\s*(?:د\/|الشيخ\/|م\/|أ\/|د\.|الشيخ)\s*([^.()]+)$/); if (am) { author = am[1].trim(); title = title.slice(0, am.index).trim(); }
      const text = en.html ? htmlText(en.html) : mainText(html, s.contentRx), date = (en.date || PD.pageDate(html, title) || "").slice(0, 10); // تاريخ الصدور الأصلي (tools/page-date.js)
      seen.add(key);
      // فيسبوك: لا يُنشر عنوان مقطع مرئي وحده؛ ويُقبل المقطع إن صحبه منشور يتحدث عنه أو يلخصه (قرار المدير ٢١ نوفمبر)
      const fbClean = s.type === "facebook" ? text.replace(/https?:\/\/\S+/g, " ").replace(/#[^\s#]+/g, " ").replace(/[\u{1F000}-\u{1FAFF}\u2600-\u27BF\uFE0F*>_~]/gu, " ").replace(/\s+/g, " ").trim() : text;
      const vidTitle = s.type === "facebook" && ((en.video && fbClean.length < 120) || (/\s[|｜]\s/.test(fbClean) && fbClean.length < 250) || (/فيديو|مقطع|حلقة|محاضرة|خطبة|بث مباشر/.test(fbClean) && fbClean.length < 80) || (fbClean.length < 150 && (s.author || "").split(/\s+/).pop().length > 2 && new RegExp((s.author || "").split(/\s+/).pop() + "\\s*$").test(fbClean))); // عنوان يُختم باسم الشيخ
      const reason = /^(تهنئة|تعزية)|بخالص العزاء/.test(title) ? "تهنئة/تعزية" : (s.skipRx && new RegExp(s.skipRx).test(title)) || (s.skipTextRx && new RegExp(s.skipTextRx, "i").test(text.slice(0, 1500))) ? "خارج النطاق (خبر/مقطع)" : vidTitle ? "عنوان مقطع مرئي بلا منشور يصحبه" : fbClean.length < (s.minChars || 600) ? "بلا نص كافٍ (مقطع مرئي أو صوتي)" : "";
      if (!reason && s.authorRx && !new RegExp(s.authorRx).test(author + " " + text.slice(0, 300))) { skipped++; continue; } // مصدر مخصوص بكتّاب بأعينهم (مثل مقالات الطلائع)
      if (reason) { skipped++; continue; }
      // التكرار: في الفهرس القائم (مصادر أخرى) أو في قائمة المراجعة
      const tw = ctx.idx.items.find(x => T(x.t) === T(title)), qd = ctx.q.items.find(x => T(x.t) === T(title));
      let dup = null; if (tw) dup = tw.id; else if (qd) dup = qd.id;
      if (!dup) { const S1 = shingles(text); for (const x of ctx.q.items.slice(-400)) if (x.text && jacc(S1, shingles(x.text)) > 0.8) { dup = x.id; break; } }
      if (dup) { skipped++; L(`مكرر (${dup}): ${title}`); continue; }
      if (s.type === "facebook" && (s.to || "posts") === "posts" && s.auto) { // نشر تلقائي في «المنشورات» دون مراجعة (باختيار الإدارة لهذا الحساب)
        const pp = path.join(DATA, "posts.json"), P = readJSON(pp, { items: [] }), pid = "fb" + s.id.replace(/^fb-/, "").slice(0, 12) + key;
        if (!P.items.some(x => x.id === pid || (x.url && x.url === u))) { P.items.unshift(Object.assign({ id: pid, date: date || new Date().toISOString().slice(0, 10), text: text.slice(0, 20000), url: u, src: "فيس بوك" }, (s.aid || fbAuthor(s)) ? { authorId: s.aid } : {})); fs.writeFileSync(pp, JSON.stringify(P)); }
        added++; L(`+ نُشر في المنشورات: ${title}`); continue; }
      ctx.q.items.push({ id: s.id + key, src: s.id, srcName: s.name, col: s.col || "dawah", u, t: title, author, d: date, text: s.perm === "doc" ? text.slice(0, 60000) : "", st: "pending", at: new Date().toISOString(), lic: s.lic || "", to: s.type === "facebook" ? (s.to || "posts") : "" }); // بلا إذن موثق (perm:"doc"): عنوان وصاحب نص ورابط فقط — لا يُكتب النص ولا مقطع منه في أي ملف عام حتى في طابور المراجعة (توجيه 95826884 وقيد المنسق)
      added++; L(`+ للمراجعة: ${title}${author ? " — " + author : ""}`);
    } catch (e) { errs++; ctx.errors.push({ src: s.id, url: u, err: e.message }); L(`خطأ ${u}: ${e.message}`); if (/HTTP 4(03|29)/.test(e.message)) { L("المصدر يرفض الطلبات الآلية الآن؛ توقف."); break; } }
  }
  st.seen = [...seen].slice(-5000); st.lastRun = new Date().toISOString(); st.last = { added, skipped, errs };
  return { id: s.id, added, skipped, errs };
}

// المصدر الإثرائي سليم الاستجلاب: مفعّل، وراجعه الاستجلاب، ووجد روابط في آخر مراجعة (أو له مواد مرئية من قبل)؛ وغير السليم
// يُخفى عن الزوار والأعضاء في قسم «المصادر الإثرائية» حتى تُحل مشكلته (طلب المدير ٣٠ نوفمبر)، ويبقى ظاهرًا للإدارة بوسم «متعطل»
const srcOk = x => { const st = x.state || {}; return x.on !== false && !!st.lastRun && (st.links != null ? st.links > 0 : (st.seen || []).length > 0); };
(async () => {
  const conf = loadSourceConfig(SRC), only = process.argv[2], facebookOnly = only === "fb";
  const webOnly = only === "web";
  const fbState = webOnly ? null : readFbImportState(FB_STATE);
  if (!webOnly) for (const source of conf.sources) if (source.type === "facebook") {
    source.state = mergeFbState(source.state, fbState.states[source.id]);
  }
  const ctx = { idx: readJSON(IDX, { items: [] }), q: readJSON(Q, { v: 1, items: [] }), errors: [] };
  const res = [];
  // المصادر الإثرائية (col=ithra) تُجدَّد أسبوعيًا يوم الجمعة (UTC) بدل اليوم؛ ويبقى التشغيل اليدوي أو بمعرّف المصدر متاحًا في أي وقت
  const ev = process.env.GITHUB_EVENT_NAME || "", ithraDue = !!only || !ev || ev === "workflow_dispatch" || new Date().getUTCDay() === 5;
  // only: معرّف مصدر، أو عدة معرّفات بفواصل، أو fb (حسابات فيسبوك)، أو new (المصادر المضافة التي لم تُراجَع بعد — تعمل فور إضافتها)
  const ids = only && !/^(fb|web|new)$/.test(only) ? new Set(only.split(",")) : null, isNew = s => s.type !== "facebook" && !(s.state && s.state.lastRun);
  const run = [];
  for (const s of conf.sources) { if (s.to === "talamag") continue; /* مصدر مخصوص لبنك المجلة وحده (to=talamag)؛ وصفحة «تحت العشرين» نفسها to=posts فتُنشر في المنشورات وتُجمع للمجلة معًا */ if (only && (facebookOnly ? s.type !== "facebook" : webOnly ? s.type === "facebook" : only === "new" ? !isNew(s) : !ids.has(s.id))) continue; if (s.col === "ithra" && !ithraDue) { res.push({ id: s.id, weekly: true }); continue; } if (s.on === false || !((s.lists || []).length || s.base || s.type === "facebook")) { res.push({ id: s.id, off: true }); continue; } run.push(s); }
  // بالتوازي: كل موقع في مسار مستقل (بمهلته بين الطلبات)، حتى ٨ مواقع معًا؛ وحسابات فيسبوك في مسار واحد متتابع (حد واجهة فيسبوك)
  const fb = run.filter(s => s.type === "facebook"), web = run.filter(s => s.type !== "facebook"), lanes = [async () => { for (const s of fb) res.push(await runSource(s, ctx)); }];
  let k = 0; const POOL = Math.min(8, web.length);
  for (let i = 0; i < POOL; i++) lanes.push(async () => { while (k < web.length) { const s = web[k++]; try { res.push(await runSource(s, ctx)); } catch (e) { ctx.errors.push({ src: s.id, url: s.base || "", err: e.message }); res.push({ id: s.id, err: e.message }); } } });
  await Promise.all(lanes.map(f => f()));
  ctx.q.items = ctx.q.items.slice(-3000); ctx.q.errors = ctx.errors.slice(-200); ctx.q.lastRun = new Date().toISOString(); ctx.q.results = res;
  // ترقية المنشور ملخصًا إلى النص الكامل حين يصير مصدره «كاملًا» (lic فارغ): يُجلب نص كل مادة من رابطها مرة واحدة
  const full = new Map(conf.sources.filter(s => s.col === "ithra" && s.lic !== "link" && s.on !== false && s.perm === "doc").map(s => [s.id, s])); let up = 0; // الترقية للنص الكامل للمصادر ذات الإذن الموثق فقط
  for (const it of ctx.idx.items) { const s = full.get(it.src); if (only || !ithraDue || !s || it.lic !== "link" || up >= 60) continue;
    try { let text = ""; const get = u => ALS.run(s, () => get0(u)); // احترام robots ومهلة الموقع هنا أيضًا
      const wp = (it.id.match(/wp(\d+)$/) || [])[1];
      if (wp && s.base) { const j = JSON.parse(await get(s.base.replace(/\/$/, "") + "/wp-json/wp/v2/posts/" + wp + "?_fields=content", 1)); text = htmlText((j.content || {}).rendered || ""); }
      if (text.length < 300) { text = mainText(await get(it.u), s.contentRx); }
      if (text.length < 300) continue;
      const pages = text.length > 7000 ? text.split("\n").reduce((ps, l) => { const last = ps[ps.length - 1]; if (last.length + l.length > 5000) ps.push(l); else ps[ps.length - 1] = last ? last + "\n" + l : l; return ps; }, [""]) : [text];
      const gp = path.join(DATA, "articles", it.f + ".json"), g = readJSON(gp, {}); g[it.id] = { pages }; fs.writeFileSync(gp, JSON.stringify(g));
      delete it.lic; it.n = text.length; up++; console.log("[ithra] نص كامل:", it.t); await sleep(s.delayMs || 1500);
    } catch (e) { ctx.errors.push({ src: it.src, url: it.u, err: "نص كامل: " + e.message }); } }
  if (up) fs.writeFileSync(IDX, JSON.stringify(ctx.idx));
  validateSourceConfig(conf);
  saveJson(Q, ctx.q);
  if (facebookOnly) {
    // Facebook may update its own runtime state and ordinary queue/posts outputs, never the shared inventory.
    for (const source of fb) if (source.state) fbState.states[source.id] = source.state;
    saveJson(FB_STATE, fbState);
  } else {
    saveJson(SRC, conf, 1);
    // قائمة عامة صغيرة بأسماء المصادر الإثرائية وروابطها (يقرؤها قسم «المصادر الإثرائية» ليعرض المصادر المضافة من الإدارة)
    saveJson(path.join(DATA, "ithra-sources.json"), { sources: conf.sources.filter(x => x.col === "ithra").map(x => ({ id: x.id, name: x.name, url: x.base || (x.lists || [])[0] || "", on: x.on !== false, stype: x.stype || "", blocked: !!(x.on === false && /موقوف/.test(x.note || "")), ok: srcOk(x) })) });
  }
  console.log(JSON.stringify(res));
})().catch(e => { console.error(e.message); process.exitCode = 1; });
