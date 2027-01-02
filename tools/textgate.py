#!/usr/bin/env python3
"""سياسة ظهور نص الكتب المصورة وإخفائه (ق-١٠١، وعدّل المدير حدها ٢ يناير ٢٠٢٧): رقم واحد لكل كتاب أو مجلد، في كل الأقسام، بلا استثناء يدوي.
الرقم p: كم صفحة ثبتت صحتها من كل مئة صفحة في الكتاب. يظهر النص إذا بلغ ٧٠٪، وإلا عُرضت المصورة وحدها.
الصفحة «ثبتت صحتها» إذا اجتمع فيها أمران:
  ١) قُرئت على صورتها، أو كان نص الكتاب من نسخة إلكترونية موثقة (طبقة نص الـPDF ليست موثقة).
  ٢) سلم لفظها: إن قيست عينة من الكتاب على الصور فبنسبة ما نجح من صفحاتها (خطؤها لا يزيد على كلمتين في المئة)؛
     وإن لم تُقس فبالمعجم: غير المعروف من كلماتها لا يزيد على ٥٪ (و١٠٪ في النسخة الموثقة)، وليست مشوهة.
الثبات: ما ظهر لا يُحجب إلا إذا نزل عن ٦٥٪، فلا يتردد كتاب على الحد بين الظهور والاختفاء.
المجلدات: لكل مجلد رقمه، فيظهر ما بلغ الحد ولا ينتظر بقية الكتاب. والعمل المخفي المذكور في data/publish/tatabu.json يظهر كل مجلد
منه من نفسه إذا بلغ الحد وثبتت هويته وجُهزت صوره (reveal). وسائر المخفي ينتظر اعتماد المدير.
والصفحة التي فيها ما ليس من الكتاب، أو المشوهة التي لم تُقابل، تُحجب وحدها في الكتاب الظاهر (pg).
ما راجعه الفريق أو اعتمده المدير (lvl: rev، ok) يظهر بلا قياس. النتيجة data/text-gate.json يكتبها tools/progress.py."""
import json, os, re, subprocess, sys, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "data")
TH, KEEP = 70.0, 65.0
PAGE_ERR, PAGE_UNK, PAGE_UNK_DIGITAL = 0.02, 0.05, 0.10
DIGITAL = re.compile(r"النص من المكتبة الشاملة|نص «المكتبة الشاملة»|عبر تراث")
MIN_SAMPLE = 5


def jl(p, d=None):
    try: return json.load(open(p, encoding="utf-8"))
    except (OSError, ValueError): return d


def _mod(n):
    import importlib.util
    sp = importlib.util.spec_from_file_location(n.replace("-", "_"), os.path.join(ROOT, "tools", n + ".py")); m = importlib.util.module_from_spec(sp); sp.loader.exec_module(m); return m


def compared(b, sh):
    """→ (عدد الصفحات، أرقام ما لم يُقابل بصورته من الصفر، نسبة ما قوبل ٠–١). الصفحة في lite وunrev معًا تُحسب مرة."""
    n = max(1, len((sh or {}).get("pages") or []) or int(b.get("n") or 1))
    L = [set(v) if isinstance(v := (sh or {}).get(k), list) else set() for k in ("lite", "unrev")]
    left = max(len(L[0] | L[1]), min(n, int(b.get("lite") or 0)), min(n, int(b.get("unrev") or 0)))
    return n, L[0] | L[1], max(0, n - left) / n


def sample(v):
    """نسبة صفحات العينة التي سلم لفظها (٠–١)؛ None إن قلّت العينة."""
    R = [(sum(int(e.get("n") or 1) for e in p.get("errs") or []), int(p.get("w") or 0)) for p in (v or {}).get("pages") or []]
    return None if len(R) < MIN_SAMPLE else sum(e <= PAGE_ERR * max(1, w) for e, w in R) / len(R)


def measure(b, sh, good, smp=None, stale=False):
    """good(نص، حد) هل سلم لفظ الصفحة بالمعجم. → المقاييس. العينة القديمة (تغيّر نص صفحة منها) يُؤخذ بنجاحها لا برسوبها لأن الخطأ أُصلح."""
    n, left, c = compared(b, sh); P = (sh or {}).get("pages") or []
    digital = bool(DIGITAL.search(b.get("source") or "")) and b.get("ocrEngine") not in ("pdftext", "tesseract")
    r = {"c": round(100 * c, 1)}
    if digital or b.get("nomatch"): r["d"] = 1; left = set(); c = 1.0
    if smp is not None and (100 * smp >= TH or not stale): r["k"], q = "m", smp
    else:
        r["k"] = "w"; lim = PAGE_UNK_DIGITAL if digital else PAGE_UNK
        X = [i for i in range(len(P)) if i not in left]; q = sum(good(P[i], lim) for i in X) / len(X) if X else 0.0
    r["q"] = round(100 * q, 1); r["p"] = round(100 * c * q, 1)
    return r


def shown(b, p, was=False):
    return b.get("lvl") in ("rev", "ok") or p >= (KEEP if was else TH)


def build(books, sqa, old=None):
    """books: كل الفهرس؛ sqa: الحصر الشامل؛ old: القائمة السابقة (للثبات). → محتوى text-gate.json"""
    SQ, OQ = _mod("scan-qa"), _mod("ocr-quality"); L = OQ.lexicon()
    was = set((old or {}).get("open") or {}) if (old or {}).get("th") == TH else set()
    def good(t, lim):
        ws = [OQ.norm(w) for w in SQ.AR.findall(SQ.DI.sub("", SQ.body(t)))]
        return not OQ.page_bad(t) and not OQ.foreign(t) and (len(ws) < 15 or sum(w not in L for w in ws) <= lim * len(ws))
    out, why, pg, opened = {}, {}, {}, {}
    for b in books:
        g = sqa.get(b["id"]) or {}; i = b["id"]
        if not b.get("pdf") or b.get("demo"): continue
        if g.get("kind") == "image": out[i], why[i] = 0, {"p": 0.0, "c": 0.0, "img": 1}; continue  # مصورة بلا نص: تُعرض بصورها
        if not (b.get("ocr") or g.get("kind") == "text"): continue
        sh = jl(os.path.join(D, "books", i + ".json")) or {}
        r = measure(b, sh, good, sample(jl(os.path.join(D, "qa", "verify", i + ".json"))), bool((g.get("ver") or {}).get("stale")))
        if not shown(b, r["p"], i in was): out[i], why[i] = int(r["p"]), r; continue
        opened[i] = r["p"]
        left = set() if r.get("d") else compared(b, sh)[1]
        x = [j + 1 for j, t in enumerate(sh.get("pages") or []) if OQ.foreign(t) or (j in left and OQ.page_bad(t))]
        if x and not b.get("hidden"): pg[i] = x
    S = lambda d: dict(sorted(d.items()))
    return {"th": TH, "keep": KEEP, "b": S(out), "why": S(why), "open": S(opened), "pg": S(pg),
            "note": "ق-١٠١: يعرض للزائر المصورة وحدها لما في b، ورقمه p: نسبة ما ثبتت صحته من صفحاته (c ما قوبل بالصور، q ما سلم لفظه منها، k: m عينة على الصور، w المعجم). open ما بلغ الحد ورقمه، ولا يُحجب إلا دون keep. pg صفحات تُحجب وحدها. لا استثناء يدوي؛ وما يعتمده المدير يُضبط lvl=ok في بطاقته."}


def due(cat, gate, sets):
    """المجلدات المخفية من الأعمال المأذون بتتابعها وقد بلغت الحد."""
    return [b["id"] for b in cat["books"] if b.get("hidden") and b.get("set") in sets and b["id"] in (gate.get("open") or {})]


def reveal():
    """يظهر كل مجلد بلغ الحد وحده، بعد بوابة الهوية والصور (identity.py gate)؛ وما لم يجتزها يُذكر سببه ويبقى مخفيًّا."""
    p = os.path.join(D, "catalog.json"); cat = jl(p); gate = jl(os.path.join(D, "text-gate.json"), {})
    sets = (jl(os.path.join(D, "publish", "tatabu.json"), {}) or {}).get("sets") or []; ok, B = [], {b["id"]: b for b in cat["books"]}
    L = due(cat, gate, sets); noimg = [i for i in L if not B[i].get("img")]
    open(os.path.join(ROOT, ".reveal-img"), "w").write(" ".join(noimg))  # تُجهز صوره أولًا (r2.yml من progress.yml)، ثم يظهر في الجولة التالية
    if noimg: print("بلغ الحد وتُجهز صوره:", *noimg)
    for i in [x for x in L if x not in noimg]:
        r = subprocess.run([sys.executable, os.path.join(ROOT, "tools", "identity.py"), "gate", i], capture_output=True, text=True)
        print(i, "يظهر" if r.returncode == 0 else "بقي مخفيًّا: " + (r.stdout + r.stderr).strip()[-400:])
        if r.returncode == 0: ok.append(i)
    if not ok: print("لا مجلد جديدًا يظهر"); return
    for b in cat["books"]:
        if b["id"] in ok: b["hidden"] = False
    cat["version"] = int(time.time() * 1000)
    json.dump(cat, open(p, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__" and sys.argv[1:] == ["reveal"]: reveal()
