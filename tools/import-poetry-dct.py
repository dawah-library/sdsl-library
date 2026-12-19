#!/usr/bin/env python3
"""استجلاب ديوان من «الموسوعة الشعرية» (poetry.dct.gov.ae) عبر واجهتها العامة التي يستعملها موقعها نفسه، بلا مفتاح ولا حساب.
الاستعمال: import-poetry-dct.py <معرّف الكتاب> <رقم الديوان> "<العنوان>" "<المؤلف>" [وفاة]
طلب واحد كل 1.5 ثانية، وبوكيل مُعرِّف، ويستأنف من مخبأ /tmp/dct-<id>.json. يكتب data/books/<id>.json وإدخال الفهرس،
مع رابط كل قصيدة في «pl». الرخصة غير معلومة وتُسجَّل كذلك مع العزو."""
import json, os, sys, time, urllib.parse, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
B = "https://api.poetry.dct.gov.ae/"
UA = {"User-Agent": "dawahlibrary-importer/1.0 (https://dawahlibrary.org)"}
def get(u):
    for t in range(6):
        try:
            time.sleep(1.5)
            return json.loads(urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=40).read().decode())
        except Exception as e:
            if t == 5: raise
            time.sleep(5 * (t + 1))
def main():
    bid, did, title, an = sys.argv[1:5]
    death = int(sys.argv[5]) if len(sys.argv) > 5 else None
    dk = urllib.parse.quote("%s-الديوان-الرئيسي" % did)
    cache = "/tmp/dct-%s.json" % bid
    C = json.load(open(cache, encoding="utf-8")) if os.path.exists(cache) else {}
    keys, pg = [], 1
    while True:
        j = get(B + "diwans/%s/Poems?pageSize=50&pageNumber=%d" % (dk, pg))["listOfPoems"]
        keys += [(i["key"], i["title"]) for i in j["items"]]
        if pg >= j["totalPages"]: break
        pg += 1
    for n, (k, t) in enumerate(keys):
        if k in C: continue
        p = get(B + "poems/" + urllib.parse.quote(k))
        C[k] = {"t": p["title"], "bahr": p.get("bahrName") or "", "v": [(v.get("partA") or "").strip() + (" … " + v["partB"].strip() if v.get("partB") else "") for v in p["verses"]]}
        if n % 20 == 0: json.dump(C, open(cache, "w", encoding="utf-8"), ensure_ascii=False)
    json.dump(C, open(cache, "w", encoding="utf-8"), ensure_ascii=False)
    pages, pl, toc = [], [], []
    for k, _ in keys:
        c = C[k]
        if not c["v"]: continue
        pages.append("# %s\n\n%s%s" % (c["t"], ("(من %s)\n\n" % c["bahr"]) if c["bahr"] else "", "\n".join(c["v"])))
        pl.append("الموسوعة الشعرية https://poetry.dct.gov.ae/poems/" + urllib.parse.quote(k))
        toc.append({"t": c["t"], "p": len(pages)})
    s = json.dumps({"id": bid, "pages": pages, "toc": toc, "pl": pl}, ensure_ascii=False, separators=(",", ":"))
    open(os.path.join(ROOT, "data", "books", bid + ".json"), "w", encoding="utf-8").write(s)
    cp = os.path.join(ROOT, "data", "catalog.json")
    cat = json.load(open(cp, encoding="utf-8"))
    ex = next((a["id"] for a in cat["authors"] if a["name"] == an), None)
    aid = ex or "ad_dct_" + did
    if not ex: cat["authors"].append({"id": aid, "name": an, "col": "turath", "bio": "", **({"death": death} if death else {})})
    cat["books"] = [b for b in cat["books"] if b["id"] != bid]
    cat["books"].append({"id": bid, "title": title, "authorId": aid, "topicId": "t17", "col": "turath", "type": "book", "n": len(pages), "size": len(s.encode()),
        "source": "الموسوعة الشعرية (هيئة أبوظبي للثقافة والسياحة) https://poetry.dct.gov.ae/diwan/%s — الديوان الرئيسي، %d قصيدة؛ رابط كل قصيدة في صفحتها" % (urllib.parse.quote("%s-الديوان-الرئيسي" % did), len(pages)),
        "license": "غير معلومة (نص من الموسوعة الشعرية مع العزو)؛ شعر المؤلف في الملك العام", "added": time.strftime("%Y-%m-%d")})
    cat["version"] = int(time.time() * 1000)
    json.dump(cat, open(cp, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("%s: %d قصيدة" % (title, len(pages)))
main()
