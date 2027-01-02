#!/usr/bin/env python3
"""فحص «شرح صحيح مسلم: تعليقات الشيخ ياسر برهامي»: لكل رقم في الصفحة تعليقه، ولا رقم في الحاشية بلا موضع، ولا بقايا ترميز."""
import glob, json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); D = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")
cat = {b["id"]: b for b in json.load(open(os.path.join(ROOT, "data", "catalog.json"), encoding="utf-8"))["books"]}
# سجلات تنتظر الدمج (tools/sharh_std.py register) تُفحص كأنها في الفهرس
PD = os.path.join(ROOT, "data", "sharh-std-pending.json")
for b in (json.load(open(PD, encoding="utf-8")) if os.path.exists(PD) else []):
    cat.setdefault(b["id"], b); f = os.path.join(ROOT, "vols", b["id"] + ".json")
    if os.path.exists(f) and os.path.getsize(f) == b.get("size"): cat[b["id"]] = dict(cat[b["id"]], **{k: b[k] for k in ("n", "fnCount") if k in b})
err = []; tot = 0
for f in sorted(glob.glob(os.path.join(ROOT, "vols", "burhamimuslim-v*.json"))):
    b = json.load(open(f, encoding="utf-8")); c = cat.get(b["id"]); n = 0
    if not c: err.append(b["id"] + " ليس في الفهرس"); continue
    if len(b["pages"]) != c["n"] or c["n"] != c.get("imgN", c["n"]): err.append(b["id"] + ": عدد الصفحات لا يوافق المصورة")
    for i, t in enumerate(b["pages"]):
        m = re.split(r"\n_{4,}\n", t, maxsplit=1); w = "%s ص %d" % (b["id"], i + 1)
        if t.startswith("______\n"): m = ["", t.split("\n", 1)[1]]
        notes = [int(x.translate(D)) for x in re.findall(r"(?m)^\(([٠-٩]+)\) ", m[1])] if len(m) > 1 else []
        # رقم الموضع: بعد مسافة، ولا يتبع رقم حديث ولا يكون داخل كلام
        refs = [int(x.translate(D)) for l in m[0].split("\n") for x in re.findall(r"(?<=\S) \(([٠-٩]{1,2})\)(?=[\s».،؛:)\]}؟!\"]|$)", re.sub(r"^%% [٠-٩]+ - \([٠-٩]+\)", "%%", l))]
        # أرقام المواضع متتابعة من ١، ولكل منها تعليقه بترتيبه (وقد يكون داخل التعليق قائمة مرقمة للشيخ أو نقل بحواشيه)
        if refs != list(range(1, len(refs) + 1)): err.append(w + ": أرقام المواضع %s" % refs)
        it = iter(notes)
        if not all(r in it for r in refs): err.append(w + ": المواضع %s والتعليقات %s" % (refs, notes))
        if not t.strip(): err.append(w + ": بلا نص")
        if re.search("[\ue000\x01□�]", t): err.append(w + ": بقايا ترميز")
        if "المطبعة العامرة" in m[0]: err.append(w + ": خاتمة الناشر في متن مسلم")
        n += len(refs)
    if n != c.get("fnCount", 0): err.append("%s: التعليقات %d والمسجل %d" % (b["id"], n, c.get("fnCount", 0)))
    tot += n
print("\n".join(err[:40]) or "سليم: %d تعليقًا، كل منها في موضعه" % tot); sys.exit(bool(err))
