#!/usr/bin/env python3
"""جس نبض Gemini: طلب واحد ضئيل قبل مهمة، للخروج المبكر بلا حرق عدّاد الحصة اليومية.

الخلفية (9 ديسمبر): كانت تشغيلة sharh تبدأ قبل تجدد الحصة اليومية (00:00 المحيط الهادئ = 08:00 UTC)
فتستهلك ~30 طلبًا من عدّاد المهمة على رفضات 429 ثم تُحجب بقية اليوم budget_blocked والناتج صفر.

يخرج 0 إن ردّ النموذج 200 (الحصة متاحة)، و1 في غير ذلك (429/503/شبكة) مع طباعة السبب.
لا يمر بـgkeys ولا gbudget: طلب جس واحد خارج العدّاد، ولا يطبع المفتاح ولا يقرأ سرًّا غير GEMINI_API_KEY.
"""
import json, os, sys, urllib.request, urllib.error

def _candidates():
    """مفتاح واحد من كل مشروع Google (data/gemini-projects.json) ثم المجاهيل: الحصة لكل مشروع، فنفاد مشروع المفتاح الأول
    لا يعني نفاد الحصة كلها (١٢ ديسمبر ٢٠٢٦). بلا خريطة: المفتاح الأول وحده كما كان."""
    names = ["GEMINI_API_KEY"] + ["GEMINI_API_KEY_%d" % i for i in range(2, 41)]
    ks = [(str(i + 1), os.environ.get(n, "").strip()) for i, n in enumerate(names)]
    ks = [(i, k) for i, k in ks if k]
    try:
        m = json.load(open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "gemini-projects.json"), encoding="utf-8")).get("keys") or {}
    except Exception:
        m = {}
    if not m: return [k for _, k in ks[:1]]
    out, seen = [], set()
    for i, k in ks:
        g = m.get(i) or ("k" + i)
        if g in seen: continue
        seen.add(g); out.append(k)
    return out[:int(os.environ.get("GEMINI_PROBE_MAX", "8") or 8)]


def main():
    cands = _candidates()
    if not cands:
        print("probe: لا مفتاح GEMINI_API_KEY")
        return 1
    for n, key in enumerate(cands):
        r = _probe(key)
        if r == 0:
            if n: print("probe: وُجدت الحصة في مشروع آخر (المحاولة %d)" % (n + 1))
            return 0
    return 1


def _probe(key):
    model = os.environ.get("GEMINI_PROBE_MODEL") or "gemini-flash-latest"
    url = "https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent" % model
    body = json.dumps({
        "contents": [{"parts": [{"text": "أجب بكلمة: تم"}]}],
        "generationConfig": {"maxOutputTokens": 8, "temperature": 0},
    }).encode()
    req = urllib.request.Request(url, data=body, headers={
        "Content-Type": "application/json",
        "X-goog-api-key": key,
    })
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            print("probe: حصة Gemini متاحة (HTTP %s)" % getattr(r, "status", 200))
            return 0
    except urllib.error.HTTPError as e:
        msg = ""
        try: msg = e.read().decode()[:160]
        except Exception: pass
        print("probe: Gemini غير متاح الآن (HTTP %s): %s" % (e.code, msg))
        return 1
    except Exception as e:
        print("probe: خطأ شبكة: %s" % type(e).__name__)
        return 1

if __name__ == "__main__":
    sys.exit(main())
