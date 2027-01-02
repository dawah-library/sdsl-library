#!/usr/bin/env python3
"""فحص بوابة الكتاب المجهَّز خارج الموقع (tools/tafrigh_ready.py): الحكم على النص، ثم دخوله مخفيًّا درسًا بعد درس بلا تكرار، وربط الشرح بتسجيله (tools/sharh_watch.py)."""
import contextlib, io, json, os, sys, tempfile
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(ROOT, "tools"))
import sharh_gaps as G, sharh_std as S, silsila as L, sharh_watch as W, tafrigh_ready as R
def ok(c, m):
    if not c: sys.exit("✗ " + m)
B = json.load(open(os.path.join(ROOT, "vols", "burhamimuslim-v02.json"), encoding="utf-8"))["pages"]; GOOD = "# الطهارة\n" + "\n".join(G.split(p)[1] for p in B[30:60])[:9000]
ok(R.check(GOOD)[0] == "ready", "نص سليم: %s" % R.check(GOOD)[2]); ok(R.check(GOOD, 3600 * 8)[0] == "back", "الملخص يُرد")
v, _, r = R.check(GOOD + "\nاشتركوا في القناة\n[غير واضح]"); ok(v == "light" and len(r["fix"]) == 2, "المواضع: %s" % r); ok(R.check("إليك التفريغ كاملًا:\n" + GOOD)[0] == "light", "كلام الأداة")
ok(R.check(GOOD + " قال الشيخ هذا الكلام في المسألة" * 60)[0] == "back", "التكرار الآلي"); Q = R.quran()
ok(any("المصحف" in x for x in R.check(GOOD + "\n﴿إن المؤمنين والطهارة أمر لازم للصلاة في كل حال﴾", None, Q)[2]["fix"]), "آية لا توافق")
T = tempfile.mkdtemp(); os.makedirs(os.path.join(T, L.SER)); S.P = L.P = G.P = lambda *a: os.path.join(T, *a); S.ROOT = T
S.jw(S.CAT, {"authors": [{"id": "a2", "name": "الشيخ ياسر برهامي"}], "books": []}); d = os.path.join(T, R.DIR, "sx"); S.jw(R.DIR + "/sx/_book.json", {"t": "شرح كذا", "a": "a2", "tool": "x", "mp3": {"001": "https://x/1.mp3", "002": "https://x/2.mp3"}, "ttl": {"001": "الأول"}})
def put(n, t): open(os.path.join(d, n), "w", encoding="utf-8").write(t)
with contextlib.redirect_stdout(io.StringIO()):
    put("001.txt", GOOD); put("003.txt", "قصير"); a = R.enter(); put("002.txt", GOOD); b = R.enter(); put("002.txt", GOOD + "\nزيادة"); c = R.enter()
K = S.jl(S.CAT)["books"]; ok((a, b, c) == (1, 1, 1) and [x["vol"] for x in K] == [1, 2] and all(x["hidden"] and x["vols"] == 2 and x["set"] == K[0]["set"] for x in K), "الدخول على دفعات: %s" % K)
ok(K[0]["trsrc"] == ["https://x/1.mp3"] and sorted(os.listdir(d)) == ["003.txt", "_book.json"] and S.jl(R.OUT)["sx/003"]["v"] == "back", "المردود يبقى")
# يُربط بتسجيله من رابطه، والدرس الجديد يُزاد بلا تغيير الأرقام
REG = {"items": [{"id": K[0]["set"], "t": "شرح كذا", "form": "lessons", "state": "new"}, {"id": "z", "t": "كتاب", "form": "printed", "state": "keep"}]}
with contextlib.redirect_stdout(io.StringIO()): W.auto(REG, S.jl(S.CAT)); k = S.jl(S.CAT); k["books"].append(dict(K[0], id="n3", vol=3, trsrc=["https://x/3.mp3"])); W.auto(REG, k)
e = REG["items"][0]["audio"]; p = S.jl("data/transcribe/series/%s.json" % e["sid"]); ok(e["state"] == "linked" and e["n"] == 3 and [x["no"] for x in p["lessons"]] == ["001", "002", "003"] and p["mode"] == "gaps" and p["sheikh"] == "ياسر برهامي", "الربط: %s" % e); ok(REG["items"][1]["audio"]["state"] == "skip", "الكتاب المؤلف")
for i in range(3): S.jw("data/sharh-gaps/%s/00%d.json" % (e["sid"], i), {"range": None, "cov": 0, "items": []})
W.verify(REG["items"][0]); ok(REG["items"][0]["audio"]["state"] == "mismatch" and S.jl("data/transcribe/series/%s.json" % e["sid"])["pause"], "تسجيل لغير الشرح")
print("✓ الكتاب المجهَّز خارج الموقع: الحكم والدخول على دفعات، والربط بالتسجيل والتحقق منه")
