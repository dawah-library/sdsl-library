#!/usr/bin/env python3
"""كاشف الأسئلة المشوهة في «سؤال وجواب من الكتب» (البند ٧٧ من «ما بقي من أفكار المكتبة»، ديسمبر ٢٠٢٦).

بلا نموذج لغوي ولا حصة: قواعد ثابتة تكشف بقايا القراءة الآلية الرديئة في السؤال أو الجواب
(رموز دخيلة داخل الكلمات، حروف لاتينية مخلوطة بالعربية، تكرار حرف أو رمز، كلمات مقطعة حرفًا حرفًا،
سؤال أقصر من أن يُفهم، جواب أقصر من أن يفيد أو مبتور بلا ختام).
ما يُكشف يُكتب في data/qa/_review.json بالحالة held («محجوز للمراجعة»): يُخفى عن القراء ويظهر للإدارة
في تبويب «🚩 علّمها التدقيق» بسبب الحجز، فتعتمده (ok) أو تصححه أو تخفيه نهائيًّا (hide).
لا يمس ما راجعته الإدارة أو المدقق الآلي (ok/hide/flag/تصحيح)، ولا يحذف شيئًا.

الاستعمال: python3 tools/qa-garbled.py [--dry] [--limit N]
"""
import json, os, re, sys, datetime, collections

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
QA = os.path.join(ROOT, "data", "qa")

AR = re.compile(r"[ء-ي]")
TASHKEEL = re.compile(r"[ً-ْٰـ]")
JUNK_IN_WORD = re.compile(r"[ء-ي][^\sء-ْٰـ۰-۹٠-٩.,،؛:!؟?()\[\]«»\"'\-–—/ﷺ﴾﴿*]+[ء-ي]")
LATIN_MIX = re.compile(r"[ء-ي][A-Za-z]|[A-Za-z][ء-ي]")
GLUED = re.compile(r"[ء-ي]ة[ء-ي]")  # تاء مربوطة في وسط الكلمة: كلمتان التصقتا (رأس صفحة أو غلاف أُخذ سؤالًا)
REPEAT = re.compile(r"(.)\1{4,}")
SPLIT_LETTERS = re.compile(r"(?:^|\s)(?:[ء-ي]\s){5,}")
QWORDS = re.compile(r"^(ما|ماذا|من|متى|أين|كيف|كم|لماذا|لم|هل|أي|أيّ|بم|علام|عم|فيم|اذكر|عرّف|عرف|بين|بيّن|وضح|وضّح|ما هو|ما هي)\b")
END_OK = re.compile(r"[.!؟?»\")\]﴾﴿ﷺ]\s*$|(?:عليه وسلم|تعالى|عنه|عنها|عنهم|أعلم|العالمين|آمين)\s*$")


def reasons(q, a):
    q, a = str(q or "").strip(), str(a or "").strip()
    out = []
    for name, t in (("السؤال", q), ("الجواب", a)):
        if not t:
            out.append(name + " فارغ"); continue
        plain = TASHKEEL.sub("", t)
        letters = [c for c in plain if not c.isspace()]
        if letters:
            ar = sum(1 for c in letters if AR.match(c)) / len(letters)
            if ar < 0.55:
                out.append(f"{name}: أغلب حروفه غير عربية")
        if len(JUNK_IN_WORD.findall(plain)) >= 2:
            out.append(f"{name}: رموز دخيلة داخل الكلمات")
        if LATIN_MIX.search(plain):
            out.append(f"{name}: حروف لاتينية ملتصقة بالعربية")
        if REPEAT.search(plain.replace("…", "").replace(".", "").replace("ـ", "")):
            out.append(f"{name}: تكرار حرف أو رمز")
        if SPLIT_LETTERS.search(plain):
            out.append(f"{name}: كلمات مقطعة حرفًا حرفًا")
    if GLUED.search(TASHKEEL.sub("", q)):
        out.append("السؤال: كلمات ملتصقة")
    pq = TASHKEEL.sub("", q)
    if q and len(pq) < 8:
        out.append("السؤال أقصر من أن يُفهم")
    pa = TASHKEEL.sub("", a)
    if a and len(pa.split()) < 4:
        out.append("الجواب أقصر من أن يفيد")
    elif a and len(pa) > 60 and not END_OK.search(pa) and re.search(r"[ء-ي]{2,}\s*[،,و]?\s*$", pa) and pa.rstrip()[-1:] in "،,و":
        out.append("الجواب مبتور بلا ختام")
    return out


def main():
    dry = "--dry" in sys.argv
    lim = int(sys.argv[sys.argv.index("--limit") + 1]) if "--limit" in sys.argv else 0
    rp = os.path.join(QA, "_review.json")
    rev = json.load(open(rp, encoding="utf-8")) if os.path.exists(rp) else {}
    today = datetime.date.today().isoformat()
    seen = held = cleared = 0
    why_c = collections.Counter()
    for fn in sorted(os.listdir(QA)):
        if fn.startswith("_") or not fn.endswith(".json"):
            continue
        try:
            d = json.load(open(os.path.join(QA, fn), encoding="utf-8"))
        except Exception:
            continue
        for it in d.get("items", []):
            iid = it.get("id")
            if not iid:
                continue
            seen += 1
            r = rev.get(iid) or {}
            if r and r.get("by") != "garble":  # ما راجعه الإنسان أو المدقق الآلي لا يُمس
                continue
            rs = reasons(r.get("q") or it.get("q"), r.get("a") or it.get("a"))
            if rs:
                if r.get("s") != "held" or r.get("why") != "؛ ".join(rs):
                    rev[iid] = {"s": "held", "why": "؛ ".join(rs), "by": "garble", "at": today}
                held += 1
                why_c.update(x.split(":")[0] if ":" in x else x for x in rs)
                if lim and held >= lim:
                    break
            elif r.get("by") == "garble":  # صُحح المصدر فزال سبب الحجز
                rev.pop(iid, None); cleared += 1
        if lim and held >= lim:
            break
    print(f"فُحص {seen} سؤالًا: محجوز للمراجعة {held}، وأُفرج عن {cleared} زال سببه.")
    for k, v in why_c.most_common():
        print(f"  {k}: {v}")
    if not dry:
        json.dump(rev, open(rp, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__":
    main()
