#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""حارس تمرير نصوص الكتب المخفية إلى R2: لا يرفع فراغًا فوق نص، ولا يعلن سلامة عند فقدان كائن.

التشغيل من جذر المستودع (داخل cf-deploy قبل الرفع):
    python3 tools/dawah-r2-manifest-guard.py --manifest manifest.json --r2-keys r2keys.txt [--replace id1,id2] [--warn]

المدخلات:
  data/catalog.json          قائمة المخفية (hidden:true)
  data/books/<id>.json       ما في شجرة النشر
  --manifest                 مانيفست المخزن books/_manifest.json كما هو فيه: {"books":{"<id>":{...}}}
  --r2-keys                  ملف نصي: مفتاح في كل سطر (books/<id>.json) للكائنات الموجودة فعلًا في R2

القرارات (R2 مصدر الحقيقة بعد أول استيراد — والقاعدة الحاكمة: لا يُرفع شيء فوق كائن موجود إلا بأمر):
  نص  + لا كائن + لا مانيفست        → UPLOAD   استيراد أول
  نص  + لا كائن + في المانيفست      → LOST     توقف صاخب (كائن ضاع)
  نص  + كائن                        → SKIP     R2 أحدث؛ نسخة المستودع قديمة (تُفرَّغ في النشر). للاستبدال: --replace <id>
  فارغ/مفقود + كائن                 → SKIP     الحال الطبيعي بعد التفريغ
  فارغ/مفقود + لا كائن + في المانيفست → LOST    توقف صاخب
  غير ذلك                           → SKIP     (محذوف عمدًا أو لم يُستورد)
يفشل (رمز 1) عند أي CONFLICT أو LOST، ما لم يُذكر --warn.
"""
import json, sys, pathlib, argparse

ap = argparse.ArgumentParser()
ap.add_argument('--manifest', required=True)
ap.add_argument('--r2-keys', required=True)
ap.add_argument('--replace', default='')
ap.add_argument('--catalog', default='data/catalog.json')
ap.add_argument('--books', default='data/books')
ap.add_argument('--warn', action='store_true')
a = ap.parse_args()

cat = json.loads(pathlib.Path(a.catalog).read_text(encoding='utf-8'))
hidden = sorted(b['id'] for b in cat.get('books', []) if b.get('hidden'))
man = json.loads(pathlib.Path(a.manifest).read_text(encoding='utf-8')) if pathlib.Path(a.manifest).exists() else {}
mbooks = set((man.get('books') or {}).keys())
keys = set(x.strip() for x in pathlib.Path(a.r2_keys).read_text(encoding='utf-8').splitlines() if x.strip())
replace = set(x.strip() for x in a.replace.split(',') if x.strip())

def repo_state(i):
    p = pathlib.Path(a.books) / (i + '.json')
    if not p.exists():
        return 'missing'
    try:
        d = json.loads(p.read_text(encoding='utf-8'))
    except Exception:
        return 'text'          # ملف غير مقروء: عاملْه كنص حتى لا يُمرَّر خطأً
    pages = d.get('pages') or []
    return 'text' if any(isinstance(x, str) and x.strip() for x in pages) else 'empty'

rows, bad = [], 0
for i in hidden:
    rs = repo_state(i)
    has = ('books/%s.json' % i) in keys
    inm = i in mbooks
    if rs == 'text' and not has and not inm:
        dec = 'UPLOAD'
    elif rs == 'text' and not has and inm:
        dec = 'LOST'; bad += 1
    elif rs == 'text' and has:
        dec = 'UPLOAD(replace)' if i in replace else 'SKIP'
    elif rs != 'text' and has:
        dec = 'SKIP'
    elif rs != 'text' and not has and inm:
        dec = 'LOST'; bad += 1
    else:
        dec = 'SKIP'
    rows.append((i, rs, 'yes' if has else 'no', 'yes' if inm else 'no', dec))

print('%-22s %-8s %-8s %-9s %s' % ('الكتاب', 'المستودع', 'في R2', 'المانيفست', 'القرار'))
for r in rows:
    print('%-22s %-8s %-8s %-9s %s' % r)
up = [r[0] for r in rows if r[4].startswith('UPLOAD')]
print()
print('المخفي: %d | استيراد: %d | تخطٍّ: %d | مخالفات: %d' % (len(rows), len(up), sum(1 for r in rows if r[4] == 'SKIP'), bad))
if bad:
    print('✗ توقف: مخالفة واحدة تكفي. لا يُرفع شيء قبل حلّها.' + ('' if not a.warn else ' (--warn: لا فشل)'))
    sys.exit(0 if a.warn else 1)
print('✓ لا مخالفة: التمرير آمن.')
