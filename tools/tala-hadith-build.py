# يولّد data/tala-hadith.json لركن «حفظ الحديث» في الطلائع. النص كما في كتابه بلا تعديل (data/hadith/arbain.json: m)، والعزو برقم الحديث.
# t4 (١٥–٢٠): جوامع الكلم من الأربعين (الأقصر أولًا ثم التدرج). t1–t3: تُضاف من مواضع الأحاديث في «الأساس» و«البنيان» حين تُستخرج (مرحلة لاحقة)، وتبقى فارغة الآن.
import json, os
R = os.path.join(os.path.dirname(__file__), "..", "data")
A = json.load(open(os.path.join(R, "hadith", "arbain.json"), encoding="utf-8"))
# جوامع الكلم القصيرة من الأربعين (٤ إلى ٤٢ كلمة في نص الكتاب)، مرتبة من الأقصر فالأطول
IDS = [32, 18, 5, 12, 16, 11, 33, 40, 41, 7, 15, 21, 22, 20, 14, 9, 27, 3, 13, 39, 17, 34, 30, 1, 31]
units = []
for i in IDS:
    m = A["arbain-%d" % i]["m"].strip()
    units.append({"id": "h4-%d" % i, "n": i, "m": m, "w": len(m.split()), "src": "الأربعون النووية، حديث %d" % i})
units.sort(key=lambda u: (u["w"], u["n"]))
# t1–t3: المرشحون المستخرجون بـ tools/tala-hadith-extract.py (مطابقة بصحيحي البخاري ومسلم، والنص من بياناتنا بلفظه)
C = json.load(open(os.path.join(R, "tala-hadith-cand.json"), encoding="utf-8"))
def mk(x, k):
    bn = "صحيح البخاري" if x["bk"] == "bukhari" else "صحيح مسلم"
    bab = x["bab"].replace("باب:", "").replace("باب", "", 1).strip(" :.")
    return {"id": "h%s-%s%s" % (k, x["bk"][0], x["id"]), "m": x["m"], "w": x["w"], "src": "من %s • %s" % (bn, bab) if bab and len(bab) <= 45 and "النبي" not in bab else "من " + bn, "t1src": x["book"]}
st = {k: sorted((mk(x, k[1]) for x in C[k]), key=lambda u: (u["w"], u["id"])) for k in ("t1", "t2", "t3")}
# الأساس ج١–٢ فيهما حديث واحد مطابق فقط؛ فيُكمَّل t1 بأقصر أحاديث الأساس ج٣–٦ (٧ كلمات فأقل) لأنها الأنسب للأصغر
short = [x for x in st["t2"] if x["w"] <= 7]
st["t1"] = sorted(st["t1"] + [dict(x, id=x["id"].replace("h2-", "h1-")) for x in short], key=lambda u: (u["w"], u["id"]))
st["t2"] = [x for x in st["t2"] if x["w"] > 7]
for k in st:
    for u in st[k]: u.pop("t1src", None)
out = {"v": 1, "stages": {"t1": st["t1"], "t2": st["t2"], "t3": st["t3"], "t4": units},
       "goal": {"t1": "أقصر الأحاديث الواردة في منهج الأساس", "t2": "أحاديث منهج الأساس", "t3": "أحاديث منهج البنيان", "t4": "جوامع الكلم من الأربعين"}}
json.dump(out, open(os.path.join(R, "tala-hadith.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print({k: len(v) for k, v in out["stages"].items()})
