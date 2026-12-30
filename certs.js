/* الشهادات الرقمية (المرحلة ١): شهادة إتمام اختبار كتاب، وشهادة إتمام قراءة كتاب.
   - الاستحقاق يُحسب على الخادم (دالة issue_cert في Supabase) من نشاط مسجَّل، لا من ادعاء الواجهة.
   - الصورة تُرسم في المتصفح (Canvas) وتُنزَّل PNG أو PDF، ولا تُخزَّن؛ يُحفظ سجل صغير فقط (الرمز والسبب والاسم والتاريخ).
   - الاسم المطبوع: cert_name من «حسابي»، وإلا الاسم الظاهر. والتاريخ هجري (أم القرى) وميلادي.
   - صفحة التحقق العلنية: #/verify/<الرمز>. */
const CERT = (() => {
  const G = "#b8923a", GR = "#0f5a47", CREAM = "#f7f1e1", INK = "#16372f";
  const cloud = () => typeof Auth !== "undefined" && Auth.mode === "cloud" && Auth.user && Auth.sb;
  const KIND = { quiz: ["شهادة إتمام", "اختبار الكتاب"], read: ["شهادة إتمام", "قراءة الكتاب"], group: ["شهادة مشاركة", "القراءة الجماعية"], tala: ["بطاقة تشجيع", "الطلائع"], card: ["بطاقة تشجيع", "المكتبة"], course: ["شهادة إتمام مقرر", "البرامج الدراسية"], prog: ["شهادة إتمام برنامج", "البرامج الدراسية"] };
  let fontsP = null;
  const fonts = () => fontsP || (fontsP = (async () => {
    try {
      const defs = [["Aref Ruqaa", "assets/fonts/aref-4.woff2", "400"], ["Aref Ruqaa", "assets/fonts/aref-7.woff2", "700"], ["Amiri", "assets/fonts/amiri-400.woff2", "400"], ["Amiri", "assets/fonts/amiri-700.woff2", "700"]];
      await Promise.all(defs.map(async ([n, u, w]) => { const f = new FontFace(n, `url(${u})`, { weight: w }); await f.load(); document.fonts.add(f); }));
    } catch (e) { }
  })());
  const img = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
  const dateLine = d => { d = d ? new Date(d) : new Date(); return (window.HJ ? HJ.fmt(d) : "") + (window.HJ ? "  الموافق  " + HJ.greg(d) : ""); };
  function wrap(ctx, text, maxW) {
    const ws = String(text).split(/\s+/), lines = []; let cur = "";
    ws.forEach(w => { const t = cur ? cur + " " + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; });
    if (cur) lines.push(cur); return lines;
  }
  async function draw(c) {
    await fonts(); const logo = await img("assets/logo-sdsl.png");
    const W = 1600, H = 1130, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const x = cv.getContext("2d"); x.direction = "rtl"; x.textAlign = "center"; x.textBaseline = "alphabetic";
    x.fillStyle = CREAM; x.fillRect(0, 0, W, H);
    x.strokeStyle = GR; x.lineWidth = 8; x.strokeRect(38, 38, W - 76, H - 76);
    x.strokeStyle = G; x.lineWidth = 2.5; x.strokeRect(62, 62, W - 124, H - 124);
    [[62, 62], [W - 62, 62], [62, H - 62], [W - 62, H - 62]].forEach(([a, b]) => { x.fillStyle = G; x.beginPath(); x.arc(a, b, 9, 0, 7); x.fill(); });
    const k = KIND[c.kind] || KIND.quiz;
    if (logo) x.drawImage(logo, W / 2 - 62, 84, 124, 124);
    x.fillStyle = GR; x.font = "700 36px Amiri"; x.fillText("مكتبة الدعوة السلفية الرقمية", W / 2, 244);
    x.font = "700 112px 'Aref Ruqaa'"; x.fillText(k[0], W / 2, 365);
    x.fillStyle = "#8a6a1f"; x.font = "400 34px Amiri"; x.fillText(k[1], W / 2, 415);
    x.fillStyle = INK; x.font = "400 36px Amiri"; x.fillText("تشهد المكتبة بأن", W / 2, 468);
    let fs = 100; const nm = c.name || "قارئ المكتبة"; x.fillStyle = G;
    do { x.font = `700 ${fs}px 'Aref Ruqaa'`; fs -= 4; } while (x.measureText(nm).width > 1100 && fs > 40);
    x.fillText(nm, W / 2, 604);
    const nw = Math.min(1150, x.measureText(nm).width + 160); x.strokeStyle = G; x.lineWidth = 3; x.beginPath(); x.moveTo(W / 2 - nw / 2, 636); x.lineTo(W / 2 + nw / 2, 636); x.stroke();
    x.fillStyle = INK; x.font = "400 42px Amiri";
    const rs = wrap(x, c.reason + "، فجزاه الله خيرًا وزاده علمًا وعملًا.", 1100);
    rs.slice(0, 4).forEach((l, i) => x.fillText(l, W / 2, 710 + i * 66));
    // الختم
    const sx = 250, sy = 935, R = 100;
    x.fillStyle = GR; x.beginPath(); x.arc(sx, sy, R, 0, 7); x.fill();
    x.strokeStyle = "#e8c76a"; x.lineWidth = 3; x.beginPath(); x.arc(sx, sy, R - 8, 0, 7); x.stroke();
    x.lineWidth = 1.5; x.beginPath(); x.arc(sx, sy, R - 18, 0, 7); x.stroke();
    x.fillStyle = CREAM; x.beginPath(); x.arc(sx, sy, R - 22, 0, 7); x.fill();
    if (logo) x.drawImage(logo, sx - 62, sy - 62, 124, 124);
    // التذييل
    x.textAlign = "right"; x.fillStyle = INK; x.font = "400 30px Amiri";
    x.fillText(dateLine(c.created_at), W - 130, 905);
    x.font = "400 26px Amiri"; x.fillStyle = "#555"; x.fillText("رقم الشهادة: " + c.code, W - 130, 950);
    x.direction = "ltr"; x.textAlign = "right"; x.font = "400 24px Amiri"; x.fillText("dawahlibrary.org/#/verify/" + c.code, W - 130, 995);
    x.direction = "rtl"; x.textAlign = "right"; x.font = "400 26px Amiri"; x.fillStyle = INK; x.fillText("أُصدرت باسم المكتبة", W - 130, 860);
    return cv;
  }
  const blobOf = (cv, t, q) => new Promise(r => cv.toBlob(r, t, q));
  async function pdfBlob(cv) {
    const jb = await blobOf(cv, "image/jpeg", .93), jd = new Uint8Array(await jb.arrayBuffer()), enc = new TextEncoder();
    const parts = [], offs = []; let len = 0; const add = b => { const u = typeof b === "string" ? enc.encode(b) : b; parts.push(u); len += u.length; };
    add("%PDF-1.4\n"); const obj = (n, s) => { offs[n] = len; add(n + " 0 obj\n" + s + "\nendobj\n"); };
    obj(1, "<</Type/Catalog/Pages 2 0 R>>"); obj(2, "<</Type/Pages/Kids[3 0 R]/Count 1>>");
    obj(3, "<</Type/Page/Parent 2 0 R/MediaBox[0 0 842 595]/Resources<</XObject<</I 4 0 R>>>>/Contents 5 0 R>>");
    offs[4] = len; add(`4 0 obj\n<</Type/XObject/Subtype/Image/Width ${cv.width}/Height ${cv.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jd.length}>>\nstream\n`); add(jd); add("\nendstream\nendobj\n");
    const cs = "q 842 0 0 595 0 0 cm /I Do Q"; obj(5, `<</Length ${cs.length}>>\nstream\n${cs}\nendstream`);
    const xr = len; add("xref\n0 6\n0000000000 65535 f \n"); for (let i = 1; i <= 5; i++) add(String(offs[i]).padStart(10, "0") + " 00000 n \n");
    add(`trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n${xr}\n%%EOF`);
    return new Blob(parts, { type: "application/pdf" });
  }
  const save = (blob, name) => { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); };
  async function download(c, f) {
    const cv = await draw(c), nm = "شهادة-" + c.code;
    if (f === "pdf") save(await pdfBlob(cv), nm + ".pdf"); else save(await blobOf(cv, "image/png"), nm + ".png");
  }
  async function issue(k, ref, title, sc, n) {
    if (!cloud()) return { ok: false, err: "login" };
    try {
      const nm = (Auth.user.certName || Auth.user.name || "");
      const { data, error } = await Auth.sb.rpc("issue_cert", { k, r: ref, ttl: title, nm, sc: sc == null ? null : sc, nq: n == null ? null : n });
      if (error) return { ok: false, err: error.message || "rpc" }; return data || { ok: false, err: "empty" };
    } catch (e) { return { ok: false, err: "net" }; }
  }
  async function mineList() {
    const { data } = await Auth.sb.from("certificates").select("*").eq("user_id", Auth.user.id).order("created_at", { ascending: false }); return data || [];
  }
  const ERR = { score: "النتيجة دون ٨٠٪ أو الأسئلة أقل من ٨.", noread: "لإصدار الشهادة يلزم أن تكون قرأت ٢٠٪ على الأقل من صفحات الكتاب داخل المكتبة وأنت مسجّل الدخول.", notdone: "لم يُسجَّل لك إتمام هذا الكتاب بعد.", login: "سجّل الدخول بحساب Google ليتم إصدار الشهادة.", net: "تعذّر الاتصال الآن." };
  // بعد انتهاء اختبار: استحقاق شهادة؟
  async function quizDone(cur) {
    const box = document.getElementById("qzres"); if (!box || !cur) return;
    const pc = cur.pc, n = cur.n; if (n < 8 || pc < 80) return;
    const b = (typeof B === "function" && B(cur.b)) || {}, ttl = b.setTitle || b.title || cur.b;
    const holder = document.createElement("div"); holder.className = "note"; holder.style.margin = "8px 0"; box.appendChild(holder);
    if (!cloud()) { holder.innerHTML = "🏅 نتيجتك تؤهلك لشهادة رقمية باسمك. <a href=\"#/account\">سجّل الدخول</a> لتحصل عليها."; return; }
    holder.textContent = "جارٍ التحقق من استحقاق الشهادة…";
    const r = await issue("quiz", cur.b, ttl, cur.s, n);
    if (r.ok) holder.innerHTML = `🏅 <b>استحققت شهادة إتمام اختبار هذا الكتاب.</b> <a class="btn p" href="#/certs">احصل عليها</a>`;
    else holder.textContent = ERR[r.err] || "لم تُصدر الشهادة الآن.";
  }
  const cardHtml = c => `<div class="card" style="margin:8px 0"><b>${esc(c.title)}</b><span>${esc(c.reason)}</span><span class="mut">${esc(dateLine(c.created_at))} • ${esc(c.code)}</span>
    <div class="row" style="gap:6px;margin-top:6px"><button class="chip" data-cd="${esc(c.code)}" data-f="png">🖼️ صورة</button><button class="chip" data-cd="${esc(c.code)}" data-f="pdf">📄 PDF</button><button class="chip" data-cd="${esc(c.code)}" data-f="view">👁️ معاينة</button><a class="chip" href="#/verify/${esc(c.code)}">🔎 صفحة التحقق</a></div></div>`;
  async function mine() {
    window.__certs = [];
    view(`<h2>🏅 شهاداتي</h2><p class="mut">شهادات رقمية تصدرها المكتبة باسمك (المكتوب في «حسابي ← الاسم الذي يُكتب في الشهادات») عن نشاط مسجَّل على حسابك. لا تُخزَّن الصورة عندنا؛ تُرسم عند التنزيل.</p><div id="cmain" class="mut">جارٍ التحميل…</div><div id="cprev"></div>`);
    const m = document.getElementById("cmain");
    if (!cloud()) { m.innerHTML = 'تحتاج إلى تسجيل الدخول بحساب Google. <a href="#/account">حسابي</a>'; return; }
    try {
      const [list, rd] = await Promise.all([mineList(), Auth.sb.from("book_reads").select("book_id,done_at").eq("user_id", Auth.user.id).not("done_at", "is", null)]);
      window.__certs = list; const have = new Set(list.filter(c => c.kind === "read").map(c => c.ref));
      const pend = (rd.data || []).filter(x => !have.has(x.book_id) && typeof B === "function" && B(x.book_id));
      m.className = ""; m.innerHTML = (pend.length ? `<div class="note"><b>كتب أتممت قراءتها ويمكنك طلب شهادة عنها:</b>${pend.map(x => `<div style="margin:4px 0">${esc(B(x.book_id).title)} <button class="chip" data-cissue="${esc(x.book_id)}">اطلب الشهادة</button></div>`).join("")}</div>` : "") + (list.length ? list.map(cardHtml).join("") : '<p class="mut">لا شهادات بعد. أتمّ اختبار كتاب بنسبة ٨٠٪ فأكثر (بعد أن تقرأ منه)، أو أتمّ قراءة كتاب، فتظهر هنا.</p>');
    } catch (e) { m.textContent = "تعذّر التحميل. قد يحتاج الموقع إلى تفعيل جدول الشهادات."; }
  }
    async function verify(code) {
    view(`<h2>🔎 التحقق من شهادة</h2><form class="sbox" onsubmit="location.hash='#/verify/'+encodeURIComponent(this.c.value.trim());return false" style="max-width:420px"><input name="c" dir="ltr" placeholder="DL-XXXX-XXXX" value="${esc(code || "")}" aria-label="رمز الشهادة"><button>تحقق</button></form><div id="vres" class="mut"></div><div id="cprev"></div>`);
    if (!code) return; const r = document.getElementById("vres"); r.textContent = "جارٍ التحقق…";
    try {
      const sb = (typeof Auth !== "undefined" && Auth.sb) || null; if (!sb) { r.textContent = "التحقق يحتاج اتصال الموقع بقاعدة البيانات."; return; }
      const { data, error } = await sb.rpc("verify_cert", { cd: code }); if (error) throw error;
      const c = data && data[0]; if (!c) { r.innerHTML = '<div class="note">لا توجد شهادة بهذا الرمز.</div>'; return; }
      r.className = ""; r.innerHTML = `<div class="note">✔ شهادة صحيحة صادرة عن المكتبة: <b>${esc(c.name)}</b>، ${esc(c.reason)}، بتاريخ ${esc(dateLine(c.created_at))}.</div>`;
      prev(c);
    } catch (e) { r.textContent = "تعذّر التحقق الآن."; }
  }
  async function prev(c) { const cv = await draw(c); cv.style.cssText = "width:100%;max-width:820px;border:1px solid #ccc;border-radius:6px;margin-top:10px"; const p = document.getElementById("cprev"); if (p) { p.innerHTML = ""; p.appendChild(cv); } }
  document.addEventListener("click", async e => {
    const b = e.target.closest("[data-cd]"), i = e.target.closest("[data-cissue]");
    if (b) { const c = (window.__certs || []).find(x => x.code === b.dataset.cd); if (!c) return; b.disabled = true; try { if (b.dataset.f === "view") await prev(c); else await download(c, b.dataset.f); } finally { b.disabled = false; } }
    else if (i) { i.disabled = true; const bk = B(i.dataset.cissue), r = await issue("read", i.dataset.cissue, bk.title); if (r.ok) mine(); else { i.disabled = false; toast(ERR[r.err] || "تعذّر الإصدار"); } }
  });
  return { view: mine, verify, quizDone, draw, download };
})();
