#!/usr/bin/env python3
"""تصحيح وترتيب أرقام صفحات الكتب المستجلَبة آليًّا (توجيه المالك 52390409، ٣ ديسمبر ٢٠٢٦).

المرجعية: ترقيم الطبعة المطبوعة كما ورد في المصدر (OpenITI PageV..P.. → لصائق «جN صM»، وإسلام ويب [ ص: N ]).
المبدأ: اللصيقة تصف الطبعة لا تُعيد ترقيمها — الفجوات في ترقيم المصدر تُترك (قد تكون سقوطًا في الأصل)،
والشذوذ الذي لا يُحسم بلا مرجع يُعلَّم للمراجعة ولا يُخمَّن.

الإصلاحات الآمنة آليًّا:
  ١) توحيد الصيغة: «ج 8 ص 3»/«ج8: ص3»/أرقام عربية-هندية → «ج8 ص3» (الأرقام نفسها لا تتغير).
  ٢) التكرار المتتالي للصيقة نفسها (صفحة طويلة قُسّمت في المصدر) → «ج8 ص3 أ»، «ج8 ص3 ب» ...
  ٣) كتب إسلام ويب: بناء اللصائق من علامة [ ص: N ] الأولى في الصفحة (ترقيم الطبعة) بدل ترتيب الموقع.
يُعلَّم للمراجعة (data/qa/pagelabels.json): تكرار غير متتالٍ، ترتيب غير تصاعدي، لصيقة غير مفهومة.

الاستخدام: python3 tools/page-labels.py          (تدقيق + تقرير فقط)
           FIX=1 python3 tools/page-labels.py     (تطبيق الإصلاحات الآمنة + التقرير)
"""
import json, os, re, sys, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
FIX = os.environ.get("FIX") == "1"
AR = "٠١٢٣٤٥٦٧٨٩"
RX = re.compile(r"^(?:ج\s*([0-9٠-٩]+)\s*)?ص\s*:?\s*([0-9٠-٩]+)\s*([أ-ت])?$")
SUF = "أبتثجحخدذرزسشصضطظعغفقكلمنهوي"


def asc(s): return "".join(str(AR.index(c)) if c in AR else c for c in s)


def parse(lbl):
    m = RX.match((lbl or "").strip())
    if not m: return None
    return (int(asc(m.group(1))) if m.group(1) else 0, int(asc(m.group(2))), m.group(3) or "")


def fmt(v, p, s=""):
    return ("ج%d " % v if v else "") + "ص%d" % p + ((" " + s) if s else "")


def book_path(bid):
    for base in ("data/books/%s.json", "vols/%s.json"):
        p = os.path.join(ROOT, base % bid)
        if os.path.exists(p): return p
    return None


def main():
    cat = json.load(open(os.path.join(DATA, "catalog.json"), encoding="utf-8"))
    auto = [b for b in cat["books"] if b.get("openiti") or b.get("shamela") or b.get("iw")]
    rep = {"at": datetime.datetime.utcnow().strftime("%Y-%m-%d %H:%M UTC"), "books": len(auto),
           "fixed": {}, "review": {}, "gaps_faithful": 0, "clean": 0}
    iwmark = re.compile(r"\[\s*ص\s*:\s*([0-9٠-٩]+)\s*\]")
    for b in auto:
        bid = b["id"]; p = book_path(bid)
        if not p: continue
        d = json.load(open(p, encoding="utf-8"))
        pages = d.get("pages") or []; pl = list(d.get("pl") or [])
        if len(pl) < len(pages): pl += [""] * (len(pages) - len(pl))
        fixes = []
        # (٣) إسلام ويب: اللصيقة من علامة الطبعة داخل النص
        if b.get("iw"):
            for i, t in enumerate(pages):
                m = iwmark.search(t or "")
                if m:
                    want = fmt(0, int(asc(m.group(1))))
                    if pl[i] != want: pl[i] = want; fixes.append("pl من علامة الطبعة")
            fixes = ["pl من علامة الطبعة"] if fixes else []
        # (١) توحيد الصيغة
        parsed = [parse(x) for x in pl]
        unparsed = [i for i, x in enumerate(parsed) if x is None and (pl[i] or "").strip()]
        for i, x in enumerate(parsed):
            if x and pl[i] != fmt(*x): pl[i] = fmt(*x); fixes.append("توحيد صيغة")
        # (٠) «ج0 ص0» ليست لصيقة طبعة بل موضع ناقص في المصدر؛ عرضها يقرّ «في المطبوع» زورًا ← تُزال (يسقط العرض إلى «ص i»)
        missing = 0
        for i, x in enumerate(parsed):
            if x and x[0] == 0 and x[1] == 0:
                if pl[i] != "": pl[i] = ""; fixes.append("إزالة لصيقة صفرية زائفة")
                parsed[i] = None; missing += 1
        # (٢) التكرار المتتالي → أ/ب/ج
        seq = [x for x in parsed]
        i = 0; dup_non = 0
        while i < len(seq):
            if seq[i] is None: i += 1; continue
            j = i
            while j + 1 < len(seq) and seq[j + 1] == seq[i]: j += 1
            if j > i:
                base = fmt(seq[i][0], seq[i][1])
                for k in range(i, j + 1): pl[k] = base + " " + (SUF[k - i] if k - i < len(SUF) else "(%d)" % (k - i + 1))
                fixes.append("تكرار متتالٍ ← أ/ب")
                for k in range(i, j + 1): seq[k] = None  # عولج: لا يدخل في فحص الترتيب
            i = j + 1
        # تكرار غير متتالٍ
        seen = {}
        for i, x in enumerate(seq):
            if x is None: continue
            if x in seen: dup_non += 1
            seen.setdefault(x, i)
        # الشذوذ للمراجعة
        issues = []
        if unparsed: issues.append("لصيقة غير مفهومة: %d (مثال: %s)" % (len(unparsed), pl[unparsed[0]][:30]))
        if dup_non: issues.append("تكرار غير متتالٍ: %d" % dup_non)
        s2 = [x for x in seq if x is not None]
        nonmono = sum(1 for i in range(len(s2) - 1) if s2[i + 1] < s2[i])
        if nonmono: issues.append("ترتيب غير تصاعدي في %d موضعًا" % nonmono)
        gaps = sum(1 for i in range(len(s2) - 1) if s2[i+1][0] == s2[i][0] and 1 < s2[i+1][1] - s2[i][1] <= 20)
        if gaps: rep["gaps_faithful"] += 1
        if fixes:
            rep["fixed"][bid] = sorted(set(fixes))
            if FIX:
                d["pl"] = pl[:len(pages)]
                json.dump(d, open(p, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        if missing: rep["fixed"].setdefault(bid, []).append("لصائق صفرية أُزيلت: %d" % missing) if not FIX else None
        if issues: rep["review"][bid] = issues
        if not fixes and not issues: rep["clean"] += 1
    # سجل الضابط الموثق لكل كتاب (52410593): لا كتاب بلا حال مبيَّن — مثبت اللصائق / جزئي / مؤجل بعلم وسبب ومسار
    iw_shared = set()
    try:
        iwl = json.load(open(os.path.join(ROOT, "tools", "islamweb-list.json"), encoding="utf-8"))
        iw_shared = set(iwl.get("shared_sets") or [])
    except Exception: pass
    anchor = {"at": rep["at"], "note": "حال ضابط النص والصفحات لكل كتاب مستجلَب (52410593): anchored=لصائق طبعة مثبتة، partial=ناقصة، deferred=مؤجل بعلم وسبب", "books": {}}
    for b in auto:
        bid = b["id"]; p = book_path(bid)
        if not p: continue
        d = json.load(open(p, encoding="utf-8"))
        pl = d.get("pl") or []; n = len(d.get("pages") or [])
        real = sum(1 for x in pl if x and not x.startswith("ج0 ص0"))
        st = "anchored" if n and real / n >= 0.95 else ("partial" if real else "deferred")
        ent = {"st": st, "real": real, "n": n}
        if st != "anchored":
            sid = b.get("set") or bid
            if sid in iw_shared or bid in iw_shared: ent["path"] = "اعتماد/تصحيح من إسلام ويب (مسار أ/ب)"
            else: ent["path"] = "ينتظر مرجع طبعة (مصورة مطابقة أو مصدر دقيق الترقيم)"
            ent["why"] = "لصائق %d من %d صفحة" % (real, n)
        if bid in rep["review"]: ent["review"] = rep["review"][bid]
        anchor["books"][bid] = ent
    anchor["summary"] = {"anchored": sum(1 for v in anchor["books"].values() if v["st"] == "anchored"),
                         "partial": sum(1 for v in anchor["books"].values() if v["st"] == "partial"),
                         "deferred": sum(1 for v in anchor["books"].values() if v["st"] == "deferred")}
    os.makedirs(os.path.join(DATA, "qa"), exist_ok=True)
    json.dump(rep, open(os.path.join(DATA, "qa", "pagelabels.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    json.dump(anchor, open(os.path.join(DATA, "qa", "pageanchor.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("الكتب:", rep["books"], "| سليم:", rep["clean"], "| أُصلح آليًّا:", len(rep["fixed"]),
          "| للمراجعة:", len(rep["review"]), "| فجوات أصلية (تُركت):", rep["gaps_faithful"])


if __name__ == "__main__":
    main()
