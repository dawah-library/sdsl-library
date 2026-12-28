/* «الطلائع» — قسم الأطفال (الباب ٣٤ من الوثيقة، باسم الطلائع بطلب صاحب المكتبة).
   مسارات عمرية تديرها الإدارة، ومكتبة فرعية من كتب المكتبة الموسومة للأطفال، وألعاب تعليمية تعمل داخل الموقع
   بلا روابط خارجية ولا إعلانات ولا تواصل مع الغرباء. نص القرآن من مصحف المكتبة (data/quran/quran.json) دون تعديل.
   البيانات القابلة للتعديل: data/tala.json (المسارات، وأسئلة «صح أم خطأ» مع شرحها، وكتب كل مسار). نجوم الطفل على جهازه فقط. */
const TALA = (() => {
  const P = "data/tala.json";
  const DEF = { tracks: [["t1", "المستكشفون الصغار", "٦–٨ سنوات • الأساس (المستويان ١–٢)"], ["t2", "براعم المعرفة", "٩–١٢ سنة • الأساس (المستويات العليا)"], ["t3", "رواد العلم", "١٢–١٥ سنة • البنيان (الإعدادية)"], ["t4", "الناشئة", "١٥–١٨ سنة فما فوق • البداية (الثانوية)"]], facts: [], books: {} };
  let D = null, Q = null, BANK = null;
  // بنك الأسئلة المتجدد (tools/tala-bank.py ← data/tala-bank.json): أسئلة من مصادر الموقع الجديدة، تظهر للأطفال بعد اعتماد الإدارة (ok=1)
  const loadBank = async () => BANK || (BANK = await fetch("data/tala-bank.json").then(r => r.ok ? r.json() : { items: [] }).catch(() => ({ items: [] })));
  const bankQZ = (k, sg) => ((BANK || {}).items || []).filter(x => x.ok && x.t === "mc" && (!x.k || x.k.includes(k)) && (!x.g || !sg || x.g === sg)).map(x => [x.q, x.a].concat(x.o || []).concat(x.src ? [] : []));
  const bankTF = () => ((BANK || {}).items || []).filter(x => x.ok && x.t === "tf").map(x => ({ q: x.q, a: !!x.v, why: x.why || "" }));
  const load = async f => { if (D && !f) return D; try { const r = await fetch(P + (f ? "?fresh=1" : "")); D = Object.assign({}, DEF, r.ok ? await r.json() : {}); } catch (e) { D = Object.assign({}, DEF); } return D; };
  const quran = async () => Q || (Q = fetch("data/quran/quran.json").then(r => r.json()).then(j => j.suras.map(s => ({ n: s.n, name: s.name, ayat: s.ayat.map((a, i) => (i === 0 && s.n !== 1 && s.n !== 9 ? a.replace(/^﻿?بسم الله الرحمن الرحيم\s*/, "") : a.replace(/^﻿/, "")).trim()).filter(Boolean) }))));
  const st = () => (S.tala = S.tala || { stars: 0, done: {} });
  const star = n => TKID.star(n);   // نجوم الطفل نفسه (talakid.js)
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // عدم التكرار (طلب المدير، ٢١ نوفمبر): لكل طفل ولكل لعبة سجل بما عُرض عليه؛ يُختار ما لم يره أولًا، ولا تُعاد الدورة إلا بعد أن يرى الكل
  const seenOf = ns => { const T = st(), id = (kid() || {}).id || "_"; T.sq = T.sq || {}; T.sq[id] = T.sq[id] || {}; return T.sq[id][ns] = T.sq[id][ns] || []; };
  const qkey = x => typeof x === "string" ? x.slice(0, 60) : JSON.stringify(x).slice(0, 80);
  function freshPick(ns, list, n) { const seen = seenOf(ns), sset = new Set(seen), un = list.filter(x => !sset.has(qkey(x)));
    let out = shuffle(un).slice(0, n); if (out.length < n) { seen.length = 0; out = out.concat(shuffle(list.filter(x => !out.includes(x))).slice(0, n - out.length)); }
    out.forEach(x => { seen.push(qkey(x)); }); if (seen.length > 600) seen.splice(0, seen.length - 600); saveS(); return out; }
  const kidBooks = k => { const ids = new Set(((D.books || {})[k] || [])); return lib.books.filter(b => !b.hidden && !b.demo && (ids.has(b.id) || (b.tags || []).includes("tala:" + k) || (!k && (b.tags || []).some(t => /^tala(:|$)/.test(t))))); };
  // الألعاب بحسب المرحلة (٢٩ نوفمبر، المرحلة ١): تُعرض لصاحب الملف ألعاب مرحلته وحدها، وتعمل داخل مرحلته وباسمه. القوائم قابلة للتعديل هنا.
  const STAGEG = { t1: ["haqiba", "story", "quiz", "tf", "adhkar", "memory", "harakat", "ayah", "gharib", "suracount"], t2: ["haqiba", "story", "daily", "quiz", "tf", "ayah", "order", "tartib", "sura", "gharib", "word", "ws", "adhkar", "memory", "hadith", "lughz", "harakat", "suracount"],
    t3: ["haqiba", "daily", "race", "quiz", "tf", "order", "tartib", "sura", "gharib", "haraka", "hadith", "rawi", "nazm", "jarr", "adhkar", "lughz", "exer", "ws", "suracount"], t4: ["haqiba", "daily", "race", "quiz", "tf", "hadith", "rawi", "nazm", "haraka", "jarr", "lughz", "exer", "tartib", "order", "sura", "adhkar", "suracount"] };
  // ===== محاور التربية (بنائية/وقائية/علاجية) وصفحة التعريف: كلها من data/tala-landing.json =====
  let TL = null; const loadTL = async () => TL || (TL = await fetch("data/tala-landing.json").then(r => r.ok ? r.json() : null).catch(() => null) || { axes: [], games: {}, kinds: {}, sources: [], about: {} });
  const AXN = k => ((TL.axes || []).find(a => a.k === k) || {});
  const axChips = L => (L || []).map(k => { const a = AXN(k); return a.n ? `<span class="axc ax-${k}" title="${esc(a.n)}">${a.ic} ${esc(a.n)}</span>` : ""; }).join("");
  const srcOf = id => (TL.sources || []).find(s => s.id === id);
  const srcNote = id => "";  // لا تُعرض أسماء المصادر ولا المؤلفين في ركن الطلائع (طلب المستخدم ٢٩ نوفمبر)؛ بياناتها محفوظة في data/tala-landing.json للسجل فقط
  const aboutHtml = () => { const A = TL.about || {}, W = A.what || [], AX = TL.axes || [], KN = TL.kind_names || {};
    return head("تعريف", true) + `<h2 class="talat">🌟 ${esc(A.title || "ما هي الطلائع؟")}</h2>
      <section class="card"><h3>التعريف</h3>${W.map(x => `<p>${esc(x.t)}</p>${x.ref ? srcNote(x.ref) : ""}`).join("")}</section>
      ${A.activities ? `<section class="card"><h3>أبرز الأنشطة</h3><p>${esc(A.activities.t)}</p>${srcNote(A.activities.ref)}<div class="axl">${(A.activities.onsite || []).map(([i, n, h]) => `<a class="btn s" href="${esc(h)}">${i} ${esc(n)}</a>`).join("")}</div></section>` : ""}
      <section class="card"><h3>نظام الطلائع</h3>${(A.system || []).map(x => `<p><b>${esc(x.h)}:</b> ${esc(x.t)}</p>`).join("")}<ul class="axst">${(D.tracks || []).map(([k, n, a]) => `<li><b>${esc(n)}</b> <span class="mut">${esc(a)}</span></li>`).join("")}</ul></section>
      ${A.assoc ? `<section class="card"><h3>الطلائع في الدعوة السلفية</h3><p>${esc(A.assoc.t)}</p>${srcNote(A.assoc.ref)}</section>` : ""}
      ${AX.length ? `<section class="card axcard"><h3>${esc((TL.axes_intro || {}).t || "محاور التربية")}</h3><p>${esc((TL.axes_intro || {}).q || "")}</p>${srcNote((TL.axes_intro || {}).ref)}
        ${AX.map(a => `<div class="axb ax-${a.k}"><b>${a.ic} ${esc(a.n)}</b><p>${esc(a.q)}</p></div>`).join("")}
        <p class="mut">${esc((TL.axes_intro || {}).also || "")}</p>
        <p><b>وسم الأنشطة:</b> ${Object.entries(TL.kinds || {}).map(([k, v]) => `${esc(KN[k] || k)}: ${axChips(v)}`).join(" &nbsp; ")}</p>
        <p class="mut">${esc(TL.tags_note || "")}</p>
        <p><a class="btn p" href="#/talaea/games?ax=bina">🧱 ألعاب بنائية</a> <a class="btn" href="#/talaea/games?ax=waqaya">🛡️ وقائية</a> <a class="btn" href="#/talaea/games?ax=ilaj">🩹 علاجية</a></p></section>` : ""}
      ${(TL.styles || {}).t ? `<section class="card"><h3>أوصاف المربي</h3><p>${esc(TL.styles.t)}</p>${srcNote(TL.styles.ref)}</section>` : ""}
      <p class="mut axs">المصادر: ${(TL.sources || []).map(s => esc(s.title) + " — " + esc(s.author) + " (" + esc(s.type) + ")" + (s.relay ? ". " + esc(s.relay) : "")).join(" • ")}</p></div>`; };
  const axFilter = a => a ? `<div class="axf">${[["", "الكل"]].concat((TL.axes || []).map(x => [x.k, x.ic + " " + x.n])).map(([k, n]) => `<a class="axc${(k || "") === a.cur ? " on" : ""}" href="#/talaea/games${k ? "?ax=" + k : a.all ? "?all=1" : ""}">${n}</a>`).join("")}</div>` : "";
  // ===== أنشطة الهواء الطلق (data/tala-outdoor.json) =====
  let OD = null; const loadOD = async () => OD || (OD = await fetch("data/tala-outdoor.json").then(r => r.ok ? r.json() : null).catch(() => null) || { items: [], cats: {}, guard: {} });
  const outdoorHtml = async q => { const O = await loadOD(), k0 = (kid() || {}).track, k = /^t[1-4]$/.test(q.k) ? q.k : (q.all ? "" : k0 || ""), c = O.cats[q.c] ? q.c : "";
    const href = (kk, cc) => "#/talaea/outdoor" + (kk || cc || q.all ? "?" + [kk ? "k=" + kk : "", cc ? "c=" + cc : "", !kk && q.all ? "all=1" : ""].filter(Boolean).join("&") : "");
    if (q.o) { const x = O.items.find(i => i.id === q.o); if (!x) return head("أنشطة الهواء الطلق", true) + '<p class="note">لم أجد هذا النشاط.</p></div>';
      return head(x.t, true) + `<h2 class="talat">⛺ ${esc(x.t)}</h2><div class="card"><p><b>الهدف:</b> ${esc(x.g)}</p><p>${axChips(x.ax)} <span class="tag">${esc(O.cats[x.c])}</span> <span class="tag">${esc(trackName(x.k))}</span></p>
        <p><b>الأعمار:</b> ${esc(x.age)} • <b>العدد:</b> ${esc(x.n)}</p><p><b>بنين وبنات:</b> ${esc(x.gb)}</p><p><b>المواد:</b> ${x.m.map(esc).join("، ")}</p>
        <h3>الخطوات</h3><ol>${x.s.map(s => `<li>${esc(s)}</li>`).join("")}</ol>
        <div class="axb ax-waqaya"><b>🛡️ ضوابط السلامة والشرع</b><p>${esc(x.safe)}.</p><p>${esc(O.guard[x.c] || "")}</p></div>
        <p><b>فردي:</b> ${esc(x.v.i.replace(/^فردي: /, ""))}<br><b>جماعي:</b> ${esc(x.v.g.replace(/^جماعي: /, ""))}</p></div><p><a class="btn" href="${href(x.k, "")}">← أنشطة ${esc(trackName(x.k))}</a></p></div>`; }
    const L = O.items.filter(i => (!k || i.k === k) && (!c || i.c === c));
    return head("أنشطة الهواء الطلق", true) + `<h2 class="talat">⛺ أنشطة الهواء الطلق</h2><p class="mut">أفكار للأهل والمربين والمشرفين والشباب: المسجد والحي والمخيم والزيارات ويوم الصديق. لكل فكرة هدفها وخطواتها وضوابطها. هذه أفكار منظمة بحسب المرحلة وليست بديلًا عن إذن الأهل وإشراف البالغين.</p>
      <div class="axf">${[["", "كل المراحل"]].concat((D.tracks || []).map(t => [t[0], t[1]])).map(([kk, n]) => `<a class="axc${kk === k ? " on" : ""}" href="${href(kk, c) + (!kk && !c ? "?all=1" : "")}">${esc(n)}</a>`).join("")}</div>
      <div class="axf">${[["", "كل الأنواع"]].concat(Object.entries(O.cats)).map(([cc, n]) => `<a class="axc${cc === c ? " on" : ""}" href="${href(k, cc) + (!k && !cc ? "?all=1" : "")}">${esc(n)}</a>`).join("")}</div>
      <div class="talag">${L.map(x => `<a class="talac game" href="#/talaea/outdoor?o=${x.id}"><b>${esc(x.t)}</b><span>${esc(O.cats[x.c])} • ${esc(trackName(x.k))} • ${esc(x.age)} سنة</span><em class="axr">${axChips(x.ax)}</em></a>`).join("") || '<p class="mut">لا أنشطة بهذا التصفية.</p>'}</div></div>`; };
  const trackName = k => ((D.tracks || []).find(t => t[0] === k) || [])[1] || "";
  const kidChip = () => { const k = kid(); return k ? `<a class="tkid" href="#/talaea?all=1" title="الملف الحالي">${esc(k.av || "🙂")} ${esc(k.name)} • ${esc(trackName(k.track))}</a>` : `<a class="tkid guest" href="#/talaea?all=1" title="سجّل ملفًا">👤 زائر (تجربة)</a>`; };
  const allG = () => (typeof TPLAY !== "undefined" ? TPLAY.GAMES : []).concat(GAMES, typeof TQY !== "undefined" && TQY.on((kid() || {}).track) ? [TQY.GAME] : []);
  const gameInfo = g => { const all = allG(), x = all.find(a => a[0] === g); if (!x) return view_(head("اللعبة", true) + '<p class="note">لم أجد هذه اللعبة.</p></div>');
    const k = kid(), tr = k ? k.track : "t2", ok = (STAGEG[tr] || []).includes(g), stages = Object.keys(STAGEG).filter(t => STAGEG[t].includes(g)).map(trackName).join("، ");
    const go = `#/talaea/games?g=${g}&k=${tr}`;
    return view_(head(x[1], true) + `<h2 class="talat">${x[3]} ${x[1]}</h2><div class="card"><h3>فكرة النشاط</h3><p>${x[2]}</p><p>${axChips((TL.games || {})[g])} <a class="lnk" href="#/talaea/about">ما هذه المحاور؟</a></p><p class="mut">المراحل المناسبة: ${esc(stages || "كل المراحل")}</p></div>
      ${k ? `<p>${ok ? "تُلعب هذه اللعبة داخل مرحلتك" : "هذه اللعبة ليست من ألعاب مرحلتك، لكن يمكنك تجربتها"} <b>${esc(trackName(tr))}</b> وتُسجَّل باسم <b>${esc(k.name)}</b>.</p><p><a class="btn p" href="${go}">▶ ابدأ باسم ${esc(k.name)}</a> <a class="btn" href="#/talaea/games">← ألعاب مرحلتي</a></p>`
      : `<p class="note">أنت زائر: التجربة متاحة بلا حفظ لتقدمك. لإضافة ملف باسمك أو باسم طفلك (فيُحفظ تقدمه ومرحلته) <a href="#/talaea?all=1">سجّل ملفًا</a>.</p><p><a class="btn p" href="${go}">▶ جرّب الآن (تجربة)</a> <a class="btn" href="#/talaea/games">← الألعاب</a></p>`}</div>`); };
  // مركز الألعاب (٢٩ نوفمبر): قائمة واحدة مرتبة في مجموعات بدل شبكة مسطحة من ٢٢ بطاقة متشابهة الأسماء
  const GGROUPS = [["🎒 مواقف واختيارات", ["haqiba"]], ["🏁 مسابقات سريعة", ["daily", "race", "quiz", "tf"]], ["📖 القرآن الكريم", ["ayah", "order", "tartib", "sura", "gharib", "haraka", "word"]], ["📜 الحديث والأذكار والتجويد", ["hadith", "rawi", "adhkar", "nazm"]], ["🔤 اللغة العربية", ["harakat", "jarr"]], ["🧠 ذكاء وتسلية", ["story", "lughz", "memory", "ws"]], ["✏️ من دروس المنهج", ["exer"]]];
  const gamesHtml = (only, ax) => { const all = allG().filter(x => (!only || only.includes(x[0])) && (!ax || ((TL.games || {})[x[0]] || []).includes(ax))), used = new Set(), card = ([g, n, d, ic]) => `<a class="talac game" href="#/talaea/games?info=${g}"><i aria-hidden="true">${ic}</i><b>${n}</b><span>${d}</span><em class="axr">${axChips((TL.games || {})[g])}</em></a>`;
    const secs = GGROUPS.map(([t, ids]) => { const L = ids.map(id => all.find(x => x[0] === id)).filter(Boolean); L.forEach(x => used.add(x[0])); return L.length ? `<h4 class="tgh">${t}</h4><div class="talag tgames">${L.map(card).join("")}</div>` : ""; }).join("");
    const rest = all.filter(x => !used.has(x[0])); return secs + (rest.length ? `<h4 class="tgh">🎲 ألعاب أخرى</h4><div class="talag tgames">${rest.map(card).join("")}</div>` : ""); };
  const GAMES = [["ayah", "أكمل الآية", "اختر الكلمة التي تُكمل الآية من سور جزء عمّ", "📖"], ["order", "رتّب آيات السورة", "اختر سورة ثم رتّب آياتها كما في المصحف", "🔢"], ["tf", "صح أم خطأ؟", "ميّز المعلومة الصحيحة من الخاطئة مع الشرح", "✅"], ["memory", "ذاكرة الحروف", "اقلب البطاقات وطابق الحروف المتشابهة", "🃏"], ["adhkar", "أذكار المسلم", "اختر الذكر المناسب لكل موقف من يومك", "🤲"], ["quiz", "مسابقة المعرفة", "أسئلة في العقيدة والسيرة والقرآن تناسب مرحلتك", "🏆"], ["ws", "البحث عن الكلمات", "ابحث عن كلمات مخبأة في شبكة الحروف", "🔍"], ["harakat", "حروف وحركات", "التأسيس اللغوي: اقرأ الحرف بحركته واختر الصحيح", "🔤"], ["word", "ركّب الكلمة", "رتّب حروف كلمة من القرآن الكريم", "🔡"]];
  // لوحة ترحيب مرسومة بألوان عصرية (طلب المدير، ٢١ نوفمبر): سماء الفجر، والهلال والنجوم، والكتاب المفتوح، والمسجد
  const HERO = `<div class="talahero" aria-hidden="true"><svg viewBox="0 0 800 220" preserveAspectRatio="xMidYMid slice" role="presentation"><defs>
    <linearGradient id="thsky" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5b2ee5"/><stop offset=".55" stop-color="#3a86ff"/><stop offset="1" stop-color="#22d3ee"/></linearGradient>
    <linearGradient id="thbook" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#ffe8a3"/></linearGradient>
    <radialGradient id="thsun" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffd166"/><stop offset="1" stop-color="#ffd166" stop-opacity="0"/></radialGradient></defs>
    <rect width="800" height="220" fill="url(#thsky)"/><circle cx="650" cy="230" r="170" fill="url(#thsun)" opacity=".75"/>
    <g fill="#fff"><circle cx="90" cy="40" r="2.5" class="tw"/><circle cx="160" cy="80" r="1.8" class="tw d1"/><circle cx="250" cy="30" r="2.2" class="tw d2"/><circle cx="340" cy="70" r="1.6" class="tw"/><circle cx="470" cy="28" r="2.4" class="tw d1"/><circle cx="560" cy="60" r="1.7" class="tw d2"/><circle cx="720" cy="36" r="2.2" class="tw"/></g>
    <path d="M118 120a46 46 0 1 0 40-74 36 36 0 1 1-40 74z" fill="#ffe08a"/>
    <g opacity=".95"><path d="M520 220v-62h26v-22a34 34 0 0 1 68 0v22h26v62z" fill="#1e1b4b" opacity=".55"/><rect x="664" y="104" width="12" height="116" fill="#1e1b4b" opacity=".55"/><path d="M664 104l6-18 6 18z" fill="#1e1b4b" opacity=".55"/><path d="M580 112l0-14" stroke="#ffe08a" stroke-width="3"/></g>
    <g transform="translate(300 128)"><path d="M0 70C40 52 80 52 100 64 120 52 160 52 200 70V8C160-8 120-8 100 6 80-8 40-8 0 8z" fill="url(#thbook)" stroke="#f4a261" stroke-width="3"/><path d="M100 6v58" stroke="#f4a261" stroke-width="3"/>
      <path d="M20 22c22-8 48-8 66 0M20 36c22-8 48-8 66 0M114 22c18-8 44-8 66 0M114 36c18-8 44-8 66 0" stroke="#c9a227" stroke-width="2.4" fill="none" stroke-linecap="round"/></g>
    <g class="flt"><circle cx="40" cy="180" r="14" fill="#ff6b6b" opacity=".85"/><rect x="740" y="150" width="24" height="24" rx="6" fill="#06d6a0" opacity=".85" transform="rotate(18 752 162)"/><path d="M230 170l10-18 10 18z" fill="#ffd166"/></g></svg>
    <div class="talahero-t"><b>أهلًا بك يا بطل!</b><span>تعلّم، والعب، وحلّ الألغاز، واجمع النجوم ⭐</span></div></div>`;
  const head = (t, back) => `<div class="tala${((kid() || {}).track || (S.talaH || {}).stage || "t2") !== "t4" ? " kids" : ""}${sx() ? " tala-" + sx() : ""}"><div class="talah"><a href="#/talaea" class="talab">🌟 الطلائع</a>${kidChip()}<a class="tkid" href="#/talaea/about">ما الطلائع؟</a><span class="mut">${t || ""}</span><span class="tstar">⭐ <b id="tstars">${toAr(TKID.st().stars)}</b></span>${(typeof TSFX !== "undefined") ? TSFX.btn() : ""}</div>${back ? `<p><a href="#/talaea">← العودة إلى الطلائع</a></p>` : ""}`;
  // التوجيه بالعمر: إذا اختير ملف طفل لا يظهر له إلا مستواه في المسارات التعليمية والتربوية، إلا إن فتح الوالد كل المستويات من «ركن الوالدين»
  const locked = () => !!(kid() && !st().allst);
  const vis = () => locked() ? D.tracks.filter(t => t[0] === kid().track) : D.tracks;
  const own = k => locked() ? kid().track : k;
  let SEQ = 0; const inT = () => /\/talaea(?![\w-])/.test(location.pathname + location.hash);   // العناوين نظيفة بلا «#»
  async function show(q, sub) {
    // صفحة بطيئة التحميل لا تحل محل صفحة فتحها الطفل بعدها (ق-٥٥)
    const my = ++SEQ, view1 = h => { if (my === SEQ && inT()) return view_(h); };
    if (signed() && KS.pulled !== Auth.user.id) kidsPull().then(ch => { if (ch && inT() && typeof route === "function") route(); });
    if (q.k && locked() && q.k !== kid().track && /^(track|ladder|manhaj|games)$/.test(sub || "")) q.k = kid().track;
    await load(); await loadBank(); await loadTL(); if (typeof TQY !== "undefined") await TQY.load(); if (typeof TPLAY !== "undefined") TPLAY.font(); SX_ = GEN[q.s] ? q.s : ((kid() || {}).g || "");
    if (sub === "about") return view_(aboutHtml());
    if (sub === "outdoor") return view_(await outdoorHtml(q));
    if (sub === "games" && q.g) return game(q.g, q);
    if (sub === "games" && q.info) return gameInfo(q.info);
    if (sub === "games") { const k = kid(), mine = k && !q.all ? STAGEG[k.track] : null, AXQ = TL.axes && TL.axes.some(a => a.k === q.ax) ? q.ax : "";
      return view_(head("الألعاب والمسابقات", true) + `<h2 class="talat">🎮 ${mine ? "ألعاب مرحلتك" : "الألعاب والمسابقات"}</h2>` + (mine ? `<p class="mut">ملف <b>${esc(k.name)}</b> • ${esc(trackName(k.track))}. اضغط لعبة لتعرف فكرتها ثم تبدأ داخل مرحلتك وباسمك. <a href="#/talaea/games?all=1">عرض كل الألعاب</a></p>` : k ? '<p class="mut"><a href="#/talaea/games">← ألعاب مرحلتي فقط</a></p>' : '<p class="mut">أنت زائر: اضغط لعبة لتعرف فكرتها وتجربها. <a href="#/talaea?all=1">سجّل ملفًا</a> لتُحفظ مرحلتك وتقدمك.</p>') + ((typeof TPLAY !== "undefined" && TPLAY.streak && TPLAY.streak() >= 2) ? `<p class="talastreak">🔥 مسابقة اليوم: ${toAr(TPLAY.streak())} ${TPLAY.streak() === 2 ? "يومين" : TPLAY.streak() >= 11 ? "يومًا" : "أيام"} متتالية — واصل! 🌟</p>` : "") + axFilter({ cur: AXQ, all: !!q.all }) + (AXQ ? `<p class="mut">${axChips([AXQ])}: ${esc(AXN(AXQ).q || "")} <a href="#/talaea/about">التفاصيل والمصدر</a></p>` : "") + gamesHtml(mine, AXQ) + "</div>"); }
    if (sub === "track") { PLc = await plan(); return track(own(q.k || (kid() || {}).track || (S.talaH || {}).stage || "t1")); }
    if (sub === "ladder") return ladder(q.k || (kid() || {}).track || (S.talaH || {}).stage || "t1", q);
    if (sub === "parents") return parents();
    if (sub === "hifz" && typeof TLQ !== "undefined") return TLQ.view(q, { head, view_, star, kid });
    if (sub === "hadith" && typeof TLHD !== "undefined") return TLHD.view(q, { head, view_, star, kid });
    if (sub === "bidaya" && typeof TLH !== "undefined") return TLH.bidaya(q, { head, view_ });
    if (sub === "liqa" && typeof TLH !== "undefined") return TLH.liqa(q, { head, view_: view1, kid });
    if (sub === "khitta" && typeof TWK !== "undefined") return TWK.view(q, { head, view_: view1, star, kid });
    if (sub === "halaqa" && typeof THQ !== "undefined") return THQ.view(q, { head, view_: view1, star, kid });
    if (sub === "sahifa" && typeof THQ !== "undefined") return THQ.sahifa(q, { head, view_: view1, star, kid });
    if (sub === "qissa" && typeof THQ !== "undefined") return THQ.qissa(q, { head, view_: view1, star, kid });
    if (sub === "ikhtibar" && typeof THQ !== "undefined") return THQ.ikhtibar(q, { head, view_: view1, star, kid });
    if (sub === "shahada" && typeof THQ !== "undefined") return THQ.shahada(q, { head, view_: view1, star, kid });
    if (sub === "rihla" && typeof THQ !== "undefined") return THQ.rihla(q, { head, view_: view1, star, kid });
    if (sub === "qima" && typeof TQY !== "undefined") return TQY.view(q, { head, view_: view1, star, kid });
    if (sub === "manhaj") return manhaj(q.k || (kid() || {}).track || (S.talaH || {}).stage || "t1");
    if (sub === "furqan") return furqan(q);
    if (sub === "mag" && typeof TMAG !== "undefined") return TMAG.view(q, { head, view_, star, kid, sx });
    if (sub === "video" && typeof TVID !== "undefined") return TVID.view(q, { head, view_, kid, sx });
    if (sub === "qasas" && typeof TQS !== "undefined") return TQS.view(q, { head, view_, star, kid, sx, vis, own, st: TKID.st });
    // الواجهة الجديدة (talahome.js، البند ١٦): «القادم لك» وأزرار كبيرة وسؤال اليوم؛ والصفحة الكاملة في «كل محتوى القسم» (?all=1)
    if (!sub && !q.all && !q.s && typeof TLH !== "undefined") return TLH.home(q, { head, view_: view1, kid });
    const sg = GEN[q.s] ? q.s : (q.s === "all" ? "" : ((kid() || {}).g || "")), sq = sg ? "&s=" + sg : "";
    view_(head(sg ? GEN[sg].n : "تربيةٌ على صحيح الدين، وعلمٌ نافع يبني جيلًا ربانيًّا") + (sg ? "" : HERO) + `<h2 class="talat">${sg ? GEN[sg].ic + " " + GEN[sg].n : "مرحبًا بك في قسم «طلائع الدعوة السلفية»"}</h2><p>${sg ? esc(GEN[sg].d) : "«جيلٌ سلفيٌّ ربانيٌّ متميز»: نتربّى على صحيح الدين عقيدةً وعبادةً وخُلُقًا وسلوكًا، ونتعلّم القرآن والسنة والمعرفة النافعة من كتب مشايخنا."}</p>
      ${regCard()}${kid() ? await daily() : ""}
      <h3>📚 أنشطة وقراءة</h3><div class="talag tgames"><a class="talac game tmcard" href="#/talaea/mag"><i aria-hidden="true">📰</i><b>مجلة «تحت العشرين»</b><span>عدد شهري للشباب والفتيات: توجيهات المشايخ ووصايا السلف وحدث الشهر ومسابقات</span></a><a class="talac game" href="#/talaea/qasas"><i aria-hidden="true">📚</i><b>قصص الأنبياء والصحابة والتابعين</b><span>قصص ممتعة لكل مرحلة، وأسئلة وألعاب ونشاط عملي</span></a><a class="talac game" href="#/talaea/video"><i aria-hidden="true">🎬</i><b>المقاطع المرئية</b><span>قصص وموضوعات علمية في مقاطع مرئية بإخراج يناسب مرحلتك</span></a><a class="talac game" href="#/tamarin"><i aria-hidden="true">✏️</i><b>دفتر تمارين الأساس والبنيان</b><span>تمارين كل درس بحسب مستواك مع إجاباتها</span></a></div>
      <h3>🎮 الألعاب والمسابقات</h3>${gamesHtml()}
      ${intro()}
      ${await manhajHome()}
      ${!locked() || /^t[34]$/.test(kid().track) ? FQ_CARD : ""}
      <div class="talag talagen">${Object.entries(GEN).map(([k, x]) => `<a class="talac gen-${k}${sg === k ? " on" : ""}" href="#/talaea?s=${k}"><i aria-hidden="true">${x.ic}</i><b>${x.n}</b><span>${esc(x.d)}</span></a>`).join("")}</div>
      ${sg ? models(sg) : ""}
      <h3>${locked() ? "مرحلتك" : "اختر مرحلتك"}${sg ? " — " + GEN[sg].n : ""}</h3>${kid() ? "" : '<p class="note">👪 أنشئ ملف طفلك من <a href="#/talaea/parents">ركن الوالدين</a> بعمره، فلا يظهر له إلا المستوى المناسب له.</p>'}<div class="talag">${vis().map(([k, n, a]) => `<a class="talac tk-${k}" href="#/talaea/track?k=${k}${sq}"><b>${esc(n)}</b><span>${esc(a)}</span></a>`).join("")}</div>
      ${await todayCard()}
      <h3>سُلّم القراءة</h3><p class="mut">كتب ومقالات مختارة من المكتبة لكل مرحلة، مرتبة مستويات من الأسهل إلى الأصعب، ولكل قراءة سؤال تأمل ونجوم.</p><div class="talag">${vis().map(([k, n, a]) => `<a class="talac tk-${k}" href="#/talaea/ladder?k=${k}"><i aria-hidden="true">📚</i><b>${esc(n)}</b><span>${esc(a)}</span></a>`).join("")}</div>
      <p><a class="btn" href="#/talaea/parents">👪 ركن الوالدين: المنهجية ومتابعة القراءة</a></p>
      <h3>مكتبة الطلائع</h3><p class="mut">${vis().map(([k, n]) => `<a href="#/talaea/track?k=${k}${sq}">${esc(n)}: ${toAr(autoList(k, sg).length)} مادة</a>`).join(" • ")} — تُضاف تلقائيًّا كل مادة موجّهة لسن ٦–٢٠ من مكتبة الدعوة ومصادر المكتبة.</p>${kidBooks(locked() ? kid().track : "").map(bookCard).join("") || '<div class="note">تُضاف كتب الأطفال وقصصهم هنا قريبًا بإذن الله بعد اختيارها ومراجعتها.</div>'}
      <p class="note">إلى الوالدين: هذا القسم بلا إعلانات ولا روابط خارجية ولا تعليقات أو مراسلة، ونجوم الطفل تُحفظ على هذا الجهاز وحده. نص القرآن الكريم في الألعاب من مصحف المكتبة دون تغيير.</p></div>`);
  }
  // ---------- التسجيل بالاسم والجنس (طلب المدير، ٢١ نوفمبر): نموذج واضح بدل النوافذ المتتابعة، ويُميَّز به القسم واجهةً ومحتوًى وأنشطة ----------
  const AVS = { b: ["🦁", "🦅", "🚀", "🐎", "⚽", "🛡️", "🌟", "🐬"], g: ["🌷", "🦋", "🌸", "🕊️", "🌙", "⭐", "🐚", "🍀"] };
  const ageTrack = age => age <= 8 ? "t1" : age <= 11 ? "t2" : age <= 14 ? "t3" : "t4";
  const regForm = (x = {}) => `<form class="talareg" data-form="talareg"><input type="hidden" name="id" value="${esc(x.id || "")}">
    <label>الاسم<input name="name" required maxlength="20" value="${esc(x.name || "")}" placeholder="اكتب اسمك" autocomplete="off"></label>
    <fieldset class="talasex"><legend>القسم</legend><label class="sx-b"><input type="radio" name="g" value="b"${x.g !== "g" ? " checked" : ""} required><i>🧑‍🎓</i><b>بنين</b></label><label class="sx-g"><input type="radio" name="g" value="g"${x.g === "g" ? " checked" : ""}><i>🌸</i><b>بنات</b></label></fieldset>
    <label>العمر<select name="age">${Array.from({ length: 15 }, (_, i) => i + 6).map(a => `<option value="${a}"${(x.age || 8) === a ? " selected" : ""}>${toAr(a)} سنوات</option>`).join("")}</select></label>
    <fieldset class="talaav"><legend>اختر صورتك</legend><div class="avs" data-avs>${AVS[x.g === "g" ? "g" : "b"].map((a, i) => `<label><input type="radio" name="av" value="${a}"${(x.av ? x.av === a : !i) ? " checked" : ""}><span>${a}</span></label>`).join("")}</div></fieldset>
    <button class="btn p">${x.id ? "حفظ" : "اشترك وابدأ ⭐"}</button></form>`;
  function regCard() { const k = kid();
    if (!k) return `<section class="card talaregc"><h3>🌟 اشترك في الطلائع باسمك</h3><p class="mut">سجّل اسمك وقسمك (بنين أو بنات) وعمرك، فيتغير لك القسم: ألوانه، وقدواتك، وأنشطتك ومسابقاتك المناسبة لك، وبطاقة يومية لا تتكرر.</p>${regForm()}<p class="mut" style="font-size:.85rem">${signed() ? "تُحفظ في حسابك فتتابعها من أي جهاز، ويمكنك إضافة أكثر من ابن وبنت لكل منهم ملفه وتقدمه." : "تُحفظ على هذا الجهاز وحده؛ ولحفظها في حسابك ومتابعة أبنائك من أي جهاز وتلقي تنبيهات دراستهم <a href=\"#/account\">سجّل الدخول</a>."}</p></section>`;
    const others = kids().filter(x => x.id !== k.id), fem = k.g === "g";
    return `<section class="talahi"><span class="av">${esc(k.av || (fem ? "🌸" : "🦁"))}</span><div><b>${fem ? "أهلًا بكِ" : "أهلًا بك"} يا ${esc(k.name)} في ${fem ? "زهرات الطلائع" : "فرسان الطلائع"}</b><small class="mut">${esc((D.tracks.find(t => t[0] === k.track) || [])[1] || "")} • ⭐ ${toAr(TKID.st().stars)}</small></div>
      <div class="row">${others.map(x => `<button class="btn s" data-act="talakid" data-id="${x.id}" title="التبديل إلى ${esc(x.name)}">${esc(x.av || "🙂")} ${esc(x.name)}</button>`).join("")}<button class="btn s" data-act="talakidedit">✎ ملفي</button><button class="btn s" data-act="talakidnew">＋ طفل آخر</button></div></section>`; }
  document.addEventListener("change", e => { const r = e.target; if (r.name !== "g" || !r.closest("[data-form=talareg]")) return; const box = r.closest("form").querySelector("[data-avs]"); if (box) box.innerHTML = AVS[r.value].map((a, i) => `<label><input type="radio" name="av" value="${a}"${!i ? " checked" : ""}><span>${a}</span></label>`).join(""); r.closest("form").classList.toggle("is-g", r.value === "g"); });
  document.addEventListener("submit", e => { const f = e.target.closest("[data-form=talareg]"); if (!f) return; e.preventDefault(); e.stopImmediatePropagation();
    const fd = new FormData(f), name = String(fd.get("name") || "").trim().slice(0, 20); if (!name) return; const g = fd.get("g") === "g" ? "g" : "b", age = +fd.get("age") || 8, id = String(fd.get("id") || "");
    const old = id && kids().find(x => x.id === id), x = Object.assign(old || { id: Date.now().toString(36) }, { name, g, age, track: ageTrack(age), av: String(fd.get("av") || AVS[g][0]), at: Date.now() });
    if (!old) { if (kids().length) { TKID.mig(); (S.talaK = S.talaK || {})[x.id] = { x: {} }; } kids().push(x); } st().cur = x.id; saveS(); if (typeof closeSheet === "function") closeSheet(); if (typeof TSFX !== "undefined") TSFX.done(); location.hash = "#/talaea"; show({}, ""); }, true);
  const view_ = h => { view(h); if (/class="talawin"/.test(h) && (typeof TSFX !== "undefined")) TSFX.done(); };
  function track(k) {
    const t = D.tracks.find(x => x[0] === k) || D.tracks[0], bs = kidBooks(t[0]), sg = sx(), sq = sg ? "&s=" + sg : "";
    view_(head(t[1] + " — " + t[2] + (sg ? " — " + GEN[sg].n : ""), true) + `<nav class="chips">${[["", "المشترك"], ...Object.entries(GEN).map(([k, x]) => [k, x.ic + " " + x.n])].map(([k, l]) => `<a class="chip${sg === k ? " x" : ""}" href="#/talaea/track?k=${t[0]}${k ? "&s=" + k : ""}">${l}</a>`).join("")}</nav><h2 class="talat">${esc(t[1])}${sg ? " — " + GEN[sg].n : ""}</h2><p class="mut">${esc(t[2])}. ويمكن اختيار المستوى الأنسب لمهارة الطفل لا لعمره وحده.</p>
     <p><a class="btn" href="#/tamarin?s=${t[0] === "t1" || t[0] === "t2" ? "asas" : "bunyan"}">✏️ تمارين الأساس والبنيان</a> <a class="btn p" href="#/talaea/manhaj?k=${t[0]}">📘 منهج المرحلة (الأساس ثم البنيان ثم البداية)</a> <a class="btn" href="#/talaea/ladder?k=${t[0]}">📚 سُلّم القراءة لهذه المرحلة</a></p>
     ${t[0] === "t4" || t[0] === "t3" ? FQ_CARD : ""}
     ${stageCard(t[0], sg)}${sg ? models(sg) : ""}
     <h3>🎮 ألعاب تناسب هذه المرحلة</h3><div class="talag">${gamesFor(t[0]).map(([g, n, d, ic]) => `<a class="talac game" href="#/talaea/games?g=${g}&k=${t[0]}${sq}"><i aria-hidden="true">${ic}</i><b>${n}</b><span>${d}</span></a>`).join("")}</div>
     ${sg && t[0] !== "t1" ? (() => { const L = lib.books.filter(b => isArt(b) && !b.hidden && GEN[sg].tp.some(tp => inTopic(b, tp)) && (b.n || 9e9) < (t[0] === "t2" ? 2500 : 6000)).slice(-24).reverse(); return L.length ? `<h3>📰 مقالات ${esc(GEN[sg].n)}</h3><div class="list">${L.map(bookCard).join("")}</div>` : ""; })() : ""}
     ${(() => { const r = ((PLc && PLc.reads) || {})[t[0]] || []; return r.length ? `<h3>📰 مقالات للطلائع</h3><p class="mut">مقالات كُتبت للفتيان أنفسهم: «فتية الإسلام» وكتّاب الناشئة.</p><div class="list">${r.map(id => B(id)).filter(Boolean).slice(0, 30).map(bookCard).join("")}</div>` : ""; })()}
     ${autoBlock(t[0], sg)}
     <h3>كتب وقصص المسار</h3>${bs.map(bookCard).join("") || '<div class="note">لم تُضف كتب لهذا المسار بعد.</div>'}</div>`);
  }
  // ---------- الألعاب ----------
  let G = null;
  async function game(g, q) {
    if (g === "haqiba" && typeof TQY !== "undefined") return TQY.play(q, { head, view_, star, kid });
    if (typeof TPLAY !== "undefined" && TPLAY.has(g)) { const k = q.k || (kid() || {}).track || (S.talaH || {}).stage || "t2", sg = GEN[q.s] ? q.s : ((kid() || {}).g || ""); return TPLAY.run(g, q, { k, head, star, kid: kid(), fresh: freshPick, qz: (QZ[k] || QZ.t2).concat(sg ? QZG[sg] : [], bankQZ(k, sg)) }); }
    if (g === "ayah" || g === "order") {
      const Qs = await quran(), am = Qs.filter(s => s.n >= 78), sn = +q.s || 0, s = am.find(x => x.n === sn);
      if (!s) return view_(head(g === "ayah" ? "أكمل الآية" : "رتّب آيات السورة", true) + `<h2 class="talat">${g === "ayah" ? "أكمل الآية" : "رتّب آيات السورة"}</h2><p>اختر سورة من جزء عمّ:</p><div class="chips">${am.slice().reverse().map(x => `<a class="chip" href="#/talaea/games?g=${g}&s=${x.n}">${esc(x.name.replace(/^سُورَةُ\s*/, ""))}</a>`).join("")}</div></div>`);
      return g === "ayah" ? ayahRound(s, 0, 0) : orderRound(s);
    }
    if (g === "tf") { const fs = freshPick("tf", (D.facts || []).concat(bankTF()), 10); if (!fs.length) return view_(head("صح أم خطأ؟", true) + '<div class="note">تُضاف الأسئلة قريبًا.</div></div>'); G = { fs, i: 0, s: 0 }; return tfRound(); }
    const k = q.k || (kid() || {}).track || (S.talaH || {}).stage || "t2";
    if (g === "adhkar") { const n = k === "t1" ? 6 : 10; G = { list: freshPick("adhkar", ADH, n), i: 0, s: 0, n: k === "t1" ? 2 : 3, k }; return adhkar(k); }
    if (g === "quiz") { const sg = GEN[q.s] ? q.s : ((kid() || {}).g || ""); G = { list: freshPick("quiz:" + k + sg, (QZ[k] || QZ.t2).concat(sg ? QZG[sg] : [], bankQZ(k, sg)), 12), i: 0, s: 0, k }; return quiz(k); }
    if (g === "ws") return wsNew(k === "t1" ? "t2" : k);
    if (g === "memory") return memory(k);
    if (g === "harakat") { G = { i: 0, s: 0 }; return harakat(); }
    if (g === "word") { const Qs = await quran(); const ws = []; Qs.filter(x => x.n >= 93).forEach(x => x.ayat.forEach(a => String(a).split(/\s+/).forEach(w => { const b = w.replace(/[^\u0621-\u064A]/g, ""); if (b.length >= 3 && b.length <= 6 && !/[ٱۜ-ۭ]/.test(w)) ws.push([w, b]); })));
      G = { ws: freshPick("word", ws, 10), i: 0, s: 0 }; return wordRound(); }
    location.hash = "#/talaea";
  }


  // ---------- طلائع الدعوة السلفية: التعريف والأهداف (من مقال «طلائع الدعوة السلفية .. من نحن وماذا نريد؟» لمصطفى دياب، موقع أنا السلفي)
  // وقسمان: البنين والفتيات، لكل منهما قدواته ومهاراته وأنشطته الخاصة فوق المشترك بين القسمين.
  const INTRO_URL = "https://anasalafy.com/ar/44235";
  // ---------- «يومي في الطلائع»: بطاقة يومية لكل طفل مسجل تتجدد كل يوم (وبزر «جديد») دون تكرار ما رآه ----------
  // الأدعية بنصوصها الثابتة ومصادرها؛ والقصص من مقالات المكتبة وتراجم «سير أعلام النبلاء» (tools/tala-stories.py)
  const DUA = [["قبل المذاكرة", "رَبِّ زِدْنِي عِلْمًا", "طه: ١١٤"], ["دعاء جامع", "رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ", "البقرة: ٢٠١، وكان أكثر دعاء النبي ﷺ (متفق عليه)"], ["للوالدين", "رَبِّ اغْفِرْ لِي وَلِوَالِدَيَّ", "نوح: ٢٨"],
    ["للثبات على الصلاة", "رَبِّ اجْعَلْنِي مُقِيمَ الصَّلَاةِ وَمِنْ ذُرِّيَّتِي رَبَّنَا وَتَقَبَّلْ دُعَاءِ", "إبراهيم: ٤٠"], ["بعد صلاة الفجر", "اللهم إني أسألك علمًا نافعًا، ورزقًا طيبًا، وعملًا متقبلًا", "ابن ماجه"], ["الثبات", "يا مقلب القلوب ثبت قلبي على دينك", "الترمذي"],
    ["دبر كل صلاة", "اللهم أعني على ذكرك وشكرك وحسن عبادتك", "أبو داود والنسائي"], ["كلمتان حبيبتان إلى الرحمن", "سبحان الله وبحمده، سبحان الله العظيم", "متفق عليه"], ["كنز من كنوز الجنة", "لا حول ولا قوة إلا بالله", "متفق عليه"],
    ["في الصباح والمساء", "بسم الله الذي لا يضر مع اسمه شيء في الأرض ولا في السماء وهو السميع العليم (ثلاثًا)", "أبو داود والترمذي"], ["في الصباح والمساء", "رضيت بالله ربًّا، وبالإسلام دينًا، وبمحمد ﷺ نبيًّا", "أبو داود والترمذي"],
    ["العافية", "اللهم إني أسألك العفو والعافية في الدنيا والآخرة", "أبو داود وابن ماجه"], ["عند ركوب السيارة", "سُبْحَانَ الَّذِي سَخَّرَ لَنَا هَذَا وَمَا كُنَّا لَهُ مُقْرِنِينَ وَإِنَّا إِلَى رَبِّنَا لَمُنْقَلِبُونَ", "الزخرف: ١٣-١٤، ومسلم"],
    ["عند لبس الثوب", "الحمد لله الذي كساني هذا ورزقنيه من غير حول مني ولا قوة", "أبو داود والترمذي"], ["الاستغفار", "أستغفر الله وأتوب إليه", "متفق عليه (كان النبي ﷺ يقولها أكثر من سبعين مرة في اليوم)"]];
  const DACT = {
    t1: [["🤲", "دعاء اليوم", "يحفظ دعاء اليوم ويقوله لأمه وأبيه"], ["🧸", "أرتّب ألعابي", "يرتب ألعابه بعد اللعب بنفسه"], ["😊", "أبتسم وأسلّم", "يقول «السلام عليكم» لكل من في البيت"], ["🍎", "آكل بيميني", "يأكل بيمينه ويسمّي الله"], ["📖", "آية اليوم", "يسمع آية قصيرة ويرددها ثلاث مرات"], ["🎁", "أشارك إخوتي", "يعطي أخاه أو صديقه من حلواه أو لعبته"], ["🛏️", "ذكر النوم", "يقول «باسمك اللهم أموت وأحيا» قبل النوم"], ["🙏", "شكرًا يا أمي", "يشكر أمه ويقبّل يدها"]],
    t2: [["🕌", "صلاة في وقتها", "يصلي صلاة اليوم في أول وقتها"], ["📚", "صفحة من كتاب", "يقرأ صفحة من كتاب الطلائع ويحكي فائدتها"], ["🤝", "مساعدة في البيت", "يساعد في عمل منزلي دون أن يُطلب منه"], ["📖", "مراجعة الحفظ", "يراجع سورة حفظها ويسمّعها"], ["💧", "وضوء صحيح", "يتوضأ كما علّمه النبي ﷺ ويعدّ أعضاءه"], ["🧓", "صلة الرحم", "يتصل بجده أو جدته ويسأل عنهما"], ["✍️", "كلمة جديدة", "يتعلم كلمة قرآنية ومعناها من لعبة «معنى الكلمة»"], ["🌙", "أذكار المساء", "يقرأ أذكار المساء مع والده"], ["💰", "صدقة صغيرة", "يتصدق بشيء ولو قليل"]],
    t3: [["🕌", "الفجر في وقتها", "يستيقظ لصلاة الفجر بنفسه"], ["📜", "حديث اليوم", "يقرأ حديثًا من الأربعين ويكتب فائدة منه"], ["🧑‍🎓", "شخصية اليوم", "يقرأ قصة شخصية اليوم ويحكيها لأسرته"], ["📖", "ورد القرآن", "يقرأ صفحتين من القرآن بتدبر"], ["🤝", "عون لوالديه", "يقضي حاجة لوالديه قبل أن يطلباها"], ["📵", "ساعة بلا شاشة", "يقضي ساعة في قراءة أو رياضة بدل الشاشة"], ["🗒️", "محاسبة الليل", "يسأل نفسه قبل النوم: ماذا فعلت اليوم لله؟"], ["🎯", "هدف اليوم", "يكتب هدفًا صغيرًا لليوم ويحققه"], ["🌿", "سنة اليوم", "يحيي سنة: السواك أو ركعتي الضحى أو التبكير"]],
    t4: [["🕌", "الصلوات في المسجد", "يحافظ على الصلوات في جماعة"], ["📖", "الورد اليومي", "جزء أو نصف جزء مع مراجعة المحفوظ"], ["🧠", "مسألة علمية", "يتعلم مسألة من «المنة» أو المسار العلمي ويكتبها"], ["🧑‍🎓", "سيرة ملهمة", "يقرأ ترجمة شخصية اليوم ويستخرج صفة يقتدي بها"], ["🤝", "خدمة لغيره", "يخدم أهله أو جيرانه أو مسجده خدمة نافعة"], ["📵", "صيام عن الشاشة", "ساعتان بلا هاتف في قراءة أو حفظ"], ["🗒️", "محاسبة النفس", "يحاسب نفسه قبل النوم في الصلاة واللسان والوقت"], ["💬", "كلمة طيبة", "ينصح صديقًا برفق أو يدعو لخير"], ["🌙", "قيام الليل", "ركعتان قبل النوم أو في آخر الليل"]]
  };
  const today_ = () => { const d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); };
  const sd = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  let STO = null; const stories = async () => STO || (STO = await fetch("data/tala-stories.json").then(r => r.json()).catch(() => ({ items: [], figs: [] })));
  // يختار من القائمة ما لم يره الطفل بعد (ثم يعيد الدورة إذا رأى الكل)، بترتيب ثابت ليومه
  const fresh = (list, seen, rnd, n) => { const un = list.filter(x => !seen.includes(x.key)), pool = un.length >= n ? un : list; const a = pool.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, n); };
  async function daily() {
    const kd = kid(); if (!kd) return `<section class="tdaily"><div class="tdhead"><h3>☀️ بطاقة يومية لطفلك</h3></div><p>سجّل اسم طفلك وعمره في <a href="#/talaea/parents">ركن الوالدين</a>، فتتجدد له كل يوم: دعاء اليوم، وقصة شخصية إسلامية ملهمة (وللبنات الصحابيات والنساء الملهمات)، وأسئلة جديدة لم يجبها، وأنشطة يومية بنجومها.</p></section>`;
    const T = st(), day = today_(), nk = (T.dn = T.dn || {})[kd.id + day] || 0, rnd = sd(kd.id + day + ":" + nk), sv = (T.seen = T.seen || {})[kd.id] = T.seen[kd.id] || { d: [], s: [], a: [] };
    const k = kd.track || "t2", g = kd.g || "", S_ = await stories();
    const du = fresh(DUA.concat(ADH.map(x => [x[0], x[1], x[2]])).map((x, i) => ({ x, key: "d" + i })), sv.d, rnd, 1)[0];
    const pool = (S_.items || []).filter(x => x.st.includes(k) && (g === "g" ? true : x.g !== "g")).map(x => ({ x, key: x.id, kind: "a" })).concat(k === "t1" ? [] : (S_.figs || []).filter(x => g === "g" ? x.g === "g" || ["أبو بكر الصديق", "عمر بن عبد العزيز", "أنس بن مالك"].includes(x.who) : x.g !== "g").map(x => ({ x, key: x.who, kind: "f" })));
    // للطالبات: قصص الصحابيات والنساء الملهمات أولًا ما بقي منها ما لم تره، ثم غيرها
    const femL = pool.filter(x => x.x.g === "g"), unF = femL.filter(x => !sv.s.includes(x.key));
    const sto = fresh(g === "g" && unF.length ? femL : pool, sv.s, rnd, 1)[0];
    const acts = fresh((DACT[k] || DACT.t2).map((x, i) => ({ x, key: k + i })), sv.a, rnd, 2), A = T.act = T.act || {};
    // تسجيل ما عُرض اليوم حتى لا يتكرر في الأيام التالية
    const mark = (arr, key) => { if (key && !arr.includes(key)) { arr.push(key); if (arr.length > 400) arr.shift(); } };
    if ((T.dshown || {})[kd.id] !== day + nk) { (T.dshown = T.dshown || {})[kd.id] = day + nk; mark(sv.d, du && du.key); mark(sv.s, sto && sto.key); acts.forEach(a => mark(sv.a, a.key)); saveS(); }
    const name = esc(kd.name), fem = g === "g";
    const storyHtml = !sto ? "" : sto.kind === "a" ? `<div class="tdcard tdstory"><b>📖 قصة اليوم: ${esc(sto.x.t)}</b><p>${esc(sto.x.ex)}</p><a class="btn s p" href="#/book/${esc(sto.x.b || sto.x.id)}/${sto.x.p || 1}">${fem ? "اقرئي" : "اقرأ"} القصة كاملة</a></div>`
      : `<div class="tdcard tdstory"><b>🌟 ${fem ? "شخصية ملهمة" : "شخصية ملهمة"}: ${esc(sto.x.who)}</b><p>${esc(sto.x.ex)}</p><p class="mut">من «سير أعلام النبلاء» للذهبي، ${esc(sto.x.pl)}</p><a class="btn s p" href="#/book/${esc(sto.x.b)}/${sto.x.p}">${fem ? "اقرئي" : "اقرأ"} الترجمة</a></div>`;
    return `<section class="tdaily"><div class="tdhead"><h3>☀️ يومك يا ${name}</h3><span class="mut">${esc(new Date().toLocaleDateString("ar-EG", { weekday: "long", day: "numeric", month: "long" }))}</span><button class="btn s" data-act="tdnew" title="بطاقة جديدة">🔄 جديد</button></div>
      <div class="tdgrid">${du ? `<div class="tdcard tddua"><b>🤲 دعاء اليوم — ${esc(du.x[0])}</b><p class="tdtxt">${esc(du.x[1])}</p><small class="mut">${esc(du.x[2])}</small><button class="btn s" data-act="tdsay" data-t="${esc(du.x[1])}">🔊 استمع</button></div>` : ""}
      ${storyHtml}
      <div class="tdcard"><b>🎯 أسئلة اليوم</b><p>خمسة أسئلة جديدة لك وحدك من القرآن والحديث واللغة، لم تجبها من قبل.</p><a class="btn s p" href="#/talaea/games?g=mine&k=${k}">ابدأ الأسئلة ⭐</a></div>
      <div class="tdcard"><b>✅ نشاط اليوم</b>${acts.map((a, i) => { const key = "d:" + day + ":" + kd.id + ":" + a.key, on = !!A[key]; return `<label class="talaa${on ? " on" : ""}"><input type="checkbox" data-act="tdact" data-key="${esc(key)}"${on ? " checked" : ""}><i>${a.x[0]}</i><b>${esc(a.x[1])}</b><span>${esc(a.x[2])}</span></label>`; }).join("")}</div></div></section>`;
  }
  document.addEventListener("click", e => { const el = e.target.closest("[data-act]"); if (!el) return; const a = el.dataset.act;
    if (a === "tdnew") { const kd = kid(); if (!kd) return; const T = st(), k = kd.id + today_(); T.dn = T.dn || {}; T.dn[k] = (T.dn[k] || 0) + 1; saveS(); show({}, ""); }
    else if (a === "tdsay") { if (typeof TSFX !== "undefined" && TSFX.speak) TSFX.speak(el.dataset.t, { force: 1 }); else try { const u = new SpeechSynthesisUtterance(el.dataset.t); u.lang = "ar-SA"; u.rate = .8; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (x) { } } });
  document.addEventListener("change", e => { const el = e.target.closest("[data-act=tdact]"); if (!el) return; const A = TKID.st().act = TKID.st().act || {}; if (el.checked) { A[el.dataset.key] = 1; star(2); } else delete A[el.dataset.key]; saveS(); el.closest(".talaa").classList.toggle("on", el.checked); });
  const intro = () => `<details class="card talaintro"><summary><b>🌟 طلائع الدعوة السلفية .. من نحن وماذا نريد؟</b></summary>
    <p>«الدعوة السلفية تحت العشرين وقبل سن الجامعة»: اقتداءً باهتمام النبي ﷺ بهذا السن، «وأن منهم مَن قاد الجيوش كأسامة بن زيد، ومنهم مَن صار عالمًا بل بحرًا في العلم مثل عبد الله بن عباس، أو معلِّمًا للقرآن مثل عبد الله بن مسعود، ومنهم مَن كان عابدًا كعبد الله بن عمر، ومنهم مَن كان خادمًا لدين الله وللرسول ﷺ كأنس بن مالك وزيد بن ثابت».</p>
    <p><b>الهدف:</b> «إعداد جيل سلفي رباني متميز يعمل على إصلاح عقيدة الشباب الناشئ وعبادتهم وأخلاقهم وسلوكهم ومعاملاتهم».</p>
    <div class="talask">${[["جيل", "لإصلاح كل الشباب الناشئ في كل مكان"], ["سلفي", "باتباع أثر النبي ﷺ وأصحابه الكرام، وذلك هو الهدى"], ["رباني", "«مَن أصلح ما بينه وبين ربه أصلح الله له ما بينه وبين خلقه»، يبتغي بعمله رضا الله"], ["متميز", "بالتفوق والإبداع والابتكار والتقدم في علوم الدين والدنيا، كما كان ابن عباس صغير السن كبير العقل"]].map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join("")}</div>
    <p><b>وسائل الطلائع:</b> «اللقاء الشهري، ونشرة تحت العشرين، والمجلات، والصوتيات، والرحلات، والأيام الإسلامية، والمسابقات، ودراسة الكتب الشرعية المبسَّطة التي أُعدَّت خصيصًا لهذا القطاع… وغير ذلك من الأنشطة السلسة المرحة اللطيفة».</p>
</details>`;
  const GEN = {
    b: { n: "طلائع البنين", ic: "🧑‍🎓", d: "قدوتنا الصحابة الشباب: قادة وعلماء ومعلمون وعبّاد وخدام لدين الله",
      m: [["أسامة بن زيد", "قاد جيش المسلمين وهو شاب في حياة النبي ﷺ"], ["عبد الله بن عباس", "حبر الأمة وترجمان القرآن، دعا له النبي ﷺ بالفقه في الدين"], ["عبد الله بن مسعود", "معلّم القرآن، أخذ من فيِّ النبي ﷺ بضعًا وسبعين سورة"], ["عبد الله بن عمر", "العابد المتبع لأثر النبي ﷺ"], ["أنس بن مالك", "خدم النبي ﷺ عشر سنين من صغره"], ["زيد بن ثابت", "كاتب الوحي، وجامع القرآن في عهد أبي بكر"], ["علي بن أبي طالب", "أول من أسلم من الصبيان"], ["معاذ بن جبل", "أعلم الأمة بالحلال والحرام"]],
      sk: { t1: [["قدوة", "حب المسجد وصحبة الأب إلى الصلاة"]], t2: [["عبادة", "صلاة الجماعة في المسجد"], ["قوة", "الرياضة النافعة: السباحة والرماية والجري"]], t3: [["رجولة", "تحمل المسؤولية وخدمة الأسرة والمسجد"]], t4: [["دعوة", "الدعوة بين الأقران والرفقة الصالحة"], ["قيادة", "تنظيم نشاط أو مسابقة لأصدقائه"]] },
      act: { t1: [["🕌", "رفيق أبي إلى المسجد", "يرافق والده إلى صلاة الجمعة ويجلس بأدب"]], t2: [["🕌", "صلاتي في المسجد", "يصلي فرضًا يوميًا على الأقل في المسجد مع الجماعة"], ["🏊", "رياضة الأسبوع", "سباحة أو جري أو لعب جماعي نافع"]], t3: [["🧹", "خادم بيت الله", "يرتب المصاحف أو يعين في نظافة المسجد مرة في الأسبوع"], ["🏆", "مسابقة الحفظ", "يشارك في مسابقة حفظ في المسجد أو مع إخوانه"]], t4: [["📣", "ادعُ صديقًا", "يدعو صديقًا إلى درس أو صلاة أو خير"], ["🗓️", "اللقاء الأسبوعي", "يحضر درسًا أسبوعيًا ويلخص فائدة منه"]] },
      tp: ["at9", "st7"] },
    g: { n: "طلائع الفتيات", ic: "🌸", d: "قدوتنا الصحابيات: علم وحياء وإيمان وبذل وخدمة لدين الله",
      m: [["عائشة أم المؤمنين", "من أعلم الأمة، روت عن النبي ﷺ حديثًا كثيرًا وعلّمت الصحابة"], ["خديجة بنت خويلد", "أول من آمن بالنبي ﷺ، وواسته بمالها"], ["فاطمة بنت رسول الله ﷺ", "سيدة نساء أهل الجنة"], ["أسماء بنت أبي بكر", "ذات النطاقين، حملت الطعام إلى الغار في الهجرة"], ["أم سليم بنت ملحان", "قدّمت ابنها أنسًا لخدمة النبي ﷺ"], ["نسيبة بنت كعب (أم عمارة)", "ثبتت تدافع عن النبي ﷺ يوم أحد"], ["الشفاء بنت عبد الله", "علّمت الكتابة لأم المؤمنين حفصة"], ["حفصة بنت عمر", "أم المؤمنين، حُفظت عندها صحف القرآن"]],
      sk: { t1: [["أدب", "الحياء والأدب وحسن الكلام"]], t2: [["حياء", "اللباس الساتر وحب الحياء"], ["بر", "بر الأم ومعاونتها"]], t3: [["عفاف", "الحجاب وفضله، والاستعداد لأحكام البلوغ"], ["مهارة", "مهارات البيت والتدبير والإتقان"]], t4: [["فقه", "فقه المرأة المسلمة في الطهارة والصلاة والصيام"], ["دعوة", "الدعوة بين الصديقات بالحكمة"]] },
      act: { t1: [["🍽️", "عون أمي", "تساعد أمها في ترتيب المائدة يوميًا"]], t2: [["📿", "أذكار الصباح والمساء", "تحافظ عليها أسبوعًا كاملًا"], ["🍪", "مهارة البيت", "تتعلم مع أمها عملًا منزليًّا جديدًا"]], t3: [["📖", "صحابية الأسبوع", "تقرأ سيرة صحابية وتلخص ما تعلمته منها"], ["🧵", "مشروع يدوي", "خياطة أو تطريز أو تنسيق تعرضه على أسرتها"]], t4: [["🎓", "درس نسائي", "تحضر درسًا نسائيًا وتكتب فائدة منه"], ["📄", "مطوية دعوية", "تصمم مطوية نافعة تهديها لصديقاتها"]] },
      tp: ["at8", "st28", "st59"] }
  };
  let SX_ = ""; const sx = () => SX_; // قسم البنين/الفتيات الحالي: من معامل الصفحة s، وإلا من ملف الطفل
  const models = s => GEN[s] ? `<h3>${GEN[s].ic} قدواتنا</h3><div class="talask">${GEN[s].m.map(([n, d]) => `<div><b>${esc(n)}</b><span>${esc(d)}</span></div>`).join("")}</div>` : "";

  // ---------- الإلحاق التلقائي بالطلائع: كل كتاب أو مقال أو بحث يُرفع أو يُستورد ويناسب سن ٦–٢٠ يظهر في مرحلته فورًا ----------
  // من مكتبة الدعوة ومصادر المكتبة الرئيسية؛ بالقسم («فتية الإسلام»، «شبابنا»…) أو كاتب الطلائع (مصطفى دياب) أو العنوان الموجّه للصغار والطلاب والفتيات،
  // أو بوسم الإدارة tala:tN عند الرفع. تُستبعد الفتاوى وما في قائمة الاستبعاد (D.planHide من «إدارة الطلائع»)، وما كُتب للآباء يبقى في ركن الوالدين.
  const KID_RX = /للأطفال|للصغار|يا صغيري|طفلي الصغير|حكاية|قصة للأطفال|قصص للأطفال/, TEEN_RX = /فتية|الفتيان|الناشئ|أعلام في زمن الصبا|(^|\s)(الطلاب|طلاب المدارس|الطالب|يا طالب)(\s|$|[.!؟،])|الامتحان|المذاكرة|الثانوية|الإجازة الصيفية|تحت العشرين|الطلائع|المراهق|يا بني|يا بنيّ/,
    YOUTH_RX = /الشباب|شبابنا|يا شباب|أيها الشاب|شاب /, GIRL_RX = /^(إلى|رسالة إلى|يا)\s*(أختي|الفتاة|فتاة|بنتي|ابنتي|الفتيات)|أختي (الفتاة|المسلمة|الحبيبة|الصغيرة)|للفتيات|يا فتاة/, ADULT_RX = /قانون|الزنا|حزب|انتخاب|البرلمان|التكفير|النسوية|بيان|تطالب|محاكمة|الحراك|جرائم|الشذوذ|الطلاق|الزواج العرفي|غزة رمز/, PARENT_RX = /تربية|الآباء|الوالدين|الأم |أولادنا|أبنائنا|المربي|معلم/;
  function autoTala(b) {
    if (!b || b.hidden || (D.planHide || []).includes(b.id) || kindOf(b) === "fatwa" || kindOf(b) === "statement" || bc(b) === "turath") return null;
    const tg = (b.tags || []).filter(t => /^tala:t\d$/.test(t)).map(t => t.slice(5)); if (tg.length) return { k: tg, g: (b.tags || []).includes("tala:g") ? "g" : (b.tags || []).includes("tala:b") ? "b" : "" };
    const t = b.title || "", tp = b.topicId, girl = GIRL_RX.test(t) || (b.tags || []).includes("tala:g");
    if (ADULT_RX.test(t)) return null;
    if ((PARENT_RX.test(t) && !TEEN_RX.test(t)) || /إلى (معلمي|الآباء|الأمهات|المربين|أولياء|الوالدين)|المربي|تربية (الأبناء|الأولاد|الطفل)/.test(t)) return null;
    let k = null;
    if (tp === "st7") k = ["t3", "t4"]; else if (tp === "at9") k = ["t4"];
    else if (KID_RX.test(t)) k = ["t1", "t2"]; else if (TEEN_RX.test(t)) k = ["t3", "t4"]; else if (YOUTH_RX.test(t) || girl) k = ["t4"];
    else if (b.authorId === "w5" && tp !== "at8" && tp !== "at10") k = ["t3", "t4"];
    return k ? { k, g: girl ? "g" : "" } : null;
  }
  const autoList = (k, sg) => lib.books.filter(b => { const r = autoTala(b); return r && r.k.includes(k) && (!r.g || !sg || r.g === sg); }).filter(b => !VOL2(b)).sort((a, b) => (b.date || b.added || "").localeCompare(a.date || a.added || ""));
  const autoBlock = (k, sg) => { const L = autoList(k, sg); if (!L.length) return ""; const bk = L.filter(b => kindOf(b) === "book"), ar = L.filter(b => kindOf(b) !== "book");
    return `<h3>📚 من مكتبة الدعوة للطلائع <span class="mut">(${toAr(L.length)})</span></h3><p class="mut">كتب ومقالات وبحوث موجّهة لهذه السن، تُضاف هنا تلقائيًّا كلما رُفعت أو استُوردت.</p>${bk.map(bookCard).join("")}<div class="list">${ar.slice(0, 40).map(bookCard).join("")}</div>${ar.length > 40 ? `<details><summary>المزيد (${toAr(ar.length - 40)})</summary><div class="list">${ar.slice(40).map(bookCard).join("")}</div></details>` : ""}`; };
  // ---------- ملف كل مرحلة عمرية: المهارات المستهدفة، والأنشطة الأسبوعية، والألعاب المناسبة بصعوبتها، والكتب ----------
  // الألعاب على أنماط مواقع الألعاب التعليمية الكبرى (المطابقة، البحث عن الكلمات، المسابقات، الترتيب، الذاكرة) بمحتوى شرعي موثق.
  const STG = {
    t1: { g: ["harakat", "memory", "adhkar", "ayah", "quiz"], lv: 1,
      sk: [["إيماني", "معرفة الله الخالق وحبه، وأركان الإسلام بأسمائها"], ["قرآني", "حفظ قصار السور (الفاتحة والإخلاص والمعوذتين) بالتلقين"], ["لغوي", "تمييز الحروف والحركات الثلاث"], ["أخلاقي", "السلام والصدق وشكر النعمة وطاعة الوالدين"], ["حياتي", "أذكار الطعام والنوم والخلاء، والنظافة"]],
      act: [["📖", "سورة الأسبوع", "يحفظ مع والده سورة قصيرة، ويسمّعها يوم الجمعة"], ["🍽️", "ذكر الطعام", "يقول «بسم الله» قبل الأكل و«الحمد لله» بعده كل يوم"], ["🌙", "قصة نبي قبل النوم", "يقرأ الوالد قصة من «قصص الأنبياء» ويسأل: ماذا تعلمنا؟"], ["🎨", "ارسم ما تعلمت", "يرسم مشهدًا من القصة (بلا ذوات أرواح)"], ["🤝", "أفشِ السلام", "يلقي السلام على أهل البيت عند الدخول"], ["🧹", "يد المساعدة", "يرتب ألعابه وغرفته مرة يوميًا"]] },
    t2: { g: ["word", "ws", "ayah", "order", "adhkar", "tf", "quiz", "memory"], lv: 2,
      sk: [["إيماني", "أركان الإيمان الستة، ومحبة النبي ﷺ"], ["قرآني", "حفظ جزء عمّ متدرجًا، وفهم معاني الكلمات"], ["لغوي", "القراءة الجهرية الصحيحة والإملاء"], ["أخلاقي", "الأمانة والرحمة وبر الوالدين"], ["معرفي", "قصص الأنبياء والسيرة النبوية الميسرة"], ["حياتي", "الصلاة في وقتها، والوضوء الصحيح"]],
      act: [["📖", "خمس آيات", "يحفظ خمس آيات من جزء عمّ ويكتب كلمة جديدة تعلّمها"], ["⏰", "صلاتي في وقتها", "يحافظ على الصلوات الخمس في أوقاتها أسبوعًا كاملًا"], ["📚", "عشر دقائق قراءة", "يقرأ يوميًا من سُلّم القراءة"], ["✍️", "جملة جميلة", "يكتب جملة يصف بها نعمة من نعم الله"], ["💝", "صدقة صغيرة", "يتصدق من مصروفه ولو بالقليل"], ["🏠", "برّ اليوم", "يخدم والديه بعمل يختاره كل يوم"]] },
    t3: { g: ["ws", "order", "ayah", "tf", "quiz", "word"], lv: 3,
      sk: [["إيماني", "التوحيد وأقسامه بعبارة ميسرة (الأصول الثلاثة)"], ["قرآني", "التجويد العملي (تحفة الأطفال) وتدبر القصار"], ["لغوي", "مبادئ النحو (الآجرومية) والإعراب"], ["أخلاقي", "الحياء والصبر وحفظ اللسان"], ["معرفي", "تراجم الصحابة والسلف، والسيرة"], ["حياتي", "تنظيم الوقت والرياضة والقراءة الحرة"]],
      act: [["📜", "حديث الأسبوع", "يحفظ حديثًا من الأربعين النووية ويشرحه بأسلوبه"], ["🧑‍🎓", "صحابي الأسبوع", "يقرأ ترجمة صحابي ويلخصها في خمسة أسطر", "b"], ["📚", "عشرون دقيقة", "يقرأ يوميًا من كتب مرحلته"], ["🔤", "أعرب جملة", "يعرب جملة قصيرة من القرآن أو الحديث بعد درس الآجرومية"], ["🤲", "مشروع خير", "يشارك في عمل خيري مع الأسرة أو المسجد"], ["⚽", "قوة المؤمن", "يمارس رياضة ثلاث مرات في الأسبوع"]] },
    t4: { g: ["quiz", "tf", "order", "ws", "ayah"], lv: 4,
      sk: [["إيماني", "العقيدة الصحيحة بأدلتها (الواسطية وكتاب التوحيد)"], ["قرآني", "ورد يومي وتفسير ميسر ومراجعة المحفوظ"], ["لغوي", "الكتابة والخطابة والنحو المتوسط"], ["منهجي", "مبادئ أصول الفقه، والرد على الشبهات المعاصرة"], ["أخلاقي", "علو الهمة وتحمّل المسؤولية والعمل التطوعي"], ["حياتي", "مهارات الحاسوب والبحث العلمي وإدارة الوقت"]],
      act: [["📖", "وردي اليومي", "جزء أو نصف جزء يوميًا مع مراجعة المحفوظ"], ["🎯", "مساري العلمي", "يسير في مستوى مبتدئ من «المسارات العلمية» بخطة وتذكير"], ["📝", "مقالة قصيرة", "يكتب مقالة في موضوع قرأه ويعرضها على والده"], ["🧭", "نقاش أسري", "يناقش والده في شبهة معاصرة وجوابها من كتاب «الإلحاد للمبتدئين»"], ["🤝", "تطوع", "ساعتان أسبوعيًا في خدمة نافعة"], ["💻", "مهارة جديدة", "يتعلم مهارة (خط، حاسوب، لغة) ويعرض ما أنجز"]] }
  };
  const actKey = (k, i) => "w" + Math.floor(Date.now() / 6048e5) + ":" + k + ":" + (sx() || "") + ":" + i;
  // بنك أنشطة إضافي لكل مرحلة (الرابع: b للبنين وحدهم، g للبنات وحدهن) يُدار مع أنشطة المرحلة أسبوعيًّا
  const XACT = {
    t1: [["🌱", "سقيا النبتة", "يسقي نبتة البيت ويقول: سبحان الله الذي أنبتها"], ["🧸", "ترتيب الألعاب", "يرتب ألعابه بعد اللعب ويقول: الحمد لله"], ["🤲", "دعاء الوالدين", "يحفظ ﴿رَبِّ ارْحَمْهُمَا كَمَا رَبَّيَانِي صَغِيرًا﴾"], ["🍎", "نعمة اليوم", "يذكر نعمة من نعم الله في الطعام ويشكره"], ["😊", "الابتسامة صدقة", "يبتسم في وجه إخوته ويذكر الحديث"]],
    t2: [["🕋", "أسماء الله", "يحفظ ثلاثة من أسماء الله الحسنى ومعانيها"], ["📜", "حديث قصير", "يحفظ «الدين النصيحة» ويطبقه مع صديق"], ["🧮", "زكاة صغيرة", "يحسب مع والده مثالًا لزكاة المال"], ["🌙", "أذكار النوم", "يحافظ على أذكار النوم ثلاث ليال"], ["📚", "بطاقة كلمات", "يكتب خمس كلمات جديدة من القرآن ومعانيها"], ["🚲", "رياضة نافعة", "ركض أو سباحة مع أبيه", "b"], ["🧁", "مطبخ أمي", "تعدّ مع أمها طبقًا بسيطًا وتذكر التسمية", "g"]],
    t3: [["🗣️", "خطبة قصيرة", "يلقي كلمة دقيقتين عن خلق حسن أمام أسرته"], ["📖", "تفسير آية", "يقرأ تفسير آية من «تفسير السعدي» ويلخصه"], ["🕰️", "جدول الوقت", "يرسم جدول يومه بين الدراسة والعبادة والراحة"], ["🧭", "سيرة نبوية", "يقرأ غزوة من السيرة ويستخرج ثلاث فوائد"], ["🎯", "هدف الشهر", "يكتب هدفًا علميًّا لهذا الشهر وخطته"], ["🏹", "الرماية والفروسية", "يتعلم مهارة من مهارات القوة النافعة", "b"], ["🪡", "مهارة يدوية", "تتقن عملًا يدويًّا نافعًا وتهديه لأمها", "g"]],
    t4: [["🔎", "بحث صغير", "يكتب بحثًا من صفحة في مسألة فقهية مع دليلها"], ["🎙️", "حوار هادف", "يحاور صديقًا في شبهة وجوابها بأدب"], ["🧾", "تلخيص كتاب", "يلخص فصلًا من كتاب في مرحلته ويعرضه"], ["💡", "مبادرة خير", "ينظم مبادرة خير صغيرة مع أصدقائه"], ["🕌", "درس المسجد", "يحضر درسًا علميًّا ويكتب أهم ما فيه", "b"], ["🎓", "حلقة الفتيات", "تحضر حلقة علمية للفتيات وتلخصها", "g"]] };
  const stageCard = (k, sg) => { const x0 = STG[k]; if (!x0) return ""; const A = st().act || {}, G_ = GEN[sg], fem = t => sg === "g" ? String(t).replace(/^ي(?=[\u0621-\u064A])/, "ت").replace(/ (ي)(?=(حافظ|قرأ|كتب|خدم|سمّع|عرب|شارك|مارس|تصدق|رسم|تعلم|ناقش|سير|لقي|رتب))/g, " ت").replace(/ وي(شرح|لخص|كتب|سمّع|جلس|عرض)/g, " وت$1").replace(/والده/g, "والديها").replace(/عمره/g, "عمرها").replace(/مرحلته/g, "مرحلتها").replace(/بأسلوبه/g, "بأسلوبها").replace(/مصروفه/g, "مصروفها").replace(/والديه/g, "والديها").replace(/غرفته/g, "غرفتها").replace(/ألعابه/g, "ألعابها") : t,
      x = { sk: x0.sk.concat(G_ ? G_.sk[k] || [] : []), act: x0.act.filter(a => !(sg === "g" && a[3] === "b")).map(a => [a[0], a[1], fem(a[2])]).concat(G_ ? G_.act[k] || [] : []) };
    { // تجدد فعلي كل أسبوع: من مجموع الأنشطة (المشتركة وأنشطة القسم وبنك إضافي) تُعرض خمسة لا تتكرر من الأسبوع السابق
      const pool = x.act.concat((XACT[k] || []).filter(a => !(sg === "g" && a[3] === "b") && !(sg !== "g" && a[3] === "g")).map(a => [a[0], a[1], fem(a[2])])), wk = Math.floor(Date.now() / 6048e5), n = Math.min(5, pool.length), st0 = (wk * n) % Math.max(1, pool.length);
      x.act = Array.from({ length: n }, (_, i) => pool[(st0 + i) % pool.length]); }
    return `<h3>🎯 المهارات المستهدفة</h3><div class="talask">${x.sk.map(([c, d]) => `<div><b>${esc(c)}</b><span>${esc(d)}</span></div>`).join("")}</div>
      <h3>✅ أنشطة الأسبوع</h3><p class="mut">علّم ما أنجزه الطفل هذا الأسبوع، ولكل نشاط نجمتان. تتجدد الأنشطة كل أسبوع فلا يتكرر نشاط الأسبوع الماضي.</p><div class="talaact">${x.act.map(([ic, t, d], i) => { const on = !!A[actKey(k, i)]; return `<label class="talaa${on ? " on" : ""}"><input type="checkbox" data-act="talaact" data-k="${k}" data-i="${i}"${on ? " checked" : ""}><i>${ic}</i><b>${esc(t)}</b><span>${esc(d)}</span></label>`; }).join("")}</div>`; };
  const gamesFor = k => STG[k] ? STG[k].g.map(g => GAMES.find(x => x[0] === g)).filter(Boolean) : GAMES;
  // أذكار المسلم اليومية (بنصوصها الثابتة ومصادرها) — لعبة مطابقة المناسبة بالذكر
  const ADH = [["قبل الطعام", "بسم الله", "متفق عليه"], ["بعد الطعام", "الحمد لله الذي أطعمني هذا ورزقنيه من غير حول مني ولا قوة", "أبو داود والترمذي"], ["عند النوم", "باسمك اللهم أموت وأحيا", "البخاري"], ["عند الاستيقاظ", "الحمد لله الذي أحيانا بعد ما أماتنا وإليه النشور", "البخاري"],
    ["دخول الخلاء", "اللهم إني أعوذ بك من الخبث والخبائث", "متفق عليه"], ["الخروج من الخلاء", "غفرانك", "أبو داود والترمذي"], ["الخروج من المنزل", "بسم الله توكلت على الله، ولا حول ولا قوة إلا بالله", "أبو داود والترمذي"], ["دخول المسجد", "اللهم افتح لي أبواب رحمتك", "مسلم"],
    ["الخروج من المسجد", "اللهم إني أسألك من فضلك", "مسلم"], ["عند العطاس", "الحمد لله", "البخاري"], ["بعد الوضوء", "أشهد أن لا إله إلا الله وحده لا شريك له، وأشهد أن محمدًا عبده ورسوله", "مسلم"], ["عند الغضب", "أعوذ بالله من الشيطان الرجيم", "متفق عليه"]];
  function adhkar(k) {
    if (G.i >= G.list.length) { star(G.s >= G.list.length - 1 ? 3 : 1); return view_(head("أذكار المسلم", true) + `<div class="talawin"><h2>${(typeof TSFX !== "undefined") ? esc(TSFX.text("done")) : "أحسنت!"} 🎉</h2><p>عرفت ${toAr(G.s)} من ${toAr(G.list.length)} أذكار.</p><a class="btn p" href="#/talaea/games?g=adhkar&k=${k || ""}&r=${Date.now()}">جولة جديدة</a></div></div>`); }
    const q = G.list[G.i], opts = shuffle([q, ...shuffle(ADH.filter(x => x !== q)).slice(0, G.n - 1)]);
    view_(head("أذكار المسلم", true) + `<p class="mut">السؤال ${toAr(G.i + 1)} من ${toAr(G.list.length)}</p><p class="talaq">ماذا نقول <b>${esc(q[0])}</b>؟</p><div class="talao col">${opts.map(o => `<button class="btn talaopt" data-act="tala-ad" data-ok="${o === q ? 1 : 0}">${esc(o[1])}</button>`).join("")}</div><div id="tfb" class="talafb" hidden></div></div>`);
  }
  // مسابقة المعرفة لكل مرحلة (اختيار من متعدد)
  const QZ = {
    t1: [["كم عدد الصلوات المفروضة في اليوم والليلة؟", "خمس", "ثلاث", "سبع"], ["ما أول سورة في المصحف؟", "الفاتحة", "البقرة", "الناس"], ["من خاتم الأنبياء والرسل؟", "محمد ﷺ", "عيسى عليه السلام", "موسى عليه السلام"], ["ماذا نقول قبل الطعام؟", "بسم الله", "سبحان الله", "الله أكبر"], ["في أي شهر نصوم؟", "رمضان", "شعبان", "رجب"], ["ماذا يقول من عطس؟", "الحمد لله", "بسم الله", "أستغفر الله"], ["إلى أين نتوجه في الصلاة؟", "الكعبة", "الجبل", "الشمس"], ["كم عدد أركان الإسلام؟", "خمسة", "ثلاثة", "عشرة"], ["ما اسم أم النبي ﷺ؟", "آمنة بنت وهب", "خديجة", "فاطمة"], ["من الذي خلقنا؟", "الله", "الشمس", "القمر"]],
    t2: [["كم عدد سور القرآن الكريم؟", "١١٤", "١٠٠", "١٢٠"], ["ما أطول سورة في القرآن؟", "البقرة", "آل عمران", "النساء"], ["ما أقصر سورة في القرآن؟", "الكوثر", "الإخلاص", "العصر"], ["في أي مدينة وُلد النبي ﷺ؟", "مكة", "المدينة", "الطائف"], ["إلى أي مدينة هاجر النبي ﷺ؟", "المدينة", "مكة", "دمشق"], ["من النبي الذي التقمه الحوت؟", "يونس عليه السلام", "نوح عليه السلام", "صالح عليه السلام"], ["من النبي الذي صنع السفينة بأمر الله؟", "نوح عليه السلام", "هود عليه السلام", "شعيب عليه السلام"], ["كم ركعة في صلاة الفجر؟", "ركعتان", "ثلاث", "أربع"], ["ما الركن الخامس من أركان الإسلام؟", "الحج", "الصوم", "الزكاة"], ["كم عدد أركان الإيمان؟", "ستة", "خمسة", "أربعة"]],
    t3: [["من أول خليفة للمسلمين بعد النبي ﷺ؟", "أبو بكر الصديق", "عمر بن الخطاب", "عثمان بن عفان"], ["في أي سنة من الهجرة كانت غزوة بدر؟", "الثانية", "الخامسة", "الثامنة"], ["من مؤذن رسول الله ﷺ المشهور؟", "بلال بن رباح", "سلمان الفارسي", "أنس بن مالك"], ["أي سورة تعدل ثلث القرآن؟", "الإخلاص", "الفاتحة", "يس"], ["ما أول ما نزل من القرآن؟", "اقرأ باسم ربك الذي خلق", "الفاتحة", "المدثر"], ["من الصحابي الملقّب بأمين هذه الأمة؟", "أبو عبيدة بن الجراح", "خالد بن الوليد", "الزبير بن العوام"], ["من النبي الذي كلّمه الله تكليمًا؟", "موسى عليه السلام", "إبراهيم عليه السلام", "داود عليه السلام"], ["كم عدد الأنبياء المذكورين بأسمائهم في القرآن؟", "خمسة وعشرون", "عشرة", "مئة"], ["من صاحب «صحيح البخاري»؟", "محمد بن إسماعيل البخاري", "مسلم بن الحجاج", "مالك بن أنس"], ["من كلّفه أبو بكر بجمع القرآن في الصحف؟", "زيد بن ثابت", "معاذ بن جبل", "أبي بن كعب"]],
    t4: [["ما أقسام التوحيد الثلاثة؟", "الربوبية والألوهية والأسماء والصفات", "الصلاة والزكاة والصيام", "الإيمان والإسلام والإحسان"], ["ما شرطا قبول العمل الصالح؟", "الإخلاص لله ومتابعة النبي ﷺ", "كثرة العمل وطوله", "شهرة العامل"], ["من مؤلف «العقيدة الواسطية»؟", "ابن تيمية", "النووي", "ابن كثير"], ["من مؤلف «الأربعين النووية»؟", "يحيى بن شرف النووي", "ابن حجر", "الذهبي"], ["ما معنى «لا إله إلا الله»؟", "لا معبود بحق إلا الله", "لا خالق إلا الله فقط", "لا رازق إلا الله فقط"], ["أي حديث يُعدّ أصل النيات؟", "«إنما الأعمال بالنيات»", "«الدين النصيحة»", "«لا ضرر ولا ضرار»"], ["ما كتاب الإمام الشافعي في أصول الفقه؟", "الرسالة", "الموطأ", "المسند"], ["من الأئمة الأربعة المتبوعون؟", "أبو حنيفة ومالك والشافعي وأحمد", "البخاري ومسلم وأبو داود والترمذي", "أبو بكر وعمر وعثمان وعلي"], ["في أي حادثة كانت بيعة الرضوان؟", "صلح الحديبية", "فتح مكة", "غزوة أحد"], ["من مؤلف «كتاب التوحيد الذي هو حق الله على العبيد»؟", "محمد بن عبد الوهاب", "ابن القيم", "الآجري"]]
  };
  const QZG = { b: [["من الصحابي الذي قاد جيش المسلمين وهو شاب؟", "أسامة بن زيد", "أبو هريرة", "سلمان الفارسي"], ["من الملقب بترجمان القرآن؟", "عبد الله بن عباس", "عبد الله بن عمر", "أنس بن مالك"], ["من خدم النبي ﷺ عشر سنين؟", "أنس بن مالك", "زيد بن حارثة", "بلال بن رباح"], ["من كاتب الوحي الذي جمع القرآن في عهد أبي بكر؟", "زيد بن ثابت", "معاذ بن جبل", "خالد بن الوليد"], ["من أول من أسلم من الصبيان؟", "علي بن أبي طالب", "عبد الله بن الزبير", "أسامة بن زيد"]],
    g: [["من أول من آمن بالنبي ﷺ؟", "خديجة بنت خويلد", "عائشة بنت أبي بكر", "فاطمة الزهراء"], ["من الصحابية الملقبة بذات النطاقين؟", "أسماء بنت أبي بكر", "أم سليم", "حفصة بنت عمر"], ["من سيدة نساء أهل الجنة؟", "فاطمة بنت رسول الله ﷺ", "أسماء بنت عميس", "أم أيمن"], ["من الصحابية التي دافعت عن النبي ﷺ يوم أحد؟", "نسيبة بنت كعب (أم عمارة)", "رقية بنت النبي ﷺ", "أم حبيبة"], ["عند من حُفظت صحف القرآن بعد عمر رضي الله عنه؟", "حفصة بنت عمر", "عائشة بنت أبي بكر", "أم سلمة"]] };
  function quiz(k) {
    if (G.i >= G.list.length) { star(G.s >= 8 ? 3 : G.s >= 5 ? 2 : 1); return view_(head("مسابقة المعرفة", true) + `<div class="talawin"><h2>انتهت المسابقة 🎉</h2><p>أجبت ${toAr(G.s)} من ${toAr(G.list.length)} إجابة صحيحة.</p><a class="btn p" href="#/talaea/games?g=quiz&k=${k}&r=${Date.now()}">مسابقة جديدة</a></div></div>`); }
    const [q, a, ...w] = G.list[G.i];
    view_(head("مسابقة المعرفة — " + ((D.tracks.find(t => t[0] === k) || [])[1] || ""), true) + `<p class="mut">السؤال ${toAr(G.i + 1)} من ${toAr(G.list.length)}</p><p class="talaq">${esc(q)}</p><div class="talao col">${shuffle([a, ...w]).map(o => `<button class="btn talaopt" data-act="tala-qz" data-ok="${o === a ? 1 : 0}">${esc(o)}</button>`).join("")}</div><div id="tfb" class="talafb" hidden></div></div>`);
  }
  // البحث عن الكلمات: شبكة حروف، تختار الحرف الأول ثم الأخير للكلمة (أفقيًّا من اليمين أو عموديًّا من الأعلى)
  const WSW = { t2: [["أركان الإسلام", ["شهادة", "صلاة", "زكاة", "صيام", "حج"]], ["الصلوات", ["الفجر", "الظهر", "العصر", "المغرب", "العشاء"]], ["الأنبياء", ["نوح", "هود", "صالح", "يونس", "موسى", "عيسى"]]],
    t3: [["الخلفاء والصحابة", ["بكر", "عمر", "عثمان", "علي", "بلال", "خالد", "حمزة"]], ["مكارم الأخلاق", ["الصدق", "الأمانة", "الحلم", "الكرم", "الصبر", "العدل"]], ["الأنبياء", ["ابراهيم", "اسماعيل", "يوسف", "داود", "سليمان", "يحيى"]]],
    t4: [["كتب السنة", ["البخاري", "مسلم", "الترمذي", "النسائي", "الموطأ"]], ["أعلام", ["الشافعي", "مالك", "احمد", "النووي", "الذهبي", "ابن", "تيمية"]], ["العلوم", ["التفسير", "الحديث", "الفقه", "النحو", "العقيدة"]]] };
  function wsNew(k) {
    const sets = WSW[k] || WSW.t2, [title, words] = sets[Math.floor(Math.random() * sets.length)], N = k === "t2" ? 8 : 10, g = Array.from({ length: N }, () => Array(N).fill("")), placed = [];
    for (const w of shuffle(words)) { const L = [...w]; for (let t = 0; t < 200; t++) { const v = Math.random() < .5, r = Math.floor(Math.random() * (v ? N - L.length + 1 : N)), c = Math.floor(Math.random() * (v ? N : N - L.length + 1));
      if (L.every((ch, i) => { const x = g[v ? r + i : r][v ? c : c + i]; return !x || x === ch; })) { L.forEach((ch, i) => g[v ? r + i : r][v ? c : c + i] = ch); placed.push({ w, r, c, v, n: L.length }); break; } } }
    const AL = "ابتثجحخدذرزسشصضطظعغفقكلمنهوي"; g.forEach(row => row.forEach((x, i) => { if (!x) row[i] = AL[Math.floor(Math.random() * AL.length)]; }));
    G = { g, placed, found: [], sel: null, k, title, N };
    wsDraw();
  }
  function wsDraw() {
    const { g, placed, found, N, title, k } = G, on = new Set(); placed.filter(p => found.includes(p.w)).forEach(p => { for (let i = 0; i < p.n; i++) on.add((p.v ? p.r + i : p.r) * N + (p.v ? p.c : p.c + i)); });
    view_(head("البحث عن الكلمات", true) + `<p class="talaq">${esc(title)}: ابحث عن الكلمات (أفقيًّا من اليمين أو عموديًّا من الأعلى). اضغط الحرف الأول ثم الأخير.</p>
      <div class="talaws" style="--n:${N}">${g.map((row, r) => row.map((ch, c) => `<button class="wsc${on.has(r * N + c) ? " ok" : ""}${G.sel && G.sel[0] === r && G.sel[1] === c ? " sel" : ""}" data-act="tala-ws" data-r="${r}" data-c="${c}">${ch}</button>`).join("")).join("")}</div>
      <div class="chips">${placed.map(p => `<span class="chip${found.includes(p.w) ? " x" : ""}">${esc(p.w)}${found.includes(p.w) ? " ✓" : ""}</span>`).join("")}</div>
      ${found.length === placed.length ? `<div class="talawin"><h2>وجدت كل الكلمات! 🎉</h2><a class="btn p" href="#/talaea/games?g=ws&k=${k}&r=${Date.now()}">شبكة جديدة</a></div>` : ""}</div>`);
  }
  const sname = s => esc(s.name.replace(/^سُورَةُ\s*/, ""));
  function ayahRound(s, i, sc) {
    const cand = s.ayat.map((a, j) => [j, a]).filter(([, a]) => a.split(" ").length >= 3);
    if (!G || G.s !== s.n || i === 0) G = { s: s.n, list: shuffle(cand).slice(0, Math.min(6, cand.length)), sc: 0 };
    if (i >= G.list.length) { star(G.sc); return view_(head("أكمل الآية", true) + `<div class="talawin"><h2>${(typeof TSFX !== "undefined") ? esc(TSFX.text("done")) : "أحسنت!"} 🎉</h2><p>أجبت ${toAr(G.sc)} من ${toAr(G.list.length)} في سورة ${sname(s)}، وحصلت على ${toAr(G.sc)} نجوم.</p><a class="btn p" href="#/talaea/games?g=ayah&s=${s.n}&r=${Date.now()}">العب مرة أخرى</a> <a class="btn" href="#/talaea/games?g=ayah">سورة أخرى</a></div></div>`); }
    const [j, a] = G.list[i], ws = a.split(" "), last = ws.pop(), ends = [...new Set(s.ayat.map(x => x.split(" ").pop()).filter(w => w !== last))];
    const opts = shuffle([last, ...shuffle(ends).slice(0, 2)]);
    view_(head("أكمل الآية — سورة " + sname(s), true) + `<p class="mut">السؤال ${toAr(i + 1)} من ${toAr(G.list.length)}</p><p class="talaq quran">${esc(ws.join(" "))} <span class="blank">……</span></p>
      <div class="talao">${opts.map(o => `<button class="btn talaopt" data-act="tala-ay" data-v="${esc(o)}" data-ok="${o === last ? 1 : 0}" data-i="${i}" data-s="${s.n}">${esc(o)}</button>`).join("")}</div><div id="tfb" class="talafb" hidden></div></div>`);
    G.full = a;
  }
  function orderRound(s) {
    const n = Math.min(4, s.ayat.length), st0 = Math.floor(Math.random() * (s.ayat.length - n + 1)), seg = s.ayat.slice(st0, st0 + n).map((t, k) => ({ t, k }));
    G = { s, seg, pick: [] };
    view_(head("رتّب آيات السورة — سورة " + sname(s), true) + `<p>اضغط على الآيات بترتيبها في المصحف (من الآية ${toAr(st0 + 1)}):</p><div class="talao col">${shuffle(seg).map(x => `<button class="btn talaopt quran" data-act="tala-or" data-k="${x.k}">${esc(x.t)}</button>`).join("")}</div><ol id="tord" class="quran"></ol><div id="tfb" class="talafb" hidden></div></div>`);
  }
  function tfRound() {
    if (G.i >= G.fs.length) { star(G.s); return view_(head("صح أم خطأ؟", true) + `<div class="talawin"><h2>انتهت الجولة 🎉</h2><p>أجبت ${toAr(G.s)} من ${toAr(G.fs.length)} إجابة صحيحة.</p><a class="btn p" href="#/talaea/games?g=tf&r=${Date.now()}">جولة جديدة</a></div></div>`); }
    const f = G.fs[G.i];
    view_(head("صح أم خطأ؟", true) + `<p class="mut">السؤال ${toAr(G.i + 1)} من ${toAr(G.fs.length)}</p><p class="talaq">${esc(f.q)}</p><div class="talao"><button class="btn talaopt" data-act="tala-tf" data-v="1">✅ صح</button><button class="btn talaopt" data-act="tala-tf" data-v="0">❌ خطأ</button></div><div id="tfb" class="talafb" hidden></div></div>`);
  }
  function memory(k) {
    const L = shuffle("ابتثجحخدذرزسشصضطظعغفقكلمنهوي".split("")).slice(0, k === "t1" ? 4 : k === "t3" ? 8 : 6), cards = shuffle([...L, ...L]);
    G = { cards, open: [], done: 0, moves: 0 };
    view_(head("ذاكرة الحروف", true) + `<p>اقلب بطاقتين في كل مرة، وطابق الحرفين المتشابهين.</p><div class="talamem">${cards.map((c, i) => `<button class="mcard" data-act="tala-mem" data-i="${i}" aria-label="بطاقة ${toAr(i + 1)}"><span>${c}</span></button>`).join("")}</div><p class="mut" id="tmv">المحاولات: ٠</p></div>`);
  }
  // التأسيس اللغوي للمراحل الأولى: الحرف بالحركات الثلاث والسكون والتنوين
  const HN = [["َ", "الفتحة"], ["ُ", "الضمة"], ["ِ", "الكسرة"], ["ْ", "السكون"], ["ً", "تنوين الفتح"], ["ٌ", "تنوين الضم"], ["ٍ", "تنوين الكسر"]];
  const LN = { ب: "الباء", ت: "التاء", ث: "الثاء", ج: "الجيم", ح: "الحاء", خ: "الخاء", د: "الدال", ذ: "الذال", ر: "الراء", ز: "الزاي", س: "السين", ش: "الشين", ص: "الصاد", ض: "الضاد", ط: "الطاء", ظ: "الظاء", ع: "العين", غ: "الغين", ف: "الفاء", ق: "القاف", ك: "الكاف", ل: "اللام", م: "الميم", ن: "النون", ه: "الهاء", و: "الواو", ي: "الياء" };
  function harakat() {
    if (G.i >= 10) { star(G.s >= 8 ? 3 : 1); return view_(head("حروف وحركات", true) + `<h2 class="talat">انتهت الجولة!</h2><p>أصبت ${toAr(G.s)} من ${toAr(10)} ⭐</p><a class="btn p" href="#/talaea/games?g=harakat&r=${Date.now()}">جولة جديدة</a></div>`); }
    const L = shuffle(Object.keys(LN))[0], hs = shuffle(HN.slice(0, G.i < 5 ? 3 : 7)).slice(0, 3), want = hs[0];
    G.want = want[0];
    view_(head("حروف وحركات", true) + `<p class="mut">السؤال ${toAr(G.i + 1)} من ${toAr(10)}</p><p class="talaq">اختر <b>${LN[L]}</b> مع <b>${want[1]}</b></p>
      <div class="talao harak">${shuffle(hs).map(h => `<button class="btn talaopt big" data-act="tala-hk" data-v="${h[0]}">${L}${h[0]}</button>`).join("")}</div><div id="tfb" hidden></div></div>`);
  }
  function wordRound() {
    if (G.i >= G.ws.length) { star(G.s >= 7 ? 3 : 1); return view_(head("ركّب الكلمة", true) + `<h2 class="talat">أحسنت!</h2><p>ركّبت ${toAr(G.s)} من ${toAr(G.ws.length)} كلمات ⭐</p><a class="btn p" href="#/talaea/games?g=word&r=${Date.now()}">كلمات أخرى</a></div>`); }
    const [full, bare] = G.ws[G.i]; G.pick = ""; G.bare = bare;
    view_(head("ركّب الكلمة", true) + `<p class="mut">الكلمة ${toAr(G.i + 1)} من ${toAr(G.ws.length)} — من سور جزء عمّ</p><p class="talaq quran">${esc(full)}</p><p>اضغط الحروف بالترتيب لتكتب الكلمة:</p>
      <p class="talaq" id="wpick">…</p><div class="talao">${shuffle([...bare].map((c, k) => [c, k])).map(([c, k]) => `<button class="btn talaopt big" data-act="tala-wd" data-c="${c}">${c}</button>`).join("")}</div><div id="tfb" hidden></div></div>`);
  }
  const fb = (ok, html) => { if ((typeof TSFX !== "undefined")) { if (ok) TSFX.right(); else TSFX.wrong(); html = html.replace(/أحسنت!/g, TSFX.text("ok")); } const el = $("#tfb"); el.hidden = false; el.className = "talafb " + (ok ? "ok" : "no"); el.innerHTML = html; };
  document.addEventListener("click", e => {
    const el = e.target.closest("[data-act^=tala-]"); if (!el) return; e.preventDefault(); e.stopImmediatePropagation(); const a = el.dataset.act;
    if (a === "tala-ay") {
      document.querySelectorAll(".talaopt").forEach(b => b.disabled = true); const ok = el.dataset.ok === "1"; if (ok) G.sc++;
      el.classList.add(ok ? "right" : "wrong");
      fb(ok, `${ok ? "إجابة صحيحة! ⭐" : "حاول مرة أخرى في الجولة القادمة."}<p class="quran">﴿${esc(G.full)}﴾</p><button class="btn p" data-act="tala-next" data-i="${+el.dataset.i + 1}" data-s="${el.dataset.s}">التالي</button>`);
    } else if (a === "tala-next") { quran().then(Qs => ayahRound(Qs.find(x => x.n === +el.dataset.s), +el.dataset.i, 0)); }
    else if (a === "tala-or") {
      const k = +el.dataset.k, want = G.pick.length;
      if (k === want) { G.pick.push(k); el.disabled = true; el.classList.add("right"); if ((typeof TSFX !== "undefined") && G.pick.length < G.seg.length) TSFX.bubble(); $("#tord").insertAdjacentHTML("beforeend", `<li>${esc(G.seg[k].t)}</li>`);
        if (G.pick.length === G.seg.length) { star(2); fb(true, `ممتاز! رتّبت الآيات ترتيبًا صحيحًا ⭐⭐<br><a class="btn p" href="#/talaea/games?g=order&s=${G.s.n}&r=${Date.now()}">آيات أخرى</a> <a class="btn" href="#/talaea/games?g=order">سورة أخرى</a>`); } }
      else { el.classList.add("wrong"); setTimeout(() => el.classList.remove("wrong"), 600); }
    } else if (a === "tala-tf") {
      const f = G.fs[G.i], ok = (el.dataset.v === "1") === !!f.a; if (ok) G.s++;
      document.querySelectorAll(".talaopt").forEach(b => b.disabled = true);
      fb(ok, `${ok ? "أحسنت! ⭐" : "ليست صحيحة."} ${f.a ? "المعلومة صحيحة." : "المعلومة خاطئة."}${f.why ? `<p>${esc(f.why)}</p>` : ""}<button class="btn p" data-act="tala-tfn">التالي</button>`);
    } else if (a === "tala-tfn") { G.i++; tfRound(); }
    else if (a === "tala-hk") { const ok = el.dataset.v === G.want; if (ok) { G.s++; star(1); } document.querySelectorAll(".talaopt").forEach(b => b.disabled = true); el.classList.add(ok ? "right" : "wrong");
      fb(ok, `${ok ? "أحسنت! ⭐" : "ليست هذه؛ انظر إلى الحركة فوق الحرف أو تحته."}<button class="btn p" data-act="tala-hkn">التالي</button>`); }
    else if (a === "tala-hkn") { G.i++; harakat(); }
    else if (a === "tala-wd") { const c = el.dataset.c, need = G.bare[G.pick.length];
      if (c === need) { G.pick += c; el.disabled = true; el.classList.add("right"); if ((typeof TSFX !== "undefined") && G.pick.length < G.bare.length) TSFX.bubble(); $("#wpick").textContent = G.pick;
        if (G.pick === G.bare) { G.s++; star(1); fb(true, `أحسنت! ⭐ <button class="btn p" data-act="tala-wdn">التالي</button>`); } }
      else { el.classList.add("wrong"); setTimeout(() => el.classList.remove("wrong"), 500); } }
    else if (a === "tala-wdn") { G.i++; wordRound(); }
    else if (a === "tala-ad" || a === "tala-qz") { const ok = el.dataset.ok === "1"; if (ok) { G.s++; } document.querySelectorAll(".talaopt").forEach(b => { b.disabled = true; if (b.dataset.ok === "1") b.classList.add("right"); }); if (!ok) el.classList.add("wrong");
      const q = G.list[G.i]; fb(ok, `${ok ? "أحسنت! ⭐" : "الإجابة الصحيحة مظللة."}${a === "tala-ad" ? `<p><b>${esc(q[0])}:</b> «${esc(q[1])}» <small class="mut">(${esc(q[2])})</small></p>` : ""}<button class="btn p" data-act="${a}n">التالي</button>`); }
    else if (a === "tala-adn") { G.i++; adhkar(G.k); }
    else if (a === "tala-qzn") { G.i++; quiz(G.k || "t2"); }
    else if (a === "tala-ws") { const r = +el.dataset.r, c = +el.dataset.c;
      if (!G.sel) { G.sel = [r, c]; return wsDraw(); }
      const [r0, c0] = G.sel; G.sel = null;
      const hit = G.placed.find(p => !G.found.includes(p.w) && ((p.r === r0 && p.c === c0 && (p.v ? (r === p.r + p.n - 1 && c === p.c) : (r === p.r && c === p.c + p.n - 1)))));
      if (hit) { G.found.push(hit.w); star(1); } wsDraw(); }
    else if (a === "tala-mem") {
      const i = +el.dataset.i; if (el.classList.contains("on") || G.open.length === 2) return;
      el.classList.add("on"); G.open.push(i);
      if (G.open.length === 2) { G.moves++; $("#tmv").textContent = "المحاولات: " + toAr(G.moves); const [x, y] = G.open, bs = document.querySelectorAll(".mcard");
        if (G.cards[x] === G.cards[y]) { bs[x].classList.add("ok"); bs[y].classList.add("ok"); G.open = []; G.done++; if (G.done === G.cards.length / 2) { const s = G.moves <= 9 ? 3 : G.moves <= 14 ? 2 : 1; star(s); $("#tmv").innerHTML = `أحسنت! أنهيتها في ${toAr(G.moves)} محاولة، ولك ${toAr(s)} نجوم ⭐ <a class="btn s" href="#/talaea/games?g=memory&r=${Date.now()}">العب مرة أخرى</a>`; } }
        else setTimeout(() => { bs[x].classList.remove("on"); bs[y].classList.remove("on"); G.open = []; }, 800); }
    }
  }, true);
  // ---------- الإدارة ----------
  async function admin() {
    await load(true);
    return `<p class="mut">أسماء المسارات، وأسئلة «صح أم خطأ» مع شرحها، وكتب كل مسار (بمعرّفات الكتب في المكتبة). تأكد من صحة كل معلومة ومناسبتها للأطفال قبل الحفظ.</p>
     <form data-form="talasave"><h3>المسارات العمرية</h3>${D.tracks.map(([k, n, a], i) => `<div class="row"><input name="tn${i}" value="${esc(n)}" aria-label="اسم المسار"><input name="ta${i}" value="${esc(a)}" aria-label="العمر"><input name="tb${i}" value="${esc(((D.books || {})[k] || []).join(" "))}" placeholder="معرّفات الكتب مفصولة بمسافة" aria-label="كتب المسار"></div>`).join("")}
     <h3>أسئلة «صح أم خطأ» (${toAr((D.facts || []).length)})</h3><p class="mut">سطر لكل سؤال بالصيغة: المعلومة | صح أو خطأ | الشرح</p>
     <textarea name="facts" rows="12" style="width:100%">${esc((D.facts || []).map(f => [f.q, f.a ? "صح" : "خطأ", f.why || ""].join(" | ")).join("\n"))}</textarea>
     <h3>استبعاد من سُلّم القراءة ومن الإلحاق التلقائي</h3><p class="mut">معرّفات مقالات أو كتب لا تناسب الأطفال (مفصولة بمسافة)؛ يُعاد بناء السلم آليًا (tools/tala-curate.py) بعد الحفظ.</p><textarea name="hide" rows="2" style="width:100%">${esc((D.planHide || []).join(" "))}</textarea>
     <div class="savebar"><button class="btn p">حفظ</button> <span id="talast" class="mut"></span></div></form>${await bankAdmin()}`;
  }
  // اعتماد بنك الأسئلة المتجدد (tools/tala-bank.py ← tala-bank.yml مرتين أسبوعيًّا من مصادر الموقع الجديدة)
  async function bankAdmin() { BANK = null; const Bk = await loadBank(), dr = (Bk.items || []).filter(x => !x.ok && !x.x), ok = (Bk.items || []).filter(x => x.ok).length;
    const one = x => `<div class="talabk" data-id="${esc(x.id)}"><p><b>${x.t === "tf" ? "صح أم خطأ" : "اختيار"}:</b> ${esc(x.q)}${x.t === "mc" ? ` — <span class="ok">✔ ${esc(x.a)}</span> <span class="mut">✗ ${(x.o || []).map(esc).join("، ")}</span>` : ` — <b>${x.v ? "صح" : "خطأ"}</b>`}</p>
      <p class="mut">${(x.k || []).map(k => esc((D.tracks.find(t => t[0] === k) || [])[1] || k)).join("، ")}${x.g ? " • " + (x.g === "g" ? "البنات" : "البنين") : ""} • الدليل: «${esc(x.ev)}» — <a href="${esc((x.src || {}).u || "#")}">${esc((x.src || {}).t || "")}</a>${x.why ? " • " + esc(x.why) : ""}</p>
      <div class="row"><button class="btn s p" data-act="tbok" data-id="${esc(x.id)}">اعتماد</button><button class="btn s" data-act="tbx" data-id="${esc(x.id)}">استبعاد</button></div></div>`;
    return `<h3>🔄 بنك الأسئلة المتجدد</h3><p class="mut">أسئلة جديدة تُعدّ مرتين أسبوعيًّا من مصادر الموقع الجديدة (مقالات النشء، ومواد الموسوعات المعتمدة، وقصص الطلائع) بدليلها من نص المصدر؛ ولا تظهر للأطفال إلا بعد اعتمادها. المعتمد: ${toAr(ok)} • بانتظار المراجعة: ${toAr(dr.length)}${Bk.upd ? " • آخر تحديث " + esc(Bk.upd) : ""}</p>
      ${dr.length ? `<p><button class="btn s" data-act="tball">اعتماد الظاهر كله (${toAr(Math.min(30, dr.length))})</button></p>${dr.slice(0, 30).map(one).join("")}` : '<p class="mut">لا مسودات الآن.</p>'}`; }
  async function bankSet(ids, f, msg) { if (typeof GH === "undefined" || !GH.on) return toast("فعّل الإدارة المباشرة أولًا.");
    try { await GH.editJSON("data/tala-bank.json", o => { (o.items || []).forEach(x => { if (ids.includes(x.id)) f(x); }); return o; }, msg); ids.forEach(id => { const el = document.querySelector(`.talabk[data-id="${id}"]`); if (el) el.remove(); }); BANK = null; toast("حُفظ ✓"); } catch (e) { toast(e.message); } }
  document.addEventListener("click", e => { const el = e.target.closest("[data-act=tbok],[data-act=tbx],[data-act=tball]"); if (!el) return; const a = el.dataset.act;
    if (a === "tball") bankSet([...document.querySelectorAll(".talabk")].map(x => x.dataset.id), x => { x.ok = 1; }, "الطلائع: اعتماد أسئلة من البنك المتجدد");
    else bankSet([el.dataset.id], x => { if (a === "tbok") x.ok = 1; else x.x = 1; }, "الطلائع: " + (a === "tbok" ? "اعتماد" : "استبعاد") + " سؤال من البنك المتجدد"); });
  document.addEventListener("submit", async e => {
    const f = e.target.closest("[data-form=talasave]"); if (!f) return; e.preventDefault(); e.stopImmediatePropagation();
    const fd = new FormData(f), stt = $("#talast"); stt.textContent = "جارٍ الحفظ…";
    const tracks = D.tracks.map(([k], i) => [k, String(fd.get("tn" + i) || "").trim() || D.tracks[i][1], String(fd.get("ta" + i) || "").trim()]);
    const books = {}; D.tracks.forEach(([k], i) => { const v = String(fd.get("tb" + i) || "").split(/\s+/).filter(x => x && B(x)); if (v.length) books[k] = v; });
    const facts = String(fd.get("facts") || "").split("\n").map(l => l.split("|").map(s => s.trim())).filter(p => p[0] && /^(صح|خطأ)$/.test(p[1] || "")).map(p => ({ q: p[0], a: p[1] === "صح", why: p[2] || "" }));
    try { await GH.editJSON(P, o => ({ v: 1, tracks, facts, books, planHide: String(fd.get("hide") || "").split(/\s+/).filter(Boolean) }), "الطلائع: المسارات والأسئلة (" + facts.length + ")"); stt.textContent = "حُفظ ✓"; D = null; } catch (err) { stt.textContent = "تعذر الحفظ: " + err.message; }
  }, true);
  // ---------- سُلّم القراءة وملفات الأطفال وركن الوالدين ----------
  let PL = null, PLc = null;
  const plan = async () => PL || (PL = await fetch("data/tala-plan.json").then(r => r.ok ? r.json() : { tracks: {} }).catch(() => ({ tracks: {} })));
  const kids = () => (st().kids = st().kids || []);
  const kid = () => kids().find(x => x.id === st().cur) || kids()[0] || null;
  const prog = () => { const k = kid(), id = k ? k.id : "_"; st().p = st().p || {}; return st().p[id] = st().p[id] || { done: {}, notes: {}, mins: 0 }; };
  /* ---------- حسابات الأبناء (طلب المدير، ٢٨ نوفمبر): لكل ابن أو بنت ملفه ومرحلته وتقدمه، يُحفظ في حساب الوالد إن كان داخلًا
     (جدول tala_kids، ترحيل 2026-11-28-tala-kids.sql) فيتابعه من أي جهاز، ويصله تنبيه إن انقطع ابنه عن الدراسة وتقرير أسبوعي (api/remind.js).
     بلا حساب: على هذا الجهاز وحده كما كان. الدمج عند السحب: اتحاد ما أُنجز على الأجهزة، وأحدث تعديل للملف. ---------- */
  const KS = { pulled: null, sig: "", busy: false, at: 0, err: "" };
  const signed = () => typeof Auth !== "undefined" && Auth.sb && Auth.user;
  const nDone = id => { const p = (st().p || {})[id] || {}, h = ((S.talaK || {}))[id] || {}; return Object.keys(p.done || {}).length + Object.values(h.done || {}).reduce((n, a) => n + (a || []).length, 0); };
  const ksig = () => JSON.stringify([kids(), st().p || {}, kids().map(x => (S.talaK || {})[x.id] || {})]);
  /* المزامنة (ق-٥٤): تُقرأ نسخة الحساب ثم تُدمج مع الجهاز دمجًا ثلاثيًّا ثم يُحفظ الناتج، فلا يكتب جهاز فوق تقدم جهاز آخر.
     القاعدة (آخر ما حُفظ) في localStorage «talaBase»، فيبقى الدمج صحيحًا ولو أُغلقت الصفحة قبل الحفظ. */
  const base = uid => { const b = ls.get("talaBase", null); return b && b.u === uid ? b.k : {}; };
  async function kidsSync() {
    if (!signed() || KS.busy) return false; KS.busy = true; const uid = Auth.user.id;
    try {
      const { data, error } = await Auth.sb.from("tala_kids").select("*"); if (error || !data) throw error || new Error("no data");
      if (!signed() || Auth.user.id !== uid) return false;
      const T = st(), before = ksig(), del = T.del || {}, B0 = base(uid), R = {}; TKID.own(uid); T.p = T.p || {}; S.talaK = S.talaK || {};
      data.forEach(r => { if (del[r.kid_id]) return; R[r.kid_id] = r; let x = kids().find(k => k.id === r.kid_id); if (!x) { x = { id: r.kid_id }; kids().push(x); }
        if (!x.at || Date.parse(r.updated_at) > x.at) Object.assign(x, { name: r.name, g: r.g || x.g, age: r.age || x.age, track: r.track || x.track, av: r.av || x.av, rm: r.remind !== false, rd: r.remind_days || 3 });
        const P = (r.prog || {}).p || {}, p = T.p[x.id] = T.p[x.id] || { done: {}, notes: {}, mins: 0 }, H = (r.prog || {}).h || {}; if (H.x && !(S.talaK[x.id] || {}).x) (S.talaK[x.id] = S.talaK[x.id] || {}).x = {};
        p.done = Object.assign({}, P.done, p.done); p.notes = Object.assign({}, P.notes, p.notes); p.mins = Math.max(p.mins || 0, P.mins || 0); });
      if (!T.cur && kids().length) T.cur = kids()[0].id; TKID.mig();
      const now = new Date().toISOString(), B1 = {}, rows = [];
      kids().forEach(x => { x.u = uid; const r = R[x.id], h = S.talaK[x.id] = S.talaK[x.id] || {}, H = ((r || {}).prog || {}).h; if (H) { const m = TKID.merge(B0[x.id], TKID.pack(h), H), hx = h.x; if (hx && m.x) m.x = Object.assign(hx, m.x); Object.assign(h, m); }
        const p = T.p[x.id] || {}, pk = TKID.pack(h), n = nDone(x.id), prog = { p: { done: p.done || {}, notes: p.notes || {}, mins: p.mins || 0 }, h: pk }; B1[x.id] = pk;
        const w = { user_id: uid, kid_id: x.id, name: String(x.name || "").slice(0, 40), g: x.g === "g" ? "g" : "b", age: Math.min(25, Math.max(3, +x.age || 8)), track: x.track || null, av: x.av || null, prog, lessons: n, mins: p.mins || 0, remind: x.rm !== false, remind_days: Math.min(14, Math.max(1, +x.rd || 3)) };
        if (r && Object.keys(w).every(k => canon(w[k]) === canon(r[k]))) return;
        // آخر نشاط: درس أو يوم من الخطة أو نجوم زادت على ما في الحساب. ويُرسل دائمًا، لأن الحفظ الجماعي يُفرغ الحقل الغائب
        const ac = (h_, l) => l + Object.values(((h_ || {}).tw || {}).h || {}).reduce((m, y) => m + y[0], 0) + (((h_ || {}).x || {}).stars || 0);
        rows.push(Object.assign(w, { last_at: r ? ((H || {}).x || !pk.x || !pk.x.stars ? ac(pk, n) > ac(H, r.lessons || 0) : n > (r.lessons || 0)) ? now : r.last_at : n || ac(pk, 0) ? now : null, updated_at: now })); });
      saveS(); const sg = ksig(), ch = sg !== before;
      if (rows.length) { const { error: e2 } = await Auth.sb.from("tala_kids").upsert(rows, { onConflict: "user_id,kid_id" }); if (e2) throw e2; }
      const gone = Object.keys(del); if (gone.length) { const { error: e3 } = await Auth.sb.from("tala_kids").delete().eq("user_id", uid).in("kid_id", gone); if (e3) throw e3; gone.forEach(i => delete T.del[i]); saveS(); }
      ls.set("talaBase", { u: uid, k: B1 }); KS.sig = sg; KS.at = Date.now(); KS.err = ""; KS.pulled = uid; return ch;
    } catch (e) { KS.err = "1"; KS.pulled = uid; return false; } finally { KS.busy = false; paintSave(); }
  }
  const canon = v => JSON.stringify(v, (k, z) => z && typeof z === "object" && !Array.isArray(z) ? Object.keys(z).sort().reduce((o, i) => (o[i] = z[i], o), {}) : z === undefined ? null : z);
  const kidsPull = async () => KS.pulled === (Auth.user || {}).id ? false : kidsSync();
  const kidsPush = async () => { if (signed() && KS.pulled === Auth.user.id && (KS.err || Object.keys(st().del || {}).length || ksig() !== KS.sig)) return kidsSync(); };
  const saveLine = () => !signed() ? "" : KS.err ? "⚠️ تعذّر الحفظ في حسابك الآن؛ التقدم محفوظ على هذا الجهاز، وتُعاد المحاولة تلقائيًّا." : KS.at ? "☁️ محفوظ في حسابك، آخر حفظ " + new Date(KS.at).toLocaleTimeString("ar-EG", { hour: "numeric", minute: "2-digit" }) + "." : "جارٍ الحفظ في حسابك…";
  const paintSave = () => { const el = document.getElementById("tksave"); if (el) el.textContent = saveLine(); };
  setInterval(() => { if (document.visibilityState === "visible") kidsPush(); }, 15000);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") kidsPush(); else if (signed() && KS.pulled === Auth.user.id && Date.now() - KS.at > 60000) kidsSync(); });
  const keyOf = it => it.a ? "a:" + it.a : "b:" + it.b + ":" + it.p;
  const itTitle = it => { if (it.a) { const b = B(it.a); return b ? b.title : null; } const b = B(it.b); return b ? (b.setTitle || b.title) + " — ص " + toAr(it.p) + (it.q > it.p ? "–" + toAr(it.q) : "") : null; };
  const itHref = it => it.a ? "#/book/" + encodeURIComponent(it.a) + "/1" : "#/book/" + encodeURIComponent(it.b) + "/" + it.p;
  const levelsOf = async k => ((await plan()).tracks[k] || []).map(l => l.filter(it => itTitle(it))).filter(l => l.length);
  const ratio = l => l.filter(it => prog().done[keyOf(it)]).length / l.length;
  async function todayCard() {
    const k = kid(); const tk = k ? k.track : null;
    const prof = `<div class="talakids">${kids().map(x => `<button class="talakid${k && x.id === k.id ? " on" : ""}" data-act="talakid" data-id="${x.id}">${esc(x.av || "🙂")} ${esc(x.name)}</button>`).join("")}<button class="talakid add" data-act="talakidnew">+ طفل</button></div>`;
    if (!k) return `<h3>من يقرأ اليوم؟</h3>${prof}<p class="mut">أنشئ ملفًا لكل طفل ليُحفظ باسمه وحده تقدمه ونجومه في سُلّم القراءة.</p>`;
    const L = await levelsOf(tk); let next = null;
    for (const l of L) { next = l.find(it => !prog().done[keyOf(it)]); if (next) break; }
    return `<h3>قراءة اليوم</h3>${prof}${next ? `<div class="talac today"><b>📖 ${esc(itTitle(next))}</b><span>نحو ${toAr(next.m || 5)} ${(next.m || 5) <= 10 ? "دقائق" : "دقيقة"} • مرحلة ${esc((D.tracks.find(t => t[0] === tk) || [])[1] || "")}</span><div class="row"><a class="btn p" href="${itHref(next)}">اقرأ الآن</a><button class="btn" data-act="taladone" data-k="${esc(keyOf(next))}" data-m="${next.m || 5}">أنهيتها ✓</button></div></div>` : '<p class="note">أتممت سُلّم مرحلتك كله! اختر المرحلة التالية من ركن الوالدين. 🎉</p>'}`;
  }
  async function ladder(k, q) {
    const t = D.tracks.find(x => x[0] === k) || D.tracks[0], L = await levelsOf(t[0]), unlock = !!st().unlock;
    let open = true;
    const lv = L.map((l, i) => { const r = ratio(l), isOpen = open || unlock; if (r < 0.75) open = false;
      return `<details class="talalv${r >= 1 ? " done" : ""}"${isOpen && r < 1 && (i === 0 || ratio(L[i - 1]) >= 0.75) ? " open" : ""}><summary><b>المستوى ${toAr(i + 1)}</b> ${r >= 1 ? "🏅" : isOpen ? "" : "🔒"} <span class="mut">${toAr(Math.round(r * 100))}٪ • نحو ${toAr(l.reduce((s, x) => s + (x.m || 5), 0))} دقيقة</span></summary>
        ${isOpen ? l.map(it => { const d = prog().done[keyOf(it)]; return `<div class="talait${d ? " ok" : ""}"><a href="${itHref(it)}">${it.a ? "📰" : "📖"} ${esc(itTitle(it))}</a><span class="mut">${toAr(it.m || 5)} د</span>${d ? `<span>✓${prog().notes[keyOf(it)] ? " 💭" : ""}</span>` : `<button class="btn s" data-act="taladone" data-k="${esc(keyOf(it))}" data-m="${it.m || 5}">أنهيتها</button>`}</div>`; }).join("") : '<p class="mut">يُفتح بعد إتمام ثلاثة أرباع المستوى السابق.</p>'}</details>`; }).join("");
    view_(head(t[1] + " — سُلّم القراءة", true) + `<h2 class="talat">📚 سُلّم القراءة: ${esc(t[1])}</h2><p class="mut">${esc(t[2])}. ${t[0] === "t1" ? "في هذه المرحلة يقرأ الوالد للطفل ويحاوره فيما قرأ." : "اقرأ ثم اضغط «أنهيتها» واكتب ما تعلمته لتربح النجوم."}</p>
      ${kid() ? `<p>القارئ: <b>${esc(kid().av || "🙂")} ${esc(kid().name)}</b></p>` : `<p class="note">أنشئ ملفًا للطفل من صفحة الطلائع الرئيسية ليُحفظ تقدمه.</p>`}
      <nav class="chips">${vis().map(([x, n]) => `<a class="chip${x === t[0] ? " x" : ""}" href="#/talaea/ladder?k=${x}">${esc(n)}</a>`).join("")}</nav>
      ${lv || '<div class="note">يُبنى سُلّم هذه المرحلة قريبًا.</div>'}</div>`);
  }
  async function parents() {
    const P_ = await plan(), k = kid();
    if (kids().length) TKID.mig(); if (signed()) await kidsPull();
    const rows = kids().map(x => { const p = (st().p || {})[x.id] || { done: {}, notes: {}, mins: 0 }, n = Object.keys(p.done).length, h = ((S.talaK || {}))[x.id] || {}, hd = Object.values(h.done || {}).reduce((m, a) => m + (a || []).length, 0), bd = ((h.done || {}).t4 || []).filter(d => /^bd:/.test(d)).length;
      return `<div class="talait"><b>${esc(x.av || "🙂")} ${esc(x.name)}</b><span class="mut">${esc((D.tracks.find(t => t[0] === x.track) || [])[1] || "")} • ${toAr(x.age || "")} سنة • ${toAr(n)} قراءة • ${toAr(hd)} درسًا من المنهج${bd ? " (منها " + toAr(bd) + " من «البداية»)" : ""} • ${toAr(p.mins || 0)} دقيقة</span>
        ${signed() ? `<label class="inl"><input type="checkbox" data-act="talarm" data-id="${x.id}"${x.rm !== false ? " checked" : ""}> نبّهني إن انقطع عن الدراسة</label> <select data-act="talard" data-id="${x.id}">${[2, 3, 5, 7].map(d => `<option value="${d}"${(x.rd || 3) === d ? " selected" : ""}>${toAr(d)} أيام</option>`).join("")}</select>` : ""}
        <select data-act="talatrack" data-id="${x.id}">${D.tracks.map(([t, nm]) => `<option value="${t}"${t === x.track ? " selected" : ""}>${esc(nm)}</option>`).join("")}</select><button class="btn s" data-act="talakiddel" data-id="${x.id}">حذف الملف</button></div>${TKID.line(x.id)}${typeof THQ !== "undefined" ? THQ.kidLine(x) : ""}${typeof TWK !== "undefined" ? TWK.kidLine(x) : ""}
        ${Object.entries(p.notes).slice(-8).map(([kk, v]) => `<p class="mut talanote">💭 «${esc(v)}» — ${esc(itTitle(kk.startsWith("a:") ? { a: kk.slice(2) } : { b: kk.split(":")[1], p: +kk.split(":")[2] }) || "")}</p>`).join("")}`; }).join("");
    view_(head("ركن الوالدين", true) + `<h2 class="talat">👪 ركن الوالدين</h2>
      ${typeof TWK !== "undefined" ? await TWK.parentsHtml() : ""}
      <h3>منهجية القراءة</h3><div class="card talameth">${esc(P_.method || "").split("\n").map(l => `<p>${l.trim()}</p>`).join("")}<p>يُفتح كل مستوى بعد إتمام ثلاثة أرباع ما قبله، والقراءة اليومية القصيرة المنتظمة خير من الطويلة المتقطعة؛ ويحسن أن يحاور الوالد الطفل فيما قرأ وأن يطّلع على تأملاته أدناه.</p></div>
      <label class="inl"><input type="checkbox" data-act="talaunlock"${st().unlock ? " checked" : ""}> فتح كل المستويات (يقرر الوالد)</label>
      <label class="inl"><input type="checkbox" data-act="talaallst"${st().allst ? " checked" : ""}> إظهار المراحل الأخرى للطفل (الأصل: لا يرى إلا مرحلة عمره)</label>
      <h3>متابعة الأطفال</h3><p class="mut">لكل ابن وبنت ملفه: دروسه وتمارينه وحفظه وألعابه وقصصه ونجومه، ولا يختلط بتقدم إخوته. بدّل بينهم من أعلى صفحة الطلائع قبل أن يبدأ كل واحد.</p>${signed() ? `<p class="mut" id="tksave" role="status">${saveLine()}</p>` : ""}${rows || '<p class="mut">لا ملفات أطفال بعد.</p>'}
      <h3>مقالات في تربية الأبناء</h3><div class="list">${(P_.parents || []).map(id => B(id)).filter(Boolean).reverse().slice(0, 20).map(bookCard).join("")}</div>
      <p><button class="btn p" data-act="talakidnew">＋ إضافة ابن أو بنت</button> <a class="btn s" href="#/talaea/bidaya?fard=1">📌 خريطة «ما لا يسع المسلم جهله»</a></p>
      <p class="note">${signed() ? "ملفات أبنائك وتقدمهم محفوظة في حسابك وحدك (لا يطّلع عليها غيرك)، فتتابعها من أي جهاز تدخل منه؛ ويصلك تنبيه في حسابك وجهازك وبريدك إن انقطع أحدهم عن الدراسة المدة التي تختارها، وتقرير أسبوعي كل جمعة — ويمكن إيقافهما من <a href=\"#/account\">تفضيلات الإشعارات</a>." : "بيانات الأطفال محفوظة على هذا الجهاز وحده. <a href=\"#/account\">سجّل الدخول</a> لحفظها في حسابك ومتابعة أبنائك من أي جهاز وتلقي تنبيهات دراستهم وتقريرًا أسبوعيًّا."}</p></div>`);
  }
  document.addEventListener("click", e => {
    const el = e.target.closest("[data-act^=tala]"); if (!el) return; const a = el.dataset.act;
    if (a === "talakidnew") openSheet("اشتراك طفل جديد في الطلائع", regForm());
    else if (a === "talakidedit") { const k = kid(); if (k) openSheet("ملفي في الطلائع", regForm(k)); }
    else if (a === "talakid") { st().cur = el.dataset.id; saveS(); show({}, ""); }
    else if (a === "talakiddel") { const x = kids().find(k => k.id === el.dataset.id); if (x && confirm("حذف ملف «" + x.name + "» وكل تقدمه نهائيًّا" + (signed() ? " من هذا الجهاز ومن حسابك" : " من هذا الجهاز") + "؟ لا يمكن التراجع.")) { TKID.del(x.id); kidsPush(); parents(); } }
    else if (a === "talaunlock") { st().unlock = el.checked; saveS(); }
    else if (a === "talaallst") { st().allst = el.checked; saveS(); }
    else if (a === "talaact") { const A = TKID.st().act = TKID.st().act || {}, key = actKey(el.dataset.k, el.dataset.i); if (el.checked) { A[key] = 1; star(2); } else delete A[key]; saveS(); el.closest(".talaa").classList.toggle("on", el.checked); }
    else if (a === "taladone") { const k = el.dataset.k; if (prog().done[k]) return;
      const note = (prompt("أحسنت! ما أهم شيء تعلمته مما قرأت؟ (اختياري)") || "").trim().slice(0, 200);
      prog().done[k] = Date.now(); prog().mins = (prog().mins || 0) + (+el.dataset.m || 5); if (note) prog().notes[k] = note; star(note ? 3 : 2); saveS();
      toast(note ? "⭐⭐⭐ ثلاث نجوم! تأمل جميل." : "⭐⭐ نجمتان!"); route(); }
  });
  document.addEventListener("change", e => { const el = e.target.closest("[data-act=talatrack],[data-act=talard],[data-act=talarm]"); if (!el) return; const x = kids().find(y => y.id === el.dataset.id); if (!x) return; x.at = Date.now();
    if (el.dataset.act === "talatrack") { x.track = el.value; toast("تغيّرت المرحلة."); } else if (el.dataset.act === "talard") x.rd = +el.value; else x.rm = el.checked; saveS(); kidsPush(); });


  /* ---------- قضايا الفرقان للناشئة (طلب المدير، ٧ نوفمبر): data/tala-furqan.json
     لكل قضية: مدخل تمهيدي ومعالم من أصول الدعوة المقررة، ثم «توجيهات مشايخ الدعوة» مقتبسة من كتبهم في المكتبة بنصها
     (أكثر صفحات الكتاب صلة بالقضية من tools/furqan.py) مع العزو إلى الكتاب والصفحة، ثم مواد القضية، وأسئلة للنقاش. ---------- */
  const FQ_CARD = `<a class="talac fqcard" href="#/talaea/furqan"><i aria-hidden="true">🧭</i><b>قضايا الفرقان للناشئة</b><span>الإيمان والكفر، والأمر بالمعروف، والعمل الجماعي، وفقه الخلاف، والجهاد، والسياسة الشرعية، والمنهج السلفي، والولاء والبراء، والسلوك — بتوجيهات مشايخ الدعوة من كتبهم</span></a>`;
  let FQD = null;
  const fqData = async () => FQD || (FQD = await fetch("data/tala-furqan.json").then(r => r.ok ? r.json() : { issues: [] }).catch(() => ({ issues: [] })));
  const flat = t => String(t || "").replace(/<[^>]+>/g, " ").replace(/^#+\s*/gm, "").replace(/\[\^?\d+\]|\(\d+\)/g, "").replace(/[ \t]+/g, " ");
  function fqPool(it, F) {  // مواد القضية من كتب الدعوة ومقالاتها وفتاواها: الموسوم، وما في عنوانه لفظها، وما يدور مضمونه عليها (بأكثر صفحاته صلة)
    const seen = new Set(), out = [];
    it.fq.forEach(name => {
      const f = (typeof FURQAN !== "undefined" ? FURQAN : []).find(x => x[0] === name), rx = f ? f[1] : null;
      lib.books.filter(b => !b.demo && !b.hidden && bc(b) === "dawah" && ((b.tags || []).includes("furqan:" + name) || (rx && rx.test(norm(b.title))))).forEach(b => { if (!seen.has(b.id)) { seen.add(b.id); out.push({ b, pg: 0 }); } });
      ((F && F.m && F.m[name]) || []).forEach(([id, sc, pg]) => { const b = B(id); if (b && !b.hidden && bc(b) === "dawah" && !seen.has(id)) { seen.add(id); out.push({ b, pg: pg || 1, sc }); } });
    });
    return out;
  }
  async function fqQuote(x, kws) {  // مقتطف من كلام الشيخ بنصه حول لفظ القضية
    try {
      const b = await loadBook(x.b.id), ps = b.pages || [], nk = kws.map(k => norm(k));
      const all = ps.map((_, i) => i).filter(i => i > 0 || ps.length === 1), order = (x.pg > 1 ? [x.pg - 1] : []).concat(all.slice(0, 80).filter(i => i !== x.pg - 1));
      let best = null;
      for (const i of order) {
        const txt = flat(ps[i]).replace(/\[[^\]]{0,300}\]/g, " "); if (!txt.trim()) continue;  // بلا أوصاف الصور والملاحظات بين معقوفين
        const paras = txt.split(/\n+/).map(p => p.trim()).filter(p => p.length > 140 && !/^(الفهرس|المحتويات|فهرس)/.test(p));
        for (const p of paras) { const np = norm(p), sc = nk.filter(k => np.includes(k)).length; if (sc && (!best || sc > best.sc)) best = { sc, t: p, p: i + 1 }; }
        if (best && (best.sc >= 2 || i === x.pg - 1)) break;
      }
      if (best) return { t: best.t.length > 520 ? best.t.slice(0, 500).replace(/\s+\S*$/, "") + "…" : best.t, p: best.p };
    } catch (e) { }
    return null;
  }
  async function furqan(q) {
    const D2 = await fqData(), I = D2.issues || [], it = I.find(x => x.k === q.i);
    if (!it) {
      return view_(head("قضايا الفرقان للناشئة", true) + `<h2 class="talat">🧭 قضايا الفرقان للناشئة</h2>
       <p>قضايا كبرى يحتاج الشاب المسلم إلى فهمها فهمًا صحيحًا يحفظه من الغلو والتفريط، كما قرّرها مشايخ الدعوة السلفية في كتبهم ودروسهم. لكل قضية مدخل مبسّط، ثم توجيهات المشايخ بنصوصها من كتبهم مع العزو، ثم كتب للقراءة وأسئلة للنقاش في الحلقة أو البيت.</p>
       <p class="note">هذا الباب لمرحلة «الناشئة» (١٥ سنة فما فوق) ويصلح لرواد العلم الكبار مع المربي. ويُستحسن قراءته مع شيخ أو مربٍّ يجيب عن الأسئلة.</p>
       <div class="talag">${I.map((x, k) => `<a class="talac" href="#/talaea/furqan?i=${x.k}"><i aria-hidden="true">${toAr(k + 1)}</i><b>${esc(x.n)}</b><span>${esc(x.intro.slice(0, 110))}…</span></a>`).join("")}</div>
       <p><a class="btn" href="#/furqan">قسم قضايا الفرقان كاملًا (للكبار)</a> <a class="btn" href="#/talaea/track?k=t4">مرحلة الناشئة</a></p></div>`);
    }
    const k = I.indexOf(it), nb = I[k + 1], pv = I[k - 1], fqi = typeof FURQAN !== "undefined" ? FURQAN.findIndex(x => x[0] === it.fq[0]) : -1;
    view_(head("قضايا الفرقان للناشئة — " + it.n, true) + `<p><a href="#/talaea/furqan">🧭 قضايا الفرقان للناشئة</a> ›</p><h2 class="talat">${esc(it.n)}</h2>
     <div class="card fqintro"><b>مدخل</b><p>${esc(it.intro)}</p></div>
     <h3>معالم في القضية</h3><ul class="fqpts">${it.pts.map(p => `<li>${esc(p)}</li>`).join("")}</ul>
     <h3>توجيهات مشايخ الدعوة وآراؤهم من كتبهم</h3><p class="mut">نصوص منقولة بألفاظها من كتب مشايخ الدعوة ومقالاتهم في المكتبة، مع رابط الصفحة لقراءة السياق كاملًا.</p>
     <div id="fqq"><p class="mut">جارٍ جمع التوجيهات…</p></div>
     <h3>اقرأ للمشايخ في هذه القضية</h3><div id="fqb" class="mut">…</div>
     <h3>أسئلة للنقاش</h3><ol class="fqqs">${it.qs.map(x => `<li>${esc(x)}</li>`).join("")}</ol>
     <p><a class="btn p" href="#/ask?q=${encodeURIComponent("ما توجيهات مشايخ الدعوة السلفية للشباب في " + it.n + "؟")}">💬 اسأل المكتبة عن هذه القضية</a>${fqi >= 0 ? ` <a class="btn" href="#/furqan/${fqi + 1}">كل مواد القضية</a>` : ""}</p>
     <nav class="row" style="justify-content:space-between">${pv ? `<a class="btn s" href="#/talaea/furqan?i=${pv.k}">→ ${esc(pv.n)}</a>` : "<span></span>"}${nb ? `<a class="btn s" href="#/talaea/furqan?i=${nb.k}">${esc(nb.n)} ←</a>` : ""}</nav></div>`);
    const F = typeof fqLoad === "function" ? await fqLoad().catch(() => null) : null, pool = fqPool(it, F);
    const box = $("#fqb"); if (box) { box.className = ""; box.innerHTML = pool.slice(0, 10).map(x => anyCard(x.b)).join("") + (pool.length > 10 ? `<p class="mut">و${toAr(pool.length - 10)} مادة أخرى في <a href="#/furqan/${fqi + 1}">قسم قضايا الفرقان</a>.</p>` : "") || '<p class="note">تُضاف المواد هنا تلقائيًّا كلما رُفع في المكتبة ما يتصل بهذه القضية.</p>'; }
    // التوجيهات: مقتطف من كل كتاب (شيخ واحد لا يتكرر أكثر من مرتين)، والأولوية للكتب ثم المقالات والفتاوى
    const cand = pool.slice().sort((x, y) => (kindOf(x.b) === "book" ? 0 : 1) - (kindOf(y.b) === "book" ? 0 : 1) || (y.sc || 999) - (x.sc || 999)).slice(0, 24), per = {}, got = [];
    for (const x of cand) {
      if (got.length >= 6 || parse().p[1] !== "furqan") break;
      if ((per[x.b.authorId] || 0) >= 2) continue;
      const r = await fqQuote(x, it.kw); if (!r) continue;
      per[x.b.authorId] = (per[x.b.authorId] || 0) + 1; got.push({ x, r });
      const el = $("#fqq"); if (el) el.innerHTML = got.map(({ x, r }) => `<blockquote class="fqq">${esc(r.t)}<footer>— ${esc(A(x.b.authorId).name || "")}، <a href="#/book/${encodeURIComponent(x.b.id)}/${r.p}">«${esc(x.b.setTitle || x.b.title)}»${kindOf(x.b) === "book" ? "، ص " + toAr(r.p) : ""}</a></footer></blockquote>`).join("");
    }
    const el = $("#fqq"); if (el && !got.length) el.innerHTML = '<p class="note">لم تُجمع نصوص بعد لهذه القضية؛ اقرأ المواد أدناه، وتُضاف التوجيهات تلقائيًّا كلما زادت كتب المشايخ فيها.</p>';
  }

  /* ---------- المنهج العلمي والتربوي (data/tala-manhaj.json): «الأساس» ثم «البنيان» ثم «البداية» للشيخ مصطفى دياب،
     ودروس كل مستوى من فهرس الكتاب مصنفة بموادها، ثم التدعيم التربوي من مقالات الشيخ والأستاذ محمود عمارة بأنشطة ---------- */
  let MJ = null;
  // أيقونات أبواب المنهج المرسومة (الدفعة هـ): مفتاح الباب ← ملف art/tala/tala-<name>.webp
  const TALAI = { quran: "kalam", hadith: "hadith", aqida: "aqidah", fiqh: "fiqh", sira: "sira", adab: "adab", adhkar: "adhkar", lugha: "lugha", kawn: "kawn", riddle: "lughaz", other: "mutanawwi" };
  const mj = async () => MJ || (MJ = await fetch("data/tala-manhaj.json").then(r => r.ok ? r.json() : null).catch(() => null));
  /* عناوين الدروس من فهرس الكتاب المصور: يُنظَّف العنوان من الأرقام والرموز، وتُستبعد التدريبات والأسئلة ورؤوس الأبواب المتكررة */
  const EXW = /^(ال)?(أهداف|اهداف|زهداف|مناقشة|تفسير الإجمالي|مقدمة|أساس|أسئلة|تدريبات|تمارين|أنشطة|نشاط|معاني الكلمات|غريب الحديث|لغة الحديث|شرح الحديث)|^(صل|صِل|اختر|ضع|أكمل|اكمل|ظلل|مع معلمك|هداية الآيات|من هداية|منهج علمي|كلام رب[يى]|رتب|مرر|لو[ّ]?ن|اذكر|أذكر|اكتب|كون|حدد|ناقش|اشرح|كرر|هات|عدد|علل|استخرج|فسر|أجب|اجب|ارسم|احفظ|بي[ّ]?ن|وضح|صحح|من (راوي|هذا الحديث|وحي|فوائد|آثار|آداب)|تذكر|لا تنس|يا بني|أدبني ربي|هذا خلق الله|عقيدة المسلم|حديث النبي|مكية|مدنية|كل آية|هل |ما |فيم|كيف|متى|أين|وأخير|وقفة|أن |بالحوار|رأيت|علق|مع أصدقائك|المعنى الإجمالي|الفوائد|وبكل|وإذا |فسبحان|لبخيل|كالث|عاشر[ًا]*:|تاسع[ًا]*:|أول[ًا]*:? ?كلام|ثاني[ًا]*:|ثالث[ًا]*:|رابع[ًا]*:|خامس[ًا]*:|سادس[ًا]*:|سابع[ًا]*:|ثامن[ًا]*:)/;
  const lsTitle = t => String(t || "").replace(/[©®|@_*•❶-❿➊-➓﴾﴿]+/g, " ").replace(/[\u200e\u200f]/g, "").replace(/\s+/g, " ").trim()
    .replace(/^[-–—.)(\s]*[\d٠-٩]*\s*[-–—.)(\s]*(?=[^\d٠-٩\s])/, "").replace(/\s*\/?\s*[\d٠-٩]?[:：.،\s]*$/, "").replace(/^([^(]*)\)$/, "$1").trim();
  function lessons(M, b) {
    const subj = M.subjects.map(s => [s[0], s[1], s[2], new RegExp(s[3])]), out = [], seen = new Set();
    (b.toc || []).forEach(t => { const tt = lsTitle(t.t), bare = tt.replace(/[\u064b-\u0652]/g, "");
      if (bare.length < 4 || bare.length > 70 || /[؟?"]|\.{3}|…|[a-zA-Z~^<>]|[\d٠-٩]{2,}|- -/.test(bare) || EXW.test(bare) || seen.has(bare)) return;
      const s = subj.find(x => x[3].test(tt)); if (!s) return; seen.add(bare); out.push({ t: tt, p: t.p, s }); });
    return out;
  }
  const actsFor = g => /قص|الأمين|أعلام|حكاي/.test(g) ? [["🎭", "مثّل القصة مع إخوتك أو احكها لأسرتك"], ["❓", "أجب: من البطل؟ ماذا فعل؟ ماذا تعلمت منه؟"], ["🎨", "ارسم أجمل مشهد في القصة"]]
    : /أوقف الشمس|محاسب/.test(g) ? [["📋", "جدول المحاسبة: سجّل كل ليلة هل حققت سؤال المقال اليوم (سبعة أيام)"], ["⭐", "نجمة عن كل يوم تحققه"], ["👥", "ادعُ صديقًا ليحاسب نفسه معك"]]
    : [["✍️", "اكتب فائدتين من المقال في دفترك"], ["🤝", "طبّق النصيحة اليوم واحكِ لوالديك ماذا حدث"], ["💬", "ناقشها مع أسرتك على العشاء"]];
  async function manhajHome() {
    const M = await mj(); if (!M) return "";
    return `<section class="card mjhome"><h3>📘 المنهج العلمي والتربوي للطلائع</h3><p class="mut">${esc(M.intro)}</p>
      <div class="mjser">${M.series.filter(s => !locked() || (s.stage || "") === kid().track || (s.levels || []).some(l => l.stage === kid().track)).map(s => { const on = s.set && lib.books.some(b => b.set === s.set); return `<a class="mjs${on ? "" : " soon"}" href="#/talaea/manhaj?k=${locked() ? kid().track : s.stage || (s.levels[0] || {}).stage || "t1"}"><b>${esc(s.t)}</b><span>${esc(s.for)}</span><small>${on ? toAr(s.levels.length) + " مستويات" : "يُضاف قريبًا — وتعوّضه الآن التوجيهات التربوية"}</small></a>`; }).join("<i class='mjarr'>←</i>")}</div>
      <div class="chips">${vis().map(([k, n, a]) => `<a class="chip" href="#/talaea/manhaj?k=${k}">${esc(n)} <small>${esc(a.split("•")[0])}</small></a>`).join("")}</div></section>`;
  }
  async function manhaj(k) {
    const M = await mj(); if (!M) return view_(head("", true) + '<p class="note">المنهج غير متاح الآن.</p></div>');
    const t = D.tracks.find(x => x[0] === k) || D.tracks[0], done = (TKID.st().ml = TKID.st().ml || {});
    const sers = M.series.filter(s => s.stage === k || s.levels.some(l => l.stage === k));
    let body = "";
    for (const s of sers) {
      const lv = s.levels.filter(l => l.stage === k), vols = s.set ? lib.books.filter(b => b.set === s.set) : [];
      if (!vols.length) { body += `<div class="card mjsoon"><h3>📗 ${esc(s.t)} <small class="mut">— ${esc(s.for)}</small></h3><p>هذا الكتاب أساس المرحلة، ويُضاف إلى المكتبة قريبًا. وإلى ذلك الحين تجد أدناه التوجيهات التربوية والقصص والأنشطة التي تعوّضه، ثم سلّم القراءة من بقية المكتبة.</p></div>`; continue; }
      for (const l of lv) {
        const b = vols.find(v => +v.vol === l.vol); if (!b) continue;
        let full = b; try { full = await loadBook(b.id); } catch (e) { }
        const ls = lessons(M, full), by = {}; ls.forEach(x => (by[x.s[0]] = by[x.s[0]] || { s: x.s, l: [] }).l.push(x));
        const nDone = ls.filter(x => done[b.id + ":" + x.p]).length, rev = typeof tgated === "function" && tgated(b);
        body += `<div class="card mjlv"><h3>📗 ${esc(s.t)} — ${esc(l.t)} <small class="mut">${esc(l.age)}</small></h3>
          <p class="mut">${toAr(ls.length)} درسًا • أتممت ${toAr(nDone)} <span class="mbar"><i style="width:${ls.length ? Math.round(100 * nDone / ls.length) : 0}%"></i></span></p>
          ${rev ? `<p class="note">📖 تُفتح دروس هذا المستوى على صفحات الكتاب المطبوع نفسه حتى يكتمل تدقيق نصها.${Auth.user ? "" : ' <a href="#/account">سجّل الدخول</a> لعرضها، والتسجيل مجاني.'}</p>` : ""}
          ${Object.values(by).map(g => `<details class="mjsub"><summary>${TALAI[g.s[0]] ? `<img class="talic" src="art/tala/tala-${TALAI[g.s[0]]}.webp" alt="">` : g.s[2] + " "} <b>${esc(g.s[1])}</b> <span class="mut">(${toAr(g.l.length)})</span></summary><ol>${g.l.map(x => { const id = b.id + ":" + x.p; return `<li><a href="#/book/${esc(b.id)}/${x.p}">${esc(x.t)}</a> <span class="tvl" data-tvl="${esc(id)}"></span> <button class="lnk mjdone${done[id] ? " on" : ""}" data-mjd="${esc(id)}" aria-pressed="${!!done[id]}">${done[id] ? "✓ أتممته" : "أتممت الدرس ⭐"}</button></li>`; }).join("")}</ol></details>`).join("") || `<p><a class="btn" href="#/book/${esc(b.id)}/1">افتح الكتاب</a></p>`}
          <p><a class="btn s" href="#/book/${esc(b.id)}/1">📖 قراءة المستوى كاملًا</a> <a class="btn s" href="#/quizzes/${esc(b.id)}?l=easy">✅ اختبار المستوى</a></p></div>`;
      }
    }
    // وحدات من «المنة شرح اعتقاد أهل السنة» (الاتباع والتزكية) للمرحلتين الأكبر: نص الكتاب بموضعه، وأسئلة، ونشاط (tools/tala-minna.py)
    for (const u of ((M.units || {})[k] || [])) {
      const nD = u.ls.filter(l => done[u.b + ":" + l.p]).length;
      body += `<div class="card mjlv mjunit"><h3>📙 ${esc(u.t)} <small class="mut">— ${esc(u.from)}</small></h3>
        <p class="mut">${toAr(u.ls.length)} دروس • أتممت ${toAr(nD)} <span class="mbar"><i style="width:${Math.round(100 * nD / u.ls.length)}%"></i></span></p>
        ${u.ls.map((l, li) => { const id = u.b + ":" + l.p; return `<details class="mjsub"><summary><b>${toAr(li + 1)}. ${esc(l.t)}</b> <span class="mut">(ص ${toAr(l.p)}–${toAr(l.to)})</span> <span class="tvl" data-tvl="${esc(id)}"></span>${done[id] ? " ✓" : ""}</summary>
          <div class="mjpts"><p class="mut">من نص الكتاب:</p>${l.pts.map(([pg, t]) => `<blockquote>${esc(t)} <a href="#/book/${esc(u.b)}/${pg}" class="mut">[ص ${toAr(pg)}]</a></blockquote>`).join("")}</div>
          <p><a class="btn s p" href="#/book/${esc(u.b)}/${l.p}">📖 اقرأ الدرس في الكتاب</a></p>
          <div class="mjq">${l.q.map((q, qi) => `<div class="tmq"><p><b>${esc(q[0])}</b></p><div class="row">${[1, 2, 3].map(i => [Math.random(), i]).sort((a, b) => a[0] - b[0]).map(([, i]) => `<button class="btn tmo" data-mjq="${i === 1 ? 1 : 0}">${esc(q[i])}</button>`).join("")}</div></div>`).join("")}</div>
          ${l.act ? `<div class="mjacts"><span>🎯 ${esc(l.act)}</span></div>` : ""}
          <p><button class="lnk mjdone${done[id] ? " on" : ""}" data-mjd="${esc(id)}" aria-pressed="${!!done[id]}">${done[id] ? "✓ أتممته" : "أتممت الدرس ⭐"}</button></p></details>`; }).join("")}</div>`;
    }
    const sup = ((M.support || {})[k] || []).slice();
    { // ما يُستورد لاحقًا من مقالات الشيخ مصطفى دياب والأستاذ محمود عمارة يُضم تلقائيًا بحسب قسمه في «صوت السلف»
      const listed = new Set(Object.values(M.support || {}).flat().flatMap(g => g[1]).concat(M.parents || []));
      const STG = { t1: ["at10"], t2: ["at10", "st7", "at6"], t3: ["at9", "at7", "at5", "st7"], t4: ["at9", "at7", "at5", "at1"] };
      const more = lib.books.filter(b => isArt(b) && !b.hidden && (M.authors || ["w5", "w107"]).includes(b.authorId) && !listed.has(b.id) && STG[k].some(tp => inTopic(b, tp)) && !(k === "t1" && (b.n || 0) > 3000));
      if (more.length) sup.push(["مقالات أخرى للطلائع", more.slice(-30).reverse().map(b => b.id)]);
    }
    body += sup.length ? `<h3>🌱 التدعيم التربوي: قصص وتوجيهات وأنشطة</h3><p class="mut">من مقالات الطلائع وكتبها، مع نشاط عملي لكل مجموعة.</p>${sup.map(([g, ids]) => { const it = ids.map(id => B(id)).filter(Boolean); if (!it.length) return ""; return `<div class="card mjgrp"><h4>${esc(g)}</h4><ol class="mjarts">${it.map(x => `<li><a href="#/book/${esc(x.id)}/1">${esc(x.title)}</a> <span class="tvl" data-tvl="${esc(x.id)}:1"></span>${done["a:" + x.id] ? " ✓" : ""}</li>`).join("")}</ol>
      <div class="mjacts">${actsFor(g).map(([i, a]) => `<span>${i} ${esc(a)}</span>`).join("")}</div></div>`; }).join("")}` : "";
    const par = [...new Set((M.parents || []).concat(lib.books.filter(b => isArt(b) && !b.hidden && b.authorId === "w107" && inTopic(b, "at10")).map(b => b.id)))].map(id => B(id)).filter(Boolean);
    body += par.length ? `<details class="card"><summary><b>👪 للوالدين والمربين</b></summary><ul>${par.map(x => `<li><a href="#/book/${esc(x.id)}/1">${esc(x.title)}</a> <span class="mut">— ${esc(A(x.authorId).name)}</span></li>`).join("")}</ul></details>` : "";
    body += (M.soon || []).length ? `<p class="mut">قريبًا في القسم: ${M.soon.map(esc).join("؛ ")}.</p>` : "";
    view_(head(t[1] + " — " + t[2], true) + `<nav class="chips">${vis().map(([kk, n]) => `<a class="chip${kk === k ? " x" : ""}" href="#/talaea/manhaj?k=${kk}">${esc(n)}</a>`).join("")}</nav><h2 class="talat">📘 منهج ${esc(t[1])}</h2>${body}
      <p><a class="btn" href="#/talaea/ladder?k=${k}">📚 ثم سُلّم القراءة من بقية المكتبة</a> <a class="btn" href="#/talaea/track?k=${k}">🎮 الألعاب والأنشطة</a></p></div>`);
  }
  document.addEventListener("click", e => { const b = e.target.closest("[data-mjq]"); if (!b || b.disabled) return; const box = b.closest(".tmq"), ok = b.dataset.mjq === "1";
    b.classList.add(ok ? "right" : "wrong"); if ((typeof TSFX !== "undefined")) { if (ok) TSFX.right(); else TSFX.wrong(); } box.querySelectorAll("[data-mjq]").forEach(x => { if (x.dataset.mjq === "1") x.classList.add("right"); x.disabled = true; }); if (ok) star(1); });
  document.addEventListener("click", e => { const b = e.target.closest("[data-mjd]"); if (!b) return; e.preventDefault(); const d = (TKID.st().ml = TKID.st().ml || {}), id = b.dataset.mjd; if (d[id]) delete d[id]; else { d[id] = 1; star(1); } saveS(); b.classList.toggle("on", !!d[id]); b.setAttribute("aria-pressed", !!d[id]); b.textContent = d[id] ? "✓ أتممته" : "أتممت الدرس ⭐"; });
  // دروس مستويات المنهج لاختيارها مصدرًا للمقاطع المرئية (talavid.js): السلاسل ومستوياتها، ودروس المجلد بصفحاتها ومادتها
  async function mjLessons(bid) { const M = await mj(); if (!M) return []; let full = B(bid); try { full = await loadBook(bid); } catch (e) { } if (!full) return [];
    const toc = (full.toc || []).map(t => t.p).filter(Boolean).sort((a, b) => a - b), n = (full.pages || []).length || full.n || 9999;
    return lessons(M, full).map(x => { const nx = toc.find(p => p > x.p); return { t: x.t, p: x.p, z: Math.min(nx ? nx - 1 : n, x.p + 10), s: x.s[0], sn: x.s[1], si: x.s[2] }; }); }
  return { view: show, admin, autoTala, mj, mjLessons, axk: k => TL ? axChips((TL.kinds || {})[k]) : "" };
})();
