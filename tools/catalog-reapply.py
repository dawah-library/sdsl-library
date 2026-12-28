#!/usr/bin/env python3
"""أعد دمج مداخل الفهرس التي يملكها هذا التشغيل على فهرس origin/main الحالي.

الملكية تُستنتج من الملفات التي غيّرها كوميتنا (data/books/<id>.json، vols/<id>.json)
أو تُمرَّر صراحةً بـ--ids. المداخل التي لا نملكها تُترك كما هي على المنبع، فلا يمحو
فهرسُنا المتقادم تعديلًا كتبه تشغيل آخر (كترقية مصورات أو تصحيح نسبة).
"""
import json, subprocess, sys

PATH = 'data/catalog.json'

def git(*a):
    return subprocess.run(['git', *a], capture_output=True).stdout

def changed_ids():
    out = git('show', '--name-only', '--format=', 'HEAD').decode('utf-8', 'replace')
    ids = set()
    for line in out.splitlines():
        line = line.strip()
        if line.startswith('data/books/') and line.endswith('.json'):
            ids.add(line[len('data/books/'):-len('.json')])
        elif line.startswith('vols/') and line.endswith('.json'):
            stem = line[len('vols/'):-len('.json')]
            ids.add(stem)
            if '-v' in stem:
                ids.add(stem.rsplit('-v', 1)[0])
        elif line.startswith('prep-queue/') and line.endswith('.json'):
            ids.add(line[len('prep-queue/'):-len('.json')])
    return ids

def owns(entry_id, touched):
    if entry_id in touched:
        return True
    for t in touched:
        if entry_id.startswith(t + '-'):   # أجزاء مجموعة: set-v01 …
            return True
    return False

def merge_list(up, ours, touched):
    upmap = {x['id']: x for x in up if isinstance(x, dict) and 'id' in x}
    mine = {x['id']: x for x in ours if isinstance(x, dict) and 'id' in x}
    out = []
    for x in up:
        i = x.get('id') if isinstance(x, dict) else None
        if i in mine and owns(i, touched) and mine[i] != upmap.get(i):
            out.append(mine[i])
        else:
            out.append(x)
    out += [x for i, x in mine.items() if i not in upmap and owns(i, touched)]
    return out

def main():
    args = sys.argv[1:]
    touched = set()
    if '--ids' in args:
        touched = {s.strip() for s in args[args.index('--ids') + 1].split(',') if s.strip()}
    if not touched:
        touched = changed_ids()
    raw_up = git('show', 'origin/main:' + PATH)
    if not raw_up:
        print('no origin/main; nothing to reapply'); return 0
    up = json.loads(raw_up)
    try:
        ours = json.load(open(PATH, encoding='utf-8'))
    except Exception as e:
        print('cannot read working catalog:', e); return 1
    print('owned ids:', sorted(touched)[:20], 'count', len(touched))
    changed = 0
    for key, val in list(ours.items()):
        if isinstance(val, list) and all(isinstance(x, dict) and 'id' in x for x in val) and isinstance(up.get(key), list):
            before = json.dumps(up[key], sort_keys=True, ensure_ascii=False)
            up[key] = merge_list(up[key], val, touched)
            if json.dumps(up[key], sort_keys=True, ensure_ascii=False) != before:
                changed += 1
    for key, val in ours.items():
        if key not in up:
            up[key] = val; changed += 1
    if not changed:
        print('catalog already current'); return 0
    text = json.dumps(up, ensure_ascii=False, separators=(',', ':'))
    if raw_up.endswith(b'\n'):
        text += '\n'
    open(PATH, 'w', encoding='utf-8').write(text)
    print('reapplied catalog lists:', changed)
    return 0

if __name__ == '__main__':
    sys.exit(main())
