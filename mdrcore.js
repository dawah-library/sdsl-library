/* محرك مجلس المدارسة (طلب المدير ١ يناير ٢٠٢٧، docs/madarasa.md): يعمل في المتصفح بلا نموذج ولا حصة.
   ١) lessons: يحوّل فهرس الكتاب الخام إلى دروس متقاربة الطول، ولا يجعل «فصل» أو «حكاية» أو «١ -» درسًا.
   ٢) exercises: تمارين من نص الكتاب نفسه، وجواب كل سؤال بلفظه في صفحته؛ ولا يُمس فيها نص آية ولا حديث.
   ٣) terms وbest: كلمات المسألة التي تميزها في كتابها، وأحسن موضع لها في المرجع.
   الفحص: tools/test-madarasa.js */
const MDRC = (() => {
  const bareTash = s => String(s || "").replace(/[\u0610-\u061a\u064b-\u065f\u0670\u0640]/g, "");
  const nrm = t => bareTash(t).replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/[^ء-ي\s]/g, " ").replace(/\s+/g, " ").trim();
  const bare = w => w.replace(/^(و|ف)(?=ال)/, "").replace(/^(وال|فال|بال|كال|لل|ال)(?=..)/, "");
  const wc = t => (String(t || "").match(/[ء-ي\u064b-\u0652]{2,}/g) || []).length;
  const body = t => String(t || "").split(/^\s*_{3,}\s*$/m)[0];
  const plain = s => String(s || "").replace(/<[^>]+>/g, " ").replace(/^(#{1,6} |%% |@@ |<< |:: )/gm, "").replace(/\*\*/g, "").replace(/[ \t]+/g, " ").trim();
  const GEN = new Set(("كتاب باب ابواب فصل فصول مقدمه تمهيد مدخل خاتمه مبحث مطلب فرع مساله مسائل قسم جزء تابع تتمه حكايه حكايات موعظه فائده فوائد تنبيه تنبيهات قاعده لطيفه قصه " +
    "اول ثاني ثالث رابع خامس سادس سابع ثامن تاسع عاشر اولي ثانيه ثالثه رابعه خامسه سادسه سابعه ثامنه تاسعه عاشره عشر عشره عشرون ثلاثون اربعون خمسون ستون سبعون عشرين ثلاثين اربعين خمسين ستين سبعين " +
    "احكام حكم تعريف تعريفه معني بيان ذكر انواع اقسام شروط اركان ما في من عن علي الي هل هو هي هذا هذه التي الذي الذين ذلك وما فيه بها به له لها او ثم اذا ان انه وان كان غير بين بعد قبل مع كل لا يا قول قوله وقوله شرح حديث جاء ورد اخري اخر ايضا").split(" "));
  const words = t => nrm(t).split(" ").filter(w => w.length > 1);
  const content = t => [...new Set(words(t).map(bare).filter(w => w.length > 1 && !GEN.has(w) && !GEN.has(w.replace(/^[وف]/, ""))))];
  const clean = t => String(t || "").replace(/^#+\s*/, "").replace(/^[\s\[(]+|[\s\])]+$/g, "").replace(/^[\d٠-٩]+\s*[-–.)]\s*/, "").replace(/\s+/g, " ").replace(/[:：؛،.\s]+$/, "").trim();
  const FRONT = /^(مقدمه (الناشر|الطبعه|المحقق|التحقيق)|(ال)?فهرس|فهارس|المحتويات|محتويات|المراجع|المصادر|ثبت المراجع|تقديم|تقريظ|بيانات الكتاب|الموضوع الصفحه|(دار|مكتبه|مؤسسه) (\S+ ?){1,3}$)/;
  const rank = x => { const t = nrm(x.t), up = x.l == null || +x.l <= 1 ? 1 : 0; return /^(ال)?(كتاب|قسم|جزء) /.test(t) ? 4 + up : /^(ال)?(باب|ابواب) ?/.test(t) ? 3 + up : /^(ال)?(فصل|مبحث) ?./.test(t) ? 2 + up : 1 + up; };

  /* مداخل الفهرس بعد تنقيتها؛ g: عنوان عام لا يصلح وحده اسم درس (بلا كلمة مميزة، أو مكرر في الكتاب) */
  const EM = new WeakMap(), DM = new WeakMap(), K0 = {};
  function entries(b) { const key = b.toc || K0; let e = EM.get(key); if (!e) EM.set(key, e = entries0(b)); return e; }
  /* عدد العناوين التي ترد فيها كل كلمة من كلمات الكتاب */
  function docf(b) { const key = b.toc || K0; let D = DM.get(key); if (!D) { D = new Map(); entries(b).forEach(x => content(x.t).forEach(w => D.set(w, (D.get(w) || 0) + 1))); DM.set(key, D); } return D; }
  function entries0(b) {
    const n = (b.pages || []).length || b.n || 1, C = {}, raw = (b.toc || []).map(x => Array.isArray(x) ? { t: x[0], p: x[1] } : x).filter(x => x && x.t && +x.p > 0 && +x.p <= n && !/^\s*\[?\s*ص\s*[:：]/.test(x.t))
      .map((x, i) => ({ t: clean(x.t), o: String(x.t), p: +x.p, l: x.l, i })).filter(x => nrm(x.t).length > 1).sort((a, c) => a.p - c.p || a.i - c.i);
    raw.forEach(x => { const k = nrm(x.t); C[k] = (C[k] || 0) + 1; });
    return raw.map(x => ({ t: x.t, o: x.o, p: x.p, r: rank(x), g: !content(x.t).length || C[nrm(x.t)] > 2, f: FRONT.test(nrm(x.t)) }));
  }
  /* موضع سطر العنوان في صفحته: -1 إن لم يُعرف. والمطابقة بالحروف وحدها */
  const sq = s => nrm(s).replace(/ /g, "");
  function headAt(page, t) { const k = sq(t); if (k.length < 3) return -1; const L = String(page || "").split("\n"); let at = 0;
    for (const l of L) { const s = sq(clean(l)); if (s && (s === k || (k.length > 7 && s.startsWith(k) && s.length < k.length + 30) || (/^#/.test(l) && s.length > 7 && k.startsWith(s)))) return at; at += l.length + 1; } return -1; }
  const top = (page, at) => at >= 0 && wc(plain(String(page).slice(0, at))) < 12;

  const ar = n => String(n).replace(/\d/g, d => "٠١٢٣٤٥٦٧٨٩"[d]);
  const SIZES = { s: 900, m: 1800, l: 3200 };
  function lessons(b, size) {
    const P = b.pages || [], n = P.length, W = SIZES[size] || SIZES.m; if (!n) return [];
    const pw = P.map(x => wc(body(x))), sum = (a, z) => { let s = 0; for (let i = a; i <= z && i <= n; i++) s += pw[i - 1] || 0; return s; }, E = entries(b), cuts = [];
    /* مواضع القطع الممكنة: صفحة فيها عنوان مميز؛ وعند تعدد العناوين في الصفحة يُؤخذ أعلاها رتبة */
    E.filter(x => !x.g).forEach(x => { const c = cuts[cuts.length - 1]; if (c && c.p === x.p) { if (x.r > c.r) { c.r = x.r; c.x = x; } } else cuts.push({ p: x.p, r: x.r, x }); });
    const seg = []; if (!cuts.length || cuts[0].p > 1) seg.push({ p: 1, r: 9, x: null }); seg.push(...cuts);
    const out = []; let cur = null;
    seg.forEach((c, i) => {
      const end = seg[i + 1] ? seg[i + 1].p - 1 : n, w = sum(c.p, end);
      const big = cur && c.r >= 4 && cur.w > W * .3, full = cur && (cur.w >= W * .85 || (cur.w >= W * .5 && (c.r >= 3 || cur.w + w > W * 1.4)));
      if (!cur || big || full) { cur = { p: c.p, e: end, w, x: c.x }; out.push(cur); } else { cur.e = end; cur.w += w; if (!cur.x) cur.x = c.x; }
    });
    /* ما قبل أول عنوان إن كان غلافًا وفهرسًا لا يُجعل درسًا؛ والأخير القصير يلحق بما قبله؛ والطويل يُقسم أجزاء */
    if (out.length > 1 && !E.some(x => x.p < out[1].p && !x.g && !x.f) && out[0].w < W) out.shift();
    while (out.length > 1 && out[out.length - 1].x && out[out.length - 1].x.f) out.pop();
    if (out.length > 1 && out[out.length - 1].w < W * .25) { const z = out.pop(), y = out[out.length - 1]; y.e = z.e; y.w += z.w; }
    const L = [];
    out.forEach(o => { const k = Math.min(Math.round(o.w / W), o.e - o.p + 1); if (k < 2 || o.w < W * 1.55) return L.push({ p: o.p, q: o.e, w: o.w, x: o.x });
      let a = o.p, acc = 0, d = 1; const st = L.length; for (let p = o.p; p <= o.e; p++) { acc += pw[p - 1]; if ((acc >= o.w * d / k && d < k) || p === o.e) { L.push({ p: a, q: p, w: sum(a, p), x: o.x, part: d, of: k }); a = p + 1; d++; } }
      const got = L.length - st; for (let i = st; i < L.length; i++) L[i].of = got; });
    return L.map((o, i) => { const nx = L[i + 1], f = o.x, subs = E.filter(x => x.p >= o.p && x.p <= o.q && !x.g && !x.f), U = []; subs.forEach(x => { if (!U.some(y => nrm(y.t) === nrm(x.t))) U.push({ t: x.t, p: x.p }); });
      /* عنوان الدرس التالي ليس في رأس صفحته: تمام هذا الدرس في أول تلك الصفحة */
      let q2 = 0; if (nx && !nx.part && nx.x && nx.p === o.q + 1) { const at = headAt(P[nx.p - 1], nx.x.o); if (at > 0 && !top(P[nx.p - 1], at)) q2 = nx.p; }
      let t = f && !f.f ? f.t : ""; if (!t) { const s0 = U[0]; t = s0 ? s0.t : ""; }
      /* المقدمة إذا جمع الدرس معها أول كتاب أو باب يُذكران معًا */
      if (i === 0 && /^(ال)?مقدم/.test(nrm(t))) { const k = subs.find(x => x.r >= 3 && x.t !== t); if (k) t += "، و" + k.t; }
      if (o.part > 1 && U[0] && U[0].p >= o.p) t = U[0].t; else if (o.part > 1) t += " (تتمة " + ar(o.part - 1) + ")";
      if (!t) t = o.p === o.q ? "صفحة " + ar(o.p) : "الصفحات " + ar(o.p) + "–" + ar(o.q);
      return { t, p: o.p, q: o.q, q2, w: o.w, subs: U }; });
  }
  /* نص الدرس صفحةً صفحة، يبدأ من عنوانه وينتهي عند عنوان ما بعده */
  function slice(b, L, i) {
    const c = L[i], P = b.pages || [], out = [], E = entries(b), find = (p, t) => { const e = E.find(x => x.p === p && x.t === t); return headAt(P[p - 1], e ? e.o : t); };
    for (let p = c.p; p <= c.q; p++) out.push({ p, t: String(P[p - 1] || "") });
    if (out.length && i > 0 && L[i - 1].q2 === c.p) { const at = find(c.p, c.t); if (at > 0) out[0].t = out[0].t.slice(at); }
    if (c.q2 && L[i + 1]) { const at = find(c.q2, L[i + 1].t); if (at > 0) out.push({ p: c.q2, t: P[c.q2 - 1].slice(0, at) }); }
    return out;
  }
  const mins = w => Math.max(5, Math.round(w / 110 / 5) * 5);

  /* ———— التمارين ———— */
  const rng = s => { let x = 2166136261; for (const c of String(s)) { x ^= c.charCodeAt(0); x = Math.imul(x, 16777619); } return () => { x = Math.imul(x ^ (x >>> 15), 2246822507); x = Math.imul(x ^ (x >>> 13), 3266489909); x ^= x >>> 16; return (x >>> 0) / 4294967296; }; };
  const shuf = (a, r) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const SETS = [["واجب", "مستحب", "مباح", "مكروه", "محرم"], ["واجبة", "مستحبة", "مباحة", "مكروهة", "محرمة"], ["يجب", "يستحب", "يجوز", "يكره", "يحرم"], ["ثلاثة", "أربعة", "خمسة", "ستة", "سبعة", "ثمانية", "تسعة", "عشرة"]];
  /* لا يُسأل عن لفظ في آية أو حديث أو أثر، ولا تُعرض فيه بدائل */
  const NASS = /[﴿﴾{}«»"“”ﷺ]|صلي الله|قال تعالي|قوله تعالي|قال الله|يقول الله|عز وجل|رواه|اخرجه|رضي الله|الايه|رسول الله|النبي|مرفوعا|حديث/;
  const W1 = t => bareTash(t).replace(/[^ء-يآأإؤئةى]/g, "");
  function sentences(pg, cut) { const o = []; pg.forEach(x => body(x.t).split("\n").filter(l => l.trim() && !/^\s*(#|\|)/.test(l)).forEach(l => plain(l).replace(/\s*\(\s*[\d٠-٩]+\s*\)/g, "").split(/(?<=[.؟!؛])\s+/).forEach(s => { s = s.trim(); const n = s.split(/\s+/).length; if (n >= 8 && n <= 40) o.push({ p: x.p, s }); else if (cut && n > 40) o.push({ p: x.p, s: s.split(/\s+/).slice(0, 34).join(" ") + "…" }); }))); return o; }
  const isNass = s => NASS.test(s) || NASS.test(nrm(s));
  function cloze(pg, li, r) { const o = [], seen = new Set();
    sentences(pg).forEach(({ p, s }) => { if (isNass(s) || FRAG.test(nrm(s))) return; const tk = s.split(/\s+/), hit = []; tk.forEach((w, i) => SETS.forEach((S_, k) => { if (S_.includes(W1(w))) hit.push([i, k]); })); if (hit.length !== 1 || hit[0][0] === 0) return;
      const [i, k] = hit[0], a = W1(tk[i]), key = nrm(s); if (seen.has(key)) return; seen.add(key);
      if (k === 3 && /^(مائة|مئة|آلاف|عشر)/.test(W1(tk[i + 1] || ""))) return;
      const ds = k === 3 ? shuf(SETS[3].filter(x => x !== a), r).slice(0, 3) : shuf(SETS[k].filter(x => x !== a), r).slice(0, 3), q = tk.slice(); q[i] = "______" + (/[،؛:.]$/.test(tk[i]) ? tk[i].slice(-1) : "");
      o.push({ k: "c", li, p, q: q.join(" "), o: shuf([a, ...ds], r), a, full: s }); });
    return o; }
  /* «تحت أي مسألة ورد هذا الكلام؟»: من كلام يُقطع بموضعه: بين عنوان وعنوان في الصفحة، أو صفحات لا عنوان فيها غيره.
     والنص يُعرض بلفظه كاملًا بلا تغيير، فلا بأس أن يكون حديثًا */
  const FRAG = /^(احدا|قالوا|وهو |وهي |وبه قال|وانكر|قلت|قال ?$|انتهي|فان |وان |ثم |او |ولانه|لانه)/;
  function under(b, pg, c, li, T, r) { const o = []; if (T.length < 4) return o;
    c.subs.forEach((x, k) => { const nx = c.subs[k + 1], end = nx ? nx.p - 1 : c.q, parts = [], P = pg.find(y => y.p === x.p), lone = c.subs.filter(y => y.p === x.p).every(y => P && headAt(P.t, y.t) >= 0);
      if (P && lone) { let t = P.t.slice(headAt(P.t, x.t)); t = t.slice(t.indexOf("\n") + 1 || t.length); if (nx && nx.p === x.p) { const z = headAt(t, nx.t); t = z > 0 ? t.slice(0, z) : ""; } parts.push({ p: x.p, t }); }
      for (let p = x.p + 1; p <= end; p++) { const y = pg.find(v => v.p === p); if (y) parts.push(y); }
      const ks = terms(b, x.t), all = ks.length, S_ = sentences(parts, 1).filter(y => { const n = y.s.split(/\s+/).length, N = spaced(y.s); return n >= 12 && !FRAG.test(nrm(y.s)) && !/[؛،:]$/.test(y.s) && !/فصل ?:/.test(y.s) && (nrm(y.s).match(/اخبرنا|حدثنا|انبانا/g) || []).length < 2 && (!all || ks.filter(w => has(N, w)).length < all); });
      /* لا يكون البديل عنوانًا أعلى يشمل هذا الموضع، ولا عنوانًا ملاصقًا له، فيصح جوابان */
      const E = entries(b), at = E.findIndex(y => y.t === x.t && y.p === x.p), bad = new Set(); let R_ = at >= 0 ? E[at].r : 9;
      for (let j = at - 1, m = 0; j >= 0; j--) { if (E[j].r > R_) { bad.add(E[j].t); R_ = E[j].r; } if (E[j].p >= x.p - 1 && m++ < 3) bad.add(E[j].t); } if (at >= 0) for (let j = at + 1; j < E.length && E[j].p <= end + 1; j++) bad.add(E[j].t);
      shuf(S_, r).slice(0, 3).forEach(s => { const d = shuf(T.filter(t2 => t2 !== x.t && !bad.has(t2) && !terms(b, t2).some(w => ks.includes(w))), r).slice(0, 3); if (d.length === 3) o.push({ k: "u", li, p: s.p, q: s.s, o: shuf([x.t, ...d], r), a: x.t }); }); });
    return o; }
  /* من بنك اختبار الكتاب (data/quizzes) ما يقع في صفحات الدرس */
  function banked(qs, c, li) { return (qs || []).filter(x => x && x.ok !== false && +x.p >= c.p && +x.p <= c.q && (x.type === "mcq" || x.type === "tf")).map(x => ({ k: "b", li, p: +x.p, q: x.q, o: x.type === "tf" ? ["صواب", "خطأ"] : x.opts.slice(), a: x.type === "tf" ? (/خط|^ف|false/.test(String(x.a)) ? "خطأ" : "صواب") : x.a, e: x.e || "" })).filter(x => x.o.includes(x.a)); }
  function exercises(b, L, idx, n, seed, qs) {
    const r = rng((b.id || "") + ":" + idx.join(",") + ":" + (seed || 0)), near = k => [...new Set(L.slice(Math.max(0, idx[0] - k), idx[idx.length - 1] + 1 + k).flatMap(c => c.subs.map(x => x.t)).filter(t => t.length < 70))];
    let T = near(1); for (let k = 2; T.length < 7 && k < L.length + 2; k += 2) T = near(k);
    const pools = idx.map(i => { const pg = slice(b, L, i); return [shuf(banked(qs, L[i], i), r), shuf(cloze(pg, i, r), r), shuf(under(b, pg, L[i], i, T, r), r)]; });
    const out = [], used = new Set(); let g = 0;
    /* سؤال من كل درس بالتناوب، والمحرر في البنك أولًا ثم نوع بعد نوع */
    while (out.length < n && pools.some(x => x.some(y => y.length)) && g++ < 400) { const x = pools[(g - 1) % pools.length]; const y = x[0].length ? x[0] : out.length % 2 ? (x[1].length ? x[1] : x[2]) : (x[2].length ? x[2] : x[1]); const z = y.shift(); const uk = z && z.p + nrm(z.full || z.q).slice(0, 40); if (z && !used.has(uk)) { used.add(uk); out.push(z); } }
    return out.sort((a, c) => a.li - c.li);
  }
  /* نقاط التوقف للتمرين: بعد كل N درسًا، أو عند آخر كل باب كبير (every = "b") */
  function units(b, L, every) {
    const U = []; if (every === "b") { const E = entries(b), mx = E.filter(x => !x.g && x.r >= 3).map(x => x.p); let st = 0; L.forEach((c, i) => { const nx = L[i + 1]; if (!nx || (i + 1 - st >= 2 && mx.includes(nx.p)) || i + 1 - st >= 6) { U.push([st, i]); st = i + 1; } }); }
    else { const k = Math.max(1, +every || 3); for (let i = 0; i < L.length; i += k) U.push([i, Math.min(L.length - 1, i + k - 1)]); }
    if (U.length > 1 && every !== 1 && +every !== 1 && U[U.length - 1][0] === U[U.length - 1][1]) { const z = U.pop(); U[U.length - 1][1] = z[1]; }
    return U.map(([a, z]) => ({ a, z }));
  }

  /* ———— المراجع ———— */
  /* كلمات المسألة المميزة: تسقط منها الكلمة التي تتكرر في عناوين الكتاب (كـ«الكبيرة» في كتاب الكبائر) */
  function terms(b, t) { const D = docf(b), lim = Math.max(4, entries(b).length * .12), c = content(t), k = c.filter(w => (D.get(w) || 0) <= lim); return (k.length ? k : c).slice(0, 4); }
  const has = (N, w) => N.includes(" " + w + " ") || N.includes(" و" + w + " ");
  const spaced = t => " " + words(t).map(w => { const x = bare(w); return x; }).join(" ") + " ";
  /* أحسن موضع في الصفحة. skip: نص الدرس نفسه، فلا يُكرَّر على الدارس ما قرأه (كالمتن داخل شرحه). null إن لم تجتمع كلمات المسألة */
  function best(page, ks, skip) {
    if (!ks.length) return null; const S_ = plain(body(page).replace(/^#.*$/gm, "")).replace(/\s*\n\s*/g, " ").split(/(?<=[.؟!؛])\s+/).filter(s => s.trim() && !(skip && nrm(s).length > 25 && skip.includes(nrm(s).slice(0, 60))));
    const N = S_.map(spaced), need = ks.length >= 3 ? 2 : ks.length; let b = -1, bs = 0;
    const score = i => { const w = (N[i] || "") + (N[i + 1] || "") + (N[i + 2] || ""), c = ks.filter(k => has(w, k)).length; return c < need ? 0 : c * 2 + ks.filter(k => has(N[i], k)).length + ks.reduce((a, k) => a + Math.min(2, w.split(" " + k + " ").length - 1), 0) * .4; };
    for (let i = 0; i < S_.length; i++) { const s = score(i); if (s > bs) { bs = s; b = i; } } if (b < 0) return null;
    const hd = (String(page).match(/^#+ .*$/gm) || []).some(l => { const h = spaced(l); return ks.filter(k => has(h, k)).length >= need; }); let o = ""; for (let i = b; i < S_.length && o.length < 380; i++) o += (o ? " " : "") + S_[i];
    return o.length < 50 ? null : { t: o.length > 600 ? o.slice(0, 580).replace(/\s\S*$/, "") + "…" : o, s: bs * (hd ? 1.8 : 1), h: hd };
  }
  const addDays = (ms, n) => ms + n * 864e5, GAP = [1, 3, 7];
  /* موعد الدرس k (من ٠) بأيام الأسبوع المختارة */
  function dateOf(start, wd, k) { const w = wd && wd.length ? wd : [0, 1, 2, 3, 4, 5, 6]; let d = new Date(start), n = -1; for (let i = 0; i < 4000; i++) { if (w.includes(d.getDay()) && ++n === k) return d; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1); } return d; }
  return { lessons, slice, units, exercises, terms, best, mins, nrm, content, entries, dateOf, shuf, rng, body, plain, isNass, GAP, addDays, headAt, clean };
})();
if (typeof module !== "undefined") module.exports = MDRC;
