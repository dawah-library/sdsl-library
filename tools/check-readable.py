#!/usr/bin/env python3
"""ملفات الواجهة تُحفظ في المستودع مقروءة؛ والضغط وقت النشر وحده (tools/build-sx.py).
سببه: في ٣١ ديسمبر ٢٠٢٦ كُتبت نسخة الموقع المضغوطة فوق أصل أربعة ملفات فضاعت تعليقاتها وتعطل فاحصان.
  python3 tools/check-readable.py        يخرج بـ 1 إن وُجد في الجذر ملف js كبير مضغوط"""
import glob, os, sys
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OK = {"config.js"}
bad = []
for f in sorted(glob.glob("*.js")):
    s = open(f, encoding="utf-8").read()
    # المضغوط بـesbuild: لا تعليق فيه ولا سطر مزاح يبدأ بعبارة، إلا ما داخل القوالب النصية
    if f in OK or len(s) < 8000: continue
    n = sum(1 for l in s.split("\n") if l.strip().startswith(("const ", "let ", "if ", "if(", "return", "//", "/*", "*", "function ", "async ", "}")))
    if n < 5: bad.append("%s (%d سطرًا، %d حرفًا)" % (f, s.count("\n"), len(s)))
if bad:
    print("::error::ملفات مضغوطة فوق الأصل المقروء: " + "، ".join(bad) + ". عدّل نسخة المستودع لا نسخة الموقع المنشورة؛ فالضغط يجري وقت النشر.")
    sys.exit(1)
print("ملفات الواجهة مقروءة كلها.")
