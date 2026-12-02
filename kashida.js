/* ضبط الكشيدة للمحاذاة من الجهتين (نموذج أولي): يوسّع حروفًا في كلمات كل سطر بدل تمدد المسافات بين الكلمات.
   لا يغيّر النص المخزَّن: التطويل يُرسم بـ::after فلا يدخل في البحث ولا النسخ. */
(function (g) {
  var CONN = "بتثجحخسشصضطظعغفقكلمنهيئ", DIA = /[\u064B-\u065F\u0670\u06D6-\u06ED]/;
  function wrapWords(p) {
    var out = [].slice.call(p.querySelectorAll(".w")).filter(function (w) { return !w.querySelector(".w"); });
    if (out.length) return out;
    (function walk(n) {
      for (var c = n.firstChild; c;) {
        var nx = c.nextSibling;
        if (c.nodeType === 3) {
          var parts = c.nodeValue.split(/(\s+)/), f = document.createDocumentFragment();
          parts.forEach(function (s) {
            if (!s) return;
            if (/^\s+$/.test(s)) f.appendChild(document.createTextNode(s));
            else { var w = document.createElement("span"); w.className = "kw"; w.textContent = s; f.appendChild(w); out.push(w); }
          });
          n.replaceChild(f, c);
        } else if (c.nodeType === 1 && !/kw|ks2/.test(c.className)) walk(c);
        c = nx;
      }
    })(p);
    return out;
  }
  function eligible(txt) { // مواضع الحروف التي تقبل التطويل بعدها (مع ما تحمله من حركات)
    var r = [], i, L = txt.length;
    for (i = 0; i < L; i++) {
      var ch = txt[i]; if (CONN.indexOf(ch) < 0) continue;
      var j = i + 1; while (j < L && DIA.test(txt[j])) j++;
      if (j >= L) continue;                       // آخر الكلمة
      var nx = txt[j]; if (!/[\u0621-\u064A\u0671-\u06D3]/.test(nx)) continue;
      if (ch === "ل" && /[اأإآ]/.test(nx)) continue; // لا
      if (i === 0 && L > 3 && false) continue;
      r.push([i, j]);
    }
    return r;
  }
  function lineCount(p) { var t = null, n = 0, sig = []; [].forEach.call(p.querySelectorAll(".w,.kw"), function (w) { if (w.querySelector(".w,.kw")) return; var y = Math.round(w.getBoundingClientRect().top); if (y !== t) { t = y; n++; } sig.push(n); }); return sig.join(""); }
  function tune(p, opt) {
    opt = opt || {}; var f = opt.f || 0.85, n0 = lineCount(p); tune1(p, opt, f);
    if (n0 && lineCount(p) !== n0) { untuneWords(p); tune1(p, opt, f * 0.6); if (lineCount(p) !== n0) untuneWords(p); }
  }
  function untuneWords(p) { [].forEach.call(p.querySelectorAll(".ks2"), function (s) { s.removeAttribute("data-k"); }); }
  function tune1(p, opt, f) {
    var words = wrapWords(p); if (words.length < 3) return;
    var cs = getComputedStyle(p);
    var probe = document.createElement("span"); probe.style.cssText = "position:absolute;visibility:hidden;white-space:pre";
    probe.textContent = "\u0640\u0640\u0640\u0640\u0640\u0640\u0640\u0640\u0640\u0640"; p.appendChild(probe);
    var tw = probe.getBoundingClientRect().width / 10;
    probe.textContent = "\u00a0\u00a0\u00a0\u00a0\u00a0\u00a0\u00a0\u00a0\u00a0\u00a0"; var s0 = probe.getBoundingClientRect().width / 10; p.removeChild(probe);
    var W = p.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - (opt.reserve || 0);
    var lines = [], top = null, cur;
    words.forEach(function (w) { var t = Math.round(w.getBoundingClientRect().top); if (t !== top) { top = t; cur = []; lines.push(cur); } cur.push(w); });
    var Wm = 0; // عرض النص الفعلي = أعرض سطر مضبوط (الأسطر غير الأخيرة تملأ الصندوق بالمحاذاة)
    lines.slice(0, -1).forEach(function (ln) { var l = 1e9, r = -1e9; ln.forEach(function (w) { var b = w.getBoundingClientRect(); l = Math.min(l, b.left); r = Math.max(r, b.right); }); Wm = Math.max(Wm, r - l); });
    if (Wm > 0 && lines.length > 1) W = Math.min(W, Wm + 0.5);
    lines.slice(0, -1).forEach(function (ln) {
      if (ln.length < 2) return;
      var sum = 0; ln.forEach(function (w) { sum += w.getBoundingClientRect().width; });
      var gap = (W - sum) / (ln.length - 1), extra = (gap - s0 * 1.08) * (ln.length - 1);
      var n = Math.floor(extra * f / tw); if (n <= 0) return;
      var cand = ln.map(function (w) { return /^[\u0627-\u064A\u064B-\u065F]{0,3}(?:ل|ا)?لله?$|^(?:ال)?لـ?ه$/.test(w.textContent.replace(/[\u064B-\u065F\u0670]/g, "")) && /الله|لله/.test(w.textContent.replace(/[\u064B-\u065F\u0670]/g, "")) ? [] : eligible(w.textContent); });
      var give = ln.map(function () { return 0; }), guard = 0, k = ln.length - 1;
      while (n > 0 && guard++ < 400) { // توزيع دوّار، بحدٍّ أقصى للكلمة
        var did = false;
        for (var q = 0; q < ln.length && n > 0; q++) { var wi = (k + q * 2) % ln.length; if (cand[wi].length && give[wi] < (opt.max || 2)) { give[wi]++; n--; did = true; } k = (k + 3) % ln.length; }
        if (!did) break;
      }
      var top0 = Math.round(ln[0].getBoundingClientRect().top), made = [];
      function put(wi) { // يطبّق تطويل الكلمة wi (أو يحدّث عدده)
        var w = ln[wi], c = cand[wi];
        if (!made[wi]) {
          var txt = w.textContent, pos = c[Math.min(c.length - 1, Math.round(c.length * 0.55))];
          w.textContent = "";
          w.appendChild(document.createTextNode(txt.slice(0, pos[0])));
          var s = document.createElement("span"); s.className = "ks2"; s.textContent = txt.slice(pos[0], pos[1]);
          w.appendChild(s); w.appendChild(document.createTextNode(txt.slice(pos[1]))); made[wi] = s;
        }
        made[wi].setAttribute("data-k", new Array(give[wi] + 1).join("\u0640"));
      }
      function fits() { return ln.every(function (w) { return Math.abs(Math.round(w.getBoundingClientRect().top) - top0) < 3; }); }
      ln.forEach(function (w, wi) { if (give[wi]) put(wi); });
      var tries = 0;
      while (!fits() && tries++ < 30) { // مغلقة الحلقة: نُنقص تطويلًا حتى لا تنتقل كلمة إلى سطر آخر
        var mx = 0; give.forEach(function (g, i) { if (g > give[mx]) mx = i; });
        if (!give[mx]) break; give[mx]--; if (give[mx]) put(mx); else if (made[mx]) made[mx].removeAttribute("data-k");
      }
    });
  }
  function untune(p) {
    [].forEach.call(p.querySelectorAll(".ks2"), function (s) { s.removeAttribute("data-k"); s.classList.remove("ks2"); });
    [].forEach.call(p.querySelectorAll(".kw"), function (w) { while (w.firstChild) p.insertBefore(w.firstChild, w); w.remove(); });
    p.normalize(); p.removeAttribute("data-kt");
  }
  function skip(p) { return p.classList.contains("bayt") || p.closest(".fns,.fn,table,pre,[contenteditable]") || p.textContent.length < 60; }
  function run(root) {
    if (ro) [].forEach.call((root || document).querySelectorAll(".rd"), function (r) { if (!r._ko) { r._ko = 1; ro.observe(r); } });
    var ps = [].slice.call((root || document).querySelectorAll(".rd p")).filter(function (p) { return !p.dataset.kt && !skip(p); });
    (function step() { var t = performance.now(); while (ps.length && performance.now() - t < 12) { var p = ps.shift(); p.dataset.kt = "1"; try { tune(p); } catch (e) {} } if (ps.length) requestAnimationFrame(step); })();
  }
  var ro = window.ResizeObserver ? new ResizeObserver(function (es) { es.forEach(function (e) { var w = Math.round(e.contentRect.width); if (e.target._kw !== undefined && Math.abs(e.target._kw - w) > 0) { e.target._kw = w; clearTimeout(e.target._kt); e.target._kt = setTimeout(function () { [].forEach.call(e.target.querySelectorAll("p[data-kt]"), untune); run(e.target); }, 200); } else e.target._kw = w; }); }) : null;
  function all() { [].forEach.call(document.querySelectorAll(".rd p[data-kt]"), untune); run(); }
  var on = false, tm;
  function enable() {
    if (on) return; on = true;
    var mo = new MutationObserver(function (ml) { if (ml.some(function (m) { return m.addedNodes.length && [].some.call(m.addedNodes, function (n) { return n.nodeType === 1 && !/ks2|kw/.test(n.className || ""); }); })) { clearTimeout(tm); tm = setTimeout(function () { run(); }, 250); } });
    mo.observe(document.body, { childList: true, subtree: true });
    var w0 = innerWidth; addEventListener("resize", function () { if (innerWidth !== w0) { w0 = innerWidth; clearTimeout(tm); tm = setTimeout(all, 300); } });
    if (document.fonts) { if (document.fonts.addEventListener) document.fonts.addEventListener("loadingdone", function () { clearTimeout(tm); tm = setTimeout(all, 120); }); if (document.fonts.ready) document.fonts.ready.then(function () { setTimeout(all, 80); }); }
    run();
  }
  g.kashidaTune = tune; g.kashidaAll = all; g.kashidaEnable = enable;
  var nav = ""; try { nav = performance.getEntriesByType("navigation")[0].name; } catch (e) {} var q = /[?&]kash=1/.test(nav + location.search + location.hash), ls = ""; try { ls = localStorage.getItem("sdslKash"); } catch (e) {}
  if (q) try { localStorage.setItem("sdslKash", "1"); } catch (e) {}
  if (q || ls === "1") { if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", enable); else enable(); }
})(window);
