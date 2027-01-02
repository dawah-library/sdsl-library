/* البرامج الدراسية (طلب المدير ٣٠ ديسمبر ٢٠٢٦، على نمط البرامج التأسيسية المنظمة): #/barnamaj
   برنامج ← مقررات ← دروس. فهرس البرنامج من tools/barnamaj.py ← data/barnamaj/<id>.json، والدرس بطاقة «البداية» نفسها
   (data/bidaya/l/<id>.json) فلا مصدر ثانيًا للنص. ولا يرى الزائر إلا الدرس المعتمد (st=ok في data/bidaya/index.json)، والمشرف يرى المسودات.
   الدرس خمس خطوات: المدخل، ثم خريطة الدرس، ثم الفقرات (بعد كل فقرة تذكّر واسترجاع)، ثم النشاط التطبيقي، ثم الملخص ببطاقات
   استرجاع، ثم تقييم الدرس (٦٠٪ شرط الانتقال إلى الدرس التالي). والمراجعة المتباعدة بعد يوم ثم ثلاثة ثم أسبوع.
   الاختبار النهائي لكل مقرر يُفتح بعد اجتياز دروسه كلها، وأسئلته تُسحب عشوائيًّا من دروسه؛ وباجتيازه تُصدر شهادة المقرر من الخادم
   (issue_prog_cert في Supabase)، وشهادة البرنامج إذا اجتيزت المقررات كلها؛ والتحقق العام في #/verify/<الرمز>.
   التقدم في S.brn = { l: {درس: {ok, sc, n, at}}, f: {مقرر: {sc, n, at, code}}, rv: {درس: {i, due}}, pace: دروس في الأسبوع, p: {برنامج: {code}} } ويُزامن مع الحساب. */
const BRN = (() => {
  /* الاعتماد (index.json) يُقرأ من المستودع أولًا ليظهر فور الضغط؛ وفهرس البرنامج يُبنى عند النشر فالمنشور أحدث */
  const RAW = p => "https://raw.githubusercontent.com/" + (CFG.repo || "dawah-library/sdsl-library") + "/main/data/" + p;
  const J = {};
  const get = p => J[p] || (J[p] = (async () => { for (const u of (/^barnamaj\//.test(p) ? ["data/" + p, RAW(p)] : [RAW(p) + "?t=" + Math.floor(Date.now() / 300e3), "data/" + p])) { try { const r = await fetch(u); if (r.ok) return await r.json(); } catch (e) { } } J[p] = null; return null; })());
  const staff = () => typeof isAdmin === "function" && isAdmin();
  const ar = n => (typeof toAr === "function" ? toAr(n) : String(n));
  const day = () => (typeof today === "function" ? today() : new Date().toISOString().slice(0, 10));
  const addD = (s, n) => { const d = new Date(s + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const GAP = [1, 3, 7], ORD = ["الأول", "الثاني", "الثالث", "الرابع", "الخامس", "السادس", "السابع", "الثامن", "التاسع", "العاشر"];
  const st = () => { const b = (S.brn = S.brn || {}); b.l = b.l || {}; b.f = b.f || {}; b.rv = b.rv || {}; b.p = b.p || {}; return b; };
  const save = () => { saveS(); try { Prefs.push(); } catch (e) { } };
  const cite = (t, L) => esc(t || "").replace(/\[\[([^\]]+)\]\]/g, (m, r) => { const s_ = (L.src || []).find(x => x.ref === r), lab = esc(s_ ? s_.src : r), [id, pg] = r.split(":"); return id === "q" ? ` <span class="bdc">[${lab}]</span>` : citeBox(/^(tf|arbain)$/.test(id) ? lab : `<a class="cite" href="#/book/${esc(id)}/${esc(pg || 1)}">(${lab})</a>`); });
  const hrs = h => h[0] === h[1] ? ar(h[0]) : ar(h[0]) + "–" + ar(h[1]);
  const dur = m => m < 60 ? ar(Math.max(5, Math.round(m / 5) * 5)) + " دقيقة" : ar(Math.round(m / 6) / 10) + " ساعة";
  const idx = async () => ((await get("bidaya/index.json")) || { lessons: {} }).lessons;
  const RD = {}; /* دروس القراءة من الكتاب الرسمي (rd من tools/barnamaj.py): معتمدة بنفسها، والاجتياز بإتمام القراءة */
  const okL = (I, id) => !!RD[id] || (I[id] || {}).st === "ok", visL = (I, id) => okL(I, id) || (staff() && !!I[id]);
  const passed = id => !!(st().l[id] || {}).ok;
  const qsOf = L => (L.qs || []).filter(x => x.k === "tf" || x.k === "mcq");
  const right = x => (x.k === "tf" ? String(!!x.a) : String(x.a));
  const shuf = (a, seed) => { a = a.slice(); let s = seed || 1; for (let i = a.length - 1; i > 0; i--) { s = (s * 9301 + 49297) % 233280; const j = Math.floor(s / 233280 * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  /* حالة الدروس في مقرر: الدرس مفتوح إذا اجتيز ما قبله من المعتمد (المسودة لا تحجز ما بعدها عن الزائر لأنه لا يراها) */
  function lessonsState(c, I) {
    let open = true;
    return c.lessons.map(x => { const v = visL(I, x.id), p = passed(x.id), o = v && (open || staff()); if (v && !p) open = false; return Object.assign({}, x, { v, ok: okL(I, x.id), p, o }); });
  }
  const courseDone = (c, I) => c.lessons.every(x => okL(I, x.id) && passed(x.id));
  const nextIn = (P, I) => { for (const c of P.courses) { const L = lessonsState(c, I).find(x => x.o && !x.p); if (L) return [c, L]; } return null; };
  const dueRv = I => Object.entries(st().rv).filter(([id, r]) => r.due <= day() && visL(I, id)).map(([id]) => id);
  let KEEP = 0; /* إعادة العرض بعد ضغطة داخل الصفحة لا تقفز إلى أعلاها */
  const shell = (t, h) => { const k = KEEP; KEEP = 0; view(`<section class="brn">${h}</section>`, k); if (t) document.title = t + " — مكتبة الدعوة"; };
  const re = () => { KEEP = 1; return route(); };
  const crumbs = a => `<nav class="brncr" aria-label="مسار الصفحة">${a.map((x, i) => i < a.length - 1 ? `<a href="${x[1]}">${esc(x[0])}</a>` : `<span aria-current="page">${esc(x[0])}</span>`).join(" / ")}</nav>`;

  /* الدرس الذي لم تُكتب بطاقته بعد (na) لا يظهر ولا يُحسب، فلا يحجز اختبار مقرره ولا نسبة الإتمام */
  const ready = P => { if (!P || P._r) return P; P._r = 1; P.courses.forEach(c => { c.lessons = c.lessons.filter(x => !x.na); c.lessons.forEach(x => { if (x.rd) RD[x.id] = x.rd; }); }); P.stat.l = P.courses.reduce((n, c) => n + c.lessons.length, 0); return P; };
  let CUR = null; /* البرنامج المعروض (الموقع يحوّل #/… إلى مسار، فلا يُعتمد على location.hash) */
  async function show(q, id) {
    if (!id) return list();
    const P = CUR = ready(await get("barnamaj/" + id + ".json")); if (!P) return shell("البرامج الدراسية", '<p class="note">تعذّر تحميل البرنامج.</p>');
    const I = await idx();
    if (q.l) return lesson(P, I, q.l, q);
    if (q.x) return final(P, I, +q.x);
    if (q.c) return course(P, I, +q.c);
    return program(P, I);
  }

  async function list() {
    const L = ((await get("barnamaj/_list.json")) || { items: [] }).items;
    shell("البرامج الدراسية", `${crumbs([["البرامج الدراسية", "#/barnamaj"]])}<h1 class="brnh">البرامج الدراسية</h1><p class="brnlead">برامج متدرجة لمن يبدأ: مقررات ودروس مرتبة، في كل درس مدخل وخريطة وفقرات وملخص وتقييم، وشهادة لكل مقرر وللبرنامج كله.</p>
      <div class="brncards">${L.map(p => `<a class="brnpc" href="#/barnamaj/${esc(p.id)}"><small>${esc(p.sub)}</small><b>${esc(p.t)}</b><span>${ar(p.stat.c)} مقررات · ${ar(p.stat.l)} درسًا · ${hrs(p.stat.h)} ساعة</span></a>`).join("")}</div>
      <p class="mut">ولمن يريد قراءة الكتب نفسها بالتدريج: <a href="#/paths">المسارات العلمية</a>.</p>`);
  }

  function program(P, I) {
    const s = P.stat, nOk = P.courses.reduce((n, c) => n + c.lessons.filter(x => okL(I, x.id)).length, 0), b = st(), nx = nextIn(P, I), dn = P.courses.reduce((n, c) => n + c.lessons.filter(x => passed(x.id)).length, 0);
    if (!nOk && !staff()) return shell(P.t, `${crumbs([["البرامج الدراسية", "#/barnamaj"], ["برنامج " + P.t, ""]])}<h1 class="brnh">${esc(P.t)}</h1><p class="brnlead">${esc(P.desc)}</p><p class="note">يُفتح البرنامج قريبًا بإذن الله؛ فالدروس تُراجع قبل ظهورها.</p>`);
    const rem = s.l - dn, pace = b.pace || 0, end = pace ? addD(day(), Math.ceil(rem / pace) * 7) : "", due = dueRv(I);
    const G = (k, n, l) => `<div class="brngg"><h3>${l} <small>(${ar(P.goals[k].length)})</small></h3><ol start="${n}">${P.goals[k].map(g => `<li>${esc(g)}</li>`).join("")}</ol></div>`;
    shell(P.t, `${crumbs([["البرامج الدراسية", "#/barnamaj"], ["برنامج " + P.t, ""]])}
      <header class="brnhero"><small class="brnkick">${esc(P.sub)}</small><h1 class="brnh">${esc(P.t)}</h1><p class="brnlead">${esc(P.desc)}</p>
        <div class="row">${nx ? `<a class="btn p" href="#/barnamaj/${P.id}?l=${nx[1].id}">${dn ? "أكمل من حيث توقفت" : "ابدأ البرنامج"}</a>` : ""}<a class="btn s" href="#brnplan">خطة البرنامج</a></div></header>
      ${staff() && nOk < s.l ? `<p class="note">للمشرفين: المعتمد ${ar(nOk)} من ${ar(s.l)} درسًا. يرى الزائر المعتمد وحده، والمسودات تظهر لك موسومة، وتعتمدها من صفحة الدرس.</p>` : ""}
      <dl class="brnstat"><div><dt>مقررات</dt><dd>${ar(s.c)}</dd></div><div><dt>درسًا</dt><dd>${ar(s.l)}</dd></div><div><dt>ساعة</dt><dd>${hrs(s.h)}</dd></div><div><dt>تعلّم ذاتي</dt><dd>⏱</dd></div><div><dt>شهادة لكل مقرر</dt><dd>🏅</dd></div></dl>
      ${dn || due.length ? `<div class="brnme"><h2>تقدمك</h2><div class="brnbar" role="progressbar" aria-valuenow="${Math.round(100 * dn / s.l)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${(100 * dn / s.l).toFixed(1)}%"></i></div>
        <p>اجتزت ${ar(dn)} من ${ar(s.l)} درسًا${end ? ` · بإيقاعك تُتم البرنامج نحو ${esc(typeof HJ !== "undefined" ? HJ.fmt(new Date(end + "T12:00:00Z")) : end)}` : ""}.</p>
        ${due.length ? `<p><b>مراجعة اليوم:</b> ${due.slice(0, 6).map(id => { const x = P.courses.flatMap(c => c.lessons).find(y => y.id === id); return x ? `<a class="chip" href="#/barnamaj/${P.id}?l=${id}&s=sum">${esc(x.t)}</a>` : ""; }).join(" ")}</p>` : ""}</div>` : ""}
      <div class="brnpace"><label for="brnpace">إيقاعي في الدراسة:</label> <select id="brnpace" data-brn="pace">${[[0, "بلا موعد"], [2, "درسان في الأسبوع"], [3, "ثلاثة دروس في الأسبوع"], [5, "خمسة دروس في الأسبوع"], [7, "درس كل يوم"]].map(([v, l]) => `<option value="${v}"${v === pace ? " selected" : ""}>${l}</option>`).join("")}</select></div>
      <h2>لمن هذا البرنامج؟</h2><dl class="brnwho"><div><dt>الجمهور</dt><dd>${esc(P.who.aud)}</dd></div><div><dt>شرط الالتحاق</dt><dd>${esc(P.who.req)}</dd></div><div><dt>طريقة التعلم</dt><dd>${esc(P.who.how)}</dd></div><div><dt>مدة الدراسة</dt><dd>من ${ar(s.h[0])} إلى ${ar(s.h[1])} ساعة، توزّعها كما شئت</dd></div><div><dt>المحتوى</dt><dd>${esc(P.who.src)}</dd></div></dl>
      <h2>ما تخرج به من البرنامج</h2><p class="mut">في نهاية البرنامج يكون الدارس قادرًا على أن:</p><div class="brngoals">${G("m", 1, "الأهداف المعرفية")}${G("s", 1 + P.goals.m.length, "الأهداف المهارية")}${G("v", 1 + P.goals.m.length + P.goals.s.length, "الأهداف الوجدانية")}</div>
      <h2 id="brnplan">خطة البرنامج</h2><p class="mut">${ar(s.c)} مقررات و${ar(s.l)} درسًا، ولا موعد يحكمها: تُدرس متى شئت.</p>
      <ol class="brncourses">${P.courses.map(c => { const L = lessonsState(c, I), d = L.filter(x => x.p).length, f = b.f[c.id]; return `<li class="brnc${f ? " done" : ""}"><a href="#/barnamaj/${P.id}?c=${c.n}"><small>المقرر ${ORD[c.n - 1] || ar(c.n)}${c.age ? " · " + esc(c.age) : ""}</small><b>${esc(c.t)}</b>
        <span>${ar(c.lessons.length)} درسًا · ${ar(c.np)} فقرة · ${hrs(c.h)} ساعات</span>${d ? `<span class="brnbar sm"><i style="width:${(100 * d / c.lessons.length).toFixed(1)}%"></i></span>` : ""}${f ? `<em class="brnok">🏅 اجتزت المقرر</em>` : ""}</a></li>`; }).join("")}</ol>
      ${HOW(P)}
      <h2>الشهادة</h2><div class="brncert"><p>${esc(P.cert)}</p><p>شرط شهادة المقرر: أن تجتاز اختباره النهائي بدرجة لا تقل عن <b>${ar(Math.round(P.pass.final * 100))}٪</b>. ${progCert(P)}</p><p><a href="#/verify">🔎 التحقق من شهادة برمزها</a> · <a href="#/certs">شهاداتي</a></p></div>`);
  }
  const HOW = P => `<h2>كيف تدرس</h2><ol class="brnhow"><li><b>المدخل</b><span>تهيئة تبين أهمية الدرس.</span></li><li><b>خريطة الدرس</b><span>الأهداف ومحاور الدرس قبل التفصيل.</span></li><li><b>الفقرات</b><span>المحتوى بنصوصه، وبعد كل فقرة سؤال تذكّر.</span></li><li><b>الملخص</b><span>الفوائد وبطاقات استرجاع للمراجعة.</span></li><li><b>تقييم الدرس</b><span>أسئلة قصيرة؛ ${ar(Math.round(P.pass.lesson * 100))}٪ شرط الانتقال إلى الدرس التالي.</span></li></ol>
    <p class="mut">ثم تعود إليك بطاقات الدرس للمراجعة بعد يوم، ثم بعد ثلاثة أيام، ثم بعد أسبوع. والاختبار النهائي لكل مقرر يُفتح بعد اجتياز دروسه، وأسئلته تُسحب عشوائيًّا من دروسه، فلكل محاولة أسئلة مختلفة.</p>`;
  const progCert = P => { const b = st(), all = P.courses.every(c => b.f[c.id]); return all ? (b.p[P.id] && b.p[P.id].code ? `<a class="btn p" href="#/verify/${esc(b.p[P.id].code)}">🎓 شهادة البرنامج</a>` : `<button class="btn p" data-brn="pcert" data-p="${esc(P.id)}">🎓 احصل على شهادة البرنامج</button>`) : "وشهادة البرنامج إذا اجتزت المقررات كلها."; };

  function course(P, I, n) {
    const c = P.courses.find(x => x.n === n); if (!c) return program(P, I);
    const L = lessonsState(c, I), f = st().f[c.id], okAll = c.lessons.every(x => okL(I, x.id)), can = (okAll && courseDone(c, I)) || staff(), U = c.units;
    shell(c.t, `${crumbs([["البرامج الدراسية", "#/barnamaj"], ["برنامج " + P.t, "#/barnamaj/" + P.id], ["المقرر " + (ORD[c.n - 1] || ar(c.n)), ""]])}
      <header class="brnhero"><small class="brnkick">المقرر ${ORD[c.n - 1] || ar(c.n)} في برنامج ${esc(P.t)}${c.age ? " · " + esc(c.age) : ""}</small><h1 class="brnh">${esc(c.t)}</h1></header>
      <dl class="brnstat"><div><dt>درسًا</dt><dd>${ar(c.lessons.length)}</dd></div><div><dt>فقرة</dt><dd>${ar(c.np)}</dd></div><div><dt>ساعات</dt><dd>${hrs(c.h)}</dd></div><div><dt>اجتزت</dt><dd>${ar(L.filter(x => x.p).length)}</dd></div></dl>
      <h2>دروس المقرر</h2><ol class="brnls">${L.map((x, i) => `<li class="${x.p ? "done" : x.o ? "open" : "lock"}">
        <span class="brnn" aria-hidden="true">${x.p ? "✓" : ar(i + 1)}</span><div>${x.o ? `<a href="#/barnamaj/${P.id}?l=${x.id}">${esc(x.t)}</a>` : `<span>${esc(x.t)}</span>`}
        <small>${x.na ? "قيد الإعداد" : x.rd ? `درس قراءة من الكتاب المعتمد (ص ${ar(x.rd.p)}–${ar(x.rd.q)}) · ${dur(x.m)}` : `${ar(x.n)} فقرات · ${ar(x.q)} أسئلة · ${dur(x.m)}`}${!x.ok ? (x.v ? " · <em class=\"tag\">مسودة</em>" : " · قيد المراجعة") : !x.o ? " · بعد اجتياز ما قبله" : ""}${(st().l[x.id] || {}).sc != null ? " · " + ar(Math.round(100 * st().l[x.id].sc / st().l[x.id].n)) + "٪" : ""}</small></div></li>`).join("")}</ol>
      <div class="brnfin"><h2>الاختبار النهائي</h2>${f ? `<p>🏅 اجتزته بنسبة ${ar(Math.round(100 * f.sc / f.n))}٪.</p>${f.code ? `<a class="btn p" href="#/verify/${esc(f.code)}">شهادة المقرر</a>` : `<button class="btn p" data-brn="ccert" data-p="${esc(P.id)}" data-c="${c.n}">احصل على شهادة المقرر</button>`}` : can ? `<p>${ar(P.pass.fmin)}–${ar(P.pass.fmax)} سؤالًا تُسحب عشوائيًّا من دروس المقرر، والنجاح بـ${ar(Math.round(P.pass.final * 100))}٪.</p><a class="btn p" href="#/barnamaj/${P.id}?x=${c.n}">ابدأ الاختبار النهائي</a>${staff() && !courseDone(c, I) ? '<p class="mut">مفتوح لك للتجربة لأنك مشرف.</p>' : ""}` : `<p class="mut">يُفتح بعد اجتياز دروس المقرر كلها${okAll ? "" : "، واعتماد ما بقي منها"}.</p>`}</div>
      ${HOW(P)}`);
  }

  /* ---------- مشغّل الدرس ---------- */
  let R = null;
  async function lesson(P, I, id, q) {
    const c = P.courses.find(x => x.lessons.some(y => y.id === id)); if (!c) return program(P, I);
    const S0 = lessonsState(c, I), me = S0.find(x => x.id === id);
    if (RD[id]) { const d = RD[id], pos = S0.findIndex(x => x.id === id), nxt = S0.slice(pos + 1).find(x => x.v), done = passed(id);
      if (!me.o) return shell(P.t, `${crumbs([["برنامج " + P.t, "#/barnamaj/" + P.id], [c.t, "#/barnamaj/" + P.id + "?c=" + c.n]])}<p class="note">يُفتح هذا الدرس بعد اجتياز الدرس الذي قبله.</p>`);
      return shell(me.t, `${crumbs([["برنامج " + P.t, "#/barnamaj/" + P.id], ["المقرر " + (ORD[c.n - 1] || ar(c.n)), "#/barnamaj/" + P.id + "?c=" + c.n], ["الدرس " + ar(pos + 1), ""]])}
        <article class="brnl"><small class="brnkick">الدرس ${ar(pos + 1)} من ${ar(c.lessons.length)} · درس قراءة</small><h1 class="brnh">${esc(me.t)}</h1>
        <div class="brnstep"><h2>اقرأ من الكتاب المعتمد</h2><p>هذا الدرس مقرَّر من كتاب «${esc(d.bt)}» نفسه، من الصفحة ${ar(d.p)} إلى الصفحة ${ar(d.q)}. اقرأه متمهّلًا، وقيّد فوائده، ثم ارجع إلى هنا.</p>
        <p><a class="btn p" href="#/book/${esc(d.b)}/${d.p}">📖 افتح الكتاب على الصفحة ${ar(d.p)}</a></p>
        <div class="brnrec"><p><b>تذكّر:</b> بعد القراءة، اكتب في دفترك ثلاث فوائد من الدرس وعملًا واحدًا تبدأ به.</p></div></div>
        <nav class="brnnav"><span></span>${done ? (nxt ? `<a class="btn p" href="#/barnamaj/${P.id}?l=${nxt.id}">الدرس التالي ←</a>` : `<a class="btn p" href="#/barnamaj/${P.id}?c=${c.n}">دروس المقرر</a>`) : `<button class="btn p" data-brn="rdone" data-id="${esc(id)}">✓ قرأت الدرس</button>`}</nav></article>`); }
    const L = visL(I, id) ? await get("bidaya/l/" + id + ".json") : null;
    if (!L || !me.o) return shell(P.t, `${crumbs([["برنامج " + P.t, "#/barnamaj/" + P.id], [c.t, "#/barnamaj/" + P.id + "?c=" + c.n]])}<p class="note">${!L ? "الدرس قيد الإعداد والمراجعة." : "يُفتح هذا الدرس بعد اجتياز الدرس الذي قبله."}</p><a class="btn" href="#/barnamaj/${P.id}?c=${c.n}">دروس المقرر</a>`);
    const sec = L.sharh || [], steps = ["intro", "map"].concat(sec.map((_, k) => "s" + k), L.nashat || (L.qs || []).some(x => x.k === "open") ? ["act"] : [], ["sum", "test"]);
    if (!R || R.id !== id) R = { id, i: 0, seen: {}, ans: {}, chk: false, seed: Date.now() % 9973 + 1 };
    if (q.s && steps.includes(q.s) && !R.jump) { R.i = steps.indexOf(q.s); R.jump = 1; }
    const s = steps[R.i], pos = S0.findIndex(x => x.id === id), nxt = S0.slice(pos + 1).find(x => x.v), tq = shuf(qsOf(L), R.seed);
    const LAB = { intro: "المدخل", map: "خريطة الدرس", act: "النشاط التطبيقي", sum: "الملخص", test: "تقييم الدرس" }, lab = x => LAB[x] || "الفقرة " + ar(+x.slice(1) + 1);
    let body = "";
    if (s === "intro") body = `<p class="brnintro">${cite(L.intro, L)}</p>${(L.fard || []).length ? `<div class="bdfard"><h3>📌 ما لا يسعك جهله</h3><ul>${L.fard.map(f => `<li>${cite(f, L)}</li>`).join("")}</ul></div>` : ""}`;
    else if (s === "map") body = `${(L.goals || []).length ? `<h3>أهداف الدرس</h3><ul class="brngl">${L.goals.map(g => `<li>${esc(g)}</li>`).join("")}</ul>` : ""}<h3>محاور الدرس</h3><ol class="brnmap">${sec.map((x, k) => `<li><button class="lnk" data-brn="go" data-i="${steps.indexOf("s" + k)}">${esc(x.h)}</button></li>`).join("")}</ol><p class="mut">${ar(sec.length)} فقرات، وبعد كل فقرة سؤال تذكّر، ثم ملخص وتقييم من ${ar(tq.length)} أسئلة. المدة التقديرية ${dur(me.m)}.</p>`;
    else if (/^s\d/.test(s)) { const k = +s.slice(1), x = sec[k], n = (L.nusus || [])[k], fa = (L.fawaid || [])[k];
      body = `<h3>${esc(x.h)}</h3><p>${cite(x.p, L)}</p>${n ? `<blockquote class="bdn">${esc(n.t)}<small>${(L.src || []).some(y => y.src === n.ref) ? cite("[[" + L.src.find(y => y.src === n.ref).ref + "]]", L) : esc(n.ref)}</small></blockquote>` : ""}
        ${k === sec.length - 1 && L.qissa ? `<h3>من سير السلف</h3><p>${cite(L.qissa, L)}</p>` : ""}
        <div class="brnrec"><p><b>تذكّر:</b> قبل أن تنتقل، قل في نفسك خلاصة «${esc(x.h)}» في جملة.</p>${fa ? (R.seen[s] ? `<p class="okm" role="status">${cite(fa, L)}</p>` : `<button class="btn s" data-brn="seen" data-s="${s}">قارن بخلاصة الدرس</button>`) : ""}</div>`; }
    else if (s === "act") body = `${L.nashat ? `<p>${esc(L.nashat)}</p>` : ""}${(L.qs || []).filter(x => x.k === "open").map(x => `<div class="brnopen"><p><b>${esc(x.q)}</b></p><details><summary>عناصر الإجابة</summary><p>${cite(x.a, L)}</p></details></div>`).join("")}${(L.bina || []).length ? `<h3>أثر الدرس</h3><ul>${L.bina.map(f => `<li>${cite(f, L)}</li>`).join("")}</ul>` : ""}`;
    else if (s === "sum") body = `${(L.fawaid || []).length ? `<h3>الفوائد</h3><ol>${L.fawaid.map(f => `<li>${cite(f, L)}</li>`).join("")}</ol>` : ""}<h3>بطاقات الاسترجاع</h3><p class="mut">اقرأ وجه البطاقة، وتذكّر الجواب، ثم اقلبها.</p>
      <div class="brnflip">${sec.map((x, k) => `<button class="brnfc" data-brn="flip" aria-pressed="false"><span class="f">${esc(x.h)}؟</span><span class="b">${cite((L.fawaid || [])[k] || (x.p.split(/(?<=[.؛!؟])\s/)[0] || x.p), L)}</span></button>`).join("")}</div>
      ${(st().rv[id] && st().rv[id].due <= day()) ? `<button class="btn p" data-brn="rvdone">✓ راجعت بطاقات اليوم</button>` : ""}`;
    else { const A = R.ans, need = Math.ceil(P.pass.lesson * tq.length), sc = tq.filter((x, j) => A[j] === right(x)).length, all = tq.every((_, j) => A[j] != null), win = R.chk && sc >= need;
      body = `<p class="mut">${ar(tq.length)} أسئلة، والنجاح بـ${ar(need)} إجابات صحيحة فأكثر.</p>${tq.map((x, j) => { const opts = x.k === "tf" ? [["true", "صح"], ["false", "خطأ"]] : shuf((x.o || []).map((o, i) => [String(i), o]), R.seed + 7 * j + 1), wrong = R.chk && A[j] !== right(x);
        return `<fieldset class="brnq${R.chk ? (wrong ? " no" : " ok") : ""}"><legend>${ar(j + 1)}. ${esc(x.q)}</legend>${opts.map(([v, t]) => `<button class="tlhopt${A[j] === v ? " sel" : ""}${win && v === right(x) ? " ok" : ""}" data-brn="ans" data-j="${j}" data-v="${v}"${R.chk ? " disabled" : ""} aria-pressed="${A[j] === v}">${esc(t)}</button>`).join("")}${win && x.w ? `<p class="mut">${esc(x.w)}</p>` : ""}</fieldset>`; }).join("")}
        ${!R.chk ? `<button class="btn p" data-brn="check"${all ? "" : " disabled"}>صحّح إجاباتي</button>` : win ? `<p class="okm" role="status">✓ اجتزت الدرس: ${ar(sc)} من ${ar(tq.length)}.</p>` : `<p class="nom" role="status">${ar(sc)} من ${ar(tq.length)}. الأسئلة المعلّمة بالأحمر تحتاج مراجعة؛ ارجع إلى فقراتها ثم أعد المحاولة.</p><button class="btn p" data-brn="retry">أعد المحاولة</button>`}`; }
    const last = R.i === steps.length - 1, done = passed(id);
    shell(L.t, `${crumbs([["برنامج " + P.t, "#/barnamaj/" + P.id], ["المقرر " + (ORD[c.n - 1] || ar(c.n)), "#/barnamaj/" + P.id + "?c=" + c.n], ["الدرس " + ar(pos + 1), ""]])}
      <article class="brnl" data-id="${esc(id)}"><small class="brnkick">الدرس ${ar(pos + 1)} من ${ar(c.lessons.length)} · ${esc(c.t)}</small><h1 class="brnh">${esc(L.t)}</h1>
      ${L.st !== "ok" ? `<p class="note">مسودة للمراجعة، لا يراها الدارسون حتى تُعتمد. <a href="#/talaea/bidaya?l=${esc(id)}">صفحة البطاقة واعتمادها</a></p>` : ""}
      <ol class="brnsteps" aria-label="خطوات الدرس">${steps.map((x, j) => `<li class="${j < R.i ? "ok" : ""}${j === R.i ? " now" : ""}"><button data-brn="go" data-i="${j}" aria-current="${j === R.i ? "step" : "false"}" title="${lab(x)}"><span class="vh">${lab(x)}</span></button></li>`).join("")}</ol>
      <div class="brnstep"><h2>${lab(s)}</h2>${body}</div>
      <nav class="brnnav">${R.i > 0 ? `<button class="btn s" data-brn="go" data-i="${R.i - 1}">→ السابق</button>` : "<span></span>"}${!last ? `<button class="btn p" data-brn="go" data-i="${R.i + 1}">التالي ←</button>` : done && nxt ? `<a class="btn p" href="#/barnamaj/${P.id}?l=${nxt.id}">الدرس التالي ←</a>` : done ? `<a class="btn p" href="#/barnamaj/${P.id}?c=${c.n}">دروس المقرر</a>` : "<span></span>"}</nav>
      <details class="brnsrc"><summary>مصادر الدرس</summary><ul class="mut">${(L.src || []).map(x => `<li>${esc(x.src)}</li>`).join("")}</ul></details>${typeof JADID !== "undefined" ? JADID.slot("bidaya", id) : ""}</article>`);
  }

  /* ---------- الاختبار النهائي ---------- */
  let X = null;
  async function final(P, I, n) {
    const c = P.courses.find(x => x.n === n); if (!c) return program(P, I);
    const can = (c.lessons.every(x => okL(I, x.id)) && courseDone(c, I)) || staff();
    if (!can) return course(P, I, n);
    if (!X || X.c !== c.id) {
      const Ls = (await Promise.all(c.lessons.filter(x => visL(I, x.id)).map(x => get("bidaya/l/" + x.id + ".json")))).filter(Boolean), pool = Ls.flatMap(L => qsOf(L).map(x => Object.assign({ lt: L.t }, x)));
      const k = Math.min(P.pass.fmax, Math.max(P.pass.fmin, Math.round(pool.length / 8)), pool.length);
      X = { c: c.id, qs: shuf(pool, Date.now() % 9973 + 1).slice(0, k), ans: {}, chk: false, seed: Date.now() % 7919 + 3 }; /* ترتيب الخيارات يتبدل مع كل اختبار، فلا يُحفظ موضع الجواب */
    }
    const A = X.ans, sc = X.qs.filter((x, j) => A[j] === right(x)).length, need = Math.ceil(P.pass.final * X.qs.length), all = X.qs.every((_, j) => A[j] != null), win = X.chk && sc >= need;
    shell("الاختبار النهائي", `${crumbs([["برنامج " + P.t, "#/barnamaj/" + P.id], ["المقرر " + (ORD[c.n - 1] || ar(c.n)), "#/barnamaj/" + P.id + "?c=" + c.n], ["الاختبار النهائي", ""]])}
      <h1 class="brnh">الاختبار النهائي: ${esc(c.t)}</h1><p class="mut">${ar(X.qs.length)} سؤالًا من دروس المقرر، والنجاح بـ${ar(need)} إجابة صحيحة فأكثر (${ar(Math.round(P.pass.final * 100))}٪).</p>
      ${X.qs.map((x, j) => { const opts = x.k === "tf" ? [["true", "صح"], ["false", "خطأ"]] : shuf((x.o || []).map((o, i) => [String(i), o]), X.seed + 7 * j + 1), wrong = X.chk && A[j] !== right(x);
        return `<fieldset class="brnq${X.chk ? (wrong ? " no" : " ok") : ""}"><legend>${ar(j + 1)}. ${esc(x.q)} <small class="mut">(${esc(x.lt)})</small></legend>${opts.map(([v, t]) => `<button class="tlhopt${A[j] === v ? " sel" : ""}" data-brn="fans" data-j="${j}" data-v="${v}"${X.chk ? " disabled" : ""} aria-pressed="${A[j] === v}">${esc(t)}</button>`).join("")}</fieldset>`; }).join("")}
      ${!X.chk ? `<button class="btn p" data-brn="fcheck" data-p="${esc(P.id)}" data-c="${c.n}"${all ? "" : " disabled"}>سلّم الاختبار</button>` : win ? `<div class="brncert"><p class="okm" role="status">🏅 اجتزت المقرر بنسبة ${ar(Math.round(100 * sc / X.qs.length))}٪.</p><div id="brncw"></div><a class="btn s" href="#/barnamaj/${P.id}">صفحة البرنامج</a></div>` : `<p class="nom" role="status">${ar(sc)} من ${ar(X.qs.length)}. راجع الدروس التي فيها الأسئلة المعلّمة، ثم أعد الاختبار بأسئلة جديدة.</p><button class="btn p" data-brn="fretry" data-p="${esc(P.id)}" data-c="${c.n}">اختبار جديد</button>`}`);
    if (win) claim(P, c, "#brncw");
  }

  async function claim(P, c, sel) {
    const b = st(), f = b.f[c.id], box = document.querySelector(sel); if (!f || !box) return;
    if (f.code) { box.innerHTML = `<a class="btn p" href="#/verify/${esc(f.code)}">شهادة المقرر</a>`; return; }
    if (typeof Auth === "undefined" || !Auth.sb || !Auth.user) { box.innerHTML = `<p>سجّل الدخول لتصدر لك شهادة المقرر؛ ونتيجتك محفوظة. <a class="btn p" href="#/account">تسجيل الدخول</a></p>`; return; }
    box.innerHTML = '<p class="mut">جارٍ إصدار الشهادة…</p>';
    try { const { data, error } = await Auth.sb.rpc("issue_prog_cert", { k: "course", r: c.id, nm: null, sc: f.sc, nq: f.n }); if (error) throw error;
      if (data && data.ok) { f.code = data.code; save(); box.innerHTML = `<a class="btn p" href="#/verify/${esc(data.code)}">🏅 شهادة المقرر</a> <a class="btn s" href="#/certs">تنزيلها من «شهاداتي»</a>`; }
      else box.innerHTML = `<p class="note">لم تصدر الشهادة الآن (${esc((data && data.err) || "")}). نتيجتك محفوظة، وتستطيع طلبها لاحقًا من صفحة المقرر.</p>`;
    } catch (e) { box.innerHTML = '<p class="note">تعذّر إصدار الشهادة الآن. نتيجتك محفوظة، وتستطيع طلبها لاحقًا من صفحة المقرر.</p>'; }
  }

  /* ---------- الأحداث ---------- */
  document.addEventListener("change", e => { const t = e.target.closest("[data-brn=pace]"); if (!t) return; st().pace = +t.value; save(); re(); });
  document.addEventListener("click", async e => {
    const t = e.target.closest("[data-brn]"); if (!t || !t.closest(".brn")) return; const a = t.dataset.brn, b = st();
    const P = CUR;
    if (a === "flip") { t.classList.toggle("on"); t.setAttribute("aria-pressed", t.classList.contains("on")); return; }
    if (a === "go") { R.i = +t.dataset.i; await re(); const el = document.querySelector(".brnsteps"); if (el) el.scrollIntoView({ block: "start", behavior: "smooth" }); return; }
    if (a === "seen") { R.seen[t.dataset.s] = 1; return re(); }
    if (a === "ans") { if (R.chk) return; R.ans[t.dataset.j] = t.dataset.v; return re(); }
    if (a === "retry") { R.ans = {}; R.chk = false; return route(); }
    if (a === "check") { R.chk = true; const L = await get("bidaya/l/" + R.id + ".json"), tq = shuf(qsOf(L), R.seed), sc = tq.filter((x, j) => R.ans[j] === right(x)).length;
      if (P && sc >= Math.ceil(P.pass.lesson * tq.length)) { const was = passed(R.id); b.l[R.id] = { ok: 1, sc, n: tq.length, at: day() }; if (!was) b.rv[R.id] = { i: 0, due: addD(day(), GAP[0]) }; save(); }
      return re(); }
    if (a === "rvdone") { const r = b.rv[R.id]; if (r) { if (r.i + 1 >= GAP.length) delete b.rv[R.id]; else b.rv[R.id] = { i: r.i + 1, due: addD(day(), GAP[r.i + 1]) }; save(); } if (typeof toast === "function") toast("أحسنت، تعود إليك البطاقات في موعدها"); return route(); }
    if (a === "rdone") { const id = t.dataset.id; if (!passed(id)) { b.l[id] = { ok: 1, rd: 1, at: day() }; save(); } return re(); }
    if (a === "fans") { if (X.chk) return; X.ans[t.dataset.j] = t.dataset.v; return re(); }
    if (a === "fretry") { X = null; return route(); }
    if (a === "fcheck") { X.chk = true; const sc = X.qs.filter((x, j) => X.ans[j] === right(x)).length, c = P.courses.find(x => x.n === +t.dataset.c);
      if (sc >= Math.ceil(P.pass.final * X.qs.length) && (!b.f[c.id] || sc / X.qs.length > b.f[c.id].sc / b.f[c.id].n)) { b.f[c.id] = Object.assign(b.f[c.id] || {}, { sc, n: X.qs.length, at: day() }); save(); }
      return re(); }
    if (a === "ccert") { const c = P.courses.find(x => x.n === +t.dataset.c); t.outerHTML = '<div id="brncw2"></div>'; return claim(P, c, "#brncw2"); }
    if (a === "pcert") { if (typeof Auth === "undefined" || !Auth.user) { location.hash = "#/account"; return; } t.disabled = true;
      try { const { data, error } = await Auth.sb.rpc("issue_prog_cert", { k: "prog", r: P.id, nm: null, sc: null, nq: null }); if (error) throw error;
        if (data && data.ok) { b.p[P.id] = { code: data.code }; save(); location.hash = "#/verify/" + data.code; } else { t.disabled = false; toast("لم تصدر الشهادة: تحقق أن شهادات المقررات كلها صادرة لحسابك."); } } catch (x) { t.disabled = false; toast("تعذّر إصدار الشهادة الآن."); } return; }
  });
  return { view: show, _t: { lessonsState, shuf, GAP } };
})();
if (typeof module !== "undefined") module.exports = BRN;
