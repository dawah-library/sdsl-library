/* مُقص الصورة الشخصية — وحدة قائمة بذاتها، بلا مكتبات، تعمل باللمس والفأرة.
   الاستعمال: PhotoCropper.open({src?, onSave(blob)})
   تفتح لوحة فوق الصفحة، وتعيد صورة مربعة 512×512 (JPEG) مقصوصة كما رآها المستخدم في الدائرة. */
(function () {
  if (window.PhotoCropper) return;
  const OUT = 512;      // مقاس المخرج المربع
  const Q = 0.9;        // جودة JPEG
  const CIRCLE = 0.74;  // نسبة الدائرة من عرض المساحة (كما في المعاينة)
  let el = null, img = null, base = 1, scale = 1, ox = 0, oy = 0;
  let dragging = false, last = null, pinch = null, onSave = null, stage, cv, ctx, zoom, pimg, okBtn;

  function css() {
    if (document.getElementById("pc-css")) return;
    const st = document.createElement("style");
    st.id = "pc-css";
    st.textContent = `
#pc-wrap{position:fixed;inset:0;z-index:2147483200;background:rgba(8,12,10,.72);display:flex;align-items:center;justify-content:center;padding:12px;direction:rtl}
#pc-box{background:#fff;color:#16241f;border-radius:18px;width:min(460px,100%);max-height:calc(100dvh - 24px);overflow:auto;padding:14px;box-shadow:0 18px 50px rgba(0,0,0,.35)}
#pc-box h3{margin:2px 0 10px;font-size:1.05rem}
#pc-stage{position:relative;width:100%;aspect-ratio:1;background:#0b0b0b;border-radius:14px;overflow:hidden;touch-action:none}
#pc-stage canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
#pc-mask{position:absolute;inset:0;pointer-events:none;background:radial-gradient(circle at 50% 50%,transparent 0 calc(50% - 1px),rgba(0,0,0,.55) calc(50% - 1px) 50%,rgba(0,0,0,.55) 50%)}
#pc-ring{position:absolute;left:50%;top:50%;width:74%;aspect-ratio:1;transform:translate(-50%,-50%);border:2px solid rgba(255,255,255,.9);border-radius:50%;pointer-events:none}
#pc-zoom{width:100%;margin:12px 0 4px}
#pc-prev{display:flex;gap:12px;align-items:center;margin-top:10px}
#pc-circ{width:84px;height:84px;border-radius:50%;overflow:hidden;background:#e6e9e4;flex:0 0 auto}
#pc-circ img{width:100%;height:100%;object-fit:cover;display:block}
#pc-hint{font-size:.85rem;color:#5b6b63;margin:6px 0 0}
#pc-acts{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}
`;
    document.head.appendChild(st);
  }

  function build(src) {
    css();
    el = document.createElement("div");
    el.id = "pc-wrap";
    el.innerHTML = `<div id="pc-box" role="dialog" aria-modal="true" aria-label="قص الصورة الشخصية">
      <h3>قص الصورة الشخصية</h3>
      <p id="pc-hint">اسحب الصورة لتحريكها، وقرّب بإصبعين أو بالشريط.</p>
      <div id="pc-stage"><canvas id="pc-cv"></canvas><div id="pc-ring"></div><div id="pc-mask"></div></div>
      <input id="pc-zoom" type="range" min="1" max="4" step="0.01" value="1">
      <div id="pc-prev"><div id="pc-circ"><img id="pc-pimg" alt=""></div>
        <div style="flex:1"><div style="font-size:.86rem">هكذا ستظهر دائرية في حسابك</div>
          <div id="pc-acts"><button class="btn p" id="pc-ok" type="button">حفظ الصورة</button><button class="btn" id="pc-cancel" type="button">إلغاء</button></div>
        </div></div>
    </div>`;
    document.body.appendChild(el);
    stage = document.getElementById("pc-stage");
    cv = document.getElementById("pc-cv");
    ctx = cv.getContext("2d");
    zoom = document.getElementById("pc-zoom");
    pimg = document.getElementById("pc-pimg");
    okBtn = document.getElementById("pc-ok");

    document.getElementById("pc-cancel").onclick = close;
    okBtn.onclick = save;
    el.addEventListener("click", e => { if (e.target === el) close(); });

    zoom.addEventListener("input", () => { scale = +zoom.value; clamp(); draw(); });
    stage.addEventListener("pointerdown", e => { if (!img) return; dragging = true; last = { x: e.clientX, y: e.clientY }; try { stage.setPointerCapture(e.pointerId); } catch (x) {} });
    stage.addEventListener("pointermove", e => { if (!dragging || !img) return; ox += e.clientX - last.x; oy += e.clientY - last.y; last = { x: e.clientX, y: e.clientY }; clamp(); draw(); });
    stage.addEventListener("pointerup", () => { dragging = false; });
    stage.addEventListener("pointercancel", () => { dragging = false; });
    stage.addEventListener("touchstart", e => { if (e.touches.length === 2) pinch = dist(e.touches); }, { passive: true });
    stage.addEventListener("touchmove", e => {
      if (e.touches.length === 2 && pinch) { const d = dist(e.touches); scale = Math.max(1, Math.min(4, scale * (d / pinch))); zoom.value = scale; pinch = d; clamp(); draw(); e.preventDefault(); }
    }, { passive: false });
    stage.addEventListener("touchend", () => { pinch = null; });
    window.addEventListener("resize", fit);
    if (src) load(src);
  }

  function dist(t) { const dx = t[0].clientX - t[1].clientX, dy = t[0].clientY - t[1].clientY; return Math.hypot(dx, dy); }

  function load(src) {
    img = new Image();
    img.crossOrigin = "anonymous";
    img.onerror = () => { // صورة من نطاق بلا سماح: نعيد المحاولة بلا crossOrigin (قد تمنع القراءة عند الحفظ)
      img = new Image();
      img.onload = ready;
      img.src = src;
    };
    img.onload = ready;
    img.src = src;
  }

  function ready() {
    scale = 1; zoom.value = 1; ox = 0; oy = 0; fit();
  }

  function fit() {
    if (!stage || !cv) return;
    const r = stage.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (img && r.width) {
      const need = r.width * CIRCLE;
      base = Math.max(need / img.width, need / img.height);
      clamp(); draw();
    }
  }

  function clamp() {
    if (!img) return;
    const r = stage.getBoundingClientRect(), s = base * scale;
    const w = img.width * s, h = img.height * s, half = r.width * (CIRCLE / 2);
    const mx = Math.max(0, (w / 2) - half), my = Math.max(0, (h / 2) - half);
    ox = Math.max(-mx, Math.min(mx, ox)); oy = Math.max(-my, Math.min(my, oy));
  }

  function draw() {
    if (!img) return;
    const r = stage.getBoundingClientRect(), s = base * scale;
    ctx.clearRect(0, 0, r.width, r.height);
    ctx.drawImage(img, r.width / 2 - (img.width * s) / 2 + ox, r.height / 2 - (img.height * s) / 2 + oy, img.width * s, img.height * s);
    const u = render(168);
    if (u) pimg.src = u;
  }

  // يرسم ما داخل الدائرة فقط بمقاس n ويعيد dataURL
  function render(n) {
    if (!img) return "";
    const r = stage.getBoundingClientRect(), s = base * scale, side = r.width * CIRCLE;
    const c = document.createElement("canvas"); c.width = n; c.height = n;
    const g = c.getContext("2d");
    const sw = side / s, sh = side / s;
    const sx = img.width / 2 - (ox + side / 2) / s;
    const sy = img.height / 2 - (oy + side / 2) / s;
    g.fillStyle = "#fff"; g.fillRect(0, 0, n, n);
    g.drawImage(img, sx, sy, sw, sh, 0, 0, n, n);
    try { return c.toDataURL("image/jpeg", Q); } catch (e) { return ""; }
  }

  function hint(msg) {
    const h = document.getElementById("pc-hint");
    if (h) { h.textContent = msg; h.style.color = "#8a1f1f"; h.style.fontWeight = "600"; }
  }

  // تحويل dataURL إلى Blob بلا fetch: سياسة المحتوى في الموقع لا تسمح بـconnect-src data:،
  // فكان fetch(dataURL) يُرفض فيبدو زر الحفظ كأنه لا يعمل.
  function dataUrlToBlob(url) {
    const comma = url.indexOf(",");
    const meta = url.slice(0, comma), data = url.slice(comma + 1);
    const mime = (meta.match(/data:([^;]+)/) || [])[1] || "image/jpeg";
    const bin = atob(data);
    const u = new Uint8Array(bin.length);
    for (let k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k);
    return new Blob([u], { type: mime });
  }

  function save() {
    const url = render(OUT);
    if (!url) { hint("تعذّر قراءة الصورة، جرّب صورة أخرى."); return; }
    if (okBtn) okBtn.disabled = true;
    let blob;
    try {
      blob = dataUrlToBlob(url);
    } catch (e) {
      hint("تعذّر تجهيز الصورة للحفظ: " + (e && e.message ? e.message : e));
      if (okBtn) okBtn.disabled = false;
      return;
    }
    const cb = onSave;
    close();
    try { if (cb) cb(blob); } catch (e) { /* onSave يتولى رسالة الخطأ في الصفحة */ }
  }

  function close() {
    window.removeEventListener("resize", fit);
    if (el && el.parentNode) el.parentNode.removeChild(el);
    el = null; img = null; onSave = null; stage = null;
  }

  window.PhotoCropper = {
    open(o) { o = o || {}; if (el) close(); onSave = o.onSave || null; build(o.src || ""); },
    close
  };
})();
