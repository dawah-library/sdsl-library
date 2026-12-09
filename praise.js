/* قالوا عن الموقع (PRAISE) — توجيه المالك ٣ ديسمبر ٢٠٢٦ (صوت 52795962):
   ركن تزكيات المشايخ والعلماء (تقريظ نصًّا أو صورة/وثيقة + اسم المزكّي وصفته العلمية ومصدره)
   وركن آراء الزوار (خانة «ما رأيك في الموقع» للعضو + إدخال يدوي للإدارة لمنشورات المنصات)،
   ولا يظهر شيء قبل اعتماد الإدارة. الجدول public.site_testimonials بسياسات RLS (مثل المراجعات). */
const PRAISE = (() => {
  const ok = () => typeof Auth !== "undefined" && Auth.sb;
  const ST = { pending: "بانتظار الاعتماد", approved: "معتمد", rejected: "مرفوض" };
  const css = () => { if (document.getElementById("praisecss")) return; const s = document.createElement("style"); s.id = "praisecss";
    s.textContent = ".przgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px;margin:12px 0}.przcard{border:1px solid var(--br,#d8cfae);border-radius:12px;padding:14px;background:var(--card,#fff)}.przcard blockquote{margin:0 0 10px;font-size:1.05em;line-height:1.9;white-space:pre-wrap}.przcard blockquote:before{content:'❞ '}.przwho{border-top:1px dashed var(--br,#d8cfae);padding-top:8px}.przwho b{color:var(--ac,#0f5c4d)}.przwho span{display:block;font-size:.85em;color:var(--mut,#777)}.przdoc{margin:0 0 10px}.przdoc img{max-width:100%;border-radius:8px;border:1px solid var(--br,#d8cfae)}.przdoc a{font-size:.85em}.przsrc{font-size:.8em;color:var(--mut,#999);margin-top:4px}.przform textarea{width:100%;box-sizing:border-box}.przsec{margin:22px 0 8px;border-right:4px solid var(--ac,#0f5c4d);padding-right:10px}";
    document.head.appendChild(s); };
  const isImg = u => /\.(png|jpe?g|webp|gif|avif)(\?|$)/i.test(u || "");
  async function list(kind) { if (!ok()) return []; const { data } = await Auth.sb.from("site_testimonials").select("*").eq("kind", kind).eq("status", "approved").order("created_at", { ascending: false }).limit(60); return data || []; }
  const scholarCard = x => `<div class="przcard">${x.doc_url ? `<div class="przdoc">${isImg(x.doc_url) ? `<img loading="lazy" src="${esc(x.doc_url)}" alt="وثيقة التزكية">` : `<a href="${esc(x.doc_url)}" target="_blank" rel="noopener">📄 وثيقة التقريظ</a>`}</div>` : ""}${x.body ? `<blockquote>${esc(x.body)}</blockquote>` : ""}<div class="przwho"><b>${esc(x.scholar_name || "")}</b>${x.scholar_title ? `<span>${esc(x.scholar_title)}</span>` : ""}</div>${x.source ? `<div class="przsrc">المصدر: ${esc(x.source)}</div>` : ""}</div>`;
  const visitorCard = x => `<div class="przcard"><blockquote>${esc(x.body || "")}</blockquote><div class="przwho"><b>${esc(x.user_name || "زائر")}</b><span>${esc(String(x.created_at || "").slice(0, 10))}${x.source ? " • " + esc(x.source) : ""}</span></div></div>`;
  async function myOpinion() { if (!ok() || !Auth.user) return null; const { data } = await Auth.sb.from("site_testimonials").select("*").eq("kind", "visitor").eq("user_id", Auth.user.id).order("created_at", { ascending: false }).limit(1); return (data || [])[0] || null; }
  async function render() {
    css();
    view(`<h2>قالوا عن الموقع</h2>
      <h3 class="przsec">تزكيات المشايخ والعلماء</h3><div id="przsch" class="przgrid"><p class="mut">جارٍ التحميل…</p></div>
      <h3 class="przsec">آراء الزوار</h3><div id="przvis" class="przgrid"><p class="mut">جارٍ التحميل…</p></div>
      <h3 class="przsec">ما رأيك في الموقع؟</h3><div id="przfrm"></div>`);
    const [sch, vis, mine] = await Promise.all([list("scholar"), list("visitor"), myOpinion()]);
    const se = document.getElementById("przsch"); if (se) se.innerHTML = sch.length ? sch.map(scholarCard).join("") : '<p class="mut">تُجمع تزكيات المشايخ والعلماء وتُنشر هنا بعد اعتماد الإدارة.</p>';
    const ve = document.getElementById("przvis"); if (ve) ve.innerHTML = vis.length ? vis.map(visitorCard).join("") : '<p class="mut">لا آراء منشورة بعد؛ كن أول من يكتب رأيه.</p>';
    const fe = document.getElementById("przfrm"); if (!fe) return;
    if (!Auth.user) { fe.innerHTML = `<p class="note">كتابة الرأي للأعضاء: <a href="#/account?next=${encodeURIComponent("#/praise")}">سجّل الدخول</a> ثم اكتب رأيك، ويُنشر بعد اعتماد الإدارة.</p>`; return; }
    fe.innerHTML = `<div class="przform card" style="padding:12px">${mine ? `<p class="mut">رأيك الحالي: ${ST[mine.status] || mine.status}${mine.status === "pending" ? " — يظهر هنا بعد الاعتماد" : ""}. كتابة رأي جديد تحل محله في قائمة الاعتماد.</p>` : ""}
      <textarea id="przbody" rows="4" maxlength="8000" placeholder="ما رأيك في الموقع؟ ما الذي أعجبك، وما الذي تقترح تحسينه؟"></textarea>
      <p style="margin:8px 0 0"><button class="btn p" id="przsend">أرسل رأيك</button> <span id="przst" class="mut"></span></p></div>`;
    document.getElementById("przsend").onclick = async () => {
      const st = document.getElementById("przst"), body = document.getElementById("przbody").value.trim();
      if (body.length < 10) { st.textContent = "اكتب رأيًا أوضح (١٠ أحرف فأكثر)"; return; }
      st.textContent = "جارٍ الإرسال…";
      const nm = ((Auth.user && Auth.user.user_metadata) || {}).name || "";
      if (mine) await Auth.sb.from("site_testimonials").delete().eq("id", mine.id);
      const { error } = await Auth.sb.from("site_testimonials").insert({ kind: "visitor", user_id: Auth.user.id, user_name: nm, body, status: "pending" });
      st.textContent = error ? "تعذّر: " + error.message : "✓ وصل رأيك، ويُنشر بعد اعتماد الإدارة";
      if (!error) setTimeout(() => render(), 1200);
    };
  }
  async function admin() {
    if (!isAdmin()) { view('<p class="note">للإدارة.</p>'); return; }
    css();
    view(`<h2>قالوا عن الموقع (إشراف)</h2>
      <div class="card" style="padding:12px;margin-bottom:14px"><h3 style="margin-top:0">إدخال يدوي</h3>
      <p class="mut">تزكية عالم (نص أو رابط صورة/وثيقة) أو رأي منشور في إحدى المنصات — يظهر مباشرة لأنه من الإدارة.</p>
      <div class="revfld"><span>النوع</span><select id="pz_kind"><option value="scholar">تزكية عالم</option><option value="visitor">رأي من منصة</option></select></div>
      <div class="revfld"><span>الاسم (المزكّي أو صاحب الرأي)</span><input id="pz_name" maxlength="120"></div>
      <div class="revfld" id="pz_titlerow"><span>الصفة العلمية</span><input id="pz_title" maxlength="200" placeholder="مثال: المشرف العام على موقع…"></div>
      <div class="revfld"><span>النص</span><textarea id="pz_body" rows="4" maxlength="8000"></textarea></div>
      <div class="revfld"><span>رابط صورة/وثيقة (اختياري)</span><input id="pz_doc" maxlength="500" dir="ltr" style="width:100%"></div>
      <div class="revfld"><span>المصدر</span><input id="pz_src" maxlength="300" placeholder="مثال: منشور فيسبوك، رسالة بريد…"></div>
      <p><button class="btn p" id="pz_add">إضافة ونشر</button> <span id="pz_st" class="mut"></span></p></div>
      <div id="przadm"><p class="mut">جارٍ التحميل…</p></div>`);
    document.getElementById("pz_kind").onchange = e => { document.getElementById("pz_titlerow").style.display = e.target.value === "scholar" ? "" : "none"; };
    document.getElementById("pz_add").onclick = async () => {
      const st = document.getElementById("pz_st"), kind = document.getElementById("pz_kind").value;
      const row = { kind, scholar_name: kind === "scholar" ? document.getElementById("pz_name").value.trim() || null : null, scholar_title: kind === "scholar" ? document.getElementById("pz_title").value.trim() || null : null, user_name: kind === "visitor" ? document.getElementById("pz_name").value.trim() || null : null, body: document.getElementById("pz_body").value.trim() || null, doc_url: document.getElementById("pz_doc").value.trim() || null, source: document.getElementById("pz_src").value.trim() || null, status: "approved", reviewed_at: new Date().toISOString() };
      if (!row.body && !row.doc_url) { st.textContent = "أدخل نصًّا أو رابط وثيقة"; return; }
      if (kind === "scholar" && !row.scholar_name) { st.textContent = "أدخل اسم المزكّي"; return; }
      st.textContent = "جارٍ الحفظ…";
      const { error } = await Auth.sb.from("site_testimonials").insert(row);
      st.textContent = error ? "تعذّر: " + error.message : "✓ أُضيف ونُشر";
      if (!error) { ["pz_name", "pz_title", "pz_body", "pz_doc", "pz_src"].forEach(i => document.getElementById(i).value = ""); load(); }
    };
    async function load() {
      const { data } = await Auth.sb.from("site_testimonials").select("*").order("created_at", { ascending: false }).limit(200);
      const el = document.getElementById("przadm"); if (!el) return;
      const row = x => `<div class="przcard"><div class="row" style="justify-content:space-between"><b>${x.kind === "scholar" ? "🎓 " + esc(x.scholar_name || "") : "💬 " + esc(x.user_name || "زائر")}</b><span class="mut">${ST[x.status] || x.status} • ${esc(String(x.created_at || "").slice(0, 10))}</span></div>
        ${x.scholar_title ? `<div class="mut" style="font-size:.85em">${esc(x.scholar_title)}</div>` : ""}${x.body ? `<p style="white-space:pre-wrap;margin:6px 0">${esc(x.body.slice(0, 300))}${x.body.length > 300 ? "…" : ""}</p>` : ""}${x.doc_url ? `<div class="przsrc">وثيقة: ${esc(x.doc_url.slice(0, 80))}</div>` : ""}${x.source ? `<div class="przsrc">المصدر: ${esc(x.source)}</div>` : ""}
        <div class="row">${x.status !== "approved" ? `<button class="btn s p" data-pzst="approved" data-id="${x.id}">اعتماد النشر</button>` : `<button class="btn s" data-pzst="rejected" data-id="${x.id}">إيقاف النشر</button>`}${x.status === "pending" ? `<button class="btn s" data-pzst="rejected" data-id="${x.id}">رفض</button>` : ""}</div></div>`;
      const pend = (data || []).filter(x => x.status === "pending"), rest = (data || []).filter(x => x.status !== "pending");
      el.innerHTML = `${pend.length ? `<h3>بانتظار الاعتماد (${toAr(pend.length)})</h3>` + pend.map(row).join("") : '<p class="note">لا شيء بانتظار الاعتماد.</p>'}<h3>أحدث المدخلات</h3>${rest.map(row).join("") || '<p class="note">لا مدخلات بعد.</p>'}`;
      document.querySelectorAll("[data-pzst]").forEach(btn => btn.onclick = async () => { const { error } = await Auth.sb.from("site_testimonials").update({ status: btn.dataset.pzst, reviewed_at: new Date().toISOString() }).eq("id", +btn.dataset.id); toast(error ? error.message : "تم"); if (!error) load(); });
    }
    load();
  }
  return { view: render, admin };
})();
