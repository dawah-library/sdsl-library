#!/usr/bin/env python3
"""كشف فروق ألفاظ الشارح عن نص المتن (توجيه المالك 52131870):
من روابط التفريغ المنشورة (data/sharh/dawah/<pid>.json) يستخرج اقتباس الشارح «قوله: (…)»
ويقابله بنص المتن المعتمد (data/hadith/k/<pid>/m*.json). الفرق القريب يُثبت كحاشية على المتن
بمرساة رقم الحديث (h) وثقة (c) وحالة (st: auto/review). لا يُعدَّل نص المتن نفسه أبدًا.
الناتج: data/farq/<pid>.json — ولا يُنشر إلا ما st=auto (ثقة عالية)، والمشكوك للمراجعة."""
import json, os, re, sys, difflib

DIAC = re.compile(r'[ً-ْٰـ]')
PAREN = re.compile(r'قَوْلُه[^()]*:\s*\(([^()]{8,400})\)')

def norm(t):
    t = DIAC.sub('', t)
    t = t.replace('أ', 'ا').replace('إ', 'ا').replace('آ', 'ا').replace('ى', 'ي').replace('ة', 'ه')
    t = re.sub(r'[^\w\s]', ' ', t)
    return re.sub(r'\s+', ' ', t).strip()

def load_matn(pid):
    d = f'data/hadith/k/{pid}/'
    out = {}
    if os.path.isdir(d):
        for f in os.listdir(d):
            if f.startswith('m') and f.endswith('.json'):
                out.update(json.load(open(d + f)))
    return out

def best_window_diff(q_tokens, m_tokens):
    """أفضل نافذة في المتن للاقتباس؛ يرجع (تشابه، فروق) والفروق قائمة (لفظ الشارح، لفظ المتن)."""
    sm = difflib.SequenceMatcher(a=q_tokens, b=m_tokens, autojunk=False)
    blocks = sm.get_matching_blocks()
    if not blocks or blocks[0].size == 0:
        return 0.0, []
    # مجال النافذة: من أول تطابق لآخر تطابق
    bs = [b for b in blocks if b.size > 0]
    if not bs:
        return 0.0, []
    a0 = min(b.a for b in bs); a1 = max(b.a + b.size for b in bs)
    b0 = min(b.b for b in bs); b1 = max(b.b + b.size for b in bs)
    qa = q_tokens[a0:a1]; ma = m_tokens[b0:b1]
    sm2 = difflib.SequenceMatcher(a=qa, b=ma, autojunk=False)
    matched = sum(b.size for b in sm2.get_matching_blocks())
    sim = matched / max(len(qa), 1)
    diffs = []
    for tag, i1, i2, j1, j2 in sm2.get_opcodes():
        if tag != 'equal':
            diffs.append((' '.join(qa[i1:i2]), ' '.join(ma[j1:j2])))
    return sim, diffs

def run(pid, w_filter=None):
    shard = json.load(open(f'data/sharh/dawah/{pid}.json'))
    matn = load_matn(pid)
    books = {}
    out = {}
    stats = {'links': 0, 'no_matn': 0, 'no_quote': 0, 'exact': 0, 'farq': 0, 'loose': 0}
    for h, links in shard.items():
        mt = matn.get(str(h))
        if not mt:
            stats['no_matn'] += 1
            continue
        m_tokens = norm(mt).split()
        for L in links:
            if w_filter and L['w'] != w_filter:
                continue
            stats['links'] += 1
            sb = L['sb']
            if sb not in books:
                books[sb] = json.load(open(f'data/books/{sb}.json'))
            pg = books[sb]['pages'][L['p'] - 1]
            quotes = PAREN.findall(pg)  # الاقتباس يسبق مقطع التعليق أحيانًا، فتُمسح الصفحة كلها
            if not quotes:
                stats['no_quote'] += 1
                continue
            for q in quotes:
                q_tokens = norm(q).split()
                if len(q_tokens) < 3:
                    continue
                sim, diffs = best_window_diff(q_tokens, m_tokens)
                subs = [(a, b) for a, b in diffs if a and b]  # فرق لفظ حقيقي = استبدال، لا اقتطاع طرفي
                if not diffs and sim >= 0.999:
                    stats['exact'] += 1
                elif subs and sim >= 0.85 and len(diffs) <= 4:
                    stats['farq'] += 1
                    c = round(sim, 3)
                    digit = any(re.search(r'\d|[٠-٩]', a + b) for a, b in subs)
                    st = 'auto' if (sim >= 0.97 and len(subs) <= 2 and not digit) else 'review'
                    diffs = subs
                    out.setdefault(h, []).append({
                        'w': L['w'], 'sb': sb, 'p': L['p'],
                        'q': q.strip()[:120], 'diffs': diffs, 'c': c, 'st': st})
                else:
                    stats['loose'] += 1
    os.makedirs('data/farq', exist_ok=True)
    json.dump(out, open(f'data/farq/{pid}.json', 'w'), ensure_ascii=False, indent=1)
    print(pid, stats)
    autos = sum(1 for v in out.values() for x in v if x['st'] == 'auto')
    revs = sum(1 for v in out.values() for x in v if x['st'] == 'review')
    print(f'نتائج: {autos} تلقائي، {revs} للمراجعة، في {len(out)} حديثًا')
    for h, v in list(out.items())[:8]:
        for x in v[:1]:
            print(f"--- ح{h} ص{x['p']} c={x['c']} {x['st']}: {x['diffs']}")

if __name__ == '__main__':
    run(sys.argv[1] if len(sys.argv) > 1 else 'muslim', sys.argv[2] if len(sys.argv) > 2 else None)
