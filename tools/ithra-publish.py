#!/usr/bin/env python3
"""النشر الآلي لمواد المصادر الإثرائية (col=ithra) من قائمة المراجعة data/import-review.json.
يُنشر النص كاملًا مع بيان المصدر ورابطه (قرار المدير ٣١ أكتوبر)، إلا مصدرًا فيه lic=link فملخص ورابط.
يعمل للمصادر التي فيها auto=true في data/sources.json (تفعيل المدير ٣١ أكتوبر ٢٠٢٦)، بعد كل استجلاب (sources.yml).
المؤلف: اسم الكاتب إن وُجد (سجل مستقل col=ithra)، وإلا المصدر نفسه. التصنيف والنوع بالكلمات المفتاحية."""
import json, re, os, datetime
ROOT = os.path.join(os.path.dirname(__file__), '..'); D = lambda *p: os.path.join(ROOT, 'data', *p)
load = lambda p, d=None: json.load(open(p)) if os.path.exists(p) else d
src = load(D('sources.json')); Q = load(D('import-review.json')); idx = load(D('articles', 'index.json')); cat = load(D('catalog.json'))
auto = {s['id']: s for s in src['sources'] if s.get('auto') and s.get('col') == 'ithra'}
# التصنيف الموضوعي بقواعد مشتركة (tools/ithra_topics.py): حدود كلمة للألفاظ العامة، والافتراضي «منوعات»
import sys as _sys, os as _os
_sys.path.insert(0, _os.path.dirname(__file__))
from ithra_topics import topic, is_junk
def kind(x):
    t = x['t']
    if re.search(r'تعريف بكتاب|عرض وتعريف|كتاب:|نقد كتاب|قراءة في كتاب', t): return 'book'
    if re.search(r'دراسة|الجزء|بحث|أوراق|مدخل|قواعد|الأصول|موقف', t) or len(x.get('text', '')) > 6000: return 'research'
    return 'article'
def clean_author(a):
    a = re.sub(r'^(الشيخ|الكاتب)\s*:\s*', '', (a or '').strip()); a = re.sub(r'\s+', ' ', a)
    return '' if (not a or re.fullmatch(r'(الفرقان|مركز سلف.*|admin)', a)) else a
names = {a['name']: a['id'] for a in cat['authors'] if a.get('col') == 'ithra'}
def author(name):
    if name in names: return names[name]
    aid = 'ix' + format(int(datetime.datetime.now().timestamp() * 1000) + len(names), 'x')
    cat['authors'].append({'id': aid, 'name': name, 'col': 'ithra', 'bio': '', 'auto': True}); names[name] = aid; return aid
def split_pages(t):  # كما في الاعتماد اليدوي: صفحات نحو ٥٠٠٠ حرف للمقال الطويل
    if len(t) <= 7000: return [t]
    ps = ['']
    for l in t.split('\n'):
        if len(ps[-1]) + len(l) > 5000: ps.append(l)
        else: ps[-1] = (ps[-1] + '\n' + l) if ps[-1] else l
    return ps
have = {x['id'] for x in idx['items']}; groups = {}; n = 0
# التوازن بين المصادر (طلب المدير ٢٩ نوفمبر): بالتناوب مصدرًا مصدرًا، الأقدم فالأحدث في كل مصدر، وبحد لكل مصدر في كل تشغيل
# (PER_SRC)؛ فلا يغمر موقع كثير المواد القسمَ، ويُنشر الباقي في التشغيلات التالية (مرتين يوميًّا مع sources.yml)
PER_SRC = int(os.environ.get('ITHRA_PER_SRC', '10'))
by = {}
rej = 0
for x in Q['items']:
    if x.get('st') == 'pending' and is_junk(x.get('t')): x['st'] = 'rejected'; x['why'] = 'صفحة ملاحية/قانونية لا مادة علمية'; rej += 1; continue
    if auto.get(x.get('src')) and x.get('st') == 'pending' and x['id'] not in have and (len(x.get('text', '')) >= 300 or (auto[x['src']].get('lic') == 'link' and x.get('t') and x.get('u'))):
        by.setdefault(x['src'], []).append(x)
order = []
for i in range(PER_SRC):
    for k in sorted(by):
        if i < len(by[k]): order.append(by[k][i])
for x in order:
    s = auto.get(x.get('src'))
    text = x.get('text', '')
    link_only = s.get('lic') == 'link'
    if len(text) < 300 and not link_only: continue
    aid = author(clean_author(x.get('author')) or s['name'])
    g = x['d'][:7] if re.match(r'\d{4}-\d{2}', x.get('d') or '') else 'undated'
    if g not in groups: groups[g] = load(D('articles', g + '.json'), {})
    full = not link_only  # النشر كاملًا مع بيان المصدر ورابطه (قرار المدير ٣١ أكتوبر)؛ ومصدر lic=link يُنشر عنوانًا وبيانات ورابطًا فقط بلا أي مقطع نصي
    body = ''
    if full:
        pages = split_pages(text); body = '\n'.join(pages)
        groups[g][x['id']] = {'pages': pages}
    item = {'id': x['id'], 't': x['t'], 'a': aid, 'tp': topic(x['t'] + ' ' + text[:400], x.get('src', '')), 'c': x.get('srcName', ''), 'd': x.get('d', ''), 'u': x['u'], 'f': g,
            'n': len(body), 'ad': datetime.date.today().isoformat(), 'src': x['src'], 'col': 'ithra', 'ik': kind(x)}
    if full: item['sum'] = text[:400]
    else: item['lic'] = 'link'
    idx['items'].append(item); x['st'] = 'approved'; x['aid'] = aid; x.pop('text', None); n += 1
for g, o in groups.items(): json.dump(o, open(D('articles', g + '.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
if n:
    json.dump(idx, open(D('articles', 'index.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
    json.dump(cat, open(D('catalog.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
if n or rej:
    json.dump(Q, open(D('import-review.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
print('نُشر', n, 'مادة إثرائية')
