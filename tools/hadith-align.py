#!/usr/bin/env python3
"""مطابقة كتل متن صحيح مسلم مع صفحات شرح النووي (بلا حصة نماذج):
1) لكل صفحة نمرّر نافذة من رباعيات الكلمات على نصها (الشامل لمقتبسات «قوله ...» بأقواس أو بدونها) ونطابقها بفهرس رباعيات متون مسلم؛ ندع الرباعيات الشائعة (df>25).
2) كل زوج (صفحة، حديث) له وزن = عدد الرباعيات المطابقة المختلفة (≥MINW) وموضع أول مطابقة.
3) برمجة ديناميكية: أطول سلسلة موزونة بحيث لا يتناقص رقم الحديث مع تقدم الكتاب (ج١..ج١٨ صفحة بصفحة).
المخرج /tmp/ha/chain.json، وكتل الصفحات في data/hadith/nm-blocks.json."""
import json, glob, re, sys, collections
TS = re.compile('[\u064B-\u0652\u0670\u0640\u06D6-\u06ED]')
def norm(s):
    s = TS.sub('', s); s = re.sub('[أإآٱ]', 'ا', s).replace('ى', 'ي').replace('ة', 'ه')
    return [w for w in re.split(r'[^\u0621-\u064A]+', s) if w]
K = 4; DF = 25; MINW = int(sys.argv[1]) if len(sys.argv) > 1 else 3
M = {}
for f in sorted(glob.glob('data/hadith/k/muslim/m*.json'), key=lambda x: int(re.search(r'm(\d+)', x).group(1))): M.update(json.load(open(f)))
keys = list(M); W = [norm(M[k]) for k in keys]
G = collections.defaultdict(set)
for i, w in enumerate(W):
    for j in range(len(w) - K + 1): G[tuple(w[j:j + K])].add(i)
G = {g: s for g, s in G.items() if len(s) <= DF}
nodes = []  # (order, vol, page, h, weight, firstpos)
order = 0
for f in sorted(glob.glob('vols/nawawimuslim-v*.json')):
    vn = int(re.search(r'v(\d+)', f).group(1))
    if vn == 0: continue
    for pi, p in enumerate(json.load(open(f))['pages']):
        w = norm(p); hit = collections.defaultdict(set)
        for j in range(len(w) - K + 1):
            for i in G.get(tuple(w[j:j + K]), ()): hit[i].add(j)
        for i, js in hit.items():
            if len(js) >= MINW: nodes.append((order, vn, pi + 1, i, min(len(js), 30), min(js)))
        order += 1
N = len(keys) + 2; T = [(0, None)] * (N + 1)
def qry(i):
    r = (0, None); i += 1
    while i > 0:
        if T[i][0] > r[0]: r = T[i]
        i -= i & -i
    return r
def upd(i, v):
    i += 1
    while i <= N:
        if v[0] > T[i][0]: T[i] = v
        i += i & -i
# عقد الصفحة الواحدة تُرتَّب بموضع أول مطابقة، وتُعالَج الصفحة كلها قبل التحديث لئلا يتسلسل حديثان على التوالي بترتيب خاطئ
byp = collections.defaultdict(list)
for n in nodes: byp[n[0]].append(n)
best = {}; prev = {}
for o in sorted(byp):
    ns = sorted(byp[o], key=lambda n: n[5]); ups = []
    for n in ns:
        b = qry(n[3]); w = b[0] + n[4]; best[n] = w; prev[n] = b[1]; ups.append((n[3], (w, n)))
    for i, v in ups: upd(i, v)
end = qry(N - 1)[1]; chain = []
while end: chain.append(end); end = prev[end]
chain.reverse()
res = [dict(v=n[1], p=n[2], h=n[3], k=keys[n[3]], w=n[4], pos=n[5]) for n in chain]
json.dump(res, open('/tmp/ha/chain.json', 'w'), ensure_ascii=False)
print('nodes', len(nodes), 'chain', len(res), file=sys.stderr)
