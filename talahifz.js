/* ركن «حفظ القرآن» في الطلائع (#/talaea/hifz) — المرحلة الأولى من ركني الحفظ (القرآن ثم السنة).
   - الأوراد لكل مرحلة من data/tala-hifz.json (يُولَّد من data/quran): ٦–٨ جزء عمّ (من الأقصر)، ٩–١٢ جزء تبارك (٢٩)، ١٢–١٥ الجزء ٢٨ (فيكتمل للطفل آخر ثلاثة أجزاء)،
     ١٥–٢٠ ربع سورة يس. حدود الأوراد اقتراح تربوي.
   - «ورد اليوم»: الورد الجديد، وما حان وقت مراجعته (مراجعة متباعدة: ١ ثم ٣ ثم ٧ ثم ١٤ ثم ٣٠ يومًا).
   - خطوات الحفظ: استمع وكرّر، اقرأ، اقرأ مع إخفاء (ربع/نصف/ثلاثة أرباع/الكل)، سمّع بمحرك التسميع الموحَّد (TASMEE في voice.js)، أكمل الآية.
   - التقدم في ملف الطفل: S.talaK[معرّف الطفل].hf (ويُزامَن كبقية تقدمه). لا أسماء مشايخ ولا قرّاء في الواجهة؛ نص القرآن من data/quran/uthmani.json. */
const TLQ = (() => {
  let P = null, Q = null, CTX = {};
  const load = async () => { if (!P) P = await fetch("data/tala-hifz.json").then(r => r.json()); if (!Q) Q = (await fetch("data/quran/uthmani.json").then(r => r.json())).suras; };
  const iso = (d = 0) => { const t = new Date(); t.setDate(t.getDate() + d); return t.toISOString().slice(0, 10); };
  const kidId = () => (S.tala || {}).cur || (((S.tala || {}).kids || [])[0] || {}).id || "_";
  const st = () => { const K = (S.talaK = S.talaK || {}), id = kidId(); const k = (K[id] = K[id] || {}); const h = (k.hf = k.hf || { m: {}, log: [], streak: 0, last: "", rep: {} }); h.m = h.m || {}; h.log = h.log || []; h.rep = h.rep || {}; return h; };
  const save = () => { saveS(); try { Prefs.push(); } catch (e) { } };
  const STG = { t1: "المستكشفون الصغار (٦–٨)", t2: "براعم المعرفة (٩–١٢)", t3: "رواد العلم (١٢–١٥)", t4: "فرسان الهمة (١٥–٢٠)" };
  const GOAL = { t1: "جزء عمّ", t2: "جزء تبارك", t3: "الجزء الثامن والعشرون، فيكتمل لك آخر ثلاثة أجزاء", t4: "ربع سورة يس" };
  const stage = q => (q && /^t[1-4]$/.test(q.k || "") ? q.k : ((CTX.kid && CTX.kid()) || {}).track) || (S.talaH || {}).stage || "t1";
  const units = k => (P.stages[k] || []);
  const byId = id => { for (const k of Object.keys(P.stages)) { const u = P.stages[k].find(x => x.id === id); if (u) return u; } return null; };
  // نص uthmani.json يبدأ أول آية من كل سورة (عدا الفاتحة والتوبة) بالبسملة: تُحذف كلماتها الأربع لتبقى الآية نفسها
  const text = u => Q[u.s - 1].ayat.slice(u.a - 1, u.b).map((t, i) => { if (u.a + i === 1 && u.s !== 1 && u.s !== 9) { const w = t.replace(/^\uFEFF/, "").split(/\s+/); if (/^بس/.test(w[0].replace(/[ً-ٰٟـ]/g, "")) && w.length > 4) return w.slice(4).join(" "); } return t; });
  // القرّاء: المصحف المعلّم للحصري (مجموعة everyayah.com)؛ والعفاسي تلاوة مرتّلة عادية من المجموعة نفسها، إذ لا مصحف معلّم للعفاسي في everyayah (مقيس).
  const RECS = [["Husary_Muallim_128kbps", "الحصري — المصحف المعلّم"], ["Alafasy_128kbps", "مشاري العفاسي — ترتيل"]];
  const LSg = (k, d) => { try { const v = localStorage.getItem("tq_" + k); return v == null ? d : v; } catch (e) { return d; } }, LSs = (k, v) => { try { localStorage.setItem("tq_" + k, v); } catch (e) { } };
  const rec = () => { const r = LSg("rec", RECS[0][0]); return RECS.some(x => x[0] === r) ? r : RECS[0][0]; };
  const cfg = () => ({ speed: +LSg("speed", 1) || 1, ra: +LSg("ra", 1) || 1, rp: +LSg("rp", 3) || 3 });
  const aurl = (s, a) => `https://everyayah.com/data/${rec()}/${String(s).padStart(3, "0")}${String(a).padStart(3, "0")}.mp3`;
  const INTV = [1, 3, 7, 14, 30];
  const dueList = () => { const m = st().m, t = iso(); return Object.entries(m).filter(([, x]) => x.due && x.due <= t).sort((a, b) => a[1].due.localeCompare(b[1].due)).map(([id]) => byId(id)).filter(Boolean); };
  const current = k => units(k).find(u => !st().m[u.id]);
  const mastered = k => units(k).filter(u => st().m[u.id]).length;
  const ar = n => (typeof toAr === "function" ? toAr(n) : n);
  const bar = (a, b) => `<div class="hfbar"><i style="width:${b ? Math.round(100 * a / b) : 0}%"></i></div>`;
  const head = (t, back) => CTX.head ? CTX.head(t, back) : "";

  function home(q) {
    const k = stage(q), U = units(k), cur = current(k), due = dueList(), h = st(), m = mastered(k);
    const pace = (P.program[k] || {}).new || "";
    const dueH = due.length ? due.slice(0, 4).map(u => `<a class="hfi" href="#/talaea/hifz?u=${u.id}&r=1"><b>${esc(u.t)}</b><small>الآيات ${ar(u.a)}–${ar(u.b)} • مراجعة اليوم</small></a>`).join("") : '<p class="mut">لا مراجعة مستحقة اليوم، أحسنت! 🌟</p>';
    CTX.view_(head("حفظ القرآن") + `<section class="hfq hf-home"><h2 class="talat">🌙 ركن حفظ القرآن</h2>
      <p class="mut">مرحلتك: ${esc(STG[k])}. هدفك: <b>${esc(GOAL[k])}</b>. ${esc(pace)}.</p>
      <div class="hfcard hfnew"><small>ورد اليوم (الجديد)</small>${cur ? `<h3>${esc(cur.t)} — الآيات ${ar(cur.a)} إلى ${ar(cur.b)}</h3><div class="row"><a class="btn p" href="#/talaea/hifz?u=${cur.id}">ابدأ الحفظ ▶</a><a class="btn s" href="#/mushaf/p/${cur.p}">📖 صفحة المصحف</a></div>` : '<h3>أتممت أوراد مرحلتك! 🎉</h3><p class="mut">راجع ما حفظت، أو جرّب أوراد مرحلة أخرى من الأسفل.</p>'}</div>
      <div class="hfcard"><small>مراجعة اليوم</small>${dueH}${due.length > 4 ? `<p class="mut">و${ar(due.length - 4)} أخرى في الأيام القادمة.</p>` : ""}</div>
      <div class="hfcard"><small>تقدمك</small><p><b>${ar(m)}</b> من ${ar(U.length)} وردًا${h.streak ? ` • 🔥 ${ar(h.streak)} يومًا متتاليًا` : ""}</p>${bar(m, U.length)}</div>
      <details class="hfcard"><summary>كل أوراد مرحلتي (${ar(U.length)})</summary><div class="hflist">${U.map(u => `<a class="hfi${st().m[u.id] ? " ok" : ""}" href="#/talaea/hifz?u=${u.id}"><b>${esc(u.t)}</b><small>${ar(u.a)}–${ar(u.b)}${st().m[u.id] ? " ✓" : ""}</small></a>`).join("")}</div></details>
      <p class="mut">برنامج المراجعة: بعد حفظ الورد تعود إليه بعد يوم، ثم ٣ أيام، ثم أسبوع، ثم أسبوعين، ثم شهر. <a href="#/talaea?s=all">عودة إلى الطلائع</a></p>
      <p class="mut"><small>المراحل: ${Object.keys(STG).map(x => `<a href="#/talaea/hifz?k=${x}">${esc(STG[x])}</a>`).join(" • ")}</small></p></section>`);
  }

  // إخفاء حسب المستوى: كلمات ثابتة لكل ورد (مرتبة بتجزئة الموضع) لتبقى المخفية نفسها عند إعادة الفتح
  const hideSet = (n, lvl) => { const s = new Set(); for (let i = 0; i < n; i++) if (((i * 7 + 3) % 4) < lvl) s.add(i); return s; };
  function words(u, lvl) { let i = 0; const H = hideSet(99999, lvl);
    return text(u).map((t, j) => `<span class="hfay">${t.split(/\s+/).filter(Boolean).map(w => { const k = i++, hid = lvl > 0 && H.has(k); return `<span class="qw${hid ? " hfh" : ""}" data-s="${u.s}" data-a="${u.a + j}" data-hf="${hid ? 1 : 0}">${esc(w)}</span>`; }).join(" ")} <span class="hfn">﴿${ar(u.a + j)}﴾</span></span>`).join(" "); }

  function unit(q) {
    const u = byId(q.u); if (!u) return home(q); const lvl = +q.lv || 0, h = st(), is = !!h.m[u.id], rv = q.r === "1";
    setTimeout(() => gharib(u), 50);
    CTX.view_(head(u.t) + `<section class="hfq"><p><a href="#/talaea/hifz?k=${u.id.split("-")[0]}">← ركن الحفظ</a></p><h2 class="talat">${esc(u.t)} <small>الآيات ${ar(u.a)}–${ar(u.b)}</small></h2>
      <div class="hfcard"><div class="row"><button class="btn p" data-tq="play" data-u="${u.id}">🔊 استمع</button><button class="btn s" data-tq="stopa">■ إيقاف</button><span class="hfrep">أتممتُ: <b id="hfrc">${ar(0)}</b> مرة</span></div>
        <div class="row hfctl"><label>القارئ <select data-tq="rec">${RECS.map(([k, n]) => `<option value="${k}"${rec() === k ? " selected" : ""}>${n}</option>`).join("")}</select></label>
          <label>السرعة <select data-tq="speed">${[[.7, "بطيئة ٠٫٧"], [.85, "٠٫٨٥"], [1, "عادية"], [1.15, "١٫١٥"], [1.3, "سريعة ١٫٣"]].map(([v, n]) => `<option value="${v}"${cfg().speed === v ? " selected" : ""}>${n}</option>`).join("")}</select></label>
          <label>تكرار كل آية <select data-tq="ra">${[1, 2, 3, 5].map(v => `<option value="${v}"${cfg().ra === v ? " selected" : ""}>${ar(v)}</option>`).join("")}</select></label>
          <label>تكرار الورد <select data-tq="rp">${[1, 3, 5, 10].map(v => `<option value="${v}"${cfg().rp === v ? " selected" : ""}>${ar(v)}</option>`).join("")}</select></label></div>
        <div class="row hflv">${["إظهار الكل", "إخفاء ربع", "إخفاء نصف", "ثلاثة أرباع"].map((n, i) => `<a class="chip${lvl === i ? " x" : ""}" href="#/talaea/hifz?u=${u.id}&lv=${i}${rv ? "&r=1" : ""}">${n}</a>`).join("")}</div>
        <div class="qtext hfwords hfboard" dir="rtl">${words(u, lvl)}</div><p class="mut">${lvl ? "اضغط الكلمة المخفية لتراها بعد أن تتذكرها." : "استمع وكرّر، ثم اختر «إخفاء» لتختبر نفسك."}</p>
        <div class="row"><button class="btn tsmbtn" data-act="tsm-start" data-root=".hfq" data-key="tala:${u.id}" data-title="${esc(u.t)} ${ar(u.a)}–${ar(u.b)}">🎙 سمِّع بصوتك</button><button class="btn s" data-tq="cloze" data-u="${u.id}">🧩 أكمل الآية</button><a class="btn s" href="#/mushaf/p/${u.p}">📖 في المصحف</a></div><div id="hfz"></div><p class="mut"><small>الصوت من مجموعة everyayah.com (بثٌّ مباشر بلا نسخ).</small></p></div>
      <div class="hfcard"><small>معاني الكلمات (من كتاب «السراج في غريب القرآن»)</small><div id="hfg"><p class="mut">جارٍ التحميل…</p></div></div>
      <div class="hfcard">${rv ? `<small>كيف كانت مراجعتك؟</small><div class="row"><button class="btn p" data-tq="grade" data-u="${u.id}" data-g="3">😀 سهلة</button><button class="btn" data-tq="grade" data-u="${u.id}" data-g="2">🙂 تردّدت</button><button class="btn s" data-tq="grade" data-u="${u.id}" data-g="1">😅 نسيت</button></div>`
        : is ? `<p>✓ حفظتَ هذا الورد. موعد مراجعته: ${esc((h.m[u.id] || {}).due || "")}</p>` : `<button class="btn p" data-tq="done" data-u="${u.id}">✅ حفظتُه بإذن الله</button>`}</div></section>`);
  }

  let AU = null, REP = 0, RUN = 0;
  // تشغيل الورد: لكل آية ra مرات، وللورد كله rp مرات (أو آية واحدة فقط)، بسرعة محددة؛ الصوت من everyayah.com مباشرة (بلا نسخ)
  function play(id, only) { const u = byId(id); if (!u) return; stopa(); const c = cfg(), from = only == null ? u.a : u.a + only, to = only == null ? u.b : u.a + only, my = ++RUN; let a = from, r = 0, pr = 0; AU = new Audio(); AU.playbackRate = c.speed;
    const nx = () => { if (!AU || my !== RUN) return; if (a > to) { pr++; REP++; const e = document.getElementById("hfrc"); if (e) e.textContent = ar(REP); if (pr < (only == null ? c.rp : 1)) { a = from; r = 0; } else { document.querySelectorAll(".hfay.on").forEach(x => x.classList.remove("on")); if (only == null) toast("ما شاء الله! أتممت التكرار 🌟"); return; } }
      document.querySelectorAll(".hfay").forEach(x => x.classList.toggle("on", u.a + (+x.dataset.i) === a)); AU.src = aurl(u.s, a); AU.playbackRate = c.speed; AU.play().catch(() => toast("تعذّر تشغيل الصوت؛ تحقق من الاتصال")); r++; if (r >= c.ra) { r = 0; a++; } };
    AU.onended = nx; AU.onerror = () => toast("تعذّر تحميل الصوت"); nx(); }
  function stopa() { RUN++; if (AU) { AU.onended = null; AU.pause(); AU = null; } }
  // معاني الكلمات من «السراج»: data/quran/tafsir/siraj/<سورة>.json ← {آية: [[كلمة، معنى]…]}
  async function gharib(u) { const el = document.getElementById("hfg"); if (!el) return; let g = {}; try { g = await fetch("data/quran/tafsir/siraj/" + u.s + ".json").then(r => r.ok ? r.json() : {}); } catch (e) { } const L = []; for (let k = u.a; k <= u.b; k++) (Array.isArray(g[k]) ? g[k] : []).forEach(([w, m]) => w && m && L.push([w, m, k]));
    el.innerHTML = L.length ? `<dl class="qgr">${L.map(([w, m, k]) => `<dt>﴿${esc(w)}﴾ <small class="mut">(${ar(k)})</small></dt><dd>${esc(m)}</dd>`).join("")}</dl>` : '<p class="mut">لا كلمات غريبة في هذا الورد في «السراج».</p>'; }
  // أكمل الآية: كلمة مخفية من آيات الورد مع ثلاثة خيارات (من كلمات الورد نفسه)
  function cloze(id) { const u = byId(id), box = document.getElementById("hfz"); if (!u || !box) return; const ay = text(u).map(t => t.split(/\s+/).filter(Boolean)), pool = [...new Set(ay.flat())];
    const i = Math.floor(Math.random() * ay.length), a = ay[i], j = Math.min(a.length - 1, 1 + Math.floor(Math.random() * Math.max(1, a.length - 1))), ans = a[j], wrong = pool.filter(w => w !== ans).sort(() => Math.random() - .5).slice(0, 2), ch = [ans, ...wrong].sort(() => Math.random() - .5);
    box.innerHTML = `<div class="hfcloze"><p class="qtext" dir="rtl">${a.map((w, k) => k === j ? '<span class="hfblank">＿＿＿</span>' : esc(w)).join(" ")}</p><div class="row">${ch.map(w => `<button class="btn" data-tq="pick" data-ok="${w === ans ? 1 : 0}">${esc(w)}</button>`).join("")}</div></div>`; }
  function done(id) { const h = st(), t = iso(); h.m[id] = { d: t, last: t, lvl: 0, due: iso(INTV[0]) }; if (h.last !== t) { h.streak = h.last === iso(-1) ? (h.streak || 0) + 1 : 1; h.last = t; } h.log.push([t, id, "n"]); h.log = h.log.slice(-300); save(); if (CTX.star) CTX.star(3); toast("🌟 ما شاء الله! ثلاث نجوم"); if (typeof TSFX !== "undefined") TSFX.done(); location.hash = "#/talaea/hifz"; }
  function grade(id, g) { const h = st(), x = h.m[id]; if (!x) return; const t = iso(); x.last = t; x.lvl = g === 3 ? Math.min(INTV.length - 1, (x.lvl || 0) + 1) : g === 2 ? (x.lvl || 0) : 0; x.due = iso(INTV[x.lvl]); if (h.last !== t) { h.streak = h.last === iso(-1) ? (h.streak || 0) + 1 : 1; h.last = t; } h.log.push([t, id, "r" + g]); h.log = h.log.slice(-300); save(); if (CTX.star) CTX.star(g === 3 ? 2 : 1); toast(g === 3 ? "ممتاز! ⭐⭐" : "بارك الله فيك ⭐"); location.hash = "#/talaea/hifz"; }

  document.addEventListener("click", e => {
    const w = e.target.closest(".hfwords .hfh"); if (w) { w.classList.remove("hfh"); return; }
    const b = e.target.closest("[data-tq]"); if (!b) return; const a = b.dataset.tq;
    if (a === "play") play(b.dataset.u); else if (a === "pa") play(b.dataset.u, +b.dataset.j); else if (a === "stopa") stopa(); else if (a === "cloze") cloze(b.dataset.u); else if (a === "done") done(b.dataset.u); else if (a === "grade") grade(b.dataset.u, +b.dataset.g);
    else if (a === "pick") { const ok = b.dataset.ok === "1"; b.classList.add(ok ? "hfok" : "hfno"); if (ok) { toast("أحسنت ⭐"); if (CTX.star) CTX.star(1); setTimeout(() => { const z = document.querySelector("[data-tq=cloze]"); if (z) cloze(z.dataset.u); }, 900); } else toast("حاول مرة أخرى"); }
  });
  document.addEventListener("change", e => { const t = e.target.closest("select[data-tq]"); if (!t) return; LSs(t.dataset.tq, t.value); if (AU && t.dataset.tq === "speed") AU.playbackRate = +t.value; });
  addEventListener("hashchange", stopa);

  async function view(q, ctx) { CTX = ctx || CTX; await load(); return q.u ? unit(q) : home(q); }
  return { view, due: () => P ? dueList().length : 0 };
})();
