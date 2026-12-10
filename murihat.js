/* مرئيات المكتبة (#/murihat): مكتبة فيديوهات واردة من المالك، مخفية حتى أول مقطع معتمد.
   السجل data/murihat.json؛ العنصر لا يراه الزائر إلا إذا st==="approved" والمفتاح s.murihat===true (قرار المالك)،
   والمدير يرى كل شيء بوسم الحالة. لا ملفات فيديو في المستودع: src يشير إلى مخزن R2. */
const MRH = (() => {
  const adm = () => typeof isAdmin === "function" && isAdmin();
  const load = async () => { try { const r = await fetch("data/murihat.json?t=" + Math.floor(Date.now() / 6e4)); return r.ok ? (await r.json()).items || [] : []; } catch (e) { return []; } };
  const open = async () => { try { const sw = typeof swx === "function" ? await swx() : {}; return sw.murihat === true; } catch (e) { return false; } };
  const css = () => { if (document.getElementById("mrh-css")) return; const s = document.createElement("style"); s.id = "mrh-css"; s.textContent = ".mrh-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:14px}.mrh-c{display:block;border-radius:14px;overflow:hidden;background:var(--card,#fff);border:1px solid var(--bd,#0002);color:inherit;text-decoration:none}.mrh-t{aspect-ratio:16/9;background:#0f2a24 center/cover;position:relative}.mrh-t i{position:absolute;inset:auto 8px 8px auto;background:#000a;color:#fff;font-style:normal;font-size:.75rem;padding:2px 7px;border-radius:6px}.mrh-c b{display:block;padding:8px 10px 2px}.mrh-c span{display:block;padding:0 10px 10px;font-size:.82rem;opacity:.7}.mrh-st{display:inline-block;background:#b45309;color:#fff;border-radius:6px;padding:0 6px;font-size:.72rem;margin-inline-start:6px}.mrh-p video{width:100%;max-height:70vh;border-radius:12px;background:#000}"; document.head.appendChild(s); };
  const dur = s => { s = +s || 0; return s ? toAr(Math.floor(s / 60)) + ":" + toAr(String(s % 60).padStart(2, "0")) : ""; };
  const sign = async id => { try { const t = typeof Auth !== "undefined" && Auth.sb ? (await Auth.sb.auth.getSession()).data.session : null; const r = await fetch("/api/pages?mv=" + encodeURIComponent(id), { headers: t ? { Authorization: "Bearer " + t.access_token } : {} }); return r.ok ? await r.json() : null; } catch (e) { return null; } };
  const stb = v => v.st === "approved" ? "" : '<em class="mrh-st">قيد التجهيز</em>';
  const visible = async () => { const L = await load(), a = adm(); return a ? L : (await open()) ? L.filter(v => v.st === "approved") : []; };
  async function show(q, id) {
    css(); const L = await visible();
    if (!L.length) return view(`<h2>مرئيات</h2><p class="mut">هذا القسم غير متاح بعد.</p>`);
    if (id) { const v = L.find(x => x.id === decodeURIComponent(id)); if (!v) return view(`<h2>مرئيات</h2><p class="mut">لم نجد المقطع.</p><p><a class="btn" href="#/murihat">كل المرئيات</a></p>`);
      const btn = (h, t) => h ? `<a class="btn s" href="${esc(h)}">${t}</a> ` : "";
      return view(`<p><a href="#/murihat">→ مرئيات</a></p><div class="mrh-p"><video id="mrhv" controls playsinline preload="metadata"></video></div><h2>${esc(v.title)}${stb(v)}</h2><p>${esc(v.desc || "")}</p><p>${btn(v.text, "النص المكتوب")}${btn(v.lesson, "الدرس في الموقع")}${btn(v.book, "الكتاب")}${btn(v.sec, "القسم")}</p>`); sign(v.id).then(o => { const el = document.getElementById("mrhv"); if (el && o && o.src) { el.src = o.src; if (o.th) el.poster = o.th; } }); return; }
    return view(`<h2>مرئيات</h2><div class="mrh-g">${L.map(v => `<a class="mrh-c" href="#/murihat/${encodeURIComponent(v.id)}"><div class="mrh-t">${v.dur ? `<i>${dur(v.dur)}</i>` : ""}</div><b>${esc(v.title)}${stb(v)}</b><span>${esc(v.ser || "")}</span></a>`).join("")}</div>`);
  }
  return { view: show, visible };
})();
