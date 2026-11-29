# يستخرج مرشّحي أحاديث «الأساس» و«البنيان» لركن حفظ الحديث: مقتبسات بين « » بعد ﷺ، ثم تُطابَق بأول كلماتها مع فهرس صحيحي البخاري ومسلم في بياناتنا،
# ولا يُقبل إلا ما طابق، ويؤخذ نصه (المتن) من بياناتنا كاملًا بلفظه، لا من لفظ الكتاب المختصر. الناتج: /tmp/tala-hadith-cand.json للمراجعة قبل الدمج.
import json, os, re, sys
R = os.path.join(os.path.dirname(__file__), "..", "data")
TS = re.compile(r"[\u064b-\u065f\u0670\u06d6-\u06ed\u0640\u200b-\u200f\ufeff]")
def nz(s): return re.sub(r"\s+", " ", re.sub(r"[^\u0621-\u064a ]", " ", TS.sub("", s).replace("أ", "ا").replace("إ", "ا").replace("آ", "ا").replace("ى", "ي").replace("ة", "ه"))).strip()
IDX = {}
for b in ("bukhari", "muslim"):
    its = json.load(open(os.path.join(R, "hadith", "k", b + ".json"), encoding="utf-8"))["items"]
    for pos, r in enumerate(its):
        k = " ".join(nz(r[6]).split()[:4])
        if k.count(" ") >= 3: IDX.setdefault(k, []).append((b, pos, r))
BOOKS = {"t1": ["p817362d4", "p2bbce0f0"], "t2": ["pa0fe75d5", "p103dc12a", "p981b8b1b", "peb296fa1"], "t3": ["p1acef349", "p6649ddf2", "p82fcc95d"]}
Q = re.compile(r"(?:ﷺ|صلى الله عليه وسلم)[^«\"“\n]{0,40}[«\"“]([^»\"”]{12,400})[»\"”]")
out = {}
for st, bs in BOOKS.items():
    seen = {}
    for b in bs:
        d = json.load(open(os.path.join(R, "books", b + ".json"), encoding="utf-8"))
        for pi, t in enumerate(d["pages"]):
            for m in Q.finditer(t):
                w = nz(m.group(1)).split()
                if len(w) < 4: continue
                k = " ".join(w[:4]); hit = IDX.get(k)
                if not hit or len(hit) != 1: continue
                bk, pos, r = hit[0]
                key = bk + str(r[0])
                if key in seen: continue
                mt = json.load(open(os.path.join(R, "hadith", "k", bk, "m%d.json" % (pos // 500)), encoding="utf-8")).get(str(r[0]), "")
                if bk == "bukhari":
                    mm = re.match(r"^\(([^)]+)\)", mt.strip())
                    if not mm: continue
                    mt = mm.group(1).strip()
                mt = re.sub(r"\s*⦗[^⦘]*⦘", "", mt).strip(); mw = set(nz(mt).split()); qw = nz(m.group(1)).split()
                if not mw or sum(1 for x in qw if x in mw) / len(qw) < 0.75: continue   # لا نقبل إلا ما يغطي المتن اقتباس الكتاب
                if len(mt.split()) > 60 or re.search(r"ذكره|فرجه|عور|يعذب|تعذيب|الحمر", nz(mt)): continue
                seen[key] = {"book": b, "page": pi + 1, "bk": bk, "id": r[0], "num": r[2], "who": r[5], "bab": r[4], "w": len(mt.split()), "m": mt, "q": m.group(1).strip()[:100]}
    out[st] = list(seen.values())
    print(st, len(out[st]), sorted(x["w"] for x in out[st]))
json.dump(out, open(os.path.join(R, "tala-hadith-cand.json"), "w", encoding="utf-8"), ensure_ascii=False)
