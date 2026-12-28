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
  function index(T, L) {
    const done = new Set(J("sdsl:sunna:done", [])), last = L.find(x => x.id === J("sdsl:sunna:last", "")), at = last || L[0], dn = L.filter(x => done.has(x.id)).length;
    view(`<div class="snx"><p><a href="#/hadith">← الحديث النبوي</a></p><h2>شرح السنة</h2>
      <p class="snlead">اقرأ الحديث ثم شرحه مجموعًا من فتح الباري وأعلام الحديث وغيرهما من شروح المكتبة، حديثًا بعد حديث على ترتيب صحيح البخاري.</p>
      <div class="sncont"><div><b>${last ? "تابع من حيث وقفت" : "ابدأ من أول حديث"}</b><span>${esc(at.c)}، الحديث ${toAr(at.n)}</span></div><a class="btn p" href="${url(at.id)}">${last ? "تابع القراءة" : "ابدأ القراءة"}</a></div>
      <p class="mut">${cnt(L.length)} مشروحًا حتى الآن${dn ? "، قرأت منها " + toAr(dn) : ""}. ويُضاف إليها تباعًا.</p>
      <form class="sbox" id="snq" data-form="noop"><input name="q" type="search" placeholder="ابحث في المشروح: لفظ الحديث أو الصحابي أو رقمه" aria-label="بحث في الأحاديث المشروحة"></form><p class="note" id="snno" hidden>لا حديث مشروحًا بهذا اللفظ. ابحث عنه في <a href="#/hadith?t=kutub">كتب السنة</a>.</p>
      ${T.b.map(b => b.c.map(c => `<details class="snch"${at.c === c.c ? " open" : ""}><summary><b>${esc(c.c)}</b> <span class="mut">${cnt(c.i.length)}</span></summary><ol>${c.i.map(x => `<li data-s="${esc(HSH.norm(x[3] + " " + x[4] + " " + x[5]) + " " + x[0])}"><a href="${url(x[1])}"><span class="snn">${toAr(x[0])}</span><span>${esc(x[3])}…${x[5] ? `<small>${esc(x[5])}</small>` : ""}</span>${done.has(x[1]) ? '<span class="snok" title="قرأته">✓</span>' : ""}</a></li>`).join("")}</ol></details>`).join("")).join("")}</div>`);
    const f = document.getElementById("snq"), run = () => { const w = HSH.norm(f.q.value.replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d))).split(/\s+/).filter(Boolean); let any = 0;
      document.querySelectorAll(".snch").forEach(d => { let h = 0; d.querySelectorAll("li").forEach(li => { const ok = w.every(k => /^\d+$/.test(k) ? li.dataset.s.split(" ").includes(k) : li.dataset.s.includes(k)); li.hidden = !ok; h += ok; }); d.hidden = !h; if (w.length) d.open = h > 0; any += h; }); document.getElementById("snno").hidden = any > 0; };
    f.addEventListener("input", run); f.addEventListener("submit", e => { e.preventDefault(); run(); });
  }
  let auto = false;
  async function read(L, r) {
    const k = L.findIndex(x => x.id === r); if (k < 0) return view(`<p><a href="${url()}">← شرح السنة</a></p><p class="note">هذا الشرح يُعاد تحريره الآن، أو لم يُكتب بعد.</p>`);
    const x = L[k], [c, m] = await Promise.all([HSH.rec(x.f, x.id), HSH.matn(x.b, x.n)]); if (!c) return view(`<p><a href="${url()}">← شرح السنة</a></p><p class="note">تعذّر تحميل الشرح. تحقق من الاتصال ثم أعد المحاولة.</p>`);
    const S_ = c.v || c.s || {}, refs = [], P = L[k - 1], N = L[k + 1];
    // العزو أرقام؛ والمرجع المكرر في الفقرة الواحدة يُكتب عند آخر موضع له
    const tx = s => { s = String(s || "").trim(); const R = /\s*\[\[([^\]\s]+?:\d+)\]\]/g, seen = {}; let z; while ((z = R.exec(s))) seen[z[1]] = z.index;
      let out = "", at = 0; R.lastIndex = 0; while ((z = R.exec(s))) { out += HSH.sym(esc(s.slice(at, z.index))); at = z.index + z[0].length; if (seen[z[1]] === z.index) { let n = refs.indexOf(z[1]); if (n < 0) n = refs.push(z[1]) - 1; out += `<a class="srcn" href="#snr${n + 1}" data-snr="${n + 1}" aria-label="المرجع ${n + 1}">${toAr(n + 1)}</a>`; } } return HSH.org(out + HSH.sym(esc(s.slice(at)))); };
    const ps = s => String(s || "").split(/\n+/).filter(t => t.trim()).map(t => `<p>${tx(t)}</p>`).join(""), li = a => (a || []).filter(Boolean).map(t => `<li>${tx(t)}</li>`).join("");
    const sec = (t, h) => h ? `<section><h3>${t}</h3>${h}</section>` : "";
    const ij = [S_.murad, S_.ijmali, S_.usul].filter(Boolean).join("\n"), body = sec("الحديث بمجموع رواياته وألفاظه", HSH.jami(c)) + (await HSH.nsk(c, tx)) + sec("معنى الحديث", ps(ij) + (li(S_.mubhamat) ? `<ul>${li(S_.mubhamat)}</ul>` : ""))
      + sec("غريب الألفاظ", (S_.gharib || []).length ? `<dl>${S_.gharib.map(g => `<div><dt>${esc(g.w || "")}</dt><dd>${tx(g.m)}</dd></div>`).join("")}</dl>` : "") + sec("ما تزيده الروايات الأخرى", ps(S_.riwayat))
      + HSH.FW.map(([kk, n]) => { const h = li((S_.fawaid || {})[kk]); return sec(n, h && `<ul>${h}</ul>`); }).join("") + sec("من كلام شيخ الإسلام ابن تيمية وابن القيم", await HSH.msh(c, x.f, null, "imm")) + sec("فوائد وترجيحات مشايخ الدعوة", await HSH.msh(c, x.f));
    const words = body.replace(/<[^>]+>/g, " ").split(/\s+/).length;
    const nav = `<nav class="snnav" aria-label="التنقل بين الأحاديث المشروحة">${P ? `<a class="btn" rel="prev" href="${url(P.id)}">› السابق</a>` : "<span></span>"}<span class="mut">${toAr(k + 1)} من ${toAr(L.length)}</span>${N ? `<a class="btn p" rel="next" href="${url(N.id)}">التالي ‹</a>` : "<span></span>"}</nav>`;
    view(`<article class="snr"><p class="sncrumb"><a href="${url()}">← شرح السنة</a> <span class="mut">${esc(x.c)}${x.bab ? "، " + esc(x.bab) : ""}</span></p>
      <div class="snbar"><button type="button" class="btn s" data-sn="listen">🔊 استمع</button>${HSH.txtBtn()}<label class="inl"><input type="checkbox" id="snsrc"${J("sdsl:sunna:nosrc", 0) ? "" : " checked"}> أرقام المراجع</label><span class="mut">نحو ${toAr(Math.max(1, Math.round(words / 160)))} د</span></div>
      <div class="snm hdone"><p class="hdm">${m}</p><p class="mut">${esc(x.bt)}، رقم ${toAr(x.n)} <a href="#/hadith/k/${x.b}/${encodeURIComponent(x.n)}">تخريجه وحكمه وإسناده</a></p></div>
      <div class="snb${J("sdsl:sunna:nosrc", 0) ? " nosrc" : ""}">${body}</div>
      ${refs.length ? `<details class="snrefs"><summary>المراجع (${toAr(refs.length)})</summary><ol>${refs.map((f, n) => `<li id="snr${n + 1}">${HSH.refLink(f)}</li>`).join("")}</ol></details>` : ""}
      <p class="mut snnote">شرح مجموع آليًّا من شروح المكتبة، وكل نقطة معزوّة إلى موضعها، واعتُمد مبدئيًّا، وتُستقبل ملاحظات التصحيح. ارجع إلى المصدر عند النقل والاستدلال.</p>${nav}</article>`);
    W("sdsl:sunna:last", x.id); document.title = `شرح حديث ${toAr(x.n)} — شرح السنة`;
    const end = document.querySelector(".snnav"), mk = () => { const D = J("sdsl:sunna:done", []); if (!D.includes(x.id)) { D.push(x.id); W("sdsl:sunna:done", D); } };
    if (end && window.IntersectionObserver) { const t0 = Date.now(), io = new IntersectionObserver(E => { if (E.some(e => e.isIntersecting) && Date.now() - t0 > 8000) { mk(); io.disconnect(); } }); io.observe(end); }
    const listen = () => { const a = document.querySelector(".snr"); LISTEN.play([a.querySelector(".snm .hdm"), ...LISTEN.from(a, ".snb h3, .snb p, .snb li, .snb dl > div")], { end: () => { mk(); if (!N || !document.contains(a)) return false; auto = true; location.hash = url(N.id); return true; } }); };
    document.querySelector("[data-sn=listen]").onclick = () => LISTEN.on ? LISTEN.stop() : listen();
    document.getElementById("snsrc").onchange = e => { W("sdsl:sunna:nosrc", e.target.checked ? 0 : 1); document.querySelector(".snb").classList.toggle("nosrc", !e.target.checked); };
    document.querySelector(".snr").addEventListener("click", e => { const a = e.target.closest("[data-snr]"); if (!a) return; e.preventDefault(); const d = document.querySelector(".snrefs"), t = document.getElementById("snr" + a.dataset.snr); d.open = true; t.scrollIntoView({ block: "center" }); t.classList.add("lsn-on"); setTimeout(() => t.classList.remove("lsn-on"), 2500); });
    if (auto) { auto = false; setTimeout(listen, 500); }
  }
  document.head.insertAdjacentHTML("beforeend", `<style>.snx,.snr{max-width:44rem;margin-inline:auto}.snlead{font-size:1.05rem;line-height:1.9}.sncont{display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;border:1px solid var(--line);background:var(--sf);border-radius:14px;padding:14px 16px;margin:14px 0}.sncont b,.sncont span{display:block}.snch{border-bottom:1px solid var(--line)}.snch summary{padding:14px 4px;cursor:pointer;font-size:1.1rem}.snch ol{list-style:none;margin:0 0 12px;padding:0}.snch li a{display:flex;gap:12px;align-items:baseline;padding:10px 4px;color:inherit;text-decoration:none;line-height:1.8;min-height:44px}.snch li a:hover{background:color-mix(in srgb,var(--ac) 7%,transparent)}.snch li small{display:block;color:var(--mut)}.snn{min-width:2.6em;color:var(--ink);font-weight:700}.snok{margin-inline-start:auto;color:var(--ac)}.snbar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:6px 0 12px}.snr .snm.hdone{padding:14px 16px;margin-bottom:8px}.snm .hdm{margin-top:0}.snm .hdm{font-size:1.25em;line-height:2.2}.snb{font-family:var(--rf,Amiri,serif);font-size:1.15rem;line-height:2.1}.snb h3{margin:26px 0 6px;color:var(--ac);font-size:1.15em}.snb p{margin:0 0 12px}.snb li{margin-bottom:8px}.snb dl{margin:0}.snb dl>div{margin-bottom:8px}.snb dt{font-weight:700;display:inline}.snb dt::after{content:": "}.snb dd{display:inline;margin:0}.srcn{font-size:.62em;vertical-align:super;line-height:0;text-decoration:none;color:var(--ac);padding:6px 3px}.nosrc .srcn{display:none}.snrefs{margin:20px 0}.snrefs li{padding:4px 0;line-height:1.8}.snnote{font-size:.85rem}.snnav{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:18px 0 90px}</style>`);
  return { view: view_ };
})();
