#!/usr/bin/env python3
"""فحص يومي لمخزن كتب اللغة (69148139): كل أصل مفهرس في intake/lugha-store.json
يجب أن يبقى موجودًا في R2 بحجمه المسجل. أي فقد أو تغيّر حجم يفشل المهمة."""
import json, os, sys, urllib.request

API = "https://dawahlibrary.org/api/r2put"
UA = {"User-Agent": "lugha-guard"}


def oidc_token():
    u = os.environ["ACTIONS_ID_TOKEN_REQUEST_URL"] + "&audience=sdsl-library"
    r = urllib.request.Request(u, headers={"Authorization": "bearer " + os.environ["ACTIONS_ID_TOKEN_REQUEST_TOKEN"]})
    return json.loads(urllib.request.urlopen(r, timeout=30).read())["value"]

def get(url, timeout=30):
    req = urllib.request.Request(url, headers={"User-Agent": "lugha-guard"})
    return urllib.request.urlopen(req, timeout=timeout)

def main():
    idx = json.load(open("intake/lugha-store.json", encoding="utf-8"))
    items = idx.get("items", [])
    if not items:
        print("الفهرس فارغ — لا شيء ليفحص"); return 0
    seen, bad = set(), []
    for it in items:
        iid, r2 = it.get("id", ""), it.get("r2", "")
        if not iid or iid in seen:
            bad.append(f"معرّف مكرر أو فارغ: {iid!r}"); continue
        seen.add(iid)
        epub = it.get("format") == "epub"  # نص رقمي بلا أصل مصور: لا يُطالب بحقل r2
        for f in ("title", "author", "edition", "status", "bytes") + (() if epub else ("r2",)):
            if not it.get(f):
                bad.append(f"{iid}: حقل ناقص {f}")
        if epub:
            continue
        if not r2.startswith("prep/") or not r2.endswith("/book.pdf"):
            bad.append(f"{iid}: موضع غير قياسي {r2}"); continue
        try:
            req = urllib.request.Request(f"{API}?prep={iid}", headers={"authorization": "Bearer " + oidc_token(), **UA})
            j = json.loads(urllib.request.urlopen(req, timeout=30).read())
            url = j.get("url", "")
            # التوقيع على رابط R2 مؤقت خاص بمنهج GET؛ طلب HEAD يكسر التوقيع (403)، فنطلب GET بنطاق بايت واحد
            req = urllib.request.Request(url, headers={"User-Agent": "lugha-guard", "Range": "bytes=0-0"})
            r = urllib.request.urlopen(req, timeout=30)
            cr = r.headers.get("Content-Range") or ""
            size = int(cr.split("/")[-1]) if "/" in cr else int(r.headers.get("Content-Length") or 0)
            if r.status not in (200, 206):
                bad.append(f"{iid}: الأصل غير متاح (HTTP {r.status})")
            elif it.get("bytes") and size != int(it["bytes"]):
                bad.append(f"{iid}: تغيّر الحجم {it['bytes']} -> {size}")
            else:
                print(f"{iid}: سليم ({size} بايت)")
        except Exception as e:
            bad.append(f"{iid}: تعذر الفحص: {e}")
    if bad:
        print("\nعيوب المخزن:", file=sys.stderr)
        for b in bad: print(" - " + b, file=sys.stderr)
        return 1
    print(f"\nكل الأصول سليمة ({len(items)})")
    return 0

sys.exit(main())
