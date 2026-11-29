#!/usr/bin/env python3
"""أرشفة أصول صندوق الرفع الخاص (Supabase Storage: inbox) إلى R2 (inbox-archive/<الاسم>): نسخ فقط ولا حذف من Supabase أبدًا.
الوضع list: يسرد الملفات وأحجامها (طلب قراءة صغير، لا تنزيل ولا نقل). الوضع copy: ينزّل الملف المعالَج ويرفعه ويتحقق من ETag=md5.
لا يلمس بيانات الموقع ولا الكتب. السجل (بلا محتوى): data/inbox-archive.json"""
import os, sys, json, hashlib, urllib.request, datetime
URL = os.environ.get("SUPABASE_URL", "https://nqxkkdexpodjjwfdkxoq.supabase.co").rstrip("/")
KEY = os.environ.get("SUPABASE_SECRET_KEY") or os.environ.get("SUPABASE_SERVICE_ROLE_KEY") or ""
SITE = os.environ.get("SITE_URL", "https://dawahlibrary.org").rstrip("/")
LOG = "data/inbox-archive.json"
UA = "Mozilla/5.0 (X11; Linux x86_64) Chrome/126.0 sdsl-bot"
def hdr():
    h = {"apikey": KEY, "content-type": "application/json"}
    if not KEY.startswith("sb_"): h["Authorization"] = "Bearer " + KEY
    return h
def sb(path, body=None):
    for auth in (False, True):
        h = hdr()
        if auth: h["Authorization"] = "Bearer " + KEY
        try:
            r = urllib.request.Request(URL + "/storage/v1" + path, data=json.dumps(body).encode() if body is not None else None, headers=h, method="POST" if body is not None else "GET")
            return json.loads(urllib.request.urlopen(r, timeout=60).read())
        except Exception as e: last = e
    raise last
def listing():
    out, off = [], 0
    while True:
        part = sb("/object/list/inbox", {"prefix": "", "limit": 100, "offset": off, "sortBy": {"column": "name", "order": "asc"}})
        out += [x for x in part if x.get("id")]
        if len(part) < 100: return out
        off += 100
def oidc():
    u = os.environ["ACTIONS_ID_TOKEN_REQUEST_URL"] + "&audience=sdsl-library"
    r = urllib.request.Request(u, headers={"Authorization": "bearer " + os.environ["ACTIONS_ID_TOKEN_REQUEST_TOKEN"]})
    return json.loads(urllib.request.urlopen(r, timeout=30).read())["value"]
def put(key, data):
    r = urllib.request.Request(SITE + "/api/r2put", data=json.dumps({"keys": [key]}).encode(), method="POST", headers={"content-type": "application/json", "authorization": "Bearer " + oidc(), "User-Agent": UA})
    url = json.loads(urllib.request.urlopen(r, timeout=60).read())["urls"][key]
    resp = urllib.request.urlopen(urllib.request.Request(url, data=data, method="PUT", headers={"Content-Type": "application/octet-stream"}), timeout=600)
    return (resp.headers.get("ETag") or "").strip('"')
def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else "list"
    only = set(sys.argv[2].split(",")) if len(sys.argv) > 2 and sys.argv[2] else set()
    if not KEY: print("لا مفتاح"); return 1
    objs = listing(); tot = sum(int((o.get("metadata") or {}).get("size") or 0) for o in objs)
    print("ملفات:", len(objs), "الحجم الكلي م.ب:", round(tot / 1048576, 1))
    for o in objs: print(" ", o["name"], round(int((o.get("metadata") or {}).get("size") or 0) / 1048576, 2), "م.ب")
    if mode != "copy": return 0
    log = json.load(open(LOG, encoding="utf-8")) if os.path.exists(LOG) else {"note": "سجل أرشفة صندوق الرفع إلى R2 (نسخ فقط، بلا حذف)", "items": {}}
    for o in objs:
        n = o["name"]
        if only and n not in only: continue
        if log["items"].get(n, {}).get("ok"): continue
        j = sb("/object/sign/inbox/" + n, {"expiresIn": 600}); su = j.get("signedURL") or j.get("signedUrl")
        su = su if su.startswith("http") else URL + "/storage/v1" + su
        data = urllib.request.urlopen(su, timeout=600).read(); md5 = hashlib.md5(data).hexdigest()
        etag = put("inbox-archive/" + n, data)
        ok = etag == md5
        log["items"][n] = {"bytes": len(data), "md5": md5, "etag": etag, "ok": ok, "at": datetime.datetime.utcnow().isoformat() + "Z"}
        print("نُسخ" if ok else "فشل التحقق", n, len(data))
        json.dump(log, open(LOG, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    return 0
sys.exit(main())
