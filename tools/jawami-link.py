# يربط كل حديث في data/hadith/jawami-u.json بموضعه في صحيحي البخاري ومسلم بمطابقة أول كلمات متن الحديث (بعد مطلع الراوي)،
# ويبيّن ما شُرح منه في عناقيد data/sharh. للقراءة فقط: لا يغيّر الصفحة؛ الناتج data/hadith/jawami-link.json وتقرير موجز.
import json, os, re
R = os.path.join(os.path.dirname(__file__), "..", "data")
TS = re.compile(r"[\u064b-\u065f\u0670\u06d6-\u06ed\u0640\u200b-\u200f\ufeff\ufd40-\ufd4f]")
def nz(s): return re.sub(r"\s+", " ", re.sub(r"[^\u0621-\u064a ]", " ", TS.sub("", s).replace("أ", "ا").replace("إ", "ا").replace("آ", "ا").replace("ى", "ي").replace("ة", "ه"))).strip()
IDX = {}
for b in ("bukhari", "muslim"):
    for r in json.load(open(os.path.join(R, "hadith", "k", b + ".json"), encoding="utf-8"))["items"]:
        w = nz(r[6]).split()
        for L in (4,):
            if len(w) >= L: IDX.setdefault(" ".join(w[:L]), []).append((b, r[0]))
SM = {b: json.load(open(os.path.join(R, "sharh", "map", b + ".json"), encoding="utf-8")) for b in ("bukhari", "muslim")}
U = json.load(open(os.path.join(R, "hadith", "jawami-u.json"), encoding="utf-8"))["items"]
out = {}; stat = {"matched": 0, "sharh": 0}
for x in U:
    w = nz(x["matn"]).split(); hits = set()
    # المتن بعد «رسول الله» أو بعد فعل القول (يتخطى الإسناد)
    starts = [i + 2 for i, t in enumerate(w[:-1]) if t == "رسول" and w[i + 1] == "الله"] + [i + 1 for i, t in enumerate(w) if t in ("قال", "قالت")]
    for s in starts[:6]:
        for e in IDX.get(" ".join(w[s:s + 4]), []): hits.add(e)
    hits = sorted(hits)
    sh = [f"{b}:{i}" for b, i in hits if str(i) in SM.get(b, {})]
    out[str(x["n"])] = {"title": x["title"], "refs": [f"{b}:{i}" for b, i in hits][:6], "sharh_done": sh[:6]}
    stat["matched"] += bool(hits); stat["sharh"] += bool(sh)
json.dump(out, open(os.path.join(R, "hadith", "jawami-link.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=0)
print(len(U), stat)
