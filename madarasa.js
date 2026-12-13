/* مجلس المدارسة (#/madarasa) — مستلهم من «المدارسة الذكية» في موقع زاد (دراسة docs/zad-study.md، طلب المدير ١٣ ديسمبر ٢٠٢٦).
   ثلاث مراحل في مكان واحد: اختيار الكتاب ← اختيار الباب (من فهرس الكتاب) ← جلسة المدارسة.
   الجلسة تجمع أدوات المكتبة القائمة على الباب نفسه ولا تولّد نصًّا من خارج الكتب:
   نص الباب، اسأل المساعد عن الباب (#/ask?b&p بسياق الصفحة)، تشجير الباب (#/tashjir?from&to)، المختصر، الاختبار، الكراسة، الشروح المربوطة بالمتن (b.sharh/b.matn)، ودفتري.
   التقدم وخطة المدارسة وسجلها تُحفظ على جهاز القارئ (localStorage «mdr»)؛ لا جداول جديدة. */
const MDR = (() => {
  const KEY = "mdr", T = (s, n) => { s = String(s || ""); return s.length > n ? s.slice(0, n - 1) + "…" : s; };
  const st = () => { try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {} } catch (e) { return {} } };
  const put = o => { try { localStorage.setItem(KEY, JSON.stringify(o)) } catch (e) { } };
  const rec = id => { const o = st(); return o[id] || (o[id] = { done: [], t: 0 }), o; };
  const books = () => (typeof lib !== "undefined" && lib.books) || [];
  const au = b => { try { return (A(b.authorId) || {}).name || "" } catch (e) { return "" } };
  const plain = s => String(s || "").replace(/<[^>]+>/g, " ").replace(/^#{1,6}\s*/gm, "").replace(/\*\*/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  let LISTS = null;
  const lists = async () => LISTS || (LISTS = await Promise.all(["kurrasa/_list.json", "tashjir/_list.json", "quizzes/index.json"].map(p => fetch("data/" + p).then(r => r.ok ? r.json() : null).catch(() => null))).then(([k, t, q]) => ({
    kr: new Set(Object.entries(k || {}).filter(([, v]) => v && v.ok).map(x => x[0])),
    tj: new Set(Object.entries(t || {}).filter(([, v]) => v && v.ok).map(x => x[0])),
    qz: new Set(((q || {}).items || []).filter(x => x.n > 0).map(x => x.b))
  })));
  // الشروح المربوطة بالمتن: كتاب يشير إليه بـ sharh (معرّفه)، أو شرح/تفريغ يشير إليه بـ matn (عنوانه)
  const nt = t => (typeof norm === "function" ? norm(t) : String(t || "")).replace(/\s*[—-]\s*ج\s*\S+$/, "").trim();
  const sharhOf = id => { const b = B(id) || {}, ts = [nt(b.title), nt(b.setTitle)].filter(Boolean);
    return books().filter(x => x.id !== id && (x.sharh === id || (b.set && x.sharh === b.set) || (x.matn && ts.includes(nt(x.matn))))); };
  // مشاريع «شرح الكتب والمتون» المنشورة (data/shp): المتن ← المشاريع، لربط الجلسة بمقارن الشروح في موضع الباب
  let SHP = null;
  const shp = async () => SHP || (SHP = (async () => { const M = {}; try {
    const L = await fetch("data/shp/_list.json").then(r => r.ok ? r.json() : {});
    for (const [pid, v] of Object.entries(L || {})) { if (!v || v.st !== "published") continue; (v.matn || []).forEach(m => (M[m] = M[m] || []).push([pid, v.t]));
      if (!(v.matn || []).length) { const P = await fetch("data/shp/" + pid + ".json").then(r => r.ok ? r.json() : null).catch(() => null); ((P || {}).matn || []).forEach(m => (M[m] = M[m] || []).push([pid, v.t])); } }
  } catch (e) { } return M; })());
  // أبواب الكتاب من فهرسه (أعلى مستوى إن كان الفهرس متدرجًا)، وحدود صفحات كل باب
  function chapters(b) {
    let toc = (b.toc || []).filter(x => x && x.t && +x.p > 0);
    if (toc.length > 40 && toc.some(x => x.l != null)) { const m = Math.min(...toc.map(x => +x.l || 0)); const top = toc.filter(x => (+x.l || 0) === m); if (top.length >= 3) toc = top; }
    toc = toc.slice().sort((a, c) => a.p - c.p);
    const N = (b.pages || []).length || b.n || 1;
    return toc.map((x, i) => ({ t: x.t, p: +x.p, q: Math.max(+x.p, Math.min(N, (toc[i + 1] ? +toc[i + 1].p - 1 : N))) }));
  }
  const pct = (C, done) => { const all = C.reduce((s, c) => s + (c.q - c.p + 1), 0) || 1, d = C.reduce((s, c, i) => s + (done.includes(i) ? c.q - c.p + 1 : 0), 0); return Math.round(100 * d / all); };
  const bar = v => `<span class="mdrbar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${v}"><i style="width:${v}%"></i></span>`;
  const steps = k => `<ol class="mdrsteps" aria-label="مراحل المدارسة">${["اختيار الكتاب", "اختيار الباب", "جلسة المدارسة"].map((s, i) => `<li${i === k ? ' aria-current="step"' : ""}${i < k ? ' class="ok"' : ""}><b>${toAr(i + 1)}</b>${s}</li>`).join("")}</ol>`;
  const bcard = (b, extra) => `<a class="mdrbk" href="#/madarasa/${encodeURIComponent(b.id)}"><b>${esc(T(b.title, 70))}</b><small>${esc(au(b))}</small>${extra || ""}</a>`;

  /* المرحلة ١: اختيار الكتاب */
  async function home(q) {
    const L = await lists(), O = st(), all = books();
    const mine = Object.entries(O).filter(([k, v]) => v && v.t && B(k)).sort((a, c) => c[1].t - a[1].t).slice(0, 8);
    const SP = await shp(), seen = new Set(), withSh = [];
    const addM = b => { if (!b) return; const k = b.set || b.id; if (seen.has(k)) return; seen.add(k); withSh.push(b); };
    Object.keys(SP).sort().forEach(m => addM(B(m)));
    all.forEach(x => { if (x.sharh) addM(B(x.sharh)); });
    const full = all.filter(x => L.kr.has(x.id) && L.tj.has(x.id) && L.qz.has(x.id)).slice(0, 12);
    const qs = (q.s || "").trim(), hits = qs ? all.filter(x => (x.title || "").includes(qs) || au(x).includes(qs)).slice(0, 30) : [];
    document.title = "مجلس المدارسة — " + (typeof SITE !== "undefined" ? SITE : "المكتبة");
    view(`<section class="mdr"><header class="mdrhero"><h1>مجلس المدارسة</h1><p>اختر كتابًا ثم بابًا منه، وادرسه في مجلس واحد: نصه، وسؤال المساعد عنه بسياق صفحته، وتشجيره، ومختصره، واختباره، وكراسته، وشروحه المربوطة به. ويُحفظ تقدمك وخطتك على جهازك.</p></header>${steps(0)}
      <form class="mdrfind" role="search" onsubmit="event.preventDefault();location.hash='#/madarasa?s='+encodeURIComponent(this.s.value)"><input name="s" value="${esc(qs)}" placeholder="ابحث عن كتاب أو مؤلف" aria-label="ابحث عن كتاب للمدارسة"><button class="btn p">ابحث</button></form>
      ${qs ? `<h2>نتائج «${esc(qs)}»</h2>${hits.length ? `<div class="mdrgrid">${hits.map(x => bcard(x)).join("")}</div>` : `<p class="note">لا كتاب بهذا الاسم.</p>`}` : ""}
      ${mine.length ? `<h2>مدارساتي</h2><div class="mdrgrid">${mine.map(([k, v]) => { const b = B(k); return bcard(b, `${v.pc != null ? bar(v.pc) + `<small>${toAr(v.pc)}٪ • ` : "<small>"}${v.last != null ? "آخر باب: " + esc(T(v.lt || "", 40)) : "لم تبدأ بعد"}</small>`) }).join("")}</div>` : ""}
      ${withSh.length ? `<h2>المدارسة مع الشروح</h2><p class="mut">متون في المكتبة مربوطة بشروحها؛ تقرأ الباب ثم شرحه في الجلسة نفسها.</p><div class="mdrgrid">${withSh.slice(0, 12).map(x => bcard(x, `<small class="mdrtag">${SP[x.id] ? "مقارن الشروح" + (sharhOf(x.id).length ? " • " + toAr(sharhOf(x.id).length) + " شرح" : "") : toAr(sharhOf(x.id).length) + " شرح"}</small>`)).join("")}</div>` : ""}
      ${full.length ? `<h2>كتب اكتملت أدواتها</h2><p class="mut">لها كراسة وتشجير واختبار محرَّرة.</p><div class="mdrgrid">${full.map(x => bcard(x, '<small class="mdrtag">كراسة • تشجير • اختبار</small>')).join("")}</div>` : ""}
    </section>`);
  }

  /* المرحلة ٢: اختيار الباب + خطة المدارسة */
  async function book(id, q) {
    const b0 = B(id); if (!b0) return view('<p class="note">الكتاب غير موجود.</p>');
    let b; try { b = await loadBook(id) } catch (e) { return view(`<p class="note">تعذر فتح الكتاب: ${esc(e.message)}</p>`) }
    const C = chapters(b), O = rec(id), R = O[id];
    document.title = "مدارسة: " + b0.title;
    if (!C.length) return view(`<section class="mdr">${steps(1)}<h1>${esc(b0.title)}</h1><p class="note">لا فهرس أبواب لهذا الكتاب بعد؛ ادرسه من القارئ مباشرة.</p><p><a class="btn p" href="#/book/${esc(id)}/1">افتح الكتاب</a> <a class="btn" href="#/ask?b=${encodeURIComponent(id)}&p=1">اسأل المساعد عنه</a></p></section>`);
    const P = R.plan, today = P ? Math.min(P.days.length - 1, Math.max(0, Math.floor((Date.now() - P.s) / 864e5))) : -1;
    view(`<section class="mdr"><p><a href="#/madarasa">مجلس المدارسة</a> ›</p>${steps(1)}
      <header class="mdrbh"><h1>${esc(b0.title)}</h1><p class="mut">${esc(au(b0))} • ${toAr(C.length)} بابًا</p>${bar(pct(C, R.done))}<small>${R.done.length ? `أتممت ${toAr(R.done.length)} من ${toAr(C.length)} بابًا (${toAr(pct(C, R.done))}٪ من صفحات الكتاب)` : "لم تبدأ بعد؛ اختر بابًا"}</small></header>
      <details class="mdrplan"${P ? " open" : ""}><summary>🗓 خطة المدارسة${P ? ` — اليوم ${toAr(today + 1)} من ${toAr(P.days.length)}` : ""}</summary>
        ${P ? `<ol class="mdrdays">${P.days.map((d, i) => `<li${i === today ? ' class="now"' : ""}><b>اليوم ${toAr(i + 1)}</b> ${d.length <= 4 ? d.map(ci => `<a href="#/madarasa/${encodeURIComponent(id)}/${ci + 1}"${R.done.includes(ci) ? ' class="ok"' : ""}>${esc(T(C[ci].t, 46))}</a>`).join("، ") : `من <a href="#/madarasa/${encodeURIComponent(id)}/${d[0] + 1}">${esc(T(C[d[0]].t, 40))}</a> إلى <a href="#/madarasa/${encodeURIComponent(id)}/${d[d.length - 1] + 1}">${esc(T(C[d[d.length - 1]].t, 40))}</a> <small class="mut">(${toAr(d.length)} بابًا، ص ${toAr(C[d[0]].p)}–${toAr(C[d[d.length - 1]].q)}${d.every(ci => R.done.includes(ci)) ? "، ✓ أُتمّ" : ""})</small>`}</li>`).join("")}</ol>` : ""}
        <form class="row" onsubmit="event.preventDefault();MDR.plan('${esc(id)}',+this.d.value)"><label>وزّع الأبواب على <input name="d" type="number" min="1" max="365" value="${P ? P.days.length : Math.min(30, Math.max(3, Math.ceil(C.length / 3)))}" style="width:5em"> يومًا</label><button class="btn p">${P ? "أعد الخطة" : "اصنع الخطة"}</button>${P ? ` <button type="button" class="btn s" onclick="MDR.plan('${esc(id)}',0)">احذف الخطة</button>` : ""}</form>
        <p class="mut">تُوزَّع الأبواب على الأيام بحسب عدد صفحاتها، والخطة على جهازك.</p></details>
      <h2>اختر الباب</h2><ol class="mdrch">${C.map((c, i) => `<li${R.done.includes(i) ? ' class="ok"' : ""}><a href="#/madarasa/${encodeURIComponent(id)}/${i + 1}"><span>${esc(c.t)}</span><small>ص ${toAr(c.p)}${c.q > c.p ? "–" + toAr(c.q) : ""}</small></a></li>`).join("")}</ol></section>`);
  }

  /* المرحلة ٣: جلسة المدارسة */
  async function session(id, n) {
    const b0 = B(id); if (!b0) return view('<p class="note">الكتاب غير موجود.</p>');
    let b; try { b = await loadBook(id) } catch (e) { return view(`<p class="note">تعذر فتح الكتاب: ${esc(e.message)}</p>`) }
    const C = chapters(b), i = Math.max(0, Math.min(C.length - 1, n - 1)), c = C[i]; if (!c) return book(id, {});
    const O = rec(id), R = O[id]; R.t = Date.now(); R.last = i; R.lt = c.t; R.pc = pct(C, R.done); put(O);
    const [L, SP] = await Promise.all([lists(), shp()]), sh = sharhOf(id), eid = encodeURIComponent(id), pj = SP[id] || [];
    const txt = plain((b.pages || []).slice(c.p - 1, Math.min(c.q, c.p + 2)).join("\n\n")), cut = txt.length > 3500;
    const tool = (u, ic, t, d) => `<a class="mdrtool" href="${u}"><span aria-hidden="true">${ic}</span><b>${t}</b><small>${d}</small></a>`;
    const ask = s => `#/ask?q=${encodeURIComponent(s)}`;
    document.title = c.t + " — مدارسة " + b0.title;
    view(`<section class="mdr"><p><a href="#/madarasa">مجلس المدارسة</a> › <a href="#/madarasa/${eid}">${esc(T(b0.title, 50))}</a> ›</p>${steps(2)}
      <header class="mdrbh"><h1>${esc(c.t)}</h1><p class="mut">${esc(b0.title)} • الباب ${toAr(i + 1)} من ${toAr(C.length)} • ص ${toAr(c.p)}${c.q > c.p ? "–" + toAr(c.q) : ""}</p></header>
      <div class="mdrsess"><article class="mdrtext"><h2>نص الباب</h2><div class="mdrbody">${esc(cut ? txt.slice(0, 3500) + "…" : txt).replace(/\n/g, "<br>")}</div>
        <p><a class="btn p" href="#/book/${eid}/${c.p}">${cut || c.q > c.p + 2 ? "أكمل الباب في القارئ" : "افتحه في القارئ"}</a></p></article>
      <aside class="mdrtools" aria-label="أدوات المدارسة"><h2>مذاكرة الباب</h2>
        ${tool(`#/ask?b=${eid}&p=${c.p}`, "💬", "اسأل المساعد", "شرح الصفحة ونقاش حر بسياق الباب")}
        ${tool(`#/tashjir/${eid}?from=${c.p}&to=${c.q}`, "🌳", "شجّر الباب", "خريطة ذهنية من نصه")}
        ${tool(`#/summary?b=${eid}&r=25`, "📝", "المختصر", "خلاصة الكتاب بأبوابه، وانتقل إلى هذا الباب")}
        ${L.qz.has(id) ? tool(`#/quizzes/${eid}`, "✅", "اختبر نفسك", "أسئلة محرَّرة بثلاثة مستويات") : tool(ask(`اكتب لي أسئلة مراجعة على باب «${c.t}» من كتاب «${b0.title}» مع إجاباتها من نصه`), "✅", "أسئلة مراجعة", "يكتبها المساعد من نص الكتاب")}
        ${L.kr.has(id) ? tool(`#/kurrasat/${eid}`, "📒", "الكراسة", "مذاكرة ومراجعة الكتاب") : ""}
        ${tool(ask(`ضع لي خطة مذاكرة لباب «${c.t}» من كتاب «${b0.title}»: مسائله وترتيب دراستها وما يُحفظ منها`), "🧭", "خطة مذاكرة الباب", "مسائله وترتيبها وما يُحفظ")}
        ${tool("#/mine", "🗒", "دفتري", "فوائدك وتعليقاتك على الكتب")}
        ${L.tj.has(id) || L.qz.has(id) ? `<h3>مجتمع المدارسة</h3>` : ""}${L.tj.has(id) ? `<button type="button" class="mdrtool" data-mpkind="tj" data-b="${esc(id)}" data-lvl="3" data-from="${c.p}" data-to="${c.q}"><span aria-hidden="true">🌍</span><b>انشر تشجير الباب</b><small>في مجتمع المكتبة لزملائك</small></button>` : ""}${L.qz.has(id) ? `<button type="button" class="mdrtool" data-mpkind="qz" data-b="${esc(id)}" data-l="mid"><span aria-hidden="true">🌍</span><b>شارك اختبارًا قصيرًا</b><small>خمسة أسئلة من بنك الكتاب</small></button>` : ""}
        ${pj.length ? `<h3>شروح الباب</h3>${tool(`#/sharh/cmp?b=${eid}&p=${c.p}`, "⚖️", "الشروح على هذا الموضع", "ما قاله كل شارح في الباب، متقابلًا")}${pj.map(([k, t]) => tool(`#/sharh/${encodeURIComponent(k)}`, "🎓", esc(T(t, 40)), "مشروع الشرح كاملًا")).join("")}` : ""}
        ${sh.length ? `<h3>${pj.length ? "كتب الشروح والتفريغات" : "شروح الباب"}</h3>${(() => { const G = new Map(); sh.forEach(x => { const k = x.set || x.id; if (!G.has(k)) G.set(k, []); G.get(k).push(x); }); return [...G.values()].slice(0, 6).map(g => { const x = g[0], t = g.length > 1 ? (x.setTitle || String(x.title).replace(/\s*[—-].*$/, "")) : x.title; return tool(`#/book/${encodeURIComponent(x.id)}/1`, (x.tags || []).includes("tafrigh") ? "🎙" : "🎓", esc(T(t, 40)), esc((au(x) || "شرح مربوط بالمتن") + (g.length > 1 ? " • " + toAr(g.length) + " درسًا" : ""))); }).join(""); })()}` : ""}
      </aside></div>
      <nav class="mdrnav">${i > 0 ? `<a class="btn" href="#/madarasa/${eid}/${i}">→ الباب السابق</a>` : "<span></span>"}
        <button class="btn ${R.done.includes(i) ? "" : "p"}" onclick="MDR.mark('${esc(id)}',${i})">${R.done.includes(i) ? "✓ أتممته (إلغاء)" : "أتممت مدارسة الباب"}</button>
        ${i < C.length - 1 ? `<a class="btn" href="#/madarasa/${eid}/${i + 2}">الباب التالي ←</a>` : "<span></span>"}</nav><section class="mdrcm" id="mdrcm" hidden><h2>من مدارسات الزملاء في هذا الكتاب</h2><div class="mdrcmg"></div><p><a href="#/community?k=study">كل التشجيرات والاختبارات في مجتمع المكتبة ←</a></p></section></section>`);
    feed(id);
  }

  // «مجتمع المدارسة»: ما نشره الأعضاء على هذا الكتاب (تشجير، اختبار قصير، مختارات) في مجتمع المكتبة، الظاهر منه فقط
  async function feed(id) {
    try { if (typeof Members === "undefined" || !Members.on() || typeof quoteHtml !== "function") return;
      const L = (await Members.posts({ book: id, visible: true, limit: 12 })).slice(0, 6), box = document.getElementById("mdrcm"); if (!box || !L.length) return;
      box.querySelector(".mdrcmg").innerHTML = L.map(x => `<article class="mdrcmi"><p class="mut">${x.uid ? `<a href="#/member/${esc(x.uid)}">${esc(x.name)}</a>` : esc(x.name)}</p>${quoteHtml(x.quote)}</article>`).join(""); box.hidden = false;
    } catch (e) { }
  }
  async function mark(id, i) {
    const O = rec(id), R = O[id], k = R.done.indexOf(i); if (k >= 0) R.done.splice(k, 1); else R.done.push(i);
    try { const b = await loadBook(id); R.pc = pct(chapters(b), R.done) } catch (e) { }
    put(O); const C = (() => { try { return chapters(B(id)) } catch (e) { return [] } })();
    if (k < 0 && i + 1 < (C.length || Infinity)) location.hash = `#/madarasa/${encodeURIComponent(id)}/${i + 2}`; else session(id, i + 1);
  }
  async function plan(id, days) {
    const O = rec(id), R = O[id];
    if (!days) { delete R.plan; put(O); return book(id, {}); }
    const C = chapters(await loadBook(id)), W = C.map(c => c.q - c.p + 1), tot = W.reduce((a, c) => a + c, 0), D = Math.min(days, C.length), per = tot / D, out = [[]];
    let acc = 0; C.forEach((c, i) => { if (out[out.length - 1].length && acc + W[i] / 2 > per * out.length && out.length < D) out.push([]); out[out.length - 1].push(i); acc += W[i]; });
    R.plan = { s: new Date().setHours(0, 0, 0, 0), days: out }; R.t = R.t || Date.now(); put(O); book(id, {});
  }
  async function view_(q, id, n) { if (!id) return home(q || {}); if (n) return session(id, +n || 1); return book(id, q || {}); }
  return { view: view_, mark, plan, chapters };
})();
