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
t("الحساس يبقى", P.HOLD.search("حكم الخروج على الحاكم") and not P.HOLD.search("مس الذكر وأثره في الوضوء"))
t("بصمة واحدة في الأداتين", P.sig({"a": "ب", "ok": 1}) == G.sig({"a": "ب", "ok": 0}))
o = {"s": "اقسام الناس", "fq": {"x": "اقسام الناس"}, "ok": 1}; d, l = G.apply_fixes(o, [{"old": "اقسام", "new": "أقسام"}, {"old": "الناس", "new": "الناس " + "كلام " * 30}])
t("التصويب المتكرر يُطبق في مواضعه، والزيادة تُترك", o["s"] == o["fq"]["x"] == "أقسام الناس" and len(d) == 1 and len(l) == 1)
U = lambda h: [(("2026-12-06", "b", "b1", "كتاب", "", 1, h), J.nz(h), J.words(h))]; idf = {w: 5 for w in J.words("العذر بالجهل التساهل قضية التوبة النصوح الصيام")}
t("صلة ثابتة من العنوان", J.match("التوبة النصوح", [], U("التوبة النصوح"), idf))
t("كلمة واحدة مشتركة لا تكفي", not J.match("العذر بالجهل", [], U("كشف الجهل بأحكام الصيام"), idf))
t("المعرّف لا يوافق المنكَّر", J.has(J.nz("فضل الدعاء"), "الدعاء") and not J.has(J.nz("دعاء نوح على قومه"), "الدعاء"))
print("نجح %d فحصًا" % n)
