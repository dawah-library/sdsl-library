#!/usr/bin/env python3
"""تسجيل كتاب مجهَّز في مسار prep (R2 الخاص) في الموقع مخفيًا: ينزّل نص الصفحات prep/<id>/txt/pNNNN.txt (عبر /api/r2put?prept=<id>:NNNN برمز OIDC)
ويكتب data/books/<id>.json (كل الصفحات «خفيفة» lite = غير مدققة) ويضيف إدخال الفهرس hidden=true بمؤلف prep-queue/<id>.json.
لا ينشر ولا يرفع الإخفاء. لا يمس أي كتاب موجود (يتخطى ويبلغ). الاستعمال: PREG_BOOKS=id1,id2 python3 tools/prep-register.py"""
import importlib.util, json, os, sys, time, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location("intake_scan", os.path.join(ROOT, "tools", "intake-scan.py"))
IS = importlib.util.module_from_spec(spec); spec.loader.exec_module(IS)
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
    """روابط القراءة دفعةً (٥٠٠ صفحة باستدعاء دالة واحد): كان طلب لكل صفحة يستنفد حصة دوال Cloudflare اليومية
    (١٠٠ ألف) فيتعطل الموقع كله حتى منتصف الليل. وإن لم تدعم الواجهة الدفعات فالطلب المفرد كما كان."""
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
    for t in range(3):
        try:
            url = read_url(bid, i)
            return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read().decode("utf-8")
        except urllib.error.HTTPError as e:
            if e.code == 404: return None
            if t == 2: return ""
            time.sleep(2 * (t + 1))
        except Exception:
            if t == 2: return ""
            time.sleep(2 * (t + 1))
def main():
    catp = IS.CATP
    cat = json.load(open(catp, encoding="utf-8"))
    for bid in [x for x in os.environ.get("PREG_BOOKS", "").split(",") if x]:
        if any(b["id"] == bid for b in cat["books"]):
            print("موجود في الفهرس، تخطّيت:", bid); continue
        cfg = json.load(open(os.path.join(ROOT, "prep-queue", bid + ".json"), encoding="utf-8"))
        n = int(cfg["n"])
        if int(cfg.get("ocr_done") or 0) < n:
            print("OCR غير مكتمل، تخطّيت:", bid, cfg.get("ocr_done"), n); continue
        pages = [page(bid, i) for i in range(1, n + 1)]
        missing = sum(1 for x in pages if x is None)
        if missing:
            print("prep text missing, skip:", bid, missing, "of", n)
            continue
        entry = IS.register(cat, cfg, bid, n)
        shard = {"id": bid, "pages": pages, "toc": [], "pl": ["ص %d" % (i + 1) for i in range(n)], "lite": [i for i, p in enumerate(pages) if p.strip()]}
        s = json.dumps(shard, ensure_ascii=False, separators=(",", ":"))
        open(os.path.join(ROOT, "data", "books", bid + ".json"), "w", encoding="utf-8").write(s)
        entry["hidden"] = True; entry["size"] = len(s.encode()); entry["lite"] = len(shard["lite"])
        entry["pdf"] = "r2"
        entry["source"] = (cfg.get("source") or "") + " — نص محوَّل آليًا من نسخة مصورة، يحتاج مراجعة"
        print("سُجّل مخفيًا:", bid, cfg.get("title"), n, "صفحة؛ غير فارغة:", len(shard["lite"]))
    cat["version"] = int(time.time() * 1000)
    json.dump(cat, open(catp, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
main()
