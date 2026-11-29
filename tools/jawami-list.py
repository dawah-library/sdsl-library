# القائمة الواحدة المقترحة لجوامع الكلم (للمراجعة قبل النشر؛ لا تغيّر الصفحة): data/hadith/jawami-list.json
# الضابط المكتوب:
#  ١) المصدر: ما اختاره عالم في كتاب عندنا بوصفه جامعًا (الأربعون النووية، وتتمة ابن رجب، وجوامع الأخبار للسعدي)، وما أُضيف بسبب مكتوب.
#  ٢) الثبوت: في الصحيحين (بمطابقة المتن)، أو في السنن الأربع وعليه أحكام المحدّثين المسجلة عندنا (تُعرض بأسمائها)، وإلا يُوسم «لم يُتحقق من درجته عندنا»
#     وتبقى نسبة الكتاب كما كتبها مؤلفه. لا يُعرض حكم بلا مصدره.
#  ٣) الإيجاز: قِصَر اللفظ شرط القسم الأساس (حتى ٤٠ كلمة)؛ وما فوقه يدخل قسم «أحاديث جامعة طويلة» لا يُحذف.
import json, os, re
RULE = ["المصدر: ما اختاره عالم في كتاب عندنا بوصفه جامعًا (الأربعين النووية وتتمة ابن رجب وجوامع الأخبار للسعدي)", "الثبوت: في الصحيحين بمطابقة المتن، أو في السنن الأربع وعليه أحكام المحدّثين المسجلة عندنا بأسمائهم، وإلا يُوسم لم يُتحقق من درجته عندنا", "الإيجاز: القسم الأساس حتى ٤٠ كلمة بعد مطلع الراوي، وما فوقه في قسم الأحاديث الجامعة الطويلة ولا يُحذف"]
R = os.path.join(os.path.dirname(__file__), "..", "data")
TS = re.compile(r"[\u064b-\u065f\u0670\u06d6-\u06ed\u0640\u200b-\u200f\ufeff\ufd40-\ufd4f]")
def nz(s): return re.sub(r"\s+", " ", re.sub(r"[^\u0621-\u064a ]", " ", TS.sub("", s).replace("أ", "ا").replace("إ", "ا").replace("آ", "ا").replace("ى", "ي").replace("ة", "ه"))).strip()
BK = ("bukhari", "muslim", "abudawud", "tirmidhi", "nasai", "ibnmajah")
NM = {"bukhari": "صحيح البخاري", "muslim": "صحيح مسلم", "abudawud": "سنن أبي داود", "tirmidhi": "جامع الترمذي", "nasai": "سنن النسائي", "ibnmajah": "سنن ابن ماجه"}
IDX = {}
for b in BK:
    for r in json.load(open(os.path.join(R, "hadith", "k", b + ".json"), encoding="utf-8"))["items"]:
        w = nz(r[6]).split()
        if len(w) >= 4: IDX.setdefault(" ".join(w[:4]), []).append((b, r[0]))
GR = {b: json.load(open(os.path.join(R, "hadith", "grades", b + ".json"), encoding="utf-8"))["g"] for b in BK[2:]}
U = json.load(open(os.path.join(R, "hadith", "jawami-u.json"), encoding="utf-8")); TOP = U["topics"]
SRC = {"الأربعون النووية": "الأربعين النووية (اختيار النووي لقواعد الإسلام)", "تتمة ابن رجب": "تتمة ابن رجب للأربعين (من جامع العلوم والحكم)", "بهجة قلوب الأبرار للسعدي": "جوامع الأخبار للسعدي (بهجة قلوب الأبرار)"}
out = []; st = {"core": 0, "long": 0, "sahihayn": 0, "sunan_graded": 0, "unverified": 0}
for x in U["items"]:
    w = nz(x["matn"]).split(); hits = set()
    starts = [i + 2 for i, t in enumerate(w[:-1]) if t == "رسول" and w[i + 1] == "الله"] + [i + 1 for i, t in enumerate(w) if t in ("قال", "قالت")]
    for s in starts[:6]:
        for e in IDX.get(" ".join(w[s:s + 4]), []): hits.add(e)
    hits = sorted(hits, key=lambda e: BK.index(e[0]))
    sh = [e for e in hits if e[0] in ("bukhari", "muslim")]; sn = [e for e in hits if e[0] not in ("bukhari", "muslim")]
    grades = []
    for b, i in sn:
        for m, g in GR[b].get(str(i), []): grades.append({"by": m, "g": g, "book": NM[b], "no": i})
    if sh: basis = {"k": "sahihayn", "t": "في " + " و".join(sorted({NM[b] for b, _ in sh}, key=lambda n: n != "صحيح البخاري")), "refs": [f"{b}:{i}" for b, i in sh[:4]]}; st["sahihayn"] += 1
    elif grades: basis = {"k": "sunan", "t": "في " + NM[sn[0][0]] + "، وأحكام المحدّثين المسجلة عندنا (تُعرض بأسمائهم)", "grades": grades[:6]}; st["sunan_graded"] += 1
    else: basis = {"k": "unverified", "t": "لم يُتحقق من درجته عندنا بعد؛ تُعرض نسبة المؤلف (" + (x.get("tk") or "بلا عزو").strip()[:80] + ") كما كتبها"}; st["unverified"] += 1
    mw = x["matn"].split(); sp = [i for i, t in enumerate(mw[:-1]) if nz(t) == "رسول" and nz(mw[i + 1]) == "الله"]; wc = len(mw) - (sp[0] + 2 if sp else 0);  # عدد كلمات المتن بعد مطلع الإسناد
    sec = "core" if wc <= 40 else "long"; st[sec] += 1
    src = SRC.get(x["src"].split("،")[0].strip(), x["src"])
    out.append({"n": x["n"], "title": x["title"], "topic": TOP[x["tp"] - 1], "words": wc, "section": sec, "basis": basis, "source_choice": src,
                "author_attr": (x.get("tk") or "").strip(), "reason": f"من اختيار {src}؛ وهو {basis['t']}؛ " + ("لفظه قصير (%d كلمة)" % wc if sec == "core" else "طويل (%d كلمة) فيدخل قسم الأحاديث الجامعة الطويلة" % wc)})
json.dump({"rule": RULE, "stats": st, "items": out}, open(os.path.join(R, "hadith", "jawami-list.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=0)
print(st)
