#!/usr/bin/env python3
"""تمريرة ثانية مقيّدة: أحاديث بمطابقتين رباعيتين (MINW=2) لا تُقبل إلا إن وقع رقمها بين مرساتين متجاورتين من السلسلة الأولى، ثم أطول سلسلة داخل كل فجوة. المخرج /tmp/ha/add2.json."""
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
K = 4; DF = 25; MINW = 2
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

import bisect
chain=json.load(open('/tmp/ha/chain.json'))
# مراسي: (order, h)
def pageorder(v,p): return v*1000+p
anch=[(pageorder(c['v'],c['p']),c['h']) for c in chain]
known={c['h'] for c in chain}
add=[]
byg=collections.defaultdict(list)
for n in nodes:
    o=pageorder(n[1],n[2]); h=n[3]
    if h in known: continue
    # أقرب مرساة قبل/بعد (بالترتيب)
    i=bisect.bisect_right([a[0] for a in anch],o)
    a=anch[i-1] if i>0 else None; b=anch[i] if i<len(anch) else None
    # أخذ آخر مرساة بصفحة <= o وأول مرساة بصفحة > o ؛ ثم حدّ الحديث بين مراسي الصفحة نفسها
    lo=max([x[1] for x in anch if x[0]<=o][-1:] or [-1]); hi=min([x[1] for x in anch if x[0]>=o][:1] or [10**9])
    if lo<h<hi and n[4]>=2: byg[(lo,hi)].append((o,n[5],h,n[4],n[1],n[2]))
res=[]
for g,L in byg.items():
    L.sort(); # LIS موزونة بسيطة O(n^2)
    best=[]; 
    for j,x in enumerate(L):
        bw=x[3]; bp=None
        for k in range(j):
            y=L[k]
            if y[2]<x[2] and best[k][0]+x[3]>bw: bw=best[k][0]+x[3]; bp=k
        best.append((bw,bp))
    j=max(range(len(L)),key=lambda t:best[t][0]); ch=[]
    while j is not None: ch.append(L[j]); j=best[j][1]
    for x in reversed(ch): res.append(dict(v=x[4],p=x[5],h=x[2],k=keys[x[2]],w=x[3],pos=x[1]))
json.dump(res,open('/tmp/ha/add2.json','w'),ensure_ascii=False)
print('added',len(res),'distinct',len({r['h'] for r in res}), collections.Counter(min(r['w'],5) for r in res))
