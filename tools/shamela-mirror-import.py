#!/usr/bin/env python3
"""استيراد كتاب من مرآة المكتبة الشاملة السنية (alsunniah.com: robots يسمح بكل شيء) بصفحاته المطبوعة وحواشيه.
كل فصل في المرآة يحمل صفحاته وحواشيها (JSON مضمَّن في الصفحة). الجلب هادئ (ثانية ونصف بين الطلبات) بوكيل معرِّف، بلا تجاوز.
الاستعمال: SMI_BOOK=8939 SMI_ID=tamamminna SMI_TITLE="..." SMI_AUTHOR_ID=ta_albani python3 tools/shamela-mirror-import.py
يكتب data/books/<id>.json: pages (نص الصفحة ثم سطر ____ ثم حواشيها) وtoc (عنوان الفصل، الصفحة)، ويضيف بطاقة مخفية إلى الفهرس."""
import json, os, re, sys, time, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BOOK, BID = os.environ["SMI_BOOK"], os.environ["SMI_ID"]
UA = "Mozilla/5.0 (compatible; DawahLibraryBot/1.0; +https://dawahlibrary.org)"
DELAY = float(os.environ.get("SMI_DELAY", "1.5"))
CACHE = os.environ.get("SMI_CACHE", "/tmp/smi-cache"); os.makedirs(CACHE, exist_ok=True)
MAXN = int(os.environ.get("SMI_MAX", "100000"))  # أقصى طلبات جديدة في التشغيل (للاستئناف على دفعات)
def get(u):
    cp = os.path.join(CACHE, re.sub(r"\W+", "_", u) + ".html")
    if os.path.exists(cp): return open(cp, encoding="utf8").read()
    h = _get(u)
    if h: open(cp, "w", encoding="utf8").write(h)
    return h
def _get(u):
    for i in range(4):
        try:
            return urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": UA}), timeout=40).read().decode("utf8")
        except Exception as e:
            time.sleep(3 * (i + 1))
    return ""
IT2 = re.compile(r'"page_number":(\d+),"part_name":"((?:[^"\\]|\\.)*)","content":"((?:[^"\\]|\\.)*)","footer":"((?:[^"\\]|\\.)*)"')
ITEM = re.compile(r'\\"page_number\\":(\d+),\\"part_name\\":\\"(.*?)\\",\\"content\\":\\"(.*?)\\",\\"footer\\":\\"(.*?)\\"\}')
def un(s):
    try: return json.loads('"' + s.replace('\\\\', '\\') + '"')
    except Exception:
        try: return json.loads('"' + s + '"')
        except Exception: return s
def flight(h):
    """يفكّ مراجع «$n» في حمولة Next.js (RSC): الأجزاء النصية الطويلة تأتي لاحقًا بصيغة <معرّف>:T<طول-بايت-hex>,<نص> متتابعة."""
    parts = re.findall(r'self\.__next_f\.push\(\[1,"((?:[^"\\]|\\.)*)"\]\)', h)
    b = "".join(json.loads('"' + p + '"') for p in parts).encode("utf8"); m = {}
    for mm in re.finditer(rb'(?:^|\n)([0-9a-f]+):T([0-9a-f]+),', b):
        pass
    pos = 0
    rx = re.compile(rb'([0-9a-f]+):T([0-9a-f]+),')
    while True:
        mm = rx.search(b, pos)
        if not mm: break
        n = int(mm.group(2), 16); st = mm.end()
        m[mm.group(1).decode()] = b[st:st + n].decode("utf8", "replace"); pos = st + n
    return m, b.decode('utf8', 'replace')
def main():
    first = get("https://alsunniah.com/book/%s/0" % BOOK)
    n = len(set(re.findall(r'href="/book/%s/(\d+)"' % BOOK, first))); print("فصول:", n)
    toc_raw = re.search(r'\\"chapters\\":\[(.*?)\],\\"weight', first)
    pages = {}; fns = {}; seen = set(); toc = []
    for c in range(n):
        u = "https://alsunniah.com/book/%s/%d" % (BOOK, c); cached = os.path.exists(os.path.join(CACHE, re.sub(r"\W+", "_", u) + ".html"))
        if not cached:
            global MAXN
            if MAXN <= 0: print("توقف للاستئناف عند الفصل", c); return
            MAXN -= 1
        h = get(u)
        if not cached: time.sleep(DELAY)
        fl, dec = flight(h)
        items = [(a, b_, json.loads('"' + c_ + '"'), json.loads('"' + d_ + '"')) for a, b_, c_, d_ in IT2.findall(dec)]
        if not items: print("  فصل بلا صفحات:", c); continue
        for pn, part, cont, foot in items:
            if cont.startswith("$") and cont[1:] in fl: cont = fl[cont[1:]]
            if foot.startswith("$") and foot[1:] in fl: foot = fl[foot[1:]]
            key = (pn, cont[:80])
            if key in seen: continue
            seen.add(key); pn = int(pn)
            pages.setdefault(pn, []).append(cont)
            if foot.strip(): fns.setdefault(pn, []).append(foot)
        print("فصل", c, "عناصر", len(items), flush=True)
    mx = max(pages) if pages else 0
    out = []
    for p in range(1, mx + 1):
        body = "\n".join(x.replace("\u200c", "").strip() for x in pages.get(p, []))
        fn = "\n".join(x.strip() for x in fns.get(p, []))
        out.append(body + ("\n____\n" + fn if fn else ""))
    head = re.findall(r'chapter_name\\":\\"(.*?)\\",\\"start_page\\":(\d+)', first)
    toc = [[un(a).replace("\u200c", "").strip(), int(b)] for a, b in head]
    json.dump({"id": BID, "pages": out, "toc": toc}, open(os.path.join(ROOT, "data", "books", BID + ".json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("صفحات:", len(out), "حواشٍ:", sum(len(v) for v in fns.values()), "فهرس:", len(toc))
main()
