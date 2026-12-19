/* «البطاقات المعرفية» (طلب المدير ٦ ديسمبر ٢٠٢٦): إنفوجرافيك تعليمي مربع أو طولي يُبنى آليًّا من التشجير ومن الكراسات،
   على أنماط بطاقات المعاهد العلمية: فروع معيَّنة بنقاط، أعمدة بدوائر، مقابلة بين لفظين، رايات مرقمة، سلسلة سداسية، شبكة أمثلة،
   حلقة حول عنوان، بطاقة قاعدة (تعريف ثم أقسام بأمثلة)، أقسام بجداول، سؤال تحدٍّ، وتقييم ذاتي.
   يُختار النمط من شكل المادة (عدد الفروع وطول النص ووجود الأمثلة)، وللإدارة والقارئ تغييره، والتصدير صورة PNG أو PDF لكل البطاقات.
   النص من مادة الكتاب نفسها كما في التشجير والكراسة؛ لا يُضاف فيها شيء من خارجه، والعزو (الكتاب والصفحة) في تذييل كل بطاقة. */
const IGC = (() => {
  const X = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const A = n => typeof toAr === "function" ? toAr(n) : String(n);
  const NUM = n => A(String(n).padStart(2, "0"));
  const clip = (t, n) => { t = String(t || "").replace(/==/g, "").replace(/\s+/g, " ").trim(); if (t.length <= n) return t; const c = t.slice(0, n); return c.slice(0, Math.max(c.lastIndexOf(" "), n * .6)).replace(/[،,:؛\s]+$/, "") + "…"; };
  const AYAH = /﴿[^﴾]*﴾|\{[^}]*\}/;
  const isAyah = t => /^\s*[﴿{]/.test(String(t || ""));
  // السمات: لون أساسي داكن ولون مساعد فاتح (يجتاز النص الأبيض على الأساسي والداكن على المساعد ٤٫٥:١)
  const THEMES = { teal: ["#0d5d63", "#d6d79c", "#7c7f2e", "مخضر"], green: ["#0f5c4d", "#e3d6a3", "#8a6d1f", "زمردي"], blue: ["#1f4e8c", "#cfe0f1", "#2d5f99", "أزرق"], plum: ["#5b3a7a", "#e7d8ef", "#6b4a8a", "بنفسجي"], sand: ["#7a4a1f", "#efdcbc", "#8a5a2b", "رملي"] };
  const LAYOUTS = { diamond: "فروع معيَّنة", pillars: "أعمدة بدوائر", contrast: "مقابلة", ribbons: "رايات مرقمة", hex: "سلسلة سداسية", grid: "شبكة بطاقات", ring: "حلقة حول العنوان", rule: "بطاقة قاعدة", columns: "أقسام بجداول", puzzle: "سؤال تحدٍّ", poll: "تقييم ذاتي" };
  const LOGO = "assets/logo-sdsl-128.png";

  // اختيار النمط من شكل المادة
  function auto(c) {
    const it = c.items || [], n = it.length, deep = it.filter(x => (x.c || []).length).length, len = it.reduce((a, x) => a + String(x.d || "").length, 0) / Math.max(1, n);
    if (c.q && c.q.o) return "puzzle";
    if (n === 2) return "contrast";
    if (c.sub && it.some(x => x.ex) && n <= 4) return "rule";
    if (deep >= Math.max(2, n - 1) && n >= 2 && n <= 4 && it.every(x => (x.c || []).every(y => typeof y === "object"))) return "columns";
    if (deep >= Math.max(2, n - 1) && n >= 3 && n <= 5) return "diamond";
    if (n >= 3 && n <= 4 && (len > 40 || it.some(x => x.ex))) return "pillars";
    if (n >= 5 && it.some(x => x.ex)) return "grid";
    if (n >= 4 && n <= 7 && len <= 70 && len > 0) return "hex";
    if (n >= 5 && n <= 7 && !len && it.every(x => String(x.t).length <= 60)) return "ring";
    return "ribbons";
  }
  const sub = (y, n) => typeof y === "object" ? y : { t: y };

  // ———— الأنماط: كل نمط يعيد محتوى الجسم ————
  const L = {
    diamond(c) { const it = c.items.slice(0, 5);
      return `<div class="g-dm g-n${it.length}">${it.map((x, i) => `<div class="g-dmc" style="--o:${i % 2 ? 1 : 0}"><div class="g-dmd"><b style="font-size:${String(x.t).length <= 10 ? 28 : String(x.t).length <= 18 ? 24 : 20}px">${X(clip(x.t, 30))}</b></div><ul>${(x.c || (x.d ? [x.d] : [])).slice(0, 3).map(y => { y = sub(y); return `<li>${y.d ? `<small>${X(clip(y.t, 30))}</small><span>${X(clip(y.d, 70))}</span>` : `<span>${X(clip(y.t, 80))}</span>`}</li>`; }).join("")}</ul></div>`).join("")}</div>`; },
    pillars(c) { const it = c.items.slice(0, 4);
      return `<div class="g-pl g-n${it.length}"><svg class="g-arr" viewBox="0 0 1000 90" preserveAspectRatio="none">${it.map((_, i) => { const x = 1000 - (i + .5) * 1000 / it.length; return `<path d="M500 4 Q ${(500 + x) / 2} 10 ${x} 80"/><path d="M${x - 9} 70 L${x} 84 L${x + 9} 70"/>`; }).join("")}</svg>${it.map(x => `<div class="g-plc"><div class="g-plh"><b>${X(clip(x.t, 30))}</b></div><div class="g-plb">${x.d ? `<p>${X(clip(x.d, 150))}</p>` : ""}${x.ex ? `<p class="g-ex${isAyah(x.ex) ? " ay" : ""}">${X(clip(x.ex, 120))}</p>` : ""}${(x.c || []).slice(0, 3).map(y => `<p class="g-pls">${X(clip(sub(y).t, 70))}</p>`).join("")}</div></div>`).join("")}</div>`; },
    contrast(c) { const it = c.items.slice(0, 2);
      return `<div class="g-ct">${it.map((x, i) => `<div class="g-ctc g-ct${i}"><div class="g-cth"><i>${/خطأ|باطل|مذموم|شبهة|المنهي|مكروه|محرم/.test(x.t) ? "✕" : /صواب|صحيح|الحق|جواب|ممدوح|مشروع/.test(x.t) ? "✓" : A(i + 1)}</i><b>${X(clip(x.t, 40))}</b></div><div class="g-ctb">${x.d ? `<p class="g-ctd">${X(clip(x.d, 170))}</p>` : ""}${(x.c || []).slice(0, 4).map(y => { y = sub(y); return `<p class="g-ctr">${y.d ? `<small>${X(clip(y.t, 34))}</small>` : ""}${X(clip(y.d || y.t, 110))}</p>`; }).join("")}${x.ex ? `<hr><p class="g-ex${isAyah(x.ex) ? " ay" : ""}">${X(clip(x.ex, 120))}</p>` : ""}</div></div>`).join("")}</div>`; },
    ribbons(c) { const it = c.items.slice(0, 9), per = it.length <= 4 ? 2 : 3, rows = [];
      for (let i = 0; i < it.length; i += per) rows.push(it.slice(i, i + per));
      return `<div class="g-rb">${rows.map((r, ri) => `<div class="g-rbr" style="--per:${per}">${r.map((x, j) => `<div class="g-rbi"><span class="g-rbt${(ri * per + j) % 2 ? " alt" : ""}">${NUM(ri * per + j + 1)}</span><b>${X(clip(x.t, x.d ? 46 : 100))}</b>${x.d ? `<p>${X(clip(x.d, per === 2 ? 150 : 100))}</p>` : ""}${x.ex ? `<p class="g-ex${isAyah(x.ex) ? " ay" : ""}">${X(clip(x.ex, 80))}</p>` : ""}</div>`).join("")}</div>`).join("")}</div>`; },
    hex(c) { const it = c.items.slice(0, 7), n = it.length, w = Math.min(210, 940 / (n * .86 + .14));
      return `<div class="g-hx" style="--hw:${w.toFixed(0)}px">${it.map((x, i) => `<div class="g-hxi${i % 2 ? " up" : ""}"><div class="g-hxl g-box"><i>${NUM(i + 1)}</i><b>${X(clip(x.t, 32))}</b>${x.d ? `<p>${X(clip(x.d, 80))}</p>` : ""}</div><div class="g-hxs"></div><div class="g-hxh"><span>${A(i + 1)}</span></div><div class="g-hxg"></div><div class="g-hxe"></div></div>`).join("")}</div>`; },
    grid(c) { const it = c.items.slice(0, 9), per = it.length <= 4 ? 2 : 3;
      return `<div class="g-gr" style="--per:${per}">${it.map(x => `<div class="g-gri"><b>${X(clip(x.t, 40))}</b>${x.ex || x.d ? `<span class="g-grl">${x.ex ? "مثال" : "بيانه"}</span><p class="${x.ex && isAyah(x.ex) ? "ay" : ""}">${X(clip(x.ex || x.d, per === 2 ? 150 : 95))}</p>` : ""}</div>`).join("")}</div>`; },
    ring(c) { const it = c.items.slice(0, 8), n = it.length;
      return `<div class="g-rg"><div class="g-rgc"><b>${X(c.center && c.center !== c.t ? clip(c.center, 40) : A(n))}</b>${c.center && c.center !== c.t ? "" : `<small>${n > 2 && n < 11 ? "مسائل" : "مسألة"}</small>`}</div>${it.map((x, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n, l = 50 + 34 * Math.cos(a), t = 50 + 32 * Math.sin(a); return `<div class="g-rgi" style="left:${l.toFixed(1)}%;top:${t.toFixed(1)}%;--ang:${(i * 360 / n + 200).toFixed(0)}deg"><i>${A(i + 1)}</i><p class="g-box"><b>${X(clip(x.t, x.d ? 30 : 64))}</b>${x.d ? X(" " + clip(x.d, 44)) : ""}</p></div>`; }).join("")}</div>`; },
    rule(c) { const it = c.items.slice(0, 4);
      return `<div class="g-ru">${c.sub ? `<div class="g-rud"><div class="g-h4">التعريف</div><p>${X(clip(c.sub, 220))}</p></div>` : ""}${it.map((x, i) => `<div class="g-rus"><div class="g-rut"><i>${NUM(i + 1)}</i><b>${X(clip(x.t, 50))}</b></div><div class="g-rub">${x.ex ? `<p class="g-ex${isAyah(x.ex) ? " ay" : ""}">${X(clip(x.ex, 130))}</p>` : ""}${x.d ? `<p>${X(clip(x.d, 160))}</p>` : ""}</div></div>`).join("")}</div>`; },
    columns(c) { const it = c.items.slice(0, 4);
      return `<div class="g-co g-n${it.length}"><svg class="g-coj" viewBox="0 0 1000 60" preserveAspectRatio="none"><path d="M500 0 V26 M${1000 - 500 / it.length} 60 V26 H${500 / it.length} V60"/></svg>${it.map(x => `<div class="g-coc"><div class="g-coh"><b>${X(clip(x.t, 40))}</b>${x.d ? `<small>${X(clip(x.d, 50))}</small>` : ""}</div>${(x.c || []).slice(0, 4).map(y => { y = sub(y); return `<div class="g-cor">${y.d ? `<span>${X(clip(y.t, 24))}</span>` : ""}<p>${X(clip(y.d || y.t, 110))}</p></div>`; }).join("")}</div>`).join("")}</div>`; },
    puzzle(c) { const q = c.q || {}, o = (q.o || c.items.map(x => x.t)).slice(0, 4);
      return `<div class="g-pz"><div class="g-pzb">${X(clip(q.ask || c.t, 110))}</div><div class="g-pzo g-n${o.length}">${o.map((x, i) => `<div class="g-pzi" data-ok="${i === q.a ? 1 : 0}"><i>${A(i + 1)}</i><p>${X(clip(x, 90))}</p></div>`).join("")}</div><div class="g-pzq">${X(q.hint || "اختر رقم الإجابة الصحيحة")}</div></div>`; },
    poll(c) { const it = c.items.slice(0, 4), ic = ["📖", "✍️", "📈", "💚"];
      return `<div class="g-po">${it.map((x, i) => `<div class="g-poi"><span class="g-poic">${ic[i]}</span><i>${NUM(i + 1)}</i><p>${X(clip(x.t, 90))}</p></div>`).join("")}<div class="g-pof">${X(c.foot || "اكتب رقم إجابتك")}</div></div>`; }
  };

  function card(c, o) {
    o = o || {}; const lay = L[c.L] ? c.L : auto(c), th = THEMES[c.th || o.th] || THEMES.teal, H = (c.size || o.size) === "tall" ? 1350 : 1080;
    let cc = c;
    if (c.challenge && lay !== "puzzle" && lay !== "poll" && (c.items || []).length >= 3) { // بطاقة تحدٍّ: يُخفى فرع ويُسأل عنه
      const k = c.items.length > 3 ? Math.floor(c.items.length / 2) : 1; cc = Object.assign({}, c, { items: c.items.map((x, i) => i === k ? { t: "؟", d: x.d ? "…" : "", c: x.c ? x.c.map(() => "…") : undefined } : x) });
      cc.ask = `ما «${A(k + 1)}» الناقص؟`; cc.ans = c.items[k].t;
    }
    return `<div class="igc g-${lay}" dir="rtl" lang="ar" style="--p:${th[0]};--a:${th[1]};--pa:${th[2]};height:${H}px;--k:${c.k || 1}" data-l="${lay}">
<div class="g-hd"><img class="g-lg" src="${o.logo || LOGO}" alt=""><span class="g-tag">${X(c.tag || "بطاقة معرفية")}</span><div class="g-h2"><span>${X(clip(c.t, 70))}</span></div>${c.sub && lay !== "rule" ? `<p class="g-sub">${X(clip(c.sub, 150))}</p>` : ""}</div>
<div class="g-m">${L[lay](cc)}</div>${cc.ask ? `<div class="g-ask"><b>🧩 ${X(cc.ask)}</b><span class="g-ans" data-ans="${X(cc.ans || "")}">اضغط لإظهار الجواب</span></div>` : ""}
<div class="g-ft"><span class="g-src">${X(clip(c.src || "", 90))}</span><span class="g-brand"><b>مكتبة الدعوة السلفية</b> • dawahlibrary.org</span></div></div>`;
  }
  // تصغير الخط حتى يتسع الجسم لمحتواه (لا يُقص نص)
  // الأحجام في الجسم مضروبة في --k: يُكبَّر الخط إن فضل مكان، ويُصغَّر حتى لا يفيض نص عن البطاقة ولا عن صناديقه الثابتة (المعين والدائرة والسداسي)
  function fit(el) { const m = el.querySelector(".g-m"); if (!m) return; const bx = [...m.querySelectorAll(".g-box")];
    const over = () => m.scrollHeight > m.clientHeight + 2 || m.scrollWidth > m.clientWidth + 2 || bx.some(b => b.scrollHeight > b.clientHeight + 1 || b.scrollWidth > b.clientWidth + 1);
    let lo = .45, hi = el.style.height === "1350px" ? 1.55 : 1.35; m.style.setProperty("--k", hi); if (!over()) return;
    for (let i = 0; i < 9; i++) { const k = (lo + hi) / 2; m.style.setProperty("--k", k.toFixed(3)); if (over()) hi = k; else lo = k; }
    m.style.setProperty("--k", lo.toFixed(3)); }

  // ———— البناء من التشجير: بطاقة لكل باب وفصل له فروع ————
  function fromTree(tree, meta) {
    meta = meta || {}; const out = [], pg = n => Array.isArray(n.p) ? n.p[0] : n.p, src = n => [meta.title ? "«" + meta.title + "»" : "", pg(n) ? "ص " + A(pg(n)) : ""].filter(Boolean).join("، ");
    const kids = n => (n.c || []).filter(x => !x.g && x.t);
    const mk = (n, path) => { const ks = kids(n); if (ks.length < 2) return;
      const items = ks.slice(0, 9).map(k => { const g = kids(k); return { t: k.t, d: k.q ? "«" + k.q + "»" : (g.length === 1 ? g[0].t : ""), c: g.length > 1 ? g.slice(0, 3).map(x => x.t) : undefined }; });
      out.push({ t: n.t, sub: n.q ? "«" + n.q + "»" : "", items, src: src(n), path, tag: meta.tag || "من تشجير الكتاب" }); };
    (function walk(n, path, d) { if (out.length >= 48) return; if (d > 0) mk(n, path); kids(n).forEach((k, i) => { if (d < 2) walk(k, path === "" ? String(i) : path + "." + i, d + 1); }); })(tree, "", 0);
    if (!out.length) mk(tree, "");
    return out;
  }
  // ———— البناء من الكراسة: بطاقة لكل كتلة تصلح (أنواع، مقارنة، مراتب، خطوات، تعريفات، أدلة، أسباب، خريطة، مسائل، اختيار) ————
  function fromKurrasa(K) {
    const out = [], T = K.t; let qn = 0;
    const src = (s, p) => ["«" + T + "»", p ? "ص " + A(p) : (s.p && s.p[0] ? "ص " + A(s.p[0]) : "")].filter(Boolean).join("، ");
    (K.secs || []).forEach(s => (s.blocks || []).forEach(b => { const tag = s.t ? clip(s.t, 40) : "من الكراسة", base = { tag, src: src(s, b.p) };
      if (b.k === "types" && (b.items || []).length >= 2) out.push(Object.assign({ t: b.t || "الأنواع", items: b.items.map(x => ({ t: x.n, d: x.d, ex: x.ex })) }, base));
      else if (b.k === "compare" && b.a && b.b) out.push(Object.assign({ t: b.t || "مقارنة", items: [{ t: b.a, c: (b.rows || []).map(r => ({ t: r[0], d: r[1] })) }, { t: b.b, c: (b.rows || []).map(r => ({ t: r[0], d: r[2] })) }], L: "contrast" }, base));
      else if (b.k === "rank" && (b.items || []).length >= 3) out.push(Object.assign({ t: b.t || "المراتب", items: b.items.map(x => ({ t: x.n, d: x.d })), L: "ribbons" }, base));
      else if (b.k === "steps" && (b.items || []).length >= 3) out.push(Object.assign({ t: b.t || "الخطوات", items: b.items.map(x => { const m = String(x).match(/^([^:]{2,40}):\s*(.+)$/); return m ? { t: m[1], d: m[2] } : { t: x }; }), L: (b.items.length <= 7 ? "hex" : "ribbons") }, base));
      else if (b.k === "def" && (b.items || []).length >= 2) out.push(Object.assign({ t: b.t || "تعريفات", items: b.items.map(x => ({ t: x.t, d: x.d })), L: "grid" }, base));
      else if (b.k === "dalil" && (b.items || []).length >= 2) out.push(Object.assign({ t: b.t || "من الأدلة", items: b.items.slice(0, 4).map(x => ({ t: String(x.ref || x.src || "دليل").replace(/[\[\]]/g, ""), ex: x.n, d: x.src && x.ref ? x.src : "" })), L: b.items.length <= 4 ? "pillars" : "grid" }, base));
      else if (b.k === "cause" && (b.items || []).length >= 2) out.push(Object.assign({ t: b.t || "الأسباب والعلاج", items: b.items.slice(0, 4).map(x => ({ t: clip(x.c, 60), c: [{ t: (b.h || [])[1] || "العلاج", d: x.r }] })), L: "columns" }, base));
      else if (b.k === "map" && (b.c || []).length >= 2) out.push(Object.assign({ t: b.t || b.root, center: b.root, items: b.c.map(x => ({ t: x.t, c: (x.c || []).slice(0, 3) })) }, base));
      else if (b.k === "points" && (b.items || []).length >= 4) out.push(Object.assign({ t: b.t || "أهم المسائل", center: b.t, items: b.items.slice(0, 7).map(x => ({ t: x })), L: b.items.length <= 7 && b.items.every(x => String(x).length < 60) ? "ring" : "ribbons" }, base));
      else if (b.k === "mcq" && qn < 6) (b.items || []).slice(0, 2).forEach(x => { if (qn++ < 6) out.push(Object.assign({ t: "اختبر نفسك", q: { ask: x.q, o: x.o, a: x.a }, items: [] }, base)); });
    }));
    out.push({ t: "إذا قيّمت فهمك لهذا الكتاب", sub: "أين تجد نفسك اليوم؟", tag: "تقييم ذاتي", L: "poll", src: "«" + T + "»", foot: "اكتب رقم إجابتك، ثم ارجع إلى الكراسة", items: [{ t: "قرأت الكتاب ولم أراجع مسائله بعد" }, { t: "أعرف أبوابه وأحتاج إلى حفظ التعريفات والأدلة" }, { t: "أجيب عن أكثر أسئلته وأحتاج إلى مراجعة المقارنات" }, { t: "أتقنته وأستطيع شرحه لغيري" }] });
    return out;
  }

  // ———— المعرض: عرض البطاقات وأدوات التحكم والتصدير ————
  function gallery(host, cards, meta) {
    meta = meta || {}; css(); const st = { th: meta.th || "teal", size: "sq" };
    host.innerHTML = `<div class="igg"><div class="igg-bar row"><span class="mut">${A(cards.length)} بطاقة • النمط يُختار من شكل المادة، وتغييره من قائمة كل بطاقة</span>
<label>اللون <select data-ig="th">${Object.entries(THEMES).map(([k, v]) => `<option value="${k}"${k === st.th ? " selected" : ""}>${v[3]}</option>`).join("")}</select></label>
<span class="seg" role="group" aria-label="المقاس"><button type="button" data-ig="size" data-v="sq" aria-pressed="true">مربع ١:١</button><button type="button" data-ig="size" data-v="tall" aria-pressed="false">طولي ٤:٥</button></span>
<button class="btn p s" type="button" data-ig="pdf">⇩ كل البطاقات PDF</button><button class="btn s" type="button" data-ig="zip">⇩ الصور (ZIP)</button><span class="mut" data-ig="st" aria-live="polite"></span></div>
<div class="igg-list">${cards.map((c, i) => `<figure class="igg-f" data-i="${i}"><div class="igg-w"></div><figcaption><select data-ig="lay" data-i="${i}" aria-label="نمط البطاقة"><option value="">تلقائي (${LAYOUTS[auto(c)]})</option>${Object.entries(LAYOUTS).filter(([k]) => k !== "puzzle" || (c.q && c.q.o)).map(([k, v]) => `<option value="${k}"${c.L === k ? " selected" : ""}>${v}</option>`).join("")}</select><label class="chip"><input type="checkbox" data-ig="ch" data-i="${i}"> 🧩 تحدٍّ</label><button class="btn s" type="button" data-ig="png" data-i="${i}">⇩ صورة</button>${meta.go && c.path != null ? `<button class="btn s" type="button" data-ig="go" data-i="${i}">موضعها في الشجرة</button>` : ""}</figcaption></figure>`).join("")}</div></div>`;
    const draw = i => { const f = host.querySelector(`.igg-f[data-i="${i}"]`), w = f && f.querySelector(".igg-w"); if (!w) return; const c = cards[i];
      w.innerHTML = card(Object.assign({}, c, { th: st.th, size: st.size }), meta); const el = w.firstElementChild; const z = (w.clientWidth || 340) / 1080; el.style.zoom = z; fit(el); };
    const all = () => cards.forEach((_, i) => draw(i));
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); draw(+e.target.dataset.i); } }), { rootMargin: "600px" });
    host.querySelectorAll(".igg-f").forEach(f => io.observe(f));
    const msg = t => { const s = host.querySelector('[data-ig="st"]'); if (s) s.textContent = t; };
    host.onchange = e => { const t = e.target, k = t.dataset.ig; if (!k) return;
      if (k === "th") { st.th = t.value; host.querySelectorAll(".igg-w>.igc").forEach(el => draw(+el.closest(".igg-f").dataset.i)); }
      if (k === "lay") { cards[+t.dataset.i].L = t.value || undefined; draw(+t.dataset.i); }
      if (k === "ch") { cards[+t.dataset.i].challenge = t.checked; draw(+t.dataset.i); } };
    host.onclick = async e => { const t = e.target.closest("[data-ig],.g-ans,.g-pzi"); if (!t) return;
      if (t.classList.contains("g-ans")) { t.textContent = "الجواب: " + t.dataset.ans; return; }
      if (t.classList.contains("g-pzi")) { t.classList.add(t.dataset.ok === "1" ? "ok" : "no"); return; }
      const k = t.dataset.ig;
      if (k === "size") { st.size = t.dataset.v; host.querySelectorAll('[data-ig="size"]').forEach(b => b.setAttribute("aria-pressed", String(b === t))); host.querySelectorAll(".igg-w>.igc").forEach(el => draw(+el.closest(".igg-f").dataset.i)); }
      if (k === "go" && meta.go) meta.go(cards[+t.dataset.i].path);
      if (k === "png") { msg("جارٍ رسم الصورة…"); try { const b = await png(Object.assign({}, cards[+t.dataset.i], { th: st.th, size: st.size }), meta); dl((meta.file || "بطاقة") + " - " + A(+t.dataset.i + 1) + ".png", b); msg("✓ حُفظت الصورة"); } catch (er) { msg("تعذّر رسم الصورة: " + er.message); } }
      if (k === "zip") { if (typeof EXT === "undefined") return msg("التصدير المضغوط غير متاح"); const files = [];
        for (let i = 0; i < cards.length; i++) { msg(`جارٍ رسم البطاقة ${A(i + 1)} من ${A(cards.length)}…`); const b = await png(Object.assign({}, cards[i], { th: st.th, size: st.size }), meta); files.push([(meta.file || "بطاقة") + " - " + String(i + 1).padStart(2, "0") + ".png", new Uint8Array(await b.arrayBuffer())]); }
        dl((meta.file || "بطاقات") + " (بطاقات).zip", new Blob([EXT.zip(files)], { type: "application/zip" })); msg(`✓ حُفظت ${A(files.length)} بطاقة`); }
      if (k === "pdf") { msg("جارٍ تجهيز الملف…"); const html = await pdfDoc(cards.map(c => Object.assign({}, c, { th: st.th, size: st.size })), meta); if (typeof PDFVIEW !== "undefined") PDFVIEW.print(html, meta.file || "بطاقات معرفية"); msg(""); } };
    return { redraw: all };
  }
  const dl = (name, blob) => { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = String(name).replace(/[\\/:*?"<>|«»]+/g, " ").replace(/\s+/g, " ").trim(); document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); };

  // ———— التصدير ————
  let FONTS = null, LOGO64 = null;
  const b64 = async u => { const r = await fetch(u); const a = new Uint8Array(await r.arrayBuffer()); let s = ""; for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode.apply(null, a.subarray(i, i + 32768)); return btoa(s); };
  async function fonts() { if (FONTS) return FONTS;
    try { const [c, a] = await Promise.all([b64("assets/fonts/cairo-ar.woff2"), b64("assets/fonts/amiri-700.woff2")]); FONTS = `@font-face{font-family:"IG Cairo";font-weight:200 1000;src:url(data:font/woff2;base64,${c}) format("woff2")}@font-face{font-family:"IG Amiri";font-weight:400 700;src:url(data:font/woff2;base64,${a}) format("woff2")}`; } catch (e) { FONTS = ""; }
    if (!LOGO64) try { LOGO64 = "data:image/png;base64," + await b64(LOGO); } catch (e) { LOGO64 = LOGO; }
    return FONTS; }
  // البطاقة تُرسم مرة في الصفحة (مخفية) لتُقاس ويُضبط خطها، ثم تُنقل صورةً بخطوط مضمنة
  async function measured(c, meta) { css(); const box = document.createElement("div"); box.style.cssText = "position:fixed;left:-20000px;top:0;width:1080px"; box.innerHTML = card(c, Object.assign({}, meta, { logo: LOGO64 || LOGO })); document.body.appendChild(box);
    try { await document.fonts.ready; } catch (e) { } const el = box.firstElementChild; fit(el); const out = el.cloneNode(true); box.remove(); return out; }
  async function png(c, meta) { const fc = await fonts(), el = await measured(c, meta), H = c.size === "tall" ? 1350 : 1080, SC = 1;
    const xml = new XMLSerializer().serializeToString(el);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${1080 * SC}" height="${H * SC}"><foreignObject width="1080" height="${H}"><div xmlns="http://www.w3.org/1999/xhtml"><style>${fc}${CSS}</style>${xml}</div></foreignObject></svg>`;
    const img = new Image(); await new Promise((ok, no) => { img.onload = ok; img.onerror = () => no(new Error("تعذّر رسم البطاقة")); img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg); });
    await new Promise(r => setTimeout(r, 120)); const cv = document.createElement("canvas"); cv.width = 1080 * SC; cv.height = H * SC; const g = cv.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(img, 0, 0);
    return await new Promise(r => cv.toBlob(r, "image/png")); }
  async function pdfDoc(cards, meta) { await fonts(); const H = cards[0] && cards[0].size === "tall" ? 1350 : 1080, pages = [];
    for (const c of cards) pages.push((await measured(c, meta)).outerHTML);
    return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${X(meta.file || "بطاقات معرفية")}</title><style>${FONTS}@page{size:1080px ${H}px;margin:0}body{margin:0}.igc{break-after:page;page-break-after:always}${CSS}</style></head><body>${pages.join("")}</body></html>`; }

  // ———— الأنماط البصرية (بكسل البطاقة ١٠٨٠؛ أحجام الخط مضروبة في --k) ————
  const f = (n) => `calc(${n}px * var(--k))`;
  const CSS = `.igc{--ink:#1f2b2a;--mut:#4d5b58;width:1080px;box-sizing:border-box;position:relative;overflow:hidden;display:flex;flex-direction:column;padding:54px 58px 30px;color:var(--ink);font-family:"IG Cairo","MK Cairo",Cairo,"IBM Plex Sans Arabic",Tahoma,sans-serif;background:radial-gradient(circle at 12% 88%,color-mix(in srgb,var(--a) 34%,transparent) 0 22%,transparent 46%),radial-gradient(circle at 92% 6%,color-mix(in srgb,var(--p) 10%,transparent) 0 18%,transparent 40%),linear-gradient(160deg,#f7faf9,#eef3f2 55%,#f8f6ee);text-align:right}
.igc *{box-sizing:border-box}.igc::before{content:"";position:absolute;inset:0;background-image:radial-gradient(color-mix(in srgb,var(--p) 9%,transparent) 1.4px,transparent 1.6px);background-size:26px 26px;opacity:.55;pointer-events:none}
.igc>*{position:relative}.g-hd{text-align:center;margin-bottom:18px}.g-hd .g-h2::before,.g-hd .g-h2::after{content:none}.g-lg{position:absolute;top:-24px;right:-18px;width:96px;height:96px;border-radius:50%;object-fit:cover;box-shadow:0 0 0 4px #fff,0 0 0 6px var(--a)}
.g-tag{display:inline-block;font-size:21px;font-weight:700;color:var(--pa);background:color-mix(in srgb,var(--a) 45%,#fff);border-radius:999px;padding:2px 18px;margin-bottom:8px}
.g-hd .g-h2{margin:0 90px;font-size:46px;line-height:1.35;font-weight:900;color:var(--p)}.g-hd .g-h2 span{background:linear-gradient(transparent 70%,var(--a) 70% 90%,transparent 90%);padding:0 6px}
.g-sub{margin:10px 40px 0;font-size:26px;line-height:1.6;color:var(--mut);font-weight:600}
.g-m{--k:1;flex:1;min-height:0;display:flex;flex-direction:column;justify-content:center}.g-m>*{flex:0 1 auto}.g-m>.g-hx,.g-m>.g-rg,.g-m>.g-dm{flex:1 1 auto}
.g-ft{display:flex;justify-content:space-between;align-items:center;gap:16px;font-size:20px;color:var(--mut);border-top:2px solid color-mix(in srgb,var(--p) 18%,transparent);padding-top:12px;margin-top:14px}.g-ft b{color:var(--p)}.g-src{max-width:60%}
.g-ex{font-family:"IG Amiri","SDSL Amiri",Amiri,serif;color:var(--p);font-weight:700}.g-ex.ay{font-size:1.06em}
.g-ask{margin-top:12px;background:var(--p);color:#fff;border-radius:18px;padding:12px 20px;display:flex;justify-content:space-between;align-items:center;gap:12px;font-size:${f(28)}}.g-ans{font-size:20px;background:#fff;color:var(--p);border-radius:999px;padding:4px 14px;cursor:pointer;font-weight:700}
/* فروع معيَّنة: المعين فوق ساق، والفروع حبوب عن يمين الساق، والأعمدة متعرجة */
.g-dm{display:flex;justify-content:space-between;gap:6px;align-items:flex-start;height:100%}.g-dmc{flex:1;min-width:0;display:flex;flex-direction:column;margin-top:calc(var(--o) * 110px);position:relative}
.g-dmd{width:170px;height:170px;display:grid;place-items:center;position:relative;z-index:1;align-self:flex-end;margin-left:calc(26% - 85px)}.g-dmd::before{content:"";position:absolute;inset:25px;background:var(--p);transform:rotate(45deg);border-radius:20px;box-shadow:0 0 0 7px #fff,0 0 0 10px var(--p),0 10px 22px rgba(0,0,0,.18)}
.g-dmd b{position:relative;color:#fff;line-height:1.25;text-align:center;width:104px;max-height:104px;overflow:hidden;display:grid;place-items:center;font-weight:800}
.g-dmc ul{list-style:none;margin:0 0 0 26%;padding:14px 0 0;border-left:3px solid color-mix(in srgb,var(--p) 55%,#fff)}
.g-dmc li{position:relative;margin:0 0 16px 16px}.g-dmc li::before{content:"";position:absolute;left:-26px;top:14px;width:15px;height:15px;border-radius:50%;background:var(--a);box-shadow:0 0 0 3px #fff}
.g-dmc li small{display:block;font-size:${f(21)};color:var(--pa);font-weight:700}.g-dmc li span{display:block;background:var(--a);color:var(--ink);font-weight:800;border-radius:14px;padding:6px 12px;font-size:${f(23)};line-height:1.45;box-shadow:0 3px 0 color-mix(in srgb,var(--pa) 40%,transparent)}
.g-dm.g-n5 .g-dmd,.g-dm.g-n4 .g-dmd{width:150px;height:150px;margin-left:calc(26% - 75px)}
/* أعمدة بدوائر */
.g-pl{display:flex;flex-wrap:wrap;justify-content:space-around;gap:16px;position:relative}.g-arr{width:100%;height:70px;flex-basis:100%;fill:none;stroke:var(--mut);stroke-width:3}
.g-plc{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center}.g-plh{width:200px;height:200px;border-radius:50%;background:radial-gradient(circle at 40% 35%,#fff,#eef2f1);display:grid;place-items:center;box-shadow:0 0 0 12px var(--a),0 10px 24px rgba(0,0,0,.16);z-index:1;text-align:center;padding:16px}
.g-plh b{font-size:${f(30)};color:var(--p);font-weight:900;line-height:1.3}.g-plb{margin-top:-60px;padding:84px 22px 26px;background:#fff;border-radius:90px 90px 26px 26px;width:100%;box-shadow:0 8px 22px rgba(0,0,0,.08);flex:1}
.g-plb p{margin:0 0 14px;font-size:${f(27)};line-height:1.6;font-weight:700}.g-plb .g-ex{font-size:${f(28)}}.g-pls{border-top:2px dashed color-mix(in srgb,var(--p) 25%,transparent);padding-top:10px}
/* مقابلة */
.g-ct{display:grid;grid-template-columns:1fr 1fr;gap:34px;height:100%}.g-ctc{display:flex;flex-direction:column;border:4px solid var(--p);border-top:0;border-radius:0 0 40px 40px;padding:0 0 22px;position:relative}
.g-cth{display:flex;align-items:center;gap:14px;justify-content:center;background:var(--a);margin:0 -4px;padding:18px 18px;clip-path:polygon(0 0,100% 0,100% 100%,0 100%);border-radius:30px 30px 0 0}.g-ct1 .g-cth{background:color-mix(in srgb,var(--a) 55%,#fff)}
.g-cth i{font-style:normal;width:56px;height:46px;border-radius:12px;background:#fff;display:grid;place-items:center;font-size:28px;color:var(--p);box-shadow:3px 3px 0 var(--p)}.g-cth b{font-size:${f(34)};color:var(--p);font-weight:900;line-height:1.35;text-align:center}.g-cth i{flex:0 0 auto}
.g-ctb{padding:20px 26px 0;flex:1}.g-ctd{font-size:${f(34)};font-weight:800;line-height:1.55;margin:0 0 16px}.g-ctr{font-size:${f(26)};line-height:1.55;margin:0 0 12px;font-weight:600}.g-ctr small{display:block;color:var(--pa);font-weight:800;font-size:${f(22)}}
.g-ctb hr{border:0;border-top:3px dashed color-mix(in srgb,var(--p) 30%,transparent);margin:16px 0}.g-ctb .g-ex{font-size:${f(30)};line-height:1.7}
/* رايات مرقمة */
.g-rb{display:flex;flex-direction:column;gap:26px}.g-rbr{display:grid;grid-template-columns:repeat(var(--per),1fr);gap:16px;background:color-mix(in srgb,var(--a) 30%,transparent);border-radius:28px;padding:0 20px 20px;position:relative}
.g-rbr::before{content:"";position:absolute;top:36px;right:26px;left:26px;border-top:4px dotted var(--ink)}.g-rbi{position:relative;text-align:center;padding-top:6px}
.g-rbt{display:inline-block;position:relative;background:var(--p);color:#fff;font-weight:900;font-size:34px;padding:8px 26px 16px;margin-top:-6px;clip-path:polygon(0 0,100% 0,100% 80%,50% 100%,0 80%)}.g-rbt.alt{background:var(--a);color:var(--ink)}
.g-rbi b{display:block;font-size:${f(29)};color:var(--p);font-weight:900;margin:8px 0 4px;line-height:1.35}.g-rbi p{margin:0;font-size:${f(23)};line-height:1.55;font-weight:600}
/* سلسلة سداسية: عمود لكل حلقة (عنوان، ساق، سداسي، فراغ)، والعمود الفردي معكوس فتتعرج السلسلة */
.g-hx{display:flex;justify-content:center;align-items:stretch;height:100%}.g-hxi{width:var(--hw);flex:0 0 var(--hw);display:flex;flex-direction:column;align-items:center;margin-inline-start:calc(var(--hw) * -.14)}.g-hxi:first-child{margin-inline-start:0}.g-hxi.up{flex-direction:column-reverse}
.g-hxl{flex:1;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;text-align:center;width:165%;min-height:0;overflow:hidden}.g-hxi.up .g-hxl{justify-content:flex-start}
.g-hxe{flex:1}.g-hxs{flex:0 0 34px;border-inline-start:3px solid var(--p)}.g-hxg{flex:0 0 calc(var(--hw) * .5)}
.g-hxh{flex:0 0 calc(var(--hw) * 1.04);width:var(--hw);background:var(--p);clip-path:polygon(25% 3%,75% 3%,100% 50%,75% 97%,25% 97%,0 50%);display:grid;place-items:center}
.g-hxh span{width:60%;height:60%;background:#fff;clip-path:polygon(25% 3%,75% 3%,100% 50%,75% 97%,25% 97%,0 50%);display:grid;place-items:center;font-size:${f(40)};font-weight:900;color:var(--p);box-shadow:inset 0 0 0 8px var(--a)}
.g-hxl i{display:inline-grid;place-items:center;width:46px;height:46px;border-radius:50%;border:3px solid var(--p);font-style:normal;font-weight:900;color:var(--p);font-size:20px;background:#fff;order:3;margin-top:6px}.g-hxi.up .g-hxl i{order:-1;margin:0 0 6px}
.g-hxl b{display:block;font-size:${f(26)};color:var(--ink);font-weight:900;line-height:1.3;margin:6px 0 2px}.g-hxl p{margin:0;font-size:${f(20)};line-height:1.5;color:var(--p);font-weight:700}
/* شبكة بطاقات */
.g-gr{display:grid;grid-template-columns:repeat(var(--per),1fr);gap:22px 18px;align-content:center}.g-gri{text-align:center;background:color-mix(in srgb,#fff 70%,transparent);border-radius:16px;padding-bottom:14px;box-shadow:0 4px 14px rgba(0,0,0,.06)}
.g-gri b{display:block;background:var(--p);color:#fff;border-radius:16px;padding:16px 12px;font-size:${f(28)};font-weight:900;line-height:1.35;box-shadow:0 5px 0 color-mix(in srgb,var(--p) 55%,#000)}
.g-grl{display:inline-block;margin-top:-10px;background:var(--a);color:var(--ink);font-weight:800;border-radius:10px;padding:1px 22px;font-size:${f(20)};position:relative}.g-gri p{margin:8px 14px 0;font-size:${f(23)};line-height:1.55;font-weight:600}.g-gri p.ay{font-family:"IG Amiri",Amiri,serif;color:var(--p);font-weight:700}
/* حلقة حول العنوان */
.g-rg{position:relative;min-height:560px}.g-rgc{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:240px;text-align:center}.g-rgc b{font-size:44px!important}.g-rgc small{display:block;font-size:28px;font-weight:800;color:var(--pa)}.g-rgc b{font-size:${f(40)};font-weight:900;color:var(--p);background:linear-gradient(transparent 68%,var(--a) 68% 88%,transparent 88%)}
.g-rgi{position:absolute;width:232px;height:232px;transform:translate(-50%,-50%);border-radius:50%;background:#fff;display:grid;place-items:center;padding:26px;text-align:center;box-shadow:0 0 0 3px color-mix(in srgb,var(--p) 25%,transparent)}
.g-rgi::before{content:"";position:absolute;inset:-14px;border-radius:50%;background:conic-gradient(from var(--ang),var(--p) 0 70%,transparent 70%);-webkit-mask:radial-gradient(farthest-side,transparent calc(100% - 16px),#000 calc(100% - 15px));mask:radial-gradient(farthest-side,transparent calc(100% - 16px),#000 calc(100% - 15px))}
.g-rgi i{position:absolute;top:-22px;left:50%;transform:translateX(-50%);width:46px;height:46px;border-radius:50%;background:var(--a);display:grid;place-items:center;font-style:normal;font-weight:900;color:var(--ink);font-size:24px;box-shadow:0 0 0 4px #fff}
.g-rgi p{margin:0;font-size:${f(21)};line-height:1.5;font-weight:600;max-height:180px;max-width:190px;overflow:hidden}.g-rgi p b{font-weight:900;color:var(--p)}
/* بطاقة قاعدة */
.g-ru{display:flex;flex-direction:column;gap:16px}.g-rud{border-radius:16px;overflow:hidden;box-shadow:0 4px 14px rgba(0,0,0,.08);background:#fff}.g-rud .g-h4{margin:0;background:var(--p);color:#fff;text-align:center;font-size:${f(30)};padding:8px;font-weight:900}.g-rud p{margin:0;padding:14px 24px;font-size:${f(27)};line-height:1.65;font-weight:700;text-align:center}
.g-rut{display:flex;align-items:center;justify-content:center;gap:12px}.g-rut i{font-style:normal;width:52px;height:52px;border-radius:50%;background:var(--p);color:#fff;display:grid;place-items:center;font-weight:900;font-size:24px;box-shadow:0 0 0 5px #fff,0 0 0 7px var(--p)}
.g-rut b{background:linear-gradient(90deg,transparent,color-mix(in srgb,var(--p) 18%,#fff) 20%,color-mix(in srgb,var(--p) 18%,#fff) 80%,transparent);padding:4px 50px;font-size:${f(29)};color:var(--p);font-weight:900}
.g-rub{margin-top:8px;background:color-mix(in srgb,var(--a) 70%,#fff);border-radius:26px;padding:14px 24px;text-align:center}.g-rub p{margin:4px 0;font-size:${f(25)};line-height:1.6;font-weight:700}.g-rub .g-ex{font-size:${f(28)}}
/* أقسام بجداول */
.g-co{display:grid;grid-template-columns:repeat(var(--n,3),1fr);gap:18px}.g-co.g-n2{--n:2}.g-co.g-n4{--n:4}.g-coj{grid-column:1/-1;width:100%;height:50px;fill:none;stroke:var(--p);stroke-width:4}
.g-coc{display:flex;flex-direction:column;gap:10px;background:color-mix(in srgb,var(--a) 30%,#fff);border-radius:40px 40px 16px 16px;padding-bottom:14px}
.g-coh{background:#fff;border-radius:999px;margin:12px 12px 0;padding:12px;text-align:center;box-shadow:0 3px 10px rgba(0,0,0,.08)}.g-coh b{display:block;font-size:${f(29)};color:var(--p);font-weight:900;line-height:1.35}.g-coh small{font-size:${f(21)};color:var(--mut);font-weight:700}
.g-cor{text-align:center;padding:0 14px}.g-cor span{display:inline-block;background:#fff;color:var(--p);font-weight:900;border-radius:999px;padding:2px 20px;font-size:${f(22)};box-shadow:0 2px 0 var(--a)}.g-cor p{margin:6px 0 0;font-size:${f(23)};line-height:1.55;font-weight:600}
/* سؤال تحدٍّ */
.g-pz{display:flex;flex-direction:column;gap:30px;align-items:center}.g-pzb,.g-pzq{background:var(--p);color:#fff;font-weight:900;font-size:${f(36)};line-height:1.5;text-align:center;padding:26px 46px;border-radius:60px;border:5px solid var(--a);box-shadow:0 0 0 6px #fff,0 10px 26px rgba(0,0,0,.18);max-width:94%}
.g-pzq{font-size:${f(28)};padding:16px 40px}.g-pzo{display:grid;grid-template-columns:1fr 1fr;gap:20px;width:100%}.g-pzi{display:flex;gap:14px;align-items:center;background:var(--a);border-radius:22px;padding:14px 18px;cursor:pointer}
.g-pzi i{font-style:normal;flex:0 0 54px;height:54px;border-radius:50%;background:var(--p);color:#fff;display:grid;place-items:center;font-weight:900;font-size:26px}.g-pzi p{margin:0;background:#fff;border-radius:14px;padding:10px 14px;flex:1;font-size:${f(26)};font-weight:800;line-height:1.5}
.g-pzi.ok p{background:#d9f2df}.g-pzi.no p{background:#f6dcdc;text-decoration:line-through}
/* تقييم ذاتي */
.g-po{display:grid;grid-template-columns:1fr 1fr;gap:34px 40px;align-content:center}.g-poi{display:flex;align-items:center;gap:14px;background:color-mix(in srgb,#fff 70%,transparent);border-radius:999px 26px 26px 999px;padding:14px 14px 14px 22px}
.g-poic{flex:0 0 96px;height:96px;border-radius:50%;background:var(--p);display:grid;place-items:center;font-size:44px;box-shadow:0 0 0 6px #fff}.g-poi i{font-style:normal;font-weight:900;font-size:32px;color:var(--pa);background:var(--a);border-radius:999px;padding:0 12px}
.g-poi p{margin:0;font-size:${f(27)};line-height:1.5;font-weight:800}.g-pof{grid-column:1/-1;justify-self:center;background:var(--a);border-radius:999px;padding:10px 30px;font-size:${f(28)};font-weight:900;color:var(--ink)}`;
  const UI = `@font-face{font-family:"IG Cairo";font-weight:200 1000;font-display:swap;src:url(assets/fonts/cairo-ar.woff2) format("woff2")}@font-face{font-family:"IG Amiri";font-weight:700;font-display:swap;src:url(assets/fonts/amiri-700.woff2) format("woff2")}
.igg-bar{gap:8px;align-items:center;flex-wrap:wrap;margin:6px 0 12px}.igg-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,340px),1fr));gap:18px}
.igg-f{margin:0;background:var(--cd,#fff);border:1px solid var(--ln,#e3ddcf);border-radius:14px;padding:8px}.igg-w{width:100%;overflow:hidden;border-radius:10px;aspect-ratio:1/1;background:#eef3f2}.igg-w:has(.igc[style*="height:1350"]){aspect-ratio:4/5}
.igg-f figcaption{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:8px}.igg-f select{max-width:100%}`;
  function css() { if (document.getElementById("igccss")) return; const s = document.createElement("style"); s.id = "igccss"; s.textContent = CSS + UI; document.head.appendChild(s); }
  return { card, fit, auto, fromTree, fromKurrasa, gallery, png, pdfDoc, LAYOUTS, THEMES, CSS, css };
})();
