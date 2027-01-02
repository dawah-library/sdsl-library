#!/usr/bin/env python3
"""تدقيق أسماء المؤلفين بـ Gemini على صفحة العنوان في المصورة (طلب المدير ١٣ ديسمبر ٢٠٢٦، ق-٢٤: «تصحيح أخطاء أسماء المؤلفين»).
تنقية الأسماء اليومية (tools/author-clean.py) حتمية: تحذف الرموز والتواريخ وتعرض المكرر المشتبه، ولا تعرف هل الاسم المسجل هو مؤلف
الكتاب حقًّا. فهذه الأداة تعرض على Gemini (النموذج الأساسي) الصفحات الأولى من مصورة الكتاب (الغلاف وصفحة العنوان)، فيقرأ العنوان
والأسماء المطبوعة بأدوارها (تأليف، شرح، تحقيق، تقديم، إعداد، تفريغ)، ثم يُقارن المؤلف المطبوع بالمسجل في الفهرس.
لا يُغيَّر شيء آليًّا: المخالف يُكتب مقترحًا في data/qa/authors-verify.json وتقرير docs/authors-verify-report.md للإدارة.
  python3 tools/author-verify.py [--max N] [ids…]   يقرأ (AUTHOR_VERIFY_MAX، الافتراضي ١٥ كتابًا) ويكتب النتائج والتقرير
  python3 tools/author-verify.py --report             يعيد كتابة التقرير من النتائج المحفوظة بلا طلبات"""
import datetime, importlib.util, json, os, re, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
ROOT = os.path.dirname(HERE); D = os.path.join(ROOT, "data")
OUT = os.path.join(D, "qa", "authors-verify.json"); REP = os.path.join(ROOT, "docs", "authors-verify-report.md")
jl = lambda p, d=None: json.load(open(p, encoding="utf-8")) if os.path.exists(p) else d
TODAY = datetime.date.today().isoformat()
TITLES = r"(الشيخ|العلامة|الإمام|الحافظ|فضيلة|الدكتور|دكتور|د|الأستاذ|الاستاذ|المهندس|م|أبو|ابو)"


def bare(s):
    s = re.sub(r"[ً-ْٰـ]", "", s or "")
    s = re.sub(r"[أإآٱ]", "ا", s).replace("ى", "ي").replace("ة", "ه")
    s = re.sub(r"\(.*?\)|\[.*?\]", " ", s)
    s = re.sub(r"(حفظه|رحمه|غفر|عفا) ?الله[^،\s]*( ?تعالي)?|رضي الله عنه", " ", s)
    s = re.sub(r"[^ء-ي ]", " ", s)
    s = re.sub(r"\b(عبد|ابو|أبو) (ال)", r"\1\2", s)  # «عبد العظيم» = «عبدالعظيم» (مخالفة كاذبة في أول جولة)
    w = [x for x in s.split() if not re.fullmatch(TITLES.replace("أ", "ا"), x)]
    return w


def matches(rec, an):
    """يطابق المسجلُ المطبوعَ إذا وافق صاحبَ الكتاب، أو اسمًا مطبوعًا بدور الجمع أو الإعداد أو الترتيب
    (كتب الجمع تُطبع على غلافها أسماء من جُمع كلامهم، كـ«تزكية النفوس» لأحمد فريد من كلام ابن رجب وابن القيم)."""
    main_n = rec.get("main")
    if not main_n: return None
    if same(main_n, an): return True
    for x in rec.get("names") or []:
        if isinstance(x, dict) and re.search(r"جمع|إعداد|اعداد|ترتيب|تأليف|انتقاء|اختيار", x.get("role") or "") and same(x.get("n") or "", an): return True
    return False


def same(a, b):
    """تطابق الاسمين: أقصرهما (بلا الألقاب) داخل أطولهما، أو اتفاق كلمتين فأكثر بالترتيب نفسه."""
    A, B = bare(a), bare(b)
    if not A or not B: return False
    s, l = (A, B) if len(A) <= len(B) else (B, A)
    if all(x in l for x in s): return True
    common = [x for x in s if x in l]
    return len(common) >= 2 and len(common) >= len(s) - 1


PROMPT = """أمامك الصفحات الأولى من مصورة كتاب عربي (الغلاف وصفحة العنوان وما يليهما). اقرأ منها ما هو مطبوع فعلًا ولا تستنتج:
- عنوان الكتاب كما في صفحة العنوان.
- كل اسم مطبوع مع دوره: تأليف، شرح، تعليق، تحقيق، تخريج، تقديم، تقريظ، إعداد، جمع، تفريغ، ترجمة، مراجعة.
والمؤلف الرئيس: صاحب الكتاب (في الشروح: الشارح هو صاحب هذا الكتاب، وصاحب المتن يُذكر بدوره «متن»).
أخرج JSON وحده: {"title":"...","names":[{"n":"الاسم كما طُبع","role":"..."}],"main":"اسم صاحب الكتاب كما طُبع أو null","page":رقم الصفحة التي فيها العنوان}
وإن لم تظهر صفحة عنوان مقروءة فأخرج {"title":null,"names":[],"main":null}."""


def load_ocr():
    argv = sys.argv; sys.argv = argv[:1]
    sp = importlib.util.spec_from_file_location("ocr_pdf", os.path.join(HERE, "ocr-pdf.py"))
    O = importlib.util.module_from_spec(sp); sp.loader.exec_module(O); sys.argv = argv
    return O


def read_title(O, b):
    pdf = O.local_pdf(b["id"])
    if not pdf: return None
    parts = []
    with tempfile.TemporaryDirectory() as td:
        for p in range(1, 5):
            base = os.path.join(td, "t%d" % p)
            try:
                subprocess.run(["pdftoppm", "-r", "110", "-gray", "-jpeg", "-f", str(p), "-l", str(p), "-singlefile", pdf, base], check=True, capture_output=True, timeout=120)
                parts += [{"text": "صفحة %d" % p}, O.img_part(base + ".jpg")]
            except Exception:
                break
        if not parts: return None
        t = O.gemini_call(parts + [{"text": PROMPT}], max_tokens=2048, models=O.GMODELS_FULL or None)
    if not t: return None
    t = re.sub(r"^```(?:json)?|```$", "", t.strip(), flags=re.M).strip()
    try: return json.loads(re.search(r"\{.*\}", t, re.S).group(0))
    except Exception: return None


def books():
    cat = jl(os.path.join(D, "catalog.json"), {"books": [], "authors": []})
    A = {a["id"]: a.get("name", "") for a in cat.get("authors") or []}
    out, seen = [], set()
    for b in cat["books"]:
        if (b.get("col") or "dawah") != "dawah" or b.get("type", "book") != "book" or b.get("mergedInto") or b.get("demo"): continue
        if not (b.get("pdf") == "r2" or b.get("img") == "r2"): continue
        if b.get("vol") and int(b.get("vol") or 1) > 1 and b.get("set") in seen: continue  # مجلد واحد يكفي للمجموعة
        seen.add(b.get("set")); out.append((b, A.get(b.get("authorId"), "")))
    return sorted(out, key=lambda x: not x[0].get("hidden"))  # المخفي المنتظر للإظهار أولًا


def report(R):
    cat = {b["id"]: b for b in jl(os.path.join(D, "catalog.json"), {"books": []})["books"]}
    bad = [r for r in R.values() if r.get("match") is False]; unk = [r for r in R.values() if r.get("match") is None]
    L = ["# تدقيق أسماء المؤلفين على صفحة العنوان — مكتبة الدعوة", "",
         "> يولّده `tools/author-verify.py` (Gemini يقرأ الغلاف وصفحة العنوان من المصورة). لا يُغيَّر الفهرس آليًّا؛ هذه مقترحات للإدارة. آخر تحديث: %s." % TODAY, "",
         "| البند | العدد |", "|---|---|",
         "| كتب قُرئت صفحة عنوانها | %d |" % len(R), "| يطابق المسجلُ المطبوعَ | %d |" % sum(1 for r in R.values() if r.get("match")),
         "| **يخالف المسجلُ المطبوعَ (للمراجعة)** | %d |" % len(bad), "| لم تُقرأ صفحة عنوان واضحة | %d |" % len(unk), "",
         "## المخالفات", "", "| الكتاب | المعرّف | المسجل في الفهرس | المطبوع في صفحة العنوان | كل الأسماء المطبوعة |", "|---|---|---|---|---|"]
    for r in sorted(bad, key=lambda r: r["id"]):
        L.append("| %s | `%s` | %s | **%s** | %s |" % ((cat.get(r["id"]) or {}).get("title", "").replace("|", "/"), r["id"], r.get("cat") or "—", (r.get("main") or "—").replace("|", "/"),
                                                     "؛ ".join("%s (%s)" % (x.get("n", ""), x.get("role", "")) for x in r.get("names") or []).replace("|", "/") or "—"))
    open(REP, "w", encoding="utf-8").write("\n".join(L) + "\n")
    return bad


def main():
    a = sys.argv[1:]
    R = jl(OUT, {}) or {}
    for r0 in R.values(): r0["match"] = matches(r0, r0.get("cat") or "")  # يعاد الحكم على المحفوظ بقواعد المطابقة الحالية
    if "--report" in a: report(R); json.dump(R, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1); return
    mx = int(a[a.index("--max") + 1]) if "--max" in a else int(os.environ.get("AUTHOR_VERIFY_MAX", "15"))
    only = [x for x in a if not x.startswith("--") and not x.isdigit()]
    todo = [(b, an) for b, an in books() if (b["id"] in only if only else b["id"] not in R)]
    O = load_ocr(); O.TL.nolite = True
    n, lines = 0, []
    for b, an in todo[:mx]:
        j = read_title(O, b)
        if j is None:
            lines.append("- توقف: حصة Gemini أو تعذر تنزيل المصورة (%s)" % b["id"]); break
        main_n = j.get("main")
        m = matches(j, an)
        R[b["id"]] = {"id": b["id"], "at": TODAY, "title": j.get("title"), "names": (j.get("names") or [])[:8], "main": main_n, "cat": an, "match": m}
        n += 1
        if m is False: lines.append("- «%s» `%s`: المسجل «%s» والمطبوع «%s»" % (b.get("title", ""), b["id"], an, main_n))
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    json.dump(R, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    bad = report(R)
    msg = "👤 <b>تدقيق أسماء المؤلفين على صفحة العنوان</b>: قُرئ %d كتابًا اليوم، والمخالفات المتراكمة %d (docs/authors-verify-report.md)\n%s" % (n, len(bad), "\n".join(lines[:30]))
    open(os.path.join(ROOT, ".author-verify.txt"), "w", encoding="utf-8").write(msg); print(msg)


if __name__ == "__main__":
    main()
