/* الجدول العلمي اليومي (المرحلة ١): ما يسجله العضو كل يوم، يُحفظ على جهازه في S.trk (إضافة فقط، لا يمس بيانات الحساب القائمة)،
   وتلخيص شهري بالأرقام والأعمدة، وسلاسل الأيام، وطباعة ورقة فارغة أو معبأة بمقاس A4/A5/B5. القراءة من المكتبة تُسجَّل تلقائيًّا بعدد الصفحات المفتوحة.
   المرحلة ٢: التذكيرات الهجرية، ٣: المزامنة السحابية والتلخيص السنوي (بجدول جديد منفصل). */
const TRK = (() => {
  const ITEMS = [
    { g: "ص", n: "الصلاة والعبادة", L: [["fajr", "الفجر في وقتها"], ["dhuhr", "الظهر"], ["asr", "العصر"], ["maghrib", "المغرب"], ["isha", "العشاء"], ["wird", "ورد القرآن"], ["adh_m", "أذكار الصباح"], ["adh_e", "أذكار المساء"], ["sunan", "السنن الرواتب"], ["fast", "صيام"]] },
    { g: "ع", n: "العلم", N: [["pages", "صفحات قرأتها من المكتبة", "auto"], ["hifz", "حفظ جديد (آيات أو أسطر)"], ["rev", "مراجعة المحفوظ (مرات)"], ["less", "دروس ومحاضرات"]] },
    { g: "ب", n: "البر والعمل", L: [["kin", "صلة رحم"], ["nbr", "إحسان لجار"], ["sick", "زيارة مريض أو دعاء له"], ["char", "صدقة"], ["dawah", "دعوة أو نصيحة"], ["serve", "خدمة للدين أو الناس"]] }
  ];
  const ALL = ITEMS.flatMap(g => (g.L || []).map(([k, n]) => ({ k, n, t: "c", g: g.g })).concat((g.N || []).map(([k, n, a]) => ({ k, n, t: "n", g: g.g, auto: !!a }))));
  const AR = "٠١٢٣٤٥٦٧٨٩", ar = n => String(n).replace(/\d/g, d => AR[d]);
  const pad = n => String(n).padStart(2, "0");
  const key = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  const today = () => key(new Date());
  const parseK = k => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
  const addD = (k, n) => { const d = parseK(k); d.setDate(d.getDate() + n); return key(d); };
  const T = () => (S.trk = S.trk || { v: 1, d: {} });
  const day = k => (T().d[k] = T().d[k] || { c: [], n: {}, goal: "", gd: false, note: "" });
  const peek = k => T().d[k];
  const esc_ = s => (typeof esc === "function" ? esc(s) : String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])));
  const hij = k => { try { return new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura", { day: "numeric", month: "long", year: "numeric" }).format(parseK(k)); } catch (e) { return ""; } };
  const greg = k => new Intl.DateTimeFormat("ar", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(parseK(k));
  // ===== تسجيل القراءة تلقائيًّا: صفحة فريدة لكل (كتاب، صفحة) في اليوم =====
  let seen = new Set(), seenDay = "";
  function page(id, p) { const k = today(); if (seenDay !== k) { seen = new Set(); seenDay = k; } const s = id + ":" + p; if (seen.has(s)) return; seen.add(s);
    const d = day(k); d.n.pages = (d.n.pages || 0) + 1; d.rd = d.rd || {}; d.rd[id] = (d.rd[id] || 0) + 1; saveS(); }
  const score = d => !d ? 0 : d.c.length + Object.entries(d.n || {}).filter(([k, v]) => v > 0).length + (d.gd ? 1 : 0);
  const active = d => score(d) > 0;
  function streaks(upTo) { const D = T().d; let cur = 0, k = upTo || today(); if (!active(D[k])) k = addD(k, -1); while (active(D[k])) { cur++; k = addD(k, -1); }
    let best = 0, run = 0; const ks = Object.keys(D).sort(); let prev = null; for (const x of ks) { if (!active(D[x])) continue; run = prev && addD(prev, 1) === x ? run + 1 : 1; best = Math.max(best, run); prev = x; } return { cur, best }; }
  const monthKeys = m => { const [y, mm] = m.split("-").map(Number), n = new Date(y, mm, 0).getDate(); return Array.from({ length: n }, (_, i) => y + "-" + pad(mm) + "-" + pad(i + 1)); };
  function monthStats(m) { const ks = monthKeys(m), D = T().d, t = { days: 0, tot: {}, cnt: {}, max: 1, rows: [] };
    ks.forEach(k => { const d = D[k], s = score(d); t.rows.push([k, s]); if (s > 0) t.days++; t.max = Math.max(t.max, s); if (!d) return;
      d.c.forEach(c => t.cnt[c] = (t.cnt[c] || 0) + 1); Object.entries(d.n || {}).forEach(([c, v]) => t.tot[c] = (t.tot[c] || 0) + (+v || 0)); if (d.gd) t.cnt.goal = (t.cnt.goal || 0) + 1; });
    return t; }
  const mOf = k => k.slice(0, 7), mAdd = (m, n) => { const [y, mm] = m.split("-").map(Number), d = new Date(y, mm - 1 + n, 1); return d.getFullYear() + "-" + pad(d.getMonth() + 1); };
  const mName = m => { const [y, mm] = m.split("-").map(Number); return new Intl.DateTimeFormat("ar", { month: "long", year: "numeric" }).format(new Date(y, mm - 1, 1)); };
  // ===== الواجهة =====
  const form = k => { const d = day(k);
    return ITEMS.map(g => `<section class="card trkg"><h3>${g.g === "ص" ? "🕌" : g.g === "ع" ? "📚" : "🤲"} ${g.n}</h3>
      ${(g.L || []).map(([c, n]) => `<label class="trkc"><input type="checkbox" data-trk="c" data-k="${k}" data-c="${c}"${d.c.includes(c) ? " checked" : ""}> ${n}</label>`).join("")}
      ${(g.N || []).map(([c, n, a]) => `<div class="trkn"><span>${n}${a ? ' <small class="mut">(تلقائي ويمكنك التعديل)</small>' : ""}</span><span class="trkst"><button class="btn s" data-trk="m" data-k="${k}" data-c="${c}" data-v="-1" aria-label="أنقص">−</button><b id="trkv-${c}">${ar(d.n[c] || 0)}</b><button class="btn s" data-trk="m" data-k="${k}" data-c="${c}" data-v="1" aria-label="زد">＋</button></span></div>`).join("")}</section>`).join("")
      + `<section class="card trkg"><h3>🎯 هدف اليوم</h3><input class="trkgoal" data-trk="goal" data-k="${k}" maxlength="120" placeholder="اكتب هدفًا واحدًا لهذا اليوم" value="${esc_(d.goal)}"><label class="trkc"><input type="checkbox" data-trk="gd" data-k="${k}"${d.gd ? " checked" : ""}> أنجزته</label>
      <textarea class="trknote" data-trk="note" data-k="${k}" maxlength="400" placeholder="فائدة أو ملاحظة (اختياري)">${esc_(d.note)}</textarea></section>`; };
  function dayView(k) { const st = streaks(k), isT = k === today(), D = peek(k), sc = score(D);
    return `<h2>📒 جدولي العلمي اليومي</h2>
      <div class="trkhd"><button class="btn s" data-trk="nav" data-k="${addD(k, -1)}">→ اليوم السابق</button><div><b>${greg(k)}</b><small class="mut">${hij(k)} (تقويم أم القرى، قد يختلف يومًا بحسب رؤية الهلال)</small></div>${isT ? "" : `<button class="btn s" data-trk="nav" data-k="${addD(k, 1)}">اليوم التالي ←</button>`}</div>
      <div class="trkstat"><div><b>${ar(st.cur)}</b><small>أيام متتالية</small></div><div><b>${ar(st.best)}</b><small>أفضل سلسلة</small></div><div><b id="trksc">${ar(sc)}</b><small>بنود اليوم</small></div></div>
      <div class="row noprint"><a class="btn p" href="#/track?m=${mOf(k)}">📊 ملخص الشهر</a><button class="btn" data-trk="print" data-k="${k}">🖨 طباعة ورقة</button></div>
      <p class="mut noprint">${typeof Auth !== "undefined" && Auth.user ? "يُحفظ على هذا الجهاز الآن؛ مزامنته بحسابك المرحلة القادمة." : "تجربة محلية: يُحفظ على هذا الجهاز فقط. سجّل دخولك ليرتبط بحسابك لاحقًا."}</p>${form(k)}`; }
  function monthView(m) { const s = monthStats(m), nm = mName(m), tot = ALL.filter(x => x.t === "n").map(x => [x.n.replace(/ \(.*/, ""), s.tot[x.k] || 0]).filter(x => x[1] > 0), best = streaks();
    const chk = ALL.filter(x => x.t === "c").map(x => [x.n, s.cnt[x.k] || 0]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]);
    return `<h2>📊 ملخص ${nm}</h2><div class="row noprint"><a class="btn s" href="#/track?m=${mAdd(m, -1)}">→ الشهر السابق</a><a class="btn s" href="#/track?m=${mAdd(m, 1)}">الشهر التالي ←</a><a class="btn p" href="#/track">اليوم</a><button class="btn" data-trk="printm" data-m="${m}">🖨 طباعة جدول الشهر</button></div>
      <div class="trkstat"><div><b>${ar(s.days)}</b><small>يومًا نشطًا</small></div><div><b>${ar(best.best)}</b><small>أفضل سلسلة</small></div><div><b>${ar(s.tot.pages || 0)}</b><small>صفحة قراءة</small></div><div><b>${ar(s.cnt.goal || 0)}</b><small>هدفًا منجزًا</small></div></div>
      <section class="card"><h3>نشاط الأيام</h3><div class="trkbars" dir="ltr">${s.rows.map(([k, v]) => `<a href="#/track?d=${k}" title="${ar(+k.slice(8))}: ${ar(v)}" class="trkbar"><i style="height:${Math.round(100 * v / s.max)}%"></i><small>${ar(+k.slice(8))}</small></a>`).join("")}</div></section>
      ${tot.length ? `<section class="card"><h3>الأرقام</h3><ul class="trklist">${tot.map(([n, v]) => `<li><span>${esc_(n)}</span><b>${ar(v)}</b></li>`).join("")}</ul></section>` : ""}
      ${chk.length ? `<section class="card"><h3>الأعمال (عدد الأيام)</h3><ul class="trklist">${chk.map(([n, v]) => `<li><span>${esc_(n)}</span><b>${ar(v)}</b></li>`).join("")}</ul></section>` : ""}
      ${s.days ? "" : '<p class="note">لا تسجيل في هذا الشهر بعد. ابدأ من «اليوم».</p>'}
      <p class="mut">هذا ملخص لنشاطك أنت لتقيّم نفسك، لا مقارنة بأحد. الأرقام من تسجيلك وقراءتك على هذا الجهاز.</p>`; }
  function show(q) { const k = /^\d{4}-\d{2}-\d{2}$/.test(q.d || "") ? q.d : today(), m = /^\d{4}-\d{2}$/.test(q.m || "") ? q.m : "";
    view_(`<div class="trk">${m ? monthView(m) : dayView(k)}</div>`); }
  const view_ = h => view(h);
  // ===== الطباعة =====
  function sheet(title, rowsHtml, sz) { const PR = typeof PRT !== "undefined" ? PRT : null; if (!PR || !PR.shell) return alert("وحدة الطباعة لم تُحمَّل بعد"); PR.openW(PR.shell(title, sz, rowsHtml, `table.trkt{border-collapse:collapse;width:100%;font-size:.8em}.trkt th,.trkt td{border:1px solid #888;padding:3px 4px;text-align:center}.trkt td:first-child{text-align:right;white-space:nowrap}.trkt .sq{display:inline-block;width:10px;height:10px;border:1px solid #666}.trkt .on{background:#0f5c4d}h1{font-size:1.3em}`)); }
  function askSize(cb, filled) { const PR = typeof PRT !== "undefined" ? PRT : null; if (!PR || !PR.sizeSel || typeof openSheet !== "function") return cb(S.prtSz || "A4", true);
    openSheet("طباعة الجدول", `<form id="trkp" data-form="noop">${PR.sizeSel()}<label class="inl"><input type="checkbox" name="fill"${filled ? " checked" : ""}> بعد تعبئة ما سجلته</label><div class="savebar"><button class="btn p">🖨 طباعة / PDF</button></div></form>`);
    document.getElementById("trkp").onsubmit = e => { e.preventDefault(); const f = e.target; S.prtSz = f.sz.value; saveS(); closeSheet(); cb(f.sz.value, f.fill.checked); }; }
  function printDay(k) { askSize((sz, fill) => { const d = fill ? peek(k) || {} : {}, c = d.c || [], n = d.n || {};
    const rows = ITEMS.map(g => `<tr><th colspan="2">${g.n}</th></tr>` + (g.L || []).map(([x, nm]) => `<tr><td>${nm}</td><td><span class="sq${c.includes(x) ? " on" : ""}"></span></td></tr>`).join("") + (g.N || []).map(([x, nm]) => `<tr><td>${nm.replace(/ \(.*/, "")}</td><td>${fill && n[x] ? ar(n[x]) : "........"}</td></tr>`).join("")).join("");
    sheet("جدولي العلمي اليومي", `<h1>جدولي العلمي اليومي</h1><p>التاريخ: ${fill ? greg(k) : "........................"} &nbsp; الاسم: ................................</p><table class="trkt">${rows}</table><p>هدف اليوم: ${fill && d.goal ? esc_(d.goal) : "...................................................."}</p><p>فائدة اليوم: ${fill && d.note ? esc_(d.note) : "...................................................."}</p>`, sz); }, true); }
  function printMonth(m) { askSize((sz, fill) => { const ks = monthKeys(m), D = T().d;
    const head = `<tr><th>البند</th>${ks.map(k => `<th>${ar(+k.slice(8))}</th>`).join("")}</tr>`;
    const rows = ALL.filter(x => x.t === "c").map(x => `<tr><td>${x.n}</td>${ks.map(k => `<td><span class="sq${fill && D[k] && D[k].c.includes(x.k) ? " on" : ""}"></span></td>`).join("")}</tr>`).join("")
      + ALL.filter(x => x.t === "n").map(x => `<tr><td>${x.n.replace(/ \(.*/, "")}</td>${ks.map(k => `<td>${fill && D[k] && D[k].n[x.k] ? ar(D[k].n[x.k]) : ""}</td>`).join("")}</tr>`).join("");
    sheet("جدول " + mName(m), `<h1>جدولي العلمي: ${mName(m)}</h1><p>الاسم: ................................</p><table class="trkt" style="font-size:.6em">${head}${rows}</table>`, sz); }, true); }
  // ===== الأحداث =====
  document.addEventListener("click", e => { const b = e.target.closest("[data-trk]"); if (!b) return; const a = b.dataset.trk, k = b.dataset.k;
    if (a === "nav") { location.hash = "#/track?d=" + k; e.preventDefault(); }
    else if (a === "m") { const d = day(k), c = b.dataset.c; d.n[c] = Math.max(0, (+d.n[c] || 0) + +b.dataset.v); saveS(); const el = document.getElementById("trkv-" + c); if (el) el.textContent = ar(d.n[c]); upd(k); }
    else if (a === "print") printDay(k); else if (a === "printm") printMonth(b.dataset.m); });
  document.addEventListener("change", e => { const b = e.target.closest("[data-trk]"); if (!b) return; const a = b.dataset.trk, k = b.dataset.k; if (!k) return;
    if (a === "c") { const d = day(k), c = b.dataset.c, i = d.c.indexOf(c); if (b.checked && i < 0) d.c.push(c); if (!b.checked && i >= 0) d.c.splice(i, 1); saveS(); upd(k); }
    else if (a === "gd") { day(k).gd = b.checked; saveS(); upd(k); } else if (a === "goal") { day(k).goal = b.value.slice(0, 120); saveS(); upd(k); } else if (a === "note") { day(k).note = b.value.slice(0, 400); saveS(); } });
  const upd = k => { const el = document.getElementById("trksc"); if (el) el.textContent = ar(score(peek(k))); };
  function card(box) { if (!box) return; const D = peek(today()), st = streaks();
    box.innerHTML = `<section class="card trkcard"><h3>📒 جدولي العلمي اليومي</h3><p class="mut">سجّل قراءتك وحفظك وعباداتك كل يوم، وتابع ملخصك الشهري. قراءتك من المكتبة تُسجَّل تلقائيًّا.</p>
      <div class="trkstat"><div><b>${ar((D && D.n && D.n.pages) || 0)}</b><small>صفحة اليوم</small></div><div><b>${ar(st.cur)}</b><small>أيام متتالية</small></div></div><div class="row"><a class="btn p" href="#/track">افتح جدول اليوم</a><a class="btn" href="#/track?m=${mOf(today())}">ملخص الشهر</a></div></section>`; }
  return { view: show, page, card, day, peek, monthStats, streaks, ITEMS };
})();
