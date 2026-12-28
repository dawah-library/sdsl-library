/* «حلقتي» في الطلائع — المرحلة (أ) (طلب المدير، ٢٨ ديسمبر ٢٠٢٦): docs/tala-halaqa.md، والتصميم docs/superpowers/specs/2026-12-28-tala-halaqa-design.md
   لمن لا يجد حلقة بمنهج الدعوة: جلسة يومية واحدة تقود الطفل خطوة خطوة، بأبعادها الأربعة: أتعلّم، أعمل، أتخلّق، أتفاعل.
   #/talaea/halaqa?k=<المرحلة>   الجلسة: نفتتح ← وردي ← درسي ← فهمتُ؟ ← موقف وقرار ← ألعب ← عملي ← الختام
   #/talaea/rihla?k=<المرحلة>    خريطة الرحلة: وحدات المنهج ومحطات دروسه، منجز والآن وقادم.
   كل المحتوى من المنشور المعتمد بلا نموذج: الدرس من خطة الأسبوع (TWK.plan)، وأسئلته (TLH.lessonQs)، والحديث (TLH.hadithOf)،
   والقيمة وآيتها ومواقفها ومهمتها (TQY)، واللعبة من باب الدرس (TWK.game). وإتمام الجلسة يُتم يوم الخطة، فلا يتكرر العمل.
   المحفوظ في ملف الطفل: hs = {d اليوم، k، i الخطوة، ok الخطوات المنجزة، q إجابات الأسئلة، p الموقف المختار، n النجوم، f انتهت، h: {تاريخ: [منجز، انتهت]}}.
   والعبادات (الورد) تُذكر ولا تُعد بالنجوم، ولا ترتيب بين الأطفال. */
const THQ = (() => {
  const MIN = { t1: 15, t2: 20, t3: 25, t4: 25 };
  const COL = { t1: "a1", t2: "a2", t3: "a3", t4: "a4" };
  const DUA = "سُبْحَانَكَ اللَّهُمَّ وَبِحَمْدِكَ، أَشْهَدُ أَنْ لَا إِلَهَ إِلَّا أَنْتَ، أَسْتَغْفِرُكَ وَأَتُوبُ إِلَيْكَ";
  const T = (s, g) => typeof TQY !== "undefined" ? TQY.T(s, g || "b") : String(s || "").replace(/\{([^{}|]*)\|([^{}|]*)\}/g, "$1");
  const hash = t => { let h = 0; for (const c of String(t)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
  const ar = n => typeof toAr === "function" ? toAr(n) : String(n);

  /* سجل جلسة اليوم: يوم جديد يبدأ جلسة جديدة، وما مضى يبقى في h (آخر ٩٠ يومًا) */
  function recOf(s, k, d) {
    let r = s.hs;
    if (!r || r.d !== d) { const h = (r && r.h) || {}; if (r && r.d) h[r.d] = [Object.keys(r.ok || {}).length, r.f ? 1 : 0]; Object.keys(h).sort().slice(0, -90).forEach(x => delete h[x]); r = s.hs = { d, k, i: -1, ok: {}, q: {}, n: 0, h }; }
    if (k && r.k !== k) { r.k = k; r.i = -1; r.ok = {}; r.q = {}; r.p = undefined; delete r.rvl; r.rq = {}; }
    return r;
  }
  // الخطوة التالية التي لم تُنجز بعد الخطوة i؛ وإن أُنجز كل شيء فالختام (طول القائمة)
  const nextOf = (r, ids) => { for (let j = r.i + 1; j < ids.length; j++) if (!r.ok[ids[j]]) return j; for (let j = 0; j < ids.length; j++) if (!r.ok[ids[j]]) return j; return ids.length; };
  const doneN = (r, ids) => ids.filter(x => r.ok[x]).length;
  // أيام متتالية حضر فيها الطفل حلقته (تُحسب الجلسة إذا أُنجزت نصف خطواتها)، لا يكسرها يوم الجمعة
  function streak(r, d) {
    const h = Object.assign({}, r.h || {}); if (r.d) h[r.d] = [Object.keys(r.ok || {}).length, r.f ? 1 : 0];
    let n = 0, t = new Date(d + "T12:00:00Z");
    if (!(h[d] && h[d][0] >= 3)) t = new Date(t - 864e5);
    for (let i = 0; i < 400; i++) { const k = t.toISOString().slice(0, 10), x = h[k]; if (x && x[0] >= 3) n++; else if (t.getUTCDay() !== 5) break; t = new Date(t - 864e5); }
    return n;
  }
  // نجوم الجلسة: لكل خطوة نجومها مرة واحدة، والورد بلا نجوم
  const STAR = { open: 1, wird: 0, lesson: 2, qs: 0, rev: 1, situ: 1, sahifa: 0, game: 1, task: 1 };

  /* ---------- المراجعة المتباعدة (المرحلة ج) ----------
     كل درس يُتم في الحلقة يدخل rv = {lid: [المرحلة, تاريخ الاستحقاق]}: يُراجَع بعد ١ ثم ٣ ثم ٧ أيام.
     الإجابة كلها صحيحة تنقله إلى الفترة التالية (وبعد الثالثة يُعد متقنًا ويخرج)، والخطأ يعيده إلى الغد. */
  const GAP = [1, 3, 7];
  const idOfL = x => x.id || x.b + ":" + x.p;
  const qOK = z => z.k === "tf" || (z.o || []).length >= 2;
  const lessonsOf = async k => k === "t4" ? await TLH.t4Lessons() : ((await TLH.data()).lessons || {})[k] || [];
  function rvAdd(s, lid, d) { const R = s.rv = s.rv || {}; if (!R[lid]) R[lid] = [0, dayAdd(d, GAP[0])]; }
  function rvDone(s, lid, allOk, d) { const R = s.rv = s.rv || {}, x = R[lid]; if (!x) return;
    if (!allOk) { R[lid] = [x[0], dayAdd(d, 1)]; return; } const n = x[0] + 1; if (n >= GAP.length) delete R[lid]; else R[lid] = [n, dayAdd(d, GAP[n])]; }
  const revQs = (D, k, x, d) => (x ? TLH.lessonQs(D, k, x).filter(qOK) : []).sort((a, b) => hash(d + a.q) - hash(d + b.q)).slice(0, 2);
  // أقدم درس حلّ موعده (عدا درس اليوم)؛ وما لا أسئلة له يخرج من الطابور
  function rvPick(s, L, D, k, d, skip) { const R = s.rv || {};
    for (const [lid, v] of Object.entries(R).sort((a, b) => a[1][1] < b[1][1] ? -1 : 1)) { if (v[1] > d || lid === skip) continue;
      const x = L.find(y => idOfL(y) === lid), qs = revQs(D, k, x, d); if (qs.length < 2) { delete R[lid]; continue; } return lid; }
    return ""; }

  /* ---------- «صحيفتي»: محاسبة يومية لطيفة (المرحلة ب) ----------
     بلا نجوم ولا ترتيب: بين الطفل وربه، ويراها والداه ليعيناه. sh = {تاريخ: {p: [الفجر…العشاء], am, pm, q, birr, sidq, lisan, sam}}، آخر ٦٠ يومًا */
  const PRAY = ["الفجر", "الظهر", "العصر", "المغرب", "العشاء"];
  const SHI = k => [["am", "🌅", "أذكار الصباح"], ["pm", "🌇", "أذكار المساء"], ["q", "📖", "{قرأت|قرأتُ} وردي من القرآن"], ["birr", "🤲", "{أطعت|أطعتُ} والديّ {وبررتهما|وبررتُهما}"], ["sidq", "💬", "{صدقت|صدقتُ} في كلامي"]]
    .concat(/t[34]/.test(k) ? [["lisan", "🤐", "{حفظت|حفظتُ} لساني من الغيبة والسخرية"], ["sam", "👁️", "{حفظت|حفظتُ} سمعي وبصري عما لا يرضي الله"]] : []);
  const shOf = (s, d) => { const H = s.sh = s.sh || {}; Object.keys(H).sort().slice(0, -60).forEach(x => delete H[x]); return H[d] = H[d] || { p: [0, 0, 0, 0, 0] }; };
  // نسبة اليوم: الصلوات الخمس نصفها، وسائر البنود نصفها
  const shPct = (x, k) => { if (!x) return 0; const p = (x.p || []).filter(Boolean).length / 5, L = SHI(k), o = L.filter(([f]) => x[f]).length / L.length; return Math.round(50 * p + 50 * o); };
  const dayAdd = (d, n) => new Date(new Date(d + "T12:00:00Z").getTime() + n * 864e5).toISOString().slice(0, 10);
  const WDN = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];

  /* ---------- بناء الجلسة من المنشور ---------- */
  const lesH = x => x.h || `#/book/${esc(x.b)}/${x.p}`;
  async function build(k, g) {
    const D = await TLH.data(), P = await TWK.plan(k, g), wd = TQY.wd(), x = (wd === 4 && P.ls[1]) || P.ls[0] || null, id = x ? P.idOf(x) : "";
    const v = TQY.week(), HB = await TLH.j1("tala-hadith"), h = TLH.hadithOf(HB, k, TQY.wk());
    let qs = x ? TLH.lessonQs(D, k, x) : [];
    if (qs.length < 2 && x && x.b) qs = qs.concat(((D.pool || {})[k] || []).filter(z => z.b === x.b && Math.abs(z.p - x.p) < 12 && !qs.includes(z) && !/-{5}|…{2}/.test(z.q)).sort((a, b) => hash(TQY.wk() + a.q) - hash(TQY.wk() + b.q)));
    qs = qs.filter(z => z.k === "tf" || (z.o || []).length >= 2).slice(0, 3);
    const sit = typeof TQY.situ === "function" ? TQY.situ(k, g, v, TQY.wk() * 7 + wd) : null, gm = TWK.game(k, x);
    // مراجعة اليوم تُثبَّت في سجل اليوم (rvl) فلا تتبدل الخطوات أثناء الجلسة
    const s = TLH.st(), d = today(), r = recOf(s, k, d), L = await lessonsOf(k); if (r.rvl == null) r.rvl = rvPick(s, L, D, k, d, id);
    const rx = r.rvl ? L.find(y => idOfL(y) === r.rvl) : null, rqs = revQs(D, k, rx, d);
    const S0 = [
      { id: "open", ic: "📖", t: "نفتتح", sub: "أتعلّم", min: 2, v, h },
      { id: "wird", ic: "🌙", t: "وردي من القرآن", sub: "أتعبّد", min: k === "t1" ? 3 : 5 },
      x ? { id: "lesson", ic: "📘", t: "درسي", sub: "أتعلّم", min: k === "t1" ? 5 : 8, x, lid: id } : null,
      x ? { id: "qs", ic: "❓", t: qs.length ? "هل فهمتُ؟" : "أشرح ما فهمت", sub: "أتفاعل", min: 3, qs } : null,
      rx && rqs.length ? { id: "rev", ic: "🔁", t: "أراجع: " + rx.l, sub: "أتذكّر", min: 2, qs: rqs, rl: r.rvl, x: rx } : null,
      sit ? { id: "situ", ic: "🎒", t: "موقف وقرار", sub: "أتخلّق", min: 2, sit } : null,
      { id: "sahifa", ic: "📒", t: "صحيفتي", sub: "أحاسب نفسي", min: 2 },
      { id: "game", ic: "🎮", t: "ألعب: " + gm.n, sub: "أتفاعل", min: 4, gm },
      v ? { id: "task", ic: "🏠", t: "عملي هذا الأسبوع", sub: "أعمل", min: 1, v } : null
    ].filter(Boolean);
    const qp = v ? (await pathsOf(k)).find(y => y.v === v.id && !(s.qp || {})[y.id]) || null : null;
    return { k, g, D, P, x, v, qp, steps: S0 };
  }

  /* ---------- العرض ---------- */
  let C = null, Q = null, B = null;
  const kidOf = () => C && C.kid && C.kid();
  const stageOf = q => { const kd = kidOf(); return kd ? kd.track : TLH.STG.some(s => s[0] === q.k) ? q.k : TLH.stageOf(C) || "t2"; };
  const sexOf = () => (kidOf() || {}).g || TLH.st().sx || "";
  const bar = (r, ids) => `<ol class="thqbar" aria-label="خطوات الجلسة">${ids.map((x, j) => `<li class="${r.ok[x] ? "ok" : ""}${j === r.i ? " now" : ""}"><span class="vh">${r.ok[x] ? "تمت" : ""}</span></li>`).join("")}</ol>`;
  const btn = (a, t, cls, extra) => `<button class="btn ${cls || "p"}" data-thq="${a}"${extra || ""}>${t}</button>`;
  const go = (h, t, s) => `<a class="btn${s ? " s" : ""}" href="${h}">${t}</a>`;

  function qHtml(st, r, j, A, act) {
    A = A || r.q; const z = st.qs[j], a = A[j], opts = z.k === "tf" ? [["true", "✓ صح"], ["false", "✗ خطأ"]] : z.o.map((o, i) => [String(i), o]).sort((x, y) => hash(z.q + x[1]) - hash(z.q + y[1]));
    const right = z.k === "tf" ? String(!!z.a) : String(z.a);
    return `<div class="thqq"><p class="thqqn">السؤال ${ar(j + 1)} من ${ar(st.qs.length)}</p><p class="thqqt">${esc(z.q)}</p><div class="thqopts">${opts.map(([v, t]) => `<button class="thqo${a != null ? (v === right ? " ok" : v === a ? " no" : "") : ""}" data-thq="${act || "ans"}" data-j="${j}" data-v="${esc(v)}"${a != null ? " disabled" : ""}>${esc(t)}</button>`).join("")}</div>
      ${a != null ? `<p class="${a === right ? "okm" : "nom"}" role="status">${a === right ? "أحسنت! ⭐" : "ليست هذه؛ والصواب ما ظُلِّل بالأخضر."}</p>${z.w ? `<p class="mut">${esc(String(z.w).replace(/^\s*(?:أحسنت[مِيَ]*|ممتاز|رائع|أصبت|صحيح)[^.!،:]{0,30}[.!،:]\s*/, ""))}</p>` : ""}` : ""}</div>`;
  }

  function stepHtml(st, r, g, k) {
    const done = !!r.ok[st.id], nx = done ? btn("next", "التالي ←") : "";
    if (st.id === "open") {
      const v = st.v, h = st.h;
      return `${v ? `<p class="thqlead">${v.ic} قيمة هذا الأسبوع: <b>${esc(v.n)}</b></p><p class="hqay">﴿${esc(v.q.t)}﴾ <small>[${esc(v.q.n)}: ${ar(v.q.a)}${v.q.b > v.q.a ? "–" + ar(v.q.b) : ""}]</small></p>` : ""}
        ${h ? `<blockquote class="bdn">${esc(h.m)}<small>${esc(String(h.src).split(" • ")[0])}</small></blockquote>` : v ? `<p class="hqhd">قال النبي ﷺ: «${esc(v.h.t)}» <small>${esc(v.h.src)}</small></p>` : ""}
        <p>${k === "t1" ? T("{اقرأها|اقرئيها} مع أحد والديك، ثم {رددها|ردديها} ثلاثًا.", g) : T("{اقرأ|اقرئي} بتدبر، ثم {اسأل|اسألي} نفسك: ماذا {أعمل|أعمل} بها اليوم؟", g)}</p>
        <div class="row">${done ? nx : btn("ok", T("✓ {قرأتها|قرأتُها}", g))}</div>`;
    }
    if (st.id === "wird") return `<p>${k === "t1" ? T("{يسمع|تسمع} الآيات ثلاثًا، ثم {يرددها|ترددها} مع أحد الوالدين.", g) : T("{احفظ|احفظي} نصيب اليوم، ثم {راجع|راجعي} ما قبله.", g)}</p>
      <p class="mut">الورد لله، فلا يُعد بالنجوم. وأجره أعظم من كل نجمة.</p><div class="row">${go("#/talaea/hifz", "🌙 افتح الحفظ", 1)}${done ? nx : btn("ok", T("✓ {أتممت|أتممتُ} وردي", g))}${done ? "" : btn("skip", "لاحقًا", "s")}</div>`;
    if (st.id === "lesson") { const x = st.x;
      return `<p class="thqlead"><b>${esc(x.l)}</b></p><p class="mut">${x.s ? `«${TLH.SERIES[x.s]}» ${x.s === "asas" ? "المستوى" : "الجزء"} ${ar(x.v)}، ص ${ar(x.p)}${x.e > x.p ? " إلى " + ar(x.e) : ""}` : "من " + esc(x.from || "")}</p>
        ${x.fd ? `<blockquote class="bdn">${esc(x.fd.q)}<small>${esc(x.who || "")}</small></blockquote>` : ""}
        <p>${k === "t1" ? T("{يقرأ|تقرأ} الدرس مع أحد الوالدين، ثم {يعود|تعود} إلى هنا.", g) : T("{افتح|افتحي} الدرس و{اقرأه|اقرئيه} كاملًا، ثم {عد|عودي} إلى هنا لتكمل حلقتك.", g)}</p>
        <div class="row">${go(lesH(x), "📘 افتح الدرس", done)}${done ? nx : btn("ok", T("✓ {قرأت|قرأتُ} الدرس", g))}</div>`; }
    if (st.id === "qs") {
      if (!st.qs.length) return `<p>${T("{اشرح|اشرحي} الدرس لأحد من أهل البيت بكلامك، ثم {اسأله|اسأليه} سؤالين عنه.", g)}</p><div class="row">${done ? nx : btn("ok", T("✓ {شرحته|شرحتُه}", g))}</div>`;
      const all = st.qs.every((_, j) => r.q[j] != null), j = all ? st.qs.length - 1 : st.qs.findIndex((_, j) => r.q[j] == null);
      return st.qs.map((_, i) => i <= j ? qHtml(st, r, i) : "").join("") + (all ? `<div class="row">${done ? nx : btn("ok", "التالي ←")}</div>` : "");
    }
    if (st.id === "situ") { const x = st.sit, o = r.p != null ? x.o[r.p] : null;
      const qs0 = B && B.qp ? `<p class="mut">📖 ${T("وفي «قصتي أختار» قصة عن قيمة الأسبوع:", g)} <a href="#/talaea/qissa?k=${k}&id=${encodeURIComponent(B.qp.id)}">${esc(T(B.qp.t, g))}</a></p>` : "";
      return `<p class="thqlead">${esc(T(x.t, g))}</p><p class="mut">${T("ماذا {تفعل|تفعلين}؟", g)}</p><div class="thqopts">${x.o.map((a, i) => `<button class="thqo${o ? (i === r.p ? (a.w <= 0 ? " ok" : " no") : "") : ""}" data-thq="pick" data-i="${i}"${o ? " disabled" : ""}>${esc(T(a.t, g))}</button>`).join("")}</div>
        ${o ? `<p class="${o.w <= 0 ? "okm" : "nom"}" role="status">${esc(T(o.r, g))}</p>${o.w > 0 && x.fix ? `<p>${T("والأحسن:", g)} <b>${esc(T(x.fix, g))}</b></p>` : ""}${qs0}<div class="row">${done ? nx : btn("ok", "التالي ←")}</div>` : ""}`; }
    if (st.id === "rev") { const A = r.rq = r.rq || {}, all = st.qs.every((_, j) => A[j] != null), j = all ? st.qs.length - 1 : st.qs.findIndex((_, j) => A[j] == null);
      return `<p class="mut">${T("{درست|درستِ} هذا الدرس من قبل؛ والمراجعة بعد يوم ثم ثلاثة ثم أسبوع تثبّت العلم.", g)} ${go(lesH(st.x), "📘 الدرس", 1)}</p>` + st.qs.map((_, i) => i <= j ? qHtml(st, r, i, A, "rans") : "").join("") + (all ? `<div class="row">${done ? nx : btn("ok", "التالي ←")}</div>` : ""); }
    if (st.id === "sahifa") return shHtml(k, g, today(), 1) + `<div class="row">${done ? nx : btn("ok", T("✓ {حفظت|حفظتُ} صحيفتي", g))}</div>`;
    if (st.id === "game") return `<p>${T("لعبة قصيرة من باب درسك. {العب|العبي} جولة واحدة، ثم {عد|عودي} إلى هنا.", g)}</p><div class="row">${go(st.gm.h, "🎮 " + esc(st.gm.n), done)}${done ? nx : btn("ok", T("✓ {لعبت|لعبتُ}", g))}${done ? "" : btn("skip", "ليس اليوم", "s")}</div>`;
    if (st.id === "task") { const v = st.v, td = TWK.taskDone();
      return `<p class="thqlead">${v.ic} ${esc(T(v.task[k], g))}</p><p class="mut">العمل ثمرة العلم. ${td ? "" : T("{اعزم|اعزمي} عليها اليوم، {وأخبر|وأخبري} والديك إذا {أنجزتها|أنجزتِها}.", g)}</p>
        <div class="row">${td ? "<p><b>✓ أنجزتها هذا الأسبوع</b></p>" + (done ? nx : btn("ok", "التالي ←")) : done ? btn("taskdone", T("✓ {أنجزتها|أنجزتُها}", g), "s") + nx : btn("taskdone", T("✓ {أنجزتها|أنجزتُها}", g)) + btn("ok", T("{سأعملها|سأعملها} إن شاء الله", g), "s")}</div>`; }
    return "";
  }

  function endHtml(B, r, g, k) {
    const ids = B.steps.map(x => x.id), n = doneN(r, ids), sk = streak(r, today());
    return `<div class="thqend"><svg class="thqsun" viewBox="0 0 120 70" aria-hidden="true"><path d="M10 64h100" class="g"/><circle cx="60" cy="58" r="26" class="s"/>${[0, 1, 2, 3, 4, 5, 6].map(i => { const a = Math.PI * (i / 6); return `<path d="M${60 - 34 * Math.cos(a)} ${58 - 34 * Math.sin(a)}L${60 - 44 * Math.cos(a)} ${58 - 44 * Math.sin(a)}" class="r"/>`; }).join("")}</svg>
      <h3>${n >= ids.length ? T("أتممت حلقتك اليوم، {بارك الله فيك|بارك الله فيكِ}", g) : T("ختمت حلقتك اليوم", g)}</h3>
      <p>${ar(n)} من ${ar(ids.length)} خطوات${r.n ? `، ⭐ ${ar(r.n)} نجوم` : ""}${sk >= 2 ? `، 🔥 ${ar(sk)} أيام متتالية` : ""}</p>
      <p class="thqdua">نختم بدعاء كفارة المجلس:<br><b>«${DUA}»</b><small>رواه أبو داود والترمذي</small></p>
      <div class="row" style="justify-content:center">${go(`#/talaea/rihla?k=${k}`, "🗺️ رحلتي")}${go(`#/talaea/khitta?k=${k}`, "🗓️ خطة الأسبوع", 1)}${ids.some(x => !r.ok[x]) ? btn("again", "أكمل ما بقي", "s") : ""}</div></div>`;
  }

  async function view(q, ctx) {
    C = ctx; Q = q; await TQY.load(); const k = stageOf(q), g = sexOf(), kd = kidOf(), S0 = TLH.STG.find(x => x[0] === k);
    B = await build(k, g); const r = recOf(TLH.st(), k, today()), ids = B.steps.map(x => x.id);
    if (r.i >= ids.length && ids.some(x => !r.ok[x]) && !r.f) r.i = nextOf({ i: -1, ok: r.ok }, ids);
    let body;
    if (r.i < 0) body = `<div class="thqintro"><p class="thqhi">${T("بسم الله نبدأ", g)}${kd && kd.name ? "، يا " + esc(kd.name) : ""}</p><p>${T("حلقتك اليوم نحو {n} دقيقة، خطوة بعد خطوة:", g).replace("{n}", ar(MIN[k]))}</p>
      <ol class="thqlist">${B.steps.map(x => `<li class="${r.ok[x.id] ? "ok" : ""}"><span aria-hidden="true">${x.ic}</span><b>${esc(x.t)}</b><small>${x.sub}</small></li>`).join("")}</ol>
      <div class="row">${btn("start", "▶ " + T("{ابدأ|ابدئي} الحلقة", g))}${go(`#/talaea/rihla?k=${k}`, "🗺️ رحلتي", 1)}</div></div>`;
    else if (r.i >= ids.length) body = endHtml(B, r, g, k);
    else { const st = B.steps[r.i]; body = `<div class="thqstep" data-id="${st.id}"><p class="thqsub">${st.sub} — ${ar(st.min)} ${st.min > 2 ? "دقائق" : "دقيقة"}</p><h3><span aria-hidden="true">${st.ic}</span> ${esc(st.t)}</h3>${stepHtml(st, r, g, k)}</div>
      <nav class="thqnav noprint">${r.i > 0 ? btn("prev", "→ السابق", "s") : ""}${btn("end", "إنهاء الحلقة", "s")}</nav>`; }
    ctx.view_(ctx.head("حلقتي", true) + `<section class="tlh thq noprt ${COL[k]}"><div class="thqtop"><div><small>${esc(S0[1])}</small><h2 class="talat">حلقتي اليوم</h2></div><span class="thqstar">⭐ ${ar(r.n || 0)}</span></div>
      ${r.i >= 0 ? bar(r, ids) : ""}${body}</section></div>`);
    const f = document.querySelector(".thqstep h3, .thqend h3"); if (f && r.i >= 0) { f.setAttribute("tabindex", "-1"); try { f.focus({ preventScroll: true }); } catch (e) { } }
  }

  // بطاقة الرئيسية: أول ما يراه الطفل
  async function card(k, kd) {
    await TQY.load(); const g = (kd && kd.g) || TLH.st().sx || "", b = await build(k, g), r = recOf(TLH.st(), k, today()), ids = b.steps.map(x => x.id), n = doneN(r, ids), sk = streak(r, today());
    const fin = n >= ids.length || r.f, lbl = fin ? "✓ أتممت حلقة اليوم" : n ? "▶ " + T("{أكمل|أكملي} حلقتك", g) : "▶ " + T("{ابدأ|ابدئي} حلقة اليوم", g);
    return `<section class="thqcard ${COL[k]}" aria-label="حلقتي اليوم"><div class="thqctop"><div><small>حلقتي اليوم — نحو ${ar(MIN[k])} دقيقة</small><h3>${b.x ? esc(b.x.l) : "حلقة اليوم"}</h3></div>${ring(n, ids.length)}</div>
      <ul class="thqchips">${b.steps.map(x => `<li class="${r.ok[x.id] ? "ok" : ""}" title="${esc(x.t)}"><span aria-hidden="true">${x.ic}</span><span class="vh">${esc(x.t)}</span></li>`).join("")}</ul>
      <div class="row"><a class="btn p" href="#/talaea/halaqa?k=${k}">${lbl}</a><a class="btn s" href="#/talaea/rihla?k=${k}">🗺️ رحلتي</a></div>${sk >= 2 ? `<p class="mut">🔥 ${ar(sk)} أيام متتالية في حلقتك</p>` : ""}</section>`;
  }
  const ring = (n, m) => { const p = m ? n / m : 0, c = 2 * Math.PI * 22; return `<svg class="thqring" viewBox="0 0 56 56" role="img" aria-label="${ar(n)} من ${ar(m)}"><circle cx="28" cy="28" r="22" class="b"/><circle cx="28" cy="28" r="22" class="f" stroke-dasharray="${(c * p).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 28 28)"/><text x="28" y="33" text-anchor="middle">${ar(n)}/${ar(m)}</text></svg>`; };

  /* ---------- صفحة «صحيفتي» وقائمتها ---------- */
  function shHtml(k, g, d, inHalaqa) {
    const s = TLH.st(), x = (s.sh || {})[d] || { p: [] }, tb = (f, i, on, t, ic) => `<button class="thsh${on ? " on" : ""}" data-thq="sh" data-d="${d}" data-f="${f}"${i != null ? ` data-i="${i}"` : ""} aria-pressed="${!!on}"><i aria-hidden="true">${on ? "✓" : ic}</i>${t}</button>`;
    return `<div class="thsheet"><p class="thshh">🕌 ${T("{صليت|صليتُ} في الوقت", g)}</p><div class="thshp">${PRAY.map((n, i) => tb("p", i, (x.p || [])[i], n, "")).join("")}</div>
      <div class="thshl">${SHI(k).map(([f, ic, t]) => tb(f, null, x[f], esc(T(t, g)), ic)).join("")}</div>
      <p class="mut">${inHalaqa ? T("{علّم|علّمي} ما كان منك اليوم، وما بقي من يومك {تدركه|تدركينه} بإذن الله.", g) : T("صحيفتك بينك وبين ربك، ويراها والداك ليعيناك. وما فات {تدركه|تدركينه} بالتوبة والعزم، فلا {تحزن|تحزني}.", g)}</p></div>`;
  }
  function weekStrip(s, k, d) {
    const L = [6, 5, 4, 3, 2, 1, 0].map(n => dayAdd(d, -n));
    return `<ol class="thweek" aria-label="صحيفة الأسبوع">${L.map(x => { const p = shPct((s.sh || {})[x], k), wd = new Date(x + "T12:00:00Z").getUTCDay(); return `<li class="${x === d ? "now" : ""}"><a href="#/talaea/sahifa?d=${x}"><svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15" class="b"/><circle cx="18" cy="18" r="15" class="f" stroke-dasharray="${(94.2 * p / 100).toFixed(1)} 94.2" transform="rotate(-90 18 18)"/></svg><span>${WDN[wd].replace(/^ال/, "")}</span><span class="vh">${ar(p)}٪</span></a></li>`; }).join("")}</ol>`;
  }
  async function sahifa(q, ctx) {
    C = ctx; B = null; await TQY.load(); const k = stageOf(q), g = sexOf(), d0 = today(), d = /^\d{4}-\d\d-\d\d$/.test(q.d || "") && q.d <= d0 && q.d >= dayAdd(d0, -6) ? q.d : d0, s = TLH.st(), S0 = TLH.STG.find(x => x[0] === k);
    const lbl = d === d0 ? "اليوم" : d === dayAdd(d0, -1) ? "أمس" : WDN[new Date(d + "T12:00:00Z").getUTCDay()];
    ctx.view_(ctx.head("صحيفتي", true) + `<section class="tlh thq noprt ${COL[k]}"><div class="thqtop"><div><small>${esc(S0[1])}</small><h2 class="talat">📒 صحيفتي: ${lbl}</h2></div></div>
      <p class="thqlead">${T("قال عمر رضي الله عنه: «حاسبوا أنفسكم قبل أن تُحاسَبوا». {علّم|علّمي} ما كان منك، بلا نجوم ولا مقارنة.", g)}</p>
      ${weekStrip(s, k, d)}<div class="thqstep">${shHtml(k, g, d)}</div>
      <div class="row">${d !== dayAdd(d0, -1) ? `<a class="btn s" href="#/talaea/sahifa?d=${dayAdd(d0, -1)}">صحيفة أمس</a>` : ""}${d !== d0 ? `<a class="btn s" href="#/talaea/sahifa">صحيفة اليوم</a>` : ""}<a class="btn p" href="#/talaea/halaqa?k=${k}">🕌 حلقتي</a></div></section></div>`);
  }
  /* ركن الوالدين: حال كل طفل في حلقته وصحيفته، وتأكيد مهمة الأسبوع (تأكيد الوالد يضاعف نجومها) */
  function kidLine(x) {
    const h = (S.talaK || {})[x.id] || {}, d0 = today(), L = [6, 5, 4, 3, 2, 1, 0].map(n => dayAdd(d0, -n)), r = h.hs || {}, H = Object.assign({}, r.h || {}); if (r.d) H[r.d] = [Object.keys(r.ok || {}).length, r.f ? 1 : 0];
    const hq = L.filter(d => H[d] && H[d][0] >= 3).length, sh = h.sh || {}, pr = L.reduce((a, d) => a + ((sh[d] || {}).p || []).filter(Boolean).length, 0), dz = L.reduce((a, d) => a + ((sh[d] || {}).am ? 1 : 0) + ((sh[d] || {}).pm ? 1 : 0), 0), any = L.some(d => sh[d]);
    const tw = h.tw, wk = TQY.wk(), td = tw && tw.w === wk && tw.task, pc = (h.pc || {})[wk];
    const f = x.sex === "f", hu = f ? "ها" : "ه";
    return `<div class="thkid"><p>🕌 حلقتي: <b>${ar(hq)}</b> من ٧ أيام هذا الأسبوع${hq ? "" : `، فشجّع${hu} على جلسة قصيرة اليوم`}.</p>
      <p>📒 صحيفة الأسبوع: ${any ? `الصلاة في وقتها <b>${ar(pr)}</b> من ٣٥، والأذكار <b>${ar(dz)}</b> من ١٤` : "لم يكتب فيها بعد"}. <span class="mut">للعون لا للعتاب.</span></p>
      <p>🏠 مهمة الأسبوع: ${td ? pc ? `<b>✓ ${f ? "أنجزتها" : "أنجزها"}، وأكّدتَ ذلك</b>` : `${f ? "أنجزتها بقولها" : "أنجزها بقوله"}. <button class="btn s" data-thq="pconf" data-id="${esc(x.id)}">✓ أؤكد أن${hu} ${f ? "أنجزتها" : "أنجزها"} (نجمتان إضافيتان)</button>` : f ? "لم تنجزها بعد" : "لم ينجزها بعد"}</p></div>`;
  }

  /* ---------- خريطة الرحلة ---------- */
  async function rihla(q, ctx) {
    C = ctx; const k = stageOf(q), S0 = TLH.STG.find(x => x[0] === k), D = await TLH.data(), s = TLH.st(), dn = s.done[k] || [];
    const L = k === "t4" ? await TLH.t4Lessons() : (D.lessons || {})[k] || [], idOf = x => x.id || x.b + ":" + x.p, cur = L.find(x => !TLH.isDone(x, dn));
    const unitOf = x => x.s ? x.s + ":" + x.v : x.from || "دروس", uname = x => x.s ? `«${TLH.SERIES[x.s]}» ${x.s === "asas" ? "المستوى" : "الجزء"} ${ar(x.v)}` : esc(x.from || "دروس");
    const U = []; L.forEach(x => { const u = unitOf(x); let g = U.find(y => y.u === u); if (!g) U.push(g = { u, n: uname(x), L: [] }); g.L.push(x); });
    const OFF = [0, 1, 2, 1], doneAll = L.filter(x => TLH.isDone(x, dn)).length;
    const unitH = (g, ui) => { const d = g.L.filter(x => TLH.isDone(x, dn)).length, full = d === g.L.length, has = cur && g.L.includes(cur);
      return `<details class="thru${full ? " full" : ""}${has ? " now" : ""}"${has || (!cur && ui === U.length - 1) ? " open" : ""}><summary><span class="thub" aria-hidden="true">${full ? "🏅" : has ? "📍" : "🔒"}</span><b>${g.n}</b><small>${ar(d)} من ${ar(g.L.length)}</small><i class="thubar"><i style="width:${Math.round(100 * d / g.L.length)}%"></i></i></summary>
        ${(() => { const us = unitState(s, D, k, g); return us.full && us.test !== "none" ? `<p class="thut">${us.test === "ok" ? `🏅 اجتزت اختبار الوحدة (${ar(us.best)}٪)` : `<a class="btn s" href="#/talaea/ikhtibar?k=${k}&u=${encodeURIComponent(g.u)}">📝 اختبار الوحدة</a>`}</p>` : ""; })()}
        <ol class="thpath">${g.L.map((x, j) => { const ok = TLH.isDone(x, dn), now = x === cur; return `<li class="o${OFF[j % 4]}${ok ? " ok" : now ? " now" : ""}"><a href="${now ? `#/talaea/halaqa?k=${k}` : lesH(x)}"><i aria-hidden="true">${ok ? "✓" : now ? "▶" : ar(j + 1)}</i><span>${esc(x.l)}</span></a></li>`; }).join("")}</ol></details>`; };
    ctx.view_(ctx.head("رحلتي", true) + `<section class="tlh thq ${COL[k]}"><div class="thqtop"><div><small>${esc(S0[1])}</small><h2 class="talat">رحلتي في المنهج</h2></div>${ring(doneAll, L.length || 1)}</div>
      <p>${L.length ? `${T("قطعت {n} من {m} درسًا.", "b").replace("{n}", ar(doneAll)).replace("{m}", ar(L.length))} ${cur ? "محطتك القادمة: <b>" + esc(cur.l) + "</b>." : "أتممت منهج مرحلتك، بارك الله فيك! 🎉"}` : "تُضاف دروس مرحلتك قريبًا بإذن الله."}</p>
      <div class="row">${cur ? go(`#/talaea/halaqa?k=${k}`, "▶ حلقة اليوم") : ""}${go(`#/talaea/manhaj?k=${k}`, "📘 المنهج كاملًا", 1)}${go(`#/talaea/shahada?k=${k}`, "🎓 شهادتي", 1)}</div>
      ${U.map(unitH).join("")}</section></div>`);
  }

  /* ---------- اختبار الوحدة والشهادة (المرحلة ج) ----------
     الاختبار بعد إتمام دروس الوحدة: حتى ١٢ سؤالًا من أسئلة دروسها المعتمدة، والنجاح ٧٠٪، ولا تصحيح أثناءه بل في آخره
     مع الدروس التي تحتاج مراجعة. ut = {الوحدة: {b أفضل نسبة، ok، n المحاولات، at}}. الوحدة التي لا تكفي أسئلتها (أقل من ٥)
     تُحسب بإتمام دروسها. والشهادة لمن أتم دروس مرحلته واجتاز اختبارات وحداتها. */
  const PASS = 0.7, UMIN = 5, UMAX = 12;
  const unitKey = x => x.s ? x.s + ":" + x.v : x.from || "دروس";
  const unitName = x => x.s ? `«${TLH.SERIES[x.s]}» ${x.s === "asas" ? "المستوى" : "الجزء"} ${ar(x.v)}` : esc(x.from || "دروس");
  const groupUnits = L => { const U = []; L.forEach(x => { const u = unitKey(x); let g = U.find(y => y.u === u); if (!g) U.push(g = { u, n: unitName(x), L: [] }); g.L.push(x); }); return U; };
  const unitQs = (D, k, g) => g.L.flatMap(x => TLH.lessonQs(D, k, x).filter(qOK).map(z => Object.assign({ lid: idOfL(x) }, z)));
  const rightOf = z => z.k === "tf" ? String(!!z.a) : String(z.a);
  const pct = (a, m) => m ? Math.round(100 * a / m) : 0;
  // حالة الوحدة: lessons تمت؟ test: "none" لا أسئلة كافية، "ok" اجتازه، "todo" لم يجتزه
  function unitState(s, D, k, g) { const dn = s.done[k] || [], full = g.L.every(x => TLH.isDone(x, dn)), t = (s.ut || {})[g.u], nq = unitQs(D, k, g).length;
    return { full, test: nq < UMIN ? "none" : t && t.ok ? "ok" : "todo", best: t ? t.b : null, nq }; }
  let UT = null;
  async function ikhtibar(q, ctx) {
    C = ctx; Q = q; B = null; await TQY.load(); const k = stageOf(q), g = sexOf(), D = await TLH.data(), s = TLH.st(), U = groupUnits(await lessonsOf(k)), G = U.find(x => x.u === q.u), S0 = TLH.STG.find(x => x[0] === k);
    const wrap = h => ctx.view_(ctx.head("اختبار الوحدة", true) + `<section class="tlh thq noprt ${COL[k]}"><div class="thqtop"><div><small>${esc(S0[1])}</small><h2 class="talat">📝 اختبار الوحدة</h2></div></div>${h}</section></div>`);
    if (!G) return wrap(`<p>لم أجد هذه الوحدة.</p><div class="row">${go(`#/talaea/rihla?k=${k}`, "🗺️ رحلتي")}</div>`);
    const us = unitState(s, D, k, G), back = go(`#/talaea/rihla?k=${k}`, "🗺️ رحلتي", 1);
    if (!us.full && !s.unlock) return wrap(`<p class="thqlead">${G.n}</p><p>${T("{أتمم|أتممي} دروس الوحدة أولًا، ثم {تعال|تعالي} إلى اختبارها.", g)}</p><div class="row">${go(`#/talaea/halaqa?k=${k}`, "▶ حلقة اليوم")}${back}</div>`);
    if (us.test === "none") return wrap(`<p class="thqlead">${G.n}</p><p>أسئلة هذه الوحدة لا تكفي لاختبار بعدُ، فتُحسب بإتمام دروسها ✓</p><div class="row">${back}</div>`);
    if (!UT || UT.u !== G.u || UT.k !== k) UT = null;
    if (!UT) { const t = (s.ut || {})[G.u] || {};
      return wrap(`<div class="thqstep"><p class="thqlead">${G.n}</p><p>${T("{ستجيب|ستجيبين} عن {n} سؤالًا من دروس هذه الوحدة، والنجاح بسبعين في المئة. لا {ترى|تري} الصواب إلا في آخر الاختبار، فـ{تمهّل|تمهّلي}.", g).replace("{n}", ar(Math.min(UMAX, us.nq)))}</p>
        ${t.n ? `<p class="mut">محاولاتك: ${ar(t.n)}، وأفضل نتيجة: ${ar(t.b)}٪${t.ok ? " ✓ ناجح" : ""}.</p>` : ""}<div class="row">${btn("ustart", "▶ " + T("{ابدأ|ابدئي} الاختبار", g), "p", ` data-u="${esc(G.u)}"`)}${back}</div></div>`); }
    if (UT.i < UT.qs.length) { const z = UT.qs[UT.i], opts = z.k === "tf" ? [["true", "✓ صح"], ["false", "✗ خطأ"]] : z.o.map((o, i) => [String(i), o]).sort((x, y) => hash(z.q + x[1]) - hash(z.q + y[1]));
      return wrap(`<ol class="thqbar" aria-label="أسئلة الاختبار">${UT.qs.map((_, j) => `<li class="${j < UT.i ? "ok" : ""}${j === UT.i ? " now" : ""}"><span class="vh">${ar(j + 1)}</span></li>`).join("")}</ol>
        <div class="thqstep"><div class="thqq"><p class="thqqn">السؤال ${ar(UT.i + 1)} من ${ar(UT.qs.length)}</p><p class="thqqt">${esc(z.q)}</p><div class="thqopts">${opts.map(([v, t]) => `<button class="thqo" data-thq="uans" data-v="${esc(v)}">${esc(t)}</button>`).join("")}</div></div></div>
        <nav class="thqnav noprint">${btn("uquit", "إيقاف الاختبار", "s")}</nav>`); }
    // النتيجة
    const ok = UT.qs.filter((z, j) => UT.a[j] === rightOf(z)).length, p = pct(ok, UT.qs.length), pass = p >= PASS * 100, wrong = UT.qs.map((z, j) => [z, UT.a[j]]).filter(([z, a]) => a !== rightOf(z));
    const weak = [...new Set(wrong.map(([z]) => z.lid))].map(l => G.L.find(x => idOfL(x) === l)).filter(Boolean), ansT = z => z.k === "tf" ? (z.a ? "صح" : "خطأ") : z.o[z.a];
    const stg = await stageState(k), certOk = stg.ok;
    return wrap(`<div class="thqend"><div class="thqtop" style="justify-content:center">${ring(ok, UT.qs.length)}</div>
      <h3>${pass ? T("ناجح{|ة}، بارك الله فيك! 🏅", g) : T("قاربت{|ِ}، {وتقدر|وتقدرين} عليها!", g)}</h3><p>${ar(ok)} من ${ar(UT.qs.length)} — ${ar(p)}٪</p>
      ${pass ? (certOk ? `<p>${T("{أتممت|أتممتِ} مرحلتك كلها! شهادتك تنتظرك.", g)}</p>` : "") : `<p>${T("{راجع|راجعي} هذه الدروس، ثم {أعد|أعيدي} الاختبار:", g)}</p>`}
      ${weak.length ? `<ul class="thqweak">${weak.map(x => `<li><a href="${lesH(x)}">📘 ${esc(x.l)}</a></li>`).join("")}</ul>` : ""}
      ${wrong.length ? `<details class="thqrev"><summary>الأسئلة التي أخطأت فيها (${ar(wrong.length)})</summary>${wrong.map(([z, a]) => `<p><b>${esc(z.q)}</b><br><span class="okm">الصواب: ${esc(ansT(z))}</span>${z.w ? `<br><span class="mut">${esc(z.w)}</span>` : ""}</p>`).join("")}</details>` : ""}
      <div class="row">${certOk ? go(`#/talaea/shahada?k=${k}`, "🎓 شهادتي") : ""}${pass ? "" : btn("ustart", "↻ أعد الاختبار", "p", ` data-u="${esc(G.u)}"`)}${back}</div></div>`);
  }
  async function stageState(k) {
    const D = await TLH.data(), s = TLH.st(), U = groupUnits(await lessonsOf(k)), st = U.map(g => Object.assign({ g }, unitState(s, D, k, g)));
    return { U: st, ok: st.length > 0 && st.every(x => x.full && x.test !== "todo"), done: st.filter(x => x.full && x.test !== "todo").length };
  }
  const hij = () => { try { return new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura", { day: "numeric", month: "long", year: "numeric" }).format(new Date()); } catch (e) { return ""; } };
  function certBody(nm, k, g, n) {
    const S0 = TLH.STG.find(x => x[0] === k);
    return `<div class="crt"><div class="crtin"><p class="crtk">بسم الله الرحمن الرحيم</p><h1>شهادة إتمام</h1><p class="crtl">يسرّ ركن «الطلائع» أن يشهد بأن</p><p class="crtn">${esc(nm)}</p>
      <p class="crtl">${T("{أتم|أتمت}", g)} منهج مرحلة «${esc(S0[1])}»، ${ar(n)} درسًا مع اختبارات وحداتها، بفضل الله وتوفيقه.</p>
      <p class="crta">﴿وَقُل رَّبِّ زِدْنِي عِلْمًا﴾ <small>[طه: ١١٤]</small></p>
      <p class="crtl">${T("نسأل الله أن {يجعله|يجعلها} من أهل العلم والعمل، وأن {ينفع به|ينفع بها}.", g)}</p><p class="crtd">${esc(hij())}</p></div></div>`;
  }
  const CRT_CSS = `.crt{border:6px double #0b7a55;padding:10mm;margin:8mm auto;text-align:center;max-width:180mm}.crtin{border:1px solid #b08d3c;padding:10mm 8mm}
    .crt h1{font-size:30pt;color:#0b7a55;margin:.2em 0}.crtk{color:#7a5b16}.crtn{font-size:24pt;font-weight:700;color:#14231f;border-bottom:1px dotted #b08d3c;display:inline-block;padding:0 1em .1em}
    .crta{font-size:16pt;color:#0b7a55}.crtd{color:#555;font-size:11pt}`;
  async function shahada(q, ctx) {
    C = ctx; Q = q; B = null; await TQY.load(); const k = stageOf(q), g = sexOf(), kd = kidOf(), S0 = TLH.STG.find(x => x[0] === k), stg = await stageState(k), n = stg.U.reduce((a, x) => a + x.g.L.length, 0);
    const row = x => `<li class="${x.full && x.test !== "todo" ? "ok" : ""}"><b>${x.g.n}</b><small>${x.full ? "✓ الدروس" : "الدروس لم تكتمل"} — ${x.test === "none" ? "بلا اختبار" : x.test === "ok" ? "✓ الاختبار " + ar(x.best) + "٪" : x.full ? `<a href="#/talaea/ikhtibar?k=${k}&u=${encodeURIComponent(x.g.u)}">📝 اختبار الوحدة</a>` : "الاختبار بعد الدروس"}</small></li>`;
    ctx.view_(ctx.head("شهادتي", true) + `<section class="tlh thq noprt ${COL[k]}"><div class="thqtop"><div><small>${esc(S0[1])}</small><h2 class="talat">🎓 شهادتي</h2></div>${ring(stg.done, stg.U.length || 1)}</div>
      ${stg.ok ? `<div class="crtpv">${certBody((kd && kd.name) || "", k, g, n)}</div><label class="inl">الاسم في الشهادة <input id="crtnm" value="${esc((kd && kd.name) || "")}" maxlength="40"></label>
        <div class="row">${btn("cprint", "🖨 اطبع شهادتك", "p", ` data-k="${k}" data-n="${n}"`)}${go(`#/talaea/rihla?k=${k}`, "🗺️ رحلتي", 1)}</div>`
      : `<p>${T("الشهادة لمن {أتم|أتمت} دروس مرحلته واجتاز اختبار كل وحدة. {قطعت|قطعتِ} {d} من {m} وحدة:", g).replace("{d}", ar(stg.done)).replace("{m}", ar(stg.U.length))}</p><ol class="thqunits">${stg.U.map(row).join("")}</ol><div class="row">${go(`#/talaea/halaqa?k=${k}`, "▶ حلقة اليوم")}${go(`#/talaea/rihla?k=${k}`, "🗺️ رحلتي", 1)}</div>`}</section></div>`);
  }

  /* ---------- «قصتي أختار» (المرحلة د) ----------
     قصص data/tala-paths.json (tools/tala-paths.py، مراجعة آلية ثم نشر rev=1، والمدير يحجب بـ hide=1). في كل مشهد يختار
     الطفل تصرف البطل فيرى العاقبة؛ والخيار غير الموفق يُظهر أثره ثم يعيد المحاولة. والختام آية القيمة وحديثها من بياناتها.
     نجمة لكل مشهد أصاب فيه من أول مرة. qp = {القصة: تاريخ الإتمام}. */
  const pathsOf = async k => (((await TLH.j1("tala-paths")) || {}).items || []).filter(x => x.k === k && x.rev === 1 && !x.hide);
  let QP = null;
  async function qissa(q, ctx) {
    C = ctx; Q = q; B = null; const D0 = await TQY.load(), k = stageOf(q), g = sexOf(), S0 = TLH.STG.find(x => x[0] === k), s = TLH.st(), L = await pathsOf(k), wv = TQY.week(), V = id => (D0.values || []).find(v => v.id === id);
    const wrap = h => ctx.view_(ctx.head("قصتي أختار", true) + `<section class="tlh thq noprt ${COL[k]}"><div class="thqtop"><div><small>${esc(S0[1])}</small><h2 class="talat">📖 قصتي أختار</h2></div></div>${h}</section></div>`);
    const it = q.id && L.find(x => x.id === q.id);
    if (!it) { QP = null; const L2 = L.slice().sort((a, b) => (b.v === (wv || {}).id) - (a.v === (wv || {}).id));
      return wrap(L2.length ? `<p>${T("في كل قصة {أنت|أنتِ} البطل: {اختر|اختاري} ما {تفعله|تفعلينه}، {وانظر|وانظري} العاقبة.", g)}</p><div class="thqpl">${L2.map(x => { const v = V(x.v) || {}; return `<a class="thqpc${(s.qp || {})[x.id] ? " ok" : ""}" href="#/talaea/qissa?k=${k}&id=${encodeURIComponent(x.id)}"><span aria-hidden="true">${esc(v.ic || "📖")}</span><b>${esc(x.t)}</b><small>${esc(v.n || "")}${x.v === (wv || {}).id ? " — قيمة الأسبوع" : ""}${(s.qp || {})[x.id] ? " ✓" : ""}</small></a>`; }).join("")}</div>`
        : `<p>تُكتب قصص مرحلتك قريبًا بإذن الله، وتُراجع قبل أن تظهر.</p><div class="row">${go(`#/talaea/halaqa?k=${k}`, "🕌 حلقتي")}</div>`); }
    if (!QP || QP.id !== it.id) QP = { id: it.id, i: 0, p: [], first: 0 };
    const v = V(it.v) || {}, back = go(`#/talaea/qissa?k=${k}`, "📚 القصص", 1);
    if (QP.i >= it.s.length) return wrap(`<div class="thqend"><h3>${esc(T(it.t, g))} ✓</h3><p>${esc(T(it.end, g))}</p>${it.fa ? `<p class="thqlead">🌿 ${esc(T(it.fa, g))}</p>` : ""}
      ${v.q ? `<p class="hqay">﴿${esc(v.q.t)}﴾ <small>[${esc(v.q.n)}: ${ar(v.q.a)}${v.q.b > v.q.a ? "–" + ar(v.q.b) : ""}]</small></p>` : ""}${v.h ? `<p class="hqhd">قال النبي ﷺ: «${esc(v.h.t)}» <small>${esc(v.h.src)}</small></p>` : ""}
      <p>${ar(QP.first)} من ${ar(it.s.length)} ${T("أصبت فيها من أول مرة", g)}.</p><div class="row">${back}${go(`#/talaea/halaqa?k=${k}`, "🕌 حلقتي", 1)}</div></div>`);
    const sc = it.s[QP.i], last = QP.p.length ? sc.o[QP.p[QP.p.length - 1]] : null, won = last && last.ok;
    return wrap(`<ol class="thqbar" aria-label="مشاهد القصة">${it.s.map((_, j) => `<li class="${j < QP.i ? "ok" : ""}${j === QP.i ? " now" : ""}"><span class="vh">${ar(j + 1)}</span></li>`).join("")}</ol>
      <div class="thqstep"><p class="thqsub">${esc(v.ic || "")} ${esc(v.n || "")} — المشهد ${ar(QP.i + 1)} من ${ar(it.s.length)}</p><h3>${esc(T(it.t, g))}</h3><p class="thqlead">${esc(T(sc.x, g))}</p><p class="mut">${T("ماذا {تفعل|تفعلين}؟", g)}</p>
      <div class="thqopts">${sc.o.map((o, i) => { const tried = QP.p.includes(i); return `<button class="thqo${tried ? (o.ok ? " ok" : " no") : ""}" data-thq="qpick" data-i="${i}"${tried || won ? " disabled" : ""}>${esc(T(o.t, g))}</button>`; }).join("")}</div>
      ${last ? `<p class="${won ? "okm" : "nom"}" role="status">${esc(T(last.r, g))}</p>` : ""}
      <div class="row">${won ? btn("qnext", "التالي ←") : last ? `<span class="mut">${T("{جرّب|جرّبي} خيارًا آخر.", g)}</span>` : ""}</div></div><nav class="thqnav noprint">${back}</nav>`);
  }

  /* ---------- الأحداث ---------- */
  function award(r, id) { if (r.ok[id]) return; r.ok[id] = 1; const n = STAR[id] || 0; if (n) { r.n = (r.n || 0) + n; TKID.star(n); } }
  function lessonDone(B, k) { const st = B.steps.find(x => x.id === "lesson"); if (!st) return; const s = TLH.st(), D = s.done[k] = s.done[k] || []; if (!D.includes(st.lid)) D.push(st.lid); TWK.lesson(st.lid); rvAdd(s, st.lid, today()); }
  if (typeof document !== "undefined") document.addEventListener("input", e => { if (e.target.id !== "crtnm") return; const n = document.querySelector(".crtpv .crtn"); if (n) n.textContent = e.target.value; });
  if (typeof document !== "undefined") document.addEventListener("click", async e => {
    const b = e.target.closest("[data-thq]"); if (!b) return;
    if (b.dataset.thq === "sh") { const s = TLH.st(), x = shOf(s, b.dataset.d), f = b.dataset.f; if (f === "p") { x.p = x.p || [0, 0, 0, 0, 0]; x.p[+b.dataset.i] = x.p[+b.dataset.i] ? 0 : 1; } else x[f] = x[f] ? 0 : 1;
      TLH.save(); const y = scrollY; if (B && document.querySelector('.thqstep[data-id="sahifa"]')) await view(Q, C); else if (typeof route === "function") await route(); scrollTo(0, y); return; }
    if (b.dataset.thq === "pconf") { const id = b.dataset.id, h = (S.talaK = S.talaK || {})[id] = (S.talaK || {})[id] || {}, wk = TQY.wk(); h.pc = h.pc || {}; if (h.pc[wk]) return; h.pc[wk] = 1; h.x = h.x || {}; h.x.stars = (h.x.stars || 0) + 2; TLH.save(); toast("جزاك الله خيرًا. تأكيدك يفرح ابنك ويثبّته 🌿"); if (typeof route === "function") route(); return; }
    const u0 = b.dataset.thq;
    if (u0 === "qpick" || u0 === "qnext") { if (!QP) return; const it = (await pathsOf(stageOf(Q || {}))).find(x => x.id === QP.id); if (!it) return; const s = TLH.st();
      if (u0 === "qpick") { const i = +b.dataset.i, o = it.s[QP.i].o[i]; if (QP.p.includes(i)) return; QP.p.push(i); if (o.ok && QP.p.length === 1) { QP.first++; TKID.star(1); } }
      else { QP.i++; QP.p = []; if (QP.i >= it.s.length) { (s.qp = s.qp || {})[it.id] = today(); TLH.save(); try { if (typeof TSFX !== "undefined") TSFX.chime(); } catch (x) { } } }
      await qissa(Q, C); if (u0 === "qnext") scrollTo(0, 0); return; }
    if (u0 === "ustart" || u0 === "uans" || u0 === "uquit") { const k = stageOf(Q || {}), s = TLH.st();
      if (u0 === "uquit") UT = null;
      else if (u0 === "ustart") { const D = await TLH.data(), G = groupUnits(await lessonsOf(k)).find(x => x.u === b.dataset.u); if (!G) return; const t = (s.ut || {})[G.u] || {}, seed = (t.n || 0) + ":" + today();
        UT = { k, u: G.u, i: 0, a: {}, qs: unitQs(D, k, G).sort((x, y) => hash(seed + x.q) - hash(seed + y.q)).slice(0, UMAX) }; }
      else if (UT && UT.i < UT.qs.length) { const z = UT.qs[UT.i]; UT.a[UT.i] = b.dataset.v; s.log.push({ q: z.q, s: z.s, ok: b.dataset.v === rightOf(z), v: b.dataset.v, at: new Date().toISOString() }); if (s.log.length > 400) s.log.splice(0, s.log.length - 400); UT.i++;
        if (UT.i >= UT.qs.length) { const ok = UT.qs.filter((z, j) => UT.a[j] === rightOf(z)).length, p = pct(ok, UT.qs.length), R = s.ut = s.ut || {}, t = R[UT.u] || { b: 0, n: 0 }, first = !t.ok && p >= PASS * 100;
          R[UT.u] = { b: Math.max(t.b || 0, p), ok: t.ok || p >= PASS * 100 ? 1 : 0, n: (t.n || 0) + 1, at: today() }; TLH.save(); if (first) { TKID.star(5); toast("⭐ خمس نجوم لنجاحك في الوحدة!"); } } }
      TLH.save(); await ikhtibar({ k, u: (UT && UT.u) || b.dataset.u || (Q || {}).u }, C); scrollTo(0, 0); return; }
    if (u0 === "cprint") { const nm = ((document.getElementById("crtnm") || {}).value || "").trim(); if (!nm) return toast("اكتب الاسم أولًا"); if (typeof PRT === "undefined") return toast("تعذر فتح الطباعة");
      PRT.openW(PRT.shell("شهادة إتمام — " + nm, "A4", certBody(nm, b.dataset.k, sexOf(), +b.dataset.n), CRT_CSS)); return; }
    if (!B) return; const a = b.dataset.thq, k = B.k, r = recOf(TLH.st(), k, today()), ids = B.steps.map(x => x.id), st = B.steps[r.i];
    if (a === "start" || a === "again") { r.i = nextOf({ i: -1, ok: r.ok }, ids); if (a === "again") r.f = 0; }
    else if (a === "prev") r.i = Math.max(0, r.i - 1);
    else if (a === "next" || a === "skip") r.i = nextOf(r, ids);
    else if (a === "end") { r.i = ids.length; r.f = 1; }
    else if (a === "ok" && st) { award(r, st.id); if (st.id === "lesson") lessonDone(B, k); r.i = nextOf(r, ids); }
    else if (a === "taskdone" && st) { TWK.task(); award(r, st.id); r.i = nextOf(r, ids); toast("بارك الله فيك. العمل ثمرة العلم 🌿"); }
    else if (a === "ans" && st) { const j = +b.dataset.j, z = st.qs[j]; if (r.q[j] != null) return; r.q[j] = b.dataset.v; const right = z.k === "tf" ? String(!!z.a) : String(z.a), ok = b.dataset.v === right;
      const s = TLH.st(); s.log.push({ q: z.q, s: z.s, ok, v: b.dataset.v, at: new Date().toISOString() }); if (s.log.length > 400) s.log.splice(0, s.log.length - 400); if (ok) { r.n = (r.n || 0) + 1; TKID.star(1); }
      if (st.qs.every((_, i) => r.q[i] != null)) award(r, "qs"); }
    else if (a === "rans" && st) { const A = r.rq = r.rq || {}, j = +b.dataset.j, z = st.qs[j]; if (A[j] != null) return; A[j] = b.dataset.v; const ok = b.dataset.v === (z.k === "tf" ? String(!!z.a) : String(z.a));
      const s = TLH.st(); s.log.push({ q: z.q, s: z.s, ok, v: b.dataset.v, at: new Date().toISOString() }); if (s.log.length > 400) s.log.splice(0, s.log.length - 400); if (ok) { r.n = (r.n || 0) + 1; TKID.star(1); }
      if (st.qs.every((_, i) => A[i] != null)) rvDone(s, st.rl, st.qs.every((q, i) => A[i] === (q.k === "tf" ? String(!!q.a) : String(q.a))), today()); }
    else if (a === "pick" && st) { if (r.p != null) return; r.p = +b.dataset.i; if (st.sit.o[r.p].w <= 0) { r.n = (r.n || 0) + 1; TKID.star(1); } }
    else return;
    if (r.i >= ids.length && !r.fin2) { r.fin2 = 1; if (doneN(r, ids) >= 3) { const x = TWK.today(); if (x === "week") toast("اكتمل أسبوعك! ثمرة جديدة على شجرتك 🌳"); } try { if (typeof TSFX !== "undefined") TSFX.chime(); } catch (x) { } }
    TLH.save(); await view(Q, C); scrollTo(0, 0);
  });
  return { view, card, rihla, sahifa, ikhtibar, shahada, qissa, kidLine, rvAdd, rvDone, rvPick, groupUnits, unitState, PASS, GAP, recOf, nextOf, streak, doneN, STAR, shPct, shOf, SHI };
})();
if (typeof module !== "undefined") module.exports = THQ;
