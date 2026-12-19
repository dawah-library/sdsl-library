/* استوديو الموقع — «🎬 إنتاج جديد» (طلب المدير ٥ ديسمبر ٢٠٢٦): معالج إنتاج موحد مربوط بمصادر الموقع.
   الخطوات: نوع الإنتاج ← المصدر من الموقع (كتاب/مقال بصفحاته وفهرسه، كتاب صوتي بنصه المتزامن، بنك القبسات، أو نص يُكتب بعزوه)
   ← الطلب الإبداعي والجمهور والمدة ← المظهر (الأسلوب البصري واللوحة والمقاسات والصوت) ← النشر (القسم والسلسلة والحلقة).
   ثم إما «ابنِ المسودة الآن» (بناء حتمي من نص المصدر حرفيًّا يُفتح في محرر القوالب الحديثة للمعاينة والتصيير)،
   أو «اطلب الإبداع» (موجز بالمادة وعزوها والطلب إلى خط motion-studio.yml؛ تعود مسودة تراجعها الإدارة قبل التصيير).
   لا مسار موازٍ: المحرك motionkit.js، والأوامر data/motion/، والنشر في مكتبة المرئيات والريلز من السجل الموحد data/video/_list.json. */
const VSTU = (() => {
  const nm = s => String(s || "").replace(/[ً-ْٰـ]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").toLowerCase();
  const clean = s => String(s || "").split(/\n?_{5,}/)[0].replace(/^\s*#+[^\n]*$/gm, " ").replace(/[*#]{1,3}/g, "").replace(/<[^>]+>/g, " ").replace(/\[\^?\d+\]|\([\d٠-٩]+\)|@@+|۞/g, "").replace(/\s+/g, " ").trim(); // بلا الحواشي والوسوم
  const sents = s => (clean(s).match(/(?:\[[^\]]*\]|﴿[^﴾]*﴾|«[^»]*»|[^.!؟?؛\[﴿«])+[.!؟?؛]*/g) || []).map(x => x.trim()).filter(x => x.length > 1);
  const words = s => String(s || "").trim().split(/\s+/).filter(Boolean);
  const auth = b => (typeof A === "function" && b ? A(b.authorId).name : "") || "";
  const plab = (b, i) => { let l = String(i); try { if (typeof PL === "function") l = String(PL(b, i - 1) || i); } catch (e) { } l = l.replace(/^\s*ص\s*/, ""); return typeof toAr === "function" ? toAr(l) : l; };
  const short = (t, n) => { t = one(clean(t)).replace(/^[^\u0621-\u064A\w«(]+/, ""); if (t.length <= n) return t; const c = t.slice(0, n); return c.slice(0, Math.max(c.lastIndexOf(" "), n * .6)).trim() + "…"; };
  const cover = b => (typeof COVERS !== "undefined" && b && COVERS.has(b.id)) ? "assets/covers/" + b.id + "." + (typeof COVX !== "undefined" && COVX.has(b.id) ? "webp" : "jpg") : "";
  const one = s => String(s || "").replace(/[\n\r{}]+/g, " ").trim(); // سطر واحد صالح للترميز
  // مقتطف ≤ n كلمة من أول الكلام: جمل كاملة، وإلا فإلى أقرب فاصلة مع علامة الحذف «…» (أمانة النقل: لا يُغيَّر لفظ)
  const excerpt = (txt, n = 40) => { const S = sents(txt); let out = [];
    for (const x of S) { if (words(out.join(" ") + " " + x).length <= n) out.push(x); else break; }
    if (out.length) return out.join(" ");
    const parts = (S[0] || "").split(/(?<=،)\s*/); out = []; for (const x of parts) { if (words(out.join(" ") + " " + x).length <= n) out.push(x); else break; }
    return out.length ? out.join(" ").replace(/[،\s]+$/, "") + "…" : words(S[0] || "").slice(0, n).join(" ") + "…"; };
  // تقسيم نص طويل إلى مقاطع قراءة ≤ n كلمة على حدود الجمل
  const chunks = (txt, n) => { const out = []; let cur = []; sents(txt).flatMap(x => words(x).length > n ? x.split(/(?<=،)\s*/) : [x]).forEach(x => { if (cur.length && words(cur.join(" ") + " " + x).length > n) { out.push(cur.join(" ")); cur = []; } cur.push(x); }); if (cur.length) out.push(cur.join(" ")); return out; };

  // أنواع الإنتاج: المصدر المطلوب، الأسلوب واللوحة والمقاس الافتراضية، والقسم في مكتبة المرئيات
  const TYPES = [
    { k: "faida", i: "💡", n: "قبس وفائدة", d: "نص موثق من كتاب أو من بنك القبسات بعزوه، بخطاف وختام.", src: ["bank", "book"], skin: "modern", style: "zumurrud", asp: "9:16", sec: "qabasat" },
    { k: "ayah", i: "📖", n: "آية وتأمل", d: "الآية تُعرض بالرسم ولا تُتلى، وتأملات من التفسير.", src: ["ayah"], skin: "cinema", style: "layli", asp: "9:16", sec: "durus" },
    { k: "hadith", i: "📜", n: "حديث وفوائده", d: "نص الحديث بتخريجه ثم فوائده نقاطًا.", src: ["hadith"], skin: "turath", style: "ramli", asp: "9:16", sec: "durus" },
    { k: "intro", i: "📕", n: "تعريف بكتاب", d: "غلاف ثلاثي الأبعاد، ماذا في الكتاب من فهرسه، واقتباس منه، ودعوة لقراءته.", src: ["book"], skin: "cinema", style: "layli", asp: "9:16", sec: "tarif" },
    { k: "review", i: "🧭", n: "مراجعة كتاب واختبار", d: "أرقام الكتاب وأبوابه واقتباس، ثم سؤال تفاعلي للمشاهد.", src: ["book"], skin: "editorial", style: "azraq", asp: "9:16", sec: "tarif" },
    { k: "audio", i: "🎧", n: "كتاب صوتي إلى مرئي", d: "صفحات الكتاب الصوتي بصوته الأصلي ونصه المتزامن يُظلَّل جملةً جملة.", src: ["audio"], skin: "turath", style: "ramli", asp: "16:9", sec: "shuruh" },
    { k: "read", i: "📄", n: "كتاب نصي إلى مرئي", d: "قراءة صفحات مختارة من كتاب أو مقال بصوت الراوي مع تظليل الجمل.", src: ["book"], skin: "editorial", style: "ramli", asp: "16:9", sec: "durus" },
    { k: "topic", i: "🗂", n: "موضوع من كتاب", d: "باب أو فصل من الفهرس: خطاف وعنوان واقتباس وقراءة؛ أو اطلب الإبداع ليُلخَّص من نصه.", src: ["book"], skin: "modern", style: "fayruzi", asp: "9:16", sec: "durus" },
    { k: "service", i: "📣", n: "إعلان خدمة في الموقع", d: "محادثة وإشعار ومزايا ودعوة، لخدمة أو قسم من أقسام الموقع.", src: ["service"], skin: "modern", style: "azraq", asp: "9:16", sec: "muna" },
    { k: "tala", i: "🌱", n: "للطلائع", d: "جمل قصيرة وأسئلة ونقاط مرقمة بألوان مرحة، بلا شخصيات مصورة.", src: ["free"], skin: "modern", style: "talaea", asp: "9:16", sec: "cartoon" }];
  const VOICES = ctx => ctx.voices || [["gemini:Iapetus", "Iapetus"], ["gemini:Sadaltager", "Sadaltager"], ["gemini:Despina", "Despina"], ["none", "بلا راوٍ"]]; /* المصدر videos.js (المالك 62769276) */
  const opt = (a, sel) => a.map(([v, n]) => `<option value="${esc(v)}"${v === sel ? " selected" : ""}>${esc(n)}</option>`).join("");

  // ———— البناة الحتميون: ينقلون نص المصدر حرفيًّا، ويكتبون الربط والخطاف من الطلب أو من بيانات الكتاب ————
  const hookOf = (st, def) => one(st.hook || "").slice(0, 60) || def;
  const ctaOf = st => `@دعوة ${st.b ? "اقرأ الكتاب كاملًا" : "تابعنا للمزيد"}\n> ${st.b ? "الكتاب كاملًا في مكتبة الدعوة، بصفحاته ونسخته المصورة." : "المزيد من الفوائد في مكتبة الدعوة."}\n! dawahlibrary.org${st.b ? "/#/book/" + st.b.id : ""}`;
  const srcLine = (st, p) => [auth(st.b), "«" + (st.b ? st.b.title : "") + "»", p ? "ص " + plab(st.b, p) : ""].filter(x => x && x !== "«»").join("، ");
  const pagesTxt = st => { const r = []; for (let p = st.p1; p <= st.p2; p++) r.push([p, clean((st.bk.pages || [])[p - 1])]); return r.filter(x => x[1]); };
  const tocIn = st => (st.bk && st.bk.toc || []).filter(t => !t.l || t.l === 1);
  // فروع الباب المختار من الفهرس (المستوى الذي تحته مباشرة) لمشهد @خريطة — عناوين الفهرس بلفظها
  const subsOf = st => { const toc = st.bk && st.bk.toc || [], i = st.tocI, x = toc[i]; if (!x) return []; const L = x.l || 1, out = [];
    for (const y of toc.slice(i + 1)) { if ((y.l || 1) <= L) break; if ((y.l || 1) === L + 1) out.push(y); } return out; };
  const mapScene = (h, items, say, sub) => items.length >= 3 ? `@خريطة ${one(h).slice(0, 26)}\n> ${one(say)}\n${items.slice(0, 6).map(t => "- " + short(t.t || t, 26)).join("\n")}${sub ? "\n! " + one(sub) : ""}` : "";
  const BLD = {
    faida(st) {
      const q = st.quote; if (!q || !q.text) return null;
      return [`@خطاف ${hookOf(st, "فائدة من «" + q.book + "»")} {داكن}`, `> ${one(q.say || ("فائدة نفيسة من كتاب " + q.book))}`,
        `@اقتباس قال ${q.who}`, `> قال ${q.who} في ${q.book}:`, `- «${one(q.text)}»`, `! ${q.attr}`,
        q.note ? `@نقاط الفائدة\n> ${one(q.note)}` : "", ctaOf(st)].filter(Boolean).join("\n\n");
    },
    ayah(st) { const a = st.ayah; if (!a.text || !a.ref) return null; const pts = (st.lines || []).slice(0, 4);
      return [`@خطاف ${hookOf(st, "آية تستوقفك")} {داكن}`, `> تأمّل هذه الآية من كتاب الله.`, `@آية ${a.title || ""}`, `> قال الله تعالى:`, `- ${one(a.text)}`, `! [${one(a.ref)}]`,
        pts.length ? `@نقاط وقفات\n${pts.map(x => "- " + one(x)).join("\n")}\n> ${pts.map(one).join(". ")}` : "", a.tafsir ? `@اقتباس من التفسير\n> ${one("قال " + (a.tfWho || "المفسر") + ":")}\n- «${one(a.tafsir)}»\n! ${one(a.tfSrc || a.tfWho || "")}` : "", ctaOf(st)].filter(Boolean).join("\n\n");
    },
    hadith(st) { const h = st.hadith; if (!h.text || !h.takhrij) return null; const pts = (st.lines || []).slice(0, 5);
      return [`@خطاف ${hookOf(st, "حديث جامع")} {داكن}`, `> حديث نبوي عظيم، تأمّل فوائده.`, `@اقتباس قال رسول الله ﷺ`, `> قال رسول الله صلى الله عليه وسلم:`, `- «${one(h.text)}»`, `! ${one(h.takhrij)}`,
        pts.length ? `@نقاط من فوائد الحديث\n${pts.map(x => "- " + one(x)).join("\n")}\n> من فوائد الحديث: ${pts.map(one).join("، ")}.` : "", `@دعوة شاركه غيرك\n> الدال على الخير كفاعله.\n! dawahlibrary.org`].filter(Boolean).join("\n\n");
    },
    intro(st) { const b = st.b; if (!b) return null; const toc = tocIn(st).slice(0, 5), pg = pagesTxt(st)[0], ex = pg ? excerpt(pg[1]) : "";
      return [`@خطاف ${hookOf(st, "كتاب يستحق أن تقرأه")} {داكن}`, `> ${one("تعرّف على كتاب " + b.title + " لمؤلفه " + auth(b) + ".")}`,
        `@كتاب ${one(b.title)}`, `! ${one(auth(b))}`, cover(b) ? `= ${cover(b)}` : "", b.n ? `- ${b.n} صفحة` : "", st.topic ? `- ${one(st.topic)}` : "",
        toc.length ? `@قائمة ماذا في الكتاب؟\n> ${one("من أبرز موضوعاته: " + toc.slice(0, 3).map(t => short(t.t, 40)).join("، ") + ".")}\n${toc.map(t => "- " + short(t.t, 34)).join("\n")}` : "",
        ex ? `@اقتباس من الكتاب\n> ${one("قال " + auth(b) + ":")}\n- «${one(ex)}»\n! ${srcLine(st, pg[0])}` : "", ctaOf(st)].filter(Boolean).join("\n");
    },
    review(st) { const b = st.b; if (!b) return null; const toc = tocIn(st), pg = pagesTxt(st)[0], ex = pg ? excerpt(pg[1]) : "";
      const tn = typeof T === "function" && b.topicId ? T(b.topicId).name : "", others = (typeof lib !== "undefined" ? lib.topics : []).map(t => t.name).filter(n => n && n !== tn && n !== "—").sort(() => .5 - Math.random()).slice(0, 2);
      return [`@خطاف ${hookOf(st, "هل قرأت هذا الكتاب؟")} {داكن}`, `> ${one("مراجعة سريعة لكتاب " + b.title + ".")}`,
        `@كتاب ${one(b.title)}`, `! ${one(auth(b))}`, cover(b) ? `= ${cover(b)}` : "",
        b.n ? `\n@عداد صفحات الكتاب\n= ${b.n}\n! صفحة${toc.length ? " في " + toc.length + " بابًا وفصلًا" : ""}` : "",
        toc.length >= 3 ? "\n" + mapScene("أبواب الكتاب", toc, "من أبوابه: " + toc.slice(0, 3).map(t => short(t.t, 30)).join("، ") + ".", short(b.title, 40)) : toc.length ? `\n@قائمة أبوابه\n${toc.slice(0, 5).map(t => "- " + short(t.t, 34)).join("\n")}` : "",
        ex ? `\n@اقتباس من الكتاب\n> ${one("ومن كلامه فيه:")}\n- «${one(ex)}»\n! ${srcLine(st, pg[0])}` : "",
        tn && others.length === 2 ? `\n@سؤال في أي باب يقع هذا الكتاب؟\n> ${one("اختبر نفسك: في أي باب يقع كتاب " + b.title + "؟")}\n${[["✓ " + tn], ["" + others[0]], ["" + others[1]]].sort(() => .5 - Math.random()).map(x => "- " + one(x[0])).join("\n")}` : "",
        "\n" + ctaOf(st)].filter(Boolean).join("\n");
    },
    audio(st) { const b = st.b, m = st.man; if (!b || !m) return null; const out = [`@خطاف ${hookOf(st, "استمع وتابع النص")} {داكن}`, `> ${one("من كتاب " + b.title + " مسموعًا، والنص يتظلل مع الصوت.")}`, "", `@كتاب ${one(b.title)}`, `! ${one(auth(b))}`, cover(b) ? `= ${cover(b)}` : "", `- كتاب مسموع`];
      for (let p = st.p1; p <= st.p2; p++) { const pg = m.pages && m.pages[String(p)]; if (!pg || !pg.d) continue; out.push("", `@صفحة ${one(b.title).slice(0, 30)} {${Math.ceil(pg.d + .8)}}`, `~ صوت ${b.id} ${p}`, `! ص ${plab(b, p)}`); }
      out.push("", ctaOf(st).replace("اقرأ الكتاب كاملًا", "استمع للكتاب كاملًا")); return out.filter(x => x !== "").join("\n").replace(/\n@/g, "\n\n@");
    },
    read(st) { const b = st.b; if (!b) return null; const pg = pagesTxt(st); if (!pg.length) return null;
      const out = [`@خطاف ${hookOf(st, "اقرأ معنا من «" + short(b.title, 30) + "»")} {داكن}`, `> ${one(st.tocT ? "من باب " + short(st.tocT, 40) + "." : "صفحات مختارة من الكتاب، والنص يتظلل مع القراءة.")}`, "", `@كتاب ${one(b.title)}`, `> ${one("من كتاب " + b.title + " لمؤلفه " + auth(b) + ".")}`, `! ${one(auth(b))}`, cover(b) ? `= ${cover(b)}` : ""];
      pg.forEach(([p, t]) => chunks(t, 85).forEach(c => out.push("", `@صفحة ${one(b.title).slice(0, 30)}`, `> ${one(c)}`, `! ص ${plab(b, p)}`)));
      out.push("", ctaOf(st)); return out.filter(x => x !== "").join("\n").replace(/\n@/g, "\n\n@");
    },
    topic(st) { const b = st.b; if (!b) return null; const pg = pagesTxt(st); if (!pg.length) return null; const t = st.tocT || "";
      const s0 = sents(pg[0][1]), ex = excerpt(pg[0][1], 35), rd = chunks(pg.map(x => x[1]).join(" "), 80)[0] || "";
      return [`@خطاف ${hookOf(st, t ? "ماذا تعرف عن " + t + "؟" : "مسألة من كتاب " + b.title)} {داكن}`, `> ${one(t ? "في كتاب " + b.title + " فصل عن " + t + "." : "من كتاب " + b.title + ".")}`,
        t ? `@عنوان ${one(t).slice(0, 30)}` : "", t ? mapScene(t, subsOf(st), "يتناول هذا الباب: " + subsOf(st).slice(0, 3).map(x => short(x.t, 30)).join("، ") + ".", short(b.title, 40)) : "", ex ? `@اقتباس قال ${one(auth(b))}\n> ${one("قال " + auth(b) + ":")}\n- «${one(ex)}»\n! ${srcLine(st, pg[0][0])}` : "",
        rd && rd !== ex ? `@صفحة ${one(t || b.title).slice(0, 30)}\n> ${one(rd)}\n! ص ${plab(b, pg[0][0])}` : "", ctaOf(st)].filter(Boolean).join("\n\n");
    },
    service(st) { const s = st.svc; if (!s.name) return null; const f = (st.lines || []).slice(0, 4);
      return [`@خطاف ${hookOf(st, "جديد في مكتبة الدعوة")} {داكن}`, `> ${one("خدمة جديدة في الموقع: " + s.name + ".")}`,
        `@محادثة اطلبها بكلمة`, `- ${one(s.ask || "أريد " + s.name)}`, `- ${one(s.ans || "تفضل، هذه " + s.name + ".")}`, `@جوال وصلك إشعار`, `! ${one(s.name)}`, `= ${one(s.name).split(" ")[0]}`,
        f.length ? `@نقاط مزاياها\n${f.map(x => "- " + one(x)).join("\n")}\n> ${f.map(one).join("، ")}.` : "", `@دعوة جرّبها الآن\n! ${one(s.link || "dawahlibrary.org")}`].filter(Boolean).join("\n");
    },
    tala(st) { const pts = (st.lines || []).slice(0, 5); if (!st.hook && !pts.length) return null;
      return [`@خطاف ${hookOf(st, "هل تعرف؟")} {لوني}`, `> ${one(st.hook || "تعال نتعلم معًا.")}`, pts.length ? `@نقاط تعلمنا اليوم\n${pts.map(x => "- " + one(x)).join("\n")}\n> ${pts.map(one).join("، ")}.` : "", `@سؤال ما أكثر شيء أعجبك؟\n- أجب في نفسك ثم شاركه أهلك`, `@دعوة شاركها أصدقاءك\n! dawahlibrary.org/#/talaea`].filter(Boolean).join("\n\n");
    }
  };

  // المادة المصدر للموجز الإبداعي: النص حرفيًّا مع عزو كل صفحة
  const material = st => {
    if (st.type === "audio" || ["intro", "review", "read", "topic"].includes(st.type) || (st.type === "faida" && st.b && !st.quote)) {
      const L = (st.type === "audio" && st.man) ? Array.from({ length: st.p2 - st.p1 + 1 }, (_, i) => st.p1 + i).map(p => { const pg = st.man.pages[String(p)]; return pg ? [p, (pg.s || []).map(x => x[1]).join(" ")] : null; }).filter(Boolean) : (st.bk ? pagesTxt(st) : []);
      return L.map(([p, t]) => `[${srcLine(st, p)}]\n${t}`).join("\n\n").slice(0, 24000);
    }
    if (st.quote) return `«${st.quote.text}» — ${st.quote.attr}`;
    if (st.type === "ayah") return `${st.ayah.text} [${st.ayah.ref}]` + (st.ayah.tafsir ? `\nالتفسير: «${st.ayah.tafsir}» — ${st.ayah.tfSrc || ""}` : "");
    if (st.type === "hadith") return `«${st.hadith.text}» — ${st.hadith.takhrij}\nفوائد: ${(st.lines || []).join("؛ ")}`;
    if (st.type === "service") return `الخدمة: ${st.svc.name}\nالرابط: ${st.svc.link}\nالمزايا: ${(st.lines || []).join("؛ ")}`;
    return (st.lines || []).join("\n");
  };

  async function view(el, ctx) {
    const st = { type: "faida", p1: 1, p2: 1, lines: [], ayah: {}, hadith: {}, svc: {} };
    const qb = ((await ctx.qbank()) || {}).items || [];
    const AUL = await ctx.getj("data/audio/_list.json", {});
    const SK = (typeof MOTION !== "undefined" && MOTION.SKINS) || {}, STY = (typeof MOTION !== "undefined" && MOTION.STYLES) || {};
    el.innerHTML = `<style>.vstypes{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}.vstypes button{text-align:start;padding:10px;border-radius:12px;border:2px solid var(--ln,#e5e0d5);background:var(--cd,#fff);cursor:pointer;font:inherit;color:inherit}.vstypes button.on{border-color:var(--ac,#0f3d33);box-shadow:0 0 0 2px rgba(15,61,51,.12)}.vstypes small{display:block;color:var(--mut,#777);margin-top:4px;font-size:.75rem;line-height:1.5}.vsres{max-height:220px;overflow:auto}.vsres button{display:block;width:100%;text-align:start;margin:2px 0}.vspv{max-height:180px;overflow:auto;background:rgba(127,127,127,.07);padding:8px;border-radius:8px;font-size:.88rem;line-height:1.9}</style>
    <p class="mut">اختر ما تريد إنتاجه، واجلب نصه من الموقع مباشرة (كتاب أو مقال بصفحاته وفهرسه، كتاب صوتي بصوته ونصه المتزامن، بنك القبسات) أو اكتبه بعزوه، ثم اكتب طلبك الإبداعي. «ابنِ المسودة» يبنيها فورًا من النص حرفيًّا وتفتح في المحرر للمعاينة الحية والتصيير، و«اطلب الإبداع» يرسل المادة والطلب للنموذج فتعود مسودة تراجعها. كل مقطع يصل «الاعتماد والنشر» ثم يُنشر في <a href="#/videos">مكتبة المرئيات</a> وريلز <a href="#/videos/feed">مرئيات</a>.</p>
    <h3>١) نوع الإنتاج</h3><div class="vstypes">${TYPES.map(t => `<button type="button" data-vs="type" data-k="${t.k}"><b>${t.i} ${esc(t.n)}</b><small>${esc(t.d)}</small></button>`).join("")}</div>
    <form data-form="vstu" onsubmit="return false"><h3>٢) المصدر من الموقع</h3><div class="card" id="vssrc"></div>
    <h3>٣) الطلب الإبداعي</h3><div class="card"><label>الخطاف (الثواني الثلاث الأولى؛ اختياري — وإلا كُتب من بيانات المصدر)</label><input name="hook" placeholder="مثل: هل السنة حجة كالقرآن؟">
      <label>صف ما تريد (الفكرة، الزاوية، الأسلوب، ما يُركَّز عليه) — يُرسل للنموذج مع «اطلب الإبداع»</label><textarea name="req" rows="3" placeholder="مثل: افتتح بسؤال عن ضياع الوقت، وركّز على أثر العلم في العمل، بأسلوب هادئ مؤثر"></textarea>
      <div class="row"><div><label>المدة المستهدفة (ث)</label><input name="dur" type="number" min="15" max="600" value="60" style="width:90px"></div><div style="flex:1"><label>الجمهور</label><input name="aud" value="عموم المسلمين"></div></div></div>
    <h3>٤) المظهر والصوت</h3><div class="card"><div class="row">
      <div><label>الأسلوب البصري</label><select name="skin">${opt(Object.entries(SK).map(([k, v]) => [k, v.n]), "modern")}</select></div>
      <div><label>اللوحة اللونية</label><select name="style">${opt(Object.entries(STY).map(([k, v]) => [k, v.n]), "zumurrud")}</select></div>
      <div><label>صوت الراوي</label><select name="voice">${opt(VOICES(ctx), "gemini:Iapetus")}</select></div></div>
      <div><label>المقاسات</label> ${["9:16", "16:9", "1:1", "4:5"].map(a => `<label><input type="checkbox" name="asp" value="${a}"> ${a}</label>`).join(" ")}</div></div>
    <h3>٥) النشر</h3><div class="card"><div class="row"><div style="flex:2"><label>عنوان المقطع</label><input name="title"></div><div><label>القسم في مكتبة المرئيات</label><select name="sec">${opt((window.VSECS || []).filter(x => x[0] !== "bookvids"), "qabasat")}</select></div><div><label>السلسلة (قائمة تشغيل)</label><input name="ser"></div><div><label>الحلقة</label><input name="ep" type="number" min="1" style="width:70px"></div></div>
      <div class="savebar"><button type="button" class="btn p" data-vs="build">⚡ ابنِ المسودة وافتحها في المحرر</button> <button type="button" class="btn" data-vs="ai">✨ اطلب الإبداع من النموذج</button> <span id="vsst" class="mut" role="status"></span></div>
      <p class="mut">البناء الفوري ينقل نص المصدر حرفيًّا بعزوه (لا يلخّص ولا يعيد الصياغة)؛ التلخيص وإعادة الترتيب عمل «اطلب الإبداع» ويعود مسودةً للمراجعة. الآية تُعرض ولا تُتلى، ولا موسيقى، ولا ذوات أرواح.</p></div></form>`;
    const f = el.querySelector("[data-form=vstu]"), src = el.querySelector("#vssrc"), msg = el.querySelector("#vsst"), E = k => f.elements[k];
    const v = k => String((E(k) && E(k).value) || "").trim();
    const T0 = () => TYPES.find(t => t.k === st.type);
    const setType = k => { st.type = k; const t = T0(); el.querySelectorAll("[data-vs=type]").forEach(b => b.classList.toggle("on", b.dataset.k === k));
      E("skin").value = t.skin; E("style").value = t.style; E("sec").value = t.sec; E("voice").value = k === "tala" ? "gemini:Despina" : "gemini:Iapetus";
      f.querySelectorAll("[name=asp]").forEach(c => c.checked = c.value === t.asp); renderSrc(); };
    // ———— لوحات المصدر ————
    const bookPick = (audioOnly) => `<label>${audioOnly ? "ابحث في الكتب المسموعة" : "ابحث عن كتاب أو مقال في الموقع"}</label><input data-vs="q" placeholder="العنوان أو المؤلف">
      <div class="vsres" id="vsres"></div><div id="vsbook"></div>`;
    const renderSrc = () => { const t = T0(); let h = "";
      if (t.src.includes("bank")) h += `<label>من بنك القبسات الموثقة (${toAr(qb.length)})</label><select name="bank"><option value="">— اختر قبسًا، أو اجلب النص من كتاب أدناه —</option>${qb.map((x, i) => `<option value="${i}">${esc((x["النص"] || "").slice(0, 70))}… — ${esc(x["القائل"] || "")}</option>`).join("")}</select><hr>`;
      if (t.src.includes("book")) h += bookPick(false);
      if (t.src.includes("audio")) h += bookPick(true);
      if (t.src.includes("ayah")) h += `<div class="row"><div style="flex:3"><label>نص الآية بالرسم *</label><input name="atext"></div><div><label>السورة: الآية *</label><input name="aref" placeholder="الزمر: ٩"></div></div><label>عنوان المشهد</label><input name="atitle" placeholder="مثل: هل يستوي الذين يعلمون…">
        <div class="row"><div style="flex:3"><label>نص من التفسير (اختياري، حرفيًّا)</label><textarea name="atf" rows="2"></textarea></div><div><label>المفسر</label><input name="atfw" placeholder="ابن كثير"><label>المصدر والصفحة</label><input name="atfs"></div></div>
        <p class="mut">انسخ الآية من <a href="#/mushaf" target="_blank">المصحف</a> والتفسير من صفحة الآية. التلاوة لا تُصنَّع: الراوي يمهّد فقط.</p><label>وقفات وتأملات (سطر لكل وقفة)</label><textarea name="lines" rows="3"></textarea>`;
      if (t.src.includes("hadith")) h += `<label>نص الحديث حرفيًّا *</label><textarea name="htext" rows="3"></textarea><label>التخريج *</label><input name="htak" placeholder="رواه مسلم (٢٦٩٩)"><label>فوائد الحديث (سطر لكل فائدة، من الشروح بعزوها)</label><textarea name="lines" rows="4"></textarea><p class="mut">ابحث عن الحديث وشروحه في <a href="#/hadith" target="_blank">قسم الحديث</a>.</p>`;
      if (t.src.includes("service")) h += `<div class="row"><div><label>اسم الخدمة *</label><input name="sname" placeholder="الإذاعة"></div><div><label>رابطها</label><input name="slink" placeholder="dawahlibrary.org/#/radio"></div></div><div class="row"><div><label>طلب المستخدم (محادثة)</label><input name="sask"></div><div><label>رد الموقع</label><input name="sans"></div></div><label>المزايا (سطر لكل ميزة)</label><textarea name="lines" rows="3"></textarea>`;
      if (t.src.includes("free")) h += `<label>النقاط (سطر لكل نقطة قصيرة)</label><textarea name="lines" rows="4"></textarea>`;
      src.innerHTML = h; st.b = st.bk = st.man = st.quote = null; st.tocT = ""; st.tocI = -1;
      const qi = src.querySelector("[data-vs=q]"); if (qi) { let tm = 0; qi.oninput = () => { clearTimeout(tm); tm = setTimeout(() => search(qi.value, t.src.includes("audio")), 250); }; }
      const bs = src.querySelector("[name=bank]"); if (bs) bs.onchange = () => { const x = qb[+bs.value]; st.quote = x ? { text: x["النص"], who: x["القائل"] || x["المؤلف"] || "", book: "«" + (x["الكتاب"] || "") + "»", attr: [x["القائل"], "«" + x["الكتاب"] + "»", x["المحقق"] ? "تحقيق " + x["المحقق"] : "", x["الصفحة"]].filter(Boolean).join("، "), bid: x.book_id } : null; if (x && !v("title")) E("title").value = (x["القائل"] || "") + " — " + (x["الكتاب"] || ""); };
    };
    const search = (q, audioOnly) => { const box = src.querySelector("#vsres"); if (!box) return; const n = nm(q); if (n.length < 2) { box.innerHTML = ""; return; }
      const pool = (typeof lib !== "undefined" ? lib.books : []).filter(b => !audioOnly || (AUL[b.id] && AUL[b.id].ok !== 0 && AUL[b.id].n));
      const r = pool.filter(b => nm(b.title).includes(n) || nm(auth(b)).includes(n)).slice(0, 30);
      box.innerHTML = r.map(b => `<button type="button" class="btn s" data-vs="pick" data-id="${esc(b.id)}">${esc(b.title)} <span class="mut">— ${esc(auth(b))}${b.n ? " • " + toAr(b.n) + " ص" : ""}${AUL[b.id] ? " • 🎧" : ""}</span></button>`).join("") || '<p class="mut">لا نتائج.</p>'; };
    const pickBook = async id => { const box = src.querySelector("#vsbook"); box.innerHTML = '<p class="mut">جارٍ تحميل الكتاب…</p>';
      try { st.b = (typeof B === "function" ? B(id) : null) || (typeof lib !== "undefined" && lib.books.find(b => b.id === id)); st.bk = await loadBook(id); } catch (e) { box.innerHTML = '<p class="note">تعذر تحميل الكتاب: ' + esc(e.message || e) + "</p>"; return; }
      const t = T0(), N = (st.bk.pages || []).length; if (t.src.includes("audio")) st.man = await ctx.getj("data/audio/" + id + ".json", null);
      src.querySelector("#vsres").innerHTML = ""; const toc = (st.bk.toc || []);
      const mx = { audio: 6, read: 4, topic: 3, intro: 1, review: 1, faida: 1 }[st.type] || 2;
      box.innerHTML = `<div class="card"><b>📖 ${esc(st.b.title)}</b> <span class="mut">— ${esc(auth(st.b))} • ${toAr(N)} صفحة${st.man ? " • 🎧 " + toAr(Object.values(st.man.pages || {}).filter(p => p.d).length) + " صفحة مسموعة" : ""}</span>
        ${toc.length ? `<label>من الفهرس (يحدد الصفحات)</label><select name="toc"><option value="">— اختر بابًا أو فصلًا —</option>${toc.map((x, i) => `<option value="${i}">${"— ".repeat(Math.max(0, (x.l || 1) - 1))}${esc(x.t.slice(0, 80))} (ص ${esc(plab(st.b, x.p))})</option>`).join("")}</select>` : ""}
        <div class="row"><div><label>من صفحة</label><input name="p1" type="number" min="1" max="${N}" value="1" style="width:90px"></div><div><label>إلى صفحة</label><input name="p2" type="number" min="1" max="${N}" value="1" style="width:90px"></div><span class="mut" style="align-self:end">بحد ${toAr(mx)} ${mx > 1 ? "صفحات" : "صفحة"} للمقطع</span></div>
        <div class="vspv" id="vspv"></div>
        ${st.type === "faida" ? `<label>النص المقتبس (حرفيًّا من الصفحة؛ احذف ما زاد عن الفائدة ولا تُعِد الصياغة)</label><textarea name="ftext" rows="3"></textarea><label>تعليق الفائدة (اختياري، كلام الراوي بعد الاقتباس)</label><input name="fnote">` : ""}</div>`;
      const P1 = box.querySelector("[name=p1]"), P2 = box.querySelector("[name=p2]"), pv = box.querySelector("#vspv"), ts = box.querySelector("[name=toc]");
      const upd = () => { let a = Math.max(1, Math.min(N, +P1.value || 1)), b2 = Math.max(a, Math.min(N, +P2.value || a)); if (b2 - a + 1 > mx) b2 = a + mx - 1; P1.value = a; P2.value = b2; st.p1 = a; st.p2 = b2;
        const L = pagesTxt(st); pv.innerHTML = L.map(([p, tx]) => `<p><b>ص ${esc(plab(st.b, p))}${st.man ? (st.man.pages[String(p)] && st.man.pages[String(p)].d ? " 🎧 " + toAr(Math.round(st.man.pages[String(p)].d)) + "ث" : " (غير مسموعة)") : ""}</b> ${esc(tx.slice(0, 900))}${tx.length > 900 ? "…" : ""}</p>`).join("") || '<p class="mut">لا نص في هذه الصفحات.</p>';
        const ft = box.querySelector("[name=ftext]"); if (ft && !ft.dataset.ed) ft.value = L[0] ? excerpt(L[0][1], 45) : ""; };
      P1.onchange = P2.onchange = upd; box.addEventListener("input", e => { if (e.target.name === "ftext") e.target.dataset.ed = 1; });
      if (ts) ts.onchange = () => { const x = toc[+ts.value]; if (!x) return; st.tocT = x.t; st.tocI = +ts.value; const nx = toc.slice(+ts.value + 1).find(y => (y.l || 1) <= (x.l || 1)); P1.value = x.p; P2.value = nx ? Math.max(x.p, nx.p - 1) : x.p; upd(); if (!v("title") || v("title").startsWith("«")) E("title").value = st.type === "topic" ? x.t : "«" + st.b.title + "»"; };
      if (!st.man && ["intro", "review", "faida", "read"].includes(st.type)) { const c = toc.find(x => x.p > 1); if (c) { P1.value = P2.value = c.p; } }
      if (st.man) { const first = Object.keys(st.man.pages || {}).map(Number).sort((a, b) => a - b).find(p => st.man.pages[p].d > 0); if (first) { P1.value = P2.value = first; } }
      upd(); if (!v("title")) E("title").value = st.type === "audio" ? "«" + st.b.title + "» مسموعًا مرئيًّا" : st.type === "review" ? "مراجعة «" + st.b.title + "»" : "«" + st.b.title + "»"; };
    // جمع حالة المصدر من الحقول
    const gather = () => { st.req = v("req"); st.hook = v("hook"); st.lines = (v("lines") || "").split(/\n/).map(x => x.trim()).filter(Boolean);
      st.ayah = { text: v("atext"), ref: v("aref"), title: v("atitle"), tafsir: v("atf"), tfWho: v("atfw"), tfSrc: v("atfs") };
      st.hadith = { text: v("htext"), takhrij: v("htak") }; st.svc = { name: v("sname"), link: v("slink"), ask: v("sask"), ans: v("sans") };
      if (st.type === "faida" && !(E("bank") && E("bank").value) && st.b && v("ftext")) st.quote = { text: v("ftext"), who: auth(st.b), book: "«" + st.b.title + "»", attr: srcLine(st, st.p1), note: v("fnote"), bid: st.b.id }; };
    const draft = script => { const asp = [...f.querySelectorAll("[name=asp]:checked")].map(c => c.value);
      return { title: v("title") || T0().n, tpl: "W-" + st.type, kind: st.type, skin: v("skin"), style: v("style"), voice: v("voice"), aspects: asp.length ? asp : [T0().asp], sec: v("sec"), ser: v("ser"), ep: +v("ep") || null, script,
        src: st.b ? { bid: st.b.id, book: st.b.title, p1: st.p1, p2: st.p2, pl: "ص " + plab(st.b, st.p1) + (st.p2 > st.p1 ? "–" + plab(st.b, st.p2) : "") } : (st.quote && st.quote.bid ? { bid: st.quote.bid, book: st.quote.book.replace(/[«»]/g, "") } : null) }; };
    el.addEventListener("click", async e => { const b = e.target.closest("[data-vs]"); if (!b) return;
      if (b.dataset.vs === "type") setType(b.dataset.k);
      if (b.dataset.vs === "pick") pickBook(b.dataset.id);
      if (b.dataset.vs === "build") { gather(); const s = BLD[st.type](st); if (!s) { msg.textContent = "أكمل المصدر أولًا (الحقول المعلَّمة بـ* أو اختيار كتاب وصفحات)."; return; }
        ctx.openEditor(draft(s)); }
      if (b.dataset.vs === "ai") { gather(); const mat = material(st); if (!mat || mat.length < 20) { msg.textContent = "الموجز يحتاج مادة مصدرًا: اختر كتابًا وصفحات أو اكتب النص بعزوه."; return; }
        if (!st.req) { msg.textContent = "اكتب طلبك الإبداعي في الخطوة ٣."; return; }
        const o = draft(""); delete o.script; o.brief = { kind: st.type, kindName: T0().n, topic: o.title, req: st.req, material: mat, dur: +v("dur") || 60, aud: v("aud"), audio: st.type === "audio" && st.b ? { b: st.b.id, p1: st.p1, p2: st.p2 } : null };
        msg.textContent = "جارٍ الإرسال…"; try { const id = await ctx.send(o); msg.textContent = "✓ أُرسل الموجز (" + id + ")؛ تعود المسودة في «أوامر القوالب الحديثة» خلال دقائق لتراجعها وتصيّرها."; } catch (x) { msg.textContent = "تعذر: " + (x.message || x); } } });
    setType(st.type);
  }
  return { view, TYPES, BLD, sents, chunks };
})();
