#!/usr/bin/env python3
"""مواضع كل مقطع من القرآن في صفحات كتب المكتبة (رحلة التفسير، ق-٦٥) — بلا نموذج ولا حصة. docs/tafsir-rihla.md
التفاسير (ابن كثير والطبري والقرطبي والسعدي) يُعرف موضعها بمطابقة نصها المقسَّم على الآيات (vols/tafsir وdata/quran/tafsir) على صفحات الكتاب المطبوع،
والبغوي من data/tafidx، والبقية (الإعراب والبلاغة والأحكام، وكتب الإمامين) بلفظ الآية نفسه.
المخرج: data/tafsir/loc/<سورة>.json = {"<من>-<إلى>": {"tafsir": [مرجع…], "lugha": […], "imam": […], "dawah": […]}}
  python3 tools/tafsir-loc.py 1 78 79 … (أو all)"""
import collections, glob, importlib.util, json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); D = os.path.join(ROOT, "data"); OUT = os.path.join(D, "tafsir")
TASH = re.compile(r"[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640\ufeff]"); NR = str.maketrans({"أ": "ا", "إ": "ا", "آ": "ا", "ٱ": "ا", "ى": "ي", "ة": "ه", "ؤ": "و", "ئ": "ي"})
LUGHA = ["irabdarwish", "ahkamquranarabi"]
_s = importlib.util.spec_from_file_location("sm", os.path.join(ROOT, "tools", "sharh-mashayikh.py")); SM = importlib.util.module_from_spec(_s); _s.loader.exec_module(SM)
IMAM = [b for L in SM.IMAMS.values() for b in L]  # قائمة كتب الإمامين المعتمدة في شرح السنة
G = 5
def norm(t): return " ".join(re.sub(r"[^ء-ي]+", " ", TASH.sub("", t or "").translate(NR)).split())
def J(p, d=None):
    try: return json.load(open(p, encoding="utf-8"))
    except Exception: return d
def vols_of(b):
    L = sorted(glob.glob(os.path.join(ROOT, "vols", b + "-v*.json"))) or [p for p in (os.path.join(ROOT, "vols", b + ".json"), os.path.join(D, "books", b + ".json")) if os.path.exists(p)]
    return L or sorted(glob.glob(os.path.join(D, "books", b + "-v*.json")))
def grams(t, k=G): w = t.split(); return [" ".join(w[i:i + k]) for i in range(len(w) - k + 1)]
Q = {s["n"]: s["ayat"] for s in J(os.path.join(D, "quran", "quran.json"))["suras"]}
META = J(os.path.join(D, "quran", "meta.json"))["s"]
BAS = norm("بسم الله الرحمن الرحيم")
def ayah(s, a):
    t = norm(Q[s][a - 1]); return t[len(BAS):].strip() if a == 1 and s not in (1, 9) and t.startswith(BAS) and len(t) > len(BAS) + 1 else t
def sections(s):
    """المقاطع: أقسام السورة، والقسم الطويل يُجزّأ حتى لا يزيد المقطع على نحو ١٤٠ كلمة أو ١٠ آيات."""
    n = len(Q[s]); S = [(x[0], x[1], x[2]) for x in (J(os.path.join(D, "quran", "sections", "%d.json" % s), {}) or {}).get("sec") or []]
    if s != 1 and sum(len(ayah(s, i).split()) for i in range(1, n + 1)) <= 48: return [(1, n, "")]  # السورة القصيرة مقطع واحد: كلام المفسرين عليها متصل
    if not S or [a for x in S for a in range(x[0], x[1] + 1)] != list(range(1, n + 1)): S = [(1, n, "")]
    out = []
    for a, b, t in S:
        cur, c = a, 0; parts = []
        tot = sum(len(ayah(s, i).split()) for i in range(a, b + 1)); k = max(1, -(-tot // 140), -(-(b - a + 1) // 10)); lim, mx = tot / k, -(-(b - a + 1) // k)
        for i in range(a, b + 1):
            c += len(ayah(s, i).split())
            if i < b and len(parts) < k - 1 and (c >= lim or i - cur + 1 >= mx): parts.append((cur, i)); cur, c = i + 1, 0
        parts.append((cur, b)); out += [(x, y, t) for x, y in parts]
    return out
def groups(k, s):
    """[(من، إلى، النص)] لتفسير بعينه في سورة."""
    if k == "saddi":
        T = J(os.path.join(D, "quran", "tafsir", k, "%d.json" % s), {}) or {}; out = []
        for a in range(1, len(Q[s]) + 1):
            t = T.get(str(a)) or ""
            if out and out[-1][2] == t: out[-1][1] = a
            elif t: out.append([a, a, t])
        return out
    seen, out = set(), []
    for p in sorted({m[0] for m in META[str(s)]}):
        for g in (J(os.path.join(ROOT, "vols", "tafsir", k, "%d.json" % p), {}) or {}).get("g") or []:
            if g[0] == s and (g[1], g[2]) not in seen: seen.add((g[1], g[2])); out.append([g[1], g[2], g[3]])
    return out
class Book:
    def __init__(self, b):
        self.P, self.ix = [], collections.defaultdict(set)
        for f in vols_of(b):
            for i, t in enumerate((J(f, {}) or {}).get("pages") or []):
                if isinstance(t, str) and len(t) > 40: self.P.append((os.path.basename(f)[:-5], i + 1, norm(t)))
        self.g = [set(grams(p[2])) for p in self.P]
        for i, g in enumerate(self.g):
            for x in g: self.ix[x].add(i)
    def find(self, t):
        """صفحات النص المتصلة: أكثر صفحة اتفاقًا، ثم ما جاورها ما دام أكثرها أو أكثر النص فيها."""
        g = set(grams(norm(t)));
        if not g: return []
        c = collections.Counter(i for x in g if len(self.ix.get(x, ())) <= 6 for i in self.ix.get(x, ()))
        if not c: return []
        ok = {i for i, n in c.items() if n >= .25 * max(1, len(self.g[i])) or n >= .4 * len(g)}
        if not ok: return []
        m = max(ok, key=lambda i: c[i]); a = b = m
        while a - 1 in ok: a -= 1
        while b + 1 in ok: b += 1
        for e in (a - 1, b + 1):  # طرفا النص في صفحة أكثرها لغيره
            if c.get(e, 0) >= 8: a, b = min(a, e), max(b, e)
        return ["%s:%d" % self.P[i][:2] for i in range(a, b + 1)]
def main():
    ss = list(range(1, 115)) if "all" in sys.argv else [int(x) for x in sys.argv[1:] if x.isdigit()]
    idx = {s: J(os.path.join(D, "tafidx", "%d.json" % s), {}) for s in ss}
    SEC = {s: sections(s) for s in ss}; R = {s: {"%d-%d" % (a, b): {"t": t, "tafsir": {}, "lugha": [], "imam": [], "dawah": []} for a, b, t in SEC[s]} for s in ss}
    for k, b in (("ibnkathir",) * 2, ("tabari",) * 2, ("qurtubi",) * 2, ("saddi", "saadi")):
        B = Book(b); miss = 0
        for s in ss:
            GR = [(a, z, B.find(t)) for a, z, t in groups(k, s)]
            for a, z, _ in SEC[s]:
                L = list(dict.fromkeys(r for x, y, rs in GR if x <= z and y >= a for r in rs)); miss += not L; R[s]["%d-%d" % (a, z)]["tafsir"][b] = L
        print(b, "بلا موضع:", miss, "من", sum(map(len, SEC.values())), flush=True)
    for s in ss:
        for a, z, _ in SEC[s]:
            L = [x for i in range(a, z + 1) for x in idx[s].get(str(i), []) if x[0].startswith("baghawi")]
            if L: v, p, q = L[0][0], L[0][1], L[-1][1] if L[-1][0] == L[0][0] else L[0][1]; R[s]["%d-%d" % (a, z)]["tafsir"]["baghawitafsir"] = ["%s:%d" % (v, i) for i in range(p, min(q, p + 5) + 1)]
    # بلفظ الآية: عبارات من أربع كلمات لا ترد إلا في هذا المقطع من القرآن
    qg = collections.defaultdict(set)
    for s in Q:
        w = [(x, i) for i in range(1, len(Q[s]) + 1) for x in ayah(s, i).split()]
        for i in range(len(w) - 3): qg[" ".join(x[0] for x in w[i:i + 4])].add((s, w[i][1]))
    want = {}
    for s in ss:
        for a, z, _ in SEC[s]:
            for x, L in qg.items():
                if len(L) == 1:
                    (s1, i), = L
                    if s1 == s and a <= i <= z: want[x] = (s, "%d-%d" % (a, z))
    H = collections.defaultdict(list)
    def scan(kind, files):
        for f in files:
            v = os.path.basename(f)[:-5]
            for i, t in enumerate((J(f, {}) or {}).get("pages") or []):
                if not isinstance(t, str) or len(t) < 200: continue
                nt = norm(t); c = collections.Counter(want[x] for x in set(grams(nt, 4)) if x in want)
                for key, n in c.items(): H[(kind, key)].append((n, len(nt), "%s:%d" % (v, i + 1)))
    scan("lugha", [f for b in LUGHA for f in vols_of(b)])
    scan("imam", [f for b in IMAM for f in vols_of(b)])
    for (kind, (s, k)), L in H.items(): 
        L.sort(key=lambda x: (-min(x[0], 12), -x[1])); out, bk = [], collections.Counter()
        for n, _, r in L:
            b = r.split("-v")[0].split(":")[0]
            if kind == "lugha" or bk[b] < 3: out.append(r); bk[b] += 1
            if len(out) >= (8 if kind == "lugha" else 14): break
        R[s][k][kind] = out
    for s in ss:
        qc = J(os.path.join(D, "qcite", "%d.json" % s), {}) or {}
        for a, z, _ in SEC[s]: R[s]["%d-%d" % (a, z)]["dawah"] = [["%s:%d" % (x[0], x[1]), i] for i in range(a, z + 1) for x in (qc.get(str(i)) or [])][:40]
        os.makedirs(os.path.join(OUT, "loc"), exist_ok=True); json.dump(R[s], open(os.path.join(OUT, "loc", "%d.json" % s), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("مقاطع:", sum(map(len, SEC.values())), "• الإمامان لا شيء:", sum(not x["imam"] for s in ss for x in R[s].values()))
if __name__ == "__main__": main()
