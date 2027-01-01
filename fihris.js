/* الفهرس العام لكتب مكتبة الدعوة (#/fihris) — على مثال الفهارس العامة في مكتبة إسلام ويب.
   خمسة فهارس تسري على كل كتب مكتبة الدعوة: الآيات، والأحاديث، والأعلام، والأماكن، والموضوعات؛ لكل مدخل مواضعه في الكتب
   بروابط إلى الصفحة نفسها في القارئ. البيانات من data/fihris/ يولّدها tools/fihris.py آليًّا (المهمة fihris.yml)
   كلما تغيّرت نصوص الكتب وأسبوعيًّا؛ فالفهرس يتجدد بنمو المكتبة وتصحيح نصوصها دون تدخل. */
const FHR = (() => {
  const C = {}, get = f => C[f] || (C[f] = fetch("data/fihris/" + f + ".json").then(r => r.ok ? r.json() : null).catch(() => null));
  let QURAN = null;
  const quran = () => QURAN || (QURAN = fetch("data/quran/quran.json").then(r => r.ok ? r.json() : null).catch(() => null));
  const TABS = [["ayat", "الآيات"], ["hadith", "الأحاديث"], ["alam", "الأعلام"], ["amakin", "الأماكن"], ["mawdu", "الموضوعات"]];
  const n = x => Number(x || 0).toLocaleString("ar-EG");
  const norm = s => String(s || "").replace(/[ؐ-ًؚ-ٰٟۖ-ۭـ]/g, "").replace(/[إأآٱ]/g, "ا")
    .replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ؤ/g, "و").replace(/ئ/g, "ي").replace(/ء/g, "").replace(/[^ء-ي0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
  const PER = 40;
  // الرسم عند الفتح: كان فهرس الآيات يرسم نحو ٨٢ ألف عنصر دفعة واحدة فيثقل الجوال؛ فجسم كل مدخل مطوي يُكتب حين يُفتح أول مرة
  let LZ = [];
  const lazy = (cls, sum, fn, open) => open ? `<details class="${cls}" open><summary>${sum}</summary>${fn()}</details>` : `<details class="${cls}" data-fhz="${LZ.push(fn) - 1}"><summary>${sum}</summary></details>`;
  document.addEventListener("toggle", e => { const d = e.target, i = d.dataset && d.dataset.fhz; if (i === undefined || !d.open) return; delete d.dataset.fhz; const f = LZ[+i]; if (f) d.insertAdjacentHTML("beforeend", f()); }, true);

  function occ(M, list) {   // المواضع مجمّعة بالكتاب
    const by = new Map();
    for (const [bi, p] of list) { if (!by.has(bi)) by.set(bi, []); by.get(bi).push(p); }
    return `<ul class="fhocc">${[...by].map(([bi, ps]) => { const b = M.books[bi] || []; return `<li><b>${esc(b[1] || "")}</b>${b[2] ? ` <span class="mut">— ${esc(b[2])}</span>` : ""}: ${ps.slice(0, 40).map(p => `<a href="#/book/${esc(b[0])}/${p}">ص ${n(p)}</a>`).join("، ")}${ps.length > 40 ? " …" : ""}</li>`; }).join("")}</ul>`;
  }
  const books = list => new Set(list.map(x => x[0])).size;
  const cnt = list => `<span class="mut">${n(list.length)} موضعًا في ${n(books(list))} كتابًا</span>`;
  function pager(total, pg, tab, q) {
    const pages = Math.ceil(total / PER); if (pages < 2) return "";
    const u = p => "#/fihris/" + tab + "?" + new URLSearchParams(Object.assign(q ? { q } : {}, p > 1 ? { pg: p } : {}));
    return `<p class="row" style="justify-content:center;gap:8px">${pg > 1 ? `<a class="btn s" href="${u(pg - 1)}">السابق</a>` : ""}<span class="mut">${n(pg)} من ${n(pages)}</span>${pg < pages ? `<a class="btn s" href="${u(pg + 1)}">التالي</a>` : ""}</p>`;
  }
  // الأسماء والأماكن والأحاديث: قائمة مدخلات بمواضعها، مصفاة بالبحث ومقسمة صفحات
  function listView(M, rows, tab, q, pg, extra) {
    const k = norm(q), f = k ? rows.filter(r => norm(r[0]).includes(k)) : rows;
    const part = f.slice((pg - 1) * PER, pg * PER);
    return `<p class="mut">${n(f.length)} مدخلًا${k ? ` تطابق «${esc(q)}»` : ""}.</p>
    ${part.map(([t, list]) => lazy("fhitem", `<b>${esc(t)}</b> ${cnt(list)}`, () => (extra ? extra(t) : "") + occ(M, list))).join("") || '<p class="note">لا نتائج.</p>'}
    ${pager(f.length, pg, tab, q)}`;
  }

  async function body(M, tab, q, pg) {
    if (tab === "ayat") {
      const [A, Q] = await Promise.all([get("ayat"), quran()]); if (!A) return "";
      const S = (Q && Q.suras) || [], by = {};
      for (const k in A.a) { const [s] = k.split(":"); (by[s] = by[s] || []).push(k); }
      const k = norm(q), sname = i => (S[i - 1] && S[i - 1].name || "سورة " + n(i)).replace(/[ً-ٰٟۖ-ۭ]/g, "");
      let su = Object.keys(by).map(Number).sort((a, b) => a - b);
      const atxt = key => { const [s, a] = key.split(":").map(Number); return (S[s - 1] && S[s - 1].ayat[a - 1]) || ""; };
      if (k) su = su.filter(s => norm(sname(s)).includes(k) || by[s].some(x => norm(atxt(x)).includes(k)));
      if (!su.length) return `<p class="note">لا آيات تطابق «${esc(q)}». جرّب اسم السورة أو كلمات من نص الآية كما في المصحف.</p>`;
      return `<p class="mut">${k ? `سور فيها آيات تطابق «${esc(q)}»: ${n(su.length)}` : `${n(Object.keys(A.a).length)} آية في ${n(su.length)} سورة`}. افتح السورة لترى آياتها ومواضعها.</p>
      ${su.map(s => { const ks = k && !norm(sname(s)).includes(k) ? by[s].filter(x => norm(atxt(x)).includes(k)) : by[s];
        return lazy("fhitem", `<b>${esc(sname(s))}</b> <span class="mut">${n(ks.length)} آية</span>`, () => ks.map(x => lazy("fhsub", `﴿${esc(atxt(x))}﴾ <span class="mut">[${n(x.split(":")[1])}]</span> ${cnt(A.a[x])}`, () => occ(M, A.a[x]))).join(""), !!k && su.length <= 12); }).join("")}`;
    }
    if (tab === "hadith") {
      const H = await get("hadith"); if (!H) return "";
      return `<p class="note">الأحاديث مستخرجة آليًّا مما نُسب إلى النبي ﷺ بين علامتي التنصيص، ومجمّعة بأول كلماتها؛ فالمرجع لفظ الكتاب في موضعه، والحكم عليها من قسم الحديث.</p>` +
        listView(M, H.h, tab, q, pg, t => `<p><a class="btn s" href="#/hadith?q=${encodeURIComponent(t.split(" ").slice(0, 6).join(" "))}">ابحث عنه في كتب السنة</a></p>`);
    }
    if (tab === "alam") {
      const A = await get("alam"); if (!A) return "";
      return `<p class="note">الأعلام مستخرجة آليًّا مما يتلوه الترضي أو الترحم أو التسليم في كتب الدعوة، ولا يُثبت منها إلا ما وُجد في قسم التراجم أو كان من الأنبياء والملائكة.</p>` +
        listView(M, A.n, tab, q, pg, t => `<p><a class="btn s" href="#/alam?q=${encodeURIComponent(t)}">ترجمته في قسم الأعلام</a></p>`);
    }
    if (tab === "amakin") { const P = await get("amakin"); return P ? listView(M, P.p, tab, q, pg) : ""; }
    if (tab === "mawdu") {
      const D = await get("mawdu"); if (!D) return "";
      const k = norm(q);
      const kw = `<h4>الكلمات المفتاحية للكتب</h4><div class="chips">${D.k.filter(x => !k || norm(x[0]).includes(k)).slice(0, k ? 60 : 40).map(([t, bs]) => `<a class="chip" href="#/fihris/mawdu?q=${encodeURIComponent(t)}">${esc(t)} <span class="mut">${n(bs.length)}</span></a>`).join("")}</div>`;
      if (!k) return `<p class="mut">${n(D.h.length)} عنوانًا من فهارس الكتب. اكتب موضوعًا لترى عناوينه في كل كتب الدعوة.</p>` + kw;
      const hs = D.h.filter(x => norm(x[2]).includes(k)), kb = (D.k.find(x => norm(x[0]) === k) || [0, []])[1];
      const part = hs.slice((pg - 1) * PER, pg * PER);
      return kw + (kb.length ? `<h4>كتب موضوعها «${esc(q)}»</h4><ul>${kb.map(bi => M.books[bi]).filter(Boolean).map(b => `<li><a href="#/book/${esc(b[0])}/1">${esc(b[1])}</a> <span class="mut">— ${esc(b[2])}</span></li>`).join("")}</ul>` : "") +
        `<h4>العناوين (${n(hs.length)})</h4><ul class="fhocc">${part.map(([bi, p, t]) => { const b = M.books[bi] || []; return `<li><a href="#/book/${esc(b[0])}/${p}">${esc(t)}</a> <span class="mut">— ${esc(b[1] || "")}، ص ${n(p)}</span></li>`; }).join("") || "<li>لا عناوين تطابق.</li>"}</ul>` + pager(hs.length, pg, tab, q);
    }
    return "";
  }

  async function show(q, tab) {
    tab = TABS.some(t => t[0] === tab) ? tab : "ayat";
    q = q || {}; const s = (q.q || "").trim(), pg = Math.max(1, +q.pg || 1);
    view(`<p class="mut">جارٍ تحميل الفهرس العام…</p>`);
    const M = await get("_meta");
    if (!M) return view('<p class="note">الفهرس العام لم يُولَّد بعد.</p>');
    const N = M.n || {};
    const head = `<div class="page"><div class="cmhero"><div><h2>الفهرس العام لكتب مكتبة الدعوة</h2>
      <p>فهارس جامعة تسري على كتب مكتبة الدعوة كلها (${n(N.books)} كتابًا ومجلدًا): الآيات والأحاديث والأعلام والأماكن والموضوعات، ولكل مدخل مواضعه في الكتب.</p></div></div>
      <div class="dwgrid">${[["آية", N.ayat, "ayat"], ["حديثًا", N.hadith, "hadith"], ["علَمًا", N.alam, "alam"], ["مكانًا", N.amakin, "amakin"], ["عنوانًا", N.heads, "mawdu"]].map(([t, v, k]) => `<a class="dwc" href="#/fihris/${k}"><b>${n(v)}</b><p>${t}</p></a>`).join("")}</div>
      <nav class="chips">${TABS.map(([k, t]) => `<a class="chip${k === tab ? " x" : ""}" href="#/fihris/${k}"${k === tab ? ' aria-current="page"' : ""}>${t}</a>`).join("")}</nav>
      <form data-form="fhq" class="stepper" style="margin:10px 0"><input name="q" type="search" value="${esc(s)}" placeholder="${{ ayat: "اسم السورة أو كلمات من الآية", hadith: "كلمات من الحديث", alam: "اسم العلم", amakin: "اسم المكان", mawdu: "الموضوع: التوحيد، الصلاة، الهمة…" }[tab]}"><button class="btn p">بحث</button></form>
      <div id="fhbody"><p class="mut">جارٍ التحميل…</p></div>
      <p class="mut" style="margin-top:14px">يتجدد الفهرس آليًّا كلما تغيّرت نصوص الكتب أو أُضيف كتاب؛ آخر تحديث ${esc(M.updated || "")}. الاستخراج آلي، والمرجع نص الكتاب في موضعه؛ ومن رأى خطأ فليبلغنا من <a href="#/contact">التواصل</a>.</p></div>`;
    view(head);
    const f = document.querySelector('[data-form="fhq"]');
    if (f) f.onsubmit = e => { e.preventDefault(); const v = f.q.value.trim(); location.hash = "#/fihris/" + tab + (v ? "?q=" + encodeURIComponent(v) : ""); };
    const box = document.getElementById("fhbody"); if (box) { LZ = []; box.innerHTML = await body(M, tab, s, pg); }
  }
  return { view: show };
})();
