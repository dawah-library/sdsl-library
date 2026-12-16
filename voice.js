/* الصوت في الموقع (voice.js):
   ١) VOICE.listen: محرك التعرف على الكلام العربي (Web Speech API في المتصفح، وبديله تسجيل الصوت وتفريغه بالخادم api/ask op=stt).
   ٢) البحث الصوتي: زر 🎤 يُضاف آليًّا إلى كل خانة بحث في الموقع (المكتبة، المقالات، المصحف، الحديث، المساعدَين…)،
      ويختار من بدائل التعرف أقربها إلى مفردات المكتبة (عناوين الكتب وأسماء المؤلفين والمصطلحات الشرعية) لرفع الدقة.
   ٣) TASMEE: وضع التسميع والحفظ (المصحف والحديث والمتون): يُخفى النص وتظهر الكلمة بعد قراءتها صحيحة فقط. */
const VOICE = (() => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const canSR = !!SR, canRec = !!(navigator.mediaDevices && window.MediaRecorder);
  const AR = s => String(s || "").replace(/[ً-ْٰـ]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ؤ/g, "و").replace(/ئ/g, "ي").replace(/[^ء-ي0-9a-z\s]/gi, " ").replace(/\s+/g, " ").trim();
  // مصطلحات يكثر خطأ التعرف فيها: تُصحَّح إلى رسمها المعروف
  const FIX = [[/صلي الله عليه وسلم|صلى الله عليه و سلم/g, "صلى الله عليه وسلم"], [/\bابن تيميه\b/g, "ابن تيمية"], [/\bياسر برهامي\b|\bياسر البرهامي\b/g, "ياسر برهامي"], [/\bالسلفيه\b/g, "السلفية"]];
  let VOC = null;
  const vocab = () => { if (VOC) return VOC; VOC = new Set(); try { (typeof lib !== "undefined" ? lib.books : []).slice(0, 20000).forEach(b => AR(b.title).split(" ").forEach(w => w.length > 2 && VOC.add(w)));
    (typeof lib !== "undefined" ? lib.authors : []).forEach(a => AR(a.name).split(" ").forEach(w => w.length > 2 && VOC.add(w))); } catch (e) { } return VOC; };
  const score = t => { const v = vocab(), w = AR(t).split(" ").filter(Boolean); return w.length ? w.filter(x => v.has(x)).length / w.length : 0; };
  const best = alts => { if (!alts.length) return ""; let b = alts[0], bs = -1; alts.forEach((a, i) => { const s = score(a.t) + (a.c || 0) * .5 - i * .05; if (s > bs) { bs = s; b = a; } }); let t = b.t; FIX.forEach(([r, x]) => t = t.replace(r, x)); return t; };
  // استماع واحد: يعيد النص (أو يتابع الكلام مع interim/continuous لخدمة التسميع)
  function listen(o) {
    o = o || {}; const lang = o.lang || "ar-EG";
    if (canSR) {
      const r = new SR(); r.lang = lang; r.interimResults = !!o.interim; r.continuous = !!o.continuous; r.maxAlternatives = o.alts || 5;
      r.onresult = e => { for (let i = e.resultIndex; i < e.results.length; i++) { const res = e.results[i], alts = [...res].map(a => ({ t: a.transcript, c: a.confidence }));
        if (o.onResult) o.onResult(o.raw ? alts : best(alts), res.isFinal, alts, i); } };
      r.onerror = e => o.onError && o.onError(e.error === "not-allowed" ? "لم يُسمح باستخدام الميكروفون" : e.error === "no-speech" ? "لم يُسمع كلام" : e.error);
      r.onend = () => o.onEnd && o.onEnd(); try { r.start(); } catch (e) { o.onError && o.onError(e.message); }
      return { stop: () => { try { r.stop(); } catch (e) { } }, abort: () => { try { r.abort(); } catch (e) { } } };
    }
    if (!canRec) { o.onError && o.onError("المتصفح لا يدعم التعرف على الصوت؛ جرّب Chrome أو Edge أو Safari الحديث"); return { stop() { }, abort() { } }; }
    // البديل: تسجيل ثم تفريغ بالخادم (Gemini) — لمتصفحات بلا Web Speech (Firefox)
    let mr = null, chunks = [], stream = null, dead = false;
    navigator.mediaDevices.getUserMedia({ audio: true }).then(s => { stream = s; mr = new MediaRecorder(s); mr.ondataavailable = e => chunks.push(e.data);
      mr.onstop = async () => { stream.getTracks().forEach(t => t.stop()); if (dead) return o.onEnd && o.onEnd();
        try { const t = await stt(new Blob(chunks, { type: mr.mimeType || "audio/webm" }), o.hint); if (o.onResult) o.onResult(t, true, [{ t }]); } catch (e) { o.onError && o.onError(e.message); } o.onEnd && o.onEnd(); };
      mr.start(); setTimeout(() => mr && mr.state === "recording" && mr.stop(), o.max || 12000); }).catch(() => { o.onError && o.onError("لم يُسمح باستخدام الميكروفون"); o.onEnd && o.onEnd(); });
    return { stop: () => mr && mr.state === "recording" && mr.stop(), abort: () => { dead = true; mr && mr.state === "recording" && mr.stop(); } };
  }
  // تفريغ ملف صوتي بالخادم (يستعمله المساعد العلمي أيضًا لرفع الملفات الصوتية)
  async function stt(blob, hint) {
    const b64 = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1]); r.onerror = no; r.readAsDataURL(blob); });
    const h = { "Content-Type": "application/json" }; try { const tk = typeof Auth !== "undefined" && Auth.sb && (await Auth.sb.auth.getSession()).data.session; if (tk) h.Authorization = "Bearer " + tk.access_token; } catch (e) { }
    const r = await fetch((CFG.askEndpoint || "api/ask"), { method: "POST", headers: h, body: JSON.stringify({ op: "stt", mime: blob.type || "audio/webm", audio: b64, hint: hint || "" }) });
    const j = await r.json().catch(() => ({})); if (!r.ok || !j.text) throw new Error(j.error || "تعذّر التفريغ"); return j.text;
  }

  // ---------- البحث الصوتي في كل خانات البحث ----------
  // رمز الميكروفون العالمي (خطّي بلون السمة)، ومعه موجات تنبض أثناء الاستماع
  const MIC = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M19 10v1a7 7 0 0 1-14 0v-1"/><path d="M12 18v4"/><path d="M8 22h8"/></svg><i class="vwave" aria-hidden="true"><b></b><b></b><b></b></i>';
  const SEL = 'input[type=search],input[name=q],input[data-voice],textarea[data-voice]';
  // الإملاء المتصل: يجمع الكلام عبر التوقفات ولا يمسح ما قيل؛ إذا أنهى المتصفح الاستماع عند السكوت أُعيد تلقائيًّا
  // وأُلحق الكلام الجديد بما سبقه. o.submit: إرسال تلقائي بعد سكوت o.silence (البحث)، وإلا يبقى حتى يضغط المستخدم (السؤال).
  const ANDROID = /Android/i.test(navigator.userAgent);
  function dictate(inp, o) {
    o = o || {}; const keep = o.append && inp.value.trim() ? inp.value.replace(/\s*$/, " ") : "";
    let acc = keep, cur = "", h = null, live = true, sub = false, heard = false, t1 = null, t0 = Date.now();
    const put = () => { inp.value = (acc + cur).replace(/[ \t]+/g, " ").replace(/^ /, ""); inp.dispatchEvent(new Event("input", { bubbles: true })); try { inp.scrollLeft = inp.scrollWidth; inp.scrollTop = inp.scrollHeight; } catch (e) { } };
    const idle = () => { clearTimeout(t1); const ms = heard ? (o.silence || 0) : (o.wait || 9000); if (ms) t1 = setTimeout(() => finish(!!o.submit && heard), ms); };
    const done = () => { clearTimeout(t1); cur = ""; put(); o.onEnd && o.onEnd(); if (sub && inp.value.trim()) { const f = inp.form; if (f && !inp.dataset.nosubmit) { if (f.requestSubmit) f.requestSubmit(); else f.submit(); } else inp.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); } };
    function run() {
      const seg = []; h = listen({ continuous: !ANDROID, interim: true, lang: o.lang,
        onResult: (t, fin, alts, i) => { heard = heard || !!String(t).trim(); if (!canSR) { acc += t + " "; cur = ""; put(); return; }
          seg[i == null ? seg.length : i] = t; cur = seg.filter(Boolean).join(" "); put(); idle(); },
        onError: m => { if (/لم يُسمع|aborted/.test(m)) return; if (/لم يُسمح|not-allowed|service-not-allowed|المتصفح لا يدعم/.test(m)) live = false; o.onError && o.onError(m); },
        onEnd: () => { h = null; acc = (acc + cur).replace(/\s*$/, " "); cur = "";
          if (live && canSR && Date.now() - t0 < (o.max || 180000)) setTimeout(() => live ? run() : done(), 120); else { live = false; done(); } } });
    }
    function finish(s) { if (!live && !h) return; live = false; sub = s; clearTimeout(t1); if (h) h.stop(); else done(); }
    run(); idle(); return { stop: s => finish(s === undefined ? !!o.submit && heard : s), abort: () => { sub = false; live = false; if (h) h.abort(); else done(); } };
  }
  function arm(inp) {
    if (inp.dataset.vmic || inp.dataset.novoice !== undefined || inp.closest("#side,#sheetB .pbl") || (!canSR && !canRec)) return; inp.dataset.vmic = 1;
    const b = document.createElement("button"); b.type = "button"; b.className = "vmic"; b.title = "البحث بالصوت"; b.setAttribute("aria-label", "البحث بالصوت"); b.innerHTML = MIC;
    // الميكروفون داخل الخانة نفسها (كمحركات البحث): غلاف نسبي يحمل الخانة والزر في طرفها
    const ta = inp.tagName === "TEXTAREA", inbox = inp.parentElement && inp.parentElement.classList.contains("aiin");
    if (inbox) { inp.insertAdjacentElement("afterend", b); b.classList.add("vin"); }
    else { const w = document.createElement("span"); w.className = "vfield" + (ta ? " vta" : ""); if (inp.style.flex) w.style.flex = inp.style.flex; if (inp.style.width) { w.style.width = inp.style.width; inp.style.width = ""; }
      if (inp.style.maxWidth) w.style.maxWidth = inp.style.maxWidth; const af = document.activeElement === inp; inp.parentNode.insertBefore(w, inp); w.appendChild(inp); w.appendChild(b); if (af) inp.focus(); }
    let h = null; const ask = ta || inp.dataset.nosubmit !== undefined;
    b.onclick = () => {
      if (h) { h.stop(); return; } const ph = inp.placeholder; b.classList.add("on"); b.title = "إنهاء"; inp.placeholder = "تكلَّم الآن… يُكمل الكلام بعد التوقف";
      h = dictate(inp, { append: ask, submit: !ask, silence: ask ? 0 : 2200, onError: m => typeof toast === "function" && toast("🎤 " + m),
        onEnd: () => { h = null; b.classList.remove("on"); b.title = "البحث بالصوت"; inp.placeholder = ph; if (ask) inp.focus(); } });
    };
  }
  const scan = root => (root.querySelectorAll ? root : document).querySelectorAll(SEL).forEach(arm);
  if (document.readyState !== "loading") scan(document); else document.addEventListener("DOMContentLoaded", () => scan(document));
  new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) { if (n.matches && n.matches(SEL)) arm(n); else if (n.querySelector && n.querySelector(SEL)) scan(n); } }).observe(document.documentElement, { childList: true, subtree: true });
  return { listen, dictate, stt, AR, canSR, canRec, ok: canSR || canRec, arm, MIC };
})();

/* ---------- وضع التسميع والحفظ (TASMEE) ----------
   يعمل في صفحة المصحف (خط المصحف أو النص العثماني) وصفحة الحديث (السند والمتن): زر «🎙 وضع التسميع والحفظ»
   يخفي الكلمات مع بقاء الصفحة وتنسيقها، ثم يتعرف على قراءة العضو كلمةً كلمة: لا تظهر الكلمة إلا إذا قُرئت صحيحة بالترتيب،
   ويتوقف الإظهار عند الخطأ أو التجاوز مع تنبيه لطيف وموضع التعثر. المطابقة تتسامح في الحركات والهمزات والتاء المربوطة
   واختلاف رسم المصحف (الألف الخنجرية والواو والياء الصغيرتين) وأخطاء النطق اليسيرة (فرق حرف في الكلمة الطويلة)، وتميزها عن تبديل الكلمة.
   البدائل: كتابة المحفوظ بدل الصوت. ويُحفظ على الجهاز مستوى الإتقان ومواضع التعثر لكل سورة أو حديث (tsm_v1) لاقتراح المراجعة. */
const TASMEE = (() => {
  const N = s => VOICE.AR(String(s || "").replace(/[ۖ-ࣰٰۭ-ࣿ]/g, "").replace(/ٱ/g, "ا")).replace(/^(?:ال)(?=..)/, "ال").replace(/\s+/g, "");
  const lev = (a, b) => { if (Math.abs(a.length - b.length) > 2) return 9; const d = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } } return d[b.length]; };
  // تساوي الكلمتين: بعد التطبيع، أو بفرق حرف في الكلمة الطويلة (خطأ نطق يسير)، أو بالسوابق المتصلة (و، ف، ب، ل، ك)
  const same = (r, t) => { r = N(r); t = N(t); if (!r || !t) return false; if (r === t) return true; const s = x => x.replace(/^[وفبلك](?=...)/, "").replace(/ا/g, "").replace(/[يو](?=.)/g, ""); if (s(r) === s(t)) return true; return t.length >= 5 && lev(r, t) <= 1; };
  const LS = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || "null"); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } };
  let S = null;  // الجلسة الحالية
  const wordsOf = root => {
    const q = root.querySelectorAll(".qpage .qg[data-t]"); if (q.length) return [...q].map(e => ({ e, t: e.dataset.t, k: e.dataset.k }));
    const w = root.querySelectorAll(".qtext .qw"); if (w.length) return [...w].map(e => ({ e, t: e.textContent, k: e.dataset.s + ":" + e.dataset.a }));
    const mt = root.querySelectorAll(".mu .mt"); if (mt.length) { const o2 = []; mt.forEach((p, pi) => { if (!p.dataset.tsw) { p.dataset.tsw = 1; p.innerHTML = p.innerHTML.split(/(<[^>]+>|\s+)/).map(x => x && !/^<|^\s+$/.test(x) && /[ء-ي]/.test(x) ? `<span class="tsw">${x}</span>` : x).join(""); } p.querySelectorAll(".tsw").forEach(e => o2.push({ e, t: e.textContent, k: "م" + pi })); }); return o2; }
    const out = []; root.querySelectorAll(".hds,.hdm").forEach((p, pi) => { if (!p.dataset.tsw) { p.dataset.tsw = 1; p.innerHTML = esc(p.textContent).split(/(\s+)/).map(x => /\S/.test(x) && /[ء-ي]/.test(x) ? `<span class="tsw">${x}</span>` : x).join(""); }
      p.querySelectorAll(".tsw").forEach(e => out.push({ e, t: e.textContent, k: pi ? "متن" : "سند" })); }); return out; };
  function start(root, key, title) {
    stop(); const W = wordsOf(root); if (!W.length) return toast("لا نص للتسميع هنا");
    S = { root, key, title, W, i: 0, err: 0, errs: {}, h: null, seg: {}, t0: Date.now() }; root.classList.add("tsm-on"); W.forEach(w => w.e.classList.add("tsw-h"));
    const from = root.querySelector(".tsm-from"); if (from) { const i = W.findIndex(w => w.e === from || from.contains(w.e)); if (i > 0) { for (let j = 0; j < i; j++) show(j); S.i = i; } }
    panel(); cur(); }
  const show = j => { const w = S.W[j]; if (w) { w.e.classList.remove("tsw-h", "tsw-x"); w.e.classList.add("tsw-ok"); } };
  function cur() { S.W.forEach(w => w.e.classList.remove("tsw-cur")); const w = S.W[S.i]; if (w) { w.e.classList.add("tsw-cur"); if (!inView(w.e)) w.e.scrollIntoView({ block: "center", behavior: "smooth" }); } prog(); if (S.i >= S.W.length) done(); }
  const phh = () => { const p = document.getElementById("tsmpanel") || document.getElementById("srpanel"); return p ? p.offsetHeight + 24 : 120; };
  const inView = e => { const r = e.getBoundingClientRect(); return r.top > 90 && r.bottom < innerHeight - phh(); };
  function prog() { const el = document.getElementById("tsmp"); if (!el) return; const p = Math.round(S.i * 100 / S.W.length); el.querySelector("i").style.width = p + "%"; el.querySelector("b").textContent = toAr(p) + "٪"; el.querySelector("span").textContent = toAr(S.i) + " من " + toAr(S.W.length) + " كلمة" + (S.err ? " • تعثّر " + toAr(S.err) : ""); }
  // مطابقة مرنة للكلمة: تساوٍ بعد التطبيع، أو قرب في الرسم (فرق حرف لكل ٤ أحرف)، أو كلمة مقطوعة منها (بداية الكلمة)
  const fuzzy = (r, t) => { if (same(r, t)) return true; r = N(r); t = N(t); if (r.length < 3 || t.length < 4) return false;
    if (t.startsWith(r) && r.length >= Math.ceil(t.length * .6)) return true; if (r.startsWith(t) && t.length >= Math.ceil(r.length * .75)) return true;
    const L = Math.max(r.length, t.length), d = lev(r, t); return d <= Math.floor(L / 4); };
  const markGap = j => { const w = S.W[j]; if (!w) return; S.err++; S.errs[j] = (S.errs[j] || 0) + 1; (S.gap = S.gap || {})[j] = 1; w.e.classList.add("tsw-gap"); };
  const msg = t => { const m = document.getElementById("tsmm"); if (m) m.textContent = t; };
  // يطابق ما سُمع بدءًا من موضع القراءة بنافذة أربع كلمات: الكلمة التي لم يتعرف عليها المتصفح لا توقف ما بعدها،
  // وتبقى مخفاة بعلامة «فائتة» يمكن كشفها بنقرة أو بالتلميح، وما سُمع بعدها يظهر بلا انتظار. وما لا يُعرف يُهمَل ولا يوقف القراءة.
  function feed(words) { let adv = false, unk = 0;
    for (const r of words) { if (S.i >= S.W.length) break;
      let hit = -1; for (let d = 0; d <= 3 && S.i + d < S.W.length; d++) { const t = S.W[S.i + d].t; if (d === 0 ? fuzzy(r, t) : (N(t).length >= 3 && N(r).length >= 3 && same(r, t))) { hit = d; break; } }
      if (hit < 0) { if (S.i > 0 && fuzzy(r, S.W[S.i - 1].t)) continue; unk++; S.unk = (S.unk || 0) + 1; continue; }
      for (let j = 0; j < hit; j++) markGap(S.i + j);
      show(S.i + hit); S.i += hit + 1; S.unk = 0; adv = true; }
    if (adv) msg(""); else if (unk && S.unk >= 3) msg("لم أتبيّن الكلمة " + toAr(S.i + 1) + ". أعد قراءتها، أو اضغط «تخطَّ» أو «تلميح»، ويمكنك المتابعة بما بعدها."); cur(); }
  // التعرف: على الجوال (أندرويد وآيفون) يعمل المتصفح بجملة واحدة ثم يتوقف، فيُعاد تشغيله تلقائيًّا بتأخير متدرج،
  // وتُجمع نتائجه لكل جلسة على حدة (فلا تُهمل كلمات الجلسة التالية)، ويُحرَس الاستماع بمؤقت يعيده إن صمت المتصفح.
  const SINGLE = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);
  const pickAlt = (alts, from) => { let best = alts[0], bs = -1; alts.forEach((a, k) => { const ws = a.t.split(/\s+/).filter(Boolean).slice(from); let sc = 0, i = S.i; ws.forEach(w => { for (let d = 0; d <= 2 && i + d < S.W.length; d++) if (fuzzy(w, S.W[i + d].t)) { sc++; i += d + 1; break; } }); sc -= k * .1; if (sc > bs) { bs = sc; best = a; } }); return best; };
  // فحص إذن الميكروفون: إن كان محظورًا يُشرح كيف يُفتح؛ وغير ذلك يُترك المتصفح يعرض طلبه
  async function micPerm() { try { if (navigator.permissions && navigator.permissions.query) { const r = await navigator.permissions.query({ name: "microphone" }); if (r.state === "denied") { msg("الميكروفون محظور لهذا الموقع. افتح إعدادات الموقع في المتصفح (أيقونة القفل بجوار العنوان) واختر «سماح» للميكروفون ثم اضغط «ابدأ التسميع»."); return false; } } } catch (e) { } return true; }
  function micOff() { const pn = document.getElementById("tsmpanel"); if (pn) pn.classList.remove("tsm-live"); const b = document.getElementById("tsmmic"); if (b) { b.classList.remove("on"); b.textContent = "🎤 ابدأ التسميع"; } }
  function listen() { const b = document.getElementById("tsmmic"); if (S.h) { S.auto = false; clearInterval(S.wd); S.h.stop(); micOff(); return; }
    S.auto = true; S.fast = 0; { const pn = document.getElementById("tsmpanel"); if (pn) pn.classList.add("tsm-live"); } msg("🔴 يستمع الآن… اقرأ من حفظك، وإن تعذّرت كلمة فتابع بما بعدها."); if (b) { b.classList.add("on"); b.textContent = "⏸ إيقاف الاستماع"; } rec(); }
  function rec() { if (!S || !S.auto) return; const t0 = Date.now(); S.seg = {}; S.txt = {}; S.lastEv = Date.now(); clearInterval(S.wd);
    S.wd = setInterval(() => { if (S && S.h && Date.now() - S.lastEv > 20000) { try { S.h.abort(); } catch (e) { } } }, 5000);
    S.h = VOICE.listen({ continuous: !SINGLE, interim: true, raw: true, alts: 4,
      onResult: (alts, fin, _a, i) => { if (!S) return; S.lastEv = Date.now(); i = i == null ? 0 : i; const done_ = S.seg[i] || 0, a = pickAlt(alts, done_), ws = a.t.split(/\s+/).filter(Boolean); S.txt[i] = ws;
        const upto = fin ? ws.length : Math.max(0, ws.length - 1); if (upto > done_) { feed(ws.slice(done_, upto)); S.seg[i] = upto; } },
      onError: m => { if (!S) return; if (/لم يُسمح|not-allowed|service-not-allowed|audio-capture|المتصفح لا يدعم/.test(m)) { S.auto = false; msg("🎤 " + m + (VOICE.canSR ? "" : " — استعمل خانة الكتابة بديلًا.")); micOff(); } else if (!/لم يُسمع|aborted|no-speech/.test(m)) msg("🎤 " + m + " — يُعاد الاستماع تلقائيًّا."); },
      onEnd: () => { if (!S) return; clearInterval(S.wd); S.h = null;
        Object.keys(S.txt || {}).forEach(i => { const ws = S.txt[i], d0 = S.seg[i] || 0; if (ws.length > d0) { feed(ws.slice(d0)); S.seg[i] = ws.length; } });
        if (!S.auto || S.i >= S.W.length) { micOff(); return; }
        S.fast = Date.now() - t0 < 1500 ? (S.fast || 0) + 1 : 0;
        if (S.fast >= 6) { S.auto = false; micOff(); msg("تعذّر استمرار الاستماع على هذا المتصفح. اضغط «ابدأ التسميع» للاستئناف، أو اكتب ما تحفظه في الخانة."); return; }
        setTimeout(rec, 250 + S.fast * 350); } }); }
  document.addEventListener("visibilitychange", () => { if (document.hidden && S && S.h) { S.auto = false; clearInterval(S.wd); S.h.stop(); micOff(); } });
  /* لوحة التسميع لا تحجب الصفحة: تُضاف مساحة سفلية بقدر ارتفاعها لتبقى آخر الصفحة قابلة للوصول بالتمرير */
  function padSync() { const p = document.getElementById("tsmpanel") || document.getElementById("srpanel"), d = document.documentElement; if (p) { d.style.setProperty("--tsm-h", p.offsetHeight + "px"); d.classList.add("tsm-dock"); } else { d.style.removeProperty("--tsm-h"); d.classList.remove("tsm-dock"); } }
  new MutationObserver(() => { const p = document.getElementById("tsmpanel") || document.getElementById("srpanel"); if (!p && document.documentElement.classList.contains("tsm-dock")) padSync(); }).observe(document.body, { childList: true });
  function panel() { document.getElementById("tsmpanel") && document.getElementById("tsmpanel").remove();
    document.body.insertAdjacentHTML("beforeend", `<div id="tsmpanel" class="tsmpanel${innerWidth <= 480 ? " compact" : ""}" role="region" aria-label="وضع التسميع"><div class="tsmh"><b>🎙 التسميع: ${esc(S.title || "")}</b><button data-act="tsm-more" aria-label="خيارات أكثر" title="خيارات أكثر">⋯</button><button data-act="tsm-min" aria-label="تصغير اللوحة" title="تصغير/تكبير">▾</button><button data-act="tsm-x" aria-label="إنهاء">✕</button></div>
      <div id="tsmp" class="tsmp"><b>٠٪</b><em><i></i></em><span></span></div><p id="tsmm" class="tsmm" aria-live="polite">${VOICE.ok ? "اضغط «ابدأ التسميع» واقرأ من حفظك؛ تظهر الكلمة بعد قراءتها صحيحة." : "المتصفح لا يدعم التعرف على الصوت؛ اكتب ما تحفظه في الخانة."}</p>
      ${VOICE.ok ? `<details class="tsmnote" id="tsmnote"><summary>ℹ️ قد يُرسَل صوتك إلى خدمة تعرف خارجية يحددها متصفحك</summary><p>عند «ابدأ التسميع»: إن كان متصفحك يوفّر التعرف على الكلام فقد يرسل صوتك إلى خدمة تعرف خارجية يحددها هو، ولا نعرف مدة احتفاظها به. وإن لم يوفّره سجّل الموقع صوتك وأرسله إلى خادم المكتبة ليُفرَّغ عبر مزوّد خارجي، ولا نعرف سياسة احتفاظ هذا المزوّد. المكتبة نفسها لا تحفظ التسجيل. التسميع الذاتي وخانة الكتابة لا يستعملان الصوت ولا يطلبان إذن الميكروفون.</p></details>` : ""}
      <div class="tsmb">${VOICE.ok ? `<button class="btn p s" id="tsmmic" data-act="tsm-mic">🎤 ابدأ التسميع</button>` : ""}<button class="btn s" data-act="tsm-skip" title="تجاوز الكلمة الحالية وتعليمها فائتة">⏭ تخطَّ</button><button class="btn s" data-act="tsm-hint" title="إظهار الكلمة التالية">💡 تلميح</button><button class="btn s" data-act="tsm-back" title="إعادة الكلمات الأخيرة">↶ أعد موضع الخطأ</button><button class="btn s" data-act="tsm-reset">⟲ من البداية</button><button class="btn s" data-act="tsm-peek">👁 أظهر الكل</button></div>
      <form class="tsmtype" data-form="noop"><input id="tsmt" placeholder="أو اكتب ما تحفظه هنا ثم Enter" autocomplete="off" data-novoice></form></div>`);
    document.querySelector("#tsmpanel .tsmtype").addEventListener("submit", e => { e.preventDefault(); const x = document.getElementById("tsmt"); feed(x.value.split(/\s+/).filter(Boolean)); x.value = ""; }); prog(); padSync(); const nt = document.getElementById("tsmnote"); if (nt) nt.addEventListener("toggle", padSync); }
  function done() { if (S.fin) return; S.fin = true; if (S.h) { S.auto = false; S.h.stop(); }
    clearInterval(S.wd); S.W.forEach((w, i) => { if (S.gap && S.gap[i]) { show(i); delete S.gap[i]; w.e.classList.remove("tsw-gap"); } }); const sec = Math.round((Date.now() - S.t0) / 1000), acc = Math.max(0, Math.round(100 - S.err * 100 / S.W.length)), M = LS("tsm_v1") || {}, r = M[S.key] = M[S.key] || { n: 0, best: 0, errs: {} };
    r.n++; r.last = MKT.day(); r.best = Math.max(r.best, acc); r.acc = acc; Object.entries(S.errs).forEach(([i, c]) => r.errs[i] = (r.errs[i] || 0) + c); r.t = S.title; LS("tsm_v1", M);
    const m = document.getElementById("tsmm"); if (m) m.innerHTML = `🎉 أتممت التسميع! الإتقان ${toAr(acc)}٪ في ${toAr(Math.max(1, Math.round(sec / 60)))} دقيقة${S.err ? ` — مواضع التعثر مظللة للمراجعة` : " بلا خطأ، بارك الله فيك"}.`;
    Object.keys(S.errs).forEach(i => S.W[i] && S.W[i].e.classList.add("tsw-weak")); if (typeof TSFX !== "undefined") TSFX.done(true); }
  function stop() { if (!S) return; S.auto = false; clearInterval(S.wd); if (S.h) S.h.abort(); S.root.classList.remove("tsm-on"); S.W.forEach(w => w.e.classList.remove("tsw-h", "tsw-ok", "tsw-cur", "tsw-x", "tsw-weak", "tsw-gap")); const p = document.getElementById("tsmpanel"); if (p) p.remove(); S = null; }
  document.addEventListener("click", e => { const el = e.target.closest("[data-act^=tsm-]"); if (!el) {
      // في أثناء التسميع: النقر على كلمة يجعلها بداية التسميع (قبل البدء) ولا يظهرها
      if (S && S.gap) { const g = S.W.findIndex(x => S.gap[S.W.indexOf(x)] && (x.e === e.target || x.e.contains(e.target))); if (g >= 0) { delete S.gap[g]; S.W[g].e.classList.remove("tsw-gap"); show(g); return; } }
      if (S && S.root.contains(e.target) && !S.started) { const w = S.W.findIndex(x => x.e === e.target || x.e.contains(e.target)); if (w >= 0 && S.i === 0 && e.altKey) { for (let j = 0; j < w; j++) show(j); S.i = w; cur(); } } return; }
    e.preventDefault(); const a = el.dataset.act;
    if (a === "tsm-start") { const root = el.closest("[data-tsm]") || document.querySelector(el.dataset.root || "#app"); start(document.querySelector(el.dataset.root) || root, el.dataset.key, el.dataset.title); if (S && VOICE.ok) { S.started = 1; msg("سيطلب المتصفح إذنَ الميكروفون: اختر «سماح» ثم اقرأ من حفظك."); micPerm().then(ok => { if (S && ok) listen(); }); } }
    else if (!S) return; else if (a === "tsm-x") stop(); else if (a === "tsm-more") { document.getElementById("tsmpanel").classList.toggle("compact"); padSync(); } else if (a === "tsm-min") { const pn = document.getElementById("tsmpanel"); pn.classList.toggle("min"); el.textContent = pn.classList.contains("min") ? "▴" : "▾"; padSync(); } else if (a === "tsm-mic") { S.started = 1; listen(); }
    else if (a === "tsm-skip") { if (S.W[S.i]) { markGap(S.i); S.i++; S.unk = 0; cur(); } }
    else if (a === "tsm-hint") { if (S.W[S.i]) { S.W[S.i].e.classList.add("tsw-hint"); S.err += .5; show(S.i); S.i++; cur(); } }
    else if (a === "tsm-back") { const k = Math.max(0, S.i - 3); for (let j = k; j < S.i; j++) { S.W[j].e.classList.remove("tsw-ok"); S.W[j].e.classList.add("tsw-h"); } S.i = k; S.fin = false; cur(); }
    else if (a === "tsm-reset") { const t = S.title, k = S.key, r = S.root; stop(); r.querySelectorAll(".tsm-from").forEach(x => x.classList.remove("tsm-from")); start(r, k, t); }
    else if (a === "tsm-peek") { S.root.classList.toggle("tsm-peek"); el.textContent = S.root.classList.contains("tsm-peek") ? "🙈 أخفِ النص" : "👁 أظهر الكل"; } });
  addEventListener("hashchange", stop); addEventListener("popstate", stop);
  // إضافة الزر آليًّا إلى صفحات المصحف والحديث
  const btn = (root, key, title) => `<button class="btn s tsmbtn" data-act="tsm-start" data-root="${root}" data-key="${esc(key)}" data-title="${esc(title)}">🎙 وضع التسميع والحفظ</button>`;
  new MutationObserver(() => {
    const mp = document.querySelector(".mpage:not([data-tsmb])"); if (mp) { mp.dataset.tsmb = 1; const nav = document.querySelector(".mnav"), m = location.pathname.match(/mushaf\/(?:p\/)?(\d+)/) || location.hash.match(/mushaf\/(?:p\/)?(\d+)/), k = "mushaf:" + location.pathname.replace(/^\/|#/g, "");
      if (nav) nav.insertAdjacentHTML("beforeend", btn(".mpage", k, (document.querySelector(".mph span") || {}).textContent || "المصحف")); }
    const mu = document.querySelector(".mtext .mu .mt"); if (mu && !mu.closest(".mtext").dataset.tsmb) { const tx = mu.closest(".mtext"); tx.dataset.tsmb = 1; tx.insertAdjacentHTML("beforebegin", `<div class="row" style="justify-content:flex-end">${btn(".mtext", "mutn:" + location.hash.replace(/\?.*/, ""), (document.querySelector("h2") || {}).textContent || "المتن")}</div>`); }
    const hd = document.querySelector("article.hdone:not([data-tsmb])"); if (hd) { hd.dataset.tsmb = 1; hd.insertAdjacentHTML("afterbegin", `<div class="row" style="justify-content:flex-end">${btn("article.hdone", "hadith:" + location.pathname, "الحديث")}</div>`); }
  }).observe(document.documentElement, { childList: true, subtree: true });
  // آيات/أحاديث يكثر فيها التعثر (لبرنامج المراجعة)
  const weak = () => Object.entries(LS("tsm_v1") || {}).filter(([, r]) => r.acc < 90 || Object.keys(r.errs || {}).length).sort((a, b) => a[1].acc - b[1].acc).slice(0, 10);
  return { start, stop, same, fuzzy, feedTest: w => feed(w), weak };
})();

/* ---------- التسميع الذاتي (بلا صوت): إخفاء آيات الصفحة أو نطاق «من آية إلى آية»، ورقم الآية يبقى ظاهرًا؛
   الضغط على الرقم يكشف الآية أو يعيد إخفاءها ليتأكد العضو من صحة قراءته. لا تسجيل ولا إرسال أي شيء. ---------- */
const SELFREC = (() => {
  let R = null;
  const wordsIn = root => [...root.querySelectorAll(".qg[data-a]:not(.qe),.qw[data-a]")];
  const numsIn = root => [...root.querySelectorAll(".qe[data-a],.mno[data-a]")];
  const keyOf = e => e.dataset.s + ":" + e.dataset.a;
  const ayahs = root => { const m = new Map(); [...wordsIn(root), ...numsIn(root)].forEach(e => { const k = keyOf(e); if (!m.has(k)) m.set(k, { k, s: +e.dataset.s, a: +e.dataset.a, w: [], n: [] }); });
    wordsIn(root).forEach(e => m.get(keyOf(e)).w.push(e)); numsIn(root).forEach(e => m.get(keyOf(e)).n.push(e)); return [...m.values()]; };
  const arn = n => String(n).replace(/\d/g, d => "٠١٢٣٤٥٦٧٨٩"[d]);
  const hide = (x, on) => { x.w.forEach(e => e.classList.toggle("srh", on)); x.n.forEach(e => e.classList.toggle("srn", on)); x.hidden = on; };
  function sync() { const p = document.getElementById("srpanel"); if (!p || !R) return; const h = R.A.filter(x => x.hidden).length; p.querySelector("#srinfo").textContent = h ? `مخفي ${arn(h)} من ${arn(R.A.length)} آية — اضغط رقم الآية لكشفها` : "كل الآيات ظاهرة"; }
  function open(root) { close(); const A = ayahs(root); if (!A.length) return toast("لا آيات هنا للتسميع الذاتي");
    R = { root, A }; root.classList.add("sr-on"); const opts = A.map((x, i) => `<option value="${i}">${arn(x.a)}${A.some(y => y.s !== x.s) ? " (" + arn(x.s) + ")" : ""}</option>`).join("");
    document.body.insertAdjacentHTML("beforeend", `<div id="srpanel" class="tsmpanel srpanel" role="region" aria-label="التسميع الذاتي"><div class="tsmh"><b>🙈 تسميع ذاتي</b><button data-act="sr-min" aria-label="تصغير">▾</button><button data-act="sr-x" aria-label="إنهاء">✕</button></div>
      <div class="srbody"><div class="srrow"><label>من آية <select id="srfrom">${opts}</select></label><label>إلى <select id="srto">${opts}</select></label></div>
      <div class="srrow"><button class="btn p s" data-act="sr-hide">إخفاء النطاق</button><button class="btn s" data-act="sr-hideall">إخفاء كل الصفحة</button><button class="btn s" data-act="sr-showall">👁 أظهر الكل</button></div>
      <p id="srinfo" class="tsmm" aria-live="polite"></p></div></div>`);
    document.getElementById("srto").value = String(A.length - 1); A.forEach(x => hide(x, true)); sync(); padSync(); }
  function close() { if (!R) return; R.root.classList.remove("sr-on"); R.A.forEach(x => hide(x, false)); const p = document.getElementById("srpanel"); if (p) p.remove(); R = null; padSync(); }
  function padSync() { const p = document.getElementById("srpanel"), d = document.documentElement; if (p) { d.style.setProperty("--tsm-h", p.offsetHeight + "px"); d.classList.add("tsm-dock"); } else { d.style.removeProperty("--tsm-h"); d.classList.remove("tsm-dock"); } }
  // الضغط على رقم الآية (في خط المصحف أو النص العادي) يبدّل كشفها دون فتح لوحة الآية
  document.addEventListener("click", e => { if (!R) return;
    const wd = e.target.closest(".qg[data-a]:not(.qe),.qw[data-a]"); if (wd && R.root.contains(wd)) { e.preventDefault(); e.stopPropagation(); return; }
    const nb = e.target.closest(".qe[data-a],.mno[data-a]"); if (nb && R.root.contains(nb)) { e.preventDefault(); e.stopPropagation(); const x = R.A.find(y => y.k === keyOf(nb)); if (x) { hide(x, !x.hidden); sync(); } return; }
    const el = e.target.closest("[data-act^=sr-]"); if (!el) return; e.preventDefault(); const a = el.dataset.act;
    if (a === "sr-x") close();
    else if (a === "sr-min") { const p = document.getElementById("srpanel"); p.classList.toggle("min"); el.textContent = p.classList.contains("min") ? "▴" : "▾"; padSync(); }
    else if (a === "sr-showall") { R.A.forEach(x => hide(x, false)); sync(); }
    else if (a === "sr-hideall") { R.A.forEach(x => hide(x, true)); sync(); }
    else if (a === "sr-hide") { let f = +document.getElementById("srfrom").value, t = +document.getElementById("srto").value; if (f > t) [f, t] = [t, f]; R.A.forEach((x, i) => hide(x, i >= f && i <= t)); sync(); } }, true);
  addEventListener("hashchange", close); addEventListener("popstate", close);
  new MutationObserver(() => { const mp = document.querySelector(".mpage:not([data-srb])"); if (mp) { mp.dataset.srb = 1; const nav = document.querySelector(".mnav"); if (nav) nav.insertAdjacentHTML("beforeend", `<button class="btn s srbtn" data-act="sr-open">🙈 تسميع ذاتي (بلا صوت)</button>`); } }).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener("click", e => { const b = e.target.closest("[data-act=sr-open]"); if (b) { e.preventDefault(); const t = typeof TASMEE !== "undefined" && TASMEE.stop; if (t) TASMEE.stop(); open(document.querySelector(".mpage")); } });
  return { open, close };
})();
