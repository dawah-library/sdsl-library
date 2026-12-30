/* «ابدأ من هنا» (#/start) ومجموعات المواسم (#/mawsim/ramadan)، من أفكار دراسة الموقع (ق-٦٨، ٣٠ ديسمبر ٢٠٢٦).
   لا محتوى جديدًا هنا ولا نموذج: الأولى تدل كل زائر على ثلاث خطوات من الأقسام القائمة، والثانية تجمع مواد الموسم
   من فهرس المكتبة نفسه (الكتب والفتاوى والمقالات والخطب) بقواعد على العناوين، فتتجدد مع كل مادة تُضاف. */
const START = (() => {
  const W = [
    { t: "أطلب العلم", ic: "graduation-cap", d: "تريد أن تتعلم بترتيب، من أول الطريق.", s: [["#/paths", "اختر مسارًا", "علم ومستوى، وكتبه مرتبة"], ["#/book/usulthalatha/1", "ابدأ بأول كتاب", "«الأصول الثلاثة»، أول مسار العقيدة"], ["#/hifz", "ثبّت ما قرأت", "حفظ المتون بورد يومي ومراجعة"]] },
    { t: "أعدّ خطبة أو درسًا", ic: "megaphone", d: "تحتاج مادة موثقة وقتها قصير.", s: [["#/khutab", "خذ خطبة جاهزة", "بثلاثة نماذج، ووضع للإلقاء"], ["#/naql", "زدها نصوصًا", "أجوبة بنص الكتب وصفحاتها"], ["#/hadith", "تحقق من الحديث", "المتن والتخريج والحكم"]] },
    { t: "أبحث في مسألة", ic: "search", d: "تريد موضع الكلام ومصدره.", s: [["#/search", "ابحث في النصوص", "بالكلمة أو العبارة أو الجذر"], ["#/fihris", "افتح الفهرس العام", "الآيات والأحاديث والأعلام في كتب الدعوة"], ["#/mawsua", "راجع الموسوعات", "المسألة بأقوالها وأدلتها"]] },
    { t: "أربّي أبنائي", ic: "baby", d: "تريد ما يناسب أعمارهم.", s: [["#/talaea", "ادخل الطلائع", "قرآن وآداب وقصص بحسب العمر"], ["#/talaea/khitta", "اتبع خطة الأسبوع", "درس ونشاط لكل يوم"], ["#/talaea/halaqa", "افتح جلسة اليوم", "لمن لا يجد حلقة قريبة"]] },
  ];
  const card = w => `<section class="stw"><h2>${ic(w.ic, 26)} ${esc(w.t)}</h2><p class="mut">${esc(w.d)}</p><ol>${w.s.map(([h, t, d]) => `<li><a href="${h}"><b>${esc(t)}</b><span>${esc(d)}</span></a></li>`).join("")}</ol></section>`;
  function view_() { document.title = "ابدأ من هنا — " + SITENAME;
    view(`<div class="stp0"><h1>ابدأ من هنا</h1><p>اختر ما جئت له، ولكل غرض ثلاث خطوات.</p><div class="stg">${W.map(card).join("")}</div>
      <p class="stq">عندك سؤال محدد؟ <a href="#/fatawa">الفتاوى</a> • <a href="#/ask">اسأل المكتبة</a> • <a href="#/contact">تواصل معنا</a></p>${near() ? `<p class="stq"><a class="btn" href="#/mawsim/ramadan">مجموعة رمضان: الأحكام والاستعداد</a></p>` : ""}</div>`); }

  // الشهر الهجري (تقويم أم القرى)، لإظهار رابط الموسم في وقته وحده: من رجب إلى نصف شوال
  const hm = () => { try { const p = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", { month: "numeric", day: "numeric" }).formatToParts(new Date()), g = k => +p.find(x => x.type === k).value; return [g("month"), g("day")]; } catch (e) { return [0, 0]; } };
  const near = () => { const [m, d] = hm(); return m >= 7 && m <= 9 || (m === 10 && d <= 15); };

  const SEAS = { ramadan: { t: "مجموعة رمضان", d: "أحكام الصيام والقيام وزكاة الفطر والعيد، والاستعداد للشهر، من كتب مشايخ الدعوة وفتاواهم ومقالاتهم.",
    books: [["pc64ccc07", "أوسعها: الأحكام بأدلتها"], ["p55661c88", "مختصر في خمسين صفحة"], ["p5d530ade", "للورد والذكر في الشهر"]], kh: ["ramadan", "qramadan", "fitr"],
    any: /صيام|صائم|رمضان|الصوم|صوم|تصوم|اعتكاف|زكاة الفطر|ليلة القدر|التراويح|قيام الليل|صلاة القيام|السحور|عيد الفطر|صلاة العيد|ست من شوال/,
    // أخبار وسياسة وتاريخ حروب ونشرات بعينها، وما لا يناسب صفحة عامة من الأسئلة الخاصة (وكلها في البحث كما هي)
    no: /حرب|العاشر م|الزنا|قبَّل|قَبَّل|حول إخراج الزكاة|معارك|أحداث|بيان|مظاهر|المظاهر|حزب|الصومال|أكتوبر|سياس|نشرة تصدرها|هوية|الأزهر|الحركة|الإسرائيلي|القيامة|ذي الحجة|الأضحى|عرفة|استمن|المني\b|جماع|السرية|الفرج|العجائز|معاشرة|انتخاب|الدستور|قناة/,
    g: [["زكاة الفطر والعيد", /زكاة الفطر|صدقة الفطر|عيد|العيد/], ["القيام والتراويح والاعتكاف وليلة القدر", /التراويح|القيام|قيام|اعتكاف|الاعتكاف|ليلة القدر|الوتر|القنوت/], ["القضاء والفدية والكفارة", /قضاء|يقضي|تقضي|القضاء|فدية|الفدية|كفارة|أفطر|إطعام/],
      ["صيام التطوع", /تطوع|التطوع|شوال|عاشوراء|شعبان|الاثنين|البيض|يوم وإفطار/], ["أحكام الصيام والمفطرات", /حكم|هل |ما |كيف|صائم|الصائم|صيام|صوم/]] } };
  const li = b => `<li><a href="#/book/${encodeURIComponent(b.id)}/1">${esc(b.title)} <small>${esc(A(b.authorId).name)}</small></a></li>`;
  const block = (t, L, n) => !L.length ? "" : `<section class="msb"><h2>${esc(t)} <small>${toAr(L.length)}</small></h2><ul>${L.slice(0, n).map(li).join("")}</ul>${L.length > n ? `<details><summary>بقيتها (${toAr(L.length - n)})</summary><ul>${L.slice(n).map(li).join("")}</ul></details>` : ""}</section>`;
  async function mawsim(k) { const s = SEAS[k] || SEAS.ramadan; document.title = s.t + " — " + SITENAME; view(`<div class="stp0"><h1>${esc(s.t)}</h1><p class="mut">جارٍ جمع مواد المجموعة…</p></div>`);
    for (let i = 0; i < 40 && lib.books.length < 8000; i++) await new Promise(r => setTimeout(r, 150)); // فهرس المقالات يُدمج متأخرًا
    const K = await fetch("data/khutab/index.json").then(r => r.json()).then(o => (o.items || []).filter(x => x.st === "ok" && (x.seas || []).some(y => s.kh.includes(y)))).catch(() => []);
    if (parse().p[0] !== "mawsim") return;
    const L = lib.books.filter(b => isArt(b) && !b.hidden && !b.demo && bc(b) === "dawah" && s.any.test(b.title) && !s.no.test(b.title)), F = L.filter(b => kindOf(b) === "fatwa"), M = L.filter(b => kindOf(b) !== "fatwa").sort((a, b) => (b.date || "").localeCompare(a.date || "")), seen = new Set();
    const G = s.g.map(([t, rx]) => [t, F.filter(b => !seen.has(b.id) && rx.test(b.title) && seen.add(b.id))]).reverse(), bk = s.books.map(([id, d]) => [B(id), d]).filter(x => x[0] && !x[0].hidden);
    view(`<div class="stp0"><h1>${esc(s.t)}</h1><p>${esc(s.d)}</p>
      <section class="msb"><h2>الكتب</h2><ul>${bk.map(([b, d]) => `<li><a href="#/book/${b.id}/1"><b>${esc(b.title)}</b> <small>${esc(A(b.authorId).name)} — ${esc(d)}</small></a></li>`).join("")}</ul></section>
      ${block(G[0][0], G[0][1], 8)}${G.slice(1).map(([t, X]) => block(t, X, 6)).join("")}
      ${block("مقالات ومواعظ", M, 8)}
      ${K.length ? `<section class="msb"><h2>خطب <small>${toAr(K.length)}</small></h2><ul>${K.map(x => `<li><a href="#/khutab/${encodeURIComponent(x.s)}">${esc(x.t)} <small>${esc(x.sub || "")}</small></a></li>`).join("")}</ul></section>` : ""}
      <p class="stq">لم تجد مسألتك؟ <a href="#/search?q=${encodeURIComponent("الصيام")}&c=dawah">ابحث في كتب الدعوة</a> • <a href="#/ask">اسأل المكتبة</a></p></div>`, true); }
  return { view: view_, mawsim, near };
})();
