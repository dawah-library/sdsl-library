#!/usr/bin/env python3
"""المجلد الأول من «شرح صحيح مسلم: تعليقات الشيخ ياسر برهامي»: كتاب الإيمان (burhamimuslim-v01، ق-٨٢ وق-٨٩).

أصله النسخة النصية في الموقع (minhajmuslim-v01 ص ١٥٩–٥٩٣)، وهي محوَّلة من صورة: صلبها شرح النووي وحده بلا أحاديث مسلم، فضاع موضع ما علّقه الشيخ على
الحديث نفسه؛ وفي حواشيها المشوه والمختلق من التحويل. فيُبنى المجلد هكذا:
- شرح النووي كاملًا من نسخة المكتبة، وقبل كل موضع حديثُ مسلم بإسناده من نسختها («%% »)، بأبوابه.
- التعليق الذي رقمه في الصلب يوضع على كلمته. وما ضاع رقمه يوضع على ما يوافقه من الحديث أو الشرح، مع حفظ ترتيب الأصل.
- أسانيد مسلم التي كُتبت في الحاشية تُحذف منها (فهي الآن في الصلب)، والمشوه والمشكوك فيه يُحجز ولا يُنسب إلى الشيخ.
القرارات الفردية (تصحيح، حجز، موضع) في data/sharh/iman-notes.json: {"الصفحة/الرقم": {"s": "ok|hold|drop", "t": نص مصحح, "fix": ["خطأ>صواب"], "a": عبارة الموضع, "src": الدرس الذي شهد له, "why": السبب}}
    python3 tools/burhami_iman.py [--check] [--list]     # --list: ما حُجز وما وُضع بالتقريب
    python3 tools/burhami_iman.py --verify               # يقابل كل تعليق بتسجيلات الدروس (data/transcribe/listen) ويطبع شاهد كل مشكوك فيه
"""
import collections, glob, json, math, os, re, sys
import burhami_sharh as Z
from burhami_align import align, norm
CFG = {"id": "burhamimuslim-v01", "vol": 1, "name": "كتاب الإيمان", "scan": None, "nw": [(1, "كتاب الايمان"), (3, "كتاب الطهارة")], "ms": ["كتاب الايمان", "كتاب الطهارة"]}
SRC, P0, P1 = "data/books/minhajmuslim-v01.json", 159, 593
DEC = "data/sharh/iman-notes.json"
MAX, NMAX = 2600, 4200
D = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")
SYM = {"♫": "رحمه الله", "\uf072": "ﷺ", "\uf049": "عز وجل", "\uf261": "عز وجل", "\uf079": "رضي الله عنهم", "¶": "رضي الله عنهما", "▲": "رضي الله عنها", "﵇": "عليه السلام", "﵀": "رحمه الله", "﵏": "رحمهم الله", "﷿": "عز وجل", "ﷻ": "عز وجل", "❁": "*"}
CUT = re.compile(r"(?<=\s)(?<!وأما )(?<!فأما )(?=(?:وأما |فأما )?(?:قال مسلم رحمه الله|قوله \(|قوله ﷺ|قوله صلى الله|وقوله \(|وقوله ﷺ|قولها \(|\[[0-9]+\]))")


def split(t): m = re.split(r"(?m)^\s*_{4,}\s*$", t, maxsplit=1); return m[0], m[1] if len(m) > 1 else ""


def notes(n):
    """[(الرقم، النص)] من حاشية الصفحة."""
    M = [m for m in re.finditer(r"(?m)^\s*\(?\s*([\d٠-٩]{1,2})\s*[)\-]\s*", n)]
    return [(int(m[1].translate(D)), n[m.end():(M[i + 1].start() if i + 1 < len(M) else len(n))].strip()) for i, m in enumerate(M)]


TAG = re.compile(r"^\[(?:المحقق|الشارح|المصنف|المؤلف|الشرح|تعليق)\]\s*:\s*")
TYPO = {"الإنقيادي": "الانقيادي", "فييمكن": "فيمكن", "وييحبط": "ويحبط", "فيبّن": "فبيَّن", "ضغيفاً": "ضعيفاً", "وظعفه": "وضعفه", "بمتقفق": "بمتفق", "فَالالدَّعْوَةُ": "فَالدَّعْوَةُ", "فَالالتَّأْوِيلُ": "فَالتَّأْوِيلُ", "سوااه": "سواه",
        "أو لناها": "أوَّلناها", "كتعير المخلوق": "كتغير المخلوق", "بفاعة النبي": "بشفاعة النبي", "كان سبوقًا": "كان مسبوقًا", "فوالاؤه": "فولاؤه", "العبدات": "العبادات", "مندوح": "ممدوح", "بِالْيَقْضَة": "بِالْيَقَظَة", "ليُعبدوه": "ليعبدوه",
        "لإنما كان أصوبهم": "وإنما كان أصوبهم", "يَسْتَ دِلَّ": "يَسْتَدِلَّ", "ليس بمتنع": "ليس بممتنع", "فَيَحْتَاعُ": "فَيَحْتَاجُ", "الإهاء": "الإسراء", "العباق": "البراق", "اشتقاقه من العبق": "اشتقاقه من البرق", "هذه أحد الوضوك": "هذه أحد الوجوه", "يَمْتَنِعُهُ": "يَمْتَنِعُ", "لاَ تَدُرْنَنَ": "لاَ تَنْضُبُ",
        "بشارة لأخروية": "بشارة أخروية", "لأنكر عليهم العلماء ذلك": "وأنكر عليهم العلماء ذلك", "ولأن لا ننابذهم": "وأن لا ننابذهم"}


def clean(x):
    for a, b in TYPO.items(): x = x.replace(a, b)
    for a, b in SYM.items(): x = x.replace(a, " %s " % b if a != "❁" else b)
    x = re.split(r"\s\d\( ?\)|\*?\((?:تنبيه: النص الأصلي|لا توجد حواشي)", TAG.sub("", x))[0]  # «1( ) …» بعد كلام الشيخ ذيل مختلق من التحويل
    x = re.sub(r"_{4,}|\[ص: ?[-٠-٩\d]*\]", " ", x); x = re.sub(r"(رضي الله عنه)(?!(?:ما|م|ا|ن)(?![ء-ي]))(?=[ء-ي])", r"\1 ", x); x = re.sub(r"(عز وجل|رحمه الله)(?=[ء-ي])", r"\1 ", x)
    x = re.sub(r"^(أن|لأن)(?= (?:ال|أن |لا |ليس|هل |في |هو |هي |من |بعد |بمعنا|إضافة|صار|ما |إذا ))|^أى(?= )", "أي", x)  # «أي» أول الحاشية قُرئت «أن»
    x = re.sub(r"^لهذ(?=ا |ه )", "وهذ", x); x = re.sub(r"[ \t]+", " ", x); return re.sub(r" +([،؛:.؟»)])", r"\1", x).strip()


def kind(x):
    return "isnad" if re.match(r"(?:ح )?و?(?:حدثن|أخبرن)", Z.BP.MK.sub("", TAG.sub("", x))) else ""


HEAD = {"باب الدليل على أن": r"من رضي بالله ربا وبالإسلام دينا \[34\] \(وبمحمد[^()]*\)", "باب الدليل": r"على أن من مات لا يشرك بالله شيئا دخل الجنة \(وان مات مشركا دخل النار\)?",
        "باب الدليل على صحة إسلام من حضره الموت (ما لم يشرع فى النزع وهو الغرغرة ونسخ جواز الاستغفار للمشركين والدليل على أن": r"من مات على الشرك[^()]*\)",
        "باب بيان معنى": r"\[65\] قول النبي صلى الله عليه وسلم[^()]*\([^()]*\)"}


def stream(paras):
    """قطع الكتاب: [النوع، النص] حيث h عنوان، m حديث، n شرح. وكلمات شرح النووي بمواضعها (القطعة، آخر الكلمة)."""
    ML = Z.muslim(CFG); NL = Z.unhead(Z.nawawi(CFG), paras, [set(norm(l["t"])) for l in ML if l["h"]])[0:]
    S = []
    for l in NL:
        t = l["t"].strip()
        if l["h"]:
            if S and S[-1][0] == "h" and norm(t)[:1] not in (["باب"], ["كتاب"], ["فصل"]): S[-1][1] += " " + t  # عنوان على سطرين
            else: S.append(["h", t, None])
            continue
        for k, x in enumerate(CUT.split(t)):
            # عنوان انقطع قوسه: «(باب كذا | وكذا) (وكذا) ثم الشرح»
            if S and S[-1][0] == "h":
                h = S[-1][1]; m = re.match(r"[^()]{1,260}\)", x) if h.count("(") > h.count(")") else re.match(r"\((?:و|ونفي|الا|من)[^()]{3,200}\)", x) if h.endswith(")") else None
                while m: S[-1][1] += " " + m[0]; x = x[m.end():].strip(); m = re.match(r"\((?:و|الا)[^()]{3,200}\)", x)
            if k == 0 and S and S[-1][0] == "n" and not re.match(r"\[\d", x): S[-1][1] += " " + x
            elif x.strip(): S.append(["n", x.strip(), None])
    S = [x for x in S if x[1].strip()]
    for a, b in zip(S, S[1:]):  # عنوان قطعه صف الأصل: يُرد إليه تمامه، ويُرد إلى الشرح ما ليس منه
        if a[0] != "h" or b[0] != "n": continue
        m = re.search(r" (فيه (?:حديث|بعث)|قال مسلم)$", a[1])
        if m: a[1] = a[1][:m.start()]; b[1] = m[1] + " " + b[1]
        if b[1].endswith("رضي بالله ربا وبالإسلام دينا"): c = S[[id(x) for x in S].index(id(b)) + 1]; b[1] += " " + c[1]; c[1] = ""
        m = re.match(HEAD.get(a[1].strip("() "), "(?!)"), b[1])
        if m: a[1] += " " + re.sub(r"\[\d+\] |[()]", "", m[0]); b[1] = ((re.search(r"\[\d+\]", m[0]) or [""])[0] + " " + b[1][m.end():].strip()).strip()
    S = [x for x in S if x[1].strip() and not re.fullmatch(r"\[\d+\]", x[1].strip())]
    # أبواب مسلم على أبواب النووي، بترتيبهما
    bab = []
    for l in ML[1:]:
        if l["h"]: bab.append([l["t"].strip("[]. "), []]); continue
        m = re.match(r"[٠-٩]+ - \(([٠-٩]+)\)", l["t"])
        if re.fullmatch(r"[٠-٩]+ -|\(\^?[٠-٩]+\)\.?", l["t"].strip()): continue
        if not bab: bab.append(["", []])
        if m or not bab[-1][1]: bab[-1][1].append([m and int(m[1].translate(D)), []])
        bab[-1][1][-1][1].append(l["t"])
    H = [i for i, x in enumerate(S) if x[0] == "h"]; stop = {"باب", "بيان", "من", "في", "علي", "ان", "و", "الله", "ما", "الايمان"}
    sim = lambda a, b: len(a & b) / max(1, min(len(a), len(b)))
    A = [set(norm(S[i][1])) - stop for i in H]; B = [set(norm(b[0])) - stop for b in bab]
    T = [[(0, None)] * (len(B) + 1) for _ in range(len(A) + 1)]
    for i in range(1, len(A) + 1):
        for j in range(1, len(B) + 1):
            s = sim(A[i - 1], B[j - 1]); T[i][j] = max((T[i - 1][j][0], 0), (T[i][j - 1][0], 1), (T[i - 1][j - 1][0] + (s if s >= .5 else -1), 2))
    i, j, at = len(A), len(B), {}
    while i and j:
        o = T[i][j][1]
        if o == 2: at[j - 1] = H[i - 1]; i -= 1; j -= 1
        elif o == 1: j -= 1
        else: i -= 1
    at.setdefault(0, next(i for i in H if norm(S[i][1])[0] == "باب"))
    mark = collections.defaultdict(list)
    for i, x in enumerate(S):
        for m in re.finditer(r"\[(\d+)\]", x[1]): mark[int(m[1])].append(i)
    put = collections.defaultdict(list); pos = 1; lone = []
    for j, (t, its) in enumerate(bab):
        nx = next((at[q] for q in range(j + 1, len(bab)) if q in at), len(S)); new = j not in at
        if not new: pos = at[j] + 1; S[at[j]][2] = t  # عنوان مسلم بتشكيله في موضع عنوان النووي
        for q, (k, L) in enumerate(its):
            c = [i for i in mark.get(k, []) if pos <= i < nx]
            if c and (q or new or c[0] > pos): pos = c[0]
            if new and not q: put[pos].append(("h", t)); lone.append(t)
            put[pos] += [("m", x) for x in L]
    E, back = [], {}
    for i, x in enumerate(S + [["", "", None]]):
        for h, t in put.get(i, []): E.append([h, t])
        if x[1]: back[len(E)] = 1; E.append([x[0], x[2] or x[1].strip("() "), x[1]])
    return E, lone


class Flow:
    """كلمات الكتاب كله بمواضعها."""
    def __init__(s, E):
        s.w, s.at, s.n, s.nat = [], [], [], []
        for e, x in enumerate(E):
            t = x[2] if len(x) > 2 and x[0] == "h" else x[1]
            for m in re.finditer(r"\S+", x[1]):
                for w in norm(m[0]): s.w.append(w); s.at.append((e, m.end()))
            if len(x) > 2:  # كلمات النووي وحدها، والعنوان بلفظه
                for m in re.finditer(r"\S+", t):
                    for w in norm(m[0]): s.n.append(w); s.nat.append((e, m.end() if t is x[1] else len(x[1])))


def build():
    pg = Z.load(SRC)["pages"]; dec = Z.load(DEC) if os.path.exists(os.path.join(Z.ROOT, DEC)) else {}; V = vocab()
    bad0 = {(x["p"], int(z)) for f in ("fn-hide", "fn-quality") for x in Z.load("data/shp/nawawimuslim/%s.json" % f)["items"] if x["b"] == "minhajmuslim-v01" and not x.get("shown") for z in re.findall(r"\d+", str(x["n"]))}
    body, own, refs, N = [], [], [], {}
    paras = [{"f": "", "w": l.split()} for i in range(P0, P1 + 1) for l in split(pg[i - 1])[0].split("\n") if not l.startswith("#")]
    for i in range(P0, P1 + 1):
        b, n = split(pg[i - 1]); N[i] = notes(n)
        for q, x in enumerate(re.split(r"\(\s*([\d٠-٩]{1,2})\s*\)", b)):
            if q % 2: refs.append((i, int(x.translate(D)), len(body)))
            else:
                for w in norm(x): body.append(w); own.append(i)
    E, lone = stream(paras); F = Flow(E); mp = align(body, F.n)
    idx = {a: k for k, a in enumerate(F.at)}; ks = sorted(mp); import bisect
    def where(j):  # موضع كلمة الأصل في الكتاب الجديد
        q = bisect.bisect_right(ks, j) - 1; return F.nat[mp[ks[max(q, 0)]]]
    F.first = {}
    for j, i in enumerate(own): F.first.setdefault(i, where(j))  # أول كل صفحة من النسخة القديمة في الجديد: لتحويل روابطها
    flow = lambda p: bisect.bisect_left(F.at, p)
    start = {}
    for j, i in enumerate(own): start.setdefault(i, flow(where(j)))
    st = collections.Counter(); out = []; held = []; approx = []; R = {(i, k): where(j - 1) for i, k, j in refs}
    df = collections.Counter(F.w); IX = collections.defaultdict(list)
    for q, w in enumerate(F.w): IX[w].append(q)
    for i in range(P0, P1 + 1):
        L = []; seen = set()
        for k, x in N[i]:
            d = dec.get("%d/%d" % (i, k), {}); t = clean(d.get("t") or x); s = d.get("s")
            if d.get("cut"):  # ذيل ليس من كلام الشيخ
                if d["cut"] not in t: sys.exit("لا موضع للقطع: %d/%d" % (i, k))
                t = t.split(d["cut"])[0].strip()
            for f in d.get("fix", []):
                a, b = f.split(">")
                if a not in t: sys.exit("تصحيح لا موضع له: %d/%d %s" % (i, k, a))
                t = t.replace(a, b)
            if not s and (i, k) in bad0: s, d = "hold", {"why": "مشوه أو مختلق من التحويل (مراجعة ٥ ديسمبر)"}
            if not s:
                v = norm(t); bad = [w for w in v if len(w) > 1 and w not in V]
                s = "drop" if kind(x) else "hold" if not v or len(bad) >= 3 and len(bad) > .1 * len(v) else "ok"
                if s == "hold": d = {"why": "مشوه من التحويل"}
            if (i, k) in seen: s, d = "hold", {"why": "رقم مكرر"}
            seen.add((i, k)); st[s] += 1
            if s == "ok": L.append({"id": "%d/%d" % (i, k), "k": k, "t": t, "at": None if d.get("a") else R.get((i, k)), "a": d.get("a"), "src": d.get("src")})
            elif s == "hold": held.append({"id": "%d/%d" % (i, k), "why": d.get("why", ""), "t": x})
        # ما ضاع رقمه: أوفق موضع له من الحديث أو الشرح، بترتيب الأصل
        z = min(len(F.w), start.get(i + 1, len(F.w)) + 900); a0 = max(0, start.get(i, 0) - 500); U = [x for x in L if not x["at"] and not x["src"]]; run = []
        for x in L:  # موضعه من التسجيل: العبارة التي كان الشيخ يقرؤها حين علق
            if not x["src"]: continue
            g = norm(x["a"]); mid = start.get(i, 0); H = [q for q in IX.get(g[0], []) if F.w[q:q + len(g)] == g and abs(q - mid) < 7500]
            if not H: sys.exit("عبارة الموضع لم توجد: %s %s" % (x["id"], x["a"]))
            x["at"] = F.at[min(H, key=lambda q: abs(q - mid)) + len(g) - 1]
        for x in U:
            if x["a"]:
                g = norm(x["a"]); H = [q for q in IX.get(g[0], []) if F.w[q:q + len(g)] == g and a0 - 2500 <= q < z + 2500]
                if not H: sys.exit("عبارة الموضع لم توجد: %s %s" % (x["id"], x["a"]))
                mid = start.get(i, 0); c = [(50, min(H, key=lambda q: abs(q - mid)) + len(g) - 1)]
            else: c = cand(F, IX, df, x["t"], a0, z)
            run.append(c)
        best = chain(run, start.get(i, 0))
        for x, (sc, q) in zip(U, best):
            if not x["a"] and sc < 3.5: held.append({"id": x["id"], "why": "ضاع رقمه ولم يثبت موضعه", "t": x["t"]}); L.remove(x); st["ok"] -= 1; st["hold"] += 1; continue
            x["at"] = F.at[q]
            if not x["a"]: approx.append((round(sc, 1), x["id"], " ".join(F.w[max(0, q - 9):q + 1]), x["t"][:110]))
        out += L
    for x in out: x["f"] = flow(x["at"])
    out.sort(key=lambda x: (x["f"], int(x["id"].split("/")[0]), x["k"]))
    return E, F, out, held, approx, st, lone, len(body), len(mp)


QUO = re.compile(r"[«(\[{﴿\"“]([^»)\]}﴾\"”]{5,160})[»)\]}﴾\"”]")
SAL = set(norm("قوله قال النبي رسول صلى الله عليه وسلم رضي عنه عن ان"))
def cand(F, IX, df, t, a, z):
    """مواضع محتملة: العبارة المقتبسة بلفظها أولًا، ثم أكثف الكلام موافقة لأول التعليق."""
    C = collections.defaultdict(float)
    for g in QUO.findall(t[:600])[:4] + ([t[:90]] if re.match(r"و?قوله", t) else []):
        g = [w for w in norm(g)][:14]
        for o in range(max(1, len(g) - 2)):
            g3 = g[o:o + 3]
            if len(g3) < 2 or set(g3) <= SAL: continue
            for q in IX.get(g3[0], ()):
                if a <= q < z and F.w[q:q + len(g3)] == g3: C[q + len(g3) - 1] += 9 / (1 + sum(1 for y in IX[g3[0]] if a <= y < z and F.w[y:y + len(g3)] == g3))
    ws = {w for w in norm(t)[:45] if len(w) > 3}; hit = sorted((q, math.log(len(F.w) / df[w])) for w in ws for q in IX.get(w, ()) if a <= q < z)
    for n, (q, _) in enumerate(hit):
        S = {}; m = n
        while m >= 0 and q - hit[m][0] <= 18: S[F.w[hit[m][0]]] = hit[m][1]; m -= 1
        C[q] += sum(sorted(S.values(), reverse=True)[:6]) / 6
    return sorted(((v, q) for q, v in C.items()), reverse=True)[:25] or [(0, a)]


def chain(run, s0):
    """أوفق اختيار لا ينقض ترتيب الأصل."""
    prev = [(0, s0 - 10 ** 6, None)]
    for c in run:
        cur = []
        for v, q in c:
            p = max(((x[0] + v - (0 if x[1] <= q else 6), n) for n, x in enumerate(prev)), default=(v, 0)); cur.append((p[0], q, (p[1], v)))
        run_ = cur; cur = [x + (prev,) for x in run_]; prev = cur
    if not run: return []
    x = max(prev, key=lambda y: y[0]); o = []
    while len(x) == 4: o.append((x[2][1], x[1])); x = x[3][x[2][0]]
    return o[::-1]


_V = None
def vocab():
    """كلمات كتب المكتبة السليمة، ليُعرف المشوه."""
    global _V
    if _V is None:
        _V = set()
        for f in sorted(glob.glob(os.path.join(Z.ROOT, "vols/nawawimuslim-v*.json")) + glob.glob(os.path.join(Z.ROOT, "vols/burhamimuslim-v*.json")) + glob.glob(os.path.join(Z.ROOT, "vols/fathbari*.json"))[:13]):
            if f.endswith("v01.json") and "burhami" in f: continue
            for t in json.load(open(f, encoding="utf-8"))["pages"]: _V.update(norm(t))
    return _V


PM = re.compile("\x02\\d*\x02?")  # علامة أول صفحة من النسخة القديمة، لا تُعد من النص
def render(E, F, out):
    at = collections.defaultdict(list)
    for n, x in enumerate(out): at[x["at"][0]].append((x["at"][1], "\x01%d\x01" % n))
    for i, (e, o) in F.first.items(): at[e].append((o, "\x02%d\x02" % i))
    F.pages = {}
    L = []
    for e, x in enumerate(E):
        t, o, k = x[1], "", 0
        for p, n in sorted(at.get(e, []), key=lambda y: y[0]): o += t[k:p] + n; k = p
        o += t[k:]; o = re.sub(r"\[(\d+)\]", lambda m: m[0].translate(Z.AR), o) if x[0] == "n" else o
        L.append(("# " if x[0] == "h" and "كتاب" not in t[:5] else "%% " if x[0] == "m" else "", o.strip(), x[0]))
    pages, cur, nb, nn = [], [], 0, 0
    def close():
        nonlocal cur, nb, nn
        if cur: pages.append(cur)
        cur, nb, nn = [], 0, 0
    for z, (pre, t, k) in enumerate(L):
        if z == 0: cur.append("# " + CFG["name"]); continue
        if k == "h" and nb > MAX * .55: close()
        parts = [pre + t]
        while len(PM.sub("", parts[-1])) > MAX * 1.15:  # القطعة الطويلة تُقطع عند وقف أو مسافة
            s = PM.sub("", parts[-1]); c = max((m.end() for m in re.finditer(r"والله أعلم |[.؛] ", s[:MAX])), default=0); c = c if c > MAX * .5 else s.rfind(" ", 0, MAX) + 1
            s = parts[-1]; q = 0
            while len(PM.sub("", s[:q])) < c or s[:q].count("\x02") % 2: q += 1
            c = q; parts[-1:] = [s[:c].strip(), (pre if k == "m" else "") + s[c:].strip()]
        for p in parts:
            ln = len(re.sub("([\x01\x02])\\d+\\1", "", p)); ns = sum(len(out[int(n)]["t"]) for n in re.findall("\x01(\\d+)\x01", p))
            if nb and (nb + ln > MAX or nn + ns > NMAX) and not (len(cur) == 1 and cur[0].startswith("#")): close()
            cur.append(p); nb += ln; nn += ns
    close(); res, toc = [], []
    for i, L in enumerate(pages):
        for l in L: F.pages.update((int(x), i + 1) for x in re.findall("\x02(\\d+)\x02", l))
        L = [re.sub("\x02\\d+\x02", "", l) for l in L]; num = []
        for l in L:
            if l.startswith("# "): toc.append({"t": re.sub("\x01\\d+\x01", "", l[2:]).strip(), "p": i + 1, "l": 1 if not toc else 2})
        def rep(m): num.append(int(m[1])); return " (%s)" % str(len(num)).translate(Z.AR)
        t = re.sub("\x01(\\d+)\x01", rep, "\n".join(L)); t = re.sub(r"(\([٠-٩]+\))(?=[ء-ي(])", r"\1 ", t)
        foot = []; ext = []
        for q, n in enumerate(num):
            x = re.sub(r"\s*\n\s*", "\n", out[n]["t"]); m = list(re.finditer(r"\(\*+\)", x))
            if len(m) > 1 and len(m) % 2 == 0:  # «العَلَم(*) … (*) ترجمته»: النصف الثاني تراجم المفرغين
                m = m[len(m) // 2:]; ext += ["* " + Z.note(x[y.end():z].replace("\n", " ").strip(" -")) for y, z in zip(m, [y.start() for y in m[1:]] + [len(x)])]; x = x[:m[0].start()].strip()
            out[n]["p"] = i + 1; foot.append("(%s) %s" % (str(q + 1).translate(Z.AR), "\n".join(Z.note(y) for y in x.split("\n") if y.strip())))
        res.append(t + ("\n______\n" + "\n".join(foot + ext) if foot else ""))
    return res, toc


def check(E, F, out, res):
    """لا تسقط كلمة من المتنين، ولا تعليق، ولا يختل ترقيم."""
    err = []; got = collections.Counter(w for t in res for w in norm(re.split(r"\n_{4,}\n", t)[0])); need = collections.Counter(F.w) + collections.Counter(norm(CFG["name"]))
    need -= collections.Counter(norm(E[0][1]))
    if got != need: err.append("كلمات المتن: ناقص %s، زائد %s" % (dict((need - got).most_common(5)), dict((got - need).most_common(5))))
    n = sum(len(re.findall(r"(?m)^\([٠-٩]+\) ", re.split(r"\n_{4,}\n", t)[1])) for t in res if "\n______\n" in t)
    if n < len(out) or sum("p" in x for x in out) != len(out): err.append("التعليقات %d من %d" % (n, len(out)))
    return err


def verify(E, F, out, held):
    """شاهد كل تعليق من التسجيل: نصيب كلماته النادرة التي قيلت متقاربة في الدروس التي تغطي صفحته، ومعه أعلى نصيب له في دروس بعيدة (ما يقع مصادفة)."""
    import sharh_gaps as SG
    res, _ = render(E, F, out); first = {}; c = 1
    for i in range(P0, P1 + 1): c = max(c, F.pages.get(i, c)); first[i] = c
    R = SG.Ref(SG.vols("burhamimuslim")); T = {}
    for f in sorted(glob.glob(os.path.join(Z.ROOT, "data/sharh-gaps/as1cbf3f0/*.json"))):
        g = json.load(open(f, encoding="utf-8")); no = g["no"]
        if int(no) > 44 or not g["range"]: continue
        W, at = [], []
        for a, b, t in json.load(open(os.path.join(Z.ROOT, "data/transcribe/listen/as1cbf3f0/%s.json" % no), encoding="utf-8"))["s"]:
            for w in SG.roots(norm(t)): W.append(w); at.append(a)
        lo, hi = [(y[1] if y[0] == CFG["id"] else 1 if y[0].endswith("v00") else 999) for y in g["range"]]; T[no] = (lo, hi, W, at)
    def best(ws, W):
        v = SG.near(ws, W, R); return v
    o = []
    for x in [dict(y, s="ok") for y in out] + [dict(y, s="hold") for y in held]:
        p = first[int(x["id"].split("/")[0])]; ws = SG.roots(norm(clean(x["t"])))
        L = [n for n, t in T.items() if t[0] - 3 <= p <= t[1] + 3]; far = [n for n, t in T.items() if t[1] + 25 < p or t[0] - 25 > p]
        v = max([(best(ws, T[n][2]), n) for n in L] or [(0, "")]); z = max([best(ws, T[n][2]) for n in far[::4]] or [0])
        k = 0
        if v[1] and ws:  # وقت الموضع: أكثف نافذة
            W, at = T[v[1]][2:]; S = set(ws); sp = max(25, int(1.5 * len(S))); c = collections.Counter(q // sp for q, w in enumerate(W) if w in S); k = at[c.most_common(1)[0][0] * sp] if c else 0
        o.append({"s": x["s"], "id": x["id"], "v": round(v[0], 2), "z": round(z, 2), "no": v[1], "t0": k, "n": len(set(ws)), "why": x.get("why", ""), "t": x["t"]})
    return o


def save(res, toc, n, first):
    """ملف المجلد، وسجله: في الفهرس إن كان فيه، وإلا ففي سجلات الانتظار (يُدخلها sharh_std.py register مخفيةً)."""
    f = os.path.join(Z.ROOT, "vols", CFG["id"] + ".json"); json.dump({"id": CFG["id"], "toc": toc, "pages": res}, open(f, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    at, c = [], 1
    for i in range(P0, P1 + 1): c = max(c, first.get(i, c)); at.append(c)
    json.dump({"note": "صفحة المجلد الجديد لكل صفحة من النسخة القديمة (minhajmuslim-v01 وp1f08a935) بدءًا من %d؛ يقرؤها tools/burhami_switch.py" % P0, "from": P0, "at": at}, open(os.path.join(Z.ROOT, "data/sharh/iman-pages.json"), "w", encoding="utf-8"), ensure_ascii=False)
    cp, pp = (os.path.join(Z.ROOT, "data", x) for x in ("catalog.json", "sharh-std-pending.json"))
    cat = json.load(open(cp, encoding="utf-8")); P = json.load(open(pp, encoding="utf-8")); new = {"n": len(res), "size": os.path.getsize(f), "fnCount": n}
    old = next((b for b in cat["books"] if b["id"] == CFG["id"]), None); wait = next((b for b in P if b["id"] == CFG["id"]), None)
    if not wait and old: wait = {"id": CFG["id"], "sync": 1}; P.append(wait)  # الفهرس يُحدَّث بعد الدمج: sharh_std.py register
    if not wait:
        m = next(b for b in cat["books"] + P if b["id"] == "burhamimuslim-v03")
        wait = {k: v for k, v in m.items() if k not in ("scan", "imgN")}; P.append(wait)
        wait.update(id=CFG["id"], title="شرح صحيح مسلم: " + CFG["name"], vol=1, added=__import__("datetime").date.today().isoformat(), hidden=True, hw="rev",
                    source="تعليقات الشيخ ياسر برهامي في دروسه على كتاب الإيمان من «المنهاج شرح صحيح مسلم بن الحجاج» للإمام النووي، من النسخة النصية للتفريغ؛ وشرح النووي كاملًا وأحاديث صحيح مسلم من نسختي المكتبة")
    wait.update(new); json.dump(P, open(pp, "w", encoding="utf-8"), ensure_ascii=False, indent=0)


if __name__ == "__main__":
    E, F, out, held, approx, st, lone, nb, nm = build()
    if "--verify" in sys.argv:
        for r in sorted(verify(E, F, out, held), key=lambda r: (r["s"], r["v"])): print("%(s)s %(id)s شاهد %(v).2f بعيد %(z).2f كلمات %(n)d الدرس %(no)s ث %(t0)d | " % r + r["why"][:25] + " | " + r["t"][:170].replace("\n", " "))
        sys.exit()
    res, toc = render(E, F, out); err = check(E, F, out, res)
    print("صفحات %d، عناوين %d، تعليقات %d %s، بالتقريب %d، محجوز %d، مطابقة الأصل %d من %d، أبواب زائدة على النووي %d، أطول صفحة %d" % (len(res), len(toc), len(out), dict(st), len(approx), len(held), nm, nb, len(lone), max(map(len, res))))
    for e in err: print("خطأ:", e)
    if "--list" in sys.argv:
        for a in sorted(approx): print("تقريب", a)
        for h in held: print("محجوز", h["id"], h["why"], h["t"][:120].replace("\n", " "))
    for p in [int(x) for x in sys.argv[1:] if x.isdigit()]: print("=====", p); print(res[p - 1])
    if err: sys.exit(1)
    if "--check" not in sys.argv:
        save(res, toc, len(out), F.pages); json.dump({"note": "تعليقات في النسخة النصية القديمة لكتاب الإيمان لم تدخل المجلد: مشوهة من التحويل، أو ضاع رقمها ولم يُعرف موضعها، أو لم يثبت أنها من كلام الشيخ. تُراجع على التسجيل (tools/burhami_iman.py --verify).", "items": held},
                  open(os.path.join(Z.ROOT, "data/sharh/iman-held.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        import sharh_gaps; sharh_gaps.apply("as1cbf3f0", False)  # ما أُكمل من التسجيل لا يضيع بإعادة البناء
