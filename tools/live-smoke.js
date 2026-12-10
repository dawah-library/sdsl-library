// فحص الموقع الحي بمتصفح آلي بعد كل نشر: يفتح صفحات الأقسام والخدمات على الجوال، ويسجّل أخطاء JavaScript والملفات المفقودة
// والصفحات العالقة على «جارٍ التحميل». الناتج tools/live-smoke.md، ويخرج بخطأ إن وُجد خلل (فيصل الإشعار إلى الإدارة).
const { chromium } = require("playwright"), fs = require("fs"), path = require("path");
const BASE = process.env.SITE_URL || "https://dawahlibrary.org/";
const R = ["", "#/dawah", "#/library", "#/library?c=turath", "#/articles", "#/fatawa", "#/bayanat", "#/posts", "#/community", "#/audio", "#/radio", "#/ask", "#/tarajim", "#/tarajim?t=aam",
  "#/alam", "#/history", "#/about", "#/story", "#/furqan", "#/ithra", "#/qa", "#/book/uluwhimma/5", "#/author/a1", "#/authors", "#/search?q=%D8%A7%D9%84%D8%AA%D9%88%D8%AD%D9%8A%D8%AF", "#/mine", "#/hifz",
  "#/tashjir", "#/quizzes", "#/paths", "#/paths/aqida1", "#/releases", "#/talaea", "#/talaea?s=g", "#/talaea/track?k=t3&s=b", "#/qabasat", "#/tafrighat", "#/summary?b=p6c9b38fc&r=10",
  "#/contact", "#/majalla", "#/majalla/i1", "#/takhrij/uluwhimma", "#/mine?t=stats", "#/mine?t=shelves", "#/compare", "#/lexicon", "#/lexicon?q=%D8%A7%D9%84%D8%A8%D8%AF%D8%B9%D8%A9", "#/timeline", "#/kurrasat", "#/tahrir", "#/hifz?t=ladder", "#/hifz/m/bayquniyya", "#/talaea/manhaj?k=t2", "#/account"];
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true }), p = await ctx.newPage(), bad = [];
  let errs = []; p.on("pageerror", e => errs.push("JS: " + e.message.slice(0, 160)));
  p.on("response", r => { const u = r.url(); if (r.status() >= 400 && u.startsWith(BASE) && !/\/api\//.test(u)) errs.push(r.status() + " " + u.slice(BASE.length - 1, 140)); });
  const check = async h => {
    errs = [];
    try { await p.goto(BASE + h, { waitUntil: "networkidle", timeout: 45000 }); } catch (e) { errs.push("تحميل: " + e.message.slice(0, 80)); }
    await p.waitForTimeout(2500);
    const t = await p.evaluate(() => (document.querySelector("#app") || document.body).innerText.trim()).catch(() => "");
    const ssr = await p.evaluate(() => !!document.querySelector("#app [data-ssr-home], #app [data-modwait]")).catch(() => false);  // الهيكل الثابت في index.html باقٍ = لم يعمل app.js
    if (ssr || /^جارٍ تحميل/.test(t) || t.length < 40) errs.push("الصفحة لم تكتمل: «" + t.slice(0, 50) + "»");
  };
  // عامل الخدمة الجديد بعد نشر حديث يُفعَّل أولًا، فلا يعيد تحميل صفحةٍ في منتصف فحصها
  try { await p.goto(BASE, { waitUntil: "networkidle", timeout: 45000 }); await p.waitForTimeout(6000); } catch (e) { }
  for (const h of R) {
    await check(h);
    // إعادة واحدة بعد مهلة: انقطاع التحميل بتنقل آخر أو بطء الشبكة عارض، لا خلل في الصفحة
    if (errs.length && !errs.some(x => x.startsWith("JS:"))) { await p.goto("about:blank").catch(() => {}); await p.waitForTimeout(3000); await check(h); }
    if (errs.length) bad.push("- " + (h || "/") + ": " + [...new Set(errs)].join(" | "));
    console.log((errs.length ? "✗ " : "✓ ") + (h || "/"));
  }
  await b.close();
  const md = "# فحص الموقع الحي — " + new Date().toISOString().slice(0, 16).replace("T", " ") + "\n\n" + (bad.length ? bad.join("\n") : "كل الصفحات (" + R.length + ") تعمل بلا أخطاء.");
  fs.writeFileSync(path.join(__dirname, "live-smoke.md"), md); console.log(md);
  if (bad.length) { fs.writeFileSync(path.join(__dirname, "..", ".smoke-report.txt"), "⚠️ <b>فحص الموقع الحي</b>: " + bad.length + " صفحة فيها خلل\n" + bad.slice(0, 12).join("\n")); process.exit(1); }
})();
