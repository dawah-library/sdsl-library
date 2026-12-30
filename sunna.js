/* «شرح السنة» قراءةً متصلة: #/hadith?t=sharh فهرس الأحاديث المشروحة على كتب الصحيح وأبوابه، و&r=<المعرّف> صفحة قراءة نظيفة:
   الحديث، ثم الشرح نصًّا متصلًا، والعزو أرقام صغيرة ومراجعه في آخر الصفحة (ولا يُحذف منه شيء)، والتالي والسابق والاستماع المتصل ومتابعة القراءة.
   البيانات: data/sharh/toc.json (tools/sharh-toc.py) وdata/sharh/c و الأدوات المشتركة من HSH في hadith.js. */
const SUNNA = (() => {
  const url = r => "#/hadith?t=sharh" + (r ? "&r=" + encodeURIComponent(r) : ""), J = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }, W = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
  const flat = T => T.b.flatMap(b => b.c.flatMap(c => c.i.map(x => ({ b: b.b, bt: b.t, c: c.c, n: x[0], id: x[1], f: x[2], t: x[3], s: x[4], bab: x[5] }))));
  const cnt = n => n === 1 ? "حديث واحد" : n === 2 ? "حديثان" : n <= 10 ? toAr(n) + " أحاديث" : toAr(n) + " حديثًا";
  async function view_(q) {
    const T = await HSH.toc(), L = T && T.b ? flat(T) : [];
    if (!L.length) return view('<p><a href="#/hadith">← الحديث النبوي</a></p><p class="note">تعذّر تحميل فهرس الشرح. تحقق من الاتصال ثم أعد المحاولة.</p>');
    if (q.r) return read(L, q.r); return index(T, L);
  }
  const num = t => t.replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
  /* البحث بلفظ من أي رواية (data/sharh/sx) أو برقم الحديث في أي كتاب من التسعة (data/sharh/map) */
  async function find(L, v) {
    const t = num(v).trim(), by = new Map(L.map(x => [x.id, x]));
    if (/^\d+$/.test(t)) {
      const M = await Promise.all(HSH.NINE.map(HSH.map)), out = [];
      HSH.NINE.forEach((b, i) => { const e = M[i][t], x = e && by.get(e[0]); if (x) out.push({ x, at: `${HSH.bname(b)} ${toAr(t)}` }); });
      const BN = Object.keys(M[0]).map(Number).filter(Boolean), near = M[0][t] || !BN.length ? 0 : BN.reduce((a, n) => Math.abs(n - t) < Math.abs(a - t) ? n : a);
      return { out, near: near && by.get(M[0][near][0]) ? { x: by.get(M[0][near][0]), n: near } : null, n: t, no: !M[0][t] && !out.length && !(await HSH.matn("bukhari", t)) };
    }
    const w = HSH.norm(v).split(/\s+/).filter(k => k.length > 1); if (!w.length) return { out: [] };
    const S = Object.assign({}, ...await Promise.all([...new Set(L.map(x => x.b))].map(HSH.sx))), ph = w.join(" "), hit = [];
    L.forEach(x => { const h = S[x.id] || "", o = HSH.norm(x.t + " " + x.s + " " + x.bab), p = h.indexOf(ph); if (p < 0 && !w.every(k => h.includes(k) || o.includes(k))) return;
      const q = p >= 0 ? p : h.indexOf(w.find(k => h.includes(k)) || " "), a = q > 30 ? h.indexOf(" ", q - 30) + 1 : 0; hit.push({ x, r: p >= 0 ? 0 : 1, sn: h.slice(a, a + 110).replace(/\s\|\s/g, " … ") }); });
    return { out: hit.sort((a, b) => a.r - b.r), w };
  }
  const mk_ = (t, w) => (w || []).reduce((h, k) => h.replace(new RegExp("(^|[^<\\u0621-\\u064a])([\\u0621-\\u064a]*" + k.replace(/[^\u0621-\u064a]/g, "") + "[\\u0621-\\u064a]*)", "g"), "$1<mark>$2</mark>"), esc(t));
  const finder = (P, N) => `<form class="snf" role="search">${P === undefined ? "" : P ? `<a class="btn" rel="prev" aria-label="الحديث السابق" href="${url(P.id)}">›</a>` : '<span class="btn" aria-disabled="true">›</span>'}<input name="q" type="search" autocomplete="off" enterkeyhint="search" placeholder="رقم الحديث، أو لفظ منه" aria-label="انتقل برقم الحديث أو ابحث بلفظ منه">${N === undefined ? "" : N ? `<a class="btn" rel="next" aria-label="الحديث التالي" href="${url(N.id)}">‹</a>` : '<span class="btn" aria-disabled="true">‹</span>'}</form><div class="snres" role="status" hidden></div>`;
  function wire(L, on) {
    const f = document.querySelector(".snf"), R = document.querySelector(".snres"); let tk = 0, tm;
    const run = async () => { const v = f.q.value.trim(), me = ++tk; if (!v) { R.hidden = true; R.innerHTML = ""; on && on(false); return; } R.hidden = false; on && on(true);
      if (!R.innerHTML) R.innerHTML = '<p class="mut">جارٍ البحث…</p>'; const r = await find(L, v); if (me !== tk || !R.isConnected) return;
      const row = o => `<li><a href="${url(o.x.id)}"><span class="snn">${toAr(o.x.n)}</span><span>${o.at ? `<b>${esc(o.at)}</b> ` : ""}${esc(o.x.t)}…${o.sn ? `<small>${mk_(o.sn, r.w)}</small>` : ""}</span></a></li>`;
      R.innerHTML = (r.out.length ? `<p class="mut">${r.n ? "شرح الحديث رقم " + toAr(r.n) + ":" : cnt(r.out.length) + (r.out.length > 30 ? "، وهذه أول ثلاثين" : "")}</p><ol>${r.out.slice(0, 30).map(row).join("")}</ol>` : r.n ? "" : `<p class="note">لا حديث مشروحًا بهذا اللفظ. <a href="#/hadith?q=${encodeURIComponent(v)}">ابحث عنه في كتب السنة</a>.</p>`)
        + (r.no ? '<p class="note">لا حديث بهذا الرقم في صحيح البخاري.</p>' : r.near ? `<p class="note">الحديث ${toAr(r.n)} في صحيح البخاري لم يُشرح بعد. <a href="${url(r.near.x.id)}">أقرب حديث مشروح: ${toAr(r.near.n)}</a>، أو <a href="#/hadith/k/bukhari/${r.n}">اقرأ نص الحديث ${toAr(r.n)}</a>.</p>` : ""); };
    f.addEventListener("input", () => { clearTimeout(tm); tm = setTimeout(run, 200); });
    f.addEventListener("submit", async e => { e.preventDefault(); clearTimeout(tm); await run(); const a = R.querySelectorAll("li a"); if (a.length === 1 || a.length && /^[\d٠-٩\s]+$/.test(f.q.value)) location.hash = a[0].getAttribute("href"); });
  }
  function index(T, L) {
    const done = new Set(J("sdsl:sunna:done", [])), last = L.find(x => x.id === J("sdsl:sunna:last", "")), at = last || L[0], dn = L.filter(x => done.has(x.id)).length;
    view(`<div class="snx"><p><a href="#/hadith">← الحديث النبوي</a></p><h2>شرح السنة</h2>
      <p class="snlead">اقرأ الحديث ثم شرحه مجموعًا من فتح الباري وأعلام الحديث وغيرهما من شروح المكتبة، حديثًا بعد حديث على ترتيب صحيح البخاري.</p>
      <div class="sncont"><div><b>${last ? "تابع من حيث وقفت" : "ابدأ من أول حديث"}</b><span>${esc(at.c)}، الحديث ${toAr(at.n)}</span></div><a class="btn p" href="${url(at.id)}">${last ? "تابع القراءة" : "ابدأ القراءة"}</a></div>
      <p class="mut">${cnt(L.length)} مشروحًا حتى الآن${dn ? "، قرأت منها " + toAr(dn) : ""}. ويُضاف إليها تباعًا.</p>
      ${finder()}<details class="snch" id="snmf" hidden><summary><b>مفتاح تراجم البخاري كما بيّنه ابن حجر</b></summary><div class="sntrk2"></div></details><div id="snall">
      ${T.b.map(b => b.c.map(c => `<details class="snch"${at.c === c.c ? " open" : ""}><summary><b>${esc(c.c)}</b> <span class="mut">${cnt(c.i.length)}</span></summary><div class="sntrk" data-kn="${b.b === "bukhari" ? esc(c.i.map(x => x[0]).join(",")) : ""}" hidden></div><ol>${c.i.map(x => `<li><a href="${url(x[1])}"><span class="snn">${toAr(x[0])}</span><span>${esc(x[3])}…${x[5] ? `<small>${esc(x[5])}</small>` : ""}</span>${done.has(x[1]) ? '<span class="snok" title="قرأته">✓</span>' : ""}</a></li>`).join("")}</ol></details>`).join("")).join("")}</div></div>`);
    HSH.mfth().then(h => { const d = document.getElementById("snmf"); if (h && d) { d.querySelector("div").innerHTML = h; d.hidden = false; } }).catch(() => {});
    document.querySelectorAll(".sntrk").forEach(async d => { for (const n of d.dataset.kn.split(",")) { const h = n && await HSH.trk(n).catch(() => ""); if (h) { d.innerHTML = h; d.hidden = false; return; } } });
    wire(L, on => { document.getElementById("snall").hidden = on; });
  }
  let auto = false;
  async function read(L, r) {
    const k = L.findIndex(x => x.id === r); if (k < 0) return view(`<p><a href="${url()}">← شرح السنة</a></p><p class="note">هذا الشرح يُعاد تحريره الآن، أو لم يُكتب بعد.</p>`);
    const x = L[k], [c, m] = await Promise.all([HSH.rec(x.f, x.id), HSH.matn(x.b, x.n)]); if (!c) return view(`<p><a href="${url()}">← شرح السنة</a></p><p class="note">تعذّر تحميل الشرح. تحقق من الاتصال ثم أعد المحاولة.</p>`);
    const sib = (c.sib || []).map(i => L.find(y => y.id === i)).filter(Boolean), S_ = c.v || c.s || {}, refs = [], P = L[k - 1], N = L[k + 1];
    // العزو أرقام؛ والمرجع المكرر في الفقرة الواحدة يُكتب عند آخر موضع له
    const tx = s => { s = String(s || "").trim(); const R = /\s*\[\[([^\]\s]+?:\d+)\]\]/g, seen = {}; let z; while ((z = R.exec(s))) seen[z[1]] = z.index;
      let out = "", at = 0; R.lastIndex = 0; while ((z = R.exec(s))) { out += HSH.sym(esc(s.slice(at, z.index))); at = z.index + z[0].length; if (seen[z[1]] === z.index) { let n = refs.indexOf(z[1]); if (n < 0) n = refs.push(z[1]) - 1; out += `<a class="srcn" href="#snr${n + 1}" data-snr="${n + 1}" aria-label="المرجع ${n + 1}">${toAr(n + 1)}</a>`; } } return HSH.org(out + HSH.sym(esc(s.slice(at)))); };
    const ps = s => String(s || "").split(/\n+/).filter(t => t.trim()).map(t => `<p>${tx(t)}</p>`).join(""), li = a => (a || []).filter(Boolean).map(t => `<li>${tx(t)}</li>`).join("");
    // كل عنصر يُطوى وحده، ويُحفظ اختيار القارئ على جهازه لكل الأحاديث
    // العناصر كلها مطوية حتى يفتحها القارئ (استحسنه المدير ٣٠ ديسمبر)
    const FD = J("sdsl:sunna:fold", {}), sec = (t, h, k = t) => h ? `<details class="sns" data-k="${k}"${(FD[k] ?? 1) ? "" : " open"}><summary><h3>${t}</h3></summary><div>${h}</div></details>` : "";
    const mix = await HSH.mix(c, x.f, tx), ij = [S_.murad, S_.ijmali, S_.usul].filter(Boolean).join("\n"), more = ps(HSH.more(S_.riwayat)), body = sec("الحديث بمجموع رواياته وألفاظه", (HSH.jami(c) || "") + (more && `<h4 class="snh4">ما تزيده الروايات الأخرى</h4>${more}`)) + (await HSH.nsk(c, tx)) + sec("غريب الحديث", (S_.gharib || []).length ? `<dl>${S_.gharib.map(g => `<div><dt>${esc(g.w || "")}</dt><dd>${tx(g.m)}</dd></div>`).join("")}</dl>` : "") + sec("معنى الحديث", (ij && `<div class="snma">${ps(ij)}</div>`) + (li(S_.mubhamat) ? `<ul>${li(S_.mubhamat)}</ul>` : ""))
      + HSH.FWJ.map(([kk, n]) => { const h = li(HSH.fwOf(S_, kk)) + mix(kk); return sec(n, h && `<ul>${h}</ul>`); }).join("") + sec("فقه الترجمة وصلة الحديث ببابه", await HSH.trj(c, tx));
    const words = body.replace(/<[^>]+>/g, " ").split(/\s+/).length;
    const nav = `<nav class="snnav" aria-label="التنقل بين الأحاديث المشروحة">${P ? `<a class="btn" rel="prev" href="${url(P.id)}">› السابق</a>` : "<span></span>"}<span class="mut">${toAr(k + 1)} من ${toAr(L.length)}</span>${N ? `<a class="btn p" rel="next" href="${url(N.id)}">التالي ‹</a>` : "<span></span>"}</nav>`;
    view(`<article class="snr" data-noswipe>${finder(P || null, N || null)}<p class="sncrumb"><a href="${url()}">← شرح السنة</a> <span class="mut">${esc(x.c)}${x.bab ? "، " + esc(x.bab) : ""}</span></p>
      <div class="snbar"><button type="button" class="btn s" data-sn="listen">🔊 استمع</button>${HSH.txtBtn()}<button type="button" class="btn s" data-sn="fold"></button><label class="inl"><input type="checkbox" id="snsrc"${J("sdsl:sunna:nosrc", 0) ? "" : " checked"}> أرقام المراجع</label><span class="mut">نحو ${toAr(Math.max(1, Math.round(words / 160)))} د</span></div>
      <div class="snm hdone"><p class="hdm">${m}</p><p class="mut">${esc(x.bt)}، رقم ${toAr(x.n)} <a href="#/hadith/k/${x.b}/${encodeURIComponent(x.n)}">صفحة الحديث في الكتاب</a></p>${sib.length ? `<p class="mut">وله شرح آخر عند رواية: ${sib.map(y => `<a href="${url(y.id)}">${toAr(y.n)}</a>`).join("، ")}</p>` : ""}</div>
      <details class="sns sntk"><summary><h3>التخريج وحكم الحديث</h3></summary><div class="mut">جارٍ التحميل…</div></details>
      <div class="snb${J("sdsl:sunna:nosrc", 0) ? " nosrc" : ""}">${body}</div>
      ${refs.length ? `<details class="snrefs"><summary>المراجع (${toAr(refs.length)})</summary><ol class="arn">${refs.map((f, n) => `<li id="snr${n + 1}">${HSH.refLink(f, 1)}</li>`).join("")}</ol></details>` : ""}
      <p class="mut snnote">شرح مجموع آليًّا من شروح المكتبة، وكل نقطة معزوّة إلى موضعها، واعتُمد مبدئيًّا، وتُستقبل ملاحظات التصحيح. ارجع إلى المصدر عند النقل والاستدلال.</p>${nav}<p class="mut snhint">اسحب الشاشة يمينًا أو يسارًا للانتقال بين الأحاديث.</p></article>`);
    const art = document.querySelector(".snr"), secs = [...art.querySelectorAll(".snb .sns")], fb = art.querySelector("[data-sn=fold]"), lab = () => { fb.textContent = secs.some(d => d.open) ? "طي العناصر" : "فتح العناصر"; };
    wire(L); HSH.swipe(art, P && url(P.id), N && url(N.id)); lab();
    secs.forEach(d => d.querySelector("summary").addEventListener("click", () => setTimeout(() => { const F = J("sdsl:sunna:fold", {}); if (d.open) F[d.dataset.k] = 0; else F[d.dataset.k] = 1; W("sdsl:sunna:fold", F); lab(); }, 60)));
    fb.onclick = () => { const o = !secs.some(d => d.open), F = J("sdsl:sunna:fold", {}); secs.forEach(d => { d.open = o; if (o) F[d.dataset.k] = 0; else F[d.dataset.k] = 1; }); W("sdsl:sunna:fold", F); lab(); };
    // التخريج والحكم: مطوي أصلًا، ولا يُحمَّل إلا لمن فتحه، ويبقى مفتوحًا لمن اختاره
    const tk = art.querySelector(".sntk"), tkl = async () => { if (!tk.open || tk.dataset.ok) return; tk.dataset.ok = 1; const el = tk.querySelector("div"); try { const h = await HSH.takhrij(c); el.className = "tkh"; el.innerHTML = h || '<p class="mut">لا تخريج متاحًا لهذا الحديث بعد.</p>'; } catch (e) { delete tk.dataset.ok; el.innerHTML = '<p class="note">تعذّر تحميل التخريج. أغلق القسم ثم افتحه لإعادة المحاولة.</p>'; } };
    tk.addEventListener("toggle", tkl); tk.querySelector("summary").addEventListener("click", () => setTimeout(() => W("sdsl:sunna:tkh", tk.open ? 1 : 0), 60)); if (J("sdsl:sunna:tkh", 0)) tk.open = true;
    W("sdsl:sunna:last", x.id); document.title = `شرح حديث ${toAr(x.n)} — شرح السنة`;
    const end = document.querySelector(".snnav"), mk = () => { const D = J("sdsl:sunna:done", []); if (!D.includes(x.id)) { D.push(x.id); W("sdsl:sunna:done", D); } };
    if (end && window.IntersectionObserver) { const t0 = Date.now(), io = new IntersectionObserver(E => { if (E.some(e => e.isIntersecting) && Date.now() - t0 > 8000 && secs.some(d => d.open)) { mk(); io.disconnect(); } }); io.observe(end); }
    // متن الحديث بصوت مسجَّل اعتمده المدير (tools/hadith-audio.py)؛ وما لم يُسجَّل بعد يُقرأ بصوت الجهاز
    // ومعنى الحديث بالصوت الذي اعتمده المدير للشروح (tools/nass-audio.py)؛ ويختفي التسجيل إذا عُدّل نصه بعد تسجيله
    if (rec && !document.contains(rec.box)) { rec.au.pause(); rec = null; } if (rcm && !document.contains(rcm.box)) { rcm.au.pause(); rcm = null; }
    recMan().then(M => { const it = ((M && M.items) || {})[x.id]; if (it && document.contains(art)) rec = recBox(art.querySelector(".snm"), x, it); });
    recMan("sharh").then(M => { const it = ((M && M.items) || {})[x.id], el = art.querySelector(".snma"), o = c.s || {}; if (it && el && document.contains(art) && it[2] === fnv([o.murad, o.ijmali, o.usul].filter(Boolean).join("\n"))) rcm = recBox(el, x, it, 1); });
    const listen = () => { const a = document.querySelector(".snr"), R = rec && a.contains(rec.box) ? rec : null; if (rcm && rcm.chain) { rcm.chain = 0; rcm.au.pause(); return; } if (R) { if (R.chain) { R.chain = 0; R.au.pause(); return; } LISTEN.stop(); via(R, () => rest(a, 1), () => rest(a)); return; } rest(a); };
    const via = (R, next, fail) => { R.au.currentTime = 0; R.chain = next; R.au.play().catch(() => { R.chain = 0; fail(); }); };
    const rest = (a, had) => { if (!document.contains(a)) return;
      const E = [...(had ? [] : [a.querySelector(".snm .hdm")]), ...LISTEN.from(a, ".snb h3, .snb p, .snb li, .snb dl > div").filter(el => !secs.some(d => d.open) || !el.closest("details:not([open])"))], M = rcm && a.contains(rcm.box) ? rcm : null, k = M ? E.findIndex(e => e.closest(".snma")) : -1;
      const end = () => { mk(); if (!N || !document.contains(a)) return false; auto = true; location.hash = url(N.id); return true; }, say = (L, f) => L.length ? LISTEN.play(L, { end: f }) : f();
      if (k < 0) return say(E, end);
      // المسجَّل في موضعه من القراءة: ما قبله بصوت الجهاز، ثم التسجيل، ثم ما بعده؛ وإن تعذّر قُرئ بصوت الجهاز
      const aft = E.slice(k).filter(e => !e.closest(".snma"));
      say(E.slice(0, k), () => { if (!document.contains(a)) return false; LISTEN.stop(); via(M, () => say(aft, end), () => say(E.slice(k), end)); return true; }); };
    document.querySelector("[data-sn=listen]").onclick = () => LISTEN.on ? LISTEN.stop() : listen();
    document.getElementById("snsrc").onchange = e => { W("sdsl:sunna:nosrc", e.target.checked ? 0 : 1); document.querySelector(".snb").classList.toggle("nosrc", !e.target.checked); };
    document.querySelector(".snr").addEventListener("click", e => { const a = e.target.closest("[data-snr]"); if (!a) return; e.preventDefault(); const d = document.querySelector(".snrefs"), t = document.getElementById("snr" + a.dataset.snr); d.open = true; t.scrollIntoView({ block: "center" }); t.classList.add("lsn-on"); setTimeout(() => t.classList.remove("lsn-on"), 2500); });
    if (auto) { auto = false; setTimeout(listen, 500); }
  }
  document.head.insertAdjacentHTML("beforeend", `<style>.snrec{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin-top:10px}.snrec input[type=range]{flex:1 1 120px;min-width:100px;min-height:44px;accent-color:var(--ac)}.snrec label{display:inline-flex;align-items:center;gap:8px;white-space:nowrap}.snrec select{min-height:44px;width:auto}.snrecn{flex-basis:100%;font-size:.8rem}.snh4{margin:16px 0 4px;font-size:1rem;color:var(--ac)}.sns{border-bottom:1px solid var(--line)}.sns>summary{cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:48px;list-style:none}.sns>summary::-webkit-details-marker{display:none}.sns>summary::after{content:"";flex:none;width:.55em;height:.55em;border:solid var(--mut);border-width:0 2px 2px 0;transform:rotate(45deg);margin-inline-end:6px}.sns[open]>summary::after{transform:rotate(225deg)}.sns>summary h3{margin:8px 0!important;color:var(--ac);font-size:1.15rem;font-family:var(--rf,Amiri,serif)}.sns>div{padding-bottom:10px}.sntk{margin-bottom:4px}.tkh{line-height:1.9}.tkh0{font-weight:700}.tkh1{padding:8px 0;border-top:1px dashed var(--line)}.tkh1 h4{margin:0}.tkh1 p{margin:2px 0}.tkh1 ul{margin:4px 0;padding-inline-start:1.2em}.tkh1 a{display:inline-block;min-width:24px;padding:4px 2px}.snf{display:flex;gap:8px;margin:6px 0 10px}.snf input{flex:1;min-width:0;min-height:44px;font-size:1rem;padding:0 12px;border:1px solid var(--line);border-radius:10px;background:var(--sf);color:var(--ink)}.snf .btn{min-width:44px;min-height:44px;display:grid;place-items:center;font-size:1.3rem;padding:0}.snf .btn[aria-disabled]{opacity:.35}.snres{border:1px solid var(--line);border-radius:12px;background:var(--sf);padding:6px 12px;margin-bottom:12px;max-height:60vh;overflow:auto}.snres ol{list-style:none;margin:0;padding:0}.snres li a{display:flex;gap:10px;padding:8px 2px;color:inherit;text-decoration:none;line-height:1.8;min-height:44px}.snres li+li{border-top:1px solid var(--line)}.snres small{display:block;color:var(--mut)}.snres mark{background:color-mix(in srgb,var(--ac) 22%,transparent);color:inherit}.snhint{text-align:center;margin-top:-80px;padding-bottom:80px;font-size:.85rem}.snx,.snr{max-width:44rem;margin-inline:auto}.snlead{font-size:1.05rem;line-height:1.9}.sncont{display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;border:1px solid var(--line);background:var(--sf);border-radius:14px;padding:14px 16px;margin:14px 0}.sncont b,.sncont span{display:block}.snch{border-bottom:1px solid var(--line)}.snch summary{padding:14px 4px;cursor:pointer;font-size:1.1rem}.snch ol{list-style:none;margin:0 0 12px;padding:0}.snch li a{display:flex;gap:12px;align-items:baseline;padding:10px 4px;color:inherit;text-decoration:none;line-height:1.8;min-height:44px}.snch li a:hover{background:color-mix(in srgb,var(--ac) 7%,transparent)}.snch li small{display:block;color:var(--mut)}.snn{min-width:2.6em;color:var(--ink);font-weight:700}.snok{margin-inline-start:auto;color:var(--ac)}.snbar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:6px 0 12px}.snr .snm.hdone{padding:14px 16px;margin-bottom:8px}.snm .hdm{margin-top:0}.snr{--snf:var(--hdf,"SDSL Lotus","SDSL Amiri",Amiri,serif);--snz:calc(1.36rem*var(--hdz,1))}.snr .snm .hdm{font-family:var(--snf);font-size:calc(var(--snz)*1.14);line-height:var(--hdlh,2)}.snr .snb{font-family:var(--snf);font-size:var(--snz);line-height:var(--hdlh,1.95)}.snr .snb :is(p,li,dt,dd,ul,dl){font-family:inherit;line-height:inherit}.snr .snb :is(p,li,dl>div,.snh4,h5){text-align:justify;text-align-last:start;text-justify:inter-word;overflow-wrap:break-word}.snr .snb ul{list-style:none;padding:0;margin:0}.snr .snb ul>li{position:relative;padding:0;padding-inline-start:18px;margin:0 0 10px}.snr .snb ul>li::before{content:"";position:absolute;inset-inline-start:2px;top:calc(var(--hdlh,1.95)*.5em - 3px);width:6px;height:6px;border-radius:50%;background:var(--ac)}.snr .snb h5{margin:14px 0 4px;font-size:1em;font-weight:700}.snr .snb .snrec{font:400 .95rem/1.6 var(--ui,inherit);margin-bottom:12px}.snr .snb .snrec .btn{font-size:1rem}.mxa button{border:0;background:none;color:var(--mut);font:.85rem var(--ui,inherit);min-height:32px;padding:0 6px;text-decoration:underline;cursor:pointer}.snb h3{margin:26px 0 6px;color:var(--ac);font-size:1.15em}.snb p{margin:0 0 12px}.snb li{margin-bottom:8px}.snb dl{margin:0}.snb dl>div{margin-bottom:8px}.snb dt{font-weight:700;display:inline}.snb dt::after{content:": "}.snb dd{display:inline;margin:0}.srcn{font-size:.62em;vertical-align:super;line-height:0;text-decoration:none;color:var(--ac);padding:6px 3px}.nosrc .srcn{display:none}.snrefs{margin:20px 0}.snrefs li{padding:4px 0;line-height:1.8}.snnote{font-size:.85rem}.snnav{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:18px 0 90px}</style>`);
  let rec = null, rcm = null; const recP = {};
  const recMan = (d = "hadith") => recP[d] || (recP[d] = fetch(RAW(`data/${d}/audio.json`) + "?t=" + Math.floor(Date.now() / 6e5)).then(r => r.ok ? r.json() : null).catch(() => null));
  function recBox(host, x, [secs, h], sh) {
    const T = sh ? "استمع إلى معنى الحديث" : "استمع إلى الحديث";
    const au = new Audio(), t = n => fmtT(n), sp = () => +(ls.get("ttsRate", 1)) || 1; au.preload = "none"; au.src = AUDIO.url(sh ? "sharh" : "hadith", x.id.replace(":", "-") + ".mp3") + "?v=" + h;
    host.insertAdjacentHTML(sh ? "afterbegin" : "beforeend", `<div class="snrec" role="group" aria-label="${T}"><button type="button" class="btn p" aria-label="${T}">▶ ${T}</button><input type="range" min="0" max="${secs}" step="0.1" value="0" aria-label="موضع القراءة"><span class="mut">${t(secs)}</span><label class="mut">السرعة <select aria-label="سرعة القراءة">${[.75, .9, 1, 1.15, 1.3, 1.5].map(v => `<option value="${v}"${v === sp() ? " selected" : ""}>${toAr(v)}×</option>`).join("")}</select></label><span class="mut snrecn">${sh ? "صوت آلي لمعنى الحديث، وهو نشر مبدئي" : "صوت آلي لمتن الحديث"}</span></div>`);
    const box = sh ? host.firstElementChild : host.lastElementChild, [b, g, d, sel] = [box.querySelector("button"), box.querySelector("input"), box.querySelector("span"), box.querySelector("select")], R = { au, box, chain: 0 };
    const st = () => { b.textContent = au.paused ? "▶ " + T : "⏸ إيقاف مؤقت"; b.setAttribute("aria-label", au.paused ? T : "إيقاف مؤقت"); };
    au.onplay = () => { au.playbackRate = sp(); [rec, rcm].forEach(o => { if (o && o !== R && !o.au.paused) { o.chain = 0; o.au.pause(); } }); if (typeof AP !== "undefined" && AP.el && !AP.el.paused) AP.toggle(false); if (typeof TTS !== "undefined" && TTS.on) TTS.stop(); st(); };
    au.onpause = st; au.ontimeupdate = () => { g.value = au.currentTime; d.textContent = t(Math.max(0, (au.duration || secs) - au.currentTime)); };
    au.onended = () => { g.value = 0; d.textContent = t(secs); st(); const c = R.chain; R.chain = 0; if (typeof c === "function") c(); };
    au.onerror = () => { const c = R.chain; R.chain = 0; st(); if (typeof c === "function") return; toast("تعذّر تشغيل التسجيل. تحقق من الاتصال ثم أعد المحاولة."); };
    b.onclick = () => { if (!au.paused) { R.chain = 0; return au.pause(); } if (LISTEN.on) LISTEN.stop(); au.play().catch(() => 0); };
    g.oninput = () => { au.currentTime = +g.value; }; sel.onchange = () => { ls.set("ttsRate", +sel.value); au.playbackRate = +sel.value; };
    return R;
  }
  window.addEventListener("hashchange", () => { [rec, rcm].forEach(o => { if (o) { o.chain = 0; o.au.pause(); } }); });
  return { view: view_ };
})();
