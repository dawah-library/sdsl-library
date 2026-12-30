#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""بوابة الكتب المخفية: تُفرّغ نص كل كتاب hidden في شجرة النشر وتُسقط فهرسه.

تعمل من جذر شجرة النشر بعد جلبها (لا تعدّل المستودع: النشر نسخة).
- data/books/<id>.json: pages ← نصوص فارغة بنفس العدد (يبقى n والبيانات الوصفية).
- data/idx/<id>.json: يُحذف من شجرة النشر (يبقى في المستودع).
يطبع ملخصًا للتدقيق ويخرج 1 إن تعذّر قراءة الفهرس (فشل مغلق).
"""
import json, sys, pathlib

root = pathlib.Path('.')
cat = root / 'data' / 'catalog.json'
if not cat.exists():
    print('::error::لا يوجد data/catalog.json'); sys.exit(1)
try:
    data = json.loads(cat.read_text(encoding='utf-8'))
    books = data['books'] if isinstance(data, dict) else data
    hidden = [b['id'] for b in books if isinstance(b, dict) and b.get('hidden') is True and b.get('id')]
except Exception as e:
    print('::error::تعذّر قراءة الفهرس: %r' % (e,)); sys.exit(1)

emptied = idx_removed = missing = 0
for bid in hidden:
    p = root / 'data' / 'books' / (bid + '.json')
    if p.exists():
        try:
            d = json.loads(p.read_text(encoding='utf-8'))
            pages = d.get('pages') or []
            had = sum(1 for x in pages if isinstance(x, str) and x.strip())
            if had:
                d['pages'] = [''] * len(pages)
                p.write_text(json.dumps(d, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
                emptied += 1
                print('hidden: emptied %s (%d non-empty pages)' % (bid, had))
        except Exception as e:
            print('::warning::تعذّر تفريغ %s: %r' % (bid, e))
    else:
        missing += 1
    q = root / 'data' / 'idx' / (bid + '.json')
    if q.exists():
        q.unlink(); idx_removed += 1

print('::notice::بوابة الكتب المخفية: %d كتابًا مخفيًا، فُرّغ %d، أُسقط %d فهرسًا، %d بلا ملف نص' % (len(hidden), emptied, idx_removed, missing))
