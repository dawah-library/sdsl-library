#!/usr/bin/env python3
"""يبني data/hadith/nm/vNN.json من سلسلة المطابقة: لكل صفحة الأحاديث التي تظهر فيها أول مرة، مع درجة ثقة."""
import json, re, glob, sys, os, collections
exec(open('tools/hadith-align.py').read().split("N = len(keys) + 2")[0].split("nodes = []")[0])  # يعيد تعريف norm/M/keys
chain = json.load(open('/tmp/ha/chain.json')); n = len(chain)
add2 = json.load(open('/tmp/ha/add2.json')) if os.path.exists('/tmp/ha/add2.json') else []
for i, x in enumerate(chain):
    x['gp'] = x['h'] - (chain[i - 1]['h'] if i else x['h']); x['gn'] = (chain[i + 1]['h'] if i + 1 < n else x['h']) - x['h']
seen = set(); out = collections.defaultdict(lambda: collections.defaultdict(list)); cnt = collections.Counter()
for x in chain:
    if x['h'] in seen: continue
    seen.add(x['h'])
    if x['w'] >= 6 and x['gp'] <= 12 and x['gn'] <= 12: tier = 'hi'
    elif x['w'] >= 3 and 0 <= x['gp'] <= 6 and 0 <= x['gn'] <= 6: tier = 'mid'
    else: tier = 'lo'
    out[x['v']][x['p']].append([x['k'], tier, x['pos']]); cnt[(x['v'], tier)] += 1
for x in add2:
    if x['h'] in seen: continue
    seen.add(x['h']); out[x['v']][x['p']].append([x['k'], 'mid2', x['pos']]); cnt[(x['v'], 'mid2')] += 1
os.makedirs('/tmp/ha/nm', exist_ok=True)
json.dump({str(v): {str(p): b for p, b in d.items()} for v, d in out.items()}, open('/tmp/ha/blocks.json', 'w'), ensure_ascii=False)
for v in sorted(out): print(v, {t: cnt[(v, t)] for t in ('hi', 'mid', 'lo')})
