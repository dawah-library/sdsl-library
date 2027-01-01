#!/usr/bin/env python3
"""استخراج نص تفريغات شرح الشيخ ياسر برهامي على «المنهاج» من ملفات PDF نفسها (ocr-inbox/sharh-muslim)، بلا نموذج ولا حصة.

الملفات من Word وحروفها رقمية، لكن جدول ترميزها (ToUnicode) معطوب في أكثرها. فيُعرف كل حرف ببصمة شكله في الخط المضمَّن
(tools/burhami-glyphs.json)، ويُنسب كل تشكيل إلى حرفه بترتيبه في الملف.
المخرج parse(): لكل صفحة فقرات الصلب (بأرقام الحواشي في مواضعها) وتعليقات الشيخ تحت الخط الفاصل.
الاستعمال: python3 tools/burhami_pdf.py "كتاب الزكاة" [رقم صفحة]     (يحتاج: pip install pdfminer.six fonttools)
"""
import hashlib, io, json, logging, os, pickle, re, sys, tempfile
from collections import Counter, defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "ocr-inbox", "sharh-muslim")
CACHE = os.environ.get("BURHAMI_CACHE") or os.path.join(tempfile.gettempdir(), "burhami-raw")
GM = json.load(open(os.path.join(ROOT, "tools", "burhami-glyphs.json"), encoding="utf-8"))
MARK = re.compile("^[\u064b-\u0652\u0670]+$")
MK = re.compile("[\u064b-\u0652\u0670]")
SUP = set("()0123456789")
NUM = re.compile(r"[0-9]+(?:[/.,:][0-9]+)*")


def raw(name):
    """حروف كل صفحة: (الخط، بصمة الشكل أو النص، x0، x1، سطر الأساس، الحجم)؛ يُحفظ في ذاكرة مؤقتة لأن قراءته بطيئة."""
    c = os.path.join(CACHE, name + ".pkl")
    if os.path.exists(c): return pickle.load(open(c, "rb"))[0]
    from fontTools.ttLib import TTFont
    from pdfminer.high_level import extract_pages
    from pdfminer.layout import LTChar, LTContainer
    from pdfminer.pdffont import PDFCIDFont
    from pdfminer.pdftypes import resolve1
    logging.disable(50); orig = PDFCIDFont.to_unichr

    def uni(self, cid):
        if not hasattr(self, "_mm"):
            self._mm = {}; ff = resolve1(self.descriptor.get("FontFile2")); self._t = None
            if ff: self._t = TTFont(io.BytesIO(ff.get_data()), lazy=True); self._o = self._t.getGlyphOrder()
        if cid not in self._mm:
            try: r = "u:" + orig(self, cid)
            except Exception: r = "u:□"
            if self._t is not None and cid < len(self._o):
                gl = self._t["glyf"]; co, e, _ = gl[self._o[cid]].getCoordinates(gl)
                if len(co): r = "g:" + hashlib.md5((str(list(co)) + str(list(e))).encode()).hexdigest()[:12]
            self._mm[cid] = r
        return self._mm[cid]

    def chars(o):
        if isinstance(o, LTChar): yield o
        elif isinstance(o, LTContainer):
            for x in o: yield from chars(x)
    PDFCIDFont.to_unichr = uni
    try:
        P = []
        for pg in extract_pages(os.path.join(SRC, name + ".pdf"), laparams=None):
            P.append([(x.fontname.split("+")[-1], x._text if x._text[:2] in ("g:", "u:") else "u:" + x._text, round(x.x0, 1), round(x.x1, 1), round(x.matrix[5], 1), round(x.size, 1)) for x in chars(pg)])
    finally: PDFCIDFont.to_unichr = orig
    os.makedirs(CACHE, exist_ok=True); pickle.dump((P,), open(c, "wb"))
    return P


def rows(pg):
    """صفوف الصفحة من أعلى: (y، [[النص بلا تشكيل، x0، x1، y، الخط، الحجم، النص بتشكيله]…]) مرتبة من اليمين."""
    T = []
    for c in pg:
        f, t, x0, x1, y, s = c[:6]
        u = t[2:] if t[0] == "u" else GM.get(f, {}).get(t[2:], "\ue000")
        T.append([u, x0, x1, y, f, s, bool(MARK.match(u))])
    issup = lambda c: c[5] <= 14.6 and c[0] in SUP
    w = defaultdict(float)
    for c in T:
        if not c[6] and not issup(c): w[c[3]] += 1 if c[0].strip() else 0.01
    R = []
    for y in sorted(w, key=lambda y: -w[y]):
        if not any(abs(r - y) <= 8 for r in R): R.append(y)
    if not R: return []
    near = lambda y: min(R, key=lambda r: abs(r - y))
    B = defaultdict(list); at = defaultdict(list); n = len(T)
    for i, c in enumerate(T):
        if not c[6]: B[near(c[3] - (3 if issup(c) else 0))].append(i)
    rid = {i: y for y, L in B.items() for i in L}
    nx = [None] * n; k = None
    for i in range(n - 1, -1, -1):
        nx[i] = k
        if not T[i][6]: k = i
    for i, c in enumerate(T):
        if not c[6]: continue
        j = nx[i]; ok = False  # علامات الحرف تسبقه مباشرة في الملف
        if j is not None:
            b = T[j]; ok = b[1] - 3 <= c[1] <= b[2] + 3 and abs(rid[j] - c[3]) <= 14 and any("ء" <= x <= "ي" for x in b[0])
        if not ok:
            L = [q for q in B[near(c[3])] if any("ء" <= x <= "ي" for x in T[q][0])]
            if not L: continue
            p = i - 1  # آخر المقطع: الحرف الذي عن يمين الحرف السابق في الملف
            while p >= 0 and T[p][6]: p -= 1
            if p >= 0 and p in rid and abs(T[p][2] - c[1]) <= 6:
                j = min(L, key=lambda q: abs(T[q][1] - T[p][2]) if q != p else 99)
                if abs(T[j][1] - T[p][2]) <= 3: at[j].append((c[1], c[0])); continue
            j = min(L, key=lambda q: 0 if T[q][1] <= c[1] <= T[q][2] else min(abs(T[q][1] - c[1]), abs(T[q][2] - c[1])))
        at[j].append((c[1], c[0]))
    out = []
    for y in sorted(B, reverse=True):
        cs = []
        for i in sorted(B[y], key=lambda i: -(T[i][1] + T[i][2]) / 2):
            c = T[i]; cs.append(c[:6] + [dress(c, at.get(i))])
        # فراغ متوهَّم داخل الكلمة: لا فرجة بين الحرفين اللذين حوله
        keep = []
        ov = sorted(a[1] - b[2] for a, b in zip(cs, cs[1:]) if a[0].strip() and b[0].strip()) or [0]
        ov = ov[len(ov) // 2]  # تداخل الحرفين المتجاورين في هذا السطر
        for k, c in enumerate(cs):
            if not c[0].strip() and 0 < k < len(cs) - 1 and cs[k - 1][0].strip() and cs[k + 1][0].strip() and cs[k - 1][1] - cs[k + 1][2] < ov + (c[2] - c[1] + ov) * 0.4: continue
            keep.append(c)
        out.append((y, keep))
    return out


def dress(c, ms):
    u = c[0]
    if not ms: return u
    L = [k for k, x in enumerate(u) if "ء" <= x <= "ي"]
    if len(L) > 1 and u[L[-1]] in "اى" : L = L[:-1]  # الألف في «ما» و«لا» لا تُشكَّل
    g = []
    for x, m in sorted(ms, key=lambda z: -z[0]):
        if g and abs(g[-1][0] - x) < 3.2 and ("ّ" in g[-1][1]) != ("ّ" in m) and len(g[-1][1]) == 1: g[-1][1] += m
        else: g.append([x, m])
    put = defaultdict(str)
    if len(g) >= len(L):
        for k, (x, m) in enumerate(g): put[L[min(k, len(L) - 1)]] += m
    else:
        w = (c[2] - c[1]) or 1; lo = 0
        for q, (x, m) in enumerate(g):
            k = max(lo, min(len(L) - (len(g) - q), int((c[2] - x) / w * len(L)))); put[L[k]] = m; lo = k + 1
    return "".join(x + put.get(k, "") for k, x in enumerate(u))


def tidy(s):
    s = NUM.sub(lambda m: m[0][::-1], s).replace("ـ", "")
    s = re.sub("([\u064b-\u0650\u0652])ّ", r"ّ\1", s)
    s = re.sub(r"[ \xa0\t]+", " ", s)
    s = re.sub(r" +([،؛:.؟!»)\]])", r"\1", s); s = re.sub(r"([«(\[]) +", r"\1", s)
    s = re.sub(r"([)»\]،؛:.؟!])(?=[ء-ي])", r"\1 ", s)
    return s.strip()


def undup(a, b):
    """خلل في إخراج بعض الملفات: آخر كلمة في السطر تُكتب ثانية أول السطر التالي."""
    x, y = a.split()[-1:], b.split()[:1]
    if x and x == y and len(MK.sub("", x[0])) > 3 and MK.sub("", x[0]) not in ("دكا", "صفا"): DUP.append(x[0]); return a.rstrip()[:-len(x[0])]
    return a


DUP = []


def isep(cs):
    return len(cs) > 20 and not any(c[0].strip() for c in cs)


def bare(cs):
    """سطر حاشية أوله رقم مرفوع بعده قوس واحد: «١) …»."""
    v = [c for c in cs if c[0].strip()]; j = 0
    while j < len(v) and v[j][0].isdigit() and v[j][5] <= v[-1][5] * 0.75: j += 1
    return 0 < j < len(v) and v[j][0] == ")"


def parse(name):
    """[{b: فقرات الصلب [{f: الخط، w: [كلمة…]، r: {موضع الكلمة: [أرقام]}}]، n: [[الرقم أو None للتتمة، [فقرات]]…]}…]"""
    P = raw(name); out = []; last = max([i for i, pg in enumerate(P) if sum(bare(cs) for y, cs in rows(pg))] or [-1])
    body = []
    for pi, pg in enumerate(P):
        R = rows(pg); sep = False; b = []; nt = []; para = None; npara = True
        xs = [min(c[1] for c in cs if c[0].strip()) for y, cs in R if any(c[0].strip() for c in cs) and 62 < y < 735]
        left = sorted(xs)[len(xs) // 4] if xs else 0
        for y, cs in R:
            if isep(cs) and y > 62 and not cs[0][4].startswith("DTP"): sep = True; continue  # فراغات خط الترويسة ليست فاصلًا
            vis = [c for c in cs if c[0].strip()]
            if not vis or y < 62: continue
            t = "".join(c[0] for c in vis)
            if y > 700 and ("شرحالنووي" in t or "صحيحمسلمشرح" in t or all(c[4].startswith(("DTP", "Times")) for c in vis)): continue
            size = Counter(c[5] for c in vis).most_common(1)[0][0]; font = Counter(c[4] for c in vis if c[0] not in SUP).most_common(1)
            font = font[0][0] if font else ""
            short = min(c[1] for c in vis) > left + 18
            if not sep:
                # أرقام الحواشي: قوسان صغيران بينهما رقم
                s = ""; k = 0
                while k < len(cs):
                    if cs[k][0] == "(" and cs[k][5] <= 14.6 and size >= 15:
                        j = k + 1; d = ""
                        while j < len(cs) and (cs[j][0].isdigit() or not cs[j][0].strip()): d += cs[j][0].strip(); j += 1
                        if d and j < len(cs) and cs[j][0] == ")": s += " \x01%s\x01 " % d[::-1]; k = j + 1; continue
                    if cs[k][0].isdigit() and pi <= last and not s.rstrip().endswith(("(", "[", "/")) and (s.strip() or not re.match(r"\d+\s*[.ـ–-]", "".join(c[0] for c in cs[k:]))):  # رقم بلا قوسين (أول كتاب الصلاة)
                        d = ""
                        while k < len(cs) and cs[k][0].isdigit(): d += cs[k][0]; k += 1
                        s += " \x01%s\x01 " % d[::-1]; continue
                    s += cs[k][6]; k += 1
                if para is None: para = {"f": font, "s": ""}; b.append(para)
                elif para["f"] != font and len(vis) > 6: para = {"f": font, "s": ""}; b.append(para)
                para["s"] += " " + s
                if short: para = None
            else:
                m = None
                if vis[0][0] == "(":
                    j = 1; d = ""
                    while j < len(vis) and vis[j][0].isdigit(): d += vis[j][0]; j += 1
                    if d and j < len(vis) and vis[j][0] == ")" and (vis[0][5] <= size - 1.5 or j + 1 == len(vis)): m = int(d[::-1])
                if bare(cs):
                    j = 0; d = ""
                    while vis[j][0].isdigit(): d += vis[j][0]; j += 1
                    m = int(d[::-1])
                if m is not None:
                    q = cs.index(vis[j]); nt.append([m, [""]]); cs = cs[q + 1:]
                elif not nt: nt.append([None, [""]])
                elif npara or vis[0][0] in "-–•": nt[-1][1].append("")
                s = "".join(c[6] for c in cs); nt[-1][1][-1] = undup(nt[-1][1][-1], s) + " " + s; npara = short
        for p in b: finish(p)
        if nt and nt[0][0] is None and not any(k == 1 for k, _ in nt) and any(1 in L for p in b for L in p["r"].values()):  # «(١)» بحجم النص أول الحاشية
            m = re.match(r"\s*\(\s*1\s*\)", nt[0][1][0])
            if m: nt[0] = [1, [nt[0][1][0][m.end():]] + nt[0][1][1:]]
        out.append({"b": [p for p in b if p["w"]], "n": [[k, [x for x in map(tidy, L) if x]] for k, L in nt]})
    reconcile(out)
    return out


def reconcile(D):
    """أرقام كُتبت بحجم النص لا مرفوعة: «(٢)» في الصلب بلا تعليق يقابله إلا هي، أو «(١) …» أول فقرة في الحاشية رقمُها في الصلب بلا تعليق."""
    flat = lambda: ([(pi, x) for pi, g in enumerate(D) for p in g["b"] for w in sorted(p["r"]) for x in p["r"][w]], [(pi, k) for pi, g in enumerate(D) for k, _ in g["n"] if k is not None])
    for _ in range(400):
        R, N = flat(); i = j = 0; done = True
        ok = lambda i, j: i < len(R) and j < len(N) and R[i][1] == N[j][1] and N[j][0] - R[i][0] in (0, 1)
        while i < len(R) or j < len(N):
            if ok(i, j): i += 1; j += 1; continue
            if i < len(R) and split_note(D, *R[i]): done = False; break
            if j < len(N) and lift(D, *N[j]): done = False; break
            if ok(i + 1, j): i += 1
            elif ok(i, j + 1): j += 1
            else: i += 1; j += 1
        if done: return


def split_note(D, pi, x):
    for q in (pi, pi + 1):
        for g in D[q:q + 1]:
            for a, (k, L) in enumerate(g["n"]):
                for b, t in enumerate(L):
                    m = re.match(r"\(\s*%d\s*\)[.\s]*" % x, t)
                    if not m or (k == x and b == 0) or k is not None and k >= x: continue
                    new = [x, [t[m.end():]] + L[b + 1:]]; g["n"][a] = [k, L[:b]]; g["n"].insert(a + 1, new)
                    if k is None and not L[:b]: g["n"].pop(a)
                    return True
    return False


def lift(D, pi, x):
    for q in (pi, pi - 1):
        H = [(p, i) for p in (D[q]["b"] if q >= 0 else []) for i, w in enumerate(p["w"]) if "(%d)" % x in w]
        if len(H) == 1:
            p, i = H[0]; t = p["w"][i].replace("(%d)" % x, "", 1)
            if t: p["w"][i] = t; p["r"].setdefault(i, []).append(x); p["r"][i].sort()
            else:
                R = {}; p["w"].pop(i)
                for k, L in p["r"].items(): R.setdefault(k if k < i else max(k - 1, 0), []).extend(L)
                R.setdefault(max(i - 1, 0), []).append(x); p["r"] = R
            return True
    return False


def finish(p):
    parts = re.split("\x01(\\d+)\x01", p.pop("s")); w = []; r = defaultdict(list)
    for i, x in enumerate(parts):
        if i % 2: r[len(w) - 1].append(int(x))
        else: w += tidy(x).split()
    # علامة ترقيم انفصلت عن كلمتها برقم الحاشية
    W, M = [], {}
    for i, x in enumerate(w):
        if W and re.fullmatch(r"[،؛:.؟!»)\]]+", x): W[-1] += x
        else: W.append(x)
        M[i] = len(W) - 1
    p["w"] = W; p["r"] = {}
    for i, L in sorted(r.items()):
        k = M.get(i, -1)
        if k > 0 and W[k] == W[k - 1] and p["r"].get(k - 1) == L: continue  # الكلمة المكررة ورقمها (انظر undup)
        p["r"].setdefault(k, []).extend(L)


if __name__ == "__main__":
    D = parse(sys.argv[1])
    for i in ([int(sys.argv[2]) - 1] if len(sys.argv) > 2 else range(len(D))):
        for p in D[i]["b"]: print("[%s] %s  %s" % (p["f"][:6], " ".join(p["w"]), p["r"] or ""))
        for k, L in D[i]["n"]: print("   >>", k, " ¶ ".join(L))
