#!/usr/bin/env python3
"""استدراك ما فات المفرغين: يُقابل تسجيل كل درس بالشرح المطبوع، فيظهر من كلام الشيخ ما ليس فيه، بموضعه ووقته (ق-٨٨، docs/silsila.md).

    python3 tools/sharh_gaps.py listen <السلسلة> --shard 0/8   # سماع كل درس بالمحرك المحلي المجاني (بأزمنته)، بلا حصة
    python3 tools/sharh_gaps.py compare <السلسلة>              # ما ليس في المطبوع ← data/sharh-gaps/<السلسلة>/<الدرس>.json
    python3 tools/sharh_gaps.py recheck <السلسلة>              # سماع ثانٍ لمواضع النقص وحدها بالمحرك الأدق
    python3 tools/sharh_gaps.py judge <السلسلة>                # مدقق Gemini يسمع الموضع نفسه: يغلق ما ليس نقصًا، ويقترح نص الباقي وموضعه
    python3 tools/sharh_gaps.py show <السلسلة> [الدرس]         # للمراجعة: الكلام بقراءتيه، وما قبله في المطبوع
    python3 tools/sharh_gaps.py ok <السلسلة> <الرقم> [نص مصحح] | no <السلسلة> <الرقم> سبب
    python3 tools/sharh_gaps.py apply <السلسلة> [--check]      # يضع المقبول وحده حاشيةً في موضعه، بعزوه إلى الدرس ووقته

لا يدخل الكتاب شيء بلا مراجعة (state=ok)، والمتن والتعليقات المطبوعة لا تتغير.
"""
import collections, glob, json, math, os, re, sys, tempfile
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(ROOT, "tools"))
from burhami_align import norm
AR = str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩"); EN = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")
NOTE = re.compile(r"(?m)^\(([٠-٩]+)\) "); REF = re.compile(r"(?<=\S) \(([٠-٩]{1,2})\)(?=[\s».،؛:)\]}؟!\"]|$)")
MARK = "استدراك من تسجيل الدرس"; MIN = 18  # أقل ما يُعد نقصًا بالكلمات
P = lambda *a: os.path.join(ROOT, *a)


def jl(p, d=None):
    try: return json.load(open(P(p), encoding="utf-8"))
    except FileNotFoundError: return d
def jw(p, o, **k):
    os.makedirs(os.path.dirname(P(p)), exist_ok=True)
    with open(P(p), "w", encoding="utf-8") as f: json.dump(o, f, ensure_ascii=False, **(k or {"indent": 1}))


def stem(w):
    w = re.sub(r"^(?:وال|فال|بال|كال|لل|ال|و|ف)(?=\w{3})", "", w); return re.sub(r"(?:ها|هم|نا|ون|ين|ات|ه|ي)$", "", w) if len(w) > 4 else w
COMMON = {stem(w) for w in "في من على الى عن ان انه انها هذا هذه ذلك الذي التي ما لا لم لن قد كان يكون هو هي او ثم اذا كما يعني قال يقول نقول الله صلي عليه وسلم رسول النبي كل بعد قبل مع عند اي ايضا لان فلا ولا وهو وهي بن ابن عنه رضي رحمه تعالي طيب نعم هنا".split()}


# المفرغون صاغوا كلام الشيخ بالفصحى، فلا يُعرف ما كتبوه بتتابع الألفاظ، بل بأصول كلماته النادرة متقاربةً في المطبوع.
# الحدّان مقيسان على درس حقيقي (045): ما هو في الحاشية ٠٫٢٦ فأكثر بالسماع الأول و٠٫٣٥ بالثاني، وهو نفسه إذا حُذفت حاشيته ٠٫٢٠ فأقل غالبًا.
NEAR1, NEAR2, NEARF, RV = .28, .34, .5, 2
EGY = set("ده دي دا اللي احنا ايه بس زي عشان كده كدا يبقي مش لما بتاع بتاعه بتاعنا خلاص تلاقي شويه حاجه حاجات واحد الواحد ناس الناس انسان الانسان يوم يقوم بقي فيه وفيه علي الي دول دلوقتي طب ليه ازاي برضه برده انت انا يجي لو اصلا فعلا جدا زمان غير عايز عنده".split())

AMI = set("ده دي دا اللي احنا ايه بس زي عشان كده كدا يبقي مش بتاع بتاعه بتاعنا شويه حاجه بقي دول دلوقتي طب ليه ازاي برضه برده عايز".split())  # لا تقع في الفصيح


def root(w):
    w = re.sub(r"^(?:وال|فال|بال|كال|لل|ال)(?=\w{2})", "", w); w = re.sub(r"^[وف](?=\w{3})", "", w); w = re.sub(r"^(?:هي|بي|بت|هت|بن|سي|ست)(?=\w{3})", "", w); w = re.sub(r"^[يتن](?=\w{3})", "", w)
    if len(w) > 4: w = re.sub(r"(?:هما|كما|ها|هم|نا|وا|ون|ين|ان|ات|يه|ه|ي|ك)$", "", w)
    return w[:1] + re.sub("[اوي]", "", w[1:]) if len(w) > 3 else w
def roots(W): return [x for x in (root(w) for w in W if w not in COMMON and w not in EGY and len(w) > 2) if len(x) > 1]


def near(ws, S, R):
    """نصيب الكلمات النادرة من الكلام التي وردت متقاربة في المطبوع (١ كله، ٠ لا شيء منه)."""
    if not R.df: R.df.update(w for p in R.all for w in roots(p))
    N = sum(R.df.values()); g = lambda w: math.log(N / (1 + R.df.get(w, 0))); ws = set(ws); tot = sum(map(g, ws))
    if not tot: return 1.0
    sp = max(25, int(1.5 * len(ws))); m = collections.Counter()
    for z in {(w, j // sp) for j, w in enumerate(S) if w in ws}: m[z[1]] += g(z[0])
    return max([0] + [sum(map(g, ws & set(S[max(0, (z - 1) * sp):(z + 2) * sp]))) / tot for z, _ in m.most_common(5)])


def printed(ws, v, limit):
    """أهو في المطبوع؟ العامي أُعيدت صياغته فيكفيه القليل، والفصيح نُقل بلفظه فلا يُقبل فيه إلا الكثير."""
    return v >= (limit if sum(w in AMI for w in ws) >= .04 * len(ws) else NEARF)


def split(t):
    if t.startswith("______\n"): return "", t.split("\n", 1)[1]
    m = re.split(r"\n_{4,}\n", t, maxsplit=1); return m[0], m[1] if len(m) > 1 else ""


class Ref:
    """الكتاب المطبوع كلمةً كلمة: الصلب وحده لمعرفة الموضع، والصلب والحاشية لمعرفة ما قيل."""
    def __init__(s, books):
        s.pg, s.body, s.at, s.all, s.first, s.df = [], [], [], [], [], collections.Counter()
        for bid, pages in books:
            for i, t in enumerate(pages):
                b, n = split(t); k = len(s.pg); s.first.append(len(s.body)); s.pg.append((bid, i + 1)); s.all.append(norm(b) + norm(n))
                for m in re.finditer(r"\S+", b):
                    for x in norm(m.group(0)): s.body.append(x); s.at.append((k, m.end()))


def locate(R, W):
    """مدى الدرس في الكتاب كله بسلاسله، ومواضع ما قُرئ فيه من الصلب."""
    G = collections.defaultdict(list)
    for i in range(len(W) - 3): G[tuple(W[i:i + 4])].append(i)
    V, hit = collections.Counter(), []
    for q in range(len(R.body) - 3):
        g = G.get(tuple(R.body[q:q + 4]))
        if g and len(g) <= 3: hit.append((g, q)); V[R.at[q][0]] += 1
    if not V: return None
    dens = lambda p: sum(V.get(p + d, 0) for d in range(-3, 4)); best = max(V, key=dens); top = dens(best)
    if top < 12: return None
    a = b = best
    while a > 0 and any(dens(a - d) >= max(6, .08 * top) for d in (1, 2, 3)) and best - a < 60: a -= 1
    while b + 1 < len(R.pg) and any(dens(b + d) >= max(6, .08 * top) for d in (1, 2, 3, 4)) and b - best < 60: b += 1
    from burhami_align import lis
    A = lis(sorted((i, q) for g, q in hit if a <= R.at[q][0] <= b for i in g)); return a, b, A


def gaps(R, segs):
    """segs: [[بداية، نهاية، نص]…]. يعيد (المدى، نسبة ما في المطبوع، [النقص])."""
    W, own = [], []
    for k, s in enumerate(segs):
        for x in norm(s[2]): W.append(x); own.append(k)
    L = locate(R, W)
    if not L: return None, 0, []
    a, b, A = L; lo, hi = max(0, a - 3), min(len(R.pg) - 1, b + 5); T = [w for p in range(lo, hi + 1) for w in R.all[p]]; S = [stem(w) for w in T]
    X = [stem(w) for w in W]; n = len(X); g3 = {tuple(S[i:i + 3]) for i in range(len(S) - 2)}; cov = [0] * n
    for i in range(n - 2):
        if tuple(X[i:i + 3]) in g3: cov[i] = cov[i + 1] = cov[i + 2] = 1
    # الكلام المغطى بكثافته: التفريغ الآلي يخطئ كلمات داخل ما هو في المطبوع
    c = [0]
    for x in cov: c.append(c[-1] + x)
    dens = [(c[min(n, i + 8)] - c[max(0, i - 7)]) / (min(n, i + 8) - max(0, i - 7)) for i in range(n)]
    SR = roots(T)
    SEGW = collections.defaultdict(list)
    for i, k in enumerate(own): SEGW[k].append(i)
    bad = []  # على حد الجمل لا الكلمات
    for k in range(len(segs)):
        I = SEGW.get(k, []); bad.append(bool(I) and sum(dens[i] for i in I) / len(I) < .34)
    out, k = [], 0
    while k < len(segs):
        if not bad[k]: k += 1; continue
        j = k
        while j + 1 < len(segs) and (bad[j + 1] or j + 2 < len(segs) and bad[j + 2] and len(SEGW.get(j + 1, [])) <= 5): j += 1
        # الكلام الطويل يُنظر فيه قطعةً قطعة، فقد يكون بعضه في المطبوع وبعضه فائتًا
        Q, z = [], k
        while z <= j:
            e, c2 = z, len(SEGW.get(z, []))
            while e < j and c2 < 45: e += 1; c2 += len(SEGW.get(e, []))
            if Q and c2 < 20: z0 = Q.pop()[0]
            else: z0 = z
            Q.append((z0, e)); z = e + 1
        V = []; runs = []
        for z, e in Q:
            ws = [W[i] for y in range(z, e + 1) for i in SEGW.get(y, [])]
            if not printed(ws, near(roots(ws), SR, R), NEAR1): V.append((z, e))
        for z, e in V:
            if runs and runs[-1][1] + 1 == z: runs[-1][1] = e
            else: runs.append([z, e])
        for z0, e0 in runs:
            I = [i for z in range(z0, e0 + 1) for i in SEGW.get(z, [])]; txt = " ".join(segs[z][2].strip() for z in range(z0, e0 + 1))
            if len(I) < MIN or OPENING(txt, z0, e0, len(segs)): continue
            v = near(roots([W[i] for i in I]), SR, R); pre = [q for i, q in A if i < I[0]]; post = [q for i, q in A if i > I[-1]]
            q = pre[-1] + 3 if pre else post[0] if post else None; sure = bool(pre and post and R.at[post[0]][0] - R.at[pre[-1]][0] <= 2)
            p = R.at[min(q, len(R.at) - 1)][0]; out.append({"t0": round(segs[z0][0]), "t1": round(segs[e0][1]), "x": txt, "b": R.pg[p][0], "p": R.pg[p][1], "w": sum(1 for z in range(R.first[p], min(q, len(R.at) - 1) + 1)), "sure": sure, "near": round(v, 2), "state": "new"})
        k = j + 1
    return [R.pg[a], R.pg[b]], round(sum(cov) / max(1, n), 2), out


def place(b, w):
    """موضع الكلمة رقم w من صلب الصفحة (أرقام الحواشي لا تُعد كلمات)، عند أقرب وقف بعدها."""
    k = 0
    for m in re.finditer(r"\S+", b):
        k += len(norm(m.group(0)))
        if k >= w:
            z = re.match(r"(?:\S*[ ]+){0,8}?\S*?[.،؛:](?=[\s)»\"]|$)|[^\n]{0,40}(?=\n|$)", b[m.end() - 1:]); return m.end() - 1 + z.end() if z and "\n" not in z.group(0) else m.end()
    return len(b)
def OPENING(t, k, j, n):
    return (k < 12 and re.search(r"الحمد لله|بسم الله|أشهد أن لا إله|موقع أنا السلفي", t) and len(t.split()) < 220) or (j > n - 8 and re.search(r"سبحانك اللهم|أقول قولي|السلام عليكم|نكتفي|جزاكم الله", t) and len(t.split()) < 120)


# ---------- الملفات ----------
plan = lambda sid: jl("data/transcribe/series/%s.json" % sid) or sys.exit("لا خطة لهذه السلسلة: " + sid)
LIS, OUT = "data/transcribe/listen/%s/%s.json", "data/sharh-gaps/%s/%s.json"
def bpath(i): return next((p for p in ("vols/%s.json" % i, "data/books/%s.json" % i) if os.path.exists(P(p))), None)
def vols(st):
    """مجلدات الشرح أو دروسه بترتيبها: من vols، وإلا من الفهرس (كتاب واحد أو سلسلة دروس)."""
    F = sorted(glob.glob(P("vols", st + "-v*.json")))
    if not F: F = [P(p) for p in (bpath(b["id"]) for b in sorted((b for b in jl("data/catalog.json")["books"] if (b.get("set") == st or b["id"] == st) and not b.get("mergedInto")), key=lambda b: b.get("vol") or 0)) if p]
    return [(b["id"], b["pages"]) for b in (json.load(open(f, encoding="utf-8")) for f in F)]


def hear(T, p):
    """المحرك الأسرع أولًا (نوافذ ٢٠ ثانية تُقسم مقاطع قصيرة بأزمنة تقريبية)، وإلا faster-whisper."""
    W = T._fc_windows(p) if os.environ.get("GAPS_ENGINE", "fc") == "fc" else None
    if W is None: return T._fw_segments(p, prompt=False)  # التمهيد يجعله يختلق «رحمه الله، قال رسول الله» عند السكوت
    o = []
    for a, t in W:
        w = t.split(); m = max(1, round(len(w) / 11)); L = [w[i * len(w) // m:(i + 1) * len(w) // m] for i in range(m)]; d = T.FC_WIN / m
        o += [(a + i * d, a + (i + 1) * d, " ".join(x)) for i, x in enumerate(L) if x]
    return o


def listen(sid, k, n, mins):
    import time, transcribe as T
    t0 = time.time(); done = 0
    pl = plan(sid); late, early = pl.get("last") or [], pl.get("first") or []  # أقسام لم يُبنَ شرحها بعد تُسمع آخرًا، وما يُنتظر التسجيل لتصحيحه يُسمع أولًا
    for j, x in enumerate(sorted(pl["lessons"], key=lambda x: (x["sec"] not in early, x["sec"] in late))):
        if j % n != k or not x.get("mp3") or x["state"] == "review" or os.path.exists(P(LIS % (sid, x["no"]))): continue
        if time.time() - t0 > mins * 60: print("انتهى الوقت، ويُستكمل في التشغيلة التالية"); break
        try:
            with tempfile.TemporaryDirectory() as tmp:
                parts, dur = T.fetch_audio(x["mp3"], tmp, 0); S = []
                for z, p in enumerate(parts):
                    for a, b, t in hear(T, p):
                        if a < T.SEG: S.append([round(a + z * T.SEG, 1), round(b + z * T.SEG, 1), t])
                if sum(len(x[2].split()) for x in S) < dur / 60 * 15: raise RuntimeError("سماع قليل الكلمات")
            jw(LIS % (sid, x["no"]), {"u": x["mp3"], "d": round(dur), "s": S}, separators=(",", ":")); done += 1; print("سُمع:", x["no"], x["title"][:70], "%d د" % (dur // 60), flush=True)
        except Exception as e: print("تعذر:", x["no"], str(e)[:160], flush=True)
    print("دروس سُمعت الآن:", done)


def compare(sid):
    pl = plan(sid); R = V = None; tot = 0
    for x in pl["lessons"]:
        f = LIS % (sid, x["no"]); o = OUT % (sid, x["no"]); d = jl(f)
        was = jl(o); V = V or vols(pl["set"])
        if not d or was and was.get("rv") == RV and (was["range"] or was.get("v") == len(V)) or was and any(g["state"] != "new" for g in was["items"]): continue  # ما لم يُعرف موضعه يُعاد إذا زاد مجلد
        R = R or Ref(V); rng, cv, G = gaps(R, d["s"])
        for i, g in enumerate(G): g["id"] = "%s-%d" % (x["no"], i + 1)
        jw(o, {"no": x["no"], "title": x["title"], "u": x["mp3"], "range": rng, "cov": cv, "v": len(V), "rv": RV, "items": G}); tot += len(G)
        print(x["no"], "لم يُعرف موضعه" if not rng else "%s ص %d–%s ص %d، في المطبوع %d٪، والنقص %d موضعًا" % (*rng[0], *rng[1], cv * 100, len(G)), flush=True)
    print("مواضع النقص الجديدة:", tot)


def again(T, c):
    """السماع الثاني بـCohere وحده: Groq Whisper يختلق عبارات ويبدّل العامية فلا يُراجع عليه. والرفض حدٌّ في الدقيقة، فيُنتظر ثم يُعاد."""
    import time
    for k in range(3):
        try: time.sleep(3.2); return T.cohere_transcribe(c).strip()
        except RuntimeError as e:
            if "429" not in str(e) or k == 2: raise
            T.CO_OFF.clear(); time.sleep(65)


def settle(R, g):
    """السماع الثاني أصح لفظًا: إن وُجد كلامه في الصفحات التي حول موضعه فليس نقصًا."""
    k = R.pg.index((g["b"], g["p"])); W = norm(g["y"]); g["near"] = round(near(roots(W), roots([w for p in R.all[max(0, k - 3):k + 7] for w in p]), R), 2)
    if printed(W, g["near"], NEAR2): g["state"] = "in"


def again_in_print(sid):
    """بعد كل زيادة في الكتاب: ما صار في المطبوع يُغلق قبل السماع الثاني والمراجعة."""
    R = Ref(vols(plan(sid)["set"])); n = 0
    for f in sorted(glob.glob(P("data/sharh-gaps", sid, "*.json"))):
        d = json.load(open(f, encoding="utf-8")); c = 0
        for g in d["items"]:
            if g["state"] != "new": continue
            if g.get("y"): settle(R, g)
            else:
                k = R.pg.index((g["b"], g["p"])); W = norm(g["x"])
                if printed(W, near(roots(W), roots([w for q in R.all[max(0, k - 3):k + 7] for w in q]), R), NEAR2): g["state"] = "in"
            c += g["state"] == "in"
        if c: json.dump(d, open(f, "w", encoding="utf-8"), ensure_ascii=False, indent=1); n += c
    print("صار في المطبوع:", n); return R


def recheck(sid, cap):
    import subprocess, transcribe as T
    n = 0; R = again_in_print(sid)
    for f in sorted(glob.glob(P("data/sharh-gaps", sid, "*.json"))):
        d = json.load(open(f, encoding="utf-8")); todo = [g for g in d["items"] if g["state"] == "new" and not g.get("y")]
        if not todo or n >= cap: continue
        with tempfile.TemporaryDirectory() as tmp:
            src = os.path.join(tmp, "a"); rq = T.urllib.request.Request(d["u"], headers={"User-Agent": "Mozilla/5.0 dawahlibrary-transcribe/1.0"}); open(src, "wb").write(T.urllib.request.urlopen(rq, timeout=900).read())
            for g in todo:
                if n >= cap: break
                c = os.path.join(tmp, "c.ogg"); subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", str(max(0, g["t0"] - 2)), "-to", str(g["t1"] + 2), "-i", src, "-ac", "1", "-ar", "16000", "-c:a", "libopus", "-b:a", "24k", c], check=True)
                try: g["y"] = again(T, c); g["ag"] = round(T._agree(g["x"], g["y"]), 2); n += 1; settle(R, g)
                except Exception as e:
                    print(g["id"], str(e)[:120], flush=True)
                    if T.CO_OFF: cap = n; break  # نفدت الحصة: الباقي في التشغيلة التالية
        json.dump(d, open(f, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("سُمع ثانية:", n)


JUDGE = """أنت محقق علمي يقابل تسجيل درس شرعي بالشرح المطبوع منه. المقطع الصوتي المرفق من «{t}» للشيخ {s}، ظُن أن كلامه فات المطبوع.
استمع إليه، وقابله بصفحات المطبوع الآتية (الصلب، ثم بعد ______ حواشي هي كلام الشيخ).
اجعل "v":"no" إن كان: قراءةً من المتن أو من كتاب آخر، أو سلامًا أو دعاءً أو كلامًا مع الحاضرين، أو معناه موجود في المطبوع، أو لا يتضح لفظه.
واجعل "v":"add" إن كان كلامًا علميًّا للشيخ ليس في المطبوع، واكتب:
"f": كلامه كما قاله، عاميته إلى الفصحى بأقرب لفظ بلا زيادة معنى ولا نقصه، والآية بلفظ المصحف بين ﴿ ﴾ والحديث بين « »، ولا تكتب ما لم تسمعه؛
"p": رقم الصفحة التي يتعلق بها من الأرقام المذكورة، و"a": عبارة من صلب تلك الصفحة بحروفها (٣ إلى ٨ كلمات) يوضع التعليق بعدها؛
"why": سبب الحكم في سطر.
أخرج JSON وحده: {{"v":"add|no","f":"","p":0,"a":"","why":""}}
سماع آلي سابق، فيه أخطاء: {y}
{pages}"""


def suggest(T, d, pl, g, clip):
    """حكم المدقق بسماع المقطع نفسه: ما ليس نقصًا يُغلق، وما ظنه فائتًا يبقى اقتراحًا للمراجعة ولا يدخل الكتاب وحده."""
    import base64
    pg = jl(bpath(g["b"]))["pages"]; R = range(max(1, g["p"] - 1), min(len(pg), g["p"] + 2) + 1)
    r = T.gemini_call([{"text": JUDGE.format(t=d["title"], s=pl["sheikh"], y=g.get("y") or g["x"], pages="\n\n".join("[صفحة %d]\n%s" % (k, pg[k - 1][:6000]) for k in R))}, {"inline_data": {"mime_type": "audio/ogg", "data": base64.b64encode(open(clip, "rb").read()).decode()}}], timeout=300)
    r = json.loads(re.search(r"\{[\s\S]*\}", r)[0]); why = str(r.get("why") or "")[:200]
    if r.get("v") == "no": g.update(state="no", why=why, by="gemini"); return
    v = {"p": int(r["p"]), "a": str(r["a"]).strip(), "f": str(r["f"]).strip(), "why": why}
    b = split(pg[v["p"] - 1])[0] if v["p"] in R else ""
    if v["f"] and v["a"] and re.search(anchor(v["a"]), b): g["sg"] = v
    else: g["sgx"] = 1  # موضعه المقترح ليس في الصفحة: يُترك للمراجع


def judge(sid, cap):
    import subprocess, transcribe as T
    pl = plan(sid); n = c = 0
    for f in sorted(glob.glob(P("data/sharh-gaps", sid, "*.json"))):
        d = json.load(open(f, encoding="utf-8")); W = [g for g in d["items"] if g["state"] == "new" and g.get("y") and not g.get("sg") and not g.get("sgx")]
        if not W or n >= cap: continue
        with tempfile.TemporaryDirectory() as tmp:
            src = os.path.join(tmp, "a"); rq = T.urllib.request.Request(d["u"], headers={"User-Agent": "Mozilla/5.0 dawahlibrary-transcribe/1.0"}); open(src, "wb").write(T.urllib.request.urlopen(rq, timeout=900).read())
            for g in W[:cap - n]:
                q = os.path.join(tmp, "c.ogg"); subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", str(max(0, g["t0"] - 3)), "-to", str(g["t1"] + 3), "-i", src, "-ac", "1", "-ar", "16000", "-c:a", "libopus", "-b:a", "24k", q], check=True); n += 1
                try: suggest(T, d, pl, g, q); c += g["state"] == "no"
                except T.Defer as e: print("تعذر المدقق:", str(e)[:120]); cap = n; break
                except Exception as e: print(g["id"], repr(e)[:120], flush=True)
        json.dump(d, open(f, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("نظر المدقق في:", n, "وأغلق:", c)


def anchor(a): return r"(?: \([٠-٩]+\))?\s+".join(map(re.escape, re.sub(r" \([٠-٩]+\)", "", a).split()))


def spot(b, g):
    """موضع الاستدراك: عند العبارة التي عيّنها المراجع (a)، وإلا فحيث كان الشيخ يقرأ."""
    if not g.get("a"): return place(b, g["w"])
    m = re.search(anchor(g["a"]), b)
    if not m: sys.exit("عبارة الموضع ليست في الصفحة: %s: %s" % (g["id"], g["a"]))
    return m.end()


def each(sid, no=None):
    for f in sorted(glob.glob(P("data/sharh-gaps", sid, (no or "*") + ".json"))): yield f, json.load(open(f, encoding="utf-8"))
def at(t): return ("%d:%02d" % (t // 60, t % 60)).translate(AR)


def show(sid, no):
    for _, d in each(sid, no):
        for g in d["items"]:
            if g["state"] != "new": continue
            b, _ = split(jl(bpath(g["b"]))["pages"][g["p"] - 1])
            sg = g.get("sg") or {}; print("\n== %s | الدرس %s د %s | %s ص %d%s | توافق السماعين %s\n.. %s ◆\n١: %s\n٢: %s" % (g["id"], d["no"], at(g["t0"]), g["b"], g["p"], "" if g["sure"] else " (الموضع تقريبي)", g.get("ag", "-"), b[max(0, place(b, g["w"]) - 140):place(b, g["w"])].replace("\n", " / "), g["x"], g.get("y", "-")) + ("\nاقتراح المدقق: ص %s عند «%s»: %s (%s)" % (sg["p"], sg["a"], sg["f"], sg["why"]) if sg else ""))


def verdict(sid, i, st, txt):
    for f, d in each(sid, i.rsplit("-", 1)[0]):
        for g in d["items"]:
            if g["id"] == i:
                g["state"] = st
                if st == "ok" and g.get("sg"): g.update({k: g["sg"][k] for k in ("p", "a", "f")})  # قبول اقتراح المدقق بعد مراجعته
                if txt: g["f" if st == "ok" else "why"] = txt
                json.dump(d, open(f, "w", encoding="utf-8"), ensure_ascii=False, indent=1); return
    sys.exit("لا موضع بهذا الرقم")


def insert(t, adds):
    """adds: [(موضع في الصلب، نص)]. يضيف الحواشي ويعيد ترقيم الصفحة، ولا يمس لفظًا."""
    b, n = split(t); M = list(NOTE.finditer(n))
    off = 0; refs = []
    for l in b.split("\n"):
        skip = re.match(r"^%% [٠-٩]+ - \([٠-٩]+\)", l); s0 = skip.end() if skip else 0
        refs += [(off + m.start(), off + m.end()) for m in REF.finditer(l, s0)]; off += len(l) + 1
    # حواشي الصفحة بترتيب أرقامها، وما قبل الأولى تتمة الصفحة السابقة
    st, want = [], 1
    for m in M:
        if int(m[1].translate(EN)) == want and want <= len(refs): st.append(m.start()); want += 1
    if len(st) != len(refs): return None
    tail = re.compile(r"(?m)^\* ").search(n, st[-1] if st else 0); end = tail.start() if tail else len(n); head = n[:st[0]] if st else n[:end]
    N = [n[a:z].split(") ", 1)[1].rstrip("\n") for a, z in zip(st, st[1:] + [end])]
    ev = [(a, z, x) for (a, z), x in zip(refs, N)]
    for e, x in adds:
        m = re.compile(r"[^\s]*").match(b, e); e = m.end()
        for a, z, _ in ev:
            if a <= e < z: e = z  # لا يدخل بين كلمة ورقمها
        ev.append((e, e, x))
    ev.sort(key=lambda v: (v[1], v[0] == v[1])); o, k, nn = "", 0, []
    for i, (a, z, x) in enumerate(ev, 1): o += b[k:a] + " (%s)" % str(i).translate(AR); k = z; nn.append("(%s) %s" % (str(i).translate(AR), x))
    o += b[k:]; return o + "\n______\n" + "\n".join(y for y in [head.rstrip("\n")] + nn + [n[end:]] if y)


def apply(sid, check):
    pl = plan(sid); by = collections.defaultdict(list); n = 0; left = []
    for f, d in each(sid):
        for g in d["items"]:
            if g["state"] == "ok": by[g["b"], g["p"]].append((d, g))
    B, add = {}, collections.Counter()
    for (bid, p), L in sorted(by.items()):
        b = B.setdefault(bid, jl(bpath(bid))); t = b["pages"][p - 1]; T = []
        for d, g in sorted(L, key=lambda v: (v[1]["w"], v[1]["t0"])):
            tag = "[%s %s، الدقيقة %s]" % (MARK, d["no"].translate(AR), at(g["t0"]))
            if tag in t: continue  # وُضع من قبل
            T.append((spot(split(t)[0], g), re.sub(r"\s*\n\s*", " ", g.get("f") or g.get("y") or g["x"]).strip() + " " + tag))
        if not T: continue
        r = insert(t, T)
        if r is None: left.append("%s ص %d: أرقام الصفحة لا توافق حواشيها" % (bid, p)); continue
        b["pages"][p - 1] = r; n += len(T); add[bid] += len(T)
    if not check and n:
        for bid, b in B.items(): json.dump(b, open(P(bpath(bid)), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        import sharh_std; sharh_std.recount(add)
    print("وُضع" if not check else "سيوضع", n, "استدراكًا", *left, sep="\n" if left else " ")


def todo(sid, shards):
    """للمهمة: السلسلة التي بقيت فيها دروس لم تُسمع (أو لم يُسمع نقصها ثانية)، وأجهزتها."""
    L = [sid] if sid != "-" else [os.path.basename(f)[:-5] for f in sorted(glob.glob(P("data/transcribe/series/*.json"))) if not os.path.basename(f).startswith("_")]
    import time; W = []
    for i in L:
        pl = jl("data/transcribe/series/%s.json" % i) or {}
        if pl.get("mode") != "gaps" or pl.get("pause"): continue
        W.append((i, pl, len(glob.glob(P("data/transcribe/listen", i, "*.json")))))
    # السلسلة الجديدة أولًا (ثلاثة دروس تكفي للتحقق أن التسجيل لهذا الشرح)، ثم يوم للأولى ويوم لبقية السلاسل بالدور
    new, old, day = [w for w in W if w[2] < 3], [w for w in W if w[2] >= 3], int(time.time() // 86400)
    if len(old) > 1 and day % 2: r = old[1:]; k = day // 2 % len(r); old = r[k:] + r[:k] + old[:1]
    for i, pl, _ in new + old:
        left = sum(1 for x in pl["lessons"] if x.get("mp3") and x["state"] != "review" and not os.path.exists(P(LIS % (i, x["no"])))); k = json.loads(shards)[:max(1, left)]
        if left or any(g["state"] == "new" and not g.get("y") for _, d in each(i) for g in d["items"]): print("sid=%s\nshards=%s\nn=%d" % (i, json.dumps(k), len(k))); return
    print("sid=")


def main(a):
    if len(a) < 2: sys.exit(__doc__)
    c, sid = a[:2]; opt = lambda k, d: a[a.index(k) + 1] if k in a else d
    if c == "listen":
        k, n = map(int, opt("--shard", "0/1").split("/")); listen(sid, k, n, float(opt("--minutes", "300")))
    elif c == "compare": compare(sid)
    elif c == "recheck": recheck(sid, int(opt("--max", "150")))
    elif c == "judge": judge(sid, int(opt("--max", "60")))
    elif c == "show": show(sid, a[2] if len(a) > 2 else None)
    elif c in ("ok", "no"): verdict(sid, a[2], c, " ".join(a[3:]))
    elif c == "apply": apply(sid, "--check" in a)
    elif c == "todo": todo(sid, a[2])
    else: sys.exit(__doc__)


if __name__ == "__main__": main(sys.argv[1:])
