"""قياس البديل المجاني (aigw) مقابل مخرج Gemini الموجود لمقاطع السور: صلاحية JSON/التقسيم، وتطابق حدود المقاطع (±١ آية). لا يكتب في data/."""
import importlib.util, json, os, sys, time
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "tools"))
os.environ["AIGW_FALLBACK"] = "1"
sp = importlib.util.spec_from_file_location("qs", os.path.join(ROOT, "tools", "quran-sections.py")); qs = importlib.util.module_from_spec(sp); sp.loader.exec_module(qs)
import tashjir as T, aigw
qs_ = json.load(open(os.path.join(ROOT, "data", "quran", "uthmani.json"), encoding="utf-8"))["suras"]
S = [int(x) for x in os.environ.get("ALT_SURAS", "13,14,30,31,32,34,35,41,42,44").split(",")]
import re, urllib.request, urllib.error
MODEL = os.environ.get("ALT_MODEL", "")
def orq(prompt):
    if not MODEL: return T.aigw_fallback(prompt)
    body = json.dumps({"model": MODEL, "messages": [{"role": "system", "content": "أخرج JSON صالحًا فقط بلا شرح ولا أسوار شيفرة."}, {"role": "user", "content": prompt}], "temperature": 0, "max_tokens": 6000, "response_format": {"type": "json_object"}}).encode()
    for att in range(3):
        try:
            req = urllib.request.Request("https://openrouter.ai/api/v1/chat/completions", data=body, headers={"content-type": "application/json", "authorization": "Bearer " + os.environ["OPENROUTER_API_KEY"]})
            j = json.loads(urllib.request.urlopen(req, timeout=240).read())
            t = (j["choices"][0]["message"].get("content") or "").strip()
            return json.loads(re.sub(r"^```json|```$", "", t))
        except urllib.error.HTTPError as e:
            print("  OR", MODEL, e.code, e.read()[:80], flush=True)
            if e.code == 429: time.sleep(20 * (att + 1))
            else: return None
        except Exception as e:
            print("  OR خطأ", str(e)[:80], flush=True); return None
    return None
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
    out = orq(pr); tot += 1
    sec = qs.validate(out.get("sec") if isinstance(out, dict) else None, n)
    print("سورة %d (%d آية): %s | gemini=%s" % (s, n, "صالح %d مقاطع" % len(sec) if sec else "غير صالح", [x[0] for x in g["sec"]]), "alt=%s" % ([x[0] for x in sec] if sec else None), flush=True)
    if not sec: continue
    ok += 1
    gb = [x[0] for x in g["sec"]][1:]; ab = [x[0] for x in sec][1:]
    ng += len(gb); nb += len(ab)
    P += sum(1 for a in ab if any(abs(a - b) <= 1 for b in gb)); R += sum(1 for b in gb if any(abs(a - b) <= 1 for a in ab))
    time.sleep(3)
print("RESULT qsec[%s]: suras=%d valid=%d boundary_precision=%.0f%% boundary_recall=%.0f%% (±1 آية؛ مرجع Gemini، لا حقيقة مطلقة)" % (MODEL or "aigw", tot, ok, 100 * P / max(1, nb), 100 * R / max(1, ng)))
