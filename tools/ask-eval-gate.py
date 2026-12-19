#!/usr/bin/env python3
"""بوابة الانحدار (57325900): يقارن ask-eval.json الجديد بآخر نقطة في data/eval/ask-eval-history.json،
يضيف نقطة جديدة، ويخرج 1 إن هبطت دقة page_at10 (السؤال الكامل أو القصير) أكثر من 3 نقاط. لا نموذج ولا حصة."""
import json, os, sys, time
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
cur = json.load(open(f"{R}/data/eval/ask-eval.json"))["summary"]
hp = f"{R}/data/eval/ask-eval-history.json"
h = json.load(open(hp)) if os.path.exists(hp) else []
pt = {"at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), **{k: cur[k]["page_at10"] for k in ("full", "short")}}
bad = []
if h:
    for k in ("full", "short"):
        if pt[k] < h[-1][k] - 3: bad.append(f"{k}: {h[-1][k]} -> {pt[k]}")
h.append(pt); json.dump(h[-120:], open(hp, "w"), ensure_ascii=False)
print(pt, "REGRESSION" if bad else "ok", bad)
sys.exit(1 if bad else 0)
