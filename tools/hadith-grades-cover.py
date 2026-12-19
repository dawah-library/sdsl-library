# تغطية أحكام المحدثين لكل كتاب ولكل محدث → data/hadith/grades/_cover.json (تعرضها صفحة «بحث بالحكم» بأرقامها الحقيقية)
import json, os
R = os.path.join(os.path.dirname(__file__), "..", "data", "hadith"); out = {"books": {}, "lib": 0}
for f in sorted(os.listdir(os.path.join(R, "k"))):
    if f.endswith(".json") and not f.startswith("_"): out["lib"] += len(json.load(open(os.path.join(R, "k", f), encoding="utf-8"))["items"])
for b in ("abudawud", "tirmidhi", "nasai", "ibnmajah"):
    G = json.load(open(os.path.join(R, "grades", b + ".json"), encoding="utf-8"))["g"]; n = len(json.load(open(os.path.join(R, "k", b + ".json"), encoding="utf-8"))["items"]); by = {}
    for l in G.values():
        for w, _ in l: by[w] = by.get(w, 0) + 1
    out["books"][b] = {"n": n, "graded": len(G), "by": by}
out["graded"] = sum(v["graded"] for v in out["books"].values())
json.dump(out, open(os.path.join(R, "grades", "_cover.json"), "w", encoding="utf-8"), ensure_ascii=False)
print(out["lib"], out["graded"])
