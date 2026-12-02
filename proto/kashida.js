/* ضبط الكشيدة للمحاذاة من الجهتين (نموذج أولي): يوسّع حروفًا في كلمات كل سطر بدل تمدد المسافات بين الكلمات.
   لا يغيّر النص المخزَّن: التطويل يُرسم بـ::after فلا يدخل في البحث ولا النسخ. */
(function (g) {
  var CONN = "بتثجحخسشصضطظعغفقكلمنهيئ", DIA = /[\u064B-\u065F\u0670\u06D6-\u06ED]/;
  function wrapWords(p) {
    var out = [];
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
  function tune(p, opt) {
    opt = opt || {};
    var words = wrapWords(p); if (words.length < 3) return;
    var cs = getComputedStyle(p);
    var probe = document.createElement("span"); probe.style.cssText = "position:absolute;visibility:hidden;white-space:pre";
    probe.textContent = "\u0640\u0640\u0640\u0640\u0640\u0640\u0640\u0640\u0640\u0640"; p.appendChild(probe);
    var tw = probe.getBoundingClientRect().width / 10;
    probe.textContent = "ب ب"; var b2 = probe.getBoundingClientRect().width; probe.textContent = "بب"; var s0 = b2 - probe.getBoundingClientRect().width; p.removeChild(probe);
    var W = p.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - (opt.reserve || 0);
    var lines = [], top = null, cur;
    words.forEach(function (w) { var t = Math.round(w.getBoundingClientRect().top); if (t !== top) { top = t; cur = []; lines.push(cur); } cur.push(w); });
    lines.slice(0, -1).forEach(function (ln) {
      if (ln.length < 2) return;
      var sum = 0; ln.forEach(function (w) { sum += w.getBoundingClientRect().width; });
      var gap = (W - sum) / (ln.length - 1), extra = (gap - s0 * 1.08) * (ln.length - 1);
      var n = Math.floor(extra / tw); if (n <= 0) return;
      var cand = ln.map(function (w) { return eligible(w.textContent); });
      var give = ln.map(function () { return 0; }), guard = 0, k = ln.length - 1;
      while (n > 0 && guard++ < 400) { // توزيع دوّار، بحدٍّ أقصى للكلمة
        var did = false;
        for (var q = 0; q < ln.length && n > 0; q++) { var wi = (k + q * 2) % ln.length; if (cand[wi].length && give[wi] < (opt.max || 4)) { give[wi]++; n--; did = true; } k = (k + 3) % ln.length; }
        if (!did) break;
      }
      ln.forEach(function (w, wi) {
        if (!give[wi]) return;
        var txt = w.textContent, c = cand[wi], pos = c[Math.min(c.length - 1, Math.max(0, Math.round(c.length * 0.55) - (c.length > 2 ? 0 : 0)))];
        w.textContent = "";
        w.appendChild(document.createTextNode(txt.slice(0, pos[0])));
        var s = document.createElement("span"); s.className = "ks2"; s.textContent = txt.slice(pos[0], pos[1]);
        s.setAttribute("data-k", new Array(give[wi] + 1).join("\u0640")); w.appendChild(s);
        w.appendChild(document.createTextNode(txt.slice(pos[1])));
      });
    });
  }
  g.kashidaTune = tune;
})(window);
