#!/usr/bin/env python3
"""تجربة إكمال صفحة واحدة من «شرح صحيح مسلم» (p1f08a935) بنص النووي المحذوف، نقلًا حرفيًا من نسخة الموقع (vols/nawawimuslim): لا نموذج ولا اختلاق.
الاستخدام: python3 tools/muslim-complete.py <before> <after> ← الفجوة بين صفحتي الكتاب؛ يُدرج النص آخر صلب الصفحة التي بينهما (أو الأولى إن تجاورتا). الناتج tools/structure-trial/muslim-p<صفحة>.json (لا يمس data/)."""
import json, re, sys, os, importlib.util
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sp = importlib.util.spec_from_file_location("mg", os.path.join(ROOT, "tools", "muslim-gaps.py")); mg = importlib.util.module_from_spec(sp); sp.loader.exec_module(mg)
b, a = int(sys.argv[1]), int(sys.argv[2])
toks, pgof, P, lo, hi = mg.run(); g = mg.gaps(toks, pgof, lo, hi)
x = next(y for y in g if y["before"] == b and y["after"] == a)
seg = toks[x["from"]:x["to"]]
paras = []; cur = []; last = None
for t in seg:  # فقرة لكل صفحة مطبوعة (حدّ الصفحة في المرجع)
    key = (t[2], t[3])
    if last and key != last and cur: paras.append(" ".join(cur)); cur = []
    cur.append(t[1]); last = key
if cur: paras.append(" ".join(cur))
tp = b + 1 if a - b > 1 else b  # الصفحة التي يُدرج فيها
body, sep, foot = P[tp - 1].partition("\n______")
new = body.rstrip("\n") + "\n" + "\n".join(paras) + (("\n______" + foot) if sep else "")
out = {"page": tp, "gap": {"before": b, "after": a, "words": x["words"], "ref": [seg[0][2], seg[0][3], seg[-1][2], seg[-1][3]]}, "inserted": paras, "text": new}
json.dump(out, open(os.path.join(ROOT, "tools", "structure-trial", "muslim-p%d.json" % tp), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(tp, x["words"], "كلمة", len(paras), "فقرة")
