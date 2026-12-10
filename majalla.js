/* «مجلة المكتبة» (الباب ٣١ من وثيقة التطوير): أعداد دورية تُبنى من محتوى المكتبة نفسه.
   البيانات في data/majalla.json: {v, name, issues:[{id, no, title, theme, date, status, intro, secs:[{t, items:[...]}], log:[...]}]}.
   المادة: {ref, p, p2} لسجل في المكتبة (كتاب ونطاق صفحات، أو مقال/فتوى كاملًا)، أو {text, author, src} لنص ملصوق.
   العنوان التحريري (title) والمقدمة (intro) من إعداد المجلة ويُميَّزان عن النص الأصلي، والنص الأصلي لا يُغيَّر.
   الحالات: open يستقبل المشاركات، draft مسودة، review قيد المراجعة، approved معتمد، published منشور؛ لا يرى الزائر إلا المنشور، والنشر للمدير وحده.
   الإصدار الدوري (plan): يفتح tools/majalla-auto.py العدد القادم قبل موعده (pub) للمشاركات، ويصدره في موعده مستكملًا ما نقص آليًّا (it.auto)،
   ويبقى قابلًا لتعديل الفريق حتى edUntil. مشاركات الأعضاء في admin_messages بعنوان «مشاركة للمجلة [الركن]: …» وتُعتمد من المحرر (it.contrib). */
const MAJ = (() => {
  const P = "data/majalla.json", NAME = "مجلة مكتبة الدعوة السلفية";
  const ST = [["open", "يستقبل المشاركات"], ["draft", "مسودة"], ["review", "قيد المراجعة"], ["approved", "معتمد للنشر"], ["published", "منشور"]];
  const stName = k => (ST.find(s => s[0] === k) || ST[0])[1];
  let D = null, ED = null; // ED: العدد المفتوح للتحرير (نسخة محلية حتى الحفظ)
  const load = async (fresh) => { if (D && !fresh) return D; try { const r = await fetch(P + (fresh ? "?fresh=1" : ""), { cache: "no-cache" }); D = r.ok ? await r.json() : null; } catch (e) { D = null; } D = D && D.issues ? D : { v: 1, name: NAME, issues: [] }; return D; };
  const staff = () => typeof isAdmin === "function" && isAdmin();
  const canPublish = () => (typeof GH !== "undefined" && GH.on) || (typeof Cloud !== "undefined" && Cloud.staff() && Cloud.role === "admin");
  const CP = "مشاركة للمجلة"; // بادئة عنوان المشاركة في admin_messages: «مشاركة للمجلة [الركن]: العنوان»
  const todayS = () => new Date(Date.now() + 2 * 3600e3).toISOString().slice(0, 10);
  // بعد الصدور: التعديل للفريق حتى edUntil (افتراضيًّا يومان)، ثم للمدير وحده
  const canEdit = x => x.status !== "published" || canPublish() || (staff() && x.edUntil && todayS() <= x.edUntil);
  const upcoming = () => (D.issues || []).filter(x => x.status !== "published" && x.pub).sort((a, b) => a.pub.localeCompare(b.pub))[0];
  const visible = () => D.issues.filter(x => x.status === "published" || staff()).sort((a, b) => (b.no || 0) - (a.no || 0));
  const fmtDate = d => { try { return new Date(d).toLocaleDateString("ar-EG", { year: "numeric", month: "long", day: "numeric" }); } catch (e) { return d || ""; } };
  const kindAr = b => ({ article: "مقال", fatwa: "فتوى", statement: "بيان", book: "من كتاب" })[kindOf(b)] || "مادة";
  const itemTitle = it => { const b = it.ref && B(it.ref); return it.title || (b ? b.title : "") || "مادة"; };
  const itemOrig = it => { const b = it.ref && B(it.ref); return b ? b.title : ""; };
  const itemAuthor = it => { const b = it.ref && B(it.ref); return b ? A(b.authorId).name : (it.author || ""); };
    const anchor = (si, ii) => `m${si}-${ii}`;
  const used = (except) => new Set(D.issues.filter(x => x.id !== except).flatMap(x => (x.secs || []).flatMap(s => s.items.map(i => i.ref).filter(Boolean))));

  // أنماط عرض المادة في العدد: مقال، حديث، تفسير، فتوى، قبس، ترجمة علم، أدب
  // أركان المجلة الدائمة (البند ٣٧): لكل ركن صفحة تجمع مواده من كل الأعداد، والإخباري يعرض الأخبار المحدَّثة آليًا
  const CORNERS = [
    ["news", "الركن الإخباري", "📰", "أبرز أخبار العالم والمسلمين، وأخبار الدعوة السلفية وحزب النور، من مصادرها مع رابط الخبر الأصلي"],
    ["kids", "ركن الطفل والطلاب", "🎈", "توجيهات تربوية وعلمية بأسلوب مرح، وأنشطة وأسئلة تفاعلية من كتب المكتبة التربوية"],
    ["women", "ركن النساء والفتيات", "🌸", "مقالات وفتاوى وتوجيهات تربوية وعلمية ودعوية تخص المرأة المسلمة والفتاة"],
    ["adab", "الركن الأدبي", "🪶", "واحة الأدب العربي والإسلامي: النوادر واللطائف، وعيون الشعر، وأعلام الأدب وكتبهم"]];
  const cornerOf = k => CORNERS.find(c => c[0] === k);
  let NEWS = null;
  const loadNews = async (fresh) => { if (NEWS && !fresh) return NEWS; try { const r = await fetch("data/majalla-news.json" + (fresh ? "?t=" + Date.now() : ""), { cache: "no-cache" }); NEWS = r.ok ? await r.json() : null; } catch (e) { NEWS = null; } NEWS = NEWS && NEWS.items ? NEWS : { items: [], cats: [] }; return NEWS; };
  const NCATS = [["dawah", "أخبار الدعوة السلفية"], ["nour", "أخبار حزب النور وإنجازاته"], ["muslims", "أخبار المسلمين حول العالم"], ["world", "أبرز أخبار العالم"]];
  const newsHtml = (L, n) => { const g = NCATS.map(([k, t]) => [t, L.filter(x => (x.cat || "world") === k).slice(0, n)]).filter(z => z[1].length);
    return g.length ? g.map(([t, a]) => `<div class="mjnewsg"><h5>${esc(t)}</h5><ul class="mjnews">${a.map(x => `<li${x.top ? ' class="top"' : ""}><a href="${esc(x.url)}" target="_blank" rel="noopener nofollow">${esc(x.title)}</a>${x.sum ? `<p>${esc(x.sum)}</p>` : ""}<small class="mut">${esc(x.src || "")}${x.date ? " • " + esc(fmtDate(x.date)) : ""} • <a href="${esc(x.url)}" target="_blank" rel="noopener nofollow">الخبر في مصدره ↗</a></small></li>`).join("")}</ul></div>`).join("")
      : '<p class="mut">تُجمع الأخبار آليًا من بوابة الفتح وموقع آخر الأنباء وموقع حزب النور كل ثلاث ساعات، وتظهر هنا عند أول تحديث.</p>'; };
  // سؤال تفاعلي داخل المادة: {q, o:[...], a: رقم الإجابة}
  const quizHtml = qs => `<div class="mjquiz">${(qs || []).map((z, i) => `<div class="mjq" data-a="${z.a}"><b>${toAr(i + 1)}. ${esc(z.q)}</b><div>${z.o.map((o, j) => `<button class="btn s" data-mjqz="${j}">${esc(o)}</button>`).join("")}</div><span class="mjqr" role="status"></span></div>`).join("")}</div>`;

  const STY = [["news", "خبر"], ["quiz", "نشاط تفاعلي"], ["art", "مقال"], ["tafsir", "تأملات قرآنية"], ["hadith", "حديث وأثر"], ["fatwa", "فتوى"], ["quote", "قبس"], ["bio", "ترجمة علم"], ["adab", "أدب ونثر"]];
  const styOf = it => it.st || (it.ref && kindOf(B(it.ref) || {}) === "fatwa" ? "fatwa" : "art");

  // نص المادة من المكتبة: المقال كاملًا، ومن الكتاب نطاق صفحات لا يتجاوز خمسًا؛ ويُقتطع منه موضع محدد (from … to) إن حُدد
  async function itemText(it) {
    let t;
    if (!it.ref) t = (it.text || "") + (it.qs ? (it.text ? "\n" : "") + it.qs.map((z, i) => `${i + 1}. ${z.q} (${z.o.join(" - ")})`).join("\n") : "");
    else { const b = await loadBook(it.ref);
      if (typeof MJP !== "undefined") return MJP.sliceText(b.pages, it, kindOf(b) === "book"); // وصل الصفحات المنقسمة كما في ملف PDF
      if (kindOf(b) !== "book") t = b.pages.join("\n");
      else { const p = Math.max(1, it.p || 1), p2 = Math.min(b.pages.length, Math.max(p, it.p2 || p), p + 4); t = b.pages.slice(p - 1, p2).join("\n"); } }
    if (it.from) { const i = t.indexOf(it.from); if (i >= 0) { t = t.slice(i); if (it.to) { const j = t.indexOf(it.to); if (j >= 0) t = t.slice(0, j + it.to.length); } } }
    return t;
  }
  // تنظيف العرض فقط (لا يغير المصدر): أرقام الحواشي الملتصقة، وترقيم الفقرات، وعلامات الصفحات
  function blocks(t) {
    return String(t || "").split(/\n+/).map(s => s.replace(/^@@\s*/, "").replace(/\[ص:\s*\d+\]/g, "").replace(/\[\[[^\]]*\]\]/g, "").replace(/([ء-يً-ْ])\d{1,2}(?=[\s،.:؛!؟)»"]|$)/g, "$1").trim())
      .filter(s => s && !/^#\s*[\d\s\-–—.]*$/.test(s) && s !== "#" && !/^\(\d+\/\d+\)$/.test(s) && !/^[-–—\s*]+$/.test(s)).map(s => /^#\s*/.test(s) ? { h: s.replace(/^#+\s*(AUTO\s*)?/, "").replace(/^\d+\s*[-–]\s*/, "") } : { p: s });
  }
  // العرض بقوالب «مطبعة المجلة» (الآيات، متون الأحاديث، الشعر شطرين، السؤال والجواب، القوائم)، والاحتياط العرض القديم
  const html = (t, sty) => typeof MJP !== "undefined" ? MJP.render(MJP.parse(t, sty), sty) : html0(t, sty);
  const html0 = (t, sty) => blocks(t).map(b => b.h ? `<h5>${esc(b.h)}</h5>` : sty === "fatwa" && /^(السؤال|الجواب)\s*:?$/.test(b.p) ? `<p class="mjlab">${esc(b.p.replace(/\s*:$/, ""))}</p>` : `<p>${esc(b.p)}</p>`).join("");
  const srcLink = it => { const b = it.ref && B(it.ref); if (!b) return it.src ? esc(it.src) : ""; const pg = kindOf(b) === "book" ? "/" + (it.p || 1) : ""; return `<a href="#/book/${esc(b.id)}${pg}">${esc(b.setTitle || b.title)}${pg ? " — ص" + toAr(it.p || 1) + (it.p2 > it.p ? "–" + toAr(it.p2) : "") : ""}</a>`; };
  const colOf = it => { const b = it.ref && B(it.ref); return b ? (bc(b) === "dawah" ? "مكتبة الدعوة السلفية" : COL.turath || "المكتبة العامة") : ""; };

  // ---------- صفحات الزائر ----------
  async function show(q, id, sub_) {
    view(`<h2>${NAME}</h2><p class="mut">جارٍ التحميل…</p>`);
    await load();
    if (id === "c") return corner(sub_, q || {});
    if (id) return issue(id, q || {});
    const L = visible(), sq = String((q && q.q) || "").trim();
    view(`${pgHead("majalla")}<div class="majhead"><h2>${esc(D.name || NAME)}</h2><p class="mut">مجلة دورية تجمع في كل عدد موضوعًا علميًا أو دعويًا من كتب المكتبة ومقالاتها وفتاواها، مرتبةً في أبواب، مع روابط القراءة في مصادرها الأصلية. العناوين والمقدمات التحريرية من إعداد المجلة، والنصوص كما هي في مصادرها.</p>
      <form class="sbox" data-form="majq" style="max-width:none"><input name="q" type="search" value="${esc(sq)}" placeholder="ابحث في أعداد المجلة: العناوين والكتّاب والنصوص" aria-label="بحث في المجلة"><button class="btn">بحث</button></form></div>
     ${staff() ? `<p><a class="btn s" href="#/admin?t=majalla">إدارة أعداد المجلة</a></p>` : ""}
     ${(() => { const up = upcoming(); return up && up.status === "open" ? `<details class="note mjcall"><summary><b>شارك في العدد القادم:</b> «${esc(up.theme || up.title || "")}» — يصدر ${esc(fmtDate(up.pub))}</summary>
       ${typeof Auth !== "undefined" && Auth.user ? `<form data-form="majcontrib" class="relform"><input type="hidden" name="i" value="${esc(up.id)}"><label>الباب</label><select name="cr"><option value="">مقال أو مشاركة عامة</option>${CORNERS.filter(c => c[0] !== "news").map(c => `<option value="${c[0]}">${esc(c[1])}</option>`).join("")}</select>
        <label>العنوان</label><input name="t" required maxlength="100"><label>النص (حتى ٣٨٠٠ حرف؛ يراجعه فريق المجلة قبل النشر)</label><textarea name="b" required rows="8" maxlength="3800"></textarea>
        <div class="savebar"><button class="btn p">إرسال المشاركة</button> <span class="mut" id="majcst"></span></div></form>` : `<p>سجّل دخولك لترسل مقالًا أو مشاركة لهذا العدد. <a class="btn s p" href="#/account">تسجيل الدخول</a></p>`}</details>` : ""; })()}
     <div class="mjcorners">${CORNERS.map(c => `<a class="mjcorner cr-${c[0]}" href="#/majalla/c/${c[0]}"><span>${c[2]}</span><b>${esc(c[1])}</b><small>${esc(c[3])}</small></a>`).join("")}</div>
     <div id="majres"></div>
     <div class="majlist">${L.map(x => `<a class="majcard" href="#/majalla/${esc(x.id)}"><span class="majcov"><span class="majno">العدد ${toAr(x.no || "")}</span><b>${esc(x.title || x.theme || "")}</b></span><span class="mut">${esc(fmtDate(x.date))}${x.status !== "published" ? ` • <span class="rb ad">${esc(stName(x.status))}</span>` : ""}</span><small class="mut">${esc((x.secs || []).map(s => s.t).join(" • "))}</small></a>`).join("") || '<div class="note">لم يصدر عدد بعد. تُعدّ الأعداد من «الإدارة ← مجلة المكتبة» وتظهر هنا بعد اعتمادها ونشرها.</div>'}</div>`);
    if (sq) search(sq, L);
  }

  // البحث في المجلة: العناوين والكتّاب فورًا، ثم نصوص المواد بعد تحميلها
  async function search(sq, L) {
    const el = document.getElementById("majres"), w = norm(sq).split(/\s+/).filter(Boolean); if (!el || !w.length) return;
    el.innerHTML = '<p class="mut">جارٍ البحث في نصوص الأعداد…</p>';
    const hits = [];
    for (const x of L) for (const [si, s] of (x.secs || []).entries()) for (const [ii, it] of s.items.entries()) {
      let t = ""; try { t = await itemText(it); } catch (e) { }
      const hay = norm(itemTitle(it) + " " + itemAuthor(it) + " " + s.t + " " + t);
      if (w.every(k => hay.includes(k))) { const nt = norm(t), k0 = nt.indexOf(w[0]); hits.push({ x, si, ii, it, snip: k0 >= 0 ? t.slice(Math.max(0, k0 - 60), k0 + 140) : "" }); }
    }
    if (!document.getElementById("majres")) return;
    el.innerHTML = `<h3>نتائج البحث (${toAr(hits.length)})</h3>` + (hits.map(h => `<a class="bk" href="#/majalla/${esc(h.x.id)}?m=${anchor(h.si, h.ii)}"><b>${esc(itemTitle(h.it))}</b><span>العدد ${toAr(h.x.no || "")} • ${esc(h.x.secs[h.si].t)} • ${esc(itemAuthor(h.it))}</span>${h.snip ? `<small class="mut">…${esc(h.snip)}…</small>` : ""}</a>`).join("") || '<p class="mut">لا نتائج.</p>');
  }

  async function issue(id, q) {
    const x = D.issues.find(y => y.id === id);
    if (!x || (x.status !== "published" && !staff())) return view(`<p><a href="#/majalla">${NAME}</a> ›</p><div class="note">هذا العدد غير موجود أو لم يُنشر بعد.</div>`);
    const secs = x.secs || [], fav = S.favs.includes("maj:" + x.id), all = secs.flatMap(s => s.items);
    const nDawah = all.filter(it => it.ref && bc(B(it.ref) || {}) === "dawah").length, nGen = all.filter(it => it.ref && bc(B(it.ref) || {}) !== "dawah").length;
    const toc = secs.map((s, si) => `<li><b>${esc(s.t)}</b><ol>${s.items.map((it, ii) => `<li><a href="#/majalla/${esc(x.id)}" data-majgo="${anchor(si, ii)}">${esc(itemTitle(it))}</a> <span class="mut">— ${esc(itemAuthor(it))}</span></li>`).join("")}</ol></li>`).join("");
    view(`<p class="noprint"><a href="#/majalla">${NAME}</a> › العدد ${toAr(x.no || "")}</p>
     <article id="majissue" class="majissue">
      <header class="majcover"><div class="majname">${esc(D.name || NAME)}</div><div class="majmeta">العدد ${toAr(x.no || "")} • ${esc(fmtDate(x.date))}${x.hijri ? " • " + esc(x.hijri) : ""}</div>${x.status !== "published" ? `<div class="rb ad">${esc(stName(x.status))} — لا يراه الزوار</div>` : ""}
       <h2>${esc(x.title || x.theme || "")}</h2>${x.sub ? `<p class="majsub">${esc(x.sub)}</p>` : ""}
       <div class="majin"><b>في هذا العدد</b><ul>${all.slice(0, 8).map(it => `<li>${esc(itemTitle(it))}</li>`).join("")}</ul></div>
       <div class="majmix">${toAr(all.length)} مادة: ${toAr(nDawah)} من مكتبة الدعوة السلفية، و${toAr(nGen)} من المكتبة العامة</div></header>
      <div class="row noprint majtools"><button class="btn p s" data-majact="flip" data-id="${esc(x.id)}">📖 تصفح كملف مصور</button><button class="btn s" data-majact="zip" data-id="${esc(x.id)}">تحميل صورًا</button><a class="btn p s" href="majpress/?issue=${esc(x.id)}" target="_blank" rel="noopener">📄 معاينة بي دي إف الاحترافي</a><a class="btn s" data-majpdf="${esc(x.id)}" href="data/majalla/pdf/${esc(x.id)}.pdf" download hidden>تحميل PDF</a><a class="btn s" data-majpdf="${esc(x.id)}-mobile" href="data/majalla/pdf/${esc(x.id)}-mobile.pdf" download hidden>📱 PDF للهاتف</a><a class="btn s" data-majpdf="${esc(x.id)}-print" href="data/majalla/pdf/${esc(x.id)}-print.pdf" download hidden>PDF للطباعة</a><button class="btn s" data-majact="pdf">طباعة الصفحة</button><button class="btn s" data-majact="word" data-id="${esc(x.id)}">Word</button><button class="btn s" data-majact="fav" data-id="${esc(x.id)}">${fav ? "★ في المفضلة" : "☆ حفظ العدد"}</button><button class="btn s" data-majact="share" data-id="${esc(x.id)}">مشاركة</button>${staff() ? `<a class="btn s" href="#/admin?t=majalla&i=${esc(x.id)}">تحرير العدد</a>` : ""}</div>
      <form class="sbox noprint" data-form="majiq" style="max-width:none"><input name="q" type="search" placeholder="ابحث في هذا العدد" aria-label="بحث في العدد"><button class="btn">بحث</button></form><p id="majiqr" class="mut noprint" role="status"></p>
      <nav class="majtabs noprint" aria-label="أبواب العدد">${secs.map((s, si) => `<a href="#/majalla/${esc(x.id)}" data-majgo="ms${si}">${esc(s.t)}</a>`).join("")}</nav>
      <div class="majbody">
      <nav class="majtoc"><h3>فهرس العدد</h3><ol>${toc}</ol></nav>
      ${x.intro ? `<section class="majintro"><h3>افتتاحية العدد</h3>${html(x.intro)}<p class="mut" style="text-align:left">— هيئة التحرير</p></section>` : ""}
      ${secs.map((s, si) => `<section class="majsec${s.corner ? " cr-" + esc(s.corner) : ""}" id="ms${si}">${s.corner && cornerOf(s.corner) ? `<div class="mjcrb"><span>${cornerOf(s.corner)[2]}</span> <a href="#/majalla/c/${esc(s.corner)}">${esc(cornerOf(s.corner)[1])}</a></div>` : ""}${typeof MJA !== "undefined" && typeof MJP !== "undefined" ? `<div class="majart">${MJA.scene(MJP.secMeta(s).icon)}</div>` : ""}<h3 class="majsect"><span>${esc(s.t)}</span>${typeof MJP !== "undefined" && MJP.secMeta(s).tag ? `<small>${esc(MJP.secMeta(s).tag)}</small>` : ""}</h3>${s.live === "news" ? `<div class="majitem mj-news" data-mjlive="news"><p class="mut">جارٍ تحميل الأخبار…</p></div>` : ""}${s.items.map((it, ii) => `<div class="majitem mj-${styOf(it)}" id="${anchor(si, ii)}"><div class="mjkind">${esc((STY.find(z => z[0] === styOf(it)) || STY[0])[1])}${colOf(it) ? " • " + esc(colOf(it)) : ""}</div><h4>${esc(itemTitle(it))}</h4><p class="mut mjby">${esc(itemAuthor(it))}${itemOrig(it) && itemOrig(it) !== itemTitle(it) ? ` • من «${esc(itemOrig(it))}» <small>(العنوان أعلاه من إعداد المجلة)</small>` : ""}</p>${it.intro ? `<aside class="majnote"><b>مقدمة المجلة:</b> ${esc(it.intro)}</aside>` : ""}<div class="majtext" data-mt="${si}-${ii}"><p class="mut">جارٍ تحميل النص…</p></div><p class="majsrc mut">المصدر: ${srcLink(it)}</p></div>`).join("")}</section>`).join("")}
      </div>
      <footer class="majfoot mut">${esc(D.name || NAME)} — العدد ${toAr(x.no || "")} — ${esc(fmtDate(x.date))}. النصوص منقولة بلفظها من مصادرها في المكتبة، والعناوين المميزة والمقدمات من إعداد المجلة.</footer>
     </article>`);
    { const hd = document.querySelector("body > header, header"); if (hd && getComputedStyle(hd).position !== "static") document.documentElement.style.setProperty("--hdr", hd.offsetHeight + "px"); }
    document.querySelectorAll("[data-majpdf]").forEach(el => fetch(el.getAttribute("href"), { method: "HEAD" }).then(r => { if (r.ok) el.hidden = false; }).catch(() => { }));
    const jobs = [];
    const lv = document.querySelector('[data-mjlive="news"]'); if (lv) loadNews().then(N => {
      // أحدث عدد منشور: ركنه الإخباري حي يتجدد يوميًّا بآخر الأخبار؛ والأعداد السابقة تبقى على لقطتها عند صدورها
      const pubs = (D.issues || []).filter(y => y.date && (y.status || "published") === "published").sort((a, b) => a.date.localeCompare(b.date)), live = pubs.length && pubs[pubs.length - 1].id === x.id && (N.items || []).length;
      const L = live ? N.items.filter(z => !z.date || Date.now() - Date.parse(z.date) < 8 * 864e5) : typeof MJP !== "undefined" ? MJP.issueNews(x, N) : N.items;
      lv.innerHTML = (typeof MJP !== "undefined" ? MJP.newsHTML(L, { per: 4, abs: !live }) : newsHtml(L, 5)) + `<p class="mjn-more">${live ? `<span class="mut">أخبار اليوم — تتجدد آليًّا كل يوم${N.updated ? " (آخر تحديث: " + esc(new Date(N.updated).toLocaleString("ar-EG", { dateStyle: "medium", timeStyle: "short" })) + ")" : ""}.</span> ` : x.news && x.news.at ? `<span class="mut">أخبار العدد كما كانت عند صدوره (${esc(fmtDate(x.news.at))}).</span> ` : ""}<a class="btn s" href="#/majalla/c/news">آخر الأخبار المحدَّثة ←</a></p>`; });
    secs.forEach((s, si) => s.items.forEach((it, ii) => { const el = document.querySelector(`[data-mt="${si}-${ii}"]`);
      if (styOf(it) === "quiz") { if (el) el.innerHTML = (it.text ? html(it.text) : "") + quizHtml(it.qs); return; }
      jobs.push(itemText(it).then(t => { if (el) el.innerHTML = html(t, styOf(it)) || '<p class="mut">لا نص.</p>'; }).catch(e => { if (el) el.innerHTML = `<p class="mut">تعذر تحميل النص (${esc(e.message)}).</p>`; })); }));
    if (q.m) Promise.all(jobs).then(() => { const el = document.getElementById(q.m); if (el) { el.scrollIntoView({ behavior: "smooth" }); el.classList.add("mjhit"); } });
    if (q.v === "pages") flip(x.id);
  }

  // صفحة الركن: مواده من كل الأعداد المنشورة، والإخباري بأخباره المحدثة، والأدبي بأعلام الأدب
  async function corner(k, q) {
    const c = cornerOf(k); if (!c) return show({});
    const hits = []; visible().forEach(x => (x.secs || []).forEach((s, si) => { if (s.corner === k) s.items.forEach((it, ii) => hits.push({ x, s, si, ii, it })); }));
    const head = `<p><a href="#/majalla">${NAME}</a> › ${esc(c[1])}</p><div class="mjcorner-h cr-${k}"><span>${c[2]}</span><h2>${esc(c[1])}</h2><p>${esc(c[3])}</p></div>`;
    let body = "";
    if (k === "news") { const N = await loadNews(q.r === "1"), M_ = typeof MJP !== "undefined";
      const cats = M_ ? MJP.NCATS.filter(c => N.items.some(z => MJP.ncat(z) === c[0])) : [];
      body = `<div class="mjn-bar"><span class="mut">${N.updated ? "آخر تحديث: " + esc(new Date(N.updated).toLocaleString("ar-EG", { dateStyle: "long", timeStyle: "short" })) : ""} • يتجدد آليًّا كل ثلاث ساعات</span><a class="btn s" href="#/majalla/c/news?r=1">تحديث العرض</a></div>
        ${cats.length > 1 ? `<div class="mjn-chips" role="toolbar" aria-label="أقسام الأخبار"><button class="chip x" data-mjnc="">الكل</button>${cats.map(c => `<button class="chip" data-mjnc="${c[0]}">${esc(c[1])}</button>`).join("")}</div>` : ""}
        <div id="mjnall">${M_ ? MJP.newsHTML(N.items, { per: 12 }) : newsHtml(N.items, 12)}</div>
        <p class="mut mjn-note">الأخبار عناوين وموجزات بروابط مصادرها الأصلية، ولا تُنقل نصوصها كاملة. المصادر المعتمدة: ${(N.sources || []).map(s => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a>`).join("، ") || "آخر الأنباء، حزب النور، بوابة الفتح"}.</p>`; }
    if (k === "adab" && (D.adab || []).length) body += `<h3>أعلام الأدب العربي والإسلامي</h3><div class="mjfig">${D.adab.map(f => `<div class="bk"><b>${esc(f.n)}</b>${f.d ? ` <span class="mut">(${esc(f.d)})</span>` : ""}<span>${esc(f.t || "")}</span>${f.w ? `<small class="mut">من آثاره: ${esc(f.w)}</small>` : ""}${f.q ? ` <a class="btn s" href="#/search?q=${encodeURIComponent(f.q)}">في المكتبة</a>` : ""}</div>`).join("")}</div>`;
    body += `<h3>${k === "news" ? "الركن الإخباري في الأعداد" : "مواد الركن في الأعداد"}</h3>` + (hits.map(h => `<a class="bk" href="#/majalla/${esc(h.x.id)}?m=${anchor(h.si, h.ii)}"><b>${esc(itemTitle(h.it))}</b><span>العدد ${toAr(h.x.no || "")} • ${esc(h.s.t)}${itemAuthor(h.it) ? " • " + esc(itemAuthor(h.it)) : ""}</span></a>`).join("") || '<p class="mut">لا مواد بعد في هذا الركن.</p>');
    view(head + body);
  }

  // تصدير Word: مستند HTML يفتحه Word بتنسيقه واتجاهه
  async function word(id) {
    const x = D.issues.find(y => y.id === id); if (!x) return;
    toast("جارٍ تجهيز ملف Word…");
    let body = `<h1 style="text-align:center">${esc(D.name || NAME)}</h1><p style="text-align:center">العدد ${toAr(x.no || "")} — ${esc(fmtDate(x.date))}</p><h2 style="text-align:center">${esc(x.title || x.theme || "")}</h2>`;
    if (x.intro) body += `<h3>افتتاحية العدد</h3>${html(x.intro)}`;
    body += `<h3>فهرس العدد</h3>` + (x.secs || []).map(s => `<p><b>${esc(s.t)}</b>: ${s.items.map(it => esc(itemTitle(it))).join("، ")}</p>`).join("");
    for (const s of x.secs || []) {
      body += `<h2>${esc(s.t)}</h2>`;
      for (const it of s.items) {
        let t = ""; try { t = await itemText(it); } catch (e) { t = "(تعذر تحميل النص)"; }
        const b = it.ref && B(it.ref), link = b ? siteLink("#/book/" + b.id + (kindOf(b) === "book" ? "/" + (it.p || 1) : "")) : "";
        body += `<h3>${esc(itemTitle(it))}</h3><p><i>${esc(itemAuthor(it))}${itemOrig(it) && itemOrig(it) !== itemTitle(it) ? " — من «" + esc(itemOrig(it)) + "»" : ""}</i></p>${it.intro ? `<p style="border-right:3px solid #b88a2e;padding-right:8px"><b>مقدمة المجلة:</b> ${esc(it.intro)}</p>` : ""}${html(t, styOf(it))}<p><small>المصدر: ${b ? `<a href="${esc(link)}">${esc(b.setTitle || b.title)}</a>` : esc(it.src || "")}</small></p>`;
      }
    }
    body += `<hr><p><small>${esc(D.name || NAME)} — العدد ${toAr(x.no || "")} — ${esc(fmtDate(x.date))} — ${esc(SITENAME)} ${esc(siteLink(""))}</small></p>`;
    const doc = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>${esc(D.name || NAME)} ${x.no || ""}</title><style>body{direction:rtl;font-family:'Traditional Arabic',Amiri,serif;font-size:16pt}p{text-align:justify;text-justify:kashida;text-indent:1.3em;line-height:1.9}h1,h2,h3{font-family:Amiri,serif;color:#0f5c4d}</style></head><body dir="rtl">${body}</body></html>`;
    save(new Blob(["﻿", doc], { type: "application/msword" }), `majalla-${x.no || x.id}.doc`);
  }
  function save(blob, name) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }

  // ---------- العدد ملفًّا مصورًا: صفحات A4 تُرسم على لوحة (canvas) ----------
  // التخطيط مرة واحدة إلى عمليات رسم لكل صفحة، ثم تُرسم الصفحة المطلوبة وحدها (للتصفح والتحميل) فلا تُحفظ صور العدد كله في الذاكرة.
  const PW = 1240, PH = 1754, MX = 105, TOP = 170, BOT = PH - 150, CW = PW - 2 * MX;
  const C = { ink: "#1d2622", mut: "#5b6b66", ac: "#0f5c4d", gold: "#b88a2e", paper: "#fbf8f0", soft: "#f3ecd9", green2: "#e8f2ec" };
  const F = (s, w, f) => `${w || 400} ${s}px "${f || "Amiri"}", serif`, FS = (s, w) => `${w || 500} ${s}px "IBM Plex Sans Arabic", sans-serif`;
  let MC = null; // لوحة القياس
  const meas = (font, t) => { MC = MC || document.createElement("canvas").getContext("2d"); MC.font = font; MC.direction = "rtl"; return MC.measureText(t).width; };
  function wrapL(font, text, max, ind) { const out = []; String(text).split(/\n/).forEach(par => { let l = "", first = true; par.split(/\s+/).filter(Boolean).forEach(w => { const t = l ? l + " " + w : w; if (meas(font, t) > max - (first ? ind || 0 : 0) && l) { out.push(Object.assign(new String(l), { first })); first = false; l = w; } else l = t; }); if (l) out.push(Object.assign(new String(l), { first, last: true })); }); return out; }
  // محاذاة الجانبين كالكتب المطبوعة: توزيع الفراغ الزائد بين الكلمات في كل سطر إلا آخر سطر الفقرة (ويُترك السطر المتباعد جدًّا على حاله)
  function drawJ(c, o) { const ws = String(o.s).split(" "); if (ws.length < 2) return c.fillText(o.s, o.x, o.y); const wd = ws.map(w => c.measureText(w).width), sp = c.measureText(" ").width, gap = (o.jw - wd.reduce((a, b) => a + b, 0)) / (ws.length - 1);
    if (gap > sp * 3.2 || gap < 0) return c.fillText(o.s, o.x, o.y); let x = o.x; c.textAlign = "right"; ws.forEach((w, i) => { c.fillText(w, x, o.y); x -= wd[i] + gap; }); }

  async function layout(x) {
    await Promise.all(["Amiri", "IBM Plex Sans Arabic", "Aref Ruqaa"].map(f => typeof loadFont === "function" ? loadFont(f) : 0));
    try { await Promise.all([document.fonts.load(F(40)), document.fonts.load(F(40, 700)), document.fonts.load(FS(30)), document.fonts.load(FS(30, 700)), document.fonts.load(F(80, 700, "Aref Ruqaa"))]); } catch (e) { }
    const pages = [], marks = []; let pg = null, y = 0, sec = "";
    const np = () => { pg = { ops: [], sec }; pages.push(pg); y = TOP; };
    const room = h => { if (!pg || y + h > BOT) np(); };
    const text = (s, font, color, opt) => { pg.ops.push(Object.assign({ t: "text", s, font, color, x: PW - MX, y, al: "right" }, opt || {})); };
    const para = (s, o) => { o = o || {}; const fs = o.fs || 33, lh = Math.round(fs * (o.lh || 1.9)), font = o.font || F(fs, o.w), w = CW - (o.ind || 0) * 2, fi = o.jus ? Math.round(fs * 1.3) : 0, L = wrapL(font, s, w, fi);
      L.forEach(l => { room(lh); if (o.bg) pg.ops.push({ t: "rect", x: MX - 14, y: y - fs * 0.95, w: CW + 28, h: lh, c: o.bg }); if (o.bar) pg.ops.push({ t: "rect", x: PW - MX + 8, y: y - fs * 0.95, w: 6, h: lh, c: o.bar }); const ind = (o.ind || 0) + (l.first ? fi : 0);
        text(String(l), font, o.color || C.ink, o.al === "center" ? { x: PW / 2, al: "center", y: y } : Object.assign({ x: PW - MX - ind, y: y }, o.jus && !l.last ? { jw: w - (l.first ? fi : 0) } : {})); y += lh; }); y += o.after == null ? Math.round(lh * 0.35) : o.after; };
    // ١- الغلاف (يُرسم بعناصره الخاصة) ٢- الفهرس (يُملأ بأرقام الصفحات بعد التخطيط)
    // صفحات الفهرس: صفوف الأبواب والمواد تُقسم على ما يلزم من صفحات (أرقام الصفحات تُقرأ من marks عند الرسم)
    const rows = (x.secs || []).flatMap((s, si) => [{ sec: s.t }].concat(s.items.map((it, ii) => ({ si, ii, title: itemTitle(it) }))));
    const tocP = []; let hy = 0, cur = []; rows.forEach(r => { const h = r.sec ? 74 : 54; if (hy + h + (r.sec ? 54 : 0) > BOT - (tocP.length ? 220 : 400)) { tocP.push(cur); cur = []; hy = 0; } cur.push(r); hy += h; }); if (cur.length) tocP.push(cur);
    pages.push({ cover: true, ops: [] }); tocP.forEach((r, k) => pages.push({ toc: true, rows: r, first: !k, ops: [] }));
    if (x.intro) { sec = "افتتاحية العدد"; np(); para("افتتاحية العدد", { font: F(54, 700), color: C.ac, fs: 54, lh: 1.6 }); pg.ops.push({ t: "rect", x: PW - MX - 220, y: y - 18, w: 220, h: 5, c: C.gold }); y += 24;
      blocks(x.intro).forEach(b => para(b.h || b.p, b.h ? { fs: 34 } : { fs: 34, jus: 1 })); para("— هيئة التحرير", { font: FS(28, 600), color: C.gold, fs: 28 }); }
    for (const [si, s] of (x.secs || []).entries()) {
      sec = s.t; np();
      pg.ops.push({ t: "band", y: y - 40, h: 96, s: s.t }); y += 100;
      for (const [ii, it] of s.items.entries()) {
        const sty = styOf(it); let t = ""; try { t = await itemText(it); } catch (e) { t = "تعذر تحميل النص."; }
        if (ii > 0) { if (y > BOT - 360) np(); else { pg.ops.push({ t: "orn", y: y + 10 }); y += 80; } }
        marks.push({ si, ii, page: pages.length - 1, title: itemTitle(it), sec: s.t });
        const kind = (STY.find(z => z[0] === sty) || STY[0])[1] + (colOf(it) ? " • " + colOf(it) : "");
        room(220); para(kind, { font: FS(24, 600), color: C.gold, fs: 24, lh: 1.5, after: 34 });
        para(itemTitle(it), { font: F(sty === "quote" ? 46 : 50, 700), color: C.ac, fs: 50, lh: 1.45, after: 6 });
        para(itemAuthor(it) + (itemOrig(it) && itemOrig(it) !== itemTitle(it) ? " — من «" + itemOrig(it) + "»" : ""), { font: FS(26, 500), color: C.mut, fs: 26, lh: 1.6, after: 18 });
        if (it.intro) para("مقدمة المجلة: " + it.intro, { font: FS(26, 400), fs: 26, lh: 1.8, bg: C.soft, color: "#4a3a14", jus: 1 });
        const B_ = blocks(String(t).replace(/\{([^{}\n]{2,600})\}/g, "﴿$1﴾"));  // أقواس الآيات المزخرفة كما في صفحة الموقع
        if (sty === "quote") { y += 10; B_.forEach(b => para(b.h || b.p, { font: F(40, 400), fs: 40, lh: 1.9, al: "center", color: C.ac, bg: C.green2 })); y += 10; }
        else B_.forEach(b => {
          if (b.h) return para(b.h, { font: F(36, 700), color: C.ac, fs: 36, lh: 1.6 });
          if (sty === "fatwa" && /^(السؤال|الجواب)\s*:?$/.test(b.p)) return para(b.p.replace(/\s*:$/, ""), { font: FS(28, 700), color: b.p.startsWith("السؤال") ? C.gold : C.ac, fs: 28, lh: 1.5, after: 2 });
          const qv = /^[«"]|﴿|\{/.test(b.p) && b.p.length < 240;
          para(b.p, sty === "hadith" || sty === "tafsir" ? { fs: 33, bar: qv ? C.gold : null, color: qv ? C.ac : C.ink, jus: !qv } : sty === "adab" && / \.\.\. /.test(b.p) ? { fs: 33, al: "center", color: "#4a3a14" } : { fs: 33, jus: 1 });
        });
        para("المصدر: " + (it.ref ? (B(it.ref).setTitle || B(it.ref).title) + (kindOf(B(it.ref)) === "book" ? "، ص " + toAr(it.p || 1) + (it.p2 > it.p ? "–" + toAr(it.p2) : "") : "") : it.src || ""), { font: FS(22, 400), color: C.mut, fs: 22, lh: 1.6 });
      }
    }
    // الغلاف الخلفي
    pages.push({ back: true, ops: [] });
    return { pages, marks, x };
  }

  const IMG = {}; const img = src => IMG[src] || (IMG[src] = new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; }));
  function star(c, x, y, r) { c.beginPath(); for (let k = 0; k < 2; k++) { c.save(); c.translate(x, y); c.rotate(k * Math.PI / 4); c.rect(-r, -r, 2 * r, 2 * r); c.restore(); } }
  function pattern(c, alpha) { c.save(); c.strokeStyle = `rgba(227,190,106,${alpha})`; c.lineWidth = 2; for (let y = 0; y < PH + 140; y += 140) for (let x = (y / 140 % 2) * 70; x < PW + 140; x += 140) { star(c, x, y, 30); c.stroke(); } c.restore(); }
  async function drawPage(cv, L, n) {
    const p = L.pages[n], x = L.x, c = cv.getContext("2d"), name = D.name || NAME; cv.width = PW; cv.height = PH; c.direction = "rtl";
    const [emb, logo] = await Promise.all([img("assets/logo-sdsl.png"), img("assets/logo.jpg")]);
    const center = (s, y, font, color) => { c.font = font; c.fillStyle = color; c.textAlign = "center"; c.fillText(s, PW / 2, y); };
    if (p.cover || p.back) {
      const g = c.createLinearGradient(0, 0, PW, PH); g.addColorStop(0, "#0f5c4d"); g.addColorStop(1, "#06261f"); c.fillStyle = g; c.fillRect(0, 0, PW, PH); pattern(c, .13);
      c.strokeStyle = "#e3be6a"; c.lineWidth = 4; c.strokeRect(46, 46, PW - 92, PH - 92); c.lineWidth = 1.5; c.strokeRect(62, 62, PW - 124, PH - 124);
      if (p.back) { if (emb) c.drawImage(emb, PW / 2 - 130, 520, 260, 260); center(SITENAME, 880, FS(40, 700), "#fff"); center(siteLink("").replace(/^https?:\/\//, "").replace(/\/$/, ""), 945, FS(32, 500), "#e3be6a"); center(name + " — العدد " + toAr(x.no || ""), 1060, F(38), "#f3ecd9"); center("﴿قُلْ هَٰذِهِ سَبِيلِي أَدْعُو إِلَى اللَّهِ عَلَىٰ بَصِيرَةٍ﴾", 1250, F(40), "#e3be6a"); return; }
      c.fillStyle = "rgba(0,0,0,.18)"; c.fillRect(62, 140, PW - 124, 250);
      center(name, 280, F(84, 700, "Aref Ruqaa"), "#f7e7b8");
      center("مجلة دورية تصدر عن " + SITENAME, 350, FS(28, 500), "#d8e8e0");
      center("العدد " + toAr(x.no || "") + "  •  " + fmtDate(x.date) + (x.hijri ? "  •  " + x.hijri : ""), 470, FS(34, 600), "#e3be6a");
      const T = wrapL(F(96, 700), x.title || x.theme || "", PW - 260); T.forEach((l, i) => center(l, 650 + i * 130, F(96, 700), "#ffffff"));
      let y = 650 + T.length * 130; if (x.sub) { wrapL(F(40), x.sub, PW - 300).forEach(l => { center(l, y, F(40), "#f3ecd9"); y += 62; }); }
      y = Math.max(y + 40, 940); const bh = 130 + 6 * 56; c.fillStyle = "rgba(255,255,255,.93)"; c.beginPath(); c.roundRect ? c.roundRect(150, y, PW - 300, bh, 26) : c.rect(150, y, PW - 300, bh); c.fill();
      center("في هذا العدد", y + 70, F(46, 700), C.ac); c.fillStyle = C.gold; c.fillRect(PW / 2 - 90, y + 92, 180, 4);
      L.marks.slice(0, 6).forEach((m, i) => { c.font = F(32); c.fillStyle = C.ink; c.textAlign = "right"; const t = wrapL(F(32), m.title, PW - 400)[0]; c.fillText("◆ " + t, PW - 200, y + 160 + i * 56); });
      if (emb) c.drawImage(emb, 120, PH - 235, 110, 110); if (logo) { const lw = 100, lh = lw * logo.height / logo.width; c.fillStyle = "#fff"; c.fillRect(PW - 230, PH - 245, lw + 16, lh + 16); c.drawImage(logo, PW - 222, PH - 237, lw, lh); }
      center(siteLink("").replace(/^https?:\/\//, "").replace(/\/$/, ""), PH - 130, FS(30, 600), "#e3be6a"); return;
    }
    c.fillStyle = C.paper; c.fillRect(0, 0, PW, PH);
    c.strokeStyle = C.gold; c.lineWidth = 2; c.strokeRect(40, 40, PW - 80, PH - 80);
    // الترويسة والتذييل
    c.font = F(30, 700, "Aref Ruqaa"); c.fillStyle = C.ac; c.textAlign = "right"; c.fillText(name, PW - MX, 105);
    c.font = FS(24, 500); c.fillStyle = C.mut; c.textAlign = "left"; c.fillText(p.toc ? "فهرس العدد" : p.sec || "", MX, 105);
    c.fillStyle = C.gold; c.fillRect(MX, 125, CW, 2);
    c.fillStyle = C.gold; c.fillRect(MX, PH - 120, CW, 1.5); c.font = FS(22, 500); c.fillStyle = C.mut; c.textAlign = "right"; c.fillText("العدد " + toAr(x.no || "") + " • " + fmtDate(x.date), PW - MX, PH - 78); c.textAlign = "left"; c.fillText(siteLink("").replace(/^https?:\/\//, "").replace(/\/$/, ""), MX, PH - 78);
    c.save(); c.translate(PW / 2, PH - 86); c.fillStyle = C.ac; star(c, 0, 0, 26); c.fill(); c.restore(); c.font = FS(24, 700); c.fillStyle = "#fff"; c.textAlign = "center"; c.fillText(toAr(n + 1), PW / 2, PH - 78);
    if (emb) { c.globalAlpha = .045; c.drawImage(emb, PW / 2 - 330, PH / 2 - 330, 660, 660); c.globalAlpha = 1; }
    if (p.toc) {
      let y = 230; if (p.first) { center("فهرس العدد", y, F(60, 700), C.ac); y += 40; c.fillStyle = C.gold; c.fillRect(PW / 2 - 110, y, 220, 4); y += 90; }
      for (const r of p.rows) { if (r.sec) { c.fillStyle = C.green2; c.fillRect(MX, y - 42, CW, 58); c.font = F(36, 700); c.fillStyle = C.ac; c.textAlign = "right"; c.fillText(r.sec, PW - MX - 16, y); y += 74; continue; }
        const m = L.marks.find(k => k.si === r.si && k.ii === r.ii), t = wrapL(F(31), r.title, CW - 170)[0];
        c.font = F(31); c.fillStyle = C.ink; c.textAlign = "right"; c.fillText(t, PW - MX - 30, y); c.textAlign = "left"; c.font = FS(28, 700); c.fillStyle = C.gold; c.fillText(m ? toAr(m.page + 1) : "", MX + 10, y);
        c.strokeStyle = "rgba(184,138,46,.4)"; c.setLineDash([3, 8]); c.beginPath(); c.moveTo(MX + 70, y - 8); c.lineTo(PW - MX - 40 - meas(F(31), t), y - 8); c.stroke(); c.setLineDash([]); y += 54; }
      return;
    }
    for (const o of p.ops) {
      if (o.t === "rect") { c.fillStyle = o.c; c.fillRect(o.x, o.y, o.w, o.h); }
      else if (o.t === "band") { const g = c.createLinearGradient(0, 0, PW, 0); g.addColorStop(0, "#08332b"); g.addColorStop(1, "#0f5c4d"); c.fillStyle = g; c.fillRect(MX - 20, o.y, CW + 40, o.h); c.save(); c.beginPath(); c.rect(MX - 20, o.y, CW + 40, o.h); c.clip(); c.strokeStyle = "rgba(227,190,106,.25)"; c.lineWidth = 2; for (let k = 0; k < 14; k++) { star(c, MX + k * 90, o.y + o.h / 2, 22); c.stroke(); } c.restore(); c.font = F(46, 700); c.fillStyle = "#f7e7b8"; c.textAlign = "center"; c.fillText(o.s, PW / 2, o.y + o.h / 2 + 16); }
      else if (o.t === "orn") { c.fillStyle = C.gold; c.fillRect(PW / 2 - 200, o.y, 160, 2); c.fillRect(PW / 2 + 40, o.y, 160, 2); c.save(); c.translate(PW / 2, o.y + 1); star(c, 0, 0, 12); c.fill(); c.restore(); }
      else if (o.t === "text") { c.font = o.font; c.fillStyle = o.color; c.textAlign = o.al; if (o.jw) drawJ(c, o); else c.fillText(o.s, o.x, o.y); }
    }
  }

  // عارض الصفحات: تقليب بالأزرار والسحب والأسهم، وقفز من الفهرس، وتحميل الصفحة أو العدد كاملًا صورًا (ZIP)
  let LAY = null;
  async function getLayout(id) { const x = D.issues.find(y => y.id === id); if (!x) throw new Error("العدد غير موجود"); if (LAY && LAY.x === x) return LAY; toast("جارٍ تجهيز صفحات العدد…"); LAY = await layout(x); return LAY; }
  async function flip(id, start) {
    const L = await getLayout(id); let n = start || 0;
    document.getElementById("majfb")?.remove();
    document.body.insertAdjacentHTML("beforeend", `<div id="majfb" class="majfb" role="dialog" aria-label="تصفح العدد" data-noswipe><div class="mjbar"><button class="btn s" data-fb="close" aria-label="إغلاق">✕</button><select data-fb="go" aria-label="انتقل إلى موضوع"><option value="0">الغلاف</option>${L.pages.map((p, k) => p.toc && p.first ? `<option value="${k}">فهرس العدد</option>` : "").join("")}${L.marks.map(m => `<option value="${m.page}">${esc(m.sec)} › ${esc(m.title)}</option>`).join("")}</select><span id="mjpn" class="mut"></span><button class="btn s" data-fb="png">تحميل الصفحة</button><button class="btn s" data-fb="zip">العدد صورًا</button></div><div class="mjstage"><button class="mjnav" data-fb="next" aria-label="الصفحة التالية">‹</button><canvas id="mjcv" width="${PW}" height="${PH}"></canvas><button class="mjnav" data-fb="prev" aria-label="الصفحة السابقة">›</button></div></div>`);
    const cv = document.getElementById("mjcv"), pn = document.getElementById("mjpn"), sel = document.querySelector("[data-fb=go]");
    const show_ = async k => { n = Math.max(0, Math.min(L.pages.length - 1, k)); cv.classList.remove("in"); await drawPage(cv, L, n); void cv.offsetWidth; cv.classList.add("in"); pn.textContent = "صفحة " + toAr(n + 1) + " من " + toAr(L.pages.length); };
    const fb = document.getElementById("majfb");
    fb.addEventListener("click", async e => { const b = e.target.closest("[data-fb]"); if (!b || b.tagName === "SELECT") return; const a = b.dataset.fb;
      if (a === "close") { fb.remove(); document.removeEventListener("keydown", key); } else if (a === "next") show_(n + 1); else if (a === "prev") show_(n - 1);
      else if (a === "png") cv.toBlob(bl => save(bl, `majalla-${L.x.no || L.x.id}-p${n + 1}.png`)); else if (a === "zip") zip(id); });
    sel.onchange = () => show_(+sel.value);
    const key = e => { if (!document.getElementById("majfb")) return; if (e.key === "ArrowLeft") show_(n + 1); else if (e.key === "ArrowRight") show_(n - 1); else if (e.key === "Escape") fb.querySelector("[data-fb=close]").click(); };
    document.addEventListener("keydown", key);
    let sx = null; cv.addEventListener("touchstart", e => { sx = e.touches[0].clientX; }, { passive: true }); cv.addEventListener("touchend", e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) show_(dx > 0 ? n + 1 : n - 1); sx = null; });
    show_(n);
  }
  async function zip(id) {
    const L = await getLayout(id), cv = document.createElement("canvas"), files = [];
    for (let i = 0; i < L.pages.length; i++) { toast("جارٍ رسم الصفحات " + toAr(i + 1) + " من " + toAr(L.pages.length)); await drawPage(cv, L, i); const bl = await new Promise(r => cv.toBlob(r, "image/jpeg", .9)); files.push([`majalla-${L.x.no || L.x.id}-${String(i + 1).padStart(2, "0")}.jpg`, new Uint8Array(await bl.arrayBuffer())]); }
    save(new Blob([EXT.zip(files)], { type: "application/zip" }), `majalla-${L.x.no || L.x.id}-images.zip`); toast("حُفظ العدد صورًا");
  }

  // ---------- المسودة الآلية ----------
  // تختار من المقالات والفتاوى والكتب ما يطابق كلمات الموضوع في العنوان أو القسم، دون تكرار ما نُشر في أعداد سابقة،
  // وبتنويع الكتّاب (مادة واحدة لكل كاتب في الباب، إلا الفتاوى فأغلبها لمفتٍ واحد)، ثم تبحث في نص الكتب المرشحة عن الصفحة الأنسب.
  // الركن الأدبي: من مقالات أعلام الأدب في «مقالات المكتبة العامة» (data/majalla.json ← adab)، ما وافق الموضوع أولًا، وإلا مقال أو مقالان لم ينشرا قبلُ لكاتبين مختلفين
  async function adabItems(w, skip) {
    const qs = ((D && D.adab) || []).map(f => norm(f.q || "")).filter(Boolean), ids = new Set(lib.authors.filter(a => qs.some(k => norm(a.name).includes(k))).map(a => a.id));
    const L = ARTS().filter(b => bc(b) === "turath" && ids.has(b.authorId) && !skip.has(b.id) && !b.hidden), sc = b => w.reduce((n, k) => n + (norm(b.title).includes(k) ? 1 : 0), 0);
    const seen = {}, out = []; L.map(b => [b, sc(b) + Math.random() * .5]).sort((x, y) => y[1] - x[1]).forEach(([b]) => { if (out.length < 2 && !seen[b.authorId]) { seen[b.authorId] = 1; out.push({ ref: b.id, st: "adab" }); } });
    return out;
  }
  async function autoDraft(theme, except) {
    const w = norm(theme).split(/\s+/).filter(s => s.length > 1); if (!w.length) throw new Error("اكتب كلمات الموضوع");
    const skip = used(except), score = b => { const t = norm(b.title), tp = norm(topicLabel(T(b.topicId))); return w.reduce((n, k) => n + (t.includes(k) ? 3 : 0) + (tp.includes(k) ? 1 : 0), 0); };
    const pick = (list, n, per = 1) => { const seen = {}, out = []; list.map(b => [b, score(b)]).filter(([b, s]) => s > 0 && !skip.has(b.id) && !b.hidden && !b.h).sort((x, y) => y[1] - x[1] || (y[0].date || "").localeCompare(x[0].date || "")).forEach(([b]) => { if (out.length < n && (seen[b.authorId] || 0) < per) { seen[b.authorId] = (seen[b.authorId] || 0) + 1; out.push(b); } }); return out; };
    const books = async (list, n) => { const out = []; for (const b of pick(list, n * 3)) { if (out.length >= n) break; try { const bb = await loadBook(b.id); let best = 0, bp = 1; bb.pages.forEach((pg, i) => { const t = norm(pg); const s = w.reduce((m, k) => m + (t.includes(k) ? 1 : 0), 0); if (s > best) { best = s; bp = i + 1; } }); if (best) out.push({ ref: b.id, p: bp, p2: Math.min(bb.pages.length, bp + 1) }); } catch (e) { } } return out; };
    const secs = [
      { t: "مقالات العدد", items: pick(ARTS(), 4).map(b => ({ ref: b.id })) },
      { t: "فتاوى في الموضوع", items: pick(FATWAS(), 4, 4).map(b => ({ ref: b.id })) },
      { t: "من كتب مشايخ الدعوة", items: await books(BOOKS().filter(b => bc(b) === "dawah"), 2) },
      { t: "من المكتبة العامة", items: await books(BOOKS().filter(b => bc(b) === "turath" && !b.vf), 2) },
      { t: "الركن الأدبي", corner: "adab", items: await adabItems(w, skip) }
    ].filter(s => s.items.length);
    if (!secs.length) throw new Error("لم توجد مواد مطابقة؛ جرّب كلمات أخرى");
    return secs;
  }

  // ---------- الإدارة ----------
  async function admin(q) {
    await load(true);
    const L = D.issues.slice().sort((a, b) => (b.no || 0) - (a.no || 0)), id = q && q.i;
    if (id && L.some(x => x.id === id)) { ED = JSON.parse(JSON.stringify(L.find(x => x.id === id))); setTimeout(paint, 0); return `<div id="majed"></div>`; }
    const next = Math.max(0, ...L.map(x => x.no || 0)) + 1;
    return `<p class="mut">كل عدد يُبنى من مواد المكتبة نفسها (بروابطها وبنصها الأصلي)، ويمكن لصق نص جديد. اكتب الموضوع فتُعدّ المجلة مسودة آلية تراجعها وتعدّلها، ثم ترسلها للمراجعة، ويعتمدها المدير وينشرها.</p>
     <form data-form="majnew" class="relform"><div class="row"><div><label>رقم العدد</label><input name="no" type="number" min="1" value="${next}"></div><div><label>تاريخ العدد</label><input name="date" type="date" value="${today()}"></div></div>
      <label>موضوع العدد (كلمات يُبحث بها في المكتبة)</label><input name="theme" required maxlength="120" placeholder="مثل: الصيام، بر الوالدين، التوحيد">
      <label>عنوان العدد (اختياري؛ الافتراضي الموضوع)</label><input name="title" maxlength="160">
      <div class="savebar"><button class="btn p" name="auto" value="1">إنشاء مسودة آلية</button> <button class="btn" name="auto" value="0">عدد فارغ</button> <span id="majst" class="mut"></span></div></form>
     ${planBox()}
     <h3>الأعداد (${toAr(L.length)})</h3>${L.map(x => `<div class="bk"><b>العدد ${toAr(x.no || "")}: ${esc(x.title || x.theme || "")}</b><span>${esc([fmtDate(x.date), stName(x.status), (x.secs || []).reduce((n, s) => n + s.items.length, 0) + " مادة"].join(" • "))}</span> <a class="btn s" href="#/admin?t=majalla&i=${esc(x.id)}">تحرير</a> <a class="btn s" href="#/majalla/${esc(x.id)}">معاينة</a></div>`).join("") || '<p class="mut">لا أعداد بعد.</p>'}`;
  }

  // جدول الإصدار الدوري (data/majalla.json ← plan): يقرؤه tools/majalla-auto.py يوميًّا
  function planBox() {
    const pl = D.plan || {}, up = upcoming(), M = canPublish();
    return `<details class="note" ${up || pl.auto ? "" : "open"}><summary><b>الإصدار الدوري الآلي</b> ${pl.auto ? "✓ مفعّل" : "— غير مفعّل"}${up ? ` • العدد القادم ${toAr(up.no)}: «${esc(up.theme || up.title || "")}» يصدر ${esc(fmtDate(up.pub))} <a class="btn s p" href="#/admin?t=majalla&i=${esc(up.id)}">أضف إليه</a>` : ""}</summary>
     <p class="mut">قبل موعد العدد بأيام «الفتح» يُنشأ العدد القادم فيضيف إليه المدير والفريق أبوابًا ومقالات، وتصل إليه مشاركات المؤلفين والقراء للاعتماد. وفي موعده يصدر آليًّا: يبقى كل ما أُضيف، ويُستكمل ما نقص من أبواب العدد المعتادة من مواد المكتبة بموضوعه، وإن لم تُضف مشاركة صدر آليًّا كاملًا. وبعد صدوره يبقى قابلًا للتعديل للفريق أيام «التعديل»، ثم للمدير وحده.</p>
     ${M ? `<form data-form="majplan" class="relform"><label class="inl"><input type="checkbox" name="auto"${pl.auto ? " checked" : ""}> تفعيل الإصدار الآلي</label>
      <div class="row"><div><label>الدورية</label><select name="every"><option value="month"${(pl.every || "month") === "month" ? " selected" : ""}>شهرية</option>${[7, 14, 15].map(n => `<option value="${n}"${String(pl.every) === String(n) ? " selected" : ""}>كل ${toAr(n)} يومًا</option>`).join("")}</select></div>
       <div><label>يوم الصدور في الشهر</label><input name="day" type="number" min="1" max="28" value="${esc(pl.day || 1)}"></div>
       <div><label>يُفتح للمشاركات قبل الصدور بـ (أيام)</label><input name="prep" type="number" min="1" max="30" value="${esc(pl.prep || 7)}"></div>
       <div><label>التعديل بعد الصدور (أيام)</label><input name="grace" type="number" min="0" max="7" value="${esc(pl.grace ?? 2)}"></div></div>
      <label>موضوعات الأعداد القادمة بالترتيب (سطر لكل عدد؛ إن نفدت اختيرت آليًّا)</label><textarea name="themes" rows="3" placeholder="بر الوالدين&#10;طلب العلم">${esc((pl.themes || []).join("\n"))}</textarea>
      <div class="savebar"><button class="btn p">حفظ الجدول</button> <span id="majplanst" class="mut"></span></div></form>` : '<p class="mut">ضبط الجدول للمدير.</p>'}</details>`;
  }
  // مشاركات المؤلفين والقراء (admin_messages بعنوان يبدأ بـ «مشاركة للمجلة»): تُعتمد في العدد المفتوح أو يُعتذر عنها
  async function contribs() {
    const box = document.getElementById("majcontrib"); if (!box || typeof Auth === "undefined" || !Auth.sb) return;
    const { data, error } = await Auth.sb.from("admin_messages").select("id,user_id,user_name,subject,body,status,created_at").like("subject", CP + "%").eq("status", "open").order("created_at", { ascending: true }).limit(100);
    if (error) { box.innerHTML = '<p class="mut">تعذر تحميل المشاركات.</p>'; return; }
    const secs = (ED && ED.secs) || [];
    box.innerHTML = (data || []).length ? data.map(m => { const mm = m.subject.match(/\[([a-z]+)\]/), cr = mm && mm[1], t = m.subject.replace(/^[^:]*:\s*/, "");
      return `<div class="majit"><b>${esc(t)}</b> <span class="mut">${esc(m.user_name || "عضو")}${cr && cornerOf(cr) ? " • " + esc(cornerOf(cr)[1]) : ""} • ${esc(fmtDate(m.created_at))}</span><details><summary>النص (${toAr(m.body.length)} حرفًا)</summary><p style="white-space:pre-wrap">${esc(m.body)}</p></details>
       <div class="row"><select data-majcsec="${m.id}">${secs.map((sc, i) => `<option value="${i}"${cr && sc.corner === cr ? " selected" : ""}>${esc(sc.t)}</option>`).join("")}<option value="new">باب «مشاركات القراء» (جديد)</option></select><button class="btn s p" data-majact="cok" data-k="${m.id}">إضافة إلى العدد</button><button class="btn s" data-majact="cno" data-k="${m.id}">اعتذار</button></div></div>`; }).join("") : '<p class="mut">لا مشاركات جديدة.</p>';
    box._rows = data || [];
  }

  function paint() {
    const el = document.getElementById("majed"); if (!el || !ED) return; setTimeout(contribs, 0);
    const x = ED, ns = (x.secs || []).length;
    const stOpts = ST.filter(([k]) => k !== "published" || canPublish() || x.status === "published").map(([k, l]) => `<option value="${k}"${x.status === k ? " selected" : ""}>${l}</option>`).join("");
    el.innerHTML = `<p><a href="#/admin?t=majalla">كل الأعداد</a> › العدد ${toAr(x.no || "")} <a class="btn s" href="#/majalla/${esc(x.id)}">معاينة المحفوظ</a></p>
     <div class="row"><div><label>رقم العدد</label><input data-majf="no" type="number" min="1" value="${esc(x.no || "")}"></div><div><label>التاريخ</label><input data-majf="date" type="date" value="${esc(x.date || "")}"></div><div><label>الحالة</label><select data-majf="status">${stOpts}</select></div><div><label>موعد الصدور الآلي</label><input data-majf="pub" type="date" value="${esc(x.pub || "")}"></div></div>
     ${x.status === "published" ? `<p class="note">${canEdit(x) ? (x.edUntil && !canPublish() ? "يمكن تعديل هذا العدد بعد صدوره حتى " + esc(fmtDate(x.edUntil)) + " ثم يُقفل للمدير وحده." : "العدد صادر؛ تعديله متاح لك" + (x.edUntil ? " (وللفريق حتى " + esc(fmtDate(x.edUntil)) + ")" : "") + ".") : "انتهت مدة التعديل بعد الصدور؛ التعديل الآن للمدير وحده."}</p>` : x.pub ? `<p class="note">يصدر آليًّا يوم ${esc(fmtDate(x.pub))}: يبقى ما تضيفه هنا، ويُستكمل ما نقص من الأبواب المعتادة (مقالات، فتاوى، من كتب المشايخ، من المكتبة العامة، الركن الأدبي) من مواد المكتبة بموضوع «${esc(x.theme || "")}».</p>` : ""}
     ${x.status !== "published" || canEdit(x) ? `<details open><summary><b>مشاركات المؤلفين والقراء</b></summary><div id="majcontrib" class="mut">جارٍ التحميل…</div></details>` : ""}
     <label>عنوان العدد</label><input data-majf="title" maxlength="160" value="${esc(x.title || "")}">
     <div class="row"><div><label>عنوان فرعي للغلاف</label><input data-majf="sub" maxlength="200" value="${esc(x.sub || "")}"></div><div><label>التاريخ الهجري (اختياري)</label><input data-majf="hijri" maxlength="40" value="${esc(x.hijri || "")}"></div></div>
     <label>افتتاحية العدد (من إعداد المجلة)</label><textarea data-majf="intro" rows="4" maxlength="4000">${esc(x.intro || "")}</textarea>
     ${(x.secs || []).map((s, si) => `<fieldset class="majsecd"><legend><input data-majsec="${si}" value="${esc(s.t)}" maxlength="80" aria-label="اسم الباب"> <select data-majcr="${si}" aria-label="الركن"><option value="">— باب عام —</option>${CORNERS.map(c => `<option value="${c[0]}"${s.corner === c[0] ? " selected" : ""}>${esc(c[1])}</option>`).join("")}</select>${s.corner === "news" ? ` <label class="inl"><input type="checkbox" data-majlive="${si}"${s.live === "news" ? " checked" : ""}> عرض أحدث الأخبار آليًا</label>` : ""}</legend>
       ${s.items.map((it, ii) => `<div class="majit"><div><b>${toAr(ii + 1)}. ${esc(itemTitle(it))}</b>${it.auto ? ' <em class="tag">آلي</em>' : ""}${it.contrib ? ' <em class="tag">مشاركة</em>' : ""} <span class="mut">${esc(itemAuthor(it))}${it.ref ? " • " + esc(kindAr(B(it.ref) || {})) + (kindOf(B(it.ref) || {}) === "book" ? ` ص${toAr(it.p || 1)}${it.p2 > it.p ? "–" + toAr(it.p2) : ""}` : "") : " • نص ملصوق"}</span></div>
        <div class="row"><input data-majit="${si}.${ii}.title" placeholder="عنوان تحريري (اختياري؛ الأصلي: ${esc(itemOrig(it) || "—")})" value="${esc(it.title || "")}" maxlength="160">${kindOf(B(it.ref) || {}) === "book" ? `<input data-majit="${si}.${ii}.p" type="number" min="1" style="max-width:90px" value="${it.p || 1}" aria-label="من صفحة"><input data-majit="${si}.${ii}.p2" type="number" min="1" style="max-width:90px" value="${it.p2 || it.p || 1}" aria-label="إلى صفحة">` : ""}</div>
        <div class="row"><div><label>نمط العرض</label><select data-majst="${si}.${ii}">${STY.map(([k, l]) => `<option value="${k}"${styOf(it) === k ? " selected" : ""}>${l}</option>`).join("")}</select></div><div><label>المقتطف يبدأ من عبارة (اختياري)</label><input data-majit="${si}.${ii}.from" value="${esc(it.from || "")}" maxlength="200"></div><div><label>وينتهي بعبارة</label><input data-majit="${si}.${ii}.to" value="${esc(it.to || "")}" maxlength="200"></div></div>
        <textarea data-majit="${si}.${ii}.intro" rows="2" maxlength="1500" placeholder="مقدمة المجلة لهذه المادة (اختياري)">${esc(it.intro || "")}</textarea>
        <div class="majbtns"><button class="btn s" data-majact="up" data-k="${si}.${ii}" ${ii ? "" : "disabled"}>↑</button><button class="btn s" data-majact="down" data-k="${si}.${ii}" ${ii < s.items.length - 1 ? "" : "disabled"}>↓</button>${ns > 1 ? `<select data-majact="move" data-k="${si}.${ii}" aria-label="نقل إلى باب"><option value="">نقل إلى باب…</option>${x.secs.map((t, k) => k !== si ? `<option value="${k}">${esc(t.t)}</option>` : "").join("")}</select>` : ""}<button class="btn s" data-majact="rm" data-k="${si}.${ii}">إزالة من العدد</button></div></div>`).join("") || '<p class="mut">لا مواد في هذا الباب.</p>'}
       <div class="row"><input data-majadd="${si}" placeholder="أضف مادة: معرّفها أو رابطها في المكتبة (مثل ‎#/book/sv123‎)"><button class="btn s" data-majact="add" data-k="${si}">إضافة</button></div>
       <details><summary>لصق نص جديد في هذا الباب</summary><input data-majpaste="${si}.title" placeholder="العنوان" maxlength="160"><input data-majpaste="${si}.author" placeholder="الكاتب" maxlength="120"><input data-majpaste="${si}.src" placeholder="المصدر" maxlength="200"><textarea data-majpaste="${si}.text" rows="5" maxlength="40000" placeholder="النص"></textarea><button class="btn s" data-majact="paste" data-k="${si}">إضافة النص</button></details>
       <button class="btn s" data-majact="rmsec" data-k="${si}">حذف الباب من العدد</button></fieldset>`).join("")}
     <div class="row"><input id="majnewsec" placeholder="اسم باب جديد" maxlength="80"><button class="btn s" data-majact="addsec">إضافة باب</button></div>
     <details><summary>إعادة إنشاء المسودة الآلية بموضوع آخر (يستبدل الأبواب الحالية)</summary><div class="row"><input id="majretheme" value="${esc(x.theme || "")}" maxlength="120"><button class="btn s" data-majact="regen">إنشاء</button></div></details>
     <div class="savebar"><button class="btn p" data-majact="save">حفظ العدد</button> <button class="btn" data-majact="preview" title="يعرض الغلاف والفهرس وكل الصفحات بالتعديلات الحالية، ويكشف الصفحات الفارغة والمتجاوزة وغير المتوازنة">معاينة PDF قبل الاعتماد</button> <span id="majst" class="mut">${x.log && x.log.length ? "آخر تعديل: " + esc(fmtDate(x.log[x.log.length - 1].at)) : ""}</span></div>
     ${x.log && x.log.length ? `<details><summary>سجل العدد</summary><ul class="mut">${x.log.slice(-30).reverse().map(l => `<li>${esc(fmtDate(l.at))} — ${esc(l.by)}: ${esc(l.act)}</li>`).join("")}</ul></details>` : ""}`;
  }
  const at = k => { const [si, ii] = k.split(".").map(Number); return [ED.secs[si], ii, si]; };
  const who = () => (typeof Cloud !== "undefined" && Cloud.role === "admin") || (typeof GH !== "undefined" && GH.on) ? "المدير" : "محرر";
  const refOf = s => { s = String(s || "").trim(); const m = s.match(/#\/book\/([^/?#\s]+)/); const id = m ? decodeURIComponent(m[1]) : s; return B(id) ? id : ""; };

  async function persist(x, act) {
    x.log = (x.log || []).concat({ at: new Date().toISOString(), by: who(), act }).slice(-200);
    await GH.editJSON(P, d => { d = d && d.issues ? d : { v: 1, name: NAME, issues: [] }; const i = d.issues.findIndex(y => y.id === x.id); if (i >= 0) d.issues[i] = x; else d.issues.push(x); return d; }, "مجلة المكتبة: " + act + " — العدد " + (x.no || x.id));
    D = null;
  }

  document.addEventListener("submit", e => {
    const f = e.target.closest("[data-form=majq],[data-form=majiq]"); if (!f) return; e.preventDefault(); e.stopImmediatePropagation();
    const q = String(new FormData(f).get("q") || "").trim();
    if (f.dataset.form === "majq") { location.hash = "#/majalla" + (q ? "?q=" + encodeURIComponent(q) : ""); return; }
    // البحث داخل العدد: يميّز المواد المطابقة ويخفي غيرها، ويقفز إلى أولها
    const w = norm(q).split(/\s+/).filter(Boolean), its = [...document.querySelectorAll(".majitem")]; let n = 0;
    its.forEach(el => { const ok = !w.length || w.every(k => norm(el.innerText).includes(k)); el.hidden = !ok; el.classList.toggle("mjhit", ok && !!w.length); if (ok && w.length) n++; });
    document.querySelectorAll(".majsec").forEach(sc => { sc.hidden = ![...sc.querySelectorAll(".majitem")].some(el => !el.hidden); });
    const r = document.getElementById("majiqr"); if (r) r.textContent = w.length ? (n ? `${toAr(n)} مادة تطابق «${q}». امسح البحث لعرض العدد كاملًا.` : "لا مواد مطابقة في هذا العدد.") : "";
    const first = its.find(el => !el.hidden && w.length); if (first) first.scrollIntoView({ behavior: "smooth" });
  }, true);

  document.addEventListener("submit", async e => {
    const f = e.target.closest("[data-form=majnew]"); if (!f) return; e.preventDefault(); e.stopImmediatePropagation();
    const fd = new FormData(f), st = f.querySelector("#majst"), auto = e.submitter ? e.submitter.value === "1" : true;
    const x = { id: "i" + Date.now().toString(36), no: +fd.get("no") || 1, date: fd.get("date") || today(), theme: String(fd.get("theme") || "").trim(), title: String(fd.get("title") || "").trim() || String(fd.get("theme") || "").trim(), status: "draft", intro: "", secs: [] };
    try { if (auto) { st.textContent = "جارٍ البحث في المكتبة وإعداد المسودة…"; x.secs = await autoDraft(x.theme, x.id); } else x.secs = [{ t: "مقالات العدد", items: [] }];
      st.textContent = "جارٍ الحفظ…"; await persist(x, auto ? "إنشاء مسودة آلية بموضوع «" + x.theme + "»" : "إنشاء عدد فارغ"); location.hash = "#/admin?t=majalla&i=" + x.id; }
    catch (err) { st.textContent = "تعذر: " + err.message; }
  }, true);

  document.addEventListener("submit", async e => {
    const f = e.target.closest("[data-form=majplan]"); if (!f) return; e.preventDefault(); e.stopImmediatePropagation();
    const fd = new FormData(f), st = f.querySelector("#majplanst"), ev = fd.get("every");
    const plan = { auto: f.auto.checked ? 1 : 0, every: ev === "month" ? "month" : +ev, day: Math.min(28, Math.max(1, +fd.get("day") || 1)), prep: Math.max(1, +fd.get("prep") || 7), grace: Math.max(0, +fd.get("grace") || 0), themes: String(fd.get("themes") || "").split("\n").map(t => t.trim()).filter(Boolean) };
    st.textContent = "جارٍ الحفظ…";
    try { await GH.editJSON(P, d => { d = d && d.issues ? d : { v: 1, name: NAME, issues: [] }; d.plan = plan; return d; }, "مجلة المكتبة: جدول الإصدار الدوري"); D = null; st.textContent = "حُفظ ✓ (يعمل الإصدار الآلي يوميًّا ٦:٤١ صباحًا)"; } catch (err) { st.textContent = "تعذر: " + err.message; }
  }, true);

  document.addEventListener("submit", async e => {
    const f = e.target.closest("[data-form=majcontrib]"); if (!f) return; e.preventDefault(); e.stopImmediatePropagation();
    const st = f.querySelector("#majcst"), t = f.t.value.trim(), b = f.b.value.trim(), cr = f.cr.value; if (t.length < 3 || b.length < 30) { st.textContent = "اكتب عنوانًا ونصًّا كافيًا."; return; }
    try { const pg = typeof Members !== "undefined" ? await Members.page(Auth.user.id) : null, nm = (pg && pg.name) || Auth.user.name || "عضو";
      const { error } = await Auth.sb.from("admin_messages").insert({ user_id: Auth.user.id, user_name: nm, subject: (CP + (cr ? " [" + cr + "]" : "") + ": " + t).slice(0, 120), body: b });
      if (error) throw error; f.reset(); st.textContent = "✓ وصلت مشاركتك إلى فريق المجلة، وتصلك الإجابة في رسائلك."; } catch (err) { st.textContent = "تعذر الإرسال: " + (err.message || err); }
  }, true);

  document.addEventListener("input", e => {
    const t = e.target; if (!ED || !t.closest("#majed")) return;
    if (t.dataset.majf) ED[t.dataset.majf] = t.dataset.majf === "no" ? +t.value : t.value;
    else if (t.dataset.majsec) ED.secs[+t.dataset.majsec].t = t.value;
    else if (t.dataset.majcr) { const sc = ED.secs[+t.dataset.majcr]; if (t.value) sc.corner = t.value; else delete sc.corner; if (sc.corner !== "news") delete sc.live; paint(); }
    else if (t.dataset.majlive) { const sc = ED.secs[+t.dataset.majlive]; if (t.checked) sc.live = "news"; else delete sc.live; }
    else if (t.dataset.majit) { const [si, ii, k] = t.dataset.majit.split("."), it = ED.secs[+si].items[+ii]; if (k === "p" || k === "p2") it[k] = Math.max(1, +t.value || 1); else if (t.value.trim()) it[k] = t.value; else delete it[k]; }
  });

  document.addEventListener("change", e => {
    const t = e.target; if (ED && t.dataset.majst) { const [si, ii] = t.dataset.majst.split(".").map(Number); ED.secs[si].items[ii].st = t.value; return; }
    if (!ED || t.dataset.majact !== "move" || t.value === "") return;
    const [s, ii] = at(t.dataset.k); ED.secs[+t.value].items.push(s.items.splice(ii, 1)[0]); paint();
  });

  document.addEventListener("click", async e => {
    const nc = e.target.closest("[data-mjnc]"); if (nc) { const k = nc.dataset.mjnc; document.querySelectorAll("[data-mjnc]").forEach(b => b.classList.toggle("x", b === nc)); document.querySelectorAll("#mjnall .mjn-g").forEach(g => { g.hidden = !!k && g.dataset.cat !== k; }); return; }
    const qb = e.target.closest("[data-mjqz]"); if (qb) { const box = qb.closest(".mjq"), ok = +qb.dataset.mjqz === +box.dataset.a; box.querySelectorAll("[data-mjqz]").forEach(b => b.classList.toggle("ok", +b.dataset.mjqz === +box.dataset.a)); if (!ok) qb.classList.add("no"); box.querySelector(".mjqr").textContent = ok ? "أحسنت! إجابة صحيحة 🌟" : "حاول مرة أخرى، والصحيحة مظللة بالأخضر."; return; }
    const g = e.target.closest("[data-majgo]"); if (g) { e.preventDefault(); const el = document.getElementById(g.dataset.majgo); if (el) el.scrollIntoView({ behavior: "smooth" }); return; }
    const el = e.target.closest("[data-majact]"); if (!el || el.tagName === "SELECT") return; e.preventDefault(); e.stopImmediatePropagation();
    const a = el.dataset.majact;
    if (a === "pdf") return window.print();
    if (a === "flip") { await load(); return flip(el.dataset.id).catch(err => toast("تعذر: " + err.message)); }
    if (a === "zip") { await load(); return zip(el.dataset.id).catch(err => toast("تعذر: " + err.message)); }
    if (a === "word") { await load(); return word(el.dataset.id); }
    if (a === "fav") { const k = "maj:" + el.dataset.id; S.favs = S.favs.includes(k) ? S.favs.filter(y => y !== k) : [...S.favs, k]; saveS(); el.textContent = S.favs.includes(k) ? "★ في المفضلة" : "☆ حفظ العدد"; return; }
    if (a === "share") { const x = D && D.issues.find(y => y.id === el.dataset.id), url = location.origin + location.pathname + "#/majalla/" + el.dataset.id, t = (D.name || NAME) + " — العدد " + ((x && x.no) || "") + ": " + ((x && x.title) || ""); if (navigator.share) navigator.share({ title: t, url }).catch(() => { }); else { navigator.clipboard.writeText(t + "\n" + url).then(() => toast("نُسخ الرابط")); } return; }
    if (!ED) return;
    const st = document.getElementById("majst");
    if (a === "preview") { try { localStorage.setItem("majpress:draft", JSON.stringify(ED)); window.open("majpress/?src=draft", "_blank", "noopener"); } catch (err) { st.textContent = "تعذر فتح المعاينة: " + err.message; } return; }
    if (a === "cok" || a === "cno") {
      const box = document.getElementById("majcontrib"), m = ((box && box._rows) || []).find(r => String(r.id) === el.dataset.k); if (!m) return;
      if (a === "cno") { const r = prompt("رسالة الاعتذار للكاتب:", "جزاك الله خيرًا على مشاركتك؛ لم تُدرج في هذا العدد."); if (r === null) return;
        const { error } = await Auth.sb.from("admin_messages").update({ reply: r, replied_at: new Date().toISOString(), status: "replied" }).eq("id", m.id); if (error) return toast(error.message); return contribs(); }
      const sel = document.querySelector(`[data-majcsec="${m.id}"]`); let si = sel ? sel.value : "new";
      if (si === "new") { si = ED.secs.findIndex(sc => sc.t === "مشاركات القراء"); if (si < 0) { ED.secs.push({ t: "مشاركات القراء", items: [] }); si = ED.secs.length - 1; } }
      ED.secs[+si].items.push({ title: m.subject.replace(/^[^:]*:\s*/, ""), author: m.user_name || "", src: "مشاركة في مجلة المكتبة", text: m.body, contrib: { mid: m.id, uid: m.user_id } });
      try { await persist(ED, "اعتماد مشاركة: " + m.subject.replace(/^[^:]*:\s*/, "")); await Auth.sb.from("admin_messages").update({ reply: "قُبلت مشاركتك في العدد " + (ED.no || "") + " من مجلة المكتبة. جزاك الله خيرًا.", replied_at: new Date().toISOString(), status: "replied" }).eq("id", m.id); toast("أُضيفت إلى العدد وحُفظ."); paint(); } catch (err) { st.textContent = "تعذر: " + err.message; }
      return;
    }
    if (a === "up" || a === "down") { const [s, ii] = at(el.dataset.k), j = a === "up" ? ii - 1 : ii + 1; [s.items[ii], s.items[j]] = [s.items[j], s.items[ii]]; paint(); }
    else if (a === "rm") { const [s, ii] = at(el.dataset.k); s.items.splice(ii, 1); paint(); }
    else if (a === "rmsec") { if (!ED.secs[+el.dataset.k].items.length || confirm("حذف الباب وما فيه من العدد؟ (لا تُحذف المواد من المكتبة)")) { ED.secs.splice(+el.dataset.k, 1); paint(); } }
    else if (a === "addsec") { const v = (document.getElementById("majnewsec").value || "").trim(); if (v) { ED.secs.push({ t: v, items: [] }); paint(); } }
    else if (a === "add") { const si = +el.dataset.k, inp = document.querySelector(`[data-majadd="${si}"]`), id = refOf(inp.value); if (!id) { st.textContent = "لم يُعثر على هذه المادة في المكتبة."; return; }
      if (ED.secs.some(s => s.items.some(i => i.ref === id))) { st.textContent = "هذه المادة موجودة في العدد."; return; }
      const prev = used(ED.id); ED.secs[si].items.push(kindOf(B(id)) === "book" ? { ref: id, p: 1, p2: 1 } : { ref: id }); paint(); document.getElementById("majst").textContent = prev.has(id) ? "تنبيه: نُشرت هذه المادة في عدد سابق." : "أُضيفت."; }
    else if (a === "paste") { const si = el.dataset.k, v = k => (document.querySelector(`[data-majpaste="${si}.${k}"]`).value || "").trim(), text = v("text");
      if (!text || !v("title")) { st.textContent = "اكتب العنوان والنص."; return; } ED.secs[+si].items.push({ title: v("title"), author: v("author"), src: v("src"), text }); paint(); }
    else if (a === "regen") { const th = (document.getElementById("majretheme").value || "").trim(); st.textContent = "جارٍ إعداد المسودة…"; try { ED.secs = await autoDraft(th, ED.id); ED.theme = th; paint(); } catch (err) { st.textContent = err.message; } }
    else if (a === "save") {
      const was = (D && D.issues || []).find(y => y.id === ED.id) || ED;
      if (ED.status === "published" && !canPublish() && !(was.status === "published" && canEdit(was))) { st.textContent = was.status === "published" ? "انتهت مدة التعديل بعد الصدور؛ التعديل للمدير وحده." : "النشر للمدير وحده؛ اختر «قيد المراجعة»."; return; }
      el.disabled = true; st.textContent = "جارٍ الحفظ…";
      try { await persist(ED, "حفظ (" + stName(ED.status) + ")"); st.textContent = "حُفظ ✓"; } catch (err) { st.textContent = "تعذر الحفظ: " + err.message; }
      el.disabled = false;
    }
  }, true);

  const favCards = () => { if (!D) return ""; const L = D.issues.filter(x => S.favs.includes("maj:" + x.id) && x.status === "published"); return L.length ? `<h3>أعداد المجلة</h3>${L.map(x => `<a class="bk" href="#/majalla/${esc(x.id)}"><b>العدد ${toAr(x.no || "")}: ${esc(x.title || "")}</b><span>${esc(fmtDate(x.date))}</span></a>`).join("")}` : ""; };
  return { view: show, admin, load, favCards };
})();
