#!/usr/bin/env python3
"""فحص سياسة ظهور النص (ق-١٠١)، ومطابقة القائمة المنشورة لها."""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import textgate as G
pg = lambda *E: {"pages": [{"w": 100, "errs": [{"n": e}] if e else []} for e in E]}
J = lambda b={}, c=100, w=90, t=90, m=None, st=False: G.judge(b, c, w, t, m, st)[0]
T = [("الصفحة في القائمتين تُحسب مرة", G.coverage({"n": 10}, {"pages": [""] * 10, "lite": [1, 2, 3], "unrev": [2, 3, 4]}) == 60),
     ("عدد الفهرس يكفي إن غابت القائمة", G.coverage({"n": 10, "lite": 9}, {"pages": [""] * 10}) == 10),
     ("صفحة معيبة وحدها لا تحجب", G.match(pg(0, 0, 0, 0, 0, 40)) == 100), ("العيب المنتشر يُقاس", G.match(pg(5, 5, 5, 5, 5, 5)) == 95), ("عينة قليلة لا تكفي", G.match(pg(0, 0)) is None),
     ("العينة المطابقة تغلب المعجم", J(w=50, m=99.5)), ("والراسبة تحجب وإن رضي المعجم", not J(w=95, m=97)), ("والقديمة الراسبة لا يُؤخذ بها", J(w=95, m=97, st=True)),
     ("بلا عينة: المعجم", not J(w=79) and J(w=80)), ("دون ٨٠ مقابلةً يُحجب", not J(c=79.9) and J(c=80)), ("السلامة العامة", not J(t=69) and J(t=None)),
     ("النسخة الموثقة لا تُطلب مقابلتها", J({"source": "النص من المكتبة الشاملة عبر تراث"}, c=5)), ("وطبقة نص الـPDF ليست موثقة", not J({"source": "النص من المكتبة الشاملة", "ocrEngine": "pdftext"}, c=5)), ("والموثقة يكفيها نصف درجة المعجم", J({"source": "النص من المكتبة الشاملة"}, w=72)), ("والنص المشوه فيها يُحجب", not J({"source": "النص من المكتبة الشاملة"}, w=10)),
     ("المعتمد يظهر", J({"lvl": "ok"}, c=0, w=0, t=0)), ("رقم الترتيب دون ٨٠", G.need(G.judge({}, 100, 90, 90, 98.9)[1]) == 79)]
import importlib.util
sp = importlib.util.spec_from_file_location("oq", os.path.join(G.ROOT, "tools", "ocr-quality.py")); OQ = importlib.util.module_from_spec(sp); sp.loader.exec_module(OQ)
T += [("كلام النموذج يُكشف", OQ.foreign("الفهرس\nLooking at the image، there is no dot.")), ("والرموز المشوهة", OQ.foreign("الخليفة > <03> <03> <3 60> <3 40> <03> <03> <03> <> <> نفذت أحكامه")),
      ("واسم كتاب أجنبي ليس عيبًا", not OQ.foreign("كتاب The Origin of the Idea of God (1912) وهو كتاب معروف")), ("وعلامات التنسيق ليست عيبًا", not OQ.foreign("# المناقشة\n@@ # أكمل\n<< كتبه\n<< مصطفى دياب\n^{(١)} قال «كذا»"))]
g = json.load(open(os.path.join(G.D, "text-gate.json"), encoding="utf-8")); cat = {b["id"]: b for b in json.load(open(os.path.join(G.D, "catalog.json"), encoding="utf-8"))["books"]}
T += [("القائمة بلا استثناء يدوي", not g.get("allow")), ("لكل محجوب سببه", set(g["b"]) == set(g["why"]) and all(r.get("bad") for r in g["why"].values())), ("والأرقام كلها دون الحد", all(v < g["th"] for v in g["b"].values())), ("ولكل محجوب مصورة", all(cat[i].get("pdf") for i in g["b"] if i in cat))]
for a, b in T: print("✓" if b else "✗", a)
sys.exit(not all(b for _, b in T))
