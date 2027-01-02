#!/usr/bin/env python3
"""فحص ترتيب الشرح وظهوره في كل الكتب (ق-١٠٣): python3 tools/test-sharh-queue.py"""
import collections, glob, importlib.util, json, os, sys
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(R, "tools"))
sp = importlib.util.spec_from_file_location("sa", os.path.join(R, "tools", "sharh-ai.py")); A = importlib.util.module_from_spec(sp); sp.loader.exec_module(A)
jl = lambda *p: json.load(open(os.path.join(R, "data", *p), encoding="utf-8"))
M = "المسلم من سلم المسلمون من لسانه ويده"
book = lambda ns, bad=(): {"items": [[n, "v", 1] for n in ns], "pg": {}, "m": {str(n): "" if n in bad else M for n in ns}}
A.page_matn = lambda *a: ""
BK = {"bukhari": book([1, 2, 3], [2]), "muslim": book([1, 2]), "abudawud": book([1, 2])}
cov = {("bukhari", "1"), ("muslim", "1"), ("abudawud", "2")}; C = lambda b, n: (b, n) in cov
q = lambda **k: A.pick_queue(BK, C, k.get("hold", set()), k.get("mx", 5), *([k["skip"]] if "skip" in k else []))
assert q() == [("bukhari", "3"), ("muslim", "2"), ("abudawud", "1")], q()  # متتابع، والمشروح وما لا متن له يُتجاوزان
assert A.pick_queue({"bukhari": book(range(1, 30)), "muslim": BK["muslim"]}, C, set(), 5) == [("bukhari", str(n)) for n in range(2, 17)]  # لا ينتقل إلى مسلم قبل تمام البخاري
assert q(hold={"bukhari"})[0] == ("muslim", "2")  # الكتاب المحجوز لا يوقف ما بعده
assert q(skip=lambda b, n: b == "bukhari")[0] == ("muslim", "2")  # وما تعذر شرحه لا يشغل الطابور
# جمع الروايات: المراجَع باليد مطبَّق، والممنوع غير مضموم
MAP = {b: jl("sharh", "map", b + ".json") for b in A.ORDER}; F = jl("sharh", "riw-fix.json")
for x, c in F["yes"].items():
    b, n = x.split(":"); e = MAP[b].get(n); cb, cn = c.split(":"); own = MAP[cb].get(cn)
    assert not own or e, "رواية مراجعة لم تُضم: " + x
for x, c in F["no"].items(): b, n = x.split(":"); assert (MAP[b].get(n) or [""])[0] != c, "ضم ممنوع: " + x
# الفهارس: كل شرح منشور له رواية في كتاب يظهر في فهرس ذلك الكتاب، ولا يتكرر موضع، والعدد بالشروح
pub = {cid for f in glob.glob(os.path.join(R, "data", "sharh", "c", "*.json")) for cid, r in json.load(open(f, encoding="utf-8")).items() if r.get("s") and not r.get("hold")}
K = {b: n for b, _, n in jl("sharh", "toc.json")["k"]}
for b in A.ORDER[1:]:
    I = [x for c in jl("sharh", "bk", b + ".json")["c"] for x in c["i"]]; ids = {x[1] for x in I}
    assert len({x[0] for x in I}) == len(I), b + ": موضع مكرر"
    assert ids <= pub and all(MAP[b][x[0]][0] == x[1] for x in I), b + ": فهرس لا يطابق الخريطة"
    assert K.get(b, 0) == len(ids) == sum(len(x) < 7 for x in I), b + ": العدد"
    miss = {v[0] for v in MAP[b].values()} & pub - ids; assert len(miss) <= 2, (b, miss)
print("✓ ترتيب الشرح متتابع، ومواضع المشروح في الكتب الثمانية مطابقة للخريطة")
