#!/usr/bin/env python3
"""القارئان المجانيان: هل يغني اتفاقهما عن المفاتيح الدقيقة في مراجعة الكتب المصورة؟ (موافقة المدير ٢ يناير ٢٠٢٧)

يقرأ Qari وTesseract صورة الصفحة كلٌّ وحده، وتُقابل القراءتان كلمةً كلمة، ثم تُقابلان بالنص المدقق عندنا.
المطلوب معرفته: كم كلمة اتفقا عليها، وكم منها خطأ لا يكشفه اتفاقهما. لا يغيّر كتابًا.
  python3 tools/two-readers.py plan                    أجزاء العمل
  python3 tools/two-readers.py read <الجزء>             يقرأ صفحات الجزء ← out/two/<الجزء>.json
  python3 tools/two-readers.py report <المجلد>          الخلاصة ← data/bench/two-readers.json"""
import difflib, glob, importlib.util, json, os, random, re, sys, tempfile, time
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); sys.path.insert(0, HERE)
# كتب دُقق نصها على صورها وقيس خطؤها بأقل من ٢٫٥ لكل ألف كلمة (data/qa/verify)
BOOKS = ["p32658dc3", "p3f8e091b", "pdbfbb888", "p7719f53a", "p349fd979", "pc7ca2eea", "p25133794", "pf2a3a079", "p4289f23d", "p8f81a716"]
PER, SIZE = 10, 5
jl = lambda p: json.load(open(p, encoding="utf-8"))


def body(t): return re.sub(r"\[ص: ?\d+\]|[#*@_>%=|]", " ", t)


def words(t):
    """الكلمات بحروفها بلا تشكيل: الهمزات والتاء المربوطة تبقى لأن الخطأ فيها خطأ."""
    t = re.sub(r"[ً-ْٰـۖ-ۭ]", "", body(t)).replace("ٱ", "ا")
    for a, b in (("ﷺ", " صلى الله عليه وسلم "), ("ﷻ", " جل جلاله ")): t = t.replace(a, b)
    return re.findall(r"[ء-ي]+", t)


def sample():
    out = []
    for b in BOOKS:
        P = jl(os.path.join(ROOT, "data", "books", b + ".json"))["pages"]
        ok = [i + 1 for i, t in enumerate(P) if i > 5 and 120 <= len(words(t)) <= 420]
        out += [(b, p) for p in sorted(random.Random(b).sample(ok, min(PER, len(ok))))]
    return [out[i:i + SIZE] for i in range(0, len(out), SIZE)]


def read(k):
    argv, sys.argv = sys.argv, sys.argv[:1]
    sp = importlib.util.spec_from_file_location("ocr_pdf", os.path.join(HERE, "ocr-pdf.py")); O = importlib.util.module_from_spec(sp); sp.loader.exec_module(O); sys.argv = argv
    import qari
    R = []; by = {}
    for b, p in sample()[k]: by.setdefault(b, []).append(p)
    for b, ps in by.items():
        pdf = O.local_pdf(b)
        if not pdf: continue
        with tempfile.TemporaryDirectory() as td: T = {p: O.tess_page(pdf, p, td) for p in ps}
        for p in ps:
            t0 = time.time(); q = qari.qari_pages(pdf, [p]).get(p, "")
            R.append({"b": b, "p": p, "t": T[p], "q": q, "qc": qari.CONF.get(p), "sec": round(time.time() - t0)})
    os.makedirs("out/two", exist_ok=True); json.dump(R, open("out/two/%02d.json" % k, "w", encoding="utf-8"), ensure_ascii=False)


def match(a, b):
    """مواضع كلمات a التي لها مقابل مطابق في b بترتيبه."""
    return {i + d for i, _, n in difflib.SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks() for d in range(n)}


def judge(q, t, ref):
    Q, T, R = words(q), words(t), words(ref)
    agree, good = match(Q, T), match(Q, R)
    return {"n": len(Q), "ref": len(R), "agree": len(agree), "silent": len(agree - good), "q_err": len(Q) - len(good), "miss": len(R) - len(match(R, Q)),
            "t_err": len(T) - len(match(T, R)), "ex": [" ".join(Q[max(0, i - 2):i + 3]) for i in sorted(agree - good)][:6]}


def report(d):
    rows = []
    for f in sorted(glob.glob(os.path.join(d, "**", "*.json"), recursive=True)):
        for r in jl(f):
            j = judge(r["q"], r["t"], jl(os.path.join(ROOT, "data", "books", r["b"] + ".json"))["pages"][r["p"] - 1]); rows.append({"b": r["b"], "p": r["p"], "sec": r["sec"], "qc": r["qc"], **j})
    s = lambda k: sum(r[k] for r in rows)
    res = {"date": time.strftime("%Y-%m-%d"), "pages": len(rows), "words": s("ref"), "sec_per_page": round(s("sec") / max(1, len(rows))),
           "agree_pct": round(100 * s("agree") / max(1, s("n")), 1), "silent_per_1000": round(1000 * s("silent") / max(1, s("agree")), 2),
           "qari_err_pct": round(100 * s("q_err") / max(1, s("n")), 1), "qari_miss_pct": round(100 * s("miss") / max(1, s("ref")), 1), "rows": rows}
    p = os.path.join(ROOT, "data", "bench", "two-readers.json"); json.dump(res, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(json.dumps({k: v for k, v in res.items() if k != "rows"}, ensure_ascii=False))


if __name__ == "__main__":
    c = sys.argv[1]
    if c == "plan": print("shards=" + json.dumps(list(range(len(sample())))))
    elif c == "read": read(int(sys.argv[2]))
    else: report(sys.argv[2])
