#!/usr/bin/env python3
"""جس نبض Gemini: طلب ضئيل قبل مهمة، للخروج المبكر بلا حرق عدّاد الحصة اليومية.

الخلفية (9 ديسمبر): كانت تشغيلة sharh تبدأ قبل تجدد الحصة اليومية (00:00 المحيط الهادئ = 08:00 UTC)
فتستهلك ~30 طلبًا من عدّاد المهمة على رفضات 429 ثم تُحجب بقية اليوم budget_blocked والناتج صفر.

يخرج 0 إن ردّ النموذج 200 (الحصة متاحة)، و1 في غير ذلك (429/503/شبكة) مع طباعة السبب.
لا يمر بـgkeys ولا gbudget: طلب جس واحد خارج العدّاد، ولا يطبع المفتاح ولا يقرأ سرًّا غير GEMINI_API_KEY.
"""
import json, os, sys, time, urllib.request, urllib.error

MODELS = [m for m in (os.environ.get("GEMINI_PROBE_MODEL") or "gemini-flash-latest,gemini-3.5-flash,gemini-3-flash-preview").split(",") if m]
ROUNDS, WAIT = int(os.environ.get("GEMINI_PROBE_ROUNDS", "4")), int(os.environ.get("GEMINI_PROBE_WAIT", "120"))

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
    # ازدحام الخادم (503 وانتهاء المهلة) ليس نفادًا للحصة (٢٧ ديسمبر ٢٠٢٦: كان الجس يعدّه نفادًا بعد محاولة واحدة، فتُلغى رحلة
    # شرح السنة كل يوم والمهمة خضراء): النموذج المزدحم يُجرَّب بديله، ثم تُعاد الجولة بعد مهلة؛ ومن نفدت حصته (429) لا يُعاد.
    spent = set()
    for rnd in range(ROUNDS):
        busy = False
        for n, key in enumerate(cands):
            for model in MODELS:
                if (n, model) in spent: continue
                r = _probe(key, model)
                if r == 0:
                    print("probe: المشروع %d، النموذج %s، الجولة %d" % (n + 1, model, rnd + 1))
                    return 0
                if r == 2: busy = True
                else: spent.add((n, model))
        if not busy: break
        if rnd < ROUNDS - 1: time.sleep(WAIT)
    print("::warning::لم تبدأ المهمة: %s" % ("خوادم Gemini مزدحمة" if busy else "نفدت حصة Gemini في كل المشاريع"))
    return 1


def _probe(key, model):
    """0 متاح، 1 مرفوض (حصة أو مفتاح أو نموذج)، 2 عارض (ازدحام أو شبكة) يُعاد."""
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
        return 2 if e.code >= 500 else 1
    except Exception as e:
        print("probe: خطأ شبكة: %s" % type(e).__name__)
        return 2

if __name__ == "__main__":
    sys.exit(main())
