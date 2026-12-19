#!/usr/bin/env python3
"""أحكام الشيخ محمد ضياء الرحمن الأعظمي على أحاديث الكتب في قسم الحديث، من كتابه
«الجامع الكامل في الحديث الصحيح الشامل المرتب على أبواب الفقه» (في المكتبة: jamikamil-v01…v12). قرار المدير ١٣ ديسمبر ٢٠٢٦، البند ٤٨.

منهج الكتاب: يورد الحديث («• عن فلان…») ثم سطر حكمه «صحيح: رواه … أبو داود (٨٣) والترمذي (٦٩)…»، ويذكر في أثناء الأبواب
ما «لا يصح» أو «ضعيف» مع تخريجه. فيُستخرج من كل موضع: الحكم، والكتب والأرقام المذكورة، ولفظ الحديث، وموضعه (المجلد والصفحة).
لا يُقبل حكم إلا بعد مطابقة لفظ الحديث في الجامع بمتن الحديث في نسخة المكتبة (data/hadith/k) عند الرقم أو حوله؛
وأحاديث الكتب المسندة التي لا تصل نسختنا إلى متنها لا تُعطى حكمًا.

الناتج: data/hadith/grades/azami/<الكتاب>.json = {"src":…, "g": {رقم: [الحكم، "المجلد:الصفحة"]}}
الاستعمال: python3 tools/hadith-azami.py [--stats]
"""
import json, os, re, sys, collections

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
K = os.path.join(ROOT, "data", "hadith", "k")
OUT = os.path.join(ROOT, "data", "hadith", "grades", "azami")
VOLS = [os.path.join(ROOT, "vols", "jamikamil-v%02d.json" % i) for i in range(1, 13)]

AR2EN = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")
DIA = re.compile("[\u064B-\u065F\u0670\u0640\u200E\u200F]")  # التشكيل والتطويل دون الأرقام الهندية (٠-٩ تقع بين ً وٰ)
# أسماء الكتب كما يكتبها المؤلف (بعد حذف التشكيل)، والمعرّف في data/hadith/k
BOOK = [("ابن ماجه", "ibnmajah"), ("أبو داود", "abudawud"), ("ابو داود", "abudawud"), ("أبي داود", "abudawud"),
        ("الترمذي", "tirmidhi"), ("النسائي", "nasai"), ("البخاري", "bukhari"), ("مسلم", "muslim"),
        ("الدارمي", "darimi"), ("ابن خزيمة", "ibnkhuzayma"), ("ابن حبان", "ibnhibban"), ("ابن الجارود", "ibnjarud")]
REF = re.compile(r"(%s)([^()\d٠-٩\n]{0,45})\(\s*([\d٠-٩]{1,5})\s*\)" % "|".join(re.escape(b) for b, _ in BOOK))
SKIP_MID = re.compile(r"الكبرى|عمل اليوم|العلل|الشمائل|التاريخ|الأدب المفرد|خلق أفعال|جزء|القراءة|التفسير|المسند|الأوسط|الصغير|الكبير|/")
GRADE_LINE = re.compile(r"^\s*(صحيح لغيره|حسن لغيره|صحيح الإسناد|حسن الإسناد|إسناده صحيح|إسناده حسن|متفق عليه|صحيح|حسن)\s*[:؛،]\s*(?:رواه|أخرجه|متفق|رواها)")
WEAK = re.compile(r"(لا يصح|ولا يصح|لا يثبت|ولا يثبت|إسناده ضعيف|ضعيف جدا|ضعيف جدًا|منكر|موضوع|باطل|لا أصل له|معلول|ضعيف)")
QUOTE = re.compile(r"[\"«]([^\"«»]{12,600})[\"»]")
NORM_A = re.compile("[أإآٱ]")


def nz(s):
    s = NORM_A.sub("ا", DIA.sub("", s or "")).replace("ى", "ي").replace("ة", "ه")
    return re.sub(r"[^ء-ي ]+", " ", s).split()


def sim(src_tokens, kmatn):
    w = [x for x in nz(kmatn) if len(x) > 2][:14]
    if len(w) < 3:
        return 0
    return sum(1 for x in w if x in src_tokens) / len(w)


def refs(par):
    out = []
    p = DIA.sub("", par)
    for m in REF.finditer(p):
        name, mid, num = m.group(1), m.group(2), m.group(3)
        if SKIP_MID.search(mid):
            continue
        key = dict(BOOK)[name]
        out.append((key, int(num.translate(AR2EN))))
    return out


def entries():
    """كل موضع حكم في الجامع: (الحكم، المراجع، ألفاظ الحديث، الموضع)"""
    for vi, vp in enumerate(VOLS, 1):
        if not os.path.exists(vp):
            continue
        P = json.load(open(vp, encoding="utf-8"))["pages"]
        cur, cur_at = "", None
        for pi, pg in enumerate(P, 1):
            body = re.split(r"^\s*_{4,}\s*$", pg or "", flags=re.M)[0]
            for par in [x.strip() for x in body.split("\n") if x.strip()]:
                at = "jamikamil-v%02d:%d" % (vi, pi)
                if par.startswith("•"):
                    cur, cur_at = par, at
                    continue
                gm = GRADE_LINE.match(DIA.sub("", par))
                if gm and cur:
                    g0 = gm.group(1)
                    yield ("صحيح (متفق عليه)" if g0 == "متفق عليه" else g0), refs(par), set(nz(cur)), cur_at
                    continue
                if WEAK.search(DIA.sub("", par)) and re.search(r"رواه|أخرجه", par):
                    q = " ".join(QUOTE.findall(par)) or ""
                    if len(nz(q)) >= 5:
                        w = WEAK.search(DIA.sub("", par)).group(1)
                        g = "لا يصح" if w in ("لا يصح", "ولا يصح", "لا يثبت", "ولا يثبت", "معلول") else w.replace("جدا", "جدًا").replace("جدًًا", "جدًا")
                        yield "ضعيف (" + g + ")" if g not in ("ضعيف",) and not g.startswith("ضعيف") else g, refs(par), set(nz(q)), at


def load_k(b):
    p = os.path.join(K, b + ".json")
    if not os.path.exists(p):
        return None, None
    items = json.load(open(p, encoding="utf-8"))["items"]
    M = {}
    for i in range(0, len(items), 500):
        mp = os.path.join(K, b, "m%d.json" % (i // 500))
        if os.path.exists(mp):
            M.update(json.load(open(mp, encoding="utf-8")))
    by = {}
    for x in items:
        n = x[0]
        if isinstance(n, float) and n.is_integer():
            n = int(n)
        if isinstance(n, int):
            by[n] = M.get(str(x[0])) or x[6] or ""
    return items, by


def main():
    E = list(entries())
    books = sorted({k for _, rs, _, _ in E for k, _ in rs})
    os.makedirs(OUT, exist_ok=True)
    stat = collections.Counter()
    for b in books:
        items, by = load_k(b)
        if not by:
            stat["بلا نسخة: " + b] += 1
            continue
        out, miss = {}, 0
        for g, rs, toks, at in E:
            for kb, n in rs:
                if kb != b:
                    continue
                best, bs = None, 0
                weak = g.startswith("ضعيف") or g == "لا يصح"
                # التضعيف يُذكر عرضًا وقد يخص لفظًا أو طريقًا: لا يُقبل إلا بالرقم نفسه وتطابق أعلى، فلا ينتقل إلى حديث مجاور
                for d in ((0,) if weak else (0, -1, 1, -2, 2, -3, 3, -5, 5, -8, 8)):
                    m = by.get(n + d)
                    if m is None:
                        continue
                    s = sim(toks, m)
                    if s > bs:
                        best, bs = n + d, s
                    if bs >= 0.8:
                        break
                if best is None or bs < (0.75 if weak else 0.6):
                    miss += 1
                    continue
                k = str(best)
                # الأقوى أولًا: حكم الحديث المسند في الجامع مقدَّم على ذكره عرضًا
                if k not in out or (out[k][0].startswith("ضعيف") or out[k][0] == "لا يصح") and not (g.startswith("ضعيف") or g == "لا يصح"):
                    out[k] = [g, at]
        json.dump({"src": "الجامع الكامل في الحديث الصحيح الشامل، للشيخ محمد ضياء الرحمن الأعظمي (jamikamil)، بعد مطابقة لفظ الحديث بنسخة المكتبة",
                   "g": out}, open(os.path.join(OUT, b + ".json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        c = collections.Counter(v[0] for v in out.values())
        print(f"{b}: بأحكام {len(out)} (لم يتطابق {miss}) — " + "، ".join(f"{k} {v}" for k, v in c.most_common(6)))
    print("مواضع الحكم في الجامع:", len(E))


if __name__ == "__main__":
    main()
