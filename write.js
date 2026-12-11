/* ركن «اكتب في المكتبة» (#/write) — للإدارة وفريق التحرير (M1 من توجيه المالك 94689775 و94700639):
   المؤلف يضع العنوان والنص فقط، والمكتبة تتولى التجهيز: تنظيف النص، كشف العناوين الداخلية (## بصيغة
   الاستيراد المعتمدة)، تقسيم الصفحات، ملخص، زمن قراءة — ثم معاينة بقالب المقال نفسه، ثم اعتماد المؤلف
   (شرط، 94702755)، ثم النشر بيد المحرر البشري لا آليًّا إلى data/articles/ بشكل المقالات المستوردة نفسه
   (فتعمل الخريطة والخلاصة وSEO تلقائيًّا). المقالات الوليدة تُوسم علنًا «من إنتاج المكتبة».
   M2 لاحقًا: بوابة ذاتية للمشايخ المسجلين بحساباتهم. */
const WRITE = (() => {
  const FILE = "data/drafts.json";
  const staff = () => (typeof isAdmin === "function" && isAdmin()) || (typeof Cloud !== "undefined" && Cloud.staff && Cloud.staff());
  const KINDS = [["article", "مقال"], ["fatwa", "فتوى"], ["research", "بحث"]];
  const STAT = { draft: "مسودة", prepped: "مهيأة — تُعرض على المؤلف", approved: "اعتمدها المؤلف — جاهزة للنشر", published: "منشورة", archived: "مؤرشفة" };
  const today = () => new Date().toISOString().slice(0, 10);
  let D = null;
  async function load(fresh) {
    if (D && !fresh) return D;
    try { const r = await fetch(FILE + "?t=" + Date.now(), { cache: "no-cache" }); D = r.ok ? await r.json() : { v: 1, items: [] }; } catch (e) { D = { v: 1, items: [] }; }
    if (!D || !Array.isArray(D.items)) D = { v: 1, items: [] };
    return D;
  }
  const save = (fn, msg) => GH.editJSON(FILE, o => { o = o && Array.isArray(o.items) ? o : { v: 1, items: [] }; fn(o); return o; }, msg, true).then(() => { D = null; });

  /* التجهيز الآلي: تنظيف + كشف عناوين + تقسيم صفحات (~4500 حرف كالاستيراد) + ملخص */
  const HPAT = /^(?:\(?[0-9٠-٩]{1,3}\)?[\s:.\-–]|أولًا|ثانيًا|ثالثًا|رابعًا|خامسًا|سادسًا|سابعًا|ثامنًا|تاسعًا|عاشرًا|الحكم|المطلب|المسألة|الفائدة|الفوائد|القاعدة|الفصل|الباب|المبحث|المقدمة|تمهيد|السؤال|الجواب|خاتمة|أولاً|ثانياً|ثالثاً|رابعاً|خامساً)/;
  function prep(text) {
    let ls = String(text || "").replace(/\r/g, "").split("\n").map(l => l.replace(/[ \t]+$/g, ""));
    ls = ls.filter((l, i, a) => l.trim() || (a[i - 1] || "").trim()); // طي الفراغات المتتالية
    const seen = new Set();
    ls = ls.filter(l => { const t = l.trim(); if (!t) return true; const k = t.slice(0, 80); if (seen.has(k) && t.length < 120) return false; seen.add(k); return true; }); // إزالة التكرار
    ls = ls.map(l => { const t = l.trim(); return t.length >= 4 && t.length <= 90 && !/[.،؛:!؟…"»\(]$/.test(t) && HPAT.test(t) ? "## " + t : t; });
    const pages = []; let cur = "";
    for (const l of ls) { if (cur.length + l.length > 4500 && cur.trim()) { pages.push(cur); cur = ""; } cur = cur ? cur + "\n" + l : l; }
    if (cur.trim()) pages.push(cur);
    const words = pages.join(" ").split(/\s+/).filter(Boolean).length;
    const first = (pages[0] || "").split("\n").find(l => l.trim() && !l.startsWith("## ")) || "";
    return { pages, words, summary: first.slice(0, 180).trim(), heads: ls.filter(l => l.startsWith("## ")).length };
  }

  function view(q) {
    if (!staff()) { view('<section class="drft"><h1>📝 اكتب في المكتبة</h1><p class="mut">هذا الركن خاص بالإدارة وفريق التحرير: إدخال مقالات المؤلفين وتجهيزها ونشرها بعد اعتمادها. سجّل الدخول بحساب الإدارة من <a href="#/account">حسابي</a>.</p></section>'); return; }
    const tab = (q && q.t) || "list";
    view(`<section class="drft"><h1>📝 اكتب في المكتبة</h1>
<p class="mut">المؤلف يضع العنوان والنص فقط؛ نجهّز وننسّق بقوالب المكتبة، ثم يُعرض عليه ليعتمد، ثم ينشره المحرر. <span class="src-note">تُوسم علنًا: من إنتاج المكتبة</span></p>
<div class="tabs"><a class="chip${tab === "list" ? " on" : ""}" href="#/write">المسودات</a><a class="chip${tab === "new" ? " on" : ""}" href="#/write?t=new">＋ مادة جديدة</a></div>
<div id="wrout"><p class="mut">جارٍ التحميل…</p></div></section>`);
    load(true).then(() => tab === "new" ? form() : list());
  }

  async function list() {
    const out = $("#wrout"); if (!out) return;
    const d = await load();
    const items = d.items.filter(x => x.status !== "archived").sort((a, b) => (b.at || "").localeCompare(a.at || ""));
    if (!items.length) { out.innerHTML = '<p class="mut">لا مسودات بعد. ابدأ من «＋ مادة جديدة».</p>'; return; }
    out.innerHTML = items.map(x => {
      const kn = (KINDS.find(k => k[0] === x.kind) || KINDS[0])[1];
      return `<div class="wrcard"><div class="wrt"><b>${esc(x.title)}</b> <span class="mut">${esc(A(x.authorId).name)} • ${kn} • ${esc(x.date || "")}</span></div>
<div class="wrs">${esc(STAT[x.status] || x.status)}${x.prep ? ` — ${toAr(x.prep.heads)} عنوانًا داخليًا، ${toAr(Math.max(1, Math.round(x.prep.words / 200)))} د قراءة` : ""}${x.pub ? ` — <a href="#/book/${x.pub}/1">منشورها</a>` : ""}</div>
<div class="row">
<button class="btn s" data-wr="prev" data-id="${x.id}">معاينة</button>
${x.status === "draft" ? `<button class="btn s" data-wr="prep" data-id="${x.id}">جهّز</button>` : ""}
${x.status === "prepped" ? `<button class="btn s" data-wr="copy" data-id="${x.id}">نسخ النص المنسق</button> <button class="btn s" data-wr="sent" data-id="${x.id}">اعتمد المؤلف</button>` : ""}
${x.status === "approved" ? `<button class="btn p" data-wr="pub" data-id="${x.id}">نشر</button>` : ""}
<button class="btn s" data-wr="edit" data-id="${x.id}">تعديل</button>
<button class="btn s" data-wr="arch" data-id="${x.id}">أرشفة</button>
</div></div>`;
    }).join("");
  }

  function form(x) {
    const out = $("#wrout"); if (!out) return;
    const authOpts = [...lib.authors].sort((a, b) => a.name.localeCompare(b.name, "ar")).map(a => `<option value="${a.id}"${x && x.authorId === a.id ? " selected" : ""}>${esc(a.name)}</option>`).join("");
    const topOpts = lib.topics.filter(t => t.for === "articles").map(t => `<option value="${t.id}"${x && x.topicId === t.id ? " selected" : ""}>${esc(t.name)}</option>`).join("");
    out.innerHTML = `<form id="wrf" class="drff">
${x ? `<input type="hidden" name="id" value="${esc(x.id)}">` : ""}
<label>العنوان<input type="text" name="title" required maxlength="200" value="${x ? esc(x.title) : ""}"></label>
<div class="row"><div><label>المؤلف</label><select name="authorId" required>${authOpts}</select></div>
<div><label>النوع</label><select name="kind">${KINDS.map(([k, t]) => `<option value="${k}"${x && x.kind === k ? " selected" : ""}>${t}</option>`).join("")}</select></div>
<div><label>الموضوع</label><select name="topicId">${topOpts}</select></div></div>
<label>التاريخ<input type="date" name="date" value="${x ? esc(x.date || "") : today()}"></label>
<label>النص (كما وصل من المؤلف)<textarea name="text" rows="14" required>${x ? esc(x.text) : ""}</textarea></label>
<button class="btn p" type="submit">${x ? "حفظ التعديل" : "حفظ المسودة"}</button> <span id="wrst" class="mut" role="status"></span></form>`;
    $("#wrf").addEventListener("submit", async e => {
      e.preventDefault(); const st = $("#wrst"), fd = new FormData(e.target), id = fd.get("id") || ("d" + Date.now().toString(36));
      st.textContent = "يحفظ…";
      try {
        await save(o => {
          const it = { id, title: String(fd.get("title")).trim(), authorId: fd.get("authorId"), kind: fd.get("kind"), topicId: fd.get("topicId"), date: fd.get("date") || today(), text: String(fd.get("text")), at: today() };
          const i = o.items.findIndex(x => x.id === id);
          if (i >= 0) o.items[i] = Object.assign({}, o.items[i], it, { status: "draft", prep: null }); else o.items.push(Object.assign({ status: "draft" }, it));
        }, "مسودة مؤلف: «" + String(fd.get("title")).trim().slice(0, 60) + "»");
        st.textContent = "✓ حُفظت"; setTimeout(() => { location.hash = "#/write"; }, 600);
      } catch (e2) { st.textContent = "تعذّر: " + (e2.message || e2); }
    });
  }

  function previewHtml(x) {
    const b = { id: "draft-" + x.id, title: x.title, authorId: x.authorId, topicId: x.topicId, type: "article", fa: x.kind === "fatwa" ? 1 : 0, pages: x.prep.pages, date: x.date };
    const mins = Math.max(1, Math.round(x.prep.words / 200));
    return `<article class="paper art"><div class="ahead"><nav class="acrumb" aria-label="موضع الصفحة"><a>الرئيسية</a> <span aria-hidden="true">‹</span> <a>${x.kind === "fatwa" ? "الفتاوى" : "المقالات"}</a> <span aria-hidden="true">‹</span> <a>${esc(T(x.topicId).name)}</a></nav><h1>${esc(x.title)}</h1><div><a>${esc(A(x.authorId).name)}</a>${x.date ? " • " + esc(fmtDate(x.date)) : ""} • <a>${esc(T(x.topicId).name)}</a> • القراءة ${toAr(mins)} د • <span class="src-note">من إنتاج المكتبة</span></div>${x.prep.summary ? `<p class="rsum">${esc(x.prep.summary)}…</p>` : ""}</div>${x.prep.pages.map((p, i) => `<div class="rd" data-id="${b.id}" data-p="${i + 1}">${pageHtml(p, "", [], b)}</div>`).join("")}</article>`;
  }

  async function act(a, id, el) {
    const d = await load(), x = d.items.find(z => z.id === id); if (!x) return;
    if (a === "edit") { location.hash = "#/write?t=new"; setTimeout(() => form(x), 700); return; }
    if (a === "prev") { if (!x.prep) { toast("جهّزها أولًا."); return; } openSheet("معاينة بقالب المقال — «" + x.title + "»", previewHtml(x)); return; }
    if (a === "copy") { try { await navigator.clipboard.writeText(x.prep.pages.join("\n")); toast("نُسخ النص المنسق — أرسله للمؤلف للاعتماد"); } catch (e) { toast("تعذّر النسخ"); } return; }
    if (a === "arch") { if (!confirm("أرشفة المسودة؟")) return; await save(o => { const z = o.items.find(z => z.id === id); if (z) z.status = "archived"; }, "أرشفة مسودة «" + x.title.slice(0, 60) + "»"); list(); return; }
    if (a === "prep") {
      el.disabled = true; el.textContent = "يجهّز…";
      try { const p = prep(x.text); await save(o => { const z = o.items.find(z => z.id === id); if (z) { z.prep = p; z.status = "prepped"; } }, "تجهيز مسودة «" + x.title.slice(0, 60) + "» (" + p.heads + " عناوين)"); toast("جُهّزت: " + toAr(p.heads) + " عناوين داخلية، " + toAr(p.pages.length) + " صفحة"); list(); }
      catch (e) { el.disabled = false; el.textContent = "جهّز"; toast("تعذّر: " + (e.message || e)); }
      return;
    }
    if (a === "sent") {
      if (!confirm("تأكيد أن المؤلف اعتمد النص المعروض عليه؟ لا نشر قبل هذا الاعتماد.")) return;
      await save(o => { const z = o.items.find(z => z.id === id); if (z) { z.status = "approved"; z.approvedAt = today(); } }, "اعتماد المؤلف لمسودة «" + x.title.slice(0, 60) + "»"); list(); return;
    }
    if (a === "pub") {
      if (x.status !== "approved") { toast("النشر يتطلب اعتماد المؤلف أولًا."); return; }
      if (!confirm("نشر «" + x.title + "» للجمهور؟ القرار الأخير للمحرر.")) return;
      el.disabled = true; el.textContent = "ينشر…";
      try {
        const f = (x.date || today()).slice(0, 7), idx = await fetch("data/articles/index.json?t=" + Date.now(), { cache: "no-cache" }).then(r => r.ok ? r.json() : { items: [] });
        let nid; do { nid = "az" + Date.now().toString(36).slice(-5) + Math.floor(Math.random() * 36).toString(36); } while ((idx.items || []).some(i => i.id === nid));
        const t0 = today();
        await GH.editJSON("data/articles/" + f + ".json", o => { o = o || {}; o[nid] = { pages: x.prep.pages }; return o; }, "نشر مادة مؤلف «" + x.title.slice(0, 60) + "»", true);
        await GH.editJSON("data/articles/index.json", o => {
          o = o || { v: 1, items: [] }; o.items = o.items || [];
          o.items.push(Object.assign({ id: nid, t: x.title, a: x.authorId, tp: x.topicId, c: "من إنتاج المكتبة", d: x.date || t0, f, n: x.prep.pages.length, ad: t0, sum: x.prep.summary || undefined }, x.kind === "fatwa" ? { fa: 1 } : {}));
          return o;
        }, "فهرسة مادة مؤلف «" + x.title.slice(0, 60) + "»", true);
        await save(o => { const z = o.items.find(z => z.id === id); if (z) { z.status = "published"; z.pub = nid; } }, "إغلاق مسودة منشورة «" + x.title.slice(0, 60) + "»");
        toast("نُشرت: " + nid); list();
      } catch (e) { el.disabled = false; el.textContent = "نشر"; toast("تعذّر النشر: " + (e.message || e)); }
      return;
    }
  }

  document.addEventListener("click", e => { const el = e.target.closest("[data-wr]"); if (el) act(el.dataset.wr, el.dataset.id, el); });
  return { view };
})();
if (typeof window !== "undefined") window.WRITE = WRITE;
