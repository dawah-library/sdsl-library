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
out = {"v": 1, "stages": {"t1": [], "t2": [], "t3": [], "t4": units},
       "goal": {"t1": "أحاديث الأساس (قريبًا)", "t2": "أحاديث الأساس (قريبًا)", "t3": "أحاديث البنيان (قريبًا)", "t4": "جوامع الكلم من الأربعين"}}
json.dump(out, open(os.path.join(R, "tala-hadith.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print(len(units), [u["w"] for u in units])
