#!/usr/bin/env python3
"""فحص سياسة ظهور النص (ق-١٠١)، ومطابقة القائمة المنشورة لها."""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import textgate as G
pg = lambda *E: {"pages": [{"w": 100, "errs": [{"n": e}] if e else []} for e in E]}
good = lambda t, lim: float(t) <= lim
def M(ok, bad=0, lite=0, b={}, smp=None, st=False, u="0.2"):
    return G.measure(b, {"pages": ["0"] * ok + [u] * bad + ["0"] * lite, "lite": list(range(ok + bad, ok + bad + lite))}, good, smp, st)["p"]
DG = {"source": "النص من المكتبة الشاملة عبر تراث"}
T = [("الصفحة في القائمتين تُحسب مرة", G.compared({"n": 10}, {"pages": [""] * 10, "lite": [1, 2, 3], "unrev": [2, 3, 4]})[2] == .6),
     ("عدد الفهرس يكفي إن غابت القائمة", G.compared({"n": 10, "lite": 9}, {"pages": [""] * 10})[2] == .1),
     ("العينة بصفحاتها الناجحة", G.sample(pg(0, 2, 3, 0)) is None and G.sample(pg(0, 2, 3, 0, 40)) == .6),
     ("الرقم: المقابل السليم من كل الصفحات", M(7, 1, 2) == 70), ("وما لم يُقابل لا يُحسب", M(6, 0, 4) == 60),
     ("العينة تغلب المعجم", M(5, 5, smp=1.0) == 100 and M(10, smp=.5) == 50), ("والقديمة الراسبة لا يُؤخذ بها", M(10, smp=.5, st=True) == 100),
     ("النسخة الموثقة لا تُطلب مقابلتها", M(0, 0, 10, DG) == 100), ("وطبقة نص الـPDF ليست موثقة", M(0, 0, 10, {**DG, "ocrEngine": "pdftext"}) == 0),
     ("وحد لفظها أوسع، والمشوه يُحجب", M(0, 10, b=DG, u="0.08") == 100 and M(0, 10, b=DG) == 0),
     ("الحد ٧٠", G.shown({}, 70) and not G.shown({}, 69.9)), ("والثبات حتى ٦٥", G.shown({}, 65, True) and not G.shown({}, 64.9, True)), ("المعتمد يظهر", G.shown({"lvl": "ok"}, 0)),
     ("المجلدات تباعًا: البالغ المأذون به وحده", G.due({"books": [{"id": i, "set": s, "hidden": h} for i, s, h in (("a1", "a", 1), ("a2", "a", 1), ("a3", "a", 0), ("b1", "b", 1))]}, {"open": {"a1": 80, "a3": 90, "b1": 90}}, ["a"]) == ["a1"])]
import importlib.util
sp = importlib.util.spec_from_file_location("oq", os.path.join(G.ROOT, "tools", "ocr-quality.py")); OQ = importlib.util.module_from_spec(sp); sp.loader.exec_module(OQ)
T += [("كلام النموذج يُكشف", OQ.foreign("الفهرس\nLooking at the image، there is no dot.")), ("والرموز المشوهة", OQ.foreign("الخليفة > <03> <03> <3 60> <3 40> <03> <03> <03> <> <> نفذت أحكامه")),
      ("واسم كتاب أجنبي ليس عيبًا", not OQ.foreign("كتاب The Origin of the Idea of God (1912) وهو كتاب معروف")), ("وعلامات التنسيق ليست عيبًا", not OQ.foreign("# المناقشة\n@@ # أكمل\n<< كتبه\n<< مصطفى دياب\n^{(١)} قال «كذا»"))]
g = json.load(open(os.path.join(G.D, "text-gate.json"), encoding="utf-8")); cat = {b["id"]: b for b in json.load(open(os.path.join(G.D, "catalog.json"), encoding="utf-8"))["books"]}
T += [("القائمة بلا استثناء يدوي", not g.get("allow")), ("لكل محجوب سببه", set(g["b"]) == set(g["why"])), ("والأرقام كلها دون الحد", all(v < g["th"] for v in g["b"].values())), ("ولكل محجوب مصورة", all(cat[i].get("pdf") for i in g["b"] if i in cat)),
      ("ولا كتاب في القائمتين", not set(g["b"]) & set(g.get("open") or {}))]
for a, b in T: print("✓" if b else "✗", a)
sys.exit(not all(b for _, b in T))
