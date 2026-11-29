/* الترحيب الصوتي (welcome.js): رسالة صوتية قصيرة تظهر في بطاقة صغيرة عند فتح الموقع أو قسم بعينه، يمكن إغلاقها.
   الأصوات تُولَّد مرة واحدة بـElevenLabs عند حفظ الرسالة في الإدارة وتُحفظ ملفات ثابتة (data/welcome/*.mp3)، فلا تكلفة عند كل زيارة.
   الإعداد في data/welcome.json؛ يحاول التشغيل التلقائي إن سمح المتصفح وإلا يظهر زر تشغيل؛ وتُظهَر كل رسالة مرة واحدة في اليوم على الجهاز.
   الإدارة: بطاقة «الترحيب الصوتي» في صفحة إدارة الصوتيات (WEL.card): نص، صوت، صفحات التشغيل، تفعيل/تعطيل؛ والتحويل عند الحفظ. */
const WEL = (() => {
  const LS = "sdsl:wel", KEY = () => { try { return JSON.parse(localStorage.getItem(LS) || "{}") } catch (e) { return {} } };
  const SAVE = o => { try { localStorage.setItem(LS, JSON.stringify(o)) } catch (e) { } };
  const day = () => new Date().toISOString().slice(0, 10);
  const PAGES = [["home", "الرئيسية"], ["talaea", "الطلائع"], ["mushaf", "المصحف"], ["hadith", "الحديث"], ["mawsua", "الموسوعات"], ["articles", "المقالات"], ["library", "المكتبة"], ["fatawa", "الفتاوى"], ["*", "كل الصفحات"]];
  let CFG = null, cur = null, audio = null;
  const esc_ = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const load = async () => { if (CFG) return CFG; try { const r = await fetch("data/welcome.json?h=" + Math.floor(Date.now() / 3.6e6)); CFG = r.ok ? await r.json() : { msgs: [] } } catch (e) { CFG = { msgs: [] } } return CFG; };
  const pageKey = () => { try { if (typeof parse === "function") return parse().p[0] || "home" } catch (e) { } const h = (location.hash || "").replace(/^#\/?/, "").split(/[?\/]/)[0]; return h || "home"; };
  const close = (mark) => { if (audio) { try { audio.pause() } catch (e) { } audio = null } const c = document.getElementById("welcard"); if (c) c.remove(); if (cur && mark !== false) { const k = KEY(); k[cur] = day(); SAVE(k) } cur = null; };
  const busy = () => { try { return (typeof TTS !== "undefined" && TTS.on) || !!document.querySelector("audio:not([data-wel])") && [...document.querySelectorAll("audio")].some(a => !a.paused) } catch (e) { return false } };
  let showing = false;
  async function show() {
    if (showing) return; showing = true; try { await show_() } finally { showing = false }
  }
  async function show_() {
    if (document.getElementById("welcard")) return;
    const k = KEY(); if (k._off) return;
    const c = await load(), pk = pageKey(); if (document.getElementById("welcard")) return;
    const m = (c.msgs || []).find(x => x.on && x.file && (x.pages || []).some(p => p === "*" || p === pk) && k[x.id] !== day());
    if (!m) return; cur = m.id;
    const box = document.createElement("div"); box.id = "welcard"; box.setAttribute("role", "region"); box.setAttribute("aria-label", "ترحيب صوتي");
    box.innerHTML = `<button class="welb" data-wel="p" aria-label="تشغيل الترحيب"><span class="wi">▶</span> <span class="wl">ترحيب</span></button>`;
    document.body.appendChild(box);
    audio = new Audio(m.file + "?v=" + (c.v || 1)); audio.setAttribute("data-wel", "1");
    const setP = on => { const b = box.querySelector(".welb"); if (b) { b.querySelector(".wi").textContent = on ? "⏹" : "▶"; b.querySelector(".wl").textContent = on ? "إيقاف الترحيب" : "ترحيب"; b.setAttribute("aria-label", on ? "إيقاف الترحيب" : "تشغيل الترحيب") } };
    audio.onplay = () => setP(true); audio.onpause = () => setP(false); audio.onended = () => close();
    box.addEventListener("click", e => { const t = e.target.closest("[data-wel]"); if (!t) return; e.preventDefault(); const a = t.dataset.wel;
      if (a === "x") close(); else if (a === "off") { const kk = KEY(); kk._off = 1; SAVE(kk); close(false) }
      else if (a === "p" && audio) { if (audio.paused) audio.play().catch(() => { }); else close() } });
    const k2 = KEY(); k2[m.id] = day(); SAVE(k2);  // تُعدّ مُظهَرة اليوم: لا تتكرر مع كل زيارة
    if (!busy()) { try { const p = audio.play(); if (p && p.catch) p.catch(() => { }) } catch (e) { } }
  }
  const kick = () => setTimeout(() => { try { show() } catch (e) { } }, 1200);
  let lastK = null;
  const tick = () => { const pk = pageKey(); if (pk === lastK) return; lastK = pk;
    if (cur && CFG && !((CFG.msgs.find(x => x.id === cur) || { pages: [] }).pages.some(p => p === "*" || p === pk))) close(false); kick() };
  window.addEventListener("hashchange", () => setTimeout(tick, 300));
  setInterval(tick, 2000);  // بعض التنقلات داخل التطبيق لا تُطلق hashchange
  if (document.readyState === "complete") kick(); else window.addEventListener("load", kick);

  // ===== الإدارة =====
  const call = async (op, extra, mode) => { const r = await fetch("/api/edit", { method: "POST", headers: { "content-type": "application/json", Authorization: "Bearer " + ((typeof Auth !== "undefined" && Auth.token) || "") }, body: JSON.stringify(Object.assign({ mode: mode || "eleven", op }, extra || {})) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "تعذر الطلب"); return j };
  let ST = null, VOICES = [];
  const GV = [["Enceladus", "هادئ وعميق (المعتمد)"], ["Charon", "رصين"], ["Iapetus", "واضح"], ["Kore", "حازم"], ["Orus", "قوي"], ["Puck", "مرح"], ["Fenrir", "حماسي"], ["Aoede", "خفيف"], ["Zephyr", "مشرق"], ["Algieba", "ناعم"]], GS = [["warm", "دافئ ومرحّب وبطيء"], ["enthusiastic", "متحمس وبطيء"], ["calm", "هادئ ورزين"], ["plain", "بلا توجيه"]];
  const b64bytes = d => { const s = atob(String(d).split(",")[1] || ""), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u };
  async function card(box) {
    const c = JSON.parse(JSON.stringify(await load())); c.msgs = c.msgs || []; ST = c;
    const wrap = document.createElement("div"); wrap.className = "card welcard-adm"; box.appendChild(wrap);
    const render = () => {
      wrap.innerHTML = `<h3>🔊 الترحيب الصوتي</h3><p class="mut">رسائل صوتية قصيرة تظهر للزائر مرة في اليوم في الصفحات التي تختارها. يُحوَّل النص إلى صوت مرة واحدة عند الحفظ (Gemini أو ElevenLabs المجاني)، ثم يُخزَّن ملفًا ثابتًا فلا تكلفة على الزيارات. التوليد لا يحدث إلا بضغطك على «توليد معاينة»، والحفظ لا يتم إلا بعد اعتمادك.</p><div id="welq" class="mut"></div>
      ${c.msgs.map((m, i) => `<div class="welrow"><b>${esc_(m.title || m.id)}</b> <small>(${esc_((m.pages || []).map(p => (PAGES.find(x => x[0] === p) || [0, p])[1]).join("، "))} • ${esc_(m.vname || "")} • ${m.chars || 0} حرف)</small><div class="welrb"><label><input type="checkbox" data-wi="${i}" data-wa="on"${m.on ? " checked" : ""}> مفعّلة</label> <button class="btn s" data-wa="play" data-wi="${i}">▶ سماع</button> <button class="btn s" data-wa="edit" data-wi="${i}">تعديل</button></div></div>`).join("") || '<p class="mut">لا رسائل.</p>'}
      <button class="btn" data-wa="new">＋ رسالة جديدة</button><div id="welf"></div>`;
    };
    render();
    call("status").then(j => { ST.q = j; const q = wrap.querySelector("#welq"); if (q) q.textContent = `رصيد ElevenLabs: استُهلك ${j.used} من ${j.limit} حرف، وسقف المكتبة الشهري ٩٠٠٠ حرف (المتبقي ${Math.max(0, 9000 - j.used)}). أصوات Gemini مجانية بحصة يومية من Google لا تُقرأ برمجيًا؛ نعرض عدد مرات التوليد من هذه الصفحة في كل رسالة.` }).catch(() => { });
    const saveCfg = async msg => { c.v = (c.v || 1) + 1; await GH.put("data/welcome.json", JSON.stringify(c, null, 1), msg); };
    wrap.addEventListener("click", async e => {
      const t = e.target.closest("[data-wa]"); if (!t) return; const a = t.dataset.wa, i = +t.dataset.wi;
      if (a === "play") { const m = c.msgs[i]; try { new Audio(m.file + "?v=" + (c.v || 1)).play() } catch (x) { } }
      if (a === "edit" || a === "new") form(a === "edit" ? i : -1);
    });
    wrap.addEventListener("change", async e => { const t = e.target.closest("[data-wa=on]"); if (!t) return; c.msgs[+t.dataset.wi].on = t.checked; try { await saveCfg((t.checked ? "تفعيل" : "تعطيل") + " رسالة ترحيب صوتي"); toast("حُفظ") } catch (x) { toast("تعذر الحفظ: " + x.message) } });
    async function form(i) {
      const m = i >= 0 ? c.msgs[i] : { id: "w-" + Date.now().toString(36), on: true, pages: ["home"], title: "", text: "", voice: "gemini:Enceladus", model: "gemini-2.5-flash-preview-tts" };
      const f = wrap.querySelector("#welf"), isG = v => /^gemini:/.test(v || "");
      f.innerHTML = '<p class="mut">جارٍ تحميل الأصوات…</p>';
      try { if (!VOICES.length) VOICES = (await call("voices")).voices || [] } catch (x) { VOICES = [] }
      const opts = GV.map(v => `<option value="gemini:${v[0]}" data-n="${esc_(v[0] + " (Gemini) " + v[1])}"${m.voice === "gemini:" + v[0] ? " selected" : ""}>${esc_(v[0] + " (Gemini، مجاني): " + v[1])}</option>`).join("")
        + (VOICES.length ? `<optgroup label="ElevenLabs (حصة ٩٠٠٠ حرف)">${VOICES.map(v => `<option value="${esc_(v.id)}" data-n="${esc_(v.name)}"${m.voice === v.id ? " selected" : ""}>${esc_(v.name)}</option>`).join("")}</optgroup>` : "");
      f.innerHTML = `<div class="card"><label>العنوان (للإدارة)</label><input name="ti" value="${esc_(m.title)}">
      <label>النص المنطوق (يُستحسن مشكولًا لتحسين النطق؛ حتى ٤٠٠ حرف)</label><textarea name="tx" rows="4" maxlength="400">${esc_(m.text)}</textarea>
      <label>الصوت</label><select name="vo">${opts}</select>
      <label>أسلوب الأداء (لأصوات Gemini)</label><select name="sty">${GS.map(x => `<option value="${x[0]}"${(m.style || "warm") === x[0] ? " selected" : ""}>${x[1]}</option>`).join("")}</select>
      <label>تظهر في</label><div class="welpg">${PAGES.map(p => `<label class="inl"><input type="checkbox" name="pg" value="${p[0]}"${(m.pages || []).includes(p[0]) ? " checked" : ""}> ${p[1]}</label>`).join(" ")}</div>
      <label>أو أقسام أخرى (مفاتيح المسارات مفصولة بفواصل، مثل talahome,qa)</label><input name="xp" value="${esc_((m.pages || []).filter(p => !PAGES.some(x => x[0] === p)).join(","))}">
      <div id="welc" class="mut"></div>
      <div class="row"><button class="btn" data-wf="prev">▶ توليد معاينة (يستهلك من الحصة)</button> <span id="welpv" class="mut">لم تُولَّد معاينة بعد.</span></div>
      <label class="inl"><input type="checkbox" name="ok" disabled> اعتمدت النص والصوت بعد سماع المعاينة، وأوافق على حفظها صوتًا للترحيب</label>
      <div class="row"><button class="btn p" data-wf="save" disabled>اعتماد وحفظ</button><button class="btn" data-wf="cancel">إلغاء</button> <span id="wels" class="mut"></span></div></div>`;
      const g = n => f.querySelector("[name=" + n + "]"), st = f.querySelector("#wels"), pv = f.querySelector("#welpv"), sv = f.querySelector("[data-wf=save]"), okb = g("ok");
      let P = null, PA = null;  // المعاينة الأخيرة (لا تُحفظ إلا بعد الاعتماد؛ الحفظ يستعمل نفس الملف بلا توليد ثانٍ)
      const gen = () => (c.gen || []).filter(x => x.d.slice(0, 7) === day().slice(0, 7)).length;
      const cnt = () => { const n = g("tx").value.length, v = g("vo").value; f.querySelector("#welc").textContent = isG(v) ? `Gemini المجاني: لا تُحسب أحرف، لكن له حصة يومية من Google؛ هذا الشهر ولّدنا ${gen()} مرة من هذه الصفحة.` : `ElevenLabs: ${n} حرف من الرصيد عند التوليد.` };
      const inval = () => { P = null; if (PA) { try { PA.pause() } catch (e) { } } PA = null; okb.checked = false; okb.disabled = true; sv.disabled = true; pv.textContent = "تغيّر الإعداد: ولّد معاينة جديدة."; cnt() };
      ["tx", "vo", "sty"].forEach(n => g(n).addEventListener("input", inval)); g("vo").addEventListener("change", inval); g("sty").addEventListener("change", inval); cnt();
      okb.addEventListener("change", () => { sv.disabled = !(okb.checked && P) });
      f.onclick = async ev => { const b = ev.target.closest("[data-wf]"); if (!b) return; const w = b.dataset.wf; if (w === "cancel") { if (PA) { try { PA.pause() } catch (e) { } } f.innerHTML = ""; return }
        const tx = g("tx").value.trim(), vo = g("vo");
        const pages = [...f.querySelectorAll("[name=pg]:checked")].map(x => x.value).concat(g("xp").value.split(",").map(s => s.trim().replace(/[^\w*]/g, "")).filter(Boolean));
        if (w === "prev") {
          if (!tx) { st.textContent = "اكتب النص أولًا."; return }
          if (/أكبر مكتبة|أضخم مكتبة/.test(tx)) { st.textContent = "العبارة المعتمدة «أول مكتبة…» وليس «أكبر»."; return }
          const G = isG(vo.value); if (!G) { const used = ST.q ? ST.q.used : 0; if (used + tx.length > 9000) { st.textContent = `يتجاوز سقف ٩٠٠٠ حرف الشهري (المستهلك ${used}).`; return } }
          b.disabled = true; st.textContent = "جارٍ توليد المعاينة…";
          try {
            const r = G ? await call("speak", { text: tx, voice: vo.value.slice(7), style: g("sty").value }, "gtts") : await call("speak", { text: tx, voice: vo.value });
            P = { r, G }; c.gen = (c.gen || []).concat([{ d: day(), id: m.id, v: vo.value }]).slice(-200); if (!G && ST.q) ST.q.used += r.chars;
            if (PA) { try { PA.pause() } catch (e) { } } PA = new Audio(r.audio); PA.play().catch(() => { });
            pv.textContent = "✓ المعاينة جاهزة وتُشغَّل الآن. اسمعها ثم اعتمد."; okb.disabled = false; st.textContent = "";
          } catch (x) { st.textContent = "تعذر: " + x.message } b.disabled = false; return;
        }
        if (w === "save") {
          if (!P || !okb.checked) { st.textContent = "ولّد معاينة واعتمدها أولًا."; return }
          if (!pages.length) { st.textContent = "اختر صفحة واحدة على الأقل."; return }
          b.disabled = true; st.textContent = "جارٍ الحفظ…";
          try {
            const r = P.r, ext = /audio\/wav/.test(r.audio.slice(0, 20)) ? "wav" : "mp3", file = "data/welcome/" + m.id + "." + ext;
            await GH.put(file, b64bytes(r.audio), "ترحيب صوتي: " + (g("ti").value || m.id));
            Object.assign(m, { title: g("ti").value.trim() || m.id, text: tx, voice: vo.value, vname: vo.selectedOptions[0].dataset.n, style: g("sty").value, pages, file, chars: r.chars, model: r.model }); delete m.show;
            if (i < 0) c.msgs.push(m); await saveCfg("حفظ رسالة ترحيب صوتي: " + m.title);
            st.textContent = "✓ حُفظت، وتظهر على الموقع بعد النشر (دقائق)."; render();
          } catch (x) { st.textContent = "تعذر: " + x.message; b.disabled = false }
        }
      };
    }
  }
  return { show, card, close };
})();
