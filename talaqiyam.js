/* «حقيبة الخير» و«قيمة الأسبوع» في الطلائع (طلب المدير، ٢٨ ديسمبر ٢٠٢٦) — docs/tala-qiyam.md.
   - اللعبة (#/talaea/games?g=haqiba): ثمانية مواقف، موقف لكل قيمة، بصيغة ومواقف تناسب البنين أو البنات. الاختيار يُثقل الحقيبة أو يخففها،
     وبعد كل موقف أثره ثم فرصة لإصلاحه. لا «خطأ» ولا مؤقت ولا ترتيب بين الأطفال، والنجوم لإتمام الجولة لا أجر ولا حسنات.
   - قيمة الأسبوع (#/talaea/qima): آية وحديث وقصة ونشاط ومهمة في البيت وسؤال للحوار، وتتجدد كل سبت.
   - البيانات data/tala-qiyam.json، ولا يظهر للزائر منها إلا المعتمد في data/tala-qiyam-ok.json؛ والإدارة تراجع في #/talaea/qima?rev=1.
   - اختيارات الطفل لا تُحفظ ولا تُرسل؛ المحفوظ مهمته وعدد جولاته في ملفه (S.talaK[..].hq). */
const TQY = (() => {
  let D = null, OK = {}, C = null, G = null;
  const RAW = p => "https://raw.githubusercontent.com/" + ((typeof CFG !== "undefined" && CFG.repo) || "dawah-library/sdsl-library") + "/main/data/" + p + "?t=" + Math.floor(Date.now() / 300e3);
  const one = async u => { try { const r = await fetch(u); return r.ok ? await r.json() : null; } catch (e) { return null; } };
  const load = async () => { if (D) return D; const [d, a, b] = await Promise.all([one("data/tala-qiyam.json"), one(RAW("tala-qiyam-ok.json")), one("data/tala-qiyam-ok.json")]); OK = ((a || b) || {}).ok || {}; if (!d) return { values: [], items: [] }; return D = d; };
  const adm = () => (typeof isAdmin === "function" && isAdmin()) || (typeof can === "function" && can("tala"));
  const see = id => OK[id] === 1 || (adm() && OK[id] !== -1);
  const draft = id => adm() && OK[id] !== 1 ? ' <span class="tag">مسودة للإدارة</span>' : "";
  const STG = { t1: "المستكشفون الصغار", t2: "براعم المعرفة", t3: "رواد العلم", t4: "الناشئة" };
  const T = (s, g) => String(s || "").replace(/\{([^{}|]*)\|([^{}|]*)\}/g, (m, a, b) => g === "g" ? b : a);  // {مذكر|مؤنث}
  const val = id => ((D || {}).values || []).find(v => v.id === id);
  const vals = () => ((D || {}).values || []).filter(v => see("v:" + v.id));
  const pool = (k, g) => ((D || {}).items || []).filter(x => x.k === k && (!x.g || x.g === g) && see(x.id) && see("v:" + x.v));
  // تظهر اللعبة للزائر متى اعتُمد من مواقف مرحلته أربعة على الأقل
  const on = k => (k ? [k] : Object.keys(STG)).some(s => ["b", "g"].some(g => pool(s, g).length >= 4));
  const onVal = () => vals().length > 0;
  const GAME = ["haqiba", "حقيبة الخير", "مواقف من يومك: اختيار يُثقل حقيبتك، واختيار يخففها", "🎒"];
  const kidId = () => (S.tala || {}).cur || (((S.tala || {}).kids || [])[0] || {}).id || "_";
  const st = () => { const K = (S.talaK = S.talaK || {}), id = kidId(), k = (K[id] = K[id] || {}); return k.hq = k.hq || { n: 0 }; };
  const save = () => { saveS(); try { Prefs.push(); } catch (e) { } };
  const mix = a => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(x => x[1]);
  const sfx = (f, ...a) => { try { if (typeof TSFX !== "undefined") TSFX[f](...a); } catch (e) { } };
  const stage = (q, c) => ((c.kid && c.kid()) || {}).track || (STG[q.k] ? q.k : (S.talaH || {}).stage || "t2");
  const sexOf = (q, c) => ((c.kid && c.kid()) || {}).g || (/^[bg]$/.test(q.s || "") ? q.s : "");
  const ayah = v => `<p class="hqay">﴿${esc(v.q.t)}﴾ <small>[${esc(v.q.n)}: ${toAr(v.q.a)}${v.q.b > v.q.a ? "–" + toAr(v.q.b) : ""}]</small></p>`;
  const hadith = v => `<p class="hqhd">قال النبي ﷺ: «${esc(v.h.t)}${v.h.cut ? " (…)" : ""}» <small>${esc(v.h.src)}</small></p>`;
  const pickSex = (u, t) => `<h2 class="talat">${t}</h2><p>لنختار لك مواقف تناسبك:</p><div class="tlhages"><a class="tlhage a1" href="${u("b")}"><i aria-hidden="true">🧭</i><b>أنا من البنين</b></a><a class="tlhage a2" href="${u("g")}"><i aria-hidden="true">🌸</i><b>أنا من البنات</b></a></div>`;

  // ---------- الحقيبة ----------
  const MAX = 10;
  const word = w => w <= 1 ? "خفيفة جدًّا" : w <= 3 ? "خفيفة" : w <= 6 ? "متوسطة" : w <= 8 ? "ثقيلة" : "ثقيلة جدًّا";
  // حقيبة مرسومة تمتلئ بالحجارة بقدر الثقل، وتنبت على جيبها ورقات بقدر الخير (بلا ذوات أرواح)
  const bag = (w, good) => { const P = [[70, 128], [98, 130], [126, 127], [84, 112], [112, 111], [70, 97], [98, 95], [126, 96], [84, 81], [112, 80]];
    return `<svg class="hqbag" viewBox="0 0 200 170" role="img" aria-label="حقيبتك ${word(w)}"><path d="M78 34c0-26 44-26 44 0" fill="none" stroke="#7b2cbf" stroke-width="9" stroke-linecap="round"/><path d="M44 66c0-22 24-34 56-34s56 12 56 34v68c0 12-8 18-20 18H64c-12 0-20-6-20-18z" fill="#9b5de5"/><path d="M56 70h88v66c0 5-4 8-9 8H65c-5 0-9-3-9-8z" fill="#efe3ff"/>
      ${P.slice(0, w).map(([x, y], i) => `<ellipse cx="${x}" cy="${y}" rx="13" ry="8" fill="${["#7d8597", "#979dac", "#5c677d"][i % 3]}"/>`).join("")}
      <path d="M44 66c0-22 24-34 56-34s56 12 56 34c-34 10-78 10-112 0z" fill="#7b2cbf"/>${Array.from({ length: Math.min(8, good) }, (_, i) => `<path d="M${58 + i * 12} 60c-5-8 0-14 5-16 3 6 1 13-5 16z" fill="#80ed99"/>`).join("")}</svg>`; };
  const meter = () => `<div class="hqm">${bag(G.w, G.good)}<p aria-live="polite">الحقيبة <b>${word(G.w)}</b></p></div>`;

  async function play(q, c) {
    C = c; await load(); const k = stage(q, c), g = sexOf(q, c);
    if (!on(k)) return c.view_(c.head(GAME[1], true) + '<p class="note">مواقف هذه المرحلة قيد المراجعة، وتُفتح قريبًا بإذن الله.</p><p><a class="btn" href="#/talaea/games">🎮 بقية الألعاب</a></p></div>');
    if (!g) return c.view_(c.head(GAME[1], true) + pickSex(s => `#/talaea/games?g=haqiba&k=${k}&s=${s}`, "🎒 حقيبة الخير") + "</div>");
    const L = mix(pool(k, g)).slice(0, 8).map(x => Object.assign({}, x, { o: mix(x.o) }));
    if (!L.length) return c.view_(c.head(GAME[1], true) + '<p class="note">مواقف هذه المرحلة قيد المراجعة، وتُفتح قريبًا بإذن الله.</p></div>');
    G = { k, g, L, i: 0, w: 4, good: 0, fixed: 0, heavy: [], pick: null, fix: false };
    const t = week(), tdone = typeof TWK !== "undefined" && TWK.taskDone();
    c.view_(c.head(GAME[1], true) + `<div class="tplay hq"><h2 class="talat">🎒 حقيبة الخير</h2>${meter()}<div class="tpq"><p class="tpqt">${T("{تحمل|تحملين} حقيبة في يومك. من الاختيارات ما يُثقلها، ومنها ما يخففها. {فكّر واختر|فكّري واختاري} ما {كنت ستفعله|كنتِ ستفعلينه} حقًّا.", g)}</p><p class="mut">${toAr(L.length)} مواقف، بلا مؤقت. وإن ثقلت الحقيبة فباب الإصلاح مفتوح.</p></div>
      ${t ? taskBox(t, k, g, tdone) : ""}
      <div class="row"><button class="btn p" data-hq="go">▶ ابدأ</button></div></div></div>`);
  }
  function draw() {
    const x = G.L[G.i]; if (!x) return finish(); const v = val(x.v), g = G.g, o = G.pick === null ? null : x.o[G.pick];
    const after = !o ? "" : `<div class="hqr${o.w > 0 && !G.fix ? " hv" : ""}" tabindex="-1" id="hqr"><p><b>${o.w < 0 ? "خفّت الحقيبة 🌿" : G.fix ? "أصلحت الموقف، وخفّت الحقيبة 🌿" : "ثقلت الحقيبة 🪨"}</b></p><p>${esc(T(G.fix ? "الرجوع إلى الخير شجاعة، ومن أصلح فقد أحسن." : o.r, g))}</p>
        ${o.w > 0 && !G.fix ? `<p class="mut">${T("ما زال بإمكانك أن {تصلح|تصلحي} الموقف:", g)}</p><button class="btn p" data-hq="fix">🔧 ${esc(T(x.fix, g))}</button>` : `${ayah(v)}${hadith(v)}`}
        <div class="row"><button class="btn${o.w > 0 && !G.fix ? " s" : " p"}" data-hq="next">${G.i + 1 < G.L.length ? "الموقف التالي ←" : "إلى حصاد الجولة ←"}</button></div></div>`;
    C.view_(C.head(GAME[1], true) + `<div class="tplay hq"><div class="tpbar"><i style="width:${G.i / G.L.length * 100}%"></i></div><p class="tpn">الموقف ${toAr(G.i + 1)} من ${toAr(G.L.length)}</p>${meter()}
      <div class="tpq"><p class="tpsub">${v.ic} ${esc(v.n)}${draft(x.id)}</p><p class="tpqt">${esc(T(x.t, g))}</p></div>
      <div class="tpo">${x.o.map((a, i) => `<button class="hqo${G.pick === i ? " on" : ""}" data-hq="pick" data-i="${i}"${o ? " disabled" : ""}>${esc(T(a.t, g))}</button>`).join("")}</div>${after}</div></div>`);
    if (o) { const r = document.getElementById("hqr"); if (r) { r.focus({ preventScroll: true }); r.scrollIntoView({ block: "nearest" }); } }
  }
  // مهمة الأسبوع واحدة أينما ظهرت: هنا وفي «خطتي» و«لقاء الأسبوع» وصفحة القيمة (ق-٥٥)
  const taskBox = (v, k, g, done) => `<div class="hqtask"><b>🏠 مهمة هذا الأسبوع: ${v.ic} ${esc(v.n)}</b><p>${esc(T(v.task[k], g))}</p>${typeof TWK === "undefined" ? "" : done ? "<p><b>✓ أنجزتها هذا الأسبوع</b></p>" : '<button class="btn s" data-hq="taskdone">✓ فعلتها</button>'}</div>`;
  function finish() {
    const g = G.g, light = G.w <= 3, s = st(), v = week() || val(G.L[0].v), hv = G.heavy[0] && val(G.heavy[0]), stars = light ? 3 : 2; s.n = (s.n || 0) + 1; delete s.task; save(); C.star(stars); sfx("done", true);
    C.view_(C.head(GAME[1], true) + `<div class="tplay hq"><div class="tpwin"><h2>انتهت الجولة</h2>${meter()}<p>${light ? T("وصلت وحقيبتك خفيفة. {ثبّتك|ثبّتكِ} الله على الخير.", g) : T("في الحقيبة ما يُثقلها، وكل يوم فرصة جديدة لتخفيفها.", g)}</p>${G.fixed ? `<p>🔧 المواقف التي أصلحتها: ${toAr(G.fixed)}. الرجوع إلى الصواب قوة.</p>` : ""}<p>${"⭐".repeat(stars)}</p></div>
      ${taskBox(v, G.k, g, typeof TWK !== "undefined" && TWK.taskDone())}${hv && hv !== v ? `<p>ومما ثقلت به حقيبتك اليوم: <a href="#/talaea/qima?v=${hv.id}&k=${G.k}&s=${g}">${hv.ic} ${esc(hv.n)}</a>، ${T("{اقرأ|اقرئي} عنها قليلًا.", g)}</p>` : ""}
      <div class="hqtask par"><b>👪 لوالديك: سؤال للحوار</b><p>${esc(T(v.ask, g))}</p></div>
      <div class="row" style="justify-content:center"><button class="btn p" data-hq="again">🔁 جولة أخرى</button><a class="btn" href="#/talaea/qima?v=${v.id}&k=${G.k}&s=${g}">${v.ic} المزيد عن ${esc(v.n)}</a><a class="btn" href="#/talaea/games">🎮 كل الألعاب</a></div></div></div>`);
  }

  // ---------- قيمة الأسبوع ----------
  // رقم الأسبوع، وأوله السبت بتوقيت الجهاز (كان الحساب يبدأ الثلاثاء؛ أُصلح في ق-٥٥). wd: السبت ٠ … الجمعة ٦
  const dn = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5) + 5, wk = () => Math.floor(dn() / 7), wd = () => dn() % 7;
  const week = () => { const L = vals(); return L.length ? L[wk() % L.length] : null; };
  async function view(q, c) {
    C = c; await load(); if (q.rev && adm()) return review();
    const k = stage(q, c), g = sexOf(q, c), v = vals().find(x => x.id === q.v) || week();
    if (!v) return c.view_(c.head("قيمة الأسبوع", true) + '<p class="note">قيد المراجعة، وتُفتح قريبًا بإذن الله.</p></div>');
    const [QS, OD] = await Promise.all([one("data/tala-qasas.json"), one("data/tala-outdoor.json")]), u = o => "#/talaea/qima?" + Object.entries(Object.assign({ v: v.id, k, s: g }, o)).filter(x => x[1]).map(x => x.join("=")).join("&");
    if (!g) return c.view_(c.head("قيمة الأسبوع", true) + pickSex(s => u({ s }), `${v.ic} ${esc(v.n)}`) + "</div>");
    const sid = v.story[g], sr = ((QS || {}).items || []).find(x => x.id === sid), od = ((OD || {}).items || []).find(x => x.id === v.od[k]), kk = k === "t4" ? "t3" : k, locked = !!(c.kid && c.kid());
    c.view_(c.head("قيمة الأسبوع", true) + `<section class="tlh lqw"><h2 class="talat">${v.ic} ${esc(v.n)}${draft("v:" + v.id)}</h2><p>${v === week() ? "قيمة هذا الأسبوع، وتتجدد كل سبت." : `<a href="${u({ v: "" })}">إلى قيمة هذا الأسبوع</a>`} ${g === "g" ? "للبنات" : "للبنين"} • ${STG[k]}${adm() ? ` • <a href="#/talaea/qima?rev=1">مراجعة الإدارة</a>` : ""}</p>
      ${locked ? "" : `<nav class="chips noprint" aria-label="المرحلة والقسم">${Object.entries(STG).map(([a, t]) => `<a class="chip${a === k ? " x" : ""}" href="${u({ k: a })}">${t}</a>`).join("")}<a class="chip${g === "b" ? " x" : ""}" href="${u({ s: "b" })}">بنين</a><a class="chip${g === "g" ? " x" : ""}" href="${u({ s: "g" })}">بنات</a></nav>`}
      <ol class="lqs"><li><div class="lqh"><span aria-hidden="true">📖</span><h3>نقرأ</h3></div>${ayah(v)}${hadith(v)}</li>
      ${sr ? `<li><div class="lqh"><span aria-hidden="true">🌟</span><h3>قدوة: ${esc(sr.n)}</h3></div>${(sr.fa || []).length ? `<p>${sr.fa.map(esc).join(" ")}</p>` : ""}<p><a class="btn s" href="#/talaea/qasas?id=${esc(sr.id)}&k=${kk}">اقرأ القصة</a></p></li>` : ""}
      ${pool(k, g).length >= 4 ? `<li class="noprint"><div class="lqh"><span aria-hidden="true">🎒</span><h3>نلعب ونختار</h3></div><p>في «حقيبة الخير» موقف عن ${esc(v.n)} ومواقف أخرى من يومك.</p><p><a class="btn p" href="#/talaea/games?g=haqiba&k=${k}&s=${g}">▶ العب</a></p></li>` : ""}
      ${od ? `<li><div class="lqh"><span aria-hidden="true">⛺</span><h3>نشاط: ${esc(od.t)}</h3></div><p>${esc(od.g)}. ${esc(od.gb)}.</p><p><a class="btn s" href="#/talaea/outdoor?o=${esc(od.id)}">الخطوات والضوابط</a></p></li>` : ""}
      <li><div class="lqh"><span aria-hidden="true">🏠</span><h3>${v === week() ? "مهمة هذا الأسبوع" : "مهمة في البيت"}</h3></div>${v === week() ? taskBox(v, k, g, typeof TWK !== "undefined" && TWK.taskDone()) : `<p>${esc(T(v.task[k], g))}</p>`}</li>
      <li><div class="lqh"><span aria-hidden="true">👪</span><h3>سؤال للحوار مع الوالدين</h3></div><p>${esc(T(v.ask, g))}</p></li></ol>
      <h3 class="noprint">كل القيم</h3><div class="chips noprint">${vals().map(x => `<a class="chip${x === v ? " x" : ""}" href="${u({ v: x.id })}">${x.ic} ${esc(x.n)}</a>`).join("")}</div>
      <p class="row noprint"><button class="btn s" onclick="print()">🖨 اطبعها</button></p></section></div>`);
  }
  // ---------- مراجعة الإدارة ----------
  const both = s => { const b = T(s, "b"), g = T(s, "g"); return b === g ? esc(b) : `${esc(b)}<br><span class="mut">للبنات: ${esc(g)}</span>`; };
  function review() {
    const V = D.values, I = D.items, n = V.map(v => "v:" + v.id).concat(I.map(x => x.id)), left = n.filter(i => !OK[i]), stat = i => OK[i] === 1 ? '<span class="tag">✓ معتمد</span>' : OK[i] === -1 ? '<span class="tag">مرفوض</span>' : "";
    const btn = i => `<span class="hqb">${stat(i)}${OK[i] === 1 ? "" : `<button class="btn s p" data-hqok="${i}" data-v="1">اعتماد</button>`}${OK[i] === -1 ? "" : `<button class="btn s" data-hqok="${i}" data-v="-1">${OK[i] === 1 ? "إخفاء" : "رفض"}</button>`}</span>`;
    const all = (ids, t) => { const L = ids.filter(i => !OK[i]); return L.length ? `<button class="btn p" data-hqok="${L.join(",")}" data-v="1">${t} (${toAr(L.length)})</button>` : ""; };
    C.view_(C.head("مراجعة القيم والمواقف", true) + `<h2 class="talat">🛡️ مراجعة «حقيبة الخير» و«قيمة الأسبوع»</h2><p>لا يظهر للزائر إلا المعتمد. وتظهر اللعبة في المرحلة متى اعتُمدت القيم وأربعة من مواقفها.</p><p class="row">${all(n, "اعتماد الكل")} ${left.length ? "" : '<span class="tag">✓ اكتملت المراجعة</span>'}</p>
      <h3>القيم</h3>${all(V.map(v => "v:" + v.id), "اعتماد القيم كلها")}${V.map(v => `<div class="card"><b>${v.ic} ${esc(v.n)}</b>${ayah(v)}${hadith(v)}<p><b>مهمة ٦–١٢:</b> ${both(v.task.t1)}</p><p><b>مهمة ١٢–٢٠:</b> ${both(v.task.t3)}</p><p><b>سؤال الوالدين:</b> ${both(v.ask)}</p>${btn("v:" + v.id)}</div>`).join("")}
      ${Object.entries(STG).map(([k, t]) => { const L = I.filter(x => x.k === k); return `<h3>مواقف ${t}</h3>${all(L.map(x => x.id), "اعتماد مواقف المرحلة")}${L.map(x => `<div class="card"><b>${val(x.v).ic} ${esc(val(x.v).n)} — ${x.g === "b" ? "للبنين" : x.g === "g" ? "للبنات" : "للجميع"}</b><p>${x.g ? esc(T(x.t, x.g)) : both(x.t)}</p><ul>${x.o.map(o => `<li>${o.w < 0 ? "🌿" : "🪨"} ${x.g ? esc(T(o.t, x.g)) : both(o.t)} ← ${x.g ? esc(T(o.r, x.g)) : both(o.r)}</li>`).join("")}</ul><p>🔧 ${x.g ? esc(T(x.fix, x.g)) : both(x.fix)}</p>${btn(x.id)}</div>`).join("")}`; }).join("")}</div>`);
  }
  document.addEventListener("click", async e => {
    const a = e.target.closest("[data-hqok]");
    if (a) { if (!adm()) return; const ids = a.dataset.hqok.split(","), v = +a.dataset.v; if (ids.length > 1 && !confirm("اعتماد " + toAr(ids.length) + " بندًا وإظهارها للزوار؟")) return; a.disabled = true;
      try { await GH.editJSON("data/tala-qiyam-ok.json", o => { o = o || {}; o.ok = o.ok || {}; ids.forEach(i => o.ok[i] = v); return o; }, "قيم الطلائع: " + (v === 1 ? "اعتماد " : "إخفاء ") + ids.length + " بند"); ids.forEach(i => OK[i] = v); toast(v === 1 ? "اعتُمد، ويظهر للزوار خلال دقائق" : "أُخفي عن الزوار"); const y = scrollY; review(); scrollTo(0, y); }
      catch (err) { a.disabled = false; toast("تعذّر الحفظ: " + (err.message || err)); } return; }
    const b = e.target.closest("[data-hq]"); if (!b) return; const t = b.dataset.hq;
    if (t === "taskdone") { if (TWK.task()) { sfx("chime"); b.closest(".hqtask").innerHTML = "<b>بارك الله فيك. العمل خير من اللعب ⭐⭐</b>"; } return; }
    if (!G) return;
    if (t === "go") draw();
    else if (t === "pick" && G.pick === null) { G.pick = +b.dataset.i; const w = G.L[G.i].o[G.pick].w; G.w = Math.max(0, Math.min(MAX, G.w + w)); if (w < 0) { G.good++; sfx("chime"); } else { G.heavy.push(G.L[G.i].v); sfx("bubble"); } draw(); }
    else if (t === "fix" && !G.fix && G.pick !== null) { G.fix = true; G.fixed++; G.good++; G.w = Math.max(0, G.w - G.L[G.i].o[G.pick].w - 1); sfx("chime"); draw(); }
    else if (t === "next") { G.i++; G.pick = null; G.fix = false; draw(); scrollTo(0, 0); }
    else if (t === "again") play({ g: "haqiba", k: G.k, s: G.g }, C);
  });
  // موقف واحد لـ«حلقتي»: من قيمة الأسبوع أولًا، ويتبدل كل يوم بالبذرة n
  const situ = (k, g, v, n) => { const P = pool(k, g || "b"), A = v ? P.filter(x => x.v === v.id) : [], L = A.length ? A : P; return L.length ? L[((n || 0) % L.length + L.length) % L.length] : null; };
  return { load, on, onVal, GAME, play, view, week, wk, wd, T, situ };
})();
