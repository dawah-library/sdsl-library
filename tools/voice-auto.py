#!/usr/bin/env python3
"""متابعة التسجيل الصوتي آليًّا كل يوم (ق-٨٨، طلب المدير ١ يناير ٢٠٢٧: «ضع آلية لتتابع العمل آليًّا») — docs/hadith-voice.md، voice-auto.yml
ما لم يُسجَّل من «معنى الحديث» ومن مقاطع رحلة التفسير ← مراجعة تشكيله (tools/voice-review.py) ← تسجيله بـ«٤ المحسَّن» ← نشر ما طابق لفظه وحده.
وما اختلف فيه المراجعون أو خالف لفظه يُترك ويُكتب سببه في data/qa/voice-auto.json، ويُعاد مرة واحدة بعد أسبوع.
  python3 tools/voice-auto.py segs                 مقاطع التفسير المرشحة (لـ tools/rihla-segs.js)
  python3 tools/voice-auto.py prep <كم حديثًا> <كم مقطعًا> <ملف مقاطع التفسير>
  python3 tools/voice-auto.py finish <مجلد التسجيلات>   يكتب البيانات، ويطبع ما يُرفع في up-sharh.txt وup-tafsir.txt"""
import datetime, glob, importlib.util as iu, json, os, re, shutil, sys, time
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); D = os.path.join(ROOT, "data"); LOG = os.path.join(D, "qa", "voice-auto.json"); DAY = datetime.date.today().isoformat(); T0 = time.time()


def mod(n):
    s = iu.spec_from_file_location(n.replace("-", "_"), os.path.join(ROOT, "tools", n + ".py")); m = iu.module_from_spec(s); s.loader.exec_module(m); return m


N, V, RA = mod("nass-audio"), mod("voice-review"), mod("rihla-audio"); TK = N.TK
def jl(*p, d=None):
    f = os.path.join(D, *p); return json.load(open(f, encoding="utf-8")) if os.path.exists(f) else d
def js(o, *p, **k): json.dump(o, open(os.path.join(D, *p), "w", encoding="utf-8"), ensure_ascii=False, **(k or {"separators": (",", ":")}))


def due(L, i, sig):
    """جديد، أو تغيّر نصه، أو رُد مرة وحدة ومضى أسبوع."""
    x = L.get(i)
    return not x or x.get("sig") != sig or (x.get("st") in ("مراجَع", "تعذر") and x["at"] < DAY) or (x.get("n", 1) < 2 and x["at"] <= (datetime.date.today() - datetime.timedelta(days=7)).isoformat())


def hadiths(L):
    """(الرقم، الملف، بصمة النص) لما يصلح ولم يُسجَّل نصه الحالي، على ترتيب البخاري."""
    A = (jl("sharh", "audio.json", d={}) or {}).get("items", {}); O = []
    for f in glob.glob(os.path.join(D, "sharh", "c", "bukhari-*.json")):
        for i, c in json.load(open(f, encoding="utf-8")).items():
            n = i.split(":")[1]; s = c.get("s") or {}; h = TK.fnv("\n".join(s[k] for k in ("murad", "ijmali", "usul") if s.get(k)))
            if c.get("hold") or (i in A and A[i][2] == h) or not due(L, i, h) or not N.text(n)[0]: continue
            O.append((n, os.path.basename(f), h))
    return sorted(O, key=lambda x: float(x[0]))


def segs(L):
    M = jl("tafsir", "audio.json"); return [x[0] for s in jl("tafsir", "toc.json")["s"] for x in s[2] if x[0] not in M["done"]]


def prep(nh, nt, sf):
    L = jl("qa", "voice-auto.json", d={}); S, T = [], []
    def log(i, h, r): L[i] = {"at": DAY, "sig": h, "n": (L[i].get("n", 1) + (L[i].get("st") not in ("مراجَع", "تعذر")) if (L.get(i) or {}).get("sig") == h else 1), **r}
    for n, f, h in hadiths(L):
        if len(S) >= nh or time.time() - T0 > 2100: break
        i = "bukhari:" + n; s = json.load(open(os.path.join(D, "sharh", "c", f), encoding="utf-8"))[i]["s"]; P = jl("tashkeel", "_sharh", f); fx, op, dead = [], [], False
        for k in ("murad", "ijmali", "usul"):
            if not s.get(k): continue
            t = V.nom(TK.unpack(s[k], P[TK.fnv(s[k])])); r = V.review(t)
            if r is None: dead = True; break
            fx += r["fix"]; op += r["open"]; P[TK.fnv(s[k])] = TK.pack(s[k], r["t"])
        if dead: log(i, h, {"st": "تعذر"}); print(i, "تعذر المراجعون"); break
        js(P, "tashkeel", "_sharh", f)  # ما اتفق عليه المراجعون ينفع القارئ ولو تأخر التسجيل
        log(i, h, {"st": "اختُلف في ضبطه" if op else "مراجَع", "fix": fx, **({"open": op} if op else {})}); print(i, L[i]["st"], "صُحح", len(fx), fx, op, flush=True)
        if not op: S.append(n)
    G = json.load(open(sf, encoding="utf-8")) if os.path.exists(sf) else {}; W = jl("tafsir", "_voice.json")
    for i, K in G.items():
        if len(T) >= nt or time.time() - T0 > 2700: break
        h = TK.fnv("\n".join(K))
        if not K or not due(L, i, h): continue
        if any(len(V.MARK.findall(t)) < 0.45 * len(re.findall("[\u0621-\u064a]", t)) for t in K.values()): print(i, "ينتظر التشكيل"); continue
        if any(re.search("[{﴿0-9٠-٩]", N.spoken(t)) for t in K.values()): log(i, h, {"st": "فيه آية أو رقم"}); continue
        ks = list(K); r = V.review("\n".join(V.nom(K[k]).replace("\n", " ") for k in ks))
        if r is None: log(i, h, {"st": "تعذر"}); print(i, "تعذر المراجعون"); break
        log(i, h, {"st": "اختُلف في ضبطه" if r["open"] else "مراجَع", "fix": r["fix"], **({"open": r["open"]} if r["open"] else {})}); print(i, L[i]["st"], r["fix"], r["open"], flush=True)
        if not r["open"]: W[i] = dict(zip(ks, r["t"].split("\n"))); T.append(i)
    js(W, "tafsir", "_voice.json"); js(L, "qa", "voice-auto.json", indent=0)
    with open(os.environ.get("GITHUB_OUTPUT", "/dev/stdout"), "a") as fh: fh.write("m=%s\n" % json.dumps([{"k": "s", "i": n} for n in S] + [{"k": "t", "i": i} for i in T]))


def finish(d):
    L = jl("qa", "voice-auto.json", d={}); US, UT, ns = [], [], []
    for f in sorted(glob.glob(d + "/sharh-*.json")):
        r = json.load(open(f, encoding="utf-8")); i = "bukhari:" + r["n"]
        if r["bad"]: L[i].update(st="خالف لفظه", bad=[[x[1], x[2]] for x in r["bad"]]); print(i, "رُد", r["bad"]); continue
        ns.append(r["n"])
    if ns: N.publish(",".join(ns), d)
    A = (jl("sharh", "audio.json", d={}) or {}).get("items", {})
    for n in ns:
        i = "bukhari:" + n
        if i in A: L[i]["st"] = "منشور"; US.append(i.replace(":", "-") + ".mp3"); shutil.copy("%s/sharh-%s.mp3" % (d, n), "%s/%s" % (d, US[-1]))
    RA.publish(d); M = jl("tafsir", "audio.json"); W = jl("tafsir", "_voice.json")
    for f in glob.glob(d + "/ra-*.json"):
        i = os.path.basename(f)[3:-5].replace("-", ":"); R = json.load(open(f, encoding="utf-8")); bad = [[q[1], q[2]] for x in R.values() for q in x["p"] if q[0] > N.BAD]
        if bad or i not in M["done"]: L.setdefault(i, {"at": DAY, "sig": ""}).update(st="خالف لفظه", bad=bad); print(i, "رُد", bad); continue
        L.setdefault(i, {"at": DAY, "sig": ""})["st"] = "منشور"; UT += [k + ".mp3" for k in W[i]]
    for n, U in (("sharh", US), ("tafsir", UT)): open("%s/up-%s.txt" % (d, n), "w").write("".join(x + "\n" for x in U))
    js(L, "qa", "voice-auto.json", indent=0); print("نُشر", len(US), "حديثًا و", len([x for x in L.values() if x["at"] == DAY and x["st"] == "منشور"]), "في اليوم")


if __name__ == "__main__":
    a = sys.argv[1:]
    if a[0] == "segs": print(" ".join(segs(jl("qa", "voice-auto.json", d={}))[:6]))
    elif a[0] == "prep": prep(int(a[1]), int(a[2]), a[3])
    else: finish(a[1])
