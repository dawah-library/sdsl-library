/* «أين أذهب؟» — زر عائم للزوار يفتح لوحة بحث سريعة عن أي مكان متاح فتحه في الموقع (قسم، كتاب، مؤلف، مقال، فتوى)
   ولو نُسي اسمه أو كُتب بإملاء قريب. وزر إدارة منفصل لا يظهر إلا للمشرف الموثق: فهرسه (الصفحات الإدارية والمخفي) لا يوجد في أي ملف عام،
   يُجلب من /api/r2put?adx=1 الذي يتحقق من الدور في الخادم (401 لغير المشرف). فحص الدور في الواجهة تجميلي فقط.
   الفهرس العام مبني على بيانات الموقع نفسها: SMAP.GROUPS (الأقسام العامة) والكتب غير المخفية دائمًا ولو كان الزائر مشرفًا. */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var norm = function (s) {
    return String(s || "").replace(/[\u064B-\u065F\u0670\u0640\u06D6-\u06ED]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
      .replace(/ؤ/g, "و").replace(/ئ/g, "ي").replace(/[^\u0621-\u064A0-9a-z\s]/gi, " ").replace(/\s+/g, " ").trim().toLowerCase().replace(/(^| )ال(?=\S{3,})/g, "$1");
  };
  var AR = "٠١٢٣٤٥٦٧٨٩";
  var toEn = function (s) { return String(s).replace(/[٠-٩]/g, function (d) { return AR.indexOf(d); }); };
  var lev = function (a, b, mx) {
    if (Math.abs(a.length - b.length) > mx) return mx + 1;
    var p = [], i, j, c, t, m;
    for (j = 0; j <= b.length; j++) p[j] = j;
    for (i = 1; i <= a.length; i++) {
      var cur = [i]; m = i;
      for (j = 1; j <= b.length; j++) { c = a[i - 1] === b[j - 1] ? 0 : 1; t = Math.min(p[j] + 1, cur[j - 1] + 1, p[j - 1] + c); cur[j] = t; if (t < m) m = t; }
      if (m > mx) return mx + 1; p = cur;
    }
    return p[b.length];
  };
  // أسماء بديلة شائعة لمن نسي اسم القسم: تُضاف إلى الكلمات المفتاحية لا إلى العنوان
  var ALIAS = {
    "library?c=dawah": "كتب مشايخ الدعوه حزب النور برهامي", "library?c=turath": "تراث كتب قديمه علماء امهات الكتب",
    "search": "بحث ابحث نصوص كلمه", "ask": "اسال مساعد ذكاء اصطناعي سؤال", "fatawa": "فتوى فتاوي استفتاء حكم", "hadith": "حديث احاديث شرح السنه صحيح",
    "mushaf": "قران مصحف تفسير ايه", "quizzes": "اختبار امتحان اسئله", "paths": "مسار خطه دراسه منهج طلب العلم", "hifz": "حفظ متون مراجعه",
    "radio": "راديو صوت استماع", "videos/feed": "فيديو مرئيات مرئي مقاطع", "posts": "منشورات اخبار", "articles": "مقال مقالات", "tafrighat": "تفريغ دروس محاضره",
    "account": "حسابي دخول تسجيل ملفي", "contact": "تواصل اتصال راسلنا", "about": "عن المكتبه من نحن", "sitemap": "خريطه الموقع فهرس كل الاقسام"
  };
  var KIND = { sec: "قسم", book: "كتاب", auth: "مؤلف", art: "مقال", fat: "فتوى", adm: "إدارة", hid: "مخفي" };
  var IDX = null, IDXKEY = "", ADM = null, mode = "pub";

  function safe(f, d) { try { return f(); } catch (e) { return d; } }
  function build() {
    var out = [], seen = {};
    var add = function (k, t, h, hint, kw, w) {
      if (!t || !h || seen[k + h] || seen[k + "|" + norm(t)]) return; seen[k + h] = 1; seen[k + "|" + norm(t)] = 1;
      out.push({ k: k, t: t, h: h, hint: hint || "", n: norm(t), nk: norm((hint || "") + " " + (kw || "")), w: w || 0 });
    };
    var smap = typeof SMAP !== "undefined" ? SMAP : null;
    if (smap && smap.GROUPS) {
      smap.GROUPS.forEach(function (g) { (g.p || []).forEach(function (p) { add("sec", p[1], "#/" + p[0], p[2], (ALIAS[p[0]] || "") + " " + (g.t || ""), 3); }); });
    }
    [["#/", "الرئيسية", "الصفحة الأولى"], ["#/library?c=dawah", "مكتبة الدعوة السلفية", ""], ["#/library?c=turath", "التراث والمراجع", ""], ["#/ask", "اسأل المكتبة", ""], ["#/search", "البحث المتقدم", ""], ["#/account", "حسابي", ""], ["#/contact", "تواصل معنا", ""], ["#/about", "عن المكتبة", ""], ["#/sitemap", "خريطة الموقع", "كل الأقسام في صفحة واحدة"]]
      .forEach(function (x) { add("sec", x[1], x[0], x[2], ALIAS[x[0].slice(2)] || "", 3); });
    var books = safe(function () { return BOOKS(); }, []) || [];
    var vis = {};
    var an = {}; (safe(function () { return CAT.authors; }, []) || []).forEach(function (a) { an[a.id] = a.name; });
    books.forEach(function (b) {
      if (!b || b.hidden || b.demo) return; // المخفي لا يدخل الفهرس العام أبدًا
      if (safe(function () { return typeof VOL2 === "function" && VOL2(b); }, false)) return;
      add("book", b.setTitle || b.title, "#/book/" + b.id, an[b.authorId] || "", "", 1);
      if (b.authorId) vis[b.authorId] = (vis[b.authorId] || 0) + 1;
    });
    Object.keys(vis).forEach(function (id) { add("auth", an[id], "#/author/" + id, vis[id] + " كتابًا", "", 2); });
    safe(function () { return ARTS(); }, []).forEach(function (a) { if (a && !a.hidden && !a.demo) add("art", a.title, "#/book/" + a.id, a.authorName || "", "", 0); });
    safe(function () { return FATWAS(); }, []).forEach(function (f) { if (f && !f.hidden) add("fat", f.title || f.q, "#/fatawa/" + f.id, "", "", 0); });
    return out;
  }
  function index() {
    var key = (safe(function () { return BOOKS().length; }, 0)) + "|" + (typeof SMAP !== "undefined" ? 1 : 0);
    if (!IDX || key !== IDXKEY) { IDX = build(); IDXKEY = key; }
    return mode === "adm" && ADM ? IDX.concat(ADM) : IDX;
  }
  function score(it, toks) {
    var s = 0, words = null;
    for (var i = 0; i < toks.length; i++) {
      var q = toks[i], v = 0;
      if (it.n === q) v = 100;
      else if (it.n.indexOf(q) === 0) v = 70;
      else if ((" " + it.n).indexOf(" " + q) >= 0) v = 55;
      else if (it.n.indexOf(q) >= 0) v = 38;
      else if ((" " + it.nk + " ").indexOf(" " + q + " ") >= 0) v = 62;
      else if (it.nk.indexOf(q) >= 0) v = 28;
      else if (q.length >= 3) {
        if (!words) words = (it.n + " " + it.nk).split(" ");
        var mx = q.length >= 7 ? 2 : 1, best = 9; if (q.length === 3) mx = 1;
        for (var j = 0; j < words.length; j++) { var w = words[j]; if (w.length < 3 || (q.length === 3 && w.length !== 3)) continue; var d = lev(q, w.length > q.length + 1 ? w.slice(0, q.length) : w, mx); if (d < best) best = d; if (best === 0) break; }
        if (best <= mx) v = 20 - best * 5;
      }
      if (!v) return 0; s += v;
    }
    return s + it.w * 12;
  }
  function search(q) {
    var tt = norm(toEn(q)); if (!tt) return [];
    var toks = tt.split(" ").filter(function (x) { return x.length > 0; });
    var res = [];
    index().forEach(function (it) { var s = score(it, toks); if (s > 0) res.push([s, it]); });
    res.sort(function (a, b) { return b[0] - a[0]; });
    if (res.length && res[0][0] >= 60) res = res.filter(function (x) { return x[0] >= 40; }); // لا نخلط التقريبي بالمطابق
    return res.slice(0, 40).map(function (x) { return x[1]; });
  }

  var root, inp, list, sel = 0, cur = [], fab, afab;
  function recents() { return safe(function () { return JSON.parse(localStorage.getItem("sdsl-goto") || "[]"); }, []); }
  function saveRecent(it) { var r = recents().filter(function (x) { return x.h !== it.h; }); r.unshift({ k: it.k, t: it.t, h: it.h, hint: it.hint }); safe(function () { localStorage.setItem("sdsl-goto", JSON.stringify(r.slice(0, 6))); }); }
  function row(it, i) { return '<li role="option" id="gt-o' + i + '" data-i="' + i + '" class="' + (i === sel ? "on" : "") + '" aria-selected="' + (i === sel) + '"><span class="gk gk-' + it.k + '">' + KIND[it.k] + '</span><span class="gt"><b>' + esc(it.t) + '</b>' + (it.hint ? '<small>' + esc(it.hint) + "</small>" : "") + "</span></li>"; }
  function show(items, head) {
    cur = items; sel = 0;
    list.innerHTML = (head ? '<li class="gh" role="presentation">' + esc(head) + "</li>" : "") + (items.length ? items.map(row).join("") : '<li class="ge" role="presentation">لا نتيجة مطابقة. جرّب كلمة أقصر أو اسم المؤلف.</li>');
    inp.setAttribute("aria-activedescendant", items.length ? "gt-o0" : "");
  }
  function sections() { return index().filter(function (x) { return x.k === "sec" || x.k === "adm"; }).slice(0, mode === "adm" ? 60 : 14); }
  function refresh() {
    var q = inp.value;
    if (!norm(q)) { var r = recents(); show(r.length ? r : sections(), r.length ? "آخر ما فتحته" : "الأقسام"); if (r.length) { cur = r; } return; }
    show(search(q));
  }
  function move(d) { if (!cur.length) return; sel = (sel + d + cur.length) % cur.length; Array.prototype.forEach.call(list.querySelectorAll("li[data-i]"), function (li) { var on = +li.dataset.i === sel; li.classList.toggle("on", on); li.setAttribute("aria-selected", on); if (on) { li.scrollIntoView({ block: "nearest" }); inp.setAttribute("aria-activedescendant", li.id); } }); }
  function go(it) { if (!it) return; saveRecent(it); close(); if (location.hash === it.h) dispatchEvent(new HashChangeEvent("hashchange")); else location.hash = it.h; }
  function ensure() {
    if (root) return;
    root = document.createElement("div"); root.id = "gopal"; root.hidden = true;
    root.innerHTML = '<div class="gob" data-x="1"></div><div class="gop" role="dialog" aria-modal="true" aria-label="أين أذهب؟"><div class="goh"><input id="gtq" type="search" autocomplete="off" enterkeyhint="go" placeholder="اكتب أي كلمة: قسم، كتاب، مؤلف…" aria-label="ابحث عن مكان في الموقع" role="combobox" aria-expanded="true" aria-controls="gtl"><button type="button" data-x="1" class="gox" aria-label="إغلاق">×</button></div><ul id="gtl" role="listbox"></ul><div class="gof"><span id="gtmode"></span><kbd>Esc</kbd> للإغلاق</div></div>';
    document.body.appendChild(root); inp = $("#gtq", root); list = $("#gtl", root);
    root.addEventListener("click", function (e) { if (e.target.closest("[data-x]")) return close(); var li = e.target.closest("li[data-i]"); if (li) go(cur[+li.dataset.i]); });
    inp.addEventListener("input", refresh);
    inp.addEventListener("keydown", function (e) { if (e.key === "ArrowDown") { e.preventDefault(); move(1); } else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); } else if (e.key === "Enter") { e.preventDefault(); go(cur[sel]); } });
  }
  var lastFocus = null;
  function open(m) {
    mode = m || "pub"; ensure(); lastFocus = document.activeElement;
    $("#gtmode", root).textContent = mode === "adm" ? "وضع الإدارة: يشمل الصفحات الإدارية والمخفي" : "";
    root.classList.toggle("adm", mode === "adm"); root.hidden = false; document.documentElement.classList.add("gt-open"); inp.value = ""; refresh(); setTimeout(function () { inp.focus(); }, 30);
  }
  function close() { if (!root) return; root.hidden = true; document.documentElement.classList.remove("gt-open"); if (lastFocus && lastFocus.focus) safe(function () { lastFocus.focus(); }); }
  function staffRole() { return safe(function () { return typeof Cloud !== "undefined" && /^(admin|editor)$/.test(Cloud.role || ""); }, false); }
  async function openAdm() {
    ensure(); mode = "adm";
    if (!ADM) {
      try {
        var r = await fetch("/api/r2put?adx=1", { headers: { Authorization: "Bearer " + (safe(function () { return Auth.token; }, "") || "") } });
        if (r.status === 401) { afab.hidden = true; return; }
        var j = await r.json();
        ADM = (j.items || []).map(function (x) { return { k: x.hid ? "hid" : "adm", t: x.t, h: x.h, hint: x.hint || "", n: norm(x.t), nk: norm((x.hint || "") + " " + (x.kw || "")), w: 4 }; });
      } catch (e) { ADM = null; return; }
    }
    open("adm");
  }
  function mk(id, cls, label, svg, fn) { var b = document.createElement("button"); b.id = id; b.type = "button"; b.className = cls; b.setAttribute("aria-label", label); b.title = label; b.innerHTML = svg; b.addEventListener("click", fn); document.body.appendChild(b); return b; }
  var ICO = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/><path d="M8.5 11h5M11 8.5v5" opacity=".0"/></svg>';
  var ICA = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z"/><path d="M9 12l2 2 4-4"/></svg>';
  function syncAdm() { if (afab) afab.hidden = !staffRole(); }
  function init() {
    if (document.getElementById("gofab")) return;
    fab = mk("gofab", "gofab", "أين أذهب؟ ابحث عن أي مكان في الموقع", ICO, function () { open("pub"); });
    afab = mk("goadm", "gofab gadm", "بحث الإدارة: كل صفحة وقسم وركن", ICA, openAdm); afab.hidden = true;
    syncAdm(); setInterval(syncAdm, 2000);
    // لا يحجب المحتوى: يختفي أثناء التمرير ويعود بعد توقفه، وهو خافت حتى يُلمس (طلب المالك 79168542)
    var st = null, bd = document.body;
    function quiet() { bd.classList.add("gq"); clearTimeout(st); st = setTimeout(function () { bd.classList.remove("gq"); }, 1400); }
    addEventListener("scroll", quiet, { passive: true, capture: true }); addEventListener("touchmove", quiet, { passive: true });
    addEventListener("keydown", function (e) {
      if ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K")) { e.preventDefault(); root && !root.hidden ? close() : open("pub"); }
      else if (e.key === "Escape" && root && !root.hidden) close();
    });
    if (!window.SMAP && !document.querySelector('script[src^="sitemap.js"]')) { /* يُحمَّل عند أول فتح إن لم يكن محمّلًا */ var o = open; open = function (m) { if (typeof SMAP === "undefined") { var s = document.createElement("script"); s.src = "sitemap.js"; s.onload = function () { IDX = null; }; document.head.appendChild(s); } open = o; o(m); }; }
  }
  if (document.body) init(); else addEventListener("DOMContentLoaded", init);
})();
