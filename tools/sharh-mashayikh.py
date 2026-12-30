#!/usr/bin/env python3
"""فوائد وترجيحات مشايخ الدعوة على أحاديث «شرح السنة» (طلب المدير ٢٨ ديسمبر ٢٠٢٦) — docs/hadith-dawah.md
لكل حديث مشروح: يُجمع بلا نموذج كلام المشايخ عليه (كل رواياته) من كتبهم وتفريغاتهم وفتاواهم ومقالاتهم، ثم ينتقي Gemini منه ما يخص الحديث
ويصوغه فائدة تامة المعنى معزوة إلى صاحبها، ثم يراجعها طلب مستقل، ولا يُنشر إلا ما اجتاز الفحصين:
  ١) آليًّا: النقل «q» موجود بحروفه في موضعه، واللفظ «w» من متن الحديث، والعبارة تامة لا تحيل على ما قبلها، والترجيح لا يُذكر إلا مع نصه.
  ٢) مراجعة: أهي من كلام الشيخ نفسه لا مما يقرؤه أو يحكيه؟ ألها تعلق بالحديث؟ أهي تامة يحسن السكوت عليها؟
المخرج: data/sharh/msh/<ملف الشرح>.json = {معرف الشرح: {f: [{an, r, t, k, c, x, q}], s: [المراجع المفحوصة], at}}
  python3 tools/sharh-mashayikh.py [--cands bukhari:1,…]   (الثاني يطبع المواضع بلا نموذج)
ومع --imams (طلب المدير ٢٨ ديسمبر ٢٠٢٦): كلام شيخ الإسلام ابن تيمية وابن القيم على الأحاديث نفسها من كتبهما في المكتبة العامة،
  شرحًا وجمعًا بين الأحاديث واستنباطًا وترجيحًا، بالفحصين أنفسهما ← data/sharh/imm/.
المتغيرات: MSH_MAX عدد الأحاديث في الجولة (١٥)، MSH_MINUTES."""
import collections, glob, importlib.util, json, os, re, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
_s = importlib.util.spec_from_file_location("hd", os.path.join(os.path.dirname(os.path.abspath(__file__)), "hadith-dawah.py")); H = importlib.util.module_from_spec(_s); _s.loader.exec_module(H)
D, J, toks, clean = H.D, H.J, H.toks, H.clean
S = os.path.join(D, "sharh"); IMM = "--imams" in sys.argv; OUT = os.path.join(S, "imm" if IMM else "msh"); K = 3; REV = 1
PER_AU, PER_SRC, NMAX, KEEP, LEN = (5, 3, 9, 7, 700) if IMM else (3, 2, 6, 5, 520)
# كتب الإمامين. ولا يدخل: مكرر مجموع الفتاوى، ولا «تقريب الفتاوى» و«الاختيارات» (صياغة غيرهما)
IMAMS = {"شيخ الإسلام ابن تيمية": "majmufatawa minhajsunna darutaarud iqtida tio151 tio145376 imantay istiqama saremmaslul siyasa ubudiyya rafmalam furqanawliya wasitiyya tadmuriyya hamawiyya muqusul amradqulub".split(),
         "ابن قيم الجوزية": "zadmaad ilam tahdhibsunan madarij badaifawaid ighatha miftahsaada jawabkafi wabil fawaid tariqhijratayn hadiarwah shifaalil ruh tuhfatmawdud turuqhukmiyya ijtimajuyush hidayathayara iw105".split()}
SHOW = {"ابن قيم الجوزية": "الإمام ابن القيم"}
def imam_sources():
    W = {b: a for a, L in IMAMS.items() for b in L}
    for b in J(os.path.join(D, "catalog.json"))["books"]:
        a = W.get(b["id"]) or W.get(b.get("set") or "")
        if not a or b.get("hidden"): continue
        d = J(os.path.join(H.ROOT, "vols", b["id"] + ".json")) or J(os.path.join(D, "books", b["id"] + ".json"))
        if d: yield "b", b["id"], (b.get("setTitle") or b.get("title") or "").strip(), a, d.get("pages") or [], False
ORDER = H.ORDER
norm = lambda t: " ".join(toks(t or "")[0])
CATS = {"aqida", "fiqh", "adab", "hadith", "ilm", "lugha"}
# بداية تحيل على ما قبلها، أو كلام عن المصدر لا عن الحديث: ليست فائدة يحسن السكوت عليها
DANGLE = re.compile(r"^(?:و?(?:هذا|هذه|ذلك|تلك|وهو|وهي|كما سبق|لذلك|ولذلك|لكن|ولكن|أيضًا|ثم|كذلك|وكذلك)(?:\s|،))|(?:النص|النصوص|المقال|الموضع|الدرس|التفريغ) (?:المرسل|المذكور|السابق|أعلاه)|كما (?:سبق|تقدم)|المقطع|السائل|في السؤال")
TARW = re.compile(r"رجّ?ح|الراجح|الصواب عند|اختار|اختيار")


def matns(mem):
    """متون روايات الحديث كلها من الكتب التسعة."""
    out = []
    for b, n in mem:
        if b not in ORDER: continue
        m = MT(b).get(str(n))
        if m: out.append(((b, str(n)), H.matn_body(m), m))
    return out
_M = {}
def MT(b):
    if b not in _M:
        _M[b] = {}
        for f in glob.glob(os.path.join(D, "hadith", "k", b, "m*.json")): _M[b].update(J(f, {}))
    return _M[b]


def collect(C, names):
    """{معرف الشرح: [(درجة، مرجع، اسم الموضع، الشيخ، نصه)]} — بلا نموذج."""
    IX, W = collections.defaultdict(set), {}
    for cid, r in C.items():
        g = set()
        for _, m, _f in matns(r["mem"])[:20]:
            w = toks(m)[0][:120]; g |= {" ".join(w[i:i + K]) for i in range(len(w) - K + 1)}
        W[cid] = g
        for x in g: IX[x].add(cid)
    IX = {x: v for x, v in IX.items() if len(v) <= max(3, len(C) // 40)}
    rank = {n: i for i, n in enumerate(names)}; hits, df = [], collections.Counter()
    for kind, sid, title, author, pages, tf in (imam_sources() if IMM else H.sources()):
        if author not in rank: continue
        for i, pg in enumerate(pages):
            if not isinstance(pg, str) or len(pg) < 80: continue
            w = toks(pg.split("\n______")[0])[0]; hh = collections.defaultdict(list)
            for j in range(len(w) - K + 1):
                x = " ".join(w[j:j + K])
                if x in IX:
                    df[x] += 1
                    for cid in IX[x]: hh[cid].append((j, x))
            for cid, L in hh.items():
                if len({x for _, x in L}) >= 2: hits.append((cid, sid, i, title, author, L, pg, pages[i + 1] if i + 1 < len(pages) else "", tf))
    R = collections.defaultdict(list)
    for cid, sid, i, title, author, L, pg, nxt, tf in hits:
        best, at = 0, 0
        for j0, _ in L:
            z = {x for j, x in L if j0 <= j < j0 + 70}; v = sum(1.5 if df[x] <= 12 else 1 if df[x] <= 80 else .2 for x in z)
            if v > best: best, at = v, j0
        if best < 3: continue
        t = clean(pg.split("\n______")[0]); _w, p = toks(t)
        if at >= len(p): continue
        a = p[at][0]; body = (t + (" " + clean(str(nxt).split("\n______")[0])[:2000 if IMM else 1200] if len(t) - a < (2200 if IMM else 1500) else ""))
        after = body[a:a + 1600]; say = len(H.SAY.findall(after)); tar = bool(H.TAR.search(after))
        if not say and not tar: continue
        sc = min(best, 8) / 2 + min(say, 5) * .6 + 2 * tar + max(0, 3 - rank[author] * .4) - .3 * bool(tf)
        R[cid].append((round(sc, 2), "%s:%d" % (sid, i + 1), title, author, body[max(0, a - 700):a + (3000 if IMM else 2300)]))
    out = {}
    for cid, L in R.items():
        o, au, src, q = [], collections.Counter(), collections.Counter(), set()
        for x in sorted(L, key=lambda x: -x[0]):
            s, k = x[1].split(":")[0], norm(x[4][700:900])
            if au[x[3]] >= PER_AU or src[s] >= PER_SRC or k in q: continue
            au[x[3]] += 1; src[s] += 1; q.add(k); o.append(x)
            if len(o) >= NMAX: break
        out[cid] = o
    return out


ASK = """حديث نبوي من «شرح السنة» في مكتبة الدعوة السلفية، ومواضع من كلام مشايخ الدعوة ورد فيها الحديث أو لفظ منه.

الحديث برواياته:
{matn}

فوائد مذكورة في شرحه من الشروح القديمة (لا تكررها):
{have}

كلام المشايخ (كل موضع بمرجعه وصاحبه):
{ex}

المطلوب: انتق من كلام المشايخ ما يصلح فائدةً أو ترجيحًا على هذا الحديث بعينه، من صفر إلى خمس، الأهم فالأهم. وإن لم تجد ما يستحق فأخرج قائمة فارغة، فالقليل المتقن خير من الكثير.
شروط الفائدة:
- لها تعلق ظاهر بلفظ من ألفاظ الحديث أو حكمه؛ لا كلام عام وقع في المقال نفسه، ولا وعظ لا يستند إلى لفظ الحديث.
- من كلام الشيخ وتقريره هو. وما يقرؤه الشيخ من كتاب يشرحه (كلام النووي أو ابن حجر أو سيد سابق) أو يحكيه عن غيره أو يورده ليرده فليس قوله.
- جملة أو جملتان أو ثلاث بعربية فصيحة سليمة محكمة، تامة المعنى يحسن السكوت عليها ويفهمها من لم يقرأ الموضع: لا ضمير بلا مرجع، ولا «كما سبق»، ولا عامية ولا حشو تفريغ. أحسن الصياغة ولا تغير المعنى ولا تزد عليه.
- لا تبدأ باسم الشيخ (يُكتب آليًّا)، ولا تتكلم عن المقال أو السائل.
- "k":"tarjih" لا يكون إلا إذا صرح الشيخ باختيار قول في مسألة خلاف، وتذكر المسألة واختياره فيها. وما سواه "faida".
- لا تضف حكمًا ولا دليلًا ولا قولًا من عندك.
أخرج JSON وحده:
{{"f": [{{"r": "المرجع كما أُرسل", "k": "faida|tarjih", "c": "aqida|fiqh|adab|hadith|ilm|lugha (نوع الفائدة الذي تُعرض فيه مع سائر فوائد الشرح)", "x": "اللفظ من متن الحديث الذي تتعلق به الفائدة، بحروفه (٢–٨ كلمات)", "t": "الفائدة بصياغتها التامة", "q": "نقل حرفي متصل من كلام الشيخ في الموضع يدل عليها (٦–٤٠ كلمة)"}}]}}"""

CHECK = """راجع فوائد منسوبة إلى مشايخ معاصرين على أحاديث نبوية قبل نشرها. لكل فائدة: الحديث، والفائدة، وموضعها من كلام الشيخ.
ارفض الفائدة إن وُجد فيها شيء مما يأتي:
١) ليست من قول الشيخ: يقرؤها من كتاب يشرحه، أو يحكيها عن غيره، أو يوردها ليردها، أو هي في كلام السائل.
٢) تغيّر معنى كلامه أو تزيد عليه أو تطلق ما قيّده.
٣) لا تعلق لها ظاهرًا بالحديث.
٤) غير تامة المعنى، أو ركيكة، أو لا تفيد القارئ شيئًا.
٥) سُميت ترجيحًا ولم يصرح الشيخ فيها باختيار.
{items}
أخرج JSON وحده: {{"bad": [{{"i": رقم الفائدة المرفوضة, "why": "السبب بإيجاز"}}], "n": عدد الفوائد التي راجعتها}}"""


CATI = {"sharh", "jam", "istinbat", "hikma", "tarjih"}
ASKI = """حديث نبوي من «شرح السنة» في مكتبة الدعوة السلفية، ومواضع من كتب شيخ الإسلام ابن تيمية وتلميذه ابن القيم ورد فيها الحديث أو لفظ منه.

الحديث برواياته:
{matn}

فوائد مذكورة في شرحه من قبل (لا تكررها، فالمطلوب ما ينفرد به الإمامان أو يزيدان فيه تحقيقًا):
{have}

كلام الإمامين (كل موضع بمرجعه وصاحبه):
{ex}

المطلوب: انتق من كلامهما أنفس ما يتعلق بهذا الحديث بعينه، من صفر إلى سبع، الأهم فالأهم، والقليل المتقن خير من الكثير. وابحث خاصة عن:
- "sharh": بيان معنى لفظ أو جملة من الحديث بتحقيق لا يكاد يوجد عند غيرهما.
- "jam": جمع بين الحديث وما ظاهره التعارض معه من آية أو حديث، أو كشف إشكال فيه.
- "istinbat": وجه استدلالهما بالحديث على أصل أو قاعدة أو مسألة، وكيف أُخذ من لفظه.
- "hikma": حكمة الحكم وسره ومقصد الشرع فيه، أو أثره في القلب والسلوك كما قرراه من الحديث.
- "tarjih": اختيار صرحا به في مسألة خلاف يدل عليها الحديث؛ واذكر المسألة ومن خالف إن سمياه.
وبيّن في "g" نوع الفائدة الذي تُعرض فيه مع سائر فوائد الشرح: aqida عقدية، fiqh فقهية، adab تربوية وأدبية، hadith حديثية رواية ودراية، lugha لغوية وبلاغية، ilm علمية مما سوى ذلك.
شروط لا يُتنازل عنها:
- لا يُنسب إلى الإمام إلا ما قاله هو. وما يحكيه عن خصم أو طائفة أو يورده ليرده فليس قوله، وكذلك ما ينقله أحدهما عن غيره إلا أن يقره، فيُذكر أنه نقله وأقره.
- الاستنباط استنباط الإمام لا استنباطك: لا تضف حكمًا ولا دليلًا ولا تعليلًا ولا لازمًا لم يذكره.
- من جملة إلى أربع بعربية فصيحة متينة قريبة من عبارته، تامة المعنى يفهمها من لم يقرأ الموضع: لا ضمير بلا مرجع ولا «كما سبق». وإن كان في كلامه قيد فاذكره.
- لا تبدأ باسم الإمام (يُكتب آليًّا).
أخرج JSON وحده:
{{"f": [{{"r": "المرجع كما أُرسل", "k": "faida|tarjih", "c": "sharh|jam|istinbat|hikma|tarjih", "g": "aqida|fiqh|adab|hadith|lugha|ilm", "x": "اللفظ من متن الحديث الذي تتعلق به الفائدة، بحروفه (٢–٨ كلمات)", "t": "الفائدة بصياغتها التامة", "q": "نقل حرفي متصل من كلام الإمام في الموضع يدل عليها (٦–٤٠ كلمة)"}}]}}"""


def valid(x, ex, mw):
    """الفحص الآلي: يعيد سبب الرد، أو فارغًا."""
    if not isinstance(x, dict) or x.get("r") not in ex: return "مرجع غير مرسل"
    t, q, w = (re.sub(r"\s+", " ", str(x.get(k) or "")).strip(" «»\"") for k in ("t", "q", "x"))
    if not 45 <= len(t) <= LEN: return "طول غير مناسب"
    if DANGLE.search(t): return "غير مستقلة المعنى"
    if len(norm(q).split()) < 5 or norm(q) not in norm(ex[x["r"]][4]): return "النقل غير موجود بحروفه"
    if not norm(w) or not any(norm(w) in m for m in mw): return "اللفظ ليس من الحديث"
    if TARW.search(t) and x.get("k") != "tarjih": return "ترجيح لم يُصرح به"
    return ""


CHECKI = CHECK.replace("راجع فوائد منسوبة إلى مشايخ معاصرين", "راجع فوائد منسوبة إلى شيخ الإسلام ابن تيمية وابن القيم").replace("الشيخ", "الإمام").replace("أو هي في كلام السائل", "أو هي في كلام السائل، أو من قول الخصم في المناظرة")


def main():
    names = list(IMAMS) if IMM else (J(os.path.join(S, "mashayikh.json"), {}) or {}).get("n") or []; C, FN = {}, {}
    for f in sorted(glob.glob(os.path.join(S, "c", "*.json"))):
        for cid, r in J(f, {}).items():
            if not r.get("hold"): C[cid] = r; FN[cid] = os.path.basename(f)
    t0 = time.time()
    if "--cands" in sys.argv:
        i = sys.argv.index("--cands"); want = sys.argv[i + 1].split(",") if len(sys.argv) > i + 1 else []
        R = collect(C, names); print("أحاديث لها مواضع", len(R), "من", len(C), "•", round(time.time() - t0), "ث")
        for c in want:
            print("==", c, *["\n  %s %s | %s | %s\n     %s" % (x[0], x[1], x[3], x[2][:50], x[4][600:1000]) for x in R.get(c, [])])
        return
    sw = (J(os.path.join(D, "switches.json"), {}) or {}).get("s") or {}
    if sw.get("all_jobs") is False or sw.get("sharh_ai") is False: print("موقوف من المفاتيح"); return
    os.environ.setdefault("TJ_KEY_ROLE", "sharh")
    import tashjir as T
    T.DEADLINE[0] = time.time() + 60 * float(os.environ.get("MSH_MINUTES", "40"))
    if not T.KEYS: print("لا مفاتيح"); return
    ST = {}
    for f in glob.glob(os.path.join(OUT, "*.json")): ST.update(J(f, {}))
    R = collect(C, names); os.makedirs(OUT, exist_ok=True)
    pos = lambda c: (ORDER.index(c.split(":")[0]), float(c.split(":")[1]) if re.match(r"^[\d.]+$", c.split(":")[1]) else 0)
    new = lambda c: [x for x in R[c] if x[1] not in (ST.get(c) or {}).get("s", [])] if (ST.get(c) or {}).get("rev") == REV else R[c]
    # ما لم يُفحص أولًا بترتيب الكتب، ثم ما زاد في المكتبة كلام عليه
    todo = sorted((c for c in R if new(c)), key=lambda c: (c in ST, pos(c))); mx = int(os.environ.get("MSH_MAX", "15")); print("ينتظر" + (" (الإمامان)" if IMM else "") + ":", len(todo), "• مواضع لـ", len(R), flush=True)
    rep, pend, tot = [], [], 0
    # ما كُتب وتعذرت مراجعته يُحفظ ويُراجع أول الجولة التالية، فلا تضيع حصته (في ٢٨ ديسمبر ضاعت مسودات جولة كاملة)
    PF = os.path.join(S, "_pend-%s.json" % os.path.basename(OUT)); pend = [(c, L, ex, set(s)) for c, L, ex, s in J(PF, []) or [] if c in C]
    def save():
        if pend or os.path.exists(PF): json.dump([[c, L, ex, sorted(s)] for c, L, ex, s in pend], open(PF, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))

    def flush():
        """مراجعة مستقلة لما اجتمع، ثم الحفظ. وإن لم يُجب المحرك لم يُحفظ شيء ويُعاد في الجولة التالية."""
        nonlocal pend, tot
        if not pend: return True
        flat = [(c, x, ex) for c, L, ex, _ in pend for x in L]; bad = {}
        if flat:
            out = T.gemini((CHECKI if IMM else CHECK).format(items="\n\n".join("【%d】 الحديث: «%s»\nالفائدة (%s، %s): %s\nموضعها من كلامه: …%s…" % (i + 1, matns(C[c]["mem"])[0][2][:350], ex[x["r"]][3], "ترجيح" if x["k"] == "tarjih" else "فائدة", x["t"], around(ex[x["r"]][4], x["q"])) for i, (c, x, ex) in enumerate(flat))))
            if not isinstance(out, dict) or not isinstance(out.get("bad"), list) or out.get("n") != len(flat): return False
            bad = {b.get("i"): str(b.get("why") or "") for b in out["bad"] if isinstance(b, dict)}
        n = 0
        for c, L, ex, seen in pend:
            keep = []
            for x in L:
                n += 1
                if n in bad: print("  رُدت:", c, x["t"][:80], "—", bad[n][:90]); continue
                keep.append({"an": SHOW.get(ex[x["r"]][3], ex[x["r"]][3]), "r": x["r"], "k": "tarjih" if x["k"] == "tarjih" else "faida", "c": x["c"] if x.get("c") in (CATI if IMM else CATS) else ("faida" if IMM else "fiqh"), "x": x["x"].strip(" «»"), "t": x["t"].strip(), "q": x["q"].strip(" «»"), **({"g": x["g"]} if IMM and x.get("g") in CATS else {})})
            fp = os.path.join(OUT, FN[c]); o = J(fp, {}) or {}; old = [y for y in (o.get(c) or {}).get("f", []) if y["r"] not in ex or y.get("ed")]  # ما عدّلته الإدارة لا يُمس
            o[c] = {"f": old + [y for y in keep if norm(y["t"]) not in {norm(z["t"]) for z in old}], "s": sorted(set((o.get(c) or {}).get("s", [])) | seen), "at": time.strftime("%Y-%m-%d"), "rev": REV}
            json.dump(o, open(fp, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":")); tot += len(keep)
            rep.append("- %s: %d فائدة (%s)" % (c, len(keep), "، ".join(sorted({y["an"] for y in keep})) or "لا يصلح من المواضع شيء")); print(rep[-1], flush=True)
        pend = []; save(); return True

    if pend: print("مسودات تنتظر المراجعة:", len(pend)); done = {x[0] for x in pend}; todo = [c for c in todo if c not in done]; flush()
    for c in todo[:mx]:
        if time.time() > T.DEADLINE[0] or len(T.EXH) >= max(1, len(T.KEYS) // 2): print("ضاقت الحصة أو الوقت"); break
        ex = {x[1]: x for x in new(c)}; M = matns(C[c]["mem"]); mw = [norm(f) for _, _, f in M]
        have = [re.sub(r"\[\[[^\]]*\]\]|‹[^›]*›", "", v) for vs in ((C[c].get("v") or C[c]["s"]).get("fawaid") or {}).values() for v in vs if isinstance(v, str)] + [y["t"] for y in (ST.get(c) or {}).get("f", [])]
        out = T.gemini((ASKI if IMM else ASK).format(matn="\n".join("- «%s»" % f[:900] for _, _, f in M[:5]), have="\n".join("- " + v[:160] for v in have[:30]) or "—", ex="\n\n".join("[[%s]] %s — «%s»\n%s" % (x[1], x[3], x[2], x[4]) for x in ex.values())))
        if out is None: print("تعذر المحرك (حصة)"); break
        if not isinstance(out, dict) or not isinstance(out.get("f"), list): continue
        L = []
        for x in out["f"][:KEEP]:
            if isinstance(x, dict) and isinstance(x.get("r"), str): x["r"] = x["r"].strip("[] ")
            why = valid(x, ex, mw)
            if why: print("  رُدت آليًّا:", c, why, "—", str((x or {}).get("t"))[:80] if isinstance(x, dict) else "")
            else: L.append(x)
        pend.append((c, L, ex, set(ex)))
        save()
        if len(pend) >= 5 and not flush(): break
    if not flush(): print("تعذرت المراجعة؛ حُفظت المسودات للجولة التالية:", len(pend))
    print("فوائد منشورة:", tot, "لـ", len(rep), "حديثًا")


def around(t, q):
    """نص الموضع حول النقل، للمراجع."""
    w, p = toks(t); z = toks(q)[0]
    for i in range(len(w) - len(z) + 1):
        if w[i:i + len(z)] == z: a, e = p[i][0], p[i + len(z) - 1][1]; return t[max(0, a - 500):e + 350]
    return t[:900]


if __name__ == "__main__": main()
