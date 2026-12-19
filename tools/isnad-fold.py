#!/usr/bin/env python3
"""طيّ الأسانيد — طبقة بيانات منفصلة (توجيه المالك 52017195/52019100).

يكتشف مقاطع الأسانيد في صفحات الكتب ويكتب حدودها في data/isnad/<id>.json
بصيغة {id, v, pages: {صفحة: [[بداية, نهاية, "قاطع"], ...]}} دون أي مساس بنص الكتاب.

قواعد الدقة أولًا (الحالة غير المؤكدة تبقى ممدودة):
- بداية الإسناد: سطر يبدأ بصيغة تحديث (حدثنا/أخبرنا/أنبأنا/ثنا/سمعت...) بعد رقم حديث اختياري.
- نهايته: قاطع مؤكد — ترضيٍّ عن صحابي (رضي الله عنه/عنها/عنهما/عنهم) يعقبه متن،
  أو ذكر النبي ﷺ بصيغة (عن/أن/سمعت) (رسول الله|النبي)، أو فتح متن بعلامة «.
- لا قاطع → لا طيّ لهذا المقطع.

الاستعمال: python3 tools/isnad-fold.py <book_id> [--write]   (بدون --write: قياس فقط)
"""
import json, re, sys, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

DIAR = re.compile(r'[ً-ْٰـ]')
CHAIN0 = re.compile(r'^\s*(?:[\(\[]?[\d٠-٩]+[\)\]]?\s*[-–.ـ/]*\s*)*(?:و)?(?:حدثنا|حدثني|أخبرنا|أخبرني|أنبأنا|أنبأني|ثنا|نا\s|سمعت)\s')
SAHR = re.compile(r'رضي\s+الله\s+(?:تعالى\s+)?عن(?:ه|ها|هما|هم|هن)')
PROPH = re.compile(r'(?:^|\s)(?:أن|عن|سمعت|سمع|قال|قالت)\s+(?:رسول\s+الله|النبي|نبي\s+الله)')
NUMH = re.compile(r'^\s*(?:[\(\[]?[\d٠-٩]+[\)\]]?\s*[-–.ـ/]*\s*)+$')

def norm(s):
    return DIAR.sub('', s)

def spans_of_page(text):
    """يعيد مقاطع [start, end, cutter] من نص الصفحة الأصلي (بالإحداثيات الأصلية)."""
    lines = text.split('\n')
    offs, pos = [], 0
    for ln in lines:
        offs.append(pos); pos += len(ln) + 1
    out = []
    for i, ln in enumerate(lines):
        n = norm(ln)
        if not CHAIN0.match(n):
            continue
        # اجمع السطور المتصلة حتى القاطع
        joined = ln
        j = i
        cut_rel = -1; cutter = ''
        while True:
            nj = norm(joined)
            # « في المتن بعد الإسناد
            q = nj.find('«')
            lim = q if 0 < q < 400 else len(nj)
            m_sahr = None
            for m in SAHR.finditer(nj[:lim]):
                m_sahr = m  # آخر ترضٍّ قبل المتن
            m_ph = PROPH.search(nj[:lim])
            if m_ph and (m_sahr is None or m_ph.start() < m_sahr.start()):
                cut_rel, cutter = m_ph.start(), 'نبي'
            elif m_sahr is not None:
                cut_rel, cutter = m_sahr.end(), 'ترضية'
            elif 0 < q < 400:
                cut_rel, cutter = q, 'معقوفتان'
            if cut_rel >= 0:
                break
            # لم يظهر قاطع بعد: مدّ للسطر التالي (بحد أقصى 4 أسطر)
            if j + 1 >= len(lines) or j - i >= 3:
                break
            nxt = lines[j + 1]
            if not nxt.strip() or nxt.lstrip().startswith('#'):
                break
            joined += '\n' + nxt; j += 1
        if cut_rel < 0:
            continue  # غير مؤكد: يبقى ممدودًا
        # حوّل cut_rel (بلا تشكيل) إلى إحداثية أصلية تقريبية
        raw = joined
        stripped = 0; k = 0
        for k, ch in enumerate(raw):
            if DIAR.match(ch):
                continue
            if stripped >= cut_rel:
                break
            stripped += 1
        # تخطَّ علامات الترقيم بعد القاطع
        while k < len(raw) and raw[k] in ' \t،,:؛.':
            k += 1
        body = raw[k:]
        # شروط أمان: طول معقول للإسناد وللمتن الباقي
        isn_len = len(raw) - len(body)
        if isn_len < 12 or len(norm(body)) < 15 or isn_len > 1500:
            continue
        out.append([offs[i], offs[i] + len(joined), cutter, raw[:k].replace('\n', ' ')[:60]])
    return out

def main():
    bid = sys.argv[1]
    write = '--write' in sys.argv
    for base in ('data/books', 'vols'):
        f = os.path.join(ROOT, base, bid + '.json')
        if os.path.exists(f):
            break
    else:
        print('لا ملف للكتاب', bid); return 1
    bk = json.load(open(f))
    pages = bk.get('pages') or []
    total = 0; res = {}
    cutters = {}
    for pi, pg in enumerate(pages):
        t = pg if isinstance(pg, str) else (pg.get('t') or '')
        ss = spans_of_page(t)
        if ss:
            res[str(pi + 1)] = [[s[0], s[1], s[2]] for s in ss]
            for s in ss:
                cutters[s[2]] = cutters.get(s[2], 0) + 1
        total += len(ss)
    print(f'{bid}: {total} مقطع إسناد مؤكد في {len(res)} صفحة من {len(pages)} | القواطع: {cutters}')
    if write:
        os.makedirs(os.path.join(ROOT, 'data/isnad'), exist_ok=True)
        out = {'id': bid, 'v': 1, 'pages': res}
        of = os.path.join(ROOT, 'data/isnad', bid + '.json')
        json.dump(out, open(of, 'w'), ensure_ascii=False, separators=(',', ':'))
        print('كُتب:', of, os.path.getsize(of), 'بايت')
    return 0

if __name__ == '__main__':
    sys.exit(main())
