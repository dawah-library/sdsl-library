#!/usr/bin/env python3
"""روابط قسم الحديث من نصوص المكتبة نفسها:
١) موضع شرح كل حديث في شرحه المشهور الموجود في المكتبة: البخاري ← فتح الباري لابن حجر (وابن رجب)، مسلم ← المنهاج للنووي،
   أبو داود ← عون المعبود، الترمذي ← تحفة الأحوذي، الموطأ ← الاستذكار، بلوغ المرام ← سبل السلام، الأربعون ← جامع العلوم والحكم.
   الطريقة: مقاطع رباعية الكلمات من متن الحديث تُطلب في صفحات الشرح، وتُختار الصفحة الأكثر اتفاقًا مع مراعاة ترتيب الشرح للكتاب.
٢) التخريج من كتب السنة في المكتبة: مواضع الحديث نفسه في الكتب الأخرى (اتفاق المقاطع بين المتون).
٣) فهرس بدايات المتون (links/_tx) لفتح نتيجة البحث في موضعها من القسم.
المخرج: data/hadith/links/<الكتاب>.json = {رقم الحديث أو معرّفه: {"sh": [[ملف المجلد، صفحة]…], "t": [[كتاب، رقم]…]}}"""
import json, math, os, re, glob, collections
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); H = os.path.join(ROOT, "data", "hadith"); OUT = os.path.join(H, "links")
SH = {"bukhari": ["fathbari", "tawdihmulaqqin", "fathbarirajab", "alamhadith"], "muslim": ["nawawimuslim", "mufhim"], "abudawud": ["awnmabud", "maalimsunan", "tahdhibsunan", "fathwadud"],
      "tirmidhi": ["tuhfaahwadhi", "aridatahwadhi", "sinditirmidhi"], "nasai": ["suyutinasai", "sindinasai"], "ibnmajah": ["sindiibnmajah"], "musnadahmad": ["sindimusnad"],
      "muwatta": ["istidhkar", "qabas", "masalik"], "bulugh": ["subulsalam"], "arbain": ["jamiulum"]}  # الشروح التي لم تُستورد بعد تُتجاوز (data/turathio-queue.json)
DIA = re.compile(r"[ؐ-ًؚ-ٰٟۖ-ۭـ]")
STOPW = set("صلى الله عليه وسلم رسول النبي قال قالت عن في من على أن إن ان ما لا يا ثم أو او".split())
def words(s):
    s = DIA.sub("", s or "")
    # «ﷺ» و«﵁» في نسخ الشاملة المشكولة مقابل «صلى الله عليه وسلم» و«رضي الله عنه» في الشروح: تُحذف الصيغتان معًا لتتطابق المقاطع
    s = re.sub(r"صلى الله عليه(?: وعلى آله| وآله)?(?: وسلم)?|رضي الله عن(?:ه|ها|هما|هم)|[\uFDFA\uFD40-\uFD4F\uFDFB]", " ", s)
    s = re.sub("[أإآٱ]", "ا", s).replace("ى", "ي").replace("ة", "ه").replace("ؤ", "و").replace("ئ", "ي")
    return [w for w in re.sub(r"[^ء-ي ]", " ", s).split() if len(w) > 1]
def sh(ws, k=4): return {hash(" ".join(ws[i:i + k])) for i in range(len(ws) - k + 1) if not all(w in STOPW for w in ws[i:i + k])}
def matns():
    """(كتاب، رقم) ← المتن، من كتب السنة الثمانية والمختارات الثلاث"""
    out = {}
    for f in sorted(glob.glob(os.path.join(H, "k", "*.json"))):
        b = os.path.basename(f)[:-5]
        if b.startswith("_"): continue
        for m in sorted(glob.glob(os.path.join(H, "k", b, "m*.json"))):
            for n, t in json.load(open(m, encoding="utf-8")).items(): out[(b, n)] = t
    for b in ("arbain", "riyad", "bulugh"):
        p = os.path.join(H, b + ".json")
        if os.path.exists(p):
            for i, x in json.load(open(p, encoding="utf-8")).items(): out[(b, i)] = x.get("m") or ""
    return out
def vols(bid): return sorted(glob.glob(os.path.join(ROOT, "vols", bid + "-v*.json"))) or ([os.path.join(ROOT, "data", "books", bid + ".json")] if os.path.exists(os.path.join(ROOT, "data", "books", bid + ".json")) else [])
FILL = {"tawdihmulaqqin"}  # شرح يتتبع البخاري حديثًا حديثًا بترتيبه، فموضع الحديث بين موضعي جاريه
def fill(order, M, R, sb, pos, TXT):
    """المتون القصيرة لا تكفيها المقاطع الرباعية: تُطلب كلماتها الدالة بين موضعي الحديثين قبلها وبعدها (٦٠ صفحة فأقل).
    القياس على ٨٠٠ حديث معلوم الموضع (٢٧ ديسمبر ٢٠٢٦): ٩٤٪ في الصفحة نفسها أو جارتها."""
    N = len(pos); df = collections.Counter(w for t in TXT for w in t); at = {p: i for i, p in enumerate(pos)}
    loc = [next((at[(v, p)] for v, p in (R.get(str(k[1])) or {}).get("sh", []) if v.startswith(sb + "-")), None) for k in order]; n = 0
    for i, k in enumerate(order):
        if loc[i] is not None: continue
        a = next((x for x in reversed(loc[max(0, i - 8):i]) if x is not None), None); z = next((x for x in loc[i + 1:i + 9] if x is not None), None)
        if a is None or z is None or not 0 <= z - a <= 60: continue
        W = {w: math.log(N / (1 + df[w])) for w in words(M[k].split(" [")[0])[:40] if w not in STOPW}
        if len(W) < 2: continue
        sc = lambda P: sum(v for w, v in W.items() if w in TXT[P]); P = max(range(a, min(z + 2, N)), key=sc)
        if sc(P) >= max(8, 0.7 * sum(W.values())): R.setdefault(str(k[1]), {}).setdefault("sh", []).append(list(pos[P])); n += 1
    return n
def main():
    M = matns(); print("متون:", len(M))
    S = {k: sh(words(t)[:60]) for k, t in M.items()}
    # المقاطع الشائعة لا تميّز. وتكرار المقطع في كتب كثيرة هو التخريج نفسه لا الشيوع (بعد إضافة المسند والسنن الكبرى وغيرها،
    # ١٣ نوفمبر، هبطت مواضع شرح الترمذي من ٢٣٥٤ إلى ٧٠٥ بالمقياس القديم: أكثر من ٤٠ موضعًا في الكل)؛ فالشائع ما تكرر كثيرًا في كتاب واحد.
    dfb = collections.Counter((x, k[0]) for k, v in S.items() for x in v)
    common = {x for (x, b), c in dfb.items() if c > int(os.environ.get("HL_BOOK_DF", "12"))}
    S = {k: {x for x in v if x not in common} for k, v in S.items()}
    res = collections.defaultdict(dict)
    # ١) مواضع الشرح
    for b, sbooks in SH.items():
        keys = [k for k in M if k[0] == b]
        if not keys: continue
        want = collections.defaultdict(list)
        for k in keys:
            for x in S[k]: want[x].append(k)
        for sb in sbooks:
            hits = collections.defaultdict(collections.Counter); pos = []; TXT = []
            for vf in vols(sb):
                vid = os.path.basename(vf)[:-5]
                for i, pg in enumerate(json.load(open(vf, encoding="utf-8")).get("pages") or []):
                    if not isinstance(pg, str): continue
                    P = len(pos); pos.append((vid, i + 1))
                    if sb in FILL: TXT.append(set(words(pg)))
                    for x in sh(words(pg)):
                        for k in want.get(x, ()): hits[k][P] += 1
            prev, n = -1, 0
            order = sorted(keys, key=lambda k: (float(k[1]) if re.match(r"^[\d.]+$", str(k[1])) else 0, str(k[1])))
            for k in order:
                c = hits.get(k)
                if not c: continue
                best = max(c.values())
                if best < 3: continue
                cand = sorted(P for P, v in c.items() if v >= max(3, best * 0.6))
                after = [P for P in cand if P >= prev - 30]
                P = after[0] if after else max(c, key=c.get)
                prev = max(prev, P); n += 1
                res[b].setdefault(str(k[1]), {}).setdefault("sh", []).append(list(pos[P]))
            print(b, "←", sb, ":", n, "من", len(keys))
            if sb in FILL: print("   وبين الجارين:", fill(order, M, res[b], sb, pos, TXT), "حديثًا")
    # ٢) التخريج من الكتب الأخرى
    inv = collections.defaultdict(list)
    for k, v in S.items():
        for x in v: inv[x].append(k)
    nt = 0
    for k, v in S.items():
        if len(v) < 3: continue
        c = collections.Counter(o for x in v for o in inv[x] if o[0] != k[0])
        per = {}
        for o, cnt in c.items():
            if cnt >= max(4, len(v) * 0.3) and cnt > per.get(o[0], (None, 0))[1]: per[o[0]] = (o, cnt)
        if per:
            res[k[0]].setdefault(str(k[1]), {})["t"] = [[o[0], o[1]] for o, _ in sorted(per.values(), key=lambda z: -z[1])]; nt += 1
    print("أحاديث لها تخريج:", nt)
    os.makedirs(OUT, exist_ok=True)
    # ٣) فهرس بدايات المتون لربط نتائج البحث (ومنها الموسوعة الحديثية) بموضع الحديث في القسم: مفتاحه أول ثلاث كلمات
    TX = collections.defaultdict(lambda: collections.defaultdict(list))
    for k, t in M.items():
        w = words(t)
        for off in (0, 1):
            if len(w) >= off + 3:
                key = " ".join(w[off:off + 3]); TX[key[:1]][key].append([k[0], k[1]])
    os.makedirs(os.path.join(OUT, "_tx"), exist_ok=True)
    for c, d in TX.items(): json.dump({k: v[:12] for k, v in d.items()}, open(os.path.join(OUT, "_tx", "%04x.json" % ord(c)), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    for b, d in res.items(): json.dump(d, open(os.path.join(OUT, b + ".json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
if __name__ == "__main__":
    main()
