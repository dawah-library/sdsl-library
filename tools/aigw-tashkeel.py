#!/usr/bin/env python3
"""مسودات تشكيل متون الأحاديث بمرورين مستقلين عبر aigw. يكتب data/draft/hadith-tashkeel.json فقط.
الحالة agree = المروران متفقان والحروف الأصلية لم تتغير (صالحة للنشر الموسوم لاحقًا)؛ flag = اختلاف أو تغيّر حرف (تبقى مسودة)."""
import json, os, sys, time
sys.path.insert(0, os.path.dirname(__file__))
import aigw

OUT = "data/draft/hadith-tashkeel.json"
BOOKPAGES = int(os.environ.get("BOOKPAGES", "60"))  # دفعة قياس لكتب الدعوة السلفية الممسوحة (OCR) فقط؛ تُحفظ مع المسودات تحت المفتاح books
N = int(os.environ.get("BATCH", "40"))
os.makedirs("data/draft", exist_ok=True)
db = json.load(open(OUT, encoding="utf-8")) if os.path.exists(OUT) else {"items": {}}
items = db["items"]
T00 = time.time()


def book_batch():
    """قياس: صفحات من كتب قسم الدعوة السلفية الممسوحة فقط (col=dawah و ocr)، غير المشكّلة، بمرورين، قطعًا ≤600 حرف. لا ينشر شيئًا."""
    import re
    cat = json.load(open("data/catalog.json", encoding="utf-8"))["books"]
    S = [b for b in cat if b.get("col") == "dawah" and b.get("ocr")]
    bk = db.setdefault("books", {})
    HAR = re.compile("[\u064B-\u0652]")
    done = 0
    bad = 0
    for b in S:
        if done >= BOOKPAGES or time.time() - T00 > 1200 or aigw.STOP: break
        bid = b["id"]
        try: pages = json.load(open("data/books/%s.json" % bid, encoding="utf-8"))["pages"]
        except Exception: continue
        have = set()
        d = "data/tashkeel/%s" % bid
        if os.path.isdir(d):
            for fn in os.listdir(d):
                try: have |= set(json.load(open(os.path.join(d, fn), encoding="utf-8")).keys())
                except Exception: pass
        for i, t in enumerate(pages):
            if done >= BOOKPAGES or time.time() - T00 > 1200: break
            key = str(i + 1)
            old = bk.get(bid, {}).get(key)
            if old and not any(c.get("why") in ("pass1", "no-independent-pass2") or c["status"] == "fail" for c in old["chunks"]): continue  # الصفحات التي فشل مرورها بسبب الحصة تُعاد
            if key in have or not t or len(t) < 60: continue
            letters = len(re.findall("[\u0621-\u064A]", t))
            if letters < 40 or len(HAR.findall(t)) > letters * 0.3: continue
            chunks, cur = [], ""
            for ln in t.split("\n"):
                if len(cur) + len(ln) > 600 and cur: chunks.append(cur); cur = ""
                cur += ("\n" if cur else "") + ln
            if cur: chunks.append(cur)
            def one(c):
                if aigw.STOP or len(c.strip()) < 12: return {"status": "skip", "src": c}
                r = aigw.tashkeel_two_pass(c)
                return {"status": r["status"], "why": r.get("why", ""), "draft": r.get("draft"), "alt": r.get("alt"), "src": c, "m": [r.get("m1"), r.get("m2")]}
            from concurrent.futures import ThreadPoolExecutor
            with ThreadPoolExecutor(3) as ex: res = list(ex.map(one, chunks))
            if aigw.STOP: print("توقف عند أول 429 حفاظًا على الحصص"); break
            if sum(1 for r in res if r.get("why") in ("pass1", "no-independent-pass2") or r["status"] == "fail") * 2 > len(res):
                bad += 1
                if bad >= 4: print("حصة المزوّدين منتهية، توقف"); break
                continue
            bad = 0
            sts = [r["status"] for r in res if r["status"] != "skip"]
            bk.setdefault(bid, {})[key] = {"chunks": res, "agree": sts.count("agree"), "of": len(sts), "at": time.strftime("%Y-%m-%d", time.gmtime())}
            done += 1
    tot = {"pages": sum(len(v) for v in bk.values()), "chunks_agree": sum(p["agree"] for v in bk.values() for p in v.values()), "chunks": sum(p["of"] for v in bk.values() for p in v.values())}
    db["books_stats"] = tot
    print("books pages this run", done, tot)


if BOOKPAGES > 0: book_batch()
todo = []
for f in ("arbain", "bulugh"):
    d = json.load(open("data/hadith/%s.json" % f, encoding="utf-8"))
    for k, v in d.items():
        m = (v.get("m") or "").strip()
        if m and (k not in items or (items[k].get("v", 1) < 3 and str(items[k].get("why","")).startswith("letters-changed"))) and 20 <= len(m) <= 700: todo.append((k, m))
done = 0
t0 = time.time()
for k, m in todo[:N]:
    if time.time() - T00 > 900 or aigw.STOP:
        if aigw.STOP: print("توقف عند أول 429 حفاظًا على الحصص")
        break
    r = aigw.tashkeel_two_pass(m)
    items[k] = {"status": r["status"], "why": r.get("why", ""), "draft": r.get("draft"), "alt": r.get("alt"),
                "p1": r.get("p1"), "p2": r.get("p2"), "v": 3, "at": time.strftime("%Y-%m-%d", time.gmtime())}
    done += 1
st = {}
for v in items.values(): st[v["status"]] = st.get(v["status"], 0) + 1
db["stats"] = st; db["usage"] = aigw.usage()
json.dump(db, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("processed", done, "remaining", max(0, len(todo) - done), st, aigw.usage())
