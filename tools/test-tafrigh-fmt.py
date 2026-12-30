#!/usr/bin/env python3
"""اختبار ضابط الأمانة في تنسيق التفريغات (tools/tafrigh-fmt.py) بلا شبكة ولا نموذج."""
import importlib.util, json, os, sys, tempfile
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H)
sp = importlib.util.spec_from_file_location("tf", os.path.join(H, "tafrigh-fmt.py")); F = importlib.util.module_from_spec(sp); sp.loader.exec_module(F)
N = [0]
def t(n, ok):
    N[0] += 1
    if not ok: print("✗", n); sys.exit(1)
SRC = "يعني المرفق هو المفصل الذي بين العضد والساعد ويدخل المرفقان فيما يجب غسله وهذا هو الراجح طيب فالمرفق كله يجب أن يغسل ولم يرد عن النبي أنه ترك غسلهما ثم مسح الرأس ومعناه الإصابة بالبلل ولا يجب أن ينقط"
GOOD = "المرفق هو المفصل الذي بين العضد والساعد، ويدخل المرفقان فيما يجب غسله، وهذا هو الراجح؛ فالمرفق كله يجب أن يغسل، ولم يرد عن النبي أنه ترك غسلهما.\n\nثم مسح الرأس، ومعناه الإصابة بالبلل، ولا يجب أن ينقط."
BAD = "الطهارة شرط أساسي للصلاة سواء من الحدث الأصغر أو الأكبر ومن كان ناسيًا فعليه إزالتها وإعادة الوضوء إذا لزم الأمر"
t("الموافق يُعرض", not F.unfaithful(SRC, {"f": GOOD}))
t("ما لا أصل له يُحجب", F.unfaithful(SRC, {"f": BAD}))
t("حديث لا أصل له يُحجب وإن صح سائر الصفحة", F.unfaithful(" ".join([SRC] * 1), {"f": GOOD * 6 + " «إذا دخل أحدكم المسجد وهو متلبس بنجاسة فليستغفر الله ثم يطهر المكان»"}))
t("الحكاية عن الشيخ تُحجب", F.unfaithful(SRC, {"f": "قال الشيخ: " + GOOD}))
t("الاختصار المخل يُحجب", F.unfaithful(SRC * 3, {"f": "المرفق هو المفصل الذي بين العضد والساعد"}))
F.OUT = tempfile.mkdtemp(); F.time.time, C = F.time.time, []; F.T.DEADLINE[0] = F.time.time() + 600
F.S.matn_name = lambda *a: ""; F.T.source = lambda b, c: ("كتاب", "مؤلف", [SRC, SRC], "")
def fake(p):
    free = os.environ["AI_SMART"] == "1"; C.append("free" if free else "gemini"); F.T.LAST_ENG[0] = "aigw:x|y" if free else "gemini"
    ps = [i for i in (1, 2) if "[ص %d]\n" % i in p]
    return {"pages": [{"p": i, "f": BAD if free and i == 2 else GOOD, "r": GOOD} for i in ps]}
F.T.gemini = fake; L = {}
t("يكتمل", F.do_book("b1", {"books": []}, L) is True)
d = json.load(open(os.path.join(F.OUT, "b1.json")))
t("المجاني أولًا ثم Gemini لما حُجب", C == ["free", "gemini"] and set(d["pages"]) == {"1", "2"} and d["pages"]["2"]["e"] == "gemini" and "held" not in d)
F.T.gemini = lambda p: (C.append(1), F.T.LAST_ENG.__setitem__(0, "gemini"), {"pages": [{"p": i, "f": BAD, "r": BAD} for i in (1, 2)]})[2]; C.clear()
t("ما أخفق فيه Gemini يبقى محجوبًا ولا يُعاد", F.do_book("b2", {"books": []}, L) is True and L["b2"]["held"] == 2 and len(C) == 1 and F.do_book("b2", {"books": []}, L) is True and len(C) == 1)
# الاعتماد بالمدقق
F.ROOT = tempfile.mkdtemp(); os.makedirs(F.ROOT + "/data"); ap = F.ROOT + "/data/tf-approved.json"; open(ap, "w").write("[]"); cat = {"books": []}
def setup(b): json.dump({"id": b, "pages": {str(i): {"f": GOOD, "r": GOOD, "m": 1, "e": "gemini"} for i in (1, 2)}}, open(os.path.join(F.OUT, b + ".json"), "w")); return {b: {"n": 2, "of": 2, "done": 1, "held": 0}}
def judge(*v, eng="gemini"):
    def g(p): F.T.LAST_ENG[0] = eng; return {"pages": [dict({"p": i + 1}, **x) for i, x in enumerate(v)]}
    F.T.gemini = g
get = lambda b: json.load(open(os.path.join(F.OUT, b + ".json")))
A = lambda: json.load(open(ap))
L = setup("c1"); judge({"ok": True}, {"ok": True, "fix": [{"in": "f", "old": "وهذا هو الراجح", "new": "وهو الراجح"}]}); F.approve_all(cat, L, 5)
t("المجاز يُعتمد بتصحيحه", A() == ["c1"] and "وهو الراجح" in get("c1")["pages"]["2"]["f"] and L["c1"]["rv"] == 1)
L = setup("c2"); judge({"ok": False, "why": "زيادة"}, {"ok": False, "why": "زيادة"}); F.approve_all(cat, L, 5)
t("المردود لا يُعتمد ولا يُعرض", "c2" not in A() and not get("c2")["pages"] and len(get("c2")["held"]) == 2)
L = setup("c3"); judge({"ok": True}, {"ok": True}, eng="aigw:x|y"); F.approve_all(cat, L, 5)
t("حكم غير Gemini لا يُعتد به", "c3" not in A())
L = setup("c4"); judge({"ok": True}); F.approve_all(cat, L, 5)
t("صفحة بلا حكم تمنع الاعتماد", "c4" not in A())
L = setup("c5"); judge({"ok": True}, {"ok": True, "fix": [{"in": "f", "old": "ليس في النص", "new": "س"}]}); F.approve_all(cat, L, 5)
t("تصحيح لم يُطبق يحجب صفحته وحدها", "c5" in A() and list(get("c5")["held"]) == ["2"])
print("نجح %d فحصًا" % N[0])
