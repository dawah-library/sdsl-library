#!/usr/bin/env python3
"""مراجعة دورية: عيّنة من المنشور (mva) تُعاد بمرورين جديدين؛ ما خالف المنشور أو لم يتفق المروران يُسحب (pull) ويعود مسودة.
يكتب data/draft/aigw-audit.json بنسب الاتفاق."""
import json, os, random, sys, time
sys.path.insert(0, os.path.dirname(__file__))
import aigw
PUB = "data/draft/hadith-tashkeel-pub.json"
pub = json.load(open(PUB, encoding="utf-8"))
N = int(os.environ.get("AUDIT_N", "30"))
D = {}
for f in ("arbain", "bulugh"): D.update(json.load(open("data/hadith/%s.json" % f, encoding="utf-8")))
keys = [k for k in pub["published"] if k not in pub["pulled"] and D.get(k, {}).get("mva") and (D.get(k, {}).get("mvg") or {}).get("v") not in ("ok", "fix")]  # ما راجعه Gemini لا يُسحب بمرورين أضعف
random.shuffle(keys)
res = {"same": 0, "diff": 0, "flag": 0, "fail": 0}; pulled = []
for k in keys[:N]:
    r = aigw.tashkeel_two_pass(D[k]["m"])
    if r["status"] == "fail": res["fail"] += 1; continue
    if r["status"] != "agree": res["flag"] += 1; pulled.append(k); continue
    if aigw.units(r["draft"]) == aigw.units(D[k]["mv"]): res["same"] += 1
    else: res["diff"] += 1; pulled.append(k)
for k in pulled: pub["pulled"][k] = {"at": time.strftime("%Y-%m-%d", time.gmtime()), "why": "audit"}
json.dump(pub, open(PUB, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
A = "data/draft/aigw-audit.json"
a = json.load(open(A, encoding="utf-8")) if os.path.exists(A) else {"runs": []}
tot = sum(res.values()) or 1
a["runs"].append({"at": time.strftime("%Y-%m-%d", time.gmtime()), "sample": sum(res.values()), **res, "agree_pct": round(100 * res["same"] / tot, 1), "pulled": pulled, "usage": aigw.usage()})
json.dump(a, open(A, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(a["runs"][-1])
