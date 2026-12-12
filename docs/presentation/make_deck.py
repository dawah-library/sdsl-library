#!/usr/bin/env python3
"""يولّد docs/presentation/deck.html (العرض التعريفي، الإصدار الثالث) من بيانات الشرائح أدناه.
خطوط كبيرة تُقرأ على الهاتف، وأجهزة نظيفة بلا ظلال ولا تداخل، وكل عنوان وقسم وصورة رابط إلى صفحته.
التشغيل: python3 docs/presentation/make_deck.py && node docs/presentation/build.js"""
import os, re

SITE = "https://dawahlibrary.org/"
H = SITE + "#/"
AR = "٠١٢٣٤٥٦٧٨٩"
def ar(n): return "".join(AR[int(c)] if c.isdigit() else c for c in str(n))
def url(r): return SITE if r in ("", None) else (r if r.startswith("http") else H + r)
def a(text, r, cls=""): return f'<a{f" class={chr(34)}{cls}{chr(34)}" if cls else ""} href="{url(r)}">{text}</a>'

# ——— الأجهزة: إطارات نظيفة بلا ظلال ———
def phone(img, r, w=270, cap=None):
    c = f'<p class="cap">{a(cap, r)}</p>' if cap else ""
    return f'<figure class="dev" style="width:{w}px"><a class="phone" href="{url(r)}"><img src="img/m-{img}.jpg" alt=""></a>{c}</figure>'
SCALE = 1.22  # تكبير إطارات الشاشات العريضة
def laptop(img, r, w=760, cap=None):
    w = int(w * SCALE)
    c = f'<p class="cap">{a(cap, r)}</p>' if cap else ""
    return f'<figure class="dev" style="width:{w}px"><a class="laptop" href="{url(r)}"><span class="lid"><img src="img/w-{img}.jpg" alt=""></span><span class="base"></span></a>{c}</figure>'
def monitor(img, r, w=760, cap=None, scale=True):
    w = int(w * SCALE) if scale else w
    c = f'<p class="cap">{a(cap, r)}</p>' if cap else ""
    return f'<figure class="dev" style="width:{w}px"><a class="monitor" href="{url(r)}"><span class="scr"><img src="img/w-{img}.jpg" alt=""></span><span class="neck"></span><span class="foot"></span></a>{c}</figure>'

def chips(items):  # [(نص، مسار)]
    return '<div class="chips">' + "".join(a(t, r, "chip") for t, r in items) + "</div>"
def feats(items):  # [(عنوان، نص، مسار أو None)]
    out = []
    for t, d, r in items:
        tt = a(f"<b>{t}</b>", r) if r else f"<b>{t}</b>"
        out.append(f"<li>{tt}{('<span>' + d + '</span>') if d else ''}</li>")
    return '<ul class="feat">' + "".join(out) + "</ul>"
def cards(items, cols=3):  # [(عنوان، نص، مسار)]
    return f'<div class="cards c{cols}">' + "".join(
        f'<div class="card"><h3>{a(t, r) if r else t}</h3><p>{d}</p></div>' for t, d, r in items) + "</div>"
def nums(items, cols=4):  # [(رقم، وصف، مسار)]
    return f'<div class="nums c{cols}">' + "".join(
        f'<a class="num" href="{url(r)}"><b>{n}</b><span>{d}</span></a>' for n, d, r in items) + "</div>"

SL = []
def showcase(img, r, kicker, title, text, cap):
    slide(f'''<div class="show"><div class="stxt"><p class="body" style="margin-top:0">{text}</p><p class="wide">على الشاشة العريضة</p></div>
{monitor(img, r, 960, cap, scale=False)}</div>''', kicker=kicker, title=title, r=r)
def slide(body, cls="", kicker="", title="", r=None, go=True):
    head = ""
    if r is not None:
        body = re.sub(r'<p class="(body|lead)"( style="[^"]*")?>(.*?)</p>', lambda m: f'<p class="{m.group(1)}"{m.group(2) or ""}><a href="{url(r)}">{m.group(3)}</a></p>' if "<a " not in m.group(3) else m.group(0), body, flags=re.S)
    if title:
        t = a(title, r) if r is not None else title
        pill = f'<a class="go" href="{url(r)}">افتحه في الموقع <span dir="ltr">{url(r).replace("https://", "")}</span></a>' if (go and r is not None) else ""
        head = f'<header>{f"<p class=kicker>{a(kicker, r)}</p>" if kicker else ""}<h2>{t}</h2>{pill}</header>'
    SL.append((cls, head + body))
ORD = ["", "الأول", "الثاني", "الثالث", "الرابع", "الخامس", "السادس", "السابع", "الثامن", "التاسع"]
def divider(n, title, sub, items):
    r = items[0][1]
    SL.append(("dark divider", f'<div class="dv"><p class="dn">الباب {ORD[n]}</p><h2>{a(title, r)}</h2><p class="lead">{a(sub, r)}</p>{chips(items)}</div>'))

# ——————————————————— الشرائح ———————————————————
# ١ الغلاف
SL.append(("cover light", f'''<div class="cv2">
  <div class="brand"><img src="img/logo-sdsl.png" alt="شعار مكتبة الدعوة السلفية الرقمية"><h1 class="cname">{a("مَكْتَبَةُ الدَّعْوَةِ السَّلَفِيَّةِ الرَّقْمِيَّةُ", "")}</h1></div>
  <div class="cvt">
  <p class="lead">تراث مشايخ الدعوة السلفية بمصر، مقروءًا ومسموعًا ومخدومًا علميًّا، في منصة واحدة لطالب العلم في كل مكان.</p>
  <p class="meta">عرض تعريفي · رجب ١٤٤٨هـ · ديسمبر ٢٠٢٦م</p>
  <p class="hint">كل عنوان وفقرة وصورة في هذا الملف رابط يفتح مكانه في الموقع.</p></div>
  <div class="cvd">{laptop("home", "", 400)}{phone("home", "", 150)}</div>
  <div class="dband"><span class="k">خدمةً لتراث</span><img class="dl" src="img/dawah-logo.png" alt="شعار الدعوة السلفية"><img class="dn2" src="img/dawah-name-g.png" alt="الدعوة السلفية بمصر"></div></div>'''))

# ٢ الرسالة
slide(f'''<div class="mission"><p class="quote">خدمة تراث الدعوة السلفية في المقام الأول، وإبرازه في أحسن صورة، وتيسير الانتفاع به لكل شرائح المتعلمين، في مصر وفي العالم كله.</p>
{cards([("الجمع", "كتب المشايخ ومقالاتهم وفتاواهم ودروسهم وبياناتهم في فهرس واحد.", "hub/dawah"),
        ("الإبراز", "نص مصحح بجوار صورة الطبعة، وإخراج يليق بكتب أهل العلم.", "book/p10c590e7"),
        ("التيسير", "مسارات وحفظ واختبار واختصار وتشجير وصوت، من الطفل إلى الباحث.", "dirasa"),
        ("الوصول", "مجانية على كل جهاز، ومفهرسة في محركات البحث ومساعدات الذكاء.", "about")], 2)}</div>''',
      kicker="الرسالة", title="لماذا هذه المكتبة؟", r="about")

# ٣ لمن
slide(cards([("القارئ", "يقرأ ويستمع ويحفظ موضعه على أي جهاز.", "library?c=dawah"),
             ("طالب العلم", "يسير في مسار متدرج، ويذاكر ويختبر نفسه.", "paths"),
             ("الباحث", "يبحث في النصوص كلها، ويوثّق بالصفحة والطبعة.", "search"),
             ("الخطيب والداعية", "خطب ودروس وأدلة مرتبة وفوائد بعزوها.", "khutab"),
             ("الناشئة", "بوابة «الطلائع» ومجلة «تحت العشرين».", "talaea"),
             ("غير الناطق بالعربية", "منهج متدرج من الحروف إلى قراءة النصوص.", "arabic")], 3),
      kicker="الجمهور", title="لمن هذه المكتبة؟", r="")

# ٤ الأرقام
slide(nums([("١٥٬١٤٧", "مادة في مكتبة الدعوة السلفية", "hub/dawah"),
            ("٩٬٣٤٧", "مقالًا من «صوت السلف» وغيره", "articles"),
            ("٧٬٧٢٣", "فتوى مبوبة بالأبواب والمشايخ", "fatawa"),
            ("٢٢٨", "شيخًا وكاتبًا وجهة من الدعوة", "authors"),
            ("٤٬١٥٥", "مادة في المكتبة العامة", "hub/aam"),
            ("~١٠٠ ألف", "حديث في دواوين السنة", "hadith"),
            ("١٤", "موسوعة علمية بمنهج موحد", "mawsua"),
            ("٨٩٨", "أثرًا عن السلف من ٨٦ علمًا", "athar")], 4)
      + '<p class="note">من عدّادات الموقع الحي في ١٢ ديسمبر ٢٠٢٦، وهي تزيد كل يوم.</p>',
      cls="dark", kicker="المكتبة بالأرقام", title="غزارة في المادة", r="stats")

# ٥ الخريطة
slide(f'''<div class="split"><div class="txt">
<div class="pill3"><a class="p1" href="{H}hub/wahy"><b>الوحي</b><span>المصحف والحديث</span></a>
<a class="p2" href="{H}hub/dawah"><b>مكتبة الدعوة</b><span>١٥ قسمًا لتراث المشايخ</span></a>
<a class="p3" href="{H}hub/aam"><b>المكتبة العامة</b><span>٣٠ خدمة علمية</span></a></div>
<p class="body">تفتح الواجهة على ثلاث بطاقات كبيرة فقط، ولكل ركن صفحة بأيقونات أقسامه، فلا زحام ولا تشعب.</p></div>
<div class="devs">{laptop("home", "", 520)}{phone("home", "", 190)}</div></div>''',
      kicker="البنية", title="ثلاثة أركان تجمع الموقع", r="")

showcase("home", "", "على الشاشة العريضة", "الواجهة الأولى", "ثلاث بطاقات زجاجية تُقلَّب بالسحب، وتحتها شريط التنقل؛ هادئة على الهاتف، رحبة على الشاشة الواسعة.", "الرئيسية")
# ——— الوحي ———
divider(1, "الوحي: الكتاب والسنة", "أصل كل علم، فهو أول أركان المكتبة.",
        [("المصحف الشريف", "mushaf"), ("التفاسير", "mushaf/3"), ("الحديث النبوي", "hadith"), ("الشروح والتخريج", "hadith")])
slide(f'''<div class="split"><div class="txt">{feats([
    ("بالرسم العثماني", "صفحات المصحف مع التلاوة والتكرار للحفظ.", "mushaf"),
    ("تفسير الصفحة كاملة", "ابن كثير والطبري والقرطبي، ويتقدمها المختصر.", "mushaf/3"),
    ("من الآية إلى المكتبة", "مواضع تفسير الآية وما ورد عنها في كتب المكتبة.", "mushaf")])}</div>
<div class="devs">{laptop("mushafp", "mushaf/3", 600)}{phone("mushafp", "mushaf/3", 220)}</div></div>''',
      kicker="الوحي", title="المصحف الشريف", r="mushaf")
showcase("mushafp", "mushaf/3", "الوحي", "صفحة المصحف كاملة", "الصفحة بالرسم العثماني على عرض الشاشة، والتفسير والتلاوة في متناول اليد.", "المصحف: سورة آل عمران")
slide(f'''<div class="split"><div class="txt">{feats([
    ("نحو مئة ألف حديث", "الصحيحان والسنن والموطأ والمسند وغيرها، مرتبة على الكتب والأبواب.", "hadith"),
    ("الشرح والتخريج والحكم", "موضع شرح كل حديث، وتخريجه، وأحكام المحدثين.", "hadith"),
    ("من شروح مشايخ الدعوة", "فوائدهم على الحديث بنصهم وإحالتهم.", "hadith")])}</div>
<div class="devs">{laptop("hadith", "hadith", 600)}{phone("hadith", "hadith", 220)}</div></div>''',
      kicker="الوحي", title="الحديث النبوي", r="hadith")

# ——— مكتبة الدعوة ———
divider(2, "مكتبة الدعوة السلفية", "قلب الموقع: كل ما كتبه مشايخ الدعوة بمصر وقالوه، مجموعًا ومخدومًا.",
        [("الكتب", "library?c=dawah"), ("المقالات", "articles"), ("الفتاوى", "fatawa"), ("التفريغات", "tafrighat"), ("البيانات", "bayanat")])
slide(f'''<div class="split"><div class="txt">{chips([
    ("كتب مشايخ الدعوة", "library?c=dawah"), ("المقالات", "articles"), ("الفتاوى", "fatawa"), ("شبهات وردود", "shubuhat"),
    ("التفريغات والشروح", "tafrighat"), ("بيانات الدعوة", "bayanat"), ("منشورات المشايخ", "posts"), ("قضايا الفرقان", "furqan"),
    ("المشايخ والمؤلفون", "authors"), ("مجلة المكتبة", "majalla"), ("تنسيق التفريغ", "tahrir"), ("صف التفريغ للطباعة", "saff"),
    ("التعريف بالدعوة", "dawah"), ("تاريخ الدعوة", "history"), ("معايير التحرير", "standards")])}</div>
<div class="devs">{phone("dawah", "hub/dawah", 230)}</div></div>''',
      kicker="مكتبة الدعوة", title="خمسة عشر قسمًا", r="hub/dawah")
showcase("dawah", "hub/dawah", "مكتبة الدعوة", "أقسام الدعوة بنظرة واحدة", "كل أقسام مكتبة الدعوة بأيقوناتها، والشريط الجانبي يجمع الموقع كله.", "مكتبة الدعوة السلفية")
slide(f'''<div class="split"><div class="txt">{feats([
    ("نص ومصورة", "كل كتاب نصًّا قابلًا للبحث، وبجواره صورة الطبعة حين تتوفر.", "library?c=dawah"),
    ("مبوبة ومفهرسة", "بالموضوع والمؤلف، مع كتب حزب النور.", "library?c=dawah"),
    ("صفحة لكل شيخ", "ترجمته وكتبه ومقالاته وفتاواه في موضع واحد.", "authors")])}</div>
<div class="devs">{laptop("libdawah", "library?c=dawah", 620)}{phone("authors", "authors", 210)}</div></div>''',
      kicker="مكتبة الدعوة", title="كتب المشايخ وصفحاتهم", r="library?c=dawah")
slide(f'''<div class="split"><div class="txt">{nums([("٩٬٣٤٧", "مقالًا", "articles"), ("٧٬٧٢٣", "فتوى", "fatawa")], 2)}
<p class="body">مقسمة كما في «صوت السلف»، وبحسب الكاتب والشيخ والباب، وتُضاف كل يوم.</p></div>
<div class="devs">{phone("articles", "articles", 230, "المقالات")}{phone("fatawa", "fatawa", 230, "الفتاوى")}</div></div>''',
      kicker="مكتبة الدعوة", title="المقالات والفتاوى", r="articles")
slide(f'''<div class="flow"><span>درس مسجَّل</span><i>←</i><span>تفريغ نصي</span><i>←</i><span>تنسيق وتدقيق بأسلوب كتابي</span><i>←</i><span>صف للطباعة كإصدارات دور النشر</span></div>
<div class="devs row2">{laptop("tafrighat", "tafrighat", 520, "التفريغات والشروح")}{laptop("saff", "saff", 520, "صف التفريغ للطباعة")}</div>''',
      kicker="مكتبة الدعوة", title="من الدرس إلى الكتاب", r="tafrighat")
slide(cards([("بيانات الدعوة", "البيانات الرسمية للدعوة السلفية وحزب النور.", "bayanat"),
             ("قضايا الفرقان", "المؤلفات المنهجية في القضايا الكبرى.", "furqan"),
             ("شبهات وردود", "أجوبة موثقة مبوبة بحسب الموضوع.", "shubuhat"),
             ("منشورات المشايخ", "مختارات من صفحات المشايخ والكتّاب.", "posts"),
             ("مجلة المكتبة", "أعداد دورية، لكل عدد موضوع واحد.", "majalla"),
             ("تاريخ الدعوة", "نشأتها ومراحلها ومنهجها وأصولها.", "history")], 3),
      kicker="مكتبة الدعوة", title="البيانات والقضايا والتاريخ", r="bayanat")

# ——— المكتبة العامة ———
divider(3, "المكتبة العامة والخدمات العلمية", "كتب التراث والمراجع المعتمدة، وحولها ثلاثون خدمة.",
        [("كتب التراث", "library?c=turath"), ("الموسوعات", "mawsua"), ("آثار السلف", "athar"), ("المصادر الإثرائية", "ithra")])
slide(f'''<div class="split"><div class="txt">{chips([
    ("المكتبة العامة", "library?c=turath"), ("موسوعات الموقع", "mawsua"), ("المصادر الإثرائية", "ithra"), ("البحث المتقدم", "search"),
    ("اسأل المكتبة", "ask"), ("المسارات العلمية", "paths"), ("أدوات الدراسة", "dirasa"), ("حفظ المتون", "hifz"),
    ("اختبارات الكتب", "quizzes"), ("اختصار الكتب", "summary"), ("الكراسات", "kurrasat"), ("التشجير", "tashjir"),
    ("سؤال وجواب", "qa"), ("المعجم", "lexicon"), ("التراجم", "tarajim"), ("الخط الزمني", "timeline"),
    ("قارن بين كتابين", "compare"), ("قبسات", "qabasat"), ("العربية لغير الناطقين", "arabic"), ("الصوتيات", "audio"),
    ("الراديو", "radio"), ("المرئيات", "videos"), ("القراءة الجماعية", "groups"), ("تحدي القراءة", "challenges"),
    ("مجتمع المكتبة", "community"), ("جديد الإصدارات", "releases"), ("الإحصاءات", "stats"), ("الطلائع", "talaea")])}</div>
<div class="devs">{laptop("aam", "hub/aam", 430)}</div></div>''',
      kicker="المكتبة العامة", title="الخدمات العلمية", r="hub/aam")
slide(f'''<div class="split"><div class="txt"><p class="body" style="margin-top:0">كل مسألة في خمسة أبواب ثابتة، تتقدمها تقريرات مشايخ الدعوة، وكل فقرة معزوّة إلى كتابها وصفحتها.</p>
<div class="flow v"><span>التعريف</span><span>التأصيل والأدلة</span><span class="hi">تقريرات مشايخ الدعوة</span><span>أقوال أهل العلم</span><span>الخلاصة</span></div></div>
<div class="devs">{laptop("aqeeda", "mawsua/aqeeda", 600)}</div></div>''',
      kicker="المكتبة العامة", title="الموسوعات: منهج واحد", r="mawsua/aqeeda")
showcase("aqeeda", "mawsua/aqeeda", "المكتبة العامة", "موسوعة العقيدة", "الأبواب والمسائل في عمود، والنص معزوًّا في عمود؛ قراءة مريحة على الشاشة الواسعة.", "موسوعة العقيدة")
slide(f'''<div class="split"><div class="txt">{chips([("العقيدة", "mawsua/aqeeda"), ("الفقه", "mawsua/fiqh"), ("التفسير", "mawsua/tafsir"), ("علوم القرآن", "mawsua/quran"), ("الفكر والمذاهب", "mawsua/fikr"), ("الدعوة", "mawsua/dawa"), ("اللغة العربية", "mawsua/lugha"), ("التاريخ والسيرة", "mawsua/tarikh"), ("الآداب والأخلاق", "mawsua/adab"), ("التربية", "mawsua/tarbiya"), ("التزكية", "mawsua/tazkiya"), ("الأسرة", "mawsua/usra"), ("السياسة الشرعية", "mawsua/siyasa"), ("آثار السلف", "athar")])}
<p class="body">ولكل موسوعة اختبار «المِسبار» يقيس مستوى القارئ في علمها.</p></div>
<div class="devs">{phone("mawsua", "mawsua", 240)}</div></div>''',
      kicker="المكتبة العامة", title="أربع عشرة موسوعة", r="mawsua")
slide(f'''<div class="split"><div class="txt">{nums([("٨٩٨", "أثرًا", "athar"), ("٨٦", "علمًا من السلف", "athar")], 2)}
<p class="body">وصايا الصحابة والتابعين ومن بعدهم إلى القرن الثالث، بألفاظها من كتب السنة والرقائق، معزوّة ومخرّجة، يُنقل منها لخطبة أو درس.</p></div>
<div class="devs">{laptop("athar", "athar", 560)}{phone("athar", "athar", 200)}</div></div>''',
      kicker="المكتبة العامة", title="موسوعة آثار السلف", r="athar")
slide(f'''<div class="split"><div class="txt">{cards([
    ("التراجم والأعلام", "سير مشايخ الدعوة وأعلام الأمة.", "tarajim"),
    ("الخط الزمني", "القرون الهجرية وأعلام كل قرن.", "timeline"),
    ("معجم المصطلحات", "التعريف من كتب أهل كل فن.", "lexicon"),
    ("المصادر الإثرائية", "بحوث ودراسات من مراكز علمية.", "ithra")], 2)}</div>
<div class="devs">{phone("timeline", "timeline", 210, "الخط الزمني")}{phone("lexicon", "lexicon", 210, "المعجم")}</div></div>''',
      kicker="المكتبة العامة", title="مداخل للمعرفة", r="tarajim")

# ——— القراءة ———
divider(4, "تجربة القراءة", "قارئ صُمّم لكتب أهل العلم: يقرّب النص، ويوثّقه، ويخدمه.",
        [("القارئ", "book/p10c590e7"), ("النص والمصورة", "book/p10c590e7"), ("القراءة دون إنترنت", "about")])
slide(f'''<div class="split"><div class="txt">{feats([
    ("النص والمصورة معًا", "النص يمينًا وصورة الطبعة يسارًا للمقابلة.", "book/p10c590e7"),
    ("ترقيم المطبوع", "كل موضع منسوب إلى صفحته في الطبعة الورقية.", "book/p10c590e7"),
    ("أكمل القراءة", "من حيث توقفت، على أي جهاز.", "book/p10c590e7")])}</div>
<div class="devs">{laptop("book", "book/p10c590e7", 640)}{phone("book", "book/p10c590e7", 200)}</div></div>''',
      kicker="القراءة", title="قارئ بمظهر الكتاب", r="book/p10c590e7")
slide(cards([("معاني الكلمات", "بالضغط المطول على الكلمة، من معاجم المكتبة.", "book/p10c590e7"),
             ("تفسير الآية", "تحديد الآية يفتح تفسيرها من المصحف.", "mushaf"),
             ("نافذة الحديث", "تخريج الحديث وحكمه وشرحه دون مغادرة الصفحة.", "hadith"),
             ("الأعلام والرواة", "تعريف بالعلَم أو الراوي أثناء القراءة.", "tarajim"),
             ("شرح العبارة", "مواضع ورود العبارة وشرحها في المكتبة.", "search"),
             ("التشكيل والحواشي", "تشكيل مدقق يُظهر ويُخفى، وحواشٍ تُطوى وتُفتح.", "book/p10c590e7")], 3),
      kicker="القراءة", title="أدوات الفهم داخل الكتاب", r="book/p10c590e7")
slide(cards([("توثيق المرجع", "بالتوثيق العربي وAPA وشيكاغو، وBibTeX وRIS.", "book/p10c590e7"),
             ("طبعات الكتاب", "الكتاب عمل واحد تتبعه طبعاته بنصوصها.", "library?c=dawah"),
             ("الفهارس الفنية", "فهرس الموقع وفهرس المطبوع لكل كتاب.", "book/p10c590e7"),
             ("دفتري وإنجازي", "الفوائد والتعليقات مصنفة، ورفوف شخصية.", "book/p10c590e7"),
             ("الترجمة", "قراءة الكتب والمقالات بلغات متعددة.", "library"),
             ("قوالب العرض", "خمسة قوالب وخطوط وأحجام وألوان ووضع ليلي.", "book/p10c590e7")], 3),
      kicker="القراءة", title="التوثيق والتخصيص", r="book/p10c590e7")

# ——— البحث ———
divider(5, "البحث والمساعد", "بحث يفهم العربية، ومساعد يجيب من نصوص المكتبة نفسها.",
        [("البحث المتقدم", "search"), ("اسأل المكتبة", "ask"), ("سؤال وجواب", "qa"), ("الخبراء", "experts")])
slide(f'''<div class="split"><div class="txt">{feats([
    ("بحث لحظي شامل", "كل مواضع الكلمة في الكتب والمقالات معًا.", "search?q=التقوى"),
    ("الكلمة ومشتقاتها وجذرها", "بحث صرفي، لا مطابقة حرفية فقط.", "search?q=التقوى"),
    ("تضييق دقيق", "بالمؤلف والقسم والقرن، وبالصوت أيضًا.", "search")])}</div>
<div class="devs">{laptop("search", "search?q=التقوى", 560)}{phone("search", "search?q=التقوى", 190)}</div></div>''',
      kicker="البحث", title="ابحث في المكتبة كلها", r="search")
slide(f'''<div class="split"><div class="txt">{feats([
    ("اسأل المكتبة", "مساعد بحثي يجيب من كتب المكتبة، ويذكر الكتاب والصفحة.", "ask"),
    ("سؤال وجواب من الكتب", "أسئلة وأجوبة بنص المصدر لا بصياغة آلية.", "qa"),
    ("خبراء المكتبة", "سجل خبراء بهوية منهجية واحدة.", "experts")])}</div>
<div class="devs">{phone("ask", "ask", 230, "اسأل المكتبة")}{laptop("experts", "experts", 520, "الخبراء")}</div></div>''',
      kicker="البحث", title="مساعد يُحيل إلى المصدر", r="ask")

# ——— التعلم ———
divider(6, "التعلّم والإتقان", "من القراءة إلى الفهم، ثم المذاكرة، ثم الحفظ والاختبار.",
        [("المسارات", "paths"), ("أدوات الدراسة", "dirasa"), ("حفظ المتون", "hifz"), ("الاختبارات", "quizzes"), ("التشجير", "tashjir")])
slide(f'''<div class="split"><div class="txt">{nums([("١١", "علمًا", "paths"), ("٣", "مستويات لكل علم", "paths")], 2)}
<p class="body">مبتدئ فمتوسط فمتقدم، ولكل كتاب اختباره. أو اصنع مسارك من كتب المكتبة بوِرد يومي وتذكير.</p></div>
<div class="devs">{laptop("paths", "paths", 600)}{phone("paths", "paths", 210)}</div></div>''',
      kicker="التعلّم", title="المسارات العلمية", r="paths")
slide(f'''<div class="split"><div class="txt">{nums([("٢١", "كراسة مذاكرة", "kurrasat"), ("١١", "تشجيرًا", "tashjir"), ("٩", "كتب باختبارات", "quizzes"), ("٨", "مختصرات محررة", "summary")], 2)}
<p class="body">تُقرأ في الموقع وتُحمَّل: PDF للطباعة، وWord للتحرير، وHTML يعمل دون إنترنت، وبطاقات حفظ.</p></div>
<div class="devs">{laptop("dirasa", "dirasa", 560)}{phone("kurrasat", "kurrasat", 200)}</div></div>''',
      kicker="التعلّم", title="أدوات الدراسة", r="dirasa")
showcase("dirasa", "dirasa", "التعلّم", "أدوات الدراسة كاملة", "الكراسات والتشجير والاختبارات والمختصرات بأغلفتها، جاهزة للقراءة والتحميل.", "أدوات الدراسة")
slide(f'''<div class="split"><div class="txt">{nums([("١٥", "سؤالًا في السهل", "quizzes"), ("٣٠", "في المتوسط", "quizzes"), ("٥٠", "في المتقدم", "quizzes")], 3)}
{feats([("لكل سؤال صفحته", "يرجع القارئ إلى الموضع في الكتاب.", "quizzes"), ("شهادة إتمام", "لمن أنهى الكتاب واجتاز اختباره.", "quizzes")])}</div>
<div class="devs">{laptop("quizzes", "quizzes", 560)}</div></div>''',
      kicker="التعلّم", title="اختبارات الكتب", r="quizzes")
slide(f'''<div class="split"><div class="txt">{feats([
    ("حفظ المتون", "سلّم موضوعي متدرج للمتون العلمية.", "hifz"),
    ("مراجعة متباعدة", "تذكّرك بما يوشك أن يُنسى في وقته.", "hifz"),
    ("المِسبار", "مقياس مستواك في كل علم من علوم الموسوعات.", "mawsua")])}</div>
<div class="devs">{phone("hifz", "hifz", 250)}</div></div>''',
      kicker="التعلّم", title="احفظ وقِس مستواك", r="hifz")
slide(f'''<div class="split"><div class="txt">{feats([
    ("تشجير الكتب", "خرائط ذهنية بثلاثة مستويات لكل كتاب وعلم.", "tashjir"),
    ("اختصار الكتب", "مختصر بألفاظ المؤلف يراعي السياق.", "summary"),
    ("قارن بين كتابين", "مقارنة علمية حتى ستة كتب.", "compare"),
    ("شرح الكتب والمتون", "كلام المؤلف متميز عن كلام الشارح.", "sharh")])}</div>
<div class="devs">{laptop("tashjir", "tashjir", 560)}{phone("tashjir", "tashjir", 200)}</div></div>''',
      kicker="التعلّم", title="افهم بنية الكتاب", r="tashjir")

# ——— المسموع والمرئي ———
divider(7, "المسموع والمرئي", "العلم بالصوت والصورة، بلا معازف ولا تصوير لذوات الأرواح.",
        [("الصوتيات", "audio"), ("الراديو", "radio"), ("المرئيات", "videos"), ("خطب الجمعة", "khutab")])
slide(f'''<div class="split"><div class="txt">{feats([
    ("كتب مسموعة", "مع النص متزامنًا، وعلامات التوقف، وقائمة تشغيل.", "audio"),
    ("تعمل والشاشة مغلقة", "استمع في الطريق والبيت.", "audio"),
    ("راديو المكتبة", "بث متواصل لدروس وكتب مختارة.", "radio")])}</div>
<div class="devs">{phone("audio", "audio", 230, "الصوتيات")}{phone("radio", "radio", 230, "الراديو")}</div></div>''',
      kicker="المسموع", title="صوتيات المكتبة والراديو", r="audio")
slide(f'''<div class="split"><div class="txt">{feats([
    ("مكتبة المرئيات", "قبسات من الكتب وسير وتراجم، بعزو كل مقطع إلى كتابه وصفحته.", "videos"),
    ("عرض متواصل", "مقاطع قصيرة تُتصفح كالريلز.", "videos"),
    ("ضوابط شرعية", "لا موسيقى، ولا ذوات أرواح، والآية تُعرض ولا تُتلى بصوت مصنَّع.", "videos")])}</div>
<div class="devs">{laptop("videos", "videos", 560)}{phone("videos", "videos", 200)}</div></div>''',
      kicker="المرئي", title="مكتبة المرئيات", r="videos")
slide(f'''<div class="split"><div class="txt">{feats([
    ("ثلاثة نماذج لكل موضوع", "ميسرة، وعلمية تأصيلية، وبلاغية مؤثرة.", "khutab"),
    ("أدلة ومراجع تفاعلية", "تفتح المصدر في المكتبة بضغطة.", "khutab"),
    ("وضع الإلقاء", "خط كبير وتمرير تلقائي، وتحميل بمقاسات المنبر.", "khutab")])}</div>
<div class="devs">{laptop("khutab", "khutab", 560)}{phone("khutab", "khutab", 200)}</div></div>''',
      kicker="للخطباء", title="خطب الجمعة", r="khutab")

# ——— الشرائح ———
divider(8, "لكل الأعمار ولكل الألسن", "بوابات خاصة للناشئة، ولغير الناطقين بالعربية، وللمجتمع القارئ.",
        [("الطلائع", "talaea"), ("تحت العشرين", "talaea/mag"), ("العربية لغير الناطقين", "arabic"), ("المجتمع", "community")])
slide(f'''<div class="split"><div class="txt">{feats([
    ("الطلائع", "قصص وحفظ ومسابقات وألغاز، بتصميم يناسب الصغار.", "talaea"),
    ("مجلة «تحت العشرين»", "عدد شهري للفتيان من ١٢ إلى ١٥ سنة.", "talaea/mag"),
    ("منهج «البداية»", "منهج متدرج للشباب من ١٥ إلى ٢٠ سنة.", "talaea")])}</div>
<div class="devs">{laptop("talaea", "talaea", 520)}{phone("mag", "talaea/mag", 200)}</div></div>''',
      kicker="الناشئة", title="الطلائع", r="talaea")
showcase("talaea", "talaea", "الناشئة", "عالم الطلائع", "تصميم مستقل للصغار بألوانه وبطاقاته الكبيرة، على الحاسوب واللوح والهاتف.", "الطلائع")
slide(f'''<div class="split"><div class="txt">{feats([
    ("من الحروف إلى النص", "منهج يبدأ بالحروف والحركات وينتهي بقراءة القرآن والحديث.", "arabic"),
    ("تمارين الأساس والبنيان", "نحو ٣٢٠٠ سؤال من كتابي الشيخ مصطفى دياب.", "arabic"),
    ("ترجمة الكلمة بسياقها", "بالضغط المطول عليها في القارئ.", "arabic")])}</div>
<div class="devs">{laptop("arabic", "arabic", 560)}{phone("arabic", "arabic", 200)}</div></div>''',
      kicker="الأمم", title="العربية لغير الناطقين بها", r="arabic")
slide(cards([("القراءة الجماعية", "حلقات تقرأ كتابًا بخطة وموعد مشترك.", "groups"),
             ("تحدي القراءة", "كتب بمدة محددة يتنافس فيها الأعضاء.", "challenges"),
             ("مجتمع المكتبة", "مختارات الأعضاء من نصوص الكتب.", "community"),
             ("كتاب الأسبوع والمسألة", "استعراض كتاب، وأقوال المشايخ في مسألة.", "weekly"),
             ("النشرة البريدية", "جديد الكتب والإصدارات كل أسبوع.", "newsletter"),
             ("جديد الإصدارات", "جديد كتب المشايخ ودور النشر.", "releases")], 3),
      kicker="المجتمع", title="القراءة لا تكون وحدها", r="community")
slide(f'''<div class="split"><div class="txt">{feats([
    ("يُثبَّت كتطبيق", "على Windows وmacOS وAndroid وiPhone من المتصفح مباشرة.", "about"),
    ("يعمل دون إنترنت", "احفظ أي كتاب على جهازك واقرأه بلا اتصال.", "about"),
    ("واجهة تتكيف", "أعمدة على الشاشة العريضة، وشريط سفلي على الهاتف، وبالعربية والإنجليزية.", "about")])}</div>
<div class="devs">{monitor("wahy", "hub/wahy", 560)}{phone("wahy", "hub/wahy", 200)}</div></div>''',
      kicker="على كل جهاز", title="تطبيق ويب متكامل", r="")

# ——— الضبط والمقارنة ———
divider(9, "المنهج والمقارنة", "الأمانة العلمية أولًا، ثم ما يميز المكتبة عن غيرها.",
        [("معايير التحرير", "standards"), ("التعريف بالمكتبة", "about")])
slide(cards([("مقابلة النص بالمصورة", "تُرصد أخطاء التعرف الضوئي، والنص الآلي يُوسم بذلك.", "standards"),
             ("المصدر الواحد", "تصحيح الأصل يسري إلى الصوت والتشكيل والاختبارات.", "standards"),
             ("كل نقل بإحالته", "الإجابة بنص صاحبها، مع الكتاب والصفحة.", "qa"),
             ("معايير معلنة", "دليل مكتوب للتحرير والتوثيق والنشر.", "standards"),
             ("ضوابط شرعية", "في الصوت والصورة والإعلام كله.", "videos"),
             ("المراجعة البشرية", "ما تولده الأدوات مسودة حتى تعتمده الإدارة.", "standards")], 3),
      kicker="المنهج", title="الأمانة العلمية قبل التقنية", r="standards")
slide('''<table class="cmp"><thead><tr><th>المنصة</th><th>أبرز ما تقدمه</th><th>ما تضيفه مكتبة الدعوة</th></tr></thead><tbody>
<tr><td>المكتبة الشاملة</td><td>أكبر مكتبة نصية للتراث، بحث في النصوص وترقيم المطبوع</td><td>صورة الطبعة بجوار النص، وتراث الدعوة مجموعًا</td></tr>
<tr><td>تراث وجامع الكتب</td><td>قراءة وبحث سريع في كتب التراث</td><td>أدوات دراسة وحفظ واختبار لكل كتاب</td></tr>
<tr><td>إسلام ويب</td><td>كتب مبوبة مع التخريج والفتاوى</td><td>بحث صرفي بالجذر والقرن والمؤلف</td></tr>
<tr><td>الدرر السنية</td><td>الموسوعة الحديثية وأحكام المحدثين</td><td>الحديث موصولًا بشروح مشايخ الدعوة</td></tr>
<tr><td>صوت السلف وأنا السلفي</td><td>المصدر الرسمي لمقالات الدعوة وفتاواها ودروسها</td><td>جمعها مع الكتب والتفريغات في فهرس وبحث واحد</td></tr>
</tbody></table><p class="note">المقارنة بما تقدمه كل منصة على صفحاتها العامة، دون نفي ما لم نتحقق منه.</p>''',
      kicker="المقارنة", title="مكانها بين المكتبات الرقمية", r="about")
slide('''<table class="cmp chk"><thead><tr><th>الخدمة</th><th>المكتبات الرقمية المعتادة</th><th>مكتبة الدعوة</th></tr></thead><tbody>
<tr><td>تراث مشايخ الدعوة كاملًا في موضع واحد</td><td>متفرق</td><td class="y">✓</td></tr>
<tr><td>النص والمصورة جنبًا إلى جنب</td><td>غالبًا أحدهما</td><td class="y">✓</td></tr>
<tr><td>بحث صرفي ومساعد يُحيل إلى الصفحة</td><td>بحث حرفي</td><td class="y">✓</td></tr>
<tr><td>مسارات وحفظ واختبارات وشهادات</td><td>نادر</td><td class="y">✓</td></tr>
<tr><td>كراسات وتشجير ومختصرات قابلة للتحميل</td><td>نادر</td><td class="y">✓</td></tr>
<tr><td>كتب مسموعة ومرئيات منضبطة شرعيًّا</td><td>قليل</td><td class="y">✓</td></tr>
<tr><td>بوابة للناشئة ولغير الناطقين بالعربية</td><td>نادر</td><td class="y">✓</td></tr>
</tbody></table>''',
      kicker="المقارنة", title="ما اجتمع فيها", r="")
slide(f'''<div class="split"><div class="txt"><p class="body">الغاية أن تكون المكتبة الجواب الأول كلما سُئل في محركات البحث أو مساعدات الذكاء عن مسألة كتب فيها مشايخ الدعوة.</p>
{feats([("صفحة لكل كتاب ومؤلف ومقال", "ببيانات منظمة تفهمها المحركات.", "library?c=dawah"),
        ("دليل لمساعدات الذكاء", "ملف llms.txt يعرّفها بالموقع ويضبط ما يجوز لها.", "https://dawahlibrary.org/llms.txt")])}</div>
<div class="ask"><p class="k">سؤال يطرحه باحث</p><p class="q">ما موقف الدعوة السلفية بمصر من العمل السياسي؟</p><p class="k">فيجد في المكتبة</p>
{feats([("كتاب «الدعوة السلفية والعمل السياسي»", "بنصه ومصورته وصوته.", "book/p2d64fddf"), ("بيانات الدعوة ومقالات المشايخ", "", "bayanat"), ("موسوعة السياسة الشرعية", "باب «تقريرات مشايخ الدعوة».", "mawsua/siyasa")])}</div></div>''',
      cls="dark", kicker="الوصول العالمي", title="أن تكون المكتبة هي الجواب", r="about")

# ——— الختام ———
slide(f'''<div class="split"><div class="txt">{cards([
    ("زيادة الكتب", "استكمال مؤلفات مشايخ الدعوة في كل القضايا التي كتبوا فيها.", "library?c=dawah"),
    ("إثراء الأقسام", "توسيع الموسوعات والتفريغات والفتاوى والشروح.", "mawsua"),
    ("تعميم الخدمات", "اختبارات واختصار وتشجير وصوت لكل كتاب جاهز.", "dirasa"),
    ("الضبط والمراجعة", "مقابلة النصوص بمصوراتها واعتمادها.", "standards")], 2)}</div>
<div class="devs">{laptop("libdawah", "library?c=dawah", 520)}</div></div>''',
      kicker="ما بعد البناء", title="المرحلة القادمة: الإثراء", r="library?c=dawah")

SL.append(("cover light end", f'''<div class="cv2">
  <div class="brand"><img src="img/logo-sdsl.png" alt="شعار مكتبة الدعوة السلفية الرقمية"><h1 class="cname">{a("جَزَاكُمُ اللَّهُ خَيْرًا", "")}</h1></div>
  <div class="cvt">
  <p class="lead">المكتبة مفتوحة للجميع ومجانية. ابدأ من أي قسم، أو امسح الرمز.</p>
  <p class="meta" style="font-family:var(--fn);font-size:44px">{a("dawahlibrary.org", "")}</p></div>
  <div class="cvd endq"><a class="qr" href="{SITE}"><img src="img/qr.svg" alt="رمز الموقع"><span>امسح الرمز لفتح المكتبة</span></a></div>
  <div class="dband"><span class="k">خدمةً لتراث</span><img class="dl" src="img/dawah-logo.png" alt="شعار الدعوة السلفية"><img class="dn2" src="img/dawah-name-g.png" alt="الدعوة السلفية بمصر"></div></div>'''))

# ——— الإخراج ———
CSS = open(os.path.join(os.path.dirname(__file__), "deck.css"), encoding="utf-8").read()
total = len(SL)
parts = []
for i, (cls, body) in enumerate(SL, 1):
    foot = "" if "cover" in cls else f'<footer><a href="{SITE}"><img src="img/logo-sdsl.png" alt="">dawahlibrary.org</a><span>{ar(i)} / {ar(total)}</span></footer>'
    parts.append(f'<section class="s {cls}">{body}{foot}</section>')
html = f'''<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>مكتبة الدعوة السلفية الرقمية — عرض تعريفي</title>
<style>{CSS}</style></head><body>
{chr(10).join(parts)}
</body></html>'''
D = os.path.dirname(__file__)
open(os.path.join(D, "deck.html"), "w", encoding="utf-8").write(html)
# نسخة الهاتف: المحتوى نفسه بصفحات طولية
MCSS = open(os.path.join(D, "deck-m.css"), encoding="utf-8").read()
open(os.path.join(D, "deck-m.html"), "w", encoding="utf-8").write(html.replace("</style>", MCSS + "</style>", 1).replace("عرض تعريفي</title>", "عرض تعريفي (نسخة الهاتف)</title>"))
print(total, "slides,", html.count("href="), "links")
