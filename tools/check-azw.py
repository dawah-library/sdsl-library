#!/usr/bin/env python3
"""حارس سياسة العزو (ق-٩٩، docs/azw-policy.md): العزو في أثناء الكلام علامة من azw.js وحدها، والرقم للتعليق.
يفشل إذا أنشأ ملف واجهة طريقة خاصة به. الاستعمال: python3 tools/check-azw.py"""
import glob, os, re, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
SKIP = {"azw.js"}
# الأرقام العلوية المأذون فيها: حواشي الكتب والمطبوعات
SUP_OK = {"app.js": "رقم حاشية الكتاب", "khutab.js": "حواشي الخطبة المطبوعة", "app-late.js": "تصدير الملاحظات المطبوع",
          "study.js": "تصدير البحث المطبوع", "sharh.js": "زر طي التعليق في موضعه، والتصدير المطبوع"}
bad = []
for f in sorted(glob.glob(os.path.join(R, "*.js")) + glob.glob(os.path.join(R, "majpress", "*.js"))):
    n = os.path.relpath(f, R)
    if n in SKIP: continue
    for i, l in enumerate(open(f, encoding="utf8"), 1):
        if "M5 5.5h10M5 8.3h10" in l and n not in ("app.js", "app-late.js"): bad.append((n, i, "أيقونة عزو منسوخة: استعمل AZW.mark أو citeBox"))
        if re.search(r"<sup\b", l) and n not in SUP_OK: bad.append((n, i, "رقم علوي <sup>: العزو علامة (AZW.mark أو citeBox)، والتعليق رقم بـ AZW.num"))
        for m in re.finditer(r"\.replace\(/[^/\n]*\\\[\\\[.{0,700}", l):
            if re.search(r"<a\b|<sup\b|<button\b", m[0]) and not re.search(r"AZW\.mark|citeBox|refBox|class=\"cit\"", m[0]): bad.append((n, i, "تحويل [[مرجع]] إلى رابط بغير AZW.mark أو citeBox"))
        if re.search(r'class="(?:srcn|khref|mwfn)\b', l): bad.append((n, i, "صنف عزو قديم"))
for n, i, t in bad: print(f"✗ {n}:{i} {t}")
print("سياسة العزو: " + ("مخالفات %d — docs/azw-policy.md" % len(bad) if bad else "سليمة"))
sys.exit(1 if bad else 0)
