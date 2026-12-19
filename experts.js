/* سجل الخبراء والوكلاء (#/experts و#/experts/<معرف>): يعرض خبراء المكتبة مجمّعين بميادينهم من data/experts.json،
   ولكل خبير صفحة بمنهجه وقائمة فحصه وأقسامه وأدواته ومراحل عمله، وزر «اسأل هذا الخبير» يفتح المساعد العلمي به.
   المحرك: lib/experts.js (المساعد وخدمات النص) وtools/experts.py (الأدوات الخلفية). التوثيق: docs/experts.md. */
const EXPS = (() => {
  let REG = null;
  async function load() { if (REG) return REG; for (const u of [RAWGH + "data/experts.json?t=" + Math.floor(Date.now() / 120e3), "data/experts.json"]) { try { const r = await fetch(u); if (r.ok) { REG = await r.json(); return REG; } } catch (e) { } } return (REG = { experts: [], domains: [] }); }
  const li = a => (a || []).map(x => `<li>${esc(x)}</li>`).join("");
  const secLink = s => `<a class="chip" href="#/${esc(s)}">${esc(s)}</a>`;
  function card(e) {
    return `<a class="card xpc" href="#/experts/${esc(e.id)}"><b>${esc(e.name)}</b><span class="mut">${esc(e.title)}</span><span class="xpa">${esc(e.about)}</span></a>`;
  }
  async function show(q, id) {
    if (!isAdmin()) return view('<p class="mut" style="padding:30px;text-align:center">هذه الصفحة خاصة بالإدارة؛ والخبراء يعملون تلقائيًّا في خلفية المساعد وخدمات الموقع.</p>'); // قرار المدير ١٩ ديسمبر: أداة داخلية بلا ركن عام
    view("<p class='mut'>جارٍ تحميل سجل الخبراء…</p>"); const R = await load(); if (parse().p[0] !== "experts") return;
    if (id) return one(R, id);
    const D = R.domains || [], n = (R.experts || []).length;
    view(`<section class="xpw"><div class="cmhero"><div><h2>خبراء المكتبة ووكلاؤها</h2><p>${toAr(n)} خبيرًا في ${toAr(D.length)} ميادين، يعملون في المساعد العلمي وخدمات النص وأدوات الإنتاج، على منهج واحد ومن نصوص المكتبة.</p></div><a class="btn p" href="#/ask?new=1">اسأل المساعد</a></div>
      <details class="xpm"><summary>${esc((R.manhaj || {}).title || "الهوية المنهجية")}</summary><ol>${li((R.manhaj || {}).rules)}</ol></details>
      <nav class="tmnav" aria-label="الميادين">${D.map(d => `<a class="chip" href="#xd-${esc(d.id)}">${esc(d.name)}</a>`).join("")}</nav>
      ${D.map(d => { const L = (R.experts || []).filter(e => e.domain === d.id); return L.length ? `<h3 id="xd-${esc(d.id)}" class="xph">${esc(d.name)}</h3><div class="xpg">${L.map(card).join("")}</div>` : ""; }).join("")}
      <details class="xpm" id="xpdisp"><summary>موزّع الخبراء: آخر الكتب الجديدة وخبراؤها</summary><p>جارٍ التحميل…</p></details>
    </section>`);
    disp(R);
  }
  /* موزّع الخبراء (tools/dispatch.py، طلب المدير ١٢ ديسمبر ٢٠٢٦): كل كتاب جديد يُعرض على السجل فيُعرف خبراؤه والأقسام التي يغذيها */
  async function disp(R) {
    let L = []; try { const r = await fetch(RAWGH + "data/experts/dispatch.json?t=" + Math.floor(Date.now() / 3e5)); if (r.ok) L = (await r.json()).log || []; } catch (e) { }
    const el = document.getElementById("xpdisp"); if (!el) return;
    const nm = id => ((R.experts || []).find(e => e.id === id) || {}).name || id;
    el.innerHTML = `<summary>موزّع الخبراء: آخر الكتب الجديدة وخبراؤها</summary><p>يُعرض كل كتاب جديد على السجل مرتين يوميًّا بلا نموذج، فيوضع في طابور القسم الذي يعنيه: كتب الدعوة لاستخراج الشبهات وأجوبتها، وكتب التربية مرشحة لمنهج «البداية»، والموسوعات وشرح السنة بمهامهما اليومية. وخدمات الدراسة بطلب بشري.</p>` +
      (L.length ? `<ul>${L.slice(0, 30).map(x => `<li><a href="#/book/${esc(x.id)}">${esc(x.t)}</a>: ${(x.x || []).map(y => `<a href="#/experts/${esc(y.id)}">${esc(nm(y.id))}</a>`).join("، ") || "—"}${(x.feeds || []).length ? " ← " + x.feeds.map(f => esc(f.t)).join("، ") : ""}</li>`).join("")}</ul>` : "<p>لم يوزَّع شيء بعد.</p>");
  }
  function one(R, id) {
    const e = (R.experts || []).find(x => x.id === id); if (!e) return view(`<p class="note">لا خبير بهذا المعرف. <a href="#/experts">سجل الخبراء</a></p>`);
    const d = (R.domains || []).find(x => x.id === e.domain) || {}, P = R.pipeline_names || {};
    view(`<section class="xpw"><p><a href="#/experts">سجل الخبراء</a> / ${esc(d.name || "")}</p>
      <div class="cmhero"><div><h2>${esc(e.name)}</h2><p>${esc(e.title)}</p></div><button class="btn p" data-act="xpask" data-id="${esc(e.id)}">اسأل هذا الخبير</button></div>
      <p class="lead">${esc(e.about)}</p>
      <div class="xpcols"><div><h3 class="xph">منهج عمله</h3><ol>${li(e.method)}</ol></div><div><h3 class="xph">قائمة الفحص قبل التسليم</h3><ul>${li(e.checklist)}</ul></div></div>
      ${e.output ? `<h3 class="xph">شكل الناتج</h3><p>${esc(e.output)}</p>` : ""}
      ${(e.limits || []).length ? `<h3 class="xph">حدوده</h3><ul>${li(e.limits)}</ul>` : ""}
      <h3 class="xph">مراحل العمل</h3><ol class="xpp">${(e.pipeline || []).map(p => `<li>${esc(P[p] || p)}</li>`).join("")}</ol>
      ${(e.sections || []).length ? `<h3 class="xph">الأقسام التي يخدمها</h3><p class="xpchips">${e.sections.map(secLink).join(" ")}</p>` : ""}
      ${(e.tools || []).length && isAdmin() ? `<h3 class="xph">أدوات الإنتاج المرتبطة به (للإدارة)</h3><p class="xpchips">${e.tools.map(t => `<code>${esc(t)}</code>`).join(" ")}</p>` : ""}
      <p>يشترك مع سائر الخبراء في «الهوية المنهجية» المعروضة في <a href="#/experts">صفحة السجل</a>.</p></section>`);
  }
  document.addEventListener("click", e => { const b = e.target.closest("[data-act=xpask]"); if (!b) return;
    try { const o = JSON.parse(localStorage.getItem("askx_o") || "{}"); o.expert = b.dataset.id; localStorage.setItem("askx_o", JSON.stringify(o)); } catch (x) { }
    location.hash = "#/ask?new=1"; });
  return { view: show, load };
})();
