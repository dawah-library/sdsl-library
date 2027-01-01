#!/usr/bin/env python3
"""فحص استدراك ما فات المفرغين (tools/sharh_gaps.py) على درس مركَّب من الشرح نفسه: تُحذف منه تعليقات معلومة، ويُشوَّه السماع، فيجب أن يُعثر عليها في مواضعها ولا يُعد المطبوع نقصًا."""
import json, os, random, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(ROOT, "tools"))
import sharh_gaps as G
def ok(c, m):
    if not c: sys.exit("✗ " + m)
random.seed(7); L = ["burhamimuslim-v02", "burhamimuslim-v07"]; B = [(i, json.load(open(os.path.join(ROOT, "vols", i + ".json"), encoding="utf-8"))["pages"]) for i in L]
VOC = [w for w in " ".join(B[1][1][20:60]).split() if re.search("[ء-ي]{3}", w)]


def noise(t):
    """سماع آلي: كلمة من ثمانٍ خطأ أو ساقطة."""
    o = []
    for w in t.split():
        r = random.random()
        if r < .04: continue
        o.append(random.choice(VOC) if r < .12 else re.sub(r"[ً-ْ]", "", w))
    return " ".join(o)


def lesson(bid, pages, a, z, drop):
    """قراءة الصلب، والتعليقات في مواضعها؛ والمحذوف يُقال في الدرس ولا يبقى في المطبوع."""
    S, t, gone = [], 0, []; out = list(pages); k = 0
    def say(x):
        nonlocal t
        w = noise(x).split()
        for i in range(0, len(w), 12): S.append([t, t + 5, " ".join(w[i:i + 12])]); t += 5
    for p in range(a, z):
        b, n = G.split(pages[p]); M = list(G.NOTE.finditer(n)); N = [n[m.end():(M[i + 1].start() if i + 1 < len(M) else len(n))].strip() for i, m in enumerate(M)]; refs = list(G.REF.finditer(b))
        if len(refs) != len(N): say(b); say(n); continue
        cur, keep_b, keep_n = 0, "", []
        for r, x in zip(refs, N):
            say(b[cur:r.start()]); say(x); k += 1; w = len(G.norm(x))
            if w >= 40 and k % drop == 0 and "* " not in x: gone.append((p + 1, x)); keep_b += b[cur:r.start()]
            else: keep_n.append(x); keep_b += b[cur:r.start()] + " (%s)" % str(len(keep_n)).translate(G.AR)
            cur = r.end()
        say(b[cur:]); out[p] = keep_b + b[cur:] + ("\n______\n" + "\n".join("(%s) %s" % (str(i).translate(G.AR), x) for i, x in enumerate(keep_n, 1)) if keep_n else "")
    return S, out, gone


bid, pg = B[0]; S, cut, gone = lesson(bid, pg, 78, 112, 4)
R = G.Ref([(bid, cut), B[1]]); rng, cv, I = G.gaps(R, S)
ok(rng and rng[0][0] == bid and rng[0][1] <= 81 and rng[1][1] >= 107, "مدى الدرس: %s" % rng)
found, off = 0, 0
for p, x in gone:
    w = set(G.norm(x)); h = [g for g in I if abs(g["p"] - p) <= 2 and len(w & set(G.norm(g["x"]))) >= .25 * len(w)]  # الطويل قد يأتي قطعًا
    if len(w & {y for g in h for y in G.norm(g["x"])}) < .5 * len(w): h = []
    if "-v" in sys.argv and not h: print("فات ص", p, len(w), x[:200])
    found += bool(h); off += bool(h) and abs(h[0]["p"] - p) > 1
extra = [g for g in I if not any(len(set(G.norm(g["x"])) & set(G.norm(x))) >= .5 * len(set(G.norm(g["x"]))) for _, x in gone)]
if "-v" in sys.argv: print(rng, cv, len(I), "المحذوف", len(gone), "عُثر", found, "بعيد", off, "زائد", [g["x"][:150] for g in extra])
ok(len(gone) >= 6 and found >= .85 * len(gone), "عُثر على %d من %d" % (found, len(gone))); ok(off <= .1 * found, "مواضع بعيدة: %d" % off); ok(len(extra) <= 2, "عُدّ المطبوع نقصًا: %d" % len(extra))
# درس كله في المطبوع: لا نقص
S2, _, _ = lesson(bid, pg, 78, 112, 10 ** 6); ok(len(G.gaps(G.Ref([(bid, pg), B[1]]), S2)[2]) <= 1, "نقص في درس كامل")
# وضع الاستدراك: لفظ الصفحة وحواشيها كما هي، والأرقام متتابعة
n = 0
for i, t in enumerate(pg):
    b, _ = G.split(t); k = len(G.norm(b))
    if k < 60: continue
    r = G.insert(t, [(G.place(b, k // 2), "كلام مستدرك [%s ١، الدقيقة ١:٠٠]" % G.MARK)])
    if r is None: continue
    n += 1; b2, n2 = G.split(r); refs = [int(x.translate(G.EN)) for l in b2.split("\n") for x in G.REF.findall(re.sub(r"^%% [٠-٩]+ - \([٠-٩]+\)", "%%", l))]
    ok(G.norm(b2) == G.norm(b), "تغير الصلب ص %d" % (i + 1)); ok(refs == list(range(1, len(refs) + 1)), "ترقيم ص %d: %s" % (i + 1, refs))
    ok(sorted(G.norm(n2)) == sorted(G.norm(G.split(t)[1]) + G.norm("كلام مستدرك [%s ١، الدقيقة ١:٠٠]" % G.MARK)), "تغيرت الحواشي ص %d" % (i + 1))
ok(n > .9 * sum(1 for t in pg if len(G.norm(G.split(t)[0])) >= 60), "صفحات لا تقبل الاستدراك")
ok("أ ب (١) ج د"[:G.spot("أ ب (١) ج د", {"a": "ب ج"})] == "أ ب (١) ج", "عبارة الموضع بينها رقم حاشية")
print("✓ الاستدراك: عُثر على %d من %d تعليقًا محذوفًا في مواضعها، و%d صفحة قبلت الإضافة بلا تغير" % (found, len(gone), n))
