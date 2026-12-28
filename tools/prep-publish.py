#!/usr/bin/env python3
"""نشر نص كتاب مجهَّز (prep/<id>/txt في R2 الخاص) إلى data/books/<id>.json بعد اعتماد المالك إظهاره.

يكمل ما بدأه prep-register: الكتب سُجّلت مخفية وصفحاتها فارغة (النص يبقى خاصًا ما دام الكتاب مخفيًا).
بعد رفع الإخفاء باعتماد المالك يُستدعى هذا السكربت فينزّل نص الصفحات المدقق ويملأ به ملف الكتاب العام،
ويحدّث size في الفهرس ويستبدل عبارة «النص قيد التحويل» من المصدر.
لا يمس كتابًا ما زال hidden=true (حماية من التسرّب). الاستعمال: PUB_BOOKS=id1,id2 python3 tools/prep-publish.py
"""
import json, os, time, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = os.environ.get("SITE_URL", "https://dawahlibrary.org").rstrip("/")
UA = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36 sdsl-bot"}
_tok = [0, ""]


def oidc():
    if time.time() - _tok[0] > 240:
        u = os.environ["ACTIONS_ID_TOKEN_REQUEST_URL"] + "&audience=sdsl-library"
        r = urllib.request.Request(u, headers={"Authorization": "bearer " + os.environ["ACTIONS_ID_TOKEN_REQUEST_TOKEN"]})
        _tok[1] = json.loads(urllib.request.urlopen(r, timeout=30).read())["value"]; _tok[0] = time.time()
    return _tok[1]


_RURL = {}


def read_url(bid, i):
    """روابط القراءة دفعةً (٥٠٠ صفحة باستدعاء دالة واحد) حفظًا لحصة دوال Cloudflare؛ وإلا فالطلب المفرد."""
    if (bid, i) not in _RURL:
        a = ((i - 1) // 500) * 500 + 1
        try:
            r = urllib.request.Request(SITE + "/api/r2put?prepts=%s:%d-%d" % (bid, a, a + 499), headers={"authorization": "Bearer " + oidc(), **UA})
            for k, u in (json.loads(urllib.request.urlopen(r, timeout=60).read()).get("urls") or {}).items():
                _RURL[(bid, int(k))] = u
        except Exception:
            pass
    if (bid, i) in _RURL:
        return _RURL[(bid, i)]
    r = urllib.request.Request(SITE + "/api/r2put?prept=%s:%d" % (bid, i), headers={"authorization": "Bearer " + oidc(), **UA})
    return json.loads(urllib.request.urlopen(r, timeout=60).read())["url"]


def page(bid, i):
    for t in range(4):
        try:
            url = read_url(bid, i)
            return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read().decode("utf-8")
        except Exception:
            if t == 3:
                raise
            time.sleep(2 * (t + 1))


def main():
    catp = os.path.join(ROOT, "data", "catalog.json")
    cat = json.load(open(catp, encoding="utf-8"))
    books = {b["id"]: b for b in cat["books"]}
    for bid in [x.strip() for x in os.environ.get("PUB_BOOKS", "").split(",") if x.strip()]:
        b = books.get(bid)
        if not b:
            print("غير موجود في الفهرس، تخطّيت:", bid); continue
        if b.get("hidden"):
            print("ما زال مخفيًا (لا نشر لنصه)، تخطّيت:", bid); continue
        cfgp = os.path.join(ROOT, "prep-queue", bid + ".json")
        cfg = json.load(open(cfgp, encoding="utf-8")) if os.path.exists(cfgp) else {}
        n = int(cfg.get("n") or b.get("n") or 0)
        if cfg and int(cfg.get("ocr_done") or 0) < n:
            print("OCR غير مكتمل، تخطّيت:", bid, cfg.get("ocr_done"), n); continue
        pages = [page(bid, i) for i in range(1, n + 1)]
        shard = {"id": bid, "pages": pages, "toc": [], "pl": ["ص %d" % (i + 1) for i in range(n)]}
        s = json.dumps(shard, ensure_ascii=False, separators=(",", ":"))
        open(os.path.join(ROOT, "data", "books", bid + ".json"), "w", encoding="utf-8").write(s)
        b["size"] = len(s.encode())
        b["source"] = (b.get("source") or "").replace("نسخة مصورة، النص قيد التحويل", "نص محوَّل آليًا من نسخة مصورة")
        nonempty = sum(1 for p in pages if p.strip())
        print("نُشر نص:", bid, b.get("title"), n, "صفحة؛ غير فارغة:", nonempty)
    cat["version"] = int(time.time() * 1000)
    json.dump(cat, open(catp, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))


main()
