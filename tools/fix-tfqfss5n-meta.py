#!/usr/bin/env python3
# يكمل تصحيح كتلة tfqfss5n: بعد تصحيح العنوان، يبقى trt و source و vol محمولة على مدخل الجار.
# السبب: ملف كل طبقة هو 00k والوسم يطابقه، لكن trt/source/vol كُتبت بترقيم الدرس القديم.
# الحل: تدوير (trt, source, vol) دورة واحدة بين الثمانية حتى يطابق كل مدخل ملفه الصوتي.
import json, re, sys, os
path = "data/catalog.json"
apply = "--apply" in sys.argv
data = json.load(open(path, encoding="utf-8"))
arr = data if isinstance(data, list) else data.get("books", [])
by_id = {b.get("id"): b for b in arr}
ORDER = ["tfqfss5n002","tfqfss5n003","tfqfss5n004","tfqfss5n005","tfqfss5n006","tfqfss5n007","tfqfss5n008","tfqfss5n009"]
missing = [i for i in ORDER if i not in by_id]
if missing:
    print("ناقص:", missing); sys.exit(1)
# donor لكل مدخل = المدخل الذي يحمل حاليًا نص ملفه
donor = {ORDER[i]: ORDER[(i+1) % len(ORDER)] for i in range(len(ORDER))}
changes = []
for tid in ORDER:
    t = by_id[tid]; d = by_id[donor[tid]]
    new_trt = d.get("trt"); new_src = d.get("source"); new_vol = d.get("vol")
    _u = (t.get("trsrc") or [""])[0]
    m = re.search(r'^(\d{3})-', _u.rsplit("/", 1)[-1])
    file_no = int(m.group(1)) if m else None
    src_no = None
    ms = re.search(r'(\d{3})-', new_src or "")
    if ms: src_no = int(ms.group(1))
    ok = (file_no is not None and src_no == file_no)
    changes.append((tid, t.get("vol"), new_vol, (t.get("trt") or "")[:38], (new_trt or "")[:38], file_no, src_no, ok))
for c in changes:
    print("%s vol %s->%s | trt %r -> %r | ملف %s مصدر %s %s" % (c[0], c[1], c[2], c[3], c[4], c[5], c[6], "OK" if c[7] else "FAIL"))
if not all(c[7] for c in changes):
    print("توقف: تدوير لا يطابق أرقام الملفات"); sys.exit(2)
if not apply:
    print("(تجربة — أضف --apply)"); sys.exit(0)
SNAP = {tid: {"trt": by_id[donor[tid]].get("trt"), "source": by_id[donor[tid]].get("source"), "vol": by_id[donor[tid]].get("vol")} for tid in ORDER}
for tid in ORDER:
    t = by_id[tid]
    t["trt"] = SNAP[tid]["trt"]; t["source"] = SNAP[tid]["source"]; t["vol"] = SNAP[tid]["vol"]
tmp = path + ".tmp"
with open(tmp, "w", encoding="utf-8") as f:
    json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
os.replace(tmp, path)
print("كُتب", path)
