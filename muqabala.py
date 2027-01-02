"""مقابلة التفريغ بالمدارج: يميز ما قرأه الشيخ من الكتاب، ويستبدل به نص المطبوع، ويعلّم ما يُشك فيه من الشرح.
الاستعمال: python3 muqabala.py <المادة> <الرقم>   والناتج out/<المادة>/<الرقم>.muqabala.txt"""
import difflib, json, os, sys
from sama2 import N, Ref
def words(item, no):
    """كلمات التفريغ بأوقاتها، مع علامة شك لما خالف فيه سماع آخر أو ضعفت درجته"""
    d = json.load(open("out/%s/%03d.json" % (item, no), encoding="utf-8")); W = []
    for r in d["rows"]:
        for t, x, lp in r["seg"]:
            for w in x.split(): W.append([t, w, lp < -0.45])
        # السماع الأول إن وُجد هو الأصل
        if r.get("first"):
            k = [i for i, w in enumerate(W) if w[0] >= r["at"]]; A = r["first"].split(); B = W[k[0]:] if k else []
            out = []
            for op, i, j, a, b in difflib.SequenceMatcher(None, [N(x) for x in A], [N(x[1]) for x in B], autojunk=False).get_opcodes():
                t = B[min(a, len(B) - 1)][0] if B else r["at"]
                out += [[B[a + q][0] if op == "equal" else t, x, op != "equal"] for q, x in enumerate(A[i:j])]
            W = W[:k[0]] + out if k else W + out
    for e in ("nemo",):  # qwen استُبعد: أخطاؤه في هذا الصوت أكثر من السماع الأصلي
        p = "out/%s/%03d.%s.json" % (item, no, e)
        if not os.path.exists(p): continue
        V = [w for r in json.load(open(p, encoding="utf-8"))["rows"] for w in r["t"].split()]
        ok = set()
        for m in difflib.SequenceMatcher(None, [N(w[1]) for w in W], [N(x) for x in V], autojunk=False).get_matching_blocks(): ok |= set(range(m.a, m.a + m.size))
        for i, w in enumerate(W): w.append(i in ok)
    for w in W:
        v = w[3:]; w[2] = (sum(v) == 0) if v else w[2]; del w[3:]
    return d["title"], W
def align(W, R):
    """يعيد مقاطع: (م، نص المطبوع، وقت) أو (ش، كلمات)"""
    T = [(i, w, N(w)) for i, (_, t) in enumerate(R.L) for w in t.split() if N(w)]
    import collections
    ix = collections.defaultdict(list)
    for p in range(len(T) - 2): ix[(T[p][2], T[p + 1][2], T[p + 2][2])].append(p)
    w = [N(x[1]) for x in W]; i = 0; out = []
    # موضع الدرس من الكتاب: تصويت الثلاثيات النادرة في نافذة حول الكلمة
    V = [(i, ix[k][0]) for i in range(len(w) - 2) for k in [tuple(w[i:i + 3])] if len(ix.get(k, ())) == 1]
    def centre(i):
        c = collections.Counter(p // 300 for a, p in V if abs(a - i) < 350)
        if not c: return None
        b = max(c, key=lambda q: c[q] + c[q - 1] + c[q + 1]); return b * 300 + 150 if c[b] + c[b - 1] + c[b + 1] >= 8 else None
    C = {}
    while i < len(w):
        c = ix.get(tuple(w[i:i + 3]), []) if i + 3 <= len(w) else []
        q = C.setdefault(i // 50, centre(i // 50 * 50 + 25)); c = [p for p in c if q is not None and abs(p - q) < 750]
        best = None
        for p in c[:12]:
            a, b, miss, last, hit = i, p, 0, (i, p), 0
            while a < len(w) and b < len(T):
                if w[a] == T[b][2] or difflib.SequenceMatcher(None, w[a], T[b][2]).ratio() >= .72: a += 1; b += 1; hit += 1; last = (a, b); miss = 0; continue
                j = next(((x, y) for s in range(1, 5) for x in range(s + 1) for y in [s - x] if a + x + 1 < len(w) and b + y + 1 < len(T) and w[a + x] == T[b + y][2] and w[a + x + 1] == T[b + y + 1][2]), None)
                if not j or miss > 2: break
                a += j[0]; b += j[1]; miss += 1
            if hit >= 6 and (best is None or hit > best[0]): best = (hit, last, p)
        if best:
            (a, b), p = best[1], best[2]; out.append(("م", " ".join(x[1] for x in T[p:b]), W[i][0], R.L[T[p][0]][0], (p, b))); i = a
        else:
            if out and out[-1][0] == "ش": out[-1][1].append(W[i])
            else: out.append(("ش", [W[i]], W[i][0]))
            i += 1
    return out
if __name__ == "__main__":
    item, no = sys.argv[1], int(sys.argv[2]); title, W = words(item, no); S = align(W, Ref()); hh = lambda t: "%02d:%02d" % (t // 60, t % 60); mx = -1; L = ["# " + title]
    for s in S:
        if s[0] == "م": rep = s[4][1] <= mx; mx = max(mx, s[4][1]); L.append("\n[%s] %s «%s» (المدارج %s)" % (hh(s[2]), "إعادة:" if rep else "قال ابن القيم:", s[1], s[3]))
        else:
            t = ""; q = []
            for _, w, d in s[1] + [[0, "", False]]:
                if d: q.append(w); continue
                if q: t += "⟦" + " ".join(q) + "⟧ "; q = []
                t += w + " "
            L.append("\n[%s] %s" % (hh(s[2]), t.strip()))
    open("out/%s/%03d.muqabala.txt" % (item, no), "w", encoding="utf-8").write("\n".join(L) + "\n")
    print(no, "مقروء:", sum(len(s[1].split()) for s in S if s[0] == "م"), "شرح:", sum(len(s[1]) for s in S if s[0] == "ش"), "مشكوك:", sum(x[2] for s in S if s[0] == "ش" for x in s[1]))
