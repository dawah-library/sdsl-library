/* المراجع في المكتبة كلها (ق-٦١، طلب المدير ٢٨ ديسمبر ٢٠٢٦):
   ١) كل رابط إلى موضع في كتاب يُكتب باسم الكتاب بالعربية وبرقم صفحة المطبوع وجزئه، لا بترتيب الصفحة عندنا ولا برمز الكتاب.
   ٢) وعند فتح المرجع يُظلَّل موضع الكلام المنقول في الصفحة ويُنتقل إليه.
   البيانات data/refpg من tools/ref-pages.py عند النشر. وإن غاب الترقيم بقي الرابط كما كُتب. */
const REFS = (() => {
  const S = {}, D = {}, lat = s => String(s).replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
  const sh = i => { let h = 0; for (const c of i) h = (h * 31 + c.charCodeAt(0)) % 65521; return h % 64; };
  const load = i => { const k = sh(i); return S[k] || (S[k] = fetch("data/refpg/" + k + ".json").then(r => { if (!r.ok) throw 0; return r.json(); }).then(j => { Object.assign(D, j); }).catch(() => { setTimeout(() => { delete S[k]; }, 20000); })); };
  /* {t الاسم، a المؤلف، v الجزء، p رقم المطبوع، raw وصف الموضع إن لم يكن رقمًا} */
  const at = (i, p) => { const e = D[i]; if (!e) return null; const o = { t: e[0], a: e[1], v: e[2] }; let r = null; for (let k = 3; k < e.length && e[k][0] <= p; k++) r = e[k]; if (r) { if (r.length === 3) { o.p = r[2] + p - r[0]; if (r[1]) o.v = r[1]; } else if (r[1]) o.raw = r[1]; } return o; };
  const href = a => { const m = /^(?:#|https?:\/\/[^/]+)?\/book\/([^/?#]+)\/(\d+)/.exec(a.getAttribute("href") || ""); return m && [decodeURIComponent(m[1]), +m[2]]; };
  /* صفحات تحكي موضع القارئ عندنا (التقدم والخطط) أو أدوات الإدارة: تبقى بترتيبها */
  const SKIP = ".rdring,.plan,.rbar2,.tocl,[data-nopg]", OFF = /^\/?(stats|paths|proof|account|hifz)\b/;
  function fix(a) {
    if (a.dataset.rf) return; const h = href(a); if (!h || a.closest(SKIP)) return; const o = at(h[0], h[1]); if (!o) return; a.dataset.rf = 1;
    const T = [], w = document.createTreeWalker(a, 4); while (w.nextNode()) T.push(w.currentNode); let done = false;
    const all = a.textContent, hasV = /(^|[\s،(•])ج\s*[\d٠-٩]/.test(all);
    T.forEach(n => { let s = n.nodeValue; const s0 = s; if (s.includes(h[0])) s = s.split(h[0]).join(o.t);
      if (o.p) s = s.replace(/(^|[^\u0621-\u064a])ص\s*([\d٠-٩]+)(?![\d٠-٩])/, (m, b, d) => { if (done || +lat(d) !== h[1]) return m; done = true; return b + (o.v && !hasV ? "ج" + toAr(o.v) + "، " : "") + "ص " + toAr(o.p); });
      if (s !== s0) n.nodeValue = s; });
    if (done && hasV && o.v) T.forEach(n => { const s = n.nodeValue.replace(/((?:^|[\s،(•])ج\s*)([\d٠-٩]+)/, (m, b, d) => +lat(d) === o.v ? m : b + toAr(o.v)); if (s !== n.nodeValue) n.nodeValue = s; });
  }
  /* رابط من المكتبة كُتب عنوانه حروفًا لاتينية: يُكتب اسم الكتاب أو المقال ومؤلفه */
  const URLT = /^(?:https?:\/\/)?(?:www\.)?dawahlibrary\.org\/\S*$/;
  function urls() { document.querySelectorAll('a[href*="/book/"]:not([data-rf])').forEach(a => { if (!URLT.test(a.textContent.trim())) return; const h = href(a), b = h && B(h[0]); if (!b) return; a.dataset.rf = 1; const u = (A(b.authorId) || {}).name || "", o = at(h[0], h[1]); a.textContent = "«" + (b.setTitle || b.title).replace(/ — .*$/, "") + "»" + (u && u !== "—" ? "، " + u : "") + (o && o.p ? (o.v ? "، ج" + toAr(o.v) : "") + "، ص " + toAr(o.p) : ""); }); }
  function scan() { urls(); if (OFF.test(location.pathname)) return; const need = new Set(); document.querySelectorAll('a[href*="/book/"]:not([data-rf])').forEach(a => { const h = href(a); if (!h || URLT.test(a.textContent.trim()) && !B(h[0]) || !/ص\s*[\d٠-٩]/.test(a.textContent) && !a.textContent.includes(h[0])) return; if (D[h[0]]) fix(a); else if (!S[sh(h[0])]) need.add(h[0]); }); need.forEach(i => load(i).then(tick)); }
  let t = 0; const tick = () => { if (!t) t = requestAnimationFrame(() => { t = 0; scan(); if (cur) land(); }); };
  new MutationObserver(tick).observe(document.body, { childList: true, subtree: true }); tick();
  { let k = 0; const w = setInterval(() => { urls(); if (++k > 15 || lib.books.some(b => b.type === "article")) clearInterval(w); }, 1200); }  // المقالات يصل فهرسها متأخرًا

  /* ---- موضع النقل ---- */
  const STOP = new Set("في من على الى عن ان انه انها هذا هذه ذلك تلك التي الذي الذين ما لا لم لن قد كان كانت يكون وهو وهي هو هي ثم او اذا كل بعض غير بين عند مع فيه فيها به بها له لها منه منها عليه عليها قال وقال يقول الحديث حديث النبي رسول الله صلي وسلم عليه رضي عنه عنها تعالي اي كما حيث لان بان وان فان".split(" "));
  const st = w => { w = norm(w).replace(/[^\u0621-\u064a]/g, ""); if (STOP.has(w)) return ""; w = w.replace(/^[وف](?=.{3})/, "").replace(/^(?:بال|كال|لل|ال)(?=.{3})/, "").replace(/^[بل](?=.{4})/, "").replace(/(?:ها|هم|هما|ات|ون|ين|ان|يه|ه|ي)$/, m => w.length - m.length >= 3 ? "" : m); return w.length > 2 && !STOP.has(w) ? w : ""; };
  const K = "sdsl:refq", clean = el => { const c = el.cloneNode(true); c.querySelectorAll(".cit,.srcn,a.cite,button,summary").forEach(x => x.remove()); return c.textContent.replace(/\s+/g, " ").trim(); };
  const BL = "li,p,dd,blockquote,td,dl>div";
  /* الكلام المعزوّ: ما قبل علامة العزو إلى العزو الذي قبله، ومعه الفقرة كلها احتياطًا */
  function claim(m) { const b = m.closest(BL); if (!b) return []; const r = document.createRange(); r.setStart(b, 0); r.setEndBefore(m.closest(".cit") || m); const f = document.createElement("div"); f.append(r.cloneContents());
    const L = f.querySelectorAll(".cit,.srcn,a.cite"), k = L[L.length - 1]; let q = ""; if (k) { const z = document.createRange(); z.setStartAfter(k); z.setEnd(f, f.childNodes.length); const g = document.createElement("div"); g.append(z.cloneContents()); q = clean(g); } const a = clean(b); return (q.split(" ").length >= 6 ? [q, a] : [a]).map(x => x.slice(0, 900)); }
  document.addEventListener("click", e => {
    const a = e.target.closest && e.target.closest('a[href*="/book/"]'); if (!a || /[?&]h=/.test(a.getAttribute("href"))) return; const h = href(a); if (!h) return; let q = [];
    const li = a.closest(".azr"), pop = a.closest(".cpop"), nq = (a.closest(".azr,.azp,.shb-ms") || document.createElement("i")).querySelector(".azq");  // لفظ المنقول إن حُفظ مع العزو فهو أدق من ألفاظ الفقرة
    if (nq) q.push([nq.textContent.slice(0, 900)]); else if (li) document.querySelectorAll('[data-az~="' + CSS.escape(li.id) + '"]').forEach(m => q.push(claim(m)));
    else if (pop) { const x = typeof CPOP !== "undefined" && CPOP.src; if (x) q = [claim(x)]; } else if (a.matches(".cite")) q = [claim(a)];
    q = q.filter(x => x.length && x[0].split(" ").length >= 4); try { q.length ? sessionStorage.setItem(K, JSON.stringify({ i: h[0], p: h[1], q: q.slice(0, 8) })) : sessionStorage.removeItem(K); } catch (x) {}
  }, true);
  /* أكثف نافذة في الصفحة بألفاظ الكلام المعزوّ، موزونةً بندرتها */
  function best(W, q) { const Q = new Set(q.split(" ").map(st).filter(Boolean)); if (Q.size < 3) return null; const fr = {}; W.forEach(w => { if (w) fr[w] = (fr[w] || 0) + 1; }); const wt = w => 1 / Math.sqrt(fr[w]);
    const H = []; W.forEach((w, i) => { if (Q.has(w)) H.push(i); }); let B = null; for (let x = 0; x < H.length; x++) { const seen = new Set(); let s = 0; for (let y = x; y < H.length && H[y] - H[x] < 45; y++) { const w = W[H[y]]; if (!seen.has(w)) { seen.add(w); s += wt(w); const v = s / Math.sqrt(12 + H[y] - H[x]); if (!B || v > B.v) B = { v, a: H[x], z: H[y], n: seen.size }; } } }
    return B && B.n >= 3 && B.n / Math.min(Q.size, 14) >= .28 ? B : null; }
  let cur = null;  // المرجع المفتوح الآن: تُعاد كتابة الصفحة بعد وصول التشكيل، فيُعاد التظليل
  function land(tr) {
    let r = null; try { r = JSON.parse(sessionStorage.getItem(K) || "null"); } catch (x) {} if (r) cur = Object.assign(r, { at: Date.now() }); else r = cur; if (!r) return;
    const h = href({ getAttribute: () => location.pathname }); if (!h || h[0] !== r.i || h[1] !== r.p) { cur = null; return; } const rd = document.querySelector('.rd[data-id="' + CSS.escape(r.i) + '"][data-p="' + r.p + '"]');
    if (!rd) { if ((tr || 0) < 40) setTimeout(() => land((tr || 0) + 1), 250); return; } const E = [...rd.querySelectorAll(".w")]; if (!E.length || E[0].dataset.rfd) return; E[0].dataset.rfd = 1;
    const W = E.map(x => st(x.textContent)); let f = null;
    r.q.forEach(c => { let b = null; for (const x of c) if ((b = best(W, x))) break; if (!b) return; let { a, z } = b; const P = E[a].closest("p"), end = i => /[.؟!؛:]$/.test(E[i].textContent.trim());
      while (a > 0 && E[a - 1].closest("p") === P && !end(a - 1) && b.a - a < 14) a--; const Z = E[z].closest("p"); while (z < E.length - 1 && !end(z) && E[z + 1].closest("p") === Z && z - b.z < 14) z++;
      for (let i = a; i <= z; i++) E[i].classList.add("rfh"); if (f === null || a < f) f = a; });
    rd.parentElement.querySelectorAll(".rfn").forEach(x => x.remove()); const n = document.createElement("p"); n.className = "note rfn"; n.setAttribute("role", "status"); n.textContent = f !== null ? "موضع الكلام المعزوّ مظلَّل في هذه الصفحة." : "هذه هي الصفحة المعزوّ إليها، والكلام المنقول مستفاد منها بمعناه، فلم يُحدَّد له سطر بعينه.";
    rd.parentElement.insertBefore(n, rd); const go = () => { if (f !== null) { const d = E[f].closest(".fns.fold"); if (d) d.classList.remove("fold"); E[f].scrollIntoView({ block: "center" }); } else n.scrollIntoView({ block: "center" }); }; if (Date.now() - r.at < 6000) setTimeout(go, 200); sessionStorage.removeItem(K);
  }
  document.head.insertAdjacentHTML("beforeend", "<style>.rd .w.rfh{background:color-mix(in srgb,var(--gold) 28%,transparent)}</style>");
  return { load, at, land, scan, best, st };
})();
if (document.querySelector(".rd[data-id]")) REFS.land();
/* «جديد المكتبة في هذا الموضوع» أسفل مواد الأقسام (ق-٧١): البيانات data/jadid/<قسم>.json من tools/jadid-link.py بلا نموذج — docs/ithra-daim.md */
const JADID = (() => {
  const C = {}, T = { f: "فتوى", a: "مقال", s: "بيان", b: "كتاب", o: "كتاب دعوي" };
  const get = s => C[s] || (C[s] = fetch("data/jadid/" + s + ".json").then(r => r.ok ? r.json() : null).catch(() => null));
  const html = L => (L || []).length ? `<section class="card mwlinks"><h3>جديد المكتبة في هذا الموضوع</h3><p class="mut">أُضيف حديثًا لمشايخ الدعوة، ويُربط بالموضوع آليًّا من عنوانه.</p><ul class="mwlist">${L.map(x => `<li><span class="tag">${T[x.s] || "مصدر"}</span> <a href="#/book/${esc(x.b)}/${x.p || 1}">${x.h ? "«" + esc(x.h) + "» من " : ""}«${esc(x.t)}»${x.a ? " — " + esc(x.a) : ""}</a></li>`).join("")}</ul></section>` : "";
  /* الزيادات المصوغة لكل قسم من الجديد (ق-٩٤، tools/ithra-write.py): مراجَعة، وكل واحدة بمصدرها */
  const add = L => (L || []).length ? `<section class="card mwlinks jadadd" data-azbox><h3>زيادات من كتب المشايخ</h3>${L.map(x => `<h4>${esc(x.h)}</h4><p>${esc(x.x)} ${citeBox(`<a class="cite" href="#/book/${esc(x.b)}/${x.p || 1}">(${esc(x.t)}${x.a ? "، " + esc(x.a) : ""})</a>`)}</p>`).join("")}</section>` : "";
  /* موضع يُملأ بعد العرض: لا يؤخر الصفحة، ويبقى مخفيًّا إن لم يكن جديد */
  let n = 0; const slot = (sec, id) => { const k = "jad" + (++n); Promise.all([get("add/" + sec), get(sec)]).then(([w, j]) => { const h = add(w && w.m && w.m[id]) + html(j && j.m && j.m[id]); if (!h) return; let c = 0; (function put() { const el = document.getElementById(k); if (el) { el.innerHTML = h; el.hidden = false; } else if (++c < 40) setTimeout(put, 100); })(); }); return `<div id="${k}" hidden></div>`; };
  return { slot };
})();
