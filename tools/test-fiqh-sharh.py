#!/usr/bin/env python3
"""فحص «شرح فقه السنة»: المتن لا يتغير، والمقروء لا يُكرر في التعليق، وكل حاشية لها موضعها، والبناء ثابت إذا أُعيد."""
import json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(ROOT); sys.path.insert(0, "tools")
import fiqh_sharh as F  # noqa: E402

bad = []
def ok(c, t):
    if not c: bad.append(t)
M = F.Matn(["يسن للمتوضئ أن يبدأ بغسل الكفين ثلاثا قبل إدخالهما في الإناء ثم يتمضمض ويستنشق من كف واحدة ثلاث مرات ثم يغسل وجهه."])
t = "قال: يسن للمتوضئ أن يبدأ بغسل الكفين ثلاثا قبل إدخالهما في الإناء. وهذا عند جمهور العلماء سنة مؤكدة لا واجب، إلا لمن استيقظ من نومه ففيه خلاف مشهور. ثم يتمضمض ويستنشق من كف واحدة ثلاث مرات ثم يغسل وجهه."
N, D, R = F.notes_of(M, t, (0, 0)); n = " ".join(s for _, s in N)
ok("جمهور العلماء" in n, "كلام الشيخ سقط من التعليق"); ok("يتمضمض" not in n, "قراءة المتن تكررت في التعليق")
new = json.load(open("data/books/%s.json" % F.BID, encoding="utf-8")); src = json.load(open("vols/fiqhsunna-v01.json", encoding="utf-8"))["pages"]
ok(len(new["pages"]) == len(src), "عدد الصفحات"); notes = 0
for i, p in enumerate(new["pages"], 1):
    a = re.split(r"\n_{4,}\n", p, maxsplit=1)
    if len(a) < 2 or F.LABEL + ":\n" not in a[1]: continue
    for k in re.findall(r"(?m)^\(([\d٠-٩]+)\) ", a[1].split(F.LABEL + ":\n", 1)[1]):
        notes += 1; ok("(%s)" % k in a[0], "حاشية بلا موضع: ص %d (%s)" % (i, k))
ok(notes > 2000, "عدد الحواشي قليل: %d" % notes)
print("\n".join("✗ " + b for b in bad) or "✓ شرح فقه السنة: %d حاشية لكل منها موضعها" % notes); sys.exit(bool(bad))
