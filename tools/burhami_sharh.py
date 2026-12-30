#!/usr/bin/env python3
"""«شرح صحيح مسلم: تعليقات الشيخ ياسر برهامي على المنهاج للنووي»: نسخة واحدة على ترتيب مجلدات التفريغ وصفحاته (طلب المدير ٣٠ ديسمبر).

كل صفحة من ثلاث طبقات: حديث مسلم بإسناده من نسخة المكتبة («%% »)، وشرح النووي كاملًا من نسخة المكتبة (nawawimuslim)، وتعليق الشيخ حاشيةً
برقمها في موضعه من التفريغ. وكل كلمة من المتنين تُسند إلى فقرة واحدة من التفريغ، فلا يسقط ما اختصره المفرغون ولا يتكرر.
    python3 tools/burhami_sharh.py zakat           # يبني ويكتب vols/<id>.json وسجله في الفهرس ويطبع تقرير الفحص (يفشل إن اختلت بوابة)
    python3 tools/burhami_sharh.py zakat --check   # فحص بلا كتابة
docs/burhami-sharh.md
"""
import json, os, re, sys
from bisect import bisect_right
from collections import Counter, defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import burhami_pdf as BP  # noqa: E402
from burhami_align import align, norm  # noqa: E402

# المجلد: ملف التفريغ، وحدوده في نسختي المكتبة: بداية القسم ونهايته بأول سطر عنوان (المجلد، النص بعد التطبيع) أو برقم الصفحة
BOOKS = {
    "zakat": {"id": "burhamimuslim-v07", "scan": "p015f44bc", "pdf": "كتاب الزكاة", "vol": 7, "name": "كتاب الزكاة",
              "nw": [(7, "كتاب الزكاه"), (7, 184)], "ms": ["كتاب الزكاه", "كتاب الصيام"],
              # باب إرضاء الساعي [٩٨٩] آخر الكتاب ساقط من نسخة المكتبة المفتوحة، فنصه من التفريغ
              "keep": [289, 290],
              # أخطاء طباعة ظاهرة في نسخة المكتبة (وصل وفصل وتكرار)
              "fix": ["الإنفاق معنى في وجوه>الإنفاق في وجوه", "لو فسق لا نعزل>لو فسق لانعزل", "بالخياران شاء>بالخيار إن شاء", "أبي ذران>أبي ذر إن",
                      "أكثركما قال>أكثر كما قال", "وقله صلى>وقوله صلى", "لاهلاك>لا هلاك", "بفتح الواو وبكسرة>بفتح الواو وبكسره", "واناثا>وإناثا"],
              # روجعت مواضع الاختلاف كلها: الأصل لفظ نسخة المكتبة، وهذه أخطاء طباعة فيها صوابها في التفريغ
              "take": "لكن>لكم يقطع>تقطع طراق>إطراق وورى>وروي ومعتد>ومتعد تخبر>تخبره الهوجر>الهواجر عابد>عائذ يمانهم>إيمانهم وألجأونى>وألجئوني وسائل>وسائر مولى>مول فالبراء>فبالراء"},
}
AR = str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩")
HEAD = ("AGA Abasan", "AGA Cairo", "Traditional")
EDGE_L = "([{«\"'"
EDGE_R = "،؛:.؟!»)]}\"'"


OK_HEAD = ("باب", "كتاب", "فصل")


def load(p): return json.load(open(os.path.join(ROOT, p), encoding="utf-8"))


def sect(lines, a, b):
    """أسطر القسم بين عنوانين."""
    key = lambda l: " ".join(norm(l["t"]))
    hit = lambda l, x: l["at"][-1] == x and l["at"][0] == v if isinstance(x, int) else l["h"] and key(l).startswith(x)
    v = lines[0]["at"][0]; i = next(k for k, l in enumerate(lines) if hit(l, a))
    v = lines[-1]["at"][0]; j = next((k for k in range(i + 1, len(lines)) if hit(lines[k], b)), len(lines))
    return lines[i:j]


def nawawi(cfg):
    (v0, a), (v1, b) = cfg["nw"]; L = []
    for v in range(v0, v1 + 1):
        for i, pg in enumerate(load("vols/nawawimuslim-v%02d.json" % v)["pages"]):
            inh = False
            for l in re.split(r"\n_{4,}", pg)[0].split("\n"):
                l = re.sub(r"(?<!\S)ص(?!\S)", "ﷺ", l.strip())
                if not l or l == "#": continue
                h = l.startswith("#") and (norm(l) or [""])[0] in OK_HEAD
                # عنوان انكسر على سطرين أو ثلاثة: تتمته قصيرة وتنتهي بقوس
                cont = inh and not h and not l.startswith("[") and (l.startswith("(") and l.endswith(")") or len(l) < 90 and l.endswith(")"))
                x = re.match(r"# *\(?(كتاب \S+) ((?:ه[يو] في اللغة|\S+ بفتح) .*)", l)
                if x:  # عنوان الكتاب اتصل به أول الشرح
                    L += [{"t": x[1], "h": True, "at": (v, i + 1)}, {"t": x[2], "h": False, "at": (v, i + 1), "j": 1}]; inh = False; continue
                if L and L[-1].pop("j", 0): L[-1]["t"] += " " + l; continue
                L.append({"t": re.sub(r"^#+ *", "", l), "h": h or cont, "at": (v, i + 1)}); inh = h or cont
    L = sect(L, a, b)
    for x in cfg.get("fix", []):
        a, b = x.split(">"); n = 0
        for l in L:
            if a in l["t"]: n += 1; l["t"] = l["t"].replace(a, b)
        if not n: print("تنبيه: لم يوجد في النسخة:", a)
    return L


def muslim(cfg):
    L = []
    for i, pg in enumerate(load("data/books/muslim.json")["pages"]):
        for l in re.split(r"\n_{4,}", pg)[0].split("\n"):
            l = l.strip()
            m = re.match(r"⦗[٠-٩]+⦘ *", l)  # رقم صفحة المطبوع انقطع عنده السطر
            if m and L and not L[-1]["h"]: L[-1]["t"] += " " + l[m.end():]; continue
            l = re.sub(r"⦗[٠-٩]+⦘ *", "", l)
            if L and not L[-1]["h"] and re.match(r"[،؛.]", l): L[-1]["t"] += l; continue
            if l: L.append({"t": re.sub(r"^#+ *", "", l), "h": l.startswith("#"), "at": (i + 1,)})
    return sect(L, *cfg["ms"])


class Side:
    """أحد المتنين: وحداته المفصولة بمسافات، وكلماته المطبَّعة."""
    def __init__(s, lines):
        s.lines = lines; s.tok = []; s.w = []; s.wt = []; s.line = []
        for li, l in enumerate(lines):
            if l["h"]: continue
            for t in l["t"].split():
                for w in norm(t): s.w.append(w); s.wt.append(len(s.tok))
                s.tok.append(t); s.line.append(li)
        s.own = [None] * len(s.tok)
        s.src = [None] * len(s.tok)  # (الفقرة، كلمة التفريغ) المقابلة


def glue(p):
    """القوس أو الواو المنفردة في التفريغ تُضم إلى كلمتها."""
    W, M, pre, q = [], {}, "", 0
    for i, x in enumerate(p["w"]):
        b = BP.MK.sub("", x)
        if b[:1] == '"' and not norm(b): q += 1; op = q % 2
        else: op = b in ("{", "[", "(", "«", "و", "و(")
        if op: pre += x; M[i] = len(W); continue
        if not pre and W and re.fullmatch(r'["}\])»،؛:.؟!]+', b): W[-1] += x; M[i] = len(W) - 1; continue
        W.append(pre + x); pre = ""; M[i] = len(W) - 1
    if pre: W.append(pre)
    p["w"] = W; R = defaultdict(list)
    for i, L in sorted(p["r"].items()): R[min(M.get(i, -1), len(W) - 1)] += L
    p["r"] = dict(R)


def split_joined(lines, bi):
    """كلمتان اتصلتا في نسخة المكتبة (ولابد، لاتجب، عبدود) تُفصلان إذا وردتا مفصولتين في التفريغ."""
    def f(t):
        m = re.fullmatch(r"([(\[]*[وف]?(?:لا|ما|يا|أبو|عبد|أو|او))([ء-ي]{2,}[^ء-ي]*)", t)
        if not m: return t
        a, b = norm(m[1]), norm(m[2])
        return m[1] + " " + m[2] if a and b and (a[0], b[0]) in bi and norm(t)[0] not in bi["w"] else t
    for l in lines: l["t"] = " ".join(f(t) for t in l["t"].split())
    return lines


def cluster(js, gap=60):
    """أكبر كتلة متقاربة من مواضع المطابقة، وكل كتلة أخرى لا تقل عن ثماني كلمات."""
    js = sorted(js); G = [[js[0]]]
    for j in js[1:]:
        if j - G[-1][-1] <= gap: G[-1].append(j)
        else: G.append([j])
    m = max(map(len, G)); return {j for g in G if len(g) == m or len(g) >= 8 for j in g}


def match(paras, side, idx):
    """{(الفقرة، الكلمة الفرعية): موضع} لفقرات idx، في جولتين: بترتيب الكتاب، ثم ما نُقل من موضعه."""
    A = [(p, wi, w) for p in idx for wi, t in enumerate(paras[p]["w"]) for w in norm(t)]
    m = align([a[2] for a in A], side.w)
    for _ in range(3):
        by = defaultdict(list)
        for i, j in m.items(): by[A[i][0]].append(j)
        ok = {p: cluster(v) for p, v in by.items()}
        m = {i: j for i, j in m.items() if j in ok[A[i][0]]}
        used = set(m.values()); ua = [i for i in range(len(A)) if i not in m]; ub = [j for j in range(len(side.w)) if j not in used]
        m2 = align([A[i][2] for i in ua], [side.w[j] for j in ub])
        # الجديد يُقبل متصلًا: ثلاث كلمات فأكثر، أو مجاورًا لما ثبت
        new = {ua[a]: ub[b] for a, b in m2.items()}; add = {}
        run = []
        for i in sorted(new) + [None]:
            if run and (i is None or i != run[-1] + 1 or new[i] != new[run[-1]] + 1):
                a, z = run[0], run[-1]
                if len(run) >= 3 or m.get(a - 1) == new[a] - 1 or m.get(z + 1) == new[z] + 1: add.update({k: new[k] for k in run})
                run = []
            if i is not None: run.append(i)
        if not add: break
        m.update(add)
    # ما اختلف لفظه بين النسختين كلمةً بكلمة بين متطابقين
    ks = sorted(m)
    for a, z in zip(ks, ks[1:]):
        n = z - a - 1
        if 0 < n <= 3 and m[z] - m[a] - 1 == n and A[a][0] == A[z][0]:
            for q in range(1, n + 1): m[a + q] = m[a] + q
    return A, m


NEXT = re.compile(r"و?قول[هي]م?ا?$|وفيه$|والثاني$|والحجى$|والمراد$")  # ما يفتتح به الكلام: يلحق بالفقرة التالية لا بآخر السابقة


def give(side, A, m):
    for i, j in m.items():
        t = side.wt[j]
        if side.own[t] is None: side.own[t] = A[i][0]; side.src[t] = (A[i][0], A[i][1])
    n = len(side.tok); nxt = [None] * n; k = None
    for t in range(n - 1, -1, -1):
        if side.src[t]: k = side.own[t]
        nxt[t] = k
    prev = None; pl = None; up = False
    for t in range(n):
        if side.src[t]: prev = side.own[t]; pl = side.line[t]; continue
        # بقية السطر لصاحبها، والسطر الجديد لما بعده
        if side.src[t - 1] if t else True: up = nxt[t] not in (None, prev) and bool(NEXT.match(side.tok[t]))
        side.own[t] = prev if prev is not None and not up and (side.line[t] == pl or nxt[t] is None) else nxt[t]
        if side.own[t] is None: side.own[t] = prev


def core(t):
    a = 0
    while a < len(t) and t[a] in EDGE_L: a += 1
    z = len(t)
    while z > a and t[z - 1] in EDGE_R: z -= 1
    return t[:a], t[a:z], t[z:]


def bal(s):
    """أقواس فقرة التفريغ والنسخة قد لا تتوازن بعد الجمع: يُحذف القوس اليتيم وحده."""
    bad = set()
    for o, z in ("()", "{}", "[]", "«»"):
        st = []
        for i, c in enumerate(s):
            if c == o: st.append(i)
            elif c == z:
                if st: st.pop()
                else: bad.add(i)
        bad |= set(st)
    return "".join(c for i, c in enumerate(s) if i not in bad)


def emit(p, paras, side, toks, notes_at, hadith, st):
    """نص الفقرة: [أسطر]؛ والرقم \x01k\x01 بعد كلمته."""
    W = paras[p]["w"]; refs = sorted(paras[p]["r"].items()); out = []; ri = 0; pend = []
    src_of = [side.src[t][1] if side.src[t] and side.src[t][0] == p else None for t in toks]
    cnt = Counter(x for x in src_of if x is not None)
    cur = None; seen = set(); cov = set()

    def flush(limit):
        nonlocal ri
        while ri < len(refs) and refs[ri][0] < limit:
            for x in notes_at[(p, refs[ri][0])]:
                if out: out[-1][1] += "\x01%d\x01" % x
                else: pend.append(x)
            ri += 1
    last = None
    for q, t in enumerate(toks):
        s = src_of[q]; tk = side.tok[t]
        if s is not None and (last is None or s > last): flush(s)
        # السطر الجديد في الحديث كما في نسخته، وفي الشرح عند رقم الحديث وحده (فانقطاع أسطر النسخة عند صفحاتها)
        nl = cur is not None and side.line[t] != cur and (hadith or bool(re.match(r"\[[\d٠-٩]+\]", tk))); cur = side.line[t]
        # بند «-» جديد في وسط ما جُمع في فقرة واحدة
        item = not hadith and s is not None and s > 1 and re.fullmatch(r"[-–•]", W[s - 1]) and W[s - 2][-1] in ".:" and s not in seen
        if hadith: w = tk
        elif s is None:
            w = tk; st["added"] += len(norm(tk)); st["runs"].append((p, tk, side.lines[side.line[t]]["at"], t))
        elif s in seen:
            w = None if s in cov else tk
        else:
            seen.add(s); a, c, z = core(W[s])
            if len(norm(W[s])) > 1 and cnt[s] >= len(norm(W[s])) - 1: w = W[s]; cov.add(s)
            elif norm(c) == norm(tk): w = W[s]
            else:
                b = core(tk)[1]; ok = ("".join(norm(b)), "".join(norm(c))) in st["take"]; w = W[s] if ok else a + (b or c) + z; st["var"].append((" ".join(W[max(0, s - 2):s + 3]), tk))
            # علامة قائمة برأسها قبل الكلمة أو بعدها
            if s == 1 and re.fullmatch(r"[-–•]", W[0]): w = "- " + w
            if s + 1 < len(W) and re.fullmatch(r"[-–][:،.]?", W[s + 1]) and not (z[-1:] in ".:" and z and len(W[s + 1]) == 1): w += " " + W[s + 1]
        if w is None: continue
        if item: nl = True; w = "- " + w
        out.append(["\n" if nl else " ", w])
        if pend: out[-1][1] += "".join("\x01%d\x01" % x for x in pend); pend.clear()
        if s is not None: last = s
    flush(10 ** 9)
    s = "".join(a + b for a, b in out).strip()
    if pend: s += "".join("\x01%d\x01" % x for x in pend)
    return s


def build(key):
    cfg = BOOKS[key]; D = BP.parse(cfg["pdf"]); st = {"added": 0, "runs": [], "var": [], "err": []}
    st["take"] = {tuple("".join(norm(y)) for y in x.split(">")) for x in cfg.get("take", "").split()}
    paras = []
    for pi, pg in enumerate(D):
        for p in pg["b"]: p["pg"] = pi; glue(p); paras.append(p)
    # الأرقام والتعليقات بالتسلسل على مستوى المجلد
    refs = [(p, w, x) for p in range(len(paras)) for w in sorted(paras[p]["r"]) for x in paras[p]["r"][w]]
    notes = []
    for pi, pg in enumerate(D):
        for k, L in pg["n"]:
            if k is None:
                if not notes: st["err"].append("تتمة بلا تعليق ص %d" % (pi + 1)); continue
                notes[-1]["more"].append((pi, L))
            else: notes.append({"k": k, "pg": pi, "t": list(L), "more": []})
    if len(refs) != len(notes): st["err"].append("الأرقام %d والتعليقات %d" % (len(refs), len(notes)))
    at = defaultdict(list)
    for i, ((p, w, x), n) in enumerate(zip(refs, notes)):
        d = n["pg"] - paras[p]["pg"]
        if not (d == 0 and x == n["k"] or d == 1): st["err"].append("الرقم %d (ص %d) لا يوافق التعليق %d (ص %d)" % (x, paras[p]["pg"] + 1, n["k"], n["pg"] + 1))
        if not n["t"]: st["err"].append("تعليق فارغ ص %d" % (n["pg"] + 1))
        at[(p, w)].append(i)
    fl = [w for p in paras for t in p["w"] for w in norm(t)]; bi = dict.fromkeys(zip(fl, fl[1:])); bi["w"] = set(fl)
    N, M = Side(split_joined(nawawi(cfg), bi)), Side(muslim(cfg))
    body = [i for i, p in enumerate(paras) if not p["f"].startswith(HEAD)]
    # الفقرة للنووي أو لمسلم: بخطها، ثم بما يطابقها أكثر
    A, mn = match(paras, N, body); B, mm = match(paras, M, body)
    cn, cm = Counter(A[i][0] for i in mn), Counter(B[i][0] for i in mm)
    isM = {p: (cm[p] > cn[p] if not paras[p]["f"].startswith("Al-Kharashi") else cm[p] >= cn[p] * 0.8) for p in body}
    A, mn = match(paras, N, [p for p in body if not isM[p]]); B, mm = match(paras, M, [p for p in body if isM[p]])
    give(N, A, mn); give(M, B, mm)
    # زيادات التفريغ على المتنين: تُسجل ولا تُدرج
    extra = []
    for X, m in ((A, mn), (B, mm)):
        i = 0
        while i < len(X):
            if i in m: i += 1; continue
            j = i
            while j + 1 < len(X) and j + 1 not in m and X[j + 1][0] == X[i][0]: j += 1
            if j - i >= 2: extra.append((paras[X[i][0]]["pg"] + 1, isM[X[i][0]], " ".join(paras[X[i][0]]["w"][X[i][1]:X[j][1] + 1])))
            i = j + 1
    by = {False: defaultdict(list), True: defaultdict(list)}
    for h, sd in ((False, N), (True, M)):
        for t, p in enumerate(sd.own): by[h][p].append(t)
    # عناوين الأبواب من نسخة مسلم قبل أول حديث في الباب، وعنوان النووي إن لم يوافق أحدها
    hd = defaultdict(list); mh = []
    fl = {}
    for t, li in enumerate(M.line): fl.setdefault(li, t)
    for li, l in enumerate(M.lines):
        if l["h"]:
            q = next((fl[x] for x in range(li + 1, len(M.lines)) if x in fl), None)
            if q is None: continue
            if not " ".join(norm(l["t"])).startswith(cfg["ms"][0]): hd[(True, q)].append(l["t"].strip(". "))
            mh.append(set(norm(l["t"])))
    nl = defaultdict(list); fn = {}
    for t, li in enumerate(N.line): fn.setdefault(li, t)
    li = 0
    while li < len(N.lines):
        if N.lines[li]["h"]:
            e = li; tx = []
            while e < len(N.lines) and N.lines[e]["h"]: tx.append(N.lines[e]["t"]); e += 1
            t = " ".join(tx); w = set(norm(t))
            if not any(len(w & x) >= 0.6 * min(len(w), len(x)) for x in mh) and e in fn: hd[(False, fn[e])].append(bal(t.strip("() ")) if t.count("(") != t.count(")") else t.strip("()"))
            li = e
        else: li += 1
    st["nheads"] = [h for (k, _), v in hd.items() if not k for h in v]
    pages = [[] for _ in D]; pages[0].append("# " + cfg["name"]); toc = [{"t": cfg["name"], "p": 1, "l": 1}]
    for p in range(len(paras)):
        if p not in isM: 
            for w in paras[p]["r"]:
                for x in at[(p, w)]: st["err"].append("رقم في عنوان ص %d" % (paras[p]["pg"] + 1))
            continue
        h = isM[p]; sd = M if h else N; toks = by[h].get(p, []); pg = paras[p]["pg"]; W = paras[p]["w"]
        if not toks and paras[p]["r"]:  # علّق الشيخ على عنوان الباب نفسه
            pages[pg].append("## " + bal(" ".join(W)).strip("()") + "".join("\x01%d\x01" % x for w in sorted(paras[p]["r"]) for x in at[(p, w)])); continue
        if not h and cn[p] < 0.3 * len(W) and len(W) > 4 and (norm(" ".join(W[:2])) or [""])[0] not in OK_HEAD:
            if pg + 1 in cfg.get("keep", []):
                R = paras[p]["r"]; pages[pg].append(" ".join(w + "".join("\x01%d\x01" % x for x in at[(p, i)] if i in R) for i, w in enumerate(W))); continue
            st["err"].append("فقرة من التفريغ بلا أصل ص %d: %s" % (pg + 1, " ".join(W)[:90]))
        # العنوان قد يقع وسط ما لحق بالفقرة: تُقطع عنده
        cut = [i for i, t in enumerate(toks) if (h, t) in hd]
        segs = []; prev = 0
        for c in cut + [len(toks)]: segs.append(toks[prev:c]); prev = c
        full = emit(p, paras, sd, toks, at, h, st) if not cut else None
        if full is not None: pieces = [(None, full)]
        else:
            pieces = []
            for si, sg in enumerate(segs):
                heads = hd[(h, toks[cut[si - 1]])] if si else None
                pieces.append((heads, sg))
            # أرقام الحواشي تُعطى للقطعة التي فيها كلمتها
            R = dict(paras[p]["r"]); done = []
            for si, (heads, sg) in enumerate(pieces):
                ws = [sd.src[t][1] for t in sg if sd.src[t] and sd.src[t][0] == p]; mx = max(ws) if ws else -1
                later = any(sd.src[t] and sd.src[t][0] == p for _, g in pieces[si + 1:] if isinstance(g, list) for t in g)
                paras[p]["r"] = {k: v for k, v in R.items() if k not in done and (k <= mx or not later)}; done += list(paras[p]["r"])
                pieces[si] = (heads, emit(p, paras, sd, sg, at, h, st) if sg else "")
            paras[p]["r"] = R
        for heads, tx in pieces:
            for hh in heads or []:
                pages[pg].append("# " + hh); toc.append({"t": hh, "p": pg + 1, "l": 2})
            if not tx: continue
            for l in tx.split("\n"):
                if not l.strip(): continue
                if not h: l = re.sub(r"\[(\d+)\]", lambda m: m[0].translate(AR), l)
                pages[pg].append(("%% " if h else "") + (re.sub(r" +([،؛:.؟»)])", r"\1", l).replace("« ", "«") if h else bal(l)).strip())
    # ترقيم التعليقات في كل صفحة من ١ بترتيب مواضعها
    res = []; placed = []
    for pi, L in enumerate(pages):
        t = "\n".join(L); num = []

        def rep(m):
            k = int(m[1]); placed.append(k); num.append(k); return " (%s)" % str(len(num)).translate(AR)
        t = re.sub("\x01(\\d+)\x01", rep, t)
        # الرقم قبل علامة الوقف كما في التفريغ لا يهم، والمسافة قبله لازمة ليُقرأ
        F = [note(x) for n in notes for q, L in n["more"] if q == pi for x in L]  # تتمة تعليق الصفحة السابقة كما في الأصل
        if num or F:
            for q, k in enumerate(num):
                b = [note(x) for x in notes[k]["t"]]
                F.append("(%s) %s" % (str(q + 1).translate(AR), "\n".join(b)))
            t += "\n______\n" + "\n".join(F)
        res.append(t)
    # البوابات
    if placed != sorted(placed) or len(placed) != len(notes) or len(set(placed)) != len(notes):
        st["err"].append("المواضع %d من %d، المختلف ترتيبه %d" % (len(set(placed)), len(notes), sum(a > b for a, b in zip(placed, placed[1:]))))
    allw = Counter(w for t in res for w in norm(re.split(r"\n_{4,}", t)[0]))
    need = Counter(w for sd in (N, M) for w in sd.w); miss = need - allw
    st["miss"] = miss; st["words"] = (len(N.w), len(M.w)); st["extra"] = extra; st["notes"] = len(notes)
    st["ncomm"] = [(len(re.findall(r"%% ", t))) for t in res]
    st["num"] = len({x for l in M.lines if not l["h"] for x in re.findall(r"^[٠-٩]+ - \([٠-٩]+\)", l["t"])})
    return cfg, res, toc, st


def note(s):
    s = re.sub(r"^\s*(?:ال)?فتاوى?\s*:?\s*$", "من أسئلة الدرس:", s)
    s = re.sub(r"\s+", " ", s.replace("\ue000", " ")).strip()
    s = re.sub(r"(?<=[ء-ي\u064b-\u0652]) ([ءة])(?=\s|$)", r"\1", s); s = re.sub(r"\.{4,}", "...", s)
    s = re.sub(r"^[–•]\s*", "- ", s)
    return s.translate(AR)


def save(cfg, pages, toc, st):
    """ملف الكتاب في vols وسجله في الفهرس؛ مخفي (hidden) حتى يعتمده المدير، ولا يُمس الإخفاء بعد رفعه."""
    bk = {"id": cfg["id"], "toc": toc, "pages": pages}
    p = os.path.join(ROOT, "vols", cfg["id"] + ".json")
    json.dump(bk, open(p, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    cp = os.path.join(ROOT, "data", "catalog.json"); cat = json.load(open(cp, encoding="utf-8"))
    old = next((b for b in cat["books"] if b["id"] == cfg["id"]), None)
    rec = {"id": cfg["id"], "title": "شرح صحيح مسلم: " + cfg["name"], "set": "burhamimuslim",
           "setTitle": "شرح صحيح مسلم: تعليقات الشيخ ياسر برهامي على المنهاج للنووي", "vol": cfg["vol"], "vols": 25, "notf": 1, "vf": 1, "big": 1,
           "authorId": "a2", "sharh": "nawawimuslim-v01", "topicId": "t3", "col": "dawah", "type": "book", "kind": "taliq",
           "shNote": "حديث صحيح مسلم بإسناده بالخط الغامق، ثم شرح الإمام النووي كاملًا، وتعليق الشيخ ياسر برهامي في الحاشية برقمه.",
           "lg": ["صحيح مسلم", "شرح النووي"], "fnLabel": "تعليق الشيخ ياسر برهامي", "scan": cfg["scan"], "imgN": len(pages),
           "n": len(pages), "size": os.path.getsize(p), "fnCount": st["notes"],
           "source": "تعليقات الشيخ ياسر برهامي في دروسه على «المنهاج شرح صحيح مسلم بن الحجاج» للإمام النووي، على ترتيب مجلدات التفريغ وصفحاته ومواضع التعليق فيه؛ "
                     "ونص شرح النووي كاملًا من نسخة المكتبة، وأحاديث صحيح مسلم من نسخة المكتبة (طبعة محمد فؤاد عبد الباقي)",
           "added": (old or {}).get("added") or __import__("datetime").date.today().isoformat()}
    if not old: rec["hidden"] = True; rec["hw"] = "rev"; cat["books"].append(rec)
    else:
        for k in ("hidden", "hw"):
            if k in old: rec[k] = old[k]
        old.clear(); old.update(rec)
    cat["version"] = int(__import__("time").time() * 1000)
    json.dump(cat, open(cp, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__":
    key = sys.argv[1]; cfg, pages, toc, st = build(key)
    print("صفحات %d، تعليقات %d، كلمات النووي %d ومسلم %d، عناوين %d" % (len(pages), st["notes"], *st["words"], len(toc)))
    print("كلمات أُكملت من المنهاج:", st["added"], "| اختلاف لفظ بين النسختين:", len(st["var"]), "| زيادات في التفريغ لم تُدرج:", len(st["extra"]))
    print("كلمات ناقصة:", sum(st["miss"].values()), dict(st["miss"].most_common(12)))
    print("صفحات بلا نص:", [i + 1 for i, t in enumerate(pages) if not t.strip()])
    for e in st["err"]: print("خطأ:", e)
    if "--show" in sys.argv:
        for p in sys.argv[sys.argv.index("--show") + 1:]: print("=== %s\n%s" % (p, pages[int(p) - 1]))
    if "-v" in sys.argv:
        for e in st["extra"]: print("  زيادة:", e)
        for v in st["var"]: print("  لفظ:", v)
        print("  عناوين النووي:", st["nheads"])
    bad = {w: n for w, n in st["miss"].items() if (w not in {a for a, _ in st["take"]})}
    if sum(bad.values()) > 5: st["err"].append("كلمات من المتنين سقطت: %s" % bad)
    if st["err"]: sys.exit("لم يُكتب: %d خطأ" % len(st["err"]))
    if "--check" not in sys.argv: save(cfg, pages, toc, st); print("كُتب vols/%s.json" % cfg["id"])
