#!/usr/bin/env python3
"""مسار التجهيز الخاص (قرار المالك): الكتب المصورة الواردة تُجهَّز في مخزن R2 تحت prep/ أولًا —
تفريغ نص وتحسين وتشكيل بأدوات محلية مجانية — ثم تُسجَّل في الموقع جاهزة تحت مؤلفها الصحيح.
لا يسجَّل شيء في data/catalog.json هنا ولا يظهر للزوار.

يقرأ scan-inbox/<id>.json (إعدادات الكتاب) والكتاب مقسمًا scan-inbox/<id>.partNNN مع <id>.ready، في:
  ١) يجمع الأجزاء ويرفع النسخة المصورة إلى prep/<id>/book.pdf (مخزن خاص)
  ٢) يرفع بيانات الكتاب إلى prep/<id>/meta.json
  ٣) ينقل الإعداد إلى prep-queue/<id>.json (قائمة التجهيز في المستودع) ويحذف الأجزاء من scan-inbox

--plan            يطبع JSON بمعرّفات الكتب الجاهزة لمصفوفة المهمة
--one <id>        يعالج كتابًا واحدًا
"""
import json, os, subprocess, sys, tempfile, urllib.request, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INBOX = os.path.join(ROOT, "scan-inbox")
QUEUE = os.path.join(ROOT, "prep-queue")
SITE = os.environ.get("SITE_URL", "https://dawahlibrary.org").rstrip("/")
UA = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36 sdsl-bot"}


def oidc_token():
    u = os.environ["ACTIONS_ID_TOKEN_REQUEST_URL"] + "&audience=sdsl-library"
    r = urllib.request.Request(u, headers={"Authorization": "bearer " + os.environ["ACTIONS_ID_TOKEN_REQUEST_TOKEN"]})
    return json.loads(urllib.request.urlopen(r, timeout=30).read())["value"]


URLS = {}
def prepare(keys):
    for i in range(0, len(keys), 200):
        body = json.dumps({"keys": keys[i:i + 200]}).encode()
        r = urllib.request.Request(SITE + "/api/r2put", data=body, method="POST",
                                   headers={"content-type": "application/json", "authorization": "Bearer " + oidc_token(), **UA})
        URLS.update(json.loads(urllib.request.urlopen(r, timeout=60).read())["urls"])


def upload(path_or_bytes, key, ctype="application/octet-stream"):
    if key not in URLS:
        prepare([key])
    data = open(path_or_bytes, "rb").read() if isinstance(path_or_bytes, str) else path_or_bytes
    for t in range(4):
        try:
            req = urllib.request.Request(URLS[key], data=data, method="PUT", headers={"Content-Type": ctype, **UA})
            urllib.request.urlopen(req, timeout=600).read()
            return
        except Exception as e:
            if t == 3:
                raise
            print("  إعادة رفع", key, e); time.sleep(3 * (t + 1))


def ready_ids(only=None):
    ids = []
    if not os.path.isdir(INBOX):
        return ids
    for f in sorted(os.listdir(INBOX)):
        if not f.endswith(".ready"):
            continue
        base = f[:-6]
        if only and base != only:
            continue
        if not os.path.exists(os.path.join(INBOX, base + ".json")):
            continue
        n = int((open(os.path.join(INBOX, f)).read().strip() or "0"))
        parts = [x for x in os.listdir(INBOX) if x.startswith(base + ".part")]
        if n and len(parts) == n:
            ids.append(base)
        else:
            print("أجزاء ناقصة:", base, len(parts), "من", n)
    return ids


def pages_count(pdf):
    out = subprocess.run(["pdfinfo", pdf], capture_output=True, text=True).stdout
    for line in out.splitlines():
        if line.startswith("Pages:"):
            return int(line.split()[1])
    return 0


def main():
    args = sys.argv[1:]
    if args and args[0] == "--plan":
        only = os.environ.get("INTAKE_ONLY", "").strip() or None
        print(json.dumps(ready_ids(only), ensure_ascii=False))
        return
    only = args[1] if args[:1] == ["--one"] else None
    ids = ready_ids(only)
    if not ids:
        print("لا كتب جاهزة في scan-inbox"); return
    os.makedirs(QUEUE, exist_ok=True)
    done = []
    for bid in ids:
        cfg = json.load(open(os.path.join(INBOX, bid + ".json"), encoding="utf-8"))
        parts = sorted(x for x in os.listdir(INBOX) if x.startswith(bid + ".part"))
        dest = os.path.join(tempfile.gettempdir(), bid + ".pdf")
        with open(dest, "wb") as out:
            for x in parts:
                with open(os.path.join(INBOX, x), "rb") as fh:
                    out.write(fh.read())
        n = pages_count(dest)
        if not n:
            print("::warning::تعذر قراءة", bid); os.remove(dest); continue
        meta = dict(cfg); meta["id"] = bid; meta["n"] = n; meta["ocr_done"] = 0
        upload(dest, "prep/%s/book.pdf" % bid, "application/pdf")
        upload(json.dumps(meta, ensure_ascii=False).encode(), "prep/%s/meta.json" % bid, "application/json")
        json.dump(meta, open(os.path.join(QUEUE, bid + ".json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        for f in os.listdir(INBOX):
            if f == bid + ".json" or f == bid + ".ready" or f.startswith(bid + ".part"):
                os.remove(os.path.join(INBOX, f))
        os.remove(dest)
        print("== جُهِّز للمسار:", bid, meta.get("title"), n, "صفحة")
        done.append(bid)
    print("اكتمل:", len(done), "كتب")


if __name__ == "__main__":
    main()
