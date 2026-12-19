/* التعريف بالرواة (طلب المدير ١٣ ديسمبر ٢٠٢٦، ق-Q16): يميّز أسماء الرواة في أسانيد الأحاديث، وعند الضغط على الاسم تُفتح نافذة بترجمته.
   المصدر: data/rijal (tools/rijal-index.py، بلا نموذج): «تقريب التهذيب» لابن حجر الآن، و«تهذيب الكمال» للمزي حين يُستورد، وما يُضاف بعدهما من كتب الرجال.
   التعيين بالاسم كما ورد في الإسناد: يُقدَّم من روى له صاحب الكتاب الذي فيه الحديث، ثم أشهر من يحمل الاسم؛ ويُعرض معه من يشاركه فيه، فلا ندّعي تعيينًا قاطعًا.
   البيانات (نحو ٦٥٠ك.ب مضغوطة) لا تُحمَّل إلا حين يُفتح إسناد. */
const RIJAL = (() => {
  let P = null;
  const load = () => P || (P = Promise.all(["data/rijal/k.json", "data/rijal/r.json"].map(u => fetch(u).then(r => r.ok ? r.json() : null).catch(() => null)))
    .then(([k, r]) => ({ k: k || {}, r: (r && r.r) || [], src: (r && r.src) || "" })));
  const DIA = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/g;
  // التطبيع نفسه في tools/rijal-index.py (nz)
  const nz1 = w => w.replace(DIA, "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ؤ/g, "و").replace(/ئ/g, "ي").replace(/[^ء-ي]/g, "");
  const JOIN = new Set(["عبد", "عبيد", "ابو", "ابي", "ابا", "ابن", "ذو", "ذي", "ام", "بنت"]);
  const units = ws => { const o = []; for (let i = 0; i < ws.length; i++) { if (JOIN.has(ws[i]) && i + 1 < ws.length && ws[i + 1] !== "بن") { o.push(ws[i] + " " + ws[i + 1]); i++; } else o.push(ws[i]); } return o; };
  // صيغ الأداء وما في معناها: تفصل بين الرواة ولا تكون جزءًا من الاسم
  const SEP = new Set("حدثنا حدثني حدثه حدثهم اخبرنا اخبرني اخبره انبانا انباني نبانا ثنا نا انا عن سمعت سمعنا سمع سمعه قال قالت قالا قالوا يقول تقول يحدث ان انه انها انهم يعني يرفعه رفعه مرفوعا موقوفا كلاهما جميعا ح وهو هو وهذا لفظه بهذا الاسناد مثله نحوه في حديث كان كنا رايت رسول النبي صلي عليه وسلم رضي عنه عنها عنهما علي المنبر".split(" "));
  const bare = w => (w.length > 3 && /^[وف]/.test(w) && SEP.has(w.slice(1))) ? w.slice(1) : w;
  const SYM = { bukhari: "خ", muslim: "م", abudawud: "د", tirmidhi: "ت", nasai: "س", ibnmajah: "ق" };
  const curBook = () => ((location.hash.match(/#\/hadith\/k\/([a-z]+)/) || [])[1] || "");
  // من روى له صاحب الكتاب أولًا (ع = الستة، ٤ = السنن الأربع)، ويبقى ترتيب الشهرة فيما سواه
  const rank = (ids, D) => { const s = SYM[curBook()]; if (!s) return ids; const has = i => { const y = (D.r[i] && D.r[i][4] || "").split(" "); return y.includes(s) || y.includes("ع") || (s !== "خ" && s !== "م" && (y.includes("٤") || y.includes("4"))); };
    return ids.filter(has).concat(ids.filter(i => !has(i))); };

  // يعمل على عُقد النص وحدها، فيبقى ما في الإسناد من تلوين الرواة (hrawi) والصلاة والترضي كما هو
  function markText(node, D) {
    const t = node.nodeValue, re = /\S+/g, W = []; let m;
    while ((m = re.exec(t))) { const n = nz1(m[0]); if (!n) { if (W.length) W[W.length - 1].br = true; continue; } W.push({ s: m.index, e: m.index + m[0].length, raw: m[0], n, br: /[،,:؛.()]$/.test(m[0]) }); }
    const ids = k => (D.k[k] || []).filter(x => x >= 0), weak = k => (D.k[k] || []).includes(-1), NB = /^(بن|ابن|ابي|ابو|ابا)$/;
    const parts = []; let i = 0, last = 0;
    while (i < W.length) {
      const n = bare(W[i].n);
      if (!n || SEP.has(n) || n.length < 2 || (i && !W[i - 1].br && NB.test(W[i - 1].n))) { i++; continue; }  // ما بعد «بن» اسم الأب لا راوٍ
      // «ومحمد بن رمح»: الواو العاطفة قبل الاسم تُجرَّب محذوفة
      const tryAt = cut => { for (let L = Math.min(9, W.length - i); L >= 1; L--) {
        const seg = W.slice(i, i + L); if (seg.slice(0, -1).some(w => w.br) || seg.slice(1).some(w => SEP.has(bare(w.n)))) continue;
        const ws = seg.map((w, j) => j ? w.n : (cut ? w.n.slice(1) : bare(w.n))), key = units(ws.join(" ").replace(/ +/g, " ").trim().split(" ")).join(" ");
        if (L === 1 && (key.length < 3 || NB.test(key))) continue;
        // الاسم الأول وحده وبعده «بن»: لم نجد سلسلته كاملة، فلا نخمّن («عثمان» من «عثمان بن أبي شيبة»)
        if (L === 1 && W[i + 1] && !W[i].br && NB.test(W[i + 1].n)) continue;
        if (D.k[key]) return { L, key }; } return null; };
      let hit = tryAt(false), cutW = false;
      if (!hit && /^و/.test(W[i].n) && W[i].n.length > 3) { hit = tryAt(true); cutW = !!hit; }
      if (!hit) { i++; continue; }
      // ما بعد الاسم في المقطع نفسه («أبو خيثمة زهير بن حرب»): يُقاطَع معه، أو يُقدَّم إن كان سلسلة نسب أدق
      let ri = ids(hit.key), j2 = i + hit.L, z0 = W[i + hit.L - 1];
      if (!z0.br && j2 < W.length && !SEP.has(bare(W[j2].n))) { for (let L = Math.min(9, W.length - j2); L >= 1; L--) { const seg = W.slice(j2, j2 + L); if (seg.slice(0, -1).some(w => w.br) || seg.some(w => SEP.has(bare(w.n)))) continue;
        const k2 = units(seg.map(w => w.n)).join(" "); if (L === 1 && (k2.length < 3 || NB.test(k2))) continue; if (!D.k[k2] || weak(k2)) continue;
        const r2 = ids(k2), x = ri.filter(v => r2.includes(v)); ri = x.length ? x : / بن /.test(k2) ? r2 : ri; if ((x.length && (L > 1 || !weak(hit.key))) || / بن /.test(k2)) hit.ok = 1; break; } }
      // اسم واحد بعده وصف لم نتحقق منه («سالم سبلان»): لا نخمّن
      if (!hit.ok && (weak(hit.key) || (hit.L === 1 && !z0.br && j2 < W.length && !SEP.has(bare(W[j2].n)) && !/^و/.test(W[j2].n)))) { i += hit.L; continue; }
      const a = W[i], z = W[i + hit.L - 1], pre = cutW || (a.raw.length > 3 && /^[وف]/.test(a.n) && SEP.has(a.n.slice(1))) ? 1 : 0;
      let e = z.e; while (e > z.s && /[،,:؛.()]/.test(t[e - 1])) e--;
      parts.push([a.s + pre, e, hit.key, ri.join(",")]); last = e; i += hit.L;
      // بقية الاسم نفسه («الحميدي عبد الله بن الزبير») لا تُعدّ راويًا آخر: نتخطاها إلى صيغة الأداء أو الفاصلة أو واو العطف
      if (!z.br) while (i < W.length && !SEP.has(bare(W[i].n)) && !(/^و/.test(W[i].n) && W[i].n.length > 3)) { const br = W[i].br; i++; if (br) break; }
    }
    if (!parts.length) return;
    const f = document.createDocumentFragment(); let p = 0;
    parts.forEach(([s0, e0, k, ri]) => { f.append(t.slice(p, s0)); const b = document.createElement("button"); b.type = "button"; b.className = "rawi"; b.dataset.rk = k; b.dataset.ri = ri; b.title = "التعريف بالراوي"; b.textContent = t.slice(s0, e0); f.append(b); p = e0; });
    f.append(t.slice(p)); node.replaceWith(f);
  }
  function mark(el, D) {
    const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement.closest(".hon,button,a,.mut") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT }), ns = [];
    while (tw.nextNode()) ns.push(tw.currentNode);
    ns.forEach(n => markText(n, D));
  }

  async function scan(root) {
    // الإسناد الظاهر فقط (المطوي أو في تبويب خفي ينتظر فتحه)، وبعد امتلائه
    const els = [...(root || document).querySelectorAll(".hisnad:not([data-rj])")].filter(x => x.offsetParent && !x.querySelector(".mut") && !x.classList.contains("mut") && x.textContent.trim().length > 8);
    if (!els.length) return; els.forEach(x => x.dataset.rj = 1);
    const D = await load(); if (!Object.keys(D.k).length) return;
    els.forEach(x => { try { mark(x, D); } catch (e) { } });
  }

  const SYMN = { "خ": "البخاري", "م": "مسلم", "د": "أبو داود", "ت": "الترمذي", "س": "النسائي", "ق": "ابن ماجه", "ع": "الستة", "٤": "أصحاب السنن الأربع", "4": "أصحاب السنن الأربع", "بخ": "البخاري في الأدب المفرد", "خت": "البخاري تعليقًا", "مد": "أبو داود في المراسيل", "سي": "النسائي في عمل اليوم والليلة", "تم": "الترمذي في الشمائل", "ي": "البخاري في رفع اليدين", "ر": "البخاري في جزء القراءة", "عخ": "البخاري في خلق أفعال العباد", "قد": "أبو داود في القدر", "كن": "النسائي في مسند مالك", "ل": "أبو داود في المسائل", "فق": "ابن ماجه في التفسير", "ص": "النسائي في خصائص علي", "عس": "النسائي في مسند علي", "ز": "البخاري في الأدب", "كد": "أبو داود في مسند مالك", "خد": "أبو داود في الناسخ" };
  const link = at => { const [b, p] = String(at).split(":"); return `#/book/${encodeURIComponent(b)}/${+p || 1}`; };
  const card = (x, full) => `<div class="rjc"><h4>${esc(x[1])}</h4>${x[2] ? `<p>${esc(x[2])}</p>` : ""}${x[4] ? `<p class="mut">روى له: ${esc(x[4].split(" ").map(s => SYMN[s] || s).join("، "))}</p>` : ""}<p class="rjl"><a href="${link(x[3])}">ترجمته في «تقريب التهذيب» (رقم ${toAr(x[0])})</a>${x[5] ? ` · <a href="${link(x[5])}">الترجمة المطولة في «تهذيب الكمال»</a>` : ""}</p></div>`;

  async function open(key, label, ri) {
    const D = await load(), ids = rank(ri ? ri.split(",").map(Number) : (D.k[key] || []).filter(x => x >= 0), D);
    if (!ids.length) { toast("لم نجد ترجمته في كتب الرجال المتاحة بعد"); return; }
    const [a, ...rest] = ids;
    openSheet("التعريف بالراوي: " + label, `${card(D.r[a], 1)}${rest.length ? `<details class="rjo"><summary>يشترك في هذا الاسم غيره (${toAr(rest.length)})</summary>${rest.map(i => card(D.r[i])).join("")}</details>` : ""}
      <p class="mut rjn">التعيين بالاسم كما ورد في الإسناد: نقدّم من روى له صاحب الكتاب، ثم أشهر من يحمل الاسم، وقد يكون المراد غيره ممن يشاركه فيه. المصدر: ${esc(D.src)}.</p>`);
  }

  document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("button.rawi"); if (!b) return; e.preventDefault(); e.stopPropagation(); open(b.dataset.rk, b.textContent.trim(), b.dataset.ri); }, true);
  document.addEventListener("toggle", e => { if (e.target.matches && e.target.matches("details.hisn") && e.target.open) setTimeout(() => scan(e.target.parentNode), 50); }, true);
  // الإسناد يُملأ بعد الاستخراج (fillIsn)، أو يظهر بفتح تبويب «الإسناد»، أو يكون ظاهرًا من البداية
  let T = 0; new MutationObserver(() => { clearTimeout(T); T = setTimeout(() => scan(), 150); }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden", "open"] });
  setTimeout(() => scan(), 300);
  return { load, open, scan, mark };
})();
