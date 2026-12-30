/* المساعد التقني (#/dev، للمدير): يكتب المدير طلب التطوير أو التعديل أو الإصلاح بلغته (إضافة قسم، تعديل واجهة، صنع أداة أو مفتاح،
   إصلاح خلل، تشغيل مهمة)، فيُحفظ في data/dev-requests.json. وجلسة Claude Code مجدولة (مرتين يوميًا) تقرأ الطلبات المعلّقة،
   فتنفّذها في المستودع وخدمات التشغيل (GitHub وVercel وSupabase) وفق قواعد HANDOFF.md، ثم تكتب ما فعلته في الطلب نفسه.
   لا يُنفَّذ الحذف ولا ما يمس حسابات الأعضاء إلا بإذن صريح في نص الطلب. */
const DEV = (() => {
  const PASTED = [];  // صور لُصقت في مربع الطلب
  const P = "data/dev-requests.json", ST = { await: ["📨", "طلب من فريق قسم ينتظر إذنك"], pending: ["⏳", "بانتظار التنفيذ"], doing: ["⚙️", "قيد التنفيذ"], done: ["✅", "نُفِّذ"], need: ["❓", "يحتاج توضيحًا"], rejected: ["⛔", "لم يُنفَّذ"], review: ["🔍", "نُفّذ وينتظر اعتمادك"], approved: ["🚀", "معتمد، جارٍ النشر"] };
  const ENG = { auto: "تلقائي (Claude ثم Gemini)", claude: "Claude", gemini: "Gemini", session: "جلسة Claude المجدولة" };
  const get = async () => { try { return JSON.parse((await GH.get(P)).text) || { items: [] }; } catch (e) { return { items: [] }; } };
  // قوالب طلبات شائعة تُملأ في المربع ثم يكمّلها المدير
  const TPL = [["إصلاح خلل", "في صفحة: …\nالمشكلة: …\nالمتوقع: …"], ["قسم أو خدمة جديدة", "أضف قسمًا/خدمة: …\nمكانه في الموقع: …\nمن يراه: الزوار / الأعضاء / المدير"], ["استيراد كتاب", "استورد كتاب «…» لـ … (من تراث أو جامع الكتب أو OpenITI)، الطبعة المفضلة: …"], ["تدقيق كتاب", "دقّق كتاب «…» على مصورته وطبّق التصحيحات القطعية"], ["تعديل نص أو بيانات", "في كتاب/مقال «…» الصفحة …: غيّر «…» إلى «…»"], ["تقرير أو إحصاء", "أريد تقريرًا عن: …"]];
  // آخر صفحة كان فيها المدير قبل فتح المساعد (يُتتبع الحاليّ والسابق لأن الموجّه قد يرسم الصفحة قبل هذا المستمع)
  const here = () => (typeof HERE === "function" ? HERE() : location.hash) || "";
  let CUR = here(), PREV = "";
  const lastPage = () => (CUR && !/^#\/(dev|ops)/.test(CUR) ? CUR : PREV) || "";
  const track = () => { const h = here(); if (h === CUR) return; if (!/^#\/(dev|ops)/.test(CUR)) PREV = CUR; CUR = h; };
  // الموقع يستعمل روابط بلا «#» (pushState)، فيُتتبع الانتقال من الموجّه نفسه
  setTimeout(() => { if (typeof route === "function" && !route.__dev) { const _r = route; window.route = route = function () { track(); return _r.apply(this, arguments); }; route.__dev = 1; } }, 0);
  window.addEventListener("popstate", track);
  // الطلبات المنجزة أو التي تنتظر جواب المدير ولم يرها بعد: تظهر شارة في الشريط الجانبي
  async function badge() { if (!(Cloud.role === "admin" || GH.token)) return; try { const o = await fetch("data/dev-requests.json?fresh=" + Date.now()).then(r => r.json()); let seen = {}; try { seen = JSON.parse(localStorage.getItem("dev_seen") || "{}"); } catch (e) { }
      const n = (o.items || []).filter(x => /^(done|need|rejected|await)$/.test(x.st) && seen[x.id] !== x.st).length, a = document.querySelector('#side a[href="#/dev"]'); if (a) { let b = a.querySelector(".devb"); if (!b) { b = document.createElement("em"); b.className = "devb"; a.appendChild(b); } b.textContent = n ? toAr(n) : ""; b.hidden = !n; } } catch (e) { } }
  setTimeout(badge, 4000);
  async function page(q) {
    if (!(Cloud.role === "admin" || GH.token)) return view('<div class="note">المساعد التقني للمدير.</div>');
    view(`<div class="cmhero"><div><h2>المساعد التقني</h2><p>اكتب ما تريد تطويره أو تعديله أو إصلاحه في الموقع، كما تكتبه لمبرمج. ينفّذه الوكيل البرمجي فور إرساله في فرع مستقل، ويعرض عليك النتيجة ورابط التعديلات، فلا يُنشر إلا باعتمادك. ويمكنك متابعة أي طلب بتعليمات إضافية كالمحادثة مع المبرمج. وللتشغيل الفوري لأي مهمة آلية: <a href="#/ops">لوحة التشغيل</a>.</p></div></div>
    <div class="chips devtpl">${TPL.map(([n, t]) => `<button class="chip" data-act="devtpl" data-t="${esc(t)}">${esc(n)}</button>`).join("")}</div>
    <form id="devf" data-form="noop" class="card"><label>الطلب</label><textarea name="t" rows="5" required maxlength="4000" placeholder="مثال: أضف في صفحة المؤلف زرًا لتنزيل قائمة كتبه بصيغة Excel"></textarea>
     <div class="row"><div><label>النوع</label><select name="k"><option value="feature">تطوير أو إضافة</option><option value="fix">إصلاح خلل</option><option value="content">محتوى وبيانات</option><option value="ops">مهمة تشغيلية (مفاتيح، مهام آلية، نشر)</option></select></div><div><label>الأولوية</label><select name="p"><option value="2">عادية</option><option value="1">عاجلة</option><option value="3">لاحقًا</option></select></div><div><label>المنفّذ</label><select name="e">${Object.entries(ENG).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select></div></div>
     <label>الصفحة المعنية (اختياري)</label><input name="u" dir="ltr" value="${esc(lastPage())}" placeholder="#/book/…">
     <label>صور توضيحية (لقطات شاشة أو تصميمات؛ اختياري، ويمكن اللصق في مربع الطلب)</label><input type="file" name="img" multiple accept="image/*"><div id="devimgs" class="axatt"></div>
     <label class="inl"><input type="checkbox" name="auto"> انشر مباشرة إن اجتاز الفحص الآلي (للتعديلات الصغيرة فقط)</label><br>
     <label class="inl"><input type="checkbox" name="del"> أأذن بالحذف أو ما يمس حسابات الأعضاء إن لزم لهذا الطلب</label><br><button class="btn p">أرسل الطلب</button> <span id="devst" class="mut"></span></form>
    <details class="card" id="devbr"><summary><b>تقارير جولات المساعد</b></summary><div class="mut">…</div></details>
    <div id="devag" class="mut"></div><h3>الطلبات</h3><div id="devl" class="mut">جارٍ التحميل…</div>`);
    fetch("data/dev-agent.json?fresh=" + Date.now()).then(r => r.ok ? r.json() : null).then(a => { const el = $("#devag"); if (!el || !a) return; const e = a.engines || {}, L = (a.runs || [])[0];
      el.innerHTML = `<p class="note">${L && !L.ok ? "⏳ تأجّل تنفيذ آخر طلب لأن الحصة المجانية للمساعد التقني نفدت اليوم؛ يُعاد الطلب تلقائيًّا بعد تجدّدها دون تدخل منك." : (L ? "المساعد التقني يعمل ✓" : "")}${L ? "<br>آخر محاولة: " + esc(new Date(L.at).toLocaleString("ar-EG")) : ""}${a.quota_until && a.quota_until > new Date().toISOString() ? "<br>يستأنف آليًّا " + esc(new Date(a.quota_until).toLocaleString("ar-EG")) + " (والطلب الجديد يُجرَّب فورًا)." : ""}</p>`; }).catch(() => { });
    fetch("data/dev-brief.json?fresh=" + Date.now()).then(r => r.ok ? r.json() : null).then(o => { const el = $("#devbr div"); if (!el) return; const L = ((o && (o.items || o)) || []); const A = Array.isArray(L) ? L.slice(-10).reverse() : [];
      el.innerHTML = A.length ? A.map(x => `<p><b>${esc(x.at || "")}</b><br>${(x.done || []).map(esc).join("<br>")}${(x.issues || []).length ? `<br><span class="mut">ملاحظات: ${(x.issues || []).map(esc).join("، ")}</span>` : ""}</p>`).join("") : "لم تُكتب تقارير بعد؛ تُكتب بعد كل جولة."; }).catch(() => { });
    $("#devf [name=t]").addEventListener("paste", e => { const fs = [...((e.clipboardData || {}).files || [])].filter(x => /^image\//.test(x.type)); if (!fs.length) return; e.preventDefault(); PASTED.push(...fs); $("#devimgs").innerHTML = PASTED.map(x => `<span class="axchip">🖼 ${esc(x.name || "صورة")}</span>`).join(""); });
    $("#devf").addEventListener("submit", async e => { e.preventDefault(); const f = e.target, st = $("#devst"); st.textContent = "جارٍ الحفظ…";
      const it = { id: "d" + Date.now().toString(36), t: f.t.value.trim() + (f.u.value.trim() ? "\n\nالصفحة: " + f.u.value.trim() : ""), k: f.k.value, p: +f.p.value, del: f.del.checked ? 1 : 0, st: "pending", at: new Date().toISOString(), eng: f.e.value, auto: f.auto.checked ? 1 : 0, by: "admin", h: [{ at: new Date().toISOString(), by: "admin", m: f.t.value.trim() }] };
      try { const imgs = [...(f.img.files || [])].concat(PASTED.splice(0)).slice(0, 6);
        for (let i = 0; i < imgs.length; i++) { st.textContent = "يرفع الصورة " + toAr(i + 1) + "…"; const ext = (imgs[i].type.split("/")[1] || "png").replace("jpeg", "jpg"), path = "data/dev-att/" + it.id + "-" + (i + 1) + "." + ext;
          await GH.put(path, new Uint8Array(await imgs[i].arrayBuffer()), "المساعد التقني: صورة مرفقة", null); (it.img = it.img || []).push(path); }
        if (it.img) it.t += "\n\nصور مرفقة من المدير (اقرأها وحلّلها قبل التنفيذ): " + it.img.join("، ");
        await GH.editJSON(P, o => { o = o && o.items ? o : { items: [] }; o.items.push(it); return o; }, "طلب للمساعد التقني: " + it.t.slice(0, 60)); $("#devimgs").innerHTML = ""; st.textContent = "✓ أُرسل، ويبدأ تنفيذه خلال دقائق"; f.reset(); list(); } catch (x) { st.textContent = "تعذّر: " + (x.message || x); } });
    list();
  }
  async function list() {
    const el = $("#devl"); if (!el) return; const o = await get(), L = (o.items || []).slice().reverse();
    try { const seen = {}; (o.items || []).forEach(x => seen[x.id] = x.st); localStorage.setItem("dev_seen", JSON.stringify(seen)); } catch (e) { } setTimeout(badge, 300);
    el.innerHTML = L.length ? L.map(x => `<div class="stsec" style="margin:8px 0"><b>${(ST[x.st] || ["", ""])[0]} ${esc((ST[x.st] || ["", x.st])[1])}</b> <span class="mut">${esc(new Date(x.at).toLocaleString("ar-EG"))}${x.p === 1 ? " • عاجل" : ""}</span><p style="white-space:pre-line">${esc(x.t)}</p>${x.eng ? ` <span class="tag">${esc(ENG[x.eng] || x.eng)}</span>` : ""}${x.r ? `<div class="note" style="white-space:pre-line">${esc(x.r)}</div>` : ""}${x.files ? `<p class="mut">الملفات: ${esc(x.files)}</p>` : ""}<p>${x.diff ? `<a class="btn s" href="${esc(x.diff)}" target="_blank" rel="noopener">عرض التعديلات</a> ` : ""}${x.pr ? `<a class="btn s" href="${esc(x.pr)}" target="_blank" rel="noopener">طلب الدمج</a> ` : ""}${x.run ? `<a class="btn s" href="${esc(x.run)}" target="_blank" rel="noopener">سجل التنفيذ</a>` : ""}</p>${(x.h || []).length > 1 ? `<details><summary>المحادثة (${toAr(x.h.length)})</summary>${x.h.map(h => `<p style="white-space:pre-line"><b>${h.by === "admin" ? "المدير" : h.by === "team" ? "فريق القسم" : "الوكيل"}</b> <span class="mut">${esc(new Date(h.at).toLocaleString("ar-EG"))}${h.n > 1 ? " • تكرر " + toAr(h.n) + " مرات" : ""}</span><br>${esc(h.m)}</p>`).join("")}</details>` : ""}${x.st === "await" ? `<div class="row"><button class="btn s p" data-act="devgo" data-id="${esc(x.id)}">✓ أذن بالتنفيذ</button><button class="btn s danger" data-act="devno" data-id="${esc(x.id)}">رفض</button></div>` : ""}${x.st === "review" ? `<div class="row"><button class="btn s p" data-act="devok" data-id="${esc(x.id)}">✓ اعتماد ونشر</button><button class="btn s danger" data-act="devno" data-id="${esc(x.id)}">رفض</button></div>` : ""}${/^(review|done|rejected)$/.test(x.st) && !x.closed ? `<form data-form="noop" class="devans" data-id="${esc(x.id)}"><input name="a" placeholder="تعديل أو متابعة على هذا الطلب…" required><button class="btn s">أرسل للوكيل</button></form>` : ""}${x.st === "need" ? `<form data-form="noop" class="devans" data-id="${esc(x.id)}"><input name="a" placeholder="توضيحك" required><button class="btn s p">أرسل التوضيح</button></form>` : ""}${x.st === "pending" ? `<button class="btn s" data-act="devcancel" data-id="${esc(x.id)}">إلغاء</button>` : ""}</div>`).join("") : "<p>لا طلبات بعد.</p>";
    el.querySelectorAll(".devans").forEach(f => f.addEventListener("submit", async e => { e.preventDefault(); const id = f.dataset.id, a = f.a.value.trim();
      await GH.editJSON(P, o => { const x = o.items.find(y => y.id === id); if (x) { x.t += "\n\nمتابعة المدير: " + a; x.st = "pending"; (x.h = x.h || []).push({ at: new Date().toISOString(), by: "admin", m: a }); } return o; }, "متابعة طلب للمساعد التقني"); list(); }));
  }
  document.addEventListener("click", async e => { const el = e.target.closest("[data-act=devok],[data-act=devno]"); if (!el) return; const ok = el.dataset.act === "devok";
    if (!confirm(ok ? "اعتماد التعديل ونشره على الموقع؟" : "رفض التعديل وحذف فرعه؟")) return; el.disabled = true;
    await GH.editJSON(P, o => { const x = o.items.find(y => y.id === el.dataset.id); if (x) { x.st = ok ? "approved" : "rejected"; (x.h = x.h || []).push({ at: new Date().toISOString(), by: "admin", m: ok ? "اعتمدتُ التعديل." : "رفضتُ التعديل." }); } return o; }, (ok ? "اعتماد" : "رفض") + " طلب للمساعد التقني"); list(); });
  document.addEventListener("click", async e => { const el = e.target.closest("[data-act=devgo]"); if (!el) return; el.disabled = true;
    await GH.editJSON(P, o => { const x = o.items.find(y => y.id === el.dataset.id); if (x && x.st === "await") { x.st = "pending"; (x.h = x.h || []).push({ at: new Date().toISOString(), by: "admin", m: "أذنتُ بتنفيذ طلب الفريق." }); } return o; }, "إذن بتنفيذ طلب فريق قسم"); list(); });
  document.addEventListener("click", e => { const el = e.target.closest("[data-act=devtpl]"); if (!el) return; const f = $("#devf"); if (f) { f.t.value = el.dataset.t; f.t.focus(); } });
  document.addEventListener("click", async e => { const el = e.target.closest("[data-act=devcancel]"); if (!el) return;
    if (!confirm("إلغاء الطلب؟")) return; await GH.editJSON(P, o => { o.items = o.items.filter(x => x.id !== el.dataset.id); return o; }, "إلغاء طلب للمساعد التقني"); list(); });
  // لوحة التشغيل (#/ops): حالة كل مهمة آلية (آخر تشغيل من GitHub Actions)، والمفاتيح، وطابور التحويل والتدقيق، والنشر
  async function ops() {
    if (!(Cloud.role === "admin" || GH.token)) return view('<div class="note">لوحة التشغيل للمدير.</div>');
    view(`<div class="cmhero"><div>${SecDef.head("dev")}</div></div>
      <div class="row"><a class="btn s" href="#/admin">الخدمات والمفاتيح (الإيقاف والتشغيل)</a><a class="btn s" href="https://github.com/${esc(CFG.repo || "dawah-library/sdsl-library")}/actions" target="_blank" rel="noopener">صفحة المهام في GitHub</a><a class="btn s" href="#/sitestudy">دراسة الموقع ومقارنته</a><button class="btn s" data-act="opsre">تحديث</button></div>
      <div class="stgrid" id="opsk"><p class="mut">…</p></div><h3>المهام الآلية</h3><div id="opsw" class="mut">جارٍ التحميل…</div>`);
    const J = u => fetch(u + (u.includes("?") ? "&" : "?") + "fresh=" + Date.now()).then(r => r.ok ? r.json() : null).catch(() => null), repo = CFG.repo || "dawah-library/sdsl-library", ago = t => { const m = Math.round((Date.now() - new Date(t)) / 6e4); return m < 60 ? toAr(m) + " د" : m < 2880 ? toAr(Math.round(m / 60)) + " س" : toAr(Math.round(m / 1440)) + " يوم"; };
    const [K, PR, CU, DB] = await Promise.all([J("data/keys-status.json"), J("https://raw.githubusercontent.com/" + repo + "/main/data/progress.json").then(x => x || J("data/progress.json")), J("data/cf-usage.json"), J("data/db-backups.json")]);
    const kk = (K && K.keys) || [], ok = kk.filter(k => k.status === "ok").length, tts = Object.entries((K && K.tts) || {}), bk = Object.values((PR && PR.books) || {}).filter(b => b.pct < 100);
    const tile = (n, t, s, bad) => `<div class="sttile${bad ? " bad" : ""}"><b>${n}</b><span>${t}</span>${s ? `<small>${s}</small>` : ""}</div>`;
    const el = $("#opsk"); if (el) el.innerHTML = tile(toAr(ok) + "/" + toAr(kk.length), "مفاتيح Gemini تعمل", K && K.at ? "فُحصت منذ " + ago(K.at.replace("Z", ":00Z")) : "", ok < kk.length)
      + tile(toAr(tts.filter(([, v]) => /^ok/.test(v)).length) + "/" + toAr(tts.length), "نماذج الصوت متاحة", tts.map(([k, v]) => k.replace("gemini-", "") + (/^ok/.test(v) ? " ✓" : " ✗")).join("، "))
      + (() => { const E = K && K.eleven, st = E ? E.status : null, ok = st === "ok"; return tile(E ? (ok ? toAr(E.voices) : "✗") : "—", "ElevenLabs (الصوت)", E ? (ok ? "المفتاح يعمل • أصوات متاحة" : st === "no_voices_read" ? "المفتاح صحيح لكن ينقصه إذن Voices Read" : st === "nokey" ? "لا مفتاح مضاف" : "تعذر الفحص: " + esc(st)) : "يُفحص مع الفحص اليومي للمفاتيح", E && !ok); })()
      + (() => { const Q = K && K.quota; if (!Q || !(Q.ok + Q.rej)) return ""; const lite = (Q.models || []).filter(m => /lite/.test(m.n)).reduce((a, m) => a + m.ok, 0); return tile(toAr(Q.rej_pct) + "٪", "طلبات Gemini المرفوضة اليوم (نفاد الحصة)", toAr(Q.ok) + " مقبول، منها " + toAr(lite) + " بالنموذج الخفيف • " + toAr(Q.rej) + " مرفوض • الأكثر طلبًا: " + (Q.jobs || []).slice(0, 3).map(j => esc(j.n) + " " + toAr(j.ok + j.rej)).join("، "), Q.rej_pct >= 50); })()
      + tile(toAr((PR && PR.pending_pages) || 0), "صفحة تنتظر التدقيق", PR ? "حتى " + esc(PR.upd) + " • " + toAr(bk.length) + " كتابًا قيد التجهيز" : "")
      + (PR && PR.ready ? tile({ green: "🟢", yellow: "🟡", red: "🔴" }[PR.ready.lv] || "—", "جاهزية الرفع", esc(PR.ready.msg) + (PR.ready.cap_pages ? " • السعة ≈ " + toAr(PR.ready.cap_pages) + " صفحة" : ""), PR.ready.lv === "red") : "")
      + tile(CU && CU.last_deploys && CU.last_deploys[0] ? (CU.last_deploys[0].status === "success" ? "✓" : "✗") : "—", "آخر نشر على Cloudflare", CU && CU.last_deploys && CU.last_deploys[0] ? "منذ " + ago(CU.last_deploys[0].at) : "", CU && CU.last_deploys && CU.last_deploys[0] && CU.last_deploys[0].status !== "success")
      + (() => { const L = DB && DB.items && DB.items[DB.items.length - 1]; return tile(L ? "✓" : "—", "آخر نسخة احتياطية للقاعدة", L ? esc(L.d) + " • " + toAr(L.rows) + " صفًّا في " + toAr(L.tables) + " جدولًا" : "أسبوعيًّا كل جمعة (لم تُنشأ بعد)", L && (Date.now() - new Date(L.d)) > 9 * 864e5); })()
      + (kk.length && ok < kk.length ? `<p class="note" style="grid-column:1/-1">${(() => { const q = kk.filter(k => k.status === "quota"), o = kk.filter(k => k.status !== "ok" && k.status !== "quota"); return (q.length ? "نفدت حصة اليوم في " + toAr(q.length) + " مفتاحًا (تعود تلقائيًّا في اليوم التالي): " + q.map(k => esc(k.name.replace("GEMINI_API_KEY", "مفتاح"))).join("، ") + ". " : "") + (o.length ? "مفاتيح فيها خلل تحتاج استبدالًا: " + o.map(k => esc(k.name) + " (" + esc(k.status) + ")").join("، ") : ""); })()}</p>` : "");
    const [W, R] = await Promise.all([J(`https://api.github.com/repos/${repo}/actions/workflows?per_page=100`), J(`https://api.github.com/repos/${repo}/actions/runs?per_page=100`)]), w = $("#opsw"); if (!w) return;
    if (!W || !R) { w.innerHTML = '<p class="note">تعذّر الوصول إلى GitHub الآن (حد الطلبات للزوار ٦٠ في الساعة). افتح صفحة المهام في GitHub.</p>'; return; }
    const last = {}; (R.workflow_runs || []).forEach(r => { if (!last[r.workflow_id]) last[r.workflow_id] = r; });
    const rows = (W.workflows || []).filter(x => x.state === "active").map(x => ({ x, r: last[x.id] })), rank = o => !o.r ? 3 : o.r.status !== "completed" ? 1 : o.r.conclusion === "failure" ? 0 : 2;
    rows.sort((a, b) => rank(a) - rank(b) || (b.r ? new Date(b.r.updated_at) : 0) - (a.r ? new Date(a.r.updated_at) : 0));
    const fail = rows.filter(o => rank(o) === 0).length, run = rows.filter(o => rank(o) === 1).length;
    w.innerHTML = `<p class="mut">${toAr(rows.length)} مهمة • تعمل الآن ${toAr(run)} • متعثرة في آخر تشغيل ${toAr(fail)}</p><div class="sttab"><table><thead><tr><th>المهمة</th><th>آخر تشغيل</th><th>الحالة</th><th></th></tr></thead><tbody>${rows.map(({ x, r }) => { const st = !r ? ["—", "mut"] : r.status !== "completed" ? ["⏳ يعمل", "gr-h"] : r.conclusion === "success" ? ["✓ نجح", "gr-s"] : r.conclusion === "failure" ? ["✗ تعثّر", "gr-x"] : [esc(r.conclusion || ""), "gr-d"];
      return `<tr><td>${esc(x.name)}</td><td>${r ? "منذ " + ago(r.updated_at) : "<span class=mut>لم يعمل مؤخرًا</span>"}</td><td>${r ? `<a class="grb ${st[1]}" href="${esc(r.html_url)}" target="_blank" rel="noopener">${st[0]}</a>` : st[0]}</td><td><button class="btn s" data-act="opsrun" data-w="${esc(String(x.path).split("/").pop())}" data-n="${esc(x.name)}" title="تشغيل الآن">▶</button></td></tr>`; }).join("")}</tbody></table></div>
      <p class="mut">«لم يعمل مؤخرًا» يعني أنه ليس بين آخر ١٠٠ تشغيل. حارس المهام يعيد تشغيل المتأخر تلقائيًّا، والصيانة المجدولة تُصلح المتعثر وتنبّه الإدارة.</p>`;
  }
  // تشغيل مهمة الآن: طلب في data/run-requests.json تنفذه مهمة run-requests.yml خلال دقيقة
  async function runNow(w, n) { if (!confirm("تشغيل «" + n + "» الآن؟")) return;
    try { await GH.editJSON("data/run-requests.json", o => { o = o && o.items ? o : { items: [] }; o.items.push({ w, at: new Date().toISOString(), by: (Auth.user && Auth.user.name) || "المدير" }); return o; }, "تشغيل مهمة: " + n); toast("أُرسل الطلب؛ تبدأ المهمة خلال دقيقة تقريبًا"); }
    catch (e) { toast("تعذّر: " + (e.message || e)); } }
  document.addEventListener("click", e => { if (e.target.closest("[data-act=opsre]")) ops(); const r = e.target.closest("[data-act=opsrun]"); if (r) runNow(r.dataset.w, r.dataset.n); });
  // دراسة الموقع وتحليله ومقارنته بالمواقع الأخرى (#/sitestudy): للمدير ومن يمنحه صلاحية site_study من «صلاحيات التفويض»
  async function study() {
    const ok = isAdmin() || can("site_study") || (typeof GRP !== "undefined" && await GRP.can("site_study").catch(() => false));
    if (!ok) return view('<div class="note">دراسة الموقع وتحليله للمدير ومن تمنحه الإدارة صلاحية «الاطلاع على دراسة الموقع».</div>');
    view('<p class="mut">جارٍ تحميل الدراسة…</p>');
    const h = await fetch("data/site-study.html?v=" + Date.now()).then(r => r.ok ? r.text() : null).catch(() => null);
    if (!/sitestudy/.test(location.hash + location.pathname)) return; // غادر الصفحة قبل اكتمال التحميل
    view(h || '<div class="note">تعذر تحميل الدراسة. أعد المحاولة.</div>');
    plan(); ideas();
    const top = $(".sstudy .row"); if (top && isAdmin()) top.insertAdjacentHTML("beforeend", '<button class="btn s p" data-act="opsrun" data-w="site-study.yml" data-n="تحديث دراسة الموقع">حدّث الدراسة الآن</button><button class="btn s" data-act="opsrun" data-w="rivals-watch.yml" data-n="رصد المواقع المرجعية ومقارنتها">افحص المواقع المرجعية الآن</button>');
  }
  // متابعة خطة التدشين (data/launch-plan.json): تظهر أعلى الدراسة، والمدير يغيّر حالة كل بند فيُحفظ في المستودع
  const LPS = { todo: "لم يبدأ", doing: "جارٍ", done: "منجز" };
  async function plan() {
    const box = document.createElement("section"); box.className = "lplan"; box.id = "lplan";
    const at = $(".sstudy header.hero"); if (!at) return; at.after(box);
    const P = await fetch("data/launch-plan.json?v=" + Date.now()).then(r => r.ok ? r.json() : null).catch(() => null);
    if (!P) { box.innerHTML = '<p class="mut">تعذر تحميل خطة التدشين.</p>'; return; }
    const it = P.items || [], n = s => it.filter(x => x.st === s).length, ed = isAdmin();
    box.innerHTML = `<h3 style="margin-top:0">متابعة خطة التدشين</h3><p class="mut">منجز ${toAr(n("done"))} · جارٍ ${toAr(n("doing"))} · لم يبدأ ${toAr(n("todo"))} من ${toAr(it.length)} بندًا${ed ? " — غيّر حالة البند فيُحفظ للجميع" : ""}.</p>
      <div class="lpw"><table><thead><tr><th>الأسابيع</th><th>البند</th><th>الحالة</th></tr></thead><tbody>${it.map(x => `<tr><td>${esc(x.ph)}</td><td>${esc(x.t)}${x.note ? `<br><small class="mut">${esc(x.note)}</small>` : ""}</td><td class="st ${esc(x.st)}">${ed ? `<select data-lp="${esc(x.id)}" aria-label="حالة البند">${Object.entries(LPS).map(([k, v]) => `<option value="${k}"${k === x.st ? " selected" : ""}>${v}</option>`).join("")}</select>` : esc(LPS[x.st] || x.st)}</td></tr>`).join("")}</tbody></table></div>`;
    if (ed) box.onchange = async e => { const sl = e.target.closest("[data-lp]"); if (!sl) return; sl.disabled = true;
      try { await GH.editJSON("data/launch-plan.json", o => { const y = (o.items || []).find(z => z.id === sl.dataset.lp); if (y) y.st = sl.value; o.upd = today(); return o; }, "خطة التدشين: " + sl.value); sl.parentElement.className = "st " + sl.value; toast("حُفظت الحالة"); }
      catch (x) { toast("تعذر الحفظ: " + x.message); } sl.disabled = false; };
  }
  // أفكار التطوير من المواقع المرجعية (data/rival-ideas.json، ق-٦٧): يطلب المدير تنفيذ الفكرة بزر فتصير طلبًا للمساعد التقني، أو ينسخها لأي مبرمج
  const RIP = "data/rival-ideas.json", RST = { new: "مقترحة", watch: "مرصودة تنتظر نظرك", asked: "طُلب تنفيذها", doing: "جارية", done: "منجزة", no: "لا تناسبنا" };
  let RID = null, RNM = {}, RF = "new";
  const rtext = x => `فكرة تطوير من دراسة الموقع (${x.id}): ${x.t}\nالمصدر: ${x.src.map(i => RNM[i] || i).join("، ")}\nالسبب: ${x.why}\nالمطلوب: ${x.do}\nمعيار القبول: ${x.ok}\nالتزم AGENTS.md وdocs/rivals-brief.md، واستفد من الفكرة لا من شكل الموقع ولا نصه، وحدّث حالها في data/rival-ideas.json عند التمام.`;
  async function ideas() {
    const box = document.createElement("section"); box.className = "lplan"; box.id = "rideas"; const at = $("#lplan") || $(".sstudy header.hero"); if (!at) return; at.after(box);
    const J = u => fetch(u + "?v=" + Date.now()).then(r => r.ok ? r.json() : null).catch(() => null), [O, V, D] = await Promise.all([J(RIP), J("data/rivals.json"), J(P)]);
    if (!O) { box.innerHTML = '<p class="mut">تعذر تحميل أفكار التطوير.</p>'; return; }
    RNM = Object.fromEntries(((V && V.sites) || []).map(x => [x.id, x.name])); const rq = Object.fromEntries(((D && D.items) || []).map(x => [x.id, x.st]));
    (O.items || []).forEach(x => { const r = rq[x.req]; if (r) x.rs = r; if (r === "done" && x.st === "asked") x.st = "done"; }); RID = O.items || []; drawIdeas();
  }
  function drawIdeas() { const box = $("#rideas"); if (!box || !RID) return; const n = k => RID.filter(x => x.st === k).length, ed = isAdmin(), L = RID.filter(x => x.st === RF).sort((a, b) => (a.p || 9) - (b.p || 9));
    box.innerHTML = `<h3 style="margin-top:0">أفكار التطوير من المواقع المرجعية</h3><p class="mut">مأخوذة من مقارنة موقعنا بـ${toAr(Object.keys(RNM).length)} موقعًا، وتُراجع كل أسبوعين أو عند رصد جديد. ${ed ? "«اطلب التنفيذ» يرسل الفكرة إلى المساعد التقني، ولا يُنشر شيء إلا باعتمادك. و«انسخ الطلب» لأي مبرمج آخر." : ""} <a href="#" data-ss="refsites">المقارنة التفصيلية</a> • <a href="#" data-ss="rivalreport">تقرير المقارنة الدوري</a></p>
      <div class="chips" role="group" aria-label="حال الأفكار">${Object.entries(RST).map(([k, t]) => n(k) || k === "new" ? `<button type="button" class="chip${k === RF ? " x" : ""}" data-rif="${k}" aria-pressed="${k === RF}">${t} ${toAr(n(k))}</button>` : "").join("")}</div>
      ${L.map(x => `<article class="card rid"><h4>${esc(x.t)}</h4><p class="mut">من: ${x.src.map(i => esc(RNM[i] || i)).join("، ")}${x.done ? " • أُنجزت " + esc(toAr(x.done)) : ""}${x.rs && ST[x.rs] ? " • الطلب: " + esc(ST[x.rs][1]) : ""}</p><p><b>السبب:</b> ${esc(x.why)}.<br><b>المطلوب:</b> ${esc(x.do)}.<br><b>معيار القبول:</b> ${esc(x.ok)}.</p>
        <div class="row nf">${ed && /^(new|watch|no)$/.test(x.st) ? `<button type="button" class="btn s p" data-rask="${esc(x.id)}">اطلب التنفيذ</button>` : ""}<button type="button" class="btn s" data-rcopy="${esc(x.id)}">انسخ الطلب</button>${ed ? `<label class="mut">الحال <select data-rst="${esc(x.id)}">${Object.entries(RST).map(([k, t]) => `<option value="${k}"${k === x.st ? " selected" : ""}>${t}</option>`).join("")}</select></label>` : ""}</div></article>`).join("") || '<p class="mut">لا أفكار في هذا الحال.</p>'}`; }
  const setIdea = (id, f, m) => GH.editJSON(RIP, o => { const y = (o.items || []).find(z => z.id === id); if (y) f(y); return o; }, m);
  document.addEventListener("change", async e => { const sl = e.target.closest("[data-rst]"); if (!sl) return; const x = RID.find(y => y.id === sl.dataset.rst); sl.disabled = true;
    try { const f = y => { y.st = sl.value; if (sl.value === "done") y.done = y.done || today(); else delete y.done; }; await setIdea(x.id, f, "دراسة الموقع: حال فكرة"); f(x); toast("حُفظت الحال"); drawIdeas(); } catch (er) { toast("تعذر الحفظ: " + (er.message || er)); sl.disabled = false; } });
  document.addEventListener("click", async e => { const fl = e.target.closest("[data-rif]"); if (fl) { RF = fl.dataset.rif; drawIdeas(); return; }
    const c = e.target.closest("[data-rcopy]"); if (c) { const x = RID.find(y => y.id === c.dataset.rcopy); try { await navigator.clipboard.writeText(rtext(x)); toast("نُسخ الطلب، فألصقه لأي مبرمج"); } catch (er) { prompt("انسخ الطلب:", rtext(x)); } return; }
    const b = e.target.closest("[data-rask]"); if (!b) return; const x = RID.find(y => y.id === b.dataset.rask); if (!x || !confirm("إرسال «" + x.t + "» إلى المساعد التقني لتنفيذه؟ تراجعه قبل نشره.")) return; b.disabled = true;
    const at = new Date().toISOString(), it = { id: "d" + Date.now().toString(36), t: rtext(x), k: x.k || "feature", p: x.p || 2, del: 0, st: "pending", at, eng: "auto", auto: 0, by: "admin", h: [{ at, by: "admin", m: "طلبتُ تنفيذ فكرة من دراسة الموقع: " + x.t }] };
    try { await GH.editJSON(P, o => { o = o && o.items ? o : { items: [] }; o.items.push(it); return o; }, "طلب للمساعد التقني: " + x.t.slice(0, 60)); const f = y => { y.st = "asked"; y.req = it.id; }; await setIdea(x.id, f, "دراسة الموقع: طُلب تنفيذ فكرة"); f(x); x.rs = "pending"; toast("أُرسل الطلب، وتتابعه في «المساعد التقني»"); drawIdeas(); }
    catch (er) { toast("تعذّر: " + (er.message || er)); b.disabled = false; } });
  document.addEventListener("click", e => { const a = e.target.closest("[data-ss]"); if (!a) return; e.preventDefault(); const t = document.getElementById(a.dataset.ss); if (t) t.scrollIntoView({ behavior: "smooth", block: "start" }); });
  return { view: page, ops, badge, study };
})();
