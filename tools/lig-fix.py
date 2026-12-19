#!/usr/bin/env python3
"""إصلاح عيب الحروف المقلوبة في نص مستخرج من طبقة PDF بخط مركّبات (لج/لح/لخ/لم/لأ/لى/ما/يح...): «اجلواب»→«الجواب»، «اململكة»→«المملكة»، «عىل»→«على»، «فكام»→«فكما».
القاعدة: تبديل حرفين متجاورين من قائمة أزواج محدودة، ولا يُقبل إلا إن صارت الكلمة كلمة معروفة في قاموس من كتب سليمة (تكرارها ≥ MINF) والكلمة الأصلية غير معروفة (تكرارها ≤ 1)، وبمرشح وحيد أرجح بوضوح.
لا يمس الكلمات المشكولة. كل تغيير يُسجَّل في مفتاح lgfix من ملف الكتاب (صفحة، قبل، بعد) فيمكن التراجع عنه.
الاستعمال: lig-fix.py <معرّف الكتاب> [--apply] ؛ القاموس: tools/lig-vocab.json (يُبنى بـ --build من كتب data/books السليمة)."""
import json, os, re, sys, glob, collections, itertools
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); D = os.path.join(ROOT, "data")
VOC = os.path.join(ROOT, "tools", "lig-vocab.json")
AR = re.compile(r"[\u0621-\u064A]+"); DIAC = re.compile(r"[\u064B-\u065F\u0670\u0640]")
SUSPECT = {"p9d1f88df", "p172e4efa", "p7d7be28c"}
PAIRS = {"جل", "حل", "خل", "مل", "ىل", "أل", "إل", "آل", "ام", "حي", "جي", "خي"}
MINF = int(os.environ.get("LF_MINF", "5"))


def build(n_books=120):
    c = collections.Counter(); k = 0
    for f in sorted(glob.glob(os.path.join(D, "books", "*.json"))):
        bid = os.path.basename(f)[:-5]
        if bid in SUSPECT: continue
        try: d = json.load(open(f, encoding="utf-8"))
        except Exception: continue
        pg = [t for t in (d.get("pages") or []) if isinstance(t, str)]
        if len(pg) < 30: continue
        txt = "\n".join(pg)
        if len(re.findall(r"(?:^|\s)ا(?:جل|حل|خل|مل)[\u0621-\u064A]{2,}", txt)) > 5: continue  # كتاب معيب
        for w in AR.findall(DIAC.sub("", txt)): c[w] += 1
        k += 1
        if k >= n_books: break
    json.dump({w: n for w, n in c.items() if n >= 5}, open(VOC, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("books", k, "vocab", len(c))


def cands(w):
    out = set()
    pos = [i for i in range(len(w) - 1) if (w[i] + w[i + 1]) in PAIRS]
    for r in (1, 2):
        for comb in itertools.combinations(pos, r):
            if r == 2 and comb[1] - comb[0] < 2: continue
            l = list(w)
            for i in comb: l[i], l[i + 1] = l[i + 1], l[i]
            out.add("".join(l))
    return out


def fix_token(w, V):
    if len(w) < 4 or V.get(w, 0) >= 1: return None
    cs = [(V.get(c, 0), c) for c in cands(w)]
    cs = sorted([x for x in cs if x[0] >= MINF], reverse=True)
    if not cs: return None
    if len(cs) > 1 and cs[0][0] < 3 * cs[1][0]: return None
    return cs[0][1]


def structural(w, V):
    """«ال» التعريف يخرج «ا+س+ل» (اململكة، املجزوءة): كلمة مجهولة تبدأ (بعد حرف عطف/جر واحد اختياريًا) بـ ا+[مجحخ]+ل وطولها ≥5 تُرجَّع إلى «ال+س»."""
    if V.get(w, 0) > 0: return None
    for pre in ("", "و", "ب", "ل", "ك", "ف"):
        if pre and not w.startswith(pre): continue
        r = w[len(pre):]
        if len(r) >= 5 and r[0] == "ا" and r[1] in "مجحخ" and r[2] == "ل":
            n = pre + "ال" + r[1] + r[3:]
            return n
    return None


def fix_text(t, V, log=None):
    def rep(m):
        w = m.group(0)
        if DIAC.search(t[m.end():m.end() + 1] or ""): return w  # كلمة مشكولة: لا تمس
        f = fix_token(w, V) or structural(w, V)
        if f and log is not None: log.append((w, f))
        return f or w
    return AR.sub(rep, t)


if __name__ == "__main__":
    if "--build" in sys.argv: build(); sys.exit()
    V = json.load(open(VOC, encoding="utf-8")); bid = sys.argv[1]
    f = os.path.join(D, "books", bid + ".json"); d = json.load(open(f, encoding="utf-8")); log = []; ch = 0
    for i, t in enumerate(d["pages"]):
        if not isinstance(t, str): continue
        lg = []; n = fix_text(t, V, lg)
        if n != t:
            ch += 1
            if "--apply" in sys.argv: d["pages"][i] = n; log.append([i + 1, [list(x) for x in lg]])
    print("صفحات تغيّرت:", ch)
    if "--apply" in sys.argv:
        d["lgfix"] = log; json.dump(d, open(f, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
