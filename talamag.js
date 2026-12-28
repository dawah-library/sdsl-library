/* «مجلة تحت العشرين» (TMAG) — ركن في قسم الطلائع (طلب المدير، ٢٩ نوفمبر ٢٠٢٦)، على نهج مجلة لجنة الطلائع بالجمعية التي كانت توزع على الطلاب بمصر.
   عدد شهري للمرحلتين العليين (رواد العلم ١٢–١٥ والناشئة ١٥–٢٠): فقرات تربوية وتوجيهية قصيرة بنص كلام مشايخ الدعوة السلفية من كتبهم ومقالاتهم ومنشوراتهم،
   ووصايا السلف من موسوعة الآثار، وحدث وتعليق يواكب المستجدات، وركن للفتيات وركن للشباب، وفقرات تفاعلية (مسابقة بنجوم، أكمل الوصية، من القائل؟، اختبر نفسك،
   تحدي الشهر، رأيك يهمنا)، وروابط إلى أقسام المكتبة. كل فقرة تحيل إلى موضعها (#/book، #/post، #/athar).
   البيانات: data/tala-mag/index.json (الأعداد) و data/tala-mag/<n>.json (فقرات العدد). المسودات من tools/tala-mag.py (st=draft) لا تظهر حتى تعتمدها الإدارة.
   التقدم (الإجابات والتحدي والتصويت) في ملف الطفل (TKID.mag)، وللزائر في S.tmag. يُستدعى من tala.js (#/talaea/mag). */
const TMAG = (() => {
  let C = null, IDX = null; const ISS = {};
  const RAW = p => "https://raw.githubusercontent.com/" + ((typeof CFG !== "undefined" && CFG.repo) || "dawah-library/sdsl-library") + "/main/data/tala-mag/" + p + "?t=" + Math.floor(Date.now() / 300e3);
  const get = async p => { for (const u of [RAW(p), "data/tala-mag/" + p]) { try { const r = await fetch(u); if (r.ok) return await r.json(); } catch (e) { } } return null; };
  const staff = () => (typeof isAdmin === "function" && isAdmin()) || (typeof can === "function" && can("tala")) || (typeof Cloud !== "undefined" && Cloud.staff && Cloud.staff());
  const idx = async f => { if (!IDX || f) IDX = (await get("index.json")) || { issues: [] }; return IDX; };
  const issue = async n => ISS[n] || (ISS[n] = await get(n + ".json"));
  const pub = () => (IDX.issues || []).filter(x => x.st === "ok" || staff()).sort((a, b) => b.n - a.n);
  const T = () => { const s = TKID.mag(); s.a = s.a || {}; s.ch = s.ch || {}; s.p = s.p || {}; s.sf = s.sf || {}; return s; };
  const para = t => String(t || "").split("\n").map(x => x.trim()).filter(Boolean).map(p => /\.\.\.\s/.test(p) && p.length < 120 ? `<p class="tmpoem">${esc(p).replace(/\s*\.\.\.\s*/, "<span>✦</span>")}</p>` : `<p>${esc(p)}</p>`).join("");
  // نص طويل: يظهر أوله، والباقي بزر «أكمل القراءة» (لا يُختصر النص، يُطوى فقط)
  const body = (t, lim = 520) => { const ps = String(t || "").split("\n").filter(x => x.trim()); let n = 0, i = 0; for (; i < ps.length; i++) { n += ps[i].length; if (n > lim && i) break; }
    return i >= ps.length ? para(t) : para(ps.slice(0, i).join("\n")) + `<div class="tmmore" hidden>${para(ps.slice(i).join("\n"))}</div><button class="tmexp" data-tm="exp">أكمل القراءة ▾</button>`; };
  const src = (s, by) => s ? `<p class="tmsrc">${by ? `<b>${esc(by)}</b> — ` : ""}<a href="${esc(s.u)}">${esc(s.l)} ←</a></p>` : (by ? `<p class="tmsrc"><b>${esc(by)}</b></p>` : "");
  const fmtD = d => { try { return new Date(d).toLocaleDateString("ar-EG", { day: "numeric", month: "long" }); } catch (e) { return d; } };
  const mix = a => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(x => x[1]);
  // ---------- الألوان (طلب المدير: متناسقة مبهجة لا تحجب النص) ----------
  // كل لون لمسة (accent) يُعمَّق آليًّا حتى يبلغ تباين ٤٫٨:١ على الأبيض (WCAG AA بهامش)، وخلفية الفقرة تدرّج خفيف منه نفسه؛
  // فيبقى العنوان والروابط والأزرار مقروءة أيًّا كان لون العدد أو الحلقة في البيانات. الفحص: tools/contrast-check.js
  const rgb = h => { h = String(h || "#5b2ee5").replace("#", ""); if (h.length === 3) h = h.replace(/./g, c => c + c); return [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16) || 0); };
  const hex = c => "#" + c.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
  const lum = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
  const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const ink = (h, t = 4.8) => { let c = rgb(h); for (let i = 0; i < 40 && cr(c, [255, 255, 255]) < t; i++) c = c.map(v => v * .93); return hex(c); };
  const tint = (h, k = .92) => hex(rgb(h).map(v => v + (255 - v) * k));
  // لوحة واحدة متناسقة: تدرجات بدرجة إشباع وعمق متقاربين (نيلي، فيروزي، وردي، كهرماني، سماوي، بنفسجي، أخضر، برتقالي)
  const PAL = ["#4f46e5", "#0f766e", "#be185d", "#b45309", "#0369a1", "#7c3aed", "#15803d", "#c2410c"].map(c => [ink(c), tint(c, .93)]);
  // أيقونات عصرية موحدة (Lucide) لكل فقرة بدل الرموز التعبيرية
  const ICN = { kalima: "pen-line", ayah: "book-open", allamani: "graduation-cap", manshurat: "graduation-cap", tweets: "feather", fatwa: "message-circle-question", fatawa: "message-circle-question", sura: "camera", faiz: "trophy", tarif: "smile", dahik: "smile", salaf: "scroll-text", maqal: "newspaper", hadath: "megaphone", fatayat: "flower-2", shabab: "shield", akmil: "puzzle", alqail: "users", musabaqa: "trophy", tahaddi: "flame", raik: "vote", shakhsiya: "circle-user", kitab: "book-marked", rihla: "compass", shahr: "calendar-days", asmaa: "sparkles", sunan: "sunrise", sahabi: "shield-check", shiir: "quote", qissa: "book-open-text", asl: "image", fahras: "list", kabsula: "pill", niyyat: "target", qaida: "ruler", rattib: "list-checks", sihha: "heart-pulse", rukn: "landmark", qudwati: "star", tarikh: "history", roshta: "clipboard-check", nasaih: "backpack", limatha: "circle-help", hamsa: "heart", dhahab: "sparkles", projects: "rocket" };
  const TYP = { edit: "pen-line", art: "newspaper", event: "megaphone", quotes: "scroll-text", series: "layers", shaykh: "graduation-cap", tweets: "feather", fatwa: "message-circle-question", ask: "list-checks", tips: "pill", rule: "ruler", photo: "image", photoc: "camera", cards: "layout-grid", rukn: "sparkles", ayah: "book-open", hadith: "quote", quiz: "trophy", cloze: "puzzle", who: "users", self: "battery-charging", challenge: "flame", poll: "vote", book: "book-marked", links: "compass", profile: "circle-user", fix: "heart-pulse", info: "moon-star", poster: "sparkles", split: "columns-2", order: "list-checks", gallery: "image", toc: "list", story: "book-open-text", nabd: "mail-open" };
  const EMO = { "🚀": "rocket", "🕋": "landmark", "💪": "zap", "📚": "library", "🌙": "moon-star", "❤️‍🩹": "heart-pulse", "🎒": "backpack", "🏮": "moon-star", "🎈": "gift", "⚽": "trophy", "🌱": "sprout", "💧": "waves", "⚓": "shield", "🗓️": "calendar-days", "🤝": "heart-handshake", "🏡": "house", "🌿": "leaf", "🛡️": "shield", "📱": "messages-square", "💎": "sparkles", "📖": "book-open" };
  const icn = b => ICN[b.id] || (/^t\d+$/.test(b.id) ? "target" : /^s-/.test(b.id) ? "layers" : /^(nb|x)/.test(b.id) && TYP[b.t] ? TYP[b.t] : TYP[b.t]) || "sparkles";
  const icoH = (name, emo, sz) => typeof ic === "function" && typeof ICONS !== "undefined" && ICONS[name] ? ic(name, sz || 24) : esc(emo || "✦");
  const LOGO = "assets/tala-mag/logo.png"; // شعار المجلة الورقية بخطه الأصلي (مقتطع من غلاف عدد «قصة الحج»)
  // ترميز نصوص الأرشيف: [[كلام النبي ﷺ والآيات]] {{الحوار والرواية}} ((شرح)) !!سطر بارز!!
  const mark = t => esc(t).replace(/\[\[([\s\S]*?)\]\]/g, '<span class="mr">$1</span>').replace(/\{\{([\s\S]*?)\}\}/g, '<span class="mb">$1</span>').replace(/\(\(([\s\S]*?)\)\)/g, '<span class="mn">($1)</span>').replace(/!!([\s\S]*?)!!/g, '<strong class="mh">$1</strong>');
  const mpara = t => String(t || "").split("\n").filter(x => x.trim()).map(p => `<p>${mark(p)}</p>`).join("");
  const font = () => { if (document.getElementById("tmfont")) return; const l = document.createElement("link"); l.id = "tmfont"; l.rel = "stylesheet"; l.href = "https://fonts.googleapis.com/css2?family=Lalezar&display=swap"; document.head.appendChild(l); };

  // الغلاف المرسوم: ألوان العدد (pal)، والرقم في دائرة «٢٠»، وأشكال هندسية متحركة
  function cover(I, big) {
    const p = I.pal || ["#5b2ee5", "#ff6b6b", "#ffd166", "#06d6a0"], g = "tmg" + I.n;
    return `<div class="tmcover${big ? " big" : ""}${I.img ? " ph" : ""}" style="--c1:${ink(p[0], 5.5)};--c2:${ink(p[1], 3)};--c3:${p[2]};--c4:${p[3]}"><svg viewBox="0 0 600 360" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${p[0]}"/><stop offset="1" stop-color="${p[1]}"/></linearGradient></defs>
      <rect width="600" height="360" fill="url(#${g})"/><circle cx="520" cy="60" r="120" fill="${p[2]}" opacity=".35"/><circle cx="70" cy="330" r="110" fill="${p[3]}" opacity=".35"/>
      <path d="M0 250 Q150 200 300 250 T600 240 V360 H0z" fill="#fff" opacity=".12"/><path d="M40 70l14 0M47 63l0 14M540 300l14 0M547 293l0 14M300 40l10 0M305 35l0 10" stroke="#fff" stroke-width="3" stroke-linecap="round" class="tw"/>
      <g class="flt"><rect x="470" y="200" width="34" height="34" rx="8" fill="${p[2]}" transform="rotate(20 487 217)"/><circle cx="130" cy="90" r="12" fill="${p[3]}"/><path d="M410 90l12-22 12 22z" fill="#fff" opacity=".7"/></g>
      <path d="M60 300 l20 -12 20 12 20 -12 20 12" stroke="#fff" stroke-width="4" fill="none" opacity=".5"/></svg>${I.img ? `<img class="tmphoto" src="${esc(I.img)}" alt="" loading="lazy">` : ""}
      <div class="tmcv"><div class="tmmast"><img src="${LOGO}" alt="تحت العشرين" width="600" height="600"></div><small class="tmno">${I.arc ? (I.pno ? "العدد " + esc(I.pno) + " من المجلة الورقية" : "من أرشيف المجلة الورقية") : "العدد " + toAr(I.no || I.n)}<span class="sep">/</span>${esc(I.hm || "")}${I.gm ? `<span class="sep">/</span>${esc(I.gm)}` : ""}</small>
      <b class="tmtheme"><i aria-hidden="true">${icoH(EMO[I.ic] || "sparkles", I.ic, 26)}</i> ${esc(I.theme || "")}</b>${I.sub ? `<span class="tmsub">${esc(I.sub)}</span>` : ""}${I.st !== "ok" ? '<em class="tag">مسودة</em>' : ""}</div></div>`;
  }

  async function view(q, ctx) {
    C = ctx; font(); await idx();
    if (q.plan && staff()) return planPage();
    if (q.studio && staff()) return studio(q);
    if (q.inbox && staff()) return inbox();
    if (q.n) return one(+q.n, q);
    const L = pub(), last = L.find(x => x.st === "ok" && !x.arc) || L.find(x => !x.arc) || L[0], A = L.filter(x => x.arc && x !== last).sort((a, b) => (b.date || "").localeCompare(a.date || "")), M = L.filter(x => !x.arc && x !== last), kd = C.kid && C.kid(), young = kd && /^t[12]$/.test(kd.track);
    C.view_(C.head("مجلة تحت العشرين", true) + `<div class="tmag"><section class="tmhub"><h2 class="talat">📰 مجلة «تحت العشرين»</h2>
      <p>مجلتك الشهرية يا بطل: توجيهات تربوية قصيرة من كلام مشايخ الدعوة السلفية في كتبهم ومقالاتهم ومنشوراتهم، ووصايا من كلام السلف، وحدث الشهر وتعليق عليه، وركن للفتيات وركن للشباب، ومسابقات وتحديات بالنجوم ⭐</p>
      ${young ? '<p class="note">هذه المجلة مكتوبة للمرحلتين ١٢–١٥ و١٥–٢٠، ويمكنك قراءتها مع والديك.</p>' : ""}
      ${last ? `<a class="tmlast" href="#/talaea/mag?n=${last.n}">${cover(last, true)}<span class="btn p">📖 ${last.arc ? "اقرأ العدد" : "اقرأ العدد " + toAr(last.no || last.n)}</span></a>` : '<p class="note">العدد الأول بالموقع قيد الإعداد بإذن الله.</p>'}
      ${M.length ? `<h3>📚 الأعداد السابقة</h3><div class="tmarch">${M.map(x => `<a href="#/talaea/mag?n=${x.n}">${cover(x)}</a>`).join("")}</div>` : ""}
      ${A.length ? `<h3>🗞️ من أرشيف المجلة الورقية</h3><p class="mut">أعداد طبعتها لجنة الطلائع ووُزّعت على الطلاب، بنصوصها وصفحاتها الأصلية.</p><div class="tmarch">${A.map(x => `<a href="#/talaea/mag?n=${x.n}">${cover(x)}</a>`).join("")}</div>` : ""}
      ${staff() ? `<div class="tmadm"><b>🛡️ غرفة تحرير المجلة</b><div class="row"><a class="btn" href="#/talaea/mag?plan=1">🗂️ خطة العدد القادم</a><a class="btn" href="#/talaea/mag?studio=1">🎨 استوديو الفقرات</a><a class="btn" href="#/talaea/mag?inbox=1">📨 مشاركات الأعضاء</a></div><p class="mut">تحدد في الخطة العناوين والموضوعات وشخصية العدد ومقولة الشيخ والسلاسل العلمية، ويستكمل الموقع الباقي في يوم التوليد؛ ثم تراجع المسودة فقرةً فقرة (✓ مناسبة، 🔄 بديل، 🗑 حذف) وتعتمدها.</p></div>` : ""}
      ${await fbCorner()}
      ${subForm()}
      <p class="mut">على نهج مجلة لجنة الطلائع بالجمعية التي كانت توزَّع أعدادها على الطلاب بمصر. كل فقرة منسوبة إلى قائلها ومرتبطة بموضعها في المكتبة.</p></section></div></div>`);
  }

  // ---------- الفقرات ----------
  let PEND = new Set();  // فقرات طُلب لها بديل ولم يُجهَّز بعد
  const sec = (b, i, inner, drf) => { const P = PAL[i % PAL.length]; return `<section class="tmpg tm-${b.t}${b.ok ? " okd" : ""}" id="tm-${esc(b.id)}" style="--a:${P[0]};--bg:${P[1]}"><header><i aria-hidden="true">${icoH(icn(b), b.ic)}</i><h3>${esc(b.title)}</h3>${b.g ? `<em class="tmgen">${b.g === "g" ? "🌸 للفتيات" : "🛡️ للشباب"}</em>` : ""}${drf ? `<span class="tmrev">${PEND.has(b.id) ? '<em class="tag">⏳ بديل قيد التجهيز</em>' : ""}<button class="btn s" data-tm="bok" data-id="${esc(b.id)}" title="مناسبة">${b.ok ? "✅" : "✓"}</button><button class="btn s" data-tm="balt" data-id="${esc(b.id)}" title="اطلب بديلًا لهذه الفقرة">🔄</button><button class="btn s" data-tm="del" data-id="${esc(b.id)}" title="حذف الفقرة من المسودة">🗑</button></span>` : ""}</header>${b.hl ? `<p class="tmhl">${esc(b.hl)}</p>` : ""}${b.lead ? `<p class="tmlead">${esc(b.lead)}</p>` : ""}${b.hook ? `<p class="tmhook">${esc(b.hook)}</p>` : ""}${inner}</section>`; };
  const R = {
    edit: b => `<blockquote class="tmedit">${body(b.txt, 700)}</blockquote>${src(b.src, b.by)}`,
    hadith: b => `<div class="tmhad"><span class="q">«</span>${esc(b.txt)}<span class="q">»</span><small>${esc(b.ref || "")}</small></div>${b.note ? `<p class="mut">${esc(b.note)}</p>` : ""}${b.u ? `<p class="tmsrc"><a href="${esc(b.u)}">ابحث عنه في موسوعة الحديث ←</a></p>` : ""}`,
    quotes: b => `<div class="tmqs">${b.items.map(x => `<figure class="tmq"><blockquote>${esc(x.q)}</blockquote><figcaption>${esc(x.w)}${x.src ? ` • <a href="${esc(x.src.u)}">${esc(x.src.l)}</a>` : ""}</figcaption></figure>`).join("")}</div>${b.more ? `<p class="tmsrc"><a href="${esc(b.more.u)}">${esc(b.more.l)} ←</a></p>` : ""}`,
    art: b => `<div class="tmart">${body(b.txt)}</div>${src(b.src, b.by)}`,
    event: b => `<div class="tmbrk"><span>عاجل للشباب</span></div><div class="tmart">${body(b.txt)}</div>${src(b.src, b.by + (b.date ? " (" + fmtD(b.date) + ")" : ""))}${b.ask ? `<div class="tmask">💬 ${esc(b.ask)}</div>` : ""}`,
    season: b => `<div class="tmart">${body(b.txt)}</div>${src(b.src, b.by)}${b.note ? `<aside class="tmnote"><b>⚠️ ${esc(b.note.h)}</b>${para(b.note.txt)}${src(b.note.src, b.note.by)}</aside>` : ""}`,
    posts: b => `<div class="tmposts">${b.items.map(x => `<article class="tmpost"><header><span class="av">${esc((x.by || "؟").replace(/^الشيخ\s+/, "").trim()[0] || "؟")}</span><b>${esc(x.by)}</b>${x.date ? `<small>${fmtD(x.date)}</small>` : ""}</header>${body(x.txt, 300)}${x.u ? `<a class="tmsrc" href="${esc(x.u)}">المنشور كاملًا ←</a>` : ""}</article>`).join("")}</div>`,
    fatwa: b => `<div class="tmfq"><b>السؤال:</b>${para(b.q)}</div><div class="tmfa"><b>الجواب:</b>${para(b.a)}</div>${src(b.src, b.by)}`,
    tips: b => `<ol class="tmtips">${b.items.map(x => `<li>${esc(x)}</li>`).join("")}</ol>${src(b.src)}`,
    book: b => { const bk = typeof lib !== "undefined" && (lib.books || []).find(x => x.id === b.b); return `<div class="tmbook">${bk && typeof bookCard === "function" ? `<div class="tmbk">${bookCard(bk)}</div>` : `<a class="tmbk btn" href="#/book/${esc(b.b)}">📗 افتح الكتاب</a>`}<p>${esc(b.why)}</p></div>${(b.alt || []).length ? `<p class="mut">ومعه: ${b.alt.map(a => `<a href="#/book/${esc(a[0])}">${esc(a[1])}</a> (${esc(a[2])})`).join("، ")}</p>` : ""}`; },
    links: b => `<div class="talag tgames">${b.items.map(([ic, t, d, u]) => `<a class="talac game" href="${esc(u)}"><i aria-hidden="true">${ic}</i><b>${esc(t)}</b><span>${esc(d)}</span></a>`).join("")}</div>`,
    quiz: (b, I) => { const A = T().a[I.n + ":" + b.id] || {}; return `<div class="tmquiz" data-k="${I.n}:${esc(b.id)}">${b.qs.map((x, i) => { const o = mix(x.slice(1)), done = A[i] != null; return `<div class="tmqq${done ? (A[i] ? " ok" : " no") : ""}" data-i="${i}"><p><b>${toAr(i + 1)}. ${esc(x[0])}</b></p><div class="row">${o.map(a => `<button class="btn tmo${done && a === x[1] ? " right" : ""}" data-tm="qa" data-v="${a === x[1] ? 1 : 0}"${done ? " disabled" : ""}>${esc(a)}</button>`).join("")}</div></div>`; }).join("")}<p class="tmscore" aria-live="polite">${score(b, A)}</p></div>`; },
    cloze: (b, I) => R.who({ items: b.items.map(x => ({ q: x.q.replace("____", "<i class='blank'>____</i>"), a: x.a, o: x.o, w: x.w, raw: 1 })), id: b.id }, I, "cz"),
    who: (b, I, kind) => { const A = T().a[I.n + ":" + b.id] || {}; return `<div class="tmquiz" data-k="${I.n}:${esc(b.id)}">${b.items.map((x, i) => { const done = A[i] != null; return `<div class="tmqq${done ? (A[i] ? " ok" : " no") : ""}" data-i="${i}"><p class="tmwq">${x.raw ? x.q.split("<i class='blank'>____</i>").map(esc).join("<i class='blank'>" + (done ? esc(x.a) : "____") + "</i>") : "«" + esc(x.q) + "»"}</p>${x.w && kind === "cz" ? `<small class="mut">— ${esc(x.w)}</small>` : ""}<div class="row">${mix(x.o).map(a => `<button class="btn tmo${done && a === x.a ? " right" : ""}" data-tm="qa" data-v="${a === x.a ? 1 : 0}"${done ? " disabled" : ""}>${esc(a)}</button>`).join("")}</div></div>`; }).join("")}<p class="tmscore" aria-live="polite">${score(b, A, (b.items || []).length)}</p></div>`; },
    self: (b, I) => { const v = T().sf[I.n + ":" + b.id] || []; return `<div class="tmself" data-k="${I.n}:${esc(b.id)}">${b.qs.map((x, i) => `<div class="tmsq" data-i="${i}"><span>${esc(x)}</span><div class="seg">${[["دائمًا", 2], ["أحيانًا", 1], ["نادرًا", 0]].map(([l, s]) => `<button class="btn s${v[i] === s ? " on" : ""}" data-tm="sf" data-s="${s}">${l}</button>`).join("")}</div></div>`).join("")}<div class="tmres" aria-live="polite">${selfRes(b, v)}</div></div>`; },
    challenge: (b, I) => { const v = T().ch[I.n + ":" + b.id] || [], n = v.filter(Boolean).length; return `<div class="tmch" data-k="${I.n}:${esc(b.id)}"><div class="bar"><i style="width:${Math.round(100 * n / b.items.length)}%"></i></div><ul>${b.items.map((x, i) => `<li><label><input type="checkbox" data-tm="ch" data-i="${i}"${v[i] ? " checked" : ""}> ${esc(x)}</label></li>`).join("")}</ul><p class="tmscore">${n === b.items.length ? "🎉 أتممت التحدي! بارك الله فيك" : `أنجزت ${toAr(n)} من ${toAr(b.items.length)}`}</p></div>`; },
    poll: (b, I) => { const v = T().p[I.n + ":" + b.id]; return `<div class="tmpoll" data-k="${I.n}:${esc(b.id)}"><p><b>${esc(b.q)}</b></p><div class="tmpo">${b.o.map((x, i) => `<button class="btn${v === i ? " p" : ""}" data-tm="poll" data-i="${i}">${esc(x)}</button>`).join("")}</div>${v != null ? `<p class="tmscore">✓ اخترت: ${esc(b.o[v])}. ${esc(b.after || "")}</p>` : '<p class="mut">اختيارك محفوظ على جهازك وحده.</p>'}</div>`; }
  };
  Object.assign(R, {
    rukn: b => `<div class="tmrukn">${mpara(b.txt)}</div>${src(b.src, b.by)}`,
    // الفقرات الثابتة في كل عدد (طلب المدير): آية وهداية، تغريدات، صورة وتعليق
    ayah: b => `<div class="tmayah2"><p class="ay">${esc(b.txt)}</p><small>${esc(b.ref || "")}</small></div>${b.hid ? `<div class="tmhid"><b>💡 الهداية:</b> ${esc(b.hid)}</div>` : ""}${b.q ? `<p class="tmq3">«${esc(b.q)}»</p>` : ""}${src(b.src, b.by)}`,
    tweets: b => `<div class="tmtw">${b.items.map(x => `<article><header><span class="av">${esc((x.by || "؟").replace(/^(الشيخ|د\.)\s+/, "").trim()[0] || "؟")}</span><b>${esc(x.by)}</b>${x.date ? `<small>${fmtD(x.date)}</small>` : ""}<i aria-hidden="true">🕊️</i></header><p>${esc(x.txt)}</p>${x.u ? `<a href="${esc(x.u)}">الأصل ←</a>` : ""}</article>`).join("")}</div>`,
    photoc: (b, I) => { const k = "tmag:" + I.n + ":" + b.id, sent = (T().pc || {})[k];
      return `<div class="tmpc" data-k="${esc(k)}"><figure><img src="${esc(b.img)}" alt="" loading="lazy"></figure><p class="tmlead">📝 ${esc(b.q || "اكتب تعليقًا مناسبًا على هذه الصورة")}</p>
      ${b.best ? `<div class="tmbest"><b>🏆 أفضل تعليق</b><p>«${esc(b.best.txt)}»</p><small>— ${esc(b.best.by || "")}</small></div>` : ""}
      ${b.open === false ? '<p class="mut">انتهت المشاركة في هذه الصورة.</p>' : sent ? `<p class="tmscore">✓ وصل تعليقك: «${esc(sent)}». تختار الإدارة أفضل تعليق وتنشره هنا بإذن الله.</p>`
        : typeof Auth !== "undefined" && Auth.user ? `<div class="tmpcf"><textarea maxlength="200" rows="2" placeholder="تعليقك في سطر أو سطرين (٢٠٠ حرف)"></textarea><input maxlength="60" placeholder="مدرستك أو معهدك (اختياري)"><button class="btn p" data-tm="pcsend">أرسل تعليقي</button></div><p class="mut">يظهر اسمك مع التعليق إن اختير، ولا تُعرض تعليقات الأعضاء الآخرين.</p>`
        : `<p><a class="btn" href="#/account?next=${encodeURIComponent(location.hash)}">سجّل الدخول لتشارك بتعليقك</a></p>`}
      ${staff() ? `<div class="tmadm"><button class="btn s" data-tm="pclist">🛡️ تعليقات الأعضاء واختيار الأفضل</button><div class="pcl"></div></div>` : ""}</div>`; },
    story: b => `${(b.legend || []).length ? `<p class="tmleg">${b.legend.map(([k, l]) => `<span class="m${k}">■ ${esc(l)}</span>`).join("")}</p>` : ""}<nav class="tmeps">${b.episodes.map(e => `<a href="#tm-ep${e.n}" data-tm="go" style="--e:${ink(e.c)}">${toAr(e.n)}</a>`).join("")}</nav>
      ${b.episodes.map(e => `<article class="tmep" id="tm-ep${e.n}" style="--e:${ink(e.c)}"><div class="tmban"><span class="no">${toAr(e.n)}</span><h4>${esc(e.t)}</h4><i aria-hidden="true">${e.ic || ""}</i></div>
        <div class="tmeptx">${mpara(e.txt)}${e.ref ? `<p class="tmref">[${esc(e.ref)}]</p>` : ""}</div>${box(e.box)}${e.pg ? `<a class="tmpgl" href="${esc(e.pg)}" target="_blank" rel="noopener">🗞️ الصفحة في العدد الورقي</a>` : ""}</article>`).join("")}`,
    info: b => `<div class="tminfo"><p class="tmtag">${esc(b.tag || "")}</p>${b.ayah ? `<div class="tmayah"><span class="k">قال الله تعالى:</span><b>${esc(b.ayah)}</b><small>${esc(b.aref || "")}</small></div>` : ""}${b.note ? `<p class="tmlead">${esc(b.note)}</p>` : ""}
      <h4 class="tmmid">من فضلها</h4><div class="tmvirt">${b.items.map(([ic, t, x, r]) => `<div><i aria-hidden="true">${ic}</i><b>${esc(t)}</b><p>${esc(x)}</p>${r ? `<small>(${esc(r)})</small>` : ""}</div>`).join("")}</div>
      ${b.keep ? `<div class="tmkeep"><div class="l"><h4>${esc(b.keep.h)}</h4><ul>${b.keep.items.map(x => `<li>✔ ${esc(x)}</li>`).join("")}</ul></div>${b.side ? `<div class="r"><span>${esc(b.side[0])}</span><b>${esc(b.side[1])}</b><small>${esc(b.side[2])}</small></div>` : ""}</div>` : ""}
      ${b.dua ? `<p class="tmdua">🤲 ${esc(b.dua)}</p>` : ""}</div>`,
    poster: b => `<div class="tmposter"><span class="k">${esc(b.kicker || "")}</span><h4>${esc(b.h || "")}</h4>${b.paras.map(p => `<div class="pp">${mark(p)}</div>`).join("")}${b.quote ? `<blockquote>«${esc(b.quote)}»<small>${esc(b.qref || "")}</small></blockquote>` : ""}${b.foot ? `<p class="ft">${esc(b.foot)}</p>` : ""}</div>`,
    split: b => `<div class="tmsplit">${b.cols.map((c, i) => `<div class="c${i}"><h4>${esc(c.h)}</h4><i aria-hidden="true">${c.ic || ""}</i>${c.lines.map(l => `<p>${mark(l)}</p>`).join("")}</div>`).join("")}</div>`,
    gallery: b => `<div class="tmgal${b.wide ? " wide" : ""}">${b.imgs.map((u, i) => `<a href="${esc(u)}" target="_blank" rel="noopener"><img src="${esc(u)}" alt="صفحة ${toAr(i + 1)}" loading="lazy"><span>${toAr(i + 1)}</span></a>`).join("")}</div>`,
    // الفقرات الثابتة في أعداد المجلة الورقية: «علمني شيخي» (نصائح المشايخ بنصهم)، بطاقات قصيرة، «قاعدة»، «حكاية صورة»، «Ask تحت العشرين»
    shaykh: b => `<div class="tmshk">${b.items.map(x => `<div class="row1"><span class="lbl"><span>علمني</span> <span>شيخي</span></span><div class="tx">${body(x.txt, 420)}<p class="by">${esc(x.by || "")}${x.date ? ` <small>${fmtD(x.date)}</small>` : ""}${x.u ? ` <a href="${esc(x.u)}">الأصل ←</a>` : ""}</p></div></div>`).join("")}</div>`,
    cards: b => `<div class="tmcards">${b.items.map(x => `<div class="tmcard2" style="--k:${ink(x.c || "#5b2ee5")}"><h4><i aria-hidden="true">${x.ic || ""}</i> ${esc(x.h)}</h4>${mpara(x.txt)}</div>`).join("")}</div>${b.more ? `<p class="tmsrc"><a href="${esc(b.more.u)}">${esc(b.more.l)} ←</a></p>` : ""}`,
    rule: b => `<div class="tmrule"><span class="h">قاعدة</span><p>${mark(b.txt)}</p>${b.red ? `<p class="red">${esc(b.red)}</p>` : ""}</div>`,
    photo: b => `<figure class="tmphoto2"><img src="${esc(b.img)}" alt="${esc(b.alt || "")}" loading="lazy"><figcaption>${mpara(b.cap)}</figcaption></figure>`,
    ask: b => `<div class="tmask2">${b.q ? `<div class="q"><b>Ask</b><span>${esc(b.q)}</span></div>` : ""}<ol>${b.items.map(x => typeof x === "string" ? `<li>${mark(x)}</li>` : `<li>${mark(x.t)}<ul>${(x.sub || []).map(([k, t]) => `<li><u>${esc(k)}</u>: ${mark(t)}</li>`).join("")}</ul></li>`).join("")}</ol>${b.after ? `<p class="tmlead">${esc(b.after)}</p>` : ""}</div>`,
    // «شخصية العدد»: بطاقة بالصورة والحقول، وتحيل إلى صفحة الشيخ في المكتبة
    series: b => `<div class="tmser"><div class="hd"><span class="ep">الحلقة ${toAr(b.ep)}${b.of ? " من " + toAr(b.of) : ""}</span><b>${esc(b.sub || "")}</b></div><div class="bar"><i style="width:${Math.round(100 * (b.ep || 0) / Math.max(1, b.of || 1))}%"></i></div>${body(b.txt, 650)}</div>${src(b.src, b.by)}<p class="mut">📚 سلسلة متدرجة: حلقة في كل عدد، تابعها لتكتمل لك الصورة.</p>`,
    nabd: b => `<div class="tmnabd">${mpara(b.txt)}<p class="by">✍️ ${esc(b.by || "")}</p></div>`,
    table: b => `<div class="tmtbl"><table><thead><tr><th></th>${b.cols.map(c => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${b.rows.map(r => `<tr><th>${esc(r[0])}</th>${r.slice(1).map(c => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>${b.note ? `<p class="tmlead">${esc(b.note)}</p>` : ""}`,
    toc: b => `<div class="tmtoc2">${b.items.map(t => `<span>${esc(t)}</span>`).join("")}</div><p class="tmsrc"><a href="#tm-asl" data-tm="go">🗞️ اقرأها في صفحات العدد الورقي ←</a></p>`,
    profile: b => `<div class="tmprof"><a class="hd" href="${esc(b.u || "#/authors")}">${b.photo ? `<img src="${esc(b.photo)}" alt="" loading="lazy">` : ""}<b>${esc(b.name)}</b></a><div class="fl">${(b.fields || []).map(([k, v]) => `<div class="f${v.length > 140 ? " w" : ""}"><span>${esc(k)}</span>${para(v)}</div>`).join("")}</div>${b.u ? `<p class="tmsrc"><a href="${esc(b.u)}">كتبه ومقالاته في المكتبة ←</a></p>` : ""}</div>`,
    // «صحتك ثروتك»: الخطأ ظاهر، والصواب يُكشف بالضغط
    fix: b => `<div class="tmfix">${b.items.map(([w, r]) => `<div class="pr"><p class="w"><b>الخطأ:</b> ${esc(w)}</p><button class="btn s" data-tm="fix">✅ ما الصح؟</button><p class="r" hidden><b>الصح:</b> ${esc(r)}</p></div>`).join("")}</div>`,
    order: (b, I) => { const k = I.n + ":" + b.id, done = (T().a[k] || {}).o; const sh = done ? b.items.map((x, i) => i) : mix(b.items.map((x, i) => i));
      return `<div class="tmord" data-k="${esc(k)}" data-n="${b.items.length}"><ol class="seq">${done ? b.items.map(x => `<li class="ok">${esc(x)}</li>`).join("") : ""}</ol><div class="pool">${done ? "" : sh.map(i => `<button class="btn" data-tm="ord" data-i="${i}">${esc(b.items[i])}</button>`).join("")}</div><p class="tmscore" aria-live="polite">${done ? "🎉 رتّبت القصة كلها! أحسنت" : ""}</p></div>`; }
  });
  const box = x => !x ? "" : x.k === "w" ? `<div class="tmwq2"><h5>${esc(x.h)}</h5>${x.items.map(([a, t]) => `<p><u>${esc(a)}:</u> ${esc(t)}</p>`).join("")}</div>` : x.k === "t" ? `<div class="tmtam"><u>${esc(x.h || "تأمل..")}</u> ${esc(x.txt)}</div>` : `<div class="tmbbox">${esc(x.txt)}</div>`;
  const score = (b, A, n) => { const k = Object.keys(A), ok = k.filter(x => A[x]).length; n = n || (b.qs || []).length; return k.length ? (k.length === n ? `🏁 النتيجة: ${toAr(ok)} من ${toAr(n)} ${ok === n ? "— ممتاز! 🌟" : ""}` : `أجبت ${toAr(k.length)} من ${toAr(n)}`) : ""; };
  const selfRes = (b, v) => { if (v.filter(x => x != null).length < b.qs.length) return '<p class="mut">أجب عن كل العبارات لتظهر النتيجة.</p>'; const s = v.reduce((a, x) => a + x, 0), r = b.res.slice().reverse().find(x => s >= x[0]) || b.res[0]; return `<b>${esc(r[1])}</b><p>${esc(r[2])}</p>`; };

  async function one(n, q) {
    const meta = (IDX.issues || []).find(x => x.n === n), I = await issue(n);
    if (!I || !meta || (meta.st !== "ok" && !staff())) return C.view_(C.head("مجلة تحت العشرين", true) + '<p class="note">هذا العدد غير متاح.</p><p><a class="btn" href="#/talaea/mag">كل الأعداد</a></p></div>');
    Object.assign(I, { st: meta.st }); const g = C.sx && C.sx(), BL = I.blocks.filter(b => !b.g || !g || b.g === g || (staff() && meta.st !== "ok"));
    PEND = new Set(); if (staff() && meta.st !== "ok") { const R0 = await getj("requests.json"); ((R0 || {}).items || []).forEach(x => { if (x.st === "new" && x.k === "alt" && +x.n === n) PEND.add(x.id); }); }
    T().seen = Math.max(T().seen || 0, n); saveS();
    const L = pub(), i = L.findIndex(x => x.n === n), prev = L[i + 1], next = L[i - 1];
    C.view_(C.head("مجلة تحت العشرين: " + (I.arc ? I.theme : "العدد " + toAr(I.no || n)), false) + `<div class="tmag" data-n="${n}"><p class="mut"><a href="#/talaea">🌟 الطلائع</a> › <a href="#/talaea/mag">مجلة تحت العشرين</a> › ${I.arc ? esc(I.theme) : "العدد " + toAr(n)}</p>
      ${cover(I, true)}${I.intro ? `<p class="tmintro">${esc(I.intro)}</p>` : ""}
      <nav class="tmtoc" aria-label="فهرس العدد">${BL.map(b => `<a href="#tm-${esc(b.id)}" data-tm="go">${b.ic || ""} ${esc(b.title.split(":")[0])}</a>`).join("")}</nav>
      <div class="row tmtools"><button class="btn s" data-tm="share">📤 شارك العدد</button><button class="btn s" data-tm="print">🖨️ طباعة / PDF</button>${staff() ? (I.st === "ok" ? `<button class="btn s" data-tm="st" data-v="draft">إخفاء العدد</button>` : `<button class="btn p" data-tm="st" data-v="ok">✓ اعتماد العدد ونشره</button>`) : ""}<span class="mut" id="tmst"></span></div>
      ${BL.map((b, j) => sec(b, j, (R[b.t] || (() => ""))(b, I), staff() && I.st !== "ok")).join("")}
      <footer class="tmfoot"><p>«تحت العشرين» مجلة شهرية من قسم الطلائع بمكتبة الدعوة السلفية. النصوص منقولة بألفاظ أصحابها، والعناوين والأسئلة من إعداد المجلة.</p>
      <div class="row">${prev ? `<a class="btn s" href="#/talaea/mag?n=${prev.n}">→ العدد ${toAr(prev.n)}</a>` : ""}<a class="btn s" href="#/talaea/mag">كل الأعداد</a>${next ? `<a class="btn s" href="#/talaea/mag?n=${next.n}">العدد ${toAr(next.n)} ←</a>` : ""}</div></footer></div></div>`);
  }

  // ---------- غرفة التحرير (طلب المدير، ٢٩ نوفمبر): الخطة، والاستوديو، ومشاركات الأعضاء، وطلبات «بديل» و«ولّد» ----------
  const THM = [["", "بحسب الشهر الهجري أو بالتناوب"], ["himma", "الهمة والوقت"], ["ilm", "طلب العلم"], ["suhba", "الصحبة"], ["birr", "بر الوالدين"], ["haya", "الحياء والعفة"], ["hawiya", "الهوية والاعتزاز"], ["tawasul", "وسائل التواصل"], ["ikhlas", "الإخلاص"], ["rajab", "رجب"], ["shaban", "شعبان"], ["ramadan", "رمضان"], ["shawwal", "شوال والثبات"], ["hijja", "ذو الحجة"], ["muharram", "المحرم والعام الجديد"]];
  const DESIGNS = [["cards", "بطاقات ملونة"], ["rule", "قاعدة"], ["poster", "ملصق"], ["ask", "خطوات / Ask"], ["tips", "كبسولة نصائح"], ["rukn", "فقرة نصية"], ["fix", "الخطأ والصواب"]];
  const SUBT = ["خاطرة أو مقال قصير", "قصيدة أو أبيات", "سؤال لـ«فتاوى تحت العشرين»", "اقتراح فقرة أو عنوان", "موقف طريف هادف", "رأي في العدد"];
  const getj = async p => { try { const r = await fetch(RAW(p).replace("/tala-mag/" + p, "/tala-mag/" + p)); if (r.ok) return await r.json(); } catch (e) { } try { const r = await fetch("data/tala-mag/" + p); if (r.ok) return await r.json(); } catch (e) { } return null; };
  const reqPush = async (o, msg) => GH.editJSON("data/tala-mag/requests.json", d => { d = d || { items: [] }; d.items = d.items || []; d.items.push(Object.assign({ st: "new", at: new Date().toISOString().slice(0, 19), by: (Auth.user && Auth.user.name) || "" }, o)); return d; }, "مجلة تحت العشرين: " + msg);
  const drafts = () => (IDX.issues || []).filter(x => !x.arc).sort((a, b) => b.n - a.n);
  const issSel = (id) => `<select id="${id}">${drafts().map(x => `<option value="${x.n}">العدد ${toAr(x.no || x.n)} — ${esc(x.theme)}${x.st !== "ok" ? " (مسودة)" : ""}</option>`).join("")}</select>`;
  // مشاركة الأعضاء: تُحفظ في post_comments بالمعرّف tmag:sub، ولا يراها إلا المشرف
  // ركن «من صفحة المجلة»: أحدث فقرات صفحة «تحت العشرين» على فيسبوك (data/tala-mag/fb.json؛ فقرات المجلة دون التذكيرات والإعلانات)، ومنشورها الكامل في قسم المنشورات
  async function fbCorner() {
    const F = (await getj("fb.json")) || { items: [] }, L = (F.items || []).filter(x => x.mag === true).slice(0, 6);
    if (!L.length) return "";
    return `<section class="tmfbc"><h3>📘 من صفحة المجلة</h3><p class="mut">أحدث ما نشرته صفحة «تحت العشرين»، ويُجمع آليًّا هنا وفي قسم المنشورات.</p>
      <div class="tmposts">${L.map(x => `<article class="tmpost"><header><span class="av">٢٠</span><b>${esc(x.sec || "تحت العشرين")}</b>${x.d ? `<small>${fmtD(x.d)}</small>` : ""}</header>${body(x.text, 320)}<a class="tmsrc" href="#/post/fbta7tel20${esc(x.k)}">في قسم المنشورات ←</a></article>`).join("")}</div>
      <p><a class="btn s" href="#/posts?a=tm20">كل منشورات المجلة في قسم المنشورات</a></p></section>`;
  }
  function subForm() {
    const sent = T().subs || 0;
    return `<section class="tmsubm"><h3>✍️ شارك في المجلة</h3><p>اكتب خاطرة أو أبياتًا أو سؤالًا أو فكرة فقرة، وقد تُنشر في «نبض القراء» باسمك ومدرستك.</p>
      ${typeof Auth !== "undefined" && Auth.user ? `<div class="tmsubf"><select id="tmst2">${SUBT.map(t => `<option>${t}</option>`).join("")}</select><textarea id="tmstx" rows="4" maxlength="1500" placeholder="اكتب مشاركتك هنا…"></textarea><input id="tmssc" maxlength="60" placeholder="مدرستك أو معهدك (اختياري)"><button class="btn p" data-tm="subsend">أرسل مشاركتي</button></div>${sent ? `<p class="mut">أرسلت ${toAr(sent)} مشاركة. جزاك الله خيرًا!</p>` : ""}`
        : `<p><a class="btn" href="#/account?next=${encodeURIComponent("#/talaea/mag")}">سجّل الدخول لتشارك</a></p>`}</section>`;
  }
  async function planPage() {
    const P = (await getj("plan.json")) || { count: 20, auto_day: 1, next: {}, series: [] }, R = (await getj("requests.json")) || { items: [] }, FB = (await getj("fb.json")) || { items: [] }, SC = (await getj("sections.json")) || { items: [] };
    const nx = P.next || {}, au = (typeof lib !== "undefined" ? lib.authors || [] : []).filter(a => a.col === "dawah"), bks = (typeof lib !== "undefined" ? lib.books || [] : []).filter(b => b.col === "dawah" && (b.type || "book") === "book" && !b.hidden);
    C.view_(C.head("خطة العدد القادم", true) + `<div class="tmag tmplan"><h2 class="talat">🗂️ خطة العدد القادم</h2>
      <p>اكتب ما تريد، واترك ما تشاء فارغًا: يستكمله الموقع آليًّا يوم ${toAr(P.auto_day || 1)} من الشهر (أو فورًا بزر «ولّد الآن»). النصوص الشرعية تُنقل بلفظ مصادرها من المكتبة، ويضيف الذكاء الاصطناعي العنوان الجاذب والمدخل، ثم تراجع المسودة فقرةً فقرة قبل اعتمادها.</p>
      <div class="tmfrm">
        <label>موضوع العدد (عنوان الغلاف)<input id="pthm" value="${esc(nx.theme || "")}" placeholder="مثل: الصلاة نور"></label>
        <label>عنوان فرعي<input id="psub" value="${esc(nx.sub || "")}"></label>
        <label>قالب الموضوع (الكلمات والتحدي والألوان)<select id="pth">${THM.map(([k, n]) => `<option value="${k}"${(nx.th || "") === k ? " selected" : ""}>${n}</option>`).join("")}</select></label>
        <label>العناوين والموضوعات المطلوبة في العدد (سطر لكل عنوان؛ لكل عنوان فقرة من مصادر المكتبة)<textarea id="ptop" rows="6" placeholder="الخشوع في الصلاة\nكيف أختار صديقي؟\nالغش في الامتحانات">${esc((nx.topics || []).join("\n"))}</textarea></label>
        <details><summary>💡 عناوين فقرات من الأعداد الورقية (اضغط لإضافتها)</summary><div class="tmchips">${(SC.items || []).map(t => `<button class="chip" data-tm="addtop" data-t="${esc(t)}">${esc(t)}</button>`).join("")}</div></details>
        <label>شخصية العدد<select id="pper"><option value="">يختارها الموقع (بلا تكرار)</option>${au.map(a => `<option value="${a.id}"${nx.person === a.id ? " selected" : ""}>${esc(a.name)}</option>`).join("")}</select></label>
        <label>مقولة الشيخ في «علمني شيخي» (بنصها)<textarea id="pq" rows="3">${esc((nx.quote || {}).txt || "")}</textarea></label>
        <label>قائلها<input id="pqb" value="${esc((nx.quote || {}).by || "")}" placeholder="مثل: الشيخ محمد إسماعيل المقدم"></label>
        <div class="row"><label>عدد فقرات العدد<input id="pcnt" type="number" min="8" max="40" value="${+P.count || 20}"></label><label>يوم التوليد الآلي في الشهر<input id="pday" type="number" min="1" max="28" value="${+P.auto_day || 1}"></label></div>
        <h3>📚 السلاسل العلمية المتدرجة (حلقة في كل عدد)</h3>
        <div id="pser">${(P.series || []).map(sr => serRow(sr, bks)).join("")}</div><button class="btn s" data-tm="seradd">＋ سلسلة جديدة</button>
        <div class="row"><button class="btn p" data-tm="plansave">💾 حفظ الخطة</button><button class="btn" data-tm="gen">⚡ ولّد مسودة العدد الآن</button><span id="tmst" class="mut"></span></div>
      </div>
      <h3>⏳ الطلبات الأخيرة</h3>${(R.items || []).slice(-8).reverse().map(x => `<p class="mut">${{ alt: "🔄 بديل", gen: "⚡ ولّد العدد", make: "📚 فقرة لموضوع" }[x.k] || x.k} ${x.n ? "— العدد " + toAr(x.n) : ""} ${esc(x.id || x.topic || "")}: <b>${{ new: "قيد التجهيز (دقائق)", done: "تم ✓", fail: "تعذر" }[x.st] || x.st}</b></p>`).join("") || '<p class="mut">لا طلبات.</p>'}
      <h3>📘 من صفحة المجلة على فيسبوك</h3><p class="mut">يجمعها الموقع دوريًّا من صفحة «تحت العشرين» (فقرات المجلة فقط، دون التذكيرات والإعلانات) لتستفيد منها ولئلا تتكرر العناوين.</p>
      ${(FB.items || []).filter(x => x.mag).slice(0, 30).map(x => `<details class="tmfb"><summary>${esc(x.sec ? x.sec + ": " : "")}${esc(x.t)} <small class="mut">${esc(x.d || "")}</small></summary><p>${esc(x.text).replace(/\n/g, "<br>")}</p><button class="btn s" data-tm="addtop" data-t="${esc(x.t)}">＋ عنوانًا في الخطة</button></details>`).join("") || '<p class="mut">لم يُجمع شيء بعد؛ تبدأ الجولة بعد ربط الصفحة.</p>'}
      </div></div>`);
  }
  const serRow = (sr, bks) => `<div class="tmserrow" data-id="${esc(sr.id || "s" + Date.now())}"><input class="sn" value="${esc(sr.t || "")}" placeholder="اسم السلسلة"><select class="sb">${bks.map(b => `<option value="${b.id}"${b.id === sr.b ? " selected" : ""}>${esc(b.title)}</option>`).join("")}</select><label class="inl">الحلقة القادمة <input class="si" type="number" min="1" value="${(+sr.i || 0) + 1}"></label><label class="inl"><input class="so" type="checkbox"${sr.on !== 0 ? " checked" : ""}> مفعلة</label></div>`;
  async function studio(q) {
    C.view_(C.head("استوديو الفقرات", true) + `<div class="tmag tmstudio"><h2 class="talat">🎨 استوديو الفقرات</h2>
      <p>الصق نصًّا من كتاب أو مقال أو منشور لأحد المشايخ، أو اكتب موضوعًا، واختر التصميم: يصوغ الموقع الفقرة بعنوان جاذب وأسلوب شبابي، دون أن يضيف إلى النص الشرعي شيئًا. وبلا نص يكتب توجيهًا تربويًّا عامًّا بلا آيات ولا أحاديث. ثم أضفها إلى العدد.</p>
      <div class="tmfrm"><label>التصميم<select id="sdz">${DESIGNS.map(([k, n]) => `<option value="${k}">${n}</option>`).join("")}</select></label>
        <label>الموضوع أو زاوية العرض<input id="stp" placeholder="مثل: كيف أنظم وقتي في الإجازة؟"></label>
        <label>النص المصدر (اختياري، ويُفضَّل لدقة الفقرة)<textarea id="stx" rows="7" placeholder="الصق هنا كلام الشيخ أو فقرة الكتاب…"></textarea></label>
        <label>المصدر والقائل (يظهر تحت الفقرة)<input id="ssrc" placeholder="مثل: الشيخ ياسر برهامي — منة الرحمن ص ١٢"></label>
        <div class="row"><button class="btn p" data-tm="sgen">✨ ولّد الفقرة</button><button class="btn" data-tm="smake" title="يبحث الموقع في مصادر المكتبة عن نص للموضوع ويضيف الفقرة إلى المسودة خلال دقائق">📚 فقرة من مصادر المكتبة للموضوع</button><span id="tmst" class="mut"></span></div></div>
      <div id="sprev"></div>
      <div class="row tmadd" hidden><span>أضف إلى:</span>${issSel("siss")}<button class="btn p" data-tm="sadd">➕ أضف إلى العدد</button><button class="btn s" data-tm="sgen">🔁 صياغة أخرى</button></div></div></div>`);
  }
  let SBLK = null;
  async function inbox() {
    let L = []; try { L = (await Social.comments("tmag:sub")) || []; } catch (e) { }
    C.view_(C.head("مشاركات الأعضاء", true) + `<div class="tmag tminbox"><h2 class="talat">📨 مشاركات الأعضاء</h2><p class="mut">يرسلها الأعضاء من صفحة المجلة. انقل الجيد منها إلى العدد في «نبض القراء»، أو إلى خطة العدد عنوانًا وموضوعًا.</p>
      <div class="row"><span>العدد:</span>${issSel("iiss")}<span id="tmst" class="mut"></span></div>
      ${L.slice().reverse().map(c => { const m = String(c.body || "").match(/^\[([^\]]*)\]\n([\s\S]*?)(?:\n\[المدرسة: (.*)\])?$/) || [0, "", c.body, ""];
        return `<article class="pci" data-cid="${c.id}"><small class="tag">${esc(m[1] || "مشاركة")}</small><p>${esc(m[2]).replace(/\n/g, "<br>")}</p><small>${esc(c.user_name || "عضو")}${m[3] ? " — " + esc(m[3]) : ""} • ${fmtD(c.created_at)}</small>
          <div class="row"><button class="btn s p" data-tm="iadd" data-t="${esc(m[2])}" data-by="${esc((c.user_name || "").split(/\s+/)[0] + (m[3] ? "، " + m[3] : ""))}" data-k="${esc(m[1])}">➕ إلى «نبض القراء»</button><button class="btn s" data-tm="addtop2" data-t="${esc(m[2].slice(0, 120))}">📝 إلى خطة العدد</button><button class="btn s" data-tm="idel">🗑</button></div></article>`; }).join("") || '<p class="note">لا مشاركات بعد.</p>'}</div></div>`);
  }
  const addBlock = (n, b, msg) => GH.editJSON("data/tala-mag/" + n + ".json", o => { o.blocks = o.blocks || []; const i = o.blocks.findIndex(x => x.id === "rihla"); i >= 0 ? o.blocks.splice(i, 0, b) : o.blocks.push(b); return o; }, msg);

  // ---------- التفاعل ----------
  document.addEventListener("click", async e => {
    const el = e.target.closest("[data-tm]"); if (!el || !el.closest(".tmag")) return; const a = el.dataset.tm, root = el.closest(".tmag"), n = +root.dataset.n;
    const stt = t => { const e = $("#tmst"); if (e) e.textContent = t; };
    if (a === "subsend") { const tx = ($("#tmstx").value || "").trim(); if (tx.length < 10) return $("#tmstx").focus(); el.disabled = true;
      try { const sc = ($("#tmssc").value || "").trim(); await Social.comment("tmag:sub", "[" + $("#tmst2").value + "]\n" + tx + (sc ? "\n[المدرسة: " + sc + "]" : "")); T().subs = (T().subs || 0) + 1; saveS(); toast("✓ وصلت مشاركتك، جزاك الله خيرًا"); route(); }
      catch (x) { el.disabled = false; toast("تعذّر الإرسال: " + (x.message || x)); } return; }
    if (!staff()) { if (/^(plansave|seradd|addtop|addtop2|gen|sgen|sadd|smake|iadd|idel|bok|balt)$/.test(a)) return; }
    if (a === "seradd") { const bks = (lib.books || []).filter(b => b.col === "dawah" && (b.type || "book") === "book" && !b.hidden); $("#pser").insertAdjacentHTML("beforeend", serRow({ t: "", b: (bks[0] || {}).id, i: 0, on: 1 }, bks)); return; }
    if (a === "addtop") { const ta = $("#ptop"); if (ta) { ta.value = (ta.value.trim() ? ta.value.trim() + "\n" : "") + el.dataset.t; el.disabled = true; } return; }
    if (a === "plansave") { stt("جارٍ الحفظ…"); const nx = { theme: $("#pthm").value.trim(), sub: $("#psub").value.trim(), th: $("#pth").value, topics: $("#ptop").value.split("\n").map(x => x.trim()).filter(Boolean), person: $("#pper").value, quote: { txt: $("#pq").value.trim(), by: $("#pqb").value.trim() } };
      Object.keys(nx).forEach(k => { if (!nx[k] || (Array.isArray(nx[k]) && !nx[k].length) || (k === "quote" && !nx.quote.txt)) delete nx[k]; });
      const ser = [...document.querySelectorAll(".tmserrow")].map(r => ({ id: r.dataset.id, t: r.querySelector(".sn").value.trim(), b: r.querySelector(".sb").value, i: Math.max(0, (+r.querySelector(".si").value || 1) - 1), on: r.querySelector(".so").checked ? 1 : 0 })).filter(x => x.t && x.b);
      try { await GH.editJSON("data/tala-mag/plan.json", o => { o = o || {}; o.next = nx; o.count = +$("#pcnt").value || 20; o.auto_day = +$("#pday").value || 1; o.series = ser.map(x => Object.assign({}, (o.series || []).find(y => y.id === x.id) || {}, x)); return o; }, "مجلة تحت العشرين: خطة العدد القادم"); stt("✓ حُفظت الخطة"); }
      catch (x) { stt("تعذّر: " + (x.message || x)); } return; }
    if (a === "gen") { if (!confirm("توليد مسودة العدد الآن من الخطة (يحل محل مسودة هذا الشهر إن وُجدت، ولا يمس المنشور)؟")) return; stt("جارٍ الإرسال…");
      try { await reqPush({ k: "gen" }, "طلب توليد العدد"); stt("✓ أُرسل الطلب؛ تظهر المسودة في صفحة المجلة خلال دقائق"); } catch (x) { stt("تعذّر: " + (x.message || x)); } return; }
    if (a === "addtop2") { try { await GH.editJSON("data/tala-mag/plan.json", o => { o = o || {}; o.next = o.next || {}; (o.next.topics = o.next.topics || []).push(el.dataset.t); return o; }, "مجلة تحت العشرين: عنوان من مشاركات الأعضاء"); toast("✓ أُضيف إلى خطة العدد"); } catch (x) { toast("تعذّر: " + (x.message || x)); } return; }
    if (a === "sgen") { const d = $("#sdz").value, tx = $("#stx").value.trim(), tp = $("#stp").value.trim(); if (!tx && !tp) return $("#stp").focus(); stt("✨ جارٍ الصياغة…");
      try { const r = await fetch("/api/edit", { method: "POST", headers: { "content-type": "application/json", Authorization: "Bearer " + (Auth.token || "") }, body: JSON.stringify({ mode: "tmag", design: d, text: tx, topic: tp }) }), j = await r.json();
        if (!r.ok) throw new Error(j.error || r.status); const ss = $("#ssrc").value.trim();
        SBLK = Object.assign({ id: "x" + Date.now().toString(36), ic: "✨", title: j.block.title || "فقرة" }, j.block, ss ? { src: { l: ss, u: "#/talaea/mag" } } : {});
        if (SBLK.t === "poster" && SBLK.paras) SBLK.paras = SBLK.paras.map(String);
        $("#sprev").innerHTML = sec(SBLK, 2, (R[SBLK.t] || R.rukn)(SBLK, { n: 0 })); document.querySelector(".tmadd").hidden = false; stt("✓ راجع الفقرة ثم أضفها، أو اطلب صياغة أخرى"); }
      catch (x) { stt("تعذّر: " + (x.message || x)); } return; }
    if (a === "sadd" && SBLK) { const nn = +$("#siss").value; stt("جارٍ الإضافة…"); try { await addBlock(nn, SBLK, "مجلة تحت العشرين: فقرة من الاستوديو للعدد " + nn); delete ISS[nn]; stt("✓ أُضيفت إلى العدد"); SBLK = null; document.querySelector(".tmadd").hidden = true; } catch (x) { stt("تعذّر: " + (x.message || x)); } return; }
    if (a === "smake") { const tp = $("#stp").value.trim(); if (!tp) return $("#stp").focus(); const nn = +($("#siss") || {}).value || (drafts()[0] || {}).n; stt("جارٍ الإرسال…");
      try { await reqPush({ k: "make", n: nn, topic: tp }, "فقرة لموضوع «" + tp + "»"); stt("✓ أُرسل؛ تُضاف الفقرة إلى العدد خلال دقائق"); } catch (x) { stt("تعذّر: " + (x.message || x)); } return; }
    if (a === "iadd") { const nn = +$("#iiss").value, b = { t: "nabd", id: "nb" + Date.now().toString(36), title: "نبض القراء" + (el.dataset.k ? ": " + el.dataset.k : ""), ic: "💌", txt: el.dataset.t, by: el.dataset.by };
      stt("جارٍ الإضافة…"); try { await addBlock(nn, b, "مجلة تحت العشرين: نبض القراء في العدد " + nn); delete ISS[nn]; stt("✓ أُضيفت إلى العدد"); el.disabled = true; } catch (x) { stt("تعذّر: " + (x.message || x)); } return; }
    if (a === "idel") { const art = el.closest("[data-cid]"); if (!confirm("حذف المشاركة؟")) return; try { await Social.delComment("tmag:sub", art.dataset.cid); art.remove(); } catch (x) { toast("تعذّر: " + (x.message || x)); } return; }
    if (a === "bok") { const id = el.dataset.id; try { await GH.editJSON("data/tala-mag/" + n + ".json", o => { const b = (o.blocks || []).find(x => x.id === id); if (b) b.ok = b.ok ? 0 : 1; return o; }, "مجلة تحت العشرين: مراجعة فقرة في العدد " + n);
      const sc = el.closest(".tmpg"); sc.classList.toggle("okd"); el.textContent = sc.classList.contains("okd") ? "✅" : "✓"; if (ISS[n]) { const b = ISS[n].blocks.find(x => x.id === id); if (b) b.ok = sc.classList.contains("okd") ? 1 : 0; } } catch (x) { toast("تعذّر: " + (x.message || x)); } return; }
    if (a === "balt") { const id = el.dataset.id; if (!confirm("طلب بديل لهذه الفقرة؟ يُجهَّز على الخادم خلال دقائق ويحل محلها.")) return;
      try { await reqPush({ k: "alt", n, id }, "بديل لفقرة " + id + " في العدد " + n); PEND.add(id); el.closest("header").insertAdjacentHTML("beforeend", '<em class="tag">⏳ بديل قيد التجهيز</em>'); toast("✓ أُرسل طلب البديل"); } catch (x) { toast("تعذّر: " + (x.message || x)); } return; }
    if (a === "pcsend") { const w = el.closest(".tmpc"), k = w.dataset.k, ta = w.querySelector("textarea"), t = (ta.value || "").trim(), sc = ((w.querySelector(".tmpcf input") || {}).value || "").trim(); if (t.length < 3) return ta.focus();
      el.disabled = true; try { await Social.comment(k, t + (sc ? "\n[المدرسة: " + sc + "]" : "")); const s = T(); s.pc = s.pc || {}; s.pc[k] = t; saveS(); const I = await issue(n), b = I.blocks.find(x => "tmag:" + n + ":" + x.id === k); w.outerHTML = R.photoc(b, I); }
      catch (x) { el.disabled = false; toast("تعذّر الإرسال: " + (x.message || x)); } return; }
    if (a === "pclist" && staff()) { const w = el.closest(".tmpc"), box2 = w.querySelector(".pcl"); box2.textContent = "جارٍ التحميل…";
      try { const L = (await Social.comments(w.dataset.k)) || []; box2.innerHTML = L.length ? L.map(c => { const m = String(c.body || "").match(/^([\s\S]*?)(?:\n\[المدرسة: (.*)\])?$/), tx = m[1], sch = m[2] || "";
        return `<div class="pci"><p>«${esc(tx)}»</p><small>${esc(c.user_name || "عضو")}${sch ? " — " + esc(sch) : ""}</small> <button class="btn s" data-tm="pcbest" data-t="${esc(tx)}" data-by="${esc(c.user_name || "")}" data-sc="${esc(sch)}">⭐ اختيار ونشر</button></div>`; }).join("") : '<p class="mut">لا تعليقات بعد.</p>'; }
      catch (x) { box2.textContent = "تعذّر: " + (x.message || x); } return; }
    if (a === "pcbest" && staff()) { const w = el.closest(".tmpc"), id = w.dataset.k.split(":").pop(), by = prompt("الاسم الذي يُنشر مع التعليق (يُستحسن الاسم الأول فقط):", (el.dataset.by || "").split(/\s+/)[0] + (el.dataset.sc ? "، " + el.dataset.sc : "")); if (by === null) return;
      try { await GH.editJSON("data/tala-mag/" + n + ".json", o => { const b = (o.blocks || []).find(x => x.id === id); if (b) b.best = { txt: el.dataset.t, by, at: new Date().toISOString().slice(0, 10) }; return o; }, "مجلة تحت العشرين: أفضل تعليق في «صورة وتعليق» للعدد " + n);
        delete ISS[n]; toast("✓ نُشر أفضل تعليق"); route(); } catch (x) { toast("تعذّر: " + (x.message || x)); } return; }
    if (a === "fix") { const r = el.nextElementSibling; if (r) { r.hidden = false; el.remove(); try { if (typeof TSFX !== "undefined") TSFX.right(); } catch (x) { } } return; }
    if (a === "exp") { const m = el.previousElementSibling; if (m) { m.hidden = !m.hidden; el.textContent = m.hidden ? "أكمل القراءة ▾" : "طيّ ▴"; } return; }
    if (a === "go") { e.preventDefault(); const t = document.getElementById(el.getAttribute("href").slice(1)); if (t) t.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
    if (a === "print") return window.print();
    if (a === "share") { const u = location.origin + location.pathname + "#/talaea/mag?n=" + n, t = "مجلة «تحت العشرين» — العدد " + toAr(n);
      try { if (navigator.share) return await navigator.share({ title: t, url: u }); await navigator.clipboard.writeText(t + "\n" + u); $("#tmst").textContent = "✓ نُسخ الرابط"; } catch (x) { } return; }
    if (a === "st" && staff()) { const st = $("#tmst"); st.textContent = "جارٍ الحفظ…";
      try { await GH.editJSON("data/tala-mag/index.json", o => { o = o || { issues: [] }; (o.issues || []).forEach(x => { if (x.n === n) x.st = el.dataset.v; }); return o; }, "مجلة تحت العشرين: " + (el.dataset.v === "ok" ? "اعتماد" : "إخفاء") + " العدد " + n);
        (IDX.issues.find(x => x.n === n) || {}).st = el.dataset.v; st.textContent = "✓ حُفظ"; route(); } catch (x) { st.textContent = "تعذّر: " + (x.message || x); } return; }
    if (a === "del" && staff()) { if (!confirm("حذف هذه الفقرة من مسودة العدد؟")) return; const id = el.dataset.id, st = $("#tmst"); st.textContent = "جارٍ الحذف…";
      try { await GH.editJSON("data/tala-mag/" + n + ".json", o => { o.blocks = (o.blocks || []).filter(b => b.id !== id); return o; }, "مجلة تحت العشرين: حذف فقرة من مسودة العدد " + n);
        if (ISS[n]) ISS[n].blocks = ISS[n].blocks.filter(b => b.id !== id); el.closest(".tmpg").remove(); st.textContent = "✓ حُذفت"; } catch (x) { st.textContent = "تعذّر: " + (x.message || x); } return; }
    const box = el.closest("[data-k]"); if (!box) return; const k = box.dataset.k, s = T();
    if (a === "qa") { const qq = el.closest(".tmqq"), i = qq.dataset.i, A = (s.a[k] = s.a[k] || {}); if (A[i] != null) return; const ok = el.dataset.v === "1"; A[i] = ok ? 1 : 0;
      qq.classList.add(ok ? "ok" : "no"); qq.querySelectorAll("button").forEach(b => { b.disabled = true; if (b.dataset.v === "1") b.classList.add("right"); }); if (!ok) el.classList.add("wrong");
      const bl = qq.querySelector(".blank"); if (bl) bl.textContent = qq.querySelector("[data-v='1']").textContent;
      try { if (typeof TSFX !== "undefined") TSFX[ok ? "right" : "wrong"](); } catch (x) { } if (ok && C && C.star) C.star(2); saveS();
      const all = box.querySelectorAll(".tmqq").length, sc = box.querySelector(".tmscore"); if (sc) sc.innerHTML = score({ qs: { length: all } }, A, all); return; }
    if (a === "ord") { const seq = box.querySelector(".seq"), want = seq.children.length, i = +el.dataset.i;
      if (i === want) { const li = document.createElement("li"); li.className = "ok"; li.textContent = el.textContent; seq.appendChild(li); el.remove(); try { if (typeof TSFX !== "undefined") TSFX.right(); } catch (x) { }
        if (want + 1 === +box.dataset.n) { (s.a[k] = s.a[k] || {}).o = 1; saveS(); if (C && C.star) C.star(5); box.querySelector(".tmscore").textContent = "🎉 رتّبت القصة كلها! أحسنت"; try { if (typeof TSFX !== "undefined") TSFX.done(); } catch (x) { } } }
      else { el.classList.add("wrong"); setTimeout(() => el.classList.remove("wrong"), 600); box.querySelector(".tmscore").textContent = "ليس هذا الحدث التالي، حاول مرة أخرى 🙂"; try { if (typeof TSFX !== "undefined") TSFX.wrong(); } catch (x) { } }
      return; }
    if (a === "sf") { const r = el.closest(".tmsq"), i = +r.dataset.i, v = (s.sf[k] = s.sf[k] || []); v[i] = +el.dataset.s; r.querySelectorAll("button").forEach(b => b.classList.toggle("on", b === el)); saveS();
      const I = await issue(n), b = I.blocks.find(x => n + ":" + x.id === k); box.querySelector(".tmres").innerHTML = selfRes(b, v); return; }
    if (a === "poll") { s.p[k] = +el.dataset.i; saveS(); const I = await issue(n), b = I.blocks.find(x => n + ":" + x.id === k); box.outerHTML = R.poll(b, I); return; }
  });
  document.addEventListener("change", async e => {
    const el = e.target.closest("[data-tm=ch]"); if (!el) return; const box = el.closest("[data-k]"), k = box.dataset.k, s = T(), v = (s.ch[k] = s.ch[k] || []), was = v.filter(Boolean).length;
    v[+el.dataset.i] = el.checked ? 1 : 0; saveS(); const n = +k.split(":")[0], I = await issue(n), b = I.blocks.find(x => n + ":" + x.id === k);
    if (el.checked && C && C.star) C.star(3); const now = v.filter(Boolean).length; box.outerHTML = R.challenge(b, I);
    if (now === b.items.length && was < now) { try { if (typeof TSFX !== "undefined") TSFX.done(); } catch (x) { } if (C && C.star) C.star(10); }
  });
  // للزر في الرئيسية: هل صدر عدد لم يقرأه الطفل؟
  const fresh = async () => { try { await idx(); const L = pub().filter(x => x.st === "ok" && !x.arc); return L.length && L[0].n > (T().seen || 0); } catch (e) { return false; } };
  return { view, fresh, cover };
})();
