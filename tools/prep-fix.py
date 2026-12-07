#!/usr/bin/env python3
"""إصلاح موجّه لصفحات النص المخزن prep/<id>/txt/pNNNN.txt.

وضعان:
  dump  --id BID --pages 50,100   يطبع نص الصفحة كاملًا إلى السجل (لاستخراج المراسم)
  apply --id BID                  يقرأ prep-fixes/BID.json: قائمة إصلاحات
        {page, start, end, replacement}
        start/end: مرسمان من النص المخزن نفسه (يطابقان حرفيًا)، replacement يحل
        محل المقطع من أول start إلى آخر end (شاملًا المرسمان). يتحقق قبل الكتابة
        وبعدها، ويرفض المس إن لم يطابق أي مرسم.
"""
import json, os, sys, time, urllib.request

SITE = "https://dawahlibrary.org"
UA = {"User-Agent": "prep-fix"}


def oidc_token():
    tok = os.environ.get("ACTIONS_ID_TOKEN_REQUEST_TOKEN")
    url = os.environ.get("ACTIONS_ID_TOKEN_REQUEST_URL")
    r = urllib.request.Request(url + "&audience=sdsl-library", headers={"authorization": "Bearer " + tok})
    return json.loads(urllib.request.urlopen(r, timeout=30).read())["value"]


def api_get(qs):
    r = urllib.request.Request(SITE + "/api/r2put?" + qs, headers={"authorization": "Bearer " + oidc_token(), **UA})
    return json.loads(urllib.request.urlopen(r, timeout=60).read())["url"]


def api_post(keys):
    body = json.dumps({"keys": keys}).encode()
    r = urllib.request.Request(SITE + "/api/r2put", data=body, method="POST",
                               headers={"content-type": "application/json", "authorization": "Bearer " + oidc_token(), **UA})
    return json.loads(urllib.request.urlopen(r, timeout=60).read())["urls"]


def get_page(bid, pg):
    url = api_get("prept=%s:%d" % (bid, pg))
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read().decode("utf-8")


def put_page(bid, pg, text):
    key = "prep/%s/txt/p%04d.txt" % (bid, pg)
    url = api_post([key])[key]
    urllib.request.urlopen(urllib.request.Request(url, data=text.encode("utf-8"), method="PUT",
                                                  headers={"Content-Type": "text/plain; charset=utf-8", **UA}), timeout=120).read()


def main():
    args = sys.argv[1:]
    mode = args[0]
    bid = args[args.index("--id") + 1]
    if mode == "dump":
        pages = [int(x) for x in args[args.index("--pages") + 1].split(",")]
        for pg in pages:
            t = get_page(bid, pg)
            print("== صفحة %d (طول %d) ==" % (pg, len(t)))
            print(t)
        return 0
    if mode == "apply":
        fixes = json.load(open("prep-fixes/%s.json" % bid, encoding="utf-8"))
        done, failed = 0, 0
        for fx in fixes:
            pg = fx["page"]
            t = get_page(bid, pg)
            i = t.find(fx["start"])
            j = t.find(fx["end"], i + len(fx["start"])) if i >= 0 else -1
            if i < 0 or j < 0:
                print("تخطي صفحة %d: مرسم لا يطابق النص المخزن" % pg)
                failed += 1
                continue
            new = t[:i] + fx["replacement"] + t[j + len(fx["end"]):]
            put_page(bid, pg, new)
            time.sleep(1)
            chk = get_page(bid, pg)
            if fx["replacement"][:60] in chk and fx["start"] not in chk.replace(fx["replacement"], ""):
                print("أُصلحت صفحة %d (%d -> %d حرفًا)" % (pg, len(t), len(new)))
                done += 1
            else:
                print("فشل تحقق ما بعد الكتابة لصفحة %d" % pg)
                failed += 1
        print("== الحصيلة: %d أُصلحت، %d تخطى/فشل ==" % (done, failed))
        return 1 if failed else 0
    print("وضع مجهول:", mode)
    return 2


if __name__ == "__main__":
    sys.exit(main())
