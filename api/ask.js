// «اسأل المكتبة» — وسيط خفيف بين المتصفح وGemini (الإصدار ٢، ٣٠ أكتوبر ٢٠٢٦).
// البحث في نصوص المكتبة يجري في المتصفح على الفهرس المقلوب (data/sx)، والخادم لا يحمّل شيئًا من النصوص:
// يتلقى المحادثة (بصيغة Gemini مع نتائج الأدوات)، ويضيف تعليمات المساعد وتعريف الأدوات من search.js،
// ويبث نص النموذج، أو يعيد طلبات الأدوات ليُنفذها المتصفح ثم يرسل جولة جديدة.
// متغيرات البيئة: GEMINI_API_KEY (مجاني من Google AI Studio)، GEMINI_MODEL اختياري،
// SUPABASE_URL وSUPABASE_ANON_KEY لقصر الخدمة على الأعضاء، SDSL_HOURLY_LIMIT (أسئلة العضو في الساعة، الافتراضي ٢٠).
// محرك ثانٍ: Claude من Anthropic (ANTHROPIC_API_KEY في متغيرات الخادم، وASK_CLAUDE_MODEL اختياري)؛ يعمل أولًا متى وُجد مفتاحه
// ومفتاح «ask_claude» غير موقوف، وGemini بديله عند تعذره. المحادثة تصل بصيغة Gemini وتُترجم هنا، ورد Claude الكامل
// (ومنه كتل التفكير) يُعاد إلى المتصفح جزءًا معتمًا {cl} ليُرسل كما هو في الجولة التالية.
require("../search.js");
const S = globalThis.SDSLSearch;
// حارس الأمان والنطاق والتكلفة (خطة ١٣ ديسمبر ٢٠٢٦): lib/ask-guard.js، واختباره tools/test-ask-guard.js
const AG = require("../lib/ask-guard.js");
const hits = new Map();
function limited(id, first, lim) {
  const now = Date.now(), win = 36e5, max = +(lim || process.env.SDSL_HOURLY_LIMIT || 20), arr = (hits.get(id) || []).filter(t => now - t.at < win);
  const q = arr.filter(t => t.first).length, all = arr.length;
  if (first && q >= max) return true;
  if (all >= max * 10) return true;                     // جولات الأدوات كذلك محدودة
  arr.push({ at: now, first: !!first }); hits.set(id, arr); return false;
}
async function userFrom(req) {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_ANON_KEY, tok = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!url || !key || !tok) return null;
  try { const r = await fetch(url + "/auth/v1/user", { headers: { apikey: key, Authorization: "Bearer " + tok } }); if (!r.ok) return null; const u = await r.json(); return u && u.id ? { id: u.id } : null; } catch (e) { return null; }
}
function clean(sc) { const o = JSON.parse(JSON.stringify(sc)); (function f(x) { if (x && typeof x === "object") { if (Array.isArray(x.enum)) { x.enum = x.enum.filter(v => v !== ""); if (!x.enum.length) delete x.enum; } Object.values(x).forEach(f); } })(o); if (o.properties && !Object.keys(o.properties).length) return undefined; return o; }
const TOOLS = () => [{ functionDeclarations: S.TOOLS.map(t => Object.assign({ name: t.name, description: t.description }, clean(t.input_schema) ? { parameters: clean(t.input_schema) } : {})) }];
// صورة صفحة كتاب من مخزننا (ق-٥٩): لا يُقبل إلا رابط موقَّع أصدره api/pages لصورة صفحة، فالإذن تحقق هناك والخادم لا يجلب من غير المخزن
function pageImgOk(u) {
  const acc = (process.env.R2_ACCOUNT_ID || "").trim(), bk = (process.env.R2_BUCKET || "").trim(); if (!acc || !bk || typeof u !== "string" || u.length > 2000) return false;
  try { const x = new URL(u); return x.protocol === "https:" && x.host === acc + ".r2.cloudflarestorage.com" && x.pathname.startsWith("/" + bk + "/books/") && /^[\w-]+\/p\d{4,5}\.webp$/.test(x.pathname.slice(bk.length + 8)) && x.searchParams.has("X-Amz-Signature"); } catch (e) { return false; }
}
// تُستبدل الإشارة بالصورة نفسها (أو بالتنبيه إن تعذر جلبها أو كان المحرك لا يقرأ الصور)
async function withPageImgs(contents, see) {
  let left = 3;
  return Promise.all(contents.map(async c => !c.parts.some(p => p.pimg) ? c : { role: c.role, parts: (await Promise.all(c.parts.map(async p => {
    if (!p.pimg) return [p]; let d = "";
    if (see && left-- > 0) try { const r = await fetch(p.pimg.u, { redirect: "error", signal: AbortSignal.timeout(8000) }); if (r.ok) { const a = await r.arrayBuffer(); if (a.byteLength < 2.5e6) d = Buffer.from(a).toString("base64"); } } catch (e) { }
    return d ? [{ text: "صورة الصفحة " + p.pimg.ref + " من الكتاب المطبوع، وهي المرجع في لفظها لا النص الآلي أعلاه. اقرأ منها، وانقل بحروفها بين «»، وأحل إلى [[" + p.pimg.ref + "]]:" }, { inlineData: { mimeType: "image/webp", data: d } }]
      : [{ text: "تعذر إرفاق صورة الصفحة " + p.pimg.ref + ": استفد من معنى نصها الآلي ولخصه بصياغتك مع الإحالة، ولا تضع لفظه بين «»." }];
  }))).flat() }));
}
// صيغة المحادثة الواردة من المتصفح: أدوار user/model وأجزاء text/functionCall/functionResponse فقط، بحدود للحجم
function sanitize(contents) {
  if (!Array.isArray(contents) || !contents.length || contents.length > 40) return null;
  let size = 0; const out = [];
  for (const c of contents) {
    if (!c || (c.role !== "user" && c.role !== "model") || !Array.isArray(c.parts)) return null;
    const parts = [];
    for (const p of c.parts.slice(0, 16)) {
      if (typeof p.text === "string") parts.push(Object.assign({ text: p.text.slice(0, 14000) }, p.thoughtSignature ? { thoughtSignature: String(p.thoughtSignature).slice(0, 20000) } : {}));
      else if (p.functionCall && typeof p.functionCall.name === "string") parts.push(Object.assign({ functionCall: { name: p.functionCall.name, args: p.functionCall.args || {} } }, p.functionCall.id ? {} : {}, p.thoughtSignature ? { thoughtSignature: String(p.thoughtSignature).slice(0, 20000) } : {}));
      else if (p.inlineData && c.role === "user" && /^(image\/(png|jpeg|webp|gif)|application\/pdf|audio\/[a-z0-9.+-]+|text\/plain)$/.test(String(p.inlineData.mimeType)) && typeof p.inlineData.data === "string" && p.inlineData.data.length < 9e6) parts.push({ inlineData: { mimeType: p.inlineData.mimeType, data: p.inlineData.data } });
      else if (p.pimg && c.role === "user" && pageImgOk(p.pimg.u) && /^[\w-]{1,80}:\d{1,5}$/.test(String(p.pimg.ref))) parts.push({ pimg: { u: String(p.pimg.u), ref: String(p.pimg.ref) } });
      else if (p.functionResponse && typeof p.functionResponse.name === "string") parts.push({ functionResponse: { name: p.functionResponse.name, response: p.functionResponse.response || {} } });
      else if (Array.isArray(p.cl) && c.role === "model" && JSON.stringify(p.cl).length < 300000) { const cl = p.cl.filter(b => b && ["text", "thinking", "redacted_thinking", "tool_use", "fallback"].includes(b.type)); if (cl.length) parts.push({ cl }); }
    }
    if (!parts.length) return null;
    size += JSON.stringify(parts).length; out.push({ role: c.role, parts });
  }
  if (size > 20e6 || out[0].role !== "user") return null;
  return out;
}
// ---------- Groq (مجاني، واجهة متوافقة مع OpenAI): بديل عن Gemini، ومراجع لغوي للجواب ----------
const GROQ_MODELS = () => (process.env.GROQ_MODELS || "openai/gpt-oss-120b,qwen/qwen3.8-27b,openai/gpt-oss-20b").split(",").map(x => x.trim()).filter(Boolean);
async function groqChat(body, ms) {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms || 60000);
  try {
    for (const model of GROQ_MODELS()) {
      const r = await fetch("https://api.groq.com/openai/v1/chat/completions", { method: "POST", signal: ac.signal, headers: { "content-type": "application/json", authorization: "Bearer " + process.env.GROQ_API_KEY, "user-agent": "dawahlibrary-ask/1.0 (+https://dawahlibrary.org)", accept: "application/json" }, body: JSON.stringify(Object.assign({ model }, body)) }).catch(() => null);
      if (r && r.ok) { const j = await r.json(); const ch = (j.choices || [])[0] || null; if (ch) ch.model = j.model || model; return ch; }
      if (r) console.error("groq", model, r.status, (await r.text().catch(() => "")).slice(0, 160));
    }
  } finally { clearTimeout(t); }
  return null;
}
function toOpenAI(system, contents) {
  const msgs = [{ role: "system", content: system }]; let ids = [];
  contents.forEach((c, ci) => {
    const ps = c.parts.filter(p => !p.cl);
    if (c.role === "model") {
      const tc = ps.filter(p => p.functionCall).map((p, i) => ({ id: "c" + ci + "_" + i, type: "function", function: { name: p.functionCall.name, arguments: JSON.stringify(p.functionCall.args || {}) } }));
      ids = tc.map(x => x.id); const text = ps.filter(p => p.text).map(p => p.text).join("");
      if (text || tc.length) msgs.push(Object.assign({ role: "assistant", content: text || null }, tc.length ? { tool_calls: tc } : {}));
    } else {
      let k = 0; ps.forEach(p => { if (p.text) msgs.push({ role: "user", content: p.text }); else if (p.functionResponse && ids[k]) msgs.push({ role: "tool", tool_call_id: ids[k++], content: JSON.stringify((p.functionResponse.response || {}).result ?? {}).slice(0, 20000) }); });
      ids = [];
    }
  });
  return msgs;
}
async function viaGroq(system, contents, body, deep, send, meta) {
  const ch = await groqChat({ messages: toOpenAI(system, contents), tools: body.last ? undefined : CL_TOOLS().map(t => ({ type: "function", function: { name: t.name, description: t.description, parameters: t.input_schema } })), max_tokens: deep ? 8000 : 4000, temperature: 0.3 }, 90000);
  const m = ch && ch.message; if (!m) return false;
  if (m.content) send({ t: "text", v: m.content.replace(/<think>[\s\S]*?<\/think>/g, "").trim() });
  const tc = (m.tool_calls || []).map(x => { let a = {}; try { a = JSON.parse(x.function.arguments || "{}"); } catch (e) { } return { name: x.function.name, args: a }; });
  if (tc.length) send({ t: "calls", calls: tc, parts: (m.content ? [{ text: m.content }] : []).concat(tc.map(c => ({ functionCall: c }))) });
  send({ t: "done", engine: "groq", model: ch.model || "" }); if (meta) send({ t: "meta", ms: Date.now() - meta.t0 }); return true;
}
// المراجعة اللغوية للجواب النهائي: تحسين الفصاحة والترقيم والتنسيق وحده؛ وتُرفض إن غيّرت نقلًا «…» أو رابطًا [[…]]
async function review(text) {
  if (!process.env.GROQ_API_KEY || text.length < 250 || !(await require("../lib/switch").on("ask_review"))) return null;
  const ch = await groqChat({ messages: [{ role: "system", content: "أنت مدقق لغوي عربي. حسّن لغة النص التالي: الفصاحة، وسلامة النحو والإملاء، وعلامات الترقيم، وتنسيق Markdown (العناوين والقوائم). لا تغيّر المعنى ولا الأحكام ولا الترتيب، ولا تحذف شيئًا ولا تضف معلومة. انقل كل ما بين «» وكل [[...]] وكل آية وحديث بلفظه حرفًا بحرف. أخرج النص المحسَّن وحده بلا مقدمة." }, { role: "user", content: text }], max_tokens: 6000, temperature: 0.1 }, 15000);
  let out = ch && ch.message && ch.message.content; if (!out) return null;
  out = out.replace(/<think>[\s\S]*?<\/think>/g, "").trim();
  const keep = s => (s.match(/«[^»]{3,}»|\[\[[^\]]+\]\]|﴿[^﴾]+﴾/g) || []);
  if (keep(text).some(q => !out.includes(q)) || out.length < text.length * 0.8 || out.length > text.length * 1.3) return null;
  return out;
}
// Workers AI: صيغ بحث بديلة للسؤال الأول (مرادفات ومصطلحات) تُضاف إلى التعليمات
async function expand(q) {
  const AI = globalThis.__CF_AI; if (!AI || !q || !(await require("../lib/switch").on("ask_expand"))) return "";
  try {
    const run = AI.run(process.env.CF_AI_MODEL || "@cf/meta/llama-3.3-70b-instruct-fp8-fast", { messages: [{ role: "system", content: "أعطِ ٥ صيغ بحث عربية قصيرة (مرادفات، ومصطلحات فقهية أو حديثية، وألفاظ قرآنية) تفيد في البحث عن جواب السؤال في كتب شرعية. سطر لكل صيغة، بلا ترقيم ولا شرح." }, { role: "user", content: q.slice(0, 600) }], max_tokens: 120 });
    const r = await Promise.race([run, new Promise(ok => setTimeout(() => ok(null), 5000))]);
    const t = String((r && (r.response || r.result && r.result.response)) || "").split("\n").map(x => x.replace(/^[-*\d.)\s]+/, "").trim()).filter(x => x && x.length < 60).slice(0, 5);
    return t.length ? "\nصيغ بحث مقترحة (استعن بها مع صيغك): " + t.join("، ") : "";
  } catch (e) { return ""; }
}

// ---------- Claude ----------
const CL_TOOLS = () => S.TOOLS.map(t => ({ name: t.name, description: t.description, input_schema: clean(t.input_schema) || { type: "object", properties: {} } }));
// صيغة Gemini ← رسائل Claude: نص المستخدم، وطلبات الأدوات tool_use بمعرّفات ثابتة، ونتائجها tool_result بالترتيب نفسه
function toClaude(contents) {
  const msgs = []; let lastIds = [];
  contents.forEach((c, ci) => {
    if (c.role === "model") {
      const cl = c.parts.find(p => p.cl);
      const content = cl ? cl.cl : c.parts.map((p, pi) => p.text ? { type: "text", text: p.text } : p.functionCall ? { type: "tool_use", id: "g" + ci + "_" + pi, name: p.functionCall.name, input: p.functionCall.args || {} } : null).filter(Boolean);
      lastIds = content.filter(b => b.type === "tool_use").map(b => b.id);
      if (content.length) msgs.push({ role: "assistant", content });
    } else {
      let k = 0; const content = c.parts.map(p => p.inlineData ? (/^image\//.test(p.inlineData.mimeType) ? { type: "image", source: { type: "base64", media_type: p.inlineData.mimeType, data: p.inlineData.data } } : p.inlineData.mimeType === "application/pdf" ? { type: "document", source: { type: "base64", media_type: "application/pdf", data: p.inlineData.data } } : null) : p.text ? { type: "text", text: p.text } : p.functionResponse && lastIds[k] ? { type: "tool_result", tool_use_id: lastIds[k++], content: JSON.stringify((p.functionResponse.response || {}).result ?? p.functionResponse.response ?? {}).slice(0, 30000) } : null).filter(Boolean);
      if (content.length) msgs.push({ role: "user", content });
      lastIds = [];
    }
  });
  return msgs;
}
let AnthropicCtor = null;
function claudeClient() { if (!AnthropicCtor) { const m = require("@anthropic-ai/sdk"); AnthropicCtor = m.default || m.Anthropic || m; } return new AnthropicCtor({ apiKey: process.env.ANTHROPIC_API_KEY, maxRetries: 1 }); }
// يعيد true إن أجاب (أو أنهى الجولة)، وfalse إن تعذر قبل أي نص فيُجرَّب Gemini
async function viaClaude(system, contents, body, deep, send, meta) {
  let sent = false;
  try {
    const stream = claudeClient().beta.messages.stream({
      model: process.env.ASK_CLAUDE_MODEL || "claude-opus-5-5",
      max_tokens: deep ? +(process.env.ASK_CLAUDE_MAX_DEEP || 16000) : +(process.env.ASK_CLAUDE_MAX || 8000),  // سقف الجواب (ومعه التفكير)
      system,
      messages: toClaude(contents),
      tools: body.last ? undefined : CL_TOOLS(),
      output_config: { effort: deep ? "high" : "medium" },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
    });
    for await (const ev of stream) {
      if (ev.type === "content_block_delta" && ev.delta && ev.delta.type === "text_delta" && ev.delta.text) { sent = true; send({ t: "text", v: ev.delta.text }); }
    }
    const msg = await stream.finalMessage();
    if (meta && meta.uid) AG.record(meta.uid, { usd: +AG.claudeUsd(msg.model || process.env.ASK_CLAUDE_MODEL || "claude-opus-5-5", msg.usage).toFixed(5), e: "claude" });  // تكلفة الجولة لسقف الإنفاق
    if (msg.stop_reason === "refusal") { if (!sent) return false; send({ t: "done" }); return true; }
    const uses = msg.content.filter(b => b.type === "tool_use");
    if (uses.length) {
      const text = msg.content.filter(b => b.type === "text").map(b => b.text).join("");
      const parts = (text ? [{ text }] : []).concat(uses.map(b => ({ functionCall: { name: b.name, args: b.input || {} } })), [{ cl: msg.content }]);
      send({ t: "calls", calls: uses.map(b => ({ name: b.name, args: b.input || {} })), parts });
    }
    send({ t: "done", engine: "claude", model: process.env.ASK_CLAUDE_MODEL || "claude-opus-5-5" }); if (meta) send({ t: "meta", ms: Date.now() - meta.t0 });
    return true;
  } catch (e) {
    console.error("claude", e && (e.status || "") , e && e.message);
    if (sent) { send({ t: "done" }); return true; }
    return false;
  }
}


// ---------- إعدادات المساعد وصلاحيات الأعضاء (data/ask-config.json + profiles.role/perms) ----------
const SW = () => require("../lib/switch");
async function profileOf(req, user) {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_ANON_KEY, tok = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!user || !url) return { role: "guest", perms: [] };
  try { const r = await fetch(url + "/rest/v1/profiles?select=role,perms&id=eq." + encodeURIComponent(user.id), { headers: { apikey: key, Authorization: "Bearer " + tok } }); const j = r.ok ? await r.json() : []; return { role: (j[0] && j[0].role) || "member", perms: (j[0] && j[0].perms) || [] }; } catch (e) { return { role: "member", perms: [] }; }
}
const STAFF = r => /^(admin|partner|editor)$/.test(r);
function allowed(cfg, feat, prof, perm) { const v = ((cfg && cfg.features) || {})[feat] || "perm"; if (v === "off") return false; if (v === "all") return prof.role !== "guest" || feat === "stt"; if (STAFF(prof.role)) return true; if (v === "staff") return false; return (prof.perms || []).includes(perm); }
// تفريغ الصوت إلى نص (البحث الصوتي، وأسئلة المساعد المسجلة، والملفات الصوتية المرفوعة)
async function sttGemini(b64, mime, hint) {
  if (!(await require("../lib/switch").on("gemini"))) return "";
  const prompt = "فرّغ الكلام العربي في هذا التسجيل حرفيًّا بدقة عالية، بالإملاء الصحيح للمصطلحات الشرعية والعلمية وأسماء الكتب والأعلام (مثل: صلى الله عليه وسلم، رضي الله عنه، ابن تيمية، صحيح البخاري). أخرج النص وحده بلا مقدمة." + (hint ? "\nسياق مساعد: " + String(hint).slice(0, 300) : "");
  for (const m of [process.env.GEMINI_MODEL, "gemini-flash-latest", "gemini-flash-lite-latest"].filter(Boolean)) {
    const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + m + ":generateContent", { method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY }, body: JSON.stringify({ contents: [{ role: "user", parts: [{ inlineData: { mimeType: mime, data: b64 } }, { text: prompt }] }], generationConfig: { temperature: 0 } }) }).catch(() => null);
    if (r && r.ok) { const j = await r.json(); const t = ((((j.candidates || [])[0] || {}).content || {}).parts || []).map(p => p.text || "").join("").trim(); if (t) return t; }
  }
  return "";
}
// البحث الصوتي أولًا عبر Groq Whisper (turbo: حصة نموذج مستقلة عن whisper-large-v3 المخصص لتفريغ الدروس)، بسقف صغير: مقطع قصير فقط
// (≈٣٠ ث: حدّ حجم) وميزانية يومية تقريبية لكل عامل؛ ما زاد أو فشل يرجع إلى Gemini. الحد لكل زائر في الساعة يطبّقه limited().
const STT_GROQ_MAX_B64 = 640e3, STT_DAY = { d: "", n: 0 };
async function sttGroq(b64, mime) {
  const keys = [process.env.GROQ_API_KEY, process.env.GROQ_API_KEY_2].map(x => String(x || "").trim()).filter(Boolean); if (!keys.length || b64.length > STT_GROQ_MAX_B64) return "";
  const day = new Date().toISOString().slice(0, 10); if (STT_DAY.d !== day) { STT_DAY.d = day; STT_DAY.n = 0; } if (STT_DAY.n >= +(process.env.STT_GROQ_DAY || 400)) return "";
  STT_DAY.n++;
  const ext = /mp4|m4a|aac/.test(mime) ? "m4a" : /ogg/.test(mime) ? "ogg" : /wav/.test(mime) ? "wav" : /mpeg|mp3/.test(mime) ? "mp3" : "webm";
  const fd = new FormData(); fd.append("file", new Blob([Buffer.from(b64, "base64")], { type: mime }), "a." + ext); fd.append("model", process.env.STT_GROQ_MODEL || "whisper-large-v3-turbo"); fd.append("language", "ar"); fd.append("response_format", "json"); fd.append("temperature", "0");
  try { const r = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", { method: "POST", headers: { authorization: "Bearer " + keys[0] }, body: fd, signal: AbortSignal.timeout(20000) }); if (!r.ok) return ""; const j = await r.json(); return String(j.text || "").trim(); } catch (e) { return ""; }
}
// المصادر الخارجية: بحث Google المؤسَّس وقراءة الروابط (Gemini) مقصورًا على المواقع التي اختارها العضو أو أذنت بها الإدارة
async function webContext(q, web, cfg) {
  if (!process.env.GEMINI_API_KEY || !q) return "";
  if (!(await require("../lib/switch").on("gemini"))) return "";
  const okDom = d => cfg.webAnyDomain || (cfg.webDomains || []).some(x => d === x || d.endsWith("." + x));
  const urls = (web.urls || []).filter(u => /^https?:\/\//.test(u)).slice(0, 5).filter(u => { try { return okDom(new URL(u).hostname.replace(/^www\./, "")); } catch (e) { return false; } });
  const sites = (web.sites || []).map(x => String(x).replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0]).filter(okDom).slice(0, 6);
  if (!urls.length && !sites.length) return "";
  const prompt = "ابحث عن جواب السؤال التالي في المصادر المحددة فقط، وانقل النصوص المهمة بألفاظها بين «» مع رابط كل نقل واسم الموقع، ثم ملخصًا قصيرًا. لا تضف من عندك.\nالسؤال: " + q.slice(0, 1500) + (sites.length ? "\nالمواقع: " + sites.map(x => "site:" + x).join(" OR ") : "") + (urls.length ? "\nالروابط: " + urls.join("\n") : "");
  try { const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + (process.env.GEMINI_WEB_MODEL || "gemini-flash-latest") + ":generateContent", { method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY }, body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }], tools: [{ google_search: {} }, { url_context: {} }], generationConfig: { temperature: 0.2, maxOutputTokens: 3000 } }) });
    if (!r.ok) return ""; const j = await r.json(), t = ((((j.candidates || [])[0] || {}).content || {}).parts || []).map(p => p.text || "").join("").trim();
    return t ? "\n\nنتائج من مصادر خارجية اختارها العضو (ليست من المكتبة؛ إذا نقلت منها فاذكر اسم الموقع ورابطه صراحةً، ولا تحِلها بصيغة [[...]]، وميّزها عن نصوص المكتبة):\n" + t.slice(0, 12000) : ""; } catch (e) { return ""; }
}
const STYLE = { naql: "اعتمد على النقل: أكثر من النصوص المنقولة بألفاظها من الكتب مع الإحالة، وأقلّ من كلامك.", tahlil: "اعتمد على التحليل: انقل الشواهد الأساسية ثم حلّلها وبيّن وجه الدلالة.", istintaj: "اعتمد على الاستنتاج: استخلص النتائج والفوائد من النصوص بعد إيرادها، مع بيان أنها استنتاج.", mix: "وازن بين النقل والتحليل والاستنتاج." };
const FORM = { generated: "صُغ الجواب بأسلوبك العلمي الفصيح المتصل مع الإحالات، واتبع الشكل الذي يطلبه السائل في كلامه (نصوص، أو إيجاز، أو توسع، أو مواضع للقراءة).",
  brief: "شكل الجواب المطلوب: موجز بصياغتك. خمسة أسطر إلى ثمانية تجيب السؤال مباشرة، مع إحالة كل معلومة، ثم «## المراجع»: قائمة بالمواضع التي استفدت منها فعلًا، كل سطر فيه اسم الكتاب أو المقال ومؤلفه ورابطه [[المرجع]]، ومن أكثر من قسم إن كان فيها ما يفيد. ولا تذكر فيها موضعًا لم تأخذ منه معلومة بعينها. لا تفصيل ولا محاور زائدة، ولا يلزم سطر «ما لم أجده» إلا لنقص مؤثر.",
  jami: "شكل الجواب المطلوب: جامع مفصّل. حرّر المسألة، واستوعب محاورها، واجمع الأقوال وأدلتها ووجه الاستدلال ومواضع الاتفاق والخلاف من المصادر المتاحة كلها، ثم خلاصة جامعة، ثم المراجع بروابطها.",
  guide: "شكل الجواب المطلوب: دليل قراءة لا جواب مفصّل. سطر أو سطران في خلاصة الموضوع، ثم من خمسة إلى عشرة مواضع مرتبة من الأيسر إلى الأوسع، مقسومة تحت أسماء مصادرها، كل موضع في سطر: العنوان والمؤلف ورابطه [[المرجع]] وما يجده القارئ فيه. لا تذكر موضعًا لم تقرأ مقتطفه في نتائج الأدوات.", composed: "شكل الجواب المطلوب: نصوص بألفاظها. اقرأ الموضع بـ get_page ثم انقل النص المتصل بحروفه بين «» منسوبًا إلى قائله وكتابه مع [[المرجع]]، تحت عناوين قصيرة، بلا إعادة صياغة ولا دمج نصين في اقتباس واحد، ولا تزد من كلامك على جملة ربط. أكثر الجواب نقول، لا أقل من أربعة مواضع إن وُجدت، ولا تلخص الأقوال بعبارتك ولا تعقد قسمًا للمناقشة والترجيح إلا بنقل." };

// نماذج المساعد ومفاتيحه: GEMINI_MODEL أولًا ثم بدائل بحصص يومية مستقلة؛ والمفاتيح: GEMINI_API_KEY ثم GEMINI_ASK_KEYS
// (مفصولة بفواصل) أو GEMINI_API_KEY_2… إن ضُبطت في الاستضافة. DEAD يتذكر النافد (١٥ دقيقة) والمتقاعد (٦ ساعات) في العامل نفسه.
const DEAD = new Map();
// الأسئلة العادية: gemini-3-flash-preview أولًا (قياس ٢٤ ديسمبر: ٢–٤ ثوانٍ للجولة مقابل ٢٣–٦٨ لغيره، ونقوله مطابقة)؛ والمهام المطولة (deep) بترتيبها السابق
const ASK_MODELS = deep => [process.env.GEMINI_MODEL, deep ? "" : "gemini-3-flash-preview", "gemini-flash-latest", "gemini-3.7-flash", "gemini-3.6-flash", "gemini-3.5-flash", "gemini-3-flash-preview", "gemini-flash-lite-latest"].filter((m, i, a) => m && a.indexOf(m) === i);
const ASK_KEYS = () => [process.env.GEMINI_API_KEY, ...String(process.env.GEMINI_ASK_KEYS || "").split(","), ...Array.from({ length: 19 }, (_, i) => process.env["GEMINI_API_KEY_" + (i + 2)])].map(x => String(x || "").trim()).filter((x, i, a) => x && a.indexOf(x) === i);
async function askTries(deep) {
  if (!(await require("../lib/switch").on("gemini"))) return [];
  const now = Date.now(), out = [], ks = ASK_KEYS();
  for (const [k, t] of DEAD) if (t < now) DEAD.delete(k);
  for (const m of ASK_MODELS(deep)) { if (DEAD.has(m)) continue; for (const k of ks) if (!DEAD.has(m + "|" + k)) out.push([m, k]); }
  return out.slice(0, 12);
}

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "POST فقط" });
  if (!process.env.GEMINI_API_KEY && !process.env.ANTHROPIC_API_KEY && !process.env.GROQ_API_KEY) return res.status(503).json({ code: "no_key", error: "لم يُضبط مفتاح الذكاء الاصطناعي على الخادم بعد." });
  const body = typeof req.body === "string" ? (() => { try { return JSON.parse(req.body); } catch (e) { return {}; } })() : (req.body || {});
  // إيقاف المساعد (ask=false) لا يشمل التفريغ الصوتي للبحث الصوتي (ميزة قائمة مستقلة عن الدردشة)
  if (body.op !== "stt" && await require("../lib/switch").stopped("ask", res, "المساعد العلمي")) return;
  const cfg = await SW().json("data/ask-config.json", { features: {} }) || { features: {} };
  if (body.op === "stt") {  // البحث الصوتي وأسئلة المساعد المسجلة
    const u0 = await userFrom(req), p0 = await profileOf(req, u0), ip = String(req.headers["cf-connecting-ip"] || req.headers["x-forwarded-for"] || "ip").split(",")[0];
    if (!allowed(cfg, "stt", p0, "ask_vision")) return res.status(403).json({ error: "التفريغ الصوتي غير متاح." });
    if (!process.env.GEMINI_API_KEY && !process.env.GROQ_API_KEY) return res.status(503).json({ error: "لم يُضبط مفتاح التفريغ." });
    if (typeof body.audio !== "string" || body.audio.length > 14e6 || !/^audio\/|^video\/webm/.test(String(body.mime))) return res.status(400).json({ error: "ملف صوتي غير صالح (الحد نحو ١٠ ميجابايت)." });
    if (limited("stt:" + (u0 ? u0.id : ip), true)) return res.status(429).json({ error: "كثرت الطلبات، حاول بعد قليل." });
    const text = (await sttGroq(body.audio, String(body.mime)).catch(() => "")) || (process.env.GEMINI_API_KEY ? await sttGemini(body.audio, body.mime, body.hint).catch(() => "") : "");
    return res.status(text ? 200 : 502).json(text ? { text } : { error: "تعذّر التفريغ" });
  }
  if (body.op === "learn") {  // العقل المتعلّم: السؤال والجواب والتقييم بلا هوية العضو (tools/brain.py يتعلم منها)
    const u1 = await userFrom(req); if (!u1) return res.status(401).json({ error: "للأعضاء" });
    if (!(await SW().on("brain_learn"))) return res.status(200).json({ ok: false, off: 1 });
    if (limited("learn:" + u1.id, true, 120)) return res.status(429).json({ error: "كثرت الطلبات" });
    const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
    const id = String(body.id || ""); if (!url || !key || !/^[a-z0-9]{8,40}$/i.test(id)) return res.status(400).json({ error: "طلب غير صالح" });
    const arr = (x, n, m) => (Array.isArray(x) ? x : []).map(v => String(v).slice(0, m)).filter(Boolean).slice(0, n);
    const row = { id };
    if (typeof body.q === "string") Object.assign(row, { q: body.q.slice(0, 2000), a: String(body.a || "").slice(0, 6000), mode: String(body.mode || "").slice(0, 20), eng: String(body.eng || "").slice(0, 20), refs: arr(body.refs, 40, 80).filter(r => /^[\w.-]+:\d+$/.test(r)), searches: arr(body.searches, 30, 200) });
    if (body.vote !== undefined) row.vote = Math.max(-1, Math.min(1, parseInt(body.vote, 10) || 0));
    if (typeof body.note === "string") row.note = body.note.slice(0, 1000);
    if (!row.q && row.vote === undefined && row.note === undefined) return res.status(400).json({ error: "لا شيء" });
    try { if (typeof body.mdl === "string") row.mdl = body.mdl.slice(0, 80);
    if (+body.ms_total > 0) row.ms_total = Math.min(+body.ms_total | 0, 6e5);
    const ins = rw => fetch(url + "/rest/v1/ask_learn" + (rw.q ? "" : "?id=eq." + encodeURIComponent(id)), { method: rw.q ? "POST" : "PATCH", headers: { apikey: key, Authorization: "Bearer " + key, "content-type": "application/json", prefer: rw.q ? "resolution=merge-duplicates,return=minimal" : "return=minimal" }, body: JSON.stringify(rw) });
    let r = await ins(row);
    if (!r.ok && (row.mdl !== undefined || row.ms_total !== undefined)) { delete row.mdl; delete row.ms_total; r = await ins(row); }  // قبل تطبيق هجرة العمودين
    return res.status(r.ok ? 200 : 502).json({ ok: r.ok }); } catch (e) { return res.status(502).json({ ok: false }); }
  }
  if (body.op === "match") {  // هل يطابق سؤال العضو بالمعنى بطاقة من «العقل المتعلّم»؟ (ق-٤٠) يعيد رقمها أو 0، ولا يولّد جوابًا
    const u2 = await userFrom(req); if (!u2) return res.status(401).json({ n: 0 });
    const q = typeof body.q === "string" ? body.q : "";
    if (!q || q.length > 300 || AG.isExtraction(q) || AG.isOffTopic(q) || !(await SW().on("ask_match")) || limited("match:" + u2.id, true, 60)) return res.status(200).json({ n: 0 });
    const m = await require("../lib/ask-match").match(q, body.c).catch(() => ({ n: 0 }));
    return res.status(200).json({ n: m.n || 0 });
  }
  const contents = sanitize(body.contents);
  if (!contents) return res.status(400).json({ error: "محادثة غير صالحة أو طويلة جدًا؛ ابدأ محادثة جديدة." });
  const user = await userFrom(req);
  if (!user) return res.status(401).json({ error: "سجّل الدخول لاستخدام المساعد العلمي." });
  const prof = await profileOf(req, user);
  // المرفقات (صور وملفات وصوت): لمن أذنت له الإدارة؛ وإلا تُحذف ويُنبَّه
  let dropped = false; const visOk = allowed(cfg, "vision", prof, "ask_vision");
  if (!visOk) contents.forEach(c => { const n = c.parts.length; c.parts = c.parts.filter(p => !p.inlineData); if (c.parts.length < n) dropped = true; if (!c.parts.length) c.parts.push({ text: "(مرفق)" }); });
  const lim = (cfg.limits || {})[STAFF(prof.role) ? "staff" : (prof.perms || []).some(x => /^ask_/.test(x)) ? "perm" : "member"];
  if (limited(user.id, !body.round, lim)) return res.status(429).json({ error: "بلغت حد الأسئلة في الساعة، حاول بعد قليل." });
  // السؤال الجديد: طول أقصى، وحد يومي دائم لكل عضو، وفحص محاولات كشف التعليمات والخارج عن النطاق قبل أي نموذج
  const lastUser = (contents.slice().reverse().find(c => c.role === "user") || { parts: [] }).parts.filter(p => typeof p.text === "string").map(p => p.text).join("\n");
  if (!body.round) {
    const maxQ = +(process.env.ASK_MAX_Q || 4000) * (["explain", "irab", "lugha", "balagha", "draft", "solve"].includes(body.mode) ? 2 : 1);
    if (lastUser.length > maxQ) return res.status(413).json({ error: "السؤال أطول من الحد (" + maxQ + " حرف). اختصره أو قسّمه إلى أسئلة." });
    const tier = STAFF(prof.role) ? "staff" : (prof.perms || []).some(x => /^ask_/.test(x)) ? "perm" : "member";
    const dmax = +(((cfg.daily || {})[tier]) || { member: 60, perm: 150, staff: 1000 }[tier]), qn = await AG.questionsToday(user.id).catch(() => null);
    if (qn !== null && qn >= dmax) return res.status(429).json({ error: "بلغت حد الأسئلة اليومي (" + dmax + ")، يتجدد غدًا إن شاء الله." });
    const fixed = AG.isExtraction(lastUser) ? ["secret", AG.REFUSE_SECRET] : AG.isOffTopic(lastUser) ? ["scope", AG.REFUSE_SCOPE] : null;
    if (fixed) {
      AG.record(user.id, { q: 1, x: fixed[0] });
      res.writeHead(200, { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" });
      res.write(JSON.stringify({ t: "text", v: fixed[1] }) + "\n"); res.write(JSON.stringify({ t: "done", engine: "guard" }) + "\n"); return res.end();
    }
    AG.record(user.id, { q: 1, m: String(body.mode || "ask").slice(0, 12) });
  }
  const t0 = Date.now();
  const ENG = cfg.engines || {}, engine = allowed(cfg, "models", prof, "ask_models") && ["claude", "gemini", "groq"].includes(body.engine) && ENG[body.engine] !== false ? body.engine : (ENG[cfg.defaultEngine] !== false && cfg.defaultEngine !== "auto" ? cfg.defaultEngine : "auto");
  const mode = S.MODES[body.mode] ? body.mode : "ask", col = String(body.col || "").split(",").filter(c => ["dawah", "turath", "ithra"].includes(c)).join(","), bookId = typeof body.bookId === "string" ? body.bookId.slice(0, 80) : "";
  const deep = ["research", "compare", "gather", "summarize", "plan", "quiz", "draft"].includes(mode);
  let system = S.SYSTEM + "\n\nالمهمة: " + S.MODES[mode] +
    (col ? "\nنطاق البحث: " + col.split(",").map(c => ({ dawah: "مكتبة الدعوة السلفية كاملة (كتب مشايخ الدعوة السلفية بمصر ومقالاتهم وفتاواهم)", turath: "المكتبة العامة", ithra: "المصادر الإثرائية" })[c]).join("، و") + " فقط." : "") +
    (bookId ? "\nنطاق البحث: كتاب واحد معرفه " + bookId + "." : "") +
    "\nاليوم: " + new Date().toISOString().slice(0, 10) + ".";
  const st = body.style || {}; if (STYLE[st.basis]) system += "\nأسلوب الجواب: " + STYLE[st.basis];
  system += "\nميّز في جوابك بين النقل (بين «» مع الإحالة) والتحليل والاستنتاج، ونسّق الجواب بعناوين وقوائم وجداول عند الحاجة، بعربية فصيحة سليمة النحو والإملاء." + (cfg.extra ? "\nتوجيه الإدارة: " + String(cfg.extra).slice(0, 2000) : "");
  // دروس «العقل المتعلّم» المستخلصة من تقييم الأعضاء (data/brain/lessons.json، وللإدارة إيقاف أي درس)
  try { const LS = await SW().json("data/brain/lessons.json", null), ls = ((LS || {}).items || []).filter(l => l && l.on !== false && l.t).slice(-25); if (ls.length) system += "\nدروس مستفادة من مراجعة محادثات سابقة مع الأعضاء (التزمها):\n" + ls.map(l => "- " + String(l.t).slice(0, 260)).join("\n"); } catch (e) { }
  // خبير السؤال (سجل data/experts.json، محرك lib/experts.js): يختاره العضو، أو يُختار آليًّا بالخدمة والقسم وموضوع السؤال،
  // فتُضاف الهوية المنهجية المشتركة ومنهج الخبير وقائمة فحصه وشكل ناتجه. يوقفه مفتاح «experts» أو expert="off".
  let XP = null;
  try { if (body.expert !== "off" && await SW().on("experts")) { const [REG, SRC] = await Promise.all([SW().json("data/experts.json", null), SW().json("data/mawsua/_sources.json", null)]);
    if (REG && Array.isArray(REG.experts) && REG.experts.length) { const EX = require("../lib/experts.js");
      const lastT = (contents.slice().reverse().find(c => c.role === "user" && c.parts.some(p => p.text)) || { parts: [] }).parts.filter(p => p.text).map(p => p.text).join(" ");
      const want = typeof body.expert === "string" && body.expert !== "auto" && EX.byId(REG, body.expert) ? body.expert : "";
      XP = want ? { id: want, why: ["اختيار العضو"] } : EX.route(REG, { q: lastT, mode, section: String(body.sec || "").slice(0, 30) });
      const xe = XP && EX.byId(REG, XP.id); if (xe) { XP.name = xe.name; XP.title = xe.title; system += "\n\n" + EX.prompt(REG, XP.id, { authors: ((SRC || {}).opinion_authors || []).slice(0, 12) }); } else XP = null; } } } catch (e) { XP = null; }
  if (contents.some(c => c.parts.some(p => p.inlineData))) system += "\nفي المحادثة مرفقات (صور أو ملفات أو صوت) من العضو: اقرأها وحلّلها بحسب سؤاله، وإن كانت نصًّا مصوّرًا فانقل نصه بدقة قبل التعليق عليه.";
  // المصادر (ق-٤١، طلب المدير ٢٣ ديسمبر، يعدّل توجيه ١ ديسمبر): الثلاثة معًا بتوازن؛ وتقديم مكتبة الدعوة خيار للسائل، وهو الأصل في صياغة المنشورات
  const one = bookId || (col && !col.includes(","));
  if (body.first === 1 || mode === "draft") system += "\n\nقاعدة مقدَّمة على كل ما سبق: ابدأ كل بحث من مكتبة الدعوة السلفية في هذا الموقع (فتاوى مشايخ الدعوة السلفية بمصر ومقالاتهم وكتبهم؛ الأدوات بـ collection=dawah)، وخذ منها المواقف العلمية والمنهجية والفكرية والفقهية والعقدية والسياسية أولًا قبل أي مصدر آخر، فهي أصل الموقع ومرجعه الأول. ولا تنتقل إلى المكتبة العامة أو المصادر الإثرائية أو المواقع الخارجية إلا بعد استيفاء البحث فيها، وإن استندت إلى شيء منها فصرّح بذلك في سطر مستقل (مثل: «ومن خارج مكتبة الدعوة: …»). وإن لم تجد في المصادر المسترجعة ما يجيب فقل صراحة: «لم أجد في مصادر المكتبة ما يجيب عن هذا»، ولا تملأ الفراغ من ذاكرتك.";
  else if (!one) system += "\n\nقاعدة مقدَّمة على كل ما سبق في ترتيب المصادر: اعتمد على مصادر المكتبة " + (col ? "المختارة في نطاق البحث" : "الثلاثة (مكتبة الدعوة السلفية، والمكتبة العامة، والمصادر الإثرائية)") + " معًا بتوازن. search_library بلا collection يبحث فيها جميعًا ويعيد لكل منها نصيبًا؛ وإن ضعف ما جاء من أحدها فأعد البحث فيه وحده بـ collection. ابنِ الجواب على ما هو أصرح وأوثق في المسألة أيًّا كان قسمه، وأشرك ما وجدته ذا صلة من كل قسم، ولا تحشر نصًّا لا يمس السؤال لأجل التوازن. انسب كل قول إلى قائله وكتابه، وبيّن الاتفاق والاختلاف بين المصادر. وما سُئلت فيه عن موقف الدعوة السلفية أو كلام مشايخها فمن مكتبتها، ولا تنسب إليهم ما في غيرها. وإن لم تجد ما يجيب فقل صراحة: «لم أجد في مصادر المكتبة ما يجيب عن هذا»، ولا تملأ الفراغ من ذاكرتك.";
  else system += "\n\nالتزم نطاق البحث المختار وحده. وإن لم تجد فيه ما يجيب فقل صراحة: «لم أجد في مصادر المكتبة ما يجيب عن هذا»، واقترح توسيع مصادر الإجابة، ولا تملأ الفراغ من ذاكرتك.";
  // شكل الجواب آخر التعليمات: يقدَّم على هيكل الجواب المعتاد (العناوين والأقسام) لا على قواعد التوثيق
  if (FORM[st.form]) system += "\n\n" + (st.form === "generated" ? "" : "ما يلي اختيار السائل، ويقدَّم على كل ما سبق في هيكل الجواب وطوله وعناوينه، مع بقاء قواعد التوثيق والأمانة كما هي.\n") + FORM[st.form];
  let webTxt = "";  // نتائج المصادر الخارجية: تُلحق بالموجّه ولا تدخل مرشّح التسريب (الجواب ينقل منها مشروعًا)
  if (!body.round) { const lastQ = (contents[contents.length - 1].parts.find(x => x.text) || {}).text; system += await expand(lastQ);
    if (body.web && allowed(cfg, "web", prof, "ask_web")) webTxt = await webContext(lastQ, body.web, cfg); }
  // لكل نموذج في كل مفتاح حصة يومية مستقلة: نجرّب نماذج كثيرة (والمفاتيح الإضافية إن ضُبطت) ونتذكر النافد مؤقتًا فلا يُعاد
  const secret = AG.wrapSystem(system);  // قواعد السرية والنطاق في رأس الموجّه وذيله، مقدَّمة على كل ما سبق
  system = webTxt ? AG.wrapSystem(system + webTxt) : secret;
  const tries = await askTries(deep);
  res.writeHead(200, { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" });
  // كل ما يخرج إلى المتصفح يمر بمرشّح التسريب: يُستبدل الجواب بالرد الثابت إن ظهر فيه شيء من الموجّه، وتُحذف أسماء الأدوات
  const SHR = require("../lib/ask-share.js");  // ختم الجواب ليُشارك برابط (ق-٩١)
  const send = AG.guardStream(SHR.sealer(o => res.write(JSON.stringify(o) + "\n"), SHR.questionOf(contents), [AG.REFUSE_SECRET, AG.REFUSE_SCOPE]), secret);
  // نبضة كل ٨ ثوانٍ: تفكير النماذج في الأسئلة الثقيلة قد يطول فيقطع الوسيط الاتصال الصامت (نحو ١٠٠ ثانية) قبل أول نص
  const hb = setInterval(() => { try { send({ t: "ping" }); } catch (e) { } }, 8000), _end = res.end.bind(res); res.end = (...a) => { clearInterval(hb); return _end(...a); };
  if (dropped) send({ t: "status", v: "تحليل المرفقات غير مفعّل لحسابك؛ أُرسل السؤال بلا مرفقات." });
  if (XP && !body.round) send({ t: "expert", id: XP.id, name: XP.name, title: XP.title, why: XP.why || [] });
  const META = { t0, uid: user.id }, blind = await withPageImgs(contents, false);
  if (engine === "groq" && process.env.GROQ_API_KEY) { if (await viaGroq(system, blind, body, deep, send, META)) return res.end(); }
  // Claude مدفوع: لا يُستعمل إذا بلغ إنفاق اليوم أو الشهر سقفه (ASK_DAILY_USD/ASK_MONTHLY_USD)، فيجيب المحرك المجاني
  if (engine !== "gemini" && engine !== "groq" && ENG.claude !== false && process.env.ANTHROPIC_API_KEY && await require("../lib/switch").on("ask_claude") && await AG.claudeAllowed().catch(() => true)) {
    if (await viaClaude(system, await withPageImgs(contents, true), body, deep, send, META)) return res.end();
    if (!process.env.GEMINI_API_KEY) { send({ t: "error", code: "server", v: "تعذر الاتصال بنموذج الذكاء الاصطناعي." }); return res.end(); }
    send({ t: "status", v: "يجرّب نموذجًا بديلًا…" });
  }
  // Gemini لا يعرف أجزاء Claude المعتمة: تُحذف، ويبقى ما يقابلها من نص وطلبات أدوات
  const gcontents = contents.map(c => ({ role: c.role, parts: c.parts.filter(p => !p.cl) })).filter(c => c.parts.length);
  if (!tries.length) { if (await require("../lib/switch").on("gemini")) tries.push([ASK_MODELS(deep)[0], process.env.GEMINI_API_KEY]); else { send({ t: "error", code: "server", v: "تعذر الاتصال بنموذج الذكاء الاصطناعي." }); return res.end(); } }
  // الجولة الأخيرة: لا بحث بعدها، فيُؤمر النموذج بالكتابة مما جمع (كان يظل يطلب البحث فينتهي السؤال بلا جواب)
  if (body.last && gcontents.length) { const L = gcontents[gcontents.length - 1]; if (L.role === "user" && L.parts.some(p => p.functionResponse)) gcontents[gcontents.length - 1] = { role: "user", parts: L.parts.concat([{ text: "انتهى البحث. اكتب الآن الجواب كاملًا بالشكل المطلوب مما جمعته أعلاه، ولا تطلب أداة أخرى. وما لم تجده فقل إنك لم تجده." }]) }; }
  const seen = await withPageImgs(gcontents, true); gcontents.splice(0, gcontents.length, ...seen);
  let total = "", cont = 0; const LONG = deep || st.form === "jami";
  const cut = () => { send({ t: "text", v: "\n\n> انقطع الجواب قبل تمامه. اكتب «أكمل» ليتابع المساعد من حيث وقف." }); send({ t: "done", engine: "gemini" }); return res.end(); };
  for (let k = 0; k < tries.length; k++) {
    let r; const [mdl, gk] = tries[k], tk = Date.now();
    try {
      r = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(mdl) + ":streamGenerateContent?alt=sse", {
        method: "POST", signal: AbortSignal.timeout(150000), headers: { "content-type": "application/json", "x-goog-api-key": gk },
        body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: total ? gcontents.concat([{ role: "model", parts: [{ text: total }] }, { role: "user", parts: [{ text: "انقطع جوابك قبل تمامه. أكمله من بعد آخر حرف كتبته مباشرة، بلا إعادة ولا تمهيد ولا اعتذار." }] }]) : gcontents, tools: TOOLS(), toolConfig: body.last || total ? { functionCallingConfig: { mode: "NONE" } } : undefined, generationConfig: { maxOutputTokens: LONG ? 16000 : 9000,  /* تفكير النموذج يُحسب من الحد، فكان الجواب ينقطع في وسطه */ temperature: deep ? 0.35 : 0.25 }  /* أدنى للدقة في النقل والإحالة */ })
      });
    } catch (e) { r = null; }
    if (!r || !r.ok || !r.body) {
      const st = r ? r.status : 0, t = r ? await r.text().catch(() => "") : ""; console.warn("ask: try", mdl, st, Date.now() - tk + "ms");
      if (st === 429) DEAD.set(mdl + "|" + gk, Date.now() + 15 * 60e3); else if (st === 404) DEAD.set(mdl, Date.now() + 6 * 3600e3);
      if (k < tries.length - 1 && (st === 429 || st >= 500 || st === 404 || !r)) { if (k < 2) send({ t: "status", v: "يجرّب نموذجًا بديلًا…" }); continue; }
      if (total) return cut();
      if (process.env.GROQ_API_KEY && await require("../lib/switch").on("ask_groq")) { send({ t: "status", v: "يجرّب نموذجًا بديلًا…" }); if (await viaGroq(system, blind, body, deep, send, META)) return res.end(); }
      let gm = ""; try { const e = JSON.parse(t).error || {}; gm = (e.status || "") + " " + String(e.message || "").slice(0, 160); } catch (x) { gm = String(t).slice(0, 160); }
      send({ t: "error", code: st === 429 ? "quota" : "server", detail: STAFF(prof.role) ? "Gemini " + st + " " + gm.trim() : undefined, v: st === 429 ? "نفدت الحصة المجانية للمساعد مؤقتًا. جرّب بعد قليل." : "تعذر الاتصال بنموذج الذكاء الاصطناعي." });
      return res.end();
    }
    const parts = [], calls = []; let buf = ""; const dec = new TextDecoder(); let broke = false, fin = "";
    try {
    for await (const chunk of r.body) {
      buf += dec.decode(chunk, { stream: true }); let nl;
      while ((nl = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, nl).trim(); buf = buf.slice(nl + 1);
        if (!line.startsWith("data:")) continue; let ev; try { ev = JSON.parse(line.slice(5)); } catch (e) { continue; }
        const c = (ev.candidates || [])[0]; if (c && c.finishReason) fin = c.finishReason; if (!c || !c.content) continue;
        for (const p of c.content.parts || []) { parts.push(p); if (p.text && !p.thought) send({ t: "text", v: p.text }); if (p.functionCall && !body.last && !total) calls.push({ name: p.functionCall.name, args: p.functionCall.args || {} }); }
      }
    }
    } catch (e) { broke = true; }  // انقطع بث النموذج: إن لم يصل نص جُرّب نموذج آخر، وإلا أُكمل بما وصل
    // جواب توقف قبل تمامه (بلغ الحد، أو قطعه النموذج لأنه يكرر نصًّا محفوظًا كالآيات والأحاديث، أو انقطع البث): يُكمَل من حيث وقف، مرتين على الأكثر
    const got = parts.filter(p => p.text && !p.thought).map(p => p.text).join(""), early = broke || fin !== "STOP";  // والبث الذي انتهى بلا إشارة ختام منقطع أيضًا
    if (!calls.length && early && (total + got).trim()) {
      total += got; console.warn("ask: early stop", mdl, fin || "broke", total.length);
      if (cont++ < 2) { if (fin === "MAX_TOKENS" || k === tries.length - 1) k--; continue; }  // آخر نموذج في القائمة: يُعاد عليه نفسه
      return cut();
    }
    if (!calls.length && !got && (early || body.last) && !broke && k < tries.length - 1) { send({ t: "status", v: "يجرّب نموذجًا بديلًا…" }); continue; }
    if (broke && !parts.length && k < tries.length - 1) { send({ t: "status", v: "انقطع بث النموذج، يجرّب نموذجًا بديلًا…" }); continue; }
    if (broke && !parts.length) { send({ t: "error", code: "server", v: "انقطع بث النموذج قبل أي نص. أعد المحاولة." }); return res.end(); }
    if (calls.length) send({ t: "calls", calls, parts: parts.filter(p => !p.thought || p.functionCall) });
    else { const full = total + got, rv = await review(full).catch(() => null); if (rv) send({ t: "replace", v: rv }); }
    send({ t: "done", engine: "gemini", model: mdl }); send({ t: "meta", ms: Date.now() - t0 });
    return res.end();
  }
  res.end();
};
