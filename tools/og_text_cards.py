#!/usr/bin/env python3
"""بطاقات معاينة الروابط النصية 1200x630 (مجانية، محليًا بـPIL): لكل قسم/ركن (من خريطة الموقع sitemap.js) ولكل كتاب بلا غلاف:
شعار الموقع + نوع المادة + اسمها (+ المؤلف أو الوصف) بخط الأميري. تكتب assets/og/<مفتاح>.jpg وتضيف المفاتيح إلى data/og-ids.json،
وتكتب data/og-sections.json (المسار ← الاسم والوصف والصورة) ليقرأه api/page.js. لا تمسّ بطاقات الأغلفة التي ولّدها og_cards.py.
الاستعمال: python3 tools/og_text_cards.py [sections|books|all]"""
import json, os, re, sys, tempfile
from PIL import Image, ImageDraw, ImageFont
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
J = lambda *p: os.path.join(R, *p)
def ttf(name):
    from fontTools.ttLib import TTFont
    out = os.path.join(tempfile.gettempdir(), name + ".ttf")
    if not os.path.exists(out):
        f = TTFont(J("assets/fonts", name + ".woff2")); f.flavor = None; f.save(out)
    return out
B, N = ttf("amiri-700"), ttf("amiri-400")
home = Image.open(J("assets/og.jpg")).convert("RGB")
C1 = home.getpixel((60, 60)); C2 = home.getpixel((1140, 570)); GOLD = (201, 162, 74); CREAM = (250, 245, 232); SOFT = (205, 224, 216)
logo = home.crop((668, 88, 1112, 532)).convert("RGB")
m = Image.new("L", logo.size, 0); ImageDraw.Draw(m).ellipse((0, 0) + logo.size, fill=255); logo.putalpha(m)
def font(p, s): return ImageFont.truetype(p, s, layout_engine=ImageFont.Layout.RAQM)
def gradient():
    g = Image.new("RGB", (1200, 630)); px = g.load()
    for y in range(630):
        for x in range(1200):
            k = (x / 1200 + y / 630) / 2; px[x, y] = tuple(int(C1[i] + (C2[i] - C1[i]) * k) for i in range(3))
    return g
BG = gradient()
def wrap(d, text, f, maxw, maxlines):
    words, lines, cur = text.split(), [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if d.textlength(t, font=f, direction="rtl", language="ar") <= maxw or not cur: cur = t
        else: lines.append(cur); cur = w
    if cur: lines.append(cur)
    if len(lines) > maxlines:
        lines = lines[:maxlines]; lines[-1] = lines[-1].rstrip(" ،.") + "…"
    return lines
def card(kind, title, sub, color, path):
    bg = BG.copy(); d = ImageDraw.Draw(bg)
    d.rectangle((24, 24, 1176, 606), outline=GOLD, width=3); d.rectangle((36, 36, 1164, 594), outline=(150, 130, 70), width=1)
    lg = logo.copy(); lg.thumbnail((150, 150)); bg.paste(lg, (1200 - 70 - lg.width, 62), lg)
    d.text((1200 - 70 - 150 - 22, 137), "مكتبة الدعوة السلفية الرقمية", font=font(B, 34), fill=CREAM, anchor="rm", direction="rtl", language="ar")
    kf = font(B, 30); kw = d.textlength(kind, font=kf, direction="rtl", language="ar")
    d.rounded_rectangle((1130 - kw - 44, 245, 1130, 297), 26, fill=GOLD)
    d.text((1130 - 22, 271), kind, font=kf, fill=(20, 50, 42), anchor="rm", direction="rtl", language="ar")
    size = 74
    while True:
        tf = font(B, size); lines = wrap(d, title, tf, 1040, 3)
        if len(lines) <= 2 or size <= 54: break
        size -= 6
    lines = lines[:3]; y = 318
    for ln in lines:
        d.text((1130, y), ln, font=tf, fill=CREAM, anchor="ra", direction="rtl", language="ar"); y += int(size * 1.3)
    if sub and y < 530:
        sf = font(N, 34)
        for ln in wrap(d, sub, sf, 1040, 1 if y > 500 else 2):
            d.text((1130, y + 4), ln, font=sf, fill=SOFT, anchor="ra", direction="rtl", language="ar"); y += 46
    d.text((70, 560), "dawahlibrary.org", font=font(N, 30), fill=GOLD, anchor="ls")
    bg.save(path, quality=70, optimize=True)
# أقسام وأركان عامة لا ترد في GROUPS (من about.js وبطاقات الرئيسية)؛ المسارات الإدارية لا تدخل هنا أبدًا
EXTRA = {"shubuhat": ("شبهات وردود", "أجوبة مشايخ الدعوة عن الشبهات المثارة، موثقة بالمصدر"), "furqan": ("الفرقان", "قضايا الفرقان والتفريغات والبيانات"),
    "radio": ("راديو المكتبة", "الاستماع إلى كتب المكتبة ببث متواصل"), "audio": ("صوتيات المكتبة", "الكتب المسموعة بنص متزامن"), "video": ("مرئيات المكتبة", "مراجعات الكتب والمقاطع المرئية"),
    "tamarin": ("تمارين الأساس والبنيان", "تمارين تطبيقية على كتب الأساس والبنيان"), "weekly": ("كتاب الأسبوع", "كتاب مختار كل أسبوع"), "awael": ("كن من الأوائل", "النشرة والتذكيرات"),
    "newsletter": ("النشرة البريدية", "جديد المكتبة في بريدك"), "challenges": ("تحدي القراءة", "تحدّ في القراءة الجماعية"), "challenge": ("تحدي القراءة", "تحدّ في القراءة الجماعية"),
    "group": ("القراءة الجماعية", "اقرأ مع أصدقائك"), "takhrij": ("تخريج الأحاديث", "تخريج أحاديث كتب المكتبة"), "editions": ("طبعات الكتاب", "مقارنة طبعات الكتاب الواحد"),
    "dirasa": ("أدوات الدراسة", "أدوات الدراسة ومطبعتها"), "tahrir": ("التحرير", "التنسيق وإعادة الصياغة"), "verify": ("الشهادات", "التحقق من شهادات الإتمام"), "translate": ("الترجمة", "قراءة المكتبة بلغات متعددة"),
    "topics": ("المواضيع", "البحث بالمواضيع"), "topic": ("موضوع", "كتب المكتبة بالموضوع"), "tasmee": ("البحث الصوتي والتسميع", "ابحث وسمّع بصوتك"), "sitemap": ("خريطة الموقع", "كل أقسام المكتبة في صفحة واحدة"),
    "author": ("مؤلفو المكتبة", "كتب المؤلف ومقالاته"), "member": ("مجتمع المكتبة", "أعضاء المكتبة وإسهاماتهم"), "post": ("منشورات المشايخ", "منشورات مشايخ الدعوة")}
def sections():
    s = open(J("sitemap.js"), encoding="utf-8").read(); i = s.find("const GROUPS"); j = s.find("];", s.find("]) ", i) if False else i)
    body = s[i:s.find("\n  ];", i)]
    out, color = {}, "#0f5c4d"
    for ln in body.split("\n"):
        m = re.search(r'\{ k: "[^"]*"(?:, s: "[^"]*")?, t: "([^"]*)".*?c: "(#[0-9a-fA-F]{6})"', ln)
        if m: color = m.group(2)
        m = re.match(r'\s*\["([a-z0-9?=&-]+)", "([^"]+)", "([^"]*)"', ln)
        if m:
            r, t, dsc = m.groups(); slug = re.sub(r"[?=&]", "-", r).strip("-")
            out[slug] = {"r": r, "t": t, "d": dsc, "c": color}
    for slug, (tt, dsc) in EXTRA.items():
        out.setdefault(slug, {"r": slug, "t": tt, "d": dsc, "c": "#0f5c4d"})
    return out
def hexrgb(h): return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))
def do_sections():
    S = sections(); os.makedirs(J("assets/og"), exist_ok=True); done = []
    for slug, v in S.items():
        card("قسم", v["t"], v["d"], hexrgb(v["c"]), J("assets/og", "s-" + slug + ".jpg")); v["img"] = "s-" + slug; done.append("s-" + slug)
    for kind, t, d in (("قسم", "المقالات", "مقالات صوت السلف بالموضوع والكاتب"),):
        pass
    for slug, kind, t, d in (("kind-article", "مقال", "مقال من مكتبة الدعوة السلفية", "مقالات صوت السلف بالموضوع والكاتب"), ("kind-fatwa", "فتوى", "فتوى من مكتبة الدعوة السلفية", "فتاوى المشايخ بتقسيم فني"), ("kind-book", "كتاب", "كتاب من مكتبة الدعوة السلفية", "كتب مشايخ الدعوة والتراث الإسلامي")):
        card(kind, t, d, (15, 92, 77), J("assets/og", "s-" + slug + ".jpg")); done.append("s-" + slug)
    json.dump(S, open(J("data/og-sections.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    return done
def do_books():
    c = json.load(open(J("data/catalog.json"), encoding="utf-8")); A = {a["id"]: a["name"] for a in c["authors"]}
    ids = set(json.load(open(J("data/og-ids.json")))); done = []
    seen = set()
    for b in c["books"]:
        if b.get("hidden") or b.get("demo"): continue
        k = b.get("set") or b["id"]
        if k in seen or k in ids or b["id"] in ids: continue
        seen.add(k)
        t = b.get("setTitle") or b["title"]; t = re.sub(r"\s*[—-]\s*ج\s*[\d٠-٩]+\s*$", "", t)
        card("كتاب", t, A.get(b.get("authorId"), ""), (15, 92, 77), J("assets/og", k + ".jpg")); done.append(k)
    return done
if __name__ == "__main__":
    mode = sys.argv[1] if len(sys.argv) > 1 else "all"; done = []
    if mode in ("sections", "all"): done += do_sections()
    if mode in ("books", "all"): done += do_books()
    ids = set(json.load(open(J("data/og-ids.json")))); ids.update(done)
    json.dump(sorted(ids), open(J("data/og-ids.json"), "w"), ensure_ascii=False)
    print(len(done), "cards;", len(ids), "total ids")
