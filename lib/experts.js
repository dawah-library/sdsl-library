/* محرك خبراء المكتبة (سجل data/experts.json): يختار الخبير المناسب للسؤال أو القسم أو الأداة، ويبني تعليماته
   (الهوية المنهجية المشتركة + منهج الخبير + قائمة الفحص + شكل الناتج + الحدود). يعمل في المتصفح (SDSLExperts)
   وفي الخادم (require). ونظيره في Python: tools/experts.py، والتطابق بينهما يفحصه tools/check-experts.py. */
(function (G) {
  const norm = s => String(s || "").replace(/[ً-ْٰـ]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/[^ء-يa-z0-9 ]+/gi, " ").replace(/\s+/g, " ").trim().toLowerCase();
  const byId = (reg, id) => ((reg && reg.experts) || []).find(e => e.id === id) || null;
  // السوابق: «ال» وما يسبقها (و، ف، ب، ك، لل) تُحذف بلا لبس؛ و«و/ف» وحدها احتمال ثانٍ (فلا تفسد «فتوى» و«ولي»)
  const canon = w => w.replace(/^(?:[وف]?[بك]?ال|[وف]?لل)(?=..)/, "");
  const vars = w => { const v = new Set([w, canon(w)]); if (/^[وف]../.test(w)) { v.add(w.slice(1)); v.add(canon(w.slice(1))); } return [...v]; };
  const toks = s => norm(s).split(" ").filter(Boolean);
  // الاختيار: الأداة (١٠) ثم الخدمة (٥) ثم القسم (٣) ثم الكلمات الدالة (٢ للعبارة، و١٫٥ للكلمة، حتى ٦)؛
  // وإن لم يبلغ أحد ١٫٥ فقواعد السجل الاحتياطية (fallback: صيغة السؤال)، ثم الخبير الافتراضي
  function route(reg, ctx) {
    ctx = ctx || {}; const E = (reg && reg.experts) || []; if (!E.length) return null;
    const qt = toks(String(ctx.q || "").slice(0, 1500)), qv = qt.map(vars), qc = " " + qt.map(canon).join(" ") + " ";
    const mode = ctx.mode || "", sec = ctx.section || "", tool = ctx.tool || "";
    const hit = w => { const k = toks(w).map(canon); if (!k.length) return 0; if (k.length > 1) return qc.includes(" " + k.join(" ") + " ") ? 2 : 0;
      const c = k[0]; return qv.some(v => v.some(x => x === c || (c.length >= 4 && x.startsWith(c) && x.length - c.length <= 2))) ? 1.5 : 0; };
    const sc = E.map(e => { let s = 0; const why = [];
      if (tool && (e.tools || []).includes(tool)) { s += 10; why.push("الأداة"); }
      if (mode && mode !== "ask" && (e.modes || []).includes(mode)) { s += 5; why.push("الخدمة"); }
      if (sec && (e.sections || []).includes(sec)) { s += 3; why.push("القسم"); }
      let k = 0; (e.kw || []).forEach(w => { k += hit(w); });
      if (k) { s += Math.min(k, 6); why.push("الموضوع"); }
      return { id: e.id, s, why }; }).sort((a, b) => b.s - a.s);
    const top = sc[0], alts = sc.slice(1, 3).filter(x => x.s >= 1.5).map(x => x.id);
    if (top && top.s >= 1.5) return { id: top.id, s: top.s, why: top.why, alts };
    const nq = " " + norm(ctx.q) + " ", fb = ((reg && reg.fallback) || []).find(f => { try { return new RegExp(f.rx).test(nq); } catch (e) { return false; } });
    if (fb && E.some(e => e.id === fb.id)) return { id: fb.id, s: 1, why: ["صيغة السؤال"], alts };
    return { id: reg.default || E[0].id, s: 0, why: ["افتراضي"], alts: [] };
  }
  // tool: اسم ملف الأداة (مثل mawsua_fiqh.py)؛ يعيد أول خبير يذكرها
  const forTool = (reg, tool) => { const e = ((reg && reg.experts) || []).find(x => (x.tools || []).includes(tool)); return e ? e.id : null; };
  function prompt(reg, id, o) {
    o = o || {}; const e = byId(reg, id); if (!e) return "";
    const M = reg.manhaj || {}, L = [];
    L.push("## " + (M.title || "الهوية المنهجية"));
    (M.rules || []).forEach((r, i) => L.push((i + 1) + ". " + r));
    if (o.authors && o.authors.length) L.push("مشايخ الدعوة المعتمدون في الترجيح وبيان المنهج: " + o.authors.join("، ") + ".");
    L.push("", "## الخبير المكلَّف: " + e.name + " — " + e.title, e.about);
    if ((e.method || []).length) { L.push("منهج عملك:"); e.method.forEach((m, i) => L.push((i + 1) + ". " + m)); }
    if ((e.checklist || []).length) L.push("قبل أن تسلّم الناتج راجعه بهذه القائمة وأصلح ما نقص: " + e.checklist.join("؛ ") + ".");
    if (e.output && !o.noOutput) L.push("شكل الناتج: " + e.output);
    if ((e.limits || []).length) L.push("حدودك: " + e.limits.join("؛ ") + ".");
    return L.join("\n");
  }
  // مراجعة الناقد (مرحلة critic): تعليمات جولة ثانية تراجع مسودة الخبير بقائمة فحصه والهوية المنهجية
  function critic(reg, id) {
    const e = byId(reg, id); if (!e) return "";
    return "أنت ناقد علمي يراجع ما كتبه «" + e.name + "». افحص المسودة بهذه القائمة: " + (e.checklist || []).concat(["الالتزام بالهوية المنهجية لمكتبة الدعوة السلفية", "لا نقل بين «» إلا بحروفه من مصدره", "لا قول بلا قائل وموضع"]).join("؛ ") + ". أعد المسودة مصححة كاملة، ثم قائمة قصيرة بما صححته وسببه. لا تضف معلومة ليس لها مصدر في المسودة أو المادة.";
  }
  const API = { norm, byId, route, forTool, prompt, critic };
  if (typeof module !== "undefined" && module.exports) module.exports = API;
  G.SDSLExperts = API;
})(typeof globalThis !== "undefined" ? globalThis : this);
