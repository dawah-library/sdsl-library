/* «مجلة تحت العشرين» (TMAG) — ركن في قسم الطلائع (طلب المدير، ٢٩ نوفمبر ٢٠٢٦)، على نهج مجلة لجنة الطلائع بالجمعية التي كانت توزع على الطلاب بمصر.
   عدد شهري للمرحلتين العليين (رواد العلم ١٢–١٥ والناشئة ١٥–٢٠): فقرات تربوية وتوجيهية قصيرة بنص كلام مشايخ الدعوة السلفية من كتبهم ومقالاتهم ومنشوراتهم،
   ووصايا السلف من موسوعة الآثار، وحدث وتعليق يواكب المستجدات، وركن للفتيات وركن للشباب، وفقرات تفاعلية (مسابقة بنجوم، أكمل الوصية، من القائل؟، اختبر نفسك،
   تحدي الشهر، رأيك يهمنا)، وروابط إلى أقسام المكتبة. كل فقرة تحيل إلى موضعها (#/book، #/post، #/athar).
   البيانات: data/tala-mag/index.json (الأعداد) و data/tala-mag/<n>.json (فقرات العدد). المسودات من tools/tala-mag.py (st=draft) لا تظهر حتى تعتمدها الإدارة.
   التقدم (الإجابات والتحدي والتصويت) على هذا الجهاز في S.tmag. يُستدعى من tala.js (#/talaea/mag). */
const TMAG = (() => {
  let C = null, IDX = null; const ISS = {};
  const RAW = p => "https://raw.githubusercontent.com/" + ((typeof CFG !== "undefined" && CFG.repo) || "dawah-library/sdsl-library") + "/main/data/tala-mag/" + p + "?t=" + Math.floor(Date.now() / 300e3);
  const get = async p => { for (const u of [RAW(p), "data/tala-mag/" + p]) { try { const r = await fetch(u); if (r.ok) return await r.json(); } catch (e) { } } return null; };
  const staff = () => (typeof isAdmin === "function" && isAdmin()) || (typeof can === "function" && can("tala")) || (typeof Cloud !== "undefined" && Cloud.staff && Cloud.staff());
  const idx = async f => { if (!IDX || f) IDX = (await get("index.json")) || { issues: [] }; return IDX; };
  const issue = async n => ISS[n] || (ISS[n] = await get(n + ".json"));
  const pub = () => (IDX.issues || []).filter(x => x.st === "ok" || staff()).sort((a, b) => b.n - a.n);
  const T = () => { const s = (S.tmag = S.tmag || {}); s.a = s.a || {}; s.ch = s.ch || {}; s.p = s.p || {}; s.sf = s.sf || {}; return s; };
  const para = t => String(t || "").split("\n").map(x => x.trim()).filter(Boolean).map(p => /\.\.\.\s/.test(p) && p.length < 120 ? `<p class="tmpoem">${esc(p).replace(/\s*\.\.\.\s*/, "<span>✦</span>")}</p>` : `<p>${esc(p)}</p>`).join("");
  // نص طويل: يظهر أوله، والباقي بزر «أكمل القراءة» (لا يُختصر النص، يُطوى فقط)
  const body = (t, lim = 520) => { const ps = String(t || "").split("\n").filter(x => x.trim()); let n = 0, i = 0; for (; i < ps.length; i++) { n += ps[i].length; if (n > lim && i) break; }
    return i >= ps.length ? para(t) : para(ps.slice(0, i).join("\n")) + `<div class="tmmore" hidden>${para(ps.slice(i).join("\n"))}</div><button class="tmexp" data-tm="exp">أكمل القراءة ▾</button>`; };
  const src = (s, by) => s ? `<p class="tmsrc">${by ? `<b>${esc(by)}</b> — ` : ""}<a href="${esc(s.u)}">${esc(s.l)} ←</a></p>` : (by ? `<p class="tmsrc"><b>${esc(by)}</b></p>` : "");
  const fmtD = d => { try { return new Date(d).toLocaleDateString("ar-EG", { day: "numeric", month: "long" }); } catch (e) { return d; } };
  const mix = a => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(x => x[1]);
  const PAL = [["#5b2ee5", "#efe9ff"], ["#ff6b6b", "#fff0f0"], ["#0ea5a4", "#e3fbf8"], ["#f59e0b", "#fff6e0"], ["#3a86ff", "#e8f1ff"], ["#e0559b", "#ffeef6"], ["#16a34a", "#e8f8ee"], ["#7c3aed", "#f3ecff"], ["#ea580c", "#fff1e8"]];
  const LOGO = "assets/tala-mag/logo.png"; // شعار المجلة الورقية بخطه الأصلي (مقتطع من غلاف عدد «قصة الحج»)
  // ترميز نصوص الأرشيف: [[كلام النبي ﷺ والآيات]] {{الحوار والرواية}} ((شرح)) !!سطر بارز!!
  const mark = t => esc(t).replace(/\[\[([\s\S]*?)\]\]/g, '<span class="mr">$1</span>').replace(/\{\{([\s\S]*?)\}\}/g, '<span class="mb">$1</span>').replace(/\(\(([\s\S]*?)\)\)/g, '<span class="mn">($1)</span>').replace(/!!([\s\S]*?)!!/g, '<strong class="mh">$1</strong>');
  const mpara = t => String(t || "").split("\n").filter(x => x.trim()).map(p => `<p>${mark(p)}</p>`).join("");
  const font = () => { if (document.getElementById("tmfont")) return; const l = document.createElement("link"); l.id = "tmfont"; l.rel = "stylesheet"; l.href = "https://fonts.googleapis.com/css2?family=Lalezar&display=swap"; document.head.appendChild(l); };

  // الغلاف المرسوم: ألوان العدد (pal)، والرقم في دائرة «٢٠»، وأشكال هندسية متحركة
  function cover(I, big) {
    const p = I.pal || ["#5b2ee5", "#ff6b6b", "#ffd166", "#06d6a0"], g = "tmg" + I.n;
    return `<div class="tmcover${big ? " big" : ""}${I.img ? " ph" : ""}" style="--c1:${p[0]};--c2:${p[1]};--c3:${p[2]};--c4:${p[3]}"><svg viewBox="0 0 600 360" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${p[0]}"/><stop offset="1" stop-color="${p[1]}"/></linearGradient></defs>
      <rect width="600" height="360" fill="url(#${g})"/><circle cx="520" cy="60" r="120" fill="${p[2]}" opacity=".35"/><circle cx="70" cy="330" r="110" fill="${p[3]}" opacity=".35"/>
      <path d="M0 250 Q150 200 300 250 T600 240 V360 H0z" fill="#fff" opacity=".12"/><path d="M40 70l14 0M47 63l0 14M540 300l14 0M547 293l0 14M300 40l10 0M305 35l0 10" stroke="#fff" stroke-width="3" stroke-linecap="round" class="tw"/>
      <g class="flt"><rect x="470" y="200" width="34" height="34" rx="8" fill="${p[2]}" transform="rotate(20 487 217)"/><circle cx="130" cy="90" r="12" fill="${p[3]}"/><path d="M410 90l12-22 12 22z" fill="#fff" opacity=".7"/></g>
      <path d="M60 300 l20 -12 20 12 20 -12 20 12" stroke="#fff" stroke-width="4" fill="none" opacity=".5"/></svg>${I.img ? `<img class="tmphoto" src="${esc(I.img)}" alt="" loading="lazy">` : ""}
      <div class="tmcv"><div class="tmmast"><img src="${LOGO}" alt="تحت العشرين" width="900" height="180"></div><small class="tmno">${I.arc ? (I.pno ? "العدد " + esc(I.pno) + " من المجلة الورقية" : "من أرشيف المجلة الورقية") : "العدد " + toAr(I.no || I.n)}<span class="sep">/</span>${esc(I.hm || "")}${I.gm ? `<span class="sep">/</span>${esc(I.gm)}` : ""}</small>
      <b class="tmtheme"><i aria-hidden="true">${I.ic || "✨"}</i> ${esc(I.theme || "")}</b>${I.sub ? `<span class="tmsub">${esc(I.sub)}</span>` : ""}${I.st !== "ok" ? '<em class="tag">مسودة</em>' : ""}</div></div>`;
  }

  async function view(q, ctx) {
    C = ctx; font(); await idx();
    if (q.n) return one(+q.n, q);
    const L = pub(), last = L.find(x => x.st === "ok" && !x.arc) || L.find(x => !x.arc) || L[0], A = L.filter(x => x.arc && x !== last).sort((a, b) => (b.date || "").localeCompare(a.date || "")), M = L.filter(x => !x.arc && x !== last), kd = C.kid && C.kid(), young = kd && /^t[12]$/.test(kd.track);
    C.view_(C.head("مجلة تحت العشرين", true) + `<div class="tmag"><section class="tmhub"><h2 class="talat">📰 مجلة «تحت العشرين»</h2>
      <p>مجلتك الشهرية يا بطل: توجيهات تربوية قصيرة من كلام مشايخ الدعوة السلفية في كتبهم ومقالاتهم ومنشوراتهم، ووصايا من كلام السلف، وحدث الشهر وتعليق عليه، وركن للفتيات وركن للشباب، ومسابقات وتحديات بالنجوم ⭐</p>
      ${young ? '<p class="note">هذه المجلة مكتوبة للمرحلتين ١٢–١٥ و١٥–٢٠، ويمكنك قراءتها مع والديك.</p>' : ""}
      ${last ? `<a class="tmlast" href="#/talaea/mag?n=${last.n}">${cover(last, true)}<span class="btn p">📖 ${last.arc ? "اقرأ العدد" : "اقرأ العدد " + toAr(last.no || last.n)}</span></a>` : '<p class="note">العدد الأول قيد الإعداد بإذن الله.</p>'}
      ${M.length ? `<h3>📚 الأعداد السابقة</h3><div class="tmarch">${M.map(x => `<a href="#/talaea/mag?n=${x.n}">${cover(x)}</a>`).join("")}</div>` : ""}
      ${A.length ? `<h3>🗞️ من أرشيف المجلة الورقية</h3><p class="mut">أعداد طبعتها لجنة الطلائع ووُزّعت على الطلاب، بنصوصها وصفحاتها الأصلية.</p><div class="tmarch">${A.map(x => `<a href="#/talaea/mag?n=${x.n}">${cover(x)}</a>`).join("")}</div>` : ""}
      ${staff() ? `<div class="tmadm"><b>🛡️ لإدارة الطلائع:</b> الأعداد الجديدة تُجهَّز مسودةً آليًّا أول كل شهر من مصادر المكتبة (tools/tala-mag.py)، وتظهر هنا بوسم «مسودة» حتى تعتمدها من صفحة العدد.</div>` : ""}
      <p class="mut">على نهج مجلة لجنة الطلائع بالجمعية التي كانت توزَّع أعدادها على الطلاب بمصر. كل فقرة منسوبة إلى قائلها ومرتبطة بموضعها في المكتبة.</p></section></div></div>`);
  }

  // ---------- الفقرات ----------
  const sec = (b, i, inner, drf) => { const P = PAL[i % PAL.length]; return `<section class="tmpg tm-${b.t}" id="tm-${esc(b.id)}" style="--a:${P[0]};--bg:${P[1]}"><header><i aria-hidden="true">${b.ic || "✦"}</i><h3>${esc(b.title)}</h3>${b.g ? `<em class="tmgen">${b.g === "g" ? "🌸 للفتيات" : "🛡️ للشباب"}</em>` : ""}${drf ? `<button class="btn s tmdel" data-tm="del" data-id="${esc(b.id)}" title="حذف الفقرة من المسودة">🗑</button>` : ""}</header>${b.lead ? `<p class="tmlead">${esc(b.lead)}</p>` : ""}${inner}</section>`; };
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
    story: b => `${(b.legend || []).length ? `<p class="tmleg">${b.legend.map(([k, l]) => `<span class="m${k}">■ ${esc(l)}</span>`).join("")}</p>` : ""}<nav class="tmeps">${b.episodes.map(e => `<a href="#tm-ep${e.n}" data-tm="go" style="--e:${e.c}">${toAr(e.n)}</a>`).join("")}</nav>
      ${b.episodes.map(e => `<article class="tmep" id="tm-ep${e.n}" style="--e:${e.c}"><div class="tmban"><span class="no">${toAr(e.n)}</span><h4>${esc(e.t)}</h4><i aria-hidden="true">${e.ic || ""}</i></div>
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
    cards: b => `<div class="tmcards">${b.items.map(x => `<div class="tmcard2" style="--k:${esc(x.c || "#5b2ee5")}"><h4><i aria-hidden="true">${x.ic || ""}</i> ${esc(x.h)}</h4>${mpara(x.txt)}</div>`).join("")}</div>${b.more ? `<p class="tmsrc"><a href="${esc(b.more.u)}">${esc(b.more.l)} ←</a></p>` : ""}`,
    rule: b => `<div class="tmrule"><span class="h">قاعدة</span><p>${mark(b.txt)}</p>${b.red ? `<p class="red">${esc(b.red)}</p>` : ""}</div>`,
    photo: b => `<figure class="tmphoto2"><img src="${esc(b.img)}" alt="${esc(b.alt || "")}" loading="lazy"><figcaption>${mpara(b.cap)}</figcaption></figure>`,
    ask: b => `<div class="tmask2">${b.q ? `<div class="q"><b>Ask</b><span>${esc(b.q)}</span></div>` : ""}<ol>${b.items.map(x => typeof x === "string" ? `<li>${mark(x)}</li>` : `<li>${mark(x.t)}<ul>${(x.sub || []).map(([k, t]) => `<li><u>${esc(k)}</u>: ${mark(t)}</li>`).join("")}</ul></li>`).join("")}</ol>${b.after ? `<p class="tmlead">${esc(b.after)}</p>` : ""}</div>`,
    // «شخصية العدد»: بطاقة بالصورة والحقول، وتحيل إلى صفحة الشيخ في المكتبة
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
    Object.assign(I, { st: meta.st }); const g = C.sx && C.sx(), BL = I.blocks.filter(b => !b.g || !g || b.g === g);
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

  // ---------- التفاعل ----------
  document.addEventListener("click", async e => {
    const el = e.target.closest("[data-tm]"); if (!el || !el.closest(".tmag")) return; const a = el.dataset.tm, root = el.closest(".tmag"), n = +root.dataset.n;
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
