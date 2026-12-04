#!/usr/bin/env python3
"""فهرس بحث مقلوب مضغوط (صفحة = وحدة): data/sx/_books.json + data/sx/<بادئتان>.json
يشمل الكتب المخزنة في data/books والمقالات (data/articles). المجلدات الكبيرة (vols) خارج الفهرس.
التطبيع مطابق لـsearch.js: حذف التشكيل، توحيد الألف والياء والتاء المربوطة. يُفهرس كل رمز وصورته بلا «ال/وال/بال/لل/فال/كال»."""
import json, os, re, sys, time
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TASH = re.compile("[\u064B-\u0670\u06D6-\u06ED\u0640]")
def norm(s):
    s = TASH.sub("", s)
    return s.replace("أ", "ا").replace("إ", "ا").replace("آ", "ا").replace("ٱ", "ا").replace("ى", "ي").replace("ة", "ه").lower()
W = re.compile("[ء-ي0-9a-z]{2,}")
AL = re.compile("^(وال|بال|فال|كال|لل|ال)(?=.{2,})")
def variants(w):
    yield w
    s = AL.sub("", w)
    if s != w: yield s
LIM = int(sys.argv[1]) if len(sys.argv) > 1 else 0
def main():
    t0 = time.time()
    cat = json.load(open(f"{R}/data/catalog.json"))
    arts = {x["id"]: x for x in json.load(open(f"{R}/data/articles/index.json"))["items"]}
    books = []; post = {}
    def add(bid, pages):
        bi = len(books); books.append(bid)
        for pi, pg in enumerate(pages):
            seen = set()
            for w in W.findall(norm(re.sub(r"^(#{1,3} |@@ |<< |%% )", "", str(pg), flags=re.M))):
                for v in variants(w): seen.add(v)
            for v in seen:
                d = post.setdefault(v, {}).setdefault(bi, []); d.append(pi + 1)
    done = set()
    for b in cat["books"]:
        if b.get("vf") or b.get("big"): continue
        if LIM and len(books) >= LIM: break
        p = f"{R}/data/books/{b['id']}.json"
        if os.path.exists(p):
            try: add(b["id"], json.load(open(p, encoding="utf-8"))["pages"]); done.add(b["id"])
            except Exception as e: print("skip", b["id"], e)
    groups = {}
    if LIM: arts = {}
    for a in arts.values(): groups.setdefault(a.get("f"), []).append(a["id"])
    for f, ids in groups.items():
        if not f: continue
        p = f"{R}/data/articles/{f}.json"
        if not os.path.exists(p): continue
        g = json.load(open(p, encoding="utf-8"))
        for i in ids:
            if i in g and i not in done: add(i, g[i]["pages"])
    out = f"{R}/data/sx"; os.makedirs(out, exist_ok=True)
    for f in os.listdir(out): os.remove(f"{out}/{f}")
    shards = {}
    for w, d in post.items():
        enc = []
        for bi, ps in sorted(d.items()):
            prev = 0; ds = []
            for x in ps: ds.append(x - prev); prev = x
            enc.append(f"{bi}:" + ".".join(map(str, ds)))
        shards.setdefault(w[:2], {})[w] = ",".join(enc)
    tot = 0
    for k, v in shards.items():
        s = json.dumps(v, ensure_ascii=False, separators=(",", ":")); tot += len(s.encode())
        open(f"{out}/{k}.json", "w", encoding="utf-8").write(s)
    json.dump({"v": 1, "books": books, "t": int(time.time())}, open(f"{out}/_books.json", "w"), separators=(",", ":"))
    print("books", len(books), "tokens", len(post), "shards", len(shards), "bytes", tot, "sec", int(time.time() - t0))
main()
