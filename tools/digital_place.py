#!/usr/bin/env python3
"""توزيع نص رقمي محفوظ على صفحات مصورتنا (يستدعيه tools/digital-match.py عند DM_FILE مع DM_PLACE=1).

الفكرة: صلب الكتاب الرقمي سلسلة كلمات واحدة، وصفحاتنا المحوَّلة (ولو كانت رديئة) سلسلة أخرى. تُرسى السلسلتان على
ثلاثيات كلمات لا تتكرر، ثم تُحاذى الكلمات بين كل مرساتين بشبه الحروف، فيُعرف أول كل صفحة وآخرها من مطبوعنا.
والحواشي تتبع مواضع أرقامها في الصلب، ويُعاد ترقيمها لكل صفحة، وما امتد منها إلى الصفحة التالية يُقسم.
لا نموذج ولا شبكة، ولا يغيّر كتابًا: الناتج نص مقترح في ملف مستقل."""
import bisect, difflib, functools, json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIAC = re.compile("[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]")
MARK = re.compile(r"\((\d{1,3})\)")
NOTE = re.compile(r"^\s*\((\d{1,3})\)\s*")


def key(w):
    """الكلمة بحروفها وحدها: بلا حركات ولا ترقيم، مع توحيد الألف والياء والتاء المربوطة."""
    w = DIAC.sub("", w)
    w = re.sub("[أإآٱ]", "ا", w).replace("ى", "ي").replace("ة", "ه").replace("ؤ", "و").replace("ئ", "ي")
    return re.sub("[^\u0621-\u064a]", "", w)


@functools.lru_cache(200000)
def sim(a, b):
    if a == b: return 1.0
    if not a or not b or abs(len(a) - len(b)) > max(len(a), len(b)) / 2: return 0.0
    # حد أعلى سريع من الحروف المشتركة يسقط أكثر الأزواج، ولا يغيّر النتيجة
    if 2 * sum(min(a.count(c), b.count(c)) for c in set(a)) < 0.6 * (len(a) + len(b)): return 0.0
    r = difflib.SequenceMatcher(None, a, b, autojunk=False).ratio()
    return r if r >= 0.6 else 0.0


def split_notes(text):
    """(الصلب، [[رقم، نص]…، والتتمة بلا رقم رقمها None])."""
    m = re.search(r"^\s*_{4,}\s*$", text, re.M)
    if not m: return text, []
    out = []
    for l in text[m.end():].strip().split("\n"):
        if not l.strip(): continue
        k = NOTE.match(l)
        if k: out.append([int(k.group(1)), l[k.end():].strip()])
        elif out: out[-1][1] += "\n" + l.strip()
        else: out.append([None, l.strip()])
    return text[:m.start()].rstrip(), out


def digital_stream(dig):
    """كلمات الصلب بالترتيب: {w الكلمة، k حروفها، nl عدد الأسطر الجديدة قبلها، h بادئة العنوان، m أرقام حواشيها، d صفحتها الرقمية}."""
    toks, notes = [], {}
    for d, p in enumerate(dig):
        body, ns = split_notes(p["text"])
        for n, t in ns:
            if n is None and d and notes.get(d - 1): notes[d - 1][-1][1] += "\n" + t  # تتمة حاشية الصفحة السابقة
            else: notes.setdefault(d, []).append([n, t])
        for li, line in enumerate(body.split("\n")):
            if not line.strip(): continue
            h = re.match(r"\s*(#{1,3} |@@ |:: |%% )", line)
            if h: line = line[h.end():]
            for wi, w in enumerate(line.split()):
                # أول سطر في الصفحة الرقمية قد يكون وصلًا لفقرة سابقتها: يُحكم عليه بعلامة آخر الجملة
                nl = 0 if wi else 1
                if not wi and not h and li == 0 and toks and not re.search(r"[.:؟!»}﴾\]]$", MARK.sub("", toks[-1]["w"])): nl = 0
                toks.append({"w": w, "k": key(w), "nl": nl, "h": h.group(1) if h and not wi else "", "d": d,
                             "m": [int(x) for x in MARK.findall(w)]})
    return toks, notes


def anchors(a, b, n=3):
    """أزواج مواضع لثلاثيات تظهر مرة واحدة في كل سلسلة، مرتبةً تصاعديًّا في الجهتين (أطول سلسلة متزايدة)."""
    def uniq(s):
        d = {}
        for i in range(len(s) - n + 1):
            g = tuple(s[i:i + n])
            if sum(map(len, g)) >= 8: d[g] = -1 if g in d else i
        return {g: i for g, i in d.items() if i >= 0}
    A, B = uniq(a), uniq(b)
    pts = sorted((A[g], B[g]) for g in A.keys() & B.keys())
    tails, idx, prev = [], [], []
    for i, (_, y) in enumerate(pts):
        j = bisect.bisect_left(tails, y)
        prev.append(idx[j - 1] if j else -1)
        if j == len(tails): tails.append(y); idx.append(i)
        else: tails[j] = y; idx[j] = i
    out, i = [], idx[-1] if idx else -1
    while i >= 0: out.append(pts[i]); i = prev[i]
    out.reverse()
    # المرساة المنفردة البعيدة عن جارتيها (عبارة من حاشية أو فهرس وافقت الصلب) تُسقط
    keep = []
    for i, p in enumerate(out):
        near = [q for q in out[max(0, i - 4):i + 5] if q is not p and abs((q[1] - q[0]) - (p[1] - p[0])) <= 60]
        if len(near) >= 2: keep.append(p)
    return keep


def nw(a, b):
    """محاذاة سلسلتين قصيرتين بشبه الحروف: أزواج (موضع في a، موضع في b)."""
    n, m = len(a), len(b)
    if not n or not m: return []
    if n * m > 400000:  # مقطع طويل بلا مرساة: مطابقة تامة فقط
        return [(x.a + i, x.b + i) for x in difflib.SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks() for i in range(x.size)]
    S = [[0.0] * (m + 1) for _ in range(n + 1)]
    for i in range(1, n + 1):
        r, p, x = S[i], S[i - 1], a[i - 1]
        for j in range(1, m + 1):
            s = sim(x, b[j - 1]); s = p[j - 1] + s * (1 if len(x) > 2 else 0.5) if s else -1
            r[j] = max(s, p[j], r[j - 1])
    out, i, j = [], n, m
    while i and j:
        s = sim(a[i - 1], b[j - 1])
        if s and abs(S[i][j] - (S[i - 1][j - 1] + s * (1 if len(a[i - 1]) > 2 else 0.5))) < 1e-9: out.append((i - 1, j - 1)); i -= 1; j -= 1
        elif S[i - 1][j] >= S[i][j - 1]: i -= 1
        else: j -= 1
    return out[::-1]


def align(ours, keys):
    """ours: [[كلمات الصفحة]]. يعيد (أزواج المحاذاة، رقم صفحة كل كلمة من كلماتنا، كلماتنا)."""
    flat, pg = [], []
    for i, p in enumerate(ours): flat += p; pg += [i] * len(p)
    pts = anchors(flat, keys); pairs, x0, y0 = [], 0, 0
    for x, y in pts + [(len(flat), len(keys))]:
        if x < x0 or y < y0: continue
        pairs += [(x0 + i, y0 + j) for i, j in nw(flat[x0:x], keys[y0:y])]
        x0, y0 = x, y
    return pairs, pg, flat


def bounds(pairs, pg, flat, keys, np):
    """أول كلمة رقمية لكل صفحة من صفحاتنا (cut[i]..cut[i+1])، ومقدار الشك في كل حد (كلمات لم تُحسم)."""
    by = {}
    for x, y in pairs: by.setdefault(pg[x], []).append((x, y))
    # الصفحة لا يُعتد بها حتى يكون فيها ثلاث كلمات متتالية تقريبًا، فلا تجرّ كلمةٌ شاردة حدًّا
    rng = {}
    for i, l in by.items():
        good = [k for k in range(len(l)) if sum(1 for q in l[max(0, k - 3):k + 4] if abs((q[1] - q[0]) - (l[k][1] - l[k][0])) <= 3) >= min(4, max(2, len(l)))]
        if good: rng[i] = (l[good[0]], l[good[-1]])
    cut, doubt, last = [None] * (np + 1), [0] * (np + 1), None
    first_x = {}
    for x, p in enumerate(pg): first_x.setdefault(p, x)
    for i in range(np):
        if i not in rng: continue
        (xa, ya), _ = rng[i]
        if last is None: cut[i] = 0 if ya < 30 else ya
        else:
            lo = rng[last][1][1] + 1; hi = max(ya, lo); xe = rng[last][1][0] + 1; g = keys[lo:hi]
            # ما بين آخر كلمة مطابقة في صفحة وأول مطابقة في التي تليها: يُختار الفاصل الذي يوافق طرفي الصفحتين أكثر
            tail, head = flat[xe:xe + len(g) + 6], flat[max(first_x[i], xa - len(g) - 6):xa]
            best, bk = -1, 0
            if len(g) <= 80:
                for k in range(len(g) + 1):
                    s = sum(1 for _ in nw(g[:k], tail[:k + 4])) + sum(1 for _ in nw(g[k:], head[-(len(g) - k + 4):] if len(g) - k else []))
                    s += 0.3 * (k == len(g)) if not head else 0
                    if s > best: best, bk = s, k
            else: bk = len(g)
            cut[i] = lo + bk; doubt[i] = max(0, len(g) - int(best))
        last = i
    end = len(keys); nxt = end
    for i in range(np, -1, -1):  # الصفحة بلا مطابقة (فارغة أو صورة) تأخذ مدى فارغًا
        if cut[i] is None: cut[i] = nxt
        nxt = cut[i]
    if last is not None: cut[last + 1:] = [end] * (np - last)
    return cut, doubt, rng


def verse_fix(text, Q):
    """الآيات بين ﴿ ﴾ أو { } تُكتب من نص المصحف عندنا إن طابقت حروفها؛ وما لم يطابق يُسجَّل للمراجعة."""
    W, K, P = Q; bad = []; n = [0]
    def one(m):
        toks = [t for t in m.group(1).split() if key(t)]; ks = [key(t) for t in toks]
        if not ks: return m.group(0)
        n[0] += 1
        for p in P.get(ks[0], ()):
            if K[p:p + len(ks)] == ks: return "﴿" + " ".join(W[p:p + len(ks)]) + "﴾"
        bad.append(re.sub(r"\s+", " ", m.group(1)).strip()); return "﴿" + m.group(1).strip() + "﴾"
    return re.sub(r"[{﴿]([^{}﴿﴾]+)[}﴾]", one, text), n[0], bad


def quran():
    q = json.load(open(os.path.join(ROOT, "data", "quran", "quran-tash.json"), encoding="utf-8")); W, P = [], {}
    for s in q["suras"]:
        for a in s["ayat"]: W += [w for w in a.replace("\ufeff", "").split() if key(w)]
        W.append("")
    K = [key(w) for w in W]
    for i, k in enumerate(K): P.setdefault(k, []).append(i)
    return W, K, P


def place(pages, dig):
    """pages: نصوص صفحاتنا. dig: [{text, page, vol}]. يعيد قائمة لكل صفحة: text المقترح، ودرجة موافقته لنصنا، والشك في حدّيه."""
    ours = [[k for k in map(key, (p or "").split()) if k] for p in pages]
    toks, notes = digital_stream(dig); ix = [i for i, t in enumerate(toks) if t["k"]]
    keys = [toks[i]["k"] for i in ix]
    pairs, pg, flat = align(ours, keys); cut, doubt, rng = bounds(pairs, pg, flat, keys, len(pages))
    Q = quran(); at = lambda c: ix[c] if c < len(ix) else len(toks); used, carry, out = set(), [], []
    for i in range(len(pages)):
        seg = toks[at(cut[i]):at(cut[i + 1])]; body, fn = "", carry; carry = []; n = 0
        for t in seg:
            w = t["w"]
            def ren(m, d=t["d"]):
                nonlocal n
                k = int(m.group(1)); hit = next((j for j, x in enumerate(notes.get(d, [])) if x[0] == k and (d, j) not in used), None)
                if hit is None: return m.group(0)
                used.add((d, hit)); n += 1; fn.append([n, notes[d][hit][1]]); return "(%d)" % n
            w = MARK.sub(ren, w)
            body += ("\n" + t["h"] if t["nl"] and body else t["h"] if not body else " ") + w
        # آخر حاشية قد تمتد إلى الصفحة التالية في مطبوعنا
        if fn and i + 1 < len(pages) and len(fn[-1][1].split()) >= 25:
            ws = fn[-1][1].split(" "); kw = [key(w) for w in ws]
            here, there = nw(kw, ours[i][-len(kw) - 60:]), nw(kw, ours[i + 1][-len(kw) - 60:])
            H, T = {a for a, _ in here}, {a for a, _ in there}
            sc = lambda c: sum(1 for a in H if a < c) + sum(1 for a in T if a >= c)
            c = max(range(len(ws) + 1), key=lambda c: (sc(c), c))
            if 5 <= c <= len(ws) - 5 and sc(c) >= sc(len(ws)) + 0.15 * len(ws):
                carry = [[None, " ".join(ws[c:])]]; fn[-1][1] = " ".join(ws[:c])
        text = body + ("\n____\n" + "\n".join(("(%d) %s" % (k, t) if k else t) for k, t in fn) if fn else "")
        text, nv, bad = verse_fix(text, Q)
        a, b = ours[i], [k for k in map(key, text.split()) if k]
        hit = sum(1 for x, y in nw(a, b)) if a and b else 0
        out.append({"p": i + 1, "text": text, "n": len(b), "ours": len(a), "hit": round(hit / len(b), 3) if b else None,
                    "doubt": doubt[i], "dp": sorted({dig[t["d"]].get("page") for t in seg if dig[t["d"]].get("page")}) if seg else [],
                    "verses": nv, **({"badv": bad} if bad else {})})
    lost = [(dig[d].get("page"), x[0], x[1][:80]) for d, l in notes.items() for j, x in enumerate(l) if (d, j) not in used]
    return out, lost, {"digital_words": len(keys), "aligned": len(pairs), "ours_words": len(flat)}
