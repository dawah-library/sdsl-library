#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""جلب مانيفست مخزن R2 وقائمة مفاتيحه، لحارس التمرير في cf-deploy.

الهوية برمز OIDC عبر /api/r2put (لا مفاتيح R2 في GitHub):
  POST {check:[...]} → روابط قراءة موقّعة (900 ثانية) لمجموعة المفاتيح.
  books/_manifest.json يُقرأ كاملًا (404 = لا مانيفست بعد → {}).
  وجود books/<id>.json يُفحص بـGET وترويسة Range: bytes=0-0 (200/206 = موجود).

المخرجات: ملف مانيفست وملف مفاتيح (مفتاح في كل سطر) لحارس التمرير.
الفشل مقصود ومغلق: أي مفتاح لم يُوقّع، أو مانيفست يرد خطأ غير 404 = خروج 1،
حتى لا يمرّ الحارس على قائمة مفاتيح فارغة فيظنّ كل شيء سليمًا.
"""
import json, os, sys, urllib.request, urllib.error, pathlib

SITE = os.environ.get('SITE_URL', 'https://dawahlibrary.org').rstrip('/')
UA = {'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) sdsl-bot'}
args = sys.argv[1:]
def opt(name, default):
    return args[args.index(name) + 1] if name in args and args.index(name) + 1 < len(args) else default
OUT_M = opt('--out-manifest', '/tmp/manifest.json')
OUT_K = opt('--out-keys', '/tmp/r2keys.txt')

def oidc():
    u = os.environ['ACTIONS_ID_TOKEN_REQUEST_URL'] + '&audience=sdsl-library'
    r = urllib.request.Request(u, headers={'Authorization': 'bearer ' + os.environ['ACTIONS_ID_TOKEN_REQUEST_TOKEN']})
    return json.loads(urllib.request.urlopen(r, timeout=30).read())['value']

def post(body, tok):
    r = urllib.request.Request(SITE + '/api/r2put', data=json.dumps(body).encode(), method='POST',
                               headers={'content-type': 'application/json', 'authorization': 'Bearer ' + tok, **UA})
    return json.loads(urllib.request.urlopen(r, timeout=60).read())

def get(url, rng=None):
    h = dict(UA)
    if rng:
        h['Range'] = rng
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=h), timeout=60) as r:
            return r.status, r.read()
    except urllib.error.HTTPError as e:
        return e.code, b''

def main():
    cat = pathlib.Path('data/catalog.json')
    if not cat.exists():
        print('::error::لا يوجد data/catalog.json'); sys.exit(1)
    data = json.loads(cat.read_text(encoding='utf-8'))
    books = data['books'] if isinstance(data, dict) else data
    hidden = sorted(b['id'] for b in books if isinstance(b, dict) and b.get('hidden') is True and b.get('id'))
    keys = ['books/_manifest.json'] + ['books/%s.json' % i for i in hidden]
    tok = oidc()
    urls = {}
    for i in range(0, len(keys), 200):
        urls.update(post({'check': keys[i:i + 200]}, tok)['check'])
    missing = [k for k in keys if k not in urls]
    if missing:
        print('::error::الواجهة لم توقّع %d مفتاحًا (أولها %s)' % (len(missing), missing[:3])); sys.exit(1)
    print('::notice::توقيع مفاتيح المخزن: %d/%d' % (len(urls), len(keys)))
    mcode, mbody = get(urls['books/_manifest.json'])
    if mcode == 404:
        man = {}
        print('::notice::لا مانيفست في المخزن بعد (404) — يُعامَل فارغًا')
    elif mcode in (200, 206):
        try:
            man = json.loads(mbody)
        except Exception as e:
            print('::error::مانيفست غير مقروء: %r' % (e,)); sys.exit(1)
        print('::notice::مانيفست مقروء: %d كتابًا' % len((man.get('books') or {})))
    else:
        print('::error::مانيفست يرد %s' % mcode); sys.exit(1)
    pathlib.Path(OUT_M).write_text(json.dumps(man, ensure_ascii=False), encoding='utf-8')
    present = []
    for k in keys[1:]:
        code, _ = get(urls[k], 'bytes=0-0')
        if code in (200, 206):
            present.append(k)
        elif code != 404:
            print('::error::فحص %s رد %s' % (k, code)); sys.exit(1)
    pathlib.Path(OUT_K).write_text('\n'.join(present) + ('\n' if present else ''), encoding='utf-8')
    print('::notice::كائنات موجودة في المخزن: %d من %d' % (len(present), len(keys) - 1))

if __name__ == '__main__':
    main()
