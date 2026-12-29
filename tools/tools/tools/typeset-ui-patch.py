#!/usr/bin/env python3
"""رقعة تسمية «النسخة المعاد صفّها» — dawahlibrary.org (29 ديسمبر 2026).

الغرض: كتاب مصدره PDF نصي معاد صفّه لا مسحٌ للطبعة. فإذا عُرض ملفه خلف زر اسمه
«المصورة» فقد قيل للزائر ما ليس صحيحًا: أن ما يراه تصويرُ المطبوع. هذه الرقعة
تجعل الواجهة تقول الحقيقة لكل كتاب في فهرسه `typeset: true`.

تسعة تعديلات على app.js، كل واحد بسياق فريد (يُتحقّق من uniqueness قبل الكتابة):

  ١) سطر تعريفي ظاهر أعلى صفحة الكتاب: «هذه النسخة معاد صفّها… لا مسحًا للطبعة».
  ٢) زر طريقة العرض: «المصورة» ← «النسخة المعاد صفّها» (وتبقى علامة القفل للأعضاء).
  ٣) زر «معًا» يُحذف من طريقة العرض لهذه الكتب (لا مقابلة مسح أصلًا).
  ٤) زر الترويسة «النص والمصورة معًا» يُخفى لهذه الكتب.
  ٥) زر الشريط السفلي: «المصورة» ← «المعاد صفّها».
  ٦) ملاحظة الصفحة المشوّشة: «اقرأها من المصورة» ← «اقرأها من النسخة المعاد صفّها».
  ٩) منع عرض «معًا» إن كان محفوظًا في حالة القارئ لهذه الكتب.
  ٧–٨) تسميتان لقارئ الشاشة في وضع ملء الشاشة تصيران محايدتين (تصلحان للمسح وللمعاد صفّه).

الاستعمال في جذر المستودع:
    python3 dawah-typeset-ui-patch.py            # يطبّق على app.js
    python3 dawah-typeset-ui-patch.py --check    # يعرض الحالة بلا كتابة
"""
import sys
from pathlib import Path

NOTE = (
    '<p class="note typeset">هذه النسخة <b>معاد صفّها</b> من نصّ الكتاب (PDF نصي)، '
    'وليست مسحًا للطبعة المطبوعة؛ وأرقام الصفحات أرقام هذه النسخة لا أرقام المطبوع.</p>'
)

REPL = [
    (
        "١ · سطر التعريف أعلى صفحة الكتاب",
        '  ${r?tgateNote(n):n.pdf?',
        '  ${n.typeset?\'' + NOTE + '\':""}${r?tgateNote(n):n.pdf?',
    ),
    (
        "٢ · زر طريقة العرض: المصورة ← النسخة المعاد صفّها",
        '["pdf",pvOpen(n)?"المصورة":"المصورة 🔒"]',
        '["pdf",n.typeset?(pvOpen(n)?"النسخة المعاد صفّها":"النسخة المعاد صفّها 🔒"):(pvOpen(n)?"المصورة":"المصورة 🔒")]',
    ),
    (
        "٣ · حذف زر «معًا» لهذه الكتب",
        '["both",pvOpen(n)?"معًا":"معًا 🔒"]]',
        '["both",pvOpen(n)?"معًا":"معًا 🔒"]].filter(I=>!(n.typeset&&I[0]==="both"))',
    ),
    (
        "٤ · إخفاء «النص والمصورة معًا» من الترويسة",
        '${e.pdf?\'<button class="btn nf" data-act="pv" data-pv="both">النص والمصورة معًا</button>\':""}',
        '${e.pdf&&!e.typeset?\'<button class="btn nf" data-act="pv" data-pv="both">النص والمصورة معًا</button>\':""}',
    ),
    (
        "٥ · زر الشريط السفلي",
        'l==="text"?"المصورة":"النص"',
        'l==="text"?(n.typeset?"المعاد صفّها":"المصورة"):"النص"',
    ),
    (
        "٦ · ملاحظة الصفحة المشوّشة",
        'data-pv="pdf">اقرأها من المصورة</button>\':"سجّل الدخول لقراءتها من المصورة."',
        'data-pv="pdf">اقرأها من \'+(n.typeset?"النسخة المعاد صفّها":"المصورة")+\'</button>\':"سجّل الدخول لقراءتها من "+(n.typeset?"النسخة المعاد صفّها":"المصورة")+"."',
    ),
    (
        "٩ · منع عرض «معًا» إن كان محفوظًا في حالة القارئ",
        'let l=n.pdf&&pvOpen(n)?r?"pdf":S.pv||"text":"text";',
        'let l=n.pdf&&pvOpen(n)?r?"pdf":n.typeset&&S.pv==="both"?"pdf":S.pv||"text":"text";',
    ),
    (
        "٧ · تسمية قارئ الشاشة للحوار",
        '"aria-label","النسخة المصورة بملء الشاشة"',
        '"aria-label","عارض الصفحات بملء الشاشة"',
    ),
    (
        "٨ · تسمية قارئ الشاشة للزر",
        'aria-label="عرض المصورة بملء الشاشة"',
        'aria-label="عرض الصفحة بملء الشاشة"',
    ),
]


def main():
    check = "--check" in sys.argv
    args = [a for a in sys.argv[1:] if not a.startswith("-")]
    p = Path(args[0] if args else "app.js")
    if not p.exists():
        sys.exit("لم أجد %s — شغّل الأمر من جذر المستودع أو مرّر المسار." % p)
    src = p.read_text(encoding="utf-8")
    out, todo, done = src, [], []
    for label, old, new in REPL:
        if new in out:
            done.append(label)
            continue
        c = out.count(old)
        if c != 1:
            sys.exit("توقّفت: «%s» وُجد %d مرة (المتوقع ١). لم أكتب شيئًا." % (label, c))
        out = out.replace(old, new)
        todo.append(label)
    if check:
        print("مطبَّق: %d، معلّق: %d" % (len(done), len(todo)))
        for x in done:
            print("  ✓", x)
        for x in todo:
            print("  ·", x)
        return
    if not todo:
        print("الرقعة مطبَّقة بالكامل سابقًا. لم ألمس الملف.")
        return
    p.write_text(out, encoding="utf-8")
    print("كُتب %s: %d تعديلًا." % (p, len(todo)))
    for x in todo:
        print("  ✓", x)
    print("الخطوة التالية: node --check app.js، ثم ارفع الإصدار في sw.js (V) ليصل الملف للزوار.")


if __name__ == "__main__":
    main()
