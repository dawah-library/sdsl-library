#!/usr/bin/env python3
"""حفظ تشكيل متون الأحاديث عند إعادة توليدها.

tools/kutub.py يعيد استخراج المتون من نصوص الكتب بعد كل استيراد، فكان يكتب المتن المجرد فوق المشكول (٤ ديسمبر ٢٠٢٦: ضاع
تشكيل أكثر من ٢٠٠ ألف متن، وبقي السجل يعدّها مكتملة). هنا: يُبقى المشكول إذا طابق حروفَ المتن الجديد حرفًا بحرف، وإلا فالجديد.
الاستعادة من نسخة قديمة: python3 tools/hadith_keep.py --restore <مجلد فيه <كتاب>__m<i>.json>
"""
import collections, glob, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); K = os.path.join(ROOT, "data", "hadith", "k")
DIA = re.compile(r"[ً-ْٰ]")


def ratio(t):
    ar = len(re.findall(r"[ء-ي]", t or "")); return len(DIA.findall(t or "")) / ar if ar else 1


def skel(t):
    """الحروف والأرقام والرموز وعلامات الترقيم كلها؛ لا يُتسامح إلا في الحركات والتطويل والفراغ."""
    return re.sub(r"\s+", "", DIA.sub("", (t or "").replace("ـ", "")))


def index(texts):
    """المشكول وحده: هيكله ← أكمل نسخه تشكيلًا."""
    out = {}
    for t in texts:
        if t and ratio(t) >= 0.3:
            s = skel(t)
            if s not in out or ratio(t) > ratio(out[s]): out[s] = t
    return out


def keep(new, idx):
    """المتن المشكول المطابق للجديد حرفًا بحرف، أو الجديد كما هو."""
    return idx.get(skel(new), new) if new and ratio(new) < 0.3 else new


def load(book, kinds="m", base=K, sep="/"):
    """قيم أجزاء الكتاب المحفوظة (m المتون، l المطالع)."""
    vals = []
    for kd in kinds:
        for f in glob.glob(os.path.join(base, "%s%s%s[0-9]*.json" % (book, sep, kd))):
            with open(f, encoding="utf-8") as h: vals += json.load(h).values()
    return vals


def restore(old):
    n = collections.Counter()
    for d in sorted(glob.glob(os.path.join(K, "*", ""))):
        b = os.path.basename(d.rstrip("/"))
        for kd in "ml":
            idx = index(load(b, kd, old, "__"))
            for f in glob.glob(os.path.join(d, kd + "[0-9]*.json")):
                M = json.load(open(f, encoding="utf-8")); N = {k: keep(v, idx) for k, v in M.items()}
                c = sum(M[k] != N[k] for k in M); n[b + " " + kd] += c
                if c: json.dump(N, open(f, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("استُعيد تشكيل", sum(n.values()), "نصًّا:", dict(n))


if __name__ == "__main__":
    if len(sys.argv) == 3 and sys.argv[1] == "--restore": restore(sys.argv[2])
    else: print(__doc__)
