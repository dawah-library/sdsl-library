/* «رحلة التفسير» (ق-٦٥): قراءة القرآن مع تفسيره مقطعًا مقطعًا على نمط «شرح السنة». #/mushaf?t=rihla الفهرس، و&r=103:1 صفحة المقطع.
   الآيات من المصحف، ثم معناها مجموعًا بألفاظ المفسرين، والغريب والأقوال والفوائد، وكلام الإمامين والمشايخ، ومواد موسوعة التفسير المتصلة.
   البيانات: data/tafsir (tools/tafsir-ai.py). والأدوات المشتركة من HSH في hadith.js، والمظهر من sunna.js؛ وتُحمَّل عند فتح الرحلة وحدها. */
const RIHLA = (() => {
  const url = r => "#/mushaf?t=rihla" + (r ? "&r=" + r : ""), J = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }, W = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
  const C = {}, get = p => C[p] || (C[p] = (async () => { for (const u of ["https://raw.githubusercontent.com/" + (CFG.repo || "dawah-library/sdsl-library") + "/main/data/tafsir/" + p, "data/tafsir/" + p]) { try { const r = await fetch(u); if (r.ok) return await r.json(); } catch (e) { } } delete C[p]; return null; })());
  const FW = [["aqida", "فوائد عقدية"], ["fiqh", "فوائد فقهية"], ["adab", "هدايات وتربية"], ["ulum", "من علوم القرآن"], ["lugha", "فوائد لغوية وبلاغية"]];
  const toc = async () => { const T = await get("toc.json"); return T ? { T, L: T.s.flatMap(([s, n, R]) => R.map(([id, a, b, t]) => ({ id, s, a, b, t }))) } : null; };
  const lab = x => x.a === x.b ? "الآية " + toAr(x.a) : `الآيات ${toAr(x.a)}–${toAr(x.b)}`, cnt = n => n === 1 ? "مقطع واحد" : n === 2 ? "مقطعان" : toAr(n) + (n <= 10 ? " مقاطع" : " مقطعًا");
  const need = async () => { for (const u of ["inedit.js", "hadith.js", "sunna.js", "listen.js", "app-late.js"]) await MODS.one(u); };
  /* المقطع الذي فيه آية بعينها (لزر نافذة الآية) */
  const of = async (s, a) => { const D = await toc(); return D && D.L.find(x => x.s === +s && x.a <= a && a <= x.b); };
  async function view_(q) {
    const [D] = await Promise.all([toc(), need()]);
    if (!D || !D.L.length) return view('<p><a href="#/mushaf">← المصحف</a></p><p class="note">تعذّر تحميل رحلة التفسير. تحقق من الاتصال ثم أعد المحاولة.</p>');
    return q.r ? read(D.L, q.r) : index(D);
  }
  const rows = (L, done) => `<ol>${L.map(x => `<li><a href="${url(x.id)}"><span class="snn">${toAr(x.a)}</span><span>${esc(x.t)}<small>${lab(x)}</small></span>${done.has(x.id) ? '<span class="snok" title="قرأته">✓</span>' : ""}</a></li>`).join("")}</ol>`;
  const finder = (P, N) => `<form class="snf" role="search">${P === undefined ? "" : P ? `<a class="btn" rel="prev" aria-label="المقطع السابق" href="${url(P.id)}">›</a>` : '<span class="btn" aria-disabled="true">›</span>'}<input name="q" type="search" autocomplete="off" enterkeyhint="search" placeholder="اسم السورة، أو كلمات من الآية" aria-label="ابحث في رحلة التفسير باسم السورة أو بكلمات من الآية">${N === undefined ? "" : N ? `<a class="btn" rel="next" aria-label="المقطع التالي" href="${url(N.id)}">‹</a>` : '<span class="btn" aria-disabled="true">‹</span>'}</form><div class="snres" role="status" hidden></div>`;
  async function wire(L, on) {
    const f = document.querySelector(".snf"), R = document.querySelector(".snres"); let tm; const AY = await Promise.all(L.map(async x => HSH.norm((await Promise.all(Array.from({ length: x.b - x.a + 1 }, (_, i) => MUS.plain(x.s, x.a + i)))).join(" ")))), NM = await Promise.all(L.map(x => MUS.name(x.s)));
    const run = () => { const v = HSH.norm(f.q.value).trim(); R.hidden = !v; on && on(!!v); if (!v) { R.innerHTML = ""; return; } const w = v.replace(/^سور[هة]\s+/, "").split(/\s+/);
      const H = L.map((x, i) => ({ x, n: NM[i], k: HSH.norm(NM[i]) === w.join(" ") ? 0 : HSH.norm(NM[i]).includes(w.join(" ")) ? 1 : AY[i].includes(w.join(" ")) ? 2 : w.every(z => AY[i].includes(z) || HSH.norm(x.t).includes(z)) ? 3 : 9 })).filter(o => o.k < 9).sort((a, b) => a.k - b.k);
      R.innerHTML = H.length ? `<ol>${H.slice(0, 30).map(o => `<li><a href="${url(o.x.id)}"><span class="snn">${toAr(o.x.a)}</span><span><b>${esc(o.n)}</b> ${esc(o.x.t)}<small>${lab(o.x)}</small></span></a></li>`).join("")}</ol>` : `<p class="note">لم يُكتب تفسير هذا الموضع في الرحلة بعد. <a href="#/mushaf?q=${encodeURIComponent(f.q.value)}">ابحث عنه في المصحف</a>، وفيه التفاسير كلها.</p>`; };
    f.addEventListener("input", () => { clearTimeout(tm); tm = setTimeout(run, 150); }); f.addEventListener("submit", e => { e.preventDefault(); run(); const a = R.querySelectorAll("li a"); if (a.length === 1) location.hash = a[0].getAttribute("href"); });
  }
  async function index({ T, L }) {
    const done = new Set(J("sdsl:rihla:done", [])), last = L.find(x => x.id === J("sdsl:rihla:last", "")), at = last || L[0], dn = L.filter(x => done.has(x.id)).length, N = Object.fromEntries(await Promise.all(T.s.map(async ([s]) => [s, await MUS.name(s)])));
    view(`<div class="snx rhx"><p><a href="#/mushaf">← المصحف</a></p><h2>رحلة التفسير</h2>
      <p class="snlead">اقرأ الآيات ثم معناها مجموعًا من تفاسير الطبري والبغوي والقرطبي وابن كثير والسعدي، مقطعًا بعد مقطع، ومعها فوائدها.</p>
      <div class="sncont"><div><b>${last ? "تابع من حيث وقفت" : "ابدأ الرحلة"}</b><span>سورة ${esc(N[at.s])}، ${lab(at)}</span></div><a class="btn p" href="${url(at.id)}">${last ? "تابع القراءة" : "ابدأ القراءة"}</a></div>
      <p class="mut">${cnt(L.length)} حتى الآن${dn ? "، قرأت منها " + toAr(dn) : ""}. تبدأ الرحلة بالفاتحة وجزء عمّ، ويُضاف إليها تباعًا.</p>
      ${finder()}<div id="snall">${T.s.map(([s, n, R]) => `<details class="snch"${at.s === s ? " open" : ""}><summary><b>سورة ${esc(N[s])}</b> <span class="mut">${R.length < n ? toAr(R.length) + " من " + cnt(n) : cnt(n)}</span></summary>${rows(L.filter(x => x.s === s), done)}</details>`).join("")}</div></div>`);
    wire(L, on => { document.getElementById("snall").hidden = on; });
  }
  let auto = false, VP = null; const voices = () => VP || (VP = get("audio.json").catch(() => null));
  async function read(L, r) {
    const k = L.findIndex(x => x.id === r); if (k < 0) return view(`<p><a href="${url()}">← رحلة التفسير</a></p><p class="note">تفسير هذا المقطع لم يُكتب بعد. <a href="#/mushaf/${esc(String(r).split(":")[0])}">اقرأ السورة وتفاسيرها في المصحف</a>.</p>`);
    const x = L[k], [D, nm, TV] = await Promise.all([get("c/" + x.s + ".json"), MUS.name(x.s), typeof TK !== "undefined" && S.tash ? TK.sharh("tafsir-" + x.s) : {}]), c0 = D && D[x.id]; if (!c0) return view(`<p><a href="${url()}">← رحلة التفسير</a></p><p class="note">تعذّر تحميل التفسير. تحقق من الاتصال ثم أعد المحاولة.</p>`);
    const c = Object.keys(TV).length ? TK.voc({ s: c0.s, imm: c0.imm, msh: c0.msh, mw: c0.mw }, TV) : c0, S_ = c.s || {}, refs = [], P = L[k - 1], N = L[k + 1], AY = await Promise.all(Array.from({ length: x.b - x.a + 1 }, (_, i) => MUS.ayah(x.s, x.a + i)));
    const ay = h => h.replace(/﴿([^﴾]{1,900})﴾/g, '<span class="ptq">﴿$1﴾</span>'), no = f => { let n = refs.indexOf(f); if (n < 0) n = refs.push(f) - 1; const k = n + 1; return `<span class="cit"><span class="cbt">${HSH.refLink(f, 1)}</span><button type="button" class="cbx srcn" data-snr="${k}" aria-expanded="false" aria-label="المرجع والعزو ${toAr(k)}"><svg viewBox="0 0 20 16" aria-hidden="true" style="width:1em;height:.8em;display:inline-block"><rect x="1" y="1.5" width="18" height="13" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M5 5.5h10M5 8.3h10M5 11h6.5" stroke="currentColor" stroke-width="1.3"/></svg></button></span>`; };
    // العزو أرقام صغيرة، والمرجع المكرر في الفقرة يُكتب عند آخر موضع له
    const tx = s => { s = String(s || "").trim(); const R = /\s*\[\[([^\]\s]+?:\d+)\]\]/g; let z, out = "", at = 0; while ((z = R.exec(s))) { out += HSH.sym(esc(s.slice(at, z.index))); at = z.index + z[0].length; out += no(z[1]); } return ay(out + HSH.sym(esc(s.slice(at)))); };
    const FD = J("sdsl:rihla:fold", {}), sec = (t, h) => h ? `<details class="sns" data-k="${t}"${(FD[t] ?? 1) ? "" : " open"}><summary><h3>${t}</h3></summary><div>${h}</div></details>` : "", ul = a => (a || []).length ? `<ul>${a.map(t => `<li>${HSH.hd(t, tx)}</li>`).join("")}</ul>` : "";
    // كلام الإمامين والمشايخ مبثوث في أركان الفوائد بحسب نوعه، بعزوه كسائرها (ق-٧٨)
    const mix = ks => [...(c.imm || []), ...(c.msh || [])].filter(y => ks.includes(y.g || "adab")).map(y => `${y.t} [[${y.r}]]`);
    const dl = (a, w, m) => (a || []).length ? `<dl>${a.map(g => `<div><dt>${ay(esc(g[w]))}</dt><dd>${tx(HSH.tidy(g[m]))}</dd></div>`).join("")}</dl>` : "";
    const body = sec("غريب الألفاظ", dl(S_.gharib, "w", "m")) + sec("معنى الآيات", (S_.maana || []).map(t => HSH.paras(t, tx)).join("")) + sec("سبب النزول", HSH.paras(S_.nuzul, tx)) + sec("مناسبة الآيات", HSH.paras(S_.munasaba, tx))
      + FW.map(([f, n]) => { const ks = f === "lugha" ? ["lugha", "balagha"] : [f]; return sec(n, ul([...HSH.fwOf(S_, ks), ...mix(ks)])); }).join("") + sec("أقوال المفسرين", dl(S_.aqwal, "q", "a"));
    const nav = `<nav class="snnav" aria-label="التنقل بين المقاطع">${P ? `<a class="btn" rel="prev" href="${url(P.id)}">› السابق</a>` : "<span></span>"}<span class="mut">${toAr(k + 1)} من ${toAr(L.length)}</span>${N ? `<a class="btn p" rel="next" href="${url(N.id)}">التالي ‹</a>` : "<span></span>"}</nav>`, off = J("sdsl:sunna:nosrc", 0);
    view(`<article class="snr rhr" data-su="${x.s}" data-noswipe>${finder(P || null, N || null)}<p class="sncrumb"><a href="${url()}">← رحلة التفسير</a> <span class="mut">سورة ${esc(nm)}، ${lab(x)}</span></p><h2 class="rht">${esc(x.t)}</h2>
      <div class="snbar"><button type="button" class="btn s" data-sn="listen">🔊 استمع إلى الآيات</button><button type="button" class="btn s" data-sn="fold"></button><label class="inl"><input type="checkbox" id="snsrc"${off ? "" : " checked"}> أرقام المراجع</label><span class="mut">نحو ${toAr(Math.max(1, Math.round(body.replace(/<[^>]+>/g, " ").split(/\s+/).length / 160)))} د</span></div>
      <div class="snm"><p class="mqt big rha" data-ay="${x.s}:${x.a}:${x.b}">${AY.map((t, i) => `${esc(t)} <button type="button" class="rhn" data-a="${x.a + i}" aria-label="تفاسير الآية ${toAr(x.a + i)}">﴿${toAr(x.a + i)}﴾</button>`).join(" ")}</p><p class="mut">اضغط رقم الآية لتفاسيرها كلها. <a href="#/mushaf/${x.s}?a=${x.a}">موضعها في المصحف</a></p></div>
      <div class="snb${off ? " nosrc" : ""}">${body}</div>
      ${(c0.mw || []).length ? `<div class="rhm"><h3>تتمة البحث في موسوعة التفسير</h3><p>${c0.mw.map(([i, t]) => `<a class="chip" href="#/mawsua/tafsir/${encodeURIComponent(i)}">${esc(t)}</a>`).join(" ")}</p></div>` : ""}
      ${typeof JADID !== "undefined" ? JADID.slot("tafsir", String(x.s)) : ""}
      ${refs.length ? `<details class="snrefs"><summary>المراجع (${toAr(refs.length)})</summary><ol class="arn">${refs.map((f, n) => `<li id="snr${n + 1}">${HSH.refLink(f, 1)}</li>`).join("")}</ol></details>` : ""}
      <p class="mut snnote">تفسير مجموع آليًّا من كتب التفسير في المكتبة، وكل نقطة معزوّة إلى موضعها، وتُستقبل ملاحظات التصحيح. ارجع إلى المصدر عند النقل والاستدلال.</p>${nav}<p class="mut snhint">اسحب الشاشة يمينًا أو يسارًا للانتقال بين المقاطع.</p></article>`);
    const art = document.querySelector(".snr"), secs = [...art.querySelectorAll(".snb .sns")], fb = art.querySelector("[data-sn=fold]"), lb = () => { fb.textContent = secs.some(d => d.open) ? "طي العناصر" : "فتح العناصر"; };
    wire(L); HSH.swipe(art, P && url(P.id), N && url(N.id)); lb();
    secs.forEach(d => d.querySelector("summary").addEventListener("click", () => setTimeout(() => { const F = J("sdsl:rihla:fold", {}); F[d.dataset.k] = d.open ? 0 : 1; W("sdsl:rihla:fold", F); lb(); }, 60)));
    fb.onclick = () => { const o = !secs.some(d => d.open), F = J("sdsl:rihla:fold", {}); secs.forEach(d => { d.open = o; F[d.dataset.k] = o ? 0 : 1; }); W("sdsl:rihla:fold", F); lb(); };
    W("sdsl:rihla:last", x.id); document.title = `سورة ${nm}: ${x.t} — رحلة التفسير`;
    const mk = () => { const G = J("sdsl:rihla:done", []); if (!G.includes(x.id)) { G.push(x.id); W("sdsl:rihla:done", G); } }, end = document.querySelector(".snnav");
    if (end && window.IntersectionObserver) { const t0 = Date.now(), io = new IntersectionObserver(E => { if (E.some(e => e.isIntersecting) && Date.now() - t0 > 8000 && secs.some(d => d.open)) { mk(); io.disconnect(); } }); io.observe(end); }
    // الصوت المعتمد وحده (المدير ٣٠ ديسمبر: صوت الجهاز غير مقبول هنا): الآيات بتلاوة المنشاوي، ثم الأركان المسجَّلة بـ«٤ المحسَّن» (tools/rihla-audio.py)
    const VO = await voices(), have = VO && (VO.done || []).includes(x.id), clips = {}; if (have) Object.entries(VO.items).forEach(([k, v]) => { clips[k] = AUDIO.url("tafsir", k + ".mp3") + "?v=" + v[1]; });
    if (!document.contains(art)) return; if (have) art.querySelector("[data-sn=listen]").textContent = "🔊 استمع إلى الآيات ومعناها";
    const listen = () => LISTEN.play([art.querySelector(".rha"), ...(have ? secs.filter(d => VO.sec.includes(d.dataset.k)).flatMap(d => [...d.querySelectorAll("p, li, dl > div")]) : [])], { clips, end: () => { mk(); if (!N || !document.contains(art)) return false; auto = true; location.hash = url(N.id); return true; } });  // الآيات بتلاوة الشيخ المنشاوي (listen.js) ولا تُتلى بصوت آلي
    art.querySelector("[data-sn=listen]").onclick = () => LISTEN.on ? LISTEN.stop() : listen();
    document.getElementById("snsrc").onchange = e => { W("sdsl:sunna:nosrc", e.target.checked ? 0 : 1); art.querySelector(".snb").classList.toggle("nosrc", !e.target.checked); };
    art.addEventListener("click", e => { const n = e.target.closest(".rhn"); if (n) return MUS.ref(x.s, +n.dataset.a); const a = e.target.closest("[data-snr]"); if (!a) return; e.preventDefault(); const t = document.getElementById("snr" + a.dataset.snr); art.querySelector(".snrefs").open = true; t.scrollIntoView({ block: "center" }); t.classList.add("lsn-on"); setTimeout(() => t.classList.remove("lsn-on"), 2500); });
    if (auto) { auto = false; setTimeout(listen, 500); }
  }
  /* في مادة «موسوعة التفسير»: مقاطع الرحلة المتصلة بها */
  const mawsua = async id => { const M = await get("mw.json"), L = (M && M[id]) || []; if (!L.length) return ""; const N = await Promise.all(L.map(x => MUS.name(x[2]))); return `<section class="rhm"><h3>اقرأ آياتها في رحلة التفسير</h3><p>${L.slice(0, 8).map((x, i) => `<a class="chip" href="${url(x[0])}">سورة ${esc(N[i])}: ${esc(x[1])}</a>`).join(" ")}</p></section>`; };
  document.head.insertAdjacentHTML("beforeend", "<style>.rht{margin:4px 0 10px;font-family:var(--rf,Amiri,serif)}.rha{line-height:2.3;text-align:center}.rhn{border:0;background:none;color:var(--ac);font:inherit;min-width:32px;min-height:32px;padding:0 2px;cursor:pointer}.rhm{margin:18px 0}.rhm h3{font-size:1.05rem;margin:0 0 6px}.rhm .chip{display:inline-block;margin:0 0 6px;white-space:normal}</style>");
  return { view: view_, of, url, mawsua };
})();
