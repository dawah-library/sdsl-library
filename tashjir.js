/* قسم «تشجير الكتب»: خرائط ذهنية لكتب الدعوة بثلاثة مستويات (عام، متوسط للفصول، تفصيلي للموضوعات)،
   مع اختيار نطاق الصفحات، والتصدير صورةً أو PDF، والمشاركة. لا يُشجَّر كتاب إلا باختيار الإدارة، ولا يظهر للأعضاء إلا بعد اعتمادها. */
const TSJ = {
  raw: p => "https://raw.githubusercontent.com/" + (CFG.repo || "dawah-library/sdsl-library") + "/main/data/tashjir/" + p + "?t=" + Math.floor(Date.now() / 300e3),
  list: null, maps: new Map(),
  async index() { if (!this.list) { try { const r = await fetch(this.raw("_list.json")); this.list = r.ok ? await r.json() : {}; } catch (e) { this.list = {}; } } return this.list; },
  async map(id) { if (!this.maps.has(id)) this.maps.set(id, fetch(this.raw(id + ".json")).then(r => r.ok ? r.json() : null).catch(() => null)); return this.maps.get(id); }
};
// أنواع النقاط (من مولّد التشجير): تُعرض أيقونة لكل نوع، وتُصفّى الخريطة بها
const TJK = { "تعريف": "📖", "حكم": "⚖️", "دليل": "📜", "قاعدة": "📐", "شرط": "🔗", "قسم": "🗂️", "مثال": "💡", "تنبيه": "⚠️", "خلاف": "↔️", "فائدة": "✨", "رد": "🛡️" };
const TJC = ["#0f5c4d", "#b88a2e", "#6b4fa3", "#1f6f8b", "#a3462f", "#3c7a3b", "#8a5a2b", "#2f5e9e"];
const ov = (p, a, z) => !p || !(a || z) || (p[1] >= (a || 1) && p[0] <= (z || 1e9));
function tjFilter(n, lvl, a, z, d = 0) {
  if (!ov(n.p, a, z) && d > 0) return null;
  const kids = d + 1 < lvl + 1 ? (n.c || []).map(c => tjFilter(c, lvl, a, z, d + 1)).filter(Boolean) : [];
  return Object.assign({}, n, { c: kids });
}
// المستويات: 1 عام (الأقسام والفصول) • 2 متوسط (+ الموضوعات) • 3 تفصيلي (+ النقاط)
// ترتيب العرض: الآية الواحدة تظهر مرة في الغصن (مع عدد مرات ورودها)، وتُجمع الأدلة في عقدة واحدة قابلة للطي
function tjPrep(n) {
  const kids = (n.c || []).map(tjPrep), ev = kids.filter(x => x.k === "دليل" && !(x.c && x.c.length)), rest = kids.filter(x => !ev.includes(x));
  if (!ev.length) return Object.assign({}, n, { c: rest });
  const seen = new Map(); ev.forEach(x => { const k = x.t; if (seen.has(k)) seen.get(k).n++; else seen.set(k, Object.assign({}, x, { n: 1 })); });
  const u = [...seen.values()].map(x => { const o = Object.assign({}, x); if (o.n > 1) o.s = "ورد " + toAr(o.n) + " مرات في هذا الموضع"; delete o.n; return o; });
  rest.push({ t: "📜 الأدلة: " + toAr(u.length) + (u.length > 10 ? " دليلًا" : u.length > 2 ? " أدلة" : " دليل"), k: "دليل", g: 1, c: u });
  return Object.assign({}, n, { c: rest });
}
function tjNode(n, d, ci, bid) {
  const col = TJC[ci % TJC.length], pg = Array.isArray(n.p) ? `ص ${toAr(n.p[0])}${n.p[1] && n.p[1] !== n.p[0] ? "–" + toAr(n.p[1]) : ""}` : n.p ? "ص " + toAr(n.p) : "";
  const pp = Array.isArray(n.p) ? n.p[0] : n.p, flag = n.v === 0 ? ' <span class="tjflag" title="العبارة لم تُطابق نص الصفحة">؟</span>' : n.r === "bad" ? ' <span class="tjflag">!</span>' : "";
  if (n.b) bid = n.b; // خرائط العلوم: كل غصن يشير إلى كتابه
  const go = n.u ? `<a class="tjp" href="${esc(n.u)}">${esc(n.ul || "افتح")}</a>` : "";
  const kk = n.k && TJK[n.k] ? `<i class="tjk" title="${esc(n.k)}">${TJK[n.k]}</i>` : "";
  return `<li class="tjn d${d}${n.g ? " tjg" : ""}" style="--c:${col}"${n.k ? ` data-k="${esc(n.k)}"` : ""}><div class="tjcard">${go}${kk}${n.i && can("tashjir") ? `<button class="tjed" data-act="tjedit" data-i="${n.i}" aria-label="تعديل الغصن">✎</button>` : ""}<b>${esc(n.t || "")}${flag}</b>${n.s ? `<p>${esc(n.s)}</p>` : ""}${n.q ? `<q>${esc(n.q)}</q>` : ""}${pp ? `<a class="tjp" href="#/book/${esc(bid)}/${pp}">${pg}</a>` : ""}</div>${n.c && n.c.length ? `<ul>${n.c.map((c, i) => tjNode(c, d + 1, d === 0 ? i : ci, bid)).join("")}</ul>` : ""}</li>`;
}
/* خرائط العلوم التفاعلية (ب7-27 … ب7-44): تُبنى من محتوى المكتبة الفعلي — موضوعات الكتب والمقالات والمتون وفهارس الكتب —
   فكل غصن رابط إلى كتاب أو باب بصفحته أو مقال، ولا تُنشأ علاقة علمية لم ترد في تصنيف المكتبة أو فهارس كتبها (ب7-42). */
const TJ_SCI = [["aqeeda", "العقيدة", /عقيد|توحيد|إيمان/], ["fiqh", "الفقه", /^الفقه|فقه|الصيام|الصلاة|الحج|الزكاة|الطهارة|المعاملات/], ["usul", "أصول الفقه", /أصول الفقه|القواعد الفقهية/], ["hadith", "الحديث وعلومه", /حديث|السنة/], ["quran", "علوم القرآن والتفسير", /قرآن|تفسير|تجويد|تلاوة/], ["lugha", "اللغة العربية", /لغة|نحو|معاجم|صرف|بلاغة|أدب/], ["tarbiya", "التربية والفكر والتاريخ", /تزكية|رقائق|تربية|أسرة|فكر|منهج|تاريخ|سيرة|تراجم|آداب|أذكار/]];
function tjScience(k) {
  const S = TJ_SCI.find(x => x[0] === k); if (!S) return null;
  const bt = lib.topics.filter(t => t.for !== "articles" && S[2].test(t.name)), at = lib.topics.filter(t => t.for === "articles" && S[2].test(topicLabel(t)));
  const books = t => lib.books.filter(b => !isArt(b) && !VOL2(b) && inTopic(b, t.id) && (b.col || "dawah") !== "ithra");
  const bnode = b => ({ t: b.setTitle || b.title, s: (A(b.authorId).name || "") + (b.set ? " • " + toAr(b.vols || 1) + " مجلدات" : b.n ? " • " + toAr(b.n) + " صفحة" : ""), b: b.id, p: 1, c: (b.toc || []).filter(x => !x.l || x.l === 1).slice(0, 8).map(x => ({ t: x.t, p: x.p })) });
  const col = c => ({ t: c === "dawah" ? "كتب مشايخ الدعوة" : "المتون والمراجع (المكتبة العامة)", c: bt.map(t => ({ t: t.name, c: books(t).filter(b => (b.col || "dawah") === c).sort((x, y) => (x.n || 0) - (y.n || 0)).slice(0, 12).map(bnode) })).filter(x => x.c.length) });
  const arts = at.map(t => { const l = lib.books.filter(b => isArt(b) && inTopic(b, t.id) && (b.col || "dawah") !== "ithra"); return { t: topicLabel(t), s: toAr(l.length) + " مادة", u: "#/articles?t=" + t.id, ul: "كل المقالات", c: l.slice(-6).reverse().map(b => ({ t: b.title, b: b.id, p: 1 })) }; }).filter(x => x.c.length).slice(0, 8);
  const root = { t: S[1], s: "خريطة من محتوى المكتبة: الكتب بأبوابها، والمقالات بموضوعاتها", c: [col("turath"), col("dawah"), arts.length ? { t: "مقالات وفتاوى", c: arts } : null].filter(x => x && x.c && x.c.length) };
  return root;
}
// التكبير والتصغير والسحب لكل الخرائط (ب7-39)
// طريقة العرض: خريطة ذهنية (افتراضية على الشاشات العريضة) أو قائمة متدرجة (الجوال)؛ تُحفظ على الجهاز
function tjMode(m) {
  const w = $("#tjwrap"), ul = w && w.querySelector(".tj"); if (!ul) return;
  if (!m) { const wide = matchMedia("(min-width:760px)").matches; try { m = localStorage.getItem(wide ? "tjmode" : "tjmode2"); } catch (e) { } m = m || (wide ? "mm" : "ls"); } else try { localStorage.setItem(matchMedia("(min-width:760px)").matches ? "tjmode" : "tjmode2", m); } catch (e) { }
  ul.classList.toggle("mm", m === "mm"); w.classList.toggle("mmw", m === "mm"); ul.hidden = m === "rd";
  document.querySelectorAll("[data-act=tjmm],[data-act=tjls],[data-act=tjrd]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.act === "tj" + m)));
  w.classList.toggle("rdw", m === "rd");
  const old = w.querySelector(".tjsvg"); if (old) old.remove();
  if (m === "rd" && !TJS.init && window.__tj) { // الخريطة الكبيرة تبدأ مطوية عند الموضوعات، وتُفتح الأغصان بالضغط على «+»
    TJS.init = 1; let cnt = 0; (function c(n) { cnt++; (n.c || []).forEach(c); })(window.__tj.tree);
    if (cnt > 45) (function c(n, d, p) { if (d >= (cnt > 160 ? 1 : 2) && (n.c || []).length) TJS.coll.add(p); (n.c || []).forEach((x, i) => c(x, d + 1, p + "." + i)); })(window.__tj.tree, 0, "0");
  }
  if (m === "rd") { w.insertAdjacentHTML("beforeend", tjRadial(window.__tj && window.__tj.tree)); tjCenter(w); }
  const narrow = !matchMedia("(min-width:760px)").matches;
  if (!TJS.cinit) { TJS.cinit = 1; ul.querySelectorAll(".tjg>ul").forEach(u => u.hidden = true); }
  if (narrow && m === "mm" && !TJS.minit) { TJS.minit = 1; ul.querySelectorAll(".tjn.d1>ul").forEach(u => u.hidden = true); } // الأدلة مطوية، والخريطة على الجوال تبدأ بالفصول
  if (m === "mm") { if (w._fit && !matchMedia("(min-width:760px)").matches) w._fit(); else tjMmStart(w, ul); }
}
function tjMmStart(w, ul) { w.scrollLeft = w.scrollWidth; const c = ul.querySelector(".tjn.d0>.tjcard"); if (c) { const r = c.getBoundingClientRect(), wr = w.getBoundingClientRect(); w.scrollTop += (r.top + r.height / 2) - (wr.top + Math.min(wr.height / 2, 220)); } } // يبدأ من الجذر
function tjZoom() {
  tjMode();
  const w = $("#tjwrap"); if (!w || w.dataset.z) return; w.dataset.z = 1; let sc = 1; const ul = w.querySelector(".tj");
  const set = v => { sc = Math.min(2.5, Math.max(0.25, v)); [ul, w.querySelector(".tjsvg")].filter(Boolean).forEach(x => { x.style.transform = ""; x.style.zoom = sc; }); const lb = $("#tjzl"); if (lb) lb.textContent = toAr(Math.round(sc * 100)) + "٪"; };
  w._fit = () => { if (!w.classList.contains("mmw")) return; ul.style.zoom = 1; const f = (w.clientWidth - 10) / ul.scrollWidth; if (f < 1) set(Math.max(.4, f)); else set(1); tjMmStart(w, ul); };
  w.insertAdjacentHTML("beforebegin", `<div class="row tjzoom"><button class="btn s" data-z="1.2" aria-label="تكبير">＋</button><span id="tjzl">١٠٠٪</span><button class="btn s" data-z="0.83" aria-label="تصغير">－</button><button class="btn s" data-z="0">ملاءمة</button></div>`);
  w.parentElement.querySelectorAll("[data-z]").forEach(bt => bt.onclick = () => +bt.dataset.z ? set(sc * +bt.dataset.z) : (w._fit ? w._fit() : set(1)));
  w.addEventListener("wheel", e => { if (!e.ctrlKey) return; e.preventDefault(); set(sc * (e.deltaY < 0 ? 1.1 : 0.9)); }, { passive: false });
  let drag = null; w.addEventListener("pointerdown", e => { if (e.target.closest("a,button")) return; drag = { x: e.clientX, y: e.clientY, l: w.scrollLeft, t: w.scrollTop }; });
  w.addEventListener("pointermove", e => { if (!drag) return; w.scrollLeft = drag.l - (e.clientX - drag.x); w.scrollTop = drag.t - (e.clientY - drag.y); });
  ["pointerup", "pointerleave"].forEach(ev => w.addEventListener(ev, () => drag = null));
  let pd = 0; w.addEventListener("touchmove", e => { if (e.touches.length !== 2) return; const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); if (pd) set(sc * d / pd); pd = d; }, { passive: true });
  w.addEventListener("touchend", () => pd = 0);
  if (!matchMedia("(min-width:760px)").matches) w._fit();
}
async function vTashjir(q, id) {
  if (id && id.startsWith("m:")) {
    const k = id.slice(2), tree = tjScience(k), S = TJ_SCI.find(x => x[0] === k); if (!tree) return view('<p class="note">الخريطة غير موجودة.</p>');
    view(`<p><a href="#/tashjir">← التشجير والخرائط</a></p><div class="tjhead"><h2>خريطة ${esc(S[1])}</h2><p class="mut">خريطة تفاعلية مبنية من محتوى المكتبة الفعلي: اضغط أي غصن لفتح الكتاب أو الباب أو المقال، وكبّر وصغّر واسحب للتنقل.</p></div>
     <nav class="chips">${TJ_SCI.map(([x, n]) => `<a class="chip${x === k ? " x" : ""}" href="#/tashjir/m:${x}">${esc(n)}</a>`).join("")}</nav>
     <div class="row tjtools"><span class="tjview" role="group" aria-label="طريقة العرض"><button data-act="tjmm" aria-pressed="false">خريطة ذهنية</button><button data-act="tjls" aria-pressed="false">قائمة</button><button data-act="tjrd" aria-pressed="false">شعاعية</button></span><button class="btn s" data-act="tjall">طيّ/فتح الكل</button><button class="btn s" data-act="tjpng">⇩ صورة PNG</button><button class="btn s" data-act="tjshare">مشاركة</button>${typeof prBtn==="function"?prBtn("مقارنة"):""}</div>
     <p class="mut tjnote">الفروع من تصنيف المكتبة وفهارس الكتب نفسها، لا علاقات مستنتجة آليًا. لاقتراح تصحيح: «تواصل معنا».</p>
     ${tjBar(tree)}<div class="tjwrap" id="tjwrap"><ul class="tj">${tjNode(tree, 0, 0, "")}</ul></div>`);
    window.__tj = { m: tree, tree, id, lvl: 3 }; tjZoom(); return;
  }
  if (!id) {
    view(`<div class="cmhero tj"><div>${SecDef.head("tashjir")}</div></div>
     <h3>تشجير الكتب</h3><div id="tjbox" class="mut">جارٍ التحميل…</div>
     <details class="tjsci"><summary>خرائط العلوم من محتوى المكتبة (فهارس الكتب وتصنيف المقالات)</summary><div class="agrid">${TJ_SCI.map(([k, n]) => `<a class="acard2" href="#/tashjir/m:${k}"><span class="acov" style="${avHue(k)}"><i>🗺️</i><em>${esc(n)}</em></span><b>${esc(n)}</b><small class="mut">الكتب والمتون والمقالات</small></a>`).join("")}</div></details>`);
    const L = await TSJ.index(), staff = can("tashjir"), ids = Object.keys(L).filter(k => L[k].ok || staff);
    const box = $("#tjbox"); if (!box) return; box.className = "";
    box.innerHTML = (ids.length ? `<div class="agrid">${ids.map(k => { const b = B(k); return `<a class="acard2" href="#/tashjir/${k}"><span class="acov" style="${avHue(k)}"><i>🌳</i><em>${esc((b ? b.setTitle || b.title : L[k].t).split(/\s+/).slice(0, 3).join(" "))}</em></span><b>${esc(b ? b.setTitle || b.title : L[k].t)}</b><small class="mut">${toAr(L[k].n || 0)} نقطة${L[k].ok ? "" : " • معاينة للإدارة"}</small></a>`; }).join("")}</div>` : `<div class="card soon"><h3>قريبًا بإذن الله</h3><p>تُشجَّر كتب الدعوة تباعًا بعد تدقيق نصوصها ومطابقتها بالنسخ المصورة، وتختار الإدارة الكتب المعروضة.</p></div>`)
      + (staff ? tjAdminForm(L) : "");
    return;
  }
  const L = await TSJ.index(), inf = L[id] || {};
  if (!inf.ok && !can("tashjir")) return view('<p class="note">هذا التشجير غير منشور بعد.</p><p><a href="#/tashjir">← تشجير الكتب</a></p>');
  view('<p class="mut">جارٍ تحميل التشجير…</p>');
  const m = await TSJ.map(id); if (!m) return view('<p class="note">التشجير غير متاح.</p>');
  const lvl = Math.min(3, Math.max(1, +q.lvl || 2)), a = +q.from || 0, z = +q.to || 0, b = B(id);
  let tree = tjPrep(tjFilter({ t: m.t, s: m.s, p: m.p, c: m.c }, lvl + 1, a, z));
  const full = tjPrep(tjFilter({ t: m.t, s: m.s, p: m.p, c: m.c }, 4, a, z)), br = +q.branch || 0; if (br && tree.c && tree.c[br - 1]) tree = Object.assign({}, tree, { c: [tree.c[br - 1]] });
  const url = o => "#/tashjir/" + id + "?" + new URLSearchParams(Object.assign({ lvl, ...(a ? { from: a } : {}), ...(z ? { to: z } : {}) }, o));
  view(`<p><a href="#/tashjir">← تشجير الكتب</a></p><div class="tjhead"><h2>${esc(m.t)}</h2><p class="mut">${esc(m.a || "")}${inf.ok ? "" : " • معاينة للإدارة — غير منشور"}</p></div>
  ${br ? `<p class="note">تعرض هذه الصفحة الفرع رقم ${toAr(br)} فقط. <a href="#/tashjir/${id}?lvl=${lvl}">عرض الكتاب كله ←</a></p>` : ""}<div class="seg tjlvl">${[[1, "تشجير إجمالي"], [2, "تشجير متوسط"], [3, "تشجير كامل"]].map(([v, l]) => `<a href="${url({ lvl: v })}" class="${v === lvl ? "on" : ""}">${l}</a>`).join("")}</div>
  <form class="row tjrange" data-form="tjrange" data-id="${id}" data-lvl="${lvl}"><label>من صفحة <input name="a" type="number" min="1" value="${a || ""}"></label><label>إلى صفحة <input name="z" type="number" min="1" value="${z || ""}"></label><button class="btn s">عرض النطاق</button>${a || z ? `<a class="btn s" href="${url({ from: "", to: "" }).replace(/&?(from|to)=(&|$)/g, "")}">الكتاب كله</a>` : ""}</form>
  <div class="row tjtools"><span class="tjview" role="group" aria-label="طريقة العرض"><button data-act="tjmm" aria-pressed="false">خريطة ذهنية</button><button data-act="tjls" aria-pressed="false">قائمة</button><button data-act="tjrd" aria-pressed="false">شعاعية</button></span><button class="btn s" data-act="tjpng">⇩ صورة PNG</button><button class="btn s" data-act="tjpdf">PDF (طباعة)</button><button class="btn s" data-act="tjshare">مشاركة</button>${typeof prBtn==="function"?prBtn("مقارنة"):""}<button class="btn s" data-act="tjall">طيّ/فتح الكل</button>${can("tashjir") ? `<button class="btn s" data-act="tjok" data-id="${id}" data-on="${inf.ok ? 0 : 1}">${inf.ok ? "إيقاف العرض" : "اعتماد العرض للأعضاء"}</button><button class="btn s" data-act="tjre" data-id="${id}">إعادة التشجير</button>` : ""}</div>
  <details class="card tjprintbox"><summary><b>🖨️ طباعة وشرائح للتدريس</b></summary><div class="row" style="gap:8px;flex-wrap:wrap;margin-top:8px"><label>المقاس <select id="tjpsz"><option value="A4">A4</option><option value="A5">A5</option><option value="A3">A3</option><option value="S">شرائح للشاشة (١٦:٩)</option></select></label><label>المستوى <select id="tjplv"><option value="1">تشجير إجمالي</option><option value="2">تشجير متوسط</option><option value="3" selected>تشجير كامل</option></select></label><label>النمط <select id="tjpmd"><option value="ls">قائمة ملونة بالمستويات</option><option value="rad">خرائط شعاعية متتابعة</option></select></label><button class="btn" data-act="tjprint">افتح للطباعة / حفظ PDF</button></div><p class="mut tjnote">تبدأ بخريطة عامة للكتاب، ثم صفحة أو أكثر لكل باب. في الشرائح: شريحة لكل فصل.</p></details>
  ${m.meta && m.meta.method ? '<p class="mut tjnote">تشجير آلي حتمي (بلا نموذج ذكاء اصطناعي): العقد هي عناوين الكتاب الفعلية بلفظها وترتيبها، والعبارة المنقولة أول كلام القسم من الصفحة نفسها، والأدلة (الآيات بمراجعها وعدد الأحاديث) محسوبة من نص القسم؛ لا إضافة من خارج الكتاب. المرجع نص الكتاب بالضغط على رقم الصفحة.</p>' : '<p class="mut tjnote">التشجير مساعد على الفهم والمراجعة، وهو من إعداد آلي راجعته جولة تدقيق ثانية؛ والمرجع نص الكتاب بالضغط على رقم الصفحة. علامة «؟» تعني عبارة لم تطابق نص الصفحة بعد.</p>'}
  ${tjBar(m)}
  <div class="tjwrap" id="tjwrap"><ul class="tj">${tjNode(tree, 0, 0, id)}</ul></div>${tjTerms(m, id)}`);
  window.__tj = { m, tree, full, id, lvl, a, z }; tjZoom();
}
function tjAdminForm(L) {
  const ok = b => kindOf(b) === "book" && !b.demo && !VOL2(b) && (b.col || "dawah") !== "ithra", bs = lib.books.filter(b => ok(b) && bc(b) === "dawah"), bt = lib.books.filter(b => ok(b) && bc(b) === "turath").sort((x, y) => (y.upl ? 1 : 0) - (x.upl ? 1 : 0));
  const o = b => `<option value="${b.id}">${esc(b.setTitle || b.title)}${L[b.id] ? " ✓" : ""}${b.unrev || b.lite ? " (لم يكتمل تدقيقه)" : ""}</option>`;
  return `<div class="card" style="margin-top:14px"><h3>اختيار كتاب للتشجير (للإدارة)</h3><p class="mut">لا يُشجَّر إلا ما تختاره هنا. يُفضَّل اختيار الكتب التي اكتمل تدقيق نصها ومطابقتها بالمصورة.</p><form data-form="tjq" class="stepper"><select name="b"><optgroup label="مكتبة الدعوة">${bs.map(o).join("")}</optgroup><optgroup label="المكتبة العامة">${bt.slice(0, 3000).map(o).join("")}</optgroup></select><button class="btn p">شجّر هذا الكتاب</button></form></div>`;
}
/* التصدير صورة: رسم الشجرة الظاهرة على لوحة */
function tjCanvas() {
  const T = window.__tj; if (!T) return null;
  const rows = []; const walk = (n, d, ci) => { rows.push({ n, d, ci }); (n.c || []).forEach((c, i) => walk(c, d + 1, d === 0 ? i : ci)); }; walk(T.tree, 0, 0);
  const W = 1400, PAD = 40, IND = 46, cv = document.createElement("canvas"), x = cv.getContext("2d"), font = `"IBM Plex Sans Arabic","Amiri",sans-serif`;
  const wrap = (t, w, f) => { x.font = f; const ws = String(t || "").split(/\s+/), L = []; let l = ""; ws.forEach(s => { const tt = l ? l + " " + s : s; if (x.measureText(tt).width > w && l) { L.push(l); l = s; } else l = tt; }); if (l) L.push(l); return L; };
  let y = PAD + 70; const lay = rows.map(r => { const w = W - PAD * 2 - r.d * IND - 20, f1 = `bold ${r.d ? 22 - Math.min(r.d, 3) * 2 : 30}px ${font}`, f2 = `17px ${font}`; const t = wrap(r.n.t, w - 24, f1), s = r.n.s && r.d < 3 ? wrap(r.n.s, w - 24, f2) : []; const h = 18 + t.length * (r.d ? 28 : 38) + s.length * 25 + 14; const o = { r, y, h, w, t, s, f1, f2 }; y += h + 12; return o; });
  cv.width = W; cv.height = y + PAD + 40; x.fillStyle = "#fbf7ee"; x.fillRect(0, 0, W, cv.height); x.direction = "rtl"; x.textAlign = "right";
  x.fillStyle = "#0f5c4d"; x.font = `bold 26px ${font}`; x.fillText(SITENAME + " — تشجير الكتب", W - PAD, PAD + 20);
  lay.forEach((o, i) => {
    const col = TJC[o.r.ci % TJC.length], right = W - PAD - o.r.d * IND, left = right - o.w;
    if (o.r.d) { x.strokeStyle = col; x.lineWidth = 3; x.beginPath(); x.moveTo(right + IND / 2, o.y - 12); x.lineTo(right + IND / 2, o.y + 22); x.lineTo(right, o.y + 22); x.stroke(); }
    x.fillStyle = o.r.d ? "#ffffff" : col; x.strokeStyle = col; x.lineWidth = o.r.d ? 2 : 0;
    const R = 14; x.beginPath(); x.moveTo(left + R, o.y); x.arcTo(right, o.y, right, o.y + o.h, R); x.arcTo(right, o.y + o.h, left, o.y + o.h, R); x.arcTo(left, o.y + o.h, left, o.y, R); x.arcTo(left, o.y, right, o.y, R); x.closePath(); x.fill(); if (o.r.d) x.stroke();
    if (o.r.d) { x.fillStyle = col; x.fillRect(right - 6, o.y, 6, o.h); }
    let yy = o.y + 14; x.fillStyle = o.r.d ? "#14231f" : "#ffffff"; x.font = o.f1; o.t.forEach(l => { yy += o.r.d ? 28 : 38; x.fillText(l, right - 16, yy - 8); });
    x.font = o.f2; x.fillStyle = o.r.d ? "#5b6b66" : "#e8f3ef"; o.s.forEach(l => { yy += 25; x.fillText(l, right - 16, yy - 6); });
    const p = Array.isArray(o.r.n.p) ? o.r.n.p[0] : o.r.n.p; if (p) { x.textAlign = "left"; x.font = `15px ${font}`; x.fillStyle = o.r.d ? col : "#ffffff"; x.fillText("ص " + p, left + 12, o.y + 26); x.textAlign = "right"; }
  });
  x.fillStyle = "#5b6b66"; x.font = `16px ${font}`; x.textAlign = "center"; x.fillText((T.m.t || "") + (T.a || T.z ? `  •  من ص ${T.a || 1} إلى ص ${T.z || T.m.p[1]}` : ""), W / 2, cv.height - 24);
  return cv;
}
document.addEventListener("click", async e => {
  const el = e.target.closest("[data-act]"); if (!el || !/^tj/.test(el.dataset.act)) return; e.preventDefault(); const a = el.dataset.act, T = window.__tj;
  try {
    if (a === "tjpng" || a === "tjshare") {
      await document.fonts.ready; const cv = (document.querySelector("#tjwrap .tjsvg") && await tjSvgPng()) || tjCanvas(); if (!cv) return; const blob = await new Promise(r => cv.toBlob(r, "image/png")), name = "تشجير-" + (T.m.t || "") + ".png";
      if (a === "tjshare" && navigator.canShare && navigator.canShare({ files: [new File([blob], name, { type: "image/png" })] })) await navigator.share({ files: [new File([blob], name, { type: "image/png" })], text: T.m.t + " — " + SITENAME + (siteLink() ? "\n" + siteLink(location.hash || location.pathname + location.search) : "") }).catch(() => { });
      else if (a === "tjshare") { await navigator.clipboard.writeText((siteLink() || location.origin + "/") + location.hash.replace(/^#\//, "")); toast("نُسخ رابط التشجير بنطاقه ومستواه"); }
      else await dl(name, blob);
    }
    else if (a === "tjpdf") { await document.fonts.ready; const u = ((document.querySelector("#tjwrap .tjsvg") && await tjSvgPng()) || tjCanvas()).toDataURL("image/png"); const h = `<!doctype html><title>${esc(T.m.t)}</title><style>body{margin:0}img{width:100%}</style><img src="${u}">`;
      if (typeof PDFVIEW !== "undefined") PDFVIEW.print(h, "خريطة: " + T.m.t); else { const w = window.open("", "_blank"); if (!w) return toast("اسمح بالنوافذ المنبثقة"); w.document.write(h + `<script>onload=()=>setTimeout(()=>print(),300)<\/script>`); w.document.close(); } }
    else if (a === "tjmm" || a === "tjls" || a === "tjrd") tjMode(a.slice(2));
    else if (a === "tjquiz") { const w = $("#tjwrap"); const on = !w.classList.contains("tjquiz"); w.classList.toggle("tjquiz", on); el.setAttribute("aria-pressed", String(on)); w.querySelectorAll(".tjcard.shown").forEach(c => c.classList.remove("shown")); toast(on ? "وضع المراجعة: حاول تذكّر خلاصة كل غصن ثم اضغطه لتظهر" : "عادت الخلاصات ظاهرة"); }
    else if (a === "tjkf") { TJS.k = TJS.k === el.dataset.k ? "" : el.dataset.k; document.querySelectorAll("[data-act=tjkf]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.k === TJS.k))); tjApply(); }
    else if (a === "tjhz") { if (typeof HZ === "undefined" || !HZ.add) return toast("المراجعة غير متاحة"); const cards = []; const walk = (n, par) => { if (n.q && n.t && Array.isArray(n.p) === false) cards.push({ id: "tj" + T.id + "-" + (n.i || cards.length), b: n.b || T.id, p: +n.p || 1, cue: (par ? par + " — " : "") + (n.k ? n.k + ": " : "") + "تذكّر", text: n.t + "\n«" + n.q + "»" }); (n.c || []).forEach(c => walk(c, n.c && n.t && !n.q ? n.t : par)); }; walk(T.tree, ""); const k = HZ.add(cards); toast(k ? `أُضيفت ${toAr(k)} بطاقة إلى «حفظ المتون» للمراجعة المتباعدة` : cards.length ? "أُضيفت من قبل" : "لا نقاط في النطاق المعروض"); }
    else if (a === "tjtm") { const t = el.dataset.t; try { await navigator.clipboard.writeText(t); toast("نُسخ التعريف"); } catch (x) { } }
    else if (a === "tjall") { const cards = document.querySelectorAll(".tj ul"); const hide = [...cards].some(u => !u.hidden); document.querySelectorAll(".tj .tjn.d1>ul,.tj .tjn.d2>ul,.tj .tjn.d3>ul").forEach(u => u.hidden = hide); }
    else if (a === "tjok") { if (!GH.on) throw new Error("فعّل الإدارة المباشرة أولًا."); const on = el.dataset.on === "1"; if (on && !confirm("هل راجعت التشجير وتريد عرضه للأعضاء؟")) return; await GH.editJSON("data/tashjir/_list.json", o => { if (o[el.dataset.id]) o[el.dataset.id].ok = on ? 1 : 0; return o; }, (on ? "اعتماد تشجير: " : "إيقاف تشجير: ") + el.dataset.id, true); TSJ.list = null; toast(on ? "اعتُمد التشجير" : "أوقف العرض"); route(); }
    else if (a === "tjedit") {
      if (!GH.on) throw new Error("فعّل الإدارة المباشرة أولًا."); const find = n => { if (n.i === +el.dataset.i) return n; for (const c of n.c || []) { const r = find(c); if (r) return r; } return null; };
      const n0 = find({ c: T.m.c }); if (!n0) return; const nt = prompt("نص الغصن:", n0.t || ""); if (nt === null) return; const ns = n0.s != null ? prompt("الخلاصة (اتركها فارغة لحذفها):", n0.s || "") : null; const del = nt.trim() === "" && confirm("حذف هذا الغصن وما تحته؟");
      await GH.editJSON("data/tashjir/" + T.id + ".json", m => { const walk = arr => { for (let k = 0; k < (arr || []).length; k++) { const x = arr[k]; if (x.i === n0.i) { if (del) arr.splice(k, 1); else { x.t = nt.trim(); if (ns !== null) x.s = ns.trim(); x.r = "manual"; x.v = 1; } return true; } if (walk(x.c)) return true; } return false; }; walk(m.c); return m; }, "تشجير: تصحيح يدوي", true);
      TSJ.maps.delete(T.id); toast("حُفظ التصحيح"); route();
    }
    else if (a === "tjre") { if (!GH.on) throw new Error("فعّل الإدارة المباشرة أولًا."); if (!confirm("إعادة تشجير الكتاب من جديد؟")) return; await GH.editJSON("data/tashjir/_queue.json", o => { o = o || { items: [] }; o.items = [{ id: el.dataset.id }].concat((o.items || []).filter(x => (x.id || x) !== el.dataset.id)); return o; }, "تشجير: إعادة " + el.dataset.id); toast("يُعاد التشجير خلال دقائق، ويصلك إشعار"); }
  } catch (x) { toast(x.message || "تعذر"); }
});
document.addEventListener("click", e => { const c = e.target.closest(".tj .tjcard"); if (!c || e.target.closest("a,button")) return; const u = c.parentElement.querySelector(":scope>ul"); if (u) u.hidden = !u.hidden; });
document.addEventListener("submit", async e => {
  const f = e.target.closest('[data-form="tjrange"],[data-form="tjq"]'); if (!f) return; e.preventDefault(); e.stopImmediatePropagation();
  if (f.dataset.form === "tjrange") { const p = new URLSearchParams({ lvl: f.dataset.lvl }); if (+f.a.value) p.set("from", f.a.value); if (+f.z.value) p.set("to", f.z.value); go("#/tashjir/" + f.dataset.id + "?" + p); return; }
  try { if (!GH.on) throw new Error("فعّل الإدارة المباشرة أولًا."); const id = f.b.value; await GH.editJSON("data/tashjir/_queue.json", o => { o = o || { items: [] }; o.items = [{ id }].concat((o.items || []).filter(x => (x.id || x) !== id)); return o; }, "تشجير: «" + ((B(id) || {}).title || id) + "»"); toast("بدأ تشجير الكتاب؛ يصلك إشعار عند الانتهاء، ثم تراجعه وتعتمده"); } catch (x) { toast(x.message); }
}, true);

/* ---------- أدوات الخريطة: بحث فيها، وتصفية النقاط بأنواعها، ووضع المراجعة، وبطاقات الحفظ، ومصطلحات الكتاب ---------- */
const TJS = { q: "", k: "", coll: new Set() };
function tjBar(m) {
  TJS.q = ""; TJS.k = ""; TJS.coll = new Set(); TJS.init = 0; TJS.cinit = 0; TJS.minit = 0;
  const ks = new Set(); (function w(n) { if (n.k) ks.add(n.k); (n.c || []).forEach(w); })(m);
  return `<div class="tjbar"><input type="search" id="tjq" placeholder="ابحث في الخريطة…" aria-label="ابحث في الخريطة"><span id="tjqn" class="mut"></span>
   <button class="btn s" data-act="tjquiz" aria-pressed="false" title="تُخفى الخلاصات والعبارات حتى تضغط الغصن">🧠 وضع المراجعة</button>
   ${m.id || m.c ? `<button class="btn s" data-act="tjhz" title="كل نقطة بطاقة مراجعة متباعدة">🗂️ بطاقات المراجعة</button>` : ""}</div>
   ${ks.size ? `<div class="chips tjks" role="group" aria-label="نوع النقطة">${[...ks].filter(k => TJK[k]).map(k => `<button class="chip" data-act="tjkf" data-k="${esc(k)}" aria-pressed="false">${TJK[k]} ${esc(k)}</button>`).join("")}</div>` : ""}`;
}
function tjTerms(m, id) {
  const T = (m.m || []).filter(x => x.t && x.d); if (!T.length) return "";
  return `<details class="card tjterms" open><summary><b>📖 مصطلحات عرّفها المؤلف في الكتاب</b> <span class="mut">(${toAr(T.length)})</span></summary><dl>${T.map(x => `<dt>${esc(x.t)} <a class="mut" href="#/book/${esc(id)}/${+x.p || 1}">ص ${toAr(+x.p || 1)}</a></dt><dd>${esc(x.d)}</dd>`).join("")}</dl><p class="mut"><a href="#/lexicon">معجم المصطلحات في المكتبة كلها ←</a></p></details>`;
}
// تطبيق البحث والتصفية على القائمة والخريطة الذهنية (وإعادة رسم الشعاعية)
function tjApply() {
  const w = $("#tjwrap"); if (!w) return; const q = norm(TJS.q || ""), k = TJS.k; let hits = 0;
  w.querySelectorAll(".tj .tjn").forEach(li => { li.hidden = false; li.querySelector(":scope>.tjcard").classList.remove("hit"); });
  if (k) w.querySelectorAll(".tj .tjn[data-k]").forEach(li => { if (li.dataset.k !== k) li.hidden = true; });
  if (q) w.querySelectorAll(".tj .tjn").forEach(li => { const c = li.querySelector(":scope>.tjcard"); if (!li.hidden && norm(c.textContent).includes(q)) { c.classList.add("hit"); hits++; let u = li.parentElement; while (u && u.tagName === "UL" && !u.classList.contains("tj")) { u.hidden = false; u = u.parentElement.parentElement; } } });
  const n = $("#tjqn"); if (n) n.textContent = q ? (hits ? toAr(hits) + " موضع" : "لا نتائج") : "";
  if (q && window.__tj) (function c(n, p) { let h = norm((n.t || "") + " " + (n.s || "") + " " + (n.q || "")).includes(q); (n.c || []).forEach((x, i) => { if (c(x, p + "." + i)) { h = true; TJS.coll.delete(p); } }); return h; })(window.__tj.tree, "0"); // فتح الأغصان التي فيها نتائج
  if (w.querySelector(".tjsvg")) { w.querySelector(".tjsvg").remove(); w.insertAdjacentHTML("beforeend", tjRadial(window.__tj && window.__tj.tree)); }
  const f = w.querySelector(".tj .hit"); if (f && !w.querySelector(".tjsvg")) f.scrollIntoView({ block: "center", inline: "center", behavior: "smooth" });
}
document.addEventListener("input", e => { if (e.target.id !== "tjq") return; TJS.q = e.target.value.trim(); clearTimeout(TJS.t); TJS.t = setTimeout(tjApply, 250); });
document.addEventListener("click", e => { const c = e.target.closest(".tjquiz .tjcard"); if (c && !e.target.closest("a,button")) c.classList.add("shown"); }, true);

function tjCenter(w) { const g = w.querySelector('.tjsvg [data-path="0"] rect'); if (!g) return; const r = g.getBoundingClientRect(), wr = w.getBoundingClientRect(); w.scrollLeft += (r.left + r.width / 2) - (wr.left + wr.width / 2); w.scrollTop += (r.top + r.height / 2) - (wr.top + wr.height / 2); }
/* ---------- الخريطة الشعاعية: الجذر في الوسط والأغصان على الجانبين بمنحنيات، تُطوى بالضغط ---------- */
let TJ_CTX = null;
function tjWrapText(t, max, font) {
  TJ_CTX = TJ_CTX || document.createElement("canvas").getContext("2d"); TJ_CTX.font = font;
  const ws = String(t || "").split(/\s+/), L = []; let l = "";
  ws.forEach(s => { const tt = l ? l + " " + s : s; if (TJ_CTX.measureText(tt).width > max && l) { L.push(l); l = s; } else l = tt; }); if (l) L.push(l);
  return L.slice(0, 4).map((x, i, a) => i === 3 && a.length === 4 && L.length > 4 ? x + "…" : x);
}
function tjRadial(tree) {
  if (!tree) return "";
  const F = '"IBM Plex Sans Arabic",Tahoma,sans-serif', q = norm(TJS.q || ""), k = TJS.k;
  const keep = n => !k || !n.k || n.k === k;
  const mk = (n, d, path, ci) => {
    const fs = d === 0 ? 20 : d === 1 ? 16 : d === 2 ? 14 : 13, max = d === 0 ? 260 : d === 1 ? 230 : 210, font = `${d < 2 ? 700 : 500} ${fs}px ${F}`;
    const lines = tjWrapText((n.k && TJK[n.k] ? TJK[n.k] + " " : "") + (n.t || ""), max, font);
    TJ_CTX.font = font; const w = Math.max(70, ...lines.map(l => TJ_CTX.measureText(l).width)) + 28, lh = fs * 1.55;
    const pp = Array.isArray(n.p) ? n.p[0] : n.p, h = lines.length * lh + (pp ? 18 : 0) + 16;
    const kids = TJS.coll.has(path) ? [] : (n.c || []).filter(keep).map((c, i) => mk(c, d + 1, path + "." + i, d === 0 ? i : ci));
    return { n, d, path, ci, w, h, lines, lh, fs, font, pp, kids, more: (n.c || []).length && TJS.coll.has(path), hit: q && norm((n.t || "") + " " + (n.s || "") + " " + (n.q || "")).includes(q) };
  };
  const root = mk(tree, 0, "0", 0), HG = 46, VG = 12;
  const span = x => x.kids.length ? Math.max(x.h, x.kids.reduce((s, c) => s + span(c), 0) + VG * (x.kids.length - 1)) : x.h;
  const place = (x, cx, cy, side) => { x.x = cx; x.y = cy; let y = cy - (x.kids.reduce((s, c) => s + span(c), 0) + VG * (x.kids.length - 1)) / 2; x.kids.forEach(c => { const sp = span(c); place(c, cx + side * (x.w / 2 + HG + c.w / 2), y + sp / 2, side); y += sp + VG; }); };
  root.x = 0; root.y = 0;
  const R = [], L = []; let hr = 0; const tot0 = root.kids.reduce((t, c) => t + span(c) + VG, 0); root.kids.forEach(c => { if (hr < tot0 / 2) { R.push(c); hr += span(c) + VG; } else L.push(c); }); // الترتيب من اليمين: الأبواب الأولى في العمود الأيمن من الأعلى إلى الأسفل ثم تكمل في اليسار
  const stack = (arr, side) => { let tot = arr.reduce((s, c) => s + span(c), 0) + VG * Math.max(0, arr.length - 1), y = -tot / 2; arr.forEach(c => { const sp = span(c); place(c, side * (root.w / 2 + HG * 1.6 + c.w / 2), y + sp / 2, side); y += sp + VG; }); };
  stack(R, 1); stack(L, -1);
  const all = []; (function w(x) { all.push(x); x.kids.forEach(w); })(root);
  const minX = Math.min(...all.map(x => x.x - x.w / 2)) - 30, maxX = Math.max(...all.map(x => x.x + x.w / 2)) + 30, minY = Math.min(...all.map(x => x.y - x.h / 2)) - 30, maxY = Math.max(...all.map(x => x.y + x.h / 2)) + 30;
  const W = maxX - minX, H = maxY - minY, bid = (window.__tj && window.__tj.id && !String(window.__tj.id).startsWith("m:")) ? window.__tj.id : "";
  let edges = "", nodes = "";
  (function w(x) {
    x.kids.forEach(c => { const s = c.x > x.x ? 1 : -1, x1 = x.x + s * x.w / 2, x2 = c.x - s * c.w / 2, col = TJC[c.ci % TJC.length]; edges += `<path d="M${x1},${x.y} C${(x1 + x2) / 2},${x.y} ${(x1 + x2) / 2},${c.y} ${x2},${c.y}" stroke="${col}" stroke-width="${c.d === 1 ? 4 : c.d === 2 ? 2.6 : 1.8}" fill="none" stroke-linecap="round" opacity=".85"/>`; w(c); });
    const col = TJC[x.ci % TJC.length], fill = x.d === 0 ? "#0f5c4d" : x.d === 1 ? col : "var(--sf,#fff)", tc = x.d < 2 ? "#fff" : "var(--ink,#14231f)", stroke = x.hit ? "#e6a700" : x.d < 2 ? "none" : col;
    const b = x.n.b || bid, link = x.pp && b ? `#/book/${b}/${x.pp}` : x.n.u || "";
    nodes += `<g class="tjg${x.hit ? " hit" : ""}" data-path="${x.path}"><title>${esc((x.n.t || "") + (x.n.s ? "\n" + x.n.s : "") + (x.n.q ? "\n«" + x.n.q + "»" : ""))}</title><rect x="${x.x - x.w / 2}" y="${x.y - x.h / 2}" width="${x.w}" height="${x.h}" rx="${x.d === 0 ? 18 : 12}" fill="${fill}" stroke="${stroke}" stroke-width="${x.hit ? 4 : 2}"/>`
      + x.lines.map((l, i) => `<text x="${x.x}" y="${x.y - x.h / 2 + 8 + x.lh * (i + 0.78)}" text-anchor="middle" direction="rtl" font-family='${F}' font-size="${x.fs}" font-weight="${x.d < 2 ? 700 : 500}" fill="${tc}">${esc(l)}</text>`).join("")
      + (x.pp ? `<a href="${esc(link)}"><text x="${x.x}" y="${x.y + x.h / 2 - 8}" text-anchor="middle" font-family='${F}' font-size="11" fill="${x.d < 2 ? "#e8f3ef" : col}">ص ${toAr(x.pp)}${Array.isArray(x.n.p) && x.n.p[1] !== x.n.p[0] ? "–" + toAr(x.n.p[1]) : ""}</text></a>` : "")
      + ((x.n.c || []).length && x.d ? `<circle class="tjtg" data-path="${x.path}" cx="${x.x + (x.x >= 0 ? 1 : -1) * (x.w / 2 + 9)}" cy="${x.y}" r="9" fill="${col}"/><text pointer-events="none" x="${x.x + (x.x >= 0 ? 1 : -1) * (x.w / 2 + 9)}" y="${x.y + 4.5}" text-anchor="middle" font-size="13" font-weight="700" fill="#fff">${x.more ? "+" : "−"}</text>` : "") + "</g>";
  })(root);
  return `<svg class="tjsvg" xmlns="http://www.w3.org/2000/svg" width="${Math.round(W)}" height="${Math.round(H)}" viewBox="${minX} ${minY} ${W} ${H}" role="img" aria-label="خريطة شعاعية: ${esc(tree.t || "")}">${edges}${nodes}</svg>`;
}
document.addEventListener("click", e => {
  const t = e.target.closest(".tjsvg .tjtg"); if (!t) return; e.preventDefault(); const p = t.dataset.path;
  TJS.coll.has(p) ? TJS.coll.delete(p) : TJS.coll.add(p); const w = $("#tjwrap"), s = w.querySelector(".tjsvg"), sx = w.scrollLeft, sy = w.scrollTop, tr = s.style.transform;
  s.remove(); w.insertAdjacentHTML("beforeend", tjRadial(window.__tj.tree)); const n = w.querySelector(".tjsvg"); n.style.transform = tr; n.style.transformOrigin = "top right"; w.scrollLeft = sx; w.scrollTop = sy;
});
// تصدير الخريطة الشعاعية صورةً: رسم الـSVG على لوحة بخلفية الموقع
async function tjSvgPng() {
  const s = document.querySelector("#tjwrap .tjsvg"); if (!s) return null;
  const c = s.cloneNode(true); c.style.transform = ""; const css = getComputedStyle(document.body);
  let x = new XMLSerializer().serializeToString(c).replace(/var\(--sf,#fff\)/g, "#ffffff").replace(/var\(--ink,#14231f\)/g, "#14231f");
  const img = new Image(), sc = Math.min(2, 8000 / Math.max(+s.getAttribute("width"), +s.getAttribute("height")));
  await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(x); });
  const cv = document.createElement("canvas"); cv.width = img.width * sc; cv.height = (img.height + 60) * sc; const g = cv.getContext("2d"); g.scale(sc, sc);
  g.fillStyle = "#fbf7ee"; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(img, 0, 0); g.fillStyle = "#5b6b66"; g.font = '15px "IBM Plex Sans Arabic",Tahoma'; g.textAlign = "center"; g.direction = "rtl";
  g.fillText(SITENAME + " — تشجير الكتب", img.width / 2, img.height + 36); void css; return cv;
}

/* ---------- طباعة التشجير وشرائحه: A4 / A5 / A3 / شرائح 16:9، بنمط القائمة الملوّنة أو الخرائط الشعاعية المتتابعة ---------- */
const TJP = { sizes: { A4: ["A4", "210mm", "297mm"], A5: ["A5", "148mm", "210mm"], A3: ["A3", "297mm", "420mm"], S: ["297mm 167mm", "297mm", "167mm"] }, lv: ["#0f5c4d", "#1f5f70", "#3c7a3b", "#8a5a2b", "#6b4fa3"] };
function tjShort(t, n) { t = String(t || "").replace(/^(الباب|الفصل|البابُ)[^:]*:\s*/, m => m); const x = t.length > n ? t.slice(0, n - 1).replace(/\s+\S*$/, "") + "…" : t; return x; }
function tjLines(t, max) { const ws = String(t || "").split(/\s+/), L = []; let l = ""; ws.forEach(w => { const x = l ? l + " " + w : w; if (x.length > max && l) { L.push(l); l = w; } else l = x; }); if (l) L.push(l); return L; }
// خريطة شعاعية متكاملة: المركز في الوسط والفروع على الجانبين، وكل فرع بطاقة بعناوينه الفرعية
function tjMapSvg(c, kids, colr, subs) {
  const W = 1000, CW = 300, KW = 310, gap = 14, hs = kids.map(k => 52 + (subs ? Math.min(5, (k.c || []).filter(x => !x.g).length) * 24 + ((k.c || []).filter(x => !x.g).length > 5 ? 22 : 0) : 0) + (tjLines(k.t, 24).length - 1) * 24);
  const R = [], L = []; kids.forEach((k, i) => (i < Math.ceil(kids.length / 2) ? R : L).push(i)); // الأولى من اليمين
  const col = arr => { let y = 20; return arr.map(i => { const o = { i, y }; y += hs[i] + gap; return o; }); }, rc = col(R), lc = col(L), H = Math.max(rc.length ? rc[rc.length - 1].y + hs[rc[rc.length - 1].i] : 0, lc.length ? lc[lc.length - 1].y + hs[lc[lc.length - 1].i] : 0, 200) + 20, cy = H / 2;
  const ctl = tjLines(c.t, 18); const ch = 40 + ctl.length * 34;
  let s = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-height:100%" direction="rtl" font-family="Amiri,'IBM Plex Sans Arabic',serif">`;
  const card = (k, i, x, y, side) => { const col2 = colr(i), tl = tjLines(k.t, 24), sb = subs ? (k.c || []).filter(z => !z.g) : []; let o = "";
    const ex = side === "R" ? x : x + KW, cx = side === "R" ? W / 2 + CW / 2 : W / 2 - CW / 2; // نقطة خروج الخط
    o += `<path d="M${cx} ${cy} C ${(cx + ex) / 2} ${cy}, ${(cx + ex) / 2} ${y + hs[i] / 2}, ${side === "R" ? x : x + KW} ${y + hs[i] / 2}" fill="none" stroke="${col2}" stroke-width="3"/>`;
    o += `<rect x="${x}" y="${y}" width="${KW}" height="${hs[i]}" rx="16" fill="#fff" stroke="${col2}" stroke-width="2.5"/><rect x="${x}" y="${y}" width="${KW}" height="${40 + (tl.length - 1) * 24}" rx="16" fill="${col2}"/>`;
    tl.forEach((t, j) => o += `<text x="${x + KW / 2}" y="${y + 28 + j * 24}" text-anchor="middle" fill="#fff" font-size="20" font-weight="700">${esc(t)}</text>`);
    sb.slice(0, 5).forEach((z, j) => o += `<text x="${x + KW - 14}" y="${y + 40 + (tl.length - 1) * 24 + 26 + j * 24}" text-anchor="start" fill="#1b2e29" font-size="17">• ${esc(tjShort(z.t, 30))}</text>`);
    if (sb.length > 5) o += `<text x="${x + KW - 14}" y="${y + hs[i] - 10}" text-anchor="start" fill="#6b7a75" font-size="15">+ ${toAr(sb.length - 5)} أخرى</text>`;
    return o; };
  rc.forEach(o => s += card(kids[o.i], o.i, W / 2 + CW / 2 + 30, o.y, "R")); lc.forEach(o => s += card(kids[o.i], o.i, W / 2 - CW / 2 - 30 - KW, o.y, "L"));
  s += `<rect x="${W / 2 - CW / 2}" y="${cy - ch / 2}" width="${CW}" height="${ch}" rx="26" fill="${TJP.lv[0]}"/>`;
  ctl.forEach((t, j) => s += `<text x="${W / 2}" y="${cy - ch / 2 + 38 + j * 34}" text-anchor="middle" fill="#fff" font-size="27" font-weight="700">${esc(t)}</text>`);
  return s + "</svg>";
}
// نمط كتب التشجير المطبوعة (64822382): صفحات A4 منفصلة متتابعة، كل باب في صفحة أو أكثر بخريطة أفقية واضحة،
// والأدلة مجمعة في صندوق واحد بلا تكرار، مع ترقيم صفحات. bi رقم الباب (٠ أول باب بفروع) للعينة قبل التعميم.
// خريطة عمودية عريضة للشاشات الضيقة (الهاتف): الجذر أعلى الصفحة والفروع صناديق بعرضها بخط كبير (ملاحظة المالك 64822382)
function tjMapSvgTall(c, kids, colr, subs) {
  const W = 700, KW = 640, X = (W - KW) / 2;
  const rootT = tjLines(c.t, 16), rh = 56 + (rootT.length - 1) * 40;
  const hs = kids.map(k => 60 + (tjLines(k.t, 22).length - 1) * 36 + (subs ? Math.min(6, (k.c || []).filter(x => !x.g).length) * 34 + ((k.c || []).filter(x => !x.g).length > 6 ? 30 : 0) : 0));
  const gap = 26, H = rh + 40 + hs.reduce((a, b) => a + b + gap, 0) + 10, cx = W / 2;
  let s = `<svg class="mapT" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto" direction="rtl" font-family="Amiri,'IBM Plex Sans Arabic',serif">`;
  s += `<rect x="${cx - 200}" y="6" width="400" height="${rh}" rx="18" fill="${TJP.lv[0]}"/>`;
  rootT.forEach((t, j) => s += `<text x="${cx}" y="${48 + j * 40}" text-anchor="middle" fill="#fff" font-size="32" font-weight="700">${esc(t)}</text>`);
  let y = rh + 40;
  kids.forEach((k, i) => { const col = colr(i), tl = tjLines(k.t, 22), hh = 60 + (tl.length - 1) * 36, sb = subs ? (k.c || []).filter(z => !z.g) : [];
    s += `<path d="M${cx} ${rh + 6} L${cx} ${rh + 20} L${W / 2} ${rh + 20} M${W / 2} ${y - gap + 6}" fill="none" stroke="none"/>`;
    s += `<path d="M${cx} ${rh + 6} C ${cx} ${y - gap}, ${cx} ${y - 14}, ${cx} ${y - 6}" fill="none" stroke="#8a9892" stroke-width="3"/>`;
    s += `<rect x="${X}" y="${y}" width="${KW}" height="${hs[i]}" rx="14" fill="#fff" stroke="${col}" stroke-width="2.5"/><rect x="${X}" y="${y}" width="${KW}" height="${hh}" rx="14" fill="${col}"/>`;
    tl.forEach((t, j) => s += `<text x="${W / 2}" y="${y + 42 + j * 36}" text-anchor="middle" fill="#fff" font-size="29" font-weight="700">${esc(t)}</text>`);
    sb.slice(0, 6).forEach((z, j) => s += `<text x="${X + KW - 18}" y="${y + hh + 30 + j * 34}" text-anchor="start" fill="#1b2e29" font-size="26">• ${esc(tjShort(z.t, 34))}</text>`);
    if (sb.length > 6) s += `<text x="${X + KW - 18}" y="${y + hs[i] - 8}" text-anchor="start" fill="#6b7a75" font-size="23">+ ${toAr(sb.length - 6)} أخرى</text>`;
    y += hs[i] + gap; });
  return s + "</svg>";
}
function tjBookDoc(T, bi) {
  const tree = T.full || T.tree, roots = tree.c || [], pal = i => TJC[i % TJC.length];
  const mains = roots.map((r, i) => [r, i]).filter(x => (x[0].c || []).length);
  const [r, ri] = mains[Math.max(0, Math.min(bi || 0, mains.length - 1))];
  const col = pal(ri), code = "ف" + toAr(ri + 1);
  const pgr = n => Array.isArray(n.p) ? "ص " + toAr(n.p[0]) + (n.p[1] && n.p[1] !== n.p[0] ? "–" + toAr(n.p[1]) : "") : n.p ? "ص " + toAr(n.p) : "";
  const fs = (r.c || []).filter(x => !x.g);
  const evs = [], seen = new Set(); // صندوق أدلة واحد للباب بلا تكرار: عقد الآيات (﴿…﴾) ومجاميع الأدلة (g)
  const pushEv = t => { const k = String(t || "").replace(/[\s\u064B-\u0652\u0670]/g, "").slice(0, 120); if (k && !seen.has(k)) { seen.add(k); evs.push({ t }); } };
  (function walk(n) { (n.c || []).forEach(c => { const t = String(c.t || "").trim();
    if (c.g) (c.c || []).forEach(v => pushEv(v.t));
    else if (t[0] === "\ufd3e" || t[0] === "\ufd3f" || (t[0] === "\u00ab" && /\[.+\]/.test(t))) pushEv(t); // عقدة آية أو نص معزو لا يُعاد تحت كل فرع
    else walk(c); }); })(r);
  const pages = [];
  pages.push(`<section class="pg"><div class="bkhd" style="background:${col}"><span>${code}</span><h1>${esc(r.t)}</h1><small>${pgr(r)}</small></div>
    <p class="bkidx"><b>في هذا الباب:</b> ${fs.map((f, i) => toAr(i + 1) + ". " + esc(f.t)).join(" — ")}</p>
    ${tjMapSvg(r, fs, () => col, true).replace("<svg ", '<svg class="mapW" ')}
    ${tjMapSvgTall(r, fs, () => col, true)}
    ${r.q ? `<p class="ct">«${esc(r.q)}»</p>` : ""}<p class="ft">${esc(T.m.t)} • ${code}</p></section>`);
  fs.forEach((f, i) => {
    const sub = (f.c || []).filter(x => !x.g);
    pages.push(`<section class="pg"><div class="bksub" style="border-color:${col}"><span class="nm" style="background:${col}">${code}.${toAr(i + 1)}</span><h2>${esc(f.t)}</h2> <small>${pgr(f)}</small></div>
      ${sub.length ? tjMapSvg(f, sub, () => TJP.lv[2], true).replace("<svg ", '<svg class="mapW" ') + tjMapSvgTall(f, sub, () => TJP.lv[2], true) : ""}
      ${f.q ? `<p class="ct">«${esc(f.q)}»</p>` : ""}
      ${sub.filter(x => x.q).map(x => `<div class="qn"><b>${esc(x.t)}</b><p class="ct">«${esc(tjShort(x.q, 220))}»</p></div>`).join("")}
      <p class="ft">${esc(T.m.t)} • ${code}</p></section>`);
  });
  if (evs.length) pages.push(`<section class="pg"><div class="bksub" style="border-color:${col}"><h2>أدلة ${esc(r.t)}</h2> <small>${toAr(evs.length)} موضعًا بلا تكرار</small></div>
    <div class="evbox">${evs.map(v => `<p class="ev">❖ ${esc(String(v.t || "").replace(/…﴾/, "﴾"))}${v.s ? ` <small>(${esc(String(v.s).replace("ورد ", "").replace(" في هذا الموضع", ""))})</small>` : ""}</p>`).join("")}</div>
    <p class="ft">${esc(T.m.t)} • ${code}</p></section>`);
  const css = `@page{size:A4;margin:12mm 10mm 16mm;@bottom-center{content:"ص " counter(page);font-family:'IBM Plex Sans Arabic',sans-serif;font-size:10pt;color:#5b6b66}}
  *{box-sizing:border-box}body{margin:0;font-family:"IBM Plex Sans Arabic","Amiri",sans-serif;color:#14231f;direction:rtl;font-size:12pt;line-height:1.8}
  .pg{page-break-after:always;break-after:page}.pg:last-child{page-break-after:auto}
  .bkhd{color:#fff;border-radius:14px;padding:14px 20px;margin-bottom:10px}.bkhd span{font-size:13pt;opacity:.85}.bkhd h1{font-family:Amiri,serif;font-size:22pt;margin:2px 0}.bkhd small{opacity:.9}
  .bksub{border-inline-start:5px solid;padding:4px 12px;margin:0 0 10px}.bksub h2{font-family:Amiri,serif;font-size:17pt;margin:2px 0;display:inline}.bksub .nm{display:inline-block;color:#fff;border-radius:6px;padding:1px 8px;margin-inline-end:6px;font-size:11pt}
  .bkidx{background:#f6f8f7;border-radius:10px;padding:8px 14px;font-size:11pt;margin-bottom:10px}
  .ct{color:#4b3f86;background:#f4f1fa;border-radius:8px;padding:8px 12px;margin:8px 0;font-size:11.5pt}
  .qn{margin:6px 0}.qn b{color:#3c7a3b}
  .evbox{border:2px solid #8a5a2b;border-radius:12px;padding:10px 14px;background:#faf7ee}
  .ev{margin:7px 0;font-size:11.5pt}.ev small{color:#6b7a75}
  svg{display:block;margin:6px auto;max-width:100%}
  .ft{font-size:9pt;color:#8a9892;text-align:center;margin-top:8px}
  .mapT{display:none}
  @media screen and (max-width:720px){.mapW{display:none}.mapT{display:block}}
  @media screen{body{background:#e9efec}.pg{max-width:820px;margin:0 auto 22px;background:#fff;padding:16px 14px;box-shadow:0 2px 10px #0001}}
  @media screen and (max-width:720px){body{font-size:13.5pt;line-height:1.95}.pg{padding:12px 10px;margin-bottom:14px}
   .bkhd{padding:16px 18px}.bkhd h1{font-size:21pt}.bkidx{font-size:12.5pt;padding:10px 14px}
   .bksub h2{font-size:17pt}.ct{font-size:12.5pt;padding:10px 14px}.evbox{padding:12px 14px}.ev{font-size:12.5pt;margin:9px 0;line-height:1.9}}`;
  return `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><base href="${location.origin}/"><title>${esc(r.t)} — ${esc(T.m.t)}</title><link rel="stylesheet" href="assets/fonts/fonts.css"><style>${css}</style>${pages.join("")}</html>`;
}
function tjPrintDoc(T, size, mode, noprint, lv) {
  lv = +lv || 3;
  const Z = TJP.sizes[size] || TJP.sizes.A4, slides = size === "S", tree = lv < 3 ? tjPrep(tjFilter({ t: T.m.t, s: T.m.s, p: T.m.p, c: T.m.c }, lv + 1, T.a, T.z)) : (T.full || T.tree), roots = tree.c || [], pal = i => TJC[i % TJC.length], code = i => "ف" + toAr(i + 1), bu = i => location.origin + "/tashjir/" + T.id + "?branch=" + (i + 1), qrb = i => slides ? "" : `<div class="qrbox"><div class="qrc">${tjQRSvg(bu(i), 64)}<b>${code(i)}</b></div></div>`;
  const qrh = (i, r) => `<div class="rh">${tjQRSvg(bu(i), 64)}<b style="color:${pal(i)}">${code(i)}</b><span>${esc(r.t)}</span></div>`;
  const pgr = n => Array.isArray(n.p) ? "ص " + toAr(n.p[0]) + (n.p[1] && n.p[1] !== n.p[0] ? "–" + toAr(n.p[1]) : "") : n.p ? "ص " + toAr(n.p) : "";
  const CAP = { A4: 2600, A5: 1300, A3: 5600, S: 99999 }[size] || 2600, wt = n => (n.t || "").length + (n.q || "").length * .9 + (n.s || "").length * .5 + 40 + (n.c || []).reduce((t, c) => t + wt(c), 0); // الفرع الذي يتسع في صفحة لا يُقطع بين صفحتين
  let evSeen = new Set(); // لا يتكرر نص الدليل نفسه تحت فروع الباب الواحد (64813381)
  const body = (n, d, num) => { // قائمة ملونة بحسب المستوى
    if (n.g) { const key = (n.c || []).map(v => v.t).join(" ").replace(/[\sً-ْٰ]/g, "").slice(0, 120); if (evSeen.has(key)) return ""; evSeen.add(key);
      return `<p class="ev"><b>الأدلة:</b> ${(n.c || []).map(v => esc(v.t.replace(/…﴾/, "﴾")) + (v.s ? " (" + esc(v.s.replace("ورد ", "").replace(" في هذا الموضع", "")) + ")" : "")).join(" ❖ ")}</p>`; }
    const lv = Math.min(d, 4);
    let k = 0; return `<div class="n l${lv}${wt(n) <= CAP ? " keep" : ""}"><h${Math.min(6, lv + 2)}><span class="nm">${num}</span>${esc(n.t)} <small>${pgr(n)}</small></h${Math.min(6, lv + 2)}>${n.q ? `<p class="ct">«${esc(n.q)}»</p>` : ""}${n.s && !n.g && !n.k ? `<p class="cs">${esc(n.s)}</p>` : ""}${(n.c || []).map(c => c.g ? body(c, d + 1, "") : body(c, d + 1, num + "." + toAr(++k))).join("")}</div>`; };
  let pages = [];
  const pre = roots.filter(r => !(r.c || []).length), main = roots.map((r, i) => [r, i]).filter(x => (x[0].c || []).length);
  const legend = `<div class="lg"><i style="background:#0f5c4d"></i>رأس الباب <i style="background:#1f5f70"></i>عنوان الباب <i style="background:#3c7a3b"></i>عنوان رئيسي <i style="background:#8a5a2b"></i>فرعي <i style="background:#6b4fa3"></i>مضمون ودليل</div>`;
  pages.push(`<section class="pg cover"><h1>${esc(T.m.t)}</h1><p>${esc(T.m.a || "")}</p><h2>الخريطة العامة للكتاب</h2>${tjMapSvg({ t: T.m.t }, roots.map((r, i) => Object.assign({}, r, { t: code(i) + " · " + r.t })), pal, false)}${slides ? "" : `<table class="idx"><tr><th>الرمز</th><th>الفرع</th><th>صفحات الكتاب</th></tr>${roots.map((r, i) => `<tr><td><b style="color:${pal(i)}">${code(i)}</b></td><td>${esc(r.t)}</td><td>${pgr(r)}</td></tr>`).join("")}</table><p class="mut">امسح رمز QR في رأس أي صفحة لفتح فرعها في النسخة التفاعلية.</p>`}<p class="ft">${esc(SITENAME)} — تشجير آلي حتمي من عناوين الكتاب</p></section>`);
  if (mode === "rad") {
    main.forEach(([r, i]) => {
      pages.push(`<section class="pg" id="r${i}">${qrb(i)}<h2 style="color:${pal(i)}">${code(i)} · ${esc(r.t)} <small>${pgr(r)}</small></h2>${tjMapSvg(r, r.c.filter(x => !x.g), j => pal(i), true)}<p class="ft">${esc(T.m.t)} • خريطة الباب</p></section>`);
      r.c.filter(x => !x.g && (x.c || []).filter(y => !y.g).length).forEach(f => pages.push(`<section class="pg"><h3 style="color:${pal(i)}">${esc(r.t)} ◂ ${esc(f.t)} <small>${pgr(f)}</small></h3>${tjMapSvg(f, f.c.filter(x => !x.g), j => TJP.lv[2 + (j % 2) * 1], true)}${f.q ? `<p class="ct">«${esc(f.q)}»</p>` : ""}<p class="ft">${esc(T.m.t)} • تفصيل الفصل</p></section>`));
    });
  } else if (slides) {
    pages.push(`<section class="pg sl"><div class="band" style="background:${TJP.lv[0]}"><h1>مقدمات الكتاب</h1></div><ul class="big">${pre.map(r => `<li>${esc(r.t)} <small>${pgr(r)}</small></li>`).join("")}</ul></section>`);
    main.forEach(([r, i]) => {
      pages.push(`<section class="pg sl"><div class="band" style="background:${pal(i)}"><h1>${esc(r.t)}</h1><small>${pgr(r)}</small></div><ul class="big">${(r.c || []).filter(x => !x.g).map(f => `<li>${esc(f.t)} <small>${pgr(f)}</small></li>`).join("")}</ul>${r.q ? `<p class="ct">«${esc(r.q)}»</p>` : ""}</section>`);
      (r.c || []).filter(x => !x.g).forEach(f => { const subs = (f.c || []).filter(x => !x.g), ev = (f.c || []).find(x => x.g), parts = []; for (let k = 0; k < Math.max(1, subs.length); k += 4) parts.push(subs.slice(k, k + 4));
        parts.forEach((pt, j) => pages.push(`<section class="pg sl"><div class="band" style="background:${TJP.lv[1]}"><h2>${esc(f.t)}${parts.length > 1 ? " (" + toAr(j + 1) + "/" + toAr(parts.length) + ")" : ""}</h2><small>${esc(r.t)} • ${pgr(f)}</small></div>${j === 0 && f.q ? `<p class="ct">«${esc(f.q)}»</p>` : ""}<ul>${pt.map(s => `<li><b style="color:${TJP.lv[2]}">${esc(s.t)}</b> <small>${pgr(s)}</small>${s.q ? `<div class="ct">«${esc(tjShort(s.q, 150))}»</div>` : ""}</li>`).join("")}</ul>${j === parts.length - 1 && ev ? `<p class="ev">${toAr(ev.c.length)} دليلًا: ${esc(ev.c.slice(0, 3).map(v => v.t.replace(/…﴾/, "﴾")).join(" ❖ "))}${ev.c.length > 3 ? " …" : ""}</p>` : ""}</section>`)); });
    });
  } else if (mode === "all") { // صفحة التحميل بخياراتها الثلاثة: خريطة ذهنية فقط / تشجير مفصل / الكتاب كاملًا (64813378)
    const mmPages = [`<section class="pg cover"><h1>${esc(T.m.t)}</h1><p>${esc(T.m.a || "")}</p><h2>الخريطة العامة للكتاب</h2>${tjMapSvg({ t: T.m.t }, roots.map((r, i) => Object.assign({}, r, { t: code(i) + " · " + r.t })), pal, false)}<p class="ft">${esc(SITENAME)} — تشجير آلي حتمي من عناوين الكتاب</p></section>`];
    const radPages = [];
    main.forEach(([r, i]) => {
      radPages.push(`<section class="pg" id="r${i}">${qrb(i)}<h2 style="color:${pal(i)}">${code(i)} · ${esc(r.t)} <small>${pgr(r)}</small></h2>${tjMapSvg(r, r.c.filter(x => !x.g), j => pal(i), true)}<p class="ft">${esc(T.m.t)} • خريطة الباب</p></section>`);
      r.c.filter(x => !x.g && (x.c || []).filter(y => !y.g).length).forEach(f => radPages.push(`<section class="pg"><h3 style="color:${pal(i)}">${esc(r.t)} ◂ ${esc(f.t)} <small>${pgr(f)}</small></h3>${tjMapSvg(f, f.c.filter(x => !x.g), j => TJP.lv[2 + (j % 2) * 1], true)}${f.q ? `<p class="ct">«${esc(f.q)}»</p>` : ""}<p class="ft">${esc(T.m.t)} • تفصيل الفصل</p></section>`));
    });
    const lsPages = [pages[0], `<section class="pg flow"><div class="band" style="background:${TJP.lv[0]}"><h1>مقدمات الكتاب</h1></div>${pre.map(r => `<div class="n l1"><h3>${esc(r.t)} <small>${pgr(r)}</small></h3></div>`).join("")}</section>`];
    main.forEach(([r, i]) => lsPages.push(`<section class="pg flow" style="--bc:${pal(i)}"><div class="band" style="background:${pal(i)}"><h1>${code(i)} · ${esc(r.t)}</h1><small>${pgr(r)}</small></div>${legend}${r.q ? `<p class="ct">«${esc(r.q)}»</p>` : ""}<div class="keep">${tjMapSvg(r, (r.c || []).filter(x => !x.g), () => pal(i), true)}</div>${(() => { let k = 0; evSeen = new Set(); return (r.c || []).map(c => c.g ? body(c, 1, "") : body(c, 1, toAr(++k))).join(""); })()}<p class="ft">${esc(T.m.t)}</p></section>`));
    const bar = `<div class="tjbar"><b>ما الذي تريد تحميله؟</b><button data-g="g-mm">🧠 خريطة ذهنية فقط</button><button data-g="g-ls" class="on">📋 تشجير مفصل</button><button data-g="g-rad">📖 الكتاب كاملًا بالخرائط</button></div>`;
    pages = [`${bar}<div class="tjgrp" id="g-mm" style="display:none">${mmPages.join("")}</div><div class="tjgrp" id="g-ls">${lsPages.join("")}</div><div class="tjgrp" id="g-rad" style="display:none">${radPages.join("")}</div>`];
  } else {
    pages.push(`<section class="pg flow"><div class="band" style="background:${TJP.lv[0]}"><h1>مقدمات الكتاب</h1></div>${pre.map(r => `<div class="n l1"><h3>${esc(r.t)} <small>${pgr(r)}</small></h3></div>`).join("")}</section>`);
    main.forEach(([r, i]) => pages.push(`<section class="pg flow" id="r${i}" style="--bc:${pal(i)}"><table class="wrap"><thead><tr><td>${qrh(i, r)}</td></tr></thead><tbody><tr><td><div class="band" style="background:${pal(i)}"><h1>${code(i)} · ${esc(r.t)}</h1><small>${pgr(r)}</small></div>${legend}${r.q ? `<p class="ct">«${esc(r.q)}»</p>` : ""}<div class="keep">${tjMapSvg(r, (r.c || []).filter(x => !x.g), () => pal(i), true)}</div>${(() => { let k = 0; evSeen = new Set(); return (r.c || []).map(c => c.g ? body(c, 1, "") : body(c, 1, toAr(++k))).join(""); })()}<p class="ft">${esc(T.m.t)}</p></td></tr></tbody></table></section>`));
  }
  const css = `@page{size:${Z[0]};margin:${slides ? "0" : "17mm 9mm 12mm"};${slides ? "" : "@bottom-center{content:counter(page);font-size:8pt;color:#5b6b66}"}}table.wrap{width:100%;border-collapse:collapse}table.wrap>thead>tr>td,table.wrap>tbody>tr>td{padding:0;border:0}.rh{display:flex;align-items:center;gap:8px;font-size:9pt;color:#5b6b66;border-bottom:1px solid #ddd;padding-bottom:3px;margin-bottom:5px}.rh svg{width:13mm;height:13mm}.qrbox{margin-bottom:4px}.qrc{display:flex;align-items:center;gap:4px;font-size:8pt}.qrc svg{width:13mm;height:13mm}.band h1{string-set:brt content(text)}h2{string-set:brt content(text)}table.idx{border-collapse:collapse;width:100%;font-size:.8em;margin:6px 0}.idx td,.idx th{border-bottom:1px solid #ddd;padding:2px 6px;text-align:right}a.pref{color:inherit;text-decoration:none}a.pref::after{content:target-counter(attr(href), page)}*{box-sizing:border-box}body{margin:0;font-family:"IBM Plex Sans Arabic","Amiri",sans-serif;color:#14231f;direction:rtl;font-size:${size === "A5" ? "9.5" : size === "A3" ? "13" : "11"}pt;line-height:1.7}
  .pg{page-break-after:always;break-after:page;position:relative;${slides ? `width:${Z[1]};height:${Z[2]};overflow:hidden;padding:10mm 14mm;` : ""}}.pg.flow{page-break-after:auto;break-before:page}svg{display:block;margin:0 auto;max-width:100%;${slides ? 'max-height:140mm;' : ''}}
  h1{font-family:Amiri,serif;font-size:1.9em;margin:.2em 0;color:#0f5c4d}h2{font-family:Amiri,serif;font-size:1.4em;margin:.5em 0}h3,h4,h5,h6{margin:.3em 0}small{font-weight:400;opacity:.8;font-size:.8em;margin-inline-start:6px}
  .band{color:#fff;border-radius:12px;padding:8px 16px;margin-bottom:8px}.band h1,.band h2{color:#fff;margin:0}.cover{text-align:center}
  .n{border-inline-start:4px solid;padding:2px 10px 2px 0;margin:6px 0}.keep{break-inside:avoid-page;page-break-inside:avoid}.nm{display:inline-block;min-width:1.6em;margin-inline-end:4px;padding:0 5px;border-radius:6px;background:var(--bc,#1f5f70);color:#fff;font-size:.8em;text-align:center}.l1{border-color:var(--bc,#1f5f70);background:#f6f8f7;border-radius:8px;padding:4px 10px}.l1>h3{color:var(--bc,#1f5f70);font-size:1.25em}.l2>h4{font-size:1.1em}.l2{border-color:#3c7a3b}.l2>h4{color:#3c7a3b}.l3,.l4{border-color:#8a5a2b}.l3>h5,.l4>h6{color:#8a5a2b}
  .ct{color:#4b3f86;background:#f4f1fa;border-radius:8px;padding:4px 10px;margin:3px 0;font-size:.92em}.cs,.ev{font-size:.92em;color:#5b6b66;margin:2px 0}.ev{color:#4b3f86;background:#faf7ee;border-radius:6px;padding:3px 8px}
  .lg{font-size:.75em;margin:4px 0 8px}.lg i{display:inline-block;width:12px;height:12px;border-radius:3px;margin:0 8px 0 3px;vertical-align:middle}.ft{position:${slides ? "absolute" : "static"};bottom:4mm;font-size:.7em;color:#8a9892;text-align:center;width:100%}
  .sl ul{list-style:none;padding:0;margin:6px 0;font-size:1.05em}.sl li{margin:8px 0;padding:6px 12px;background:#f7faf8;border-inline-start:5px solid #3c7a3b;border-radius:8px}.sl ul.big li{font-size:1.25em}.sl .ct{font-size:.85em}
  .tjbar{position:sticky;top:0;z-index:9;display:flex;flex-wrap:wrap;align-items:center;gap:8px;background:#0f5c4d;color:#fff;padding:10px 12px;border-radius:0 0 12px 12px;font-size:15px}.tjbar button{font:inherit;font-size:15px;padding:8px 14px;border-radius:99px;border:1px solid #ffffff88;background:transparent;color:#fff;cursor:pointer}.tjbar button.on{background:#fff;color:#0f5c4d;font-weight:700}
  @media print{.tjbar{display:none}}
  @media screen{body{font-size:13.5pt;line-height:1.9;background:#e9efec}.pg{max-width:820px;margin:0 auto 22px;background:#fff;padding:18px 16px;box-shadow:0 2px 10px #0001}
   .band{padding:14px 18px;margin-bottom:14px}.band h1{font-size:1.7em}.band h2{font-size:1.4em}
   .n{margin:12px 0;padding:6px 12px}.l1{padding:10px 14px}.l1>h3{font-size:1.4em}.l2>h4{font-size:1.25em}.l3>h5,.l4>h6{font-size:1.1em}
   .ct{font-size:1.05em;padding:10px 14px;margin:8px 0}.cs,.ev{font-size:1em;margin:6px 0}.ev{padding:8px 12px}
   table.idx{font-size:1em}.idx td,.idx th{padding:6px 10px}.lg{font-size:.95em}.rh{font-size:12pt}.ft{font-size:.9em}
   small{font-size:.85em}}`;
  const barJs = mode === "all" ? `<script>document.querySelectorAll(".tjbar button").forEach(b=>b.onclick=()=>{document.querySelectorAll(".tjbar button").forEach(x=>x.classList.remove("on"));b.classList.add("on");document.querySelectorAll(".tjgrp").forEach(g=>g.style.display=g.id===b.dataset.g?"":"none")})<\/script>` : "";
  return `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><base href="${location.origin}/"><title>${esc(T.m.t)}</title><link rel="stylesheet" href="assets/fonts/fonts.css"><style>${css}</style>${pages.join("")}${barJs}${slides || mode === "all" ? (noprint ? "" : `<script>onload=()=>setTimeout(()=>{document.fonts.ready.then(()=>print())},600)<\/script>`) : `<script>onload=()=>setTimeout(()=>{window.__pgdone=1;${noprint ? "" : "document.fonts.ready.then(()=>print())"}},600)<\/script>`}</html>`;
}
document.addEventListener("click", e => { const b = e.target.closest("[data-act=tjprint]"); if (!b) return; e.preventDefault(); const T = window.__tj; if (!T) return; const sz = ($("#tjpsz") || {}).value || "A4", md = ($("#tjpmd") || {}).value || "ls", lv = ($("#tjplv") || {}).value || 3;
  if (typeof PDFVIEW !== "undefined") { PDFVIEW.print(tjPrintDoc(T, sz, "all", true, lv), "تحميل تشجير: " + T.m.t); return; }
  const w = window.open("", "_blank"); if (!w) return toast("اسمح بالنوافذ المنبثقة"); w.document.write(tjPrintDoc(T, sz, md, false, lv)); w.document.close(); });
/* مولّد QR صغير (وضع البايت، تصحيح M، إصدارات 1–10، قناع 0) — يُستعمل لرمز فرع التشجير في الطباعة */
function tjQR(text) {
  const bytes = Array.from(new TextEncoder().encode(text)), ECC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26], NB = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
  const raw = v => { let r = (16 * v + 128) * v + 64; if (v >= 2) { const a = Math.floor(v / 7) + 2; r -= (25 * a - 10) * a - 55; if (v >= 7) r -= 36; } return r; };
  let ver = 1; for (; ver <= 10; ver++) { const cap = Math.floor(raw(ver) / 8) - ECC[ver] * NB[ver]; if (bytes.length + (ver < 10 ? 2 : 3) <= cap) break; }
  if (ver > 10) return null;
  const cap = Math.floor(raw(ver) / 8) - ECC[ver] * NB[ver], bits = []; const put = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push((v >>> i) & 1); };
  put(4, 4); put(bytes.length, ver < 10 ? 8 : 16); bytes.forEach(b => put(b, 8)); put(0, Math.min(4, cap * 8 - bits.length)); while (bits.length % 8) bits.push(0);
  const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(""), 2)); for (let p = 0xEC; data.length < cap; p ^= 0xEC ^ 0x11) data.push(p);
  // Reed–Solomon
  const exp = new Array(512), log = new Array(256); let x = 1; for (let i = 0; i < 255; i++) { exp[i] = x; log[x] = i; x <<= 1; if (x & 256) x ^= 0x11D; } for (let i = 255; i < 512; i++) exp[i] = exp[i - 255];
  const mul = (a, b) => a && b ? exp[log[a] + log[b]] : 0, ne = ECC[ver]; let gen = [1]; for (let i = 0; i < ne; i++) { const g = new Array(gen.length + 1).fill(0); gen.forEach((c, j) => { g[j] ^= c; g[j + 1] ^= mul(c, exp[i]); }); gen = g; }
  const nb = NB[ver], total = Math.floor(raw(ver) / 8), short = nb - total % nb, sl = Math.floor(total / nb) - ne, blocks = []; let k = 0;
  for (let i = 0; i < nb; i++) { const d = data.slice(k, k + sl + (i < short ? 0 : 1)); k += d.length; const r = new Array(ne).fill(0); d.forEach(b => { const f = b ^ r.shift(); r.push(0); gen.slice(1).forEach((c, j) => r[j] ^= mul(c, f)); }); blocks.push([d, r]); }
  const out = []; for (let i = 0; i <= sl; i++) blocks.forEach(([d]) => { if (i < d.length) out.push(d[i]); }); for (let i = 0; i < ne; i++) blocks.forEach(([, r]) => out.push(r[i]));
  const n = ver * 4 + 17, M = Array.from({ length: n }, () => new Array(n).fill(false)), F = Array.from({ length: n }, () => new Array(n).fill(false));
  const set = (r, c, v) => { if (r >= 0 && c >= 0 && r < n && c < n) { M[r][c] = v; F[r][c] = true; } };
  const finder = (r, c) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)); set(r + dy, c + dx, d !== 2 && d !== 4); } };
  for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  finder(3, 3); finder(3, n - 4); finder(n - 4, 3);
  if (ver > 1) { const na = Math.floor(ver / 7) + 2, st = Math.ceil((ver * 4 + 4) / (na * 2 - 2)) * 2, pos = [6]; for (let p = n - 7; pos.length < na; p -= st) pos.splice(1, 0, p);
    pos.forEach((r, i) => pos.forEach((c, j) => { if ((i === 0 && j === 0) || (i === 0 && j === na - 1) || (i === na - 1 && j === 0)) return; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(r + dy, c + dx, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); })); }
  const fmt = mask => { let d = mask, r = d; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537); return ((d << 10 | r) ^ 0x5412); };
  const drawFmt = mask => { const b = fmt(mask), g = i => ((b >>> i) & 1) !== 0;
    for (let i = 0; i <= 5; i++) set(i, 8, g(i)); set(7, 8, g(6)); set(8, 8, g(7)); set(8, 7, g(8)); for (let i = 9; i < 15; i++) set(8, 14 - i, g(i));
    for (let i = 0; i < 8; i++) set(8, n - 1 - i, g(i)); for (let i = 8; i < 15; i++) set(n - 15 + i, 8, g(i)); set(n - 8, 8, true); };
  drawFmt(0);
  if (ver >= 7) { let r = ver; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1F25); const b = ver << 12 | r; for (let i = 0; i < 18; i++) { const v = ((b >>> i) & 1) !== 0, a = n - 11 + i % 3, c = Math.floor(i / 3); set(a, c, v); set(c, a, v); } }
  const all = []; out.forEach(b => { for (let i = 7; i >= 0; i--) all.push((b >>> i) & 1); }); let bi = 0;
  for (let right = n - 1; right >= 1; right -= 2) { if (right === 6) right = 5; for (let v = 0; v < n; v++) for (let j = 0; j < 2; j++) { const c = right - j, up = ((right + 1) & 2) === 0, r = up ? n - 1 - v : v; if (!F[r][c] && bi < all.length) { M[r][c] = all[bi++] === 1; } } }
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (!F[r][c] && (r + c) % 2 === 0) M[r][c] = !M[r][c];
  return M;
}
function tjQRSvg(text, px) { const M = tjQR(text); if (!M) return ""; const n = M.length; let d = ""; M.forEach((row, r) => row.forEach((v, c) => { if (v) d += `M${c + 4} ${r + 4}h1v1h-1z`; })); return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n + 8} ${n + 8}" width="${px}" height="${px}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`; }
