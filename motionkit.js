/* motionkit.js — محرك قوالب الموشن الحديثة (طلب المدير ٥ ديسمبر ٢٠٢٦).
   مصدر واحد للمعاينة الحية في استوديو الموقع (#/videos/studio?st=modern) وللتصيير الآلي إطارًا إطارًا (tools/motion-render.js):
   كل حركة دالةٌ في الزمن (seek(t))، فما يراه المدير في المعاينة هو ما يُصيَّر حرفيًّا.
   النص يُكتب في خانة واحدة بترميز بسيط (parse): ‎@نوع العنوان {داكن 4 book-open}‎، ثم ‎> كلام الراوي‎، ‎- عنصر‎، ‎= قيمة‎، ‎! تسمية/عزو‎.
   الضوابط: لا موسيقى (المؤثرات نقرات وأنفاس هوائية فقط في tools/motion-video.py)، لا صور بشر ولا ذوات أرواح (أشكال وأيقونات فقط)،
   الآية تُعرض ولا تُتلى بصوت مصنَّع، والاقتباس بلا عزو لا يُصيَّر. المهارات التفصيلية: ‎.claude/skills/‎ والدليل docs/motion-studio.md. */
const MOTION = (() => {
  const SIZES = { "9:16": [1080, 1920], "16:9": [1920, 1080], "1:1": [1080, 1080], "4:5": [1080, 1350] };
  const TR = 0.5; // مدة الانتقال بين المشهدين (ث) داخل أول المشهد الجديد
  const E = {
    lin: x => x, out: x => 1 - Math.pow(1 - x, 3), out5: x => 1 - Math.pow(1 - x, 5), in: x => x * x * x,
    inout: x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2,
    back: x => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); },
    el: x => x <= 0 ? 0 : x >= 1 ? 1 : Math.pow(2, -10 * x) * Math.sin((x * 10 - .75) * (2 * Math.PI) / 3) + 1
  };
  const P = (t, a, d, e) => t <= a ? 0 : t >= a + d ? 1 : (E[e || "out"])((t - a) / d);
  const mix = (a, b, p) => a + (b - a) * p;
  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const AR = "٠١٢٣٤٥٦٧٨٩";
  // ———— اللوحات: لكل نمط ثلاث «نغمات» للمشاهد (لوني/فاتح/داكن) تتناوب كما في الإعلانات الحديثة ————
  const T = (bg, fg, sub, acc, card, cfg, cacc) => ({ bg, fg, sub, acc, card, cfg, cacc });
  const STYLES = {
    azraq: { n: "أزرق حديث", font: "cairo", brand: T("#0866e6", "#ffffff", "#d3e4ff", "#ffffff", "#ffffff", "#0b2a55", "#0866e6"), light: T("#f4f6fb", "#101318", "#6b7280", "#0866e6", "#ffffff", "#101318", "#0866e6"), dark: T("#1b1b20", "#ffffff", "#a1a1aa", "#3b8bff", "#2a2a31", "#ffffff", "#3b8bff"), warn: "#f5a524", bad: "#ef4444", good: "#22c55e" },
    zumurrud: { n: "زمرّدي (هوية المكتبة)", font: "cairo", brand: T("#0f3d33", "#ffffff", "#cfe6dc", "#e3c15a", "#fbf8ef", "#0f3d33", "#0f6b55"), light: T("#f7f3e8", "#1d2a24", "#6f7b72", "#0f6b55", "#ffffff", "#1d2a24", "#0f6b55"), dark: T("#0d1f1a", "#ffffff", "#9fb8ad", "#e3c15a", "#16322a", "#ffffff", "#e3c15a"), warn: "#e3c15a", bad: "#d64545", good: "#2fa36b" },
    layli: { n: "ليلي ذهبي", font: "readex", brand: T("#14213d", "#ffffff", "#c9d3ea", "#e7bf55", "#f6f1e3", "#14213d", "#a87a12"), light: T("#f6f1e3", "#14213d", "#6c6a62", "#a87a12", "#ffffff", "#14213d", "#a87a12"), dark: T("#0a1020", "#f6f1e3", "#9aa6c2", "#e7bf55", "#17213a", "#f6f1e3", "#e7bf55"), warn: "#e7bf55", bad: "#e25555", good: "#3fb37f" },
    ramli: { n: "رملي دافئ", font: "readex", brand: T("#9a5b2e", "#ffffff", "#f3dcc4", "#ffe2b8", "#fff8ee", "#5a3315", "#9a5b2e"), light: T("#fbf4e8", "#3a2614", "#8a7360", "#b4662c", "#ffffff", "#3a2614", "#b4662c"), dark: T("#2a1d12", "#fbf4e8", "#c9b39c", "#f0a45b", "#3a2a1c", "#fbf4e8", "#f0a45b"), warn: "#f0a45b", bad: "#d9534f", good: "#4caf50" },
    fayruzi: { n: "فيروزي منعش", font: "cairo", brand: T("#0e7c86", "#ffffff", "#c8f0f2", "#ffd166", "#ffffff", "#0b4f56", "#0e7c86"), light: T("#f1fafa", "#0b2e33", "#5d7a7e", "#0e7c86", "#ffffff", "#0b2e33", "#0e7c86"), dark: T("#0b2226", "#ffffff", "#8fb3b7", "#5ee0ea", "#12353a", "#ffffff", "#5ee0ea"), warn: "#ffd166", bad: "#ef476f", good: "#06d6a0" },
    talaea: { n: "طلائع (للصغار)", font: "readex", brand: T("#ff7a2f", "#ffffff", "#ffe2cc", "#fff3b0", "#ffffff", "#5b2a86", "#ff7a2f"), light: T("#fff7e8", "#3b2a5a", "#8a7aa3", "#ff7a2f", "#ffffff", "#3b2a5a", "#7b3fe4"), dark: T("#2b2350", "#ffffff", "#c9c1ea", "#ffd23f", "#3a3168", "#ffffff", "#ffd23f"), warn: "#ffd23f", bad: "#ff5d73", good: "#3ccf91" }
  };
  const FONTS = { cairo: "'MK Cairo','SDSL Noto Naskh Arabic',sans-serif", readex: "'MK Readex','MK Cairo',sans-serif", naskh: "'MK Naskh','SDSL Noto Naskh Arabic',serif", amiri: "'MK Amiri','SDSL Amiri',serif", ruqaa: "'MK Ruqaa','MK Amiri',serif" };
  const FONTFILES = [["MK Cairo", "cairo-ar.woff2", "200 1000", "U+0600-06FF,U+0750-077F,U+08A0-08FF,U+FB50-FDFF,U+FE70-FEFF,U+200C-200F,U+0660-0669"], ["MK Cairo", "cairo-lat.woff2", "200 1000", "U+0000-00FF,U+2000-206F,U+20AC,U+2122,U+2190-2199"],
    ["MK Readex", "readex-ar.woff2", "160 700", "U+0600-06FF,U+0750-077F,U+08A0-08FF,U+FB50-FDFF,U+FE70-FEFF,U+200C-200F,U+0660-0669"], ["MK Readex", "readex-lat.woff2", "160 700", "U+0000-00FF,U+2000-206F,U+20AC,U+2122,U+2190-2199"],
    ["MK Naskh", "noto-var.woff2", "400 700", ""], ["MK Amiri", "amiri-700.woff2", "700", ""], ["MK Amiri", "amiri-400.woff2", "400", ""], ["MK Ruqaa", "aref-7.woff2", "700", ""]];
  // ———— أنواع المشاهد: الاسم العربي في الترميز، والنغمة الافتراضية، والحد الأدنى للمدة ————
  const KINDS = {
    hook: { n: "خطاف", ar: ["خطاف", "افتتاح"], tone: "dark", min: 2.6, help: "سؤال أو صدمة في الثواني الأولى؛ شريطا تنبيه وعنوان كبير." },
    title: { n: "عنوان", ar: ["عنوان", "فاصل"], tone: "brand", min: 2.2, help: "كلمة مفصلية تتمدد بالكشيدة (مثل: الحـــل)." },
    problem: { n: "مشكلة", ar: ["مشكلة", "محاولات"], tone: "light", min: 3.4, help: "حلقة انتظار ومحاولات فاشلة تظهر تباعًا (- محاولة)." },
    cards: { n: "بطاقات", ar: ["بطاقات", "ملفات"], tone: "brand", min: 3, help: "بطاقات تتساقط مروحةً (- نص أو - اسم | وصف)." },
    counter: { n: "عدّاد", ar: ["عداد", "عدّاد", "رقم"], tone: "brand", min: 3, help: "رقم يعدّ إلى قيمته (= 77)، ثم شبكة عناصر إن وُجدت." },
    grid: { n: "شبكة", ar: ["شبكة", "مهارات"], tone: "brand", min: 3, help: "مربعات بأيقونات (- أيقونة | تسمية) تنبثق تباعًا." },
    step: { n: "خطوة", ar: ["خطوة"], tone: "light", min: 3.4, help: "رقم الخطوة وعنوانها؛ عناصر تطير إلى مجلد يعدّ (= 37/77) أو قائمة تحقق." },
    list: { n: "قائمة", ar: ["قائمة", "مقارنة"], tone: "dark", min: 3, help: "صفوف تنزلق (- فيديو → Motion Design)." },
    chat: { n: "محادثة", ar: ["محادثة", "طلب"], tone: "light", min: 3.2, help: "فقاعة طلب تُكتب ثم ردّ (- الطلب، - الرد)." },
    phone: { n: "جوال", ar: ["جوال", "هاتف", "إشعار"], tone: "light", min: 3.4, help: "هاتف يصله إشعار (! نص الإشعار) ويُكتب في خانته (= كلمة)." },
    quote: { n: "اقتباس", ar: ["اقتباس", "حديث", "مقولة"], tone: "light", min: 4, help: "نص يظهر كلمة كلمة (- النص) وعزوه إلزامي (! القائل، الكتاب ص)." },
    ayah: { n: "آية", ar: ["آية", "اية"], tone: "dark", min: 4.5, help: "آية بالرسم بين قوسين مزخرفين (- نص الآية، ! [السورة: رقم]) — تُعرض ولا تُتلى." },
    points: { n: "نقاط", ar: ["نقاط", "فوائد"], tone: "light", min: 3, help: "نقاط تظهر مع كلام الراوي." },
    cta: { n: "دعوة", ar: ["دعوة", "ختام", "خاتمة"], tone: "brand", min: 2.8, help: "خاتمة بزر ونداء (! dawahlibrary.org)." },
    book: { n: "كتاب", ar: ["كتاب", "غلاف"], tone: "dark", min: 3.8, help: "غلاف كتاب ثلاثي الأبعاد (العنوان، ! المؤلف، = مسار الغلاف assets/covers/…، - معلومة)." },
    page: { n: "صفحة", ar: ["صفحة", "قراءة"], tone: "light", min: 4, nocap: 1, help: "صفحة من كتاب تُظلَّل جملها تباعًا مع الراوي (- نص الصفحة، ! ص ٥، ~ صوت كتاب ٥ لقراءة الكتاب الصوتي)." },
    kinetic: { n: "حركي", ar: ["حركي", "طباعة"], tone: "brand", min: 3, nocap: 1, help: "طباعة حركية: كلام الراوي بكلمات كبيرة تظهر مع نطقها، و*الكلمة* بين نجمتين تُبرز." },
    mindmap: { n: "خريطة ذهنية", ar: ["خريطة", "تشجير", "خريطة_ذهنية"], tone: "light", min: 4.5, help: "العنوان في المركز، والفروع (- فرع | تفصيل) تتفرع إليه تباعًا بخطوط تُرسم؛ ! عنوان أعلى الشاشة." },
    timeline: { n: "خط زمني", ar: ["زمن", "خط_زمني", "تسلسل", "سيرة"], tone: "dark", min: 4.5, help: "خط ينمو ومحطات تظهر عليه (- السنة | الحدث)؛ للسيرة والتاريخ ومراحل التصنيف." },
    versus: { n: "مقابلة", ar: ["مقابلة", "موازنة"], tone: "light", min: 4, help: "عمودان متقابلان (= الخطأ | الصواب) وصفوف تنزلق من الجهتين (- أ → ب)." },
    bars: { n: "أعمدة", ar: ["أعمدة", "نسب", "إحصاء"], tone: "brand", min: 3.5, help: "أعمدة تنمو مع أرقامها (- تسمية | 70)؛ للإحصاءات والمقارنات العددية." },
    qa: { n: "سؤال", ar: ["سؤال", "اختبار"], tone: "light", min: 4.5, help: "سؤال ثم خيارات (- ✓ الصحيح، - خطأ) أو جواب واحد يُكشف بعد العدّ." }
  };
  // ———— الأساليب البصرية (skins): لغة تصميم كاملة فوق أي لوحة ألوان ————
  const SKINS = { modern: { n: "حديث (بطاقات)" }, turath: { n: "تراثي (مخطوط)" }, cinema: { n: "سينمائي", dark: 1 }, editorial: { n: "تحريري (صحفي)" }, glass: { n: "زجاجي متدرج", dark: 1 } };
  const KIND_OF = (() => { const m = {}; Object.entries(KINDS).forEach(([k, v]) => { m[k] = k; v.ar.forEach(a => m[a] = k); }); return m; })();
  const TONES = { "داكن": "dark", "فاتح": "light", "لوني": "brand", "ملون": "brand", dark: "dark", light: "light", brand: "brand" };
  const TRANS = ["slide", "zoom", "wipe", "blur", "rise"];
  const TRANS_AR = { "انزلاق": "slide", "تكبير": "zoom", "دائرة": "wipe", "ضباب": "blur", "صعود": "rise" };

  // ———— الترميز ← المشاهد ————
  function parse(text) {
    const out = []; let sc = null;
    String(text || "").replace(/\r/g, "").split("\n").forEach(raw => {
      const l = raw.trim(); if (!l || l.startsWith("#")) return;
      const m = /^@\s*(\S+)\s*(.*)$/.exec(l);
      if (m) {
        let rest = m[2], opts = "";
        rest = rest.replace(/\{([^}]*)\}\s*$/, (_, o) => { opts = o; return ""; }).trim();
        sc = { kind: KIND_OF[m[1]] || "points", h: rest, items: [], say: "" };
        opts.split(/[\s،,]+/).filter(Boolean).forEach(o => {
          if (TONES[o]) sc.tone = TONES[o]; else if (TRANS_AR[o] || TRANS.includes(o)) sc.tr = TRANS_AR[o] || o;
          else if (/^[\d.٠-٩]+ث?$/.test(o)) sc.dur = +o.replace(/ث$/, "").replace(/[٠-٩]/g, d => AR.indexOf(d));
          else if (/^[a-z][a-z0-9-]*$/.test(o)) sc.icon = o;
        });
        out.push(sc); return;
      }
      if (!sc) { sc = { kind: "points", h: "", items: [], say: "" }; out.push(sc); }
      const c = l[0], v = l.slice(1).trim();
      if (c === ">") sc.say = (sc.say ? sc.say + " " : "") + v;
      else if (c === "-" || c === "•") sc.items.push(v);
      else if (c === "=") sc.value = v;
      else if (c === "!") sc.sub = v;
      else if (c === "~") { const a = /^(?:صوت|audio)\s+(\S+)\s+(?:ص\s*)?([\d٠-٩]+)/.exec(v); if (a) sc.audio = { b: a[1], p: +a[2].replace(/[٠-٩]/g, d => AR.indexOf(d)) }; }
      else sc.say = (sc.say ? sc.say + " " : "") + l;
    });
    return out;
  }
  function toText(scenes) {
    return (scenes || []).map(s => {
      const o = [s.tone, s.dur, s.icon, s.tr].filter(Boolean); const k = (KINDS[s.kind] || KINDS.points).ar[0];
      return ["@" + k + " " + (s.h || "") + (o.length ? " {" + o.map(x => ({ dark: "داكن", light: "فاتح", brand: "لوني" }[x] || x)).join(" ") + "}" : "")]
        .concat(s.say ? ["> " + s.say] : [], (s.items || []).map(x => "- " + x), s.value ? ["= " + s.value] : [], s.sub ? ["! " + s.sub] : [], s.audio ? ["~ صوت " + s.audio.b + " " + s.audio.p] : []).join("\n");
    }).join("\n\n");
  }
  // تحقق قبل الإرسال: الأخطاء تمنع التصيير، والتنبيهات للمراجعة
  function check(scenes) {
    const err = [], warn = [];
    if (!scenes.length) err.push("لا مشاهد: ابدأ كل مشهد بسطر ‎@نوع العنوان.");
    scenes.forEach((s, i) => {
      const n = "المشهد " + (i + 1) + " (" + (KINDS[s.kind] || {}).n + ")";
      if ((s.kind === "quote" || s.kind === "ayah") && !s.sub) err.push(n + ": العزو إلزامي (! القائل، الكتاب، الصفحة — أو [السورة: الآية]).");
      if ((s.kind === "quote" || s.kind === "ayah") && !s.items.length && !s.h) err.push(n + ": اكتب النص في سطر ‎- النص.");
      if (s.kind === "ayah" && s.say && overlap(s.say, s.items.join(" ")) > .5) err.push(n + ": كلام الراوي يكرر نص الآية؛ الآية تُعرض ولا تُتلى بصوت مصنَّع — اكتب تمهيدًا لها فقط.");
      if (s.kind === "page" && !s.items.length && !s.say && !s.audio) err.push(n + ": اكتب نص الصفحة في سطور ‎- أو اربطه بالكتاب الصوتي ‎~ صوت <الكتاب> <الصفحة>.");
      if (s.say && /﴿[^﴾]+﴾/.test(s.say)) warn.push(n + ": في كلام الراوي آية؛ تُعرض على الشاشة ويقول الراوي مكانها «الآية» ولا يتلوها.");
      if (s.kind !== "page" && s.say && wc(s.say) > 60) warn.push(n + ": كلام الراوي طويل (" + wc(s.say) + " كلمة)؛ الأفضل ٨–٣٥ كلمة للمشهد.");
      if (s.h && s.h.length > 48) warn.push(n + ": العنوان طويل؛ الأفضل ٢–٧ كلمات.");
      if (i === 0 && s.kind !== "hook" && s.kind !== "title" && s.kind !== "ayah") warn.push("يُستحسن أن يبدأ المقطع بمشهد ‎@خطاف يشد في الثواني الثلاث الأولى.");
    });
    const total = scenes.reduce((a, s) => a + durOf(s), 0);
    if (total > 180) warn.push("المدة التقديرية " + Math.round(total) + "ث؛ المقاطع القصيرة أنجح بين ٢٠ و٩٠ ثانية.");
    return { err, warn, total };
  }
  const NORM = s => String(s || "").replace(/[ً-ْٰـ]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه");
  const wc = s => String(s || "").trim().split(/\s+/).filter(Boolean).length;
  function overlap(a, b) { const A = NORM(a).split(/\s+/).filter(x => x.length > 2), B = new Set(NORM(b).split(/\s+/)); return A.length ? A.filter(x => B.has(x)).length / Math.max(4, B.size) : 0; }
  function durOf(s) {
    if (s.dur) return Math.max(1.2, +s.dur);
    const k = KINDS[s.kind] || KINDS.points, w = wc(s.say);
    return Math.min(s.kind === "page" ? 600 : 14, Math.max(k.min, w ? w / 2.35 + 1.1 : k.min)); // الصفحة المقروءة تمتد بطول نصها
  }
  // ———— أدوات العرض ————
  const ICON_GUESS = [[/تصميم|design/i, "palette"], [/صوت|sound|voice/i, "mic"], [/فيديو|مونتاج|montage|video|edit/i, "clapperboard"], [/حرك|أنيميشن|motion|anim/i, "sparkles"], [/لون|ألوان|color/i, "palette"], [/خط|كتابة|type|font/i, "type"],
    [/كتاب|كتب|book/i, "book-open"], [/حديث|سنة/i, "scroll-text"], [/قرآن|آية|مصحف/i, "book-marked"], [/علم|طالب|درس/i, "graduation-cap"], [/فائدة|فكرة|idea/i, "lightbulb"], [/هدف|target/i, "target"], [/بحث|search/i, "search"], [/استماع|صوتي|audio/i, "headphones"],
    [/مجتمع|أعضاء|فريق/i, "users"], [/عقيدة|منهج/i, "compass"], [/فقه|حكم/i, "scale"], [/تاريخ|سيرة/i, "history"], [/طفل|أطفال|طلائع/i, "smile"], [/عالمي|لغات|global/i, "globe"], [/hook|خطاف/i, "zap"], [/طبقات|layers/i, "layers"], [/after effects|ae/i, "layers"]];
  const guess = t => (ICON_GUESS.find(([r]) => r.test(t)) || [0, "sparkles"])[1];
  const SVG = {
    play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>', check: '<path d="M20 6 9 17l-5-5"/>', arrow: '<path d="M19 12H5M12 19l-7-7 7-7"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>', send: '<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>', msg: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>'
  };
  const ico = (name, cls) => { const g = (typeof ICONS !== "undefined" && ICONS[name]) || SVG[name] || (typeof ICONS !== "undefined" && ICONS.sparkles) || SVG.check; return `<svg class="${cls || "ic"}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${g}</svg>`; };
  const splitItem = s => { const m = /^(.*?)\s*(?:→|->|⟵|←|\|)\s*(.*)$/.exec(s || ""); return m ? [m[1].trim(), m[2].trim()] : [String(s || "").trim(), ""]; };
  const isIcon = s => /^[a-z][a-z0-9-]+$/.test(s) && (typeof ICONS === "undefined" || !!ICONS[s] || !!SVG[s]);
  const words = s => String(s || "").trim().split(/\s+/).filter(Boolean);
  const ST = (el, o) => { if (!el) return; const s = el.style; for (const k in o) s[k] = o[k]; };
  const fitSize = (txt, base, ideal) => { const n = String(txt || "").length; return n <= ideal ? base : Math.max(base * .52, base * Math.pow(ideal / n, .62)); };
  // الكشيدة: تُمدّ الكلمة بعد آخر حرف يتصل بما بعده (الحل ← الحـــل)
  const NOJOIN = "اأإآدذرزوؤةىءـ ";
  function kashida(w, k) {
    if (!k) return w; const ch = [...w];
    for (let i = ch.length - 2; i >= 0; i--) if (/[ء-ي]/.test(ch[i]) && !NOJOIN.includes(ch[i]) && /[ء-ي]/.test(ch[i + 1] || "")) { ch.splice(i + 1, 0, "ـ".repeat(k)); return ch.join(""); }
    return w;
  }

  // ———— بُناة المشاهد: كل باني يعيد html ومؤثرات (cues) وinit يعيد tick(lt) ————
  const titleHTML = (h, X, size) => `<div class="mk-ttl" style="top:${X.por ? 9 : 8}%;font-size:${size || fitSize(h, X.u * (X.por ? 8.4 : 6.2), 14)}px">${words(h).map(w => `<span class="mk-w">${esc(w)}</span>`).join(" ")}</div>`;
  const titleTick = (el, lt, st) => { el.querySelectorAll(".mk-ttl .mk-w").forEach((w, i) => { const p = P(lt, (st || .12) + i * .09, .55, "out"); ST(w, { opacity: p, transform: `translateY(${(1 - p) * 40}%)`, filter: p < 1 ? `blur(${(1 - p) * 10}px)` : "none" }); }); };
  const B = {};
  B.hook = (s, X) => ({
    cues: [[.15, "thud"]],
    html: `<div class="mk-hook"><div class="mk-tape t1"></div><div class="mk-tape t2"></div>${titleHTML(s.h, X, fitSize(s.h, X.u * (X.por ? 9.6 : 6.6), 12))}
      <div class="mk-body"><div class="mk-hcard">${s.icon && isIcon(s.icon) ? ico(s.icon, "mk-hic") : `<span class="mk-play">${ico("play")}</span>`}<i class="mk-cur"></i></div></div></div>`,
    init: el => { const t1 = el.querySelector(".t1"), t2 = el.querySelector(".t2"), c = el.querySelector(".mk-hcard"), cur = el.querySelector(".mk-cur");
      return lt => { const p = P(lt, 0, .7, "out5"); ST(t1, { transform: `translateX(${(1 - p) * 110}%) rotate(-9deg)` }); ST(t2, { transform: `translateX(${-(1 - p) * 110}%) rotate(-9deg)` });
        titleTick(el, lt, .25); const q = P(lt, .5, .6, "back"); ST(c, { opacity: Math.min(1, q * 1.4), transform: `scale(${mix(.6, 1, q) * (1 + .025 * Math.sin(lt * 4))})` });
        ST(cur, { left: (10 + 80 * ((lt * .35) % 1)) + "%" }); }; }
  });
  B.title = (s, X) => ({
    cues: [[.3, "rise"]],
    html: `<div class="mk-mid"><div class="mk-big" style="font-size:${fitSize(s.h, X.u * (X.por ? 17 : 12), 6)}px">${esc(s.h)}</div><i class="mk-ul"></i>${s.sub ? `<span class="mk-pill">${esc(s.sub)}</span>` : ""}</div>`,
    init: el => { const b = el.querySelector(".mk-big"), ul = el.querySelector(".mk-ul"), pill = el.querySelector(".mk-pill"); let last = -1;
      return lt => { const p = P(lt, .05, .55, "back"); ST(b, { opacity: Math.min(1, p * 1.5), transform: `scale(${mix(.7, 1, p)})` });
        const k = Math.round(P(lt, .55, .9, "inout") * 4); if (k !== last) { last = k; b.textContent = words(s.h).map((w, i, a) => i === a.length - 1 ? kashida(w, k) : w).join(" "); }
        ST(ul, { transform: `scaleX(${P(lt, .7, .8, "out")})` }); if (pill) { const q = P(lt, 1.1, .5, "back"); ST(pill, { opacity: q, transform: `translateY(${(1 - q) * 30}px) scale(${mix(.8, 1, q)})` }); } }; }
  });
  B.problem = (s, X) => {
    const it = s.items.length ? s.items : ["محاولة ١", "محاولة ٢", "محاولة ٣"], d = X.dur, n = it.length, at = i => .7 + i * Math.max(.5, (d - 1.6) / Math.max(1, n));
    const pos = [[18, 20], [62, 20], [40, 78], [8, 62], [70, 62], [40, 2]];
    return {
      cues: it.map((_, i) => [at(i), "pop"]),
      html: titleHTML(s.h, X) + `<div class="mk-body"><div class="mk-prob"><svg class="mk-ring" viewBox="0 0 100 100"><circle cx="50" cy="50" r="42" class="bg"/><circle cx="50" cy="50" r="42" class="fg" pathLength="100"/></svg>
        <div class="mk-rtx"><b class="mk-dots">•••</b><span>${esc(s.sub || "")}</span></div>
        ${it.map((x, i) => `<span class="mk-badge" style="left:${pos[i % 6][0]}%;top:${pos[i % 6][1]}%">${ico("x", "mk-bx")}${esc(x)}</span>`).join("")}</div></div>`,
      init: el => { const fg = el.querySelector(".fg"), ring = el.querySelector(".mk-ring"), dots = el.querySelector(".mk-dots"), bs = el.querySelectorAll(".mk-badge"), box = el.querySelector(".mk-prob");
        return lt => { titleTick(el, lt); const q = P(lt, .2, .5, "back"); ST(box, { opacity: Math.min(1, q * 1.3), transform: `scale(${mix(.85, 1, q)})` });
          const pr = (lt * .45) % 1; fg.setAttribute("stroke-dasharray", (18 + 22 * Math.sin(lt * 2.2) ** 2) + " 100"); ST(ring, { transform: `rotate(${lt * 260}deg)` });
          dots.textContent = "•".repeat(1 + Math.floor((lt * 3) % 3)); void pr;
          bs.forEach((b, i) => { const p = P(lt, at(i), .45, "back"); ST(b, { opacity: Math.min(1, p * 1.5), transform: `scale(${mix(.4, 1, p)}) rotate(${(1 - p) * (i % 2 ? 8 : -8)}deg)` }); }); }; }
    };
  };
  B.cards = (s, X) => {
    const it = (s.items.length ? s.items : ["SKILL.md", "SKILL.md", "SKILL.md"]).slice(0, 5), n = it.length, ang = i => (i - (n - 1) / 2) * (n > 3 ? 7 : 9);
    return {
      cues: it.map((_, i) => [.35 + i * .22, "pop"]),
      html: titleHTML(s.h, X) + `<div class="mk-body"><div class="mk-fan">${it.map((x, i) => { const [a, b] = splitItem(x), file = /\.[a-z0-9]{1,4}$/i.test(a);
        return `<div class="mk-card" style="--r:${ang(i)}deg">${file || b ? ico(file ? "file" : guess(a), "mk-cic") : ""}<b dir="auto">${esc(a)}</b>${b ? `<small>${esc(b)}</small>` : ""}</div>`; }).join("")}</div>
        ${s.sub ? `<span class="mk-pill mk-under">${esc(s.sub)}</span>` : ""}</div>`,
      init: el => { const cs = el.querySelectorAll(".mk-card"), pill = el.querySelector(".mk-under");
        return lt => { titleTick(el, lt); cs.forEach((c, i) => { const p = P(lt, .3 + i * .22, .6, "back"), fl = Math.sin(lt * 1.6 + i) * 6; ST(c, { opacity: Math.min(1, p * 2), transform: `translateY(${(1 - p) * -120 + fl}%) rotate(${mix(ang(i) * 3, ang(i), p)}deg)` }); });
          if (pill) { const q = P(lt, .5 + n * .22, .5, "back"); ST(pill, { opacity: q, transform: `scale(${mix(.7, 1, q)})` }); } }; }
    };
  };
  const numParts = v => { const m = /^\s*([\d٠-٩]+(?:[.,][\d٠-٩]+)?)(.*)$/.exec(String(v || "")); if (!m) return [0, String(v || "")]; return [+m[1].replace(/[٠-٩]/g, d => AR.indexOf(d)).replace(",", "."), m[2]]; };
  B.counter = (s, X) => {
    const [num, rest] = numParts(s.value || "0"), it = s.items.slice(0, 9), cols = X.por ? 3 : Math.min(5, Math.max(3, it.length));
    return {
      cues: [[.2, "rise"]].concat(it.map((_, i) => [1.9 + i * .14, "pop"])),
      html: (s.h ? titleHTML(s.h, X) : "") + `<div class="mk-body"><div class="mk-cwrap"><div class="mk-cnt"><b class="mk-num">0</b><span class="mk-rest">${esc(rest)}</span><em>${esc(s.sub || "")}</em></div>
        ${it.length ? `<div class="mk-grid" style="grid-template-columns:repeat(${cols},1fr)">${it.map(x => { const [a, b] = splitItem(x), ic = isIcon(a) ? a : guess(a), lab = isIcon(a) ? b : a; return `<div class="mk-tile">${ico(ic, "mk-tic")}<span dir="auto">${esc(lab)}</span></div>`; }).join("")}</div>` : ""}</div></div>`,
      init: el => { const nb = el.querySelector(".mk-num"), cnt = el.querySelector(".mk-cnt"), ts = el.querySelectorAll(".mk-tile"), dec = num % 1 ? 1 : 0;
        return lt => { titleTick(el, lt); const p = P(lt, .15, 1.3, "out5"); nb.textContent = X.num((num * p).toFixed(dec));
          const q = P(lt, .05, .5, "back"), up = ts.length ? P(lt, 1.6, .6, "inout") : 0; ST(cnt, { opacity: Math.min(1, q * 1.4), transform: `translateY(${-up * (X.por ? 42 : 30)}%) scale(${mix(.8, 1, q) * mix(1, .62, up)})` });
          ts.forEach((t, i) => { const r = P(lt, 1.85 + i * .14, .5, "back"); ST(t, { opacity: Math.min(1, r * 1.6), transform: `translateY(${(1 - r) * 40}px) scale(${mix(.5, 1, r)})` }); }); }; }
    };
  };
  B.grid = (s, X) => {
    const it = s.items.slice(0, 12), cols = X.por ? 3 : Math.min(6, Math.max(3, Math.ceil(it.length / 2)));
    return {
      cues: it.map((_, i) => [.4 + i * .14, "pop"]),
      html: titleHTML(s.h, X) + `<div class="mk-body"><div class="mk-grid" style="grid-template-columns:repeat(${cols},1fr)">${it.map(x => { const [a, b] = splitItem(x), ic = isIcon(a) ? a : guess(a), lab = isIcon(a) ? b : a; return `<div class="mk-tile">${ico(ic, "mk-tic")}<span dir="auto">${esc(lab)}</span></div>`; }).join("")}</div>${s.sub ? `<span class="mk-pill mk-under">${esc(s.sub)}</span>` : ""}</div>`,
      init: el => { const ts = el.querySelectorAll(".mk-tile"), pill = el.querySelector(".mk-under");
        return lt => { titleTick(el, lt); ts.forEach((t, i) => { const r = P(lt, .4 + i * .14, .5, "back"); ST(t, { opacity: Math.min(1, r * 1.6), transform: `translateY(${(1 - r) * 50}px) scale(${mix(.5, 1, r)})` }); });
          if (pill) { const q = P(lt, .6 + ts.length * .14, .5, "back"); ST(pill, { opacity: q, transform: `scale(${mix(.7, 1, q)})` }); } }; }
    };
  };
  const ORD = ["", "الأولى", "الثانية", "الثالثة", "الرابعة", "الخامسة", "السادسة", "السابعة", "الثامنة", "التاسعة", "العاشرة"];
  B.step = (s, X) => {
    const n = s.n || 1, h = s.h || ("الخطوة " + (ORD[n] || X.num(n))), [num, rest] = numParts(s.value || ""), it = s.items.slice(0, 6), folder = !!s.value, d = X.dur;
    const at = i => .9 + i * Math.min(.5, Math.max(.25, (d - 2.2) / Math.max(1, it.length)));
    const sc = [[14, 6], [62, 0], [30, 26], [74, 30], [6, 40], [48, 14]];
    return {
      cues: [[.15, "rise"]].concat(it.map((_, i) => [at(i) + (folder ? .45 : 0), "pop"])),
      html: `<div class="mk-ttl mk-step" style="top:${X.por ? 9 : 8}%;font-size:${fitSize(h, X.u * (X.por ? 7.6 : 5.6), 14)}px"><i class="mk-num1">${X.num(n)}</i> ${words(h).map(w => `<span class="mk-w">${esc(w)}</span>`).join(" ")}</div>
       <div class="mk-body">${folder ? `<div class="mk-fold">${it.map((x, i) => `<span class="mk-chip" style="left:${sc[i % 6][0]}%;top:${sc[i % 6][1]}%" dir="auto">${esc(x)}</span>`).join("")}
         <div class="mk-folder"><svg viewBox="0 0 120 90"><path d="M6 14a6 6 0 0 1 6-6h30l10 10h56a6 6 0 0 1 6 6v54a6 6 0 0 1-6 6H12a6 6 0 0 1-6-6z" class="fb"/><path d="M6 30h108v48a6 6 0 0 1-6 6H12a6 6 0 0 1-6-6z" class="ff"/></svg><b class="mk-fn">0</b><small>${esc(rest)}</small></div></div>`
        : `<div class="mk-rows">${it.map(x => `<div class="mk-row"><i>${ico("check")}</i><span dir="auto">${esc(x)}</span></div>`).join("")}</div>`}</div>`,
      init: el => { const badge = el.querySelector(".mk-num1"), chips = el.querySelectorAll(".mk-chip"), fo = el.querySelector(".mk-folder"), fn = el.querySelector(".mk-fn"), rows = el.querySelectorAll(".mk-row");
        return lt => { titleTick(el, lt, .3); const b = P(lt, .05, .5, "back"); ST(badge, { transform: `scale(${b})` });
          if (fo) { const f = P(lt, .35, .5, "back"); ST(fo, { opacity: Math.min(1, f * 1.4), transform: `translateX(-50%) scale(${mix(.6, 1, f)})` });
            let inn = 0; chips.forEach((c, i) => { const a = P(lt, at(i) - .3, .3, "out"), g = P(lt, at(i), .5, "in"); if (g >= 1) inn++; ST(c, { opacity: a * (1 - g * g), transform: `translate(${g * (50 - sc[i % 6][0]) * 3}%, ${g * 260}%) scale(${mix(1, .4, g)})` }); });
            const tgt = num || chips.length, frac = chips.length ? Math.min(1, (inn + P(lt, at(Math.min(inn, chips.length - 1)), .5, "in") * (inn < chips.length ? 1 : 0)) / chips.length) : P(lt, .8, Math.max(1, d - 1.6), "out");
            fn.textContent = X.num(Math.round(tgt * frac)); }
          rows.forEach((r, i) => { const p = P(lt, at(i), .45, "out"); ST(r, { opacity: p, transform: `translateX(${-(1 - p) * 30}%)` }); }); }; }
    };
  };
  B.list = (s, X) => {
    const it = s.items.slice(0, 6), d = X.dur, at = i => .45 + i * Math.min(.55, Math.max(.22, (d - 1.6) / Math.max(1, it.length)));
    return {
      cues: it.map((_, i) => [at(i), "swish"]),
      html: titleHTML(s.h, X) + `<div class="mk-body"><div class="mk-rows">${it.map(x => { const [a, b] = splitItem(x); return `<div class="mk-row mk-lrow"><span class="a" dir="auto">${esc(a)}</span>${b ? `<em class="mk-arr">${ico("arrow")}</em><span class="b" dir="auto">${esc(b)}</span>` : ""}</div>`; }).join("")}</div></div>`,
      init: el => { const rs = el.querySelectorAll(".mk-lrow");
        return lt => { titleTick(el, lt); rs.forEach((r, i) => { const p = P(lt, at(i), .5, "out5"), ar = r.querySelector(".mk-arr"); ST(r, { opacity: p, transform: `translateX(${-(1 - p) * 60}%)` }); if (ar) ST(ar, { transform: `scaleX(${P(lt, at(i) + .25, .4, "out")})` }); }); }; }
    };
  };
  B.chat = (s, X) => {
    const ask = s.items[0] || s.sub || "اعمل لي فيديو", rep = s.items[1] || "", tA = .5, tType = Math.min(1.6, ask.length * .05), tRep = tA + tType + .5;
    const cues = []; for (let t = tA; t < tA + tType; t += .12) cues.push([t, "key"]); if (rep) cues.push([tRep + .6, "pop"]);
    return {
      cues,
      html: titleHTML(s.h, X) + `<div class="mk-body"><div class="mk-chat"><div class="mk-bub me" dir="auto"><span class="mk-typ"></span><i class="mk-caret"></i></div>
        <div class="mk-bar"><i class="mk-dot"></i><span class="mk-load"></span></div>${rep ? `<div class="mk-bub you" dir="auto">${words(rep).map(w => `<span class="mk-rw">${esc(w)}</span>`).join(" ")}</div>` : ""}</div></div>`,
      init: el => { const box = el.querySelector(".mk-chat"), typ = el.querySelector(".mk-typ"), car = el.querySelector(".mk-caret"), me = el.querySelector(".me"), dot = el.querySelector(".mk-dot"), load = el.querySelector(".mk-load"), you = el.querySelector(".you"), rws = el.querySelectorAll(".mk-rw"); let lastN = -1;
        return lt => { titleTick(el, lt); const q = P(lt, .1, .5, "back"); ST(box, { opacity: Math.min(1, q * 1.4), transform: `translateY(${(1 - q) * 20}%) scale(${mix(.9, 1, q)})` });
          const n = Math.round([...ask].length * P(lt, tA, tType, "lin")); if (n !== lastN) { lastN = n; typ.textContent = [...ask].slice(0, n).join(""); }
          ST(me, { opacity: lt > tA - .1 ? 1 : 0 }); ST(car, { opacity: (lt < tA + tType + .3 && Math.floor(lt * 3) % 2 === 0) ? 1 : 0 });
          const l = P(lt, tRep - .3, Math.max(.6, X.dur - tRep), "inout"); ST(load, { transform: `scaleX(${l})` }); ST(dot, { transform: `scale(${1 + .25 * Math.sin(lt * 7)})` });
          if (you) { const r = P(lt, tRep + .5, .45, "back"); ST(you, { opacity: Math.min(1, r * 1.5), transform: `scale(${mix(.7, 1, r)})` }); rws.forEach((w, i) => ST(w, { opacity: P(lt, tRep + .6 + i * .07, .25, "out") })); } }; }
    };
  };
  B.phone = (s, X) => {
    const typed = s.value || "", tN = .8, tT = 1.6;
    return {
      cues: [[tN, "pop"]].concat([...typed].map((_, i) => [tT + i * .09, "key"])),
      html: titleHTML(s.h, X) + `<div class="mk-body"><div class="mk-phone"><div class="mk-scr"><div class="mk-notif"><i class="ok">${ico("check")}</i><div><small>${esc(s.items[0] || "رسالة جديدة")}</small><b dir="auto">${esc(s.sub || "")}</b></div><i class="mi">${ico("msg")}</i></div>
        <div class="mk-glow"></div><div class="mk-input"><i>${ico("arrow")}</i><span class="mk-ty" dir="auto"></span><i class="mk-caret"></i></div></div></div></div>`,
      init: el => { const ph = el.querySelector(".mk-phone"), no = el.querySelector(".mk-notif"), ty = el.querySelector(".mk-ty"), car = el.querySelector(".mk-caret"), gl = el.querySelector(".mk-glow"); let lastN = -1;
        return lt => { titleTick(el, lt); const q = P(lt, .1, .7, "out5"); ST(ph, { opacity: Math.min(1, q * 1.3), transform: `translateY(${(1 - q) * 25}%) rotate(${(1 - q) * -4}deg)` });
          const n2 = P(lt, tN, .6, "back"); ST(no, { opacity: Math.min(1, n2 * 1.5), transform: `translateY(${(1 - n2) * -140}%)` });
          const n = Math.round([...typed].length * P(lt, tT, Math.max(.3, typed.length * .09), "lin")); if (n !== lastN) { lastN = n; ty.textContent = [...typed].slice(0, n).join(""); }
          ST(car, { opacity: Math.floor(lt * 3) % 2 ? 0 : 1 }); ST(gl, { transform: `translateY(${Math.sin(lt * 1.2) * 6}%)` }); }; }
    };
  };
  const quoteB = ayah => (s, X) => {
    let txt = s.items.join(" ") || s.h; if (ayah && !/^\s*﴿/.test(txt)) txt = "﴿" + txt.replace(/^\s*[«"]|[»"]\s*$/g, "") + "﴾";
    const w = words(txt), d = X.dur, span = Math.max(1, Math.min(d * .62, w.length * .32)), at = i => .45 + i * span / Math.max(1, w.length);
    return {
      cues: [[.2, "rise"]],
      html: (s.h && s.items.length ? titleHTML(s.h, X, fitSize(s.h, X.u * (X.por ? 6.2 : 4.6), 18)) : "") + `<div class="mk-body"><div class="mk-q${ayah ? " ayah" : ""}"><i class="mk-qm">${ayah ? "" : "❝"}</i>
        <p style="font-size:${fitSize(txt, X.u * (X.por ? (ayah ? 7.4 : 6.2) : (ayah ? 5.2 : 4.6)), ayah ? 60 : 80)}px">${w.map(x => `<span class="mk-qw">${esc(x)}</span>`).join(" ")}</p>
        <span class="mk-pill mk-src" dir="auto">${esc(s.sub || "")}</span></div></div>`,
      init: el => { const q = el.querySelector(".mk-q"), ws = el.querySelectorAll(".mk-qw"), src = el.querySelector(".mk-src"), qm = el.querySelector(".mk-qm");
        return lt => { titleTick(el, lt); const a = P(lt, .1, .5, "out"); ST(q, { opacity: a, transform: `scale(${mix(.94, 1, a)})` }); ST(qm, { transform: `scale(${P(lt, .2, .5, "back")})` });
          ws.forEach((x, i) => { const p = P(lt, at(i), .35, "out"); ST(x, { opacity: mix(.12, 1, p), filter: p < 1 ? `blur(${(1 - p) * 4}px)` : "none" }); });
          const r = P(lt, at(w.length - 1) + .2, .5, "back"); ST(src, { opacity: r, transform: `translateY(${(1 - r) * 30}px)` }); }; }
    };
  };
  B.quote = quoteB(false); B.ayah = quoteB(true);
  B.points = (s, X) => {
    const it = s.items.slice(0, 6), d = X.dur, at = i => .6 + i * Math.max(.35, (d - 1.4) / Math.max(1, it.length));
    return {
      cues: it.map((_, i) => [at(i), "pop"]),
      html: titleHTML(s.h, X) + `<div class="mk-body"><div class="mk-rows mk-pts">${it.map((x, i) => `<div class="mk-row"><i class="n">${X.num(i + 1)}</i><span dir="auto">${esc(x)}</span></div>`).join("")}</div></div>`,
      init: el => { const rs = el.querySelectorAll(".mk-row");
        return lt => { titleTick(el, lt); rs.forEach((r, i) => { const p = P(lt, at(i), .45, "back"); ST(r, { opacity: Math.min(1, p * 1.5), transform: `translateY(${(1 - p) * 40}px) scale(${mix(.9, 1, p)})` }); }); }; }
    };
  };
  B.cta = (s, X) => ({
    cues: [[.3, "rise"], [1.0, "pop"]],
    html: `<div class="mk-mid">${s.icon && isIcon(s.icon) ? ico(s.icon, "mk-ctaic") : ""}<div class="mk-big mk-ctat" style="font-size:${fitSize(s.h, X.u * (X.por ? 9.4 : 6.4), 12)}px">${words(s.h).map(w => `<span class="mk-w">${esc(w)}</span>`).join(" ")}</div>
      <span class="mk-btn" dir="auto">${esc(s.sub || "dawahlibrary.org")}</span>${s.items.length ? `<div class="mk-tags">${s.items.map(x => `<span>${esc(x)}</span>`).join("")}</div>` : ""}</div>`,
    init: el => { const bt = el.querySelector(".mk-btn"), ic = el.querySelector(".mk-ctaic"), tg = el.querySelectorAll(".mk-tags span");
      return lt => { el.querySelectorAll(".mk-ctat .mk-w").forEach((w, i) => { const p = P(lt, .15 + i * .09, .55, "out"); ST(w, { opacity: p, transform: `translateY(${(1 - p) * 40}%)` }); });
        if (ic) ST(ic, { transform: `scale(${P(lt, 0, .6, "back")}) rotate(${Math.sin(lt * 2) * 6}deg)` });
        const b = P(lt, .9, .5, "back"); ST(bt, { opacity: Math.min(1, b * 1.4), transform: `scale(${mix(.6, 1, b) * (1 + .03 * Math.sin(lt * 5))})` });
        tg.forEach((t, i) => ST(t, { opacity: P(lt, 1.3 + i * .12, .4) })); }; }
  });

  // ———— مشاهد الكتب: الغلاف، والصفحة المقروءة، والطباعة الحركية، والسؤال ————
  const isImg = v => /^(https?:|data:|assets\/)/.test(String(v || "").trim());
  B.book = (s, X) => {
    const img = isImg(s.value) ? String(s.value).trim() : "", t = s.h || "", a = s.sub || "";
    return {
      cues: [[.1, "whoosh"], [.9, "rise"]].concat(s.items.map((_, i) => [1.5 + i * .18, "pop"])),
      html: `<div class="mk-body mk-bookb"><div class="mk-bstage"><div class="mk-book"><i class="mk-pages"></i><div class="mk-cover">${img ? `<img src="${esc(img)}" alt="">` : `<div class="mk-gcov"><i class="o1"></i><b>${esc(t)}</b><i class="o2"></i><span>${esc(a)}</span></div>`}<i class="mk-gloss"></i></div></div><i class="mk-bshadow"></i></div>
        <div class="mk-binfo"><b class="mk-bt" style="font-size:${fitSize(t, X.u * (X.por ? 6.4 : 4.6), 18)}px">${esc(t)}</b>${a ? `<span class="mk-ba">${esc(a)}</span>` : ""}${s.items.length ? `<div class="mk-tags">${s.items.map(x => `<span>${esc(x)}</span>`).join("")}</div>` : ""}</div></div>`,
      init: el => { const bk = el.querySelector(".mk-book"), sh = el.querySelector(".mk-bshadow"), gl = el.querySelector(".mk-gloss"), bt = el.querySelector(".mk-bt"), ba = el.querySelector(".mk-ba"), tg = el.querySelectorAll(".mk-tags span");
        return lt => { const p = P(lt, .05, 1.3, "out5"), sw = Math.sin(lt * .9) * 5 * P(lt, 1.2, 1, "inout");
          ST(bk, { opacity: Math.min(1, p * 2), transform: `translateY(${(1 - p) * 30}%) rotateY(${mix(70, -16, p) + sw}deg) rotateX(${mix(12, 4, p)}deg)` });
          ST(sh, { opacity: p * .55, transform: `scaleX(${mix(.4, 1, p)})` }); ST(gl, { transform: `translateX(${mix(-120, 140, P(lt, .8, 1.4, "inout"))}%)` });
          const q = P(lt, .8, .6, "out"); ST(bt, { opacity: q, transform: `translateY(${(1 - q) * 30}px)` }); if (ba) ST(ba, { opacity: P(lt, 1.05, .5) });
          tg.forEach((x, i) => { const r = P(lt, 1.5 + i * .18, .45, "back"); ST(x, { opacity: r, transform: `scale(${mix(.6, 1, r)})` }); }); }; }
    };
  };
  const sentences = t => String(t || "").replace(/\s+/g, " ").trim().split(/(?<=[.،؛:!؟?»])\s+(?=\S)/).reduce((a, x) => { if (a.length && (a[a.length - 1].length < 28 || x.length < 10)) a[a.length - 1] += " " + x; else a.push(x); return a; }, []);
  B.page = (s, X) => {
    const sn = Array.isArray(s.sents) && s.sents.length ? s.sents.map(x => x[1]) : sentences(s.items.join(" ") || s.say), d = X.dur;
    let at; if (Array.isArray(s.sents) && s.sents.length) at = s.sents.map(x => (s.lead || 0) + x[0]);
    else { const a0 = s.lead != null ? s.lead : .4, a1 = s.speech ? a0 + s.speech : d - .5, L = sn.reduce((a, x) => a + x.length, 0) || 1; let t = a0; at = sn.map(x => { const o = t; t += (a1 - a0) * x.length / L; return o; }); }
    const len = sn.join(" ").length, big = X.u * (X.por ? 6.2 : 4.2), fz = Math.max(X.u * (X.por ? 3.4 : 2.5), Math.min(big, big * Math.sqrt(240 / Math.max(1, len))));
    return {
      cues: [[.05, "swish"]],
      html: `<div class="mk-body mk-pageb"><div class="mk-paper"><div class="mk-phd"><span>${esc(s.h || "")}</span><span>${esc(s.sub || "")}</span></div><div class="mk-pwin"><div class="mk-ptx" style="font-size:${fz}px">${sn.map(x => `<span class="mk-sn">${esc(x)}</span>`).join(" ")}</div></div></div></div>`,
      init: el => { const pp = el.querySelector(".mk-paper"), tx = el.querySelector(".mk-ptx"), win = el.querySelector(".mk-pwin"), ss = el.querySelectorAll(".mk-sn"); let lastK = -2, sc = 0;
        return lt => { const q = P(lt, 0, .6, "out5"); ST(pp, { opacity: q, transform: `translateY(${(1 - q) * 12}%) rotate(${(1 - q) * -2}deg)` });
          let k = -1; at.forEach((t, i) => { if (lt >= t) k = i; });
          ss.forEach((x, i) => { const p = i === k ? P(lt, at[i], .5, "out") : i < k ? 1 : 0; x.style.backgroundSize = (i === k ? p * 100 : 0) + "% 100%"; x.style.opacity = i <= k ? 1 : .55; x.classList.toggle("on", i === k); });
          if (k !== lastK) { lastK = k; const c = ss[Math.max(0, k)]; if (c && win) { const h = win.clientHeight, top = c.offsetTop; sc = Math.max(0, Math.min(tx.scrollHeight - h, top - h * .3)); } }
          const cur = parseFloat(tx.dataset.sc || 0), nx = cur + (sc - cur) * Math.min(1, P(lt, (at[k] || 0), .6, "inout") || (k < 0 ? 1 : 0)); tx.style.transform = `translateY(${-nx}px)`; tx.dataset.sc = nx; }; }
    };
  };
  B.kinetic = (s, X) => {
    const tw = capTimes(s, X.dur), lines = []; let cur = [], ln = 0;
    tw.forEach((x, i) => { const w = x.w.replace(/\*/g, ""); if (cur.length && (ln + w.length > (X.por ? 16 : 26))) { lines.push(cur); cur = []; ln = 0; } cur.push(i); ln += w.length + 1; if (/[.،؟?!:؛]$/.test(w)) { lines.push(cur); cur = []; ln = 0; } });
    if (cur.length) lines.push(cur);
    const pages = []; for (let i = 0; i < lines.length; i += 3) pages.push(lines.slice(i, i + 3));
    const emph = new Set(); let on = false; tw.forEach((x, i) => { if (/^\*/.test(x.w)) on = true; if (on) emph.add(i); if (/\*[.،؟?!:؛]?$/.test(x.w)) on = false; });
    const pageAt = pages.map(pg => tw[pg[0][0]].a);
    return {
      cues: pages.map(pg => [Math.max(0, tw[pg[0][0]].a - .05), "swish"]),
      html: `<div class="mk-kin">${pages.map((pg, j) => `<div class="mk-kpg" data-j="${j}">${pg.map(l => `<div class="mk-kl">${l.map(i => `<span class="mk-kw${emph.has(i) ? " em" : ""}" data-i="${i}">${esc(tw[i].w.replace(/\*/g, ""))}</span>`).join(" ")}</div>`).join("")}</div>`).join("")}</div>`,
      init: el => { const pgs = [...el.querySelectorAll(".mk-kpg")], ws = [...el.querySelectorAll(".mk-kw")];
        return lt => { let j = 0; pageAt.forEach((t, i) => { if (lt >= t - .05) j = i; });
          pgs.forEach((g, i) => { const out = i < j ? P(lt, pageAt[j] - .05, .3, "in") : 0; g.style.display = i === j || (i === j - 1 && out < 1) ? "" : "none"; ST(g, { opacity: 1 - out, transform: `translateY(${-out * 40}%)` }); });
          ws.forEach(w => { const i = +w.dataset.i, p = P(lt, tw[i].a - .04, .28, "back"); ST(w, { opacity: Math.min(1, p * 1.6), transform: `translateY(${(1 - p) * 35}%) scale(${mix(1.25, 1, p)})` }); }); }; }
    };
  };
  B.qa = (s, X) => {
    let ch = s.items.map(x => x.trim()), ok = ch.findIndex(x => /^[✓*]/.test(x)); ch = ch.map(x => x.replace(/^[✓*]\s*/, ""));
    const single = ch.length <= 1, tR = Math.max(1.8, X.dur * .6), L = "أبجدهوز";
    return {
      cues: [[.2, "rise"]].concat(ch.map((_, i) => [.6 + i * .15, "pop"]), [[tR, "thud"]]),
      html: `<div class="mk-ttl mk-qt" style="top:${X.por ? 9 : 8}%;font-size:${fitSize(s.h, X.u * (X.por ? 6.6 : 4.8), 22)}px"><i class="mk-qbadge">؟</i> ${words(s.h).map(w => `<span class="mk-w">${esc(w)}</span>`).join(" ")}</div>
        <div class="mk-body">${single ? `<div class="mk-ans"><div class="f">${esc(s.sub || "فكّر قبل الجواب…")}</div><div class="b">${esc(ch[0] || "")}</div></div>` : `<div class="mk-rows mk-ch">${ch.map((x, i) => `<div class="mk-row" data-ok="${i === ok ? 1 : 0}"><i>${L[i] || i + 1}</i><span dir="auto">${esc(x)}</span></div>`).join("")}</div>`}
        <svg class="mk-timer" viewBox="0 0 40 40"><circle cx="20" cy="20" r="16" class="bg"/><circle cx="20" cy="20" r="16" class="fg" pathLength="100"/></svg></div>`,
      init: el => { const rows = el.querySelectorAll(".mk-ch .mk-row"), ans = el.querySelector(".mk-ans"), tm = el.querySelector(".mk-timer"), fg = el.querySelector(".mk-timer .fg");
        return lt => { titleTick(el, lt); const left = 1 - P(lt, .5, tR - .5, "lin"); fg.setAttribute("stroke-dasharray", (left * 100) + " 100"); ST(tm, { opacity: lt < tR + .2 ? 1 : 0 });
          const rv = P(lt, tR, .5, "back");
          rows.forEach((r, i) => { const p = P(lt, .6 + i * .15, .45, "out"), good = r.dataset.ok === "1"; ST(r, { opacity: p * (rv > 0 && !good ? mix(1, .35, rv) : 1), transform: `translateX(${-(1 - p) * 40}%) scale(${good ? mix(1, 1.05, rv) : 1})` }); r.classList.toggle("good", good && rv > 0); });
          if (ans) { const p = P(lt, .3, .5, "back"); ST(ans, { opacity: Math.min(1, p * 1.4), transform: `scale(${mix(.85, 1, p)}) rotateY(${rv * 180}deg)` }); } }; }
    };
  };
  // ———— أنواع مضافة (٦ ديسمبر): خريطة ذهنية، خط زمني، مقابلة، أعمدة — أشكال وخطوط فقط، وكل حركة دالة في الزمن ————
  const BR = ["#ad5d17", "#23784a", "#2765ad", "#b73b37", "#7046b0", "#167a6f", "#86680c", "#a63469"]; // ألوان الفروع (تباين ≥ ٤٫٥ مع الأبيض)
  const numOf = v => { const m = String(v || "").replace(/[٠-٩]/g, d => AR.indexOf(d)).match(/-?[\d.]+/); return m ? +m[0] : 0; };
  B.mindmap = (s, X) => {
    const it = s.items.slice(0, 8).map(splitItem), n = it.length, d = X.dur, gap = Math.min(.6, Math.max(.28, (d - 2) / Math.max(1, n))), at = i => .8 + i * gap;
    // الطولي: عمودان متناوبان حول جذع؛ والأفقي والمربع: توزيع دائري حول المركز
    const pos = it.map((_, i) => { if (X.por) { const rows = Math.ceil(n / 2), r = Math.floor(i / 2); return { x: i % 2 ? 19 : 81, y: rows === 1 ? 50 : 8 + r * (84 / (rows - 1 || 1)), side: i % 2 ? -1 : 1 }; }
      const a = -Math.PI / 2 + i * 2 * Math.PI / n; return { x: 50 + 37 * Math.cos(a) * -1, y: 50 + 35 * Math.sin(a), side: Math.cos(a) <= 0 ? 1 : -1 }; });
    const VW = X.W * .94, VH = X.H * (X.por ? .63 : .70), gx = v => (v * VW / 100).toFixed(1), gy = v => (v * VH / 100).toFixed(1); // إحداثيات بالبكسل لتبقى سماكة الخط وتقطيعه سليمين
    const path = (p) => { const x1 = X.por ? (p.side > 0 ? 63 : 37) : p.x, y1 = p.y, xm = 50 + (x1 - 50) * .5; return `M${gx(50)} ${gy(50)} C ${gx(xm)} ${gy(50)}, ${gx(xm)} ${gy(y1)}, ${gx(x1)} ${gy(y1)}`; };
    return {
      cues: [[.25, "rise"]].concat(it.map((_, i) => [at(i), "pop"])),
      html: titleHTML(s.h && s.sub ? s.sub : "", X) + `<div class="mk-body mk-mmb"><svg class="mk-mml" viewBox="0 0 ${VW.toFixed(0)} ${VH.toFixed(0)}">${it.map((_, i) => `<path d="${path(pos[i])}" pathLength="100" style="stroke:${BR[i % 8]}"/>`).join("")}${X.por ? `<path class="sp" d="M${gx(50)} ${gy(2)} L${gx(50)} ${gy(98)}" pathLength="100"/>` : ""}</svg>
        <div class="mk-mmc">${esc(s.h)}</div>${it.map(([a, b], i) => `<div class="mk-mmn" style="left:${pos[i].x}%;top:${pos[i].y}%;--bc:${BR[i % 8]}"><b><i>${X.num(i + 1)}</i>${esc(a)}</b>${b ? `<small dir="auto">${esc(b)}</small>` : ""}</div>`).join("")}</div>`,
      init: el => { const c = el.querySelector(".mk-mmc"), ns = el.querySelectorAll(".mk-mmn"), ls = el.querySelectorAll(".mk-mml path:not(.sp)"), sp = el.querySelector(".mk-mml .sp");
        return lt => { titleTick(el, lt); const p = P(lt, .2, .6, "back"); ST(c, { opacity: Math.min(1, p * 1.5), transform: `translate(-50%,-50%) scale(${mix(.5, 1, p)})` });
          if (sp) sp.style.strokeDashoffset = 100 - 100 * P(lt, .3, .8, "inout");
          ls.forEach((l, i) => { l.style.strokeDashoffset = 100 - 100 * P(lt, at(i) - .35, .45, "inout"); });
          ns.forEach((m, i) => { const q = P(lt, at(i), .5, "back"); ST(m, { opacity: Math.min(1, q * 1.5), transform: `translate(-50%,-50%) scale(${mix(.4, 1, q)})` }); }); }; }
    };
  };
  B.timeline = (s, X) => {
    const it = s.items.slice(0, 6).map(splitItem), n = it.length, d = X.dur, gap = Math.max(.45, (d - 1.6) / Math.max(1, n)), at = i => .7 + i * gap;
    return {
      cues: it.map((_, i) => [at(i), "pop"]),
      html: titleHTML(s.h, X) + `<div class="mk-body mk-tlb ${X.por ? "v" : "h"}"><i class="mk-tll"><i></i></i>${it.map(([a, b], i) => `<div class="mk-tli" style="${X.por ? `top:${n === 1 ? 45 : 4 + i * ((s.sub ? 76 : 92) / (n - 1))}%` : `left:${n === 1 ? 50 : 6 + i * (88 / (n - 1))}%`}"><i class="dot"></i><b class="yr">${esc(a)}</b>${b ? `<span dir="auto">${esc(b)}</span>` : ""}</div>`).join("")}${s.sub ? `<span class="mk-pill mk-under mk-tls">${esc(s.sub)}</span>` : ""}</div>`,
      init: el => { const ln = el.querySelector(".mk-tll>i"), its = el.querySelectorAll(".mk-tli"), pill = el.querySelector(".mk-tls");
        return lt => { titleTick(el, lt); const g = P(lt, .4, Math.max(.6, at(n - 1) - .2), "inout"); ST(ln, { transform: X.por ? `scaleY(${g})` : `scaleX(${g})` });
          its.forEach((x, i) => { const q = P(lt, at(i), .5, "back"); ST(x, { opacity: Math.min(1, q * 1.5), transform: X.por ? `translate(${(1 - q) * -12}%, -50%)` : `translate(-50%, ${(1 - q) * 30}%)` }); x.classList.toggle("on", lt >= at(i) && (i === n - 1 || lt < at(i + 1))); });
          if (pill) { const q = P(lt, at(n - 1) + .5, .5, "back"); ST(pill, { opacity: q, transform: `scale(${mix(.7, 1, q)})` }); } }; }
    };
  };
  B.versus = (s, X) => {
    const [h1, h2] = splitItem(s.value || "الخطأ | الصواب"), it = s.items.slice(0, 5).map(splitItem), n = it.length, d = X.dur, at = i => 1 + i * Math.min(.9, Math.max(.4, (d - 2) / Math.max(1, n)));
    const tone = t => /خطأ|خاطئ|ممنوع|بدعة|باطل|مذموم/.test(t) ? "bad" : /صواب|صحيح|سنة|مشروع|حق|محمود/.test(t) ? "good" : "";
    return {
      cues: [[.35, "thud"]].concat(it.map((_, i) => [at(i), "swish"])),
      html: titleHTML(s.h, X) + `<div class="mk-body mk-vsb"><div class="mk-vsh"><span class="r ${tone(h1)}">${esc(h1)}</span><i class="mk-vsx"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h15l-4-4M20 16H5l4 4"/></svg></i><span class="l ${tone(h2)}">${esc(h2)}</span></div>
        ${it.map(([a, b]) => `<div class="mk-vsr"><span class="r" dir="auto">${esc(a)}</span><span class="l" dir="auto">${esc(b)}</span></div>`).join("")}${s.sub ? `<span class="mk-pill mk-under mk-vss">${esc(s.sub)}</span>` : ""}</div>`,
      init: el => { const hd = el.querySelectorAll(".mk-vsh span"), vx = el.querySelector(".mk-vsx"), rs = el.querySelectorAll(".mk-vsr"), pill = el.querySelector(".mk-vss");
        return lt => { titleTick(el, lt); hd.forEach((h, i) => { const q = P(lt, .3, .55, "out5"); ST(h, { opacity: q, transform: `translateX(${(1 - q) * (i ? -60 : 60)}%)` }); });
          const v = P(lt, .55, .5, "back"); ST(vx, { transform: `scale(${v}) rotate(${(1 - v) * 180}deg)` });
          rs.forEach((r, i) => { const a = P(lt, at(i), .45, "out5"), b = P(lt, at(i) + .3, .45, "out5"); ST(r.children[0], { opacity: a, transform: `translateX(${(1 - a) * 50}%)` }); ST(r.children[1], { opacity: b, transform: `translateX(${-(1 - b) * 50}%)` }); });
          if (pill) { const q = P(lt, at(n - 1) + .8, .5, "back"); ST(pill, { opacity: q, transform: `scale(${mix(.7, 1, q)})` }); } }; }
    };
  };
  B.bars = (s, X) => {
    const it = s.items.slice(0, 6).map(splitItem).map(([a, b]) => [a, b, numOf(b)]), mx = Math.max(1, ...it.map(x => x[2])), d = X.dur, at = i => .6 + i * Math.min(.45, Math.max(.2, (d - 2) / Math.max(1, it.length)));
    return {
      cues: it.map((_, i) => [at(i), "rise"]),
      html: titleHTML(s.h, X) + `<div class="mk-body mk-brb">${it.map(([a, b], i) => `<div class="mk-br"><span class="lb" dir="auto">${esc(a)}</span><div class="tr"><i style="--w:${(it[i][2] / mx * 100).toFixed(1)}%;background:${BR[i % 8]}"></i></div><b class="v">${esc(b)}</b></div>`).join("")}${s.sub ? `<span class="mk-pill mk-under mk-brs">${esc(s.sub)}</span>` : ""}</div>`,
      init: el => { const rs = el.querySelectorAll(".mk-br"), pill = el.querySelector(".mk-brs");
        return lt => { titleTick(el, lt); rs.forEach((r, i) => { const q = P(lt, at(i), .9, "out5"), f = P(lt, at(i) - .2, .35, "out"), v = it[i][2], dec = /\.\d/.test(String(it[i][1]).replace(/[٠-٩]/g, x => AR.indexOf(x)));
            ST(r, { opacity: f }); ST(r.querySelector("i"), { transform: `scaleX(${q})` }); const num = v * q; r.querySelector(".v").textContent = String(it[i][1]).replace(/[\d٠-٩.]+/, X.num(dec ? num.toFixed(1) : Math.round(num))); });
          if (pill) { const q = P(lt, at(it.length - 1) + .9, .5, "back"); ST(pill, { opacity: q, transform: `scale(${mix(.7, 1, q)})` }); } }; }
    };
  };
  // ———— التعليق المتزامن: الكلمة الجارية بلون التمييز، والسابقة بلون النص، واللاحقة باهتة ————
  function capTimes(s, dur) {
    if (Array.isArray(s.words) && s.words.length) return s.words.map(w => ({ w: w[0], a: w[1], b: w[2] }));
    const ws = words(s.say); if (!ws.length) return [];
    const a0 = s.lead != null ? s.lead : .3, a1 = s.speech ? a0 + s.speech : dur - .35, L = ws.reduce((a, w) => a + w.replace(/[ً-ْ]/g, "").length + 1.2, 0); let t = a0;
    return ws.map(w => { const d = (a1 - a0) * (w.replace(/[ً-ْ]/g, "").length + 1.2) / L, o = { w, a: t, b: t + d }; t += d; return o; });
  }
  function chunks(tw) {
    const out = []; let cur = [];
    tw.forEach((x, i) => { cur.push(i); if (cur.length >= 4 || /[.،,؟?!:؛]$/.test(x.w)) { out.push(cur); cur = []; } });
    if (cur.length) out.push(cur); return out;
  }

  // ———— الأنماط (CSS) ————
  function css(X, fontUrl) {
    const u = X.u, f = FONTS[X.font] || FONTS.cairo;
    const faces = FONTFILES.map(([fam, file, w, r]) => `@font-face{font-family:"${fam}";font-weight:${w};font-display:block;src:url("${fontUrl(file)}") format("woff2")${r ? ";unicode-range:" + r : ""}}`).join("");
    return faces + `
.mk{position:relative;width:${X.W}px;height:${X.H}px;overflow:hidden;direction:rtl;font-family:${f};-webkit-font-smoothing:antialiased;text-rendering:geometricPrecision}
.mk *{box-sizing:border-box}.mk-sc{position:absolute;inset:0;overflow:hidden;will-change:transform,opacity,clip-path}.mk-in{position:absolute;inset:0;transform-origin:50% 45%}
.mk-sc.brand{background:radial-gradient(120% 70% at 50% 0%,rgba(255,255,255,.14),transparent 60%),radial-gradient(circle,rgba(255,255,255,.09) 1.4px,transparent 1.6px) 0 0/${u * 4.2}px ${u * 4.2}px}
.mk-sc.dark{background-image:radial-gradient(90% 60% at 50% 40%,rgba(255,255,255,.06),transparent 70%)}
.mk-sc.light{background-image:linear-gradient(180deg,rgba(255,255,255,.7),transparent 40%)}
.mk-ttl{position:absolute;left:7%;right:7%;text-align:center;font-weight:900;line-height:1.3;letter-spacing:0}
.mk-w{display:inline-block;will-change:transform,opacity}
.mk-body{position:absolute;left:6%;right:6%;top:${X.por ? 24 : 26}%;bottom:${X.por ? 22 : 20}%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:${u * 3}px}
.mk-mid{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:${u * 3}px;padding:0 7% ${X.por ? 18 : 12}%}
.mk-big{font-weight:900;line-height:1.15;text-align:center;white-space:nowrap}.mk-ul{display:block;width:${u * 22}px;height:${u * .9}px;border-radius:${u}px;transform-origin:center}
.mk-pill{display:inline-block;padding:${u * 1.1}px ${u * 3}px;border-radius:${u * 5}px;font-weight:700;font-size:${u * (X.por ? 3.6 : 2.6)}px;box-shadow:0 ${u * .6}px ${u * 2}px rgba(0,0,0,.14)}
.mk-tape{position:absolute;left:-20%;right:-20%;height:${u * 6}px;background:repeating-linear-gradient(-45deg,var(--warn) 0 ${u * 2.6}px,transparent ${u * 2.6}px ${u * 5.2}px);opacity:.95}
.mk-tape.t1{top:${X.por ? 23 : 25}%}.mk-tape.t2{bottom:${X.por ? 27 : 14}%}.mk-hook .mk-ttl{top:${X.por ? 7 : 6}%!important}.mk-hook .mk-body{top:${X.por ? 30 : 34}%;bottom:${X.por ? 33 : 24}%}
.mk-hcard{position:relative;width:${u * (X.por ? 52 : 34)}px;height:${u * (X.por ? 30 : 20)}px;border-radius:${u * 2.4}px;display:grid;place-items:center;overflow:hidden}
.mk-play{display:grid;place-items:center;width:${u * 11}px;height:${u * 11}px;border-radius:50%;border:${u * .5}px solid currentColor}.mk-play svg{width:55%;height:55%}.mk-hic{width:${u * 12}px;height:${u * 12}px}
.mk-cur{position:absolute;top:0;bottom:0;width:${u * .5}px;background:var(--warn)}
.mk-prob{position:relative;width:${u * (X.por ? 78 : 56)}px;height:${u * (X.por ? 62 : 42)}px}
.mk-ring{position:absolute;left:50%;top:50%;width:${u * (X.por ? 34 : 24)}px;height:${u * (X.por ? 34 : 24)}px;margin:-${u * (X.por ? 17 : 12)}px 0 0 -${u * (X.por ? 17 : 12)}px}
.mk-ring circle{fill:none;stroke-width:5}.mk-ring .bg{stroke:rgba(127,127,127,.22)}.mk-ring .fg{stroke-linecap:round}
.mk-rtx{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);text-align:center;font-weight:700;font-size:${u * 3.2}px;display:grid;gap:${u * .6}px;width:${u * 30}px}.mk-dots{font-size:${u * 4.6}px;line-height:1;height:${u * 4}px}
.mk-badge{position:absolute;display:flex;align-items:center;gap:${u * 1.2}px;padding:${u * 1.2}px ${u * 2.2}px;border-radius:${u * 2}px;font-weight:700;font-size:${u * 3}px;white-space:nowrap;box-shadow:0 ${u * .8}px ${u * 2.4}px rgba(0,0,0,.12)}
.mk-bx{width:${u * 3.6}px;height:${u * 3.6}px;padding:${u * .6}px;border-radius:50%;color:#fff;stroke-width:3.4}
.mk-fan{position:relative;display:flex;justify-content:center;align-items:flex-end;height:${u * (X.por ? 34 : 26)}px;width:100%}
.mk-card{width:${u * (X.por ? 21 : 15)}px;height:${u * (X.por ? 28 : 21)}px;margin:0 -${u * 1.2}px;border-radius:${u * 2.2}px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:${u}px;padding:${u * 1.4}px;text-align:center;box-shadow:0 ${u * 1.4}px ${u * 3.6}px rgba(0,0,0,.22);transform-origin:50% 120%}
.mk-card b{font-size:${u * 2.7}px;font-weight:800;word-break:break-word;line-height:1.25;font-family:'MK Cairo',serif}.mk-card small{font-size:${u * 2.3}px;opacity:.7}.mk-cic{width:${u * 7}px;height:${u * 7}px}
.mk-under{margin-top:${u * 2}px}
.mk-cwrap{display:flex;flex-direction:column;align-items:center;width:100%}
.mk-mmb{top:${X.por ? 20 : 18}%;bottom:${X.por ? 17 : 12}%;left:3%;right:3%;display:block}.mk-mml{position:absolute;inset:0;width:100%;height:100%;overflow:visible}.mk-mml path{fill:none;stroke-width:${u * .55}px;stroke-linecap:round;stroke-dasharray:100 100;stroke-dashoffset:100}.mk-mml .sp{stroke:var(--cacc);opacity:.35;stroke-width:${u * .4}px}
.mk-mmc{position:absolute;left:50%;top:50%;max-width:${u * (X.por ? 24 : 26)}px;padding:${u * 2.2}px ${u * 2}px;border-radius:${u * 2.6}px;background:var(--cacc);color:#fff;font-weight:900;font-size:${u * (X.por ? 4.6 : 3.6)}px;line-height:1.35;text-align:center;box-shadow:0 ${u}px ${u * 3}px rgba(0,0,0,.25);z-index:2}
.mk-mmn{position:absolute;width:${u * (X.por ? 33 : 27)}px;border-radius:${u * 1.8}px;background:var(--card);color:var(--cfg);overflow:hidden;box-shadow:0 ${u * .7}px ${u * 2.2}px rgba(0,0,0,.16);border:${u * .3}px solid var(--bc)}
.mk-mmn b{display:flex;gap:${u}px;align-items:center;background:var(--bc);color:#fff;font-weight:800;font-size:${u * (X.por ? 3.3 : 2.5)}px;padding:${u * 1.1}px ${u * 1.6}px;line-height:1.3}.mk-mmn b i{font-style:normal;flex:none;width:${u * 3.6}px;height:${u * 3.6}px;border-radius:50%;background:#fff;color:var(--bc);display:grid;place-items:center;font-size:.8em}
.mk-mmn small{display:block;padding:${u}px ${u * 1.6}px ${u * 1.2}px;font-size:${u * (X.por ? 2.8 : 2.1)}px;line-height:1.45;font-weight:600}
.mk-tlb{display:block}.mk-tll{position:absolute;background:color-mix(in srgb,var(--fg) 18%,transparent);border-radius:${u}px}.mk-tll>i{position:absolute;inset:0;background:var(--acc);border-radius:inherit}
.mk-tlb.v .mk-tll{right:${u * 6}px;top:2%;bottom:2%;width:${u * .8}px}.mk-tlb.v .mk-tll>i{transform-origin:50% 0}.mk-tlb.h .mk-tll{left:3%;right:3%;top:42%;height:${u * .8}px}.mk-tlb.h .mk-tll>i{transform-origin:100% 50%}
.mk-tli{position:absolute;display:flex;flex-direction:column;gap:${u * .4}px}.mk-tlb.v .mk-tli{right:${u * 11}px;left:0;transform:translateY(-50%)}.mk-tlb.h .mk-tli{top:42%;width:${u * 20}px;align-items:center;text-align:center;padding-top:${u * 3}px}
.mk-tli .dot{position:absolute;width:${u * 3}px;height:${u * 3}px;border-radius:50%;background:var(--bgc);border:${u * .7}px solid var(--acc)}.mk-tlb.v .mk-tli .dot{right:-${u * 6.1}px;top:${u * 1}px}.mk-tlb.h .mk-tli .dot{top:-${u * 1.1}px;left:50%;margin-left:-${u * 1.5}px}.mk-tli.on .dot{background:var(--acc);box-shadow:0 0 0 ${u * 1.1}px color-mix(in srgb,var(--acc) 30%,transparent)}
.mk-tli .yr{font-weight:900;font-size:${u * (X.por ? 4.8 : 3.4)}px;color:var(--acc);line-height:1.1}.mk-tli span{font-weight:600;font-size:${u * (X.por ? 3.3 : 2.4)}px;line-height:1.4}.mk-tls{position:absolute;bottom:-${u * 2}px;left:50%;translate:-50% 0}
.mk-vsb{gap:${u * 1.6}px;justify-content:center}.mk-vsh,.mk-vsr{display:grid;grid-template-columns:1fr auto 1fr;gap:${u * 1.4}px;width:100%;align-items:stretch}.mk-vsr{grid-template-columns:1fr 1fr}
.mk-vsh span{border-radius:${u * 1.6}px;padding:${u * 1.2}px;text-align:center;font-weight:900;font-size:${u * (X.por ? 4.6 : 3)}px;background:var(--cacc);color:#fff}.mk-vsh .bad{background:var(--bad)}.mk-vsh .good{background:var(--goodc)}
.mk-vsx svg{width:60%;height:60%}.mk-vsx{font-style:normal;display:grid;place-items:center;width:${u * 7}px;height:${u * 7}px;align-self:center;border-radius:50%;background:var(--fg);color:var(--bgc);font-weight:900;font-size:${u * 3.6}px}
.mk-vsr span{background:var(--card);color:var(--cfg);border-radius:${u * 1.6}px;padding:${u * 1.4}px ${u * 1.8}px;font-weight:700;font-size:${u * (X.por ? 3.9 : 2.6)}px;line-height:1.45;box-shadow:0 ${u * .5}px ${u * 1.6}px rgba(0,0,0,.1);display:flex;align-items:center}
.mk-brb{gap:${u * 2.2}px}.mk-br{display:grid;grid-template-columns:${X.por ? "1fr" : "minmax(0,1.1fr) 3fr auto"};gap:${u * .8}px ${u * 2}px;width:100%;align-items:center}.mk-br .lb{font-weight:800;font-size:${u * (X.por ? 3.4 : 2.6)}px}
.mk-br .tr{height:${u * (X.por ? 4.2 : 3.4)}px;border-radius:${u * 2}px;background:color-mix(in srgb,var(--fg) 14%,transparent);overflow:hidden}.mk-br .tr i{display:block;height:100%;width:var(--w);border-radius:inherit;transform-origin:100% 50%}
.mk-br .v{font-weight:900;font-size:${u * (X.por ? 4.2 : 3)}px;font-variant-numeric:tabular-nums;${X.por ? "justify-self:start;margin-top:-" + u * 0.4 + "px" : ""}}
.mk-cnt{display:flex;flex-direction:column;align-items:center;line-height:1}.mk-num{font-weight:1000;font-size:${u * (X.por ? 30 : 20)}px;font-variant-numeric:tabular-nums;line-height:1}
.mk-rest{font-weight:800;font-size:${u * (X.por ? 9 : 6)}px;opacity:.8}.mk-cnt em{font-style:normal;font-weight:700;font-size:${u * (X.por ? 5 : 3.4)}px;margin-top:${u}px}
.mk-grid{display:grid;gap:${u * 1.8}px;width:100%;max-width:${u * (X.por ? 88 : 150)}px}
.mk-tile{border-radius:${u * 2}px;padding:${u * 2.2}px ${u}px;display:flex;flex-direction:column;align-items:center;gap:${u * 1.2}px;font-weight:700;font-size:${u * (X.por ? 2.9 : 2.2)}px;text-align:center;box-shadow:0 ${u * .8}px ${u * 2.4}px rgba(0,0,0,.14);line-height:1.25}
.mk-tic{width:${u * (X.por ? 6 : 4.4)}px;height:${u * (X.por ? 6 : 4.4)}px}
.mk-step{display:flex;align-items:center;justify-content:center;gap:${u * 1.6}px;flex-wrap:wrap}.mk-num1{display:inline-grid;place-items:center;width:1.15em;height:1.15em;border-radius:50%;font-style:normal;font-size:.72em;color:#fff}
.mk-fold{position:relative;width:100%;height:100%}.mk-chip{position:absolute;padding:${u * .9}px ${u * 2}px;border-radius:${u * 1.4}px;font-weight:700;font-size:${u * 2.6}px;white-space:nowrap;box-shadow:0 ${u * .6}px ${u * 1.8}px rgba(0,0,0,.12);font-family:'MK Cairo',serif}
.mk-folder{position:absolute;left:50%;bottom:4%;width:${u * (X.por ? 40 : 28)}px;display:grid;place-items:center;transform:translateX(-50%)}.mk-folder svg{width:100%;display:block}
.mk-fn{position:absolute;top:44%;font-size:${u * (X.por ? 9 : 6.4)}px;font-weight:900;color:#fff;font-variant-numeric:tabular-nums}.mk-folder small{position:absolute;top:58%;left:20%;font-size:${u * 3}px;color:rgba(255,255,255,.85);font-weight:700}
.mk-rows{display:grid;gap:${u * 1.8}px;width:100%;max-width:${u * (X.por ? 86 : 110)}px}
.mk-row{display:flex;align-items:center;gap:${u * 2}px;padding:${u * 2}px ${u * 2.6}px;border-radius:${u * 2}px;font-weight:700;font-size:${u * (X.por ? 3.6 : 2.7)}px;box-shadow:0 ${u * .6}px ${u * 2}px rgba(0,0,0,.12);line-height:1.4}
.mk-row>i{flex:0 0 auto;display:grid;place-items:center;width:${u * 5}px;height:${u * 5}px;border-radius:50%;font-style:normal;font-weight:900;color:#fff}.mk-row>i svg{width:60%;height:60%;stroke-width:3}
.mk-lrow{justify-content:space-between}.mk-lrow .b{font-family:'MK Cairo',serif;font-weight:800;opacity:.92}.mk-arr{flex:1;display:flex;justify-content:center;height:${u * 3}px;margin:0 ${u}px;transform-origin:left center;opacity:.85}.mk-arr svg{width:${u * 6}px;height:${u * 3}px;display:block;stroke-width:2.4}
.mk-chat{width:${u * (X.por ? 74 : 56)}px;border-radius:${u * 3}px;padding:${u * 3}px;display:grid;gap:${u * 2}px;box-shadow:0 ${u * 1.4}px ${u * 4}px rgba(0,0,0,.12)}
.mk-bub{justify-self:start;max-width:90%;padding:${u * 1.6}px ${u * 2.6}px;border-radius:${u * 2.4}px;font-weight:700;font-size:${u * (X.por ? 3.8 : 2.8)}px;line-height:1.45;min-height:1.45em}.mk-bub.you{justify-self:end}
.mk-caret{display:inline-block;width:${u * .35}px;height:1.1em;vertical-align:-.15em;margin-inline-start:${u * .3}px;background:currentColor}
.mk-bar{display:flex;align-items:center;gap:${u * 1.6}px;height:${u * 6}px;border-radius:${u * 3}px;padding:0 ${u * 1.6}px;background:rgba(127,127,127,.12)}.mk-dot{width:${u * 2.6}px;height:${u * 2.6}px;border-radius:50%;flex:0 0 auto}
.mk-load{flex:1;height:${u * .8}px;border-radius:${u}px;transform-origin:right center}
.mk-phone{width:${u * (X.por ? 44 : 26)}px;height:${u * (X.por ? 70 : 42)}px;border-radius:${u * 5}px;border:${u * 1.2}px solid #15161a;background:#15161a;box-shadow:0 ${u * 2}px ${u * 5}px rgba(0,0,0,.22);overflow:hidden}
.mk-scr{position:relative;width:100%;height:100%;border-radius:${u * 3.8}px;overflow:hidden;background:#fff}
.mk-glow{position:absolute;left:8%;right:8%;top:22%;bottom:18%;border-radius:${u * 2}px}
.mk-notif{position:absolute;top:4%;left:5%;right:5%;z-index:2;display:flex;align-items:center;gap:${u * 1.2}px;padding:${u * 1.2}px ${u * 1.4}px;border-radius:${u * 1.8}px;background:#fff;box-shadow:0 ${u * .8}px ${u * 2.4}px rgba(0,0,0,.16);color:#111}
.mk-notif>div{flex:1;display:grid;line-height:1.3}.mk-notif small{font-size:${u * 1.9}px;opacity:.6}.mk-notif b{font-size:${u * 2.4}px}.mk-notif i{display:grid;place-items:center;width:${u * 4.4}px;height:${u * 4.4}px;border-radius:${u}px;color:#fff;flex:0 0 auto}.mk-notif i svg{width:62%;height:62%}.mk-notif i.ok{border-radius:50%}
.mk-input{position:absolute;bottom:4%;left:6%;right:6%;height:${u * 5.4}px;border-radius:${u * 3}px;background:#fff;box-shadow:0 0 0 ${u * .3}px rgba(0,0,0,.08);display:flex;align-items:center;gap:${u}px;padding:0 ${u * 1.2}px;color:#111;font-weight:800;font-size:${u * 2.6}px}
.mk-input i:first-child{display:grid;place-items:center;width:${u * 3.6}px;height:${u * 3.6}px;border-radius:50%;color:#fff}.mk-input i:first-child svg{width:60%;height:60%}.mk-ty{flex:1;text-align:start}
.mk-q{position:relative;display:flex;flex-direction:column;align-items:center;gap:${u * 2.4}px;padding:${u * 4}px ${u * 3.4}px ${u * 3}px;border-radius:${u * 3}px;max-width:${u * (X.por ? 90 : 130)}px;box-shadow:0 ${u}px ${u * 3}px rgba(0,0,0,.1)}
.mk-q p{margin:0;text-align:center;line-height:1.85;font-family:${FONTS.naskh};font-weight:700}.mk-q.ayah p{font-family:${FONTS.amiri};line-height:2}.mk-qw{display:inline-block}
.mk-qm{position:absolute;top:-${u * 4.6}px;font-style:normal;font-size:${u * 12}px;line-height:1;font-family:${FONTS.amiri}}.mk-q.ayah .mk-qm{display:none}
.mk-q.ayah{box-shadow:none;border:${u * .3}px solid var(--acc);outline:${u * .3}px solid var(--acc);outline-offset:${u * 1}px;background:transparent}
.mk-src{font-size:${u * (X.por ? 2.8 : 2.1)}px}
.mk-btn{display:inline-block;padding:${u * 2}px ${u * 5}px;border-radius:${u * 6}px;font-weight:900;font-size:${u * (X.por ? 4.4 : 3.2)}px;box-shadow:0 ${u * 1.2}px ${u * 3}px rgba(0,0,0,.22);font-family:'MK Cairo',serif}
.mk-ctaic{width:${u * 14}px;height:${u * 14}px}.mk-tags{display:flex;flex-wrap:wrap;justify-content:center;gap:${u * 1.2}px}.mk-tags span{padding:${u * .8}px ${u * 2}px;border-radius:${u * 3}px;font-weight:700;font-size:${u * 2.6}px;border:${u * .25}px solid currentColor;opacity:.85}
.mk-cap{position:absolute;left:5%;right:5%;bottom:${X.por ? 11 : 7}%;display:flex;justify-content:center;pointer-events:none;z-index:5}
.mk-capi{display:inline-flex;flex-wrap:wrap;justify-content:center;gap:0 ${u * 1.1}px;max-width:100%;padding:${u * 1.1}px ${u * 2.8}px;border-radius:${u * 1.6}px;background:#fff;box-shadow:0 ${u * .8}px ${u * 3}px rgba(0,0,0,.18);font-weight:800;font-size:${u * (X.por ? 4.1 : 2.9)}px;line-height:1.55;color:#111318}
.mk-capi b{font-weight:800;color:#b5b9c2}.mk-capi b.p{color:#111318}.mk-capi b.c{color:var(--capacc)}
.mk-prog{position:absolute;top:${X.por ? 2.4 : 3}%;right:6%;height:${u * .5}px;border-radius:${u}px;z-index:6;transform-origin:right center}
.mk-brand{position:absolute;bottom:${X.por ? 4.2 : 3}%;left:0;right:0;text-align:center;font-family:'MK Cairo',sans-serif;font-weight:700;font-size:${u * (X.por ? 2.2 : 1.7)}px;letter-spacing:.04em;opacity:.55;z-index:6;direction:ltr}
.mk-bookb{flex-direction:column;gap:${u * 3.4}px}.mk-bstage{position:relative;perspective:${u * 220}px;display:grid;place-items:center}
.mk-book{position:relative;width:${u * (X.por ? 38 : 24)}px;height:${u * (X.por ? 53 : 33.5)}px;transform-style:preserve-3d}
.mk-cover{position:absolute;inset:0;border-radius:${u * .5}px ${u * 1.3}px ${u * 1.3}px ${u * .5}px;overflow:hidden;background:#ddd;box-shadow:0 ${u * 2}px ${u * 5}px rgba(0,0,0,.45),inset ${-u * 1.4}px 0 ${u * 1.6}px rgba(0,0,0,.28)}
.mk-cover img{width:100%;height:100%;object-fit:cover;display:block}.mk-gloss{position:absolute;top:-20%;bottom:-20%;width:45%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.32),transparent)}
.mk-pages{position:absolute;top:1.5%;bottom:1.5%;left:${-u * 2.2}px;width:${u * 2.6}px;border-radius:${u * .6}px 0 0 ${u * .6}px;background:repeating-linear-gradient(90deg,#f6f1e4 0 ${u * .22}px,#d8cfb9 ${u * .22}px ${u * .36}px)}
.mk-bshadow{position:absolute;bottom:${-u * 4}px;left:10%;width:80%;height:${u * 3}px;border-radius:50%;background:radial-gradient(rgba(0,0,0,.55),transparent 70%)}
.mk-gcov{position:absolute;inset:${u * 1.6}px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:${u * 2.2}px;padding:${u * 3}px;text-align:center;border:${u * .7}px double currentColor}
.mk-gcov b{font-family:${FONTS.amiri};font-weight:700;font-size:${u * (X.por ? 5 : 3.4)}px;line-height:1.45}.mk-gcov span{font-size:${u * (X.por ? 2.6 : 1.9)}px;font-weight:700;opacity:.9}.mk-gcov i{display:block;width:55%;height:${u * .35}px;background:currentColor;opacity:.7}
.mk-binfo{display:flex;flex-direction:column;align-items:center;gap:${u * 1.2}px;text-align:center}.mk-bt{font-weight:900;line-height:1.3}.mk-ba{font-size:${u * (X.por ? 3.3 : 2.4)}px;font-weight:700}
.mk-pageb{top:${X.por ? 8 : 7}%;bottom:${X.por ? 9 : 8}%}
.mk-paper{position:relative;display:flex;flex-direction:column;width:100%;max-width:${u * (X.por ? 92 : 150)}px;height:100%;padding:${u * 3.6}px ${u * 4.4}px;border-radius:${u}px;background:#fffdf6;color:#2b2416;box-shadow:0 ${u * 1.6}px ${u * 4}px rgba(0,0,0,.22)}
.mk-phd{display:flex;justify-content:space-between;gap:${u * 2}px;font-family:${FONTS.amiri};font-size:${u * (X.por ? 2.6 : 2)}px;color:#8a7a5a;border-bottom:${u * .2}px solid #e3d8bd;padding-bottom:${u}px;margin-bottom:${u * 2}px}
.mk-pwin{flex:1;overflow:hidden;position:relative}.mk-ptx{font-family:${FONTS.naskh};font-weight:500;line-height:2.1;text-align:justify;will-change:transform}
.mk-sn{background:linear-gradient(var(--mark),var(--mark)) no-repeat right/0% 100%;border-radius:${u * .6}px;padding:0 ${u * .2}px;-webkit-box-decoration-break:clone;box-decoration-break:clone}.mk-sn.on{color:#14100a}
.mk-kin{position:absolute;inset:0 7% ${X.por ? 10 : 8}%;display:grid;place-items:center}.mk-kpg{grid-area:1/1;display:flex;flex-direction:column;align-items:center;gap:${u}px}
.mk-kl{font-weight:900;font-size:${u * (X.por ? 9.6 : 6.6)}px;line-height:1.35;text-align:center;white-space:nowrap}.mk-kw{display:inline-block}
.mk-qt{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:${u * 1.4}px}.mk-qbadge{display:inline-grid;place-items:center;width:1.15em;height:1.15em;border-radius:50%;font-style:normal;color:#fff;font-size:.8em}
.mk-row.good{background:var(--good)!important;color:#fff!important}.mk-row.good>i{background:rgba(255,255,255,.25)!important}
.mk-ans{position:relative;width:${u * (X.por ? 76 : 58)}px;height:${u * (X.por ? 32 : 22)}px;transform-style:preserve-3d}
.mk-ans>div{position:absolute;inset:0;display:grid;place-items:center;padding:${u * 3}px;border-radius:${u * 3}px;text-align:center;font-weight:800;font-size:${u * (X.por ? 4.2 : 3)}px;line-height:1.5;backface-visibility:hidden;box-shadow:0 ${u * 1.2}px ${u * 3.4}px rgba(0,0,0,.16)}.mk-ans .b{transform:rotateY(180deg)}
.mk-timer{width:${u * 9}px;height:${u * 9}px;margin-top:${u * 2}px}.mk-timer circle{fill:none;stroke-width:4}.mk-timer .bg{stroke:rgba(127,127,127,.25)}.mk-timer .fg{stroke-linecap:round;transform:rotate(-90deg);transform-origin:center}
.mk-deco{position:absolute;inset:0;pointer-events:none;overflow:hidden}
/* ——— تراثي ——— */
.sk-turath .mk-sc.light{background-image:radial-gradient(ellipse at 50% 45%,rgba(255,255,255,.45),rgba(120,80,20,.16) 100%),repeating-radial-gradient(circle at 30% 20%,rgba(120,80,20,.025) 0 2px,transparent 2px 5px)}
.sk-turath .mk-sc.brand,.sk-turath .mk-sc.dark{background-image:radial-gradient(ellipse at 50% 40%,rgba(255,255,255,.08),rgba(0,0,0,.35) 100%),repeating-conic-gradient(from 22.5deg at 50% 50%,rgba(255,255,255,.035) 0 12.5%,transparent 0 25%);background-size:auto,${u * 16}px ${u * 16}px}
.sk-turath .mk-ttl,.sk-turath .mk-big,.sk-turath .mk-bt,.sk-turath .mk-kl{font-family:${FONTS.amiri};font-weight:700}
.sk-turath .mk-card,.sk-turath .mk-tile,.sk-turath .mk-row,.sk-turath .mk-badge,.sk-turath .mk-chip,.sk-turath .mk-q,.sk-turath .mk-chat,.sk-turath .mk-hcard,.sk-turath .mk-ans>div{border-radius:${u * .5}px!important;box-shadow:none!important;border:${u * .25}px solid var(--acc);outline:${u * .12}px solid var(--acc);outline-offset:${-u * .9}px}
.sk-turath .mk-pill,.sk-turath .mk-btn{border-radius:${u * .5}px;box-shadow:none;border:${u * .25}px solid var(--acc)}
.sk-turath .mk-deco .fr{position:absolute;inset:2.6%;border:${u * .8}px double var(--acc);opacity:.75}.sk-turath .mk-deco b{position:absolute;font-size:${u * 5}px;line-height:1;color:var(--acc);font-family:${FONTS.amiri}}
.sk-turath .mk-deco .c1{top:1.2%;right:1.6%}.sk-turath .mk-deco .c2{top:1.2%;left:1.6%}.sk-turath .mk-deco .c3{bottom:1.2%;right:1.6%}.sk-turath .mk-deco .c4{bottom:1.2%;left:1.6%}
.sk-turath .mk-capi{background:#f5ead0;color:#3b2a14;font-family:${FONTS.amiri};font-weight:700;border:${u * .25}px solid #b08d4a;border-radius:${u * .5}px}.sk-turath .mk-capi b{color:#a8977a}.sk-turath .mk-capi b.p{color:#3b2a14}
/* ——— سينمائي ——— */
.sk-cinema .mk-sc{background:radial-gradient(75% 55% at var(--lx,50%) 38%,var(--bgc) 0%,transparent 72%),linear-gradient(180deg,#0b0c10,#040405)!important;background-color:#050507!important}
.sk-cinema .mk-ttl,.sk-cinema .mk-big,.sk-cinema .mk-kl{text-shadow:0 0 ${u * 3}px rgba(255,255,255,.28),0 ${u * .4}px ${u * 1.4}px rgba(0,0,0,.6)}
.sk-cinema .mk-card,.sk-cinema .mk-tile,.sk-cinema .mk-row,.sk-cinema .mk-badge,.sk-cinema .mk-chip,.sk-cinema .mk-q,.sk-cinema .mk-chat,.sk-cinema .mk-hcard,.sk-cinema .mk-ans>div{background:rgba(255,255,255,.07)!important;color:#fff!important;border:1px solid rgba(255,255,255,.2);box-shadow:0 ${u}px ${u * 4}px rgba(0,0,0,.5)!important;backdrop-filter:blur(${u}px)}
.sk-cinema .mk-card b,.sk-cinema .mk-tic,.sk-cinema .mk-cic,.sk-cinema .mk-qm{color:var(--acc)!important}
.sk-cinema .mk-deco .lb{position:absolute;left:0;right:0;height:${X.por ? 5 : 7}%;background:#000;z-index:8}.sk-cinema .mk-deco .t{top:0}.sk-cinema .mk-deco .b{bottom:0}
.sk-cinema .mk-deco .sweep{position:absolute;top:-30%;bottom:-30%;width:35%;background:linear-gradient(100deg,transparent,rgba(255,240,210,.07),transparent);transform:rotate(12deg)}
.sk-cinema .mk-deco .grain{position:absolute;inset:0;opacity:.07;background:repeating-radial-gradient(circle at 17% 31%,#fff 0 1px,transparent 1px 3px),repeating-radial-gradient(circle at 71% 63%,#fff 0 1px,transparent 1px 4px)}
.sk-cinema .mk-capi{background:transparent;box-shadow:none;color:#fff;text-shadow:0 ${u * .3}px ${u * 1.6}px #000;font-size:${u * (X.por ? 4.8 : 3.4)}px}.sk-cinema .mk-capi b{color:rgba(255,255,255,.42)}.sk-cinema .mk-capi b.p{color:#fff}
.sk-cinema .mk-prog{top:${X.por ? 6 : 8.5}%}.sk-cinema .mk-brand{bottom:${X.por ? 6 : 8.5}%}
/* ——— تحريري ——— */
.sk-editorial .mk-sc.light,.sk-editorial .mk-sc.dark,.sk-editorial .mk-sc.brand{background-image:linear-gradient(rgba(127,127,127,.09) 1px,transparent 1px),linear-gradient(90deg,rgba(127,127,127,.09) 1px,transparent 1px);background-size:${u * 8}px ${u * 8}px}
.sk-editorial .mk-ttl,.sk-editorial .mk-big{font-weight:1000;letter-spacing:0}.sk-editorial .mk-ttl:after{content:"";display:block;width:${u * 14}px;height:${u * 1}px;margin:${u * 1.6}px auto 0;background:var(--acc)}
.sk-editorial .mk-card,.sk-editorial .mk-tile,.sk-editorial .mk-row,.sk-editorial .mk-badge,.sk-editorial .mk-chip,.sk-editorial .mk-q,.sk-editorial .mk-chat,.sk-editorial .mk-hcard,.sk-editorial .mk-pill,.sk-editorial .mk-btn,.sk-editorial .mk-ans>div{border-radius:0!important;box-shadow:${u * .8}px ${u * .8}px 0 currentColor!important;border:${u * .3}px solid currentColor}
.sk-editorial .mk-num{font-size:${u * (X.por ? 36 : 24)}px}
.sk-editorial .mk-deco .rule{position:absolute;top:${X.por ? 5.2 : 6.5}%;left:6%;right:6%;height:${u * .3}px;background:currentColor;opacity:.8}.sk-editorial .mk-deco span{position:absolute;top:${X.por ? 3.4 : 3.5}%;font-weight:800;font-size:${u * 1.9}px;opacity:.8;font-family:'MK Cairo',sans-serif}.sk-editorial .mk-deco .lab{right:6%}.sk-editorial .mk-deco .no{left:6%}
.sk-editorial .mk-capi{background:#111;color:#fff;border-radius:0;box-shadow:${u * .6}px ${u * .6}px 0 rgba(0,0,0,.25)}.sk-editorial .mk-capi b{color:rgba(255,255,255,.5)}.sk-editorial .mk-capi b.p{color:#fff}.sk-editorial .mk-capi b.c{color:#111;background:#ffd60a;padding:0 ${u * .4}px}
.sk-editorial .mk-prog{display:none}
/* ——— زجاجي ——— */
.sk-glass .mk-sc{background:#0c0f1a!important}.sk-glass .mk-deco i{position:absolute;border-radius:50%;filter:blur(${u * 9}px);opacity:.75}
.sk-glass .mk-deco .m1{width:70%;height:45%;top:5%;right:-10%;background:var(--g1)}.sk-glass .mk-deco .m2{width:65%;height:40%;bottom:8%;left:-12%;background:var(--g2)}.sk-glass .mk-deco .m3{width:45%;height:30%;top:40%;left:30%;background:var(--g3);opacity:.45}
.sk-glass .mk-card,.sk-glass .mk-tile,.sk-glass .mk-row,.sk-glass .mk-badge,.sk-glass .mk-chip,.sk-glass .mk-q,.sk-glass .mk-chat,.sk-glass .mk-hcard,.sk-glass .mk-pill,.sk-glass .mk-btn,.sk-glass .mk-ans>div{background:rgba(255,255,255,.13)!important;color:#fff!important;border:1px solid rgba(255,255,255,.32);box-shadow:0 ${u}px ${u * 4}px rgba(0,0,0,.25)!important;backdrop-filter:blur(${u * 2.4}px)}
.sk-glass .mk-card b,.sk-glass .mk-tic,.sk-glass .mk-cic,.sk-glass .mk-lrow .b,.sk-glass .mk-chip{color:#fff!important}
.sk-glass .mk-capi{background:rgba(255,255,255,.16);color:#fff;border:1px solid rgba(255,255,255,.35);backdrop-filter:blur(${u * 2}px)}.sk-glass .mk-capi b{color:rgba(255,255,255,.5)}.sk-glass .mk-capi b.p{color:#fff}`;
  }
  // تلوين المشهد بحسب نغمته (يُكتب في عناصره مباشرة فلا يتوقف على ترتيب CSS)
  function paint(el, C, S, glow) {
    el.style.backgroundColor = C.bg; el.style.color = C.fg; el.style.setProperty("--bgc", glow || C.bg); el.style.setProperty("--good", S.good); el.style.setProperty("--mark", S.warn + "66");
    el.style.setProperty("--acc", C.acc); el.style.setProperty("--warn", S.warn);
    el.style.setProperty("--card", C.card); el.style.setProperty("--cfg", C.cfg); el.style.setProperty("--cacc", C.cacc); el.style.setProperty("--fg", C.fg); el.style.setProperty("--sub", C.sub); el.style.setProperty("--bad", S.bad); el.style.setProperty("--goodc", S.good);
    el.querySelectorAll(".mk-ttl").forEach(x => x.style.color = C.fg);
    el.querySelectorAll(".mk-ul,.mk-load").forEach(x => x.style.background = C.acc);
    el.querySelectorAll(".mk-dot").forEach(x => x.style.background = C.cacc);
    el.querySelectorAll(".mk-pill").forEach(x => { x.style.background = C.card; x.style.color = C.cacc; });
    el.querySelectorAll(".mk-hcard").forEach(x => { x.style.background = C.card; x.style.color = C.fg; });
    el.querySelectorAll(".mk-badge,.mk-card,.mk-tile,.mk-chip,.mk-row,.mk-chat,.mk-q").forEach(x => { x.style.background = C.card; x.style.color = C.cfg; });
    el.querySelectorAll(".mk-q.ayah").forEach(x => { x.style.background = "transparent"; x.style.color = C.fg; });
    el.querySelectorAll(".mk-card b,.mk-tic,.mk-cic,.mk-chip,.mk-qm,.mk-lrow .b,.mk-arr").forEach(x => x.style.color = C.cacc);
    el.querySelectorAll(".mk-bx").forEach(x => x.style.background = S.bad);
    el.querySelectorAll(".mk-ring .fg").forEach(x => x.style.stroke = C.cacc);
    el.querySelectorAll(".mk-num1,.mk-row>i,.mk-input i:first-child,.mk-notif i.mi").forEach(x => x.style.background = C.cacc);
    el.querySelectorAll(".mk-notif i.ok").forEach(x => x.style.background = S.good);
    el.querySelectorAll(".mk-bub.me").forEach(x => { x.style.background = C.cacc; x.style.color = "#fff"; });
    el.querySelectorAll(".mk-bub.you").forEach(x => { x.style.background = "rgba(127,127,127,.14)"; x.style.color = C.cfg; });
    el.querySelectorAll(".mk-glow").forEach(x => x.style.background = `linear-gradient(180deg,${C.cacc}22,${C.cacc})`);
    el.querySelectorAll(".mk-folder .fb").forEach(x => x.style.fill = C.cacc); el.querySelectorAll(".mk-folder .ff").forEach(x => { x.style.fill = C.cacc; x.style.filter = "brightness(1.18)"; });
    el.querySelectorAll(".mk-btn").forEach(x => { x.style.background = C.card; x.style.color = C.cacc; });
    el.querySelectorAll(".mk-ctaic").forEach(x => x.style.color = C.acc);
    el.querySelectorAll(".mk-gcov").forEach(x => { x.style.color = S.warn; x.parentNode.style.background = S.brand.bg; x.querySelectorAll("b,span").forEach(y => y.style.color = "#fff"); });
    el.querySelectorAll(".mk-bt").forEach(x => x.style.color = C.fg); el.querySelectorAll(".mk-ba").forEach(x => x.style.color = C.sub);
    el.querySelectorAll(".mk-kw").forEach(x => x.style.color = C.fg); el.querySelectorAll(".mk-kw.em").forEach(x => x.style.color = C.acc === C.fg ? S.warn : C.acc);
    el.querySelectorAll(".mk-qbadge,.mk-ans .f").forEach(x => { x.style.background = C.cacc; x.style.color = "#fff"; });
    el.querySelectorAll(".mk-ans .b").forEach(x => { x.style.background = S.good; x.style.color = "#fff"; });
    el.querySelectorAll(".mk-timer .fg").forEach(x => x.style.stroke = C.cacc);
  }
  // زخارف الأسلوب البصري لكل مشهد، وحركتها في الزمن
  function deco(skin, k, brandText) {
    if (skin === "turath") return '<i class="fr"></i><b class="c1">۞</b><b class="c2">۞</b><b class="c3">۞</b><b class="c4">۞</b>';
    if (skin === "cinema") return '<i class="sweep"></i><i class="grain"></i><i class="lb t"></i><i class="lb b"></i>';
    if (skin === "editorial") return `<i class="rule"></i><span class="lab">${esc(brandText)}</span><span class="no">${String(k + 1).padStart(2, "0")}</span>`;
    if (skin === "glass") return '<i class="m1"></i><i class="m2"></i><i class="m3"></i>';
    return "";
  }
  function skinTick(skin, it, lt) {
    const d = it.deco; if (!d) return;
    if (skin === "cinema") { const sw = d.querySelector(".sweep"); if (sw) sw.style.left = (-40 + ((lt * 18 + it.k * 37) % 160)) + "%"; it.el.style.setProperty("--lx", (50 + 18 * Math.sin(lt * .5 + it.k)) + "%"); }
    if (skin === "glass") d.querySelectorAll("i").forEach((b, i) => { b.style.transform = `translate(${Math.sin(lt * (.5 + i * .17) + i * 2) * 9}%, ${Math.cos(lt * (.4 + i * .13) + i) * 7}%) scale(${1 + .08 * Math.sin(lt * .7 + i)})`; });
  }

  // ———— التركيب: مشاهد متتابعة، انتقال داخل أول كل مشهد، شريط تقدم وتعليق وعلامة ————
  function mount(host, spec, opt) {
    opt = opt || {};
    const [W, H] = SIZES[spec.aspect] || SIZES["9:16"], por = H >= W, S = STYLES[spec.style] || STYLES.azraq;
    const digits = spec.digits || "ar", X0 = { W, H, por, u: Math.min(W, H) / 100, font: spec.font || S.font, num: n => digits === "en" ? String(n) : String(n).replace(/\d/g, d => AR[d]) };
    const scenes = (spec.scenes || []).map(s => Object.assign({ items: [], say: "" }, s));
    let stepN = 0; scenes.forEach(s => { if (s.kind === "step") s.n = s.n || ++stepN; });
    const fontUrl = opt.fontUrl || (f => (opt.fontBase || "assets/fonts/") + f);
    const skin = SKINS[spec.skin] ? spec.skin : "modern", SK = SKINS[skin];
    const root = (host.ownerDocument || document).createElement("div"); root.className = "mk sk-" + skin;
    const st = (host.ownerDocument || document).createElement("style"); st.textContent = css(X0, fontUrl); root.appendChild(st);
    root.style.setProperty("--capacc", SK.dark ? S.dark.acc : skin === "turath" ? S.light.cacc : S.light.acc); root.style.setProperty("--warn", S.warn);
    root.style.setProperty("--g1", S.brand.bg); root.style.setProperty("--g2", S.dark.acc); root.style.setProperty("--g3", S.warn);
    let t0 = 0; const cues = [], items = scenes.map((s, k) => {
      const dur = durOf(s), tone = s.tone || (KINDS[s.kind] || KINDS.points).tone, C = SK.dark ? S.dark : (S[tone] || S.light), X = Object.assign({ dur, C, S }, X0);
      const b = (B[s.kind] || B.points)(s, X), el = (host.ownerDocument || document).createElement("div"); el.className = "mk-sc " + tone;
      const dh = deco(skin, k, spec.brandText || "dawahlibrary.org"); let dEl = null;
      if (dh) { dEl = (host.ownerDocument || document).createElement("div"); dEl.className = "mk-deco"; dEl.innerHTML = dh; el.appendChild(dEl); }
      const inner = (host.ownerDocument || document).createElement("div"); inner.className = "mk-in"; inner.innerHTML = b.html; el.appendChild(inner); root.appendChild(el); paint(el, C, S, tone === "light" ? S.brand.bg : (S[tone] || S.light).bg);
      if (dEl && skin === "cinema") dEl.querySelectorAll(".lb").forEach(x => el.appendChild(x));
      const tick = b.init(el), tw = (KINDS[s.kind] || {}).nocap ? [] : capTimes(s, dur), it = { s, C, k, deco: dEl, t0, dur, el, inner, tick, tw, ch: chunks(tw), tr: s.tr || TRANS[k % TRANS.length], lastCh: -2, lastW: -2 };
      if (k > 0) cues.push({ t: +(t0 + .02).toFixed(3), k: "whoosh" });
      (b.cues || []).forEach(([t, kk]) => { if (t < dur) cues.push({ t: +(t0 + t).toFixed(3), k: kk }); });
      t0 += dur; return it;
    });
    const total = t0;
    const cap = (host.ownerDocument || document).createElement("div"); cap.className = "mk-cap"; cap.innerHTML = '<span class="mk-capi"></span>'; root.appendChild(cap);
    const capi = cap.firstChild;
    const prog = (host.ownerDocument || document).createElement("i"); prog.className = "mk-prog"; root.appendChild(prog);
    const brand = (host.ownerDocument || document).createElement("div"); brand.className = "mk-brand"; brand.textContent = spec.brand === false ? "" : (spec.brandText || "dawahlibrary.org"); root.appendChild(brand);
    host.appendChild(root);
    let capKey = "";
    function trIn(it, p) { // دخول المشهد الجديد
      const e = it.el.style; e.opacity = 1; e.clipPath = "none"; e.filter = "none"; e.transform = "none";
      if (p >= 1) return;
      if (it.tr === "slide") e.transform = `translateX(${-(1 - E.out5(p)) * 100}%)`;
      else if (it.tr === "zoom") { e.transform = `scale(${mix(1.18, 1, E.out(p))})`; e.opacity = E.out(p); }
      else if (it.tr === "wipe") e.clipPath = `circle(${E.inout(p) * 120}% at 50% 50%)`;
      else if (it.tr === "blur") { e.opacity = E.out(p); e.filter = `blur(${(1 - p) * 24}px)`; }
      else if (it.tr === "rise") e.transform = `translateY(${(1 - E.out5(p)) * 100}%)`;
    }
    function trOut(it, p, kind) { // خروج المشهد السابق
      const e = it.el.style; e.clipPath = "none"; e.filter = "none"; e.opacity = 1;
      if (kind === "slide") e.transform = `translateX(${E.out5(p) * 40}%)`;
      else if (kind === "zoom") e.transform = `scale(${mix(1, .9, E.out(p))})`;
      else if (kind === "rise") e.transform = `translateY(${-E.out5(p) * 30}%)`;
      else e.transform = "none";
    }
    function seek(t) {
      t = Math.max(0, Math.min(total - 1e-3, t));
      let k = items.findIndex(it => t < it.t0 + it.dur); if (k < 0) k = items.length - 1;
      const cur = items[k], lt = t - cur.t0;
      items.forEach((it, i) => { if (i !== k && !(i === k - 1 && lt < TR)) it.el.style.display = "none"; });
      cur.el.style.display = ""; cur.el.style.zIndex = 2; trIn(cur, k ? lt / TR : 1);
      if (k > 0 && lt < TR) { const pv = items[k - 1]; pv.el.style.display = ""; pv.el.style.zIndex = 1; pv.tick(pv.dur); trOut(pv, lt / TR, cur.tr); }
      cur.inner.style.transform = `scale(${1 + .025 * (lt / cur.dur)})`; // انسياب «الكاميرا» البطيء
      cur.tick(lt); skinTick(skin, cur, lt);
      // التعليق
      let wi = -1; cur.tw.forEach((x, i) => { if (lt >= x.a) wi = i; });
      const ci = wi < 0 ? -1 : cur.ch.findIndex(c => c.includes(wi));
      const key = k + ":" + ci + ":" + wi;
      if (key !== capKey) { capKey = key;
        if (ci < 0 || (wi >= 0 && lt > cur.tw[cur.tw.length - 1].b + .5)) { capi.innerHTML = ""; cap.style.opacity = 0; }
        else { cap.style.opacity = 1; capi.innerHTML = cur.ch[ci].map(i => `<b class="${i < wi ? "p" : i === wi ? "c" : ""}">${esc(cur.tw[i].w)}</b>`).join(" "); } }
      if (ci >= 0 && cur.tw.length) { const c0 = cur.tw[cur.ch[ci][0]].a, pp = P(lt, c0, .22, "back"); capi.style.transform = `scale(${mix(.92, 1, pp)})`; }
      prog.style.width = (88 * t / total) + "%"; prog.style.background = cur.C === S.brand ? "rgba(255,255,255,.85)" : cur.C.acc;
      brand.style.color = cur.C.fg;
    }
    seek(opt.at || 0);
    return { root, W, H, total, cues, scenes: items.map(it => ({ t0: it.t0, dur: it.dur, kind: it.s.kind })), seek, destroy: () => root.remove() };
  }

  // ———— مشغّل المعاينة في الموقع: تحجيم إلى عرض الحاوية وتشغيل/إيقاف وشريط زمن ————
  function player(host, spec, opt) {
    opt = opt || {}; host.innerHTML = "";
    const [W, H] = SIZES[spec.aspect] || SIZES["9:16"], maxW = opt.width || Math.min(host.clientWidth || 360, H > W ? 360 : 640), s = maxW / W;
    const box = document.createElement("div"); box.style.cssText = `position:relative;width:${W * s}px;height:${H * s}px;overflow:hidden;border-radius:14px;box-shadow:0 4px 18px rgba(0,0,0,.18);margin:auto`;
    const stage = document.createElement("div"); stage.style.cssText = `position:absolute;top:0;left:0;width:${W}px;height:${H}px;transform:scale(${s});transform-origin:0 0`;
    box.appendChild(stage); host.appendChild(box);
    const m = mount(stage, spec, opt); if (opt.still) { m.seek(opt.still); return m; }
    const bar = document.createElement("div"); bar.className = "row"; bar.style.cssText = "justify-content:center;align-items:center;gap:8px;margin-top:8px;direction:rtl";
    bar.innerHTML = `<button type="button" class="btn s p" data-mk="pp">▶ تشغيل</button><input type="range" min="0" max="${m.total.toFixed(2)}" step="0.04" value="0" style="flex:1;max-width:${W * s - 120}px"><span class="mut" style="font-variant-numeric:tabular-nums">0 / ${m.total.toFixed(1)}ث</span>`;
    host.appendChild(bar);
    const btn = bar.querySelector("button"), rng = bar.querySelector("input"), lab = bar.querySelector("span");
    let t = 0, on = false, last = 0, raf = 0;
    const show = () => { m.seek(t); rng.value = t; lab.textContent = t.toFixed(1) + " / " + m.total.toFixed(1) + "ث"; };
    const loop = now => { if (!on) return; t += (now - last) / 1000; last = now; if (t >= m.total) { t = m.total; on = false; btn.textContent = "↺ إعادة"; } show(); if (on) raf = requestAnimationFrame(loop); };
    btn.onclick = () => { if (on) { on = false; btn.textContent = "▶ تشغيل"; return; } if (t >= m.total - .05) t = 0; on = true; btn.textContent = "❚❚ إيقاف"; last = performance.now(); raf = requestAnimationFrame(loop); };
    rng.oninput = () => { t = +rng.value; show(); };
    m.goto = x => { t = Math.max(0, Math.min(m.total, x)); show(); }; // من محرر المشاهد: القفز إلى بداية مشهد
    if (opt.autoplay) btn.click();
    m.stop = () => { on = false; cancelAnimationFrame(raf); };
    return m;
  }

  // ———— القوالب الجاهزة: كل قالب نمط ومقاس ونص نموذجي بالترميز، يُعدَّل ثم يُرسل ————
  const TEMPLATES = [
    { id: "M01", n: "مشكلة ← حل ← خطوات", d: "بنية الإعلانات الرائجة: خطاف بشريط تنبيه، مشكلة بمحاولات فاشلة، «الحـــل» بالكشيدة، عدّاد وشبكة، خطوات مرقمة، ودعوة.", style: "azraq", aspect: "9:16",
      text: `@خطاف تبحث عن كتاب ولا تجده؟
> تبحث عن كتاب معيّن في العقيدة أو الفقه، وتقضي وقتًا طويلًا ولا تصل إليه؟

@مشكلة لو بحثت وحدك {فاتح}
> تتنقل بين المواقع والملفات، ونسخ ناقصة، وصفحات بلا ترقيم.
- نسخة ناقصة
- بلا ترقيم
- مصدر مجهول
! يبحث ويجرّب

@عنوان الحل
> والحل في مكان واحد.

@عداد مكتبة واحدة
> مكتبة الدعوة الرقمية تجمع لك الكتب موثقة ومرقّمة كالمطبوع.
= 1200
! كتاب موثّق
- book-open | قراءة
- headphones | استماع
- search | بحث صرفي
- network | تشجير
- clipboard-check | اختبارات
- scroll-text | شروح

@خطوة {فاتح}
> افتح المكتبة واكتب اسم الكتاب أو المؤلف.
- اكتب اسم الكتاب
- اختر الطبعة
- ابدأ القراءة

@خطوة {داكن}
> واحفظ موضعك، وارجع إليه من أي جهاز.
- علّم موضعك
- أكمل القراءة من حيث توقفت

@دعوة ابدأ القراءة الآن
> ادخل الآن وابدأ القراءة.
! dawahlibrary.org` },
    { id: "M02", n: "فائدة سريعة", d: "خطاف ثم فائدة مقتبسة بعزوها ونقاطها، وختام. ٢٠–٤٠ ثانية.", style: "zumurrud", aspect: "9:16",
      text: `@خطاف فضل طلب العلم في حديث واحد
> هل تعرف ما جزاء من يخرج في طلب العلم؟

@اقتباس قال رسول الله ﷺ
> قال رسول الله صلى الله عليه وسلم في الحديث الذي رواه مسلم.
- «مَنْ سَلَكَ طَرِيقًا يَلْتَمِسُ فِيهِ عِلْمًا سَهَّلَ اللَّهُ لَهُ بِهِ طَرِيقًا إِلَى الْجَنَّةِ»
! رواه مسلم (٢٦٩٩)

@نقاط من فوائد الحديث
> ومن فوائده: أن الجزاء من جنس العمل، وأن طريق العلم طريق إلى الجنة، وأن الأخذ بالأسباب مطلوب.
- الجزاء من جنس العمل
- طريق العلم طريق إلى الجنة
- الأخذ بالأسباب في الطلب

@دعوة ابدأ طريقك اليوم
> ابدأ طريقك اليوم مع كتب المكتبة.
! dawahlibrary.org` },
    { id: "M03", n: "تعريف بكتاب", d: "اسم الكتاب ومؤلفه، أرقامه، موضوعاته شبكةً، مقتبس منه بعزوه، ودعوة للقراءة.", style: "layli", aspect: "9:16",
      text: `@خطاف كتاب يستحق أن تقرأه {book-open}
> كتاب صغير الحجم، عظيم النفع؛ تعرّف عليه في دقيقة.

@عنوان [اسم الكتاب]
> كتاب [اسم الكتاب] للشيخ [اسم المؤلف].
! [اسم المؤلف]

@عداد صفحاته
> يقع في [عدد] صفحة، في [عدد] أبواب.
= 120
! صفحة

@شبكة أبرز موضوعاته
> ومن أبرز موضوعاته:
- compass | العقيدة
- scale | الأحكام
- heart | الرقائق
- history | السيرة

@اقتباس من الكتاب
> ومما قاله المؤلف فيه:
- [نص منقول حرفيًّا من الكتاب]
! [المؤلف]، [الكتاب]، ص [رقم]

@دعوة اقرأه كاملًا في المكتبة
> اقرأه كاملًا، أو استمع إليه، في مكتبة الدعوة الرقمية.
! dawahlibrary.org` },
    { id: "M04", n: "آية وتأمل", d: "تمهيد بالراوي ثم الآية بالرسم المزخرف (تُعرض ولا تُتلى)، ثم وقفات. سمة ليلية هادئة.", style: "layli", aspect: "9:16",
      text: `@خطاف من يخشى الله حقًّا؟
> من الذي يخشى الله حق خشيته؟ اسمع ما قاله ربنا في كتابه.

@آية {داكن}
> قال الله تعالى في سورة فاطر.
- إِنَّمَا يَخْشَى اللَّهَ مِنْ عِبَادِهِ الْعُلَمَاءُ
! [فاطر: ٢٨]

@نقاط وقفات {فاتح}
> فالعلم بالله يورث خشيته، وكلما ازداد العبد علمًا ازداد خشية.
- العلم بالله يورث الخشية
- الخشية ثمرة العلم النافع

@دعوة تعلّم لتخشى
! dawahlibrary.org` },
    { id: "M05", n: "خطوات عملية", d: "عنوان، ثم خطوات مرقمة متتابعة كل واحدة مشهد، وختام.", style: "fayruzi", aspect: "9:16",
      text: `@خطاف ثلاث خطوات لتثبيت ما تحفظ
> هل تحفظ ثم تنسى؟ جرّب هذه الخطوات الثلاث.

@خطوة
> اقرأ المقطع قبل حفظه قراءة متأنية بفهم معناه.
- افهم المعنى أولًا

@خطوة
> كرر المقطع وقسّمه أجزاء صغيرة.
- كرّر بصوت مسموع
- جزّئ المقطع

@خطوة
> راجع ما حفظته في اليوم التالي وبعد أسبوع.
- مراجعة بعد يوم
- مراجعة بعد أسبوع

@دعوة ابدأ بخطة حفظ
> وفي المكتبة خطط حفظ المتون جاهزة لك.
! dawahlibrary.org` },
    { id: "M06", n: "أرقام وإنجازات", d: "عدّادات متتابعة لإنجازات قسم أو مشروع، وشبكة خدمات.", style: "azraq", aspect: "1:1",
      text: `@خطاف المكتبة في أرقام
> ماذا أنجزت المكتبة حتى الآن؟

@عداد كتاب موثق
= 1200
! كتاب

@عداد ساعة صوتية
= 300
! ساعة

@شبكة خدمات للقارئ
- book-open | القراءة
- headphones | الاستماع
- network | التشجير
- clipboard-check | الاختبارات
- graduation-cap | الكراسات
- search | البحث

@دعوة كن جزءًا من المسيرة
! dawahlibrary.org` },
    { id: "M07", n: "إعلان خدمة جديدة", d: "طلب في محادثة، فإشعار على الجوال، فمزايا، فدعوة. لإعلان خدمات الموقع.", style: "azraq", aspect: "9:16",
      text: `@خطاف خدمة جديدة في المكتبة
> عندنا لك خدمة جديدة في المكتبة.

@محادثة اطلبها بكلمة
> اكتب ما تريد في المساعد العلمي.
- لخّص لي كتاب الصيام
- هذا ملخص الكتاب في عشر نقاط موثقة بالصفحات

@جوال ويصلك الإشعار
> ويصلك إشعار حين يجهز.
- رسالة جديدة
! ملخصك جاهز
= ملخص

@قائمة ماذا تجد؟
- ملخص → بالصفحات
- تشجير → لكل فصل
- اختبار → بثلاثة مستويات

@دعوة جرّبها الآن
! dawahlibrary.org` },
    { id: "M08", n: "مقارنة وتصحيح مفهوم", d: "خطأ شائع ← الصواب، صفوفًا متقابلة، مع دليل مقتبس.", style: "ramli", aspect: "9:16",
      text: `@خطاف أخطاء شائعة في الصيام
> أخطاء يقع فيها كثير من الصائمين؛ فهل تعرفها؟

@قائمة الخطأ ← الصواب
> انتبه لهذه الأخطاء.
- [الخطأ الأول] → [الصواب]
- [الخطأ الثاني] → [الصواب]
- [الخطأ الثالث] → [الصواب]

@اقتباس الدليل
- [نص الدليل حرفيًّا]
! [المصدر وموضعه]

@دعوة تفقّه في دينك
! dawahlibrary.org` },
    { id: "M09", n: "للطلائع (الأطفال)", d: "ألوان مرحة، جمل قصيرة، أسئلة، ونقاط مرقمة. بلا شخصيات مصورة.", style: "talaea", aspect: "9:16",
      text: `@خطاف هل تعرف آداب الطعام؟ {smile}
> يا صديقي، هل تعرف آداب الطعام؟

@نقاط آداب الطعام
> نقول بسم الله، ونأكل باليمين، ونأكل مما يلينا.
- بسم الله
- باليمين
- مما يليك

@اقتباس قال النبي ﷺ
> قال النبي صلى الله عليه وسلم لغلام صغير:
- «يَا غُلَامُ، سَمِّ اللَّهَ، وَكُلْ بِيَمِينِكَ، وَكُلْ مِمَّا يَلِيكَ»
! متفق عليه (البخاري ٥٣٧٦، مسلم ٢٠٢٢)

@دعوة طبّقها اليوم!
! طلائع الدعوة` },
    { id: "M10", n: "مقطع أفقي للمحاضرات", d: "١٦:٩ لليوتيوب: عنوان المجلس، نقاط، مقتبس، ودعوة.", style: "zumurrud", aspect: "16:9",
      text: `@خطاف [عنوان الدرس أو المجلس]
> [تمهيد بجملة واحدة تشد السامع].

@نقاط محاور الدرس
- [المحور الأول]
- [المحور الثاني]
- [المحور الثالث]

@اقتباس من كلام الشيخ
- [نص منقول حرفيًّا]
! [الشيخ]، [المصدر]، [الموضع]

@دعوة الدرس كاملًا في المكتبة
! dawahlibrary.org` },
    { id: "M11", n: "خريطة ذهنية لباب", d: "خريطة تتفرع من عنوان الباب (من التشجير)، ثم وقفة مع أهم فرع، وختام. ٣٠–٥٠ ثانية.", style: "zumurrud", aspect: "9:16",
      text: `@خطاف الباب كله في خريطة واحدة {network}
> تريد أن تحيط بباب كامل في دقيقة؟ هذه خريطته.

@خريطة [عنوان الباب]
> يدور الباب على [عدد] مسائل كبرى.
- [المسألة الأولى] | [تفصيلها بإيجاز]
- [المسألة الثانية] | [تفصيلها]
- [المسألة الثالثة] | [تفصيلها]
- [المسألة الرابعة] | [تفصيلها]
! [اسم الكتاب] — تشجير المكتبة

@نقاط أهم ما في الباب {فاتح}
> وأهم ما ينبغي أن تخرج به:
- [فائدة من الباب بنصه أو بمعناه مع الصفحة]
- [فائدة ثانية]

@دعوة شجرة الكتاب كاملة في المكتبة
> افتح شجرة الكتاب كاملة، وكل فرع فيها يفتح موضعه.
! dawahlibrary.org` },
    { id: "M12", n: "سيرة على خط الزمن", d: "محطات من حياة عالم على خط ينمو، ثم مقولة له بعزوها. الأفضل نقل التواريخ من كتاب التراجم.", style: "layli", aspect: "9:16",
      text: `@خطاف حياة إمام في أربع محطات {history}
> كيف صار [اسم العالم] إمامًا يُقتدى به؟

@زمن محطات من حياته
> وُلد سنة [..]، ورحل في طلب العلم، ثم صنّف، وتوفي سنة [..].
- [سنة المولد]هـ | المولد في [البلد]
- [سنة]هـ | الرحلة في طلب العلم
- [سنة]هـ | تصنيف [أشهر كتبه]
- [سنة الوفاة]هـ | الوفاة في [البلد]
! [كتاب التراجم، الجزء والصفحة]

@اقتباس من كلامه
- [نص منقول حرفيًّا]
! [العالم]، [المصدر]، [الموضع]

@دعوة اقرأ سيرته كاملة
! dawahlibrary.org` },
    { id: "M13", n: "الخطأ والصواب متقابلين", d: "عمودان متقابلان: الخطأ الشائع وصوابه، ثم الدليل بعزوه. لتصحيح المفاهيم.", style: "ramli", aspect: "9:16",
      text: `@خطاف تظنها صحيحة… وليست كذلك
> عبارات وأفعال شائعة، فما الصواب فيها؟

@مقابلة صحّح معلومتك
> قارن بين الشائع والصواب.
= الخطأ | الصواب
- [الخطأ الأول] → [صوابه]
- [الخطأ الثاني] → [صوابه]
- [الخطأ الثالث] → [صوابه]

@اقتباس الدليل
- [نص الدليل حرفيًّا]
! [المصدر وموضعه]

@دعوة تعلّم دينك من مصادره
! dawahlibrary.org` },
    { id: "M14", n: "اختبر نفسك", d: "ثلاثة أسئلة من بنك الاختبارات، لكل سؤال عدّ تنازلي ثم كشف الجواب. للتفاعل في التعليقات.", style: "fayruzi", aspect: "9:16",
      text: `@خطاف ثلاثة أسئلة… كم تجيب؟ {clipboard-check}
> اختبر نفسك في ثلاثة أسئلة من كتاب [اسم الكتاب]، واكتب نتيجتك في التعليقات.

@سؤال [السؤال الأول]
> السؤال الأول.
- ✓ [الإجابة الصحيحة]
- [خيار خطأ]
- [خيار خطأ]

@سؤال [السؤال الثاني]
> السؤال الثاني.
- [خيار خطأ]
- ✓ [الإجابة الصحيحة]
- [خيار خطأ]

@سؤال [السؤال الثالث]
> والسؤال الأخير.
- [خيار خطأ]
- [خيار خطأ]
- ✓ [الإجابة الصحيحة]

@دعوة الاختبار كاملًا في المكتبة
> أكمل الاختبار في المكتبة، وكل جواب معه صفحته من الكتاب.
! dawahlibrary.org` },
    { id: "M15", n: "فائدة بطباعة حركية", d: "كلمات كبيرة تظهر مع نطق الراوي، والكلمة المفتاحية بين نجمتين تُبرز. أسلوب الريلز الرائج.", style: "azraq", aspect: "9:16",
      text: `@حركي
> [تمهيد قصير بكلمات الراوي، والكلمة *المفتاحية* بين نجمتين].

@اقتباس النص بعزوه {فاتح}
- [النص المنقول حرفيًّا]
! [القائل]، [الكتاب، الجزء والصفحة]

@حركي {داكن}
> [الفائدة العملية في جملة، و*كلمتها* بين نجمتين].

@دعوة الكتاب في المكتبة
! dawahlibrary.org` },
    { id: "M16", n: "إنجازات بالأعمدة", d: "أعمدة تنمو بأرقام إنجاز قسم أو مشروع، ثم شبكة خدمات. للتقارير الشهرية.", style: "zumurrud", aspect: "1:1",
      text: `@خطاف حصاد الشهر {trending-up}
> ماذا أنجزنا هذا الشهر في المكتبة؟

@أعمدة أرقام الشهر
> كتب جديدة، وساعات صوتية، وتشجيرات، وكراسات.
- كتب جديدة | [عدد]
- ساعات صوتية | [عدد]
- تشجيرات | [عدد]
- كراسات | [عدد]
! [الشهر]

@دعوة شاركنا الأجر
> انشر المكتبة لمن ينتفع بها.
! dawahlibrary.org` },
    { id: "M17", n: "صفحة من كتاب مسموع", d: "صفحة من الكتاب تُظلَّل جملها مع صوت الكتاب الصوتي نفسه (~ صوت)، بين خطاف وختام.", style: "layli", aspect: "16:9",
      text: `@خطاف صفحة من [اسم الكتاب] {book-open}
> استمع إلى صفحة من كتاب [اسم الكتاب].

@صفحة
~ صوت [معرّف الكتاب] [رقم الصفحة]
! [اسم الكتاب]، ص [رقم الصفحة]

@دعوة الكتاب كاملًا مسموعًا
! dawahlibrary.org` }
  ];
  return { SIZES, STYLES, SKINS, KINDS, TEMPLATES, TRANS, parse, toText, check, durOf, mount, player, css, FONTFILES };
})();
if (typeof module !== "undefined" && module.exports) module.exports = MOTION;
