/* قسم «المصادر الإثرائية» (ب3-5 … ب3-10، ب4-15 … ب4-31 من وثيقة التطوير) — #/ithra
   قسم مستقل يقابل مكتبة الدعوة والمكتبة العامة: مقالات وبحوث ودراسات من مراكز ومجلات خارج المصادر الأساسية
   (مركز سلف، مجلة الفرقان الكويتية، أكاديمية أسس، مركز جسور…). كل مادة بالحقل col="ithra" ومصدرها src ورابطها الأصلي url.
   - مؤلفوه سجلات مستقلة (col="ithra") لا تُدمج آليًا مع مؤلفي مكتبة الدعوة (ب3-9، ب4-31)؛ وتُستبعد مواده من قوائم مقالات الدعوة وكتبها.
   - lic="link": لم يتوفر إذن بإعادة النشر كاملًا، فيُعرض الملخص والبيانات والرابط الأصلي فقط (ب4-30).
   - البحث والقراءة والتصدير خدمات مشتركة مع بقية الأقسام، مع بقاء هوية المصدر (ب3-10). */
const ITHRA = (() => {
  const SOURCES = [["salaf", "مركز سلف للبحوث والدراسات"], ["furqan", "مجلة الفرقان الكويتية"], ["usus", "أكاديمية أسس للأبحاث والعلوم"], ["jusur", "مركز جسور للبحوث والدراسات"], ["islamweb", "إسلام ويب"], ["alukah-sharia", "الألوكة — آفاق الشريعة"], ["alukah-adab", "الألوكة — الأدب واللغة"], ["mdarek", "مجلة مدارك"], ["rwaq", "مركز رواق"], ["other", "مصادر أخرى"]];
  const items = () => lib.books.filter(b => bc(b) === "ithra" && !VOL2(b));
  // المواقع المضافة من «الإدارة ← إضافة موقع» ليست في القائمة الثابتة: اسمها من بيان المصدر المحفوظ في موادها (c)
  const added = () => { const m = new Map(); items().forEach(b => { if (b.src && !SOURCES.some(s => s[0] === b.src) && !m.has(b.src)) m.set(b.src, b.c || b.src); }); return [...m]; };
  // المصادر المضافة من الإدارة أو الاستجلاب (data/ithra-sources.json) تُدمج بعد التحميل
  const DISC = "مصدر إثرائي تكميلي متنوع؛ ووجوده في المكتبة لا يعني أن المكتبة توافق على كل ما فيه من آراء وفتاوى أو تتبنّاه.";
  const EXTRA = {}; let loaded = false;
  const loadSrc = () => { if (loaded) return; loaded = true; fetch("data/ithra-sources.json", { cache: "no-cache" }).then(r => r.json()).then(j => { (j.sources || []).forEach(x => { if (!SOURCES.some(y => y[0] === x.id)) { SOURCES.push([x.id, x.name]); } EXTRA[x.id] = x; }); if (location.hash.startsWith("#/ithra")) route(); }).catch(() => { }); };
  const STYPE = { org: "مؤسسة", center: "مركز", sheikh: "موقع شيخ" }, TORD = ["sheikh", "center", "org"];
  const TMAP = {}; ["binbaz","binothaimeen","alalbany","alabbad","albarrak","alsheikh","albadr","alshathri","alkhudheir","alkhathlan","alosaimi","mashhoor","alhalaby","ferkous","alheweny"].forEach(k => TMAP["e-" + k] = "sheikh"); ["salaf","usus","jusur","rwaq"].forEach(k => TMAP[k] = "center"); ["furqan","islamweb","alukah-sharia","alukah-adab","mdarek","e-islamqa","e-dorar","e-saaid"].forEach(k => TMAP[k] = "org");
  const stype = k => (EXTRA[k] && EXTRA[k].stype) || TMAP[k] || "";
  // المصدر المتعطل استجلابه يُخفى عن الزوار والأعضاء حتى تُحل مشكلته (طلب المدير ٣٠ نوفمبر): يظهر للعامة ما له مواد منشورة
  // واستجلابه سليم (ok في data/ithra-sources.json)، وللإدارة كل المصادر مع وسم «متعطل» على المخفي
  const staffV = () => { try { return typeof seeHidden === "function" && seeHidden(); } catch (e) { return false; } };
  const nItems = k => items().filter(b => b.src === k && !b.hidden).length;
  const pubSrc = k => nItems(k) > 0 && !(EXTRA[k] && EXTRA[k].ok === false);
  const showSrc = k => staffV() || pubSrc(k);
  const offTag = k => staffV() && !pubSrc(k) ? ' <em class="tag warn" title="لا يظهر هذا المصدر للزوار والأعضاء حتى يعمل استجلابه">⚠ متعطل — مخفي عن الزوار</em>' : "";
  const srcName = k => (SOURCES.find(s => s[0] === k) || added().find(s => s[0] === k) || [k, k || "مصدر غير محدد"])[1];
  const KINDS = { article: "مقال", research: "بحث ودراسة", book: "كتاب", report: "تقرير" };
  const kind = b => b.ik || (isArt(b) ? "article" : "book");
  const card0 = b => `<a class="bk ith" href="#/book/${encodeURIComponent(b.id)}/1"><b>${esc(b.title)}${b.lic === "link" ? ' <em class="tag">ملخص ورابط</em>' : ""}</b><span>${esc(A(b.authorId).name)} • ${esc(srcName(b.src))} • ${KINDS[kind(b)] || ""}${b.date ? " • " + esc(typeof fmtDate === "function" ? fmtDate(b.date) : b.date) : ""}</span>${b.sum ? `<p>${esc(b.sum.slice(0, 220))}</p>` : ""}</a>`;
  const modeBar = (g, so) => `<div class="ithmode"><span>عرض مرتّب:</span><a class="chip${g === "site" ? " x" : ""}" href="#/ithra?g=site&so=${so}">حسب الموقع</a><a class="chip${g === "topic" ? " x" : ""}" href="#/ithra?g=topic">حسب الموضوع</a><a class="chip${!g ? " x" : ""}" href="#/ithra">قائمة كاملة</a>${g === "site" ? `<span class="sep">الترتيب:</span><a class="chip${so === "name" ? " x" : ""}" href="#/ithra?g=site&so=name">أبجديًا</a><a class="chip${so === "type" ? " x" : ""}" href="#/ithra?g=site&so=type">حسب النوع</a>` : ""}</div>`;
  const mini0 = b => `<a class="ithmi" href="#/book/${encodeURIComponent(b.id)}/1"><b>${esc(b.title)}</b><span>${esc(A(b.authorId).name || "")}${b.date ? " • " + esc(typeof fmtDate === "function" ? fmtDate(b.date) : b.date) : ""}</span></a>`;
  // للمشرفين: زر حذف ظاهر على كل مادة (خارج الرابط فلا يفتحها الضغط)، وللمخفية «استعادة» (طلب المدير ٢٩ نوفمبر)
  const canDel = () => typeof MG !== "undefined" && MG.cardMenu && MG.cardMenu();
  const delBtn = b => !canDel() ? "" : b.hidden ? `<button class="ithdel" data-act="mghide1" data-id="${esc(b.id)}" data-v="0" title="إظهار المادة للزوار">↺ استعادة</button>` : `<button class="ithdel" data-act="mgdel1" data-id="${esc(b.id)}" title="حذف المادة من الموقع">🗑 حذف</button>`;
  const wrap = (h, b) => canDel() ? `<div class="ithc${b.hidden ? " hid" : ""}">${h}${delBtn(b)}</div>` : h;
  const card = b => wrap(card0(b), b), mini = b => wrap(mini0(b), b);
  const newest = l => l.slice().sort((x, y) => (y.date || y.added || "").localeCompare(x.date || x.added || ""));
  function overview(g, so, all) {
    const head = `${SecDef.hero("ithra")}${modeBar(g, so)}`;
    if (g === "topic") {
      const ts = lib.topics.map(t => [t, all.filter(b => inTopic(b, t.id))]).filter(x => x[1].length).sort((x, y) => topicLabel(x[0]).localeCompare(topicLabel(y[0]), "ar"));
      return view(head + `<p class="mut">${toAr(all.length)} مادة في ${toAr(ts.length)} موضوعًا؛ الموضوع الذي اعتمده المشرف عند مراجعة المادة، بلا تصنيف آلي.</p>` + (ts.map(([t, l]) => `<section class="ithg"><h3>${esc(topicLabel(t))} <em>${toAr(l.length)}</em></h3><div class="ithgrid">${newest(l).slice(0, 4).map(mini).join("")}</div><a class="more" href="#/ithra?t=${encodeURIComponent(t.id)}">عرض كل مواد الموضوع</a></section>`).join("") || '<p class="note">لا مواد بعد.</p>'));
    }
    const all2 = SOURCES.filter(x => x[0] !== "other").concat(added()).map(([k, n]) => ({ k, n, l: all.filter(b => b.src === k), t: stype(k) })).filter(x => showSrc(x.k) && (x.l.length || (EXTRA[x.k] && (EXTRA[x.k].on || EXTRA[x.k].blocked))));
    const dom = u => { try { return new URL(u).host.replace(/^www\./, ""); } catch (e) { return ""; } };
    const cardS = x => EXTRA[x.k] && EXTRA[x.k].blocked && !x.l.length ? `<article class="ithsite lonly"><h4>${esc(x.n)}${offTag(x.k)} ${x.t ? `<em class="tag">${STYPE[x.t]}</em>` : ""}</h4><p class="mut">رابط فقط حاليًا: لا تستورد المكتبة من هذا الموقع آليًا لأنه لا يتيح ذلك، ولا نتجاوز ذلك.</p><p class="mut" dir="ltr">${esc(dom(EXTRA[x.k].url))}</p></article>` : `<article class="ithsite"><h4>${esc(x.n)}${offTag(x.k)} ${x.t ? `<em class="tag">${STYPE[x.t]}</em>` : ""}</h4><p class="mut">${toAr(x.l.length)} مادة${EXTRA[x.k] && EXTRA[x.k].url ? ` • <a href="${esc(EXTRA[x.k].url)}" target="_blank" rel="noopener">الموقع الأصلي</a>` : ""}</p>${newest(x.l).slice(0, 3).map(mini).join("") || '<p class="mut">لم تُستورد مواد بعد.</p>'}<p class="disc">${esc(DISC)}</p>${x.l.length ? `<a class="more" href="#/ithra?s=${encodeURIComponent(x.k)}">عرض كل المواد</a>` : ""}</article>`;
    const byName = (a, b) => a.n.localeCompare(b.n, "ar");
    const body = so === "type" ? TORD.concat([""]).map(t => { const l = all2.filter(x => x.t === t).sort(byName); return l.length ? `<h3 class="ithty">${esc(STYPE[t] || "غير مصنَّف")} <em>${toAr(l.length)}</em></h3><div class="ithsites">${l.map(cardS).join("")}</div>` : ""; }).join("") : `<div class="ithsites">${all2.sort(byName).map(cardS).join("")}</div>`;
    view(head + body);
  }
  function view_(q) {
    const f = { s: q.s || "", k: q.k || "", t: q.t || "", a: q.a || "", q: (q.q || "").trim(), o: q.o || "new", pg: +q.pg || 1 }, PER = 20, all = items();
    let r = all.filter(b => (!f.s || b.src === f.s) && (!f.k || kind(b) === f.k) && (!f.t || inTopic(b, f.t)) && (!f.a || b.authorId === f.a));
    if (f.q) { const w = norm(f.q).split(/\s+/).filter(Boolean); r = r.filter(b => w.every(x => norm(b.title + " " + (A(b.authorId).name || "") + " " + (b.sum || "")).includes(x))); }
    r = f.o === "title" ? r.sort((x, y) => x.title.localeCompare(y.title, "ar")) : f.o === "author" ? r.sort((x, y) => (A(x.authorId).name || "").localeCompare(A(y.authorId).name || "", "ar")) : r.sort((x, y) => (y.date || y.added || "").localeCompare(x.date || x.added || ""));
    const np = Math.max(1, Math.ceil(r.length / PER)), pg = Math.min(f.pg, np), url = o => "#/ithra?" + new URLSearchParams(Object.entries(Object.assign({}, f, o)).filter(([k, v]) => v && !(k === "pg" && v === 1) && !(k === "o" && v === "new")));
    const cnt = k => all.filter(b => b.src === k).length, topics = lib.topics.filter(t => all.some(b => inTopic(b, t.id)));
    const authors = lib.authors.filter(a => all.some(b => b.authorId === a.id)).sort((x, y) => x.name.localeCompare(y.name, "ar"));
    loadSrc();
    const grp = q.g === "topic" ? "topic" : q.g === "site" ? "site" : "", so = q.so === "type" ? "type" : "name", filtered = f.s || f.k || f.t || f.a || f.q;
    if (grp && !filtered) return overview(grp, so, all);
    view(`${SecDef.hero("ithra")}<p class="mut">مقالات وبحوث ودراسات علمية وشرعية من مراكز ومجلات خارج المصادر الأساسية للدعوة، مستقلة عن مكتبة الدعوة والمكتبة العامة، بمؤلفيها وتصنيفاتها، مع حفظ المصدر الأصلي ورابطه. ما لم يُؤذن بإعادة نشره كاملًا يُعرض ملخصه وبياناته ورابطه فقط.</p>
     ${modeBar(grp, so)}
     <nav class="chips ithsrc">${[["", "كل المصادر", all.length]].concat(SOURCES.filter(x => x[0] !== "other").concat(added(), SOURCES.filter(x => x[0] === "other")).map(([k, n]) => [k, n, cnt(k)])).filter(x => !x[0] || (x[2] && showSrc(x[0]))).map(([k, n, c]) => `<a class="chip${f.s === k ? " x" : ""}" href="${url({ s: k, pg: 1 })}">${esc(n)} (${toAr(c)})</a>`).join("")}</nav>
     <details class="ithdef"><summary>تعريف المصادر الإثرائية</summary>${SOURCES.filter(x => x[0] !== "other" && (cnt(x[0]) || EXTRA[x[0]]) && showSrc(x[0])).map(([k, n]) => `<p><b>${esc(n)}</b>${offTag(k)}${EXTRA[k] && EXTRA[k].url ? ` (<a href="${esc(EXTRA[k].url)}" target="_blank" rel="noopener">الموقع</a>)` : ""}: ${esc(DISC)}</p>`).join("")}</details>
     <form data-form="ithq" class="row ithf"><input name="q" type="search" value="${esc(f.q)}" placeholder="ابحث في العناوين والمؤلفين والملخصات">
      <select name="k"><option value="">كل الأنواع</option>${Object.entries(KINDS).map(([k, n]) => `<option value="${k}"${f.k === k ? " selected" : ""}>${n}</option>`).join("")}</select>
      <select name="t"><option value="">كل الموضوعات</option>${topics.map(t => `<option value="${t.id}"${f.t === t.id ? " selected" : ""}>${esc(topicLabel(t))}</option>`).join("")}</select>
      <select name="a"><option value="">كل المؤلفين</option>${authors.map(a => `<option value="${a.id}"${f.a === a.id ? " selected" : ""}>${esc(a.name)}</option>`).join("")}</select>
      <select name="o">${[["new", "الأحدث"], ["title", "حسب العنوان"], ["author", "حسب المؤلف"]].map(([k, n]) => `<option value="${k}"${f.o === k ? " selected" : ""}>${n}</option>`).join("")}</select>
      <input type="hidden" name="s" value="${esc(f.s)}"><button class="btn">عرض</button></form>
     <p class="mut">${toAr(r.length)} مادة${np > 1 ? ` • صفحة ${toAr(pg)} من ${toAr(np)}` : ""}</p>
     <div class="list">${r.slice((pg - 1) * PER, pg * PER).map(card).join("") || `<p class="note">${all.length ? "لا نتائج مطابقة." : "لم تُضف مواد إثرائية بعد. تُضاف من «الإدارة» (القسم: المصادر الإثرائية) أو بالاستجلاب الدوري من المصادر بعد مراجعتها."}</p>`}</div>
     <div class="row" style="justify-content:center;gap:8px">${pg > 1 ? `<a class="btn" href="${url({ pg: pg - 1 })}">السابق</a>` : ""}${pg < np ? `<a class="btn" href="${url({ pg: pg + 1 })}">التالي</a>` : ""}</div>`);
  }
  // في صفحة القراءة: هوية المصدر والرابط الأصلي، وعند عدم الإذن الملخص والرابط فقط
  const note = b => bc(b) !== "ithra" ? "" : `<div class="src-note ith">المصدر: ${esc(srcName(b.src))} (${esc(COL.ithra)})${b.url ? ` — <a href="${esc(b.url)}" target="_blank" rel="noopener">المصدر الأصلي</a>` : ""}<br>${esc(DISC)}${b.lic === "link" ? "<br>لم يُؤذن بإعادة نشر النص كاملًا؛ المعروض ملخص وبيانات المادة، والنص في مصدره." : ""}${canDel() ? `<div class="ithnd">${delBtn(b)}</div>` : ""}</div>`;
  document.addEventListener("submit", e => { const f = e.target; if (!f.dataset || f.dataset.form !== "ithq") return; e.preventDefault(); e.stopImmediatePropagation();
    const p = new URLSearchParams(); new FormData(f).forEach((v, k) => v && !(k === "o" && v === "new") && p.set(k, v)); go("#/ithra?" + p); }, true);
  // المادة المفتوحة مباشرة (رابط أو تحديث الصفحة) تُعرض قبل وصول هذه الوحدة (التحميل المؤجل في mods.js)، فيغيب عنها شريط
  // المصدر وزر الحذف؛ يُضاف بعد وصول الوحدات إن لم يكن
  const fixOpen = () => { try { const p = parse().p; if (p[0] !== "book" || !p[1]) return; const b = B(decodeURIComponent(p[1])); if (!b || bc(b) !== "ithra" || document.querySelector(".src-note.ith")) return;
    const h = document.querySelector(".ahead,.rhead"); if (h) h.insertAdjacentHTML("beforeend", note(b)); } catch (e) { } };
  /* تنبيه آخر المادة على ما يخالف ما تتبناه الدعوة السلفية، بنصها وعزوه (tools/ithra-notes.py ← data/ithra-notes.json، طلب المدير ٢٨ ديسمبر ٢٠٢٦) */
  let NT = null; const ntGet = () => NT || (NT = (async () => { for (const u of ["https://raw.githubusercontent.com/" + (CFG.repo || "dawah-library/sdsl-library") + "/main/data/ithra-notes.json", "data/ithra-notes.json"]) { try { const r = await fetch(u); if (r.ok) return await r.json(); } catch (e) { } } return {}; })());
  const ntAdm = () => typeof isAdmin === "function" && isAdmin() && typeof GH !== "undefined" && GH.on;
  const ntHtml = L => `<h3>${L.some(x => x.k === "manhaj") ? "تنبيه: ما تقرره الدعوة السلفية في هذه المسألة" : "ترجيح مشايخ الدعوة السلفية في هذه المسألة"}</h3>${L.map((x, i) => `<div class="ithn1"><p class="mut">مما ورد في المادة: «${esc(x.q)}»</p><p data-ep="${i}">${esc(x.t)}</p>${x.r.map(r => { const [v, p] = r.r.split(":"); return `<p class="ithnr">«${esc(r.q)}» — <a href="#/book/${encodeURIComponent(v)}/${p}">${esc(r.t)}${r.a ? "، " + esc(r.a) : ""}${/^sv/.test(v) ? "" : "، ص " + toAr(p)}</a></p>`; }).join("")}${ntAdm() ? `<button type="button" class="btn s" data-ithn="del" data-i="${i}">حذف التنبيه</button>` : ""}</div>`).join("")}${ntAdm() ? '<button type="button" class="btn s" data-ithn="edit">✏ تعديل النص</button>' : ""}`;
  async function notes() { const head = document.querySelector(".src-note.ith"), box = document.querySelector(".ithnote"), p = parse().p; if (p[0] !== "book" || !head && !box) return; const id = decodeURIComponent(p[1]), L = (await ntGet())[id]; if (!L || !L.length) { if (box) box.hidden = true; return; }
    if (box && box.dataset.id === id) { box.innerHTML = ntHtml(L); box.hidden = false; }
    if (head && !head.querySelector(".ithgo")) head.insertAdjacentHTML("beforeend", `<br><button type="button" class="linkbtn ithgo" data-ithn="go">في آخر المادة تنبيه على ما تقرره الدعوة السلفية في مسألة وردت فيها</button>`); }
  const ntSave = async (id, fn, msg) => { await GH.editJSON("data/ithra-notes.json", o => { fn(o[id] = o[id] || []); if (!o[id].length) delete o[id]; return o; }, msg + id, 1); const o = await ntGet(); if (o[id]) fn(o[id]); toast("✓ حُفظ، ويظهر للجميع خلال دقائق."); };
  const ntEdit = (box, focus, word) => { const id = box.dataset.id; ntGet().then(D => INED.open(box, { focus, word, get: p => D[id][+p] ? D[id][+p].t : null, save: async ch => { await ntSave(id, L => Object.entries(ch).forEach(([p, [old, v]]) => { const x = L.find(y => y.t === old); if (x && v) { x.t = v; x.ed = 1; } }), "تنبيه المصادر الإثرائية: تعديل "); INED.close(false); notes(); } })); };
  document.addEventListener("click", async e => { const b = e.target.closest && e.target.closest("[data-ithn]"); if (!b) return; const box = document.querySelector(".ithnote");
    if (b.dataset.ithn === "go") { if (box && !box.hidden) return box.scrollIntoView({ block: "center" }); const p = parse().p, bk = B(decodeURIComponent(p[1])); return go("#/book/" + p[1] + "/" + ((bk.pages || []).length || 1)); }
    if (!ntAdm() || !box) return; if (b.dataset.ithn === "edit") return ntEdit(box);
    if (!confirm("حذف هذا التنبيه؟")) return; const id = box.dataset.id, t = (await ntGet())[id][+b.dataset.i].t; b.disabled = true; try { await ntSave(id, L => { const k = L.findIndex(x => x.t === t); if (k >= 0) L.splice(k, 1); }, "تنبيه المصادر الإثرائية: حذف من "); notes(); } catch (x) { b.disabled = false; toast(x.message || String(x)); } });
  if (typeof MODS !== "undefined" && MODS.ready) MODS.ready.then(fixOpen); else setTimeout(fixOpen, 0);
  const ntSel = () => { if (typeof INED !== "undefined") INED.sel(".ithnote", ntEdit, ntAdm); }; if (typeof MODS !== "undefined" && MODS.ready) MODS.ready.then(() => { ntSel(); notes(); }); else setTimeout(() => { ntSel(); notes(); }, 0);
  return { view: view_, note, notes, SOURCES, srcName, items };
})();
