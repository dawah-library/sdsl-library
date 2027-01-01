#!/usr/bin/env python3
"""فحص استجلاب السلاسل (tools/silsila.py) بلا شبكة: المعرفة بالاسم، والترتيب، والمكرر وما لا صوت له، وتغذية الطابور بترتيبه."""
import contextlib, io, json, os, re, sys, tempfile
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(ROOT, "tools"))
import silsila as S
def ok(c, m):
    if not c: sys.exit("✗ " + m)
T = tempfile.mkdtemp(); S.P = lambda *a: os.path.join(T, *a); os.makedirs(os.path.join(T, S.SER)); C = S.BASE + "category/"
def cat_(name, up, subs=(), L=(), n=1): return '<a href="%s99-x">99- خارج القسم</a><ol class="breadcrumb">%s</ol><section class="part item-row"><ul id="tags">%s</ul>%s</section><section class="pagination-box">%s</section><div><a href="%s98-x">98- في الجانب</a></div><section class="footer-body">' % (S.BASE, "".join("<li>%s</li>" % x for x in ["الرئيسية", "المكتبة الصوتية"] + up + [name]), "".join('<li><a href="%s">%s</a></li>' % (C + s, s) for s in subs), "".join('<a href="%s%d-x"><img></a><a href="%s%d-x">%s</a>' % (S.BASE, i, S.BASE, i, t) for i, t in L), "".join('<a href="?page=%d">%d</a>' % (k, k) for k in range(2, n + 1)), S.BASE)
W = {"sounds": cat_("", [], ["ياسر برهامي", "أحمد حطيبة"]), "ياسر برهامي": cat_("ياسر برهامي", [], ["شرح صحيح مسلم", "شرح العقيدة الواسطية", "تفسير ابن كثير"]), "أحمد حطيبة": cat_("أحمد حطيبة", [], ["رياض الصالحين د/ أحمد حطيبة"]),
     "شرح العقيدة الواسطية": cat_("شرح العقيدة الواسطية", ["ياسر برهامي"], ["10- باب الصفات", "002- المقدمة"], [(5, "درس عام"), (1, "002- ب"), (2, "001- أ")]),
     "002- المقدمة": cat_("002- المقدمة", [], [], [(1, "002- ب"), (2, "001- أ")]), "10- باب الصفات": cat_("10- باب الصفات", [], [], [(3, "٠٠٢- د")], 2), "10- باب الصفات?page=2": cat_("10- باب الصفات", [], [], [(4, "001- ج")])}
A = {1: "b.mp3", 2: "a.mp3", 3: "d.mp3", 4: None, 5: "d.mp3"}
def get(u):
    u = re.sub(r"^.*?/ar/(?:category/)?", "", S.urllib.parse.unquote(u)); m = re.match(r"(\d+)-x", u)
    return W.get(u) or cat_(u, []) if not m else '<a href="https://cdn.anasalafy.com/materials/%s">تحميل</a>' % A[int(m[1])] if A[int(m[1])] else "<p>بلا صوت</p>"
S.get = get; S.jw(S.CAT.replace("data/", "data/"), {"authors": [{"id": "a2", "name": "الشيخ ياسر برهامي"}], "books": []})
ok([c[2] for c in S.find("شرح صحيح مسلم للشيخ ياسر برهامي")[0]][:1] == ["شرح صحيح مسلم"], "المعرفة بالاسم"); ok(S.find("رياض الصالحين", "الشيخ أحمد حطيبة")[0][0][1] == "أحمد حطيبة", "الشيخ"); ok(S.same("003-باب كذا (الأحد 4-11-2012)") == S.same("003- باب آخر (4-11-2012)") and not S.same("تابع الآية"), "الدرس المكرر"); ok(S.find("كتاب", "فلان الفلاني")[1], "شيخ غير معروف")
S.jw(S.ASK, {"items": [{"id": "q1", "t": "العقيدة الواسطية", "s": "ياسر برهامي", "state": "new"}, {"id": "q2", "t": "بلوغ المرام", "s": "ياسر برهامي"}]})
with contextlib.redirect_stdout(io.StringIO()): S.ask(); S.feed(1)
R = S.jl(S.ASK)["items"]; ok(R[0]["state"] == "done" and R[0]["n"] == 5 and R[1]["state"] == "none", "نتيجة الطلب: %s" % R)
p = S.plans()[0][1]; ok([x["id"] for x in p["lessons"]] == ["2", "1", "4", "3", "5"], "الترتيب: %s" % [x["title"] for x in p["lessons"]])
ok([x["state"] for x in p["lessons"]] == ["queued", "pending", "review", "review", "review"], "الحالات: %s" % [x["state"] for x in p["lessons"]])
q = S.jl(S.QUE)["items"]; ok(len(q) == 1 and q[0]["vol"] == 1 and q[0]["ctx"] == "العقيدة الواسطية", "الطابور")
c = S.jl(S.CAT); c["books"].append({"id": q[0]["id"], "title": "x", "authorId": "a2", "trsrc": q[0]["src"]}); S.jw(S.CAT, c); S.jw(S.QUE, {"items": []})
with contextlib.redirect_stdout(io.StringIO()): S.feed(1)
ok([i["vol"] for i in S.jl(S.QUE)["items"]] == [2] and S.plans()[0][1]["lessons"][0]["state"] == "done", "الدرس التالي")
print("✓ استجلاب السلاسل: الاسم والترتيب والمكرر والطابور")
