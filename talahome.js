/* واجهة الطلائع الجديدة (طلب المدير، ٢٧ نوفمبر — البند ١٦؛ التصميم في docs/tala-design-proposal.html).
   أول دخول: اختيار المرحلة ببطاقات كبيرة (الاسم والصورة اختياريان من ملف الطفل في tala.js).
   الرئيسية: «القادم لك» (الدرس التالي في المنهج المرتب: الأساس ١–٢ ← ٣–٦ ← البنيان ← البداية، مع نسبة الإتمام)، وأزرار كبيرة بأيقونات لكل أنشطة القسم،
   و«سؤال اليوم» من الأسئلة المعتمدة المصنفة بالسن والباب والصعوبة (tools/tala-audit.py ← data/tala-home.json)، وتقدم الأسبوع بأقوى الأبواب وأضعفها.
   لا يُحذف شيء: الصفحة الكاملة القديمة في «كل محتوى القسم» (#/talaea?all=1). التقدم في S.talaH ويُزامَن مع الحساب (Prefs). */
const TLH = (() => {
  const STG = [["t1", "المستكشفون الصغار", "٦–٨ سنوات • الأساس ١–٢", "🧸", "a1"], ["t2", "براعم المعرفة", "٩–١٢ سنة • الأساس ٣–٦", "🌱", "a2"], ["t3", "رواد العلم", "١٢–١٥ سنة • البنيان", "🧭", "a3"], ["t4", "الناشئة", "١٥–٢٠ سنة • البداية", "🎓", "a4"]];
  const SERIES = { asas: "الأساس", bunyan: "البنيان", bidaya: "البداية" };
  const TALAI = { quran: "kalam", hadith: "hadith", aqida: "aqidah", fiqh: "fiqh", sira: "sira", adab: "adab", adhkar: "adhkar", lugha: "lugha", kawn: "kawn", riddle: "lughaz", other: "mutanawwi" };
  let H = null; const data = async () => H || (H = await fetch("data/tala-home.json").then(r => r.ok ? r.json() : null).catch(() => null) || { pool: {}, lessons: {}, sub: {} });
  // تقدم كل ابن على حدة (حسابات الأبناء، ٢٨ نوفمبر): S.talaK[معرّف الطفل] — يُزامَن مع جدول tala_kids في حساب الوالد (tala.js)، لا مع بيانات الدخول؛
  // ويُنقل التقدم القديم المشترك (S.talaH) إلى أول طفل مرة واحدة؛ وبلا ملف طفل يبقى المشترك ويتبع الحساب كما كان (Prefs)
  const st = () => { const R = (S.talaH = S.talaH || {}), id = (S.tala || {}).cur || (((S.tala || {}).kids || [])[0] || {}).id; let s = R;
    if (id) { const K = (S.talaK = S.talaK || {}); if (!K[id]) { K[id] = !R.moved && (R.done || R.log) ? { done: R.done || {}, log: R.log || [], stage: R.stage, qd: R.qd, tw: R.tw } : {}; R.moved = 1; } s = K[id]; }
    s.done = s.done || {}; s.log = s.log || []; return s; };
  const save = () => { saveS(); try { Prefs.push(); } catch (e) { } };
  const day = () => today();
  const hash = t => { let h = 0; for (const c of String(t)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

  function stageOf(ctx) { const k = ctx.kid && ctx.kid(); return (k && k.track) || st().stage || null; }
  function stagePick(ctx) {
    return ctx.view_(ctx.head("اختر مرحلتك") + `<section class="tlh"><div class="tlhtop"><div class="tlhav">🌟</div><div><b>أهلًا بك في الطلائع</b><small>اختر مرحلتك لنجهّز لك ما يناسبك</small></div></div>
      <div class="tlhages">${STG.map(([k, n, a, i, c]) => `<button class="tlhage ${c}" data-tlh="stage" data-k="${k}"><i aria-hidden="true">${i}</i><b>${n}</b><small>${a}</small></button>`).join("")}</div>
      <p class="mut">يمكن تغيير المرحلة في أي وقت. الاسم والصورة والقسم (بنين/بنات) اختيارية من <a href="#/talaea?all=1">صفحة القسم</a>، ولولي الأمر <a href="#/talaea/parents">ركن الوالدين</a>.</p></section></div>`);
  }
  // الدرس التالي: أول درس لم يُعلَّم منتهيًا في منهج المرحلة
  function nextLesson(D, k) {
    const L = (D.lessons || {})[k] || [], dn = st().done[k] || [], i = L.findIndex(x => !isDone(x, dn)), d = L.filter(x => isDone(x, dn)).length;
    return { L, i, d, x: i >= 0 ? L[i] : null, pct: L.length ? Math.round(100 * d / L.length) : 0 };
  }
  // الدرس مُتم إن عُلِّم أي موضع من صفحاته p–e (فيبقى محسوبًا ما أتمه الطفل بالقائمة القديمة التي كانت مواضعها عناوين التمارين)
  const isDone = (x, dn) => x.id ? dn.includes(x.id) : dn.some(d => { const [b, p] = d.split(":"); return b === x.b && +p >= x.p && +p <= (x.e || x.p); });
  // أسئلة الدرس المعتمدة من صفحاته نفسها
  const lessonQs = (D, k, x) => ((D.pool || {})[k] || []).filter(q => x && q.b === x.b && q.p >= x.p && q.p <= (x.e || x.p) && !/-{5}|…{2}/.test(q.q));
  // حديث الأسبوع: ثابت للأسبوع، ولا يعود حتى تمر أحاديث المرحلة كلها
  const hadithOf = (HB, k, w) => { const L = ((HB && HB.stages || {})[k] || []).filter(x => !/دم امرئ|الزاني|أقاتل الناس|نكاح|جماع/.test(strip(x.m))); return L.length ? L[(hash(k + "h") + w) % L.length] : null; };
  /* دروس الناشئة (١٥–٢٠) بترتيب واحد للرئيسية وللخطة: «البداية» الرسمي متى فُتحت دروسه، ثم المعتمد من المنهج المكمّل،
     ثم بنود «ما لا يسع المسلم جهله»؛ فلا يبقى أسبوع بلا درس (ق-٥٥) */
  async function t4Lessons() {
    const [plan, ix, MG, F] = await Promise.all([getB("plan.json"), getB("index.json"), getB("merge.json"), fardD()]), idx = (ix || {}).lessons || {}, DP = (MG && MG.dup) || {};
    const o = ((MG && MG.official) || []).filter(x => !x.h || staff()).map(x => ({ id: "bdo:" + x.b + ":" + x.p, l: x.l, h: `#/book/${x.b}/${x.p || 1}`, from: "كتاب «البداية»" }));
    const e = ((plan && plan.parts) || []).flatMap(p => p.lessons).filter(x => !DP[x.id] && ((idx[x.id] || {}).st === "ok" || (staff() && idx[x.id]))).map(x => ({ id: "bd:" + x.id, l: x.t, h: "#/talaea/bidaya?l=" + x.id, from: "«البداية»" }));
    const f = (F.items || []).filter(x => !x.cond).map(x => ({ id: "f:" + x.id, l: x.t, h: "#/talaea/bidaya?fard=1#" + x.id, from: "«ما لا يسع المسلم جهله»", fd: x, who: ((F.basis || {})[(x.b || [])[0]] || {}).who || "" }));
    return o.concat(e, f);
  }
  // سؤال اليوم: ثابت لليوم، لا يتكرر ما أُجيب عنه، ويقدّم الباب الأضعف أحيانًا
  function todayQ(D, k) {
    const P = (D.pool || {})[k] || [], s = st(), seen = new Set(s.log.map(x => x.q));
    if (!P.length) return null;
    if (s.qd && s.qd.d === day() && s.qd.k === k) { const f = P.find(x => x.q === s.qd.q); if (f) return f; } const fresh = P.filter(x => !seen.has(x.q)), A = fresh.length ? fresh : P;
    const weak = weakest(D); const W = weak ? A.filter(x => x.s === weak) : [];
    const src = W.length && hash(day()) % 3 === 0 ? W : A, pick = src[hash(day() + k) % src.length];
    s.qd = { d: day(), k, q: pick.q }; return pick;
  }
  function stats(D) {
    const w = Date.now() - 7 * 864e5, L = st().log.filter(x => new Date(x.at).getTime() >= w), by = {};
    L.forEach(x => { const b = by[x.s] = by[x.s] || [0, 0]; b[1]++; if (x.ok) b[0]++; }); return { n: L.length, ok: L.filter(x => x.ok).length, by };
  }
  function weakest(D) { const b = stats(D).by, ks = Object.keys(b).filter(k => b[k][1] >= 2); return ks.sort((x, y) => b[x][0] / b[x][1] - b[y][0] / b[y][1])[0] || null; }
  const answered = q => st().log.find(x => x.q === q.q && x.at.slice(0, 10) === day());

  async function home(q, ctx) {
    const D = await data(), k = q.k && STG.some(s => s[0] === q.k) ? q.k : stageOf(ctx);
    if (!k || q.stage) return stagePick(ctx);
    const S0 = STG.find(s => s[0] === k), kd = ctx.kid && ctx.kid(), nl = nextLesson(D, k), Q = todayQ(D, k), sts = stats(D), SN = D.sub || {};
    const best = Object.keys(sts.by).sort((x, y) => sts.by[y][0] / sts.by[y][1] - sts.by[x][0] / sts.by[x][1])[0], weak = weakest(D);
    // «القادم لك»: درس الأساس أو البنيان، وللناشئة أول ما لم يتم من t4Lessons
    const L4 = k === "t4" ? await t4Lessons() : [], dn4 = st().done.t4 || [], x4 = L4.find(x => !isDone(x, dn4)), d4 = L4.filter(x => isDone(x, dn4)).length;
    const next = x4 ? `<div class="tlhnext"><small>القادم لك في ${esc(x4.from)}</small><h3>${esc(x4.l)}</h3><div class="bar"><i style="width:${Math.round(100 * d4 / L4.length)}%"></i></div><small>أتممت ${toAr(d4)} من ${toAr(L4.length)} درسًا</small>
        <div class="row"><a class="btn" href="${esc(x4.h)}">▶ ادرس الدرس</a><button class="btn s" data-tlh="done" data-k="t4" data-id="${esc(x4.id)}">✓ أتممته</button><a class="btn s" href="#/talaea/bidaya">📗 فهرس البداية</a></div></div>` : nl.x ? `<div class="tlhnext"><small>القادم لك في «${SERIES[nl.x.s] || nl.x.s}» ${nl.x.s === "asas" ? "المستوى " + toAr(nl.x.v) : "الجزء " + toAr(nl.x.v)}</small><h3>${esc(nl.x.l)}</h3><div class="bar"><i style="width:${nl.pct}%"></i></div><small>أتممت ${toAr(nl.pct)}٪ من منهج مرحلتك (${toAr(nl.d)} من ${toAr(nl.L.length)} درسًا)</small>
        <div class="row"><a class="btn" href="#/book/${esc(nl.x.b)}/${nl.x.p}">▶ ادرس الدرس</a><button class="btn s" data-tlh="done" data-k="${k}" data-id="${esc(nl.x.b + ":" + nl.x.p)}">✓ أتممته</button></div></div>`
      : `<div class="tlhnext"><small>القادم لك</small><h3>${nl.L.length ? "أتممت منهج مرحلتك! 🎉" : "سُلّم القراءة لمرحلتك"}</h3><p>${nl.L.length ? "تابع القراءة من سُلّم مرحلتك، أو انتقل إلى المرحلة التالية." : "تمارين «البداية» قيد الإعداد؛ ابدأ بقراءات مرحلتك المختارة."}</p><a class="btn" href="#/talaea/ladder?k=${k}">📚 سُلّم القراءة</a></div>`;
    const magNew = typeof TMAG !== "undefined" && await TMAG.fresh();
    const tile = ([i, n, h, dot]) => `<a class="tlhtile" href="${h[0] === "#" && h[1] !== "/" ? "javascript:void 0" : h}"${h[0] === "#" && h[1] !== "/" ? ` data-tlh="goto" data-to="${h.slice(1)}"` : ""}><i aria-hidden="true">${i}</i>${n}${dot ? `<span class="dot">${dot}</span>` : ""}</a>`;
    // المربعات مجموعات بعد أن كانت سبعة عشر مربعًا متجاورة تتنافس على وقت الطفل (ق-٥٥)
    const Q0 = typeof TQY !== "undefined", T = [
      ["أتعلّم", [["🕌", "حلقتي", `#/talaea/halaqa?k=${k}`], ["🗺️", "رحلتي", `#/talaea/rihla?k=${k}`], ["📒", "صحيفتي", "#/talaea/sahifa"], ["📖", "قصتي أختار", `#/talaea/qissa?k=${k}`], ["🗓️", "خطتي", `#/talaea/khitta?k=${k}`], ["📖", "درسي", k === "t4" ? "#/talaea/bidaya" : `#/talaea/manhaj?k=${k}`], ["🌙", "حفظ القرآن", "#/talaea/hifz"], ["📜", "حفظ الحديث", "#/talaea/hadith"], ["❓", "سؤال اليوم", "#tlhq", Q && !answered(Q) ? "جديد" : ""]]],
      ["أقرأ وأشاهد", [["📚", "قصص", "#/talaea/qasas"], ["📰", "مجلة تحت العشرين", "#/talaea/mag", magNew ? "جديد" : ""], ["🪜", "سُلّم القراءة", `#/talaea/ladder?k=${k}`], ["🎬", "مقاطع", "#/talaea/video"]]],
      ["ألعب وأختار", [...(Q0 && TQY.on(k) ? [["🎒", "حقيبة الخير", `#/talaea/games?g=haqiba&k=${k}`]] : []), ["✅", "صح أم خطأ", "#/talaea/games?g=tf"], ["🧩", "ألغاز", "#/talaea/games?g=lughz&k=" + k], ["📿", "أذكاري", "#/talaea/games?g=adhkar"], ["🎮", "كل الألعاب", "#/talaea/games"]]],
      ["مع أسرتي", [["👨‍👩‍👧‍👦", "لقاء الأسبوع", `#/talaea/liqa?k=${k}`], ...(Q0 && TQY.onVal() ? [[TQY.week().ic, "قيمة الأسبوع", `#/talaea/qima?k=${k}`]] : []), ["🏕️", "أنشطة", "#/talaea/outdoor"], ["👪", "للوالدين", "#/talaea/parents"], ["🛤️", "مساري", `#/talaea/track?k=${k}`], ["🗂️", "كل محتوى القسم", "#/talaea?all=1"]]]];
    const path = (D.lessons || {})[k] || [], groups = [...new Map(path.map(x => [x.s + x.v, x])).values()], dn = st().done[k] || [];
    const pathHtml = groups.length ? `<div class="tlhpath">${groups.map(g => { const L = path.filter(x => x.s === g.s && x.v === g.v), d = L.filter(x => isDone(x, dn)).length, cur = nl.x && nl.x.s === g.s && nl.x.v === g.v;
      return `<div class="tlhstep${d === L.length ? " done" : cur ? " now" : ""}"><div class="c">${d === L.length ? "✓" : cur ? "📘" : "🔒"}</div>${SERIES[g.s] || g.s} ${toAr(g.v)}<small>${toAr(d)}/${toAr(L.length)}</small></div>`; }).join("")}</div>` : "";
    const qHtml = Q ? qCard(Q, k, SN) : '<p class="mut">تُضاف أسئلة مرحلتك قريبًا.</p>';
    ctx.view_(ctx.head(S0[1]) + `<section class="tlh"><div class="tlhtop"><div class="tlhav">${kd && kd.av ? esc(kd.av) : S0[3]}</div><div><b>أهلًا${kd && kd.name ? " يا " + esc(kd.name) : " بك"}</b><small>${S0[1]} • ${S0[2].split(" • ")[0]}</small></div>
        ${kd ? "" : `<button class="lnk" data-tlh="change">تغيير المرحلة</button>`}</div>
      ${typeof THQ !== "undefined" ? await THQ.card(k, kd) : ""}
      ${typeof TWK !== "undefined" ? await TWK.card(k, kd) : ""}
      ${T.map(([h, L]) => `<h4>${h}</h4><div class="tlhgrid">${L.map(tile).join("")}</div>`).join("")}
      <h4>موضعي في المنهج</h4>${next}${pathHtml}
      <h4 id="tlhq">سؤال اليوم</h4><div id="tlhqb">${qHtml}</div>
      <h4>تقدمك هذا الأسبوع</h4><p class="mut">${sts.n ? `${toAr(sts.n)} سؤالًا • ${toAr(sts.ok)} صحيحة${best ? ` • أقوى أبوابك «${esc(SN[best] || best)}»` : ""}${weak && weak !== best ? `، ونقترح أن تراجع «${esc(SN[weak] || weak)}»` : ""}.` : "أجب عن سؤال اليوم ليبدأ سجل تقدمك."}</p>
      </section></div>`);
  }
  /* «تحدي الأسبوع» للمرحلة الكبرى (طلب المدير بالتجديد المستمر للأنشطة، ٢٩ نوفمبر): يتجدد كل سبت تلقائيًّا لكل ابن على حدة، من نشاط دروس «البداية»
     المعتمدة ومسائلها للنقاش (index.json: na/oq)، ومن بنود «ما لا يسع المسلم جهله» (fard.json)؛ ولا يعود ما أنجزه حتى ينجز الكل. */
  async function weekCard() {
    const idx = (await getB("index.json")) || { lessons: {} }, plan = await getB("plan.json"), F = await fardD(), s = st(), W = s.wk = s.wk || [];
    const T = {}; ((plan && plan.parts) || []).forEach(p => p.lessons.forEach(l => T[l.id] = l.t));
    const pool = Object.entries(idx.lessons).filter(([id, x]) => x.st === "ok" && (x.na || x.oq)).map(([id, x]) => ({ id: "l:" + id, t: T[id] || id, a: x.na, q: x.oq, h: "#/talaea/bidaya?l=" + id }))
      .concat((F.items || []).map(x => ({ id: "f:" + x.id, t: x.t, a: "راجع هذا البند مما لا يسع المسلم جهله في دروسه، ثم اكتب في ورقة ما الذي يجب عليك فيه، وطبّق منه شيئًا هذا الأسبوع.", q: "قال " + (((F.basis || {})[x.b[0]] || {}).who || "") + ": «" + x.q + "» — ناقش مع والديك: كيف يظهر هذا في يومك؟", h: "#/talaea/bidaya?fard=1#" + x.id })));
    if (!pool.length) return "";
    const wk = TQY.wk(), left = pool.filter(x => !W.includes(x.id)), P = left.length ? left : pool;
    let x = s.wkc && s.wkc.w === wk && pool.find(y => y.id === s.wkc.id); if (!x) { x = P[hash(wk + ":" + ((S.tala || {}).cur || "")) % P.length]; s.wkc = { w: wk, id: x.id }; } const dn = W.includes(x.id);
    return `<div class="tlhweek card"><small>🗓️ تحدي الأسبوع — يتجدد كل سبت</small><h3><a href="${x.h}">${esc(x.t)}</a></h3>${x.a ? `<p>🛠️ ${esc(x.a)}</p>` : ""}${x.q ? `<p class="mut">💬 ${esc(x.q)}</p>` : ""}
      <div class="row">${dn ? '<span class="tag">✓ أنجزته — أحسنت</span>' : `<button class="btn p s" data-tlh="wkdone" data-id="${esc(x.id)}">✓ أنجزت التحدي</button>`}<span class="mut">أنجزت ${toAr(W.length)} تحديًا</span></div></div>`;
  }
  function qCard(Q, k, SN) {
    const a = answered(Q), opts = Q.k === "tf" ? [["true", "✓ صح"], ["false", "✗ خطأ"]] : (Q.o || []).map((o, i) => [String(i), o]).sort((x, y) => hash(Q.q + x[1]) - hash(Q.q + y[1]));  // ترتيب ثابت لكل سؤال لا يكشف الجواب
    const right = Q.k === "tf" ? String(!!Q.a) : String(Q.a), DF = { 1: "سهل", 2: "متوسط", 3: "متقدم" };
    return `<div class="tlhq" data-k="${k}" data-s="${esc(Q.s||"")}"><span class="tag">${TALAI[Q.s] ? `<img class="talic sm" src="art/tala/tala-${TALAI[Q.s]}.webp" alt="">` : ""}${esc(SN[Q.s] || "")} • ${DF[Q.d] || ""}${Q.l ? " • " + esc(Q.l) : ""}</span>${typeof TALA !== "undefined" && TALA.axk ? TALA.axk("test") : ""}<p>${esc(Q.q)}</p>
      ${opts.map(([v, t]) => `<button class="tlhopt${a ? (v === right ? " ok" : v === a.v ? " no" : "") : ""}" data-tlh="ans" data-v="${esc(v)}"${a ? " disabled" : ""}>${esc(t)}</button>`).join("")}
      ${a ? `<p class="${a.ok ? "okm" : "nom"}">${a.ok ? "أحسنت! ⭐" : "ليست هذه؛ والصواب ما ظُلِّل بالأخضر."}</p>${Q.w ? `<p class="mut">لماذا؟ ${esc(a.ok ? Q.w : String(Q.w).replace(/^\s*(?:أحسنت[مِيَ]*|ممتاز|رائع|أصبت|بارك الله فيك|ما شاء الله|إجابة صحيحة|صحيح)[^.!،:]{0,30}[.!،:]\s*/, ""))}</p>` : ""}${Q.b ? `<a class="lnk" href="#/book/${esc(Q.b)}/${Q.p}">موضعه من الدرس ←</a>` : Q.src ? `<a class="lnk" href="${esc(Q.src)}">من «${esc(Q.st || "المصدر")}» ←</a>` : ""}` : ""}</div>`;
  }
  /* ===== «البداية» (١٥–٢٠ سنة): منهج من نصوص المكتبة (tools/bidaya.py ← data/bidaya) — المسودات للمشرفين، والمعتمد (st=ok) للجميع ===== */
  const RAWB = p => "https://raw.githubusercontent.com/" + (CFG.repo || "dawah-library/sdsl-library") + "/main/data/bidaya/" + p;
  const getB = async p => { for (const u of [RAWB(p) + "?t=" + Math.floor(Date.now() / 300e3), "data/bidaya/" + p]) { try { const r = await fetch(u); if (r.ok) return await r.json(); } catch (e) { } } return null; };
  const staff = () => typeof isAdmin === "function" && isAdmin();
  const cite = (t, L) => esc(t || "").replace(/\[\[([^\]]+)\]\]/g, (m, r) => { const s_ = (L.src || []).find(x => x.ref === r); const [id, pg] = r.split(":"); return /^(q|tf|arbain)$/.test(id) ? `<sup class="bdc" title="${esc(s_ ? s_.src : r)}">[${esc(s_ ? s_.src : r)}]</sup>` : `<a class="bdc" href="#/book/${esc(id)}/${esc(pg || 1)}" title="${esc(s_ ? s_.src : r)}">[${esc(s_ ? s_.src : r)}]</a>`; });
  async function bidaya(q, ctx) {
    const plan = await getB("plan.json"), idx = (await getB("index.json")) || { lessons: {} }, MG = (await getB("merge.json")) || null; if (!plan) return ctx.view_(ctx.head("البداية", true) + '<p class="note">تعذّر تحميل المنهج.</p></div>');
    const DUP = (MG && MG.dup) || {};
    const ok = id => (idx.lessons[id] || {}).st === "ok", vis = id => ok(id) || (staff() && idx.lessons[id]);
    if (q.l) return lesson(q.l, plan, idx, ctx, DUP);
    if (q.fard) return fardMap(plan, idx, ctx, DUP);
    /* الكتاب المعتمد (طلب المدير، ١٢ ديسمبر ٢٠٢٦): المستوى الثاني من «البداية لمن سلك طريق الهداية» عمود المرحلة الكبرى، مبوَّبًا كما في الكتاب،
       ولكل وحدة بطاقة مذاكرة من نص الكتاب نفسه متى اعتُمدت؛ وقبل اكتمال تحويله إلى نص تظهر وحداته بلا رابط للطلاب */
    const OFF = (MG && MG.official) || [], dnO = st().done.t4 || [];
    const offLi = o => `<li>${o.h && !staff() ? `<span>${esc(o.l)}</span> <em class="tag">قيد التحويل إلى نص</em>` : `<a href="#/book/${esc(o.b)}/${o.p || 1}">${esc(o.l)}</a>`}${o.id && vis(o.id) ? ` <a class="mut" href="#/talaea/bidaya?l=${esc(o.id)}">بطاقة الدرس</a>` : ""}${dnO.includes("bdo:" + o.b + ":" + o.p) ? " ✓" : ""}</li>`;
    const babs = [...new Set(OFF.map(o => o.bab || ""))];
    const offH = OFF.length ? `<h3>📕 الكتاب المعتمد: «البداية لمن سلك طريق الهداية» — المستوى الثاني</h3><p class="mut">للشيخ مصطفى دياب، بتقديم الشيخ سعيد عبد العظيم والشيخ ياسر برهامي والشيخ أحمد فريد. دروسه تُقدَّم أولًا، وما يغطيه منها لا يُكرر في المنهج المكمّل أدناه، وما لا يغطيه يبقى مكمّلًا له.</p>${babs.map((bb, i) => { const L = OFF.filter(o => (o.bab || "") === bb); return bb ? `<details class="bdu"${i === 0 ? " open" : ""}><summary>${esc(bb)} <span class="mut">(${toAr(L.length)})</span></summary><ol class="bdoff">${L.map(offLi).join("")}</ol></details>` : `<ol class="bdoff">${L.map(offLi).join("")}</ol>`; }).join("")}<h3>📗 المنهج المكمّل من نصوص المكتبة</h3>` : "";
    const U = plan.units, dn = st().done.t4 || [];
    ctx.view_(ctx.head("البداية", true) + `<section class="tlh bd"><h2 class="talat">📗 البداية لمن سلك طريق الهداية</h2><p><a class="btn p" href="#/barnamaj/bidaya">🎓 ادرسه برنامجًا منظمًا: مقررات ودروس بتقييم وشهادة</a></p><p>منهج المرحلة ١٥–٢٠ سنة بعد «الأساس» و«البنيان»: عقيدة، وتفسير، وحديث وفوائده، وأعلام وقدوات، وفقه العبادات والمعاملات، وآداب وقضايا الشباب، وقضايا منهجية — من كتب مشايخ الدعوة والمكتبة العامة بنصوصها وعزوها.</p>
      ${staff() ? `<p class="note">للمشرفين: ${toAr(Object.keys(idx.lessons).length)} درسًا مصوغًا من ${toAr(plan.parts.reduce((n, p) => n + p.lessons.length, 0))}، المعتمد منها ${toAr(Object.values(idx.lessons).filter(x => x.st === "ok").length)}. المسودات تظهر لك وحدك حتى تعتمدها.</p>` : ""}
      <a class="talac fqcard bdfc" href="#/talaea/bidaya?fard=1"><i aria-hidden="true">📌</i><b>ما لا يسع المسلم جهله</b><span>خريطة فرض العين من العلم بنصوص أهل العلم، وأين يُدرس كل بند في المنهج، وتقدمك فيه</span></a>
      ${offH}${plan.parts.map(pt => `<h3>${esc(pt.t)} <span class="mut">(${esc(pt.age)})</span></h3>${Object.keys(U).map(u => { const L = pt.lessons.filter(x => x.u === u); return L.length ? `<details class="bdu"${pt === plan.parts[0] ? " open" : ""}><summary>${U[u][1]} ${esc(U[u][0])} <span class="mut">(${toAr(L.filter(x => vis(x.id)).length)}/${toAr(L.length)})</span></summary><ol>${L.map(x => `<li>${DUP[x.id] ? `<a href="#/book/${esc(DUP[x.id].b)}/${DUP[x.id].p || 1}">${esc(x.t)}</a> <em class="tag">في الكتاب الرسمي</em>${vis(x.id) ? ` <a class="mut" href="#/talaea/bidaya?l=${x.id}">إثراء</a>` : ""}` : vis(x.id) ? `<a href="#/talaea/bidaya?l=${x.id}">${esc(x.t)}</a>${ok(x.id) ? "" : ' <em class="tag">مسودة</em>'}${dn.includes("bd:" + x.id) ? " ✓" : ""}` : `<span class="mut">${esc(x.t)} — قيد الإعداد</span>`}</li>`).join("")}</ol></details>` : ""; }).join("")}`).join("")}</section></div>`);
  }
  /* «ما لا يسع المسلم جهله» (طلب المدير، ٢٨ نوفمبر): data/bidaya/fard.json — بنود فرض العين بنصوص ابن عبد البر والشافعي والنووي والشيخ ياسر برهامي،
     ولكل بند دروسه في المنهج وتقدم الطالب فيه؛ ولا يوصف درس بها إلا إن كان في الخريطة (tools/bidaya.py --fard يفحصها). */
  let FARD = null;
  const fardD = async () => FARD || (FARD = (await getB("fard.json")) || { items: [], basis: {}, secs: [] });
  async function fardMap(plan, idx, ctx, DUP) {
    const F = await fardD(), all = plan.parts.flatMap(p => p.lessons), dn = st().done.t4 || [], ok = id => (idx.lessons[id] || {}).st === "ok" || (staff() && idx.lessons[id]);
    const li = id => { const x = all.find(y => y.id === id); if (!x) return ""; const d = dn.includes("bd:" + id); return `<li class="${d ? "on" : ""}">${DUP[id] ? `<a href="#/book/${esc(DUP[id].b)}/${DUP[id].p || 1}">${esc(x.t)}</a> <em class="tag">في الكتاب الرسمي</em>` : ok(id) ? `<a href="#/talaea/bidaya?l=${id}">${esc(x.t)}</a>` : `<span class="mut">${esc(x.t)} — قيد الإعداد</span>`}${d ? " ✓" : ""}</li>`; };
    const pct = x => { const L = x.L.filter(id => all.some(y => y.id === id)); return L.length ? Math.round(100 * L.filter(id => dn.includes("bd:" + id)).length / L.length) : 0; };
    ctx.view_(ctx.head("ما لا يسع المسلم جهله", true) + `<section class="tlh bd bdfm"><p class="mut"><a href="#/talaea/bidaya">📗 البداية</a> › ما لا يسع المسلم جهله</p><h2 class="talat">📌 ما لا يسع المسلم جهله</h2>
      <p>العلم نوعان: فرض عين يلزم كل مسلم بالغ في خاصة نفسه، وفرض كفاية إذا قام به بعض الأمة سقط عن الباقين. وهذه بنود النوع الأول كما نص عليها أهل العلم، وكل بند يُدرس في دروس المنهج المذكورة تحته، ويظهر في أول كل درس منها قسم «ما لا يسعك جهله». وما شُرط له شرط (كالزكاة لمن ملك المال) يلزم تعلّمه عند وجود سببه.</p>
      <details class="bdbasis"><summary>نصوص أهل العلم في ذلك</summary>${Object.values(F.basis || {}).map(b => `<blockquote class="bdn">${esc(b.t)}<small>— ${esc(b.who)}، «${esc(b.src)}» <a href="${/^sv/.test(b.ref) ? "#/article/" + esc(b.ref.split(":")[0]) : "#/book/" + esc(b.ref.split(":")[0]) + "/" + esc(b.ref.split(":")[1] || 1)}">المصدر</a></small></blockquote>`).join("")}</details>
      ${(F.secs || []).map(([sk, sn, si]) => { const its = F.items.filter(x => x.s === sk); return its.length ? `<h3>${si} ${esc(sn)}</h3>${its.map(x => { const b = (F.basis || {})[x.b[0]] || {}; return `<div class="card bdfi" id="${esc(x.id)}"><b>${esc(x.t)}</b>${x.cond ? ` <em class="tag">${esc(x.cond)}</em>` : ""}<span class="bdfp" title="ما أتممته من دروسه">${toAr(pct(x))}٪</span><p class="mut">قال ${esc(b.who || "")}: «${esc(x.q)}»${x.b.length > 1 ? " — ونص عليه أيضًا: " + x.b.slice(1).map(k => esc(((F.basis || {})[k] || {}).who || "")).join("، ") : ""}</p><ol>${x.L.map(li).join("")}</ol></div>`; }).join("")}` : ""; }).join("")}
      <p class="note">هذه الخريطة جزء من المنهج المؤقت حتى يُضم إليه كتاب «البداية» الرسمي؛ فإذا أُضيف قُدّمت دروسه، وبقي ما في الخريطة مما لا يغطيه الكتاب.</p></section></div>`);
    const h = location.hash.split("#")[2]; if (h) setTimeout(() => { const el = document.getElementById(h); if (el) el.scrollIntoView({ block: "center" }); }, 50);
  }
  async function lesson(id, plan, idx, ctx, DUP) {
    await fardD();     const L = await getB("l/" + id + ".json"); if (!L || (L.st !== "ok" && !staff())) return ctx.view_(ctx.head("البداية", true) + '<p class="note">الدرس قيد الإعداد والمراجعة.</p></div>');
    const all = plan.parts.flatMap(p => p.lessons), i = all.findIndex(x => x.id === id), nx = all.slice(i + 1).find(x => (idx.lessons[x.id] || {}).st === "ok" || (staff() && idx.lessons[x.id])), U = plan.units[L.u] || ["", ""];
    const qs = (L.qs || []).map((x, k) => `<div class="tlhq bdq" data-k="${k}"><p><b>${toAr(k + 1)}.</b> ${esc(x.q)}</p>${x.k === "open" ? `<details><summary>عناصر الإجابة</summary><p>${cite(x.a, L)}</p></details>` : (x.k === "tf" ? [["true", "✓ صح"], ["false", "✗ خطأ"]] : (x.o || []).map((o, j) => [String(j), o])).map(([v, t]) => `<button class="tlhopt" data-bdq="${k}" data-v="${esc(v)}">${esc(t)}</button>`).join("") + `<p class="bdw" hidden>${cite(x.w, L)}</p>`}</div>`).join("");
    ctx.view_(ctx.head("البداية", true) + `<article class="tlh bd bdl" data-id="${esc(id)}"><p class="mut"><a href="#/talaea/bidaya">📗 البداية</a> › ${L.off ? "📕 " + esc(L.bab || "الكتاب المعتمد") : U[1] + " " + esc(U[0]) + " › الجزء " + toAr(L.part)}</p><h2 class="talat">${esc(L.t)}</h2>${DUP && DUP[id] ? `<div class="note">📕 هذا الدرس في كتاب «البداية» الرسمي: <a href="#/book/${esc(DUP[id].b)}/${DUP[id].p || 1}">«${esc(DUP[id].l)}» ←</a>. ما يلي إثراء له من نصوص المكتبة.</div>` : ""}
      ${L.st !== "ok" ? `<div class="note"><b>مسودة للمراجعة</b> — لا يراها الطلاب حتى تعتمدها. ${(L.warn || []).length ? "تنبيهات الفحص الآلي: " + L.warn.map(esc).join("؛ ") : "اجتاز الفحص الآلي (النصوص المنقولة موجودة حرفيًّا في مصادرها، والآيات مطابقة للمصحف)."}${L.by ? " • " + esc(L.by) : ""}${typeof GH !== "undefined" && GH.on ? ` <button class="btn s p" data-bdok="${esc(id)}">✓ اعتماد الدرس</button>` : " (الاعتماد بمفتاح الإدارة المباشرة)"}</div>` : ""}
      <p class="bdintro">${cite(L.intro, L)}</p>
      ${(L.fard || []).length ? `<div class="bdfard"><h3>📌 ما لا يسعك جهله</h3><ul>${L.fard.map(f => `<li>${cite(f, L)}</li>`).join("")}</ul><p class="mut">من «ما لا يسع المسلم جهله» بنص أهل العلم: ${(L.fardi || []).map(fi => `<a href="#/talaea/bidaya?fard=1#${esc(fi)}">${esc(((FARD || { items: [] }).items.find(x => x.id === fi) || {}).t || fi)}</a>`).join("، ")}</p></div>` : ""}
      ${(L.goals || []).length ? `<h3>🎯 أهداف الدرس</h3><ul>${L.goals.map(g => `<li>${esc(g)}</li>`).join("")}</ul>` : ""}
      ${(L.nusus || []).length ? `<h3>📜 النصوص</h3>${L.nusus.map(n => `<blockquote class="bdn">${esc(n.t)}<small>${cite("[[" + n.ref + "]]", L)}</small></blockquote>`).join("")}` : ""}
      ${(L.sharh || []).map(x => `<h3>${esc(x.h)}</h3><p>${cite(x.p, L)}</p>`).join("")}
      ${L.qissa ? `<h3>🐪 من سير السلف</h3><p>${cite(L.qissa, L)}</p>` : ""}
      ${(L.fawaid || []).length ? `<h3>💡 الفوائد</h3><ol>${L.fawaid.map(f => `<li>${cite(f, L)}</li>`).join("")}</ol>` : ""}
      ${L.nashat ? `<h3>🛠️ نشاط عملي</h3><p>${esc(L.nashat)}</p>` : ""}
      ${(L.bina || []).length ? `<h3>🌱 أثر الدرس في بناء الجيل</h3><ul class="bdbina">${L.bina.map(f => `<li>${cite(f, L)}</li>`).join("")}</ul>` : ""}
      ${qs ? `<h3>📝 التقويم</h3>${qs}` : ""}
      <h3>📚 مصادر الدرس</h3><ul class="mut">${(L.src || []).map(x => `<li>${esc(x.src)}</li>`).join("")}</ul>
      <div class="row"><button class="btn p" data-tlh="done" data-k="t4" data-id="bd:${esc(id)}">✓ أتممت الدرس</button>${nx ? `<a class="btn" href="#/talaea/bidaya?l=${nx.id}">الدرس التالي ←</a>` : ""}<a class="btn s" href="#/talaea/bidaya">فهرس البداية</a></div></article></div>`);
  }
  document.addEventListener("click", async e => {
    const q = e.target.closest("[data-bdq]"); if (q) { const box = q.closest(".bdq"), id = q.closest(".bdl").dataset.id, L = await getB("l/" + id + ".json"), x = (L.qs || [])[+q.dataset.bdq]; if (!x) return;
      const right = x.k === "tf" ? String(!!x.a) : String(x.a); box.querySelectorAll("[data-bdq]").forEach(b => { b.disabled = true; if (b.dataset.v === right) b.classList.add("ok"); else if (b === q) b.classList.add("no"); }); const w = box.querySelector(".bdw"); if (w) w.hidden = false; return; }
    const ok = e.target.closest("[data-bdok]"); if (ok) { const id = ok.dataset.bdok; if (!confirm("اعتماد الدرس وإظهاره للطلاب؟")) return;
      try { await GH.editJSON("data/bidaya/l/" + id + ".json", o => { o.st = "ok"; o.okby = (Auth.user && Auth.user.name) || "admin"; o.okat = today(); return o; }, "البداية: اعتماد " + id);
        await GH.editJSON("data/bidaya/index.json", o => { o.lessons[id] = Object.assign(o.lessons[id] || {}, { st: "ok" }); return o; }, "البداية: فهرس " + id); toast("اعتُمد، ويظهر للطلاب خلال دقائق"); } catch (x) { toast(x.message); } return; }
  });
  document.addEventListener("click", async e => {
    const b = e.target.closest("[data-tlh]"); if (!b) return; e.preventDefault(); const a = b.dataset.tlh, s = st();
    if (a === "goto") { const el = document.getElementById(b.dataset.to); if (el) { el.scrollIntoView({ behavior: "smooth", block: "start" }); el.classList.add("tlhflash"); setTimeout(() => el.classList.remove("tlhflash"), 1600); } return; }
    if (a === "stage") { s.stage = b.dataset.k; save(); location.hash = "#/talaea"; if (typeof route === "function") route(); return; }
    if (a === "wkdone") { s.wk = s.wk || []; if (!s.wk.includes(b.dataset.id)) s.wk.push(b.dataset.id); TKID.star(3); save(); toast("⭐⭐⭐ أحسنت! يتجدد التحدي السبت القادم"); if (typeof route === "function") route(); return; }
    if (a === "change") { location.hash = "#/talaea?stage=1"; return; }
    if (a === "done") { const k = b.dataset.k; s.done[k] = s.done[k] || []; if (!s.done[k].includes(b.dataset.id)) s.done[k].push(b.dataset.id); if (typeof TWK !== "undefined") TWK.lesson(b.dataset.id); save(); toast("أحسنت! انتقل إلى الدرس التالي ⭐"); if (typeof route === "function") route(); return; }
    if (a === "ans") { const box = b.closest(".tlhq"), k = box.dataset.k, D = await data(), Q = todayQ(D, k); if (!Q || answered(Q)) return;
      const right = Q.k === "tf" ? String(!!Q.a) : String(Q.a), ok = b.dataset.v === right;
      s.log.push({ q: Q.q, s: Q.s, ok, v: b.dataset.v, at: new Date().toISOString() }); if (s.log.length > 400) s.log.splice(0, s.log.length - 400);
      if (ok) TKID.star(2);
      save(); $("#tlhqb").innerHTML = qCard(Q, k, D.sub || {}); }
  });
  /* «لقاء الأسبوع» (طلب المدير، ٢٨ ديسمبر ٢٠٢٦): برنامج جاهز للأسرة أو المربي، يتجدد كل سبت، مركَّب من محتوى القسم المنشور نفسه بلا نموذج:
     حديث، ثم الدرس التالي في «الأساس» أو «البنيان»، فأسئلته المعتمدة، فقصة، فنشاط، فقضية للناشئة، فعمل الأسبوع. #/talaea/liqa?k=<المرحلة>&n=<لقاء بديل> */
  const J1 = {}, j1 = f => J1[f] || (J1[f] = fetch("data/" + f + ".json").then(r => r.ok ? r.json() : null).catch(() => null));
  async function liqa(q, ctx) {
    const kd = ctx.kid && ctx.kid(), k = STG.some(x => x[0] === q.k) ? q.k : stageOf(ctx) || "t1", S0 = STG.find(x => x[0] === k), wk = TQY.wk(), n = +q.n || 0;
    const [D, HB, QS, OD, FQ, F] = await Promise.all([data(), j1("tala-hadith"), j1("tala-qasas"), j1("tala-outdoor"), j1("tala-furqan"), k === "t4" ? fardD() : null]);
    const at = (L, salt, step = 1) => L && L.length ? L[((hash(k + salt) + (wk + n) * step) % L.length + L.length) % L.length] : null;  // دورة كاملة قبل أن يتكرر شيء
    const L = (D.lessons || {})[k] || [], i0 = Math.max(0, nextLesson(D, k).i), W = typeof TWK !== "undefined" ? await TWK.plan(k, (kd && kd.g) || "b") : {}, mine = !n && W.ls && W.ls[0], ls = L.length ? mine || L[(i0 + n) % L.length] : null, l4 = k === "t4" && !n ? mine : null, fd = !ls && F && !l4 ? at(F.items.filter(x => !x.cond), "f") : (l4 || {}).fd || null;
    const P = (D.pool || {})[k] || [], own = lessonQs(D, k, ls), qs = (own.length >= 2 ? own : own.concat(P.filter(x => ls ? x.b === ls.b && Math.abs(x.p - ls.p) < 12 && !own.includes(x) : true).sort((a, b) => hash(wk + n + a.q) - hash(wk + n + b.q)))).filter(x => !/-{5}|…{2}/.test(x.q)).slice(0, 4);
    const h = hadithOf(HB, k, wk + n), kk = k === "t4" ? "t3" : k, sL = ((QS || {}).items || []).filter(x => x.s && x.s[kk]), oL = (OD || {}).items || [], st_ = (!n && W.w && sL.find(x => x.id === W.s)) || at(sL, "s"), od = (!n && W.w && oL.find(x => x.id === W.w.o)) || at(((OD || {}).items || []).filter(x => x.k === k && !/camp|visit/.test(x.c)), "o"), fq = /t[34]/.test(k) ? at((FQ || {}).issues, "q") : null;
    const v = TQY.week(), tk = v ? TQY.T(v.task[k], (kd && kd.g) || "b") : "";
    const s = st(), id = k + ":" + (wk + n), R = (s.lq = s.lq || {}), T = R[id] = R[id] || [], ans = x => x.k === "tf" ? (x.a ? "صح" : "خطأ") : (x.o || [])[x.a];
    const steps = [
      h && ["📜", "نفتتح بحديث", 5, `<blockquote class="bdn">${esc(h.m)}<small>${esc(String(h.src).split(" • ")[0])}</small></blockquote><p>يقرؤه أحد الأبناء، ثم يعيده الباقون من حفظهم، ويذكر كل واحد كلمة فهمها منه.</p>`],
      ls ? ["📘", "درس اليوم من " + (SERIES[ls.s] || "المنهج"), 12, `<p><b>${esc(ls.l)}</b> — «${SERIES[ls.s]}» ${ls.s === "asas" ? "المستوى" : "الجزء"} ${toAr(ls.v)}، ص ${toAr(ls.p)}</p><p><a class="btn s" href="#/book/${esc(ls.b)}/${ls.p}">افتح الدرس</a></p><p>اسأل قبل القراءة: ماذا تعرفون عن «${esc(ls.l)}»؟ ثم اقرؤوا الدرس، وليشرح أحد الأبناء بلغته ما فهمه.</p>`]
        : l4 && !fd ? ["📘", "درس الأسبوع من " + esc(l4.from), 12, `<p><b>${esc(l4.l)}</b></p><p><a class="btn s" href="${esc(l4.h)}">افتح الدرس</a></p>`]
        : fd && ["📌", "مما لا يسع المسلم جهله", 12, `<p><b>${esc(fd.t)}</b></p><blockquote class="bdn">${esc(fd.q || "")}<small>${esc(((F.basis || {})[(fd.b || [])[0]] || {}).who || "")}</small></blockquote><p><a class="btn s" href="#/talaea/bidaya?fard=1#${esc(fd.id)}">افتح البند ودروسه</a></p>`],
      qs.length && ["❓", "نختبر فهمنا", 8, `<ol class="lqq">${qs.map(x => `<li>${esc(x.q)}${x.k === "tf" ? " <small>(صح أم خطأ؟)</small>" : x.o ? `<br><small>${x.o.map(esc).join(" • ")}</small>` : ""}<details><summary>الجواب</summary>${esc(ans(x) || "")}${x.w ? ` — <small>${esc(x.w)}</small>` : ""}</details></li>`).join("")}</ol>`],
      st_ && ["🌟", "قصة وعبرة", 8, `<p><b>${esc(st_.n)}</b>${st_.lq ? " — " + esc(st_.lq) : ""}</p>${(st_.fa || []).length ? `<p>العبر: ${st_.fa.map(esc).join(" ")}</p>` : ""}<p><a class="btn s" href="#/talaea/qasas?id=${esc(st_.id)}&k=${kk}">اقرأ القصة</a></p>${k === "t4" && st_.nq ? `<p><b>للنقاش:</b> ${esc(st_.nq)}</p>` : ""}`],
      fq && ["🧭", "قضية نتبصّر فيها", 8, `<p><b>${esc(fq.n)}</b></p><p>${esc(fq.intro)}</p><p><a class="btn s" href="#/talaea/furqan?i=${esc(fq.k)}">المعالم وأقوال المشايخ</a></p>`],
      od && ["🏕️", "نشاط مشترك", 15, `<p><b>${esc(od.t)}</b> — ${esc(od.g)}</p>${(od.m || []).length ? `<p>نحتاج: ${od.m.map(esc).join("، ")}</p>` : ""}<ol>${(od.s || []).map(x => `<li>${esc(x)}</li>`).join("")}</ol><p class="mut">السلامة: ${esc(od.safe || "")}. ${esc(((OD || {}).guard || {})[od.c] || "")}</p>`],
      ["🌱", "عملنا هذا الأسبوع", 4, `${tk ? `<p><b>${v.ic} ${esc(v.n)}:</b> ${esc(tk)}</p>` : "<p>اختاروا معًا خُلقًا من الدرس يعمل به كل واحد هذا الأسبوع.</p>"}<p>ويُسأل عنه في أول اللقاء القادم. ونختم بكفارة المجلس.</p>`]].filter(Boolean);
    const u = o => "#/talaea/liqa?k=" + (o.k || k) + "&n=" + (o.n ?? n);
    ctx.view_(ctx.head("لقاء الأسبوع", true) + `<section class="tlh lqw" data-id="${id}"><h2 class="talat">لقاء الأسبوع: ${esc(S0[1])}</h2><p>برنامج جاهز للأسرة أو المربي في نحو ${toAr(steps.reduce((a, x) => a + x[2], 0))} دقيقة. يتجدد كل سبت، وهو ختام <a href="#/talaea/khitta?k=${k}">خطة الأسبوع</a>: درسه وقصته ونشاطه وعمله منها${kd && kd.name ? ` (${esc(kd.name)})` : ""}.</p>
      <nav class="chips noprint" aria-label="المرحلة">${STG.map(([a, t]) => `<a class="chip${a === k ? " x" : ""}" href="${u({ k: a, n: 0 })}">${t}</a>`).join("")}</nav>
      <ol class="lqs">${steps.map(([ic, t, m, b], j) => `<li><div class="lqh"><span aria-hidden="true">${ic}</span><h3>${t}</h3><small>${toAr(m)} ${m > 10 ? "دقيقة" : "دقائق"}</small><label class="noprint"><input type="checkbox" data-lq="${j}"${T.includes(j) ? " checked" : ""}> تم</label></div>${b}</li>`).join("")}</ol>
      <div class="row noprint">${ls ? `<button class="btn p" data-tlh="done" data-k="${k}" data-id="${esc(ls.b + ":" + ls.p)}">✓ أتممنا اللقاء وانتقل الدرس</button>` : ""}<a class="btn s" href="${u({ n: n + 1 })}">لقاء آخر</a><button class="btn s" onclick="document.querySelectorAll('.lqw details').forEach(x=>x.open=true);print()">🖨 اطبعه</button></div></section></div>`);
  }
  document.addEventListener("change", e => { const x = e.target.closest("[data-lq]"); if (!x) return; const w = x.closest(".lqw"), s = st(), R = s.lq = s.lq || {}; R[w.dataset.id] = [...w.querySelectorAll("[data-lq]:checked")].map(y => +y.dataset.lq); Object.keys(R).slice(0, -8).forEach(z => delete R[z]); save(); });

  return { home, bidaya, liqa, st, save, data, stageOf, nextLesson, isDone, lessonQs, hadithOf, t4Lessons, weekCard, j1, STG, SERIES };
})();
