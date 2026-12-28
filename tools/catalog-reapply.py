#!/usr/bin/env python3
"""أعد دمج مداخل الفهرس التي كتبها هذا التشغيل على فهرس origin/main الحالي.

يُستدعى بعد `git reset --soft origin/main` (أو أي وقت تكون فيه نسخة العمل تحمل
فهرسنا و`origin/main` يحمل فهرس المنبع): يستخرج من نسختنا كل مدخل يخالف المنبع
(جديدًا كان أو معدَّلًا) ويعيد تركيبها على فهرس المنبع، فلا يضيع مدخل كتبه تشغيل
آخر بين fetch وpush.
"""
import json, subprocess, sys

PATH = 'data/catalog.json'

def git_show(rev):
    p = subprocess.run(['git', 'show', rev + ':' + PATH], capture_output=True)
    return p.stdout if p.returncode == 0 else None

def merge_list(up, ours):
    up_ids = {x.get('id') for x in up if isinstance(x, dict)}
    mine = {x['id']: x for x in ours if isinstance(x, dict) and 'id' in x}
    upmap = {x['id']: x for x in up if isinstance(x, dict) and 'id' in x}
    out = []
    for x in up:
        if isinstance(x, dict) and x.get('id') in mine and mine[x['id']] != upmap.get(x['id']):
            out.append(mine[x['id']])
        else:
            out.append(x)
    out += [x for i, x in mine.items() if i not in up_ids]
    return out

def main():
    raw_up = git_show('origin/main')
    if raw_up is None:
        print('no origin/main; nothing to reapply')
        return 0
    up = json.loads(raw_up)
    try:
        ours = json.load(open(PATH, encoding='utf-8'))
    except Exception as e:
        print('cannot read working catalog:', e)
        return 1
    changed = 0
    for key, val in list(ours.items()):
        if isinstance(val, list) and all(isinstance(x, dict) and 'id' in x for x in val) and isinstance(up.get(key), list):
            before = json.dumps(up[key], sort_keys=True, ensure_ascii=False)
            up[key] = merge_list(up[key], val)
            if json.dumps(up[key], sort_keys=True, ensure_ascii=False) != before:
                changed += 1
    for key, val in ours.items():
        if key not in up:
            up[key] = val
            changed += 1
    if not changed:
        print('catalog already current')
        return 0
    text = json.dumps(up, ensure_ascii=False, separators=(',', ':'))
    if raw_up.endswith(b'\n'):
        text += '\n'
    open(PATH, 'w', encoding='utf-8').write(text)
    print('reapplied catalog entries:', changed, 'lists')
    return 0

if __name__ == '__main__':
    sys.exit(main())
