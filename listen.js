/* «استمع»: قراءة صوتية مجانية بصوت الجهاز لأقسام الموقع (شرح السنة، الحديث، الموسوعات، الشبهات، الخطب، المنشورات، الآثار…).
   - لا حصة ولا كلفة: صوت المتصفح نفسه. والكتب لها قارئها (TTS في app.js)، وللمسجَّل المعتمد مشغّله (audio.js).
   - الآية تُعرض ولا تُتلى بصوت مصنَّع: تُتلى بتسجيل الشيخ محمد صديق المنشاوي (المصدر نفسه في المصحف)، بإذن المدير ٣٠ ديسمبر ٢٠٢٦.
     تُتلى الآية كاملة، ولا يُقص من التسجيل شيء؛ والكلمة، والكلمتان من آية تزيد على عشر، والجزء اليسير من آية طويلة، وما تكرر لفظه في آيات مختلفة: يُعرض ولا يُتلى.
   - قسم جديد: سطر في SEC (الحاوية، موضع الزر، ما يُقرأ). ويُستعمل من الكود: LISTEN.play([عناصر], {title, end}). */
const LISTEN = (() => {
  const SY = window.speechSynthesis;
  const SEC = [
    { box: "article.shbk", at: "header", pick: "header h1, .shq p, .shd p, .shd li, .shd blockquote, .shnar p, .shf li" },
    { box: "article.mwart", at: "h2,h1", pick: "h2, h3, h4, p, li, blockquote" },
    { box: "article.khtext", at: null, pick: ".khpart p, .khpart li, .khpart h4" },
    { box: "article.hdone", at: ".hdt", pick: ".hisnad, .hdm" },
    { box: "article.post", at: ".ptext", pick: ".ptext", text: 1 },
    { box: "article.athar", at: ".athw", pick: "h4, blockquote, .athw", text: 1 },
    { box: ".mdrtext", at: "h2", pick: ".mdrbody", text: 1 },
  ];
  let q = [], i = 0, on = false, paused = false, opt = {}, tok = 0, warned = false;
  const rate = () => +(ls.get("ttsRate", 1)) || 1;
  // ما يُنطق من النص: بلا آيات ولا أرقام عزو ولا رموز
  const noAyah = t => String(t || "").replace(/﴿[^﴾]*(?:﴾|$)/g, " … ").replace(/\{[^{}]*[\u0621-\u064A][^{}]*\}/g, " … ");
  const say = t => noAyah(t).replace(/\[\[[^\]]*\]\]/g, " ").replace(/ﷺ/g, " صلى الله عليه وسلم ").replace(/(عليه وسلم)(?=[\u0621-\u064a])/g, "$1 ").replace(/ﷻ/g, " جل جلاله ").replace(/https?:\/\/\S+/g, " ").replace(/#(?=\S)/g, " ").replace(/_/g, " ")
    .replace(/[«»"“”*•◆●▪✦❁–—|\[\]]/g, " ").replace(/[\u{1F000}-\u{1FAFF}\u2190-\u21FF\u2600-\u27BF]/gu, " ").replace(/\s+/g, " ").trim();
  // ===== تلاوة الآيات: مطابقة نص الآية بالمصحف ثم تشغيل تسجيلها =====
  const nq = t => String(t || "").replace(/[أإآٱاىءؤئ]/g, "").replace(/ة/g, "ه").replace(/[^\u0621-\u064A]/g, "");
  let QP = null, au = null, rec = false;
  const quran = () => QP || (QP = fetch("data/quran/quran.json").then(r => r.json()).then(d => { const A = [], W = new Set(); let F = ""; d.suras.forEach((s, i) => s.ayat.forEach((t, k) => { t = String(t).replace(/\uFEFF/g, ""); if (!k && i && i !== 8) t = t.replace(/^بسم الله الرحمن الرحيم\s*/, ""); const w = t.split(/\s+/), a = F.length; w.forEach(x => { W.add(F.length); F += nq(x); }); A.push({ s: i + 1, a: k + 1, f: a, e: F.length, n: w.length }); })); W.add(F.length); return { A, W, F }; }).catch(() => { QP = null; return null; }));
  function ayat(D, t, su) { const one = p => { const q = nq(p), n = p.trim().split(/\s+/).length, H = []; if (!q) return null; for (let k = D.F.indexOf(q); k >= 0; k = D.F.indexOf(q, k + 1)) if (D.W.has(k) && D.W.has(k + q.length)) { const L = D.A.filter(x => x.f < k + q.length && x.e > k), full = L[0].f === k && L[L.length - 1].e === k + q.length; if (full) return L; H.push(L); }
      if (su && H.length > 1) { const Y = H.filter(L => L[0].s === su); if (Y.length) H.splice(0, H.length, Y[0]); }  // المكرر لفظه: موضعه في السورة المفسَّرة
      if (H.length !== 1 || n < 2) return null; const all = H[0].reduce((s, x) => s + x.n, 0); if (n < 3 && all > 10) return null; return all > 30 && n < all / 2 ? null : H[0]; };
    const P = t.split(/[*۝…]+|\.{2,}|\(?[0-9٠-٩]+\)?/).filter(x => nq(x)); const w = one(P.join(" ")); if (w || P.length < 2) return w; const L = P.map(one); return L.every(Boolean) ? L.flat().filter((x, k, a) => a.indexOf(x) === k) : null; }
  const ayU = x => `https://everyayah.com/data/Minshawy_Murattal_128kbps/${String(x.s).padStart(3, "0")}${String(x.a).padStart(3, "0")}.mp3`;
  async function segs(el, raw) { const r = el.dataset && el.dataset.ay; if (r) { const [s, a, b] = r.split(":").map(Number); return [{ q: Array.from({ length: b - a + 1 }, (_, k) => ({ s, a: a + k })) }]; }
    const D = /[﴿{]/.test(raw) && await quran(), out = [], su = +((el.closest("[data-su]") || { dataset: {} }).dataset.su || 0), was = new Set(); let t = ""; const flush = () => { const p = cut(t); if (p.length) out.push({ p, k: key(noAyah(t)), t: t.trim() }); t = ""; };
    raw.split(/(﴿[^﴾]*﴾|\{[^{}]*\})/).forEach((x, k) => { const L = k % 2 && D ? ayat(D, x.slice(1, -1), su) : null; if (L) { flush(); const id = L.map(y => y.s + ":" + y.a).join(); if (!was.has(id)) out.push({ q: L }); was.add(id); }  /* لا تُعاد الآية نفسها في الفقرة الواحدة */ else t += x; }); flush(); return out; }
  // المقطع المسجَّل بالصوت المعتمد (tools/rihla-audio.py): مفتاحه حروف نصه، فيسقط وحده إذا عُدّل النص
  const key = t => { const s = nq(t); let h = 2166136261; for (let k = 0; k < s.length; k++) h = Math.imul(h ^ s.charCodeAt(k), 16777619) >>> 0; return h.toString(36) + s.length; };
  function recite(L, done) { let k = 0; const b = document.getElementById("lsnt"), b0 = b && b.textContent, next = () => { if (b) b.textContent = b0; done(); }; if (b && !L[0].u) b.textContent = "تلاوة الشيخ المنشاوي"; const go = () => { if (k >= L.length) { rec = false; return next(); } rec = true; const x = L[k++]; au.src = x.u || ayU(x); au.defaultPlaybackRate = au.playbackRate = x.u ? rate() : 1; au.play().catch(() => 0); };
    au.onended = go; au.onerror = () => { rec = false; if (!warned) { warned = true; toast("تعذّر تحميل التلاوة. الآية معروضة أمامك، وتُستأنف القراءة بعدها."); } next(); }; go(); }
  function hush() { rec = false; if (au) { au.onended = au.onerror = null; au.pause(); } }
  function textOf(el) { const c = el.cloneNode(true); c.querySelectorAll("button,select,.cit,.cite,.srcn,.cbx,.tag,.qv,.noprint,.lsn,script,style,sup,summary").forEach(x => x.remove()); c.querySelectorAll("br").forEach(x => x.replaceWith("\n")); return c.textContent; }
  const cut = t => { const out = []; let b = ""; (say(t).match(/[^.!؟؛،\n]+[.!؟؛،\n]*/g) || []).forEach(p => { while (p.length > 200) { const k = p.lastIndexOf(" ", 200), z = k > 60 ? k : 200; if (b) { out.push(b); b = ""; } out.push(p.slice(0, z)); p = p.slice(z); } if ((b + p).length > 200) { out.push(b); b = ""; } b += p; }); if (b) out.push(b); return out.filter(x => /[\u0621-\u064A0-9٠-٩]/.test(x)); };
  const pickV = () => { const v = SY.getVoices().filter(x => /^ar(-|_|$)/i.test(x.lang)); return v.find(x => /natural|premium|enhanced|neural|maged|tarik|laila|hamed|zariyah/i.test(x.name)) || v[0]; };
  const voice = () => new Promise(r => { const v = pickV(); if (v || SY.getVoices().length) return r(v); let d = 0; const f = () => { if (d) return; d = 1; r(pickV()); }; SY.addEventListener("voiceschanged", f, { once: true }); setTimeout(f, 1200); });
  const NOV = "لا يوجد صوت عربي في هذا الجهاز. ثبّته من إعدادات الجهاز: اللغة ← تحويل النص إلى كلام ← العربية، ثم أعد المحاولة.";
  function bar() { let b = document.getElementById("lsnbar"); if (!b) { document.body.insertAdjacentHTML("beforeend", `<div id="lsnbar" role="region" aria-label="القراءة الصوتية"><button data-lsn="prev" aria-label="الفقرة السابقة">⏭\uFE0E</button><button data-lsn="toggle" id="lsnp" aria-label="إيقاف مؤقت">⏸\uFE0E</button><button data-lsn="next" aria-label="الفقرة التالية">⏮\uFE0E</button><span id="lsnt"></span><select id="lsnr" aria-label="سرعة القراءة">${[.75, .9, 1, 1.15, 1.3, 1.5].map(r => `<option value="${r}"${r === rate() ? " selected" : ""}>${toAr(r)}×</option>`).join("")}</select><button data-lsn="stop" aria-label="إنهاء">✕</button></div>`); b = document.getElementById("lsnbar");
      document.getElementById("lsnr").onchange = e => { ls.set("ttsRate", +e.target.value); if (rec && au && au.playbackRate && !/everyayah/.test(au.src)) { au.playbackRate = rate(); return; } if (rec) return; if (on && !paused) step(); }; } b.hidden = false; }
  const mark = el => { document.querySelectorAll(".lsn-on").forEach(x => x.classList.remove("lsn-on")); if (el) { for (let d = el.closest("details:not([open])"); d; d = d.parentElement && d.parentElement.closest("details:not([open])")) d.open = true; el.classList.add("lsn-on"); el.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); } };
  async function step() {
    const me = ++tok; if (SY) SY.cancel(); hush(); if (!on) return;
    if (i >= q.length) { const f = opt.end; if (f && f() === true) return; return stop(); }
    const el = q[i]; if (!el.isConnected) return stop();
    const raw = textOf(el); mark(el); document.getElementById("lsnt").textContent = `${toAr(i + 1)} / ${toAr(q.length)}`;
    // opt.clips: مواضع لا يُسمع فيها إلا الصوت المعتمد المسجَّل (رحلة التفسير)؛ وما لم يُسجَّل يُتجاوز ولا يُقرأ بصوت الجهاز
    let G = await segs(el, raw); if (me !== tok) return; if (opt.clips) { const had = G.some(x => x.k), ok = G.some(x => opt.clips[x.k]); G = had && !ok ? [] : G.filter(x => x.q || opt.clips[x.k]).map(x => x.q ? x : { q: [{ u: opt.clips[x.k] }] }); if (!G.length) { i++; return step(); } }
    const v = G.some(x => x.p) ? await voice() : null; if (me !== tok) return; if (!v && G.some(x => x.p)) { stop(); return toast(NOV); }
    if (!G.length) { setTimeout(() => { if (me === tok && !paused) { i++; step(); } }, 1500); return; }
    const run = n => { if (me !== tok || !on) return; if (n >= G.length) { i++; return step(); } if (G[n].q) return recite(G[n].q, () => run(n + 1)); const parts = G[n].p; parts.forEach((p, k) => { const u = new SpeechSynthesisUtterance(p); u.voice = v; u.lang = v.lang; u.rate = rate(); if (k === parts.length - 1) { const fin = e => { if (e && e.type === "error" && /interrupted|canceled/.test(e.error || "")) return; if (me === tok && on && !paused) run(n + 1); }; u.onend = fin; u.onerror = fin; } SY.speak(u); }); }; run(0);
  }
  function play(els, o) { if (!(o && o.clips) && (!SY || typeof SpeechSynthesisUtterance === "undefined")) return toast("هذا المتصفح لا يدعم القراءة الصوتية."); q = els.filter(e => e && textOf(e).trim()); if (!q.length) return; if (typeof TTS !== "undefined" && TTS.on) TTS.stop(); if (typeof AP !== "undefined" && AP.el && !AP.el.paused) AP.toggle(false); opt = o || {}; if (!au) { au = new Audio(); au.preload = "auto"; au.src = "data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQIAAACAgA=="; au.play().catch(() => 0); }  /* الجوال لا يأذن بالصوت إلا من لمسة القارئ */ i = 0; on = true; paused = false; bar(); document.getElementById("lsnp").textContent = "⏸\uFE0E"; step(); }
  function stop() { on = paused = false; tok++; opt = {}; hush(); if (SY) SY.cancel(); mark(null); const b = document.getElementById("lsnbar"); if (b) b.hidden = true; }
  function toggle() { if (!on) return; paused = !paused; const p = document.getElementById("lsnp"); p.textContent = paused ? "▶\uFE0E" : "⏸\uFE0E"; p.setAttribute("aria-label", paused ? "متابعة" : "إيقاف مؤقت"); if (rec) { if (paused) au.pause(); else au.play().catch(() => 0); return; } if (paused) { tok++; if (SY) SY.cancel(); } else step(); }
  const leaf = L => L.filter(e => !L.some(x => x !== e && e.contains(x)));  // لا تُقرأ الفقرة مرتين إذا كان أبوها مختارًا معها
  const shown = e => { for (let p = e; p && p !== document.body; p = p.parentElement) if (p.hidden || getComputedStyle(p).display === "none") return false; return true; };
  function from(box, sel) { return leaf([...box.querySelectorAll(sel)].filter(shown)); }
  const BTN = '<button type="button" class="btn s lsn" data-lsn="sec">🔊 استمع</button>';
  function scan() { if (!SY) return; SEC.forEach((s, k) => document.querySelectorAll(s.box).forEach(b => { if (b.dataset.lsn) return; b.dataset.lsn = k; const a = s.at && b.querySelector(s.at); if (s.at && !a) { if (s.text) return; b.insertAdjacentHTML("afterbegin", BTN); } else if (a) a.insertAdjacentHTML("afterend", BTN); else b.insertAdjacentHTML("afterbegin", BTN); })); }
  document.addEventListener("click", e => { const t = e.target.closest("button[data-lsn]"); if (!t) return; const a = t.dataset.lsn;
    if (a === "sec") { const b = t.closest("[data-lsn]:not(button)"); const s = b && SEC[+b.dataset.lsn]; if (!s) return; e.preventDefault(); if (on && q[0] && b.contains(q[0])) return stop(); play(from(b, s.pick)); }
    else if (a === "toggle") toggle(); else if (a === "stop") stop(); else if (a === "next") { i++; paused = false; document.getElementById("lsnp").textContent = "⏸\uFE0E"; step(); } else if (a === "prev") { i = Math.max(0, i - 1); paused = false; document.getElementById("lsnp").textContent = "⏸\uFE0E"; step(); } });
  document.head.insertAdjacentHTML("beforeend", `<style>#lsnt{white-space:nowrap}#lsnbar :is(button,select,span){flex:none}#lsnbar select{width:auto;min-width:64px;min-height:40px}#lsnbar{position:fixed;z-index:46;left:50%;transform:translateX(-50%);bottom:calc(84px + env(safe-area-inset-bottom));display:flex;gap:4px;align-items:center;background:var(--ink);color:var(--bg);padding:4px 10px;border-radius:26px;box-shadow:0 6px 20px rgba(0,0,0,.25);font-size:.9rem;max-width:calc(100vw - 20px)}#lsnbar[hidden]{display:none}#lsnbar button{border:0;background:none;color:inherit;font-size:1.15rem;cursor:pointer;min-width:40px;min-height:40px}#lsnbar select{background:var(--ink);color:inherit;border:1px solid currentColor;border-radius:10px;padding:4px}body.has-ap #lsnbar{bottom:calc(150px + env(safe-area-inset-bottom))}.lsn-on{background:color-mix(in srgb,var(--gold) 20%,transparent);border-radius:6px;box-shadow:0 0 0 4px color-mix(in srgb,var(--gold) 20%,transparent)}.btn.lsn{margin:6px 0}@media print{.lsn,#lsnbar{display:none!important}}</style>`);
  let tm = 0; const root = document.getElementById("app"); if (root) { new MutationObserver(() => { clearTimeout(tm); tm = setTimeout(scan, 200); }).observe(root, { childList: true, subtree: true }); scan(); }
  return { play, stop, from, segs: el => segs(el, textOf(el)), noAyah, NOV, pickV, keep: false, get on() { return on; } };
})();
