#!/usr/bin/env python3
"""اقتراح رقم الكتاب في turath.io (طبعة رقمية موثقة) لكل كتاب مصور محوَّل فيه صفحات «خفيفة/غير مدققة».
الطريقة: يؤخذ من وسط ثلاث صفحات من كتابنا مقطع من 7 كلمات متتالية، ويُبحث عنه في turath؛ يُقترح الكتاب الذي يظهر في نتائج مقطعين على الأقل.
لا يغيّر شيئًا في الكتب؛ يكتب data/match/candidates.json فقط (اقتراح للمراجعة ثم القياس بـdigital-match دون DM_APPLY).
طلبات هادئة: طلب كل 1.5 ثانية. يُستأنف من الملف. DMF_BUDGET=ثوانٍ لكل تشغيل. تُستثنى تفريغات برهامي ومنهاج والكتب المخفية."""
import json, os, re, sys, time, urllib.request, urllib.parse
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "match", "candidates.json")
UA = {"User-Agent": "Mozilla/5.0 (compatible; DawahLibraryBot/1.0; +https://dawahlibrary.org)"}
BUDGET = float(os.environ.get("DMF_BUDGET", "100")); T0 = time.time()
TASH = re.compile(r"[ً-ٰٟۖ-ۭـ]")
def words(s): return [w for w in re.sub(r"[^ء-ي\s]", " ", TASH.sub("", s or "")).split() if len(w) > 1]
def search(q):
    time.sleep(1.5)
    u = "https://api.turath.io/search?" + urllib.parse.urlencode({"q": q, "ver": 3, "limit": 6})
    try: return json.loads(urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=30).read()).get("data", [])
    except Exception: return None
def main():
    cat = json.load(open(os.path.join(ROOT, "data", "catalog.json"), encoding="utf-8"))["books"]
    res = json.load(open(OUT, encoding="utf-8")) if os.path.exists(OUT) else {}
    for b in cat:
        if time.time() - T0 > BUDGET: break
        i = b["id"]
        if i in res or b.get("hidden") or not (b.get("lite") or b.get("unrev")): continue
        if re.search(r"برهامي|المنهاج|منهاج", b.get("title", "")): res[i] = {"skip": "خارج الإطار"}; continue
        try: pages = json.load(open(os.path.join(ROOT, "data", "books", i + ".json"), encoding="utf-8"))["pages"]
        except Exception: continue
        good = [k for k, p in enumerate(pages) if len(words((p or "").split("\n____")[0])) >= 60]
        if len(good) < 3: res[i] = {"skip": "نص قصير"}; continue
        votes = {}; names = {}
        for k in (good[len(good) // 4], good[len(good) // 2], good[3 * len(good) // 4]):
            w = words((pages[k] or "").split("\n____")[0]); m = len(w) // 2
            q = " ".join(w[m:m + 7]); d = search(q)
            if d is None: continue
            seen = set()
            for r in d:
                t = str(r["book_id"])
                if t in seen: continue
                seen.add(t); votes[t] = votes.get(t, 0) + 1
                try: names[t] = json.loads(r["meta"]).get("book_name")
                except Exception: pass
        best = max(votes, key=votes.get) if votes else None
        res[i] = {"title": b.get("title"), "tid": best if best and votes[best] >= 2 else None, "votes": votes.get(best, 0) if best else 0, "name": names.get(best) if best else None}
        json.dump(res, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    json.dump(res, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    print(len(res), "كتابًا؛ باقتراح:", sum(1 for v in res.values() if v.get("tid")))
main()
