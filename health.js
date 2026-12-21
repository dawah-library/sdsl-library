/* لسان «صحة النظام» في الإدارة (#/admin?t=health): ما طُبّق وما لم يُطبَّق من قاعدة البيانات، وحال المهام الآلية، وطابور الاستيراد، وما يحتاج انتباه المالك الآن.
   كله قراءة فقط: فحص وجود الجداول والأعمدة بالمفتاح العام، وقراءة عامة من واجهة GitHub وملفات data. لا أسرار ولا كتابة. */
const ADMH = (() => {
  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const REPO = (typeof CFG !== "undefined" && CFG.repo) || "dawah-library/sdsl-library";
  // [الجدول، العمود المطلوب أو "*"، الترحيل الذي ينشئه، ما يعطّله غيابه]
  const NEED = [
    ["profiles", "role", "schema.sql", "الأدوار والصلاحيات"], ["push_subs", "*", "schema.sql", "إشعارات الجهاز"], ["notifications", "*", "schema.sql", "جرس الإشعارات"],
    ["reading_plans", "remind_at", "schema.sql", "خطط القراءة وتذكيرها"], ["broadcasts", "kind", "2026-11-20-member-notify.sql", "الرسائل العامة بأنواعها"],
    ["group_reads", "remind_on", "2026-11-20-member-notify.sql", "تذكير القراءة الجماعية"], ["group_reads", "week_days", "2026-11-13-roles-audio-groups.sql", "أيام القراءة الجماعية"],
    ["member_prefs", "*", "2026-11-20-member-notify.sql", "تفضيلات إشعارات العضو والاشتراك التلقائي"], ["notify_state", "*", "2026-11-20-member-notify.sql", "حالة خدمة الإشعارات"],
    ["subscribers", "*", "2026-11-20-subscribers.sql", "النشرة البريدية"], ["comparisons", "*", "2026-11-20-comparisons.sql", "مقارنات الكتب"],
    ["hifz_plans", "*", "2026-11-27-hifz.sql", "تذكير ورد الحفظ"], ["hifz_log", "*", "2026-11-27-hifz.sql", "سجل الحفظ"], ["tala_kids", "*", "2026-11-28-tala-kids.sql", "حسابات الأبناء في الطلائع وتنبيهات الوالدين"]
  ];
  const ago = t => { const m = Math.round((Date.now() - new Date(t).getTime()) / 6e4); return m < 60 ? m + " د" : m < 2880 ? Math.round(m / 60) + " س" : Math.round(m / 1440) + " يوم" };
  const row = (ok, name, note, link) => `<div class="row" style="gap:8px;align-items:center;padding:4px 0;border-bottom:1px solid var(--line,#ddd3)"><span aria-hidden="true">${ok === true ? "✅" : ok === false ? "❌" : "⚠️"}</span><b style="flex:1">${link ? `<a href="${esc(link)}" target="_blank" rel="noopener">${esc(name)}</a>` : esc(name)}</b><span class="mut">${esc(note)}</span></div>`;
  async function db() {
    const out = []; const sb = typeof Auth !== "undefined" && Auth.sb;
    if (!sb) return { rows: [], bad: 0, note: "قاعدة البيانات غير متصلة في هذه الجلسة" };
    for (const [t, c, f, what] of NEED) {
      let ok = true, why = "";
      try { const { error } = await sb.from(t).select(c).limit(1); if (error) { ok = false; why = /42703|column/i.test(error.code + error.message) ? "عمود ناقص" : /PGRST205|42P01|schema cache|does not exist/i.test(error.code + error.message) ? "جدول ناقص" : (error.code || error.message || "").slice(0, 40); if (!/عمود|جدول/.test(why)) ok = null; } } catch (e) { ok = null; why = "تعذر الفحص" }
      out.push({ t, c, f, what, ok, why });
    }
    return { rows: out, bad: out.filter(x => x.ok === false).length };
  }
  async function runner() {
    const sb = typeof Auth !== "undefined" && Auth.sb; if (!sb) return "none";
    try { const { error } = await sb.rpc("admin_run_migration", { p_name: "probe", p_sql: "" }); const m = String((error && (error.code + " " + error.message)) || ""); if (/PGRST202|schema cache|could not find/i.test(m)) return "missing"; if (/42501|admin only/i.test(m)) return "denied"; return "ready" } catch (e) { return "none" }
  }
  async function apply(file, btn, el) {
    btn.disabled = true; btn.textContent = "جارٍ التطبيق…";
    try {
      const r = await fetch(`https://raw.githubusercontent.com/${REPO}/main/supabase/migrations/${file}?t=${Date.now()}`); if (!r.ok) throw new Error("تعذر قراءة الملف من المستودع");
      const sql = await r.text(); const { data, error } = await Auth.sb.rpc("admin_run_migration", { p_name: file, p_sql: sql });
      if (error) throw new Error(error.message); if (data && data.ok === false) throw new Error(data.error || "فشل");
      btn.textContent = "✅ طُبّق"; setTimeout(() => render(el), 800);
    } catch (e) { btn.disabled = false; btn.textContent = "أعد المحاولة"; const n = document.createElement("div"); n.className = "note warn"; n.textContent = "فشل تطبيق " + file + ": " + String(e.message || e).slice(0, 200); btn.parentNode.appendChild(n); }
  }
  async function runs() {
    try {
      const r = await fetch(`https://api.github.com/repos/${REPO}/actions/runs?per_page=100`); if (!r.ok) throw 0;
      const L = (await r.json()).workflow_runs || [], by = new Map();
      for (const x of L) if (!by.has(x.name)) by.set(x.name, x);
      return [...by.values()].map(x => {
        const age = (Date.now() - new Date(x.created_at).getTime()) / 6e4;
        let st = x.status === "completed" ? (x.conclusion === "success" ? "ok" : x.conclusion === "cancelled" || x.conclusion === "skipped" ? "warn" : "bad") : (x.status === "queued" && age > 60 ? "bad" : "run");
        return { name: x.name, st, concl: x.conclusion || x.status, at: x.created_at, url: x.html_url, ev: x.event };
      });
    } catch (e) { return null }
  }
  async function crew() {
    try {
      const r = await fetch(`https://api.github.com/repos/${REPO}/commits?per_page=100`); if (!r.ok) throw 0;
      const by = new Map();
      for (const c of await r.json()) {
        const m0 = c.commit.message || "", n0 = (c.commit.author && c.commit.author.name) || "؟", n = /Agent: |Co-authored-by: sdsl-agent/.test(m0) ? "sdsl-agent (وكيل التطوير)" : n0, e = by.get(n) || { n, k: 0, at: c.commit.author.date, last: m0.split("\n")[0] };
        e.k++; by.set(n, e);
      }
      return [...by.values()].sort((a, b) => b.k - a.k);
    } catch (e) { return null }
  }
  const KIND = n => /github-actions|actions-user|bot/i.test(n) ? "آلي (مهمة مجدولة)" : /agent|instinct/i.test(n) ? "وكيل ذكاء اصطناعي" : "شخص أو حساب مشرف";
  async function nstats() {
    try { const t = typeof Auth !== "undefined" && Auth.sb && (await Auth.sb.auth.getSession()).data.session; if (!t) return null; const r = await fetch("api/notify", { headers: { "x-admin": "stats", Authorization: "Bearer " + t.access_token } }); return r.ok ? await r.json() : null } catch (e) { return null }
  }
  async function queue() {
    try { const r = await fetch("data/turathio-queue.json?t=" + Date.now()); const d = await r.json(); const done = Array.isArray(d.done) ? d.done : Object.keys(d.done || {}); const items = d.items || []; const dn = new Set(done); const rest = items.filter(i => !dn.has(i.id)), sk = {}; rest.filter(i => i.skip).forEach(i => (sk[i.skip] = sk[i.skip] || []).push(i.q || i.id)); return { total: items.length, done: items.filter(i => dn.has(i.id)).length, wait: rest.filter(i => !i.skip).map(i => i.q || i.id), skip: sk, nskip: rest.length - rest.filter(i => !i.skip).length } } catch (e) { return null }
  }
  async function render(el) {
    el.innerHTML = '<p class="mut">جارٍ الفحص الحي…</p>';
    const [D, R, Q, RN, C, N] = await Promise.all([db(), runs(), queue(), runner(), crew(), nstats()]);
    const badRuns = (R || []).filter(x => x.st === "bad"), attn = [];
    if (D.bad) attn.push(`${D.bad} عنصرا ناقصا في قاعدة البيانات (ترحيل لم يُطبَّق)`);
    badRuns.forEach(x => attn.push(`مهمة «${x.name}»: ${x.concl === "queued" ? "عالقة في الطابور" : "فشلت"} منذ ${ago(x.at)}`));
    if (Q && Q.wait.length) attn.push(`${Q.wait.length} كتبا في طابور الاستيراد لم تدخل بعد`);
    const head = attn.length ? `<div class="note warn" role="status"><b>يحتاج انتباهك الآن (${attn.length}):</b><ul style="margin:4px 0 0">${attn.map(a => `<li>${esc(a)}</li>`).join("")}</ul></div>` : '<div class="note" role="status">✅ لا شيء يحتاج انتباهك الآن.</div>';
    const miss = D.rows.filter(x => x.ok === false), files = [...new Set(miss.map(x => x.f))];
    const dbh = `<h3 style="font-size:1rem">قاعدة البيانات (الترحيلات)</h3>${D.note ? `<p class="mut">${esc(D.note)}</p>` : ""}<div class="card">${D.rows.map(x => row(x.ok, x.t + (x.c !== "*" ? "." + x.c : ""), x.ok === true ? x.what : x.what + (x.why ? " (" + x.why + ")" : ""))).join("")}</div>${files.filter(f => f !== "schema.sql").length ? `<div class="card" id="admh-ap"><b>تطبيق بضغطة:</b> ${RN === "ready" ? files.filter(f => f !== "schema.sql").map(f => `<div class="row" style="gap:8px;align-items:center;margin-top:6px"><code style="flex:1" dir="ltr">${esc(f)}</code><button class="btn p" data-mig="${esc(f)}">طبّق</button></div>`).join("") : RN === "missing" ? `<p class="mut">المشغّل غير مفعّل بعد. الصق مرة واحدة فقط ملف <a href="https://github.com/${REPO}/blob/main/supabase/migrations/2026-11-27-admin-migrate.sql" target="_blank" rel="noopener">2026-11-27-admin-migrate.sql</a> في محرر SQL (ملفه ASCII خالص)، وبعدها تظهر أزرار «طبّق» هنا.</p>` : `<p class="mut">زر التطبيق يعمل لحساب المدير فقط (الحالة: ${esc(RN)}).</p>`}</div>` : ""}${files.length ? `<p class="mut">الملفات الناقصة في <code>supabase/migrations</code> (أو schema.sql): ${files.map(f => `<code>${esc(f)}</code>`).join("، ")}. افتح <a href="https://github.com/${REPO}/tree/main/supabase/migrations" target="_blank" rel="noopener">المجلد</a> والصق الملف في محرر SQL بلوحة Supabase.</p>` : ""}`;
    const order = { bad: 0, run: 1, warn: 2, ok: 3 }, ico = { ok: "✅", bad: "❌", warn: "⚠️", run: "⏳" };
    const rh = `<h3 style="font-size:1rem">المهام الآلية (آخر تشغيل لكل مهمة)</h3>${R ? `<div class="card">${[...R].sort((a, b) => order[a.st] - order[b.st]).map(x => `<div class="row" style="gap:8px;align-items:center;padding:4px 0;border-bottom:1px solid var(--line,#ddd3)"><span aria-hidden="true">${ico[x.st]}</span><a style="flex:1" href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.name)}</a><span class="mut">${esc(x.concl)} · منذ ${ago(x.at)}</span></div>`).join("")}</div><p class="mut"><a href="https://github.com/${REPO}/actions" target="_blank" rel="noopener">كل المهام وتشغيلها يدويا ↗</a> (إعادة تشغيل المهمة العالقة: افتحها ثم Re-run أو ألغها ليبدأ التالي).</p>` : '<p class="mut">تعذر قراءة واجهة GitHub العامة الآن (حد الطلبات). أعد المحاولة بعد قليل.</p>'}`;
    const qh = `<h3 style="font-size:1rem">طابور استيراد الكتب</h3>${Q ? `<div class="card">${row(Q.wait.length ? null : true, `${Q.done} من ${Q.total} دخلت`, Q.wait.length ? "ينتظر: " + Q.wait.slice(0, 8).join("، ") + (Q.wait.length > 8 ? " …" : "") : "لا انتظار")}${Q.nskip ? row(true, `${Q.nskip} متروكة بسبب مسجّل (لا عطل)`, Object.entries(Q.skip).map(([w, l]) => `${w} (${l.length}): ${l.slice(0, 6).join("، ")}${l.length > 6 ? " …" : ""}`).join(" • ")) : ""}</div>` : '<p class="mut">تعذر قراءة الطابور.</p>'}`;
    const ch = `<h3 style="font-size:1rem">نشاط الفريق والوكلاء (آخر 100 تغيير في المستودع)</h3>${C ? `<div class="card">${C.map(x => `<div class="row" style="gap:8px;align-items:center;padding:4px 0;border-bottom:1px solid var(--line,#ddd3)"><b style="flex:1">${esc(x.n)}</b><span class="mut">${KIND(x.n)} · ${x.k} تغييرا · آخرها منذ ${ago(x.at)}</span></div>`).join("")}</div><p class="mut">الأدوار والصلاحيات المفوضة للأعضاء: <a href="#/team?t=people">مساحة الفريق ← الأعضاء</a>. المهام والنقاشات والقرارات: <a href="#/team">مساحة الفريق</a>.</p>` : '<p class="mut">تعذر قراءة النشاط الآن.</p>'}`;
    const nh = N && N.ok ? `<h3 style="font-size:1rem">النشرة والإشعارات (أعداد فقط)</h3><div class="card">${[["مشتركو النشرة الفعّالون", N.active + " من " + N.subscribers], ["ألغوا الاشتراك", N.unsubscribed], ["أعضاء لهم تفضيلات", N.members_with_prefs], ["أوقفوا إشعارات الجهاز", N.push_off], ["أوقفوا البريد", N.mail_off], ["أجهزة مشتركة بإشعارات الجهاز", N.push_devices], ["خطط حفظ فعّالة", N.hifz_active], ["مقارنات بانتظار اعتمادك", N.comparisons_pending]].map(([k, v]) => `<div class="row" style="gap:8px;padding:4px 0;border-bottom:1px solid var(--line,#ddd3)"><b style="flex:1">${esc(k)}</b><span>${esc(v == null ? "؟" : v)}</span></div>`).join("")}</div><p class="mut">إرسال رسالة أو جدولتها: <a href="#/admin?t=notify">لسان الإشعارات</a>.</p>` : "";
    el.innerHTML = head + dbh + rh + qh + nh + ch + '<div class="row"><button class="btn" id="admh-r">↻ إعادة الفحص</button></div>';
    const b = el.querySelector("#admh-r"); if (b) b.onclick = () => render(el);
    el.querySelectorAll("[data-mig]").forEach(x => x.onclick = () => apply(x.dataset.mig, x, el));
  }
  return { render };
})();
