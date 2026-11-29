/* ركن «ادعم الموقع» (#/support) — هيكل بلا ربط بأي بوابة دفع.
   - النصوص الشرعية (آيات وأحاديث) من بياناتنا: tools/support-build.py ← data/support.json (الآية من uthmani.json، والحديث بلفظ كتابه ومطلعه ورقمه).
   - الحقول التحريرية (الجهة المستلمة، نص البوابة، البيانات البنكية) فارغة في الأصل وتُملأ من «الإدارة ← دعم الموقع»؛ لا يُكتب في الشيفرة شيء منها.
   - «طلب بيانات الدعم»: للعضو المسجّل رسالة تصل صندوق الإدارة (admin_messages)، ولغيره رابط واتساب إدارة المكتبة. لا تُجمع بيانات مالية.
   - لا أرقام ولا وعود لم تُحدَّد. */
const SUP = (() => {
  let D = null;
  const load = async () => D || (D = await fetch("data/support.json", { cache: "no-cache" }).then(r => r.json()).catch(() => ({ verses: [], hadiths: [], bank: {} })));
  const PURP=["العلم النافع خارج الموقع","طلاب العلم","جوائز المسابقات والاختبارات","تطوير الموقع وبرمجياته","حيث تراه الإدارة أنفع"];
  const open_=()=>!!(D&&D.open)||(typeof isAdmin==="function"&&isAdmin());
  const sb=()=>typeof Auth!=="undefined"&&Auth.sb,me=()=>typeof Auth!=="undefined"&&Auth.user;
  const fm=(n,c)=>Number(n).toLocaleString("ar-EG",{maximumFractionDigits:2})+" "+(c||"");
  const bank = b => b && b.show && (b.holder || b.bank || b.iban);
  async function view_(q) {
    D = null; const d = await load(), b = d.bank || {}, signed = typeof Auth !== "undefined" && Auth.user;
    if (!open_()) return view(`<section class="sup page"><h2>🤲 ادعم الموقع</h2><p>هذا الركن سيُفتح قريبًا بإذن الله، وسنعلنكم عند جاهزيته. جزاكم الله خيرًا على حرصكم.</p><p><a class="btn" href="#/">الرئيسية</a></p></section>`);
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
      <form data-form="supreq" class="card"><div class="row"><div><label>الاسم</label><input name="n" required maxlength="60" autocomplete="name"></div><div><label>وسيلة التواصل (بريد أو واتساب)</label><input name="c" required maxlength="80" dir="ltr"></div></div><label>أريد أن يذهب دعمي إلى</label><select name="p">${PURP.map(x=>`<option>${x}</option>`).join("")}</select><label class="inl"><input type="checkbox" name="an"> أدعم دون ذكر اسمي</label> <label class="inl"><input type="checkbox" name="mo"> أرغب بالدعم الشهري</label><label>ملاحظة (اختياري)</label><textarea name="m" maxlength="500"></textarea>
        <button class="btn p" style="margin-top:8px">${signed ? "أرسل الطلب إلى الإدارة" : "أرسل الطلب عبر واتساب"}</button><p class="mut">${signed ? "يصل الطلب إلى صندوق الإدارة في المكتبة." : "بلا حساب يُرسل الطلب عبر واتساب إدارة المكتبة."} لا تكتب هنا أي بيانات مصرفية أو أرقام بطاقات.</p><span id="supst" role="status"></span></form>
      <h3>كلُّ عضو مساهم</h3>
      <p>كلُّ عضو في المكتبة مساهم: يُسهم في نشر الموقع وتطويره وتوسيعه وتصحيحه، بمشاركته وملاحظاته وتصحيحاته.</p>
      <h3>أين تذهب المساهمات</h3>
      <p>تطوير البرمجيات والموقع له تكلفة. وتُجمع المساهمات في صندوق يخدم العلم النافع خارج الموقع، ويخدم طلاب العلم، ويشجّع بجوائز الطلاب المستفيدين المتفاعلين مع مسابقات الموقع واختباراته.</p>
      ${d.extra ? `<p>${esc(d.extra)}</p>` : ""}
      <div id="supled"></div>
      <p class="mut">نسأل الله أن يتقبّل منكم، وأن يجعله في ميزان حسناتكم.</p></section>`);
    ledger(); }
  document.addEventListener("submit", async e => { const f = e.target.closest("[data-form=supreq]"); if (!f) return; e.preventDefault(); e.stopImmediatePropagation();
    const n = f.n.value.trim(), c = f.c.value.trim(), m = f.m.value.trim(), st = document.getElementById("supst"), body = `طلب بيانات دعم الموقع.\nالاسم: ${n}\nوسيلة التواصل: ${c}\nوجهة الدعم: ${f.p.value}${f.an.checked ? "\nيرغب بالدعم دون ذكر اسمه" : ""}${f.mo.checked ? "\nيرغب بالدعم الشهري" : ""}${m ? "\nملاحظة: " + m : ""}`;
    if (typeof Auth !== "undefined" && Auth.user && Auth.sb) { try { const { error } = await Auth.sb.from("admin_messages").insert({ user_id: Auth.user.id, user_name: n.slice(0, 60), subject: "طلب بيانات دعم الموقع", body }); if (error) throw error; if (st) st.textContent = "✓ وصل طلبك إلى الإدارة، جزاك الله خيرًا."; f.reset(); } catch (er) { if (st) st.textContent = "تعذّر الإرسال: " + er.message; } }
    else window.open(waLink("السلام عليكم، " + body), "_blank", "noopener"); }, true);

  // دفتر الشفافية: ملخص عام مجمّع + مساهماتي (لي وحدي بحكم سياسة القاعدة) + سجل المصروفات + التقارير المنشورة
  async function ledger() { const el = document.getElementById("supled"); if (!el || !sb()) { if (el) el.innerHTML = '<h3>أين ذهب المال</h3><p class="mut">يظهر هنا ملخص الإنفاق والتقارير عند تفعيل دفتر الصندوق.</p>'; return; }
    const S = sb(); let sum = null, exp = [], rep = [], mine = [], err = false;
    try { const r = await Promise.all([S.rpc("support_summary"), S.from("support_expenses").select("*").order("spent_on", { ascending: false }).limit(60), S.from("support_reports").select("*").eq("published", true).order("published_at", { ascending: false }).limit(12), me() ? S.from("support_donations").select("*").eq("user_id", Auth.user.id).order("donated_on", { ascending: false }).limit(100) : Promise.resolve({ data: [] })]);
      if (r[0].error || r[1].error) err = true; sum = r[0].data; exp = r[1].data || []; rep = r[2].data || []; mine = r[3].data || []; } catch (e) { err = true; }
    if (err) { el.innerHTML = '<h3>أين ذهب المال</h3><p class="mut">دفتر الصندوق لم يُفعَّل بعد، وسيظهر هنا بإذن الله.</p>'; return; }
    const tot = (sum && sum.donations) || [], byc = (sum && sum.expenses) || [], mx = Math.max(1, ...byc.map(x => +x.total));
    el.innerHTML = `<h3>أين ذهب المال</h3>
      <div class="supbox"><b>ملخص الصندوق (مجمّع، بلا أسماء)</b>
        <p>${tot.length ? "إجمالي ما وصل: " + tot.map(x => fm(x.total, x.currency) + " من " + toAr(x.n) + " مساهمة").join(" • ") : "لم تُسجَّل مساهمات بعد."}${sum && sum.donors ? " • عدد المساهمين: " + toAr(sum.donors) : ""}</p>
        ${byc.length ? byc.map(x => `<div class="supbar"><span>${esc(x.category)}</span><i style="width:${Math.max(4, Math.round(+x.total / mx * 100))}%"></i><em>${fm(x.total, x.currency)}</em></div>`).join("") : '<p class="mut">لم تُسجَّل مصروفات بعد.</p>'}</div>
      ${me() ? `<div class="supbox"><b>مساهماتي</b><p class="mut">لا يراها غيرك إلا إدارة المكتبة.</p>${mine.length ? `<ul class="suplist">${mine.map(x => `<li>${esc(x.donated_on)} • ${fm(x.amount, x.currency)}${x.purpose ? " • " + esc(x.purpose) : ""}${x.anonymous ? " • دون ذكر اسمك" : ""}</li>`).join("")}</ul>` : '<p class="mut">لا مساهمات مسجّلة باسمك بعد.</p>'}</div>` : '<p class="mut">سجّل دخولك لترى مساهماتك.</p>'}
      <div class="supbox"><b>سجل المصروفات</b>${exp.length ? `<ul class="suplist">${exp.map(x => `<li>${esc(x.spent_on)} • ${esc(x.category)} • ${fm(x.amount, x.currency)}${x.note ? " • " + esc(x.note) : ""}</li>`).join("")}</ul>` : '<p class="mut">لا مصروفات مسجّلة بعد.</p>'}</div>
      ${rep.length ? `<div class="supbox"><b>تقارير الشفافية</b>${rep.map(x => `<details><summary>${esc(x.title)}${x.period ? " • " + esc(x.period) : ""}</summary><p style="white-space:pre-wrap">${esc(x.body)}</p></details>`).join("")}</div>` : ""}`; }
  // لوحة الإدارة: يملأ المشرف الحقول بنفسه (يُحفظ في data/support.json)
  let admin = async function (el) { D = null; const d = await load(), b = d.bank || {};
    el.innerHTML = `<form class="card" data-form="supadm"><h3>إعدادات «ادعم الموقع»</h3><p class="mut">كل ما يُكتب هنا يظهر للزوار في صفحة «ادعم الموقع». لا تُحفظ مفاتيح بوابات أو كلمات مرور هنا.</p>
      <label class="inl"><input type="checkbox" name="open"${d.open ? " checked" : ""}> افتح صفحة «ادعم الموقع» للزوار والأعضاء (مغلقة افتراضيًا: الزر معتّم)</label>
      <label>الجهة المستلمة (اسمها كما يجب أن يظهر)</label><input name="entity" value="${esc(d.entity || "")}" maxlength="120">
      <label>نص بوابة الدفع (اتركه فارغًا ما دامت غير مفعّلة)</label><textarea name="gateway" maxlength="400">${esc(d.gateway || "")}</textarea>
      <fieldset><legend>الحساب البنكي</legend><label class="inl"><input type="checkbox" name="show"${b.show ? " checked" : ""}> أظهر الحساب للزوار</label>
        <label>اسم صاحب الحساب</label><input name="holder" value="${esc(b.holder || "")}" maxlength="80"><label>البنك</label><input name="bank" value="${esc(b.bank || "")}" maxlength="80"><label>رقم الحساب / الآيبان</label><input name="iban" value="${esc(b.iban || "")}" maxlength="60" dir="ltr"><label>ملاحظة</label><input name="note" value="${esc(b.note || "")}" maxlength="200"></fieldset>
      <label>فقرة إضافية في «أين تذهب المساهمات» (اختياري)</label><textarea name="extra" maxlength="600">${esc(d.extra || "")}</textarea>
      <button class="btn p">حفظ</button> <span id="supadst" role="status"></span></form>`; };
  document.addEventListener("submit", async e => { const f = e.target.closest("[data-form=supadm]"); if (!f) return; e.preventDefault(); e.stopImmediatePropagation(); const st = document.getElementById("supadst");
    try { await GH.editJSON("data/support.json", o => { o = o || {}; o.open = f.open.checked; o.entity = f.entity.value.trim(); o.gateway = f.gateway.value.trim(); o.extra = f.extra.value.trim(); o.bank = { show: f.show.checked, holder: f.holder.value.trim(), bank: f.bank.value.trim(), iban: f.iban.value.trim(), note: f.note.value.trim() }; return o; }, "دعم الموقع: تحديث من الإدارة", false); if (st) st.textContent = "✓ حُفظ"; D = null; } catch (er) { if (st) st.textContent = er.message; } }, true);

  async function ledAdmin(el) { const S = sb(); if (!S) return;
    el.insertAdjacentHTML("beforeend", `<div class="card"><h3>دفتر الصندوق (تسجيل يدوي، بلا معالجة دفع)</h3>
      <form data-form="supdon"><b>تسجيل مساهمة</b><div class="row"><div><label>اسم العضو (للبحث)</label><input name="q" maxlength="60" placeholder="اتركه فارغًا إن كان غير مسجّل"></div><div><label>أو اسم المساهم (نصًا)</label><input name="lb" maxlength="80"></div></div>
        <div class="row"><div><label>المبلغ</label><input name="a" type="number" step="0.01" min="0.01" required></div><div><label>العملة</label><input name="cu" value="KWD" maxlength="5" dir="ltr"></div><div><label>التاريخ</label><input name="d" type="date"></div></div>
        <label>الوجهة</label><select name="p"><option value="">—</option>${PURP.map(x => `<option>${x}</option>`).join("")}</select><label>طريقة الوصول</label><input name="me" maxlength="60"><label>ملاحظة</label><input name="no" maxlength="300"><label class="inl"><input type="checkbox" name="an"> دون ذكر اسمه</label><button class="btn p">تسجيل</button> <span id="supds" role="status"></span></form>
      <form data-form="supexp"><b>تسجيل مصروف</b><div class="row"><div><label>البند</label><input name="c" list="supcat" required maxlength="60"><datalist id="supcat">${PURP.map(x => `<option value="${x}">`).join("")}</datalist></div><div><label>المبلغ</label><input name="a" type="number" step="0.01" min="0.01" required></div><div><label>العملة</label><input name="cu" value="KWD" maxlength="5" dir="ltr"></div><div><label>التاريخ</label><input name="d" type="date"></div></div><label>البيان (على ماذا صُرف)</label><input name="no" maxlength="400"><button class="btn p">تسجيل</button> <span id="supes" role="status"></span></form>
      <form data-form="suprep"><b>نشر تقرير شفافية دوري</b><label>العنوان</label><input name="t" required maxlength="120"><label>الفترة (مثال: شهر كذا)</label><input name="pe" maxlength="40"><label>النص</label><textarea name="b" required maxlength="4000"></textarea><button class="btn p">نشر</button> <button type="button" class="btn" data-act="supdraft">ولّد مسودة من الأرقام</button> <span id="supps" role="status"></span></form></div>`); }
  document.addEventListener("click", async e => { const b = e.target.closest("[data-act=supdraft]"); if (!b) return; const f = b.closest("form"), r = await sb().rpc("support_summary"), d = r.data || {};
    f.b.value = "ملخص الفترة:\n" + ((d.donations || []).map(x => "ما وصل: " + fm(x.total, x.currency) + " (" + x.n + " مساهمة)").join("\n") || "لا مساهمات.") + "\n\nالمصروفات حسب البند:\n" + ((d.expenses || []).map(x => "- " + x.category + ": " + fm(x.total, x.currency)).join("\n") || "لا مصروفات.") + "\n\nراجع النص وأضف إليه ما تراه قبل النشر."; });
  document.addEventListener("submit", async e => { const f = e.target.closest("[data-form=supdon],[data-form=supexp],[data-form=suprep]"); if (!f) return; e.preventDefault(); e.stopImmediatePropagation(); const S = sb(), k = f.dataset.form, st = f.querySelector("span[role=status]");
    try { let r;
      if (k === "supdon") { let uid = null; const q = f.q.value.trim(); if (q) { const p = await S.from("profiles").select("id,name").ilike("name", "%" + q.replace(/[%_]/g, "") + "%").limit(5); if (p.error) throw p.error; if ((p.data || []).length !== 1) throw new Error((p.data || []).length ? "أكثر من عضو بهذا الاسم، أدق الاسم" : "لا عضو بهذا الاسم"); uid = p.data[0].id; }
        r = await S.from("support_donations").insert({ user_id: uid, donor_label: f.lb.value.trim() || null, anonymous: f.an.checked, amount: +f.a.value, currency: f.cu.value.trim().toUpperCase() || "KWD", purpose: f.p.value || null, method: f.me.value.trim() || null, note: f.no.value.trim() || null, donated_on: f.d.value || undefined }); }
      else if (k === "supexp") r = await S.from("support_expenses").insert({ category: f.c.value.trim(), amount: +f.a.value, currency: f.cu.value.trim().toUpperCase() || "KWD", note: f.no.value.trim() || null, spent_on: f.d.value || undefined });
      else r = await S.from("support_reports").insert({ title: f.t.value.trim(), period: f.pe.value.trim() || null, body: f.b.value.trim(), published: true, published_at: new Date().toISOString() });
      if (r.error) throw r.error; if (st) st.textContent = "✓ سُجّل"; f.reset(); } catch (er) { if (st) st.textContent = "تعذّر: " + (er.message || er); } }, true);
  const adm0 = admin; admin = async el => { await adm0(el); await ledAdmin(el); };
  const gate = () => load().then(() => open_());
  return { view: view_, admin, open: open_, load, gate };
})();
