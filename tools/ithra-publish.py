#!/usr/bin/env python3
"""النشر الآلي لمواد المصادر المستجلبة من قائمة المراجعة data/import-review.json.
يُنشر النص كاملًا مع بيان المصدر ورابطه (قرار المدير ٣١ أكتوبر)، إلا مصدرًا فيه lic=link فملخص ورابط.
يعمل للمصادر التي فيها auto=true وperm=doc في data/sources.json، بعد كل استجلاب (sources.yml).
عمّم المدير النشر التلقائي على كل المصادر المجدولة بلا مراجعة يدوية (توجيه 145465314 و145467604، ١٦ ديسمبر ٢٠٢٦):
الفلترة آلية فقط — منع التكرار عبر مواقع الدعوة الخمسة بالعنوان والمؤلف وبصمة المحتوى معًا (توجيه 145473485)،
ومنع الصفحات الملاحية، وسلامة الصيغة (٣٠٠ حرف فأكثر). المكرر يُسجَّل تخطيًا لا إسقاطًا صامتًا.
المؤلف: اسم الكاتب إن وُجد (سجل مستقل في قسمه)، وإلا المصدر نفسه."""
import json, re, os, datetime
ROOT = os.path.join(os.path.dirname(__file__), '..'); D = lambda *p: os.path.join(ROOT, 'data', *p)
load = lambda p, d=None: json.load(open(p)) if os.path.exists(p) else d
src = load(D('sources.json')); Q = load(D('import-review.json')); idx = load(D('articles', 'index.json')); cat = load(D('catalog.json'))
auto = {s['id']: s for s in src['sources'] if s.get('auto') and s.get('perm') == 'doc'}  # النشر التلقائي للنص الكامل (توجيه 145467604)
web_scope = {s['id'] for s in src['sources'] if s.get('type') != 'facebook' and s.get('on') is not False} if os.environ.get('SOURCE_IMPORT_SCOPE') == 'web' else None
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
names_by_col = {}
def author(name, col):
    names = names_by_col.setdefault(col, {a['name']: a['id'] for a in cat['authors'] if a.get('col') == col})
    if name in names: return names[name]
    aid = 'ix' + format(int(datetime.datetime.now().timestamp() * 1000) + len(names), 'x')
    cat['authors'].append({'id': aid, 'name': name, 'col': col, 'bio': '', 'auto': True}); names[name] = aid; return aid
def split_pages(t):
    if len(t) <= 7000: return [t]
    ps = ['']
    for l in t.split('\n'):
        if len(ps[-1]) + len(l) > 5000: ps.append(l)
        else: ps[-1] = (ps[-1] + '\n' + l) if ps[-1] else l
    return ps
# منع التكرار عبر مواقع الدعوة الخمسة (توجيه 145473485): العنوان والمؤلف وبصمة المحتوى معًا، ويُحتفظ بالنشر الأسبق
FIVE_SRC = {'salafvoice', 'anasalafy', 'anasalafy-tala', 'alnour', 'fath'}
FIVE_DOM = ('salafvoice.com', 'anasalafy.com', 'akheralanbaa.com', 'alnourpartyeg.com', 'fath-news.com')
def norm(s):
    s = re.sub(r'[ً-ْـ​-‏]', '', str(s or ''))
    s = re.sub(r'[أإآٱ]', 'ا', s).replace('ى', 'ي').replace('ة', 'ه')
    s = re.sub(r'[«»"\'()\[\]،,.:؛؟!\-–—]', ' ', s)
    return re.sub(r'\s+', ' ', s).strip()
def shing(t):
    w = re.sub(r'[^ء-ي ]', ' ', norm(t)).split(); return {' '.join(w[i:i+3]) for i in range(len(w) - 2)}
def jac(a, b): return len(a & b) / max(1, len(a | b))
_authn = {a['id']: norm(a.get('name')) for a in cat['authors']}
_five_idx = [x for x in idx['items'] if any(d in (x.get('u') or '') for d in FIVE_DOM)]
_tokidx = {}
for n, x in enumerate(_five_idx):
    for w in set(norm(x.get('t')).split()): _tokidx.setdefault(w, []).append(n)
_groups = {}
def content_of(x):
    g = x.get('f')
    if g not in _groups: _groups[g] = load(D('articles', (g or '') + '.json'), {})
    return ' '.join((_groups[g].get(x['id']) or {}).get('pages', [])) or x.get('sum') or ''
def is_dup5(x):
    if x.get('src') not in FIVE_SRC: return None
    qn, qa = norm(x.get('t')), norm(x.get('author'))
    if not qn or not qa: return None
    pool = {}
    for w in set(qn.split()):
        for n in _tokidx.get(w, []): pool[n] = pool.get(n, 0) + 1
    qt = set(qn.split())
    for n in sorted(pool, key=pool.get, reverse=True)[:60]:
        c = _five_idx[n]
        if _authn.get(c.get('a')) != qa: continue
        ct = set(norm(c.get('t')).split())
        if jac(qt, ct) < 0.5: continue
        if jac(shing(x.get('text', '')), shing(content_of(c))) >= 0.5: return c['id']
    return None
BAYAN = re.compile(r'^\s*بيان')
def dawah_tp(t):
    if BAYAN.match(t) and re.search(r'حزب النور|الهيئة العليا|الأمانة العامة|نواب النور|الدعوة السلفية|صوت السلف|مجلس إدارة الدعوة', t): return 'at17'
    return 'at0'  # غير مصنف: قسم آمن للنشر الآلي، وتُرتَّب تحريريًّا لاحقًا
have = {x['id'] for x in idx['items']}; groups = {}; n = 0; dup = 0
PER_SRC = int(os.environ.get('ITHRA_PER_SRC', '10'))
by = {}
rej = 0
for x in Q['items']:
    if web_scope is not None and x.get('src') not in web_scope: continue
    if x.get('st') == 'pending' and x['id'] in have: x['st'] = 'skipped'; x['why'] = 'منشور سلفًا بنفس المعرف'; dup += 1; continue
    if x.get('st') == 'pending' and is_junk(x.get('t')): x['st'] = 'rejected'; x['why'] = 'صفحة ملاحية/قانونية لا مادة علمية'; rej += 1; continue
    if auto.get(x.get('src')) and x.get('st') == 'pending' and x['id'] not in have and len(x.get('text', '')) >= 300:
        by.setdefault(x['src'], []).append(x)
order = []
for i in range(PER_SRC):
    for k in sorted(by):
        if i < len(by[k]): order.append(by[k][i])
batch_sh = []
for x in order:
    s = auto.get(x.get('src'))
    text = x.get('text', '')
    if len(text) < 300: continue
    d5 = is_dup5(x)
    qn2, qa2 = norm(x.get('t')), norm(x.get('author'))
    if d5 or any(qa2 == bq and jac(set(qn2.split()), bt) >= 0.5 and jac(shing(text), b) >= 0.6 for bq, bt, b in batch_sh):
        x['st'] = 'skipped'; x['why'] = ('مكرر: منشور سلفًا في ' + d5) if d5 else 'مكرر ضمن هذه الدفعة'; dup += 1; print('تخطٍّ (تكرار):', x['id'], x.get('t', '')[:60], '←', x['why']); continue
    col = x.get('col') or s.get('col') or 'dawah'
    aid = author(clean_author(x.get('author')) or s['name'], col)
    g = x['d'][:7] if re.match(r'\d{4}-\d{2}', x.get('d') or '') else 'undated'
    if g not in groups: groups[g] = load(D('articles', g + '.json'), {})
    full = s.get('lic') != 'link'
    pages = split_pages(text) if full else [text[:900] + '…\n\n[النص كاملًا في مصدره الأصلي]']
    body = '\n'.join(pages)
    groups[g][x['id']] = {'pages': pages}
    tp = topic(x['t'] + ' ' + text[:400], x.get('src', '')) if col == 'ithra' else dawah_tp(x['t'])
    item = {'id': x['id'], 't': x['t'], 'a': aid, 'tp': tp, 'c': x.get('srcName', ''), 'd': x.get('d', ''), 'u': x['u'], 'f': g,
            'n': len(body), 'ad': datetime.date.today().isoformat(), 'src': x['src'], 'col': col, 'sum': text[:400], 'ik': kind(x)}
    if not full: item['lic'] = 'link'
    idx['items'].append(item); batch_sh.append((qa2, set(qn2.split()), shing(text))); x['st'] = 'approved'; x['aid'] = aid; x.pop('text', None); n += 1
    print('✓ نُشر:', x['id'], x.get('t', '')[:60], '[' + col + '/' + tp + ']')
for g, o in groups.items(): json.dump(o, open(D('articles', g + '.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
if n:
    json.dump(idx, open(D('articles', 'index.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
    json.dump(cat, open(D('catalog.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
if n or rej or dup:
    json.dump(Q, open(D('import-review.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
print('نُشر', n, 'مادة؛ تخطي تكرار', dup, '؛ رفض ملاحي', rej)
