#!/usr/bin/env python3
"""اختبار هوية الكتب (tools/identity.py): ما يُكشف، وما لا يُتهم، وألا يُكتب فوق تعديل لاحق."""
import copy, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import identity as I
A = {"a": {"id": "a", "name": "محمود محمد شاكر", "col": "turath"}, "q": {"id": "q", "name": "ابن قيم الجوزية", "col": "turath"}, "y": {"id": "y", "name": "الشيخ ياسر برهامي", "col": "dawah"}}
B = {"750": {"id": 750, "name": "استنباطات الشوكاني في تفسيره فتح القدير", "author_id": 1, "cat_id": 3}, "9": {"id": 9, "name": "أحكام أهل الذمة - ط رمادي", "author_id": 2, "cat_id": 19}}
T = {"b": B, "a": {"1": "خلود شاكر فهيد العبدلي", "2": "ابن القيم"}, "ix": {}}
for x in B.values():
    k = I.key(x["name"]); T["ix"].setdefault(k, []).append(x)
    for w in k.split(): T["ix"].setdefault(("w", w), []).append(x)
D = {"alias": [["ابن قيم الجوزية", "ابن القيم"]]}
J = lambda b, V={}, D=D, text="": I.judge([{"id": "x", "type": "book", **b}], A, T, V, D, text)["bad"]
# كتاب استُجلب برقمه ونُسب إلى غير مؤلفه
r = J({"title": "استنباطات الشوكاني في تفسيره فتح القدير — ج ١", "authorId": "a", "topicId": "t2", "col": "turath", "source": "نص المكتبة الشاملة عبر turath.io (الكتاب 750)"}); assert list(r) == ["author"] and "خلود" in r["author"], r
# مؤلف باسمين، وفن غير القسم
b = {"title": "أحكام أهل الذمة", "authorId": "q", "topicId": "t3", "col": "turath"}; assert list(J(b)) == ["topic"]; assert not J({**b, "topicId": "t4"})
# اعتماد المدير يرفع المخالفة وحدها
assert not J(b, D={**D, "ok": {"x": {"f": ["topic"], "why": "-"}}})
# صفحة العنوان: تخالف المؤلف، وتوافقه بدور الإعداد
d = {"title": "بصائر في الفتن", "authorId": "y", "topicId": "t19", "col": "dawah"}
assert "author" in J(d, {"x": {"title": "بصائر في الفتن", "main": "محمد إسماعيل المقدم", "names": []}}); assert not J(d, {"x": {"title": "بصائر في الفتن", "main": "ياسر برهامي", "names": []}})
# نص لا علاقة له بالعنوان، وكتاب الدعوة في قسم التراث، وبلا شاهد
assert "title" in J(d, text="متممة الآجرومية في علم العربية ياسر برهامي"); assert "col" in J({**d, "col": "turath"}, text="بصائر في الفتن ياسر برهامي"); assert list(J(d, text="بصائر في الفتن")) == ["proof"]
# الشرح: يُنسب إلى شارحه ويُربط بمتنه، واسم صاحب المتن على الغلاف ليس مخالفة، ونسبة الشرح إلى صاحب المتن مخالفة
W = {"w": [{"id": "w", "title": "العقيدة الواسطية", "authorId": "q"}]}; AA = {**A, "q": {"id": "q", "name": "ابن تيمية", "col": "turath"}}
S = {"id": "x", "title": "شرح العقيدة الواسطية", "authorId": "y", "topicId": "t1", "col": "dawah"}; C = {"x": {"title": "العقيدة الواسطية", "main": "ابن تيمية", "names": []}}
H = lambda b, V=C: I.judge([b], AA, T, V, D, "", W)
r = H(S); assert list(r["bad"]) == ["matn"] and r["prop"] == {"matn": "w"}, r
assert not H({**S, "sharh": "w"})["bad"]; assert "author" in H({**S, "authorId": "q", "sharh": "w"})["bad"]
r = H({**S, "sharh": "w"}, {"x": {"main": "ابن تيمية", "names": [{"n": "محمد بن صالح العثيمين", "role": "شرح"}]}}); assert r["prop"]["author"] == "محمد بن صالح العثيمين"
# كتاب بلا لفظ «شرح» وعلى غلافه مؤلف له كتب عندنا: تنبيه بلا اقتراح تغيير
r = H({**S, "title": "الفوائد السلفية"}, {"x": {"main": "ابن تيمية", "names": []}}); assert "ليس شرحًا" in r["bad"]["author"] and "author" not in r["prop"]
# التطبيق: يصحح المسجل القديم وحده، ولا يكتب فوق ما غُيّر بعده، ولا يتكرر
cat = {"authors": [dict(A["a"])], "topics": [{"id": "t3"}, {"id": "t4"}], "books": [{"id": "x", "topicId": "t3", "authorId": "a"}, {"id": "z", "topicId": "t4"}]}
fx = {"fix": {"x": {"set": {"topicId": ["t3", "t4"], "authorId": ["a", {"id": "n", "name": "جديد"}]}}, "z": {"set": {"topicId": ["t3", "t2x"[:0] or "t3"]}}}}
assert I.apply(cat, fx) and cat["books"] == [{"id": "x", "topicId": "t4", "authorId": "n"}, {"id": "z", "topicId": "t4"}] and len(cat["authors"]) == 2
c2 = copy.deepcopy(cat); assert not I.apply(cat, fx) and cat == c2
# القرارات المحفوظة صالحة للفهرس الحالي
c = I.jl(I.CAT); I.apply(c, I.jl(I.DEC)); ids = {a["id"] for a in c["authors"]}; assert len(ids) == len(c["authors"]) and all(b.get("authorId") in ids for b in c["books"] if b.get("type", "book") == "book" and b.get("authorId"))
# البوابة تسأل المخزن: غياب الصور أو تعذر السؤال يمنع الإظهار
def _bad(): raise OSError()
assert I.stored("x", lambda: b'{"pdf":true,"p1":true}') and not I.stored("x", lambda: b'{"pdf":false,"p1":false}') and not I.stored("x", _bad)
print("هوية الكتب: كل الفحوص ناجحة")
