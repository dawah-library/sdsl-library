/* backnav.js — زر رجوع ثابت في كل صفحة داخلية (مكتبة الدعوة السلفية)
   يُحمَّل بعد app.js. لا يعدّل app.js على القرص؛ يصلح سلوك NAV في وقت التشغيل.
   1) يُصلح NAV.parent() ليعيد الأب المنطقي لكل مسار داخلي (كان يُرجع الرئيسية لمعظمها).
   2) يضيف زرًا عائمًا يظهر حين يختفي زر الترويسة (عند التمرير في وضع القراءة أو في وضع القراءة الكاملة).
*/
(function () {
  "use strict";
  if (window.__backnavInstalled) return;
  window.__backnavInstalled = true;

  var MAP = {
    author: "#/authors", tarjama: "#/tarajim", post: "#/posts",
    member: "#/community", topic: "#/library",
    kurrasa: "#/kurrasat", kurrasat: "#/kurrasat",
    hadith: "#/hadith", article: "#/articles", fatwa: "#/fatawa",
    bayan: "#/bayanat", release: "#/releases", khutba: "#/khutab",
    qabas: "#/qabasat", sharh: "#/tafrighat", majalla: "#/majalla",
    mawsua: "#/mawsua", tala: "#/tala", group: "#/groups"
  };

  function parentOf() {
    var p = [];
    try { p = (parse().p || []); } catch (e) { p = []; }
    var o = p[0];
    try {
      var r = (o === "book" && typeof B === "function") ? B(p[1]) : null;
      if (r) {
        if (isArt(r)) {
          return kindOf(r) === "fatwa" ? "#/fatawa" : (kindOf(r) === "statement" ? "#/bayanat" : "#/articles");
        }
        return "#/library?c=" + bc(r);
      }
    } catch (e) {}
    if (p.length <= 1) return "#/";
    return MAP[o] || ("#/" + p.slice(0, -1).join("/"));
  }

  try {
    if (typeof NAV !== "undefined" && NAV && typeof NAV.parent === "function" && !NAV.__bnPatched) {
      NAV.parent = function () { return parentOf(); };
      NAV.__bnPatched = 1;
    }
  } catch (e) {}

  function isInner() {
    try { return ((parse().p || []).length > 0); } catch (e) { return false; }
  }

  function headerBackVisible() {
    var b = document.getElementById("backbtn");
    if (!b) return false;
    var cs;
    try { cs = getComputedStyle(b); } catch (e) { return false; }
    if (cs.display === "none" || cs.visibility === "hidden" || +cs.opacity === 0) return false;
    var r = b.getBoundingClientRect();
    return r.height > 8 && r.bottom > 6 && r.top < (window.innerHeight - 6);
  }

  function overlayOpen() {
    var s = document.getElementById("sheet");
    if (s && !s.hidden) return true;
    var d = document.getElementById("dlg");
    if (d && d.open) return true;
    return false;
  }

  var el = null;

  function build() {
    var st = document.createElement("style");
    st.textContent =
      "#bnBack{position:fixed;inset-inline-end:12px;bottom:76px;z-index:55;" +
      "width:46px;height:46px;border-radius:50%;display:none;align-items:center;justify-content:center;" +
      "padding:0;cursor:pointer;border:1px solid rgba(0,0,0,.14);background:rgba(255,253,248,.96);" +
      "color:#0f5c4d;box-shadow:0 2px 12px rgba(0,0,0,.18);-webkit-tap-highlight-color:transparent}" +
      "#bnBack:active{transform:scale(.94)}" +
      "#bnBack:focus-visible{outline:2px solid #0f5c4d;outline-offset:2px}" +
      "body.dark #bnBack,html.dark #bnBack{background:rgba(32,34,36,.95);color:#e8e2d4;border-color:rgba(255,255,255,.18)}" +
      "@media print{#bnBack{display:none!important}}";
    document.head.appendChild(st);

    var b = document.createElement("button");
    b.id = "bnBack";
    b.type = "button";
    b.setAttribute("aria-label", "رجوع");
    b.title = "رجوع";
    b.innerHTML =
      '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" ' +
      'stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M9 5l7 7-7 7"></path></svg>';
    b.addEventListener("click", function (ev) {
      ev.preventDefault();
      try {
        if (typeof NAV !== "undefined" && NAV && typeof NAV.back === "function") { NAV.back(); return; }
      } catch (e) {}
      var p = parentOf();
      if (p && p !== "#/") { location.hash = p; } else { location.assign("/"); }
    });
    document.body.appendChild(b);
    return b;
  }

  function sync() {
    if (!el) return;
    try {
      if (typeof NAV !== "undefined" && NAV && typeof NAV.ui === "function") NAV.ui();
    } catch (e) {}
    var show = isInner() && !headerBackVisible() && !overlayOpen();
    el.style.display = show ? "flex" : "none";
    if (show) {
      var rb = document.getElementById("rbar");
      var off = (rb && rb.offsetHeight > 10 && getComputedStyle(rb).position === "fixed")
        ? rb.offsetHeight + 14 : 18;
      el.style.bottom = off + "px";
    }
  }

  var tick = 0;
  function soon() {
    if (tick) return;
    tick = 1;
    requestAnimationFrame(function () { tick = 0; sync(); });
  }

  function boot() {
    el = build();
    sync();
    window.addEventListener("scroll", soon, { passive: true });
    window.addEventListener("resize", soon);
    window.addEventListener("hashchange", function () { setTimeout(sync, 80); });
    window.addEventListener("popstate", function () { setTimeout(sync, 80); });
    try {
      new MutationObserver(soon).observe(document.body, { attributes: true, attributeFilter: ["class"] });
    } catch (e) {}
    try {
      new MutationObserver(soon).observe(document.body, { childList: true, subtree: false });
    } catch (e) {}
    setInterval(sync, 2500);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
