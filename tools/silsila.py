#!/usr/bin/env python3
"""استجلاب سلسلة شرح أو دورة من «أنا السلفي» باسمها: تُعرف في شجرة المكتبة الصوتية، وتُرتَّب دروسها، وتدخل طابور التفريغ (ق-٨٨، docs/silsila.md).

    python3 tools/silsila.py find "شرح العقيدة الواسطية" [--sheikh "ياسر برهامي"]   # المرشحات بلا كتابة
    python3 tools/silsila.py add  "شرح العقيدة الواسطية" [--sheikh …] [--url رابط القسم] [--set شرح قائم] [--force]
         --ext: لا يُفرَّغ هنا، وتُكتب «حقيبة التجهيز» لأداة خارجية (tools/tafrigh_ready.py)
         بلا --set: تُفرَّغ كتابًا جديدًا. ومع --set: يُسمع لإكمال ما فات شرحًا مطبوعًا (tools/sharh_gaps.py)
    python3 tools/silsila.py ask      # ينفذ طلبات الإدارة في data/transcribe/series/_ask.json
    python3 tools/silsila.py feed     # يُدخل الدروس التالية بترتيبها طابور التفريغ (قبل كل تشغيلة)
    python3 tools/silsila.py list     # السلاسل وحالها

الخطة في data/transcribe/series/<المعرّف>.json. لا نموذج ولا حصة هنا.
"""
import concurrent.futures as cf, glob, hashlib, html, json, os, re, sys, time, urllib.parse, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); P = lambda *a: os.path.join(ROOT, *a)
BASE = "https://anasalafy.com/ar/"; SOUNDS = BASE + "category/sounds"; SER = "data/transcribe/series"; ASK, QUE, CAT = SER + "/_ask.json", "data/transcribe/_queue.json", "data/catalog.json"
NUM = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")


def jl(p, d=None):
    try: return json.load(open(P(p), encoding="utf-8"))
    except FileNotFoundError: return d
def jw(p, o):
    with open(P(p), "w", encoding="utf-8") as f: json.dump(o, f, ensure_ascii=False, indent=1)


def norm(s):
    s = re.sub(r"[ً-ْٰـ]", "", str(s or "")).translate(NUM); s = re.sub(r"[أإآٱ]", "ا", s).replace("ة", "ه").replace("ى", "ي")
    s = re.sub(r"(^|\s)(عبد|ابو)\s+", r"\1\2", re.sub(r"\s+", " ", re.sub(r"[^\w\s]|_", " ", s)).strip()); return s
STOP = {"شرح", "سلسله", "كتاب", "دروس", "دوره", "الشيخ", "للشيخ", "د", "الدكتور", "رحمه", "الله", "تعالي", "من", "في", "فى", "علي", "للامام", "للعلامه", "لشيخ", "الاسلام", "جديد", "و", "ابن", "بن", "لابن", "لابن"}
def key(s): return [re.sub(r"^(?:وال|بال|لل|ال)(?=\w{3})", "", w) for w in norm(s).split() if w not in STOP and not w.isdigit()]
def order(t):
    """رقم الدرس أو القسم أول اسمه: «010- …»، «013&014- …»، «30- …»."""
    m = re.match(r"\s*\(?\s*(\d+)", str(t).translate(NUM)); return int(m[1]) if m else None


def get(u):
    r = urllib.request.Request(urllib.parse.quote(urllib.parse.unquote(u), safe=":/?&=%"), headers={"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) dawahlibrary/1.0"})
    for i in range(4):
        try: return urllib.request.urlopen(r, timeout=45).read().decode("utf-8", "replace")
        except Exception:
            if i == 3: raise
            time.sleep(3 * (i + 1))


clean = lambda x: re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", x))).strip()
def anchors(t): return [(urllib.parse.unquote(html.unescape(u)), clean(x)) for u, x in re.findall(r'<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)</a>', t)]


def page(t):
    """صفحة قسم: (أقسامه، دروس هذه الصفحة، عدد الصفحات، أسماء ما فوقه)."""
    i = t.find('class="part item-row"'); j = t.find("</section>", i); pg = t[j:t.find("</section>", j + 9) + 1] if t[j + 9:j + 200].find("pagination") > 0 else ""; b = re.sub(r"<!--[\s\S]*?-->", "", t[i:j if j > 0 else None])
    m = re.search(r'<ul id="tags">([\s\S]*?)</ul>', b); subs = [a for a in anchors(m[1]) if "/category/" in a[0]] if m else []; L = {}
    for u, x in anchors(b):
        g = re.match(re.escape(BASE) + r"(\d+)-", u)
        if g and x and len(x) > len(L.get(g[1], ("", ""))[1]): L[g[1]] = (u, x)
    n = max([int(x) for x in re.findall(r"[?&]page=(\d+)", pg)] or [1]); bc = re.search(r'<ol class="breadcrumb">([\s\S]*?)</ol>', t)
    return subs, [(k, u, x) for k, (u, x) in L.items()], n, [clean(x) for x in re.findall(r"<li[^>]*>([\s\S]*?)</li>", bc[1])] if bc else []


def score(q, name):
    """قرب الاسم من المطلوب: ألفاظ المطلوب كلها في الاسم، والأقل زيادةً أولى."""
    a, b = key(q), key(name)
    if not a or not b: return 0
    h = sum(1 for w in a if any(w == x or len(w) > 4 and (w in x or x in w and len(x) > 3) for x in b)); return h / len(a) * .8 + h / max(len(a), len(b)) * .2


def sheikhs(): return page(get(SOUNDS))[0]


def find(name, sheikh=None):
    """المرشحات [(الدرجة، الشيخ، الاسم، الرابط)]. يُبحث في أقسام الشيخ المذكور، ثم فيما تحتها؛ وإلا ففي أقسام المشايخ كلهم."""
    S = sheikhs(); w = set(norm(name).split())
    if not sheikh:  # اسم الشيخ داخل الطلب: «شرح رياض الصالحين أحمد حطيبة»
        H = [s for s in S if len(norm(s[1]).split()) > 1 and set(norm(s[1]).split()) <= w]
        if H: sheikh = max(H, key=lambda s: len(s[1]))[1]; name = " ".join(x for x in norm(name).split() if x not in norm(sheikh).split())
    if sheikh:
        q = set(norm(re.sub(r"^\s*(?:فضيلة\s+)?(?:الشيخ|الدكتور|د)\s*[./]?\s+", "", sheikh)).split()); H = [s for s in S if q & set(norm(s[1]).split()) and len(q & set(norm(s[1]).split())) >= min(2, len(q))]
        if not H: return [], "ليس في المكتبة الصوتية قسم باسم هذا الشيخ: " + sheikh
        S = H
    C, deep = [], []
    with cf.ThreadPoolExecutor(5) as ex:
        for s, t in zip(S, ex.map(lambda s: get(s[0]), S)):
            for u, x in page(t)[0]: C.append((round(score(name, x), 2), s[1], x, u)); deep.append((s, x, u))
        if sheikh and max([c[0] for c in C] or [0]) < .95:  # السلسلة داخل قسم جامع كـ«العقيدة»
            D = [d for d in deep if order(d[1]) is None][:400]
            for (s, x, _), t in zip(D, ex.map(lambda d: get(d[2]), D)):
                for u, y in page(t)[0]:
                    if order(y) is None or score(name, y) > .9: C.append((round(score(name, y), 2), s[1], y, u))
    return sorted([c for c in C if c[0] >= .5], key=lambda c: -c[0])[:12], None


def lessons(url, sec=(), seen=None):
    """دروس السلسلة بترتيبها: الأقسام بأرقامها، ثم الدروس بأرقامها داخل كل قسم."""
    seen = set() if seen is None else seen; subs, L, n, _ = page(get(url)); out = []
    for u, x in sorted(subs, key=lambda s: (order(s[1]) is None, order(s[1]) or 0)): out += lessons(u, sec + (x,), seen)
    with cf.ThreadPoolExecutor(4) as ex:
        sep = "&" if "?" in url else "?"
        for t in ex.map(lambda k: get(url + "%spage=%d" % (sep, k)), range(2, n + 1)): L += page(t)[1]
    own = [x for x in {k: (k, u, t) for k, u, t in L}.values() if x[0] not in seen]; seen.update(x[0] for x in own)
    own.sort(key=lambda x: (order(x[2]) is None, order(x[2]) or 0, int(x[0]))); return out + [{"id": k, "sec": " / ".join(sec), "title": t, "page": u} for k, u, t in own]


def audio(x):
    t = get(x["page"]); A = [u for u, _ in anchors(t) if re.search(r"\.(?:mp3|m4a|ogg|wma|rm|amr)$", u, re.I)]
    if not A: A = [urllib.parse.unquote(u) for u in re.findall(r'https?://[^"\'\s<>]+\.mp3', t)]
    return urllib.parse.quote(A[0], safe=":/%") if A else None


def author(cat, name):
    """المؤلف في فهرسنا؛ لا يُنشأ مؤلف جديد."""
    q = set(norm(name).split()); H = [a for a in cat["authors"] if not a.get("mergedInto") and (a.get("col") or "dawah") == "dawah" and any(q <= set(norm(n).split()) or len(norm(n).split()) > 1 and set(norm(re.sub(r"^(?:الشيخ|الدكتور|د)\s*[./]?\s+", "", n)).split()) <= q for n in [a["name"]] + (a.get("aliases") or []))]
    return H[0]["id"] if len(H) == 1 else None


def same(t):
    """بصمة الدرس المرفوع مرتين: رقمه وتاريخ إلقائه، أو رقمه وعنوانه الطويل نفسه."""
    n, d = order(t), re.search(r"\d{1,2}\s*[-/]\s*\d{1,2}\s*[-/]\s*\d{4}", t.translate(NUM)); w = norm(t)
    return (n, re.sub(r"\s", "", d[0])) if n is not None and d else (n, w) if n is not None and len(w.split()) > 4 else None


def plans(): return [(os.path.basename(f)[:-5], json.load(open(f, encoding="utf-8"))) for f in sorted(glob.glob(P(SER, "*.json"))) if not os.path.basename(f).startswith("_")]


def add(name, sheikh=None, url=None, st=None, force=False, ext=False):
    """يعيد {state: done|choose|none|have|noauthor، …}."""
    cat = jl(CAT)
    if not url:
        C, why = find(name, sheikh)
        top = [c for c in C if c[0] >= .85 and c[0] >= C[0][0] - .04]
        if len(top) != 1: return {"state": "choose" if C else "none", "why": why or ("أكثر من سلسلة بهذا الاسم أو قريب منه" if C else "لا سلسلة بهذا الاسم"), "c": [{"s": c[1], "t": c[2], "u": c[3]} for c in C]}
        url = top[0][3]
    _, _, _, bc = page(get(url)); title, sh = bc[-1], next((b for a, b in zip(bc, bc[1:]) if a == "المكتبة الصوتية"), sheikh or ""); aid = author(cat, sheikh or sh)
    if not aid: return {"state": "noauthor", "why": "الشيخ غير معروف في فهرس المكتبة: " + (sheikh or sh)}
    sid = "as" + hashlib.md5(urllib.parse.unquote(url).encode()).hexdigest()[:7]; old = jl("%s/%s.json" % (SER, sid))
    k = key(title); dup = [b for b in cat["books"] if b["authorId"] == aid and not b.get("hidden") and b.get("set") != sid and set(k) and set(k) == set(key(b.get("setTitle") or b["title"]))]
    if dup and not (st or force or old): return {"state": "have", "why": "في المكتبة شرح للشيخ بهذا الاسم: " + (dup[0].get("setTitle") or dup[0]["title"]), "id": dup[0].get("set") or dup[0]["id"], "u": url}
    if st and not glob.glob(P("vols", st + "-v*.json")) and not any(b["id"] == st or b.get("set") == st for b in cat["books"]): return {"state": "none", "why": "لا مجلدات للشرح المطبوع: " + st}
    L = lessons(url); was = {x["id"]: x for x in (old or {}).get("lessons", [])}
    with cf.ThreadPoolExecutor(5) as ex: M = list(ex.map(lambda x: was[x["id"]].get("mp3") or audio(x) if x["id"] in was else audio(x), L))
    cnt = {}
    for u in M: cnt[u] = cnt.get(u, 0) + 1
    top = max([int(x["no"]) for x in was.values()] or [0]); fresh = not was; seen = set()
    for i, (x, u) in enumerate(zip(L, M)):
        x["mp3"] = u; k = same(x["title"]); twin = k and k in seen; seen.add(k); o = was.get(x["id"])
        if o: x["no"] = o["no"]  # الرقم ثابت بعد أول جلب؛ والجديد يُزاد آخرًا
        else: top += 1; x["no"] = "%03d" % (i + 1 if fresh else top)
        x["state"] = o["state"] if o and o["state"] != "review" else "review" if not u or cnt[u] > 1 or twin else "pending"
        if x["state"] == "review": x["why"] = "بلا تسجيل صوتي" if not u else "درس مكرر"
    if not L: return {"state": "none", "why": "القسم بلا دروس", "u": url}
    L.sort(key=lambda x: int(x["no"])); jw("%s/%s.json" % (SER, sid), {"v": 2, "sid": sid, "t": title, "sheikh": sh, "a": aid, "url": url, "mode": "gaps" if st else "ext" if ext else "book", **({"set": st} if st else {}), **{k: v for k, v in (old or {}).items() if k in ("first", "last", "pause", "added")}, **({} if old else {"added": time.strftime("%Y-%m-%d")}), "at": time.strftime("%Y-%m-%d"), "lessons": L})
    bad = sum(x["state"] == "review" for x in L)
    if ext and not st: import tafrigh_ready; tafrigh_ready.pack(sid)
    return {"state": "done", "sid": sid, "t": title, "s": sh, "n": len(L), "rev": bad, "u": url}


def matn(t): return re.sub(r"\s+", " ", re.sub(r"^[\s:«\"]*(?:سلسلة\s*:?\s*)?(?:ال)?(?:شرح|تعليقات? على|دروس)?\s*(?:كتاب\s+)?|[\"«»]|\(\s*جديد\s*\)|_", " ", t)).strip(" -–:")


def feed(keep=None):
    """الدرس التالي من كل سلسلة بترتيبه. fair_order في transcribe.py يوزع الحصة بين السلاسل."""
    keep = keep or int(os.environ.get("SILSILA_N", "4")); cat = jl(CAT); q = jl(QUE, {"items": []}); Q = q.setdefault("items", []); n = 0
    done = {u for b in cat["books"] for u in (b.get("trsrc") or [])}; qd = {u for i in Q for u in (i.get("src") or [])}
    for sid, s in plans():
        if s.get("v") != 2 or s["mode"] != "book" or s.get("pause"): continue
        have = sum(1 for i in Q if i.get("grp") == sid); ch = 0; tot = len(s["lessons"])
        for x in s["lessons"]:
            st = "done" if x["mp3"] in done else "queued" if x["mp3"] in qd else x["state"]
            if st == "queued" and x["mp3"] not in qd: st = "pending"  # سقط من الطابور بلا تفريغ
            if st == "pending" and have < keep:
                Q.append({"id": "%sn%s" % (sid, x["no"]), "t": s["t"], "src": [x["mp3"]], "a": s["a"], "ser": sid, "sert": s["t"], "vol": int(x["no"]), "grp": sid, "ctx": matn(s["t"]), "trt": x["title"], "fn": [x["title"]], "page": x["page"]}); st = "queued"; have += 1; n += 1
            ch += st != x["state"]; x["state"] = st
        if ch: jw("%s/%s.json" % (SER, sid), s)
        print("%s: %d من %d فُرغ، وفي الطابور %d" % (s["t"], sum(x["state"] == "done" for x in s["lessons"]), tot, have))
    if n: jw(QUE, q)
    print("دخل الطابور الآن:", n); return n


def ask():
    A = jl(ASK, {"items": []}); n = 0
    for i in A["items"]:
        if i.get("state", "new") != "new": continue
        print("##", i["t"], i.get("s") or ""); n += 1
        try: r = add(i["t"], i.get("s"), i.get("u"), i.get("set"), i.get("force"), i.get("how") == "ext")
        except Exception as e: r = {"state": "err", "why": str(e)[:200]}
        for k in ("c", "why"): i.pop(k, None)
        i.update({k: v for k, v in r.items() if k not in ("t", "s", "u")}); i.update(at=time.strftime("%Y-%m-%d %H:%M"), **({"ft": r["t"]} if r.get("t") else {})); print(json.dumps(r, ensure_ascii=False)[:600])
    if n: jw(ASK, A)
    return n


def main(a):
    opt = lambda k: a[a.index(k) + 1] if k in a else None; c = a[0] if a else ""
    if c == "find" and len(a) > 1:
        C, why = find(a[1], opt("--sheikh")); print(why or "\n".join("%.2f  %s ← %s\n      %s" % (d, s, t, u) for d, s, t, u in C) or "لا سلسلة بهذا الاسم")
    elif c == "add" and len(a) > 1:
        r = add(a[1], opt("--sheikh"), opt("--url"), opt("--set"), "--force" in a, "--ext" in a); print(json.dumps(r, ensure_ascii=False, indent=1)); sys.exit(r["state"] != "done")
    elif c == "ask": ask()
    elif c == "feed": feed()
    elif c == "list":
        for sid, s in plans(): print(sid, s.get("t") or sid, s.get("mode", "خاصة"), len(s["lessons"]), {k: sum(x.get("state") == k for x in s["lessons"]) for k in {x.get("state") for x in s["lessons"]}})
    else: sys.exit(__doc__)


if __name__ == "__main__": main(sys.argv[1:])
