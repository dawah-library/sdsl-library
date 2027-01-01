"""كتاب الإيمان من ملفه الأصلي (data/sharh/iman-pdf.json، ق-٩٤) بالصورة التي يقرؤها tools/burhami_sharh.py.

أسانيد مسلم التي في الحاشية تُترك لأنها في الصلب بنسخة المكتبة؛ وأرقام أكثرها ساقطة من صلب الملف أصلًا (كانت على عناوين بخط مزخرف).
وما بقي بلا رقم من كلام الشيخ يُوضع بالعبارة التي قبله في data/sharh/iman-ref.json: {"الصفحة/الرقم": "آخر كلمات قبل موضعه"}،
أو "الصفحة السابقة:العبارة"، أو "+" لما هو تتمة التعليق الذي قبله (حاشية داخل النقل الطويل).
"""
import json, os, re
from burhami_align import norm
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MK = re.compile("[\u064b-\u0652\u0670]"); JUNK = re.compile("[\ue000-\uf8ff]")
ISN = re.compile(r"[\s\-–«(]*(?:ح |قال مسلم |قال )?و?(?:حدثن|أخبرن|اخبرن)|قال أبو الحسين مسلم بن الحجاج|قال ابن شهاب حدثن|قال مسلم قرأت على")


def isnad(L): return bool(ISN.match(MK.sub("", " ".join(L))))


def load():
    P = json.load(open(os.path.join(ROOT, "data/sharh/iman-pdf.json"), encoding="utf-8"))["pages"]
    f = os.path.join(ROOT, "data/sharh/iman-ref.json"); REF = json.load(open(f, encoding="utf-8")) if os.path.exists(f) else {}
    D, lost = [], []
    for pi, pg in enumerate(P):
        b = []
        for l in pg["b"].split("\n"):
            w, r = [], {}
            if JUNK.search(l) and len(JUNK.findall(l)) > .3 * len(l.replace(" ", "")): l = " ".join(re.findall(r"\(\d+\)", l))  # عنوان بخط مزخرف لا يُفك
            for x in l.split():
                m = re.fullmatch(r"\((\d{1,2})\)", x)
                if m: r.setdefault(len(w) - 1, []).append(int(m[1]))
                else: w.append(JUNK.sub("", x)) if JUNK.sub("", x) else None
            if w or r: b.append({"f": "", "w": w, "r": r})
        n = []; drop = []; last = D[-1]["_isn"] if D else False
        for k, t in pg["n"]:
            L = [x for x in (re.sub(r"_{3,}", " ", y).strip() for y in t.split("\n")) if x] or [""]
            if REF.get("%d/%s" % (pi + 1, k)) == "+" or k is not None and k in [x for x, _ in n]:  # رقم مكرر في الصفحة: حاشية داخل نقل
                L = ["- [%d] " % k + L[0]] + L[1:]
                if n: n[-1][1] += L
                else: n.append([None, L])
                continue
            if k is None:
                if not last: n.append([None, L])
                continue
            last = isnad(L)
            if last: drop.append(k)
            else: n.append([k, L])
        ks = [k for k, _ in n if k is not None]; seen = []
        for p in b:
            for i in sorted(p["r"]):
                keep = []
                for k in p["r"][i]:
                    if k in ks and k not in seen: keep.append(k); seen.append(k)
                    elif k not in drop: lost.append((pi + 1, k, "رقم بلا تعليق", " ".join(p["w"][max(0, i - 6):i + 1]), (p, i)))
                p["r"][i] = keep
            p["r"] = {i: v for i, v in p["r"].items() if v}
        for k in ks:
            if k in seen: continue
            a = REF.get("%d/%d" % (pi + 1, k))
            B = b
            if a and ":" in a: q, a = a.split(":"); B = D[int(q) - 1]["b"]
            H = [(p, i) for p in B for i in range(len(p["w"])) if a and norm(p["w"][i]) and norm(" ".join(p["w"][max(0, i - 14):i + 1]))[-len(norm(a)):] == norm(a)]
            if len(H) == 1: p, i = H[0]; p["r"].setdefault(i, []).append(k); p["r"][i].sort()
            else: lost.append((pi + 1, k, "تعليق بلا رقم (%d)" % len(H), dict((x, y) for x, y in n if x is not None)[k][0][:160]))
        # الرقم آخر الصفحة وتعليقه أول التي تليها
        if lost and len(lost) > 1:
            for x in [x for x in lost if x[2] == "رقم بلا تعليق" and x[0] == pi]:
                y = next((y for y in lost if y[0] == pi + 1 and y[1] == x[1] and y[2].startswith("تعليق بلا رقم")), None)
                if y: p, i = x[4]; p["r"].setdefault(i, []).append(x[1]); lost.remove(x); lost.remove(y)
        D.append({"b": [p for p in b if p["w"] or p["r"]], "n": n, "_isn": last})
    return D, lost


if __name__ == "__main__":
    D, lost = load(); print("تعليقات", sum(k is not None for g in D for k, _ in g["n"]), "لم يُعرف موضعه أو زائد", len(lost))
    for x in lost: print(*x[:4])
