#!/usr/bin/env python3
"""قراءة أرقام صفحات الطبعة الورقية من صور الصفحات (الحصر الشامل، طلب المدير ١٢ ديسمبر ٢٠٢٦: «عدم تطابق أرقام الصفحات»).
كثير من الكتب المصورة بقي ترقيمها المعروض (pl) ترتيب صفحة المصورة لا رقمها المطبوع، لأن Gemini لم يقرأ الرقم أو فاتته الجولة الأولى.
تقص الأداة ترويسة الصفحة وتذييلها من الصورة (١٤٪ أعلاها و١٢٪ أسفلها) وتسأل النموذج الخفيف من Gemini (flash-lite: مهمة بسيطة،
فلا تمس حصة النماذج الأساسية المخصصة للتدقيق) عن الرقم المطبوع، عشرين صفحة في الطلب الواحد؛ وإن لم يتوفر Gemini فـ Tesseract
(ضعيف في الأرقام الهندية: قرأ «٤١» «5١» في التجربة، فلا يُعتمد إلا مع الاتفاق). ثم تأخذ لكل صفحة الرقم الذي يوافق
الإزاحة الغالبة حولها (±٢٠ صفحة)، فلا تعتد بالقراءة الشاذة (رقم حاشية أو سنة)، وتملأ الفجوات القصيرة بالتتابع بين صفحتين مقروءتين.
لا يُكتب شيء إلا بثقة: ٣٠٪ من الصفحات فأكثر قُرئ رقمها، و٨٥٪ من المقروء يوافق إزاحته المحلية.
  python3 tools/scan-pnum.py --read <id>     يقرأ ويكتب data/qa/pnum/<id>.json (على خوادم GitHub؛ المصورة من R2)
  python3 tools/scan-pnum.py --apply [ids]   يطبّق النتائج: يُبدَّل pl إن كان ترتيب المصورة فقط، وإلا تُسجَّل المخالفات للمراجعة
  python3 tools/scan-pnum.py --plan          يطبع JSON بالكتب التي تحتاج القراءة (من data/qa/scan-qa.json)"""
import collections, datetime, importlib.util, json, os, re, subprocess, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "data"); OUT = os.path.join(D, "qa", "pnum")
DIG = str.maketrans("٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹", "01234567890123456789")
NUM = re.compile(r"(?<![\d٠-٩۰-۹/])[\(\[«-]?\s*([\d٠-٩۰-۹]{1,4})\s*[\)\]»-]?(?![\d٠-٩۰-۹/])")
jl = lambda p, d: json.load(open(p, encoding="utf-8")) if os.path.exists(p) else d


def crops(img, td, k):
    from PIL import Image
    im = Image.open(img).convert("L"); w, h = im.size; fs = []
    for j, box in enumerate(((0, 0, w, int(h * 0.14)), (0, int(h * 0.88), w, h))):
        c = im.crop(box); c.thumbnail((1000, 1000))
        f = os.path.join(td, "s%d_%d.jpg" % (k, j)); c.save(f, quality=70); fs.append(f)
    return fs


def tess_nums(fs):
    out = []
    for f in fs:
        r = subprocess.run(["tesseract", f, "-", "-l", "ara", "--psm", "11"], capture_output=True, text=True, timeout=60)
        out += [int(m.group(1).translate(DIG)) for m in NUM.finditer(r.stdout or "")]
    return [v for v in out if 0 < v < 3000]


PROMPT = ("أمامك قصاصات من أعلى صفحات كتاب عربي مطبوع وأسفلها، لكل صفحة قصاصتان بعد سطر «صفحة K». "
          "اذكر رقم الصفحة المطبوع فيها (بالأرقام العربية أو الهندية) إن ظهر، ولا تذكر أرقام الحواشي ولا السنوات ولا أرقام الأجزاء. "
          "أخرج JSON وحده: {\"K\": الرقم أو null, ...}")


def gem_nums(O, batch):
    """batch: [(k, [قصاصتان])] ← {k: [رقم]}"""
    parts = []
    for k, fs in batch:
        parts.append({"text": "صفحة %d" % k}); parts += [O.img_part(f) for f in fs]
    parts.append({"text": PROMPT})
    lite = [m for m in O.GMODELS if O.LITE_RE.search(m)] or None
    t = O.gemini_call(parts, max_tokens=2048, models=lite)
    if not t: return None
    t = re.sub(r"^```(?:json)?|```$", "", t.strip(), flags=re.M).strip()
    try: j = json.loads(re.search(r"\{.*\}", t, re.S).group(0))
    except Exception: return None
    out = {}
    for k, v in j.items():
        try: v = int(str(v).translate(DIG))
        except Exception: continue
        if 0 < v < 3000: out[int(k)] = [v]
    return out


def solve(cands, n, win=20):
    """لكل صفحة (من صفر) الرقم الموافق للإزاحة الغالبة حولها؛ ثم ملء الفجوات بين صفحتين متوافقتين."""
    offs = {i: [v - i for v in vs] for i, vs in cands.items()}
    chosen = {}
    for i in range(n):
        c = collections.Counter(o for j in range(max(0, i - win), min(n, i + win + 1)) for o in set(offs.get(j, [])))
        if not c: continue
        mode, sup = c.most_common(1)[0]
        if sup >= 3 and mode in offs.get(i, []): chosen[i] = i + mode
    agree = len(chosen) / max(1, sum(1 for i in cands if cands[i]))
    lab = [None] * n
    for i, v in chosen.items(): lab[i] = v
    known = sorted(chosen)
    for a, b in zip(known, known[1:]):  # فجوة بين صفحتين بالإزاحة نفسها: تتابع
        if b - a <= 12 and chosen[b] - b == chosen[a] - a:
            for i in range(a + 1, b): lab[i] = i + (chosen[a] - a)
    return lab, len(chosen), agree


def read(bid):
    sys.path.insert(0, os.path.join(ROOT, "tools")); argv = sys.argv; sys.argv = argv[:1]
    sp = importlib.util.spec_from_file_location("ocr_pdf", os.path.join(ROOT, "tools", "ocr-pdf.py"))
    O = importlib.util.module_from_spec(sp); sp.loader.exec_module(O); sys.argv = argv
    cat = jl(os.path.join(D, "catalog.json"), {"books": []}); b = next(x for x in cat["books"] if x["id"] == bid)
    sh = jl(os.path.join(D, "books", bid + ".json"), {}); n = len(sh.get("pages") or [])
    pdf = O.local_pdf(bid)
    if not pdf or not n: print("لا مصورة أو لا صفحات:", bid); return
    pmap, off = sh.get("pmap") or [], int(b.get("pdfOffset") or 0)
    pn = lambda i: (pmap[i] if i < len(pmap) and pmap[i] else i + 1 + off)
    cands, use_g = {}, bool(O.GKEYS) and os.environ.get("PNUM_ENGINE", "gemini") == "gemini"
    with tempfile.TemporaryDirectory() as td:
        batch, fails = [], [0]
        def flush():
            if not batch: return
            r = gem_nums(O, batch) if use_g else None
            if use_g and r is None: fails[0] += 1
            for k, fs in batch: cands[k] = r.get(k, []) if r is not None else tess_nums(fs)
            batch.clear()
        for i in range(n):
            p = pn(i); base = os.path.join(td, "p%d" % i)
            try:
                subprocess.run(["pdftoppm", "-r", "150", "-gray", "-f", str(p), "-l", str(p), "-singlefile", "-png", pdf, base], check=True, capture_output=True, timeout=120)
                batch.append((i, crops(base + ".png", td, i))); os.remove(base + ".png")
            except Exception as e:
                cands[i] = []; print("  تعذرت الصفحة", p, e)
            if len(batch) >= 20: flush()
        flush()
    lab, got, agree = solve(cands, n)
    os.makedirs(OUT, exist_ok=True)
    res = {"id": bid, "date": datetime.date.today().isoformat(), "n": n, "engine": "gemini" if use_g else "tesseract", "fail": fails[0], "read": got, "agree": round(agree, 3),
           "cover": round(sum(1 for x in lab if x) / max(1, n), 3), "labels": lab, "raw": {str(k): v for k, v in cands.items() if v}}
    json.dump(res, open(os.path.join(OUT, bid + ".json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(bid, "قُرئ", got, "من", n, "الاتفاق", res["agree"], "التغطية", res["cover"])


def apply(only):
    cp = os.path.join(D, "catalog.json"); cat = jl(cp, {"books": []}); B = {b["id"]: b for b in cat["books"]}
    rep, changed = [], False
    for f in sorted(os.listdir(OUT)) if os.path.isdir(OUT) else []:
        r = jl(os.path.join(OUT, f), {}); bid = r.get("id")
        if not bid or bid not in B or (only and bid not in only): continue
        sp = os.path.join(D, "books", bid + ".json"); sh = jl(sp, None)
        if not sh or len(sh.get("pages") or []) != r["n"]: rep.append("%s: تغير عدد الصفحات منذ القراءة، تُعاد" % bid); continue
        ok = r["read"] >= max(8, r["n"] * 0.3) and r["agree"] >= 0.85
        pl = sh.get("pl") or []
        default = (not pl) or all((x or "") == "ص %d" % (i + 1) for i, x in enumerate(pl))
        new = ["ص %d" % v if v else "" for v in r["labels"]]
        if not ok: rep.append("%s «%s»: لا ترقيم مطبوع موثوق في الصور (قُرئ %d من %d، اتفاق %.0f٪)" % (bid, B[bid].get("title", ""), r["read"], r["n"], r["agree"] * 100))
        elif default:
            sh["pl"] = new; sh["plSrc"] = "scan-pnum"; B[bid]["printed"] = True; changed = True
            open(sp, "w", encoding="utf-8").write(json.dumps(sh, ensure_ascii=False, separators=(",", ":")))
            rep.append("%s «%s»: ترقيم المطبوع من الصور (%d صفحة مقروءة، والبقية بالتتابع)" % (bid, B[bid].get("title", ""), r["read"]))
        else:
            mis = [i + 1 for i, (a, b) in enumerate(zip(pl, new)) if b and re.sub(r"\D", "", a or "") and re.sub(r"\D", "", a) != re.sub(r"\D", "", b)]
            r["mismatch"] = mis[:300]; json.dump(r, open(os.path.join(OUT, f), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
            if mis: rep.append("%s «%s»: %d صفحة يخالف ترقيمها المعروض الرقم المقروء من الصورة (للمراجعة)، أولها %s" % (bid, B[bid].get("title", ""), len(mis), mis[:8]))
    if changed:
        cat["version"] = int(datetime.datetime.now().timestamp() * 1000)
        json.dump(cat, open(cp, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    open(os.path.join(ROOT, ".pnum-report.txt"), "w", encoding="utf-8").write("🔢 <b>ترقيم المطبوع من الصور</b>\n" + "\n".join(rep[:40]))
    print("\n".join(rep))


def plan():
    q = jl(os.path.join(D, "qa", "scan-qa.json"), {}).get("books", [])
    done = {f[:-5] for f in os.listdir(OUT)} if os.path.isdir(OUT) else set()
    ids = [r["id"] for r in q if r.get("kind") == "text" and (r.get("pl_default") or r.get("pl_nonmono")) and (r["id"] not in done or os.environ.get("PNUM_REDO") == "1")]
    print(json.dumps(ids[:int(os.environ.get("PNUM_MAX", "40"))]))


if __name__ == "__main__":
    a = sys.argv[1:]
    if a[:1] == ["--read"]: [read(x) for x in a[1:]]
    elif a[:1] == ["--apply"]: apply(a[1:])
    else: plan()
