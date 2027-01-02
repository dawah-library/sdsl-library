#!/usr/bin/env python3
"""فحص تحرير شرح السنة (ق-١٠٠): التكرار يُدمج بمراجعه، والمختلف لا يُدمج، والمعنى المعيد للفظ يُرد، وما يُرفع يُحفظ."""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import sharh_tahrir as T
def ok(c, m):
    if not c: sys.exit("✗ " + m)
R = {}; [R.update(T.jl(f)) for f in T.files()]; T.weigh(v for r in R.values() if r.get("s") for _, v in T.flat(r))
A = "عدم صحة الحديث مسندًا عن النبي ﷺ من طريق غير عمر، وما روي عن غيره فمقلوب أو وهم. [[alamhadith-v01:14]]"; B = "لم يصح الحديث مسندًا عن النبي ﷺ من طريق غير عمر، وما روي عن غيره فوهم. [[naylawtar-v01:156]]"
ok(T.twin(A, B), "المكرر بلفظه لم يُعرف"); ok(not T.twin("استحباب البدء بالشق الأيمن في الغسل [[a:1]]", "استحباب البدء بقص الشارب من الجهة اليمنى [[a:1]]"), "دُمج مختلفان")
r = {"refs": [], "s": {"ijmali": "x", "fawaid": {"hadith": [A, B]}, "gharib": [{"w": "الهجرة", "m": "الترك [[a:1]]"}, {"w": "هجرة", "m": "الترك [[b:2]]"}]}}
T.clean(r); v = r["s"]["fawaid"]["hadith"]; ok(len(v) == 1 and "alamhadith-v01:14" in v[0] and "naylawtar-v01:156" in v[0], "ضاع مرجع عند الدمج")
ok(r["dropped"] and len(r["s"]["gharib"]) == 1, "المرفوع لم يُحفظ أو بقي الغريب مكررًا")
e = {"ed": 1, "s": {"fawaid": {"hadith": [A, B]}}}; ok(T.clean(e) == 0 and len(e["s"]["fawaid"]["hadith"]) == 2, "مُسّ ما عدّلته الإدارة")
m = "المسلم من سلم المسلمون من لسانه ويده والمهاجر من هجر ما نهى الله عنه"; F = T.faults("يدور الحديث على أن المسلم من سلم المسلمون من لسانه ويده والمهاجر من هجر ما نهى الله عنه", set(), m)
ok(any("قصير" in x for x in F) and any("مكرورة" in x for x in F) and any("يعيد" in x for x in F), "المعنى المعيد للفظ لم يُرد")
ok(any("منصصة" in x for x in F) and T.quoted("«من سلم المسلمون من لسانه ويده» أي: لا يؤذيهم. «كلام ليس منه»", m) == 1, "لم يُشترط تنصيص عبارات الحديث")
d = {"id": "x", "refs": ["a:1"], "s": {"ijmali": "x [[a:1]]", "fawaid": {"aqida": ["فائدة أولى هنا [[a:1]]", "فائدة ثانية هناك [[a:1]]", "فائدة ثالثة بعيدة [[a:1]]"]}}}
n, _ = T.apply(d, {"ijmali": ["نص [[a:1]]"], "drop": [{"i": 1, "of": 2}, {"i": 2, "of": 1}]}, ["a:1"]); ok(len(T.flat(n)) == 2, "دائرة التكرار حذفت الفائدتين معًا")
print("تحرير الشروح سليم: %d شرحًا، حُرر منها %d" % (len(R), sum(x.get("thr", 0) >= T.REV for x in R.values())))
