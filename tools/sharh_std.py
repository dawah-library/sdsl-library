#!/usr/bin/env python3
"""الآلية الموحدة للشروح: أيًّا كان باب دخول الشرح (صوت مفرَّغ، نص، وورد، PDF) ينتهي إلى شكل واحد (طلب المدير ١ يناير ٢٠٢٧، ق-٨٦).

المتن كما هو بترقيم صفحاته، وتعليق الشيخ حاشيةً برقمها عند موضعه، وما قرأه من المتن لا يُكرر. بلا نموذج ولا حصة.
    python3 tools/sharh_std.py add <ملف...> --title "شرح كذا" --author a2   # ملف ← كتاب مخفي في الفهرس
    python3 tools/sharh_std.py scan                # يسجل الشروح التي لم تُربط بمتونها في data/sharh-std.json
    python3 tools/sharh_std.py find <معرّف>        # يعرف المتن: من المكتبة، وإلا من تراث؛ ولا يُقبل إلا بشاهد من النص نفسه
    python3 tools/sharh_std.py build <معرّف> [--check] [--show]   # يجلب المتن إن لزم ويبني الكتاب مخفيًّا
    python3 tools/sharh_std.py auto                # ما سبق كله لكل جديد (sharh-std.yml يوميًّا)
    python3 tools/sharh_std.py publish <معرّف> --ok 8/8   # بعد مراجعة العينة واعتماد المدير: يُظهر الكتاب ويحوّل الدروس إلى مواضعها بلا حذف
    python3 tools/sharh_std.py register            # يُدخل سجلات data/sharh-std-pending.json في الفهرس مخفيةً (تعمل بعد الدمج)
    python3 tools/sharh_std.py check               # فحص كل كتاب بُني بهذه الآلية (في الفحوص الآلية)
المواصفة: docs/sharh-standard.md"""
import collections, datetime, hashlib, html, json, os, re, subprocess, sys, time, urllib.request, zipfile
import xml.etree.ElementTree as ET
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(ROOT, "tools"))
import fiqh_sharh as F  # noqa: E402  محرك المقابلة: قراءة المتن وكلام الشيخ
from burhami_align import lis, norm  # noqa: E402

P = lambda *a: os.path.join(ROOT, *a)
REG, CAT, REP, PEND = "data/sharh-std.json", "data/catalog.json", "data/sharh-std", "data/sharh-std-pending.json"
SURE, MAYBE = .5, .2   # نصيب الدروس التي عُرف موضعها من المتن: يُقبل آليًّا، أو يُعرض على المراجع
CHUNK = 1600           # كلمات المقطع الواحد حين لا يكون الشرح مقسمًا دروسًا
TODAY = datetime.date.today().isoformat()


def jl(p, d=None):
    try: return json.load(open(P(p), encoding="utf-8"))
    except FileNotFoundError: return d
def jw(p, o, **k):
    os.makedirs(os.path.dirname(P(p)), exist_ok=True); json.dump(o, open(P(p), "w", encoding="utf-8"), ensure_ascii=False, **(k or {"separators": (",", ":")}))
def path_of(i): return next((p for p in ("data/books/%s.json" % i, "vols/%s.json" % i, "vols-hidden/%s.json" % i) if os.path.exists(P(p))), None)
HIDDEN_SETS = ("nawawiburhami", "durmasun")
def out_path(i):
    """كتب المجموعات المخفية تُكتب في vols-hidden/ غير المنشور، لا في vols/ العام (قرار المالك ٢ يناير ٢٠٢٧)."""
    return ("vols-hidden/%s.json" if (i == "minhajmuslim-v00" or i.rsplit("-v", 1)[0] in HIDDEN_SETS) else "vols/%s.json") % i
def group(cat, i):
    """مجلدات الكتاب أو دروسه بترتيبها: يُعرف باسم السلسلة (set) أو بمعرّف الكتاب."""
    return sorted((b for b in cat["books"] if b.get("set") == i or b["id"] == i), key=lambda b: b.get("vol") or 0)
def save_cat(cat): cat["version"] = int(time.time() * 1000); jw(CAT, cat)


# ---------- ١) القراءة: كل الصيغ إلى نص واحد ----------
W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"


def read_docx(f):
    """وورد: العناوين بعلامة #، والحواشي في مواضعها بين معقوفين."""
    z = zipfile.ZipFile(f); notes = {}
    txt = lambda p: "".join((t.text or "") if t.tag == W + "t" else " " if t.tag in (W + "tab", W + "br") else "" for t in p.iter())
    if "word/footnotes.xml" in z.namelist():
        for n in ET.fromstring(z.read("word/footnotes.xml")).iter(W + "footnote"): notes[n.get(W + "id")] = re.sub(r"\s+", " ", txt(n)).strip()
    out = []
    for p in ET.fromstring(z.read("word/document.xml")).iter(W + "p"):
        s = ""
        for t in p.iter():
            if t.tag == W + "t": s += t.text or ""
            elif t.tag in (W + "tab", W + "br"): s += " "
            elif t.tag == W + "footnoteReference" and notes.get(t.get(W + "id")): s += " [حاشية الأصل: %s] " % notes[t.get(W + "id")]
        st = p.find("%spPr/%spStyle" % (W, W)); st = st.get(W + "val") if st is not None else ""
        s = re.sub(r"[ \t]+", " ", s).strip()
        if s: out.append(("# " if re.match(r"(?:Heading|Title|[1-3]$|عنوان)", st or "") else "") + s)
    return "\n".join(out)


def read(f):
    """نص الملف، أو None إن كان مصورًا يحتاج قراءة صوره."""
    e = os.path.splitext(f)[1].lower()
    if e == ".docx": return read_docx(f)
    if e == ".pdf":
        import pdf_ar_text
        r = pdf_ar_text.extract(f); L = r if isinstance(r, list) else r.get("pages") if isinstance(r, dict) else r[0]
        t = "\n".join(x if isinstance(x, str) else x.get("t", "") for x in L); return t if len(norm(t)) > 40 * max(1, len(L)) else None
    if e not in (".txt", ".md", ".srt", ".vtt", ".html", ".htm"): raise SystemExit("صيغة غير معروفة: %s (المقبول: docx txt md srt vtt html pdf؛ والصوت من طابور التفريغ)" % e)
    b = open(f, "rb").read()
    for enc in ("utf-8-sig", "cp1256"):
        try: t = b.decode(enc); break
        except UnicodeDecodeError: pass
    else: raise SystemExit("ترميز غير معروف: " + f)
    if e in (".srt", ".vtt"): t = " ".join(l.strip() for l in t.split("\n") if l.strip() and not re.match(r"\d+\s*$|WEBVTT|NOTE|.*-->", l.strip()))
    if e in (".html", ".htm"):
        t = re.sub(r"(?is)<(script|style).*?</\1>", "", t); t = re.sub(r"(?i)<h[1-4][^>]*>", "\n# ", t); t = html.unescape(re.sub(r"<[^>]+>", "", re.sub(r"(?i)<br\s*/?>|</(?:p|div|h\d|li)>", "\n", t)))
    return "\n".join(x for x in (re.sub(r"[ \t\xa0]+", " ", l).strip() for l in t.split("\n")) if x)


def paginate(t, size=2500):
    pages, cur = [], ""
    for l in t.split("\n"):
        for x in re.findall(r".{1,%d}(?:\s|$)" % size, l) if len(l) > size else [l]:
            if cur and (len(cur) + len(x) > size or (x.startswith("#") and len(cur) > size // 3)): pages.append(cur.strip()); cur = ""
            cur += x.strip() + "\n"
    return pages + ([cur.strip()] if cur.strip() else [])


def add(files, title, author, topic="t18", col="dawah", source="", text=None, extra=None):
    """extra(الملف) ← حقول الدرس: كتاب يكمل دروسه على دفعات (tools/tafrigh_ready.py)، رقم الدرس vol. ويعيد حينئذ {الملف: معرّفه}."""
    cat = jl(CAT)
    if not any(a["id"] == author for a in cat["authors"]): raise SystemExit("الشيخ غير موجود في المؤلفين: " + author)
    texts = [(f, (text or {}).get(f) or read(f)) for f in files]; scans = [f for f, t in texts if t is None]
    if scans: raise SystemExit("ملف مصور بلا نص، يدخل من «رفع وتحويل» في الإدارة ليُقرأ من صوره ثم تكمله هذه الآلية: " + "، ".join(scans))
    sid = "sh" + hashlib.md5((title + author).encode()).hexdigest()[:8]; old = {b["id"]: b for b in cat["books"]}; new = []; ids = {}
    for k, (f, t) in enumerate(texts, 1):
        x = extra(f) if extra else {}; k = x.get("vol") or k; one = len(texts) == 1 and not extra; i = ids[f] = sid if one else "%s-d%03d" % (sid, k)
        if i in old and not extra: raise SystemExit("موجود من قبل: " + i)
        pages = paginate(t); toc = [{"t": l[2:][:90], "p": n + 1} for n, p in enumerate(pages) for l in p.split("\n") if l.startswith("# ")]
        jw("data/books/%s.json" % i, {"id": i, "toc": toc, "pages": pages}); m = {"n": len(pages), "size": os.path.getsize(P("data/books/%s.json" % i))}
        if i in old: old[i].update(m, **x); continue  # نسخة أصح من الدرس نفسه
        new.append({"id": i, "title": title + ("" if one else " — الدرس %d" % k), "authorId": author, "topicId": topic, "col": col, "type": "book", **m,
                    "source": source or "تفريغ مكتوب، ملفه الأصلي: " + os.path.basename(f), "added": TODAY, "hidden": True, "hw": "rev", "notf": 1, **({} if one else {"set": sid, "setTitle": title, "vol": k, "vols": len(texts)}), **x})
    cat["books"] += new; n = sum(b.get("set") == sid for b in cat["books"])
    for b in cat["books"]:
        if b.get("set") == sid: b["vols"] = n
    save_cat(cat); print("أضيف مخفيًّا:", sid, "(%d ملفًا)" % len(new)); return ids if extra else sid


# ---------- ٢) معرفة المتن ----------
NOISE = set("شرح تعليق تعليقات التعليق علي كتاب متن تفريغ تفريغات دروس سلسله مجموعه رساله الشيخ الدكتور الامام للشيخ للامام هامه جزء مجلد ج الدرس درس في من و فضيله رحمه الله د".split())


def core(title):
    """ألفاظ اسم المتن من عنوان الشرح: «شرح رياض الصالحين - حطيبة» ← {رياض، الصالحين}."""
    t = re.split(r"\s[-–—|]\s|\(|\sلل?شيخ|\sلل?دكتور", title)[0]; w = [x for x in norm(t) if x not in NOISE]
    return w or norm(t)


def source(cat, i):
    """نص الشرح بدروسه، بلا عناوين المفرغ: أسطرها في الفهرس ليست من كلام الشيخ."""
    L, ok = [], set(jl("data/tf-approved.json", []))
    for b in group(cat, i):
        if not path_of(b["id"]): continue
        if b["id"] in ok and os.path.exists(P("data/tfedit/%s.json" % b["id"])):  # الطبقة المحررة المعتمدة أولى من التفريغ الآلي
            L.append((b["id"], [F.lesson_text(b, jl("data/tfedit/%s.json" % b["id"]))[0]])); continue
        d = jl(path_of(b["id"])); h = {" ".join(norm(x["t"])) for x in d.get("toc") or [] if len(norm(x["t"])) > 1}
        L.append((b["id"], ["\n".join(l for l in re.sub(r"\n_{3,}\n", "\n______\n", t).split("\n") if " ".join(norm(l)) not in h or l.startswith("(")) for t in d["pages"]]))
    return [(a, b, plain(t)) for a, b, t in chunks(L)]


def chunks(pages_by_book):
    """مقاطع الشرح بترتيبها: [(معرّف الكتاب، أول صفحة، النص)]؛ والدرس القصير مقطع واحد."""
    out = []
    for i, pages in pages_by_book:
        cur, n, at = [], 0, 1
        for k, t in enumerate(pages, 1):
            w = len(t.split())
            if cur and n + w > CHUNK * 1.25: out.append((i, at, "\n".join(cur))); cur, n, at = [], 0, k
            cur.append(t); n += w
        if cur: out.append((i, at, "\n".join(cur)))
    return out


def plain(t):
    """كلام الدرس بلا عناوين المفرغ ولا علامات الصف، وحاشية الأصل في موضعها."""
    b, _, foot = re.sub(r"\n_{3,}\n", "\n\0\n", t).partition("\n\0\n")
    for m in re.finditer(r"(?m)^\(?([\d٠-٩]{1,2})\)\s*(.+)$", foot):
        b, k = re.subn(r"\(\^?%s\)" % m[1], lambda _: " [حاشية الأصل: %s] " % m[2].strip(), b, count=1)
        if not k: b += "\n[حاشية الأصل: %s]" % m[2].strip()
    b = re.sub(r"(?m)^\s*#{1,6}\s.*$", "", b); b = re.sub(r"(?m)^\s*(?:@@|::|%%|<<)\s*", "", b).replace("**", "")
    return re.sub(r"[ \t]+", " ", re.sub(r"\n\s*\n+", "\n", F.GHOST.sub(" ", b))).strip()


def place(M, C):
    """موضع كل مقطع في المتن (أول صفحة، آخرها، الشواهد) أو None. الشرح يمشي مع متنه: ما شذ عن الترتيب لا يُقبل إلا بشواهد كثيرة."""
    S = [F.locate(M, norm(t)) for _, _, t in C]; S = [s if s and s[2] >= 5 else None for s in S]
    L = [(k, (s[0] + s[1]) / 2 + k * 1e-6) for k, s in enumerate(S) if s]; keep = {k for k, _ in lis(L)} if L else set()
    return [s if s and (k in keep or s[2] >= 60) and (s[2] >= 12 or k in keep) else None for k, s in enumerate(S)]


def proof(pages, C):
    """نصيب مقاطع الشرح التي عُرف موضعها من هذا المتن، من عينة لا تزيد على ٤٠ مقطعًا."""
    st = max(1, len(C) // 40); S = C[::st]; M = F.Matn(pages); R = place(M, S)
    return round(sum(r is not None for r in R) / max(1, len(R)), 2), sum(r[2] for r in R if r)


def http(u):
    for k in range(3):
        try: return json.loads(urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "open-text importer"}), timeout=60).read())
        except Exception: time.sleep(2 * (k + 1))
    return None


def turath_pages(n):
    """صفحات كتاب من تراث للمقابلة قبل استجلابه."""
    j = http("https://files.turath.io/books-v3/%s.json" % n) or {}
    return [html.unescape(re.sub(r"<[^>]+>", "", re.sub(r"<br\s*/?>", "\n", x.get("text") or ""))) for x in j.get("pages") or []]


def rank(C, title):
    """درجة قرب اسم الكتاب من اسم المتن المطلوب."""
    a, b = set(C), set(core(title)); x = len(a & b); d = 2 * x / (len(a) + len(b)) if x else 0
    return max(d, .6) if len(a) > 1 and a <= b else d  # «الباعث الحثيث» اسم مختصر لكتاب أطول اسمًا


def find(cat, i):
    """المتن المشروح: أقرب الأسماء ثم الشاهد من النص. يعيد سجل المتن أو None، ومعه ما فُحص."""
    G = group(cat, i); title = G[0].get("matn") or G[0].get("setTitle") or G[0]["title"]; w = core(title); tried = []
    C = source(cat, i)
    sets = collections.OrderedDict()
    for b in cat["books"]:
        k = b.get("set") or b["id"]
        if k == i or b.get("mergedInto") or b.get("std") or b.get("kind") in ("taliq",) or b.get("ed", {}).get("main") is False: continue
        r = rank(w, b.get("setTitle") or b["title"])
        if G[0].get("sharh") and G[0]["sharh"] in (k, b["id"]): r = 2  # اختاره المشرف عند الرفع، ويبقى الشاهد من النص شرطًا
        if r >= .6: sets.setdefault(k, (r, b.get("setTitle") or b["title"]))
    best = None
    for k, (r, t) in sorted(sets.items(), key=lambda x: -x[1][0])[:6]:
        pg = [p for b in group(cat, k) if path_of(b["id"]) for p in jl(path_of(b["id"]))["pages"]]
        if not any(pg): continue
        s, h = proof(pg, C); tried.append({"at": "site", "id": k, "t": t, "name": round(min(r, 1), 2), "proof": s, "hits": h})
        if s >= SURE: return tried[-1], tried
        if s >= MAYBE and (not best or s > best["proof"]): best = tried[-1]
    d = http("https://files.turath.io/data-v3.json") or {"books": {}, "authors": {}}
    T = sorted(((rank(w, v["name"]), -abs(len(core(v["name"])) - len(w)), k, v) for k, v in d["books"].items()), key=lambda x: (x[0], x[1]), reverse=True)
    for r, _, k, v in [x for x in T if x[0] >= .6][:5]:
        if any(re.search(r"تراث|turath", str(b.get("source"))) and re.search(r"\b%s\b" % k, str(b.get("source"))) for b in G): continue  # الشرح نفسه
        pg = turath_pages(k)
        if not pg: continue
        s, h = proof(pg, C); tried.append({"at": "turath", "book": int(k), "t": v["name"], "a": (d["authors"].get(str(v["author_id"])) or {}).get("name", ""), "name": round(r, 2), "proof": s, "hits": h})
        if s >= SURE: return tried[-1], tried
        if s >= MAYBE and (not best or s > best["proof"]): best = tried[-1]
    return best, tried


def fetch(cat, e):
    """يستجلب المتن من تراث بأداة الاستيراد القائمة، مخفيًّا حتى يُعتمد الشرح."""
    m = e["matn"]; i = "tio%d" % m["book"]
    if not group(cat, i):
        au = next((a["id"] for a in cat["authors"] if norm(a["name"]) == norm(m["a"])), "ta_" + i)
        env = dict(os.environ, TIO_BOOK=str(m["book"]), TIO_ID=i, TIO_TITLE=m["t"], TIO_AUTHOR=m["a"], TIO_AUTHOR_ID=au, TIO_TOPIC=group(cat, e["id"])[0]["topicId"])
        subprocess.run([sys.executable, P("tools/import-turathio.py")], check=True, env=env, cwd=ROOT); cat = jl(CAT)
        for b in group(cat, i): b.update(hidden=True, hw="rev")
        save_cat(cat)
    e["matn"] = dict(m, at="site", id=i, **{"from": "turath"}); return cat


# ---------- ٣) البناء ----------
def sheikh(cat, b): return re.sub(r"^(?:فضيلة )?(?:الشيخ|الدكتور|د\.?)\s+", "", next(a["name"] for a in cat["authors"] if a["id"] == b["authorId"]))


def compose(pages, lessons, label):
    """pages: صفحات المتن، وlessons: [(معرّف، صفحة، نص)]. يعيد الصفحات الجديدة والتقرير؛ ويفشل إن تغيّر المتن أو ضاع كلام."""
    M = F.Matn(pages); S = place(M, lessons); at = collections.defaultdict(list); rep, rest = [], []
    for k, (i, p0, t) in enumerate(lessons):
        r = {"id": i, "p": p0, "words": len(norm(t))}; s = S[k]
        if s is None:
            a = next((S[j][1] for j in range(k - 1, -1, -1) if S[j]), None); b = next((S[j][0] for j in range(k + 1, len(S)) if S[j]), None)
            if a is None or b is None or not -2 <= b - a <= 3: r["at"] = None; rest.append((i, p0, t)); rep.append(r); continue
            s = (max(0, min(a, b) - 1), min(len(pages) - 1, max(a, b) + 1), 0); r["between"] = 1  # كلام طويل بين موضعين متجاورين
        N, D, _ = F.notes_of(M, t, s[:2]); got = sum(len(norm(x)) for _, x in N); cut = sum(len(norm(x[1])) for x in D)
        r.update(at=(M.page(N[0][0]) if N else s[0]) + 1, hits=s[2], notes=len(N), said=got, read=sum(len(norm(x[1])) for x in D if x[0] in "rn"), drop=[x[1] for x in D if x[0] == "f" and len(norm(x[1])) > 3])
        r["open"] = r["words"] - got - cut  # الافتتاح والختام
        for q, x in N: at[q].append(x)
        rep.append(r)
    by = collections.defaultdict(list)
    for q in sorted(at): by[M.at[q][0]].append((M.stop(q), "\n".join(at[q])))
    out, cnt = [], 0
    for i, body in enumerate(M.body):
        asl, G, t, z, lines = M.asl[i], {}, "", 0, []
        k = max([int(x.translate(F.EN)) for x in re.findall(r"\(\^?\s*([\d٠-٩]{1,2})(?![\d٠-٩])", body + "\n" + "\n".join(asl))] + [0])
        for e, s in by.get(i, []): G.setdefault(F.spot(body, e), []).append(s)
        for e in sorted(G): k += 1; cnt += 1; n = "(%s)" % str(k).translate(F.AR); t += body[z:e] + " " + n; z = e; lines.append(n + " " + "\n".join(G[e]))
        foot = ([F.ASL + ":"] + asl if asl else []) + ([label + ":"] + lines if lines else [])
        out.append(t + body[z:] + ("\n______\n" + "\n".join(foot) if foot else ""))
    bad = gate(pages, out, label)
    if bad: raise SystemExit("بوابة البناء: " + bad[0])
    return out, rep, rest, cnt


def bare(t, label):
    """صفحة المتن بلا أرقام التعليق ولا حواشيه."""
    a = F.NOTES.split(t, maxsplit=1)
    if len(a) == 1: return t
    asl, _, mine = a[1].partition(label + ":\n"); b = a[0]
    for n in re.findall(r"(?m)^\(([\d٠-٩]+)\) ", mine): b = b.replace(" (%s)" % n, "", 1)
    return b + asl.replace(F.ASL + ":", "")


def gate(src, out, label):
    """المتن لا يتغير فيه حرف، ولكل حاشية رقمها في المتن مرة واحدة."""
    bad = ["عدد الصفحات"] if len(src) != len(out) else []; sq = lambda t: re.sub(r"[\s_]", "", t)
    for i, (a, b) in enumerate(zip(src, out), 1):
        if sq(bare(b, label)) != sq(a): bad.append("تغيّر متن الصفحة %d" % i); continue
        x = F.NOTES.split(b, maxsplit=1)
        if len(x) == 2 and label + ":\n" in x[1]:
            for n in re.findall(r"(?m)^\(([\d٠-٩]+)\) ", x[1].split(label + ":\n", 1)[1]):
                if x[0].count("(%s)" % n) != 1: bad.append("حاشية رقمها غير منضبط: ص %d (%s)" % (i, n))
    return bad


def build(e, check=False, show=False):
    cat = jl(CAT); m = e.get("matn")
    if not m: raise SystemExit("لم يُعرف المتن بعد: find " + e["id"])
    if m["at"] == "turath":
        if check: raise SystemExit("المتن في تراث (%s)، يُستجلب عند البناء" % m["t"])
        cat = fetch(cat, e); m = e["matn"]
    G = group(cat, e["id"]); V = group(cat, m["id"]); name = sheikh(cat, G[0]); label = "تعليق الشيخ " + name
    bk = [jl(path_of(b["id"])) for b in V]; pages = [p for x in bk for p in x["pages"]]
    C = source(cat, e["id"])
    out, rep, rest, cnt = compose(pages, C, label); W_ = sum(r["words"] for r in rep); lost = sum(len(norm(t)) for _, _, t in rest)
    s = {"lessons": len(C), "placed": len(C) - len(rest), "notes": cnt, "words": W_, "said": sum(r.get("said", 0) for r in rep), "read": sum(r.get("read", 0) for r in rep), "unplaced": lost}
    print(json.dumps(s, ensure_ascii=False))
    if show:
        q = [i for i, t in enumerate(out) if label + ":" in t]
        for i in q[::max(1, len(q) // 8)][:8]: print("===== ص", i + 1); print(out[i][:1800])
    e.update(stat=s, label=label)
    if lost > .5 * W_: e["state"] = "review"; e["why"] = "أكثر الشرح لم يُعرف موضعه"; print("يحتاج مراجعة:", e["why"]); return out, rep
    if check: return out, rep
    o = e.setdefault("out", "std" + e["id"]); z = 0; recs = {b["id"]: b for b in cat["books"]}; multi = len(V) > 1
    title = G[0].get("setTitle") or re.sub(r"\s*[—-]\s*الدرس.*", "", G[0]["title"])
    if rest:  # لا يُفرض موضع ولا يضيع كلام: يُلحق آخر الكتاب بعنوان يبينه
        x = ["# كلام للشيخ لم يُعرف موضعه من المتن\n" + t for t in paginate("\n".join(t for _, _, t in rest))]; out += x; bk[-1] = dict(bk[-1], pages=bk[-1]["pages"] + x, pl=(bk[-1]["pl"] + ["ملحق %d" % (k + 1) for k in range(len(x))]) if bk[-1].get("pl") else None, toc=bk[-1]["toc"] + [{"t": "كلام للشيخ لم يُعرف موضعه من المتن", "p": len(bk[-1]["pages"]) + 1}])
    last, H_ = (jl("%s/%s.json" % (REP, e["id"])) or {}).get("h") or {}, {}
    for k, (b, x) in enumerate(zip(V, bk), 1):
        i = "%s-v%02d" % (o, k) if multi else o; n = len(x["pages"]); pg = out[z:z + n]; z += n
        H_[i] = [F.H(t) for t in pg]; cur = (jl(path_of(i)) or {}).get("pages") if path_of(i) else []  # ما عُدّل باليد يبقى ما دام تعليق الصفحة لم يتغير
        pg = [c if j < len(last.get(i, [])) and last[i][j] == H_[i][j] != F.H(c) else t for j, (t, c) in enumerate(zip(pg, list(cur) + pg[len(cur):]))]
        jw(out_path(i), {"id": i, "toc": x["toc"], "pages": pg, **({"pl": x["pl"]} if x.get("pl") else {})})
        r = {"id": i, "title": title + (" — ج %d" % k if multi else ""), "authorId": G[0]["authorId"], "topicId": G[0]["topicId"], "col": G[0]["col"], "type": "book", "kind": "taliq", "std": 1, "vf": 1, "big": 1, "notf": 1, "sharh": b["id"], "fnLabel": label,
             "n": n, "size": os.path.getsize(P(out_path(i))), "fnCount": sum(len(re.findall(r"(?m)^\([\d٠-٩]+\) ", t.split(label + ":\n", 1)[1])) for t in pg if label + ":\n" in t), **({"set": o, "setTitle": title, "vol": k, "vols": len(V)} if multi else {}),
             "shNote": "المتن كاملًا كما هو بترقيم صفحاته، وتعليق الشيخ %s في الحاشية برقمه عند موضعه. وما قرأه الشيخ من لفظ المتن لم يُكرر في التعليق." % name,
             "source": "المتن: %s. والشرح: %s" % (b.get("setTitle") or b["title"], G[0].get("source") or title), "added": (recs.get(i) or {}).get("added") or TODAY}
        old = recs.get(i)
        if old: r.update({q: old[q] for q in ("hidden", "hw") if q in old}); old.clear(); old.update(r)
        else: r.update(hidden=True, hw="rev"); cat["books"].append(r)
    save_cat(cat); e.update(state="done" if e["state"] == "done" else "built", at=TODAY, src=mark(cat, e)); e.pop("why", None); jw("%s/%s.json" % (REP, e["id"]), {"sum": s, "h": H_, "lessons": rep}, indent=1); print("بُني مخفيًّا:", o); return out, rep


# ---------- ٤) السجل والنشر والفحص ----------
def reg(): return jl(REG) or {"note": "سجل الشروح: متن كل شرح وحاله. form: lessons شرح يُوضع على متنه، printed كتاب ألفه الشيخ يبقى على طبعته، free سلسلة بلا متن، own له أداته الخاصة. tools/sharh_std.py وdocs/sharh-standard.md", "items": []}


def scan(cat, R):
    """الشروح التي في الفهرس ولم تُربط بمتن ولم تُسجل."""
    have = {e["id"] for e in R["items"]} | {e.get("out") for e in R["items"]}; new = collections.OrderedDict()
    for b in cat["books"]:
        k = b.get("set") or b["id"]
        tf = b.get("tfauto") or "tafrigh" in (b.get("tags") or [])
        if k in have or b["col"] != "dawah" or any(b.get(q) for q in ("std", "mergedInto", "dupOf")) or b.get("sharh") and not tf: continue
        if re.match(r"\s*(?:ال)?(?:شرح|تعليق|تفريغ|دروس|سلسلة)|.*(?:\sشرح|تعليقات? (?:هامة )?على|تعليقات)\s", b.get("setTitle") or b["title"]) or tf: new.setdefault(k, b)
    for k, b in new.items():
        pr = not (b.get("tfauto") or "tafrigh" in (b.get("tags") or [])) and bool(b.get("printed") or b.get("ocr") or b.get("lite") or b.get("img") or b.get("pdf"))
        R["items"].append({"id": k, "t": b.get("setTitle") or b["title"], "form": "printed" if pr else "lessons", "state": "keep" if pr else "new", "added": TODAY})
    print("جديد في السجل:", len(new)); return len(new)


def recount(ids):
    """عدد تعليقات كتب تغيرت وحجمها: في سجلات الانتظار، فتدخل الفهرس بعد الدمج (والفهرس نفسه لا يوضع في طلب دمج)."""
    L = jl(PEND, []); R = re.compile(r"(?<=\S) \(([٠-٩]{1,2})\)(?=[\s».،؛:)\]}؟!\"]|$)")
    for i in ids:
        pg = jl(path_of(i))["pages"]; n = sum(len(R.findall(re.sub(r"^%% [٠-٩]+ - \([٠-٩]+\)", "%%", l))) for t in pg for l in re.split(r"\n_{4,}\n", "" if t.startswith("______\n") else t, maxsplit=1)[0].split("\n"))
        e = next((b for b in L if b["id"] == i), None)
        if not e: e = {"id": i, "sync": 1}; L.append(e)
        e.update(n=len(pg), size=os.path.getsize(os.path.join(ROOT, path_of(i))), fnCount=n)
    json.dump(L, open(os.path.join(ROOT, PEND), "w", encoding="utf-8"), ensure_ascii=False, indent=0)


def register():
    """سجلات كتب بُنيت في طلب دمج: تدخل الفهرس مخفيةً بعد الدمج. الفهرس يتغير كل دقائق، فلو حمله الطلب تعارض دائمًا."""
    cat = jl(CAT); have = {b["id"]: b for b in cat["books"]}; L = jl(PEND, []); new = [b for b in L if b["id"] not in have and not b.get("sync")]; c = 0
    for b in L:  # عدد التعليقات والحجم لما تغير من الكتب، ما دام الملف هو الذي حُسب له
        o = have.get(b["id"]); w = {k: b[k] for k in ("n", "size", "fnCount", "scan", "imgN", "source") if k in b}
        if o and any(o.get(k) != v for k, v in w.items()) and path_of(b["id"]) and os.path.getsize(os.path.join(ROOT, path_of(b["id"]))) == b.get("size"): o.update(w); c += 1
    for b in new:
        if not path_of(b["id"]) or len(jl(path_of(b["id"]))["pages"]) != b["n"]: raise SystemExit("سجل لا يوافق ملفه: " + b["id"])
        cat["books"].append(dict(b, hidden=True, hw=b.get("hw") or "rev"))
    if new or c: save_cat(cat)
    print("أُدخل في الفهرس مخفيًّا:", len(new), "وحُدّث عدد:", c)


def waiting(cat, e):
    """مصورة لم يكتمل تدقيق نصها: لا يُبنى على نص لم يُعتمد."""
    g = jl("data/text-gate.json") or {}; off = set(g.get("b") or {}) - set(g.get("allow") or []); return [b["id"] for b in group(cat, e["id"]) if b["id"] in off or b.get("ocr") and b.get("lite") or not path_of(b["id"])]


def mark(cat, e):
    """بصمة الشرح: يُعاد البناء إذا حُرر التفريغ أو زاد درس."""
    return F.H("\0".join(t for _, _, t in source(cat, e["id"])))


def step(cat, e):
    m, tried = find(cat, e["id"]); e["tried"] = tried[:6]
    for x in tried: print("  ", x)
    if not m: e.update(state="nomatn", why="لم يُعرف له متن بشاهد من نصه"); return
    e["matn"] = m
    if m["proof"] < SURE: e.update(state="review", why="المتن محتمل، يحتاج نظرًا")
    else: e.update(state="matn"); e.pop("why", None)


def publish(e, ok):
    m = re.match(r"(\d+)/(\d+)$", ok or "")
    if not m or int(m[2]) < 8 or int(m[1]) < .9 * int(m[2]): raise SystemExit("راجع عينة من ٨ مواضع على الأقل (build --check --show)، ثم --ok صحيح/العينة، ولا يقل عن ٩٠٪")
    if e["state"] != "built": raise SystemExit("لم يُبنَ بعد: " + e["state"])
    e["review"] = ok
    cat = jl(CAT); by = {b["id"]: b for b in cat["books"]}; N = group(cat, e["out"]); V = group(cat, e["matn"]["id"]); rep = jl("%s/%s.json" % (REP, e["id"]))["lessons"]; lim, z = [], 0
    for b in V: z += len(jl(path_of(b["id"]))["pages"]); lim.append(z)
    for b in N + [x for x in V if e["matn"].get("from") == "turath"]: b.pop("hidden", None); b.pop("hw", None); b["pubAt"] = TODAY  # تاريخ ظهوره: منه يبدأ إثراء الأقسام به
    for r in rep:
        b = by.get(r["id"])
        if b and not b.get("mergedInto"):
            p = r["at"] or 1; k = next(j for j, x in enumerate(lim) if p <= x); b.update(hidden=True, mergedInto=N[k]["id"], mergedPage=p - (lim[k - 1] if k else 0))
    save_cat(cat); e.update(state="done", at=TODAY); print("ظهر الكتاب:", e["out"])


def check():
    cat = jl(CAT); by = {b["id"]: b for b in cat["books"]}; bad, n = [], 0
    H_ = {k: v for e in reg()["items"] for k, v in ((jl("%s/%s.json" % (REP, e["id"])) or {}).get("h") or {}).items()}
    for b in cat["books"]:
        if not b.get("std"): continue
        p, q = path_of(b["id"]), path_of(b["sharh"]) if b["sharh"] in by else None
        if not p or not q: bad.append("%s: ملفه أو متنه مفقود" % b["id"]); continue
        o, s = jl(p)["pages"], jl(q)["pages"]; h = H_.get(b["id"], []); n += 1
        s = [bare(y, b["fnLabel"]) if j < len(h) and h[j] != F.H(y) else t for j, (t, y) in enumerate(zip(s, o))] + s[len(o):]  # صفحة عُدّلت باليد: تُفحص حواشيها وحدها
        x = gate(s, o[:len(s)], b["fnLabel"])
        if any("لم يُعرف موضعه" not in t for t in o[len(s):]): x.append("صفحات زائدة على المتن")
        if len(o) != b["n"]: x.append("عدد الصفحات في الفهرس")
        bad += ["%s: %s" % (b["id"], t) for t in x[:5]]
    R = {e["id"] for e in reg()["items"]}
    if len(R) != len(reg()["items"]): bad.append("معرّف مكرر في السجل")
    print("\n".join("✗ " + x for x in bad) or "✓ الشروح الموحدة: %d كتابًا سليمًا، و%d في السجل" % (n, len(R))); return not bad


def main(a):
    opt = lambda k, d=None: a[a.index(k) + 1] if k in a else d
    c = a[0] if a else ""
    if c == "check": sys.exit(not check())
    if c == "register": return register()
    if c == "add":
        v = {opt(k) for k in ("--title", "--author", "--topic", "--source")}; fl = [x for x in a[1:] if not x.startswith("--") and x not in v]
        if not fl or not opt("--title") or not opt("--author"): raise SystemExit(__doc__)
        add(fl, opt("--title"), opt("--author"), opt("--topic", "t18"), source=opt("--source", ""))
    cat = jl(CAT); R = reg(); E = {e["id"]: e for e in R["items"]}
    if c in ("add", "scan", "auto"): scan(cat, R); E = {e["id"]: e for e in R["items"]}
    if c == "auto":
        left = int(os.environ.get("STD_MAX", "3"))
        for e in R["items"]:
            if e["form"] != "lessons" or not left: continue
            try:
                cat = jl(CAT)
                if e["state"] in ("new", "wait"):
                    w = waiting(cat, e)
                    if w: e.update(state="wait", why="ينتظر اكتمال نصه: " + "، ".join(w[:5])); continue
                    e.pop("why", None); e["state"] = "new"; print("##", e["id"], e["t"]); left -= 1; step(cat, e)
                elif e["state"] in ("built", "done"):
                    if e.get("src") == mark(cat, e): continue
                    print("## تجديد", e["id"], e["t"]); left -= 1; build(e); continue
                if e["state"] == "matn": build(e)
            except (SystemExit, Exception) as x: e.update(state="review", why=str(x)[:200]); print("تعثر:", x)
            jw(REG, R, indent=1)
    elif c in ("find", "build", "publish"):
        if len(a) < 2: raise SystemExit(__doc__)
        e = E.get(a[1])
        if not e:
            if not group(cat, a[1]): raise SystemExit("ليس في الفهرس: " + a[1])
            e = {"id": a[1], "t": group(cat, a[1])[0].get("setTitle") or group(cat, a[1])[0]["title"], "form": "lessons", "state": "new", "added": TODAY}; R["items"].append(e)
        if c == "find": step(cat, e)
        elif c == "build": build(e, "--check" in a, "--show" in a)
        else: publish(e, opt("--ok"))
    elif c not in ("add", "scan"): raise SystemExit(__doc__)
    if "--check" not in a: jw(REG, R, indent=1)


if __name__ == "__main__": main(sys.argv[1:])
