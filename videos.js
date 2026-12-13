/* ركن الفيديوهات القصيرة (#/videos) واستوديو الفيديو (#/videos/studio) — توحيد لا مسار موازٍ:
   يقرأ السجل القائم data/video/_list.json نفسه (تكتبه video.yml ومقاطع الطلائع) ويصنفه بلا نسخ:
   كل مقطع يأخذ sec (قسم) وser (سلسلة) وep (حلقة) في السجل، والقديم بلا هذه الحقول يقع في «فيديوهات الكتب».
   مقاطع «طلائع بنات» (g:"g") لا تظهر إلا لجهاز عليه ملف بنت وللإدارة — فلترة قسم الطلائع نفسها.
   الاستوديو: مصدره «بنك القبسات الموثقة» (data/video/quotes-bank.json، نصوص مستخرجة حرفيًّا من صفحات موثقة اللصائق)،
   وأوامر الإنشاء تُدفع إلى data/video/_orders.json لخط الموشن (لا إلى _queue.json حتى لا يشتغل محرك الكتب عليها). */
const VIDS = (() => {
  const RAW = p => "https://raw.githubusercontent.com/" + (CFG.repo || "dawah-library/sdsl-library") + "/main/" + p;
  const getj = async (p, d) => { try { const r = await fetch(RAW(p) + "?t=" + Math.floor(Date.now() / 60e3)); return r.ok ? await r.json() : d; } catch (e) { try { const r = await fetch(p); return r.ok ? await r.json() : d; } catch (x) { return d; } } };
  const PROXY = () => /dawahlibrary\.org$|\.pages\.dev$/.test(location.hostname);
  const url = (bid, f) => (bid = String(bid).split("~")[0], PROXY() ? location.origin + "/au/v/" + bid + "/" + f : "https://github.com/" + (CFG.repo || "dawah-library/sdsl-library") + "/releases/download/video-" + bid + "/" + f);
  const thurl = v => v.th ? url(v.bid || v.id, v.th) : ""; // الغلاف المصغّر المصمَّم (٣ ديسمبر ٢٠٢٦): يولّده tools/video-thumbs.py ويُرفع بجانب الفيديو في إصداره
  /* جودة المشاهدة (توفير البيانات): تلقائي بحسب الاتصال | منخفضة ٣٦٠ | متوسطة ٤٨٠ | عالية (الأصل)؛ تُحفظ على الجهاز في localStorage vq.
     الملفات المصغَّرة في data/video/_list.json: v.q = {"360": ملف, "480": ملف}، وv.qb = أحجام بالبايت؛ غيابها يعني الأصل. متصفحات بلا navigator.connection (آي‌أو‌إس) تعمل تلقائيًّا بمتوسطة. */
  const VQ = { M: [["auto", "تلقائي"], ["low", "منخفضة ٣٦٠"], ["med", "متوسطة ٤٨٠"], ["high", "عالية"]],
    get() { try { const m = localStorage.getItem("vq"); return this.M.some(x => x[0] === m) ? m : "auto"; } catch (e) { return "auto"; } },
    set(m) { try { localStorage.setItem("vq", m); } catch (e) { } },
    auto() { const c = navigator.connection || navigator.mozConnection || navigator.webkitConnection; if (!c) return "med"; if (c.saveData) return "low"; const t = c.effectiveType || ""; if (t === "slow-2g" || t === "2g") return "low"; if (t === "3g" || (c.downlink && c.downlink < 1.5)) return "med"; return "high"; },
    lvl() { const m = this.get(); return m === "auto" ? this.auto() : m; },
    file(v) { const q = v.q || {}, l = this.lvl(); if (l === "low") return q["360"] || q["480"] || v.f; if (l === "med") return q["480"] || v.f; return v.f; },
    kind(v) { const f = this.file(v); return f === v.f ? "high" : /360p/.test(f) ? "low" : "med"; },
    src(v) { return url(v.bid, this.file(v)); },
    html() { const m = this.get(); return `<div class="vqb" role="group" aria-label="جودة الفيديو"><span>جودة الفيديو (توفير البيانات):</span>${this.M.map(x => `<button type="button" data-vq="${x[0]}" class="${m === x[0] ? "on" : ""}">${x[1]}</button>`).join("")}<small>${m === "auto" ? "الآن: " + ({ low: "منخفضة", med: "متوسطة", high: "عالية" })[this.auto()] : ""}</small></div>`; } };
  const vqCss = () => { if (document.getElementById("vq-css")) return; const st = document.createElement("style"); st.id = "vq-css"; st.textContent = ".vqb{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:8px 0;font-size:.85rem}.vqb button{border:1px solid #9bb;background:transparent;color:inherit;border-radius:999px;padding:5px 12px;font:inherit;cursor:pointer}.vqb button.on{background:#0b5d4e;color:#fff;border-color:#0b5d4e}.vqb small{opacity:.7}"
    + ".vfslide{padding:0!important}.vfslide video{width:100vw;height:calc(100dvh - 48px);max-height:none;margin-top:48px;object-fit:contain;object-position:center top}.vfslide video.wide{height:auto;max-height:calc(100dvh - 48px);margin-top:0;align-self:center}"
    + ".vfslide:after{content:'';position:absolute;inset-inline:0;bottom:0;height:170px;background:linear-gradient(transparent,rgba(0,0,0,.72));pointer-events:none;z-index:90}.vfmeta{padding-inline-start:0!important;bottom:34px!important;z-index:93}.vfrail{bottom:auto!important;top:36%;z-index:94}.vfmute{z-index:95}"
    + ".vfpost{position:absolute;left:0;right:0;top:48px;width:100vw;height:calc(100dvh - 48px);object-fit:contain;object-position:center top;z-index:2;pointer-events:none;transition:opacity .25s}.vfpost.off{opacity:0}.vfslide video{position:relative;z-index:1}.vfpost.wide{top:50%;height:auto;max-height:calc(100dvh - 48px);transform:translateY(-50%)}"; document.head.appendChild(st); };
  if (!window.__vqClick) { window.__vqClick = 1; document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("[data-vq]"); if (!b) return; VQ.set(b.dataset.vq); document.querySelectorAll(".vqb").forEach(el => el.outerHTML = VQ.html()); document.dispatchEvent(new CustomEvent("vq-change")); try { (typeof toast === "function") && toast("جودة الفيديو: " + (VQ.M.find(x => x[0] === b.dataset.vq) || [])[1]); } catch (er) { } }); }
  const adm = () => (typeof isAdmin === "function" && isAdmin()) || (typeof Cloud !== "undefined" && Cloud.staff && Cloud.staff()) || (typeof can === "function" && (can("tala") || can("video")));
  const kidG = () => { const T = (typeof S !== "undefined" && S.tala) || {}; const k = (T.kids || []).find(x => x.id === T.cur) || (T.kids || [])[0]; return (k && k.g) || ""; };
  let cssd = false;
  const css = () => { if (cssd) return; cssd = true; const st = document.createElement("style"); st.textContent = ".vgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:12px}.vcard{display:block;background:var(--cd,#fff);border:1px solid var(--ln,#e5e0d5);border-radius:12px;overflow:hidden;text-decoration:none;color:inherit}.vcard video{width:100%;aspect-ratio:9/16;background:#000;display:block}.vcard.wide video{aspect-ratio:16/9}.vcinf{padding:8px 10px}.vcinf b{display:block;font-size:.9rem}.vcinf .mut{font-size:.75rem;display:block}.vordbtn.active{background:var(--ac,#0f3d33);color:#fff}.vshelf{display:flex;gap:10px;overflow-x:auto;padding:4px 2px 10px;scrollbar-width:thin}.vshelf .vcard{flex:0 0 150px}.vfeedwrap{position:fixed;inset:0;background:#000;z-index:2147483000}body.vimm{overflow:hidden}body.vimm .top,body.vimm #dock,body.vimm #ticker,body.vimm #side,body.vimm #peek,body.vimm #sdbtn,body.vimm .nbar,body.vimm [data-fab],body.vimm .fab,body.vimm #nightfab,body.vimm #hxg,body.vimm .instb,body.vimm #inst,body.vimm #aifab,body.vimm #gdbtn,body.vimm #instbar{display:none!important}.vfback,.vfmore{width:38px;height:38px;border-radius:50%;background:rgba(0,0,0,.38);color:#fff;border:0;display:grid;place-items:center;font-size:22px;line-height:1;text-decoration:none;cursor:pointer}.vfmenu{position:fixed;top:54px;inset-inline-end:8px;background:rgba(20,20,20,.94);border-radius:14px;padding:6px;display:grid;gap:2px;min-width:200px;z-index:2147483100;box-shadow:0 6px 24px #000a}.vfmenu[hidden]{display:none}.vfmenu a,.vfmenu button{background:none;border:0;color:#fff;text-align:start;padding:10px 12px;border-radius:10px;font:inherit;font-size:.92rem;text-decoration:none;cursor:pointer}.vfmenu a:active,.vfmenu button:active{background:rgba(255,255,255,.14)}.vfplay{position:absolute;inset:0;margin:auto;width:72px;height:72px;border-radius:50%;background:rgba(0,0,0,.45);color:#fff;font-size:34px;display:none;place-items:center;pointer-events:none;z-index:91}.vfslide.paused .vfplay{display:grid}.vfmute{position:absolute;top:60px;inset-inline-start:10px;background:rgba(0,0,0,.5);color:#fff;border:0;border-radius:99px;padding:6px 12px;font:inherit;font-size:.8rem;z-index:93}.vftools{position:fixed;top:calc(8px + env(safe-area-inset-top));left:8px;right:8px;display:flex;justify-content:space-between;gap:8px;z-index:91}.vfeed{height:100dvh;overflow-y:auto;scroll-snap-type:y mandatory}.vfslide{height:100dvh;scroll-snap-align:start;display:flex;align-items:center;justify-content:center;position:relative}.vfslide video{height:100dvh;max-width:100vw;object-fit:contain}.vfslide video.wide{width:100vw;height:auto}.vfrail{position:absolute;inset-inline-start:10px;bottom:120px;display:grid;gap:14px;z-index:92}.vfrail button{background:rgba(0,0,0,.42);color:#fff;border:0;border-radius:50%;width:38px;height:38px;font-size:17px;display:grid;place-items:center;line-height:1;position:relative;cursor:pointer}.vfrail button i{position:absolute;top:100%;font-style:normal;font-size:10px;margin-top:2px;white-space:nowrap}.vfrail button.on{color:#ff4d6d}.vfrail{gap:14px;bottom:200px}.vfrail button i{display:none}.vfbub{position:absolute;inset-inline-start:62px;display:flex;gap:6px;background:rgba(20,20,20,.92);border-radius:24px;padding:6px 8px;z-index:95;box-shadow:0 2px 10px #000}.vfbub button{background:none!important;width:40px!important;height:40px!important;font-size:22px!important}.vfsheet{position:fixed;inset-inline:0;bottom:0;max-height:70dvh;background:var(--cd,#fff);color:var(--tx,#222);border-radius:16px 16px 0 0;z-index:100;display:grid;grid-template-rows:auto 1fr auto;box-shadow:0 -4px 20px #0008}.vfsheet .h{display:flex;justify-content:space-between;padding:10px 14px;border-bottom:1px solid var(--ln,#e5e0d5)}.vfsheet .l{overflow:auto;padding:8px 14px;display:grid;gap:8px;align-content:start}.vfsheet .c{font-size:.9rem;display:flex;justify-content:space-between;gap:8px}.vfsheet form{display:flex;gap:6px;padding:8px 14px}.vfsheet input{flex:1;min-width:0}.vfsig{position:absolute;bottom:8px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:6px;color:#fff;opacity:.85;font-size:11px;text-shadow:0 1px 4px #000;pointer-events:none;z-index:92}.vfsig img{border-radius:4px}.vfmeta{position:absolute;bottom:36px;right:12px;left:12px;color:#fff;text-shadow:0 1px 5px #000;display:grid;gap:6px;justify-items:start}.vfmeta .row{display:flex;gap:8px}.vfslide{align-items:center;padding:56px 0 250px;box-sizing:border-box}.vfslide video{height:calc(100dvh - 306px);max-height:calc(100dvh - 306px);width:100vw;object-fit:contain;background:#000}.vfslide video.wide{height:auto;max-height:calc(100dvh - 306px)}.vfmute{top:auto!important;bottom:262px}.vfmeta{bottom:30px;padding-inline-start:56px;box-sizing:border-box;max-height:240px;overflow:hidden}.vfmeta b{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.vfrail{bottom:36px!important;gap:12px!important}.vplrow{display:flex;align-items:center;gap:10px;background:var(--cd,#fff);border:1px solid var(--ln,#e5e0d5);border-radius:12px;padding:8px 10px;text-decoration:none;color:inherit}.vplrow video,.vplrow img{width:64px;aspect-ratio:9/16;background:#000;border-radius:8px;object-fit:cover}.vthumb{position:relative;display:block;aspect-ratio:9/16;background:#000}.vcard.wide .vthumb{aspect-ratio:16/9}.vthumb img{width:100%;height:100%;object-fit:cover;display:block}.vthumb .vplay{position:absolute;inset:0;display:grid;place-items:center;color:#fff;font-size:1.8rem;font-style:normal;text-shadow:0 1px 8px #000;background:rgba(0,0,0,.12)}.vthumb .vdur{position:absolute;bottom:6px;left:6px;background:rgba(0,0,0,.72);color:#fff;font-size:.72rem;padding:1px 7px;border-radius:6px;font-style:normal}"; document.head.appendChild(st); vqCss(); };
  const NAME = "مكتبة المرئيات"; // الاسم باختيار المالك (٣ ديسمبر ٢٠٢٦)
  // التصنيف المعتمد من المالك (٣ ديسمبر ٢٠٢٦): التسميات النهائية تُعرض عليه في أول لقطة للركن قبل التعميم
  { const leave = () => { if (/videos\/feed/.test(location.pathname + location.hash)) return; document.querySelectorAll(".vfeed video").forEach(v => { try { v.pause(); } catch (e) { } }); document.body.classList.remove("vimm"); document.querySelectorAll("body > .vfeedwrap").forEach(x => x.remove()); try { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => { }); } catch (e) { } }; addEventListener("hashchange", leave); addEventListener("popstate", leave); setInterval(() => { if (document.body.classList.contains("vimm")) leave(); }, 300); window.__vfLeave = leave; }
  const SECS = [["qabasat", "قبسات من كتب"], ["aqwal", "أقوال السلف"], ["tarif", "تعريف بكتاب"], ["durus", "دروس"], ["cartoon", "أفلام كرتون"], ["siyar", "سير وتراجم"], ["shuruh", "شروح صوتية مرئية"], ["muna", "مناسبات"], ["bookvids", "فيديوهات الكتب"]];
  window.VSECS = SECS;  // مصدر واحد تستعمله استمارة فيديو الكتاب في video.js
  const isShort = v => v.aspect !== "16:9" && (v.d || 0) <= 180;
  const FORMS = [["short", "قصير"], ["long", "طويل"], ["list", "قائمة تشغيل"], ["single", "منفرد"]];
  const inForm = (v, f) => !f || (f === "short" ? isShort(v) : f === "long" ? !isShort(v) : f === "list" ? !!v.ser : !v.ser);
  const secOf = (bid, v) => v.sec || (bid.startsWith("tala-") ? "cartoon" : "bookvids");
  const serOf = (bid, v) => v.ser || (bid.startsWith("tala-") ? "مقاطع الطلائع" : "");
  const secN = k => ((SECS.find(s => s[0] === k) || [])[1]) || k;
  let LIST = null;
  const list = async f => (LIST && !f) ? LIST : (LIST = await getj("data/video/_list.json", {}));
  // مقاطع القوالب الحديثة كلها تحت المفتاح motion (إصدار واحد): لكل مقطع معرّف صفحة motion~<اسم الملف>، والرابط يُردّ إلى الإصدار بما قبل ~
  const all = async () => Object.entries(await list()).flatMap(([bid, l]) => (l || []).map(v => Object.assign({ sec: secOf(bid, v), ser: serOf(bid, v) }, v, { bid: bid === "motion" ? "motion~" + String(v.f || "").replace(/\.mp4$/, "") : bid })))
    .filter(v => (v.ok || adm()) && !v.hide && !v.del && (v.g !== "g" || kidG() === "g" || adm()));
  const vWatched = () => { try { return JSON.parse(localStorage.getItem("vwatched") || "[]"); } catch (e) { return []; } };
  const cinf = v => `<figcaption class="vcinf"><b>${esc(v.t || "")}</b><span class="mut">${esc(secN(v.sec))}${v.ser ? " • " + esc(v.ser) : " • فيديو منفرد"}${v.ep ? " • حلقة " + toAr(v.ep) : ""} • ${toAr(Math.round((v.d || 0) / 60) || 1)} د${v.ok ? "" : ' • <em class="tag">بانتظار الاعتماد</em>'}${vWatched().includes(v.bid) ? ' • <em class="tag">✓ شوهد</em>' : ""}</span>
    ${v.src && v.src.book ? `<span class="mut">📖 ${esc(v.src.book)}${v.src.pl ? " " + esc(v.src.pl) : ""}</span>` : ""}</figcaption>`;
  const player = v => `<figure class="vcard${v.aspect === "16:9" ? " wide" : ""}" style="margin:0"><video controls preload="none" playsinline src="${esc(VQ.src(v))}"${v.th ? ` poster="${esc(thurl(v))}"` : ""}></video>
    ${cinf(v)}<span class="row" style="margin:0 10px 8px"><a class="btn s" href="#/videos/${esc(v.bid)}">رابط المقطع</a></span></figure>`;
  const card = v => { const th = thurl(v); if (!th) return player(v); // بلا غلاف بعد: العنصر نفسه
    return `<a class="vcard${v.aspect === "16:9" ? " wide" : ""}" style="margin:0" href="#/videos/${esc(v.bid)}"><span class="vthumb"><img loading="lazy" src="${esc(th)}" alt="${esc(v.t || "")}" onerror="this.style.display='none'"><i class="vplay">▶</i>${v.d ? `<em class="vdur">${toAr(Math.floor(v.d / 60))}:${toAr(("0" + Math.round(v.d % 60)).slice(-2))}</em>` : ""}</span>${cinf(v)}</a>`; };
  const feedHref = (sec, ser, bid) => "#/videos/feed" + (bid ? "/" + encodeURIComponent(bid) : "") + (sec || ser ? "?" + new URLSearchParams(Object.assign({}, sec ? { sec } : {}, ser ? { ser } : {})) : "");
  // (٢) قوائم التشغيل: السلاسل الحالية أساسها — تجميع sec+ser بعدد المقاطع
  const plists = L2 => { const m = new Map(); L2.filter(v => v.ser).forEach(v => { const k = v.sec + "|" + v.ser; const o = m.get(k) || { sec: v.sec, ser: v.ser, n: 0, last: v }; o.n++; o.last = v; m.set(k, o); }); return [...m.values()]; };
  const plCards = L2 => plists(L2).map(p => `<a class="vplrow" href="#/videos?sec=${p.sec}&ser=${encodeURIComponent(p.ser)}">${p.last && p.last.th ? `<img loading="lazy" src="${esc(url(p.last.bid, p.last.th))}" alt="">` : `<span style="font-size:1.4rem">📼</span>`}<span style="flex:1"><b>${esc(p.ser)}</b><br><span class="mut">${esc(secN(p.sec))} • ${toAr(p.n)} مقطعًا</span></span><span class="btn s">▶ تشغيل الكل</span></a>`).join("");
  async function vidsView(q, one, two) {
    css();
    if (one === "studio") return studioView(q);
    if (one === "feed") return feedView(q, two);
    if (one === "saved") return savedView();
    const L = await all();
    // (٣) الصفحة المنفردة لكل فيديو: مشغل كبير وبياناته وما يليه
    if (one) { const v = L.find(x => x.bid === one) || L.find(x => x.bid === one.replace(/^v-/, ""));
      if (v) { const nxtSer = v.ser ? L.filter(x => x.bid !== v.bid && x.ser === v.ser).sort((a, b) => (a.ep || 0) - (b.ep || 0)).find(x => (x.ep || 0) > (v.ep || 0)) : null;
        const nxt = nxtSer || L.filter(x => x.bid !== v.bid && x.sec === v.sec)[0];
        const rel = L.filter(x => x.bid !== v.bid && (x.ser === v.ser || x.sec === v.sec)).slice(0, 8);
        view(`<h2>🎬 ${esc(v.t || "مقطع")}</h2><div id="vone" style="max-width:380px;margin:auto">${player(v)}</div>${v.q ? VQ.html() : ""}
        <p class="mut" style="text-align:center">${esc(secN(v.sec))} • <a href="#/videos?sec=${v.sec}&ser=${encodeURIComponent(v.ser)}">${esc(v.ser)}</a>${v.ep ? " • الحلقة " + toAr(v.ep) : ""}${v.src && v.src.book ? ` • 📖 ${esc(v.src.book)}${v.src.pl ? " " + esc(v.src.pl) : ""}` : ""}</p>
        ${((v.src && v.src.bid) || (typeof B === "function" && B(v.bid) && v.bid)) ? `<p style="text-align:center"><a class="btn s" href="#/book/${esc((v.src && v.src.bid) || v.bid)}">📖 صفحة الكتاب</a> <a class="btn s" href="#/audio/${esc((v.src && v.src.bid) || v.bid)}">🎧 صوت الكتاب</a></p>` : ""}
        <p style="text-align:center"><a class="btn p" href="${feedHref(v.sec, v.ser, v.bid)}">▶ عرض مستمر من هنا</a>${nxt ? ` <a class="btn" href="#/videos/${esc(nxt.bid)}">التالي: ${esc(nxt.t || "").slice(0, 30)}</a>` : ""} <a class="btn" href="#/videos">← كل ${NAME}</a></p>
        ${rel.length ? `<h3>من القسم نفسه</h3><div class="vshelf">${rel.map(card).join("")}</div>` : ""}`);
        // تتابع تلقائي داخل السلسلة + متابعة المشاهدة محليًا (استئناف وعلامة «شوهد»)
        const vd = document.querySelector("#vone video");
        if (vd) {
          const VP = JSON.parse(localStorage.getItem("vprog") || "{}"), VW = vWatched();
          const saveP = () => { if (vd.duration && vd.currentTime > 5 && vd.currentTime < vd.duration - 10) { VP[v.bid] = { t: Math.floor(vd.currentTime), d: Math.floor(vd.duration) }; localStorage.setItem("vprog", JSON.stringify(VP)); } };
          let lp = 0;
          vd.addEventListener("timeupdate", () => { const n = Date.now(); if (n - lp > 4000) { lp = n; saveP(); } });
          vd.addEventListener("loadedmetadata", () => { const sv = VP[v.bid]; if (sv && sv.t > 10 && (!vd.duration || sv.t < vd.duration - 15)) { vd.currentTime = sv.t; toast("استئناف من " + toAr(Math.floor(sv.t / 60)) + ":" + toAr(("0" + (sv.t % 60)).slice(-2))); } });
          vd.addEventListener("ended", () => { delete VP[v.bid]; localStorage.setItem("vprog", JSON.stringify(VP)); if (!VW.includes(v.bid)) { VW.push(v.bid); localStorage.setItem("vwatched", JSON.stringify(VW)); } if (nxtSer) { toast("التالي تلقائيًا: " + (nxtSer.t || "").slice(0, 40)); location.hash = "#/videos/" + nxtSer.bid + "?play=1"; } });
          if (q.play) vd.play().catch(() => { });
        }
        return; } }
    const sec = q.sec || "", ser = q.ser || "", ord = q.ord || "new", form = q.form || "";
    const inSec = L.filter(v => (!sec || v.sec === sec) && inForm(v, form));
    const sers = [...new Set(inSec.map(v => v.ser))];
    let out = inSec.filter(v => !ser || v.ser === ser);
    if (ord === "asc" || ser) out = out.slice().sort((a, b) => (a.ep || 0) - (b.ep || 0) || String(a.at || "").localeCompare(String(b.at || "")));
    else out = out.slice().reverse();
    const chips = `<nav class="chips">${[["", "الكل"]].concat(SECS).map(([k, n]) => `<a class="chip${k === sec ? " on" : ""}" href="#/videos${k ? "?sec=" + k : ""}">${n} (${toAr(L.filter(v => !k || v.sec === k).length)})</a>`).join("")}</nav>`;
    // (١) الشاشة العامة الرئيسية بروح يوتيوب: أرفف أقسام + أحدث + قوائم التشغيل
    const fchips = `<nav class="chips">${[["", "كل الأشكال"]].concat(FORMS).map(([k, n]) => `<a class="chip${k === form ? " on" : ""}" href="#/videos${k ? "?form=" + k : ""}">${n}</a>`).join("")}</nav>`;
    if (!sec && !ser && !form) {
      const latest = L.slice(-10).reverse();
      view(`<h2>🎬 ${NAME}</h2>${L.some(x => x.q) ? VQ.html() : ""}${chips}
      ${fchips}
      <p class="mut"><a class="btn p s" href="${feedHref()}">▶ العرض المستمر (ريلز)</a>${adm() ? ' <a class="btn s" href="#/videos/studio">🎛 استوديو الموقع</a>' : ""}</p>
      ${latest.length ? `<h3>أحدث المقاطع</h3><div class="vshelf">${latest.map(card).join("")}</div>` : '<p class="note">لا مقاطع بعد؛ تُضاف تباعًا بإذن الله.</p>'}
      ${SECS.map(([k, n]) => { const it = L.filter(v => v.sec === k); return it.length ? `<h3><a href="#/videos?sec=${k}">${n}</a> <span class="mut">(${toAr(it.length)})</span></h3><div class="vshelf">${it.slice(-8).reverse().map(card).join("")}</div>` : ""; }).join("")}
      ${plists(L).length ? `<h3>📼 قوائم التشغيل</h3><div class="vplist">${plCards(L)}</div>` : ""}
      ${L.some(v => !v.ser) ? `<h3>🎞 فيديوهات منفردة <span class="mut">(${toAr(L.filter(v => !v.ser).length)})</span></h3><div class="vshelf">${L.filter(v => !v.ser).slice(-8).reverse().map(card).join("")}</div>` : ""}`);
      return;
    }
    // التصفح بالقسم/السلسلة؛ واختيار سلسلة يفتح صفحة قائمة التشغيل مرتبة من أول حلقة
    view(`<h2>🎬 ${NAME}</h2>${L.some(x => x.q) ? VQ.html() : ""}${chips}${fchips}
    ${sec && sers.length ? `<nav class="chips">${["", ...sers].map(sr => `<a class="chip${sr === ser ? " on" : ""}" href="#/videos?sec=${sec}${sr ? "&ser=" + encodeURIComponent(sr) : ""}">${sr ? esc(sr) : "كل السلاسل"}</a>`).join("")}</nav>` : ""}
    ${ser ? `<div class="card"><b>📼 ${esc(ser)}</b> <span class="mut">— قائمة تشغيل: ${toAr(out.length)} مقطعًا، مرتبة من أول حلقة</span><div class="row" style="margin-top:6px"><a class="btn p" href="${feedHref(sec, ser)}">▶ تشغيل الكل (عرض مستمر)</a></div></div>` : `<p class="mut"><a class="btn p s" href="${feedHref(sec, ser)}">▶ عرض مستمر من هنا</a> <a class="btn s vordbtn${ord === "new" ? " active" : ""}" href="#/videos?${new URLSearchParams(Object.assign({}, q, { ord: "new" }))}">الأحدث</a> <a class="btn s vordbtn${ord === "asc" ? " active" : ""}" href="#/videos?${new URLSearchParams(Object.assign({}, q, { ord: "asc" }))}">من أول حلقة</a></p>`}
    <div class="vgrid">${out.map(card).join("") || '<p class="note">لا مقاطع هنا بعد؛ تُضاف تباعًا بإذن الله.</p>'}</div>`);
  }
  // (٤) العرض المستمر العمودي (بروح شورتس): مقطع بملء الشاشة ينتقل للتالي تلقائيًّا عند انتهائه،
  // ويُخيَّر العضو بين إيقاف الانتقال التلقائي أو الإبقاء، ويُحفظ تفضيله على جهازه. بوابة الاعتماد وضوابط البنات مطبقة في all() قبل هذا.
  /* الميزة الاجتماعية خلف علم: window.SDSL_CONFIG.videoSocial أو localStorage vsocial=1 (للتجربة)، وتعمل عند وجود جداول الترحيل وحساب مسجَّل */
  const SOC = () => { try { return !!((window.SDSL_CONFIG && window.SDSL_CONFIG.videoSocial) || localStorage.getItem("vsocial") === "1"); } catch (e) { return false; } };
  const SBC = () => (typeof Auth !== "undefined" && Auth.user && Auth.sb) ? Auth : null;
  const BAD = /(كلب|حمار|قذر|لعن|ابن\s*ال|زبال|حقير|ملحد\s*ا|اخرس|تفو)/;
  const RX = { love: "❤️", like: "👍", dislike: "👎" };
  const rget = () => { try { return JSON.parse(localStorage.getItem("vreact") || "{}"); } catch (e) { return {}; } };
  async function savedView() {
    const L = await all(), SV = (() => { try { return JSON.parse(localStorage.getItem("vsave") || "[]"); } catch (e) { return []; } })();
    const A = SBC(); if (A && SOC()) { try { const { data } = await A.sb.from("video_saves").select("video_id").eq("user_id", A.user.id); (data || []).forEach(r => { if (!SV.includes(r.video_id)) SV.push(r.video_id); }); } catch (e) { } }
    const M = SV.map(b => L.find(x => x.bid === b)).filter(Boolean);
    view(`<h2><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M6 3h12v18l-6-4-6 4z"/></svg> محفوظاتي</h2>${M.length ? `<div class="vgrid">${M.map(v => `<a class="vcard" href="#/videos/feed/${esc(v.bid)}"><span class="vthumb">${v.th ? `<img loading="lazy" src="${esc(url(v.bid, v.th))}" alt="">` : ""}<i class="vplay">▶</i></span><span class="vcinf"><b>${esc(v.t || "")}</b></span></a>`).join("")}</div>` : '<p class="note">لا محفوظات بعد؛ اضغط <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M6 3h12v18l-6-4-6 4z"/></svg> على أي مقطع في المرئيات.</p>'}<p><a href="#/videos">← ${NAME}</a></p>`);
  }
  async function feedView(q, start) {
    let L = await all();
    if (q.sec) L = L.filter(v => v.sec === q.sec);
    if (q.ser) L = L.filter(v => v.ser === q.ser);
    L = q.ser ? L.slice().sort((a, b) => (a.ep || 0) - (b.ep || 0) || String(a.at || "").localeCompare(String(b.at || ""))) : L.slice().reverse();
    if (!L.length) { view(`<p class="note">لا مقاطع هنا بعد.</p><p><a href="#/videos">← ${NAME}</a></p>`); return; }
    /* اهتمامات المشاهد على جهازه فقط (بلا تتبع خارجي): إعجاب +٣، إتمام +١، تخطٍّ مبكر −١ لكل تصنيف؛ يرتَّب الجديد بحسب الدرجة ثم الحداثة */
    const INT = (() => { try { return JSON.parse(localStorage.getItem("vint") || "{}"); } catch (e) { return {}; } })(), bump = (sec, d) => { INT[sec] = Math.max(-6, Math.min(30, (INT[sec] || 0) + d)); try { localStorage.setItem("vint", JSON.stringify(INT)); } catch (e) { } };
    if (!q.sec && !q.ser && !start && Object.keys(INT).length) L = L.map((v, i) => [v, (INT[v.sec] || 0) - i * 0.15]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
    const FV = (() => { try { return JSON.parse(localStorage.getItem("vlike") || "[]"); } catch (e) { return []; } })(), SV = (() => { try { return JSON.parse(localStorage.getItem("vsave") || "[]"); } catch (e) { return []; } })();
    /* تدوير يومي منتقى من المعتمد فقط (v.ok) خلف المفتاح s.vrotate="studio" (للمدير في الاستوديو فقط): بذرة من تاريخ اليوم، تناوب بين التصنيفات، ولا يبدأ بفيديو بدأ به آخر ٧ أيام */
    if (!q.sec && !q.ser && !start && adm()) { try { const sw = typeof swx === "function" ? await swx() : {}; if (sw.vrotate === "studio") { const day = Math.floor(Date.now() / 864e5), A = L.filter(v => v.ok); let sd = day; const rnd = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296; const g = {}; A.forEach(v => (g[v.sec] = g[v.sec] || []).push(v)); Object.values(g).forEach(a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } }); const ks = Object.keys(g).sort((x, y) => ((x.length * 7 + day) % 11) - ((y.length * 7 + day) % 11)), out = []; for (let i = 0; out.length < A.length; i++) ks.forEach(k => { if (g[k][i]) out.push(g[k][i]); }); let H = []; try { H = JSON.parse(localStorage.getItem("vrot") || "[]"); } catch (e) { } const k0 = out.findIndex(v => !H.slice(-7).includes(v.bid + "/" + v.f)); if (k0 > 0) out.push(...out.splice(0, k0)); if (out[0]) { H.push(out[0].bid + "/" + out[0].f); try { localStorage.setItem("vrot", JSON.stringify(H.slice(-14))); } catch (e) { } } if (out.length) L = out; } } catch (e) { } }
    if (start) { const i = L.findIndex(v => v.bid === start); if (i > 0) L = L.slice(i).concat(L.slice(0, i)); }
    view(`<div class="vfeedwrap"><div class="vftools"><a class="vfback" href="#/videos${q.sec ? "?sec=" + q.sec : ""}" aria-label="رجوع">→</a><button class="vfmore" id="vfmore" aria-label="المزيد" aria-expanded="false">⋮</button></div><div class="vfmenu" id="vfmenu" hidden><a href="#/videos/saved"><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M6 3h12v18l-6-4-6 4z"/></svg> محفوظاتي</a><button id="vfauto"></button><button id="vfq"></button><button id="vfdl">⭳ تنزيل المقطع</button></div>
    <div class="vfeed" id="vfeed">${L.map((v, i) => `<section class="vfslide" data-i="${i}">${v.th ? `<img class="vfpost${v.aspect === "16:9" ? " wide" : ""}" src="${esc(thurl(v))}" alt="">` : ""}<video src="${esc(VQ.src(v))}#t=0.001" playsinline preload="${i < 2 ? "auto" : "none"}"${v.th ? ` poster="${esc(thurl(v))}"` : ""}${v.aspect === "16:9" ? ' class="wide"' : ""}></video><div class="vfplay">▶</div>
      <div class="vfrail"><button data-vf="like" class="${FV.includes(v.bid) ? "on" : ""}" aria-label="إعجاب">${RX[rget()[v.bid]] || "♥"}<i>إعجاب</i></button><button data-vf="cmt" aria-label="تعليق"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.7 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg><i>تعليق</i></button><button data-vf="save" class="${SV.includes(v.bid) ? "on" : ""}" aria-label="حفظ"><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M6 3h12v18l-6-4-6 4z"/></svg><i>حفظ</i></button><button data-vf="share" data-u="${esc(location.origin + "/#/videos/" + v.bid)}" data-t="${esc(v.t || "")}" aria-label="مشاركة">⤴<i>مشاركة</i></button></div><div class="vfsig"><img src="assets/logo-sdsl-128.png" alt="" width="18" height="18"><span>مكتبة الدعوة السلفية</span></div><div class="vfmeta"><b>${esc(v.t || "")}</b><span>${esc(secN(v.sec))}${v.ser ? " • " + esc(v.ser) : " • فيديو منفرد"}${v.ep ? " • حلقة " + toAr(v.ep) : ""}</span><span class="row"><a class="btn s" href="#/videos/${esc(v.bid)}">صفحة المقطع</a></span></div></section>`).join("")}</div></div>`);
    const feed = document.getElementById("vfeed"), slides = [...feed.children], vids = slides.map(x => x.querySelector("video")), autoBtn = document.getElementById("vfauto");
    let auto = localStorage.getItem("vfauto") !== "0";
    const paint = () => { autoBtn.textContent = auto ? "⏭ الانتقال التلقائي: يعمل" : "⏸ الانتقال التلقائي: متوقف"; };
    { const bk = document.querySelector(".vfback"); if (bk) bk.addEventListener("click", e => { if (history.length > 2) { e.preventDefault(); e.stopPropagation(); history.back(); setTimeout(() => { if (/videos\/feed/.test(location.pathname + location.hash)) { location.href = bk.getAttribute("href"); } window.__vfLeave && window.__vfLeave(); }, 500); } else setTimeout(() => window.__vfLeave && window.__vfLeave(), 50); }, true); }
    autoBtn.onclick = () => { auto = !auto; localStorage.setItem("vfauto", auto ? "1" : "0"); paint(); toast(auto ? "سيُنتقل إلى المقطع التالي تلقائيًّا." : "توقف الانتقال التلقائي؛ مرّر بنفسك."); };
    paint();
    const qb = document.getElementById("vfq"), qpaint = () => { const m = VQ.get(); qb.textContent = "📶 الجودة: " + (VQ.M.find(x => x[0] === m) || [])[1] + (m === "auto" ? " (" + ({ low: "منخفضة", med: "متوسطة", high: "عالية" })[VQ.auto()] + ")" : ""); };
    const qapply = () => { vids.forEach((vd, j) => { const v = L[j], ns = VQ.src(v); if (vd.getAttribute("src").split("#")[0] === ns) return; const t = vd.currentTime, pl = !vd.paused; vd.src = ns + "#t=0.001"; if (t > 0.3) vd.addEventListener("loadedmetadata", () => { try { vd.currentTime = t; } catch (e) { } if (pl) vd.play().catch(() => { }); }, { once: true }); else if (pl) vd.play().catch(() => { }); }); };
    qb.onclick = () => { const i = VQ.M.findIndex(x => x[0] === VQ.get()); VQ.set(VQ.M[(i + 1) % VQ.M.length][0]); qpaint(); qapply(); toast("جودة الفيديو: " + qb.textContent.replace("📶 الجودة: ", "")); };
    qpaint();
    vids.forEach(vd => { const po = vd.parentNode.querySelector(".vfpost"); if (po) vd.addEventListener("playing", () => setTimeout(() => po.classList.add("off"), 180)); });
    if (SOC() && typeof Auth !== "undefined" && Auth.sb) { Auth.sb.from("video_reaction_counts").select("video_id,kind,n").in("video_id", L.map(v => v.bid)).then(r => { const T = {}; (r.data || []).forEach(x => { if (x.kind !== "dislike") T[x.video_id] = (T[x.video_id] || 0) + x.n; }); feed.querySelectorAll(".vfslide").forEach(sl => { const n = T[L[+sl.dataset.i].bid]; const i = sl.querySelector('[data-vf=like] i'); if (i) i.textContent = n ? toAr(n) : "إعجاب"; }); }, () => { }); }
    let curI = 0;document.body.classList.add("vimm");try { const de = document.documentElement; if (!document.fullscreenElement && de.requestFullscreen) de.requestFullscreen({ navigationUI: "hide" }).catch(() => { }); } catch (e) { }document.querySelectorAll("body > .vfeedwrap").forEach(x => x.remove());{const w0 = document.querySelector(".vfeedwrap"); if (w0) document.body.appendChild(w0);}
    const mb = document.getElementById("vfmore"), mn = document.getElementById("vfmenu"); mb.onclick = e => { e.stopPropagation(); mn.hidden = !mn.hidden; mb.setAttribute("aria-expanded", String(!mn.hidden)); };
    document.addEventListener("click", e => { if (!mn.hidden && !e.target.closest("#vfmenu,#vfmore")) mn.hidden = true; });
    document.getElementById("vfdl").onclick = () => { mn.hidden = true; const v = L[curI]; if (!v) return; toast("جارٍ تجهيز التنزيل…"); fetch(url(v.bid, v.f)).then(r => r.ok ? r.blob() : Promise.reject()).then(bl => { const a = document.createElement("a"); a.href = URL.createObjectURL(bl); a.download = v.f || "video.mp4"; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }).catch(() => toast("تعذّر التنزيل؛ افتح صفحة المقطع.")); };
    const mark = (vd, j) => { slides[j].classList.toggle("paused", vd.paused && !vd.ended); };
    vids.forEach((vd, j) => { vd.addEventListener("play", () => mark(vd, j)); vd.addEventListener("pause", () => mark(vd, j)); });
    /* آي‌أو‌إس يمنع التشغيل التلقائي بصوت: نجرب بصوت، فإن رُفض فمكتومًا مع زر «اضغط للصوت»، وإلا تظهر ▶ ويكفي لمسة */
    const tryPlay = vd => vd.play().catch(() => { vd.muted = true; vd.play().then(() => { const sl = vd.closest(".vfslide"); if (!sl.querySelector(".vfmute")) { const m = document.createElement("button"); m.className = "vfmute"; m.textContent = "🔇 اضغط للصوت"; m.onclick = e => { e.stopPropagation(); vd.muted = false; m.remove(); }; sl.appendChild(m); } }).catch(() => { }); });
    slides.forEach((sl, j) => sl.addEventListener("click", e => { if (e.target.closest("button,a,.vfrail,.vfmeta,.vfsheet")) return; const vd = vids[j]; if (vd.paused) { vd.muted = false; const m = sl.querySelector(".vfmute"); if (m) m.remove(); vd.play().catch(() => { }); } else vd.pause(); }));
    const playAt = i => { curI = i; vids.forEach((vd, j) => { if (j === i) tryPlay(vd); else { vd.pause(); } }); };
    const io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting && en.intersectionRatio >= 0.6) playAt(+en.target.dataset.i); }), { root: feed, threshold: [0.6] });
    slides.forEach(x => io.observe(x));
    vids.forEach((vd, i) => { vd.onended = () => { if (auto && slides[i + 1]) slides[i + 1].scrollIntoView({ behavior: "smooth" }); }; });
    feed.addEventListener("click", e => { const b = e.target.closest("[data-vf]"); if (!b) return; const sl = b.closest(".vfslide"), v = L[+sl.dataset.i], k = b.dataset.vf;
      if (k === "like") { const sl2 = b.closest(".vfslide"); const old = sl2.querySelector(".vfbub"); if (old) { old.remove(); return; }
        const bub = document.createElement("div"); bub.className = "vfbub"; bub.style.top = (b.offsetTop) + "px"; bub.innerHTML = Object.keys(RX).map(x => `<button data-r="${x}" aria-label="${x}">${RX[x]}</button>`).join("");
        b.parentNode.appendChild(bub); bub.style.top = b.offsetTop + "px";
        bub.onclick = ev => { ev.stopPropagation(); const r = ev.target.closest("[data-r]"); if (!r) return; const kind = r.dataset.r, R = rget(), prev = R[v.bid]; bub.remove();
          if (prev === kind) { delete R[v.bid]; } else { R[v.bid] = kind; bump(v.sec, kind === "dislike" ? -3 : 3); }
          try { localStorage.setItem("vreact", JSON.stringify(R)); } catch (e) { }
          const li = FV.indexOf(v.bid); if (R[v.bid] && R[v.bid] !== "dislike") { if (li < 0) FV.push(v.bid); } else if (li >= 0) FV.splice(li, 1); localStorage.setItem("vlike", JSON.stringify(FV));
          b.classList.toggle("on", !!R[v.bid] && R[v.bid] !== "dislike"); b.firstChild.nodeValue = R[v.bid] ? RX[R[v.bid]] : "♥";
          const A = SBC(); if (A && SOC()) { (R[v.bid] ? A.sb.from("video_reactions").upsert({ video_id: v.bid, user_id: A.user.id, kind: R[v.bid] }) : A.sb.from("video_reactions").delete().eq("video_id", v.bid).eq("user_id", A.user.id)).then(() => { }, () => { }); } };
        setTimeout(() => { const f = () => bub.remove(); document.addEventListener("click", f, { once: true }); }, 0); }
      else if (k === "save") { const on = !SV.includes(v.bid); if (on) SV.push(v.bid); else SV.splice(SV.indexOf(v.bid), 1); localStorage.setItem("vsave", JSON.stringify(SV)); b.classList.toggle("on", on); toast(on ? "حُفظ في محفوظاتي (المرئيات)." : "أُزيل من المحفوظات."); const A = SBC(); if (A && SOC()) { (on ? A.sb.from("video_saves").upsert({ video_id: v.bid, user_id: A.user.id }) : A.sb.from("video_saves").delete().eq("video_id", v.bid).eq("user_id", A.user.id)).then(() => { }, () => { }); } }
      else if (k === "cmt") { const A = SBC(); if (!SOC()) { toast("التعليقات لم تُفعَّل بعد."); return; } if (!A) { toast("سجّل الدخول لقراءة التعليقات وكتابتها."); return; }
        document.querySelectorAll(".vfsheet").forEach(x => x.remove());
        const sh = document.createElement("div"); sh.className = "vfsheet"; sh.innerHTML = '<div class="h"><b>التعليقات</b><button class="btn s" data-x>✕</button></div><div class="l">…</div><form><input maxlength="500" placeholder="اكتب تعليقًا مهذبًا" aria-label="تعليق"><button class="btn s">نشر</button></form>'; document.body.appendChild(sh);
        const lst = sh.querySelector(".l"); sh.querySelector("[data-x]").onclick = () => sh.remove();
        const load = async () => { try { const { data, error } = await A.sb.from("video_comments").select("id,body,user_id").eq("video_id", v.bid).eq("status", "visible").order("created_at", { ascending: false }).limit(50); if (error) throw error; lst.innerHTML = (data || []).map(c => `<div class="c"><span>${esc(c.body)}</span><button class="btn s" data-rep="${esc(c.id)}" aria-label="إبلاغ">⚑</button></div>`).join("") || '<p class="note">لا تعليقات بعد.</p>'; } catch (e) { lst.innerHTML = '<p class="note">التعليقات غير متاحة لهذا الحساب أو لم تُهيَّأ بعد.</p>'; } };
        load(); lst.onclick = async e => { const r = e.target.closest("[data-rep]"); if (!r) return; try { await A.sb.from("video_reports").insert({ comment_id: r.dataset.rep, user_id: A.user.id }); toast("وصل البلاغ إلى المشرفين."); r.remove(); } catch (x) { toast("تعذّر الإبلاغ."); } };
        sh.querySelector("form").onsubmit = async e => { e.preventDefault(); const inp = sh.querySelector("input"), t = inp.value.trim(); if (!t) return; if (BAD.test(t)) { toast("التعليق يحوي ألفاظًا غير لائقة؛ هذّبه ثم انشر."); return; } try { const { error } = await A.sb.from("video_comments").insert({ video_id: v.bid, user_id: A.user.id, body: t }); if (error) throw error; inp.value = ""; load(); } catch (x) { toast("تعذّر النشر."); } }; }
      else if (k === "share") { const u = b.dataset.u, t = b.dataset.t || "مقطع من مكتبة الدعوة"; if (navigator.share) navigator.share({ title: t, url: u }).catch(() => { }); else if (navigator.clipboard) navigator.clipboard.writeText(u).then(() => toast("نُسخ رابط المقطع.")); }
      else if (k === "dl") { toast("جارٍ تجهيز التنزيل…"); fetch(b.dataset.u).then(r => r.ok ? r.blob() : Promise.reject()).then(bl => { const a = document.createElement("a"); a.href = URL.createObjectURL(bl); a.download = b.dataset.n || "video.mp4"; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }).catch(() => toast("تعذر التنزيل الآن؛ استعمل المشاركة.")); } });
    const tm = new Map(); vids.forEach((vd, i) => { vd.addEventListener("play", () => tm.set(i, Date.now())); vd.addEventListener("pause", () => { const t0 = tm.get(i); if (t0 && !vd.ended) { const sp = (Date.now() - t0) / 1000, dur = vd.duration || 0; if (dur && sp < Math.min(4, dur * 0.2)) bump(L[i].sec, -1); } tm.delete(i); }); vd.addEventListener("ended", () => bump(L[i].sec, 1)); });
    playAt(0);
  }
  // ===== الاستوديو: طبقات مزامَنة مع مواصفة قالب الموشن (studio.py) الموثقة من كوده — لا خانة لما لا يدعمه القالب =====
  // الحدود المصرَّح بها من خط الموشن: الانتقال تلاشٍ واحد فقط (بالثواني)، لا نبرات ولا إيقاعات، الخلفية «حسب المعنى» تبديل ثابت، وبلا حصة صوت يخرج المقطع صامتًا بحالة needs_audio.
  const LAYERS = [
    ["voice", "الصوت", [["Sadaltager", "Sadaltager — الرئيسي والطلائع"], ["Leda", "Leda"], ["Despina", "Despina — مبين الأطفال"]]],
    ["tts_mode", "نمط التوليد الصوتي", [["scene", "طلب واحد لكل مشهد (الافتراضي)"], ["line", "سطرًا سطرًا"]]],
    ["sfx", "المؤثر الصوتي (ورق خفيف عند الجمل — بلا موسيقى إطلاقًا)", [["true", "تشغيل"], ["false", "إيقاف"]]],
    ["transition", "الانتقال بين المشاهد (تلاشٍ فقط حاليًا، بالثواني)", [["0.35", "٠٫٣٥ (الافتراضي)"], ["0.25", "٠٫٢٥"], ["0.5", "٠٫٥"], ["0.8", "٠٫٨"]]],
    ["sizes", "المقاسات (من المواصفة نفسها)", [["both", "عمودي ٩:١٦ + أفقي ١٦:٩ (الافتراضي)"], ["9:16", "عمودي ٩:١٦ فقط"], ["16:9", "أفقي ١٦:٩ فقط"], ["1:1", "مربع ١:١ فقط"], ["all", "المقاسات الثلاثة"]]],
    ["theme", "السمة", [["reel", "reel"], ["kids", "kids"], ["classic", "classic"], ["midnight", "midnight"], ["paper", "paper"], ["bold", "bold"], ["minimal", "minimal"]]],
    ["brand", "العلامة", [["dawah", "dawah — الموقع"], ["mubeen", "mubeen"], ["reel", "reel — بلا تذييل"], ["gift", "gift — بلا شعار"]]],
    ["bg", "الخلفية", [["auto", "تلقائي حسب موضع المشهد (الافتراضي)"], ["shelf", "رف الكتب"], ["hill", "التلة"], ["reader", "القارئ"]]],
    ["char", "الشخصية (للطلائع فقط؛ الصحابيات والكتب بلا شخصية — راوية فقط)", [["girl1", "فتاة ١"], ["girl2", "فتاة ٢"], ["girl3", "فتاة ٣"]]],
    ["charpose", "وضعية الشخصية", [["stand", "وقوف"], ["point", "إشارة"], ["joy", "ابتهاج"]]]];
  // معرض القوالب (توجيه المالك 63161526 + engine_spec v5 template_catalog): رقم واسم ومصغّرة ومعاينة لكل قالب؛ T01–T06 معاينتها لقطة ثابتة مؤقتة تُستبدل بالاسم نفسه
  const TPLCAT = [
    ["T01", "faida", "فائدة من كتاب", ""], ["T02", "ayah", "آية", ""], ["T03", "hadith", "حديث", ""],
    ["T04", "maqula", "مقولة لعالم", ""], ["T05", "tanbih", "تنبيه ومخطط", ""], ["T06", "audiobook", "غلاف كتاب صوتي", ""],
    ["T07", "scenes", "شرح متعدد المشاهد", ""],
    ["T08a", "majlis", "مجلس كتاب · كريمي", "cream"], ["T08b", "majlis", "مجلس كتاب · كحلي", "night"],
    ["T08c", "majlis", "مجلس كتاب · أخضر", "sage"], ["T08d", "majlis", "مجلس كتاب · رملي", "sand"]];
  const TPLSLUG = n => { const tp = TPLCAT.find(x => x[0] === n); return tp ? tp[1] + (tp[3] ? "_" + tp[3] : "") : n; };
  const TPLIMG = n => "assets/tpl/thumb_" + n + "_" + TPLSLUG(n) + ".png", TPLVID = n => "assets/tpl/preview_" + n + "_" + TPLSLUG(n) + ".mp4";
  const SIZES = { both: ["1080x1920", "1920x1080"], "9:16": ["1080x1920"], "16:9": ["1920x1080"], "1:1": ["1080x1080"], all: ["1080x1920", "1080x1080", "1920x1080"] };
  const ORDSTAT = { queued: "قيد الانتظار", rendering: "قيد التصيير", needs_audio: "بانتظار حصة الصوت (سيخرج صامتًا)", done: "اكتمل التصيير", failed: "تعذّر" };
  let QB = null;
  const qbank = async () => QB || (QB = await getj("data/video/quotes-bank.json", { items: [] }));
  const STTABS = [["make", "🎬 الإنتاج (المعالج)"], ["gallery", "🗂 معرض القوالب"], ["modern", "✨ المحرر والمعاينة"], ["books", "فيديوهات الكتب"], ["tala", "مقاطع الطلائع"], ["motion", "القبسات والريل"], ["approve", "الاعتماد والنشر"]];
  // ===== القوالب الحديثة (طلب المدير ٥ ديسمبر ٢٠٢٦): motionkit.js — معاينة حية هي التصيير نفسه، وأوامر إلى data/motion/ لخط motion-studio.yml =====
  /* أصوات الاستوديو المعتمدة للمحرك (المالك 62769276): المصدر الوحيد هنا، يستعمله محرر القوالب ومعالج الإنتاج معًا */
  const MKVOICES = [["gemini:Iapetus", "Iapetus — صافٍ"], ["gemini:Sadaltager", "Sadaltager — عارف"], ["gemini:Despina", "Despina — ناعم (للطلائع)"], ["none", "بلا راوٍ (تعليق ومؤثرات فقط)"]];
  const MKST = { queued: "بانتظار التصيير", rendering: "قيد التصيير", draft: "مسودة جاهزة للمراجعة", done: "اكتمل — في «الاعتماد والنشر»", needs_audio: "خرج بلا راوٍ (حصة الصوت)", failed: "تعذّر" };
  const mkSend = async o => { if (!GH.on) throw new Error("يحتاج مفتاح الإدارة المباشرة.");
    const id = "mk" + Date.now().toString(36), at = new Date().toISOString(); Object.assign(o, { id, at, by: (typeof who === "function" ? who() : {}).role || "" });
    await GH.put("data/motion/orders/" + id + ".json", JSON.stringify(o, null, 1), "استوديو الموقع: " + (o.title || id).slice(0, 60));
    await GH.editJSON("data/motion/_orders.json", q => { q = q && q.items ? q : { items: [] }; q.items.push({ id, at, by: o.by, st: "queued", title: o.title || "" }); return q; }, "استوديو الموقع: قيد أمر " + id);
    return id; };
  // مشاهد «~ صوت كتاب صفحة»: نص الصفحة المتزامن ومدتها من بيان الكتاب الصوتي (data/audio/<id>.json) — للمعاينة، والخط يفعل مثله عند التصيير
  const AUM = {};
  const withAudio = (sc, again) => { const need = [...new Set(sc.filter(s => s.audio && !AUM[s.audio.b]).map(s => s.audio.b))];
    need.forEach(b => { AUM[b] = getj("data/audio/" + b + ".json", {}).then(m => { AUM[b] = m || {}; again && again(); }); });
    sc.forEach(s => { const m = s.audio && AUM[s.audio.b]; const pg = m && m.pages && m.pages[String(s.audio.p)]; if (pg && pg.d) { s.sents = (pg.s || []).map(x => [x[0] / 1000, x[1]]); s.lead = 0.4; s.dur = s.dur || Math.ceil(pg.d + .8); if (!s.items.length) s.items = [s.sents.map(x => x[1]).join(" ")]; } });
    return sc; };
  /* محرر المشاهد المرئي (العامل البشري في الإنتاج، ٦ ديسمبر): كل مشهد بطاقة تُحرَّر حقولها، وتُرتب وتُنسخ وتُحذف، مع شريط زمني
     يقفز بالمعاينة إلى المشهد، وعدّاد كلمات الراوي مقابل المدة، وتراجع وإعادة، وحفظ تلقائي للمسودة، وخطة المقطع جدولًا.
     النص المرمَّز يبقى المصدر الواحد: المحرر يقرؤه (parse) ويكتبه (toText)، فيصلح التحرير بالطريقتين. */
  function mkSceneEd(el, f, M, preview, getPL) {
    const box = el.querySelector("#mkse"), ta = f.elements.script, tl = el.querySelector("#mktl"); if (!box) return {};
    const TONE = [["", "تلقائية"], ["dark", "داكن"], ["light", "فاتح"], ["brand", "لوني"]], TRN = [["", "تلقائي"], ["slide", "انزلاق"], ["zoom", "تكبير"], ["wipe", "دائرة"], ["blur", "ضباب"], ["rise", "صعود"]];
    const ar = n => String(n).replace(/\d/g, d => "٠١٢٣٤٥٦٧٨٩"[d]), sec = x => ar((Math.round(x * 10) / 10).toFixed(1)).replace(".", "٫");
    const wc = s => String(s || "").trim().split(/\s+/).filter(Boolean).length;
    const o = (L, v) => L.map(([k, n]) => `<option value="${k}"${k === (v || "") ? " selected" : ""}>${n}</option>`).join("");
    let SC = [], hist = [], hi = -1, mode = ""; const OPEN = new Set([0]);
    try { mode = localStorage.getItem("mk_edmode") || "cards"; } catch (e) { mode = "cards"; }
    const push = () => { const v = ta.value; if (hist[hi] === v) return; hist = hist.slice(0, hi + 1); hist.push(v); if (hist.length > 80) hist.shift(); hi = hist.length - 1; };
    const save = () => { try { localStorage.setItem("mk_autosave", JSON.stringify({ at: Date.now(), title: f.elements.title.value, style: f.elements.style.value, skin: f.elements.skin.value, script: ta.value })); } catch (e) { } };
    let tm = 0; const commit = (rerender) => { ta.value = M.toText(SC); push(); save(); clearTimeout(tm); tm = setTimeout(() => { preview(); timeline(); if (rerender) render(); else meters(); }, 450); };
    const t0s = () => { let t = 0; return SC.map(s => { const a = t; t += M.durOf(s); return a; }); };
    function timeline() { if (!tl) return; const T = SC.reduce((a, s) => a + M.durOf(s), 0) || 1, st = t0s();
      tl.innerHTML = SC.map((s, i) => { const tone = s.tone || (M.KINDS[s.kind] || {}).tone || "light"; return `<button type="button" class="mktlb ${tone}" style="flex:${M.durOf(s)}" data-mse="go" data-i="${i}" title="${ar(i + 1)}. ${(M.KINDS[s.kind] || {}).n || ""} • ${sec(M.durOf(s))}ث"><b>${ar(i + 1)}</b><span>${(M.KINDS[s.kind] || {}).n || ""}</span></button>`; }).join("") + `<span class="mktlt">${sec(T)}ث</span>`; }
    function meters() { box.querySelectorAll(".mkse-c").forEach((c, i) => { const s = SC[i]; if (!s) return; const w = wc(s.say), need = w ? w / 2.35 + 1.1 : 0, d = M.durOf(s), m = c.querySelector(".mkse-m");
      if (m) { m.textContent = w ? `${ar(w)} كلمة ≈ ${sec(need)}ث للنطق • مدة المشهد ${sec(d)}ث` : `بلا راوٍ • مدة المشهد ${sec(d)}ث`; m.classList.toggle("bad", !!(s.dur && need > s.dur + .3)); } }); }
    function card(s, i) { const K = M.KINDS[s.kind] || {};
      return `<details class="mkse-c" data-i="${i}"${OPEN.has(i) ? " open" : ""}><summary class="mkse-h"><b class="mkse-n">${ar(i + 1)}</b><span class="mkse-s"><b>${esc(K.n || s.kind)}</b> ${esc(s.h || "")}<small class="mut"> • ${sec(M.durOf(s))}ث</small></span>
        <span class="mkse-b"><button type="button" data-mse="go" data-i="${i}" title="معاينة من هذا المشهد" aria-label="معاينة من المشهد ${ar(i + 1)}">▶</button><button type="button" data-mse="up" data-i="${i}" title="تقديم" aria-label="تقديم المشهد"${i ? "" : " disabled"}>▲</button><button type="button" data-mse="dn" data-i="${i}" title="تأخير" aria-label="تأخير المشهد"${i < SC.length - 1 ? "" : " disabled"}>▼</button><button type="button" data-mse="dup" data-i="${i}" title="نسخ المشهد" aria-label="نسخ المشهد">⧉</button><button type="button" data-mse="del" data-i="${i}" title="حذف المشهد" aria-label="حذف المشهد">✕</button></span></summary>
        <label>نوع المشهد<select data-f="kind">${Object.entries(M.KINDS).map(([k, v]) => `<option value="${k}"${k === s.kind ? " selected" : ""}>${v.n}</option>`).join("")}</select></label>
        <p class="mut mkse-hl">${K.help || ""}</p>
        <div class="mkse-g"><label class="w2">العنوان<input data-f="h" value="${esc(s.h || "")}"></label>
        <label>النغمة<select data-f="tone">${o(TONE, s.tone)}</select></label><label>الانتقال<select data-f="tr">${o(TRN, s.tr)}</select></label>
        <label>المدة (ث)<input data-f="dur" type="number" min="1.2" max="600" step="0.1" value="${s.dur || ""}" placeholder="${sec(M.durOf(Object.assign({}, s, { dur: 0 })))} تلقائيًّا"></label><label>أيقونة<input data-f="icon" value="${esc(s.icon || "")}" placeholder="book-open" dir="ltr"></label></div>
        <label>كلام الراوي<textarea data-f="say" rows="2">${esc(s.say || "")}</textarea></label><p class="mut mkse-m"></p>
        <label>العناصر (سطر لكل عنصر؛ «أ | ب» أو «أ → ب»)<textarea data-f="items" rows="${Math.min(6, Math.max(2, (s.items || []).length + 1))}">${esc((s.items || []).join("\n"))}</textarea></label>
        <div class="mkse-g"><label class="w2">القيمة (=)<input data-f="value" value="${esc(s.value || "")}"></label><label class="w2">العزو أو التسمية (!)<input data-f="sub" value="${esc(s.sub || "")}"></label></div></details>`; }
    function render() { SC = M.parse(ta.value); box.innerHTML = SC.map(card).join("") + `<div class="mkse-add"><select aria-label="نوع المشهد الجديد">${Object.entries(M.KINDS).map(([k, v]) => `<option value="${k}">${v.n}</option>`).join("")}</select><button type="button" class="btn s" data-mse="add">＋ إضافة مشهد</button></div>`; meters(); timeline(); }
    box.addEventListener("toggle", e => { const c = e.target.closest && e.target.closest(".mkse-c"); if (c) c.open ? OPEN.add(+c.dataset.i) : OPEN.delete(+c.dataset.i); }, true);
    box.addEventListener("input", e => { const c = e.target.closest(".mkse-c"), k = e.target.dataset.f; if (!c || !k) return; const s = SC[+c.dataset.i]; let v = e.target.value;
      if (k === "items") s.items = v.split("\n").map(x => x.trim()).filter(Boolean); else if (k === "dur") s.dur = +v || undefined; else s[k] = v || undefined;
      commit(k === "kind"); });
    el.addEventListener("click", e => { const b = e.target.closest("[data-mse]"); if (!b) return; if (b.closest("summary")) e.preventDefault(); const a = b.dataset.mse, i = +b.dataset.i;
      if (a === "go") { if (b.closest(".mktl")) { const c = box.querySelector(`.mkse-c[data-i="${i}"]`); if (c && mode === "cards") { c.open = true; c.scrollIntoView({ block: "nearest", behavior: "smooth" }); } } const PL = getPL(); if (PL && PL.goto) { PL.goto(t0s()[i] + .02); (el.querySelector("#mkprev") || {}).scrollIntoView && el.querySelector("#mkprev").scrollIntoView({ block: "nearest", behavior: "smooth" }); } return; }
      if (a === "up" && i > 0) { [SC[i - 1], SC[i]] = [SC[i], SC[i - 1]]; OPEN.clear(); OPEN.add(i - 1); }
      else if (a === "dn" && i < SC.length - 1) { [SC[i + 1], SC[i]] = [SC[i], SC[i + 1]]; OPEN.clear(); OPEN.add(i + 1); }
      else if (a === "dup") { SC.splice(i + 1, 0, JSON.parse(JSON.stringify(SC[i]))); OPEN.clear(); OPEN.add(i + 1); }
      else if (a === "del") { if (!confirm("حذف المشهد " + ar(i + 1) + "؟")) return; SC.splice(i, 1); OPEN.clear(); }
      else if (a === "add") { const k = b.previousElementSibling.value; SC.push({ kind: k, h: "", items: [], say: "" }); OPEN.clear(); OPEN.add(SC.length - 1); }
      else if (a === "undo" || a === "redo") { const j = hi + (a === "undo" ? -1 : 1); if (j < 0 || j >= hist.length) return; hi = j; ta.value = hist[j]; save(); render(); preview(); return; }
      else if (a === "plan") { plan(); return; }
      else if (a === "mode") { setMode(b.dataset.m); return; }
      else if (a === "restore") { try { const d = JSON.parse(localStorage.getItem("mk_autosave")); ta.value = d.script; if (d.title) f.elements.title.value = d.title; if (d.style) f.elements.style.value = d.style; if (d.skin) f.elements.skin.value = d.skin; push(); render(); preview(); b.closest(".mkrest").remove(); toast("استُعيدت المسودة المحفوظة."); } catch (x) { } return; }
      else return;
      commit(true); });
    // خطة المقطع (إلزامية قبل التصيير في دليل الإخراج): رقم المشهد، المدة، كلام الراوي، ووصف المشهد
    function plan() { const st = t0s(), T = SC.reduce((a, s) => a + M.durOf(s), 0);
      const rows = SC.map((s, i) => [ar(i + 1), sec(M.durOf(s)), s.say || "—", ((M.KINDS[s.kind] || {}).n || s.kind) + (s.tone ? " {" + ({ dark: "داكن", light: "فاتح", brand: "لوني" }[s.tone]) + "}" : "") + (s.h ? ": " + s.h : "") + ((s.items || []).length ? " — " + s.items.join("، ") : "") + (s.sub ? " • " + s.sub : "")]);
      const txt = "| # | المدة (ث) | كلام الراوي | المشهد |\n|---|---|---|---|\n" + rows.map(r => "| " + r.map(x => String(x).replace(/\|/g, "/")).join(" | ") + " |").join("\n") + `\n\nالمجموع: ${sec(T)}ث • ${ar(SC.reduce((a, s) => a + wc(s.say), 0))} كلمة`;
      openSheet("📋 خطة المقطع", `<p class="mut">راجعها قبل الإصدار: مجموع المدد ${sec(T)} ثانية، وكلمات كل مشهد نحو ٢٫٣ × مدته.</p><div style="overflow:auto"><table class="tbl"><thead><tr><th>#</th><th>المدة (ث)</th><th>كلام الراوي</th><th>المشهد</th></tr></thead><tbody>${rows.map((r, i) => `<tr><td>${r[0]}</td><td>${r[1]}<br><small class="mut">من ${sec(st[i])}</small></td><td>${esc(r[2])}</td><td>${esc(r[3])}</td></tr>`).join("")}</tbody></table></div><button type="button" class="btn p" id="mkplancp" style="width:100%;margin-top:10px">نسخ الخطة (Markdown)</button>`);
      const cp = document.getElementById("mkplancp"); if (cp) cp.onclick = () => { (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => toast("نُسخت الخطة."), () => toast("تعذر النسخ")); }; }
    function setMode(m) { mode = m; try { localStorage.setItem("mk_edmode", m); } catch (e) { }
      el.querySelectorAll("[data-mse=mode]").forEach(x => x.setAttribute("aria-pressed", String(x.dataset.m === m)));
      box.hidden = m !== "cards"; ta.hidden = m === "cards"; if (m === "cards") render(); }
    ta.addEventListener("input", () => { push(); save(); clearTimeout(tm); tm = setTimeout(timeline, 600); });
    // مسودة محفوظة من جلسة سابقة
    try { const d = JSON.parse(localStorage.getItem("mk_autosave") || "null"); if (d && d.script && d.script !== ta.value && Date.now() - d.at < 14 * 864e5) box.insertAdjacentHTML("beforebegin", `<p class="note mkrest">لديك مسودة محفوظة تلقائيًّا (${new Date(d.at).toLocaleString("ar-EG")})${d.title ? ": «" + esc(d.title) + "»" : ""}. <button type="button" class="btn s" data-mse="restore">استعادتها</button></p>`); } catch (e) { }
    push(); setMode(mode); timeline();
    return { refresh: () => { push(); if (mode === "cards") render(); else timeline(); } };
  }
  async function modernView(head) {
    head = head.replace('</nav>', '</nav><p class="mut"><a class="btn s" href="#/videos/studio?st=make">‹ ابدأ من المعالج (محتوى ← قالب ← صوت ← إصدار)</a></p>');
    view(head + '<div id="mkx" class="mut">جارٍ تحميل محرك القوالب…</div>');
    try { if (typeof MOTION === "undefined") await (window.__mkLoad = window.__mkLoad || loadScript("motionkit.js")); } catch (e) { document.getElementById("mkx").textContent = "تعذر تحميل motionkit.js"; return; }
    const M = MOTION, el = document.getElementById("mkx"); if (!el) return; el.className = "";
    const Q = (await getj("data/motion/_orders.json", { items: [] })).items || [];
    const rows = await Promise.all(Q.slice(-25).reverse().map(async o => { const s2 = await getj("data/motion/orders/" + o.id + ".status.json", null), stt = (s2 && s2.status) || o.st || "queued";
      return `<div class="mgrow"><span class="mgt"><b>${esc(o.title || o.id)}</b><br><span class="mut">${new Date(o.at).toLocaleString("ar-EG")} • ${esc(o.by || "")} • ${MKST[stt] || esc(stt)}${s2 && s2.note ? " • " + esc(s2.note) : ""}</span></span><span class="row">${stt === "draft" || stt === "failed" || stt === "done" || stt === "needs_audio" ? `<button type="button" class="btn s" data-mk="load" data-id="${esc(o.id)}">${stt === "draft" ? "افتح المسودة" : "افتح في المحرر"}</button>` : ""}${stt === "done" || stt === "needs_audio" ? '<a class="btn s" href="#/videos/studio?st=approve">الاعتماد</a>' : ""}</span></div>`; }));
    const opt = (a, sel) => a.map(([v, n]) => `<option value="${v}"${v === sel ? " selected" : ""}>${n}</option>`).join("");
    el.innerHTML = `<style>.mkgal{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px}.mkgal figure{margin:0;cursor:pointer;border:2px solid transparent;border-radius:14px;padding:6px;background:var(--cd,#fff)}.mkgal figure.on{border-color:var(--ac,#0f3d33)}.mkgal figcaption{font-size:.8rem;margin-top:6px}.mkgal figcaption b{display:block}.mked{display:grid;grid-template-columns:minmax(0,1fr) 330px;gap:14px;align-items:start}@media(max-width:820px){.mked{grid-template-columns:1fr}}.mked textarea{width:100%;font-family:inherit;line-height:1.7;direction:rtl}.mkchk p{margin:4px 0}.mkhelp code{background:rgba(127,127,127,.12);padding:0 4px;border-radius:4px}</style>
    <p class="mut">قوالب موشن جرافيك حديثة مبنية على أفكار الإعلانات الرائجة (خطاف ← مشكلة ← «الحـــل» ← أرقام ← خطوات ← دعوة)، بخطوط عربية وحركة لكل كلمة وتعليق متزامن ومؤثرات هوائية بلا موسيقى. <b>المعاينة هنا هي التصيير نفسه</b>: ما تراه يخرج حرفيًّا في الفيديو بصوت الراوي. الدليل: <code>docs/motion-studio.md</code>.</p>
    <h3>١) اختر قالبًا</h3><div class="mkgal">${M.TEMPLATES.map(t => `<figure data-mk="tpl" data-id="${t.id}" title="${esc(t.d)}"><div class="mkth" data-id="${t.id}"></div><figcaption><b>${t.id} • ${esc(t.n)}</b><span class="mut">${esc(M.STYLES[t.style].n)} • ${t.aspect}</span></figcaption></figure>`).join("")}</div>
    <form data-form="mkorder"><h3>٢) حرّر النص وراجع المعاينة</h3><div class="mked"><div>
      <div class="row"><div style="flex:2"><label>عنوان المقطع</label><input name="title" required></div><div><label>الأسلوب البصري</label><select name="skin">${opt(Object.entries(M.SKINS).map(([k, v]) => [k, v.n]), "modern")}</select></div><div><label>النمط اللوني</label><select name="style">${opt(Object.entries(M.STYLES).map(([k, v]) => [k, v.n]), "azraq")}</select></div><div><label>الأرقام</label><select name="digits">${opt([["ar", "عربية ١٢٣"], ["en", "123"]], "ar")}</select></div></div>
      <div class="row mkedbar"><span class="seg" role="group" aria-label="طريقة التحرير"><button type="button" data-mse="mode" data-m="cards" aria-pressed="false">🧩 محرر المشاهد</button><button type="button" data-mse="mode" data-m="text" aria-pressed="false">✍️ النص المرمَّز</button></span><span class="row" style="gap:4px"><button type="button" class="btn s" data-mse="undo" title="تراجع">↶</button><button type="button" class="btn s" data-mse="redo" title="إعادة">↷</button><button type="button" class="btn s" data-mse="plan">📋 خطة المقطع</button></span></div>
      <div id="mktl" class="mktl" aria-label="الشريط الزمني للمشاهد"></div>
      <div id="mkse" class="mkse"></div><textarea name="script" rows="18" spellcheck="false" aria-label="النص بالترميز (مشهد لكل سطر @)"></textarea>
      <div class="row"><select name="qpick" style="flex:1"><option value="">＋ إدراج قبس موثّق من البنك…</option></select><button type="button" class="btn s" data-mk="prev">⟳ معاينة</button></div>
      <details class="mkhelp"><summary>دليل الترميز وأنواع المشاهد</summary><p class="mut"><code>@نوع العنوان {داكن|فاتح|لوني 4 book-open}</code> ثم <code>&gt; كلام الراوي</code>، <code>- عنصر</code> (أو <code>- أيقونة | تسمية</code>، <code>- أ → ب</code>)، <code>= رقم أو قيمة</code>، <code>! تسمية أو عزو</code>. الانتقال: انزلاق|تكبير|دائرة|ضباب|صعود.</p>
        <div class="mglist">${Object.values(M.KINDS).map(k => `<div class="mgrow"><span class="mgt"><b>@${k.ar[0]}</b> <span class="mut">${esc(k.help)}</span></span></div>`).join("")}</div></details>
      <div id="mkchk" class="mkchk" role="status"></div></div>
      <div><div id="mkprev"></div><p class="mut" id="mkdur"></p></div></div>
      <h3>٣) الإخراج</h3><div class="card"><div class="row">
        <div><label>المقاسات</label><span class="row">${["9:16", "16:9", "1:1", "4:5"].map(a => `<label><input type="checkbox" name="asp" value="${a}"${a === "9:16" ? " checked" : ""}> ${a}</label>`).join("")}</span></div>
        <div><label>صوت الراوي</label><select name="voice">${opt(MKVOICES, "gemini:Iapetus")}</select></div>
        <div><label>المؤثرات (هوائية ونقرات بلا موسيقى)</label><select name="sfx">${opt([["1", "تشغيل"], ["0", "إيقاف"]], "1")}</select></div>
        <div><label>خلفية طبيعية خافتة تحت الراوي (يختارها صانع المقطع)</label><select name="amb">${opt([["", "بلا خلفية (الافتراضي)"], ["rain", "مطر خفيف"], ["wind", "ريح هادئة"], ["sea", "موج البحر"], ["stream", "ماء جارٍ"]], "")}</select></div></div>
        <div class="row"><div><label>القسم</label><select name="sec">${SECS.filter(x => x[0] !== "bookvids").map(([k, n]) => `<option value="${k}">${n}</option>`).join("")}</select></div><div><label>السلسلة</label><input name="ser"></div><div><label>رقم الحلقة</label><input name="ep" type="number" min="1" style="width:80px"></div></div>
        <fieldset class="mkgate"><legend>مراجعة المدير قبل الإصدار (إلزامية)</legend>
          <label><input type="checkbox" name="g1"> كل نص منقول (آية، حديث، أثر، مقولة) بلفظه وعزوه كاملًا، ولا أقواس [ ] باقية</label>
          <label><input type="checkbox" name="g2"> الآيات تُعرض ولا يتلوها الراوي، ولا موسيقى ولا ذوات أرواح</label>
          <label><input type="checkbox" name="g3"> شاهدت المعاينة كاملة، وراجعت «خطة المقطع» (المدد وكلام الراوي)</label></fieldset>
        <div class="savebar"><button class="btn p">🎬 إصدار أمر التصيير</button> <span id="mkst" class="mut" role="status"></span></div></div>
      <details class="card"><summary><b>✍️ أو: اكتب لي المسودة من موجز</b> <span class="mut">— يكتب النموذج النص بالترميز من مادتك وحدها، ثم تعود إليك مسودة تراجعها هنا قبل التصيير</span></summary>
        <label>الموضوع</label><input name="btopic" placeholder="مثل: فضل طلب العلم من حديث «من سلك طريقًا»">
        <label>المادة المصدر (نصوص منقولة بعزوها؛ لا يُنقل في المقطع إلا منها)</label><textarea name="bmat" rows="6"></textarea>
        <div class="row"><div><label>المدة (ث)</label><input name="bdur" type="number" min="15" max="180" value="45" style="width:90px"></div><div style="flex:1"><label>الجمهور</label><input name="baud" value="عموم المسلمين"></div></div>
        <div class="savebar"><button type="button" class="btn s" data-mk="brief">إرسال الموجز</button></div></details></form>
    <h3>أوامر القوالب الحديثة</h3><div class="mglist">${rows.join("") || '<p class="note">لا أوامر بعد.</p>'}</div>`;
    const f = el.querySelector("[data-form=mkorder]"), pv = el.querySelector("#mkprev"), chk = el.querySelector("#mkchk"), mst = el.querySelector("#mkst");
    let PL = null, T0 = M.TEMPLATES[0], tpl = T0.id, aspect = T0.aspect;
    { // مصغرات القوالب: تدريجيًا وعند الاقتراب من الشاشة فقط (64704340) — رسم ١١ مشهدًا دفعة واحدة كان يعطّل صفحة سفاري على الآيفون
      const ths = [...el.querySelectorAll(".mkth")]; let qi = 0;
      const renderOne = h => { if (!h || h.dataset.done) return; h.dataset.done = "1";
        const t = M.TEMPLATES.find(x => x.id === h.dataset.id); if (!t) return;
        try { const sc = M.parse(t.text); M.player(h, { style: t.style, aspect: t.aspect, scenes: sc }, { still: M.durOf(sc[0]) + M.durOf(sc[1] || sc[0]) * .8, width: 124 }); }
        catch (e) { h.innerHTML = '<span class="mut" style="font-size:.72rem;display:block;padding:18px 6px;text-align:center">المعاينة تُرسم عند الاختيار</span>'; } };
      if ("IntersectionObserver" in window) {
        const io = new IntersectionObserver(es => { es.forEach(x => { if (x.isIntersecting) { io.unobserve(x.target); setTimeout(() => renderOne(x.target), 150 * (qi++)); } }); }, { rootMargin: "320px" });
        ths.forEach(h => io.observe(h));
      } else ths.forEach((h, i) => setTimeout(() => renderOne(h), 220 * i));
    }
    let META = {}; // نوع الإنتاج ومصدره حين تأتي المسودة من معالج «إنتاج جديد»
    const spec = () => ({ style: f.elements.style.value, skin: f.elements.skin.value, aspect, digits: f.elements.digits.value, scenes: withAudio(M.parse(f.elements.script.value), () => preview()) });
    const preview = () => { const sp = spec(), r = M.check(sp.scenes); if (PL && PL.stop) PL.stop();
      chk.innerHTML = r.err.map(x => `<p class="note" style="color:#b42318">✖ ${esc(x)}</p>`).join("") + r.warn.map(x => `<p class="mut">⚠ ${esc(x)}</p>`).join("");
      if (sp.scenes.length) { PL = M.player(pv, sp, { width: aspect === "16:9" ? 320 : 300 }); el.querySelector("#mkdur").textContent = sp.scenes.length + " مشاهد • " + Math.round(r.total) + " ثانية تقريبًا (بالراوي تمتد المشاهد على طول كلامه)"; } return r; };
    let ED = {};
    const pick = id => { const t = M.TEMPLATES.find(x => x.id === id); if (!t) return; tpl = id; aspect = t.aspect; f.elements.script.value = t.text; f.elements.style.value = t.style; f.elements.title.value = f.elements.title.value || t.n;
      f.elements.voice.value = t.style === "talaea" ? "gemini:Despina" : "gemini:Iapetus"; f.querySelectorAll("[name=asp]").forEach(c => c.checked = c.value === t.aspect);
      el.querySelectorAll(".mkgal figure").forEach(x => x.classList.toggle("on", x.dataset.id === id)); preview(); if (ED.refresh) ED.refresh(); };
    pick(tpl);
    ED = mkSceneEd(el, f, M, preview, () => PL);
    { let d = null; try { d = JSON.parse(sessionStorage.getItem("mkdraft") || "null"); setTimeout(() => { try { sessionStorage.removeItem("mkdraft"); } catch (e) { } }, 4000); /* يبقى لحظات إن أعيد رسم الصفحة */ } catch (e) { }
      if (d && d.script) { META = { kind: d.kind, src: d.src }; tpl = d.tpl || tpl; f.elements.script.value = d.script; f.elements.title.value = d.title || ""; ["style", "skin", "voice", "sec", "ser", "ep"].forEach(k => { if (d[k] != null && f.elements[k]) f.elements[k].value = d[k]; });
        const as = d.aspects || ["9:16"]; aspect = as[0]; f.querySelectorAll("[name=asp]").forEach(c => c.checked = as.includes(c.value)); el.querySelectorAll(".mkgal figure").forEach(x => x.classList.remove("on"));
        preview(); ED.refresh && ED.refresh(); setTimeout(() => f.scrollIntoView({ behavior: "smooth" }), 50); toast("فُتحت المسودة من معالج الإنتاج: راجع النص والمعاينة ثم أصدر أمر التصيير."); } }
    let tmr = 0; f.addEventListener("input", e => { if (e.target.name === "script" || e.target.name === "style" || e.target.name === "skin" || e.target.name === "digits") { clearTimeout(tmr); tmr = setTimeout(preview, 700); } });
    f.addEventListener("change", e => { if (e.target.name === "asp") { const on = [...f.querySelectorAll("[name=asp]:checked")].map(c => c.value); if (on.length) { aspect = on.includes(aspect) ? aspect : on[0]; preview(); } } });
    qbank().then(b => { const s2 = f.elements.qpick; (b.items || []).forEach((x, i) => { const o = document.createElement("option"); o.value = i; o.textContent = (x["النص"] || "").slice(0, 60) + "… — " + (x["القائل"] || ""); s2.appendChild(o); });
      s2.onchange = () => { const x = (b.items || [])[+s2.value]; if (!x) return; const src = [x["القائل"], x["الكتاب"], x["الصفحة"]].filter(Boolean).join("، ");
        f.elements.script.value = f.elements.script.value.replace(/\s*$/, "") + `\n\n@اقتباس قال ${x["القائل"] || ""}\n> ${("قال " + (x["القائل"] || "") + " في " + (x["الكتاب"] || "")).trim()}:\n- «${x["النص"]}»\n! ${src}`; s2.value = ""; preview(); ED.refresh && ED.refresh(); toast("أُدرج القبس بعزوه في آخر النص."); }; });
    const who2 = () => (typeof who === "function" ? who() : {}).role || "";
    const send = async (o, msg) => { if (!GH.on) { mst.textContent = "يحتاج مفتاح الإدارة المباشرة."; return false; }
      const id = "mk" + Date.now().toString(36), at = new Date().toISOString(); Object.assign(o, { id, at, by: who2() });
      await GH.put("data/motion/orders/" + id + ".json", JSON.stringify(o, null, 1), "استوديو القوالب الحديثة: " + (o.title || id).slice(0, 60));
      await GH.editJSON("data/motion/_orders.json", q => { q = q && q.items ? q : { items: [] }; q.items.push({ id, at, by: o.by, st: "queued", title: o.title || "" }); return q; }, "القوالب الحديثة: قيد أمر " + id);
      mst.textContent = "✓ " + msg + " (" + id + ")"; toast(msg); return true; };
    f.addEventListener("submit", async e => { e.preventDefault(); e.stopImmediatePropagation(); const r = preview(); if (r.err.length) { mst.textContent = "صحّح الأخطاء المعلَّمة أولًا."; return; }
      const asp = [...f.querySelectorAll("[name=asp]:checked")].map(c => c.value); if (!asp.length) { mst.textContent = "اختر مقاسًا واحدًا على الأقل."; return; }
      if (/\[[^\]\n]{1,60}\]/.test(f.elements.script.value.replace(/\[[^\]:]+:\s*[\d٠-٩–-]+\]/g, ""))) { mst.textContent = "في النص أقواس [ ] لم تُملأ بعد (عدا أرقام الآيات)؛ أكملها أو احذفها قبل الإصدار."; return; }
      if (!["g1", "g2", "g3"].every(k => f.elements[k].checked)) { mst.textContent = "أكمل مراجعة المدير (الخانات الثلاث) قبل الإصدار."; f.querySelector(".mkgate").scrollIntoView({ block: "center", behavior: "smooth" }); return; }
      const v = k => String(f.elements[k].value || "").trim();
      const o = { title: v("title"), tpl, skin: v("skin"), kind: META.kind || "", src: META.src || null, style: v("style"), digits: v("digits"), aspects: asp, voice: v("voice"), sfx: v("sfx") !== "0", amb: v("amb") || "", script: f.elements.script.value, scenes: M.parse(f.elements.script.value), sec: v("sec"), ser: v("ser") };
      if (v("ep")) o.ep = +v("ep"); mst.textContent = "جارٍ الإصدار…";
      try { if (await send(o, "صدر أمر التصيير؛ يظهر المقطع في «الاعتماد والنشر» خلال دقائق.")) setTimeout(() => modernView(head), 1200); } catch (x) { mst.textContent = "تعذر: " + (x.message || x); } }, true);
    el.addEventListener("click", async e => { const b = e.target.closest("[data-mk]"); if (!b) return;
      if (b.dataset.mk === "tpl") pick(b.dataset.id);
      if (b.dataset.mk === "prev") preview();
      if (b.dataset.mk === "brief") { const v = k => String(f.elements[k].value || "").trim(); if (!v("btopic") || !v("bmat")) { mst.textContent = "الموجز يحتاج موضوعًا ومادة مصدرًا."; return; }
        const o = { title: v("title") || v("btopic"), tpl, style: f.elements.style.value, aspects: [aspect], voice: f.elements.voice.value, sec: v("sec"), brief: { topic: v("btopic"), material: v("bmat"), dur: +v("bdur") || 45, aud: v("baud"), tpl: (M.TEMPLATES.find(x => x.id === tpl) || {}).d } };
        try { await send(o, "أُرسل الموجز؛ تعود المسودة في «أوامر القوالب الحديثة» لتراجعها."); } catch (x) { mst.textContent = "تعذر: " + (x.message || x); } }
      if (b.dataset.mk === "load") { const o = await getj("data/motion/orders/" + b.dataset.id + ".json", null); if (!o) { toast("تعذر تحميل الأمر."); return; }
        f.elements.script.value = o.script || M.toText(o.scenes || []); f.elements.title.value = o.title || ""; if (o.style) f.elements.style.value = o.style; f.elements.skin.value = o.skin || "modern"; META = { kind: o.kind, src: o.src }; if (o.voice) f.elements.voice.value = o.voice;
        aspect = (o.aspects || ["9:16"])[0]; f.querySelectorAll("[name=asp]").forEach(c => c.checked = (o.aspects || ["9:16"]).includes(c.value)); tpl = o.tpl || tpl; preview(); ED.refresh && ED.refresh(); f.scrollIntoView({ behavior: "smooth" }); toast("فُتح في المحرر؛ راجع ثم أصدر أمر التصيير."); } });
  }
  // ===== معرض القوالب (الأولوية ٣ من مراجعة الاستوديو): محتوى ← قالب ← تكييف آلي ← معاينة قبل التصدير — كتالوج المصمم engine_spec v5 (T01-T12)؛ للإدارة فقط ولا ينشر شيئًا =====
  const VTYPES = [["auto", "تلقائي — يُقدَّر من النص"], ["faida", "فائدة من كتاب"], ["ayah", "آية"], ["hadith", "حديث"], ["maqula", "مقولة لعالم"], ["tanbih", "تنبيه/مخطط"], ["audiobook", "كتاب صوتي (غلاف/مقدمة)"], ["majlis", "مجلس كتاب صوتي بنص متزامن"], ["scenes", "شرح متعدد المشاهد"]];
  const VTPAL = { cream: "كريمي (البطاقة البيضاء)", night: "ليلي أزرق وذهبي", sage: "أخضر هادئ", sand: "رملي دافئ" };
  const VTPAL2MK = { cream: "zumurrud", night: "layli", sage: "zumurrud", sand: "ramli" };
  const VTCAT = [
    { id: "T01", type: "faida", n: "فائدة من كتاب", pal: ["cream", "sage", "sand"], asp: "9:16", map: "M02" },
    { id: "T02", type: "ayah", n: "آية", pal: ["night", "sage"], asp: "9:16", map: "M04" },
    { id: "T03", type: "hadith", n: "حديث", pal: ["sand", "cream"], asp: "9:16", map: "M02" },
    { id: "T04", type: "maqula", n: "مقولة لعالم", pal: ["night", "sand"], asp: "9:16", map: "M02", reqSrc: 1 },
    { id: "T05", type: "tanbih", n: "تنبيه ومخطط", pal: ["sage", "cream", "night"], asp: "9:16", map: "M05" },
    { id: "T06", type: "audiobook", n: "غلاف كتاب صوتي", pal: ["cream", "sage", "sand"], asp: "16:9", map: "M03" },
    { id: "T07", type: "scenes", n: "شرح متعدد المشاهد", pal: ["cream", "night", "sand"], asp: "9:16", map: "M05" },
    { id: "T08a", type: "majlis", n: "مجلس كتاب · كريمي", pal: ["cream"], asp: "16:9", books: 1 },
    { id: "T08b", type: "majlis", n: "مجلس كتاب · كحلي", pal: ["night"], asp: "16:9", books: 1 },
    { id: "T08c", type: "majlis", n: "مجلس كتاب · أخضر", pal: ["sage"], asp: "16:9", books: 1 },
    { id: "T08d", type: "majlis", n: "مجلس كتاب · رملي", pal: ["sand"], asp: "16:9", books: 1 },
    { id: "T09", priv: "T09_title", type: "title", n: "عنوان (شعار + لوحة قطرية + كشف كلمات)", pal: ["night"], asp: "16:9", map: "M07" },
    { id: "T10", priv: "T10_quote", type: "quote", n: "اقتباس (علامة اقتباس + عزو + حبيبة موضوع)", pal: ["night"], asp: "9:16", map: "M02", split: 110 },
    { id: "T11", priv: "T11_promo", type: "promo", n: "إعلان (فسيفساء أغلفة + عنوان + دعوة)", pal: ["night"], asp: "16:9", map: "M07" },
    { id: "T12", priv: "T12_story", type: "story", n: "قصة (بطاقة مؤطرة + عنوان)", pal: ["night"], asp: "9:16", map: "M05", split: 110 }];
  const VTBYTYPE = { faida: "T01", ayah: "T02", hadith: "T03", maqula: "T04", tanbih: "T05", audiobook: "T06", majlis: "T08a", scenes: "T07" };
  const vtGuess = t => /^\s*[﴿﴾]/.test(t) || /سورة\s/.test(t) ? "ayah" : /ﷺ|رسول الله|حديث/.test(t) ? "hadith" : "faida";
  const vtFit = n => n <= 40 ? "1.0" : n <= 80 ? "0.85" : n <= 120 ? "0.7" : "0.6";
  const vtSlides = (t, lim) => { t = t.trim(); if (t.length <= lim) return [t]; const out = []; let cur = "";
    t.split(/\s+/).forEach(w => { if ((cur + " " + w).trim().length > lim && cur) { out.push(cur); cur = w; } else cur = (cur + " " + w).trim(); });
    if (cur) out.push(cur); return out; };
  function galleryView(head) {
    view(head + `<style>.vtgal{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:10px}.vtgal figure{margin:0;cursor:pointer;border:2px solid transparent;border-radius:14px;padding:6px;background:var(--cd,#fff)}.vtgal figure.on{border-color:var(--ac,#0f3d33);box-shadow:0 0 0 2px rgba(15,61,51,.12)}.vtgal img{width:100%;border-radius:9px;display:block;aspect-ratio:9/13;object-fit:cover;object-position:top;background:#0d1f1a}.vtgal figcaption{font-size:.78rem;margin-top:6px}.vtgal figcaption b{display:block}.vtauto{display:flex;align-items:center;justify-content:center;aspect-ratio:9/13;border-radius:9px;background:linear-gradient(160deg,#0f3d33,#14213d);color:#e7bf55;font-size:2rem}.vtchip{display:inline-block;margin:3px 4px 0 0;padding:5px 10px;border-radius:99px;background:rgba(15,61,51,.08);font-size:.82rem}.vtchip b{color:var(--ac,#0f3d33)}</style>
    <p class="mut">كتالوج قوالب الفيديو المعتمد تصميمه (T01–T12): اكتب المحتوى، اختر قالبًا أو اتركه «تلقائي»، راجع قرارات التكييف الآلي (اللوحة والمقاس والصوت وحجم الخط وتقسيم الشرائح)، ثم افتح <b>المعاينة في المحرر</b> — ما تراه هناك هو ما يُصيَّر حرفيًّا، ولا يُنشر شيء قبل «الاعتماد والنشر».</p>
    <div class="card"><b>١) المحتوى</b>
      <div class="row"><div style="flex:1"><label>نوع المحتوى</label><select name="vttype">${VTYPES.map(([v, n]) => `<option value="${v}">${n}</option>`).join("")}</select></div>
      <div style="flex:1"><label>عنوان المقطع (اختياري)</label><input name="vttitle"></div></div>
      <label>النص</label><textarea name="vttext" rows="4" spellcheck="false" placeholder="الصق الفائدة أو الآية أو الحديث أو المقولة هنا…"></textarea>
      <label>العزو / المصدر (إلزامي للمقولة والحديث والفائدة)</label><input name="vtsrc" placeholder="مثل: الفوائد لابن القيم ص ١٤١"></div>
    <b>٢) القالب</b><div class="vtgal"><figure data-vt="auto"><div class="vtauto">✨</div><figcaption><b>تلقائي</b><span class="mut">يختار القالب واللوحة والمقاس والصوت من نوع المحتوى</span></figcaption></figure>${VTCAT.map(t => `<figure data-vt="${t.id}">${t.priv ? `<img loading="lazy" data-tplimg="${t.priv}" alt=""><button type="button" class="btn s vtplay" data-tplv="${t.priv}" hidden>▶ معاينة القالب</button>` : `<img loading="lazy" src="assets/vt/thumb_${t.id}.jpg" alt="">`}<figcaption><b>${t.id} • ${esc(t.n)}</b><span class="mut">${t.pal.map(p => VTPAL[p]).join(" / ")} • ${t.asp}</span></figcaption></figure>`).join("")}</div>
    <div class="card" style="margin-top:10px"><b>٣) التكييف الآلي</b> <span class="mut">— يُحدَّث مع كل حرف</span><div id="vtadapt" class="mut">اكتب نصًّا ليظهر التكييف.</div></div>
    <div class="savebar"><button type="button" class="btn p" data-vtgo="1">٤) افتح المعاينة في المحرر</button> <span id="vtst" class="mut" role="status"></span> <a class="btn s" href="#/videos/studio?st=books" id="vtbooks" style="display:none">مجالس الكتب تُنتج من «فيديوهات الكتب» ‹</a></div>`);
    const el = document.getElementById("app"), q = n => el.querySelector(`[name=${n}]`);
    let sel = "auto";
    const ctype = () => { const s2 = q("vttype"); if (!s2) return "faida"; const v = s2.value; return v === "auto" ? vtGuess(q("vttext").value) : v; };
    const resolve = () => { const ct = ctype(); const t = sel === "auto" ? VTCAT.find(x => x.id === VTBYTYPE[ct]) : VTCAT.find(x => x.id === sel); return { ct, t }; };
    const adapt = () => { const tx = q("vttext"), bx = el.querySelector("#vtadapt"); if (!tx || !bx) return; const txt = tx.value.trim(), src = q("vtsrc").value.trim(), { ct, t } = resolve(), box = bx;
      if (!t) return;
      const lim = t.split || 110, slides = vtSlides(txt, lim), chips = [];
      chips.push(`<span class="vtchip">النوع: <b>${esc((VTYPES.find(x => x[0] === ct) || [])[1] || ct)}</b>${q("vttype").value === "auto" ? " (مُقدَّر)" : ""}</span>`);
      chips.push(`<span class="vtchip">القالب: <b>${t.id} ${esc(t.n)}</b>${sel === "auto" ? " (تلقائي)" : ""}</span>`);
      chips.push(`<span class="vtchip">اللوحة: <b>${VTPAL[t.pal[0]]}</b> (تتناوب بلا تكرار الأخير)</span>`);
      chips.push(`<span class="vtchip">المقاس: <b>${t.asp}</b></span>`);
      chips.push(`<span class="vtchip">الصوت: <b>${t.type === "majlis" ? "صوت الكتاب الموجود — لا توليد" : ct === "ayah" ? "يُقرأ التمهيد فقط ولا تُتلى الآية" : "تلقائي ← Iapetus"}</b></span>`);
      if (txt) chips.push(`<span class="vtchip">حجم الخط: <b>${vtFit(txt.length)}</b> (${txt.length} حرفًا)</span>`);
      if (slides.length > 1) chips.push(`<span class="vtchip">تقسيم: <b>${slides.length} شرائح</b> بحد ${lim} حرفًا للشريحة — العزو يظهر مع كل شريحة</span>`);
      if (ct === "maqula" && !src) chips.push('<span class="vtchip" style="background:#fde8e8;color:#b42318">⚠ العزو إلزامي للمقولة</span>');
      if ((ct === "faida" || ct === "hadith") && !src) chips.push('<span class="vtchip" style="background:#fde8e8;color:#b42318">⚠ لا يُنشر اقتباس بلا مصدر</span>');
      if (ct === "ayah") chips.push('<span class="vtchip">نص الآية يُؤخذ من مصدر موثق عند التصيير</span>');
      if (ct === "audiobook") chips.push('<span class="vtchip">الغلاف حقيقي من أغلفة المكتبة — لا يُصنع غلاف</span>');
      box.innerHTML = chips.join("") || "اكتب نصًّا ليظهر التكييف.";
      box.className = ""; el.querySelector("#vtbooks").style.display = t.books ? "" : "none"; };
    const build = () => { const title = q("vttitle").value.trim(), txt = q("vttext").value.trim(), src = q("vtsrc").value.trim(), { ct, t } = resolve(), L = [];
      const tn = title || t.n;
      L.push(`@عنوان ${tn}`, `> ${tn}`, "");
      if (ct === "ayah") { L.push(`@آية ${tn}`, `- ${txt}`, `! ${src || "[السورة: الرقم]"}`, ""); }
      else if (ct === "tanbih") { L.push(`@نقاط ${tn}`, `> ${txt}`, ...txt.split(/[.!؟?\n]+/).map(x => x.trim()).filter(Boolean).map(x => "- " + x), src ? `! ${src}` : "", ""); }
      else { const slides = vtSlides(txt, t.split || 110);
        slides.forEach(s2 => { L.push(`@اقتباس ${tn}`, `> ${s2}`, `- «${s2}»`, `! ${src || "أضف العزو هنا"}`); L.push(""); }); }
      L.push("@دعوة", "> زوروا مكتبة الدعوة", "! dawahlibrary.org");
      return L.join("\n"); };
    // أصول القوالب الخاصة (T09–T12): روابط موقعة قصيرة من /api/tpl لطاقم التحرير فقط؛ لا تُنشر ولا تُدرج في مكتبة المرئيات
    (async () => { try { const r = await fetch("api/tpl", { headers: { Authorization: "Bearer " + (typeof Auth !== "undefined" && Auth.token || "") } }); if (!r.ok) return; const j = await r.json();
      el.querySelectorAll("[data-tplimg]").forEach(img => { const it = j.items && j.items[img.dataset.tplimg]; if (it && it.thumb) img.src = it.thumb; });
      el.querySelectorAll("[data-tplv]").forEach(btn => { const it = j.items && j.items[btn.dataset.tplv]; if (it && it.preview) { btn.hidden = false; btn.addEventListener("click", ev => { ev.stopPropagation(); openSheet("معاينة القالب (داخلي)", `<video controls autoplay muted playsinline style="width:100%;max-height:75vh;border-radius:12px;background:#0d1f1a" src="${it.preview}"></video>`); }); } });
    } catch (e) { } })();
    el.addEventListener("input", e => { if (e.target.name && /^vt/.test(e.target.name)) adapt(); });
    el.addEventListener("click", e => { if (!q("vttext")) return; const f = e.target.closest("[data-vt]"); if (f) { sel = f.dataset.vt; el.querySelectorAll(".vtgal figure").forEach(x => x.classList.toggle("on", x === f)); adapt(); return; }
      if (!e.target.closest("[data-vtgo]")) return; const { t } = resolve(), mst = el.querySelector("#vtst"); if (!t || !mst) return;
      if (t.books) { mst.textContent = "المجالس تُنتج بصوت الكتاب الموجود من علامة «فيديوهات الكتب»."; return; }
      const txt = q("vttext").value.trim(); if (!txt) { mst.textContent = "اكتب النص أولًا."; return; }
      if ((ctype() === "maqula") && !q("vtsrc").value.trim()) { mst.textContent = "العزو إلزامي للمقولة."; return; }
      const d = { kind: "vt:" + t.id, src: q("vtsrc").value.trim() || null, tpl: t.map, title: q("vttitle").value.trim(), script: build(), style: VTPAL2MK[t.pal[0]], aspects: [t.asp], voice: "gemini:Iapetus" };
      try { sessionStorage.setItem("mkdraft", JSON.stringify(d)); } catch (x) { }
      typeof go === "function" ? go("#/videos/studio?st=modern") : (location.hash = "#/videos/studio?st=modern"); });
    adapt();
  }
  async function studioView(q) {
    css();
    if (!adm()) { view('<p class="note">استوديو الموقع للإدارة وفريقها.</p>'); return; }
    const st = (q && q.st) || "make";
    const head = `<h2>🎛 استوديو الموقع</h2><p class="mut">ابدأ من «الإنتاج (المعالج)»: يجلب المحتوى من الموقع ويقودك خطوة خطوة حتى يفتح مسودتك في «المحرر والمعاينة»، فتصيّرها ثم تعتمدها من «الاعتماد والنشر». باقي العلامات مسارات متخصصة قائمة تعمل بالمحركات نفسها.</p><nav class="chips">${STTABS.map(([k, n]) => `<a class="chip${k === st ? " on" : ""}" href="#/videos/studio?st=${k}">${n}</a>`).join("")}</nav>`;
    if (st === "gallery") return galleryView(head);
    if (st === "modern") return modernView(head);
    if (st === "make") { view(head + '<div id="vsx" class="mut">جارٍ تحميل معالج الإنتاج…</div>'); const el = document.getElementById("vsx");
      try { if (typeof MOTION === "undefined") await (window.__mkLoad = window.__mkLoad || loadScript("motionkit.js")); if (typeof VSTU === "undefined") await (window.__vsLoad = window.__vsLoad || loadScript("vstudio.js")); } catch (e) { el.textContent = "تعذر تحميل معالج الإنتاج."; return; }
      el.className = ""; return VSTU.view(el, { getj, qbank, voices: MKVOICES, send: o => mkSend(o), openEditor: d => { try { sessionStorage.setItem("mkdraft", JSON.stringify(d)); } catch (e) { } typeof go === "function" ? go("#/videos/studio?st=modern") : (location.hash = "#/videos/studio?st=modern"); } }); }
    if (st === "books") { view(head + '<div id="stvb" class="mut">جارٍ التحميل…</div>'); const el = document.getElementById("stvb"); try { if (typeof VIDX === "undefined") await loadScript("video.js"); await VIDX.view({}, el); el.className = ""; } catch (e) { el.textContent = "تعذر تحميل مسار فيديوهات الكتب."; } return; }
    if (st === "tala") { view(head + '<div id="stvt" class="mut">جارٍ التحميل…</div>'); const el = document.getElementById("stvt"); try { if (typeof TVID === "undefined") await loadScript("talavid.js"); await TVID.reqForm(el); el.className = ""; } catch (e) { el.textContent = "تعذر تحميل مسار الطلائع."; } return; }
    if (st === "approve") {
      const L2 = await list(true), ent = Object.entries(L2).flatMap(([id, l]) => (l || []).map((v, k) => Object.assign({ id, k }, v))), pend = ent.filter(v => !v.ok && !v.hide && !v.del).reverse(), appr = ent.filter(v => v.ok && !v.hide && !v.del).reverse();
      view(head + `<p class="mut">كل ما أنتجته المسارات الثلاثة وينتظر الاعتماد، من سجل الفيديو الموحد نفسه. الاعتماد والحذف هنا هما إجراءا صفحة الفيديوهات نفسهما.</p>` + (pend.length ? '<div class="vgrid">' + pend.map(v => `<figure class="vcard${v.aspect === "16:9" ? " wide" : ""}" style="margin:0"><video controls preload="none" playsinline src="${esc(url(v.id, v.f))}"${v.th ? ` poster="${esc(thurl({ bid: v.id, th: v.th }))}"` : ""}></video><figcaption class="vcinf"><b>${esc(v.t || "")}</b><span class="mut">${esc(secN(secOf(v.id, v)))} • ${esc(v.ser || serOf(v.id, v))}${v.ep ? " • حلقة " + toAr(v.ep) : ""}</span><span class="row" style="margin-top:4px">${v.silent || v.needsAudio ? '<em class="tag">🔇 بانتظار الصوت المعتمد — لا يُنشر بلا صوتيات معتمدة</em>' : `<button class="btn s p" data-act="vidok" data-b="${esc(v.id)}" data-k="${v.k}">اعتماد ونشر</button>`}<button class="btn s danger" data-act="viddel" data-b="${esc(v.id)}" data-f="${esc(v.f)}">🗑 حذف</button>${v.draft ? `<a class="btn s" href="#/video?d=${encodeURIComponent(v.draft)}">✂ مونتاج</a>` : ""}</span></figcaption></figure>`).join("") + '</div>' : '<p class="note">لا مقاطع بانتظار الاعتماد.</p>')
      + `<h3>📣 ترشيح المنصات</h3><p class="mut">من المعتمدة يُنتقى بعناية ما يُنشر في منصات الموقعين حين تُفعَّل حساباتها. الترشيح معيار موثق: يُكتب سببه ويُحفظ في السجل (plat وplatWhy وplatAt وplatBy)، وتجمعه مهمة النشر المنصّي من هنا.</p>`
      + (appr.length ? '<div class="mglist">' + appr.map(v => `<div class="mgrow"><span class="mgt"><b>${v.plat ? "⭐ " : ""}${esc(v.t || "")}</b><br><span class="mut">${esc(secN(secOf(v.id, v)))} • ${esc(v.ser || serOf(v.id, v))}${v.plat ? ` • مرشح: ${esc(v.platWhy || "")} (${esc(v.platBy || "")}، ${v.platAt ? new Date(v.platAt).toLocaleDateString("ar-EG") : ""})` : ""}</span></span><span class="row">${v.plat ? `<button class="btn s" data-act="vunplat" data-b="${esc(v.id)}" data-k="${v.k}">إلغاء الترشيح</button>` : `<button class="btn s p" data-act="vplat" data-b="${esc(v.id)}" data-k="${v.k}">⭐ ترشيح للمنصات</button>`}</span></div>`).join("") + '</div>' : '<p class="note">لا مقاطع معتمدة بعد.</p>'));
      return;
    }
    const qb = (await qbank()).items || [];
    const orders = (await getj("data/video/_orders.json", { items: [] })).items || [];
    const orows = await Promise.all(orders.slice(-30).reverse().map(async o => { const s2 = await getj("data/video-orders/" + o.id + ".status.json", null); const stt = (s2 && s2.status) || o.st || "queued"; const files = s2 && s2.files ? ` • <code class="mut">${esc(typeof s2.files === "string" ? s2.files : JSON.stringify(s2.files))}</code>` : ""; return `<div class="mgrow"><span class="mgt"><b>${esc((o.spec && o.spec.title) || o.id)}</b><br><span class="mut">${new Date(o.at).toLocaleString("ar-EG")} • ${esc(o.by || "")} • ${ORDSTAT[stt] || esc(stt)}${files}</span></span></div>`; }));
    view(head + `<p class="mut">أصدر أمر إنشاء مقطع قصير لخط الموشن: اختر قبسًا موثقًا من البنك (أو نصًّا حرًّا) ثم اضبط الطبقات بالاختيار، أو اتركها «تلقائي» فيقرر القالب من نص القبس (قصّ الأسطر، المشاهد، الخلفيات، بطاقة المصدر). الأمر يُودَع في <code>data/video-orders/</code> ويلتقطه الخط، وحالته تظهر في «الأوامر السابقة». الناتج يُوزَّع حسب القسم المختار ويُعتمد من «الاعتماد والنشر».</p>
    <form data-form="vorder"><div class="card"><b>١) النص</b>
     <label>من بنك القبسات الموثقة</label><select name="quote"><option value="">— نص حر —</option>${qb.map((x, i) => `<option value="${i}">${esc((x["النص"] || "").slice(0, 60))}… — ${esc(x["القائل"] || "")} (${esc(x["الكتاب"] || "")} ${esc(x["الصفحة"] || "")})</option>`).join("")}</select>
     <div id="vqinfo" class="mut" style="margin:6px 0"></div>
     <label>أو الصق نصًّا منسوخًا هنا (يحمل علامة «يدوي»)</label><textarea name="freetext" rows="3" placeholder="الصق النص المنسوخ ليُولَّد عليه الفيديو"></textarea>
     <div class="row"><div><label>عزو النص الحر: الكتاب *</label><input name="sbook"></div><div><label>المؤلف *</label><input name="sauthor"></div><div><label>المحقق</label><input name="seditor"></div><div><label>الدار والطبعة</label><input name="spub"></div><div><label>الصفحة *</label><input name="spage" placeholder="ج2 ص109"></div></div>
     <p class="mut">النص الحر بلا عزو كامل (كتاب ومؤلف وصفحة) يُرفض إنتاجه عند خط الموشن — الحرفية والعزو شرط.</p></div>
    <div class="card"><b>٢) الطبقات</b> <button type="button" class="btn s" data-act="vauto">✨ حسب إبداع الموقع</button>
     ${LAYERS.map(([k, n, opts]) => `<label>${n}</label><select name="${k}"><option value="">تلقائي</option>${opts.map(([v2, l2]) => `<option value="${v2}">${l2}</option>`).join("")}</select>`).join("")}
     <div class="row"><div><label>القسم</label><select name="sec">${SECS.filter(x => x[0] !== "bookvids").map(([k, n]) => `<option value="${k}">${n}</option>`).join("")}</select></div><div><label>السلسلة</label><input name="ser" placeholder="مثل: من صيد الخاطر"></div><div><label>رقم الحلقة</label><input name="ep" type="number" min="1" style="width:80px"></div></div></div>
    <div class="card"><b>٣) محرك القوالب (وكيل التصميم)</b> <span class="mut">— تُكتب في الأمر order.engine ويستدعيها المحرك وحده؛ auto لكل شيء افتراضيًّا</span>
     <div class="row"><div><label>نوع المحتوى <small class="mut">٩:١٦ لكل الأنواع عدا الغلاف الصوتي والمجلس ١٦:٩</small></label><select name="ect"><option value="">تلقائي: مقولة ← المقتبس، وإلا فائدة</option><option value="faida">فائدة من كتاب</option><option value="ayah">آية</option><option value="hadith">حديث</option><option value="maqula">مقولة لعالم</option><option value="tanbih">تنبيه/مخطط</option><option value="audiobook">غلاف كتاب صوتي (١٦:٩)</option><option value="majlis">مجلس كتاب صوتي بنص متزامن (١٦:٩)</option><option value="scenes">شرح متعدد المشاهد (نمط ٢: نص كلمة بكلمة)</option></select></div>
     <div><label>اللوحة اللونية</label><select name="epal"><option value="">تلقائي حسب النوع</option><option value="cream">كريمي</option><option value="night">ليلي أزرق وذهبي</option><option value="sage">أخضر هادئ</option><option value="sand">رملي دافئ</option></select></div>
     <div><label>صوت المحرك <small class="mut">الأصوات الثلاثة المعتمدة للمحرك</small></label><select name="evoice"><option value="">تلقائي بالتناوب</option><option value="Iapetus">Iapetus</option><option value="Sadaltager">Sadaltager</option><option value="Despina">Despina</option></select></div></div>
     <div><label>المقاس</label><select name="esize"><option value="">تلقائي حسب النوع</option><option value="9:16">عمودي ٩:١٦</option><option value="16:9">أفقي ١٦:٩</option><option value="1:1">مربع ١:١</option></select></div></div>
     <label>القالب بالرقم والاسم والمعاينة (تلقائي إن لم تختر)</label>
     <div class="tplrow" id="vtpl"></div><input type="hidden" name="etpl"><div id="vtplprev"></div>
     <div class="row"><div><label>اسم الكتاب</label><input name="ebook" placeholder="مثل: تمام المنة بالرد على أعداء السنة"></div><div><label>رقم الصفحة</label><input name="epage" type="number" min="1" style="width:90px"></div><div><label>الفصل/المجلس/الموضوع</label><input name="etopic" placeholder="مثل: المجلس الأول"></div></div>
     <p class="mut">المساران (63069472): <b>آلي</b> — اترك كل شيء «تلقائي» فيختار المحرك القالب من تصنيف المحتوى؛ <b>يدوي</b> — اختر الكتاب/الفصل/المجلس/الاقتباس/الموضوع في بطاقة النص ثم النوع والمقاس واللوحة هنا.</p>
     <details><summary>خانة التصنيف ← القالب الافتراضي والمقاسات</summary><div class="mglist" id="vemap"></div></details>
     <p class="mut">القالب auto دائمًا: المحرك يختار اللوحة والتوقيت بالتناوب دون تكرار. يُحظر فيه: أصوات Edge، تلاوة قرآن مصنّعة (تُقرأ مقدمة الآية فقط ولا تُتلى)، أغلفة مختلقة، اقتباس بلا نسب (شيخ وكتاب وصفحة).</p></div>
    <div class="card"><b>٤) المواصفة</b><pre id="vspec" class="mgreport" style="max-height:200px;overflow:auto">اختر قبسًا أو اكتب نصًّا…</pre>
     <div class="savebar"><button class="btn p">إصدار أمر إنشاء</button> <span id="vst" class="mut" role="status"></span></div></div></form>
    <h3>الأوامر السابقة</h3><div class="mglist">${orows.join("") || '<p class="note">لا أوامر بعد.</p>'}</div>
    <p><a href="#/videos">← ركن الفيديوهات القصيرة</a></p>`);
    const vem = document.getElementById("vemap"); if (vem) { const ESZ = { faida: "٩:١٦", ayah: "٩:١٦", hadith: "٩:١٦", maqula: "٩:١٦", tanbih: "٩:١٦", audiobook: "١٦:٩", majlis: "١٦:٩", scenes: "٩:١٦" }, ETP = { faida: "بطاقة (نمط ١)", ayah: "بطاقة (نمط ١)", hadith: "بطاقة (نمط ١)", maqula: "بطاقة (نمط ١)", tanbih: "بطاقة (نمط ١)", scenes: "مشاهد (نمط ٢)", audiobook: "غلاف الكتاب", majlis: "غلاف الكتاب" };
      const vt = document.getElementById("vtpl"); if (vt) vt.innerHTML = TPLCAT.map(([n, ty, nm]) => `<figure class="tplcard" data-act="etplsel" data-n="${n}" data-t="${ty}"><img loading="lazy" src="${TPLIMG(n)}" alt="${nm}"><figcaption><b class="tplnum">${n}</b> ${nm}</figcaption></figure>`).join("");
      vem.innerHTML = [["فائدة/فوائد علمية", "faida"], ["آية/تفسير", "ayah"], ["حديث", "hadith"], ["مقولة لعالم", "maqula"], ["تنبيه/مخطط/جدول", "tanbih"], ["كتاب صوتي (غلاف/مقدمة)", "audiobook"], ["كتاب صوتي كامل أو مجلس", "majlis"], ["شرح متعدد المشاهد", "scenes"]].map(([c, t]) => `<div class="mgrow"><span class="mgt"><b>${c}</b><br><span class="mut">${ETP[t]} • ${ESZ[t]}</span></span></div>`).join(""); }
  }
  // صيغة الأمر المتفق عليها مع خط الموشن: data/video-orders/<id>.json — {"id","kind":"quote","quote":{…},"sizes","voice","bg","mode","char","sfx"} (+ theme/brand/tts_mode/transition تمريرات اختيارية)
  const specOf = f => {
    const fd = new FormData(f), qi = fd.get("quote"), qb2 = (QB && QB.items) || [], qz = qi !== "" ? qb2[+qi] : null, v = k => String(fd.get(k) || "");
    const cmd = { kind: qz ? "quote" : "free", mode: "auto", title: qz ? (qz["القائل"] + " — " + qz["الكتاب"]) : v("freetext").slice(0, 40), quote: qz ? { "النص": qz["النص"], "القائل": qz["القائل"], "الكتاب": qz["الكتاب"], "المؤلف": qz["المؤلف"], "المحقق": qz["المحقق"], "الدار والطبعة": qz["الدار والطبعة"], "الصفحة": qz["الصفحة"], book_id: qz.book_id } : null, freetext: qz ? "" : v("freetext").trim(), sizes: SIZES[v("sizes") || "both"], char: v("char") ? v("char") + "-" + (v("charpose") || "stand") : null, sec: v("sec"), ser: v("ser").trim(), ep: +v("ep") || null };
    if (!qz) { cmd.text = cmd.freetext; cmd.source = { "الكتاب": v("sbook").trim(), "المؤلف": v("sauthor").trim(), "المحقق": v("seditor").trim(), "الدار والطبعة": v("spub").trim(), "الصفحة": v("spage").trim() }; delete cmd.freetext; }
    if (v("voice")) cmd.voice = v("voice");
    if (v("tts_mode")) cmd.tts_mode = v("tts_mode");
    if (v("sfx")) cmd.sfx = v("sfx") === "true";
    if (v("transition")) cmd.transition = +v("transition");
    if (v("theme")) cmd.theme = v("theme");
    if (v("brand")) cmd.brand = v("brand");
    if (v("bg")) cmd.bg = v("bg");
    // واجهة محرك وكيل التصميم (engine_spec v1): الاستوديو يكتب order.engine فقط ولا يعيد منطق القوالب
    const em = v("ect") || v("epal") || v("evoice") || v("esize") || v("etpl");  // engine_spec v4: يدوي حين يُضبط أي حقل، وإلا آلي (التصنيف يحدد القالب)
    cmd.engine = { content_type: v("ect") || (cmd.quote ? "maqula" : "faida"), template: v("etpl") || "auto", palette: v("epal") || "auto", voice: v("evoice") || "auto", size: v("esize") || "auto", mode: em ? "manual" : "auto" };
    if (v("ebook").trim()) cmd.engine.book = v("ebook").trim();
    if (v("epage")) cmd.engine.page = +v("epage");
    if (v("etopic").trim()) cmd.engine.topic = v("etopic").trim();
    return cmd;
  };
  document.addEventListener("change", e => {
    const f = e.target.closest && e.target.closest("[data-form=vorder]"); if (!f) return;
    if (e.target.name === "quote") { const qb2 = (QB && QB.items) || [], x = qb2[+e.target.value], inf = document.getElementById("vqinfo");
      if (inf) inf.innerHTML = x ? `القائل: <b>${esc(x["القائل"])}</b> • ${esc(x["الكتاب"])}، ${esc(x["المؤلف"])}${x["المحقق"] ? "، تحقيق " + esc(x["المحقق"]) : ""}، ${esc(x["الدار والطبعة"])}، ${esc(x["الصفحة"])} <a href="${esc(x["رابط الصفحة في المكتبة"] || "#")}">الصفحة</a>` : ""; }
    const sp = document.getElementById("vspec"); if (sp) sp.textContent = JSON.stringify(specOf(f), null, 1);
  });
  document.addEventListener("click", e => {
    const el = e.target.closest && e.target.closest("[data-act]"); if (!el) return;
    if (el.dataset.act === "vshare") { const u = el.dataset.u, t = el.dataset.t || "مقطع من مكتبة الدعوة"; if (navigator.share) navigator.share({ title: t, url: u }).catch(() => { }); else navigator.clipboard && navigator.clipboard.writeText(u).then(() => toast("نُسخ رابط المقطع.")); }
    if (el.dataset.act === "vplat") { const why = prompt("سبب الترشيح للنشر المنصّي (يُوثَّق في السجل):"); if (!why || !why.trim()) return; el.disabled = true;
      GH.editJSON("data/video/_list.json", o => { const v = o[el.dataset.b] && o[el.dataset.b][+el.dataset.k]; if (v) { v.plat = 1; v.platWhy = why.trim(); v.platAt = new Date().toISOString(); v.platBy = (typeof who === "function" ? who() : {}).role || ""; } return o; }, "فيديو: ترشيح للمنصات").then(() => { LIST = null; route(); }).catch(x => { el.disabled = false; toast("تعذّر: " + (x.message || x)); }); }
    if (el.dataset.act === "vunplat") { el.disabled = true;
      GH.editJSON("data/video/_list.json", o => { const v = o[el.dataset.b] && o[el.dataset.b][+el.dataset.k]; if (v) { delete v.plat; delete v.platWhy; delete v.platAt; delete v.platBy; } return o; }, "فيديو: إلغاء ترشيح المنصات").then(() => { LIST = null; route(); }).catch(x => { el.disabled = false; toast("تعذّر: " + (x.message || x)); }); }
    if (el.dataset.act === "etplsel") { const f = el.closest("[data-form=vorder]"); if (!f) return;
      const n = el.dataset.n, cur = f.elements.etpl.value, on = cur !== n;
      f.querySelectorAll(".tplcard").forEach(c => c.classList.toggle("on", on && c === el));
      f.elements.etpl.value = on ? n : "";
      if (on) { const tp = TPLCAT.find(x => x[0] === n); if (tp) { if (f.elements.ect) f.elements.ect.value = tp[1]; if (tp[3] && f.elements.epal) f.elements.epal.value = tp[3]; } }
      const pv = document.getElementById("vtplprev");
      if (pv) pv.innerHTML = on ? `<video src="${TPLVID(n)}" poster="${TPLIMG(n)}" controls muted loop autoplay playsinline style="width:100%;max-width:340px;border-radius:12px;margin-top:6px"></video><p class="mut">معاينة صامتة للقالب ${n} (T01–T06 لقطة ثابتة مؤقتة).</p>` : "";
      const sp = document.getElementById("vspec"); if (sp) sp.textContent = JSON.stringify(specOf(f), null, 1);
      return; }
    if (el.dataset.act === "vauto") { const f = el.closest("[data-form=vorder]"); if (!f) return;
      LAYERS.forEach(([k]) => { if (f.elements[k]) f.elements[k].value = ""; });
      if (f.elements.etpl) f.elements.etpl.value = ""; f.querySelectorAll(".tplcard").forEach(c => c.classList.remove("on")); const pv2 = document.getElementById("vtplprev"); if (pv2) pv2.innerHTML = "";
      f.dispatchEvent(new Event("change", { bubbles: true })); toast("كل الطبقات على «تلقائي»: قالب الموشن يقرر من نص القبس (قص الأسطر، المشاهد، الخلفيات، بطاقة المصدر)."); }
  });
  document.addEventListener("submit", async e => {
    const f = e.target.closest && e.target.closest("[data-form=vorder]"); if (!f) return; e.preventDefault(); e.stopImmediatePropagation();
    const st = document.getElementById("vst"); if (!GH.on) { st.textContent = "يحتاج مفتاح الإدارة المباشرة."; return; }
    const cmd = specOf(f);
    if (!cmd.quote && !cmd.text) { st.textContent = "اختر قبسًا أو اكتب نصًّا."; return; }
    if (cmd.kind === "free" && !(cmd.source["الكتاب"] && cmd.source["المؤلف"] && cmd.source["الصفحة"])) { st.textContent = "النص الحر يحتاج عزوًا كاملًا: الكتاب والمؤلف والصفحة (يُرفض بلاها عند خط الموشن)."; return; }
    const id = "ord" + Date.now().toString(36), at = new Date().toISOString(), by = (typeof who === "function" ? who() : {}).role || "";
    cmd.id = id; cmd.at = at; cmd.by = by;
    st.textContent = "جارٍ الإصدار…";
    try {
      await GH.put("data/video-orders/" + id + ".json", JSON.stringify(cmd, null, 1), "استوديو الموقع: أمر موشن " + (cmd.title || id).slice(0, 60));
      await GH.editJSON("data/video/_orders.json", o => { o = o && o.items ? o : { items: [] }; o.items.push({ id, at, by, st: "queued", file: "data/video-orders/" + id + ".json", spec: { title: cmd.title, sec: cmd.sec, ser: cmd.ser, ep: cmd.ep } }); return o; }, "استوديو الموقع: قيد أمر " + id);
      st.textContent = "✓ صدر الأمر " + id + " إلى data/video-orders/؛ يلتقطه خط الموشن وتظهر حالته هنا."; toast("صدر أمر الإنشاء."); studioView();
    } catch (err) { st.textContent = "تعذر: " + (err.message || err); }
  }, true);
  return { view: vidsView };
})();
