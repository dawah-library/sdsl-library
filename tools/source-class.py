#!/usr/bin/env python3
"""تصنيف كتب المكتبة بحسب جودة مصدر نصها (خطة ١٣ ديسمبر ٢٠٢٦، المرحلة الثالثة: «حصر الكتب حسب جودة مصدرها»).

الأصناف:
  رقمية أصلية   — نص منضَّد من مصدره (المكتبة الشاملة/turath.io للمكتبة العامة، أو ملف رقمي من الناشر/الموقع) لا يمر بالتحويل الضوئي.
  مصوّرة واضحة  — نص مستخرج من مصورة، وقياسه سليم: معدل الخطأ المقيس على المصورة ≤ ٣ لكل ألف كلمة (scan-verify)،
                  أو — إن لم يُقَس بعد — كلمات مجهولة ≤ ٢٪ وصفحات مشوهة ≤ ٣٪ وليس نصًّا خامًا من Tesseract.
  مصوّرة ضعيفة  — ما سوى ذلك من المصورات، ومنها «مصورة فقط» التي لم يُستخرج نصها.
  تفريغ صوتي     — نص مفرَّغ من درس مسموع (ليس مصورًا ولا مطبوعًا؛ جودته تُقاس بالمراجعة لا بالمصورة).

المدخلات: data/catalog.json، data/qa/scan-qa.json (tools/scan-qa.py)، data/qa/verify/*.json (tools/scan-verify.py)،
وdata/qa/book-usage.json اختياريًّا (عدد القراء لكل كتاب من جدول book_reads، أعداد مجمّعة بلا هويات).
المخرجات: data/qa/source-class.json، وdocs/source-quality.md (الجدول الكامل لكتب الدعوة، وأعداد المكتبة العامة،
وقائمة الأولوية لطلب النسخ الرقمية من الناشر: الأضعف جودة والأكثر استعمالًا أولًا).
التشغيل: python3 tools/source-class.py
"""
import json, os, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "data")


def jl(p, d=None):
    try: return json.load(open(p, encoding="utf-8"))
    except Exception: return d


def classify(q, ver):
    """يعيد (الصنف، السبب) لكتاب من كتب الدعوة بحسب سجل scan-qa ونتيجة المطابقة."""
    k = q.get("kind")
    if k == "digital": return "رقمية أصلية", "ملف رقمي منضَّد"
    if k == "tafrigh": return "تفريغ صوتي", "تفريغ درس مسموع"
    if k == "image" or not q.get("n"): return "مصوّرة ضعيفة", "مصورة فقط: لم يُستخرج نصها بعد"
    n = max(1, q.get("n") or 1); badp = len(q.get("bad") or []) / n * 100; unk = q.get("unk")
    if ver and ver.get("words"):
        r = ver.get("rate", 99)
        return ("مصوّرة واضحة" if r <= 3 else "مصوّرة ضعيفة"), "مقيس على المصورة: %.1f خطأ لكل ألف كلمة" % r
    why = []
    if q.get("raw"): why.append("نص خام من Tesseract")
    if unk is not None and unk > 2: why.append("كلمات مجهولة %.1f٪" % unk)
    if badp > 3: why.append("صفحات مشوهة %.0f٪" % badp)
    if why: return "مصوّرة ضعيفة", "، ".join(why) + " (لم تُقَس المطابقة بعد)"
    return "مصوّرة واضحة", "كلمات مجهولة %.1f٪، بلا تشوه يُذكر (لم تُقَس المطابقة بعد)" % (unk or 0)


def main():
    cat = jl(os.path.join(D, "catalog.json"), {})
    books = [b for b in cat.get("books", []) if not b.get("demo")]
    qa = {b["id"]: b for b in (jl(os.path.join(D, "qa", "scan-qa.json"), {}) or {}).get("books", [])}
    use = (jl(os.path.join(D, "qa", "book-usage.json"), {}) or {}).get("readers", {})
    vdir = os.path.join(D, "qa", "verify")
    out, rows = {}, []
    turath = 0
    for b in books:
        if b.get("col") == "turath":
            turath += 1; out[b["id"]] = {"c": "رقمية أصلية", "why": "نص منضَّد (المكتبة الشاملة/turath.io)"}; continue
        q = qa.get(b["id"])
        if not q:
            c, why = ("رقمية أصلية", "مقال أو نص رقمي") if b.get("type") == "article" else ("غير محصور", "لم يدخل حصر scan-qa")
        else:
            c, why = classify(q, jl(os.path.join(vdir, b["id"] + ".json")))
        r = {"c": c, "why": why, "t": b.get("title", ""), "n": b.get("n") or (q or {}).get("n") or 0,
             "score": (q or {}).get("score"), "readers": use.get(b["id"], 0)}
        out[b["id"]] = {"c": c, "why": why}; rows.append((b["id"], r))
    order = {"مصوّرة ضعيفة": 0, "مصوّرة واضحة": 1, "تفريغ صوتي": 2, "رقمية أصلية": 3, "غير محصور": 4}
    rows.sort(key=lambda x: (order.get(x[1]["c"], 9), -x[1]["readers"], x[1]["score"] if x[1]["score"] is not None else -1))
    cnt = {}
    for _, r in rows: cnt[r["c"]] = cnt.get(r["c"], 0) + 1
    today = datetime.date.today().isoformat()
    json.dump({"date": today, "counts_dawah": cnt, "turath_digital": turath, "books": out}, open(os.path.join(D, "qa", "source-class.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=0)

    weak = [(i, r) for i, r in rows if r["c"] == "مصوّرة ضعيفة"]
    weak.sort(key=lambda x: (-x[1]["readers"], x[1]["score"] if x[1]["score"] is not None else -1, -x[1]["n"]))
    L = ["# حصر الكتب حسب جودة مصدر النص", "",
         "> يولّده `tools/source-class.py` من حصر الجودة (`tools/scan-qa.py`) والمطابقة المقيسة على المصورة (`tools/scan-verify.py`). آخر تحديث: " + today + ".",
         "> خطة ١٣ ديسمبر ٢٠٢٦ — المرحلة الثالثة، البند الأول. الأصناف ومعاييرها في رأس السكربت.", "",
         "## الخلاصة", "", "| الصنف | مكتبة الدعوة | المكتبة العامة |", "|---|---|---|"]
    for c in ["رقمية أصلية", "مصوّرة واضحة", "مصوّرة ضعيفة", "تفريغ صوتي", "غير محصور"]:
        if cnt.get(c) or c == "رقمية أصلية": L.append("| %s | %d | %s |" % (c, cnt.get(c, 0), turath if c == "رقمية أصلية" else "—"))
    L += ["", "المكتبة العامة (%d كتابًا) نصوصها منضَّدة من المكتبة الشاملة وturath.io، فلا تمر بالتحويل الضوئي؛ ومشكلة جودة النص محصورة في مصورات مكتبة الدعوة." % turath, "",
          "## أولوية طلب النسخ الرقمية من دار النشر", "", "> **إرشادية فقط (قرار المدير ١٣ ديسمبر):** ترتيب تقديري يُستأنس به إن حصل اتفاق قانوني أو أدبي مع دور النشر لاحقًا، ولا أثر فني له على الموقع: لا يتوقف به ضم الكتب الجديدة، ولا يُحجب أو يُؤخَّر أي كتاب موجود.", "",
          "الأضعف جودةً والأكثر استعمالًا أولًا (القراء: أعضاء سجّلوا قراءة الكتاب في جدول book_reads، وهو مؤشر أولي قليل العدد).", "",
          "| # | الكتاب | المعرّف | الصفحات | الدرجة | القراء | السبب |", "|---|---|---|---|---|---|---|"]
    for k, (i, r) in enumerate(weak, 1):
        L.append("| %d | %s | `%s` | %s | %s | %d | %s |" % (k, r["t"].replace("|", "/"), i, r["n"], "—" if r["score"] is None else r["score"], r["readers"], r["why"]))
    L += ["", "## الجدول الكامل لكتب مكتبة الدعوة", "", "| الكتاب | المعرّف | الصنف | الصفحات | الدرجة | القراء | الأساس |", "|---|---|---|---|---|---|---|"]
    for i, r in rows:
        L.append("| %s | `%s` | %s | %s | %s | %d | %s |" % (r["t"].replace("|", "/"), i, r["c"], r["n"], "—" if r["score"] is None else r["score"], r["readers"], r["why"]))
    open(os.path.join(ROOT, "docs", "source-quality.md"), "w", encoding="utf-8").write("\n".join(L) + "\n")
    print("الدعوة:", cnt, "| العامة رقمية:", turath, "| أولوية الطلب:", len(weak))


if __name__ == "__main__":
    main()
