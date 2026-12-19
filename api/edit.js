// خدمة «التنسيق وإعادة الصياغة» للأعضاء: تدقيق لغوي، وتنسيق التفريغات، وإعادة صياغتها بأسلوب كتابي، مع الأمانة في المضمون؛ والتشكيل الدقيق (كامل أو جزئي) بضمان عدم تغيير الحروف.
// متغيرات البيئة: GEMINI_API_KEY، GEMINI_MODEL اختياري، SUPABASE_URL وSUPABASE_ANON_KEY (للأعضاء فقط)، SDSL_EDIT_HOURLY (الافتراضي ٢٠).
const hits = new Map();
function limited(id) {
  const now = Date.now(), max = +(process.env.SDSL_EDIT_HOURLY || 20), arr = (hits.get(id) || []).filter(t => now - t < 36e5);
  if (arr.length >= max) return true; arr.push(now); hits.set(id, arr); return false;
}
async function userFrom(req) {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_ANON_KEY, tok = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!url || !key || !tok) return null;
  try { const r = await fetch(url + "/auth/v1/user", { headers: { apikey: key, Authorization: "Bearer " + tok } }); if (!r.ok) return null; const u = await r.json(); return u && u.id ? { id: u.id } : null; } catch (e) { return null; }
}
const RULES = "قواعد ملزمة: لا تضف معلومة ولا رأيًا ولا شرحًا من عندك، ولا تحذف شيئًا من المضمون، ولا تغيّر حكمًا أو ترجيحًا؛ والآيات والأحاديث والآثار بلفظها حرفًا بحرف. أخرج النص الناتج وحده بلا مقدمة ولا تعليق.";
const MODES = {
  qcheck: "راجع سؤال الاختبار الآتي مراجعة علمية ولغوية دقيقة (وهو من مسابقات موقع مكتبة الدعوة السلفية): هل السؤال واضح؟ وهل الجواب المعلَّم صحيح شرعًا ولغةً؟ وهل بين الخيارات خيار صحيح آخر أو خيار مكرر؟ وهل التعليل سليم؟ أجب بإيجاز بالعربية في سطور: «الحكم: سليم» أو «الحكم: يحتاج تصحيحًا»، ثم «الملاحظة: …»، ثم إن لزم «المقترح: السؤال … | الجواب … | الخيارات … | التعليل …». لا تخترع مصادر.",
  proof: "دقّق النص التالي لغويًا: صحّح الأخطاء الإملائية والنحوية والصرفية وأخطاء الكتابة الظاهرة وعلامات الترقيم فقط، وأبقِ ألفاظ الكاتب وأسلوبه وترتيبه كما هي.",
  fmt: "نسّق النص التالي (وهو غالبًا تفريغ درس صوتي): صحّح أخطاء التفريغ الإملائية والنحوية، وضع علامات الترقيم، وقسّمه فقرات، وضع عنوانًا فرعيًا قصيرًا يبدأ بـ «# » عند الانتقال إلى مسألة جديدة، واحذف الحشو الكلامي (يعني، طيب، إيه…) والتكرار اللفظي المتتابع؛ مع إبقاء ألفاظ المتكلم وأسلوبه.",
  rw: "أعد صياغة النص التالي (وهو غالبًا تفريغ درس صوتي) بعربية فصيحة متصلة بأسلوب كتابي كأنه مقال، مع عناوين فرعية تبدأ بـ «# » عند الانتقال إلى مسألة جديدة، وحذف ما لا يناسب الكتابة من النداءات والتكرار والاستطراد الشفهي، دون زيادة أو نقص في المعنى.",
  short: "اختصر النص التالي إلى نحو ثلثه بعبارات قريبة جدًا من ألفاظ الكاتب، بسياقة متصلة سليمة، مع الإبقاء على المسائل كلها بترتيبها."
};
// التشكيل الدقيق (المرحلة ٣-ه): جولة تشكيل ثم جولة تدقيق مستقلة، ولا يُقبل من النموذج إلا الحركات (lib/harakat.js)
const TK1 = "أنت عالم بالعربية متقن للنحو والصرف والدلالة. شكّل النص الآتي تشكيلًا تامًّا صحيحًا: اضبط أواخر الكلمات بحسب إعرابها في سياقها، وبنية الكلمات بحسب معناها في الجملة (ميّز ما يختلف ضبطه باختلاف المعنى، والمبني للمعلوم من المبني للمجهول)، وضع الشدة والتنوين، وهمزات الوصل بلا حركة، والأعلام بضبطها المشهور. لا تغيّر أي حرف ولا كلمة ولا علامة ترقيم ولا ترتيبًا، ولا تضف ولا تحذف، ولا تصحح الإملاء، وما كان مشكولًا في الأصل (الآيات والأحاديث المضبوطة) اتركه بضبطه. أعد النص المشكول وحده بلا شرح.\n\nالنص:\n";
const TK2 = "أنت مدقق نحوي وصرفي خبير. فيما يلي نص مشكول آليًّا: راجع تشكيله كلمةً كلمة وصحح كل خطأ في الإعراب أو ضبط البنية أو الشدة والتنوين بحسب السياق والمعنى. لا تغيّر حرفًا ولا كلمة ولا علامة ترقيم، ولا تضف ولا تحذف. أعد النص كاملًا مشكولًا بلا شرح.\n\nالنص:\n";
// بدائل مجانية عند تعذر Gemini (إضافة مزودين لا حسابات): Groq بمفاتيح متعددة، ثم Cloudflare AI على عامل Pages
const GROQ_KEYS = () => [process.env.GROQ_API_KEY, ...Array.from({ length: 4 }, (_, i) => process.env["GROQ_API_KEY_" + (i + 2)])].map(x => String(x || "").trim()).filter((x, i, a) => x && a.indexOf(x) === i);
const GROQ_EDIT_MODELS = () => (process.env.GROQ_EDIT_MODELS || process.env.GROQ_MODELS || "openai/gpt-oss-120b,qwen/qwen3-32b,llama-3.3-70b-versatile").split(",").map(x => x.trim()).filter(Boolean);
// إعدادات النماذج من المستودع (data/ai-models.json): يضبطها المدير من «الإدارة ← الخدمات والمفاتيح» فتسري خلال دقائق بلا إعادة نشر ولا تعديل كود؛ ومتغيرات البيئة مقدَّمة عليها
async function aiCfg() { try { return (await require("../lib/switch").json("data/ai-models.json", {})) || {}; } catch (e) { return {}; } }
const cfgList = v => Array.isArray(v) ? v : String(v || "").split(",").map(x => x.trim()).filter(Boolean);
async function editModels(extra) { const c = await aiCfg(); return [process.env.GEMINI_MODEL, c.gemini_model, ...(extra || []), "gemini-flash-latest", "gemini-flash-lite-latest"].filter((m, i, a) => m && a.indexOf(m) === i); }
async function groqFallback(sys, prompt) {
  const c = await aiCfg(), models = cfgList(c.groq_edit_models).concat(GROQ_EDIT_MODELS()).filter((m, i, a) => a.indexOf(m) === i);
  for (const key of GROQ_KEYS()) for (const model of models) {
    const r = await fetch("https://api.groq.com/openai/v1/chat/completions", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + key }, body: JSON.stringify({ model, messages: [{ role: "system", content: sys }, { role: "user", content: prompt }], temperature: 0.1, max_tokens: 16000 }) }).catch(() => null);
    if (r && r.ok) { const j = await r.json(), t = String((((j.choices || [])[0] || {}).message || {}).content || "").replace(/<think>[\s\S]*?<\/think>/g, "").trim(); if (t) return t; }
  }
  return null;
}
async function cfFallback(sys, prompt) {
  const AI = globalThis.__CF_AI; if (!AI) return null;
  try { const r = await AI.run((await aiCfg()).cf_ai_model || process.env.CF_AI_MODEL || "@cf/meta/llama-3.3-70b-instruct-fp8-fast", { messages: [{ role: "system", content: sys }, { role: "user", content: prompt }], max_tokens: 8000 }); return String((r && r.response) || "").trim() || null; } catch (e) { return null; }
}
// خبير الخدمة من سجل الخبراء (data/experts.json، lib/experts.js): يُلحق بتعليمات النظام الهويةَ المنهجية ومنهجَ الخبير وقائمة فحصه
// (دون «شكل الناتج»، فصيغة كل خدمة مقدَّمة). مفتاح «experts» يوقفه، ويبقى النص الأصلي للتعليمات كما هو.
const XMODE = { compare: "muqarin", tmag: "qass", tashkeel: "mudaqqiq", proof: "mudaqqiq", fmt: "mudaqqiq", rw: "mudaqqiq", short: "mulakhkhis", qcheck: "muqawwim" };
async function xsys(mode, base) {
  try { const SW = require("../lib/switch"); if (!XMODE[mode] || !(await SW.on("experts"))) return base; const REG = await SW.json("data/experts.json", null); if (!REG || !Array.isArray(REG.experts)) return base;
    const t = require("../lib/experts.js").prompt(REG, XMODE[mode], { noOutput: true }); return t ? base + "\n\n" + t + "\nالتزم صيغة الإخراج المطلوبة في الطلب حرفيًّا، فهي مقدَّمة على كل شكل آخر." : base; } catch (e) { return base; }
}
async function gem(models, sys, prompt) {
  let status = 502, err = "تعذر الاتصال بالخدمة الآن.";
  const gemOn = await require("../lib/switch").on("gemini");
  for (let k = 0; gemOn && k < models.length; k++) {
    let r; try {
      r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(models[k]) + ":generateContent", {
        method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
        body: JSON.stringify({ systemInstruction: { parts: [{ text: sys }] }, contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { temperature: 0.1, maxOutputTokens: 16000 } })
      });
    } catch (e) { r = null; }
    if (r && r.ok) {
      const j = await r.json(), out = ((((j.candidates || [])[0] || {}).content || {}).parts || []).filter(p => !p.thought).map(p => p.text || "").join("").trim();
      if (out) return out;
    } else if (r && r.status === 429) { status = 429; err = "نفدت الحصة المجانية مؤقتًا. جرّب بعد قليل."; }
  }
  const alt = (await groqFallback(sys, prompt)) || (await cfFallback(sys, prompt));
  if (alt) return alt;
  const e = new Error(err); e.status = status; throw e;
}
// المقارنة العلمية بين الكتب (المرحلة ٣-ج): المادة يجمعها المتصفح من نصوص الكتب بوسوم [كتاب:صفحة]، والإحالات تُقبل منها وحدها
const CMP = `أنت باحث شرعي محقق يقارن بين كتب بدقة وأمانة. أمامك مادة من {n} كتب، وكل مقطع يبدأ بوسم موضعه [المعرف:الصفحة].
المحاور المطلوبة: {axes}.{topic}
القواعد: لا تنسب إلى مؤلف إلا ما في مادته، ولا تخترع موقفًا لم يرد؛ وإن لم يتناول كتاب مسألة فقل ذلك صراحة. انقل المصطلحات بلفظها، وميّز بين قول المؤلف وما نقله عن غيره. الإحالات من الوسوم الواردة في المادة فقط بالصيغة "المعرف:الصفحة".
أخرج JSON فقط: {"summary": "خلاصة المقارنة في ٣–٥ جمل", "axes": [{"axis": "اسم المحور", "agree": [{"point": "وجه الاتفاق", "refs": ["id:p"]}], "differ": [{"point": "موضع الاختلاف", "views": [{"book": "معرف الكتاب", "view": "موقفه أو معالجته بإيجاز", "refs": ["id:p"]}]}]}], "notes": "ملحوظات منهجية أو حدود المادة"}

{books}`;
async function compare(req, res, body) {
  const books = (Array.isArray(body.books) ? body.books : []).slice(0, 6).map(b => ({ id: String(b.id || "").slice(0, 60), title: String(b.title || "").slice(0, 200), author: String(b.author || "").slice(0, 120), died: String(b.died || "").slice(0, 10), text: String(b.text || "").slice(0, 30000) }));
  if (books.length < 2) return res.status(400).json({ error: "اختر كتابين على الأقل." });
  const total = books.reduce((n, b) => n + b.text.length, 0); if (total > 60000) return res.status(400).json({ error: "المادة أكبر من الحد؛ قلّل عدد الكتب." });
  const user = await userFrom(req); if (!user) return res.status(401).json({ error: "سجّل الدخول لاستخدام الخدمة." });
  if (limited(user.id)) return res.status(429).json({ error: "بلغت حد الاستخدام في الساعة، حاول بعد قليل." });
  const axes = (Array.isArray(body.axes) ? body.axes : []).map(x => String(x).slice(0, 80)).slice(0, 8), topic = String(body.topic || "").slice(0, 200);
  const prompt = CMP.replace("{n}", books.length).replace("{axes}", axes.join("، ") || "مقارنة عامة شاملة").replace("{topic}", topic ? `\nالمسألة المتتبَّعة: «${topic}» — قارن معالجة كل كتاب لها وفق المحاور.` : "")
    .replace("{books}", books.map(b => `=== الكتاب ${b.id}: «${b.title}» — ${b.author}${b.died ? " (ت " + b.died + "هـ)" : ""} ===\n${b.text}`).join("\n\n"));
  const models = [process.env.GEMINI_COMPARE_MODEL, (await aiCfg()).gemini_compare, "gemini-pro-latest", process.env.GEMINI_MODEL, "gemini-flash-latest"].filter((m, i, a) => m && a.indexOf(m) === i);
  let out; try { out = await gem(models, await xsys("compare", "أنت باحث علمي أمين، تخرج JSON صحيحًا فقط."), prompt); } catch (e) { return res.status(e.status || 502).json({ error: e.message }); }
  let r; try { r = JSON.parse(out.replace(/^```(?:json)?\s*|\s*```$/g, "")); } catch (e) { return res.status(502).json({ error: "تعذر تنظيم النتيجة؛ أعد المحاولة." }); }
  const ok = new Set(), ids = new Set(books.map(b => b.id)); books.forEach(b => (b.text.match(/\[[^\]:\s]+:\d+\]/g) || []).forEach(t => ok.add(t.slice(1, -1))));
  const fr = a => (Array.isArray(a) ? a : []).map(String).filter(x => ok.has(x)).slice(0, 6);  // إحالة لم ترد في المادة تُحذف
  r.axes = (Array.isArray(r.axes) ? r.axes : []).map(a => ({ axis: String(a.axis || ""), agree: (a.agree || []).map(x => ({ point: String(x.point || ""), refs: fr(x.refs) })), differ: (a.differ || []).map(x => ({ point: String(x.point || ""), views: (x.views || []).filter(v => ids.has(String(v.book))).map(v => ({ book: String(v.book), view: String(v.view || ""), refs: fr(v.refs) })) })) }));
  res.setHeader("cache-control", "no-store");
  return res.status(200).json({ result: { summary: String(r.summary || ""), axes: r.axes, notes: String(r.notes || "") } });
}
// ElevenLabs لإدارة الصوتيات (المرحلة ٥): قائمة الأصوات والنماذج، وحالة الباقة، وعينة قصيرة — للمشرفين وحدهم، والمفتاح في الخادم فقط
const EL_MODELS = [["eleven_multilingual_v2", "Multilingual v2 — الأدق والأثبت للكتب الطويلة (١ رصيد/حرف)"], ["eleven_v3", "Eleven v3 — الأكثر تعبيرًا وأداءً (١ رصيد/حرف، أقل ثباتًا في النصوص الطويلة)"],
  ["eleven_turbo_v2_5", "Turbo v2.5 — توازن الجودة والسرعة (٠٫٥ رصيد/حرف)"], ["eleven_flash_v2_5", "Flash v2.5 — الأسرع والأرخص للمعاينات (٠٫٥ رصيد/حرف)"]];
async function staff(req) {
  const u = await userFrom(req); if (!u) return null; const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_ANON_KEY, tok = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  try { const r = await fetch(url + "/rest/v1/profiles?id=eq." + u.id + "&select=role,perms", { headers: { apikey: key, Authorization: "Bearer " + tok } }); const [p] = await r.json();
    return p && (["admin", "partner"].includes(p.role) || (p.role === "editor" && (p.perms || []).some(x => /audio|radio/.test(x)))) ? u : null; } catch (e) { return null; }
}
// Gemini TTS للترحيب الصوتي: مفتاح واحد من بيئة الخادم، للمشرفين وحدهم، بمعاينة تُحفظ كما هي (لا توليد ثانٍ)
const GT_STYLE = { warm: "Read the following Arabic text aloud in a warm, welcoming and slow voice, with clear pauses. Do not read this instruction: ", enthusiastic: "Read the following Arabic text aloud in a warm, enthusiastic and slow voice, with clear pauses. Do not read this instruction: ", calm: "Read the following Arabic text aloud in a calm, composed and slow voice. Do not read this instruction: ", plain: "" };
const GT_VOICES = ["Enceladus", "Charon", "Iapetus", "Kore", "Orus", "Puck", "Fenrir", "Aoede", "Zephyr", "Algieba"];
async function gtts(req, res, body) {
  const key = process.env.GEMINI_API_KEY; if (!key) return res.status(503).json({ error: "لم يُضبط مفتاح Gemini على الخادم." });
  const u = await staff(req); if (!u) return res.status(403).json({ error: "لإدارة الصوتيات فقط." });
  if (String(body.op || "") !== "speak") return res.status(400).json({ error: "عملية غير معروفة" });
  if (limited("gt:" + u.id)) return res.status(429).json({ error: "بلغت حد التوليد في الساعة." });
  const text = String(body.text || "").trim().slice(0, 400), voice = GT_VOICES.includes(body.voice) ? body.voice : "Enceladus", style = GT_STYLE[body.style] != null ? GT_STYLE[body.style] : GT_STYLE.warm; if (!text) return res.status(400).json({ error: "النص مطلوب." });
  try {
    const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent", { method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": key }, body: JSON.stringify({ contents: [{ parts: [{ text: style + text }] }], generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } } }) });
    if (!r.ok) return res.status(r.status === 429 ? 429 : 502).json({ error: r.status === 429 ? "نفدت حصة Gemini المجانية الآن؛ جرّب لاحقًا." : "Gemini: " + (await r.text()).slice(0, 160) });
    const j = await r.json(), d = (((j.candidates || [])[0] || {}).content || {}).parts; const b64 = d && d[0] && d[0].inlineData && d[0].inlineData.data; if (!b64) return res.status(502).json({ error: "لم يرجع Gemini صوتًا." });
    const pcm = Uint8Array.from(atob(b64), ch => ch.charCodeAt(0)), n = pcm.length, h = new Uint8Array(44), dv = new DataView(h.buffer), W = (o, s) => { for (let k = 0; k < s.length; k++) h[o + k] = s.charCodeAt(k) };
    W(0, "RIFF"); dv.setUint32(4, 36 + n, true); W(8, "WAVE"); W(12, "fmt "); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true); dv.setUint32(24, 24000, true); dv.setUint32(28, 48000, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true); W(36, "data"); dv.setUint32(40, n, true);
    const out = new Uint8Array(44 + n); out.set(h, 0); out.set(pcm, 44); let bin = ""; for (let k = 0; k < out.length; k += 0x8000) bin += String.fromCharCode.apply(null, out.subarray(k, k + 0x8000));
    res.setHeader("cache-control", "no-store"); return res.status(200).json({ audio: "data:audio/wav;base64," + btoa(bin), chars: text.length, model: "gemini-2.5-flash-preview-tts" });
  } catch (e) { return res.status(502).json({ error: "تعذر الاتصال بـGemini." }); }
}
async function eleven(req, res, body) {
  const key = process.env.ELEVENLABS_API_KEY; if (!key) return res.status(503).json({ error: "لم يُضبط مفتاح ElevenLabs على الخادم (ELEVENLABS_API_KEY)." });
  const u = await staff(req); if (!u) return res.status(403).json({ error: "لإدارة الصوتيات فقط." });
  const H = { "xi-api-key": key, "content-type": "application/json" }, op = String(body.op || "");
  try {
    if (op === "status") { const r = await fetch("https://api.elevenlabs.io/v1/user/subscription", { headers: H }), j = await r.json(); return res.status(r.ok ? 200 : 502).json({ tier: j.tier, used: j.character_count, limit: j.character_limit, reset: j.next_character_count_reset_unix, models: EL_MODELS }); }
    if (op === "voices") { const r = await fetch("https://api.elevenlabs.io/v2/voices?page_size=100&include_total_count=false", { headers: H }), j = await r.json();
      return res.status(r.ok ? 200 : 502).json({ voices: (j.voices || []).map(v => ({ id: v.voice_id, name: v.name, cat: v.category, lang: ((v.labels || {}).language || (v.verified_languages || []).map(x => x.language).join(",") || ""), accent: (v.labels || {}).accent || "", gender: (v.labels || {}).gender || "", desc: (v.labels || {}).description || v.description || "", preview: v.preview_url })), models: EL_MODELS }); }
    if (op === "preview") {
      if (limited("el:" + u.id)) return res.status(429).json({ error: "بلغت حد المعاينات في الساعة." });
      const text = String(body.text || "").slice(0, 400), vid = String(body.voice || "").replace(/[^\w]/g, ""), o = body.settings || {}; if (!text || !vid) return res.status(400).json({ error: "النص والصوت مطلوبان." });
      const model = EL_MODELS.some(m => m[0] === o.model) ? o.model : "eleven_flash_v2_5";
      const r = await fetch("https://api.elevenlabs.io/v1/text-to-speech/" + vid + "?output_format=mp3_44100_64", { method: "POST", headers: H, body: JSON.stringify({ text, model_id: model, ...(model.includes("v2_5") ? { language_code: "ar" } : {}), voice_settings: { stability: +o.stability || 0.55, similarity_boost: +o.similarity || 0.8, style: +o.style || 0, speed: +o.speed || 1, use_speaker_boost: o.boost !== false } }) });
      if (!r.ok) return res.status(502).json({ error: "ElevenLabs: " + (await r.text()).slice(0, 200) });
      const buf = new Uint8Array(await r.arrayBuffer()); let bin = ""; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
      res.setHeader("cache-control", "no-store"); return res.status(200).json({ audio: "data:audio/mpeg;base64," + btoa(bin), chars: text.length, model });
    }
    if (op === "speak") {  // الترحيب الصوتي: تحويل نص قصير مرة واحدة بجودة كاملة (يحفظه المشرف ملفًا ثابتًا)
      if (limited("elsp:" + u.id)) return res.status(429).json({ error: "بلغت حد التحويل في الساعة." });
      const text = String(body.text || "").trim().slice(0, 400), vid = String(body.voice || "").replace(/[^\w]/g, ""); if (!text || !vid) return res.status(400).json({ error: "النص والصوت مطلوبان." });
      const sr = await fetch("https://api.elevenlabs.io/v1/user/subscription", { headers: H }), sj = sr.ok ? await sr.json() : null;
      if (sj && sj.character_count + text.length > Math.min(9000, sj.character_limit)) return res.status(402).json({ error: "يتجاوز السقف الشهري للأحرف المجانية." });
      const r = await fetch("https://api.elevenlabs.io/v1/text-to-speech/" + vid + "?output_format=mp3_44100_128", { method: "POST", headers: H, body: JSON.stringify({ text, model_id: "eleven_multilingual_v2", language_code: "ar", voice_settings: { stability: 0.5, similarity_boost: 0.75, style: 0.2 } }) });
      if (!r.ok) return res.status(502).json({ error: "ElevenLabs: " + (await r.text()).slice(0, 200) });
      const buf = new Uint8Array(await r.arrayBuffer()); let bin = ""; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
      res.setHeader("cache-control", "no-store"); return res.status(200).json({ audio: "data:audio/mpeg;base64," + btoa(bin), chars: text.length, model: "eleven_multilingual_v2" });
    }
    return res.status(400).json({ error: "عملية غير معروفة" });
  } catch (e) { return res.status(502).json({ error: "تعذر الاتصال بـElevenLabs." }); }
}
// «استوديو تحت العشرين» (talamag.js): يصوغ فقرة بتصميم مختار وعنوان جاذب بأسلوب الشباب من نص يلصقه المشرف أو موضوع يكتبه.
// النصوص الشرعية لا تُخترع: من النص المرفق وحده؛ وبلا نص يكتب توجيهًا تربويًا عامًا بلا آيات ولا أحاديث ولا أحكام.
const TMAG_D = {
  cards: '"items": [{"h": "عنوان بطاقة قصير", "txt": "نص البطاقة"}] (٢–٤ بطاقات)',
  rule: '"txt": "القاعدة في جملة", "red": "سطر ختامي لافت"',
  poster: '"kicker": "كلمة فوق العنوان", "h": "عنوان الملصق", "paras": ["فقرة", "فقرة"], "quote": "عبارة بارزة من النص إن وُجدت", "qref": "قائلها أو مصدرها كما في النص", "foot": "سطر ختامي"',
  ask: '"q": "سؤال الشباب", "items": ["خطوة أو نقطة", "…"] (٣–٧ نقاط)',
  tips: '"items": ["نصيحة قصيرة", "…"] (٤–٦)',
  rukn: '"txt": "نص الفقرة في ٣–٦ أسطر"',
  fix: '"items": [["الخطأ الشائع", "الصواب"]] (٣–٥)'
};
async function tmag(req, res, body) {
  const user = await userFrom(req); if (!user) return res.status(401).json({ error: "سجّل الدخول لاستخدام الاستوديو." });
  if (limited(user.id)) return res.status(429).json({ error: "بلغت حد الاستخدام في الساعة، حاول بعد قليل." });
  const d = TMAG_D[body.design] ? body.design : "rukn", text = String(body.text || "").trim().slice(0, 6000), topic = String(body.topic || "").trim().slice(0, 300);
  if (!text && !topic) return res.status(400).json({ error: "اكتب موضوعًا أو الصق نصًا." });
  const prompt = `أنت محرر مبدع لمجلة «تحت العشرين» الإسلامية السلفية للشباب (١٢–٢٠ سنة). صغ فقرة بتصميم «${d}» بأسلوب شبابي مشوّق، فصيح أو قريب من الفصحى، جمل قصيرة، بلا مبالغة ولا عامية مبتذلة.
${text ? "المادة (التزمها: لا تضف معلومة شرعية ليست فيها، وانقل الآيات والأحاديث وأقوال العلماء بلفظها كما وردت فيها، ولا تغيّر حكمًا):\n" + text : "الموضوع: " + topic + "\nلا يوجد نص مرفق: فاكتب توجيهًا تربويًا عمليًا عامًا، ولا تذكر أي آية ولا حديث ولا أثر ولا حكم شرعي ولا تنسب قولًا لأحد."}
${topic && text ? "زاوية العرض المطلوبة: " + topic : ""}
أخرج JSON فقط: {"title": "اسم الفقرة (مثل: قاعدة، كبسولة النجاح، حكاية صورة…)", "hl": "عنوان جاذب ٢–٦ كلمات", "hook": "جملة مدخل حتى ٢٥ كلمة", ${TMAG_D[d]}}`;
  const models = await editModels();
  let out; try { out = await gem(models, await xsys("tmag", "أنت محرر أمين مبدع، تخرج JSON صحيحًا فقط."), prompt); } catch (e) { return res.status(e.status || 502).json({ error: e.message }); }
  let r; try { r = JSON.parse(out.replace(/^```(?:json)?\s*|\s*```$/g, "")); } catch (e) { return res.status(502).json({ error: "تعذر تنظيم النتيجة؛ أعد المحاولة." }); }
  res.setHeader("cache-control", "no-store");
  return res.status(200).json({ block: Object.assign({}, r, { t: d }) });
}
module.exports = async (req, res) => {
  if (req.method === "POST" && await require("../lib/switch").stopped("edit", res, "التنسيق وإعادة الصياغة")) return;
  if (req.method !== "POST") return res.status(405).json({ error: "POST فقط" });
  if (!process.env.GEMINI_API_KEY) return res.status(503).json({ error: "لم يُضبط مفتاح الذكاء الاصطناعي على الخادم بعد." });
  const body = typeof req.body === "string" ? (() => { try { return JSON.parse(req.body); } catch (e) { return {}; } })() : (req.body || {});
  if (body.mode === "compare") return compare(req, res, body);
  if (body.mode === "gtts") return gtts(req, res, body);
  if (body.mode === "eleven") return eleven(req, res, body);
  if (body.mode === "tmag") return tmag(req, res, body);
  const mode = MODES[body.mode] || body.mode === "tashkeel" ? body.mode : "", text = String(body.text || "").trim();
  if (!mode) return res.status(400).json({ error: "اختر نوع الخدمة." });
  if (text.length < 20) return res.status(400).json({ error: "النص قصير جدًا." });
  if (text.length > 12000) return res.status(400).json({ error: "الحد ١٢٠٠٠ حرف في المرة الواحدة؛ قسّم النص." });
  const user = await userFrom(req);
  if (!user) return res.status(401).json({ error: "سجّل الدخول لاستخدام الخدمة." });
  if (limited(user.id)) return res.status(429).json({ error: "بلغت حد الاستخدام في الساعة، حاول بعد قليل." });
  const models = await editModels();
  if (mode === "tashkeel") {
    const H = require("../lib/harakat");
    try {
      const sys = "أنت عالم بالعربية ونحوها وصرفها، تضبط النصوص الشرعية والحديثية واللغوية والأدبية ضبطًا دقيقًا دون أن تغيّر حرفًا منها.";
      const xs = await xsys("tashkeel", sys), one = H.transfer(text, await gem(models, xs, TK1 + text));
      let fin = one; try { const two = H.transfer(text, await gem(models, xs, TK2 + one.text)); if (two.cover >= one.cover * 0.95) fin = two; } catch (e) { }  // جولة التدقيق اختيارية إن نفدت الحصة
      res.setHeader("cache-control", "no-store");
      return res.status(200).json({ text: body.part ? H.partial(fin.text, text) : fin.text, mode, cover: Math.round(fin.cover * 100) });
    } catch (e) { return res.status(e.status || 502).json({ error: e.message }); }
  }
  try { const out = await gem(models, await xsys(mode, "أنت محرر لغوي متقن للنصوص الشرعية العربية. " + RULES), MODES[mode] + "\n\nالنص:\n" + text);
    res.setHeader("cache-control", "no-store");
    return res.status(200).json({ text: out, mode });
  } catch (e) { return res.status(e.status || 502).json({ error: e.message }); }
};
