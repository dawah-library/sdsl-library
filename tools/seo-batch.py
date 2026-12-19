#!/usr/bin/env python3
"""دفعات فتح الصفحات الداخلية للفهرسة بالتدريج (مالك 55344813): data/seo/open-batches.json = {"batches":[{"name":..,"ids":[..]}]}.
يولّد: sitemap-open-N.xml (صفحات الكتب المفتوحة في الدفعة) وكتلة Allow لـ robots.txt (يُلصقها يدويًّا ضمن مقطع # OPEN-BATCHES).
الصفحات الداخلية للكتب المقفلة (مصورات الأعضاء) لا تدخل أبدًا: يُستبعد أي كتاب hidden أو demo. لا يحذف شيئًا."""
import json, os, re
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
cat = {b["id"]: b for b in json.load(open(os.path.join(R, "data/catalog.json"), encoding="utf-8"))["books"]}
B = json.load(open(os.path.join(R, "data/seo/open-batches.json"), encoding="utf-8"))["batches"]
allow = []
for i, b in enumerate(B, 1):
    urls = []
    for bid in b["ids"]:
        bk = cat.get(bid)
        if not bk or bk.get("hidden") or bk.get("demo"): continue
        n = bk.get("n") or bk.get("imgN") or 1
        allow.append("Allow: /book/%s/" % bid)
        for p in range(1, int(n) + 1): urls.append("<url><loc>https://dawahlibrary.org/book/%s/%d</loc></url>" % (bid, p))
    open(os.path.join(R, "sitemap-open-%d.xml" % i), "w", encoding="utf-8").write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "\n".join(urls) + "\n</urlset>\n")
    print("دفعة", i, b["name"], "كتب", len(b["ids"]), "صفحات", len(urls))
print("\n".join(allow))
