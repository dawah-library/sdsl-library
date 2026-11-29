/* ركن «ادعم الموقع» (#/support) — هيكل بلا ربط بأي بوابة دفع.
   - النصوص الشرعية (آيات وأحاديث) من بياناتنا: tools/support-build.py ← data/support.json (الآية من uthmani.json، والحديث بلفظ كتابه ومطلعه ورقمه).
   - الحقول التحريرية (الجهة المستلمة، نص البوابة، البيانات البنكية) فارغة في الأصل وتُملأ من «الإدارة ← دعم الموقع»؛ لا يُكتب في الشيفرة شيء منها.
   - «طلب بيانات الدعم»: للعضو المسجّل رسالة تصل صندوق الإدارة (admin_messages)، ولغيره رابط واتساب إدارة المكتبة. لا تُجمع بيانات مالية.
   - لا أرقام ولا وعود لم تُحدَّد. */
const SUP = (() => {
  let D = null;
  const load = async () => D || (D = await fetch("data/support.json", { cache: "no-cache" }).then(r => r.json()).catch(() => ({ verses: [], hadiths: [], bank: {} })));
  const bank = b => b && b.show && (b.holder || b.bank || b.iban);
  async function view_(q) {
    D = null; const d = await load(), b = d.bank || {}, signed = typeof Auth !== "undefined" && Auth.user;
    view(`<section class="sup page"><h2>🤲 ادعم الموقع</h2>
      <p class="supsal"><b>السلام عليكم ورحمة الله وبركاته</b></p>
      <p>الصدقة والإنفاق في سبيل الله من أعظم القربات، ومن أبواب الخير العظيمة الإنفاق في خدمة العلم النافع ونشره، ولا سيما تراث الدعوة السلفية الذي يحتاج إلى دعم ليبلغ الناس.</p>
      <h3>من الكتاب</h3>${(d.verses || []).map(v => `<blockquote class="supv"><span class="ptq">﴿${esc(v.t)}﴾</span><small>سورة ${esc(v.n)}، الآية ${toAr(v.a)}</small></blockquote>`).join("")}
      <h3>من السنة</h3>${(d.hadiths || []).map(h => `<blockquote class="suph"><small>${esc(h.lead || "")}</small><p>${esc(h.t)}</p><small>${esc(h.bn)} (${toAr(h.n)}) • <a href="#/hadith/k/${esc(h.b)}/${esc(String(h.id))}">اقرأ الحديث بسنده وأحكام المحدّثين</a></small></blockquote>`).join("")}
      <h3>كيف يصل دعمك إلى الموقع</h3>
      <p>يصل الدعم إلى الموقع إما عبر بوابة دفع، أو بطلب بيانات الحساب ممن يتولّى ذلك في إدارة المكتبة.</p>
      ${d.gateway ? `<div class="supbox"><b>بوابة الدفع</b><p>${esc(d.gateway)}</p></div>` : '<div class="supbox"><b>بوابة الدفع</b><p class="mut">قيد الإعداد، وسيُعلن عنها هنا بإذن الله.</p></div>'}
      <div class="supbox"><b>الحساب البنكي</b>${bank(b) ? `<dl>${b.holder ? `<dt>اسم صاحب الحساب</dt><dd>${esc(b.holder)}</dd>` : ""}${b.bank ? `<dt>البنك</dt><dd>${esc(b.bank)}</dd>` : ""}${b.iban ? `<dt>رقم الحساب / الآيبان</dt><dd dir="ltr">${esc(b.iban)}</dd>` : ""}</dl>${b.note ? `<p class="mut">${esc(b.note)}</p>` : ""}` : '<p class="mut">سيُضاف رقم الحساب هنا لاحقًا بإذن الله. يمكنك الآن طلب بيانات الحساب بالنموذج أدناه.</p>'}</div>
      ${d.entity ? `<p class="mut">الجهة المستلمة: ${esc(d.entity)}</p>` : ""}
      <h3>اطلب بيانات الدعم</h3>
      <form data-form="supreq" class="card"><div class="row"><div><label>الاسم</label><input name="n" required maxlength="60" autocomplete="name"></div><div><label>وسيلة التواصل (بريد أو واتساب)</label><input name="c" required maxlength="80" dir="ltr"></div></div><label>ملاحظة (اختياري)</label><textarea name="m" maxlength="500"></textarea>
        <button class="btn p" style="margin-top:8px">${signed ? "أرسل الطلب إلى الإدارة" : "أرسل الطلب عبر واتساب"}</button><p class="mut">${signed ? "يصل الطلب إلى صندوق الإدارة في المكتبة." : "بلا حساب يُرسل الطلب عبر واتساب إدارة المكتبة."} لا تكتب هنا أي بيانات مصرفية أو أرقام بطاقات.</p><span id="supst" role="status"></span></form>
      <h3>كلُّ عضو مساهم</h3>
      <p>كلُّ عضو في المكتبة مساهم: يُسهم في نشر الموقع وتطويره وتوسيعه وتصحيحه، بمشاركته وملاحظاته وتصحيحاته.</p>
      <h3>أين تذهب المساهمات</h3>
      <p>تطوير البرمجيات والموقع له تكلفة. وتُجمع المساهمات في صندوق يخدم العلم النافع خارج الموقع، ويخدم طلاب العلم، ويشجّع بجوائز الطلاب المستفيدين المتفاعلين مع مسابقات الموقع واختباراته.</p>
      ${d.extra ? `<p>${esc(d.extra)}</p>` : ""}
      <p class="mut">نسأل الله أن يتقبّل منكم، وأن يجعله في ميزان حسناتكم.</p></section>`);
  }
  document.addEventListener("submit", async e => { const f = e.target.closest("[data-form=supreq]"); if (!f) return; e.preventDefault(); e.stopImmediatePropagation();
    const n = f.n.value.trim(), c = f.c.value.trim(), m = f.m.value.trim(), st = document.getElementById("supst"), body = `طلب بيانات دعم الموقع.\nالاسم: ${n}\nوسيلة التواصل: ${c}${m ? "\nملاحظة: " + m : ""}`;
    if (typeof Auth !== "undefined" && Auth.user && Auth.sb) { try { const { error } = await Auth.sb.from("admin_messages").insert({ user_id: Auth.user.id, user_name: n.slice(0, 60), subject: "طلب بيانات دعم الموقع", body }); if (error) throw error; if (st) st.textContent = "✓ وصل طلبك إلى الإدارة، جزاك الله خيرًا."; f.reset(); } catch (er) { if (st) st.textContent = "تعذّر الإرسال: " + er.message; } }
    else window.open(waLink("السلام عليكم، " + body), "_blank", "noopener"); }, true);
  // لوحة الإدارة: يملأ المشرف الحقول بنفسه (يُحفظ في data/support.json)
  async function admin(el) { D = null; const d = await load(), b = d.bank || {};
    el.innerHTML = `<form class="card" data-form="supadm"><h3>إعدادات «ادعم الموقع»</h3><p class="mut">كل ما يُكتب هنا يظهر للزوار في صفحة «ادعم الموقع». لا تُحفظ مفاتيح بوابات أو كلمات مرور هنا.</p>
      <label>الجهة المستلمة (اسمها كما يجب أن يظهر)</label><input name="entity" value="${esc(d.entity || "")}" maxlength="120">
      <label>نص بوابة الدفع (اتركه فارغًا ما دامت غير مفعّلة)</label><textarea name="gateway" maxlength="400">${esc(d.gateway || "")}</textarea>
      <fieldset><legend>الحساب البنكي</legend><label class="inl"><input type="checkbox" name="show"${b.show ? " checked" : ""}> أظهر الحساب للزوار</label>
        <label>اسم صاحب الحساب</label><input name="holder" value="${esc(b.holder || "")}" maxlength="80"><label>البنك</label><input name="bank" value="${esc(b.bank || "")}" maxlength="80"><label>رقم الحساب / الآيبان</label><input name="iban" value="${esc(b.iban || "")}" maxlength="60" dir="ltr"><label>ملاحظة</label><input name="note" value="${esc(b.note || "")}" maxlength="200"></fieldset>
      <label>فقرة إضافية في «أين تذهب المساهمات» (اختياري)</label><textarea name="extra" maxlength="600">${esc(d.extra || "")}</textarea>
      <button class="btn p">حفظ</button> <span id="supadst" role="status"></span></form>`; }
  document.addEventListener("submit", async e => { const f = e.target.closest("[data-form=supadm]"); if (!f) return; e.preventDefault(); e.stopImmediatePropagation(); const st = document.getElementById("supadst");
    try { await GH.editJSON("data/support.json", o => { o = o || {}; o.entity = f.entity.value.trim(); o.gateway = f.gateway.value.trim(); o.extra = f.extra.value.trim(); o.bank = { show: f.show.checked, holder: f.holder.value.trim(), bank: f.bank.value.trim(), iban: f.iban.value.trim(), note: f.note.value.trim() }; return o; }, "دعم الموقع: تحديث من الإدارة", false); if (st) st.textContent = "✓ حُفظ"; D = null; } catch (er) { if (st) st.textContent = er.message; } }, true);
  return { view: view_, admin };
})();
