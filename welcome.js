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
    box.innerHTML = `<button class="welx" aria-label="إغلاق" data-wel="x">✕</button><button class="welp" data-wel="p" aria-label="تشغيل">▶</button><div class="welt"><b>🔊 ${esc_(m.title || "ترحيب")}</b><span>${esc_(m.show || m.text)}</span><a href="#" data-wel="off">لا أريد الترحيب الصوتي</a></div>`;
    document.body.appendChild(box);
    audio = new Audio(m.file + "?v=" + (c.v || 1)); audio.setAttribute("data-wel", "1");
    const setP = on => { const b = box.querySelector(".welp"); if (b) { b.textContent = on ? "⏸" : "▶"; b.setAttribute("aria-label", on ? "إيقاف مؤقت" : "تشغيل") } };
    audio.onplay = () => setP(true); audio.onpause = () => setP(false); audio.onended = () => { setP(false); setTimeout(() => close(), 1500) };
    box.addEventListener("click", e => { const t = e.target.closest("[data-wel]"); if (!t) return; e.preventDefault(); const a = t.dataset.wel;
      if (a === "x") close(); else if (a === "off") { const kk = KEY(); kk._off = 1; SAVE(kk); close(false) }
      else if (a === "p" && audio) { audio.paused ? audio.play().catch(() => { }) : audio.pause() } });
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
  const call = async (op, extra) => { const r = await fetch("/api/edit", { method: "POST", headers: { "content-type": "application/json", Authorization: "Bearer " + ((typeof Auth !== "undefined" && Auth.token) || "") }, body: JSON.stringify(Object.assign({ mode: "eleven", op }, extra || {})) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || "تعذر الطلب"); return j };
  let ST = null, VOICES = [];
  const b64bytes = d => { const s = atob(String(d).split(",")[1] || ""), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u };
  async function card(box) {
    const c = JSON.parse(JSON.stringify(await load())); c.msgs = c.msgs || []; ST = c;
    const wrap = document.createElement("div"); wrap.className = "card welcard-adm"; box.appendChild(wrap);
    const render = () => {
      wrap.innerHTML = `<h3>🔊 الترحيب الصوتي</h3><p class="mut">رسائل صوتية قصيرة تظهر للزائر مرة في اليوم في الصفحات التي تختارها. يُحوَّل النص إلى صوت مرة واحدة عند الحفظ (ElevenLabs المجاني، تُحسب الأحرف بما فيها التشكيل)، ثم يُخزَّن ملفًا ثابتًا فلا تكلفة على الزيارات.</p><div id="welq" class="mut"></div>
      ${c.msgs.map((m, i) => `<div class="welrow"><b>${esc_(m.title || m.id)}</b> <small>(${esc_((m.pages || []).map(p => (PAGES.find(x => x[0] === p) || [0, p])[1]).join("، "))} • ${esc_(m.vname || "")} • ${m.chars || 0} حرف)</small><div class="welrb"><label><input type="checkbox" data-wi="${i}" data-wa="on"${m.on ? " checked" : ""}> مفعّلة</label> <button class="btn s" data-wa="play" data-wi="${i}">▶ سماع</button> <button class="btn s" data-wa="edit" data-wi="${i}">تعديل</button></div></div>`).join("") || '<p class="mut">لا رسائل.</p>'}
      <button class="btn" data-wa="new">＋ رسالة جديدة</button><div id="welf"></div>`;
    };
    render();
    call("status").then(j => { ST.q = j; const q = wrap.querySelector("#welq"); if (q) q.textContent = `رصيد ElevenLabs: استُهلك ${j.used} من ${j.limit} حرف. سقف المكتبة الشهري ٩٠٠٠ حرف.` }).catch(() => { });
    const saveCfg = async msg => { c.v = (c.v || 1) + 1; await GH.put("data/welcome.json", JSON.stringify(c, null, 1), msg); };
    wrap.addEventListener("click", async e => {
      const t = e.target.closest("[data-wa]"); if (!t) return; const a = t.dataset.wa, i = +t.dataset.wi;
      if (a === "play") { const m = c.msgs[i]; try { new Audio(m.file + "?v=" + (c.v || 1)).play() } catch (x) { } }
      if (a === "edit" || a === "new") form(a === "edit" ? i : -1);
    });
    wrap.addEventListener("change", async e => { const t = e.target.closest("[data-wa=on]"); if (!t) return; c.msgs[+t.dataset.wi].on = t.checked; try { await saveCfg((t.checked ? "تفعيل" : "تعطيل") + " رسالة ترحيب صوتي"); toast("حُفظ") } catch (x) { toast("تعذر الحفظ: " + x.message) } });
    async function form(i) {
      const m = i >= 0 ? c.msgs[i] : { id: "w-" + Date.now().toString(36), on: true, pages: ["home"], title: "", text: "", voice: "", model: "eleven_multilingual_v2" };
      const f = wrap.querySelector("#welf"); f.innerHTML = '<p class="mut">جارٍ تحميل الأصوات…</p>';
      try { if (!VOICES.length) VOICES = (await call("voices")).voices || [] } catch (x) { f.innerHTML = '<p class="mut">تعذر تحميل الأصوات: ' + esc_(x.message) + "</p>"; return }
      f.innerHTML = `<div class="card"><label>العنوان (للإدارة)</label><input name="ti" value="${esc_(m.title)}">
      <label>النص المنطوق (يُستحسن مشكولًا لتحسين النطق؛ حتى ٤٠٠ حرف)</label><textarea name="tx" rows="4" maxlength="400">${esc_(m.text)}</textarea>
      <label>النص الظاهر في البطاقة (اختياري، بلا تشكيل)</label><textarea name="sh" rows="2" maxlength="300">${esc_(m.show || "")}</textarea>
      <label>الصوت</label><select name="vo">${VOICES.map(v => `<option value="${esc_(v.id)}" data-n="${esc_(v.name)}"${m.voice === v.id ? " selected" : ""}>${esc_(v.name)} ${esc_(v.cat === "premade" ? "" : "(" + v.cat + ")")}</option>`).join("")}</select>
      <label>تظهر في</label><div class="welpg">${PAGES.map(p => `<label class="inl"><input type="checkbox" name="pg" value="${p[0]}"${(m.pages || []).includes(p[0]) ? " checked" : ""}> ${p[1]}</label>`).join(" ")}</div>
      <label>أو أقسام أخرى (مفاتيح المسارات مفصولة بفواصل، مثل talahome,qa)</label><input name="xp" value="${esc_((m.pages || []).filter(p => !PAGES.some(x => x[0] === p)).join(","))}">
      <div id="welc" class="mut"></div><div class="row"><button class="btn p" data-wf="save">تحويل وحفظ</button><button class="btn" data-wf="cancel">إلغاء</button> <span id="wels" class="mut"></span></div></div>`;
      const cnt = () => { const n = f.querySelector("[name=tx]").value.length; f.querySelector("#welc").textContent = `التكلفة: ${n} حرف من رصيد ElevenLabs المجاني عند الحفظ (لا شيء عند الاستماع).` }; f.querySelector("[name=tx]").oninput = cnt; cnt();
      f.onclick = async ev => { const b = ev.target.closest("[data-wf]"); if (!b) return; if (b.dataset.wf === "cancel") { f.innerHTML = ""; return }
        const g = n => f.querySelector("[name=" + n + "]"), tx = g("tx").value.trim(), vo = g("vo"), st = f.querySelector("#wels");
        const pages = [...f.querySelectorAll("[name=pg]:checked")].map(x => x.value).concat(g("xp").value.split(",").map(s => s.trim().replace(/[^\w*]/g, "")).filter(Boolean));
        if (!tx || !pages.length) { st.textContent = "اكتب النص واختر صفحة واحدة على الأقل."; return }
        if (/أكبر مكتبة|أضخم مكتبة/.test(tx)) { st.textContent = "العبارة المعتمدة «أول مكتبة…» وليس «أكبر»."; return }
        const used = ST.q ? ST.q.used : 0; if (used + tx.length > 9000) { st.textContent = `يتجاوز سقف ٩٠٠٠ حرف الشهري (المستهلك ${used}).`; return }
        if (!confirm(`سيُحوَّل النص إلى صوت الآن بتكلفة ${tx.length} حرف من الرصيد المجاني. متابعة؟`)) return;
        b.disabled = true; st.textContent = "جارٍ التحويل…";
        try {
          const r = await call("speak", { text: tx, voice: vo.value }); const file = "data/welcome/" + m.id + ".mp3";
          await GH.put(file, b64bytes(r.audio), "ترحيب صوتي: " + (g("ti").value || m.id));
          Object.assign(m, { title: g("ti").value.trim() || m.id, text: tx, show: g("sh").value.trim(), voice: vo.value, vname: vo.selectedOptions[0].dataset.n, pages, file, chars: r.chars, model: r.model });
          if (i < 0) c.msgs.push(m); await saveCfg("حفظ رسالة ترحيب صوتي: " + m.title);
          st.textContent = "✓ حُفظت، وتظهر على الموقع بعد النشر (دقائق)."; if (ST.q) ST.q.used += r.chars; render();
        } catch (x) { st.textContent = "تعذر: " + x.message; b.disabled = false }
      };
    }
  }
  return { show, card, close };
})();
