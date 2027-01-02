#!/usr/bin/env python3
"""سياسة ظهور نص الكتب المصورة وإخفائه (ق-١٠١): حكم واحد بمقاييس معلنة على كل كتاب له مصورة، في كل الأقسام، بلا استثناء يدوي.
يظهر النص بجوار المصورة إذا استوفى الثلاثة، وإلا عُرضت المصورة وحدها:
  c  المقابلة بالصور ≥ ٨٠٪      صفحات قُرئت على صورها ÷ كل الصفحات (لا تُحسب صفحة مرتين).
  m  صحة الألفاظ               إن قيست عينة على الصور: مطابقتها ≥ ٩٩٪ بعد عزل أسوأ صفحة (تُعاد قراءتها وحدها ولا تحجب الكتاب)؛
                              وإن لم تُقس: درجة المعجم ≥ ٨٠٪ (ما لا يُعرف من الكلمات ≤ ٢٫٤٪).
  s  سلامة النص العامة ≥ ٧٠٪   من الحصر الشامل (ق-٥٧)، لكتب الدعوة وحدها لأنها التي يشملها الحصر.
والصفحة التي فيها ما ليس من الكتاب (كلام النموذج أو رموز مشوهة) تُحجب وحدها، ولا يُحجب الكتاب بسببها.
ما راجعه الفريق أو اعتمده المدير (lvl: rev، ok) يظهر بلا قياس. وما نصه من نسخة إلكترونية موثقة لا تُطلب له
المقابلة صفحةً بصفحة، ويكفيه نصف درجة المعجم (كشفًا للتشوه وحده)؛ وطبقة نص الـPDF ليست نسخة موثقة.
الكتاب المخفي كله (hidden) شأن آخر: ينتظر اعتماد المدير، ولا تُظهره هذه الأداة. النتيجة data/text-gate.json يكتبها tools/progress.py."""
import json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "data")
TH, MATCH, WORDS, TEXT = 80.0, 99.0, 80.0, 70.0
DIGITAL = re.compile(r"النص من المكتبة الشاملة|نص «المكتبة الشاملة»|عبر تراث")
MIN_SAMPLE = 5
MAX_UNK = round(1 + 7 * (1 - WORDS / 100), 1)  # يقابل درجة ٨٠ في معجم الحصر (tools/scan-qa.py s_text)


def jl(p, d=None):
    try: return json.load(open(p, encoding="utf-8"))
    except (OSError, ValueError): return d


def coverage(b, sh):
    """نسبة الصفحات المقروءة على صورها. الصفحة في قائمتي lite وunrev معًا تُحسب مرة."""
    n = max(1, len((sh or {}).get("pages") or []) or int(b.get("n") or 1))
    L = {k: set(v) if isinstance(v := (sh or {}).get(k), list) else set() for k in ("lite", "unrev")}
    left = max(len(L["lite"] | L["unrev"]), min(n, int(b.get("lite") or 0)), min(n, int(b.get("unrev") or 0)))
    return 100.0 * max(0, n - left) / n


def match(v):
    """مطابقة العينة للصور بالمئة بعد عزل أسوأ صفحة؛ None إن قلّت العينة."""
    R = [(sum(int(e.get("n") or 1) for e in p.get("errs") or []), int(p.get("w") or 0)) for p in (v or {}).get("pages") or []]
    if len(R) < MIN_SAMPLE: return None
    if len(R) > MIN_SAMPLE: R.remove(max(R, key=lambda x: x[0] / max(1, x[1])))
    return max(0.0, 100.0 - 100.0 * sum(e for e, _ in R) / max(1, sum(w for _, w in R)))


def judge(b, cov, words, text=None, mt=None, stale=False, unk=None):
    """→ (يظهر؟، المقاييس). العينة القديمة (تغيّر نص صفحة منها) يُؤخذ بنجاحها، ولا يُؤخذ برسوبها لأن الخطأ أُصلح."""
    r = {"c": round(cov, 1)}; bad = []
    digital = bool(DIGITAL.search(b.get("source") or "")) and b.get("ocrEngine") not in ("pdftext", "tesseract")
    if digital: r["d"] = 1
    if mt is not None and (mt >= MATCH or not stale): r.update(m=round(mt, 1), k="m"); ok = mt >= MATCH
    else:
        r.update(m=round(words, 1), k="w"); ok = words >= (WORDS / 2 if digital else WORDS)
        if unk is not None: r["u"] = round(unk, 1)  # ما لا يعرفه المعجم من الكلمات بالمئة: هو الذي يُعرض للقارئ
    if not ok: bad.append("m")
    if cov < TH and not digital and not b.get("nomatch"): bad.append("c")
    if text is not None:
        r["s"] = round(text, 1)
        if text < TEXT: bad.append("s")
    if b.get("lvl") in ("rev", "ok"): bad = []
    if bad: r["bad"] = "".join(sorted(bad))
    return not bad, r


def need(r):
    """رقم واحد للترتيب والتوافق: أدنى المقاييس الراسبة منسوبًا إلى حده، ودون ٨٠ دائمًا."""
    lim = {"c": TH, "m": MATCH if r.get("k") == "m" else WORDS, "s": TEXT}
    return min(79, int(min(r[k] / lim[k] for k in r["bad"]) * TH)) if r.get("bad") else 100


def build(books, sqa, raw_text):
    """books: كل الفهرس؛ sqa: الحصر الشامل؛ raw_text: درجة سلامة النص قبل السقف لكتب الدعوة. → محتوى text-gate.json"""
    import importlib.util
    def mod(n):
        sp = importlib.util.spec_from_file_location(n.replace("-", "_"), os.path.join(ROOT, "tools", n + ".py")); m = importlib.util.module_from_spec(sp); sp.loader.exec_module(m); return m
    SQ = None; OQ = mod("ocr-quality"); out, why, pg = {}, {}, {}
    for b in books:
        g = sqa.get(b["id"]) or {}
        if not b.get("pdf") or b.get("demo"): continue
        if g.get("kind") == "image": out[b["id"]], why[b["id"]] = 0, {"c": 0.0, "bad": "c", "img": 1}; continue  # مصورة بلا نص: تُعرض بصورها
        if not (b.get("ocr") or g.get("kind") == "text"): continue
        sh = jl(os.path.join(D, "books", b["id"] + ".json")) or {}
        w, u = (g.get("parts") or {}).get("text"), g.get("unk")
        if w is None:
            if not sh.get("pages"): w = 0.0
            else:
                SQ = SQ or mod("scan-qa")
                u = SQ.unk_rate(sh["pages"]); w = 0.0 if u is None else max(0.0, min(1.0, 1 - (u - 0.01) / 0.07)); u = None if u is None else 100 * u
        ok, r = judge(b, coverage(b, sh), 100.0 * w, raw_text.get(b["id"]), match(jl(os.path.join(D, "qa", "verify", b["id"] + ".json"))), bool((g.get("ver") or {}).get("stale")), u)
        if not ok: out[b["id"]] = need(r); why[b["id"]] = r
        elif not b.get("hidden"):
            x = [i + 1 for i, t in enumerate(sh.get("pages") or []) if OQ.foreign(t)]
            if x: pg[b["id"]] = x
    return {"th": TH, "match": MATCH, "words": WORDS, "min_text": TEXT, "max_unk": MAX_UNK, "b": dict(sorted(out.items())), "why": dict(sorted(why.items())), "pg": dict(sorted(pg.items())),
            "note": "ق-١٠١: يعرض للزائر المصورة وحدها لما في b. السبب في why: c المقابلة بالصور، m صحة الألفاظ (k: m عينة على الصور، w المعجم)، s السلامة العامة، bad ما لم يبلغ حده. pg صفحات في كتب ظاهرة فيها ما ليس من الكتاب، تُحجب وحدها. لا استثناء يدوي؛ وما يعتمده المدير يُضبط lvl=ok في بطاقته."}
