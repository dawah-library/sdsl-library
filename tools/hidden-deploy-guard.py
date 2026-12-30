#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""حارس نشر: يفشل إن وُجد في شجرة النشر نص لكتاب مخفي (أو فهرسه) غير مفرَّغ.
يُشغَّل في cf-deploy قبل الرفع، من جذر المستودع:
    python3 tools/dawah-hidden-guard.py            # يفشل (رمز 1) عند وجود نص مخفي
    python3 tools/dawah-hidden-guard.py --warn      # يطبع التحذير فقط بلا فشل
القاعدة: كل معرّف في data/catalog.json عليه hidden:true يجب أن تكون صفحاته في
data/books/<id>.json فارغة كلها، وألا يوجد data/idx/<id>.json إلا إن كان فارغ المعنى (q فارغ).
"""
import json, sys, pathlib

warn = '--warn' in sys.argv
root = pathlib.Path('.')
cat = json.loads((root / 'data' / 'catalog.json').read_text(encoding='utf-8'))
hidden = [b['id'] for b in cat.get('books', []) if b.get('hidden')]
bad = []
for i in hidden:
    p = root / 'data' / 'books' / (i + '.json')
    if p.exists():
        try:
            d = json.loads(p.read_text(encoding='utf-8'))
            pages = d.get('pages') or []
            nonempty = sum(1 for x in pages if isinstance(x, str) and x.strip())
            if nonempty:
                bad.append(f'{i}: نص في {nonempty} صفحة')
        except Exception as e:
            bad.append(f'{i}: تعذر القراءة ({e})')
    q = root / 'data' / 'idx' / (i + '.json')
    if q.exists():
        try:
            d = json.loads(q.read_text(encoding='utf-8'))
            if (d.get('q') or []) or (d.get('toc') or []):
                bad.append(f'{i}: فهرس فيه مقتطفات')
        except Exception as e:
            bad.append(f'{i}: فهرس غير مقروء ({e})')
if bad:
    print('✗ كتب مخفية بنص أو فهرس منشور: %d' % len(bad))
    for x in bad[:20]:
        print('   ', x)
    sys.exit(0 if warn else 1)
print('✓ %d كتابًا مخفيًا: لا نص ولا فهرس منشور' % len(hidden))
