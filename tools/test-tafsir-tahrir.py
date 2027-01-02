#!/usr/bin/env python3
"""فحص رحلة التفسير (ق-١٠٠): لا يتكرر معنى بلفظه في المقطع ولا بين مقاطع السورة، والآية بنص المصحف، ولكل بند مرجع، والأداة ترفع المكرر وتحفظه."""
import importlib.util, json, os, sys
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H); import sharh_tahrir as T
sp = importlib.util.spec_from_file_location("ta", os.path.join(H, "tafsir-ai.py")); A = importlib.util.module_from_spec(sp); sp.loader.exec_module(A)
E = []; n = 0; D = os.path.join(T.ROOT, "data", "tafsir", "c")
for f in sorted(os.listdir(D)):
    R = T.jl(os.path.join(D, f)); before = []
    for i, r in sorted(R.items(), key=lambda x: x[1]["a"]):
        n += 1; c = json.loads(json.dumps(r)); k = A.once(c, before)
        if k: E.append("%s: %d مكرر — %s" % (i, k, c["dropped"][-1][1][:80]))
        before += [t for v in r["s"]["fawaid"].values() for t in v]
        for kind, t, _ in A.walk(r):
            if not A.refs(t): E.append("%s بلا مرجع: %s" % (i, t[:60]))
            if not all(A.in_quran(q) for q in A.QT.findall(t)): E.append("%s آية بغير نص المصحف: %s" % (i, t[:60]))
F = "قُدمت العبادة على الاستعانة اهتمامًا بتقديم حق الله على حق العبد. [[a:1]]"
x = {"id": "1:5", "a": 5, "b": 5, "imm": [], "msh": [], "s": {"maana": ["﴿إِيَّاكَ نَعْبُدُ﴾ [[a:1]]"], "gharib": [], "nuzul": "", "munasaba": "", "aqwal": [], "fawaid": {"adab": [F, F]}}}
if A.once(x) != 1 or len(x["s"]["fawaid"]["adab"]) != 1 or len(x["dropped"]) != 1: E.append("الأداة لم ترفع المكرر أو لم تحفظه")
if not A.plain(x): E.append("لم يُرد معنى يذكر الآية ولا يشرحها")
A.ASK.format(sura="", ab="", ayat="", maq="", prev="", ex=""); A.CHECK.format(sura="", ab="", ayat="", items="", prev="", ex="")
if E: sys.exit("✗ " + "\n✗ ".join(E))
print("رحلة التفسير سليمة: %d مقطعًا بلا تكرار" % n)
