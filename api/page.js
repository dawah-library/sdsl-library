// دالة خادم Vercel: صفحات قابلة للفهرسة في محركات البحث ولمعاينة الروابط عند مشاركتها.
// تعيد صفحة الموقع نفسها (index.html) مع عنوان ووصف وصورة مناسبة لكل كتاب أو مقال أو مؤلف،
// ونص الصفحة مكتوبًا داخلها ليقرأه محرك البحث، ثم يكمل الموقع عمله عاديًا في المتصفح.
const fs = require("../lib/fs"), path = require("path");
const REL = require("../related.js");
const ROOT = process.cwd(), SITE = "مكتبة الدعوة السلفية الرقمية";
let TPL = null, CAT = null, AIDX = null;
const read = p => JSON.parse(fs.readFileSync(path.join(ROOT, p), "utf8"));
const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const plain = s => String(s || "").replace(/^# /gm, "").replace(/\s+\n/g, "\n").trim();
const cut = (s, n) => { s = plain(s).replace(/\s+/g, " "); return s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, "") + "…" : s; };
function cat() { if (!CAT) { CAT = read("data/catalog.json"); CAT.merged = new Map(CAT.books.filter(b => b.hidden && b.mergedInto).map(b => [b.id, b])); CAT.books = CAT.books.filter(b => !b.hidden); } return CAT; } // المخفي لا يُعرض لمحركات البحث
function aidx() { if (!AIDX) { try { AIDX = (read("data/articles/index.json").items || []).filter(x => !x.h); } catch (e) { return []; } } return AIDX; }
// بوابة ظهور النص (ق-٣٠، ق-٥٧): نص الكتاب المصور الذي لم يكتمل تدقيقه لا يُكتب في الصفحة لمحركات البحث ومعاينة الروابط كما لا يراه الزائر
let GATE = null; const gated = (b, p) => { if (!GATE) { try { GATE = read("data/text-gate.json"); } catch (e) { return false; } } return !!(b.pdf && (b.id in (GATE.b || {}) || ((GATE.pg || {})[b.id] || []).includes(p))); };
let OGSM = null; const OGS = () => { if (!OGSM) { try { OGSM = read("data/og-sections.json"); } catch (e) { return {}; } } return OGSM; }; // بطاقات الأقسام من tools/og_text_cards.py
const author = id => (cat().authors.find(a => a.id === id) || {});
const topic = id => (cat().topics.find(t => t.id === id) || {});
const COL = () => { const L = cat().labels || {}; return { dawah: L.col_dawah || "مكتبة الدعوة السلفية", turath: L.col_turath || "المكتبة العامة", ithra: L.col_ithra || "المصادر الإثرائية" }; };
async function template(origin) {
  if (TPL) return TPL;
  try { TPL = fs.readFileSync(path.join(ROOT, "index.html"), "utf8"); }
  catch (e) { const r = await fetch(origin + "/index.html"); TPL = await r.text(); }
  return TPL;
}
async function findItem(id, origin) {
  const b = cat().books.find(x => x.id === id);
  if (b) {
    let sh = null;
    if (!b.vf) { try { sh = read("data/books/" + id + ".json"); } catch (e) { } }
    else { try { const ac = new AbortController(), t = setTimeout(() => ac.abort(), 4000); const r = await fetch("https://raw.githubusercontent.com/" + (process.env.GITHUB_REPO || "dawah-library/sdsl-library") + "/main/vols/" + encodeURIComponent(id) + ".json", { signal: ac.signal }); clearTimeout(t); if (r.ok) sh = await r.json(); } catch (e) { } }
    return { b, pages: sh && sh.pages, pl: sh && sh.pl, toc: sh && sh.toc };
  }
  const x = aidx().find(y => y.id === id);
  if (!x) return null;
  let pages = null;
  try { const g = read("data/articles/" + x.f + ".json"); pages = g[id] && g[id].pages; } catch (e) { }
  return { b: { id, title: x.t, authorId: x.a, topicId: x.tp, date: x.d, type: "article", col: x.col || "dawah", url: x.u, fa: x.fa }, pages };
}
const SECTIONS = {
  start: ["ابدأ من هنا", "دليل الزائر الجديد: لطالب العلم، ولمن يعد خطبة، وللباحث في مسألة، ولمن يربي أبناءه، ولكل منهم ثلاث خطوات."],
  mawsim: ["مجموعة رمضان", "أحكام الصيام والقيام والاعتكاف وزكاة الفطر والعيد، والاستعداد لشهر رمضان: كتب مشايخ الدعوة السلفية وفتاواهم ومقالاتهم وخطب مختارة في صفحة واحدة."],
  library: ["المكتبة", "كتب مشايخ الدعوة السلفية بمصر، والمكتبة العامة: كتب التراث الإسلامي والمراجع وكتب العلماء والباحثين من خارج الدعوة، للقراءة والبحث."],
  quizzes: ["اختبارات الكتب", "اختبر فهمك لكتب المكتبة بثلاثة مستويات مع التصحيح الفوري."],
  summary: ["اختصار الكتب", "اختصر أي كتاب من كتب المكتبة بالنسبة التي تختارها، بألفاظ المؤلف، وحمّله PDF."],
  talaea: ["الطلائع", "عالم الأطفال في مكتبة الدعوة السلفية الرقمية: ألعاب تعليمية وقرآن وآداب ومعرفة."],
  releases: ["جديد الإصدارات", "جديد الإصدارات: كتب مشايخ الدعوة السلفية بمصر وإصدارات دور النشر، في مكتبة الدعوة السلفية الرقمية."],
  majalla: ["مجلة مكتبة الدعوة السلفية", "مجلة دورية تجمع في كل عدد موضوعًا علميًا أو دعويًا من كتب المكتبة ومقالاتها وفتاواها، مرتبةً في أبواب."],
  articles: ["المقالات", "مقالات موقع صوت السلف وأنا السلفي في العقيدة والفقه والمنهج والتربية، مصنفة بالموضوع والكاتب، في مكتبة الدعوة السلفية الرقمية."],
  fatawa: ["الفتاوى", "فتاوى مشايخ الدعوة السلفية بمصر، ومنها فتاوى الشيخ ياسر برهامي، مصنفة بالأبواب الفقهية وقابلة للبحث، في مكتبة الدعوة السلفية الرقمية."],
  bayanat: ["بيانات الدعوة السلفية", "بيانات الدعوة السلفية بمصر وحزب النور مرتبة بالتاريخ، في مكتبة الدعوة السلفية الرقمية."],
  posts: ["منشورات", "منشورات مشايخ الدعوة السلفية وكتّابها، وجديد المكتبة."],
  furqan: ["قضايا الفرقان", "المؤلفات المنهجية للدعوة السلفية في قضايا الفرقان."],
  tafrighat: ["تفريغات", "دروس مشايخ الدعوة السلفية وشروحهم مفرغة نصيًا للقراءة والبحث، في مكتبة الدعوة السلفية الرقمية."],
  authors: ["المؤلفون", "مشايخ الدعوة السلفية بمصر وعلماء التراث: تراجمهم وكتبهم ومقالاتهم وفتاواهم في مكتبة الدعوة السلفية الرقمية."],
  ithra: ["المصادر الإثرائية", "بحوث ودراسات ومقالات علمية وشرعية من مراكز ومجلات خارج المصادر الأساسية، بمصادرها وروابطها الأصلية."],
  tarajim: ["التراجم", "تراجم مشايخ الدعوة السلفية بمصر وعلمائها، في مكتبة الدعوة السلفية الرقمية."],
  about: ["من نحن", "التعريف بمكتبة الدعوة السلفية الرقمية."],
  dawah: ["التعريف بالدعوة السلفية", "التعريف بالدعوة السلفية بمصر: نشأتها ومنهجها وأصولها، من مكتبة الدعوة السلفية الرقمية."],
  history: ["تاريخ الدعوة السلفية", "تاريخ الدعوة السلفية بمصر ومحطاتها ورجالها، من مكتبة الدعوة السلفية الرقمية."],
  contact: ["تواصل معنا", "تواصل مع إدارة مكتبة الدعوة السلفية الرقمية."],
  search: ["البحث", "البحث في نصوص كتب المكتبة ومقالاتها."],
  qabasat: ["قبسات", "صمّم صورة من نص مختار من كتب المكتبة لمشاركتها."],
  ask: ["المساعد العلمي", "مساعد بالذكاء الاصطناعي يبحث في كتب المكتبة ويجيب مع الإحالة إلى الكتاب والصفحة."],
  ai: ["المساعد العلمي", "مساعد بالذكاء الاصطناعي يبحث في كتب المكتبة ويجيب مع الإحالة إلى الكتاب والصفحة."],
  hadith: ["الحديث النبوي", "كتب الحديث النبوي بالمتن والتخريج والشرح والتبويب الموضوعي في مكتبة الدعوة السلفية الرقمية."],
  mushaf: ["المصحف الشريف", "المصحف الشريف بالتفسير الميسر وشرح الغريب والاستماع، مع خدمات علمية مصاحبة."],
  hifz: ["حفظ المتون", "حفظ المتون العلمية بالورد اليومي والمراجعة والاختبار."],
  mawsua: ["الموسوعات", "موسوعات علمية وتربوية مرتبة بالموضوعات تجمع من كتب المكتبة."],
  athar: ["الآثار", "آثار السلف مصنفة بالموضوعات مع العزو إلى مصادرها."],
  misbar: ["مسبار", "البحث الموضوعي المعمّق في نصوص المكتبة."],
  khutab: ["الخطب", "خطب منبرية مرتبة بالموضوعات والمناسبات."],
  qa: ["الأسئلة والأجوبة", "أسئلة القراء وأجوبتها من فتاوى مشايخ الدعوة السلفية."],
};
// الكتب المتصلة (الأصل وشروحه، والتفريغات، والطبعات، وكتب المؤلف) روابط داخلية لمحركات البحث — related.js المشترك مع الواجهة
function relHtml(b) { let G = []; try { G = REL.of(b, cat().books); } catch (e) { return ""; } if (!G.length) return "";
  return `<nav aria-label="كتب متصلة">${G.map(g => `<h2>${esc(g.t)}</h2><ul>${g.items.map(x => `<li><a href="/book/${esc(x.id)}/1">${esc(x.setTitle || x.title)}</a>${x.authorId !== b.authorId && author(x.authorId).name ? " — " + esc(author(x.authorId).name) : ""}</li>`).join("")}</ul>`).join("")}</nav>`; }
async function build(p, q, base) {
  // صفحة الكتاب (#/card، ق-٧٤): بطاقتها لمحركات البحث ومعاينة الروابط هي صفحة الكتاب الأولى، وهي المعتمدة
  const cd = /^\/card\/([^/]+)/.exec(p); if (cd) { const r = await build("/book/" + cd[1] + "/1", q, base); r.canon = "book/" + decodeURIComponent(cd[1]) + "/1"; return r; }
  const seg = p.split("/").filter(Boolean).map(decodeURIComponent), v = (seg[0] || "").toLowerCase();
  const r = { title: SITE, desc: "", body: "", ld: null, type: "website", noindex: false };
  if (!v) { // الرئيسية: بيانات منظمة للموقع والجهة، ونص ورابط داخلي لأهم الأقسام يقرؤه الزاحف
    const logo = base + "assets/logo-sdsl-128.png";
    r.ld = [{ "@context": "https://schema.org", "@type": "WebSite", name: SITE, url: base, inLanguage: "ar" },
      { "@context": "https://schema.org", "@type": "Organization", name: SITE, url: base, logo }];
    const links = [["library?c=dawah", "كتب مشايخ الدعوة السلفية"], ["library?c=turath", "المكتبة العامة: كتب التراث"], ["articles", "المقالات"], ["fatawa", "الفتاوى"], ["hadith", "الحديث النبوي"], ["mushaf", "المصحف الشريف"], ["hifz", "حفظ المتون"], ["mawsua", "الموسوعات"], ["ask", "المساعد العلمي"], ["search", "البحث في نصوص المكتبة"]];
    r.body = `<h1>${esc(SITE)}</h1><p>المكتبة الرقمية للدعوة السلفية: كتب المشايخ ومقالاتهم وفتاواهم، والمكتبة العامة لكتب التراث، مع القراءة والبحث في النصوص والحديث والمصحف وحفظ المتون.</p><nav aria-label="أقسام الموقع"><ul>${links.map(([h, t]) => `<li><a href="/${h}">${esc(t)}</a></li>`).join("")}</ul></nav>`;
    return r;
  }
  if (v === "book" && seg[1]) {
    const mg = cat().merged.get(seg[1]); // كتاب حلّ محله غيره: يُعرض البديل برابطه المعتمد، والواجهة تحوّل القارئ إلى الصفحة المقابلة (vBook)
    if (mg && cat().books.some(x => x.id === mg.mergedInto)) { const to = "book/" + mg.mergedInto + "/" + (mg.mergedSame && parseInt(seg[2]) || mg.mergedPage || 1), r = await build("/" + to, q, base); r.canon = to; return r; }
    const it = await findItem(seg[1], base.replace(/\/$/, "")); if (!it) { r.noindex = true; r.title = "غير موجود — " + SITE; return r; }
    const b = it.b, a = author(b.authorId), art = b.type === "article", n = it.pages ? it.pages.length : (b.n || 1);
    const pg = Math.min(Math.max(1, parseInt(seg[2]) || 1), n), lbl = it.pl && it.pl[pg - 1] && !/^(?:ج\s*0\s*)?ص\s*0$/.test(String(it.pl[pg - 1]).trim()) ? it.pl[pg - 1] : (art ? "" : "ص " + pg);
    const name = b.setTitle ? b.title : b.title, tg = !art && gated(b, pg), txt = it.pages && !tg ? String(it.pages[pg - 1] || "").replace(/-*\s*NO\s+PAGE\s+NO\s*-*/gi, "\n") : "";
    if (tg && pg > 1) r.noindex = true;
    r.title = name + (lbl && n > 1 ? " — " + lbl : "") + (a.name ? " | " + a.name : "");
    r.ogt = name + (pg > 1 && lbl && n > 1 ? " — " + lbl : "");
    r.desc = (pg === 1 && b.card && b.card.summary ? cut(b.card.summary, 180) : (plain(txt).length > 25 ? cut(txt, 180) : "")) || [b.setTitle || name, a.name, b.source].filter(Boolean).join(" — ");
    r.type = art ? "article" : "book";
    try { // صورة المعاينة: بطاقة (غلاف هذا الكتاب + شعار الموقع واسمه) من tools/og_cards.py
      const ids = read("data/og-ids.json"), k = [b.id, b.set].find(x => x && ids.includes(x));
      if (k) r.image = base + "assets/og/" + k + ".jpg?v=2";
      else r.image = base + "assets/og/s-kind-" + (art ? (b.fa ? "fatwa" : "article") : "book") + ".jpg?v=1";
    } catch (e) { }
    r.ld = art ? { "@context": "https://schema.org", "@type": "Article", headline: b.title, author: { "@type": "Person", name: a.name }, datePublished: b.date || undefined, inLanguage: "ar", isPartOf: { "@type": "WebSite", name: SITE } }
      : { "@context": "https://schema.org", "@type": "Book", name: b.setTitle || b.title, author: { "@type": "Person", name: a.name }, inLanguage: "ar", genre: topic(b.topicId).name, publisher: b.source || undefined };
    const nav = `<p>${pg > 1 ? `<a rel="nofollow" href="/book/${b.id}/${pg - 1}">الصفحة السابقة</a> ` : ""}${pg < n ? `<a rel="nofollow" href="/book/${b.id}/${pg + 1}">الصفحة التالية</a>` : ""}</p>`;
    // كتاب له صفحات فصول ثابتة (tools/kitab.py ← data/kitab.json): فهرسه يشير إليها لأن الصفحات الداخلية محجوبة عن محركات البحث
    let KB = null; if (!art && pg === 1 && !tg) { try { KB = read("data/kitab.json")[b.id] || null; } catch (e) { } }
    const kn = p => KB.reduce((k, a, i) => a <= p ? i + 1 : k, 1);
    const toc = (it.toc || []).slice(0, KB ? 400 : 80).map(t => `<li><a href="${KB ? `/kitab/${b.id}/${kn(t.p)}` : `/book/${b.id}/${t.p}`}">${esc(t.t)}</a></li>`).join("");
    r.body = `<article><h1>${esc(b.setTitle ? b.title : b.title)}</h1><p><a href="/author/${esc(b.authorId)}">${esc(a.name || "")}</a>${topic(b.topicId).name ? " • " + esc(topic(b.topicId).name) : ""}${lbl ? " • " + esc(lbl) : ""}</p>
${b.source ? `<p>${esc(b.source)}</p>` : ""}${tg ? "<p>نص هذا الكتاب قيد التدقيق على صوره، ويُعرض الآن بنسخته المصورة لأعضاء المكتبة.</p>" : ""}${String(txt).split("\n").map(l => l.trim()).filter(Boolean).map(l => { const h3 = l.startsWith("## "), h2 = !h3 && l.startsWith("# "), p = esc(plain(l).replace(/^#+\s*/, "")); return h3 ? `<h3>${p}</h3>` : h2 ? `<h2>${p}</h2>` : `<p>${p}</p>`; }).join("\n")}${nav}${toc && pg === 1 ? `<h2>الفهرس</h2>${KB ? `<p><a href="/kitab/${b.id}/">نص الكتاب مقسمًا على فصوله</a></p>` : ""}<ul>${toc}</ul>` : ""}${art ? "" : relHtml(b)}</article>`;
    r.ld = [r.ld, { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: SITE, item: base }, ...(a.name ? [{ "@type": "ListItem", position: 2, name: a.name, item: base + "author/" + b.authorId }] : []), { "@type": "ListItem", position: a.name ? 3 : 2, name: b.setTitle || b.title, item: base + "book/" + b.id + "/1" }] }];
    if (art && b.fa && txt) r.ld.push({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: { "@type": "Question", name: b.title, acceptedAnswer: { "@type": "Answer", text: cut(txt, 2000), inLanguage: "ar" }, inLanguage: "ar" } });
    if (!art && b.set && (b.tags || []).includes("tafrigh")) r.ld.push({ "@context": "https://schema.org", "@type": "Course", name: b.setTitle || b.title, description: r.desc, inLanguage: "ar", isAccessibleForFree: true, provider: { "@type": "Organization", name: SITE, url: base }, hasCourseInstance: { "@type": "CourseInstance", courseMode: "online" } });
    return r;
  }
  // المصحف: صفحة لكل سورة بنصها وبياناتها المنظمة (Chapter من كتاب «القرآن الكريم»)
  if (v === "mushaf" && /^\d+$/.test(seg[1] || "")) {
    let Q = null; try { Q = read("data/quran/quran.json"); } catch (e) { }
    const sn = +seg[1], su = Q && Q.suras[sn - 1]; if (!su) { r.noindex = true; return r; }
    const nm = String(su.name).replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, "");
    r.title = nm + " — المصحف | " + SITE; r.ogt = nm; r.image = base + "assets/og/s-kind-quran.jpg?v=1"; r.desc = cut(nm + ": " + su.ayat.slice(0, 3).join(" "), 180); r.type = "article";
    r.ld = { "@context": "https://schema.org", "@type": "Chapter", name: nm, position: sn, inLanguage: "ar", isPartOf: { "@type": "Book", name: "القرآن الكريم", inLanguage: "ar" }, url: base + "mushaf/" + sn };
    r.body = `<article><h1>${esc(nm)}</h1><p>${su.ayat.map((a, i) => esc(a) + " ﴿" + (i + 1) + "﴾").join(" ")}</p><p>${sn > 1 ? `<a href="/mushaf/${sn - 1}">السورة السابقة</a> ` : ""}${sn < 114 ? `<a href="/mushaf/${sn + 1}">السورة التالية</a>` : ""}</p></article>`;
    return r;
  }
  // الحديث: الأربعون ورياض الصالحين وبلوغ المرام (في النشر)، وكتب السنة (من المستودع)، بيانات Quotation
  if (v === "hadith" && (seg[1] === "x" || seg[1] === "k") && seg[2]) {
    const hq = (m, src, who, extra) => { r.ogt = cut(m, 70); r.image = base + "assets/og/s-kind-hadith.jpg?v=1"; r.title = cut(m, 70) + " — " + src + " | " + SITE; r.desc = cut((who ? "عن " + who + ": " : "") + m, 180); r.type = "article";
      r.ld = { "@context": "https://schema.org", "@type": "Quotation", text: cut(m, 1000), inLanguage: "ar", spokenByCharacter: { "@type": "Person", name: "محمد رسول الله ﷺ" }, isPartOf: { "@type": "Book", name: src, inLanguage: "ar" } };
      r.body = `<article><h1>${esc(cut(m, 90))}</h1>${who ? `<p>عن ${esc(who)}</p>` : ""}<blockquote>«${esc(m)}»</blockquote><p>${esc(src)}${extra ? " — " + esc(extra) : ""}</p></article>`; return r; };
    if (seg[1] === "x") { const bk = seg[2].split("-")[0]; if (!/^(arbain|riyad|bulugh)$/.test(bk)) { r.noindex = true; return r; }
      let D = null, I = null; try { D = read("data/hadith/" + bk + ".json"); I = read("data/hadith/index.json"); } catch (e) { }
      const h = D && D[seg[2]], row = I && (I.items || []).find(y => y[0] === seg[2]); if (!h) { r.noindex = true; return r; }
      return hq(h.m || h.full, (I.books || {})[bk] || bk, row && row[5], row && [row[4], row[7] && cut(row[7], 120)].filter(Boolean).join(" — ")); }
    try { const b = seg[2], n = seg[3], raw = f => "https://raw.githubusercontent.com/" + (process.env.GITHUB_REPO || "dawah-library/sdsl-library") + "/main/data/hadith/k/" + f;
      const get = async f => { const ac = new AbortController(), t = setTimeout(() => ac.abort(), 4000); try { const x = await fetch(raw(f), { signal: ac.signal }); return x.ok ? await x.json() : null; } finally { clearTimeout(t); } };
      if (!/^[a-z]+$/.test(b) || !n) { r.noindex = true; return r; }
      const K = await get(b + ".json"), k = K ? (K.items || []).findIndex(y => String(y[0]) === String(n)) : -1; if (k < 0) { r.noindex = true; return r; }
      const M = await get(b + "/m" + Math.floor(k / 500) + ".json") || {}, x = K.items[k];
      return hq(M[String(x[0])] || x[6], K.t, x[5], [x[3], x[4], "رقم " + x[0]].filter(Boolean).join(" — ")); } catch (e) { r.noindex = true; return r; }
  }
  if (v === "author" && seg[1]) {
    let a = author(seg[1]); if (a.mergedInto) { a = author(a.mergedInto); r.canon = "author/" + a.id; } if (!a.name) { r.noindex = true; r.title = "غير موجود — " + SITE; return r; } // المدموج يعرض المؤلف الموحَّد برابطه المعتمد
    const books = cat().books.filter(b => b.authorId === a.id && !(b.set && b.vol > Math.min(...cat().books.filter(y => y.set === b.set).map(y => y.vol)))), arts = aidx().filter(x => x.a === a.id || (x.co || []).includes(a.id));
    r.title = a.name + " — " + SITE; r.ogt = a.name; r.image = base + "assets/og/s-kind-author.jpg?v=1"; r.desc = cut(a.bio || `كتب ${a.name} ومقالاته في ${SITE}: ${books.length} كتابًا و${arts.length} مقالًا وفتوى.`, 180); r.type = "profile";
    const ph = a.photo ? base + String(a.photo).replace(/^\//, "") : undefined; if (ph) r.image = ph; try { if (ph && read("data/og-ids.json").includes("a-" + a.id)) r.image = base + "assets/og/a-" + a.id + ".jpg?v=2"; } catch (e) { }
    r.ld = { "@context": "https://schema.org", "@type": "Person", name: a.name, description: a.bio || undefined, image: ph };
    r.body = `<h1>${esc(a.name)}</h1>${a.bio ? `<p>${esc(a.bio)}</p>` : ""}<h2>الكتب</h2><ul>${books.map(b => `<li><a href="/book/${b.id}/1">${esc(b.setTitle || b.title)}</a></li>`).join("")}</ul><h2>المقالات والفتاوى</h2><ul>${arts.slice(0, 200).map(x => `<li><a href="/book/${x.id}/1">${esc(x.t)}</a></li>`).join("")}</ul>`;
    return r;
  }
  if (v === "post" && seg[1]) {
    let posts = []; try { posts = read("data/posts.json").items || []; } catch (e) { }
    const x = posts.find(y => y.id === seg[1] && !y.hide);
    if (x) { const a = author(x.authorId); r.title = (a.name || SITE) + ": " + cut(x.text, 60); r.image = base + "assets/og/s-kind-post.jpg?v=1"; r.desc = cut(x.text, 180); r.type = "article"; r.ld = { "@context": "https://schema.org", "@type": "SocialMediaPosting", headline: cut(x.text, 100), articleBody: cut(x.text, 1500), author: { "@type": "Person", name: a.name || SITE }, datePublished: x.date || undefined, inLanguage: "ar", url: base + "post/" + x.id, isPartOf: { "@type": "WebSite", name: SITE, url: base } }; if (x.image) r.image = /^https?:/.test(x.image) ? x.image : base + x.image.replace(/^\//, ""); r.body = `<article><h1>${esc(a.name || SITE)}</h1>${plain(x.text).split("\n").map(l => `<p>${esc(l)}</p>`).join("")}</article>`; }
    return r;
  }
  if (v === "shubuhat" && seg[1]) { // بطاقات شبهات بمسار نظيف — بموافقة القسم 94439071/1: المحجوبة بلا صفحة إطلاقًا، وقيد المراجعة تُعرض بلا فهرسة، والمصدر data/shubuhat.json المنشور
    let cards = []; try { cards = read("data/shubuhat.json").items || []; } catch (e) { }
    const x = cards.find(y => y.id === seg[1]);
    if (!x || x.hidden) { r.noindex = true; r.title = "شبهات وردود — " + SITE; return r; }
    if (x.st === "review") r.noindex = true;
    r.title = x.q + " — شبهات وردود | " + SITE; r.ogt = x.q; r.type = "article";
    r.desc = cut(plain(x.brief || "") || x.q, 180);
    try { if (OGS().shubuhat) r.image = base + "assets/og/s-shubuhat.jpg?v=2"; } catch (e) { }
    r.ld = [{ "@context": "https://schema.org", "@type": "Article", headline: x.q, about: x.axis || undefined, inLanguage: "ar", isPartOf: { "@type": "WebSite", name: SITE, url: base } },
      { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: SITE, item: base }, { "@type": "ListItem", position: 2, name: "شبهات وردود", item: base + "shubuhat" }, { "@type": "ListItem", position: 3, name: x.q, item: base + "shubuhat/" + x.id }] }];
    const fl = (x.flaws || []).map(f => `<li>${esc(f.t || f)}</li>`).join("");
    const fo = (x.folds || []).map(f => `<h2>${esc(f.t)}</h2>${(f.p || []).map(pp => `<p>${esc(typeof pp === "string" ? pp : (pp.t || ""))}</p>`).join("\n")}`).join("\n");
    const cl = (x.closing || []).map(c => `<li>${esc(c)}</li>`).join("");
    r.body = `<article><p><a href="/shubuhat">شبهات وردود</a>${x.axis ? " ‹ " + esc(x.axis) : ""}</p><h1>«${esc(x.q)}»</h1>
${x.brief ? `<p>${esc(x.brief)}</p>` : ""}${fl ? `<h2>نقاط تكشف خطأ الشبهة ومغالطاتها</h2><ol>${fl}</ol>` : ""}${fo}${cl ? `<h2>نقاط ختامية</h2><ul>${cl}</ul>` : ""}${x.detail ? `<p><a href="/book/${esc(x.detail)}/1">الرد التفصيلي: المادة كاملة في الموقع</a></p>` : ""}</article>`;
    return r;
  }
  if (v === "ask" && seg[1] === "s" && seg[2]) { // إجابة شاركها عضو (ق-٩١): معاينتها في فيسبوك وواتساب سؤالها وأول جوابها؛ ولا تُفهرس لأنها جواب آلي لم يُراجع
    const SH = require("../lib/ask-share.js"), x = await SH.get(seg[2]); r.noindex = true; r.cc = "public, max-age=0, s-maxage=120";
    if (!x) { r.title = "غير موجود — " + SITE; return r; }
    const nm = id => (cat().books.find(b => b.id === id) || {}).title || (aidx().find(a => a.id === id) || {}).t || "", bare = s => s.replace(/\[\[[^\]]+\]\]/g, "").replace(/\*\*/g, "").replace(/^\s*(#+|>|[-*•])\s*/, "").replace(/\s+([.،؛:])/g, "$1").trim();
    const main = x.a.split(/\n#{1,4}\s*للمتابعة\s*\n/)[0], L = main.split("\n").filter(l => l.trim()), P = L.filter(l => !/^#/.test(l)).map(bare).join(" ");
    r.title = cut(x.q, 90) + " — المساعد العلمي | " + SITE; r.ogt = cut(x.q, 110); r.desc = cut(P, 200); r.type = "article"; r.image = base + "assets/og/s-ask.jpg?v=2";
    const refs = [...new Set([...main.matchAll(/\[\[([\w.-]+):(\d+)\]\]/g)].map(m => m[1] + "/" + m[2]))].map(k => [k, nm(k.split("/")[0])]).filter(k => k[1]);
    r.body = `<article><h1>${esc(x.q)}</h1>${x.nosrc ? "<p>تنبيه: لم يجد المساعد في مصادر المكتبة ما يوثّق هذا الجواب.</p>" : ""}${L.map(l => /^#/.test(l) ? `<h2>${esc(bare(l))}</h2>` : `<p>${esc(bare(l))}</p>`).join("\n")}${refs.length ? `<h2>المصادر</h2><ul>${refs.map(k => `<li><a href="/book/${esc(k[0])}">${esc(k[1])}</a></li>`).join("")}</ul>` : ""}<p>إجابة آلية من المساعد العلمي، وليست فتوى. <a href="/ask">اسأل المساعد</a></p></article>`;
    return r;
  }
  if (v === "library" && q.c) { const c = COL()[q.c] || "المكتبة"; r.title = c + " — " + SITE; r.ogt = c; const list = cat().books.filter(b => (b.col || "dawah") === q.c && !(b.set && b.vol > Math.min(...cat().books.filter(y => y.set === b.set).map(y => y.vol)))); r.desc = q.c === "turath" ? "المكتبة العامة: كتب التراث الإسلامي في الحديث والتفسير والعقيدة والفقه بترقيم الطبعات المطبوعة، وكتب العلماء والباحثين من خارج الدعوة السلفية." : "كتب مشايخ الدعوة السلفية بمصر."; r.body = `<h1>${esc(c)}</h1><ul>${list.map(b => `<li><a href="/book/${b.id}/1">${esc(b.setTitle || b.title)}</a> — ${esc(author(b.authorId).name || "")}</li>`).join("")}</ul>`; return r; }
  if (!SECTIONS[v] && OGS()[v]) { const o = OGS()[v]; r.title = o.t + " — " + SITE; r.ogt = o.t; r.desc = o.d || r.desc; r.image = base + "assets/og/s-" + v + ".jpg?v=2"; r.body = `<h1>${esc(o.t)}</h1><p>${esc(o.d || "")}</p>`; return r; }
  if (SECTIONS[v]) { try { if (OGS()[v]) r.image = base + "assets/og/s-" + v + ".jpg?v=2"; } catch (e) { } r.title = SECTIONS[v][0] + " — " + SITE; r.ogt = SECTIONS[v][0]; r.desc = SECTIONS[v][1]; r.body = `<h1>${esc(SECTIONS[v][0])}</h1><p>${esc(SECTIONS[v][1])}</p>`; if (["account", "admin", "favs"].includes(v)) r.noindex = true; else r.ld = { "@context": "https://schema.org", "@type": "CollectionPage", name: SECTIONS[v][0], description: SECTIONS[v][1], inLanguage: "ar", url: base + v, isPartOf: { "@type": "WebSite", name: SITE, url: base } }; return r; }
  if (["account", "admin", "favs"].includes(v)) { r.noindex = true; r.title = SITE; return r; }
  if (!ROUTES.has(v.replace(/\.html$/, "")) && v !== "index.html") { r.noindex = true; r.title = "غير موجود — " + SITE; }
  return r;
}
// أقسام الواجهة كما في routeNow (app.js): ما ليس منها رابط لا وجود له فيُجاب بـ٤٠٤، لا بالرئيسية بحالة نجاح. المطابقة يفحصها tools/test-routes.js
const ROUTES = new Set("about account admin ai alam arabic article articles ask athar audio author authors awael barnamaj bayanat bidaya book book-reviews books brain card certs challenge challenges community compare contact dawah dev dirasa dm draft editions experts fatawa fatwa favs fbin fihris furqan group groups hadith hifz history hub ithra khutab kurrasat lexicon library madarasa majalla masala mawsim mawsua member messages mine misbar murihat mushaf myteams naql newsletter offline ops paths perms post posters posts praise praise-admin print proof qa qabasat quizzes radio releases reviews saff search sharh shubuhat sitemap sitestudy standards start stats story studygroup summary support tafrighat tahrir takhrij talaea tamarin tarajim tarjama tashjir team terms tfbook timeline topic topics track translate uploads verify video videos weekly write".split(" "));
module.exports = async (req, res) => {
  try {
    const host = req.headers["x-forwarded-host"] || req.headers.host, origin = "https://" + host, base = (process.env.SITE_URL || "https://dawahlibrary.org").replace(/\/$/, "") + "/";
    const u = new URL(req.url, origin), p = u.searchParams.get("__p") || "/"; ["__p", "first", "rest"].forEach(k => u.searchParams.delete(k));
    const q = Object.fromEntries(u.searchParams), qs = u.searchParams.toString();
    const r = await build(p, q, base), canon = base + (r.canon || p.replace(/^\//, "")) + (qs && !/^\/book\//.test(p) ? "?" + qs : "");
    r.desc = r.desc || "المكتبة الرقمية للدعوة السلفية بمصر: كتب المشايخ ومقالاتهم وفتاواهم، والمكتبة العامة لكتب التراث، والمصادر الإثرائية، مع البحث والقراءة والتشجير والأعلام والمساعد العلمي وقسم الطلائع.";
    const img = r.image || base + "assets/og.jpg?v=3";
    const ogT = r.ogt || r.title; // عنوان المعاينة: عنوان العنصر نفسه (قسم/كتاب/مقال/فتوى/مؤلف/سورة)، واسم الموقع في og:site_name
    const head = `<link rel="canonical" href="${esc(canon)}">
<meta property="og:site_name" content="${esc(SITE)}"><meta property="og:locale" content="ar_AR"><meta property="og:type" content="${r.type}">
<meta property="og:title" content="${esc(ogT)}"><meta property="og:description" content="${esc(r.desc)}"><meta property="og:url" content="${esc(canon)}">
<meta property="og:image" content="${esc(img)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(ogT)}"><meta name="twitter:description" content="${esc(r.desc)}"><meta name="twitter:image" content="${esc(img)}">
${r.noindex ? '<meta name="robots" content="noindex">' : ""}${r.ld ? `<script type="application/ld+json">${JSON.stringify(r.ld).replace(/</g, "\\u003c")}</script>` : ""}`;
    let html = await template(origin);
    html = html.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${esc(r.title)}</title>`)
      .replace(/<meta name="description"[^>]*>/, () => `<meta name="description" content="${esc(r.desc)}">`)
      .replace(/<!--og-->[\s\S]*?<!--\/og-->/, "")
      .replace(/<!--home-->[\s\S]*?<!--\/home-->/, "")
      .replace("</head>", () => head + "\n</head>");
    if (r.body) html = html.replace(/(<main id="app"[^>]*>)[\s\S]*?(<\/main>)/, (m, a, b) => a + '<div class="ssr">' + r.body + "</div>" + b);
    res.setHeader("content-type", "text/html; charset=utf-8");
    res.setHeader("cache-control", r.cc || "public, max-age=0, s-maxage=3600, stale-while-revalidate=300");
    res.status(r.noindex && r.title.startsWith("غير موجود") ? 404 : 200).end(html);
  } catch (e) {
    console.error(e);
    res.setHeader("content-type", "text/html; charset=utf-8");
    res.setHeader("cache-control", "no-store"); // صفحة العطل لا تُخزَّن على حافة الشبكة
    res.status(200).end(TPL || '<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=/">');
  }
};
