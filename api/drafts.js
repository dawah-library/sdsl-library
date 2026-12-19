// مسودات «اكتب في المكتبة» (#/write): تخزين خاص بفريق التحرير في Supabase (مفاتيح draft:* في notify_state) لا في المستودع العام —
// نصوص المؤلفين قبل نشرها ليست للعموم، والمستودع عام وكل ما فيه مكشوف (قرار الخصوصية قبل فتح المسار).
// الوصول من الخادم بمفتاح الخدمة بعد التحقق من أن الطالب مدير أو محرر (نمط staffOf في api/gh.js). المفوَّضون غير مشمولين.
// الاعتماد إجراء خادمي صريح (act=approve) يسجله محرر مخوّل بعد موافقة المؤلف على المهيأ، ولا تقبل الواجهة رفع الحالة بنفسها.
// تعديل العنوان أو النص بعد التجهيز أو الاعتماد يعيد المسودة خادميًّا إلى «مسودة» ويسقط تجهيزها واعتمادها.
// النشر من هنا حصرًا (act=publish): يشترط الخادم أن تكون المسودة المحفوظة عنده بحالة approved (اعتماد المؤلف) قبل كتابة
// المقال إلى data/articles — لا اعتمادًا على حالة يبعثها العميل — قرار المالك: اعتماد المؤلف شرط والناشر الأخير المحرر البشري (94702755).
const REPO = process.env.GITHUB_REPO || "dawah-library/sdsl-library";
const sbH = () => { const k = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "", h = { apikey: k, "content-type": "application/json" }; if (!/^sb_/.test(k)) h.Authorization = "Bearer " + k; return h; };
const today = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };

async function staffOf(req) {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_ANON_KEY;
  const tok = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!url || !key || !tok) return null;
  const u = await fetch(url + "/auth/v1/user", { headers: { apikey: key, Authorization: "Bearer " + tok } });
  if (!u.ok) return null;
  const user = await u.json(); if (!user || !user.id) return null;
  const p = await fetch(url + "/rest/v1/profiles?select=role&id=eq." + encodeURIComponent(user.id), { headers: { apikey: key, Authorization: "Bearer " + tok } });
  const rows = p.ok ? await p.json() : [];
  const role = rows[0] && rows[0].role === "partner" ? "admin" : rows[0] && rows[0].role;
  return /^(admin|editor)$/.test(role || "") ? { id: user.id, role } : null;
}

// قراءة/كتابة ملفات المستودع بمفتاح الخادم (نفس نمط api/gh.js) مع تحديث sha وإعادة المحاولة عند التعارض
const ghH = () => ({ Authorization: "Bearer " + (process.env.GITHUB_WRITE_TOKEN || ""), Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "content-type": "application/json" });
async function ghRead(path) { const r = await fetch("https://api.github.com/repos/" + REPO + "/contents/" + path, { headers: ghH() }); if (r.status === 404) return { sha: null, obj: null }; if (!r.ok) throw new Error("قراءة المستودع " + r.status); const j = await r.json(); return { sha: j.sha, obj: JSON.parse(Buffer.from(j.content, "base64").toString("utf8")) }; }
async function ghWrite(path, text, sha, msg) { const r = await fetch("https://api.github.com/repos/" + REPO + "/contents/" + path, { method: "PUT", headers: ghH(), body: JSON.stringify({ message: msg, content: Buffer.from(text, "utf8").toString("base64"), sha: sha || undefined }) }); if (!r.ok) { const e = new Error("كتابة المستودع " + r.status); e.conflict = r.status === 409 || r.status === 422; throw e; } }
async function ghEditJSON(path, fn, msg) { for (let t = 0; t < 3; t++) { const cur = await ghRead(path); try { return await ghWrite(path, JSON.stringify(fn(cur.obj || {}), null, 1), cur.sha, msg); } catch (e) { if (!e.conflict || t === 2) throw e; } } }

module.exports = async (req, res) => {
  const out = (c, o) => { res.statusCode = c; res.setHeader("content-type", "application/json; charset=utf-8"); res.setHeader("cache-control", "no-store"); res.end(JSON.stringify(o)); };
  if (!process.env.SUPABASE_URL || !(process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY)) return out(503, { message: "لم يُضبط تخزين المسودات الخاص على الخادم بعد." });
  const who = await staffOf(req); if (!who) return out(403, { message: "هذه العملية للإدارة وفريق التحرير فقط." });
  const u = new URL(req.url, "http://x"), q = Object.fromEntries(u.searchParams);
  const id = String(q.id || "").replace(/[^\w-]/g, "").slice(0, 48);
  const base = process.env.SUPABASE_URL + "/rest/v1/notify_state", K = "draft:" + id;
  const put = d => fetch(base + "?on_conflict=k", { method: "POST", headers: Object.assign(sbH(), { Prefer: "resolution=merge-duplicates,return=minimal" }), body: JSON.stringify([{ k: K, v: d }]) });
  try {
    if (req.method === "GET") {
      if (id) { const r = await fetch(base + "?select=v&k=eq." + encodeURIComponent(K), { headers: sbH() }); const j = await r.json(); return out(200, { draft: (j[0] && j[0].v) || null }); }
      const r = await fetch(base + "?select=k,v&k=like." + encodeURIComponent("draft:%") + "&limit=300", { headers: sbH() });
      const j = await r.json(); return out(200, { items: (Array.isArray(j) ? j : []).map(x => Object.assign({}, x.v, { id: String(x.k).slice(6) })) });
    }
    if (req.method === "PUT") {
      if (!id) return out(400, { message: "معرّف المسودة مطلوب." });
      const b = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
      const d = b.draft; if (!d || typeof d !== "object" || !String(d.title || "").trim() || !String(d.text || "").trim()) return out(400, { message: "بيانات المسودة مطلوبة (عنوان ونص)." });
      const r0 = await fetch(base + "?select=v&k=eq." + encodeURIComponent(K), { headers: sbH() }); const j0 = await r0.json();
      const old = j0[0] && j0[0].v;
      d.id = id; d.staff = who.id;
      if (old && old.pub) return out(409, { message: "هذه المسودة منشورة (" + old.pub + ")؛ للتعديل أنشئ مسودة جديدة من نصها." });
      delete d.pub; // وسم «نُشرت» لا يصنعه العميل؛ النشر عبر act=publish فقط
      if (old && String(d.text) === String(old.text || "") && String(d.title) === String(old.title || "")) {
        // النص دون تغيير: الاعتماد الخادمي السابق يبقى، ولا يقبل العميل رفع الحالة إلى «معتمدة» بنفسه
        if (old.status === "approved") { d.status = "approved"; d.approvedAt = old.approvedAt; d.approvedBy = old.approvedBy; }
        else if (d.status === "approved") d.status = old.status || "draft";
      } else {
        // نص أو عنوان جديد: يسقط التجهيز والاعتماد — يعاد التجهيز ويعتمد المؤلف من جديد (94702755)
        if (d.status === "approved" || d.status === "prepped") d.status = "draft";
        delete d.prep; delete d.approvedAt; delete d.approvedBy;
      }
      const r = await put(d);
      if (!r.ok) return out(502, { message: "تعذر الحفظ: " + r.status });
      return out(200, { ok: true });
    }
    if (req.method === "POST" && q.act === "approve") {
      if (!id) return out(400, { message: "معرّف المسودة مطلوب." });
      const r0 = await fetch(base + "?select=v&k=eq." + encodeURIComponent(K), { headers: sbH() }); const j0 = await r0.json();
      const d = j0[0] && j0[0].v;
      if (!d) return out(404, { message: "المسودة غير موجودة." });
      if (d.pub) return out(409, { message: "نُشرت هذه المسودة من قبل: " + d.pub });
      if (d.status !== "prepped") return out(403, { message: "الاعتماد يكون على النص المهيأ المعروض على المؤلف (حالة المسودة: " + (d.status || "draft") + ")." });
      const r = await put(Object.assign({}, d, { status: "approved", approvedAt: today(), approvedBy: String(who.id).slice(0, 8), approvedRole: who.role }));
      if (!r.ok) return out(502, { message: "تعذر تسجيل الاعتماد: " + r.status });
      return out(200, { ok: true });
    }
    if (req.method === "POST" && q.act === "publish") {
      if (!id) return out(400, { message: "معرّف المسودة مطلوب." });
      if (!process.env.GITHUB_WRITE_TOKEN) return out(503, { message: "لم يُضبط حفظ المستودع على الخادم." });
      const r0 = await fetch(base + "?select=v&k=eq." + encodeURIComponent(K), { headers: sbH() }); const j0 = await r0.json();
      const d = j0[0] && j0[0].v;
      if (!d || !d.prep || !Array.isArray(d.prep.pages) || !d.prep.pages.length) return out(404, { message: "المسودة غير موجودة أو غير مهيأة." });
      if (d.pub) return out(409, { message: "نُشرت هذه المسودة من قبل: " + d.pub });
      if (d.status !== "approved") return out(403, { message: "النشر يتطلب اعتماد المؤلف أولًا (حالة المسودة المحفوظة: " + (d.status || "draft") + ") — قرار المالك 94702755." });
      const f = (d.date || today()).slice(0, 7), nid = "az" + Date.now().toString(36).slice(-5) + Math.floor(Math.random() * 36).toString(36), t0 = today();
      await ghEditJSON("data/articles/" + f + ".json", g => { g[nid] = { pages: d.prep.pages }; return g; }, "نشر مادة مؤلف «" + String(d.title).slice(0, 60) + "»");
      await ghEditJSON("data/articles/index.json", o => {
        o = o && Array.isArray(o.items) ? o : { v: 1, items: [] };
        if (o.items.some(i => i.id === nid)) throw new Error("تعارض معرّف النشر — أعد المحاولة");
        o.items.push(Object.assign({ id: nid, t: d.title, a: d.authorId, tp: d.topicId, c: "من إنتاج المكتبة", d: d.date || t0, f: f, n: d.prep.pages.length, ad: t0, sum: d.prep.summary || undefined }, d.kind === "fatwa" ? { fa: 1 } : {}));
        return o;
      }, "فهرسة مادة مؤلف «" + String(d.title).slice(0, 60) + "»");
      await put(Object.assign({}, d, { status: "published", pub: nid, pubAt: t0, pubBy: String(who.id).slice(0, 6) }));
      return out(200, { ok: true, pub: nid });
    }
    if (req.method === "DELETE") {
      if (!id) return out(400, { message: "معرّف المسودة مطلوب." });
      const r = await fetch(base + "?k=eq." + encodeURIComponent(K), { method: "DELETE", headers: sbH() });
      return out(r.ok ? 200 : 502, { ok: r.ok });
    }
    return out(405, { message: "طريقة غير مسموحة." });
  } catch (e) { return out(502, { message: "تعذر: " + (e.message || e) }); }
};
