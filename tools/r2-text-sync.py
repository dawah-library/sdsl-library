#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""رفع نصوص وفهارس الكتب المخفية إلى R2 — عبر /api/r2put برمز OIDC (لا مفاتيح في GitHub).

الافتراضي معاينة. --apply للرفع الفعلي. --check للتحقق من وجود الكائنات.
المفاتيح: books/<id>.json و idx/<id>.json في الحاوية نفسها.
الفحص: POST {check:[...]} يعيد روابط قراءة موقّعة (900 ثانية) لمجموعة المفاتيح،
ثم GET لكل رابط بترويسة Range: bytes=0-0 — فـ200/206 = موجود، و404 = غير موجود.
(لا HEAD على رابط موقّع لـPUT: توقيع S3 يغطي الطريقة، فترد 403 بطبيعتها.)
يحتاج: ACTIONS_ID_TOKEN_REQUEST_URL/TOKEN (صلاحية id-token: write).
"""
import json, os, pathlib, sys, time, urllib.request, urllib.error

SITE = os.environ.get('SITE_URL', 'https://dawahlibrary.org').rstrip('/')
UA = {'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) sdsl-bot'}
APPLY = '--apply' in sys.argv
CHECK = '--check' in sys.argv
ROOT = pathlib.Path('.')

def oidc():
    u = os.environ['ACTIONS_ID_TOKEN_REQUEST_URL'] + '&audience=sdsl-library'
    r = urllib.request.Request(u, headers={'Authorization': 'bearer ' + os.environ['ACTIONS_ID_TOKEN_REQUEST_TOKEN']})
    return json.loads(urllib.request.urlopen(r, timeout=30).read())['value']

def post(body, tok):
    r = urllib.request.Request(SITE + '/api/r2put', data=json.dumps(body).encode(), method='POST',
                               headers={'content-type': 'application/json', 'authorization': 'Bearer ' + tok, **UA})
    return json.loads(urllib.request.urlopen(r, timeout=60).read())

def presign(keys, tok):
    out = {}
    for i in range(0, len(keys), 200):
        out.update(post({'keys': keys[i:i + 200]}, tok)['urls'])
    return out

def sign_check(keys, tok):
    out = {}
    for i in range(0, len(keys), 200):
        out.update(post({'check': keys[i:i + 200]}, tok)['check'])
    return out

def main():
    cat = ROOT / 'data' / 'catalog.json'
    if not cat.exists():
        print('::error::لا يوجد data/catalog.json'); sys.exit(1)
    data = json.loads(cat.read_text(encoding='utf-8'))
    books = data['books'] if isinstance(data, dict) else data
    hidden = [b['id'] for b in books if isinstance(b, dict) and b.get('hidden') is True and b.get('id')]
    items = []
    for bid in hidden:
        for sub in ('books', 'idx'):
            p = ROOT / 'data' / sub / (bid + '.json')
            if p.exists():
                items.append(('%s/%s.json' % (sub, bid), p))
    print('ملفات مرشحة:', len(items), 'من', len(hidden), 'كتابًا مخفيًا')
    if not APPLY and not CHECK:
        for k, p in items[:5]:
            print('dry-run:', k, p.stat().st_size, 'bytes')
        print('::notice::r2-text-sync dry-run: %d ملفًا' % len(items)); return
    tok = oidc()
    keys = [k for k, _ in items]
    ok = fail = 0
    if APPLY:
        urls = presign(keys, tok)
        missing = [k for k in keys if k not in urls]
        if missing:
            print('::error::الواجهة لم توقّع %d مفتاحًا (أولها %s)' % (len(missing), missing[:3]))
            sys.exit(1)
        print('::notice::توقيع مفاتيح الرفع: %d/%d' % (len(urls), len(keys)))
        for k, p in items:
            body = p.read_bytes()
            for t in range(4):
                try:
                    urllib.request.urlopen(urllib.request.Request(urls[k], data=body, method='PUT',
                                            headers={'Content-Type': 'application/json'}), timeout=300).read()
                    ok += 1; break
                except Exception as e:
                    if t == 3:
                        fail += 1; print('::error::فشل رفع %s: %r' % (k, e))
                    else:
                        time.sleep(3 * (t + 1))
        print('::notice::r2-text-sync: رُفع %d، فشل %d' % (ok, fail))
    if CHECK:
        cu = sign_check(keys, tok)
        miss = [k for k in keys if k not in cu]
        if miss:
            print('::error::الواجهة لم توقّع قراءة %d مفتاحًا (أولها %s)' % (len(miss), miss[:3]))
            sys.exit(1)
        print('::notice::توقيع مفاتيح الفحص: %d/%d' % (len(cu), len(keys)))
        st_ok = st_miss = 0
        for k in keys:
            code = 0
            try:
                r = urllib.request.urlopen(urllib.request.Request(cu[k], headers={'Range': 'bytes=0-0', **UA}), timeout=30)
                code = r.status
            except urllib.error.HTTPError as e:
                code = e.code
            except Exception:
                code = 0
            if code in (200, 206):
                st_ok += 1
            else:
                st_miss += 1
                if st_miss <= 8: print('MISSING %s -> %s' % (k, code))
        print('::notice::فحص الوجود: موجود %d، مفقود %d من %d' % (st_ok, st_miss, len(keys)))
        if st_miss: fail = max(fail, 1)
    print('RESULT apply=%s check=%s uploaded=%d failed=%d' % (APPLY, CHECK, ok, fail))
    sys.exit(0 if fail == 0 else 1)

if __name__ == '__main__':
    main()
