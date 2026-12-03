#!/usr/bin/env python3
"""عينة: جولة تصحيح درس مفرَّغ بنماذج Groq المجانية (يطبع الخطأ بدقة وقياس الفرق). لا يكتب شيئًا في المستودع."""
import json, os, sys, time, urllib.request, urllib.error, difflib, importlib.util
sys.argv = sys.argv[:1]
spec = importlib.util.spec_from_file_location("tr", os.path.join(os.path.dirname(__file__), "transcribe.py")); T = importlib.util.module_from_spec(spec); spec.loader.exec_module(T)
bid = os.environ.get("LESSON", "tfqfsth01")
W = json.load(open(os.path.join(T.D, "transcribe", "_work", bid + ".json")))
txt = W["parts"]["0"]["t"]; chunk = txt[:6000]
print("مفتاح Groq:", "موجود" if T.GROQ_KEY else "غائب", "| النماذج:", T.TR_GROQ_CHAT, "| طول العينة", len(chunk), flush=True)
for m in [x for x in T.TR_GROQ_CHAT.split(",") if x]:
    body = json.dumps({"model": m, "temperature": 0.1, "max_tokens": 8000, "messages": [{"role": "user", "content": T.CORRECT + "\n\nالنص:\n" + chunk}]}).encode()
    req = urllib.request.Request("https://api.groq.com/openai/v1/chat/completions", data=body, headers={"content-type": "application/json", "authorization": "Bearer " + T.GROQ_KEY, "user-agent": "dawahlibrary-transcribe/1.0"})
    t0 = time.time()
    try:
        j = json.load(urllib.request.urlopen(req, timeout=300)); r = (j["choices"][0]["message"].get("content") or "").strip()
        r = r.split("</think>")[-1].strip()
        print("==", m, "OK %.0fs" % (time.time() - t0), "طول", len(r), "نسبة", round(len(r) / len(chunk), 2), "تشابه", round(difflib.SequenceMatcher(None, chunk[:1500], r[:1500]).ratio(), 2), "usage", j.get("usage"), flush=True)
        print("قبل:", chunk[:350].replace("\n", " ")); print("بعد:", r[:350].replace("\n", " "), flush=True)
    except urllib.error.HTTPError as e:
        print("==", m, "HTTP", e.code, e.read()[:300].decode("utf8", "replace"), dict((k, v) for k, v in e.headers.items() if "ratelimit" in k.lower() or "retry" in k.lower()), flush=True)
    except Exception as e: print("==", m, "ERR", str(e)[:200], flush=True)
