#!/usr/bin/env python3
"""مسودات تشكيل متون الأحاديث بمرورين مستقلين عبر aigw. يكتب data/draft/hadith-tashkeel.json فقط.
الحالة agree = المروران متفقان والحروف الأصلية لم تتغير (صالحة للنشر الموسوم لاحقًا)؛ flag = اختلاف أو تغيّر حرف (تبقى مسودة)."""
import json, os, sys, time
sys.path.insert(0, os.path.dirname(__file__))
import aigw

OUT = "data/draft/hadith-tashkeel.json"
N = int(os.environ.get("BATCH", "40"))
os.makedirs("data/draft", exist_ok=True)
db = json.load(open(OUT, encoding="utf-8")) if os.path.exists(OUT) else {"items": {}}
items = db["items"]
todo = []
for f in ("arbain", "bulugh"):
    d = json.load(open("data/hadith/%s.json" % f, encoding="utf-8"))
    for k, v in d.items():
        m = (v.get("m") or "").strip()
        if m and (k not in items or (items[k].get("v", 1) < 2 and str(items[k].get("why","")).startswith("letters-changed"))) and 20 <= len(m) <= 700: todo.append((k, m))
done = 0
t0 = time.time()
for k, m in todo[:N]:
    if time.time() - t0 > 900: break
    r = aigw.tashkeel_two_pass(m)
    items[k] = {"status": r["status"], "why": r.get("why", ""), "draft": r.get("draft"), "alt": r.get("alt"),
                "p1": r.get("p1"), "p2": r.get("p2"), "v": 2, "at": time.strftime("%Y-%m-%d", time.gmtime())}
    done += 1
st = {}
for v in items.values(): st[v["status"]] = st.get(v["status"], 0) + 1
db["stats"] = st; db["usage"] = aigw.usage()
json.dump(db, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("processed", done, "remaining", max(0, len(todo) - done), st, aigw.usage())
