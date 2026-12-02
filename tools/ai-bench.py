#!/usr/bin/env python3
"""قياس محركات الذكاء الاصطناعي المجانية مقابل مرجع Gemini على مهام المكتبة الحقيقية.

ضابط القبول (قرار المالك 2026-12): لا يُربط بديل بأي مهمة قبل قياسه مقابل Gemini عليها؛
الترقية إلى سلاسل aigw مشروطة بمساواة Gemini flash أو التفوق عليه في نتائج هذا القياس.

المهام:
  tashkeel  إعادة تشكيل نصوص منشورة وراجعها البشر (data/tashkeel وdata/hadith) بعد تجريدها؛
            المقياس: اتفاق علامات التشكيل مع المنشور حرفًا حرفًا (aigw.units بعد aigw.graft).
  ocrfix    تصحيح نص أُفسد آليًّا بأخطاء OCR نمطية (همزات، ة/ه، ى/ي)؛ المقياس: نسبة الاسترجاع.
  summary   تلخيص صفحات كتب؛ المقياس: متوسط درجة 1-5 من محكمين اثنين من عائلتين مختلفتين.

لا ينشر ولا يغيّر بيانات المكتبة ولا يكتب شيئًا تحت data/ (مسارات data/ تُطلق النشر).
الناتج المتفق عليه مع البوابة: tools/aigw-state/ai-bench.json بالصيغة
  {"المهمة": [["المزوّد","النموذج",درجة], ...]}  (درجة من 0 إلى 1 نسبةً إلى مرجع Gemini؛ القبول ≥ 0.8)
العينة ثابتة: البذرة SEED نفسها تختار العناصر نفسها من بيانات المستودع المُنسَّخة.

الاستعمال: python3 tools/ai-bench.py [--task all|tashkeel|ocrfix|summary] [--n 8] [--engines groq/openai/gpt-oss-120b,...]
مفاتيح البيئة: GROQ_API_KEY، CLOUDFLARE_AI_TOKEN + CLOUDFLARE_ACCOUNT_ID، OPENROUTER_API_KEY، GEMINI_API_KEY..GEMINI_API_KEY_20.
"""
import argparse, difflib, glob, json, os, random, sys, time, urllib.error

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import aigw

SEED = 20261202
BUDGET_MIN = int(os.environ.get("BENCH_MINUTES", "25"))
T0 = time.time()

# المرشحون الخمسة + مرجعا Gemini (قرار المالك: القياس مقابل Gemini قبل أي ربط)
ENGINES = [
    ("gemini", "gemini-flash-latest"),        # مرجع الإنتاج
    ("gemini", "gemini-flash-lite-latest"),   # مرجع الحصة الواسعة
    ("groq", "openai/gpt-oss-120b"),
    ("cf", "@cf/qwen/qwen3.8-27b"),
    ("or", "nvidia/nemotron-3-ultra-550b-a55b:free"),
    ("or", "google/gemma-4-31b-it:free"),
    ("cf", "@cf/deepseek-ai/deepseek-v4-flash"),
]
# محكما التلخيص من عائلتين مختلفتين (بعيدًا عن Gemini حفاظًا على حصته اليومية)
JUDGES = [("groq", "openai/gpt-oss-120b"), ("cf", "@cf/meta/llama-3.3-70b-instruct-fp8-fast")]
JUDGE_ALT = ("cf", "@cf/google/gemma-4-26b-a4b-it")

# مرجع Gemini يسحب من المفاتيح المحجوزة لخدمات الكتب وحدها (آخر STUDY_KEYS مفتاحًا، ١٥-٢٠ بالإعداد الافتراضي)، لا من مجموعة
# التعرف الضوئي والتشكيل (role="bulk" = ٣-١١) ولا من محجوزات الوكيل التقني (١-٢) ولا جوامع الكلم (١٢-١٤): قاعدة ألا يمسّ القياس مفاتيح OCR.
# الاختيار هنا، لا في سير العمل (الذي يمرّر المفاتيح العشرين). إن تعذّر gkeys أو لم يوجد حجز لا نسحب شيئًا (المهمة تسقط بدل أن تمسّ OCR).
try:
    import gkeys as _g
    _all = [v for _, v in _g._all()]
    _ks = _all[_g._dev_n(len(_all)):]
    _r = _g._reserved_n(len(_ks))
    _POOL = _g.Pool(_ks[-_r:]) if _r else None
except Exception:
    _POOL = None
_gx = set()  # مفاتيح Gemini المستنفدة في هذا التشغيل


def chat(p, m, system, user, max_tokens=1400):
    """نداء واحد لمحاولة واحدة؛ لـ Gemini يدوّر المفاتيح عند 429 حتى نفادها."""
    if time.time() - T0 > BUDGET_MIN * 60: raise TimeoutError("bench budget")
    if p != "gemini":
        return aigw._chat(p, m, system, user, max_tokens)
    if _POOL is None or not _POOL.ks: raise KeyError("no gemini key")
    last = None
    for k in _POOL.order(_gx):
        if not _POOL.ready(k): continue
        os.environ["GEMINI_API_KEY"] = k
        _POOL.pace(k)
        try:
            return aigw._chat(p, m, system, user, max_tokens)
        except urllib.error.HTTPError as e:
            last = e
            if e.code == 429:
                _gx.add(k); _POOL.cool(k, 45); continue
            _POOL.cool(k, 15); raise
    raise last if last else KeyError("no gemini key")


# ---------- العينة الثابتة ----------

def gold_pages():
    """(معرف، نص منشور مشكول) من صفحات data/tashkeel وأحاديث data/hadith المنشورة."""
    out = []
    for f in sorted(glob.glob("data/tashkeel/*/*.json")):
        book = f.split("/")[-2]
        try: d = json.load(open(f))
        except ValueError: continue
        for pg, v in d.items():
            t = (v.get("t") or "").strip()
            if len(t) >= 120: out.append(("%s/%s" % (book, pg), t))
    for f in sorted(glob.glob("data/hadith/*.json")):
        coll = f.split("/")[-1][:-5]
        if coll in ("index",) or coll.startswith(("jawami-", "k")): continue
        try: d = json.load(open(f))
        except ValueError: continue
        if not isinstance(d, dict): continue
        for hid, v in d.items():
            if not isinstance(v, dict): continue
            t = (v.get("full") or v.get("m") or "").strip()
            if len(t) >= 120: out.append((hid, t))
    return out


def sample(task, n):
    pages = gold_pages()
    rnd = random.Random(SEED + hash(task) % 1000)
    idx = list(range(len(pages))); rnd.shuffle(idx)
    return [pages[i] for i in idx[:n]]


# ---------- المهام ----------

_CONF = [("أ", "ا"), ("إ", "ا"), ("آ", "ا"), ("ة", "ه"), ("ى", "ي"), ("ؤ", "و"), ("ئ", "ي")]

def corrupt(t, rnd, p=0.35):
    out = []
    for ch in t:
        hit = False
        for a, b in _CONF:
            if ch == a and rnd.random() < p: out.append(b); hit = True; break
        out.append(ch) if not hit else None
    return "".join(out)


SYS_OCR = "أنت مدقق نصوص عربية. النص التالي خرج من تعرف ضوئي (OCR) فاختلطت فيه الهمزات والتاء المربوطة بالهاء والألف المقصورة بالياء. أعد النص نفسه مصححًا دون أي شرح أو زيادة."
SYS_SUM = "أنت ملخص علمي. لخّص النص التالي في فقرة واحدة لا تتجاوز ٦٠ كلمة، بأمانة لمعناه ودون إضافة من عندك."
SYS_JUDGE = "أنت محكم لغوي. قيّم جودة التلخيص التالي للنص الأصلي من 1 إلى 5 (الأمانة للمعنى، الإيجاز، سلامة اللغة). أجب بصيغة JSON فقط: {\"score\": N, \"why\": \"سبب موجز\"}."


def run_tashkeel(eng, items):
    p, m = eng; rows = []
    for gid, gold in items:
        base = aigw.strip(gold)[:900]
        gp, seen = [], 0  # خذ من المنشور مقدار حروف النص المجرد نفسه
        for ch in gold:
            gp.append(ch)
            if not aigw._isM(ch): seen += 1
            if seen >= len(base): break
        goldp = "".join(gp)
        t0 = time.time()
        try:
            out = chat(p, m, aigw.SYS, base)
            g = aigw.graft(base, out) if out else None
            if g is None:
                rows.append({"id": gid, "ok": 0, "why": "letters-changed" if out else "empty"}); continue
            gu, ou = aigw.units(goldp), aigw.units(g)
            n = min(len(gu), len(ou)); same = sum(1 for i in range(n) if gu[i] == ou[i])
            rows.append({"id": gid, "ok": 1, "score": same / n if n else 0, "ms": int((time.time() - t0) * 1000)})
        except Exception as e:
            rows.append({"id": gid, "ok": 0, "why": type(e).__name__})
    return rows


def run_ocrfix(eng, items):
    p, m = eng; rows = []
    rnd = random.Random(SEED)
    for gid, gold in items:
        base = aigw.strip(gold)[:900]
        bad = corrupt(base, rnd)
        t0 = time.time()
        try:
            out = chat(p, m, SYS_OCR, bad)
            if not out:
                rows.append({"id": gid, "ok": 0, "why": "empty"}); continue
            score = difflib.SequenceMatcher(None, base, out.strip()).ratio()
            rows.append({"id": gid, "ok": 1, "score": score, "ms": int((time.time() - t0) * 1000)})
        except Exception as e:
            rows.append({"id": gid, "ok": 0, "why": type(e).__name__})
    return rows


def run_summary(eng, items):
    p, m = eng; rows = []
    for gid, gold in items:
        src = gold[:1500]
        t0 = time.time()
        try:
            out = chat(p, m, SYS_SUM, src)
            if not out:
                rows.append({"id": gid, "ok": 0, "why": "empty"}); continue
            scores = []
            for j in JUDGES:
                if j == eng: j = JUDGE_ALT
                try:
                    jd = chat(j[0], j[1], SYS_JUDGE, "النص الأصلي:\n%s\n\nالتلخيص:\n%s" % (src, out), max_tokens=200)
                    import re as _re
                    mm = _re.search(r"\{[^{}]*\}", jd or "", _re.S)
                    scores.append(max(1, min(5, int(json.loads(mm.group(0))["score"]))))
                except Exception: pass
            if not scores:
                rows.append({"id": gid, "ok": 0, "why": "no-judge"}); continue
            rows.append({"id": gid, "ok": 1, "score": sum(scores) / len(scores), "ms": int((time.time() - t0) * 1000)})
        except Exception as e:
            rows.append({"id": gid, "ok": 0, "why": type(e).__name__})
    return rows


TASKS = {"tashkeel": run_tashkeel, "ocrfix": run_ocrfix, "summary": run_summary}


def rel_score(task, per_engine):
    """درجة كل محرك نسبة إلى مرجع Gemini (gemini-flash-latest) على المهمة، مقصوصة عند 1."""
    base = per_engine.get("gemini/gemini-flash-latest", {}).get("agg", {}).get("score")
    if not base: return None  # لا قياس نسبيًّا بلا مرجع: لا تُكتب المهمة ولا يُعتمد أحد هذه الجولة
    out = []
    for key, d in per_engine.items():
        g = d.get("agg", {}).get("score")
        if g is None: continue
        p, m = key.split("/", 1)
        out.append([p, m, 1.0 if key == "gemini/gemini-flash-latest" else round(min(1.0, g / base), 4)])
    return out


def agg(rows):
    ok = [r for r in rows if r.get("ok")]
    ms = sorted(r["ms"] for r in ok if "ms" in r)
    return {"n": len(rows), "ok": len(ok), "fail": len(rows) - len(ok),
            "score": round(sum(r["score"] for r in ok) / len(ok), 4) if ok else None,
            "p50_ms": ms[len(ms) // 2] if ms else None}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--task", default="all")
    ap.add_argument("--n", type=int, default=8)
    ap.add_argument("--engines", default="")
    a = ap.parse_args()
    engines = ENGINES
    if a.engines.strip():
        engines = [tuple(x.split(":", 1)) for x in a.engines.split(",")]
    tasks = list(TASKS) if a.task == "all" else [a.task]
    res = {"seed": SEED, "at": time.strftime("%Y-%m-%d"), "engines": {}}
    for eng in engines:
        key = "%s/%s" % eng
        res["engines"][key] = {}
        for t in tasks:
            if time.time() - T0 > BUDGET_MIN * 60: break
            print(">> %s | %s" % (key, t), flush=True)
            run = TASKS[t](eng, sample(t, a.n))
            res["engines"][key][t] = {"rows": run, "agg": None}
            res["engines"][key][t]["agg"] = agg(run)
            print("   ", json.dumps(res["engines"][key][t]["agg"], ensure_ascii=False), flush=True)
    os.makedirs("tools/aigw-state", exist_ok=True)
    day = res["at"]
    jp = "tools/aigw-state/ai-bench-full-%s.json" % day
    json.dump(res, open(jp, "w"), ensure_ascii=False, indent=1)
    gate = {}  # الصيغة المتفق عليها مع البوابة: {"المهمة": [["المزوّد","النموذج",درجة], ...]}
    for t in tasks:
        per = {k: v.get(t, {}) for k, v in res["engines"].items() if t in v}
        rel = rel_score(t, per)
        if rel: gate[t] = rel
    gp = "tools/aigw-state/ai-bench.json"
    json.dump(gate, open(gp, "w"), ensure_ascii=False, indent=1)
    lines = ["# قياس المحركات المجانية مقابل Gemini — %s" % day, "",
             "العينة ثابتة (بذرة %d). الدرجة في ai-bench.json نسبة إلى مرجع gemini-flash-latest (=1)؛ القبول عند البوابة ≥ 0.8." % SEED, ""]
    for t in tasks:
        lines += ["## %s" % t, "", "| المحرك | نجح/المجموع | الدرجة الخام | النسبة للمرجع | p50 (مللي ث) |", "|---|---|---|---|---|"]
        relmap = {("%s/%s" % (p, m)): s for p, m, s in gate.get(t, [])}
        for key, d in res["engines"].items():
            g = d.get(t, {}).get("agg") or {}
            lines.append("| %s | %s/%s | %s | %s | %s |" % (key, g.get("ok", "-"), g.get("n", "-"), g.get("score", "-"), relmap.get(key, "-"), g.get("p50_ms", "-")))
        lines.append("")
    mp = "tools/aigw-state/ai-bench-%s.md" % day
    open(mp, "w").write("\n".join(lines))
    print("wrote", jp, gp, mp)


if __name__ == "__main__":
    main()
