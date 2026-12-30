#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""رفع نصوص وفهارس الكتب المخفية إلى R2 — عبر /api/r2put برمز OIDC (لا مفاتيح في GitHub).

الافتراضي معاينة. --apply للرفع الفعلي. --check للتحقق من وجود الكائنات.
المفاتيح: books/<id>.json و idx/<id>.json في الحاوية نفسها.
يحتاج: ACTIONS_ID_TOKEN_REQUEST_URL/TOKEN (صلاحية id-token: write) — أو --check فقط لا يحتاج رفعًا.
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

def presign(keys, tok):
    out = {}
    for i in range(0, len(keys), 200):
        body = json.dumps({'keys': keys[i:i + 200]}).encode()
        r = urllib.request.Request(SITE + '/api/r2put', data=body, method='POST',
                                   headers={'content-type': 'application/json', 'authorization': 'Bearer ' + tok, **UA})
        out.update(json.loads(urllib.request.urlopen(r, timeout=60).read())['urls'])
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
    urls = presign(keys, tok)
    missing = [k for k in keys if k not in urls]
    if missing:
        print('::error::الواجهة لم توقّع %d مفتاحًا (أولها %s)' % (len(missing), missing[:3]))
        sys.exit(1)
    print('::notice::توقيع المفاتيح: %d/%d' % (len(urls), len(keys)))
    ok = fail = 0
    if APPLY:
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
        st_ok = st_miss = 0
        for k in keys:
            code = None
            try:
                urllib.request.urlopen(urllib.request.Request(urls[k], method='HEAD'), timeout=30)
                code = 200
            except urllib.error.HTTPError as e:
                code = e.code
            except Exception:
                code = 0
            if code in (200, 405): st_ok += 1
            else:
                st_miss += 1
                if st_miss <= 5: print('MISSING %s -> %s' % (k, code))
        print('::notice::فحص الوجود: موجود %d، مفقود %d' % (st_ok, st_miss))
        if st_miss: fail = max(fail, 1)
    print('RESULT apply=%s check=%s uploaded=%d failed=%d' % (APPLY, CHECK, ok, fail))
    sys.exit(0 if fail == 0 else 1)

if __name__ == '__main__':
    main()
