#!/usr/bin/env python3
"""الاستجلاب الدوري من مكتبة إسلام ويب لتكميل نقص المكتبة (توجيه المالك 52168189 واعتماد الخطة 52162821).

لماذا إسلام ويب أولوية: يلتزم بترقيم صفحات الطبعة المطبوعة؛ علامات [ ص: N ] داخل النص تُحفظ كما هي
لتكون مرجع ترقيم الطبعة وتمهيدًا لربط نسخة مصورة بكل كتاب لاحقًا (52161378).

الآلية الدورية: تجلب قائمة الكتب (كل الأقسام)، تقارن بالفهرس لكشف الناقص، وتستجلب دفعة (BATCH)
في كل تشغيل أسبوعي، وتتقدم بمؤشر محفوظ في tools/islamweb-state.json حتى تكتمل التغطية تدريجيًا.

رفقًا بالخوادم (حكم دائم): طلب كل IW_DELAY ثانية، توقف فوري عند 403/429، بلا كسر حماية ولا حسابات.
العزو واجب (حكم دائم): بطاقة كل كتاب تحمل المصدر «مكتبة إسلام ويب» وبيانات الطبعة (الناشر والتاريخ).

الاستخدام: python3 tools/import-islamweb.py            (الدفعة التالية من الناقص)
           ONLY=1045,105 python3 tools/import-islamweb.py   (كتب بعينها بأرقام إسلام ويب)
           LIMIT=10 python3 tools/import-islamweb.py   (تقييد الصفحات للتجربة)
"""
import json, os, re, sys, time, datetime, urllib.request, urllib.error, urllib.parse, html as htmllib
from html.parser import HTMLParser

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
UA = "sdsl-library-importer (nonprofit scholarly library; contact: dawahlibrary.org/contact)"
DELAY = float(os.environ.get("IW_DELAY", "2.5"))
BASE = "https://www.islamweb.net"
report = []


def log(*a):
    s = " ".join(str(x) for x in a)
    print(s, flush=True); report.append(s)


def get(url, tries=3):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    for t in range(tries):
        try:
            with urllib.request.urlopen(req, timeout=90) as r:
                return r.read().decode("utf-8", "ignore")
        except urllib.error.HTTPError as e:
            if e.code in (403, 429):
                log("إيقاف فوري: HTTP", e.code, "—", url); sys.exit(3)
            if t == tries - 1: raise
            time.sleep(5 * (t + 1))
        except Exception:
            if t == tries - 1: raise
            time.sleep(5 * (t + 1))


def norm(s):
    s = re.sub(r"[\u064B-\u0652\u0640]", "", s or "")
    s = re.sub(r"[أإآ]", "ا", s)
    return re.sub(r"^(ال|و)", "", re.sub(r"\s+", " ", s)).strip()


def bookslist():
    """كل بطاقات الكتب من صفحة القائمة (كل الأقسام)."""
    t = get(BASE + "/ar/library/index.php?page=bookslist")
    out = []
    for m in re.finditer(r'href="(/ar/library/content/(\d+)/1/([^"]*)\?idfrom=1&idto=(\d+))"(.*?)</li>', t, re.S):
        href, bid, slug, npages, card = m.groups()
        title = (re.search(r'itemprop="name">([^<]+)', card) or [None, ""])[1].strip()
        author = (re.search(r'itemprop="author">([^<]+)', card) or [None, ""])[1].strip()
        pub = (re.search(r'itemprop="publisher">([^<]+)', card) or [None, ""])[1].strip()
        date = (re.search(r'itemprop="datePublished" content="([^"]+)"', card) or [None, ""])[1].strip()
        subj = (re.search(r"الموضوع:.*?>([^<]+)</a>", card, re.S) or [None, ""])[1].strip()
        if bid and title:
            out.append({"bid": bid, "slug": slug, "title": title, "author": author,
                        "pub": pub, "date": date, "subj": subj, "npages": int(npages)})
    return out


class _Txt(HTMLParser):
    """نص الصفحة فقط: <script>/<style> تُهمل، وقيم الخصائص لا تُقرأ نصًّا — tooltip التفسير في onclick يحوي
    سلسلة حرفية فيها <IFRAME ...> فكان strip بالتعبير النمطي <[^>]+> يقطع الوسم من داخل الخاصية ويُبقي بقايا
    (', WIDTH, 280, TITLE ... نصًا مرئيًّا (اكتُشف في تجربة ٣ ديسمبر، كتاب 63 ص100)."""
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.skip = 0; self.out = []
    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style"): self.skip += 1
    def handle_endtag(self, tag):
        if tag in ("script", "style") and self.skip: self.skip -= 1
    def handle_data(self, d):
        if not self.skip: self.out.append(d)


def pagebody(t):
    m = re.search(r'<div class="bookcontent-dic" id=.pagebody.[^>]*>(.*?)<div class="bookcontent-dic" id=.pagebody_thaskeel', t, re.S)
    seg = m.group(1) if m else ""
    p = _Txt(); p.feed(seg)
    txt = re.sub(r"\s+", " ", " ".join(p.out)).strip()
    txt = re.sub(r"nindex\.php\?\S+", "", txt)          # بقايا روابط آلية داخل النص
    txt = re.sub(r"^\s*\d+\s*-\s*", "", txt)             # تسمية صفحة الموقع في أول المقطع
    return re.sub(r"\s+", " ", txt).strip()


def fetch_book(item, limit=0):
    """يستجلب الكتاب صفحةً صفحة بترقيم الموقع، وعلامات [ ص: N ] للطبعة محفوظة داخل النص."""
    n = item["npages"]
    if limit: n = min(n, limit)
    pages = []
    for i in range(1, n + 1):
        url = "%s/ar/library/content/%s/%d/%s?idfrom=%d&idto=%d" % (BASE, item["bid"], i, urllib.parse.quote(item["slug"]), i, i)
        pages.append(pagebody(get(url)))
        if i % 50 == 0: log("  … %d/%d صفحة" % (i, n))
        time.sleep(DELAY)
    # الفهرس: أقسام الكتاب من صفحته الأولى (روابط content/<bid>/<بداية>/<عنوان>)
    t1 = get("%s/ar/library/content/%s/1/%s?idfrom=1&idto=1" % (BASE, item["bid"], urllib.parse.quote(item["slug"])))
    toc, seen = [], set()
    for m in re.finditer(r'href="/ar/library/content/%s/(\d+)/([^"?]+)[^"]*"' % item["bid"], t1):
        start, slug = int(m.group(1)), urllib.parse.unquote(m.group(2))
        head = re.sub(r"[-_]", " ", slug).strip()
        if start in seen or not head: continue
        seen.add(start)
        if head != item["slug"].replace("-", " "):  # عنوان قسم لا عنوان الكتاب
            toc.append({"t": head, "p": start})
    toc.sort(key=lambda x: x["p"])
    return pages, toc[:1500]


def author_id(name, cat):
    full = name.split(" - ")[-1].strip() or name
    for a in cat["authors"]:
        an = norm(a["name"]); 
        if norm(full) and (norm(full) in an or an in norm(full)):
            return a["id"]
    aid = "iw_" + re.sub(r"\W+", "", norm(full))[:24]
    if not aid or aid == "iw_": aid = "iw_unknown"
    if not any(a["id"] == aid for a in cat["authors"]):
        cat["authors"].append({"id": aid, "name": full, "col": "turath", "bio": ""})
    return aid


def main():
    only = set(x for x in os.environ.get("ONLY", "").split(",") if x)
    batch = int(os.environ.get("BATCH") or 5)
    limit = int(os.environ.get("LIMIT") or 0)
    st_path = os.path.join(ROOT, "tools", "islamweb-state.json")
    st = json.load(open(st_path, encoding="utf-8")) if os.path.exists(st_path) else {"done": {}, "failed": {}, "skip": {}}
    cat_path = os.path.join(DATA, "catalog.json")
    cat = json.load(open(cat_path, encoding="utf-8"))
    have_ids = set(b["id"] for b in cat["books"])
    have_titles = set(norm(b.get("title", "")) for b in cat["books"])
    log("# تقرير استجلاب إسلام ويب — " + datetime.datetime.utcnow().strftime("%Y-%m-%d %H:%M UTC"))
    lst = bookslist()
    log("قائمة إسلام ويب: %d كتابًا" % len(lst))
    added = 0
    for item in lst:
        iwid = "iw" + item["bid"]
        if only and item["bid"] not in only: continue
        if not only:
            if iwid in st["done"] or iwid in st["skip"]: continue
            if iwid in have_ids: st["done"][iwid] = {"at": "قائم"}; continue
            if any(norm(item["title"]) == h or (norm(item["title"]) and norm(item["title"]) in h) for h in have_titles):
                st["skip"][iwid] = {"at": datetime.date.today().isoformat(), "why": "عنوانه قائم بصيغة أخرى"}; continue
            if added >= batch: continue
        log("\n## %s — %s (%d صفحة، %s، %s)" % (item["title"], item["author"], item["npages"], item["pub"], item["date"]))
        try:
            pages, toc = fetch_book(item, limit)
            empty = sum(1 for p in pages if not p.strip())
            aid = author_id(item["author"], cat)
            sh = {"id": iwid, "pages": pages, "toc": toc, "pl": ["ص %d" % (i + 1) for i in range(len(pages))]}
            s = json.dumps(sh, ensure_ascii=False, separators=(",", ":"))
            open(os.path.join(DATA, "books", iwid + ".json"), "w", encoding="utf-8").write(s)
            lic = "نص من مكتبة إسلام ويب islamweb.net (عزو واجب)" + (" — %s، %s" % (item["pub"], item["date"]) if item["pub"] else "")
            cat["books"] = [x for x in cat["books"] if x["id"] != iwid] + [{
                "id": iwid, "title": item["title"], "authorId": aid, "topicId": "t3", "col": "turath", "type": "book",
                "n": len(pages), "size": len(s.encode("utf-8")), "source": "مكتبة إسلام ويب", "license": lic,
                "added": datetime.date.today().isoformat(), "iw": item["bid"], "iwSubject": item["subj"]}]
            st["done"][iwid] = {"at": datetime.date.today().isoformat(), "pages": len(pages), "empty": empty}
            cat["version"] = int(time.time() * 1000)
            json.dump(cat, open(cat_path, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
            json.dump(st, open(st_path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
            log("  ✓ أُضيف %s: %d صفحة (فارغ %d)، فهرس %d قسمًا، %.1f م.ب" % (iwid, len(pages), empty, len(toc), len(s.encode("utf-8")) / 1048576))
            added += 1
        except SystemExit:
            raise
        except Exception as e:
            st["failed"][iwid] = {"at": datetime.date.today().isoformat(), "err": repr(e)[:200]}
            json.dump(st, open(st_path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
            log("  ✗ خطأ: %r" % e)
    log("\nالمضاف في هذا التشغيل: %d؛ المنجز إجمالًا: %d؛ المتخطى (قائم): %d" % (added, len(st["done"]), len(st["skip"])))
    open(os.path.join(ROOT, "tools", "islamweb-report.md"), "w", encoding="utf-8").write("\n".join(report) + "\n")


if __name__ == "__main__":
    main()
