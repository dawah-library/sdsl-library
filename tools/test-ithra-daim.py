#!/usr/bin/env python3
"""فحص الإثراء الدوري (ق-٧١): نشر تحديثات الموسوعات، وربط الجديد بالأقسام. بلا شبكة ولا كتابة."""
import importlib.util, os, sys
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H); import mawsua_publish as P
def load(f, n): s = importlib.util.spec_from_file_location(n, os.path.join(H, f)); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m
J, G = load("jadid-link.py", "jadid"), load("gemini-review.py", "greview"); n = 0
def t(name, ok):
    global n; n += 1
    if not ok: sys.exit("✗ " + name)
E = lambda src, secs, txt: {"src": {str(i): {"b": b, "p": p} for i, (b, p) in enumerate(src)}, "s": [{"h": h, "p": [{"t": txt}]} for h in secs]}
old = E([("b1", 5)], ["التعريف"], "نص " * 20)
t("تحديث يضيف يُقبل", not P.losses(old, E([("b1", 5), ("b2", 3)], ["التعريف", "الأدلة"], "نص " * 25)))
t("سقوط مصدر يمنع", P.losses(old, E([("b2", 3)], ["التعريف"], "نص " * 25)))
t("سقوط قسم يمنع", P.losses(old, E([("b1", 5)], ["الأدلة"], "نص " * 25)))
t("نص أقصر يمنع", P.losses(old, E([("b1", 5)], ["التعريف"], "نص " * 5)))
t("مردود المدقق يُمنع", "ردّها المدقق" in P.check({"gx": {"v": "reject"}}))
def V(t_="مس الذكر", note=None, **g): e = {"t": t_, "s": [1], "chg": {"gnote": note or []}}; e["gx"] = dict({"v": "ok", "pub": 1, "pass": 1}, **g); e["gx"]["sig"] = P.sig(e); return e
t("بلا مدقق لا نشر", P.verdict({"t": "أ", "s": []})); t("ما أجازه المدقق يُنشر", not P.verdict(V())); t("ملاحظة لا تمنع مع إجازته", not P.verdict(V(note=["ملاحظة"])))
t("ما لم يجزه لا يُنشر ويعود مرة", P.verdict(V(pub=0)) and P.again(V(pub=0)) and not P.again(V(**{"pub": 0, "pass": 2})))
t("تصحيح لم يُطبق يمنع", P.verdict(V(note=["«أ» ← «ب» — لم يُعثر على النص بحروفه"]))); t("المردود لا يُنشر ولا يعود", P.verdict(V(v="reject")) and not P.again(V(v="reject")))
t("المسألة الدقيقة تلزمها مراجعتان", P.verdict(V("حكم الخروج على الحاكم")) and not P.verdict(V("حكم الخروج على الحاكم", **{"pass": 2})))
x = V(); x["s"] = [2]; t("ما تغير بعد المراجعة ينتظر", P.verdict(x))
t("بصمة واحدة في الأداتين", P.sig({"a": "ب", "ok": 1}) == G.sig({"a": "ب", "ok": 0}))
o = {"s": "اقسام الناس", "fq": {"x": "اقسام الناس"}, "ok": 1}; d, l = G.apply_fixes(o, [{"old": "اقسام", "new": "أقسام"}, {"old": "الناس", "new": "الناس " + "كلام " * 30}])
t("التصويب المتكرر يُطبق في مواضعه، والزيادة تُترك", o["s"] == o["fq"]["x"] == "أقسام الناس" and len(d) == 1 and len(l) == 1)
U = lambda h: [(("2026-12-06", "b", "b1", "كتاب", "", 1, h), J.nz(h), J.words(h))]; idf = {w: 5 for w in J.words("العذر بالجهل التساهل قضية التوبة النصوح الصيام")}
t("صلة ثابتة من العنوان", J.match("التوبة النصوح", [], U("التوبة النصوح"), idf))
t("كلمة واحدة مشتركة لا تكفي", not J.match("العذر بالجهل", [], U("كشف الجهل بأحكام الصيام"), idf))
t("المعرّف لا يوافق المنكَّر", J.has(J.nz("فضل الدعاء"), "الدعاء") and not J.has(J.nz("دعاء نوح على قومه"), "الدعاء"))
# ق-٩٥: الظاهر بلا مراجعة يتقدم، والعقيدة ثم الفقه أولًا، وما ردّه المدقق يُخفى إلا ما اعتُمد بعينه
t("العقيدة ثم الفقه ثم غيرهما", G.shown_pri("aqeeda", {}) < G.shown_pri("fiqh", {}) < G.shown_pri("aqeeda", {"gx": {"v": "fix"}}) < -2 < -1 < G.shown_pri("adab", {}))
D = lambda: {"src": {"م1": {}, "م3": {}}, "s": [{"who": "فلان", "t": "قول أول", "c": ["د9"]}, {"who": "علان", "t": "قول ثان"}], "fq": {"q": [{"who": "فلان", "t": "قول أول", "c": ["د9"]}]}}
o = D(); d, l = G.apply_fixes(o, [{"old": '"who": "فلان"', "new": '"who": "النووي"'}, {"old": '"c": ["د9"]', "new": '"c": ["م3"]'}])
t("تصحيح القائل والإحالة يُطبق في النسختين", len(d) == 2 and not l and o["s"][0]["who"] == o["fq"]["q"][0]["who"] == "النووي" and o["s"][0]["c"] == ["م3"] and o["s"][1]["who"] == "علان")
o = D(); o["s"][1]["who"] = "فلان"; d, l = G.apply_fixes(o, [{"old": '"who": "فلان"', "new": '"who": "النووي"'}]); t("القائل في قولين مختلفين لا يُبدل آليًّا", not d and len(l) == 1)
o = D(); d, l = G.apply_fixes(o, [{"old": '"c": ["د9"]', "new": '"c": ["م7"]'}, {"old": '"ijma": []', "new": '"ijma": [{"t": "أجمعوا"}]'}]); t("إحالة إلى غير المصادر، ونص جديد: يُتركان للمراجعة", not d and len(l) == 2)
o = {"s": "قال: كذا وكذا", "fq": {"x": "قال: كذا وكذا"}}; d, l = G.apply_fixes(o, [{"old": "كذا وكذا", "new": "بيان طويل جدًّا " * 6}]); t("الفقرة بنسختيها تُبدل ولو طال البديل", len(d) == 1 and o["s"] == o["fq"]["x"])
o = {"s": "كذا وكذا", "fq": {"x": "ونقل كذا وكذا"}}; d, l = G.apply_fixes(o, [{"old": "كذا وكذا", "new": "بيان طويل جدًّا " * 6}]); t("الطويل في موضعين مختلفين يُترك", not d)
x = {"د1": {"b": "sv3079", "p": 1, "t": "موقف أهل السنة من المبتدعة"}}; t("فتاوى المشايخ تصل إلى المدقق بنصها", "القاديانية" in G.sources_block(x))
t("المصدر الذي لا يُفتح يُذكر ولا يسقط صامتًا", "تعذر فتح" in G.sources_block({"د1": {"b": "لا-يوجد", "p": 1}}))
t("تُرسل المصادر كلها لا ستة", G.sources_block({"د%d" % i: dict(x["د1"]) for i in range(12)}).count("[د") == 12)
t("من الصفحة الطويلة يُرسل الموضع المعزو إليه", "قاعدة الهجر والتبديع" in G.window("كلام آخر بعيد " * 400 + "قاعدة الهجر والتبديع " + "كلام آخر بعيد " * 400, "قاعدة الهجر والتبديع", 1600))
import json, tempfile
T0, PM = tempfile.mkdtemp(), P.M; P.M = T0; os.makedirs(os.path.join(T0, "fiqh", "e"))
for i, e in (("fiqh-1", {"ok": 0}), ("fiqh-2", {"ok": 1}), ("fiqh-3", {"ok": 0, "man": 1})): G.jw(P.ep("fiqh", i), e)
G.jw(os.path.join(T0, "fiqh", "_tree.json"), {"b": [{"f": [{"m": [{"id": "fiqh-%d" % j, "e": 1, "ok": 1} for j in (1, 2, 3)]}]}]})
for j in (1, 2, 3): G.hide_rejected("fiqh", "fiqh-%d" % j)
t("المردود وحده يُخفى", [m["ok"] for m in P.each(P.tree_of("fiqh")[1])] == [0, 1, 1]); P.M = PM
import importlib.util as _iu; _s = _iu.spec_from_file_location("iw", __import__("os").path.join(__import__("os").path.dirname(__import__("os").path.abspath(__file__)), "ithra-write.py")); W = _iu.module_from_spec(_s); _s.loader.exec_module(W)
SRC = "التوبة النصوح أن يقلع العبد عن الذنب ويندم على ما فات ويعزم ألا يعود إليه أبدًا، وهذا قول السلف"; X = "بيّن الشيخ أحمد فريد أن التوبة ليست كلمة تقال، بل عمل يجمع ترك الذنب والندم والعزم، فقال: «أن يقلع العبد عن الذنب ويندم على ما فات»، فمن اكتفى باللسان وقلبه معلق بالمعصية لم يأت بها على وجهها كما دلت عليه عبارته."
t("زيادة بنقل صحيح تُقبل", not W.gate({"h": "حقيقة التوبة النصوح", "x": X}, SRC)); t("نقل بُدّل لفظه يُرد", W.gate({"h": "حقيقة التوبة النصوح", "x": X.replace("يقلع العبد", "يترك المسلم")}, SRC)); t("زيادة بلا نقل تُرد", W.gate({"h": "حقيقة التوبة النصوح", "x": X.replace("«", "").replace("»", "")}, SRC)); t("آية ليست في المصدر تُرد", W.gate({"h": "حقيقة التوبة النصوح", "x": X + " ﴿توبوا إلى الله توبة نصوحا﴾"}, SRC))
print("نجح %d فحصًا" % n)
# الزيادة تفتح على صفحة العبارة المنقولة لا على أول الصفحات الثلاث المقروءة (٢ يناير ٢٠٢٧)
import importlib.util as _u, os as _o
_z = _u.spec_from_file_location("iw2", _o.path.join(_o.path.dirname(_o.path.abspath(__file__)), "ithra-write.py")); _w = _u.module_from_spec(_z); _z.loader.exec_module(_w)
_pg = ["", "", "تمهيد", "وقال: هَذه عبارةٌ طويلة منقولة من كلامه بنصها تمامًا", ""]
assert _w.where("قال الشيخ: «هذه عبارة طويلة منقولة من كلامه بنصها».", 2, _pg) == 4 and _w.where("بلا نقل", 2, _pg) == 2
