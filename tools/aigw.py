#!/usr/bin/env python3
"""بوابة الذكاء الاصطناعي الداخلية (لاستعمال المكتبة وحدها): توجّه المهمة بين مزوّدين مجانيين مع انتقال تلقائي عند 429.

المزوّدون: groq (GROQ_API_KEY)، cf (CLOUDFLARE_AI_TOKEN + CLOUDFLARE_ACCOUNT_ID)، gh (نماذج GitHub المجانية بـ GITHUB_TOKEN)، gemini (مفاتيح gkeys بدور request، لا مجموعة التعرف الضوئي).
لا تُستعمل في ocr-pdf ولا تمسّ مجموعة مفاتيح OCR. لا نشر: المخرجات مسودات تُكتب في data/draft/ وتحتاج مراجعة بشرية.
التشكيل مرحلتان: مرور أول بمزوّد، ومرور ثانٍ مستقل بمزوّد آخر؛ أي حرف أصلي تغيّر أو اختلاف بين المرورين ← علامة مراجعة.
"""
import json, os, sys, time, unicodedata, urllib.request, urllib.error
import gkeys  # لا طلب Gemini إلا عبر بوابة الميزانية (82704017 بند 3)
import sys as _s, os as _o; _s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))

# أُخرج GitHub Models (gh) من المسارات (٢٠ ديسمبر ٢٠٢٦، بإذن المدير): أوقفته المنصة ففشل في كل محاولة (٤٠–٢٠٠ رفض يوميًّا في aigw-usage)؛ وفرعه في call باقٍ إن عاد.
ROUTES = {  # المهمة ← (مزوّد، نموذج) بالترتيب
    "tashkeel1": [("cf", "@cf/google/gemma-4-26b-a4b-it"), ("groq", "qwen/qwen3.8-27b"), ("cf", "@cf/meta/llama-3.3-70b-instruct-fp8-fast"), ("groq", "openai/gpt-oss-120b"), ("cf", "@cf/openai/gpt-oss-120b")],
    # المرور الثاني: نموذج مختلف عن الأول (الاستبعاد بالمزوّد+النموذج)، وتُضاف نماذج Cloudflare المجانية الأخرى كمزوّدين ثالث ورابع
    "tashkeel2": [("groq", "qwen/qwen3.8-27b"), ("cf", "@cf/meta/llama-3.3-70b-instruct-fp8-fast"), ("cf", "@cf/mistralai/mistral-small-3.1-24b-instruct"), ("cf", "@cf/google/gemma-4-26b-a4b-it"), ("groq", "openai/gpt-oss-120b"), ("cf", "@cf/openai/gpt-oss-120b")],
    "general": [("cf", "@cf/google/gemma-4-26b-a4b-it"), ("groq", "qwen/qwen3.8-27b"), ("groq", "openai/gpt-oss-120b"), ("cf", "@cf/openai/gpt-oss-120b")],  # بديل عام عند نفاد Gemini (tashjir.ghm)
    "summary": [("cf", "@cf/qwen/qwen3.8-27b"), ("cf", "@cf/google/gemma-4-26b-a4b-it"), ("groq", "openai/gpt-oss-120b"), ("cf", "@cf/openai/gpt-oss-120b")],
    # قياس 2026-12-03 (اعتماد 53308041): cf/qwen3.8-27b أولًا لهذه المهام؛ التشكيل يبقى على إسناده أعلاه ولا يُمسّ
    "ocrfix": [("cf", "@cf/qwen/qwen3.8-27b"), ("cf", "@cf/google/gemma-4-26b-a4b-it"), ("groq", "openai/gpt-oss-120b"), ("cf", "@cf/openai/gpt-oss-120b")],
    "classify": [("cf", "@cf/qwen/qwen3.8-27b"), ("cf", "@cf/google/gemma-4-26b-a4b-it"), ("groq", "openai/gpt-oss-120b"), ("cf", "@cf/openai/gpt-oss-120b")],
    "audit": [("cf", "@cf/qwen/qwen3.8-27b"), ("cf", "@cf/google/gemma-4-26b-a4b-it"), ("groq", "openai/gpt-oss-120b"), ("cf", "@cf/openai/gpt-oss-120b")],
    "check": [("cf", "@cf/qwen/qwen3.8-27b"), ("cf", "@cf/google/gemma-4-26b-a4b-it"), ("groq", "openai/gpt-oss-120b"), ("cf", "@cf/openai/gpt-oss-120b")],
    "index": [("cf", "@cf/qwen/qwen3.8-27b"), ("cf", "@cf/google/gemma-4-26b-a4b-it"), ("groq", "openai/gpt-oss-120b"), ("cf", "@cf/openai/gpt-oss-120b")],
    "review": [("groq", "qwen/qwen3.8-27b"), ("cf", "@cf/google/gemma-4-26b-a4b-it"), ("groq", "openai/gpt-oss-120b"), ("cf", "@cf/openai/gpt-oss-120b")],
    "translate": [("groq", "qwen/qwen3.8-27b"), ("cf", "@cf/google/gemma-4-26b-a4b-it"), ("groq", "openai/gpt-oss-120b"), ("cf", "@cf/openai/gpt-oss-120b")],
}
# بدائل مجانية تكمل Gemini (بحث ١٢ ديسمبر ٢٠٢٦؛ docs/free-ai-alternatives.md): تُضاف في ذيل المسارات فلا تتقدم على المجرَّب،
# ويرتبها قياس ai-bench متى اجتازته؛ وأسماء نماذجها قابلة للتغيير بمتغيرات البيئة لأن قوائم المجاني تتبدل.
OAI = {"nv": ("https://integrate.api.nvidia.com/v1/chat/completions", "NVIDIA_API_KEY"),            # NVIDIA NIM: نماذج مفتوحة كبيرة
       "co": ("https://api.cohere.ai/compatibility/v1/chat/completions", "COHERE_API_KEY"),          # Cohere Command A: عربية قوية (مفتاح تجربة محدود)
       "fanar": ("https://api.fanar.qa/v1/chat/completions", "FANAR_API_KEY")}                      # فنار (QCRI قطر): نموذج عربي أولًا
_L = lambda env, dflt: [x.strip() for x in os.environ.get(env, dflt).split(",") if x.strip()]
# النماذج بالترتيب لكل مزوّد، من فحص المفاتيح الفعلي (tools/free-keys-check.py ← data/qa/free-keys.json، ١٩ ديسمبر ٢٠٢٦):
# Cohere: command-a-plus أحدثها وأقواها، ثم command-a (أجاب صحيحًا ٧٣٢ مللي ث). NVIDIA: qwen3-235b غير موجود عندهم (404) فاستُبدل بنماذج قائمتهم.
# OpenRouter: qwen3-235b:free أُوقف في ٩ أكتوبر ٢٠٢٦، فاستُبدل بـ glm-5.3:free. ويُغيَّر أي منها بمتغير البيئة (واحد أو بفواصل) بلا تعديل الشيفرة.
CO_MODELS = _L("AIGW_CO_MODEL", "command-a-plus-05-2026,command-a-03-2025")
NV_MODELS = _L("AIGW_NV_MODEL", "nvidia/nemotron-3-ultra-550b-a55b")  # الفحص الثاني: kimi-k3.1-pro تجاوز المهلة، وqwen4-35b خلط حروفًا صينية بالعربية فاستُبعدا
OR_MODELS = _L("AIGW_OR_MODEL", "nvidia/nemotron-3-ultra-550b-a55b:free,google/gemma-4-31b-it:free,z-ai/glm-5.3:free")
EXTRA = [("co", m) for m in CO_MODELS] + [("fanar", os.environ.get("AIGW_FANAR_MODEL", "Fanar"))] + [("nv", m) for m in NV_MODELS] + [("or", m) for m in OR_MODELS]
for _t in ("general", "summary", "review", "audit", "check", "translate", "classify"):
    ROUTES[_t] = ROUTES[_t] + [x for x in EXTRA if x not in ROUTES[_t]]

_open = {}  # (مزوّد، نموذج) ← وقت إعادة الفتح
_use = {}
COOL = 120  # 429 في Groq غالبًا حد الدقيقة؛ 10 دقائق كانت تعطّل المرور الثاني كله
STOP = False  # ثابت: لا إيقاف كليًّا عند 429؛ يُجمَّد المزوّد/النموذج المرفوض وحده COOL ثانية ويُنتقل للتالي (يبقى المتغير لأن aigw-tashkeel يقرؤه)


def _log(p, m, code):
    k = "%s|%s|%s" % (p, m, code); _use[k] = _use.get(k, 0) + 1


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **kw): return None  # اجعل التحويل HTTPError مرئيًا في usage بدل ابتلاعه


_opener = urllib.request.build_opener(_NoRedirect)


def _post(url, headers, body, redirects=1):
    r = urllib.request.Request(url, json.dumps(body).encode(), dict(headers, **{"Content-Type": "application/json", "User-Agent": "curl/8"}))
    try:
        raw = _opener.open(r, timeout=90).read()
        try:
            return json.loads(raw)
        except json.JSONDecodeError:
            import re as _re
            snip = _re.sub(r"[^0-9A-Za-z .:/_-]+", " ", raw.decode("utf-8", "replace"))[:70].strip()
            raise RuntimeError("badjson:" + (snip or "empty"))
    except urllib.error.HTTPError as e:
        loc = e.headers.get("Location", "") if e.code in (301, 302, 307, 308) else ""
        if loc and redirects > 0 and loc.startswith("https://"):
            return _post(loc, headers, body, redirects - 1)
        raise


def _chat(p, m, system, user, max_tokens):
    msgs = [{"role": "system", "content": system}, {"role": "user", "content": user}]
    if p == "groq":
        k = os.environ.get("GROQ_API_KEY", "").strip()
        if not k: raise KeyError("no groq key")
        d = _post("https://api.groq.com/openai/v1/chat/completions", {"Authorization": "Bearer " + k}, {"model": m, "messages": msgs, "temperature": 0, "max_tokens": max_tokens})
    elif p == "cf":
        k = os.environ.get("CLOUDFLARE_AI_TOKEN", "").strip(); a = os.environ.get("CLOUDFLARE_ACCOUNT_ID", "").strip()
        if not (k and a): raise KeyError("no cf key")
        d = _post("https://api.cloudflare.com/client/v4/accounts/%s/ai/v1/chat/completions" % a, {"Authorization": "Bearer " + k},
                  dict({"model": m, "messages": msgs, "temperature": 0, "max_tokens": max_tokens}, **({"chat_template_kwargs": {"enable_thinking": False}} if ("gemma" in m or "qwen" in m) else {})))
    elif p == "or":
        k = os.environ.get("OPENROUTER_API_KEY", "").strip()
        if not k: raise KeyError("no openrouter key")
        d = _post("https://openrouter.ai/api/v1/chat/completions", {"Authorization": "Bearer " + k}, {"model": m, "messages": msgs, "temperature": 0, "max_tokens": max_tokens})
    elif p in OAI:  # مزوّدون مجانيون إضافيون بواجهة OpenAI (ديسمبر ٢٠٢٦): لا يعمل أحدهم إلا إذا وُجد مفتاحه في أسرار المستودع
        url, env = OAI[p]; k = os.environ.get(env, "").strip()
        if not k: raise KeyError("no %s key" % p)
        d = _post(url, {"Authorization": "Bearer " + k}, {"model": m, "messages": msgs, "temperature": 0, "max_tokens": max_tokens})
    elif p == "gemini":
        k = os.environ.get("GEMINI_API_KEY", "").strip()
        if not k: raise KeyError("no gemini key")
        d = _post("https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent" % m, {"x-goog-api-key": k},
                  {"contents": [{"role": "user", "parts": [{"text": system + "\n\n" + user}]}], "generationConfig": {"temperature": 0, "maxOutputTokens": max_tokens}})
        return "".join(x.get("text", "") for x in d["candidates"][0]["content"]["parts"] if not x.get("thought")).strip()
    elif p == "gh":
        k = os.environ.get("GH_TOKEN", "").strip() or os.environ.get("GITHUB_TOKEN", "").strip()
        if not k: raise KeyError("no gh key")
        d = _post("https://models.github.ai/inference/chat/completions", {"Authorization": "Bearer " + k}, {"model": m, "messages": msgs, "temperature": 0, "max_tokens": max_tokens})
    else:
        raise KeyError("unknown provider")
    return (d["choices"][0]["message"].get("content") or "").strip()


def _rank_routes(task):
    """ترتيب المحركات من نتائج القياس (tools/aigw-state/ai-bench.json: {"task": [["مزوّد","نموذج",درجة]...]}) إن وُجدت، وإلا الترتيب الثابت.
    لا يدخل الترتيب إلا ما هو في ROUTES أو ما اجتاز القياس (درجة ≥ الحد)."""
    base = list(ROUTES.get(task) or ROUTES["general"])
    try:
        b = json.load(open(BENCH, encoding="utf-8")).get(task)
    except Exception:
        b = None
    if not b: return base
    ok = [(float(x[2]), x[0], x[1]) for x in b if len(x) >= 3 and float(x[2]) >= BENCH_MIN]
    ok.sort(reverse=True)
    # مزوّد حصته شهرية صغيرة (Cohere التجريبي نحو ١٠٠٠ طلب شهريًّا) لا يُقدَّم ولو اجتاز القياس، فلا تستنفده مهمة واحدة في يوم؛ يبقى في الذيل احتياطًا (ق-٣٢)
    nop = {x.strip() for x in os.environ.get("AIGW_NO_PROMOTE", "co").split(",") if x.strip()}
    top = [(p, m) for _, p, m in ok if p not in nop]
    return top + [x for x in base if x not in top]


def _daily_exhausted(code, body):
    """رفض 429 بسبب الحصة اليومية لا حد الدقيقة: يُغلق النموذج حتى منتصف الليل UTC."""
    import re as _re
    return code == 429 and bool(_re.search(r"per day|PerDay|daily|quota|neurons|free-models-per-day", body or "", _re.I)) and not _re.search(r"per minute|PerMinute|per-minute", body or "", _re.I)


def _dead(code, body):
    """رفض لا يزول بالإعادة في اليوم نفسه: المفتاح مرفوض (401/403) أو بلا رصيد (402) أو النموذج غير موجود (404)، أو 400 سببه النموذج نفسه.
    و400 لغير ذلك (طول الطلب مثلًا) خاص بالطلب فلا يُغلق به النموذج."""
    import re as _re
    return code in (401, 402, 403, 404) or (code == 400 and bool(_re.search(r"not a valid model|model.{0,40}(not found|does not exist|unavailable)|no endpoints", body or "", _re.I)))


def _next_utc_midnight():
    t = time.time(); return t - (t % 86400) + 86400


def _bump(p, m, code):
    d = time.strftime("%Y-%m-%d", time.gmtime()); k = "%s|%s" % (p, m)
    row = _day.setdefault(d, {}).setdefault(k, {"ok": 0, "429": 0, "err": 0, "skip": 0})
    row["ok" if code == 200 else "429" if code == 429 else "skip" if code == "skipped" else "err"] += 1


def call(task, system, user, max_tokens=700, chat=_chat, exclude=()):
    """يرجع (نص، مزوّد، نموذج) أو (None، None، None). exclude: مزوّدون لا يُستعملون (للمرور المستقل).
    عند 429 يُغلق المزوّد/النموذج المرفوض وحده (دقيقة، أو حتى منتصف الليل UTC إن كانت الحصة اليومية) وينتقل للتالي."""
    only = os.environ.get("AIGW_ONLY", "").strip()
    for p, m in _rank_routes(task):
        if only and p != only: continue
        if p in exclude or ("%s|%s" % (p, m)) in exclude: continue
        if time.time() < _open.get((p, m), 0):
            _log(p, m, "skipped"); _bump(p, m, "skipped"); continue
        try:
            out = chat(p, m, system, user, max_tokens)
            _log(p, m, 200); _bump(p, m, 200)
            if out:
                _shadow(task, system, user, max_tokens, chat, out, p, m)
                return out, p, m
        except urllib.error.HTTPError as e:
            _log(p, m, e.code); _bump(p, m, e.code)
            try: body = e.read()[:600].decode("utf-8", "ignore")
            except Exception: body = ""
            if e.code == 429:
                _open[(p, m)] = _next_utc_midnight() if _daily_exhausted(429, body) else time.time() + COOL
            elif (p == "or" or p in OAI) and _dead(e.code, body):  # المزوّدون الإضافيون وحدهم؛ Groq وCloudflare الأساسيان لا يُغلقان بخطأ عابر
                _open[(p, m)] = _next_utc_midnight()  # نموذج غير موجود أو مفتاح مرفوض أو بلا رصيد: لا يُعاد طلبه اليوم (كان يُطلب مع كل مهمة فيُهدر الوقت)
        except KeyError:
            _log(p, m, "nokey")
        except Exception as e:
            _log(p, m, "err:" + type(e).__name__ + (":" + str(e)[:74] if isinstance(e, RuntimeError) else "")); _bump(p, m, "err")
    return None, None, None


SHADOW = [x.split("|", 1) for x in os.environ.get("AIGW_SHADOW", "").split(",") if "|" in x]  # محركات جديدة تُجرَّب بالظل: يُسجَّل مخرجها ولا يُعاد
SHADOW_P = float(os.environ.get("AIGW_SHADOW_P", "0.2"))


def _shadow(task, system, user, max_tokens, chat, out, p1, m1):
    """وضع الظل: بعد نجاح المحرك الأساسي، تُجرَّب المحركات الجديدة على بعض الطلبات ويُسجَّل تشابه مخرجها مع الأساسي في tools/aigw-state/aigw-shadow.jsonl؛ لا يُعاد مخرجها ولا يؤثر في المهمة."""
    if not SHADOW or os.environ.get("AIGW_NO_SHADOW") == "1": return
    import random, difflib
    for sp, sm in SHADOW:
        if (sp, sm) == (p1, m1) or random.random() > SHADOW_P or time.time() < _open.get((sp, sm), 0): continue
        try:
            o = chat(sp, sm, system, user, max_tokens)
            rec = {"t": time.strftime("%Y-%m-%dT%H:%MZ", time.gmtime()), "task": task, "shadow": "%s|%s" % (sp, sm), "primary": "%s|%s" % (p1, m1), "len": [len(out), len(o or "")], "sim": round(difflib.SequenceMatcher(None, out[:3000], (o or "")[:3000]).ratio(), 3)}
            _bump(sp, sm, 200)
        except urllib.error.HTTPError as e:
            rec = {"t": time.strftime("%Y-%m-%dT%H:%MZ", time.gmtime()), "task": task, "shadow": "%s|%s" % (sp, sm), "err": e.code}; _bump(sp, sm, e.code)
            if e.code == 429: _open[(sp, sm)] = time.time() + COOL
        except Exception as e:
            rec = {"task": task, "shadow": "%s|%s" % (sp, sm), "err": type(e).__name__}
        try:
            with open(SHADOW_LOG, "a", encoding="utf-8") as f: f.write(json.dumps(rec, ensure_ascii=False) + "\n")
        except Exception: pass


# عدّاد الاستهلاك اليومي الدائم (لكل مزوّد/نموذج) وجدول تجدد الحصص؛ يُكتب في tools/aigw-state/aigw-usage.json عند نهاية العملية ويُدمج مع ما سبق في اليوم نفسه.
HERE = os.path.dirname(os.path.abspath(__file__)); DATA = os.path.join(HERE, "aigw-state")  # تحت tools/ كي لا تُطلق الحفظات نشر Cloudflare Pages (مسار tools/** لا ينشر)
BENCH = os.path.join(DATA, "ai-bench.json"); BENCH_MIN = float(os.environ.get("AIGW_BENCH_MIN", "0.8"))
USAGE_FILE = os.path.join(DATA, "aigw-usage.json"); SHADOW_LOG = os.path.join(DATA, "aigw-shadow.jsonl")
RESET = {  # جدول تجدد الحصص المجانية (توثيق المزودين؛ يُراجَع عند تغيّرها)
    "groq": "يومي عند 00:00 UTC (حدود طلبات/رموز لكل نموذج، ودقيقي)",
    "cf": "يومي عند 00:00 UTC (10 آلاف neuron مجانًا يوميًا لحساب Workers AI)",
    "or": "يومي عند 00:00 UTC (النماذج :free حدّها اليومي ودقيقي، ويزيد برصيد الحساب)",
    "gh": "يومي (GitHub Models؛ أوقفته المنصة وفق ملاحظات tashjir)",
}
_day = {}


def flush_usage():
    """يدمج عدّاد هذه العملية في tools/aigw-state/aigw-usage.json (يحتفظ بـ٣٠ يومًا)."""
    if not _day: return
    try:
        cur = json.load(open(USAGE_FILE, encoding="utf-8"))
    except Exception:
        cur = {"reset": RESET, "days": {}}
    days = cur.setdefault("days", {})
    for d, rows in _day.items():
        for k, r in rows.items():
            t = days.setdefault(d, {}).setdefault(k, {"ok": 0, "429": 0, "err": 0, "skip": 0})
            for f in r: t[f] = t.get(f, 0) + r[f]
    for d in sorted(days)[:-30]: days.pop(d)
    cur["reset"] = RESET
    try:
        os.makedirs(DATA, exist_ok=True)
        json.dump(cur, open(USAGE_FILE, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    except Exception: pass
    _day.clear()


import atexit; atexit.register(flush_usage)


def _isM(c): return unicodedata.category(c) == "Mn"
def strip(t): return "".join(c for c in t if not _isM(c))


def units(t):
    u = []
    for c in t:
        if _isM(c):
            if u and c != "\u0670": u[-1][1].append(c)
        else: u.append([c, []])
    return [(b, "".join(sorted(m))) for b, m in u]


SYS = "أنت مشكّل عربي. أعد النص نفسه بحروفه تمامًا مع التشكيل الكامل، دون أي شرح."
SYS2 = "أنت مدقّق تشكيل عربي. يُعطى نص ومقترح تشكيله. أعد النص المشكول الصحيح بحروفه نفسها دون أي شرح، وصحّح الخطأ إن وجد."


def _clean(out, base):
    """يزيل ما يضيفه النموذج خارج النص: أسوار الشيفرة والاقتباس وعلامة وقف أخيرة لم تكن في الأصل."""
    o = (out or "").strip().strip("`").strip()
    if len(o) > 1 and o[0] in "«\"" and o[-1] in "»\"": o = o[1:-1].strip()
    if o and o[-1] in ".。" and not base.rstrip().endswith((".", "。")): o = o[:-1].rstrip()
    return o


def _isL(c): return unicodedata.category(c).startswith("L")


def graft(base, out):
    """يُسقط تشكيل مخرج النموذج على النص الأصلي حرفًا بحرف: لا يتغير حرف ولا علامة وقف ولا سطر من الأصل.
    يرجع None إن اختلف تسلسل الحروف (التغيير الحقيقي)."""
    ml = []  # (حرف، علامات) من المخرج، بلا علامات الوقف
    for c in out:
        if _isM(c):
            if ml and c != "\u0670": ml[-1][1].append(c)
        elif _isL(c): ml.append([c, []])
    bl = [c for c in base if _isL(c)]
    if [x for x, _ in ml] != bl: return None
    i = 0; res = []
    for c in base:
        res.append(c)
        if _isL(c):
            res.append("".join(ml[i][1])); i += 1
    return "".join(res)


def tashkeel_two_pass(text, chat=_chat):
    """يرجع dict: status ∈ {agree, flag, fail} مع المسودة. لا ينشر شيئًا."""
    base = strip(text)
    a, p1, m1 = call("tashkeel1", SYS, base, chat=chat)
    raw = a
    a = graft(base, a) if a else a
    if not raw: return {"status": "fail", "why": "pass1"}
    if not a: return {"status": "flag", "why": "letters-changed-pass1", "draft": None, "p1": p1}
    b, p2, m2 = call("tashkeel2", SYS2, "النص: %s\nالمقترح: %s" % (base, a), chat=chat, exclude=("%s|%s" % (p1, m1),))
    rawb = b
    b = graft(base, b) if b else b
    if rawb and not b: return {"status": "flag", "why": "letters-changed-pass2", "draft": a, "p1": p1, "p2": p2}
    if not b: return {"status": "flag", "why": "no-independent-pass2", "draft": a, "p1": p1}
    same = units(a) == units(b)
    return {"status": "agree" if same else "flag", "why": "" if same else "diacritics-differ", "draft": a, "alt": None if same else b, "p1": p1, "p2": p2, "m1": m1, "m2": m2}


def usage():
    return dict(_use)


if __name__ == "__main__":  # اختبار محاكاة 429 والمرورين بلا شبكة
    n = {"cf": 0}
    def fake(p, m, s, u, mt):
        if p == "cf":
            n["cf"] += 1
            raise urllib.error.HTTPError("", 429, "x", {}, None)
        return "إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ" if "المقترح" not in u else "إِنَّمَا الْأَعْمَالُ بِالنِّيَّاتِ"
    r = tashkeel_two_pass("إنما الأعمال بالنيات", chat=fake)
    print(r["status"], r.get("why"), "cf-calls", n["cf"], usage())
