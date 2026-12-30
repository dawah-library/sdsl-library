#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""رفع نصوص الكتب المخفية إلى R2 (خطوة 1 من تصميم نقل النص خلف بوابة الإدارة).

لا يمسّ الحاجز ولا app.js ولا manage.js. يعمل داخل cf-deploy أو يدويًا.
الافتراضي --dry-run: يعرض ما سيفعله فقط. الرفع الفعلي بـ--apply.

المتغيرات: R2_ACCOUNT_ID، R2_ACCESS_KEY_ID، R2_SECRET_ACCESS_KEY، R2_BUCKET.
المفاتيح: books/<id>.json و idx/<id>.json في الحاوية نفسها
"""
import hashlib, hmac, json, os, pathlib, sys, datetime, urllib.request

ROOT = pathlib.Path('.')
APPLY = '--apply' in sys.argv

def env(k):
    v = os.environ.get(k)
    if not v:
        print('::error::%s غير معرّف' % k); sys.exit(2)
    return v

def sign(key, msg): return hmac.new(key, msg.encode(), hashlib.sha256).digest()

def put(key, body, ctype='application/json'):
    acct, ak, sk, bucket = env('R2_ACCOUNT_ID'), env('R2_ACCESS_KEY_ID'), env('R2_SECRET_ACCESS_KEY'), env('R2_BUCKET')
    host = acct + '.r2.cloudflarestorage.com'
    now = datetime.datetime.now(datetime.timezone.utc)
    amz, day = now.strftime('%Y%m%dT%H%M%SZ'), now.strftime('%Y%m%d')
    payload = hashlib.sha256(body).hexdigest()
    path = '/' + bucket + '/' + '/'.join(key.split('/'))
    canon_headers = 'content-type:%s\nhost:%s\nx-amz-content-sha256:%s\nx-amz-date:%s\n' % (ctype, host, payload, amz)
    signed = 'content-type;host;x-amz-content-sha256;x-amz-date'
    creq = '\n'.join(['PUT', path, '', canon_headers, signed, payload])
    scope = '%s/auto/s3/aws4_request' % day
    sts = '\n'.join(['AWS4-HMAC-SHA256', amz, scope, hashlib.sha256(creq.encode()).hexdigest()])
    k = sign(sign(sign(sign(('AWS4' + sk).encode(), day), 'auto'), 's3'), 'aws4_request')
    sig = hmac.new(k, sts.encode(), hashlib.sha256).hexdigest()
    auth = 'AWS4-HMAC-SHA256 Credential=%s/%s, SignedHeaders=%s, Signature=%s' % (ak, scope, signed, sig)
    req = urllib.request.Request('https://' + host + path, data=body, method='PUT', headers={
        'Authorization': auth, 'Content-Type': ctype, 'x-amz-content-sha256': payload, 'x-amz-date': amz})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.status

def main():
    cat = ROOT / 'data' / 'catalog.json'
    if not cat.exists():
        print('::error::لا يوجد data/catalog.json'); sys.exit(1)
    data = json.loads(cat.read_text(encoding='utf-8'))
    books = data['books'] if isinstance(data, dict) else data
    hidden = [b['id'] for b in books if isinstance(b, dict) and b.get('hidden') is True and b.get('id')]
    done = skipped = 0
    for bid in hidden:
        for kind, sub in (('books', 'books'), ('idx', 'idx')):
            p = ROOT / 'data' / kind / (bid + '.json')
            if not p.exists():
                skipped += 1; continue
            body = p.read_bytes()
            key = '%s/%s.json' % (sub, bid)
            if not APPLY:
                print('dry-run: PUT %s (%d bytes)' % (key, len(body))); done += 1; continue
            try:
                st = put(key, body)
                print('PUT %s -> %s (%d bytes)' % (key, st, len(body))); done += 1
            except Exception as e:
                print('::error::فشل رفع %s: %r' % (key, e)); sys.exit(1)
    print('::notice::r2-text-sync: %s %d ملفًا، %d غير موجود%s' % ('رُفع' if APPLY else 'سيُرفع', done, skipped, '' if APPLY else ' (dry-run)'))

if __name__ == '__main__':
    main()
