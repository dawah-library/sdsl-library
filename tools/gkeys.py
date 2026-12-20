#!/usr/bin/env python3
"""توزيع مفاتيح Gemini بين المهام (الحد اليومي لكل مشروع Google، ولكل مفتاح مشروعه).

خدمات الكتب (التدقيق، والاختصارات، والاختبارات، والتشجير، والكراسات، وتجهيز التفريغات) كانت تعمل بعد أن
يستنفد التحويل الضوئي والتشكيل حصة اليوم كلها، فتنجح المهمة ولا تُخرج شيئًا. فيُحجز لها آخر STUDY_KEYS
مفتاحًا (الافتراضي ٦ من ٢٠): لا تمسها المهام الكبيرة، وتبدأ بها خدمات الكتب ثم تنتقل إلى بقية المفاتيح.
STUDY_KEYS=0 يلغي الحجز.
"""
import hashlib, os, sys, time

NAMES = ["GEMINI_API_KEY"] + ["GEMINI_API_KEY_%d" % i for i in range(2, 41)]


def _slot(n):
    """رقم الخانة من اسم السر (GEMINI_API_KEY ← 1، GEMINI_API_KEY_30 ← 30): ثابت ولو غابت خانات قبله (٢٨ و٢٩ مثلًا)،
    فيطابق خريطة المشروعات (keys-check) وتوجيه الإدارة وسجلات الاستهلاك."""
    return "1" if n == "GEMINI_API_KEY" else n.rsplit("_", 1)[-1]


def _all():
    return [(n, os.environ.get(n, "").strip()) for n in NAMES if os.environ.get(n, "").strip()]



# ---- المجاني أولًا والمدفوع احتياطًا (ق-٢٧، طلب المدير ١٣ ديسمبر ٢٠٢٦: «بسقف يومي يوزع على الشهر بما لا يزيد عن ١٠ دولار») ----
# خانات المشروع المدفوع في data/gemini-budget.json (paid.slots). مفاتيحها آخر القائمة دائمًا وآخر ترتيب Pool، فلا تُطلب إلا بعد
# أن ترد المشروعات المجانية كلها (نفاد يومي محجوب محليًّا بلا شبكة)؛ وتكلفة كل طلب تُحسب من usageMetadata بجدول أسعار متحفظ،
# ويُوقف المدفوع محليًّا متى بلغ إنفاق اليوم سقفه: (الشهري − المنفق قبل اليوم) ÷ الأيام الباقية من الشهر. والمنفق يُجمع من
# data/usage (paid_usd لكل تشغيلة) مع إنفاق التشغيلة الحالية.
_PAIDC = None


def paid_cfg():
    global _PAIDC
    if _PAIDC is None:
        try:
            import json as _json
            _PAIDC = (_json.load(open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "gemini-budget.json"), encoding="utf-8")).get("paid") or {})
        except Exception:
            _PAIDC = {}
    return _PAIDC


def paid_values():
    sl = {str(x) for x in (paid_cfg().get("slots") or [])}
    return {v for n, v in _all() if _slot(n) in sl}


def paid_last(ks):
    pv = paid_values()
    return [k for k in ks if k not in pv] + [k for k in ks if k in pv] if pv else ks

def _reserved_n(total):
    try:
        n = int(os.environ.get("STUDY_KEYS", "6") or 0)
    except ValueError:
        n = 6
    return max(0, min(n, total - 1)) if total > 1 else 0  # يبقى للمهام الكبيرة مفتاح واحد على الأقل


def _dev_n(total):
    """أول DEV_KEYS مفتاحًا (الافتراضي ٢) محجوزة للمساعد التقني (الوكيل البرمجي): لا تمسها المهام الكبيرة ولا خدمات الكتب،
    فلا يتعطل الوكيل لنفاد الحصة اليومية التي تستنفدها المهام الأخرى."""
    try: n = int(os.environ.get("DEV_KEYS", "0") or 0)  # أُجّلت مفاتيح المساعد التقني (توجيه المستخدم 50903435)
    except ValueError: n = 2
    return max(0, min(n, total - 2)) if total > 3 else 0


def _rot(a):
    """موازنة الحمل (طلب المدير، ٢١ نوفمبر ٢٠٢٦): كانت كل المهام تبدأ بالمفتاح الأول نفسه فتتكدس طلباتها عليه ويُرفض بحد الدقيقة
    بينما بقية المفاتيح خاملة. فتُدار القائمة بإزاحة ثابتة لكل مهمة (رقم التشغيل واسم المهمة)، فتبدأ المهام المتزامنة بمفاتيح مختلفة.
    GKEYS_ROTATE=0 يلغيها."""
    if len(a) < 2 or os.environ.get("GKEYS_ROTATE", "1") == "0": return a
    seed = os.environ.get("GITHUB_RUN_ID", "") + os.environ.get("GITHUB_JOB", "") + os.environ.get("GITHUB_WORKFLOW", "")
    if not seed: return a
    o = int(hashlib.md5(seed.encode()).hexdigest(), 16) % len(a)
    return a[o:] + a[:o]


def _jaw_n(total):
    """مفاتيح محجوزة لإعادة شرح جوامع الكلم (JAWAMI_KEYS، الافتراضي ٣): لا تمسها المهام الكبيرة ولا خدمات الكتب."""
    try: n = int(os.environ.get("JAWAMI_KEYS", "0") or 0)  # أُجّلت جوامع الكلم والمتون (50903435)
    except ValueError: n = 3
    return max(0, min(n, total - 2)) if total > 3 else 0


def _sharh_n(total):
    """مفاتيح محجوزة لرحلة شرح السنة (SHARH_KEYS، الافتراضي ٤): تدهورت الرحلة إلى حديث واحد يوميًّا
    لأن حصتها (نصف محجوزة خدمات الكتب = ٣ مفاتيح) تُزاحمها بقية الخدمات على نفس مفاتيحها، فحُجز لها
    نصيب خالص من جسم المفاتيح لا تمسه المهام الكبيرة ولا خدمات الكتب ولا التدقيق (توجيه المستخدم 53329621، ٣ ديسمبر ٢٠٢٦)."""
    try: n = int(os.environ.get("SHARH_KEYS", "4") or 0)
    except ValueError: n = 4
    return max(0, min(n, total - 2)) if total > 4 else 0


def _rev_n(total):
    """مفاتيح محجوزة للتدقيق والمراجعة (REVIEW_KEYS، الافتراضي ٢): أولوية التدقيق على النماذج الأدق
    ولا يوقفه استنفاد المهام الكبيرة للحصة (توجيه المستخدم ٥٠٨٨٤٦٥٢، ٢ ديسمبر ٢٠٢٦)."""
    try: n = int(os.environ.get("REVIEW_KEYS", "4") or 0)  # التدقيق أولوية أولى (50903435)
    except ValueError: n = 2
    return max(0, min(n, total - 2)) if total > 4 else 0


def _keys0(role="bulk"):
    """role="bulk": التحويل والتشكيل ونحوهما — بلا المفاتيح المحجوزة.
    role="study": خدمات الكتب (ومنها شرح السنة العام) — المحجوزة أولًا ثم البقية.
    role="jawami": مفاتيح جوامع الكلم وحدها.
    role="review": التدقيق والمراجعة — حصته المحجوزة أولًا ثم محجوزة خدمات الكتب ثم البقية.
    كل مجموعة تُدار بإزاحة خاصة بالمهمة (_rot) مع بقاء الحجز كما هو."""
    ks = [v for _, v in _all()]
    # المفتاح الأول (GEMINI_API_KEY) محجوز للموقع الحي (دردشة الزوار عبر Pages) ولا يدخل أي دور Actions —
    # كانت مهام الكتب تصله فتستنفد حصته على دردشة الزوار (توجيه المالك ٤ ديسمبر ٢٠٢٦، تنفيذًا لقياس تزاحم المفاتيح).
    # SITE_KEYS=0 يلغي الحجز.
    _site = _site_n()
    if _site and len(ks) > 5: ks = _site_drop(ks, _site)
    d = _dev_n(len(ks))
    if role == "dev": return ks[:d] + _rot(ks[d:])
    ks = ks[d:]
    r = _reserved_n(len(ks))
    body = ks[:-r] if r else ks
    res = ks[-r:] if r else []
    rv = _rev_n(len(body))
    rev = body[:rv] if rv else []
    body = body[rv:] if rv else body
    j = _jaw_n(len(body))
    jaw = body[-j:] if j else []
    body = body[:-j] if j else body
    sh = _sharh_n(len(body))
    shk = body[:sh] if sh else []
    body = body[sh:] if sh else body
    if role == "review": return _rot(rev) + _rot(res) + _rot(body)  # بلا مفاتيح جوامع: جولتها اليومية ١٢:٠٠ تتزامن مع جولة تدقيق ١٢:٣٥
    if role == "jawami": return _rot(jaw) if jaw else _rot(body)
    # ---- حصص يومية متساوية (٢١ نوفمبر… ٢٩ نوفمبر ٢٠٢٦، بتفويض المستخدم): شرح السنة والطلائع لكل منهما نصف المحجوزة،
    # والأعمال عند الطلب (كراسة وغيرها) على المفاتيح الاحتياطية (وفيها مفتاحا الموسوعات والمنشورات الخاملان لأنهما لا يستعملان Gemini).
    # مفاتيح التعرف الضوئي (bulk) والوكيل التقني (dev) لا يتغير ترتيبها ولا عددها، فلا تتوقف عملية أساسية. لا مفتاح جديد ولا تفرّع.
    if role in ("sharh", "tala", "request"):
        h = len(res) // 2
        own = {"sharh": res[:h] or res, "tala": res[h:] or res}.get(role)
        if role == "request": return _rot(jaw) if jaw else _rot(res[-1:] or body[-1:])
        return _rot(shk) + _rot(own) + _rot(jaw)  # محجوزتها الخالصة أولًا، ثم حصتها من المحجوزة، ثم الاحتياطي
    if not r:
        return _rot(body)
    if role == "study":
        return _rot(res) + _rot(body)
    if role == "books":
        return _rot(body) + _rot(res)
    return _rot(body)


_PG = None


def groups():
    """مشروع Google لكل مفتاح {قيمة المفتاح: وسم المشروع} من data/gemini-projects.json (يكتبها فحص المفاتيح اليومي آليًّا).
    المفتاح المجهول لا يظهر فيُعامل مشروعًا منفردًا."""
    global _PG
    if _PG is None:
        _PG = {}
        try:
            import json as _json
            m = _json.load(open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "gemini-projects.json"), encoding="utf-8")).get("keys") or {}
            for n, v in _all():
                if m.get(_slot(n)): _PG[v] = m[_slot(n)]
        except Exception:
            pass
    return _PG


def _site_n():
    """عدد المفاتيح المحجوزة لمساعد الزوار. SITE_KEYS في البيئة يغلب؛ وإلا فـ site_release_until في data/gemini-budget.json
    (تاريخ YYYY-MM-DD): قبله يُفك الحجز فتدخل حصة مشروع المساعد أعمال الكتب (قرار المدير ٢٠ ديسمبر ٢٠٢٦: المساعد والعقل المتعلّم
    غير مطلوبين نحو شهر، ق-٣٧)، وبعده يعود الحجز تلقائيًّا. والمساعد يبقى يجيب بالبدائل المجانية إن نفدت حصته."""
    import json; v = os.environ.get("SITE_KEYS")
    if v not in (None, ""):
        try: return int(v)
        except ValueError: return 0
    try:
        b = json.load(open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "gemini-budget.json"), encoding="utf-8"))
        u = str(b.get("site_release_until") or "")
        if u and time.strftime("%Y-%m-%d", time.gmtime()) <= u: return 0
    except Exception:
        pass
    return 1


def _site_drop(ks, n):
    """حجز مشروع المساعد العلمي (ق-٣٤، طلب المدير ١٩ ديسمبر ٢٠٢٦): تُحذف أول n مفاتيح (مفتاح الموقع GEMINI_API_KEY) ومعها كل مفتاح
    من مشروعها نفسه في Google، لأن مفاتيح المشروع الواحد تتقاسم حصة واحدة. كان المفتاح ٤ من مشروع مفتاح الموقع فتستنفد به
    الأعمال الآلية حصة المساعد كل يوم. الخريطة من data/gemini-projects.json (فحص المفاتيح اليومي)."""
    site = ks[:n]; g = groups(); sp = {g[k] for k in site if g.get(k)}
    return [k for k in ks[n:] if not (sp and g.get(k) in sp)]


def _spread(ks):
    """توزيع متوازن على المشروعات (١٢ ديسمبر ٢٠٢٦): الحصة لكل مشروع، وكانت ثمانية مفاتيح متتالية من مشروع واحد
    فيُستنفد مشروع بينما غيره خامل. يُعاد الترتيب دورًا على المشروعات (مفتاح من كل مشروع ثم التالي) مع حفظ الترتيب داخل كل مشروع.
    GKEYS_SPREAD=0 يلغيه."""
    if len(ks) < 3 or os.environ.get("GKEYS_SPREAD", "1") == "0": return ks
    g = groups()
    if not g: return ks
    b = {}
    for k in ks: b.setdefault(g.get(k, "k:" + k[-6:]), []).append(k)
    out, q = [], list(b.values())
    while q:
        for lst in q: out.append(lst.pop(0))
        q = [l for l in q if l]
    return out


def keys(role="bulk"):
    """المفاتيح بعد توجيه المالك (data/gemini-routing.json، من صفحة الإدارة) والمفاتيح المنهكة اليوم:
    الموقوف يُستبعد؛ المعيَّن لمهمة أخرى يُستبعد من هذه المهمة؛ المعيَّن لهذه المهمة يُقدَّم؛ المنهك اليوم يُؤخَّر (لا يُحذف)."""
    ks = _keys0(role)
    # الخريطة معروفة (data/gemini-projects.json): الحجز بالمفاتيح لا معنى له لأن مفاتيح المشروع الواحد تتقاسم حصة واحدة، وكان يحجب مشروعات كاملة
    # عن بعض المهام (خدمات الكتب لا تصل إلى أكبر مشروع مثلًا). فتصل كل مهمة إلى كل المشروعات موزعةً بالتساوي، وتُضبط الأولوية بحصص
    # الميزانية (gbudget) لا بالمفاتيح (طلب المدير ١٢ ديسمبر ٢٠٢٦: الحصص كاملة بأقصى طاقة وتوزيع متوازن). GKEYS_ROLES=1 يعيد الحجز القديم.
    pmode = role != "dev" and bool(groups()) and os.environ.get("GKEYS_ROLES", "0") != "1"
    if pmode:
        ks = [v for _, v in _all()]
        _site = _site_n()
        if _site and len(ks) > 5: ks = _site_drop(ks, _site)
        ks = _rot(ks)
    try:
        import gbudget
        rt = gbudget.routing(); kmap = rt.get("keys") or {}
        idx = {v: _slot(n) for n, v in _all()}
        names = {n: _slot(n) for n, v in _all()}
        pos = {v: names[n] for n, v in _all()}
        task = gbudget.task_of()
        keep, front = [], []
        for k in ks:
            i = pos.get(k, ""); c = kmap.get(i) or {}
            if c.get("paused"): continue
            if c.get("task") and c["task"] != task: continue
            (front if c.get("task") == task else keep).append(k)
        ex = gbudget.exhausted_keys() if rt.get("redistribute", True) else set()
        rest = [k for k in front + keep if pos.get(k, "") not in ex] + [k for k in front + keep if pos.get(k, "") in ex]
        # أولوية الأقسام المولَّدة (قرار المالك 76952579): آخر PRIO_KEYS مفاتيح (الافتراضي 3) تُحجز لها وتتقدّم عندها؛ وتُحجب عن غيرها ما بقي ٨ مفاتيح فأكثر
        try: nres = int(os.environ.get("PRIO_KEYS", "3") or 0)
        except ValueError: nres = 3
        prio = task in (gbudget._j(gbudget.POLICY, {}).get("priority_tasks") or [])
        if nres > 0 and len(rest) >= 8 and not pmode:
            tail = rest[-nres:]
            rest = (tail + [k for k in rest if k not in tail]) if prio else rest[:-nres]
        return paid_last(_spread(rest or ks))
    except Exception:
        return paid_last(_spread(ks))


class Pool:
    """توزيع الطلبات على المفاتيح بانتظام واستقرار داخل المهمة:
    - pace(k): فاصل أدنى بين طلبين على المفتاح نفسه (GKEYS_GAP ثوانٍ، الافتراضي ٤ ≈ ١٥ طلبًا في الدقيقة، حد الطبقة المجانية).
    - cool(k, s): تهدئة المفتاح بعد رفض حد الدقيقة (429) أو خطأ الخادم، والانتقال فورًا إلى غيره بدل الانتظار عليه.
    - order(): ترتيب دوّار يبدأ كل طلب بالمفتاح التالي (round-robin) فيتوزع الحمل ولا يُستنفد مفتاح واحد قبل غيره.
    - wait(): ما يلزم انتظاره إن كانت المفاتيح المتاحة كلها في التهدئة."""
    def __init__(self, ks):
        self.ks = list(ks); self.last = {}; self.until = {}; self.i = 0
        try: self.gap = float(os.environ.get("GKEYS_GAP", "4"))
        except ValueError: self.gap = 4.0
        self.n = {}

    def order(self, skip=()):
        n = len(self.ks); st = self.i % max(1, n); self.i += 1
        o = [k for k in [(st + j) % n for j in range(n)] if k not in skip]
        pv = paid_values()
        return [k for k in o if self.ks[k] not in pv] + [k for k in o if self.ks[k] in pv] if pv else o  # المدفوع احتياطًا: آخرًا دائمًا

    def ready(self, k): return time.time() >= self.until.get(k, 0)

    def cool(self, k, s): self.until[k] = max(self.until.get(k, 0), time.time() + s)

    def pace(self, k):
        w = self.last.get(k, 0) + self.gap - time.time()
        if w > 0: time.sleep(w)
        self.last[k] = time.time(); self.n[k] = self.n.get(k, 0) + 1

    def wait(self, skip=()):
        t = [self.until.get(k, 0) for k in range(len(self.ks)) if k not in skip]
        return max(0.0, min(t) - time.time()) if t else 0.0

    def report(self):
        """توزيع الطلبات على المفاتيح في هذه المهمة (للسجل): «مفتاح#ترتيبه: عدد»."""
        return "، ".join("#%d:%d" % (k + 1, v) for k, v in sorted(self.n.items()))


# ---- قياس الاستهلاك (للقياس فقط: لا يغيّر الطلبات ولا نتائجها) ----
# يعدّ طلبات generativelanguage لكل نموذج وحالة في هذا التشغيل، ويطبع سطر «USAGE {…}» في سجل التشغيل عند الخروج،
# ويكتب data/usage/<تاريخ>-<مهمة>-<رقم التشغيل>.json (يُثبَّت في المستودع فقط حيث تضيف خطوة الحفظ data/usage).
class _Resp:
    """رد مقروء يُعاد كما كان (read وwith وstatus) بعد قراءة usageMetadata لحساب تكلفة المدفوع."""
    def __init__(self, raw, orig):
        import io as _io
        self._b = _io.BytesIO(raw); self.status = getattr(orig, "status", 200); self.headers = getattr(orig, "headers", {}); self.url = getattr(orig, "url", "")
    def read(self, *a): return self._b.read(*a)
    def readline(self, *a): return self._b.readline(*a)
    def getcode(self): return self.status
    def close(self): pass
    def __enter__(self): return self
    def __exit__(self, *a): return False
    def __iter__(self): return iter(self._b)


def _install_usage_counter():
    import atexit, json, urllib.request, urllib.error
    if getattr(urllib.request, "_sdsl_usage", False): return
    urllib.request._sdsl_usage = True
    stats = {}; kstats = {}
    _kix = {v: _slot(n) for n, v in _all()}
    orig = urllib.request.urlopen

    def _count(req, code):
        try:
            u = req.full_url if hasattr(req, "full_url") else str(req)
            if "generativelanguage.googleapis.com" not in u: return
            m = u.split("/models/")[-1].split(":")[0].split("?")[0] if "/models/" in u else "other"
            k = "%s|%s" % (m, code)
            stats[k] = stats.get(k, 0) + 1
            kk = ""
            if hasattr(req, "headers"): kk = req.headers.get("X-goog-api-key") or req.headers.get("x-goog-api-key") or ""
            if not kk and "key=" in u: kk = u.split("key=")[-1].split("&")[0]
            ki = _kix.get(kk, "?")
            k2 = "%s|%s|%s" % (ki, m, code); kstats[k2] = kstats.get(k2, 0) + 1
            _logline(ki, m, code)
        except Exception:
            pass

    # سجل يومي لكل طلب: المفتاح (فهرسه لا نصه) والنموذج والمهمة والنتيجة (سياسة الحصص 82704017 بند 1)
    _logc = {}
    def _logline(ki, m, code):
        try:
            d = time.strftime("%Y%m%d", time.gmtime())
            if "task" not in _logc:
                try:
                    import gbudget as _g; _logc["task"] = _g.task_of()
                except Exception: _logc["task"] = ""
            lp = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "tools", "aigw-state", "gemini-log-%s.jsonl" % d)
            os.makedirs(os.path.dirname(lp), exist_ok=True)
            with open(lp, "a", encoding="utf-8") as fh:
                fh.write(json.dumps({"ts": time.strftime("%H:%M:%S", time.gmtime()), "k": ki, "m": m, "s": str(code), "t": _logc["task"], "r": os.environ.get("GITHUB_RUN_ID", "")}, ensure_ascii=False) + "\n")
        except Exception:
            pass

    # قاطع دائرة: بعد رفضين 429 متتاليين لنموذج بمفتاح معيّن يُوقَف هذا الزوج دقائق (لا طلب شبكة)، فلا تدور المهمة على نماذج مرفوضة
    # (٨٥٪ من طلبات 29 نوفمبر رُفضت). لا يعمل في التحويل الضوئي (ocr-pdf) ولا مع BREAKER=0.
    import io, hashlib as _h
    brk = {}
    # قاطع على مستوى التشغيلة: إن رُفض أكثر من BREAKER_RUN_PCT% (الافتراضي ٦٠) من آخر ٢٠ طلبًا (429/503) يتوقف
    # هذا الجهاز عن الإرسال BREAKER_RUN_MIN دقيقة (الافتراضي ١٥) بدل إحراق الحصة بلا ناتج (٥ ديسمبر: ٨٩٪ فشل)
    import collections as _c
    win = _c.deque(maxlen=20); trip = [0.0]
    RP = float(os.environ.get("BREAKER_RUN_PCT", "60")); RM = float(os.environ.get("BREAKER_RUN_MIN", "15")) * 60
    on = os.environ.get("BREAKER", "1") != "0" and "ocr-pdf" not in (sys.argv[0] if sys.argv else "")
    COOL = float(os.environ.get("BREAKER_MIN", "10")) * 60
    # نفاد يومي على مستوى المشروع (دراسة ١٢ ديسمبر ٢٠٢٦): الحصة اليومية لكل مشروع Google ولكل نموذج، والمفاتيح العشرون في بضعة مشروعات،
    # وكانت سلسلة البدائل تجرّب النموذج المنفد على كل مفتاح (~١٢٠٠ رفض متطابق لكل نموذج يوميًّا). فإذا رُفض نموذج برفض يومي (PerDay)
    # على مفتاح، عُدّ منفدًا على كل مفاتيح مشروعه (من data/gemini-projects.json) حتى تجدد الحصة، ويُرد محليًا 429 يومي بلا شبكة
    # فتنتقل الأدوات إلى بديلها أو إلى مفتاح من مشروع آخر فورًا. ويُحفظ النفاد في سجل التشغيل (dayx) فتبدأ به التشغيلات التالية في يوم الحصة نفسه.
    # المفتاح المجهول مشروعه: يُعامل منفردًا، ويُعمَّم النفاد على المجاهيل بعد GKEYS_DAY_SPREAD مفاتيح (الافتراضي ٣). GKEYS_DAY_SPREAD=0 يلغي التعميم.
    try: DAYN = int(os.environ.get("GKEYS_DAY_SPREAD", "3") or 0)
    except ValueError: DAYN = 3
    import re as _re
    _DAYRE = _re.compile(r"PerDay|per day", _re.I)
    PG = groups()

    def _last_reset():  # تتجدد الحصة منتصف الليل بتوقيت المحيط الهادئ
        try:
            from zoneinfo import ZoneInfo; import datetime as _dt
            n = _dt.datetime.now(ZoneInfo("America/Los_Angeles"))
            return n.replace(hour=0, minute=0, second=0, microsecond=0).timestamp()
        except Exception:
            t = time.time(); return t - ((t - 8 * 3600) % 86400)

    dayx = {}
    dayxt = {}  # ما رُصد في هذا التشغيل نفسه بوقت رصده؛ وهو وحده ما يُحفظ للتشغيلات التالية
    if os.environ.get("GKEYS_DAY_CARRY", "1") != "0":
        try:
            import glob as _g
            lr = _last_reset(); dd = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "usage")
            for d in {time.strftime("%Y%m%d", time.gmtime(lr)), time.strftime("%Y%m%d", time.gmtime())}:
                for f in _g.glob(os.path.join(dd, d + "*.json")):
                    try: r0 = json.load(open(f, encoding="utf-8"))
                    except Exception: continue
                    # بوقت رصد كل نفاد (dayxt)، لا بوقت حفظ السجل: كان كل تشغيل يعيد حفظ النفاد المحمول بوقته هو،
                    # فيعبر نفاد ما قبل التجدد إلى اليوم الجديد ويتوارثه كل تشغيل فيحجب الحصة يومًا كاملًا (٢٠ ديسمبر: نجاحان فقط).
                    # والسجلات القديمة بلا dayxt لا يُحمل منها شيء.
                    for m0, gt in (r0.get("dayxt") or {}).items():
                        for g0, t0 in (gt or {}).items():
                            if float(t0 or 0) >= lr: dayx.setdefault(m0, set()).add(g0)
        except Exception:
            pass

    def _mk(req):
        """(النموذج، وسم المشروع، معروف؟) لطلب generateContent."""
        try:
            u = req.full_url if hasattr(req, "full_url") else str(req)
            if "generativelanguage.googleapis.com" not in u or ":generateContent" not in u: return None, None, False
            kk = ""
            if hasattr(req, "headers"): kk = req.headers.get("X-goog-api-key") or req.headers.get("x-goog-api-key") or ""
            if not kk and "key=" in u: kk = u.split("key=")[-1].split("&")[0]
            m = u.split("/models/")[-1].split(":")[0]
            if kk in PG: return m, PG[kk], True
            return m, "k" + _h.sha1(kk.encode()).hexdigest()[:8], False
        except Exception:
            return None, None, False

    def _dayblocked(m, g, known):
        ex = dayx.get(m)
        if not ex: return False
        if g in ex: return True
        return (not known) and DAYN > 0 and sum(1 for x in ex if x.startswith("k")) >= DAYN

    def _bk(req):
        try:
            u = req.full_url if hasattr(req, "full_url") else str(req)
            if "generativelanguage.googleapis.com" not in u or ":generateContent" not in u: return None
            m = u.split("/models/")[-1].split(":")[0]
            kk = ""
            if hasattr(req, "headers"): kk = req.headers.get("X-goog-api-key") or req.headers.get("x-goog-api-key") or ""
            if not kk and "key=" in u: kk = u.split("key=")[-1].split("&")[0]
            return m + "|" + _h.sha1(kk.encode()).hexdigest()[:8]
        except Exception:
            return None

    def _bk_any(req):  # قاطع التشغيلة يعمل أيضًا في ocr-pdf (التحويل الضوئي) المستثنى من قاطع النموذج|المفتاح
        try:
            u = req.full_url if hasattr(req, "full_url") else str(req)
            return "g" if "generativelanguage.googleapis.com" in u and ":generateContent" in u else None
        except Exception:
            return None

    def _reqkey(req):
        try:
            kk = req.headers.get("X-goog-api-key") or req.headers.get("x-goog-api-key") or "" if hasattr(req, "headers") else ""
            u = req.full_url if hasattr(req, "full_url") else str(req)
            if not kk and "key=" in u: kk = u.split("key=")[-1].split("&")[0]
            return kk
        except Exception:
            return ""

    PC = paid_cfg(); PAIDV = paid_values()
    paid = {"run": 0.0, "n": 0, "prior_month": 0.0, "today_saved": 0.0}
    if PAIDV:
        try:
            import glob as _g2
            dd = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "usage")
            today = time.strftime("%Y%m%d", time.gmtime()); mon = today[:6]
            for f in _g2.glob(os.path.join(dd, mon + "*.json")):
                try: v = float((json.load(open(f, encoding="utf-8")) or {}).get("paid_usd") or 0)
                except Exception: continue
                if os.path.basename(f).startswith(today): paid["today_saved"] += v
                else: paid["prior_month"] += v
        except Exception:
            pass

    def paid_spent():
        return paid["today_saved"] + paid["run"]

    def paid_cap_today():
        import calendar
        t = time.gmtime(); left = calendar.monthrange(t.tm_year, t.tm_mon)[1] - t.tm_mday + 1
        rem = max(0.0, float(PC.get("monthly_usd", 10)) - paid["prior_month"])
        return rem / max(1, left)

    def paid_add(model, u):
        pr = PC.get("price_per_m") or {}
        row = next((pr[k] for k in sorted(pr, key=len, reverse=True) if k in model), pr.get("default") or [1.0, 6.0])
        i = float(u.get("promptTokenCount") or 0); o = float(u.get("candidatesTokenCount") or 0) + float(u.get("thoughtsTokenCount") or 0)
        if not u: i, o = 20000.0, 4000.0  # لم يُقرأ الاستهلاك: تقدير متحفظ مرتفع
        paid["run"] += (i * row[0] + o * row[1]) / 1e6; paid["n"] += 1

    # ---- الحصة الأدق للمهام الدقيقة (ق-٢٨): طلب النموذج الكامل من مهمة غير مدرجة في precise.workflows يُحوَّل إلى flash-lite ----
    try:
        import json as _jj
        PRE = (_jj.load(open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "gemini-budget.json"), encoding="utf-8")).get("precise") or {})
    except Exception:
        PRE = {}
    _wfm = _re.search(r"workflows/([^@/]+\.ya?ml)", os.environ.get("GITHUB_WORKFLOW_REF", ""))
    _WF = _wfm.group(1) if _wfm else ""
    _FULL = _re.compile(PRE.get("full_re") or r"^$")
    PRECISE_WF = (not _WF) or _WF in (PRE.get("workflows") or []) or os.environ.get("GEMINI_PRECISE_ALL") == "1"

    def _downgrade(req):
        if not PRE or PRECISE_WF or os.environ.get("GEMINI_PRECISE") == "1": return
        try:
            u = req.full_url
            if "generativelanguage.googleapis.com" not in u or ":generateContent" not in u: return
            m = u.split("/models/")[-1].split(":")[0]
            if _FULL.search(m):
                req.full_url = u.replace("/models/%s:" % m, "/models/%s:" % PRE.get("lite", "gemini-flash-lite-latest"), 1)
                _count(req, "downgraded")
        except Exception:
            pass

    def wrapped(req, *a, **kw):
        _downgrade(req)
        # النفاد اليومي المعروف أولًا: لا يمر بالميزانية ولا الشبكة
        dm, dk, dknown = _mk(req)
        if dm and _dayblocked(dm, dk, dknown):
            _count(req, "skipped_day")
            raise urllib.error.HTTPError(getattr(req, "full_url", ""), 429, "model day quota exhausted", {}, io.BytesIO(('{"error":{"code":429,"status":"RESOURCE_EXHAUSTED","message":"local: %s quota exhausted PerDay for project %s (shared project quota)"}}' % (dm, dk)).encode()))
        # المدفوع احتياطًا (ق-٢٧): نموذج غير مأذون أو بلوغ سقف اليوم ← رفض محلي «يومي» فتنتقل الأداة كما تنتقل عند نفاد المجاني
        pkey = _reqkey(req) if PAIDV else ""
        if pkey in PAIDV and dm:
            why = None
            if not _re.search(PC.get("models_allow", r"flash"), dm) or _re.search(PC.get("models_deny", r"pro|tts|image|live|veo|imagen"), dm):
                why = "paid project: model %s not allowed" % dm
            elif paid_spent() >= paid_cap_today():
                why = "paid project daily budget reached (%.3f of %.3f USD)" % (paid_spent(), paid_cap_today())
            if why:
                _count(req, "paid_blocked")
                raise urllib.error.HTTPError(getattr(req, "full_url", ""), 429, "paid budget", {}, io.BytesIO(('{"error":{"code":429,"status":"RESOURCE_EXHAUSTED","message":"local: %s; quota exceeded PerDay"}}' % why).encode()))
        # ميزانية Gemini المركزية (72210152): حظر/قاطع طوارئ/حصة لكل مهمة قبل أي طلب generateContent؛ المنع 403 فتنهي المحوّلات جولتها سريعًا
        gb = None
        try:
            u_ = req.full_url if hasattr(req, "full_url") else str(req)
            if "generativelanguage.googleapis.com" in u_ and (":generateContent" in u_ or ":predict" in u_) and os.environ.get("GBUDGET", "1") != "0":
                import gbudget
                try: gb = gbudget.gate()
                except gbudget.Blocked as be:
                    _count(req, "budget_blocked")
                    raise urllib.error.HTTPError(u_, 403, "gemini budget", {}, io.BytesIO(('{"error":{"code":403,"status":"PERMISSION_DENIED","message":"gemini budget: %s"}}' % be).encode()))
        except urllib.error.HTTPError: raise
        except Exception: gb = None
        bk = _bk(req) if on else None
        rb = bk or _bk_any(req)
        if rb and time.time() < trip[0]:
            _count(req, "skipped429")
            raise urllib.error.HTTPError(getattr(req, "full_url", ""), 429, "run circuit open", {}, io.BytesIO(b'{"error":{"code":429,"status":"RESOURCE_EXHAUSTED","message":"run circuit open"}}'))
        if bk:
            st = brk.get(bk)
            if st and st[0] >= 2 and time.time() < st[1]:
                _count(req, "skipped429")
                raise urllib.error.HTTPError(getattr(req, "full_url", ""), 429, "circuit open", {}, io.BytesIO(b'{"error":{"code":429,"status":"RESOURCE_EXHAUSTED","message":"circuit open"}}'))
        # يُسجَّل الطلب في ميزانية اليوم بعد القواطع المحلية فقط: الطلب المحجوب محليًا بلا شبكة (skipped429)
        # لا يستهلك عدّاد المهمة اليومي؛ الشبكي المرفوض (429 حقيقي) يستهلك كما كانت السياسة (إصلاح تسريب 9 ديسمبر:
        # تشغيلة قبل تجدد الحصة حرقت ~30 من عدّاد sharh على طلبات لم تغادر الجهاز فتوقف الشرح يومًا كاملًا)
        if gb:
            try: gbudget.record(gb)
            except Exception: pass
        try:
            r = orig(req, *a, **kw)
            if bk: brk.pop(bk, None)
            if rb: win.append(0)
        except urllib.error.HTTPError as e:
            dayq = False
            if dm and e.code == 429:  # الجسم يُقرأ مرة: يُفحص ثم يُعاد في خطأ جديد مطابق فتقرؤه الأداة كما كان
                try: body = e.read()
                except Exception: body = b""
                _bt = body.decode("utf-8", "ignore")
                # «limit: 0»: النموذج بلا حصة مجانية أصلًا في هذا المشروع (مثل pro في الطبقة المجانية، قياس ١٣ ديسمبر: ١٦٠ رفضًا شبكيًّا
                # في تشغيلتين)؛ ويُذكر معه PerMinute فكان الشرط الأول يفوته. فيُعد منفدًا لليوم كالنفاد اليومي.
                if (_DAYRE.search(_bt) and not _re.search(r"PerMinute", _bt)) or _re.search(r"limit:\s*0\b", _bt):
                    dayx.setdefault(dm, set()).add(dk); dayq = True
                    dayxt.setdefault(dm, {}).setdefault(dk, time.time())
                e2 = urllib.error.HTTPError(e.url if hasattr(e, "url") else getattr(req, "full_url", ""), e.code, e.msg, e.hdrs, io.BytesIO(body))
            else:
                e2 = e
            if rb:
                # النفاد اليومي لنموذج بعينه (عولج بالحجب المحلي dayx) لا يُحسب في قاطع التشغيلة: كان رفض pro المتكرر يملأ النافذة
                # فيوقف التشغيلة كلها ١٥ دقيقة ويحجب نماذج flash العاملة (٢٤٨٥ طلبًا محجوبًا في ١٣ ديسمبر بلا سبب حقيقي)
                win.append(1 if e.code in (429, 503) and not dayq else 0)
                if len(win) >= 20 and 100.0 * sum(win) / len(win) >= RP and os.environ.get("BREAKER_RUN", "1") != "0": trip[0] = time.time() + RM; win.clear()
            if bk:
                if e.code == 429:
                    c = (brk.get(bk) or [0, 0])[0] + 1; brk[bk] = [c, time.time() + COOL]
                else: brk.pop(bk, None)
            _count(req, e.code)
            if e2 is e: raise
            raise e2
        except Exception:
            _count(req, "err"); raise
        _count(req, getattr(r, "status", 200))
        if pkey in PAIDV and dm:
            try:
                raw = r.read(); u = (json.loads(raw.decode("utf-8", "ignore")) or {}).get("usageMetadata") or {}
                paid_add(dm, u); r = _Resp(raw, r)
            except Exception:
                paid_add(dm, {}); 
        return r
    urllib.request.urlopen = wrapped

    def _dump():
        if not stats: return
        try:
            wf = os.environ.get("GITHUB_WORKFLOW", "local")
            tot = sum(stats.values()); ok = sum(v for k, v in stats.items() if k.endswith("|200"))
            rec = {"workflow": wf, "run": os.environ.get("GITHUB_RUN_ID", ""), "at": time.strftime("%Y-%m-%dT%H:%MZ", time.gmtime()),
                   "total": tot, "ok": ok, "by_model_status": stats, "by_key": kstats,
                   "dts": time.time(), "dayx": {m: sorted(g) for m, g in dayx.items()}, "dayxt": dayxt}
            if paid["n"]: rec["paid_usd"] = round(paid["run"], 5); rec["paid_n"] = paid["n"]
            try:
                import gbudget as _g; rec["task"] = _g.task_of()
            except Exception: pass
            print("USAGE " + json.dumps(rec, ensure_ascii=False))
            d = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "usage")
            os.makedirs(d, exist_ok=True)
            # اسم فريد لكل جهاز: أجهزة المصفوفة المتوازية (٢٤ جهاز مراجعة في ocr.yml) كانت تكتب الملف نفسه فيتعارض الحفظ (add/add) في كل جولة (٢٨ نوفمبر)
            tag = "".join(c if c.isalnum() else "_" for c in (os.environ.get("OCR_ONLY") or os.environ.get("GITHUB_JOB") or ""))[-24:]
            fn = "%s-%s-%s%s-%d.json" % (time.strftime("%Y%m%d", time.gmtime()), "".join(c if c.isalnum() else "_" for c in wf)[:30], rec["run"] or "x", ("-" + tag) if tag else "", os.getpid())
            json.dump(rec, open(os.path.join(d, fn), "w", encoding="utf-8"), ensure_ascii=False)
        except Exception:
            pass
    atexit.register(_dump)


if os.environ.get("USAGE_LOG", "1") != "0":
    _install_usage_counter()
