#!/usr/bin/env python3
"""تحويل الكتب المصورة (PDF) إلى نص بالتعرف الضوئي (Tesseract) — يعمل تلقائيًا عبر GitHub Actions.

ضع ملف PDF في مجلد ocr-inbox/ باسم: «عنوان الكتاب - اسم المؤلف.pdf»
ويمكن إرفاق ملف بنفس الاسم وامتداد .json فيه إعدادات اختيارية:
  {"title": "...", "author": "...", "topic": "t1", "col": "dawah", "offset": 0, "book": "معرف كتاب موجود", "ocr": true, "tags": ["furqan:فقه الخلاف"]}
  - book: لربط ملف PDF بكتاب نصي موجود بدل إنشاء كتاب جديد (بلا تحويل إلا إذا ocr=true)
  - offset: الفرق بين رقم صفحة النص ورقم صفحة PDF (مثلًا 4 إذا كانت صفحة النص 1 هي صفحة PDF رقم 5)
النتيجة: data/books/<id>.json + إدخال في data/catalog.json + نقل الملف إلى pdf/<id>.pdf
"""
import json, os, re, subprocess, sys, tempfile, hashlib, shutil, datetime, base64, time, urllib.request, urllib.error

# الموقع خلف جدار Cloudflare يرفض توقيع urllib الافتراضي (خطأ 1010): ترويسة متصفح لكل الطلبات
_UA_OPENER = urllib.request.build_opener(); _UA_OPENER.addheaders = [("User-Agent", "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36 sdsl-bot")]; urllib.request.install_opener(_UA_OPENER)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INBOX, PDFDIR, DATA = os.path.join(ROOT, "ocr-inbox"), os.path.join(ROOT, "pdf"), os.path.join(ROOT, "data")
LANG = os.environ.get("OCR_LANG", "ara")
AR = re.compile(r"[ء-ي]")


def new_author_id(cat):
    # أكبر رقم +1 (العدّ يكرر الأرقام بعد دمج كاتب أو حذفه)
    return "w" + str(max([0] + [int(a["id"][1:]) for a in cat["authors"] if re.fullmatch(r"w\d+", a["id"])]) + 1)


def norm(s):
    s = re.sub(r"[ً-ٰٟـ]", "", s or "")
    s = re.sub(r"[أإآٱ]", "ا", s).replace("ى", "ي").replace("ة", "ه")
    s = re.sub(r"^(الشيخ|الدكتور|د\.?|دكتور|م\.?|أ\.?)\s*", "", s.strip())
    return re.sub(r"(^|\s)(عبد|ابو|أبو)\s+", r"\1\2", re.sub(r"\s+", " ", s)).strip()


def pages_count(pdf):
    out = subprocess.run(["pdfinfo", pdf], capture_output=True, text=True).stdout
    m = re.search(r"Pages:\s+(\d+)", out)
    return int(m.group(1)) if m else 0


def fix_punct(t):
    t = re.sub(r"\s*,\s*", "، ", t)
    t = t.replace("?", "؟").replace(";", "؛")
    t = re.sub(r"\s+([،؛؟.:])", r"\1", t)
    t = re.sub(r"([،؛؟])(?=[\u0621-\u064A«(])", r"\1 ", t)
    # Tesseract يقرأ الفاصلة العربية «،» غالبًا علامة » ؛ نصححها إن لم يسبقها قوس تنصيص مفتوح قريب
    t = re.sub(r"(?<![«\s])»(?=\s|$)", lambda m: "»" if "«" in t[max(0, m.start() - 80):m.start()] else "،", t)
    return t


def garbage(l):
    """سطر مشوَّه من زخارف الصفحة أو ترويستها: حروف قليلة ورموز كثيرة أو كلمات مقطعة."""
    s = l.lstrip("# ").strip()
    if len(s) < 4: return True
    letters = len(AR.findall(s)); other = len(re.findall(r"[^\s\u0600-\u06FF]", s))
    words = s.split(); short = sum(1 for w in words if len(w) <= 2)
    if len(s) < 40 and (other > letters * 0.3 or (len(words) >= 2 and short / len(words) > 0.5)): return True
    return False


def clean_page(t):
    t = fix_punct(t)
    lines = [l.strip() for l in t.replace("\f", "").split("\n")]
    out, buf = [], ""
    for l in lines:
        if l and garbage(l):
            continue
        if not l:
            if buf: out.append(buf); buf = ""
            continue
        if re.fullmatch(r"[\d٠-٩\-–—\s()]+", l):  # رقم الصفحة المطبوع
            continue
        buf = (buf + " " + l).strip() if buf else l
    if buf: out.append(buf)
    # سطر قصير منفرد في أول الصفحة غالبًا عنوان
    res = []
    for i, p in enumerate(out):
        if len(p) < 45 and len(AR.findall(p)) >= 3 and not re.search(r"[.،:؛]$", p) and i < 2:
            res.append("# " + p)
        else:
            res.append(p)
    return "\n".join(res)


# ---------- التحويل بالذكاء الاصطناعي (Gemini) إن وُجد المفتاح، وإلا Tesseract ----------
# يمكن إضافة مفاتيح Gemini أخرى من حسابات Google مختلفة (GEMINI_API_KEY_2 … _40) فتتضاعف الحصة اليومية المجانية
from gkeys import keys as _gkeys  # noqa: E402  المفاتيح المحجوزة لخدمات الكتب لا يمسها التحويل (tools/gkeys.py)
GKEYS = _gkeys(os.environ.get("OCR_KEY_ROLE", "bulk"))  # scan-proof (تدقيق) يأخذ حصة خدمات الكتب
# محرك إضافي مجاني: GitHub Models (نماذج OpenAI عبر رمز GitHub Actions نفسه، بلا حساب ولا مفتاح جديد) — يعمل بجوار Gemini
# أُوقفت خدمة GitHub Models نهائيًّا في ٣٠ يوليو ٢٠٢٦ (عنوانها يرد بنص «OK» فيفشل كل طلب ويضيّع وقت المهمة)؛ فلا تُستعمل إلا بـ GHM_ENABLE=1.
GHM_TOKEN = os.environ.get("GITHUB_MODELS_TOKEN", "").strip() if os.environ.get("GHM_ENABLE") == "1" else ""
GHM_MODELS = [m for m in os.environ.get("GHM_MODELS", "openai/gpt-4.1,openai/gpt-4.1-mini").split(",") if m.strip()]
GHM_EXH = set()
NBOOKS = max(1, int(os.environ.get("OCR_NBOOKS", "1") or 1))
# الأجهزة التي تعمل معًا فعلًا (max-parallel في ocr.yml) لا عدد الكتب كلها: كانت ١٤ مفتاحًا ÷ ١٠ كتب = خيط واحد لكل جهاز،
# مع أن ٣ أجهزة فقط تعمل معًا، فلا يعمل إلا ٣ مفاتيح من ١٤ (١٣ نوفمبر).
PAR = max(1, min(NBOOKS, int(os.environ.get("OCR_PARALLEL", "0") or 0) or NBOOKS))
KW = max(1, len(GKEYS) // min(PAR, max(1, len(GKEYS)))) if GKEYS else 1  # خيوط هذا الجهاز (مفتاح لكل خيط)
if GKEYS:  # في التحويل المتوازي يبدأ كل جهاز بمفاتيح مختلفة، فلا يتزاحم جهازان على مفتاح واحد
    _k = (int(os.environ.get("GEMINI_KEY_START", "0") or 0) % PAR) * KW % len(GKEYS); GKEYS = GKEYS[_k:] + GKEYS[:_k]
GKEY = GKEYS[0] if GKEYS else ""
KI = [0]
def _load_quality():
    """كاشف الصفحات المشوهة من tools/ocr-quality.py (رموز دخيلة وكلمات مجهولة وسطور مبعثرة)."""
    import importlib.util
    try:
        sp = importlib.util.spec_from_file_location("ocr_quality", os.path.join(os.path.dirname(os.path.abspath(__file__)), "ocr-quality.py"))
        m = importlib.util.module_from_spec(sp); sp.loader.exec_module(m); return lambda t: m.page_bad(t) or m.foreign(t)  # ومنها ما تسرب فيه كلام النموذج (ق-١٠١)
    except Exception as e:
        print("تعذر تحميل كاشف الجودة:", e); return lambda t: False
page_bad = _load_quality()
GMODELS = [m for m in [os.environ.get("GEMINI_OCR_MODEL"), "gemini-flash-latest", "gemini-3.7-flash", "gemini-3.6-flash", "gemini-3.8-flash", "gemini-3.5-flash", "gemini-3-flash-preview",
                        "gemini-flash-lite-latest", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-2.5-flash-lite"] if m]  # لكل نموذج حصة يومية مستقلة: تجهيز الكتب المصورة أولًا ثم بقية الخدمات  # الأولوية لتجهيز الكتب المصورة: تأخذ حصص نماذج التشجير والاختبارات قبل النموذج الخفيف
GDELAY = 60.0 / float(os.environ.get("GEMINI_RPM", "8"))
# إعادة قراءة صفحة قرأها النموذج الخفيف بنموذج خفيف آخر جهد ضائع: تبقى «خفيفة» ويُستهلك من الحصة بلا تقدم
# (ظل طابور التدقيق ثابتًا ١٢٩٩٣ صفحة من ٧ إلى ١٣ نوفمبر لهذا). فهذه الصفحات لا تُقرأ إلا بالنماذج الأساسية،
# وإن ازدحمت كلها بقيت الصفحة كما هي لجولة لاحقة.
# تنبيه: «mini» وحدها تطابق «gemini» نفسها، فكانت كل صفحة يقرؤها أي نموذج Gemini تُعلَّم خفيفة إلى الأبد (١٣ نوفمبر)
LITE_RE = re.compile(r"lite|-mini\b|-mini-")
GMODELS_FULL = [m for m in GMODELS if not LITE_RE.search(m)]
NOLITE = set()  # أرقام صفحات المصورة التي لا تُقبل قراءتها إلا بنموذج أساسي
PROMPT = """انسخ نص هذه الصفحة من كتاب عربي مطبوع نسخًا حرفيًا دقيقًا.
- حافظ على الكلمات والتشكيل وعلامات الترقيم وأقواس الآيات ﴿ ﴾ والأحاديث كما هي تمامًا، ولا تصحح ولا تشرح ولا تلخص.
- تجاهل ترويسة الصفحة المتكررة أعلاها (اسم الكتاب أو الباب) ورقم الصفحة والزخارف.
- ابدأ إخراج كل صفحة بسطر فيه رقم الصفحة المطبوع كما يظهر في الصورة (أعلاها أو أسفلها) بالصيغة: [ص: 12] ، وإن لم يظهر رقم فاكتب: [ص: -]
- العناوين: العنوان الرئيس (باب، فصل، مبحث، مقدمة، خاتمة…) في سطر مستقل يبدأ بـ «# »، والعنوان الفرعي داخله في سطر يبدأ بـ «## ».
- الفقرات: كل فقرة في سطر واحد متصل (ادمج الأسطر المكسورة والكلمات المقطوعة في نهاية السطر).
- الشعر: كل بيت في سطر، وافصل بين الشطرين بـ « ... ».
- الآيات القرآنية: انقلها بين ﴿ ﴾ بلفظ المصحف حرفًا بحرف مع تشكيلها. وكثيرًا ما تُطبع بخط المصحف الخاص فتبدو حروفها غريبة: فاقرأها من الصورة واستعن بحفظك لنص المصحف في ضبطها، ولا تكتب أبدًا رموز الخط ولا حروفًا ليست عربية (مثل ٹ ڤ ڦ ۀ). وإن كان المؤلف قد كتب الآية بقراءة غير قراءة حفص فانقلها كما في الصورة.
- الأحاديث والآثار: انقلها كما في الصورة بين علامات التنصيص « » إن وُجدت، بتشكيلها، ولا تختصرها.
- المحاذاة: السطر الذي يتوسط الصفحة في الصورة (البسملة، والعناوين المفردة، والأبيات، والعبارة المفردة في الوسط) ابدأه بـ «@@ »، والسطر المنحاز إلى اليسار (كالتوقيع والتاريخ في آخر المقدمة) ابدأه بـ «<< »، وما سوى ذلك فقرات عادية.
- الحواشي أسفل الصفحة: إن وُجدت فاكتب بعد المتن سطرًا فيه ______ ثم كل حاشية تبدأ برقمها كما في الكتاب في أول سطرها، وإن امتدت الحاشية فقرات فاكتبها كلها بعد السطر (لا تترك شيئًا من الحواشي أو التعليقات المرقمة في المتن)، وتتمة حاشية من الصفحة السابقة تُكتب في أول الحواشي بلا رقم.
- طبقات النص: فرّق بين متن الكتاب (كلام المؤلف) والحاشية والتعليق والتحقيق. كل ما تحت خط الفصل أسفل الصفحة، أو كان بخط أصغر من خط المتن، أو كان تعليقًا للمحقق أو الشارح على كلمة مرقمة، فهو حاشية تُكتب بعد سطر ______ ولا يُدمج في المتن ولا يُنسب إلى المؤلف.
- الحاشية الممتدة: إذا امتدت الحاشية فملأت الصفحة كلها أو أكثرها (بخطها الأصغر) دون متن ظاهر، فاكتب أول الصفحة سطر ______ مباشرة ثم نص الحاشية؛ ولا تجعلها متنًا ولو خلت الصفحة من المتن.
- في كتب الشروح: إذا كان المتن المشروح مميزًا (بخط أغلظ أو بين قوسين أو في أعلى الصفحة) فانقله بتمييزه كما هو (بين قوسين أو « »)، وكلام الشارح بعده فقرات عادية.
- العناصر المتكررة أعلى الصفحة أو أسفلها (اسم الكتاب أو المؤلف أو الباب أو الفصل ورقم الصفحة) ترويسة لا تُنسخ، وإن جاءت بصيغة عنوان.
- الجداول: اكتبها جدولًا بصيغة Markdown (| خانة | خانة |) بالترتيب نفسه من اليمين.
- الرسوم والمشجّرات والخرائط والصور والشعارات والأختام والأيقونات داخل الصفحة (ق-٣٠، طلب المدير): لا تنسخها ولا تصفها ولا تكتب في موضعها شيئًا؛ يُترك مكانها فارغًا. أما الجدول فيُنسخ جدولًا كما سبق.
- إن كانت الصفحة مكتوبة بخط اليد (مخطوط) فاجعل أول سطر بعد رقم الصفحة: [مخطوط] ثم انسخها بأدق ما تستطيع، وضع كل كلمة غير متيقنة بين ⟪ ⟫.
- صفحات الغلاف والعنوان والمقدمات وبيانات النشر (ق-٣٠): اسم الكتاب واسم المؤلف ودار النشر كثيرًا ما تُكتب بخط مزخرف (ثلث أو ديواني أو خط مصمم): فاقرأ الكلمات العربية نفسها من الصورة واكتبها حروفًا عربية سليمة كل سطر في سطره مبدوءًا بـ «@@ » إن كان متوسطًا، ولا تكتب أبدًا حروفًا لاتينية أو رموزًا أو حروفًا مقطعة بدل الخط المزخرف؛ وما لم تستطع قراءته منه فاكتبه ⟪…⟫ لا رموزًا.
- الزخارف والإطارات والفواصل والنجوم والورود بين الفقرات أو حول العناوين: لا تُنسخ ولا يُكتب بدلها شيء.
- رموز الصلاة والترضي والترحم المطبوعة رمزًا (ﷺ وأمثالها): اكتب ﷺ للصلاة على النبي، واكتب البقية كلماتٍ بين قوسين كما تُقرأ: (رضي الله عنه)، (رحمه الله)، (عليه السلام)، (عز وجل)، ولا تنقل شكل الرمز ولا تحذفه.
- بيانات النشر (رقم الإيداع، الطبعة، حقوق الطبع، العنوان والهاتف): انسخها سطرًا لكل بيان كما في الصورة، والأرقام كما طُبعت.
- إن كانت الصفحة فارغة أو صورة بلا نص فاكتب: [صفحة بلا نص]
- كل كلمة لم تتأكد من قراءتها (لضعف الطباعة أو الصورة) ضعها بين ⟪ ⟫ مثل: ⟪كلمة⟫، ليراجعها مدقق بشري.
أخرج النص فقط دون أي مقدمة أو تعليق."""
REVIEW = """
مرفق أيضًا مسودة أو مسودتان لهذه الصفحة من أدوات تعرّف ضوئي أخرى (Tesseract وSurya)، وقد تحتوي أخطاء حروف وكلمات:
<<<
{draft}
>>>
اعتمد على الصورة أولًا، واستعن بالمسودة مرجعًا ثانيًا للمقارنة: إن اختلفت قراءتك عن المسودة في كلمة فتحقق منها في الصورة جيدًا، وإن بقي شك فضعها بين ⟪ ⟫."""
STATS = {"gemini": 0, "tesseract": 0}
USAGE = {}  # عداد طلبات Gemini الناجحة لكل نموذج في هذا التشغيل (لقياس الاستهلاك)
HAND = set()  # صفحات مخطوطة بخط اليد: تُحال إلى المدقق الأقوى وتُعلَّم للمراجعة
REPORT = []
UNREVIEWED = []  # صفحات لم يراجعها Gemini (ازدحام أو نفاد الحصة)
UNCERTAIN = {}  # رقم الصفحة (من صفر) ← كلمات شكّ فيها المراجع
_glast = [0.0]
import threading
TL = threading.local()  # كل خيط مراجعة يعمل بمفتاح Gemini خاص به (TL.k) فتتضاعف السرعة بعدد المفاتيح
KLAST, KLOCK = {}, threading.Lock()


GFAIL = [0]  # إخفاقات Gemini المتتالية: بعد عدد منها يكمل الكتاب بـ Tesseract ويعلّم الصفحات لإعادة المراجعة لاحقًا


from collections import Counter
ERRS = Counter()  # أخطاء Gemini مجمَّعة للتقرير
KEXH = set()  # مفاتيح نفدت حصتها اليومية في كل النماذج
MEXH = set()  # (مفتاح، نموذج) نفدت حصته اليومية: لكل نموذج حصة مستقلة، فننتقل إلى النموذج البديل قبل ترك المفتاح
LITE = set()  # صفحات قرأها النموذج الخفيف (حين نفدت حصة الأساسي): تُعاد قراءتها بالأساسي لاحقًا


KCOOL = {}  # تهدئة المفتاح بعد رفض حد الدقيقة أو ازدحام الخادم (طلب المدير، ٢١ نوفمبر): ينتقل الطلب فورًا إلى مفتاح آخر بدل الانتظار عليه


def _next_key(ki):
    """المفتاح التالي غير المستنفد، ويُقدَّم ما ليس في التهدئة."""
    cand = [(ki + d) % len(GKEYS) for d in range(1, len(GKEYS) + 1)]
    cand = [k for k in cand if k not in KEXH]
    if not cand: return None
    now = time.time(); free = [k for k in cand if KCOOL.get(k, 0) <= now]
    return (free or cand)[0]


def _set_key(nk):
    if getattr(TL, "k", None) is not None: TL.k = nk
    else: KI[0] = nk


def ghm_call(parts, max_tokens):
    """الطلب نفسه إلى GitHub Models (صيغة OpenAI)؛ يعيد النص، أو None إن نفدت حصته اليومية في كل نماذجه."""
    content = []
    for p in parts:
        if "text" in p: content.append({"type": "text", "text": p["text"]})
        elif "inline_data" in p: content.append({"type": "image_url", "image_url": {"url": "data:%s;base64,%s" % (p["inline_data"]["mime_type"], p["inline_data"]["data"]), "detail": "high"}})
    for m in GHM_MODELS:
        if m in GHM_EXH: continue
        body = json.dumps({"model": m, "messages": [{"role": "user", "content": content}], "temperature": 0, "max_tokens": min(max_tokens, 4000)}).encode()
        for attempt in range(4):
            try:
                req = urllib.request.Request("https://models.github.ai/inference/chat/completions", data=body, headers={"content-type": "application/json", "authorization": "Bearer " + GHM_TOKEN, "accept": "application/vnd.github+json", "x-github-api-version": "2022-11-28"})
                with urllib.request.urlopen(req, timeout=300) as r: j = json.loads(r.read())
                t = ((j.get("choices") or [{}])[0].get("message") or {}).get("content") or ""
                if t.strip(): TL.model = m; STATS["ghm"] = STATS.get("ghm", 0) + 1; return t
                break
            except urllib.error.HTTPError as e:
                msg = e.read()[:300].decode("utf-8", "ignore"); ERRS["GitHub %s %s" % (m, e.code)] += 1
                print("    GitHub Models %s %s: %s" % (m, e.code, msg[:140]), flush=True)
                if e.code == 429 and re.search(r"day|daily|UserByDay", msg, re.I): GHM_EXH.add(m); break
                if e.code == 413 or e.code == 400: break  # الطلب أكبر من حد الخطة المجانية
                if e.code in (401, 403): GHM_EXH.update(GHM_MODELS); return None
                time.sleep(min(60, 10 * (attempt + 1)))
            except Exception as e:
                ERRS["GitHub اتصال"] += 1; time.sleep(5 * (attempt + 1))
    return None


def gemini_call(parts, max_tokens=8192, models=None, fail=None):
    """طلب واحد إلى Gemini مع إعادة المحاولة بصبر عند الازدحام، وتبديل المفتاح عند نفاد حصته؛ يعيد النص أو None.
    الخيوط المخصصة لـ GitHub Models تجرّبه أولًا، فإن نفدت حصته تحوّلت إلى Gemini."""
    if getattr(TL, "provider", "") == "ghm" and models is None:
        t = ghm_call(parts, max_tokens)
        if t is not None: return t
        TL.provider = ""  # نفدت حصة GitHub Models: يكمل هذا الخيط بـ Gemini
        if not GKEYS: return None
    if not GKEYS: return None
    fail = fail or GFAIL
    if fail[0] >= int(os.environ.get("GEMINI_MAX_FAILS", "25")) or len(KEXH) >= len(GKEYS):
        return None
    body = json.dumps({"contents": [{"role": "user", "parts": parts}],
                       "generationConfig": {"temperature": 0, "maxOutputTokens": max_tokens}}).encode()
    if models is None and getattr(TL, "nolite", False) and GMODELS_FULL: models = GMODELS_FULL
    models = list(models or GMODELS); models_all = list(models)
    attempt, spins = 0, 0
    while attempt < 9 and spins < 4 * len(GKEYS) * len(models_all) + 20:  # نفاد حصة نموذج لا يُحسب محاولة: ننتقل إلى غيره
        spins += 1
        ki = getattr(TL, "k", None)
        ki = (KI[0] if ki is None else ki) % len(GKEYS)
        if ki in KEXH or KCOOL.get(ki, 0) > time.time():  # مستنفد أو في التهدئة: إلى غيره إن وُجد
            nk = _next_key(ki)
            if nk is None: return None
            if nk in KEXH or KCOOL.get(nk, 0) > time.time():
                if ki in KEXH: ki = nk
                w = min(KCOOL.get(k, 0) for k in range(len(GKEYS)) if k not in KEXH) - time.time()
                if w > 0: time.sleep(min(w, 60))  # كل المفاتيح في التهدئة: انتظار أقربها فقط
            else: ki = nk
            _set_key(ki)
        mm = [m for m in models if (ki, m) not in MEXH]
        if not mm:  # كل نماذج هذا المفتاح نفدت اليوم
            KEXH.add(ki); models = list(models_all)
            if len(KEXH) >= len(GKEYS): fail[0] = 99; return None
            continue
        models = mm
        with KLOCK:  # التباعد بين الطلبات لكل مفتاح على حدة (حد الطلبات في الدقيقة)
            nxt = max(time.time(), KLAST.get(ki, 0.0) + GDELAY); KLAST[ki] = nxt
        if nxt > time.time(): time.sleep(nxt - time.time())
        req = urllib.request.Request("https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent" % models[0], data=body,
                                     headers={"content-type": "application/json", "x-goog-api-key": GKEYS[ki]})
        try:
            with urllib.request.urlopen(req, timeout=300) as r:
                j = json.loads(r.read())
            c = (j.get("candidates") or [{}])[0]
            t = "".join(p.get("text", "") for p in (c.get("content") or {}).get("parts", []) if not p.get("thought"))
            if t.strip():
                fail[0] = 0
                TL.model = models[0]; USAGE[models[0]] = USAGE.get(models[0], 0) + 1
                return t
            ERRS["%s رد فارغ (%s)" % (models[0], c.get("finishReason"))] += 1
            raise RuntimeError("رد فارغ: %s" % c.get("finishReason"))
        except urllib.error.HTTPError as e:
            msg = e.read()[:4000].decode("utf-8", "ignore")
            daily = e.code == 429 and re.search(r"PerDay|per day|daily", msg, re.I) and not re.search(r"PerMinute", msg)
            ERRS["%s %s%s" % (models[0], e.code, " (الحصة اليومية)" if daily else "")] += 1
            print("    Gemini %s %s: %s" % (models[0], e.code, msg[:160]), flush=True)
            attempt += 1
            if e.code == 404:  # النموذج غير متاح: يُستبعد من كل المفاتيح
                for kk in range(len(GKEYS)): MEXH.add((kk, models[0]))
                attempt -= 1; continue
            if daily:
                attempt -= 1  # نفدت حصة هذا النموذج على هذا المفتاح اليوم: جرّب النموذج البديل ثم المفاتيح الأخرى
                MEXH.add((ki, models[0])); print("    نفدت الحصة اليومية لـ %s على المفتاح %d" % (models[0], ki + 1), flush=True)
                continue
            if e.code == 429:  # حد الدقيقة: تهدئة هذا المفتاح والانتقال فورًا إلى مفتاح آخر (لا انتظار إلا إن كانت كلها في التهدئة)
                KCOOL[ki] = time.time() + 45; nk = _next_key(ki)
                if nk is not None: _set_key(nk)
                if nk is None or KCOOL.get(nk, 0) > time.time(): time.sleep(min(60, 10 * (attempt + 1)))
                else: attempt -= 1  # الانتقال إلى مفتاح متاح لا يُحسب محاولة فاشلة
                continue
            if e.code in (401, 403): fail[0] = 99; return None
            if e.code in (500, 503) and len(models) > 1 and attempt >= 2: models.append(models.pop(0))  # الازدحام: جرّب النموذج البديل (ويبقى الأول في آخر الدور)
            if e.code in (500, 503):  # ازدحام الخادم: تهدئة قصيرة للمفتاح، وإلى مفتاح آخر إن كان متاحًا بدل الانتظار الطويل
                KCOOL[ki] = time.time() + 15; nk = _next_key(ki)
                if nk is not None and KCOOL.get(nk, 0) <= time.time(): _set_key(nk); time.sleep(2); continue
            time.sleep(min(90, 8 * 2 ** min(attempt, 3)))  # صبر متزايد على الازدحام المؤقت
        except Exception as e:
            ERRS["خطأ اتصال"] += 1
            attempt += 1
            print("    Gemini خطأ: %r" % e, flush=True); time.sleep(6 * attempt)
    fail[0] += 1
    return None


# ---------- الكتب الإلكترونية: استخراج طبقة النص مباشرة بلا تحويل ضوئي ----------
import unicodedata
COMMON = ["الله", "في", "من", "على", "التي", "الذي", "هذا", "قال", "إلى", "عن"]


def _score(t):
    w = re.findall(r"[\u0621-\u064A]+", t)
    return sum(1 for x in w if x in COMMON), sum(1 for x in w if x[::-1] in COMMON and x not in COMMON)


def textlayer(pdf, p):
    """نص الصفحة من طبقة PDF إن كانت سليمة، وإلا None (فتُحوَّل ضوئيًا)."""
    r = subprocess.run(["pdftotext", "-f", str(p), "-l", str(p), "-enc", "UTF-8", pdf, "-"], capture_output=True, text=True)
    t = re.sub(r"[\u200e\u200f\u202a-\u202e\u2066-\u2069]", "", unicodedata.normalize("NFKC", r.stdout or "").replace("\x0c", ""))
    ar = len(re.findall(r"[\u0621-\u064A]", t))
    if ar < 40: return None
    if len(re.findall(r"[\uFFFD\u25A1]|[\u00C0-\u00FF]{3,}", t)) > 3: return None  # ترميز مكسور
    # طبقة نص بخط مركّبات (لج/لم/لأ/ما...) تخرج مقلوبة الحروف («اجلواب» لـ«الجواب»، «املشهرة») وبحروف لاتينية دخيلة: لا تُقبل فتُقرأ الصورة
    # ومثلها «عىل/إىل/األمة/اإلمام» (لام وألف مقصورة أو همزة مقلوبة): وُجدت في تفريغات شرح المنهاج فأفسد قبولُها حواشيها عند نفاد حصة Gemini (٥ ديسمبر)
    if len(re.findall(r"عىل|إىل|(?:^|\s)ا[أإآ]ل", t)) >= 2: return None
    if len(re.findall(r"(?:^|\s)ا(?:جل|حل|خل|مل)[\u0621-\u064A]{2,}", t)) >= 2 or len(re.findall(r"[\u0621-\u064A\s][FDL](?=[\u0621-\u064A\s:\]])", t)) >= 3: return None
    good, rev = _score(t)
    if rev > good:  # بعض ملفات العربية تخزن السطر مقلوبًا
        t = "\n".join(l[::-1].translate(str.maketrans("()[]{}«»", ")(][}{»«")) for l in t.split("\n")); good, rev = _score(t)
    if good < 2 or rev > good * 0.3: return None
    return re.sub(r"[ \t]+", " ", t).strip()


FORMAT_PROMPT = """أمامك نص صفحات من كتاب عربي مستخرج من ملف PDF إلكتروني (النص صحيح الحروف لكن تنسيقه مفقود).
أعد تنسيقه دون تغيير أي كلمة أو تشكيل، ولا تحذف ولا تضف شيئًا من عندك، إلا إصلاح عيوب الاستخراج الآلي المعروفة وحدها:
- حرف «لا» المركّب يخرج مقلوبًا: «بالد» صوابها «بلاد»، «اإلسالم» صوابها «الإسلام»، «ألجندته» صوابها «لأجندته»، «إل/أل/آل» داخل الكلمة صوابها «لإ/لأ/لآ» حيث يقتضي المعنى.
- مسافات زائدة داخل الكلمة أو كلمتان ملتصقتان، والتنوين أو الشدة المزاحة عن حرفها (مثل «إرضاًء» صوابها «إرضاءً»).
- ابدأ كل صفحة بسطر رقمها المطبوع إن ظهر في النص بالصيغة [ص: 12] وإلا [ص: -]، واحذف ترويسة الصفحة المتكررة ورقمها من المتن.
- العنوان الرئيس في سطر يبدأ بـ «# » والفرعي بـ «## ».
- كل فقرة في سطر واحد متصل (ادمج الأسطر المكسورة).
- الحواشي أسفل الصفحة: سطر ______ ثم كل حاشية برقمها (وإن امتدت فقرات فكلها بعد السطر، ولا يبقى تعليق مرقم في المتن).
- الشعر: كل بيت في سطر وبين الشطرين « ... ». والجداول بصيغة Markdown.
اكتب كل صفحة مسبوقة بسطر مستقل: ===== صفحة N ===== كما هو في المدخل، دون أي شيء آخر."""


def format_digital(texts):
    """تنسيق نص الصفحات الإلكترونية (طلب نصي بلا صور: سريع وزهيد)؛ يعيد قائمة أو None."""
    body = "\n".join("===== صفحة %d =====\n%s" % (k, t[:7000]) for k, t in enumerate(texts, 1))
    t = gemini_call([{"text": FORMAT_PROMPT + "\n\n" + body}], max_tokens=min(60000, 3500 * len(texts)))
    if not t: return None
    pieces = SEP.split(t)
    got = {int(pieces[i]): pieces[i + 1] for i in range(1, len(pieces) - 1, 2)}
    if sorted(got) != list(range(1, len(texts) + 1)): return None
    return [got[k].strip() for k in range(1, len(texts) + 1)]


def img_part(img):
    return {"inline_data": {"mime_type": "image/jpeg", "data": base64.b64encode(open(img, "rb").read()).decode()}}


BOOKHINT = ""  # تعليمات خاصة بالكتاب (ocrHint في الفهرس)، مثل طبقات الشرح والتعليق في كتب الشروح


def book_hint(cat, b):
    """تعليمات الكتاب: ocrHint، وتمييز المتن من الشرح في كتب الشروح (sharh أو matn في الفهرس)."""
    import series as SR
    h = ("\n- تعليمات خاصة بهذا الكتاب: " + b["ocrHint"]) if b and b.get("ocrHint") else ""
    mn = SR.matn_name(cat, b)
    return h + ("\n- " + SR.SHARH_HINT.format(m=mn) + "\n- " + SR.FN_HINT.replace("مع وضع رقمها (١) في موضعه من النص.", "وأرقام الحواشي كما في الكتاب.")) if mn else h


def gemini_page(img, draft=""):
    t = gemini_call([img_part(img), {"text": PROMPT + BOOKHINT + (REVIEW.format(draft=draft[:9000]) if draft.strip() else "")}])
    return t.replace("[صفحة بلا نص]", "").strip() if t else None


SEP = re.compile(r"^\s*=+\s*صفحة\s*(\d+)\s*=+\s*$", re.M)


def gemini_batch(imgs, drafts):
    """عدة صفحات في طلب واحد لتوفير الحصة؛ يعيد قائمة بنص كل صفحة أو None إن اختل التقسيم."""
    parts = []
    for k, (img, d) in enumerate(zip(imgs, drafts), 1):
        parts += [{"text": "===== صفحة %d =====" % k}, img_part(img)]
        if d.strip(): parts.append({"text": "مسودات الصفحة %d من أدوات تعرّف ضوئي أخرى:\n<<<\n%s\n>>>" % (k, d[:9000])})
    hint = "لكل صفحة صورتها ومسودة أو مسودتان من أدوات تعرّف ضوئي أخرى قد تحتوي أخطاء. اعتمد على الصورة أولًا وقارن بالمسودات (ما اتفقت عليه المسودتان والصورة فهو ثابت)، " if any(d.strip() for d in drafts) else "لكل صفحة صورتها. اقرأ كل صورة بعناية حرفًا حرفًا، "
    parts.append({"text": PROMPT + BOOKHINT + "\n\nأمامك %d صفحات متتالية، %sوما بقي فيه شك فضعه بين ⟪ ⟫. اكتب نص كل صفحة مسبوقًا بسطر مستقل بالصيغة:\n===== صفحة 1 =====\nثم نصها، وهكذا حتى الصفحة %d، دون أي شيء آخر." % (len(imgs), hint, len(imgs))})
    t = gemini_call(parts, max_tokens=min(60000, 4000 * len(imgs)))
    if not t: return None
    pieces = SEP.split(t)
    got = {int(pieces[i]): pieces[i + 1] for i in range(1, len(pieces) - 1, 2)}
    if sorted(got) != list(range(1, len(imgs) + 1)):
        print("    تقسيم الصفحات غير مطابق (%s)، تُراجع صفحة صفحة" % sorted(got), flush=True); return None
    return [got[k].replace("[صفحة بلا نص]", "").strip() for k in range(1, len(imgs) + 1)]


# ── Mistral OCR: قارئ ثانٍ مستقل (مدفوع زهيد، يُفعَّل بإضافة السر MISTRAL_API_KEY) ──
# يقرأ كل صفحة مصورة قراءة منظمة (عناوين وجداول وحواشٍ) فتصير مسودته أساس مراجعة Gemini على الصورة،
# فيراجع Gemini صفحات أكثر في الطلب الواحد، وما اختلف فيه القارئان يُعلَّم موضع شك يذهب إلى المدقق الأقوى.
# وإن نفدت حصة Gemini حلّ نص Mistral محل Tesseract وعُلِّم «خفيفًا» ليعاد تدقيقه في الجولات التالية.
MKEY = os.environ.get("MISTRAL_API_KEY", "").strip()
MMODEL = os.environ.get("MISTRAL_OCR_MODEL", "mistral-ocr-latest")
MBUDGET = [int(os.environ.get("MISTRAL_MAX_PAGES", "3000") or 0)]
MLOCK = threading.Lock()
MDRAFT = {}  # رقم الصفحة في الملف ← نص Mistral
MUSED = set()  # صفحات (من صفر) نصها النهائي من القارئ الثاني لتعذر Gemini
MSRC = {}  # مصدر المسودة الثانية إن لم تكن Mistral


def mistral_clean(t):
    t = re.sub(r"!\[[^\]]*\]\([^)]*\)", "", t or "")  # الصور
    t = re.sub(r"^#{2,6}\s+", "# ", t, flags=re.M)  # العناوين بصيغة المكتبة
    t = re.sub(r"^\s*(?:-{3,}|\*{3,}|_{3,})\s*$", "____", t, flags=re.M)  # فاصل الحواشي
    t = re.sub(r"\$\^\{?(\d+)\}?\$", r"(\1)", t)  # أرقام الحواشي المرفوعة
    return re.sub(r"\n{3,}", "\n\n", t).strip()


def mistral_page(img):
    with MLOCK:
        if MBUDGET[0] <= 0: return ""
        MBUDGET[0] -= 1
    body = json.dumps({"model": MMODEL, "document": {"type": "image_url", "image_url": "data:image/jpeg;base64," + base64.b64encode(open(img, "rb").read()).decode()}}).encode()
    for t in range(4):
        try:
            req = urllib.request.Request("https://api.mistral.ai/v1/ocr", data=body, headers={"content-type": "application/json", "authorization": "Bearer " + MKEY})
            with urllib.request.urlopen(req, timeout=120) as r:
                j = json.loads(r.read())
            STATS["mistral"] = STATS.get("mistral", 0) + 1
            return mistral_clean("\n\n".join(pg.get("markdown", "") for pg in j.get("pages", [])))
        except urllib.error.HTTPError as e:
            ERRS["mistral %d" % e.code] += 1
            if e.code in (401, 402, 403): MBUDGET[0] = 0; return ""
            # الخطة المجانية محدودة جدًا: إن تكرر الرفض (429) ولم تنجح صفحة واحدة، يُوقف Mistral في هذا التشغيل ويُكمل Gemini وحده
            if e.code == 429 and ERRS["mistral 429"] >= 6 and not STATS.get("mistral"): MBUDGET[0] = 0; print("  أوقف Mistral: الحد مستنفد (429)", flush=True); return ""
            time.sleep(5 * (t + 1))
        except Exception as e:
            ERRS["mistral " + type(e).__name__] += 1; time.sleep(5 * (t + 1))
    return ""


def mistral_drafts(nums, imgdir):
    if not MKEY or not nums: return
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(max_workers=int(os.environ.get("MISTRAL_WORKERS", "2"))) as ex:
        for p, t in zip(nums, ex.map(lambda p: mistral_page(os.path.join(imgdir, f"p{p}.jpg")), nums)):
            if t.strip(): MDRAFT[p] = t
    print("  قرأ Mistral OCR: %d من %d صفحة" % (sum(1 for p in nums if p in MDRAFT), len(nums)), flush=True)


_DI = re.compile(r"[\u064B-\u0652\u0670\u0640]")


def _words(t):
    return re.findall(r"[\u0621-\u064A]{2,}", _DI.sub("", t or "").replace("أ", "ا").replace("إ", "ا").replace("آ", "ا").replace("ة", "ه").replace("ى", "ي"))


def disagreements(final, other, cap=8):
    """كلمات في النص النهائي لم ترد في قراءة Mistral؛ تُعاد إن كانت قليلة (اتفاق عام مع خلاف في مواضع محددة)."""
    a, b = _words(final), Counter(_words(other))
    if len(a) < 20: return []
    miss = [w for w in a if b[w] <= 0]
    if len(miss) > max(cap, len(a) // 12): return []  # قراءة Mistral مختلة: لا يُعتد بالخلاف
    return list(dict.fromkeys(miss))[:cap]


UNC = re.compile(r"⟪\s*([^⟪⟫]{1,60}?)\s*⟫")
PNUM_RE = re.compile(r"^\s*\[\s*ص\s*[:：]\s*([^\]]*)\]\s*\n?")
PNUM = {}  # رقم الصفحة (من صفر) ← رقمها المطبوع


def take_pnum(i, g):
    m = PNUM_RE.match(g or "")
    if not m: return g
    v = m.group(1).translate(str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")).strip()
    if re.fullmatch(r"\d{1,4}", v): PNUM[i] = int(v)
    return g[m.end():]


def printed_labels(n):
    """ترقيم الطبعة الورقية لكل صفحة: من الأرقام التي قرأها Gemini، مع إكمال الفجوات بالتتابع."""
    if len(PNUM) < max(3, n * 0.25): return None
    # الإزاحة الغالبة (رقم مطبوع − ترتيب الصفحة) لتجاهل القراءات الشاذة
    from collections import Counter
    off = Counter(v - i for i, v in PNUM.items()).most_common(1)[0][0]
    out = []
    for i in range(n):
        v = PNUM.get(i)
        if v is None or abs((v - i) - off) > 2: v = i + off
        out.append("ص %d" % v if v >= 1 else "")
    return out


# رموز الدعاء في خطوط المصاحف (KFGQPC وأمثالها) تأتي من طبقة النص حروفًا خاصة لا تظهر في المتصفح: تُكتب بالكلمات
HONOR_GLYPHS = {"\uf055": "عز وجل", "\uf074": "رضي الله عنه", "\uf075": "عليه السلام", "\ufb6c": "رضي الله عنه",
                "\ufb6b": "رضي الله عنهم", "\ufd65": "رضي الله عنهم", "\ufdfe": "سبحانه وتعالى", "\ufd41": "رضي الله عنه",
                "\ufd42": "رضي الله عنها", "\ufd43": "رضي الله عنهم", "\ufd44": "رضي الله عنهما"}


_PROPH = {p + w for w in ("رسول", "نبي", "حبيب", "خليل", "صفي") for p in ("", "و", "ف", "ل", "ب", "ك")}


_OTHER_PROPHETS = "جبريل|جبرائيل|ميكائيل|إسرافيل|لوط|نوح|موسى|عيسى|إبراهيم|المسيح|يوسف|سليمان|داود|هارون|يعقوب|إسحاق|إسماعيل|أيوب|يونس|زكريا|يحيى|آدم|هود|صالح|شعيب|إدريس|إلياس|الخضر|مريم"


def fix_allah_saw(t):
    """رمز «عز وجل» في المطبوع يُقرأ أحيانًا «ﷺ» بعد لفظ الجلالة: يُصحح ما لم يسبقه «رسول» أو «نبي»."""
    def rep(m):
        w = re.sub(r"[\u064B-\u0652\u0670\u0640]", "", t[max(0, m.start() - 25):m.start()]).split()
        return m.group(0) if (w and w[-1] in _PROPH) else m.group(1) + " عز وجل"
    t = re.sub(r"(\b[فوب]?(?:الله|لله|ربنا|ربه|ربك|الرب|ربي)[\u064B-\u0652]*)\s*ﷺ", rep, t)
    # «ﷺ» بعد اسم نبي غير نبينا أو ملك: رمز «عليه السلام» قُرئ خطأً
    t = re.sub(r"(?<![\u0600-\u06FF])([وفل]?(?:%s)[\u064B-\u0652]*)\s*ﷺ" % _OTHER_PROPHETS, r"\1 عليه السلام", t)
    # رمز «عليه السلام» قد يُقرأ «ال» وحدها بعد اسم النبي
    t = re.sub(r"(?<![\u0600-\u06FF])([وفل]?(?:%s)[\u064B-\u0652]*) ال(?=[\s،.:؛)\-])" % _OTHER_PROPHETS, r"\1 عليه السلام", t)
    t = t.replace("العَلاَم", "عليه السلام")  # رمز «عليه السلام» يُقرأ أحيانًا «العَلاَم»
    t = re.sub(r"((?:ابن تيمية|ابن القيم|ابن كثير|الشافعي|النووي|ابن حجر|الألباني|الإمام أحمد|ابن عبد البر|القرطبي|الطبري)[\u064B-\u0652]*)\s*ﷺ", r"\1 رحمه الله", t).replace("⦪", "")
    t = re.sub(r"«([^»«\n]{3,}?)[،,][\s\u200a\u2009\u202f]?\(([١-٩0-9])\)", r"«\1»(\2)", t)  # علامة إغلاق الحديث المقروءة فاصلة
    # «قال ﷺ: ﴿» قبل آية: الرمز رمز «جل وعلا» لا الصلاة على النبي
    return re.sub(r"(\b(?:و|ف)?(?:قال|قوله|يقول))\s*ﷺ([^﴿«»\n:]{0,25}:?\s*)﴿", r"\1 تعالى\2﴿", t)


# رموز خط الزخرفة (AGA Arabesque ونحوه) تخرج من طبقة نص PDF حروفًا لاتينية بعد الأسماء: «رسول الله H» و«أبي هريرة I» (طلب المدير ٢١ نوفمبر)
LATIN_HONOR = {"H": "ﷺ", "I": "رضي الله عنه", "J": "رضي الله عنها", "L": "رضي الله عنهما", "M": "رضي الله عنهم", "K": "رضي الله عنهن",
               "V": "رحمه الله", "S": "عليه السلام", "D": "عز وجل"}


def latin_honor(t):
    """يُطبَّق فقط على حرف لاتيني منفرد يلي كلمة عربية (لا في نص لاتيني)، و«اهلل» (لفظ الجلالة معكوس اللام) ← «الله»."""
    t = re.sub(r"(?<=[\u0621-\u064A\u064B-\u0652\u0670])(\s*)([HIJLMKVSD])(?![A-Za-z])", lambda m: (m.group(1) or " ") + LATIN_HONOR[m.group(2)] + ("" if re.match(r"[\s.،:؛,)»\]؟!]", t[m.end():m.end() + 1] or " ") else " "), t or "")
    # في الصفحات المقلوبة الترقيم: «هريرةَ.I» و«الله «:H» ← الرمز قبل علامة الترقيم
    t = re.sub(r"(?<=[\u0621-\u064A\u064B-\u0652])([.:«{\[ ]{1,3})([HIJLMKVSD])(?![A-Za-z])", lambda m: " " + LATIN_HONOR[m.group(2)] + m.group(1).strip() + " ", t)
    t = re.sub(r"(?<![\u0621-\u064A])A(?=لل[\u064B-\u0652]*ه)", "ا", t)  # «عبد Aللَّهِ»
    t = re.sub(r"(?<![\u0621-\u064A])([وفبل]?)اهلل(?![\u0621-\u064A])", r"\1الله", t)
    return re.sub(r"[ \t]{2,}", " ", t)


def honor_words(t):
    t = latin_honor(t or "")
    t = fix_allah_saw(t)
    t = re.sub(r"⦅(\([٠-٩\d]{1,3}\))⦅", r"\1", t).replace("⦅", "").replace("⦆", "")
    t = re.sub(r"(ابن عباس|ابن عمر|ابن عمرو|ابن الزبير)\s*[\ufb6b\ufd65\ufd43]", r"\1 رضي الله عنهما", t or "")
    for k, v in HONOR_GLYPHS.items():
        t = t.replace(k, v)
    return t


_DIG = str.maketrans("٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹", "01234567890123456789")
NOTE_LINE = re.compile(r"^\s*[(（]\s*([0-9٠-٩۰-۹]{1,3})\s*[)）]\s*\S")
FN_SEP = re.compile(r"^\s*_{4,}\s*$", re.M)


def notes_split(t):
    """الحواشي التي بقيت في المتن تنزل إلى الحاشية: أول سطر يبدأ برقم «(n)» سبقت الإحالةُ إليه في متن الصفحة نفسها،
    هو وما بعده (تتمة التعليق) يُنقل بعد سطر ______ قبل الحواشي الموجودة. سطر يبدأ بـ«قال:» بعده يبقى متنًا.
    لا يُغيَّر حرف من النص؛ يتغير موضع الأسطر فقط. وإن لم تسبق إحالة فلا نقل (قوائم مرقمة في المتن)."""
    t = re.sub(r"(?m)^\s*[(（]\s*[0-9٠-٩]{1,3}\s*[)）]\s*نص الحاشية\.?\s*$\n?", "", t)  # مثال التعليمات تسرّب إلى النص
    t = re.sub(r"\n\s*_{4,}\s*$", "", t.rstrip())  # فاصل حواشٍ بلا حواشٍ بعده
    m = FN_SEP.search(t)
    body, fn = (t[:m.start()], t[m.end():]) if m else (t, "")
    L = body.rstrip("\n").split("\n")
    seen = set(); j = None
    for i, ln in enumerate(L):
        nm = NOTE_LINE.match(ln)
        if nm and i > 0 and nm.group(1).translate(_DIG) in seen: j = i; break
        for r in re.findall(r"(?<=\S)\s*[(（]\s*([0-9٠-٩۰-۹]{1,3})\s*[)）]", ln.strip()): seen.add(r.translate(_DIG))  # إحالة داخل السطر لا رقم قائمة في أوله
        mm = re.search(r"\S\s+([0-9٠-٩۰-۹]{1,2})\s*[.،]?\s*$", ln)  # رقم إحالة سقط قوساه عند القراءة: «… الفاعليَّةُ ١.»
        if mm: seen.add(mm.group(1).translate(_DIG))
    if j is None: return t
    have = {x.group(1).translate(_DIG) for x in (NOTE_LINE.match(l) for l in fn.split("\n")) if x}
    if NOTE_LINE.match(L[j]).group(1).translate(_DIG) in have: return t  # الحاشية بهذا الرقم موجودة: فالسطر قائمة مرقمة في المتن
    # تتمة حاشية الصفحة السابقة بين آخر سطر متن وأول حاشية: في الكتب التي متنها مشكول (شرح على متن) والتعليق غير مشكول
    dens = lambda x: len(re.findall(r"[\u064B-\u0652]", x)) / max(1, len(re.findall(r"[\u0621-\u064A]", x)))
    refl = [i for i in range(j) if re.search(r"\S\s*[(（]\s*[0-9٠-٩۰-۹]{1,3}\s*[)）]|\S\s+[0-9٠-٩۰-۹]{1,2}\s*[.،]?\s*$", L[i])]
    if refl:
        md = sum(dens(L[i]) for i in refl) / len(refl)
        if md > 0.25:
            st = refl[-1] + 1
            while st < j and dens(L[st]) < md * 0.25 and not re.match(r"^\s*(قال|وقال|#)", L[st]): st += 1
            if st == j and refl[-1] + 1 < j: j = refl[-1] + 1  # الأسطر كلها غير مشكولة: تتمة تعليق تنزل مع الحواشي
    k = next((x for x in range(j + 1, len(L)) if re.match(r"^\s*(قال|وقال)\s*:", L[x])), len(L))
    moved, keep = L[j:k], L[:j] + L[k:]
    fn = fn.strip("\n")
    return "\n".join(keep).rstrip() + "\n______\n" + "\n".join(moved) + ("\n" + fn if fn.strip() else "")


FIG_RE = re.compile(r"^(?:@@ |<< )?\[(?:رسم|شعار|صورة|ختم)(?:\s*[:：][^\]\n]*)?\]\s*$")  # الرسوم والشعارات يُترك مكانها فارغًا (طلب المدير)


def deco_line(s):
    """سطر زخرفة أو خط مزخرف خرج رموزًا: لا حرف عربيًّا ولا كلمة لاتينية حقيقية ولا علامة من علامات النسخ (ق-٣٠)."""
    if s.startswith(("[", "|", "_", "@@ [", "<< [")) or AR.search(s): return False
    if re.search(r"[A-Za-z]{3,}", s) and not re.search(r"[^\w\s.,:;'\"()\-–—/&]", s): return False  # مرجع لاتيني سليم
    return len(re.sub(r"\s", "", s)) >= 2 and not re.fullmatch(r"[\d٠-٩\s.,:/\-–—()]+", s)


def gemini_clean(t):
    t = fix_punct(honor_words(t)).replace("^(", "(")  # أرقام الحواشي المرفوعة بصيغة ^(١)
    lines = [l.rstrip() for l in t.split("\n")]
    out = []
    for l in lines:
        s = l.strip()
        if not s or re.fullmatch(r"[\d٠-٩\-–—\s()]+", s): continue
        s = re.sub(r"[\ue000-\uf8ff\ufffd]", "", s).strip()  # رموز خطوط الزخرفة (منطقة الاستعمال الخاص) لا معنى لها نصًّا (ق-٣٠)
        if not s or deco_line(s) or FIG_RE.match(s): continue
        if s.startswith("#"): s = re.sub(r"^(#{1,2})#*\s*", lambda m: m.group(1) + " ", s)
        s = s[:3] + re.sub(r"\s+#+\s*(?=\S)", " — ", s[3:]); s = re.sub(r"\s*#+$", "", s)
        out.append(s)
    return notes_split("\n".join(out))


def surya_drafts(pdf, nums):
    """مسودة ثانية من Surya (مفتوح المصدر، أدق من Tesseract في العربية). تعيد {رقم الصفحة: نص} أو {} إن تعذر."""
    if os.environ.get("OCR_SURYA", "1") != "1":
        return {}
    if not shutil.which("surya_ocr"):
        REPORT.append("- Surya غير مثبت على الخادم"); return {}
    out = tempfile.mkdtemp()
    cmd = ["surya_ocr", pdf, "--output_dir", out, "--page_range", "%d-%d" % (nums[0] - 1, nums[-1] - 1)]
    t0 = time.time()
    try:
        subprocess.run(cmd, check=True, timeout=int(os.environ.get("SURYA_MAX_MIN", "150")) * 60,
                       env=dict(os.environ, TORCH_DEVICE="cpu"), capture_output=True)
    except Exception as e:
        err = (getattr(e, "stderr", b"") or b"")[-600:].decode("utf-8", "ignore")
        print("  تعذر Surya: %r %s" % (e, err), flush=True); REPORT.append("- تعذر Surya: %s\n```\n%s\n```" % (str(e)[:200], err)); return {}
    res = {}
    for root, _, files in os.walk(out):
        for f in files:
            if f.endswith(".json"):
                data = json.load(open(os.path.join(root, f), encoding="utf-8"))
                for pages in (data.values() if isinstance(data, dict) else [data]):
                    for k, pg in enumerate(pages if isinstance(pages, list) else []):
                        lines = [l.get("text", "") for l in pg.get("text_lines", []) if l.get("text", "").strip()]
                        num = pg.get("page", k + nums[0])
                        if num == 0 or (isinstance(num, int) and num < nums[0]): num = nums[0] + k  # ترقيم من صفر في بعض الإصدارات
                        res[int(num)] = fix_punct("\n".join(lines))
    print("  اكتملت مسودات Surya: %d صفحة في %d دقيقة" % (len(res), (time.time() - t0) // 60), flush=True)
    REPORT.append("- Surya: %d صفحة في %d دقيقة" % (len(res), (time.time() - t0) // 60))
    return res


# ---------- المدقق الثاني: نموذج أقوى يعيد قراءة الصفحات التي بقي فيها شك فقط ----------
# gemini-2.5-pro متقاعد (يعيد 404)؛ يبقى تجاوزه ممكنًا بالمتغير GEMINI_PRO_MODEL
PROMODELS = list(dict.fromkeys(m for m in [os.environ.get("GEMINI_PRO_MODEL", ""), "gemini-pro-latest"] if m))
PFAIL = [0]
PRO_PROMPT = """أمامك صورة صفحة من كتاب عربي مطبوع، وتحتها قراءة أولية لها أعدّها مدقق آخر، وفيها كلمات مشكوك فيها بين ⟪ ⟫.
راجع القراءة كلها على الصورة بعناية، وصحح كل ما يخالف الصورة، واحسم الكلمات المشكوك فيها بالنظر الدقيق في الصورة.
حافظ على تنسيق القراءة نفسه (العناوين بـ «# »، والحواشي بعد سطر ______، والفقرات في أسطر متصلة).
ما بقي فيه شك حقيقي بعد التدقيق فاتركه بين ⟪ ⟫. أخرج نص الصفحة كاملًا فقط دون أي تعليق.
القراءة الأولية:
<<<
{text}
>>>"""


def pro_pass(pdf, nums, pages, td):
    """يعيد قراءة الصفحات ذات مواضع الشك بنموذج أدق وبصورة أوضح (حصته المجانية أقل، فيقتصر على الأشد شكًّا)."""
    limit = int(os.environ.get("OCR_PRO_MAX", "60"))
    if not GKEY or limit <= 0 or not UNCERTAIN: return
    order = sorted(UNCERTAIN, key=lambda i: (i not in HAND, -len(UNCERTAIN[i])))[:limit]
    fixed = 0; t0 = time.time(); PFAIL[0] = 0
    for i in order:
        if PFAIL[0] >= 2: print("  توقف المدقق الثاني (الحصة أو الازدحام)", flush=True); break
        img = os.path.join(td, "hi%d" % nums[i])
        subprocess.run(["pdftoppm", "-r", "260", "-jpeg", "-jpegopt", "quality=88", "-f", str(nums[i]), "-l", str(nums[i]), "-singlefile", pdf, img], check=True)
        before = UNCERTAIN[i]
        marked = pages[i]
        for w in before: marked = marked.replace(w, "⟪%s⟫" % w, 1)
        g = gemini_call([img_part(img + ".jpg"), {"text": PRO_PROMPT.format(text=marked[:12000])}], models=PROMODELS, fail=PFAIL)
        if not g: continue
        words = [w.strip() for w in UNC.findall(g) if w.strip()]
        g = PNUM_RE.sub("", g, count=1)
        pages[i] = gemini_clean(UNC.sub(r"\1", g).replace("[صفحة بلا نص]", "").strip())
        if words: UNCERTAIN[i] = words[:40]
        else: UNCERTAIN.pop(i, None)
        fixed += 1
    if fixed:
        print("  المدقق الثاني راجع %d صفحة في %d دقيقة" % (fixed, (time.time() - t0) // 60), flush=True)
        REPORT.append("- المدقق الثاني (%s): أعاد قراءة %d صفحة فيها شك" % (PROMODELS[0], fixed))
    STATS["pro"] = fixed


CARD_PROMPT = """أمامك بداية كتاب عربي (صفحة العنوان وبيانات النشر والمقدمة) وفهرس عناوينه. استخرج بطاقة تعريف بالكتاب بصيغة JSON فقط، بهذه الحقول:
{"title": "عنوان الكتاب كما في صفحة العنوان", "subtitle": "العنوان الفرعي إن وُجد", "author": "اسم المؤلف أو المعدّ كما في صفحة العنوان", "intro_by": "من قدّم للكتاب إن وُجد", "editor": "المحقق أو المراجع إن وُجد",
 "publisher": "الناشر ومدينته", "edition": "رقم الطبعة", "year": "سنة الطبع هجريًا وميلاديًا", "printed_pages": "عدد الصفحات المطبوع إن ذُكر",
 "summary": "تعريف موجز بالكتاب في 3 إلى 5 جمل: موضوعه ومقصده وأهم ما يعالجه، بأسلوب علمي محايد",
 "parts": ["أهم أبواب الكتاب أو محاوره في عبارات قصيرة (حتى 8)"], "keywords": ["كلمات مفتاحية (حتى 8)"], "audience": "لمن يُنصح به في جملة قصيرة"}
لا تخترع ما ليس في النص: اترك الحقل فارغًا "" إن لم يُذكر. أخرج JSON صحيحًا فقط."""


def make_card(pages, toc):
    if not GKEY: return None
    head, total = [], 0
    for t in pages:
        if not t.strip(): continue
        head.append(t); total += len(t)
        if total > 14000: break
    titles = "\n".join(("  " if x.get("l") == 2 else "") + x["t"] for x in toc[:120])
    g = gemini_call([{"text": CARD_PROMPT + "\n\nبداية الكتاب:\n<<<\n" + "\n\n".join(head)[:16000] + "\n>>>\n\nالفهرس:\n<<<\n" + titles + "\n>>>"}], max_tokens=4096)
    if not g: return None
    m = re.search(r"\{.*\}", g, re.S)
    try:
        card = json.loads(m.group(0)) if m else None
    except Exception:
        card = None
    if not isinstance(card, dict): return None
    return {k: v for k, v in card.items() if v not in ("", None, [], {})}


TOCLINE = re.compile(r"^#*\s*(.{3,150}?)\s*[.…·_\-ـ]{3,}\s*\(?([\d٠-٩۰-۹]{1,4})\)?\s*$")
DIG = str.maketrans("٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹", "01234567890123456789")


def toc_from_printed(pages, pl):
    """فهرس الكتاب المطبوع نفسه (سطر العنوان ثم نقاط ثم رقم الصفحة) مربوطًا بصفحات النص عبر ترقيم الطبعة."""
    rows, where = [], set()
    for i, t in enumerate(pages):
        hits = [TOCLINE.match(l.strip()) for l in t.split("\n")]
        hits = [h for h in hits if h]
        if len(hits) >= 4:
            where.add(i); rows += [(h.group(1).strip(" #:"), int(h.group(2).translate(DIG))) for h in hits]
    if len(rows) < 5: return None
    num = {}
    for i, lab in enumerate(pl or []):
        m = re.search(r"(\d+)\s*$", lab or "")
        if m: num.setdefault(int(m.group(1)), i + 1)
    out = []
    for t, n in rows:
        p = num.get(n)
        if p and p - 1 not in where: out.append({"t": t, "p": p})
    if len(out) < max(5, len(rows) * 0.6): return None
    return toc_levels(out)


ORD = ["أول", "ثاني", "ثالث", "رابع", "خامس", "سادس", "سابع", "ثامن", "تاسع", "عاشر"]


def ordinal(t):
    m = re.match(r"^(أول|ثاني|ثان|ثالث|رابع|خامس|سادس|سابع|ثامن|تاسع|عاشر)[ًٌاٍَُِّْ]*\s*[:：\-–]?", t.replace("أولا", "أول").replace("ثانيا", "ثاني"))
    if not m: return None
    w = m.group(1); w = "ثاني" if w == "ثان" else w
    return ORD.index(w) + 1 if w in ORD else None


def toc_levels(toc):
    """مستويات الفهرس: العناصر المرقمة (أولًا، ثانيًا…) في التسلسل الرئيس مستوى أول، والتسلسلات الداخلية وما بينها مستوى ثانٍ."""
    main_exp, sub_exp, seen_main = 1, None, False
    for x in toc:
        k = ordinal(x["t"])
        if k is None:
            if seen_main: x["l"] = 2
            continue
        if sub_exp is not None and k == sub_exp: x["l"] = 2; sub_exp += 1
        elif k == main_exp: main_exp += 1; seen_main = True; sub_exp = None; x.pop("l", None)
        elif seen_main: x["l"] = 2; sub_exp = k + 1
    return toc


def make_toc(pages):
    toc = []
    for i, t in enumerate(pages):
        for l in t.split("\n"):
            lv = 2 if l.startswith("## ") else 1 if l.startswith("# ") else 0
            name = re.sub(r"\s+", " ", l[lv + 1:].replace("ـ", "")).strip(" :")
            if not (lv and 1 < len(name) < 120): continue
            # ترويسة الصفحة المتكررة (اسم الفصل أعلى كل صفحة) ليست عنوانًا جديدًا
            if any(x["t"] == name and i + 1 - x["p"] <= 40 for x in toc[-12:]): continue
            toc.append({"t": name, "p": i + 1, **({"l": 2} if lv == 2 else {})})
    # صفحة خطة الكتاب (عناوين كثيرة في صفحة واحدة) تكرار للفهرس لا مواضع
    cnt = {}
    for x in toc: cnt[x["p"]] = cnt.get(x["p"], 0) + 1
    toc = [x for x in toc if cnt[x["p"]] < 8]
    # «الباب الأول» ثم «التوحيد وأصول الإيمان» في الصفحة نفسها ← عنوان واحد
    BARE = re.compile(r"^(?:ال)?(?:باب|فصل|جزء|كتاب|مبحث|قسم)\s*\S*\s*\S*$")
    out = []
    for x in toc:
        if out and out[-1]["p"] == x["p"] and BARE.match(TASH_RX.sub("", out[-1]["t"])) and ":" not in out[-1]["t"] and not BARE.match(TASH_RX.sub("", x["t"])):
            out[-1]["t"] += ": " + x["t"]; continue
        out.append(dict(x))
    return out


TASH_RX = re.compile(r"[\u064B-\u0652\u0670]")


def fresh_toc(pages, pl):
    """الفهرس من عناوين النص الحالي (بعد التدقيق)، مقدَّمًا عليه فهرس الطبعة المطبوع إن وُجد."""
    toc = make_toc(pages)
    ptoc = toc_from_printed(pages, pl or ["ص %d" % (i + 1) for i in range(len(pages))])
    if ptoc and len(ptoc) * 3 >= len(toc):  # فهرس الطبعة إذا كان بغنى العناوين؛ وإلا فالعناوين المدققة أوفى
        first = min(x["p"] for x in ptoc)
        toc = [x for x in toc if x["p"] < first and x.get("l") != 2] + ptoc
    return toc


def cards_job():
    """بطاقات تعريف للكتب الموجودة التي ليس لها بطاقة (من نصها، دون صور)."""
    cat_path = os.path.join(DATA, "catalog.json"); cat = json.load(open(cat_path, encoding="utf-8"))
    limit = int(os.environ.get("CARDS_MAX", "25")); done = 0
    ids = [x.strip() for x in os.environ.get("CARD_IDS", "").split(",") if x.strip()]
    for b in cat["books"]:
        if done >= limit: break
        if ids and b["id"] not in ids: continue
        if not ids and (b.get("card") or (b.get("col", "dawah") != "dawah" and not b.get("upl")) or b.get("type") == "article" or b.get("vf") or b.get("demo")): continue
        fp = os.path.join(DATA, "books", b["id"] + ".json")
        if not os.path.exists(fp): continue
        sh = json.load(open(fp, encoding="utf-8"))
        card = make_card(sh.get("pages", []), sh.get("toc", []))
        if card:
            b["card"] = card; done += 1; print("بطاقة:", b["title"], flush=True)
        elif GFAIL[0] >= 6: break
    if done:
        cat["version"] = int(datetime.datetime.now().timestamp() * 1000)
        json.dump(cat, open(cat_path, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("أُنشئت %d بطاقة" % done)


def md5f(path):
    h = hashlib.md5()
    with open(path, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""): h.update(b)
    return h.hexdigest()


_TESS_OK = []


def ensure_tesseract():
    """يثبَّت Tesseract عند الحاجة فقط (الاحتياط)، فلا يُضيَّع وقت تثبيته في كل تحويل."""
    if _TESS_OK or (shutil.which("tesseract") and os.path.exists(os.path.join(os.environ.get("TESSDATA_PREFIX", ""), "ara.traineddata"))): return
    print("  تثبيت Tesseract للاحتياط…", flush=True)
    subprocess.run(["bash", "-c", "which tesseract || (sudo apt-get update -qq && sudo apt-get install -y -qq tesseract-ocr)"], check=False)
    td = os.environ.get("TESSDATA_PREFIX") or os.path.join(ROOT, "tessdata"); os.makedirs(td, exist_ok=True); os.environ["TESSDATA_PREFIX"] = td
    f = os.path.join(td, "ara.traineddata")
    if not os.path.exists(f): urllib.request.urlretrieve("https://github.com/tesseract-ocr/tessdata_best/raw/main/ara.traineddata", f)
    _TESS_OK.append(1)


def tess_page(pdf, p, td):
    ensure_tesseract()
    img = os.path.join(td, f"t{p}")
    subprocess.run(["pdftoppm", "-r", "300", "-gray", "-png", "-f", str(p), "-l", str(p), "-singlefile", pdf, img], check=True)
    r = subprocess.run(["tesseract", img + ".png", "-", "-l", LANG, "--psm", "4"], capture_output=True, text=True)
    try: os.remove(img + ".png")
    except OSError: pass
    return clean_page(r.stdout)


def make_drafts(pdf, nums):
    """مسودات Tesseract (بالتوازي) وSurya لمجموعة صفحات: {رقم: {"t": .., "s": ..}}"""
    from concurrent.futures import ThreadPoolExecutor
    with tempfile.TemporaryDirectory() as td:
        if os.environ.get("OCR_TESS", "0") == "1":
            with ThreadPoolExecutor(max_workers=os.cpu_count() or 2) as ex:
                tess = list(ex.map(lambda p: tess_page(pdf, p, td), nums))
            print("  اكتملت مسودات Tesseract: %d صفحة" % len(tess), flush=True)
        else: tess = [""] * len(nums)
    sur = surya_drafts(pdf, nums)
    q = {}
    if os.environ.get("OCR_QARI", "0") == "1":  # القارئ العربي المفتوح المجاني على معالج الجهاز
        try:
            sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
            import qari
            q = qari.qari_pages(pdf, nums, deadline=time.time() + 60 * float(os.environ.get("QARI_MINUTES", "200")))
        except Exception as e:
            print("  تعذر Qari-OCR:", str(e)[:200], flush=True)
    qc = {}
    try: qc = sys.modules["qari"].CONF if "qari" in sys.modules else {}
    except Exception: pass
    return {p: {"t": t, "s": sur.get(p, ""), "q": q.get(p, ""), "qc": qc.get(p)} for p, t in zip(nums, tess)}


def load_drafts(pdf):
    """مسودات جاهزة أعدّتها أجهزة متوازية (مجلد OCR_DRAFTS) لهذا الملف."""
    d = os.environ.get("OCR_DRAFTS", "")
    if not d or not os.path.isdir(d): return {}
    key, out = md5f(pdf), {}
    for root, _, files in os.walk(d):
        for f in files:
            if f.startswith(key) and f.endswith(".json"):
                for k, v in json.load(open(os.path.join(root, f), encoding="utf-8")).get("pages", {}).items(): out[int(k)] = v
    return out


AUDREP = []  # (صفحة، خلاف الكلمات، خلاف الحروف مع التشكيل) لعيّنة التدقيق
TRUSTED = set()  # أرقام صفحات (من صفر) قُبلت من مسودة Qari الواثقة دون Gemini
AUDIT = set()  # صفحات واثقة اختيرت عيّنة تدقيق: تذهب إلى Gemini رغم الثقة لقياس الخطأ الفعلي


def trust_ok(r, text):
    """قبول مسودة Qari بلا Gemini: لا يعمل إلا إن ضُبطت العتبة OCR_TRUST_W5 (فارغة = معطّل).
    الشروط كلها معًا: نسبة الرموز الضعيفة (احتمال<0.5) وأدنى متوسط ثقة، وسلامة النص (لا حروف أجنبية ولا قطع بحد الطول ولا تكرار حلقي)."""
    th = os.environ.get("OCR_TRUST_W5", "").strip()
    c = (r or {}).get("qc") or {}
    if not th or not c or not text or len(text) < 200: return False
    if c.get("cut") or c.get("w5", 1) > float(th) or c.get("mp", 0) < float(os.environ.get("OCR_TRUST_MP", "0.97")): return False
    ar = len(re.findall(r"[\u0621-\u064A]", text))
    if ar < 0.8 * len(re.sub(r"[\s\d\W_]", "", text)): return False  # حروف غير عربية كثيرة
    if re.search(r"[A-Za-z\u0400-\u04FF\u4E00-\u9FFF]{3,}", text): return False
    ws = text.split()
    if len(ws) > 30 and len(set(ws)) < 0.25 * len(ws): return False  # تكرار حلقي
    return True


def trust_split(nums, scan, ready, pages, reviewed, prior):
    TRUSTED.clear(); AUDIT.clear()
    if prior or not ready or not os.environ.get("OCR_TRUST_W5", "").strip(): return scan
    import random
    frac = float(os.environ.get("OCR_AUDIT_FRAC", "0.25"))  # متحفظ: ربع الصفحات الواثقة تُدقَّق للقياس
    rnd = random.Random(1234); keep = []
    for i in scan:
        r = ready.get(nums[i]) or {}
        t = mistral_clean(r.get("q", "")) if r.get("q") else ""
        if trust_ok(r, t):
            if rnd.random() < frac: AUDIT.add(i); keep.append(i); continue
            pages[i] = gemini_clean(t); reviewed[i] = True; TRUSTED.add(i)
        else: keep.append(i)
    if TRUSTED or AUDIT:
        REPORT.append("- قُبلت من Qari الواثق بلا Gemini: %d صفحة، وعيّنة تدقيق للقياس: %d، وأُرسلت للمراجعة: %d" % (len(TRUSTED), len(AUDIT), len(keep) - len(AUDIT)))
        print("  ثقة Qari: قُبلت %d، عيّنة تدقيق %d، إلى Gemini %d" % (len(TRUSTED), len(AUDIT), len(keep) - len(AUDIT)), flush=True)
    return keep


def ocr(pdf, first=1, last=None, only=None, prior=None):
    """١) الصفحات الإلكترونية: طبقة النص مباشرة مع تنسيق نصي سريع ٢) المصوَّرة: Gemini يقرأ الصور (مع مسودات Tesseract إن أُعدّت)
    ٣) مدقق ثانٍ أقوى لمواضع الشك والمخطوطات ٤) Tesseract احتياطيًا لما تعذّر على Gemini."""
    from concurrent.futures import ThreadPoolExecutor
    n = pages_count(pdf)
    last = min(last or n, n)
    nums = list(range(first, last + 1)) if not only else [p for p in only if 1 <= p <= n]
    STATS.update(gemini=0, tesseract=0, pro=0, digital=0, mistral=0, mistral_only=0); PNUM.clear(); UNCERTAIN.clear(); UNREVIEWED.clear(); HAND.clear(); LITE.clear(); GFAIL[0] = 0
    batch = max(1, int(os.environ.get("GEMINI_BATCH", "4")))
    ready = load_drafts(pdf)
    pages = [""] * len(nums); reviewed = [False] * len(nums)
    # ١) طبقة النص
    with ThreadPoolExecutor(max_workers=os.cpu_count() or 2) as ex: tl = list(ex.map(lambda p: textlayer(pdf, p), nums))
    dig = [i for i, t in enumerate(tl) if t]
    if dig:
        print("  صفحات إلكترونية (طبقة نص سليمة): %d من %d" % (len(dig), len(nums)), flush=True)
        REPORT.append("- صفحات إلكترونية استُخرج نصها مباشرة: %d من %d" % (len(dig), len(nums)))
        groups = [dig[k:k + 8] for k in range(0, len(dig), 8)]
        def fmt(job):
            wi, idx = job
            if GKEY and getattr(TL, "k", None) is None: TL.k = wi % len(GKEYS)
            res = format_digital([tl[i] for i in idx]) if GKEY else None
            if not res: return  # بلا تنسيق Gemini (حصة نفدت) لا يُعتمد نص الطبقة الخام (يحمل عيوب الاستخراج): تبقى الصفحات غير مراجعة فتُقرأ لاحقًا ولا تستبدل نصًا سليمًا
            for j, i in enumerate(idx):
                g = res[j] if res else tl[i]
                g = take_pnum(i, g) if res else g
                pages[i] = gemini_clean(g); reviewed[i] = True; STATS["digital"] += 1
        with ThreadPoolExecutor(max_workers=KW) as ex: list(ex.map(fmt, list(enumerate(groups))))
    scan = [i for i in range(len(nums)) if not reviewed[i]]
    scan = trust_split(nums, scan, ready, pages, reviewed, prior)
    print("  صفحات مصورة تُقرأ بالذكاء الاصطناعي: %d" % len(scan) + (" (مع مسودات Tesseract لـ %d)" % sum(1 for i in scan if nums[i] in ready) if ready else ""), flush=True)
    with tempfile.TemporaryDirectory() as td:
        def jpg(p):
            subprocess.run(["pdftoppm", "-r", os.environ.get("OCR_DPI", "200"), "-jpeg", "-jpegopt", "quality=82", "-f", str(p), "-l", str(p), "-singlefile", pdf, os.path.join(td, f"p{p}")], check=True)
        if (GKEY or GHM_TOKEN or MKEY) and scan:
            with ThreadPoolExecutor(max_workers=os.cpu_count() or 2) as ex: list(ex.map(jpg, [nums[i] for i in scan]))
            MDRAFT.clear(); MUSED.clear(); MSRC.clear(); mistral_drafts([nums[i] for i in scan], td)
            for i in scan:  # مسودة Qari (المجانية) قارئًا ثانيًا حيث لا مسودة Mistral
                qt = (ready.get(nums[i]) or {}).get("q", "")
                if qt.strip() and nums[i] not in MDRAFT: MDRAFT[nums[i]] = mistral_clean(qt); MSRC[nums[i]] = "Qari-OCR"
            if MDRAFT: batch = max(batch, int(os.environ.get("GEMINI_BATCH_VERIFY", "6")))  # التحقق من مسودة جيدة أخف من القراءة
        def drafts_of(i):
            if prior and prior.get(nums[i]): return "[النص الحالي للصفحة، وقد يحتوي أخطاء قراءة]\n" + prior[nums[i]] + ("\n\n[قراءة %s المستقلة]\n" % MSRC.get(nums[i], "Mistral OCR") + MDRAFT[nums[i]] if MDRAFT.get(nums[i]) else "")
            r = ready.get(nums[i]) or {}
            d, su, mi = r.get("t", ""), r.get("s", ""), MDRAFT.get(nums[i], "")
            if mi: return "[مسودة %s، وهي الأدق غالبًا]\n" % MSRC.get(nums[i], "Mistral OCR") + mi + ("\n\n[مسودة Surya]\n" + su if su else "")
            return ("[مسودة Tesseract]\n" + d if d else "") + ("\n\n[مسودة Surya]\n" + su if su else "")
        def accept(i, g):
            g = take_pnum(i, g)
            if g.lstrip().startswith("[مخطوط]"): HAND.add(i); g = g.lstrip()[len("[مخطوط]"):]
            words = [w.strip() for w in UNC.findall(g) if w.strip()]
            if MDRAFT.get(nums[i]): words += [w for w in disagreements(UNC.sub(r"\1", g), MDRAFT[nums[i]]) if w not in words]
            if len(re.findall(r"[\u0621-\u064A]", g)) > 200:  # حروف لاتينية داخل كلمة عربية: خلل معروف في النموذج الخفيف (مثل «للمدend»)
                FOREIGN = r"A-Za-z\u0370-\u03FF\u0400-\u04FF\u1100-\u11FF\uAC00-\uD7AF\u3040-\u30FF\u4E00-\u9FFF\u0900-\u097F"  # لاتيني ويوناني وكيريلي وكوري وياباني وصيني وهندي
                words += [w for w in re.findall(r"\S*[\u0621-\u064A]+[" + FOREIGN + r"]+\S*|\S*[" + FOREIGN + r"]+[\u0621-\u064A]+\S*", g) if w not in words]
                words += [w for w in re.findall(r"\S+\s*\[كذا\]", g) if w not in words]  # تعليق أضافه النموذج نفسه
            if words: UNCERTAIN[i] = words[:40]
            elif i in HAND: UNCERTAIN[i] = ["(صفحة مخطوطة)"]
            pages[i] = gemini_clean(UNC.sub(r"\1", g)); reviewed[i] = True
            if i in AUDIT:  # عيّنة قياس: خلاف كلمات Qari مع قراءة Gemini على الصورة (بلا تشكيل)، وبتشكيل أيضًا
                import difflib
                qt = mistral_clean((ready.get(nums[i]) or {}).get("q", ""))
                A, B = _words(pages[i]), _words(qt)
                d1 = 1 - difflib.SequenceMatcher(None, A, B, autojunk=False).ratio() if A else 0
                DI = lambda x: re.sub(r"[^\u0621-\u064A\u064B-\u0652 ]", "", x)
                d2 = 1 - difflib.SequenceMatcher(None, DI(pages[i]), DI(qt), autojunk=False).ratio()
                AUDREP.append((nums[i], round(d1, 4), round(d2, 4)))
            if LITE_RE.search(getattr(TL, "model", "") or ""): LITE.add(i)  # النماذج الخفيفة تُعاد مراجعتها لاحقًا بالأقوى
            else: LITE.discard(i)
        if (GKEY or GHM_TOKEN) and scan:
            # دفعات متجانسة: الخفيفة وحدها. والصفحة الخفيفة لها نص قائم يُتحقق منه على الصورة، فتُجمع منها صفحات أكثر
            # في الطلب الواحد (الحصة اليومية بعدد الطلبات): ٨ بدل ٤ تضاعف ما يُدقَّق يوميًّا.
            s1, s2 = [i for i in scan if nums[i] not in NOLITE], [i for i in scan if nums[i] in NOLITE]
            blite = max(batch, int(os.environ.get("GEMINI_BATCH_LITE", "8") or batch)) if prior else batch
            groups = [s1[k:k + batch] for k in range(0, len(s1), batch)] + [s2[k:k + blite] for k in range(0, len(s2), blite)]
            GW = KW * int(os.environ.get("GEMINI_PER_KEY", "1"))
            HW = int(os.environ.get("GHM_WORKERS", "2")) if GHM_TOKEN else 0
            workers = GW + HW
            done = [0]; slots = iter(range(10 ** 6)); slot_lock = threading.Lock()
            def review(job):
                wi, idx = job
                if getattr(TL, "slot", None) is None:  # كل خيط يثبت على محرك واحد: مفاتيح Gemini أولًا ثم GitHub Models
                    with slot_lock: TL.slot = next(slots)
                    TL.k = TL.slot % max(1, len(GKEYS))
                    TL.provider = "ghm" if TL.slot >= GW else ""
                if getattr(TL, "provider", "") == "ghm" and len(idx) > 2:  # حد الخطة المجانية لحجم الطلب: صفحتان في الطلب
                    for k2 in range(0, len(idx), 2): review((wi, idx[k2:k2 + 2]))
                    return
                TL.nolite = bool(NOLITE) and all(nums[i] in NOLITE for i in idx)
                imgs = [os.path.join(td, f"p{nums[i]}.jpg") for i in idx]
                res = gemini_batch(imgs, [drafts_of(i) for i in idx]) if len(idx) > 1 else None
                if res:
                    for i, g in zip(idx, res): accept(i, g)
                elif len(idx) > 3 and not (len(KEXH) >= len(GKEYS) or GFAIL[0] >= int(os.environ.get("GEMINI_MAX_FAILS", "25"))):
                    # اختل تقسيم الدفعة الكبيرة: نصفان (طلبان) بدل طلب لكل صفحة؛ ولا إعادة إن نفدت الحصة
                    h = len(idx) // 2
                    for part in (idx[:h], idx[h:]): review((wi, part))
                    return
                else:
                    for i, img in zip(idx, imgs):
                        g = gemini_page(img, drafts_of(i))
                        if g is not None: accept(i, g)
                done[0] += len(idx); print(f"  روجعت {done[0]}/{len(scan)} صفحة", flush=True)
            print("  المراجعة بالتوازي: %d خيوط (%d Gemini على %d مفاتيح + %d GitHub Models)" % (workers, GW, len(GKEYS), HW), flush=True)
            with ThreadPoolExecutor(max_workers=workers, thread_name_prefix="rv") as ex:
                list(ex.map(review, list(enumerate(groups))))
            if AUDREP:
                REPORT.append("- قياس جودة Qari الواثق على عيّنة %d صفحة: خلاف الكلمات %.2f%% (أعلى صفحة %.1f%%)، خلاف الحروف مع التشكيل %.2f%%" % (len(AUDREP), 100 * sum(x[1] for x in AUDREP) / len(AUDREP), 100 * max(x[1] for x in AUDREP), 100 * sum(x[2] for x in AUDREP) / len(AUDREP)))
                print("  عيّنة التدقيق:", AUDREP, flush=True)
            if HAND: REPORT.append("- صفحات مخطوطة بخط اليد: %d (أُحيلت إلى المدقق الأقوى وتحتاج مراجعة بشرية)" % len(HAND))
            pro_pass(pdf, nums, pages, td)
        # ٤) الاحتياط: Tesseract لما لم يُقرأ (من المسودة الجاهزة إن وُجدت)
        rest = [i for i in range(len(nums)) if not reviewed[i]]
        if rest:
            print("  احتياطيًا لـ %d صفحة: Mistral لـ %d، وTesseract للباقي" % (len(rest), sum(1 for i in rest if MDRAFT.get(nums[i]))), flush=True)
            need = [nums[i] for i in rest if not (ready.get(nums[i]) or {}).get("t") and not MDRAFT.get(nums[i])]
            if need:
                ensure_tesseract()
                with ThreadPoolExecutor(max_workers=os.cpu_count() or 2) as ex: got = dict(zip(need, ex.map(lambda p: tess_page(pdf, p, td), need)))
            else: got = {}
            for i in rest:
                r = ready.get(nums[i]) or {}
                if MDRAFT.get(nums[i]):  # قراءة Mistral أدق كثيرًا من Tesseract: تُعتمد مؤقتًا وتُعلَّم خفيفة
                    pages[i] = gemini_clean(MDRAFT[nums[i]]); MUSED.add(i); LITE.add(i); continue
                pages[i] = r.get("s") or r.get("t") or got.get(nums[i], "")
        if MUSED: REPORT.append("- صفحات اعتُمدت فيها قراءة Mistral مؤقتًا لنفاد حصة Gemini: %d (تُدقَّق في الجولات التالية)" % len(MUSED))
        if STATS.get("mistral"): REPORT.append("- صفحات قرأها Mistral OCR قراءة ثانية مستقلة: %d" % STATS["mistral"])
        for i, ok in enumerate(reviewed):
            if i in MUSED: STATS["mistral_only"] = STATS.get("mistral_only", 0) + 1; continue
            if i in TRUSTED: STATS["trusted"] = STATS.get("trusted", 0) + 1; continue
            if ok: STATS["gemini"] += 1
            else:
                STATS["tesseract"] += 1
                if GKEY: UNREVIEWED.append(i)
    return pages


ONLY = os.environ.get("OCR_ONLY", "").strip()  # في التحويل المتوازي: كل جهاز يعالج كتابًا واحدًا
ONLY_BASE = os.path.basename(ONLY)[:-4] if ONLY.lower().endswith(".pdf") else ""


def assemble():
    # تجميع الملفات المرفوعة أجزاءً من صفحة الإدارة: <اسم>.pdf.part001… ثم <اسم>.ready
    for f in sorted(os.listdir(INBOX)):
        if f.endswith(".ready"):
            base = f[:-6]
            if ONLY_BASE and base != ONLY_BASE: continue
            parts = sorted(x for x in os.listdir(INBOX) if x.startswith(base + ".pdf.part"))
            up = os.path.join(INBOX, base + ".url")
            st = os.path.join(INBOX, base + ".store")
            if os.path.exists(st):  # رُفع الملف إلى صندوق الرفع الخاص: نطلب رابطًا مؤقتًا من الموقع برمز OIDC
                try:
                    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from storeurl import direct_url, r2_url
                    url = r2_url(base + ".pdf") or direct_url(base + ".pdf")
                    if url:
                        with urllib.request.urlopen(url, timeout=600) as r, open(os.path.join(INBOX, base + ".pdf"), "wb") as out: shutil.copyfileobj(r, out, 1 << 20)
                        os.remove(st); os.remove(os.path.join(INBOX, f)); print("نُزّل من صندوق الرفع:", base); continue
                    tok = json.loads(urllib.request.urlopen(urllib.request.Request(os.environ["ACTIONS_ID_TOKEN_REQUEST_URL"] + "&audience=sdsl-library", headers={"Authorization": "bearer " + os.environ["ACTIONS_ID_TOKEN_REQUEST_TOKEN"]}), timeout=20).read())["value"]
                    site = os.environ.get("SITE_URL", "https://dawahlibrary.org").rstrip("/")
                    url = json.loads(urllib.request.urlopen(urllib.request.Request(site + "/api/r2put?f=" + base + ".pdf", headers={"Authorization": "Bearer " + tok}), timeout=30).read())["url"]
                    with urllib.request.urlopen(url, timeout=600) as r, open(os.path.join(INBOX, base + ".pdf"), "wb") as out: shutil.copyfileobj(r, out, 1 << 20)
                    os.remove(st); os.remove(os.path.join(INBOX, f)); print("نُزّل من صندوق الرفع:", base); continue
                except Exception as e:
                    det = e.read()[:200].decode("utf-8", "ignore") if hasattr(e, "read") else ""
                    print("::warning::تعذر تنزيل %s من صندوق الرفع: %s %s" % (base, e, det), flush=True); continue
            if os.path.exists(up):  # الطريقة القديمة (رابط موقَّع محفوظ)
                url = open(up).read().strip()
                try:
                    with urllib.request.urlopen(url, timeout=600) as r, open(os.path.join(INBOX, base + ".pdf"), "wb") as out: shutil.copyfileobj(r, out, 1 << 20)
                    os.remove(up); os.remove(os.path.join(INBOX, f)); print("نُزّل من المخزن:", base); continue
                except Exception as e:
                    print("تعذر تنزيل", base, e); continue
            n = int((open(os.path.join(INBOX, f)).read().strip() or "0"))
            if not parts or (n and len(parts) != n):
                print("أجزاء ناقصة للملف", base, len(parts), "من", n); continue
            with open(os.path.join(INBOX, base + ".pdf"), "wb") as out:
                for x in parts: out.write(open(os.path.join(INBOX, x), "rb").read()); os.remove(os.path.join(INBOX, x))
            os.remove(os.path.join(INBOX, f)); print("جُمِّع:", base, len(parts), "أجزاء")


def redo_ids(consume=False):
    ids = [x.strip() for x in os.environ.get("REOCR", "").split(",") if x.strip()]
    for f in sorted(os.listdir(INBOX)):
        if f.endswith(".redo"):
            if consume and ONLY and ONLY != "pdf/%s.pdf" % f[:-5]: continue  # يخص جهازًا آخر
            ids.append(f[:-5])
            if consume: os.remove(os.path.join(INBOX, f))
    return ids


def plan():
    """يقسم صفحات الكتب المنتظرة على أجهزة متوازية لإعداد المسودات (Tesseract وSurya) بسرعة."""
    shards, books = [], []
    if os.path.isdir(INBOX):
        assemble()
        files = [os.path.join("ocr-inbox", f) for f in sorted(os.listdir(INBOX)) if f.lower().endswith(".pdf")]
        files += [os.path.join("pdf", b + ".pdf") for b in redo_ids() if local_pdf(b)]
        jobs = []
        for f in files:
            side = os.path.join(ROOT, f[:-4] + ".json")
            cfg = json.load(open(side, encoding="utf-8")) if f.startswith("ocr-inbox") and os.path.exists(side) else {}
            if f.startswith("ocr-inbox") and cfg.get("book") and not cfg.get("ocr"): continue  # ربط نسخة مصورة بلا تحويل
            if f.startswith("ocr-inbox") and cfg.get("dual"): continue  # رفع مزدوج: النص مرفق فلا مسودات تعرّف
            n = pages_count(os.path.join(ROOT, f))
            if n: jobs.append((f, n))
        books = [f for f, _ in jobs]
        if (os.environ.get("OCR_REREVIEW", "") == "1" and not books) or not books:  # الكتب الجديدة (inbox) أولًا: لا تُضاف إليها إعادة مراجعة القديم في الجولة نفسها  # إكمال الصفحات التي فاتتها المراجعة (يوميًا بعد تجدد الحصة)
            cat = json.load(open(os.path.join(DATA, "catalog.json"), encoding="utf-8"))
            reql = (json.load(open(os.path.join(DATA, "review-requests.json"), encoding="utf-8")) if os.path.exists(os.path.join(DATA, "review-requests.json")) else {}).get("items", [])
            req = set(reql)
            # المراجعة الدورية تلقائية لكتب مكتبة الدعوة، وغيرها حسب الطلب المباشر (data/review-requests.json)
            nbad = {}
            for b in cat["books"]:  # كاشف الجودة: عدد الصفحات المشوهة في كل كتاب محوَّل
                if not b.get("ocr"): continue
                try: nbad[b["id"]] = sum(1 for t in json.load(open(os.path.join(DATA, "books", b["id"] + ".json"), encoding="utf-8"))["pages"] if page_bad(t))
                except Exception: nbad[b["id"]] = 0
            # كل كتاب محوَّل يُدقَّق تلقائيًا دون انتظار طلب الإدارة (طلب المدير ٦ نوفمبر)؛ والطلب المباشر يقدّمه في الترتيب
            # ومعه كل كتاب له مصورة في المخزن ونصه لم يُقابل بها (lite) وإن لم يُعلَّم بـocr: كانت كتب التجهيز تبقى خارج الطابور (مثل مدار الدليل وشرح الرحيق)
            need = [b for b in cat["books"] if (b.get("ocr") or (b.get("lite") and b.get("pdf") == "r2")) and (b.get("unrev") or b.get("lite") or b.get("unc") or nbad.get(b["id"]) or b["id"] in req) and ("r2" in (b.get("img"), b.get("pdf")) or os.path.exists(os.path.join(ROOT, b.get("pdfLocal") or "pdf/%s.pdf" % b["id"])))]
            skip_p = os.path.join(DATA, "review-skip.json")
            if os.path.exists(skip_p):  # كتب موقوفة بقرار إداري (مثل من أعلام السلف: لا محاولة إلا بلقطة معتمدة مؤرخة)
                skip = set((json.load(open(skip_p, encoding="utf-8")) or {}).get("items") or [])
                if skip: need = [b for b in need if b["id"] not in skip]
            # الإنجاز أولًا: الأقرب إلى الاكتمال يُتم قبل غيره ليتأهل للنشر المدقق والتسجيل الصوتي، بدل توزيع الحصة على كل الكتب فلا يكتمل منها شيء
            rem = lambda b: (b.get("unrev") or 0) + (b.get("lite") or 0) + (b.get("unc") or 0) + nbad.get(b["id"], 0)
            need.sort(key=lambda b: (reql.index(b["id"]) if b["id"] in req else len(reql), 0 if b.get("unc") else 1, 0 if (b.get("col") or "dawah") == "dawah" or b.get("upl") else 1, rem(b)))  # الكتب التي فيها مواضع شك أولًا
            books += ["rereview:" + b["id"] for b in need][:int(os.environ.get("OCR_REREVIEW_BOOKS", "10"))]  # التدقيق أولًا: عشرة كتب في الجولة
        if os.environ.get("OCR_TESS", "0") != "1" and os.environ.get("OCR_QARI", "0") != "1":  # المسودات اختيارية: Gemini يقرأ الصور مباشرة
            jobs = []
        else:  # لا مسودات للكتب الإلكترونية (طبقة نص سليمة)
            jobs = [(f, n) for f, n in jobs if not textlayer(os.path.join(ROOT, f), min(n, 5))]
        total = sum(n for _, n in jobs); maxj = int(os.environ.get("OCR_MACHINES", "12"))
        size = max(int(os.environ.get("OCR_SHARD", "30")), -(-total // maxj)) if total else 1
        for f, n in jobs:
            for a in range(1, n + 1, size): shards.append({"path": f, "first": a, "last": min(n, a + size - 1)})
    out = json.dumps(shards, ensure_ascii=False)
    print("الأجزاء:", out)
    if os.environ.get("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a") as g: g.write("shards=%s\nany=%s\nbooks=%s\nnbooks=%d\n" % (out, "1" if shards else "0", json.dumps(books, ensure_ascii=False), len(books)))
    print("الكتب:", books)


def drafts_job(path, first, last):
    if os.path.isdir(INBOX): assemble()
    pdf = os.path.join(ROOT, path)
    if not os.path.exists(pdf) and path.startswith("pdf/"):  # الكتب المعاد تحويلها محفوظة في R2 لا في المستودع: تُنزَّل في كل جهاز
        pdf = local_pdf(os.path.basename(path)[:-4]) or pdf
    res = make_drafts(pdf, list(range(int(first), int(last) + 1)))
    os.makedirs(os.path.join(ROOT, "drafts"), exist_ok=True)
    json.dump({"pages": res, "report": REPORT}, open(os.path.join(ROOT, "drafts", "%s-%04d.json" % (md5f(pdf), int(first))), "w", encoding="utf-8"), ensure_ascii=False)


def oidc_get(path):
    """طلب إلى الموقع بهوية مهمة GitHub (OIDC) دون مفاتيح."""
    tok = json.loads(urllib.request.urlopen(urllib.request.Request(os.environ["ACTIONS_ID_TOKEN_REQUEST_URL"] + "&audience=sdsl-library", headers={"Authorization": "bearer " + os.environ["ACTIONS_ID_TOKEN_REQUEST_TOKEN"]}), timeout=20).read())["value"]
    site = os.environ.get("SITE_URL", "https://dawahlibrary.org").rstrip("/")
    return json.loads(urllib.request.urlopen(urllib.request.Request(site + path, headers={"Authorization": "Bearer " + tok}), timeout=30).read())


def local_pdf(bid):
    """نسخة الكتاب المصور محليًا: من المستودع إن وُجدت، وإلا من مخزن R2 الخاص (لا تُحفظ في المستودع العام)."""
    dest = os.path.join(PDFDIR, bid + ".pdf")
    if os.path.exists(dest): return dest
    try:
        os.makedirs(PDFDIR, exist_ok=True)
        for q in ("pdf", "prep"):  # موضع القارئ، ثم مسار التجهيز لما لم يُرقَّ بعد (prep-promote.yml)
            try:
                with urllib.request.urlopen(oidc_get("/api/r2put?%s=%s" % (q, bid))["url"], timeout=600) as r, open(dest + ".part", "wb") as out: shutil.copyfileobj(r, out, 1 << 20)
                os.replace(dest + ".part", dest); break
            except urllib.error.HTTPError as e:
                if e.code != 404 or q == "prep": raise
        print("نُزّلت النسخة المصورة من المخزن:", bid); return dest
    except Exception as e:
        print("تعذر تنزيل النسخة المصورة", bid, e); return None


def rereview(bid):
    """التدقيق الدوري لكتاب محفوظ دون إعادته كله: يعيد قراءة الصفحات من صورها بالترتيب:
    ١) التي فاتتها مراجعة Gemini (نص Tesseract)  ٢) التي قرأها النموذج الخفيف  ٣) التي فيها كلمات مشكوك فيها."""
    sp = os.path.join(DATA, "books", bid + ".json")
    sh = json.load(open(sp, encoding="utf-8"))
    if "lite" not in sh and "ocr" not in sh:  # الفهرس يعدّ صفحاته غير مقابلة ولا قائمة بها في ملفه: تدخل كلها
        m0 = next((x for x in json.load(open(os.path.join(DATA, "catalog.json"), encoding="utf-8"))["books"] if x["id"] == bid), {})
        if m0.get("lite") and not m0.get("ocr"): sh["lite"] = [i for i, t in enumerate(sh["pages"]) if t.strip()]
    unrev, lite, unc0 = sorted(set(sh.get("unrev") or [])), sorted(set(sh.get("lite") or [])), dict(sh.get("unc") or {})
    # الأولوية: ما فاتته المراجعة، ثم مواضع الشك (وهي قليلة وأثرها كبير)، ثم بقية الصفحات الخفيفة بما بقي من الحصة
    uncp = [int(k) for k in sorted(unc0, key=lambda k: -len(unc0[k])) if int(k) not in unrev]
    bad = [i for i in range(len(sh["pages"])) if page_bad(sh["pages"][i])]  # الصفحات المشوهة أولًا (كاشف الجودة) ولو لم تكن معلَّمة
    unrev = sorted(set(unrev) | set(bad))
    focus = [i for i in (sh.get("focus") or []) if 0 <= i < len(sh["pages"])]  # صفحات طلب المدير إعادة قراءتها أولًا (مثل امتداد تعليق الشارح)
    order = focus + [i for i in bad if i not in focus] + [i for i in uncp if i not in focus and i not in bad] + [i for i in unrev if i not in bad and i not in focus and i not in uncp] + [i for i in lite if i not in unrev and i not in uncp and i not in focus]
    idx = sorted(order[:int(os.environ.get("OCR_REREVIEW_MAX", "320"))])
    pmap = sh.get("pmap") or []  # صفحة النص ← صفحة المصورة (من أداة المطابقة) إن اختلف الترتيب
    cat_path = os.path.join(DATA, "catalog.json"); cat = json.load(open(cat_path, encoding="utf-8"))
    b = next((x for x in cat["books"] if x["id"] == bid), None)
    if b and not b.get("ocr") and b.get("lite"): b["ocr"] = True  # دخل طابور المقابلة بالمصورة
    global BOOKHINT
    BOOKHINT = book_hint(cat, b)
    pdf = local_pdf(bid) if idx else None
    if not idx or not pdf: print("لا شيء لتدقيقه في", bid); return
    print("== تدقيق %s: %d صفحة (فاتتها المراجعة %d، خفيفة %d، فيها شك %d)" % (bid, len(idx), len(unrev), len(lite), len(unc0)), flush=True)
    # النص الحالي مسودةً يستعين بها Gemini مع الصورة
    os.environ["OCR_DRAFTS"] = ""
    pn = lambda i: (pmap[i] if i < len(pmap) and pmap[i] else i + 1)
    # كل صفحة خفيفة (ولو فيها مواضع شك) لا تخرج من الطابور إلا بقراءة أساسية؛ وما فاتته المراجعة يقبل الخفيف (أفضل من Tesseract)
    NOLITE.clear(); NOLITE.update(pn(i) for i in idx if i in set(lite) and i not in set(unrev))
    NOLITE.update(pn(i) for i in idx if i in set(focus))  # صفحات الأولوية (طلب الإدارة أو الحصر الشامل scan-qa) لا تُقبل قراءتها بالنموذج الخفيف
    new = ocr(pdf, only=[pn(i) for i in idx], prior={pn(i): sh["pages"][i] for i in idx})
    left, lite2, unc = set(unrev), set(lite), dict(unc0)
    fixed = 0
    if len(new) < len(idx):  # صفحات تشير إلى صفحة مصورة واحدة أو خارج المصورة: لا يتوقف التدقيق كله بسببها
        print("  تنبيه: عاد %d صفحة من %d مطلوبة؛ يُكمَل بالمتاح" % (len(new), len(idx)), flush=True)
    for k, i in enumerate(idx):
        if k >= len(new): break
        if k in UNREVIEWED: continue
        if k in MUSED and i not in unrev: continue  # قراءة Gemini السابقة أولى من قراءة Mistral وحدها
        if not new[k].strip() and sh["pages"][i].strip(): continue
        sh["pages"][i] = new[k]; fixed += 1
        if page_bad(new[k]): continue  # ما زالت مشوهة: تبقى في طابور التدقيق
        left.discard(i)
        if k in LITE: lite2.add(i)
        else: lite2.discard(i)
        if k in UNCERTAIN: unc[str(i)] = UNCERTAIN[k]
        else: unc.pop(str(i), None)
    if sh.get("focus"):  # ما قُرئ من صفحات الأولوية يخرج منها، والباقي للجولة التالية
        done_ = {i for k, i in enumerate(idx) if k < len(new) and k not in UNREVIEWED}
        rest_ = [i for i in sh["focus"] if i not in done_]
        if rest_: sh["focus"] = rest_
        else: sh.pop("focus", None)
    for key, val in (("unrev", sorted(left)), ("lite", sorted(lite2)), ("unc", unc)):
        if val: sh[key] = val
        else: sh.pop(key, None)
    if not sh.get("tocManual") and not sh.get("tocQA") and not left:  # (tocQA: فهرس أعاد بناءه الحصر الشامل tools/scan-qa.py ويتابعه يوميًّا) بعد اكتمال التدقيق تكون العناوين مصححة فيُعاد بناء الفهرس منها (ما لم يضبطه المشرف يدويًا)
        nt = fresh_toc(sh.get("pages") or [], sh.get("pl"))
        if len(nt) >= 3: sh["toc"] = nt
    s_ = json.dumps(sh, ensure_ascii=False, separators=(",", ":")); open(sp, "w", encoding="utf-8").write(s_)
    if b:
        b.update({"unrev": len(left), "lite": len(lite2), "unc": sum(len(v) for v in unc.values()), "size": len(s_.encode())})
        if not left: b["ocrEngine"] = "gemini+tesseract"
    cat["version"] = int(datetime.datetime.now().timestamp() * 1000)
    json.dump(cat, open(cat_path, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    REPORT.append("## تدقيق %s (%s)\n- أُعيدت قراءته: %d صفحة؛ بقي دون مراجعة: %d، بالنموذج الخفيف: %d، مواضع شك: %d" % ((b or {}).get("title", bid), bid, fixed, len(left), len(lite2), sum(len(v) for v in unc.values())))
    if ERRS: REPORT.append("- أخطاء Gemini: " + "، ".join("%s ×%d" % kv for kv in ERRS.most_common(6)))
    open(os.path.join(ROOT, "tools", "ocr-report.md"), "w", encoding="utf-8").write("# تقرير آخر تحويل — %s UTC\n\n" % datetime.datetime.utcnow().strftime("%Y-%m-%d %H:%M") + "\n".join(REPORT) + "\n")


def ref_pages(bid):
    """نص طبعة سابقة للكتاب نفسه (ب2-56..58): مرجع لكشف مواضع الشك فقط، ولا يُنقل منه شيء."""
    for d in (os.path.join(DATA, "books"), os.path.join(ROOT, "vols")):
        f = os.path.join(d, bid + ".json")
        if os.path.exists(f):
            try: return json.load(open(f, encoding="utf-8")).get("pages") or []
            except Exception: return []
    return []


def ref_compare(pages, ref):
    """لكل صفحة: أقرب موضع في الطبعة المرجعية (بتداخل الكلمات)، فإن اتفقا في أغلب الكلمات تُضاف الكلمات المختلفة إلى مواضع الشك
    ليراها المراجع، ويبقى نص الطبعة الجديدة كما قُرئ (لا استبدال تلقائي — ب2-58، ب2-66)."""
    if not ref: return 0
    rw = [_words(t) for t in ref]; rset = [Counter(w) for w in rw]; hit = 0; flagged = 0
    for i, t in enumerate(pages):
        a = _words(t)
        if len(a) < 30: continue
        # النافذة: الصفحة المقابلة بالتناسب ± ١٥ صفحة ثم البحث في الكل إن لم يُعثر
        c = int(i * len(ref) / max(1, len(pages)))
        cand = list(range(max(0, c - 15), min(len(ref), c + 16)))
        best = max(cand, key=lambda j: sum(min(v, rset[j][w]) for w, v in Counter(a).items())) if cand else None
        if best is None: continue
        pool = Counter(rw[best] + (rw[best + 1] if best + 1 < len(rw) else []) + (rw[best - 1] if best else []))
        miss = [w for w in a if pool[w] <= 0]
        if len(miss) > len(a) * 0.25: continue  # لا مقابل مطابق في الطبعة الأخرى (زيادة أو حذف في الطبعة)
        hit += 1
        orig = {}  # الكلمة كما وردت في الصفحة (لتُظلَّل في واجهة المراجعة)
        for tok in re.findall(r"\S+", t):
            for w in _words(tok): orig.setdefault(w, re.sub(r"^[^\u0621-\u064A]+|[^\u0621-\u064A\u064B-\u0652]+$", "", tok))
        new = [orig.get(w, w) for w in dict.fromkeys(miss)]; new = [w for w in new if w not in UNCERTAIN.get(i, [])][:10]
        if new: UNCERTAIN[i] = (UNCERTAIN.get(i, []) + new)[:40]; flagged += len(new)
    REPORT.append("- مقارنة بالطبعة المرجعية: قوبلت %d صفحة، وعُلّمت %d كلمة مختلفة للمراجعة (لم يُنقل شيء من الطبعة الأخرى)" % (hit, flagged))
    return hit


_DG = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")
_PGMARK = re.compile(r"^\s*(?:[\[\(（]\s*)?(?:ص|صفحة|page)\s*[:：]?\s*([0-9٠-٩]{1,4})\s*(?:[\]\)）])?\s*$|^\s*[-=_*]{2,}\s*([0-9٠-٩]{1,4})\s*[-=_*]{2,}\s*$", re.I)


def dual_pages(text, npdf, offset=0):
    """تقسيم نص مرفوع مع الصورة إلى صفحات بعدد صفحات المصورة (الرفع المزدوج): بعلامات الصفحات إن وُجدت
    (فاصل صفحة \\f أو سطر «[ص 12]» أو «--- 12 ---»)، وإلا بتوزيع الفقرات على الصفحات بالتناسب (تقريبي يُصحَّحه التدقيق).
    يعيد (صفحات، نوع المطابقة exact|approx)."""
    text = text.replace("\r\n", "\n").replace("\ufeff", "")
    nmark = sum(1 for ln in text.split("\n") if _PGMARK.match(ln))
    if "\f" in text and nmark < 3:
        pg = [x.strip("\n") for x in text.split("\f")]
        while pg and not pg[-1].strip(): pg.pop()
        return pg, "exact"
    text = text.replace("\f", "\n")
    L = text.split("\n"); pg, cur, seen = [], [], 0
    for ln in L:
        m = _PGMARK.match(ln)
        if m:
            seen += 1
            if cur or pg: pg.append("\n".join(cur).strip("\n"))
            cur = []; continue
        cur.append(ln)
    if seen >= 3:
        pg.append("\n".join(cur).strip("\n"))
        return pg, "exact"
    N = max(1, npdf - max(0, offset)); paras = [x for x in re.split(r"\n\s*\n|\n", text) if x.strip()]
    tot = sum(len(x) for x in paras) or 1; pg, cur, acc = [], [], 0
    for x in paras:
        cur.append(x); acc += len(x)
        if len(pg) < N - 1 and acc >= tot * (len(pg) + 1) / N: pg.append("\n".join(cur)); cur = []
    pg.append("\n".join(cur))
    while len(pg) < N: pg.append("")
    return pg, "approx"


def main():
    if ONLY.startswith("rereview:"): return rereview(ONLY.split(":", 1)[1])
    if not os.path.isdir(INBOX):
        print("لا يوجد مجلد ocr-inbox"); return
    assemble()
    redo = redo_ids(consume=True)  # طلبات إعادة التحويل من صفحة الإدارة: ocr-inbox/<id>.redo
    if ONLY: redo = [b for b in redo if ONLY == "pdf/%s.pdf" % b]
    for bid in redo:  # إعادة تحويل كتاب موجود من نسخته المصورة المحفوظة
        src = local_pdf(bid) or os.path.join(PDFDIR, bid + ".pdf")
        if os.path.exists(src):
            shutil.copy(src, os.path.join(INBOX, "redo-" + bid + ".pdf"))
            json.dump({"book": bid, "ocr": True}, open(os.path.join(INBOX, "redo-" + bid + ".json"), "w", encoding="utf-8"))
        else:
            print("لا توجد نسخة مصورة محفوظة للكتاب", bid)
    pdfs = sorted(f for f in os.listdir(INBOX) if f.lower().endswith(".pdf"))
    if ONLY: pdfs = [f for f in pdfs if f[:-4] == ONLY_BASE or ONLY == "pdf/%s.pdf" % f[5:-4]]
    if not pdfs:
        print("لا توجد ملفات PDF"); return
    os.makedirs(PDFDIR, exist_ok=True)
    cat_path = os.path.join(DATA, "catalog.json")
    cat = json.load(open(cat_path, encoding="utf-8"))
    for f in pdfs:
        path = os.path.join(INBOX, f)
        side = os.path.join(INBOX, f[:-4] + ".json")
        cfg = json.load(open(side, encoding="utf-8")) if os.path.exists(side) else {}
        base = f[:-4]
        title, author = (base.split(" - ", 1) + [""])[:2] if " - " in base else (base, "")
        title, author = cfg.get("title", title).strip(), cfg.get("author", author).strip()
        title = re.sub(r"[\u200e\u200f\u202a-\u202e\u2066-\u2069]", "", title).strip()  # علامات الاتجاه الخفية من أسماء الملفات
        title = re.sub(r"\s*[-–]\s*" + re.escape(author.replace("الشيخ ", "")) + r"\s*$", "", title) if author else title
        bid = cfg.get("book") or ("p" + hashlib.md5(base.encode()).hexdigest()[:8])
        print(f"== {f} → {bid}")
        dest = os.path.join(PDFDIR, bid + ".pdf")
        shutil.move(path, dest)
        if os.path.exists(side): os.remove(side)
        existing = next((b for b in cat["books"] if b["id"] == bid), None)
        entry = existing or {"id": bid, "title": title, "type": "book", "col": cfg.get("col", "dawah"),
                             "topicId": cfg.get("topic", "t1"), "added": datetime.date.today().isoformat()}
        if not entry.get("img"): entry["pdf"] = f"pdf/{bid}.pdf"  # إن كان في مخزن R2 يبقى رابطه
        if "offset" in cfg: entry["pdfOffset"] = int(cfg["offset"])
        if cfg.get("hidden") and not existing: entry["hidden"] = True  # كتاب مخفي عن الزوار حتى يعتمده فحص الجودة
        if cfg.get("tags"): entry["tags"] = sorted(set(entry.get("tags", []) + cfg["tags"]))
        if not existing:
            for k in ("source", "audio", "sharh", "matn"):
                if cfg.get(k) and not entry.get(k): entry[k] = cfg[k]
            if cfg.get("cont"):  # تكملة لعمل قائم (مجلد أو درس تالٍ) — من خيار «مجلد جديد لكتاب موجود» عند الرفع
                import series as SR
                SR.cont(cat, cfg["cont"], entry, cfg.get("vol"))
        if not existing and entry.get("col") != "dawah": entry["upl"] = True  # كتاب مصور رفعته الإدارة للمكتبة العامة: يأخذ كل الخدمات (مراجعة وتشكيل وصوت وفهارس واختبارات)
        do_ocr = cfg.get("ocr", existing is None)
        txtf = os.path.join(INBOX, base + ".txt"); dual = bool(cfg.get("dual")) and os.path.exists(txtf)
        if dual: do_ocr = False
        if not existing and cfg.get("set"):
            # مجلد من عمل متعدد المجلدات (من «الإدارة ← كتاب متعدد المجلدات»): سجل لكل مجلد يجمعها set
            vol = int(cfg.get("vol") or 1)
            entry.update({"set": cfg["set"], "setTitle": (cfg.get("setTitle") or title).strip(), "vol": vol})
            if cfg.get("vols"): entry["vols"] = int(cfg["vols"])
            entry["title"] = entry["setTitle"] + " — ج " + str(vol)
            if cfg.get("source"): entry["source"] = cfg["source"]
        if not existing and isinstance(cfg.get("ed"), dict):  # طبعة من عمل قائم («طبعات الكتاب» في صفحة الكتاب)
            entry["ed"] = {k: v for k, v in cfg["ed"].items() if k in ("w", "n", "y", "pub", "tah", "note") and v}
            if cfg.get("source"): entry["source"] = cfg["source"]
        if not existing and cfg.get("authorId") and any(a["id"] == cfg["authorId"] for a in cat["authors"]):
            entry["authorId"] = cfg["authorId"]
        elif not existing and not entry.get("authorId"):  # المجلد التالي ورث مؤلفه من العمل القائم
            # المؤلف: مطابقة مع الموجود أو إضافة جديد
            aid = None
            if author:
                for a in cat["authors"]:
                    na, nb = norm(a["name"]), norm(author)
                    if na and nb and (na == nb or (len(nb) >= 4 and (nb in na or na in nb))):
                        aid = a["id"]; break
                if not aid:
                    aid = new_author_id(cat)
                    cat["authors"].append({"id": aid, "name": author, "col": entry["col"], "bio": "", "auto": True})
            entry["authorId"] = aid or "a8"
        if not existing and not entry.get("set") and not any(cfg.get(k) for k in ("cont", "set", "book", "ed")):
            # لم يُختر «مجلد جديد لكتاب موجود»: يُعرف المجلد التالي آليًّا بالعنوان نفسه بعد نزع رقمه وللمؤلف نفسه (مجموعة واحدة فقط)
            import series as SR
            key, v = SR.guess(cat, entry.get("title") or title, entry.get("authorId"))
            if key and v and v > 1 and SR.cont(cat, key, entry, v):
                entry["contAuto"] = 1
                print("  تكملة معروفة آليًّا: المجلد %d من «%s»" % (v, entry.get("setTitle")))
        if do_ocr:
            global BOOKHINT
            BOOKHINT = book_hint(cat, entry)
            pages = ocr(dest)
            if cfg.get("refBook"): ref_compare(pages, ref_pages(cfg["refBook"]))
            toc = make_toc(pages)
            pl = printed_labels(len(pages))
            ptoc = toc_from_printed(pages, pl or ["ص %d" % (i + 1) for i in range(len(pages))])
            if ptoc:  # فهرس الطبعة نفسها أدق من العناوين المستخرجة؛ وتبقى العناوين التي قبله (التقديم والمقدمة)
                first = min(x["p"] for x in ptoc)
                toc = [x for x in toc if x["p"] < first and x.get("l") != 2] + ptoc; REPORT.append("- الفهرس: من فهرس الطبعة المطبوع (%d عنوانًا)" % len(ptoc))
            shard = {"id": bid, "pages": pages, "toc": toc, "pl": pl or [f"ص {i+1}" for i in range(len(pages))]}
            if pl: entry["printed"] = True; REPORT.append("- ترقيم الطبعة الورقية: قُرئ في %d صفحة" % len(PNUM))
            card = make_card(pages, toc)
            if card:
                entry["card"] = card; REPORT.append("- بطاقة التعريف: ✓")
                if not author and not existing and not cfg.get("authorId") and card.get("author"):  # المؤلف من صفحة العنوان إن لم يُحدَّد عند الرفع
                    nm = card["author"]
                    hit = next((a for a in cat["authors"] if norm(a["name"]) and (norm(a["name"]) in norm(nm) or norm(nm) in norm(a["name"]))), None)
                    if hit: entry["authorId"] = hit["id"]
                    else:
                        aid = new_author_id(cat)
                        cat["authors"].append({"id": aid, "name": nm, "col": entry["col"], "bio": "", "auto": True}); entry["authorId"] = aid
                if not existing and not entry.get("set") and card.get("title") and re.match(r"^up[0-9a-z]+", entry.get("title", "")): entry["title"] = card["title"]
            if UNCERTAIN: shard["unc"] = {str(k): v for k, v in UNCERTAIN.items()}
            if UNREVIEWED: shard["unrev"] = UNREVIEWED[:]
            if LITE: shard["lite"] = sorted(LITE)
            s = json.dumps(shard, ensure_ascii=False, separators=(",", ":"))
            open(os.path.join(DATA, "books", bid + ".json"), "w", encoding="utf-8").write(s)
            entry.update({"n": len(pages), "size": len(s.encode()), "ocr": True,
                          "source": " — ".join(x for x in [re.sub(r"\s*—?\s*نص محوَّل (آليًا|بالذكاء الاصطناعي).*$", "", entry.get("source", "")).strip(" —") if existing else "", "نص محوَّل بالذكاء الاصطناعي من نسخة مصورة، يُرجى الإبلاغ عن أي خطأ" if STATS["gemini"] > STATS["tesseract"] else "نص محوَّل آليًا من نسخة مصورة، يحتاج مراجعة"] if x),
                          "ocrEngine": ("gemini+pro" if STATS.get("pro") else "gemini") + "+tesseract" + ("+surya" if os.environ.get("OCR_SURYA", "1") == "1" else "") if STATS["gemini"] > STATS["tesseract"] else "tesseract",
                          "unc": sum(len(v) for v in UNCERTAIN.values()), "unrev": len(UNREVIEWED), "lite": len(LITE),
                          "pdfOffset": entry.get("pdfOffset", 0)})
        if dual:  # رفع مزدوج: نص + مصورة كتاب واحد؛ النص مسودة تُدقَّق آليًا على صور الصفحات
            raw = open(txtf, encoding="utf-8", errors="replace").read(); os.remove(txtf)
            npdf = pages_count(dest); pages, how = dual_pages(raw, npdf, int(cfg.get("offset") or 0))
            toc = make_toc(pages)
            shard = {"id": bid, "pages": pages, "toc": toc, "pl": ["ص %d" % (i + 1) for i in range(len(pages))], "unrev": list(range(len(pages))), "dual": how}
            sj = json.dumps(shard, ensure_ascii=False, separators=(",", ":"))
            open(os.path.join(DATA, "books", bid + ".json"), "w", encoding="utf-8").write(sj)
            entry.update({"n": len(pages), "size": len(sj.encode()), "ocr": True, "unrev": len(pages), "unc": 0, "lite": 0, "dual": how, "pdfOffset": entry.get("pdfOffset", 0),
                          "source": " — ".join(x for x in [entry.get("source", ""), "نص مرفوع مع نسخته المصورة (يُدقَّق آليًا على صور الصفحات)"] if x)})
            REPORT.append("## %s (%s) رفع مزدوج\n- صفحات النص: %d، صفحات المصورة: %d، المطابقة: %s" % (entry.get("title"), bid, len(pages), npdf, "بعلامات الصفحات" if how == "exact" else "تقريبية بالتوزيع (يصححها التدقيق)"))
        if not existing: cat["books"].append(entry)
        if entry.get("set"):  # عدد المجلدات في كل سجلات العمل
            vs = [x for x in cat["books"] if x.get("set") == entry["set"]]
            for x in vs: x["vols"] = max(len(vs), max(int(y.get("vol") or 0) for y in vs), max(int(y.get("vols") or 0) for y in vs))
        print(f"   تم: {entry.get('n', '?')} صفحة")
        if ERRS: REPORT.append("- أخطاء Gemini: " + "، ".join("%s ×%d" % kv for kv in ERRS.most_common(6))); ERRS.clear()
        if STATS.get("digital"): REPORT.append("- منها إلكترونية: %d" % STATS["digital"])
        if USAGE: REPORT.append("- طلبات Gemini الناجحة في هذا التشغيل: %d (%s)" % (sum(USAGE.values()), "، ".join("%s %d" % kv for kv in sorted(USAGE.items()))))
        REPORT.append("## %s (%s)\n- الصفحات: %s، راجعها Gemini: %d، دون مراجعة: %d، مواضع شك: %d" % (entry.get("title"), bid, entry.get("n", "?"), STATS["gemini"], STATS["tesseract"], sum(len(v) for v in UNCERTAIN.values())))
    cat["version"] = int(datetime.datetime.now().timestamp() * 1000)
    json.dump(cat, open(cat_path, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    open(os.path.join(ROOT, "tools", "ocr-report.md"), "w", encoding="utf-8").write("# تقرير آخر تحويل — %s UTC\n\n" % datetime.datetime.utcnow().strftime("%Y-%m-%d %H:%M") + "\n".join(REPORT) + "\n")


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "--plan": plan()
    elif len(sys.argv) > 4 and sys.argv[1] == "--drafts": drafts_job(*sys.argv[2:5])
    elif len(sys.argv) > 1 and sys.argv[1] == "--cards": cards_job()
    else: main()
