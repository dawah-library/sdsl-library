#!/usr/bin/env python3
"""تشكيل الكتب غير المشكولة تشكيلًا مدققًا نحويًا ولغويًا، مجانًا.

المرحلة الأولى: Gemini يشكّل الصفحة تشكيلًا تامًا بحسب الإعراب والصرف.
المرحلة الثانية: جولة تدقيق مستقلة (Gemini Pro إن أتاحت الحصة، وإلا Gemini بتعليمات المدقق) تراجع التشكيل كلمة كلمة وتصحح أخطاء الإعراب والضبط.
(كانت GitHub Models محركًا ثانيًا، وقد أوقفتها GitHub نهائيًا في ٣٠ يوليو ٢٠٢٦.)
الضمان: لا يُقبل من النموذج إلا الحركات؛ تُنقل حركاته إلى حروف النص الأصلي نفسه كلمةً كلمة، وأي كلمة تغيّرت حروفها تبقى كما في الأصل.
فلا يتغير حرف ولا كلمة ولا علامة ترقيم في الكتاب أبدًا.

المخرجات منفصلة عن نص الكتاب: data/tashkeel/<كتاب>/<k>.json (كل ٥٠ صفحة في ملف) و data/tashkeel/_list.json
ولكل صفحة بصمة نصها الأصلي (h)؛ فإذا صُحّح نص الصفحة لاحقًا أعيد تشكيلها تلقائيًا، ولا يُعرض تشكيل قديم على نص جديد.
لا تُشكَّل كتب التحويل الآلي (OCR) إلا بعد اكتمال تدقيقها (لا صفحات بلا مراجعة ولا صفحات خفيفة).
"""
import concurrent.futures as cf, json, os, re, sys, threading, time, urllib.request, urllib.error

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "tashkeel")
CH = 50
T0 = time.time()
MAXMIN = float(os.environ.get("TK_MAX_MIN", "300"))
from gkeys import keys as _gkeys  # noqa: E402  (tools/gkeys.py)
GKEYS = _gkeys("review")  # دور Gemini الوحيد هنا صار مراجعة صحة التشكيل (توجيه المالك 56775911، ٤ ديسمبر ٢٠٢٦) فتأخذ حصة التدقيق المحجوزة
BKEYS = _gkeys("bulk")  # استثناء 94273965 (١١ ديسمبر): كتب OCR مكتملة التدقيق بصحة نمط ≥٧٠٪ تُشكَّل بإنتاج Gemini الكامل من حصة التحويل
GMODEL = os.environ.get("TK_GEMINI_MODEL", "gemini-flash-latest")
PRO = os.environ.get("TK_PRO_MODEL", "gemini-pro-latest")
G2 = os.environ.get("TK_GEMINI_FALLBACK", "gemini-3.8-flash")  # بديل بحصة مستقلة إذا نفدت حصة النموذج الأساسي في كل المفاتيح
# أُوقفت خدمة GitHub Models نهائيًّا في ٣٠ يوليو ٢٠٢٦ (عنوانها يرد بنص «OK» فيفشل كل طلب ويضيّع وقت المهمة)؛ فلا تُستعمل إلا بـ GHM_ENABLE=1.
GHM = os.environ.get("GITHUB_MODELS_TOKEN", "").strip() if os.environ.get("GHM_ENABLE") == "1" else ""
GHM_MODEL = os.environ.get("TK_GHM_MODEL", "openai/gpt-4.1")
MAX_PAGES = int(os.environ.get("TK_MAX_PAGES", "400"))
DIAC = re.compile(r"[ً-ْٰ]")
AR = re.compile(r"[ء-يٱ-ۓ]")
LOCK = threading.Lock()
EXH = set()  # (محرك، مفتاح) نفدت حصته اليوم
STATS = {"gemini": 0, "review": 0, "pages": 0, "fail": 0}
REPORT = []
FAILED = []
PARTIAL = []
ERRS = []


def log(*a):
    print(*a, flush=True)


def left():
    return MAXMIN * 60 - (time.time() - T0)


def fnv(s):
    """بصمة النص (FNV-1a) بالطريقة نفسها في الموقع."""
    h = 0x811c9dc5
    for c in s:
        h ^= ord(c)
        h = (h * 0x01000193) & 0xffffffff
    d, out = "0123456789abcdefghijklmnopqrstuvwxyz", ""
    while True:
        h, r = divmod(h, 36)
        out = d[r] + out
        if not h:
            return out


def jload(p, d):
    try:
        return json.load(open(p, encoding="utf-8"))
    except Exception:
        return d


def jsave(p, o):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    json.dump(o, open(p, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))


def diac_ratio(t):
    letters = len(AR.findall(t))
    return len(DIAC.findall(t)) / letters if letters else 1.0


# ---------- نقل الحركات إلى النص الأصلي مع ضمان عدم تغيير الحروف ----------
def units(tok):
    """[(حرف، حركاته)] لحروف الكلمة العربية."""
    out = []
    for c in tok:
        if AR.match(c):
            out.append([c, ""])
        elif DIAC.match(c) and out:
            out[-1][1] += c
    return out


def skel(tok):
    return "".join(c for c in tok if AR.match(c))


BADM = re.compile(r"[\u064B-\u0650\u0652][\u0651\u0670]?[\u064B-\u0650\u0652]|\u0651\u0651|\u0670\u0670")  # حركتان على حرف واحد


def strip_d(t): return DIAC.sub("", t)


def mix(a, b):
    """حركة الحرف: ما ضبطه المؤلف أو المحقق في الأصل (a) مقدَّم على حركة المحرك (b)، ولا تجتمع حركتان."""
    if BADM.search(b): b = ""
    if not a or set(a) <= set(b): return b
    return a if a != "\u0651" or "\u0652" in b else "\u0651" + b


_QW = [None]
def _quran():
    if _QW[0] is None:
        W, P = [], {}
        for s in jload(os.path.join(ROOT, "data", "quran", "quran-tash.json"), {"suras": []})["suras"]:
            for a in s["ayat"]:
                W += [w for w in a.replace("\ufeff", "").split() if skel(w)]
            W.append("")
        K = [skel(w) for w in W]
        for i, k in enumerate(K): P.setdefault(k, []).append(i)
        _QW[0] = (W, K, P)
    return _QW[0]


AYA = re.compile(r"﴿[^﴾]*﴾|\{[^{}]*\}")
def ayat(src, out):
    """الآيات لا يجتهد فيها المشكّل: تُنقل حركاتها من نص المصحف إن طابقت حروفها موضعًا واحد الضبط، وإلا بقيت كما هي في الأصل."""
    A_, B_ = list(AYA.finditer(src)), list(AYA.finditer(out))
    if len(A_) != len(B_): return out
    res, at = [], 0
    for x, y in zip(A_, B_):
        toks = re.split(r"(\s+)", x.group(0)); ix = [i for i, t in enumerate(toks) if skel(t)]; ks = [skel(toks[i]) for i in ix]
        W, K, P = _quran(); found = {tuple(W[p:p + len(ks)]) for p in P.get(ks[0], []) if K[p:p + len(ks)] == ks} if ks else set()
        if len(found) == 1:
            for i, w in zip(ix, next(iter(found))):
                if diac_ratio(toks[i]) <= 0.5: toks[i] = put(toks[i], units(w))
        res += [out[at:y.start()], "".join(toks)]; at = y.end()
    return "".join(res) + out[at:]


def put(t, u):
    """الكلمة t بحروفها، وحركاتها من u مع تقديم حركات الأصل."""
    own, k, b = units(t), 0, []
    for c in t:
        if AR.match(c):
            b.append(c + mix(own[k][1], u[k][1] if k < len(u) else "")); k += 1
        elif not DIAC.match(c): b.append(c)
    return "".join(b)


# ---------- الحركات وحدها بلا تكرار النص (٢٧ ديسمبر ٢٠٢٦): رمز لكل حرف، فيصغر الملف إلى نحو الثلث. يفكها TK.dec في app.js ----------
_H = ["\u064B", "\u064C", "\u064D", "\u064E", "\u064F", "\u0650", "\u0652", "\u0670"]
CODES = dict([("", "0"), ("\u0651", "s")] + [(h, "abcdefgh"[i]) for i, h in enumerate(_H)] + [("\u0651" + h, "ABCDEFGH"[i]) for i, h in enumerate(_H)])
UNC = {v: k for k, v in CODES.items()}


def tnw(t): return re.sub("\u064B([اى])\u064B", "\u064B\\1", t)  # «أنواعًاً»: تنوين الأصل وتنوين المشكّل معًا
def norm(t): return tnw(re.sub("([\u064B-\u0650\u0652\u0670])\u0651", "\u0651\\1", t))


def pack(src, t):
    """رموز حركات t على حروف src، أو None إن لم يُستعد بها t تمامًا (فيُحفظ النص كاملًا)."""
    t = norm(t); d = "".join(CODES.get(m, "?") for _, m in units(t))
    return d if "?" not in d and unpack(src, d) == t else None


def unpack(src, d):
    out, k = [], 0
    for c in strip_d(src):
        out.append(c)
        if AR.match(c): out.append(UNC[d[k]] if k < len(d) else ""); k += 1
    return tnw("".join(out))


def page_text(e, src):
    """نص الصفحة المشكول من مدخلتها (كاملًا كان أو حركات وحدها)."""
    return e.get("t") or (unpack(src, e["d"]) if e.get("d") else "")


def transfer(src, out):
    """يعيد النص الأصلي بعينه مع حركات النموذج حيث تطابقت حروف الكلمة؛ ونسبة الكلمات المشكولة."""
    stoks = re.split(r"(\s+)", src)
    otoks = [t for t in re.split(r"\s+", out) if skel(t)]
    oi, ok, total = 0, 0, 0
    res = []
    for t in stoks:
        sk = skel(t)
        if not sk or t.isspace():
            res.append(t)
            continue
        total += 1
        if DIAC.search(t) and diac_ratio(t) > 0.5:  # كلمة مشكولة في الأصل (آية مثلًا): تبقى كما هي
            res.append(t)
            # تجاوز نظيرتها في المخرجات
            for j in range(oi, min(oi + 4, len(otoks))):
                if skel(otoks[j]) == sk:
                    oi = j + 1
                    break
            ok += 1
            continue
        hit = None
        for j in range(oi, min(oi + 6, len(otoks))):  # بحث قريب يتحمل كلمة زائدة أو ناقصة
            if skel(otoks[j]) == sk:
                hit = j
                break
        if hit is None:
            res.append(t)
            continue
        res.append(put(t, units(otoks[hit])))
        oi = hit + 1
        ok += 1
    return "".join(res), (ok / total if total else 1.0)


# ---------- المحركات ----------
def post(url, body, headers, timeout=300):
    req = urllib.request.Request(url, data=json.dumps(body).encode(), headers=dict({"content-type": "application/json"}, **headers))
    with urllib.request.urlopen(req, timeout=timeout) as r:
        raw = r.read()
        try:
            return json.loads(raw)
        except Exception:
            raise RuntimeError("رد غير مفهوم %s من %s: %s" % (r.status, r.geturl(), raw[:160].decode("utf-8", "ignore")))


def gemini(prompt, model, key):
    j = post("https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent" % model,
             {"contents": [{"role": "user", "parts": [{"text": prompt}]}], "generationConfig": {"temperature": 0, "maxOutputTokens": 16000}},
             {"x-goog-api-key": key})
    parts = ((j.get("candidates") or [{}])[0].get("content") or {}).get("parts") or []
    return "".join(p.get("text", "") for p in parts if not p.get("thought")).strip()


def ghm(prompt):
    return ghm1(prompt, "https://models.github.ai/inference/chat/completions")


def ghm1(prompt, url):
    model = GHM_MODEL if "github.ai" in url else GHM_MODEL.split("/")[-1]
    j = post(url, {"model": model, "messages": [{"role": "user", "content": prompt}], "temperature": 0, "max_tokens": 4000},
             {"authorization": "Bearer " + GHM, "accept": "application/vnd.github+json", "x-github-api-version": "2022-11-28"})
    return (((j.get("choices") or [{}])[0].get("message") or {}).get("content") or "").strip()


KCOOL, KLAST, GAP = {}, {}, float(os.environ.get("GKEYS_GAP", "4") or 4)  # تهدئة المفتاح بعد حد الدقيقة، وفاصل أدنى بين طلبين عليه


def call(engine, prompt, slot=0):
    """engine: g (Gemini flash) أو pro (Gemini Pro) أو ghm. يعيد النص أو None (نفاد الحصة).
    موازنة المفاتيح (٢١ نوفمبر): المفتاح المرفوض بحد الدقيقة يُهدَّأ ويُنتقل فورًا إلى التالي، وما في التهدئة يؤخَّر إلى آخر الدور."""
    KEYSRC = BKEYS if engine == "gb" else GKEYS
    keys = list(range(len(KEYSRC)))
    order = keys[slot % max(1, len(keys)):] + keys[:slot % max(1, len(keys))]
    now = time.time(); order = [k for k in order if KCOOL.get(k, 0) <= now] + [k for k in order if KCOOL.get(k, 0) > now]
    tries = [("ghm", None)] if engine == "ghm" else [(engine, k) for k in order] + ([("g2", k) for k in order] if engine in ("g", "gb") and G2 != GMODEL else [])
    for eng, k in tries:
        if (eng, k) in EXH:
            continue
        for attempt in range(5):
            try:
                if k is not None:
                    with LOCK:
                        nxt = max(time.time(), KLAST.get(k, 0) + GAP, KCOOL.get(k, 0)); KLAST[k] = nxt
                    if nxt > time.time(): time.sleep(min(60, nxt - time.time()))
                if eng == "ghm":
                    t = ghm(prompt)
                else:
                    t = gemini(prompt, GMODEL if eng in ("g", "gb") else G2 if eng == "g2" else PRO, KEYSRC[k])
                if t:
                    return t
                break
            except urllib.error.HTTPError as e:
                msg = e.read()[:4000].decode("utf-8", "ignore")
                ERRS.append("%s %s %s" % (eng, e.code, re.sub(r"\s+", " ", msg)[:160]))
                if e.code == 429 and re.search(r"day|daily|PerDay|UserByDay|quota", msg, re.I) and not re.search(r"PerMinute|per minute", msg, re.I):
                    with LOCK:
                        EXH.add((eng, k))
                    log("  نفدت الحصة اليومية:", eng, k)
                    break
                if e.code in (400, 401, 403, 404, 413):
                    with LOCK:
                        EXH.add((eng, k))
                    log("  محرك غير متاح:", eng, e.code, msg[:120])
                    break
                if e.code == 429 or e.code >= 500:  # حد الدقيقة أو ازدحام: تهدئة المفتاح والانتقال إلى التالي بدل الانتظار عليه
                    with LOCK:
                        KCOOL[k] = time.time() + (45 if e.code == 429 else 15)
                    if any(KCOOL.get(x, 0) <= time.time() and (eng, x) not in EXH for x in order if x != k): break
                time.sleep(min(90, 15 * (attempt + 1)))
            except Exception as e:
                ERRS.append("%s %s" % (eng, str(e)[:160]))
                time.sleep(5 * (attempt + 1))
    return None


P1 = """أنت عالم بالعربية متقن للنحو والصرف واللغة. شكّل النص الآتي تشكيلًا تامًا صحيحًا:
- اضبط أواخر الكلمات بحسب إعرابها في سياقها، واضبط بنية الكلمات (الأوزان والمشتقات وأبنية الأفعال للمعلوم والمجهول) ضبطًا صحيحًا فصيحًا.
- ضع الشدة حيث تجب، والتنوين، وهمزات الوصل بلا حركة.
- لا تغيّر أي حرف ولا كلمة ولا علامة ترقيم، ولا تضف شيئًا ولا تحذف، ولا تصحح الإملاء، وحافظ على الأسطر كما هي.
- ما كان مشكولًا في الأصل (كالآيات) اتركه بتشكيله.
- أسماء الأعلام: اضبطها بضبطها المشهور.
أعد النص المشكول وحده بلا شرح.

النص:
"""
P2 = """أنت مدقق لغوي خبير في النحو والصرف. فيما يلي نص عربي مشكول آليًا. راجع تشكيله كلمة كلمة، وصحح كل خطأ في الإعراب (أواخر الكلمات) أو في ضبط البنية أو في الشدة والتنوين،
مع مراعاة السياق ومعاني الجمل. لا تغيّر أي حرف ولا كلمة ولا علامة ترقيم، ولا تضف ولا تحذف، وحافظ على الأسطر.
أعد النص كاملًا مشكولًا بعد التصحيح، بلا شرح.

النص:
"""


def _catt_on():
    try:
        import catt_engine
        return catt_engine.enabled()
    except ImportError:
        return False


def clean_out(t):
    t = re.sub(r"^```[a-z]*\s*|\s*```$", "", t.strip())
    return t


_OQ = [None]

def _page_bad(t):
    """كاشف صحة النمط النصي (tools/ocr-quality.py): كلمات مجهولة أو رموز دخيلة أو سطور مبعثرة أو تفتت أو رموز خطوط."""
    if _OQ[0] is None:
        import importlib.util
        spec = importlib.util.spec_from_file_location("ocr_quality", os.path.join(os.path.dirname(os.path.abspath(__file__)), "ocr-quality.py"))
        m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); _OQ[0] = m
    return _OQ[0].page_bad(t)


def tashkeel_page(src, slot, gemini_full=False):
    r = _page(src, slot, gemini_full)
    return r and (ayat(src, r[0]),) + tuple(r[1:])


def _page(src, slot, gemini_full=False):
    """يشكّل صفحة ويدققها؛ يعيد (النص المشكول، المحرك، المدقق) أو None.
    gemini_full (استثناء 94273965): كتاب OCR مكتمل التدقيق بصحة نمط ≥٧٠٪ — الإنتاج بـGemini من حصة التحويل، وإن تعذّر رجع إلى المسار المحلي."""
    first, m1 = None, GMODEL
    if gemini_full and BKEYS:
        first = call("gb", P1 + src, slot)
        if first is not None:
            m1 = GMODEL + "/94273965"; STATS["gb"] = STATS.get("gb", 0) + 1
        else:
            STATS["gb_fallback"] = STATS.get("gb_fallback", 0) + 1
    try:
        import catt_engine  # الإنتاج لـ CATT-EO وحده (مجاني بلا حصة، توجيه المالك 56775911)؛ وGemini للمراجعة فقط
        if first is None and catt_engine.enabled():
            first = catt_engine.diacritize_text(strip_d(src))
            if first is not None:
                m1 = "CATT-EO"
                STATS["catt"] = STATS.get("catt", 0) + 1
    except ImportError:
        pass
    if first is None and GHM:  # لا إنتاج عبر Gemini (56775911): الإنتاج لـ CATT-EO وحده؛ وGemini للمراجعة فقط
        first, m1 = call("ghm", P1 + src), GHM_MODEL
    if first is None:
        return None
    if m1 != "CATT-EO": STATS["gemini"] += 1
    d1, r1 = transfer(src, clean_out(first))
    if r1 < 0.8 and m1 == "CATT-EO":  # CATT يغيّر حروف الآيات أحيانًا؛ نجرّب Tashkeel-v3 كمحرك أول بديل قبل الرفض (اعتماد المالك 62767314)
        try:
            v = catt_engine.v3_text(strip_d(src))
        except Exception:
            v = None
        if v is not None:
            dv, rv = transfer(src, clean_out(v))
            if rv >= 0.8:
                log("  CATT تعذّر (%.0f%%)؛ اعتُمد Tashkeel-v3 (تطابق %.0f%%)" % (r1 * 100, rv * 100))
                first, m1, d1, r1 = v, "Tashkeel-v3", dv, rv
                STATS["v3_primary"] = STATS.get("v3_primary", 0) + 1
    if r1 < 0.8:
        log("  تطابق ضعيف بعد التشكيل (%.0f%%)" % (r1 * 100))
        ERRS.append("تطابق ضعيف %.0f%%: %s" % (r1 * 100, clean_out(first)[:120].replace("\n", " ")))
        return None
    if m1 == "CATT-EO":  # مدقق ثانٍ مجاني بلا حصة: Tashkeel-v3؛ الأدق قياسًا فنعتمد مخرجه حيث ثبتت الحروف، ونسجّل نسبة اتفاقه مع CATT
        try:
            v = catt_engine.v3_text(strip_d(src))
        except Exception:
            v = None
        if v is not None:
            dv, rv = transfer(src, clean_out(v))
            if rv >= max(0.8, r1 - 0.05) and diac_ratio(dv) >= diac_ratio(d1) * 0.85:
                a, b = d1.split(), dv.split()
                agree = sum(1 for x, y in zip(a, b) if x == y) / max(1, min(len(a), len(b)))
                STATS["v3"] = STATS.get("v3", 0) + 1
                STATS["agree_sum"] = STATS.get("agree_sum", 0) + agree
                return dv, m1, "Tashkeel-v3 (اتفاق %d%%)" % round(agree * 100)
    # التدقيق بمحرك مستقل عن الأول
    rev, m2 = None, ""
    if os.environ.get("TK_NOREV") == "1" and m1 in ("CATT-EO", "Tashkeel-v3"): return d1, m1, ""  # الجولات الموسعة محلية كلها: حصة Gemini لتدقيق الكتب
    if STATS.get("revfail", 0) >= 3 and m1 == "CATT-EO":  # حصة Gemini نفدت: لا نضيّع ساعة في مراجعات مرفوضة (قياس ٢ ديسمبر: ٣٨ دقيقة لـ٤٠ صفحة)
        return d1, m1, ""
    if GHM and m1 != GHM_MODEL and len(d1) < 6000:
        rev, m2 = call("ghm", P2 + d1), GHM_MODEL
    if rev is None and GKEYS:
        rev, m2 = call("pro", P2 + d1, slot), PRO
    if rev is None and GKEYS:  # مراجعة ثانية مستقلة بالنموذج نفسه بتعليمات المدقق
        rev, m2 = call("g", P2 + d1, slot + 1), GMODEL + "/مراجعة"
    STATS["revfail"] = 0 if rev else STATS.get("revfail", 0) + 1
    if rev:
        d2, r2 = transfer(src, clean_out(rev))
        if r2 >= max(0.8, r1 - 0.05) and diac_ratio(d2) >= diac_ratio(d1) * 0.85:
            STATS["review"] += 1
            return d2, m1, m2
    return d1, m1, ""


def ready_books(cat):
    """الكتب المؤهلة للتشكيل: نصها غير مشكول. والمحوّلة آليًا تُشكَّل صفحاتها المدققة وحدها، وتُعاد الصفحة إن تغيّر نصها بعد التدقيق (بصمة FNV).
    (94257088، ١١ ديسمبر ٢٠٢٦: «نصوص ومقالات وفتاوى وكتب كثيرة في عدة أقسام لم تُحوَّل آليًا تحتاج فقط تشكيلًا») تُضاف وحدات المقالات
    والفتاوى من فهرس data/articles/index.json ككتب ظاهرية (col=articles)، وتُشكَّل من ملفها الشهري data/articles/<f>.json مباشرة."""
    out = []
    for b in cat["books"]:
        if b.get("demo") or b.get("type") in ("article", "fatwa", "statement"):
            continue
        out.append(b)  # المحوّل آليًا يُشكَّل صفحةً صفحة: الصفحات المدققة فقط (انظر main)، فلا ينتظر الكتاب اكتمال تدقيقه كله
    try:
        idx = jload(os.path.join(ROOT, "data", "articles", "index.json"), {})
        for it in idx.get("items", []):
            if it.get("f") and it.get("id"):
                out.append({"id": it["id"], "f": it["f"], "col": "articles", "n": 1})
    except Exception:
        pass
    out.sort(key=lambda b: (0 if b.get("col") == "dawah" else (1 if b.get("col") == "articles" else 2), b.get("n") or 9999))
    return out


def shard(bid, b=None):
    if b and b.get("f"):  # وحدة مقال/فتوى: صفحاتها في ملفها الشهري data/articles/<f>.json
        d = jload(os.path.join(ROOT, "data", "articles", b["f"] + ".json"), {})
        e = d.get(bid) or {}
        return {"pages": e.get("pages") or []} if e.get("pages") else None
    for p in (os.path.join(ROOT, "data", "books", bid + ".json"), os.path.join(ROOT, "vols", bid + ".json")):
        if os.path.exists(p):
            return jload(p, None)
    return None


CHG = {}


def sharh_texts():
    """نصوص شرح السنة: data/tashkeel/_sharh/<ملف>.json {بصمة النص: رموز حركاته}؛ فإن عُدّل النص لم يُعرض عليه تشكيل قديم."""
    import glob
    def walk(o):
        if isinstance(o, str): yield o
        elif isinstance(o, dict):
            for k, v in o.items():
                if k != "jami": yield from walk(v)  # متون الروايات بنص المكتبة
        elif isinstance(o, list):
            for v in o: yield from walk(v)
    n = 0
    taf = [(f, "tafsir-" + os.path.basename(f)) for f in sorted(glob.glob(os.path.join(ROOT, "data", "tafsir", "c", "*.json")))]  # رحلة التفسير: النصوص نفسها بالطريقة نفسها
    for f, nm in taf + [(f, os.path.basename(f)) for f in sorted(glob.glob(os.path.join(ROOT, "data", "sharh", "c", "*.json")))]:
        p = os.path.join(OUT, "_sharh", nm); old = jload(p, {}); new = {}
        D_ = jload(f, {}); X_ = [jload(os.path.join(ROOT, "data", "sharh", d, nm), {}) for d in ("imm", "msh")] if not nm.startswith("tafsir-") else []
        for i, r in D_.items():  # ومعها فوائد الإمامين والمشايخ المبثوثة في الأركان (ق-٧٨)
            for t in [*walk(r.get("s") or {}), *(y["t"] for y in [z for x in X_ for z in (x.get(i) or {}).get("f", [])] + (r.get("imm") or []) + (r.get("msh") or []) if y.get("t"))]:
                h = fnv(t)
                if len(skel(t)) < 3: continue
                if h in old: new[h] = old[h]; continue
                if left() < 300: continue
                x = tashkeel_page(t, 0); d = x and pack(t, x[0])
                if d: new[h] = d; n += 1
        if new != old: jsave(p, new)
    log("شرح السنة: شُكّل %d نصًّا جديدًا" % n)


def main():
    cat = jload(os.path.join(ROOT, "data", "catalog.json"), {"books": []})
    lst = jload(os.path.join(OUT, "_list.json"), {})
    q = jload(os.path.join(OUT, "_queue.json"), {"items": []})
    pri = [x["id"] if isinstance(x, dict) else x for x in q.get("items", [])]
    # إعادة التشكيل من الإدارة (الضغط المطول): {"id", "redo": "<وسم>"} — كل صفحة لم تُشكَّل بهذا الوسم تُعاد ولو لم يتغير نصها
    REDO = {x["id"]: x["redo"] for x in q.get("items", []) if isinstance(x, dict) and x.get("redo")}
    only = [x for x in os.environ.get("TK_ONLY", "").split(",") if x.strip()]
    books = {b["id"]: b for b in ready_books(cat)}
    if os.environ.get("TK_ALLOW_ALL", "0") != "1":  # بقرار الإدارة: خدمة التشكيل لكتب مكتبة الدعوة وحدها في هذه المرحلة
        books = {i: b for i, b in books.items() if b.get("col") == "dawah" or b.get("upl") or i in pri or i in only}  # ما طلبته الإدارة (ومنه التحويل الصوتي) يُشكَّل من أي قسم
    # كتب الدعوة تُشكَّل تلقائيًا، والطابور يقدّم بعضها على بعض؛ ومع TK_ALLOW_ALL=1 (توجيه 94257088) يغطي التلقائي كل الأقسام بترتيب ready_books
    auto = [i for i, b in books.items() if (os.environ.get("TK_ALLOW_ALL", "0") == "1" or b.get("col") == "dawah" or b.get("upl")) and i not in pri]
    order = [i for i in (only or pri) if i in books] + ([] if only else auto)
    if not GKEYS and not GHM and not _catt_on():  # 94267749: لا إنتاج بـGemini إطلاقًا؛ CATT-EO يكفي محركًا بلا مفاتيح، وGemini مراجع فقط حين تتوفر مفاتيحه
        log("لا محرك متاح")
        return
    budget = MAX_PAGES
    sh_i, sh_n = (int(x) for x in os.environ.get("TK_SHARD", "0/1").split("/"))  # قسمة الكتب على أجهزة متوازية
    order = [b for i, b in enumerate(order) if i % sh_n == sh_i]
    if sh_i == 0 and not only: sharh_texts()
    for bid in order:
        if budget <= 0 or left() < 300 or (len(EXH) >= len(GKEYS) + (1 if GHM else 0) and GKEYS and not _catt_on()):
            break
        sh = shard(bid, books.get(bid))
        if not sh or not sh.get("pages"):
            continue
        pages = sh["pages"]
        gemini_full = False
        if (books.get(bid) or {}).get("ocr"):
            if sh.get("lite") or sh.get("unrev") or sh.get("unc"):  # 94257088: المحوّل آليًا يُشكَّل بعد اكتمال تدقيقه كتابًا كاملًا
                log("تأجيل (تحويل آلي لم يكتمل تدقيقه):", bid)
                continue
            okpg = sum(1 for t in pages if len(skel(t)) >= 20 and not _page_bad(t))
            totpg = sum(1 for t in pages if len(skel(t)) >= 20)
            gemini_full = bool(BKEYS) and totpg > 0 and okpg / totpg >= 0.70  # 94273965: صحة النمط النصي ≥٧٠٪ ⇒ خدمة Gemini الكاملة
            log("كتاب OCR مكتمل التدقيق: صفحات سليمة النمط %d/%d (%.0f%%) ← %s" % (okpg, totpg, 100 * okpg / max(1, totpg), "مسار Gemini الكامل" if gemini_full else "المسار المحلي"), bid)
        pages = sh["pages"]
        sample = " ".join(pages[: min(len(pages), 40)])
        rd = REDO.get(bid)
        if diac_ratio(sample) > 0.35 and bid not in only and not rd:  # الكتاب مشكول أصلًا
            continue
        chunks = {}
        todo = []
        notyet = set(sh.get("lite") or []) | set(sh.get("unrev") or []) | {int(k) for k in (sh.get("unc") or {})}  # لم يكتمل تدقيقها النصي
        for i, t in enumerate(pages):
            if len(skel(t)) < 20 or i in notyet:
                continue
            k = i // CH
            if k not in chunks:
                chunks[k] = jload(os.path.join(OUT, bid, "%d.json" % k), {})
            e = chunks[k].get(str(i + 1))
            if e and e.get("h") == fnv(t) and (not rd or e.get("rd") == rd) and not BADM.search(e.get("t") or ""):  # وما اختلطت فيه حركتان يُعاد
                continue
            todo.append(i)
        if not todo:
            continue
        todo = todo[:budget]
        b = books[bid]
        log("%s «%s»: %d صفحة للتشكيل" % (bid, b.get("setTitle") or b.get("title") or bid, len(todo)))
        done = 0

        def work(job):
            n, i = job
            if left() < 240 or (GKEYS and len(EXH) >= len(GKEYS) + (1 if GHM else 0) and not _catt_on()):
                return i, None  # نفدت حصص كل المحركات: لا نضيّع الوقت بطلبات مرفوضة
            return i, tashkeel_page(pages[i], n, gemini_full)  # الحواشي تُشكَّل مع الصفحة

        workers = max(1, min(8, len(GKEYS) * 2 + (2 if GHM else 0))) if not _catt_on() else 4
        with cf.ThreadPoolExecutor(workers) as ex:
            for i, r in ex.map(work, list(enumerate(todo))):
                if not r:
                    STATS["fail"] += 1
                    continue
                t, m1, m2 = r
                k = i // CH
                chunks[k][str(i + 1)] = dict({**({"d": pk} if (pk := pack(pages[i], t)) else {"t": t}), "h": fnv(pages[i]), "m": m1, "r": m2}, **({"rd": rd} if rd else {}))
                done += 1
                STATS["pages"] += 1
                if done % 20 == 0:
                    for kk, c in chunks.items():
                        if c:
                            jsave(os.path.join(OUT, bid, "%d.json" % kk), c)
        for kk, c in chunks.items():
            if c:
                jsave(os.path.join(OUT, bid, "%d.json" % kk), c)
        n_all = sum(1 for i, t in enumerate(pages) if len(skel(t)) >= 20)
        have = sum(1 for c in chunks.values() for v in c.values())
        revd = sum(1 for c in chunks.values() for v in c.values() if v.get("r"))
        lst[bid] = {"n": have, "of": n_all, "rev": revd, "upd": time.strftime("%Y-%m-%d"), "ok": (lst.get(bid) or {}).get("ok", 1)}  # يُنشر مباشرة (المدير ٢٧ ديسمبر)، وما أوقفته الإدارة يبقى موقوفًا
        jsave(os.path.join(OUT, "_list.json"), lst); CHG[bid] = lst[bid]
        if sh_n > 1: jsave(os.path.join(ROOT, ".tk-list.json"), CHG)  # يضمها الحفظ الجامع (tashkeel-collect.py)
        budget -= done
        if done and have >= n_all:  # إشعار واحد نهائي عند اكتمال تشكيل الكتاب كله فقط (طلب المالك 43306697/43307643)
            REPORT.append("✅ اكتمل تشكيل كتاب «%s»" % (b.get("setTitle") or b.get("title") or bid))
        elif done:
            PARTIAL.append(b.get("title"))
        else:
            FAILED.append("«%s»: لم تُشكَّل أي صفحة من %d" % (b.get("setTitle") or b.get("title") or bid, len(todo)))
    rep = "\n".join(REPORT[:20])
    # لا إشعار إلا لكتاب اكتمل تشكيله؛ وما عداه (جزئي أو توقف بنفاد الحصة) صامت ويُستأنف تلقائيًا
    open(os.path.join(ROOT, ".tk-report.txt"), "w", encoding="utf-8").write(rep if REPORT else "")
    log(rep or "لا كتاب اكتمل في هذه الجولة؛ جزئي: %d، متعذر: %d" % (len(PARTIAL), STATS["fail"]))
    log("إنتاج: CATT-EO %d، Gemini الكامل (94273965) %d، رجوع للمحلي عند تعذره %d؛ تحقق v3 %d (اتفاق %.0f%%)؛ مراجعة Gemini %d" % (
        STATS.get("catt", 0), STATS.get("gb", 0), STATS.get("gb_fallback", 0), STATS.get("v3", 0),
        100 * STATS.get("agree_sum", 0) / max(1, STATS.get("v3", 0)), STATS.get("review", 0)))
    from collections import Counter
    for e, n in Counter(ERRS).most_common(8):
        print("::warning::%s × %d" % (e, n), flush=True)


if __name__ == "__main__":
    main()
