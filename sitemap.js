/* «خريطة الموقع» — #/sitemap (طلب المالك 72977956، ٧ ديسمبر ٢٠٢٦): إنفوجرافيك يتجدد من بيانات الموقع نفسها.
   - الأعداد (كتب، مقالات، فتاوى، مؤلفون…) تُحسب حيًّا من lib (الكتب المخفية مستبعدة دائمًا ولو كان الزائر مديرًا).
   - الصفحات المصنَّفة في GROUPS؛ وكل خدمة جديدة تُدرج في ABOUT_SECS (تفرضه about-check) تظهر تلقائيًّا في «جديد وغير مصنَّف»
     ما لم تكن إدارية: ADMIN مسارات إدارية لا تظهر للزوار أبدًا، وأقسام «الإدارة والجودة» و«قريبًا» في ABOUT_SECS مستبعدة.
   - لإضافة صفحة عامة جديدة: عنصرٌ في GROUPS (المسار، الاسم، الوصف، وعدّاد اختياري من CNT). ولإخفاء مسار إداري: أضفه إلى ADMIN. */
const SMAP = (() => {
  const ADMIN = new Set("admin ops dev sitestudy story proof fbin perms myteams team support book-reviews praise-admin reviews track hub saff print home".split(" "));
  const SKIP_SECS = new Set(["الإدارة والجودة", "قريبًا"]);
  const vis = b => !b.hidden && !b.demo;
  const CNT = {
    dawah: () => BOOKS().filter(b => vis(b) && bc(b) === "dawah" && !isTranscript(b)).length,
    turath: () => BOOKS().filter(b => vis(b) && bc(b) === "turath" && !isTranscript(b)).length,
    arts: () => ARTS().filter(vis).length,
    fatwas: () => FATWAS().filter(vis).length,
    bayanat: () => BAYANAT().filter(vis).length,
    tafrigh: () => lib.books.filter(b => vis(b) && !VOL2(b) && isTranscript(b)).length,
    authors: () => { const h = new Set(); lib.books.forEach(b => { if (vis(b)) h.add(b.authorId) }); return lib.authors.filter(a => h.has(a.id)).length },
    topics: () => lib.topics.filter(t => t.for !== "articles" && BOOKS().some(b => vis(b) && inTopic(b, t.id))).length,
  };
  // [المسار (كما بعد #/)، الاسم، الوصف، عدّاد اختياري]
  const GROUPS = [
    { k: "read", t: "اقرأ", i: "📚", c: "#0f5c4d", d: "كتب ومقالات وفتاوى بنص قابل للبحث", p: [
      ["library?c=dawah", "مكتبة الدعوة السلفية", "كتب مشايخ الدعوة وحزب النور", "dawah"],
      ["library?c=turath", "التراث والمراجع", "كتب التراث الإسلامي المعتمدة", "turath"],
      ["articles", "المقالات", "مقالات صوت السلف بالموضوع والكاتب", "arts"],
      ["fatawa", "الفتاوى", "فتاوى المشايخ بتقسيم فني", "fatwas"],
      ["bayanat", "البيانات", "بيانات الدعوة وحزب النور", "bayanat"],
      ["tafrighat", "التفريغات", "الدروس مفرّغة نصيًا", "tafrigh"],
      ["releases", "جديد الإصدارات", "كتب ودور نشر"],
      ["majalla", "مجلة المكتبة", "أعداد دورية بموضوع واحد"],
      ["ithra", "المصادر الإثرائية", "بحوث ودراسات من خارج المصادر الأساسية"]] },
    { k: "find", s: "ابحث", t: "ابحث واسأل", i: "🔎", c: "#1d5f8a", d: "بحث في النصوص وإجابة بالإحالة", p: [
      ["search", "البحث المتقدم", "في العناوين والنصوص"],
      ["ask", "اسأل المكتبة", "مساعد بحثي يجيب من نصوص الكتب"],
      ["qa", "سؤال وجواب", "أسئلة وأجوبتها بنص الكتب"],
      ["hadith", "رحلة شرح السنة", "الحديث وشروح مشايخ الدعوة"],
      ["athar", "آثار السلف", "موسوعة الآثار"],
      ["mushaf", "المصحف", "نص المصحف والتفسير"],
      ["lexicon", "معجم المصطلحات", "التعريف من كتب المكتبة"],
      ["masala", "المسألة الواحدة", "مسألة في كتب متعددة"]] },
    { k: "learn", t: "تعلّم", i: "🎓", c: "#8a6410", d: "مسارات وأدوات دراسة", p: [
      ["paths", "المسارات العلمية", "برامج متدرجة بشهادة إتمام"],
      ["quizzes", "اختبارات الكتب", "ثلاثة مستويات"],
      ["summary", "اختصار الكتب", "مختصر بألفاظ المؤلف"],
      ["kurrasat", "كراسات المكتبة", "كراسة مذاكرة ومراجعة"],
      ["tashjir", "تشجير الكتب", "خرائط ذهنية للكتب"],
      ["hifz", "حفظ المتون", "مراجعة متباعدة"],
      ["misbar", "المِسبار", "مقياس مستواك الشرعي"],
      ["mawsua", "موسوعات الموقع", "موسوعات موضوعية"],
      ["sharh", "شرح الكتب والمتون", "شروح مرتبطة بمتونها"],
      ["arabic", "العربية لغير الناطقين بها", "دروس ومفردات"],
      ["compare", "قارن بين كتابين", "المسألة في كتابين"],
      ["timeline", "الخط الزمني", "القرون وأعلامها"]] },
    { k: "people", s: "الأعلام", t: "الأعلام والمؤلفون", i: "👤", c: "#7a3b6e", d: "من كتب ومن ترجم له", p: [
      ["authors", "المؤلفون", "مؤلفون ومصادر", "authors"],
      ["tarajim", "تراجم مشايخ الدعوة", "سير المشايخ"],
      ["alam", "الأعلام والرواة", "أعلام وتراجمهم"],
      ["dawah", "الدعوة السلفية", "التعريف بالدعوة"],
      ["history", "تاريخ الدعوة", "محطات وأحداث"]] },
    { k: "kids", t: "الطلائع", i: "🌱", c: "#c2571a", d: "عالم الأطفال والناشئة", p: [
      ["talaea", "الطلائع", "ألعاب وقرآن ومعرفة"]] },
    { k: "listen", s: "استمع", t: "استمع وشاهد", i: "🎧", c: "#2b6f5f", d: "صوتيات ومرئيات", p: [
      ["videos", "مكتبة المرئيات", "كل الفيديوهات مرتبة"],
      ["khutab", "خطب الجمعة", "نماذج للخطباء"],
      ["offline", "المكتبة دون إنترنت", "تثبيت وتنزيل"]] },
    { k: "me", s: "حسابي", t: "حسابي ومجتمعي", i: "🧭", c: "#4a4a8a", d: "ما يخصّك وما تشارك به", p: [
      ["account", "العضوية", "حساب مجاني"],
      ["mine", "دفتري وإنجازي", "ملاحظات وتقدّم"],
      ["favs", "المفضلة", "علامات وعناصر محفوظة"],
      ["groups", "القراءة الجماعية", "مجموعات وتحديات"],
      ["community", "مجتمع المكتبة", "مختارات الأعضاء"],
      ["posts", "منشورات المشايخ", "من صفحاتهم"],
      ["qabasat", "قبسات", "صمّم اقتباسًا وانشره"],
      ["certs", "الشهادات", "شهادات الإتمام"]] },
    { k: "about", t: "عن المكتبة", i: "ℹ️", c: "#5b6670", d: "التعريف والمعايير والتواصل", p: [
      ["about", "التعريف بالمكتبة", "الخدمات والمزايا"],
      ["standards", "معايير التحرير والتوثيق", "كيف نعتمد النصوص"],
      ["stats", "إحصاءات المكتبة", "الأكثر قراءة"],
      ["contact", "تواصل معنا", "اقتراحات وملاحظات"]] },
  ];
  const routeOf = p => p.split("?")[0];
  const known = () => new Set(GROUPS.flatMap(g => g.p.map(x => routeOf(x[0]))));
  // خدمات جديدة من ABOUT_SECS لم تُصنَّف بعد (بلا إدارية ولا «قريبًا»)
  function extra() {
    if (typeof ABOUT_SECS === "undefined") return [];
    const kn = known(), out = [], seen = new Set();
    ABOUT_SECS.forEach(([sec, items]) => {
      if (SKIP_SECS.has(sec)) return;
      items.forEach(([n, , r]) => (r || "").split(" ").filter(Boolean).forEach(rt => {
        if (kn.has(rt) || ADMIN.has(rt) || seen.has(rt) || !/^[a-z-]+$/.test(rt)) return;
        seen.add(rt); out.push([rt, n, ""]);
      }));
    });
    return out;
  }
  const num = n => typeof toAr === "function" ? toAr(n) : String(n);
  let css = 0;
  function style() {
    if (css) return; css = 1;
    const s = document.createElement("style");
    s.textContent = `
.smp{max-width:46rem;margin:0 auto;padding:0 2px 28px}
.smp-hero{position:relative;overflow:hidden;border-radius:22px;padding:26px 16px 18px;margin:14px 0;color:#fff;text-align:center;background:radial-gradient(120% 90% at 85% 0%,#2a8a74 0,#0f5c4d 45%,#0a3b31 100%)}
.smp-hero:before{content:"";position:absolute;inset:9px;border:1px solid rgba(255,255,255,.22);border-radius:15px;pointer-events:none}
.smp-hero small{display:block;opacity:.85;font-size:.82rem}
.smp-hero h2{margin:4px 0 6px;color:#fff;font-size:clamp(1.55rem,6vw,2.2rem)}
.smp-hero p{margin:0 auto;max-width:30rem;font-size:.92rem;line-height:1.9;opacity:.95}
.smp-nums{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:14px}
.smp-nums div{background:rgba(255,255,255,.12);border-radius:12px;padding:8px 4px}
.smp-nums b{display:block;font-size:1.25rem;color:#f3dc9b;line-height:1.3}
.smp-nums span{font-size:.74rem;opacity:.92}
.smp-hub{display:block;width:100%;max-width:380px;margin:6px auto 4px;height:auto}
.smp-hub a{cursor:pointer}
.smp-hub .nd{transition:transform .2s;transform-box:fill-box;transform-origin:center}
.smp-hub a:hover .nd,.smp-hub a:focus .nd{transform:scale(1.12)}
.smp-hub text{font-family:inherit}
.smp-g{position:relative;margin:14px 0;padding:0 0 4px;scroll-margin-top:70px}
.smp-gh{display:flex;align-items:center;gap:10px;background:var(--gc);color:#fff;border-radius:14px;padding:10px 12px;box-shadow:0 2px 8px rgba(0,0,0,.12)}
.smp-gh i{font-style:normal;font-size:1.5rem;line-height:1}
.smp-gh b{display:block;font-size:1.12rem}
.smp-gh span{font-size:.8rem;opacity:.92}
.smp-gh em{margin-inline-start:auto;font-style:normal;background:rgba(255,255,255,.2);border-radius:99px;padding:2px 10px;font-size:.8rem}
.smp-l{list-style:none;margin:0;padding:6px 0 0;position:relative}
.smp-l:before{content:"";position:absolute;inset-block:14px 14px;inset-inline-start:15px;width:3px;background:var(--gc);opacity:.35;border-radius:3px}
.smp-l li{position:relative;margin:0}
.smp-l a{display:flex;align-items:center;gap:10px;padding:10px 10px 10px 8px;margin:6px 0;border-radius:14px;background:var(--card,#fff);border-inline-end:4px solid var(--gc);box-shadow:0 1px 5px rgba(0,0,0,.07);text-decoration:none;color:inherit;min-height:44px}
.smp-l a:hover,.smp-l a:focus{box-shadow:0 2px 10px rgba(0,0,0,.14)}
.smp-l a:before{content:attr(data-n);flex:none;display:grid;place-items:center;width:30px;height:30px;border-radius:50%;background:var(--gc);color:#fff;font-weight:700;font-size:.85rem;margin-inline:0 2px;z-index:1}
.smp-l a div{flex:1;min-width:0}
.smp-l a b{display:block;font-size:.98rem}
.smp-l a span{display:block;font-size:.8rem;opacity:.72;line-height:1.6}
.smp-l a em{flex:none;font-style:normal;font-size:.8rem;font-weight:700;color:var(--gc);background:color-mix(in srgb,var(--gc) 12%,transparent);border-radius:99px;padding:2px 9px}
.smp-new .smp-gh{background:#5b6670}
.smp-foot{margin:18px 4px 0;font-size:.82rem;opacity:.75;line-height:1.9;text-align:center}
`;
    document.head.appendChild(s);
  }
  function hub(gs) {
    const n = gs.length, R = 118, cx = 190, cy = 160;
    const nodes = gs.map((g, i) => {
      const a = -Math.PI / 2 + i * 2 * Math.PI / n, x = cx + R * Math.cos(a) * 1.22, y = cy + R * Math.sin(a);
      const c = g.p.length;
      return `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${g.c}" stroke-width="2.5" opacity=".45" stroke-dasharray="2 5" stroke-linecap="round"/>
<a href="javascript:void 0" data-sm="${g.k}" aria-label="${esc(g.t)}"><g class="nd"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="31" fill="${g.c}"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="34" fill="none" stroke="${g.c}" opacity=".35"/>
<text x="${x.toFixed(1)}" y="${(y - 3).toFixed(1)}" text-anchor="middle" font-size="20">${g.i}</text><text x="${x.toFixed(1)}" y="${(y + 17).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#fff">${esc(g.s || g.t)}</text></g></a>`;
    }).join("");
    return `<svg class="smp-hub" viewBox="0 0 380 320" role="img" aria-label="خريطة أقسام الموقع">
<circle cx="${cx}" cy="${cy}" r="44" fill="#0a3b31"/><circle cx="${cx}" cy="${cy}" r="49" fill="none" stroke="#b88a2e" stroke-width="2"/>
<text x="${cx}" y="${cy - 2}" text-anchor="middle" font-size="15" font-weight="700" fill="#f3dc9b">المكتبة</text><text x="${cx}" y="${cy + 16}" text-anchor="middle" font-size="10" fill="#fff">الدعوة السلفية</text>${nodes}</svg>`;
  }
  function page() {
    const cnt = {}; Object.keys(CNT).forEach(k => { try { cnt[k] = CNT[k]() } catch (e) { cnt[k] = 0 } });
    const nPages = BOOKS().filter(b => vis(b)).reduce((s, b) => s + (b.n || 0), 0);
    const nums = [[cnt.dawah + cnt.turath, "كتاب"], [cnt.arts + cnt.fatwas, "مقال وفتوى"], [cnt.authors, "مؤلف"]].filter(x => x[0] > 0);
    const gs = GROUPS.map(g => Object.assign({}, g)), ex = extra();
    const row = ([r, n, d, c], i) => `<li><a data-n="${num(i + 1)}" href="#/${esc(r)}"><div><b>${esc(n)}</b>${d ? `<span>${esc(d)}</span>` : ""}</div>${c && cnt[c] > 0 ? `<em>${num(cnt[c])}</em>` : ""}</a></li>`;
    const grp = g => `<section class="smp-g" id="smp-${g.k}" style="--gc:${g.c}"><div class="smp-gh"><i>${g.i}</i><div><b>${esc(g.t)}</b><span>${esc(g.d)}</span></div><em>${num(g.p.length)}</em></div><ul class="smp-l">${g.p.map(row).join("")}</ul></section>`;
    const exg = ex.length ? `<section class="smp-g smp-new" id="smp-new" style="--gc:#5b6670"><div class="smp-gh"><i>✨</i><div><b>جديد الموقع</b><span>خدمات أُضيفت حديثًا وتُصنَّف قريبًا</span></div><em>${num(ex.length)}</em></div><ul class="smp-l">${ex.map(row).join("")}</ul></section>` : "";
    const total = gs.reduce((s, g) => s + g.p.length, 0) + ex.length;
    return `<div class="page smp"><header class="smp-hero"><small>مكتبة الدعوة السلفية الرقمية</small><h2>خريطة الموقع</h2>
<p>كل أقسام المكتبة وخدماتها في صفحة واحدة. تتجدد أعدادها وأقسامها تلقائيًّا من بيانات الموقع نفسها.</p>
<div class="smp-nums">${nums.map(([n, l]) => `<div><b>${num(n)}</b><span>${l}</span></div>`).join("")}</div></header>
${hub(gs)}${gs.map(grp).join("")}${exg}
<p class="smp-foot">${num(total)} صفحة وخدمة في ${num(gs.length + (ex.length ? 1 : 0))} أقسام${nPages ? ` • ${num(nPages)} صفحة نصية` : ""}. الأقسام الإدارية والكتب المخفية لا تظهر هنا.</p></div>`;
  }
  function show() {
    style();
    view(page());
    document.title = "خريطة الموقع — مكتبة الدعوة السلفية";
    document.querySelectorAll(".smp-hub a[data-sm]").forEach(a => a.addEventListener("click", e => {
      e.preventDefault(); const t = document.getElementById("smp-" + a.dataset.sm); if (t) t.scrollIntoView({ behavior: "smooth", block: "start" });
    }));
  }
  return { view: show, GROUPS, ADMIN, extra };
})();
