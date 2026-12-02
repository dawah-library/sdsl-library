"""قياس البديل المجاني (aigw) مقابل مخرج Gemini الموجود لمقاطع السور: صلاحية JSON/التقسيم، وتطابق حدود المقاطع (±١ آية). لا يكتب في data/."""
import importlib.util, json, os, sys, time
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "tools"))
os.environ["AIGW_FALLBACK"] = "1"
sp = importlib.util.spec_from_file_location("qs", os.path.join(ROOT, "tools", "quran-sections.py")); qs = importlib.util.module_from_spec(sp); sp.loader.exec_module(qs)
import tashjir as T, aigw
qs_ = json.load(open(os.path.join(ROOT, "data", "quran", "uthmani.json"), encoding="utf-8"))["suras"]
S = [int(x) for x in os.environ.get("ALT_SURAS", "13,14,30,31,32,34,35,41,42,44").split(",")]
tot = ok = 0; P = R = 0; nb = 0; ng = 0; secs = 0
for s in S:
    g = qs.jl(os.path.join(qs.OUT, "%d.json" % s))
    sura = next(x for x in qs_ if x["n"] == s)
    if not g: continue
    ay = [a.replace("\ufeff", "") for a in sura["ayat"]]; n = len(ay)
    tf = qs.jl(os.path.join(qs.Q, "tafsir", "saddi", "%d.json" % s), None); tt = ""
    if isinstance(tf, dict): tf = tf.get("ayat") or tf.get("a") or list(tf.values())
    if isinstance(tf, list): tt = "\n".join("%d: %s" % (i + 1, (x if isinstance(x, str) else json.dumps(x, ensure_ascii=False))[:500]) for i, x in enumerate(tf))[:30000]
    pr = qs.PROMPT.format(name=sura["name"], n=n, ayat="\n".join("%d: %s" % (i + 1, a) for i, a in enumerate(ay))[:40000], tafsir=tt or "(غير متوفر)")
    out = T.aigw_fallback(pr); tot += 1
    sec = qs.validate(out.get("sec") if isinstance(out, dict) else None, n)
    print("سورة %d (%d آية): %s | gemini=%s" % (s, n, "صالح %d مقاطع" % len(sec) if sec else "غير صالح", [x[0] for x in g["sec"]]), "alt=%s" % ([x[0] for x in sec] if sec else None), flush=True)
    if not sec: continue
    ok += 1
    gb = [x[0] for x in g["sec"]][1:]; ab = [x[0] for x in sec][1:]
    ng += len(gb); nb += len(ab)
    P += sum(1 for a in ab if any(abs(a - b) <= 1 for b in gb)); R += sum(1 for b in gb if any(abs(a - b) <= 1 for a in ab))
    time.sleep(3)
print("RESULT qsec: suras=%d valid=%d boundary_precision=%.0f%% boundary_recall=%.0f%% (±1 آية؛ مرجع Gemini، لا حقيقة مطلقة)" % (tot, ok, 100 * P / max(1, nb), 100 * R / max(1, ng)))
