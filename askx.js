/* المساعد العلمي (الإصدار الجديد): البحث يجري في متصفح القارئ على فهرس المكتبة المقلوب (data/sx، يُبنى عند النشر)،
   والخادم (api/ask) وسيط خفيف يمرّر المحادثة إلى Gemini ويعيد نصه أو طلبات أدواته جولةً جولة.
   فلا يُحمَّل في الخادم شيء من نصوص المكتبة، ويعمل المساعد مجانًا على الاستضافة المجانية،
   ويشمل البحث كتب المكتبة كلها بمجلداتها والمقالات والفتاوى، مع الإحالة إلى الكتاب والصفحة. */
const SX = (() => {
  let DOCS = null; const SH = new Map();
  const crc = s => { let c, t = SX._t || (SX._t = (() => { const a = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; a[n] = c >>> 0; } return a; })()); c = 0xFFFFFFFF; for (const b of new TextEncoder().encode(s)) c = t[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  async function docs() { if (DOCS !== null) return DOCS; try { const r = await fetch("data/sx/_docs.json"); DOCS = r.ok ? await r.json() : false; } catch (e) { DOCS = false; } return DOCS; }
  async function shard(t) { const n = crc(t) % (DOCS.shards || 2048); if (!SH.has(n)) SH.set(n, fetch("data/sx/" + n + ".json").then(r => r.ok ? r.json() : {}).catch(() => ({}))); return (await SH.get(n))[t]; }
  const P3 = /^[وفبلك](?=...)/, FORMW = new Set(["ادلته", "ادلتها", "ادلتهم", "دليله", "دليلها", "دليلهم", "حكمه", "حكمها", "اريد", "اقرا"]);
  // مرشحات الصفحات من الفهرس ثم الترتيب الدقيق ومقتطفات النص بمحرك search.js على الكتب المرشحة وحدها
  async function search(q, o = {}) {
    const D = await docs(); if (!D) return null;
    let ts = SS.terms(q); if (!ts.length) return [];
    const tq = ts.filter(t => !FORMW.has(t)); if (tq.length) ts = tq;  // «وما أدلته؟» من صيغة السؤال لا من موضوعه، وندرتها كانت تجر نتائج بعيدة
    const ok = id => { const b = B(id); return b && !b.hidden && !b.demo && (!o.col || String(o.col).split(",").includes(bc(b))) && (!o.bookId || b.id === o.bookId) && (!o.authorId || b.authorId === o.authorId) && (!o.type || (o.type === "article") === isArt(b)); };
    const N = D.n || 1, score = new Map(), W = new Map(); let idfAll = 0;
    await Promise.all(ts.map(async (t, j) => {
      let e = await shard(t); if (!e || !e[1]) e = P3.test(t) ? await shard(t.replace(P3, "")) : null; if (!e || !e[1]) return;  // الكلمة الشائعة جدًّا لها قائمة كاملة فقط (للبحث الشامل) فلا تدخل ترتيب المساعد
      const idf = Math.log(1 + (N + 1) / (e[0] + .5)); idfAll += idf; W.set(t, idf);
      e[1].split(" ").forEach(x => { const [k, p, f] = x.split("."), id = D.k[k]; if (!id) return; const key = id + ":" + p, v = score.get(key) || { s: 0, m: new Set(), i: 0 }; v.s += idf * (1 + Math.log(+f || 1)); if (!v.m.has(j)) v.i += idf; v.m.add(j); score.set(key, v); });
    }));
    // الصفحات التي تجمع كلمات السؤال كلها مقدَّمة بقوة؛ والتغطية موزونة بندرة الكلمة (idf) فمطابقة الكلمة النادرة أثقل من الشائعة (تحسين الاستعلام القصير، ٣٠ نوفمبر)
    let cand = [...score].map(([k, v]) => [k, v.s * Math.pow(idfAll ? v.i / idfAll : 0, 2), idfAll ? v.i / idfAll : 0]).filter(([k]) => ok(k.split(":")[0]));
    const full = cand.filter(c => c[2] >= 0.999); if (ts.length > 1 && full.length >= 4) cand = full;
    const byBook = new Map(); cand.sort((a, b) => b[1] - a[1]).forEach(([k, v]) => { const id = k.split(":")[0], l = byBook.get(id) || []; if (l.length < 3) l.push(v); byBook.set(id, l); });
    const tfrac = id => { const bk = B(id); if (!bk) return 0; const tn = SS.norm((bk.setTitle || bk.title || "") + " " + (bk.title || "")); return ts.filter(t => tn.includes(t)).length / ts.length; };  // الكتاب الذي يحمل عنوانُه كلمات السؤال أولى من كتاب مرّ بها في متنه
    const books = [...byBook].map(([id, l]) => [id, (l.reduce((a, b) => a + b, 0) + l[0]) * (1 + 2 * tfrac(id))]).sort((a, b) => b[1] - a[1]).slice(0, o.bookId ? 1 : o.nb || 8).map(x => x[0]);
    // كتاب أو مقال عنوانه يجمع كلمات السؤال (كلها أو كلها إلا واحدة) يدخل المرشحين ولو لم تبلغه صفحاته درجة الفهرس: «معنى الولاء والبراء» تجد مقالات الولاء والبراء لا كتب الميراث
    const tmatch = ts.length >= 2 && !o.bookId ? lib.books.filter(bk => bk && !bk.hidden && !bk.demo && ok(bk.id) && !books.includes(bk.id)).map(bk => { const tn = SS.norm(bk.setTitle || bk.title || ""); return [bk.id, ts.filter(t => tn.includes(t)).length]; }).filter(x => x[1] >= Math.max(2, ts.length - 1)).sort((x, y) => y[1] - x[1]).slice(0, 3).map(x => x[0]) : [];
    tmatch.reverse().forEach(id => books.unshift(id));
    // السرعة: الصفحات المرشحة وحدها تُجلب بطلبات نطاق (Range) وتُخزَّن على الجهاز، بدل تحميل الكتب كاملة؛ وعند التعذر يُحمَّل الكتاب كما كان
    const want = new Map(); cand.forEach(([k]) => { const [id, p] = k.split(":"); if (!books.includes(id)) return; const L = want.get(id) || []; if (L.length < 6) L.push(+p); want.set(id, L); });
    const loaded = (await Promise.all(books.map(id => (tmatch.includes(id) && !(want.get(id) || []).length ? loadBook(id) : pagesOf(id, want.get(id) || [])).catch(() => loadBook(id).catch(() => null))))).filter(Boolean);
    const hits = SS.search({ books: loaded, authors: lib.authors, topics: lib.topics }, q, { col: o.col, bookId: o.bookId, k: o.k || 8, includeDemo: false });
    if (o.cov && Array.isArray(hits)) {  // شرط الصلة في البحث المتوازن: نصيب نص الصفحة وعنوانها من كلمات السؤال موزونًا بندرتها (من النص نفسه، فقوائم الفهرس مقصوصة)
      const all = ts.reduce((a, t) => a + (W.get(t) || 0), 0) || 1;
      hits.forEach(h => { const i = h.ref.lastIndexOf(":"), bk = loaded.find(b => b.id === h.ref.slice(0, i)), tx = new Set(SS.terms((h.book || "") + " " + (((bk || {}).pages || [])[+h.ref.slice(i + 1) - 1] || h.text))); o.cov.set(h.ref, ts.reduce((a, t) => a + (tx.has(t) ? W.get(t) || 0 : 0), 0) / all); });
    }
    return hits;
  }
  /* البحث المتوازن (ق-٤١): المصادر الثلاثة معًا في وقت واحد، ولكل قسم نصيبه من النتائج فلا تطغى المجلدات الضخمة ولا المقالات */
  const COLS3 = ["dawah", "turath", "ithra"];
  async function searchBal(q, o = {}) {
    const cs = o.col ? String(o.col).split(",").filter(c => COLS3.includes(c)) : COLS3; if (cs.length < 2 || o.bookId || o.authorId) return search(q, o);
    const k = Math.max(cs.length * 3, o.k || 9), n = Math.ceil(k / cs.length), cov = new Map(), R = await Promise.all(cs.map(c => search(q, Object.assign({}, o, { col: c, k: n + 3, nb: 5, cov })).catch(() => [])));
    if (R.every(r => r === null)) return null;
    // شرط الصلة: ما بعُد عن السؤال لا يُحشر لأجل التوازن، ومكانه لما بقي من الأقسام الأخرى
    const min = .7 * Math.max(0, ...cov.values()), L = R.map(r => (r || []).filter(h => (cov.get(h.ref) || 0) >= min)), out = [];
    for (let i = 0; i < n + 3 && out.length < k; i++) L.forEach(r => { if (r[i] && out.length < k) out.push(r[i]); });
    return out;
  }
  /* مخزن الصفحات: مواضع كل صفحة بالبايت (data/sx/o، يُبنى مع الفهرس) ← طلب نطاق للصفحة وحدها ← تخزين دائم في المتصفح (Cache Storage)
     فلا يُعاد جلبها؛ ويُبنى منها «كتاب مصغر» بالصفحات المطلوبة وحدها للترتيب والمقتطفات والإحالة. */
  const OF = new Map(), PG = new Map(), WH = new Map(); let PC = null;
  const pcache = async () => { if (PC !== null) return PC; try { PC = await caches.open("sdsl-pages-v1"); } catch (e) { PC = false; } return PC; };
  async function offsets(id) { const D = await docs(); if (!D || !D.osh) return null; const k = Object.keys(D.k).find(x => D.k[x] === id) || null; if (!k) return null; const n = crc(k) % D.osh;
    if (!OF.has(n)) OF.set(n, fetch("data/sx/o/" + n + ".json").then(r => r.ok ? r.json() : {}).catch(() => ({}))); const o = (await OF.get(n))[k]; if (!o) return null;
    if (!Array.isArray(o)) return { z: o.z, s: o.s, l: o.l, e: o.e }; const l = o.slice(2), st = [o[1]]; for (let i = 0; i < l.length - 1; i++) st.push(st[i] + l[i] + 1); return { z: o[0], s: st, l }; }
  const srcOf = b => b.vf ? "https://raw.githubusercontent.com/" + (CFG.repo || "dawah-library/sdsl-library") + "/main/vols/" + encodeURIComponent(b.id) + ".json" + BV(b) : "data/books/" + encodeURIComponent(b.id) + ".json" + BV(b);
  async function onePage(b, O, p) {
    const key = b.id + ":" + p; if (PG.has(key)) return PG.get(key);
    const pr = (async () => { const url = srcOf(b), ck = new Request(location.origin + "/__pg/" + encodeURIComponent(key) + "?z=" + O.z), C = await pcache();
      if (C) { const hit = await C.match(ck).catch(() => null); if (hit) return hit.text(); }
      const s = O.s[p - 1], l = O.l[p - 1]; if (s == null) throw new Error("no page");
      const r = await fetch(url, { headers: { Range: "bytes=" + s + "-" + (s + l - 1) } });
      if (r.status === 200) { if (!WH.has(url)) WH.set(url, r.json().then(j => (j && j.pages) || [])); const all = await WH.get(url); if (typeof all[p - 1] !== "string") throw new Error("bad"); return all[p - 1]; }  // Cloudflare يتجاهل النطاق على ملفات JSON فيرسل الملف كله: يُستعمل كما هو ولا يُعاد تحميله لكل صفحة
      if (r.status !== 206) throw new Error("no range");
      const tot = +String(r.headers.get("content-range") || "").split("/")[1]; if (tot && tot !== O.z) throw new Error("stale");  // تغيّر الملف بعد بناء الفهرس
      const raw = await r.text(); const t = JSON.parse(raw); if (typeof t !== "string") throw new Error("bad");
      if (C) C.put(ck, new Response(t, { headers: { "content-type": "text/plain; charset=utf-8" } })).then(() => Math.random() < 0.05 && C.keys().then(ks => ks.slice(0, Math.max(0, ks.length - 3000)).forEach(k => C.delete(k)))).catch(() => { }); return t; })();
    PG.set(key, pr); pr.catch(() => PG.delete(key)); return pr;
  }
  /* المقالات والفتاوى: نصها داخل تجميعة شهرية (data/articles/<f>.json)، فيُجلب المقال المرشح وحده بطلب نطاق على مواضعه من الفهرس
     (كانت التجميعة كلها تُحمَّل لأجل مقال واحد: undated.json يبلغ 9.5MB) ثم يُخزَّن على الجهاز. وعند التعذر يُحمَّل كما كان. */
  async function artPages(b, O) {
    const key = "a:" + b.id; if (PG.has(key)) return PG.get(key);
    const pr = (async () => { const ck = new Request(location.origin + "/__pg/" + encodeURIComponent(key) + "?z=" + O.z), C = await pcache();
      if (C) { const hit = await C.match(ck).catch(() => null); if (hit) return JSON.parse(await hit.text()); }
      const [s, l] = O.e, au = "data/articles/" + encodeURIComponent(b.f) + ".json?v=" + O.z, r = await fetch(au, { headers: { Range: "bytes=" + s + "-" + (s + l - 1) } });
      if (r.status === 200) { if (!WH.has(au)) WH.set(au, r.json()); const g = await WH.get(au), e = g && g[b.id]; if (!e || !Array.isArray(e.pages)) throw new Error("bad"); return e.pages; }  // التجميعة كلها وصلت (لا نطاق): يُؤخذ منها المقال، وتُحفظ لبقية مقالاتها
      if (r.status !== 206) throw new Error("no range");
      const tot = +String(r.headers.get("content-range") || "").split("/")[1]; if (tot && tot !== O.z) throw new Error("stale");
      const t = JSON.parse(await r.text()), pages = t && t.pages; if (!Array.isArray(pages)) throw new Error("bad");
      if (C) C.put(ck, new Response(JSON.stringify(pages), { headers: { "content-type": "text/plain; charset=utf-8" } })).catch(() => { }); return pages; })();
    PG.set(key, pr); pr.catch(() => PG.delete(key)); return pr;
  }
  async function pagesOf(id, ps) {
    const b = B(id); if (!b) return null; if (b.pages) return b;  // الكتاب محمَّل أصلًا
    const O = await offsets(id); if (O && O.e && b.f) { const pg = await artPages(b, O); return Object.assign(Object.create(b), { pages: pg, toc: [] }); }
    if (!O || !ps.length) throw new Error("no offsets");
    const pages = new Array(O.l.length).fill(""), txt = await Promise.all(ps.map(p => onePage(b, O, p))); ps.forEach((p, i) => { pages[p - 1] = txt[i]; });
    return Object.assign(Object.create(b), { pages, toc: [] });  // كتاب مصغر: بياناته من الفهرس، ونصوصه الصفحات المطلوبة وحدها
  }
  // ===== أدوات المصادر المتخصصة (تعمل في المتصفح على بيانات الموقع): القرآن، والحديث، واللغة، والأعلام =====
  const J = {}, getJ = u => J[u] || (J[u] = fetch(u).then(r => r.ok ? r.json() : null).catch(() => null));
  const qn = t => SS.norm(String(t || "")).replace(/[^\u0621-\u064A ]/g, " ").replace(/\s+/g, " ").trim();
  const NM = s => (typeof QREF !== "undefined" && QREF.N && QREF.N[s - 1]) || ("سورة " + s);
  const suraNo = x => { const n = +String(x || "").replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)); if (n >= 1 && n <= 114) return n; return typeof QREF !== "undefined" ? QREF.sura(String(x || "").replace(/^سورة\s+/, "")) : 0; };
  const unB = (t, s, a) => a === 1 && s !== 1 && s !== 9 ? t.replace(/^\uFEFF?بِسْمِ\s+\S+\s+\S+\s+\S+\s*/, "") : t;
  const AR = n => String(n).replace(/\d/g, d => "٠١٢٣٤٥٦٧٨٩"[d]);
  let QI = null;
  async function quranIdx() { if (QI) return QI; const q = await getJ("data/quran/quran.json"); if (!q) return null; QI = []; q.suras.forEach(S_ => S_.ayat.forEach((t, i) => QI.push([S_.n, i + 1, " " + qn(unB(t, S_.n, i + 1)) + " "]))); return QI; }
  async function quranAyah(input) {
    const s = suraNo(input.sura), a = +input.ayah || 0; if (!s) return { error: "لم أعرف السورة: " + (input.sura || "") };
    const U = (await getJ("data/quran/uthmani.json")) || (await getJ("data/quran/quran.json")); if (!U) return { error: "تعذر تحميل المصحف" };
    const ay = U.suras[s - 1].ayat; if (a < 1 || a > ay.length) return { error: "سورة " + NM(s) + " " + ay.length + " آية" };
    const z = Math.min(ay.length, Math.max(a, +input.to || a), a + 9), out = { sura: NM(s), ayat: [] };
    for (let k = a; k <= z; k++) out.ayat.push({ n: k, text: unB(ay[k - 1].replace(/\uFEFF/g, ""), s, k) });
    out.cite = "[" + NM(s) + ": " + AR(a) + (z > a ? "-" + AR(z) : "") + "]";
    const tk = ["mokhtasar", "muyassar", "saddi"].includes(input.tafsir) ? input.tafsir : "";
    if (tk) { const T = await getJ("data/quran/tafsir/" + tk + "/" + s + ".json"); out.tafsir = { source: { mokhtasar: "المختصر في التفسير", muyassar: "التفسير الميسر", saddi: "تفسير السعدي" }[tk], text: out.ayat.map(x => (T && T[x.n]) || "").filter(Boolean).join("\n").slice(0, 6000) }; }
    const G = await getJ("data/quran/tafsir/siraj/" + s + ".json");
    const g = out.ayat.flatMap(x => (G && Array.isArray(G[x.n]) ? G[x.n] : []).map(([w, m]) => w + ": " + m)); if (g.length) out.gharib = { source: "السراج في بيان غريب القرآن", items: g.slice(0, 20) };
    return out;
  }
  async function findAyah(input) {
    const I = await quranIdx(); if (!I) return { error: "تعذر تحميل المصحف" };
    const q = qn(input.text), ws = q.split(" ").filter(w => w.length > 1); if (ws.length < 2) return { error: "اكتب كلمتين فأكثر من الآية" };
    const res = [];
    for (const [s, a, t] of I) { if (t.includes(" " + q + " ")) res.push([3, s, a]); else { const n = ws.filter(w => t.includes(" " + w + " ") || t.includes(" " + w)).length; if (n >= Math.max(2, Math.ceil(ws.length * .8))) res.push([n / ws.length, s, a]); } }
    res.sort((x, y) => y[0] - x[0]);
    const U = await getJ("data/quran/uthmani.json");
    return { matches: res.slice(0, 6).map(([sc, s, a]) => ({ sura: NM(s), ayah: a, cite: "[" + NM(s) + ": " + AR(a) + "]", exact: sc === 3, text: U ? unB(U.suras[s - 1].ayat[a - 1].replace(/\uFEFF/g, ""), s, a) : "" })), total: res.length };
  }
  async function hadithLookup(input) {
    const H = await getJ("data/hadith/index.json"); if (!H) return { error: "تعذر تحميل فهرس الحديث" };
    const ws = qn(input.text).split(" ").filter(w => w.length > 1); if (!ws.length) return { error: "اكتب بعض لفظ الحديث" };
    const r = H.items.map(x => { const t = " " + qn(x[6] + " " + (x[4] || "")) + " "; return [ws.filter(w => t.includes(" " + w)).length, x]; }).filter(([n]) => n >= Math.max(1, Math.ceil(ws.length * .7))).sort((a, b) => b[0] - a[0]).slice(0, 6);
    return { matches: r.map(([, x]) => ({ book: (H.books || {})[x[1]] || x[1], bab: x[4] || "", sahabi: x[5] || "", tarf: x[6] || "", takhrij: x[7] || "", hukm: x[8] || "", ref: x[1] + ":" + x[2] })), note: "اقرأ الصفحة بـ get_page للمتن كاملًا وشرحه، وابحث بـ search_library في كتب السنة والشروح الأخرى." };
  }
  async function wordMeaning(input) {
    const w = String(input.word || "").trim(); if (!w) return { error: "الكلمة مطلوبة" };
    const out = { word: w, entries: [] };
    try { const M = await getJ("data/dict/mukhtar.json"), rs = typeof roots === "function" ? roots(w) : [];
      for (const r of rs) { const k = qn(r).replace(/\s/g, ""), e = M && M[k]; if (e) { out.entries.push({ source: "مختار الصحاح", root: e.r, text: String(e.t).replace(/^\s*:\s*/, "").slice(0, 1200) }); break; } } } catch (e) { }
    if (typeof GL !== "undefined") { const es = await GL.lookup(w).catch(() => []), bm = await GL.meta().catch(() => ({}));
      es.slice(0, 8).forEach(e => { const b = B(e[0]); out.entries.push({ source: (b && (b.setTitle || b.title)) || (bm[e[0]] && bm[e[0]].t) || e[0], ref: e[0] + ":" + e[1], kind: { l: "معجم", h: "موسوعة", d: "تعريف", q: "شرح الموضع", m: "بيان المعنى", a: "تفسير" }[e[2]] || "", text: String(e[3] || "").slice(0, 700) }); }); }
    if (!out.entries.length) out.note = "لم توجد الكلمة في معاجم المكتبة؛ جرّب جذرها أو search_library.";
    return out;
  }
  async function personBio(input) {
    if (typeof ALAM === "undefined") return { error: "خدمة الأعلام غير محمّلة" };
    const r = await ALAM.lookup(String(input.name || "")).catch(() => null); if (!r) return { error: "تعذر البحث" };
    const K = { t: "ترجمة", s: "صحابي", j: "جرح وتعديل", a: "مؤلف في المكتبة" };
    return { key: r.key, entries: (r.es || []).slice(0, 8).map(e => ({ name: e.n, kind: K[e.t] || "", source: e.s === "lib" ? "تراجم المكتبة" : (ALAM.SRC && ALAM.SRC[e.s]) || e.s, place: e.pl || "", grade: e.g || "", text: String(e.d || "").slice(0, 900), ref: e.b ? e.b + ":" + e.p : "" })), mentions: (r.m || []).slice(0, 6).map(x => Array.isArray(x) ? x[0] + ":" + x[1] : x), note: "اقرأ نص الترجمة بـ get_page على المرجع (ref) وانقل منه بحروفه." + ((r.es || []).length > 1 ? " وقد يكون أكثر من علم بهذا الاسم؛ لا تجزم إلا بقرينة." : "") };
  }
  /* الذاكرة العلمية («العقل المتعلّم»، tools/brain.py): بطاقات مسائل استخرجها المساعد بقراءته الآلية للمكتبة، وأسئلة الأعضاء المتكررة
     ذات الأجوبة المستحسنة الموثقة. تُقرأ من المستودع مباشرة (تتجدد كل بضع ساعات بلا نشر)، والفهرس مطابق لفهرس البحث. */
  const BRN = { meta: undefined, ix: new Map(), sh: new Map() };
  const BRAW = p => "https://raw.githubusercontent.com/" + (CFG.repo || "dawah-library/sdsl-library") + "/main/data/brain/" + p + "?t=" + Math.floor(Date.now() / 900e3);
  const bj = async p => { for (const u of [BRAW(p), "data/brain/" + p]) { try { const r = await fetch(u); if (r.ok) return await r.json(); } catch (e) { } } return null; };
  async function recall(input, scope) {
    const inS = r => { const b = B(String(r || "").split(":")[0]); return !scope || (!(scope.col && (!b || !String(scope.col).split(",").includes(bc(b)))) && !(scope.bookId && (!b || b.id !== scope.bookId))); };  // النطاق الذي اختاره السائل يسري على الذاكرة أيضًا
    if (BRN.meta === undefined) BRN.meta = await bj("_meta.json");
    const M = BRN.meta; if (!M || !M.cards) return { note: "الذاكرة العلمية قيد البناء؛ استعمل search_library." };
    const ts = []; SS.terms(String(input.query || "")).forEach(t => { ts.push(t); const v = t.replace(P3, ""); if (v !== t) ts.push(v); });
    if (BRN.tr === undefined) BRN.tr = ((await bj("trails.json")) || {}).items || [];
    // المسارات (ق-٤٢): مواضع أحال إليها المساعد في أسئلة مشابهة سابقة، من المصادر كلها
    const Q = new Set(SS.terms(String(input.query || ""))), places = []; if (Q.size) BRN.tr.map(t => { const g = new Set(SS.terms(t.s.join(" "))); let k = 0; Q.forEach(w => { if (g.has(w)) k++; }); return [t, k]; }).filter(x => x[1] >= Math.min(2, Q.size) && x[1] / Q.size >= .6).sort((a, b) => b[1] - a[1] || b[0].n - a[0].n).slice(0, 2).forEach(([t]) => t.r.forEach(r => { const b = B(r.split(":")[0]); if (b && !b.hidden && inS(r) && places.length < 8 && !places.some(p => p.ref === r)) places.push({ ref: r, book: b.title, collection: COL[bc(b)] }); }));
    const sc = new Map();
    for (const t of new Set(ts)) { const n = crc(t) % (M.ixn || 128); if (!BRN.ix.has(n)) BRN.ix.set(n, bj("ix/" + n + ".json").then(x => x || {}));
      const post = (await BRN.ix.get(n))[t] || [], w = 1 / (1 + post.length / 50); post.forEach(i => sc.set(i, (sc.get(i) || 0) + w)); }
    const top = [...sc.entries()].sort((a, b) => b[1] - a[1]).slice(0, Math.min(8, +input.k || 6)).map(x => x[0]);
    if (!top.length && !places.length) return { note: "لا شيء في الذاكرة العلمية لهذا؛ ابحث في النصوص بـ search_library." };
    const per = M.per || 500, out = [];
    for (const i of top) { const s = Math.floor(i / per); if (!BRN.sh.has(s)) BRN.sh.set(s, bj("cards/" + s + ".json").then(x => x || [])); const c = (await BRN.sh.get(s))[i % per]; if (!c || (c.rv && c.rv.ok === 0) || !inS(c.r)) continue;  /* بطاقة رسبت في المراجعة الآلية (71983034): مخفية عن المساعد */
      const b = typeof B === "function" ? B(String(c.r || "").split(":")[0]) : null;
      out.push({ question: c.q, answer: c.a, quote: c.s || undefined, ref: c.r, refs: (c.rs || []).filter(inS), source: b ? b.title : undefined, kind: c.k === "faq" ? "سؤال متكرر أجيب سابقًا واستحسنه الأعضاء" : c.k === "qa" ? "سؤال وجواب منشور بنص الشيخ" : c.k, topic: c.t }); }
    return { places: places.length ? places : undefined, cards: out, note: (places.length ? "places مواضع نفعت في أسئلة مشابهة سابقة: اقرأ أنسبها بـ get_page. " : "") + "cards خلاصات من قراءة المساعد السابقة للمكتبة: ابدأ بها لتوجيه البحث، ثم اقرأ المرجع بـ get_page وانقل من نصه لا من الخلاصة، ولا تعتمد بطاقة لم تتحقق من نصها." };
  }
  /* الجواب الجاهز (ق-٣٩ وق-٤٠): بطاقة مراجَعة يطابق سؤالُها سؤالَ العضو فيُجاب بها بنصها ومرجعها. المطابقة الحرفية بلا نموذج، ثم المطابقة بالمعنى بطلبين صغيرين.
     شرط الحرفية محافظ: الكلمات نفسها بترتيبها وحروف معانيها («هل يرث المسلم الكافر» غير «هل يرث الكافر المسلم»)، ونوع السؤال واحد (متى/كم/لماذا/كيف…)، ونفيه واحد. */
  const QW = [["when", /(^| )(و|ف)?(متي|وقت|موعد)( |$)/], ["num", /(^| )(و|ف|ب)?(كم|عدد)( |$)/], ["why", /(^| )(و|ف)?(لماذا|لم|لما|سبب|اسباب|حكمه|عله)( |$)/], ["how", /(^| )(و|ف)?(كيف|كيفيه|صفه|طريقه)( |$)/], ["who", /(^| )(و|ف|ل)?(من هو|من هي|من هم|من الذي|من اول)( |$)/], ["where", /(^| )(و|ف)?(اين|مكان)( |$)/], ["diff", /(^| )(و|ف)?(الفرق|فرق|يفرق)( |$)/], ["proof", /(^| )(و|ف)?(الدليل|دليل|ادله|الادله)( |$)/], ["neg", /(^| )(و|ف)?(لا|ليس|ليست|غير|بدون|دون|ترك|عدم|بلا)( |$)/], ["men", /(^| )(ال|لل)?(رجل|رجال)( |$)/], ["women", /(^| )(ال|لل)?(مراه|نساء|زوجه|حائض)( |$)/]];
  const qkind = s => { const n = SS.norm(s).replace(/[^ء-ي0-9 ]/g, " ").replace(/\s+/g, " ").trim(); return QW.filter(x => x[1].test(n)).map(x => x[0]).join() + "|" + (n.match(/\d+/g) || []).join(); };
  const QF = new Set(["ما", "هو", "هي", "هل", "ماهو", "ماهي", "يا", "شيخ", "فضيله"]);  // حشو لا يغيّر المعنى؛ وما عداه يُعتبر
  const qseq = s => SS.norm(String(s || "")).replace(/[^ء-ي0-9a-z ]/g, " ").split(/\s+/).filter(w => w && !QF.has(w)).map(w => w.replace(/^ال(?=..)/, ""));
  const ixOf = async t => { const n = crc(t) % ((BRN.meta && BRN.meta.ixn) || 128); if (!BRN.ix.has(n)) BRN.ix.set(n, bj("ix/" + n + ".json").then(x => x || {})); return (await BRN.ix.get(n))[t] || []; };
  const cardOf = async i => { const per = BRN.meta.per || 500, s = Math.floor(i / per); if (!BRN.sh.has(s)) BRN.sh.set(s, bj("cards/" + s + ".json").then(x => x || [])); return (await BRN.sh.get(s))[i % per]; };
  async function ready(q, col, ask) {
    q = String(q || "").trim(); if (q.length < 8 || q.length > 300) return null;
    const A = qseq(q); if (A.length < 2) return null;
    if (BRN.meta === undefined) BRN.meta = await bj("_meta.json");
    if (!BRN.meta || !BRN.meta.cards) return null;
    const kind = qkind(q), key = A.join(" "), okc = c => {
      if (!c.a || (c.rv && c.rv.ok === 0) || !(c.k === "faq" || c.k === "qa" || (c.rv && c.rv.ok === 1))) return false;
      const b = typeof B === "function" ? B(String(c.r || "").split(":")[0]) : null; return !!b && !b.hidden && !(col && !String(col).split(",").includes(bc(b))); };
    const C = await SS.nearCards(q, ixOf, cardOf, okc, 8); if (!C.length) return null;
    const same = C.filter(c => qkind(c.q) === kind && qseq(c.q).join(" ") === key); if (same.length) return same.slice(0, 3);
    if (!ask) return null;
    const n = await ask(q, C.map(c => ({ q: c.q, a: c.a }))); return n >= 1 && n <= C.length ? [C[n - 1]] : null;  // مطابقة بالمعنى: الخادم يختار ويتحقق (lib/ask-match.js)
  }
  const readyText = (L, q) => "> جواب جاهز من ذاكرة المكتبة العلمية: " + (L.every(c => c.k === "qa") ? "منقول بنصه من المرجع المذكور." : "خلاصة مستخرجة من الكتاب ومراجَعة آليًّا.") + (q && qseq(L[0].q).join(" ") !== qseq(q).join(" ") ? " والسؤال المحفوظ: «" + L[0].q + "»." : "") + " وللتوسع اكتب: «فصّل» فيبحث المساعد في المكتبة كلها.\n\n" + L.map(c => (L.length > 1 ? "- " : "") + c.a.trim() + (c.m ? "… (التتمة في المرجع)" : "") + " [[" + c.r + "]]" + (c.s ? "\n\n" + (L.length > 1 ? "  " : "") + "«" + c.s.replace(/\s+/g, " ").trim() + "»" : "")).join("\n\n");
  const XT = { quran_ayah: quranAyah, find_ayah: findAyah, hadith_lookup: hadithLookup, word_meaning: wordMeaning, person_bio: personBio, recall_knowledge: recall };
  /* الكتب المصورة التي لم يكتمل تدقيق نصها (ق-٥٩): يستعملها المساعد لفهم المعنى ويصل بها إلى الموضع، ثم تُرفق صورة الصفحة ليقرأ منها وينقل */
  const unrev = id => { const b = B(id); return typeof TGATE !== "undefined" && TGATE && TGATE.b && (id in TGATE.b) && b && b.img === "r2" && !b.hidden ? b : null; };
  async function runTool(name, input, scope) {
    const r = await runTool0(name, input, scope);
    if (name === "search_library" && Array.isArray(r)) return r.map(h => unrev(String(h.ref).split(":")[0]) ? Object.assign({}, h, { note: "نص آلي قيد التدقيق: افهم معناه، ولا تنقل لفظه من هنا؛ افتح الصفحة بـ get_page لتقرأها من صورتها." }) : h);
    if (name === "get_page" && r && r.ref && unrev(r.ref.split(":")[0])) return Object.assign({}, r, { note: "نص آلي قيد التدقيق قد تقع فيه أخطاء قراءة: افهم معناه من السياق، ولا تبنِ حكمًا على كلمة مشوهة. وإن أُرفقت صورة الصفحة فهي المرجع: اقرأ منها وانقل بلفظها." });
    return r;
  }
  async function runTool0(name, input, scope) {
    input = input || {};
    if (XT[name]) { try { return await XT[name](input, scope); } catch (e) { return { error: String(e && e.message || e) }; } }
    if (name === "search_library") { const inC = COLS3.includes(input.collection) && (!scope.col || String(scope.col).split(",").includes(input.collection)) ? input.collection : ""; const r = await (scope.bal && !inC ? searchBal : search)(String(input.query || ""), { col: inC || scope.col || "", bookId: scope.bookId || input.book_id || "", authorId: input.author_id || "", type: input.type || "", k: Math.min(+input.k || 8, 12) }); return r === null ? { error: "فهرس البحث غير متاح" } : r.length ? r : { note: "لا نتائج؛ جرّب صيغة أخرى أو مرادفًا" }; }
    if (name === "get_page") { const [id, p] = String(input.ref || "").split(":"); const b = B(id);
      if (b && !b.pages && +p > 0) { const mb = await pagesOf(id, [+p]).catch(() => null); if (mb) return SS.runTool({ books: [mb], authors: lib.authors, topics: lib.topics }, name, input, scope); } }
    if (name === "get_page" || name === "book_outline") { const id = name === "get_page" ? String(input.ref || "").split(":")[0] : String(input.book_id || ""); if (B(id)) await loadBook(id).catch(() => {}); }
    return SS.runTool(lib, name, input, scope);
  }
  /* البحث اللحظي الشامل (٧ ديسمبر ٢٠٢٦): كل مواضع الكلمات في المكتبة كلها دفعة واحدة من الفهرس الكامل (tools/build-sx.py):
     قاموس data/sx/d (الكلمة، وجذعها s:، وجذرها r:) ← قائمة مواضعها كلها في data/sx/f<n>.bin بطلب نطاق واحد؛ فالعدد النهائي وآخر نتيجة
     يظهران مع أولها، بلا تحميل نص أي كتاب. وجزء الكلمة من قائمة الكلمات data/sx/v<n>.txt. والمقتطفات تُجلب للنتائج الظاهرة وحدها (pagesOf). */
  const FB = new Map(), DD = new Map(); let CI = null, VOC = null;
  const ci = () => { if (!CI) { CI = new Map(); (DOCS.c || []).forEach((k, i) => CI.set(k, i)); } return CI; };
  async function dict(k) { const n = crc(k) % DOCS.fx.d; if (!DD.has(n)) { const p = fetch("data/sx/d/" + n + ".json").then(r => r.ok ? r.json() : {}).catch(() => ({})); DD.set(n, p); } return (await DD.get(n))[k] || null; }
  function vdec(u8) { const C = [], F = []; let v = 0, m = 1, last = 0; for (let i = 0; i < u8.length; i++) { const b = u8[i]; v += (b & 127) * m; if (b & 128) { m *= 128; continue; } const t = v % 4; last += (v - t) / 4; C.push(last); F.push(t + 1); v = 0; m = 1; } return { c: C, f: F }; }
  function fullList(e) { const [, n, at, len] = e, k = n + ":" + at;
    if (!FB.has(k)) { const p = fetch("data/sx/f" + n + ".bin", { headers: { Range: "bytes=" + at + "-" + (at + len - 1) } }).then(async r => { if (!r.ok) throw new Error("full " + r.status); const b = new Uint8Array(await r.arrayBuffer()); return vdec(r.status === 206 ? b : b.subarray(at, at + len)); }); FB.set(k, p); p.catch(() => FB.delete(k)); }
    return FB.get(k); }
  async function vocab() { if (VOC) return VOC; VOC = (async () => { const t = await Promise.all([...Array(DOCS.fx.v || 0)].map((_, i) => fetch("data/sx/v" + i + ".txt").then(r => r.ok ? r.text() : ""))); return "\n" + t.join("\n") + "\n"; })(); VOC.catch(() => { VOC = null; }); return VOC; }
  const union = Ls => { if (Ls.length === 1) return Ls[0]; const m = new Map(); Ls.forEach(L => L.c.forEach((c, i) => m.set(c, (m.get(c) || 0) + L.f[i]))); const c = [...m.keys()].sort((a, b) => a - b); return { c, f: c.map(x => Math.min(4, m.get(x))) }; };
  const PMAX = 120;  // أقصى عدد صيغ لجزء الكلمة (الأشيع أولًا)
  async function all(q, o = {}) {
    const D = await docs(); if (!D || !D.fx || !D.c) return null;  // فهرس قديم بلا القاموس الكامل: يرجع المتصفح إلى المسار السابق
    const mo = o.mo || "", raw = [...new Set(SS.norm(q).replace(/[^ء-ي0-9a-z\s]/g, " ").split(/\s+/).filter(w => w.length >= 2))];
    let ts = mo === "part" ? raw : SS.terms(q);
    if (!ts.length && mo !== "part") ts = [...new Set(raw.map(w => { const v = w.replace(/^(و|ف)(?=ال)/, "").replace(/^(وال|فال|بال|كال|لل|ال)(?=..)/, ""); return v.length < 2 ? w : v; }))];  // كلمات السؤال كلها من الشائعة (مثل «كتب»): يُبحث عنها كما هي
    if (!ts.length) return { total: 0, hits: [], terms: [], forms: [] };
    const N = D.n || 1, AM = typeof ARMORPH !== "undefined" ? ARMORPH : null, notes = [];
    const lists = await Promise.all(ts.map(async t => {
      let es = [], u = t;
      if (mo === "stem" || mo === "root") { if (!AM) return null; const k = (mo === "root" ? "r:" + AM.root(t) : "s:" + AM.stem(t)); let e = await dict(k); if (!e && P3.test(t)) e = await dict(mo === "root" ? "r:" + AM.root(t.replace(P3, "")) : "s:" + AM.stem(t.replace(P3, ""))); if (e) es = [e]; u = k.slice(2); }
      else if (mo === "part") { const V = await vocab(), fs = []; let i = 0, tot = 0; while ((i = V.indexOf(t, i)) >= 0) { const a = V.lastIndexOf("\n", i) + 1, z = V.indexOf("\n", i), [w, df] = V.slice(a, z).split("\t"); fs.push([w, +df]); tot += +df; i = z; }
        const top = fs.slice(0, PMAX); if (fs.length > PMAX) notes.push(`«${t}»: أشيع ${PMAX} صيغة من ${fs.length} (تغطي ${Math.round(top.reduce((x, y) => x + y[1], 0) / tot * 100)}٪ من المواضع)`);
        es = (await Promise.all(top.map(x => dict(x[0])))).filter(Boolean); u = t; o.forms && o.forms.push(...top.map(x => x[0])); }
      else { let e = await dict(t); if (!e && P3.test(t)) { u = t.replace(P3, ""); e = await dict(u); } if (e) es = [e]; }
      if (!es.length) return { t: u, n: 0, idf: 0, c: [], f: [] };
      const L = union(await Promise.all(es.map(fullList))), n = L.c.length; return { t: u, n, idf: Math.log(1 + (N + 1) / (n + .5)), c: L.c, f: L.f };
    }));
    if (lists.some(L => L === null)) return null;
    const any = o.mode === "any"; let S;
    if (any) { S = new Map(); lists.forEach(L => L.c.forEach((c, i) => S.set(c, (S.get(c) || 0) + L.idf * (1 + Math.log(L.f[i]))))); }
    else { if (lists.some(L => !L.c.length)) return { total: 0, hits: [], terms: lists.map(L => L.t), notes };
      const ord = lists.slice().sort((a, b) => a.c.length - b.c.length); let cur = ord[0].c.map((c, i) => [c, ord[0].idf * (1 + Math.log(ord[0].f[i]))]);
      for (const L of ord.slice(1)) { const nx = []; let j = 0; for (const x of cur) { while (j < L.c.length && L.c[j] < x[0]) j++; if (j < L.c.length && L.c[j] === x[0]) { x[1] += L.idf * (1 + Math.log(L.f[j])); nx.push(x); } } cur = nx; if (!cur.length) break; }
      S = new Map(cur); }
    const hits = []; S.forEach((s, c) => { const d = Math.floor(c / 1048576), id = D.k[D.c[d]]; if (id) hits.push({ id, p: (c % 1048576) + 1, s, c }); });
    return { total: hits.length, hits, terms: lists.map(L => L.t), notes };
  }
  return { unrev, search, searchBal, all, pagesOf, runTool, docs, recall, ready, readyText, brain: bj };
})();

/* الحلقة: سؤال ← Gemini (عبر الخادم) ← أدوات في المتصفح ← Gemini … حتى الإجابة */
// التحقق من النقول: كل نص بين «» (من ١٥ حرفًا) يجب أن يوجد حرفيًّا (بعد توحيد الرسم) في نتائج الأدوات؛ وما لم يوجد يُنبَّه عليه
const _qn = t => SS.norm(String(t || "")).replace(/[^ء-ي0-9 ]/g, " ").replace(/\s+/g, " ").trim();
// المقارنة بعد إسقاط الفراغات وصيغ الصلاة والترضي (ﷺ تقابل «صلى الله عليه وسلم»)، وكل جزء بين علامات الحذف أو المعقوفات يُطابق وحده
const _qk = t => _qn(String(t || "").replace(/\\[nrt]/g, " ").replace(/[ﷺ﷿]/g, " ")).replace(/صلي الله عليه و(علي )?(اله )?(و)?سلم|صلي الله عليه وسلم|رضي الله (تعالي )?عن(ه|ها|هم|هما)|عز وجل/g, " ").replace(/ /g, "");
// ما نُقل من صورة صفحة نصُّها الآلي مشوه لا يطابقه حرفيًّا: يُقبل إن وُجد في موضع واحد متصل من نص الصفحة ما يشاركه أكثر ثلاثيات حروفه، فلا يُعاد الصحيح إلى الخطأ
function _nearScan(n, imgs) {
  const t = n.length - 2, w = Math.ceil(n.length * 1.3); if (t < 8) return false;
  return (imgs || []).some(P => { for (let a = 0; a === 0 || a < P.length - t / 2; a += Math.max(4, n.length >> 2)) { const x = P.substr(a, w); let h = 0; for (let i = 0; i < t; i++) if (x.includes(n.substr(i, 3))) h++; if (h / t >= .62) return true; } return false; });
}
function badQuotes(ans, pool, imgs) {
  if (!pool || !ans) return []; const P = _qk(pool), bad = [];
  (String(ans).match(/«[^«»]{15,}»/g) || []).forEach(q => { const ps = q.slice(1, -1).split(/…|\.\.\.|\[[^\]]*\]/).map(_qk).filter(n => n.length >= 10); if (ps.some(n => !P.includes(n) && !_nearScan(n, imgs))) bad.push(q.slice(1, -1).trim()); });
  return bad;
}
// dark: نص صفحةٍ مرفقةٍ صورتُها مشوه كليًّا فلا تصلح المطابقة عليه: لا يُحذف النقل ولا يُجزم بخطئه، ويُدل القارئ على الصورة
function quoteCheck(ans, pool, imgs, dark) {
  const bad = badQuotes(ans, pool, imgs).map(q => q.slice(0, 60).trim() + (q.length > 60 ? "…" : ""));
  if (bad.length && dark) return "\n\n> نُقل عن صورة الصفحة ما تتعذر مطابقته آليًّا: " + bad.slice(0, 4).map(x => "«" + x + "»").join("، ") + ".";
  return bad.length ? "\n\n> تنبيه توثيق: لم تُطابَق حرفيًّا في النصوص المسترجعة " + (bad.length === 1 ? "العبارة" : "العبارات") + ": " + bad.slice(0, 4).map(x => "«" + x + "»").join("، ") + ". تحقق منها في الكتاب قبل الاعتماد عليها." : "";
}
// تنبيه القارئ إلى ما استُند فيه إلى كتاب لم يكتمل تدقيق نصه
const scanNote = a => { const T = [...new Set([...String(a || "").matchAll(/\[\[([^\[\]:]+):\d+\]\]/g)].map(m => SX.unrev(m[1].trim())).filter(Boolean).map(b => "«" + (b.setTitle || b.title) + "»"))]; return T.length ? "\n\n> نص " + T.slice(0, 4).join("، ") + " ما زال قيد التدقيق على صوره؛ فقابل ما نُقل منه بصورة الصفحة من رابط المرجع." : ""; };
// «[[أ:1، ب:2]]» ← رابط لكل مرجع
const splitRefs = a => String(a || "").replace(/\[\[([^\[\]]+:\d+(?:\s*[,،؛;]\s*[^\[\]\s]+:\d+)+)\]\]/g, (m, x) => x.split(/[,،؛;]/).map(r => "[[" + r.trim() + "]]").join(" "));
AI.viaServer = async function (o) {
  let XCOL = o.col; const scope = { col: XCOL, bookId: o.bookId }, used = [], deep = ["research", "compare", "gather", "summarize", "plan", "quiz", "draft"].includes(o.mode), maxR = deep ? 9 : { brief: 4, guide: 5 }[((typeof ASKX !== "undefined" && ASKX.form()) || "")] || 6;  // أدوات المصادر (الآيات والحديث واللغة والأعلام) تزيد جولات البحث
  const contents = o.turns.map(m => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] }));
  const XO = typeof ASKX !== "undefined" ? ASKX.take() : { att: [], body: {} };  // مرفقات السؤال الأخير وخيارات النموذج والمصادر والأسلوب
  XCOL = XO.body.col !== undefined ? XO.body.col : o.col; scope.col = XCOL; scope.bal = !XO.body.first && o.mode !== "draft";  // اختيار العضو لمصادر الإجابة يقدَّم على سياق الصفحة
  if (XO.att.length) contents[contents.length - 1].parts = XO.att.map(a => ({ inlineData: { mimeType: a.mime, data: a.data } })).concat(contents[contents.length - 1].parts);
  const label = (n, a) => n === "recall_knowledge" ? "يراجع ذاكرته العلمية عن: «" + (a.query || "") + "»" : n === "quran_ayah" ? "يراجع نص الآية في المصحف" : n === "find_ayah" ? "يحدد موضع الآية في المصحف" : n === "hadith_lookup" ? "يبحث عن الحديث في كتب السنة" : n === "word_meaning" ? "يراجع معنى «" + (a.word || "") + "» في المعاجم" : n === "person_bio" ? "يراجع ترجمة «" + (a.name || "") + "»" : n === "search_library" ? "يبحث في المكتبة عن: «" + (a.query || "") + "»" : n === "get_page" ? "يقرأ " + (a.ref || "") : n === "book_outline" ? "يطالع فهرس الكتاب" : "يراجع قائمة " + (n === "list_authors" ? "المؤلفين" : "الكتب");
  let SIG = "", FSIG = ""; /* ختم الخادم على الجواب: يُنشأ به رابط المشاركة (askshare.js) */ let acc = "", retries = 0, POOL = "", IMGS = [], IMGN = 0, DARK = false, gotSrc = false, meta = null;
  const KNOW = ["ask", "research", "compare", "gather", "summarize", "plan", "quiz"];
  const noSrcNote = a => (!gotSrc && KNOW.includes(o.mode) && a.length > 300 && !/لم أجد في (مصادر|كتب) المكتبة|لم أجد في المصادر/.test(a.slice(0, 1200))) ? "> تنبيه: لم يجد المساعد في مصادر المكتبة ما يوثّق جواب هذا السؤال، فما يليه غير موثّق منها. أعد الصياغة بعبارات المسألة الشرعية، أو ضيّق «مصادر الإجابة» من خيارات الإجابة.\n\n" + a : a;
  const CK = (() => { try { if (o.mode !== "ask" || o.bookId || XO.att.length || XO.body.web || o.turns.length !== 1) return null; return location.origin + "/__askq/" + encodeURIComponent(_qn(o.turns[0].content).slice(0, 160)) + "?" + [XCOL || "", (XO.body.style || {}).form || "", (XO.body.style || {}).basis || "", XO.body.first || ""].join("|"); } catch (e) { return null; } })();
  if (CK) { try { const C = await caches.open("sdsl-ask-v1"), h = await C.match(CK); if (h) { const j = await h.json(); if (j && j.a && Date.now() - j.at < 7 * 864e5) { o.searches = j.searches || []; if (j.sg) o.sign = { s: j.sg, a: j.a.trim() }; o.onText(j.a); return "> من ذاكرة جهازك: جواب محفوظ لنفس السؤال بحرفيته (قد لا يشمل أحدث إضافات المكتبة).\n\n" + j.a; } } } catch (e) { } }
  if (CK && (XO.body.style || {}).form === "generated" && XO.body.engine === "auto" && (!XO.body.expert || XO.body.expert === "auto")) { try { const sw = typeof swx === "function" ? await swx() : {}; if (sw.ask_ready !== false) { o.onStatus("يبحث عن جواب محفوظ لهذا السؤال…"); const ask = Auth.token && sw.ask_match !== false ? async (q, c) => { try { const r = await apiFetch(CFG.askEndpoint, { method: "POST", signal: AbortSignal.timeout(12000), headers: { "content-type": "application/json", Authorization: "Bearer " + Auth.token }, body: JSON.stringify({ op: "match", q, c }) }); return r.ok ? +(await r.json()).n || 0 : 0; } catch (e) { return 0; } } : null; const L = await SX.ready(o.turns[0].content, XCOL, ask); if (L) { const t = SX.readyText(L, o.turns[0].content); o.searches = []; o.meta = { engine: "ready", rq: L[0].q }; o.onText(t); return t; } } } catch (e) { } }
  const fixQuotes = async (a, bad) => {
    try {
      const cs = contents.concat([{ role: "model", parts: [{ text: a }] }, { role: "user", parts: [{ text: "راجعتُ نقولك على النصوص التي أعادتها الأدوات فلم توجد هذه العبارات فيها بحروفها:\n" + bad.slice(0, 12).map(x => "- «" + x.slice(0, 300) + "»").join("\n") + "\nأعد الجواب كاملًا كما هو، ولا تغيّر فيه إلا هذه المواضع: ضع مكان كل عبارة لفظها بحروفه من نتائج الأدوات أعلاه مع مرجعها؛ فإن لم تجده فيها فاحذفها، أو اذكر معناها بلا علامتي «» . لا تكتب تعليقًا على المراجعة." }] }]);
      const r = await apiFetch(CFG.askEndpoint, { method: "POST", signal: o.signal || AbortSignal.timeout(60000), headers: Object.assign({ "content-type": "application/json" }, Auth.token ? { Authorization: "Bearer " + Auth.token } : {}), body: JSON.stringify(Object.assign({ v: 2, contents: cs, mode: o.mode, col: XCOL, bookId: o.bookId, round: 1, last: true }, XO.body)) });
      if (!r.ok) return ""; let t = "";
      for (const l of (await r.text()).split("\n")) { let e; try { e = JSON.parse(l); } catch (x) { continue; } if (e.t === "text") t += e.v; else if (e.t === "replace") t = e.v; else if (e.t === "done" && e.sg) FSIG = e.sg; else if (e.t === "error") return ""; }
      return /انقطع الجواب قبل تمامه/.test(t) ? "" : t.trim();
    } catch (e) { return ""; }
  };
  const saveC = a => { if (CK && a && a.length > 400) try { caches.open("sdsl-ask-v1").then(C => C.put(CK, new Response(JSON.stringify({ at: Date.now(), a: a.slice(0, 8e4), sg: SIG, searches: used }), { headers: { "content-type": "application/json" } }))); } catch (e) { } };
  for (let round = 0; round < maxR; round++) {
    let r;
    try { r = await apiFetch(CFG.askEndpoint, { method: "POST", signal: o.signal, headers: Object.assign({ "content-type": "application/json" }, Auth.token ? { Authorization: "Bearer " + Auth.token } : {}), body: JSON.stringify(Object.assign({ v: 2, contents, mode: o.mode, col: XCOL, bookId: o.bookId, round, last: round === maxR - 1 }, XO.body)) }); }
    catch (e) { if (e.name === "AbortError") { if (acc) throw { text: acc }; throw { code: "cancelled" }; } throw { code: "offline", message: "تعذر الوصول إلى خادم المساعد. تأكد من الاتصال بالإنترنت." }; }
    if (!r.ok || !/ndjson/.test(r.headers.get("content-type") || "")) { let j = {}; try { j = await r.json(); } catch (e) { }
      if (j.code === "no_key") throw { code: "nokey" };
      throw { code: "server", message: (j.error === "paused" && j.message) || j.error || j.message || "تعذرت الإجابة، حاول لاحقًا." }; }
    const rd = r.body.getReader(), dec = new TextDecoder(); let buf = "", calls = null, parts = null, err = null; acc = ""; SIG = "";
    try { for (;;) { const { value, done } = await rd.read(); if (done) break; buf += dec.decode(value, { stream: true }); let nl;
      while ((nl = buf.indexOf("\n")) >= 0) { const line = buf.slice(0, nl).trim(); buf = buf.slice(nl + 1); if (!line) continue; let ev; try { ev = JSON.parse(line); } catch (e) { continue; }
        if (ev.t === "done" && ev.sg) SIG = ev.sg;
        if (ev.t === "text") { acc += ev.v; o.onText(acc); } else if (ev.t === "replace") { acc = ev.v; o.onText(acc); } else if (ev.t === "calls") { calls = ev.calls; parts = ev.parts; } else if (ev.t === "status") o.onStatus(ev.v); else if (ev.t === "expert") { meta = Object.assign(meta || {}, { expert: { id: ev.id, name: ev.name } }); o.onStatus(ev.name + " — " + (ev.title || "") + " يتولى الجواب…"); } else if (ev.t === "done" && (ev.engine || ev.model)) meta = Object.assign(meta || {}, { engine: ev.engine || "", model: ev.model || "" }); else if (ev.t === "meta") meta = Object.assign(meta || {}, { ms: ev.ms || 0 });
        else if (ev.t === "error") { err = ev; } } } }
    catch (e) { if (e.name === "AbortError") { if (acc) throw { text: acc }; throw { code: "cancelled" }; } if (acc) throw { text: acc };
      if (retries < 2) { retries++; o.onStatus("انقطع الاتصال، يعيد المحاولة تلقائيًا (" + toAr(retries) + ")…"); round--; continue; }
      throw { code: "offline", message: "انقطع الاتصال أثناء الإجابة بعد محاولتين. جرّب سؤالًا أضيق أو أعد المحاولة." }; }
    if (err) { if (acc) throw { text: acc }; throw { code: err.code === "quota" ? "quota" : "fallback", reason: err.v + (err.detail ? " (" + err.detail + ")" : "") }; }
    if (!calls || !calls.length) {
      acc = splitRefs(acc);
      // مراجعة النقول (ق-٤١): ما نُقل بين «» ولم يوجد بحروفه في النصوص المسترجعة يُعاد إلى النموذج مرة واحدة؛ ولا يُقبل التصحيح إلا إن قلّت به المخالفة ولم يُختصر الجواب
      const bad = KNOW.includes(o.mode) ? badQuotes(acc, POOL, IMGS) : [];
      if (bad.length && !DARK && !/انقطع الجواب قبل تمامه/.test(acc)) { o.onStatus("يطابق النقول على نصوصها…"); const f = splitRefs(await fixQuotes(acc, bad)); if (f.length >= acc.length * .6 && badQuotes(f, POOL, IMGS).length < bad.length) { acc = f; SIG = FSIG; o.onText(acc); } }
      o.searches = used; o.meta = meta; if (SIG) o.sign = { s: SIG, a: acc.trim() }; saveC(acc); return noSrcNote(acc) + quoteCheck(acc, POOL, IMGS, DARK) + scanNote(acc); }
    if (acc.trim()) o.onStatus(acc.trim().split("\n").pop().slice(0, 140));
    o.onText("");
    contents.push({ role: "model", parts });
    const resp = [];
    const runs = await Promise.all(calls.map(async c => {
      let result; try { result = await SX.runTool(c.name, c.args || {}, scope); } catch (e) { result = { error: e.message }; }
      return { c, result };
    }));
    for (let i = 0; i < runs.length; i++) {
      let { c, result } = runs[i]; o.onStatus(label(c.name, c.args || {}));
      if (c.name === "search_library") used.push(String((c.args || {}).query || ""));
      let txt = JSON.stringify(result); if (!result.error && txt.length > 60) gotSrc = true; POOL += " " + txt; if (txt.length > 24000) result = { truncated: txt.slice(0, 24000) };
      resp.push({ functionResponse: Object.assign({ name: c.name, response: { result } }, c.id ? { id: c.id } : {}) });
    }
    // صور صفحات الكتب التي لم يكتمل تدقيق نصها: ثلاث صور في السؤال على الأكثر، يجلبها الخادم من الرابط الموقَّع (لا طلب زائدًا على النموذج)
    const pics = runs.filter(x => x.c.name === "get_page" && x.result && x.result.ref && SX.unrev(x.result.ref.split(":")[0])).slice(0, 3 - IMGN); IMGN += pics.length;
    (await Promise.all(pics.map(async x => { const [id, p] = x.result.ref.split(":"), b = B(id); try { if (!b.pages) await loadBook(id); /* خريطة النص بالصور (pmap) في ملف الكتاب لا في الفهرس */ const u = await pimgUrl(b, pdfPageFor(b, +p)); return u ? { pimg: { u, ref: x.result.ref }, tx: x.result.text } : null; } catch (e) { return null; } }))).filter(Boolean).forEach(x => { resp.push({ pimg: x.pimg }); IMGS.push(_qk(x.tx)); const g = TGATE.b[x.pimg.ref.split(":")[0]]; if ((g > 0 && g < 45) || pgBad(x.tx)) DARK = true;  /* درجة سلامة النص المقيسة؛ والصفر لم يُقس بعد */ });
    if (pics.length) o.onStatus("يقرأ صورة الصفحة من الكتاب المصور…");
    contents.push({ role: "user", parts: resp });
    o.onStatus("يحلل ما وجده (" + toAr(used.length) + " بحثًا حتى الآن)…");
  }
  o.searches = used; o.meta = meta; saveC(acc); return (acc && noSrcNote(acc) + scanNote(acc)) || "تعذر إكمال الإجابة، جرّب سؤالًا أضيق.";
};
/* البحث المحلي الاحتياطي (عند نفاد حصة الذكاء الاصطناعي): من الفهرس بدل تحميل المكتبة كلها */
AI.ensure = async function (o) { const ids = new Set(); if (o.bookId) ids.add(o.bookId); const last = (o.turns || []).slice(-1)[0]; if (last) { const r = await SX.search(last.content, { col: o.col, bookId: o.bookId, k: 10 }).catch(() => null); if (r) r.forEach(h => ids.add(h.ref.split(":")[0])); else { const need = lib.books.filter(b => !b.demo && (!o.col || String(o.col).split(",").includes(bc(b))) && (o.bookId ? b.id === o.bookId : !b.big)); return loadMany(need, (i, n) => o.onStatus(`يحمّل نصوص المكتبة للبحث (${toAr(i)} من ${toAr(n)})`)); } } await Promise.all([...ids].map(id => loadBook(id).catch(() => {}))); };

/* أدوات المساعد العلمي (ASKX): إرفاق الصور والملفات (PDF ونص وصوت)، والسؤال بالصوت، واختيار النموذج والأسلوب
   (نقل/تحليل/استنتاج، صياغة مولدة أو مركبة من النقول)، والمصادر الخارجية (مواقع أو روابط)، وقراءة الإجابة صوتيًّا وتصديرها،
   ولوحة «إعدادات المساعد» للمدير (data/ask-config.json): الخدمات المتاحة لكل فئة، والنماذج، والمواقع المأذونة، وحدود الاستخدام. */
const ASKX = (() => {
  let ATT = [], CFG_ = null; const ls = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem("askx_" + k) || "null"); localStorage.setItem("askx_" + k, JSON.stringify(v)); } catch (e) { return null; } };
  // القسم الذي فُتح منه المساعد (يرجّح خبيره): ?s=<قسم> في رابط المساعد، أو الصفحة السابقة
  const ASKSEC = () => { try { const m = /[?&]s=([a-z-]+)/.exec(location.hash) || /^#\/([a-z-]+)/.exec(document.referrer.split(location.host)[1] || ""); return m ? m[1] : ""; } catch (e) { return ""; } };
  let XR_ = null; const xreg = async () => { if (XR_) return XR_; try { const r = await fetch("data/experts.json"); if (r.ok) XR_ = await r.json(); } catch (e) { } return XR_ || { experts: [] }; };
  const O = () => Object.assign({ expert: "auto", engine: "auto", basis: "mix", form: "generated", sites: "", urls: "", src: "auto" }, ls("o") || {});
  const cfg = async () => { if (CFG_) return CFG_; for (const u of [RAWGH + "data/ask-config.json?t=" + Math.floor(Date.now() / 120e3), "data/ask-config.json"]) { try { const r = await fetch(u); if (r.ok) return (CFG_ = await r.json()); } catch (e) { } } return (CFG_ = { features: {} }); };
  const perms = () => (typeof Cloud !== "undefined" && Cloud.perms) || [];
  const may = (c, f, p) => { const v = (c.features || {})[f] || "perm"; if (v === "off") return false; if (isAdmin()) return true; if (v === "all") return !!Auth.user; if (v === "staff") return false; return perms().includes(p); };
  function take() { const o = O(), body = { engine: o.engine, style: { basis: o.basis, form: o.form }, expert: (isAdmin() && o.expert) || "auto", sec: ASKSEC() }; /* العضو: الخبير يُختار تلقائيًّا دائمًا (قرار المدير ١٩ ديسمبر) */ if (o.src === "dfirst") body.first = 1; else if (o.src && o.src !== "auto") body.col = o.src === "all" ? "" : o.src; // اختيار العضو لمصادر الإجابة
    const sites = o.sites.split(/[\s,،]+/).filter(Boolean), urls = o.urls.split(/\s+/).filter(x => /^https?:/.test(x));
    if (sites.length || urls.length) body.web = { sites, urls }; const att = ATT; ATT = []; paint(); return { att, body }; }
  const paint = () => { const b = document.getElementById("axatt"); if (b) b.innerHTML = ATT.map((a, i) => `<span class="axchip">${/^image/.test(a.mime) ? `<img src="data:${a.mime};base64,${a.data}" alt="">` : "📄"} ${esc(a.name)} <button type="button" data-act="axrm" data-i="${i}" aria-label="إزالة">×</button></span>`).join(""); };
  const b64 = f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1]); r.onerror = no; r.readAsDataURL(f); });
  async function shrink(f) { if (!/^image\/(png|jpeg|webp)/.test(f.type) || f.size < 1.2e6) return { mime: f.type, data: await b64(f) };
    const im = await createImageBitmap(f), k = Math.min(1, 1800 / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = im.width * k; c.height = im.height * k; c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
    return { mime: "image/jpeg", data: c.toDataURL("image/jpeg", .85).split(",")[1] }; }
  async function addFiles(files) {
    const ta = document.querySelector(".askbox [name=m]");
    for (const f of files) {
      if (/^audio\/|^video\/webm/.test(f.type)) { toast("🎙 يفرّغ «" + f.name + "»…"); try { const t = await VOICE.stt(f); if (ta) ta.value = (ta.value ? ta.value + "\n" : "") + t, ta.dispatchEvent(new Event("input")); toast("✓ فُرِّغ الملف الصوتي إلى نص السؤال"); } catch (e) { toast("تعذّر التفريغ: " + e.message); } continue; }
      if (/^text\/|\.(txt|md)$/i.test(f.type || f.name)) { const t = await f.text(); if (ta) { ta.value += "\n\n«" + t.slice(0, 12000) + "»"; ta.dispatchEvent(new Event("input")); } continue; }
      if (!/^image\/|application\/pdf/.test(f.type)) { toast("صيغة غير مدعومة: " + f.name); continue; }
      if (f.size > 6e6) { toast("الملف أكبر من ٦ ميجابايت: " + f.name); continue; }
      const x = await shrink(f); ATT.push({ name: f.name, mime: x.mime, data: x.data });
    } paint();
  }
  // شريط الأدوات تحت خانة السؤال
  async function arm(form) {
    if (form.dataset.ax) return; form.dataset.ax = 1; const c = await cfg(), XR = await xreg(), o = O(), so = (v, l, s) => `<option value="${v}"${s === v ? " selected" : ""}>${l}</option>`;
    const vis = may(c, "vision", "ask_vision"), web = may(c, "web", "ask_web"), mdl = may(c, "models", "ask_models"), E = c.engines || {};
    // زر الإرفاق أول شريط الخانة، وبقية الخيارات في لوحة واحدة (طلب المدير ١ يناير ٢٠٢٧)
    const clip = (t, ac, m) => `<label class="aiatt" title="${t}"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg><input type="file" id="axf"${m} accept="${ac}" aria-label="${t}"></label>`;
    form.querySelector(".aibar").insertAdjacentHTML("afterbegin", vis ? clip("إرفاق صورة أو ملف PDF أو نص أو صوت", "image/*,application/pdf,text/plain,.md,audio/*", " multiple") : clip("إرفاق ملف صوتي يُفرَّغ إلى نص", "audio/*", ""));
    form.querySelector(".aiopts").insertAdjacentHTML("beforeend", `<div class="axf"><label for="axform">شكل الجواب</label><select data-o="form" id="axform">${so("generated", "بحسب السؤال", o.form)}${so("brief", "موجز مع مراجعه", o.form)}${so("jami", "جامع مفصّل", o.form)}${so("composed", "نصوص بألفاظها مع عزوها", o.form)}${so("guide", "روابط مواضع للقراءة", o.form)}</select></div>`);
    form.querySelector(".axpanel").insertAdjacentHTML("beforeend", `<details class="axopt"><summary>خيارات أدق</summary><div class="axmore">
        ${isAdmin() ? `<label>الخبير <a href="#/experts" class="mut" style="font-size:.85em">(سجل الخبراء)</a></label><select data-o="expert">${so("auto", "تلقائي (يُختار بحسب السؤال)", o.expert)}${(XR.experts || []).map(x => so(x.id, x.name + " — " + x.title, o.expert)).join("")}${so("off", "بلا خبير (المساعد العام)", o.expert)}</select>` : ""}
        ${mdl ? `<label>النموذج</label><select data-o="engine">${so("auto", "تلقائي (الأنسب للمهمة)", o.engine)}${E.claude !== false ? so("claude", "Claude — تحليل وتحرير عميق", o.engine) : ""}${E.gemini !== false ? so("gemini", "Gemini — سريع وطويل السياق", o.engine) : ""}${E.groq !== false ? so("groq", "نموذج مفتوح (Groq) — سريع", o.engine) : ""}</select>` : ""}
        <label>مصادر الإجابة</label><select data-o="src">${so("auto", "المصادر الثلاثة معًا بتوازن", o.src === "all" ? "auto" : o.src)}${so("dfirst", "مكتبة الدعوة أولًا ثم بقية المصادر", o.src)}${so("dawah", "مكتبة الدعوة السلفية فقط", o.src)}${so("turath", "المكتبة العامة فقط", o.src)}${so("ithra", "المصادر الإثرائية فقط", o.src)}</select>
        <label>أساس الجواب</label><select data-o="basis">${so("mix", "متوازن", o.basis)}${so("naql", "النقل من الكتب", o.basis)}${so("tahlil", "التحليل", o.basis)}${so("istintaj", "الاستنتاج", o.basis)}</select>
        ${web ? `<label>مصادر خارجية (أسماء مواقع)</label><input data-o="sites" dir="ltr" placeholder="dorar.net islamweb.net" value="${esc(o.sites)}"><label>أو روابط صفحات</label><textarea data-o="urls" rows="2" dir="ltr" placeholder="https://…">${esc(o.urls)}</textarea><small class="mut">المسموح: ${esc((c.webDomains || []).join("، "))}${c.webAnyDomain ? " وغيرها" : ""}</small>` : ""}
      </div></details><div class="axbar">${may(c, "stt", "ask_stt") && may(c, "tts", "ask_tts") && (window.SpeechRecognition || window.webkitSpeechRecognition) && window.speechSynthesis ? `<button type="button" class="btn s" data-act="axtalk" aria-pressed="false" title="تسأل بصوتك فيُرسل السؤال بعد سكوتك، ويُقرأ الجواب، ثم يعود الميكروفون للسؤال التالي">🗣 حوار صوتي</button>` : ""}${isAdmin() || can("ask_cfg") ? `<button type="button" class="btn s" data-act="axcfg">🛠 إعدادات المساعد</button>` : ""}</div>`);
    if (typeof aiOptLbl === "function") aiOptLbl();
    form.addEventListener("change", e => { const x = e.target.closest("[data-o]"); if (x) { const n = O(); n[x.dataset.o] = x.value; ls("o", n); } if (e.target.id === "axf") { addFiles([...e.target.files]); e.target.value = ""; } });
    form.addEventListener("input", e => { const x = e.target.closest("[data-o]"); if (x) { const n = O(); n[x.dataset.o] = x.value; ls("o", n); } });
    const ta = form.querySelector("[name=m]"); if (ta && vis) { ta.addEventListener("paste", e => { const f = [...(e.clipboardData || {}).files || []]; if (f.length) { e.preventDefault(); addFiles(f); } });
      form.addEventListener("dragover", e => e.preventDefault()); form.addEventListener("drop", e => { e.preventDefault(); addFiles([...e.dataTransfer.files]); }); }
  }
  // قراءة الإجابة وتصديرها
  function speak(t, btn, after) { if (!window.speechSynthesis) return toast("القراءة الصوتية غير مدعومة في هذا المتصفح");
    if (speechSynthesis.speaking) { speechSynthesis.cancel(); btn.textContent = "🔊 استمع"; return; }
    const parts = plainT(t).match(/[^.!؟\n]{1,220}[.!؟\n]?/g) || []; const v = speechSynthesis.getVoices().find(x => /^ar/i.test(x.lang));
    parts.forEach((p, i) => { const u = new SpeechSynthesisUtterance(p); u.lang = "ar-SA"; if (v) u.voice = v; u.rate = .95; if (i === parts.length - 1) u.onend = () => { btn.textContent = "🔊 استمع"; after && after(); }; speechSynthesis.speak(u); }); btn.textContent = "⏹ إيقاف"; if (!parts.length && after) after(); }
  const plainT = t => String(t).replace(/\[\[([^\]\s]+?):(\d+)\]\]/g, (x, id, p) => { const b = B(id); return b ? "(" + b.title + "، ص " + p + ")" : ""; }).replace(/[#*|`]/g, "").replace(/\n{3,}/g, "\n\n");
  function exportAns(t, kind) { const txt = plainT(t), name = "إجابة-المساعد-" + (MKT ? MKT.day() : "") ;
    if (kind === "md") return dl(name + ".md", t.replace(/\[\[([^\]\s]+?):(\d+)\]\]/g, (x, id, p) => { const b = B(id); return b ? `([${b.title}، ص ${p}](${location.origin}/#/book/${id}/${p}))` : ""; }), "text/markdown");
    const html = `<html dir="rtl"><head><meta charset="utf-8"><style>body{font-family:'Traditional Arabic',Amiri,serif;font-size:16pt;line-height:1.8}</style></head><body>${md(t)}<p style="color:#888">— المساعد العلمي، ${esc(SITENAME)}</p></body></html>`;
    if (kind === "doc") return dl(name + ".doc", html, "application/msword");
    navigator.clipboard.writeText(txt).then(() => toast("نُسخ النص"));
  }
  // يُضاف إلى شريط كل إجابة: استمع، وتصدير Word وMarkdown
  new MutationObserver(() => { document.querySelectorAll(".msg.a .mact:not([data-ax])").forEach(bar => { bar.dataset.ax = 1; const m = bar.closest(".msg"), idx = [...document.querySelectorAll("#msgs .msg")].indexOf(m), msg = (typeof CONV !== "undefined" && CONV && CONV.messages[idx]) || null, t = msg ? msg.content : (() => { const k = m.cloneNode(true); k.querySelectorAll(".mact,.xpb,button").forEach(x => x.remove()); return k.innerText; })();
      if (TALK) talkAns(bar); const mr = bar.querySelector(".mmore"); (mr || bar).insertAdjacentHTML(mr ? "beforebegin" : "beforeend", `<button class="btn s" data-act="axsay">🔊 استمع</button>`); (mr ? mr.lastElementChild : bar).insertAdjacentHTML("beforeend", `<button class="btn s" data-act="axdoc">تنزيل Word</button><button class="btn s" data-act="axmd">تنزيل Markdown</button>`); bar._t = t; });
    document.querySelectorAll("form.askbox:not([data-ax])").forEach(arm); }).observe(document.documentElement, { childList: true, subtree: true });
  let MIC = null;
  /* الحوار الصوتي (من أفكار «زاد»، docs/zad-study.md): دمج «اسأل بصوتك» و«🔊 استمع» القائمَين في حلقة واحدة:
     إملاء يُرسل السؤال بعد سكوت ثانيتين ← انتظار استقرار الجواب ← قراءته ← عودة الميكروفون؛ ويوقفه الزر نفسه أو مغادرة الصفحة. */
  let TALK = false, TT = null;
  const talkBtn = () => document.querySelector('[data-act="axtalk"]');
  function talkSet(on) { TALK = on; const b = talkBtn(); if (b) { b.setAttribute("aria-pressed", on); b.classList.toggle("p", on); b.textContent = on ? "⏹ أنهِ الحوار" : "🗣 حوار صوتي"; }
    if (!on) { clearTimeout(TT); if (MIC) { MIC.stop(); MIC = null; } if (window.speechSynthesis) speechSynthesis.cancel(); } }
  function talkListen() { if (!TALK) return; const ta = document.querySelector(".askbox [name=m]"); if (!ta || typeof VOICE === "undefined") return talkSet(false);
    if (!ta.isConnected || !document.querySelector("#msgs")) return talkSet(false);
    toast("🎤 تكلّم بسؤالك…"); MIC = VOICE.dictate(ta, { submit: true, silence: 2000, wait: 15000, onError: m => { toast("🎤 " + m); talkSet(false); }, onEnd: () => { MIC = null; } }); }
  function talkAns(bar) { clearTimeout(TT); const m0 = bar.closest(".msg"); let last = m0 ? m0.innerText.length : 0;
    const chk = () => { if (!TALK) return; const all = document.querySelectorAll("#msgs .msg.a .mact"), b = all[all.length - 1], m = b && b.closest(".msg"), n = m ? m.innerText.length : 0;
      if (n !== last) { last = n; TT = setTimeout(chk, 1200); return; } const sb = b && b.querySelector('[data-act="axsay"]'); if (!sb) return talkListen(); speak(b._t, sb, () => setTimeout(talkListen, 400)); };
    TT = setTimeout(chk, 1200); }
  addEventListener("popstate", () => TALK && talkSet(false)); addEventListener("hashchange", () => TALK && talkSet(false));
  document.addEventListener("click", async e => { const el = e.target.closest("[data-act^=ax]"); if (!el) return; const a = el.dataset.act;
    if (a === "axrm") { ATT.splice(+el.dataset.i, 1); paint(); }
    else if (a === "axsay") speak(el.closest(".mact")._t, el); else if (a === "axdoc") exportAns(el.closest(".mact")._t, "doc"); else if (a === "axmd") exportAns(el.closest(".mact")._t, "md");
    else if (a === "axmic") { const ta = document.querySelector(".askbox [name=m]"); if (MIC) { MIC.stop(); return; } el.classList.add("on"); el.innerHTML = `<span class="vmic on">${VOICE.MIC}</span> أنهِ التسجيل`;
      MIC = VOICE.dictate(ta, { append: true, onError: m => toast("🎤 " + m), onEnd: () => { MIC = null; el.classList.remove("on"); el.innerHTML = `<span class="vmic">${VOICE.MIC}</span> اسأل بصوتك`; } }); }
    else if (a === "axtalk") { if (TALK) return talkSet(false); if (typeof VOICE === "undefined" && window.MODS && MODS.one) await MODS.one("voice.js"); talkSet(true); talkListen(); }
    else if (a === "axcfg") panel(); });
  // لوحة إعدادات المساعد (للمدير)
  async function panel() { const c = JSON.parse(JSON.stringify(await cfg())), F = c.features || {}, L = c.limits || {}, E = c.engines || {};
    const FN = [["vision", "رفع الصور والملفات وتحليلها"], ["stt", "البحث والسؤال بالصوت (تفريغ الصوت)"], ["tts", "قراءة الإجابات صوتيًّا"], ["web", "المصادر الخارجية (مواقع وروابط)"], ["models", "اختيار النموذج"], ["export", "التصدير (Word وMarkdown)"]];
    const sel = (k, v) => `<select data-f="${k}">${[["all", "لكل الأعضاء"], ["perm", "لمن أفوّضه"], ["staff", "للإدارة فقط"], ["off", "موقوفة"]].map(([x, l]) => `<option value="${x}"${v === x ? " selected" : ""}>${l}</option>`).join("")}</select>`;
    openSheet("إعدادات المساعد العلمي والتقني", `<p class="mut">تُحفظ في data/ask-config.json وتسري خلال دقيقتين. التفويض للأعضاء من <a href="#/perms">صلاحيات التفويض</a> (ask_vision وask_web وask_models).</p>
      <h4>الخدمات والخصائص</h4>${FN.map(([k, n]) => `<div class="row"><span style="flex:1">${n}</span>${sel(k, F[k] || "perm")}</div>`).join("")}
      <h4>النماذج المتاحة</h4>${["claude", "gemini", "groq"].map(k => `<label class="chk"><input type="checkbox" data-e="${k}"${E[k] !== false ? " checked" : ""}> ${k}</label>`).join(" ")}
      <label>النموذج الافتراضي</label><select id="axde">${["auto", "claude", "gemini", "groq"].map(k => `<option${c.defaultEngine === k ? " selected" : ""}>${k}</option>`).join("")}</select>
      <h4>المصادر الخارجية المأذونة</h4><textarea id="axwd" rows="3" dir="ltr">${esc((c.webDomains || []).join("\n"))}</textarea><label class="chk"><input type="checkbox" id="axany"${c.webAnyDomain ? " checked" : ""}> السماح بأي موقع يختاره العضو</label>
      <h4>حدود الأسئلة في الساعة</h4><div class="row">${[["member", "العضو"], ["perm", "المفوَّض"], ["staff", "الإدارة"]].map(([k, n]) => `<label>${n} <input type="number" min="1" data-l="${k}" value="${L[k] || 20}" style="width:80px"></label>`).join("")}</div>
      <h4>توجيهات الإدارة للمساعد (تُضاف إلى تعليماته)</h4><textarea id="axex" rows="4">${esc(c.extra || "")}</textarea>
      <p><button class="btn p" id="axsave">حفظ الإعدادات</button> <span id="axst" class="mut"></span></p>`, () => {
      document.getElementById("axsave").onclick = async () => { const P = document.getElementById("sheetB") || document;
        P.querySelectorAll("[data-f]").forEach(x => F[x.dataset.f] = x.value); P.querySelectorAll("[data-e]").forEach(x => E[x.dataset.e] = x.checked); P.querySelectorAll("[data-l]").forEach(x => L[x.dataset.l] = +x.value || 20);
        Object.assign(c, { features: F, engines: E, limits: L, defaultEngine: document.getElementById("axde").value, webDomains: document.getElementById("axwd").value.split(/\s+/).filter(Boolean), webAnyDomain: document.getElementById("axany").checked, extra: document.getElementById("axex").value.trim() });
        const st = document.getElementById("axst"); st.textContent = "جارٍ الحفظ…"; try { await GH.editJSON("data/ask-config.json", () => c, "المساعد العلمي: تحديث الإعدادات"); CFG_ = c; st.textContent = "✓ حُفظ"; } catch (e) { st.textContent = "تعذّر: " + (e.message || e); } }; }); }
  return { take, addFiles, cfg, xreg, form: () => O().form };
})();

/* التعلّم من المحادثات (ASKL): يُرسل السؤال والجواب ومراجعه بلا هوية العضو، ثم تقييمه 👍/👎 وتصحيحه إن شاء؛
   ومنها يستخلص «العقل المتعلّم» الأسئلة المتكررة الموثقة والدروس والفجوات. وللعضو إيقاف المشاركة من الزر نفسه. */
const ASKL = (() => {
  const on = () => { try { return localStorage.getItem("askl_off") !== "1"; } catch (e) { return true; } };
  const post = b => { if (!on() || !Auth.token) return Promise.resolve(); return fetch(CFG.askEndpoint, { method: "POST", headers: { "content-type": "application/json", Authorization: "Bearer " + Auth.token }, body: JSON.stringify(Object.assign({ op: "learn" }, b)) }).catch(() => {}); };
  function log(m, q, o) {
    if (!m || !q || !m.content || m.content.length < 30) return; m.lid = Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    const refs = [...new Set([...m.content.matchAll(/\[\[([^\]\s]+?:\d+)\]\]/g)].map(x => x[1]))];
    post({ id: m.lid, q: String(q).slice(0, 2000), a: m.content.slice(0, 6000), mode: (o && o.mode) || "", eng: (o && o.meta && o.meta.engine) || "", mdl: (o && o.meta && o.meta.model) || "", ms_total: (o && o.meta && o.meta.ms) || 0, refs, searches: (o && o.searches) || [] });
  }
  function bar(m) {
    const w = document.createElement("span"); w.className = "askl"; if (!m || !m.lid) return w;
    const up = document.createElement("button"), dn = document.createElement("button"); up.className = dn.className = "btn s"; up.textContent = "👍"; dn.textContent = "👎"; up.title = "جواب جيد"; dn.title = "فيه خطأ أو نقص";
    up.setAttribute("aria-label", "جواب جيد"); dn.setAttribute("aria-label", "فيه خطأ أو نقص");
    const done = (b, t) => { up.disabled = dn.disabled = true; b.classList.add("on"); toast(t); };
    up.onclick = () => { m.vote = 1; post({ id: m.lid, vote: 1 }); done(up, "شكرًا؛ يتعلم المساعد من تقييمك"); };
    dn.onclick = () => { const n = prompt("ما الخطأ أو النقص؟ (تصحيحك يعلّم المساعد؛ اختياري)", "") ; if (n === null) return; m.vote = -1; post({ id: m.lid, vote: -1, note: String(n || "").slice(0, 1000) }); done(dn, "شكرًا؛ سيُراجَع ويتعلم المساعد منه"); };
    if (m.vote) (m.vote > 0 ? up : dn).classList.add("on"), up.disabled = dn.disabled = true;
    const off = document.createElement("button"); off.className = "btn s mut"; off.textContent = on() ? "إيقاف مشاركة محادثاتي" : "مشاركة محادثاتي متوقفة";
    off.title = "تُرسل الأسئلة والأجوبة بلا اسمك ولا بريدك ليتعلم منها المساعد"; off.onclick = () => { try { localStorage.setItem("askl_off", on() ? "1" : "0"); } catch (e) { } off.textContent = on() ? "إيقاف مشاركة محادثاتي" : "مشاركة محادثاتي متوقفة"; };
    w.append(up, dn, off); return w;
  }
  return { log, bar, on };
})();
