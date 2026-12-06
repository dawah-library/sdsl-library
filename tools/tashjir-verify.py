#!/usr/bin/env python3
# tashjir-verify.py — تحقق حتمي من تشجير كتاب: كل نص «q» يجب أن يطابق نص صفحته حرفياً.
# لا يستخدم أي نموذج ذكاء اصطناعي؛ المطابقة نصية بحتة بعد تطبيع موحّد.
#
# الاستخدام:
#   python3 tools/tashjir-verify.py <book_id> [path/to/tashjir.json]
# بلا وسيط ثانٍ يقرأ data/tashjir/<book_id>.json والصفحات من data/books/<book_id>.json
# يخرج برمز 0 عند سلامة كل الاقتباسات، و1 عند وجود أي خلل.
import json, re, sys, os

TASH = re.compile('[ـؐ-ًؚ-ٰٟۖ-ۭ-]')
def nrm(s):
    """تطبيع النص للمطابقة: إسقاط التشكيل وتوحيد الألف والياء والتاء المربوطة وحذف علامات الترقيم."""
    s = TASH.sub('', s)
    s = re.sub('[إأآٱ]', 'ا', s)
    s = s.replace('ى', 'ي').replace('ة', 'ه')
    s = s.replace('ـ', '')
    s = re.sub(r'[()\[\]«»﴿﴾"\'٠-٩0-9]', '', s)
    s = re.sub(r'[‌‍‎‏]', '', s)
    s = re.sub(r'[\s\-–—:،,؛;.؟?!]+', ' ', s).strip()
    return s

KINDS = {'عنوان','قاعدة','نص','قضية','أصل','تعريف','تقسيم','نوع','دليل','مثال',
         'شبهة','جواب','نقد','حكم','قيد','فائدة','تنبيه','خلاف','شرط','مسألة','تطبيق'}

def verify(tree, pages):
    """يعيد (عدد الاقتباسات، قائمة الخلل). كل عقدة: {t,k?,p,q?,c?} و p رقم صفحة 1-based أو [من,إلى]."""
    bad = []
    tot = [0]
    PN = [nrm(x) for x in pages]
    def w(n, path):
        if not isinstance(n, dict) or not n.get('t'):
            bad.append(('-', str(path), 'عقدة بلا عنوان t'))
            return
        p = n.get('p')
        if p is None:
            bad.append(('-', n['t'][:40], 'بلا مرجع صفحة p'))
            pp = None
        else:
            pp = p if isinstance(p, int) else p[0]
            if not (1 <= pp <= len(pages)):
                bad.append((str(pp), n['t'][:40], 'صفحة خارج النطاق'))
        if 'k' in n and n['k'] not in KINDS:
            bad.append((str(pp), n['t'][:40], 'نوع k غير معروف: %s' % n['k']))
        if 'q' in n:
            tot[0] += 1
            q = nrm(n['q'])
            ok = pp and (q in PN[pp - 1] or (pp < len(PN) and q in PN[pp - 1] + ' ' + PN[pp]))
            if not ok:
                bad.append((str(pp), n['t'][:40], 'الاقتباس غير مطابق: «%s…»' % n['q'][:50]))
        for c in n.get('c', []) or []:
            w(c, path + [n['t']])
    w(tree, [])
    return tot[0], bad

def main():
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(2)
    bid = sys.argv[1]
    tj_path = sys.argv[2] if len(sys.argv) > 2 else 'data/tashjir/%s.json' % bid
    book_path = 'data/books/%s.json' % bid
    for path in (tj_path, book_path):
        if not os.path.exists(path):
            print('الملف غير موجود: %s' % path)
            sys.exit(2)
    tj = json.load(open(tj_path, encoding='utf-8'))
    book = json.load(open(book_path, encoding='utf-8'))
    tree = tj.get('tree', tj)
    pages = book['pages']
    tot, bad = verify(tree, pages)
    print('الكتاب: %s · الصفحات: %d · الاقتباسات المفحوصة: %d' % (bid, len(pages), tot))
    if bad:
        print('خلل: %d' % len(bad))
        for pp, t, msg in bad[:40]:
            print('  ص%s · %s · %s' % (pp, t, msg))
        sys.exit(1)
    print('سليم: كل الاقتباسات مطابقة لنص الكتاب.')
    sys.exit(0)

if __name__ == '__main__':
    main()
