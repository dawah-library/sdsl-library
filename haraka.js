/* haraka.js — الحركات التي لا تكفيها الأنماط وحدها (ق-٩٨؛ docs/haraka.md). الأنماط في haraka.css.
   كل دالة تعمل بلا أثر إن كان المتصفح قديمًا أو طلب الزائر «تقليل الحركة»، والمحتوى ظاهر دائمًا ولو تعطل هذا الملف. */
window.HRK = (() => {
  const calm = () => matchMedia("(prefers-reduced-motion:reduce)").matches;
  const OUT = "cubic-bezier(.22,1,.36,1)";
  /* نابض بلا ارتداد (تخميد حرج) مأخوذ نقاطًا، فتبدأ الأرقام سريعة وتستقر بهدوء */
  const SPRING = "linear(0,.04,.131,.242,.357,.465,.562,.645,.716,.775,.823,.861,.892,.917,.937,.952,.964,.973,.981,.986,.991,.994,.997,.999,1)";
  const anim = (el, kf, o) => { try { return el.animate(kf, o); } catch (e) { return el.animate(kf, Object.assign({}, o, { easing: "ease-out" })); } };

  /* ---------- الأرقام الدوّارة: مرة واحدة في الزيارة، وحين يصل إليها الزائر لا قبل ذلك ---------- */
  const played = new Set(), AR0 = 0x660;
  function roll(b) {
    const txt = b.textContent, box = document.createElement("em"), cols = [];
    let k = 0;
    box.className = "hr-num"; box.setAttribute("aria-hidden", "true");
    for (const c of txt) {
      const code = c.charCodeAt(0), base = code >= AR0 && code <= AR0 + 9 ? AR0 : code >= 48 && code <= 57 ? 48 : 0;
      if (!base) { box.appendChild(document.createTextNode(c)); continue; }
      const d = code - base, n = Math.min(14, 5 + k * 2), cell = document.createElement("i"), keep = document.createElement("u"), col = document.createElement("s");
      keep.textContent = c;
      for (let j = n; j >= 0; j--) { const q = document.createElement("q"); q.textContent = String.fromCharCode(base + ((d - j) % 10 + 10) % 10); col.appendChild(q); }
      cell.append(keep, col); box.appendChild(cell); cols.push([col, n]); k++;
    }
    if (!cols.length) return;
    b.setAttribute("aria-label", txt); b.textContent = ""; b.appendChild(box);
    Promise.all(cols.map(([col, n], i) => anim(col, [{ transform: "translateY(0)" }, { transform: `translateY(-${n / (n + 1) * 100}%)` }], { duration: 850 + i * 60, easing: SPRING, fill: "forwards" }).finished))
      .catch(() => {}).then(() => { if (box.parentNode === b) { b.textContent = txt; b.removeAttribute("aria-label"); } });
  }
  function nums(root) {
    if (calm() || !("IntersectionObserver" in window) || !Element.prototype.animate) return;
    const io = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; io.unobserve(e.target); if (played.has(e.target._hk)) return; played.add(e.target._hk); roll(e.target); }));
    root.querySelectorAll("b[data-n]").forEach(b => { const p = b.closest("[data-k]"); b._hk = (p ? p.dataset.k : "") + "|" + b.dataset.n; if (+b.dataset.n >= 20 && !played.has(b._hk)) io.observe(b); });
  }

  /* ---------- التبويبات: القسم يُعاد رسمه عند الاختيار، فيُحفظ الموضع القديم ثم يُحرَّك المؤشر منه،
     ويبقى شريط التبويبات حيث مرّره الزائر (كان يعود إلى أوله بعد كل اختيار) ---------- */
  const sig = t => [...t.querySelectorAll("[aria-selected]")].map(x => x.textContent.replace(/[\s\d٠-٩٬()]+/g, "")).join("|");
  const sel = t => t.querySelector("[aria-selected=true]");
  let want = null, hold = null, mo = null; /* hold: القسم قد يُرسم مرة ثانية حين يصل بقية الفهرس، فيُعاد موضع الشريط */
  document.addEventListener("click", e => {
    const a = e.target.closest && e.target.closest(".tabs [aria-selected]"); if (!a) return;
    const t = a.closest(".tabs"), s = sel(t); if (!s || s === a) return;
    want = { sig: sig(t), x: s.offsetLeft, w: s.offsetWidth, y: s.offsetTop, h: s.offsetHeight, name: s.textContent, sl: t.scrollLeft, till: Date.now() + 2500 }; hold = null;
    if (!mo) mo = new MutationObserver(look);
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-selected"] });
  }, true);
  function look() {
    const now = want || hold; if (!now) return; if (Date.now() > now.till) { want = hold = null; mo.disconnect(); return; }
    for (const t of document.querySelectorAll(".tabs")) {
      const s = sel(t); if (!s || sig(t) !== now.sig) continue;
      if (!want) { if (t !== hold.t && s.textContent === hold.name) { t.scrollLeft = hold.sl; if (Date.now() - hold.t0 < 120) slide(t, s, hold.o); keep(t); } return; }
      if (s.textContent === want.name) continue;
      hold = { sig: want.sig, name: s.textContent, sl: want.sl, till: Date.now() + 2500, t0: Date.now(), o: now }; want = null; slide(t, s, now); keep(t); return;
    }
  }
  function keep(t) { hold.t = t; hold.sl = t.scrollLeft; const h = hold; t.addEventListener("scroll", () => { if (t.isConnected) h.sl = t.scrollLeft; }, { passive: true }); }
  function slide(t, s, o) {
    if (t.scrollWidth > t.clientWidth) {
      t.scrollLeft = o.sl; const r = s.getBoundingClientRect(), c = t.getBoundingClientRect(), d = r.left < c.left + 24 ? r.left - c.left - 24 : r.right > c.right - 24 ? r.right - c.right + 24 : 0;
      if (d) t.scrollBy({ left: d, behavior: calm() ? "auto" : "smooth" });
    }
    if (calm() || !s.animate || s.offsetTop !== o.y) return;
    const cs = getComputedStyle(s), g = document.createElement("span"), on = cs.color;
    g.className = "hr-ghost"; g.setAttribute("aria-hidden", "true");
    for (const p of ["background-color", "background-image", "border-radius", "box-shadow", "border-bottom", "border-top"]) g.style.setProperty(p, cs.getPropertyValue(p));
    const x = s.offsetLeft, w = s.offsetWidth;
    Object.assign(g.style, { left: x + "px", width: w + "px", top: s.offsetTop + "px", height: s.offsetHeight + "px" });
    t.classList.add("hr-tabs"); t.prepend(g);
    /* لون النص يلحق بالمؤشر فلا يبقى أبيض على خلفية فاتحة قبل وصوله */
    const rest = [...t.querySelectorAll("[aria-selected=false]")][0]; if (rest) s.animate([{ color: getComputedStyle(rest).color }, { color: getComputedStyle(rest).color, offset: .18 }, { color: on, offset: .5 }, { color: on }], { duration: 300 });
    const done = () => { g.remove(); t.classList.remove("hr-tabs"); };
    g.animate([{ left: o.x + "px", width: o.w + "px" }, { left: x + "px", width: w + "px" }], { duration: 300, easing: OUT }).finished.then(done, done);
  }

  /* ---------- الانتقال بين الأقسام: ظهور خفيف للمحتوى الجديد، لا لتقليب صفحات الكتاب ولا لأول فتح ---------- */
  const secOf = () => (location.hash.length > 2 ? location.hash.slice(2) : location.pathname.slice(1)).split(/[/?]/)[0];
  let last = secOf();
  function entered() {
    const n = secOf(), app = document.getElementById("app"); if (n === last || !app || app.querySelector("[data-modwait]")) return;
    last = n; if (!calm() && app.animate) app.animate([{ opacity: .25 }, { opacity: 1 }], { duration: 220, easing: "ease-out" });
  }
  const app = document.getElementById("app"); if (app) new MutationObserver(entered).observe(app, { childList: true });

  /* ---------- النهاري والليلي ---------- */
  function theme(el, apply) {
    const r = document.documentElement;
    if (calm() || !document.startViewTransition || document.hidden) return apply();
    const b = el && el.getBoundingClientRect ? el.getBoundingClientRect() : { left: innerWidth / 2, top: 0, width: 0, height: 0 }, x = b.left + b.width / 2, y = b.top + b.height / 2;
    const R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    r.classList.add("hr-theme"); const vt = document.startViewTransition(apply);
    vt.ready.then(() => r.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${R}px at ${x}px ${y}px)`] }, { duration: 420, easing: "cubic-bezier(.4,0,.2,1)", pseudoElement: "::view-transition-new(root)" })).catch(() => {});
    vt.finished.catch(() => {}).then(() => r.classList.remove("hr-theme"));
  }

  /* ---------- سحب اللوحة من رأسها إلى أسفل يغلقها ---------- */
  document.addEventListener("pointerdown", e => {
    const h = e.target.closest && e.target.closest("#sheet .sheet-h"); if (!h || e.target.closest("button,a,input") || e.button) return;
    const sh = h.parentElement, y0 = e.clientY; let dy = 0, pt = e.timeStamp, py = y0, v = 0;
    const mv = ev => { if (ev.pointerId !== e.pointerId) return; dy = ev.clientY - y0; if (dy < 0) dy = -Math.sqrt(-dy); const dt = ev.timeStamp - pt; if (dt > 0) v = (ev.clientY - py) / dt; pt = ev.timeStamp; py = ev.clientY; sh.classList.add("hr-drag"); sh.style.transform = `translateY(${Math.max(0, dy)}px)`; };
    const up = ev => {
      if (ev.pointerId !== e.pointerId) return; removeEventListener("pointermove", mv); removeEventListener("pointerup", up); removeEventListener("pointercancel", up);
      if (ev.type === "pointerup" && ev.timeStamp - pt > 90) v = 0;
      void sh.offsetHeight; sh.classList.remove("hr-drag"); void sh.offsetHeight; sh.style.transform = "";
      if (ev.type === "pointerup" && dy > 12 && (v > .5 || dy > sh.offsetHeight * .3)) { const c = h.querySelector("[data-act=closeSheet]"); if (c) c.click(); }
    };
    addEventListener("pointermove", mv); addEventListener("pointerup", up); addEventListener("pointercancel", up);
  });

  /* ---------- ترتيب قائمة بالسحب من المقبض: باللمس والفأرة، والصفحة تتحرك عند الحافة. move(من، إلى) يعيد الرسم ---------- */
  function sort(list, handle, move) {
    const items = [...list.children].filter(x => x.tagName === "LI");
    items.forEach((li, from) => {
      const h = li.querySelector(handle); if (!h) return; h.classList.add("hr-h");
      h.addEventListener("pointerdown", e => {
        if (e.button) return; e.preventDefault(); try { h.setPointerCapture(e.pointerId); } catch (x) { }
        const box = items.map(x => ({ t: x.offsetTop, h: x.offsetHeight })), me = box[from], gap = items[1] ? Math.max(0, box[1].t - box[0].t - box[0].h) : 0, y0 = e.clientY + scrollY;
        let to = from, cy = e.clientY, raf = 0, live = true; list.classList.add("hr-sorting"); li.classList.add("hr-lift");
        const place = () => {
          const dy = cy + scrollY - y0, mid = me.t + me.h / 2 + dy; li.style.transform = `translateY(${dy}px)`;
          to = from; for (let i = 0; i < box.length; i++) { const c = box[i].t + box[i].h / 2; if (i < from && mid < c) { to = i; break; } if (i > from && mid > c) to = i; }
          items.forEach((x, i) => { if (i === from) return; const s = i > from && i <= to ? -(me.h + gap) : i < from && i >= to ? me.h + gap : 0; x.style.transform = s ? `translateY(${s}px)` : ""; });
        };
        const edge = () => { if (!live) return; const k = cy < 90 ? (cy - 90) / 6 : cy > innerHeight - 110 ? (cy - innerHeight + 110) / 6 : 0; if (k) { scrollBy(0, k); place(); } raf = requestAnimationFrame(edge); };
        const mv = ev => { cy = ev.clientY; place(); };
        const end = ev => {
          live = false; cancelAnimationFrame(raf); h.removeEventListener("pointermove", mv); h.removeEventListener("pointerup", end); h.removeEventListener("pointercancel", end);
          const ok = ev.type === "pointerup" && to !== from, at = !ok ? 0 : to > from ? box[to].t + box[to].h - me.t - me.h : box[to].t - me.t; li.classList.add("hr-drop"); li.classList.remove("hr-lift"); void li.offsetHeight; li.style.transform = `translateY(${at}px)`;
          if (!ok) items.forEach((x, i) => { if (i !== from) x.style.transform = ""; });
          setTimeout(() => { list.classList.remove("hr-sorting"); li.classList.remove("hr-drop"); items.forEach(x => x.style.transform = ""); if (ok) move(from, to); }, calm() ? 0 : 230);
        };
        h.addEventListener("pointermove", mv); h.addEventListener("pointerup", end); h.addEventListener("pointercancel", end); raf = requestAnimationFrame(edge);
      });
    });
  }

  /* ---------- علامة النجاح: تُرسم في التنبيه، وينبض الزر الذي تحول إلى ✓ ---------- */
  const OKRE = /^\s*(✓|نُسخ|نُسِخ|حُفظ|أُضيف)/;
  function toastIcon(el, t) {
    if (!OKRE.test(t)) return; el.textContent = String(t).replace(/^\s*✓\s*/, "");
    el.insertAdjacentHTML("afterbegin", '<svg class="hr-ok" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>');
  }
  const pop = b => { if (b && b.animate && !calm()) b.animate([{ scale: .6, opacity: .4 }, { scale: 1, opacity: 1 }], { duration: 250, easing: OUT }); };

  return { nums, theme, sort, toastIcon, pop };
})();
