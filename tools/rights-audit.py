#!/usr/bin/env python3
"""مراجعة حقوق كتب مكتبة الدعوة (إطار الحوكمة docs/governance.md، القسم ٤).

يقارن الفهرس (data/catalog.json: حقلا license وsource لكل كتاب) بسجل الحقوق (data/rights.json لكل مؤلف أو جهة)،
ويكتب docs/rights-report.md: كم كتابًا إذنه ثابت، وكم ينتظر، وكم لم يُطلب، وما يحتاج قرارًا عاجلًا
(كتب بيان رخصتها «يلزم إذن»، وكتب مؤلف رُفض طلبه). ويضيف إلى السجل كل مؤلف جديد في مكتبة الدعوة بحالة unknown.
بلا شبكة ولا مفاتيح. الاستعمال: python3 tools/rights-audit.py
"""
import json, os, collections, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
AR = str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩")
LAB = {"granted": "إذن ثابت", "pending": "طُلب ولم يُرد", "unknown": "لم يُطلب بعد", "refused": "رُفض"}


def main():
    cat = json.load(open("data/catalog.json", encoding="utf-8"))
    reg = json.load(open("data/rights.json", encoding="utf-8"))
    A = {a["id"]: a.get("name", "").replace("⁩", "").strip() for a in cat.get("authors", [])}
    books = [b for b in cat["books"] if b.get("col") == "dawah" and not b.get("demo")]
    cnt = collections.Counter(b["authorId"] for b in books)
    changed = False
    for k, v in cnt.items():
        e = reg["authors"].get(k)
        if not e:
            reg["authors"][k] = {"name": A.get(k, k), "books": v, "status": "unknown", "evidence": "", "by": "", "date": ""}
            changed = True
        elif e.get("books") != v:
            e["books"] = v
            changed = True
    if changed:
        reg["updated"] = datetime.date.today().isoformat()
        with open("data/rights.json", "w", encoding="utf-8") as f:
            json.dump(reg, f, ensure_ascii=False, indent=1)
            f.write("\n")
    by = collections.Counter()
    for k, v in cnt.items():
        by[reg["authors"][k].get("status", "unknown")] += v
    need = [b for b in books if "يلزم إذن" in (b.get("license") or "")]
    refused = [b for b in books if reg["authors"].get(b["authorId"], {}).get("status") == "refused" and not b.get("hidden")]
    L = ["# تقرير حقوق كتب مكتبة الدعوة", "",
         "يولّده `tools/rights-audit.py` من `data/catalog.json` و`data/rights.json`؛ آخر توليد %s." % datetime.date.today().isoformat().translate(AR), "",
         "## الخلاصة", "", "| الحالة | عدد الكتب |", "|---|---|"]
    for s in ("granted", "pending", "unknown", "refused"):
        L.append("| %s | %s |" % (LAB[s], str(by.get(s, 0)).translate(AR)))
    L += ["| **المجموع** | **%s** |" % str(len(books)).translate(AR), "", "## يحتاج قرارًا عاجلًا", ""]
    if refused:
        L.append("- كتب مؤلف رُفض طلبه وما زالت ظاهرة (تُحجب بالحقل hidden في الفهرس): " + "، ".join("«%s»" % b["title"] for b in refused))
    if need:
        L.append("- كتب بيان رخصتها «يلزم إذن المؤلف أو الجمعية قبل النشر العام»: " + "، ".join("«%s» (%s)" % (b["title"], A.get(b["authorId"], "")) for b in need))
    if not refused and not need:
        L.append("- لا شيء.")
    L += ["", "## المؤلفون والجهات", "", "| المؤلف أو الجهة | كتبه | الحالة | بيان الإذن |", "|---|---|---|---|"]
    for k, e in sorted(reg["authors"].items(), key=lambda kv: -kv[1].get("books", 0)):
        if k in cnt:
            L.append("| %s | %s | %s | %s |" % (e["name"], str(cnt[k]).translate(AR), LAB.get(e.get("status"), e.get("status")), e.get("evidence") or "—"))
    open("docs/rights-report.md", "w", encoding="utf-8").write("\n".join(L) + "\n")
    print("مكتبة الدعوة %d كتابًا: %s" % (len(books), dict(by)))


if __name__ == "__main__":
    main()
