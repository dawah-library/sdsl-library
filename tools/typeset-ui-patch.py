#!/usr/bin/env python3
"""رقعة تسمية «النسخة المعاد صفّها» — dawahlibrary.org (29 ديسمبر 2026، إصدار ٢).

مبنية على `app.js` من فرع main حرفيًا: 548,090 بايت، md5 48c89119619c20b002035177a44a0a58
(سُحب من المستودع 2026-12-29T13:48Z). أسماء الملف: الكتاب `b`، وحالة الحجب `tg`،
وطريقة العرض `pv`، والصفحة `p`. الإصدار الأول بُني على نسخة الموقع الحي (466,297 بايت)
فلم تنطبق سياقاته؛ هذا الإصدار يستبدله.

الغرض: كتاب مصدره PDF نصي معاد صفّه لا مسحٌ للطبعة. عرضُه خلف زر اسمه «المصورة»
يقول للزائر ما ليس صحيحًا. هذه الرقعة تجعل الواجهة تقول الحقيقة لكل كتاب في فهرسه
`typeset: true`، وتترك كل كتاب آخر كما هو حرفًا بحرف.

اثنا عشر تعديلًا (أحد عشر في app.js وواحد في style.css)، كل واحد بسياقه الفريد؛ السكربت يتحقق أن كل نص قديم يظهر مرة واحدة
بالضبط، وإن اختلف العدد توقف بلا كتابة:

  ١) سطر ظاهر أعلى صفحة الكتاب: هذه النسخة معاد صفّها… لا مسحًا للطبعة.
  ٢) زر طريقة العرض: «المصورة» ← «النسخة المعاد صفّها» (وتبقى علامة القفل للأعضاء).
  ٣) زر «معًا» يُحذف من طريقة العرض لهذه الكتب.
  ٤) زر الترويسة «النص والمصورة معًا» يُخفى لهذه الكتب.
  ٥) زر الشريط السفلي (الجوال): «المصورة» ← «المعاد صفّها».
  ٦) ملاحظة الصفحة المشوّشة: «اقرأها من المصورة» ← «اقرأها من النسخة المعاد صفّها».
  ٧) حالة القارئ المحفوظة: `both` تُقيَّد إلى `pdf` لهذه الكتب.
  ٨–٩) تسميتان لقارئ الشاشة تصيران محايدتين (تصلحان للمسح وللمعاد صفّه).
  ١٠) إشعار التنزيل: «الكتاب المصور (PDF)» ← «نسخة الكتاب (PDF نصي)».
  ١١) تذييل الصفحة: «ص N في المطبوع» ← «ص N في هذه النسخة» (أرقام الصفحات أرقام النسخة المعاد صفّها).
  ١٢) في style.css: زرّ طريقة العرض لا ينكسر على سطرين، والوعاء يتّسع للوسم الأطول.

الاستعمال في جذر المستودع:
    python3 dawah-typeset-ui-patch.py --check   # الحالة بلا كتابة
    python3 dawah-typeset-ui-patch.py           # يطبّق
    node --check app.js                         # بعده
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
        "${tg?tgateNote(b):b.pdf?",
        "${b.typeset?'" + NOTE + "':\"\"}${tg?tgateNote(b):b.pdf?",
    ),
    (
        "٢ · زر طريقة العرض: المصورة ← النسخة المعاد صفّها",
        '["pdf",pvOpen(b)?"المصورة":"المصورة 🔒"]',
        '["pdf",b.typeset?(pvOpen(b)?"النسخة المعاد صفّها":"النسخة المعاد صفّها 🔒"):(pvOpen(b)?"المصورة":"المصورة 🔒")]',
    ),
    (
        "٣ · حذف زر «معًا» من طريقة العرض لهذه الكتب",
        '["both",pvOpen(b)?"معًا":"معًا 🔒"]]',
        '["both",pvOpen(b)?"معًا":"معًا 🔒"]].filter(it=>!(b.typeset&&it[0]==="both"))',
    ),
    (
        "٤ · إخفاء «النص والمصورة معًا» من الترويسة",
        '${b.pdf?\'<button class="btn nf" data-act="pv" data-pv="both">النص والمصورة معًا</button>\':""}',
        '${b.pdf&&!b.typeset?\'<button class="btn nf" data-act="pv" data-pv="both">النص والمصورة معًا</button>\':""}',
    ),
    (
        "٥ · زر الشريط السفلي",
        'pv==="text"?"المصورة":"النص"',
        'pv==="text"?(b.typeset?"المعاد صفّها":"المصورة"):"النص"',
    ),
    (
        "٦ · ملاحظة الصفحة المشوّشة",
        "data-pv=\"pdf\">اقرأها من المصورة</button>':'سجّل الدخول لقراءتها من المصورة.'",
        "data-pv=\"pdf\">اقرأها من '+(b.typeset?\"النسخة المعاد صفّها\":\"المصورة\")+'</button>':'سجّل الدخول لقراءتها من '+(b.typeset?\"النسخة المعاد صفّها\":\"المصورة\")+'.'",
    ),
    (
        "٧ · تقييد «معًا» المحفوظة في حالة القارئ",
        'let pv=b.pdf&&pvOpen(b)?(tg?"pdf":(S.pv||"text")):"text";',
        'let pv=b.pdf&&pvOpen(b)?(tg||(b.typeset&&S.pv==="both")?"pdf":(S.pv||"text")):"text";',
    ),
    (
        "٨ · تسمية قارئ الشاشة للحوار",
        '"aria-label","النسخة المصورة بملء الشاشة"',
        '"aria-label","عارض الصفحات بملء الشاشة"',
    ),
    (
        "٩ · تسمية قارئ الشاشة للزر",
        'aria-label="عرض المصورة بملء الشاشة"',
        'aria-label="عرض الصفحة بملء الشاشة"',
    ),
    (
        "١١ · تذييل الصفحة: «في المطبوع» ← «في هذه النسخة»",
        'b.refEd&&b.refEd.ok?" في الطبعة المرجعية"+(b.refEd.ed?" ("+esc(b.refEd.ed)+")":""):" في المطبوع"',
        'b.refEd&&b.refEd.ok?" في الطبعة المرجعية"+(b.refEd.ed?" ("+esc(b.refEd.ed)+")":""):(b.typeset?" في هذه النسخة":" في المطبوع")',
    ),
    (
        "١٠ · إشعار التنزيل",
        '"بدأ تنزيل الكتاب المصور (PDF). "',
        '(b.typeset?"بدأ تنزيل نسخة الكتاب (PDF نصي). ":"بدأ تنزيل الكتاب المصور (PDF). ")',
    ),
]


CSS_REPL = [
    (
        "١٢أ · منع كسر الوسم على سطرين",
        ".pvseg button{padding:6px 4px;font-size:.85rem}",
        ".pvseg button{padding:6px 4px;font-size:.85rem;white-space:nowrap}",
    ),
    (
        "١٢ب · توسيع وعاء طريقة العرض للوسم الأطول",
        ".pvseg{max-width:330px;margin:0 auto 12px}",
        ".pvseg{max-width:min(100%,380px);margin:0 auto 12px}",
    ),
]


def apply_file(path, repl, check):
    p = Path(path)
    if not p.exists():
        return None, "لم أجد %s" % p
    src = p.read_text(encoding="utf-8")
    out, todo, done = src, [], []
    for label, old, new in repl:
        if new in out:
            done.append(label)
            continue
        c = out.count(old)
        if c != 1:
            sys.exit("توقّفت عند «%s» في %s: النص القديم وُجد %d مرة (المتوقع ١). لم أكتب شيئًا." % (label, p.name, c))
        out = out.replace(old, new)
        todo.append(label)
    if not check and todo:
        p.write_text(out, encoding="utf-8")
    return (len(done), len(todo), todo, done), None


def main():
    check = "--check" in sys.argv
    args = [a for a in sys.argv[1:] if not a.startswith("-")]
    app = args[0] if args else "app.js"
    css = args[1] if len(args) > 1 else "style.css"
    a, err = apply_file(app, REPL, check)
    if err:
        sys.exit(err + " — شغّل الأمر من جذر المستودع أو مرّر المسار.")
    c, cerr = apply_file(css, CSS_REPL, check)
    if cerr:
        print("تنبيه: %s — أضف تعديلي style.css يدويًا (انظر الورقة)." % cerr)
    for name, res in (("app.js", a), ("style.css", c)):
        if not res:
            continue
        done, todo, tlist, dlist = res
        if check:
            print("%s — مطبَّق: %d، معلّق: %d" % (name, done, todo))
        else:
            print("%s — كُتب: %d، مطبَّق سابقًا: %d" % (name, todo, done))
        for x in tlist:
            print("   " + ("· " if check else "✓ ") + x)
    if check:
        return
    print("الخطوة التالية: node --check app.js، ثم ارفع الإصدار في sw.js (وstyle.css داخل SHELL) ليصل الزوار.")


if __name__ == "__main__":
    main()
