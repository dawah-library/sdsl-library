#!/usr/bin/env python3
"""فحص الروابط الداخلية: كل #/book/<id> و#/sharh/<id> مكتوب حرفيًا في الشيفرة أو البيانات
يجب أن يوجد في الفهرس أو في data/redirects.json (قديم -> جديد، أو null للمسحوب).
كما يتحقق أن أهداف الإحالات موجودة وأن الإحالات لا تدور. الخروج 1 عند وجود روابط جديدة مكسورة
(غير الواردة في tools/links-baseline.json). --update-baseline يكتب الخط الأساس. --list يطبع الكل."""
import json, os, re, sys
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SKIP = {"node_modules", ".git", "vols", "books", "held", "ocr-inbox", "pdf", "vendor", "idx", "audit"}
cat = json.load(open(f"{R}/data/catalog.json"))
ids = {b["id"] for b in cat["books"]}
try: ids |= {x["id"] for x in json.load(open(f"{R}/data/articles/index.json"))["items"]}
except Exception: pass
sets = {b.get("set") for b in cat["books"] if b.get("set")}
red = json.load(open(f"{R}/data/redirects.json")) if os.path.exists(f"{R}/data/redirects.json") else {"book": {}}
rb = red.get("book", {})
bad = []
_sw = open(f"{R}/sw.js", encoding="utf-8").read() if os.path.exists(f"{R}/sw.js") else ""
if len(_sw) < 5000 or "const V=" not in _sw: bad.append(("sw-js-broken", "sw.js", f"{len(_sw)} bytes"))
for k, v in rb.items():
    if v is not None and v not in ids: bad.append(("redirect-target", k, v))
    if k in ids: bad.append(("redirect-source-still-live", k, k))
sharh = {f[:-5] for f in os.listdir(f"{R}/data/shp") if f.endswith(".json") and not f.startswith("_")} | {"cmp"}  # مسار «مقارن الشروح» (#/sharh/cmp) لا مشروع
pat = re.compile(r"#/(book|sharh)/([A-Za-z][A-Za-z0-9_-]{2,})")
for d, ds, fs in os.walk(R):
    ds[:] = [x for x in ds if x not in SKIP]
    for f in fs:
        if not f.endswith((".js", ".json", ".html", ".md")) or f in ("catalog.json", "redirects.json", "links-baseline.json", "check-links.py"): continue
        p = os.path.join(d, f)
        if os.path.getsize(p) > 3_000_000: continue
        try: t = open(p, encoding="utf-8").read()
        except Exception: continue
        for m in pat.finditer(t):
            kind, i = m.groups()
            if i.endswith(("-", "_")) or t[m.end():m.end()+1] == "$": continue
            ok = (i in ids or i in sets or i in rb) if kind == "book" else (i in sharh or i in rb)
            if not ok: bad.append((kind, os.path.relpath(p, R), i))
bad = sorted(set(bad))
bp = f"{R}/tools/links-baseline.json"
base = {tuple(x) for x in json.load(open(bp))} if os.path.exists(bp) else set()
if "--update-baseline" in sys.argv:
    json.dump(sorted(bad), open(bp, "w"), ensure_ascii=False, indent=0); print("baseline", len(bad)); sys.exit(0)
new = [b for b in bad if tuple(b) not in base]
print(f"books in catalog: {len(ids)}; redirects: {len(rb)}; broken total: {len(bad)}; new: {len(new)}")
for b in (bad if "--list" in sys.argv else new): print(" ", *b)
sys.exit(1 if new else 0)
