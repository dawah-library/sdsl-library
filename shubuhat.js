/* شبهات وردود (#/shubuhat): أجوبة مشايخ الدعوة عن الشبهات المثارة، موثقة بمصادرها. نسخة تجريبية بقرار المالك.
   البيانات data/shubuhat.json؛ «الرد التفصيلي» يفتح المادة نفسها في الموقع. لا نص يُولَّد: الرد المختصر تلخيص لنص الجواب المنشور. */
const SHB = (() => {
  const css = () => { if (document.getElementById("shb-css")) return; const s = document.createElement("style"); s.id = "shb-css"; s.textContent = ".shb-beta{display:inline-block;background:#b45309;color:#fff;border-radius:999px;padding:3px 12px;font-size:.85rem;margin:0 0 8px}.shb-g{display:grid;gap:14px}.shb-c{border:1px solid var(--bd,#0002);border-radius:14px;padding:14px 16px;background:var(--card,#fff)}.shb-c h3{margin:6px 0}.shb-ax{display:inline-block;background:#0f766e22;color:#0f766e;border-radius:6px;padding:1px 9px;font-size:.78rem;margin-inline-end:6px}.shb-c p{margin:8px 0}.shb-c .shb-l{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:8px;font-size:.88rem}.shb-r{margin-top:10px;font-size:.85rem}.shb-r summary{cursor:pointer;font-weight:700}.shb-r ol{margin:6px 0 0;padding-inline-start:20px}.shb-f{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}"; document.head.appendChild(s); };
  const load = async () => { try { const r = await fetch("data/shubuhat.json?t=" + Math.floor(Date.now() / 6e4)); return r.ok ? await r.json() : null; } catch (e) { return null; } };
  async function show(q) {
    css(); const d = await load();
    if (!d) return view(`<h2>شبهات وردود</h2><p class="mut">تعذر تحميل القسم. أعد المحاولة.</p>`);
    const ax = q.ax || "", axes = [...new Set(d.items.flatMap(x => x.ax))], L = d.items.filter(x => !ax || x.ax.includes(ax));
    const host = u => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return u; } };
    return view(`<div class="pghead" data-k="fatawa" aria-hidden="true"></div>${d.beta ? '<span class="shb-beta">نسخة تجريبية قيد التحسين</span>' : ""}<h2>${esc(d.title)}</h2><p>${esc(d.lead)}</p>
    <div class="shb-f"><a class="btn s${ax ? "" : " p"}" href="#/shubuhat">الكل (${toAr(d.items.length)})</a>${axes.map(a => `<a class="btn s${ax === a ? " p" : ""}" href="#/shubuhat?ax=${encodeURIComponent(a)}">${esc(a)}</a>`).join("")}</div>
    <div class="shb-g">${L.map(x => `<article class="shb-c"><div>${x.ax.map(a => `<span class="shb-ax">${esc(a)}</span>`).join("")}</div><h3>${esc(x.q)}</h3><p><b>الرد المختصر:</b> ${esc(x.brief)}</p>
      <div class="shb-l"><a class="btn p s" href="#/book/${esc(x.detail)}/1">الرد التفصيلي</a>${x.confirm.length ? "<span>روابط تأكيدية:</span>" + x.confirm.map(u => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(host(u))}</a>`).join(" • ") : ""}</div>${x.refs && x.refs.length ? `<details class="shb-r"><summary>ثبت المراجع</summary><ol>${x.refs.map(r => `<li>${esc(r)}</li>`).join("")}</ol></details>` : ""}</article>`).join("")}</div>`);
  }
  return { view: show };
})();
