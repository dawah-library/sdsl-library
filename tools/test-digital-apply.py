#!/usr/bin/env python3
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import digital_apply as A
t = A.prep('<span data-type="title" id=toc-5>[الفصل الأول]</span>\nقال \ufdff: ﴿آية﴾ [الحج: ٧٥] (الحج: ٧٥) . ثم [النساء: ٢] (رواه مسلم)')
assert t.startswith("# الفصل الأول\n") and "عز وجل" in t and t.count("الحج") == 1 and "(رواه مسلم)" in t, t
assert A.tidy(["نص\n# باب\n____\n(1) ح", "", "كلام"]) == ["نص\n____\n(1) ح", "", "# باب\nكلام"]
assert A.dedup("# الفصل الأول توحيد\n# المبحث الأول معناه\nالفصل الأول: توحيد المبحث الأول: معناه والعقل") == "# الفصل الأول توحيد\n# المبحث الأول معناه\nوالعقل"
assert A.dedup("# الباب الرابع الصلاة\nالباب الرابع\nالصلاة. روى مسلم\nثم") == "# الباب الرابع الصلاة\nروى مسلم\nثم" and A.dedup("# باب\nكلام آخر") == "# باب\nكلام آخر"
R = lambda n, h, x: {"n": n, "hit": h, "text": x}
sh = {"pages": ["خام", "خام٢", "مدققة", ""], "lite": [0, 1, 3], "unrev": [0, 1, 3], "toc": []}
assert A.merge(sh, [R(40, .9, "# باب\nصحيح"), R(40, .3, "لا يوافق"), R(40, .9, "لا يمس"), R(0, 0, "")], 7) == [0, 3]
assert sh["pages"] == ["# باب\nصحيح", "خام٢", "مدققة", ""] and sh["lite"] == [1] and sh["toc"] == [{"t": "باب", "p": 1}] and "1" not in sh["dverified"]
from digital_place import key
K = set(map(key, "الكلام الذي سقط من النسخة الأخرى كله هنا وهذا موجود".split()))
assert A.missing("وهذا موجود الكلام الذي سقط من النسخة الأخرى", "وهذا موجود", K) and not A.missing("وهذا موجود قغس ضثق", "وهذا موجود", K)
assert not A.missing("سقط الكتاب من النسخة الاخري كله", "بدء سقة الكتب من النسج الاخرة ختم", set(map(key, "سقط الكتاب من النسخة الأخرى كله".split())))  # قراءة مشوهة لا سقط
print("النص الرقمي: كل الفحوص ناجحة")
