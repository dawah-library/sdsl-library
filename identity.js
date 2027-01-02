/* لسان «هوية الكتب» في الإدارة (#/admin?t=ident، ق-١٠٠): ما يخالف فيه المسجلُ الشاهدَ المستقل على عنوان الكتاب أو مؤلفه أو قسمه.
   القائمة data/qa/identity.json من tools/identity.py، وقرار المدير يُحفظ في data/identity.json فتطبقه المهمة على الفهرس. */
const IDENT = (() => {
  const NM = { author: "المؤلف", title: "العنوان", topic: "القسم", col: "المكتبة", matn: "المتن المشروح" };
  const norm = s => String(s || "").replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/\s+/g, " ").trim();
  const topic = id => (lib.topics.find(t => t.id === id) || {}).name || "بلا قسم";
  const show = (f, v) => f === "topic" ? topic(v) : f === "matn" ? ((B(v) || {}).setTitle || (B(v) || {}).title || v) : v;
  const row = r => `<div class="card" data-ident="${esc(r.id)}"><b><a href="#/book/${esc(r.b)}">${esc(r.t)}</a></b>${r.hid ? ' <span class="mut">(مخفي عن الزوار)</span>' : ""}
   <p class="mut">المسجل: ${esc(r.a || "بلا مؤلف")}، ${esc(topic(r.tp))}</p>
   <ul>${Object.entries(r.bad).filter(([f]) => NM[f]).map(([f, w]) => `<li><b>${NM[f]}:</b> ${esc(w)}${r.prop[f] ? `، والمقترح «${esc(show(f, r.prop[f]))}»` : ""}</li>`).join("")}</ul>
   <div class="row">${Object.keys(r.prop).length ? '<button class="btn s p" data-ix="fix">طبّق المقترح</button>' : ""}<button class="btn s" data-ix="ok">صحيح كما هو</button></div><p class="mut" role="status"></p></div>`;
  function decide(d, r, kind) {
    d = d || {}; d.ok = d.ok || {}; d.fix = d.fix || {};
    if (kind === "ok") { d.ok[r.id] = { f: [...new Set([...((d.ok[r.id] || {}).f || []), ...Object.keys(r.bad)])], by: "المدير", why: "راجعه واعتمده" }; return d; }
    const b = CAT.books.find(x => x.id === r.b), set = {};
    if (r.prop.topic) set.topicId = [b.topicId || "", r.prop.topic];
    if (r.prop.matn) { set.sharh = [b.sharh || "", r.prop.matn]; set.lnk = ["", 1]; }
    if (r.prop.title) { const k = b.set ? "setTitle" : "title"; set[k] = [b[k] || "", r.prop.title]; }
    if (r.prop.author) {
      const a = CAT.authors.find(x => norm(x.name) === norm(r.prop.author));
      set.authorId = [b.authorId || "", a ? a.id : { id: "ix" + Date.now().toString(36), name: r.prop.author, col: b.col || "turath", died: null }];
    }
    d.fix[r.id] = { set, why: Object.values(r.bad).join("؛ ") + " (اعتمده المدير)" };
    return d;
  }
  async function render(el) {
    let J; try { J = await fetch("data/qa/identity.json?t=" + Date.now()).then(x => { if (!x.ok) throw 0; return x.json(); }); } catch (e) { el.innerHTML = '<p class="mut">لم يُكتب الفحص بعد. يعمل يوميًّا.</p>'; return; }
    el.innerHTML = `<h2>هوية الكتب</h2><p class="mut">يُقابل عنوان كل كتاب ومؤلفه وقسمه بشاهد مستقل: صفحة العنوان المطبوعة، وفهرس «تراث»، وأول نصه. ولا يتغير شيء قبل قرارك.</p>
     <p>ثبتت هوية ${toAr(J.ok)} من ${toAr(J.n)}، و${toAr(J.bad.length)} تنتظر مراجعتك، و${toAr(J.un.length)} بلا شاهد بعد.</p>${J.bad.map(row).join("") || '<p class="note ok">لا مخالفة تنتظر المراجعة.</p>'}
     ${J.un.length ? `<details><summary>بلا شاهد مستقل بعد (${toAr(J.un.length)})</summary><ul>${J.un.map(r => `<li><a href="#/book/${esc(r.b)}">${esc(r.t)}</a>، ${esc(r.a)}</li>`).join("")}</ul></details>` : ""}`;
    el.onclick = async e => {
      const bt = e.target.closest("[data-ix]"); if (!bt) return;
      const c = bt.closest("[data-ident]"), r = J.bad.find(x => x.id === c.dataset.ident), st = c.querySelector('[role="status"]');
      c.querySelectorAll("button").forEach(x => x.disabled = true); st.textContent = "جارٍ الحفظ…";
      try { await GH.editJSON("data/identity.json", d => decide(d, r, bt.dataset.ix), "هوية كتاب: " + r.t); st.textContent = bt.dataset.ix === "ok" ? "✓ اعتُمد كما هو" : "✓ حُفظ، ويظهر في الفهرس بعد دقائق"; }
      catch (x) { c.querySelectorAll("button").forEach(x => x.disabled = false); st.textContent = "تعذر الحفظ: " + (x.message || x); }
    };
  }
  return { render, decide };
})();
