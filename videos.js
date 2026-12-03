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
  const url = (bid, f) => PROXY() ? location.origin + "/au/v/" + bid + "/" + f : "https://github.com/" + (CFG.repo || "dawah-library/sdsl-library") + "/releases/download/video-" + bid + "/" + f;
  const adm = () => (typeof isAdmin === "function" && isAdmin()) || (typeof Cloud !== "undefined" && Cloud.staff && Cloud.staff()) || (typeof can === "function" && (can("tala") || can("video")));
  const kidG = () => { const T = (typeof S !== "undefined" && S.tala) || {}; const k = (T.kids || []).find(x => x.id === T.cur) || (T.kids || [])[0]; return (k && k.g) || ""; };
  let cssd = false;
  const css = () => { if (cssd) return; cssd = true; const st = document.createElement("style"); st.textContent = ".vgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:12px}.vcard{display:block;background:var(--cd,#fff);border:1px solid var(--ln,#e5e0d5);border-radius:12px;overflow:hidden;text-decoration:none;color:inherit}.vcard video{width:100%;aspect-ratio:9/16;background:#000;display:block}.vcard.wide video{aspect-ratio:16/9}.vcinf{padding:8px 10px}.vcinf b{display:block;font-size:.9rem}.vcinf .mut{font-size:.75rem;display:block}.vordbtn.active{background:var(--ac,#0f3d33);color:#fff}"; document.head.appendChild(st); };
  const NAME = "مرئيات الموقع"; // الاسم باختيار المالك (٣ ديسمبر ٢٠٢٦)
  // التصنيف المعتمد من المالك (٣ ديسمبر ٢٠٢٦): التسميات النهائية تُعرض عليه في أول لقطة للركن قبل التعميم
  const SECS = [["qabasat", "قبسات من كتب"], ["aqwal", "أقوال السلف"], ["tarif", "تعريف بكتاب"], ["durus", "دروس"], ["cartoon", "أفلام كرتون"], ["siyar", "سير وتراجم"], ["shuruh", "شروح صوتية مرئية"], ["muna", "مناسبات"], ["bookvids", "فيديوهات الكتب"]];
  const secOf = (bid, v) => v.sec || (bid.startsWith("tala-") ? "cartoon" : "bookvids");
  const serOf = (bid, v) => v.ser || (bid.startsWith("tala-") ? "مقاطع الطلائع" : "فيديوهات الكتب");
  const secN = k => ((SECS.find(s => s[0] === k) || [])[1]) || k;
  let LIST = null;
  const list = async f => (LIST && !f) ? LIST : (LIST = await getj("data/video/_list.json", {}));
  const all = async () => Object.entries(await list()).flatMap(([bid, l]) => (l || []).map(v => Object.assign({ bid, sec: secOf(bid, v), ser: serOf(bid, v) }, v)))
    .filter(v => (v.ok || adm()) && !v.hide && !v.del && (v.g !== "g" || kidG() === "g" || adm()));
  const card = v => `<figure class="vcard${v.aspect === "16:9" ? " wide" : ""}" style="margin:0"><video controls preload="none" playsinline src="${esc(url(v.bid, v.f))}"></video>
    <figcaption class="vcinf"><b>${esc(v.t || "")}</b><span class="mut">${esc(secN(v.sec))} • ${esc(v.ser)}${v.ep ? " • حلقة " + toAr(v.ep) : ""} • ${toAr(Math.round((v.d || 0) / 60) || 1)} د${v.ok ? "" : ' • <em class="tag">بانتظار الاعتماد</em>'}</span>
    ${v.src && v.src.book ? `<span class="mut">📖 ${esc(v.src.book)}${v.src.pl ? " " + esc(v.src.pl) : ""}</span>` : ""}
    <span class="row" style="margin-top:4px"><button class="btn s" data-act="vshare" data-u="${esc(url(v.bid, v.f))}" data-t="${esc(v.t || "")}">⤴ مشاركة</button><a class="btn s" href="#/videos/${esc(v.bid)}">رابط المقطع</a></span></figcaption></figure>`;
  async function view(q, one) {
    css();
    if (one === "studio") return studioView(q);
    const L = await all();
    if (one) { const v = L.find(x => x.bid === one) || L.find(x => x.bid === one.replace(/^v-/, "")); if (v) { view(`<h2>🎬 ${esc(v.t || "مقطع")}</h2><div style="max-width:360px;margin:auto">${card(v)}</div><p><a href="#/videos">" + "← كل " + NAME + "</a></p>`); return; } }
    const sec = q.sec || "", ser = q.ser || "", ord = q.ord || "new";
    const inSec = L.filter(v => !sec || v.sec === sec);
    const sers = [...new Set(inSec.map(v => v.ser))];
    let out = inSec.filter(v => !ser || v.ser === ser);
    if (ord === "asc") out = out.slice().sort((a, b) => (a.ep || 0) - (b.ep || 0) || String(a.at || "").localeCompare(String(b.at || "")));
    else out = out.slice().reverse();
    view(`<h2>🎬 " + NAME + "</h2>
    <nav class="chips">${[["", "الكل"]].concat(SECS).map(([k, n]) => `<a class="chip${k === sec ? " on" : ""}" href="#/videos${k ? "?sec=" + k : ""}">${n} (${toAr(L.filter(v => !k || v.sec === k).length)})</a>`).join("")}</nav>
    ${sec && sers.length ? `<nav class="chips">${["", ...sers].map(sr => `<a class="chip${sr === ser ? " on" : ""}" href="#/videos?sec=${sec}${sr ? "&ser=" + encodeURIComponent(sr) : ""}">${sr ? esc(sr) : "كل السلاسل"}</a>`).join("")}</nav>` : ""}
    <p class="mut"><a class="btn s vordbtn${ord === "new" ? " active" : ""}" href="#/videos?${new URLSearchParams(Object.assign({}, q, { ord: "new" }))}">الأحدث</a> <a class="btn s vordbtn${ord === "asc" ? " active" : ""}" href="#/videos?${new URLSearchParams(Object.assign({}, q, { ord: "asc" }))}">من أول حلقة</a>${adm() ? ' <a class="btn s" href="#/videos/studio">🎛 استوديو الموقع</a> <a class="btn s" href="#/video">صفحة الفيديوهات (المراجعة)</a>' : ""}</p>
    <div class="vgrid">${out.map(card).join("") || '<p class="note">لا مقاطع هنا بعد؛ تُضاف تباعًا بإذن الله.</p>'}</div>`);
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
  const SIZES = { both: ["1080x1920", "1920x1080"], "9:16": ["1080x1920"], "16:9": ["1920x1080"], "1:1": ["1080x1080"], all: ["1080x1920", "1080x1080", "1920x1080"] };
  const ORDSTAT = { queued: "قيد الانتظار", rendering: "قيد التصيير", needs_audio: "بانتظار حصة الصوت (سيخرج صامتًا)", done: "اكتمل التصيير", failed: "تعذّر" };
  let QB = null;
  const qbank = async () => QB || (QB = await getj("data/video/quotes-bank.json", { items: [] }));
  const STTABS = [["motion", "القبسات والريل"], ["books", "فيديوهات الكتب"], ["tala", "مقاطع الطلائع"], ["approve", "الاعتماد والنشر"]];
  async function studioView(q) {
    css();
    if (!adm()) { view('<p class="note">استوديو الموقع للإدارة وفريقها.</p>'); return; }
    const st = (q && q.st) || "motion";
    const head = `<h2>🎛 استوديو الموقع</h2><p class="mut">الواجهة الموحدة لكل مسارات إنتاج الفيديو في الموقع: القبسات والريل (خط الموشن)، وفيديوهات الكتب، ومقاطع الطلائع — إنتاجًا وإدارةً واعتمادًا من مكان واحد، والمحركات القائمة تعمل تحته بلا تكرار ولا مسار موازٍ.</p><nav class="chips">${STTABS.map(([k, n]) => `<a class="chip${k === st ? " on" : ""}" href="#/videos/studio?st=${k}">${n}</a>`).join("")}</nav>`;
    if (st === "books") { view(head + '<div id="stvb" class="mut">جارٍ التحميل…</div>'); const el = document.getElementById("stvb"); try { if (typeof VIDX === "undefined") await loadScript("video.js"); await VIDX.view({}, el); el.className = ""; } catch (e) { el.textContent = "تعذر تحميل مسار فيديوهات الكتب."; } return; }
    if (st === "tala") { view(head + '<div id="stvt" class="mut">جارٍ التحميل…</div>'); const el = document.getElementById("stvt"); try { if (typeof TVID === "undefined") await loadScript("talavid.js"); await TVID.reqForm(el); el.className = ""; } catch (e) { el.textContent = "تعذر تحميل مسار الطلائع."; } return; }
    if (st === "approve") {
      const L2 = await list(true), ent = Object.entries(L2).flatMap(([id, l]) => (l || []).map((v, k) => Object.assign({ id, k }, v))), pend = ent.filter(v => !v.ok && !v.hide && !v.del).reverse(), appr = ent.filter(v => v.ok && !v.hide && !v.del).reverse();
      view(head + `<p class="mut">كل ما أنتجته المسارات الثلاثة وينتظر الاعتماد، من سجل الفيديو الموحد نفسه. الاعتماد والحذف هنا هما إجراءا صفحة الفيديوهات نفسهما.</p>` + (pend.length ? '<div class="vgrid">' + pend.map(v => `<figure class="vcard${v.aspect === "16:9" ? " wide" : ""}" style="margin:0"><video controls preload="none" playsinline src="${esc(url(v.id, v.f))}"></video><figcaption class="vcinf"><b>${esc(v.t || "")}</b><span class="mut">${esc(secN(secOf(v.id, v)))} • ${esc(v.ser || serOf(v.id, v))}${v.ep ? " • حلقة " + toAr(v.ep) : ""}</span><span class="row" style="margin-top:4px"><button class="btn s p" data-act="vidok" data-b="${esc(v.id)}" data-k="${v.k}">اعتماد ونشر</button><button class="btn s danger" data-act="viddel" data-b="${esc(v.id)}" data-f="${esc(v.f)}">🗑 حذف</button>${v.draft ? `<a class="btn s" href="#/video?d=${encodeURIComponent(v.draft)}">✂ مونتاج</a>` : ""}</span></figcaption></figure>`).join("") + '</div>' : '<p class="note">لا مقاطع بانتظار الاعتماد.</p>')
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
     <label>أو نص حر (يحمل علامة «يدوي»)</label><textarea name="freetext" rows="3"></textarea>
     <div class="row"><div><label>عزو النص الحر: الكتاب *</label><input name="sbook"></div><div><label>المؤلف *</label><input name="sauthor"></div><div><label>المحقق</label><input name="seditor"></div><div><label>الدار والطبعة</label><input name="spub"></div><div><label>الصفحة *</label><input name="spage" placeholder="ج2 ص109"></div></div>
     <p class="mut">النص الحر بلا عزو كامل (كتاب ومؤلف وصفحة) يُرفض إنتاجه عند خط الموشن — الحرفية والعزو شرط.</p></div>
    <div class="card"><b>٢) الطبقات</b> <button type="button" class="btn s" data-act="vauto">✨ حسب إبداع الموقع</button>
     ${LAYERS.map(([k, n, opts]) => `<label>${n}</label><select name="${k}"><option value="">تلقائي</option>${opts.map(([v2, l2]) => `<option value="${v2}">${l2}</option>`).join("")}</select>`).join("")}
     <div class="row"><div><label>القسم</label><select name="sec">${SECS.filter(x => x[0] !== "bookvids").map(([k, n]) => `<option value="${k}">${n}</option>`).join("")}</select></div><div><label>السلسلة</label><input name="ser" placeholder="مثل: من صيد الخاطر"></div><div><label>رقم الحلقة</label><input name="ep" type="number" min="1" style="width:80px"></div></div></div>
    <div class="card"><b>٣) المواصفة</b><pre id="vspec" class="mgreport" style="max-height:200px;overflow:auto">اختر قبسًا أو اكتب نصًّا…</pre>
     <div class="savebar"><button class="btn p">إصدار أمر إنشاء</button> <span id="vst" class="mut" role="status"></span></div></div></form>
    <h3>الأوامر السابقة</h3><div class="mglist">${orows.join("") || '<p class="note">لا أوامر بعد.</p>'}</div>
    <p><a href="#/videos">← ركن الفيديوهات القصيرة</a></p>`);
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
    if (el.dataset.act === "vauto") { const f = el.closest("[data-form=vorder]"); if (!f) return;
      LAYERS.forEach(([k]) => { if (f.elements[k]) f.elements[k].value = ""; });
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
  return { view };
})();
