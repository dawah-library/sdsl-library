#!/usr/bin/env python3
"""كتاب «شرح كتاب المنهاج للنووي على صحيح مسلم — بتعليقات الشيخ ياسر برهامي» (طلب المدير ٤ ديسمبر ٢٠٢٦).

كتاب مستقل: نص النووي كاملًا بترتيب طبعته (vols/nawawimuslim-vNN، لا يتغير)، وتعليقات الشيخ ياسر برهامي حواشيَ في مواضعها،
تؤخذ من تفريغات شرحه (minhajmuslim) عبر طبقة الربط data/shp/nawawimuslim/burhami.json (tools/minhaj-audit.py).
- الموضع: رقم الحاشية في صلب التفريغ ← الكلمة نفسها في نص النووي (بدقة الكلمة)؛ وما عُرف موضعه بالوحدة فقط يوضع رقمه آخر الوحدة.
- لا يدخل إلا ما في الطبقة بحالة auto/ok/moved؛ والأسانيد (fna) ووسوم «[المحقق]:» ونحوها لا تدخل.
- ما لم يعلّق عليه الشيخ يبقى نص النووي بلا حاشية.
المخرج: vols/nawawiburhami-vNN.json (١٩ مجلدًا) وسجلاتها في data/catalog.json. يُعاد تشغيله بعد كل `minhaj-audit.py --fix` (مجلد تفريغ جديد).
الاستعمال: python3 tools/minhaj-book.py [--focus]
  --focus: يضع صفحات الحواشي المعيبة (fn-quality.json) في طابور إعادة القراءة من المصورة (ocr.yml).
  --sync : بعد جولة إعادة القراءة ينسخ صفحات p1f08a935 المصححة إلى minhajmuslim-v01؛ ثم minhaj-audit.py --fix <المجلد> ثم هذا الأمر.
"""
import bisect, contextlib, datetime, importlib.util, io, json, os, re, sys, collections

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "data")
sp = importlib.util.spec_from_file_location("ma", os.path.join(ROOT, "tools", "minhaj-audit.py"))
ma = importlib.util.module_from_spec(sp); sp.loader.exec_module(ma)
SET = "nawawiburhami"
SETTITLE = "شرح المنهاج"
AR = str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩")
NUM = re.compile(r"^\s*(?:[\(\[]?\s*[0-9٠-٩]{1,3}\s*[\)\]]|[0-9٠-٩]{1,3}\s*\(\))\s*[-–:]?\s*")
SPK = re.compile(r"^\[(?:المحقّ?ق|الشارح|الشرح|المصنف|المؤلف|المشار إليه|تعليق)\]\s*:\s*")


STOP = set("صلي الله عليه وسلم رضي عنه عنها عنهما تعالي عز وجل سبحانه".split())
HEADB = re.compile(r"^\s*#+\s*\(?\s*((?:باب|كتاب).*?)\)?\s*$")
MBAB = re.compile(r"^\s*#\s*\[?\s*(بَ?ا?بٌ?.*?)\]?\s*$")


def nw(t):
    return ["بن" if w == "ابن" else w for w in ma.norm_words(t) if w not in STOP]


def mclean(p):  # صفحة من صحيح مسلم (حديث واحد) بلا حواشي طبعتها
    return re.sub(r"\s*\(\^[\d٠-٩]+\)", "", re.split(r"^\s*_{4,}\s*$", p or "", flags=re.M)[0]).strip()


def align_muslim(W, M, heads):
    """موضع كل حديث من صحيح مسلم في سيل كلمات النووي.
    المراسي: (أ) «قوله …» في شرح النووي وكلماتها الثلاث المتتالية في حديث بعينه (نادرة: في ٤٠ حديثًا فأقل)،
    (ب) عناوين أبواب النووي «# (باب …)» وما يطابقها من أبواب صحيح مسلم (وزنها أكبر).
    ثم أثقل سلسلة متزايدة في الاتجاهين (شجرة فنويك)، ويوضع كل حديث قبل أول مرساة لحديثه أو لما بعده."""
    MW = [nw(mclean(p)) for p in M]
    G = collections.defaultdict(set)
    for h, ws in enumerate(MW):
        for k in range(len(ws) - 2): G[(ws[k], ws[k + 1], ws[k + 2])].add(h)
    pairs = []
    for i, w in enumerate(W):
        if w not in ("قوله", "وقوله"): continue
        lem = [x for x in W[i + 1:i + 14] if x not in STOP][:6]
        cand = set()
        for o in range(4):
            g = tuple(lem[o:o + 3])
            if len(g) == 3 and 0 < len(G.get(g, ())) <= 40: cand |= G[g]
        pairs += [(i, h, 1) for h in cand]
    MB = [(h, set(nw(l.lstrip("# ["))[:12])) for h, p in enumerate(M) for l in p.split("\n") if l.startswith("#")]
    for i, tw in heads:
        s = set(tw[:12])
        for h, t2 in MB:
            if s and len(s & t2) / len(s | t2) >= 0.6: pairs.append((i, h, 6))
    pairs.sort()
    N = len(M) + 1; T = [(0, -1)] * (N + 1); best = [0] * len(pairs); prev = [-1] * len(pairs)
    def q(h):
        r = (0, -1); h += 1
        while h > 0: r = max(r, T[h]); h -= h & -h
        return r
    def upd(h, v):
        h += 1
        while h <= N: T[h] = max(T[h], v); h += h & -h
    j = 0
    while j < len(pairs):  # المراسي في موضع واحد تُحسب قبل التحديث (لا يُختار منها اثنان)
        k = j
        while k < len(pairs) and pairs[k][0] == pairs[j][0]: k += 1
        for t in range(j, k):
            b, pr = q(pairs[t][1]); best[t] = b + pairs[t][2]; prev[t] = pr
        for t in range(j, k): upd(pairs[t][1], (best[t], t))
        j = k
    t = max(range(len(pairs)), key=lambda x: best[x]) if pairs else -1
    ch = []
    while t >= 0: ch.append(pairs[t]); t = prev[t]
    ch.reverse()
    return ch


def hblock(p):
    """حديث من صحيح مسلم: العناوين عناوين (كتاب/باب)، والنص سطور متن «%% »، ورقمه بين معقوفين لئلا يلتبس برقم الحاشية."""
    out = []
    for l in mclean(p).split("\n"):
        l = l.strip()
        if not l: continue
        if l.startswith("#"):
            t = l.lstrip("# ").strip()
            out.append(("# " if re.match(r"^كِ?تَ?ا?بُ?", t) and not MBAB.match(l) else "## ") + t)
        else:
            out.append("%% " + re.sub(r"\(\s*([\d٠-٩]+)\s*\)", r"[\1]", l))
    return "\n".join(out)


LIG = [("ىل", "لى"), ("األ", "الأ"), ("اإل", "الإ"), ("اآل", "الآ"), (" ِف ", " في ")]  # ترتيب حروف مقلوب من طبقة نص المصورة


def clean(t):
    t = NUM.sub("", t, count=1)
    for a, b in LIG: t = t.replace(a, b)
    return SPK.sub("", t).strip()


_V = None
HIDE = set()
ISN = re.compile(r"^\s*و?(?:حدثن|أخبرن|اخبرن|ثنا)")
EXO = re.compile(r"[ٚ-ٟٴ٬ڀ-ڿؼ]")  # حروف من ترميز خط المصورة لا تقع في نص عربي
TRANS = re.compile(r"^(minhajmuslim-|p1f08a935$|p69369cf8$|pff8b77a2$|p74e3b604$|p7d7be28c$)")


def vocab():
    """مفردات المكتبة (نص النووي وصحيح مسلم وأكبر الكتب، دون التفريغات نفسها) لكشف الكلمات المشوهة."""
    global _V
    if _V is None:
        import glob
        C = collections.Counter()
        fs = glob.glob(os.path.join(ROOT, "vols", "nawawimuslim-v*.json")) + [os.path.join(D, "books", "muslim.json")]
        big = sorted((f for f in glob.glob(os.path.join(D, "books", "*.json")) if not TRANS.match(os.path.basename(f)[:-5])), key=lambda f: -os.path.getsize(f))[:120]
        for f in fs + big:
            try: pages = json.load(open(f, encoding="utf-8")).get("pages") or []
            except Exception: continue
            for pg in pages:
                for w in ma.norm_words(pg): C[w] += 1
        _V = {w for w, c in C.items() if c >= 2}
    return _V


PRE = ("وال", "فال", "بال", "كال", "لل", "ال", "و", "ف", "ب", "ل", "ك", "س")
SUF = ("هما", "هم", "ها", "كم", "نا", "ه", "ي", "ك", "ان", "ين", "ون", "ات", "وا")


def known(w, V, deep=True):
    if w in V: return True
    if deep and len(w) >= 6 and any(w[:k] in V and w[k:] in V for k in range(3, len(w) - 2)): return True  # كلمتان ملتصقتان «عندثلث»
    for p in ("",) + PRE:
        if not w.startswith(p): continue
        x = w[len(p):]
        if len(x) < 2: continue
        if x in V or "ال" + x in V: return True
        for s in SUF:
            if x.endswith(s) and len(x) - len(s) >= 2 and (x[:-len(s)] in V or x[:-len(s)] + "ه" in V): return True
    return False


def quality(t):
    V = vocab(); ws = ma.norm_words(t); n = len(ws)
    letters = len(re.findall(r"[ء-ي]", t)) or 1
    gar = len(ma.GAR.findall(t)) >= 3 or len(EXO.findall(t)) >= 3 or len(re.findall(r"\S*[ء-ي]ـ(?=\s)", t)) >= 3
    return {"nw": n, "oov": (sum(1 for w in ws if not known(w, V)) / n) if n else 0, "voc": len(re.findall(r"[ً-ْ]", t)) / letters, "gar": gar}


def bad_note(c):
    """لا يُعرض: المشوه بوضوح (ترميز الخط، أو كلمات كثيرة ليست في المعجم)، أو المختلق الذي راجعه الوكيل بالقراءة (fn-hide.json)."""
    if (c["vb"], c["pg"], c["n"]) in HIDE: return "مختلق: نص مشكول بلا معنى ليس في المصورة (مراجعة بالقراءة)"
    if c["gar"]: return "مشوه: ترميز خط المصورة"
    n, r = c["nw"], c["oov"]
    if c.get("tess") and n >= 6 and r >= 0.08: return "مشوه: صفحة لم يراجعها النموذج (Tesseract) وفيها كلمات ليست في المعجم (%d٪)" % round(r * 100)
    if (n >= 6 and r >= 0.15) or (n >= 5 and r >= 0.4): return "مشوه: كلمات ليست في المعجم (%d٪)" % round(r * 100)
    return None


def weak_note(c):
    """يُعرض ويُطلب إعادة قراءة صفحته: أخطاء تحويل يسيرة."""
    return c["nw"] >= 6 and c["oov"] >= 0.08


SCAN = {"minhajmuslim-v01": "p1f08a935"}  # التفريغ ← الكتاب الذي فيه مصورته (الصفحات نفسها)


def set_focus(rep):
    """يضع صفحات الحواشي المعيبة في «focus» لكتاب المصورة، فتقرؤها جولة التدقيق (ocr.yml) أولًا من الصور، ويقدّم الكتاب في data/review-requests.json."""
    by = collections.defaultdict(set)
    for r in rep: by[SCAN.get(r["b"], r["b"])].add(r["p"] - 1)
    rq = os.path.join(D, "review-requests.json"); R = json.load(open(rq, encoding="utf-8")) if os.path.exists(rq) else {"items": []}
    for bid, ps in by.items():
        f = os.path.join(D, "books", bid + ".json"); bk = json.load(open(f, encoding="utf-8"))
        bk["focus"] = sorted(set(bk.get("focus") or []) | ps)
        json.dump(bk, open(f, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        R["items"] = [bid] + [x for x in R["items"] if x != bid]
        print("focus", bid, len(bk["focus"]))
    json.dump(R, open(rq, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))


def sync():
    """بعد إعادة قراءة صفحات كتاب المصورة (SCAN): تُنسخ الصفحات المتغيرة إلى التفريغ، ثم يلزم `minhaj-audit.py --fix <التفريغ>` قبل إعادة البناء."""
    for tb, sb in SCAN.items():
        ft, fs = os.path.join(D, "books", tb + ".json"), os.path.join(D, "books", sb + ".json")
        T, S = json.load(open(ft, encoding="utf-8")), json.load(open(fs, encoding="utf-8"))
        ch = [i for i in range(len(T["pages"])) if i < len(S["pages"]) and S["pages"][i] != T["pages"][i] and S["pages"][i].strip()]
        for i in ch: T["pages"][i] = S["pages"][i]
        if ch: json.dump(T, open(ft, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        print("sync", tb, "←", sb, len(ch), "صفحة", [i + 1 for i in ch][:30])


def main():
    if "--sync" in sys.argv: return sync()
    ma.COLLECT = {}
    argv = sys.argv; sys.argv = [argv[0]]
    with contextlib.redirect_stdout(io.StringIO()): ma.main()
    sys.argv = argv
    W, POS, idx, P = ma.nawawi_stream()
    # سيل الكلمات نفسه بمواضعه في النص الخام: (مجلد، صفحة، سطر، نهاية الكلمة)
    RAW, BOOKS, heads = [], {}, []
    for v in P["matn"]:
        f = os.path.join(ROOT, "vols", v + ".json")
        bk = json.load(open(f, encoding="utf-8")); BOOKS[v] = bk
        for pi, pg in enumerate(bk["pages"]):
            body = ma.body_of(pg)
            for li, line in enumerate(body.split("\n")):
                hm = HEADB.match(line)
                if hm and ma.norm_words(line): heads.append((len(RAW), nw(hm.group(1))))
                for m in re.finditer(r"\S+", line):
                    for _ in ma.norm_words(m.group()): RAW.append((v, pi, li, m.end(), m.start()))
    assert len(RAW) == len(W), (len(RAW), len(W))
    uend = {}
    for i, pu in enumerate(POS): uend[pu] = i
    A = json.load(open(os.path.join(D, "shp", "nawawimuslim", "burhami.json"), encoding="utf-8"))
    cand = []
    for vb, V in A["vols"].items():
        C = ma.COLLECT.get(vb)
        if not C: continue
        flat = C["flat"]; fk = {p: set(x) for p, x in C["fna"].items()}
        l2i = {k: i for i, it in enumerate(C["items"]) for k in it["lines"]}
        by = collections.OrderedDict()
        for s in V["segs"]:
            if not s.get("u") or s["st"] not in ("auto", "ok", "moved"): continue
            i = l2i.get(s["a"])
            if i is None: continue
            it = C["items"][i]; key = (s["m"], s["u"])
            pos = it["pos"] if it["pos"] is not None and POS[it["pos"]] == key else uend.get(key)
            if pos is None: continue
            e = by.setdefault(i, {"pos": pos, "lines": []})
            for k in range(s["a"], s["z"] + 1):
                if flat[k][1][:60] in fk.get(str(flat[k][0]), ()): continue
                e["lines"].append(k)
        for i, e in by.items():
            ls = sorted(set(e["lines"]))
            if not ls: continue
            txt = " ".join(clean(flat[k][1]) if j == 0 else flat[k][1].strip() for j, k in enumerate(ls))
            txt = re.sub(r"\s+", " ", txt).strip()
            if len(txt) < 2: continue
            pg = flat[ls[0]][0]; m = ma.FNL.match(flat[ls[0]][1]); num = m.group(1).translate(ma.ARN) if m else None
            body = ma.body_of(C["pages"][pg - 1]) if 0 < pg <= len(C["pages"]) else ""
            orph = bool(num) and num not in {x.translate(ma.ARN) for x in re.findall(r"\(([0-9٠-٩]{1,3})\)", body)}
            if ISN.match(ma.DI.sub("", txt)): continue  # إسناد من صحيح مسلم فاته كاشف الأسانيد لاختلاف الشكل
            cand.append({"pos": e["pos"], "txt": txt, "vb": vb, "pg": pg, "n": num, "orph": orph, "tess": (pg - 1) in C["unrev"], **quality(txt)})
    # جودة نص الحاشية (طلب المدير ٥ ديسمبر): المشوَّه من التحويل والمختلَق (مشكول بلا معنى وليس رقمه في الصلب) لا يُعرض، ويُطلب إعادة قراءة صفحته من المصورة
    global HIDE
    hf = os.path.join(D, "shp", "nawawimuslim", "fn-hide.json")
    HIDE = {(x["b"], x["p"], str(x["n"])) for x in (json.load(open(hf, encoding="utf-8"))["items"] if os.path.exists(hf) else [])}
    for c in cand:
        c["bad"] = bad_note(c)
    notes = [(c["pos"], c["txt"], c["vb"]) for c in cand if not c["bad"]]
    rep = [{"b": c["vb"], "p": c["pg"], "n": c["n"], "why": c["bad"] or "يُعرض، وفيه أخطاء تحويل يسيرة", "shown": not c["bad"], "oov": round(c["oov"], 2), "t": c["txt"][:160]}
           for c in cand if c["bad"] or weak_note(c)]
    json.dump({"note": "حواشٍ نصها معيب من التحويل: shown=false لا تُعرض في «شرح المنهاج» (مشوه أو مختلق)، وshown=true تُعرض وفيها أخطاء يسيرة؛ وصفحاتها كلها تُعاد قراءتها من المصورة (--focus) ثم يُعاد البناء — tools/minhaj-book.py",
               "items": rep}, open(os.path.join(D, "shp", "nawawimuslim", "fn-quality.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    if "--focus" in sys.argv: set_focus(rep)
    notes.sort(key=lambda x: x[0])
    perpage = collections.defaultdict(list)
    for pos, txt, vb in notes: perpage[RAW[pos][:2]].append((pos, txt))
    # أحاديث صحيح مسلم بأسانيدها في مواضعها من شرح النووي
    M = json.load(open(os.path.join(D, "books", "muslim.json"), encoding="utf-8"))["pages"]
    ch = align_muslim(W, M, heads)
    hpos = {i for i, _, wt in ch if wt > 1}
    ins_i = [c[0] for c in ch]; ins_h = [c[1] for c in ch]
    hins = collections.defaultdict(list)  # (مجلد، صفحة، سطر) ← [(الإزاحة، الحديث، يحذف العنوان)]
    last = None
    for h in range(len(M)):
        if not mclean(M[h]): continue
        k = bisect.bisect_left(ins_h, h)
        if k < len(ins_i):
            i = ins_i[k]; v, pi, li, _e, st = RAW[i]
            if i in hpos: hins[(v, pi, li)].append((0, h, True))
            else: hins[(v, pi, li)].append((st, h, False))
        else: hins["end"].append((None, h, False))
    json.dump({"note": "موضع كل حديث من صحيح مسلم (رقم صفحته في data/books/muslim.json) في نص النووي: المجلد والصفحة — tools/minhaj-book.py",
               "map": [[h + 1, v, pi + 1] for (v, pi, li), xs in sorted((k, x) for k, x in hins.items() if k != "end") for _, h, _d in xs]},
              open(os.path.join(D, "shp", "nawawimuslim", "muslim-map.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    cat = json.load(open(os.path.join(D, "catalog.json"), encoding="utf-8"))
    src = {b["id"]: b for b in cat["books"] if b.get("set") == "nawawimuslim"}
    stats = {}; new = []
    vols = [v for v in P["matn"] if sum(len(x or "") for x in BOOKS[v]["pages"]) >= 50]  # «المقدمة» في نسخة المكتبة صفحة فارغة: لا تُنسخ
    hpages = {(v, pi) for k in hins if k != "end" for v, pi, _ in [k]}
    for v in vols:
        bk = BOOKS[v]; pages = list(bk["pages"]); cnt = 0; toc = []
        endv = v == vols[-1]
        for pi in range(len(pages)):
            L = perpage.get((v, pi), [])
            HL = {li: xs for (vv, pp, li), xs in hins.items() if vv == v and pp == pi} if (v, pi) in hpages else {}
            if endv and pi == len(pages) - 1 and hins.get("end"): HL = dict(HL); HL[10 ** 6] = hins["end"]
            if not L and not HL: continue
            body = ma.body_of(pages[pi]).rstrip("\n")
            lines = body.split("\n"); fns = []
            ed = collections.defaultdict(list)  # السطر ← [(الإزاحة، الترتيب، النوع، الحمولة)]
            for n, (pos, txt) in enumerate(L, 1):
                _, _, li, end, _s = RAW[pos]; ed[li].append((end, 1, "fn", n)); fns.append("(%s) %s" % (str(n).translate(AR), txt))
            for li, xs in HL.items():
                for off, h, drop in xs:
                    li2 = min(li, len(lines) - 1)
                    ed[li2].append((len(lines[li2]) if off is None else off, 0, "drop" if drop else "h", h))
            for li, xs in ed.items():
                ln = lines[li]; xs.sort(key=lambda x: (x[0], x[1]))
                if any(x[2] == "fn" for x in xs): xs = [(o, r, "h" if k == "drop" else k, val) for o, r, k, val in xs]  # على العنوان رقم تعليق: يبقى العنوان
                # تجمع الأحاديث في الموضع الواحد بترتيبها
                groups = []
                for off, o, kind, val in xs:
                    if groups and groups[-1][0] == off and groups[-1][1] in ("h", "drop") and kind in ("h", "drop"): groups[-1][2].append(val); groups[-1][3] |= kind == "drop"
                    else: groups.append([off, kind, [val], kind == "drop"])
                for off, kind, vals, drop in reversed(groups):
                    if kind == "fn": ln = ln[:off] + " (%s)" % str(vals[0]).translate(AR) + ln[off:]; continue
                    blk = "\n".join(hblock(M[h]) for h in vals)
                    if drop: ln = blk; continue  # عنوان باب النووي يحل محله عنوان الباب من صحيح مسلم (النص نفسه)
                    a, b2 = ln[:off].rstrip(), ln[off:].lstrip()
                    ln = (a + "\n" if a else "") + blk + ("\n" + b2 if b2 else "")
                lines[li] = ln
            body = "\n".join(lines)
            pages[pi] = body + ("\n______\n" + "\n".join(fns) if fns else ""); cnt += len(fns)
        for pi, pg in enumerate(pages):
            for l in ma.body_of(pg).split("\n"):
                m = re.match(r"^(#{1,2}) (.+)$", l)
                if m and l.startswith(("# كِتَاب", "## ")): toc.append({"t": m.group(2).strip("[] ."), "p": pi + 1, "l": len(m.group(1))})
        toc += [t for t in (bk.get("toc") or []) if not re.match(r"^\(?\s*باب", t.get("t", ""))]
        toc.sort(key=lambda t: t["p"])
        nid = v.replace("nawawimuslim", SET)
        out = {"id": nid, "toc": toc, "pl": bk.get("pl") or [], "pages": pages}
        p = os.path.join(ROOT, "vols", nid + ".json")
        json.dump(out, open(p, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        s = src[v]; vol = s.get("vol")
        e = {"id": nid, "title": SETTITLE + (" — المقدمة" if vol == 0 else " — ج %s" % str(vol).translate(AR)), "set": SET, "setTitle": SETTITLE,
             "vol": vol, "vols": len(vols), "notf": 1, "vf": 1, "big": 1, "authorId": "a2", "sharh": "nawawimuslim-v01", "topicId": s.get("topicId", "t3"), "col": "dawah", "type": "book",
             "kind": "taliq", "shNote": "أحاديث صحيح مسلم بأسانيدها بالخط الغامق في مواضعها، ويليها شرح الإمام النووي، وتعليقات الشيخ ياسر برهامي في الحاشية.", "fnLabel": "تعليق الشيخ ياسر برهامي", "n": len(pages), "size": os.path.getsize(p),
             "source": "شرح الشيخ ياسر برهامي لكتاب «المنهاج شرح صحيح مسلم بن الحجاج» للإمام النووي: أحاديث صحيح مسلم بأسانيدها (طبعة محمد فؤاد عبد الباقي) في مواضعها من شرح النووي، ونص النووي كاملًا كما في نسخة المكتبة (دار إحياء التراث العربي)، وتعليقات الشيخ ياسر برهامي حواشيَ في مواضعها مأخوذة من تفريغات دروسه في شرح المنهاج (٢٥ مجلدًا) دون أسانيد مسلم التي في حواشيها — الوضع آلي، يُرجى الإبلاغ عن أي خطأ",
             "license": s.get("license"), "added": datetime.date.today().isoformat(), "fnCount": cnt}
        new.append(e); stats[nid] = cnt
    keep = [b for b in cat["books"] if b.get("set") != SET]
    at = max(i for i, b in enumerate(keep) if b.get("set") == "nawawimuslim") + 1
    cat["books"] = keep[:at] + new + keep[at:]
    json.dump(cat, open(os.path.join(D, "catalog.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(json.dumps(stats, ensure_ascii=False), "المجموع", sum(stats.values()))


if __name__ == "__main__":
    main()
