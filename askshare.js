/* مشاركة إجابات المساعد العلمي (ق-٩١، طلب المدير ١ يناير ٢٠٢٧): زر «مشاركة» تحت كل إجابة.
   رابط (#/ask/s/<id>) يفتح السؤال وجوابه في صفحة المساعد لأي زائر بلا حساب ولا حصة، ومنشور نصي لفيسبوك وغيره، وصور مصممة، وملف PDF أو Word.
   الأشكال كلها بمصادرها مرقمة، ومعها تنبيهات المساعد نفسها وأنها إجابة آلية ليست فتوى.
   لا يُنشأ رابط إلا بطلب العضو، وبختم الخادم على الجواب (lib/ask-share.js)، فلا يُنشر باسم المكتبة ما لم يكتبه المساعد. */
const ASKSH = (() => {
  const DISC = "إجابة آلية كتبها «المساعد العلمي» من نصوص المكتبة، وليست فتوى؛ فراجع مصادرها.";
  const CAV = /^> ?(تنبيه|نُقل عن صورة|نص «|جواب جاهز)/, DROP = /^> ?(من ذاكرة جهازك|انقطع الجواب)/;
  const NOSRC = "> تنبيه: لم يجد المساعد في مصادر المكتبة ما يوثّق جواب هذا السؤال، فما يليه غير موثّق منها.";
  const BADQ = "> تنبيه توثيق: في هذا الجواب نقل لم يُطابَق حرفيًّا في النصوص المسترجعة؛ تحقق منه في الكتاب قبل الاعتماد عليه.";
  const core = m => m.sv ? m.content.slice(m.sv.i, m.sv.i + m.sv.n) : m.content;
  function qOf(m) { const M = (CONV && CONV.messages) || [], i = M.indexOf(m); for (let k = i - 1; k >= 0; k--) if (M[k].role === "user") return M[k]; return null; }
  const showQ = u => u ? String(u.display || u.content || "").split("\n\nالنص المطلوب (المرجع ")[0].trim() : "";

  // ———— الجواب مقسمًا: كتل النص، والمصادر مرقمة بترتيب ورودها، والتنبيهات ————
  function parts(m) {
    const notes = [], rest = [];
    String(m.content).split("\n").forEach(l => DROP.test(l) ? 0 : CAV.test(l) ? notes.push(l.replace(/^> ?/, "").replace(/ وللتوسع اكتب:.*$/, "")) : rest.push(l));
    const src = [], ix = new Map();
    const inl = s => s.replace(/\*\*(.+?)\*\*/g, "$1").replace(/`/g, "").replace(/\s*\[\[([^\]\s]+?):(\d+)\]\]/g, (x, id, p) => {
      const b = B(id), k = id + ":" + p; if (!b || +p < 1 || (b.n && +p > b.n)) return "";
      if (!ix.has(k)) { const au = (A(b.authorId) || {}).name || "", pl = b.n > 1 || !isArt(b) ? toAr(PL(b, +p - 1) || "ص " + p) : ""; src.push({ t: b.title, x: [au, pl].filter(Boolean).join("، "), u: siteLink("book/" + id + "/" + p) }); ix.set(k, src.length); }
      return "\u00a0(" + toAr(ix.get(k)) + ")"; }).replace(/\)\s+\((?=[٠-٩]+\))/g, "،\u00a0").trim();  // مسافة لا ينكسر عندها السطر
    const out = []; aiSplit(rest.join("\n")).body.split("\n").forEach(l => {
      if (!l.trim() || /^\s*\|[\s:|-]+\|\s*$/.test(l) || /^\s*-{3,}\s*$/.test(l)) return; let x;
      if ((x = /^#{1,4}\s+(.*)/.exec(l))) out.push(["h", inl(x[1])]);
      else if ((x = /^\s*[-*•]\s+(.*)/.exec(l))) out.push(["li", inl(x[1])]);
      else if (/^\s*\|.*\|\s*$/.test(l)) out.push(["li", l.trim().slice(1, -1).split("|").map(c => inl(c.trim())).filter(Boolean).join(" — ")]);
      else out.push(["p", inl(l.replace(/^>\s?/, ""))]);
    });
    return { q: showQ(qOf(m)), blocks: out.filter(b => b[1]), src, notes };
  }
  const readyUrl = m => m.rq ? siteLink("ask?rq=" + encodeURIComponent(m.rq)) : "";
  const urlOf = m => m.share ? siteLink("ask/s/" + m.share) : readyUrl(m);

  // ———— منشور نصي (فيسبوك وتليجرام وواتساب لا تعرض تنسيق Markdown) ————
  function post(m) { const d = parts(m), u = urlOf(m);
    return [d.q ? "❓ " + d.q : "", ...d.blocks.map(([k, t], i) => (k === "li" ? (i && d.blocks[i - 1][0] === "li" ? "\u0001" : "") + "• " + t : k === "h" ? "◾ " + t : t)), d.src.length ? "📚 المصادر:\n" + d.src.map((s, i) => toAr(i + 1) + ". " + s.t + (s.x ? "، " + s.x : "")).join("\n") : "", ...d.notes.map(n => "⚠️ " + n), DISC, u ? "🔗 الإجابة بروابط مصادرها: " + u : "🔗 المساعد العلمي: " + siteLink("ask"), SITENAME].filter(Boolean).join("\n\n").replace(/\n\n\u0001/g, "\n"); }

  // ———— ملف PDF أو Word: كل مصدر وكل رقم رابط حي مطلق ————
  function docHtml(m) { const d = parts(m), u = urlOf(m) || siteLink("ask"), L = (h, t) => `<a href="${esc(h)}">${t}</a>`;
    const num = t => esc(t).replace(/\(([٠-٩]+(?:،\s[٠-٩]+)*)\)/g, (x, g) => { const ns = g.split(/،\s/).map(n => [n, d.src[+n.replace(/[٠-٩]/g, c => "٠١٢٣٤٥٦٧٨٩".indexOf(c)) - 1]]); return ns.every(n => n[1]) ? "(" + ns.map(n => L(n[1].u, n[0])).join("، ") + ")" : x; });
    let h = "", ul = false; d.blocks.forEach(([k, t]) => { if ((k === "li") !== ul) { h += ul ? "</ul>" : "<ul>"; ul = !ul; } h += k === "li" ? `<li>${num(t)}</li>` : k === "h" ? `<h2>${L(u, esc(t))}</h2>` : `<p>${num(t)}</p>`; }); if (ul) h += "</ul>";
    return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${esc(fname(d.q))}</title><link rel="stylesheet" href="${location.origin}/assets/fonts/fonts.css"><style>@page{size:A4;margin:18mm 16mm}body{font-family:"SDSL Amiri",Amiri,"Traditional Arabic",serif;font-size:15pt;line-height:1.8;color:#14231f;direction:rtl}a{color:#0f5c4d;text-decoration:none}.top{border-bottom:2px solid #b88a2e;padding-bottom:6px;color:#0f5c4d;font-size:12pt}h1{font-size:20pt;line-height:1.6;color:#0f5c4d;margin:12px 0}h2{font-size:16pt;margin:14px 0 4px;break-after:avoid}p{margin:0 0 8px;text-align:justify}li{margin-bottom:5px}ol li{font-size:13pt}.nt{border-right:3px solid #b88a2e;padding-right:10px;font-size:12pt}.ft{border-top:1px solid #d6dfda;margin-top:16px;padding-top:8px;font-size:12pt;color:#46544f}</style></head><body>
<div class="top">${L(siteLink("ask"), "المساعد العلمي")} — ${L(siteLink(""), esc(SITENAME))}</div>${d.q ? `<h1>${L(u, esc(d.q))}</h1>` : ""}${d.notes.map(n => `<p class="nt">${esc(n)}</p>`).join("")}${h}${d.src.length ? `<h2>${L(u, "المصادر")}</h2><ol>${d.src.map(s => `<li>${L(s.u, esc(s.t) + (s.x ? "، " + esc(s.x) : ""))}</li>`).join("")}</ol>` : ""}<p class="ft">${DISC}<br>${L(u, esc(u))}</p></body></html>`; }
  const fname = q => ("المساعد العلمي - " + (q || "إجابة")).replace(/[\\/:*?"<>|\n«»؟]/g, " ").replace(/\s+/g, " ").trim().slice(0, 70);
  async function pdf(m) { const fr = document.createElement("iframe"); fr.style.cssText = "position:fixed;width:0;height:0;border:0;left:-9999px"; document.body.appendChild(fr);
    const D = fr.contentDocument; D.open(); D.write(docHtml(m)); D.close(); await new Promise(r => setTimeout(r, 400)); try { await D.fonts.ready; } catch (e) { }
    const t = document.title; document.title = fname(parts(m).q); fr.contentWindow.focus(); fr.contentWindow.print(); setTimeout(() => { document.title = t; }, 1500); setTimeout(() => fr.remove(), 60e3); }

  // ———— الصور: بطاقات ١٠٨٠×١٣٥٠ تُقسَّم عليها الإجابة كاملة ومصادرها ————
  const W = 1080, H = 1350, MX = 76, TOP = 178, BOT = H - 124, MAXP = 10, F = '"SDSL Amiri",Amiri,serif';
  const ST = { q: [46, 1.6, 700, "#fff"], h: [42, 1.6, 700, "#0f5c4d"], p: [36, 1.72, 400, "#14231f"], li: [36, 1.72, 400, "#14231f"], sh: [38, 1.6, 700, "#0f5c4d"], s: [29, 1.65, 400, "#14231f"], n: [28, 1.65, 400, "#6b4d0c"] };
  function wrap(g, t, w) { const L = []; let c = ""; for (const x of t.split(/[ \n\t]+/)) { const n = c ? c + " " + x : x; if (c && g.measureText(n).width > w) { L.push(c); c = x; } else c = n; } if (c) L.push(c); return L; }
  const font = (k, z) => ST[k][2] + " " + ST[k][0] * z + "px " + F;
  // أكبر خط يعطي أقل عدد من الصور: فلا تنفرد أسطر قليلة بصورة شبه فارغة
  function layout(d) { let best = null; for (const z of [1, .94, .88]) { const p = flowAll(d, z); p.z = z; if (!best || p.length < best.length) best = p; } return best; }
  function flowAll(d, z) {
    const g = document.createElement("canvas").getContext("2d"); g.direction = "rtl"; const pages = [[]]; let y = TOP;
    const np = () => { pages.push([]); y = TOP; }, put = o => pages[pages.length - 1].push(Object.assign(o, { y }));
    if (d.q) { g.font = font("q", z); const all = wrap(g, d.q, W - 2 * MX - 60), L = all.slice(0, 7); if (all.length > 7) L[6] += "…"; const lh = ST.q[0] * z * ST.q[1]; put({ box: L.length * lh + 44, lines: L, lh }); y += L.length * lh + 44 + 30; }
    const flow = (k, t, gap) => { g.font = font(k, z); const lh = ST[k][0] * z * ST[k][1], ind = k === "li" ? 38 : 0, L = wrap(g, t, W - 2 * MX - ind);
      if (y + lh * (k === "h" || k === "sh" ? 2.6 : 1) > BOT) np();  // لا يبقى عنوان وحده آخر الصورة
      L.forEach((l, i) => { if (y + lh > BOT) np(); put({ k, t: l, ind, dot: k === "li" && !i }); y += lh; }); y += gap; };
    d.blocks.forEach(([k, t]) => flow(k, t, k === "h" ? 2 : 14));
    const body = pages.length, tail = p => { if (d.src.length) { flow("sh", "المصادر", 2); d.src.forEach((s, i) => flow("s", toAr(i + 1) + ". " + s.t + (s.x ? "، " + s.x : ""), 4)); y += 10; } p.forEach(n => flow("n", n, 6)); };
    tail(d.notes.concat(DISC));
    if (pages.length <= MAXP) return pages;
    // الجواب الطويل جدًّا: أوله ثم إحالة صريحة إلى تمامه، مع بقاء المصادر والتنبيهات
    const need = pages.length - body + 1, keep = Math.max(1, MAXP - need); pages.length = Math.min(keep, body); np(); flow("sh", d.link ? "لهذا الجواب تتمة؛ تجدها كاملة في الرابط." : "اختُصر الجواب هنا لطوله.", 16); tail(d.notes.concat(DISC)); return pages;
  }
  let LOGO = null;
  const logo = () => LOGO || (LOGO = new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = "assets/logo-sdsl.png"; }));
  async function images(m) {
    try { await Promise.all([document.fonts.load("400 36px \"SDSL Amiri\"", "نص"), document.fonts.load("700 36px \"SDSL Amiri\"", "نص")]); } catch (e) { }
    const d = Object.assign(parts(m), { link: !!m.share }), lg = await logo(), pages = layout(d), url = (m.share ? urlOf(m) : siteLink("ask")).replace(/^https?:\/\//, ""), out = [];
    for (let i = 0; i < pages.length; i++) {
      const cv = document.createElement("canvas"); cv.width = W; cv.height = H; const g = cv.getContext("2d"); g.direction = "rtl"; g.textAlign = "right"; g.textBaseline = "alphabetic";
      g.fillStyle = "#fbfaf5"; g.fillRect(0, 0, W, H); g.fillStyle = "#b88a2e"; g.fillRect(0, 0, W, 10);
      if (lg) { const s = 92; g.drawImage(lg, W - MX - s, 40, s, s * lg.height / lg.width); }
      const hx = W - MX - (lg ? 112 : 0); g.fillStyle = "#0f5c4d"; g.font = "700 38px " + F; g.fillText("المساعد العلمي", hx, 84); g.fillStyle = "#46544f"; g.font = "400 26px " + F; g.fillText(SITENAME, hx, 124);
      if (pages.length > 1) { g.textAlign = "left"; g.font = "400 28px " + F; g.fillText(toAr(i + 1) + " من " + toAr(pages.length), MX, 100); g.textAlign = "right"; }
      for (const o of pages[i]) {
        if (o.box) { g.fillStyle = "#0f5c4d"; g.beginPath(); g.roundRect ? g.roundRect(MX - 20, o.y, W - 2 * MX + 40, o.box, 22) : g.rect(MX - 20, o.y, W - 2 * MX + 40, o.box); g.fill(); g.fillStyle = "#fff"; g.font = font("q", pages.z); o.lines.forEach((l, j) => g.fillText(l, W - MX - 20, o.y + 22 + o.lh * (j + .7))); continue; }
        const s = ST[o.k], lh = s[0] * pages.z * s[1]; g.fillStyle = s[3]; g.font = font(o.k, pages.z); g.fillText(o.t, W - MX - o.ind, o.y + lh * .7);
        if (o.dot) { g.fillStyle = "#b88a2e"; g.beginPath(); g.arc(W - MX - 12, o.y + lh * .52, 6, 0, 7); g.fill(); }
      }
      g.fillStyle = "#d6dfda"; g.fillRect(MX, H - 96, W - 2 * MX, 2); g.fillStyle = "#0f5c4d"; g.font = "400 28px " + F; g.textAlign = "center"; g.direction = "ltr"; g.fillText(url, W / 2, H - 48);
      out.push(new File([await new Promise(r => cv.toBlob(r, "image/png"))], fname(d.q) + (pages.length > 1 ? " " + (i + 1) : "") + ".png", { type: "image/png" }));
    }
    return out;
  }

  // ———— لوحة المشاركة ————
  const api = async b => { const r = await apiFetch("api/askshare", { method: "POST", headers: { "content-type": "application/json", Authorization: "Bearer " + (Auth.token || "") }, body: JSON.stringify(b) }); let j = {}; try { j = await r.json(); } catch (e) { } if (!r.ok) throw new Error(j.message || j.error || "تعذّر التنفيذ، أعد المحاولة."); return j; };
  const copy = async (t, ok) => { try { await navigator.clipboard.writeText(t); toast(ok); } catch (e) { toast("تعذّر النسخ؛ حدّد النص وانسخه."); } };
  const button = m => { const b = document.createElement("button"); b.type = "button"; b.className = "btn s p"; b.textContent = "مشاركة"; b.onclick = () => open(m); return b; };
  function linkHtml(m) { const u = urlOf(m);
    if (!u) return m.sv ? (Auth.user ? `<p>ينشر الرابط السؤال والجواب بلا اسمك، ويقرؤه كل من وصل إليه بلا حساب. فلا تنشئه لسؤال فيه ما يخصك.</p><button type="button" class="btn p" data-sh="make">أنشئ رابط الإجابة</button>` : `<p>سجّل الدخول لتنشئ رابطًا.</p>`)
      : `<p>لا يُنشأ رابط لهذه الإجابة؛ لأنها أقدم من هذه الخدمة أو لم تكتمل. أعد السؤال ثم شارك الجواب الجديد، أو انشرها بالأشكال التالية.</p>`;
    const e = encodeURIComponent(u), t = encodeURIComponent(showQ(qOf(m)).slice(0, 200));
    return `<input class="shurl" readonly dir="ltr" value="${esc(u)}" aria-label="رابط الإجابة"><div class="row shr"><button type="button" class="btn p" data-sh="copy">انسخ الرابط</button>${navigator.share ? `<button type="button" class="btn" data-sh="native">مشاركة…</button>` : ""}<a class="btn" target="_blank" rel="noopener" href="https://www.facebook.com/sharer/sharer.php?u=${e}">فيسبوك</a><a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text=${t}%0A${e}">واتساب</a><a class="btn" target="_blank" rel="noopener" href="https://t.me/share/url?url=${e}&text=${t}">تليجرام</a><a class="btn" target="_blank" rel="noopener" href="https://x.com/intent/post?url=${e}&text=${t}">إكس</a></div>${m.shareMine ? `<button type="button" class="btn s" data-sh="del">ألغِ الرابط</button>` : ""}`; }
  function open(m) { let files = [], urls = [];
    openSheet("مشاركة الإجابة", `<div class="askshr" id="askshr"><section><h4>رابط يفتح الإجابة</h4><div id="shl"></div></section>
      <section><h4>منشور نصي</h4><textarea id="shp" rows="7" aria-label="نص المنشور"></textarea><div class="row shr"><button type="button" class="btn p" data-sh="pcopy">انسخ المنشور</button>${navigator.share ? `<button type="button" class="btn" data-sh="pshare">مشاركة…</button>` : ""}</div></section>
      <section><h4>صور</h4><div id="shi"><button type="button" class="btn p" data-sh="img">جهّز الصور</button></div></section>
      <section><h4>ملف</h4><div class="row shr"><button type="button" class="btn p" data-sh="pdf">PDF</button><button type="button" class="btn" data-sh="doc">Word</button></div></section></div>`, () => {
      const box = $("#askshr"), paint = () => { $("#shl").innerHTML = linkHtml(m); $("#shp").value = post(m); urls.forEach(u => URL.revokeObjectURL(u)); urls = []; files = []; $("#shi").innerHTML = `<button type="button" class="btn p" data-sh="img">جهّز الصور</button>`; };
      paint();
      box.onclick = async e => { const b = e.target.closest("[data-sh]"); if (!b) return; const k = b.dataset.sh;
        try {
          if (k === "copy") await copy(urlOf(m), "نُسخ الرابط");
          else if (k === "native") await navigator.share({ title: showQ(qOf(m)), url: urlOf(m) });
          else if (k === "pcopy") await copy($("#shp").value, "نُسخ المنشور، فألصقه حيث شئت");
          else if (k === "pshare") await navigator.share({ text: $("#shp").value });
          else if (k === "pdf") await pdf(m);
          else if (k === "doc") await dl(fname(parts(m).q) + ".doc", docHtml(m), "application/msword");
          else if (k === "make") { b.disabled = true; b.textContent = "ينشئ الرابط…"; const u = qOf(m), c = m.content, j = await api({ q: u ? u.content : "", a: core(m), sg: m.sv.s, mode: CONV.mode, nosrc: /(^|\n)> تنبيه: لم يجد المساعد/.test(c), badq: /(^|\n)> (تنبيه توثيق|نُقل عن صورة)/.test(c) }); m.share = j.id; m.shareMine = j.mine; paint(); if (Auth.user && CONV && !CONV.shared) Chats.save(CONV).catch(() => { }); }
          else if (k === "del") { if (!confirm("يتوقف الرابط عند كل من وصل إليه. أتلغيه؟")) return; b.disabled = true; await api({ op: "del", id: m.share }); delete m.share; delete m.shareMine; paint(); toast("أُلغي الرابط"); if (Auth.user && CONV && !CONV.shared) Chats.save(CONV).catch(() => { }); }
          else if (k === "img") { b.disabled = true; b.textContent = "يرسم الصور…"; files = await images(m); if (!document.contains(box)) return; urls = files.map(f => URL.createObjectURL(f)); const can = navigator.canShare && navigator.canShare({ files });
            $("#shi").innerHTML = `<div class="shimg">${urls.map((u, i) => `<img src="${u}" alt="صورة ${toAr(i + 1)} من ${toAr(urls.length)}">`).join("")}</div><div class="row shr">${can ? `<button type="button" class="btn p" data-sh="ishare">شارك الصور</button>` : ""}<button type="button" class="btn${can ? "" : " p"}" data-sh="isave">${files.length > 1 ? "احفظ الصور (" + toAr(files.length) + ")" : "احفظ الصورة"}</button></div>`; }
          else if (k === "ishare") await navigator.share({ files });
          else if (k === "isave") for (const f of files) { await dl(f.name, f); await new Promise(r => setTimeout(r, 350)); }
        } catch (x) { if (x && x.name === "AbortError") return; toast(x.message || "تعذّر التنفيذ، أعد المحاولة."); if (k === "make") { b.disabled = false; b.textContent = "أنشئ رابط الإجابة"; } else if (k === "del") b.disabled = false; else if (k === "img") { b.disabled = false; b.textContent = "جهّز الصور"; } } };
    }); }

  // ———— فتح الرابط: محادثة فيها السؤال وجوابه، يتابعها من شاء ————
  const fail = (t, retry) => { view(`<div class="aiwrap"><div class="note">${esc(t)}</div><p class="row">${retry ? `<button type="button" class="btn p" id="shre">أعد المحاولة</button>` : ""}<a class="btn${retry ? "" : " p"}" href="#/ask?new=1">اسأل المساعد العلمي</a></p></div>`); const b = $("#shre"); if (b) b.onclick = () => window.route ? route() : location.reload(); return "stop"; };
  async function route_(q) {
    const P = parse().p, id = P[1] === "s" && P[2] ? String(P[2]) : "", rq = !id && q.rq ? String(q.rq) : "", key = id || (rq && "rq:" + rq);
    if (!key) { if (CONV && CONV.shared && CONV.messages.length <= 2) CONV = null; return null; }
    if (CONV && CONV.shared === key) return CONV;
    let msgs, mode = "ask", at = "";
    if (!ARTS_IDX.length) { try { const j = await loadArticleIndex(); if (!ARTS_IDX.length) { ARTS_IDX = (j.items || []).map(artFromIdx); merge(); } } catch (e) { } }  // روابط المقالات في الجواب
    if (id) {
      let r; try { r = await apiFetch("api/askshare?id=" + encodeURIComponent(id)); } catch (e) { return fail("تعذّر فتح الإجابة. تأكد من الاتصال بالإنترنت.", true); }
      if (r.status === 404) return fail("هذه الإجابة غير متاحة: أُلغي رابطها أو لم يكتمل نسخه."); if (!r.ok) return fail("تعذّر فتح الإجابة الآن.", true);
      const x = await r.json(); mode = SS.MODES[x.mode] ? x.mode : "ask"; at = x.at;
      msgs = [{ role: "user", content: x.q, display: x.q }, { role: "assistant", content: (x.nosrc ? NOSRC + "\n\n" : "") + (x.badq ? BADQ + "\n\n" : "") + (typeof scanNote === "function" && scanNote(x.a) ? scanNote(x.a).trim() + "\n\n" : "") + x.a, share: id }];
    } else {
      const L = await SX.ready(rq, "", null).catch(() => null); if (!L) { q.q = rq; return null; }  // بطاقة تغيّرت: يبقى السؤال مكتوبًا في الخانة
      msgs = [{ role: "user", content: rq, display: rq }, { role: "assistant", content: SX.readyText(L, rq), rq }];
    }
    const now = parse(); if (now.p[0] !== P[0] || (id ? now.p[2] !== id : now.q.rq !== rq)) return "stop";  // انتقل القارئ أثناء التحميل
    CONV = newConv(); Object.assign(CONV, { title: msgs[0].display.slice(0, 70), mode, messages: msgs, shared: key, sharedAt: at }); return CONV;
  }
  const banner = () => `<div class="note shban">إجابة مشارَكة من المساعد العلمي${CONV.sharedAt ? "، " + esc(fmtDate(String(CONV.sharedAt).slice(0, 10))) : ""}. اكتب في الخانة أسفلها لتستزيد أو لتسأل سؤالك.${isAdmin() && !/^rq:/.test(CONV.shared) ? ` <button type="button" class="btn s" data-act="shhide">احجب هذه الإجابة</button>` : ""}</div>`;
  document.addEventListener("click", async e => { const b = e.target.closest('[data-act="shhide"]'); if (!b || !CONV || !confirm("تُحجب الإجابة عن كل الزوار. أتحجبها؟")) return; b.disabled = true; try { await api({ op: "hide", id: CONV.shared }); CONV = null; fail("حُجبت الإجابة. قد تبقى دقائق في معاينات المواقع الأخرى."); } catch (x) { b.disabled = false; toast(x.message); } });
  return { button, open, route: route_, banner, parts, post, docHtml, images, layout };
})();
