/* كراسات المكتبة (#/kurrasat): الكتاب في كراسة مذاكرة ومراجعة ملونة (نحو صفحة لكل عشر صفحات): أقسام وتمهيد، وأهم المسائل،
   وتعريفات، وجداول ومقارنات، وخرائط ذهنية، وخطوات، ونصوص بلفظها، وتنبيهات، وأسئلة مراجعة؛ تُرسم صفحاتها على لوحة (canvas)
   فتُعرض في الموقع وتُحمَّل صورًا أو PDF بالشكل نفسه. المادة من tools/kurrasa.py (data/kurrasa)، وتختار الإدارة الكتب.
   ومعها: «التنسيق وإعادة الصياغة» (#/tahrir، عبر api/edit) ونسخ التفريغات المنسَّقة وبأسلوب كتابي في القارئ (data/tfedit). */
const KUR = (() => {
  const RAWD = p => "https://raw.githubusercontent.com/" + (CFG.repo || "dawah-library/sdsl-library") + "/main/data/" + p + "?t=" + Math.floor(Date.now() / 300e3);
  const getJ = async p => { for (const u of [RAWD(p), "data/" + p]) { try { const r = await fetch(u); if (r.ok) return await r.json(); } catch (e) { } } return null; };
  const PW = 1240, PH = 1754, M = 84, CW = PW - M * 2;
  const COLS0 = ["#0f5c4d", "#1f6f8b", "#6b4fa3", "#a3462f", "#3c7a3b", "#b07a1e", "#2f5e9e", "#8a3b62"], COLS = COLS0.slice();
  // «حرية التصميم»: سمة يختارها الذكاء الاصطناعي لكل كراسة (K.theme): الألوان، ولون الورق، والغلاف، والزخرفة، وخطا النص والعناوين
  const TH = { bg: "#fffdf8", c1: "#0f5c4d", c2: "#08332b", acc: "#e9d9a8", pat: "dots" };
  const KFONTS = ["Amiri", "Noto Naskh Arabic", "Scheherazade New", "Lateef", "Markazi Text", "Aref Ruqaa", "Reem Kufi", "Cairo", "Tajawal", "Almarai", "IBM Plex Sans Arabic", "Changa", "Lemonada", "El Messiri", "Readex Pro", "Noto Kufi Arabic"];
  const HEX = /^#[0-9a-f]{6}$/i, lum = h => { const n = parseInt(h.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255; };
  async function theme(T) { COLS.splice(0, COLS.length, ...COLS0); Object.assign(TH, { bg: "#fffdf8", c1: "#0f5c4d", c2: "#08332b", acc: "#e9d9a8", pat: "dots" }); F.s = F0.s; F.r = F0.r; if (!T) return;
    const cs = (T.cols || []).filter(x => HEX.test(x) && lum(x) < 0.62); if (cs.length >= 3) COLS.splice(0, COLS.length, ...cs.slice(0, 8));
    if (HEX.test(T.bg || "") && lum(T.bg) > 0.86) TH.bg = T.bg; ["c1", "c2"].forEach(k => { if (HEX.test(T[k] || "") && lum(T[k]) < 0.55) TH[k] = T[k]; }); if (HEX.test(T.acc || "") && lum(T.acc) > 0.6) TH.acc = T.acc;
    if (["dots", "stars", "lines", "waves", "none"].includes(T.pat)) TH.pat = T.pat;
    const fr = KFONTS.includes(T.font) ? T.font : null, fs = KFONTS.includes(T.hfont) ? T.hfont : null;
    await Promise.all([fr, fs].filter(Boolean).map(f => typeof loadFont === "function" ? loadFont(f) : 0));
    try { await Promise.all([fr, fs].filter(Boolean).map(f => document.fonts.load(`30px "${f}"`, "عربي"))); } catch (e) { }
    if (fr) F.r = `"${fr}",${F0.r}`; if (fs) F.s = `"${fs}",${F0.s}`; }
  const F0 = { s: '"IBM Plex Sans Arabic",Tahoma,sans-serif', r: 'Amiri,"Traditional Arabic",serif' }, F = Object.assign({}, F0);
  const ICON = { para: "📄", sum: "📝", points: "📌", def: "📖", table: "📊", compare: "⚖️", map: "🧠", steps: "🪜", quote: "❝", note: "⚠️", qs: "✍️", dalil: "📜", types: "🗂", cause: "🩺", rank: "📶", mcq: "🔘", tf: "✔️", recall: "🧠" };
  const TTL = { para: "نص الكتاب", sum: "خلاصة القسم", points: "أهم المسائل", def: "تعريفات", table: "جدول", compare: "مقارنة", map: "خريطة ذهنية", steps: "خطوات ومراحل", quote: "نقلٌ بلفظه", note: "تنبيه", qs: "اختبر نفسك", shubha: "شبهة وجوابها", dalil: "من الأدلة", types: "أقسام وأنواع", cause: "الأسباب وعلاجها", rank: "مراتب متدرجة", mcq: "اختر الإجابة الصحيحة", tf: "ضع علامة ✓ أو ✗", recall: "اختبر ذاكرتك: هل تستطيع شرح هذه المسائل دون النظر؟" };
  const RL = { 1: "دون اختصار", 2: "نصف الأصل", 5: "مفصّلة", 10: "متوسطة", 20: "موجزة" };
  const RATIOS = [[1, "دون اختصار — نص الكتاب كاملًا بلفظه مع وسائل المذاكرة"], [2, "نصف الأصل — النص مختصرًا إلى نحو نصفه مع وسائل المذاكرة"], [5, "مفصّلة — صفحة لكل ٥ صفحات"], [10, "متوسطة — صفحة لكل ١٠ صفحات"], [20, "موجزة — صفحة لكل ٢٠ صفحة"]];
  const STY = [["sum", "تلخيص بعد كل قسم"], ["qs", "أسئلة وأجوبة بعد كل قسم"], ["table", "جداول"], ["map", "تشجيرات وخرائط ذهنية"], ["compare", "مقارنات"], ["points", "أهم المسائل"], ["def", "تعريفات"], ["steps", "خطوات ومراحل"], ["quote", "نصوص بلفظها"], ["note", "تنبيهات"], ["shubha", "شبهات وردودها"], ["dalil", "أدلة بتخريجها في الحاشية"], ["types", "أقسام بأمثلتها"], ["cause", "أسباب وعلاج"], ["rank", "مراتب متدرجة"], ["mcq", "اختيار من متعدد"], ["tf", "صواب وخطأ"]];
  const optsForm = (r, st) => `<label>نسبة الاختصار <select name="r">${RATIOS.map(([k, t]) => `<option value="${k}"${k === (r || 10) ? " selected" : ""}>${t}</option>`).join("")}</select></label>
    <label class="inl kurfree"><input type="checkbox" name="free"> 🎨 حرية التصميم: يختار الذكاء الاصطناعي الألوان والخلفيات والزخرفة والخطوط بما يناسب موضوع الكتاب (دون التقيد بالنمط المعتاد)</label>
    <fieldset class="kurst"><legend>طرق العرض في الصفحات</legend>${STY.map(([k, t]) => `<label class="chip"><input type="checkbox" name="st" value="${k}"${!st || st.includes(k) ? " checked" : ""}> ${t}</label>`).join("")}</fieldset>`;
  const tint = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
  let C = null; const ctx = () => C || (C = document.createElement("canvas").getContext("2d"));
  // ==عبارة== تُبرز بلون التظليل (كالقلم الفسفوري في الكراسات المطبوعة): العلامة \u0001 لا تُحسب في العرض
  function wrap(t, w, font) { const c = ctx(); c.font = font; const L = []; String(t || "").replace(/==/g, "\u0001").split(/\n/).forEach(par => { let l = ""; par.split(/\s+/).filter(Boolean).forEach(s => { const tt = l ? l + " " + s : s; if (c.measureText(tt.replace(/\u0001/g, "")).width > w && l) { L.push(l); l = s; } else l = tt; }); if (l) L.push(l); }); return L; }
  const rr = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
  function text(c, lines, xr, y, lh, font, color, align) { c.font = font; c.fillStyle = color; c.textAlign = align || "right"; c.direction = "rtl"; let on = false;
    lines.forEach((l, i) => { const by = y + lh * (i + 1) - lh * .28; if (!on && l.indexOf("\u0001") < 0) return c.fillText(l, xr, by);
      const sg = l.split("\u0001"), W = sg.reduce((a, t) => a + c.measureText(t).width, 0); let x = align === "center" ? xr + W / 2 : align === "left" ? xr + W : xr; c.textAlign = "right";
      sg.forEach((t, j) => { if (j) on = !on; const w = c.measureText(t).width; if (on && w) { c.fillStyle = "#fff0a0"; c.fillRect(x - w - 3, by - lh * .74, w + 6, lh * .9); } c.fillStyle = color; if (t) c.fillText(t, x, by); x -= w; });
      c.textAlign = align || "right"; });
    return lines.length * lh; }

  /* ---------- الكتل: كل دالة تحسب الارتفاع (draw=false) أو ترسم ---------- */
  function block(c, b, y, col, draw) {
    const x0 = M, xr = PW - M, pad = 22, bw = CW, f1 = `600 27px ${F.s}`, f2 = `25px ${F.s}`, lh = 40;
    let h = 0; const head = (t) => { if (draw) { c.font = `700 26px ${F.s}`; c.fillStyle = col; c.textAlign = "right"; c.fillText((ICON[b.k] || "") + "  " + t, xr - pad, y + 40); } return 58; };
    const frame = (hh, bg, border) => { if (!draw) return; rr(c, x0, y, bw, hh, 18); c.fillStyle = bg; c.fill(); if (border) { c.strokeStyle = border; c.lineWidth = 2; c.stroke(); } };
    const k = b.k;
    if (k === "points" || k === "steps") {
      // أشرطة مرقّمة ملوّنة بدل النقاط: أولًا/ثانيًا/ثالثًا بأرقامها البيضاء على شريط بلون القسم
      const ORD = ["أولًا", "ثانيًا", "ثالثًا", "رابعًا", "خامسًا", "سادسًا", "سابعًا", "ثامنًا", "تاسعًا", "عاشرًا"];
      const items = b.items.map(t => wrap(t, bw - pad * 2 - 118, f2)); h = 58 + items.reduce((s, l) => s + l.length * lh + 12, 0) + 16;
      frame(h, tint(col, .07), tint(col, .35)); head(b.t || TTL[k]); let yy = y + 58;
      items.forEach((l, i) => { if (draw) { const bwid = 96; rr(c, xr - pad - bwid, yy + 2, bwid, 32, 10); c.fillStyle = col; c.fill();
          c.fillStyle = "#fff"; c.font = `700 20px ${F.s}`; c.textAlign = "center"; c.fillText(ORD[i] || toAr(i + 1), xr - pad - bwid / 2, yy + 24); c.textAlign = "right";
          text(c, l, xr - pad - bwid - 12, yy, lh, f2, "#1d2b27"); } yy += l.length * lh + 12; });
      return h;
    }
    if (k === "def") {
      const rows = b.items.map(d => ({ t: wrap(d.t, 260, `700 26px ${F.r}`), d: wrap(d.d, bw - pad * 2 - 300, f2), p: d.p, kp: d.kp, n: 0 })); rows.forEach(r => r.n = r.t.length + (r.kp ? 1 : 0));
      h = 58 + rows.reduce((s, r) => s + Math.max(r.n, r.d.length) * lh + 18, 0) + 10;
      frame(h, "#fffaf0", "#e8d9b0"); head(b.t || TTL.def); let yy = y + 58;
      rows.forEach(r => { const hh = Math.max(r.n, r.d.length) * lh; if (draw) { text(c, r.t, xr - pad, yy, lh, `700 27px ${F.r}`, col); if (r.kp) { c.font = `600 18px ${F.s}`; c.fillStyle = col; c.textAlign = "right"; c.fillText("↩ في الكراسة ص " + toAr(r.kp), xr - pad, yy + r.t.length * lh + 26); } text(c, r.d, xr - pad - 290, yy, lh, f2, "#1d2b27"); if (r.p) { c.font = `18px ${F.s}`; c.fillStyle = "#8a7a55"; c.textAlign = "left"; c.fillText("ص " + toAr(r.p), x0 + pad, yy + 26); } c.strokeStyle = "#efe3c4"; c.beginPath(); c.moveTo(x0 + pad, yy + hh + 9); c.lineTo(xr - pad, yy + hh + 9); c.stroke(); } yy += hh + 18; });
      return h;
    }
    if (k === "table" || k === "compare") {
      const head_ = k === "compare" ? ["", b.a, b.b] : b.head, rows = b.rows, n = head_.length, cw = (bw - pad * 2) / n, WF = b.w && b.w.length === n ? b.w : null, cwj = j => WF ? (bw - pad * 2) * WF[j] : cw, xj = j => { let s = 0; for (let i = 0; i < j; i++) s += cwj(i); return s; }, fh = `700 23px ${F.s}`, fc = `22px ${F.s}`, l2 = 34;
      const H = head_.map((t, j) => wrap(t, cwj(j) - 20, fh)), R = rows.map(r => r.map((t, j) => wrap(t, cwj(j) - 20, j === 0 && k === "compare" ? fh : fc)));
      const hh = Math.max(...H.map(l => l.length)) * l2 + 18, rh = R.map(r => Math.max(1, ...r.map(l => l.length)) * l2 + 16);
      h = 58 + hh + rh.reduce((s, v) => s + v, 0) + 20; frame(h, "#fff", tint(col, .35)); head(b.t || TTL[k]);
      if (draw) { let yy = y + 58; c.fillStyle = col; rr(c, x0 + pad, yy, bw - pad * 2, hh, 10); c.fill(); H.forEach((l, j) => text(c, l, xr - pad - xj(j) - cwj(j) / 2, yy + 6, l2, fh, "#fff", "center")); yy += hh;
        R.forEach((r, i) => { if (i % 2 === 0) { c.fillStyle = tint(col, .07); c.fillRect(x0 + pad, yy, bw - pad * 2, rh[i]); } r.forEach((l, j) => text(c, l, xr - pad - xj(j) - cwj(j) / 2, yy + 6, l2, j === 0 && k === "compare" ? fh : fc, j === 0 && k === "compare" ? col : "#1d2b27", "center")); yy += rh[i]; });
        c.strokeStyle = tint(col, .25); c.lineWidth = 1; for (let j = 1; j < n; j++) { c.beginPath(); c.moveTo(xr - pad - xj(j), y + 58); c.lineTo(xr - pad - xj(j), yy); c.stroke(); } }
      return h;
    }
    if (k === "map") { // نمط «الخريطة الذهنية للدرس»: جذع رأسي في الوسط عليه عنوان القسم، وبطاقات مرقمة ملونة على جانبيه بالتناوب
      const KC = ["#ad5d17", "#23784a", "#2765ad", "#b73b37", "#7046b0", "#167a6f", "#86680c", "#a63469"], cx = PW / 2, mid = 230, gw = (bw - pad * 2 - mid) / 2;
      const fT = `700 23px ${F.s}`, fB = `21px ${F.s}`, rootL = wrap(b.root, mid - 34, `700 25px ${F.s}`), rootH = rootL.length * 36 + 34;
      const cards = b.c.map(x => ({ t: wrap(x.t, gw - 70, fT), c: (x.c || []).map(s => wrap(s, gw - 46, fB)) })), ch = cards.map(x => 16 + x.t.length * 32 + (x.c.length ? 12 + x.c.reduce((a, l) => a + l.length * 31, 0) : 0) + 10);
      const rows = []; for (let i = 0; i < cards.length; i += 2) rows.push(Math.max(ch[i], ch[i + 1] || 0));
      const body = Math.max(rootH + 20, rows.reduce((a, v) => a + v + 24, -24)); h = 58 + 14 + body + 26;
      frame(h, tint(col, .03), tint(col, .25)); head(b.t || TTL.map);
      if (draw) { const top = y + 72; c.strokeStyle = "#1f4e8c"; c.lineWidth = 4; c.beginPath(); c.moveTo(cx, top - 6); c.lineTo(cx, top + body + 6); c.stroke();
        let yy = top; rows.forEach((rh_, ri) => { [0, 1].forEach(sd => { const i = ri * 2 + sd; if (i >= cards.length) return; const bc = KC[i % KC.length], bx = sd ? x0 + pad : cx + mid / 2, cy = yy + 22, hh = 16 + cards[i].t.length * 32;
            c.strokeStyle = bc; c.lineWidth = 3; c.beginPath(); c.moveTo(sd ? bx + gw : bx, cy); c.lineTo(cx, cy); c.stroke();
            c.fillStyle = tint(bc, .09); rr(c, bx, yy, gw, ch[i], 14); c.fill(); c.strokeStyle = bc; c.lineWidth = 2; c.stroke();
            c.fillStyle = bc; rr(c, bx, yy, gw, hh, 14); c.fill(); c.fillRect(bx, yy + hh - 14, gw, 14);
            c.fillStyle = "#fff"; c.beginPath(); c.arc(bx + gw - 26, yy + 8 + 16, 15, 0, 7); c.fill(); c.fillStyle = bc; c.font = `700 19px ${F.s}`; c.textAlign = "center"; c.fillText(toAr(i + 1), bx + gw - 26, yy + 8 + 23);
            text(c, cards[i].t, bx + gw - 50, yy + 8, 32, fT, "#fff"); let y2 = yy + hh + 8;
            cards[i].c.forEach(l => { c.fillStyle = bc; c.beginPath(); c.arc(bx + gw - 22, y2 + 17, 5, 0, 7); c.fill(); text(c, l, bx + gw - 36, y2, 31, fB, "#25332f"); y2 += l.length * 31; }); });
          c.fillStyle = "#fff"; c.beginPath(); c.arc(cx, yy + 22, 10, 0, 7); c.fill(); c.fillStyle = KC[(ri * 2) % KC.length]; c.beginPath(); c.arc(cx, yy + 22, 7, 0, 7); c.fill(); yy += rh_ + 24; });
        const ry = top + body / 2 - rootH / 2, g = c.createLinearGradient(0, ry, 0, ry + rootH); g.addColorStop(0, "#3d7fd6"); g.addColorStop(1, "#1f4e8c");
        c.save(); c.shadowColor = "rgba(31,78,140,.35)"; c.shadowBlur = 14; c.shadowOffsetY = 5; c.fillStyle = g; rr(c, cx - mid / 2 + 10, ry, mid - 20, rootH, 22); c.fill(); c.restore();
        text(c, rootL, cx, ry + 17, 36, `700 25px ${F.s}`, "#fff", "center"); }
      return h;
    }
    if (k === "recall") { // قائمة تحقق بعمودين كما في كراسات المعلمين
      const cw = (bw - pad * 2 - 24) / 2, L = b.items.map(t => wrap(t, cw - 44, `21px ${F.s}`)), rowsH = []; for (let i = 0; i < L.length; i += 2) rowsH.push(Math.max(L[i].length, (L[i + 1] || []).length) * 31 + 12);
      h = 58 + 34 + rowsH.reduce((a, v) => a + v, 0) + 14; frame(h, "#fff", tint(col, .45)); head(b.t || TTL.recall);
      if (draw) { c.font = `20px ${F.s}`; c.fillStyle = "#55655f"; c.textAlign = "right"; c.fillText("ضع ✓ أمام ما تستطيع شرحه، وارجع إلى موضع ما لم تضعها عليه", xr - pad, y + 82); let yy = y + 96;
        rowsH.forEach((rh_, ri) => { [0, 1].forEach(sd => { const i = ri * 2 + sd; if (i >= L.length) return; const bx = xr - pad - sd * (cw + 24); c.strokeStyle = col; c.lineWidth = 2; rr(c, bx - 24, yy + 6, 22, 22, 5); c.stroke(); text(c, L[i], bx - 36, yy, 31, `21px ${F.s}`, "#25332f"); }); yy += rh_; }); }
      return h;
    }
    if (k === "quote") {
      const l = wrap("«" + b.t + "»", bw - pad * 2 - 40, `30px ${F.r}`); h = 30 + l.length * 50 + 52;
      frame(h, "#f7f3ea", null); if (draw) { c.fillStyle = col; c.fillRect(xr - 8, y, 8, h); text(c, l, xr - pad - 20, y + 20, 50, `30px ${F.r}`, "#2a2015"); c.font = `20px ${F.s}`; c.fillStyle = "#7a6a4a"; c.textAlign = "left"; c.fillText((b.src ? b.src + " • " : "") + (b.p ? (b.by && !/^رسول الله|^النبي/.test(b.by) ? b.by + "، نقله المؤلف في ص " : (b.by ? b.by + " — " : "") + "ص ") + toAr(b.p) : (b.by || "")), x0 + pad, y + h - 18); }
      return h;
    }
    if (k === "para") {  // نص الكتاب مختصرًا (نصف الأصل) أو كاملًا بلفظه
      const ls = b.items.map(x => wrap(x, bw - pad * 2 - 10, `26px ${F.r}`)), hh = b.t ? 58 : 22; h = hh + ls.reduce((a, l) => a + l.length * 44 + 14, 0) + 12;
      frame(h, "#ffffff", tint(col, .25)); if (b.t) head(b.t); if (draw) { let yy = y + hh; ls.forEach(l => { text(c, l, xr - pad, yy, 44, `26px ${F.r}`, "#1d2b27"); yy += l.length * 44 + 14; }); }
      return h;
    }
    if (k === "sum") {
      const l = wrap(b.t, bw - pad * 2 - 10, `26px ${F.r}`); h = 58 + l.length * 44 + 24;
      frame(h, "#eef6f3", tint(col, .45)); head(TTL.sum); if (draw) text(c, l, xr - pad, y + 58, 44, `26px ${F.r}`, "#1d2b27");
      return h;
    }
    if (k === "note") {
      const l = wrap(b.t, bw - pad * 2 - 60, f1); h = 30 + l.length * lh + 26;
      frame(h, "#fff4d6", "#e6b400"); if (draw) { c.font = "34px sans-serif"; c.textAlign = "right"; c.fillText("⚠️", xr - pad, y + 52); text(c, l, xr - pad - 55, y + 18, lh, f1, "#5c4300"); }
      return h;
    }
    if (k === "qs") {
      const it = b.items.map(x => ({ q: wrap("س: " + x.q, bw - pad * 2, `600 24px ${F.s}`), a: wrap("ج: " + x.a, bw - pad * 2 - 20, `22px ${F.s}`) }));
      h = 58 + it.reduce((s, x) => s + x.q.length * 36 + x.a.length * 33 + 16, 0) + 10;
      frame(h, tint(col, .05), null); if (draw) { c.setLineDash([10, 8]); c.strokeStyle = col; c.lineWidth = 2; rr(c, x0, y, bw, h, 18); c.stroke(); c.setLineDash([]); }
      head(b.t || TTL.qs); let yy = y + 58; it.forEach(x => { if (draw) { text(c, x.q, xr - pad, yy, 36, `600 24px ${F.s}`, col); text(c, x.a, xr - pad - 20, yy + x.q.length * 36, 33, `22px ${F.s}`, "#4a5753"); } yy += x.q.length * 36 + x.a.length * 33 + 16; });
      return h;
    }
    if (k === "qsx") {  // وضع المذاكرة: السؤال ومساحة للإجابة، والجواب في «مفتاح الإجابات» آخر الكراسة (استرجاع نشط)
      const it = b.items.map((x, j) => wrap("س" + toAr((b.n0 || 0) + j + 1) + ": " + x.q, bw - pad * 2, `600 24px ${F.s}`));
      h = 58 + it.reduce((s, q) => s + q.length * 36 + 2 * 38 + 14, 0) + 44;
      frame(h, tint(col, .05), null); if (draw) { c.setLineDash([10, 8]); c.strokeStyle = col; c.lineWidth = 2; rr(c, x0, y, bw, h, 18); c.stroke(); c.setLineDash([]); }
      head(TTL.qs + " — أجب قبل أن تنظر في المفتاح"); let yy = y + 58;
      it.forEach(q => { if (draw) { text(c, q, xr - pad, yy, 36, `600 24px ${F.s}`, col); c.strokeStyle = "#c9d3cf"; c.lineWidth = 1; c.setLineDash([3, 6]); for (let i = 1; i <= 2; i++) { const ly = yy + q.length * 36 + i * 38 - 6; c.beginPath(); c.moveTo(x0 + pad, ly); c.lineTo(xr - pad - 20, ly); c.stroke(); } c.setLineDash([]); } yy += q.length * 36 + 2 * 38 + 14; });
      if (draw) { c.font = `20px ${F.s}`; c.fillStyle = "#6b7975"; c.textAlign = "right"; c.fillText("🔑 الأجوبة في «مفتاح الإجابات» آخر الكراسة: القسم " + toAr((b.si || 0) + 1) + (b.sp ? " — ص " + toAr(b.sp) + " من الأصل" : ""), xr - pad, y + h - 18); }
      return h;
    }
    if (k === "notes") {  // سطور «ملاحظاتي» تملأ فراغ آخر الصفحة للكتابة باليد عند الطباعة
      h = b.h; if (draw) { c.font = `700 24px ${F.s}`; c.fillStyle = tint(col, .8); c.textAlign = "right"; c.fillText("📝 ملاحظاتي وفوائدي", xr - 6, y + 32); c.strokeStyle = tint(col, .22); c.lineWidth = 1.2; for (let ly = y + 86; ly < y + h - 6; ly += 48) { c.beginPath(); c.moveTo(x0, ly); c.lineTo(xr, ly); c.stroke(); } }
      return h;
    }
    if (k === "night") {  // المراجعة الليلية: خلاصة كل قسم في بطاقة
      const gw = (bw - 18) / 2, cards = b.items.map(x => ({ t: wrap(toAr(x.n) + ". " + x.t, gw - 40, `700 23px ${F.s}`), s: fitS(x.s, gw - 36, `21px ${F.s}`, 8, x.p) }));
      const ch = cards.map(x => 22 + x.t.length * 32 + x.s.length * 31 + 16), rows = []; for (let i = 0; i < cards.length; i += 2) rows.push(Math.max(ch[i], ch[i + 1] || 0));
      h = 58 + rows.reduce((s, v) => s + v + 14, 0); head(b.t || "🌙 المراجعة الليلية");
      if (draw) { let yy = y + 58; rows.forEach((rh_, ri) => { [0, 1].forEach(j => { const i = ri * 2 + j, x = cards[i]; if (!x) return; const cc = COLS[(b.items[i].n - 1) % COLS.length], bx = xr - (j + 1) * gw - j * 18;
          c.fillStyle = tint(cc, .07); rr(c, bx, yy, gw, rh_, 14); c.fill(); c.fillStyle = cc; c.fillRect(bx + gw - 7, yy + 10, 7, rh_ - 20); let y2 = yy + 12; y2 += text(c, x.t, bx + gw - 20, y2, 32, `700 23px ${F.s}`, cc); text(c, x.s, bx + gw - 20, y2 + 4, 31, `21px ${F.s}`, "#25332f"); }); yy += rh_ + 14; }); }
      return h;
    }
    /* ---- أساليب من كراسات المعلمين (طلب المدير ٦ ديسمبر: «كراسة القضايا الفكرية»): شبهة وجوابها، أدلة بتخريج في الحاشية،
       أقسام بأمثلتها، أسباب وعلاجها، مراتب متدرجة، اختيار من متعدد، صواب وخطأ ---- */
    if (k === "shubha") {
      const fb = `700 25px ${F.s}`, ban = wrap("الشبهة: " + b.t, bw - 120, fb), rs = (b.a || []).map(x => wrap(x, bw - pad * 2 - 44, f2));
      const bh = ban.length * 36 + 26; h = bh + 18 + 40 + rs.reduce((s, l) => s + l.length * lh + 8, 0) + 14;
      frame(h, "#fff8f6", "#e7b8ae");
      if (draw) { const g = c.createLinearGradient(x0, 0, xr, 0); g.addColorStop(0, "#c0392b"); g.addColorStop(1, "#8e1b1b"); c.fillStyle = g; rr(c, x0, y, bw, bh, 18); c.fill();
        c.font = "30px sans-serif"; c.textAlign = "right"; c.fillText("✒️", xr - pad, y + 42); text(c, ban, xr - pad - 50, y + 13, 36, fb, "#fff");
        let yy = y + bh + 14; c.font = `700 23px ${F.s}`; c.fillStyle = "#1e6b3a"; c.textAlign = "right"; c.fillText("الجواب" + (b.p ? " (ص " + toAr(b.p) + ")" : "") + ":", xr - pad, yy + 26); yy += 40;
        rs.forEach(l => { c.font = `700 24px ${F.s}`; c.fillStyle = "#1e6b3a"; c.textAlign = "right"; c.fillText("✓", xr - pad, yy + 28); text(c, l, xr - pad - 40, yy, lh, f2, "#1d2b27"); yy += l.length * lh + 8; }); }
      return h;
    }
    if (k === "dalil") {
      const ff = `27px ${F.r}`, l2 = 46, n0 = b._f || 0; let fi = 0;
      const it = (b.items || []).map(x => { const fn = x.src ? "(" + toAr(n0 + fi++) + ")" : ""; return { v: /^\s*﴿/.test(x.n), l: wrap(x.n + (x.ref ? " " + x.ref : "") + (fn ? " " + fn : ""), bw - pad * 2 - 44, ff) }; });
      h = 58 + it.reduce((s, x) => s + x.l.length * l2 + 10, 0) + 12; frame(h, "#fbfaf6", tint(col, .3)); head(b.t || TTL.dalil);
      if (draw) { let yy = y + 58; it.forEach(x => { c.font = `700 22px ${F.s}`; c.fillStyle = col; c.textAlign = "right"; c.fillText("◆", xr - pad, yy + 32); text(c, x.l, xr - pad - 38, yy, l2, ff, x.v ? "#8a1c1c" : "#1f3f73"); yy += x.l.length * l2 + 10; }); }
      return h;
    }
    if (k === "types") {
      const nw = 230, it = (b.items || []).map(x => ({ n: wrap(x.n, nw - 30, `700 24px ${F.s}`), d: wrap(x.d || "", bw - pad * 2 - nw - 20, f2), e: x.ex ? wrap("مثاله: " + x.ex, bw - pad * 2 - nw - 40, `22px ${F.s}`) : [] }));
      const rh = it.map(x => Math.max(x.n.length * 34 + 20, x.d.length * lh + (x.e.length ? x.e.length * 34 + 22 : 0) + 14));
      h = 58 + rh.reduce((s, v) => s + v + 10, 0) + 10; frame(h, "#fff", tint(col, .35)); head(b.t || TTL.types);
      if (draw) { let yy = y + 58; it.forEach((x, i) => { const cc = COLS[(i + 1) % COLS.length]; c.fillStyle = cc; rr(c, xr - pad - nw, yy, nw, rh[i], 12); c.fill(); text(c, x.n, xr - pad - nw / 2, yy + (rh[i] - x.n.length * 34) / 2, 34, `700 24px ${F.s}`, "#fff", "center");
          const dx = xr - pad - nw - 18; text(c, x.d, dx, yy + 4, lh, f2, "#1d2b27");
          if (x.e.length) { const ey = yy + x.d.length * lh + 10; c.fillStyle = tint(cc, .1); rr(c, x0 + pad, ey, dx - x0 - pad + 6, x.e.length * 34 + 12, 10); c.fill(); text(c, x.e, dx - 10, ey + 4, 34, `22px ${F.s}`, "#3a2f12"); }
          yy += rh[i] + 10; }); }
      return h;
    }
    if (k === "cause") {
      const H2 = b.h && b.h.length === 2 ? b.h : ["السبب", "العلاج"], gw = (bw - pad * 2 - 16) / 2, it = (b.items || []).map(x => [wrap(x.c, gw - 30, f2), wrap(x.r, gw - 30, f2)]);
      const rh = it.map(r => Math.max(r[0].length, r[1].length) * lh + 50);
      h = 58 + rh.reduce((s, v) => s + v + 12, 0) + 8; frame(h, tint(col, .04), tint(col, .3)); head(b.t || TTL.cause);
      if (draw) { let yy = y + 58; it.forEach((r, i) => { [["#a3262a", "#fdf0ef", "✗ "], ["#1e6b3a", "#eef7f0", "✓ "]].forEach(([cc, bg, ic], j) => { const bx = xr - pad - (j + 1) * gw - j * 16; c.fillStyle = bg; rr(c, bx, yy, gw, rh[i], 12); c.fill(); c.strokeStyle = cc; c.lineWidth = 1.5; c.stroke();
            c.font = `700 21px ${F.s}`; c.fillStyle = cc; c.textAlign = "right"; c.fillText(ic + H2[j] + (j ? "" : " " + toAr(i + 1)), bx + gw - 14, yy + 30); text(c, r[j], bx + gw - 15, yy + 38, lh, f2, "#1d2b27"); });
          if (draw) { c.fillStyle = "#6b7975"; c.font = `700 22px ${F.s}`; c.textAlign = "center"; c.fillText("←", xr - pad - gw - 8, yy + rh[i] / 2 + 8); } yy += rh[i] + 12; }); }
      return h;
    }
    if (k === "rank") {
      const cw = 230, it = (b.items || []).map(x => ({ n: wrap(x.n, cw - 30, `700 23px ${F.s}`), d: wrap(x.d || "", bw - pad * 2 - cw - 30, f2) })), rh = it.map(x => Math.max(84, x.n.length * 32 + 44, x.d.length * lh + 24));
      h = 58 + rh.reduce((s, v) => s + v + 6, 0) + 14; frame(h, "#fff", tint(col, .3)); head(b.t || TTL.rank);
      if (draw) { let yy = y + 58; it.forEach((x, i) => { const a = 1 - i * (0.5 / Math.max(1, it.length - 1)), cc = col, bx = xr - pad - cw, hh = rh[i];
          c.globalAlpha = a; c.fillStyle = cc; c.beginPath(); c.moveTo(bx, yy); c.lineTo(bx + cw, yy); c.lineTo(bx + cw, yy + hh - 18); c.lineTo(bx + cw / 2, yy + hh + 4); c.lineTo(bx, yy + hh - 18); c.closePath(); c.fill(); c.globalAlpha = 1;
          text(c, x.n, bx + cw / 2, yy + (hh - 18 - x.n.length * 32) / 2, 32, `700 23px ${F.s}`, a > .72 ? "#fff" : "#10201b", "center");
          c.strokeStyle = tint(cc, .35); c.lineWidth = 1.5; rr(c, x0 + pad, yy + 4, bx - x0 - pad - 14, hh - 14, 12); c.stroke(); text(c, x.d, bx - 30, yy + 10, lh, f2, "#1d2b27"); yy += hh + 6; }); }
      return h;
    }
    if (k === "mcq") {
      const L = ["أ", "ب", "ج", "د"], rev = MODE !== "study", fq = `600 24px ${F.s}`, ow = (bw - pad * 2 - 40) / 2;
      const it = (b.items || []).map((x, j) => { const q = wrap(toAr((b.n0 || 0) + j + 1) + ". " + x.q, bw - pad * 2, fq), os = x.o.map((o, i) => wrap(L[i] + ") " + o, ow - 50, f2)), two = os.every(l => l.length === 1); return { q, os, two, a: x.a }; });
      const ih = x => x.q.length * 36 + 8 + (x.two ? Math.ceil(x.os.length / 2) * 44 : x.os.reduce((s, l) => s + l.length * 36 + 8, 0)) + 14;
      h = 58 + it.reduce((s, x) => s + ih(x), 0) + 10; frame(h, tint(col, .05), tint(col, .3)); head(b.t || TTL.mcq);
      if (draw) { let yy = y + 58; it.forEach(x => { text(c, x.q, xr - pad, yy, 36, fq, col); let oy = yy + x.q.length * 36 + 8;
          x.os.forEach((l, i) => { const ox = x.two ? xr - pad - 20 - (i % 2) * ow : xr - pad - 20, ty = x.two ? oy + Math.floor(i / 2) * 44 : oy, ok = rev && i === x.a;
            c.strokeStyle = ok ? "#1e6b3a" : "#6b7975"; c.lineWidth = 2; c.beginPath(); c.arc(ox - 12, ty + 20, 11, 0, 7); if (ok) { c.fillStyle = "#1e6b3a"; c.fill(); } c.stroke();
            text(c, l, ox - 34, ty, 36, ok ? `700 25px ${F.s}` : f2, ok ? "#1e6b3a" : "#1d2b27"); if (!x.two) oy += l.length * 36 + 8; });
          yy += ih(x); }); }
      return h;
    }
    if (k === "tf") {
      const rev = MODE !== "study", it = (b.items || []).map((x, j) => ({ s: wrap(toAr((b.n0 || 0) + j + 1) + ". " + x.s, bw - pad * 2 - 90, f2), f: rev && !x.a && x.fix ? wrap("الصواب: " + x.fix, bw - pad * 2 - 110, `22px ${F.s}`) : [], a: x.a }));
      h = 58 + it.reduce((s, x) => s + x.s.length * lh + x.f.length * 34 + 14, 0) + 10; frame(h, tint(col, .05), tint(col, .3)); head(b.t || TTL.tf);
      if (draw) { let yy = y + 58; it.forEach(x => { text(c, x.s, xr - pad, yy, lh, f2, "#1d2b27"); c.strokeStyle = "#6b7975"; c.lineWidth = 2; rr(c, x0 + pad, yy + 4, 58, 34, 8); c.stroke();
          if (rev) { c.font = `700 24px ${F.s}`; c.textAlign = "center"; c.fillStyle = x.a ? "#1e6b3a" : "#a3262a"; c.fillText(x.a ? "✓" : "✗", x0 + pad + 29, yy + 30); }
          if (x.f.length) text(c, x.f, xr - pad - 30, yy + x.s.length * lh, 34, `22px ${F.s}`, "#1e6b3a"); yy += x.s.length * lh + x.f.length * 34 + 14; }); }
      return h;
    }
    return 0;
  }
  /* الاقتطاع الأمين (المراجعة العلمية): لا يُقطع إلا عند نهاية جملة، ولا داخل ﴿﴾ أو «»، ولا قبل استثناء أو شرط؛
     فإن لم يتسع النص ظهرت «[…]» وإحالة إلى صفحات القسم لإتمامه — لا يُحذف شيء بصمت */
  function fitS(t, w, font, max, pg) { t = String(t || ""); let L = wrap(t, w, font); if (L.length <= max) return L;
    const cl = typeof SK !== "undefined" && SK.clip ? SK.clip : (x, m) => ({ t: x.slice(0, m).replace(/\s+\S*$/, "") + " […]" });
    const tail = pg ? "تتمته في الأصل " + (Array.isArray(pg) ? "ص " + toAr(pg[0]) + (pg[1] && pg[1] !== pg[0] ? "–" + toAr(pg[1]) : "") : "ص " + toAr(pg)) : "";
    for (let n = t.length - 1; n > 20; n -= 6) { const x = cl(t, n).t; L = wrap(x, w, font); if (L.length <= max - (tail ? 1 : 0)) return tail ? L.concat("↩ " + tail) : L; }
    return wrap(cl(t, 40).t, w, font).slice(0, max - 1).concat(tail ? ["↩ " + tail] : []); }
  // معلومات المذاكرة: مدة تقديرية للقسم، ومكوناته
  const secMin = s => Math.max(5, Math.round((s.blocks || []).reduce((n, b) => n + (b.k === "qs" ? 2 * (b.items || []).length : b.k === "mcq" || b.k === "tf" ? (b.items || []).length : b.k === "shubha" || b.k === "dalil" ? 3 : b.k === "table" || b.k === "compare" || b.k === "map" ? 4 : b.k === "def" ? 2 * (b.items || []).length : b.k === "quote" || b.k === "note" ? 1 : 3), 0) / 5) * 5);
  const usable = b => !(b.k === "sum" && String(b.t || "").replace(/[\s.:]/g, "").length < 20);  // خلاصة فارغة أو عنوان بلا نص
  let MODE = (() => { try { return localStorage.getItem("kur_mode") || "study"; } catch (e) { return "study"; } })();

  // حواشي التخريج: تُجمع في أسفل الصفحة بأرقامها كما في الكتب المطبوعة
  const foot = b => b.k === "dalil" ? (b.items || []).filter(x => x.src).map(x => x.src + (x.p ? " — ذكره المؤلف في ص " + toAr(x.p) : "")) : [];
  const FNF = () => `19px ${F.s}`, fnL = (fn) => (fn || []).map((t, i) => wrap("(" + toAr(i + 1) + ") " + t, CW - 20, FNF())), fnH = fn => (fn && fn.length ? 26 + fnL(fn).reduce((a, l) => a + l.length * 28, 0) : 0);
  /* ---------- الصفحات: غلاف، ثم الأقسام بكتلها مع الانتقال إلى صفحة جديدة عند الامتلاء، ثم الأسئلة الشاملة ---------- */
  // «اختبر ذاكرتك» آخر كل قسم: مسائله الكبرى ومصطلحاته عناوينَ يتذكرها الطالب دون النظر (من مادة القسم نفسها، بلا إضافة)
  const cut = (t, n) => { t = String(t || "").replace(/==/g, "").replace(/\s+/g, " ").trim(); if (t.length <= n) return t; const i = t.lastIndexOf(" ", n); return t.slice(0, i > n * .6 ? i : n).replace(/[،,:؛.\s]+$/, "") + "…"; };
  function recallOf(s) { const R = [], B = (s.blocks || []).filter(usable);
    B.filter(b => b.k === "points" || b.k === "steps").forEach(b => (b.items || []).slice(0, 5).forEach(t => R.push(cut(t, 62))));
    B.filter(b => b.k === "def").forEach(b => (b.items || []).slice(0, 4).forEach(d => R.push("تعريف " + cut(d.t, 40))));
    B.filter(b => b.k === "shubha").forEach(b => R.push("جواب شبهة: " + cut(b.t, 50)));
    B.filter(b => b.k === "compare" || b.k === "table").slice(0, 2).forEach(b => b.t && R.push(cut(b.t, 55)));
    return [...new Set(R)].slice(0, 10); }
  function layout(K) {
    const pages = [{ cover: 1 }, { info: 1 }, { toc: 1 }]; let cur = null, y = 0; const keys = [], dpg = {}, study = MODE === "study";
    const addKey = (si, s, items) => { const L = keys[keys.length - 1]; if (L && L.si === si) { const n0 = L.items.length; L.items = L.items.concat(items); return n0; } keys.push({ si, s, items }); return 0; }; // أسئلة القسم كلها بترقيم واحد في المفتاح
    const notes = () => { if (cur && !cur.info && room() > 230) { cur.items.push({ b: { k: "notes", h: room() - 6 }, si: cur.si || 0, y, h: room() - 6 }); y = PH; } };
    const newPage = (sec, si, cont) => { notes(); cur = { items: [], sec, si, cont, fn: [] }; pages.push(cur); y = 150; };
    const room = () => PH - 120 - y - fnH(cur && cur.fn);
    const MAXH = PH - 120 - 150;  // جدول أطول من صفحة يُقسم على صفحات بعنوانه («تابع»)
    const split = b => { if (!/^(table|qs|def|mcq|tf|dalil|types|cause|rank|shubha)$/.test(b.k) || block(ctx(), b, 0, COLS[0], false) <= MAXH) return [b]; const key = b.k === "table" ? "rows" : b.k === "shubha" ? "a" : "items", L = b[key]; if (L.length < 2) return [b];
      const m = Math.ceil(L.length / 2); return split(Object.assign({}, b, { [key]: L.slice(0, m) })).concat(split(Object.assign({}, b, { [key]: L.slice(m), ...(b.n0 != null ? { n0: b.n0 + m } : {}), t: (b.t || TTL[b.k]).replace(/ \(تابع\)$/, "") + " (تابع)" }))); };
    const put = (b0, si, s, cont) => split(b0).forEach(b => put1(b, si, s, cont));
    const put1 = (b, si, s, cont) => { const h = block(ctx(), b, 0, COLS[si % COLS.length], false), fl = foot(b);
      if (!cur || h + fnH(cur.fn.concat(fl)) - fnH(cur.fn) > room()) newPage(s, si, cont);
      if (fl.length) { b = Object.assign({}, b, { _f: cur.fn.length + 1 }); cur.fn.push(...fl); } // ترقيم الحواشي يبدأ في كل صفحة من ١
      if (b.k === "def" && cur.sec) (b.items || []).forEach(d => { if (!(d.t in dpg)) dpg[d.t] = pages.length; }); // صفحة التعريف في الكراسة لمسرد المصطلحات
      cur.items.push({ b, si, y, h }); y += h + 22; };
    K.secs.forEach((s, si) => {
      const lead = wrap(s.lead, CW - 40, `italic 25px ${F.r}`), hh = 120 + lead.length * 40 + 20 + 50;
      if (!cur || room() < hh + 260) newPage(s, si); else y += 20;
      cur.items.push({ head: s, si, y, h: hh, lead }); s._pg = pages.length; y += hh + 14;
      s.blocks.filter(usable).flatMap(b => b.k === "para" && b.items.length > 1 ? b.items.map((x, i) => Object.assign({}, b, { t: i ? "" : b.t, items: [x] })) : [b]).forEach(b => {
        if (b.k === "qs" && study && (b.items || []).length) { const n0 = addKey(si, s, b.items); b = { k: "qsx", items: b.items, si, sp: s.p && s.p[0], n0 }; }
        if ((b.k === "mcq" || b.k === "tf") && study && (b.items || []).length) b = Object.assign({}, b, { n0: addKey(si, s, b.items.map(x => b.k === "mcq" ? { q: x.q, a: "(" + ["أ", "ب", "ج", "د"][x.a] + ") " + x.o[x.a] } : { q: x.s, a: x.a ? "صواب ✓" : "خطأ ✗" + (x.fix ? "، والصواب: " + x.fix : "") })) });
        put(b, si, s, 1); });
      const rc = recallOf(s); if (rc.length >= 3) put({ k: "recall", items: rc }, si, s, 1);
    });
    if ((K.qs || []).length) { const b = study ? { k: "qsx", items: K.qs, si: -1 } : { k: "qs", items: K.qs }, h = block(ctx(), b, 0, COLS[0], false); if (study) keys.push({ si: -1, items: K.qs }); if (!cur || h + 120 > room()) newPage(null, 0); cur.items.push({ final: 1, y, h: 70, t: "أسئلة شاملة للمراجعة" }); y += 80; cur.items.push({ b, si: 0, y, h }); y += h + 22; }
    // ملاحق المذاكرة والمراجعة
    const app = t => { newPage(null, 0); cur.items.push({ final: 1, y, h: 70, t }); y += 84; };
    app("ملحق المذاكرة والمراجعة");
    let sess = [], acc = 0, rows = []; const tgt = Math.max(15, Math.round((K.n || 100) / 6));
    K.secs.forEach((s, i) => { sess.push(i); acc += (s.p[1] - s.p[0] + 1); if (acc >= tgt || i === K.secs.length - 1) { const m = sess.reduce((n, j) => n + secMin(K.secs[j]), 0); rows.push(["الجلسة " + toAr(rows.length + 1), sess.map(j => toAr(j + 1)).join("، "), "ص " + toAr(K.secs[sess[0]].p[0]) + "–" + toAr(K.secs[sess[sess.length - 1]].p[1]), "نحو " + (typeof SK !== "undefined" ? SK.cnt(m, "دقيقة") : toAr(m) + " دقيقة"), "☐"]); sess = []; acc = 0; } });
    put({ k: "table", t: "🗓 خطة المذاكرة المقترحة (جلسة لكل " + (typeof SK !== "undefined" ? SK.cnt(tgt, "صفحة") : toAr(tgt) + " صفحة") + " من الأصل تقريبًا)", head: ["الجلسة", "الأقسام", "من الأصل", "المدة", "تم"], rows, w: [.17, .27, .24, .2, .12] }, 0, null);
    put({ k: "table", t: "🔁 جدول المراجعة المتباعدة من أول مذاكرة للقسم (ضع ✓ بعد كل مراجعة)", head: ["القسم", "بعد يوم", "بعد ٣ أيام", "بعد أسبوع", "بعد أسبوعين", "بعد شهر"], rows: K.secs.map((s, i) => [toAr(i + 1) + ". " + s.t, "☐", "☐", "☐", "☐", "☐"]), w: [.4, .12, .12, .12, .12, .12] }, 0, null);
    put({ k: "table", t: "📕 سجل أخطائي: دوّن كل سؤال أخطأت فيه، ثم أعد حلّه بعد أسبوع", head: ["السؤال", "القسم", "إجابتي الخطأ", "الصواب", "سبب الخطأ", "أعدته ✓"], rows: Array.from({ length: 12 }, () => [" ", " ", " ", " ", " ", "☐"]), w: [.1, .1, .24, .24, .2, .12] }, 0, null);
    const night = K.secs.map((s, i) => { const sm = (s.blocks || []).find(b => b.k === "sum" && usable(b)); return { n: i + 1, t: s.t, s: sm ? sm.t : s.lead || "", p: s.p }; }).filter(x => x.s);
    for (let i = 0; i < night.length; i += 6) put({ k: "night", t: i ? "🌙 المراجعة الليلية (تابع)" : "🌙 المراجعة الليلية: كل قسم في بطاقة", items: night.slice(i, i + 6) }, 0, null);
    const defs = []; K.secs.forEach(s => (s.blocks || []).forEach(b => { if (b.k === "def") (b.items || []).forEach(d => defs.push(Object.assign({}, d, { kp: dpg[d.t] }))); }));
    defs.sort((a, b) => String(a.t).replace(/^ال/, "").localeCompare(String(b.t).replace(/^ال/, ""), "ar"));
    for (let i = 0; i < defs.length; i += 8) put({ k: "def", t: "📚 مسرد المصطلحات" + (i ? " (تابع)" : ` (${typeof SK !== "undefined" ? SK.cnt(defs.length, "مصطلح") : toAr(defs.length)})`), items: defs.slice(i, i + 8) }, 0, null);
    if (keys.length) { app("🔑 مفتاح الإجابات"); keys.forEach(kk => put({ k: "qs", t: kk.si < 0 ? "الأسئلة الشاملة" : "القسم " + toAr(kk.si + 1) + ": " + kk.s.t, items: kk.items.map((x, j) => ({ q: toAr(j + 1) + ". " + x.q, a: x.a })) }, Math.max(0, kk.si), kk.s, 1)); }
    notes(); pages.push({ back: 1 });
    return pages;
  }
  /* روابط الصفحة (نمط الكراسات التفاعلية): شريط تنقل أسفل كل صفحة محتوى — الفهرس، خريطة القسم، السابق، التالي، التدريبات، المراجعة —
     وبطاقات الأقسام في «خريطة الكراسة» على الغلاف؛ تُرسم على اللوحة، وتصير روابط داخلية في PDF وأزرارًا في الموقع */
  function links(K, pages, n) {
    const P = pages[n], L = []; if (!P) return L;
    if (P.cover) { const per = 2, w = (CW - 20) / per, yy = P.tilesY || 0; if (!yy) return L;
      K.secs.forEach((s, i) => { const y2 = yy + Math.floor(i / per) * 62, to = pages.findIndex(q => q.items && q.items.some(it => it.head && it.si === i)); if (y2 <= PH - 150 && to > 0) L.push({ x: PW - M - (i % per) * (w + 20) - w, y: y2, w, h: 52, to }); }); return L; }
    if (P.info || P.back) return L;
    const has = (q, f) => q.items && q.items.some(f), si = P.sec ? P.si : -1;
    const fi = f => pages.findIndex(f), secP = q => q.sec && q.si === si;
    const mapP = si < 0 ? -1 : (x => x >= 0 ? x : fi(q => secP(q) && has(q, it => it.head)))(fi(q => secP(q) && has(q, it => it.b && it.b.k === "map")));
    const keyP = fi(q => has(q, it => it.final && /مفتاح/.test(it.t || ""))), appP = fi(q => has(q, it => it.final && /ملحق/.test(it.t || "")));
    const exP = si < 0 ? keyP : (x => x >= 0 ? x : keyP)(fi(q => secP(q) && has(q, it => it.b && /^(qs|qsx|mcq|tf|recall)$/.test(it.b.k))));
    const B = [["الفهرس", 2], ["خريطة القسم", mapP], ["السابق", n - 1], [toAr(n + 1), -2], ["التالي", n + 1 < pages.length ? n + 1 : -1], ["التدريبات", exP], ["المراجعة", appP]];
    const bw = 128, gp = 12, tot = B.length * bw + (B.length - 1) * gp, x1 = PW / 2 + tot / 2;
    B.forEach(([l, to], i) => L.push({ x: x1 - (i + 1) * bw - i * gp, y: PH - 72, w: bw, h: 38, to, l, nav: 1, cur: to === -2 }));
    return L;
  }
  function draw(cv, K, pages, n) {
    const c = cv.getContext("2d"); cv.width = PW; cv.height = PH; c.direction = "rtl"; const P = pages[n];
    c.fillStyle = TH.bg; c.fillRect(0, 0, PW, PH);
    if (P.cover) {
      const g = c.createLinearGradient(0, 0, PW, PH); g.addColorStop(0, TH.c1); g.addColorStop(1, TH.c2); c.fillStyle = g; c.fillRect(0, 0, PW, 760);
      c.globalAlpha = .08; c.fillStyle = "#fff"; c.strokeStyle = "#fff"; c.lineWidth = 3;
      if (TH.pat === "dots") for (let i = 0; i < 14; i++) { c.beginPath(); c.arc(100 + i * 90, 120 + (i % 3) * 210, 60 + (i % 4) * 25, 0, 7); c.fill(); }
      else if (TH.pat === "stars") for (let y = 60; y < 760; y += 150) for (let x = (y / 150 % 2) * 75; x < PW + 75; x += 150) { for (let k = 0; k < 2; k++) { c.save(); c.translate(x, y); c.rotate(k * Math.PI / 4); c.strokeRect(-28, -28, 56, 56); c.restore(); } }
      else if (TH.pat === "lines") for (let x = -PW; x < PW * 2; x += 46) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 760, 760); c.stroke(); }
      else if (TH.pat === "waves") for (let y = 40; y < 760; y += 70) { c.beginPath(); for (let x = 0; x <= PW; x += 20) c.lineTo(x, y + Math.sin(x / 60) * 18); c.stroke(); }
      c.globalAlpha = 1;
      c.textAlign = "center"; c.fillStyle = TH.acc; c.font = `600 30px ${F.s}`; c.fillText(SITENAME + " — كراسات المكتبة", PW / 2, 110);
      c.fillStyle = "#fff"; c.font = `600 34px ${F.s}`; c.fillText("كراسة مذاكرة ومراجعة", PW / 2, 230);
      let yy = 270; yy += text(c, wrap(K.t, CW - 60, `700 64px ${F.r}`), PW / 2, yy, 92, `700 64px ${F.r}`, "#fff", "center");
      c.font = `500 34px ${F.s}`; c.fillStyle = TH.acc; c.fillText(K.a || "", PW / 2, yy + 60);
      c.font = `24px ${F.s}`; c.fillStyle = "#cfe5dd"; c.fillText(`الأصل ${(typeof SK !== "undefined" ? SK.cnt(K.n || 0, "صفحة") : toAr(K.n || 0) + " صفحة")} • الكراسة ${typeof SK !== "undefined" ? SK.cnt(pages.length, "صفحة") : toAr(pages.length) + " صفحات"} • ${typeof SK !== "undefined" ? SK.cnt(K.secs.length, "قسم") : toAr(K.secs.length) + " قسمًا"}${K.r ? " • " + (RL[K.r] || "") : ""}`, PW / 2, 700);
      yy = 810; if (K.s) { c.fillStyle = "#0f5c4d"; c.font = `700 30px ${F.s}`; c.textAlign = "right"; c.fillText("💡 الكتاب في سطور", PW - M, yy + 30); yy += 50; yy += text(c, wrap(K.s, CW, `27px ${F.r}`), PW - M, yy, 46, `27px ${F.r}`, "#1d2b27") + 20; }
      if ((K.goals || []).length) { c.fillStyle = "#0f5c4d"; c.font = `700 30px ${F.s}`; c.textAlign = "right"; c.fillText("🎯 ما تستفيده من هذه الكراسة", PW - M, yy + 30); yy += 50; K.goals.forEach(gl => { yy += text(c, wrap("✓ " + gl, CW - 20, `25px ${F.s}`), PW - M - 10, yy, 40, `25px ${F.s}`, "#25332f") + 4; }); yy += 16; }
      c.fillStyle = "#0f5c4d"; c.font = `700 30px ${F.s}`; c.textAlign = "right"; c.fillText("🗺️ خريطة الكراسة", PW - M, yy + 30); yy += 54;
      P.tilesY = yy; const per = 2, w = (CW - 20) / per; K.secs.forEach((s, i) => { const col = COLS[i % COLS.length], x = PW - M - (i % per) * (w + 20) - w, y2 = yy + Math.floor(i / per) * 62; if (y2 > PH - 150) return; c.fillStyle = tint(col, .1); rr(c, x, y2, w, 52, 12); c.fill(); c.fillStyle = col; c.font = `700 22px ${F.s}`; c.textAlign = "right"; const t = wrap(toAr(i + 1) + ". " + s.t, w - 30, `700 22px ${F.s}`)[0]; c.fillText(t, x + w - 14, y2 + 34); });
    } else if (P.info) infoPage(c, K, pages);
    else if (P.toc) tocPage(c, K);
    else if (P.back) backPage(c, K);
    else {
      const col = COLS[(P.si || 0) % COLS.length]; c.fillStyle = col; c.fillRect(0, 0, PW, 14); c.fillStyle = tint(col, .08); c.fillRect(0, 14, PW, 82);
      c.font = `600 22px ${F.s}`; c.fillStyle = col; c.textAlign = "right"; const kt = wrap(K.t, CW * .5, c.font); c.fillText(kt[0] + (kt.length > 1 ? "…" : ""), PW - M, 66);
      { const ht = P.sec ? "القسم " + toAr((P.si || 0) + 1) + ": " + P.sec.t : "ملحق المذاكرة والمراجعة", hl = wrap(ht, CW * .42, `600 21px ${F.s}`); c.textAlign = "left"; c.font = `600 21px ${F.s}`; c.fillStyle = "#55655f"; c.fillText(hl[0] + (hl.length > 1 ? "…" : ""), M, 66); } // الترويسة: اسم الكراسة وقسم الصفحة
      P.items.forEach(it => {
        if (it.head) { const s = it.head, y = it.y; c.fillStyle = col; rr(c, M, y, CW, 96, 20); c.fill(); c.fillStyle = "rgba(255,255,255,.18)"; c.beginPath(); c.arc(PW - M - 52, y + 48, 32, 0, 7); c.fill(); c.fillStyle = "#fff"; c.font = `700 32px ${F.s}`; c.textAlign = "center"; c.fillText(toAr(it.si + 1), PW - M - 52, y + 60);
          c.textAlign = "right"; c.font = `700 32px ${F.s}`; c.fillText(wrap(s.t, CW - 300, `700 32px ${F.s}`)[0] || "", PW - M - 100, y + 60); c.textAlign = "left"; c.font = `20px ${F.s}`; c.fillText("ص " + toAr(s.p[0]) + "–" + toAr(s.p[1]) + " من الأصل", M + 22, y + 58);
          text(c, it.lead, PW - M - 10, y + 108, 40, `italic 25px ${F.r}`, "#3d4a46");
          const sy = y + 108 + it.lead.length * 40 + 12; c.fillStyle = tint(col, .07); rr(c, M, sy, CW, 44, 12); c.fill(); c.font = `600 21px ${F.s}`; c.fillStyle = col; c.textAlign = "right";
          c.fillText("⏱ مذاكرة القسم نحو " + (typeof SK !== "undefined" ? SK.cnt(secMin(s), "دقيقة") : toAr(secMin(s)) + " دقيقة"), PW - M - 18, sy + 30); c.textAlign = "left"; let bx = M + 18; ["أتقنت", "راجعت", "قرأت"].forEach(t => { c.strokeStyle = col; c.lineWidth = 2; rr(c, bx, sy + 11, 22, 22, 5); c.stroke(); c.fillStyle = "#33433e"; c.font = `20px ${F.s}`; c.fillText(t, bx + 30, sy + 29); bx += 30 + c.measureText(t).width + 26; }); }
        else if (it.final) { c.fillStyle = TH.c1; rr(c, M, it.y, CW, 66, 18); c.fill(); c.fillStyle = "#fff"; c.font = `700 32px ${F.s}`; c.textAlign = "center"; c.fillText(it.t || "أسئلة شاملة للمراجعة", PW / 2, it.y + 44); }
        else block(c, it.b, it.y, COLS[it.si % COLS.length], true);
      });
      if ((P.fn || []).length) { const L = fnL(P.fn), fh = fnH(P.fn); let fy = PH - 92 - fh + 14; c.strokeStyle = "#b9ae93"; c.lineWidth = 1.2; c.beginPath(); c.moveTo(PW - M, fy); c.lineTo(PW - M - 260, fy); c.stroke(); fy += 8;
        L.forEach(l => { text(c, l, PW - M, fy, 28, FNF(), "#4a5450"); fy += l.length * 28; }); }
      if (P.cont && P.items[0] && !P.items[0].head) { c.font = `20px ${F.s}`; c.fillStyle = "#6b7975"; c.textAlign = "right"; c.fillText("تابع: " + (P.sec ? P.sec.t : ""), PW - M, 130); }
    }
    c.strokeStyle = "#d9cfb6"; c.lineWidth = 1; c.beginPath(); c.moveTo(M, PH - 82); c.lineTo(PW - M, PH - 82); c.stroke();
    const NV = links(K, pages, n).filter(x => x.nav);
    if (NV.length) NV.forEach(x => { const off = x.to === -1; c.globalAlpha = off ? .35 : 1; c.fillStyle = x.cur ? TH.c1 : (COLS[(P.si || 0) % COLS.length]); rr(c, x.x, x.y, x.w, x.h, 19); c.fill(); c.globalAlpha = 1;
      c.fillStyle = "#fff"; c.font = `700 ${x.cur ? 22 : 19}px ${F.s}`; c.textAlign = "center"; c.fillText(x.l, x.x + x.w / 2, x.y + 26); });
    else { c.font = `20px ${F.s}`; c.fillStyle = "#6b7975"; c.textAlign = "right"; c.fillText(SITENAME + " • dawahlibrary.org", PW - M, PH - 46); }
    { const bw2 = 104, bh2 = 34, bx2 = M, by2 = PH - 60; c.strokeStyle = "#c9bfa4"; c.lineWidth = 1.6; rr(c, bx2, by2, bw2, bh2, 9); c.stroke(); c.fillStyle = "#55655f"; c.font = `700 19px ${F.s}`; c.textAlign = "center"; c.fillText(toAr(n + 1) + " / " + toAr(pages.length), bx2 + bw2 / 2, by2 + 24); c.textAlign = "right"; }
    c.textAlign = "center"; c.font = `16px ${F.s}`; c.fillStyle = "#8a958f"; c.fillText("أُعدّت الكراسة آليًّا من الكتاب بتصرف في الصياغة؛ وما بين «» بلفظه — فارجع إلى الأصل عند النقل", PW / 2, PH - 18);
  }
  /* الغلاف الأخير: رمز QR للكراسة في الموقع وأدوات الدراسة الأخرى للكتاب */
  function backPage(c, K) {
    const g = c.createLinearGradient(0, 0, PW, PH); g.addColorStop(0, TH.c1); g.addColorStop(1, TH.c2); c.fillStyle = g; c.fillRect(0, 0, PW, PH - 100);
    c.textAlign = "center"; c.fillStyle = TH.acc; c.font = `600 30px ${F.s}`; c.fillText(SITENAME + " — كراسات المكتبة", PW / 2, 170);
    let y = 230; y += text(c, wrap(K.t, CW - 80, `700 52px ${F.r}`), PW / 2, y, 76, `700 52px ${F.r}`, "#fff", "center");
    const u = (typeof siteLink === "function" ? siteLink("#/kurrasat/" + K.id) : location.origin + "/kurrasat/" + K.id), M2 = typeof tjQR === "function" ? tjQR(u) : null;
    if (M2) { const n = M2.length, q = Math.floor(420 / (n + 8)), sz = q * (n + 8), qx = (PW - sz) / 2, qy = y + 70; c.fillStyle = "#fff"; rr(c, qx - 18, qy - 18, sz + 36, sz + 36, 24); c.fill(); c.fillStyle = "#000"; M2.forEach((row, r) => row.forEach((v, k) => { if (v) c.fillRect(qx + (k + 4) * q, qy + (r + 4) * q, q, q); })); y = qy + sz + 60; } else y += 80;
    c.fillStyle = "#fff"; c.font = `600 30px ${F.s}`; c.fillText("الكراسة تفاعلية في الموقع: صفحاتها، ونصها، ونسختاها للمذاكرة والمراجعة", PW / 2, y); y += 70;
    c.fillStyle = TH.acc; c.font = `700 30px ${F.s}`; c.fillText("ومن أدوات الدراسة في المكتبة لهذا الكتاب وغيره", PW / 2, y); y += 56;
    ["🌳 التشجير واللوحة الشجرية الجامعة", "📝 المختصر وبطاقات التذكر", "✍️ الاختبارات بمستوياتها", "⚖️ المقارنة العلمية بين الكتب", "🧭 المسارات العلمية المتدرجة"].forEach(t => { c.fillStyle = "#eaf4f0"; c.font = `26px ${F.s}`; c.fillText(t, PW / 2, y); y += 48; });
    c.fillStyle = "#cfe5dd"; c.font = `22px ${F.s}`; c.fillText(u.replace(/^https?:\/\//, ""), PW / 2, PH - 150);
  }
  /* صفحة الفهرس: الدروس وأرقام صفحاتها في الكراسة وفي الأصل */
  function tocPage(c, K) {
    const col = TH.c1; c.fillStyle = col; c.fillRect(0, 0, PW, 14); c.fillStyle = tint(col, .08); c.fillRect(0, 14, PW, 82);
    c.font = `600 22px ${F.s}`; c.fillStyle = col; c.textAlign = "right"; c.fillText(K.t, PW - M, 66); c.textAlign = "left"; c.fillStyle = "#6b7975"; c.fillText("كراسة مذاكرة ومراجعة", M, 66);
    let y = 140; c.textAlign = "right"; c.fillStyle = col; c.font = `700 40px ${F.s}`; c.fillText("📑 فهرس الدروس", PW - M, y + 30); y += 62;
    c.font = `21px ${F.s}`; c.fillStyle = "#55655f"; c.fillText("رقم القسم وعنوانه، ثم رقم صفحته في هذه الكراسة، ثم مداه في الكتاب الأصل.", PW - M, y + 16); y += 44;
    const rh = Math.max(34, Math.min(60, Math.floor((PH - 200 - y) / Math.max(1, K.secs.length))));
    K.secs.forEach((s, i) => { if (y + rh > PH - 120) return; const cc = COLS[i % COLS.length];
      if (i % 2 === 0) { c.fillStyle = tint(col, .045); c.fillRect(M, y, CW, rh); }
      c.fillStyle = cc; rr(c, PW - M - 6, y + 7, 6, rh - 14, 3); c.fill();
      c.fillStyle = col; c.font = `700 ${Math.min(25, rh - 14)}px ${F.s}`; c.textAlign = "right";
      c.fillText(wrap(toAr(i + 1) + ". " + s.t, CW - 300, `700 ${Math.min(25, rh - 14)}px ${F.s}`)[0], PW - M - 22, y + rh * .68);
      c.fillStyle = "#6b7975"; c.font = `19px ${F.s}`; c.textAlign = "left";
      c.fillText("ص " + toAr(s.p[0]) + "–" + toAr(s.p[1]) + " من الأصل", M + 104, y + rh * .68);
      c.fillStyle = cc; c.font = `700 23px ${F.s}`; c.textAlign = "center";
      c.fillText(toAr(s._pg || 0), M + 50, y + rh * .68); y += rh; });
    c.textAlign = "right"; c.font = `18px ${F.s}`; c.fillStyle = "#6b7975";
    c.fillText("الرقم الأوسط: صفحة القسم في هذه الكراسة • يسارًا: مداه في الكتاب الأصل", PW - M, PH - 96);
  }
  /* صفحة «بنية الكتاب»: إنفوجرافيك بمكونات الكراسة، وخريطة الأقسام بنسبة صفحاتها، ومصفوفة أدوات كل قسم */
  function infoPage(c, K, pages) {
    const col = TH.c1; c.fillStyle = col; c.fillRect(0, 0, PW, 14); c.fillStyle = tint(col, .08); c.fillRect(0, 14, PW, 82);
    c.font = `600 22px ${F.s}`; c.fillStyle = col; c.textAlign = "right"; c.fillText(K.t, PW - M, 66); c.textAlign = "left"; c.fillStyle = "#6b7975"; c.fillText("كراسة مذاكرة ومراجعة", M, 66);
    let y = 140; c.textAlign = "right"; c.fillStyle = col; c.font = `700 40px ${F.s}`; c.fillText("بنية الكتاب في لمحة", PW - M, y + 30); y += 56;
    c.font = `22px ${F.s}`; c.fillStyle = "#55655f"; c.fillText("ابدأ من هنا: حجم كل قسم، وأدوات المذاكرة فيه، ثم الخطة والمراجعة في الملحق آخر الكراسة.", PW - M, y + 20); y += 50;
    const all = K.secs.flatMap(s => s.blocks || []), cnt = k => all.filter(b => k.includes(b.k)).reduce((n, b) => n + (/^(def|qs|mcq|tf)$/.test(b.k) ? (b.items || []).length : 1), 0);
    const T = [["أقسام الكتاب", K.secs.length, "🧭"], ["مصطلحات معرَّفة", cnt(["def"]), "📖"], ["جداول ومقارنات", cnt(["table", "compare"]), "📊"], ["خرائط ومخططات", cnt(["map", "rank", "types", "cause"]), "🧠"], ["أسئلة وتمارين", cnt(["qs", "mcq", "tf"]) + (K.qs || []).length, "✍️"], ["دقائق المذاكرة", K.secs.reduce((n, s) => n + secMin(s), 0), "⏱"]];
    const tw = (CW - 2 * 20) / 3; T.forEach(([l, v, e], i) => { const x = PW - M - (i % 3 + 1) * tw - (i % 3) * 20, ty = y + Math.floor(i / 3) * 132, cc = COLS[i % COLS.length];
      c.fillStyle = tint(cc, .09); rr(c, x, ty, tw, 116, 18); c.fill(); c.fillStyle = cc; c.fillRect(x + tw - 8, ty + 14, 8, 88); c.font = "38px sans-serif"; c.textAlign = "left"; c.fillText(e, x + 20, ty + 72);
      c.textAlign = "right"; c.font = `700 50px ${F.s}`; c.fillText(toAr(v), x + tw - 26, ty + 62); c.font = `22px ${F.s}`; c.fillStyle = "#33433e"; c.fillText(l, x + tw - 26, ty + 98); });
    y += 2 * 132 + 26;
    // مفتاح الكراسة: دلالة كل لون ونوع نصي، يُعلن قبل الصفحات كما في الكراسات المطبوعة
    { const KEY = [["#1f6f8b", "آية قرآنية"], ["#6b4fa3", "حديث نبوي"], ["#b07a1e", "جملة محورية"], ["#0f5c4d", "كلام المصنف"], ["#a3462f", "شبهة وردها"], ["#6b7975", "حاشية وتخريج"]];
      c.fillStyle = tint(col, .06); rr(c, M, y, CW, 128, 16); c.fill();
      c.fillStyle = col; c.font = `700 24px ${F.s}`; c.textAlign = "right"; c.fillText("🔑 مفتاح الكراسة", PW - M - 18, y + 32);
      const kw = (CW - 40) / 3; KEY.forEach(([cc, l], i) => { const cl = PW - M - (i % 3 + 1) * kw, ky = y + 44 + Math.floor(i / 3) * 38;
        c.fillStyle = cc; rr(c, cl + 6, ky + 4, 18, 18, 5); c.fill();
        c.fillStyle = "#33433e"; c.font = `21px ${F.s}`; c.textAlign = "left"; c.fillText(l, cl + 32, ky + 20); });
      y += 146; }
    c.fillStyle = col; c.font = `700 28px ${F.s}`; c.textAlign = "right"; c.fillText("📏 الأقسام بنسبة صفحاتها في الأصل", PW - M, y + 28); y += 48;
    const tot = Math.max(1, K.secs.reduce((n, s) => n + (s.p[1] - s.p[0] + 1), 0)); let bx = PW - M;
    K.secs.forEach((s, i) => { const w = CW * (s.p[1] - s.p[0] + 1) / tot, cc = COLS[i % COLS.length]; c.fillStyle = cc; c.fillRect(bx - w, y, Math.max(1, w - 2), 56); if (w > 34) { c.fillStyle = "#fff"; c.font = `700 22px ${F.s}`; c.textAlign = "center"; c.fillText(toAr(i + 1), bx - w / 2, y + 36); } bx -= w; });
    c.font = `18px ${F.s}`; c.fillStyle = "#6b7975"; c.textAlign = "right"; c.fillText("ص " + toAr(K.secs[0] ? K.secs[0].p[0] : 1), PW - M, y + 82); c.textAlign = "left"; c.fillText("ص " + toAr(K.secs.length ? K.secs[K.secs.length - 1].p[1] : K.n || 0), M, y + 82); y += 108;
    // مصفوفة أدوات المذاكرة في كل قسم
    const KC = [["def", "📖", "تعريفات"], ["table", "📊", "جداول"], ["map", "🧠", "خرائط"], ["points", "📌", "مسائل"], ["quote", "❝", "نصوص"], ["qs", "✍️", "أسئلة"]], cw0 = 92, nameW = CW - KC.length * cw0;
    c.fillStyle = col; c.font = `700 28px ${F.s}`; c.textAlign = "right"; c.fillText("🧩 أدوات المذاكرة في كل قسم", PW - M, y + 28); y += 46;
    c.fillStyle = col; rr(c, M, y, CW, 46, 10); c.fill(); c.fillStyle = "#fff"; c.font = `600 20px ${F.s}`; c.fillText("القسم", PW - M - 16, y + 30); c.textAlign = "center"; KC.forEach(([, , l], j) => c.fillText(l, M + (KC.length - j - .5) * cw0, y + 30)); y += 46;
    const rh = Math.max(34, Math.min(52, Math.floor((PH - 140 - y) / Math.max(1, K.secs.length))));
    K.secs.forEach((s, i) => { if (y + rh > PH - 100) return; const cc = COLS[i % COLS.length]; if (i % 2 === 0) { c.fillStyle = tint(col, .05); c.fillRect(M, y, CW, rh); }
      c.textAlign = "right"; c.font = `600 ${rh > 40 ? 21 : 18}px ${F.s}`; c.fillStyle = cc; c.fillText((wrap(toAr(i + 1) + ". " + s.t, nameW - 30, c.font)[0] || ""), PW - M - 16, y + rh / 2 + 7);
      KC.forEach(([k], j) => { const n = (s.blocks || []).filter(b => b.k === k || (k === "table" && b.k === "compare") || (k === "points" && b.k === "steps")).reduce((m, b) => m + (b.k === "def" || b.k === "qs" ? (b.items || []).length : 1), 0), cx = M + (KC.length - j - .5) * cw0;
        if (n) { c.fillStyle = cc; c.beginPath(); c.arc(cx, y + rh / 2, Math.min(15, rh / 2 - 3), 0, 7); c.fill(); c.fillStyle = "#fff"; c.font = `700 17px ${F.s}`; c.textAlign = "center"; c.fillText(toAr(n), cx, y + rh / 2 + 6); } else { c.fillStyle = "#c9d3cf"; c.font = `20px ${F.s}`; c.textAlign = "center"; c.fillText("—", cx, y + rh / 2 + 7); } });
      y += rh; });
    // طريقة المذاكرة بالكراسة: خمس خطوات متتابعة
    if (y < PH - 330) { y += 34; c.fillStyle = col; c.font = `700 28px ${F.s}`; c.textAlign = "right"; c.fillText("🪜 كيف تذاكر بهذه الكراسة", PW - M, y + 28); y += 50;
      const ST = [["اقرأ", "تمهيد القسم وأدواته"], ["أجب", "عن «اختبر نفسك» دون نظر"], ["صحّح", "من مفتاح الإجابات"], ["علّم", "قرأت • راجعت • أتقنت"], ["راجع", "بالجدول المتباعد"]], sw = (CW - 4 * 10) / 5;
      ST.forEach(([t, d], i) => { const x = PW - M - (i + 1) * sw - i * 10, cc = COLS[i % COLS.length]; c.fillStyle = cc; c.beginPath(); c.moveTo(x + sw, y); c.lineTo(x + 18, y); c.lineTo(x, y + 45); c.lineTo(x + 18, y + 90); c.lineTo(x + sw, y + 90); c.lineTo(x + sw - (i ? 18 : 0), y + 45); c.closePath(); c.fill();
        c.fillStyle = "#fff"; c.textAlign = "center"; c.font = `700 26px ${F.s}`; c.fillText(toAr(i + 1) + ". " + t, x + sw / 2 + 4, y + 54); c.fillStyle = "#33433e"; c.font = `19px ${F.s}`; wrap(d, sw - 10, c.font).slice(0, 2).forEach((l, j) => c.fillText(l, x + sw / 2, y + 122 + j * 28)); }); }
  }
  async function fonts() { try { await Promise.all(["700 30px Amiri", "30px Amiri", "italic 25px Amiri", "600 30px \"IBM Plex Sans Arabic\"", "500 30px \"IBM Plex Sans Arabic\"", "30px \"IBM Plex Sans Arabic\""].map(f => document.fonts.load(f, "عربي"))); await document.fonts.ready; } catch (e) { } }

  /* ---------- الواجهة ---------- */
  async function open(q, id) {
    if (!id) return list();
    window.scrollTo(0, 0); $("#app").innerHTML = '<p class="mut" style="padding:30px;text-align:center">جارٍ إعداد الكراسة…</p>';
    const [L, K] = await Promise.all([getJ("kurrasa/_list.json"), getJ("kurrasa/" + id + ".json")]), inf = (L || {})[id] || {};
    if (!K || (!inf.ok && !can("kurrasa"))) return view(`<p class="note">هذه الكراسة غير متاحة بعد.</p><p><a href="#/kurrasat">← كراسات المكتبة</a></p>`);
    await fonts(); await theme(K.theme); const pages = layout(K), b = B(id);
    view(`<p><a href="#/kurrasat">← كراسات المكتبة</a></p><div class="kurhead"><h2>كراسة: ${esc(K.t)}</h2><p class="mut">${esc(K.a || "")} • ${toAr(pages.length)} صفحات من أصل ${toAr(K.n || 0)} • ${typeof SK !== "undefined" ? SK.cnt(K.secs.length, "قسم") : toAr(K.secs.length) + " قسمًا"}${inf.ok ? "" : " • معاينة للإدارة — غير منشورة"}</p></div>
      ${K.sample && can("kurrasa") ? `<div class="note">هذه صفحة تجريبية (القسم الأول) للمعاينة. إن رضيت بنمطها: <button class="btn p s" data-kur="smpok" data-id="${esc(id)}">اعتماد العينة وإكمال الكراسة</button> أو غيّر الخيارات من «إعادة الإعداد».</div>` : ""}
      <div class="row kurtools"><button class="btn p s" data-kur="pdf">⇩ PDF</button><button class="btn s" data-kur="zip">⇩ صور الصفحات (ZIP)</button><span class="seg kurmode" role="group" aria-label="طريقة الكراسة"><button type="button" data-kur="mode" data-m="study" aria-pressed="${MODE === "study"}" title="الأسئلة بسطور للإجابة، والأجوبة في «مفتاح الإجابات» آخر الكراسة">🧠 للمذاكرة</button><button type="button" data-kur="mode" data-m="review" aria-pressed="${MODE !== "study"}" title="الأجوبة تحت أسئلتها">👁 مراجعة سريعة</button></span><button class="btn s" data-kur="txt">عرض نصي</button>${typeof prBtn==="function"?prBtn("كراسة مراجعة"):""}${b ? `<a class="btn s" href="#/book/${esc(id)}/1">قراءة الأصل</a>` : ""}${can("kurrasa") ? `<button class="btn s" data-kur="ok" data-on="${inf.ok ? 0 : 1}">${inf.ok ? "إيقاف العرض" : "اعتماد ونشر"}</button><button class="btn s" data-kur="redo">إعادة الإعداد بخيارات…</button>` : ""}</div>
      ${can("kurrasa") ? `<div class="card kurform" id="kurredo" hidden>${optsForm(K.r, K.st)}<button class="btn p s" data-kur="redogo">أعِد الإعداد</button></div>` : ""}
      <p class="mut kurnote">أُعدّت الكراسة آليًّا من نص الكتاب نفسه بإيجاز وتنظيم، دون إضافة رأي أو معلومة من خارجه؛ والتعريفات والخلاصات بتصرف في الصياغة، أما ما بين «» فبلفظ الكتاب مع رقم صفحته. فارجع إلى الأصل عند النقل والاستشهاد.</p>
      ${typeof IGC !== "undefined" ? `<details class="kurig" id="kurig"><summary>🖼 بطاقات معرفية من الكراسة — إنفوجرافيك للمراجعة والمشاركة (أنواع، مقارنات، مراتب، تعريفات، أدلة، اختبر نفسك)</summary><div class="kurigb"></div></details>` : ""}<div class="kurpages" id="kurpages">${pages.map((_, i) => `<figure class="kurpg" data-n="${i}"><div class="kurph">صفحة ${toAr(i + 1)}</div><figcaption><button class="btn s" data-kur="png" data-n="${i}">⇩ صورة</button></figcaption></figure>`).join("")}</div><div id="kurtxt" hidden></div>`);
    window.__kur = { K, pages, id };
    const kig = document.getElementById("kurig"); if (kig) kig.addEventListener("toggle", () => { const b = kig.querySelector(".kurigb"); if (kig.open && !b.dataset.on) { b.dataset.on = 1; IGC.gallery(b, IGC.fromKurrasa(K), { file: "بطاقات " + K.t, th: "green" }); } });
    const io = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; const f = e.target; io.unobserve(f); const cv = document.createElement("canvas"); draw(cv, K, pages, +f.dataset.n); const im = new Image(); im.alt = "صفحة " + toAr(+f.dataset.n + 1) + " من كراسة " + K.t; im.src = cv.toDataURL("image/jpeg", .88); im.loading = "lazy"; const ph = f.querySelector(".kurph"), wr = document.createElement("div"); wr.className = "kurpw"; wr.appendChild(im);
      const pc = (v, t) => (v / t * 100).toFixed(2) + "%"; links(K, pages, +f.dataset.n).filter(x => x.to >= 0 && x.to !== +f.dataset.n).forEach(x => { const bt = document.createElement("button"); bt.type = "button"; bt.className = "kurlk"; bt.dataset.kurgo = x.to; bt.setAttribute("aria-label", (x.l || "القسم") + " ← صفحة " + toAr(x.to + 1)); bt.title = bt.getAttribute("aria-label"); Object.assign(bt.style, { left: pc(x.x, PW), top: pc(x.y, PH), width: pc(x.w, PW), height: pc(x.h, PH) }); wr.appendChild(bt); });
      if (ph) ph.replaceWith(wr); }), { rootMargin: "800px" });
    document.querySelectorAll(".kurpg").forEach(f => io.observe(f));
  }
  function textView(K) {
    const E = x => esc(x).replace(/==(.+?)==/g, "<mark>$1</mark>"), LT = ["أ", "ب", "ج", "د"], rev = MODE !== "study";
    const bl = b => b.k === "para" ? `${b.t ? `<h4>📄 ${esc(b.t)}</h4>` : ""}<div class="kurpara${b.full ? " full" : ""}">${b.items.map(x => `<p>${E(x)}</p>`).join("")}</div>`
      : b.k === "shubha" ? `<div class="kursh"><p class="kursht">✒️ الشبهة: ${esc(b.t)}</p><p><b>الجواب${b.p ? " (ص " + toAr(b.p) + ")" : ""}:</b></p><ul class="kurchk">${(b.a || []).map(x => `<li>${E(x)}</li>`).join("")}</ul></div>`
      : b.k === "dalil" ? `<h4>📜 ${esc(b.t || TTL.dalil)}</h4><ul class="kurdl">${b.items.map(x => `<li class="${/^\s*﴿/.test(x.n) ? "ay" : "hd"}">${esc(x.n)} ${x.ref ? esc(x.ref) : ""}${x.src ? ` <small class="mut">(${esc(x.src)}${x.p ? "، ص " + toAr(x.p) : ""})</small>` : ""}</li>`).join("")}</ul>`
      : b.k === "types" ? `<h4>🗂 ${esc(b.t || TTL.types)}</h4><dl class="kurty">${b.items.map(x => `<dt>${esc(x.n)}</dt><dd>${esc(x.d || "")}${x.ex ? `<br><small>مثاله: ${esc(x.ex)}</small>` : ""}</dd>`).join("")}</dl>`
      : b.k === "cause" ? `<h4>🩺 ${esc(b.t || TTL.cause)}</h4><table class="kurtb"><tr><th>${esc((b.h || [])[0] || "السبب")}</th><th>${esc((b.h || [])[1] || "العلاج")}</th></tr>${b.items.map(x => `<tr><td>${E(x.c)}</td><td>${E(x.r)}</td></tr>`).join("")}</table>`
      : b.k === "rank" ? `<h4>📶 ${esc(b.t || TTL.rank)}</h4><ol class="kurrk">${b.items.map(x => `<li><b>${esc(x.n)}</b>: ${esc(x.d || "")}</li>`).join("")}</ol>`
      : b.k === "mcq" ? `<h4>🔘 ${esc(b.t || TTL.mcq)}</h4>${b.items.map(x => `<details><summary>${esc(x.q)}<br>${x.o.map((o, i) => `<span class="kuropt">${LT[i]}) ${esc(o)}</span>`).join(" ")}</summary><p>الجواب: (${LT[x.a]}) ${esc(x.o[x.a])}</p></details>`).join("")}`
      : b.k === "tf" ? `<h4>✔️ ${esc(b.t || TTL.tf)}</h4>${b.items.map(x => `<details><summary>${esc(x.s)}</summary><p>${x.a ? "صواب ✓" : "خطأ ✗" + (x.fix ? "، والصواب: " + esc(x.fix) : "")}</p></details>`).join("")}`
      : b.k === "points" || b.k === "steps" ? `<h4>${ICON[b.k]} ${esc(b.t || TTL[b.k])}</h4><${b.k === "steps" ? "ol" : "ul"}>${b.items.map(x => `<li>${E(x)}</li>`).join("")}</${b.k === "steps" ? "ol" : "ul"}>`
      : b.k === "def" ? `<h4>📖 تعريفات</h4><dl>${b.items.map(d => `<dt>${esc(d.t)}</dt><dd>${esc(d.d)}</dd>`).join("")}</dl>`
      : b.k === "table" || b.k === "compare" ? `<h4>${ICON[b.k]} ${esc(b.t || TTL[b.k])}</h4><table class="kurtb"><tr>${(b.k === "compare" ? ["", b.a, b.b] : b.head).map(h => `<th>${esc(h)}</th>`).join("")}</tr>${b.rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</table>`
      : b.k === "map" ? `<h4>🧠 ${esc(b.t || TTL.map)}</h4><ul><li><b>${esc(b.root)}</b><ul>${b.c.map(x => `<li>${esc(x.t)}${x.c.length ? `<ul>${x.c.map(s => `<li>${esc(s)}</li>`).join("")}</ul>` : ""}</li>`).join("")}</ul></li></ul>`
      : b.k === "quote" ? `<blockquote>«${esc(b.t)}» <small>${b.src ? esc(b.src) + " • " : ""}${b.p ? (b.by && !/^رسول الله|^النبي/.test(b.by) ? esc(b.by) + "، نقله المؤلف في ص " : (b.by ? esc(b.by) + " — " : "") + "ص ") + toAr(b.p) : esc(b.by || "")}</small></blockquote>`
      : b.k === "sum" ? `<div class="kursum"><h4>📝 خلاصة القسم</h4><p>${E(b.t)}</p></div>` : b.k === "note" ? `<p class="note">⚠️ ${esc(b.t)}</p>` : b.k === "qs" ? `<h4>✍️ اختبر نفسك</h4>${b.items.map(x => `<details><summary>${esc(x.q)}</summary><p>${esc(x.a)}</p></details>`).join("")}` : "";
    return `<article class="kurtext">${K.s ? `<p class="brief">${esc(K.s)}</p>` : ""}${K.secs.map((s, i) => `<section><h3>${toAr(i + 1)}. ${esc(s.t)} <small class="mut">ص ${toAr(s.p[0])}–${toAr(s.p[1])}</small></h3>${s.lead ? `<p><i>${esc(s.lead)}</i></p>` : ""}${s.blocks.map(bl).join("")}${(rc => rc.length >= 3 ? `<h4>🧠 ${esc(TTL.recall)}</h4><ul class="kurrc">${rc.map(x => `<li><label><input type="checkbox"> ${esc(x)}</label></li>`).join("")}</ul>` : "")(recallOf(s))}</section>`).join("")}${(K.qs || []).length ? `<section><h3>أسئلة شاملة</h3>${bl({ k: "qs", items: K.qs })}</section>` : ""}</article>`;
  }
  const DL = () => document.getElementById("kurbooks") ? "" : `<datalist id="kurbooks">${BOOKS().filter(x => !x.hidden && !isArt(x) && !VOL2(x)).slice(0, 5000).map(x => `<option value="${esc(x.title)}">`).join("")}</datalist>`;
  const REQ = "طلب كراسة: ";
  async function loadReqs() {
    const box = $("#kurreqs"); if (!box || !Auth.sb) return;
    const { data } = await Auth.sb.from("admin_messages").select("id,user_name,subject,body,status,created_at").like("subject", REQ + "%").eq("status", "open").order("created_at", { ascending: false }).limit(50);
    if (!data || !data.length) { box.innerHTML = '<p class="mut">لا طلبات كراسات من الأعضاء الآن.</p>'; return; }
    box.innerHTML = `<h4>طلبات الأعضاء (${toAr(data.length)})</h4>${data.map(m => { const id = (m.body.match(/\[(p?[\w-]+)\]/) || [])[1] || "", b = B(id); return `<div class="bk"><b>${esc(m.subject.slice(REQ.length))}</b><span class="mut">${esc(m.user_name || "عضو")} • ${esc(typeof ago === "function" ? ago(m.created_at) : m.created_at)}</span><p>${esc(m.body.replace(/\s*\[[^\]]+\]\s*$/, ""))}</p><div class="row">${b ? `<button class="btn s p" data-kurreq="go" data-mid="${m.id}" data-id="${esc(id)}">أعِدّها (متوسطة)</button><button class="btn s" data-kurreq="pick" data-id="${esc(id)}">اختر الخيارات</button>` : ""}<button class="btn s" data-kurreq="no" data-mid="${m.id}">اعتذار</button></div></div>`; }).join("")}`;
  }
  async function list() {
    const q = (typeof parse === "function" ? parse().q : {}) || {};
    const L = (await getJ("kurrasa/_list.json")) || {}, staff = can("kurrasa"), ids = Object.keys(L).filter(k => L[k].ok || staff), Q = staff ? (await getJ("kurrasa/_queue.json")) || { items: [] } : null;
    view(`<div class="cmhero kur"><div>${SecDef.head("kurrasa")}</div></div>
      ${ids.length ? `<div class="agrid">${ids.map(k => `<a class="acard2" href="#/kurrasat/${esc(k)}">${typeof SK !== "undefined" ? SK.thumb("kurrasa", L[k].t || k, L[k].a || "", L[k].r ? RL[L[k].r] : "") : `<span class="acov" style="${typeof avHue === "function" ? avHue(k) : ""}"><i>📘</i><em>${esc((L[k].t || "").split(/\s+/).slice(0, 3).join(" "))}</em></span>`}<b>${esc(L[k].t || k)}</b><small class="mut">${L[k].sample ? '<em class="tag">صفحة تجريبية</em> ' : ""}${esc(L[k].a || "")} • ${typeof SK !== "undefined" ? SK.cnt(L[k].secs || 0, "قسم") : toAr(L[k].secs || 0) + " قسمًا"}${L[k].r ? " • " + RL[L[k].r] : ""}${L[k].ok ? "" : " • غير منشورة"}</small></a>`).join("")}</div>` : '<p class="note">لم تُصدر كراسات بعد. تختار الإدارة الكتب فتُعدّ كراساتها آليًا وتظهر هنا.</p>'}
      ${staff ? `<div class="card" style="margin-top:14px"><h3>اختيار كتاب لتحويله إلى كراسة (للإدارة)</h3><p class="mut">يُفضَّل كتاب اكتمل تدقيق نصه. يُعدّ القسم بقسمه من نص الكتاب، ويُتحقق من النصوص المنقولة بلفظها، وتُنشر الكراسة مباشرة ولك إيقاف عرضها.</p>
        <form data-form="kurq" class="kurform"><input name="t" list="kurbooks" placeholder="اكتب اسم الكتاب أو المقال ثم اختره" required value="${esc(q && q.req ? ((B(q.req) || {}).title || "") : "")}">${DL()}<input name="a" type="number" min="1" placeholder="من صفحة" style="width:7em"><input name="z" type="number" min="1" placeholder="إلى صفحة" style="width:7em"><button type="button" class="btn s" data-kur="addsrc">＋ أضف مصدرًا آخر</button><div id="kursrcs" class="chips"></div><input name="kt" placeholder="عنوان الكراسة (عند تعدد المصادر)">${optsForm()}<label>متطلبات المدير لهذه الكراسة (اختياري: ما يُراعى في الإعداد، مثل التركيز على الأدلة، أو مستوى الطلاب، أو أسئلة أكثر، أو جداول مقارنة)</label><textarea name="req" rows="3" maxlength="1500" placeholder="مثال: الكراسة لطلاب المرحلة الثانوية، أكثر من جداول المقارنة وخرائط المفاهيم، واذكر الدليل مع كل مسألة"></textarea><label class="inl"><input type="checkbox" name="smp" checked> صفحة تجريبية أولًا (القسم الأول) للمعاينة قبل الإعداد الكامل</label><button class="btn p">أعِدّ الكراسة</button></form><p id="kurqs" class="mut"></p>
        ${(Q.items || []).length ? `<p class="mut">في الطابور: ${(Q.items || []).map(x => esc((B(x.id || x) || {}).title || x.id || x) + (x.r ? " (" + RL[x.r] + ")" : "")).join("، ")}</p>` : ""}
        <div id="kurreqs"></div></div>` : `<div class="card" style="margin-top:14px"><h3>اطلب كراسة لكتاب</h3><p class="mut">اختر كتابًا من المكتبة تريد له كراسة مذاكرة موجزة متنوعة العرض، فتصل رسالتك وإشعار إلى الإدارة، ويصلك إشعار حين تُنشر.</p>
        ${Auth.user ? `<form data-form="kurreq" class="kurform"><input name="t" list="kurbooks" placeholder="اكتب اسم الكتاب ثم اختره" required>${DL()}<input name="n" maxlength="300" placeholder="ملاحظة اختيارية (مثل: أريدها مفصّلة، أو بأسئلة أكثر)"><button class="btn p">أرسل الطلب</button></form><p id="kurrs" class="mut"></p>` : `<p><a class="btn" href="#/account">سجّل الدخول لطلب كراسة</a></p>`}</div>`}`);
    if (staff) loadReqs();
  }
  const SRC = []; // مصادر الكراسة المجمّعة (كتب أو نطاق صفحات أو مقالات)
  document.addEventListener("click", async e => { const x = e.target.closest("[data-kur=addsrc],[data-kur=smpok]"); if (!x) return; e.preventDefault();
    if (x.dataset.kur === "addsrc") { const f = x.closest("form"), t = String(f.t.value || "").trim(), b = lib.books.find(y => y.title === t || y.setTitle === t); if (!b) return toast("اختر الاسم من القائمة");
      SRC.push({ b: b.id, a: +f.a.value || undefined, z: +f.z.value || undefined }); f.t.value = f.a.value = f.z.value = ""; $("#kursrcs").innerHTML = SRC.map(s => `<span class="chip">${esc((B(s.b) || {}).title || s.b)}${s.a || s.z ? " (ص " + (s.a || 1) + "–" + (s.z || "…") + ")" : ""}</span>`).join(""); return; }
    // اعتماد الصفحة التجريبية: يُعاد إلى الطابور بالخيارات نفسها دون «تجريبية» فيُعدّ كاملًا
    try { const L = (await getJ("kurrasa/_list.json")) || {}, it = (L[x.dataset.id] || {}).item || { id: x.dataset.id }; await GH.editJSON("data/kurrasa/_queue.json", o => { o = o && o.items ? o : { items: [] }; o.items = [Object.assign({}, it, { id: x.dataset.id })].concat(o.items.filter(y => (y.id || y) !== x.dataset.id)); return o; }, "كراسة: اعتماد العينة وإكمال الإعداد"); toast("اعتُمدت العينة، ويُعدّ الباقي الآن"); } catch (er) { toast(er.message); } });
  async function queue(id, r, st, free) { await GH.editJSON("data/kurrasa/_queue.json", o => { o = o && o.items ? o : { items: [] }; o.items = [Object.assign({ id, r: +r || 10 }, st && st.length ? { st } : {}, free ? { design: "free" } : {})].concat(o.items.filter(x => (x.id || x) !== id)); return o; }, "كراسة: «" + ((B(id) || {}).title || id) + "»"); }
  document.addEventListener("submit", async e => {
    const f = e.target.closest("[data-form=kurq]"); if (!f) return; e.preventDefault(); e.stopImmediatePropagation();
    const st = [...f.querySelectorAll("[name=st]:checked")].map(x => x.value); if (!st.length) return toast("اختر طريقة عرض واحدة على الأقل");
    const t = String(f.t.value || "").trim(), b = t ? lib.books.find(x => x.title === t || x.setTitle === t) : null; if (t && !b) return toast("اختر الاسم من القائمة");
    if (b) SRC.push({ b: b.id, a: +f.a.value || undefined, z: +f.z.value || undefined });
    if (!SRC.length) return toast("اختر مصدرًا");
    const multi = SRC.length > 1 || SRC[0].a || SRC[0].z, id = multi ? "k" + Date.now().toString(36) : SRC[0].b, smp = f.smp.checked;
    const item = Object.assign({ id, r: +f.r.value || 10 }, f.free && f.free.checked ? { design: "free" } : {}, st.length === STY.length ? {} : { st }, String(f.req && f.req.value || "").trim() ? { req: String(f.req.value).trim().slice(0, 1500) } : {}, multi ? { src: SRC.slice(), t: String(f.kt.value || "").trim() || "كراسة: " + SRC.map(s => (B(s.b) || {}).title || s.b).join(" + ") } : {}, smp ? { sample: 1 } : {});
    try { if (!GH.on) throw new Error("فعّل الإدارة المباشرة أولًا."); await GH.editJSON("data/kurrasa/_queue.json", o => { o = o && o.items ? o : { items: [] }; o.items = [item].concat(o.items.filter(x => (x.id || x) !== id)); return o; }, "كراسة: «" + (item.t || (B(id) || {}).title || id) + "»" + (smp ? " (صفحة تجريبية)" : ""));
      $("#kurqs").textContent = (smp ? "تُعدّ صفحة تجريبية أولًا؛ تظهر لك هنا للمعاينة ثم «اعتماد وإكمال»." : "أُضيفت إلى الطابور؛ يبدأ الإعداد خلال دقائق.") ; SRC.length = 0; $("#kursrcs").innerHTML = ""; f.reset(); } catch (x) { toast(x.message); }
  }, true);
  document.addEventListener("submit", async e => {
    const f = e.target.closest("[data-form=kurreq]"); if (!f) return; e.preventDefault(); e.stopImmediatePropagation();
    const t = String(f.t.value || "").trim(), b = BOOKS().find(x => x.title === t); if (!b) return toast("اختر اسم الكتاب من القائمة");
    try { const pg = typeof Members !== "undefined" ? await Members.page(Auth.user.id).catch(() => null) : null, nm = (pg && pg.name) || Auth.user.name || "عضو", note = String(f.n.value || "").trim();
      const { error } = await Auth.sb.from("admin_messages").insert({ user_id: Auth.user.id, user_name: nm, subject: (REQ + (b.setTitle || b.title)).slice(0, 120), body: "مطلوب لهذا الكتاب كراسة مذاكرة موجزة وعصرية ومتنوعة العرض ومساعدة على الفهم." + (note ? "\nملاحظة العضو: " + note : "") + " [" + b.id + "]" });
      if (error) throw new Error(error.message.replace(/^.*rate_limited:\s*/, ""));
      if (typeof tgNote === "function") tgNote("msg", { name: nm, subject: REQ + (b.setTitle || b.title), detail: note || "طلب كراسة مذاكرة" });
      $("#kurrs").textContent = "أُرسل طلبك إلى الإدارة، وسيصلك ردّها في رسائلك، جزاك الله خيرًا."; f.reset(); } catch (x) { toast(x.message || "تعذر الإرسال"); }
  }, true);
  document.addEventListener("click", async e => {
    const r = e.target.closest("[data-kurreq]"); if (!r) return; e.preventDefault(); const k = r.dataset.kurreq;
    try {
      if (k === "pick") { const f = $("[data-form=kurq]"); if (f) { f.t.value = (B(r.dataset.id) || {}).title || ""; f.scrollIntoView({ behavior: "smooth", block: "center" }); } return; }
      const reply = k === "go" ? "جزاك الله خيرًا، بدأ إعداد الكراسة المطلوبة، وتظهر في قسم الكراسات بعد انتهائها إن شاء الله." : "جزاك الله خيرًا على طلبك، نعتذر عن إعداد هذه الكراسة الآن.";
      if (k === "go") { if (!GH.on) throw new Error("فعّل الإدارة المباشرة أولًا."); await queue(r.dataset.id, 10); }
      const { error } = await Auth.sb.from("admin_messages").update({ reply, replied_at: new Date().toISOString(), status: "replied" }).eq("id", +r.dataset.mid); if (error) throw new Error(error.message);
      toast(k === "go" ? "أُضيفت إلى الطابور وأُشعر العضو" : "أُرسل الاعتذار إلى العضو"); loadReqs();
    } catch (x) { toast(x.message || "تعذر"); }
  });
  document.addEventListener("click", async e => {
    const g = e.target.closest("[data-kurgo]"); if (g) { e.preventDefault(); const t = document.querySelector(`.kurpg[data-n="${g.dataset.kurgo}"]`); if (t) t.scrollIntoView({ block: "start", behavior: "smooth" }); return; } // أزرار التنقل المرسومة على الصفحة
    const el = e.target.closest("[data-kur]"); if (!el) return; e.preventDefault(); const a = el.dataset.kur, X = window.__kur; if (!X) return;
    try {
      if (a === "png") { const cv = document.createElement("canvas"); draw(cv, X.K, X.pages, +el.dataset.n); cv.toBlob(bl => dl(`kurrasa-${X.id}-${+el.dataset.n + 1}.png`, bl), "image/png"); }
      else if (a === "zip") { const cv = document.createElement("canvas"), files = []; for (let i = 0; i < X.pages.length; i++) { toast("جارٍ رسم الصفحات " + toAr(i + 1) + " من " + toAr(X.pages.length)); draw(cv, X.K, X.pages, i); const bl = await new Promise(r => cv.toBlob(r, "image/jpeg", .9)); files.push([`kurrasa-${X.id}-${String(i + 1).padStart(2, "0")}.jpg`, new Uint8Array(await bl.arrayBuffer())]); } dl(`kurrasa-${X.id}.zip`, new Blob([EXT.zip(files)], { type: "application/zip" })); toast("حُفظت الكراسة صورًا"); }
      else if (a === "pdf") { const w = window.open("", "_blank"); if (!w) return toast("اسمح بالنوافذ المنبثقة"); const cv = document.createElement("canvas"), im = []; for (let i = 0; i < X.pages.length; i++) { draw(cv, X.K, X.pages, i); im.push(cv.toDataURL("image/jpeg", .9)); }
        const OR = location.origin, kur = OR + "/kurrasat/" + encodeURIComponent(X.id), bp = p => OR + "/book/" + encodeURIComponent(X.id) + "/" + (p || 1);
        const lk = (u, x, y, wd, h) => `<a href="${u}" target="_blank" rel="noopener" style="position:absolute;left:${(x / PW * 100).toFixed(2)}%;top:${(y / PH * 100).toFixed(2)}%;width:${(wd / PW * 100).toFixed(2)}%;height:${(h / PH * 100).toFixed(2)}%;display:block;font-size:1px;line-height:1;color:transparent;text-decoration:none">.</a>`;
        const pct = (v, T) => (v / T * 100).toFixed(2) + "%", nav = i => links(X.K, X.pages, i).filter(x => x.to >= 0 && x.to !== i).map(x => `<a href="#p${x.to}" aria-label="${esc(x.l || "القسم")}" style="position:absolute;display:block;left:${pct(x.x, PW)};top:${pct(x.y, PH)};width:${pct(x.w, PW)};height:${pct(x.h, PH)}"></a>`).join(""); // التنقل الداخلي فوق روابط الصفحات
        const pg = (P, u, i) => { const ls = []; if (P.cover) ls.push(lk(kur, 0, 0, PW, 760)); else { ls.push(lk(kur, 0, 0, PW, 96)); (P.items || []).forEach(it => { if (it.head && it.head.p) ls.push(lk(bp(it.head.p[0]), M, it.y, CW, it.h || 96)); else if (it.b && !it.final) { const s0 = X.K.secs[it.si]; ls.push(lk(bp(it.b.p || (s0 && s0.p ? s0.p[0] : 1)), M, it.y, CW, it.h || 40)); } }); }
          return `<div id="p${i}" style="position:relative;width:148mm;height:210mm;page-break-after:always;break-after:page;overflow:hidden"><img src="${u}" alt="صفحة ${toAr(i + 1)}" style="width:100%;height:100%;display:block">${ls.join("")}${nav(i)}</div>`; };
        w.document.write(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>كراسة ${esc(X.K.t)} — ${esc(SITENAME)}</title><style>@page{size:A5;margin:0}body{margin:0}</style></head><body>${X.pages.map((P, i) => pg(P, im[i], i)).join("")}<script>onload=()=>setTimeout(()=>print(),500)<\/script></body></html>`); w.document.close(); }
      else if (a === "mode") { const nm = el.dataset.m || (MODE === "study" ? "review" : "study"); if (nm === MODE) return; MODE = nm; try { localStorage.setItem("kur_mode", MODE); } catch (e) { } const sy = scrollY; await open({}, X.id); scrollTo(0, sy); return; }
      else if (a === "txt") { const t = $("#kurtxt"), p = $("#kurpages"); if (t.hidden) { t.innerHTML = textView(X.K); } t.hidden = !t.hidden; p.hidden = !t.hidden; el.textContent = t.hidden ? "عرض نصي" : "عرض الصفحات"; }
      else if (a === "ok") { if (!GH.on) throw new Error("فعّل الإدارة المباشرة أولًا."); await GH.editJSON("data/kurrasa/_list.json", o => { if (o && o[X.id]) o[X.id].ok = +el.dataset.on; return o; }, (el.dataset.on === "1" ? "اعتماد" : "إيقاف") + " كراسة: " + X.K.t); toast("حُفظ؛ يسري خلال دقائق"); }
      else if (a === "redo") { if (!GH.on) throw new Error("فعّل الإدارة المباشرة أولًا."); const box = $("#kurredo"); box.hidden = !box.hidden; }
      else if (a === "redogo") { if (!GH.on) throw new Error("فعّل الإدارة المباشرة أولًا."); const f = $("#kurredo"), st = [...f.querySelectorAll("[name=st]:checked")].map(x => x.value); if (!st.length) return toast("اختر طريقة عرض واحدة على الأقل"); await queue(X.id, f.r.value, st.length === STY.length ? null : st, f.querySelector("[name=free]") && f.querySelector("[name=free]").checked); f.hidden = true; toast("أُضيفت إلى الطابور؛ تُعاد بالخيارات الجديدة ويصلك إشعار عند انتهائها"); }
    } catch (x) { toast(x.message || "تعذر"); }
  });

  /* ---------- التنسيق وإعادة الصياغة (#/tahrir) ---------- */
  const EM = [["fmt", "تنسيق وتدقيق", "ألفاظ المتكلم نفسها بعد تصحيح الأخطاء ووضع الترقيم والفقرات والعناوين وحذف الحشو الكلامي"], ["rw", "إعادة صياغة بأسلوب كتابي", "المضمون نفسه بعربية فصيحة متصلة، بلا زيادة ولا نقص في المعنى"], ["proof", "تدقيق لغوي فقط", "تصحيح الإملاء والنحو والترقيم مع إبقاء الألفاظ والترتيب"], ["short", "اختصار قريب من الألفاظ", "نحو الثلث بسياقة متصلة"], ["tashkeel", "التشكيل الدقيق", "ضبط النص بالحركات بحسب الإعراب والصرف والمعنى في سياقه، دون تغيير حرف ولا كلمة؛ والمضبوط في الأصل (الآيات والأحاديث) يبقى بضبطه. اختر الكامل أو الجزئي (أواخر الكلمات والشدة)"]];
  async function tahrir(q) {
    let pre = ""; if (q.b && B(q.b)) { try { const b = await loadBook(q.b); pre = String(b.pages[(+q.p || 1) - 1] || "").split(/^\s*_{4,}\s*$/m)[0].replace(/^#+\s*/gm, ""); } catch (e) { } }
    view(`<h2>التنسيق وإعادة الصياغة</h2><p class="mut">خدمة للأعضاء: الصق نصًّا (تفريغ درس، أو مقالًا، أو فقرة من كتاب) واختر الخدمة. الأمانة شرط: لا تُضاف معلومة ولا رأي، ولا يُحذف شيء من المضمون، والآيات والأحاديث بلفظها. الحد ١٢٠٠٠ حرف في المرة. تعمل الخدمة بأكثر من محرك مجاني، فإن نفدت حصة أحدها انتقلت تلقائيًا إلى غيره.</p>
      <form data-form="tahrir"><div class="tabs" role="radiogroup">${EM.map(([k, t], i) => `<label class="chip"><input type="radio" name="m" value="${k}"${i === 0 ? " checked" : ""}> ${t}</label>`).join("")}</div>
      <p class="mut" id="tahd">${EM[0][2]}</p><label class="inl" id="tahpart" hidden><input type="checkbox" name="part" value="1"> تشكيل جزئي (أواخر الكلمات والشدة فقط)</label><textarea name="t" style="min-height:220px" maxlength="12000" required placeholder="الصق النص هنا">${esc(pre)}</textarea><div class="savebar"><button class="btn p">نفّذ</button> <span id="tahs" class="mut"></span></div></form>
      <div id="tahr" hidden><h3>النتيجة</h3><div class="note">النتيجة من إعداد آلي بالذكاء الاصطناعي؛ راجعها قبل النشر، وانسب الكلام إلى قائله، ونبّه على أن الصياغة بتصرف إن أعدت صياغته.</div><article class="tahout" id="tahout"></article><div class="row"><button class="btn s" data-tah="copy">نسخ</button><button class="btn s" data-tah="doc">وورد</button></div></div>`);
    document.querySelectorAll("[name=m]").forEach(r => r.onchange = () => { $("#tahd").textContent = (EM.find(x => x[0] === r.value) || [])[2] || ""; $("#tahpart").hidden = r.value !== "tashkeel"; });
  }
  document.addEventListener("submit", async e => {
    const f = e.target.closest("[data-form=tahrir]"); if (!f) return; e.preventDefault(); e.stopImmediatePropagation(); const st = $("#tahs"), bt = f.querySelector("button");
    if (typeof Auth === "undefined" || !Auth.user) return toast("سجّل الدخول لاستخدام الخدمة");
    bt.disabled = true; st.textContent = "جارٍ التنفيذ… قد يستغرق دقيقة";
    try { const r = await apiFetch("/api/edit", { method: "POST", headers: { "content-type": "application/json", Authorization: "Bearer " + (Auth.token || "") }, body: JSON.stringify({ mode: f.m.value, text: f.t.value, part: f.m.value === "tashkeel" && f.part && f.part.checked ? 1 : 0 }) }), j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || j.message || "تعذر التنفيذ"); $("#tahr").hidden = false; $("#tahout").innerHTML = String(j.text).split(/\n+/).filter(Boolean).map(l => /^#\s/.test(l) ? `<h4>${esc(l.replace(/^#\s*/, ""))}</h4>` : `<p>${esc(l)}</p>`).join(""); window.__tah = j.text; st.textContent = j.cover != null ? "ضُبط " + toAr(j.cover) + "٪ من الكلمات؛ وما لم يُضبط بقي كما في الأصل" : ""; $("#tahr").scrollIntoView({ behavior: "smooth" }); }
    catch (x) { st.textContent = x.message; } finally { bt.disabled = false; }
  }, true);
  document.addEventListener("click", async e => { const el = e.target.closest("[data-tah]"); if (!el || !window.__tah) return; e.preventDefault();
    if (el.dataset.tah === "copy") { try { await navigator.clipboard.writeText(window.__tah); toast("نُسخ"); } catch (x) { } }
    else dl("tahrir.doc", `<html><head><meta charset="utf-8"></head><body dir="rtl" style="font-family:'Traditional Arabic';font-size:16pt">${$("#tahout").innerHTML}</body></html>`, "application/msword"); });

  /* ---------- التفريغات في القارئ: كما أُلقي / منسَّق ومدقَّق / بأسلوب كتابي ---------- */
  const TFE = new Map();
  /* مسودة التفريغ تُقرأ من المخزن الخاص عبر api/booktext برمز الموظف، لا من ملف عام. */
  const tfDraft = async id => { try { const r = await fetch("api/booktext?b=" + encodeURIComponent(id) + "&draft=1", { headers: { Authorization: "Bearer " + ((typeof Auth !== "undefined" && Auth.token) || "") }, cache: "no-store" }); return r.ok ? await r.json() : null; } catch (e) { return null; } };
  async function tfReader(b, p) {
    if (!(typeof isTranscript === "function" ? isTranscript(b) : (b.tags || []).includes("tafrigh"))) return; const rb = $("#rb"), paper = $("#paper"); if (!rb || !paper || $(".tfseg")) return;
    if (!TFE.has(b.id)) TFE.set(b.id, tfDraft(b.id)); const d = await TFE.get(b.id), pg = d && d.pages && d.pages[String(p)];
    if (!pg || $(".tfseg")) return; const v = S.tfv || "o";
    paper.insertAdjacentHTML("afterbegin", `<div class="seg tfseg" role="radiogroup" aria-label="نص التفريغ">${[["o", "كما أُلقي"], ["f", "منسَّق ومدقَّق"], ["r", "بأسلوب كتابي"]].map(([k, t]) => `<button type="button" role="radio" data-tfv="${k}" aria-checked="${v === k}">${t}</button>`).join("")}</div><p class="mut tfnote" ${v === "r" ? "" : "hidden"}>صياغة المكتبة بتصرف لكلام الشيخ، بلا زيادة ولا نقص في المعنى؛ والأصل ما أُلقي.</p><p class="tflink"><a href="#/tfbook/${esc(b.id)}?v=${v === "r" ? "r" : "f"}">📘 اقرأ النسخة المحررة كاملة ككتاب معد للنشر والطباعة</a></p>`);
    const orig = rb.innerHTML, set = k => { rb.innerHTML = k === "o" ? orig : pageHtml(pg[k] || "", "", [], null); $$(".tfseg [data-tfv]").forEach(x => x.setAttribute("aria-checked", x.dataset.tfv === k)); const n = $(".tfnote"); if (n) n.hidden = k !== "r"; };
    if (v !== "o") set(v);
    $$(".tfseg [data-tfv]").forEach(x => x.onclick = () => { S.tfv = x.dataset.tfv; saveS(); set(x.dataset.tfv); });
  }
  /* ---------- النسخة المحررة للتفريغ (#/tfbook/<id>): كتاب معد للنشر والطباعة ----------
     صفحة عنوان، وتنبيه التحرير، وفهرس من العناوين، وفصول متصلة بنص «منسَّق ومدقَّق» أو «بأسلوب كتابي»، مع إحالة صفحات الأصل اختيارًا. */
  async function tfBook(q, id) {
    const b0 = B(id); if (!b0) return view('<p class="note">التفريغ غير موجود.</p>');
    view('<p class="mut" style="padding:30px;text-align:center">جارٍ إعداد النسخة المحررة…</p>');
    let b; try { b = await loadBook(id); } catch (e) { return view(`<p class="note">${esc(e.message)}</p>`); }
    if (!TFE.has(id)) TFE.set(id, tfDraft(id)); const d = await TFE.get(id);
    const v = q.v === "r" ? "r" : "f", refs = q.ref === "1", a = A(b.authorId), title = b.setTitle || b.title;
    // مراجعة المؤلف: نص ثابت يبقى في الطباعة والتصدير (الأصل «لم يراجعه المؤلف» حتى تثبتها الإدارة)
    let arv = ""; if (typeof ARV !== "undefined") { try { await ARV.load(); } catch (e) { } const ok = ARV.ok(b0), r = ARV.get(b0) || {}; arv = `<p class="tfb-arv"><span class="arvb ${ok ? "ok" : "no"}">${ok ? "✓ راجعه المؤلف" : "لم يراجعه المؤلف"}</span>${ok && r.note ? ` <small>${esc(r.note)}</small>` : ""}</p>`; }
    if (!d || !d.pages || !Object.keys(d.pages).length) return view(`<p><a href="#/tafrighat">← التفريغات</a></p><h2>${esc(title)}</h2><div class="note">النسخة المحررة لهذا التفريغ قيد الإعداد؛ تُجهَّز آليًا بعد اكتمال تحويله ومراجعته، ثم تظهر هنا.${can("kurrasa") ? ` <button class="btn s" data-tfq="${esc(id)}">قدّمه في طابور التجهيز</button>` : ""}</div><p><a class="btn" href="#/book/${esc(id)}/1">اقرأ التفريغ كما رُفع</a></p>`);
    const n = b.pages.length, edited = Object.keys(d.pages).length, chs = []; let cur = { t: "", ps: [] }, last = "";
    for (let i = 1; i <= n; i++) {
      const e = d.pages[String(i)], raw = e ? (e[v] || e.f || "") : String(b.pages[i - 1] || "").split(/^\s*_{4,}\s*$/m)[0];
      String(raw).split(/\n+/).map(l => l.trim()).filter(Boolean).forEach((l, k) => {
        if (/^#{1,3}\s/.test(l)) { const h = l.replace(/^#+\s*/, "").trim(); if (norm(h) === norm(cur.t || "") || chs.some(c => norm(c.t) === norm(h) && c.p >= i - 1)) return; /* عنوان مكرر في رأس الصفحة */ if (cur.ps.length || cur.t) chs.push(cur); cur = { t: h, p: i, ps: [] }; return; }
        // وصل الجملة المقطوعة بين صفحتين
        if (k === 0 && cur.ps.length && !/[.؟!:»)\]]$/.test(cur.ps[cur.ps.length - 1].t)) { cur.ps[cur.ps.length - 1].t += " " + l; return; }
        cur.ps.push({ t: l, p: i, raw: !e });
      });
    }
    if (cur.ps.length || cur.t) chs.push(cur);
    for (let i = chs.length - 1; i > 0; i--) if (!chs[i - 1].ps.length && chs[i - 1].t && chs[i].t) { chs[i].t = chs[i - 1].t + " — " + chs[i].t; chs[i].p = chs[i - 1].p; chs.splice(i - 1, 1); } // عنوان بلا نص يُضم إلى ما بعده
    const ch2 = chs.map((c, i) => Object.assign(c, { t: c.t || (i === 0 ? "تمهيد" : "تابع"), id: "tfc" + i }));
    const ORG = location.origin, tfbU = ORG + "/tfbook/" + encodeURIComponent(id) + "?v=" + v, tfB = p => ORG + "/book/" + encodeURIComponent(id) + "/" + (p || 1);
    const html = `<header class="tfb-title"><p class="tfb-site"><a href="${tfbU}">${esc(SITENAME)}</a></p><h1>${esc(title)}</h1><p class="tfb-au">${esc(a.name || "")}${died(a)}</p>${arv}<p class="tfb-sub">${v === "r" ? "تفريغ محرَّر بأسلوب كتابي" : "تفريغ منسَّق ومدقَّق"}</p>${b.source ? `<p class="tfb-src">${esc(b.source)}</p>` : ""}</header>
      <section class="tfb-note"><h2>تنبيه التحرير</h2><p>${v === "r" ? "هذه النسخة صياغة كتابية أعدّتها المكتبة لكلام الشيخ في دروسه المفرّغة، بلا زيادة في المعنى ولا نقص ولا تغيير لرأي أو ترجيح، مع حذف ما لا يناسب الكتابة من التكرار والاستطراد الشفهي. فالعبارات عبارات المكتبة والمضمون مضمون الشيخ؛ ويُرجع إلى النص كما أُلقي عند النقل الحرفي." : "هذه النسخة ألفاظ الشيخ نفسها بعد تصحيح أخطاء التفريغ الإملائية والنحوية الظاهرة، ووضع علامات الترقيم والفقرات والعناوين، وحذف الحشو الكلامي والتكرار اللفظي الذي لا يضيف معنى."} والآيات والأحاديث بلفظها. ${edited < n ? `<b>حُرِّر ${toAr(edited)} من ${toAr(n)} صفحة حتى الآن، وما لم يُحرَّر بعد يظهر كما رُفع.</b>` : ""}</p></section>
      <nav class="tfb-toc"><h2>الفهرس</h2><ol>${ch2.map(c => `<li><a href="${tfB(c.p)}" data-tfgo="${c.id}">${esc(c.t)}</a>${refs ? ` <small>(ص ${toAr(c.p || 1)} من الأصل)</small>` : ""}</li>`).join("")}</ol></nav>
      ${ch2.map(c => `<section class="tfb-ch" id="${c.id}"><h2>${esc(c.t)}</h2>${c.ps.map(x => `<p${x.raw ? ' class="tfb-raw"' : ""}>${typeof markSpans === "function" ? markSpans(x.t) : esc(x.t)}${refs ? ` <a class="tfb-ref" href="${tfB(x.p)}">[ص ${toAr(x.p)}]</a>` : ""}</p>`).join("")}</section>`).join("")}
      <footer class="tfb-end"><p>— تم بحمد الله —</p><p class="mut"><a href="${tfbU}">${esc(SITENAME)} • dawahlibrary.org</a> • أُعدّت هذه النسخة في ${esc(d.built || "")}</p></footer>`;
    const u = o => "#/tfbook/" + encodeURIComponent(id) + "?" + new URLSearchParams(Object.assign({ v, ref: refs ? "1" : "" }, o)).toString().replace(/&?ref=(&|$)/, "$1");
    view(`<p><a href="#/tafrighat">← التفريغات</a></p>
      <div class="row tfbtools"><div class="seg" role="radiogroup"><a role="radio" aria-checked="false" href="#/book/${esc(id)}/1">كما رُفع</a><a role="radio" aria-checked="${v === "f"}" href="${u({ v: "f" })}">منسَّق ومدقَّق</a><a role="radio" aria-checked="${v === "r"}" href="${u({ v: "r" })}">بأسلوب كتابي</a></div>
       <a class="btn s" href="${u({ ref: refs ? "" : "1" })}">${refs ? "إخفاء" : "إظهار"} صفحات الأصل</a><a class="btn p s" href="#/saff/${esc(id)}">صف للطباعة (كتاب)</a><button class="btn s" data-tfb="pdf">طباعة سريعة</button><button class="btn s" data-tfb="doc">وورد</button>${b.pdf ? `<a class="btn s" href="#/book/${esc(id)}/1">المصورة كما رُفعت</a>` : ""}</div>
      <article class="tfbook" id="tfbook">${html}</article>`);
    window.__tfb = { html, title, v };
  }
  const TFB_CSS = `@page{size:A5;margin:18mm 15mm 18mm}body{font-family:Amiri,'Traditional Arabic',serif;font-size:13.5pt;line-height:1.95;color:#111;direction:rtl}
    .tfb-title{text-align:center;page-break-after:always;padding-top:45mm}.tfb-title h1{font-size:26pt;color:#0f5c4d;margin:10mm 0 4mm}.tfb-site{color:#7a6a4a}.tfb-au{font-size:16pt}.tfb-sub{color:#0f5c4d}.tfb-src{font-size:10pt;color:#555}
    .tfb-note{page-break-after:always;font-size:11.5pt}.tfb-toc{page-break-after:always}.tfb-toc ol{line-height:2.1}.tfb-toc a{color:#111;text-decoration:none}
    .tfb-ch{page-break-before:always}.tfb-ch h2{color:#0f5c4d;text-align:center;border-bottom:1px solid #b88a2e;padding-bottom:3mm}.tfb-ch p{text-align:justify;text-indent:1.5em;margin:0 0 2mm}.tfb-ref,a.tfb-ref{color:#998;font-size:8pt;text-decoration:none}.tfb-site a,a.tfb-end,.tfb-end a{color:inherit;text-decoration:none}.tfb-end{text-align:center;margin-top:12mm}`;
  document.addEventListener("click", async e => {
    const g = e.target.closest("[data-tfgo]"); if (g) { e.preventDefault(); const t = document.getElementById(g.dataset.tfgo); if (t) t.scrollIntoView({ behavior: "smooth" }); return; }
    const q0 = e.target.closest("[data-tfq]"); if (q0) { e.preventDefault(); try { if (!GH.on) throw new Error("فعّل الإدارة المباشرة أولًا."); await GH.editJSON("data/tfedit/_queue.json", o => { o = o && o.items ? o : { items: [] }; o.items = [{ id: q0.dataset.tfq }].concat(o.items.filter(x => (x.id || x) !== q0.dataset.tfq)); return o; }, "تجهيز تفريغ: " + q0.dataset.tfq); toast("أُضيف في أول الطابور"); } catch (x) { toast(x.message); } return; }
    const el = e.target.closest("[data-tfb]"); if (!el || !window.__tfb) return; e.preventDefault(); const T_ = window.__tfb;
    const doc = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${esc(T_.title)}</title><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&display=swap"><style>${TFB_CSS}</style></head><body>${T_.html}`;
    if (el.dataset.tfb === "pdf") { const w = window.open("", "_blank"); if (!w) return toast("اسمح بالنوافذ المنبثقة"); w.document.write(doc + `<script>onload=()=>setTimeout(()=>print(),700)<\/script></body></html>`); w.document.close(); }
    else dl((T_.title || "tafrigh").replace(/[\\/:*?"<>|]+/g, " ").slice(0, 80) + ".doc", doc.replace("<html", '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"') + "</body></html>", "application/msword");
  });
  return { view: open, tahrir, tfReader, tfBook, layout, draw };
})();
