#!/usr/bin/env python3
"""يولّد إعدادات Cloudflare Pages (_headers و_routes.json) من vercel.json وملفات الجذر،
فتبقى الاستضافتان متطابقتين. يُشغَّل آليًا في البناء (أمر البناء: python3 tools/cf-config.py)."""
import json, pathlib
R = pathlib.Path(__file__).resolve().parent.parent
v = json.loads((R / "vercel.json").read_text(encoding="utf-8"))
root = sorted(p.name for p in R.iterdir() if p.is_file() and p.suffix in (".js", ".css", ".ico", ".webmanifest", ".html", ".json", ".txt", ".png", ".svg") and not p.name.startswith(("_", ".")) and p.name not in ("package.json", "package-lock.json", "vercel.json", "index.html"))
H = {h["source"]: h["headers"] for h in v["headers"]}
sec = H["/((?!setup-db\\.html).*)"]
out = ["/*"] + [f"  {h['key']}: {h['value']}" for h in sec] + ["", "/setup-db.html", "  ! Content-Security-Policy", ""]
# مسودات تحرير التفريغ (أُضيفت يدويًّا في _headers يوم ٢٨ ديسمبر): لا تُخزَّن ولا تُفهرس — تُولَّد هنا حتى لا يُسقطها التوليد فيفشل فحص الاستضافة
out += ["/data/tfedit/*", "  Cache-Control: no-store", "  X-Robots-Tag: noindex", ""]
cc = lambda src: next(h["value"] for h in H[src] if h["key"] == "Cache-Control")
for d in ("data", "assets", "vendor"):
    out += [f"/{d}/*", f"  Cache-Control: {cc('/data/(.*)' if d == 'data' else '/(assets|vendor)/(.*)')}", ""]
for f in ("favicon.ico", "manifest.webmanifest", "404.html"):
    _pat = '/(favicon\\.ico|manifest\\.webmanifest|404\\.html)'  # خارج f-string لتوافق Python < 3.12
    out += [f"/{f}", f"  Cache-Control: {cc(_pat)}", ""]
out += ["/kitab/*", "  Cache-Control: public, max-age=3600", "", "/kitab/index.json", "  X-Robots-Tag: noindex", ""]
for f in root:
    if f.endswith((".js", ".css")) and f != "sw.js":
        _pat2 = '/:file([^/]+\\.(?:js|css))'
        out += [f"/{f}", f"  Cache-Control: {cc(_pat2)}", ""]
out += ["/sw.js", "  Cache-Control: no-cache", "", "/api/*", "  X-Robots-Tag: noindex", "", "/data/site-study.html", "  X-Robots-Tag: noindex, nofollow", ""]
(R / "_headers").write_text("\n".join(out), encoding="utf-8")
# ترويسات _headers لا تُطبَّق على ما تولّده الدوال (الصفحات المولّدة وapi)، فتُكتب للدوال وحدةً تضيفها بنفسها
SEC = {h["key"]: h["value"] for h in sec}
(R / "functions/_lib/sec.js").write_text("// مولَّد آليًا بـ tools/cf-config.py من vercel.json — لا تعدّله يدويًا.\n"
  "// ترويسات الأمان لاستجابات دوال Cloudflare Pages (لا يطبّق عليها _headers).\n"
  f"export const SEC = {json.dumps(SEC, ensure_ascii=False, indent=1)};\n"
  "export function secure(r) {\n"
  "  const h = new Headers(r.headers);\n"
  "  for (const k in SEC) if (!h.has(k)) h.set(k, SEC[k]);\n"
  "  return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h });\n"
  "}\n", encoding="utf-8")
dirs = sorted({"kitab"} | set(p.name for p in R.iterdir() if p.is_dir() and not p.name.startswith((".", "_")) and p.name not in ("api", "functions", "lib", "node_modules", "tools", "supabase")))  # kitab يُولَّد وقت النشر (tools/kitab.py)
# قاعدة الامتداد (‎/*.js‎) تطابق الملف بهذا الامتداد في أي عمق (وثائق Cloudflare: Functions routing)، فقاعدة واحدة تغني
# عن قاعدة لكل ملف. كانت ملفات الأقسام بعد المئة الأولى تمر بالدالة فتُحسب طلباتها (تجاوز الحد المجاني ٢٨ ديسمبر).
# لا يدخلها .html ولا .xml لأن الدالة تخدم privacy.html وsitemap.xml وfeed.xml؛ ولا يمر بالدالة ملف بهذه الامتدادات
# (api/* بلا امتداد، والكود عام في المستودع أصلًا).
# الصوت والصور والفيديو خارج القاعدة: ممرّ /au يقدمها بهذه الامتدادات في عمقه، وقد قطعت ‎/*.mp3‎ صوتيات الموقع كلها (٢٨-٣٠ ديسمبر).
# وصور الجذر تُستثنى بأسمائها، ووسائط المجلدات مستثناة بمجلداتها.
EXT = ("js", "css", "json", "txt", "svg", "ico", "webmanifest", "woff2")
ex = ["/", "/index.html"] + [f"/*.{e}" for e in EXT] + [f"/{d}/*" for d in dirs] + [f"/{f}" for f in root if f.rsplit(".", 1)[-1] not in EXT]
# حد Cloudflare: ١٠٠ قاعدة (include + exclude). كان تجاوزه يُفشل النشر كله (٢٩ نوفمبر بعد talahifz.js) فلا يصل أي تحديث للموقع.
# الملف الثابت غير المستثنى يُخدم سليمًا عبر functions/[[path]].js (ctx.next()) بكلفة استدعاء دالة فقط، فعند التجاوز
# يُقدَّم ما يُحمَّل في كل زيارة (المذكور في index.html) ثم البقية، ويُترك الفائض للدالة مع تنبيه بدل إفشال النشر.
LIM = 99
if len(ex) > LIM:
    idx = (R / "index.html").read_text(encoding="utf-8")
    head, files = ex[:2 + len(EXT) + len(dirs)], ex[2 + len(EXT) + len(dirs):]
    # ترتيب مستقر: عامل الخدمة أولًا دائمًا (لو مرّ بالدالة حوّلت www طلبه بـ 301 فيرفض المتصفح تسجيله)،
    # ثم المحمَّل في كل زيارة، ثم البقية
    files.sort(key=lambda x: -1 if x == "/sw.js" else 0 if x[1:] in idx else 1)
    keep = head + files[:LIM - len(head)]
    print("تنبيه: قواعد الاستثناء %d تتجاوز حد Cloudflare؛ تُخدم عبر الدالة: %s" % (len(ex), " ".join(x for x in ex if x not in keep)))
    ex = sorted(keep, key=ex.index)
import fnmatch
for t in ("/au/hadith/bukhari-1.mp3", "/au/v/x/a.mp4", "/au/v/x/a.jpg", "/au/v/x/a.png", "/au/v/x/a.webp", "/sitemap.xml", "/feed.xml", "/api/pages"):
    assert not any(fnmatch.fnmatchcase(t, r) for r in ex), "قاعدة استثناء تقطع ممرّ الدالة: " + t
assert len(ex) + 1 <= 100, "Cloudflare: 100 rules max"
(R / "_routes.json").write_text(json.dumps({"version": 1, "include": ["/*"], "exclude": ex}, indent=1) + "\n", encoding="utf-8")
print("headers:", len(out), "lines | routes exclude:", len(ex))
