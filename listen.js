/* «استمع»: قراءة صوتية مجانية بصوت الجهاز لأقسام الموقع (شرح السنة، الحديث، الموسوعات، الشبهات، الخطب، المنشورات، الآثار…).
   - لا حصة ولا كلفة: صوت المتصفح نفسه. والكتب لها قارئها (TTS في app.js)، وللمسجَّل المعتمد مشغّله (audio.js).
   - الآية تُعرض ولا تُتلى بصوت مصنَّع: ما بين ﴿ ﴾ و{ } يُتخطى، ويُنبَّه المستمع مرة (sharia-media-guardrails).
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
  function textOf(el) { const c = el.cloneNode(true); c.querySelectorAll("button,select,.cit,.cite,.srcn,.cbx,.tag,.qv,.noprint,.lsn,script,style,sup,summary").forEach(x => x.remove()); c.querySelectorAll("br").forEach(x => x.replaceWith("\n")); return c.textContent; }
  const cut = t => { const out = []; let b = ""; (say(t).match(/[^.!؟؛،\n]+[.!؟؛،\n]*/g) || []).forEach(p => { while (p.length > 200) { const k = p.lastIndexOf(" ", 200), z = k > 60 ? k : 200; if (b) { out.push(b); b = ""; } out.push(p.slice(0, z)); p = p.slice(z); } if ((b + p).length > 200) { out.push(b); b = ""; } b += p; }); if (b) out.push(b); return out.filter(x => /[\u0621-\u064A0-9٠-٩]/.test(x)); };
  const pickV = () => { const v = SY.getVoices().filter(x => /^ar(-|_|$)/i.test(x.lang)); return v.find(x => /natural|premium|enhanced|neural|maged|tarik|laila|hamed|zariyah/i.test(x.name)) || v[0]; };
  const voice = () => new Promise(r => { const v = pickV(); if (v || SY.getVoices().length) return r(v); let d = 0; const f = () => { if (d) return; d = 1; r(pickV()); }; SY.addEventListener("voiceschanged", f, { once: true }); setTimeout(f, 1200); });
  const NOV = "لا يوجد صوت عربي في هذا الجهاز. ثبّته من إعدادات الجهاز: اللغة ← تحويل النص إلى كلام ← العربية، ثم أعد المحاولة.";
  function bar() { let b = document.getElementById("lsnbar"); if (!b) { document.body.insertAdjacentHTML("beforeend", `<div id="lsnbar" role="region" aria-label="القراءة الصوتية"><button data-lsn="prev" aria-label="الفقرة السابقة">⏭</button><button data-lsn="toggle" id="lsnp" aria-label="إيقاف مؤقت">⏸</button><button data-lsn="next" aria-label="الفقرة التالية">⏮</button><span id="lsnt"></span><select id="lsnr" aria-label="سرعة القراءة">${[.75, .9, 1, 1.15, 1.3, 1.5].map(r => `<option value="${r}"${r === rate() ? " selected" : ""}>${toAr(r)}×</option>`).join("")}</select><button data-lsn="stop" aria-label="إنهاء">✕</button></div>`); b = document.getElementById("lsnbar");
      document.getElementById("lsnr").onchange = e => { ls.set("ttsRate", +e.target.value); if (on && !paused) step(); }; } b.hidden = false; }
  const mark = el => { document.querySelectorAll(".lsn-on").forEach(x => x.classList.remove("lsn-on")); if (el) { for (let d = el.closest("details:not([open])"); d; d = d.parentElement && d.parentElement.closest("details:not([open])")) d.open = true; el.classList.add("lsn-on"); el.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); } };
  async function step() {
    const me = ++tok; SY.cancel(); if (!on) return;
    if (i >= q.length) { const f = opt.end; if (f && f() === true) return; return stop(); }
    const el = q[i]; if (!el.isConnected) return stop();
    const raw = textOf(el), parts = cut(raw); mark(el); document.getElementById("lsnt").textContent = `${toAr(i + 1)} / ${toAr(q.length)}`;
    if (!warned && (/﴿/.test(el.textContent) || el.querySelector(".qv"))) { warned = true; toast("الآيات تُعرض أمامك ولا تُتلى بصوت آلي؛ استمع إليها من قرّاء المصحف."); }
    const v = await voice(); if (me !== tok) return; if (!v) { stop(); return toast(NOV); }
    if (!parts.length) { setTimeout(() => { if (me === tok && !paused) { i++; step(); } }, 1500); return; }
    parts.forEach((p, k) => { const u = new SpeechSynthesisUtterance(p); u.voice = v; u.lang = v.lang; u.rate = rate(); if (k === parts.length - 1) { const fin = e => { if (e && e.type === "error" && /interrupted|canceled/.test(e.error || "")) return; if (me === tok && on && !paused) { i++; step(); } }; u.onend = fin; u.onerror = fin; } SY.speak(u); });
  }
  function play(els, o) { if (!SY || typeof SpeechSynthesisUtterance === "undefined") return toast("هذا المتصفح لا يدعم القراءة الصوتية."); q = els.filter(e => e && textOf(e).trim()); if (!q.length) return; if (typeof TTS !== "undefined" && TTS.on) TTS.stop(); if (typeof AP !== "undefined" && AP.el && !AP.el.paused) AP.toggle(false); opt = o || {}; i = 0; on = true; paused = false; bar(); document.getElementById("lsnp").textContent = "⏸"; step(); }
  function stop() { on = paused = false; tok++; opt = {}; if (SY) SY.cancel(); mark(null); const b = document.getElementById("lsnbar"); if (b) b.hidden = true; }
  function toggle() { if (!on) return; paused = !paused; const p = document.getElementById("lsnp"); p.textContent = paused ? "▶" : "⏸"; p.setAttribute("aria-label", paused ? "متابعة" : "إيقاف مؤقت"); if (paused) { tok++; SY.cancel(); } else step(); }
  const leaf = L => L.filter(e => !L.some(x => x !== e && e.contains(x)));  // لا تُقرأ الفقرة مرتين إذا كان أبوها مختارًا معها
  const shown = e => { for (let p = e; p && p !== document.body; p = p.parentElement) if (p.hidden || getComputedStyle(p).display === "none") return false; return true; };
  function from(box, sel) { return leaf([...box.querySelectorAll(sel)].filter(shown)); }
  const BTN = '<button type="button" class="btn s lsn" data-lsn="sec">🔊 استمع</button>';
  function scan() { if (!SY) return; SEC.forEach((s, k) => document.querySelectorAll(s.box).forEach(b => { if (b.dataset.lsn) return; b.dataset.lsn = k; const a = s.at && b.querySelector(s.at); if (s.at && !a) { if (s.text) return; b.insertAdjacentHTML("afterbegin", BTN); } else if (a) a.insertAdjacentHTML("afterend", BTN); else b.insertAdjacentHTML("afterbegin", BTN); })); }
  document.addEventListener("click", e => { const t = e.target.closest("button[data-lsn]"); if (!t) return; const a = t.dataset.lsn;
    if (a === "sec") { const b = t.closest("[data-lsn]:not(button)"); const s = b && SEC[+b.dataset.lsn]; if (!s) return; e.preventDefault(); if (on && q[0] && b.contains(q[0])) return stop(); play(from(b, s.pick)); }
    else if (a === "toggle") toggle(); else if (a === "stop") stop(); else if (a === "next") { i++; paused = false; document.getElementById("lsnp").textContent = "⏸"; step(); } else if (a === "prev") { i = Math.max(0, i - 1); paused = false; document.getElementById("lsnp").textContent = "⏸"; step(); } });
  document.head.insertAdjacentHTML("beforeend", `<style>#lsnbar{position:fixed;z-index:46;left:50%;transform:translateX(-50%);bottom:calc(84px + env(safe-area-inset-bottom));display:flex;gap:4px;align-items:center;background:var(--ink);color:var(--bg);padding:4px 10px;border-radius:26px;box-shadow:0 6px 20px rgba(0,0,0,.25);font-size:.9rem;max-width:calc(100vw - 20px)}#lsnbar[hidden]{display:none}#lsnbar button{border:0;background:none;color:inherit;font-size:1.15rem;cursor:pointer;min-width:40px;min-height:40px}#lsnbar select{background:var(--ink);color:inherit;border:1px solid currentColor;border-radius:10px;padding:4px}body.has-ap #lsnbar{bottom:calc(150px + env(safe-area-inset-bottom))}.lsn-on{background:color-mix(in srgb,var(--gold) 20%,transparent);border-radius:6px;box-shadow:0 0 0 4px color-mix(in srgb,var(--gold) 20%,transparent)}.btn.lsn{margin:6px 0}@media print{.lsn,#lsnbar{display:none!important}}</style>`);
  let tm = 0; const root = document.getElementById("app"); if (root) { new MutationObserver(() => { clearTimeout(tm); tm = setTimeout(scan, 200); }).observe(root, { childList: true, subtree: true }); scan(); }
  return { play, stop, from, noAyah, NOV, pickV, keep: false, get on() { return on; } };
})();
