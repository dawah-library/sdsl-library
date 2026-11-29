# يولّد data/support.json: آيات وأحاديث «ركن دعم الموقع» من بياناتنا (نص الآية من data/quran/uthmani.json، ونص الحديث كاملًا من data/hadith/k/<كتاب>/m<i>.json)
# بلا صياغة مخترعة؛ والحقول التحريرية (البيانات البنكية، الجهة المستلمة) فارغة وتُملأ من الإدارة (#/admin?t=support).
import json, os, re
R = os.path.join(os.path.dirname(__file__), "..", "data")
Q = json.load(open(os.path.join(R, "quran", "uthmani.json"), encoding="utf-8"))["suras"]
def aya(s, a):
    t = Q[s - 1]["ayat"][a - 1].replace("\ufeff", "")
    w = t.split()
    if a == 1 and s not in (1, 9) and len(w) > 4 and re.match(r"^بس", re.sub(r"[ً-ٰٟـ]", "", w[0])): t = " ".join(w[4:])
    return t
VERSES = [(2, 261), (2, 274), (2, 245), (34, 39), (9, 122), (3, 92)]
HAD = [("muslim", 1631), ("muslim", 2588), ("muslim", 1893), ("muslim", 2699)]
NAMES = {"muslim": "صحيح مسلم", "bukhari": "صحيح البخاري"}
verses = [{"s": s, "a": a, "n": Q[s - 1]["name"].replace("سُورَةُ ", "").strip(), "t": aya(s, a)} for s, a in VERSES]
had = []
for b, k in HAD:
    items = json.load(open(os.path.join(R, "hadith", "k", b + ".json"), encoding="utf-8"))["items"]
    idx = next(i for i, r in enumerate(items) if r[0] == k)
    m = json.load(open(os.path.join(R, "hadith", "k", b, "m%d.json" % (idx // 500)), encoding="utf-8"))
    r = items[idx]
    ld = json.load(open(os.path.join(R, "hadith", "k", b, "l%d.json" % (idx // 500)), encoding="utf-8")).get(str(k), "")
    had.append({"b": b, "bn": NAMES[b], "id": k, "n": r[2], "who": r[5], "lead": ld, "t": m[str(k)]})
old = {}
p = os.path.join(R, "support.json")
if os.path.exists(p): old = json.load(open(p, encoding="utf-8"))
out = {"v": 1, "verses": verses, "hadiths": had,
       "entity": old.get("entity", ""), "gateway": old.get("gateway", ""), "bank": old.get("bank", {"show": False, "holder": "", "bank": "", "iban": "", "note": ""}),
       "extra": old.get("extra", ""), "open": old.get("open", False)}
json.dump(out, open(p, "w", encoding="utf-8"), ensure_ascii=False)
print(len(verses), len(had))
