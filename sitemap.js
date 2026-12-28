/* «خريطة الموقع» — #/sitemap (طلب المالك 72977956، ٧ ديسمبر ٢٠٢٦): إنفوجرافيك يتجدد من بيانات الموقع نفسها.
   - الأعداد (كتب، مقالات، فتاوى، مؤلفون…) تُحسب حيًّا من lib (الكتب المخفية مستبعدة دائمًا ولو كان الزائر مديرًا).
   - الصفحات المصنَّفة في GROUPS؛ وكل خدمة جديدة تُدرج في ABOUT_SECS (تفرضه about-check) تظهر تلقائيًّا في «جديد وغير مصنَّف»
     ما لم تكن إدارية: ADMIN مسارات إدارية لا تظهر للزوار أبدًا، وأقسام «الإدارة والجودة» و«قريبًا» في ABOUT_SECS مستبعدة.
   - لإضافة صفحة عامة جديدة: عنصرٌ في GROUPS (المسار، الاسم، الوصف، وعدّاد اختياري من CNT). ولإخفاء مسار إداري: أضفه إلى ADMIN. */
const SMAP = (() => {
  const ADMIN = new Set("admin ops dev sitestudy story proof fbin perms myteams team support book-reviews praise-admin reviews track hub saff print home".split(" "));
  const SKIP_SECS = new Set(["الإدارة والجودة", "قريبًا"]);
  /* أيقونات Phosphor Icons (duotone، ترخيص MIT، phosphoricons.com) مضمَّنة، بلا اعتماد خارجي */
  const IC = {"read": "<path d=\"M48,72h64V184H48ZM190.64,38.39a8,8,0,0,0-9.5-6.21l-46.81,10a8.07,8.07,0,0,0-6.15,9.57L139.79,107l62.46-13.42Z\" opacity=\"0.2\"/><path d=\"M231.65,194.55,198.46,36.75a16,16,0,0,0-19-12.39L132.65,34.42a16.08,16.08,0,0,0-12.3,19l33.19,157.8A16,16,0,0,0,169.16,224a16.25,16.25,0,0,0,3.38-.36l46.81-10.06A16.09,16.09,0,0,0,231.65,194.55ZM136,50.15c0-.06,0-.09,0-.09l46.8-10,3.33,15.87L139.33,66Zm6.62,31.47,46.82-10.05,3.34,15.9L146,97.53Zm6.64,31.57,46.82-10.06,13.3,63.24-46.82,10.06ZM216,197.94l-46.8,10-3.33-15.87L212.67,182,216,197.85C216,197.91,216,197.94,216,197.94ZM104,32H56A16,16,0,0,0,40,48V208a16,16,0,0,0,16,16h48a16,16,0,0,0,16-16V48A16,16,0,0,0,104,32ZM56,48h48V64H56Zm0,32h48v96H56Zm48,128H56V192h48v16Z\"/>", "find": "<path d=\"M192,112a80,80,0,1,1-80-80A80,80,0,0,1,192,112Z\" opacity=\"0.2\"/><path d=\"M229.66,218.34,179.6,168.28a88.21,88.21,0,1,0-11.32,11.31l50.06,50.07a8,8,0,0,0,11.32-11.32ZM40,112a72,72,0,1,1,72,72A72.08,72.08,0,0,1,40,112Z\"/>", "learn": "<path d=\"M216,113.07v53.22a8,8,0,0,1-2,5.31c-11.3,12.59-38.9,36.4-86,36.4s-74.68-23.81-86-36.4a8,8,0,0,1-2-5.31V113.07L128,160Z\" opacity=\"0.2\"/><path d=\"M251.76,88.94l-120-64a8,8,0,0,0-7.52,0l-120,64a8,8,0,0,0,0,14.12L32,117.87v48.42a15.91,15.91,0,0,0,4.06,10.65C49.16,191.53,78.51,216,128,216a130,130,0,0,0,48-8.76V240a8,8,0,0,0,16,0V199.51a115.63,115.63,0,0,0,27.94-22.57A15.91,15.91,0,0,0,224,166.29V117.87l27.76-14.81a8,8,0,0,0,0-14.12ZM128,200c-43.27,0-68.72-21.14-80-33.71V126.4l76.24,40.66a8,8,0,0,0,7.52,0L176,143.47v46.34C163.4,195.69,147.52,200,128,200Zm80-33.75a97.83,97.83,0,0,1-16,14.25V134.93l16-8.53ZM188,118.94l-.22-.13-56-29.87a8,8,0,0,0-7.52,14.12L171,128l-43,22.93L25,96,128,41.07,231,96Z\"/>", "people": "<path d=\"M168,144a40,40,0,1,1-40-40A40,40,0,0,1,168,144ZM64,56A32,32,0,1,0,96,88,32,32,0,0,0,64,56Zm128,0a32,32,0,1,0,32,32A32,32,0,0,0,192,56Z\" opacity=\"0.2\"/><path d=\"M244.8,150.4a8,8,0,0,1-11.2-1.6A51.6,51.6,0,0,0,192,128a8,8,0,0,1,0-16,24,24,0,1,0-23.24-30,8,8,0,1,1-15.5-4A40,40,0,1,1,219,117.51a67.94,67.94,0,0,1,27.43,21.68A8,8,0,0,1,244.8,150.4ZM190.92,212a8,8,0,1,1-13.85,8,57,57,0,0,0-98.15,0,8,8,0,1,1-13.84-8,72.06,72.06,0,0,1,33.74-29.92,48,48,0,1,1,58.36,0A72.06,72.06,0,0,1,190.92,212ZM128,176a32,32,0,1,0-32-32A32,32,0,0,0,128,176ZM72,120a8,8,0,0,0-8-8A24,24,0,1,1,87.24,82a8,8,0,1,0,15.5-4A40,40,0,1,0,37,117.51,67.94,67.94,0,0,0,9.6,139.19a8,8,0,1,0,12.8,9.61A51.6,51.6,0,0,1,64,128,8,8,0,0,0,72,120Z\"/>", "kids": "<path d=\"M138.54,149.46C106.62,96.25,149.18,43.05,239.63,48.37,245,138.82,191.75,181.39,138.54,149.46ZM16.26,88.26c-3.8,64.61,34.21,95,72.21,72.21C111.27,122.47,80.87,84.46,16.26,88.26Z\" opacity=\"0.2\"/><path d=\"M247.63,47.89a8,8,0,0,0-7.52-7.52c-51.76-3-93.32,12.74-111.18,42.22-11.8,19.48-11.78,43.16-.16,65.74a71.37,71.37,0,0,0-14.17,26.95L98.33,159c7.82-16.33,7.52-33.36-1-47.49C84.09,89.73,53.62,78,15.79,80.27a8,8,0,0,0-7.52,7.52c-2.23,37.83,9.46,68.3,31.25,81.5A45.82,45.82,0,0,0,63.44,176,54.58,54.58,0,0,0,87,170.33l25,25V224a8,8,0,0,0,16,0V194.51a55.61,55.61,0,0,1,12.27-35,73.91,73.91,0,0,0,33.31,8.4,60.9,60.9,0,0,0,31.83-8.86C234.89,141.21,250.67,99.65,247.63,47.89ZM86.06,146.74l-24.41-24.4a8,8,0,0,0-11.31,11.31l24.41,24.41c-9.61,3.18-18.93,2.39-26.94-2.46C32.47,146.31,23.79,124.32,24,96c28.31-.25,50.31,8.47,59.6,23.81C88.45,127.82,89.24,137.14,86.06,146.74Zm111.06-1.36c-13.4,8.11-29.15,8.73-45.15,2l53.69-53.7a8,8,0,0,0-11.31-11.32L140.65,136c-6.76-16-6.15-31.76,2-45.15,13.94-23,47-35.8,89.33-34.83C232.94,98.34,220.14,131.44,197.12,145.38Z\"/>", "listen": "<path d=\"M80,144v40a16,16,0,0,1-16,16H48a16,16,0,0,1-16-16V128H64A16,16,0,0,1,80,144Zm112-16a16,16,0,0,0-16,16v40a16,16,0,0,0,16,16h16a16,16,0,0,0,16-16V128Z\" opacity=\"0.2\"/><path d=\"M201.89,54.66A104.08,104.08,0,0,0,24,128v56a24,24,0,0,0,24,24H64a24,24,0,0,0,24-24V144a24,24,0,0,0-24-24H40.36A88,88,0,0,1,128,40h.67a87.71,87.71,0,0,1,87,80H192a24,24,0,0,0-24,24v40a24,24,0,0,0,24,24h16a24,24,0,0,0,24-24V128A103.41,103.41,0,0,0,201.89,54.66ZM64,136a8,8,0,0,1,8,8v40a8,8,0,0,1-8,8H48a8,8,0,0,1-8-8V136Zm152,48a8,8,0,0,1-8,8H192a8,8,0,0,1-8-8V144a8,8,0,0,1,8-8h24Z\"/>", "me": "<path d=\"M128,32a96,96,0,1,0,96,96A96,96,0,0,0,128,32Zm16,112L80,176l32-64,64-32Z\" opacity=\"0.2\"/><path d=\"M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm0,192a88,88,0,1,1,88-88A88.1,88.1,0,0,1,128,216ZM172.42,72.84l-64,32a8.05,8.05,0,0,0-3.58,3.58l-32,64A8,8,0,0,0,80,184a8.1,8.1,0,0,0,3.58-.84l64-32a8.05,8.05,0,0,0,3.58-3.58l32-64a8,8,0,0,0-10.74-10.74ZM138,138,97.89,158.11,118,118l40.15-20.07Z\"/>", "about": "<path d=\"M224,128a96,96,0,1,1-96-96A96,96,0,0,1,224,128Z\" opacity=\"0.2\"/><path d=\"M144,176a8,8,0,0,1-8,8,16,16,0,0,1-16-16V128a8,8,0,0,1,0-16,16,16,0,0,1,16,16v40A8,8,0,0,1,144,176Zm88-48A104,104,0,1,1,128,24,104.11,104.11,0,0,1,232,128Zm-16,0a88,88,0,1,0-88,88A88.1,88.1,0,0,0,216,128ZM124,96a12,12,0,1,0-12-12A12,12,0,0,0,124,96Z\"/>", "new": "<path d=\"M194.82,151.43l-55.09,20.3-20.3,55.09a7.92,7.92,0,0,1-14.86,0l-20.3-55.09-55.09-20.3a7.92,7.92,0,0,1,0-14.86l55.09-20.3,20.3-55.09a7.92,7.92,0,0,1,14.86,0l20.3,55.09,55.09,20.3A7.92,7.92,0,0,1,194.82,151.43Z\" opacity=\"0.2\"/><path d=\"M197.58,129.06,146,110l-19-51.62a15.92,15.92,0,0,0-29.88,0L78,110l-51.62,19a15.92,15.92,0,0,0,0,29.88L78,178l19,51.62a15.92,15.92,0,0,0,29.88,0L146,178l51.62-19a15.92,15.92,0,0,0,0-29.88ZM137,164.22a8,8,0,0,0-4.74,4.74L112,223.85,91.78,169A8,8,0,0,0,87,164.22L32.15,144,87,123.78A8,8,0,0,0,91.78,119L112,64.15,132.22,119a8,8,0,0,0,4.74,4.74L191.85,144ZM144,40a8,8,0,0,1,8-8h16V16a8,8,0,0,1,16,0V32h16a8,8,0,0,1,0,16H184V64a8,8,0,0,1-16,0V48H152A8,8,0,0,1,144,40ZM248,88a8,8,0,0,1-8,8h-8v8a8,8,0,0,1-16,0V96h-8a8,8,0,0,1,0-16h8V72a8,8,0,0,1,16,0v8h8A8,8,0,0,1,248,88Z\"/>"};
  const ico = (k, sz) => `<svg class="smp-ic" viewBox="0 0 256 256" width="${sz}" height="${sz}" fill="currentColor" aria-hidden="true">${IC[k] || ""}</svg>`;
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
    { k: "read", t: "اقرأ", i: "read", c: "#0f5c4d", d: "كتب ومقالات وفتاوى بنص قابل للبحث", p: [
      ["library?c=dawah", "مكتبة الدعوة السلفية", "كتب مشايخ الدعوة وحزب النور", "dawah"],
      ["library?c=turath", "التراث والمراجع", "كتب التراث الإسلامي المعتمدة", "turath"],
      ["articles", "المقالات", "مقالات صوت السلف بالموضوع والكاتب", "arts"],
      ["fatawa", "الفتاوى", "فتاوى المشايخ بتقسيم فني", "fatwas"],
      ["bayanat", "البيانات", "بيانات الدعوة وحزب النور", "bayanat"],
      ["tafrighat", "التفريغات", "الدروس مفرّغة نصيًا", "tafrigh"],
      ["releases", "جديد الإصدارات", "كتب ودور نشر"],
      ["majalla", "مجلة المكتبة", "أعداد دورية بموضوع واحد"],
      ["ithra", "المصادر الإثرائية", "بحوث ودراسات من خارج المصادر الأساسية"]] },
    { k: "find", s: "ابحث", t: "ابحث واسأل", i: "find", c: "#1d5f8a", d: "بحث في النصوص وإجابة بالإحالة", p: [
      ["search", "البحث المتقدم", "في العناوين والنصوص"],
      ["ask", "اسأل المكتبة", "مساعد بحثي يجيب من نصوص الكتب"],
      ["qa", "سؤال وجواب", "أسئلة وأجوبتها بنص الكتب"],
      ["hadith?t=sharh", "شرح السنة", "اقرأ الحديث وشرحه حديثًا بعد حديث"],
      ["mushaf?t=rihla", "رحلة التفسير", "الآيات ومعناها وفوائدها مقطعًا مقطعًا"],
      ["athar", "آثار السلف", "موسوعة الآثار"],
      ["mushaf", "المصحف", "نص المصحف والتفسير"],
      ["lexicon", "معجم المصطلحات", "التعريف من كتب المكتبة"],
      ["masala", "المسألة الواحدة", "مسألة في كتب متعددة"]] },
    { k: "learn", t: "تعلّم", i: "learn", c: "#8a6410", d: "مسارات وأدوات دراسة", p: [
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
    { k: "people", s: "الأعلام", t: "الأعلام والمؤلفون", i: "people", c: "#7a3b6e", d: "من كتب ومن ترجم له", p: [
      ["authors", "المؤلفون", "مؤلفون ومصادر", "authors"],
      ["tarajim", "تراجم مشايخ الدعوة", "سير المشايخ"],
      ["alam", "الأعلام والرواة", "أعلام وتراجمهم"],
      ["dawah", "الدعوة السلفية", "التعريف بالدعوة"],
      ["history", "تاريخ الدعوة", "محطات وأحداث"]] },
    { k: "kids", t: "الطلائع", i: "kids", c: "#c2571a", d: "عالم الأطفال والناشئة", p: [
      ["talaea", "الطلائع", "ألعاب وقرآن ومعرفة"]] },
    { k: "listen", s: "استمع", t: "استمع وشاهد", i: "listen", c: "#2b6f5f", d: "صوتيات ومرئيات", p: [
      ["videos", "مكتبة المرئيات", "كل الفيديوهات مرتبة"],
      ["khutab", "خطب الجمعة", "نماذج للخطباء"],
      ["offline", "المكتبة دون إنترنت", "تثبيت وتنزيل"]] },
    { k: "me", s: "حسابي", t: "حسابي ومجتمعي", i: "me", c: "#4a4a8a", d: "ما يخصّك وما تشارك به", p: [
      ["account", "العضوية", "حساب مجاني"],
      ["mine", "دفتري وإنجازي", "ملاحظات وتقدّم"],
      ["favs", "المفضلة", "علامات وعناصر محفوظة"],
      ["groups", "القراءة الجماعية", "مجموعات وتحديات"],
      ["community", "مجتمع المكتبة", "مختارات الأعضاء"],
      ["posts", "منشورات المشايخ", "من صفحاتهم"],
      ["qabasat", "قبسات", "صمّم اقتباسًا وانشره"],
      ["certs", "الشهادات", "شهادات الإتمام"]] },
    { k: "about", t: "عن المكتبة", i: "about", c: "#5b6670", d: "التعريف والمعايير والتواصل", p: [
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
.smp-gh i{flex:none;display:grid;place-items:center;width:46px;height:46px;border-radius:14px;background:rgba(255,255,255,.18);box-shadow:inset 0 0 0 1px rgba(255,255,255,.25)}.smp-ic{display:block}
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
<svg x="${(x - 14).toFixed(1)}" y="${(y - 27).toFixed(1)}" width="28" height="28" viewBox="0 0 256 256" fill="#fff">${IC[g.i] || ""}</svg><text x="${x.toFixed(1)}" y="${(y + 17).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#fff">${esc(g.s || g.t)}</text></g></a>`;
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
    const grp = g => `<section class="smp-g" id="smp-${g.k}" style="--gc:${g.c}"><div class="smp-gh"><i>${ico(g.i, 30)}</i><div><b>${esc(g.t)}</b><span>${esc(g.d)}</span></div><em>${num(g.p.length)}</em></div><ul class="smp-l">${g.p.map(row).join("")}</ul></section>`;
    const exg = ex.length ? `<section class="smp-g smp-new" id="smp-new" style="--gc:#5b6670"><div class="smp-gh"><i>${ico("new", 30)}</i><div><b>جديد الموقع</b><span>خدمات أُضيفت حديثًا وتُصنَّف قريبًا</span></div><em>${num(ex.length)}</em></div><ul class="smp-l">${ex.map(row).join("")}</ul></section>` : "";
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
