/* قسم «تشجير الكتب»: خرائط ذهنية لكتب الدعوة بثلاثة مستويات (عام، متوسط للفصول، تفصيلي للموضوعات)،
   مع اختيار نطاق الصفحات، والتصدير صورةً أو PDF، والمشاركة. لا يُشجَّر كتاب إلا باختيار الإدارة، ولا يظهر للأعضاء إلا بعد اعتمادها. */
const TSJ = {
  raw: p => "https://raw.githubusercontent.com/" + (CFG.repo || "dawah-library/sdsl-library") + "/main/data/tashjir/" + p + "?t=" + Math.floor(Date.now() / 300e3),
  list: null, maps: new Map(),
  async index() { if (!this.list) { try { const r = await fetch(this.raw("_list.json")); this.list = r.ok ? await r.json() : {}; } catch (e) { this.list = {}; } } return this.list; },
  async map(id) { if (!this.maps.has(id)) this.maps.set(id, fetch(this.raw(id + ".json")).then(r => r.ok ? r.json() : null).catch(() => null)); return this.maps.get(id); }
};
// أنواع النقاط (من مولّد التشجير): تُعرض أيقونة لكل نوع، وتُصفّى الخريطة بها
const TJK = { "تعريف": "📖", "حكم": "⚖️", "دليل": "📜", "قاعدة": "📐", "شرط": "🔗", "قسم": "🗂️", "مثال": "💡", "تنبيه": "⚠️", "خلاف": "↔️", "فائدة": "✨", "رد": "🛡️" };
const TJC = ["#0f5c4d", "#b88a2e", "#6b4fa3", "#1f6f8b", "#a3462f", "#3c7a3b", "#8a5a2b", "#2f5e9e"];
// ألوان أنواع النقاط الدلالية في اللوحة البيانية (من قوالب المالك pack_02/pack_05): لون ثابت لكل نوع
const TJKT = { "نوع": "#1f6f8b", "تقسيم": "#1f6f8b", "قسم": "#1f6f8b", "أقسام": "#1f6f8b", "مثال": "#8a5a2b", "فائدة": "#2f5e9e", "أصل": "#2f5e9e", "قاعدة": "#3c7a3b", "تنبيه": "#b85c1e", "شبهة": "#a32e2e", "جواب": "#3c7a3b", "رد": "#3c7a3b", "نقد": "#8c2f39", "حكم": "#2b2b2b", "قيد": "#8a5a2b", "دليل": "#b88a2e", "تعريف": "#0f5c4d", "خلاف": "#6b4fa3", "شرط": "#1f6f8b" };
const tjKind = n => { if (n.k && TJKT[n.k]) return n.k; const m = String(n.t || "").match(/^(شبهة|جواب|نقد|تنبيه|فائدة|مثال|قاعدة|دليل|حكم|قيد|أصل|نوع|تقسيم|تعريف|خلاف|شرط|قسم|أقسام)(?=[\s:،])/); return m ? m[1] : ""; };
const ov = (p, a, z) => !p || !(a || z) || (p[1] >= (a || 1) && p[0] <= (z || 1e9));
function tjFilter(n, lvl, a, z, d = 0) {
  if (!ov(n.p, a, z) && d > 0) return null;
  const kids = d + 1 < lvl + 1 ? (n.c || []).map(c => tjFilter(c, lvl, a, z, d + 1)).filter(Boolean) : [];
  return Object.assign({}, n, { c: kids });
}
// المستويات: 1 عام (الأقسام والفصول) • 2 متوسط (+ الموضوعات) • 3 تفصيلي (+ النقاط)
// ترتيب العرض: الآية الواحدة تظهر مرة في الغصن (مع عدد مرات ورودها)، وتُجمع الأدلة في عقدة واحدة قابلة للطي
function tjPrep(n) {
  const kids = (n.c || []).map(tjPrep), ev = kids.filter(x => x.k === "دليل" && !(x.c && x.c.length)), rest = kids.filter(x => !ev.includes(x));
  if (!ev.length) return Object.assign({}, n, { c: rest });
  const seen = new Map(); ev.forEach(x => { const k = x.t; if (seen.has(k)) seen.get(k).n++; else seen.set(k, Object.assign({}, x, { n: 1 })); });
  const u = [...seen.values()].map(x => { const o = Object.assign({}, x); if (o.n > 1) o.s = "ورد " + toAr(o.n) + " مرات في هذا الموضع"; delete o.n; return o; });
  rest.push({ t: "📜 الأدلة: " + (typeof SK !== "undefined" ? SK.cnt(u.length, "دليل") : toAr(u.length)), k: "دليل", g: 1, c: u });
  return Object.assign({}, n, { c: rest });
}
function tjNode(n, d, ci, bid) {
  const col = TJC[ci % TJC.length], pg = Array.isArray(n.p) ? `ص ${toAr(n.p[0])}${n.p[1] && n.p[1] !== n.p[0] ? "–" + toAr(n.p[1]) : ""}` : n.p ? "ص " + toAr(n.p) : "";
  const pp = Array.isArray(n.p) ? n.p[0] : n.p, flag = n.v === 0 ? ' <span class="tjflag" title="العبارة لم تُطابق نص الصفحة">؟</span>' : n.r === "bad" ? ' <span class="tjflag">!</span>' : "";
  if (n.b) bid = n.b; // خرائط العلوم: كل غصن يشير إلى كتابه
  const go = n.u ? `<a class="tjp" href="${esc(n.u)}">${esc(n.ul || "افتح")}</a>` : "";
  const kk = n.k && TJK[n.k] ? `<i class="tjk" title="${esc(n.k)}">${TJK[n.k]}</i>` : "";
  return `<li class="tjn d${d}${n.g ? " tjg" : ""}" style="--c:${col}"${n.k ? ` data-k="${esc(n.k)}"` : ""}><div class="tjcard">${go}${kk}${d === 1 && bid && (n.c || []).some(x => !x.g) ? `<button class="tjbd" data-act="tjboard" data-p="${ci}" title="اعرض هذا الباب في اللوحة البيانية" aria-label="اعرض في اللوحة البيانية">▦</button>` : ""}${n.i && can("tashjir") ? `<button class="tjed" data-act="tjedit" data-i="${n.i}" aria-label="تعديل الغصن">✎</button>` : ""}<b>${esc(n.t || "")}${flag}</b>${n.s ? `<p>${esc(n.s)}</p>` : ""}${n.q ? `<q>${esc(n.q)}</q>` : ""}${pp ? `<a class="tjp" href="#/book/${esc(bid)}/${pp}">${pg}</a>` : ""}</div>${n.c && n.c.length ? `<ul>${n.c.map((c, i) => tjNode(c, d + 1, d === 0 ? i : ci, bid)).join("")}</ul>` : ""}</li>`;
}
/* خرائط العلوم التفاعلية (ب7-27 … ب7-44): تُبنى من محتوى المكتبة الفعلي — موضوعات الكتب والمقالات والمتون وفهارس الكتب —
   فكل غصن رابط إلى كتاب أو باب بصفحته أو مقال، ولا تُنشأ علاقة علمية لم ترد في تصنيف المكتبة أو فهارس كتبها (ب7-42). */
const TJ_SCI = [["aqeeda", "العقيدة", /عقيد|توحيد|إيمان/], ["fiqh", "الفقه", /^الفقه|فقه|الصيام|الصلاة|الحج|الزكاة|الطهارة|المعاملات/], ["usul", "أصول الفقه", /أصول الفقه|القواعد الفقهية/], ["hadith", "الحديث وعلومه", /حديث|السنة/], ["quran", "علوم القرآن والتفسير", /قرآن|تفسير|تجويد|تلاوة/], ["lugha", "اللغة العربية", /لغة|نحو|معاجم|صرف|بلاغة|أدب/], ["tarbiya", "التربية والفكر والتاريخ", /تزكية|رقائق|تربية|أسرة|فكر|منهج|تاريخ|سيرة|تراجم|آداب|أذكار/]];
function tjScience(k) {
  const S = TJ_SCI.find(x => x[0] === k); if (!S) return null;
  const bt = lib.topics.filter(t => t.for !== "articles" && S[2].test(t.name)), at = lib.topics.filter(t => t.for === "articles" && S[2].test(topicLabel(t)));
  const books = t => lib.books.filter(b => !isArt(b) && !VOL2(b) && inTopic(b, t.id) && (b.col || "dawah") !== "ithra");
  const bnode = b => ({ t: b.setTitle || b.title, s: (A(b.authorId).name || "") + (b.set ? " • " + (typeof SK !== "undefined" ? SK.cnt(b.vols || 1, "مجلد") : toAr(b.vols || 1) + " مجلدات") : b.n ? " • " + toAr(b.n) + " صفحة" : ""), b: b.id, p: 1, c: (b.toc || []).filter(x => !x.l || x.l === 1).slice(0, 8).map(x => ({ t: x.t, p: x.p })) });
  const col = c => ({ t: c === "dawah" ? "كتب مشايخ الدعوة" : "المتون والمراجع (المكتبة العامة)", c: bt.map(t => ({ t: t.name, c: books(t).filter(b => (b.col || "dawah") === c).sort((x, y) => (x.n || 0) - (y.n || 0)).slice(0, 12).map(bnode) })).filter(x => x.c.length) });
  const arts = at.map(t => { const l = lib.books.filter(b => isArt(b) && inTopic(b, t.id) && (b.col || "dawah") !== "ithra"); return { t: topicLabel(t), s: typeof SK !== "undefined" ? SK.cnt(l.length, "مادة") : toAr(l.length) + " مادة", u: "#/articles?t=" + t.id, ul: "كل المقالات", c: l.slice(-6).reverse().map(b => ({ t: b.title, b: b.id, p: 1 })) }; }).filter(x => x.c.length).slice(0, 8);
  const root = { t: S[1], s: "خريطة من محتوى المكتبة: الكتب بأبوابها، والمقالات بموضوعاتها", c: [col("turath"), col("dawah"), arts.length ? { t: "مقالات وفتاوى", c: arts } : null].filter(x => x && x.c && x.c.length) };
  return root;
}
/* اللوحة البيانية الحية (طلب المالك 66600052): بطاقات مرقمة بألوان الأبواب على ورق عاجي بإطار مزدوج،
   شريط مقتبس لكل بطاقة، نقاط ملونة بحسب نوعها الدلالي، وكل نقطة تُبرز موضعها في الشجرة ورقم صفحتها يفتح نص الكتاب.
   مبنية على حقول المخطط الحالي (t/q/p/k) وتقبل الحقول الجديدة عند وصول مخطط v3. */
const tjPg = n => Array.isArray(n.p) ? `ص ${toAr(n.p[0])}${n.p[1] && n.p[1] !== n.p[0] ? "–" + toAr(n.p[1]) : ""}` : n.p ? "ص " + toAr(n.p) : "";
function tjIgBoard(tree, id) {
  const roots = tree.c || [], sci = String(id || "").startsWith("m:");
  const bullet = (k, path, col, bid0) => {
    if (k.g) return `<li class="tjbg"><button type="button" class="tjbi" data-act="tjfocus" data-p="${path}" style="--kc:#8a7a3e">${esc(k.t)}</button></li>`;
    const kd = tjKind(k), kc = kd ? TJKT[kd] : col, bid = k.b || bid0, pp = Array.isArray(k.p) ? k.p[0] : k.p;
    let txt = esc(k.t || "");
    if (kd && String(k.t || "").startsWith(kd)) txt = `<b class="tjkw" style="color:${kc}">${esc(kd)}</b>${esc(String(k.t).slice(kd.length))}`;
    else if (kd) txt = `<b class="tjkw" style="color:${kc}">${esc(kd)}:</b> ${txt}`;
    const subs = (k.c || []).filter(x => !x.g).length;
    return `<li><button type="button" class="tjbi" data-act="tjfocus" data-p="${path}" style="--kc:${kc}">${txt}</button>${k.q ? `<q class="tjbiq">${esc(k.q)}</q>` : ""}${subs ? `<span class="mut tjbs">${toAr(subs)} فروع</span>` : ""}${bid && pp ? `<a class="tjp" href="#/book/${esc(bid)}/${pp}">${tjPg(k)}</a>` : ""}</li>`; };
  let bn = 0;
  const secs = roots.map((r, ri) => { const fs = (r.c || []).filter(x => !x.g); if (!fs.length) return ""; bn++;
    const col = TJC[(bn - 1) % TJC.length], bid0 = sci ? "" : id;
    const deep = fs.some(f => (f.c || []).filter(x => !x.g).length);
    let body;
    if (deep) { let fn = 0;
      body = fs.map((f, fi) => { fn++;
        const bl = (f.c || []).map((k, ki) => bullet(k, `${ri}.${fi}.${ki}`, col, bid0)).join("");
        return `<article class="tjbc" id="tjbc-${ri}-${fi}" style="--bc:${col}"><header><i>${toAr(fn)}</i><h3>${esc(f.t)}</h3></header>${f.q ? `<blockquote class="tjbq">«${esc(f.q)}» <span>${tjPg(f)}</span></blockquote>` : ""}${bl ? `<ul class="tjbl">${bl}</ul>` : ""}</article>`; }).join("");
    } else {
      body = `<article class="tjbc" id="tjbc-${ri}" style="--bc:${col}"><header><i>${toAr(bn)}</i><h3>${esc(r.t)}</h3></header>${r.q ? `<blockquote class="tjbq">«${esc(r.q)}» <span>${tjPg(r)}</span></blockquote>` : ""}<ul class="tjbl">${fs.map((k, ki) => bullet(k, `${ri}.${ki}`, col, bid0)).join("")}</ul></article>`;
      return `<section class="tjsec" id="tjbs-${ri}">${body}</section>`;
    }
    return `<section class="tjsec" id="tjbc-${ri}"><h2 class="tjsech" style="--bc:${col}"><button type="button" class="tjbi2" data-act="tjfocus" data-p="${ri}"><i>${toAr(bn)}</i> ${esc(r.t)}</button>${tjPg(r) ? `<span class="tjsecp">${tjPg(r)}</span>` : ""}</h2>${body}</section>`; }).join("");
  return `<div class="tjboard"><div class="tjbf"><div class="tjbfh"><b>${esc(tree.t)}</b><span class="mut">لوحة بيانية تفاعلية: اضغط أي نقطة لإبراز موضعها في الشجرة، ورقم الصفحة يفتح نص الكتاب</span></div>${secs || '<p class="mut">لا أبواب بفصول في هذا النطاق.</p>'}</div></div>`;
}
/* متنوع حي: يجمع القوائم والشعاعية واللوحة البيانية بالتناوب بين الأبواب (66601065) */
function tjMixBoard(tree, id) {
  const roots = (tree.c || []).filter(r => (r.c || []).length), names = ["قوائم", "شعاعية", "اللوحة البيانية"];
  const oldColl = TJS.coll; TJS.coll = new Set();
  const out = roots.map((r, i) => { const m = i % 3; let inner = "";
    if (m === 0) inner = `<ul class="tj">${tjNode(r, 0, 0, id)}</ul>`;
    else if (m === 1) inner = tjRadial(Object.assign({}, r));
    else inner = tjIgBoard(Object.assign({}, tree, { c: [r] }), id);
    return `<section class="tjmx"><h3 class="tjmxt"><span class="chip">${names[m]}</span>${esc(r.t)}</h3>${inner}</section>`; }).join("");
  TJS.coll = oldColl;
  return `<div class="tjmix">${out}</div>`;
}
/* «اللوحة الشجرية الجامعة» على نمط ملصقات المتون (طلب المدير ٦ ديسمبر، لوحة «إرشاد ذوي العقول»):
   العنوان في الرأس، والأقسام العليا أفقية بموصلات مرفقية، والأطراف قوائم رأسية بسهام على عمود.
   المستويات: ١ إطار أخضر، ٢ عنوان عنابي بذهبي، ٣ صندوق كحلي، ٤ فما دون نص بسهم. مشتركة بين العرض والتصدير. */
const TJPO_CSS = `.po{--ln:#3d4a45;background:#fbf8f0;color:#1f2a27;font-family:"IBM Plex Sans Arabic",sans-serif;padding:18px 22px 22px;border:1px solid #e3dccb;border-radius:14px;width:max-content;min-width:100%;box-sizing:border-box;direction:rtl;line-height:1.45}
.po-h{text-align:center;margin:0 auto 4px}.po-h h2{font-family:Amiri,serif;font-size:2.1em;color:#7a1f2b;margin:0;line-height:1.35}
.po-h p{display:inline-block;margin:6px 0 0;padding:3px 26px;background:#2f6b3a;color:#fff;font-size:.9em;clip-path:polygon(0 0,100% 0,calc(100% - 12px) 50%,100% 100%,0 100%,12px 50%)}
.po-nd{display:flex;flex-direction:column;align-items:center}
.po-l{display:inline-block;max-width:21ch;text-align:center;font-weight:700;position:relative;z-index:1;overflow-wrap:break-word}
.po-d1{border:2px solid #2f6b3a;color:#24572e;background:#fff;border-radius:999px;padding:4px 16px;font-size:1.1em;font-family:Amiri,serif}
.po-d2{background:#7a1f2b;color:#fbe7b0;border-radius:8px;padding:3px 12px}
.po-d3{background:#1f3f73;color:#fff;border-radius:8px;padding:2px 10px;font-size:.95em}
.po-d4{font-weight:500;text-align:start;font-size:.93em;max-width:26ch}
.po-p{font-size:.74em;font-weight:400;margin-inline-start:6px;color:inherit;text-decoration:none;white-space:nowrap}
.po-l a{color:inherit;text-decoration:none}.po-b{all:unset;cursor:pointer}.po-b:focus-visible,.po-l a:focus-visible{outline:2px solid #b88a2e;outline-offset:2px}
.po-kw{font-weight:700}
.po-hz{display:flex;list-style:none;margin:0;padding:16px 0 0;position:relative}
.po-hz::before{content:"";position:absolute;top:0;left:50%;height:16px;border-left:2px solid var(--ln)}
.po-hz>li{flex-shrink:0;position:relative;padding:16px 7px 0;display:flex;flex-direction:column;align-items:center}
.po-hz>li::before{content:"";position:absolute;top:0;left:0;right:0;border-top:2px solid var(--ln)}
.po-hz>li:first-child::before{right:50%}.po-hz>li:last-child::before{left:50%}.po-hz>li:only-child::before{display:none}
.po-hz>li::after{content:"";position:absolute;top:0;left:50%;height:16px;border-left:2px solid var(--ln)}
.po-gr{display:flex;flex-wrap:wrap;justify-content:center;align-items:flex-start;gap:20px 12px;list-style:none;margin:16px 0 0;padding:0;border-top:2px solid var(--ln);position:relative;max-width:var(--pow,1500px)}.po-gr::before{content:"";position:absolute;top:-18px;left:50%;height:16px;border-left:2px solid var(--ln)}.po-gr>li{position:relative;padding-top:14px;display:flex;flex-direction:column;align-items:center}.po-gr>li::before{content:"";position:absolute;top:0;left:50%;height:14px;border-left:2px solid var(--ln)}
.po-vl{list-style:none;margin:6px 0 0;padding:0;position:relative}
.po-vl>li{position:relative;margin-inline-start:6px;padding:3px 17px 3px 0}
.po-vl>li:not(:last-child){border-inline-start:2px solid var(--ln)}
.po-vl>li::before{content:"";position:absolute;inset-inline-start:-2px;top:0;height:calc(3px + .78em);width:9px;border-inline-start:2px solid var(--ln);border-bottom:2px solid var(--ln)}
.po-vl>li:first-child::before{top:-6px;height:calc(9px + .78em)}
.po-vl>li::after{content:"";position:absolute;inset-inline-start:6px;top:calc(3px + .78em - 3px);border-top:4px solid transparent;border-bottom:4px solid transparent;border-inline-end:6px solid var(--ln)}
.po-vl>li>.po-nd{align-items:flex-start}
.po-pg{page-break-after:always;break-after:page;position:relative;box-sizing:border-box;padding:8mm 8mm 13mm;display:flex;align-items:center;justify-content:center;overflow:hidden;background:#fff}
.po-pg>.po{flex-shrink:0;min-width:0}.po-ft{position:absolute;bottom:3mm;inset-inline:8mm;display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:8.5pt;color:#5b6b66}.po-ft a{color:#5b6b66}.po-ft svg{width:10mm;height:10mm}`;
function tjPoTree(tree, o) {
  o = o || {}; const maxD = o.maxD || 9;
  const lab = (n, d, path) => { let t = esc(n.t || ""); const kd = d >= 4 && typeof tjKind === "function" ? tjKind(n) : "";
    if (kd) t = String(n.t || "").startsWith(kd) ? `<b class="po-kw" style="color:${TJKT[kd]}">${esc(kd)}</b>${esc(String(n.t).slice(kd.length))}` : `<b class="po-kw" style="color:${TJKT[kd]}">${esc(kd)}:</b> ${t}`;
    const pg = tjPg(n), bu = o.b ? o.b(n) : ""; return (o.a ? o.a(n, t, path) : t) + (pg ? (bu ? `<a class="po-p" href="${esc(bu)}">${pg}</a>` : `<span class="po-p">${pg}</span>`) : ""); };
  const node = (n, d, path, leafy) => {
    const kids = d >= maxD ? [] : (n.c || []).map((k, i) => [k, i]).filter(x => !x[0].g);
    const deep = d + 1 < maxD && kids.some(([k]) => (k.c || []).some(x => !x.g));
    const W = o.wrap ? 3 : 4, kind = !kids.length ? "" : d === 0 ? ((kids.length > (o.wrap ? 1 : 2) && deep) || kids.length > 6 ? "gr" : "hz") : d <= 2 && deep && kids.length >= 2 ? (kids.length > W ? "gr" : "hz") : "vl"; // في الموقع تلتف الصفوف على عرض الشاشة
    const lis = kids.map(([k, i]) => `<li>${node(k, d + 1, path === "" ? String(i) : path + "." + i, kind === "vl")}</li>`).join("");
    const lv = leafy && !kids.length ? 4 : Math.min(d, 4); // الطرف في قائمة نصٌّ بسهم، والصناديق لما تفرّع
    return d === 0 ? `<ul class="po-${kind || "hz"}">${lis}</ul>` : `<div class="po-nd"><span class="po-l po-d${lv}">${lab(n, lv, path)}</span>${kind ? `<ul class="po-${kind}">${lis}</ul>` : ""}</div>`; };
  return `<div class="po"><header class="po-h"><h2>${esc(o.title || tree.t || "")}</h2>${o.sub ? `<p>${esc(o.sub)}</p>` : ""}</header>${node(tree, 0, o.root || "")}</div>`;
}
// الجذر الواحد (كـ«فصول أخرى») لا يُفرد بطبقة: تُرفع فروعه إلى رأس اللوحة
function tjPoLift(tree, root) { let t = tree, p = root || "";
  for (let g = 0; g < 3; g++) { const ks = (t.c || []).map((k, i) => [k, i]).filter(x => !x[0].g); if (ks.length !== 1 || !(ks[0][0].c || []).some(x => !x.g)) break; t = { t: tree.t, c: ks[0][0].c, p: ks[0][0].p }; p = p === "" ? String(ks[0][1]) : p + "." + ks[0][1]; }
  return [t, p]; }
const tjPoCnt = n => (n.c || []).filter(x => !x.g).reduce((a, k) => a + tjPoCnt(k), 1);
// ملاءمة اللوحة لصفحتها (الطباعة) أو لعرض الحاوية (الموقع)
function tjPoFit(pg, onlyW) {
  const po = pg && pg.querySelector(".po"); if (!po) return; po.style.zoom = "";
  const cs = getComputedStyle(pg), W = pg.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), H = pg.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  const gr = po.querySelector(".po-gr");
  if (onlyW) { if (gr) po.style.setProperty("--pow", Math.max(300, W - 48) + "px"); const s = Math.max(.7, Math.min(1, W / po.scrollWidth)); if (s < .99) po.style.zoom = String(+s.toFixed(3)); return; }
  if (gr) { let best = [0, 0]; for (let w = 450; w <= 3600; w += 150) { po.style.setProperty("--pow", w + "px"); const s = Math.min(W / po.scrollWidth, H / po.scrollHeight); if (s > best[0] + .005) best = [s, w]; } po.style.setProperty("--pow", best[1] + "px"); } // عرض الشبكة الذي يملأ شكل الصفحة بأكبر خط
  const s = Math.min(W / po.scrollWidth, H / po.scrollHeight, 1.7); if (Math.abs(s - 1) > .01) po.style.zoom = String(+s.toFixed(3));
}
function tjPoBoard(tree, id) {
  if (!document.getElementById("tjpocss")) { const st = document.createElement("style"); st.id = "tjpocss"; st.textContent = TJPO_CSS; document.head.appendChild(st); }
  const sci = String(id || "").startsWith("m:");
  const a = (n, t, path) => `<button type="button" class="po-b" data-act="tjfocus" data-p="${path}">${t}</button>`;
  const b = n => { const p = Array.isArray(n.p) ? n.p[0] : n.p, bid = n.b || (sci ? "" : id); return bid && p ? `#/book/${bid}/${p}` : ""; };
  let au = ""; try { const bk = !sci && typeof B === "function" ? B(id) : null; au = bk && bk.a && typeof A === "function" && A(bk.a) ? A(bk.a).name : ""; } catch (e) { }
  const L = tjPoLift(tree, "");
  return `<div class="tjpo"><p class="mut tjpon">لوحة شجرية جامعة على نمط ملصقات المتون: اضغط أي عنوان لإبراز موضعه في شجرة القوائم، ورقم الصفحة يفتح نص الكتاب. تُصدَّر من «تحميل» ← «لوحة شجرية».</p><div class="tjpos">${tjPoTree(L[0], { a, b, wrap: 1, root: L[1], title: tree.t, sub: au ? "تشجير كتاب " + au : "لوحة شجرية جامعة" })}</div></div>`;
}
function tjPosterDoc(T, size, noprint, lv, font) {
  lv = +lv || 3; const DIM = { A5: [210, 148], A4: [297, 210], A3: [420, 297], A2: [594, 420], A1: [841, 594], S: [297, 167] }[size] || [420, 297];
  const tree = lv < 3 ? tjPrep(tjFilter({ t: T.m.t, s: T.m.s, p: T.m.p, c: T.m.c }, lv + 1, T.a, T.z)) : (T.full || T.tree), roots = tree.c || [];
  const ORIG = (typeof CFG !== "undefined" && CFG.siteUrl ? CFG.siteUrl : location.origin).replace(/\/+$/, ""), // روابط مطلقة بنطاق الموقع الرسمي
    BID = String(T.id).startsWith("m:") ? "" : T.id, LIVE = `${ORIG}/tashjir/${T.id}`;
  const a = (n, t, path) => `<a href="${esc(LIVE + "?lvl=3&focus=" + path)}">${t}</a>`;
  const b = n => { const p = Array.isArray(n.p) ? n.p[0] : n.p, bid = n.b || BID; return bid && p ? `${ORIG}/book/${bid}/${p}` : ""; };
  let au = ""; try { const bk = BID && typeof B === "function" ? B(BID) : null; au = bk && bk.a && typeof A === "function" && A(bk.a) ? A(bk.a).name : ""; } catch (e) { }
  const ff = font ? `.po,.po-h h2,.po-d1{font-family:"${font}",Amiri,serif}` : "";
  const ft = (u, txt) => `<footer class="po-ft"><span>${esc(SITENAME || "")} • ${esc(txt)} • <a href="${esc(u)}">النسخة التفاعلية: كل عنوان يفتح موضعه</a></span>${typeof tjQRSvg === "function" ? tjQRSvg(u, 48) : ""}</footer>`;
  const [LT, LP] = tjPoLift(tree, ""), CAP = { A5: 14, A4: 26, A3: 52, A2: 105, A1: 210, S: 22 }[size] || 52; // سعة اللوحة بعدد العناوين قبل أن يصغر الخط عن القراءة
  const pages = [], kp = i => LP === "" ? String(i) : LP + "." + i, main = (LT.c || []).map((r, i) => [r, i]).filter(x => (x[0].c || []).some(k => !k.g));
  const pg = (inner, u, txt) => pages.push(`<section class="pg po-pg" style="width:${DIM[0]}mm;height:${DIM[1]}mm">${inner}${ft(u, txt)}</section>`);
  // وحدات اللوحات: القسم الذي يتسع يبقى كاملًا، والأكبر يُقسم عند فروعه، ثم تُجمع الأقسام الصغيرة المتتالية في لوحة واحدة
  const units = []; main.forEach(([r, i], k) => { const n = tjPoCnt(r); if (n <= CAP) return units.push({ n, r, i, part: "" });
    const ks = (r.c || []).map((x, j) => [x, j]).filter(x => !x[0].g), ch = []; let cur = [], m = 1;
    ks.forEach(x => { const c = tjPoCnt(x[0]); if (cur.length && m + c > CAP) { ch.push([cur, m]); cur = []; m = 1; } cur.push(x); m += c; }); if (cur.length) ch.push([cur, m]);
    ch.forEach(([g, m], gi) => { const c = []; g.forEach(([x, j]) => c[j] = x); units.push({ n: m, r: Object.assign({}, r, { c: Array.from(c, x => x || { g: 1 }) }), i, part: ch.length > 1 ? " (" + toAr(gi + 1) + "/" + toAr(ch.length) + ")" : "", solo: 1 }); }); });
  const groups = []; let G = null; units.forEach(u => { if (u.solo || !G || G.solo || G.n + u.n > CAP) { G = { n: u.n, us: [u], solo: u.solo }; groups.push(G); } else { G.n += u.n; G.us.push(u); } });
  const whole = groups.length <= 1 && tjPoCnt(LT) <= CAP;
  const nOv = (function c(n, d) { return d > 2 ? 0 : (n.c || []).filter(x => !x.g).reduce((a, k) => a + c(k, d + 1), 1); })(LT, 0);
  pg(tjPoTree({ t: LT.t, c: LT.c }, { a, b, maxD: whole ? 9 : nOv <= CAP ? 2 : 1, root: LP, title: T.m.t, sub: (au ? "تشجير كتاب " + au + " • " : "") + (whole ? "لوحة شجرية جامعة" : "اللوحة الجامعة للأقسام، وتفصيلها في " + toAr(groups.length) + " لوحات تالية") }), LIVE, "اللوحة الجامعة");
  if (!whole) groups.forEach((g, gi) => { const sub = "لوحة " + toAr(gi + 1) + " من " + toAr(groups.length) + " • " + T.m.t;
    if (g.us.length === 1) { const u = g.us[0]; pg(tjPoTree({ t: u.r.t, c: u.r.c }, { a, b, root: kp(u.i), title: u.r.t + u.part, sub: (tjPg(u.r) ? tjPg(u.r) + " • " : "") + sub }), LIVE + "?lvl=3&focus=" + kp(u.i), "القسم " + toAr(u.i + 1)); return; }
    const c = []; g.us.forEach(u => c[u.i] = u.r);
    pg(tjPoTree({ t: LT.t, c: Array.from(c, x => x || { g: 1 }) }, { a, b, root: LP, title: T.m.t, sub: "الأقسام " + toAr(g.us[0].i + 1) + "–" + toAr(g.us[g.us.length - 1].i + 1) + " • " + sub }), LIVE, "الأقسام " + toAr(g.us[0].i + 1) + "–" + toAr(g.us[g.us.length - 1].i + 1)); });
  const css = `@page{size:${DIM[0]}mm ${DIM[1]}mm;margin:0}body{margin:0}` + TJPO_CSS + ff;
  return `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><base href="${location.origin}/"><title>${esc(T.m.t)}</title><link rel="stylesheet" href="assets/fonts/fonts.css"><style>${css}</style>${pages.join("")}<script>${tjPoFit.toString()};onload=()=>document.fonts.ready.then(()=>{document.querySelectorAll(".po-pg").forEach(p=>tjPoFit(p));window.__pgdone=1;${noprint ? "" : "setTimeout(()=>print(),300)"}})<\/script></html>`;
}
/* خرائط الدروس (على نمط «الخريطة الذهنية للدرس» في كراسات المعلمين): جذع رأسي في الوسط عليه عنوان الدرس في صندوق متدرج،
   وبطاقات الفروع مرقمة ملونة يمينًا ويسارًا بالتناوب، لكل زوج نقطة وصل على الجذع، وتحت رأس البطاقة مسائلها نقاطًا.
   خريطة للكتاب كله، ثم خريطة لكل قسم (ولكل فصل كبير)؛ وفي الطباعة فهرس للخرائط وأزرار تنقل داخلية في كل صفحة. */
const TJKH_C = ["#ad5d17", "#23784a", "#2765ad", "#b73b37", "#7046b0", "#167a6f", "#86680c", "#a63469"];
const TJKH_CSS = `.kh{--sp:#1f4e8c;direction:rtl;color:#1d2b27;max-width:1000px;margin:0 auto;font-family:"IBM Plex Sans Arabic",Tajawal,sans-serif}
.kh-h{text-align:center;margin:0 0 16px}.kh-h h3{margin:0;font-family:Amiri,serif;font-size:1.65em;color:var(--sp);line-height:1.4}.kh-h p{margin:2px 0 0;font-size:.85em;color:#56645f}
.kh-b{display:grid;grid-template-columns:minmax(0,1fr) 170px minmax(0,1fr);gap:26px 0;position:relative;padding:10px 0}
.kh-b::before{content:"";position:absolute;top:0;bottom:0;left:50%;border-left:3px solid var(--sp);margin-left:-1.5px}
.kh-r{grid-column:1}.kh-l{grid-column:3}
.kh-c{position:relative;align-self:start;border:1.5px solid var(--c);border-radius:12px;background:#fff;background:color-mix(in srgb,var(--c) 8%,#fff);box-shadow:0 2px 0 color-mix(in srgb,var(--c) 28%,transparent)}
.kh-c h4{margin:0;background:var(--c);color:#fff;border-radius:10px 10px 0 0;padding:6px 12px;font-size:1.02em;line-height:1.45;display:flex;gap:8px;align-items:flex-start}
.kh-c h4>i{font-style:normal;flex:none;background:#fff;color:var(--c);border-radius:50%;width:1.55em;height:1.55em;display:inline-grid;place-items:center;font-size:.85em;margin-top:.1em}
.kh-c h4 a,.kh-c h4 button{all:unset;cursor:pointer;color:inherit}.kh-c h4 a:focus-visible,.kh-c h4 button:focus-visible{outline:2px solid #fff;outline-offset:2px}
.kh-c h4 small{font-weight:500;font-size:.72em;opacity:.92;margin-inline-start:auto;white-space:nowrap;padding-inline-start:6px}.kh-c h4 small a{text-decoration:underline}
.kh-c ul{margin:0;padding:7px 24px 9px 12px;font-size:.93em;line-height:1.7}.kh-c li::marker{color:var(--c)}.kh-c li.kh-m{list-style:none;color:#5b6b66;font-size:.9em}
.kh-c::before{content:"";position:absolute;top:17px;width:85px;border-top:2px solid var(--c)}.kh-r::before{left:-85px}.kh-l::before{right:-85px}
.kh-c::after{content:"";position:absolute;top:10px;width:12px;height:12px;border-radius:50%;background:var(--c);border:2.5px solid #fff;box-shadow:0 0 0 1px var(--c)}.kh-r::after{left:-93.5px}.kh-l::after{right:-93.5px}
.kh-root{grid-column:2;align-self:center;position:relative;z-index:1;margin:0 8px;background:linear-gradient(160deg,#2a62b2,#1f4e8c);color:#fff;border-radius:18px;padding:18px 10px;text-align:center;font-weight:800;font-size:1.12em;line-height:1.55;box-shadow:0 5px 12px rgba(31,78,140,.35);overflow-wrap:break-word}
.kh-pg{page-break-after:always;break-after:page;position:relative;box-sizing:border-box;padding:0 9mm 15mm;display:flex;flex-direction:column;background:#fff;overflow:hidden}
.kh-top{margin:0 -9mm 5mm;padding:2.6mm 9mm;background:linear-gradient(90deg,#1f4e8c,#3d7fd6);color:#fff;font-weight:700;font-size:11pt;text-align:center}
.kh-fit{flex:1;min-height:0;display:flex;align-items:flex-start;justify-content:center;overflow:hidden}.kh-fit>.kh{flex-shrink:0;width:100%}
.kh-nav{position:absolute;bottom:4mm;inset-inline:9mm;display:flex;gap:2.2mm;align-items:center;justify-content:center;border-top:1.2px solid #2f74c0;padding-top:2.4mm;font-size:9pt}
.kh-nav a,.kh-nav b{border-radius:99px;padding:1mm 4mm;text-decoration:none;color:#fff;background:#ad5d17;font-weight:700}.kh-nav b{background:#1f4e8c}.kh-nav .off{opacity:.35;pointer-events:none}.kh-nav .lv{background:#23784a}
.kh-ix{columns:2;column-gap:10mm;padding:0;margin:0;list-style:none;font-size:10.5pt;line-height:1.9}.kh-ix li{break-inside:avoid;border-bottom:1px dotted #c9d3dd}.kh-ix a{color:#1d2b27;text-decoration:none;display:grid;grid-template-columns:2.2em 1fr auto;gap:6px}.kh-ix a i{font-style:normal;color:#1f4e8c;font-weight:700;min-width:2.2em}.kh-ix a span{color:#2f74c0;white-space:nowrap;font-size:.9em}
.kh-ix .k0{font-weight:700;color:#1f4e8c}
@media (max-width:640px){.tjkh .kh-b{grid-template-columns:minmax(0,1fr);padding-inline-start:30px}.tjkh .kh-b::before{left:auto;right:12px;margin:0}.tjkh .kh-r,.tjkh .kh-l,.tjkh .kh-root{grid-column:1;grid-row:auto!important}.tjkh .kh-root{order:-1;margin:0}.tjkh .kh-c::before{left:auto;right:-17px;width:17px}.tjkh .kh-c::after{left:auto;right:-24px}}
.tjkh{padding:6px 0 18px}.tjkh .kh{margin-bottom:28px;background:#fffdf8;border-radius:16px;padding:16px 14px;border:1px solid #e3ddcf}.tjkhd{margin:4px 0 14px}.tjkhd summary{cursor:pointer;font-weight:700}.tjkhn{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 16px}.tjkhn a{font-size:.85rem;border:1px solid var(--ln,#d8dee6);border-radius:99px;padding:3px 10px;text-decoration:none;color:inherit}.tjkh .kh-sec{scroll-margin-top:70px}`;
// تقسيم الشجرة إلى خرائط: خريطة الكتاب (أقسامه)، ثم لكل قسم ذي فروع خريطته، ولكل فصل كبير (٣ فروع فأكثر لها مسائل) خريطته
function tjKhMaps(tree) {
  const [LT, LP] = tjPoLift(tree, ""), ks = n => (n.c || []).map((x, i) => [x, i]).filter(x => !x[0].g), maps = [], MX = 6;
  const add = (n, path, sub, lvl) => { const cs = ks(n); if (cs.length < 2) return;
    for (let i = 0; i < cs.length; i += MX) maps.push({ t: (n.t || "") + (cs.length > MX ? " (" + toAr(i / MX + 1) + "/" + toAr(Math.ceil(cs.length / MX)) + ")" : ""), n, cards: cs.slice(i, i + MX), off: i, path, sub, lvl }); };
  const P = (p, i) => p === "" ? String(i) : p + "." + i;
  add({ t: tree.t || LT.t, c: LT.c, p: LT.p }, LP, "خريطة الكتاب", 0);
  ks(LT).forEach(([r, i]) => { const rp = P(LP, i); add(r, rp, "القسم " + toAr(i + 1), 1);
    ks(r).forEach(([c, j]) => { const g = ks(c); if (g.length >= 3 && g.filter(([x]) => ks(x).length).length >= 2) add(c, P(rp, j), "القسم " + toAr(i + 1) + " • فصل " + toAr(j + 1), 2); }); });
  return maps.slice(0, 80);
}
// خريطة واحدة؛ o.a(n,t,path) يلف عنوان البطاقة برابط، وo.b(n) رابط صفحة الكتاب
function tjKhMap(m, o) {
  o = o || {}; const ks = n => (n.c || []).filter(x => !x.g), N = m.cards.length, rows = Math.ceil(N / 2);
  const cards = m.cards.map(([n, idx], j) => { const k = m.off + j, path = m.path === "" ? String(idx) : m.path + "." + idx, kids = ks(n), pg = tjPg(n), bu = o.b ? o.b(n) : "";
    return `<div class="kh-c ${j % 2 ? "kh-l" : "kh-r"}" style="--c:${TJKH_C[k % TJKH_C.length]};grid-row:${Math.floor(j / 2) + 1}"><h4><i>${toAr(k + 1)}</i><span>${o.a ? o.a(n, esc(n.t || ""), path) : esc(n.t || "")}</span>${pg ? `<small>${bu ? `<a href="${esc(bu)}">${pg}</a>` : pg}</small>` : ""}</h4>${kids.length ? `<ul>${kids.slice(0, 5).map(x => `<li>${esc(x.t || "")}</li>`).join("")}${kids.length > 5 ? `<li class="kh-m">و${toAr(kids.length - 5)} أخرى في التشجير الكامل</li>` : ""}</ul>` : ""}</div>`; }).join("");
  const rr = rows % 2 ? `${(rows + 1) / 2}` : `${rows / 2} / span 2`;
  return `<div class="kh"><header class="kh-h"><h3>${esc(o.title || "الخريطة الذهنية")}</h3>${o.sub ? `<p>${esc(o.sub)}</p>` : ""}</header><div class="kh-b">${cards}<div class="kh-root" style="grid-row:${rr}">${esc(m.t)}</div></div></div>`;
}
function tjKhCss() { if (!document.getElementById("tjkhcss")) { const st = document.createElement("style"); st.id = "tjkhcss"; st.textContent = TJKH_CSS; document.head.appendChild(st); } }
function tjKhBoard(tree, id) {
  tjKhCss(); const sci = String(id || "").startsWith("m:"), maps = tjKhMaps(tree);
  if (!maps.length) return `<div class="tjkh"><p class="mut">لا فروع كافية لرسم خرائط الدروس لهذا التشجير.</p></div>`;
  const a = (n, t, path) => `<button type="button" data-act="tjfocus" data-p="${path}">${t}</button>`;
  const b = n => { const p = Array.isArray(n.p) ? n.p[0] : n.p, bid = n.b || (sci ? "" : id); return bid && p ? `#/book/${bid}/${p}` : ""; };
  return `<div class="tjkh"><p class="mut tjpon">خرائط الدروس: خريطة للكتاب، ثم خريطة لكل قسم وفصل كبير؛ عنوان البطاقة يُبرز موضعه في شجرة القوائم، ورقم الصفحة يفتح نص الكتاب. تُصدَّر من «تحميل» ← «خرائط الدروس».</p>
  <details class="tjkhd"><summary>فهرس الخرائط (${toAr(maps.length)})</summary><nav class="tjkhn" aria-label="الخرائط">${maps.map((m, i) => `<a href="#tjkh${i}" data-act="tjkhgo" data-i="${i}">${toAr(i + 1)}. ${esc(m.t)}</a>`).join("")}</nav></details>
  ${maps.map((m, i) => `<section class="kh-sec" id="tjkh${i}">${tjKhMap(m, { a, b, title: i ? "الخريطة الذهنية للدرس" : "خريطة الكتاب", sub: m.sub })}</section>`).join("")}</div>`;
}
function tjKhFit(pg) { const f = pg && pg.querySelector(".kh-fit"), k = f && f.querySelector(".kh"); if (!k) return; k.style.zoom = ""; const s = Math.min(1.3, f.clientHeight / k.scrollHeight, f.clientWidth / k.scrollWidth); if (Math.abs(s - 1) > .01) k.style.zoom = String(+s.toFixed(3)); }
function tjKhDoc(T, size, noprint, lv, font) {
  lv = +lv || 3; const DIM = { A5: [148, 210], A4: [210, 297], A3: [297, 420], A2: [420, 594], A1: [594, 841], S: [297, 167] }[size] || [210, 297];
  const tree = lv < 3 ? tjPrep(tjFilter({ t: T.m.t, s: T.m.s, p: T.m.p, c: T.m.c }, lv + 1, T.a, T.z)) : (T.full || T.tree), maps = tjKhMaps(Object.assign({}, tree, { t: T.m.t }));
  const ORIG = (typeof CFG !== "undefined" && CFG.siteUrl ? CFG.siteUrl : location.origin).replace(/\/+$/, ""), BID = String(T.id).startsWith("m:") ? "" : T.id, LIVE = `${ORIG}/tashjir/${T.id}`;
  const first = {}; maps.forEach((m, i) => { if (!(m.path in first)) first[m.path] = i; });
  // عنوان البطاقة: إلى خريطتها في الملف إن كانت لها خريطة، وإلا إلى موضعها في النسخة التفاعلية
  const a = (n, t, path) => path in first ? `<a href="#kh${first[path] + 1}">${t}</a>` : `<a href="${esc(LIVE + "?lvl=3&focus=" + path)}">${t}</a>`;
  const b = n => { const p = Array.isArray(n.p) ? n.p[0] : n.p, bid = n.b || BID; return bid && p ? `${ORIG}/book/${bid}/${p}` : ""; };
  const ff = font ? `.kh,.kh-h h3{font-family:"${font}",Amiri,serif}` : "", NP = maps.length + 1;
  const nav = i => `<nav class="kh-nav"><a href="#kh0">الفهرس</a><a href="#kh1" class="${i === 1 ? "off" : ""}">خريطة الكتاب</a><a href="#kh${i - 1}" class="${i <= 0 ? "off" : ""}">السابق</a><b>${toAr(i + 1)}</b><a href="#kh${i + 1}" class="${i >= NP - 1 ? "off" : ""}">التالي</a><a class="lv" href="${esc(i ? LIVE + "?lvl=3&focus=" + maps[i - 1].path : LIVE)}">في الموقع</a></nav>`;
  const top = t => `<header class="kh-top">${esc(T.m.t)} .. ${esc(t)}</header>`;
  const sec = (i, inner) => `<section class="pg kh-pg" id="kh${i}" style="width:${DIM[0]}mm;height:${DIM[1]}mm">${inner}${nav(i)}</section>`;
  const pages = [sec(0, top("فهرس الخرائط") + `<div class="kh"><header class="kh-h"><h3>فهرس خرائط الدروس</h3><p>${toAr(maps.length)} خريطة • اضغط العنوان لتنتقل إلى خريطته، وفي كل صفحة أزرار للتنقل</p></header><ol class="kh-ix">${maps.map((m, i) => `<li><a href="#kh${i + 1}" class="${m.lvl ? "" : "k0"}"><i>${toAr(i + 1)}</i><b style="font-weight:inherit;padding-inline-start:${m.lvl * 1.2}em">${esc(m.t)}</b><span>${esc(tjPg(m.n) || "")}</span></a></li>`).join("")}</ol></div>`)]
    .concat(maps.map((m, i) => sec(i + 1, top(m.sub) + `<div class="kh-fit">${tjKhMap(m, { a, b, title: i ? "الخريطة الذهنية للدرس" : "خريطة الكتاب", sub: (tjPg(m.n) ? tjPg(m.n) + " • " : "") + m.sub })}</div>`)));
  const css = `@page{size:${DIM[0]}mm ${DIM[1]}mm;margin:0}body{margin:0}` + TJKH_CSS + ff;
  return `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><base href="${location.origin}/"><title>${esc(T.m.t)}</title><link rel="stylesheet" href="assets/fonts/fonts.css"><style>${css}</style>${pages.join("")}<script>${tjKhFit.toString()};onload=()=>document.fonts.ready.then(()=>{document.querySelectorAll(".kh-pg").forEach(p=>tjKhFit(p));window.__pgdone=1;${noprint ? "" : "setTimeout(()=>print(),300)"}})<\/script></html>`;
}
// هبوط عميق على عنصر في الشجرة الحية مع وميضه — يستعمله زر tjfocus وروابط PDF الخارجية (focus=مسار) (66673024)
function tjFocusPath(ps) {
  const pth = String(ps || "").split(".").map(Number); if (!pth.length || isNaN(pth[0])) return false; tjMode("ls");
  const w = $("#tjwrap"), ul0 = w && w.querySelector(".tj"); if (!ul0) return false;
  ul0.querySelectorAll("ul").forEach(u => u.hidden = false);
  let li = ul0.querySelector(":scope > li"); // الغصن الجذر (الكتاب)
  for (let i = 0; i < pth.length && li; i++) { const sub = li.querySelector(":scope > ul"); if (!sub) { li = null; break; } li = sub.querySelectorAll(":scope > li")[pth[i]]; }
  if (!li) return false;
  li.scrollIntoView({ block: "center", behavior: "smooth" }); const cd = li.querySelector(":scope > .tjcard"); if (cd) { cd.classList.remove("tjflash"); void cd.offsetWidth; cd.classList.add("tjflash"); }
  return true;
}
// التكبير والتصغير والسحب لكل الخرائط (ب7-39)
// طريقة العرض: خريطة ذهنية (افتراضية على الشاشات العريضة) أو قائمة متدرجة (الجوال)؛ تُحفظ على الجهاز
function tjMode(m) {
  const w = $("#tjwrap"), ul = w && w.querySelector(".tj"); if (!ul) return;
  if (!m) { const wide = matchMedia("(min-width:760px)").matches; try { m = localStorage.getItem(wide ? "tjmode" : "tjmode2"); } catch (e) { } let big = 0; if (!m && wide && window.__tj && window.__tj.tree) { let c = 0; (function w(n) { c++; (n.c || []).forEach(w); })(window.__tj.tree); big = c > 40; } m = m || (wide && !big ? "mm" : "ls"); } // الخريطة الكبيرة تبدأ قوائم (تفتح خريطةً بالزر) else try { localStorage.setItem(matchMedia("(min-width:760px)").matches ? "tjmode" : "tjmode2", m); } catch (e) { }
  ul.classList.toggle("mm", m === "mm"); w.classList.toggle("mmw", m === "mm"); ul.hidden = m === "rd" || m === "ig" || m === "mix" || m === "po" || m === "kh" || m === "bt";
  document.querySelectorAll("[data-act=tjmm],[data-act=tjls],[data-act=tjrd],[data-act=tjig],[data-act=tjmix],[data-act=tjpo],[data-act=tjkh],[data-act=tjbt]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.act === "tj" + m)));
  w.classList.toggle("rdw", m === "rd"); w.classList.toggle("igw", m === "ig" || m === "mix" || m === "po" || m === "kh" || m === "bt");
  const old = w.querySelector(".tjsvg"); if (old) old.remove();
  const oldB = w.querySelector(".tjboard,.tjmix,.tjpo,.tjkh,.tjbt"); if (oldB) oldB.remove();
  if ((m === "ig" || m === "mix") && window.__tj && window.__tj.tree) w.insertAdjacentHTML("beforeend", m === "ig" ? tjIgBoard(window.__tj.tree, window.__tj.id) : tjMixBoard(window.__tj.tree, window.__tj.id));
  if (m === "rd" && !TJS.init && window.__tj) { // الخريطة الكبيرة تبدأ مطوية عند الموضوعات، وتُفتح الأغصان بالضغط على «+»
    TJS.init = 1; let cnt = 0; (function c(n) { cnt++; (n.c || []).forEach(c); })(window.__tj.tree);
    if (cnt > 45) (function c(n, d, p) { if (d >= (cnt > 160 ? 1 : 2) && (n.c || []).length) TJS.coll.add(p); (n.c || []).forEach((x, i) => c(x, d + 1, p + "." + i)); })(window.__tj.tree, 0, "0");
  }
  if (m === "rd") { w.insertAdjacentHTML("beforeend", tjRadial(window.__tj && window.__tj.tree)); tjCenter(w); }
  const narrow = !matchMedia("(min-width:760px)").matches;
  if (m === "po" && window.__tj && window.__tj.tree) { w.insertAdjacentHTML("beforeend", tjPoBoard(window.__tj.tree, window.__tj.id)); const ps = w.querySelector(".tjpos"); if (ps) document.fonts.ready.then(() => tjPoFit(ps, true)); }
  if (m === "kh" && window.__tj && window.__tj.tree) w.insertAdjacentHTML("beforeend", tjKhBoard(window.__tj.tree, window.__tj.id));
  if (m === "bt" && window.__tj && window.__tj.tree && typeof IGC !== "undefined") { // البطاقات المعرفية (igcards.js): بطاقة إنفوجرافيك لكل باب وفصل
    w.insertAdjacentHTML("beforeend", '<div class="tjbt"></div>'); const T = window.__tj, bt = w.querySelector(".tjbt"), ttl = (T.m && T.m.t) || T.tree.t || "";
    const cards = IGC.fromTree(T.tree, { title: String(T.id).startsWith("m:") ? "" : ttl });
    if (!cards.length) bt.innerHTML = '<p class="mut">لا فروع كافية لبناء بطاقات لهذا التشجير.</p>';
    else IGC.gallery(bt, cards, { file: "بطاقات " + ttl, go: path => { if (path === "" || !tjFocusPath(path)) tjMode("ls"); } });
  }
  if (!TJS.cinit && m !== "ig" && m !== "mix" && m !== "po" && m !== "kh" && m !== "bt") { TJS.cinit = 1; ul.querySelectorAll(".tjg>ul").forEach(u => u.hidden = true); }
  if (narrow && m === "mm" && !TJS.minit) { TJS.minit = 1; ul.querySelectorAll(".tjn.d1>ul").forEach(u => u.hidden = true); } // الأدلة مطوية، والخريطة على الجوال تبدأ بالفصول
  if (m === "mm") { if (w._fit && !matchMedia("(min-width:760px)").matches) w._fit(); else tjMmStart(w, ul); }
}
function tjMmStart(w, ul) { w.scrollLeft = w.scrollWidth; const c = ul.querySelector(".tjn.d0>.tjcard"); if (c) { const r = c.getBoundingClientRect(), wr = w.getBoundingClientRect(); w.scrollTop += (r.top + r.height / 2) - (wr.top + Math.min(wr.height / 2, 220)); } } // يبدأ من الجذر
function tjZoom() {
  tjMode();
  const w = $("#tjwrap"); if (!w || w.dataset.z) return; w.dataset.z = 1; let sc = 1; const ul = w.querySelector(".tj");
  const set = v => { sc = Math.min(2.5, Math.max(0.25, v)); [ul, w.querySelector(".tjsvg")].filter(Boolean).forEach(x => { x.style.transform = ""; x.style.zoom = sc; }); const lb = $("#tjzl"); if (lb) lb.textContent = toAr(Math.round(sc * 100)) + "٪"; };
  w._fit = () => { if (!w.classList.contains("mmw")) return; ul.style.zoom = 1; const f = (w.clientWidth - 10) / ul.scrollWidth; if (f < 1) set(Math.max(.4, f)); else set(1); tjMmStart(w, ul); };
  w.insertAdjacentHTML("beforebegin", `<div class="row tjzoom"><button class="btn s" data-z="1.2" aria-label="تكبير">＋</button><span id="tjzl">١٠٠٪</span><button class="btn s" data-z="0.83" aria-label="تصغير">－</button><button class="btn s" data-z="0">ملاءمة</button></div>`);
  w.parentElement.querySelectorAll("[data-z]").forEach(bt => bt.onclick = () => +bt.dataset.z ? set(sc * +bt.dataset.z) : (w._fit ? w._fit() : set(1)));
  w.addEventListener("wheel", e => { if (!e.ctrlKey) return; e.preventDefault(); set(sc * (e.deltaY < 0 ? 1.1 : 0.9)); }, { passive: false });
  let drag = null; w.addEventListener("pointerdown", e => { if (e.target.closest("a,button")) return; drag = { x: e.clientX, y: e.clientY, l: w.scrollLeft, t: w.scrollTop }; });
  w.addEventListener("pointermove", e => { if (!drag) return; w.scrollLeft = drag.l - (e.clientX - drag.x); w.scrollTop = drag.t - (e.clientY - drag.y); });
  ["pointerup", "pointerleave"].forEach(ev => w.addEventListener(ev, () => drag = null));
  let pd = 0; w.addEventListener("touchmove", e => { if (e.touches.length !== 2) return; const d = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); if (pd) set(sc * d / pd); pd = d; }, { passive: true });
  w.addEventListener("touchend", () => pd = 0);
  if (!matchMedia("(min-width:760px)").matches) w._fit();
}
async function vTashjir(q, id) {
  if (id && id.startsWith("m:")) {
    const k = id.slice(2), tree = tjScience(k), S = TJ_SCI.find(x => x[0] === k); if (!tree) return view('<p class="note">الخريطة غير موجودة.</p>');
    view(`<p><a href="#/tashjir">← التشجير والخرائط</a></p><div class="tjhead"><h2>خريطة ${esc(S[1])}</h2><p class="mut">خريطة تفاعلية مبنية من محتوى المكتبة الفعلي: اضغط أي غصن لفتح الكتاب أو الباب أو المقال، وكبّر وصغّر واسحب للتنقل.</p></div>
     <nav class="chips">${TJ_SCI.map(([x, n]) => `<a class="chip${x === k ? " x" : ""}" href="#/tashjir/m:${x}">${esc(n)}</a>`).join("")}</nav>
     <div class="row tjtools"><span class="tjview" role="group" aria-label="طريقة العرض"><button data-act="tjls" aria-pressed="false">قوائم</button><button data-act="tjrd" aria-pressed="false">شعاعية</button><button data-act="tjmm" aria-pressed="false">خرائط ذهنية</button><button data-act="tjig" aria-pressed="false">اللوحة البيانية</button><button data-act="tjmix" aria-pressed="false">متنوع</button><button data-act="tjpo" aria-pressed="false">لوحة شجرية</button><button data-act="tjkh" aria-pressed="false">خرائط الدروس</button><button data-act="tjbt" aria-pressed="false">🖼 بطاقات معرفية</button></span><button class="btn s" data-act="tjall">طيّ/فتح الكل</button><button class="btn s" data-act="tjpng">⇩ صورة PNG</button><button class="btn s" data-act="tjshare">مشاركة</button>${typeof prBtn==="function"?prBtn("مقارنة"):""}</div>
     <p class="mut tjnote">الفروع من تصنيف المكتبة وفهارس الكتب نفسها، لا علاقات مستنتجة آليًا. لاقتراح تصحيح: «تواصل معنا».</p>
     ${tjBar(tree)}<div class="tjwrap" id="tjwrap"><ul class="tj">${tjNode(tree, 0, 0, "")}</ul></div>`);
    window.__tj = { m: tree, tree, id, lvl: 3 }; tjZoom(); return;
  }
  if (!id) {
    view(`<div class="cmhero tj"><div>${SecDef.head("tashjir")}</div></div>
     <h3>تشجير الكتب</h3><div id="tjbox" class="mut">جارٍ التحميل…</div>
     <details class="tjsci"><summary>خرائط العلوم من محتوى المكتبة (فهارس الكتب وتصنيف المقالات)</summary><div class="agrid">${TJ_SCI.map(([k, n]) => `<a class="acard2" href="#/tashjir/m:${k}"><span class="acov" style="${avHue(k)}"><i>🗺️</i><em>${esc(n)}</em></span><b>${esc(n)}</b><small class="mut">الكتب والمتون والمقالات</small></a>`).join("")}</div></details>`);
    const L = await TSJ.index(), staff = can("tashjir"), ids = Object.keys(L).filter(k => L[k].ok || staff);
    const box = $("#tjbox"); if (!box) return; box.className = "";
    box.innerHTML = (ids.length ? `<div class="agrid">${ids.map(k => { const b = B(k); return `<a class="acard2" href="#/tashjir/${k}">${typeof SK !== "undefined" ? SK.thumb("tashjir", b ? b.setTitle || b.title : L[k].t, b && typeof A === "function" ? A(b.authorId).name : "") : `<span class="acov" style="${avHue(k)}"><i>🌳</i><em>${esc((b ? b.setTitle || b.title : L[k].t).split(/\s+/).slice(0, 3).join(" "))}</em></span>`}<b>${esc(b ? b.setTitle || b.title : L[k].t)}</b><small class="mut">${typeof SK !== "undefined" ? SK.cnt(L[k].n || 0, "نقطة") : toAr(L[k].n || 0) + " نقطة"}${L[k].ok ? "" : " • معاينة للإدارة"}</small></a>`; }).join("")}</div>` : `<div class="card soon"><h3>قريبًا بإذن الله</h3><p>تُشجَّر كتب الدعوة تباعًا بعد تدقيق نصوصها ومطابقتها بالنسخ المصورة، وتختار الإدارة الكتب المعروضة.</p></div>`)
      + (staff ? tjAdminForm(L) : "");
    return;
  }
  const L = await TSJ.index(), inf = L[id] || {};
  if (!inf.ok && !can("tashjir")) return view('<p class="note">هذا التشجير غير منشور بعد.</p><p><a href="#/tashjir">← تشجير الكتب</a></p>');
  view('<p class="mut">جارٍ تحميل التشجير…</p>');
  const m = await TSJ.map(id); if (!m) return view('<p class="note">التشجير غير متاح.</p>');
  const lvl = Math.min(3, Math.max(1, +q.lvl || 2)), a = +q.from || 0, z = +q.to || 0, b = B(id);
  let tree = tjPrep(tjFilter({ t: m.t, s: m.s, p: m.p, c: m.c }, lvl + 1, a, z));
  const full = tjPrep(tjFilter({ t: m.t, s: m.s, p: m.p, c: m.c }, 4, a, z)), br = +q.branch || 0; if (br && tree.c && tree.c[br - 1]) tree = Object.assign({}, tree, { c: [tree.c[br - 1]] });
  const url = o => "#/tashjir/" + id + "?" + new URLSearchParams(Object.assign({ lvl, ...(a ? { from: a } : {}), ...(z ? { to: z } : {}) }, o));
  view(`<p><a href="#/tashjir">← تشجير الكتب</a></p><div class="tjhead"><h2>${esc(m.t)}</h2><p class="mut">${esc(m.a || "")}${inf.ok ? "" : " • معاينة للإدارة — غير منشور"}</p></div>
  ${br ? `<p class="note">تعرض هذه الصفحة الفرع رقم ${toAr(br)} فقط. <a href="#/tashjir/${id}?lvl=${lvl}">عرض الكتاب كله ←</a></p>` : ""}<div class="seg tjlvl">${[[1, "تشجير إجمالي"], [2, "تشجير متوسط"], [3, "تشجير كامل"]].map(([v, l]) => `<a href="${url({ lvl: v })}" class="${v === lvl ? "on" : ""}">${l}</a>`).join("")}</div>
  <details class="tjfilter"${a || z ? " open" : ""}><summary>🔎 تصفية بنطاق الصفحات</summary><form class="row tjrange" data-form="tjrange" data-id="${id}" data-lvl="${lvl}"><label>من صفحة <input name="a" type="number" min="1" value="${a || ""}"></label><label>إلى صفحة <input name="z" type="number" min="1" value="${z || ""}"></label><button class="btn s">عرض النطاق</button>${a || z ? `<a class="btn s" href="${url({ from: "", to: "" }).replace(/&?(from|to)=(&|$)/g, "")}">الكتاب كله</a>` : ""}</form></details>
  <div class="row tjtools"><span class="tjview" role="group" aria-label="طريقة العرض"><button data-act="tjls" aria-pressed="false">قوائم</button><button data-act="tjrd" aria-pressed="false">شعاعية</button><button data-act="tjmm" aria-pressed="false">خرائط ذهنية</button><button data-act="tjig" aria-pressed="false">اللوحة البيانية</button><button data-act="tjmix" aria-pressed="false">متنوع</button><button data-act="tjpo" aria-pressed="false">لوحة شجرية</button><button data-act="tjkh" aria-pressed="false">خرائط الدروس</button><button data-act="tjbt" aria-pressed="false">🖼 بطاقات معرفية</button></span><button class="btn s" data-act="tjpng">⇩ صورة PNG</button><button class="btn s" data-act="tjpdf">PDF (طباعة)</button><button class="btn s" data-act="tjshare">مشاركة</button><button data-mpkind="tj" data-b="${esc(id)}" data-lvl="${lvl}" data-from="${a || ""}" data-to="${z || ""}" title="انشر هذا التشجير بنطاقه ومستواه في مجتمع المكتبة">🌍 انشر في المجتمع</button>${typeof prBtn==="function"?prBtn("مقارنة"):""}<button class="btn s" data-act="tjall">طيّ/فتح الكل</button>${can("tashjir") ? `<button class="btn s" data-act="tjok" data-id="${id}" data-on="${inf.ok ? 0 : 1}">${inf.ok ? "إيقاف العرض" : "اعتماد العرض للأعضاء"}</button><button class="btn s" data-act="tjre" data-id="${id}">إعادة التشجير</button>` : ""}</div>
  <details class="card tjprintbox"><summary><b>🖨️ طباعة وشرائح للتدريس</b></summary>
  <p class="mut tjnote" style="margin:8px 0 4px">اختر نمط التحميل:</p><div class="tjmds">${[["ls", "قوائم", "فصول كل باب قوائم ملونة متدرجة المستويات", '<svg viewBox="0 0 64 40"><rect x="46" y="3" width="16" height="7" rx="3" fill="#0f5c4d"/><rect x="36" y="12" width="26" height="6" rx="3" fill="#3c7a3b"/><rect x="36" y="21" width="26" height="6" rx="3" fill="#3c7a3b"/><rect x="26" y="30" width="36" height="6" rx="3" fill="#8a5a2b"/></svg>'], ["rad", "شعاعية", "خريطة شعاعية لكل باب ثم تفصيل كل فصل", '<svg viewBox="0 0 64 40"><circle cx="32" cy="20" r="7" fill="#0f5c4d"/><circle cx="10" cy="8" r="4" fill="#3c7a3b"/><circle cx="54" cy="8" r="4" fill="#8a5a2b"/><circle cx="10" cy="32" r="4" fill="#6b4fa3"/><circle cx="54" cy="32" r="4" fill="#1f5f70"/><path d="M27 15 L13 10 M37 15 L51 10 M27 25 L13 30 M37 25 L51 30" stroke="#8a9892" stroke-width="1.6"/></svg>'], ["mm", "خرائط ذهنية", "خريطة ذهنية واحدة لكل باب بفصوله وفروعه", '<svg viewBox="0 0 64 40"><rect x="22" y="14" width="20" height="12" rx="4" fill="#0f5c4d"/><rect x="2" y="4" width="14" height="8" rx="3" fill="#3c7a3b"/><rect x="2" y="26" width="14" height="8" rx="3" fill="#8a5a2b"/><rect x="48" y="4" width="14" height="8" rx="3" fill="#1f5f70"/><rect x="48" y="26" width="14" height="8" rx="3" fill="#6b4fa3"/><path d="M22 17 L16 9 M22 23 L16 29 M42 17 L48 9 M42 23 L48 29" stroke="#8a9892" stroke-width="1.6"/></svg>'], ["ig", "اللوحة البيانية", "إنفوجرافيك عصري: خط زمني ملون مرقم بأيقونات", '<svg viewBox="0 0 64 40"><path d="M10 4 L10 36" stroke="#cfe0d8" stroke-width="3" stroke-dasharray="4 3"/><circle cx="10" cy="10" r="6" fill="#0f5c4d"/><circle cx="10" cy="24" r="6" fill="#8a5a2b"/><circle cx="10" cy="36" r="6" fill="#1f5f70"/><rect x="22" y="4" width="38" height="11" rx="5" fill="#0f5c4d22" stroke="#0f5c4d" stroke-width="1.5"/><rect x="22" y="18" width="38" height="11" rx="5" fill="#8a5a2b22" stroke="#8a5a2b" stroke-width="1.5"/><rect x="22" y="31" width="38" height="8" rx="4" fill="#1f5f7022" stroke="#1f5f70" stroke-width="1.5"/></svg>'], ["po", "لوحة شجرية", "لوحة جامعة على نمط ملصقات المتون: موصلات وأسهم، لوحة لكل باب", '<svg viewBox="0 0 64 40"><rect x="22" y="2" width="20" height="6" rx="3" fill="#7a1f2b"/><path d="M32 8v4M12 12h40M12 12v4M32 12v4M52 12v4" stroke="#3d4a45" stroke-width="1.5" fill="none"/><rect x="4" y="16" width="16" height="6" rx="3" fill="none" stroke="#2f6b3a" stroke-width="1.5"/><rect x="24" y="16" width="16" height="6" rx="3" fill="none" stroke="#2f6b3a" stroke-width="1.5"/><rect x="44" y="16" width="16" height="6" rx="3" fill="none" stroke="#2f6b3a" stroke-width="1.5"/><rect x="46" y="26" width="12" height="4" rx="1" fill="#1f3f73"/><rect x="26" y="26" width="12" height="4" rx="1" fill="#1f3f73"/><path d="M58 32v6M58 34h-4M58 38h-4" stroke="#3d4a45" stroke-width="1.2"/></svg>'], ["kh", "خرائط الدروس", "جذع في الوسط وبطاقات مرقمة ملونة على جانبيه: خريطة لكل قسم وفصل، بفهرس وأزرار تنقل", '<svg viewBox="0 0 64 40"><path d="M32 2v36" stroke="#1f4e8c" stroke-width="2"/><rect x="25" y="16" width="14" height="9" rx="3" fill="#2f74c0"/><rect x="40" y="3" width="22" height="9" rx="2" fill="#d9822b"/><rect x="2" y="3" width="22" height="9" rx="2" fill="#2e9150"/><rect x="40" y="28" width="22" height="9" rx="2" fill="#8455c4"/><rect x="2" y="28" width="22" height="9" rx="2" fill="#cf4a46"/><path d="M24 7h16M24 32h16" stroke="#8a9892" stroke-width="1.3"/></svg>'], ["mix", "متنوع", "يجمع القوائم والشعاعية والذهنية والبيانية بحسب كل باب", '<svg viewBox="0 0 64 40"><rect x="44" y="3" width="18" height="6" rx="3" fill="#0f5c4d"/><rect x="36" y="12" width="26" height="5" rx="2.5" fill="#3c7a3b"/><circle cx="14" cy="10" r="5" fill="#1f5f70"/><rect x="9" y="22" width="12" height="7" rx="3" fill="#8a5a2b"/><rect x="30" y="22" width="12" height="7" rx="3" fill="#6b4fa3"/><rect x="51" y="22" width="12" height="7" rx="3" fill="#3c7a3b"/><path d="M14 15 L14 22 M20 25 L30 25 M42 25 L51 25" stroke="#8a9892" stroke-width="1.4"/></svg>']].map(([k, t, d, ic]) => `<button type="button" class="tjmd${k === "ls" ? " on" : ""}" data-act="tjmd" data-md="${k}">${ic}<b>${t}</b><small>${d}</small></button>`).join("")}</div>
  <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:10px"><label>المقاس <select id="tjpsz"><option value="A4">A4</option><option value="A5">A5</option><option value="A3">A3</option><option value="A2">A2 (للوحة)</option><option value="A1">A1 (للوحة)</option><option value="S">شرائح للشاشة (١٦:٩)</option></select></label><label>المستوى <select id="tjplv"><option value="1">تشجير إجمالي</option><option value="2">تشجير متوسط</option><option value="3" selected>تشجير كامل</option></select></label><label>الخط <select id="tjpf"><option value="" selected>الافتراضي</option><option value="SDSL Amiri">الأميري (كلاسيكي)</option><option value="SDSL Noto Naskh Arabic">نسخ حديث</option><option value="SDSL Kitab">كِتاب</option><option value="SDSL Markazi Text">ماركذي</option></select></label></div>
  <div class="row" style="gap:8px;margin-top:10px"><button class="btn s" data-act="tjprev" style="flex:1">👁 معاينة ٣ صفحات من النمط</button><button class="btn p" data-act="tjprint" style="flex:2;font-size:1.05rem">⬇ تحميل PDF / طباعة</button></div>
  <p class="mut tjnote">يبدأ الملف بخريطة عامة للكتاب وفهرس أبوابه، ثم صفحة أو أكثر لكل باب بحسب النمط. في الشرائح: شريحة لكل فصل.</p></details>
  ${m.meta && m.meta.method ? '<p class="mut tjnote">تشجير آلي حتمي (بلا نموذج ذكاء اصطناعي): العقد هي عناوين الكتاب الفعلية بلفظها وترتيبها، والعبارة المنقولة أول كلام القسم من الصفحة نفسها، والأدلة (الآيات بمراجعها وعدد الأحاديث) محسوبة من نص القسم؛ لا إضافة من خارج الكتاب. المرجع نص الكتاب بالضغط على رقم الصفحة.</p>' : '<p class="mut tjnote">التشجير مساعد على الفهم والمراجعة، وهو من إعداد آلي راجعته جولة تدقيق ثانية؛ والمرجع نص الكتاب بالضغط على رقم الصفحة. علامة «؟» تعني عبارة لم تطابق نص الصفحة بعد.</p>'}
  ${tjBar(m)}
  <div class="tjwrap" id="tjwrap"><ul class="tj">${tjNode(tree, 0, 0, id)}</ul></div>${tjTerms(m, id)}`);
  window.__tj = { m, tree, full, id, lvl, a, z }; tjZoom();
  if (q.focus) { let tr = 0; const ft = setInterval(() => { if (tjFocusPath(q.focus) || ++tr > 20) clearInterval(ft); }, 400); } // هبوط من رابط PDF على العنصر المطلوب، مع إعادة المحاولة حتى اكتمال تحميل الشجرة (66673024)
}
function tjAdminForm(L) {
  const ok = b => kindOf(b) === "book" && !b.demo && !VOL2(b) && (b.col || "dawah") !== "ithra", bs = lib.books.filter(b => ok(b) && bc(b) === "dawah"), bt = lib.books.filter(b => ok(b) && bc(b) === "turath").sort((x, y) => (y.upl ? 1 : 0) - (x.upl ? 1 : 0));
  const o = b => `<option value="${b.id}">${esc(b.setTitle || b.title)}${L[b.id] ? " ✓" : ""}${b.unrev || b.lite ? " (لم يكتمل تدقيقه)" : ""}</option>`;
  return `<div class="card" style="margin-top:14px"><h3>اختيار كتاب للتشجير (للإدارة)</h3><p class="mut">لا يُشجَّر إلا ما تختاره هنا. يُفضَّل اختيار الكتب التي اكتمل تدقيق نصها ومطابقتها بالمصورة.</p><form data-form="tjq" class="stepper"><select name="b"><optgroup label="مكتبة الدعوة">${bs.map(o).join("")}</optgroup><optgroup label="المكتبة العامة">${bt.slice(0, 3000).map(o).join("")}</optgroup></select><button class="btn p">شجّر هذا الكتاب</button></form></div>`;
}
/* التصدير صورة: رسم الشجرة الظاهرة على لوحة */
function tjCanvas() {
  const T = window.__tj; if (!T) return null;
  const rows = []; const walk = (n, d, ci) => { rows.push({ n, d, ci }); (n.c || []).forEach((c, i) => walk(c, d + 1, d === 0 ? i : ci)); }; walk(T.tree, 0, 0);
  const W = 1400, PAD = 40, IND = 46, cv = document.createElement("canvas"), x = cv.getContext("2d"), font = `"IBM Plex Sans Arabic","Amiri",sans-serif`;
  const wrap = (t, w, f) => { x.font = f; const ws = String(t || "").split(/\s+/), L = []; let l = ""; ws.forEach(s => { const tt = l ? l + " " + s : s; if (x.measureText(tt).width > w && l) { L.push(l); l = s; } else l = tt; }); if (l) L.push(l); return L; };
  let y = PAD + 70; const lay = rows.map(r => { const w = W - PAD * 2 - r.d * IND - 20, f1 = `bold ${r.d ? 22 - Math.min(r.d, 3) * 2 : 30}px ${font}`, f2 = `17px ${font}`; const t = wrap(r.n.t, w - 24, f1), s = r.n.s && r.d < 3 ? wrap(r.n.s, w - 24, f2) : []; const h = 18 + t.length * (r.d ? 28 : 38) + s.length * 25 + 14; const o = { r, y, h, w, t, s, f1, f2 }; y += h + 12; return o; });
  cv.width = W; cv.height = y + PAD + 40; x.fillStyle = "#fbf7ee"; x.fillRect(0, 0, W, cv.height); x.direction = "rtl"; x.textAlign = "right";
  x.fillStyle = "#0f5c4d"; x.font = `bold 26px ${font}`; x.fillText(SITENAME + " — تشجير الكتب", W - PAD, PAD + 20);
  lay.forEach((o, i) => {
    const col = TJC[o.r.ci % TJC.length], right = W - PAD - o.r.d * IND, left = right - o.w;
    if (o.r.d) { x.strokeStyle = col; x.lineWidth = 3; x.beginPath(); x.moveTo(right + IND / 2, o.y - 12); x.lineTo(right + IND / 2, o.y + 22); x.lineTo(right, o.y + 22); x.stroke(); }
    x.fillStyle = o.r.d ? "#ffffff" : col; x.strokeStyle = col; x.lineWidth = o.r.d ? 2 : 0;
    const R = 14; x.beginPath(); x.moveTo(left + R, o.y); x.arcTo(right, o.y, right, o.y + o.h, R); x.arcTo(right, o.y + o.h, left, o.y + o.h, R); x.arcTo(left, o.y + o.h, left, o.y, R); x.arcTo(left, o.y, right, o.y, R); x.closePath(); x.fill(); if (o.r.d) x.stroke();
    if (o.r.d) { x.fillStyle = col; x.fillRect(right - 6, o.y, 6, o.h); }
    let yy = o.y + 14; x.fillStyle = o.r.d ? "#14231f" : "#ffffff"; x.font = o.f1; o.t.forEach(l => { yy += o.r.d ? 28 : 38; x.fillText(l, right - 16, yy - 8); });
    x.font = o.f2; x.fillStyle = o.r.d ? "#5b6b66" : "#e8f3ef"; o.s.forEach(l => { yy += 25; x.fillText(l, right - 16, yy - 6); });
    const p = Array.isArray(o.r.n.p) ? o.r.n.p[0] : o.r.n.p; if (p) { x.textAlign = "left"; x.font = `15px ${font}`; x.fillStyle = o.r.d ? col : "#ffffff"; x.fillText("ص " + p, left + 12, o.y + 26); x.textAlign = "right"; }
  });
  x.fillStyle = "#5b6b66"; x.font = `16px ${font}`; x.textAlign = "center"; x.fillText((T.m.t || "") + (T.a || T.z ? `  •  من ص ${T.a || 1} إلى ص ${T.z || T.m.p[1]}` : ""), W / 2, cv.height - 24);
  return cv;
}
document.addEventListener("click", async e => {
  const el = e.target.closest("[data-act]"); if (!el || !/^tj/.test(el.dataset.act)) return; e.preventDefault(); const a = el.dataset.act, T = window.__tj;
  try {
    if (a === "tjpng" || a === "tjshare") {
      await document.fonts.ready; const cv = (document.querySelector("#tjwrap .tjsvg") && await tjSvgPng()) || tjCanvas(); if (!cv) return; const blob = await new Promise(r => cv.toBlob(r, "image/png")), name = "تشجير-" + (T.m.t || "") + ".png";
      if (a === "tjshare" && navigator.canShare && navigator.canShare({ files: [new File([blob], name, { type: "image/png" })] })) await navigator.share({ files: [new File([blob], name, { type: "image/png" })], text: T.m.t + " — " + SITENAME + (siteLink() ? "\n" + siteLink(location.hash || location.pathname + location.search) : "") }).catch(() => { });
      else if (a === "tjshare") { await navigator.clipboard.writeText((siteLink() || location.origin + "/") + location.hash.replace(/^#\//, "")); toast("نُسخ رابط التشجير بنطاقه ومستواه"); }
      else await dl(name, blob);
    }
    else if (a === "tjpdf") { await document.fonts.ready; const u = ((document.querySelector("#tjwrap .tjsvg") && await tjSvgPng()) || tjCanvas()).toDataURL("image/png"); const lv = `${location.origin}/tashjir/${T.id}?lvl=3`; const h = `<!doctype html><title>${esc(T.m.t)}</title><style>body{margin:0}img{width:100%}.pl{direction:rtl;text-align:center;font:14px Tahoma,sans-serif;padding:6mm}</style><a href="${lv}"><img src="${u}"></a><p class="pl"><a href="${lv}">النسخة التفاعلية من هذه الخريطة في ${esc(SITENAME)} — كل عنوان فيها يفتح موضعه من الكتاب</a></p>`;
      if (typeof PDFVIEW !== "undefined") PDFVIEW.print(h, "خريطة: " + T.m.t); else { const w = window.open("", "_blank"); if (!w) return toast("اسمح بالنوافذ المنبثقة"); w.document.write(h + `<script>onload=()=>setTimeout(()=>print(),300)<\/script>`); w.document.close(); } }
    else if (a === "tjmm" || a === "tjls" || a === "tjrd" || a === "tjig" || a === "tjmix" || a === "tjpo" || a === "tjkh" || a === "tjbt") tjMode(a.slice(2));
    else if (a === "tjkhgo") { const t = document.getElementById("tjkh" + el.dataset.i); if (t) t.scrollIntoView({ block: "start", behavior: "smooth" }); }
    else if (a === "tjfocus") tjFocusPath(el.dataset.p); // نقطة في اللوحة ← إبراز موضعها في شجرة القوائم (66600052)
    else if (a === "tjboard") { // باب في الشجرة ← بطاقته في اللوحة البيانية (الاتجاه العكسي)
      tjMode("ig"); const cd = document.getElementById("tjbc-" + String(el.dataset.p || "")) || document.getElementById("tjbs-" + String(el.dataset.p || ""));
      if (cd) { cd.scrollIntoView({ block: "center", behavior: "smooth" }); cd.classList.remove("tjflash"); void cd.offsetWidth; cd.classList.add("tjflash"); }
    }
    else if (a === "tjprev") { // معاينة ٣ صفحات نموذجية من النمط قبل التحميل (66602609): بداية ووسط ونهاية
      const T = window.__tj; if (!T) return;
      const sz = ($("#tjpsz") || {}).value || "A4", md = TJS.pmd || "ls", lv = ($("#tjplv") || {}).value || 3, ff = ($("#tjpf") || {}).value || "";
      const doc = tjPrintDoc(T, sz, md, true, lv, ff);
      if (md === "kh") { const n = (doc.match(/class="pg kh-pg"/g) || []).length;
        openSheet("معاينة نمط: خرائط الدروس", `<p class="mut">${SK.cnt(n, "صفحة")} بمقاس ${esc(sz)}: فهرس للخرائط، ثم خريطة الكتاب، ثم خريطة لكل قسم وفصل كبير، وفي كل صفحة أزرار تنقل داخلية.</p><iframe class="tjpv" style="height:70vh" title="معاينة خرائط الدروس" sandbox="allow-scripts" srcdoc="${esc(doc.replace("<style>", "<style>body{zoom:.4}"))}"></iframe><button class="btn p" data-act="tjprint" style="width:100%;margin-top:12px">⬇ تحميل PDF / طباعة بهذا النمط</button>`); return; }
      if (md === "po") { const n = (doc.match(/class="pg po-pg"/g) || []).length; // اللوحة تُلاءم صفحتها بسكربتها، فتُعرض كاملة في إطار معزول
        openSheet("معاينة نمط: لوحة شجرية", `<p class="mut">${SK.cnt(n, "صفحة")} بمقاس ${esc(sz)} أفقي: لوحة جامعة أولًا ثم لوحة لكل قسم، وكل عنوان فيها رابط إلى موضعه.</p><iframe class="tjpv" style="height:70vh" title="معاينة اللوحة الشجرية" sandbox="allow-scripts" srcdoc="${esc(doc.replace("<style>", "<style>body{zoom:.32}"))}"></iframe><button class="btn p" data-act="tjprint" style="width:100%;margin-top:12px">⬇ تحميل PDF / طباعة بهذا النمط</button>`); return; }
      const css = (doc.match(/<style>([\s\S]*?)<\/style>/) || [0, ""])[1] + "body{zoom:.6}";
      const pgs = [...doc.matchAll(/<section class="pg[\s\S]*?<\/section>/g)].map(x => x[0]);
      if (!pgs.length) return toast("لا صفحات للمعاينة");
      const pick = pgs.length <= 4 ? pgs.slice(1) : [pgs[2] || pgs[1], pgs[Math.floor(pgs.length / 2)], pgs[pgs.length - 1]].filter(Boolean);
      const labels = ["من بداية الكتاب", "من وسط الكتاب", "من نهاية الكتاب"], names = { ls: "قوائم", rad: "شعاعية", mm: "خرائط ذهنية", ig: "اللوحة البيانية", mix: "متنوع", po: "لوحة شجرية", kh: "خرائط الدروس" };
      openSheet("معاينة نمط: " + (names[md] || md), `<p class="mut">٣ صفحات نموذجية من مواضع مختلفة كما تخرج في التحميل (${esc(sz)}):</p>${pick.slice(0, 3).map((pg, i) => `<p class="mut" style="margin:12px 0 4px"><b>${labels[i] || ""}</b></p><iframe class="tjpv" title="معاينة ${labels[i] || i}" sandbox srcdoc="${esc(`<base href="${location.origin}/"><style>${css}</style>` + pg)}"></iframe>`).join("")}<button class="btn p" data-act="tjprint" style="width:100%;margin-top:12px">⬇ تحميل PDF / طباعة بهذا النمط</button>`);
    }
    else if (a === "tjquiz") { const w = $("#tjwrap"); const on = !w.classList.contains("tjquiz"); w.classList.toggle("tjquiz", on); el.setAttribute("aria-pressed", String(on)); w.querySelectorAll(".tjcard.shown").forEach(c => c.classList.remove("shown", "tjok", "tjno")); w.querySelectorAll(".tjrate").forEach(x => x.remove()); if (on && w.classList.contains("igw")) tjMode("ls"); tjQs(on); toast(on ? "تحدي الشجرة: عناوين الموضوعات وخلاصاتها مخفية؛ تذكّرها ثم اضغط الغصن وقيّم نفسك" : "عادت الشجرة ظاهرة"); }
    else if (a === "tjws") { if (!T || String(T.id).startsWith("m:")) return toast("الورقة متاحة لتشجير الكتب"); await SK.tjOut(T.id, "ws"); }
    else if (a === "tjr") { const c = el.closest(".tjcard"); c.classList.toggle("tjok", el.dataset.v === "1"); c.classList.toggle("tjno", el.dataset.v !== "1"); tjQs(true); }
    else if (a === "tjagain") { document.querySelectorAll("#tjwrap .tjcard.shown").forEach(c => { if (el.dataset.all || c.classList.contains("tjno")) { c.classList.remove("shown", "tjok", "tjno"); const r = c.querySelector(".tjrate"); if (r) r.remove(); } }); tjQs(true); const f = document.querySelector("#tjwrap .tjn:not(.d0)>.tjcard:not(.shown)"); if (f) f.scrollIntoView({ block: "center", behavior: "smooth" }); }
    else if (a === "tjkf") { TJS.k = TJS.k === el.dataset.k ? "" : el.dataset.k; document.querySelectorAll("[data-act=tjkf]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.k === TJS.k))); tjApply(); }
    else if (a === "tjhz") { if (typeof HZ === "undefined" || !HZ.add) return toast("المراجعة غير متاحة"); const cards = []; const walk = (n, par) => { if (n.q && n.t && Array.isArray(n.p) === false) cards.push({ id: "tj" + T.id + "-" + (n.i || cards.length), b: n.b || T.id, p: +n.p || 1, cue: (par ? par + " — " : "") + (n.k ? n.k + ": " : "") + "تذكّر", text: n.t + "\n«" + n.q + "»" }); (n.c || []).forEach(c => walk(c, n.c && n.t && !n.q ? n.t : par)); }; walk(T.tree, ""); const k = HZ.add(cards); toast(k ? `أُضيفت ${toAr(k)} بطاقة إلى «حفظ المتون» للمراجعة المتباعدة` : cards.length ? "أُضيفت من قبل" : "لا نقاط في النطاق المعروض"); }
    else if (a === "tjtm") { const t = el.dataset.t; try { await navigator.clipboard.writeText(t); toast("نُسخ التعريف"); } catch (x) { } }
    else if (a === "tjall") { const cards = document.querySelectorAll(".tj ul"); const hide = [...cards].some(u => !u.hidden); document.querySelectorAll(".tj .tjn.d1>ul,.tj .tjn.d2>ul,.tj .tjn.d3>ul").forEach(u => u.hidden = hide); }
    else if (a === "tjok") { if (!GH.on) throw new Error("فعّل الإدارة المباشرة أولًا."); const on = el.dataset.on === "1"; if (on && !confirm("هل راجعت التشجير وتريد عرضه للأعضاء؟")) return; await GH.editJSON("data/tashjir/_list.json", o => { if (o[el.dataset.id]) o[el.dataset.id].ok = on ? 1 : 0; return o; }, (on ? "اعتماد تشجير: " : "إيقاف تشجير: ") + el.dataset.id, true); TSJ.list = null; toast(on ? "اعتُمد التشجير" : "أوقف العرض"); route(); }
    else if (a === "tjedit") {
      if (!GH.on) throw new Error("فعّل الإدارة المباشرة أولًا."); const find = n => { if (n.i === +el.dataset.i) return n; for (const c of n.c || []) { const r = find(c); if (r) return r; } return null; };
      const n0 = find({ c: T.m.c }); if (!n0) return; const nt = prompt("نص الغصن:", n0.t || ""); if (nt === null) return; const ns = n0.s != null ? prompt("الخلاصة (اتركها فارغة لحذفها):", n0.s || "") : null; const del = nt.trim() === "" && confirm("حذف هذا الغصن وما تحته؟");
      await GH.editJSON("data/tashjir/" + T.id + ".json", m => { const walk = arr => { for (let k = 0; k < (arr || []).length; k++) { const x = arr[k]; if (x.i === n0.i) { if (del) arr.splice(k, 1); else { x.t = nt.trim(); if (ns !== null) x.s = ns.trim(); x.r = "manual"; x.v = 1; } return true; } if (walk(x.c)) return true; } return false; }; walk(m.c); return m; }, "تشجير: تصحيح يدوي", true);
      TSJ.maps.delete(T.id); toast("حُفظ التصحيح"); route();
    }
    else if (a === "tjre") { if (!GH.on) throw new Error("فعّل الإدارة المباشرة أولًا."); if (!confirm("إعادة تشجير الكتاب من جديد؟")) return; await GH.editJSON("data/tashjir/_queue.json", o => { o = o || { items: [] }; o.items = [{ id: el.dataset.id }].concat((o.items || []).filter(x => (x.id || x) !== el.dataset.id)); return o; }, "تشجير: إعادة " + el.dataset.id); toast("يُعاد التشجير خلال دقائق، ويصلك إشعار"); }
  } catch (x) { toast(x.message || "تعذر"); }
});
document.addEventListener("click", e => { const c = e.target.closest(".tj .tjcard"); if (!c || e.target.closest("a,button")) return; if (c._rv) { c._rv = 0; return; } const u = c.parentElement.querySelector(":scope>ul"); if (u) u.hidden = !u.hidden; });
document.addEventListener("submit", async e => {
  const f = e.target.closest('[data-form="tjrange"],[data-form="tjq"]'); if (!f) return; e.preventDefault(); e.stopImmediatePropagation();
  if (f.dataset.form === "tjrange") { const p = new URLSearchParams({ lvl: f.dataset.lvl }); if (+f.a.value) p.set("from", f.a.value); if (+f.z.value) p.set("to", f.z.value); go("#/tashjir/" + f.dataset.id + "?" + p); return; }
  try { if (!GH.on) throw new Error("فعّل الإدارة المباشرة أولًا."); const id = f.b.value; await GH.editJSON("data/tashjir/_queue.json", o => { o = o || { items: [] }; o.items = [{ id }].concat((o.items || []).filter(x => (x.id || x) !== id)); return o; }, "تشجير: «" + ((B(id) || {}).title || id) + "»"); toast("بدأ تشجير الكتاب؛ يصلك إشعار عند الانتهاء، ثم تراجعه وتعتمده"); } catch (x) { toast(x.message); }
}, true);

/* ---------- أدوات الخريطة: بحث فيها، وتصفية النقاط بأنواعها، ووضع المراجعة، وبطاقات الحفظ، ومصطلحات الكتاب ---------- */
const TJS = { q: "", k: "", coll: new Set(), pmd: "ls" };
function tjBar(m) {
  TJS.q = ""; TJS.k = ""; TJS.coll = new Set(); TJS.init = 0; TJS.cinit = 0; TJS.minit = 0;
  const ks = new Set(); (function w(n) { if (n.k) ks.add(n.k); (n.c || []).forEach(w); })(m);
  return `<div class="tjbar"><input type="search" id="tjq" placeholder="ابحث في الخريطة…" aria-label="ابحث في الخريطة"><span id="tjqn" class="mut"></span>
   <button class="btn s" data-act="tjquiz" aria-pressed="false" title="تُخفى عناوين الموضوعات وخلاصاتها حتى تتذكرها وتقيّم نفسك">🧠 تحدي الشجرة</button>
   ${typeof SK !== "undefined" && !/tashjir\/m:/.test(location.hash) ? `<button class="btn s" data-act="tjws" title="ورقة استرجاع للطباعة: الأبواب ظاهرة وفروعها خانات فارغة، ثم المفتاح">✍️ الشجرة الصامتة</button>` : ""}
   ${m.id || m.c ? `<button class="btn s" data-act="tjhz" title="كل نقطة بطاقة مراجعة متباعدة">🗂️ بطاقات المراجعة</button>` : ""}</div>
   ${ks.size ? `<details class="tjfilter"><summary>🏷 تصفية بنوع النقطة (تعريف، حكم، دليل…)</summary><div class="chips tjks" role="group" aria-label="نوع النقطة">${[...ks].filter(k => TJK[k]).map(k => `<button class="chip" data-act="tjkf" data-k="${esc(k)}" aria-pressed="false">${TJK[k]} ${esc(k)}</button>`).join("")}</div></details>` : ""}`;
}
function tjTerms(m, id) {
  const T = (m.m || []).filter(x => x.t && x.d); if (!T.length) return "";
  return `<details class="card tjterms" open><summary><b>📖 مصطلحات عرّفها المؤلف في الكتاب</b> <span class="mut">(${toAr(T.length)})</span></summary><dl>${T.map(x => `<dt>${esc(x.t)} <a class="mut" href="#/book/${esc(id)}/${+x.p || 1}">ص ${toAr(+x.p || 1)}</a></dt><dd>${esc(x.d)}</dd>`).join("")}</dl><p class="mut"><a href="#/lexicon">معجم المصطلحات في المكتبة كلها ←</a></p></details>`;
}
// تطبيق البحث والتصفية على القائمة والخريطة الذهنية (وإعادة رسم الشعاعية)
function tjApply() {
  const w = $("#tjwrap"); if (!w) return; const q = norm(TJS.q || ""), k = TJS.k; let hits = 0;
  w.querySelectorAll(".tj .tjn").forEach(li => { li.hidden = false; li.querySelector(":scope>.tjcard").classList.remove("hit"); });
  if (k) w.querySelectorAll(".tj .tjn[data-k]").forEach(li => { if (li.dataset.k !== k) li.hidden = true; });
  if (q) w.querySelectorAll(".tj .tjn").forEach(li => { const c = li.querySelector(":scope>.tjcard"); if (!li.hidden && norm(c.textContent).includes(q)) { c.classList.add("hit"); hits++; let u = li.parentElement; while (u && u.tagName === "UL" && !u.classList.contains("tj")) { u.hidden = false; u = u.parentElement.parentElement; } } });
  const n = $("#tjqn"); if (n) n.textContent = q ? (hits ? toAr(hits) + " موضع" : "لا نتائج") : "";
  if (q && window.__tj) (function c(n, p) { let h = norm((n.t || "") + " " + (n.s || "") + " " + (n.q || "")).includes(q); (n.c || []).forEach((x, i) => { if (c(x, p + "." + i)) { h = true; TJS.coll.delete(p); } }); return h; })(window.__tj.tree, "0"); // فتح الأغصان التي فيها نتائج
  if (w.querySelector(".tjsvg")) { w.querySelector(".tjsvg").remove(); w.insertAdjacentHTML("beforeend", tjRadial(window.__tj && window.__tj.tree)); }
  const f = w.querySelector(".tj .hit"); if (f && !w.querySelector(".tjsvg")) f.scrollIntoView({ block: "center", inline: "center", behavior: "smooth" });
}
document.addEventListener("input", e => { if (e.target.id !== "tjq") return; TJS.q = e.target.value.trim(); clearTimeout(TJS.t); TJS.t = setTimeout(tjApply, 250); });
document.addEventListener("click", e => { const c = e.target.closest(".tjquiz .tjn:not(.d0)>.tjcard"); if (!c || e.target.closest("a,button") || c.classList.contains("shown")) return; c.classList.add("shown"); c._rv = 1; c.insertAdjacentHTML("beforeend", '<span class="tjrate"><button type="button" data-act="tjr" data-v="1">✓ عرفتها</button><button type="button" data-act="tjr" data-v="0">✗ لم أعرفها</button></span>'); tjQs(true); }, true);
/* تحدي الشجرة: لوحة نتيجة مثبتة فوق الخريطة، وتُحفظ آخر نتيجة لكل كتاب على الجهاز */
function tjQs(on) {
  const w = $("#tjwrap"); if (!w) return; let bx = $("#tjqs");
  if (!on) { if (bx) bx.remove(); return; }
  const all = w.querySelectorAll(".tj .tjn:not(.d0)>.tjcard").length, sh = w.querySelectorAll(".tj .tjcard.shown").length, ok = w.querySelectorAll(".tj .tjcard.tjok").length, no = w.querySelectorAll(".tj .tjcard.tjno").length, T = window.__tj || {}, key = "tjch:" + (T.id || "") + ":" + (T.lvl || "");
  let last = null; try { last = JSON.parse(localStorage.getItem(key) || "null"); } catch (x) { }
  const pc = ok + no ? Math.round(ok * 100 / (ok + no)) : 0;
  if (ok + no >= 5) try { localStorage.setItem(key, JSON.stringify({ pc, n: ok + no, d: Date.now() })); } catch (x) { }
  if (!bx) { w.insertAdjacentHTML("beforebegin", '<div id="tjqs" class="tjqs" role="status" aria-live="polite"></div>'); bx = $("#tjqs"); }
  bx.innerHTML = `<b>🧠 تحدي الشجرة</b><span class="tjqbar"><i style="width:${all ? sh * 100 / all : 0}%"></i></span><span>كشفتَ ${toAr(sh)} من ${toAr(all)}</span><span class="ok">✓ ${toAr(ok)}</span><span class="no">✗ ${toAr(no)}</span>${ok + no ? `<b>${toAr(pc)}٪</b>` : ""}${last && last.d && (!ok && !no) ? `<span class="mut">آخر مرة: ${toAr(last.pc)}٪ في ${typeof SK !== "undefined" ? SK.cnt(last.n, "غصن") : toAr(last.n)}</span>` : ""}${no ? '<button class="btn s" data-act="tjagain">↻ أعد ما لم أعرفه</button>' : ""}${sh ? '<button class="btn s" data-act="tjagain" data-all="1">ابدأ من جديد</button>' : ""}<span class="mut">اضغط الغصن بعد أن تتذكره</span>`;
}

function tjCenter(w) { const g = w.querySelector('.tjsvg [data-path="0"] rect'); if (!g) return; const r = g.getBoundingClientRect(), wr = w.getBoundingClientRect(); w.scrollLeft += (r.left + r.width / 2) - (wr.left + wr.width / 2); w.scrollTop += (r.top + r.height / 2) - (wr.top + wr.height / 2); }
/* ---------- الخريطة الشعاعية: الجذر في الوسط والأغصان على الجانبين بمنحنيات، تُطوى بالضغط ---------- */
let TJ_CTX = null;
function tjWrapText(t, max, font) {
  TJ_CTX = TJ_CTX || document.createElement("canvas").getContext("2d"); TJ_CTX.font = font;
  const ws = String(t || "").split(/\s+/), L = []; let l = "";
  ws.forEach(s => { const tt = l ? l + " " + s : s; if (TJ_CTX.measureText(tt).width > max && l) { L.push(l); l = s; } else l = tt; }); if (l) L.push(l);
  return L.slice(0, 4).map((x, i, a) => i === 3 && a.length === 4 && L.length > 4 ? x + "…" : x);
}
function tjRadial(tree) {
  if (!tree) return "";
  const F = '"IBM Plex Sans Arabic",Tahoma,sans-serif', q = norm(TJS.q || ""), k = TJS.k;
  const keep = n => !k || !n.k || n.k === k;
  const mk = (n, d, path, ci) => {
    const fs = d === 0 ? 20 : d === 1 ? 16 : d === 2 ? 14 : 13, max = d === 0 ? 260 : d === 1 ? 230 : 210, font = `${d < 2 ? 700 : 500} ${fs}px ${F}`;
    const lines = tjWrapText((n.k && TJK[n.k] ? TJK[n.k] + " " : "") + (n.t || ""), max, font);
    TJ_CTX.font = font; const w = Math.max(70, ...lines.map(l => TJ_CTX.measureText(l).width)) + 28, lh = fs * 1.55;
    const pp = Array.isArray(n.p) ? n.p[0] : n.p, h = lines.length * lh + (pp ? 18 : 0) + 16;
    const kids = TJS.coll.has(path) ? [] : (n.c || []).filter(keep).map((c, i) => mk(c, d + 1, path + "." + i, d === 0 ? i : ci));
    return { n, d, path, ci, w, h, lines, lh, fs, font, pp, kids, more: (n.c || []).length && TJS.coll.has(path), hit: q && norm((n.t || "") + " " + (n.s || "") + " " + (n.q || "")).includes(q) };
  };
  const root = mk(tree, 0, "0", 0), HG = 46, VG = 12;
  const span = x => x.kids.length ? Math.max(x.h, x.kids.reduce((s, c) => s + span(c), 0) + VG * (x.kids.length - 1)) : x.h;
  const place = (x, cx, cy, side) => { x.x = cx; x.y = cy; let y = cy - (x.kids.reduce((s, c) => s + span(c), 0) + VG * (x.kids.length - 1)) / 2; x.kids.forEach(c => { const sp = span(c); place(c, cx + side * (x.w / 2 + HG + c.w / 2), y + sp / 2, side); y += sp + VG; }); };
  root.x = 0; root.y = 0;
  const R = [], L = []; let hr = 0; const tot0 = root.kids.reduce((t, c) => t + span(c) + VG, 0); root.kids.forEach(c => { if (hr < tot0 / 2) { R.push(c); hr += span(c) + VG; } else L.push(c); }); // الترتيب من اليمين: الأبواب الأولى في العمود الأيمن من الأعلى إلى الأسفل ثم تكمل في اليسار
  const stack = (arr, side) => { let tot = arr.reduce((s, c) => s + span(c), 0) + VG * Math.max(0, arr.length - 1), y = -tot / 2; arr.forEach(c => { const sp = span(c); place(c, side * (root.w / 2 + HG * 1.6 + c.w / 2), y + sp / 2, side); y += sp + VG; }); };
  stack(R, 1); stack(L, -1);
  const all = []; (function w(x) { all.push(x); x.kids.forEach(w); })(root);
  const minX = Math.min(...all.map(x => x.x - x.w / 2)) - 30, maxX = Math.max(...all.map(x => x.x + x.w / 2)) + 30, minY = Math.min(...all.map(x => x.y - x.h / 2)) - 30, maxY = Math.max(...all.map(x => x.y + x.h / 2)) + 30;
  const W = maxX - minX, H = maxY - minY, bid = (window.__tj && window.__tj.id && !String(window.__tj.id).startsWith("m:")) ? window.__tj.id : "";
  let edges = "", nodes = "";
  (function w(x) {
    x.kids.forEach(c => { const s = c.x > x.x ? 1 : -1, x1 = x.x + s * x.w / 2, x2 = c.x - s * c.w / 2, col = TJC[c.ci % TJC.length]; edges += `<path d="M${x1},${x.y} C${(x1 + x2) / 2},${x.y} ${(x1 + x2) / 2},${c.y} ${x2},${c.y}" stroke="${col}" stroke-width="${c.d === 1 ? 4 : c.d === 2 ? 2.6 : 1.8}" fill="none" stroke-linecap="round" opacity=".85"/>`; w(c); });
    const col = TJC[x.ci % TJC.length], fill = x.d === 0 ? "#0f5c4d" : x.d === 1 ? col : "var(--sf,#fff)", tc = x.d < 2 ? "#fff" : "var(--ink,#14231f)", stroke = x.hit ? "#e6a700" : x.d < 2 ? "none" : col;
    const b = x.n.b || bid, link = x.pp && b ? `#/book/${b}/${x.pp}` : x.n.u || "";
    nodes += `<g class="tjg${x.hit ? " hit" : ""}" data-path="${x.path}"><title>${esc((x.n.t || "") + (x.n.s ? "\n" + x.n.s : "") + (x.n.q ? "\n«" + x.n.q + "»" : ""))}</title><rect x="${x.x - x.w / 2}" y="${x.y - x.h / 2}" width="${x.w}" height="${x.h}" rx="${x.d === 0 ? 18 : 12}" fill="${fill}" stroke="${stroke}" stroke-width="${x.hit ? 4 : 2}"/>`
      + x.lines.map((l, i) => `<text x="${x.x}" y="${x.y - x.h / 2 + 8 + x.lh * (i + 0.78)}" text-anchor="middle" direction="rtl" font-family='${F}' font-size="${x.fs}" font-weight="${x.d < 2 ? 700 : 500}" fill="${tc}">${esc(l)}</text>`).join("")
      + (x.pp ? `<a href="${esc(link)}"><text x="${x.x}" y="${x.y + x.h / 2 - 8}" text-anchor="middle" font-family='${F}' font-size="11" fill="${x.d < 2 ? "#e8f3ef" : col}">ص ${toAr(x.pp)}${Array.isArray(x.n.p) && x.n.p[1] !== x.n.p[0] ? "–" + toAr(x.n.p[1]) : ""}</text></a>` : "")
      + ((x.n.c || []).length && x.d ? `<circle class="tjtg" data-path="${x.path}" cx="${x.x + (x.x >= 0 ? 1 : -1) * (x.w / 2 + 9)}" cy="${x.y}" r="9" fill="${col}"/><text pointer-events="none" x="${x.x + (x.x >= 0 ? 1 : -1) * (x.w / 2 + 9)}" y="${x.y + 4.5}" text-anchor="middle" font-size="13" font-weight="700" fill="#fff">${x.more ? "+" : "−"}</text>` : "") + "</g>";
  })(root);
  return `<svg class="tjsvg" xmlns="http://www.w3.org/2000/svg" width="${Math.round(W)}" height="${Math.round(H)}" viewBox="${minX} ${minY} ${W} ${H}" role="img" aria-label="خريطة شعاعية: ${esc(tree.t || "")}">${edges}${nodes}</svg>`;
}
document.addEventListener("click", e => {
  const t = e.target.closest(".tjsvg .tjtg"); if (!t) return; e.preventDefault(); const p = t.dataset.path;
  TJS.coll.has(p) ? TJS.coll.delete(p) : TJS.coll.add(p); const w = $("#tjwrap"), s = w.querySelector(".tjsvg"), sx = w.scrollLeft, sy = w.scrollTop, tr = s.style.transform;
  s.remove(); w.insertAdjacentHTML("beforeend", tjRadial(window.__tj.tree)); const n = w.querySelector(".tjsvg"); n.style.transform = tr; n.style.transformOrigin = "top right"; w.scrollLeft = sx; w.scrollTop = sy;
});
// تصدير الخريطة الشعاعية صورةً: رسم الـSVG على لوحة بخلفية الموقع
async function tjSvgPng() {
  const s = document.querySelector("#tjwrap .tjsvg"); if (!s) return null;
  const c = s.cloneNode(true); c.style.transform = ""; const css = getComputedStyle(document.body);
  let x = new XMLSerializer().serializeToString(c).replace(/var\(--sf,#fff\)/g, "#ffffff").replace(/var\(--ink,#14231f\)/g, "#14231f");
  const img = new Image(), sc = Math.min(2, 8000 / Math.max(+s.getAttribute("width"), +s.getAttribute("height")));
  await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(x); });
  const cv = document.createElement("canvas"); cv.width = img.width * sc; cv.height = (img.height + 60) * sc; const g = cv.getContext("2d"); g.scale(sc, sc);
  g.fillStyle = "#fbf7ee"; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(img, 0, 0); g.fillStyle = "#5b6b66"; g.font = '15px "IBM Plex Sans Arabic",Tahoma'; g.textAlign = "center"; g.direction = "rtl";
  g.fillText(SITENAME + " — تشجير الكتب", img.width / 2, img.height + 36); void css; return cv;
}

/* ---------- طباعة التشجير وشرائحه: A4 / A5 / A3 / شرائح 16:9، بنمط القائمة الملوّنة أو الخرائط الشعاعية المتتابعة ---------- */
const TJP = { sizes: { A4: ["A4", "210mm", "297mm"], A5: ["A5", "148mm", "210mm"], A3: ["A3", "297mm", "420mm"], A2: ["A2", "420mm", "594mm"], A1: ["A1", "594mm", "841mm"], S: ["297mm 167mm", "297mm", "167mm"] }, lv: ["#0f5c4d", "#1f5f70", "#3c7a3b", "#8a5a2b", "#6b4fa3"] };
function tjShort(t, n) { t = String(t || "").replace(/^(الباب|الفصل|البابُ)[^:]*:\s*/, m => m); const x = t.length > n ? t.slice(0, n - 1).replace(/\s+\S*$/, "") + "…" : t; return x; }
function tjLines(t, max) { const ws = String(t || "").split(/\s+/), L = []; let l = ""; ws.forEach(w => { const x = l ? l + " " + w : w; if (x.length > max && l) { L.push(l); l = w; } else l = x; }); if (l) L.push(l); return L; }
// خريطة شعاعية متكاملة: المركز في الوسط والفروع على الجانبين، وكل فرع بطاقة بعناوينه الفرعية
function tjMapSvg(c, kids, colr, subs, ff, lk) { // lk(العقدة، فهرسها) ← رابط البطاقة في الملف التفاعلي (66673024)
  ff = ff || "Amiri,'IBM Plex Sans Arabic',serif";
  const W = 1000, CW = 300, KW = 310, gap = 14, hs = kids.map(k => 56 + (subs ? Math.min(5, (k.c || []).filter(x => !x.g).length) * 28 + ((k.c || []).filter(x => !x.g).length > 5 ? 26 : 0) : 0) + (tjLines(k.t, 24).length - 1) * 30);
  const R = [], L = []; kids.forEach((k, i) => (i < Math.ceil(kids.length / 2) ? R : L).push(i)); // الأولى من اليمين
  const col = arr => { let y = 20; return arr.map(i => { const o = { i, y }; y += hs[i] + gap; return o; }); }, rc = col(R), lc = col(L), H = Math.max(rc.length ? rc[rc.length - 1].y + hs[rc[rc.length - 1].i] : 0, lc.length ? lc[lc.length - 1].y + hs[lc[lc.length - 1].i] : 0, 200) + 20, cy = H / 2;
  const ctl = tjLines(c.t, 18); const ch = 40 + ctl.length * 34;
  let s = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;max-height:100%" direction="rtl" font-family="${ff}">`;
  const card = (k, i, x, y, side) => { const col2 = colr(i), tl = tjLines(k.t, 24), sb = subs ? (k.c || []).filter(z => !z.g) : []; let o = "";
    const ex = side === "R" ? x : x + KW, cx = side === "R" ? W / 2 + CW / 2 : W / 2 - CW / 2; // نقطة خروج الخط
    o += `<path d="M${cx} ${cy} C ${(cx + ex) / 2} ${cy}, ${(cx + ex) / 2} ${y + hs[i] / 2}, ${side === "R" ? x : x + KW} ${y + hs[i] / 2}" fill="none" stroke="${col2}" stroke-width="3"/>`;
    o += `<rect x="${x}" y="${y}" width="${KW}" height="${hs[i]}" rx="16" fill="#fff" stroke="${col2}" stroke-width="2.5"/><rect x="${x}" y="${y}" width="${KW}" height="${44 + (tl.length - 1) * 30}" rx="16" fill="${col2}"/>`;
    tl.forEach((t, j) => o += `<text x="${x + KW / 2}" y="${y + 34 + j * 30}" text-anchor="middle" fill="#fff" font-size="24" font-weight="700">${esc(t)}</text>`);
    sb.slice(0, 5).forEach((z, j) => o += `<text x="${x + KW - 14}" y="${y + 44 + (tl.length - 1) * 30 + 28 + j * 28}" text-anchor="start" fill="#1b2e29" font-size="20">• ${esc(tjShort(z.t, 30))}</text>`);
    if (sb.length > 5) o += `<text x="${x + KW - 14}" y="${y + hs[i] - 10}" text-anchor="start" fill="#6b7a75" font-size="17">+ ${toAr(sb.length - 5)} أخرى</text>`;
    if (lk) { const u = lk(k, i); if (u) o = `<a href="${esc(u)}">${o}</a>`; }
    return o; };
  rc.forEach(o => s += card(kids[o.i], o.i, W / 2 + CW / 2 + 30, o.y, "R")); lc.forEach(o => s += card(kids[o.i], o.i, W / 2 - CW / 2 - 30 - KW, o.y, "L"));
  s += `<rect x="${W / 2 - CW / 2}" y="${cy - ch / 2}" width="${CW}" height="${ch}" rx="26" fill="${TJP.lv[0]}"/>`;
  ctl.forEach((t, j) => s += `<text x="${W / 2}" y="${cy - ch / 2 + 38 + j * 34}" text-anchor="middle" fill="#fff" font-size="27" font-weight="700">${esc(t)}</text>`);
  return s + "</svg>";
}
// خريطة دائرية بكبسولات ملونة مرقمة حول مركز دائري (مراجع المالك 64999977–64999986): عمودا يمين ويسار بلا تراكب، أرقام على الموصلات، تدرج لوني، خلفية نظيفة
function tjMapSvgCircle(c, kids, colr, subs, off, ff, lk) { // lk(العقدة، فهرسها) ← رابط الكبسولة في الملف التفاعلي (66673024)
  kids = kids || []; if (!kids.length) return ""; off = off || 0; ff = ff || "Amiri,'IBM Plex Sans Arabic',serif";
  const W = 1000, KW = 320, MR = 30;
  const caps = (k, i) => { let tl = tjLines(k.t, 16); if (tl.length > 2) tl = [tl[0], tl[1] + "…"]; tl = tl.slice(0, 2); const sb = subs ? (k.c || []).filter(x => !x.g).slice(0, 3) : [];
    const h = sb.length ? 32 + (tl.length - 1) * 32 + 30 + (sb.length - 1) * 27 + 14 : 32 + (tl.length - 1) * 32 + 16;
    return { i, tl, sb, col: colr(i), h }; };
  const split = Math.ceil(kids.length / 2), RC = kids.slice(0, split).map((k, i) => caps(k, i)), LC = kids.slice(split).map((k, i) => caps(k, split + i));
  const colH = arr => arr.reduce((a, x) => a + x.h, 0) + (arr.length - 1) * 16;
  const H = Math.max(430, colH(RC), colH(LC)) + 60, cx = W / 2, cy = H / 2;
  let s = `<svg class="mapC" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto" direction="rtl" font-family="${ff}">`;
  s += `<rect x="0" y="0" width="${W}" height="${H}" fill="#fbfcfb" rx="14"/>`;
  const place = (arr, isRight) => { const tot = colH(arr); let y = cy - tot / 2;
    arr.forEach(cp => { const x = isRight ? W - MR - KW : MR, ex = isRight ? x : x + KW, ey = y + cp.h / 2, sx = cx + (isRight ? 90 : -90); let g = "";
      g += `<path d="M${sx} ${cy} C ${sx + (isRight ? 110 : -110)} ${cy}, ${ex + (isRight ? -70 : 70)} ${ey}, ${ex} ${ey}" fill="none" stroke="#b9c6c0" stroke-width="2.5"/>`;
      g += `<rect x="${x}" y="${y}" width="${KW}" height="${cp.h}" rx="16" fill="${cp.col}"/>`;
      g += `<circle cx="${ex}" cy="${ey}" r="18" fill="#fff" stroke="${cp.col}" stroke-width="2.5"/><text x="${ex}" y="${ey + 8}" text-anchor="middle" fill="${cp.col}" font-size="22" font-weight="700">${toAr(off + cp.i + 1)}</text>`;
      cp.tl.forEach((t, j) => g += `<text x="${x + KW / 2}" y="${y + 34 + j * 32}" text-anchor="middle" fill="#fff" font-size="27" font-weight="700">${esc(t)}</text>`);
      cp.sb.forEach((z, j) => g += `<text x="${x + KW - 16}" y="${y + 34 + (cp.tl.length - 1) * 32 + 30 + j * 27}" text-anchor="start" fill="#ffffffdd" font-size="20">• ${esc(tjShort(z.t, 27))}</text>`);
      if (lk) { const u = lk(kids[cp.i], cp.i); if (u) g = `<a href="${esc(u)}">${g}</a>`; }
      s += g; y += cp.h + 16; }); };
  place(RC, true); place(LC, false);
  let rt = tjLines(c.t, 10); if (rt.length > 3) rt = [rt[0], rt[1], rt[2] + "…"]; rt = rt.slice(0, 3);
  s += `<circle cx="${cx}" cy="${cy}" r="98" fill="none" stroke="#0f5c4d33" stroke-width="14"/><circle cx="${cx}" cy="${cy}" r="90" fill="${TJP.lv[0]}"/>`;
  rt.forEach((t, j) => s += `<text x="${cx}" y="${cy + (j - (rt.length - 1) / 2) * 34 + 11}" text-anchor="middle" fill="#fff" font-size="30" font-weight="700">${esc(t)}</text>`);
  return s + "</svg>";
}
function tjPrintDoc(T, size, mode, noprint, lv, font) {
  if (mode === "po") return tjPosterDoc(T, size, noprint, lv, font);
  if (mode === "kh") return tjKhDoc(T, size, noprint, lv, font);
  lv = +lv || 3; font = font || "";
  const FF = font ? "'" + font + "',Amiri,serif" : "Amiri,'IBM Plex Sans Arabic',serif", FCSS = font ? `body{font-family:"${font}","IBM Plex Sans Arabic",sans-serif}h1,h2,h3,h4,h5,h6,.band h1,.igband h1{font-family:"${font}",Amiri,serif}` : "";
  const Z = TJP.sizes[size] || TJP.sizes.A4, slides = size === "S", tree = lv < 3 ? tjPrep(tjFilter({ t: T.m.t, s: T.m.s, p: T.m.p, c: T.m.c }, lv + 1, T.a, T.z)) : (T.full || T.tree), roots = tree.c || [], pal = i => TJC[i % TJC.length], code = i => "ف" + toAr(i + 1), bu = i => location.origin + "/tashjir/" + T.id + "?branch=" + (i + 1), qrb = i => slides ? "" : `<div class="qrbox"><div class="qrc">${tjQRSvg(bu(i), 64)}<b>${code(i)}</b></div></div>`;
  const qrh = (i, r) => `<div class="rh">${tjQRSvg(bu(i), 64)}<b style="color:${pal(i)}">${code(i)}</b><span>${esc(r.t)}</span></div>`;
  const pgr = n => Array.isArray(n.p) ? "ص " + toAr(n.p[0]) + (n.p[1] && n.p[1] !== n.p[0] ? "–" + toAr(n.p[1]) : "") : n.p ? "ص " + toAr(n.p) : "";
  // طبقة الروابط الحية (66673024): كل عنصر في الملف يقود إلى موضعه في الموقع — عنوان/إطار ← الشجرة الحية مع وميض، رقم صفحة ← نص الكتاب
  const ORIG = location.origin, BID = String(T.id).startsWith("m:") ? "" : T.id, LIVE = `${ORIG}/tashjir/${T.id}`;
  const lurl = p => `${ORIG}/tashjir/${T.id}?lvl=3&focus=${p}`;
  const bkurl = n => { const p = n && (Array.isArray(n.p) ? n.p[0] : n.p); return BID && p ? `${ORIG}/book/${BID}/${p}` : ""; };
  const AL = (u, s) => u ? `<a class="plk" href="${esc(u)}">${s}</a>` : s;
  const PM = new Map(); (function w(nl, pr) { (nl || []).forEach((n, i) => { const p = pr === "" ? String(i) : pr + "." + i; PM.set(n, p); w(n.c, p); }); })(roots, "");
  const nurl = n => lurl(PM.get(n) || "0");
  const CAP = { A4: 2600, A5: 1300, A3: 5600, S: 99999 }[size] || 2600, wt = n => (n.t || "").length + (n.q || "").length * .9 + (n.s || "").length * .5 + 40 + (n.c || []).reduce((t, c) => t + wt(c), 0); // الفرع الذي يتسع في صفحة لا يُقطع بين صفحتين
  const body = (n, d, num) => { // قائمة ملونة بحسب المستوى
    if (n.g) return `<p class="ev"><b>الأدلة:</b> ${(n.c || []).map(v => esc(v.t) + (v.s ? " (" + esc(v.s.replace("ورد ", "").replace(" في هذا الموضع", "")) + ")" : "")).join(" ❖ ")}</p>`;
    const lv = Math.min(d, 4);
    let k = 0; return `<div class="n l${lv}${wt(n) <= CAP ? " keep" : ""}"><h${Math.min(6, lv + 2)}><span class="nm">${num}</span>${AL(nurl(n), esc(n.t))} <small>${AL(bkurl(n), pgr(n))}</small></h${Math.min(6, lv + 2)}>${n.q ? `<p class="ct">«${esc(n.q)}»</p>` : ""}${n.s && !n.g && !n.k ? `<p class="cs">${esc(n.s)}</p>` : ""}${(n.c || []).map(c => c.g ? body(c, d + 1, "") : body(c, d + 1, num + "." + toAr(++k))).join("")}</div>`; };
  let pages = [];
  const pre = roots.filter(r => !(r.c || []).length), main = roots.map((r, i) => [r, i]).filter(x => (x[0].c || []).length);
  const legend = `<div class="lg"><i style="background:#0f5c4d"></i>رأس الباب <i style="background:#1f5f70"></i>عنوان الباب <i style="background:#3c7a3b"></i>عنوان رئيسي <i style="background:#8a5a2b"></i>فرعي <i style="background:#6b4fa3"></i>مضمون ودليل</div>`;
  // تقسيم الخرائط الطويلة إلى مقاطع بارتفاع صفحة حتى لا تُقطع بطاقة بين صفحتين (مراجعة ٦ ديسمبر)
  const cardH = (k, subs) => 56 + (subs ? Math.min(5, (k.c || []).filter(x => !x.g).length) * 28 + ((k.c || []).filter(x => !x.g).length > 5 ? 26 : 0) : 0) + (tjLines(k.t, 24).length - 1) * 30;
  const colMax2 = hs => { if (!hs.length) return 0; const n = Math.ceil(hs.length / 2), c1 = hs.slice(0, n).reduce((a, x) => a + x, 0) + (n - 1) * 16, c2 = hs.slice(n).reduce((a, x) => a + x, 0) + Math.max(0, hs.length - n - 1) * 16; return Math.max(c1, c2); };
  const mapChunks = (kids, subs, cap) => { const out = []; let cur = []; kids.forEach(k => { const t = [...cur, k]; if (cur.length && colMax2(t.map(x => cardH(x, subs))) > cap) { out.push(cur); cur = [k]; } else cur = t; }); if (cur.length) out.push(cur); return out; };
  // كتاب ذو جذر واحد («فصول أخرى» مثلًا): الخريطة العامة والفهرس يعرضان فصوله الحقيقية لا الجذر الواحد
  const single = roots.length === 1, covKids = single ? (roots[0].c || []).filter(x => !x.g) : roots;
  pages.push(`<section class="pg cover"><h1>${AL(LIVE, esc(T.m.t))}</h1><p>${esc(T.m.a || "")}</p><h2>الخريطة العامة للكتاب</h2>${single && covKids.length ? mapChunks(covKids, false, 900).map(g => `<div class="keep">${tjMapSvg({ t: T.m.t }, g, pal, false, FF, nurl)}</div>`).join("") : tjMapSvg({ t: T.m.t }, roots.map((r, i) => Object.assign({}, r, { t: code(i) + " · " + r.t })), pal, false, FF, (k, j) => bu(j))}<p class="plnote">هذا الملف تفاعلي: اضغط أي عنوان أو إطار أو رقم صفحة فيه ليفتح موضعه في ${esc(SITENAME)} — العناوين تهبط بك على العنصر نفسه في الشجرة الحية، وأرقام الصفحات تفتح نص الكتاب.</p><p class="ft">${AL(LIVE, esc(SITENAME))} — تشجير آلي حتمي من عناوين الكتاب</p></section>`);
  if (!slides) pages.push(single && covKids.length
    ? `<section class="pg"><h2>فهرس فصول الكتاب</h2><table class="idx"><thead><tr><th>الرمز</th><th>الفصل</th><th>صفحات الكتاب</th></tr></thead><tbody>${covKids.map((f, j) => `<tr><td><b style="color:${pal(0)}">${AL(nurl(f), toAr(j + 1))}</b></td><td>${AL(nurl(f), esc(f.t))}</td><td>${AL(bkurl(f), pgr(f))}</td></tr>`).join("")}</tbody></table><p class="mut">كل صف في الفهرس رابط يهبط على الفصل نفسه في النسخة التفاعلية، ورقم الصفحة يفتح نص الكتاب.</p><p class="ft">${AL(LIVE, esc(SITENAME))} — تشجير آلي حتمي من عناوين الكتاب</p></section>`
    : `<section class="pg"><h2>فهرس الأبواب</h2><table class="idx"><thead><tr><th>الرمز</th><th>الفرع</th><th>صفحات الكتاب</th></tr></thead><tbody>${roots.map((r, i) => `<tr><td><b style="color:${pal(i)}">${AL(bu(i), code(i))}</b></td><td>${AL(bu(i), esc(r.t))}</td><td>${AL(bkurl(r), pgr(r))}</td></tr>`).join("")}</tbody></table><p class="mut">كل صف في الفهرس رابط يفتح فرعه في النسخة التفاعلية، ورقم الصفحة يفتح نص الكتاب، ورمز QR في رأس الصفحات يفتح الفرع من المطبوع الورقي.</p><p class="ft">${AL(LIVE, esc(SITENAME))} — تشجير آلي حتمي من عناوين الكتاب</p></section>`);
  const radPages = (r, i) => {
    { const ks = (r.c || []).filter(x => !x.g), gs = paginateKids(ks, true); let off = 0;
      gs.forEach((g, gi) => { pages.push(`<section class="pg"${gi === 0 ? ` id="r${i}"` : ""}>${gi === 0 ? qrb(i) : ""}<h2 style="color:${pal(i)};margin:0">${AL(bu(i), code(i) + " · " + esc(r.t))}${gi ? ` <small>(تابع ${toAr(gi + 1)}/${toAr(gs.length)})</small>` : ""}</h2><p class="pgnum">${AL(bkurl(r), pgr(r))}${gs.length > 1 ? ` • الفصول ${toAr(off + 1)}–${toAr(off + g.length)} من ${toAr(ks.length)}` : ""}</p>${tjMapSvgCircle(r, g, j => pal(i), true, off, FF, nurl)}<p class="ft">${AL(LIVE, esc(T.m.t))} • خريطة الباب</p></section>`); off += g.length; }); }
    r.c.filter(x => !x.g && (x.c || []).filter(y => !y.g).length).forEach(f => { const bs = (f.c || []).filter(x => !x.g), gs = paginateKids(bs, true); let off = 0;
      gs.forEach((g, gi) => pages.push(`<section class="pg"><h3 style="color:${pal(i)}">${esc(r.t)} ◂ ${AL(nurl(f), esc(f.t))} <small>${AL(bkurl(f), pgr(f))}${gi ? ` (تابع ${toAr(gi + 1)}/${toAr(gs.length)})` : ""}</small></h3>${tjMapSvgCircle(f, g, j => TJP.lv[2 + (j % 2) * 1], true, off, FF, nurl)}${gi === 0 && f.q ? `<p class="ct">«${esc(f.q)}»</p>` : ""}<p class="ft">${AL(LIVE, esc(T.m.t))} • تفصيل الفصل</p></section>`)); });
  };
  // تقسيم الخرائط على صفحات عند حدود الفصول/الفروع (لا حشر باب كبير في صفحة) مع تكرار عنوان الباب في المتابعات
  const MAPCAP = 1080; // سعة صفحة A4 بوحدات الخريطة تقريبًا (بعد خصم الترويسة والتذييل وحاشية الخريطة)
  const capH = (k, subs) => { const tl = Math.min(2, tjLines(k.t, 16).length), sb = subs ? Math.min(3, (k.c || []).filter(x => !x.g).length) : 0; return sb ? 32 + (tl - 1) * 32 + 30 + (sb - 1) * 27 + 14 : 32 + (tl - 1) * 32 + 16; };
  const colMax = hs => { if (!hs.length) return 0; const n = Math.ceil(hs.length / 2), c1 = hs.slice(0, n).reduce((a, x) => a + x, 0) + (n - 1) * 16, c2 = hs.slice(n).reduce((a, x) => a + x, 0) + Math.max(0, hs.length - n - 1) * 16; return Math.max(c1, c2); };
  const paginateKids = (kids, subs) => { const out = []; let cur = [], hs = 0;
    kids.forEach(k => { const t = [...cur, k]; if (cur.length && colMax(t.map(x => capH(x, subs))) > MAPCAP) { out.push(cur); cur = [k]; } else cur = t; });
    if (cur.length) out.push(cur); return out; };
  const mmPage = (r, i) => { const ks = (r.c || []).filter(x => !x.g), gs = paginateKids(ks, true); let off = 0;
    gs.forEach((g, gi) => { pages.push(`<section class="pg"${gi === 0 ? ` id="r${i}"` : ""}>${gi === 0 ? qrb(i) : ""}<h2 style="color:${pal(i)};margin:0">${AL(bu(i), code(i) + " · " + esc(r.t))}${gi ? ` <small>(تابع ${toAr(gi + 1)}/${toAr(gs.length)})</small>` : ""}</h2><p class="pgnum">${AL(bkurl(r), pgr(r))}${gs.length > 1 ? ` • الفصول ${toAr(off + 1)}–${toAr(off + g.length)} من ${toAr(ks.length)}` : ""}</p>${tjMapSvgCircle(r, g, j => pal(i), true, off, FF, nurl)}${gi === 0 && r.q ? `<p class="ct">«${esc(r.q)}»</p>` : ""}<p class="ft">${AL(LIVE, esc(T.m.t))} • خريطة ذهنية للباب</p></section>`); off += g.length; }); };
  const IGIC = ["📖", "✨", "📜", "🌿", "🔖"]; // نمط «اللوحة البيانية»: إنفوجرافيك عصري بخط زمني مرقم وأيقونات (65001226)
  const igPages = (r, i) => { const fs = (r.c || []).filter(x => !x.g), col = pal(i);
    for (let k = 0; k < Math.max(1, fs.length); k += 4) { const pt = fs.slice(k, k + 4);
      pages.push(`<section class="pg ig" id="r${i}">${k === 0 ? qrb(i) : ""}<div class="igband" style="background:linear-gradient(135deg,${col},${TJP.lv[0]})"><h1>${AL(bu(i), code(i) + " · " + esc(r.t))}</h1><small>${AL(bkurl(r), pgr(r))}${fs.length > 4 ? " • الفصول " + toAr(k + 1) + "–" + toAr(Math.min(k + 4, fs.length)) + " من " + toAr(fs.length) : ""}</small></div><div class="igt">${pt.map((f, j) => `<div class="igitem"><span class="ign" style="--c:${col}">${toAr(k + j + 1)}</span><div class="igcard" style="border-color:${col};background:${col}14"><h3>${IGIC[(k + j) % IGIC.length]} ${AL(nurl(f), esc(f.t))} <small>${AL(bkurl(f), pgr(f))}</small></h3>${f.q ? `<p class="ct">«${esc(tjShort(f.q, 150))}»</p>` : ""}<ul>${(f.c || []).filter(x => !x.g).slice(0, 4).map(z => `<li>${AL(bkurl(z) || nurl(z), esc(tjShort(z.t, 42)))}</li>`).join("")}</ul></div></div>`).join("")}</div><p class="ft">${AL(LIVE, esc(T.m.t))} • اللوحة البيانية</p></section>`); } };
  const lsPage = (r, i) => pages.push(`<section class="pg flow" id="r${i}" style="--bc:${pal(i)}"><table class="wrap"><thead><tr><td>${qrh(i, r)}</td></tr></thead><tbody><tr><td><div class="band" style="background:${pal(i)}"><h1>${AL(bu(i), code(i) + " · " + esc(r.t))}</h1><small>${AL(bkurl(r), pgr(r))}</small></div>${legend}${r.q ? `<p class="ct">«${esc(r.q)}»</p>` : ""}${mapChunks((r.c || []).filter(x => !x.g), true, 1150).map(g => `<div class="keep">${tjMapSvg(r, g, () => pal(i), true, FF, nurl)}</div>`).join("")}${(() => { let k = 0; return (r.c || []).map(c => c.g ? body(c, 1, "") : body(c, 1, toAr(++k))).join(""); })()}<p class="ft">${AL(LIVE, esc(T.m.t))}</p></td></tr></tbody></table></section>`);
  if (mode === "rad") {
    main.forEach(([r, i]) => radPages(r, i));
  } else if (mode === "mm") {
    main.forEach(([r, i]) => mmPage(r, i));
  } else if (mode === "ig") {
    main.forEach(([r, i]) => igPages(r, i));
  } else if (mode === "mix") { // متنوع: يجمع الأنماط الأربعة بالتناوب بحسب كل باب
    main.forEach(([r, i]) => (i % 4 === 0 ? lsPage : i % 4 === 1 ? radPages : i % 4 === 2 ? mmPage : igPages)(r, i));
  } else if (slides) {
    if (pre.length) pages.push(`<section class="pg sl"><div class="band" style="background:${TJP.lv[0]}"><h1>مقدمات الكتاب</h1></div><ul class="big">${pre.map(r => `<li>${AL(nurl(r), esc(r.t))} <small>${AL(bkurl(r), pgr(r))}</small></li>`).join("")}</ul></section>`);
    main.forEach(([r, i]) => {
      pages.push(`<section class="pg sl"><div class="band" style="background:${pal(i)}"><h1>${AL(bu(i), esc(r.t))}</h1><small>${AL(bkurl(r), pgr(r))}</small></div><ul class="big">${(r.c || []).filter(x => !x.g).map(f => `<li>${AL(nurl(f), esc(f.t))} <small>${AL(bkurl(f), pgr(f))}</small></li>`).join("")}</ul>${r.q ? `<p class="ct">«${esc(r.q)}»</p>` : ""}</section>`);
      (r.c || []).filter(x => !x.g).forEach(f => { const subs = (f.c || []).filter(x => !x.g), ev = (f.c || []).find(x => x.g), parts = []; for (let k = 0; k < Math.max(1, subs.length); k += 4) parts.push(subs.slice(k, k + 4));
        parts.forEach((pt, j) => pages.push(`<section class="pg sl"><div class="band" style="background:${TJP.lv[1]}"><h2>${AL(nurl(f), esc(f.t))}${parts.length > 1 ? " (" + toAr(j + 1) + "/" + toAr(parts.length) + ")" : ""}</h2><small>${AL(bu(i), esc(r.t))} • ${AL(bkurl(f), pgr(f))}</small></div>${j === 0 && f.q ? `<p class="ct">«${esc(f.q)}»</p>` : ""}<ul>${pt.map(s => `<li><b style="color:${TJP.lv[2]}">${AL(nurl(s), esc(s.t))}</b> <small>${AL(bkurl(s), pgr(s))}</small>${s.q ? `<div class="ct">«${esc(typeof SK !== "undefined" ? SK.clip(s.q, 150).t : tjShort(s.q, 150))}»</div>` : ""}</li>`).join("")}</ul>${j === parts.length - 1 && ev ? `<p class="ev">${typeof SK !== "undefined" ? SK.cnt(ev.c.length, "دليل") : toAr(ev.c.length) + " دليلًا"}: ${esc(ev.c.slice(0, 3).map(v => v.t).join(" ❖ "))}${ev.c.length > 3 ? " …" : ""}</p>` : ""}</section>`)); });
    });
  } else {
    if (pre.length) pages.push(`<section class="pg flow"><div class="band" style="background:${TJP.lv[0]}"><h1>مقدمات الكتاب</h1></div>${pre.map(r => `<div class="n l1"><h3>${AL(nurl(r), esc(r.t))} <small>${AL(bkurl(r), pgr(r))}</small></h3></div>`).join("")}</section>`);
    main.forEach(([r, i]) => lsPage(r, i));
  }
  const css = `@page{size:${Z[0]};margin:${slides ? "0" : "17mm 9mm 12mm"};${slides ? "" : "@bottom-center{content:counter(page);font-size:8pt;color:#5b6b66}"}}table.wrap{width:100%;border-collapse:collapse}table.wrap>thead>tr>td,table.wrap>tbody>tr>td{padding:0;border:0}.rh{display:flex;align-items:center;gap:8px;font-size:9pt;color:#5b6b66;border-bottom:1px solid #ddd;padding-bottom:3px;margin-bottom:5px}.rh svg{width:13mm;height:13mm}.qrbox{margin-bottom:4px}.qrc{display:flex;align-items:center;gap:4px;font-size:8pt}.qrc svg{width:13mm;height:13mm}.band h1{string-set:brt content(text)}h2{string-set:brt content(text)}table.idx{border-collapse:collapse;width:100%;font-size:.8em;margin:6px 0}.idx td,.idx th{border-bottom:1px solid #ddd;padding:2px 6px;text-align:right}a.pref{color:inherit;text-decoration:none}a.pref::after{content:target-counter(attr(href), page)}.plk{color:inherit;text-decoration:none}.plnote{font-size:.85em;color:#5b6b66;background:#f4f1e8;border-radius:8px;padding:5px 12px;margin:8px 0;line-height:1.8}*{box-sizing:border-box}body{margin:0;font-family:"IBM Plex Sans Arabic","Amiri",sans-serif;color:#14231f;direction:rtl;font-size:${size === "A5" ? "9.5" : size === "A3" ? "13" : "11"}pt;line-height:1.7}
  .pg{page-break-after:always;break-after:page;position:relative;${slides ? `width:${Z[1]};height:${Z[2]};overflow:hidden;padding:10mm 14mm;` : ""}}.pg.flow{page-break-after:auto;break-before:page}svg{display:block;margin:0 auto;max-width:100%;${slides ? 'max-height:140mm;' : ''}}
  h1{font-family:Amiri,serif;font-size:1.9em;margin:.2em 0;color:#0f5c4d}h2{font-family:Amiri,serif;font-size:1.4em;margin:.5em 0}h3,h4,h5,h6{margin:.3em 0}small{font-weight:400;opacity:.8;font-size:.8em;margin-inline-start:6px}
  .band{color:#fff;border-radius:12px;padding:8px 16px;margin-bottom:8px}.band h1,.band h2{color:#fff;margin:0}.cover{text-align:center}
  .n{border-inline-start:4px solid;padding:2px 10px 2px 0;margin:6px 0}.keep{break-inside:avoid-page;page-break-inside:avoid}.nm{display:inline-block;min-width:1.6em;margin-inline-end:4px;padding:0 5px;border-radius:6px;background:var(--bc,#1f5f70);color:#fff;font-size:.8em;text-align:center}.l1{border-color:var(--bc,#1f5f70);background:#f6f8f7;border-radius:8px;padding:4px 10px}.l1>h3{color:var(--bc,#1f5f70);font-size:1.25em}.l2>h4{font-size:1.1em}.l2{border-color:#3c7a3b}.l2>h4{color:#3c7a3b}.l3,.l4{border-color:#8a5a2b}.l3>h5,.l4>h6{color:#8a5a2b}
  .ct{color:#4b3f86;background:#f4f1fa;border-radius:8px;padding:4px 10px;margin:3px 0;font-size:.92em}.cs,.ev{font-size:.92em;color:#5b6b66;margin:2px 0}.ev{color:#4b3f86;background:#faf7ee;border-radius:6px;padding:3px 8px}
  .lg{font-size:.75em;margin:4px 0 8px}.lg i{display:inline-block;width:12px;height:12px;border-radius:3px;margin:0 8px 0 3px;vertical-align:middle}.ft{position:${slides ? "absolute" : "static"};bottom:4mm;font-size:.7em;color:#8a9892;text-align:center;width:100%}
  .sl ul{list-style:none;padding:0;margin:6px 0;font-size:1.05em}.sl li{margin:8px 0;padding:6px 12px;background:#f7faf8;border:1px solid #cfe0cf;border-radius:8px}.sl ul.big li{font-size:1.25em}.sl .ct{font-size:.85em}
  .pgnum{color:#8a9892;font-size:.85em;margin:2px 0 8px}.ig{background:#fbfcfb}.igband{border-radius:16px;padding:14px 18px;color:#fff;margin-bottom:14px}.igband h1{margin:0;color:#fff}.igband small{opacity:.92;color:#fff}
  .igt{border-inline-start:4px dashed #cfe0d8;margin-inline-start:16px;padding-inline-start:16px;display:flex;flex-direction:column;gap:14px}
  .igitem{position:relative;break-inside:avoid}.ign{position:absolute;inset-inline-start:-38px;top:8px;width:36px;height:36px;border-radius:50%;background:var(--c);color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:1.05em;border:3px solid #fff;box-shadow:0 0 0 2px var(--c)}
  .igcard{border:2.5px solid;border-radius:14px;padding:8px 14px}.igcard h3{margin:0 0 4px;font-size:1.15em}.igcard ul{margin:2px 0;padding-inline-start:18px;font-size:.95em}.igcard .ct{font-size:.95em}` + FCSS;
  return `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><base href="${location.origin}/"><title>${esc(T.m.t)}</title><link rel="stylesheet" href="assets/fonts/fonts.css"><style>${css}</style>${pages.join("")}${slides ? (noprint ? "" : `<script>onload=()=>setTimeout(()=>{document.fonts.ready.then(()=>print())},600)<\/script>`) : `<script>onload=()=>setTimeout(()=>{window.__pgdone=1;${noprint ? "" : "document.fonts.ready.then(()=>print())"}},600)<\/script>`}</html>`;
}
document.addEventListener("click", e => { const b = e.target.closest("[data-act=tjmd]"); if (!b) return; e.preventDefault(); TJS.pmd = b.dataset.md || "ls"; b.parentElement.querySelectorAll(".tjmd").forEach(x => x.classList.toggle("on", x === b)); });
document.addEventListener("click", e => { const b = e.target.closest("[data-act=tjprint]"); if (!b) return; e.preventDefault(); const T = window.__tj; if (!T) return; const sz = ($("#tjpsz") || {}).value || "A4", md = TJS.pmd || "ls", lv = ($("#tjplv") || {}).value || 3, ff = ($("#tjpf") || {}).value || "";
  if (typeof closeSheet === "function") closeSheet();
  if (typeof PDFVIEW !== "undefined") { PDFVIEW.print(tjPrintDoc(T, sz, md, true, lv, ff), "طباعة: " + T.m.t); if (md === "po") document.fonts.ready.then(() => document.querySelectorAll("#pdfview .po-pg").forEach(p => tjPoFit(p))); if (md === "kh") document.fonts.ready.then(() => document.querySelectorAll("#pdfview .kh-pg").forEach(p => tjKhFit(p))); return; }
  const w = window.open("", "_blank"); if (!w) return toast("اسمح بالنوافذ المنبثقة"); w.document.write(tjPrintDoc(T, sz, md, false, lv, ff)); w.document.close(); });
/* مولّد QR صغير (وضع البايت، تصحيح M، إصدارات 1–10، قناع 0) — يُستعمل لرمز فرع التشجير في الطباعة */
function tjQR(text) {
  const bytes = Array.from(new TextEncoder().encode(text)), ECC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26], NB = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
  const raw = v => { let r = (16 * v + 128) * v + 64; if (v >= 2) { const a = Math.floor(v / 7) + 2; r -= (25 * a - 10) * a - 55; if (v >= 7) r -= 36; } return r; };
  let ver = 1; for (; ver <= 10; ver++) { const cap = Math.floor(raw(ver) / 8) - ECC[ver] * NB[ver]; if (bytes.length + (ver < 10 ? 2 : 3) <= cap) break; }
  if (ver > 10) return null;
  const cap = Math.floor(raw(ver) / 8) - ECC[ver] * NB[ver], bits = []; const put = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push((v >>> i) & 1); };
  put(4, 4); put(bytes.length, ver < 10 ? 8 : 16); bytes.forEach(b => put(b, 8)); put(0, Math.min(4, cap * 8 - bits.length)); while (bits.length % 8) bits.push(0);
  const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(""), 2)); for (let p = 0xEC; data.length < cap; p ^= 0xEC ^ 0x11) data.push(p);
  // Reed–Solomon
  const exp = new Array(512), log = new Array(256); let x = 1; for (let i = 0; i < 255; i++) { exp[i] = x; log[x] = i; x <<= 1; if (x & 256) x ^= 0x11D; } for (let i = 255; i < 512; i++) exp[i] = exp[i - 255];
  const mul = (a, b) => a && b ? exp[log[a] + log[b]] : 0, ne = ECC[ver]; let gen = [1]; for (let i = 0; i < ne; i++) { const g = new Array(gen.length + 1).fill(0); gen.forEach((c, j) => { g[j] ^= c; g[j + 1] ^= mul(c, exp[i]); }); gen = g; }
  const nb = NB[ver], total = Math.floor(raw(ver) / 8), short = nb - total % nb, sl = Math.floor(total / nb) - ne, blocks = []; let k = 0;
  for (let i = 0; i < nb; i++) { const d = data.slice(k, k + sl + (i < short ? 0 : 1)); k += d.length; const r = new Array(ne).fill(0); d.forEach(b => { const f = b ^ r.shift(); r.push(0); gen.slice(1).forEach((c, j) => r[j] ^= mul(c, f)); }); blocks.push([d, r]); }
  const out = []; for (let i = 0; i <= sl; i++) blocks.forEach(([d]) => { if (i < d.length) out.push(d[i]); }); for (let i = 0; i < ne; i++) blocks.forEach(([, r]) => out.push(r[i]));
  const n = ver * 4 + 17, M = Array.from({ length: n }, () => new Array(n).fill(false)), F = Array.from({ length: n }, () => new Array(n).fill(false));
  const set = (r, c, v) => { if (r >= 0 && c >= 0 && r < n && c < n) { M[r][c] = v; F[r][c] = true; } };
  const finder = (r, c) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)); set(r + dy, c + dx, d !== 2 && d !== 4); } };
  for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  finder(3, 3); finder(3, n - 4); finder(n - 4, 3);
  if (ver > 1) { const na = Math.floor(ver / 7) + 2, st = Math.ceil((ver * 4 + 4) / (na * 2 - 2)) * 2, pos = [6]; for (let p = n - 7; pos.length < na; p -= st) pos.splice(1, 0, p);
    pos.forEach((r, i) => pos.forEach((c, j) => { if ((i === 0 && j === 0) || (i === 0 && j === na - 1) || (i === na - 1 && j === 0)) return; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(r + dy, c + dx, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); })); }
  const fmt = mask => { let d = mask, r = d; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537); return ((d << 10 | r) ^ 0x5412); };
  const drawFmt = mask => { const b = fmt(mask), g = i => ((b >>> i) & 1) !== 0;
    for (let i = 0; i <= 5; i++) set(i, 8, g(i)); set(7, 8, g(6)); set(8, 8, g(7)); set(8, 7, g(8)); for (let i = 9; i < 15; i++) set(8, 14 - i, g(i));
    for (let i = 0; i < 8; i++) set(8, n - 1 - i, g(i)); for (let i = 8; i < 15; i++) set(n - 15 + i, 8, g(i)); set(n - 8, 8, true); };
  drawFmt(0);
  if (ver >= 7) { let r = ver; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1F25); const b = ver << 12 | r; for (let i = 0; i < 18; i++) { const v = ((b >>> i) & 1) !== 0, a = n - 11 + i % 3, c = Math.floor(i / 3); set(a, c, v); set(c, a, v); } }
  const all = []; out.forEach(b => { for (let i = 7; i >= 0; i--) all.push((b >>> i) & 1); }); let bi = 0;
  for (let right = n - 1; right >= 1; right -= 2) { if (right === 6) right = 5; for (let v = 0; v < n; v++) for (let j = 0; j < 2; j++) { const c = right - j, up = ((right + 1) & 2) === 0, r = up ? n - 1 - v : v; if (!F[r][c] && bi < all.length) { M[r][c] = all[bi++] === 1; } } }
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (!F[r][c] && (r + c) % 2 === 0) M[r][c] = !M[r][c];
  return M;
}
function tjQRSvg(text, px) { const M = tjQR(text); if (!M) return ""; const n = M.length; let d = ""; M.forEach((row, r) => row.forEach((v, c) => { if (v) d += `M${c + 4} ${r + 4}h1v1h-1z`; })); return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n + 8} ${n + 8}" width="${px}" height="${px}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`; }
