/* الشريط الجانبي للأقسام (بدل صف الروابط أعلى الصفحة): ثابت على الشاشات العريضة، ودرج منزلق على الجوال من زر ☰ أو «الأقسام».
   لكل قسم أيقونة Lucide (icons.js)، مع بحث سريع في الأقسام، وتمييز القسم الحالي، وطيّ المجموعات. وتُزيَّن بطاقات الرئيسية بالأيقونات نفسها. */
const SIDE = (() => {
  const G = [
    ["المكتبة", [["#/", "الرئيسية", "house"], ["#/start", "ابدأ من هنا", "compass"], ["#/hub/wahy", "الوحي: الكتاب والسنة", "book-marked"], ["#/hub/dawah", "قسم مكتبة الدعوة السلفية", "library"], ["#/hub/aam", "المكتبة العامة والخدمات العلمية", "landmark"], ["#/mawsua", "موسوعات الموقع", "book-marked"], ["#/ithra", "المصادر الإثرائية", "sparkles"], ["#/releases", "جديد الإصدارات", "badge-plus"]]],
    ["المحتوى العلمي", [["#/khutab", "خطب الجمعة", "megaphone"], ["#/articles", "المقالات", "file-text"], ["#/fatawa", "الفتاوى", "message-circle-question"], ["#/shubuhat", "شبهات وردود (تجريبي)", "scale"], ["#/bayanat", "بيانات الدعوة", "megaphone"], ["#/posts", "منشورات المشايخ", "rss"], ["#/furqan", "قضايا الفرقان", "scale"], ["#/tafrighat", "التفريغات والشروح", "mic"], ["#/videos", "مكتبة المرئيات", "clapperboard"], ["#/majalla", "مجلة المكتبة", "newspaper"]]],
    ["العلماء والأعلام", [["#/authors", "المؤلفون", "users"], ["#/tarajim", "التراجم والأعلام", "user-round"], ["#/timeline", "الخط الزمني", "history"]]],
    ["الطلائع (للأجيال الواعدة)", [["#/talaea", "الطلائع (للأجيال الواعدة)", "baby"]]],
    ["الدراسة والأدوات", [["#/dirasa", "كل أدوات الدراسة وتحميلها", "graduation-cap"], ["#/madarasa", "مجلس المدارسة: الكتاب بابًا بابًا", "book-open-text"], ["", "ابحث واسأل"], ["#/search", "البحث المتقدم", "search"], ["#/ask", "اسأل المكتبة", "bot"], ["#/naql", "الناقل الموثّق (نصوص بالصفحة)", "quote"], ["#/fihris", "الفهرس العام (آيات وأحاديث وأعلام)", "list"], ["#/qa", "سؤال وجواب", "messages-square"], ["#/lexicon", "معجم المصطلحات", "book-a"], ["", "افهم ولخّص"], ["#/kurrasat", "كراسات المكتبة", "notebook-pen"], ["#/tashjir", "تشجير الكتب", "network"], ["#/summary", "اختصار الكتب", "list-collapse"], ["#/compare", "قارن بين كتابين", "columns-2"], ["#/qabasat", "قبسات", "quote"], ["", "اختبر واحفظ وتدرّج"], ["#/quizzes", "اختبارات الكتب", "clipboard-check"], ["#/hifz", "حفظ المتون", "refresh-ccw"], ["#/paths", "المسارات العلمية", "route"], ["#/arabic", "العربية لغير الناطقين", "languages"], ["", "حرّر وأخرج"], ["#/tahrir", "التنسيق وإعادة الصياغة", "pen-line"], ["#/saff", "صف التفريغ للطباعة", "printer"]]],
    ["استمع وشاهد", [["#/audio", "صوتيات المكتبة", "headphones"], ["#/radio", "راديو المكتبة", "radio"], ["#/video", "مراجعات الكتب بالفيديو", "clapperboard"]]],
    ["القراءة معًا", [["#/groups", "القراءة الجماعية", "users-round"], ["#/challenges", "تحدي القراءة", "trophy"], ["#/stats", "إحصاءات المكتبة", "chart-bar"], ["#/community", "مجتمع المكتبة", "users"]]],
    ["حسابي", [["#/account", "حسابي «مكتبتي»", "circle-user"], ["#/favs", "المفضلة", "heart"], ["#/offline", "المكتبة دون إنترنت والتطبيق", "download"]]],
    ["عن المكتبة", [["#/about", "من نحن", "info"], ["#/dawah", "التعريف بالدعوة", "flag"], ["#/history", "تاريخ الدعوة", "scroll-text"], ["#/standards", "معايير التحرير", "ruler"], ["#/praise", "قالوا عن الموقع", "heart"], ["#/contact", "تواصل معنا", "mail"], ["#/support", "ادعم الموقع", "heart"]]],
  ];
  const ADM = [["#/admin", "الإدارة", "settings"], ["#/uploads", "ركن الرفع", "notebook-pen"], ["#/murihat", "مرئيات المكتبة (قيد التجهيز)", "clapperboard"], ["#/brain", "العقل المتعلّم للمساعد", "sparkles"], ["#/experts", "خبراء المكتبة ووكلاؤها (أداة داخلية)", "users"], ["#/videos/studio", "استوديو الموقع", "clapperboard"], ["#/myteams", "أقسامي (فرق الأقسام)", "users-round"], ["#/perms", "صلاحيات التفويض", "key-round"], ["#/fbin", "جلب منشورات فيسبوك", "download"], ["#/dev", "المساعد التقني", "bot"], ["#/ops", "لوحة التشغيل", "activity"], ["#/proof", "تدقيق الكتب النصية", "pen-line"], ["#/sitestudy", "دراسة الموقع ومقارنته", "chart-bar"], ["#/story", "قصة الموقع (السجل التاريخي)", "scroll-text"]];
  // التكرار حُذف (طلب المدير): «مكتبة الدعوة السلفية» و«المكتبة العامة» داخل بوابتي القسمين؛ وتبقى أيقونة #/library لبطاقات الرئيسية
  const MAP = { "#/library": "book-open", "#/mushaf": "book-marked", "#/hadith": "scroll" };
  // أيقونات مرسومة (الدفعة هـ) لبطاقات الرئيسية والأغلفة الكبيرة فقط (توجيه المالك 50040879: بنود الدرج والقوائم الصغيرة أيقونات خطية واضحة المعنى بلون الهوية)
  const AICON = { "#/fatawa": "fatawa", "#/mawsua": "mawsua", "#/khutab": "khutab", "#/articles": "articles", "#/releases": "releases", "#/majalla": "majalla", "#/posts": "sheikhs", "#/radio": "radio", "#/quizzes": "quizzes", "#/summary": "summary" }; G.forEach(([, l]) => l.filter(x => x[0]).forEach(([h, , i]) => MAP[h.split("?")[0]] = MAP[h.split("?")[0]] || i));
  const fold = () => { try { return JSON.parse(localStorage.getItem("side_fold") || "{}"); } catch (e) { return {}; } };
  function render() {
    let el = $("#side"); const adm = isAdmin() || (Cloud.perms || []).length, F = fold();
    if (!el) { el = document.createElement("aside"); el.id = "side"; el.setAttribute("aria-label", "أقسام المكتبة"); document.body.appendChild(el);
      const bg = document.createElement("div"); bg.id = "sidebg"; bg.hidden = true; bg.onclick = close; document.body.appendChild(bg); }
    const groups = G.concat(adm ? [["الإدارة", ADM.filter(x => isAdmin() || x[0] === "#/admin" || (x[0] === "#/uploads" && (Cloud.staff() || can("upload") || can("tafrigh_upload"))) || (x[0] === "#/myteams" && typeof SECTEAMS !== "undefined" && SECTEAMS.teamsOf(Cloud.perms || []).length) || (x[0] === "#/proof" && can("edit")) || (x[0] === "#/sitestudy" && can("site_study")) || (x[0] === "#/videos/studio" && (Cloud.staff() || can("video") || can("tala"))))]] : []);
    el.innerHTML = `<div class="sdh"><b>الأقسام</b><button class="sdx" data-act="sdclose" aria-label="إغلاق">${ic("x", 18)}</button></div><input id="sdq" type="search" placeholder="ابحث عن قسم" aria-label="ابحث عن قسم" autocomplete="off">
      ${groups.map(([g, l], k) => `<section class="sdg${F[k] ? " fold" : ""}" data-k="${k}"><button class="sdgt" data-act="sdfold">${esc(g)}</button>${l.map(([h, t, i]) => !h ? `<p class="sdsub">${esc(t)}</p>` : `<a href="${h}" data-t="${esc(norm(t))}"><i class="sdic" aria-hidden="true">${ic(i, 18)}</i><span>${esc(t)}</span></a>`).join("")}</section>`).join("")}
      <div class="sdf"><button data-act="skin">${ic("palette", 16)} قالب الواجهة</button><button data-act="gdshow">${ic("compass", 16)} دليل الموقع</button><button data-act="theme">◐ ليلي / نهاري</button><button data-act="uilang" data-noi18n>${(typeof S!=="undefined"&&S.ui==="en")?"ع":"إنجليزي"}</button><button data-act="pwainst" id="sdinst" hidden>${ic("download", 16)} ثبّت التطبيق</button><button data-act="shareSite">${ic("rss", 16)} مشاركة المكتبة</button><a class="sdfa" href="#/favs">${ic("heart", 16)} المفضلة</a></div>`;
    $("#sdq").oninput = e => { const w = norm(e.target.value).trim(); el.querySelectorAll("a[data-t]").forEach(a => a.hidden = !!w && !a.dataset.t.includes(w)); el.querySelectorAll(".sdg").forEach(s => { s.classList.toggle("q", !!w); }); };
    soon(); mark(); if (BK) book(BK.b, BK.p);
  }
  /* فهرس الكتاب المفتوح في الشريط نفسه على الشاشات العريضة (٣٠ ديسمبر ٢٠٢٦): القارئ يرى موضعه من الكتاب بدل قائمة الأقسام،
     وزر «الأقسام» يعيد القائمة، ويُحفظ اختياره على جهازه. ولا يتغير شيء على الجوال. */
  let BK = null;
  const tocOn = () => { try { return localStorage.getItem("side_toc") !== "0"; } catch (e) { return true; } };
  function book(b, p) { const el = $("#side"); BK = b && b.toc && b.toc.length > 1 ? { b, p } : null; if (!el) return; let bx = $("#sdbk");
    if (!BK) { if (bx) bx.remove(); el.classList.remove("bktoc"); return; }
    if (!bx || bx.dataset.id !== b.id || !bx.isConnected) { if (bx) bx.remove(); el.insertAdjacentHTML("afterbegin", `<div id="sdbk" data-id="${esc(b.id)}"><div class="sdseg" role="group" aria-label="محتوى الشريط"><button type="button" data-sdv="1">فهرس الكتاب</button><button type="button" data-sdv="0">الأقسام</button></div><nav class="sdtoc" aria-label="فهرس الكتاب"><b>${esc(toAr(b.setTitle || b.title))}</b>${b.toc.map(x => `<a href="#/book/${b.id}/${x.p}" data-p="${x.p}"${x.l === 2 ? ' class="l2"' : ""}>${esc(x.t)}</a>`).join("")}</nav></div>`); bx = $("#sdbk");
      bx.querySelectorAll("[data-sdv]").forEach(k => k.onclick = () => { try { localStorage.setItem("side_toc", k.dataset.sdv); } catch (e) { } show(); if (k.dataset.sdv === "1" && BK) here(BK.p); }); }
    show(); here(p); }
  function show() { const el = $("#side"), on = tocOn(); el.classList.toggle("bktoc", on); el.querySelectorAll("[data-sdv]").forEach(k => k.setAttribute("aria-pressed", String((k.dataset.sdv === "1") === on))); }
  function here(p) { let c = null; const as = document.querySelectorAll("#sdbk .sdtoc a"); as.forEach(a => { a.classList.remove("on"); a.removeAttribute("aria-current"); if (+a.dataset.p <= p) c = a; }); if (!c) return; c.classList.add("on"); c.setAttribute("aria-current", "true");
    const el = $("#side"); if (el.classList.contains("bktoc")) { const r = c.getBoundingClientRect(), s = el.getBoundingClientRect(); if (r.top < s.top + 90 || r.bottom > s.bottom - 40) el.scrollTop += r.top - s.top - s.height / 3; } }
  // «ادعم الموقع»: معتّم لغير المدير حتى تفتحه الإدارة من «الإدارة ← دعم الموقع»؛ والنقر عليه يعرض رسالة «قريبًا» بدل الصفحة
  function soon() { const a = document.querySelector('#side a[href="#/support"]'); if (!a) return; const apply = () => { const ok = (typeof isAdmin === "function" && isAdmin()) || window.__supOpen; a.classList.toggle("sdsoon", !ok); a.title = ok ? "" : "قريبًا"; };
    apply(); if (window.__supOpen === undefined) fetch("data/support.json", { cache: "no-cache" }).then(r => r.json()).then(d => { window.__supOpen = !!d.open; apply(); }).catch(() => { window.__supOpen = false; }); }
  // إغلاق القائمة تلقائيًّا عند اختيار أي بند منها (التنقل بالمسارات pushState لا يطلق hashchange)
  document.addEventListener("click", e => { const a = e.target.closest && e.target.closest('#side a[href]'); if (a && !wide()) close(); }, true);
  document.addEventListener("click", e => { const a = e.target.closest && e.target.closest('#side a[href="#/support"]'); if (a && a.classList.contains("sdsoon")) { e.preventDefault(); e.stopPropagation(); if (typeof toast === "function") toast("🤲 ركن «ادعم الموقع» قريبًا بإذن الله"); } }, true);
  function mark() { const el = $("#side"); if (!el) return; const h = (location.hash && location.hash !== "#") ? location.hash : (location.pathname.length > 1 ? "#" + location.pathname : "#/"), p = h.split("?")[0];
    el.querySelectorAll("a[href]").forEach(a => { if (a.closest("#sdbk")) return; const ah = a.getAttribute("href"); a.classList.toggle("on", ah === h || (ah.split("?")[0] === p && p !== "#/" && !(ah.includes("?") && !h.includes(ah.split("?")[1])))); }); }
  const wide = () => matchMedia("(min-width:1100px)").matches;
  function open() { render(); document.body.classList.add("sdopen"); $("#sidebg").hidden = wide(); setTimeout(() => { const q = $("#sdq"); if (q && !wide()) q.focus(); }, 50); }
  function close() { document.body.classList.remove("sdopen"); const b = $("#sidebg"); if (b) b.hidden = true; }
  // تزيين بطاقات الرئيسية والأقسام بأيقوناتها
  function deco(root) { (root || document).querySelectorAll("a.card[href],a.col[href],.cols a[href]").forEach(a => { if (a.querySelector(".cic")) return; const hk = (a.getAttribute("href") || "").split("?")[0]; const ak = AICON[hk]; const i = MAP[hk]; if (ak) a.insertAdjacentHTML("afterbegin", `<span class="cic"><img class="cicimg" src="art/icons/${ak}.webp" alt=""></span>`); else if (i) a.insertAdjacentHTML("afterbegin", `<span class="cic">${ic(i, 22)}</span>`); }); }
  function init() {
    document.body.classList.add("has-side"); render();
    const top = document.querySelector("header.top"); if (top && !$("#sdbtn")) { const b = document.createElement("button"); b.id = "sdbtn"; b.className = "ic"; b.setAttribute("aria-label", "الأقسام"); b.dataset.act = "sdtoggle"; b.innerHTML = ic("menu", 20); top.prepend(b); }
    new MutationObserver(() => deco($("#app"))).observe($("#app"), { childList: true });
    window.addEventListener("hashchange", () => { mark(); if (!/^(#\/|\/)book\//.test(location.hash || location.pathname)) book(null); if (!wide()) close(); });
  }
  document.addEventListener("click", e => { const el = e.target.closest("[data-act]"); if (!el) return; const a = el.dataset.act;
    if (a === "sdtoggle" || a === "mega") { e.preventDefault(); e.stopImmediatePropagation(); document.body.classList.contains("sdopen") && !wide() ? close() : open(); }
    else if (a === "sdclose") close();
    else if (a === "sdfold") { const s = el.closest(".sdg"), F = fold(); s.classList.toggle("fold"); F[s.dataset.k] = s.classList.contains("fold") ? 1 : 0; try { localStorage.setItem("side_fold", JSON.stringify(F)); } catch (x) { } } }, true);
  /* أي رابط داخل القائمة يغلقها على الجوال حتى لو كان القسم المختار هو الحالي (لا يقع حدث hashchange حينها) */
  document.addEventListener("click", e => { const l = e.target.closest("#side a[href]"); if (l && !wide()) setTimeout(close, 0); }, true);
  document.addEventListener("keydown", e => { if (e.key === "Escape" && document.body.classList.contains("sdopen") && !wide()) close(); });
  if (document.readyState !== "loading") setTimeout(init, 0); else document.addEventListener("DOMContentLoaded", init);
  return { open, close, render, deco, book };
})();
