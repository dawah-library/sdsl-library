/* مراجعات الكتب (REV) — توجيه الإدارة ١ ديسمبر ٢٠٢٦: زر في آخر كل كتاب يكتب فيه القارئ مراجعته:
   تقويم مسحي (حجم الكتاب، تحقيق العنوان والمقدمة، الفائدة، درجة الإعجاب) وخانة حرة (مواضع الأخطاء والمواضع المميزة)،
   تكون خاصة به كأوراقه الشخصية يعود إليها، أو عامة تُنشر في ختام الكتاب بعد اعتماد الإدارة؛ والإدارة تطالع الكل
   (الخاصة والعامة) للتصحيح وعرضها على المؤلفين. الجدول public.book_reviews بسياسات RLS (مثل المقارنات). */
const REV = (() => {
  const FIELDS = [["size", "حجم الكتاب"], ["intro", "تحقيق العنوان والمقدمة لموضوعه"], ["benefit", "الفائدة العلمية"], ["liking", "درجة الإعجاب"]];
  const ST = { private: "خاصة", pending: "بانتظار الاعتماد", approved: "معتمدة", rejected: "مرفوضة" };
  const ok = () => typeof Auth !== "undefined" && Auth.sb;
  const star = v => v ? `<span class="revstars" title="${toAr(v)} من ٥">${"★".repeat(v)}<i>${"★".repeat(5 - v)}</i></span>` : '<span class="mut">—</span>';
  const css = () => { if (document.getElementById("revcss")) return; const s = document.createElement("style"); s.id = "revcss";
    s.textContent = ".revend{margin:18px 0 6px;border-top:2px solid var(--br,#d8cfae);padding-top:12px}.revstars{color:#b8860b;letter-spacing:2px}.revstars i{color:#cbb;font-style:normal}.revcard{border:1px solid var(--br,#d8cfae);border-radius:10px;padding:10px 12px;margin:8px 0}.revcard .revr{display:flex;gap:14px;flex-wrap:wrap;font-size:.9em;margin:4px 0}.revcard .revr b{font-weight:600}.revfld{margin:8px 0}.revfld span{display:inline-block;min-width:220px}";
    document.head.appendChild(s); };
  async function my(bid) { if (!ok() || !Auth.user) return null; const { data } = await Auth.sb.from("book_reviews").select("*").eq("book_id", bid).eq("user_id", Auth.user.id).maybeSingle(); return data || null; }
  async function pubList(bid) { if (!ok()) return []; const { data } = await Auth.sb.from("book_reviews").select("user_name,size,intro,benefit,liking,notes,created_at").eq("book_id", bid).eq("is_public", true).eq("status", "approved").order("created_at", { ascending: false }).limit(20); return data || []; }
  const card = x => `<div class="revcard"><div class="row" style="justify-content:space-between"><b>${esc(x.user_name || "عضو")}</b><span class="mut">${esc(String(x.created_at || "").slice(0, 10))}</span></div>
    <div class="revr">${FIELDS.map(([k, l]) => `<span>${l}: ${star(x[k])}</span>`).join("")}</div>
    ${x.notes ? `<p style="margin:6px 0 0;white-space:pre-wrap">${esc(x.notes)}</p>` : ""}</div>`;
  // شريط ختام الكتاب: يُركّب في الصفحة الأخيرة فقط
  async function mount(b, p, n, o) {
    o = o || {}; if (o.art || !b.pages || !b.pages.length) return;
    const last = o.scroll ? p + 2 >= n : p >= n; if (!last) return;
    const paper = document.getElementById("paper"); if (!paper || document.getElementById("revend")) return;
    css();
    paper.insertAdjacentHTML("beforeend", `<section class="revend" id="revend"><h3>📝 مراجعات الكتاب</h3>
      <div id="revlst" class="mut">جارٍ التحميل…</div>
      <div class="row" style="margin-top:10px"><button class="btn p" id="revopen">اكتب مراجعتك</button><a class="btn s" href="#/reviews">مراجعاتي</a></div></section>`);
    document.getElementById("revopen").onclick = () => form(b);
    const [list, mine] = await Promise.all([pubList(b.id), my(b.id)]);
    const el = document.getElementById("revlst"); if (!el) return;
    el.className = "";
    el.innerHTML = (list.length ? list.map(card).join("") : '<p class="mut">لا مراجعات منشورة بعد؛ كن أول من يكتب مراجعته.</p>') +
      (mine ? `<p class="mut" style="margin-top:8px">لديك مراجعة ${mine.is_public ? "عامة (" + (ST[mine.status] || mine.status) + ")" : "خاصة"} على هذا الكتاب؛ يمكنك تعديلها من الزر أدناه.</p>` : "");
    const ob = document.getElementById("revopen"); if (ob && mine) ob.textContent = "عدّل مراجعتك";
  }
  async function form(b) {
    if (!Auth.user) { toast("المراجعات للأعضاء: سجّل الدخول أولًا"); location.hash = "#/account?next=" + encodeURIComponent("#/book/" + b.id + "/" + (b.pages ? b.pages.length : 1)); return; }
    const mine = await my(b.id), v = k => (mine && mine[k]) || "";
    const sel = k => `<select id="rv_${k}"><option value="">—</option>${[1, 2, 3, 4, 5].map(i => `<option value="${i}"${v(k) === i ? " selected" : ""}>${toAr(i)}</option>`).join("")}</select>`;
    const pub = mine ? !!mine.is_public : false;
    openSheet("مراجعة «" + esc(b.setTitle || b.title) + "»", `<p class="mut">مراجعتك أوراقك الشخصية: دوّن مواضع الأخطاء بأرقام صفحاتها، والمواضع المميزة، وعد إليها متى شئت. وإن اخترت «عامة» نُشرت في ختام الكتاب بعد اعتماد الإدارة.</p>
      ${FIELDS.map(([k, l]) => `<div class="revfld"><span>${l} (١–٥)</span>${sel(k)}</div>`).join("")}
      <div class="revfld"><span>ملاحظاتك ومواضع التميز أو الخلل</span></div><textarea id="rv_notes" rows="6" maxlength="6000" placeholder="مثال: ص ١٤٣ سقط سطر في النقل… • ص ٢٠١ فائدة نادرة…">${esc((mine && mine.notes) || "")}</textarea>
      <div class="revfld"><span>النطاق</span><label class="chk"><input type="radio" name="rv_pub" value="0"${pub ? "" : " checked"}> خاصة بي</label> <label class="chk"><input type="radio" name="rv_pub" value="1"${pub ? " checked" : ""}> عامة (بعد اعتماد الإدارة)</label></div>
      <p><button class="btn p" id="rvsave">حفظ المراجعة</button> ${mine ? '<button class="btn s" id="rvdel">حذف مراجعتي</button>' : ""} <span id="rvst" class="mut"></span></p>`, () => {
      document.getElementById("rvsave").onclick = async () => {
        const st = document.getElementById("rvst"); st.textContent = "جارٍ الحفظ…";
        const g = k => { const x = +document.getElementById("rv_" + k).value || 0; return x >= 1 && x <= 5 ? x : null; };
        const isPub = document.querySelector('input[name=rv_pub]:checked').value === "1";
        const row = { user_id: Auth.user.id, book_id: b.id, user_name: nm_(), size: g("size"), intro: g("intro"), benefit: g("benefit"), liking: g("liking"), notes: document.getElementById("rv_notes").value.trim() || null, is_public: isPub, status: isPub ? "pending" : "private", updated_at: new Date().toISOString() };
        const { error } = await Auth.sb.from("book_reviews").upsert(row, { onConflict: "user_id,book_id" });
        st.textContent = error ? "تعذّر: " + error.message : (isPub ? "✓ حُفظت وأُرسلت لاعتماد الإدارة" : "✓ حُفظت في أوراقك الخاصة");
        if (!error) setTimeout(() => { closeSheet(); route(); }, 900);
      };
      const del = document.getElementById("rvdel"); if (del) del.onclick = async () => { const { error } = await Auth.sb.from("book_reviews").delete().eq("id", mine.id); toast(error ? error.message : "حُذفت مراجعتك"); if (!error) { closeSheet(); route(); } };
    });
  }
  const nm_ = () => ((Auth.user && Auth.user.user_metadata) || {}).name || "";
  // «مراجعاتي»: كل مراجعات العضو (خاصتها وعامتها) يعود إليها ويعدّلها
  async function minePage() {
    if (!Auth.user) { view('<p class="note">سجّل الدخول لتطالع مراجعاتك.</p>'); return; }
    view('<p class="mut" style="padding:30px 0;text-align:center">جارٍ التحميل…</p>');
    const { data } = await Auth.sb.from("book_reviews").select("*").eq("user_id", Auth.user.id).order("updated_at", { ascending: false }).limit(100);
    const rows = (data || []).map(x => { const bk = B(x.book_id); const t = bk ? (bk.setTitle || bk.title) : x.book_id;
      return `<a class="bk" href="#/book/${x.book_id}/${bk && bk.n ? bk.n : 1}"><b>${esc(t)}</b><span>${star(x.liking)} • ${x.is_public ? "عامة — " + (ST[x.status] || x.status) : "خاصة"} • آخر تعديل ${esc(String(x.updated_at || "").slice(0, 10))}${x.notes ? " • " + esc(x.notes.slice(0, 80)) + (x.notes.length > 80 ? "…" : "") : ""}</span></a>`; });
    view(`<h2>مراجعاتي</h2><p class="mut">أوراقك على الكتب التي راجعتها؛ افتح الكتاب لتعديل مراجعتك من زر «اكتب مراجعتك» في آخره.</p>${rows.join("") || '<p class="note">لا مراجعات بعد. افتح آخر صفحة من أي كتاب واكتب مراجعتك.</p>'}`);
  }
  // إشراف الإدارة: تطالع الكل (الخاصة والعامة) للتصحيح وعرضها على المؤلفين، وتعتمد العامة أو ترفضها
  async function admin() {
    if (!isAdmin()) { view('<p class="note">للإدارة.</p>'); return; }
    view('<p class="mut" style="padding:30px 0;text-align:center">جارٍ التحميل…</p>');
    const { data } = await Auth.sb.from("book_reviews").select("*").order("created_at", { ascending: false }).limit(200);
    const row = x => { const bk = B(x.book_id); const t = bk ? (bk.setTitle || bk.title) : x.book_id;
      return `<div class="revcard"><div class="row" style="justify-content:space-between"><b>${esc(t)}</b><span class="mut">${esc(x.user_name || "عضو")} • ${esc(String(x.created_at || "").slice(0, 10))}</span></div>
      <div class="revr">${FIELDS.map(([k, l]) => `<span>${l}: ${star(x[k])}</span>`).join("")}<span>النطاق: ${x.is_public ? "عامة" : "خاصة"} • ${ST[x.status] || x.status}</span></div>
      ${x.notes ? `<p style="margin:6px 0;white-space:pre-wrap">${esc(x.notes)}</p>` : ""}
      <div class="row">${x.is_public && x.status !== "approved" ? `<button class="btn s p" data-revst="approved" data-id="${x.id}">اعتماد النشر</button>` : ""}${x.status === "approved" ? `<button class="btn s" data-revst="rejected" data-id="${x.id}">إيقاف النشر</button>` : ""}${x.is_public && x.status === "pending" ? `<button class="btn s" data-revst="rejected" data-id="${x.id}">رفض</button>` : ""}<a class="btn s" href="#/book/${x.book_id}/${bk && bk.n ? bk.n : 1}">افتح الكتاب</a></div></div>`; };
    const pend = (data || []).filter(x => x.is_public && x.status === "pending"), rest = (data || []).filter(x => !(x.is_public && x.status === "pending"));
    view(`<h2>مراجعات الكتب (إشراف)</h2><p class="mut">تصلك هنا كل المراجعات، خاصتها وعامتها، للتصحيح ولعرضها على المؤلفين؛ والعامة لا تُنشر في الكتاب إلا بالاعتماد.</p>
      ${pend.length ? `<h3>بانتظار الاعتماد (${toAr(pend.length)})</h3>` + pend.map(row).join("") : '<p class="note">لا مراجعات عامة بانتظار الاعتماد.</p>'}<h3>أحدث المراجعات</h3>${rest.map(row).join("") || '<p class="note">لا مراجعات بعد.</p>'}`);
    document.querySelectorAll("[data-revst]").forEach(btn => btn.onclick = async () => { const { error } = await Auth.sb.from("book_reviews").update({ status: btn.dataset.revst, reviewed_at: new Date().toISOString() }).eq("id", +btn.dataset.id); toast(error ? error.message : "تم"); if (!error) admin(); });
  }
  return { mount, mine: minePage, admin };
})();
