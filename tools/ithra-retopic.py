#!/usr/bin/env python3
"""إعادة التصنيف الموضوعي لمواد المصادر الإثرائية المنشورة (col=ithra) بقواعد ١ ديسمبر،
وإخفاء الصفحات الملاحية والقانونية (h=1، إخفاء لا حذف). يشغَّل يدويًّا مرة، ويبقى مرجعًا."""
import json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from ithra_topics import topic, is_junk
ROOT = os.path.join(os.path.dirname(__file__), '..')
IDX = os.path.join(ROOT, 'data', 'articles', 'index.json')
idx = json.load(open(IDX))
from collections import Counter
before = Counter(); after = Counter(); hid = []; changed = 0
for x in idx['items']:
    if not isinstance(x, dict) or x.get('col') != 'ithra': continue
    old = x.get('tp'); before[old] += 1
    if is_junk(x.get('t')):
        if not x.get('h'): x['h'] = 1; hid.append(x['t']); changed += 1
        continue
    new = topic((x.get('t') or '') + ' ' + (x.get('sum') or ''), x.get('src', ''))
    x['tp'] = new
    if new != old: changed += 1
    after[new] += 1
json.dump(idx, open(IDX, 'w'), ensure_ascii=False, separators=(',', ':'))
print('changed:', changed, 'hidden:', len(hid))
for t in hid: print('  hidden:', t)
print('--- before:'); [print(' ', k, v) for k, v in before.most_common()]
print('--- after:');  [print(' ', k, v) for k, v in after.most_common()]
