/* الموسوعات العلمية المتخصصة (#/mawsua) — طلب المدير، ٢٠ نوفمبر ٢٠٢٦: عقيدة، فقه، تفسير، علوم القرآن، الفكر، الدعوة، اللغة، التاريخ،
   الآداب والأخلاق، التربية، الأسرة، السياسة الشرعية؛ على نمط الموسوعات المحكمة: أبواب ← فصول ← مسائل، وكل مسألة مادة محررة بأقسام ثابتة
   عمادها كلام مشايخ الدعوة السلفية في كتبهم ومقالاتهم وفتاواهم، وتكميلها من المراجع المتخصصة، وكل فقرة معزوة إلى موضعها (tools/mawsua.py).
   المسودات للإدارة حتى تعتمدها؛ ومنها: اعتماد المادة، وطابور التحرير، وإعادة المخطط. */
const MW_ICONS = { athar: "scroll-text", aqeeda: "shield-check", fiqh: "scale", tafsir: "book-open-text", quran: "book-marked", fikr: "compass", dawa: "megaphone", lugha: "type", tarikh: "history", adab: "heart-handshake", tarbiya: "sprout", usra: "house", siyasa: "landmark", talaea: "sprout" },
  MW_HUE = { athar: 35, aqeeda: 160, fiqh: 200, tafsir: 145, quran: 120, fikr: 260, dawa: 15, lugha: 225, tarikh: 30, adab: 330, tarbiya: 95, usra: 0, siyasa: 185, talaea: 28 };

  // أيقونات الموسوعات الرسمية (توجيه 53272976): SVG هندسية خطية بلون الموقع الرسمي، تستبدل صور webp المجسمة
  MW_SVG = { aqeeda:"<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M12 3l7 2.6v5.2c0 4.4-2.9 7.6-7 9.2-4.1-1.6-7-4.8-7-9.2V5.6z\"/><path d=\"M9.2 11.8l2 2 3.8-3.8\"/></svg>",fiqh:"<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M12 4v16\"/><path d=\"M8.5 20h7\"/><path d=\"M5 7h14\"/><path d=\"M7.5 7L5 13h5z\"/><path d=\"M16.5 7L14 13h5z\"/></svg>",tafsir:"<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M3 5.5h5.5A3.5 3.5 0 0112 9v10a3 3 0 00-3-3H3z\"/><path d=\"M21 5.5h-5.5A3.5 3.5 0 0012 9\"/><path d=\"M5.5 8.5h4M5.5 11.5h4M18.5 8.5h-3.5M18.5 11.5h-3.5\"/></svg>",quran:"<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M5 3.5A1.5 1.5 0 016.5 2H19v19.5H6.5A1.5 1.5 0 015 20z\"/><path d=\"M5 20a1.5 1.5 0 011.5-1.5H19\"/><path d=\"M9.5 2v5.5l2-1.5 2 1.5V2\"/></svg>",athar:"<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M7 3h10a2 2 0 012 2v14a2 2 0 01-2 2H7\"/><path d=\"M7 3a2 2 0 00-2 2v14a2 2 0 002 2\"/><path d=\"M9.5 8h5M9.5 11.5h5M9.5 15h3\"/></svg>",fikr:"<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M15.5 8.5l-2.2 4.8-4.8 2.2 2.2-4.8z\"/></svg>",dawa:"<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M10 21v-7.5h4V21\"/><path d=\"M8.5 21h7\"/><path d=\"M8.5 9.5h7v2.5h-7z\"/><path d=\"M12 9.5c-2-1.1-2.6-3.4 0-5.4 2.6 2 2 4.3 0 5.4z\"/><path d=\"M12 4.1V2.5\"/></svg>",lugha:"<svg viewBox=\"0 0 24 24\" fill=\"currentColor\" aria-hidden=\"true\"><text x=\"12\" y=\"17.5\" text-anchor=\"middle\" font-family=\"Amiri,serif\" font-size=\"15\" font-weight=\"700\">ع</text></svg>",tarikh:"<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M7 3.5h10\"/><path d=\"M7 20.5h10\"/><path d=\"M8 3.5v1.8c0 2.8 4 3.9 4 6.7s-4 3.9-4 6.7v1.8\"/><path d=\"M16 3.5v1.8c0 2.8-4 3.9-4 6.7s4 3.9 4 6.7v1.8\"/></svg>",adab:"<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M12 20.2C7.2 16 3.8 12.8 3.8 9.1 3.8 6.6 5.7 5 7.9 5c1.6 0 3 .8 4.1 2.4C13.1 5.8 14.5 5 16.1 5c2.2 0 4.1 1.6 4.1 4.1 0 3.7-3.4 6.9-8.2 11.1z\"/></svg>",tarbiya:"<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M12 21v-7.5\"/><path d=\"M12 13.5c0-3.6-2.8-5.5-6.5-5.5 0 3.6 2.8 5.5 6.5 5.5z\"/><path d=\"M12 13.5c0-3.6 2.8-5.5 6.5-5.5 0 3.6-2.8 5.5-6.5 5.5z\"/><path d=\"M6.5 21h11\"/></svg>",usra:"<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M4 11l8-6.5L20 11\"/><path d=\"M6 9.8V20h12V9.8\"/><path d=\"M10 20v-5.5h4V20\"/></svg>",siyasa:"<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M4 9.5h16\"/><path d=\"M3.5 9.5L12 3.5l8.5 6\"/><path d=\"M6 12.5v6M9.8 12.5v6M14.2 12.5v6M18 12.5v6\"/><path d=\"M4 12.5h16\"/><path d=\"M3.5 20.5h17\"/></svg>",tazkiya:"<svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M12 20.2C7.2 16 3.8 12.8 3.8 9.1 3.8 6.6 5.7 5 7.9 5c1.6 0 3 .8 4.1 2.4C13.1 5.8 14.5 5 16.1 5c2.2 0 4.1 1.6 4.1 4.1 0 3.7-3.4 6.9-8.2 11.1z\"/><path d=\"M12 8.8l.9 1.9 1.9.9-1.9.9-.9 1.9-.9-1.9-1.9-.9 1.9-.9z\" fill=\"currentColor\" stroke=\"none\"/></svg>" },
  mwsvg = (k, sz) => MW_SVG[k] ? `<span class="mwai mwv2"${""} style="--sz:${sz}px">${MW_SVG[k]}</span>` : null,
  mwaiOf = (k, sz, fb) => mwsvg(k, sz) || `<span class="mwai">${fb}</span>`;
const MAWS = (() => {
  const R = "data/mawsua/", TR = {}, EN = {};
  // أيقونات الموسوعات: صورة ثلاثية الأبعاد art/icons/mw-<key>.webp (نمط مبين، توجيه 50096120) إن وُجدت، وإلا أيقونة Lucide معيارية احتياطًا؛ ولون مميز لكل موسوعة
  const MWI = MW_ICONS, MWH = k => MW_HUE[k] == null ? 160 : MW_HUE[k];
  const TZX = { k: "tazkiya", n: "موسوعة التزكية وأعمال القلوب", d: "حقيقة التزكية ومنهج أهل السنة فيها، وأعمال القلوب (الإخلاص والمحبة والخوف والرجاء والتوكل والصبر والشكر والرضا)، وأمراض القلوب وعلاجها، ومحاسبة النفس، والتوبة، وأثر العبادات، والرقائق، وتزكية الواقع والدعوة", ic: "💚", bab: 12, m: 139, e: 0, ok: 0, rev: 0 };
  const getJ = async p => { try { const r = await fetch(p + "?t=" + Math.floor(Date.now() / 120e3)); const j = r.ok ? await r.json() : null; if (j && Array.isArray(j.items) && /_index\.json$/.test(p) && !j.items.some(x => x.k === "tazkiya")) j.items.push(TZX); return j; } catch (e) { return null; } };
  const adm = () => isAdmin() || (typeof can === "function" && can("edit"));
  const tree = async k => TR[k] || (TR[k] = await getJ(R + k + "/_tree.json"));
  const entry = async (k, id) => EN[id] || (EN[id] = await getJ(R + k + "/e/" + id + ".json"));
  // الإثراء المستمر (tools/mawsua.py link، بلا نموذج): ما يُضاف إلى المكتبة من كتب الدعوة ومقالاتها وفتاواها ومراجع الفن متصلًا بالمسألة
  const LKS = {}, links = async k => LKS[k] || (LKS[k] = (await getJ(R + k + "/_links.json")) || { m: {} });
  const LKT = { f: "فتوى صوت السلف", a: "مقال", s: "بيان", b: "كتاب", o: "كتاب دعوي", madh: "الفقه المذهبي", muq: "الفقه المقارن", sharh: "شروح السنة", asl: "مرجع أصلي", tahqiq: "كتب المحققين", sanad: "مرجع مساند" };
  const linksHtml = L => (L || []).length ? `<section class="card mwlinks"><h3>${ic("sparkles", 18)} إضافات حديثة في المكتبة متصلة بالمسألة</h3><p class="mut">رُبطت آليًّا بالمسألة عند إضافتها إلى المكتبة، وتُدمج في المادة بعد التحقق من صلتها وسياقها.</p><ul class="mwlist">${L.map(x => `<li><span class="tag">${esc(LKT[x.s] || "مصدر")}</span> <a href="#/book/${esc(x.b)}/${x.p || 1}">«${esc(x.t)}»${x.a ? " — " + esc(x.a) : ""}</a> <small class="mut">${esc(x.at || "")}</small></li>`).join("")}</ul></section>` : "";
  const flat = t => { const L = []; (t && t.b || []).forEach((b, i) => b.f.forEach((f, j) => f.m.forEach(m => L.push(Object.assign({ bi: i, fi: j, bab: b.t, fasl: f.t }, m))))); return L; };
  const vis = m => m.e && (m.ok || adm());
  const crumbs = (...l) => `<p class="mwcr"><a href="#/mawsua">موسوعات الموقع</a>${l.map(([t, h]) => " › " + (h ? `<a href="${h}">${esc(t)}</a>` : esc(t))).join("")}</p>`;
  const ord = n => ["", "الأول", "الثاني", "الثالث", "الرابع", "الخامس", "السادس", "السابع", "الثامن", "التاسع", "العاشر", "الحادي عشر", "الثاني عشر", "الثالث عشر", "الرابع عشر", "الخامس عشر"][n] || toAr(n);

  // سياسة المصادر (طلب المدير، ٢١ نوفمبر): الكتب أصل، ثم البيانات، ثم فتاوى صوت السلف، ثم مقالات المعتمدين وحدهم
  const SRCK = { b: "كتاب", s: "بيان", f: "فتوى صوت السلف", a: "مقال", o: "كتاب دعوي", m: "مرجع", i: "كتب المحققين" };
  // منهج الموسوعة الفقهية المقارنة (طلب المدير، ٢٧ نوفمبر): المسارات ومذاهب المراجع ودرجة ثبوت النسبة (tools/mawsua_fiqh.py)
  const TRK = { dawah: "مشايخ الدعوة السلفية", madh: "الفقه المذهبي", muq: "الفقه المقارن", sharh: "شروح السنة", asl: "المصادر الأصلية المعتمدة", tahqiq: "كتب المحققين", sanad: "مصادر مساندة" },
    MDH = { ha: "الحنفية", ma: "المالكية", sh: "الشافعية", hb: "الحنابلة", zh: "الظاهرية" },
    ROLE = { mu: "معتمد المذهب", um: "أمهات المذهب", mq: "كتاب مذهبي مقارن", cm: "مقارن جامع", ik: "تحريرات المحققين", sh: "شرح", asl: "أصل معتمد", mt: "متن معتمد", rd: "ردود ومناقشة", lg: "معجم ولغة", ms: "معاصر موثوق" },
    VL = ["منقول عن غير كتب المذهب — لم يُتحقق منه من كتبه", "من كتب المذهب", "من كتب المعتمد في المذهب"],
    TYD = { "نقل": "نص حرفي من المصدر", "تلخيص": "معنى المصدر بعبارة أخرى", "تحرير": "صياغة علمية جامعة بين المصادر" },
    DKD = { "صريح": "اختيار صريح", "ظاهر": "ظاهر اختياره من السياق", "عرض": "عرض للمسألة دون ترجيح صريح" };
  const srcTag = x => x.k === "d" ? (x.s && x.s !== "b" ? SRCK[x.s] : "مشايخ الدعوة") : x.tr ? TRK[x.tr] + (MDH[x.m] ? " — " + MDH[x.m] : "") : x.s === "i" ? SRCK.i : "مرجع";
  const tyB = t => t ? ` <small class="mwty" data-ty="${esc(t)}" title="${esc(TYD[t] || "")}">${esc(t)}</small>` : "";
  function srcPolicy(P) {
    if (!P || !(P.order || []).length) return "";
    return `<li>مصادر الدعوة بترتيب الاعتماد: ${P.order.map((o, i) => `${toAr(i + 1)}. <b>${esc(o[1])}</b>${P.n && P.n[o[0]] ? ` (${toAr(P.n[o[0]])})` : ""} — ${esc(o[2] || "")}`).join("؛ ")}.</li>
      <li>كتب المشايخ وشروحهم هي المصدر الأساسي، ثم تُكمَّل الأبواب والمسائل من الكتب العلمية المعتمدة المشهورة في كل فن، مع العناية بكتب المحققين من أهل السنة قديمًا وحديثًا (ابن تيمية، وابن القيم، وابن رجب، وابن كثير، والذهبي، والشاطبي، وشراح الحديث، وأئمة اللغة والأدب والتاريخ).</li>
      <li>تُعرض النصوص والتقريرات بلا ذكر للأسماء في سياق الكلام، والعزو بعلامة المرجع بعد النقل: اضغط العلامة لبطاقة المرجع، واضغط عليها مطوّلًا للانتقال إلى المرجع المرقَّم في المصادر، والمصادر كاملة في آخر المادة.</li>
      ${(P.authors || []).length ? `<li>المقالات مقصورة مبدئيًّا على المشايخ والكتّاب المعتمدين لأنها تمثل التوجه العلمي المعتمد في الدعوة لا آراء فردية: ${P.authors.map(esc).join("، ")}.</li>` : ""}`;
  }
  // منهج الموسوعة الفقهية: المسارات، ومراجعها في المكتبة بمذاهبها وأدوارها، والمراجع المطلوب إضافتها
  function fiqhMethod(I, open) {
    const P = I && I.fiqh; if (!P || !(P.tracks || []).length) return "";
    const by = tr => (P.have || []).filter(x => x.tr === tr);
    const li = x => `${esc(x.t)}${x.m && MDH[x.m] ? ` <small class="mut">(${MDH[x.m]}${x.r ? "، " + (ROLE[x.r] || "") : ""})</small>` : x.r ? ` <small class="mut">(${ROLE[x.r] || ""})</small>` : ""}`;
    return `<details class="card mwfm"${open ? " open" : ""}><summary>منهج الموسوعة الفقهية المقارنة</summary><ul class="mwman">
      <li>تقوم على ثلاثة مسارات متكاملة، مع مشايخ الدعوة السلفية: ${P.tracks.map(t => `<b>${esc(t[1])}</b> (${esc(t[2] || "")})`).join("؛ ")}.</li>
      <li>هيكل المسألة: ${(P.secs || []).map((h, i) => toAr(i + 1) + ". " + esc(h)).join("، ")} — بحسب طبيعتها وما توفر فيها من مادة، بلا اختصار مخل.</li>
      <li>ضبط النسبة: لا يُنسب قول إلى مذهب إلا من مصدر يحكيه، وتُبيَّن درجة ثبوته (من كتب المعتمد في المذهب، أو من كتب المذهب، أو منقول عن غيرها)، ويُفرَّق بين المعتمد والمشهور والرواية والوجه واختيار عالم بعينه؛ والترجيح لا يُثبت إلا بنصه في موضعه، واختيار الشيخ لا يُعد «صريحًا» إلا بنصه؛ وما تعذر التحقق منه يُذكر صراحة.</li>
      <li>الترجيح: فتاوى صوت السلف أولًا — وفي مقدمتها اختيارات الشيخ ياسر برهامي بتاريخها وسياقها — ثم كتبه وشروحه (شرح صحيح مسلم، شرح فقه السنة…)، ثم سائر كتب المشايخ، مع إثبات الخلاف السائغ.</li>
      ${["madh", "muq", "sharh"].map(tr => by(tr).length ? `<li><b>${TRK[tr]}</b> في المكتبة: ${by(tr).map(li).join("، ")}.</li>` : "").join("")}
      ${(P.want || []).length ? `<li><b>مراجع يُستحسن إضافتها إلى المكتبة</b> لتمام التحرير المذهبي والمقارن: ${P.want.map(esc).join("؛ ")}.</li>` : ""}</ul></details>`;
  }
  // منهج الموسوعة (غير الفقه): أقسام مادتها ومراجعها المعتمدة بمساراتها والمراجع المطلوب إضافتها (data/mawsua/_disc.json)
  function discMethod(I, k) {
    const P = I && I.disc && I.disc[k]; if (!P) return "";
    const by = tr => (P.have || []).filter(x => x.tr === tr), li = x => `${esc(x.t)}${x.r && ROLE[x.r] ? ` <small class="mut">(${ROLE[x.r]})</small>` : ""}`;
    return `<details class="card mwfm"><summary>منهج هذه الموسوعة ومراجعها</summary><ul class="mwman">
      <li>أقسام المادة: ${(P.secs || []).map((h, i) => toAr(i + 1) + ". " + esc(h)).join("، ")}، ثم ${esc(P.aq || "الأقوال")} بأدلتها ومناقشتها، والترجيح بنصه، وتقريرات مشايخ الدعوة واختياراتهم — بحسب ما تتطلبه المسألة وتوفره المصادر.</li>
      <li>مشايخ الدعوة السلفية أولًا (كتبهم وشروحهم وفتاوى صوت السلف للشيخ ياسر برهامي بتاريخها)، ثم المصادر الأصلية المعتمدة في الفن، ثم كتب المحققين، ثم المصادر المساندة؛ ولا يُنسب قول ولا ترجيح ولا اختيار إلا بنصه في موضعه.</li>
      ${["asl", "tahqiq", "sanad"].map(tr => by(tr).length ? `<li><b>${TRK[tr]}</b>: ${by(tr).map(li).join("، ")}.</li>` : "").join("")}
      ${(P.want || []).length ? `<li><b>مراجع يُستحسن إضافتها إلى المكتبة:</b> ${P.want.map(esc).join("؛ ")}.</li>` : ""}</ul></details>`;
  }
  async function home(q) {
    const I = await getJ(R + "_index.json"); if (!I) return view('<div class="note">تعذر تحميل الموسوعات.</div>');
    const tot = I.items.reduce((a, x) => a + x.m, 0), ok = I.items.reduce((a, x) => a + x.ok, 0), AX = await getJ("data/athar/_index.json");
    // البطاقات: موسوعة آثار السلف أولًا ثم الموسوعات المتخصصة؛ وطريقتا عرض (طلب المدير): «استعراض» بأيقونات كتطبيقات الهاتف، و«قائمة» مفصلة
    const T = [{ k: "athar", h: "#/athar", n: "موسوعة آثار السلف", d: "وصايا الصحابة والتابعين ومن بعدهم إلى نهاية القرن الثالث وحكمهم ومواعظهم، بألفاظها معزوّة إلى مواضعها مع تخريجها", meta: AX ? `${toAr(AX.count || 0)} أثرًا من ${toAr((AX.people || []).length)} علمًا` : "آثار مرتبة بالأبواب والأعلام", p: 100 }]
      .concat(I.items.map(x => ({ k: x.k, h: "#/mawsua/" + x.k, n: x.n, d: x.d, meta: x.m ? `${toAr(x.bab)} بابًا • ${toAr(x.m)} مسألة • ${!adm() && !x.ok ? "تُنشر موادها بعد مراجعتها" : toAr(adm() ? x.e : x.ok) + " مادة " + (adm() ? "محررة" : "منشورة")}` : "المخطط قيد الإعداد", p: x.m ? Math.round(100 * (adm() ? x.e : x.ok) / x.m) : 0 })));
    window.__mwT = T;
    view(`${pgHead("mawsua")}<section class="cmhero mwhero"><div>${SecDef.head("mawsua")}
      <p class="mut">${toAr(I.items.length + 1)} موسوعة${tot ? ` • ${toAr(tot)} مسألة في المخططات • ${toAr(ok)} مادة معتمدة` : " • تُعد المخططات الآن"}</p></div></section>
      <form class="sbox" data-form="mwq" style="max-width:none"><input name="q" type="search" value="${esc(q.q || "")}" placeholder="ابحث عن مسألة في الموسوعات كلها" aria-label="بحث في الموسوعات"><button class="btn">بحث</button></form><div id="mwres"></div>
      <div class="mwbar"><h3>الموسوعات</h3><div class="mwview" role="group" aria-label="طريقة العرض"><button type="button" data-mwv="apps" title="استعراض بالأيقونات">${ic("layout-grid", 18)}<span>استعراض</span></button><button type="button" data-mwv="list" title="قائمة مفصلة">${ic("list", 18)}<span>قائمة</span></button></div></div>
      <div id="mwtiles"></div>
      ${recentHtml(I)}
      <div id="msbhome"></div>
      <details class="card"><summary>منهج الموسوعات</summary><ul class="mwman"><li>المخطط: أبواب وفصول ومسائل على ترتيب كتب الفن المعتمدة، شاملة غير متداخلة، تراجعها الإدارة وتعدّلها.</li>
      <li>المادة: ${(I.secs || []).map(esc).join("، ")} — بأسلوب علمي متناسق.</li><li>العماد كلام مشايخ الدعوة بنصوصهم ومواضعهم، والتكميل من المراجع المتخصصة؛ ولا تُقبل فقرة بلا عزو إلى موضع في المكتبة، ولا اقتباس لا يوجد بحروفه في مصدره.</li>
      <li>تُعتمد المادة وتُنشر تلقائيًّا بعد فحص العزو والاقتباس، وتنمو الموسوعات بكل كتاب جديد يُرفع؛ وللإدارة والمساعد التقني المراجعة والتعديل والإضافة متى طُلب؛ وما لم تكفِ مصادره يُترك حتى تُضاف مصادره.</li>
      <li>الجمع من مصادر متعددة أكثرها تخصصًا واتصالًا بالمسألة (لا أول مصدر يُعثر عليه)، مع مراعاة سياق النص، والأصول والمطولات مقدمة على المختصرات؛ وتُميَّز كل فقرة: <b>نقل</b> حرفي يُتحقق منه، أو <b>تلخيص</b>، أو <b>تحرير</b> علمي، ولا يُنسب إلى عالم كلام من صياغة النظام.</li>
      <li>التحديث المحافظ: ما يُضاف إلى مادة منشورة من مصادر جديدة يُكتب مقترحًا بجوارها ببيان ما أُضيف وما تغير وسببه، ولا يُحذف المنشور ولا يُستبدل حتى تراجعه الإدارة وتعتمده، ويبقى تاريخها التحريري.</li>${srcPolicy(I.src)}</ul></details>
      ${fiqhMethod(I, false)}`);
    tiles();
    if (typeof MSB !== "undefined") MSB.homeBlock($("#msbhome"));
    if (q.q) search(q.q, I);
  }
  // أحدث الإضافات والتحديثات: ما نما في الموسوعات من كتب مشايخ الدعوة وشروحهم الجديدة (tools/mawsua.py grow ← _growth.json)
  function recentHtml(I) {
    const R = (I.recent || []).filter(x => x.k && x.id && (x.ok || adm())).slice(0, 12); if (!R.length) return "";
    const nm = k => (((I.items || []).find(y => y.k === k) || {}).n || k).replace(/^موسوعة\s+/, "");
    return `<section class="card mwrecent"><h3>${ic("sparkles", 18)} أحدث الإضافات والتحديثات</h3><p class="mut">تنمو الموسوعات بكل كتاب أو شرح جديد يُرفع من كتب مشايخ الدعوة: تُضاف به مسائل جديدة، وتُدعَّم المسائل المنشورة بما فيه، بعد التحقق من صلته بالمسألة معنًى وسياقًا.</p>
      <ul class="mwlist">${R.map(x => `<li><span class="tag">${x.do === "new" ? "مسألة جديدة" : "تحديث"}</span> <a href="#/mawsua/${esc(x.k)}/${esc(x.id)}">${esc(x.t)}</a> <small class="mut">— ${esc(nm(x.k))}${(x.bt || []).length ? " • من «" + x.bt.map(esc).join("»، «") + "»" : ""} • ${esc(x.at || "")}</small></li>`).join("")}</ul></section>`;
  }
  const mode = () => { try { return localStorage.getItem("mw_view") || "apps"; } catch (e) { return "apps"; } };
  function tiles(m) {
    const box = $("#mwtiles"), T = window.__mwT || []; if (!box) return; m = m || mode();
    document.querySelectorAll("[data-mwv]").forEach(b => b.setAttribute("aria-pressed", b.dataset.mwv === m));
    box.innerHTML = m === "list"
      ? `<div class="mwrows">${T.map(x => `<a class="mwrow" href="${x.h}" style="--h:${MWH(x.k)}">${mwaiOf(x.k, 22, ic(MWI[x.k] || "book-marked", 24))}<span class="mwrt"><b>${esc(x.n)}</b><span>${esc(x.d)}</span><small>${x.meta}</small></span>${x.p ? `<em style="--p:${x.p}%"></em>` : ""}</a>`).join("")}</div>`
      : `<div class="mwapps">${T.map(x => `<a class="mwapp" href="${x.h}" style="--h:${MWH(x.k)}" title="${esc(x.d)}">${mwaiOf(x.k, 30, ic(MWI[x.k] || "book-marked", 30))}<b>${esc(x.n.replace(/^موسوعة\s+/, ""))}</b></a>`).join("")}</div>`;
  }
  document.addEventListener("click", e => { const b = e.target.closest("[data-mwv]"); if (!b) return; try { localStorage.setItem("mw_view", b.dataset.mwv); } catch (x) { } tiles(b.dataset.mwv); });
  async function search(term, I) {
    const box = $("#mwres"), w = norm(term).split(/\s+/).filter(Boolean); box.innerHTML = '<p class="mut">جارٍ البحث…</p>'; const out = [];
    for (const x of I.items) { if (!x.m) continue; const t = await tree(x.k); flat(t).forEach(m => { const h = norm(m.t + " " + (m.kw || []).join(" ") + " " + m.fasl + " " + m.bab); if (w.every(k => h.includes(k))) out.push([x, m]); }); }
    box.innerHTML = out.length ? `<div class="card"><p class="mut">${toAr(out.length)} مسألة</p><ul class="mwlist">${out.slice(0, 120).map(([x, m]) => `<li>${vis(m) ? `<a href="#/mawsua/${x.k}/${m.id}">${esc(m.t)}</a>` : `<span>${esc(m.t)}</span> <small class="mut">قيد التحرير</small>`} <small class="mut">— ${esc(x.n)} › ${esc(m.bab)}</small></li>`).join("")}</ul></div>` : '<p class="note">لا مسائل مطابقة.</p>';
  }
  async function enc(k, q) {
    const t = await tree(k), I = await getJ(R + "_index.json"), x = ((I || {}).items || []).find(y => y.k === k) || { n: k, ic: "📚", d: "" };
    if (!t) { setTimeout(() => typeof MSB !== "undefined" && MSB.encBlock($("#msbenc"), k), 0); return view(crumbs([x.n]) + `<h2>${esc(x.n)}</h2><p class="mut">${esc(x.d)}</p><div class="note">يُعد مخطط هذه الموسوعة الآن (الأبواب والفصول والمسائل)، ثم تُحرر مسائلها تباعًا.</div><div id="msbenc"></div>${adm() ? admBar(k, null) : ""}`); }
    const L = flat(t), done = L.filter(vis).length, LKm = (await links(k)).m || {};
    view(crumbs([x.n]) + `<section class="mwhead" style="--h:${MWH(k)}">${mwaiOf(k, 30, ic(MWI[k] || "book-marked", 30))}<div><h2>${esc(x.n)}</h2><p class="mut">${esc(x.d)}</p><p class="mut">${toAr(t.b.length)} بابًا • ${toAr(L.length)} مسألة • ${toAr(done)} مادة ${adm() ? "محررة" : "منشورة"}${t.ok ? "" : adm() ? ' • <em class="tag">المخطط مسودة</em>' : ""}</p>${typeof prBtn==="function"?prBtn("موسوعة"):""}</div></section>
      <div id="msbenc"></div>${adm() && k !== "tazkiya" ? admBar(k, t) + revList(k, L) : ""}${k === "fiqh" ? fiqhMethod(I, false) : discMethod(I, k)}
      <div class="mwtree">${t.b.map((b, i) => `<details${i === 0 || q.b == i + 1 ? " open" : ""}><summary><b>الباب ${ord(i + 1)}:</b> ${esc(b.t)} <small class="mut">${toAr(b.f.reduce((a, f) => a + f.m.filter(vis).length, 0))}/${toAr(b.f.reduce((a, f) => a + f.m.length, 0))}</small></summary>
        <details class="mwmapd" data-bab="${i}"><summary>${ic("network", 16)} خريطة الباب</summary></details>
        ${b.f.map((f, j) => `<div class="mwf"><h4>الفصل ${ord(j + 1)}: ${esc(f.t)}</h4><ol>${f.m.map(m => `<li>${vis(m) ? `<a href="#/mawsua/${k}/${m.id}">${esc(m.t)}</a>${m.ok ? "" : ' <em class="tag">مسودة</em>'}${m.rev && adm() ? ' <em class="tag">تحديث مقترح</em>' : ""}` : (LKm[m.id] || []).length ? `<a class="mwpend" href="#/mawsua/${k}/${m.id}">${esc(m.t)}</a> <em class="tag">مصادر جديدة</em>` : `<span class="mwpend">${esc(m.t)}</span>${adm() && m.skip ? ` <small class="mut">(${esc(m.skip)})</small>` : ""}`}</li>`).join("")}</ol></div>`).join("")}</details>`).join("")}</div>`);
    if (typeof MSB !== "undefined") MSB.encBlock($("#msbenc"), k);
    // تُرسم الخريطة عند فتحها أول مرة فقط
    document.querySelectorAll(".mwtree .mwmapd").forEach(d => d.addEventListener("toggle", () => { if (d.open && !d.querySelector(".mwmap")) d.insertAdjacentHTML("beforeend", mapHtml(k, t.b[+d.dataset.bab])); }));
  }
  // التحديثات المقترحة بانتظار المراجعة (التحديث المحافظ): للإدارة وحدها
  const revList = (k, L) => { const R = L.filter(m => m.rev); return R.length ? `<details class="card mwrevl"><summary>${ic("history", 16)} تحديثات مقترحة بانتظار المراجعة: ${toAr(R.length)}</summary><ol>${R.map(m => `<li><a href="#/mawsua/${k}/${encodeURIComponent(m.id)}?rev=1">${esc(m.t)}</a> <small class="mut">— ${esc(m.bab)}</small></li>`).join("")}</ol></details>` : ""; };
  const admBar = (k, t) => `<div class="mwadm card"><b>🛡️ الإدارة:</b> <button class="btn s p" data-mw="q" data-k="${k}" data-n="20">حرّر ٢٠ مسألة تالية</button> <button class="btn s" data-mw="q" data-k="${k}" data-n="60">٦٠ مسألة</button> <button class="btn s" data-mw="plan" data-k="${k}">${t ? "إعادة المخطط" : "إعداد المخطط"}</button>${t && !t.ok ? ` <button class="btn s" data-mw="tok" data-k="${k}">اعتماد المخطط</button>` : ""} <span class="mut">التعديل اليدوي: data/mawsua/${k}/_tree.json</span> <span class="mwst mut"></span></div>`;

  // مستويات القراءة (طلب المدير، ٣٠ ديسمبر ٢٠٢٦، ق-٦٨): مبتدئ ومتوسط ومتقدم، بشكل واحد في كل الموسوعات. لا نص جديد ولا حذف:
  // كل قسم يُوسم بأدنى مستوى يظهر فيه (data-mwl)، والمستوى المختار (data-mwlv على المادة) يخفي ما فوقه بـ CSS. الأصل «متقدم» (المادة كاملة).
  const LVN = { b: ["مبتدئ", "خلاصة المسألة"], m: ["متوسط", "أهم الأدلة والأقوال"], a: ["متقدم", "المادة كاملة"] }, LVO = ["b", "m", "a"];
  const lvOf = (h, ps) => /شبهات|المخالف|المناقش|وجه الاستدلال|سبب الخلاف|تحقيق الروايات|توجيه/.test(h) ? "a"
    : /^(الخلاصة|التعريف|تعريف|حكم |الحكم)/.test(h) && (ps || []).reduce((n, p) => n + p.t.length, 0) <= 900 ? "b" : "m";
  const lvGet = () => { try { const v = localStorage.getItem("mw_lv"); return LVN[v] ? v : "a"; } catch (e) { return "a"; } };
  function lvInit(A, want) {
    const len = e => (e.innerText || "").trim().length, sum = q => [...A.querySelectorAll(q)].filter(e => !e.classList.contains("mwhist")).reduce((n, e) => n + len(e), 0);
    A.dataset.mwlv = "a"; const hidA = sum('[data-mwl="a"]') >= 150, hidM = hidA || sum('[data-mwl="m"]') >= 150;
    A.dataset.mwlv = "b"; const short = sum('.mwlead,[data-mwl="b"]');
    const has = { b: hidM && short >= 120, m: hidA, a: true }, L = LVO.filter(v => has[v]);
    if (L.length < 2) { A.dataset.mwlv = "a"; return; }
    (A.querySelector(".mwlead") || A.querySelector("h2")).insertAdjacentHTML("beforebegin", `<div class="mwlvs" role="group" aria-label="مستوى القراءة">${L.map(v => `<button type="button" data-mw="lv" data-v="${v}"><b>${LVN[v][0]}</b><small>${LVN[v][1]}</small></button>`).join("")}</div>`);
    lvSet(A, LVO.slice(LVO.indexOf(want)).find(v => has[v]));
  }
  function lvSet(A, v) {
    A.dataset.mwlv = v; A.querySelectorAll('[data-mw="lv"]').forEach(b => b.setAttribute("aria-pressed", b.dataset.v === v));
    A.querySelectorAll(".mwtoc li").forEach(li => { const h = document.getElementById("mws-" + li.firstElementChild.dataset.n); li.hidden = !!h && !h.getClientRects().length; });
  }
  // خريطة الباب (ق-٦٨): الباب ← فصوله ← مسائله من المخطط نفسه، وكل مسألة منشورة رابط إلى مادتها؛ تتبع المخطط فلا تحتاج إلى إعداد
  const mapHtml = (k, b, cur) => `<div class="mwmap" style="--h:${MWH(k)}"><b class="mwmr">${esc(b.t)}</b><ul>${b.f.filter(f => f.m.length).map(f => `<li><span class="mwmf">${esc(f.t)}</span><ul>${f.m.map(m => `<li>${m.id === cur ? `<span class="mwmm cur" aria-current="page">${esc(m.t)}</span>` : vis(m) ? `<a class="mwmm" href="#/mawsua/${k}/${m.id}">${esc(m.t)}</a>` : `<span class="mwmm off" title="قيد التحرير">${esc(m.t)}</span>`}</li>`).join("")}</ul></li>`).join("")}</ul>${b.f.some(f => f.m.some(m => !vis(m))) ? '<p class="mut">الإطار المتقطع: مسألة قيد التحرير.</p>' : ""}</div>`;

  async function art(k, id, q) {
    q = q || {}; const t = await tree(k), L = flat(t), i = L.findIndex(m => m.id === id), m = L[i];
    // تحديث مقترح لمادة معتمدة من مصادر جديدة (tools/mawsua.py grow): المنشور باقٍ، والإدارة تعرض التحديث وتعتمده أو ترفضه
    const NE = m && m.rev && adm() ? await getJ(R + k + "/e/" + id + ".new.json") : null;
    let E = m && m.e ? await entry(k, id) : null; const showNew = NE && q.rev; if (showNew) E = NE;
    const I = await getJ(R + "_index.json"), x = ((I || {}).items || []).find(y => y.k === k) || { n: k };
    const LK = ((await links(k)).m || {})[id] || [];
    if (!E || !(E.ok || m.ok || adm())) return view(crumbs([x.n, "#/mawsua/" + k]) + (m ? `<h2>${esc(m.t)}</h2>` : "") + '<div class="note">هذه المسألة قيد التحرير والمراجعة.</div>' + linksHtml(LK));
    const tags = Object.keys(E.src || {}), num = Object.fromEntries(tags.map((g, n) => [g, n + 1])), sup = c => { if (!window.__mwLP) { window.__mwLP = 1; try { MODS.one("app-late.js"); } catch (e) { } } return c.map(g => `<span class="cit"><button type="button" class="mwfn linkbtn" data-mw="fn" data-n="${num[g]}" title="${esc(E.src[g].t)}" aria-label="المرجع والعزو ${toAr(num[g])}"><svg viewBox="0 0 20 16" aria-hidden="true" style="width:1em;height:.8em;display:inline-block"><rect x="1" y="1.5" width="18" height="13" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M5 5.5h10M5 8.3h10M5 11h6.5" stroke="currentColor" stroke-width="1.3"/></svg></button></span>`).join(""); };
    const where = s => `«${esc(s.t)}»${s.a ? " — " + esc(s.a) : ""}${s.v ? "، ج " + toAr(s.v) : ""}، ص ${toAr(s.p)}${s.d ? " (" + esc(s.d) + ")" : ""}`;
    const prev = L.slice(0, i).reverse().find(vis), next = L.slice(i + 1).find(vis), seeL = (E.see || []).map(s => L.find(y => norm(y.t) === norm(s))).filter(y => y && vis(y) && y.id !== id);
    view(crumbs([x.n, "#/mawsua/" + k], [m.bab, "#/mawsua/" + k + "?b=" + (m.bi + 1)]) + `<article class="mwart">
      <p class="mut">${esc(m.bab)} › ${esc(m.fasl)}</p><h2>${esc(E.t)}</h2><div class="row">${typeof prBtn==="function"?prBtn("موسوعة"):""}</div>${E.ok || m.ok ? "" : '<p class="note">مسودة تنتظر المراجعة العلمية والاعتماد.</p>'}
      ${NE ? `<div class="note mwrev">${ic("history", 18)} ${showNew ? "تعرض الآن <b>التحديث المقترح</b>" : "لهذه المادة <b>تحديث مقترح</b>"} من مصادر جديدة لمشايخ الدعوة (${esc(NE.built || "")})${(NE.new || []).length ? ": " + NE.new.map(b => `«${esc(((typeof B === "function" && B(b)) || {}).title || b)}»`).join("، ") : ""}.
        ${chgHtml(NE.chg)}
        <div class="row">${showNew ? `<a class="btn s" href="#/mawsua/${k}/${encodeURIComponent(id)}">عرض المنشور</a>` : `<a class="btn s" href="#/mawsua/${k}/${encodeURIComponent(id)}?rev=1">عرض التحديث</a>`}<button class="btn s p" data-mw="rev" data-k="${k}" data-id="${esc(id)}">✓ اعتماد التحديث ونشره</button><button class="btn s" data-mw="norev" data-k="${k}" data-id="${esc(id)}">رفض التحديث</button> <span class="mwst mut"></span></div></div>` : ""}
      ${E.upd && (E.new || []).length && !NE ? `<p class="mut mwupd">${ic("sparkles", 14)} دُعِّمت هذه المادة في ${esc(E.upd)} من: ${E.new.map(b => `«${esc(((typeof B === "function" && B(b)) || {}).title || b)}»`).join("، ")}</p>` : ""}
      ${E.lead ? `<p class="mwlead">${esc(E.lead)}</p>` : ""}
      ${E.fq ? (E.meth === "disc3" ? dqView(E, sup, ((I || {}).disc || {})[k]) : fqView(E, sup, where, num)) : (E.s || []).map(s => `<section data-mwl="${lvOf(s.h, s.p)}"><h3>${esc(s.h)}</h3>${s.p.map(p => `<p>${p.ty === "نقل" ? "«" + esc(p.t) + "»" : esc(p.t)}${sup(p.c)}${p.ty && p.ty !== "تحرير" ? tyB(p.ty) : ""}</p>`).join("")}</section>`).join("")}
      ${lvNote(E)}
      ${(E.q || []).length ? `<section data-mwl="m"><h3>نصوص مختارة</h3>${E.q.map(q => `<blockquote class="mwq">«${esc(q.t)}» <small>— ${where(E.src[q.c])} <a href="#/book/${esc(E.src[q.c].b)}/${E.src[q.c].p}?h=${encodeURIComponent(q.t.slice(0, 40))}">موضعه</a></small></blockquote>`).join("")}</section>` : ""}
      ${E.fq ? fqRefs(E, where, num) : `<section class="mwsrc"><h3>المصادر</h3><ol>${tags.map(g => `<li id="mwsrc-${num[g]}"><span class="tag">${srcTag(E.src[g])}</span> <a href="#/book/${esc(E.src[g].b)}/${E.src[g].p}">${where(E.src[g])}</a></li>`).join("")}</ol></section>`}
      ${k === "tafsir" ? '<div id="mwrh"></div>' : ""}${E.okBy === "auto" && E.chg ? `<p class="mut">حُدِّثت المادة في ${esc(E.okAt || "")} (${esc(E.chg.why || "")})${(E.chg.add || []).length ? "، ومنه: " + E.chg.add.slice(0, 3).map(t => esc(typeof t === "string" ? t : t.t || "")).join("، ") : ""}.</p>` : ""}${linksHtml(LK)}${nvHtml(E)}${histHtml(E)}
      <details class="mwmapd"><summary>${ic("network", 16)} خريطة الباب وموضع المسألة فيه</summary>${mapHtml(k, t.b[m.bi], id)}</details>
      ${seeL.length ? `<p><b>مسائل ذات صلة:</b> ${seeL.map(y => `<a class="chip" href="#/mawsua/${k}/${y.id}">${esc(y.t)}</a>`).join(" ")}</p>` : ""}
      <div class="row"><button class="btn s" data-mw="copy">نسخ المادة بالعزو</button>${adm() && !(E.ok || m.ok) ? `<button class="btn s p" data-mw="ok" data-k="${k}" data-id="${esc(id)}">✓ اعتماد المادة ونشرها</button>` : ""}${adm() ? `<button class="btn s" data-mw="redo" data-k="${k}" data-id="${esc(id)}">إعادة التحرير</button><button class="btn s" data-mw="edit">✎ تعديل يدوي</button>` : ""} <span class="mwst mut"></span></div>
      ${adm() ? `<div class="mwedit card" hidden><p class="mut">تعديل المادة (JSON): lead التمهيد، s الأقسام وفقراتها (t النص، c رموز المصادر)، q النصوص المختارة، src المصادر. المادة المعدلة يدويًّا لا يغيرها التحرير التلقائي، بل يقترح تحديثها بجوارها.</p><textarea rows="18" dir="rtl" style="width:100%;font-family:monospace">${esc(JSON.stringify(E, null, 1))}</textarea><div class="row"><button class="btn s p" data-mw="esave" data-k="${k}" data-id="${esc(id)}">حفظ ونشر</button> <span class="mwst mut"></span></div></div>` : ""}
      <nav class="mwnav">${prev ? `<a href="#/mawsua/${k}/${prev.id}">→ ${esc(prev.t)}</a>` : "<span></span>"}${next ? `<a href="#/mawsua/${k}/${next.id}">${esc(next.t)} ←</a>` : ""}</nav></article>`);
    window.__mwE = E; window.__mwNE = NE; toc();
    // الطلائع مادتها للصغار أصلًا فلا مستويات لها؛ والمسودة والتحديث المقترح يُعرضان كاملين للمراجعة
    const AR = document.querySelector(".mwart"); if (AR && k !== "talaea") lvInit(AR, showNew || !(E.ok || m.ok) ? "a" : LVN[q.lv] ? q.lv : lvGet());
    if (k === "tafsir") MODS.one("rihla.js").then(() => MODS.one("mushaf.js")).then(() => RIHLA.mawsua(id)).then(h => { const el = document.getElementById("mwrh"); if (el && h) el.innerHTML = h; }).catch(() => {});
  }
  // محتويات المادة (روابط قفز إلى أقسامها) وزر نسخ الرابط: للمواد الطويلة فقط (٤ أقسام فأكثر)
  function toc() {
    const A = document.querySelector(".mwart"); if (!A) return; const H = [...A.querySelectorAll("h3")].filter(h => !h.closest(".mwedit"));
    const row = A.querySelector(".row:last-of-type"); if (row && !row.querySelector('[data-mw="link"]')) row.insertAdjacentHTML("afterbegin", '<button class="btn s" data-mw="link">نسخ الرابط</button> ');
    if (H.length < 4 || A.querySelector(".mwtoc")) return; H.forEach((h, n) => h.id = "mws-" + n);
    const tgt = A.querySelector(".mwlead") || A.querySelector("h2");
    tgt.insertAdjacentHTML("afterend", `<details class="mwtoc"><summary>محتويات المادة</summary><ol>${H.map((h, n) => `<li><a href="#" data-mw="jump" data-n="${n}">${esc(h.textContent)}</a></li>`).join("")}</ol></details>`);
  }
  // تنبيه المبتدئ إلى أن وراء الخلاصة خلافًا أو تفصيلًا، فلا يظنها كل ما في المسألة
  const lvNote = E => `<p class="note mwlvn">${((E.fq || {}).aqwal || []).length > 1 ? "هذه خلاصة المسألة، وفيها أقوال لأهل العلم بأدلتها" : "هذه خلاصة المسألة، وللتفصيل والأدلة"} — <button type="button" class="linkbtn" data-mw="lvup">اعرض المزيد</button></p>`;
  // ---------- عرض المسألة الفقهية بالهيكل التسعي (E.fq) ----------
  const FQN = [0]; // ترقيم أقسام المسألة متتابعًا بحسب ما وُجد منها
  // أول اختيار صريح لمشايخ الدعوة يظهر للمبتدئ، إلا إذا اختلف النقل عنهم فيظهر الكل من المتوسط
  const dwB = F => F.dawah_diff ? -1 : (F.dawah || []).findIndex(x => x.kind === "صريح");
  function fqView(E, sup, where, num) {
    FQN[0] = 0;
    const F = E.fq, AQ = F.aqwal || [], n0 = FQN, H = (t, body, lv) => body ? `<section class="mwfq" data-mwl="${lv || "m"}"><h3><span class="mwn">${toAr(++n0[0])}</span> ${esc(t)}</h3>${body}</section>` : "";
    const P = ps => (ps || []).map(p => `<p>${p.ty === "نقل" ? "«" + esc(p.t) + "»" : esc(p.t)}${sup(p.c)}${tyB(p.ty)}</p>`).join("");
    const vB = x => `<span class="mwv" data-v="${x.v}" title="${esc(VL[x.v] || "")}">${x.v === 2 ? "✓✓" : x.v === 1 ? "✓" : "⚠"}</span>`;
    const md = x => `<span class="chip mwmd">${MDH[x.m] || x.m}: ${esc(x.lvl)} ${vB(x)}${sup(x.c)}</span>`;
    // جدول المذاهب: لكل مذهب ما نُسب إليه من الأقوال بدرجته وثبوته
    const rows = ["ha", "ma", "sh", "hb"].map(m => { const L = AQ.filter(a => a.mdh.some(x => x.m === m)); return `<tr><th>${MDH[m]}</th><td>${L.length ? L.map(a => { const x = a.mdh.find(y => y.m === m); return `${esc(a.n)} <small class="mut">(${esc(x.lvl)})</small> ${vB(x)}${sup(x.c)}`; }).join("<br>") : '<span class="mut">لم يرد في المصادر المعزو إليها</span>'}</td></tr>`; }).join("");
    const aqH = AQ.length ? `<div data-mwl="a"><div class="tblw"><table class="mwmdt"><thead><tr><th>المذهب</th><th>القول ودرجته وثبوت نسبته</th></tr></thead><tbody>${rows}</tbody></table></div>
      <p class="mut mwleg">${vB({ v: 2 })} ${VL[2]} • ${vB({ v: 1 })} ${VL[1]} • ${vB({ v: 0 })} ${VL[0]}</p></div>
      ${AQ.map(a => `<div class="mwqawl"><h4>${esc(a.n)}</h4><p>${esc(a.t)}${sup(a.c)}</p>${a.mdh.length ? `<p class="mwchips" data-mwl="a">${a.mdh.map(md).join(" ")}</p>` : ""}${a.by.length ? `<p class="mwchips">${a.by.map(x => `<span class="chip mwby">${esc(x.kind)}: ${esc(x.who)}${sup(x.c)}</span>`).join(" ")}</p>` : ""}</div>`).join("")}
      ${(F.dakhil || []).length ? `<div data-mwl="a"><h4>الخلاف داخل المذهب</h4>${F.dakhil.map(x => `<p>${x.m ? `<b>${MDH[x.m] || ""}:</b> ` : ""}${esc(x.t)}${sup(x.c)}</p>`).join("")}</div>` : ""}` : "";
    const adlH = AQ.filter(a => a.adl.length).map(a => `<h4>أدلة ${esc(a.n)}</h4><ol class="mwadl">${a.adl.map(d => `<li><span class="tag">${esc(d.ty)}</span> ${esc(d.t)}${d.takh ? ` <small class="mut">(${esc(d.takh)})</small>` : ""}${sup(d.c)}${d.nf ? ' <small class="mwwarn" title="لم يُعثر على لفظه في الموضع المعزو إليه">— بالمعنى</small>' : ""}</li>`).join("")}</ol>`).join("");
    const wjH = AQ.filter(a => a.wajh.length || a.mun.length).map(a => `<h4>${esc(a.n)}</h4>${a.wajh.length ? `<p class="mut">وجه الاستدلال:</p>${P(a.wajh)}` : ""}${a.mun.length ? `<p class="mut">المناقشة والجواب:</p>${P(a.mun)}` : ""}`).join("");
    const tjH = (F.tarjih || []).map(x => `<div class="mwtj"><p><b>${esc(x.who)}:</b> ${esc(x.t)}${sup(x.c)}</p><blockquote class="mwq">«${esc(x.nass)}»</blockquote></div>`).join("");
    const dwH = (F.dawah || []).map((x, i) => `<div class="mwdw" data-k="${esc(x.kind)}" data-mwl="${i === dwB(F) ? "b" : "m"}"><p><b>«${esc(x.src || (E.src[(x.c || [])[0]] || {}).t || "")}»</b> <span class="tag">${DKD[x.kind] || ""}</span>${x.d ? ` <small class="mut">${esc(x.d)}</small>` : ""}${x.u ? ` <a class="mut" href="${esc(x.u)}" target="_blank" rel="noopener">صوت السلف ↗</a>` : ""}</p><p>${esc(x.t)}${sup(x.c)}</p>${x.nass ? `<blockquote class="mwq">«${esc(x.nass)}»</blockquote>` : ""}</div>`).join("")
      + (F.dawah_diff ? `<p class="note">${ic("history", 16)} ${esc(F.dawah_diff.t)}${sup(F.dawah_diff.c)}</p>` : "");
    // الإجماع: مضمونه، وحاله (ثابت بنقل فقيهين فأكثر، أو نقله واحد، أو حُكي فيه خلاف)، وكل ناقل بصيغته ونصه وموضعه
    const IJS = { "ثابت": "إجماع ثابت: نقله أكثر من فقيه", "نقله واحد": "حكاه ناقل واحد — لم يثبت بعد", "حُكي فيه خلاف": "حُكي فيه خلاف أو تُعقِّب" };
    const ijH = (F.ijma || []).map(x => `<div class="mwij" data-st="${esc(x.st)}"><p><b>${esc(x.t)}</b> <span class="tag">${esc(IJS[x.st] || x.st)}</span></p><ul>${x.naql.map(q => `<li><b>${esc(q.who)}</b>${q.f ? ` <small class="mut">(${esc(q.f)})</small>` : ""}: «${esc(q.nass)}»${sup(q.c)}</li>`).join("")}</ul>${x.khilaf ? `<p class="mwwarn">${esc(x.khilaf.t)}${sup(x.khilaf.c)}</p>` : ""}</div>`).join("");
    return H("تصوير المسألة وتحرير محل النزاع", P(F.tasw)) + H("حكم المسألة إجمالًا", P(F.hukm), "b") + H("الإجماع", ijH) + H("أقوال الفقهاء", aqH) + H("الأدلة", adlH)
      + H("وجه الاستدلال والمناقشة", wjH, "a") + H("سبب الخلاف", P(F.sabab), "a") + H("الترجيح", tjH) + H("اختيارات مشايخ الدعوة السلفية", dwH, dwB(F) < 0 ? "m" : "b")
      + (F.extra || []).map(x => `<section class="mwfq" data-mwl="${lvOf(x.h, x.p)}"><h3>${esc(x.h)}</h3>${P(x.p)}</section>`).join("") + (F.jm ? `<p class="note mwwarn">${esc(F.jm)}</p>` : "");
  }
  // عرض مادة سائر الموسوعات بالمنهج الموسع (meth=disc3): أقسام الفن، ثم الأقوال وأدلتها ومناقشتها، والترجيح، واختيارات مشايخ الدعوة
  function dqView(E, sup, P) {
    FQN[0] = 0; const F = E.fq, AQ = F.aqwal || [], H = (t, body, lv) => body ? `<section class="mwfq" data-mwl="${lv || "m"}"><h3><span class="mwn">${toAr(++FQN[0])}</span> ${esc(t)}</h3>${body}</section>` : "";
    const Pp = ps => (ps || []).map(p => `<p>${p.ty === "نقل" ? "«" + esc(p.t) + "»" : esc(p.t)}${sup(p.c)}${tyB(p.ty)}</p>`).join("");
    const X = F.extra || [], aqH = AQ.length ? AQ.map(a => `<div class="mwqawl"><h4>${esc(a.n)}</h4><p>${esc(a.t)}${sup(a.c)}</p>${a.by.length ? `<p class="mwchips">${a.by.map(x => `<span class="chip mwby">${esc(x.kind)}: ${esc(x.who)}${sup(x.c)}</span>`).join(" ")}</p>` : ""}
      ${a.adl.length ? `<p class="mut">الأدلة والشواهد:</p><ol class="mwadl">${a.adl.map(d => `<li><span class="tag">${esc(d.ty)}</span> ${esc(d.t)}${d.takh ? ` <small class="mut">(${esc(d.takh)})</small>` : ""}${sup(d.c)}${d.nf ? ' <small class="mwwarn">— بالمعنى</small>' : ""}</li>`).join("")}</ol>` : ""}
      ${a.wajh.length || a.mun.length ? `<div data-mwl="a">${a.wajh.length ? `<p class="mut">وجه الاستدلال:</p>${Pp(a.wajh)}` : ""}${a.mun.length ? `<p class="mut">المناقشة والرد:</p>${Pp(a.mun)}` : ""}</div>` : ""}</div>`).join("") : "";
    const tjH = (F.tarjih || []).map(x => `<div class="mwtj"><p><b>${esc(x.who)}:</b> ${esc(x.t)}${sup(x.c)}</p><blockquote class="mwq">«${esc(x.nass)}»</blockquote></div>`).join("");
    const dwH = (F.dawah || []).map((x, i) => `<div class="mwdw" data-k="${esc(x.kind)}" data-mwl="${i === dwB(F) ? "b" : "m"}"><p><b>«${esc(x.src || (E.src[(x.c || [])[0]] || {}).t || "")}»</b> <span class="tag">${DKD[x.kind] || ""}</span>${x.d ? ` <small class="mut">${esc(x.d)}</small>` : ""}${x.u ? ` <a class="mut" href="${esc(x.u)}" target="_blank" rel="noopener">صوت السلف ↗</a>` : ""}</p><p>${esc(x.t)}${sup(x.c)}</p>${x.nass ? `<blockquote class="mwq">«${esc(x.nass)}»</blockquote>` : ""}</div>`).join("")
      + (F.dawah_diff ? `<p class="note">${ic("history", 16)} ${esc(F.dawah_diff.t)}${sup(F.dawah_diff.c)}</p>` : "");
    return X.slice(0, 2).map(x => H(x.h, Pp(x.p), lvOf(x.h, x.p))).join("") + H((P && P.aq) || "الأقوال وأدلتها ومناقشتها", aqH) + X.slice(2).map(x => H(x.h, Pp(x.p), lvOf(x.h, x.p))).join("")
      + H("الترجيح", tjH) + H("تقريرات مشايخ الدعوة السلفية واختياراتهم", dwH, dwB(F) < 0 ? "m" : "b");
  }
  // المراجع مجموعة بالمسارات، ثم «للتوسع»: مواضع أخرى من المسألة في المراجع لم يُنقل منها (E.more)
  function fqRefs(E, where, num) {
    const tags = Object.keys(E.src || {}), grp = ["dawah", "madh", "muq", "sharh", "asl", "tahqiq", "sanad"], li = g => `<li id="mwsrc-${num[g]}" value="${num[g]}"><span class="tag">${srcTag(E.src[g])}</span>${E.src[g].r && ROLE[E.src[g].r] ? ` <small class="mut">${ROLE[E.src[g].r]}</small>` : ""} <a href="#/book/${esc(E.src[g].b)}/${E.src[g].p}">${where(E.src[g])}</a>${E.src[g].u ? ` <a class="mut" href="${esc(E.src[g].u)}" target="_blank" rel="noopener">↗</a>` : ""}</li>`;
    const by = tr => tags.filter(g => (E.src[g].tr || (E.src[g].k === "d" ? "dawah" : E.meth === "disc3" ? "asl" : "muq")) === tr);
    const more = E.more || [];
    return `<section class="mwsrc mwfq"><h3><span class="mwn">${toAr(FQN[0] + 1)}</span> المراجع والتوسعات</h3>${grp.map(tr => by(tr).length ? `<h4>${TRK[tr]}</h4><ol>${by(tr).map(li).join("")}</ol>` : "").join("")}
      ${more.length ? `<details data-mwl="a"><summary>للتوسع: مواضع أخرى للمسألة في المراجع (${toAr(more.length)})</summary><ul class="mwlist">${more.map(x => `<li><span class="tag">${TRK[x.tr] || "مرجع"}${MDH[x.m] ? " — " + MDH[x.m] : ""}</span> <a href="#/book/${esc(x.b)}/${x.p}">«${esc(x.t)}»${x.a ? " — " + esc(x.a) : ""}${x.v ? "، ج " + toAr(x.v) : ""}، ص ${toAr(x.p)}</a></li>`).join("")}</ul></details>` : ""}</section>`;
  }
  const nvHtml = E => { const L = (E.fq && E.fq.nv) || E.nv || []; return L.length ? `<details class="card mwnv" data-mwl="m"><summary>${ic("shield", 16)} ضبط النسبة: ما تعذر التحقق من نسبته (${toAr(L.length)})</summary><ul>${L.map(x => `<li>${esc(x)}</li>`).join("")}</ul></details>` : ""; };
  const histHtml = E => (E.hist || []).length > 1 ? `<details class="mwhist" data-mwl="a"><summary class="mut">التاريخ التحريري (${toAr(E.hist.length)})</summary><ul>${E.hist.map(h => `<li><small>${esc(h.at || "")} — ${esc(h.why || "")}${h.n ? " • " + toAr(h.n) + " مصدرًا" : ""}</small></li>`).join("")}</ul></details>` : "";
  // سجل التغيير في التحديث المقترح: ما أُضيف وما تغير وسببه (للمراجعة قبل الاعتماد)
  function chgHtml(c) {
    if (!c) return ""; const L = (t, a) => (a || []).length ? `<li><b>${t}:</b> ${a.map(esc).join("؛ ")}</li>` : "";
    return `<ul class="mwchg"><li><b>السبب:</b> ${esc(c.why || "")}${c.p ? ` <small class="mut">(الفقرات: ${toAr(c.p[0])} ← ${toAr(c.p[1])})</small>` : ""}</li>${L("مصادر أُضيفت", c.add)}${L("أقسام أُضيفت", c.secs_add)}${L("مذاهب أُضيفت", c.mdh_add)}${c.dawah_add ? `<li><b>أقوال لمشايخ الدعوة أُضيفت:</b> ${toAr(c.dawah_add)}</li>` : ""}${(c.drop || []).length ? `<li class="mwwarn"><b>مصادر في المنشور لم يُعزَ إليها في التحديث (راجعها قبل الاعتماد):</b> ${c.drop.map(esc).join("؛ ")}</li>` : ""}${L("أقسام لم تعد", c.secs_drop)}${L("تصحيحات مدقق Gemini (طُبقت في التحديث)", c.fix)}${(c.gnote || []).length ? `<li class="mwwarn"><b>ملاحظات مدقق Gemini للمراجعة (لم تُطبق آليًّا):</b> ${c.gnote.map(esc).join("؛ ")}</li>` : ""}</ul>`;
  }
  // بطاقة المرجع المختصرة عند الضغط على رقم العزو؛ والحواشي الكاملة باقية في آخر المادة (طلب المدير، ٢١ نوفمبر)
  function closePop() { const p = document.getElementById("mwpop"); if (p) p.remove(); }
  function fnPop(el) {
    const E = window.__mwE; if (!E) return; const n = +el.dataset.n, g = Object.keys(E.src || {})[n - 1], s = g && E.src[g]; if (!s) return;
    const was = document.getElementById("mwpop"); closePop(); if (was && was.dataset.n == n && was.dataset.at === el.dataset.at) return;
    const bk = (typeof B === "function" && B(s.b)) || null, qt = (E.q || []).find(q => q.c === g);
    const p = document.createElement("div"); p.id = "mwpop"; p.className = "mwpop"; p.dataset.n = n; p.setAttribute("role", "dialog"); p.setAttribute("aria-label", "المرجع " + n);
    p.innerHTML = `<button type="button" class="mwpx" aria-label="إغلاق" data-mwpx>×</button><p class="mwpn"><b>${toAr(n)}</b> <span class="tag">${srcTag(s)}</span></p>
      <p class="mwpt"><b>«${esc(s.t)}»</b>${s.a ? `<br><span class="mut">${esc(s.a)}</span>` : ""}<br><span class="mut">${bk && typeof PL === "function" ? esc(PL(bk, s.p - 1) || "ص " + toAr(s.p)) : "ص " + toAr(s.p)}</span></p>
      ${qt ? `<blockquote class="mwq">«${esc(qt.t.length > 220 ? qt.t.slice(0, 220) + "…" : qt.t)}»</blockquote>` : ""}
      <div class="row"><a class="btn s p" href="#/book/${esc(s.b)}/${s.p}${qt ? "?h=" + encodeURIComponent(qt.t.slice(0, 40)) : ""}">افتح الموضع</a><button type="button" class="btn s" data-mw="fnall" data-n="${n}">في الحواشي ↓</button></div>`;
    document.body.appendChild(p);
    const r = el.getBoundingClientRect(), w = Math.min(340, innerWidth - 24); p.style.width = w + "px";
    let left = Math.min(Math.max(12, r.left + r.width / 2 - w / 2), innerWidth - w - 12), top = r.bottom + 8 + scrollY;
    if (r.bottom + p.offsetHeight + 16 > innerHeight && r.top > p.offsetHeight + 16) top = r.top + scrollY - p.offsetHeight - 8;
    p.style.left = left + scrollX + "px"; p.style.top = top + "px";
  }
  document.addEventListener("click", e => { const p = document.getElementById("mwpop"); if (!p) return; if (e.target.closest("[data-mwpx]") || (!p.contains(e.target) && !e.target.closest('[data-mw="fn"]'))) closePop(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape") closePop(); });
  addEventListener("hashchange", closePop);
  function show(q, k, id, l) { q = q || {}; if (!k) return home(q); if (k === "talaea" && !id && typeof TLE !== "undefined") return TLE.show(q); if (id === "test" && typeof MSB !== "undefined") return MSB.show(q, k, l); if (!id) return enc(k, q); return art(k, decodeURIComponent(id), q); }

  document.addEventListener("submit", e => { const f = e.target.closest('[data-form="mwq"]'); if (!f) return; e.preventDefault(); location.hash = "#/mawsua?q=" + encodeURIComponent(f.q.value.trim()); }, true);
  document.addEventListener("click", async e => {
    const el = e.target.closest("[data-mw]"); if (!el) return; const a = el.dataset.mw, k = el.dataset.k, st = el.parentNode.querySelector(".mwst") || { textContent: "" };
    if (a === "fn") { fnPop(el); return; }
    if (a === "lv" || a === "lvup") { const A = el.closest(".mwart"), bs = [...A.querySelectorAll('[data-mw="lv"]')], v = a === "lv" ? el.dataset.v : (bs[1] || {}).dataset.v;
      closePop(); lvSet(A, v); try { localStorage.setItem("mw_lv", v); } catch (x) { }
      if (a === "lvup") { bs[1].focus({ preventScroll: true }); bs[1].scrollIntoView({ block: "center" }); } return; }
    if (a === "jump") { e.preventDefault(); const t = document.getElementById("mws-" + el.dataset.n); if (t) t.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
    if (a === "link") return navigator.clipboard && navigator.clipboard.writeText(location.href).then(() => toast("نُسخ الرابط"));
    if (a === "fnall") { closePop(); const t = document.getElementById("mwsrc-" + el.dataset.n); if (t) { t.scrollIntoView({ behavior: "smooth", block: "center" }); t.classList.add("hl"); setTimeout(() => t.classList.remove("hl"), 1800); } return; }
    if (a === "edit") { const b = document.querySelector(".mwedit"); if (b) { b.hidden = !b.hidden; if (!b.hidden) b.querySelector("textarea").focus(); } return; }
    if (a === "copy") { const E = window.__mwE; if (!E) return; const tg = Object.keys(E.src || {}), n = Object.fromEntries(tg.map((g, i) => [g, i + 1]));
      const txt = `${E.t}\n\n${E.lead || ""}\n\n` + E.s.map(s => s.h + "\n" + s.p.map(p => p.t + " " + p.c.map(c => "[" + n[c] + "]").join("")).join("\n")).join("\n\n") + "\n\nالمصادر:\n" + tg.map(g => `[${n[g]}] ${E.src[g].t}${E.src[g].a ? "، " + E.src[g].a : ""}، ص ${E.src[g].p}`).join("\n") + "\n" + location.href;
      return navigator.clipboard && navigator.clipboard.writeText(txt).then(() => toast("نُسخت المادة بمصادرها")); }
    if (typeof GH === "undefined" || !GH.on) return st.textContent = "فعّل الإدارة المباشرة أولًا";
    if (el.dataset.busy) return; // ضغطة ثانية أثناء التنفيذ كانت تُشغّل المسار مرتين فتتعارض الكتابات وتُفقد النسخة السابقة
    el.dataset.busy = "1"; const wasDis = el.disabled; el.disabled = true; el.setAttribute("aria-busy", "true");
    const btns = [...el.parentNode.querySelectorAll("button[data-mw]")].filter(x => x !== el); btns.forEach(x => x.disabled = true);
    st.textContent = "⏳ جارٍ التنفيذ… قد يستغرق عشر ثوانٍ أو أكثر، لا تضغط مرة أخرى"; st.style && (st.style.fontWeight = "700");
    const tp = R + k + "/_tree.json", each = (o, f) => (o.b || []).forEach(b => b.f.forEach(x => x.m.forEach(f)));
    try {
      if (a === "q" || a === "plan") { await GH.editJSON(R + "_queue.json", o => { o = o || { items: [] }; o.items = (o.items || []).filter(x => x.k !== k || x.do !== a.replace("q", "build")); o.items.push(a === "plan" ? { k, do: "plan", force: 1 } : { k, do: "build", n: +el.dataset.n }); return o; }, "الموسوعات: طابور " + k, true); st.textContent = "✓ أُضيف إلى طابور التحرير؛ يبدأ خلال دقائق"; }
      else if (a === "tok") { await GH.editJSON(tp, o => Object.assign(o, { ok: 1 }), "الموسوعات: اعتماد مخطط " + k); TR[k] = null; st.textContent = "✓ اعتُمد المخطط"; }
      else if (a === "rev" || a === "norev") { const id = el.dataset.id, np = R + k + "/e/" + id + ".new.json";
        if (!(await GH.sha(np))) { st.textContent = "ℹ️ هذا التحديث اعتُمد أو رُفض من قبل؛ حدّث الصفحة لرؤية الحالة."; return; }
        if (a === "rev") { const N = JSON.parse((await GH.get(np)).text), ep = R + k + "/e/" + id + ".json"; let P = null; try { P = JSON.parse((await GH.get(ep)).text); } catch (x) { }
          if (P && JSON.stringify(P) !== JSON.stringify(N)) await GH.editJSON(R + k + "/e/" + id + ".prev.json", () => P, "الموسوعات: حفظ النسخة السابقة قبل اعتماد التحديث"); // التاريخ التحريري: السابق محفوظ
          await GH.editJSON(ep, () => Object.assign(N, { ok: 1, okAt: today() }), "الموسوعات: اعتماد تحديث مادة"); }
        await GH.del(np, "الموسوعات: " + (a === "rev" ? "اعتماد" : "رفض") + " تحديث مقترح");
        await GH.editJSON(tp, o => { each(o, m => { if (m.id === id) { delete m.rev; if (a === "rev") m.v = (window.__mwNE || {}).v || m.v; else m.upr = today(); } }); return o; }, "الموسوعات: تحديث مسألة");
        TR[k] = null; EN[id] = null; st.textContent = a === "rev" ? "✓ نُشر التحديث" : "✓ رُفض التحديث"; }
      else if (a === "esave") { const id = el.dataset.id, ta = el.closest(".mwedit").querySelector("textarea"); let N; try { N = JSON.parse(ta.value); } catch (x) { return st.textContent = "صيغة JSON غير صحيحة: " + x.message; }
        await GH.editJSON(R + k + "/e/" + id + ".json", () => Object.assign(N, { ok: 1, man: 1, manAt: today() }), "الموسوعات: تعديل يدوي لمادة");
        await GH.editJSON(tp, o => { each(o, m => { if (m.id === id) { m.e = 1; m.ok = 1; } }); return o; }, "الموسوعات: تعديل مسألة");
        TR[k] = null; EN[id] = null; st.textContent = "✓ حُفظ التعديل ونُشر"; }
      else if (a === "ok" || a === "redo") { const id = el.dataset.id;
        if (a === "ok") await GH.editJSON(R + k + "/e/" + id + ".json", o => Object.assign(o, { ok: 1, okAt: today() }), "الموسوعات: اعتماد مادة");
        await GH.editJSON(tp, o => { each(o, m => { if (m.id === id) { if (a === "ok") m.ok = 1; else { delete m.skip; if (!m.ok) delete m.e; } } }); return o; }, "الموسوعات: " + (a === "ok" ? "اعتماد" : "إعادة تحرير") + " مسألة");
        if (a === "redo") await GH.editJSON(R + "_queue.json", o => { o = o || { items: [] }; o.items = (o.items || []).concat([{ k, do: "build", n: 1, ids: [id] }]); return o; }, "الموسوعات: إعادة تحرير", true);
        TR[k] = null; EN[id] = null; st.textContent = a === "ok" ? "✓ اعتُمدت ونُشرت" : "✓ أُعيدت إلى طابور التحرير"; }
    } catch (x) { st.textContent = "✗ تعذّر: " + x.message; if (typeof toast === "function") toast("تعذّر التنفيذ: " + x.message); }
    finally { delete el.dataset.busy; el.removeAttribute("aria-busy"); if (!/^✓/.test(st.textContent)) { el.disabled = wasDis; btns.forEach(x => x.disabled = false); } else if (typeof toast === "function") toast(st.textContent); }
  });
  return { show };
})();
