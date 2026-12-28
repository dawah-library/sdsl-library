#!/usr/bin/env python3
"""عدد كلمات كل كتاب ظاهر، محسوبًا مسبقًا ← data/words.json {"w": {معرّف: كلمات}} (بلا نموذج). يقرؤه app.js في بطاقة الكتاب."""
import concurrent.futures as cf, json, os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AR = re.compile("[\u0621-\u064a][\u0621-\u0652\u0670\u0640]*")
def n(b):
    for p in ("vols", "data/books"):
        f = os.path.join(ROOT, p, b["id"] + ".json")
        if os.path.exists(f):
            try: return b["id"], sum(len(AR.findall(t or "")) for t in json.load(open(f, encoding="utf-8")).get("pages") or [])
            except (ValueError, AttributeError, TypeError): return b["id"], 0
    return b["id"], 0
def main():
    bs = [{"id": b["id"]} for b in json.load(open(os.path.join(ROOT, "data", "catalog.json"), encoding="utf-8"))["books"] if not b.get("hidden") and not b.get("demo")]
    with cf.ProcessPoolExecutor() as ex: w = {i: c for i, c in ex.map(n, bs, chunksize=16) if c >= 200}
    json.dump({"w": w}, open(os.path.join(ROOT, "data", "words.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"), sort_keys=True)
    print("كتب: %d من %d، كلمات: %d" % (len(w), len(bs), sum(w.values())))
if __name__ == "__main__": main()
