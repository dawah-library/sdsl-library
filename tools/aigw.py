#!/usr/bin/env python3
"""بوابة الذكاء الاصطناعي الداخلية (لاستعمال المكتبة وحدها): توجّه المهمة بين مزوّدين مجانيين مع انتقال تلقائي عند 429.

المزوّدون: groq (GROQ_API_KEY)، cf (CLOUDFLARE_AI_TOKEN + CLOUDFLARE_ACCOUNT_ID)، gh (نماذج GitHub المجانية بـ GITHUB_TOKEN)، gemini (مفاتيح gkeys بدور request، لا مجموعة التعرف الضوئي).
لا تُستعمل في ocr-pdf ولا تمسّ مجموعة مفاتيح OCR. لا نشر: المخرجات مسودات تُكتب في data/draft/ وتحتاج مراجعة بشرية.
التشكيل مرحلتان: مرور أول بمزوّد، ومرور ثانٍ مستقل بمزوّد آخر؛ أي حرف أصلي تغيّر أو اختلاف بين المرورين ← علامة مراجعة.
"""
import json, os, sys, time, unicodedata, urllib.request, urllib.error

ROUTES = {  # المهمة ← (مزوّد، نموذج) بالترتيب
    "tashkeel1": [("cf", "@cf/google/gemma-4-26b-a4b-it"), ("groq", "qwen/qwen3.8-27b"), ("cf", "@cf/meta/llama-3.3-70b-instruct-fp8-fast"), ("groq", "openai/gpt-oss-120b"), ("cf", "@cf/openai/gpt-oss-120b"), ("gh", "openai/gpt-4o-mini")],
    # المرور الثاني: نموذج مختلف عن الأول (الاستبعاد بالمزوّد+النموذج)، وتُضاف نماذج Cloudflare المجانية الأخرى كمزوّدين ثالث ورابع
    "tashkeel2": [("groq", "qwen/qwen3.8-27b"), ("cf", "@cf/meta/llama-3.3-70b-instruct-fp8-fast"), ("cf", "@cf/mistralai/mistral-small-3.1-24b-instruct"), ("cf", "@cf/google/gemma-4-26b-a4b-it"), ("groq", "openai/gpt-oss-120b"), ("cf", "@cf/openai/gpt-oss-120b"), ("gh", "openai/gpt-4o-mini")],
    "general": [("cf", "@cf/google/gemma-4-26b-a4b-it"), ("groq", "qwen/qwen3.8-27b"), ("groq", "openai/gpt-oss-120b"), ("cf", "@cf/openai/gpt-oss-120b")],  # بديل عام عند نفاد Gemini (tashjir.ghm)
    "summary": [("cf", "@cf/google/gemma-4-26b-a4b-it"), ("groq", "qwen/qwen3.8-27b"), ("groq", "openai/gpt-oss-120b"), ("cf", "@cf/openai/gpt-oss-120b")],
    "review": [("groq", "qwen/qwen3.8-27b"), ("cf", "@cf/google/gemma-4-26b-a4b-it"), ("groq", "openai/gpt-oss-120b"), ("cf", "@cf/openai/gpt-oss-120b")],
    "translate": [("groq", "qwen/qwen3.8-27b"), ("cf", "@cf/google/gemma-4-26b-a4b-it"), ("groq", "openai/gpt-oss-120b"), ("cf", "@cf/openai/gpt-oss-120b")],
}
_open = {}  # (مزوّد، نموذج) ← وقت إعادة الفتح
_use = {}
COOL = 120  # 429 في Groq غالبًا حد الدقيقة؛ 10 دقائق كانت تعطّل المرور الثاني كله
STOP = False  # يُضبط عند أول 429: توقف كامل عن ضغط الحصص (توجيه المستخدم: توقف عند أول 429)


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
    elif p == "gh":
        k = os.environ.get("GH_TOKEN", "").strip() or os.environ.get("GITHUB_TOKEN", "").strip()
        if not k: raise KeyError("no gh key")
        d = _post("https://models.github.ai/inference/chat/completions", {"Authorization": "Bearer " + k}, {"model": m, "messages": msgs, "temperature": 0, "max_tokens": max_tokens})
    else:
        raise KeyError("unknown provider")
    return (d["choices"][0]["message"].get("content") or "").strip()


def call(task, system, user, max_tokens=700, chat=_chat, exclude=()):
    """يرجع (نص، مزوّد، نموذج) أو (None، None، None). exclude: مزوّدون لا يُستعملون (للمرور المستقل)."""
    only = os.environ.get("AIGW_ONLY", "").strip()
    for p, m in ROUTES[task]:
        if only and p != only: continue
        if p in exclude or ("%s|%s" % (p, m)) in exclude: continue
        if time.time() < _open.get((p, m), 0):
            _log(p, m, "skipped"); continue
        try:
            out = chat(p, m, system, user, max_tokens)
            _log(p, m, 200)
            if out: return out, p, m
        except urllib.error.HTTPError as e:
            _log(p, m, e.code)
            if e.code == 429:
                _open[(p, m)] = time.time() + COOL
                globals()["STOP"] = True
        except KeyError:
            _log(p, m, "nokey")
        except Exception as e:
            _log(p, m, "err:" + type(e).__name__ + (":" + str(e)[:74] if isinstance(e, RuntimeError) else ""))
    return None, None, None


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
