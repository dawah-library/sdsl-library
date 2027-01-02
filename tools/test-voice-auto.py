#!/usr/bin/env python3
"""فحص سلسلة التسجيل الآلي بلا شبكة ولا نموذج: قبول ورد، ولا يتغير حرف (tools/voice-auto.py)."""
import importlib.util as iu, json, os, shutil, sys, tempfile
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); T = tempfile.mkdtemp()
for d in ("data/sharh/c", "data/tashkeel/_sharh", "data/tafsir", "data/hadith/k/bukhari"): shutil.copytree(os.path.join(R, d), os.path.join(T, d))
for f in ("data/quran/quran.json", "data/sharh/audio.json"): os.makedirs(os.path.dirname(os.path.join(T, f)), exist_ok=True); shutil.copy(os.path.join(R, f), os.path.join(T, f))
os.makedirs(T + "/data/qa"); shutil.copytree(os.path.join(R, "tools"), T + "/tools", ignore=shutil.ignore_patterns("aigw-state", "*.mp3", "__pycache__"))
os.environ["GITHUB_OUTPUT"] = T + "/o"; s = iu.spec_from_file_location("va", T + "/tools/voice-auto.py"); A = iu.module_from_spec(s); s.loader.exec_module(A)
cl = A.V.clash; G = json.load(open(R + "/data/qa/voice-gold.json", encoding="utf-8"))
assert all(cl(a, b) for g in G for a, b in zip(g["before"].split(), g["mine"].split()) if a != b) and not cl("كِتَابًا", "كِتَاباً") and A.V.put("كَتَبَ،", "كُتِبَ") == "كُتِبَ،" and A.V.put("كَتَبَ", "كَاتَبَ") is None
H = A.hadiths({}); calls = []
def rv(t):  # الأول سليم، والثاني مختلف فيه، والثالث صُححت منه كلمة
    calls.append(t); k = len(calls); W = t.split()
    return {"t": t, "fix": [], "open": [] if k != 2 else [["أ", "ب"]]} if k != 3 else {"t": t.replace(W[0], A.V.bare(W[0]), 1), "fix": [[W[0], "x"]], "open": []}
A.V.review = rv; K = {"k1": "قَالَ اللَّهُ تَعَالَى فِي كِتَابِهِ", "k2": "وَذَلِكَ حَقٌّ"}; json.dump({"78:17": K}, open(T + "/seg", "w"))
A.prep(2, 1, T + "/seg"); m = json.loads(open(T + "/o").read()[2:]); L = json.load(open(T + "/data/qa/voice-auto.json"))
assert [x["k"] for x in m] == ["s", "s", "t"] and [m[0]["i"], m[1]["i"]] == [H[0][0], H[2][0]], m
assert L["bukhari:" + H[1][0]]["st"] == "اختُلف في ضبطه" and H[1][0] not in [h[0] for h in A.hadiths(L)]
assert json.load(open(T + "/data/tafsir/_voice.json"))["78:17"] == (K := {k: A.V.nom(t) for k, t in K.items()})
for h in H[:3]: assert A.TK.norm(A.N.text(h[0])[0]) and A.N.text(h[0])[1] == ""
D = T + "/r"; os.makedirs(D)
for j, n in enumerate((m[0]["i"], m[1]["i"])):
    p = [[0.0, x.strip(), ""] for x in A.N.parts(A.N.text(n)[0])]; json.dump({"n": n, "sec": 9, "bad": p[:1] if j else [], "parts": p}, open("%s/sharh-%s.json" % (D, n), "w")); open("%s/sharh-%s.mp3" % (D, n), "w").write("x")
json.dump({k: {"t": t, "p": [[0, t, t]], "sec": 2, "h": "h"} for k, t in K.items()}, open(D + "/ra-78-17.json", "w")); A.finish(D)
L = json.load(open(T + "/data/qa/voice-auto.json")); I = json.load(open(T + "/data/sharh/audio.json"))["items"]
assert L["bukhari:" + m[0]["i"]]["st"] == L["78:17"]["st"] == "منشور" and L["bukhari:" + m[1]["i"]]["st"] == "خالف لفظه"
I0 = json.load(open(R + "/data/sharh/audio.json"))["items"]; a, b = ("bukhari:" + x["i"] for x in m[:2])  # ما سبق تسجيله وتغيّر نصه يُعاد في موضعه، فلا يزيد العدد
assert a in I and I[a] != I0.get(a) and I.get(b) == I0.get(b) and set(I) == set(I0) | {a}
assert open(D + "/up-tafsir.txt").read().split() == ["k1.mp3", "k2.mp3"] and open(D + "/up-sharh.txt").read().strip() == "bukhari-%s.mp3" % m[0]["i"]
shutil.rmtree(T); print("سلسلة التسجيل الآلي سليمة")
