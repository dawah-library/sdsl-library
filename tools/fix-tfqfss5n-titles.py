#!/usr/bin/env python3
# تصحيح عناوين الدروس الثمانية في سلسلة «شرح فقه السنة» (كتلة 5n).
# السبب: رقم الدرس في العنوان أقل بدريجة من رقم وسم الملف الصوتي؛ الصواب عنوان = وسم + 137.
# لا يمسّ النصوص ولا الملفات ولا trsrc. يُشغَّل من جذر المستودع: python3 tools/fix-tfqfss5n-titles.py [--apply]
import json, sys, os

MAP = {  # id -> (العنوان الحالي المتوقع، العنوان الصحيح)
    "tfqfss5n009": ("شرح فقه السنة — الدرس 146", "شرح فقه السنة — الدرس 139"),
    "tfqfss5n002": ("شرح فقه السنة — الدرس 139", "شرح فقه السنة — الدرس 140"),
    "tfqfss5n003": ("شرح فقه السنة — الدرس 140", "شرح فقه السنة — الدرس 141"),
    "tfqfss5n004": ("شرح فقه السنة — الدرس 141", "شرح فقه السنة — الدرس 142"),
    "tfqfss5n005": ("شرح فقه السنة — الدرس 142", "شرح فقه السنة — الدرس 143"),
    "tfqfss5n006": ("شرح فقه السنة — الدرس 143", "شرح فقه السنة — الدرس 144"),
    "tfqfss5n007": ("شرح فقه السنة — الدرس 144", "شرح فقه السنة — الدرس 145"),
    "tfqfss5n008": ("شرح فقه السنة — الدرس 145", "شرح فقه السنة — الدرس 146"),
}

path = "data/catalog.json"
apply = "--apply" in sys.argv
data = json.load(open(path, encoding="utf-8"))
arr = data if isinstance(data, list) else data.get("books", [])
by_id = {b.get("id"): b for b in arr if isinstance(b, dict)}

changed, skipped = [], []
for bid, (old, new) in MAP.items():
    b = by_id.get(bid)
    if not b:
        skipped.append((bid, "غير موجود"))
        continue
    cur = b.get("title")
    if cur == new:
        skipped.append((bid, "مصحّح سابقًا"))
    elif cur != old:
        skipped.append((bid, "عنوان غير متوقع: %r" % (cur,)))
    else:
        b["title"] = new
        changed.append((bid, old, new))

for c in changed:
    print("CHANGE %s: %s -> %s" % c)
for s in skipped:
    print("SKIP   %s: %s" % s)
print("إجمالي التغييرات: %d" % len(changed))

if not apply:
    print("(تجربة بلا كتابة — أضف --apply للتنفيذ)")
    sys.exit(0)
if not changed:
    print("لا شيء لكتابته.")
    sys.exit(0)
tmp = path + ".tmp"
with open(tmp, "w", encoding="utf-8") as f:
    json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
os.replace(tmp, path)
print("كُتب %s" % path)
