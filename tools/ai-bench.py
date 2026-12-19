#!/usr/bin/env python3
"""قياس محركات الذكاء الاصطناعي المجانية مقابل مرجع Gemini على مهام المكتبة الحقيقية.

ضابط القبول (قرار المالك 2026-12): لا يُربط بديل بأي مهمة قبل قياسه مقابل Gemini عليها؛
الترقية إلى سلاسل aigw مشروطة بمساواة Gemini flash أو التفوق عليه في نتائج هذا القياس.

المهام:
  tashkeel  إعادة تشكيل نصوص منشورة وراجعها البشر (data/tashkeel وdata/hadith) بعد تجريدها؛
            المقياس: اتفاق علامات التشكيل مع المنشور حرفًا حرفًا (aigw.units بعد aigw.graft).
  ocrfix    تصحيح نص أُفسد آليًّا بأخطاء OCR نمطية (همزات، ة/ه، ى/ي)؛ المقياس: نسبة الاسترجاع.
  summary   تلخيص صفحات كتب؛ المقياس: متوسط درجة 1-5 من محكمين اثنين من عائلتين مختلفتين.

لا ينشر ولا يغيّر بيانات المكتبة ولا يكتب شيئًا تحت data/ (مسارات data/ تُطلق النشر).
الناتج المتفق عليه مع البوابة: tools/aigw-state/ai-bench.json بالصيغة
  {"المهمة": [["المزوّد","النموذج",درجة], ...]}  (درجة من 0 إلى 1 نسبةً إلى مرجع Gemini؛ القبول ≥ 0.8)
العينة ثابتة: البذرة SEED نفسها تختار العناصر نفسها من بيانات المستودع المُنسَّخة.

الاستعمال: python3 tools/ai-bench.py [--task all|tashkeel|ocrfix|summary] [--n 8] [--engines groq/openai/gpt-oss-120b,...]
مفاتيح البيئة: GROQ_API_KEY، CLOUDFLARE_AI_TOKEN + CLOUDFLARE_ACCOUNT_ID، OPENROUTER_API_KEY، GEMINI_API_KEY..GEMINI_API_KEY_40.
"""
import argparse, difflib, glob, json, os, random, re, sys, time, urllib.error, zlib

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import aigw

SEED = 20261202
BUDGET_MIN = int(os.environ.get("BENCH_MINUTES", "25"))
T0 = time.time()

# المرشحون الخمسة + مرجعا Gemini (قرار المالك: القياس مقابل Gemini قبل أي ربط)
ENGINES = [
    ("gemini", "gemini-flash-latest"),        # مرجع الإنتاج
    ("gemini", "gemini-flash-lite-latest"),   # مرجع الحصة الواسعة
    ("groq", "openai/gpt-oss-120b"),
    ("cf", "@cf/qwen/qwen3.8-27b"),
    ("or", "nvidia/nemotron-3-ultra-550b-a55b:free"),
    # ق-٣٢ (١٩ ديسمبر ٢٠٢٦): مفتاحا المدير الجديدان، بالنماذج التي نجحت في فحص المفاتيح (data/qa/free-keys.json)
    ("nv", "nvidia/nemotron-3-ultra-550b-a55b"),   # NVIDIA: بلا حد يومي بعد توثيق الهاتف (٤٠ طلبًا في الدقيقة)
    ("co", "command-a-plus-05-2026"),             # Cohere: مفتاح تجريبي نحو ١٠٠٠ طلب شهريًّا
]
# محكما التلخيص من عائلتين مختلفتين (بعيدًا عن Gemini حفاظًا على حصته اليومية)
JUDGES = [("groq", "openai/gpt-oss-120b"), ("cf", "@cf/meta/llama-3.3-70b-instruct-fp8-fast")]
JUDGE_ALT = ("cf", "@cf/google/gemma-4-26b-a4b-it")

# مرجع Gemini يسحب من المفاتيح المحجوزة لخدمات الكتب وحدها (آخر STUDY_KEYS مفتاحًا، ١٥-٢٠ بالإعداد الافتراضي)، لا من مجموعة
# التعرف الضوئي والتشكيل (role="bulk" = ٣-١١) ولا من محجوزات الوكيل التقني (١-٢) ولا جوامع الكلم (١٢-١٤): قاعدة ألا يمسّ القياس مفاتيح OCR.
# الاختيار هنا، لا في سير العمل (الذي يمرّر المفاتيح العشرين). إن تعذّر gkeys أو لم يوجد حجز لا نسحب شيئًا (المهمة تسقط بدل أن تمسّ OCR).
try:
    import gkeys as _g
    _all = [v for _, v in _g._all()]
    _ks = _all[_g._dev_n(len(_all)):]
    _r = _g._reserved_n(len(_ks))
    _POOL = _g.Pool(_ks[-_r:]) if _r else None
except Exception:
    _POOL = None
_gx = set()  # مفاتيح Gemini المستنفدة في هذا التشغيل


_seen = set()


def _diag(p, m, e):
    """يطبع أول خطأ HTTP لكل محرك (رمز + مقتطف من الرد، بلا مفاتيح) ليتميّز سبب الفشل في السجل."""
    if (p, m) in _seen: return
    _seen.add((p, m))
    try: body = e.read().decode("utf-8", "replace")[:300].replace("\n", " ")
    except Exception: body = ""
    print("   !! %s/%s HTTP %s %s" % (p, m, getattr(e, "code", "?"), body), flush=True)


class QuotaStop(Exception):
    """المحرك استنفد حصته في هذه الجولة: يُنهى اختباره بلا إعادة ضغط (وكيل القدرات)."""


_dead = set()  # محركات نفدت حصتها في هذا التشغيل


def chat(p, m, system, user, max_tokens=1400):
    """نداء واحد لمحاولة واحدة؛ لـ Gemini يدوّر المفاتيح عند 429 حتى نفادها، ونفاد الحصة يُنهي المحرك لهذه الجولة."""
    if time.time() - T0 > BUDGET_MIN * 60: raise TimeoutError("bench budget")
    if (p, m) in _dead: raise QuotaStop(p + "/" + m)
    if p != "gemini":
        try:
            return aigw._chat(p, m, system, user, max_tokens)
        except urllib.error.HTTPError as e:
            _diag(p, m, e)
            if e.code == 429: _dead.add((p, m)); raise QuotaStop(p + "/" + m)
            raise
    if _POOL is None or not _POOL.ks: raise KeyError("no gemini key")
    last = None
    _order = []
    for _ in range(3):  # كل المفاتيح في التهدئة (بعد 503 «ضغط مؤقت» مثلًا): انتظار أقربها بدل KeyError كاذب أسقط مرجع Gemini كله (قياس ١٣ ديسمبر)
        _order = [i for i in _POOL.order(_gx) if _POOL.ready(i)]
        if _order or not [i for i in range(len(_POOL.ks)) if i not in _gx]: break
        time.sleep(min(60.0, _POOL.wait(_gx) + 0.5))
    for i in _order:  # order يعيد فهارس المفاتيح لا المفاتيح نفسها
        k = _POOL.ks[i]
        if not _POOL.ready(i): continue
        os.environ["GEMINI_API_KEY"] = k
        _POOL.pace(i)
        try:
            return aigw._chat(p, m, system, user, max_tokens)
        except urllib.error.HTTPError as e:
            _diag(p, m, e)
            last = e
            if e.code == 429:
                _gx.add(i); _POOL.cool(i, 45); continue
            if e.code in (500, 502, 503, 504): _POOL.cool(i, 15); continue  # ضغط مؤقت على النموذج: المفتاح التالي
            _POOL.cool(i, 15); raise
    if last is not None and last.code == 429: _dead.add((p, m)); raise QuotaStop(p + "/" + m)
    raise last if last else KeyError("no gemini key")


# ---------- العينة الثابتة ----------

def gold_pages():
    """(معرف، نص منشور مشكول) من صفحات data/tashkeel وأحاديث data/hadith المنشورة."""
    out = []
    for f in sorted(glob.glob("data/tashkeel/*/*.json")):
        book = f.split("/")[-2]
        try: d = json.load(open(f))
        except ValueError: continue
        for pg, v in d.items():
            t = (v.get("t") or "").strip()
            if len(t) >= 120: out.append(("%s/%s" % (book, pg), t))
    for f in sorted(glob.glob("data/hadith/*.json")):
        coll = f.split("/")[-1][:-5]
        if coll in ("index",) or coll.startswith(("jawami-", "k")): continue
        try: d = json.load(open(f))
        except ValueError: continue
        if not isinstance(d, dict): continue
        for hid, v in d.items():
            if not isinstance(v, dict): continue
            t = (v.get("full") or v.get("m") or "").strip()
            if len(t) >= 120: out.append((hid, t))
    return out


def sample(task, n):
    pages = gold_pages()
    rnd = random.Random(SEED + zlib.crc32(task.encode()) % 1000)  # crc32 لا hash(): hash يتغير بين التشغيلات فتتبدل العينة
    idx = list(range(len(pages))); rnd.shuffle(idx)
    return [pages[i] for i in idx[:n]]


# ---------- المهام ----------

_CONF = [("أ", "ا"), ("إ", "ا"), ("آ", "ا"), ("ة", "ه"), ("ى", "ي"), ("ؤ", "و"), ("ئ", "ي")]

def corrupt(t, rnd, p=0.35):
    out = []
    for ch in t:
        hit = False
        for a, b in _CONF:
            if ch == a and rnd.random() < p: out.append(b); hit = True; break
        out.append(ch) if not hit else None
    return "".join(out)


SYS_OCR = "أنت مدقق نصوص عربية. النص التالي خرج من تعرف ضوئي (OCR) فاختلطت فيه الهمزات والتاء المربوطة بالهاء والألف المقصورة بالياء. أعد النص نفسه مصححًا دون أي شرح أو زيادة."
SYS_SUM = "أنت ملخص علمي. لخّص النص التالي في فقرة واحدة لا تتجاوز ٦٠ كلمة، بأمانة لمعناه ودون إضافة من عندك."
SYS_JUDGE = "أنت محكم لغوي. قيّم جودة التلخيص التالي للنص الأصلي من 1 إلى 5 (الأمانة للمعنى، الإيجاز، سلامة اللغة). أجب بصيغة JSON فقط: {\"score\": N, \"why\": \"سبب موجز\"}."


def _why(e):
    """429 = حصة مستنفدة (انقطاع لا ضعف جودة): تُسجَّل «quota» وتُستثنى من الدرجة، فلا يُحكم على نموذج من انقطاع حصته."""
    if isinstance(e, QuotaStop) or (isinstance(e, urllib.error.HTTPError) and e.code == 429): return "quota"
    if isinstance(e, TimeoutError): return "budget"
    if isinstance(e, urllib.error.HTTPError): return "http%d" % e.code  # يُظهر رمز الخطأ الحقيقي (400 نموذج/معامل، 404...) لا الاسم العام
    return type(e).__name__


def run_tashkeel(eng, items):
    p, m = eng; rows = []
    for gid, gold in items:
        base = aigw.strip(gold)[:900]
        gp, seen = [], 0  # خذ من المنشور مقدار حروف النص المجرد نفسه
        for ch in gold:
            gp.append(ch)
            if not aigw._isM(ch): seen += 1
            if seen >= len(base): break
        goldp = "".join(gp)
        t0 = time.time()
        try:
            out = chat(p, m, aigw.SYS, base)
            g = aigw.graft(base, out) if out else None
            if g is None:
                rows.append({"id": gid, "ok": 0, "why": "letters-changed" if out else "empty"}); continue
            gu, ou = aigw.units(goldp), aigw.units(g)
            n = min(len(gu), len(ou)); same = sum(1 for i in range(n) if gu[i] == ou[i])
            rows.append({"id": gid, "ok": 1, "score": same / n if n else 0, "ms": int((time.time() - t0) * 1000)})
        except Exception as e:
            rows.append({"id": gid, "ok": 0, "why": _why(e)})
    return rows


def run_ocrfix(eng, items):
    p, m = eng; rows = []
    rnd = random.Random(SEED)
    for gid, gold in items:
        base = aigw.strip(gold)[:900]
        bad = corrupt(base, rnd)
        t0 = time.time()
        try:
            out = chat(p, m, SYS_OCR, bad)
            if not out:
                rows.append({"id": gid, "ok": 0, "why": "empty"}); continue
            score = difflib.SequenceMatcher(None, base, out.strip()).ratio()
            rows.append({"id": gid, "ok": 1, "score": score, "ms": int((time.time() - t0) * 1000)})
        except Exception as e:
            rows.append({"id": gid, "ok": 0, "why": _why(e)})
    return rows


def run_summary(eng, items):
    p, m = eng; rows = []
    for gid, gold in items:
        src = gold[:1500]
        t0 = time.time()
        try:
            out = chat(p, m, SYS_SUM, src)
            if not out:
                rows.append({"id": gid, "ok": 0, "why": "empty"}); continue
            scores = []
            for j in JUDGES:
                if j == eng: j = JUDGE_ALT
                try:
                    jd = chat(j[0], j[1], SYS_JUDGE, "النص الأصلي:\n%s\n\nالتلخيص:\n%s" % (src, out), max_tokens=200)
                    import re as _re
                    mm = _re.search(r"\{[^{}]*\}", jd or "", _re.S)
                    scores.append(max(1, min(5, int(json.loads(mm.group(0))["score"]))))
                except Exception: pass
            if not scores:
                rows.append({"id": gid, "ok": 0, "why": "no-judge"}); continue
            rows.append({"id": gid, "ok": 1, "score": sum(scores) / len(scores), "ms": int((time.time() - t0) * 1000)})
        except Exception as e:
            rows.append({"id": gid, "ok": 0, "why": _why(e)})
    return rows


# ---------- المهام التقنية (لا نصية للقارئ): كل عنصر له حقيقة معروفة بالبناء، فلا يلزم حكم نموذج ----------

def _books_by_topic(k=6, per=2):
    """(نص صفحة، معرّف الموضوع) لأكثر k مواضيع كتبًا، per صفحات لكل موضوع، بذرة ثابتة."""
    try:
        cat = json.load(open("data/catalog.json", encoding="utf-8"))
    except Exception:
        return [], {}
    tn = {t["id"]: t["name"] for t in cat.get("topics", []) if t.get("for") == "books"}
    cnt = {}
    for b in cat.get("books", []):
        if b.get("topicId") in tn and not b.get("img"): cnt.setdefault(b["topicId"], []).append(b["id"])
    top = sorted(cnt, key=lambda t: (-len(cnt[t]), t))[:k]
    rnd = random.Random(SEED + 7); out = []
    for t in top:
        ids = sorted(cnt[t]); rnd.shuffle(ids); got = 0
        for bid in ids:
            try: pages = json.load(open("data/books/%s.json" % bid, encoding="utf-8")).get("pages") or []
            except Exception: continue
            cand = [x for x in pages if isinstance(x, str) and 300 <= len(x) <= 1500]
            if cand:
                out.append((cand[rnd.randrange(len(cand))], t)); got += 1
            if got >= per: break
    return out, {t: tn[t] for t in top}


def run_classify(eng, items):
    """جرد وتصنيف المحتوى الخام إلى موضوع من قائمة ثابتة؛ الدرجة = دقة التصنيف مقابل موضوع الكتاب في الفهرس."""
    p, m = eng; rows = []
    data, names = _books_by_topic()
    opts = "\n".join("%d) %s" % (i + 1, n) for i, n in enumerate(names.values()))
    ids = list(names)
    for i, (txt, tid) in enumerate(data[:max(len(items), 6)]):
        t0 = time.time()
        try:
            out = chat(p, m, "صنّف النص إلى موضوع واحد من القائمة. أجب برقم الموضوع وحده بلا أي شرح.\n" + opts, txt, max_tokens=40)
            mm = re.search(r"\d+", out or "")
            if not mm: rows.append({"id": "cl%d" % i, "ok": 0, "why": "no-number"}); continue
            k = int(mm.group(0)) - 1
            rows.append({"id": "cl%d" % i, "ok": 1, "score": 1.0 if 0 <= k < len(ids) and ids[k] == tid else 0.0, "ms": int((time.time() - t0) * 1000)})
        except Exception as e:
            rows.append({"id": "cl%d" % i, "ok": 0, "why": _why(e)})
    return rows


def run_audit(eng, items):
    """تدقيق داخلي: نص مشكول ونسخة منه، نصفها بحرف أصلي مغيَّر؛ يُجاب SAME أو DIFF. الدرجة = دقة الحكم."""
    p, m = eng; rows = []
    rnd = random.Random(SEED + 11)
    for i, (gid, gold) in enumerate(items):
        base = gold[:500]; other = base; changed = i % 2 == 1
        if changed:
            pos = [k for k, ch in enumerate(base) if ch in "اتبنيمرسل"]
            k = pos[rnd.randrange(len(pos))]; other = base[:k] + ("ث" if base[k] != "ث" else "ت") + base[k + 1:]
        t0 = time.time()
        try:
            out = chat(p, m, "قارن النصين الحرفين (الحركات لا تُعدّ فرقًا). إن اختلف أي حرف أصلي فأجب DIFF وإلا SAME. كلمة واحدة فقط.", "النص الأول:\n%s\n\nالنص الثاني:\n%s" % (base, other), max_tokens=20)
            w = (out or "").upper()
            if "DIFF" not in w and "SAME" not in w: rows.append({"id": gid, "ok": 0, "why": "bad-format"}); continue
            rows.append({"id": gid, "ok": 1, "score": 1.0 if (("DIFF" in w) == changed) else 0.0, "ms": int((time.time() - t0) * 1000)})
        except Exception as e:
            rows.append({"id": gid, "ok": 0, "why": _why(e)})
    return rows


def run_check(eng, items):
    """فحص آلي بمخرج مقيّد: سجل JSON من الفهرس سليم أو معطوب (حقل مفقود أو نوع خاطئ)؛ VALID/INVALID."""
    p, m = eng; rows = []
    try: books = json.load(open("data/catalog.json", encoding="utf-8")).get("books", [])
    except Exception: books = []
    rnd = random.Random(SEED + 13); recs = [b for b in books if b.get("title") and b.get("id")]; rnd.shuffle(recs)
    for i, b in enumerate(recs[:max(len(items), 8)]):
        r = {k: b[k] for k in ("id", "title", "type", "col", "topicId", "added") if k in b}; bad = i % 2 == 1
        if bad:
            c = rnd.choice(["drop", "type"])
            if c == "drop": r.pop("title", None)
            else: r["added"] = 12345
        t0 = time.time()
        try:
            out = chat(p, m, "المخطط: id وtitle نصّان غير فارغين، وadded نص بصيغة YYYY-MM-DD. هل السجل يطابق المخطط؟ أجب VALID أو INVALID فقط.", json.dumps(r, ensure_ascii=False), max_tokens=20)
            w = (out or "").upper()
            if "VALID" not in w: rows.append({"id": "ck%d" % i, "ok": 0, "why": "bad-format"}); continue
            pred_bad = "INVALID" in w
            rows.append({"id": "ck%d" % i, "ok": 1, "score": 1.0 if pred_bad == bad else 0.0, "ms": int((time.time() - t0) * 1000)})
        except Exception as e:
            rows.append({"id": "ck%d" % i, "ok": 0, "why": _why(e)})
    return rows


def run_index(eng, items):
    """فهرسة تقنية: استخراج كل الأرقام (معرّفات) من نص إلى قائمة JSON؛ الدرجة = F1 مقابل ما يستخرجه التعبير النمطي."""
    p, m = eng; rows = []
    for gid, gold in items:
        txt = aigw.strip(gold)[:700]
        txt = txt[:300] + " (رواه البخاري برقم ٣٤١٢ وفي الباب ١٢٠ و٧) " + txt[300:]
        truth = set(re.findall(r"[0-9٠-٩]+", txt))
        t0 = time.time()
        try:
            out = chat(p, m, "استخرج كل الأرقام الواردة في النص كما هي. أجب بمصفوفة JSON من النصوص فقط بلا شرح.", txt, max_tokens=200)
            mm = re.search(r"\[.*?\]", out or "", re.S)
            got = set(str(x) for x in json.loads(mm.group(0))) if mm else None
            if got is None: rows.append({"id": gid, "ok": 0, "why": "bad-json"}); continue
            tp = len(got & truth); pr = tp / len(got) if got else 0; rc = tp / len(truth) if truth else 1
            rows.append({"id": gid, "ok": 1, "score": (2 * pr * rc / (pr + rc)) if pr + rc else 0.0, "ms": int((time.time() - t0) * 1000)})
        except Exception as e:
            rows.append({"id": gid, "ok": 0, "why": _why(e)})
    return rows


def run_testdata(eng, items):
    """توليد بيانات اختبار: ٥ أزواج (نص سليم، نص بأخطاء OCR) بصيغة JSON صالحة وبشروط ثابتة. الدرجة = نسبة الشروط المحققة."""
    p, m = eng; rows = []
    for i in range(max(2, len(items) // 2)):
        t0 = time.time()
        try:
            out = chat(p, m, "ولّد ٥ جمل عربية قصيرة مختلفة (٦-١٢ كلمة) عن موضوع متنوع، وأمامها نسخة فسدت بخطأ تعرف ضوئي واحد على الأقل (همزة أو ة/ه أو ى/ي). أجب بمصفوفة JSON من كائنات {\"ok\":..,\"bad\":..} فقط بلا شرح. المحاولة %d." % (i + 1), "ابدأ", max_tokens=700)
            mm = re.search(r"\[.*\]", out or "", re.S); arr = json.loads(mm.group(0)) if mm else None
            if not isinstance(arr, list): rows.append({"id": "td%d" % i, "ok": 0, "why": "bad-json"}); continue
            good = 0
            for x in arr[:5]:
                if isinstance(x, dict) and isinstance(x.get("ok"), str) and isinstance(x.get("bad"), str) and x["ok"] != x["bad"] and 6 <= len(x["ok"].split()) <= 12: good += 1
            rows.append({"id": "td%d" % i, "ok": 1, "score": min(good, 5) / 5 * (1.0 if len(arr) == 5 else 0.6), "ms": int((time.time() - t0) * 1000)})
        except Exception as e:
            rows.append({"id": "td%d" % i, "ok": 0, "why": _why(e)})
    return rows


TASKS = {"tashkeel": run_tashkeel, "ocrfix": run_ocrfix, "summary": run_summary, "classify": run_classify, "audit": run_audit, "check": run_check, "index": run_index, "testdata": run_testdata}


def rel_score(task, per_engine):
    """درجة كل محرك نسبة إلى مرجع Gemini (gemini-flash-latest) على المهمة، مقصوصة عند 1."""
    base = per_engine.get("gemini/gemini-flash-latest", {}).get("agg", {}).get("score")
    if not base: return None  # لا قياس نسبيًّا بلا مرجع: لا تُكتب المهمة ولا يُعتمد أحد هذه الجولة
    out = []
    for key, d in per_engine.items():
        g = d.get("agg", {}).get("score")
        if g is None: continue
        p, m = key.split("/", 1)
        out.append([p, m, 1.0 if key == "gemini/gemini-flash-latest" else round(min(1.0, g / base), 4)])
    return out


def agg(rows):
    ok = [r for r in rows if r.get("ok")]
    q = [r for r in rows if r.get("why") in ("quota", "budget")]  # غير مقيس: حصة مستنفدة أو انتهت ميزانية التشغيل
    real = [r for r in rows if not r.get("ok") and r.get("why") not in ("quota", "budget")]  # فشل جودة حقيقي
    ms = sorted(r["ms"] for r in ok if "ms" in r)
    meas = len(ok) + len(real)
    unmeasured = len(q) * 2 > len(rows) or meas == 0  # أغلب العناصر انقطعت: لا حكم
    return {"n": len(rows), "ok": len(ok), "fail": len(real), "untested": len(q), "unmeasured": unmeasured,
            "score": (round(sum(r["score"] for r in ok) / meas, 4) if meas and not unmeasured else None),
            "p50_ms": ms[len(ms) // 2] if ms else None}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--task", default="all")
    ap.add_argument("--n", type=int, default=8)
    ap.add_argument("--engines", default="")
    a = ap.parse_args()
    engines = ENGINES
    if a.engines.strip():
        engines = [tuple(x.split(":", 1)) for x in a.engines.split(",")]
    tasks = list(TASKS) if a.task == "all" else [a.task]
    res = {"seed": SEED, "at": time.strftime("%Y-%m-%d"), "engines": {}}
    for eng in engines:
        key = "%s/%s" % eng
        res["engines"][key] = {}
        for t in tasks:
            if time.time() - T0 > BUDGET_MIN * 60: break
            print(">> %s | %s" % (key, t), flush=True)
            run = TASKS[t](eng, sample(t, a.n))
            res["engines"][key][t] = {"rows": run, "agg": None}
            res["engines"][key][t]["agg"] = agg(run)
            print("   ", json.dumps(res["engines"][key][t]["agg"], ensure_ascii=False), flush=True)
    os.makedirs("tools/aigw-state", exist_ok=True)
    day = res["at"]
    jp = "tools/aigw-state/ai-bench-full-%s.json" % day
    json.dump(res, open(jp, "w"), ensure_ascii=False, indent=1)
    gate = {}  # الصيغة المتفق عليها مع البوابة: {"المهمة": [["المزوّد","النموذج",درجة], ...]}
    for t in tasks:
        per = {k: v.get(t, {}) for k, v in res["engines"].items() if t in v}
        rel = rel_score(t, per)
        if rel: gate[t] = rel
    gp = "tools/aigw-state/ai-bench.json"
    json.dump(gate, open(gp, "w"), ensure_ascii=False, indent=1)
    lines = ["# قياس المحركات المجانية مقابل Gemini — %s" % day, "",
             "العينة ثابتة (بذرة %d). الدرجة في ai-bench.json نسبة إلى مرجع gemini-flash-latest (=1)؛ القبول عند البوابة ≥ 0.8." % SEED, ""]
    for t in tasks:
        lines += ["## %s" % t, "", "| المحرك | نجح/المجموع | غير مختبَر (حصة) | الدرجة الخام | النسبة للمرجع | p50 (مللي ث) |", "|---|---|---|---|---|---|"]
        relmap = {("%s/%s" % (p, m)): s for p, m, s in gate.get(t, [])}
        for key, d in res["engines"].items():
            g = d.get(t, {}).get("agg") or {}
            lines.append("| %s | %s/%s | %s | %s | %s | %s |" % (key, g.get("ok", "-"), g.get("n", "-"), ("غير مقيس" if g.get("unmeasured") else g.get("untested", 0)), g.get("score", "-"), relmap.get(key, "-"), g.get("p50_ms", "-")))
        lines.append("")
    mp = "tools/aigw-state/ai-bench-%s.md" % day
    open(mp, "w").write("\n".join(lines))
    print("wrote", jp, gp, mp)


if __name__ == "__main__":
    main()
