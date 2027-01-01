#!/usr/bin/env python3
"""مقدمة «شرح صحيح مسلم: تعليقات الشيخ ياسر برهامي» (burhamimuslim-v00، ق-٨٢): مقدمة النووي، ثم مقدمة مسلم وشرحها له.
ليس للشيخ تعليق على المقدمة، ويُنبَّه على ذلك في أولها. النصان من نسختي المكتبة كما هما؛ وكل موضع من كلام مسلم يسبق شرحه.
الاستعمال: python3 tools/burhami_intro.py [--check]"""
import os, re, sys
from collections import defaultdict
import burhami_sharh as Z
NOTE = "ليس للشيخ ياسر برهامي تعليق على هذه المقدمة، وشرحه يبدأ من كتاب الإيمان في المجلد الأول. وهذا نص مقدمة الإمام النووي، ثم مقدمة الإمام مسلم وشرح النووي لها."
CUT = re.compile(r"(?<=\s)(?<!وأما )(?<!فأما )(?=(?:وأما |فأما )?(?:قال رحمه الله \(|قال مسلم رحمه الله|قوله \(|قوله رحمه الله|وقوله \())")
MAX = 2600


def build():
    N = Z.load("vols/nawawimuslim-v01.json"); M = Z.load("data/books/muslim.json")["pages"]; cfg = {}
    a = N["pages"]; end = next(i for i, t in enumerate(a) if "كتاب الايمان" in t and i > 100); fin = a[end].split("# كتاب الايمان")[0]
    # مجرى شرح النووي: قطع تبدأ بـ«قوله» ونحوها أو بعنوان، ومع كل قطعة صفحة المطبوع
    S = []
    for i in range(1, end + 1):
        for l in (a[i] if i < end else fin).split("\n"):
            l = l.strip()
            if not l or l == "#": continue
            if l.startswith("#"): S.append([i, re.sub(r"^#+ *", "", l), "h"]); continue
            for k, x in enumerate(CUT.split(l)):
                if k == 0 and S and S[-1][2] != "h": S[-1][1] += " " + x
                else: S.append([i, x.strip(), ""])
    for k in range(1, len(S)):  # «(فصل)» انكسر قوسها بين العنوان وما بعده
        if S[k - 1][2] == "h": S[k][1] = re.sub(r"^\) *", "", S[k][1])
    S = [s for s in S if s[1]]; at0 = next(k for k, s in enumerate(S) if s[0] >= 42)
    while at0 and S[at0 - 1][0] >= 41 and "ونشرع الآن" not in S[at0 - 1][1]: at0 -= 1
    # متن المقدمة: كل صفحة من نسخة المكتبة كتلة
    mu = []
    for t in M:
        if "كِتَابُ الْإِيمَانِ" in t[:60]: break
        L = [re.sub(r"\s*\(\^[٠-٩]+\)|⦗[٠-٩]+⦘ *", "", l).strip() for l in re.split(r"(?:^|\n)_{4,}", t)[0].split("\n")]; mu.append([re.sub(r" +([،؛:.؟])", r"\1", l) for l in L if l])
    G = defaultdict(list)
    for k in range(at0, len(S)):
        w = Z.norm(S[k][1])
        for j in range(len(w) - 3): G[tuple(w[j:j + 4])].append(k)
    G = {g: v[0] for g, v in G.items() if len(set(v)) == 1}; hit = []
    for L in mu:
        w = Z.norm(" ".join(L)); hit.append([G[g] for j in range(len(w) - 3) for g in [tuple(w[j:j + 4])] if g in G])
    # أطول سلسلة صاعدة بين صفحات المتن ومواضع شرحها
    C = [(m, k) for m, h in enumerate(hit) for k in sorted(set(h))]; best = []
    for m, k in C:
        p = max((b for b in best if b[1] < m and b[2] <= k), key=lambda b: b[0], default=None); best.append((hit[m].count(k) + (p[0] if p else 0), m, k, p))
    x = max(best, key=lambda b: b[0]); pos = {}
    while x: pos[x[1]] = x[2]; x = x[3]
    pos[0] = at0; put = defaultdict(list); nx = len(S)
    for m in range(len(mu) - 1, -1, -1):
        if m in pos: nx = min(nx, pos[m])
        elif m + 1 == len(mu): nx = len(S) - 1
        k = nx
        while m and k > at0 and S[k - 1][2] == "h" : k -= 1
        put[k].insert(0, m)
    lines = [(1, "# مقدمة الكتاب"), (1, NOTE)]; toc = []
    for k, (pg, t, h) in enumerate(S):
        for m in put.get(k, []): lines += [(pg, l if l.startswith("#") else "%% " + l.lstrip("• ")) for l in mu[m]]
        lines.append((pg, "## " + t.strip("()") if h else t))
    pages, pl, n = [[]], [N["pl"][1]], 0
    for pg, l in lines:
        for x in re.findall(r".{1,%d}(?:\s|$)" % MAX, l) if len(l) > MAX else [l]:
            if n and (n + len(x) > MAX or len(pages) == 1 and len(pages[0]) == 2): pages.append([]); pl.append(N["pl"][pg]); n = 0
            pages[-1].append(x.strip()); n += len(x)
    for i, L in enumerate(pages):
        for q, l in enumerate(L):
            nx = (L[q + 1:] or (pages[i + 1:] or [[""]])[0])[0].split()[:7]  # «فصل» وحدها لا تدل القارئ على موضوعها
            if l.startswith("#"): toc.append({"t": re.sub(r"^#+ *", "", l) + (": " + " ".join(nx) + "…" if l == "## فصل" else ""), "p": i + 1, "l": 2 if l.startswith("# ") else 3})
    out = ["\n".join(L) for L in pages]
    cnt = lambda s: len(Z.norm(s)); src = sum(cnt(a[i]) for i in range(1, end)) + cnt(fin); mw = sum(cnt(" ".join(L)) for L in mu)
    got = sum(cnt(t) for t in out) - cnt(NOTE) - cnt("مقدمة الكتاب")
    print("صفحات %d، عناوين %d، كلمات %d من %d، مواضع المتن %s" % (len(out), len(toc), got, src + mw, sorted((S[k][0] + 1, [m + 1 for m in v]) for k, v in put.items())))
    return out, toc, pl, got == src + mw


if __name__ == "__main__":
    pages, toc, pl, ok = build()
    if not ok: print("خطأ: كلمات ناقصة أو زائدة")
    for p in [int(x) for x in sys.argv[1:] if x.isdigit()]: print("=====", p, pl[p - 1]); print(pages[p - 1])
    if ok and "--check" not in sys.argv:
        Z.save({"id": "burhamimuslim-v00", "vol": 0, "name": "المقدمة", "scan": None}, pages, toc, {"notes": 0}, pl)
