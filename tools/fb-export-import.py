#!/usr/bin/env python3
"""استيراد المنشورات القديمة لحسابات المشايخ على فيسبوك من ملف «تنزيل معلوماتك» (طلب المدير، ١٩ ديسمبر ٢٠٢٦، ق-٣٣).

الجلب الآلي (tools/fb-harvest.js) يدخل زائرًا بلا حساب فلا يرى إلا أحدث المنشورات، والبحث في الحساب بالكلمة يحتاج تسجيل دخول
وهو ممنوع عندنا. فالقديم يأتي من صاحب الحساب نفسه: يطلب من فيسبوك نسخة منشوراته (الإعدادات ← «تنزيل معلوماتك» ← المنشورات،
بصيغة JSON)، ويرسل الملف إلى المدير فيضعه في Google Drive ويشغّل fb-export.yml بالرابط (مُقنَّع، لا يُحفظ في المستودع).

ما تفعله الأداة:
  - تقرأ ملفات المنشورات من الملف المضغوط دون فكّه على القرص (your_posts*.json في أي مجلد)، وتصلح ترميز فيسبوك المعطوب للعربية.
  - تستبعد ما كتبه صاحب الحساب على صفحات غيره، والقصير (< --min حرفًا، الافتراضي ٢٠٠).
  - تختار افتراضيًّا ما يتصل بالشبهات والردود (الكلمات الدالة في tools/shubuhat-mine.py)؛ و--all يأخذ الكل.
  - تتخطى المكرر: ما في data/posts.json أو في طابور المراجعة بنصه.
  - تضع كل منشور في «مراجعة المستجلب» (data/import-review.json، to=posts، حالة pending) بتاريخه الأصلي؛ والإدارة تعتمده فيُنشر
    في صفحة الكاتب بذلك التاريخ، ثم يدخل شواهد الردود (fb_posts في shubuhat-mine.py). لا يُنشر شيء بلا مراجعة، لأن الملف
    قد يحوي منشورات للأصدقاء فقط.

الاستعمال:
  python3 tools/fb-export-import.py --src fb-shryfth600832 --file export.zip [--all] [--min 200] [--max 400] [--dry]
"""
import argparse, datetime, glob, hashlib, importlib.util, io, json, os, re, sys, zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
Q = os.path.join(DATA, "import-review.json")

spec = importlib.util.spec_from_file_location("shb", os.path.join(ROOT, "tools", "shubuhat-mine.py"))
SHB = importlib.util.module_from_spec(spec); spec.loader.exec_module(SHB)


def J(p, d=None):
    try: return json.load(open(p, encoding="utf-8"))
    except Exception: return d


def fix(s):
    """فيسبوك يكتب UTF-8 بايتًا بايتًا في \\u00XX فتظهر العربية رموزًا؛ يُعاد بناؤها، ويبقى النص السليم كما هو."""
    s = str(s or "")
    try: return s.encode("latin-1").decode("utf-8")
    except Exception: return s


def export_files(path):
    """[(الاسم، محتوى JSON)] لملفات المنشورات: من zip (بلا فك على القرص) أو مجلد أو ملف JSON مفرد."""
    want = lambda n: re.search(r"(^|/)your_posts[^/]*\.json$", n) or re.search(r"(^|/)posts/[^/]*posts[^/]*\.json$", n)
    out = []
    if zipfile.is_zipfile(path):
        with zipfile.ZipFile(path) as z:
            for n in z.namelist():
                if want(n) and z.getinfo(n).file_size < 300e6:
                    with z.open(n) as f: out.append((n, json.load(io.TextIOWrapper(f, encoding="utf-8"))))
    elif os.path.isdir(path):
        for n in glob.glob(os.path.join(path, "**", "*.json"), recursive=True):
            if want(n.replace(os.sep, "/")): out.append((n, J(n, [])))
    else:
        out.append((path, J(path, [])))
    return out


def posts_of(files):
    """منشورات صاحب الحساب: (الطابع الزمني، النص، العنوان)."""
    for _, d in files:
        items = d if isinstance(d, list) else (d.get("status_updates_v2") or d.get("posts") or d.get("items") or [])
        for x in items:
            if not isinstance(x, dict): continue
            title = fix(x.get("title", ""))
            if re.search(r"timeline|على يوميات|في يوميات|على صفحة", title, re.I): continue  # ما كتبه على صفحات غيره
            txt = "\n".join(fix(y.get("post", "")) for y in (x.get("data") or []) if isinstance(y, dict) and y.get("post"))
            ts = x.get("timestamp") or 0
            if txt.strip() and ts: yield int(ts), txt.strip(), title


def relevant(t):
    n = SHB.norm(t)
    return bool(SHB.STRONG.search(t)) or len(set(m.group(0) for m in SHB.TOPIC.finditer(n))) >= 2


def sig(t):
    return SHB.norm(t)[:300]


def source(sid):
    sj = J(os.path.join(DATA, "sources.json"), {}); S = sj if isinstance(sj, list) else (sj.get("sources") or sj.get("items") or [])
    s = next((x for x in S if x.get("id") == sid), None)
    if not s or not (s.get("fb") or "facebook.com" in str(s.get("url", ""))): return None
    s["_prof"] = s.get("url") or ("https://www.facebook.com/" + str(s.get("fb") or "").strip("/"))
    return s


def enqueue(s, posts, take_all=False, minlen=200, mx=400, dry=False, tag="fb-export"):
    """posts: [(طابع زمني، النص، العنوان، الرابط)] ← «مراجعة المستجلب» بعد التصفية والتكرار. يعيد عدد المضاف. (يستعمله tools/fb-apify.py أيضًا)"""
    P = J(os.path.join(DATA, "posts.json"), {"items": []}); R = J(Q, {"items": []}); R.setdefault("items", [])
    seen = {sig(x.get("text", "")) for x in P.get("items", []) if x.get("text")} | {sig(x.get("text", "")) for x in R["items"] if x.get("text")}
    urls = {x.get("url") for x in P.get("items", []) if x.get("url")} | {x.get("u") for x in R["items"] if x.get("u") and x.get("u") != s["_prof"]}
    ids = {x.get("id") for x in R["items"]}
    n_all = n_short = n_off = n_dup = 0; add = []
    for ts, txt, title, url in sorted(posts, key=lambda p: -p[0]):
        n_all += 1
        if len(txt) < minlen: n_short += 1; continue
        if not take_all and not relevant(txt): n_off += 1; continue
        k = sig(txt); iid = s["id"] + "x" + hashlib.sha1(("%d|%s" % (ts, k)).encode()).hexdigest()[:10]
        if k in seen or iid in ids or (url and url in urls): n_dup += 1; continue
        seen.add(k); ids.add(iid)
        d = datetime.datetime.fromtimestamp(ts, datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        add.append({"id": iid, "src": s["id"], "srcName": s.get("name", ""), "col": s.get("col") or "dawah", "u": url or s["_prof"],
                    "t": txt.split("\n")[0][:90], "author": s.get("author", ""), "d": d, "text": txt[:20000], "st": "pending",
                    "at": datetime.datetime.now(datetime.timezone.utc).isoformat(), "lic": "", "to": "posts", "arc": tag})
        if len(add) >= mx: break
    print("%s — المنشورات: %d • قصيرة: %d • خارج موضوع الشبهات: %d • مكررة: %d • للمراجعة: %d" % (s.get("name", s["id"]), n_all, n_short, n_off, n_dup, len(add)))
    for x in add[:5]: print("  +", x["d"][:10], x["t"][:70])
    if not dry and add:
        R["items"].extend(add); json.dump(R, open(Q, "w", encoding="utf-8"), ensure_ascii=False)
    return len(add)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", required=True); ap.add_argument("--file", required=True)
    ap.add_argument("--all", action="store_true"); ap.add_argument("--min", type=int, default=200)
    ap.add_argument("--max", type=int, default=400); ap.add_argument("--dry", action="store_true")
    a = ap.parse_args()
    s = source(a.src)
    if not s: sys.exit("لا حساب فيسبوك بهذا المعرّف في data/sources.json: " + a.src)
    files = export_files(a.file)
    if not files: sys.exit("لم أجد ملفات المنشورات (your_posts*.json) في الملف. اطلب التنزيل بصيغة JSON لا HTML.")
    n = enqueue(s, [(ts, txt, title, "") for ts, txt, title in posts_of(files)], a.all, a.min, a.max, a.dry)
    if n and not a.dry:
        open(os.path.join(ROOT, ".fb-export-report.txt"), "w", encoding="utf-8").write(
            "📘 <b>أرشيف فيسبوك</b> — %s: %d منشورًا قديمًا في «مراجعة المستجلب» بتواريخها (#/admin?t=import)" % (s.get("name", a.src), n))


if __name__ == "__main__":
    main()
