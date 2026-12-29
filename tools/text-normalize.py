#!/usr/bin/env python3
"""تطبيع نص عربي مستورد (OpenITI / المكتبة الشاملة / تراث) قبل التحزيم أو النشر.

العلة المقصودة: انقلاب لام-ألف في نصوص مولَّدة من HTML/PDF قديم، فيظهر «األ» بدل «الأ»،
و«اإل» بدل «الإ»، و«اآل» بدل «الآ»، مع مخلفات تخطيط مثل «|» و«ج 00ص000».

القاعدة متماثلة الخمول (idempotent): إصلاح المصلَح لا يغيّره، فلا ضرر من تشغيلها مرتين.

الاستعمال:
  python3 tools/text-normalize.py FILE...            # يطبّع في مكانه ويطبع ما غيّره
  python3 tools/text-normalize.py --check FILE...    # يقيس فقط بلا كتابة (يخرج 1 إن وجد شيئًا)
  python3 tools/text-normalize.py --stdout FILE      # يطبّع ويطبع الناتج
"""
import re
import sys

# انقلاب لام-ألف: الألف المهموزة قبل اللام بدل بعدها
LIG = [
    ("األ", "الأ"),
    ("اإل", "الإ"),
    ("اآل", "الآ"),
    ("األ", "الأ"),
]
# مخلفات تخطيط شائعة في تفريغ الشاملة/HTML
JUNK = [
    (re.compile(r"\|\s*\n"), "\n"),          # عمود جدول لاصق بنهاية السطر
    (re.compile(r"[ \t]*\|[ \t]*"), " "),    # أي عمود باقٍ داخل السطر
    (re.compile(r"ج\s*0*\d*\s*ص\s*0*\d*\s*\n"), ""),  # «ج 00ص000»
    (re.compile(r"[ \t]{2,}"), " "),
    (re.compile(r"\n{3,}"), "\n\n"),
]


def normalize(text):
    """يعيد (النص المطبَّع، إحصاء كل قاعدة)."""
    stats = {}
    for bad, good in LIG:
        n = text.count(bad)
        if n:
            stats["%s→%s" % (bad, good)] = stats.get("%s→%s" % (bad, good), 0) + n
            text = text.replace(bad, good)
    for rx, rep in JUNK:
        text, n = rx.subn(rep, text)
        if n:
            stats[rx.pattern] = n
    return text, stats


def main(argv):
    args = [a for a in argv[1:]]
    check = "--check" in args
    to_stdout = "--stdout" in args
    files = [a for a in args if not a.startswith("--")]
    if not files:
        print(__doc__.strip().splitlines()[0])
        return 2
    total = {}
    dirty = False
    for f in files:
        src = open(f, encoding="utf-8").read()
        out, stats = normalize(src)
        if stats:
            dirty = True
        for k, v in stats.items():
            total[k] = total.get(k, 0) + v
        if to_stdout:
            sys.stdout.write(out)
        elif check:
            print("%-40s %s" % (f, stats if stats else "نظيف"))
        else:
            if out != src:
                open(f, "w", encoding="utf-8").write(out)
            print("%-40s %s" % (f, stats if stats else "نظيف"))
    if total:
        print("المجموع:", total)
    return 1 if (check and dirty) else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
