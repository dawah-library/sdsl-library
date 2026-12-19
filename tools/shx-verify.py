#!/usr/bin/env python3
"""مدقق مواضع علامات الحواشي في شرح المنهاج: يقارن موضع علامة كل تعليق للشيخ بموضع رقمها في التفريغ الأصلي (الكلمات التي قبل (N))،
ويعدّ لكل جزء: الكل، الفارغ المهمل، المرقّم، المثبت بدقة، غير الموجود نصه في صفحة المتن (يبقى على موضع الوحدة)، وما اختلف موضعه القديم (الوحدة) عن الدقيق."""
import json, re, sys, glob, os
TS = re.compile('[\u064B-\u0652\u0670\u0640]'); L = re.compile('[^\u0621-\u064A]')
AR = {c: str(i) for i, c in enumerate('٠١٢٣٤٥٦٧٨٩')}
def letters(s): return L.sub('', TS.sub('', s))
def num(t):
    m = re.match(r'\s*\(([٠-٩0-9]+)\)', t); return m.group(1) if m else None
def words_before(src, N):
    cut = re.search(r'^\s*_{4,}\s*$', src, re.M); body = src[:cut.start()] if cut else src
    i = body.find('(' + N + ')')
    if i < 0: return None
    w = [x for x in re.split(r'[^\u0621-\u064A]+', re.sub(r'\([٠-٩0-9]+\)', ' ', TS.sub('', body[:i]))) if x][-4:]
    return w if len(w) >= 2 else None
def para_text(pages, a, z):
    out = []
    for i, pg in enumerate(pages):
        for l in str(pg or '').split('\n'):
            if l.strip() and not re.match(r'^\s*_{4,}\s*$', l): out.append((i + 1, l.strip()))
    return out[a:z + 1]
def main():
    sel = sys.argv[1:] 
    P = json.load(open('data/shp/nawawimuslim/burhami.json'))
    tot = {}
    srcs = {}
    for cv, d in P['vols'].items():
        if cv not in srcs: srcs[cv] = json.load(open('data/books/%s.json' % cv)) if os.path.exists('data/books/%s.json' % cv) else None
        cb = srcs[cv]
        if not cb: continue
        paras = []
        for i, pg in enumerate(cb['pages']):
            for l in str(pg or '').split('\n'):
                if l.strip() and not re.match(r'^\s*_{4,}\s*$', l): paras.append((i + 1, l.strip()))
        A = set(x for v in (cb.get('fna') or {}).values() for x in v)
        mv = {}
        for s in d['segs']:
            if s.get('st') not in ('ok', 'moved', 'auto') or not s.get('m') or not s.get('u'): continue
            m = s['m']; st = tot.setdefault(m, dict(all=0, empty=0, nonum=0, num=0, exact=0, notfound=0, moved=0))
            st['all'] += 1
            text = '\n'.join(x[1] for x in paras[s['a']:s['z'] + 1] if x[1][:60] not in A)
            body = re.sub(r'^\s*\([٠-٩0-9]+\)', '', text).strip()
            if not body: st['empty'] += 1; continue
            N = num(text)
            if not N: st['nonum'] += 1; continue
            st['num'] += 1
            w = words_before(cb['pages'][s['p'] - 1], N)
            if not w: st['notfound'] += 1; continue
            if m not in mv: mv[m] = json.load(open('vols/%s.json' % m))['pages']
            pn = int(s['u'].split('.')[0]); pg = letters(mv[m][pn - 1] if pn - 1 < len(mv[m]) else '')
            k = pg.find(''.join(w))
            if k < 0: st['notfound'] += 1; continue
            st['exact'] += 1
            # موضع الوحدة القديم: بعد آخر كلمات وحدتها
            units = []
            for j, para in enumerate(mv[m][pn - 1].split('\n')): pass
    keys = sorted(tot)
    T = dict(all=0, empty=0, nonum=0, num=0, exact=0, notfound=0)
    print('الجزء  الكل  فارغ  بلا_رقم  مرقّم  دقيق  غير_موجود')
    for k in keys:
        s = tot[k]; print(k, s['all'], s['empty'], s['nonum'], s['num'], s['exact'], s['notfound'])
        for f in T: T[f] += s[f]
    print('المجموع', *T.values())
main()
