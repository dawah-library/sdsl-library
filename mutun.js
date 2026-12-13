/* حفظ المتون (#/hifz) على هيكل تطبيقات حفّاظ المتون:
   - سلّم موضوعي متدرج (data/mutun.json): العلوم × ثلاث مراحل (التأسيس، البناء، التمكّن)، وترتيب داخل كل مرحلة، وشروح كل متن من المكتبة.
   - المتن مقسَّم «أورادًا» (مقاطع): للمنظوم أبيات (٥ افتراضًا)، وللمنثور فقرات بقدر نحو ٦٠ كلمة لا تتجاوز أبواب المتن.
   - خطة يومية يختارها الطالب (ورد أو أكثر)، و«ورد اليوم»: الجديد، ثم المراجعة القريبة (الأوراد الخمسة السابقة)، ثم البعيدة (بطاقات التكرار المتباعد).
   - طرق الحفظ والتثبيت في جلسة الورد: القراءة والاستماع مع عدّاد التكرار، والإخفاء التدريجي، والحروف الأولى، والربط بما قبله،
     واختبار «أكمل الكلمة» و«رتّب» و«اكتب من حفظك» بمقارنة كلمة بكلمة، وتسجيل الصوت والاستماع إليه.
   - ما يُحفظ يصير بطاقة في المراجعة المتباعدة (HZ في hifz.js)، والتقدم محفوظ ومتزامن بالحساب (S.mtn).
   - للإدارة: إضافة متن (من كتاب في المكتبة أو بلصق نصه فيُنشأ كتابًا)، وتصنيفه علمًا ومرحلة وترتيبًا، وتعديل ذلك. */
const MTN = (() => {
  let D = null;
  // متون العضو الخاصة: أي كتاب من المكتبة يضيفه العضو إلى حفظه (S.mtnx، متزامنة بالحساب) فتعمل عليه خدمات الحفظ كلها
  const own = () => (Array.isArray(S.mtnx) ? S.mtnx : (S.mtnx = [])).filter(x => x && x.b);
  const withOwn = d => Object.assign({}, d, { items: d.items.concat(own().filter(x => !d.items.some(y => y.id === x.id || (y.b && y.b === x.b && !x.from)))) });
  const load = async () => withOwn(await load0());
/* أيقونات العلوم: مجموعة خطية موحدة (24×24، سمك 1.75، أطراف مستديرة، currentColor) بأسلوب Lucide، مرسومة محليًا بلا اعتماد خارجي */
const SCI_SVG={all:'<path d="m12 3 9 5-9 5-9-5 9-5z"/><path d="m3 13 9 5 9-5"/>',aqeeda:'<path d="M12 3 4 7v10l8 4 8-4V7z"/><path d="m4 7 8 4 8-4M12 11v10"/>',hadith:'<path d="M8 21h10a2 2 0 0 0 2-2v-2H10v2a2 2 0 0 1-4 0V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v12"/><path d="M10 8h6M10 12h6"/>',mustalah:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h4"/><path d="M14 3l5 5v2"/><circle cx="16" cy="16" r="3"/><path d="m21 21-2.5-2.5"/>',fiqh:'<path d="M12 3v18M7 21h10M5 7h14"/><path d="m5 7-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z"/>',usul:'<path d="M4 20V4l16 16z"/><path d="M8 14v2M8 10v1"/>',nahw:'<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',tajwid:'<path d="M2 5a9 9 0 0 1 10 2 9 9 0 0 1 10-2v13a9 9 0 0 0-10 2 9 9 0 0 0-10-2z"/><path d="M12 7v13"/>',faraid:'<path d="M21 12A9 9 0 1 1 12 3v9z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15z"/>',adab:'<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.5 19 2c1 2 2 4.2 2 8 0 5.5-4.8 10-10 10z"/><path d="M2 21c0-3 1.9-5.5 5-6 3-.5 5-2 6-4"/>',sira:'<path d="M3 21h18"/><path d="M5 21v-8a7 7 0 0 1 14 0v8"/><path d="M12 3v3M9 21v-5a3 3 0 0 1 6 0v5"/>'};
const sico=(k,fb)=>SCI_SVG[k||"all"]?`<svg class="sci" viewBox="0 0 24 24" aria-hidden="true">${SCI_SVG[k||"all"]}</svg>`:(fb||"");
  const load0 = async () => { if (D) return D; for (const u of ["https://raw.githubusercontent.com/" + (CFG.repo || "dawah-library/sdsl-library") + "/main/data/mutun.json?t=" + Math.floor(Date.now() / 300e3), "data/mutun.json"]) { try { const r = await fetch(u); if (r.ok) { D = await r.json(); break; } } catch (e) { } } return (D = D || { sci: [], lv: [], items: [] }); };
  const P = () => (S.mtn = S.mtn || {}), push = () => { saveS(); try { Prefs.push(); } catch (e) { } try { srv(); } catch (e) { } };
  // مزامنة الخطة إلى الخادم (جدولا hifz_plans وhifz_log، ترحيل 2026-11-27-hifz.sql) لتذكير الورد اليومي بإشعار الجهاز؛ تفشل بصمت إن لم يكن العضو داخلًا أو لم يُطبَّق الترحيل
  let srvT = null, srvKnown = new Set();
  const srv = () => { clearTimeout(srvT); srvT = setTimeout(async () => {
    try { if (typeof Auth === "undefined" || !Auth.sb || !Auth.user) return; const uid = Auth.user.id, p = P(), items = ((D && D.items) || []).concat(own());
      const ids = Object.keys(p), rows = ids.map(id => { const x = p[id] || {}, it = items.find(z => z.id === id) || {}, days = Object.keys(x.log || {}).sort(), off = new Date().getTimezoneOffset() * -1, rt = x.remind || "20:00", hh = +rt.split(":")[0] || 20;
        return { user_id: uid, matn_id: id, title: it.t || id, daily: Math.min(50, Math.max(1, +x.pd || 1)), done: x.d || 0, total: x.n || 0, remind_at: rt, tz_offset: off, hour_utc: ((hh - Math.round(off / 60)) % 24 + 24) % 24, last_done: days.length ? days[days.length - 1] : null, active: true, updated_at: new Date().toISOString() }; });
      if (rows.length) { const { error } = await Auth.sb.from("hifz_plans").upsert(rows, { onConflict: "user_id,matn_id" }); if (error) return; }
      const gone = [...srvKnown].filter(id => !ids.includes(id)); srvKnown = new Set(ids);
      if (gone.length) await Auth.sb.from("hifz_plans").update({ active: false }).eq("user_id", uid).in("matn_id", gone);
      const lg = []; ids.forEach(id => Object.entries((p[id] || {}).log || {}).slice(-14).forEach(([d, n]) => lg.push({ user_id: uid, matn_id: id, day: d, parts: +n || 0 }))); if (lg.length) await Auth.sb.from("hifz_log").upsert(lg, { onConflict: "user_id,matn_id,day" });
    } catch (e) { } }, 2500); };
  const nz = s => norm(String(s || "")).replace(/[^ء-ي\s]/g, " ").split(/\s+/).filter(Boolean);
  const day = () => new Date().toISOString().slice(0, 10);

  /* ---------- تقسيم المتن إلى وحدات (بيت أو جملة) ثم أوراد ---------- */
  const SEGC = new Map();
  // ما ليس من المتن: بيانات الطبعة والنشر، والمقدمات والتقديم ومقدمة المحقق، وصفحات الفهرس، والفهارس في آخر الكتاب
  const PUBR = /حقوق الطبع|جميع الحقوق|الطبعة (الأولى|الثانية|الثالثة|الرابعة|[\d٠-٩])|رقم الإيداع|الترقيم الدولي|ISBN|دار [^\s]+ للنشر|للنشر والتوزيع|هاتف|فاكس|البريد الإلكتروني|www\.|@/;
  const INTRO = /^(مقدمة|المقدمة|تقديم|تقدمة|مقدمة (المحقق|التحقيق|المعتني|الناشر|الطبعة|الشارح)|كلمة (الناشر|المحقق)|ترجمة (المؤلف|الناظم|المصنف)|منهج(ي)? (التحقيق|العمل)|وصف النسخ|بين يدي|توطئة|تمهيد)\b/;
  const ENDX = /^(فهرس|الفهرس|فهرس الموضوعات|المحتويات|فهرس المحتويات|المراجع|المصادر|ثبت المراجع|الخاتمة)\b/;
  const TOCL_ = /[.…·_\-ـ]{3,}\s*\(?[\d٠-٩]{1,4}\)?\s*$/;
  function fmPage(pg) {
    const ls = String(pg || "").split("\n").map(x => x.trim()).filter(Boolean); if (!ls.length) return true;
    const pub = ls.filter(l => PUBR.test(l)).length, toc = ls.filter(l => TOCL_.test(l)).length;
    return pub >= 2 || (ls.length > 3 && toc / ls.length > 0.4) || strip(ls.join(" ")).replace(/[^ء-ي]/g, "").length < 15;
  }
  async function segs(it) {
    if (SEGC.has(it.id)) return SEGC.get(it.id);
    const b = await loadBook(it.b), toc = (b.toc || []).filter(t => (t.l || 1) === 1), heads = new Set(toc.map(t => t.p));
    const from = +it.from || 1, to = +it.to || b.pages.length; // نطاق المتن إن حدده المشرف
    const units = []; let head = "", skip = false;
    b.pages.forEach((pg, i) => { if (i + 1 < from || i + 1 > to || (!it.from && fmPage(pg))) return;
      String(pg || "").split(/^\s*_{4,}\s*$/m)[0].split("\n").forEach(l => {
      l = l.trim(); if (!l || /^\[(رسم|صورة|جدول)/.test(l) || TOCL_.test(l)) return;
      if (!units.some(u => u.t) && l.length < 140 && /(تأليف|تصنيف|نظم|للإمام|للشيخ|لشيخ الإسلام)/.test(l) && norm(strip(l)).replace(/[^ء-ي]/g, "").includes(norm(b.title || "").replace(/[^ء-ي]/g, "").slice(0, 8))) return; // سطر العنوان مع اسم المؤلف ليس من المتن
      if (/^#{1,3}\s/.test(l)) { head = l.replace(/^#+\s*/, ""); const hn = strip(head).trim();
        const isT = norm(hn).replace(/[^ء-ي]/g, "") && norm(b.title || "").replace(/[^ء-ي]/g, "").includes(norm(hn).replace(/[^ء-ي]/g, "").slice(0, 12));
        if (!it.from && (INTRO.test(hn) || ENDX.test(hn))) { skip = i + 1; return; }
        if (skip && (skip === i + 1 || isT)) return; // عنوان الكتاب أو عنوان في صفحة المقدمة نفسها لا يُنهي المقدمة
        skip = false; units.push({ h: head, p: i + 1 }); return; }
      if (skip) return;
      if (it.kind === "nazm" && /\.\.\.|…|\t|\s{3,}/.test(l)) units.push({ t: l.replace(/\s*(\.\.\.|…|\t|\s{3,})\s*/, " ... "), p: i + 1, bayt: 1, pe: 1 });
      else if (it.kind === "nazm") units.push({ t: l, p: i + 1, pe: 1 });
      else { const ss = l.split(/(?<=[.؟!:])\s+/).map(x => x.trim()).filter(x => x.length > 2); ss.forEach((t, k) => units.push({ t, p: i + 1, pe: k === ss.length - 1 && /[.؟!]$/.test(t) ? 1 : 0 })); }
    }); });
    // التقطيع عند نهاية فقرة (أو بيت) متى بلغ الورد قدره، ولا يُقطع وسط الفقرة إلا إذا طالت كثيرًا؛ والذيل القصير يُضم إلى ما قبله
    const per = it.kind === "nazm" ? (+it.per || 5) : (+it.per || 60), out = []; let cur = null, w = 0, h = "";
    const size = u => it.kind === "nazm" ? 1 : u.t.split(/\s+/).length;
    units.forEach(u => {
      if (u.h) { h = u.h; if (cur && cur.u.length) { out.push(cur); cur = null; w = 0; } return; }
      if (!cur) cur = { h, u: [], p: u.p };
      cur.u.push(u); w += size(u);
      if ((w >= per && (u.pe || it.kind === "nazm")) || (it.kind !== "nazm" && w >= per * 1.8 && /[.؟!]$/.test(u.t))) { out.push(cur); cur = null; w = 0; }
    });
    if (cur && cur.u.length) { const pv = out[out.length - 1], tw = cur.u.reduce((x, u) => x + size(u), 0);
      if (pv && pv.h === cur.h && tw < per * 0.35) pv.u.push(...cur.u); else out.push(cur); }
    void heads; SEGC.set(it.id, out); return out;
  }
  const segText = s => s.u.map(u => u.t).join(it_kind(s) ? "\n" : " ");
  const it_kind = s => s.u.some(u => u.bayt);

  /* ---------- الواجهة الرئيسية: سلّم المتون، ومحفوظاتي، والمراجعة ---------- */
  async function main(q, a, b2, c) {
    const d = await load();
    if (a === "m" && b2) return c != null && c !== "" ? session(d, b2, +c, q) : matn(d, b2, q);
    if (typeof HZ !== "undefined") await HZ.pull();
    const tab = q.t || (Object.keys(P()).length ? "mine" : "ladder"), l = typeof HZ !== "undefined" ? HZ.all() : [], due = typeof HZ !== "undefined" ? HZ.due(l) : [];
    const mine = d.items.filter(x => P()[x.id]);
    const tabs = `<div class="tabs" role="tablist">${[["ladder", "سلّم المتون"], ["mine", "محفوظاتي وورد اليوم"], ["add", "➕ متن من المكتبة"], ["cards", "بطاقات المراجعة"]].concat(isAdmin() ? [["admin", "إضافة متن وتصنيفه"]] : []).map(([k, t]) => `<a role="tab" aria-selected="${tab === k}" href="#/hifz?t=${k}">${t}</a>`).join("")}</div>`;
    const head = `<div class="cmhero hz"><div>${SecDef.head("mutun")}</div>
      <div class="row">${due.length ? `<button class="btn p" data-act="hzgo">▶ مراجعة اليوم (${toAr(due.length)})</button>` : ""}<a class="btn" href="#/hifz?t=mine">ورد اليوم</a></div></div>`;
    let body = "";
    if (tab === "ladder") {
      const s0 = q.s || "";
      body = `<nav class="chips">${[["", "كل العلوم", "📚"]].concat(d.sci).map(([k, n, i]) => `<a class="chip${s0 === k ? " x" : ""}" href="#/hifz?t=ladder${k ? "&s=" + k : ""}">${sico(k, i)} ${esc(n)}</a>`).join("")}</nav>
        <p class="mut">الترتيب المقترح: ابدأ بالمرحلة الأولى في العلم الذي تحتاجه، ولا تنتقل إلى ما بعدها حتى تتقن ما قبلها. المتن غير المتاح بعد في المكتبة يُضاف من الإدارة.</p>
        ${d.lv.map(([lv, ln, ld]) => { const its = d.items.filter(x => !x.own && x.lv === lv && (!s0 || x.sci === s0)).sort((x, y) => d.sci.findIndex(s => s[0] === x.sci) - d.sci.findIndex(s => s[0] === y.sci) || (x.ord || 0) - (y.ord || 0)); return its.length ? `<section class="mlv"><h3>${esc(ln)} <small class="mut">— ${esc(ld)}</small></h3><div class="mgrid">${its.map(x => card(d, x)).join("")}</div></section>` : ""; }).join("")}`;
    } else if (tab === "mine") {
      body = mine.length ? `<div class="mgrid">${mine.map(x => card(d, x, 1)).join("")}</div><div id="mtoday"></div>` : `<p class="note">لم تبدأ حفظ متن بعد. اختر من <a href="#/hifz?t=ladder">سلّم المتون</a> ثم «ابدأ الحفظ».</p>`;
      setTimeout(() => today(d, mine), 0);
    } else if (tab === "cards") { setTimeout(() => cardsTab(), 0); body = '<div id="hzold"></div>'; }
    else if (tab === "add") body = ownForm(d, q);
    else if (tab === "admin" && isAdmin()) body = adminForm(d);
    view(head + tabs + `<div style="margin-top:10px">${body}</div><div id="hzbox"></div>`);
  }
  function card(d, x, mine) {
    const s = d.sci.find(z => z[0] === x.sci) || ["", "", "📘"], p = P()[x.id], ok = x.b && B(x.b);
    const pct = p && p.n ? Math.round(100 * (p.d || 0) / p.n) : 0;
    return `<a class="mcard${ok ? "" : " soon"}" href="${ok ? "#/hifz/m/" + esc(x.id) : "#/hifz?t=" + (isAdmin() ? "admin&add=" + esc(x.id) : "ladder")}"><span class="mic">${sico(s[0], s[2])}</span><b>${esc(x.t)}</b><small class="mut">${x.own ? "📌 متن أضفته" : esc(s[1])}${x.au ? " • " + esc(x.au) : ok ? " • " + esc(A(B(x.b).authorId).name) : ""} • ${x.kind === "nazm" ? "منظوم" : "منثور"}</small>
      ${ok ? (p ? `<span class="mbar"><i style="width:${pct}%"></i></span><small>${toAr(p.d || 0)} من ${toAr(p.n || 0)} وردًا${p.d >= p.n ? " • ✓ أتممته" : ""}</small>` : `<small class="mut">لم تبدأ</small>`) : `<small class="mut">غير متاح بعد${isAdmin() ? " — أضفه" : ""}</small>`}</a>`;
  }
  async function today(d, mine) {
    const el = $("#mtoday"); if (!el) return; const rows = [];
    for (const x of mine) { const p = P()[x.id]; if (!x.b || !B(x.b)) continue; let ss; try { ss = await segs(x); } catch (e) { continue; } p.n = ss.length;
      const nx = Math.min(p.d || 0, ss.length - 1), pd = +p.pd || 1, doneToday = (p.log || {})[day()] || 0, left = Math.max(0, pd - doneToday);
      const near = []; for (let k = Math.max(0, (p.d || 0) - 5); k < (p.d || 0); k++) near.push(k);
      const days = Math.ceil(Math.max(0, ss.length - (p.d || 0)) / pd), fin = new Date(Date.now() + days * 864e5).toISOString().slice(0, 10);
      rows.push(`<div class="mtd"><h4>${esc(x.t)} <small class="mut">— الورد ${toAr(nx + 1)} من ${toAr(ss.length)} • الختم المتوقع ${fin}</small></h4>
        ${(p.d || 0) < ss.length ? `<p>${left ? `🆕 <b>الجديد:</b> <a class="btn s p" href="#/hifz/m/${esc(x.id)}/${p.d || 0}">احفظ الورد ${toAr((p.d || 0) + 1)}</a> <span class="mut">(${toAr(left)} من ورد اليوم)</span>` : "✓ أتممت جديد اليوم"}</p>` : "<p>✓ أتممت حفظ المتن؛ استمر في المراجعة.</p>"}
        ${near.length ? `<p>🔁 <b>المراجعة القريبة:</b> ${near.map(k => `<a class="chip" href="#/hifz/m/${esc(x.id)}/${k}?m=test">${toAr(k + 1)}</a>`).join("")}</p>` : ""}</div>`); }
    push(); el.innerHTML = rows.length ? `<h3>ورد اليوم</h3>${rows.join("")}<p class="mut">والمراجعة البعيدة في «بطاقات المراجعة» أو زر «مراجعة اليوم».</p>` : "";
  }
  function cardsTab() {
    const el = $("#hzold"); if (!el || typeof HZ === "undefined") return; const l = HZ.all(), books = [...new Set(l.map(c => c.b))];
    el.innerHTML = `<div class="cmstats"><a><b>${toAr(l.length)}</b><span>بطاقة</span></a><a><b>${toAr(HZ.due(l).length)}</b><span>مستحقة اليوم</span></a><a><b>${toAr(l.filter(c => (c.iv || 0) >= 21).length)}</b><span>متقنة</span></a></div>
      <p class="mut">كل ورد تحفظه يصير بطاقة تُعرض عليك في أوقات متباعدة بحسب إتقانك (اليوم، ثم بعد ٣ أيام، ثم أسبوع…). وتنشئ بطاقة من أي كتاب بتحديد نص ثم «بطاقة حفظ».</p>
      ${books.map(id => { const cs = l.filter(c => c.b === id), dd = HZ.due(cs).length; return `<div class="bk"><b>${esc((B(id) || {}).title || id)}</b><span>${toAr(cs.length)} بطاقة • مستحقة ${toAr(dd)}</span><div class="row" style="margin-top:6px">${dd ? `<button class="btn s p" data-act="hzgo" data-b="${id}">راجع</button>` : ""}<button class="btn s" data-act="hzlist" data-b="${id}">البطاقات</button><button class="btn s danger" data-act="hzdel" data-b="${id}">حذف المجموعة</button></div></div>`; }).join("") || '<p class="note">لا بطاقات بعد.</p>'}`;
  }

  /* ---------- صفحة المتن: التعريف والشروح والخطة والأوراد ---------- */
  async function matn(d, id, q) {
    const x = d.items.find(i => i.id === id); if (!x || !x.b || !B(x.b)) return view('<p class="note">المتن غير متاح بعد.</p><p><a href="#/hifz">← حفظ المتون</a></p>');
    view('<p class="mut" style="padding:30px;text-align:center">جارٍ تجهيز المتن…</p>');
    let ss; try { ss = await segs(x); } catch (e) { return view(`<p class="note">${esc(e.message)}</p>`); }
    const b = B(x.b), s = d.sci.find(z => z[0] === x.sci) || ["", "", ""], lv = d.lv.find(z => z[0] === x.lv) || [0, ""], p = P()[x.id];
    const sh = shOf(x, b);
    if (p) { p.n = ss.length; push(); }
    view(`<p><a href="#/hifz?t=ladder&s=${esc(x.sci)}">← سلّم المتون</a></p><div class="mhead"><span class="mic big">${sico(s[0], s[2])}</span><div><h2>${esc(x.t)}</h2><p class="mut">${[A(b.authorId).name, x.own ? "📌 متن أضفته من المكتبة" : s[1], lv[1]].filter(Boolean).map(esc).join(" • ")} • ${x.kind === "nazm" ? "منظوم" : "منثور"} • ${toAr(ss.length)} وردًا</p></div></div>
      ${p ? `<div class="card"><b>خطتك:</b> ${toAr(p.pd || 1)} ورد في اليوم • حفظت ${toAr(p.d || 0)} من ${toAr(ss.length)} <span class="mbar"><i style="width:${Math.round(100 * (p.d || 0) / ss.length)}%"></i></span>
        <form class="row" data-form="mplan" data-id="${esc(x.id)}" style="gap:6px;margin-top:6px"><label>الورد اليومي <select name="pd">${[1, 2, 3, 5].map(n => `<option${n === +(p.pd || 1) ? " selected" : ""}>${n}</option>`).join("")}</select></label><button class="btn s">تحديث</button><button class="btn s danger" type="button" data-mt="stop" data-id="${esc(x.id)}">إيقاف حفظ المتن</button></form></div>`
      : `<form class="card" data-form="mplan" data-id="${esc(x.id)}"><b>ابدأ الحفظ</b><p class="mut">اختر قدر وردك اليومي؛ الأفضل القليل الدائم. يُقترح ${x.kind === "nazm" ? "خمسة أبيات" : "ورد واحد (نحو ستين كلمة)"} يوميًا للمبتدئ.</p><label>الورد اليومي <select name="pd"><option>1</option><option>2</option><option>3</option><option>5</option></select></label> <button class="btn p">ابدأ</button> <span class="mut">الختم المتوقع بورد واحد: بعد ${toAr(ss.length)} يومًا.</span></form>`}
      ${sh.length ? `<p><b>شروحه في المكتبة:</b> ${sh.slice().sort((x, y) => (y.id === b.sugg) - (x.id === b.sugg)).map(y => `<a class="chip" href="#/book/${esc(y.id)}/1">${esc(y.setTitle || y.title)}${y.id === b.sugg ? ' <em class="tag">الشرح المقترح</em>' : ""}</a>`).join("")}</p>` : ""}
      <p class="row" style="gap:6px"><a class="btn s" href="#/book/${esc(b.id)}/1">قراءة المتن كاملًا</a>${typeof AUDIO !== "undefined" ? `<a class="btn s" href="#/audio/${esc(b.id)}">🎧 الاستماع (إن سُجّل)</a>` : ""}<a class="btn s" href="#/quizzes/${esc(b.id)}?l=easy">اختبار في المتن</a></p>
      <h3>الأوراد</h3><ol class="mlist">${ss.map((g, i) => `<li class="${p && i < (p.d || 0) ? "done" : p && i === (p.d || 0) ? "now" : ""}"><a href="#/hifz/m/${esc(x.id)}/${i}">${g.h && (i === 0 || ss[i - 1].h !== g.h) ? `<b class="mh">${esc(g.h)}</b><br>` : ""}${esc(strip(g.u[0].t).split(/\s+/).slice(0, 9).join(" "))} …</a> ${p && i < (p.d || 0) ? "✓" : ""}</li>`).join("")}</ol>`);
  }

  const shOf = (x, b) => BOOKS().filter(y => (y.sharh && (y.sharh === b.id || y.sharh === b.set)) || (/شرح|حاشية|تعليق/.test(y.title) && norm(y.title).includes(norm(x.t).split(" ").slice(-2).join(" ")) && y.id !== b.id)).slice(0, 8);
  /* ---------- جلسة الورد: طرق الحفظ والتثبيت ---------- */
  const MODES = [["read", "١. اقرأ واستمع"], ["hide", "٢. الإخفاء التدريجي"], ["first", "٣. الحروف الأولى"], ["link", "٤. الربط بما قبله"], ["test", "٥. اختبر حفظك"]];
  let SES = null;
  async function session(d, id, k, q) {
    const x = d.items.find(i => i.id === id); if (!x || !x.b) return view('<p class="note">المتن غير متاح.</p>');
    let ss; try { ss = await segs(x); } catch (e) { return view(`<p class="note">${esc(e.message)}</p>`); }
    const g = ss[k]; if (!g) return location.hash = "#/hifz/m/" + id;
    const m = MODES.some(z => z[0] === q.m) ? q.m : "read", nazm = it_kind(g);
    SES = { x, ss, k, g, nazm, lvl: +q.lv || 1, rep: 0 };
    const LK = look(), units = g.u.map(u => LK.tash ? u.t : strip(u.t));
    const show = t => esc(t).replace(/ \.\.\. /, '<span class="sep">۝</span>');
    let inner = "";
    if (m === "read") inner = `<p class="mut">اقرأ الورد بتأنٍّ مع فهم معناه، واستمع إليه، وكرّره حتى تحفظه (يُقترح ١٠ مرات فأكثر). تحفظ ${nazm ? "البيت بعد البيت ثم تجمعها" : "الجملة بعد الجملة ثم تصلها"}.</p>
      ${lookBar(LK)}<div class="mtext" style="${lookCss(LK)}">${units.map((t, i) => `<p class="mu" data-u="${i}"><button type="button" class="pl" data-mt="say" data-u="${i}" aria-label="استمع لهذه الفقرة">${PLAY}</button><span class="mt">${show(t)}</span></p>`).join("")}</div>
      <div class="row mrep"><button class="btn p" data-mt="sayall">▶ استمع للورد كاملًا</button><button class="btn" data-mt="stop">■ إيقاف</button><button class="btn" data-mt="rep">تكرار: <b id="mrc">٠</b> / ١٠</button><button class="btn" data-mt="rec">🎙 سجّل تلاوتك</button><audio id="mrecp" controls hidden></audio></div>`;
    else if (m === "hide" || m === "first") { const lv = SES.lvl;
      inner = `<p class="mut">${m === "hide" ? "تُخفى كلمات أكثر في كل مستوى؛ استحضر المخفي من حفظك ثم اضغط الكلمة لتراها." : "تظهر الحروف الأولى من كل كلمة؛ استرجع الكلمة كاملة، واضغطها لتظهر."}</p>
      ${m === "hide" ? `<div class="seg">${[1, 2, 3, 4].map(n => `<a href="#/hifz/m/${esc(id)}/${k}?m=hide&lv=${n}" class="${n === lv && !q.dg ? "on" : ""}">${["", "ربع", "نصف", "ثلاثة أرباع", "الكل"][n]}</a>`).join("")}<a href="#/hifz/m/${esc(id)}/${k}?m=hide&dg=half" class="${q.dg === "half" ? "on" : ""}">${nazm ? "الشطر الثاني" : "النصف الثاني"}</a><a href="#/hifz/m/${esc(id)}/${k}?m=hide&dg=key" class="${q.dg === "key" ? "on" : ""}">الكلمات المفتاحية</a></div>` : ""}
      <div class="mtext">${units.map((t, i) => `<p>${t.split(/(\s+)/).map((w, j) => /\s/.test(w) || w === "..." ? (w === "..." ? '<span class="sep">۝</span>' : w) : (m === "first" || (m === "hide" && q.dg ? hidDg(t, j, q.dg) : hid(i, j, lv))) ? `<button class="mw" data-w="${esc(w)}">${m === "first" ? esc(firstOf(w)) + "…" : "▁▁▁"}</button>` : esc(w)).join("")}</p>`).join("")}</div>`; }
    else if (m === "link") { const prev = k ? ss[k - 1] : null;
      inner = `<p class="mut">الربط يمنع انقطاع الحفظ بين الأوراد: اقرأ آخر ما سبق ثم أول هذا الورد مرارًا حتى يتصلا.</p>${prev ? `<div class="mtext prev"><p>${show(S.tash ? prev.u[prev.u.length - 1].t : strip(prev.u[prev.u.length - 1].t))}</p></div><div class="mlinkarrow">⬇</div>` : '<p class="note">هذا أول ورد في المتن.</p>'}<div class="mtext"><p>${show(units[0])}</p>${units[1] ? `<p>${show(units[1])}</p>` : ""}</div>`; }
    else { const keys = units.map(t => { const ws = t.split(/\s+/).filter(w => w !== "..." && strip(w).replace(/[^ء-ي]/g, "").length >= 3); return ws.length ? ws[Math.floor(ws.length / 2)] : null; });
      inner = `<div class="seg">${[["cl", "أكمل الكلمة"], ["ord", "رتّب"], ["full", "اكتب من حفظك"]].map(([t, n]) => `<a href="#/hifz/m/${esc(id)}/${k}?m=test&tt=${t}" class="${(q.tt || "cl") === t ? "on" : ""}">${n}</a>`).join("")}</div>`
        + ((q.tt || "cl") === "cl" ? `<form data-form="mcl" class="mtext">${units.map((t, i) => keys[i] ? `<p>${esc(t).replace(esc(keys[i]), `<input name="w${i}" data-a="${esc(keys[i])}" autocomplete="off" size="${Math.max(4, keys[i].length)}">`).replace(/ \.\.\. /, '<span class="sep">۝</span>')}</p>` : `<p>${show(t)}</p>`).join("")}<button class="btn p">صحّح</button> <span id="mres"></span></form>`
        : (q.tt === "ord") ? `<p class="mut">رتّب ${nazm ? "الأبيات" : "الجمل"} كما في المتن: اضغطها بالترتيب.</p><div class="mord" id="mord">${[...units.keys()].sort(() => Math.random() - .5).map(i => `<button class="btn mo" data-mt="ord" data-i="${i}">${show(units[i])}</button>`).join("")}</div><ol id="mordout" class="mtext"></ol><span id="mres"></span>`
        : `<form data-form="mfull"><p class="mut">اكتب الورد من حفظك (لا يُشترط التشكيل)، ثم قارن.</p><textarea name="t" style="min-height:160px" dir="rtl"></textarea><button class="btn p">قارن</button></form><div id="mres"></div>`); }
    view(`<p><a href="#/hifz/m/${esc(id)}">← ${esc(x.t)}</a></p><h2>الورد ${toAr(k + 1)} من ${toAr(ss.length)}${g.h ? ` <small class="mut">— ${esc(g.h)}</small>` : ""}</h2>
      <nav class="tabs mmodes">${MODES.map(([z, n]) => `<a href="#/hifz/m/${esc(id)}/${k}?m=${z}" aria-selected="${z === m}">${n}</a>`).join("")}</nav>${m === "read" || m === "link" ? `<div class="row mhelp" style="gap:6px;margin:6px 0"><button class="btn s" data-mt="wm" aria-pressed="${SES.wm ? "true" : "false"}">💡 معاني الكلمات</button><button class="btn s" data-mt="sj">📖 شرح إجمالي</button></div>` : ""}${inner}
      <div class="savebar">${k ? `<a class="btn" href="#/hifz/m/${esc(id)}/${k - 1}?m=${m}">→ السابق</a>` : ""}<button class="btn p" data-mt="done">✓ حفظت هذا الورد</button>${k < ss.length - 1 ? `<a class="btn" href="#/hifz/m/${esc(id)}/${k + 1}">التالي ←</a>` : ""}<a class="btn s" href="#/book/${esc(x.b)}/${g.p}">موضعه في الكتاب</a></div>`);
  }
  // درجات الإخفاء: «الشطر الثاني» (أو النصف الثاني للمنثور) تُخفى كلماته، و«الكلمات المفتاحية» تُخفى فيها الكلمات الطويلة (٤ حروف فأكثر دون التشكيل)
  const hidDg = (t, j, dg) => { const toks = t.split(/(\s+)/); if (dg === "key") return strip(toks[j] || "").replace(/[^ء-ي]/g, "").length >= 4; const si = toks.indexOf("..."); return j > (si >= 0 ? si : Math.floor(toks.length / 2)); };
  const hid = (i, j, lv) => ((i * 7 + j * 13) % 8) < lv * 2;
  const firstOf = w => { const m = strip(w).match(/[ء-ي]/); return m ? m[0] : w.slice(0, 1); };
  /* مظهر الورد (يحفظه القارئ على جهازه): حجم الخط، تباعد الأسطر، التشكيل، سرعة القراءة الصوتية */
  const LOOK0 = { fs: 1.25, lh: 2.3, tash: null, rate: .85, voice: "", font: "" };
  const look = () => { let o = {}; try { o = JSON.parse(localStorage.getItem("hz_look") || "{}"); } catch (e) { } const l = Object.assign({}, LOOK0, o); if (l.tash === null) l.tash = !!S.tash; return l; };
  const setLook = p => { try { localStorage.setItem("hz_look", JSON.stringify(Object.assign({}, JSON.parse(localStorage.getItem("hz_look") || "{}"), p))); } catch (e) { } };
  const lookCss = l => `--hfs:${l.fs}rem;--hlh:${l.lh}${l.font ? `;--hff:${l.font}` : ""}`;
  const HFONTS = [["", "الخط: الافتراضي (أميري)"], ["SDSL Kitab", "كتاب"], ["SDSL Scheherazade New", "شهرزاد"], ["SDSL Lateef", "لطيف"], ["SDSL Noto Naskh Arabic", "نسخ"], ["SDSL Markazi Text", "مركزي"], ["AQL", "خط المصحف"]];
  const lookBar = l => `<div class="hzlook" role="group" aria-label="مظهر النص"><button type="button" class="ic" data-mt="look" data-k="fs" data-d="-.1" aria-label="تصغير الخط">أ-</button><button type="button" class="ic" data-mt="look" data-k="fs" data-d=".1" aria-label="تكبير الخط">أ+</button><button type="button" class="ic" data-mt="look" data-k="lh" data-d="-.2" aria-label="تضييق الأسطر">≡</button><button type="button" class="ic" data-mt="look" data-k="lh" data-d=".2" aria-label="توسيع الأسطر">☰</button><button type="button" class="ic${l.tash ? " on" : ""}" data-mt="look" data-k="tash" aria-pressed="${l.tash}">التشكيل</button><select data-mt="voice" aria-label="القارئ">${[["", "القارئ: الأفضل تلقائيًا"]].concat(arVoices().map(v => [v.name, v.name.replace(/Microsoft |Google /, "").slice(0, 28)])).map(([v, n]) => `<option value="${esc(v)}"${v === (l.voice || "") ? " selected" : ""}>${esc(n)}</option>`).join("")}</select><select data-mt="rate" aria-label="سرعة القراءة">${[[.7, "بطيئة"], [.85, "عادية"], [1, "سريعة"]].map(([v, n]) => `<option value="${v}"${v === l.rate ? " selected" : ""}>${n}</option>`).join("")}</select><select data-mt="font" aria-label="خط المتن">${HFONTS.map(([v, n]) => `<option value="${esc(v)}"${v === (l.font || "") ? " selected" : ""}>${esc(n)}</option>`).join("")}</select><button type="button" class="ic" data-mt="hideall" aria-pressed="false" title="يحجب المتن كله لتختبر حفظك؛ اضغط أي جملة لتظهر">🙈 إخفاء المتن</button></div>`;
  const PLAY = '<svg class="pli" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10-6.5a1 1 0 0 0 0-1.72l-10-6.5A1 1 0 0 0 8 5.5z"/></svg>';
  const arVoices = () => speechSynthesis.getVoices().filter(x => /^ar/i.test(x.lang));
  const bestVoice = () => { const vs = arVoices(); const pick = look().voice && vs.find(v => v.name === look().voice); if (pick) return pick; const sc = v => (/neural|natural|premium|enhanced|online/i.test(v.name) ? 4 : 0) + (/google|microsoft|majed|tarik|hoda|shakir|laila/i.test(v.name) ? 2 : 0) + (/SA|EG|AE/i.test(v.lang) ? 1 : 0) + (v.localService ? 0 : 1); return vs.sort((a, b) => sc(b) - sc(a))[0]; };
  let SAYQ = 0;
  const say = (t, onstart, onend) => { try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(strip(t).replace(/\.\.\./g, "،")); u.lang = "ar-SA"; const v = bestVoice(); if (v) u.voice = v; u.rate = look().rate; if (onstart) u.onstart = onstart; if (onend) u.onend = onend; u.onerror = onend || null; speechSynthesis.speak(u); return u; } catch (e) { toast("المتصفح لا يدعم القراءة الصوتية"); } };
  const mark = i => { document.querySelectorAll(".mtext p.mu.sp").forEach(p => p.classList.remove("sp")); if (i != null) { const p = document.querySelector('.mtext p.mu[data-u="' + i + '"]'); if (p) { p.classList.add("sp"); p.scrollIntoView({ block: "nearest", behavior: "smooth" }); } } };
  const sayOne = i => say(SES.g.u[i].t, () => mark(i), () => mark(null));
  // القراءة المتصلة: الورد يُقرأ بمقاطع كبيرة (حتى نحو ٤٥٠ حرفًا تنتهي بنهاية فقرة)، لا سطرًا سطرًا؛ ويتحرك التمييز مع المقطع
  const chunks = us => { const out = []; let cur = null; us.forEach((u, i) => { const t = strip(u.t).replace(/\.\.\./g, "،"); if (!cur || cur.t.length + t.length > 450) { cur = { t: "", ix: [] }; out.push(cur); } cur.t += (cur.t ? " " : "") + t; cur.ix.push(i); }); return out; };
  const markMany = ix => { document.querySelectorAll(".mtext p.mu.sp").forEach(p => p.classList.remove("sp")); ix.forEach((i, k) => { const p = document.querySelector('.mtext p.mu[data-u="' + i + '"]'); if (p) { p.classList.add("sp"); if (!k) p.scrollIntoView({ block: "nearest", behavior: "smooth" }); } }); };
  const sayAll = () => { const my = ++SAYQ, cs = chunks(SES.g.u); const go = i => { if (my !== SAYQ || i >= cs.length) { mark(null); if (my === SAYQ) { SES.rep++; const c = $("#mrc"); if (c) c.textContent = toAr(SES.rep); } return; } say(cs[i].t, () => markMany(cs[i].ix), () => setTimeout(() => go(i + 1), 200)); }; go(0); };
  // الكلمة تحت موضع النقر (حدودها المسافات)
  const wordAtPoint = e => { try { const r = document.caretRangeFromPoint ? document.caretRangeFromPoint(e.clientX, e.clientY) : (() => { const c = document.caretPositionFromPoint(e.clientX, e.clientY); const rr = document.createRange(); rr.setStart(c.offsetNode, c.offset); return rr; })(); const n = r.startContainer; if (!n || n.nodeType !== 3) return ""; const t = n.textContent; let i = r.startOffset, a = i, z = i; while (a > 0 && !/\s/.test(t[a - 1])) a--; while (z < t.length && !/\s/.test(t[z])) z++; const w = t.slice(a, z).replace(/[^؀-ۿ]/g, ""); return w.length > 1 ? w : ""; } catch (x) { return ""; } };
  let REC = null;
  document.addEventListener("change", e => { const r = e.target.closest && e.target.closest('select[data-mt="rate"]'); if (r) setLook({ rate: +r.value }); const v = e.target.closest && e.target.closest('select[data-mt="voice"]'); if (v) setLook({ voice: v.value }); const fo = e.target.closest && e.target.closest('select[data-mt="font"]'); if (fo) { setLook({ font: fo.value }); dispatchEvent(new HashChangeEvent("hashchange")); } });
  document.addEventListener("click", async e => {
    if (SES && SES.wm && e.target.closest(".mtext") && !e.target.closest("button")) { const wd = wordAtPoint(e); if (wd) { e.preventDefault(); if (typeof wordSheet === "function") wordSheet(wd, strip(SES.g.u.map(u => u.t).join(" ")), "lug", SES.x.b, SES.g.p); return; } }
    const w = e.target.closest(".mw"); if (w) { w.outerHTML = `<b class="mrev">${esc(w.dataset.w)}</b>`; return; }
    const mtEl = e.target.closest && e.target.closest(".mtext.hall .mt"); if (mtEl) { mtEl.classList.toggle("rv"); return; }
    const el = e.target.closest("[data-mt]"); if (!el) return; e.preventDefault(); const a = el.dataset.mt;
    if (a === "hideall") { const on = el.getAttribute("aria-pressed") !== "true"; el.setAttribute("aria-pressed", on ? "true" : "false"); el.classList.toggle("on", on); document.querySelectorAll(".mtext").forEach(t => { t.classList.toggle("hall", on); if (!on) t.querySelectorAll(".mt.rv").forEach(m => m.classList.remove("rv")); }); if (on) toast("حُجب المتن؛ اضغط أي جملة لتظهر، وأعد الضغط على الزر لإظهار الكل"); return; }
    if (a === "wm" && SES) { SES.wm = !SES.wm; el.setAttribute("aria-pressed", SES.wm ? "true" : "false"); el.classList.toggle("p", SES.wm); document.querySelectorAll(".mtext").forEach(t => t.classList.toggle("wmon", SES.wm)); if (SES.wm) toast("اضغط أي كلمة في النص لترى معناها من معاجم المكتبة"); return; }
    if (a === "sj" && SES) { const b = B(SES.x.b), sh = b ? shOf(SES.x, b) : []; openSheet("شرح إجمالي لـ" + SES.x.t, `<div class="wsheet"><p class="mut">الشرح الإجمالي يؤخذ من كتب الشرح في المكتبة نفسها بمصدره، ولا يُؤلَّف شرحٌ من عندنا.</p>${sh.length ? `<p><b>شروح هذا المتن:</b></p><p>${sh.slice().sort((p, q) => (q.id === b.sugg) - (p.id === b.sugg)).map(y => `<a class="chip" href="#/book/${esc(y.id)}/1">${esc(y.setTitle || y.title)}${y.id === b.sugg ? " ⭐" : ""}</a>`).join(" ")}</p><p class="mut">افتح الشرح المقترح (⭐) وابحث فيه عن موضع هذا الورد. لا شرح موثق مربوطٌ بهذا الورد بعينه بعد.</p>` : `<p class="note">لا شرح موثق لهذا المتن في المكتبة بعد.</p>`}</div>`); return; }
    if (a === "say" && SES) { SAYQ++; sayOne(+el.dataset.u); }
    else if (a === "stop") { SAYQ++; try { speechSynthesis.cancel(); } catch (e) { } mark(null); }
    else if (a === "look") { const l = look(), k = el.dataset.k; if (k === "tash") setLook({ tash: !l.tash }); else setLook({ [k]: Math.max(k === "fs" ? 1 : 1.6, Math.min(k === "fs" ? 2.2 : 3.2, +(l[k] + +el.dataset.d).toFixed(2))) }); dispatchEvent(new HashChangeEvent("hashchange")); }
    else if (a === "sayall" && SES) sayAll();
    else if (a === "rep" && SES) { SES.rep++; $("#mrc").textContent = toAr(SES.rep); if (SES.rep === 10) toast("أحسنت؛ جرّب الآن «الإخفاء التدريجي»"); }
    else if (a === "rec") { try { if (REC && REC.state === "recording") { REC.stop(); el.textContent = "🎙 سجّل تلاوتك"; return; } const st = await navigator.mediaDevices.getUserMedia({ audio: true }), ch = []; REC = new MediaRecorder(st); REC.ondataavailable = x => ch.push(x.data); REC.onstop = () => { st.getTracks().forEach(t => t.stop()); const au = $("#mrecp"); au.src = URL.createObjectURL(new Blob(ch, { type: REC.mimeType })); au.hidden = false; }; REC.start(); el.textContent = "⏹ أوقف التسجيل"; } catch (x) { toast("تعذر الوصول إلى الميكروفون"); } }
    else if (a === "ord" && SES) { const out = $("#mordout"), i = +el.dataset.i, n = out.children.length; const ok = i === n; out.insertAdjacentHTML("beforeend", `<li class="${ok ? "ok" : "no"}">${esc(strip(SES.g.u[i].t))}</li>`); el.remove(); if (!$("#mord").children.length) { const bad = out.querySelectorAll(".no").length; $("#mres").innerHTML = bad ? `<span class="warn">${toAr(bad)} في غير موضعه؛ أعد المحاولة.</span>` : "✔ الترتيب صحيح"; } }
    else if (a === "done" && SES) { const p = P(), id = SES.x.id; p[id] = p[id] || { pd: 1, d: 0, st: day() }; if (SES.k >= (p[id].d || 0)) { p[id].d = SES.k + 1; p[id].log = p[id].log || {}; p[id].log[day()] = (p[id].log[day()] || 0) + 1; const ks = Object.keys(p[id].log); if (ks.length > 60) delete p[id].log[ks[0]]; } p[id].n = SES.ss.length; push();
      if (typeof HZ !== "undefined") HZ.add([{ id: "m" + id + ":" + SES.k, b: SES.x.b, p: SES.g.p, cue: (SES.g.h ? SES.g.h + " — " : "") + strip(SES.g.u[0].t).split(/\s+/).slice(0, 5).join(" ") + " …", text: SES.g.u.map(u => u.t).join("\n") }]);
      toast("أحسنت! أُضيف الورد إلى المراجعة المتباعدة"); location.hash = SES.k < SES.ss.length - 1 && ((p[id].log || {})[day()] || 0) < (+p[id].pd || 1) ? "#/hifz/m/" + id + "/" + (SES.k + 1) : "#/hifz?t=mine"; }
    else if (a === "stop") { if (!confirm("إيقاف حفظ هذا المتن؟ يبقى ما حفظته في بطاقات المراجعة.")) return; delete P()[el.dataset.id]; push(); location.hash = "#/hifz?t=mine"; }
  });
  // مقارنة كلمة بكلمة (بلا تشكيل ولا همزات)
  const toks = s => String(s || "").split(/\s+/).map(w => [nz(w).join(""), w]).filter(x => x[0]);
  function diff(a, b) { const TA = toks(a), TB = toks(b), A = TA.map(x => x[0]), Bw = TB.map(x => x[0]), n = A.length, m = Bw.length, L = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === Bw[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const out = []; let i = 0, j = 0; while (i < n && j < m) { if (A[i] === Bw[j]) { out.push([0, TA[i][1]]); i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) { out.push([-1, TA[i][1]]); i++; } else { out.push([1, TB[j][1]]); j++; } }
    while (i < n) out.push([-1, TA[i++][1]]); while (j < m) out.push([1, TB[j++][1]]); return { out, sc: n ? L[0][0] / n : 0 }; }
  document.addEventListener("submit", async e => {
    const f = e.target.closest("[data-form=mplan],[data-form=mcl],[data-form=mfull],[data-form=madd],[data-form=mown]"); if (!f) return; e.preventDefault(); e.stopImmediatePropagation(); const k = f.dataset.form;
    if (k === "mplan") { const p = P(), id = f.dataset.id; p[id] = Object.assign(p[id] || { d: 0, st: day() }, { pd: +f.pd.value || 1 }); push(); toast("حُفظت خطتك"); location.hash = p[id].d ? "#/hifz?t=mine" : "#/hifz/m/" + id + "/0"; }
    else if (k === "mcl") { let ok = 0, n = 0; f.querySelectorAll("input[data-a]").forEach(i => { n++; const g = nz(i.value).join(" ") === nz(i.dataset.a).join(" "); if (g) ok++; i.classList.toggle("ok", g); i.classList.toggle("no", !g); if (!g) i.title = i.dataset.a; }); $("#mres").textContent = `${toAr(ok)} من ${toAr(n)} — ${ok === n ? "ممتاز" : "مرّر على الخانة الحمراء لترى الصواب"}`; }
    else if (k === "mfull" && SES) { const r = diff(SES.g.u.map(u => strip(u.t).replace(/\.\.\./g, " ")).join(" "), f.t.value), pc = Math.round(r.sc * 100); $("#mres").innerHTML = `<p class="note"><b>المطابقة ${toAr(pc)}٪</b> — ${pc >= 95 ? "حفظ متقن، أحسنت" : pc >= 80 ? "جيد، راجع المواضع المظللة" : "يحتاج إلى مزيد تكرار"}</p><div class="mtext mdiff">${r.out.map(([t, w]) => t === 0 ? esc(w) : t < 0 ? `<del title="سقط من حفظك">${esc(w)}</del>` : `<ins title="زيادة أو خطأ">${esc(w)}</ins>`).join(" ")}</div><p class="mut"><del>المشطوب</del> سقط منك، و<ins>المظلل</ins> زيادة أو خطأ.</p>`; }
    else if (k === "madd") await saveAdd(f);
    else if (k === "mown") ownAdd(f);
  }, true);

  /* ---------- إضافة العضو متنًا من المكتبة إلى حفظه ---------- */
  function ownForm(d, q) {
    const pre = q.b && B(q.b) ? B(q.b) : null, mine = own(), guess = b => /منظوم|نظم|ألفية|الفية|منظومة|قصيدة|لامية|نونية|ميمية|تحفة الأطفال|الجزرية|الشاطبية|البيقونية|الرحبية|السلم المنورق|ملحة/.test(b ? b.title : "") ? "nazm" : "nathr";
    return `<form class="card" data-form="mown"><h3>أضف متنًا من المكتبة إلى حفظك</h3><p class="mut">اختر أي كتاب أو متن من المكتبة، فيُقسَّم أورادًا وتعمل عليه خدمات الحفظ كلها: ورد اليوم، والقراءة والاستماع والتكرار، والإخفاء التدريجي، والحروف الأولى، والاختبارات، والتسميع بالصوت، وبطاقات المراجعة المتباعدة. يظهر في «محفوظاتي» ويتزامن بحسابك.</p>
      <label>الكتاب أو المتن</label><input name="b" list="mobooks" required placeholder="اكتب اسم الكتاب واختره من القائمة" value="${pre ? esc(pre.title) : ""}"><datalist id="mobooks">${BOOKS().filter(x => !x.hidden && !isArt(x) && !VOL2(x)).slice(0, 6000).map(x => `<option value="${esc(x.title)}">${esc(A(x.authorId).name || "")}</option>`).join("")}</datalist>
      <div class="row"><div><label>نوعه</label><select name="kind"><option value="nathr"${guess(pre) === "nathr" ? " selected" : ""}>منثور</option><option value="nazm"${guess(pre) === "nazm" ? " selected" : ""}>منظوم (أبيات)</option></select></div>
        <div><label>حجم الورد</label><input name="per" type="number" min="1" placeholder="٥ أبيات / ٦٠ كلمة"></div><div><label>الورد اليومي</label><select name="pd"><option>1</option><option>2</option><option>3</option><option>5</option></select></div></div>
      <label>نطاق الحفظ (اختياري): من صفحة — إلى صفحة، لحفظ جزء من كتاب أو باب منه</label><div class="row"><input name="from" type="number" min="1" placeholder="من"><input name="to" type="number" min="1" placeholder="إلى"></div>
      <div class="savebar"><button class="btn p">أضف وابدأ الحفظ</button> <span id="mownst" class="mut"></span></div></form>
      ${mine.length ? `<h3>متونك المضافة</h3>${mine.map(x => `<div class="bk"><b>${esc(x.t)}</b><span>${x.kind === "nazm" ? "منظوم" : "منثور"}${x.from ? " • ص " + toAr(x.from) + "–" + toAr(x.to || "") : ""}</span> <a class="btn s p" href="#/hifz/m/${esc(x.id)}">افتح</a> <button class="btn s danger" data-mt="ownrm" data-id="${esc(x.id)}">إزالة</button></div>`).join("")}` : ""}
      <p class="mut">ومتون السلّم المعتمدة في تبويب «سلّم المتون». ويمكنك أيضًا من صفحة أي كتاب: «📿 احفظه متنًا».</p>`;
  }
  function ownAdd(f) {
    const st = $("#mownst"), bt = String(f.b.value || "").trim(), b = BOOKS().find(y => y.title === bt) || BOOKS().find(y => norm(y.title) === norm(bt));
    if (!b) { st.textContent = "اختر الكتاب من القائمة"; return; }
    const from = +f.from.value || 0, to = +f.to.value || 0, ex = !from && !to && ((D && D.items) || []).find(y => y.b === b.id);
    if (ex) { const p = P(); p[ex.id] = Object.assign(p[ex.id] || { d: 0, st: day() }, { pd: +f.pd.value || 1 }); push(); toast("«" + ex.t + "» في سلّم المتون؛ بدأت حفظه"); location.hash = "#/hifz/m/" + encodeURIComponent(ex.id); return; }
    const id = "u" + b.id + (from ? "_" + from + "-" + (to || "") : "");
    const it = { id, t: b.title + (from ? ` (ص ${toAr(from)}${to ? "–" + toAr(to) : ""})` : ""), b: b.id, kind: f.kind.value, own: 1, sci: "own", lv: 0 };
    if (+f.per.value) it.per = +f.per.value; if (from) it.from = from; if (to) it.to = to;
    const l = own().filter(x => x.id !== id); l.push(it); S.mtnx = l; SEGC.delete(id);
    const p = P(); p[id] = Object.assign(p[id] || { d: 0, st: day() }, { pd: +f.pd.value || 1 }); push(); toast("أضيف «" + b.title + "» إلى حفظك");
    location.hash = "#/hifz/m/" + encodeURIComponent(id);
  }
  document.addEventListener("click", e => { const el = e.target.closest("[data-mt=ownrm]"); if (!el) return; e.preventDefault(); if (!confirm("إزالة هذا المتن من حفظك؟ (يبقى تقدمك محفوظًا إن أعدت إضافته)")) return;
    S.mtnx = own().filter(x => x.id !== el.dataset.id); push(); route(); });

  /* ---------- الإدارة: إضافة متن وتصنيفه ---------- */
  function adminForm(d) {
    const pre = d.items.find(x => x.id === parse().q.add) || {};
    const sel = (n, arr, v) => `<select name="${n}">${arr.map(([k, t]) => `<option value="${k}"${String(k) === String(v) ? " selected" : ""}>${esc(t)}</option>`).join("")}</select>`;
    return `${needGH()}<form class="card" data-form="madd"><h3>${pre.id ? "إتاحة المتن: " + esc(pre.t) : "إضافة متن إلى السلّم"}</h3><input type="hidden" name="id" value="${esc(pre.id || "")}">
      <label>اسم المتن</label><input name="t" required value="${esc(pre.t || "")}">
      <div class="row"><div><label>العلم</label>${sel("sci", d.sci.map(s => [s[0], s[1]]), pre.sci)}</div><div><label>المرحلة</label>${sel("lv", d.lv.map(l => [l[0], l[1]]), pre.lv || 1)}</div><div><label>الترتيب في المرحلة</label><input name="ord" type="number" min="1" value="${pre.ord || 1}"></div><div><label>نوعه</label>${sel("kind", [["nathr", "منثور"], ["nazm", "منظوم (أبيات)"]], pre.kind || "nathr")}</div></div>
      <label>المتن من كتاب في المكتبة</label><input name="b" list="mbooks" placeholder="اكتب اسم الكتاب واختره" value="${pre.b && B(pre.b) ? esc(B(pre.b).title) : ""}"><datalist id="mbooks">${BOOKS().filter(x => !x.hidden && !isArt(x)).slice(0, 5000).map(x => `<option value="${esc(x.title)}">`).join("")}</datalist>
      <details${pre.b ? "" : " open"}><summary>أو الصق نص المتن (يُنشأ كتابًا في المكتبة العامة)</summary><label>المؤلف</label><input name="au" value="${esc(pre.au || "")}"><label>النص (للمنظوم: كل بيت في سطر، والشطران بينهما « ... »؛ والسطر الذي يبدأ بـ «# » عنوان باب)</label><textarea name="text" style="min-height:200px" dir="rtl"></textarea><label>المصدر أو الطبعة</label><input name="src"></details>
      <label>حجم الورد (أبيات للمنظوم، أو كلمات للمنثور؛ اختياري)</label><input name="per" type="number" min="1" value="${pre.per || ""}">
      <label>نطاق المتن في الكتاب (اختياري): من صفحة — إلى صفحة. يُستبعد آليًا ما سواه: المقدمات وبيانات الطبعة والفهارس</label><div class="row"><input name="from" type="number" min="1" value="${pre.from || ""}" placeholder="من"><input name="to" type="number" min="1" value="${pre.to || ""}" placeholder="إلى"></div>
      <div class="savebar"><button class="btn p">حفظ</button> <span id="maddst" class="mut"></span></div></form>
      <h3>المتون في السلّم</h3>${d.items.filter(x => !x.own).map(x => `<div class="bk"><b>${esc(x.t)}</b><span>${esc((d.sci.find(s => s[0] === x.sci) || [])[1] || "")} • المرحلة ${toAr(x.lv)} • ${toAr(x.ord || 1)}${x.b && B(x.b) ? "" : " • غير متاح"}</span> <a class="btn s" href="#/hifz?t=admin&add=${esc(x.id)}">تعديل</a></div>`).join("")}`;
  }
  async function saveAdd(f) {
    const st = $("#maddst"), fd = new FormData(f); if (!GH.on) { st.textContent = "فعّل الإدارة المباشرة أولًا."; return; }
    try {
      const t = String(fd.get("t")).trim(); let bid = ""; const bt = String(fd.get("b") || "").trim(), text = String(fd.get("text") || "").trim();
      if (bt) { const x = BOOKS().find(y => y.title === bt); if (!x) throw new Error("اختر الكتاب من القائمة"); bid = x.id; }
      else if (text) { st.textContent = "جارٍ إنشاء كتاب المتن…"; const aname = String(fd.get("au") || "").trim(); let aid = (lib.authors.find(a => norm(a.name) === norm(aname)) || {}).id;
        if (!aid && aname) { aid = "u_a" + Date.now().toString(36); await ghSaveAuthor({ id: aid, name: aname, col: "turath", bio: "" }); }
        const pages = splitPages(text, "auto", 1800), toc = []; pages.forEach((pg, i) => pg.split("\n").forEach(l => { if (/^#\s/.test(l)) toc.push({ t: l.replace(/^#\s*/, ""), p: i + 1 }); }));
        bid = "mt" + Date.now().toString(36); await ghSaveBook({ id: bid, title: t, authorId: aid || "a8", topicId: (lib.topics.find(z => z.for !== "articles") || {}).id, col: "turath", type: "book", tags: ["matn"], source: String(fd.get("src") || "").trim() }, pages, toc); }
      const id = String(fd.get("id") || "").trim() || bid || "m" + Date.now().toString(36);
      const it = { id, t, sci: fd.get("sci"), lv: +fd.get("lv"), ord: +fd.get("ord") || 1, kind: fd.get("kind") }; if (bid) it.b = bid; if (+fd.get("per")) it.per = +fd.get("per"); if (+fd.get("from")) it.from = +fd.get("from"); if (+fd.get("to")) it.to = +fd.get("to"); if (fd.get("au")) it.au = String(fd.get("au")).trim();
      await GH.editJSON("data/mutun.json", o => { o = o || D; const ex = o.items.find(x => x.id === id); if (ex) Object.assign(ex, it); else o.items.push(it); return o; }, "حفظ المتون: " + t);
      D = null; SEGC.delete(id); st.textContent = "✓ حُفظ، ويظهر في السلّم خلال دقيقة."; setTimeout(() => location.hash = "#/hifz?t=ladder&s=" + it.sci, 900);
    } catch (e) { st.textContent = e.message; }
  }
  return { view: main, load, segs };
})();
