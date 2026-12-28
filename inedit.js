/* التعديل المباشر على النص في مكانه (طلب المدير ٢٨ ديسمبر ٢٠٢٦): للإدارة وحدها.
   كل عنصر يحمل data-ep="المسار" يصير قابلًا للكتابة، والحفظ من شريط أسفل الشاشة. يستعمله «شبهات وردود» و«شرح السنة».
   INED.open(الجذر, {get: مسار → النص الخام, save: {مسار: [القديم، الجديد]} → وعد, focus: مسار, more: [[اسم، دالة]]})
   INED.sel(المحدد, دالة) : زر «✏ تعديل النص» عند تحديد كلمة داخل العنصر، كما في الكتب. */
const INED = (() => {
  let cur = null, bub = null;
  const clean = t => String(t || "").replace(/\u00a0/g, " ").replace(/[\u200b\ufeff]/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{2,}/g, "\n").trim();
  const read = el => clean(el.innerText);
  const close = back => { if (!cur) return; const c = cur; cur = null; c.bar.remove(); document.body.classList.remove("ined-on");
    c.L.forEach(x => { x.el.removeAttribute("contenteditable"); x.el.classList.remove("ined"); if (back) x.el.innerHTML = x.html; }); };
  const changes = () => { const o = {}; cur.L.forEach(x => { const v = read(x.el); if (v !== clean(x.raw)) o[x.p] = [x.raw, v]; }); return o; };
  function open(root, opt) {
    if (cur) close(true); if (!root) return;
    const L = [...root.querySelectorAll("[data-ep]")].map(el => ({ el, p: el.dataset.ep, html: el.innerHTML, raw: opt.get(el.dataset.ep) })).filter(x => typeof x.raw === "string");
    if (!L.length) return;
    root.querySelectorAll("details").forEach(d => { if (d.querySelector("[data-ep]")) d.open = true; });
    L.forEach(x => { x.el.textContent = x.raw; x.el.setAttribute("contenteditable", "true"); x.el.classList.add("ined"); });
    const bar = document.createElement("div"); bar.className = "inedbar"; bar.setAttribute("role", "toolbar"); bar.setAttribute("aria-label", "تعديل النص");
    bar.innerHTML = `<span class="inedst" role="status">اضغط على أي فقرة وعدّلها. سطر جديد: فقرة جديدة. ومسح الفقرة كلها يحذفها.</span><button type="button" class="btn p" data-ined="save">حفظ</button><button type="button" class="btn" data-ined="cancel">إلغاء</button>${(opt.more || []).map((m, i) => `<button type="button" class="btn" data-ined="more" data-i="${i}"></button>`).join("")}`;
    (opt.more || []).forEach((m, i) => { bar.querySelector(`[data-i="${i}"]`).textContent = m[0]; });
    document.body.appendChild(bar); document.body.classList.add("ined-on"); cur = { root, L, bar, opt };
    const f = L.find(x => x.p === opt.focus) || L[0]; f.el.focus({ preventScroll: !opt.focus });
    if (opt.word) { const n = f.el.firstChild, i = n ? n.data.indexOf(opt.word) : -1; if (i >= 0) { const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + opt.word.length); const s = getSelection(); s.removeAllRanges(); s.addRange(r); } }
  }
  const say = t => { const s = cur && cur.bar.querySelector(".inedst"); if (s) s.textContent = t; };
  document.addEventListener("click", async e => {
    const b = e.target.closest && e.target.closest("[data-ined]"); if (!b || !cur) return; const k = b.dataset.ined, c = cur;
    if (k === "cancel") { if (Object.keys(changes()).length && !confirm("ترك التعديلات دون حفظ؟")) return; return close(true); }
    const run = async fn => { c.bar.querySelectorAll("button").forEach(x => { x.disabled = true; }); say("جارٍ الحفظ…"); try { await fn(); if (cur === c) close(false); } catch (x) { say("تعذّر الحفظ: " + ((x && x.message) || x)); c.bar.querySelectorAll("button").forEach(y => { y.disabled = false; }); } };
    if (k === "more") return run(() => c.opt.more[+b.dataset.i][1]());
    const o = changes(); if (!Object.keys(o).length) return close(true); run(() => c.opt.save(o));
  });
  // اللصق نصًّا مجردًا بلا تنسيق المصدر
  document.addEventListener("paste", e => { if (!cur || !e.target.closest || !e.target.closest(".ined")) return; e.preventDefault(); document.execCommand("insertText", false, (e.clipboardData || window.clipboardData).getData("text/plain")); });
  window.addEventListener("hashchange", () => close(true));
  const S = [];
  const hide = () => { if (bub) { bub.remove(); bub = null; } };
  const sel = (q, fn, ok) => S.push([q, fn, ok]);
  let tm = 0; document.addEventListener("selectionchange", () => { clearTimeout(tm); tm = setTimeout(() => {
    hide(); if (cur || !S.length) return; const g = getSelection(), t = String(g).trim(); if (!t || !g.rangeCount) return;
    const n = g.anchorNode, el = n && (n.nodeType === 1 ? n : n.parentElement), ep = el && el.closest("[data-ep]"); if (!ep) return;
    const m = S.find(x => ep.closest(x[0]) && x[2]()); if (!m) return; const r = g.getRangeAt(0).getBoundingClientRect();
    bub = document.createElement("button"); bub.type = "button"; bub.className = "btn p inedbub"; bub.textContent = "✏ تعديل النص";
    bub.style.top = Math.min(innerHeight - 60, r.bottom + 10) + "px"; bub.style.left = Math.max(8, Math.min(innerWidth - 150, r.left)) + "px";
    bub.onpointerdown = e => { e.preventDefault(); hide(); m[1](ep.closest(m[0]), ep.dataset.ep, t.split(/\s+/)[0]); }; document.body.appendChild(bub);
  }, 250); });
  return { open, close, sel, on: () => !!cur };
})();
window.INED = INED;
