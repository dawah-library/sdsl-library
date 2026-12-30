/* شبهات وردود (#/shubuhat): أجوبة مشايخ الدعوة عن الشبهات المثارة، موثقة بمصادرها. نسخة تجريبية بقرار المالك.
   البيانات data/shubuhat.json؛ «الرد التفصيلي» يفتح المادة نفسها في الموقع. لا نص يُولَّد: الرد المختصر تلخيص لنص الجواب المنشور. */
const SHB = (() => {
  const css = () => { if (document.getElementById("shb-css")) return; const s = document.createElement("style"); s.id = "shb-css"; s.textContent = ".shb-c,.shb-in,.shb-inr,.shb-ink{color:#1d2b26}.shb-cover{margin:0 0 14px;border-radius:16px;overflow:hidden;border-bottom:2px solid #b8892e;box-shadow:0 6px 18px rgba(14,59,46,.18);background:#0e3b2e}.shb-cover img{display:block;width:100%;height:clamp(130px,34vw,230px);object-fit:cover;object-position:center 45%}:root[data-theme=dark] .shb-cover img{filter:brightness(.88) contrast(1.04)}.shb-beta{display:inline-block;background:#b45309;color:#fff;border-radius:999px;padding:3px 12px;font-size:.85rem;margin:0 0 8px}.shb-g{display:grid;gap:14px}.shb-c{border:1px solid var(--bd,#0002);border-radius:14px;padding:14px 16px;background:var(--card,#fff)}.shb-c h3{margin:6px 0;text-wrap:balance}.shb-ax{display:inline-block;background:#0f766e22;color:#0f766e;border-radius:6px;padding:1px 9px;font-size:.78rem;margin-inline-end:6px}.shb-c p{margin:8px 0;text-align:justify;text-justify:inter-word;text-wrap:pretty}.shb-c .shb-l{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:8px;font-size:.88rem}.shb-r{margin-top:10px;font-size:.85rem}.shb-r summary{cursor:pointer;font-weight:700}.shb-r ol{margin:6px 0 0;padding-inline-start:20px}.shbk{max-width:680px;margin:0 auto;background:#fbfaf7;border:1px solid #d8e2dd;border-radius:18px;overflow:hidden;box-shadow:0 6px 24px rgba(14,59,46,.10);color:#1d2b26;line-height:1.9}.shbk .shv{position:relative;background:linear-gradient(135deg,#0e3b2e,#14604a);color:#fff;padding:26px 22px 20px}.shbk .shv::after{content:\"\";position:absolute;inset:0;opacity:.1;pointer-events:none;background-image:url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='72' height='72' viewBox='0 0 72 72'><g fill='none' stroke='%23ffffff' stroke-width='1'><path d='M36 4 L68 36 L36 68 L4 36 Z'/><circle cx='36' cy='36' r='12'/></g></svg>\")}.shbk .shr{font-size:12px;opacity:.85;margin-bottom:10px;position:relative}.shbk .shr a{color:#fff}.shbk h1{font-size:21px;font-weight:700;line-height:1.7;position:relative;color:#f7efe0;margin:0}.shbk .shh{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px;position:relative}.shbk .chip{font-size:11.5px;padding:3px 12px;border-radius:999px;background:#ffffff24;border:1px solid #ffffff59}.shbk .chip.beta{background:#b8892e;border-color:#b8892e;font-weight:700}.shbk .chip.rev{background:#b45309;border-color:#b45309;font-weight:700}.shbk .shq{margin:18px 18px 0;padding:14px 16px;background:#f7efe0;border-right:4px solid #b8892e;border-radius:12px}.shbk .shq .shql{color:#b8892e;font-weight:700;font-size:14px;margin-bottom:4px}.shbk .shq p{font-size:15px;margin:0}.shbk .shf,.shbk .shd{margin:16px 18px 0}.shbk h2::after{display:none!important}.shbk h2{font-size:15px!important;font-weight:700!important;line-height:1.7!important;color:#14604a;margin:0 0 8px;display:flex;align-items:center;gap:8px}.shbk h2::before{content:\"\";width:10px;height:10px;background:#b8892e;display:inline-block;transform:rotate(45deg);border-radius:2px}.shbk ol{list-style:none;counter-reset:f;margin:0;padding:0}.shbk .shf li{counter-increment:f;position:relative;padding:10px 44px 10px 12px;margin-bottom:8px;background:#e9f2ee;border:1px solid #d8e2dd;border-radius:12px;font-size:14px}.shbk .shf li::before{content:counter(f,abj);position:absolute;right:10px;top:10px;width:24px;height:24px;background:#14604a;color:#fff;border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700}.shbk details{border:1px solid #d8e2dd;border-radius:12px;margin-bottom:10px;background:#fff;overflow:hidden}.shbk summary{cursor:pointer;list-style:none;padding:12px 16px;font-weight:700;font-size:14.5px;color:#0e3b2e;display:flex;justify-content:space-between;background:#e9f2ee}.shbk summary::-webkit-details-marker{display:none}.shbk summary i{font-style:normal;color:#b8892e;transition:transform .2s}.shbk details[open] summary i{transform:rotate(180deg)}.shbk .shbd{padding:12px 18px 16px;font-size:14.5px;border-top:1px dashed #d8e2dd}.shbk .shbd p{margin:0 0 10px}.shbk .shbd p,.shbk .shm p{text-align:justify;text-justify:inter-word;hyphens:none}.shb-in{margin:12px 0 18px;border:1px solid #d8e2dd;border-radius:16px;padding:16px 18px;background:linear-gradient(180deg,#fbfdfc,#f3f8f6)}.shb-int{margin:0 0 8px;color:#0e5a46;font-size:1.2rem}.shb-in p{line-height:2;text-align:justify;text-justify:inter-word;margin:0 0 10px}.shb-inc{display:grid;grid-template-columns:1fr;gap:12px;margin:10px 0}@media(min-width:900px){.shb-inc{grid-template-columns:1fr 1fr}}.shb-ink{border:1px solid #d8e2dd;border-radius:12px;padding:10px 14px;background:#fff}.shb-ink h4{margin:4px 0 8px;color:#0e5a46;font-size:1.02rem}.shb-inr{background:#fdf6e8;border-radius:10px;padding:10px 14px;border-inline-start:4px solid #b45309}.shbk .shbd,.shbk .shq,.shbk .shf,.shbk .shc,.shbk .shm,.shb-in,.shb-c{zoom:var(--fzs,1)}.shc-n{display:inline-flex;align-items:center;justify-content:center;min-width:22px;height:22px;margin:0 3px;padding:0 5px;border:1px solid #0e5a46;border-radius:999px;background:#e7f2ec;color:#0e5a46;font:inherit;font-size:.8em;font-weight:700;cursor:pointer;vertical-align:baseline;line-height:1}.shb-mo{overflow:hidden}.shb-mod{position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:2000;display:flex;align-items:flex-end;justify-content:center}.shb-mp{background:var(--sf,#fff);color:var(--tx,#1f2a26);width:100%;max-width:760px;max-height:88vh;overflow:auto;border-radius:18px 18px 0 0;padding:16px 18px 22px;position:relative;zoom:var(--fzs,1)}@media(min-width:700px){.shb-mod{align-items:center}.shb-mp{border-radius:18px}}.shb-mp h3{margin:0 0 8px;color:#0e5a46}.shb-mx{position:absolute;top:8px;inset-inline-start:10px;border:0;background:none;font-size:26px;line-height:1;cursor:pointer;color:inherit}.shb-mq{line-height:2.1;text-align:justify;text-justify:inter-word;margin:0 0 10px}.shb-mq mark{background:#f6e3a8;border-radius:4px;padding:1px 2px}.shb-std{margin:12px 0;border:1px solid #d8e2dd;border-radius:12px;padding:8px 12px;background:#f7faf8}.shb-std summary{cursor:pointer;font-weight:700;color:#0b5d4e}.shb-stl{padding-inline-start:0;list-style:none;margin:8px 0 0}.shb-stl li{margin:8px 0;padding:8px 10px;border-radius:8px;line-height:1.9}.shb-stl li.on{background:#fef3c7;outline:2px solid #f59e0b}.shsd-a{display:inline-flex;align-items:center;justify-content:center;min-width:32px;height:32px;margin:3px;border-radius:999px;background:#0b5d4e;color:#fff;text-decoration:none;font-weight:700}.shsd h2{font-size:1.05em}.shb-mn{background:#fef3c7;border-radius:8px;padding:6px 10px;font-size:.88em;margin:8px 0}.shb-ms{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;border-top:1px solid #d8e2dd;padding-top:10px}.shb-s{margin:10px 0;display:flex;gap:10px;align-items:center}.shb-s input{flex:1;max-width:420px;padding:9px 12px;border:1px solid #d8e2dd;border-radius:10px;font:inherit}.shb-more{text-align:center;margin:14px 0}.shbk .shs{display:flex;gap:8px;margin:10px 0}.shbk .shm{margin:14px 0;border:1px solid #d8e2dd;border-radius:12px;padding:6px 18px 14px;background:#fbfdfc}.shbk .shm h2{font-size:1.05rem;margin:10px 0 8px;color:#0e5a46}.shbk .src{display:inline-block;font-size:12px;color:#14604a;background:#e9f2ee;border:1px solid #d8e2dd;border-radius:8px;padding:1px 8px}.shbk .shc{margin:16px 18px 0;padding:14px 16px;background:#0e3b2e;color:#eaf3ef;border-radius:12px}.shbk .shc h2{color:#fff}.shbk .shc ul{list-style:none;margin:0;padding:0}.shbk .shc li{font-size:13.5px;padding-right:18px;position:relative;margin-bottom:6px}.shbk .shc li::before{content:\"◈\";position:absolute;right:0;color:#b8892e;font-size:11px;top:4px}.shbk .shl{margin:16px 18px 18px;padding-top:12px;border-top:1px solid #d8e2dd;font-size:12px;color:#5d6f68;display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px}.shbk .shl a{color:#14604a}.shb-f{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}.shb-corners{display:grid;gap:12px;margin:14px 0 6px}.shb-corner{display:flex;align-items:center;gap:12px;background:linear-gradient(135deg,#0e3b2e,#14604a);color:#fff;border-radius:14px;padding:15px 18px;text-decoration:none;box-shadow:0 4px 14px rgba(14,59,46,.16);border:1px solid #0e3b2e}.shb-corner:hover{filter:brightness(1.07)}.shb-corner:focus-visible{outline:2px solid #b8892e;outline-offset:2px}.shb-corner .shb-cn{flex:1;font-weight:700;font-size:1.02rem;color:#f7efe0;line-height:1.8}.shb-corner .shb-cd{font-size:.8rem;color:#0e3b2e;background:#f7efe0;border-radius:999px;padding:3px 11px;white-space:nowrap;font-weight:700}.shb-corner .shb-ca{color:#b8892e;font-size:1.35rem;font-weight:700}.shb-corner.off{opacity:.55;cursor:default}@media(min-width:640px){.shb-corners{grid-template-columns:1fr 1fr}}";
    s.textContent += ".shbk .shn{display:inline-flex;align-items:center;justify-content:center;min-width:24px;height:24px;border-radius:8px;background:var(--sc,#14604a);color:#fff;font-size:12.5px;font-weight:700;margin-inline-end:8px;flex:0 0 auto}.shbk .shv .shn{background:#b8892e}.shbk .shr0{display:inline-flex;align-items:center;font-size:12.5px;font-weight:700;color:#f7efe0;margin:0 0 6px;position:relative}.shbk .shq .shql{display:flex;align-items:center}.shbk .shq .shn{background:#b8892e}.shbk details.shk{border-width:1px 1px 1px 5px;border-style:solid;border-color:#d8e2dd;border-left-color:var(--sc,#14604a)}.shbk details.shk summary{background:color-mix(in srgb,var(--sc,#14604a) 10%,#fff);justify-content:flex-start;gap:0}.shbk details.shk summary i{margin-inline-start:auto}.shbk details.shk-t{--sc:#0e5a46}.shbk details.shk-t .shbd{background:#f4f9f6;font-family:var(--rf,inherit);font-size:15.5px}.shbk details.shk-t .shbd p{border-inline-start:3px solid #b8892e;padding-inline-start:12px}.shbk details.shk-s{--sc:#1d4f91}.shbk details.shk-l{--sc:#5b6b75}.shbk .shbd .src{display:block;font-size:12px;color:#5d6f68}.shbk .shf.shk-s{--sc:#1d4f91}.shbk .shf.shk-s li{background:#eaf1fa;border-color:#cfdcec}.shbk .shf.shk-s li::before{background:#1d4f91}.shbk .shf.shk-s h2{color:#1d4f91}.shbk .shf.shk-s h2::before{background:#1d4f91}.shbk .shm{margin:16px 18px 0;padding:14px 16px;border:1px solid #e3d3ee;border-inline-start:5px solid #7a3e9d;background:#f7f0fb;border-radius:12px}.shbk .shm h2{color:#7a3e9d}.shbk .shm h2::before{background:#7a3e9d}.shbk .shm .shn{background:#7a3e9d}.shbk .shc{margin:16px 18px 0;padding:14px 16px;background:linear-gradient(180deg,#14604a,#0e3b2e);color:#f7efe0;border-radius:14px}.shbk .shc h2{color:#f7efe0}.shbk .shc h2::before{background:#b8892e}.shbk .shc .shn{background:#b8892e}.shbk .shc ul{list-style:none;margin:0;padding:0}.shbk .shc li{position:relative;padding:6px 26px 6px 0;font-size:14.5px}.shbk .shc li::before{content:\"✓\";position:absolute;right:0;top:6px;color:#e4c06a;font-weight:700}.shbk .shdv{margin:18px 18px 0;display:flex;align-items:center;gap:10px;color:#b8892e;font-size:12px}.shbk .shdv::before,.shbk .shdv::after{content:\"\";height:1px;flex:1;background:#d8e2dd}";
    s.textContent += ".shmode{display:flex;gap:0;margin:10px 18px 0;border:1px solid #14604a;border-radius:12px;overflow:hidden}.shmode button{flex:1;padding:10px 8px;border:0;background:#fff;color:#14604a;font:inherit;font-weight:700;cursor:pointer}.shmode button[aria-pressed=true]{background:#14604a;color:#fff}.shbk[data-mode=narr] .shstr,.shbk:not([data-mode=narr]) .shnar{display:none}.shnar{margin:14px 18px 0;padding:16px;border:1px solid #d8e2dd;border-inline-start:5px solid #b8892e;border-radius:12px;background:#fffdf8}.shnb p{line-height:2;font-size:16px;margin:0 0 12px;text-align:justify}";
    s.textContent += ".shnum{display:inline-block;background:#b8892e;color:#fff;border-radius:8px;padding:1px 9px;font-size:.78em;font-weight:700;margin-inline-end:6px;vertical-align:middle}";
    s.textContent += "@counter-style abj{system:fixed;symbols:'أ' 'ب' 'ج' 'د' 'هـ' 'و' 'ز' 'ح' 'ط' 'ي';fallback:arabic-indic}.shbk .shf.shk-s li::before,.shbk .shf li::before{border-radius:50%;background:#fff;color:#1d4f91;border:1.5px solid #1d4f91;width:26px;height:26px;font-size:13px}.shbk .shv .shr{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.shbk .shr0 .shnum{margin-inline-end:8px}.shbk .shsd{margin:22px 18px 0;opacity:.95}";
    s.textContent += ".shb-fd:not(.op) .shb-body{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.shb-in.shb-fd:not(.op) .shb-body{display:none}.shb-in.shb-fd.op .shb-sum{display:none}.shb-in.shb-fd:not(.op) .shb-more{display:none}.shb-ink.shb-fd:not(.op) .shb-body p:not(:first-child){display:none}.shb-fb{background:none;border:0;color:#0e5a46;font:inherit;font-weight:700;cursor:pointer;padding:4px 0;margin:2px 0 6px}.shb-fb:focus-visible{outline:2px solid #b8892e;outline-offset:2px}.shbk .shv .shcir{margin:10px 0 0;padding:10px 12px;background:#00000026;border-radius:10px;color:#e8f1ec;font-size:13.5px;line-height:1.95}.shbk .shv .shcir b{color:#f1dfb0}@media(min-width:1100px){.shb-g{grid-template-columns:repeat(2,1fr)}.shb-in,.shb-ink{max-width:none}.shb-inc{grid-template-columns:1fr 1fr}}@media(min-width:1600px){.shb-g{grid-template-columns:repeat(3,1fr)}}.shbk .shcl{margin:8px 0 0;padding:10px 12px;background:rgba(255,255,255,.1);border-inline-start:4px solid #b8892e;border-radius:10px;color:#f7efe0;font-size:14.5px;line-height:1.9}";
    s.textContent += ".shbk .shv .chip{color:#fff;background:#ffffff1f;border:1px solid #ffffff66;font-size:12.5px;padding:4px 13px}.shbk .shv .chip.beta{background:#d9a441;border-color:#d9a441;color:#2a1c02}.shbk .shv .chip.rev{color:#fff}.shbk .shv h1{color:#fff;line-height:1.7;margin:10px 0 4px;font-size:22px}.shbk .shv .shr0{color:#f1dfb0;font-weight:700;display:flex;align-items:center;gap:8px;margin-top:6px}.shbk .shv .shh{margin-top:12px;padding-top:12px;border-top:1px solid #ffffff2e}.shbk .shv .shr,.shbk .shv .shr a{color:#d7efe4}.shbk .shcl{margin:8px 0 0;padding:10px 12px;background:rgba(255,255,255,.1);border-inline-start:4px solid #b8892e;border-radius:10px;color:#f7efe0;font-size:14.5px;line-height:1.9}";
    document.head.appendChild(s); };
  /* الإدارة تقرأ آخر حفظ من المستودع، وما عدّلته في هذه الجلسة يظهر لها فورًا ولو لم يكتمل النشر */
  const OV = () => { try { return JSON.parse(sessionStorage.getItem("shbov") || "{}"); } catch (e) { return {}; } };
  const ovSet = o => { try { const v = OV(); v[o.id] = { t: Date.now(), x: o }; sessionStorage.setItem("shbov", JSON.stringify(v)); } catch (e) { } };
  const load = async () => { const get = async u => { try { const r = await fetch(u + "?t=" + Math.floor(Date.now() / 6e4)); return r.ok ? await r.json() : null; } catch (e) { return null; } };
    if (!canEdit()) return get("data/shubuhat.json");
    const d = await get(RAWGH + "data/shubuhat.json") || await get("data/shubuhat.json"), v = OV(); if (d) d.items = d.items.map(x => v[x.id] && Date.now() - v[x.id].t < 9e5 ? v[x.id].x : x); return d; };
  const card = (x, d, byId) => {
    const host = u => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return u; } };
    const lk = t => esc(t).replace(/(https?:\/\/[^\s)،؛]+?)(?=[.،؛]?(?:\s|\)|$))/g, (m, u) => `<a href="${u}" target="_blank" rel="noopener" dir="ltr">${u.replace(/^https?:\/\/(www\.)?/, "")}</a>`);
    const para = (p, ep) => typeof p === "string" ? `<p${typeof ep === "string" ? ` data-ep="${ep}"` : ""}>${lk(p)}</p>` : p && p.a ? `<p>${esc(p.t || "")} <a href="${esc(p.a)}"${/^https?:/.test(p.a) ? ' target="_blank" rel="noopener"' : ""}>${esc(p.l || host(p.a))}</a></p>` : "";
    let folds = (x.folds || []).map((f, i) => Object.assign({ _i: i }, f)); const fp = f => (f.p || []).map((p, j) => para(p, f._i >= 0 ? `folds.${f._i}.p.${j}` : 0)).join("");
    if (!folds.length) {
      if (x.detail) folds.push({ t: "الرد التفصيلي", open: true, p: [{ t: "المادة كاملة في الموقع:", a: "#/book/" + x.detail + "/1", l: "اقرأ الرد التفصيلي" }] });
      if ((x.confirm || []).length) folds.push({ t: "الروابط والشواهد", p: x.confirm.map(u => ({ t: "•", a: u })) });
      if ((x.refs || []).length) folds.push({ t: "ثبت المراجع", p: x.refs.map((r, i) => toAr(i + 1) + ". " + r) });
    }
    const rel = (x.related || []).map(id => byId[id]).filter(Boolean);
    let nnC = 2; const hasN = Array.isArray(x.narr) && x.narr.length, mode = hasN && (() => { try { return localStorage.getItem("shbmode"); } catch (er) { return ""; } })() === "narr" ? "narr" : "str";
    return mk(`<article class="shbk" data-bid="${esc(x.id)}" data-mode="${mode}"><header class="shv"><div class="shr"><a href="#/shubuhat">شبهات وردود</a>${x.axis ? " ‹ " + esc(x.axis) : ""}</div><div class="shr0">${+x.num > 0 ? `<span class="shnum">بطاقة ${toAr(+x.num)}</span>` : ""}الشبهة</div><h1>«<span data-ep="q">${esc(x.q)}</span>»</h1>${x.claim ? `<p class="shcl" data-ep="claim">${esc(x.claim)}</p>` : ""}${x.circ ? `<p class="shcir"><b>ملابسات الشبهة:</b> <span data-ep="circ">${esc(x.circ)}</span></p>` : ""}<div class="shh">${(x.chips || x.ax || []).map(a => `<span class="chip">${esc(a)}</span>`).join("")}${x.st === "review" ? '<span class="chip rev">قيد المراجعة على الصوت</span>' : ""}${x.hidden ? '<span class="chip rev">محجوبة عن الزوار</span>' : ""}${d.beta ? '<span class="chip beta">نسخة تجريبية قيد التحسين</span>' : ""}</div></header>
    ${FZ.html()}<div class="shs"><button type="button" class="btn s" data-shb="copy" data-id="${esc(x.id)}">نسخ الشبهة وردّها</button><button type="button" class="btn s" data-shb="share" data-id="${esc(x.id)}">مشاركة</button>${canEdit() ? `<button type="button" class="btn s" data-shbe="inline" data-id="${esc(x.id)}">✏ تعديل النص</button><button type="button" class="btn s" data-shbe="edit" data-id="${esc(x.id)}">المحرر الكامل</button>` : ""}</div>
    ${hasN ? `<div class="shmode" role="group" aria-label="نمط العرض"><button type="button" data-shb="mode" data-m="str" aria-pressed="${mode === "str"}">العرض المنظَّم</button><button type="button" data-shb="mode" data-m="narr" aria-pressed="${mode === "narr"}">العرض السردي</button></div>` : ""}
    <div class="shstr">
    <section class="shq"><div class="shql"><span class="shn">${toAr(1)}</span>⚡ الرد الموجز</div><p data-ep="brief">${esc(x.brief)}</p></section>
    ${(() => {
      const isT = f => /^التأصيل/.test(f.t), isD = f => f.t === "الرد التفصيلي", isR = f => /^(الرد العكسي|طرق الرد)$/.test(f.t), isL = f => /^(الروابط والشواهد|ثبت المراجع)$/.test(f.t);
      const fold = (f, cls, n) => `<details class="shk ${cls}"${f.open ? " open" : ""}><summary>${n ? `<span class="shn">${toAr(n)}</span>` : ""}${esc(f.t)} <i>▾</i></summary><div class="shbd">${fp(f)}${f.src ? `<span class="src">${esc(f.src)}</span>` : ""}</div></details>`;
      const T = folds.filter(isT), D = folds.filter(isD), R = folds.filter(isR), L = folds.filter(isL), O = folds.filter(f => !isT(f) && !isD(f) && !isR(f) && !isL(f));
      let nn = 2; const nD = D.length ? nn++ : 0, nT = T.length ? nn++ : 0, nF = (x.flaws || []).length ? nn++ : 0, nR = R.length ? nn++ : 0, nL = L.length ? nn++ : 0; nnC = nn;
      const flaws = (x.flaws || []).length ? `<section class="shf shk-s"><h2><span class="shn" style="--sc:#1d4f91">${toAr(nF)}</span>نقاط تكشف خطأ الشبهة ومغالطاتها</h2><ol>${x.flaws.map((f, i) => `<li>${f.h ? `<strong><span data-ep="flaws.${i}.h">${esc(f.h)}</span>${f.t ? ":" : ""}</strong> ` : ""}<span data-ep="flaws.${i}${typeof f === "string" ? "" : ".t"}">${esc(f.t || (f.h ? "" : f))}</span></li>`).join("")}</ol></section>` : "";
      return `<section class="shd">${D.map(f => fold(f, "shk-s", nD)).join("")}</section><section class="shd">${T.map(f => fold(f, "shk-t", nT)).join("")}</section>${flaws}${R.map(f => `<section class="shm"><h2><span class="shn">${toAr(nR)}</span>طرق الرد</h2><div class="shbd">${fp(f)}${f.src ? `<span class="src">${esc(f.src)}</span>` : ""}</div></section>`).join("")}<section class="shd">${O.map(f => fold(f, "shk-l", 0)).join("")}${L.map((f, i) => fold(f, "shk-l", i ? 0 : nL)).join("")}</section>`;
    })()}
    </div>
    ${hasN ? `<section class="shnar"><div class="shnb">${x.narr.map((p, i) => para(p, "narr." + i)).join("")}</div></section>` : ""}
    ${(x.closing || []).length ? `<section class="shc"><h2><span class="shn">${toAr(nnC)}</span>نقاط ختامية</h2><ul>${x.closing.map((c, i) => `<li data-ep="closing.${i}">${esc(c)}</li>`).join("")}</ul></section>` : ""}
    ${typeof JADID !== "undefined" ? JADID.slot("shubuhat", x.id) : ""}<footer class="shl"><span>${rel.length || (x.relx || []).length ? "بطاقات ذات صلة: " + rel.map(r => `<a href="#/shubuhat/${esc(r.id)}">«${esc(r.q)}»</a>`).concat((x.relx || []).map(esc)).join("، ") : ""}</span><span>${x.upd ? "آخر تحديث: " + esc(x.upd) : ""}</span></footer>${canStd() ? `<section class="shsd" id="shsd" data-sid="${esc(x.id)}" hidden></section>` : ""}</article>`, x);
  };
  /* بطاقة التعريف بالقسم (نص المالك المعتمد حرفيًّا في data/shubuhat.json → intro)، بجزأين: ركن لكل جزء */
  /* طلب المالك 78263236: لا عنوان داخلي للمقدمة؛ تبدأ البطاقة بالفقرة (الحقل intro.title باقٍ في البيانات دون عرض) */
  const introH = d => { const n = d.intro; if (!n) return ""; const fb = (op) => `<button type="button" class="shb-fb" data-shb="fold" aria-expanded="false">اقرأ المزيد ▾</button>`; return `<section class="shb-in shb-fd" data-fold="1"><p class="shb-inl shb-sum">${esc(n.lead)}</p>${(n.corners||[]).length?`<div class="shb-corners">${n.corners.map(c=>{const k=(d.items||[]).filter(x=>x.corner===c.id&&!x.hidden).length;return k?`<a class="shb-corner" href="#/shubuhat?c=${esc(c.id)}"><span class="shb-cn">${esc(c.h)}</span><span class="shb-cd">${toAr(k)} بطاقة</span><span class="shb-ca">←</span></a>`:`<span class="shb-corner off"><span class="shb-cn">${esc(c.h)}</span><span class="shb-cd">لا بطاقات منشورة</span></span>`}).join("")}<a class="shb-corner" href="#/shubuhat"><span class="shb-cn">الركنان معًا</span><span class="shb-cd">كل البطاقات</span><span class="shb-ca">←</span></a></div>`:""}${(n.body || []).length ? `<div class="shb-body">${n.body.map(p => `<p>${esc(p)}</p>`).join("")}</div>${fb()}` : ""}<div class="shb-inc shb-more">${(n.corners || []).map(c => `<div class="shb-ink shb-fd"><h4>${esc(c.h)}</h4><div class="shb-body shb-cb">${(c.p || []).map(p => `<p>${esc(p)}</p>`).join("")}</div><button type="button" class="shb-fb" data-shb="fold" aria-expanded="false">اقرأ المزيد ▾</button>${(d.items||[]).some(x => x.corner === c.id) ? `<a class="btn s p" href="#/shubuhat?c=${esc(c.id)}">تصفّح بطاقات هذا الركن</a>` : `<span class="btn s" aria-disabled="true" style="opacity:.6;cursor:default">لا بطاقات منشورة في هذا الركن بعد</span>`}</div>`).join("")}</div>${n.std ? `<details class="shb-std" id="shb-std"><summary>${esc(n.std.h)} <i>▾</i></summary><p>${esc(n.std.lead)}</p><ol class="shb-stl">${n.std.items.map(i => `<li id="std-${i.id}"><b>${toAr(+i.id)}. ${esc(i.t)}:</b> ${esc(i.p)}</li>`).join("")}</ol></details>` : ""}<p class="shb-inr">${esc(n.rules)}</p></section>`; };
  /* أرقام الاقتباسات: العلامة [[n]] داخل نص البطاقة تصير زرًّا مرقَّمًا يفتح نافذة بالمقطع في موضعه من نص الجواب المنشور.
     الحقل في البطاقة: cites:[{n,kind:"library|external|video",id,q,t,a,d,l,note}]؛ library: العنوان والشيخ والتاريخ تُشتق من الكتاب ويُحدَّد موضع q (مقاطع تفصلها «...» تُظلَّل كلٌّ منها)؛ external وvideo: تُعرض q وnote والرابط. */
  /* معايير الرد: للإدارة فقط الآن؛ يُمنح لاحقًا للفريق العلمي المشرف بإضافة الصلاحية "shbstd" لدوره (can) دون تعديل هنا */
  const canStd = () => typeof can === "function" && can("shbstd");
  /* أرقام معايير الرد لكل بطاقة لا تُنشر في data/shubuhat.json العام: تُقرأ من جدول shubuhat_std المحمي بسياسة is_staff() ولا تُجلب إلا لمن يملك الصلاحية shbstd */
  let stdMap = null;
  const stdLoad = async () => { if (stdMap) return stdMap; try { if (typeof Auth === "undefined" || !Auth.sb) return {}; const r = await Auth.sb.from("shubuhat_std").select("id,std"); if (r.error) return {}; stdMap = Object.fromEntries((r.data || []).map(o => [o.id, o.std || []])); } catch (e) { return {}; } return stdMap; };
  const stdFill = async id => { if (!canStd()) return; const m = await stdLoad(); for (let i = 0; i < 20; i++) { const el = document.getElementById("shsd"); if (el && el.dataset.sid === id) { const L = m[id] || []; if (L.length) { el.innerHTML = `<h2>معايير الرد المنطبقة على هذه البطاقة</h2><p>${L.map(i => `<a href="#/shubuhat?std=${i}" class="shsd-a">${toAr(i)}</a>`).join("")}</p><p class="mut">كل رقم يفتح المعيار في بطاقة التعريف بالقسم.</p>`; el.hidden = false; } return; } await new Promise(r => setTimeout(r, 150)); } };
  const mk = (h, x) => h.replace(/\s*\(\s*من نص الجواب\s*:\s*((?:\[\[\d+\]\][\s،,؛]*)+)\)/g, " $1").replace(/\[\[(\d+)\]\]/g, (m, n) => (x.cites || []).some(c => String(c.n) === n) ? `<button type="button" class="shc-n" data-cite="${n}" data-sid="${esc(x.id)}" aria-label="المصدر ${toAr(+n)}">${toAr(+n)}</button>` : "");
  const nm = t => { let o = "", map = []; const s = String(t || ""); for (let i = 0; i < s.length; i++) { const c = s[i]; if (!/[\p{L}\p{N}]/u.test(c) || /[\u064B-\u0652\u0640\u0670]/.test(c)) continue; o += c.replace(/[إأآٱ]/, "ا").replace("ى", "ي"); map.push(i); } return { o, map }; };
  async function citeOpen(x, n) {
    const c = (x.cites || []).find(k => String(k.n) === String(n)); if (!c) return; closeCite();
    const lib = !c.kind || c.kind === "library";
    const m = document.createElement("div"); m.id = "shbmod"; m.className = "shb-mod"; m.setAttribute("role", "dialog"); m.setAttribute("aria-modal", "true"); m.innerHTML = `<div class="shb-mp"><button type="button" class="shb-mx" data-citex aria-label="إغلاق">×</button><h3>المصدر ${toAr(+n)}</h3><div class="shb-mb"><p class="mut">جارٍ التحميل…</p></div></div>`;
    m.addEventListener("click", e => { if (e.target === m || e.target.closest("[data-citex]")) closeCite(); }); document.body.appendChild(m); document.body.classList.add("shb-mo");
    let b = null; if (lib) { try { b = await loadBook(c.id); } catch (e) { } }
    const box = m.querySelector(".shb-mb"); if (!box) return;
    const link = lib ? "#/book/" + c.id + "/1" : c.l, raw = b ? b.pages.join("\n") : "", an = b && typeof A === "function" ? A(b.authorId) : null;
    let ctx = "";
    if (raw) { const R = nm(raw), segs = String(c.q || "").split(/\s*(?:\.\.\.|…)\s*/).map(t => nm(t).o).filter(Boolean), pos = []; let from = 0;
      for (const Q of segs) { const k = R.o.indexOf(Q, from); if (k < 0) { pos.length = 0; break; } pos.push([R.map[k], (R.map[k + Q.length - 1] || raw.length - 1) + 1]); from = k + Q.length; }
      if (pos.length && pos[pos.length - 1][1] - pos[0][0] > 3000) pos.length = 1;
      if (pos.length) { const a0 = Math.max(0, pos[0][0] - 260), b0 = Math.min(raw.length, pos[pos.length - 1][1] + 260), E = t => esc(t).replace(/\n/g, "<br>"); let o = a0 > 0 ? "… " : "", p = a0;
        for (const [s0, e0] of pos) { o += E(raw.slice(p, s0)) + `<mark>${E(raw.slice(s0, e0))}</mark>`; p = e0; }
        ctx = o + E(raw.slice(p, b0)) + (b0 < raw.length ? " …" : ""); } }
    const ti = b ? b.title : c.t, au = an && an.name ? an.name : c.a, dt = b && b.date ? (typeof fmtDate === "function" ? fmtDate(b.date) : b.date) : (c.d || "");
    box.innerHTML = `<p class="shb-mq">${ctx || esc(c.q || "")}</p>${lib && raw && !ctx ? '<p class="mut">تعذّر تحديد موضع المقطع في النص؛ هذا نص المقطع المقتبس.</p>' : ""}${c.note ? `<p class="shb-mn">${esc(c.note)}</p>` : ""}
      <div class="shb-ms">${ti ? `<b>${esc(ti)}</b>` : ""}${au ? `<span>${esc(au)}</span>` : ""}${dt ? `<span>${esc(dt)}</span>` : ""}${link ? (lib ? `<a class="btn s p" href="${esc(link)}">افتح الجواب كاملًا</a>` : `<a class="btn s p" href="${esc(link)}" target="_blank" rel="noopener noreferrer">${c.kind === "video" ? "افتح المقطع المرئي" : "افتح المصدر"}</a>`) : ""}</div>`;
  }
  const closeCite = () => { const m = document.getElementById("shbmod"); if (m) m.remove(); document.body.classList.remove("shb-mo"); };
  if (!window.__shbCite) { window.__shbCite = 1;
    document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-cite]"); if (!b) return; e.preventDefault(); const x = (window.__shbItems || []).find(i => i.id === b.dataset.sid); if (x) citeOpen(x, b.dataset.cite); });
    document.addEventListener("keydown", e => { if (e.key === "Escape") closeCite(); }); }
  /* نص عادي منسَّق ومرتَّب للنسخ والمشاركة: الشبهة، الرد الموجز، المغالطات، الرد التفصيلي، التأصيل، طرق الرد، الروابط، ختام، ثبت المراجع، رابط البطاقة */
  const plain = x => {
    if (x.share) return x.share;
    const pt = p => typeof p === "string" ? p : p && p.a ? ((p.t || "") + " " + (p.l ? p.l + " " : "") + (/^https?:/.test(p.a) ? p.a : "https://dawahlibrary.org/" + p.a)).trim() : "";
    const o = ["«" + x.q + "»", "", "الرد الموجز:", x.brief, ""];
    if ((x.flaws || []).length) { o.push("نقاط تكشف خطأ الشبهة ومغالطاتها:"); x.flaws.forEach((f, i) => o.push(toAr(i + 1) + ". " + (f.h ? f.h + (f.t ? ": " : "") : "") + (f.t || (f.h ? "" : f)))); o.push(""); }
    (x.folds || []).forEach(f => { o.push((/^(الرد العكسي|طرق الرد)$/.test(f.t) ? "طرق الرد" : f.t) + ":"); (f.p || []).forEach(p => o.push(pt(p))); if (f.src) o.push(/^المصدر/.test(f.src) ? f.src : "المصدر: " + f.src); o.push(""); });
    if ((x.closing || []).length) { o.push("نقاط ختامية:"); x.closing.forEach(c => o.push("- " + c)); o.push(""); }
    if ((x.cites || []).length) { o.push("مصادر الاقتباسات:"); x.cites.forEach(c => { const bb = typeof B === "function" ? B(c.id) : null; o.push("[" + toAr(+c.n) + "] " + (bb && bb.title ? bb.title + " " : "") + "https://dawahlibrary.org/#/book/" + c.id + "/1"); }); o.push(""); }
    o.push("المصدر: مكتبة الدعوة السلفية الرقمية (نسخة تجريبية قيد التحسين)", "https://dawahlibrary.org/shubuhat/" + x.id);
    return o.join("\n").replace(/\s*\[\[(\d+)\]\]/g, (m, n) => " [" + toAr(+n) + "]");
  };
  if (!window.__shbClick) { window.__shbClick = 1; document.addEventListener("click", async e => {
    const b = e.target.closest && e.target.closest("[data-shb]"); if (!b) return;
    if (b.dataset.shb === "fold") { const f = b.closest(".shb-fd"); if (f) { const op = f.classList.toggle("op"); b.setAttribute("aria-expanded", op ? "true" : "false"); b.textContent = op ? (f.classList.contains("shb-in") ? "طي المقدمة ▴" : "طي ▴") : "اقرأ المزيد ▾"; } return; }
    if (b.dataset.shb === "mode") { const m = b.dataset.m === "narr" ? "narr" : "str"; try { localStorage.setItem("shbmode", m); } catch (er) { } document.querySelectorAll(".shbk").forEach(a => { a.dataset.mode = m; a.querySelectorAll("[data-shb=mode]").forEach(k => k.setAttribute("aria-pressed", String(k.dataset.m === m))); }); return; }
    const x = (window.__shbItems || []).find(i => i.id === b.dataset.id); if (!x) return; const t = plain(x), tt = typeof toast === "function" ? toast : () => {};
    if (b.dataset.shb === "share" && navigator.share) { try { await navigator.share({ title: x.q, text: t }); } catch (er) { } return; }
    try { await navigator.clipboard.writeText(t); tt("نُسخ النص مرتبًا مع المراجع"); } catch (er) { const ta = document.createElement("textarea"); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand("copy"); tt("نُسخ النص مرتبًا مع المراجع"); } catch (e2) { tt("تعذر النسخ"); } ta.remove(); }
  }); }
  async function show(q, id) {
    css(); const d = await load(); if (d) window.__shbItems = d.items;
    if (!d) return view(`<h2>شبهات وردود</h2><p class="mut">تعذر تحميل القسم. أعد المحاولة.</p>`);
    if (id) { let x = d.items.find(i => i.id === decodeURIComponent(id)); if (x && x.hidden && !canEdit()) x = null; if (!x) return view(`<h2>شبهات وردود</h2><p class="mut">لم نجد البطاقة.</p><p><a class="btn" href="#/shubuhat">كل البطاقات</a></p>`); const rv = view(card(x, d, Object.fromEntries(d.items.map(i => [i.id, i])))); stdFill(x.id); return rv; }
    const ax = q.ax || "", cn = q.c || "", or = q.o || "g", ORD = await fetch("data/shubuhat/order.json").then(r => r.ok ? r.json() : null).catch(() => null) || { g: [], i: {} }, corners = d.corners || [], axes = [...new Set(d.items.flatMap(x => x.ax))];
    const host = u => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return u; } };
    const nz = t => String(t || "").replace(/[\u064B-\u0652\u0640]/g, "").replace(/[إأآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").toLowerCase();
    const base = d.items.filter(x => (canEdit() || !x.hidden) && (!ax || x.ax.includes(ax)) && (!cn || x.corner === cn));
    const href = (o) => { const p = Object.assign({}, { c: cn, ax, o: or === "g" ? "" : or }, o), u = Object.entries(p).filter(e => e[1]).map(e => e[0] + "=" + encodeURIComponent(e[1])).join("&"); return "#/shubuhat" + (u ? "?" + u : ""); };
    const cardH = x => `<article class="shb-c"><div>${x.ax.map(a => `<span class="shb-ax">${esc(a)}</span>`).join("")}${x.st === "review" ? '<span class="shb-ax" style="background:#b4530922;color:#b45309">قيد المراجعة على الصوت</span>' : ""}${x.hidden && canEdit() ? '<span class="shb-ax" style="background:#7f1d1d22;color:#7f1d1d">محجوبة عن الزوار</span>' : ""}</div><h3><a href="#/shubuhat/${esc(x.id)}" style="color:inherit;text-decoration:none">${+x.num > 0 ? `<span class="shnum">بطاقة ${toAr(+x.num)}</span> ` : ""}${esc(x.q)}</a></h3><p><b>الرد المختصر:</b> ${esc(nb(x.brief))}</p>
      <div class="shb-l"><a class="btn p s" href="#/shubuhat/${esc(x.id)}">افتح البطاقة</a>${x.detail ? `<a class="btn s" href="#/book/${esc(x.detail)}/1">الجواب المنشور</a>` : ""}${(x.confirm || []).length ? "<span>روابط تأكيدية:</span>" + x.confirm.map(u => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(host(u))}</a>`).join(" • ") : ""}</div>${x.refs && x.refs.length ? `<details class="shb-r"><summary>ثبت المراجع</summary><ol>${x.refs.map(r => `<li>${esc(r)}</li>`).join("")}</ol></details>` : ""}</article>`;
    /* الترتيب المتنوع (طلب المدير ٢٨ ديسمبر ٢٠٢٦): موضوعي، وزمني، وبحسب من وُجهت إليه، والأحدث إضافة — data/shubuhat/order.json */
    const LATIN = s => String(s || "").replace(/[٠-٩]/g, c => "٠١٢٣٤٥٦٧٨٩".indexOf(c)), GN = Object.fromEntries(ORD.g || []), GI = (ORD.g || []).map(x => x[0]);
    const meta = x => { const m = (ORD.i || {})[x.id] || {}, y = m.y || +((/(?<!\d)(20[012]\d|19\d\d)(?!\d)/.exec(LATIN(x.q)) || [])[1] || 0), w = m.w || (x.corner === "dawah" ? (/حزب النور/.test(x.q) ? "حزب النور" : (/برهامي/.test(x.q) ? "الشيخ ياسر برهامي" : "الدعوة السلفية")) : "الإسلام ومنهج السلف"); return { g: m.g || "", y, w }; };
    const OPT = [["g", "حسب الموضوع"], ["y", "حسب الزمن"], ["w", "من وُجهت إليه"], ["n", "الأحدث إضافة"]];
    const headOf = x => { const m = meta(x); return or === "g" ? GN[m.g] || (x.ax || [])[0] || "شبهات أخرى" : or === "y" ? (m.y ? "سنة " + toAr(m.y) + "م" : "شبهات لا تختص بزمن") : or === "w" ? m.w : ""; };
    const WO = ["الدعوة السلفية", "حزب النور"], wr = w => w === "الإسلام ومنهج السلف" ? 99 : WO.includes(w) ? WO.indexOf(w) : 9;
    const rk = x => { const m = meta(x), i = GI.indexOf(m.g); return or === "g" ? (i < 0 ? 98 : i) : or === "y" ? (m.y || 9999) : or === "w" ? wr(m.w) : 0; };
    base.sort((a, b) => or === "n" ? (+b.num || 0) - (+a.num || 0) : rk(a) - rk(b) || (or === "w" ? meta(a).w.localeCompare(meta(b).w, "ar") : 0) || (+a.num || 0) - (+b.num || 0));
    const PG = 12, nb = t => String(t || "").replace(/\s*\((?:من نص الجواب|من المصدر):[^)]*\)/g, "");
    const html = view(`<div class="shb-cover"><img src="assets/shubuhat-cover-1200.webp" srcset="assets/shubuhat-cover-640.webp 640w, assets/shubuhat-cover-1200.webp 1200w" sizes="(max-width:700px) 100vw, 760px" width="1200" height="300" alt="" decoding="async" fetchpriority="high"></div>${d.beta ? '<span class="shb-beta">نسخة تجريبية قيد التحسين</span>' : ""}<h2>${esc(d.title)}</h2><p>${esc(d.lead)}</p>
    ${introH(d)}
    ${corners.length ? `<div class="shb-f shb-cn"><a class="btn s${cn ? "" : " p"}" href="${href({ c: "" })}">كل الأركان</a>${corners.map(c => `<a class="btn s${cn === c.id ? " p" : ""}" href="${href({ c: c.id })}">${esc(c.t)}</a>`).join("")}</div>` : ""}
    <div class="shb-f"><a class="btn s${ax ? "" : " p"}" href="${href({ ax: "" })}">الكل (${toAr(d.items.filter(x => !cn || x.corner === cn).length)})</a>${axes.map(a => `<a class="btn s${ax === a ? " p" : ""}" href="${href({ ax: a })}">${esc(a)}</a>`).join("")}</div>
    <div class="shb-f shb-or" role="group" aria-label="ترتيب الشبهات"><span class="mut">الترتيب:</span>${OPT.map(([k, l]) => `<a class="btn s${or === k ? " p" : ""}"${or === k ? ' aria-current="true"' : ""} href="${href({ o: k === "g" ? "" : k })}">${l}</a>`).join("")}</div>
    ${FZ.html()}<div class="shb-s"><input id="shbq" type="search" placeholder="ابحث في الشبهات والردود" aria-label="ابحث في الشبهات والردود" autocomplete="off"><span id="shbn" class="mut"></span>${canEdit() ? ' <button type="button" class="btn s" data-shbe="new">＋ بطاقة جديدة</button>' : ""}</div>${canEdit() ? '<details class="card" id="shbdr" hidden></details><details class="card" id="shbwt" hidden></details>' : ""}
    <div class="shb-g" id="shbg"></div><div class="shb-more"><button type="button" class="btn s" id="shbm" hidden>عرض المزيد</button></div><div class="card" style="margin-top:18px"><b>ضع سؤالًا أو شبهة</b>
    <p class="mut">اكتب ما ورد إليك من شبهة على الدعوة السلفية ككيان ورموزها، أو على المنهج السلفي، أو على التشريع والدين عمومًا؛ تصل إلى فريق القسم وتُدرس للرد عليها، ولا تُعرض للزائرين.</p>
    <form data-form="shbask"><input name="hp" style="display:none" tabindex="-1" autocomplete="off" aria-hidden="true"><textarea name="t" rows="3" required maxlength="2000" data-voice placeholder="اكتب الشبهة أو السؤال هنا — يمكن إملاؤه صوتيًا بزر 🎤"></textarea><div class="row" style="margin-top:8px"><button class="btn p">أرسل</button><span id="shbaskst" class="mut"></span></div></form></div>`);
    const run = async () => { await html; drPanel(d, cn); wtPanel(); const g = document.getElementById("shbg"), qi = document.getElementById("shbq"), mb = document.getElementById("shbm"), nn = document.getElementById("shbn"); if (!g || !qi) return; if (q.std) { const dt = document.getElementById("shb-std"), li = document.getElementById("std-" + q.std); if (dt) dt.open = true; if (li) { li.classList.add("on"); setTimeout(() => li.scrollIntoView({ block: "center" }), 300); } } let n = PG, w = ""; if ((q.c || q.ax || q.o) && !q.std) setTimeout(() => { const f = document.querySelector(".shb-cn"); if (f) f.scrollIntoView({ block: "start" }); }, 150);
      const draw = () => { const L = base.filter(x => !w || nz([x.q, nb(x.brief), (x.ax || []).join(" "), (x.chips || []).join(" ")].join(" ")).includes(w)); let hd = null; g.innerHTML = L.slice(0, n).map(x => { const h = w ? "" : headOf(x), o = h && h !== hd ? `<h3 class="shb-h">${esc(h)} <small class="mut">(${toAr(L.filter(z => headOf(z) === h).length)})</small></h3>` : ""; hd = h; return o + cardH(x); }).join("") || (!w && !base.length ? '<p class="mut">لا بطاقات منشورة في هذا الركن حتى الآن. تُنشر البطاقات دفعةً دفعةً بعد المراجعة.</p>' : '<p class="mut">لا نتائج مطابقة.</p>'); mb.hidden = L.length <= n; nn.textContent = w ? toAr(L.length) + " نتيجة" : ""; };
      qi.oninput = () => { w = nz(qi.value).trim(); n = PG; draw(); }; mb.onclick = () => { n += PG; draw(); }; draw(); };
    run(); return html;
  }
  // خانة «ضع سؤالًا أو شبهة» المفتوحة للجميع (طلب المالك 82828170): تُدخل إلى سجل الشبهات الخاص (kind=public) ولا تُعرض إلا للإدارة
  document.addEventListener("submit", async e => {
    const f = e.target.closest('[data-form="shbask"]'); if (!f) return; e.preventDefault(); e.stopImmediatePropagation();
    const st = f.querySelector("#shbaskst");
    if (f.hp && f.hp.value) { f.reset(); return; }
    const t = f.t.value.trim(); if (!t) return;
    if (!(window.Auth && Auth.sb)) { if (st) st.textContent = "تعذّر الإرسال الآن؛ أعد المحاولة لاحقًا."; return; }
    try {
      if (st) st.textContent = "جارٍ الإرسال…";
      const { error } = await Auth.sb.from("shubuhat_intake").insert({ id: "i-pub-" + Date.now().toString(36), kind: "public", t: t.slice(0, 2000), x: "", ax: "", st: "new", by: "زائر" });
      if (error) throw error;
      f.reset(); if (st) st.textContent = "✓ وصلت إلى فريق القسم؛ تُدرس للرد عليها بإذن الله.";
    } catch (x) { if (st) st.textContent = "تعذّر الإرسال؛ أعد المحاولة لاحقًا."; }
  }, true);
  /* ===== محرر البطاقات اليدوي (إدارة فقط) — قرار المالك 94351992؛ تنسيق مع قائد المكتبة ===== */
  const canEdit = () => { try { return (typeof isAdmin === "function" && isAdmin()) || (typeof Cloud !== "undefined" && Cloud.staff && Cloud.staff()); } catch (e) { return false; } };
  const edCss = () => { if (document.getElementById("shb-edcss")) return; const s = document.createElement("style"); s.id = "shb-edcss";
    s.textContent = ".shb-em{position:fixed;inset:0;z-index:120;background:rgba(15,23,42,.55);display:flex;align-items:flex-start;justify-content:center;padding:24px 12px;overflow:auto}" +
      ".shb-ep{background:var(--card,#fff);color:inherit;border-radius:14px;max-width:820px;width:100%;padding:18px 18px 12px;box-shadow:0 12px 40px #0004}" +
      ".shb-ep h3{margin:0 0 4px}.shb-ep fieldset{border:1px solid #94a3b855;border-radius:10px;margin:10px 0;padding:10px 12px}" +
      ".shb-ep legend{font-weight:700;padding:0 6px}.shb-ep label{display:block;font-size:.9rem;margin:8px 0 3px;font-weight:600}" +
      ".shb-ep input[type=text],.shb-ep textarea,.shb-ep select{width:100%;box-sizing:border-box;border:1px solid #94a3b866;border-radius:8px;padding:7px 9px;font:inherit;background:transparent;color:inherit}" +
      ".shb-ep textarea{resize:vertical}.shb-ep .rw{display:flex;gap:8px;flex-wrap:wrap;align-items:center}" +
      ".shb-ep .rw>*{flex:1 1 120px}.shb-ep .rw>input[type=checkbox]{flex:0 0 auto}" +
      ".shb-ep .fd{border:1px dashed #94a3b866;border-radius:8px;padding:8px;margin:8px 0}" +
      ".shb-ep .ct{border:1px dashed #94a3b866;border-radius:8px;padding:8px;margin:8px 0}" +
      ".shb-ep .hint{font-size:.8rem;opacity:.75;font-weight:400}" +
      ".shb-ep .bar{position:sticky;bottom:0;background:inherit;padding-top:8px;display:flex;gap:8px;align-items:center;border-top:1px solid #94a3b833}" +
      ".shb-ep .danger{color:#b91c1c;font-weight:700}";
    document.head.appendChild(s); };
  const AR_M = ["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"];
  const arToday = () => { const n = new Date(); return toAr(n.getDate()) + " " + AR_M[n.getMonth()] + " " + toAr(n.getFullYear()); };
  const csv = s => String(s || "").split(/[،,]/).map(t => t.trim()).filter(Boolean);
  const lines = s => String(s || "").split("\n").map(t => t.trim()).filter(Boolean);
  const escA = s => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const pSer = p => typeof p === "string" ? p : (p && p.t ? p.t + (p.a ? " | " + p.a + (p.l ? " | " + p.l : "") : "") : "");
  const pParse = s => { const ps = s.split(" | ").map(t => t.trim()); if (ps.length >= 2 && /^(#\/|https?:)/.test(ps[1])) { const o = { t: ps[0], a: ps[1] }; if (ps[2]) o.l = ps.slice(2).join(" | "); return o; } return s; };
  const fSer = f => (typeof f === "string" ? f : (f.h ? f.h + "::" : "") + (f.t || ""));
  const fParse = s => { const i = s.indexOf("::"); if (i > 0) return { h: s.slice(0, i).trim(), t: s.slice(i + 2).trim() }; return { t: s }; };
  const fldH = (id, t, rows, ph, hint) => `<label for="${id}">${t}</label><textarea id="${id}" rows="${rows || 2}" placeholder="${escA(ph || "")}"></textarea>${hint ? `<div class="hint">${hint}</div>` : ""}`;
  const foldEdH = (f, i) => `<div class="fd" data-fd><div class="rw"><input type="text" data-fdt value="${escA(f.t || "")}" placeholder="عنوان الطية"><label style="margin:0"><input type="checkbox" data-fdo${f.open ? " checked" : ""}> مفتوحة ابتداءً</label><button type="button" class="btn s" data-shbe-rmfd>إزالة الطية</button></div><label>الفقرات (سطر لكل فقرة؛ للرابط: نص | رابط | وصف اختياري)</label><textarea data-fdp rows="4">${escA((f.p || []).map(pSer).join("\n"))}</textarea><label>سطر المصدر (اختياري، يظهر أسفل الطية)</label><input type="text" data-fds value="${escA(f.src || "")}"></div>`;
  const citeEdH = (c) => `<div class="ct" data-ct><div class="rw"><input type="text" data-ctn value="${escA(c.n || "")}" placeholder="رقم" style="max-width:70px"><select data-ctk>${["library", "external", "video"].map(k => `<option value="${k}"${c.kind === k ? " selected" : ""}>${k === "library" ? "مكتبة" : k === "video" ? "مرئي" : "خارجي"}</option>`).join("")}</select><input type="text" data-cti value="${escA(c.id || "")}" placeholder="معرف الكتاب sv… (للمكتبة)"><button type="button" class="btn s" data-shbe-rmct>إزالة الاقتباس</button></div><label>النص المقتبس حرفيًا</label><textarea data-ctq rows="2">${escA(c.q || "")}</textarea><div class="rw"><input type="text" data-ctnote value="${escA(c.note || "")}" placeholder="ملاحظة (مثل: النوع: نص مقال)"></div><div class="rw"><input type="text" data-ctt value="${escA(c.t || "")}" placeholder="العنوان (خارجي)"><input type="text" data-cta2 value="${escA(c.a || "")}" placeholder="المؤلف (خارجي)"><input type="text" data-ctd value="${escA(c.d || "")}" placeholder="التاريخ (خارجي)"></div><input type="text" data-ctl value="${escA(c.l || "")}" placeholder="الرابط الخارجي (واجب للخارجي/المرئي)"></div>`;
  const edOpen = (d, x, seed) => {
    edCss(); const isNew = !x; if (isNew) { const mx = d.items.reduce((m, i) => Math.max(m, +(String(i.id).replace(/^s/, "")) || 0), 0); x = { id: "s" + (mx + 1), num: mx + 1, q: "", brief: "", flaws: [], folds: [], closing: [], cites: [], ax: [], chips: [], refs: [], confirm: [], related: [], relx: [] };
      if (seed) x = Object.assign(x, seed, { id: x.id, num: x.num, hidden: true }); } /* مسودة مستخرجة: تُفتح محجوبة حتى تراجعها الإدارة وتنشرها */
    const corners = d.corners || [];
    const m = document.createElement("div"); m.className = "shb-em"; m.id = "shbed";
    m.innerHTML = `<div class="shb-ep" role="dialog" aria-modal="true" aria-label="محرر البطاقة">
      <h3>${isNew ? "بطاقة جديدة" : "تحرير البطاقة «" + escA(x.q).slice(0, 60) + "…»"} <span class="hint">(${escA(x.id)}) — تُحفَظ مباشرة في data/shubuhat.json وتُنشر خلال دقائق</span></h3>
      <fieldset><legend>الشبهة والخلاصة</legend>
        ${fldH("shbe-q", "نص الشبهة", 2)}${fldH("shbe-claim", "عرض الشبهة (claim)", 2)}${fldH("shbe-circ", "ملابسات الشبهة (circ)", 2)}${fldH("shbe-brief", "الرد الموجز (الخلاصة)", 3)}
      </fieldset>
      <fieldset><legend>المآخذ</legend><div class="hint">سطر لكل مأخذ؛ صيغة العنوان المميَّز: «العنوان::النص»</div><textarea id="shbe-flaws" rows="4"></textarea></fieldset>
      <fieldset><legend>المتن الكامل (الطيات)</legend><div id="shbe-folds"></div><button type="button" class="btn s" data-shbe-addfd>＋ أضف طية</button></fieldset>
      <fieldset><legend>نصوص مضافة</legend><div class="hint">ما تكتبه هنا يُلحق بالبطاقة طيةً جديدة بعنوان «نصوص مضافة» دون مساس بالمتن القائم — هذا هو مسار إضافة النصوص. سطر لكل نص.</div><textarea id="shbe-added" rows="3" placeholder="نص جديد يُضاف إلى البطاقة…"></textarea><label>مصدر النصوص المضافة (اختياري)</label><input type="text" id="shbe-addsrc"></fieldset>
      <fieldset><legend>نقاط ختامية والسرد</legend><label>الختام (سطر لكل نقطة)</label><textarea id="shbe-closing" rows="2"></textarea><label>السرد البديل narr (سطر لكل فقرة)</label><textarea id="shbe-narr" rows="2"></textarea></fieldset>
      <fieldset><legend>المحاور والوسوم</legend>
        <div class="rw"><span><label>المحاور ax (فاصلة ،)</label><input type="text" id="shbe-ax"></span><span><label>الوسوم chips (فاصلة ،)</label><input type="text" id="shbe-chips"></span></div>
        <div class="rw"><span><label>السياق axis</label><input type="text" id="shbe-axis"></span><span><label>الركن corner</label><select id="shbe-corner"><option value="">—</option>${corners.map(c => `<option value="${escA(c.id)}">${escA(c.t)}</option>`).join("")}</select></span></div>
      </fieldset>
      <fieldset><legend>المصادر والاقتباسات</legend>
        <div class="rw"><span><label>الجواب المنشور detail (sv…)</label><input type="text" id="shbe-detail"></span><span><label>روابط تأكيدية confirm (سطر لكل رابط)</label><textarea id="shbe-confirm" rows="2"></textarea></span></div>
        <label>ثبت المراجع refs (سطر لكل مرجع)</label><textarea id="shbe-refs" rows="2"></textarea>
        <label>بطاقات ذات صلة related (معرفات بفاصلة)</label><input type="text" id="shbe-related">
        <div id="shbe-cites"></div><button type="button" class="btn s" data-shbe-addct>＋ أضف اقتباسًا موثقًا</button>
      </fieldset>
      <fieldset><legend>الحالة</legend>
        <label style="font-weight:400"><input type="checkbox" id="shbe-hidden"> <span class="danger">إحجاب البطاقة عن الزوار</span> — بديل الحذف؛ الحذف ممنوع بلا إذن صريح من المالك</label>
        <label style="font-weight:400"><input type="checkbox" id="shbe-st"> قيد المراجعة على الصوت (st=review)</label>
      </fieldset>
      <div class="bar"><button type="button" class="btn p" data-shbe-save>${isNew ? "احفظ البطاقة الجديدة" : "احفظ التعديلات"}</button><button type="button" class="btn" data-shbe-x>إلغاء</button><span id="shbe-st2" class="mut"></span></div>
    </div>`;
    const g = id => m.querySelector("#" + id);
    g("shbe-q").value = x.q || ""; g("shbe-claim").value = x.claim || ""; g("shbe-circ").value = x.circ || ""; g("shbe-brief").value = x.brief || "";
    g("shbe-flaws").value = (x.flaws || []).map(fSer).join("\n");
    g("shbe-folds").innerHTML = (x.folds || []).map(foldEdH).join("");
    g("shbe-closing").value = (x.closing || []).join("\n"); g("shbe-narr").value = (x.narr || []).join("\n");
    g("shbe-ax").value = (x.ax || []).join("، "); g("shbe-chips").value = (x.chips || []).join("، "); g("shbe-axis").value = x.axis || ""; g("shbe-corner").value = x.corner || "";
    g("shbe-detail").value = x.detail || ""; g("shbe-confirm").value = (x.confirm || []).join("\n"); g("shbe-refs").value = (x.refs || []).join("\n"); g("shbe-related").value = (x.related || []).join("، ");
    g("shbe-cites").innerHTML = (x.cites || []).map(citeEdH).join("");
    g("shbe-hidden").checked = !!x.hidden; g("shbe-st").checked = x.st === "review";
    m.addEventListener("click", e => {
      if (e.target === m || e.target.closest("[data-shbe-x]")) { m.remove(); return; }
      if (e.target.closest("[data-shbe-addfd]")) { g("shbe-folds").insertAdjacentHTML("beforeend", foldEdH({ t: "", p: [] }, 0)); return; }
      if (e.target.closest("[data-shbe-addct]")) { g("shbe-cites").insertAdjacentHTML("beforeend", citeEdH({ kind: "library" })); return; }
      const rmf = e.target.closest("[data-shbe-rmfd]"); if (rmf) { if (confirm("إزالة هذه الطية من البطاقة؟")) rmf.closest("[data-fd]").remove(); return; }
      const rmc = e.target.closest("[data-shbe-rmct]"); if (rmc) { if (confirm("إزالة هذا الاقتباس من البطاقة؟")) rmc.closest("[data-ct]").remove(); return; }
      if (!e.target.closest("[data-shbe-save]")) return;
      const st2 = g("shbe-st2");
      const q2 = g("shbe-q").value.trim(), br = g("shbe-brief").value.trim();
      if (!q2 || !br) { st2.textContent = "نص الشبهة والرد الموجز إلزاميان."; return; }
      if (!(typeof GH !== "undefined" && GH.on)) { st2.textContent = "الإدارة المباشرة غير مفعّلة: سجّل دخول الإدارة أو فعّل مفتاح الكتابة ثم أعد المحاولة."; return; }
      const o = Object.assign({}, x);
      o.q = q2; o.brief = br;
      const st = (id, k) => { const v = g(id).value.trim(); if (v) o[k] = v; else delete o[k]; };
      st("shbe-claim", "claim"); st("shbe-circ", "circ"); st("shbe-axis", "axis"); st("shbe-corner", "corner"); st("shbe-detail", "detail");
      o.flaws = lines(g("shbe-flaws").value).map(fParse); if (!o.flaws.length) delete o.flaws;
      o.folds = [...m.querySelectorAll("[data-fd]")].map(fd => {
        const t = fd.querySelector("[data-fdt]").value.trim(), ps = lines(fd.querySelector("[data-fdp]").value).map(pParse), s = fd.querySelector("[data-fds]").value.trim(), op = fd.querySelector("[data-fdo]").checked;
        if (!t && !ps.length) return null; const f = { t: t || "تتمة", p: ps }; if (op) f.open = true; if (s) f.src = s; return f;
      }).filter(Boolean); if (!o.folds.length) delete o.folds;
      const addT = lines(g("shbe-added").value), addS = g("shbe-addsrc").value.trim();
      if (addT.length) { const ex = (o.folds || []).find(f => f.t === "نصوص مضافة"); if (ex) { ex.p = (ex.p || []).concat(addT); if (addS) ex.src = addS; } else { const f = { t: "نصوص مضافة", p: addT }; if (addS) f.src = addS; o.folds = (o.folds || []).concat([f]); } }
      const L = (id, k) => { const v = lines(g(id).value); if (v.length) o[k] = v; else delete o[k]; };
      L("shbe-closing", "closing"); L("shbe-narr", "narr"); L("shbe-confirm", "confirm"); L("shbe-refs", "refs");
      const C = (id, k) => { const v = csv(g(id).value); if (v.length) o[k] = v; else delete o[k]; };
      C("shbe-ax", "ax"); C("shbe-chips", "chips"); C("shbe-related", "related");
      o.cites = [...m.querySelectorAll("[data-ct]")].map(cd => {
        const n = +cd.querySelector("[data-ctn]").value || 0, k = cd.querySelector("[data-ctk]").value, idv = cd.querySelector("[data-cti]").value.trim(), qq = cd.querySelector("[data-ctq]").value.trim();
        if (!qq) return null; const c = { n: n || 0, kind: k }; if (idv) c.id = idv; c.q = qq;
        const nt = cd.querySelector("[data-ctnote]").value.trim(); if (nt) c.note = nt;
        const tv = cd.querySelector("[data-ctt]").value.trim(), av = cd.querySelector("[data-cta2]").value.trim(), dv = cd.querySelector("[data-ctd]").value.trim(), lv = cd.querySelector("[data-ctl]").value.trim();
        if (tv) c.t = tv; if (av) c.a = av; if (dv) c.d = dv; if (lv) c.l = lv; return c;
      }).filter(Boolean); if (!o.cites.length) delete o.cites; else o.cites.forEach((c, i) => { if (!c.n) c.n = i + 1; });
      if (g("shbe-hidden").checked) o.hidden = true; else delete o.hidden;
      if (g("shbe-st").checked) o.st = "review"; else delete o.st;
      o.upd = arToday();
      st2.textContent = "جارٍ الحفظ…";
      GH.editJSON("data/shubuhat.json", doc => {
        doc.items = doc.items || [];
        const i = doc.items.findIndex(it => it.id === o.id);
        if (isNew && i >= 0) throw new Error("المعرف مستخدم: " + o.id);
        if (i >= 0) doc.items[i] = o; else doc.items.push(o);
        doc.updated = arToday(); return doc;
      }, "شبهات: " + (isNew ? "بطاقة جديدة يدوية " : "تحرير يدوي ") + o.id, 2).then(() => {
        const i = (window.__shbItems || []).findIndex(it => it.id === o.id);
        ovSet(o); if (window.__shbItems) { if (i >= 0) window.__shbItems[i] = o; else window.__shbItems.push(o); }
        m.remove(); const tt = typeof toast === "function" ? toast : () => {}; tt("✓ حُفظت البطاقة " + o.id + "؛ يظهر التعديل للزوار بعد اكتمال النشر (دقائق).");
        if (isNew) location.hash = "#/shubuhat/" + encodeURIComponent(o.id); else if (typeof show === "function") show({}, o.id);
      }).catch(err => { st2.textContent = "تعذر الحفظ: " + (err && err.message ? err.message : err); });
    });
    document.body.appendChild(m); g("shbe-q").focus();
  };
  /* مسودات الاستخراج الآلي (tools/shubuhat-mine.py، خبير radd، طلب المدير ١٢ ديسمبر ٢٠٢٦): شبهات من مكتبة الدعوة بأجوبتها وشواهد الرد من كل المحتوى؛
     للإدارة وحدها، تُفتح في المحرر محجوبةً ولا تظهر للزوار حتى تُراجع وتُنشر */
  let DR = null; const drLoad = async () => { if (DR) return DR; try { const r = await fetch(RAWGH + "data/shubuhat/drafts.json?t=" + Math.floor(Date.now() / 3e5)); DR = r.ok ? await r.json() : { items: [] }; } catch (e) { DR = { items: [] }; } return DR; };
  const drPanel = async (d, cn) => { if (!canEdit()) return; const el = document.getElementById("shbdr"); if (!el) return; const L = ((await drLoad()).items || []).filter(x => x.st === "draft" && (x.of || !d.items.some(i => i.q === (x.item || {}).q)) && (!cn || (x.corner || (x.item || {}).corner) === cn));
    const cnT = id => { const c = (d.corners || []).find(k => k.id === id); return c ? c.t.split(":")[0] : ""; };
    if (!L.length) { el.remove(); return; }
    el.hidden = false; el.innerHTML = `<summary><b>مسودات مستخرجة من مكتبة الدعوة (${toAr(L.length)})</b> — للإدارة وحدها</summary><p class="mut">مصنفة على الركنين: الأول شبهات حول كيان الدعوة السلفية ورموزها ومواقفها، والثاني شبهات تتعلق بالإسلام والسنة والشريعة والصحابة. كل مسودة شبهة وردت في كتاب أو مقال لمشايخ الدعوة بجوابها في الموضع نفسه، مع شواهد الرد من محتوى الموقع؛ تُفتح في المحرر محجوبةً عن الزوار، فتُراجع وتُصاغ ثم تُنشر بإلغاء الحجب.</p>` +
      L.slice(0, 40).map(x => `<div class="shb-dr"><b>${esc((x.item || {}).q || "")}</b><br><span class="mut">${cnT(x.corner || (x.item || {}).corner) ? esc(cnT(x.corner || (x.item || {}).corner)) + " • " : ""}${esc((x.src || {}).t || "")} — ص ${toAr((x.src || {}).p || 0)} • ${toAr(x.nev || 0)} شاهدًا${x.eng && x.eng !== "texts" ? " • صياغة أولية" : ""}${(x.warn || []).length ? " • " + toAr(x.warn.length) + " تنبيهًا" : ""}${x.of ? " • تحسين مقترح للبطاقة المنشورة " + esc(x.of) : ""}</span>${(x.warn || []).length ? `<details><summary class="mut">ملاحظات المدقق</summary><ul>${x.warn.slice(0, 12).map(w => `<li>${esc(w)}</li>`).join("")}</ul></details>` : ""} <button type="button" class="btn s" data-shbe="draft" data-did="${escA(x.did)}">افتح في المحرر</button></div>`).join(""); };
  /* «رصد الاتهامات الجديدة» (tools/shubuhat-watch.py، طلب المدير ٢٨ ديسمبر ٢٠٢٦): ما نُشر خارج المكتبة ولا رد له بعد؛ للإدارة وحدها */
  let WT = null; const wtPanel = async () => { if (!canEdit()) return; const el = document.getElementById("shbwt"); if (!el) return;
    if (!WT) { try { const r = await fetch(RAWGH + "data/shubuhat/watch.json?t=" + Math.floor(Date.now() / 3e5)); WT = r.ok ? await r.json() : { items: [] }; } catch (e) { WT = { items: [] }; } }
    const L = (WT.items || []).filter(x => ["needs", "new", "look"].includes(x.st)); if (!L.length) return; el.hidden = false;
    el.innerHTML = `<summary><b>اتهامات جديدة تحتاج إلى رد (${toAr(L.length)})</b> — للإدارة وحدها</summary><p class="mut">رُصدت آليًّا في الأخبار ويوتيوب، وليس في المكتبة رد كافٍ عليها بعد، أو هي في انتظار المعالجة. اكتب ردها بنفسك، أو اتركها فتُستبعد.</p>` +
      L.slice(0, 40).map(x => `<div class="shb-dr"><b>${esc(x.t)}</b><br><span class="mut">${esc(x.src)}${x.d ? " • " + toAr(x.d) : ""} • ${({ needs: "لا رد في المكتبة", look: "يحتاج إلى مشاهدته لمعرفة الاتهام" })[x.st] || "جديد"}</span>${x.x ? `<p>${esc(x.x)}</p>` : ""} <a class="btn s" href="${escA(/^https?:/.test(x.u) ? x.u : "#")}" target="_blank" rel="noopener noreferrer">المصدر</a> <button type="button" class="btn s" data-shbe="wnew" data-id="${escA(x.id)}">اكتب ردها</button> <button type="button" class="btn s" data-shbe="wskip" data-id="${escA(x.id)}">استبعدها</button></div>`).join(""); };
  /* التعديل المباشر على البطاقة نفسها (طلب المدير ٢٨ ديسمبر): النص يُكتب في مكانه، ولا يُحفظ إلا ما تغيّر، والبطاقة المعدلة لا تمسها الآلة بعدها (man) */
  const at = (o, p) => p.split(".").reduce((v, k) => v == null ? v : v[k], o), shw = s => String(s).replace(/\[\[(\d+)\]\]/g, "[$1]"), raw = (s, o) => s.replace(/\[([\d٠-٩]+)\]/g, (m, n) => { const d = n.replace(/[٠-٩]/g, c => "٠١٢٣٤٥٦٧٨٩".indexOf(c)); return (o.cites || []).some(c => String(c.n) === d) ? "[[" + d + "]]" : m; });
  const inApply = (o, ch) => { const cut = new Set();
    for (const [p, [old, nv]] of Object.entries(ch)) { const K = p.split("."), k = K.pop(), par = K.length ? at(o, K.join(".")) : o;
      if (!par || shw(par[k] == null ? "" : par[k]) !== old) throw new Error("تغيّرت البطاقة منذ فتحتها. انسخ تعديلك، ثم أعد فتح الصفحة.");
      const v = raw(nv.trim(), o);
      if (Array.isArray(par)) { par[k] = v.split("\n").map(t => t.trim()).filter(Boolean); cut.add(par); }
      else if (v) par[k] = v.replace(/\n+/g, k === "q" ? " " : "\n"); else if (k === "q" || k === "brief") throw new Error("نص الشبهة والرد الموجز لا يُتركان فارغين."); else delete par[k]; }
    cut.forEach(a => a.splice(0, a.length, ...a.flat())); if (o.flaws) o.flaws = o.flaws.filter(f => typeof f === "string" ? f : f.h || f.t);
    if (o.folds) o.folds = o.folds.filter(f => (f.p || []).length); o.man = 1; o.upd = arToday(); return o; };
  const inSave = async (id, fn, msg) => { if (!(typeof GH !== "undefined" && GH.on)) throw new Error("سجّل دخول الإدارة أولًا."); let out = null;
    await GH.editJSON("data/shubuhat.json", doc => { const i = doc.items.findIndex(y => y.id === id); if (i < 0) throw new Error("لم توجد البطاقة."); out = doc.items[i] = fn(JSON.parse(JSON.stringify(doc.items[i]))); doc.updated = arToday(); return doc; }, msg + id, 2);
    ovSet(out); toast("✓ حُفظ. يظهر للزوار بعد دقائق."); };
  const inl = (root, id, focus, word) => { const x = (window.__shbItems || []).find(i => i.id === id); if (!root || !x || typeof INED === "undefined") return;
    INED.open(root, { focus, word, get: p => { const v = at(x, p); return typeof v === "string" ? shw(v) : null; },
      save: async ch => { await inSave(id, o => inApply(o, ch), "شبهات: تعديل نص البطاقة "); INED.close(false); show({}, id); },
      more: [[x.hidden ? "إظهار البطاقة للزوار" : "إخفاء البطاقة عن الزوار", async () => { await inSave(id, o => { if (o.hidden) delete o.hidden; else o.hidden = true; return o; }, "شبهات: إظهار أو إخفاء البطاقة "); INED.close(true); show({}, id); }]] }); };
  if (typeof INED !== "undefined") INED.sel(".shbk", (root, ep, w) => { inl(root, root.dataset.bid, ep, w); }, canEdit);
  if (!window.__shbEdit) { window.__shbEdit = 1; document.addEventListener("click", async e => {
    const b = e.target.closest && e.target.closest("[data-shbe]"); if (!b) return;
    if (!canEdit()) return;
    const d = await load(); if (!d) return;
    if (b.dataset.shbe === "new") { edOpen(d, null); return; }
    if (b.dataset.shbe === "draft") { const x = ((await drLoad()).items || []).find(i => i.did === b.dataset.did); if (x) { const pub = x.of && d.items.find(i => i.id === x.of); if (pub) edOpen(d, Object.assign({}, pub, x.item, { id: pub.id, num: pub.num })); else edOpen(d, null, x.item); } return; }
    if (b.dataset.shbe === "wnew") { const x = ((WT || {}).items || []).find(i => i.id === b.dataset.id); if (x) edOpen(d, null, { q: x.t, claim: x.t + (x.x ? ". " + x.x : ""), corner: x.c, ax: ["منهجية"], confirm: [x.u] }); return; }
    if (b.dataset.shbe === "wskip") { b.disabled = true; try { await GH.editJSON("data/shubuhat/watch.json", o => { const y = (o.items || []).find(i => i.id === b.dataset.id); if (y) y.st = "skip"; return o; }, "رصد الشبهات: استبعاد " + b.dataset.id); b.closest(".shb-dr").remove(); } catch (er) { b.disabled = false; toast(er.message); } return; }
    if (b.dataset.shbe === "inline") { inl(document.querySelector(".shbk"), b.dataset.id); return; }
    if (b.dataset.shbe === "edit") { const x = d.items.find(i => i.id === b.dataset.id); if (x) edOpen(d, x); }
  }); }
  /* ===== نهاية محرر البطاقات ===== */

  return { view: show };
})();

