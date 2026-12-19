#!/usr/bin/env python3
"""يولّد docs/presentation/deck.html (العرض التعريفي، الإصدار الرابع: ٣٩ شريحة) من بيانات الشرائح أدناه.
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

def chips(items, cols=0):  # [(نص، مسار)]؛ cols>0 شبكة منتظمة الأعمدة
    g = f' g{cols}' if cols else ""
    return f'<div class="chips{g}">' + "".join(a(t, r, "chip") for t, r in items) + "</div>"
def trio(cols):  # [(عنوان العمود، [(خدمة، مسار)])]: خدمات النص على مستوياته
    return '<div class="trio">' + "".join(
        f'<div class="tcol"><h3>{t}</h3><ul>' + "".join(f"<li>{a(x, r)}</li>" for x, r in items) + "</ul></div>" for t, items in cols) + "</div>"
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

# ——————————————————— الشرائح (٣٩ شريحة) ———————————————————
# ١ الغلاف: شعار المكتبة واسمها بخط المصحف، وشعار الدعوة السلفية واسمها المزخرف
SL.append(("cover light", f'''<div class="cv2">
  <div class="brand"><img src="img/logo-sdsl.png" alt="شعار مكتبة الدعوة السلفية الرقمية"><h1 class="cname">{a("مَكْتَبَةُ الدَّعْوَةِ السَّلَفِيَّةِ الرَّقْمِيَّةُ", "")}</h1></div>
  <div class="cvt">
  <p class="lead">تراث مشايخ الدعوة السلفية بمصر، مقروءًا ومسموعًا ومخدومًا علميًّا، في منصة واحدة لطلاب العلم في كل مكان.</p>
  <p class="meta">عرض تعريفي · رجب ١٤٤٨هـ · ديسمبر ٢٠٢٦م</p>
  <p class="hint">كل عنوان وفقرة وصورة في هذا الملف رابط يفتح موضعه في الموقع.</p></div>
  <div class="cvd">{laptop("home", "", 400)}{phone("home", "", 150)}</div>
  <div class="dband"><span class="k">خدمةً لتراث</span><img class="dl" src="img/dawah-logo.png" alt="شعار الدعوة السلفية"><img class="dn2" src="img/dawah-name-g.png" alt="الدعوة السلفية بمصر"></div></div>'''))

# ٢ الرسالة
slide(f'''<div class="mission"><p class="quote">خدمة تراث الدعوة السلفية في المقام الأول، وإبرازه في أحسن صورة، وتيسير الانتفاع به لكل المتعلمين، في مصر وفي العالم كله.</p>
{cards([("الجمع", "كتب المشايخ ومقالاتهم وفتاواهم ودروسهم وبياناتهم في فهرس واحد.", "hub/dawah"),
        ("الإبراز", "نص مصحَّح بجوار صورة الطبعة، في إخراج يليق بكتب أهل العلم.", "book/p10c590e7"),
        ("التيسير", "مسارات وحفظ واختبارات واختصار وتشجير وصوت، من الناشئ إلى الباحث.", "dirasa"),
        ("الوصول", "مجانًا على كل جهاز، وظاهرة في محركات البحث ومساعدات الذكاء الاصطناعي.", "about")], 2)}</div>''',
      kicker="الرسالة", title="لماذا هذه المكتبة؟", r="about")

# ٣ لمن
slide(cards([("القارئ", "يقرأ ويستمع، ويعود إلى موضعه على أي جهاز.", "library?c=dawah"),
             ("طالب العلم", "يسير في مسار متدرج، ويذاكر ويختبر نفسه.", "paths"),
             ("الباحث", "يبحث في النصوص كلها، ويوثّق بالصفحة والطبعة.", "search"),
             ("الخطيب والداعية", "خطب ودروس وأدلة مرتبة، وفوائد بعزوها.", "khutab"),
             ("الناشئة", "بوابة «الطلائع» ومجلة «تحت العشرين».", "talaea"),
             ("غير الناطق بالعربية", "منهج متدرج من الحروف إلى قراءة النصوص.", "arabic")], 3),
      kicker="الجمهور", title="لمن هذه المكتبة؟", r="")

# ٤ الأرقام
slide(nums([("١٥٬١٤٧", "مادة في مكتبة الدعوة السلفية", "hub/dawah"),
            ("١٦٣", "كتابًا لمشايخ الدعوة", "library?c=dawah"),
            ("٩٬٣٤٧", "مقالًا من «صوت السلف» وغيره", "articles"),
            ("٧٬٧٢٣", "فتوى مبوبة بالأبواب والمشايخ", "fatawa"),
            ("٢٢٨", "شيخًا وكاتبًا وجهة من الدعوة", "authors"),
            ("٤٬١٥٥", "مادة في المكتبة العامة", "hub/aam"),
            ("نحو ١٠٠ ألف", "حديث في دواوين السنة", "hadith"),
            ("١٤", "موسوعة علمية بمنهج واحد", "mawsua")], 4)
      + '<p class="note">من عدّادات الموقع في ١٢ ديسمبر ٢٠٢٦، وهي تزيد كل يوم.</p>',
      cls="dark", kicker="المكتبة بالأرقام", title="غزارة في المادة", r="stats")

# ٥ ما تنفرد به المكتبة
slide(cards([("الشمول", "الوحي، وتراث الدعوة، وكتب التراث، والموسوعات، والخدمات العلمية، في موقع واحد.", "hub/aam"),
             ("أوفر جمع لتراث الدعوة", "كتب مشايخ الدعوة بمصر ومقالاتهم وفتاواهم ودروسهم، وكثير منها لا يتوفر نصًّا في موقع آخر.", "hub/dawah"),
             ("خدمة النص من داخله", "على الكلمة والعبارة والفقرة: معنًى وتفسير وشرح وتخريج وتوثيق.", "book/p10c590e7"),
             ("تيسير النشر", "قبسات وقوالب جاهزة تنقل الفائدة إلى مواقع التواصل مقرونةً بمصدرها.", "qabasat"),
             ("الأمانة العلمية", "النص بجوار مصورته، وكل نقل منسوب إلى كتابه وصفحته.", "standards"),
             ("لكل متعلم", "مسارات وحفظ واختبارات وصوت، وبوابتان للناشئة ولغير الناطقين بالعربية.", "paths")], 3),
      cls="dark edge", kicker="المزايا", title="ما الذي تنفرد به المكتبة؟", r="about")

# ٦ الأركان
slide(f'''<div class="split"><div class="txt">
<div class="pill3"><a class="p1" href="{H}hub/dawah"><b>مكتبة الدعوة</b><span>١٥ قسمًا لتراث المشايخ</span></a>
<a class="p2" href="{H}hub/wahy"><b>الوحي</b><span>المصحف والحديث</span></a>
<a class="p3" href="{H}hub/aam"><b>المكتبة العامة</b><span>كتب التراث و٣٠ خدمة</span></a></div>
<p class="body">تفتح الواجهة على ثلاثة أركان، ولكل ركن صفحة بأيقونات أقسامه، فيصل القارئ إلى مراده من أقرب طريق.</p></div>
<div class="devs">{laptop("home", "", 450)}{phone("home", "", 170)}</div></div>''',
      kicker="البنية", title="ثلاثة أركان تجمع الموقع", r="")

# ——— مكتبة الدعوة ———
slide(f'''<div class="split"><div class="txt"><p class="body" style="margin-top:0">كل ما كتبه مشايخ الدعوة السلفية بمصر وقالوه، مجموعًا ومبوَّبًا في موضع واحد.</p>
{chips([("كتب المشايخ", "library?c=dawah"), ("المقالات", "articles"), ("الفتاوى", "fatawa"),
    ("التفريغات والشروح", "tafrighat"), ("بيانات الدعوة", "bayanat"), ("شبهات وردود", "shubuhat"),
    ("منشورات المشايخ", "posts"), ("قضايا الفرقان", "furqan"), ("المشايخ والمؤلفون", "authors"),
    ("مجلة المكتبة", "majalla"), ("تحرير التفريغات", "tahrir"), ("صف التفريغ للطباعة", "saff"),
    ("التعريف بالدعوة", "dawah"), ("تاريخ الدعوة", "history"), ("معايير التحرير", "standards")], 3)}</div>
<div class="devs">{phone("dawah", "hub/dawah", 240)}</div></div>''',
      kicker="مكتبة الدعوة السلفية", title="قلب المكتبة: خمسة عشر قسمًا", r="hub/dawah")
slide(f'''<div class="split"><div class="txt">{nums([("١٦٣", "كتابًا لمشايخ الدعوة", "library?c=dawah"), ("٢٢٨", "شيخًا وكاتبًا", "authors")], 2)}
{feats([("نصوص لا تجدها مجموعة في غيرها", "كثير من كتب المشايخ لا يتوفر نصًّا في موقع آخر، وهنا يُقرأ ويُبحث فيه.", "library?c=dawah"),
        ("صفحة لكل شيخ", "ترجمته وكتبه ومقالاته وفتاواه في موضع واحد.", "authors")])}</div>
<div class="devs">{laptop("libdawah", "library?c=dawah", 560)}{phone("authors", "authors", 200)}</div></div>''',
      kicker="مكتبة الدعوة السلفية", title="أوفر جمع لتراث مشايخ الدعوة", r="library?c=dawah")
slide(f'''<div class="split"><div class="txt">{nums([("٩٬٣٤٧", "مقالًا", "articles"), ("٧٬٧٢٣", "فتوى", "fatawa")], 2)}
<p class="body">مبوبة كما في «صوت السلف»، وبحسب الكاتب والشيخ والباب، ويُضاف جديدها كل يوم.</p></div>
<div class="devs">{phone("articles", "articles", 230, "المقالات")}{phone("fatawa", "fatawa", 230, "الفتاوى")}</div></div>''',
      kicker="مكتبة الدعوة السلفية", title="المقالات والفتاوى", r="articles")
slide(f'''<div class="flow"><span>درس مسجَّل</span><i>←</i><span>تفريغ نصي</span><i>←</i><span>تحرير بأسلوب الكتابة</span><i>←</i><span>صف للطباعة كإصدارات دور النشر</span></div>
<div class="devs row2">{laptop("tafrighat", "tafrighat", 520, "التفريغات والشروح")}{laptop("saff", "saff", 520, "صف التفريغ للطباعة")}</div>''',
      kicker="مكتبة الدعوة السلفية", title="من الدرس إلى الكتاب", r="tafrighat")
slide(cards([("بيانات الدعوة", "البيانات الرسمية للدعوة السلفية وحزب النور.", "bayanat"),
             ("قضايا الفرقان", "المؤلفات المنهجية في القضايا الكبرى.", "furqan"),
             ("شبهات وردود", "أجوبة موثقة مبوبة بحسب الموضوع.", "shubuhat"),
             ("منشورات المشايخ", "مختارات من صفحات المشايخ والكتّاب.", "posts"),
             ("مجلة المكتبة", "أعداد دورية، لكل عدد موضوع واحد.", "majalla"),
             ("تاريخ الدعوة", "نشأتها ومراحلها ومنهجها وأصولها.", "history")], 3),
      kicker="مكتبة الدعوة السلفية", title="البيانات والقضايا والتاريخ", r="bayanat")

# ——— خدمة النص ———
slide(f'''<div class="split"><div class="txt">{feats([
    ("النص والمصورة معًا", "النص في جانب وصورة الطبعة في الجانب الآخر للمقابلة.", "book/p10c590e7"),
    ("ترقيم المطبوع", "كل موضع منسوب إلى صفحته في الطبعة الورقية.", "book/p10c590e7"),
    ("أكمل القراءة", "من حيث توقفت، على أي جهاز.", "book/p10c590e7")])}</div>
<div class="devs">{laptop("book", "book/p10c590e7", 620)}{phone("book", "book/p10c590e7", 200)}</div></div>''',
      kicker="خدمة النص", title="قارئ بمظهر الكتاب", r="book/p10c590e7")
slide(f'''<div class="split"><div class="txt">{trio([
    ("الكلمة", [("معناها بضغطة مطولة", "book/p10c590e7"), ("البحث بجذرها ومشتقاتها", "search?q=التقوى"), ("ترجمتها بحسب السياق", "arabic")]),
    ("العبارة", [("تفسير الآية", "mushaf"), ("شرح الحديث وتخريجه", "hadith"), ("شرح العبارة ومواضعها", "search"), ("التعريف بالعَلَم والراوي", "tarajim")]),
    ("الفقرة", [("اسأل عن الفقرة", "ask"), ("التوثيق العلمي", "book/p10c590e7"), ("استمع من هنا", "audio"), ("بطاقة حفظ", "hifz"), ("فائدة وتعليق", "book/p10c590e7")])])}
<p class="note">حدِّد أي نص في القارئ تظهر لك هذه الخدمات؛ وقلَّ أن تجتمع في مكتبة رقمية.</p></div>
<div class="devs">{phone("sel", "book/p25133794/40", 250)}</div></div>''',
      kicker="ما تنفرد به المكتبة", title="خدمات على الكلمة والعبارة والفقرة", r="book/p25133794/40")
slide(cards([("توثيق المرجع", "بالتوثيق العربي وAPA وشيكاغو، وBibTeX وRIS.", "book/p10c590e7"),
             ("طبعات الكتاب", "الكتاب عمل واحد تتبعه طبعاته بنصوصها.", "library?c=dawah"),
             ("الفهارس", "فهرس الموقع وفهرس المطبوع لكل كتاب.", "book/p10c590e7"),
             ("التشكيل والحواشي", "تشكيل مدقَّق يُظهَر ويُخفى، وحواشٍ تُطوى وتُفتح.", "book/p10c590e7"),
             ("دفتري وإنجازي", "الفوائد والتعليقات مصنفة، ورفوف خاصة.", "book/p10c590e7"),
             ("أنماط القراءة", "خمسة أنماط، وخطوط وأحجام وألوان، ووضع ليلي.", "book/p10c590e7")], 3),
      kicker="خدمة النص", title="التوثيق والتخصيص", r="book/p10c590e7")

# ——— تيسير النشر ———
slide(f'''<div class="split"><div class="txt">{feats([
    ("من أي كتاب بضغطة", "حدِّد النص واضغط «قبسة»، فينتقل إلى المصمم ومعه الكتاب والصفحة.", "qabasat"),
    ("مقاسات جاهزة", "مربع للمنشورات، وطولي للقصص والحالات، بخطوط وخلفيات متعددة.", "qabasat"),
    ("هوية جهتك", "يضع الداعية أو المركز شعاره واسمه بجوار شعار المكتبة.", "qabasat"),
    ("مقتطفات مقترحة", "يرشّحها الموقع من الكتب والمقالات للنشر.", "qabasat")])}</div>
<div class="devs">{laptop("qabasat", "qabasat", 520)}{phone("qabasat", "qabasat", 210)}</div></div>''',
      kicker="ما تنفرد به المكتبة", title="قبسات: انشر الفائدة بمصدرها", r="qabasat")
slide(cards([("المقتطف صورةً", "كل قبس في الواجهة يُشارَك بقالب جاهز بضغطة.", "qabasat"),
             ("انشر مختارة", "حدِّد النص في القارئ وانشره في مجتمع المكتبة.", "community"),
             ("استوديو المرئيات", "عشرة أنواع إنتاج مربوطة بالكتب، منها قبس وفائدة، وآية وتأمل، وتعريف بكتاب.", "videos"),
             ("الكراسات والمختصرات", "بصيغ PDF وWord للطباعة والتوزيع في الدروس.", "kurrasat"),
             ("خطب الجمعة", "ثلاث صيغ لكل موضوع، وطباعة بحجم يناسب المنبر.", "khutab"),
             ("نسخ بالعزو", "تُنسخ القبسة نصًّا ومعها مصدرها واسم الموقع.", "qabasat")], 3),
      kicker="تيسير النشر", title="قوالب جاهزة لنشر التراث", r="qabasat")
slide(f'''<div class="split"><div class="txt">{feats([
    ("ثلاث صيغ لكل موضوع", "ميسَّرة، وعلمية تأصيلية، وبلاغية مؤثرة.", "khutab"),
    ("أدلة ومراجع تفاعلية", "تفتح المصدر في المكتبة بضغطة.", "khutab"),
    ("وضع الإلقاء", "خط كبير وتمرير تلقائي، وطباعة بحجم يناسب المنبر.", "khutab")])}</div>
<div class="devs">{laptop("khutab", "khutab", 560)}{phone("khutab", "khutab", 200)}</div></div>''',
      kicker="للخطباء والدعاة", title="خطب الجمعة", r="khutab")

# ——— الوحي ———
slide(f'''<div class="split"><div class="txt">{feats([
    ("بالرسم العثماني", "صفحات المصحف مع التلاوة والتكرار للحفظ.", "mushaf"),
    ("تفسير الصفحة كاملة", "ابن كثير والطبري والقرطبي، ويتقدمها المختصر.", "mushaf/3"),
    ("من الآية إلى المكتبة", "مواضع تفسير الآية وما ورد فيها في كتب المكتبة.", "mushaf")])}</div>
<div class="devs">{laptop("mushafp", "mushaf/3", 600)}{phone("mushafp", "mushaf/3", 220)}</div></div>''',
      kicker="الوحي", title="المصحف الشريف وتفسيره", r="mushaf")
slide(f'''<div class="split"><div class="txt">{feats([
    ("نحو مئة ألف حديث", "الصحيحان والسنن والموطأ والمسند وغيرها، مرتبة على الكتب والأبواب.", "hadith"),
    ("الشرح والتخريج والحكم", "موضع شرح كل حديث، وتخريجه، وأحكام المحدثين عليه.", "hadith"),
    ("من شروح مشايخ الدعوة", "فوائدهم على الحديث بنصهم وإحالتهم.", "hadith")])}</div>
<div class="devs">{laptop("hadith", "hadith", 540)}{phone("hadith", "hadith", 220)}</div></div>''',
      kicker="الوحي", title="الحديث النبوي وشروحه", r="hadith")

# ——— المكتبة العامة ———
slide('<p class="body" style="margin:0 0 18px">كتب التراث والمراجع المعتمدة، وحولها خدمات علمية لكل مراحل الطلب.</p>' + chips([
    ("كتب التراث", "library?c=turath"), ("موسوعات الموقع", "mawsua"), ("المصادر الإثرائية", "ithra"), ("البحث المتقدم", "search"),
    ("اسأل المكتبة", "ask"), ("المسارات العلمية", "paths"), ("أدوات الدراسة", "dirasa"), ("حفظ المتون", "hifz"),
    ("اختبارات الكتب", "quizzes"), ("اختصار الكتب", "summary"), ("الكراسات", "kurrasat"), ("التشجير", "tashjir"),
    ("سؤال وجواب", "qa"), ("معجم المصطلحات", "lexicon"), ("التراجم", "tarajim"), ("الخط الزمني", "timeline"),
    ("قارن بين كتابين", "compare"), ("قبسات", "qabasat"), ("العربية لغير الناطقين", "arabic"), ("الصوتيات", "audio"),
    ("الراديو", "radio"), ("المرئيات", "videos"), ("القراءة الجماعية", "groups"), ("تحدي القراءة", "challenges"),
    ("مجتمع المكتبة", "community"), ("جديد الإصدارات", "releases"), ("الإحصاءات", "stats"), ("الطلائع", "talaea")], 4),
      kicker="المكتبة العامة", title="كتب التراث والخدمات العلمية", r="hub/aam")
slide(f'''<div class="split"><div class="txt"><p class="body" style="margin-top:0">كل مسألة في خمسة أبواب ثابتة، تتقدمها تقريرات مشايخ الدعوة، وكل فقرة منسوبة إلى كتابها وصفحتها.</p>
<div class="flow v"><span>التعريف</span><span>التأصيل والأدلة</span><span class="hi">تقريرات مشايخ الدعوة</span><span>أقوال أهل العلم</span><span>الخلاصة</span></div></div>
<div class="devs">{laptop("aqeeda", "mawsua/aqeeda", 600)}</div></div>''',
      kicker="المكتبة العامة", title="الموسوعات: منهج واحد", r="mawsua/aqeeda")
slide(f'''<div class="split"><div class="txt">{chips([("العقيدة", "mawsua/aqeeda"), ("الفقه", "mawsua/fiqh"), ("التفسير", "mawsua/tafsir"), ("علوم القرآن", "mawsua/quran"), ("الفكر والمذاهب", "mawsua/fikr"), ("الدعوة", "mawsua/dawa"), ("اللغة العربية", "mawsua/lugha"), ("التاريخ والسيرة", "mawsua/tarikh"), ("الآداب والأخلاق", "mawsua/adab"), ("التربية", "mawsua/tarbiya"), ("التزكية", "mawsua/tazkiya"), ("الأسرة", "mawsua/usra"), ("السياسة الشرعية", "mawsua/siyasa"), ("آثار السلف", "athar")], 3)}
<p class="body">ولكل موسوعة اختبار «المِسبار» يقيس مستوى القارئ في علمها، وفي «آثار السلف» ٨٩٨ أثرًا عن ٨٦ علمًا، منسوبةً إلى مصادرها.</p></div>
<div class="devs">{phone("mawsua", "mawsua", 240)}</div></div>''',
      kicker="المكتبة العامة", title="أربع عشرة موسوعة", r="mawsua")
slide(f'''<div class="split"><div class="txt">{cards([
    ("التراجم والأعلام", "سير مشايخ الدعوة وأعلام الأمة.", "tarajim"),
    ("الخط الزمني", "القرون الهجرية وأعلام كل قرن.", "timeline"),
    ("معجم المصطلحات", "التعريف من كتب أهل كل فن.", "lexicon"),
    ("المصادر الإثرائية", "بحوث ودراسات من مراكز علمية.", "ithra")], 2)}</div>
<div class="devs">{phone("timeline", "timeline", 210, "الخط الزمني")}{phone("lexicon", "lexicon", 210, "المعجم")}</div></div>''',
      kicker="المكتبة العامة", title="التراجم والمعاجم والمصادر", r="tarajim")

# ——— البحث ———
slide(f'''<div class="split"><div class="txt">{feats([
    ("بحث فوري شامل", "كل مواضع الكلمة في الكتب والمقالات معًا.", "search?q=التقوى"),
    ("الكلمة ومشتقاتها وجذرها", "بحث صرفي، لا مطابقة حرفية فقط.", "search?q=التقوى"),
    ("تصفية دقيقة", "بالمؤلف والقسم والقرن، والبحث بالصوت أيضًا.", "search")])}</div>
<div class="devs">{laptop("search", "search?q=التقوى", 560)}{phone("search", "search?q=التقوى", 190)}</div></div>''',
      kicker="البحث", title="ابحث في المكتبة كلها", r="search")
slide(f'''<div class="split"><div class="txt">{feats([
    ("اسأل المكتبة", "مساعد بحثي يجيب من كتب المكتبة، ويذكر الكتاب والصفحة.", "ask"),
    ("سؤال وجواب من الكتب", "أسئلة وأجوبتها بنص المصدر، لا بصياغة آلية.", "qa"),
    ("خبراء المكتبة", "مساعدون متخصصون في العلوم، يلتزمون منهجًا علميًّا واحدًا.", "experts")])}</div>
<div class="devs">{phone("ask", "ask", 230, "اسأل المكتبة")}{laptop("experts", "experts", 500, "الخبراء")}</div></div>''',
      kicker="البحث", title="مساعد يُحيل إلى المصدر", r="ask")

# ——— التعلم ———
slide(f'''<div class="split"><div class="txt">{nums([("١١", "علمًا", "paths"), ("٣", "مستويات لكل علم", "paths")], 2)}
<p class="body">مبتدئ فمتوسط فمتقدم، ولكل كتاب اختباره؛ أو اصنع مسارك من كتب المكتبة بوِرد يومي وتذكير.</p></div>
<div class="devs">{laptop("paths", "paths", 600)}{phone("paths", "paths", 210)}</div></div>''',
      kicker="التعلّم", title="المسارات العلمية", r="paths")
slide(f'''<div class="split"><div class="txt">{nums([("٢١", "كراسة مذاكرة", "kurrasat"), ("١١", "تشجيرًا", "tashjir"), ("٩", "كتب باختبارات", "quizzes"), ("٨", "مختصرات محررة", "summary")], 2)}
<p class="body">تُقرأ في الموقع وتُحمَّل: PDF للطباعة، وWord للتحرير، وHTML يعمل دون إنترنت، وبطاقات حفظ.</p></div>
<div class="devs">{laptop("dirasa", "dirasa", 560)}{phone("kurrasat", "kurrasat", 200)}</div></div>''',
      kicker="التعلّم", title="أدوات الدراسة", r="dirasa")
slide(f'''<div class="split"><div class="txt">{feats([
    ("حفظ المتون", "سُلَّم متدرج للمتون العلمية، بمراجعة متباعدة تذكّرك بما يوشك أن يُنسى.", "hifz"),
    ("اختبارات الكتب", "١٥ سؤالًا في المستوى السهل، و٣٠ في المتوسط، و٥٠ في المتقدم، ولكل سؤال صفحته في الكتاب.", "quizzes"),
    ("شهادة إتمام", "لمن أنهى الكتاب واجتاز اختباره.", "quizzes"),
    ("المِسبار", "مقياس مستواك في كل علم من علوم الموسوعات.", "mawsua")])}</div>
<div class="devs">{laptop("quizzes", "quizzes", 520)}{phone("hifz", "hifz", 210)}</div></div>''',
      kicker="التعلّم", title="احفظ واختبر نفسك", r="hifz")
slide(f'''<div class="split"><div class="txt">{feats([
    ("تشجير الكتب", "خرائط ذهنية بثلاثة مستويات لكل كتاب وعلم.", "tashjir"),
    ("اختصار الكتب", "مختصر بألفاظ المؤلف يراعي السياق.", "summary"),
    ("قارن بين الكتب", "مقارنة علمية بين كتابين إلى ستة كتب.", "compare"),
    ("شرح الكتب والمتون", "كلام المؤلف متميز من كلام الشارح.", "sharh")])}</div>
<div class="devs">{laptop("tashjir", "tashjir", 560)}{phone("tashjir", "tashjir", 200)}</div></div>''',
      kicker="التعلّم", title="افهم بنية الكتاب", r="tashjir")

# ——— المسموع والمرئي، والناشئة، والمجتمع ———
slide(f'''<div class="split"><div class="txt">{feats([
    ("كتب مسموعة", "مع النص متزامنًا، وتعمل والشاشة مغلقة.", "audio"),
    ("راديو المكتبة", "بث متواصل لدروس وكتب مختارة.", "radio"),
    ("مكتبة المرئيات", "قبسات من الكتب وسير وتراجم، كل مقطع منسوب إلى كتابه وصفحته.", "videos"),
    ("ضوابط شرعية", "لا موسيقى، ولا صور لذوات الأرواح، والآية تُعرض ولا تُتلى بصوت مصنَّع.", "videos")])}</div>
<div class="devs">{phone("audio", "audio", 220, "الصوتيات")}{phone("videos", "videos", 220, "المرئيات")}</div></div>''',
      kicker="المسموع والمرئي", title="العلم بالصوت والصورة", r="audio")
slide(f'''<div class="split"><div class="txt">{feats([
    ("الطلائع", "قصص وحفظ ومسابقات وألغاز، بتصميم يناسب الصغار.", "talaea"),
    ("مجلة «تحت العشرين»", "عدد شهري للفتيان من ١٢ إلى ١٥ سنة.", "talaea/mag"),
    ("منهج «البداية»", "منهج متدرج للشباب من ١٥ إلى ٢٠ سنة.", "talaea")])}</div>
<div class="devs">{laptop("talaea", "talaea", 520)}{phone("mag", "talaea/mag", 200)}</div></div>''',
      kicker="الناشئة", title="الطلائع", r="talaea")
slide(f'''<div class="split"><div class="txt">{feats([
    ("من الحروف إلى النص", "منهج يبدأ بالحروف والحركات وينتهي بقراءة القرآن والحديث.", "arabic"),
    ("تمارين الأساس والبنيان", "نحو ٣٢٠٠ سؤال من كتابي الشيخ مصطفى دياب.", "arabic"),
    ("ترجمة الكلمة بحسب سياقها", "بالضغط المطول عليها في القارئ.", "arabic")])}</div>
<div class="devs">{laptop("arabic", "arabic", 560)}{phone("arabic", "arabic", 200)}</div></div>''',
      kicker="غير الناطقين بالعربية", title="العربية لغير الناطقين بها", r="arabic")
slide(cards([("القراءة الجماعية", "حلقات تقرأ كتابًا بخطة وموعد مشترك.", "groups"),
             ("تحدي القراءة", "كتب بمدة محددة يتنافس فيها الأعضاء.", "challenges"),
             ("مجتمع المكتبة", "مختارات الأعضاء من نصوص الكتب.", "community"),
             ("كتاب الأسبوع والمسألة", "عرض كتاب، وأقوال المشايخ في مسألة.", "weekly"),
             ("النشرة البريدية", "جديد الكتب والإصدارات كل أسبوع.", "newsletter"),
             ("جديد الإصدارات", "جديد كتب المشايخ ودور النشر.", "releases")], 3),
      kicker="المجتمع", title="القراءة في جماعة", r="community")
slide(f'''<div class="split"><div class="txt">{feats([
    ("يُثبَّت كالتطبيق", "على Windows وmacOS وAndroid وiPhone من المتصفح مباشرة.", "about"),
    ("يعمل دون إنترنت", "احفظ أي كتاب على جهازك واقرأه بلا اتصال.", "about"),
    ("واجهة تتكيف مع الجهاز", "أعمدة على الشاشة العريضة، وشريط سفلي على الهاتف، بالعربية والإنجليزية.", "about")])}</div>
<div class="devs">{monitor("wahy", "hub/wahy", 560)}{phone("wahy", "hub/wahy", 200)}</div></div>''',
      kicker="على كل جهاز", title="تطبيق على كل جهاز", r="")

# ——— المنهج والمزايا ———
slide(cards([("مقابلة النص بالمصورة", "تُرصد أخطاء التعرف الضوئي، ويُوسَم النص الآلي بذلك.", "standards"),
             ("المصدر الواحد", "تصحيح الأصل يسري إلى الصوت والتشكيل والاختبارات.", "standards"),
             ("كل نقل بإحالته", "الإجابة بنص صاحبها، مع الكتاب والصفحة.", "qa"),
             ("معايير معلنة", "دليل مكتوب للتحرير والتوثيق والنشر.", "standards"),
             ("ضوابط شرعية", "في الصوت والصورة والإعلام كله.", "videos"),
             ("المراجعة البشرية", "ما تولده الأدوات مسودة حتى تعتمده الإدارة.", "standards")], 3),
      kicker="المنهج", title="الأمانة العلمية قبل التقنية", r="standards")
slide('''<table class="cmp chk"><thead><tr><th>الخدمة</th><th>الشائع في المكتبات الرقمية</th><th>مكتبة الدعوة</th></tr></thead><tbody>
<tr><td>تراث مشايخ الدعوة بمصر مجموعًا في موضع واحد</td><td>متفرق</td><td class="y">✓</td></tr>
<tr><td>خدمات على الكلمة والعبارة والفقرة داخل الكتاب</td><td>نادر</td><td class="y">✓</td></tr>
<tr><td>قبسات وقوالب جاهزة للنشر مقرونة بمصدرها</td><td>نادر</td><td class="y">✓</td></tr>
<tr><td>النص والمصورة جنبًا إلى جنب</td><td>غالبًا أحدهما</td><td class="y">✓</td></tr>
<tr><td>بحث صرفي ومساعد يُحيل إلى الصفحة</td><td>بحث حرفي</td><td class="y">✓</td></tr>
<tr><td>مسارات وحفظ واختبارات وكراسات وتشجير</td><td>قليل</td><td class="y">✓</td></tr>
<tr><td>كتب مسموعة ومرئيات منضبطة شرعيًّا</td><td>قليل</td><td class="y">✓</td></tr>
<tr><td>بوابتان للناشئة ولغير الناطقين بالعربية</td><td>نادر</td><td class="y">✓</td></tr>
</tbody></table><p class="note">لم نُسمِّ أحدًا؛ فلكل مكتبة رقمية فضلها وجهدها المشكور، وإنما المقصود بيان ما أضافته هذه المكتبة.</p>''',
      kicker="المزايا", title="ما اجتمع فيها", r="about")
slide(f'''<div class="split"><div class="txt"><p class="body" style="margin-top:0">الغاية أن تكون المكتبة المرجع الأول كلما سُئلت محركات البحث أو مساعدات الذكاء الاصطناعي عن مسألة كتب فيها مشايخ الدعوة.</p>
{feats([("صفحة لكل كتاب ومؤلف ومقال", "ببيانات منظمة تفهمها محركات البحث.", "library?c=dawah"),
        ("دليل لمساعدات الذكاء الاصطناعي", "ملف llms.txt يعرّفها بالموقع ويضبط ما يجوز لها.", "https://dawahlibrary.org/llms.txt")])}</div>
<div class="ask"><p class="k">سؤال يطرحه باحث</p><p class="q">ما موقف الدعوة السلفية بمصر من العمل السياسي؟</p><p class="k">فيجد في المكتبة</p>
{feats([("كتاب «الدعوة السلفية والعمل السياسي»", "بنصه ومصورته وصوته.", "book/p2d64fddf"), ("بيانات الدعوة ومقالات المشايخ", "", "bayanat"), ("موسوعة السياسة الشرعية", "باب «تقريرات مشايخ الدعوة».", "mawsua/siyasa")])}</div></div>''',
      cls="dark", kicker="الانتشار", title="أن تكون المكتبة المرجع الأول", r="about")

# ——— الختام ———
slide(f'''<div class="split"><div class="txt">{cards([
    ("زيادة الكتب", "استكمال مؤلفات مشايخ الدعوة في كل القضايا التي كتبوا فيها.", "library?c=dawah"),
    ("إثراء الأقسام", "توسيع الموسوعات والتفريغات والفتاوى والشروح.", "mawsua"),
    ("تعميم الخدمات", "اختبارات واختصار وتشجير وصوت لكل كتاب مكتمل.", "dirasa"),
    ("الضبط والمراجعة", "مقابلة النصوص بمصوراتها واعتمادها.", "standards")], 2)}</div>
<div class="devs">{laptop("libdawah", "library?c=dawah", 520)}</div></div>''',
      kicker="ما بعد البناء", title="المرحلة القادمة: الإثراء", r="library?c=dawah")

SL.append(("cover light end", f'''<div class="cv2">
  <div class="brand"><img src="img/logo-sdsl.png" alt="شعار مكتبة الدعوة السلفية الرقمية"><h1 class="cname">{a("جَزَاكُمُ اللَّهُ خَيْرًا", "")}</h1></div>
  <div class="cvt">
  <p class="lead">المكتبة مفتوحة للجميع مجانًا، وهي في مرحلتها التجريبية؛ جرّبها وأرسل إلينا ملاحظاتك. ابدأ من أي قسم، أو امسح الرمز.</p>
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
