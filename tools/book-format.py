#!/usr/bin/env python3
"""التنسيق الموحد لنصوص كتب مكتبة الدعوة (طلب المدير، ٢٠ ديسمبر ٢٠٢٦).

الغاية: صفّ احترافي متناسق في كل الكتب — العناوين بمستوياتها، والآيات ﴿ ﴾، والأحاديث والآثار « »، ورؤوس الفقرات،
والعناصر المرقمة كل عنصر في سطره، وما ميّزه المؤلف في المطبوع (خط عريض، فقرة في إطار، فائدة أو تنبيه أو قاعدة) —
على نسق أفضل الكتب المنسقة في المكتبة، ومسترشدًا بصورة الصفحة المطبوعة إن وُجدت (رعاية لمقاصد المؤلف في التمييز).

الضمان العلمي: لا يتغير حرف ولا حركة. بعد تنسيق كل صفحة يُقارن «لبّ» النص قبل وبعد (الحروف والحركات وعلامات الترقيم
بعد حذف علامات التنسيق المسموحة والأقواس والمسافات وفواصل الأسطر)، فإن اختلف حرف واحد رُفضت الصفحة وبقي نصها كما كان.
وما بين ﴿ ﴾ يجب أن يكون من ألفاظ القرآن (data/quran)، وإلا رُفضت الصفحة.

قرارات المدير (٢٠ ديسمبر): التعميم مباشرة على الكتب، والنشر تلقائي بعد الفحص، والحصة من حصة تدقيق الكتب (review)،
والبداية بكتب مكتبة الدعوة مع التدقيق والمطابقة: يُنسَّق الكتاب الذي اكتمل تدقيقه على المصورة (أو الإلكتروني)، المصوَّر أولًا.

علامات التنسيق (يعرضها القارئ app.js pageHtml): «# » عنوان رئيس، «## » فرعي، «### » ثالث، «@@ » سطر في الوسط،
«:: » فقرة مميزة في إطار، «**…**» تمييز كلمات داخل السطر، والعنصر المرقم يبدأ سطره برقمه «1- » أو «(١) » أو «- ».

الاستعمال:
  python3 tools/book-format.py --clean [id...]        التنظيف الآلي المجاني لكل الكتب (بلا نموذج) ← data/fmt/clean.json
  python3 tools/book-format.py --plan                 قائمة الكتب التي تحتاج التنسيق (JSON)
  python3 tools/book-format.py --run [id...]          ينسّق (حتى FMT_PAGES صفحة لكل كتاب، وFMT_CALLS طلبًا للجولة)
  python3 tools/book-format.py --check <id> <page>    يعرض فحص اللب لصفحة (بلا نموذج)
الحالة: data/fmt/state.json (بصمة لبّ كل صفحة نُسّقت؛ فإن تغيّر نصها بتدقيق لاحق أُعيد تنسيقها)،
والنسخة السابقة لكل صفحة: data/fmt/prev/<id>.json، والتقرير: data/fmt/report.json.
"""
import datetime, hashlib, importlib.util, json, os, re, subprocess, sys, tempfile, time, unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "data"); OUT = os.path.join(D, "fmt")
PER_CALL = max(1, int(os.environ.get("FMT_PER_CALL", "3")))
MAX_PAGES = int(os.environ.get("FMT_PAGES", "90"))      # صفحات الكتاب الواحد في الجولة
MAX_CALLS = int(os.environ.get("FMT_CALLS", "120"))     # طلبات Gemini في الجولة كلها (داخل حصة review)
MINUTES = float(os.environ.get("FMT_MINUTES", "150"))
T0 = time.time()
jl = lambda p, d=None: json.load(open(p, encoding="utf-8")) if os.path.exists(p) else d


def js(p, o, compact=False):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, "w", encoding="utf-8") as f:
        json.dump(o, f, ensure_ascii=False, **({"separators": (",", ":")} if compact else {"indent": 1}))


# ---------- لبّ النص: ما يجب ألا يتغير ----------
LEAD = re.compile(r"^[ \t]*(?:#{1,3}[ \t]+|::[ \t]+|@@[ \t]+|%%[ \t]+|<<[ \t]+)", re.M)
DROP = re.compile(r"[\s﴿﴾«»{}\"“”]|\*\*")


def core(t):
    """الحروف والحركات والترقيم بعد حذف علامات التنسيق المسموحة والأقواس والمسافات."""
    return DROP.sub("", LEAD.sub("", t or ""))


def sig(t):
    return hashlib.md5(core(t).encode()).hexdigest()[:12]


TASH = re.compile(r"[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]")


def bare(w):
    w = TASH.sub("", w); w = re.sub("[أإآٱ]", "ا", w).replace("ى", "ي").replace("ة", "ه")
    return re.sub(r"[^\u0621-\u064a]", "", w)


_QW = None


def quran_words():
    global _QW
    if _QW is None:
        _QW = set()
        for p in ("quran/quran-tash.json", "quran/uthmani.json"):
            q = jl(os.path.join(D, p))
            if not q: continue
            for s in q.get("suras") or []:
                for a in s.get("ayat") or []: _QW.update(bare(w) for w in str(a).split())
            if _QW: break
        _QW.discard("")
    return _QW


def quran_ok(t):
    """ما بين ﴿ ﴾ من ألفاظ القرآن (٨٠٪ من كلماته على الأقل)؛ أرقام الآيات ﴿١﴾ تُتجاوز."""
    Q = quran_words()
    if not Q: return True
    for m in re.finditer(r"﴿([^﴾]{6,})﴾", t):
        ws = [bare(w) for w in m.group(1).split()]; ws = [w for w in ws if len(w) > 1]
        if len(ws) >= 3 and sum(1 for w in ws if w in Q) / len(ws) < 0.8: return False
    return True


def diffhint(old, new):
    """موضع الاختلاف الأول بين لبّي النصين (للتقرير): ما كان → ما صار."""
    import difflib
    a, b = core(old), core(new)
    for t, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
        if t != "equal": return "%s→%s (…%s…)" % (a[i1:i2][:12] or "∅", b[j1:j2][:12] or "∅", a[max(0, i1 - 10):i1 + 10])
    return ""


def _coremap(t):
    """[(حرف اللب، موضعه في النص)] بالترتيب نفسه الذي يحسبه core()."""
    out, lead = [], set()
    for m in LEAD.finditer(t): lead.update(range(m.start(), m.end()))
    i = 0
    while i < len(t):
        if t.startswith("**", i): i += 2; continue
        c = t[i]
        if i not in lead and not DROP.match(c): out.append((c, i))
        i += 1
    return out


REPAIR_MAX = int(os.environ.get("FMT_REPAIR", "12"))


def repair(old, new):
    """إسقاط تنسيق النموذج على حروف الأصل: يُبقي تقسيم الأسطر وعلامات التنسيق التي وضعها النموذج، ويأخذ الحروف والحركات والترقيم
    من النص الأصلي، فيُعاد ما حذفه النموذج ويُسقط ما زاده أو بدّله. يعيد (النص، عدد الإصلاحات) أو (None, n) إن كثرت."""
    import difflib
    new = re.sub(r"^\s*صفحة\s*[\d٠-٩]+\s*\n", "", new)  # اسم الصفحة الذي كُتب في أول النص
    O, N = _coremap(old), _coremap(new)
    sm = difflib.SequenceMatcher(None, [c for c, _ in O], [c for c, _ in N], autojunk=False)
    nmap, fixes = {}, 0
    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag == "equal":
            for d in range(i2 - i1): nmap[j1 + d] = i1 + d
        else: fixes += max(i2 - i1, j2 - j1)
    if fixes > REPAIR_MAX: return None, fixes
    npos = {pos: k for k, (_, pos) in enumerate(N)}
    out, last = [], -1  # last: آخر موضع لبّ من الأصل نُقل
    def gap(upto):  # حروف الأصل (وما بينها من مسافات) التي أسقطها النموذج قبل الموضع upto
        nonlocal last
        if upto <= last + 1: return
        a = O[last + 1][1]; b = O[upto - 1][1] + 1; seg = old[a:b]
        glued = last >= 0 and not re.search(r"\s", old[O[last][1] + 1:a])  # ما أسقطه النموذج ملتصق في الأصل بما قبله: «الله)»
        if glued and out and out[-1].isspace() and len(out[-1]) == 1:
            ws = [];
            while out and out[-1].isspace() and len(out[-1]) == 1: ws.insert(0, out.pop())
            out.append(seg); out.extend(ws)
        else: out.append(seg)
        last = upto - 1
    i = 0
    while i < len(new):
        if new.startswith("**", i): out.append("**"); i += 2; continue
        k = npos.get(i)
        if k is None: out.append(new[i]); i += 1; continue           # تنسيق أو مسافة من النموذج
        if k in nmap: gap(nmap[k]); out.append(O[nmap[k]][0]); last = nmap[k]
        i += 1                                                        # حرف زاده النموذج أو بدّله: يُسقط
    gap(len(O))
    t = "".join(out)
    return (t if core(t) == core(old) else None), fixes


PUNCT_SP = re.compile(r"(\S+)[ \t]+([.،؛:!؟?,)\]»﴾])")


def unspace(old, new):
    """النموذج قد يزيد مسافة قبل علامة الترقيم («ضرورة .»، «الإيمان ،») ولا يكشفها فحص الحروف لأنه يتجاهل المسافات؛
    تُحذف المسافة إذا كانت الكلمة ملتصقة بالعلامة في الأصل ولم تأت فيه منفصلة عنها."""
    def f(m):
        w, c = m.group(1), m.group(2)
        return w + c if (w + c) in old and not re.search(re.escape(w) + r"[ \t]+" + re.escape(c), old) else m.group(0)
    return PUNCT_SP.sub(f, new)


def valid(old, new):
    if not new or core(new) != core(old): return "تغيّر حرف أو حركة"
    if not quran_ok(new): return "قوسا آية حول غير القرآن"
    if new.count("﴿") != new.count("﴾") or new.count("«") != new.count("»") and old.count("«") == old.count("»"): return "قوس غير مغلق"
    return ""


# ---------- التنظيف الآلي المحفوظ (بلا نموذج): ما يظهر غريبًا في مقدمات الكتب وصفحات العناوين ----------
# طلب المدير (٢٠ ديسمبر): «إصلاح النصوص التي تظهر غريبة في مقدمات الكتب التي تكون في المصورة رموزًا أو زخرفة»، حلول تلقائية
# تُطبَّق على كل كتاب في المكتبة وعلى كل كتاب جديد (مصوَّر، أو تفريغ صوتي أو مرئي، أو مستورد من رابط) في كل جولة.
PRES = re.compile(r"[\uFB50-\uFDCF\uFE70-\uFEFC]+")  # أشكال العرض العربية (حروف منفصلة من طبقة نص الـPDF): «ﻣﻜﺘﺒﺔ» ← «مكتبة»؛ لا تمس ﷺ وأخواتها
PUA = re.compile(r"[\ue000-\uf8ff\ufffd]")  # رموز خطوط الزخرفة: تُحذف من أسطر الزخرفة وحدها؛ وفي سطر عربي قد تكون ﷺ أو ترضيًا فتبقى ويُبلَّغ عنها
INV = re.compile(r"[\u200b\u200e\u200f\u202a-\u202e\ufeff]")  # محارف خفية لا تُرى ولا تُقرأ
ARL = re.compile(r"[\u0621-\u064A]")
SEPL = re.compile(r"^\s*(?:@@\s*)?[*•۞✿❁\-–—_ ]+\s*$")  # فواصل الأقسام تبقى (يعرضها القارئ)


HTMLT = re.compile(r"</?(?:div|span|font|p|br|b|i|u|sup|sub)\b[^>]*>", re.I)  # بقايا وسوم من مصادر الاستيراد (تظهر نصًّا غريبًا)
KEEP_P = set("«»﴿﴾،؛؟…ـ")


def deco(st_):
    """سطر زخرفة: لا حرف عربي ولا رقم ولا حرف لاتيني، وأكثره رموز زخرفة غير لاتينية (❁ ✿ ۞ ✦ ◆ …).
    لا يُحذف بها شيء من علامات الكتابة المعتادة: (*) و**** و...... و# 2 - و] : تبقى كلها."""
    t = re.sub(r"^(?:#{1,3}|@@|<<|%%|::)\s*", "", st_)
    if ARL.search(t) or re.search(r"[0-9٠-٩A-Za-z]", t): return False
    ch = [c for c in t if not c.isspace()]
    sym = [c for c in ch if ord(c) > 127 and unicodedata.category(c)[0] in "SP" and c not in KEEP_P]
    return len(sym) >= 2 and len(sym) / max(1, len(ch)) >= 0.5


def sanitize(t, O, ocr):
    """يعيد (النص بعد التنظيف، عدد الرموز المجهولة الباقية في أسطر عربية). محافظ: لا يحذف سطرًا فيه حرف عربي أو رقم أو حرف لاتيني،
    ولا رمزًا مجهولًا داخل كلام عربي، ولا يمس مسافات سطر لم يُصلَح."""
    out, unk = [], 0
    for l in (t or "").split("\n"):
        o = l
        l = PRES.sub(lambda m: unicodedata.normalize("NFKC", m.group(0)), l)
        l = INV.sub("", l)
        l = HTMLT.sub("", l)
        if O is not None and ocr: l = O.honor_words(l)  # رموز الترضي والصلاة من خط الزخرفة — للمصوَّر وحده
        elif O is not None:
            for k, v in getattr(O, "HONOR_GLYPHS", {}).items(): l = l.replace(k, v)
        if ARL.search(l): unk += len(PUA.findall(l))
        else:
            l = PUA.sub("", l); st_ = l.strip()
            if o.strip() and not st_: continue                       # كان رموز زخرفة أو وسومًا خالصة
            if st_ and not SEPL.match(st_) and deco(st_):             # سطر زخرفة: فاصل أقسام مكرر الرمز يُوحَّد «* * *»، وما سواه يُحذف
                core_ = [c for c in re.sub(r"^(?:@@|<<|%%|::)\s*", "", st_) if not c.isspace()]
                if len(core_) >= 2 and len(set(core_)) <= 2: out.append("@@ * * *")
                continue
            if ocr and st_ and all(unicodedata.category(c) == "Mn" or c.isspace() for c in st_): continue  # حركات شاردة بلا حروف (بقايا القراءة الآلية)
        if l != o: l = re.sub(r"(?<=\S)[ \t]{2,}(?=\S)", " ", l).rstrip()
        out.append(l)
    return "\n".join(out), unk


# ---------- الطلب ----------
RULES = """أنت مُخرِج ومنسِّق محترف لكتب العلم الشرعي العربية. أمامك صفحات من كتاب: لكل صفحة سطر «صفحة K»%s ثم نصها المنشور بين <<< و>>>.
المطلوب: إعادة نص كل صفحة كما هو حرفًا بحرف، مع إضافة علامات التنسيق وتقسيم الأسطر فقط، لصفٍّ موحد احترافي دقيق علميًّا وفنيًّا.
ممنوع منعًا باتًّا: تغيير أي حرف أو حركة أو همزة أو علامة ترقيم، أو حذف كلمة، أو زيادة كلمة، أو إعادة ترتيب، أو تصحيح خطأ —
ولو خالف النصُّ الصورةَ أو بدا خطأً ظاهرًا: انقل الحروف والحركات وعلامات الترقيم (. ، : ؛ ؟ ! - …) والأرقام وأقواس ( ) [ ] كما هي في النص المنشور تمامًا،
ولا تكتب حركة لم تكن ولا تحذف حركة كانت، ولا تحوّل رقمًا هنديًّا إلى عربي أو العكس. الصورة للاسترشاد بالتمييز والعناوين وحدها، لا لتصحيح الحروف.
علامات التنسيق المسموحة وحدها:
- «# » أول السطر: عنوان رئيس (باب، فصل، كتاب، عنوان الدرس). «## » عنوان فرعي (مسألة، مبحث، فقرة معنونة). «### » عنوان ثالث أصغر.
  العنوان سطر مستقل كما هو في النص (لا تحذف منه ولا تضف إليه شيئًا، ولو نقطة أو نقطتين)؛ ولا تجعل جملة من الكلام عنوانًا إلا إن كانت عنوانًا في الكتاب.
- «﴿ ﴾» حول نص الآية القرآنية وحدها إن لم تكن بين قوسين، أو بدل { } المحيطة بها. ولا تضعهما حول غير القرآن أبدًا.
- «« »» حول متن الحديث النبوي والأثر المنقول بنصه إن لم يكن محاطًا بقوسين، أو بدل علامات " " المحيطة به.
- «@@ » أول السطر: سطر في الوسط (البسملة، الأبيات المفردة، العناوين الوسطى في المطبوع، أسطر الغلاف).
- «:: » أول السطر: فقرة مميزة في المطبوع (في إطار أو خلفية أو بخط مختلف)، أو فائدة أو تنبيه أو قاعدة أو خلاصة أبرزها المؤلف.
- «**…**» حول كلمات ميّزها المؤلف داخل السطر بخط عريض أو لون؛ ورؤوس الفقرات القصيرة قبل النقطتين («فائدة:»، «الدليل:»، «أولًا:») تُترك كما هي فالموقع يميّزها.
- العناصر المرقمة أو المعدودة (1- ، ٢- ، (١) ، أولًا: ، - ) كل عنصر في سطر مستقل يبدأ برقمه كما هو في النص.
- تقسيم الفقرات: سطر لكل فقرة؛ والفقرة الواحدة المقطوعة بأسطر المطبوع تُضم في سطر واحد.
قواعد:
- توحيد مستويات العناوين في الكتاب كله: العناوين المتناظرة (بنود سلسلة مرقمة، أو أسماء أعلام متتالية، أو مسائل باب واحد) بمستوى واحد،
  والباب أو الفصل أعلى من مسائله. ستجد قبل الصفحات «عناوين الكتاب الحالية»: اتبع مستوياتها الصحيحة، وصحّح ما خالف نظيره منها في هذه الصفحات.
- لا تضف أسطرًا فارغة.
- التمييز يتبع المطبوع%s؛ فما لم يميّزه المؤلف لا تبتدع له تمييزًا سوى العناوين الظاهرة والآيات والأحاديث والعناصر المرقمة.
- اترك كما هي: الأسطر التي تبدأ بـ «%% » أو «<< »، وسطر الشرطات ____ وما بعده من الحواشي (لا تغيّر أسطر الحواشي إلا فصل كل حاشية في سطرها)، وأرقام الحواشي (١) في النص، والجداول | |، و[رسم: …].
- إن كانت الصفحة منسقة جيدًا فأعدها كما هي.
مثال لصفحة منسقة على النسق المطلوب:
# تذكر دائماً (2)
## الأهداف
1- أن يتعلم المتعلم ما يقوله عند سماع الرعد
2- أن يحفظ الأذكار الواردة
## 18- عند نزول المطر
« مُطِرْنَا بِفَضْلِ اللهِ وَرَحْمَتِهِ » (1).
@@ بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
## مقدار زكاة الفطر:
الواجب إخراج الصاع والصاع معروف...
:: فائدة: من أدرك ركعة من الصلاة فقد أدرك الصلاة.
أخرج JSON وحده، مفتاحه رقم الصفحة K وقيمته نص الصفحة المنسق كاملًا: {"K": "النص المنسق", ...}"""


def _json(t):
    t = re.sub(r"^```(?:json)?|```$", "", (t or "").strip(), flags=re.M).strip()
    try: return json.loads(re.search(r"\{.*\}", t, re.S).group(0))
    except Exception: return None


def load_ocr():
    sys.path.insert(0, os.path.join(ROOT, "tools")); argv = sys.argv; sys.argv = argv[:1]
    sp = importlib.util.spec_from_file_location("ocr_pdf", os.path.join(ROOT, "tools", "ocr-pdf.py"))
    O = importlib.util.module_from_spec(sp); sp.loader.exec_module(O); sys.argv = argv
    return O


def text_path(bid):
    for p in (os.path.join(D, "books", bid + ".json"), os.path.join(ROOT, "vols", bid + ".json")):
        if os.path.exists(p): return p
    return None


def ready(b):
    return not b.get("ocr") or (b.get("unrev") or 0) + (b.get("unc") or 0) == 0


def words(t): return len(re.findall(r"[ء-ي]+", t or ""))


def todo_pages(bid, P, st):
    done = (st.get(bid) or {}).get("p") or {}
    return [i for i, p in enumerate(P) if words(p) >= 15 and done.get(str(i)) != sig(p)]


def plan():
    cat = jl(os.path.join(D, "catalog.json"), {"books": []}); st = jl(os.path.join(OUT, "state.json"), {}) or {}
    out = []
    for b in cat["books"]:
        if (b.get("col") or "dawah") != "dawah" or b.get("hidden") or b.get("demo") or not ready(b): continue
        tp = text_path(b["id"])
        if not tp: continue
        n = len(todo_pages(b["id"], jl(tp, {}).get("pages") or [], st))
        if n: out.append((0 if (b.get("ocr") or b.get("pdf") or b.get("img")) else 1, n, b["id"]))
    out.sort()  # المصوَّر المدقَّق أولًا (التنسيق مع التدقيق والمطابقة)، ثم الأقصر فالأطول ليكتمل الكتاب سريعًا
    return [x[2] for x in out]


def run(ids):
    O = load_ocr(); cat = jl(os.path.join(D, "catalog.json"), {"books": []}); B = {b["id"]: b for b in cat["books"]}
    stp = os.path.join(OUT, "state.json"); st = jl(stp, {}) or {}
    rep = jl(os.path.join(OUT, "report.json"), {"books": {}}) or {"books": {}}
    calls = 0; fails = 0; dsp = os.path.join(D, "audit", "derived-state.json")
    for bid in ids:
        if calls >= MAX_CALLS or time.time() - T0 > MINUTES * 60 or fails >= 3: break
        b = B.get(bid); tp = text_path(bid)
        if not b or not tp: continue
        doc = jl(tp); P = doc.get("pages") or []; old_md5 = hashlib.md5(open(tp, "rb").read()).hexdigest()[:12]
        todo = todo_pages(bid, P, st)[:MAX_PAGES]
        if not todo: continue
        pdf = O.local_pdf(bid) if (b.get("pdf") or b.get("ocr") or b.get("img")) else None
        pmap, off = doc.get("pmap") or [], int(b.get("pdfOffset") or 0)
        pn = lambda i: (pmap[i] if i < len(pmap) and pmap[i] else i + 1 + off)
        prevp = os.path.join(OUT, "prev", bid + ".json"); prev = jl(prevp, {}) or {}
        bs = st.setdefault(bid, {"p": {}}); r = rep["books"].setdefault(bid, {"t": b.get("title", ""), "ok": 0, "same": 0, "rej": {}, "clean": 0})
        changed = 0
        hl = []  # مخطط عناوين الكتاب الحالي (يُرسل مع كل طلب ليتوحد المستوى في الكتاب كله)
        for k_, pg_ in enumerate(P):
            for ln in (pg_ or "").split("\n"):
                m_ = re.match(r"(#{1,3})\s+(.{2,70})", ln.strip())
                if m_ and (m_.group(1), m_.group(2)) not in [(a, b_) for a, b_, _ in hl]: hl.append((m_.group(1), m_.group(2), k_ + 1))
        outline = "\n".join("%s %s (ص %d)" % x for x in hl[:80]) or "(لا عناوين بعد)"
        for i in range(len(P)):  # التنظيف الآلي لكل صفحات الكتاب (مجاني) قبل التنسيق
            nt, unk = sanitize(P[i], O, bool(b.get("ocr")))
            if unk: r.setdefault("unk", {})[str(i + 1)] = unk  # رموز مجهولة داخل الكلام: للمراجعة على المصورة
            if nt != (P[i] or ""): prev.setdefault(str(i), P[i]); P[i] = nt; changed += 1; r["clean"] = r.get("clean", 0) + 1
        print("▶", bid, b.get("title", ""), "— صفحات:", len(todo), "مصورة" if pdf else "بلا مصورة", flush=True)
        with tempfile.TemporaryDirectory() as td:
            for c in range(0, len(todo), PER_CALL):
                if calls >= MAX_CALLS or time.time() - T0 > MINUTES * 60: break
                chunk = todo[c:c + PER_CALL]; parts = []
                for i in chunk:
                    parts.append({"text": "صفحة %d" % (i + 1)})
                    if pdf:
                        base = os.path.join(td, "p%d" % i)
                        try:
                            subprocess.run(["pdftoppm", "-r", "150", "-gray", "-jpeg", "-f", str(pn(i)), "-l", str(pn(i)), "-singlefile", pdf, base], check=True, capture_output=True, timeout=120)
                            parts.append(O.img_part(base + ".jpg"))
                        except Exception: pass
                    parts.append({"text": "<<<\n%s\n>>>" % P[i][:9000]})
                parts.insert(0, {"text": "عناوين الكتاب الحالية (للتوحيد):\n" + outline})
                parts.append({"text": RULES % ((" ثم صورتها المطبوعة", " (الصورة)") if pdf else ("", ""))})
                calls += 1
                j = _json(O.gemini_call(parts, max_tokens=16384, models=O.GMODELS_FULL or None))
                if not isinstance(j, dict):
                    fails += 1
                    print("  تعذر الطلب%s" % ("؛ ثلاثة متتالية: نفدت الحصة غالبًا فتتوقف الجولة كلها حتى الجولة القادمة" if fails >= 3 else "؛ يُنتقل إلى الكتاب التالي"), flush=True); break
                fails = 0
                for i in chunk:
                    new = j.get(str(i + 1))
                    new = new.strip() if isinstance(new, str) else ""
                    if new and "\n\n" not in P[i]: new = re.sub(r"\n[ \t]*\n+", "\n", new)  # لا أسطر فارغة زائدة
                    why = valid(P[i], new)
                    if why.startswith("تغيّر") and new:  # إصلاح آلي: حروف الأصل بتنسيق النموذج، إن قلّ الفرق
                        fx, nf = repair(P[i], new)
                        if fx and not valid(P[i], fx) and fx.count("«") >= P[i].count("«") and fx.count("﴿") >= P[i].count("﴿"):
                            new, why = fx, ""; r["fixed"] = r.get("fixed", 0) + 1
                    if not why: new = unspace(P[i], new)
                    if why:
                        r["rej"][str(i + 1)] = why + ((": " + diffhint(P[i], new)) if new and why.startswith("تغيّر") else ""); continue
                    if new == P[i].strip():
                        r["same"] += 1
                    else:
                        prev.setdefault(str(i), P[i]); P[i] = new; changed += 1; r["ok"] += 1
                    bs["p"][str(i)] = sig(P[i]); r["rej"].pop(str(i + 1), None)
        if changed:
            doc["pages"] = P
            raw = open(tp, encoding="utf-8").read()
            js(tp, doc, compact=not raw.lstrip().startswith("{\n"))
            js(prevp, prev, compact=True)
            # تنسيق لا يغيّر حرفًا: تُحدَّث بصمة الكتاب في حالة المشتقات فلا يُعاد تشكيله ولا صوته ولا اختصاره (derived-sync --auto)
            ds = jl(dsp, {}) or {}
            if bid in ds and ds[bid] and ds[bid][0] == old_md5:
                ds[bid][0] = hashlib.md5(open(tp, "rb").read()).hexdigest()[:12]; js(dsp, ds, compact=True)
        r["at"] = datetime.date.today().isoformat(); r["left"] = len(todo_pages(bid, P, st))
        js(stp, st, compact=True)
        print("  نُسّقت %d صفحة، وبقيت كما هي %d، ورُفضت %d" % (r["ok"], r["same"], len(r["rej"])), flush=True)
    tot = {"books": len(rep["books"]), "pages": sum(x["ok"] + x["same"] for x in rep["books"].values()), "cleaned": sum(x.get("clean", 0) for x in rep["books"].values()),
           "rejected": sum(len(x["rej"]) for x in rep["books"].values()), "calls_last_run": calls, "at": datetime.date.today().isoformat()}
    rep["summary"] = tot; js(os.path.join(OUT, "report.json"), rep)
    print("المجموع:", tot)


def clean_all(ids=None):
    """التنظيف الآلي المجاني لكل كتب المكتبة (الدعوة والعامة، المصوَّر والإلكتروني والتفريغ والمستورد من رابط)،
    وللجديد منها في كل جولة. لا يمس كتابًا لم يكتمل تدقيقه على المصورة (مسار التحويل نفسه ينظفه).
    والتنظيف لا يغيّر مضمونًا (محارف خفية، وسوم، رموز زخرفة، أشكال العرض)، فتُحدَّث بصمة المشتقات ولا يُعاد توليد شيء."""
    O = load_ocr(); cat = jl(os.path.join(D, "catalog.json"), {"books": []})
    rp = os.path.join(OUT, "clean.json"); R = jl(rp, {"books": {}}) or {"books": {}}
    dsp = os.path.join(D, "audit", "derived-state.json"); ds = jl(dsp, {}) or {}; dch = False; nb = npg = 0
    for b in cat["books"]:
        if b.get("hidden") or b.get("demo") or not ready(b) or (ids and b["id"] not in ids): continue
        tp = text_path(b["id"])
        if not tp: continue
        try: doc = jl(tp)
        except Exception: continue
        P = doc.get("pages") or []; old_md5 = hashlib.md5(open(tp, "rb").read()).hexdigest()[:12]
        prevp = os.path.join(OUT, "prev", b["id"] + ".json"); prev = None; n = 0; unk = {}
        for i, p in enumerate(P):
            nt, u = sanitize(p, O, bool(b.get("ocr")))
            if u: unk[str(i + 1)] = u
            if nt != (p or ""):
                if prev is None: prev = jl(prevp, {}) or {}
                prev.setdefault(str(i), p); P[i] = nt; n += 1
        if unk: R["books"].setdefault(b["id"], {})["unk"] = unk
        if not n: continue
        raw = open(tp, encoding="utf-8").read(); doc["pages"] = P
        js(tp, doc, compact=not raw.lstrip().startswith("{\n")); js(prevp, prev, compact=True)
        if b["id"] in ds and ds[b["id"]] and ds[b["id"]][0] == old_md5:
            ds[b["id"]][0] = hashlib.md5(open(tp, "rb").read()).hexdigest()[:12]; dch = True
        R["books"].setdefault(b["id"], {}).update({"t": b.get("title", ""), "pages": n, "at": datetime.date.today().isoformat()}); nb += 1; npg += n
        print("  نُظّف", b["id"], b.get("title", "")[:40], "—", n, "صفحة", flush=True)
    if dch: js(dsp, ds, compact=True)
    R["summary"] = {"at": datetime.date.today().isoformat(), "books_last_run": nb, "pages_last_run": npg,
                    "unknown_symbols_books": sum(1 for x in R["books"].values() if x.get("unk"))}
    js(rp, R); print("التنظيف:", R["summary"])


def fix_spaces():
    """إصلاح لمرة واحدة لما نُسّق قبل unspace: الصفحات المحفوظة أصولها في data/fmt/prev."""
    n = 0; dsp = os.path.join(D, "audit", "derived-state.json"); ds = jl(dsp, {}) or {}
    for f in sorted(os.listdir(os.path.join(OUT, "prev"))):
        bid = f[:-5]; tp = next((x for x in (os.path.join(ROOT, "vols", bid + ".json"), os.path.join(D, "books", bid + ".json")) if os.path.exists(x)), None)
        if not tp: continue
        pv = json.load(open(os.path.join(OUT, "prev", f), encoding="utf-8")); raw = open(tp, encoding="utf-8").read(); doc = json.loads(raw); P = doc["pages"]; c = 0
        for k, old in pv.items():
            i = int(k)
            if i < len(P):
                q = unspace(old, P[i])
                if q != P[i] and core(q) == core(P[i]): P[i] = q; c += 1
        if c:
            n += c; print(bid, c); om = hashlib.md5(raw.encode("utf-8")).hexdigest()[:12]
            with open(tp, "w", encoding="utf-8") as fo: json.dump(doc, fo, ensure_ascii=False, **({"indent": 1} if raw.lstrip().startswith("{\n") else {"separators": (",", ":")}))
            if ds.get(bid) and ds[bid][0] == om: ds[bid][0] = hashlib.md5(open(tp, "rb").read()).hexdigest()[:12]
    js(dsp, ds, compact=True)
    print("صفحات أُصلحت مسافاتها:", n)


def main():
    a = sys.argv[1:]
    if not a or a[0] == "--plan": print(json.dumps(plan()[:int(os.environ.get("FMT_BOOKS", "20"))])); return
    if a[0] == "--run": run(a[1:] or plan()); return
    if a[0] == "--fix-spaces": fix_spaces(); return
    if a[0] == "--clean": clean_all(set(a[1:]) or None); return
    if a[0] == "--check":
        P = jl(text_path(a[1]))["pages"]; t = P[int(a[2]) - 1]; print(core(t)[:400]); print("sig", sig(t)); return


if __name__ == "__main__":
    main()
