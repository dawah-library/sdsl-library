#!/usr/bin/env python3
"""صفحات فصول الكتب الثابتة لمحركات البحث (طلب المدير ٣٠ ديسمبر ٢٠٢٦: طرق مجانية لظهور كتب الموقع في البحث).

الصفحات الداخلية /book/<id>/<p> تمر بدوال Cloudflare (حدها المجاني ١٠٠ ألف يوميًّا) فكانت محجوبة عن محركات البحث إلا دفعات.
وهذه صفحات HTML ثابتة تُولَّد وقت النشر وحده (لا تُودع في المستودع)، فلا تُحسب طلباتها من الحد مهما كثرت:
  kitab/index.html          كل الكتب
  kitab/<id>/index.html     فهرس الكتاب وبطاقته
  kitab/<id>/<n>.html       فصل أو فصول متتابعة قصيرة، وبين صفحات الكتاب رقم المطبوع
  kitab/sitemap.xml         خريطتها (مذكورة في robots.txt)
  kitab/index.json          بصمة كل صفحة، وبها يعرف النشر ما تغيّر فيبلّغ به IndexNow وحده

لا يدخلها إلا ما يستوفي شرط seo-batch.ready: كتاب دعوة ظاهر مكتمل التدقيق (لا في data/text-gate.json). والإعداد data/seo/kitab.json.
لا يستعمل نموذجًا ولا حصة. الاستعمال: python3 tools/kitab.py [--prev live-index.json] [--changed out.txt] [--check]"""
import argparse, hashlib, html, importlib.util, json, os, re, shutil, sys, unicodedata
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE, NAME = "https://dawahlibrary.org/", "مكتبة الدعوة السلفية الرقمية"
P = lambda *a: os.path.join(R, *a)
def J(p, d=None):
    try: return json.load(open(P(p), encoding="utf-8"))
    except FileNotFoundError: return d
esc = lambda s: html.escape(str(s or ""), quote=True)
ar = lambda s: str(s).translate(str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩"))
TASH = re.compile("[\u0610-\u061a\u064b-\u0652\u0656-\u065f\u0670\u06d6-\u06ed\u0640]")
bare = lambda s: re.sub(r"\s+", " ", TASH.sub("", unicodedata.normalize("NFC", str(s or "")))).strip()  # NFC أولًا: همزة منفصلة تُضم إلى حرفها ولا تُحذف
NOPAGE = re.compile(r"-*\s*NO\s+PAGE\s+NO\s*-*", re.I)
PIC = re.compile(r"\[(?:رسم|صورة|شكل|جدول|لوحة|ختم|شعار|زخرفة|خريطة)\s*(?:[:：][^\]\n]*)?\]")
PNUM = re.compile(r"^(?:@@ |<< )?[\s=\-–—_.·•*]*[\d٠-٩]{1,4}[\s=\-–—_.·•*]*$")  # رقم الصفحة المطبوع في ذيلها: معروض من الترقيم

def _ready():
    s = importlib.util.spec_from_file_location("seo_batch", P("tools", "seo-batch.py")); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m.ready

def chapters(toc, n, size):
    """[(أول صفحة، آخر صفحة، [عناوين])]: تُجمع الفصول القصيرة المتتابعة حتى size صفحة، ويُقسم الطويل."""
    t = sorted(({"t": re.sub(r"^[^\w«(﴿\[]+(?=\w|«)", "", bare(x.get("t"))), "p": int(x.get("p") or 1)} for x in toc or [] if x.get("t")), key=lambda x: x["p"])
    t = [x for x in t if 1 <= x["p"] <= n]
    cuts, last = [1], 1
    for x in t:
        if x["p"] - last >= size: cuts.append(x["p"]); last = x["p"]
    out = []
    for i, a in enumerate(cuts):
        z = (cuts[i + 1] - 1) if i + 1 < len(cuts) else n
        while z - a + 1 > size * 2: out.append((a, a + size - 1)); a += size
        out.append((a, z))
    if len(out) > 1 and out[-1][1] - out[-1][0] + 1 < size // 2: b = out.pop(); out[-1] = (out[-1][0], b[1])
    res, cur = [], ""
    for a, z in out:
        inn = [x["t"] for x in t if a <= x["p"] <= z]; prev = [x["t"] for x in t if x["p"] < a]
        starts = any(x["p"] == a for x in t)
        head = inn[0] if inn and (starts or not prev) else (prev[-1] if prev else "")
        res.append({"a": a, "z": z, "t": head, "in": [x for x in inn if x != head]})
    return res

def page_html(text, label):
    s = NOPAGE.sub("\n", str(text or "")); s = PIC.sub("", s)
    m = re.search(r"^\s*_{4,}\s*$", s, re.M); body, fn = (s[:m.start()], s[m.end():]) if m else (s, "")
    def run(part, note=False):
        out, tb = [], []
        for l in part.split("\n"):
            l = l.strip()
            if re.match(r"^\|.*\|$", l):
                if not re.match(r"^\|[\s:|-]+\|$", l): tb.append("<tr>" + "".join("<td>%s</td>" % esc(c.strip()) for c in l[1:-1].split("|")) + "</tr>")
                continue
            if tb: out.append('<div class="tb"><table>%s</table></div>' % "".join(tb)); tb = []
            if not l or re.match(r"^#+$", l) or PNUM.match(l): continue
            c = ""
            for k, v in (("%% ", "m"), ("@@ ", "c"), ("<< ", "e"), (":: ", "c")):
                if l.startswith(k): c, l = v, l[3:].strip(); break
            h = re.match(r"^(#{1,3})\s+(.*)$", l)
            if h: l = h.group(2)
            x = esc(l); x = re.sub(r"\*\*([^*\n]+?)\*\*", r"<b>\1</b>", x).replace("**", "")
            if not x.strip(): continue
            if h and not note: g = "h3" if len(h.group(1)) > 1 else "h2"; out.append("<%s>%s</%s>" % (g, x, g)); continue
            if not c and re.search(r"\S\s\.\.\.\s\S", l) and len(l) < 220: c = "b"
            out.append("<p%s>%s</p>" % (' class="%s"' % c if c else "", x))
        if tb: out.append('<div class="tb"><table>%s</table></div>' % "".join(tb))
        return "".join(out)
    f = run(fn, True)
    return run(body) + ('<div class="f"><b>%s</b>%s</div>' % (esc(label or "الحاشية"), f) if f else "")

def desc(pages, a, z):
    for i in range(a - 1, z):
        s = NOPAGE.sub(" ", str(pages[i] or "")); s = re.split(r"^\s*_{4,}\s*$", s, flags=re.M)[0]
        s = " ".join(l for l in (re.sub(r"^(?:%%|@@|<<|::)\s+", "", x.strip()) for x in s.split("\n")) if l and not l.startswith("#") and not PNUM.match(l) and not l.startswith("|"))
        s = bare(re.sub(r"[({\[=]{2,}|(?<=\s)=|^[=\-:.\s]+|\([\d٠-٩]{1,3}\)", " ", PIC.sub("", s).replace("**", "")))
        if len(s) > 80: return s if len(s) <= 158 else s[:157].rsplit(" ", 1)[0] + "…"
    return ""

HEAD = """<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>%(title)s</title><meta name="description" content="%(desc)s"><link rel="canonical" href="%(url)s">%(rel)s
<meta property="og:type" content="%(ogt)s"><meta property="og:site_name" content="%(name)s"><meta property="og:title" content="%(title)s"><meta property="og:description" content="%(desc)s"><meta property="og:url" content="%(url)s"><meta property="og:image" content="%(img)s"><meta property="og:locale" content="ar_AR"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/assets/favicon-64.png"><link rel="stylesheet" href="/assets/kitab.css"><script type="application/ld+json">%(ld)s</script></head>
<body><header class="bar"><a href="/"><img src="/assets/logo-sdsl-128.png" alt="" width="34" height="34">%(name)s</a><a href="/kitab/">كل الكتب</a></header>
<main>%(body)s</main>
<footer><p>%(name)s: كتب مشايخ الدعوة السلفية ومقالاتهم، بالقراءة والبحث في النصوص. <a href="/">الرئيسية</a> • <a href="/library?c=dawah">المكتبة</a> • <a href="/authors">المؤلفون</a></p></footer></body></html>
"""
def doc(**k):
    k["ld"] = json.dumps(k["ld"], ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/"); k.setdefault("rel", ""); k.setdefault("ogt", "article"); k["name"] = NAME
    for f in ("title", "desc", "url", "img"): k[f] = esc(k[f])
    return HEAD % k

def plan():
    """الكتب المختارة وتقسيمها، تحت سقف العدد: القصيرة أولًا ثم الطويلة، والجزء يطول إن ضاق السقف."""
    cfg = J("data/seo/kitab.json", {}) or {}; cap, mn = int(cfg.get("cap", 1400)), int(cfg.get("min", 7)); skip, first = cfg.get("skip") or {}, cfg.get("first") or []
    c = J("data/catalog.json"); TG = J("data/text-gate.json", {}) or {}; gate = {**(TG.get("b") or {}), **(TG.get("pg") or {})}; ready = _ready()
    L = [b for b in c["books"] if ready(b, gate) and b["id"] not in skip and b.get("type", "book") == "book"]
    L.sort(key=lambda b: (b["id"] not in first, bool(b.get("set")), b.get("added") or "", b["id"])); got = []
    for b in L:
        p = ("vols/%s.json" if b.get("vf") else "data/books/%s.json") % b["id"]; d = J(p)
        if not d or not d.get("pages") or d.get("basl"): continue  # basl: كلام الشارح ممزوج بالأصل ولا يتميز هنا
        got.append((b, d))
    size = mn
    while True:
        out, tot = [], 1
        for b, d in got:
            ch = chapters(d.get("toc"), len(d["pages"]), size)
            if tot + len(ch) + 1 > cap: continue
            tot += len(ch) + 1; out.append((b, d, ch))
        if len(out) == len(got) or size >= 14: return c, out, tot, size
        size += 1

def ids():
    """معرّفات الكتب التي لها صفحات ثابتة (يستعملها seo-batch.py فلا تُفتح صفحاتها الداخلية فتتكرر)."""
    return [b["id"] for b, _, _ in plan()[1]]

def status(b):
    if b.get("ocr"): return "النص محوَّل من النسخة المصورة ومدقَّق آليًّا على صورها؛ فارجع إلى المصورة عند النقل."
    return "نص إلكتروني، وأرقام الصفحات بين الأسطر من المطبوع متى وُجدت؛ فراجع الأصل عند النقل."

def build(out):
    c, L, tot, size = plan(); A = {a["id"]: a for a in c["authors"]}; T = {t["id"]: t["name"] for t in c["topics"]}
    og = set(J("data/og-ids.json", []) or []); files, urls = {}, []
    def put(rel, s, u): files[rel] = s; urls.append(u)
    rows = {}
    for b, d, ch in L:
        i, pg, pl = b["id"], d["pages"], d.get("pl") or []; au = A.get(b.get("authorId"), {}); an = re.sub(r"\s+", " ", re.sub("[\u2066-\u2069\u200e\u200f]", "", au.get("name") or "")).strip()
        lab = lambda p: ar(pl[p - 1]) if p - 1 < len(pl) and pl[p - 1] and not re.match(r"^(?:ج\s*0\s*)?ص\s*0$", str(pl[p - 1]).strip()) else "ص " + ar(p)
        t = bare(b["title"]); k = b["card"] if isinstance(b.get("card"), dict) else {}; base = SITE + "kitab/%s/" % i
        img = SITE + ("assets/og/%s.jpg?v=2" % next((x for x in (i, b.get("set")) if x in og), "s-kind-book")).replace("s-kind-book.jpg?v=2", "s-kind-book.jpg?v=1")
        note = "<p class=\"st\">%s</p>" % esc((b["shNote"] + " " if b.get("shNote") else "") + status(b))
        seen, names = {}, []
        for x in ch:
            nm = x["t"] or t; nm = nm if len(nm) <= 90 else nm[:89].rsplit(" ", 1)[0] + "…"; seen[nm] = seen.get(nm, 0) + 1; names.append(nm + (" (%s)" % ar(seen[nm]) if seen[nm] > 1 else ""))
        book_ld = {"@type": "Book", "@id": base, "name": t, "url": base, "inLanguage": "ar", "author": {"@type": "Person", "name": an, "url": SITE + "author/" + b["authorId"]}}
        if k.get("publisher"): book_ld["publisher"] = k["publisher"]
        crumbs = lambda *x: {"@type": "BreadcrumbList", "itemListElement": [{"@type": "ListItem", "position": n + 1, "name": a, "item": u} for n, (a, u) in enumerate(x)]}
        for n, x in enumerate(ch, 1):
            u = base + str(n); prev, nxt = n > 1, n < len(ch); pn = lab(x["a"]) + ("" if x["a"] == x["z"] else " إلى " + lab(x["z"]))
            txt = "".join('<div class="pn"><a rel="nofollow" href="/book/%s/%d">%s</a></div>%s' % (i, p, esc(lab(p)), h) for p in range(x["a"], x["z"] + 1) for h in [page_html(pg[p - 1], b.get("fnLabel"))] if h)
            nav = '<nav class="go" aria-label="أجزاء الكتاب">%s%s</nav>' % ('<a rel="prev" href="/kitab/%s/%d"><small>السابق</small>%s</a>' % (i, n - 1, esc(names[n - 2])) if prev else "", '<a rel="next" href="/kitab/%s/%d"><small>التالي</small>%s</a>' % (i, n + 1, esc(names[n])) if nxt else "")
            inn = '<p class="in">وفيه: %s</p>' % esc("، ".join(x["in"][:12])) if x["in"] else ""
            body = ('<p class="crumb"><a href="/kitab/">الكتب</a> ‹ <a href="/kitab/%s/">%s</a></p><h1>%s</h1><p class="by">من كتاب «%s»%s • %s</p>%s%s<article class="txt">%s</article>%s'
                    '<div class="go"><a href="/book/%s/%d"><small>في قارئ المكتبة</small>افتح هذا الموضع: بحث في الكتاب وعلامات وملاحظات</a><a href="/kitab/%s/"><small>فهرس الكتاب</small>%s</a></div>') % (
                    i, esc(t), esc(names[n - 1]), esc(t), " — " + esc(an) if an else "", esc(pn), inn, note, txt, nav, i, x["a"], i, esc(t))
            ld = {"@context": "https://schema.org", "@graph": [{"@type": "Chapter", "name": names[n - 1], "url": u, "inLanguage": "ar", "isAccessibleForFree": True, "position": n, "pagination": pn, "isPartOf": book_ld}, crumbs((NAME, SITE), ("الكتب", SITE + "kitab/"), (t, base), (names[n - 1], u))]}
            rel = ('<link rel="prev" href="%s%d">' % (base, n - 1) if prev else "") + ('<link rel="next" href="%s%d">' % (base, n + 1) if nxt else "")
            put("%s/%d.html" % (i, n), doc(title="%s — %s%s" % (names[n - 1], t, " | " + an if an else ""), desc=desc(pg, x["a"], x["z"]) or "%s من كتاب %s، %s" % (names[n - 1], t, an), url=u, img=img, rel=rel, ld=ld, body=body), u)
        meta = " • ".join(x for x in (esc(T.get(b.get("topicId"), "")), esc(k.get("publisher") or ""), "الطبعة " + esc(k["edition"]) if k.get("edition") else "", esc(k.get("year") or ""), ar(len(pg)) + " صفحة") if x)
        body = ('<p class="crumb"><a href="/kitab/">الكتب</a></p><h1>%s</h1><p class="by"><a href="/author/%s">%s</a></p><p class="in">%s</p>%s%s<div class="go"><a href="/book/%s/1"><small>في قارئ المكتبة</small>افتح الكتاب كاملًا</a></div><h2>فهرس الكتاب</h2><ol class="list">%s</ol>') % (
            esc(t), esc(b["authorId"]), esc(an), meta, "<p>%s</p>" % esc(k["summary"]) if k.get("summary") else "", note, i,
            "".join('<li><a href="/kitab/%s/%d">%s <small>%s%s</small></a></li>' % (i, n, esc(names[n - 1]), esc(lab(x["a"])), " • " + esc("، ".join(x["in"][:4])) if x["in"] else "") for n, x in enumerate(ch, 1)))
        s = bare(k.get("summary") or ""); s = s if len(s) <= 158 else s[:157].rsplit(" ", 1)[0] + "…"
        put("%s/index.html" % i, doc(title="%s%s — نص الكتاب وفهرسه" % (t, " | " + an if an else ""), desc=s or "نص كتاب %s، %s: %s جزءًا بفهرسه وأرقام صفحات المطبوع." % (t, an, ar(len(ch))), url=base, img=img, ogt="book",
            ld={"@context": "https://schema.org", "@graph": [dict(book_ld, isAccessibleForFree=True, numberOfPages=len(pg)), crumbs((NAME, SITE), ("الكتب", SITE + "kitab/"), (t, base))]}, body=body), base)
        rows.setdefault(T.get(b.get("topicId"), "متنوع"), []).append((t, i, an, len(pg)))
    body = '<h1>كتب مشايخ الدعوة: نصوصها وفهارسها</h1><p class="in">الكتب التي اكتمل تدقيق نصها، مقسَّمة على فصولها بأرقام صفحات المطبوع. وفي <a href="/library?c=dawah">المكتبة</a> بقية الكتب.</p>' + "".join(
        '<h2>%s</h2><ul class="list">%s</ul>' % (esc(g), "".join('<li><a href="/kitab/%s/">%s <small>%s • %s صفحة</small></a></li>' % (i, esc(t), esc(an), ar(n)) for t, i, an, n in r)) for g, r in rows.items())
    put("index.html", doc(title="كتب مشايخ الدعوة السلفية: نصوص الكتب وفهارسها — " + NAME, desc="نصوص كتب مشايخ الدعوة السلفية المدققة، مقسمة على فصولها بأرقام صفحات المطبوع، للقراءة والبحث والعزو.", url=SITE + "kitab/", img=SITE + "assets/og.jpg", ogt="website",
        ld={"@context": "https://schema.org", "@type": "CollectionPage", "name": "كتب مشايخ الدعوة", "url": SITE + "kitab/", "inLanguage": "ar", "isPartOf": {"@type": "WebSite", "name": NAME, "url": SITE}}, body=body), SITE + "kitab/")
    files["sitemap.xml"] = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "\n".join("<url><loc>%s</loc></url>" % esc(u) for u in urls) + "\n</urlset>\n"
    idx = {u[len(SITE):]: hashlib.sha1(files[r].encode()).hexdigest()[:10] for r, u in zip([r for r in files if r != "sitemap.xml"], urls)}
    files["index.json"] = json.dumps({"n": len(urls), "size": size, "books": {b["id"]: [x["a"] for x in ch] for b, _, ch in L}, "p": idx}, ensure_ascii=False, separators=(",", ":"))
    open(P("data/kitab.json"), "w", encoding="utf-8").write(json.dumps({b["id"]: [x["a"] for x in ch] for b, _, ch in L}, separators=(",", ":")))  # يقرؤها api/page.js لروابط الفهرس
    tmp = out + ".tmp"; shutil.rmtree(tmp, ignore_errors=True)
    for r, s in files.items():
        f = os.path.join(tmp, r); os.makedirs(os.path.dirname(f), exist_ok=True); open(f, "w", encoding="utf-8").write(s)
    shutil.rmtree(out, ignore_errors=True); os.rename(tmp, out)  # تُستبدل كلها معًا بعد تمامها
    print("kitab: %d كتابًا، %d ملفًا، %d صفحات في الجزء، %.1f م.ب" % (len(L), len(files), size, sum(len(s.encode()) for s in files.values()) / 1e6)); return idx, L

def check(L, out):
    """لا يخرج كتاب محجوب، ولا تتكرر العناوين، وكل صفحة من الكتاب في جزء واحد."""
    gate = (J("data/text-gate.json", {}) or {}).get("b") or {}; bad = [b["id"] for b, _, _ in L if b["id"] in gate or b.get("hidden")]; ti = {}
    for b, d, ch in L:
        cov = [p for x in ch for p in range(x["a"], x["z"] + 1)]
        if cov != list(range(1, len(d["pages"]) + 1)): bad.append(b["id"] + ": صفحات ناقصة أو مكررة")
    for r, _, fs in os.walk(out):
        for f in fs:
            if f.endswith(".html"):
                s = open(os.path.join(r, f), encoding="utf-8").read(); x = re.search("<title>(.*?)</title>", s).group(1)
                if x in ti: bad.append("عنوان مكرر: " + x)
                ti[x] = 1
                if NOPAGE.search(s): bad.append("علامة صفحة مفقودة: " + f)
    if bad: sys.exit("kitab --check: " + " | ".join(bad[:10]))
    print("kitab --check: سليم")

if __name__ == "__main__":
    a = argparse.ArgumentParser(); a.add_argument("--prev"); a.add_argument("--changed"); a.add_argument("--check", action="store_true"); o = a.parse_args()
    idx, L = build(P("kitab"))
    if o.check: check(L, P("kitab"))
    if o.changed:
        try: old = json.load(open(o.prev, encoding="utf-8"))["p"]
        except Exception: old = {}
        ch = [SITE + u for u, h in idx.items() if old.get(u) != h]; open(o.changed, "w").write("\n".join(ch)); print("المتغير:", len(ch))
