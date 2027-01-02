#!/usr/bin/env python3
"""فحص الآلية الموحدة للشروح في مكتبة مصغرة مؤقتة: كل صيغة تُقرأ، والمتن يُعرف بشاهد من النص، وكل تعليق في موضعه المعلوم،
والمتن لا يتغير، وما لا موضع له لا يُفرض ولا يضيع، والنشر بعد مراجعة العينة، والتجديد يحفظ تعديل اليد."""
import contextlib, io, json, os, re, sys, tempfile, zipfile
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(ROOT, "tools"))
import fiqh_sharh as F, sharh_std as S  # noqa: E402

bad = []
def ok(c, t):
    if not c: bad.append(t)
def fails(f, *a):
    try: f(*a)
    except SystemExit: return True
    return False
V = lambda i: json.load(open(os.path.join(ROOT, "vols", i + ".json"), encoding="utf-8"))["pages"]
BASE, OTHER = V("fiqhsunna-v01")[11:31], V("nawawimuslim-v01")[60:80]
T = tempfile.mkdtemp(); S.ROOT = F.ROOT = T; S.http = lambda u: None; q = contextlib.redirect_stdout(io.StringIO())
B = lambda i, t, **k: dict({"id": i, "title": t, "authorId": "x1", "topicId": "t4", "col": "turath", "type": "book", "n": 20}, **k)
S.jw("data/books/matn.json", {"id": "matn", "toc": [], "pages": BASE}); S.jw("data/books/ghayr.json", {"id": "ghayr", "toc": [], "pages": OTHER})
S.jw(S.CAT, {"version": 1, "authors": [{"id": "x1", "name": "المؤلف"}, {"id": "a2", "name": "الشيخ ياسر برهامي"}], "books": [B("matn", "كتاب الطهارة الميسر"), B("ghayr", "كتاب الطهارة الميسر الكبير")]})
# الدرس: قراءة من كل صفحة ثم تعليق يعرف الفحص موضعه
les, want = ["# عنوان من وضع المفرغ"], {}
for i, p in enumerate(BASE):
    c = [x for x in re.split(r"(?<=[.])\s", F.split_page(p)[0]) if len(x.split()) > 12 and "﴿" not in x and "\n" not in x][:1]
    if not c: continue
    w = "علامه" + "بتثجحخدذرزسشصضطظعغفقكلمن"[i] * 3; want[w] = i + 1
    les += ["قال المصنف: " + re.sub(r"\([^)]*\)", "", c[0]), "وهذه المسألة يسأل عنها كثير من إخواننا، والراجح عندنا فيها التفصيل المعروف %s بين العامد والناسي، فانتبهوا لذلك." % w]
W = S.W[1:-1]; x = lambda s: s.replace("&", "&amp;").replace("<", "&lt;")
doc = "".join('<w:p>%s<w:r><w:t xml:space="preserve">%s</w:t></w:r>%s</w:p>' % ('<w:pPr><w:pStyle w:val="Heading1"/></w:pPr>' if l[0] == "#" else "", x(l.lstrip("# ")), '<w:r><w:footnoteReference w:id="2"/></w:r>' if k == 2 else "") for k, l in enumerate(les))
with zipfile.ZipFile(T + "/d.docx", "w") as z:
    z.writestr("word/document.xml", '<w:document xmlns:w="%s"><w:body>%s</w:body></w:document>' % (W, doc))
    z.writestr("word/footnotes.xml", '<w:footnotes xmlns:w="%s"><w:footnote w:id="2"><w:p><w:r><w:t>رواه مسلم</w:t></w:r></w:p></w:footnote></w:footnotes>' % W)
t = S.read(T + "/d.docx"); ok(t.startswith("# عنوان") and "[حاشية الأصل: رواه مسلم]" in t, "قراءة وورد")
open(T + "/a.srt", "w", encoding="utf-8").write("1\n00:00:01,000 --> 00:00:02,000\nقال المصنف\n\n2\n00:00:02,000 --> 00:00:03,000\nرحمه الله\n"); ok(S.read(T + "/a.srt") == "قال المصنف رحمه الله", "قراءة srt")
open(T + "/a.txt", "wb").write("الحمد لله".encode("cp1256")); ok(S.read(T + "/a.txt") == "الحمد لله", "ترميز ويندوز")
open(T + "/a.html", "w", encoding="utf-8").write("<h2>باب</h2><p>نص&nbsp;أول</p>"); ok(S.read(T + "/a.html") == "# باب\nنص أول", "قراءة html: " + S.read(T + "/a.html"))
ok(fails(S.read, T + "/a.mp3"), "صيغة غير مقبولة مرت")
with q:
    i = S.add([T + "/d.docx"], "شرح كتاب الطهارة الميسر", "a2"); cat = S.jl(S.CAT); R = S.reg(); S.scan(cat, R); e = next((e for e in R["items"] if e["id"] == i), None)
ok(e and e["form"] == "lessons", "لم يُسجل الشرح الجديد")
with q: S.step(cat, e)
ok((e.get("matn") or {}).get("id") == "matn", "المتن خطأ: %s" % e.get("matn"))
m, _ = (lambda c: (c["books"].remove(next(b for b in c["books"] if b["id"] == "matn")), S.find(c, i))[1])(S.jl(S.CAT)); ok(m is None, "قُبل كتاب قريب الاسم لا شاهد له")
ok(fails(S.publish, e, "8/8"), "نُشر قبل البناء")
with q: out, rep = S.build(e); S.jw(S.REG, R)
lab = e["label"]; at = {k: n + 1 for k in want for n, p in enumerate(out) if re.search(k + r"(?![ا-ي])", p.split(lab + ":\n")[-1] if lab in p else "")}
right = sum(at.get(k) == v for k, v in want.items()); ok(len(want) >= 12 and right >= .9 * len(want), "مواضع التعليق: %d من %d" % (right, len(want)))
ok(not S.gate(BASE, out, lab), "تغيّر المتن"); ok(not any("عنوان من وضع المفرغ" in p for p in out), "عنوان المفرغ نُسب إلى الشيخ"); ok(any("رواه مسلم]" in p for p in out), "حاشية الأصل ضاعت")
b = next(b for b in S.jl(S.CAT)["books"] if b.get("std")); ok(b.get("hidden") and b["sharh"] == "matn" and b["fnLabel"] == "تعليق الشيخ ياسر برهامي", "بطاقة الكتاب")
with q: ok(S.check(), "فحص الكتاب المبني")
ok(fails(S.publish, e, "5/8") and fails(S.publish, e, None), "نُشر بلا مراجعة كافية")
ok(S.gate(BASE, [out[0].replace("الطهارة", "الصلاة", 1) if "الطهارة" in out[0] else out[0][5:]] + out[1:], lab), "البوابة لم تلحظ تغير المتن")
# كلام لا صلة له بالمتن: لا يُفرض له موضع ولا يضيع
far = "حكاية طويلة عن رحلة قديمة لا علاقة لها بالكتاب أبدا وفيها أخبار كثيرة متفرقة. " * 30
o2, r2, rest, _ = S.compose(BASE, [("a", 1, far)], lab); ok(len(rest) == 1 and o2 == [p if "\n______\n" not in p else o for p, o in zip(BASE, o2)], "فُرض موضع لما لا موضع له")
# تعديل اليد يبقى بعد التجديد
p = S.path_of(b["id"]); d = S.jl(p); n = next(k for k, g in enumerate(d["pages"]) if "فانتبهوا لذلك" in g); d["pages"][n] = d["pages"][n].replace("فانتبهوا لذلك", "فانتبهوا له"); S.jw(p, d)
with q: S.build(e); ok(S.check(), "الفحص بعد تعديل اليد")
ok("فانتبهوا له" in S.jl(p)["pages"][n], "ضاع تعديل اليد")
with q: S.publish(e, "8/8")
c = {b["id"]: b for b in S.jl(S.CAT)["books"]}; ok(not c[b["id"]].get("hidden") and c[i].get("hidden") and c[i]["mergedInto"] == b["id"] and os.path.exists(S.P(S.path_of(i))), "النشر والتحويل")
# سجلات تنتظر الدمج: تدخل مخفيةً مرة واحدة
S.jw(S.PEND, [B("ghayr", "قائم"), {"id": "jadid", "title": "جديد", "n": 1}]); S.jw("vols/jadid.json", {"id": "jadid", "pages": ["نص"]})
with q: S.register(); S.register()
L = [b for b in S.jl(S.CAT)["books"] if b["id"] in ("jadid", "ghayr")]; ok(len(L) == 2 and next(b for b in L if b["id"] == "jadid")["hidden"] and next(b for b in L if b["id"] == "ghayr")["title"] != "قائم", "إدخال السجلات المنتظرة")
# السجل الحقيقي
S.ROOT = F.ROOT = ROOT; ok(S.check(), "سجل المكتبة")
print("\n".join("✗ " + x for x in bad) or "✓ الآلية الموحدة للشروح: %d من %d تعليقًا في موضعه المعلوم، والمتن لم يتغير" % (right, len(want))); sys.exit(bool(bad))
