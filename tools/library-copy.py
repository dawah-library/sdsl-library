#!/usr/bin/env python3
"""نسخة ثالثة من نصوص المكتبة خارج شركتي الاستضافة والمستودع (ق-٧٤، طلب المدير ٣٠ ديسمبر ٢٠٢٦).

المستودع عند GitHub والموقع عند Cloudflare، وهذه نسخة خاصة عند Supabase في حافظة library-copy المغلقة (لا رابط عامًّا لها).
فيها: كتب الدعوة ومجلداتها، والمقالات والفتاوى والبيانات، والفهرس، ومواد المشايخ والخطب والشبهات والموسوعات والطلائع.
ولا تشمل كتب المكتبة العامة (منقولة ومصادرها قائمة، وحجمها فوق الحد المجاني) ولا المصورات والصوت.

بعد الرفع تُنزَّل النسخة من جديد، وتُطابَق بصمتها، ويُستخرج منها كل ملف ويُقارن بأصله حرفًا بحرف؛ فلا تُسجَّل نسخة لم تُسترجع.
تبقى نسختان: الجديدة والتي قبلها. ولا تُحذف القديمة إلا بعد نجاح الجديدة. ولا رفع إن تجاوز المخزن ٩٠٠ ميغابايت (المجاني ١ غيغابايت).
السر: SUPABASE_SECRET_KEY. الاستعمال: python3 tools/library-copy.py [--local]  (--local: يبني ويفحص بلا رفع)"""
import datetime, glob, hashlib, io, json, os, subprocess, sys, tarfile, tempfile, urllib.error, urllib.request

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
URL = os.environ.get("SUPABASE_URL", "https://nqxkkdexpodjjwfdkxoq.supabase.co").rstrip("/") + "/storage/v1"
KEY, BUCKET, LOG = os.environ.get("SUPABASE_SECRET_KEY", "").strip(), "library-copy", "data/library-copies.json"
PART, LIMIT, KEEP = 45 * 1024 * 1024, 900 * 1024 * 1024, 2
DIRS = ["articles", "mawsua", "shubuhat", "sharh", "khutab", "athar", "bidaya", "tafsir", "fihris", "barnamaj", "majalla", "tala-mag", "paths.json", "catalog.json", "shubuhat.json", "posts.json", "quotes.json", "fawaid.json", "mutun.json", "tarajim.json"]


def files():
    c = json.load(open("data/catalog.json", encoding="utf-8")); out = []
    for b in c["books"]:
        if b.get("col") == "dawah":
            p = ("vols/%s.json" if b.get("vf") else "data/books/%s.json") % b["id"]
            if os.path.exists(p): out.append(p)
    for d in DIRS:
        p = "data/" + d
        out += [f for f in glob.glob(p + "/**/*", recursive=True) if os.path.isfile(f)] if os.path.isdir(p) else [p] if os.path.exists(p) else []
    out += sorted(glob.glob("data/tala*.json"))
    return sorted(set(out))


def call(method, path, data=None, ctype="application/json", raw=False):
    h = {"apikey": KEY, "User-Agent": "sdsl-library-copy/1.0", "Authorization": "Bearer " + KEY}
    if data is not None: h["Content-Type"] = ctype
    if ctype != "application/json": h["x-upsert"] = "true"
    b = urllib.request.urlopen(urllib.request.Request(URL + path, data=data, method=method, headers=h), timeout=600).read()
    return b if raw else json.loads(b or b"null")


def ls(prefix=""):
    return call("POST", "/object/list/" + BUCKET, json.dumps({"prefix": prefix, "limit": 1000}).encode())


def used():
    t = 0
    def walk(b, p):
        nonlocal t
        for x in call("POST", "/object/list/" + b, json.dumps({"prefix": p, "limit": 1000}).encode()):
            if x.get("id"): t += int((x.get("metadata") or {}).get("size") or 0)
            else: walk(b, (p + "/" if p else "") + x["name"])
    for b in call("GET", "/bucket"): walk(b["id"], "")
    return t


def main():
    os.chdir(R); F = files(); local = "--local" in sys.argv; tmp = tempfile.mkdtemp(); tar = os.path.join(tmp, "lib.tar.xz")
    subprocess.run(["tar", "-I", "xz -T0 -6", "-cf", tar, "-T", "-"], input="\n".join(F).encode(), check=True)
    data = open(tar, "rb").read(); sha = hashlib.sha256(data).hexdigest(); day = datetime.date.today().isoformat()
    parts = [data[i:i + PART] for i in range(0, len(data), PART)]
    print("%d ملفًا، %.1f م.ب في %d أجزاء" % (len(F), len(data) / 1e6, len(parts)))
    back = data
    if not local:
        if not KEY: sys.exit("لا مفتاح Supabase سري")
        if BUCKET not in [b["id"] for b in call("GET", "/bucket")]:
            call("POST", "/bucket", json.dumps({"id": BUCKET, "name": BUCKET, "public": False}).encode())
        if next(b for b in call("GET", "/bucket") if b["id"] == BUCKET).get("public"): sys.exit("الحافظة عامة: توقف الرفع")
        u = used()
        if u + len(data) > LIMIT: sys.exit("المخزن قارب الحد المجاني (%d م.ب): توقف الرفع" % (u // 1000000))
        for i, p in enumerate(parts): call("POST", "/object/%s/%s/part-%02d.bin" % (BUCKET, day, i + 1), p, "application/octet-stream")
        back = b"".join(call("GET", "/object/authenticated/%s/%s/part-%02d.bin" % (BUCKET, day, i + 1), raw=True) for i in range(len(parts)))
        if hashlib.sha256(back).hexdigest() != sha: sys.exit("بصمة النسخة المسترجعة لا تطابق")
    n = 0
    with tarfile.open(fileobj=io.BytesIO(back), mode="r:xz") as t:
        for m in t:
            if m.isfile():
                if t.extractfile(m).read() != open(m.name, "rb").read(): sys.exit("ملف لا يطابق أصله: " + m.name)
                n += 1
    if n != len(F): sys.exit("ملفات ناقصة: %d من %d" % (n, len(F)))
    print("استُرجعت النسخة وطابقت: %d ملفًا" % n)
    if local: return
    for d in sorted((x["name"] for x in ls() if not x.get("id")), reverse=True)[KEEP:]:
        call("DELETE", "/object/" + BUCKET, json.dumps({"prefixes": ["%s/%s" % (d, x["name"]) for x in ls(d)]}).encode()); print("أُزيلت نسختنا الأقدم", d)
    try: L = json.load(open(LOG, encoding="utf-8"))
    except FileNotFoundError: L = []
    L = [x for x in L if x["date"] != day] + [{"date": day, "files": n, "mb": round(len(data) / 1e6, 1), "parts": len(parts), "sha256": sha, "restored": True}]
    json.dump(L[-24:], open(LOG, "w", encoding="utf-8"), ensure_ascii=False, indent=1)


if __name__ == "__main__": main()
