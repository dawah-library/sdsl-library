/* ألعاب الطلائع ومسابقاتها من محتوى المكتبة (لما قبل ١٥ سنة بتصميم مرح):
   أكمل الحديث وراوي الحديث (الأربعون النووية ورياض الصالحين من قسم الحديث)، ومن أي سورة؟ (جزء عمّ من مصحف المكتبة)،
   أكمل البيت (تحفة الأطفال من قسم المتون)، وتمارين الأساس والبنيان المعتمدة إجاباتها (data/tala-ex.json + tala-ex-ok.json)،
   ومسابقة اليوم (أسئلة واحدة للجميع كل يوم) وسباق الدقيقة. محرّك أسئلة واحد بخيارات ملونة ونجوم واحتفال. */
/* أصوات الطلائع (TSFX): فقاعات ونغمات مولَّدة بالمتصفح (WebAudio) بلا ملفات، وعبارات تشجيع إسلامية بحسب الجنس
   («أحسنتَ» للبنين و«أحسنتِ» للبنات، وتهنئة الإتمام) من assets/clips (tools/voice-clips.py)، وإلا بصوت الجهاز. كتم الصوت محفوظ على الجهاز. */
const TSFX = (() => {
  let AC = null, IDX = null; const muted = () => { try { return localStorage.getItem("tsfx_off") === "1"; } catch (e) { return false; } };
  const ac = () => { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === "suspended") AC.resume(); return AC; } catch (e) { return null; } };
  const tone = (f0, f1, t0, d, type, vol) => { const c = ac(); if (!c) return; const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + t0;
    o.type = type || "sine"; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || .18, t + .012); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + d + .02); };
  const bubble = () => { if (muted()) return; for (let i = 0; i < 3; i++) tone(260 + Math.random() * 220, 900 + Math.random() * 500, i * .07, .09, "sine", .14); };
  const chime = () => { if (muted()) return; [523, 659, 784, 1046].forEach((f, i) => tone(f, f * 1.01, i * .09, .28, "triangle", .12)); };
  const soft = () => { if (muted()) return; tone(330, 220, 0, .25, "sine", .1); };
  const fanfare = () => { if (muted()) return; [523, 659, 784, 659, 784, 1046].forEach((f, i) => tone(f, f, i * .13, .32, "triangle", .13)); setTimeout(() => { for (let i = 0; i < 8; i++) tone(300 + Math.random() * 600, 1200, i * .06, .1, "sine", .08); }, 800); };
  // الجنس: قسم الصفحة (s=g) ثم ملف الطفل الحالي في «ركن الوالدين» ثم جنس العضو في حسابه (٥٢٥٩١٥٢٠)
  const sex = () => { try { const q = (location.hash.split("?")[1] || ""); const m = q.match(/(?:^|&)s=([bg])(?:&|$)/); if (m) return m[1];
    const T = (typeof S !== "undefined" && S.tala) || {}, k = (T.kids || []).find(x => x.id === T.cur) || (T.kids || [])[0]; if (k && k.g) return k.g === "g" ? "g" : "b";
    const cg = (typeof Cloud !== "undefined" && Cloud.g) || (typeof ls !== "undefined" && (ls.get("acct", {}) || {}).g) || ""; return cg === "g" ? "g" : "b"; } catch (e) { return "b"; } };
  const TXT = {"b": {"ok": ["أحسنتَ!", "أحسنتَ، بارك الله فيك!", "ما شاء الله، أحسنتَ!", "أحسنتَ يا بطل!", "زادك الله علمًا!", "جزاك الله خيرًا، إجابة صحيحة!", "رائع! إجابةٌ صحيحة.", "بارك الله فيك، أصبتَ!", "أحسنتَ، أنت نجمٌ لامع!", "صحيح! فتح الله عليك.", "ممتاز، واصِلْ يا بطل!", "أصبتَ، نفع الله بك!"], "no": ["حاولْ مرة أخرى، أنت تستطيع!", "لا بأس، راجعِ الدرس وحاولْ من جديد.", "قريبٌ من الصواب، فكِّرْ مرةً أخرى.", "لا تحزن، كلُّنا نتعلّم من الخطأ.", "تمهَّلْ واقرأ السؤال جيدًا.", "المحاولة القادمة لك بإذن الله!"], "done": ["مبارك! أتممتَ التمرين بنجاح، زادك الله علمًا وتوفيقًا.", "ما شاء الله تبارك الله! أتممتَ المسابقة.", "أحسنتَ! أنهيتَ الجولة، واصِلْ طريق العلم.", "بارك الله فيك، جولةٌ موفّقة يا بطل!"]}, "g": {"ok": ["أحسنتِ!", "أحسنتِ، بارك الله فيكِ!", "ما شاء الله، أحسنتِ!", "أحسنتِ يا بطلة!", "زادكِ الله علمًا!", "جزاكِ الله خيرًا، إجابة صحيحة!", "رائع! إجابةٌ صحيحة.", "بارك الله فيكِ، أصبتِ!", "أحسنتِ، أنتِ نجمةٌ لامعة!", "صحيح! فتح الله عليكِ.", "ممتاز، واصلي يا بطلة!", "أصبتِ، نفع الله بكِ!"], "no": ["حاولي مرة أخرى، أنتِ تستطيعين!", "لا بأس، راجعي الدرس وحاولي من جديد.", "قريبٌ من الصواب، فكّري مرةً أخرى.", "لا تحزني، كلُّنا نتعلّم من الخطأ.", "تمهَّلي واقرئي السؤال جيدًا.", "المحاولة القادمة لكِ بإذن الله!"], "done": ["مبارك! أتممتِ التمرين بنجاح، زادكِ الله علمًا وتوفيقًا.", "ما شاء الله تبارك الله! أتممتِ المسابقة.", "أحسنتِ! أنهيتِ الجولة، واصلي طريق العلم.", "بارك الله فيكِ، جولةٌ موفّقة يا بطلة!"]}};
  // التنوع: لا تتكرر العبارة نفسها مرتين متتاليتين (تُدار من آخر ٤ عبارات)
  const RECENT = []; const word = kind => { const L = TXT[sex()][kind]; let i, t = 0; do { i = Math.floor(Math.random() * L.length); } while (RECENT.includes(kind + i) && ++t < 12); RECENT.push(kind + i); if (RECENT.length > 4) RECENT.shift(); return { i, L }; };
  // جودة الصوت (طلب المدير، ٢١ نوفمبر): السرعة بحسب المرحلة واختيار القارئ (🐢 بطيء، عادي، 🐇 أسرع)، وأوضح الأصوات العربية المتاحة في الجهاز،
  // وتقسيم النص الطويل جملًا (المتصفحات تقطع العبارة الطويلة) مع وقفة قصيرة بينها لوضوح النطق.
  const RATES = [["slow", "🐢", .78], ["mid", "🔉", .92], ["fast", "🐇", 1.05]];
  const rateKey = () => { try { return localStorage.getItem("tsfx_rate") || ""; } catch (e) { return ""; } };
  const ageRate = () => { const T = (typeof S !== "undefined" && S.tala) || {}, k = (T.kids || []).find(x => x.id === T.cur) || (T.kids || [])[0], tr = (k && k.track) || "t2"; return { t1: .8, t2: .88, t3: .95, t4: 1 }[tr] || .9; };
  const rate = () => { const r = RATES.find(x => x[0] === rateKey()); return r ? r[2] : ageRate(); };
  const bestVoice = g => { const v = (window.speechSynthesis ? speechSynthesis.getVoices() : []).filter(x => /^ar/i.test(x.lang)); if (!v.length) return null;
    const q = x => (/natural|neural|online|premium|enhanced|google/i.test(x.name) ? 4 : 0) + (/ar-(SA|EG)/i.test(x.lang) ? 1 : 0) + (g === "g" ? (/female|zariyah|salma|hoda|laila|amira|mariam|sana/i.test(x.name) ? 3 : 0) : (/male|hamed|shakir|naayf|tarik|maged|omar/i.test(x.name) && !/female/i.test(x.name) ? 3 : 0));
    return v.slice().sort((a, b) => q(b) - q(a))[0]; };
  function speak(text, o = {}) { try { if (!window.speechSynthesis || (muted() && !o.force)) return; speechSynthesis.cancel();
    const g = o.g || sex(), parts = String(text || "").replace(/[\u{1F300}-\u{1FAFF}☀-➿]/gu, "").split(/(?<=[.!؟?،:\n])\s+/).map(x => x.trim()).filter(Boolean), vc = bestVoice(g);
    const chunks = []; parts.forEach(p => { const l = chunks[chunks.length - 1]; if (l && (l + " " + p).length < 160) chunks[chunks.length - 1] = l + " " + p; else chunks.push(p); });
    chunks.forEach((c, i) => { const u = new SpeechSynthesisUtterance(c); u.lang = (vc && vc.lang) || "ar-SA"; if (vc) u.voice = vc; u.rate = o.rate || rate(); u.pitch = g === "g" ? 1.15 : 1; if (i === chunks.length - 1 && o.end) u.onend = o.end; speechSynthesis.speak(u); });
  } catch (e) { } }
  const rateBtn = () => { const r = RATES.find(x => x[0] === rateKey()); return `<button class="tsfxb" data-act="tsrate" title="سرعة الصوت" aria-label="سرعة الصوت">${r ? r[1] : "🔉"}</button>`; };
  document.addEventListener("click", e => { const el = e.target.closest("[data-act=tsrate]"); if (!el) return; const i = RATES.findIndex(x => x[0] === rateKey()), nx = RATES[(i + 1) % RATES.length]; try { localStorage.setItem("tsfx_rate", nx[0]); } catch (x) { }
    document.querySelectorAll("[data-act=tsrate]").forEach(b => b.textContent = nx[1]); speak({ slow: "بطيء وواضح", mid: "سرعة متوسطة", fast: "أسرع قليلًا" }[nx[0]], { force: 1 }); });
  const loadIdx = () => IDX || (IDX = fetch("assets/clips/index.json").then(r => r.ok ? r.json() : []).catch(() => []));
  let last = 0;
  async function say(kind) {
    if (muted() || Date.now() - last < 900) return; last = Date.now(); const g = sex(), { i, L } = word(kind), id = "tala-" + g + "-" + kind + (i + 1), ix = await loadIdx();
    if (ix.includes(id)) { try { const a = new Audio("assets/clips/" + id + ".mp3"); a.volume = .9; a.playbackRate = Math.max(.85, Math.min(1.1, rate() / .92)); a.preservesPitch = true; await a.play(); return; } catch (e) { } }
    speak(L[i], { g }); }
  const text = kind => { const { i, L } = word(kind); return L[i]; };
  const right = () => { bubble(); setTimeout(chime, 120); setTimeout(() => say("ok"), 450); };
  const wrong = () => { soft(); setTimeout(() => say("no"), 300); };
  const done = good => { fanfare(); setTimeout(() => say(good === false ? "no" : "done"), 1300); };
  const toggle = () => { const m = !muted(); try { localStorage.setItem("tsfx_off", m ? "1" : "0"); } catch (e) { } return !m; };
  const btn = () => `<button class="tsfxb" data-act="tsfx" title="الأصوات" aria-label="تشغيل الأصوات أو كتمها">${muted() ? "🔇" : "🔊"}</button>` + rateBtn();
  document.addEventListener("click", e => { const el = e.target.closest("[data-act=tsfx]"); if (!el) return; const on = toggle(); document.querySelectorAll(".tsfxb").forEach(b => b.textContent = on ? "🔊" : "🔇"); if (on) bubble(); });
  // نقرات الأزرار والانتقالات (مرحة وقصيرة وخافتة): للمراحل الصغيرة (t1/t2) نغمة أعلى وأمرح. تعمل داخل ركن الطلائع فقط، وتتبع زر الكتم نفسه.
  const young = () => { try { const T = (typeof S !== "undefined" && S.tala) || {}, k = (T.kids || []).find(x => x.id === T.cur) || (T.kids || [])[0], tr = (k && k.track) || "t2"; return tr === "t1" || tr === "t2"; } catch (e) { return true; } };
  const tap = () => { if (muted()) return; const y = young(); tone(y ? 620 : 480, y ? 980 : 640, 0, .07, "sine", .07); if (y) tone(980, 1240, .05, .07, "triangle", .05); };
  const nav = () => { if (muted()) return; const y = young(); [y ? 392 : 330, y ? 523 : 440, y ? 659 : 523].forEach((f, i) => tone(f, f * 1.02, i * .06, .1, "triangle", .07)); };
  const inTala = () => /^#\/talaea/.test(location.hash);
  let lastNav = 0;
  document.addEventListener("click", e => { if (!inTala()) return; const el = e.target.closest("button,a,[role=button]"); if (!el || el.closest("[data-tqa],[data-tqo],[data-tqw],[data-act=tsfx],[data-act=tsrate]")) return; if (el.matches("a[href^='#/talaea']")) { lastNav = Date.now(); nav(); } else tap(); }, true);
  window.addEventListener("hashchange", () => { if (inTala() && Date.now() - lastNav > 600) { lastNav = Date.now(); nav(); } });
  return { bubble, chime, right, wrong, done, say, text, sex, btn, muted, speak, rate, tap, nav };
})();

const TPLAY = (() => {
  const GAMES = [["story", "رحلة في القصة", "رتّب أحداث قصة البذرة خطوة خطوة ثم تحقّق", "🌱"], ["daily", "مسابقة اليوم", "عشرة أسئلة جديدة كل يوم من كتب المكتبة — الجميع يجيب الأسئلة نفسها", "🎯"],
    ["race", "سباق الدقيقة", "أجب أكبر عدد من الأسئلة في ٦٠ ثانية!", "⏱️"],
    ["hadith", "أكمل الحديث", "من الأربعين النووية ورياض الصالحين: اختر تكملة الحديث", "📜"],
    ["rawi", "راوي الحديث", "من الصحابي الذي روى هذا الحديث؟", "👤"],
    ["sura", "من أي سورة؟", "اقرأ الآية من جزء عمّ واعرف سورتها", "🕌"],
    ["nazm", "أكمل البيت", "من «تحفة الأطفال» في التجويد: اختر تكملة البيت", "🎵"],
    ["suracount", "عدّ الآيات", "كم آية في هذه السورة من جزء عمّ؟", "🧮"],
    ["exer", "مسابقة دروس الأساس والبنيان", "أسئلة اختيار من دروس الأساس والبنيان بإجاباتها المعتمدة", "📚"],
    // ألعاب لغوية (ولمتعلمي العربية من غير الناطقين بها): إجاباتها من نصوص المكتبة نفسها
    ["gharib", "معنى الكلمة", "كلمات من جزء عمّ ومعناها من «السراج في غريب القرآن»", "📘"],
    ["haraka", "ضبط آخر الكلمة", "اختر حركة آخر الكلمة كما في المصحف", "ـَ"],
    ["tartib", "رتّب كلمات الآية", "اسحب الكلمات ورتّبها لتصحّ الآية كما في المصحف", "🧩"],
    ["match", "وصّل الصواب", "وصّل كل بطاقة بما يناسبها: معاني الغريب، والسور، والرواة", "🧲"],
    ["turuq", "طريق الصواب", "ثلاثة طرق، واحد يوصل للهدف: اختر طريق الإجابة الصحيحة", "🚗"],
    ["cloze", "أكمل بالسحب", "اسحب الكلمة المناسبة إلى مكانها في الآية", "🕳️"],
    ["memma", "ذاكرة المعاني", "اقلب البطاقات وطابق كل كلمة من جزء عمّ بمعناها", "🃏"],
    ["typeit", "اكتب الإجابة", "للكبار: اكتب اسم السورة بنفسك دون خيارات", "⌨️"],
    ["jarr", "حرف الجر", "اعرف حرف الجر في جمل من مقالات مشايخ الدعوة", "🔗"],
    // ألغاز علمية وثقافية (طلب المدير، ٢١ نوفمبر): data/tala-riddles.json
    ["lughz", "ألغاز علمية وثقافية", "ألغاز ممتعة في العلوم والثقافة واللغة والمعرفة الإسلامية", "🧠"]];
  const has = g => g === "mine" || GAMES.some(x => x[0] === g);
  const J = {}, getj = u => J[u] || (J[u] = fetch(u).then(r => r.ok ? r.json() : null).catch(() => null));
  const AR = n => (typeof toAr === "function" ? toAr(n) : String(n));
  let rnd = Math.random;
  const seeded = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const mix = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pick = (a, n, not) => mix(a.filter(x => x !== not)).slice(0, n);
  const W = s => String(s || "").replace(/[«»"()\[\]]/g, "").replace(/\s+/g, " ").trim().split(" ");
  // صيغة سؤال موحدة: {q, sub, o: [..], a: رقم الصحيح, why, link, tag}
  const mk = (q, right, wrong, x) => { const o = mix([right].concat(wrong)); return Object.assign({ q, o, a: o.indexOf(right) }, x || {}); };

  // ---------- المولدات ----------
  async function hadithPool(k) {
    const A = (await getj("data/hadith/arbain.json")) || {}, R = k === "t1" ? {} : ((await getj("data/hadith/riyad.json")) || {});
    const IX = ((await getj("data/hadith/index.json")) || {}).items || [], sah = {}; IX.forEach(r => sah[r[0]] = r[5]);
    return Object.entries(Object.assign({}, A, R)).map(([id, x]) => { let m = String(x.m || ""); const c = m.slice(0, 110).match(/.*(?:يقول|قال)\s*[:：]\s*/); if (c) m = m.slice(c[0].length);
      return { id, w: W(m), sah: String(sah[id] || "").replace(/^(?:أمير المؤمنين|أم المؤمنين)\s+/, "") }; }).filter(x => x.w.length >= 10 && x.w.length <= (k === "t1" ? 40 : 70));
  }
  async function genHadith(k, n) {
    const P = await hadithPool(k); if (P.length < 4) return [];
    return mix(P).slice(0, n).map(h => { const s = k === "t1" ? 4 : 5, L = k === "t1" ? 4 : 6, right = h.w.slice(s, s + L).join(" ");
      const wrong = pick(P, 2, h).map(o => o.w.slice(s, s + L).join(" ")).filter(x => x && x !== right);
      return mk(h.w.slice(0, s).join(" ") + " …", right, wrong, { sub: "أكمل الحديث النبوي:", why: "«" + h.w.slice(0, 22).join(" ") + (h.w.length > 22 ? " …" : "") + "»", link: "#/hadith/x/" + h.id, tag: "📜" }); });
  }
  async function genRawi(k, n) {
    const P = (await hadithPool(k)).filter(x => x.sah && x.sah.length < 45); const names = [...new Set(P.map(x => x.sah))]; if (names.length < 3) return [];
    return mix(P).slice(0, n).map(h => mk("«" + h.w.slice(0, 9).join(" ") + " …»", h.sah, pick(names, 2, h.sah), { sub: "من راوي هذا الحديث من الصحابة؟", why: "رواه " + h.sah + " رضي الله عنه.", link: "#/hadith/x/" + h.id, tag: "👤" }));
  }
  async function genSura(k, n) {
    const Q = (await getj("data/quran/quran.json")) || { suras: [] }, am = Q.suras.filter(s => s.n >= (k === "t1" ? 93 : 78)); if (am.length < 3) return [];
    const out = [];
    for (const s of mix(am)) { const ay = s.ayat.map((a, i) => [String(a).replace(/^﻿?بسم الله الرحمن الرحيم\s*/, ""), i + 1]).filter(([a]) => W(a).length >= 3 && W(a).length <= 14);
      if (!ay.length) continue; const [t, i] = ay[Math.floor(rnd() * ay.length)], nm = x => { const w = String(x.name).trim().split(/\s+/); return /^سو?رة$/.test(w[0].replace(/[\u064B-\u0652]/g, "")) ? w.slice(1).join(" ") : x.name; };
      out.push(mk("﴿" + t + "﴾", UIM(nm(s)), pick(am, 2, s).map(x => UIM(nm(x))), { sub: "من أي سورة هذه الآية؟", why: "سورة " + UIM(nm(s)) + "، الآية " + AR(i) + ".", link: "#/mushaf/" + s.n + "?a=" + i, tag: "🕌", qcls: "ayq" })); if (out.length >= n) break; }
    return out;
  }
  async function genNazm(k, n) {
    const B = await getj("data/books/tuhfatatfal.json"); if (!B) return [];
    const L = []; (B.pages || []).forEach(p => String(p || "").split("\n").forEach(l => { const m = l.replace(/\(\d+\)/g, "").split(/\s*\.\.\.\s*/); if (m.length === 2 && m[0].length > 8 && m[1].length > 8) L.push(m.map(x => x.trim())); }));
    if (L.length < 4) return [];
    return mix(L).slice(0, n).map(v => mk(v[0] + " …", v[1], pick(L, 2, v).map(x => x[1]), { sub: "أكمل البيت من «تحفة الأطفال»:", why: v[0] + " ... " + v[1], link: "#/book/tuhfatatfal", tag: "🎵" }));
  }
  async function genExer(k, n) {
    const E = ((await getj("data/tala-ex.json")) || {}).items || [], OK = ((await getj("https://raw.githubusercontent.com/" + (CFG.repo || "dawah-library/sdsl-library") + "/main/data/tala-ex-ok.json?t=" + Math.floor(Date.now() / 300e3))) || (await getj("data/tala-ex-ok.json")) || {}).ok || {};
    const key = x => x.b + ":" + x.p + ":" + norm(x.q).slice(0, 40), ser = k === "t3" ? "bunyan" : "asas";
    const L = E.filter(x => (x.k === "tf" || x.k === "mcq") && key(x) in OK && (x.s === ser || k === "t4"));
    return mix(L).slice(0, n).map(x => { const v = OK[key(x)], QX = String(x.q || "").replace(/\(\s*(?:[✓✗×]|&nbsp[؛;]?\s*)+\s*\)/g, "").trim(), lk = "#/book/" + x.b + "/" + (x.lp || x.p), sub = "من درس «" + (x.l || "") + "»";
      if (x.k === "tf") return { q: QX, o: ["✅ صح", "❌ خطأ"], a: v === true || v === 1 || v === "1" ? 0 : 1, sub, why: x.why || "", link: lk, tag: "📚" };
      const o = (x.o || []).slice(); return { q: QX, o, a: +v, sub, why: x.why || "", link: lk, tag: "📚" }; }).filter(x => x.o.length >= 2 && x.a >= 0 && x.a < x.o.length);
  }
  const fromQZ = (qz, n) => mix(qz || []).slice(0, n).map(([q, a, ...w]) => mk(q, a, w, { sub: "سؤال معرفة:", tag: "🏆" }));
  // ---------- الألعاب اللغوية ----------
  const amma = async k => { const Q = (await getj("data/quran/quran-tash.json")) || { suras: [] }; return Q.suras.map((x, i) => ({ n: i + 1, ayat: x.ayat })).filter(x => x.n >= (k === "t1" ? 93 : 78)); };
  const DIAC = /[\u064B-\u0652\u0670]/g, bare = w => String(w).replace(DIAC, "");
  /* علامات الوقف القرآنية (ۖ ۗ ۘ ۙ ۚ ۛ ۜ ۞ ۩) والسكتة ۡ لا تغطيها خطوط واجهة الألعاب (Baloo Bhaijaan) فتظهر مربعات على الهواتف:
     للنصوص خارج خط أميري (الأزرار وبطاقات التوصيل) تُحذف علامات الوقف وتُستبدل ۡ بسكون عادي — النص الآياتي الكامل داخل .ayq يبقى بخط أميري بلا مساس. */
  const UIM = s => String(s).replace(/[\u06D6-\u06DC\u06DE\u06E9]/g, "").replace(/\u06E1/g, "\u0652").replace(/\u0671/g, "\u0627");
  async function genGharib(k, n) {
    const ss = mix(Array.from({ length: 114 - (k === "t1" ? 92 : 77) }, (_, i) => (k === "t1" ? 93 : 78) + i)).slice(0, 8), pool = [];
    for (const sn of ss) { const d = (await getj("data/quran/tafsir/siraj/" + sn + ".json")) || {}; for (const [a, L] of Object.entries(d)) (L || []).forEach(([w, m]) => { if (w && m && bare(w).length >= 3 && m.length <= 90) pool.push({ w, m: m.replace(/\.$/, ""), sn, a }); }); }
    const seen = new Set(), out = [];
    for (const x of mix(pool)) { if (seen.has(bare(x.w))) continue; seen.add(bare(x.w)); const wr = pick(pool.filter(y => y.m !== x.m && bare(y.w) !== bare(x.w)), 2).map(y => y.m); if (wr.length < 2) continue;
      out.push(mk("﴿" + x.w + "﴾", x.m, wr, { sub: "ما معنى هذه الكلمة؟", why: "من «السراج في غريب القرآن».", link: "#/mushaf/" + x.sn + "?a=" + x.a, tag: "🔤" })); if (out.length >= n) break; }
    return out;
  }
  async function genHaraka(k, n) {
    const out = [], H = ["\u064E", "\u0650", "\u064F"], NM = { "\u064E": "فتحة", "\u0650": "كسرة", "\u064F": "ضمة" };
    for (const s of mix(await amma(k))) { const ay = s.ayat[Math.floor(rnd() * s.ayat.length)] || "", ws = String(ay).replace(/^﻿?بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ\s*/, "").split(/\s+/);
      const c = mix(ws.map((w, i) => [w, i]).filter(([w]) => bare(w).length >= 3 && /[\u064E\u0650\u064F]$/.test(w) && !/[\u0651\u064B-\u064D]$/.test(w.slice(0, -1))))[0]; if (!c) continue;
      const [w, i] = c, last = w.slice(-1), base = w.slice(0, -1), ctx = ws.map((x, j) => j === i ? "⟨" + UIM(base) + "؟⟩" : UIM(x)).join(" ");
      out.push(mk(ctx, UIM(base) + last, H.filter(h => h !== last).map(h => UIM(base) + h), { sub: "اختر ضبط آخر الكلمة بين القوسين كما في المصحف", why: "آخرها " + NM[last] + " في المصحف.", link: "#/mushaf/" + s.n, tag: "ـَ", qcls: "ayq" })); if (out.length >= n) break; }
    return out;
  }
  async function genTartib(k, n) {
    const out = [];
    for (const s of mix(await amma(k))) { const L = s.ayat.map((a, i) => [String(a).replace(/^﻿?بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ\s*/, ""), i + 1]).filter(([a]) => { const n_ = a.split(/\s+/).length; return n_ >= 3 && n_ <= 6; }); if (!L.length) continue;
      const [a, i] = L[Math.floor(rnd() * L.length)], w = a.split(/\s+/); if (new Set(w).size !== w.length) continue;
      out.push({ mode: "order", q: "", items: w, sub: "اسحب الكلمات ورتّبها لتصحّ الآية كما في المصحف:", why: "سورة " + s.n + "، الآية " + AR(i) + ".", link: "#/mushaf/" + s.n + "?a=" + i, tag: "🧩", ocls: "ayq" }); if (out.length >= n) break; }
    return out;
  }
  /* توصيل أزواج (توجيه المالك 51971164): أزواج من مصدر واحد في الشاشة الواحدة — معاني الغريب (كلمة↔معنى)،
     والآية↔سورتها، والحديث↔راويه؛ وصلة بلمسة على البطاقة ثم لمسة على مقابلها (أثبت للمس من السحب). */
  async function genMatch(k, n) {
    const out = [];
    // ١) غريب القرآن
    const ss = mix(Array.from({ length: 114 - (k === "t1" ? 92 : 77) }, (_, i) => (k === "t1" ? 93 : 78) + i)).slice(0, 10), gp = [];
    for (const sn of ss) { const d = (await getj("data/quran/tafsir/siraj/" + sn + ".json")) || {}; for (const [a, L] of Object.entries(d)) (L || []).forEach(([w, m]) => { if (w && m && bare(w).length >= 3 && m.length <= 55) gp.push(["﴿" + w + "﴾", m.replace(/\.$/, ""), sn, a]); }); }
    const seen = new Set(), g1 = [];
    for (const x of mix(gp)) { if (seen.has(bare(x[0])) || g1.length >= 12) continue; seen.add(bare(x[0])); g1.push(x); }
    for (let i = 0; i + 4 <= g1.length && out.length < Math.ceil(n / 3); i += 4)
      out.push({ mode: "match", q: "", pairs: g1.slice(i, i + 4).map(x => [UIM(x[0]), UIM(x[1])]), sub: "وصّل كل كلمة بمعناها من «السراج في غريب القرآن»:", why: "المعاني من «السراج في غريب القرآن».", link: g1[i][2] ? "#/mushaf/" + g1[i][2] + "?a=" + g1[i][3] : "", tag: "🔤" });
    // ٢) الآية ↔ سورتها
    const Q = (await getj("data/quran/quran.json")) || { suras: [] }, am = Q.suras.filter(x => x.n >= (k === "t1" ? 93 : 78));
    const nm = x => { const w = String(x.name).trim().split(/\s+/); return /^سو?رة$/.test(w[0].replace(/[\u064B-\u0652]/g, "")) ? w.slice(1).join(" ") : x.name; };
    const cards = [];
    for (const s of mix(am)) { const ay = s.ayat.map((a, i) => [String(a).replace(/^﻿?بسم الله الرحمن الرحيم\s*/, ""), i + 1]).filter(([a]) => W(a).length >= 3 && W(a).length <= 9); if (ay.length) cards.push(["﴿" + ay[Math.floor(rnd() * ay.length)][0] + "﴾", "سورة " + nm(s), s.n, ay[0][1]]); }
    for (let i = 0; i + 4 <= cards.length && out.length < Math.ceil(2 * n / 3); i += 4)
      out.push({ mode: "match", q: "", pairs: cards.slice(i, i + 4).map(x => [UIM(x[0]), UIM(x[1])]), sub: "وصّل كل آية بسورتها:", why: "كل الآيات من جزء عمّ.", link: "#/mushaf/" + cards[i][2], tag: "🕌" });
    // ٣) الحديث ↔ راويه
    if (k !== "t1") { const P = (await hadithPool(k)).filter(x => x.sah && x.sah.length < 45), hd = mix(P).slice(0, 12);
      for (let i = 0; i + 4 <= hd.length && out.length < n; i += 4) { const g4 = hd.slice(i, i + 4); if (new Set(g4.map(x => x.sah)).size < 4) continue;
        out.push({ mode: "match", q: "", pairs: g4.map(x => [UIM("«" + x.w.slice(0, 7).join(" ") + " …»"), UIM(x.sah)]), sub: "وصّل كل حديث براويه من الصحابة:", why: "الرواة رضي الله عنهم.", link: "#/hadith/x/" + g4[0].id, tag: "👤" }); } }
    return mix(out).slice(0, n);
  }
  async function genJarr(k, n) {
    const S = ((await getj("data/arabic-mid.json")) || {}).s || [], J_ = new Set(["في", "إلى", "على", "عن"]), P = new Set(["من", "ما", "لا", "إن", "أن", "ثم", "أو", "قد", "لم", "لن", "هل", "بل", "إذا", "حتى", "كما", "مع", "منذ"]), out = [];
    for (const x of mix(S.filter(y => y.j && y.w <= 10))) { const t = x.t.replace(/،/g, " ").split(/\s+/).filter(Boolean), r = t[x.j[0]], wr = pick(t.filter(w => !J_.has(w) && !P.has(w) && !/^[وفبكل]?(في|إلى|على|عن)$/.test(w) && w.length >= 3), 2); if (wr.length < 2) continue;
      out.push(mk(x.t, r, wr, { sub: "أيّ هذه الكلمات حرف جر؟", why: "حروف الجر: من، إلى، عن، على، في، الباء، الكاف، اللام…", link: "#/book/" + x.a + "/1", tag: "🔗" })); if (out.length >= n) break; }
    return out;
  }
  const LZC = { "لغز": "🧩 لغز", "إسلامية": "🕌 لغز إسلامي", "علوم": "🔬 لغز علمي", "ثقافة": "🌍 لغز ثقافي", "لغة": "✒️ لغز لغوي" };
  async function genLughz(k, n) {
    const L = (((await getj("data/tala-riddles.json")) || {}).items || []).filter(x => x.q && x.a && (x.w || []).length >= 2 && (!(x.k || []).length || x.k.includes(k)));
    return mix(L).slice(0, n).map(x => mk(x.q, x.a, x.w.slice(0, 3), { sub: (LZC[x.c] || "🧠 لغز") + " — فكّر جيدًا:", why: x.why || "", tag: "🧠" }));
  }
  async function genSuraCount(k, n) {
    const Q = (await getj("data/quran/quran.json")) || { suras: [] }, am = Q.suras.filter(s => s.n >= (k === "t1" ? 100 : 78));
    if (am.length < 4) return []; const out = [];
    const nm = x => { const w = String(x.name).trim().split(/\s+/); return /^سو?رة$/.test(w[0].replace(/[\u064B-\u0652]/g, "")) ? w.slice(1).join(" ") : x.name; };
    for (const s of mix(am)) { const c = s.ayat.length, ds = [...new Set([c - 2, c - 1, c + 1, c + 2].filter(d => d > 0 && d !== c))];
      const wr = mix(ds).slice(0, 3).map(d => AR(d) + (d >= 3 && d <= 10 ? " آيات" : " آية"));
      out.push(mk("سورة " + UIM(nm(s)), AR(c) + (c >= 3 && c <= 10 ? " آيات" : " آية"), wr, { sub: "كم عدد آيات هذه السورة كما في المصحف؟", why: "سورة " + UIM(nm(s)) + " آياتها " + AR(c) + "، وهي السورة " + AR(s.n) + " في ترتيب المصحف.", link: "#/mushaf/" + s.n, tag: "🧮" }));
      if (out.length >= n) break; }
    return out;
  }
  /* طريق الصواب (توجيه المالك 52014936): ثلاثة طرق أحدها يؤدي إلى الهدف — اختيار بصري حركي،
     أسئلته من المصادر نفسها (سور، رواة، غريب) بثلاثة خيارات؛ مؤقت بمنطق أسئلة الاختيار. */
  async function genTuruq(k, n) {
    const parts = await Promise.all([genSura(k, n), genRawi(k, n), genGharib(k, n)]);
    return mix(parts.flat().filter(x => x.o && x.o.length === 3 && !x.mode)).slice(0, n).map(x => Object.assign(x, { mode: "path" }));
  }
  /* إكمال فراغ بسحب كلمة إلى مكانها في آية من جزء عمّ (بلا مؤقت: مهارة يد وتفكير). */
  async function genCloze(k, n) {
    const out = [];
    for (const s of mix(await amma(k))) {
      const L = s.ayat.map((a, i) => [String(a).replace(/^﻿?بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ\s*/, ""), i + 1]).filter(([a]) => { const m = a.split(/\s+/).length; return m >= (k === "t1" ? 3 : 4) && m <= (k === "t1" ? 4 : 7); });
      if (!L.length) continue;
      const [a, ai] = L[Math.floor(rnd() * L.length)], ws = a.split(/\s+/);
      const cand = ws.map((w, i) => [w, i]).filter(([w, i]) => i > 0 && bare(w).length >= 3); if (!cand.length) continue;
      const [w, bi] = cand[Math.floor(rnd() * cand.length)];
      const oth = [];
      for (const s2 of mix(await amma(k))) { for (const a2 of mix(s2.ayat).slice(0, 6)) for (const w2 of String(a2).split(/\s+/))
        if (bare(w2) !== bare(w) && Math.abs(bare(w2).length - bare(w).length) <= 1 && bare(w2).length >= 3 && !oth.includes(w2)) oth.push(w2);
        if (oth.length >= 8) break; }
      const wr = pick(oth, 2).filter(Boolean); if (wr.length < 2) continue;
      out.push({ mode: "cloze", q: "", words: ws, bi, o: mix([w].concat(wr)), a: 0, sub: "اسحب الكلمة المناسبة إلى مكانها الفارغ في الآية:", why: "سورة " + s.n + "، الآية " + AR(ai) + ".", link: "#/mushaf/" + s.n + "?a=" + ai, tag: "🕳️", ocls: "ayq" });
      out[out.length - 1].a = out[out.length - 1].o.indexOf(w);
      if (out.length >= n) break; }
    return out;
  }
  /* ذاكرة المعاني: بطاقات مقلوبة، كلمة من غريب جزء عمّ ↔ معناها من السراج (بلا مؤقت). */
  async function genMemma(k, n) {
    const ss = mix(Array.from({ length: 114 - (k === "t1" ? 92 : 77) }, (_, i) => (k === "t1" ? 93 : 78) + i)).slice(0, 8), gp = [];
    for (const sn of ss) { const d = (await getj("data/quran/tafsir/siraj/" + sn + ".json")) || {}; for (const [a, L] of Object.entries(d)) (L || []).forEach(([w, m]) => { if (w && m && bare(w).length >= 3 && bare(w).length <= 12 && m.length <= 40) gp.push([w, m.replace(/\.$/, ""), sn, a]); }); }
    const seen = new Set(), u = [];
    for (const x of mix(gp)) { if (seen.has(bare(x[0])) || u.length >= 4 * Math.min(n, 5)) continue; seen.add(bare(x[0])); u.push(x); }
    const out = [];
    for (let i = 0; i + 4 <= u.length; i += 4)
      out.push({ mode: "memory", q: "", pairs: u.slice(i, i + 4).map(x => [UIM(x[0]), UIM(x[1])]), sub: "اقلب البطاقات وطابق كل كلمة بمعناها من «السراج في غريب القرآن»:", why: "المعاني من «السراج في غريب القرآن».", link: "#/mushaf/" + u[i][2] + "?a=" + u[i][3], tag: "🃏" });
    return out;
  }
  /* كتابة الإجابة الحرة (t3 فأكبر): اسم السورة من آية، بمطابقة مرنة (بلا تشكيل ولا همزات ولا «ال»). */
  const TPN = t => bare(t).replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/[\u0640]/g, "").replace(/\s+/g, " ").trim().replace(/^سوره /, "");
  async function genType(k, n) {
    if (k === "t1" || k === "t2") return [];
    const Q = (await getj("data/quran/quran.json")) || { suras: [] }, am = Q.suras.filter(s => s.n >= 78), out = [];
    const nm = x => { const w = String(x.name).trim().split(/\s+/); return /^سو?رة$/.test(w[0].replace(/[\u064B-\u0652]/g, "")) ? w.slice(1).join(" ") : x.name; };
    for (const s of mix(am)) { const ay = s.ayat.map((a, i) => [String(a).replace(/^﻿?بسم الله الرحمن الرحيم\s*/, ""), i + 1]).filter(([a]) => W(a).length >= 3 && W(a).length <= 14);
      if (!ay.length) continue; const [t, i] = ay[Math.floor(rnd() * ay.length)];
      const base = TPN(UIM(nm(s))), forms = [base, base.replace(/^ال/, "")];
      out.push({ mode: "type", q: "﴿" + t + "﴾", acc: forms, disp: UIM(nm(s)), sub: "من أي سورة هذه الآية؟ اكتب اسمها بنفسك:", why: "سورة " + UIM(nm(s)) + "، الآية " + AR(i) + ".", link: "#/mushaf/" + s.n + "?a=" + i, tag: "⌨️", qcls: "ayq" });
      if (out.length >= n) break; }
    return out;
  }
  const GEN = { lughz: genLughz, turuq: genTuruq, cloze: genCloze, memma: genMemma, typeit: genType, hadith: genHadith, rawi: genRawi, sura: genSura, nazm: genNazm, exer: genExer, gharib: genGharib, haraka: genHaraka, tartib: genTartib, jarr: genJarr, suracount: genSuraCount, match: genMatch };
  async function mixed(k, n, ctx) {
    const parts = await Promise.all([genHadith(k, 3), genSura(k, 3), genRawi(k, 2), genNazm(k, k === "t1" ? 0 : 2), genExer(k, 2), genGharib(k, 2), genHaraka(k, k === "t1" ? 0 : 1), genJarr(k, k === "t1" ? 0 : 1), genLughz(k, 2)]);
    return mix(parts.flat().concat(fromQZ(ctx.qz, 3))).slice(0, n);
  }

  // سلسلة أيام مسابقة اليوم المتتالية (تشجيع الاستمرار): تُحسب من سجل daily بصيغة "YYYY-MM-DDtN"
  function dayStreak() {
    const D = (S.tala && S.tala.daily) || {}; if (!Object.keys(D).length) return 0;
    const days = new Set(Object.keys(D).map(x => x.slice(0, 10)));
    const d = new Date(); let n = 0;
    const key = t => t.toISOString().slice(0, 10);
    if (!days.has(key(d))) d.setUTCDate(d.getUTCDate() - 1); // لم يلعب اليوم بعد: تُحسب السلسلة حتى أمس
    while (days.has(key(d))) { n++; d.setUTCDate(d.getUTCDate() - 1); }
    return n;
  }
  const MILE = { 3: 2, 7: 4, 14: 7, 30: 15 };

  // ---------- المحرّك ----------
  let G = null, CTX = null, TM = null, TMQ = null;
  // مؤقت السؤال (توجيه المالك 51971164): للفئات المناسبة فقط — t1 (٦–٨ سنوات) بلا مؤقت إطلاقًا بمنطق غراس؛
  // انتهاء الوقت دون إجابة يُحتسب خطأ وينتقل السؤال تلقائيًا.
  const TSECS = { t2: 45, t3: 30, t4: 20 };
  const tsec = () => (!G || G.end) ? 0 : (TSECS[G.k] || 0);
  const name = g => g === "mine" ? "أسئلة اليوم" : (GAMES.find(x => x[0] === g) || [])[1] || "";
  function font() { if (document.getElementById("kidfont")) return; const l = document.createElement("link"); l.id = "kidfont"; l.rel = "stylesheet"; l.href = "https://fonts.googleapis.com/css2?family=Baloo+Bhaijaan+2:wght@500;700;800&display=swap"; document.head.appendChild(l); }
  async function run(g, q, ctx) {
    font(); CTX = ctx; clearInterval(TM); clearInterval(TMQ); if (g === "story") return storyRound(ctx); const k = q.k || ctx.k || "t2", day = new Date().toISOString().slice(0, 10);
    rnd = g === "daily" ? seeded(day + k) : Math.random;
    view(ctx.head(name(g), true) + '<div class="tpload">🎈 جارٍ تجهيز الأسئلة…</div></div>');
    // الأسئلة التي سبق أن أجابها الطفل (لكل ملف طفل) تؤخَّر، فيجد جديدًا في كل لعبة وكل زيارة
    const kidId = (ctx.kid && ctx.kid.id) || "x", T0 = S.tala = S.tala || { stars: 0, done: {} }, QS = (T0.qseen = T0.qseen || {})[kidId] = T0.qseen[kidId] || [];
    const hq = x => { let h = 0; const t = String(x.q || "") + "|" + (x.mode === "match" || x.mode === "memory" ? x.pairs.map(p => p[0]).join(",") : x.mode === "order" ? x.items.join(" ") : x.mode === "cloze" ? x.words.join(" ") : x.mode === "type" ? x.acc[0] : String((x.o || [])[x.a] || "")); for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return h.toString(36); };
    const unseen = a => { const n = a.filter(x => !QS.includes(hq(x))); return n.length >= Math.min(5, a.length) ? n.concat(a.filter(x => QS.includes(hq(x)))) : a; };
    if (g === "mine") { rnd = seeded(day + k + kidId + ":" + (((T0.dn || {})[kidId + new Date().getFullYear() + "-" + (new Date().getMonth() + 1) + "-" + new Date().getDate()]) || 0)); const big = await mixed(k, 40, ctx); rnd = Math.random; G0 = { hq, QS }; return start(g, k, day, unseen(big).slice(0, 5), ctx); }
    let L = g === "daily" ? await mixed(k, 10, ctx) : g === "race" ? await mixed(k, 40, ctx).then(async a => a.length < 30 ? a.concat(await genSura(k, 15), await genHadith(k, 10)) : a) : await GEN[g](k, 40);  // مجموعة أكبر يُختار منها ما لم يره الطفل (عدم التكرار)
    rnd = Math.random; G0 = { hq, QS };
    if (g !== "daily") L = unseen(L).slice(0, g === "race" ? 40 : 10);
    return start(g, k, day, L, ctx);
  }
  let G0 = null;
  function start(g, k, day, L, ctx) {
    if (!L.length) return view(ctx.head(name(g), true) + `<div class="note">${g === "exer" ? "لم تُعتمد إجابات تمارين هذه المرحلة بعد؛ تُعتمد من الإدارة في «تمارين الأساس والبنيان»." : g === "typeit" ? "هذه اللعبة للمرحلتين الثالثة والرابعة (١٢ سنة فأكبر). جرّب «طريق الصواب»!" : "تعذّر تجهيز الأسئلة الآن."}</div></div>`);
    const done = (S.tala && S.tala.daily || {})[day + k];
    if (g === "daily" && done != null) return view(ctx.head(name(g), true) + `<div class="tpwin"><div class="tpbig">🎯</div><h2>أنهيت مسابقة اليوم</h2><p>نتيجتك: ${AR(done)} من ${AR(L.length)}</p><p class="mut">تعود غدًا بأسئلة جديدة. جرّب «سباق الدقيقة» الآن!</p><a class="btn p" href="#/talaea/games?g=race&k=${k}">⏱️ سباق الدقيقة</a></div></div>`);
    // ترتيب الخيارات عشوائي في كل دخول، حتى في مسابقة اليوم (الأسئلة ثابتة لليوم، أما مواضع الإجابات فتتبدل)
    L = L.map(x => { const t = String((x.o || [])[0] || ""); if (!x.o || x.o.length < 2 || /^(✅|❌)/.test(t)) return x; const r = x.o[x.a], o = x.o.map(v => [Math.random(), v]).sort((p, q) => p[0] - q[0]).map(v => v[1]); return Object.assign({}, x, { o, a: o.indexOf(r) }); });
    G = { g, k, L, i: 0, s: 0, streak: 0, day, t0: Date.now(), end: g === "race" ? Date.now() + 60e3 : 0 };
    if (G.end) TM = setInterval(() => { const el = document.getElementById("tptime"); if (!el) return clearInterval(TM); const r = Math.max(0, Math.ceil((G.end - Date.now()) / 1000)); el.textContent = AR(r); el.parentElement.style.setProperty("--p", (r / 60 * 100) + "%"); if (r <= 0) { clearInterval(TM); finish(); } }, 250);
    draw();
  }
  function top() { return G.end ? `<div class="tptimer" style="--p:100%">⏱️ <b id="tptime">٦٠</b> ثانية • ✔ ${AR(G.s)}</div>` : `<div class="tpbar"><i style="width:${G.i / G.L.length * 100}%"></i></div><p class="tpn">السؤال ${AR(G.i + 1)} من ${AR(G.L.length)} ${G.streak >= 3 ? `<span class="tpfire">🔥 ${AR(G.streak)} متتالية!</span>` : ""}</p>`; }
  const WATCH = '<svg class="tpwr" viewBox="0 0 40 40"><circle class="tpwbg" cx="20" cy="20" r="16"/><circle class="tpwp" cx="20" cy="20" r="16"/></svg>';
  function draw() {
    clearInterval(TMQ); const x = G.L[G.i]; if (!x) return finish();
    const w = tsec(), watch = w ? `<div class="tpwatch" id="tpwatch" style="--p:100%">${WATCH}<b>${AR(w)}</b></div>` : "";
    if (x.mode === "match") return drawMatch(x, "");   // التوصيل والترتيب والإكمال والذاكرة والكتابة بلا مؤقت (تفكير ومهارة يد، لا استرجاع سريع)
    if (x.mode === "order") return drawOrder(x, "");
    if (x.mode === "path") return drawPath(x, watch);  // طريق الصواب: اختيار من ثلاثة كأسئلة الاختيار، بمؤقتها
    if (x.mode === "cloze") return drawCloze(x);
    if (x.mode === "memory") return drawMemma(x);
    if (x.mode === "type") return drawType(x);
    view(CTX.head(name(G.g), true) + `<div class="tplay">${top()}<div class="tpq">${watch}<span class="tptag">${x.tag || "⭐"}</span>${x.sub ? `<p class="tpsub">${esc(x.sub)}</p>` : ""}<p class="tpqt ${x.qcls || ""}">${esc(x.q)}</p></div>
      <div class="tpo">${x.o.map((o, i) => `<button class="tpbtn c${i % 4}" data-act="tp-ans" data-i="${i}">${esc(o)}</button>`).join("")}</div><div id="tpfb" class="tpfb" hidden></div></div></div>`);
    if (w) { const end = Date.now() + w * 1000, C = 100.53;
      TMQ = setInterval(() => { const el = document.getElementById("tpwatch"); if (!el) return clearInterval(TMQ);
        const left = Math.max(0, (end - Date.now()) / 1000); el.style.setProperty("--p", (left / w * 100) + "%"); el.querySelector("b").textContent = AR(Math.ceil(left)); el.classList.toggle("low", left <= 5.4);
        if (left <= 0) { clearInterval(TMQ); toAnswer(); } }, 200); }
  }
  // انتهى الوقت دون إجابة: خطأ، يُظهر الصحيح لحظة ثم ينتقل
  function toAnswer() {
    const x = G.L[G.i]; if (!x || (x.mode && x.mode !== "path")) return; G.streak = 0; TSFX.wrong();
    if (G0) { const h = G0.hq(x); if (!G0.QS.includes(h)) G0.QS.push(h); }
    document.querySelectorAll(".tpbtn").forEach(b => { b.disabled = true; if (+b.dataset.i === x.a) b.classList.add("right"); });
    const fb = document.getElementById("tpfb"); if (fb) { fb.hidden = false; fb.className = "tpfb no"; fb.innerHTML = `<b>انتهى الوقت! ⌛ الصحيح مظلل بالأخضر</b>${x.why ? `<p>${esc(x.why)}</p>` : ""}`; }
    setTimeout(() => { G.i++; if (G.i >= G.L.length) finish(); else draw(); }, 1400);
  }
  // توصيل: لمسة على بطاقة من كل عمود؛ الصواب يُقفل أخضر والخطأ يهتز
  function drawMatch(x, watch) {
    if (!x._r) { x._r = mix(x.pairs.map((p, i) => [p[1], i])); x._done = new Set(); x._sel = null; x._err = 0; }
    view(CTX.head(name(G.g), true) + `<div class="tplay">${top()}<div class="tpq">${watch}<span class="tptag">${x.tag || "🧲"}</span><p class="tpsub">${esc(x.sub)}</p></div>
      <div class="tpmcols"><div class="tpmcol">${x.pairs.map((p, i) => `<button class="tpmc${x._done.has(i) ? " done" : ""}${x._sel === "l" + i ? " sel" : ""}" data-act="tp-ml" data-i="${i}" ${x._done.has(i) ? "disabled" : ""}>${esc(p[0])}</button>`).join("")}</div>
      <div class="tpmcol">${x._r.map(([t, j], ri) => `<button class="tpmc${x._done.has(j) ? " done" : ""}${x._sel === "r" + j ? " sel" : ""}" data-act="tp-mr" data-i="${j}" ${x._done.has(j) ? "disabled" : ""}>${esc(t)}</button>`).join("")}</div></div>
      <div id="tpfb" class="tpfb" hidden></div></div></div>`);
  }
  function matchTap(el) {
    const x = G.L[G.i], side = el.dataset.act === "tp-ml" ? "l" : "r", i = +el.dataset.i;
    if (x._done.has(i) && side === "l") return; if (side === "r" && x._done.has(i)) return;
    if (!x._sel) { x._sel = side + i; el.classList.add("sel"); return; }
    if (x._sel === side + i) { x._sel = null; el.classList.remove("sel"); return; }
    const ps = x._sel[0], pi = +x._sel.slice(1);
    if (ps === side) { document.querySelectorAll(".tpmc.sel").forEach(b => b.classList.remove("sel")); x._sel = side + i; el.classList.add("sel"); return; }
    const li = ps === "l" ? pi : i, ri = ps === "l" ? i : pi;
    document.querySelectorAll(".tpmc.sel").forEach(b => b.classList.remove("sel")); x._sel = null;
    if (li === ri) { x._done.add(li); TSFX.right(); document.querySelectorAll(`[data-act="tp-ml"][data-i="${li}"],[data-act="tp-mr"][data-i="${ri}"]`).forEach(b => { b.classList.add("done"); b.disabled = true; });
      if (x._done.size === x.pairs.length) { const ok = x._err === 0; if (ok) { G.s++; G.streak++; } else G.streak = 0;
        if (G0) { const h = G0.hq(x); if (!G0.QS.includes(h)) G0.QS.push(h); }
        const fb = document.getElementById("tpfb"); fb.hidden = false; fb.className = "tpfb " + (ok ? "ok" : "no");
        fb.innerHTML = `<b>${ok ? TSFX.text("ok") + " 🎉" : "أتممت التوصيل مع " + AR(x._err) + (x._err > 2 ? " أخطاء" : x._err === 2 ? " خطأين" : " خطأ") + " 💪"}</b>${x.why ? `<p>${esc(x.why)}</p>` : ""}<div class="row">${x.link ? `<a class="btn s" href="${x.link}">📖 من المكتبة</a>` : ""}<button class="btn p" data-act="tp-next">التالي ←</button></div>`;
        if (ok) TSFX.done(true); } }
    else { x._err++; TSFX.wrong(); [el, document.querySelector(`[data-act="tp-${ps === "l" ? "ml" : "mr"}"][data-i="${pi}"]`)].forEach(b => { if (!b) return; b.classList.add("bad"); setTimeout(() => b.classList.remove("bad"), 500); }); }
  }
  // ترتيب بسحب وإفلات حقيقي (Pointer Events للمس والفأرة)، مع زر تحقق
  function drawOrder(x, watch) {
    if (!x._ord) x._ord = mix(x.items.map((w, i) => [w, i]));
    view(CTX.head(name(G.g), true) + `<div class="tplay">${top()}<div class="tpq">${watch}<span class="tptag">${x.tag || "🧩"}</span><p class="tpsub">${esc(x.sub)}</p></div>
      <div class="tpord" id="tpord">${x._ord.map(([w, i], p) => `<div class="tpchip" data-p="${p}"><span class="tpgrip">⠿</span><span class="${x.ocls || ""}">${esc(w)}</span></div>`).join("")}</div>
      <div class="row" style="justify-content:center;margin-top:12px"><button class="btn p" data-act="tp-chk">✔ تحقق من الترتيب</button></div>
      <div id="tpfb" class="tpfb" hidden></div></div></div>`);
    bindOrder(x);
  }
  function bindOrder(x) {
    const box = document.getElementById("tpord"); if (!box) return; let dr = null, oy = 0;
    box.addEventListener("pointerdown", e => { const c = e.target.closest(".tpchip"); if (!c || c.classList.contains("lock")) return; dr = c; oy = e.clientY; c.setPointerCapture(e.pointerId); c.classList.add("drag"); TSFX.tap && TSFX.tap(); e.preventDefault(); });
    box.addEventListener("pointermove", e => { if (!dr) return; const dy = e.clientY - oy; dr.style.transform = `translateY(${dy}px)`;
      const sib = [...box.querySelectorAll(".tpchip:not(.drag)")]; for (const b of sib) { const r = b.getBoundingClientRect(), m = r.top + r.height / 2, rel = dr.compareDocumentPosition(b);
        if (dy > 0 && e.clientY > m && rel & Node.DOCUMENT_POSITION_FOLLOWING) { box.insertBefore(b, dr); oy = e.clientY; dr.style.transform = ""; break; }
        if (dy < 0 && e.clientY < m && rel & Node.DOCUMENT_POSITION_PRECEDING) { box.insertBefore(dr, b); oy = e.clientY; dr.style.transform = ""; break; } } });
    box.addEventListener("pointerup", () => { if (!dr) return; dr.classList.remove("drag"); dr.style.transform = ""; x._ord = [...box.querySelectorAll(".tpchip")].map(c => x._ord[+c.dataset.p]); [...box.querySelectorAll(".tpchip")].forEach((c, p) => c.dataset.p = p); dr = null; });
  }
  function orderCheck() {
    const x = G.L[G.i]; if (!x || x.mode !== "order") return;
    const ok = x._ord.every(([, i], p) => i === p);
    if (G0) { const h = G0.hq(x); if (!G0.QS.includes(h)) G0.QS.push(h); }
    document.querySelectorAll(".tpchip").forEach(c => c.classList.add("lock"));
    const fb = document.getElementById("tpfb"); fb.hidden = false; fb.className = "tpfb " + (ok ? "ok" : "no");
    if (ok) { G.s++; G.streak++; TSFX.right(); burst(document.getElementById("tpord")); } else { G.streak = 0; TSFX.wrong(); }
    fb.innerHTML = `<b>${ok ? TSFX.text("ok") + " 🎉" : "الترتيب الصحيح:"}</b>${ok ? "" : `<p class="ayq">${esc(x.items.join(" "))}</p>`}${x.why ? `<p>${esc(x.why)}</p>` : ""}<div class="row">${x.link ? `<a class="btn s" href="${x.link}">📖 من المكتبة</a>` : ""}<button class="btn p" data-act="tp-next">التالي ←</button></div>`;
  }
  // طريق الصواب: مشهد بثلاثة طرق (نمط بصري واحد: رموز مسطحة)، السيارة تصل عند الصواب وتصدم بمانع عند الخطأ
  function drawPath(x, watch) {
    view(CTX.head(name(G.g), true) + `<div class="tplay">${top()}<div class="tpq">${watch}<span class="tptag">${x.tag || "🚗"}</span>${x.sub ? `<p class="tpsub">${esc(x.sub)}</p>` : ""}<p class="tpqt ${x.qcls || ""}">${esc(x.q)}</p></div>
      <div class="tpscene" id="tpscene"><div class="tpcar" id="tpcar">🚗</div><div class="tpgoal" id="tpgoal">🏁</div>
      ${x.o.map((o, i) => `<button class="tpbtn tplane c${i}" data-act="tp-ans" data-i="${i}"><span class="tproad"></span><b>${esc(o)}</b></button>`).join("")}</div>
      <div id="tpfb" class="tpfb" hidden></div></div></div>`);
    if (watch) { const w = tsec(), end = Date.now() + w * 1000;
      TMQ = setInterval(() => { const el = document.getElementById("tpwatch"); if (!el) return clearInterval(TMQ);
        const left = Math.max(0, (end - Date.now()) / 1000); el.style.setProperty("--p", (left / w * 100) + "%"); el.querySelector("b").textContent = AR(Math.ceil(left)); el.classList.toggle("low", left <= 5.4);
        if (left <= 0) { clearInterval(TMQ); toAnswer(); } }, 200); }
  }
  // إكمال بالسحب: سحب الشريحة إلى الفراغ (Pointer Events) مع لمسها كبديل أثبت للصغار
  function drawCloze(x) {
    if (!x._ch) { x._ch = x.o.slice(); x._put = false; }
    view(CTX.head(name(G.g), true) + `<div class="tplay">${top()}<div class="tpq"><span class="tptag">${x.tag || "🕳️"}</span><p class="tpsub">${esc(x.sub)}</p>
      <p class="tpqt ayq">${x.words.map((w, j) => j === x.bi ? `<span class="tpslot" id="tpslot">${x._put ? esc(x._put) : "؟"}</span>` : esc(w)).join(" ")}</p></div>
      <div class="tpclz" id="tpclz">${x._ch.map((w, i) => x.o.indexOf(w) >= 0 ? `<div class="tpchip tpzc" data-p="${x.o.indexOf(w)}" id="tpz${x.o.indexOf(w)}"><span class="${x.ocls || ""}">${esc(w)}</span></div>` : "").join("")}</div>
      <div id="tpfb" class="tpfb" hidden></div></div></div>`);
    bindCloze(x);
  }
  function bindCloze(x) {
    const box = document.getElementById("tpclz"); if (!box || x._put) return; let dr = null, dx = 0, dy = 0, moved = 0;
    const drop = (onSlot, pi) => { if (onSlot || moved < 14) clozePut(x, pi); };
    box.querySelectorAll(".tpzc").forEach(c => {
      c.addEventListener("pointerdown", e => { if (x._put) return; dr = c; moved = 0; dx = e.clientX; dy = e.clientY; c.setPointerCapture(e.pointerId); c.classList.add("drag"); e.preventDefault(); });
      c.addEventListener("pointermove", e => { if (dr !== c) return; moved = Math.max(moved, Math.hypot(e.clientX - dx, e.clientY - dy)); c.style.transform = `translate(${e.clientX - dx}px,${e.clientY - dy}px)`; });
      c.addEventListener("pointerup", e => { if (dr !== c) return; dr = null; c.classList.remove("drag"); c.style.transform = "";
        const t = document.elementFromPoint(e.clientX, e.clientY); drop(t && (t.id === "tpslot" || t.closest("#tpslot")), +c.dataset.p); });
    });
  }
  function clozePut(x, pi) {
    if (x._put) return; const ok = pi === x.a; x._put = x.o[pi];
    const slot = document.getElementById("tpslot"); if (slot) { slot.textContent = x._put; slot.classList.add(ok ? "ok" : "no"); }
    document.querySelectorAll(".tpzc").forEach(c => { c.classList.add("lock"); if (+c.dataset.p === x.a) c.classList.add("right"); });
    if (G0) { const h = G0.hq(x); if (!G0.QS.includes(h)) G0.QS.push(h); }
    if (ok) { G.s++; G.streak++; TSFX.right(); const sc = document.getElementById("tpclz"); if (sc) burst(sc); } else { G.streak = 0; TSFX.wrong(); }
    const fb = document.getElementById("tpfb"); fb.hidden = false; fb.className = "tpfb " + (ok ? "ok" : "no");
    fb.innerHTML = `<b>${ok ? TSFX.text("ok") + " 🎉" : "الكلمة الصحيحة: " + esc(x.o[x.a])}</b>${ok ? "" : `<p class="ayq">${esc(x.words.join(" "))}</p>`}${x.why ? `<p>${esc(x.why)}</p>` : ""}<div class="row">${x.link ? `<a class="btn s" href="${x.link}">📖 من المكتبة</a>` : ""}<button class="btn p" data-act="tp-next">التالي ←</button></div>`;
  }
  // ذاكرة المعاني: قلب بطاقات ومطابقة كلمة بمعناها؛ النقطة للجولة بخطأين أو أقل
  function drawMemma(x) {
    if (!x._cards) { x._cards = mix(x.pairs.flatMap((p, i) => [{ t: "w", pi: i, txt: p[0] }, { t: "m", pi: i, txt: p[1] }])); x._up = []; x._done = new Set(); x._err = 0; }
    view(CTX.head(name(G.g), true) + `<div class="tplay">${top()}<div class="tpq"><span class="tptag">${x.tag || "🃏"}</span><p class="tpsub">${esc(x.sub)}</p></div>
      <div class="tpmem">${x._cards.map((c, i) => `<button class="tpmm${x._done.has(c.pi) ? " done" : ""}${x._up.includes(i) ? " up" : ""}" data-act="tp-mem" data-i="${i}" ${x._done.has(c.pi) ? "disabled" : ""}><span class="b">🎴</span><span class="f">${esc(c.txt)}</span></button>`).join("")}</div>
      <div id="tpfb" class="tpfb" hidden></div></div></div>`);
  }
  function memTap(el) {
    const x = G.L[G.i], i = +el.dataset.i;
    if (x._done.has(x._cards[i].pi) || x._up.includes(i) || x._up.length >= 2) return;
    x._up.push(i); el.classList.add("up"); TSFX.tap();
    if (x._up.length < 2) return;
    const [a, b] = x._up, hit = x._cards[a].pi === x._cards[b].pi;
    if (hit) { x._done.add(x._cards[a].pi); x._up = []; TSFX.right();
      document.querySelectorAll(".tpmm.up").forEach(c => { c.classList.add("done"); c.disabled = true; });
      if (x._done.size === x.pairs.length) { const ok = x._err <= 2; if (ok) { G.s++; G.streak++; } else G.streak = 0;
        if (G0) { const h = G0.hq(x); if (!G0.QS.includes(h)) G0.QS.push(h); }
        const fb = document.getElementById("tpfb"); fb.hidden = false; fb.className = "tpfb " + (ok ? "ok" : "no");
        fb.innerHTML = `<b>${ok ? TSFX.text("ok") + " 🎉" : "أتممت المطابقة مع " + AR(x._err) + " محاولات خاطئة 💪"}</b>${x.why ? `<p>${esc(x.why)}</p>` : ""}<div class="row">${x.link ? `<a class="btn s" href="${x.link}">📖 من المكتبة</a>` : ""}<button class="btn p" data-act="tp-next">التالي ←</button></div>`;
        if (ok) TSFX.done(true); } }
    else { x._err++; TSFX.wrong(); setTimeout(() => { x._up = []; document.querySelectorAll(".tpmm.up:not(.done)").forEach(c => c.classList.remove("up")); }, 750); }
  }
  // كتابة الإجابة الحرة (t3+)
  function drawType(x) {
    view(CTX.head(name(G.g), true) + `<div class="tplay">${top()}<div class="tpq"><span class="tptag">${x.tag || "⌨️"}</span><p class="tpsub">${esc(x.sub)}</p><p class="tpqt ${x.qcls || ""}">${esc(x.q)}</p></div>
      <div class="tpty"><input id="tpin" class="tpin" type="text" inputmode="text" autocomplete="off" placeholder="اكتب هنا…"><button class="btn p" data-act="tp-typ">✔ تحقق</button></div>
      <div id="tpfb" class="tpfb" hidden></div></div></div>`);
    const inp = document.getElementById("tpin"); if (inp) { inp.focus(); inp.addEventListener("keydown", e => { if (e.key === "Enter") typeCheck(); }); }
  }
  function typeCheck() {
    const x = G.L[G.i], inp = document.getElementById("tpin"); if (!x || x.mode !== "type" || !inp || inp.disabled) return;
    const v = TPN(inp.value); if (!v) return;
    const ok = x.acc.includes(v); inp.disabled = true;
    if (G0) { const h = G0.hq(x); if (!G0.QS.includes(h)) G0.QS.push(h); }
    if (ok) { G.s++; G.streak++; TSFX.right(); burst(inp.parentElement); } else { G.streak = 0; TSFX.wrong(); inp.classList.add("no"); }
    const fb = document.getElementById("tpfb"); fb.hidden = false; fb.className = "tpfb " + (ok ? "ok" : "no");
    fb.innerHTML = `<b>${ok ? TSFX.text("ok") + " 🎉" : "الصحيح: " + esc(x.disp)}</b>${x.why ? `<p>${esc(x.why)}</p>` : ""}<div class="row">${x.link ? `<a class="btn s" href="${x.link}">📖 من المكتبة</a>` : ""}<button class="btn p" data-act="tp-next">التالي ←</button></div>`;
  }
  function burst(el) { const r = el.getBoundingClientRect(), box = document.createElement("div"); box.className = "tpburst"; box.style.left = (r.left + r.width / 2) + "px"; box.style.top = (r.top + r.height / 2) + "px";
    box.innerHTML = ["⭐", "🎉", "✨", "🌟", "🎈", "💚"].map((e, i) => `<i style="--a:${i * 60}deg">${e}</i>`).join(""); document.body.appendChild(box); setTimeout(() => box.remove(), 900); }
  function answer(el) {
    clearInterval(TMQ); const x = G.L[G.i], i = +el.dataset.i, ok = i === x.a;
    if (G0) { const h = G0.hq(x); if (!G0.QS.includes(h)) { G0.QS.push(h); if (G0.QS.length > 3000) G0.QS.splice(0, 500); } }
    document.querySelectorAll(".tpbtn").forEach(b => { b.disabled = true; if (+b.dataset.i === x.a) b.classList.add("right"); });
    if (ok) { G.s++; G.streak++; burst(el); TSFX.right(); } else { el.classList.add("wrong"); G.streak = 0; TSFX.wrong(); }
    if (x.mode === "path") { const car = document.getElementById("tpcar"); if (car) { const sc = el.closest(".tpscene");
      if (sc) { car.style.top = (el.offsetTop + el.offsetHeight / 2 - 14) + "px"; car.style.insetInlineStart = (ok ? "82%" : "55%"); car.classList.add(ok ? "go" : "hit"); }
      if (!ok) el.classList.add("bump"); const goal = document.getElementById("tpgoal"); if (goal && ok) goal.classList.add("win"); } }
    if (G.end) { setTimeout(() => { G.i++; if (G.i >= G.L.length) finish(); else draw(); }, ok ? 350 : 900); return; }
    const fb = document.getElementById("tpfb"); fb.hidden = false; fb.className = "tpfb " + (ok ? "ok" : "no");
    fb.innerHTML = `<b>${ok ? TSFX.text("ok") + " " + ["⭐", "🌟", "🎉", "💚"][Math.floor(Math.random() * 4)] : "لا بأس، الصحيح مظلل بالأخضر 💪"}</b>${x.why ? `<p>${esc(x.why)}</p>` : ""}<div class="row">${x.link ? `<a class="btn s" href="${x.link}">📖 من المكتبة</a>` : ""}<button class="btn p" data-act="tp-next">التالي ←</button></div>`;
  }
  function finish() {
    clearInterval(TM); clearInterval(TMQ); const n = G.end ? G.i : G.L.length, sc = G.s, r = n ? sc / n : 0, stars = G.end ? Math.min(5, Math.floor(sc / 3)) : r >= .9 ? 3 : r >= .6 ? 2 : sc ? 1 : 0;
    if (stars) CTX.star(stars); TSFX.done(stars > 0);
    const T = S.tala = S.tala || { stars: 0, done: {} }; let mileN = 0, mileB = 0;
    if (G.g === "daily") { T.daily = T.daily || {}; T.daily[G.day + G.k] = sc; mileN = dayStreak(); mileB = MILE[mileN] || 0; if (mileB) CTX.star(mileB); }
    T.best = T.best || {}; const bk = G.g + G.k, best = T.best[bk] || 0, nb = sc > best; if (nb) T.best[bk] = sc; saveS();
    view(CTX.head(name(G.g), true) + `<div class="tpwin"><div class="tpbig">${r >= .9 || (G.end && sc >= 12) ? "🏆" : r >= .6 || (G.end && sc >= 6) ? "🥈" : "🌱"}</div><h2>${G.end ? "انتهى السباق!" : "انتهت الجولة!"}</h2>${stars ? `<p class="tpcongrats">${esc(TSFX.text("done"))}</p>` : ""}
      <p class="tpscore">${AR(sc)} ${G.end ? "إجابة صحيحة في دقيقة" : "من " + AR(n)}</p><p>${"⭐".repeat(stars) || "حاول مرة أخرى، ستنجح بإذن الله!"}</p>${G.g === "daily" && mileN >= 2 ? `<p class="tpfire">🔥 ${AR(mileN)} ${mileN === 2 ? "يومين" : mileN >= 11 ? "يومًا" : "أيام"} متتالية!${mileB ? ` مكافأة السلسلة: ${"⭐".repeat(Math.min(5, mileB))}` : ""}</p>` : ""}${nb && best ? `<p class="tpfire">🎊 رقم قياسي جديد! (السابق ${AR(best)})</p>` : best && !nb ? `<p class="mut">أفضل نتيجة لك: ${AR(best)}</p>` : ""}
      <div class="row" style="justify-content:center">${G.g !== "daily" ? `<a class="btn p" href="#/talaea/games?g=${G.g}&k=${G.k}&r=${Date.now()}">🔁 مرة أخرى</a>` : ""}<a class="btn" href="#/talaea/games">🌟 كل الألعاب</a></div></div></div>`);
  }
  document.addEventListener("click", e => { const el = e.target.closest("[data-act^=tp-]"); if (!el || !G) return; if (el.dataset.act === "tp-ans") answer(el); else if (el.dataset.act === "tp-next") { G.i++; draw(); } else if (el.dataset.act === "tp-ml" || el.dataset.act === "tp-mr") matchTap(el); else if (el.dataset.act === "tp-chk") orderCheck(); else if (el.dataset.act === "tp-mem") memTap(el); else if (el.dataset.act === "tp-typ") typeCheck(); });
  // ---------- «رحلة في القصة» (اعتماد المالك 95885236/95886513): جولة ترتيب أحداث أصلية مستقلة ----------
  // منقولة عن المصدر المعتمد حرفيًّا (النص والترتيب الصحيح والتعليل) إلى محرك الموقع بلا React:
  // بلا حساب ولا مؤقت ولا تخزين ولا إرسال نتائج — تفاعل محلي فقط، بأزرار فعلية ونقل تركيز بعد كل خطوة.
  // الجولة الأولى «قصة البذرة» من الأصل المعتمد حرفيًّا؛ والجولة الثانية «يوم المطر» جولة أصلية جديدة (توجيه 96240713):
  // تنمي المهارة نفسها بأربع بطاقات بدل ثلاث وتدريبًا على كلمات الدلالة الزمنية («قبل», «بعد ساعة»).
  const STORY_ROUNDS = [{
    title: "رحلة في القصة", site: "الطلائع", skill: "ترتيب أحداث قصة • من ٦ إلى ١٠ سنوات",
    name: "قصة البذرة", prompt: "ما ترتيب الأحداث في قصة البذرة؟", hint: "ابحث عن العبارة التي توضح ما حدث قبل غيره.",
    cards: [{ text: "بعد أيامٍ ظهرت ورقةٌ خضراء فوق التراب.", icon: "leaf" }, { text: "وضعت مريمُ بذرةً في أصيصٍ وغطَّتها بالتراب.", icon: "seed" }, { text: "بعد أن غطَّت البذرةَ بالتراب، سَقَتْها بقليلٍ من الماء.", icon: "water" }],
    answer: [1, 2, 0],
    why: "أولًا غطّت مريم البذرة بالتراب. ثم جاء السقي؛ ودليل ذلك «بعد أن غطَّت البذرة». وأخيرًا ظهرت الورقة، لأن النص يقول «بعد أيامٍ»."
  }, {
    title: "رحلة في القصة", site: "الطلائع", skill: "ترتيب أحداث قصة • من ٦ إلى ١٠ سنوات",
    name: "قصة يوم المطر", prompt: "ما ترتيب الأحداث في قصة يوم المطر؟", hint: "ابحث عن كلمات تدل على الترتيب مثل «ثم» و«بعد» و«بعد ساعة».",
    cards: [{ text: "وبعد الرياحِ نزلت قطراتُ المطرِ الأولى على الأرضِ الجافةِ.", icon: "water" }, { text: "اجتمعتْ في السماءِ غيومٌ رماديةٌ كثيفةٌ.", icon: "cloud" }, { text: "وبعد ساعةٍ من بدءِ المطرِ أشرقتِ الشمسُ وظهر قوسُ قزحٍ في السماءِ.", icon: "sun" }, { text: "ثم هبّتْ رياحٌ باردةٌ تحملُ رائحةَ الغيثِ.", icon: "wind" }],
    answer: [1, 3, 0, 2],
    why: "أولًا اجتمعتِ الغيوم. ثم هبّتِ الرياح، ودليل ترتيبها كلمة «ثم». وبعد الرياح نزلت القطرات، ودليله «وبعد الرياح». وأخيرًا أشرقتِ الشمس وظهر قوسُ قزح، لأن النص يقول «وبعد ساعةٍ من بدءِ المطر»."
  }];
  const SGNUM = ["١", "٢", "٣", "٤"];
  const storyMark = kind => `<svg viewBox="0 0 40 40" width="30" height="30" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" class="sg-ic">${kind === "leaf" ? '<path d="M10 29c0-13 7-20 22-22 1 13-7 22-22 22Z"/><path d="m7 33 17-17"/>' : kind === "seed" ? '<path d="M8 22h24l-4 11H12zM20 21V11"/><ellipse cx="20" cy="9" rx="3" ry="2"/>' : kind === "cloud" ? '<path d="M11 30a6 6 0 0 1-1-12 9 9 0 0 1 17-2 6.5 6.5 0 0 1 4 14Z"/>' : kind === "wind" ? '<path d="M4 14h18a4 4 0 1 0-4-4M4 22h24a4 4 0 1 1-4 4M4 30h10"/>' : kind === "sun" ? '<circle cx="20" cy="20" r="7"/><path d="M20 6v4M20 30v4M6 20h4M30 20h4M10 10l3 3M27 27l3 3M30 10l-3 3M13 27l-3 3"/>' : '<path d="M20 6c5 8 10 13 10 19a10 10 0 0 1-20 0c0-6 5-11 10-19Z"/>'}</svg>`;
  function storyRound(ctx, ri) {
    const R = STORY_ROUNDS[ri || 0]; let picked = [], result = null, focusNext = null;
    const html = () => `<section class="game-round" aria-label="${esc(R.title)}">
      <p class="game-kicker">${esc(R.site)}${STORY_ROUNDS.length > 1 ? " • الجولة " + SGNUM[(ri || 0)] + " من " + SGNUM[STORY_ROUNDS.length - 1] : ""}</p><h2 class="talat">🌱 ${esc(R.title)}</h2>
      <p class="game-skill mut">${esc(R.skill)}</p>
      <p class="game-prompt"><b>${esc(R.prompt)}</b></p><p>${esc(R.hint)}</p>
      <p class="game-hint mut">انقر على البطاقات بالترتيب، أو تنقّل بـ Tab واختر بـ Enter أو مفتاح المسافة.</p>
      <div class="game-options sg-opts" role="group" aria-label="البطاقات المتاحة">${R.cards.map((c, i) => `<button class="game-choice sg-choice${picked.includes(i) ? " picked" : ""}" type="button" data-i="${i}" ${picked.includes(i) || result !== null ? "disabled" : ""}>${storyMark(c.icon)}<span>${esc(c.text)}</span>${picked.includes(i) ? '<span class="game-done sg-done" aria-hidden="true">✓</span>' : ""}</button>`).join("")}</div>
      <div class="game-order sg-order"><h3>ترتيبك</h3><ol>${R.cards.map((_, i) => `<li><span class="game-slot-num sg-num" aria-hidden="true">${SGNUM[i]}</span> <span>${picked[i] === undefined ? "لم تختر بعد" : esc(R.cards[picked[i]].text)}</span></li>`).join("")}</ol></div>
      <div class="game-actions row" style="justify-content:center;gap:8px"><button type="button" class="btn p sg-check" ${picked.length !== R.cards.length || result !== null ? "disabled" : ""}>تحقَّق</button><button type="button" class="btn sg-undo" ${!picked.length || result !== null ? "disabled" : ""}>تراجع خطوة</button></div>
      <p role="status" class="game-status mut">${picked.length === 0 ? "اختر البطاقة الأولى." : picked.length === R.cards.length ? "اكتمل الترتيب." : "اخترت " + SGNUM[picked.length - 1] + " من " + SGNUM[R.cards.length - 1] + "."}</p>
      ${result !== null ? `<div class="game-result sg-result${result ? "" : " no"}"><h3 class="sg-outcome" tabindex="-1">${result ? "أحسنت، ترتيبك صحيح." : "لنرَ الترتيب الصحيح."}</h3><ol>${R.answer.map(i => `<li>${esc(R.cards[i].text)}</li>`).join("")}</ol><p><strong>لماذا؟</strong> ${esc(R.why)}</p><p style="margin-bottom:0;display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn p sg-restart">ابدأ من جديد</button>${STORY_ROUNDS.length > 1 ? `<button type="button" class="btn sg-nextr">الجولة التالية: ${esc(STORY_ROUNDS[((ri || 0) + 1) % STORY_ROUNDS.length].name)}</button>` : ""}</p></div>` : ""}
      </section>`;
    function draw() {
      view(ctx.head(R.title, true) + html() + "</div>");
      const q0 = sel => document.querySelector(sel);
      document.querySelectorAll(".sg-choice").forEach(b => b.addEventListener("click", () => { const i = +b.dataset.i; if (result !== null || picked.includes(i)) return; picked.push(i); TSFX.tap && TSFX.tap(); focusNext = () => { const j = R.cards.findIndex((_, x) => !picked.includes(x)); return j === -1 ? q0(".sg-check") : document.querySelectorAll(".sg-choice")[j]; }; draw(); }));
      const un = q0(".sg-undo"); if (un) un.addEventListener("click", () => { if (!picked.length || result !== null) return; picked = picked.slice(0, -1); focusNext = () => { const j = R.cards.findIndex((_, x) => !picked.includes(x)); return j === -1 ? q0(".sg-check") : document.querySelectorAll(".sg-choice")[j]; }; draw(); });
      const ck = q0(".sg-check"); if (ck) ck.addEventListener("click", () => { if (picked.length !== R.cards.length || result !== null) return; result = picked.every((x, i) => x === R.answer[i]); if (result) { TSFX.chime && TSFX.chime(); } else { TSFX.soft && TSFX.soft(); } focusNext = () => q0(".sg-outcome"); draw(); });
      const rs = q0(".sg-restart"); if (rs) rs.addEventListener("click", () => { result = null; picked = []; focusNext = () => document.querySelectorAll(".sg-choice")[0]; draw(); });
      const nx = q0(".sg-nextr"); if (nx) nx.addEventListener("click", () => storyRound(ctx, ((ri || 0) + 1) % STORY_ROUNDS.length));
      if (focusNext) { const t = focusNext; focusNext = null; const el = t(); if (el) el.focus(); }
    }
    draw();
  }
  return { GAMES, has, run, font, streak: dayStreak };
})();
