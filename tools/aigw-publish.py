#!/usr/bin/env python3
"""ينشر من مسودات aigw ما اتفق عليه المروران فقط (agree) ولم تتغير حروفه الأصلية (مضمون بالإسقاط حرفًا بحرف)، في الحقل mv مع الوسم mva=1
(تعرضه الواجهة «تشكيل آلي غير مراجَع» مع زر إبلاغ). لا يمسّ mv اليدوي/السابق (بلا mva). المسحوبات (pull) تُزال."""
import json, os, sys, time
sys.path.insert(0, os.path.dirname(__file__))
import aigw
DB = json.load(open("data/draft/hadith-tashkeel.json", encoding="utf-8"))["items"]
PUB = "data/draft/hadith-tashkeel-pub.json"
pub = json.load(open(PUB, encoding="utf-8")) if os.path.exists(PUB) else {"published": {}, "pulled": {}}
MAXN = int(os.environ.get("PUBLISH_MAX", "60"))
n_add = n_rm = 0
for f in ("arbain", "bulugh"):
    p = "data/hadith/%s.json" % f
    D = json.load(open(p, encoding="utf-8")); ch = False
    for k, d in D.items():
        it = DB.get(k)
        if k in pub["pulled"]:
            if d.get("mva"):
                d.pop("mv", None); d.pop("mva", None); ch = True; n_rm += 1
            continue
        if not it or it["status"] != "agree" or not it.get("draft"): continue
        if d.get("mv") and not d.get("mva"): continue  # تشكيل سابق لا نستبدله
        if (d.get("mvg") or {}).get("v") in ("ok", "fix"): continue  # راجعه Gemini (tools/gemini-review.py، ق-٢٥): لا يُستبدل بمسودة المحرك المجاني
        base = d.get("m", "")
        if aigw.strip(it["draft"]) != aigw.strip(base) or d.get("mv") == it["draft"]: continue
        if n_add >= MAXN: continue
        # ضمان: النص الأصلي بعد حذف التشكيل مطابق تمامًا
        d["mv"] = it["draft"]; d["mva"] = 1; ch = True; n_add += 1
        pub["published"][k] = {"at": time.strftime("%Y-%m-%d", time.gmtime()), "p1": it.get("p1"), "p2": it.get("p2")}
    if ch: json.dump(D, open(p, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
json.dump(pub, open(PUB, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("published", n_add, "removed", n_rm, "total", len(pub["published"]))
