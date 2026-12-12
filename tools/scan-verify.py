#!/usr/bin/env python3
"""التحقق المقيس من مطابقة النص للمصورة بالعينة (طلب المدير ١٢ ديسمبر ٢٠٢٦، ق-٢٣: «كتب تحولت نصيًّا ولم تُراجع ولم تُدقق
بمفاتيح Gemini ومع ذلك أخذت نسب إنجاز عالية»).
مرور الصفحة بمراحل التحويل لا يثبت مطابقتها: صفحات طبقة النص في الـPDF، وقراءات Mistral والنموذج الخفيف، والصفحات التي
قبلها المسار دون مقارنة، كلها تُعدّ «مراجَعة» في الفهرس. فهذه الأداة تقيس ولا تفترض: تأخذ عينة موزعة على الكتاب (١٢ صفحة)،
وترسل صورة كل صفحة ونصها المنشور معًا إلى النموذج الأساسي من Gemini (flash الكامل، لا الخفيف)، فيسرد كل موضع يخالف فيه النص
الصورة: كلمة مبدلة أو ساقطة أو زائدة، أو سطر أو حاشية ساقطة، أو ترتيب مختلف (لا الشكل ولا الترقيم ولا تقسيم الأسطر).
فيُحسب معدل الخطأ لكل ألف كلمة، ويصير شرطًا للحكم «جاهز للإطلاق» ولنسبة الإنجاز (tools/scan-qa.py وtools/progress.py)،
وتدخل الصفحات المخالفة طابور إعادة القراءة بالنموذج الأساسي (focus)، ثم يُعاد القياس على العينة نفسها بعد تغير نصها.
  python3 tools/scan-verify.py --read <id>...   يقيس ويكتب data/qa/verify/<id>.json (على خوادم GitHub؛ المصورة من R2)
  python3 tools/scan-verify.py --plan           يطبع JSON بالكتب التي تحتاج القياس، الأعلى نسبة إنجاز أولًا
الكلفة: ١٢ صفحة للكتاب (VERIFY_N)، ثلاث في الطلب الواحد (VERIFY_PER_CALL) = ٤ طلبات؛ وكل ذلك داخل السقف اليومي الذي يضعه المالك
في data/gemini-budget.json (tools/gbudget.py)، والمهمة تابعة لمجموعة review فيه. فإذا أُغلق السقف توقفت بعد محاولتين بلا تكرار."""
import datetime, hashlib, importlib.util, json, os, re, subprocess, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "data"); OUT = os.path.join(D, "qa", "verify")
N = int(os.environ.get("VERIFY_N", "12"))
PER_CALL = max(1, int(os.environ.get("VERIFY_PER_CALL", "3")))  # صفحات الطلب الواحد: ٣ ← ٤ طلبات للكتاب بدل ١٢
jl = lambda p, d: json.load(open(p, encoding="utf-8")) if os.path.exists(p) else d
AR = re.compile(r"[ء-يٱ-ۓ]+")


def words(t):
    return AR.findall(re.sub(r"[ً-ْٰـ]", "", t or ""))


def sig(t):
    return hashlib.md5(" ".join(words(t)).encode()).hexdigest()[:10]


def sample(P, n=N):
    """صفحات العينة (من صفر): موزعة بالتساوي على الكتاب، متجاوزة الصفحات القصيرة (غلاف، فهرس، بياض)."""
    ok = [i for i, p in enumerate(P) if len(words(p)) >= 60]
    if len(ok) <= n: return ok
    step = len(ok) / n
    return sorted({ok[int(step * k + step / 2)] for k in range(n)})


def book_pages(bid):
    sp = os.path.join(D, "books", bid + ".json")
    if not os.path.exists(sp): sp = os.path.join(ROOT, "vols", bid + ".json")
    return jl(sp, {})


PROMPT = """أمامك صورة صفحة من كتاب عربي مطبوع، وتحتها النص المنشور لهذه الصفحة على موقعنا (حُوِّل آليًّا).
قارن النص بالصورة كلمةً كلمة، وأخرج كل موضع يخالف فيه النصُّ الصورةَ:
- sub: كلمة في النص تخالف ما في الصورة (حرف مبدل أو كلمة أخرى)
- miss: كلمة أو أكثر في الصورة ساقطة من النص (اذكر عددها في n)
- add: كلمة في النص ليست في الصورة
- line: سطر أو فقرة أو حاشية كاملة في الصورة ساقطة من النص (اذكر عدد كلماتها التقريبي في n)
- order: عبارات منقولة عن موضعها
لا تعدّ خطأً: الشكل (الحركات)، وعلامات الترقيم، وتقسيم الأسطر والفقرات، والهمزات والتاء المربوطة والألف المقصورة إذا كان المعنى واحدًا،
ورقم الصفحة وترويستها، وعلامات التنسيق مثل ** و# وأقواس الحواشي.
أخرج JSON وحده: {"errs":[{"t":"sub|miss|add|line|order","img":"ما في الصورة","txt":"ما في النص","n":1}],"img_words":عدد كلمات الصورة التقريبي}
وإن طابق النص الصورة فأخرج {"errs":[],"img_words":...}.

النص المنشور:
<<<
%s
>>>"""


def _errs(j):
    errs = []
    for e in (j or {}).get("errs") or []:
        if not isinstance(e, dict): continue
        k = e.get("t") if e.get("t") in ("sub", "miss", "add", "line", "order") else "sub"
        img_s, txt_s = str(e.get("img") or "")[:200], str(e.get("txt") or "")[:200]
        if k == "sub" and img_s and " ".join(words(img_s)) == " ".join(words(txt_s)): continue  # فرق شكل أو ترقيم فقط
        try: cnt = max(1, min(400, int(e.get("n") or 1)))
        except Exception: cnt = 1
        errs.append({"t": k, "img": img_s, "txt": txt_s, "n": cnt if k in ("miss", "line") else 1})
    try: iw = int((j or {}).get("img_words") or 0)
    except Exception: iw = 0
    return {"errs": errs, "img_words": iw}


def _json(t):
    t = re.sub(r"^```(?:json)?|```$", "", (t or "").strip(), flags=re.M).strip()
    try: return json.loads(re.search(r"\{.*\}", t, re.S).group(0))
    except Exception: return None


def check_page(O, img, text):
    j = _json(O.gemini_call([O.img_part(img), {"text": PROMPT % text[:9000]}], max_tokens=4096, models=O.GMODELS_FULL or None))
    return None if j is None else _errs(j)


MULTI = """أمامك صفحات من كتاب عربي مطبوع: لكل صفحة سطر «صفحة K» ثم صورتها ثم نصها المنشور على موقعنا بين <<< و>>>.
قارن نص كل صفحة بصورتها هي وحدها، كلمةً كلمة، بالقواعد الآتية:
""" + PROMPT.split("\n", 2)[2].split("أخرج JSON")[0] + """أخرج JSON وحده، مفتاحه رقم الصفحة K: {"K":{"errs":[{"t":"sub|miss|add|line|order","img":"...","txt":"...","n":1}],"img_words":...}, ...}"""


def check_pages(O, items):
    """عدة صفحات في طلب واحد (VERIFY_PER_CALL) توفيرًا لحصة Gemini: items=[(k, img, text)] ← {k: نتيجة} أو None."""
    if len(items) == 1:
        k, img, text = items[0]; r = check_page(O, img, text)
        return None if r is None else {k: r}
    parts = []
    for k, img, text in items:
        parts += [{"text": "صفحة %d" % k}, O.img_part(img), {"text": "<<<\n%s\n>>>" % text[:7000]}]
    parts.append({"text": MULTI})
    j = _json(O.gemini_call(parts, max_tokens=8192, models=O.GMODELS_FULL or None))
    if not isinstance(j, dict): return None
    out = {}
    for k, _, _ in items:
        v = j.get(str(k))
        if isinstance(v, dict): out[k] = _errs(v)
    return out


def load_ocr():
    sys.path.insert(0, os.path.join(ROOT, "tools")); argv = sys.argv; sys.argv = argv[:1]
    sp = importlib.util.spec_from_file_location("ocr_pdf", os.path.join(ROOT, "tools", "ocr-pdf.py"))
    O = importlib.util.module_from_spec(sp); sp.loader.exec_module(O); sys.argv = argv
    return O


def read(bid, O):
    cat = jl(os.path.join(D, "catalog.json"), {"books": []}); b = next(x for x in cat["books"] if x["id"] == bid)
    sh = book_pages(bid); P = sh.get("pages") or []
    pdf = O.local_pdf(bid)
    if not pdf or not P: print("لا مصورة أو لا صفحات:", bid); return
    pmap, off = sh.get("pmap") or [], int(b.get("pdfOffset") or 0)
    pn = lambda i: (pmap[i] if i < len(pmap) and pmap[i] else i + 1 + off)
    old = jl(os.path.join(OUT, bid + ".json"), {})
    idx = [int(p["i"]) for p in old.get("pages", [])] or sample(P)  # العينة نفسها في إعادة القياس، ليُقارن الأثر
    res, fails = [], 0
    with tempfile.TemporaryDirectory() as td:
        ready = []
        for i in idx:
            if i >= len(P): continue
            base = os.path.join(td, "p%d" % i)
            try:
                subprocess.run(["pdftoppm", "-r", "170", "-gray", "-jpeg", "-f", str(pn(i)), "-l", str(pn(i)), "-singlefile", pdf, base], check=True, capture_output=True, timeout=120)
                ready.append((i, base + ".jpg", P[i]))
            except Exception as e:
                print("  تعذرت الصفحة", i + 1, e)
        for c in range(0, len(ready), PER_CALL):
            grp = ready[c:c + PER_CALL]
            got = check_pages(O, grp)
            if got is None: fails += 1
            if got is None and fails >= 2 and not res: break  # الحصة مغلقة (السقف اليومي): لا تُكرر المحاولة بلا فائدة
            for i, _, _ in grp:
                r = (got or {}).get(i)
                if r is not None: res.append({"i": i, "w": len(words(P[i])), "sig": sig(P[i]), "errs": r["errs"], "iw": r["img_words"]})
    if len(res) < max(3, len(idx) // 2):
        print(bid, "تعذر القياس (أخطاء النموذج %d)" % fails); return
    w = sum(p["w"] for p in res); e = sum(x["n"] for p in res for x in p["errs"])
    out = {"id": bid, "date": datetime.date.today().isoformat(), "model": "flash", "per_call": PER_CALL, "pages": res, "words": w, "errs": e,
           "rate": round(1000.0 * e / max(1, w), 2), "bad_pages": [p["i"] for p in res if p["errs"]], "fail": fails,
           "hist": (old.get("hist") or [])[-10:] + ([[old["date"], old["rate"]]] if old.get("rate") is not None else [])}
    os.makedirs(OUT, exist_ok=True)
    json.dump(out, open(os.path.join(OUT, bid + ".json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("%s «%s»: %d خطأ في %d كلمة (%.1f لكل ألف)، %d صفحة مخالفة من %d" % (bid, b.get("title", ""), e, w, out["rate"], len(out["bad_pages"]), len(res)))


def status(bid, sh=None):
    """حال القياس: None لم يُقس؛ وإلا {rate, stale}. stale: تغير نص صفحة من العينة بعد القياس (أُصلحت) فيُعاد القياس."""
    v = jl(os.path.join(OUT, bid + ".json"), None)
    if not v: return None
    P = (sh or book_pages(bid)).get("pages") or []
    stale = any(p["i"] >= len(P) or sig(P[p["i"]]) != p["sig"] for p in v.get("pages", []))
    return {"rate": v.get("rate", 0.0), "stale": stale, "date": v.get("date"), "bad_pages": v.get("bad_pages") or [], "n": len(v.get("pages", []))}


def plan():
    q = jl(os.path.join(D, "qa", "scan-qa.json"), {}).get("books", [])
    pr = jl(os.path.join(D, "progress.json"), {}).get("books", {})
    cat = {b["id"]: b for b in jl(os.path.join(D, "catalog.json"), {"books": []})["books"]}
    want = []
    for r in q:
        b = cat.get(r["id"]) or {}
        if r.get("kind") != "text" or r.get("raw") or r.get("hidden") or b.get("img") != "r2" and b.get("pdf") != "r2": continue
        if (r.get("unrev") or 0) + (r.get("lite") or 0) > 0.2 * max(1, r.get("n") or 1): continue  # يُقاس بعد أن يمر أكثره بالتدقيق
        s = status(r["id"])
        if s and not s["stale"] and os.environ.get("VERIFY_REDO") != "1": continue
        want.append((0 if s is None else 1, -(r.get("score") or 0), r["id"]))  # الأعلى درجةً أولًا: هو الأقرب إلى «جاهز» والأخطر إن لم يطابق
    print(json.dumps([x[2] for x in sorted(want)][:int(os.environ.get("VERIFY_MAX", "25"))]))


def report():
    """ملخص قياسات اليوم للإشعار (.verify-report.txt)."""
    today = datetime.date.today().isoformat(); cat = {b["id"]: b for b in jl(os.path.join(D, "catalog.json"), {"books": []})["books"]}
    L = []
    for f in sorted(os.listdir(OUT)) if os.path.isdir(OUT) else []:
        v = jl(os.path.join(OUT, f), {})
        if v.get("date") != today: continue
        L.append((v["rate"], "%s «%s»: %.1f خطأ لكل ألف كلمة (%d صفحة مخالفة من %d)" % (v["id"], cat.get(v["id"], {}).get("title", ""), v["rate"], len(v["bad_pages"]), len(v["pages"]))))
    if L:
        open(os.path.join(ROOT, ".verify-report.txt"), "w", encoding="utf-8").write(
            "🔎 <b>قياس مطابقة النص للمصورة بالعينة</b> (%d كتابًا، الأسوأ أولًا)\n" % len(L) + "\n".join(x for _, x in sorted(L, reverse=True)[:30]))
    print("\n".join(x for _, x in sorted(L, reverse=True)))


if __name__ == "__main__":
    a = sys.argv[1:]
    if a[:1] == ["--read"]:
        O = load_ocr(); O.TL.nolite = True
        for x in a[1:]: read(x, O)
    elif a[:1] == ["--report"]: report()
    else: plan()
