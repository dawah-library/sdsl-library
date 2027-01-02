#!/usr/bin/env python3
"""شرح فقه السنة (الشيخ ياسر برهامي): كتاب محرر على متن السيد سابق (طلب المدير، ١ يناير ٢٠٢٧).

المتن كما هو، وكل تعليق للشيخ حاشية برقمها عند الموضع الذي علق عليه، وما قرأه الشيخ من لفظ المتن لا يُعاد في التعليق.
المصدر: دروس التفريغ (data/books) وطبقتها المحررة المعتمدة (data/tfedit مع data/tf-approved.json) حيث وُجدت؛ والأصل باقٍ في صفحته لا يُمس.
بلا نموذج ولا حصة. ما أُسقط من كل درس وسببه في data/fq-sharh-report.json للمراجعة.

  python3 tools/fiqh_sharh.py            يبني data/books/trmwanw2x7-v01.json وبطاقته في الفهرس
  python3 tools/fiqh_sharh.py --check    يبني ولا يكتب
  python3 tools/fiqh_sharh.py --show 58  يعرض تقسيم درس (القراءة بين ⟦ ⟧)
"""
import collections, glob, difflib, hashlib, json, os, re, sys, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
from burhami_align import align, lis, norm  # noqa: E402

BID, SET, REPORT = "trmwanw2x7-v01", "trmwanw2x7", "data/fq-sharh-report.json"
BABS = [("مقدمة الكتاب", 1), ("الطهارة", 12), ("الصلاة", 85), ("الزكاة", 322), ("الصيام", 425), ("الجنائز", 479)]
LABEL, ASL = "تعليق الشيخ ياسر برهامي", "حواشي المؤلف"
CATFMT = {"separators": (",", ":")}
AR = str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩"); EN = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")
P = lambda *a: os.path.join(ROOT, *a)
load = lambda f: json.load(open(P(f), encoding="utf-8"))
NOTES = re.compile(r"\n_{4,}\n", re.M)

# ---------- المتن ----------


def base_pages(old):
    """متن المجلد من نسخة المكتبة (vols/fiqhsunna-v01، وحواشي المؤلف فيها أسفل الصفحة)، ومعه ما صُحّح من الآيات في الكتاب المنشور."""
    P0 = load("vols/fiqhsunna-v01.json")["pages"]; keep = []
    for x in old.get("qfix") or []:
        i = x["p"] - 1; a, sep, foot = P0[i].partition("\n______\n")
        for f, t in ((" (%s)" % x["from"], " ﴿%s﴾" % x["to"]), (x["from"], ("﴿%s﴾" if x.get("wrap") else "%s") % x["to"])):
            if x.get("from") and a.count(f) == 1: P0[i] = a.replace(f, t) + sep + foot; keep.append(x); break
    return P0, keep


def split_page(t):
    a = NOTES.split(t, maxsplit=1); return a[0].rstrip(), [l for l in a[1].split("\n") if l.strip()] if len(a) > 1 else []


class Matn:
    def __init__(s, pages):
        s.body, s.asl, s.w, s.at, s.first = [], [], [], [], []
        for i, t in enumerate(pages):
            b, n = split_page(t); s.body.append(b); s.asl.append(n); s.first.append(len(s.w))
            for m in re.finditer(r"[^\s]+", b):
                for x in norm(m.group(0)): s.w.append(x); s.at.append((i, m.end()))
        s.first.append(len(s.w))
        s.g = collections.defaultdict(list)
        for i in range(len(s.w) - 4): s.g[tuple(s.w[i:i + 5])].append(i)
        s.nw = [[w for l in n for w in norm(l)] for n in s.asl]

    def stop(s, q):
        """نهاية العبارة التي وقف عندها الشيخ: أول علامة وقف بعد الكلمة بثمانٍ على الأكثر."""
        i, e = s.at[q]; m = re.match(r"(?:[^\s]*[ ]+){0,8}?[^\s]*?[.،؛:](?=[\s)»\"]|$)|[^\n]{0,40}(?=\n|$)", s.body[i][e - 1:])
        return e - 1 + m.end() if m and m.end() > 0 and "\n" not in m.group(0) else e

    def page(s, q): return s.at[min(max(q, 0), len(s.at) - 1)][0]


# ---------- الدرس ----------
OPEN = re.compile(r"(?:بسم الله الرحمن الرحيم|يسر (?:إخوانكم في )?موقع|موقع أنا السلفي|لن يصلح آخر هذه الأمة|^\s*الحمد لله\b|أشهد أن لا إله|وأشهد أن محمد|لا شريك له|صلى الله عليه (?:وعلى )?(?:وآله|آله)? ?(?:وصحبه )?وسلم\s*[.،]?\s*$|^\s*(?:أ?ما|ثم أما) بعد|ونستعينه ونستغفره|شرور أنفسنا|من يهده الله|ومن يضلل|يقدم لكم|والسلام عليكم ورحمة الله|السلام عليكم ورحمة الله)")
CLOSE = re.compile(r"(?:أقول قولي هذا|وأستغفر الله لي ولكم|سبحانك اللهم (?:ربنا )?وبحمدك|أستغفرك وأتوب إليك|نكتفي بهذا|نقف (?:هنا|عند هذا)|جزاكم الله خير|والسلام عليكم ورحمة الله|موقع أنا السلفي|الحمد لله رب العالمين|أنا السلفي)")
LEAD = r"(?:و?(?:قال|يقول|نقول|قالوا)|ثم قال|قال المصنف|نعم|طيب|هنا|بقى|يبقى|يعني|كذلك|أيضا|أيضًا|و|ف)"
SAID = re.compile(r"(?:^|[\s،.؛])(?:ثم )?(?:و?ي?قول?|و?قال|و?يقول)(?:\s+(?:الشيخ|المصنف|المؤلف))?(?:\s+(?:ال)?سيد)?(?:\s+سابق)?(?:\s*[-،(]?\s*رحمه الله(?: تعالى)?\s*[-)]?)?(?:\s+(?:هنا|بعد ذلك|في ذلك))?\s*[:،.]?\s*[«(\"]?\s*$")
WORDY = re.compile(r"[ء-ي]")


GHOST = re.compile(r"ترجمة نانسي قنقر\s*\.?|نانسي قنقر|اشتركوا في القناة\s*\.?|شكر[اًا]+ للمشاهدة\s*\.?")  # أوهام محرك التفريغ في مواضع الصمت


def layers(L, approved):
    """طبقة التحرير لكل درس بالمحتوى لا بالاسم: بعض الطبقات محفوظ باسم الدرس التالي.
    والطبقة التي لا أصل لها عندنا درس مستقل يوضع قبل صاحب اسمها."""
    g = lambda t: {tuple(w[i:i + 4]) for w in [norm(t)] for i in range(len(w) - 3)}
    raw = {b["id"]: g("\n".join(load("data/books/%s.json" % b["id"])["pages"])) for b in L}; of, extra = {}, {}
    for b in L:
        if b["id"] not in approved or not os.path.exists(P("data/tfedit/%s.json" % b["id"])): continue
        lay = load("data/tfedit/%s.json" % b["id"]); h = g("\n".join(x.get("f") or "" for x in lay["pages"].values()))
        if not h: continue
        sc = sorted(((len(h & r) / len(h), i) for i, r in raw.items()), reverse=True); own = len(h & raw[b["id"]]) / len(h)
        if own > .2 and own > .6 * sc[0][0]: of[b["id"]] = (lay, False)
        elif sc[0][0] > .3: of.setdefault(sc[0][1], (lay, True))
        elif sc[0][0] < .1: extra[b["id"]] = lay
    for f in sorted(glob.glob(P("data/tfedit/_extra/*.json"))):  # درس مُحرَّر لا أصل له عندنا، يوضع قبل صاحب اسمه
        extra[os.path.basename(f)[:-5]] = load("data/tfedit/_extra/" + os.path.basename(f))
    return of, extra


def lesson_text(b, lay=None, moved=False):
    """نص الدرس: الطبقة المحررة المعتمدة للصفحة، وإلا الأصل."""
    raw = load("data/books/%s.json" % b["id"])["pages"] if os.path.exists(P("data/books/%s.json" % b["id"])) else load("vols/%s.json" % b["id"])["pages"]
    lay = lay or {}
    held, L = lay.get("held") or {}, lay.get("pages") or {}; out, ed = [], 0
    if moved:  # صفحات الطبقة لا توافق صفحات الأصل: تؤخذ كاملة أو تُترك
        if held or any(not x.get("f") for x in L.values()): L = {}
        else: raw = [""] * len(L)
    for i, r in enumerate(raw):
        f = (L.get(str(i + 1)) or {}).get("f") if str(i + 1) not in held else None
        if f and re.search(r"\n_{4,}\n", f): f = re.sub(r"\s*\(\s*[\d٠-٩]{1,2}\s*\)", "", re.split(r"\n_{4,}\n", f)[0])  # تخريج أضافه المحرر الآلي
        ed += bool(f); out.append(f or r)
    t = "\n".join(re.sub(r"(?m)^\s*#{1,6}\s.*$", "", x) if (L.get(str(i + 1)) or {}).get("f") and str(i + 1) not in held else x for i, x in enumerate(out))  # عناوين المحرر الآلي ليست من كلام الشيخ
    t = re.sub(r"[A-Za-z][A-Za-z ,،']{15,}", " ", GHOST.sub(" ", t)); t = re.sub(r"(?m)^\s*(?:#{1,6}|@@|::|<<)\s*", "", t).replace("%%", ""); t = re.sub(r"(?m)^\s*_{4,}\s*$", "", t).replace("**", "")
    return re.sub(r"[ \t]+", " ", re.sub(r"\n\s*\n+", "\n", t)).strip(), ed, len(raw)


def clauses(t):
    """مقاطع النص بحدودها: عند علامات الوقف والأسطر، ولا يُقطع داخل آية."""
    C, a, q = [], 0, 0
    for m in re.finditer(r"[.؟!؛،:\n]+[»\")]*\s*|[﴿﴾\[\]]", t):
        if m.group(0) in "﴿[": q = 1; continue
        if m.group(0) in "﴾]": q = 0; continue
        if q: continue
        C.append((a, m.end())); a = m.end()
    if a < len(t): C.append((a, len(t)))
    return [c for c in C if t[c[0]:c[1]].strip()]


def locate(M, W):
    """مدى الدرس في المتن بالسلاسل النادرة المشتركة."""
    H = [(i, M.g[g][0]) for i in range(len(W) - 4) for g in [tuple(W[i:i + 5])] if len(M.g.get(g, ())) == 1]
    if len(H) < 3: return None
    pg = collections.Counter(M.page(q) for _, q in H)
    best = max(pg, key=lambda p: sum(pg.get(p + d, 0) for d in range(-3, 4)))
    H = lis([h for h in H if abs(M.page(h[1]) - best) <= 14])
    Q = sorted(q for _, q in H); k = len(Q) // 25
    a, b = M.page(Q[k]), M.page(Q[-1 - k])
    return max(0, a - 1), min(len(M.body) - 1, b + 1), len(H)


def sim(a, b):
    return difflib.SequenceMatcher(None, "".join(a), "".join(b), autojunk=False).ratio() if a and b else 0


def classify(M, t, span):
    """لكل مقطع: (بداية، نهاية، نوع، أول موضع في المتن، آخر موضع). النوع: r قراءة، c كلام الشيخ، q اقتباس داخل كلامه."""
    C = clauses(t); CW = [norm(t[a:b]) for a, b in C]; W, own = [], []
    for k, ws in enumerate(CW): W += ws; own += [k] * len(ws)
    q0, q1 = M.first[span[0]], M.first[span[1] + 1]; X = M.w[q0:q1]
    mp = align(W, X); hits = collections.defaultdict(list)
    for i, j in mp.items(): hits[own[i]].append(j + q0)
    gx = collections.defaultdict(list)
    for j in range(len(X) - 2): gx[tuple(X[j:j + 3])].append(j)
    notes = [w for p in range(span[0], span[1] + 1) for w in M.nw[p]]; gn = {tuple(notes[j:j + 4]) for j in range(len(notes) - 3)}
    R = []
    for k, ws in enumerate(CW):
        n = len(ws); h = sorted(hits.get(k, [])); typ, a, b = "c", None, None
        if n and h:
            # أكثف نافذة من المواضع بطول المقطع
            best = max(((sum(1 for x in h if s <= x < s + int(1.5 * n) + 3), -s) for s in h))
            s = -best[1]; win = [x for x in h if s <= x < s + int(1.5 * n) + 3]
            r = len(win) / n
            if (n >= 4 and r >= .6) or (n < 4 and r >= .99): typ, a, b = "r", win[0], win[-1]
            elif n >= 5 and r >= .4 and sim(ws, M.w[win[0]:win[-1] + 1]) >= .72: typ, a, b = "r", win[0], win[-1]
        if typ == "c" and n >= 6:  # قراءة معادة على غير الترتيب
            v = collections.Counter(); 
            for i in range(n - 2):
                for j in gx.get(tuple(ws[i:i + 3]), ()): v[(j - i) // 4] += 1
            if v:
                d = v.most_common(1)[0][0] * 4; s = max(0, d - 2); Y = X[s:s + n + 8]
                m = sum(x.size for x in difflib.SequenceMatcher(None, ws, Y, autojunk=False).get_matching_blocks())
                if m / n >= .75: typ, a, b = "r", s + q0, min(s + n + 2, len(X) - 1) + q0
            if typ == "c" and gn and sum(1 for i in range(n - 3) if tuple(ws[i:i + 4]) in gn) >= .6 * (n - 3): typ = "n"
        R.append([C[k][0], C[k][1], typ, a, b])
    n = len(R); sz = [len(x) for x in CW]
    # قراءة شوّهها التفريغ: مقطع بين قراءتين تركتا من المتن فراغًا بقدره
    for k in range(1, n - 1):
        if R[k][2] != "c": continue
        i, j = k - 1, k
        while j + 1 < n and R[j + 1][2] == "c" and j - k < 3: j += 1
        if R[i][2] == "r" and j + 1 < n and R[j + 1][2] == "r" and R[j + 1][3] is not None and R[i][4] is not None:
            gap = M.w[R[i][4] + 1:R[j + 1][3]]; ws = [w for x in range(k, j + 1) for w in CW[x]]
            if ws and gap and .5 <= len(gap) / len(ws) <= 2 and sim(ws, gap) >= .62:
                for x in range(k, j + 1): R[x][2:] = ["r", R[i][4] + 1, R[j + 1][3] - 1]
    k = 0  # بقية قراءة قصيرة بين قراءتين أكثر ألفاظها من المتن
    while k < n:
        if R[k][2] != "c": k += 1; continue
        j = k
        while j + 1 < n and R[j + 1][2] == "c": j += 1
        ws = [w for x in range(k, j + 1) for w in CW[x]]
        if 0 < k and j + 1 < n and R[k - 1][2] == "r" and R[j + 1][2] == "r" and len(ws) <= 7:
            g = collections.Counter(M.w[max(0, (R[k - 1][4] or 0) - 12):(R[j + 1][3] or 0) + 12]); ws2 = [w for w in ws if w not in ("قال", "يعني", "يقول")]
            if ws2 and sum(1 for w in ws2 if g.get(w)) >= .7 * len(ws2) and not re.search(r"يعني|أي[:، ]", t[R[k][0]:R[j][1]]):
                for x in range(k, j + 1): R[x][2] = "n"
        k = j + 1
    # الاقتباس القصير داخل كلام الشيخ يبقى فيه: «قوله: كذا» أو مقطع قصير بين كلامين
    k = 0
    while k < n:
        if R[k][2] != "r": k += 1; continue
        j = k
        while j + 1 < n and R[j + 1][2] in "rn": j += 1
        tot = sum(sz[k:j + 1]); before = t[max(0, R[k][0] - 60):R[k][0]]
        c0, c1 = k > 0 and R[k - 1][2] == "c", j + 1 < n and R[j + 1][2] == "c"
        said = SAID.search(before) or "\n" in before[-2:]
        if (re.search(r"(?:قوله|يعني ب|معنى|كلمة|لفظ|أي|بقوله|قول)\s*[:،]?\s*[«(\"]?\s*$", before) and tot <= 14) or (tot <= 5 and c0 and c1 and not said) or tot <= 1 or (tot <= 12 and c0 and c1 and re.search(r"،\s*$", before) and re.search(r"[،,]\s*$", t[R[j][0]:R[j][1]])):
            for x in range(k, j + 1): R[x][2] = "q"
        k = j + 1
    return R


FILL = re.compile(r"^(?:[\s،.؛:؟!«»()\-–…\"]|%s(?![ء-ي]))*$" % LEAD)


def tidy(s):
    s = s.strip()
    while True:  # «قال:» التي بعدها قراءة
        x = SAID.sub(lambda m: m.group(0)[0] if m.group(0)[:1] in ".؛" else "", s).rstrip(" ،:")
        if x == s: break
        s = x
    s = re.sub(r"^[\s،.؛:؟!»)\]\-–]+", "", s); s = re.sub(r"[\s«(\[]+$", "", s)
    for o, c in (("«", "»"), ("(", ")")):  # قوس بقي وحده بعد إسقاط القراءة
        if s.count(o) != s.count(c):
            d = 0; L = list(s)
            for i, ch in enumerate(L):
                if ch == o: d += 1
                elif ch == c:
                    if d: d -= 1
                    else: L[i] = ""
            d = 0
            for i in range(len(L) - 1, -1, -1):
                if L[i] == c: d += 1
                elif L[i] == o:
                    if d: d -= 1
                    else: L[i] = ""
            s = "".join(L)
    s = re.sub(r"\s+([،.؛:؟!])", r"\1", re.sub(r"[ \t]+", " ", s)); s = re.sub(r"\s*\n\s*", "\n", s).strip()
    s = re.sub(r"(?m)^(?=\(?[\d٠-٩])", "• ", s)  # الرقم أول السطر يظنه القارئ رقم حاشية
    if s and WORDY.search(s[-1]) or s[-1:] in "»)﴾": s += "."
    return s


JUDGE = re.compile(r"صح[يح]|ضع[يف]|حسن|ألباني|يعني|(?:^|\s)أي[\s:]|الراجح|الصواب|باطل|منكر|ثابت|لا دليل|بدعة|نظر")


# «قال الشيخ سيد سابق رحمه الله [في باب كذا].» بلا كلام بعدها، وبقية الافتتاح
INTRO = re.compile(r"^(?:بسم الله[،.]?(?: الرحمن الرحيم)?[^.؟!]{0,140}[.؛:]?|(?:أما بعد[،:]?\s*)?(?:ف?قال|يقول|فيقول|وقال)\s*:?\s*(?:الشيخ|الأستاذ|المصنف|المؤلف|الإمام)(?:\s+(?:ال)?(?:سيد|سعيد))?(?:\s+(?:سابق|سالم|التابع|السابق))?[^.؟!]{0,160}[.؛:]?|وعلى آله وصحبه[^.]{0,40}\.?|(?:وال)?صلاة والسلام على[^.]{0,80}\.?)$")


def trim(M, s, at):
    """إسقاط كسور القراءة الباقية في أول التعليق وآخره: جملة قصيرة ألفاظها من المتن حولها ولا حكم فيها."""
    near = set(M.w[max(0, at - 90):at + 90]); S = [x for x in re.split(r"(?<=[.؟!])[ \t]+|(\n)", s) if x]; cut = []
    def weak(x):
        w = norm(x)
        if INTRO.match(x.strip()): return True
        if re.search(r"صحيح|ضعيف|ضعف|حسن[ه.]|منكر|موضوع", x) and len(w) > 1: return False
        return not w or (len(w) <= 6 and not JUDGE.search(x) and "؟" not in x and (len(w) <= 2 or sum(1 for y in w if y in near) >= .65 * len(w)))
    while S and weak(S[0]): cut.append(S.pop(0))
    while S and weak(S[-1]): cut.append(S.pop())
    return re.sub(r" ?\n ?", "\n", " ".join(S)).strip(), [c for c in cut if c.strip()]


def notes_of(M, t, span):
    """[(موضع في المتن، نص التعليق)] وما أُسقط."""
    R = classify(M, t, span); n = len(R); drop, out = [], []
    # الافتتاح والختام
    i = 0
    while i < n and i < 30 and R[i][2] != "r" and (OPEN.search(t[R[i][0]:R[i][1]]) or len(t[R[i][0]:R[i][1]].split()) <= 3 and any(OPEN.search(t[R[x][0]:R[x][1]]) for x in range(i + 1, min(n, i + 3)))): R[i][2] = "o"; i += 1
    j = n - 1
    while j > i and n - j < 14 and R[j][2] != "r" and (CLOSE.search(t[R[j][0]:R[j][1]]) or len(t[R[j][0]:R[j][1]].split()) <= 2 and CLOSE.search(t[R[j - 1][0]:R[j - 1][1]])): R[j][2] = "o"; j -= 1
    pos = next((r[3] for r in R if r[2] == "r"), M.first[span[0] + 1]); seen = False; buf, at = None, None
    lo, hi = M.first[span[0]], M.first[span[1] + 1] - 1

    def flush():
        nonlocal buf, at
        if buf:
            s, cut = trim(M, tidy(buf), at); drop.extend(["f", c] for c in cut)
            if FILL.match(s) or len(norm(s)) < 3: drop.append(["f", s]) if s else None
            else: out.append((at, s))
        buf = at = None
    for a, b, k, x, y in R:
        s = t[a:b]
        if k in "ron":
            flush()
            if k != "o": drop.append([k, s.strip()])
            if k == "r" and y is not None and lo <= y <= hi: pos = y
        else:
            if buf is None:
                buf, at = "", pos
                if k == "q" and y is not None: at = y
            buf += s
    flush()
    return out, drop, R


# ---------- البناء ----------


def spot(body, e):
    """موضع رقم الحاشية: بعد الآية كاملة والأقواس، وقبل علامة الوقف."""
    o, c = body.rfind("﴿", 0, e), body.rfind("﴾", 0, e)
    if o > c: e = body.find("﴾", e) + 1 or e
    e += re.match(r"(?:[»)\]\"﴾]|[ ]*\([\d٠-٩]{1,2}\))*", body[e:]).end()
    while e > 1 and body[e - 1] in ".،؛: ": e -= 1
    return e


def build(check=False, show=None):
    cat = load("data/catalog.json"); B = {b["id"]: b for b in cat["books"]}; old = load("data/books/%s.json" % BID)
    approved = set(load("data/tf-approved.json"))
    # متن الكتاب من النسخة المنشورة نفسها (فيها تصحيح الآيات)، بلا كتلة التعليق
    src, qfix = base_pages(old)
    M = Matn(src)
    L = sorted((b for b in cat["books"] if b.get("set") == SET and b["id"] != BID and b.get("tfauto")), key=lambda b: b.get("vol") or 0)
    at, rep, seen = collections.defaultdict(list), [], []
    of, extra = layers(L, approved); L = [x for b in L for x in ([dict(b, tatim=extra[b["id"]])] if b["id"] in extra else []) + [b]]
    for b in L:
        if show and b.get("vol") not in show and b["id"] not in show: continue
        t, ed, n = lesson_text(b, b["tatim"], True) if b.get("tatim") else lesson_text(b, *of.get(b["id"], ())); W = norm(t); span = locate(M, W)
        if not span or span[2] < 12: rep.append({"id": b["id"], "vol": b.get("vol"), "why": "لا موضع له في هذا المجلد", "hits": span and span[2]}); continue
        g = {tuple(W[i:i + 6]) for i in range(len(W) - 5)}; dup = next((x for x, h in seen if g and len(g & h) > .5 * min(len(g), len(h))), None) or (b.get("dupOf") if b.get("dupOf") in [x for x, _ in seen] else None)
        if dup: rep.append({"id": b["id"], "vol": b.get("vol"), "why": "مكرر من %s" % dup, "dup": dup}); continue
        seen.append((b["id"], g) if not b.get("tatim") else ("", set())); N, D, R = notes_of(M, t, span)
        for q, s in N: at[q].append(s)
        r = {"at": M.page(N[0][0]) + 1 if N else span[0] + 2, "id": b["id"], "vol": b.get("vol"), **({"extra": 1} if b.get("tatim") else {}), "pages": [span[0] + 1, span[1] + 1], "edited": "%d/%d" % (ed, n), "notes": len(N), "words": len(W), "note_words": sum(len(norm(s)) for _, s in N), "read_words": sum(len(norm(x[1])) for x in D if x[0] in "rn"), "drop": [x for x in D if x[0] == "f" and len(x[1]) > 3]}
        rep.append(r)
        if show:
            print("#### الدرس %s %s ص %s-%s" % (b.get("vol"), b["id"], span[0] + 1, span[1] + 1))
            print("".join(("⟦%s⟧" % t[x[0]:x[1]].strip() + " ") if x[2] in "rn" else ("⦃%s⦄ " % t[x[0]:x[1]].strip()) if x[2] == "o" else t[x[0]:x[1]] for x in R)); print({k: v for k, v in r.items() if k != "drop"})
    if show: return
    pages, cnt = [], 0
    by = collections.defaultdict(list)
    for q in sorted(at): by[M.at[q][0]].append((M.stop(q), "\n".join(at[q])))
    last = (load(REPORT) if os.path.exists(P(REPORT)) else {}).get("h") or {}; h, kept = {}, []
    for i, body in enumerate(M.body):
        asl, nt = M.asl[i], by.get(i, [])
        used = [int(x.translate(EN)) for x in re.findall(r"\(\s*([\d٠-٩]{1,2})(?![\d٠-٩])", body + "\n" + "\n".join(asl))]
        k = max(used + [0]); lines, G = [], {}
        for e, s in nt: G.setdefault(spot(body, e), []).append(s)
        t, z = "", 0
        for e in sorted(G):
            k += 1; cnt += 1; n = "(%s)" % str(k).translate(AR); t += body[z:e] + " " + n; z = e; lines.append(n + " " + "\n".join(G[e]))
        t += body[z:]
        foot = ([ASL + ":"] + asl if asl else []) + ([LABEL + ":"] + lines if lines else [])
        t += "\n______\n" + "\n".join(foot) if foot else ""; h[str(i + 1)] = H(t); cur = old["pages"][i]
        # ما صُحّح باليد أو بفاحص الآيات بعد آخر بناء يبقى ما دام تعليق الصفحة لم يتغير
        if last.get(str(i + 1)) == h[str(i + 1)] and H(cur) != h[str(i + 1)]: t = cur; kept.append(i + 1)
        pages.append(t)
    gate(M, src, pages, kept)
    heads = [x for x in old["toc"] if not x.get("les")]; les = []
    # عنوان الدرس القائم وموضعه يبقيان: تصحيحات الفهرس اليدوية لا تُطمس مع كل تجميع (قرار المالك 2027-01-02).
    # المفتاح (n, p) أولًا لتمييز الدروس المكررة الرقم، ثم n إن كان فريدًا.
    old_les = [x for x in old["toc"] if x.get("les") and x.get("n") is not None]
    cnt_n = {}
    for x in old_les:
        cnt_n[x["n"]] = cnt_n.get(x["n"], 0) + 1
    kept_by_np = {(x["n"], x.get("p")): x for x in old_les}
    kept_single = {x["n"]: x for x in old_les if cnt_n.get(x["n"]) == 1}
    for r in rep:
        if "why" in r: continue
        p = r["at"]; bab = [k for k, a in BABS if a <= p][-1]; t = [x["t"] for x in heads if x["p"] <= p and x["p"] >= p - 6]
        gen_t = "الدرس %s%s" % (str(r["vol"]).translate(AR), (" · " + re.sub(r"\s*[:：.]\s*$", "", t[-1]) if t else "") + (" (تتمة)" if any(x.get("extra") and x["id"] == r["id"] and x is not r for x in rep) else ""))
        old_e = kept_by_np.get((r["vol"], p)) or kept_single.get(r["vol"]) or {}
        les.append({"t": old_e.get("t") or gen_t, "p": old_e.get("p") or p, "les": 1, "bab": bab, "n": r["vol"]})
    toc = sorted(heads + sorted(les, key=lambda x: x["n"]), key=lambda x: x["p"])
    # fna/fnaSrc/unc: تُنقل كما هي من الملف القديم — كانت تُسقط هنا فيضيع عرض الحواشي مع كل تجميع (3fd9508).
    kept_extra = {k: old[k] for k in ("fna", "fnaSrc", "unc") if k in old}
    new = {**{k: v for k, v in old.items() if k not in ("fna", "fnaSrc", "pages", "toc", "qfix", "qadd", "unc")}, **kept_extra, "qfix": qfix, "toc": toc, "pages": pages}
    done = [r for r in rep if "why" not in r]
    summ = {"lessons": len(done), "notes": cnt, "pages_with_notes": len(by), "read_words": sum(r["read_words"] for r in done), "note_words": sum(r["note_words"] for r in done), "words": sum(r["words"] for r in done), "toc": [len(old["toc"]), len(toc)], "out": [(r["vol"], r["id"]) for r in rep if "why" in r]}
    print(json.dumps(summ, ensure_ascii=False))
    if check: return new, rep, summ
    s = json.dumps(new, ensure_ascii=False, separators=(",", ":")); open(P("data/books/%s.json" % BID), "w", encoding="utf-8").write(s)
    for r in done:  # الدرس المدموج يُفتح على موضعه في الكتاب، وأصله محفوظ في ملفه
        b = B[r["id"]]
        if b["id"] == SET or r.get("extra"): continue
        b.update({"hidden": True, "mergedInto": BID, "mergedPage": r["at"], "edvol": 1, "bab": [k for k, a in BABS if a <= r["at"]][-1]})
    for r in rep:
        if r.get("dup"): B[r["id"]].update({"hidden": True, "dupOf": r["dup"], "mergedInto": BID, "mergedPage": next(x["at"] for x in done if x["id"] == r["dup"])})
    c = B[BID]; ed = sum(int(r["edited"].split("/")[0]) for r in done); al = sum(int(r["edited"].split("/")[1]) for r in done)
    c.update({"size": len(s.encode()), "fnCount": cnt, "shNote": "متن «فقه السنة» للسيد سابق كاملًا، وتعليقات الشيخ ياسر برهامي في الحاشية بأرقامها عند مواضعها. وما قرأه الشيخ من لفظ المتن لم يُكرر في التعليق. التفريغ آلي ولم يراجعه الشيخ."})
    c["card"].update({"summary": "متن «فقه السنة» للشيخ السيد سابق، المجلد الأول كاملًا، وعليه تعليقات الشيخ ياسر برهامي من %d درسًا: %d تعليقًا، كل تعليق في الحاشية برقمه عند الموضع الذي علق عليه الشيخ. وما قرأه الشيخ من لفظ المتن لم يُكرر في التعليق، وحواشي المؤلف مفصولة عنه. التفريغ آلي ولم يراجعه الشيخ؛ فليُراجع النص عند الاقتباس." % (len(done), cnt),
                      "parts": ["المقدمة", "كتاب الطهارة", "كتاب الصلاة", "كتاب الزكاة", "أول كتاب الصيام", "كتاب الجنائز"]})
    cat["version"] = int(time.time() * 1000)
    json.dump(cat, open(P("data/catalog.json"), "w", encoding="utf-8"), ensure_ascii=False, **CATFMT)
    summ["edited_pages"] = [ed, al]
    json.dump({"sum": summ, "kept": kept, "h": h, "lessons": rep}, open(P(REPORT), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    return new, rep, summ


def strip_notes(t):
    """متن الصفحة بلا أرقام تعليق الشيخ ولا حواشيه."""
    a = NOTES.split(t, maxsplit=1)
    if len(a) == 1: return t
    body = a[0]; foot = a[1].split(LABEL + ":\n", 1)
    for n in re.findall(r"(?m)^\(([\d٠-٩]+)\)", foot[1] if len(foot) > 1 else ""): body = body.replace(" (%s)" % n, "", 1)
    asl = foot[0].replace(ASL + ":", "").strip(); return body + ("\n______\n" + asl if asl else "")


def H(t): return hashlib.md5(t.encode()).hexdigest()[:10]


def gate(M, src, pages, kept):
    """المتن لا يتغير فيه حرف، وكل حاشية لها موضعها."""
    for i, t in enumerate(pages):
        if i + 1 in kept: continue
        if re.sub(r"\s", "", strip_notes(t)) != re.sub(r"\s", "", src[i]): raise SystemExit("تغيّر متن الصفحة %d" % (i + 1))
        a = NOTES.split(t, 1)
        if len(a) == 2 and (LABEL + ":") in a[1]:
            for n in re.findall(r"(?m)^\(([\d٠-٩]+)\) ", a[1].split(LABEL + ":\n", 1)[1]):
                if "(%s)" % n not in a[0]: raise SystemExit("حاشية بلا موضع: ص %d (%s)" % (i + 1, n))


if __name__ == "__main__":
    sh = [int(x) if x.isdigit() else x for x in sys.argv[2:]] if "--show" in sys.argv[:2] else None
    build("--check" in sys.argv, sh)
