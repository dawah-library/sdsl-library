// تاريخ صدور المادة من صفحتها الأصلية (طلب المدير ٢٩ نوفمبر: لا يُظن البيان القديم حديثًا).
// الترتيب: بيانات الصفحة المنظَّمة (article:published_time، datePublished، <time datetime>) ثم التاريخ الميلادي المكتوب
// في متن الصفحة بعد العنوان (٢١-٥-٢٠١٥م، ٢٠١٥/٥/٢١، ٢١ مايو ٢٠١٥). يُعاد YYYY-MM-DD أو "" إن لم يثبت.
const AR_DIG = s => String(s).replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d));
const MONTHS = { "يناير": 1, "كانون الثاني": 1, "فبراير": 2, "شباط": 2, "مارس": 3, "آذار": 3, "أبريل": 4, "ابريل": 4, "إبريل": 4, "نيسان": 4, "مايو": 5, "أيار": 5, "يونيو": 6, "يونية": 6, "حزيران": 6, "يوليو": 7, "يولية": 7, "تموز": 7, "أغسطس": 8, "اغسطس": 8, "آب": 8, "سبتمبر": 9, "أيلول": 9, "أكتوبر": 10, "اكتوبر": 10, "تشرين الأول": 10, "نوفمبر": 11, "تشرين الثاني": 11, "ديسمبر": 12, "كانون الأول": 12 };
const pad = n => String(n).padStart(2, "0");
function ok(y, m, d, maxDate) {
  y = +y; m = +m; d = +d;
  if (!(y >= 1990 && m >= 1 && m <= 12 && d >= 1 && d <= 31)) return "";
  const s = `${y}-${pad(m)}-${pad(d)}`;
  return s <= (maxDate || new Date().toISOString().slice(0, 10)) ? s : "";
}
function pageDate(html, title, maxDate) {
  const h = AR_DIG(String(html || ""));
  // ١) البيانات المنظَّمة
  const meta = [/<meta[^>]+(?:property|name|itemprop)=["'](?:article:published_time|datePublished|pubdate|publish[_-]?date|date|DC\.date(?:\.issued)?)["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name|itemprop)=["'](?:article:published_time|datePublished|pubdate|publish[_-]?date|DC\.date(?:\.issued)?)["']/i,
    /"datePublished"\s*:\s*"([^"]+)"/i, /<time[^>]+datetime=["']([^"']+)["']/i];
  for (const rx of meta) { const m = h.match(rx); if (m) { const x = m[1].match(/(\d{4})-(\d{1,2})-(\d{1,2})/); if (x) { const r = ok(x[1], x[2], x[3], maxDate); if (r) return r; } } }
  // ٢) المتن: بعد العنوان إن وُجد (لا تواريخ القوائم الجانبية قبله)، بلا وسوم
  let body = h.replace(/<(script|style|nav|footer|aside|noscript)[\s\S]*?<\/\1>/gi, " ");
  const t = String(title || "").replace(/\s+/g, " ").trim().slice(0, 30);
  if (t) { const i = body.indexOf(AR_DIG(t)); if (i > 0) body = body.slice(i); }
  body = body.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").slice(0, 20000);
  const cands = [];
  // ٢١-٥-٢٠١٥م أو ٢١/٥/٢٠١٥ م (الميلادي المقرون بالهجري في المواقع العربية)
  for (const m of body.matchAll(/(\d{1,2})\s*[-/.]\s*(\d{1,2})\s*[-/.]\s*((?:19|20)\d\d)\s*م?/g)) cands.push([m.index, ok(m[3], m[2], m[1], maxDate)]);
  for (const m of body.matchAll(/((?:19|20)\d\d)\s*[-/.]\s*(\d{1,2})\s*[-/.]\s*(\d{1,2})/g)) cands.push([m.index, ok(m[1], m[2], m[3], maxDate)]);
  const mn = Object.keys(MONTHS).sort((a, b) => b.length - a.length).join("|");
  for (const m of body.matchAll(new RegExp(`(\\d{1,2})\\s+(${mn})\\s*،?\\s*((?:19|20)\\d\\d)`, "g"))) cands.push([m.index, ok(m[3], MONTHS[m[2]], m[1], maxDate)]);
  const c = cands.filter(x => x[1]).sort((a, b) => a[0] - b[0]);
  return c.length ? c[0][1] : "";
}
module.exports = { pageDate };
if (require.main === module) { // فحص سريع: node tools/page-date.js
  const t = (h, ti, e) => { const r = pageDate(h, ti, "2026-11-29"); console.log(r === e ? "✓" : "✗", r, "←", e); };
  t('<meta property="article:published_time" content="2025-09-10T12:00:00+03:00">', "", "2025-09-10");
  t('<script type="application/ld+json">{"datePublished":"2019-03-04"}</script>', "", "2019-03-04");
  t('<aside>12-1-2026م</aside><h1>بيان من حزب النور بشأن الهجوم</h1><p>الأربعاء ١٧ ربيع الأول ١٤٤٧هـ - ١٠-٩-٢٠٢٥م</p>', "بيان من حزب النور بشأن الهجوم", "2025-09-10");
  t('<h1>صفة صلاة الوتر</h1><span>الخميس 3 شعبان 1436هـ 21 مايو 2015</span>', "صفة صلاة الوتر", "2015-05-21");
  t('<h1>عنوان</h1><p>لا تاريخ هنا</p>', "عنوان", "");
  t('<h1>عنوان</h1><p>2030/01/01</p>', "عنوان", "");
}
