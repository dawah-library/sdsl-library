/* «الناقل الموثّق» (#/naql): سؤال حر يُجاب باقتباسات حرفية من كتب المكتبة ومقالاتها وفتاواها، كل اقتباس بكتابه وصفحته ورابطه.
   لا نموذج لغوي ولا صياغة: البحث في الفهرس المقلوب على جهاز القارئ (SX.search)، فلا يُنسب إلى الكتاب ما لم يقله، ولا يستهلك حصة.
   والعزل: كتاب واحد (?b=المعرّف، ومنه زر «اسأل هذا الكتاب» في القارئ) أو قسم واحد (?col=)، أو صفحات محددة من الكتاب (?from=&to=).
   البنود ٢٥ (المساعد المعزول بالكتاب والفقرة) و٨٣ (مساعد لا يجيب إلا باقتباس موثق بالصفحة) من «ما بقي من أفكار المكتبة»، ديسمبر ٢٠٢٦. */
const NAQL = (() => {
  const COLS = [["", "المكتبة كلها"], ["dawah", "مكتبة الدعوة"], ["open", "المكتبة العامة"]];
  let LAST = [];
  const terms = q => (SS.terms ? SS.terms(q) : SS.norm(q).split(/\s+/)).filter(Boolean);
  const mark = (t, ws) => esc(t).split(/(\s+)/).map(x => ws.some(k => k && SS.norm(x).includes(k)) ? `<mark>${x}</mark>` : x).join("");
  const bookOf = id => (lib.books || []).find(b => b && b.id === id);
  const cite = r => `${r.author ? r.author + "، " : ""}«${r.book}»${r.page ? "، " + r.page : ""}`;
  const link = r => { const [id, p] = String(r.ref).split(":"); return location.origin + "/#/book/" + id + "/" + p; };
  function form(q) {
    const b = q.b ? bookOf(q.b) : null;
    return `<form class="sbox naqf" data-form="naql"><input name="q" type="search" value="${esc(q.q || "")}" placeholder="اكتب سؤالك، مثل: حكم صلاة الجماعة" aria-label="السؤال" required minlength="2">
      ${b ? `<input type="hidden" name="b" value="${esc(b.id)}"><span class="chip">في: ${esc(b.title)} <a href="#/naql${q.q ? "?q=" + encodeURIComponent(q.q) : ""}" aria-label="إلغاء العزل">✕</a></span>
        <label class="mut">من صفحة <input name="from" type="number" min="1" value="${esc(q.from || "")}" style="width:5em"></label><label class="mut">إلى <input name="to" type="number" min="1" value="${esc(q.to || "")}" style="width:5em"></label>`
        : `<select name="col" aria-label="النطاق">${COLS.map(([v, n]) => `<option value="${v}"${(q.col || "") === v ? " selected" : ""}>${n}</option>`).join("")}</select>`}
      <button class="btn p">ابحث في النصوص</button></form>`;
  }
  async function page(q) {
    view(`<section class="naql"><h1>${ic("quote", 24)} الناقل الموثّق</h1>
      <p class="lead">يجيب عن سؤالك <b>بنصوص الكتب نفسها</b> لا بكلام مولَّد: كل جواب اقتباس حرفي بمؤلفه وكتابه وصفحته، مع رابط إلى موضعه. فإن لم يجد نصًّا قال ذلك ولم يخترع.
        ولجواب مصوغ بالشرح والترجيح استعمل <a href="#/ask${q.q ? "?q=" + encodeURIComponent(q.q) : ""}">المساعد العلمي</a>.</p>
      ${form(q)}<div id="naqr" aria-live="polite">${q.q ? '<p class="mut">جارٍ البحث في النصوص…</p>' : ""}</div></section>`);
    if (q.q) run(q);
  }
  async function run(q) {
    const el = () => $("#naqr"); if (typeof SX === "undefined") { if (window.MODS) await MODS.need("naql"); }
    let R = [];
    try { R = (await SX.search(q.q, { bookId: q.b || "", col: q.col || "", k: q.b ? 20 : 12 })) || []; } catch (e) { R = []; }
    const from = +q.from || 0, to = +q.to || 0;
    if (q.b && (from || to)) R = R.filter(r => { const p = +String(r.ref).split(":")[1]; return (!from || p >= from) && (!to || p <= to); });
    LAST = R; const ws = terms(q.q), box = el(); if (!box) return;
    if (!R.length) { box.innerHTML = `<div class="empty"><p>لم أجد في ${q.b ? "هذا الكتاب" : "نصوص المكتبة"} نصًّا يجمع كلمات سؤالك.</p><p class="mut">جرّب كلمات أخرى أو أقل، أو وسّع النطاق${q.b ? ` (<a href="#/naql?q=${encodeURIComponent(q.q)}">المكتبة كلها</a>)` : ""}.</p></div>`; return; }
    box.innerHTML = `<p class="mut">الاقتباسات: ${toAr(R.length)}، مرتبة بقربها من السؤال. النص منقول كما هو في موضعه، والمقتطف جزء من الصفحة فاقرأ سياقه قبل الاستدلال به.</p>
      <div class="naqtools"><button class="btn s" type="button" data-naqall>نسخ الأجوبة كلها بإحالاتها</button></div>
      <ol class="naqls">${R.map((r, i) => `<li><blockquote>${dark(r) ? TGAT : `«${mark(r.text, ws)}»`}</blockquote>
        <p class="naqsrc">${esc(cite(r))}${r.kind ? ` <span class="chip">${esc(r.kind)}</span>` : ""}
          <a class="btn s" href="#/book/${esc(String(r.ref).split(":")[0])}/${esc(String(r.ref).split(":")[1])}">اقرأ في موضعه</a>
          <button class="btn s" type="button" data-naqc="${i}">نسخ بالإحالة</button>
          ${q.b ? "" : `<a class="btn s" href="#/naql?q=${encodeURIComponent(q.q)}&b=${encodeURIComponent(String(r.ref).split(":")[0])}">ابحث في هذا الكتاب وحده</a>`}</p></li>`).join("")}</ol>`;
  }
  const dark = r => tgated(B(String(r.ref).split(":")[0]));  // كتاب لم يكتمل تدقيق نصه: الموضع وحده (ق-٦٠)
  const txt = r => `${dark(r) ? "(موضعه في النسخة المصورة)" : `«${r.text}»`}\n— ${cite(r)}\n${link(r)}`;
  const copy = s => (navigator.clipboard ? navigator.clipboard.writeText(s) : Promise.reject()).then(() => toast("نُسخ بالإحالة"), () => toast("تعذر النسخ"));
  document.addEventListener("click", e => {
    const c = e.target.closest("[data-naqc]"); if (c) { const r = LAST[+c.dataset.naqc]; if (r) copy(txt(r)); return; }
    if (e.target.closest("[data-naqall]") && LAST.length) copy(LAST.map(txt).join("\n\n"));
  });
  document.addEventListener("submit", e => {
    const f = e.target.closest('[data-form="naql"]'); if (!f) return; e.preventDefault(); e.stopImmediatePropagation();
    const p = new URLSearchParams(); ["q", "b", "col", "from", "to"].forEach(k => { const v = f[k] && String(f[k].value || "").trim(); if (v) p.set(k, v); });
    location.hash = "#/naql?" + p.toString();
  }, true);
  return { view: q => page(q || {}) };
})();
