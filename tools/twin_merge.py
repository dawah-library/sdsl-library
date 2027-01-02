#!/usr/bin/env python3
"""كتاب رُفع مرتين: تبقى النسخة الأجود وتُخفى الأخرى بلا حذف، وروابطها تفتح على الصفحة نفسها في الباقية.

لا يقبل إلا نسختين لمؤلف واحد، بعدد صفحات واحد، ونصهما متطابق صفحةً بصفحة (٨٥٪ فأكثر).
ولا يُخفى شيء إلا بموافقة المدير. والتراجع بإزالة hidden وmergedInto وmergedSame من سجل النسخة في data/catalog.json.
الاستعمال: python3 tools/twin_merge.py <الباقية>:<المخفاة> [--check]"""
import datetime, difflib, json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def pages(i):
    p = next(p for p in ("vols/%s.json" % i, "data/books/%s.json" % i) if os.path.exists(os.path.join(ROOT, p)))
    return json.load(open(os.path.join(ROOT, p), encoding="utf-8"))["pages"]


def words(t): return re.sub("[^ء-ي]+", " ", re.sub("[ً-ْٰ]", "", t)).split()


def main():
    keep, drop = sys.argv[1].split(":"); p = os.path.join(ROOT, "data/catalog.json"); cat = json.load(open(p, encoding="utf-8")); B = {b["id"]: b for b in cat["books"]}
    k, d = B[keep], B[drop]
    if keep == drop or k.get("hidden"): sys.exit("النسخة الباقية مخفية أو هي المخفاة نفسها.")
    if k["authorId"] != d["authorId"]: sys.exit("المؤلفان مختلفان.")
    x, y = pages(keep), pages(drop)
    if len(x) != len(y): sys.exit("عدد الصفحات مختلف: %d و%d" % (len(x), len(y)))
    r = [difflib.SequenceMatcher(None, words(a), words(b), autojunk=False).ratio() for a, b in zip(x, y)]; m = sum(r) / len(r)
    print("التطابق %.1f٪ في %d صفحة" % (m * 100, len(r)))
    if m < .85: sys.exit("النصان مختلفان؛ لا دمج.")
    if "--check" in sys.argv: return
    for t in d.get("tags") or []:
        if t not in k.setdefault("tags", []): k["tags"].append(t)
    d.update(hidden=True, mergedInto=keep, mergedSame=1); cat["version"] = int(datetime.datetime.now().timestamp() * 1000)
    json.dump(cat, open(p, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":")); print("بقي «%s» وأُخفي %s" % (k["title"], drop))


if __name__ == "__main__": main()
