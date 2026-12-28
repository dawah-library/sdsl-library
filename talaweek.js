/* «خطتي هذا الأسبوع» في الطلائع (طلب المدير، ٢٨ ديسمبر ٢٠٢٦ — ق-٥٣): docs/tala-khitta.md. #/talaea/khitta?k=<المرحلة>&s=<b|g>
   مسار واحد يجمع الدراسة والأنشطة بلا تعارض: كل يوم له عمل قصير، من السبت إلى الجمعة، وكلها من درس الأسبوع وقيمته.
   - الدرس من منهج المرحلة (TLH.nextLesson)، والقصة والنشاط والقراءة والمفهوم وسؤال المحاسبة من data/tala-week.json (tools/tala-week.py يجدده أسبوعيًّا).
   - مهمة عملية واحدة للأسبوع (TQY.week) تظهر نفسها في الخطة والحقيبة واللقاء وصفحة القيمة، وتُعلَّم مرة واحدة.
   - واقعية: خمسة أيام من سبعة تكفي، والأسبوع المخفف ثلاثة (امتحان أو سفر أو مرض)، ولا يتراكم ما فات.
   - التنافس مع النفس ومع هدف الأسرة، بلا ترتيب بين الأطفال. والعبادات تُذكر ولا تُسجَّل ولا تُعد بالنجوم.
   المحفوظ في ملف الطفل: tw = {w الأسبوع، k، d الأيام، L الدروس المثبتة، task، lite، h: {أسبوع: [أيام، اكتمل]}}، ويُزامَن مع حساب الوالد (tala.js). */
const TWK = (() => {
  const DAYS = ["السبت", "الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة"];
  const NL = { t1: 1, t2: 2, t3: 2, t4: 1 };   // دروس الأسبوع بحسب طول منهج المرحلة
  const MIN = { t1: "١٥ دقيقة", t2: "٢٠ دقيقة", t3: "٣٠ دقيقة", t4: "٤٠ دقيقة" };
  const need = t => t.lite ? 3 : 5, cnt = t => Object.values(t.d || {}).filter(x => x === 1).length;
  const T = (s, g) => TQY.T(s, g || "b");
  const J = f => TLH.j1(f);
  const plural = (n, a) => n === 1 ? a[0] : n === 2 ? a[1] : n <= 10 ? toAr(n) + " " + a[2] : toAr(n) + " " + a[3];
  const days = n => n ? plural(n, ["يوم واحد", "يومان", "أيام", "يومًا"]) : "لا أيام بعد", weeksT = n => plural(n, ["أسبوع واحد", "أسبوعان", "أسابيع", "أسبوعًا"]);

  // سجل الأسبوع الجاري لطفل: أسبوع جديد يبدأ نظيفًا، وما مضى يبقى في h
  function recOf(s, k) {
    const w = TQY.wk(); let t = s.tw;
    if (!t || t.w !== w) t = s.tw = { w, k, d: {}, h: (t && t.h) || {} };
    if (k && t.k !== k) { t.k = k; delete t.L; }
    return t;
  }
  const rec = k => recOf(TLH.st(), k);
  const stars = n => { const Z = S.tala = S.tala || { stars: 0, done: {} }; Z.stars = (Z.stars || 0) + n; const el = document.getElementById("tstars"); if (el) el.textContent = toAr(Z.stars); };
  function count(t) { const n = cnt(t), ok = n >= need(t); t.h[t.w] = [n, ok ? 1 : 0]; Object.keys(t.h).sort((a, b) => a - b).slice(0, -80).forEach(x => delete t.h[x]); return ok; }
  // النجوم لأول تعليم فقط: d[i] = 1 منجز، 0 أُلغي بعد أن حُسب
  function mark(t, i, on) {
    if (i > TQY.wd()) return false; const first = t.d[i] === undefined;
    if (on === (t.d[i] === 1) || (!on && first)) return false;
    t.d[i] = on ? 1 : 0; if (on && first) stars(2);
    if (count(t) && !t.bon) { t.bon = 1; stars(5); return "week"; }
    return true;
  }

  async function week() { const D = await J("tala-week"), W = (D || {}).weeks || {}, w = TQY.wk(), ks = Object.keys(W).sort(); return W[w] || (ks.length ? W[ks[w % ks.length]] : null); }   // إن تأخر التجديد دارت الأسابيع المتاحة
  /* خطة الأسبوع: الدرس مثبت من أول فتح في الأسبوع، فلا يتبدل وسطه إذا أتمه الطفل */
  async function plan(k, g) {
    await TQY.load(); const D = await TLH.data(), t = rec(k), W0 = await week(), w = (W0 || {})[k] || null, all = k === "t4" ? await TLH.t4Lessons() : (D.lessons || {})[k] || [], dn = TLH.st().done[k] || [], idOf = x => x.id || x.b + ":" + x.p;
    let ls = (t.L || []).map(i => all.find(x => idOf(x) === i)).filter(Boolean);
    if (!ls.length && all.length) { const nx = all.filter(x => !TLH.isDone(x, dn)); ls = (nx.length ? nx : all).slice(0, NL[k]); t.L = ls.map(idOf); saveS(); }
    return { D, t, W0, w, ls, dn, idOf, s: w && (w.s || {})[g === "g" ? "g" : "b"], v: TQY.week() };
  }

  const SURA = "النبأ النازعات عبس التكوير الانفطار المطففين الانشقاق البروج الطارق الأعلى الغاشية الفجر البلد الشمس الليل الضحى الشرح التين العلق القدر البينة الزلزلة العاديات القارعة التكاثر العصر الهمزة الفيل قريش الماعون الكوثر الكافرون النصر المسد الإخلاص الفلق الناس".split(" ");
  // لعبة من باب الدرس نفسه: سورة الدرس في ألعاب القرآن، والأدب في الحقيبة…
  function game(k, x) {
    const c = (x || {}).c, L = (id, n, q) => ({ h: `#/talaea/games?g=${id}&k=${k}${q || ""}`, n });
    if (k === "t4") return [L("race", "سباق الدقيقة"), L("haqiba", "حقيبة الخير"), L("hadith", "أكمل الحديث"), L("lughz", "ألغاز")][TQY.wk() % 4];
    if (c === "quran") { const n = 78 + SURA.findIndex(z => strip(x.l).includes("سورة " + z)); return n >= 78 ? L(k === "t1" ? "ayah" : "order", (k === "t1" ? "أكمل الآية: سورة " : "رتّب آيات سورة ") + SURA[n - 78], "&s=" + n) : L("ayah", "أكمل الآية"); }
    if (c === "hadith") return k === "t1" ? L("tf", "صح أم خطأ") : k === "t2" ? L("hadith", "أكمل الحديث") : L("rawi", "راوي الحديث");
    if (c === "adab") return L("haqiba", "حقيبة الخير");
    if (c === "adhkar") return L("adhkar", "أذكار المسلم");
    if (c === "kawn") return k === "t1" ? L("memory", "ذاكرة الحروف") : L("lughz", "ألغاز");
    return L("quiz", "مسابقة المعرفة");
  }
  const artH = r => r.a ? "#/article/" + esc(r.a) : `#/book/${esc(r.b)}/${r.p || 1}`;
  const lesH = (x) => x.h || `#/book/${esc(x.b)}/${x.p}`;
  const lesT = (x, n) => `<p>${n || ""}<b>${esc(x.l)}</b>${x.s ? ` <span class="mut">«${TLH.SERIES[x.s]}» ${x.s === "asas" ? "المستوى" : "الجزء"} ${toAr(x.v)}، ص ${toAr(x.p)}${x.e > x.p ? " إلى " + toAr(x.e) : ""}</span>` : ` <span class="mut">من ${esc(x.from)}</span>`}</p>`;
  const go = (h, t, s) => `<a class="btn${s ? " s" : ""}" href="${h}">${t}</a>`;

  // أعمال كل يوم: [الأيقونة، العنوان، ما يُعمل، الأزرار]
  async function dayList(P, k, g, kd) {
    const { D, w, ls, v, t } = P, [QS, OD, HB] = await Promise.all([J("tala-qasas"), J("tala-outdoor"), J("tala-hadith")]), x = ls[0], y = ls[1];
    const st = ((QS || {}).items || []).find(z => z.id === P.s), od = ((OD || {}).items || []).find(z => z.id === (w || {}).o), h = TLH.hadithOf(HB, k, TQY.wk()), q0 = ls.flatMap(z => TLH.lessonQs(D, k, z)).slice(0, 4), q = q0.length || !(x && x.b) ? q0 : ((D.pool || {})[k] || []).filter(z => z.b === x.b && z.s === x.c && z.p < x.p && !/-{5}|…{2}/.test(z.q)).slice(-3),   // بلا أسئلة: مراجعة ما سبق من الباب نفسه
      gm = game(k, x), sq = g ? "&s=" + g : "";
    const read = w && w.r, c = w && w.c, qh = w && w.q && (g === "g" && w.q.g || w.q), many = ((S.tala || {}).kids || []).length > 1, small = k === "t1";
    const ans = z => z.k === "tf" ? (z.a ? "صح" : "خطأ") : (z.o || [])[z.a], qH = q.length ? `<ol class="lqq">${q.map(z => `<li>${esc(z.q)}${z.k === "tf" ? " <small>(صح أم خطأ؟)</small>" : z.o ? `<br><small>${z.o.map(esc).join(" • ")}</small>` : ""}<details><summary>الجواب</summary>${esc(ans(z) || "")}</details></li>`).join("")}</ol>` : "";
    const lesson = (z, n) => lesT(z) + (z.fd ? `<blockquote class="bdn">${esc(z.fd.q)}<small>${esc(z.who)}</small></blockquote>` : "") + `<div class="row">${go(lesH(z), "افتح الدرس")}</div>`;
    const task = v ? `<p>${esc(T(v.task[k], g))}</p>${t.task ? "<p><b>✓ أُنجزت هذا الأسبوع</b></p>" : `<div class="row noprint"><button class="btn s" data-twk="task">✓ {n}</button></div>`.replace("{n}", T("{أنجزت|أنجزتُ} المهمة", g))}` : "";
    return [
      [["📘", "درس الأسبوع", x ? lesson(x) : "<p>راجع آخر درس درسته.</p>"], v && [v.ic, "قيمة الأسبوع: " + esc(v.n), `<div class="row">${go(`#/talaea/qima?k=${k}${sq}`, "آيتها وحديثها", 1)}</div>`]],
      [["🌙", "وِرد الحفظ", `<p>${small ? T("{يسمع|تسمع} الآيات ثلاثًا، ثم {يرددها|ترددها} مع أحد الوالدين.", g) : T("{احفظ|احفظي} نصيب اليوم، ثم {راجع|راجعي} ما قبله.", g)}</p><div class="row">${go("#/talaea/hifz", "افتح الحفظ")}</div>`],
        !/t[34]/.test(k) ? st && ["🌟", "قصة: " + esc(st.n), `<div class="row">${go(`#/talaea/qasas?id=${esc(st.id)}&k=${k}`, small ? "نقرؤها معًا" : T("{اقرأ|اقرئي} القصة", g), 1)}</div>`] : c && ["💎", "مفهوم الأسبوع: " + esc(c.t), `<p class="mut">من «${esc(c.bt)}»${c.w ? "، " + esc(c.w) : ""}</p><div class="row">${go(`#/book/${esc(c.b)}/${c.p}`, T("{اقرأ|اقرئي} الموضع", g), 1)}</div>`]],
      [["❓", q0.length ? "أسئلة الدرس" : "ماذا بقي من الدرس؟", (q0.length ? "" : `<p>${T("{اشرح|اشرحي} الدرس لأحد من أهل البيت بكلامك، ثم {اسأله|اسأليه} سؤالين عنه.", g)}</p>`) + (q.length && !q0.length ? "<p>ومن أسئلة ما سبق:</p>" : "") + qH], ["🎮", gm.n, `<div class="row noprint">${go(gm.h, T("{العب|العبي}", g), 1)}</div>`]],
      [["🏠", "مهمة الأسبوع" + (v ? ": " + esc(v.n) : ""), task], h && ["📜", "حديث الأسبوع", `<blockquote class="bdn">${esc(h.m)}<small>${esc(String(h.src).split(" • ")[0])}</small></blockquote><div class="row">${go("#/talaea/hadith", "حفظ الحديث", 1)}</div>`]],
      [y ? ["📗", "الدرس الثاني", lesson(y)] : ["🔁", "مراجعة الدرس", x ? `<p>${small ? T("{يحكي|تحكي} لأحد الوالدين ما بقي في {ذهنه|ذهنها} من «", g) + esc(x.l) + "»، ثم يعيدان قراءته." : T("{أعد|أعيدي} قراءة الدرس و{اكتب|اكتبي} منه فائدتين.", g)}</p><div class="row">${go(lesH(x), "افتح الدرس", 1)}</div>` : ""], read && ["📰", "قراءة قصيرة: " + esc(read.t), `<p class="mut">${esc(read.w)} • نحو ${toAr(read.m)} ${read.m > 10 ? "دقيقة" : "دقائق"}</p><div class="row">${go(artH(read), T("{اقرأ|اقرئي}", g), 1)}</div>`]],
      [od && ["🏕️", "نشاط: " + esc(od.t), `<p>${esc(od.g)}.</p><div class="row">${go("#/talaea/outdoor?o=" + esc(od.id), "الخطوات والضوابط", 1)}</div>`], many && !small && ["⏱️", "سباق الإخوة", `<p>كل واحد دقيقة، ثم تجمعون إجاباتكم الصحيحة معًا: هل تزيد على الأسبوع الماضي؟</p><div class="row noprint">${go(`#/talaea/games?g=race&k=${k}`, "ابدؤوا السباق", 1)}</div>`]],
      [["👨‍👩‍👧‍👦", "لقاء الأسرة", `<p>${T("{سمّع|سمّعي} ما {حفظته|حفظتِه} هذا الأسبوع، و{اذكر|اذكري} لأهلك أجمل ما {تعلمته|تعلمتِه}.", g)}</p><div class="row">${go(`#/talaea/liqa?k=${k}`, "برنامج اللقاء")}</div>`], qh && ["🪞", "حاسب نفسك".replace("حاسب", T("{حاسب|حاسبي}", g)), `<p><b>${esc(qh.t)}</b></p><p class="mut">سؤال بينك وبين نفسك، لا يُسجَّل هنا. من «أوقف الشمس» للشيخ مصطفى دياب.</p><div class="row">${go(`#/book/${esc(qh.b)}/${qh.p}`, "ما جاء فيه", 1)}</div>`]]
    ].map(a => a.filter(Boolean));
  }

  /* شجرة مرسومة: ورقة لكل يوم من هذا الأسبوع، وثمرة لكل أسبوع مكتمل (إلى اثنتي عشرة ثم موسم جديد) */
  const LEAF = [[62, 70, -40], [138, 70, 40], [50, 50, -60], [150, 50, 60], [74, 34, -20], [126, 34, 20], [100, 22, 0]];
  const FRUIT = [[80, 58], [120, 58], [100, 46], [66, 60], [134, 60], [86, 40], [114, 40], [100, 66], [60, 44], [140, 44], [92, 30], [108, 30]];
  function tree(t) {
    const n = cnt(t), W = Object.values(t.h || {}).filter(x => x[1]).length, f = W ? (W - 1) % 12 + 1 : 0;
    return `<svg class="twtree" viewBox="0 0 200 150" role="img" aria-label="شجرتك: ${n} من ٧ أوراق هذا الأسبوع، و${toAr(f)} ثمرات"><path d="M40 138c30-12 90-12 120 0z" class="twg"/><path d="M100 136c-3-28-2-44 0-74M100 100c-14-8-24-16-34-28M100 96c14-8 24-16 34-28M100 72c-8-8-14-18-20-30M100 72c8-8 14-18 20-30M100 66V34" class="twb"/>
      ${W ? `<g class="twc"><circle cx="72" cy="54" r="26"/><circle cx="128" cy="54" r="26"/><circle cx="100" cy="38" r="28"/></g>` : ""}${LEAF.map(([x, y, r], i) => `<path transform="translate(${x} ${y}) rotate(${r})" d="M0 10c-9-6-9-18 0-26 9 8 9 20 0 26z" class="${i < n ? "twl" : "twe"}"/>`).join("")}${FRUIT.slice(0, f).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" class="twf"/>`).join("")}</svg>`;
  }
  const dots = t => `<ol class="twdots" aria-label="أيام الأسبوع">${DAYS.map((d, i) => `<li class="${t.d[i] === 1 ? "on" : ""}${i === TQY.wd() ? " now" : ""}"><i aria-hidden="true">${t.d[i] === 1 ? "✓" : ""}</i>${d.replace(/^ال/, "")}<span class="vh">${t.d[i] === 1 ? "، تم" : ""}</span></li>`).join("")}</ol>`;
  const status = (t, g) => { const n = cnt(t), r = need(t) - n; return r <= 0 ? T("اكتمل أسبوعك، {بارك الله فيك|بارك الله فيكِ}.", g) : n ? `أتممت ${days(n)}، ويكتمل أسبوعك ${r === 1 ? "بيوم آخر" : r === 2 ? "بيومين آخرين" : "بـ" + toAr(r) + " أيام أخرى"}.` : `${toAr(need(t))} أيام من السبعة يكتمل بها أسبوعك.`; };
  const doneBtn = (t, i, g) => t.d[i] === 1 ? `<button class="btn s" data-twk="day" data-i="${i}" aria-pressed="true">✓ تم. تراجع</button>`.replace("تراجع", T("{تراجع|تراجعي}", g)) : `<button class="btn p" data-twk="day" data-i="${i}" aria-pressed="false">✓ ${T("{أنهيت|أنهيتُ}", g)} عمل ${i === TQY.wd() ? "اليوم" : DAYS[i]}</button>`;
  const ramadan = () => { try { return /رمضان/.test(HJ.fmt()); } catch (e) { return false; } };

  // بطاقة «اليوم» في رئيسية الطلائع: أول ما يراه الطفل
  async function card(k, kd) {
    const g = (kd && kd.g) || TLH.st().sx || "", P = await plan(k, g), t = P.t, i = TQY.wd(), A = (await dayList(P, k, g, kd))[i];
    return `<section class="twcard" aria-label="خطة اليوم"><div class="twtop"><div><small>خطتي هذا الأسبوع</small><h3>عمل اليوم: ${DAYS[i]}</h3></div>${tree(t)}</div>
      <ul class="twtoday">${A.map(([ic, n]) => `<li><span aria-hidden="true">${ic}</span> ${n}</li>`).join("")}</ul>
      <div class="row">${t.d[i] === 1 ? `<a class="btn p" href="#/talaea/khitta?k=${k}">✓ تم عمل اليوم. افتح الخطة</a>` : `<a class="btn p" href="#/talaea/khitta?k=${k}">▶ ${T("{ابدأ|ابدئي}", g)}</a>${doneBtn(t, i, g).replace("btn p", "btn s")}`}</div>
      ${dots(t)}<p>${status(t, g)}</p></section>`;
  }

  // الأسرة: هدف مشترك، ولكل طفل نصيبه من خطته، بترتيب ملفاتهم لا بترتيب إنجازهم
  function family() {
    const K = (S.tala || {}).kids || []; if (K.length < 2) return "";
    const R = K.map(x => { const t = ((S.talaK || {})[x.id] || {}).tw, on = t && t.w === TQY.wk(); return { x, n: on ? cnt(t) : 0, need: on ? need(t) : 5 }; }), n = R.reduce((a, r) => a + Math.min(r.n, r.need), 0), all = R.reduce((a, r) => a + r.need, 0);
    return `<h3>هدف أسرتنا هذا الأسبوع</h3><div class="twfam"><p>${n >= all ? "بلغتم الهدف معًا. اختاروا مكافأة تفرحون بها جميعًا يوم الجمعة." : `جمعتم ${toAr(n)} من ${toAr(all)} يومًا، وكل واحد يعين أخاه حتى تبلغوه.`}</p><div class="twbar" role="img" aria-label="${toAr(n)} من ${toAr(all)}"><i style="transform:scaleX(${(n / all).toFixed(3)})"></i></div>
      <ul>${R.map(r => `<li>${esc(r.x.av || "🙂")} ${esc(r.x.name)} <span class="mut">${toAr(Math.min(r.n, r.need))} من ${toAr(r.need)}</span></li>`).join("")}</ul></div>`;
  }
  const BADGE = [[1, "🌱", "البذرة"], [4, "🌿", "الغرسة"], [8, "🌳", "الشجرة"], [16, "🍃", "الظل"], [30, "🏡", "البستان"]];
  function race(t, g) {
    const W = Object.values(t.h || {}).filter(x => x[1]).length, last = (t.h || {})[t.w - 1], n = cnt(t), nx = BADGE.find(b => W < b[0]);
    const self = !last || !last[0] ? T("هذا أول أسبوع نقيس عليه. {نافس|نافسي} نفسك في الأسبوع القادم.", g) : n > last[0] ? `سبقت أسبوعك الماضي (${days(last[0])}).` : n === last[0] ? `ساويت أسبوعك الماضي (${days(n)}). هل تزيد يومًا؟`.replace("تزيد", T("{تزيد|تزيدين}", g)) : `الأسبوع الماضي: ${days(last[0])}، وهذا الأسبوع حتى الآن: ${days(n)}.`;
    return `<h3>سباقي مع نفسي</h3><p>${self}</p><p>${W ? `أكملت ${weeksT(W)}، ولا يضيع ما مضى إن انقطعت أسبوعًا.` : "كل أسبوع يكتمل ثمرة على شجرتك، ولا يضيع ما مضى إن انقطعت أسبوعًا."}${nx ? ` والوسام القادم «${nx[2]}» عند ${weeksT(nx[0])}.` : ""}</p>
      <ul class="twbadges">${BADGE.map(([m, ic, b]) => `<li class="${W >= m ? "on" : ""}"><i aria-hidden="true">${ic}</i>${b}<small>${W >= m ? "نلته" : weeksT(m)}</small></li>`).join("")}</ul>`;
  }

  let C = null, Q = null;
  async function view(q, ctx) {
    C = ctx; Q = q; await TQY.load(); const kd = ctx.kid && ctx.kid(), s = TLH.st(), k = kd ? kd.track : TLH.STG.some(x => x[0] === q.k) ? q.k : TLH.stageOf(ctx) || "t2";
    if (!kd && /^[bg]$/.test(q.s || "") && s.sx !== q.s) { s.sx = q.s; saveS(); }
    const g = (kd && kd.g) || s.sx || "", P = await plan(k, g), t = P.t, now = TQY.wd(), L = await dayList(P, k, g, kd), stg = TLH.STG.find(x => x[0] === k), u = o => "#/talaea/khitta?" + Object.entries(Object.assign({ k, s: g }, o)).filter(x => x[1]).map(x => x.join("=")).join("&");
    const li = i => `<li class="twday${i === now ? " now" : ""}${t.d[i] === 1 ? " ok" : ""}" id="twd${i}"><details${i === now ? " open" : ""}><summary><b>${DAYS[i]}</b><span>${L[i].map(a => a[1]).join("، ")}</span><i>${t.d[i] === 1 ? "✓ تم" : i === now ? "اليوم" : ""}</i></summary>
        ${L[i].map(([ic, n, b]) => `<div class="twstep"><span aria-hidden="true">${ic}</span><div><h4>${n}</h4>${b}</div></div>`).join("")}
        <div class="row noprint">${i <= now ? doneBtn(t, i, g) : `<span class="mut">يُعلَّم يوم ${DAYS[i]}.</span>`}</div></details></li>`;
    ctx.view_(ctx.head("خطتي هذا الأسبوع", true) + `<section class="tlh lqw twk"><h2 class="talat">خطتي هذا الأسبوع${kd && kd.name ? ": " + esc(kd.name) : ""}</h2>
      <div class="twhead">${tree(t)}<div><p><b>${status(t, g)}</b></p><p>نحو ${MIN[k]} في اليوم. ${T("ما فاتك من الأيام لا يتراكم عليك، {فابدأ|فابدئي} من اليوم.", g)}</p><p class="mut">وثابت كل يوم: الصلاة في وقتها، وأذكار الصباح والمساء، ووِرد القرآن. هذه لله، فلا تُعد هنا بالنجوم.</p></div></div>
      ${kd ? "" : `<nav class="chips noprint" aria-label="المرحلة والقسم">${TLH.STG.map(([a, n]) => `<a class="chip${a === k ? " x" : ""}" href="${u({ k: a })}">${n}</a>`).join("")}<a class="chip${g === "b" ? " x" : ""}" href="${u({ s: "b" })}">بنين</a><a class="chip${g === "g" ? " x" : ""}" href="${u({ s: "g" })}">بنات</a></nav>`}
      <ol class="twdays">${L.map((_, i) => li(i)).join("")}</ol>
      <div class="twlite noprint"><p>${t.lite ? "هذا أسبوع مخفف: ثلاثة أيام تكفي." : ramadan() ? "في رمضان يكفي أسبوع مخفف من ثلاثة أيام، والوقت للقرآن والصيام." : "امتحان أو سفر أو مرض؟ خفف هذا الأسبوع إلى ثلاثة أيام."}</p><button class="btn s" data-twk="lite" aria-pressed="${!!t.lite}">${t.lite ? "العودة إلى الخطة الكاملة" : "خفف هذا الأسبوع"}</button></div>
      <div class="noprint">${race(t, g)}${family()}
      ${k === "t4" ? `<details class="twmore"><summary>لمن أراد المزيد: تحدٍّ إضافي</summary>${await TLH.weekCard()}</details>` : ""}
      ${kd ? "" : '<p class="note">خطتك محفوظة على هذا الجهاز. ليكون لكل ابن أو بنت خطته، أنشئ ملفه من <a href="#/talaea/parents">ركن الوالدين</a>.</p>'}
      <div class="row"><button class="btn s" data-twk="print">🖨 اطبع الخطة وعلّقها</button><a class="btn s" href="#/talaea/manhaj?k=${k}">منهج ${esc(stg[1])} كاملًا</a></div></div></section></div>`);
  }
  // ركن الوالدين: حال خطة كل طفل، ومقال الأسبوع في التربية
  function kidLine(x) { const t = ((S.talaK || {})[x.id] || {}).tw, on = t && t.w === TQY.wk(), W = Object.values((t || {}).h || {}).filter(y => y[1]).length;
    return `<p class="twkid">🗓️ خطة الأسبوع: ${on ? `${toAr(cnt(t))} من ${toAr(need(t))} أيام${t.task ? "، وأنجز مهمة القيمة" : ""}${t.lite ? " (أسبوع مخفف)" : ""}` : "لم تبدأ بعد"}${W ? `. الأسابيع المكتملة: ${toAr(W)}` : ""}</p>`; }
  async function parentsHtml() {
    await TQY.load(); const W = await week(), p = W && W.p, v = TQY.week(), g = "b";
    return `<h3>هذا الأسبوع مع أبنائك</h3><div class="card"><p>لكل طفل خطة واحدة من السبت إلى الجمعة تجمع الدرس والحفظ واللعب والمهمة. دورك دقائق في اليوم: تسأله عما تعلم، وتشاركه لقاء الجمعة، ولا تعاتبه على يوم فات.</p>
      ${v ? `<p><b>${v.ic} قيمة الأسبوع: ${esc(v.n)}.</b> سؤال الحوار: ${esc(T(v.ask, g))}</p>` : ""}${p ? `<p><b>قراءة هذا الأسبوع لك:</b> <a href="${artH(p)}">${esc(p.t)}</a>${p.w ? "، " + esc(p.w) : ""}</p>` : ""}
      <p class="row"><a class="btn p" href="#/talaea/khitta">🗓️ خطة الأسبوع</a><a class="btn s" href="#/talaea/liqa">لقاء الأسرة</a>${v ? `<a class="btn s" href="#/talaea/qima">قيمة الأسبوع</a>` : ""}</p></div>`;
  }

  // ربط بقية القسم: إتمام الدرس من أي مكان يُتم يومه، والمهمة تُعلَّم مرة واحدة
  function lesson(id) { const t = rec(), j = (t.L || []).indexOf(id), i = j === 0 ? 0 : j === 1 ? 4 : -1; if (i >= 0) mark(t, i, true); }
  function task() { const t = rec(); if (t.task) return false; t.task = 1; stars(2); mark(t, 3, true); TLH.save(); return true; }
  const taskDone = () => !!rec().task;
  // دمج سجلين من جهازين: اتحاد الأيام والأسابيع، ولا ينقص شيء
  function merge(a, b) {
    if (!a || !b) return a || b; const n = b.w > a.w ? b : a, o = n === a ? b : a, h = Object.assign({}, o.h);
    Object.entries(n.h || {}).forEach(([w, x]) => { const y = h[w]; h[w] = y ? [Math.max(x[0], y[0]), Math.max(x[1], y[1])] : x; });
    const r = Object.assign({}, n, { h }); if (a.w === b.w) { r.d = Object.assign({}, a.d); Object.entries(b.d || {}).forEach(([i, x]) => r.d[i] = Math.max(x, r.d[i] || 0)); r.task = a.task || b.task; r.lite = a.lite || b.lite; r.bon = a.bon || b.bon; }
    return r;
  }

  document.addEventListener("click", async e => {
    const b = e.target.closest("[data-twk]"); if (!b) return; const a = b.dataset.twk, t = rec(), g = ((C && C.kid && C.kid()) || {}).g || TLH.st().sx;
    if (a === "print") { document.querySelectorAll(".twday details").forEach(x => x.open = true); return print(); }
    let msg = "";
    if (a === "day") { const i = +b.dataset.i, on = t.d[i] !== 1, r = mark(t, i, on); if (!r) return;
      if (on) { const id = (t.L || [])[i === 0 ? 0 : i === 4 ? 1 : 9], s = TLH.st(); if (id) { const D = s.done[t.k] = s.done[t.k] || []; if (!D.includes(id)) D.push(id); } }
      msg = r === "week" ? "اكتمل أسبوعك! ثمرة جديدة على شجرتك 🌳" : on ? T("{بارك الله فيك|بارك الله فيكِ}، ورقة جديدة على شجرتك 🌿", g) : ""; }
    else if (a === "task") { if (!task()) return; msg = "بارك الله فيك. العمل ثمرة العلم 🌿"; }
    else if (a === "lite") { t.lite = t.lite ? 0 : 1; count(t); }
    TLH.save(); if (msg) { toast(msg); try { if (typeof TSFX !== "undefined") TSFX.chime(); } catch (x) { } }
    const y = scrollY; if (document.querySelector(".twk") && C) await view(Q, C); else if (typeof route === "function") await route(); scrollTo(0, y);
  });
  return { view, card, plan, lesson, task, taskDone, merge, kidLine, parentsHtml };
})();
