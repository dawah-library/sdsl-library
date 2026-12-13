/* مطبعة الدراسة (studykit.js — طلب المدير ٦ ديسمبر ٢٠٢٦: تطوير شامل لأقسام الدراسة والأدوات في التصميم والعرض والتحميل وصيغه وأغلفته).
   طبقة موحدة فوق الخدمات القائمة (kurrasa.js، tashjir.js، learn.js، study.js، cmpai.js) لا تغيّر بياناتها:
   - الأغلفة: غلاف مصمم لكل منتج دراسي (كراسة، تشجير، اختبار، مختصر، مقارنة) بأربعة أنماط (كلاسيكي مذهّب، حديث، هندسي زخرفي، ورقي بسيط)،
     بلون ثابت لكل نوع (هوية بصرية) وزخرفة نجمية، يظهر في بطاقات القوائم، ويتصدّر ملفات PDF وHTML، ويُحمَّل صورة PNG بخطوطه المضمَّنة.
   - مركز التحميل (SK.dl): صيغ جديدة لكل منتج — الاختبارات: ورقة اختبار PDF بغلاف ومفتاح إجابة، ورقة مراجعة، Word، اختبار تفاعلي يعمل بلا إنترنت (HTML)،
     Moodle GIFT وAiken، بطاقات Anki (CSV) وQuizlet (TSV)، Markdown وJSON؛ التشجير: OPML وFreeMind (.mm يفتحه XMind وFreeMind) وMarkdown وصفحة تفاعلية وJSON؛
     المختصر: صفحة مستقلة بغلاف، Markdown، بطاقات Anki، نص؛ الكراسة: نسخة نصية منسقة (HTML) وWord وMarkdown وبطاقات Anki للتعريفات والأسئلة؛ المقارنة: PDF جنبًا إلى جنب وMarkdown.
     وكل PDF/HTML روابطه مطلقة قابلة للنقر إلى مواضعها في الموقع (معيار القبول الدائم في AGENTS.md).
   - صفحة «أدوات الدراسة» (#/dirasa): الأدوات بأغلفتها وأعدادها، وأنماط كل أداة ومستوياتها، وجدول الصيغ، وعينات جاهزة للتحميل. */
const SK = (() => {
  const SITE = "مكتبة الدعوة السلفية الرقمية", HOST = "dawahlibrary.org";
  const ORG = () => (/^https?:\/\/(localhost|127\.)/.test(location.origin) || location.protocol === "file:" ? "https://" + HOST : location.origin);
  const ar = n => (typeof toAr === "function" ? toAr(n) : String(n));
  const X = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const RAWD = p => "https://raw.githubusercontent.com/" + ((typeof CFG !== "undefined" && CFG.repo) || "dawah-library/sdsl-library") + "/main/data/" + p + "?t=" + Math.floor(Date.now() / 300e3);
  const getJ = async p => { for (const u of ["data/" + p, RAWD(p)]) { try { const r = await fetch(u); if (r.ok) return await r.json(); } catch (e) { } } return null; };

  // ---------- العدد والمعدود بالعربية (٣ أقسام، ١١ قسمًا، ١٠٠ قسم) ----------
  // [مفرد مرفوع، مثنى مرفوع، جمع، تمييز منصوب (١١–٩٩)، مثنى منصوب/مجرور، مفرد منصوب]
  const NOUNS = { "ساعة": ["ساعة", "ساعتان", "ساعات", "ساعة", "ساعتين"], "أسبوع": ["أسبوع", "أسبوعان", "أسابيع", "أسبوعًا", "أسبوعين"], "قسم": ["قسم", "قسمان", "أقسام", "قسمًا", "قسمين"], "صفحة": ["صفحة", "صفحتان", "صفحات", "صفحة", "صفحتين"], "سؤال": ["سؤال", "سؤالان", "أسئلة", "سؤالًا", "سؤالين"], "نقطة": ["نقطة", "نقطتان", "نقاط", "نقطة", "نقطتين"], "كتاب": ["كتاب", "كتابان", "كتب", "كتابًا", "كتابين"], "فصل": ["فصل", "فصلان", "فصول", "فصلًا", "فصلين"], "باب": ["باب", "بابان", "أبواب", "بابًا", "بابين"], "كراسة": ["كراسة", "كراستان", "كراسات", "كراسة", "كراستين"], "مقارنة": ["مقارنة", "مقارنتان", "مقارنات", "مقارنة", "مقارنتين"], "مصطلح": ["مصطلح", "مصطلحان", "مصطلحات", "مصطلحًا", "مصطلحين"], "دقيقة": ["دقيقة", "دقيقتان", "دقائق", "دقيقة", "دقيقتين"], "فرع": ["فرع", "فرعان", "فروع", "فرعًا", "فرعين"], "بطاقة": ["بطاقة", "بطاقتان", "بطاقات", "بطاقة", "بطاقتين"], "فكرة": ["فكرة", "فكرتان", "أفكار", "فكرة", "فكرتين"], "محور": ["محور", "محوران", "محاور", "محورًا", "محورين"], "غصن": ["غصن", "غصنان", "أغصان", "غصنًا", "غصنين"], "دليل": ["دليل", "دليلان", "أدلة", "دليلًا", "دليلين"], "مادة": ["مادة", "مادتان", "مواد", "مادة", "مادتين"], "مجلد": ["مجلد", "مجلدان", "مجلدات", "مجلدًا", "مجلدين"], "جلسة": ["جلسة", "جلستان", "جلسات", "جلسة", "جلستين"], "يوم": ["يوم", "يومان", "أيام", "يومًا", "يومين"], "وجه اتفاق": ["وجه اتفاق", "وجها اتفاق", "أوجه اتفاق", "وجهًا للاتفاق", "وجهي اتفاق"], "وجه اختلاف": ["وجه اختلاف", "وجها اختلاف", "أوجه اختلاف", "وجهًا للاختلاف", "وجهي اختلاف"], "باب متمم": ["باب", "بابان", "أبواب", "بابًا", "بابين"] };
  // cnt(n, اسم، "acc" للمنصوب «اكتب فرعين/فرعًا واحدًا»، "gen" للمجرور «من بابين/من باب واحد»)؛ والصفر: «لا أقسام»
  function cnt(n, w, cs) { const f = NOUNS[w] || [w, w, w, w, w]; n = +n || 0; const acc = cs === "acc", gen = cs === "gen";
    if (n === 0) return "لا " + f[2];
    if (n === 1 && f[0].includes(" ")) return f[0] + " واحد";
    if (n === 1) { const one = /ة$/.test(f[0].split(" ")[0]) ? "واحدة" : "واحد", w0 = acc ? (f[5] || (/ة$/.test(f[0]) ? f[0] : f[3])) : f[0]; return w0.split(" ")[0] + " " + (acc && one === "واحد" ? "واحدًا" : one) + (w0.includes(" ") ? " " + w0.split(" ").slice(1).join(" ") : ""); }
    if (n === 2) return acc || gen ? (f[4] || f[1]) : f[1];
    const r = n % 100; return ar(n) + " " + (r >= 3 && r <= 10 ? f[2] : r >= 11 ? f[3] : r === 0 ? f[0] : r <= 2 ? f[0] : f[0]); }
  /* الاقتطاع الأمين (قاعدة المراجعة العلمية): لا يُقطع إلا عند نهاية جملة («.» «؟» «!»)، ولا داخل ﴿﴾ أو «» أو ()،
     ولا قبل أداة استثناء أو شرط متصلة؛ وإن لزم القطع وسطًا ظهرت علامة الحذف «[…]» */
  const OPEN = { "﴿": "﴾", "«": "»", "(": ")", "{": "}" };
  function clip(t, max) { t = String(t || "").replace(/\s+([.،؛:؟!])/g, "$1").trim(); if (t.length <= max) return { t, cut: false };
    const ends = []; let depth = []; for (let i = 0; i < t.length; i++) { const ch = t[i]; if (OPEN[ch]) depth.push(OPEN[ch]); else if (depth.length && ch === depth[depth.length - 1]) depth.pop(); else if (!depth.length && /[.؟!]/.test(ch) && (i + 1 >= t.length || /\s/.test(t[i + 1]))) ends.push(i + 1); }
    const ok = ends.filter(e => e <= max && !/^\s*(إلا|إلّا|لكن|لكنّ|بشرط|إن |إذا|غير|ما لم|حتى|بل)/.test(t.slice(e)));
    if (ok.length && ok[ok.length - 1] > max * .35) return { t: t.slice(0, ok[ok.length - 1]) + " […]", cut: true };
    // لا نهاية جملة مناسبة: نقطع عند كلمة خارج النصوص المحمية
    let i = max; depth = []; const prot = new Array(t.length).fill(false); for (let k = 0; k < t.length; k++) { const ch = t[k]; if (OPEN[ch]) depth.push(OPEN[ch]); prot[k] = depth.length > 0; if (depth.length && ch === depth[depth.length - 1]) depth.pop(); }
    while (i > max * .5 && (prot[i] || !/\s/.test(t[i]))) i--; if (prot[i]) { i = max; while (i < t.length && (prot[i] || !/\s/.test(t[i]))) i++; }
    return { t: t.slice(0, i).replace(/[\s،؛:]+$/, "") + " […]", cut: true }; }
  // اختصار عنوان كتاب عند حد الكلمة
  const shortT = (t, n) => { t = String(t || ""); if (t.length <= n) return t; return t.slice(0, n).replace(/\s+\S*$/, "") + "…"; };

  // ---------- الهوية: لكل نوع لونه وشعاره ووصفه ----------
  const KINDS = {
    kurrasa: { t: "كراسة مذاكرة", c1: "#0f5c4d", c2: "#08332b", u: "#/kurrasat", n: "كراسات المكتبة", d: "الكتاب في كراسة ملونة: تمهيد لكل قسم، وأهم المسائل، وتعريفات، وجداول ومقارنات، وخرائط ذهنية، ونصوص بلفظها، وتنبيهات، وأسئلة مراجعة." },
    tashjir: { t: "تشجير الكتاب", c1: "#2f5d27", c2: "#173312", u: "#/tashjir", n: "تشجير الكتب", d: "خرائط ذهنية لبناء الكتاب وأفكاره بثلاثة مستويات (عام، متوسط، تفصيلي)، كل غصن مربوط بصفحته." },
    quiz: { t: "اختبار الكتاب", c1: "#6a2c4a", c2: "#3a1428", u: "#/quizzes", n: "اختبارات الكتب", d: "ثلاثة مستويات متدرجة، وأسئلة اختيار وصح أو خطأ وأكمل، لكل سؤال تعليله وصفحته من الكتاب." },
    summ: { t: "مختصر الكتاب", c1: "#1e4b75", c2: "#0e2843", u: "#/summary", n: "اختصار الكتب", d: "مختصر محرَّر بدرجات (النصف، الربع، العُشر، الأفكار المحورية) أو جمل منتقاة بنص المؤلف، برقم صفحة كل جملة." },
    path: { t: "دليل المسار العلمي", c1: "#3b3a7a", c2: "#1f1e4a", u: "#/paths", n: "المسارات العلمية", d: "برامج متدرجة من كتب المكتبة لكل علم: مبتدئ فمتوسط فمتقدم، مع عُدّة المذاكرة لكل كتاب (كراسة، تشجير، مختصر، اختبار)، ودليل مطبوع بالخطة والمراجعة." },
    cmp: { t: "مقارنة علمية", c1: "#7a4512", c2: "#45260a", u: "#/compare", n: "المقارنات", d: "المسألة في كتابين جنبًا إلى جنب، أو مقارنة علمية موسعة بين كتابين فأكثر بنقولها وصفحاتها." }
  };
  const GOLD = "#d9b866";
  const EMB = {  // شعارات خطية في مربع ١٠٠×١٠٠
    kurrasa: '<rect x="24" y="12" width="56" height="76" rx="6"/><path d="M36 30h34M36 42h34M36 54h34M36 66h22"/><path d="M80 22h6M80 38h6M80 54h6M80 70h6"/>',
    tashjir: '<circle cx="50" cy="16" r="8"/><path d="M50 24v14M22 38h56M22 38v12M50 38v12M78 38v12"/><circle cx="22" cy="56" r="6"/><circle cx="50" cy="56" r="6"/><circle cx="78" cy="56" r="6"/><path d="M22 62v10M14 72h16M78 62v10M70 72h16"/><circle cx="14" cy="82" r="4"/><circle cx="30" cy="82" r="4"/><circle cx="70" cy="82" r="4"/><circle cx="86" cy="82" r="4"/>',
    quiz: '<rect x="62" y="14" width="18" height="18" rx="3"/><path d="M66 23l4 4 7-9"/><path d="M20 23h34"/><rect x="62" y="42" width="18" height="18" rx="3"/><path d="M66 51l4 4 7-9"/><path d="M20 51h34"/><rect x="62" y="70" width="18" height="18" rx="3"/><path d="M20 79h34"/>',
    summ: '<path d="M16 16h68M16 28h68M16 40h68M24 52h52"/><path d="M50 58v16M42 67l8 8 8-8"/><path d="M34 86h32" stroke-width="6"/>',
    path: '<path d="M12 86h22V66h22V46h22V26"/><circle cx="86" cy="18" r="7"/><path d="M12 86v-8M86 25v8"/><circle cx="23" cy="78" r="3"/><circle cx="45" cy="58" r="3"/><circle cx="67" cy="38" r="3"/>',
    cmp: '<path d="M50 12v72M30 88h40M18 28h64"/><path d="M18 28l-10 24h20zM82 28l-10 24h20z"/><path d="M8 52a10 6 0 0 0 20 0M72 52a10 6 0 0 0 20 0"/><circle cx="50" cy="12" r="4"/>'
  };
  const STYLES = [["classic", "كلاسيكي مذهّب"], ["modern", "حديث متدرج"], ["geo", "هندسي زخرفي"], ["minimal", "ورقي بسيط"]];
  const style = () => { const s = (typeof S !== "undefined" && S.skStyle) || "classic"; return STYLES.some(x => x[0] === s) ? s : "classic"; };
  const FS = "'SKA','SDSL Amiri',Amiri,'Traditional Arabic',serif", FN = "'SKS','Readex Pro','IBM Plex Sans Arabic',Tahoma,sans-serif";
  // نجمة ثمانية (زخرفة إسلامية) ونقش متكرر منها
  const star = (cx, cy, r, k = .42) => [...Array(16)].map((_, i) => { const a = Math.PI / 8 * i - Math.PI / 2, rr = i % 2 ? r * k : r; return (cx + rr * Math.cos(a)).toFixed(1) + "," + (cy + rr * Math.sin(a)).toFixed(1); }).join(" ");
  const patt = (id, col, op, sz = 64) => `<pattern id="${id}" width="${sz}" height="${sz}" patternUnits="userSpaceOnUse"><g fill="none" stroke="${col}" stroke-opacity="${op}" stroke-width="1.4"><polygon points="${star(sz / 2, sz / 2, sz * .34, .55)}"/><polygon points="${star(0, 0, sz * .2, .55)}"/><polygon points="${star(sz, 0, sz * .2, .55)}"/><polygon points="${star(0, sz, sz * .2, .55)}"/><polygon points="${star(sz, sz, sz * .2, .55)}"/></g></pattern>`;
  // تقسيم العنوان أسطرًا بحسب عرض تقريبي
  function wrap(t, fs, w) { const max = Math.max(6, Math.floor(w / (fs * .48))), out = []; let l = ""; String(t || "").replace(/\s+/g, " ").trim().split(" ").forEach(x => { if (l && (l + " " + x).length > max) { out.push(l); l = x; } else l = l ? l + " " + x : x; }); if (l) out.push(l); return out; }
  function fit(t, w, big = 60, min = 34, lines = 4) { for (let fs = big; fs >= min; fs -= 4) { const L = wrap(t, fs, w); if (L.length <= lines) return [fs, L]; } const L = wrap(t, min, w); return [min, L.slice(0, lines - 1).concat([L.slice(lines - 1).join(" ").slice(0, 40) + "…"])]; }
  const tlines = (L, x, y, fs, lh, attrs) => L.map((l, i) => `<text x="${x}" y="${(y + i * fs * lh).toFixed(0)}" ${attrs}>${X(l)}</text>`).join("");
  let UID = 0;
  /* الغلاف: o = {kind, title, author, sub, style, id, fonts}  ← SVG بمقاس ٦٠٠×٨٠٠ (٣:٤) */
  function cover(o) {
    const K = KINDS[o.kind] || KINDS.kurrasa, st = o.style || style(), u = "sk" + (++UID), c1 = K.c1, c2 = K.c2, emb = EMB[o.kind] || EMB.kurrasa;
    const T = String(o.title || ""), au = String(o.author || ""), sub = String(o.sub || ""), kt = o.label || K.t;
    const head = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 800" width="${o.w || 600}" height="${Math.round((o.w || 600) * 4 / 3)}" role="img" aria-label="${X(kt + ": " + T)}" direction="rtl">${o.fonts ? `<style>${o.fonts}</style>` : ""}`;
    const foot = (col, y = 742) => `<text x="300" y="${y}" text-anchor="middle" font-family="${FN}" font-size="22" font-weight="600" fill="${col}">${X(SITE)}</text><text x="300" y="${y + 26}" text-anchor="middle" font-family="${FN}" font-size="15" fill="${col}" fill-opacity=".8" direction="ltr">${HOST}</text>`;
    if (st === "modern") {
      const [fs, L] = fit(T, 500, 64, 36, 4), y0 = 470 - (L.length - 1) * fs * .62;
      return head + `<defs><linearGradient id="${u}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><rect width="600" height="800" fill="url(#${u}g)"/>
<circle cx="80" cy="120" r="210" fill="#fff" fill-opacity=".06"/><circle cx="560" cy="700" r="160" fill="#fff" fill-opacity=".05"/>
<g transform="translate(36 60) scale(2.3)" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${emb}</g>
<rect x="${556 - Math.min(300, kt.length * 17 + 36)}" y="56" width="${Math.min(300, kt.length * 17 + 36)}" height="46" rx="23" fill="${GOLD}"/><text x="538" y="87" font-family="${FN}" font-size="22" font-weight="700" fill="${c2}">${X(kt)}</text>
<rect x="500" y="${y0 - fs - 30}" width="56" height="6" rx="3" fill="${GOLD}"/>
${tlines(L, 556, y0, fs, 1.25, `font-family="${FN}" font-size="${fs}" font-weight="700" fill="#fff"`)}
${au ? `<text x="556" y="${(y0 + L.length * fs * 1.25 + 14).toFixed(0)}" font-family="${FN}" font-size="26" fill="#fff" fill-opacity=".85">${X(au)}</text>` : ""}
${sub ? `<text x="556" y="${(y0 + L.length * fs * 1.25 + 56).toFixed(0)}" font-family="${FN}" font-size="21" fill="${GOLD}">${X(sub)}</text>` : ""}
<rect y="700" width="600" height="100" fill="#000" fill-opacity=".22"/>${foot("#fff", 744)}</svg>`;
    }
    if (st === "geo") {
      const [fs, L] = fit(T, 400, 54, 32, 4), y0 = 430 - (L.length - 1) * fs * .62;
      return head + `<defs>${patt(u + "p", GOLD, .38, 72)}</defs><rect width="600" height="800" fill="${c2}"/><rect width="600" height="800" fill="url(#${u}p)"/>
<rect x="60" y="150" width="480" height="500" rx="26" fill="#fffdf8"/><rect x="74" y="164" width="452" height="472" rx="18" fill="none" stroke="${c1}" stroke-width="2"/>
<g transform="translate(270 182) scale(.6)" fill="none" stroke="${c1}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">${emb}</g>
<text x="300" y="280" text-anchor="middle" font-family="${FN}" font-size="22" font-weight="700" fill="${c1}" letter-spacing="1">${X(kt)}</text>
<polygon points="${star(300, 304, 9)}" fill="${GOLD}"/><path d="M180 304h100M320 304h100" stroke="${GOLD}" stroke-width="2"/>
${tlines(L, 300, y0, fs, 1.3, `text-anchor="middle" font-family="${FS}" font-size="${fs}" font-weight="700" fill="${c2}"`)}
${au ? `<text x="300" y="${(y0 + L.length * fs * 1.3 + 10).toFixed(0)}" text-anchor="middle" font-family="${FN}" font-size="24" fill="#4a5a55">${X(au)}</text>` : ""}
${sub ? `<text x="300" y="612" text-anchor="middle" font-family="${FN}" font-size="19" fill="${c1}">${X(sub)}</text>` : ""}${foot(GOLD, 718)}</svg>`;
    }
    if (st === "minimal") {
      const [fs, L] = fit(T, 480, 58, 34, 4), y0 = 450 - (L.length - 1) * fs * .62;
      return head + `<rect width="600" height="800" fill="#fbf8f1"/><rect width="600" height="16" fill="${c1}"/><rect y="16" width="600" height="3" fill="${GOLD}"/>
<g transform="translate(255 110) scale(.9)" fill="none" stroke="${c1}" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">${emb}</g>
<text x="300" y="262" text-anchor="middle" font-family="${FN}" font-size="22" font-weight="700" fill="${c1}" letter-spacing="2">${X(kt)}</text><path d="M260 284h80" stroke="${GOLD}" stroke-width="3"/>
${tlines(L, 300, y0, fs, 1.3, `text-anchor="middle" font-family="${FS}" font-size="${fs}" font-weight="700" fill="#14231f"`)}
${au ? `<text x="300" y="${(y0 + L.length * fs * 1.3 + 12).toFixed(0)}" text-anchor="middle" font-family="${FN}" font-size="25" fill="#55655f">${X(au)}</text>` : ""}
${sub ? `<text x="300" y="660" text-anchor="middle" font-family="${FN}" font-size="19" fill="${c1}">${X(sub)}</text>` : ""}<path d="M80 700h440" stroke="#d6cdb8"/>${foot(c1, 740)}</svg>`;
    }
    // كلاسيكي مذهّب
    const [fs, L] = fit(T, 440, 58, 32, 4), y0 = 440 - (L.length - 1) * fs * .62;
    const corner = (x, y) => `<polygon points="${star(x, y, 13)}" fill="${GOLD}"/>`;
    return head + `<defs>${patt(u + "p", "#fff", .06, 80)}<radialGradient id="${u}r" cx=".5" cy=".35" r=".8"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></radialGradient></defs>
<rect width="600" height="800" fill="url(#${u}r)"/><rect width="600" height="800" fill="url(#${u}p)"/>
<rect x="26" y="26" width="548" height="748" fill="none" stroke="${GOLD}" stroke-width="3"/><rect x="38" y="38" width="524" height="724" fill="none" stroke="${GOLD}" stroke-opacity=".7"/>${corner(38, 38)}${corner(562, 38)}${corner(38, 762)}${corner(562, 762)}
<circle cx="300" cy="170" r="74" fill="none" stroke="${GOLD}" stroke-width="2.4"/><polygon points="${star(300, 170, 88, .78)}" fill="none" stroke="${GOLD}" stroke-opacity=".45"/>
<g transform="translate(260 130) scale(.8)" fill="none" stroke="${GOLD}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">${emb}</g>
<text x="300" y="296" text-anchor="middle" font-family="${FN}" font-size="24" font-weight="700" fill="${GOLD}" letter-spacing="1">${X(kt)}</text>
<path d="M150 322h120M330 322h120" stroke="${GOLD}" stroke-width="1.6"/><polygon points="300,312 310,322 300,332 290,322" fill="${GOLD}"/>
${tlines(L, 300, y0, fs, 1.32, `text-anchor="middle" font-family="${FS}" font-size="${fs}" font-weight="700" fill="#fff"`)}
${au ? `<text x="300" y="${(y0 + L.length * fs * 1.32 + 14).toFixed(0)}" text-anchor="middle" font-family="${FN}" font-size="25" fill="#fff" fill-opacity=".86">${X(au)}</text>` : ""}
${sub ? `<text x="300" y="664" text-anchor="middle" font-family="${FN}" font-size="20" fill="${GOLD}">${X(sub)}</text>` : ""}<path d="M220 690h160" stroke="${GOLD}" stroke-opacity=".6"/>${foot(GOLD, 728)}</svg>`;
  }
  // غلاف مصغر لبطاقات القوائم
  const thumb = (kind, title, author, sub) => `<span class="acov skcov">${cover({ kind, title, author, sub, w: 300 })}</span>`;
  // الغلاف صورة PNG بخطوط مضمَّنة (الصورة المستقلة لا ترى خطوط الصفحة)
  let FONTS = null;
  async function fontCss() {
    if (FONTS) return FONTS; const b64 = async u => { const r = await fetch(u); const a = new Uint8Array(await r.arrayBuffer()); let s = ""; for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode.apply(null, a.subarray(i, i + 32768)); return btoa(s); };
    try { const [a, s] = await Promise.all([b64("assets/fonts/amiri-700.woff2"), b64("assets/fonts/readex-ar.woff2")]); FONTS = `@font-face{font-family:SKA;font-weight:400 900;src:url(data:font/woff2;base64,${a}) format("woff2")}@font-face{font-family:SKS;font-weight:400 900;src:url(data:font/woff2;base64,${s}) format("woff2")}`; } catch (e) { FONTS = ""; }
    return FONTS;
  }
  async function coverPng(o, w = 1200) {
    const svg = cover(Object.assign({}, o, { fonts: await fontCss(), w })), img = new Image();
    await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg); });
    await new Promise(r => setTimeout(r, 150)); const cv = document.createElement("canvas"); cv.width = w; cv.height = Math.round(w * 4 / 3); cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
    return new Promise(r => cv.toBlob(r, "image/png"));
  }

  // ---------- أدوات الملفات ----------
  const safe = s => String(s || "ملف").replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 90);
  function save(data, name, type) { const bl = data instanceof Blob ? data : new Blob([data], { type: type || "text/plain;charset=utf-8" }), a = document.createElement("a"); a.href = URL.createObjectURL(bl); a.download = safe(name.replace(/\.[a-z0-9]+$/i, "")) + (name.match(/\.[a-z0-9]+$/i) || [""])[0]; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); if (typeof toast === "function") toast("جارٍ التنزيل: " + a.download); }
  const BOM = "﻿", csvQ = s => '"' + String(s == null ? "" : s).replace(/"/g, '""') + '"';
  const bk = id => (typeof B === "function" && B(id)) || null, bTitle = (b, id) => b ? (b.setTitle && b.vol ? b.setTitle + " — " + b.title : b.title) : id, bAuth = b => { try { return b && typeof A === "function" ? A(b.authorId).name || "" : ""; } catch (e) { return ""; } };
  const pgU = (id, p) => ORG() + "/book/" + encodeURIComponent(id) + "/" + (+p || 1);
  // صفحة مستقلة للطباعة أو الحفظ: الغلاف صفحة أولى، ثم المحتوى، وكل الروابط مطلقة
  function page(o) {  // o: {title, kind, author, sub, body, css, print, url, size}
    const sz = o.size || "A4";
    return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${X(o.title)}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Readex+Pro:wght@400;600;700&display=swap">
<style>@page{size:${sz};margin:15mm 14mm}*{box-sizing:border-box}body{font-family:Amiri,'Traditional Arabic',serif;font-size:13.5pt;line-height:1.85;color:#14231f;margin:0 auto;max-width:860px;padding:0 18px}
a{color:inherit;text-decoration:none;border-bottom:1px dotted currentColor}.cov{display:block;width:100%;max-width:560px;margin:10px auto;page-break-after:always;break-after:page;border:0}.cov svg{width:100%;height:auto;display:block;box-shadow:0 8px 30px rgba(0,0,0,.18)}
.hd{display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #b88a2e;padding:6px 0;margin-bottom:10px;color:${(KINDS[o.kind] || KINDS.kurrasa).c1};font:600 10.5pt 'Readex Pro',sans-serif}
h1,h2,h3{color:${(KINDS[o.kind] || KINDS.kurrasa).c1};break-after:avoid;page-break-after:avoid}h1{font-size:21pt;margin:8px 0}h2{font-size:16pt;border-bottom:1px solid #e2d6b5;padding-bottom:3px}
.ft{margin-top:18px;text-align:center;color:#5b6b66;font:9.5pt 'Readex Pro',sans-serif;border-top:1px solid #d6dfda;padding-top:6px}.pb{page-break-before:always;break-before:page}
.meta{font:10.5pt 'Readex Pro',sans-serif;color:#55655f}small{color:#7a6a4a}
@media print{.cov svg{box-shadow:none}body{max-width:none;padding:0}.noprint{display:none}}${o.css || ""}</style></head><body>
<a class="cov" href="${X(o.url || ORG())}">${cover({ kind: o.kind, title: o.ctitle || o.title, author: o.author, sub: o.sub })}</a>
<div class="hd"><span>${SITE}</span><a href="${X(o.url || ORG())}">${HOST}</a></div>${o.body}
<div class="ft">${SITE} — <a href="${X(o.url || ORG())}">${X((o.url || ORG()).replace(/^https?:\/\//, ""))}</a> — ${X(typeof today === "function" ? today() : "")}</div>${o.print ? "<script>onload=()=>setTimeout(()=>print(),900)<\/script>" : ""}</body></html>`;
  }
  const openPrint = html => { const w = window.open("", "_blank"); if (!w) return typeof toast === "function" && toast("اسمح بالنوافذ المنبثقة ثم أعد المحاولة"); w.document.write(html); w.document.close(); };

  // ---------- الاختبارات ----------
  const LV = { easy: "سهل", mid: "متوسط", hard: "متقدم" }, TY = { mcq: "اختيار من متعدد", tf: "صح أم خطأ", cloze: "أكمل" };
  async function quizData(id, lv) { const d = await getJ("quizzes/" + id + ".json"), qs = ((d && d.qs) || []).filter(x => x.ok && x.q && x.a != null && (!lv || lv === "all" || x.lvl === lv)); const o = { easy: 0, mid: 1, hard: 2 }; return qs.sort((a, b) => (o[a.lvl] || 0) - (o[b.lvl] || 0)); }
  const gEsc = s => String(s).replace(/([~=#{}:\\])/g, "\\$1").replace(/\n+/g, " ");
  const QZ = {
    pdf: { t: "ورقة اختبار PDF", d: "بغلاف، وخانات الاسم والدرجة، ودوائر الاختيار، ومفتاح الإجابة في صفحة مستقلة بروابط صفحات الكتاب", ic: "📄" },
    review: { t: "ورقة مراجعة PDF", d: "السؤال وجوابه وتعليله وعبارة الكتاب ورابط صفحته", ic: "📘" },
    docx: { t: "Word", d: "ورقة الاختبار ومفتاح الإجابة بأنماط Word، قابلة للتحرير", ic: "📝" },
    html: { t: "اختبار تفاعلي (HTML)", d: "ملف واحد يعمل بلا إنترنت: تصحيح فوري ونتيجة وتعليل، يرسل للطلاب", ic: "🧩" },
    gift: { t: "Moodle (GIFT)", d: "استيراد مباشر إلى بنك أسئلة Moodle وأنظمة التعلم", ic: "🎓" },
    aiken: { t: "Aiken", d: "صيغة الاختيار من متعدد البسيطة لـ Moodle وغيره", ic: "🅰" },
    anki: { t: "بطاقات Anki (CSV)", d: "وجه: السؤال وخياراته، وظهر: الجواب والتعليل والصفحة", ic: "🗂" },
    quizlet: { t: "Quizlet (TSV)", d: "سؤال ← جواب، للصق في «استيراد» Quizlet", ic: "🃏" },
    md: { t: "Markdown", d: "نص منظم للمدونات والملاحظات", ic: "Ⓜ" },
    json: { t: "JSON", d: "البيانات الخام للمطورين", ic: "{ }" }
  };
  async function quizOut(id, f, lv, nm) {
    const b = bk(id), t = bTitle(b, id), au = bAuth(b), qs = await quizData(id, lv); if (!qs.length) return typeof toast === "function" && toast("لا أسئلة معتمدة في هذا المستوى");
    const lvT = lv && lv !== "all" ? LV[lv] : "كل المستويات", fn = "اختبار " + t + " — " + lvT, url = ORG() + "/quizzes/" + encodeURIComponent(id) + (lv && lv !== "all" ? "?l=" + lv : "");
    const sub = lvT + " • " + cnt(qs.length, "سؤال");
    if (f === "pdf" || f === "review") {
      const body = f === "pdf"
        ? `<h1>اختبار: ${X(t)}</h1><p class="meta">${X(au)} • المستوى: ${X(lvT)} • ${cnt(qs.length, "سؤال")}</p>
<div class="who"><span>الاسم: ${nm ? X(nm) : "...................................."}</span><span>التاريخ: ................</span><span>الدرجة: ........ / ${ar(qs.length)}</span></div>
<p class="hint">اختر إجابتك ثم اضغطها (أو اضغط «الحل») تنتقل إلى سطرها في مفتاح الإجابات: ✔ مع التعليل، و✘ لغيرها؛ و«↩ عودة» يرجعك إلى السؤال.</p>
${qs.map((x, i) => `<div class="q" id="q${i}"><p><b>${ar(i + 1)}.</b> <small>${TY[x.type] || ""}${lv === "all" ? " • " + LV[x.lvl] : ""}</small> <a class="sol" href="#k${i}">الحل</a><br>${X(x.q)}</p>${x.type === "mcq" ? `<ol class="op">${(x.opts || []).map(o => `<li><a href="#k${i}">${X(o)}</a></li>`).join("")}</ol>` : x.type === "tf" ? `<p class="tf"><a href="#k${i}">◯ صح</a> &nbsp;&nbsp;&nbsp; <a href="#k${i}">◯ خطأ</a></p>` : '<p class="ln">.........................................................................</p>'}</div>`).join("")}
<section class="pb"><h2>مفتاح الإجابات</h2>${qs.map((x, i) => { const ok = o => x.type === "tf" ? String(x.a).slice(0, 2) === o.slice(0, 2) : o === x.a, rows = x.type === "mcq" ? (x.opts || []) : x.type === "tf" ? ["صح", "خطأ"] : [];
  return `<div class="kq" id="k${i}"><p class="kt"><a href="#q${i}">↩ عودة</a> <b>${ar(i + 1)}.</b> ${X(x.q)}</p>${rows.length ? rows.map(o => ok(o) ? `<p class="ky">✔ ${X(o)}${x.e ? `<span>${X(x.e)}</span>` : ""}</p>` : `<p class="kn">✘ ${X(o)}</p>`).join("") : `<p class="ky">✔ ${X(x.a)}${x.e ? `<span>${X(x.e)}</span>` : ""}</p>`}<p class="kr">المرجع: <a href="${pgU(id, x.p)}">الكتاب ص ${ar(x.p)}</a>${x.ctx ? ` • من الكتاب: «${X(x.ctx)}»` : ""}</p></div>`; }).join("")}</section>
<section class="pb"><h2>سجل أخطائي</h2><p class="hint">دوّن كل سؤال أخطأت فيه، ثم أعد حلّه بعد أسبوع.</p><table class="mlog"><thead><tr><th>رقم السؤال</th><th>إجابتي الخطأ</th><th>الصواب</th><th>سبب الخطأ</th><th>أعدته ✓</th></tr></thead><tbody>${"<tr><td></td><td></td><td></td><td></td><td>☐</td></tr>".repeat(10)}</tbody></table></section>`
        : `<h1>مراجعة: ${X(t)}</h1><p class="meta">${X(au)} • ${X(lvT)} • ${cnt(qs.length, "سؤال")} بأجوبتها من نص الكتاب</p>
${qs.map((x, i) => `<div class="q rv"><p><b>${ar(i + 1)}.</b> ${X(x.q)}</p><p class="a">الجواب: <b>${X(x.a)}</b></p>${x.e ? `<p class="e">${X(x.e)}</p>` : ""}${x.ctx ? `<p class="e">من الكتاب: «${X(x.ctx)}»</p>` : ""}<p class="e"><a href="${pgU(id, x.p)}">الكتاب ص ${ar(x.p)} ↗</a></p></div>`).join("")}`;
      return openPrint(page({ title: fn, ctitle: t, kind: "quiz", author: au, sub, url, print: 1, body, css: `.who{display:flex;flex-wrap:wrap;gap:16px;justify-content:space-between;border:1.5px solid #6a2c4a;border-radius:10px;padding:8px 12px;margin:8px 0 14px;font:11pt 'Readex Pro',sans-serif}
.q{break-inside:avoid;page-break-inside:avoid;margin:0 0 10px;border-bottom:1px dashed #e4dccd;padding-bottom:6px}.q p{margin:2px 0}.op{list-style:none;padding:0;margin:4px 0;display:grid;grid-template-columns:1fr 1fr;gap:3px 16px}.op li::before{content:"◯ ";color:#6a2c4a}
.tf{letter-spacing:1px}.ln{color:#aaa}.key{columns:2;column-gap:24px}.key li{break-inside:avoid}.op a,.tf a{color:inherit;text-decoration:none}.sol{font:600 8.5pt 'Readex Pro',sans-serif;background:#b4621a;color:#fff;border-radius:99px;padding:0 8px;text-decoration:none;margin-inline-start:6px}.hint{color:#5b6b66;font-size:.86em;margin:2px 0 10px}
.kq{break-inside:avoid;page-break-inside:avoid;margin:0 0 9px}.kq p{margin:1px 0}.kt a{font-size:.82em;color:#2765ad;text-decoration:none}.ky,.kn{padding:1px 8px;margin:1px 0;border-radius:5px;font-size:.88em}.ky{background:#e3f3e6;color:#1d4f2a}.ky span{display:block;color:#3c5a45;font-size:.9em}.kn{background:#fbe9e9;color:#7a2a2a}.kr{color:#5b6b66;font-size:.8em}.kr a{color:#2765ad}
.mlog{width:100%;border-collapse:collapse;font-size:.9em}.mlog th{background:#6a2c4a;color:#fff;padding:4px}.mlog td{border:1px solid #cdbfb0;height:26px}.rv{border:1px solid color-mix(in srgb,#b88a2e 45%,#fff);padding-right:10px;border-bottom:0}.a{color:#6a2c4a}.e{color:#5b6b66;font-size:.86em}` }));
    }
    if (f === "docx") {
      if (typeof DOCX === "undefined") return toast("أداة Word غير محمّلة بعد، أعد المحاولة بعد لحظات");
      const txt = `# اختبار: ${t}\n${au} • المستوى: ${lvT} • ${cnt(qs.length, "سؤال")}\n${nm ? "الاسم: " + nm : "الاسم: ............................   التاريخ: ..............   الدرجة: ....... / " + ar(qs.length)}\n`
        + qs.map((x, i) => `## ${ar(i + 1)}. ${TY[x.type] || ""}\n${x.q}\n` + (x.type === "mcq" ? (x.opts || []).map(o => "- ◯ " + o).join("\n") : x.type === "tf" ? "◯ صح      ◯ خطأ" : "....................................................")).join("\n");
      const key = `# مفتاح الإجابة\n| م | الجواب | الصفحة |\n|---|---|---|\n` + qs.map((x, i) => `| ${ar(i + 1)} | ${String(x.a).replace(/\|/g, "/")} | ${ar(x.p)} |`).join("\n");
      const blob = await DOCX.build({ title: "اختبار: " + t, author: au, pages: [{ i: 1, t: txt, l: "" }, { i: 2, t: key, l: "" }], toc: [], opt: { fn: 0, toc: 0 }, url, site: SITE, siteUrl: HOST, fmt: { c1: "6A2C4A", c2: "6A2C4A" } });
      return save(blob, fn + ".docx");
    }
    if (f === "gift") return save(`// ${SITE} — ${url}\n$CATEGORY: ${gEsc(t)}/${gEsc(lvT)}\n\n` + qs.map((x, i) => {
      const h = `// ص ${x.p} — ${pgU(id, x.p)}\n::${ar(i + 1)}. ${LV[x.lvl] || ""}::${gEsc(x.q)} `, fb = x.e ? ` #${gEsc(x.e)}` : "";
      if (x.type === "mcq") return h + "{\n" + (x.opts || []).map(o => (o === x.a ? "=" : "~") + gEsc(o) + (o === x.a ? fb : "")).join("\n") + "\n}\n";
      if (x.type === "tf") return h + "{" + (/^صح/.test(x.a) ? "TRUE" : "FALSE") + fb + "}\n";
      return h + "{" + [x.a].concat(x.alt || []).map(a => "=" + gEsc(a)).join(" ") + fb + "}\n";
    }).join("\n"), fn + ".gift.txt");
    if (f === "aiken") { const L = "ABCDEFGH"; return save(qs.filter(x => x.type === "mcq" || x.type === "tf").map(x => { const o = x.type === "tf" ? ["صح", "خطأ"] : (x.opts || []); const k = Math.max(0, o.findIndex(y => y === x.a || (x.type === "tf" && y.startsWith(String(x.a).slice(0, 2))))); return String(x.q).replace(/\n+/g, " ") + "\n" + o.map((y, j) => L[j] + ". " + String(y).replace(/\n+/g, " ")).join("\n") + "\nANSWER: " + L[k]; }).join("\n\n") + "\n", fn + ".aiken.txt"); }
    if (f === "anki") return save(BOM + "#separator:comma\n#html:true\n#tags column:3\n" + qs.map(x => [csvQ(X(x.q) + (x.type === "mcq" ? "<ol>" + (x.opts || []).map(o => "<li>" + X(o) + "</li>").join("") + "</ol>" : x.type === "tf" ? "<br>(صح أم خطأ؟)" : "")), csvQ("<b>" + X(x.a) + "</b>" + (x.e ? "<br>" + X(x.e) : "") + `<br><a href="${pgU(id, x.p)}">ص ${ar(x.p)}</a>`), csvQ(("مكتبة_الدعوة " + safe(t).replace(/\s+/g, "_") + " " + (x.lvl || "")).trim())].join(",")).join("\n"), fn + ".anki.csv", "text/csv;charset=utf-8");
    if (f === "quizlet") return save(qs.map(x => String(x.q).replace(/[\t\n]+/g, " ") + (x.type === "mcq" ? " [" + (x.opts || []).join(" / ") + "]" : "") + "\t" + String(x.a).replace(/[\t\n]+/g, " ") + " (ص " + x.p + ")").join("\n"), fn + ".quizlet.tsv", "text/tab-separated-values;charset=utf-8");
    if (f === "md") return save(`# اختبار: ${t}\n\n> ${au} • ${lvT} • ${cnt(qs.length, "سؤال")} • [${HOST}](${url})\n\n` + qs.map((x, i) => `### ${ar(i + 1)}. ${x.q}\n\n` + (x.type === "mcq" ? (x.opts || []).map(o => "- [ ] " + o).join("\n") + "\n\n" : x.type === "tf" ? "- [ ] صح\n- [ ] خطأ\n\n" : "") + `<details><summary>الجواب</summary>\n\n**${x.a}**${x.e ? " — " + x.e : ""} ([ص ${ar(x.p)}](${pgU(id, x.p)}))\n\n</details>\n`).join("\n"), fn + ".md", "text/markdown;charset=utf-8");
    if (f === "json") return save(JSON.stringify({ source: SITE, url, book: { id, title: t, author: au }, level: lv || "all", questions: qs.map(x => ({ level: x.lvl, type: x.type, q: x.q, options: x.opts || [], answer: x.a, alt: x.alt || [], explain: x.e || "", quote: x.ctx || "", page: x.p, link: pgU(id, x.p) })) }, null, 1), fn + ".json", "application/json");
    if (f === "html") {
      const data = JSON.stringify(qs.map(x => ({ l: x.lvl, y: x.type, q: x.q, o: x.opts || [], a: x.a, al: x.alt || [], e: x.e || "", p: x.p }))).replace(/</g, "\\u003c");
      const body = `<h1>اختبار: ${X(t)}</h1><p class="meta">${X(au)} • ${X(lvT)} • ${cnt(qs.length, "سؤال")} — يعمل هذا الملف بلا إنترنت.</p>
<form id="f"></form><div class="bar"><button id="go" type="button">تصحيح الإجابات</button> <button id="re" type="button">إعادة بترتيب جديد</button></div><div id="res"></div>
<script>(function(){var Q=${data},BID=${JSON.stringify(encodeURIComponent(id))},ORG=${JSON.stringify(ORG())},AR="٠١٢٣٤٥٦٧٨٩",ar=function(n){return String(n).replace(/\\d/g,function(d){return AR[d]})},
e=function(s){return String(s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})},
sh=function(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=a[i];a[i]=a[j];a[j]=t}return a},
bare=function(s){return String(s||"").replace(/[\\u064B-\\u0652\\u0640]/g,"").replace(/[أإآ]/g,"ا").replace(/ة/g,"ه").replace(/ى/g,"ي").replace(/[^\\u0621-\\u064A\\s]/g,"").split(/\\s+/).filter(Boolean).map(function(w){return w.replace(/^(و|ف|ب|ك|ل)?(ال)?/,"")}).join(" ")},
T={mcq:"اختيار من متعدد",tf:"صح أم خطأ",cloze:"أكمل"},L={easy:"سهل",mid:"متوسط",hard:"متقدم"},cur=[];
function draw(){cur=sh(Q).map(function(x){return x.y==="mcq"?Object.assign({},x,{o:sh(x.o)}):x});document.getElementById("res").innerHTML="";
document.getElementById("f").innerHTML=cur.map(function(x,i){return '<fieldset class="q"><legend><b>'+ar(i+1)+'.</b> <small>'+T[x.y]+' • '+(L[x.l]||"")+'</small></legend><p>'+e(x.q)+'</p>'+(x.y==="cloze"?'<input name="a'+i+'" placeholder="اكتب الجواب" autocomplete="off">':(x.y==="tf"?["صح","خطأ"]:x.o).map(function(o){return '<label><input type="radio" name="a'+i+'" value="'+e(o)+'"> '+e(o)+'</label>'}).join(""))+'<div class="r" hidden></div></fieldset>'}).join("")}
document.getElementById("go").onclick=function(){var fd=new FormData(document.getElementById("f")),s=0;cur.forEach(function(x,i){var v=String(fd.get("a"+i)||"").trim(),ok=!!v&&(bare(v)===bare(x.a)||x.al.some(function(y){return bare(v)===bare(y)}));if(ok)s++;
var r=document.querySelectorAll(".q .r")[i];r.hidden=false;r.className="r "+(ok?"ok":"no");r.innerHTML=(ok?"✔ إجابة صحيحة":"✘ الصواب: <b>"+e(x.a)+"</b>")+(x.e?"<br>"+e(x.e):"")+' — <a href="'+ORG+"/book/"+BID+"/"+x.p+'">ص '+ar(x.p)+"</a>"});
var pc=Math.round(s*100/cur.length);document.getElementById("res").innerHTML='<div class="sum">نتيجتك: <b>'+ar(s)+" من "+ar(cur.length)+" ("+ar(pc)+"٪)</b><br>"+(pc>=90?"ممتاز، فهم متمكن.":pc>=70?"جيد جدًا، راجع ما أخطأت فيه من صفحاته.":pc>=50?"جيد، أعد قراءة المواضع المشار إليها.":"تحتاج إلى مراجعة الكتاب ثم إعادة الاختبار.")+"</div>";document.getElementById("res").scrollIntoView({behavior:"smooth"})};
document.getElementById("re").onclick=function(){draw();scrollTo(0,0)};draw()})()<\/script>`;
      return save(page({ title: fn, ctitle: t, kind: "quiz", author: au, sub, url, body, css: `.q{border:1px solid #e3d9df;border-radius:12px;padding:8px 14px;margin:10px 0;background:#fff}.q legend{padding:0 6px}.q label{display:block;padding:5px 8px;margin:3px 0;border-radius:8px;cursor:pointer}.q label:hover{background:#f6eef2}
.q input[type=text],.q input:not([type]){width:100%;padding:8px;font:inherit;border:1px solid #ccc;border-radius:8px}.r{margin-top:6px;padding:6px 10px;border-radius:8px;font-size:.92em}.r.ok{background:#e8f5e9;color:#1b5e20}.r.no{background:#fdecea;color:#8e1c1c}
.bar{position:sticky;bottom:0;background:#fffdf8;padding:10px 0;border-top:1px solid #eee}.bar button{font:600 12pt 'Readex Pro',sans-serif;padding:10px 18px;border-radius:10px;border:0;background:#6a2c4a;color:#fff;cursor:pointer}.bar #re{background:#e9e2e6;color:#3a1428}
.sum{border:2px solid #6a2c4a;border-radius:12px;padding:12px 16px;margin:12px 0;font:12pt 'Readex Pro',sans-serif}@media print{.bar{display:none}}` }), fn + ".html", "text/html;charset=utf-8");
    }
  }

  // ---------- التشجير ----------
  const TJ = {
    mm: { t: "FreeMind / XMind (.mm)", d: "يفتح في FreeMind وFreeplane ويستورده XMind وMindManager، وكل غصن برابط صفحته", ic: "🧠" },
    opml: { t: "OPML", d: "مخطط هرمي لـ MindNode وWorkflowy وDynalist وLogseq وغيرها", ic: "🌲" },
    html: { t: "صفحة تفاعلية (HTML)", d: "مخطط قابل للطي والفتح بغلاف، يعمل بلا إنترنت وروابطه إلى الصفحات", ic: "🧩" },
    ws: { t: "ورقة عمل: الشجرة الصامتة (PDF)", d: "عناوين الأبواب ظاهرة وفروعها خانات فارغة يملؤها الطالب من ذاكرته، بعدد فروعها وصفحاتها، ثم مفتاح الشجرة كاملة للتصحيح", ic: "✍️" },
    md: { t: "Markdown", d: "قائمة متدرجة بروابط الصفحات، تصلح لـ Obsidian وMarkmap", ic: "Ⓜ" },
    json: { t: "JSON", d: "الشجرة الخام للمطورين", ic: "{ }" }
  };
  async function tjOut(id, f) {
    if (typeof TSJ === "undefined") return; const m = await TSJ.map(id); if (!m) return toast("التشجير غير متاح");
    const b = bk(id), t = m.t || bTitle(b, id), au = m.a || bAuth(b), url = ORG() + "/tashjir/" + encodeURIComponent(id) + "?lvl=3", fn = "تشجير " + t;
    const pp = n => (n.p && n.p[0] ? n.p[0] : 0), lk = n => pp(n) ? pgU(id, pp(n)) : url;
    if (f === "mm") { const nd = (n, d) => `<node TEXT="${X(n.t || "")}"${pp(n) ? ` LINK="${X(lk(n))}"` : ""}${d === 1 ? ` POSITION="${"right"}"` : ""}>${n.s ? `<richcontent TYPE="NOTE"><html><body dir="rtl"><p>${X(n.s)}</p></body></html></richcontent>` : ""}${(n.c || []).map(c => nd(c, d + 1)).join("")}</node>`;
      return save(`<?xml version="1.0" encoding="UTF-8"?>\n<map version="1.0.1">${nd({ t, s: m.s, c: m.c }, 0)}</map>\n`, fn + ".mm", "application/x-freemind"); }
    if (f === "opml") { const nd = n => `<outline text="${X(n.t || "")}"${n.s ? ` _note="${X(n.s)}"` : ""}${pp(n) ? ` type="link" url="${X(lk(n))}"` : ""}>${(n.c || []).map(nd).join("")}</outline>`;
      return save(`<?xml version="1.0" encoding="UTF-8"?>\n<opml version="2.0"><head><title>${X(t)}</title><ownerName>${SITE}</ownerName></head><body>${(m.c || []).map(nd).join("")}</body></opml>\n`, fn + ".opml", "text/x-opml"); }
    if (f === "md") { const nd = (n, d) => "  ".repeat(d) + "- " + (pp(n) ? `[${n.t || ""}](${lk(n)})` : n.t || "") + (n.s ? " — " + n.s : "") + "\n" + (n.c || []).map(c => nd(c, d + 1)).join("");
      return save(`---\nmarkmap:\n  colorFreezeLevel: 2\n---\n# ${t}\n\n> ${au} — [التشجير التفاعلي](${url})\n\n${m.s ? m.s + "\n\n" : ""}` + (m.c || []).map(c => nd(c, 0)).join(""), fn + ".md", "text/markdown;charset=utf-8"); }
    if (f === "json") return save(JSON.stringify(Object.assign({ source: SITE, url }, m), null, 1), fn + ".json", "application/json");
    if (f === "ws") { // الشجرة الصامتة: استرجاع نشط على الورق، ثم مفتاح للتصحيح الذاتي
      const pg = n => pp(n) ? `<a class="pg" href="${X(lk(n))}">ص ${ar(pp(n))}</a>` : "", kids = n => (n.c || []).filter(x => x.t);
      let q = 0; const slot = (n, d) => { q++; const k = kids(n); return `<li class="sl d${d}"><span class="no">${ar(q)}</span><span class="ln"></span>${pg(n)}${k.length && d < 2 ? `<small class="hint">تحته ${cnt(k.length, "فرع")}</small><ol>${k.slice(0, 8).map(c => slot(c, d + 1)).join("")}</ol>` : ""}</li>`; };
      const br = kids(m).map((c, i) => `<section class="br"><h2><span class="bn">${ar(i + 1)}</span> ${X(c.t)} ${pg(c)}</h2>${kids(c).length ? `<p class="meta">اكتب ${cnt(Math.min(kids(c).length, 12), "فرع", "acc")} من ذاكرتك قبل أن ترجع إلى الكتاب:</p><ol class="slots">${kids(c).slice(0, 12).map(x => slot(x, 1)).join("")}</ol>` : `<p class="meta">لخّص هذا الباب في سطرين:</p><div class="lines"><span class="ln"></span><span class="ln"></span></div>`}<div class="self">تقييمي لهذا الباب: <span>☐ تذكرتُه كله</span><span>☐ أكثره</span><span>☐ أقله — أعيد قراءته</span></div></section>`).join("");
      let q2 = 0; const key = (n, d) => { q2++; return `<li><b class="kn">${ar(q2)}</b> ${X(n.t || "")} ${pp(n) ? `<small>ص ${ar(pp(n))}</small>` : ""}${kids(n).length && d < 2 ? `<ul>${kids(n).slice(0, 8).map(c => key(c, d + 1)).join("")}</ul>` : ""}</li>`; };
      const keys = kids(m).map((c, i) => `<h3><span class="bn">${ar(i + 1)}</span> ${X(c.t)}</h3><ul class="key">${kids(c).slice(0, 12).map(x => key(x, 1)).join("")}</ul>`).join("");
      return openPrint(page({ title: "ورقة عمل — " + fn, ctitle: t, kind: "tashjir", author: au, url, sub: "الشجرة الصامتة: ورقة استرجاع ومفتاحها", print: 0,
        body: `<h1>الشجرة الصامتة: ${X(t)}</h1><p class="meta">${X(au)} — <a href="${url}">التشجير التفاعلي ↗</a></p><div class="how"><b>طريقة العمل:</b> اقرأ عنوان الباب، ثم املأ الخانات بعناوين فروعه من ذاكرتك (رقم الصفحة تلميح إن احتجت إليه). بعد الانتهاء صحّح من «مفتاح الشجرة» في آخر الورقة بلون آخر، وأعد قراءة ما فاتك من صفحاته. كرّر الورقة بعد ٣ أيام ثم بعد أسبوع.</div>${br}
<section class="pb"><h2>🔑 مفتاح الشجرة</h2><p class="meta">الأرقام نفسها التي في خانات الورقة.</p>${keys}</section><p class="noprint"><button onclick="print()">🖨 طباعة / حفظ PDF</button></p>`,
        css: `.how{background:#f1f6ee;border:1px solid color-mix(in srgb,#2f5d27 45%,#fff);border-radius:8px;padding:8px 14px;font-size:11.5pt;margin:8px 0 14px}.br{break-inside:avoid;page-break-inside:avoid;border:1.5px solid #cfdcc8;border-radius:12px;padding:6px 16px 10px;margin:12px 0}.br h2{font-size:14.5pt;border:0;margin:6px 0}.bn{display:inline-grid;place-items:center;width:28px;height:28px;border-radius:50%;background:#2f5d27;color:#fff;font:700 11pt 'Readex Pro',sans-serif}
ol.slots,ol.slots ol{list-style:none;padding:0;margin:0}ol.slots ol{margin-right:34px}.sl{display:flex;flex-wrap:wrap;align-items:flex-end;gap:8px;margin:7px 0}.sl>ol{flex-basis:100%}.no{font:600 9pt 'Readex Pro',sans-serif;color:#5e8f3a;min-width:20px}.ln{flex:1;border-bottom:1.5px dotted #8aa588;height:24px}.lines .ln{display:block;margin:10px 0}.sl.d2 .ln{border-color:#c4b48a}.hint{font:9pt 'Readex Pro',sans-serif;color:#7a6a4a}
.pg{font:9pt 'Readex Pro',sans-serif;color:#1e4b75;border:0;white-space:nowrap}.self{margin-top:8px;font:10pt 'Readex Pro',sans-serif;color:#55655f;display:flex;gap:14px;flex-wrap:wrap}.key,.key ul{list-style:none;padding:0;margin:0 0 6px}.key{font-size:11.5pt;line-height:1.6}.key ul{margin-right:26px;font-size:.95em;color:#33433e}.kn{display:inline-block;min-width:22px;font:600 9pt 'Readex Pro',sans-serif;color:#5e8f3a}h3{font-size:13pt;margin:10px 0 2px}h3 .bn{width:22px;height:22px;font-size:9pt}
button{font:600 12pt 'Readex Pro',sans-serif;padding:10px 18px;border-radius:10px;border:0;background:#2f5d27;color:#fff;cursor:pointer}` })); }
    if (f === "html") { const nd = (n, d) => (n.c || []).length ? `<details${d < 1 ? " open" : ""} class="d${Math.min(d, 3)}"><summary><a href="${X(lk(n))}">${X(n.t || "")}</a>${pp(n) ? ` <small>ص ${ar(pp(n))}</small>` : ""}</summary>${n.s ? `<p>${X(n.s)}</p>` : ""}${n.c.map(c => nd(c, d + 1)).join("")}</details>` : `<div class="lf d${Math.min(d, 3)}"><a href="${X(lk(n))}">${X(n.t || "")}</a>${pp(n) ? ` <small>ص ${ar(pp(n))}</small>` : ""}${n.s ? `<p>${X(n.s)}</p>` : ""}</div>`;
      return save(page({ title: fn, ctitle: t, kind: "tashjir", author: au, url, sub: cnt(count(m), "نقطة"), body: `<h1>${X(t)}</h1><p class="meta">${X(au)} — <a href="${url}">التشجير التفاعلي في المكتبة ↗</a></p>${m.s ? `<p>${X(m.s)}</p>` : ""}<p class="noprint"><button onclick="document.querySelectorAll('details').forEach(function(d){d.open=true})">فتح الكل</button> <button onclick="document.querySelectorAll('details').forEach(function(d){d.open=false})">طي الكل</button></p>${(m.c || []).map(c => nd(c, 0)).join("")}`,
        css: `details,.lf{margin:4px 0 4px 0;padding:4px 12px;border:1px solid color-mix(in srgb,#2f5d27 45%,#fff);border-radius:6px;background:#f6faf4}details details,details .lf{margin-right:14px;background:#fff}summary{cursor:pointer;font-weight:700;color:#173312}.d1{border-color:#5e8f3a}.d2{border-color:#b88a2e}.d3{border-color:#9bb59a}details p,.lf p{margin:2px 0;font-size:.9em;color:#4a5a55}button{font:11pt 'Readex Pro',sans-serif;padding:6px 12px;border-radius:8px;border:1px solid #2f5d27;background:#fff;cursor:pointer}@media print{details{display:block}details>*{display:block}}` }), fn + ".html", "text/html;charset=utf-8"); }
  }
  const count = n => (n.c || []).reduce((s, c) => s + 1 + count(c), 0);

  // ---------- المختصر ----------
  const SM = {
    html: { t: "صفحة مستقلة بغلاف (HTML/PDF)", d: "المختصر بغلافه وفهرسه، وكل جملة مربوطة بصفحتها في الأصل؛ اطبعها PDF", ic: "📄" },
    anki: { t: "بطاقات Anki (CSV)", d: "بطاقة لكل باب: العنوان وجهًا، وأهم جمله ظهرًا مع صفحاتها", ic: "🗂" },
    md: { t: "Markdown", d: "للملاحظات وObsidian والمدونات", ic: "Ⓜ" },
    txt: { t: "نص عادي", d: "للنسخ والمشاركة في الرسائل", ic: "🧾" }
  };
  function smOut(f) {
    const S0 = window.__sum; if (!S0 || !S0.A) return toast("افتح مختصر كتاب أولًا"); const { b, A } = S0, t = bTitle(b, b.id), au = bAuth(b), url = ORG() + "/summary?b=" + encodeURIComponent(b.id) + (S0.r ? "&r=" + S0.r : ""), fn = "مختصر " + t;
    /* الإحالة الأمينة: في المختصر المحرَّر تُعتمد الإحالة التي في نص الفقرة «[ص n]» أو «[ص n-m]»، وإلا فنطاق الفصل كله، لا صفحة بدايته؛
       وتُحذف المسافة قبل علامات الترقيم */
    const dg = v => +String(v).replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
    const RES = RES.map(sc => ({ ...sc, s: sc.s.map(x => { let t = String(x.t || "").replace(/\s+([.،؛:؟!])/g, "$1"), a = x.p, z = 0; const m = /\s*\[ص\s*([0-9٠-٩]+)(?:\s*[-–]\s*([0-9٠-٩]+))?\]\s*\.?\s*$/.exec(t);
      if (m) { t = t.slice(0, m.index).trim(); if (!/[.؟!]$/.test(t)) t += "."; a = dg(m[1]); z = m[2] ? dg(m[2]) : 0; } else if (S0.ai && sc.pr && sc.pr[1] > sc.pr[0]) { a = sc.pr[0]; z = sc.pr[1]; }
      return { ...x, t, p: a, pz: z }; }) }));
    const PL = x => "ص " + ar(x.p) + (x.pz && x.pz !== x.p ? "–" + ar(x.pz) : "");
    const sub = (S0.ai ? "مختصر محرَّر بتصرف يسير (ليس بنص المؤلف)" : "جمل منتقاة بنص المؤلف") + (S0.r ? " • " + (S0.r === 1 ? "الأفكار المحورية" : "نحو " + ar(S0.r) + "٪") : "");
    if (f === "md") return save(`# ${fn}\n\n> ${au} — ${sub} — [${HOST}](${url})\n\n` + RES.map(sc => (sc.h ? `## ${sc.h}\n\n` : "") + sc.s.map(x => (x.k === "li" ? "- " : "") + x.t + (x.k === "h" ? "" : ` ([${PL(x)}](${pgU(b.id, x.p)}))`)).join("\n\n")).join("\n\n") + "\n", fn + ".md", "text/markdown;charset=utf-8");
    if (f === "txt") return save(fn + "\n" + au + " — " + sub + "\n" + url + "\n\n" + RES.map(sc => (sc.h ? "■ " + sc.h + "\n" : "") + sc.s.map(x => x.t + (x.k === "h" ? "" : " (" + PL(x) + ")")).join("\n")).join("\n\n"), fn + ".txt");
    if (f === "anki") return save(BOM + "#separator:comma\n#html:true\n#tags column:3\n" + RES.filter(sc => sc.h && sc.s.length).map(sc => [csvQ(X(sc.h) + "<br><small>" + X(t) + "</small>"), csvQ("<ul>" + sc.s.slice(0, 8).map(x => "<li>" + X(x.t) + ` <a href="${pgU(b.id, x.p)}">${PL(x)}</a></li>`).join("") + "</ul><small>" + (S0.ai ? "بتصرف يسير" : "بنص المؤلف") + "</small>"), csvQ(S0.ai ? "مختصر_بتصرف" : "بنص_المؤلف")].join(",")).join("\n"), fn + ".anki.csv", "text/csv;charset=utf-8");
    if (f === "html") { const toc = RES.filter(sc => sc.h).map((sc, i) => `<li><a href="#s${i}">${X(sc.h)}</a> <small>ص ${ar(sc.p)}</small></li>`).join(""); let k = 0;
      return openPrint(page({ title: fn, ctitle: t, kind: "summ", author: au, sub, url, print: 0, body: `<h1>${X(fn)}</h1><p class="meta">${X(au)} • ${X(sub)} • ${ar(A.sw || 0)} كلمة</p>${S0.ai ? '<p class="warn">مختصر أعدّته المكتبة بتصرف يسير قريب من ألفاظ المؤلف، وليس بنصه؛ فارجع إلى الأصل عند النقل، ولكل فقرة موضعها في الأصل.</p>' : '<p class="warn">جمل منتقاة من الكتاب بلفظ المؤلف، ولكل جملة رقم صفحتها.</p>'}${toc ? `<h2>الفهرس</h2><ol class="toc">${toc}</ol>` : ""}
${RES.map(sc => `<section class="ch">${sc.h ? `<h2 id="s${k++}">${X(sc.h)}</h2>` : ""}${sc.s.map(x => x.k === "h" ? `<h3>${X(x.t)}</h3>` : `<p class="${x.key ? "key" : ""}${x.k === "li" ? " li" : ""}">${X(x.t)}${x.k === "h" ? "" : ` <a class="pg" href="${pgU(b.id, x.p)}">${PL(x)}</a>`}</p>`).join("")}</section>`).join("")}<p class="noprint"><button onclick="print()">🖨 طباعة / حفظ PDF</button></p>`,
        css: `.toc{columns:2;font:10.5pt 'Readex Pro',sans-serif}.ch p{margin:4px 0;text-align:justify}.li{padding-right:16px;position:relative}.li::before{content:"◆";position:absolute;right:0;color:#b88a2e;font-size:.7em;top:.5em}.key{background:#fdf6e3;border:1px solid #ecd9a8;border-radius:6px;padding:2px 10px}.pg{font:9pt 'Readex Pro',sans-serif;color:#1e4b75;border:0;white-space:nowrap}.warn{background:#eef4fa;border-radius:8px;padding:6px 12px;font-size:.9em}button{font:600 12pt 'Readex Pro',sans-serif;padding:10px 18px;border-radius:10px;border:0;background:#1e4b75;color:#fff;cursor:pointer}` })); }
  }

  // ---------- الكراسة ----------
  const KR = {
    html: { t: "نسخة نصية منسقة (HTML/PDF)", d: "كل مكونات الكراسة نصًّا قابلًا للبحث والنسخ والقراءة بقارئ الشاشة، بغلاف وروابط صفحات", ic: "📄" },
    docx: { t: "Word", d: "الكراسة نصًّا بجداولها وقوائمها، قابلة للتحرير", ic: "📝" },
    anki: { t: "بطاقات Anki (CSV)", d: "التعريفات وأسئلة المراجعة بطاقاتٍ للحفظ المتباعد", ic: "🗂" },
    md: { t: "Markdown", d: "النص المنظم بجداوله", ic: "Ⓜ" }
  };
  const blkMd = (x, id) => { const pg = p => p ? ` ([ص ${ar(p)}](${pgU(id, p)}))` : "", mapMd = (n, d) => (typeof n === "string" ? "  ".repeat(d) + "- " + n + "\n" : "  ".repeat(d) + "- " + n.t + "\n" + (n.c || []).map(c => mapMd(c, d + 1)).join(""));
    switch (x.k) {
      case "def": return "### التعريفات\n" + (x.items || []).map(d => `- **${d.t}**: ${d.d}${pg(d.p)}`).join("\n");
      case "table": return (x.t ? "### " + x.t + "\n" : "") + "| " + (x.head || []).join(" | ") + " |\n|" + (x.head || []).map(() => "---").join("|") + "|\n" + (x.rows || []).map(r => "| " + r.map(c => String(c).replace(/\|/g, "/")).join(" | ") + " |").join("\n");
      case "compare": return (x.t ? "### " + x.t + "\n" : "") + `| وجه المقارنة | ${x.a || ""} | ${x.b || ""} |\n|---|---|---|\n` + (x.rows || []).map(r => "| " + r.map(c => String(c).replace(/\|/g, "/")).join(" | ") + " |").join("\n");
      case "points": case "steps": return (x.t ? "### " + x.t + "\n" : "") + (x.items || []).map((it, i) => (x.k === "steps" ? ar(i + 1) + ". " : "- ") + (typeof it === "string" ? it : it.t || "")).join("\n");
      case "map": return "### " + (x.t || "خريطة ذهنية") + "\n- " + (x.root || "") + "\n" + (x.c || []).map(c => mapMd(c, 1)).join("");
      case "quote": return "> " + (x.t || "") + (x.src ? "\n> — " + x.src : "") + pg(x.p);
      case "note": return "> **تنبيه:** " + (x.t || "");
      case "sum": return "**الخلاصة:** " + (x.t || "");
      case "qs": return "### أسئلة المراجعة\n" + (x.items || []).map((q, i) => `${ar(i + 1)}. ${q.q}\n   - الجواب: ${q.a}`).join("\n");
      default: return x.t ? String(x.t) : "";
    } };
  async function krOut(id, f) {
    const K = await getJ("kurrasa/" + id + ".json"); if (!K) return toast("الكراسة غير متاحة"); const t = K.t, au = K.a || "", url = ORG() + "/kurrasat/" + encodeURIComponent(id), fn = "كراسة " + t;
    const md = `# كراسة: ${t}\n${au}\n\n${K.s || ""}\n\n` + ((K.goals || []).length ? "## أهداف الكراسة\n" + K.goals.map(g => "- " + g).join("\n") + "\n\n" : "") + (K.secs || []).map((s, i) => `## ${ar(i + 1)}. ${s.t}${s.p ? ` (ص ${ar(s.p[0])}–${ar(s.p[1])})` : ""}\n${s.lead || ""}\n\n` + (s.blocks || []).map(x => blkMd(x, id)).filter(Boolean).join("\n\n")).join("\n\n") + ((K.qs || []).length ? "\n\n## أسئلة وأجوبة عامة\n" + K.qs.map((q, i) => `${ar(i + 1)}. ${q.q}\n   - ${q.a}`).join("\n") : "");
    if (f === "md") return save(md + `\n\n---\n${SITE} — ${url}\n`, fn + ".md", "text/markdown;charset=utf-8");
    if (f === "docx") { if (typeof DOCX === "undefined") return toast("أداة Word غير محمّلة بعد");
      const pages = md.split(/\n(?=## )/).map((tx, i) => ({ i: i + 1, t: tx.replace(/^> /gm, "").replace(/\*\*/g, "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/^(\s*)(\d+|[٠-٩]+)\. /gm, "$1- ").replace(/^\s{3}- /gm, "  - "), l: "" }));
      return save(await DOCX.build({ title: "كراسة: " + t, author: au, pages, toc: [], opt: { fn: 0, toc: 0 }, url, site: SITE, siteUrl: HOST, fmt: { c1: "0F5C4D" } }), fn + ".docx"); }
    if (f === "anki") { const rows = []; (K.secs || []).forEach(s => (s.blocks || []).forEach(x => { if (x.k === "def") (x.items || []).forEach(d => rows.push([d.t, d.d + (d.p ? ` <a href="${pgU(id, d.p)}">ص ${ar(d.p)}</a>` : ""), "تعريف"])); if (x.k === "qs") (x.items || []).forEach(q => rows.push([q.q, q.a, "مراجعة"])); }));
      (K.qs || []).forEach(q => rows.push([q.q, q.a, "عام"])); return save(BOM + "#separator:comma\n#html:true\n#tags column:3\n" + rows.map(r => [csvQ(X(r[0])), csvQ(r[1].includes("<a ") ? r[1] : X(r[1])), csvQ("كراسة_" + r[2])].join(",")).join("\n"), fn + ".anki.csv", "text/csv;charset=utf-8"); }
    if (f === "html") { const C = KINDS.kurrasa.c1, blk = x => { const pg = p => p ? ` <a class="pg" href="${pgU(id, p)}">ص ${ar(p)}</a>` : "", mapH = n => typeof n === "string" ? `<li>${X(n)}</li>` : `<li>${X(n.t)}${(n.c || []).length ? `<ul>${n.c.map(mapH).join("")}</ul>` : ""}</li>`;
        switch (x.k) {
          case "def": return `<div class="b def"><h4>التعريفات</h4><dl>${(x.items || []).map(d => `<dt>${X(d.t)}</dt><dd>${X(d.d)}${pg(d.p)}</dd>`).join("")}</dl></div>`;
          case "table": return `<div class="b"><h4>${X(x.t || "")}</h4><table><tr>${(x.head || []).map(h => `<th>${X(h)}</th>`).join("")}</tr>${(x.rows || []).map(r => `<tr>${r.map(c => `<td>${X(c)}</td>`).join("")}</tr>`).join("")}</table></div>`;
          case "compare": return `<div class="b"><h4>${X(x.t || "")}</h4><table><tr><th>وجه المقارنة</th><th>${X(x.a || "")}</th><th>${X(x.b || "")}</th></tr>${(x.rows || []).map(r => `<tr>${r.map(c => `<td>${X(c)}</td>`).join("")}</tr>`).join("")}</table></div>`;
          case "points": return `<div class="b pts"><h4>${X(x.t || "")}</h4><ul>${(x.items || []).map(i => `<li>${X(typeof i === "string" ? i : i.t)}</li>`).join("")}</ul></div>`;
          case "steps": return `<div class="b"><h4>${X(x.t || "")}</h4><ol class="steps">${(x.items || []).map(i => `<li>${X(typeof i === "string" ? i : i.t)}</li>`).join("")}</ol></div>`;
          case "map": return `<div class="b map"><h4>${X(x.t || "خريطة ذهنية")}</h4><ul class="tree"><li><b>${X(x.root || "")}</b><ul>${(x.c || []).map(mapH).join("")}</ul></li></ul></div>`;
          case "quote": return `<blockquote>${X(x.t || "")}${x.src ? `<cite>${X(x.src)}</cite>` : ""}${pg(x.p)}</blockquote>`;
          case "note": return `<div class="b note">⚠ ${X(x.t || "")}</div>`;
          case "sum": return `<div class="b sum"><b>الخلاصة:</b> ${X(x.t || "")}</div>`;
          case "qs": return `<div class="b qs"><h4>أسئلة المراجعة</h4><ol>${(x.items || []).map(q => `<li>${X(q.q)}<details><summary>الجواب</summary>${X(q.a)}</details></li>`).join("")}</ol></div>`;
          default: return x.t ? `<p>${X(x.t)}</p>` : "";
        } };
      return openPrint(page({ title: fn, ctitle: t, kind: "kurrasa", author: au, url, sub: cnt((K.secs || []).length, "قسم"), body: `<h1>كراسة: ${X(t)}</h1><p class="meta">${X(au)} • ${cnt((K.secs || []).length, "قسم")} • الأصل ${cnt(K.n || 0, "صفحة")}</p><p>${X(K.s || "")}</p>${(K.goals || []).length ? `<div class="b goals"><h4>أهداف الكراسة</h4><ul>${K.goals.map(g => `<li>${X(g)}</li>`).join("")}</ul></div>` : ""}
<h2>المحتويات</h2><ol class="toc">${(K.secs || []).map((s, i) => `<li><a href="#k${i}">${X(s.t)}</a></li>`).join("")}</ol>${(K.secs || []).map((s, i) => `<section class="sec pb" id="k${i}"><h2>${ar(i + 1)}. ${X(s.t)}${s.p ? ` <a class="pg" href="${pgU(id, s.p[0])}">ص ${ar(s.p[0])}–${ar(s.p[1])}</a>` : ""}</h2>${s.lead ? `<p class="lead">${X(s.lead)}</p>` : ""}${(s.blocks || []).map(blk).join("")}</section>`).join("")}<p class="noprint"><button onclick="print()">🖨 طباعة / حفظ PDF</button></p>`,
        css: `.b{border:1px solid #d9e6e1;border-radius:12px;padding:8px 14px;margin:10px 0;break-inside:avoid;background:#fff}.b h4{margin:0 0 4px;color:${C};font:700 12pt 'Readex Pro',sans-serif}.lead{font-size:1.05em;color:#33433e;border:1px solid color-mix(in srgb,#b88a2e 45%,#fff);padding-right:10px}
dt{font-weight:700;color:${C}}dd{margin:0 0 6px}table{width:100%;border-collapse:collapse;font-size:.92em}th{background:${C};color:#fff;padding:5px}td{border:1px solid #d6dfda;padding:5px;vertical-align:top}tr:nth-child(odd) td{background:#f7faf9}
.pts li::marker{color:#b88a2e}.steps{counter-reset:s}.tree,.tree ul{list-style:none;padding-right:16px;border-right:2px solid #cfe0d9;margin:2px 0}.tree li{margin:2px 0}blockquote{margin:10px 0;padding:8px 14px;background:#fbf6ea;border:1px solid color-mix(in srgb,#b88a2e 45%,#fff);border-radius:8px}cite{display:block;font-size:.85em;color:#7a6a4a}
.note{background:#fff4f0;border-color:#f0c7b8}.sum{background:#eef7f3}.pg{font:9pt 'Readex Pro',sans-serif;color:${C};border:0;white-space:nowrap}.toc{columns:2;font:10.5pt 'Readex Pro',sans-serif}details{font-size:.92em;color:#33433e}summary{cursor:pointer;color:${C}}
button{font:600 12pt 'Readex Pro',sans-serif;padding:10px 18px;border-radius:10px;border:0;background:${C};color:#fff;cursor:pointer}@media print{details{display:block}details>summary{display:none}}` })); }
  }

  // ---------- المقارنة جنبًا إلى جنب ----------
  const CM = { pdf: { t: "PDF جنبًا إلى جنب", d: "الموضعان في عمودين بغلاف، وروابط صفحتيهما", ic: "📄" }, md: { t: "Markdown", d: "النصان بعنوانيهما وإحالتيهما", ic: "Ⓜ" } };
  function cmOut(f, C) {
    if (f === "res" && C) { // المقارنة العلمية: الغلاف، ومقياس الاتفاق، والجدول الجامع، ثم المحاور بإحالاتها المطلقة
      const R = C.result || {}, bn = id => { const b = bk(id); return b ? bTitle(b, id) : id; }, rl = r => { const m = /^([^:\s]+):(\d+)$/.exec(String(r || "").trim()); return m ? `<a class="pg" href="${X(pgU(m[1], m[2]))}">${X(shortT(bn(m[1]), 32))}، ص ${ar(m[2])}</a>` : ""; }, rs = a => (a || []).map(rl).join(" ");
      const ax = R.axes || [], ids = [...new Set([...(C.books || []), ...ax.flatMap(a => (a.differ || []).flatMap(x => (x.views || []).map(v => v.book)))])].filter(Boolean);
      const gauge = ax.map(a => { const g = (a.agree || []).length, d = (a.differ || []).length; return `<tr><td>${X(a.axis || "")}</td><td><div class="gb"><i class="g" style="flex:${g || .001}">${g ? ar(g) : ""}</i><i class="d" style="flex:${d || .001}">${d ? ar(d) : ""}</i></div></td></tr>`; }).join("");
      const mx = ax.flatMap(a => (a.differ || []).map(x => `<tr><th>${X(x.point || "")}<small>${X(a.axis || "")}</small></th>${ids.map(id => { const v = (x.views || []).find(y => y.book === id); return `<td>${v ? X(v.view || "") + " " + rs(v.refs) : "—"}</td>`; }).join("")}</tr>`)).join("");
      const body = `<h1>${X(C.title || "مقارنة علمية")}</h1><p class="meta">${ids.map(id => X(bn(id))).join(" • ")}</p><p class="warn">مقارنة آلية من مقتطفات أبواب الكتب في المكتبة؛ عبارات المواقف خلاصات لا ألفاظ المؤلفين، وما وُصف بأنه «لا يتعرض له» معناه أنه لم يظهر في المواضع المفحوصة. راجع المواضع المحال إليها قبل الاعتماد عليها أو نسبة قول إلى مؤلف.</p>${R.summary ? `<p class="brief">${X(R.summary)}</p>` : ""}<h2>مقياس الاتفاق والاختلاف</h2><table class="gt">${gauge}</table><p class="lg"><span class="g">■ اتفاق</span> <span class="d">■ اختلاف</span></p>${mx ? `<h2>الجدول الجامع لأوجه الاختلاف</h2><table class="mx"><tr><th>المسألة</th>${ids.map(id => `<th>${X(bn(id))}</th>`).join("")}</tr>${mx}</table>` : ""}
<h2 class="pb">تفصيل المحاور</h2>${ax.map(a => `<h3>${X(a.axis || "")}</h3>${(a.agree || []).length ? `<p><b>✅ أوجه الاتفاق</b></p><ul>${a.agree.map(x => `<li>${X(x.point || "")} ${rs(x.refs)}</li>`).join("")}</ul>` : ""}${(a.differ || []).length ? `<p><b>↔️ أوجه الاختلاف</b></p><ul>${a.differ.map(x => `<li>${X(x.point || "")}<ul>${(x.views || []).map(v => `<li><b>${X(bn(v.book))}:</b> ${X(v.view || "")} ${rs(v.refs)}</li>`).join("")}</ul></li>`).join("")}</ul>` : ""}`).join("")}${R.notes ? `<p class="meta">${X(R.notes)}</p>` : ""}`;
      return openPrint(page({ title: C.title || "مقارنة علمية", kind: "cmp", author: ids.map(bn).join(" • ").slice(0, 120), sub: cnt(ax.length, "محور"), url: C.id ? ORG() + "/compare?id=" + C.id : ORG() + "/compare?ai=1", print: 1, body,
        css: `.brief{background:#f4f1fa;border-radius:8px;padding:8px 14px}.gt{width:100%;border-collapse:collapse;font:10.5pt 'Readex Pro',sans-serif}.gt td{padding:4px 6px;border-bottom:1px solid #eee}.gt td:first-child{width:40%}.gb{display:flex;height:20px;border-radius:5px;overflow:hidden}.gb i{display:grid;place-items:center;color:#fff;font-style:normal;font-size:9pt;-webkit-print-color-adjust:exact;print-color-adjust:exact}.g{background:#2e7d4f;color:#2e7d4f}.d{background:#a3462f;color:#a3462f}.gb .g,.gb .d{color:#fff}.lg{font:9.5pt 'Readex Pro',sans-serif}.lg span{background:none}
.mx{width:100%;border-collapse:collapse;font-size:11pt;line-height:1.6}.mx th,.mx td{border:1px solid #cfc6dc;padding:5px 8px;vertical-align:top;text-align:right}.mx tr:first-child th{background:#4a3a6b;color:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}.mx th small{display:block;font:8.5pt 'Readex Pro',sans-serif;color:#7a6a8a}.mx tr:nth-child(even) td{background:#faf8fd}
.pg{font:8.5pt 'Readex Pro',sans-serif;color:#1e4b75;border:0;white-space:nowrap}.warn{background:#eef4fa;border-radius:8px;padding:6px 12px;font-size:.9em}h3{border:1px solid color-mix(in srgb,#4a3a6b 45%,#fff);padding-right:8px}` }));
    }
    const a = document.getElementById("cmpA"), b = document.getElementById("cmpB"); if (!a || !b || !a.querySelector(".cmpt") || !b.querySelector(".cmpt")) return toast("اعرض الموضعين أولًا ثم حمّل المقارنة");
    const q = (typeof parse === "function" && parse().q) || {}, term = q.q || "", side = el => { const h = (el.querySelector("h3") || {}).textContent || "", ln = el.querySelector(".mut a"), href = ln ? ORG() + "/" + ln.getAttribute("href").replace(/^#\//, "") : ORG(); return { h, au: ((el.querySelector(".mut") || {}).textContent || "").split("•")[0].trim(), pg: ln ? ln.textContent : "", href, ps: [...el.querySelectorAll(".cmpt p")].map(p => p.textContent.trim()).filter(Boolean) }; };
    const A1 = side(a), B1 = side(b), t = (term ? "«" + term + "» بين " : "مقارنة: ") + A1.h + " و" + B1.h;
    if (f === "md") return save(`# ${t}\n\n| ${A1.h} | ${B1.h} |\n|---|---|\n| ${A1.au} — [${A1.pg}](${A1.href}) | ${B1.au} — [${B1.pg}](${B1.href}) |\n\n## ${A1.h}\n\n${A1.ps.join("\n\n")}\n\n## ${B1.h}\n\n${B1.ps.join("\n\n")}\n\n---\n${SITE}\n`, "مقارنة " + safe(term || A1.h) + ".md", "text/markdown;charset=utf-8");
    const col = s => `<section><h2>${X(s.h)}</h2><p class="meta">${X(s.au)} — <a href="${X(s.href)}">${X(s.pg)} ↗</a></p>${s.ps.map(p => `<p>${term ? X(p).split(X(term)).join(`<mark>${X(term)}</mark>`) : X(p)}</p>`).join("")}</section>`;
    openPrint(page({ title: t, kind: "cmp", author: A1.h + " • " + B1.h, sub: term ? "المسألة: " + term : "", url: ORG() + "/compare?" + new URLSearchParams({ a: q.a || "", b: q.b || "", q: term }), print: 1, body: `<h1>${X(t)}</h1><div class="two">${col(A1)}${col(B1)}</div>`, css: `.two{display:grid;grid-template-columns:1fr 1fr;gap:18px}.two section{border-top:4px solid #7a4512;padding-top:4px}.two p{text-align:justify;margin:4px 0;font-size:12pt}mark{background:#f6e3b4}` }));
  }

  // ---------- مركز التحميل ----------
  const SETS = { quiz: QZ, tashjir: TJ, summ: SM, kurrasa: KR, cmp: CM };
  function dl(kind, id) {
    const K = KINDS[kind], F = SETS[kind]; if (!K || !F) return; const b = id ? bk(id) : null, tt = kind === "summ" && window.__sum ? bTitle(window.__sum.b) : kind === "cmp" ? "المقارنة الحالية" : (b ? bTitle(b, id) : (document.querySelector("main h2") || {}).textContent || id || "");
    const lvl = kind === "quiz" ? `<fieldset class="skf"><legend>المستوى</legend>${[["all", "كل المستويات"], ["easy", "سهل"], ["mid", "متوسط"], ["hard", "متقدم"]].map(([k, l], i) => `<label class="inl"><input type="radio" name="lv" value="${k}"${(((typeof parse === "function" && parse().q) || {}).l || "all") === k || (!i && !(((typeof parse === "function" && parse().q) || {}).l)) ? " checked" : ""}> ${l}</label>`).join("")}</fieldset><label>الاسم على الورقة (اختياري) <input name="nm" autocomplete="name"></label>` : "";
    openSheet("⬇ مركز التحميل — " + K.n, `<form id="skdl" data-form="noop" class="skdl"><div class="skdlh"><span class="skdlc">${cover({ kind, title: tt, author: b ? bAuth(b) : "", w: 160 })}</span><div><b>${X(tt)}</b><p class="mut">اختر الصيغة: كل ملف بغلاف المكتبة، وروابطه إلى مواضعها في الموقع.</p>
      <label>نمط الغلاف <select name="st">${STYLES.map(([k, l]) => `<option value="${k}"${k === style() ? " selected" : ""}>${l}</option>`).join("")}</select></label></div></div>${lvl}
      <div class="skfmts">${Object.entries(F).map(([k, v]) => `<button type="button" class="skfmt" data-skf="${k}"><i>${v.ic}</i><b>${X(v.t)}</b><small>${X(v.d)}</small></button>`).join("")}<button type="button" class="skfmt" data-skf="cover"><i>🖼</i><b>الغلاف صورة PNG</b><small>غلاف عالي الدقة (١٢٠٠×١٦٠٠) للنشر والمشاركة</small></button></div></form>`);
    const fm = $("#skdl"); fm.st.onchange = () => { S.skStyle = fm.st.value; if (typeof saveS === "function") saveS(); fm.querySelector(".skdlc").innerHTML = cover({ kind, title: tt, author: b ? bAuth(b) : "", w: 160 }); };
    fm.onclick = async e => { const bt = e.target.closest("[data-skf]"); if (!bt) return; const f = bt.dataset.skf, lv = fm.lv ? fm.lv.value : "", nm = fm.nm ? fm.nm.value.trim() : ""; bt.disabled = true;
      try {
        if (f === "cover") save(await coverPng({ kind, title: tt, author: b ? bAuth(b) : "", sub: kind === "quiz" && lv && lv !== "all" ? "المستوى: " + LV[lv] : "" }), "غلاف " + K.t + " — " + tt + ".png");
        else if (kind === "quiz") await quizOut(id, f, lv, nm); else if (kind === "tashjir") await tjOut(id, f); else if (kind === "summ") smOut(f); else if (kind === "kurrasa") await krOut(id, f); else cmOut(f);
      } catch (x) { toast("تعذر إعداد الملف: " + x.message); } finally { bt.disabled = false; } };
  }

  // ---------- زر مركز التحميل في صفحات الأدوات (يُضاف بعد الرسم دون تعديل ملفاتها) ----------
  function inject() {
    const P = (typeof parse === "function" ? parse() : { p: [], q: {} }), p = P.p || [], q = P.q || {}, main = document.querySelector("main"); if (!main || main.querySelector(".skbar")) return;
    let k = "", id = "";
    if (p[0] === "quizzes" && p[1] && main.querySelector(".qz")) { k = "quiz"; id = p[1]; }
    else if (p[0] === "tashjir" && p[1] && main.querySelector("#tjwrap")) { k = "tashjir"; id = p[1]; }
    else if (p[0] === "summary" && q.b && main.querySelector(".sumtx")) { k = "summ"; id = q.b; }
    else if (p[0] === "kurrasat" && p[1] && main.querySelector(".kurtools")) { k = "kurrasa"; id = p[1]; }
    else if (p[0] === "compare" && q.a && q.b && !q.ai && !q.pub && main.querySelector(".cmp")) { k = "cmp"; }
    if (!k) return; const h = k === "kurrasa" ? main.querySelector(".kurtools") : main.querySelector("h2"); if (!h) return;
    h.insertAdjacentHTML(k === "kurrasa" ? "beforeend" : "afterend", `<div class="skbar noprint"><button class="btn p s" data-skdl="${k}" data-id="${X(id)}">⬇ مركز التحميل: كل الصيغ</button><small class="mut">${Object.values(SETS[k]).map(v => v.t.replace(/\s*\(.*\)/, "")).slice(0, 5).join(" • ")}…</small></div>`);
  }
  let tm = 0; const later = () => { clearTimeout(tm); tm = setTimeout(inject, 400); };
  addEventListener("hashchange", later); addEventListener("popstate", later);
  const mo = () => { const m = document.querySelector("main"); if (m) new MutationObserver(later).observe(m, { childList: true, subtree: false }); else setTimeout(mo, 500); }; mo();
  document.addEventListener("click", e => { const b = e.target.closest("[data-skdl],[data-skst],[data-sksample]"); if (!b) return; e.preventDefault();
    if (b.dataset.skdl) return dl(b.dataset.skdl, b.dataset.id);
    if (b.dataset.skst) { S.skStyle = b.dataset.skst; if (typeof saveS === "function") saveS(); return hub({}); }
    const [kd, id, f] = b.dataset.sksample.split("|"); if (kd === "quiz") quizOut(id, f, "easy"); else if (kd === "tashjir") tjOut(id, f); else if (kd === "kurrasa") krOut(id, f); });

  // ---------- صفحة «أدوات الدراسة» ----------
  const MODES = {
    kurrasa: [["الأنماط", "مفصّلة • متوسطة • موجزة (نحو صفحة لكل عشر صفحات من الأصل)"], ["المكونات", "تمهيد لكل قسم، أهم المسائل، تعريفات، جداول ومقارنات، خرائط ذهنية، خطوات، نصوص بلفظها، تنبيهات، خلاصة، أسئلة مراجعة"], ["السمات", "سمة ألوان وخطوط لكل كراسة (حرية التصميم)"]],
    tashjir: [["المستويات", "عام للكتاب • متوسط للأبواب والفصول • تفصيلي للموضوعات ونقاطها"], ["أنماط العرض", "قوائم • شعاعية • خرائط ذهنية • لوحة بيانية • متنوع"], ["النطاق", "الكتاب كاملًا أو نطاق صفحات أو فصل واحد"]],
    quiz: [["المستويات", "سهل (١٥ سؤالًا بتلميح) • متوسط (٣٠) • متقدم (٥٠ بلا مساعدة)"], ["أنواع الأسئلة", "اختيار من متعدد • صح أم خطأ • أكمل"], ["بعد الإجابة", "التعليل، وعبارة الكتاب، ورقم الصفحة، وشهادة إتمام"]],
    summ: [["الدرجات", "نحو النصف • الربع • العُشر • الأفكار المحورية"], ["الطريقان", "مختصر محرَّر بتصرف يسير • جمل منتقاة بنص المؤلف"], ["الإضافات", "تشجير كل فصل وخريطته، والكتاب كاملًا مختصرًا مع التشجير"]],
    cmp: [["الطرق", "جنبًا إلى جنب في مسألة • مقارنة علمية موسعة بين كتابين فأكثر • المقارنات المنشورة"], ["التوثيق", "كل موضع برقم صفحته وإحالة جاهزة"]]
  };
  const FMT_COLS = ["PDF بغلاف", "Word", "صور PNG", "HTML تفاعلي", "Markdown", "Anki / Quizlet", "Moodle", "OPML / FreeMind", "JSON"];
  const FMT_ROWS = { kurrasa: [1, 1, 1, 1, 1, 1, 0, 0, 0], tashjir: [1, 0, 1, 1, 1, 0, 0, 1, 1], quiz: [1, 1, 1, 1, 1, 1, 1, 0, 1], summ: [1, 1, 0, 1, 1, 1, 0, 0, 0], cmp: [1, 1, 0, 0, 1, 0, 0, 0, 0] };
  // مداخل بحسب غاية الدارس (المراجعة التصميمية): افهم، احفظ وراجع، اختبر نفسك، قارن
  const GOALS = [["📖", "ادرس الكتاب بابًا بابًا", "مجلس المدارسة: اختر الكتاب ثم الباب، واجمع أدواته في جلسة واحدة بخطة وتقدم محفوظ.", [["#/madarasa", "مجلس المدارسة"]]], ["🧭", "افهم الكتاب", "ابنِ صورة الكتاب في ذهنك: أبوابه وفروعه ثم أفكاره الكبرى.", [["#/tashjir", "التشجير"], ["#/summary", "المختصر"], ["#/kurrasat", "الكراسة"]]],
    ["🔁", "احفظ وراجع", "استرجع ما قرأت قبل أن تراه: تحدي الشجرة، وتذكّر واكشف، والبطاقات.", [["#/kurrasat", "وضع المذاكرة"], ["#/hifz", "المراجعة المتباعدة"]]],
    ["🎯", "اختبر نفسك", "ثلاثة مستويات بتعليل وإحالة، وبنك لأخطائك يعيدها حتى تتقنها.", [["#/quizzes", "الاختبارات"]]],
    ["⚖️", "قارن", "مسألة بين كتابين جنبًا إلى جنب، أو مقارنة علمية بمحاورها.", [["#/compare", "المقارنة"], ["#/compare?ai=1", "المقارنة العلمية"]]]];
  // «تابع مذاكرتك»: من التقدم المحفوظ على الجهاز (أبواب المختصر، تحدي الشجرة، بنك الأخطاء)
  function resume() { const it = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i), m = /^(sumst|tjch):([^:]+)/.exec(k || ""); if (!m) continue; const b = bk(m[2]); if (!b) continue;
        if (m[1] === "sumst") { const n = Object.keys(JSON.parse(localStorage.getItem(k) || "{}")).length; if (n) it.push([`#/summary?b=${encodeURIComponent(m[2])}&r=25`, bTitle(b, m[2]), "المختصر: أتممت " + cnt(n, "باب", "acc")]); }
        else { const v = JSON.parse(localStorage.getItem(k) || "null"); if (v) it.push([`#/tashjir/${encodeURIComponent(m[2])}?lvl=${k.split(":")[2] || 2}`, bTitle(b, m[2]), "تحدي الشجرة: آخر نتيجة " + ar(v.pc) + "٪"]); } } } catch (e) { }
    const qb = (typeof S !== "undefined" && S.qbank) || {}; Object.keys(qb).forEach(id => { const n = (qb[id] || []).length, b = bk(id); if (n && b) it.push([`#/quizzes/${encodeURIComponent(id)}?l=wrong`, bTitle(b, id), "بنك أخطائي: " + cnt(n, "سؤال")]); });
    if (!it.length) return ""; return `<h2 class="sksec">تابع مذاكرتك</h2><div class="skresume">${it.slice(0, 6).map(([u, t, d]) => `<a href="${u}"><b>${X(t)}</b><span>${X(d)}</span></a>`).join("")}</div>`; }
  async function hub(q) {
    if (typeof document !== "undefined") document.title = "أدوات الدراسة — " + SITE;
    const [kl, tl, qi, sl] = await Promise.all([getJ("kurrasa/_list.json"), getJ("tashjir/_list.json"), getJ("quizzes/index.json"), getJ("summ/_list.json")]);
    const ok = (L, admin) => Object.entries(L || {}).filter(([, v]) => v && (v.ok || admin)), adm = typeof isAdmin === "function" && isAdmin();
    const KL = ok(kl, adm), TL = ok(tl, adm), QI = ((qi || {}).items || []).filter(x => x.n > 0 && bk(x.b)), SL = Object.entries(sl || {});
    const N = { kurrasa: KL.length, tashjir: TL.length, quiz: QI.length, summ: SL.length, cmp: null };
    // عينة جامعة: كتاب له كراسة وتشجير واختبار
    const qset = new Set(QI.map(x => x.b)), tset = new Set(TL.map(x => x[0])), smp = (KL.find(([k]) => qset.has(k) && tset.has(k)) || KL.find(([k]) => qset.has(k)) || KL[0] || [])[0];
    const sb = smp && bk(smp), sT = sb ? bTitle(sb, smp) : (kl && smp ? kl[smp].t : ""), sA = sb ? bAuth(sb) : "";
    const st = style(), card = k => { const K = KINDS[k]; return `<article class="sktool sk-${k}"><a class="skcv" href="${K.u}">${cover({ kind: k, title: K.n, author: k === "path" ? "مبتدئ • متوسط • متقدم" : N[k] != null ? (N[k] ? cnt(N[k], "كتاب") : "قيد الإعداد") : "اختر كتابين والمسألة", w: 240 })}</a>
      <div><h3><a href="${K.u}">${K.n}</a></h3><p>${K.d}</p><dl>${(MODES[k] || []).map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join("")}</dl><p class="skf2">${Object.values(SETS[k] || { g: { ic: "📄", t: "دليل المسار PDF" }, w: { ic: "🗓", t: "خطة أسبوعية ومراجعة متباعدة" } }).map(v => `<span>${v.ic} ${X(v.t.replace(/\s*\(.*\)/, ""))}</span>`).join("")}<span>🖼 الغلاف PNG</span></p></div></article>`; };
    view(`<section class="skhub"><header class="skhero"><div><h1>أدوات الدراسة</h1><p>كراسات وتشجير واختبارات ومختصرات ومقارنات من نصوص كتب المكتبة نفسها، بأغلفة موحدة الهوية، وكل منتج يُقرأ في الموقع ويُحمَّل بالصيغة التي تناسبك: PDF للطباعة، Word للتحرير، HTML تفاعلي يعمل بلا إنترنت، وصيغ بطاقات الحفظ وأنظمة التعلم والخرائط الذهنية.</p>
      <p class="skstats">${[["kurrasa", "كراسة"], ["tashjir", "تشجير"], ["quiz", "كتاب باختبارات"], ["summ", "مختصر محرَّر"]].map(([k, l]) => `<a href="${KINDS[k].u}"><b>${ar(N[k] || 0)}</b><span>${l}</span></a>`).join("")}</p></div>
      <div class="skfan" aria-hidden="true">${["kurrasa", "tashjir", "quiz", "summ"].map((k, i) => `<span style="--i:${i}">${cover({ kind: k, title: sT || KINDS[k].n, author: sA, w: 200 })}</span>`).join("")}</div></header>
      <h2 class="sksec">ماذا تريد أن تصنع بالكتاب؟</h2><div class="skgoals">${GOALS.map(([ic, t, d, ls]) => `<div class="skgoal"><span class="skgi" aria-hidden="true">${ic}</span><h3>${t}</h3><p>${d}</p><p class="skgl">${ls.map(([u, l]) => `<a href="${u}">${l}</a>`).join("")}</p></div>`).join("")}</div>
      ${resume()}
      <h2 class="sksec">الأدوات وأنماطها</h2><div class="sktools">${Object.keys(KINDS).map(card).join("")}</div>
      <details class="skpro"><summary>للمعلمين والطباعة: أنماط الأغلفة وصيغ التحميل</summary>
      <h2 class="sksec">نمط الأغلفة</h2><p class="mut">يسري على بطاقات الكراسات والتشجير والاختبارات وعلى أغلفة الملفات المحمّلة، ويُحفظ على جهازك.</p>
      <div class="skstyles" role="radiogroup" aria-label="نمط الأغلفة">${STYLES.map(([k, l]) => `<button role="radio" aria-checked="${k === st}" data-skst="${k}">${cover({ kind: "kurrasa", title: sT || "عنوان الكتاب", author: sA, style: k, w: 150 })}<b>${l}</b></button>`).join("")}</div>
      <h2 class="sksec">صيغ التحميل</h2><div class="sktblw"><table class="sktbl"><thead><tr><th>الأداة</th>${FMT_COLS.map(c => `<th>${c}</th>`).join("")}</tr></thead><tbody>${Object.keys(FMT_ROWS).map(k => `<tr><th><a href="${KINDS[k].u}">${KINDS[k].n}</a></th>${FMT_ROWS[k].map(v => `<td>${v ? '<span class="y" aria-label="متاح">●</span>' : '<span class="n" aria-label="غير متاح">—</span>'}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
      <p class="mut">كل PDF وHTML يبدأ بغلاف الأداة، وعناوينه وأرقام صفحاته روابط مطلقة تقود إلى مواضعها في الموقع. صيغة Anki تُستورد من «ملف ← استيراد»، وGIFT وAiken من «بنك الأسئلة ← استيراد» في Moodle، وملف ‎.mm يفتحه FreeMind وXMind.</p>
      </details>
      ${smp ? `<h2 class="sksec">عينات جاهزة: ${X(sT)}</h2><div class="sksamples">
        ${qset.has(smp) ? `<div><b>${KINDS.quiz.n}</b>${[["pdf", "ورقة اختبار PDF"], ["html", "اختبار تفاعلي"], ["gift", "Moodle GIFT"], ["anki", "Anki"]].map(([f, l]) => `<button class="btn s" data-sksample="quiz|${X(smp)}|${f}">${l}</button>`).join("")}<a class="btn s" href="#/quizzes/${X(smp)}">افتح الاختبار</a></div>` : ""}
        ${tset.has(smp) ? `<div><b>${KINDS.tashjir.n}</b>${[["mm", "FreeMind/XMind"], ["opml", "OPML"], ["html", "مخطط تفاعلي"], ["md", "Markdown"]].map(([f, l]) => `<button class="btn s" data-sksample="tashjir|${X(smp)}|${f}">${l}</button>`).join("")}<a class="btn s" href="#/tashjir/${X(smp)}">افتح التشجير</a></div>` : ""}
        <div><b>${KINDS.kurrasa.n}</b>${[["html", "نسخة نصية منسقة"], ["docx", "Word"], ["anki", "Anki"], ["md", "Markdown"]].map(([f, l]) => `<button class="btn s" data-sksample="kurrasa|${X(smp)}|${f}">${l}</button>`).join("")}<a class="btn s" href="#/kurrasat/${X(smp)}">افتح الكراسة</a></div>
        <div><b>${KINDS.summ.n}</b><a class="btn s" href="#/summary?b=${X(smp)}&r=25">افتح المختصر ثم «مركز التحميل»</a></div></div>` : ""}
      <h2 class="sksec">أدوات مساندة</h2><div class="hubg">${[["#/hifz", "حفظ المتون", "brain", "مراجعة متباعدة"], ["#/paths", "المسارات العلمية", "route", "برامج متدرجة بشهادة"], ["#/qa", "سؤال وجواب", "messages-square", "أجوبة بنص الكتب"], ["#/lexicon", "معجم المصطلحات", "book-a", "التعريفات من الكتب"], ["#/mine", "دفتري", "notebook-pen", "فوائدك وملاحظاتك"], ["#/certs", "شهاداتي", "trophy", "إتمام الاختبارات والمسارات"]].map(([u, t, i, s]) => `<a class="happ" href="${u}"><span class="hai">${typeof ic === "function" ? ic(i, 28) : ""}</span><b>${t}</b><small>${s}</small></a>`).join("")}</div></section>`);
  }
  return { cover, thumb, coverPng, cnt, clip, shortT, dl, hub, quizOut, tjOut, krOut, smOut, cmOut, KINDS, STYLES, page, openPrint };
})();
