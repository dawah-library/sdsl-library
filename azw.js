/* نظام العزو الموحد في المكتبة (ق-٩٩، طلب المدير ٢ يناير ٢٠٢٧)، والسياسة كاملة في docs/azw-policy.md:
   ١) علامة صغيرة (بلا رقم) عند كل كلام منقول. الضغطة تفتح نافذة العزو، والضغط المطوّل ينزل إلى موضعه المرقَّم في الحاشية.
   ٢) في الحاشية: ضغطة على الرقم تعيد إلى موضعه في النص، والضغط المطوّل على الرقم أو اسم المرجع يفتح موضعه في الكتاب أو المقال أو الفتوى.
   القسم يكتب العلامة بـ AZW.mark، ومدخل الحاشية بـ AZW.li، والباقي كله هنا. وعلامات citeBox القديمة وأرقام حواشي الكتب تستفيد من الضغط المطوّل نفسه. */
const AZW = (() => {
  const HOLD = 450, ICON = '<svg viewBox="0 0 20 16" aria-hidden="true"><rect x="1" y="1.5" width="18" height="13" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M5 5.5h10M5 8.3h10M5 11h6.5" stroke="currentColor" stroke-width="1.3"/></svg>';
  const HINT = '<p class="mut azhint">اضغط الرقم لتعود إلى موضعه في النص. واضغط مطوّلًا على الرقم أو اسم المرجع لفتح موضع النقل منه.</p>';
  const dg = x => String(x).replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)), $i = id => document.getElementById(id);
  const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
  /* L: [[معرّف المدخل في الحاشية، رقمه]]؛ وplain العزو مكتوبًا: نصًّا يُعرض في النافذة إن لم تكن في الصفحة حاشية، أو دالة تُستعمل لمن اختار «العزو داخل النص» */
  const mark = (L, plain, o) => { const p = typeof plain === "function" ? (typeof S !== "undefined" && S.citeplain ? plain() : "") : plain || "", n = L.map(x => toAr(x[1]));
    return `<span class="cit azc">${p ? `<span class="cbt">${p}</span>` : ""}<button type="button" class="azm" data-az="${esc(L.map(x => x[0]).join(" "))}"${o || ""} aria-haspopup="dialog" aria-expanded="false" aria-label="العزو: ${n.length > 1 ? "المراجع" : "المرجع"} ${n.join(" و")}">${ICON}</button><sup class="azn" aria-hidden="true">${n.join("، ")}</sup></span>`; };
  /* مدخل الحاشية؛ وq لفظ المنقول إن كان نقلًا بنصه: يظهر في النافذة، ويُحدَّد به الموضع عند فتح المرجع */
  const li = (id, n, h, q) => `<li id="${esc(id)}" class="azr" value="${n}"><button type="button" class="azb" aria-label="المرجع ${toAr(n)}: عُد إلى موضعه في النص">${toAr(n)}</button><span class="azt">${h}${q ? `<q class="azq" hidden>${esc(q)}</q>` : ""}</span></li>`;

  const isFn = m => m.matches(".cbn,[data-fn]");
  /* مداخل الحاشية المقابلة لعلامة: بمعرّفها، أو بالرابط نفسه في الحواشي المجموعة آليًّا، أو برقم حاشية الكتاب */
  function entries(m) {
    if (m.dataset.az) return m.dataset.az.split(" ").map($i).filter(Boolean);
    if (isFn(m)) { const rd = m.closest(".rd") || document, k = dg(m.dataset.fn), b = [...rd.querySelectorAll(".fnb .fnbk")].find(x => dg(x.dataset.fn) === k); return b ? [b.closest("p") || b] : []; }
    const a = m.parentNode.querySelector(".cbt a[href]"); if (!a) return []; const h = a.getAttribute("href");
    for (let e = m.parentElement; e; e = e.parentElement) { const w = e.querySelector(".cfwrap"); if (w) { const x = [...w.querySelectorAll(".cfoot li")].find(y => [...y.querySelectorAll("a[href]")].some(z => z.getAttribute("href") === h)); return x ? [x] : []; } }
    return [];
  }
  const show = el => { for (let d = el.closest("details:not([open])"); d; d = d.parentElement && d.parentElement.closest("details:not([open])")) d.open = true;
    const f = el.closest(".fns.fold"), w = el.closest(".cfwrap"), s = el.closest(".shb-fd:not(.op)"); if (f) f.classList.remove("fold"); if (w) w.classList.add("azopen"); if (s) s.classList.add("op"); };
  const flash = el => { el.classList.remove("azhit"); void el.offsetWidth; el.classList.add("azhit"); setTimeout(() => el.classList.remove("azhit"), 2400); };
  const go = (el, foc) => { show(el); el.scrollIntoView({ behavior: calm() ? "auto" : "smooth", block: "center" }); flash(el); if (foc) try { foc.focus({ preventScroll: true }); } catch (e) { } };
  const from = {};  // آخر علامة نزل منها القارئ إلى كل مرجع، ليعود إليها بعينها
  function down(m) { const E = entries(m); if (!E.length) return false; if (typeof cpopClose === "function") cpopClose(); E.forEach(x => { if (x.id) from[x.id] = m; }); E.slice(1).forEach(x => { show(x); flash(x); }); go(E[0], E[0].querySelector(".azb")); return true; }
  function back(e) { const id = e.id, A = [...document.querySelectorAll(`[data-az~="${CSS.escape(id)}"]`)], m = A.includes(from[id]) && from[id] || A.find(x => x.getClientRects().length) || A.find(x => x.closest("details:not([open])")) || A[0];
    if (!m) return typeof toast === "function" && toast("لا موضع لهذا المرجع في المعروض الآن من النص"); go(m, m); }
  const linkOf = e => e.querySelector(".azt a[href], a[href]");

  /* نافذة العزو: نص المدخل كما في الحاشية، ومعه لفظ المنقول، وزر النزول إلى الحاشية لمن لا يستعمل الضغط المطوّل */
  function pop(m) {
    if (typeof cpopOpen !== "function") return down(m); if (CPOP.src === m) return cpopClose();
    const E = entries(m).filter(x => x.matches(".azr")); let h = "", t = "";
    if (E.length) h = E.map(e => { const c = e.querySelector(".azt").cloneNode(true), q = c.querySelector(".azq"); if (q) { q.hidden = false; if (q.textContent.length > 320) q.textContent = q.textContent.slice(0, 320).replace(/\s+\S*$/, "") + "…"; } t += (t ? "\n" : "") + c.textContent.replace(/\s+/g, " ").trim(); return `<div class="azp">${c.innerHTML}</div>`; }).join("") + `<button type="button" class="azgo" data-azgo="${esc(E[0].id)}">${E.length > 1 ? "المراجع" : "المرجع"} ${E.map(e => toAr(e.value)).join(" و")} في الحاشية ↓</button>`;
    else { const b = m.parentNode.querySelector(".cbt"); h = b ? b.innerHTML : '<p class="mut">لا عزو مسجَّلًا لهذا الموضع.</p>'; t = b ? b.textContent : ""; }
    cpopOpen(m, h, t);
  }

  /* ---- اللمس: ضغطة أو ضغط مطوّل ---- */
  const MARK = "[data-az],.cit .cbx", ENT = ".azr .azb,.azr a[href],.cfoot li a[href],.fnb a[href]";
  let tm = 0, x0 = 0, y0 = 0, held = false, until = 0, late = null, touch = false;
  const hit = e => e.target.closest && e.target.closest(MARK + "," + ENT), stop = () => { clearTimeout(tm); tm = 0; };
  document.addEventListener("pointerdown", e => { stop(); held = false; late = null; touch = e.pointerType !== "mouse"; const m = hit(e); if (!m || e.button > 0) return; x0 = e.clientX; y0 = e.clientY;
    tm = setTimeout(() => { tm = 0; if (!m.isConnected) return;
      if (m.matches(MARK)) { if (!down(m)) return; held = true; }  // بلا حاشية في الصفحة: تبقى ضغطة عادية تفتح النافذة
      else { const a = m.matches("a") ? m : linkOf(m.closest(".azr")); if (!a) return; held = true; if (a.target === "_blank") late = a; else a.click(); }
      if (navigator.vibrate) try { navigator.vibrate(12); } catch (x) { } }, HOLD); }, { passive: true });
  document.addEventListener("pointermove", e => { if (tm && Math.hypot(e.clientX - x0, e.clientY - y0) > 10) stop(); }, { passive: true });
  ["pointerup", "pointercancel"].forEach(k => document.addEventListener(k, () => { stop(); if (held) until = Date.now() + 500; held = false; const a = late; late = null; if (a && k === "pointerup") a.click(); /* الموقع الخارجي يُفتح عند رفع الإصبع، وإلا منعه المتصفح */ }, { passive: true }));
  document.addEventListener("contextmenu", e => { if (touch && hit(e)) e.preventDefault(); });
  // على window ليسبق مستمعي الأقسام: يمنع الضغطة التي تلي الضغط المطوّل، ويفتح النافذة
  window.addEventListener("click", e => {
    if (e.isTrusted && (held || Date.now() < until)) { until = 0; e.preventDefault(); e.stopImmediatePropagation(); return; }
    const t = e.target.closest ? e.target : null; if (!t) return; let m;
    if ((m = t.closest("[data-azgo]"))) { e.preventDefault(); const el = $i(m.dataset.azgo), s = typeof CPOP !== "undefined" && CPOP.src; if (typeof cpopClose === "function") cpopClose(); if (el) { if (s) from[el.id] = s; setTimeout(() => go(el, el.querySelector(".azb")), 0); } return; }
    if ((m = t.closest(".azr .azb"))) { e.preventDefault(); e.stopPropagation(); return back(m.closest(".azr")); }
    if ((m = t.closest(".azm[data-az]")) && !m.dataset.cite) { e.preventDefault(); e.stopPropagation(); pop(m); }
  }, true);
  addEventListener("hashchange", () => { if (typeof cpopClose === "function") cpopClose(); });
  return { mark, li, HINT, down, back };
})();
