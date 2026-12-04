#!/usr/bin/env python3
"""سحب كتاب أو نقله آليًّا: python3 tools/retire-book.py <id> [--to <newid>]
يضيف إحالة في data/redirects.json (null = مسحوب)، ويحذف الكتاب من الفهرس، ويحوّل الروابط إلى الجديد
أو يحذف العناصر المشيرة إليه من ملفات data (ما عدا books وvols)، ثم يرفع version. بعدها شغّل tools/check-links.py."""
import json, os, sys, time
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
bid = sys.argv[1]; to = sys.argv[sys.argv.index("--to") + 1] if "--to" in sys.argv else None
def dump(p, o): open(p, "w", encoding="utf-8").write(json.dumps(o, ensure_ascii=False, separators=(",", ":")))
def walk(o):
    if isinstance(o, str):
        if to: return o.replace("#/book/" + bid, "#/book/" + to) if o != bid else to
        return o
    if isinstance(o, list):
        out = []
        for x in o:
            if not to and (x == bid or (isinstance(x, dict) and any(v == bid or (isinstance(v, str) and v.startswith("#/book/" + bid)) for v in x.values()))): continue
            out.append(walk(x))
        return out
    if isinstance(o, dict):
        if not to: o = {k: v for k, v in o.items() if k != bid}
        return {k: walk(v) for k, v in o.items()}
    return o
cp = f"{R}/data/catalog.json"; c = json.load(open(cp))
c["books"] = [b for b in c["books"] if b["id"] != bid]; c["version"] = int(time.time() * 1000); dump(cp, c)
rp = f"{R}/data/redirects.json"; r = json.load(open(rp)); r.setdefault("book", {})[bid] = to
for k, v in r["book"].items():
    if v == bid: r["book"][k] = to
dump(rp, r)
n = 0
for d, ds, fs in os.walk(f"{R}/data"):
    ds[:] = [x for x in ds if x not in ("books", "audit", "idx")]
    for f in fs:
        p = os.path.join(d, f)
        if not f.endswith(".json") or p in (cp, rp) or os.path.getsize(p) > 5_000_000: continue
        t = open(p, encoding="utf-8").read()
        if bid not in t: continue
        try: o = json.loads(t)
        except Exception: continue
        new = json.dumps(walk(o), ensure_ascii=False, separators=(",", ":"))
        if new != json.dumps(o, ensure_ascii=False, separators=(",", ":")): dump(p, json.loads(new)); n += 1
print("retired", bid, "->", to, "; files updated:", n)
