/* ركن «صياغة المنشورات» (#/draft) — للإدارة: يُدخل الموضوع والفكرة وعناصر المنشور فيخرج بثلاث صياغات
   (مختصرة ومتوسطة ومطولة) مستدلة من مكتبة الدعوة السلفية أولًا ثم المكتبة العامة، بمسار المساعد العلمي نفسه
   (AI.viaServer في askx.js، والوضع draft في search.js/MODES). توجيه المالك 94302726 و94306628:
   يظهر في المنشور التأثر بالثروة العلمية والمنهج السلفي وقضايا الفرقان ووجهة نظر الدعوة من غير تصريح بذلك. */
const DRAFT = (() => {
  let AB = null;
  const NAMES = ["مختصرة", "متوسطة", "مطولة"];
  const staff = () => (typeof isAdmin === "function" && isAdmin()) || (typeof Cloud !== "undefined" && Cloud.staff && Cloud.staff());
  function page(q) {
    if (!staff()) { view('<section class="drft"><h1>✍️ صياغة المنشورات</h1><p class="mut">هذا الركن خاص بالإدارة: يصنع مسودات منشورات مستدلة من نصوص المكتبة. سجّل الدخول بحساب الإدارة من <a href="#/account">حسابي</a>.</p></section>'); return; }
    view(`<section class="drft"><h1>✍️ صياغة المنشورات</h1>
<p class="lead">اكتب الموضوع والفكرة وعناصر المنشور؛ يبحث المساعد في مكتبة الدعوة السلفية أولًا ثم في المكتبة العامة، ويصوغ ثلاث مسودات — مختصرة ومتوسطة ومطولة — بالاستدلالات في مواضعها، جاهزة لمراجعتك ثم النشر في صفحاتك.</p>
<form id="drff" class="drff">
<label>الموضوع<input type="text" name="topic" required maxlength="200" placeholder="مثل: فضل طلب العلم"></label>
<label>الفكرة وأهم ما تتصوره في المنشور<textarea name="idea" rows="3" required maxlength="2000" placeholder="الفكرة المركزية، وما تريد أن يخرج به القارئ"></textarea></label>
<label>عناصر المنشور (اختياري)<textarea name="parts" rows="3" maxlength="2000" placeholder="نقاط أو عناصر تحب أن تظهر في المنشور؛ سطر لكل عنصر"></textarea></label>
<button class="btn p" type="submit">اصنع المسودات الثلاث</button></form>
<p id="drfst" class="mut" role="status"></p>
<div id="drfout"></div></section>`);
    $("#drff").addEventListener("submit", e => { e.preventDefault(); run(new FormData(e.target)); });
  }
  function promptOf(fd) {
    let p = "الموضوع: " + String(fd.get("topic") || "").trim() + "\nالفكرة وما أتصوره في المنشور: " + String(fd.get("idea") || "").trim();
    const parts = String(fd.get("parts") || "").trim(); if (parts) p += "\nعناصر أريدها في المنشور:\n" + parts;
    return p;
  }
  /* النسخة المعروضة والمنسوخة بلا روابط التوثيق الداخلية [[المعرف:صفحة]] (تبقى في قسم الاستدلالات للمراجعة) */
  const clean = t => String(t || "").replace(/\[\[[^\]]+\]\]/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  function card(name, text, id) {
    return `<div class="drfc"><div class="drfh"><b>${esc(name)}</b><span class="mut">${toAr(clean(text).length)} حرفًا</span><button type="button" class="btn s" data-drf="${id}">📋 نسخ</button></div><div class="drfb" id="${id}">${md(clean(text))}</div></div>`;
  }
  function paint(out, ans, searches) {
    const chunks = String(ans || "").split(/^===\s*$/m).map(x => x.trim()).filter(Boolean);
    let html = "", refs = "";
    if (chunks.length >= 3) {
      chunks.slice(0, 3).forEach((c, i) => { html += card("الصياغة " + NAMES[i], c, "drf" + i); });
      refs = chunks.slice(3).join("\n===\n").replace(/^الاستدلالات\s*:?\s*/, "").trim();
    } else html = card("المسودة", String(ans || ""), "drf0");
    out.innerHTML = html +
      (refs ? `<details class="drfrefs"><summary>الاستدلالات ومصادرها (لمراجعة الإدارة، لا تُنشر)</summary><div class="drfb">${md(refs)}</div></details>` : "") +
      (searches && searches.length ? `<p class="mut drfsrc">بحث المساعد في المكتبة عن: ${searches.slice(0, 8).map(esc).join("، ")}</p>` : "");
  }
  async function run(fd) {
    const st = $("#drfst"), out = $("#drfout"); if (!st || !out) return;
    out.innerHTML = ""; if (AB) AB.abort(); AB = new AbortController();
    const o = { turns: [{ role: "user", content: promptOf(fd) }], mode: "draft", signal: AB.signal, onText: t => { st.textContent = "يكتب المسودات… (" + toAr(t.length) + " حرفًا)"; }, onStatus: s => { st.textContent = s; } };
    try { const ans = await AI.viaServer(o); st.textContent = ""; paint(out, ans, o.searches); }
    catch (e) { st.textContent = (e && (e.message || e.reason)) || "تعذرت الصياغة، أعد المحاولة."; if (e && e.text) paint(out, e.text, o.searches); }
  }
  /* نسخ المسودة كنص عادي جاهز للصق في صفحات التواصل */
  document.addEventListener("click", e => { const b = e.target && e.target.closest ? e.target.closest("[data-drf]") : null; if (!b) return; const el = document.getElementById(b.getAttribute("data-drf")); if (!el) return;
    navigator.clipboard.writeText(el.innerText.trim()).then(() => toast("✓ نُسخت المسودة"), () => toast("تعذر النسخ")); });
  return { view: page };
})();
