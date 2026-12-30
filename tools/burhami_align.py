"""مطابقة كلمات صلب التفريغ بنص النووي (vols/nawawimuslim) وصحيح مسلم (data/books/muslim.json): سلسلة متزايدة من المراسي ثم مطابقة ما بينها."""
import bisect, difflib, re
from collections import defaultdict

MK = re.compile("[\u0610-\u061a\u064b-\u065f\u0670\u0640]")
SYM = {"ﷺ": "صلي الله عليه وسلم"}


def norm(t):
    """كلمات مطبَّعة من مقطع واحد (قد يكون فيه أكثر من كلمة كالرمز ﷺ)."""
    for a, b in SYM.items(): t = t.replace(a, " " + b + " ")
    t = re.sub(r"(?<![ء-ي])و[(\[«{\"]+(?=[ء-ي])", "و", MK.sub("", t)); t = re.sub("[أإآٱ]", "ا", t).replace("ى", "ي").replace("ة", "ه").replace("ؤ", "و").replace("ئ", "ي").replace("ء", "")
    L = re.findall("[ا-ي]+", t)
    return ["بن" if w == "ابن" else "وبن" if w == "وابن" else w for w in L]


def lis(pairs):
    T, I, prev = [], [], [-1] * len(pairs)
    for k, (_, b) in enumerate(pairs):
        j = bisect.bisect_left(T, b)
        if j == len(T): T.append(b); I.append(k)
        else: T[j] = b; I[j] = k
        prev[k] = I[j - 1] if j else -1
    out = []; k = I[-1] if I else -1
    while k >= 0: out.append(pairs[k]); k = prev[k]
    return out[::-1]


def align(A, B, a0=0, a1=None, b0=0, b1=None, n=5, out=None):
    """خريطة {موضع في A: موضع في B} متزايدة."""
    if out is None: out = {}
    if a1 is None: a1 = len(A)
    if b1 is None: b1 = len(B)
    while a0 < a1 and b0 < b1 and A[a0] == B[b0] and n < 5: out[a0] = b0; a0 += 1; b0 += 1
    while a0 < a1 and b0 < b1 and A[a1 - 1] == B[b1 - 1] and n < 5: a1 -= 1; b1 -= 1; out[a1] = b1
    la, lb = a1 - a0, b1 - b0
    if la <= 0 or lb <= 0: return out
    if la * lb <= 60000 and n < 5:
        for i, j, k in difflib.SequenceMatcher(None, A[a0:a1], B[b0:b1], autojunk=False).get_matching_blocks():
            for q in range(k): out[a0 + i + q] = b0 + j + q
        return out
    ca, cb = defaultdict(list), defaultdict(list)
    for i in range(a0, a1 - n + 1): ca[tuple(A[i:i + n])].append(i)
    for j in range(b0, b1 - n + 1): cb[tuple(B[j:j + n])].append(j)
    P = sorted((x[0], cb[g][0]) for g, x in ca.items() if len(x) == 1 and len(cb.get(g, ())) == 1)
    P = lis(P)
    if not P: return align(A, B, a0, a1, b0, b1, n - 1, out) if n > 1 else out
    pa, pb = a0, b0
    for i, j in P + [(a1, b1)]:
        if i > pa and j > pb: align(A, B, pa, i, pb, j, min(n, 4), out) if n > 2 else None
        if i < a1:
            for q in range(n):
                if i + q >= pa and j + q >= pb: out[i + q] = j + q
            pa, pb = max(pa, i + n), max(pb, j + n)
    return out
