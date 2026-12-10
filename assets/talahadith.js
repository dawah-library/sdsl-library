/* ركن «حفظ الحديث» في الطلائع (#/talaea/hadith) — الركن الثاني بعد حفظ القرآن، بالمنطق نفسه.
   - الأحاديث من data/tala-hadith.json (يُولَّد بـ tools/tala-hadith-build.py): النص كما في كتابه بلا تعديل، والعزو برقم الحديث.
   - مراحل: ١٥–٢٠ جوامع الكلم من الأربعين؛ ومراحل ٦–١٥ تُضاف من «الأساس» و«البنيان» حين تُستخرج مواضعها (قيد العمل، تظهر «قريبًا»).
   - ورد اليوم والمراجعة المتباعدة (١ ثم ٣ ثم ٧ ثم ١٤ ثم ٣٠ يومًا)، إخفاء بالمستويات، تسميع بمحرك TASMEE، أكمل الكلمة، نجوم. بلا أسماء مشايخ ولا روابط خارجية.
   - التقدم في S.talaK[معرّف الطفل].hd. */
const TLHD = (() => {
  let P = null, CTX = {};
  const HZ = { "\uFD41": "رضي الله عنه", "\uFD42": "رضي الله عنها", "\uFD43": "رضي الله عنهم", "\uFD44": "رضي الله عنهما", "\uFD47": "عليه السلام", "\uFD48": "عليها السلام", "\uFD49": "عليهم السلام", "\uFD4A": "عليهما السلام", "\uFD4E": "عز وجل" }, hz = t => String(t || "").replace(/\s*[\uFD41-\uFD4A\uFD4E]/g, c => " " + (HZ[c.trim()] || ""));
  const load = async () => { if (!P) { P = await fetch("data/tala-hadith.json").then(r => r.json()); Object.values(P.stages).forEach(l => l.forEach(u => { u.m = hz(u.m); })); } };
  const iso = (d = 0) => { const t = new Date(); t.setDate(t.getDate() + d); return t.toISOString().slice(0, 10); };
  const kidId = () => (S.tala || {}).cur || (((S.tala || {}).kids || [])[0] || {}).id || "_";
  const st = () => { const K = (S.talaK = S.talaK || {}), id = kidId(); const k = (K[id] = K[id] || {}); const h = (k.hd = k.hd || { m: {}, log: [], streak: 0, last: "" }); h.m = h.m || {}; h.log = h.log || []; return h; };
  const save = () => { saveS(); try { Prefs.push(); } catch (e) { } };
  const STG = { t1: "المستكشفون الصغار (٦–٨)", t2: "براعم المعرفة (٩–١٢)", t3: "رواد العلم (١٢–١٥)", t4: "فرسان الهمة (١٥–٢٠)" };
  const stage = q => (q && /^t[1-4]$/.test(q.k || "") ? q.k : ((CTX.kid && CTX.kid()) || {}).track) || "t4";
  const units = k => P.stages[k] || [];
  const byId = id => { for (const k of Object.keys(P.stages)) { const u = P.stages[k].find(x => x.id === id); if (u) return u; } return null; };
  const INTV = [1, 3, 7, 14, 30];
  const ar = n => (typeof toAr === "function" ? toAr(n) : n);
  const dueList = () => { const m = st().m, t = iso(); return Object.entries(m).filter(([, x]) => x.due && x.due <= t).sort((a, b) => a[1].due.localeCompare(b[1].due)).map(([id]) => byId(id)).filter(Boolean); };
  const current = k => units(k).find(u => !st().m[u.id]);
  const mastered = k => units(k).filter(u => st().m[u.id]).length;
  const head = (t, back) => CTX.head ? CTX.head(t, back) : "";
  const prev = u => { const w = u.m.split(/\s+/); return w.slice(0, 7).join(" ") + (w.length > 7 ? " …" : ""); };
  const bar = (a, b) => `<div class="hfbar"><i style="width:${b ? Math.round(100 * a / b) : 0}%"></i></div>`;

  function home(q) {
    const k = stage(q), U = units(k), cur = current(k), due = dueList().filter(u => U.some(x => x.id === u.id)), h = st(), m = mastered(k);
    if (!U.length) return CTX.view_(head("حفظ الحديث") + `<section class="hfq hf-home"><h2 class="talat">📜 ركن حفظ الحديث</h2><p>أحاديث مرحلتك (${esc(STG[k])}) تُجهَّز الآن وتظهر هنا قريبًا بإذن الله.</p><p class="mut"><small>المراحل: ${Object.keys(STG).map(x => `<a href="#/talaea/hadith?k=${x}">${esc(STG[x])}</a>`).join(" • ")}</small></p><p><a href="#/talaea?s=all">عودة إلى الطلائع</a></p></section>`);
    const dueH = due.length ? due.slice(0, 4).map(u => `<a class="hfi" href="#/talaea/hadith?u=${u.id}&r=1"><b>${esc(u.src)}</b><small>${esc(prev(u))} • مراجعة اليوم</small></a>`).join("") : '<p class="mut">لا مراجعة مستحقة اليوم، أحسنت! 🌟</p>';
    CTX.view_(head("حفظ الحديث") + `<section class="hfq hf-home"><h2 class="talat">📜 ركن حفظ الحديث</h2>
      <p class="mut">مرحلتك: ${esc(STG[k])}. هدفك: <b>${esc((P.goal || {})[k] || "")}</b>.</p>
      <div class="hfcard hfnew"><small>ورد اليوم (الجديد)</small>${cur ? `<h3>${esc(cur.src)}</h3><p class="mut">${esc(prev(cur))}</p><div class="row"><a class="btn p" href="#/talaea/hadith?u=${cur.id}">ابدأ الحفظ ▶</a></div>` : "<p>أتممتَ أحاديث هذه المرحلة، ما شاء الله! راجعها من القائمة.</p>"}</div>
      <div class="hfcard"><small>مراجعة اليوم</small>${dueH}</div>
      <div class="hfcard"><small>تقدمك</small><p><b>${ar(m)}</b> من ${ar(U.length)} حديثًا${h.streak ? ` • 🔥 ${ar(h.streak)} يومًا متتاليًا` : ""}</p>${bar(m, U.length)}</div>
      <details class="hfcard"><summary>كل أحاديث مرحلتي (${ar(U.length)})</summary><div class="hflist">${U.map(u => `<a class="hfi${st().m[u.id] ? " ok" : ""}" href="#/talaea/hadith?u=${u.id}"><b>${esc(u.src)}</b><small>${esc(prev(u))}${st().m[u.id] ? " ✓" : ""}</small></a>`).join("")}</div></details>
      <p class="mut">المراجعة: بعد حفظ الحديث تعود إليه بعد يوم، ثم ٣ أيام، ثم أسبوع، ثم أسبوعين، ثم شهر. <a href="#/talaea?s=all">عودة إلى الطلائع</a></p>
      <p class="mut"><small>المراحل: ${Object.keys(STG).map(x => `<a href="#/talaea/hadith?k=${x}">${esc(STG[x])}</a>`).join(" • ")}</small></p></section>`);
  }
  const hideSet = (n, lvl) => { const s = new Set(); for (let i = 0; i < n; i++) if (((i * 7 + 3) % 4) < lvl) s.add(i); return s; };
  const wordsHtml = (u, lvl) => { const H = hideSet(u.w + 5, lvl); return u.m.split(/\s+/).filter(Boolean).map((w, k) => `<span class="qw${lvl > 0 && H.has(k) ? " hfh" : ""}">${esc(w)}</span>`).join(" "); };

  function unit(q) {
    const u = byId(q.u); if (!u) return home(q); const lvl = +q.lv || 0, h = st(), is = !!h.m[u.id], rv = q.r === "1";
    CTX.view_(head(u.src) + `<section class="hfq hdq"><p><a href="#/talaea/hadith?k=${u.id.slice(1, 2) ? "t" + u.id.slice(1, 2) : ""}">← ركن حفظ الحديث</a></p><h2 class="talat">${esc(u.src)}</h2>
      <div class="hfcard">
        <div class="row hflv">${["إظهار الكل", "إخفاء ربع", "إخفاء نصف", "ثلاثة أرباع"].map((n, i) => `<a class="chip${lvl === i ? " x" : ""}" href="#/talaea/hadith?u=${u.id}&lv=${i}${rv ? "&r=1" : ""}">${n}</a>`).join("")}</div>
        <div class="mu hdbox"><p class="mt qtext hfwords" dir="rtl">${wordsHtml(u, lvl)}</p></div><p class="mut">${lvl ? "اضغط الكلمة المخفية لتراها بعد أن تتذكرها." : "اقرأ الحديث عدة مرات، ثم اختر «إخفاء» لتختبر نفسك."}</p>
        <div class="row"><button class="btn tsmbtn" data-act="tsm-start" data-root=".hdq" data-key="talah:${u.id}" data-title="${esc(u.src)}">🎙 سمِّع بصوتك</button><button class="btn s" data-th="cloze" data-u="${u.id}">🧩 أكمل الكلمة</button></div><div id="hdz"></div></div>
      <div class="hfcard">${rv ? `<small>كيف كانت مراجعتك؟</small><div class="row"><button class="btn p" data-th="grade" data-u="${u.id}" data-g="3">😀 سهلة</button><button class="btn" data-th="grade" data-u="${u.id}" data-g="2">🙂 تردّدت</button><button class="btn s" data-th="grade" data-u="${u.id}" data-g="1">😕 نسيتُ</button></div>`
        : is ? `<p>✓ حفظتَ هذا الحديث. موعد مراجعته: ${esc((h.m[u.id] || {}).due || "")}</p>` : `<button class="btn p" data-th="done" data-u="${u.id}">✅ حفظتُه بإذن الله</button>`}</div></section>`);
  }
  function cloze(id) { const u = byId(id), box = document.getElementById("hdz"); if (!u || !box) return; const a = u.m.split(/\s+/).filter(Boolean), pool = [...new Set(a.filter(w => w.length > 2))];
    const j = Math.min(a.length - 1, 1 + Math.floor(Math.random() * Math.max(1, a.length - 1))), ans = a[j], wrong = pool.filter(w => w !== ans).sort(() => Math.random() - .5).slice(0, 2), ch = [ans, ...wrong].sort(() => Math.random() - .5);
    box.innerHTML = `<div class="hfcloze"><p class="qtext" dir="rtl">${a.map((w, k) => k === j ? '<span class="hfblank">＿＿＿</span>' : esc(w)).join(" ")}</p><div class="row">${ch.map(w => `<button class="btn" data-th="pick" data-ok="${w === ans ? 1 : 0}">${esc(w)}</button>`).join("")}</div></div>`; }
  function touch(h, t, id, kind) { if (h.last !== t) { h.streak = h.last === iso(-1) ? (h.streak || 0) + 1 : 1; h.last = t; } h.log.push([t, id, kind]); h.log = h.log.slice(-300); }
  function done(id) { const h = st(), t = iso(); h.m[id] = { d: t, last: t, lvl: 0, due: iso(INTV[0]) }; touch(h, t, id, "n"); save(); if (CTX.star) CTX.star(3); toast("🌟 ما شاء الله! ثلاث نجوم"); location.hash = "#/talaea/hadith?k=" + id.slice(0, 2).replace("h", "t"); }
  function grade(id, g) { const h = st(), x = h.m[id]; if (!x) return; const t = iso(); x.last = t; x.lvl = g === 3 ? Math.min(INTV.length - 1, (x.lvl || 0) + 1) : g === 2 ? (x.lvl || 0) : 0; x.due = iso(INTV[x.lvl]); touch(h, t, id, "r"); save(); if (CTX.star && g >= 2) CTX.star(1); toast("بارك الله فيك"); location.hash = "#/talaea/hadith?k=" + id.slice(0, 2).replace("h", "t"); }
  document.addEventListener("click", e => {
    const w = e.target.closest(".hdq .hfh"); if (w) { w.classList.remove("hfh"); return; }
    const b = e.target.closest("[data-th]"); if (!b) return; const a = b.dataset.th;
    if (a === "cloze") cloze(b.dataset.u); else if (a === "done") done(b.dataset.u); else if (a === "grade") grade(b.dataset.u, +b.dataset.g);
    else if (a === "pick") { const ok = b.dataset.ok === "1"; b.classList.add(ok ? "hfok" : "hfno"); if (ok) { toast("أحسنت ⭐"); if (CTX.star) CTX.star(1); setTimeout(() => { const z = document.querySelector("[data-th=cloze]"); if (z) cloze(z.dataset.u); }, 900); } else toast("حاول مرة أخرى"); }
  });
  async function view(q, ctx) { CTX = ctx || CTX; await load(); return q.u ? unit(q) : home(q); }
  return { view, due: () => P ? dueList().length : 0 };
})();
