#!/usr/bin/env python3
"""«رحلة التفسير» (طلب المدير ٢٨ ديسمبر ٢٠٢٦، ق-٦٥): شرح القرآن مقطعًا مقطعًا على نمط «شرح السنة» — docs/tafsir-rihla.md
المعنى الجامع بألفاظ المفسرين، والغريب، وسبب النزول، والأقوال، والفوائد، وكلام ابن تيمية وابن القيم، ومشايخ الدعوة. كل نقطة معزوة إلى صفحة مطبوعة.
  ١) المواضع بلا نموذج (tools/tafsir-loc.py ← data/tafsir/loc).
  ٢) Gemini يجمع ويصوغ من النصوص المرسلة وحدها، ثم ينتقي من كلام الإمامين والمشايخ بنقل حرفي.
  ٣) فحص آلي: المرجع مرسل، والعبارة توافق صفحتها (sharh_cite)، والآية بنص المصحف، والنقل بحروفه.
  ٤) مراجعة مستقلة على الصفحات نفسها. وما لم يُراجع يُحفظ مسودة لا تُنشر (_pend.json).
المخرج: data/tafsir/c/<سورة>.json، وtoc.json، وmw.json (مواد «موسوعة التفسير» المتصلة).
  python3 tools/tafsir-ai.py [--index | --cands 103:1]   والمتغيرات TAF_DAY (٢) وTAF_MINUTES (٣٥) وTAF_ONLY (112:1)"""
import collections, glob, importlib.util, json, os, re, sys, time
os.environ.setdefault("TJ_KEY_ROLE", "sharh")
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import sharh_cite as SC
def mod(n, f): s = importlib.util.spec_from_file_location(n, os.path.join(HERE, f)); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m
import sharh_tahrir as TH  # noqa: E402  كشف التكرار (ق-١٠١)
L = mod("tl", "tafsir-loc.py"); J, norm, D, OUT = L.J, L.norm, L.D, L.OUT
C, PF = os.path.join(OUT, "c"), os.path.join(OUT, "_pend.json")
FK = ("aqida", "fiqh", "adab", "ulum", "lugha", "balagha")
ORDER = [1] + list(range(78, 115)) + list(range(2, 78))  # الفاتحة ثم جزء عم (قرار المدير)، ثم على ترتيب المصحف
CAP = {"ibnkathir": 11, "saadi": 3, "baghawitafsir": 4, "tabari": 9, "qurtubi": 10}
REF = SC.REF; QT = re.compile(r"﴿([^﴾]*)﴾")
def js(p, o):
    os.makedirs(os.path.dirname(p), exist_ok=True); t = p + ".tmp"; json.dump(o, open(t, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":")); os.replace(t, p)

ASK = """أنت مفسر على منهج السلف الصالح أهل السنة، تجمع تفسيرًا موجزًا لمقطع من القرآن من نصوص التفاسير المرسلة وحدها، لقارئ متوسط يقرأ ليتدبر.

المقطع: سورة {sura}، الآيات {ab}:
{ayat}

مقصد السورة: {maq}

فوائد كُتبت في مقاطع السورة السابقة (القارئ يقرؤها قبل هذا المقطع، فلا تُعدها ولو بلفظ آخر):
{prev}

نصوص التفاسير (كل صفحة مسبوقة بمرجعها [[...]]):
{ex}

المطلوب:
١) "t": عنوان للمقطع من ٣ إلى ٨ كلمات، يدل على موضوعه.
٢) "maana": المعنى الإجمالي، وهو أهم المطلوب: دمجٌ بين التفاسير في فقرات متصلة على ترتيب الآيات، من فقرتين إلى ست، بعبارة سهلة جميلة قريبة من ألفاظ المفسرين. مهّد بجملة عن موضوع الآيات أو صلتها بما قبلها، ثم كل لفظ تشرحه من الآيات بين ﴿ ﴾ في سياق الكلام، ثم «أي:» ثم المراد به وما ينبني عليه. وأجب من نصوص المفسرين عن السؤال الذي يخطر للقارئ: لماذا خُص هذا بالذكر؟ وما صلته بما بعده؟ جمل قصيرة، ولا ترصّ المترادفات، ولا تكتفِ بإبدال كلمة بمرادفها، وكل معنى مرة واحدة. ولا أدعية ولا خطاب لله بلسانك. واختر أشهر ما قيل وأقواه، بلا أسانيد ولا تفاصيل خلاف. لكل فقرة مرجع فأكثر.
٣) "gharib": ما يحتاج إلى بيان من ألفاظ الآيات ولم يذكره «السراج»، من مواد «المفردات» والتفاسير، لكل كلمة معنى واحد موجز من كلمة إلى ثماني كلمات، وفارغ إن لم يبق شيء. وهذا ما في «السراج»، وسيُعرض بلفظه فلا تُعده:
{siraj}
٤) "nuzul": سبب النزول إن ذكره المفسرون بما يُعتمد، بصيغة من ذكره منهم. وما ضعفوه أو اختلفوا في ثبوته فلا تذكره، أو اذكر حالَه كما قالوا. وفارغ إن لم يرد.
٥) "aqwal": ما اختلف فيه المفسرون من السلف اختلافًا ينفع القارئ: "q" موضع الخلاف، و"a" الأقوال بأصحابها وما رجحه ابن جرير أو ابن كثير أو غيرهما إن رجحوا. ولا ترجح أنت. وفارغ إن لم يكن.
٦) "munasaba": صلة المقطع بما قبله أو بمقصد السورة في جملة إن نصوا عليها ولم تذكرها في المعنى، وإلا فارغ.
٧) "fawaid": الفوائد المستنبطة، والأهم أولًا، من واحدة إلى أربع في القسم، بلا تكرار فيما بينها ولا للمعنى ولا للغريب: aqida عقدية، fiqh فقهية، adab هدايات وتربية وعمل بالآية، ulum علوم القرآن (قراءات متواترة وأثرها، وتفسير القرآن بالقرآن، ونظائر)، lugha لغوية وإعراب له أثر في المعنى، balagha بلاغية نص عليها المفسرون.
ضوابط ملزمة:
- العزو [[المرجع]] كما أُرسل في آخر كل فقرة وكل فائدة، وإلى الصفحة التي فيها المعنى نفسه. وما لا مرجع له لا يُكتب. ولا تزد من علمك شيئًا.
- كل نقطة تامة المعنى يحسن السكوت عليها، من جملة إلى ثلاث، ولا تبدأ بضمير بلا مرجع.
- الآيات بنصها بين ﴿ ﴾. ولا تذكر حديثًا مرفوعًا إلا ما في الصحيحين أو صححه المفسر في موضعه. ولا إسرائيليات، ولا قراءة شاذة إلا مع بيان أنها شاذة.
- صفات الله تعالى تُثبت على ما يليق به بلا تأويل ولا تعطيل ولا تشبيه. فإن أوّلها القرطبي أو غيره فلا تنقل تأويله، وقول السلف هو المقدم. والإيمان قول وعمل.
- ما حكاه المفسر ثم رده لا يُذكر على أنه التفسير.
- لا تتكلم عن «النصوص المرسلة».
أخرج JSON وحده:
{{"t": "", "maana": ["فقرة [[مرجع]]"], "gharib": [{{"w": "", "m": "[[مرجع]]"}}], "nuzul": "", "aqwal": [{{"q": "", "a": "[[مرجع]]"}}], "munasaba": "", "fawaid": {{"aqida": [], "fiqh": [], "adab": [], "ulum": [], "lugha": [], "balagha": []}}}}"""

PICK = """مقطع من القرآن، ومواضع ذُكر فيها من كتب شيخ الإسلام ابن تيمية وتلميذه ابن القيم، ومن كتب مشايخ الدعوة السلفية ودروسهم.

المقطع: سورة {sura}، الآيات {ab}:
{ayat}

ما كُتب في تفسيره من قبل (لا تكرره):
{have}

المواضع (كل موضع بمرجعه وصاحبه):
{ex}

انتقِ منها ما يخص هذا المقطع بعينه: بيان معنى، أو استنباط من لفظ، أو حكمة، أو أثر في القلب والعمل، أو اختيار في مسألة خلاف. من الإمامين حتى خمس، ومن المشايخ حتى خمس، الأنفس أولًا. والقليل المتقن خير من الكثير، والقائمة الفارغة جواب صحيح.
شروط لا يُتنازل عنها:
- من كلام صاحب الموضع وتقريره هو، لا ما يحكيه عن غيره ولا ما يورده ليرده، ولا ما يقرؤه من كتاب يشرحه.
- لا تضف حكمًا ولا دليلًا ولا تعليلًا لم يذكره.
- من جملة إلى أربع، بعربية فصيحة قريبة من عبارته، تامة المعنى يفهمها من لم يقرأ الموضع، بلا «كما سبق» ولا ضمير بلا مرجع. ولا تبدأ باسم قائلها.
- وبيّن في "g" نوع الفائدة الذي تُعرض فيه مع سائر فوائد المقطع: aqida عقدية، fiqh فقهية، adab هدايات وتربية، ulum من علوم القرآن، lugha لغوية، balagha بلاغية.
أخرج JSON وحده:
{{"f": [{{"r": "المرجع كما أُرسل", "x": "اللفظ من الآية الذي تتعلق به، بحروفه (كلمة إلى ٨)", "g": "aqida|fiqh|adab|ulum|lugha|balagha", "t": "الفائدة", "q": "نقل حرفي متصل من كلامه في الموضع يدل عليها (٦–٤٠ كلمة)"}}]}}"""

CHECK = """راجع بأشد الاحتياط تفسيرًا قبل نشره. كل بند مرقم ومعه مراجعه، والصفحات بعدها.
المقطع: سورة {sura}، الآيات {ab}:
{ayat}

البنود:
{items}

فوائد سبقت في مقاطع السورة (للمقارنة وحدها، لا تراجعها):
{prev}

الصفحات:
{ex}

ارفض البند إن وُجد فيه شيء مما يأتي:
١) لا يدل عليه كلام المفسر في الصفحة المعزو إليها، أو يزيد عليه، أو يجزم بما احتمله، أو ينسب القول إلى غير قائله؛ ولو كانت الزيادة عبارة واحدة صحيحة في نفسها (كتخصيص بدنيا أو آخرة، أو حكمة أو سبب لم يذكره، أو سرد خلاف ترك موضع الاتفاق فيه أو جعل القول الواحد قولين).
٢) قول حكاه المفسر ثم رده، ولم يُبيَّن رده.
٣) تأويل لصفة من صفات الله تعالى، أو ما يخالف عقيدة السلف.
٤) حديث ضعفه المفسر أو خبر إسرائيلي ذُكر محتجًّا به.
٥) لا تعلق له بهذا المقطع، أو ناقص المعنى، أو ركيك، أو مكرر لبند قبله أو لفائدة سبقت ولو اختلف اللفظ؛ والفائدة التي لا تزيد على «المعنى» أو «الغريب» أو «الأقوال» مكررة. ولا ترفض فقرة «المعنى» لأن فائدة بعدها تعيدها، بل ارفض الفائدة. والغريب المعزو إلى [[p1145b3d4]] منقول من «السراج» بلفظه، فلا ترفضه إلا لتصحيف ظاهر أو لمخالفته الآية.
أخرج JSON وحده: {{"bad": [{{"i": رقم البند المرفوض, "why": "السبب بإيجاز"}}], "n": عدد البنود التي راجعتها}}"""

FIX = """فقرات من تفسير مقطع من القرآن ردّتها المراجعة، ومع كل فقرة سبب ردها. أعد كتابة كل فقرة من نصوص التفاسير المرسلة وحدها بما يزيل السبب.
المقطع: سورة {sura}، الآيات {ab}:
{ayat}

التفسير كله للسياق (لا تعد كتابة غير المردود):
{all}

الفقرات المردودة:
{bad}

النصوص:
{ex}

ضوابط: العزو [[المرجع]] كما أُرسل إلى الصفحة التي فيها المعنى نفسه، ولا زيادة على كلام المفسرين، والآية بنصها بين ﴿ ﴾، والصفات بلا تأويل. وإن لم تجد في النصوص ما يغني عن الفقرة فاجعلها فارغة "".
أخرج JSON وحده: {{"p": ["الفقرة الأولى بعد الإصلاح", "الثانية"]}} بعدد الفقرات المردودة وترتيبها."""

ALLQ = {}
def in_quran(t):
    if not ALLQ:
        for s in L.Q: ALLQ[s] = " " + " ".join(L.ayah(s, a) for a in range(1, len(L.Q[s]) + 1)) + " "
        ALLQ[0] = " " + L.BAS + " "
    parts = [norm(x) for x in re.split(r"\.{2,}|…|۝|[﴿﴾]|\(?[0-9٠-٩]+\)?", t)]
    return all(any(p + " " in q for q in ALLQ.values()) for p in parts if p)
SJ = "p1145b3d4"  # «السراج في بيان غريب القرآن» للخضيري: أصل الغريب في الرحلة (طلب المدير ٢ يناير ٢٠٢٧)
def imla(x):
    """الرسم الإملائي لما كُتب في «السراج» بالرسم العثماني، ورموز الترضي كتابةً؛ واللفظ كما هو."""
    x = x.replace("ٱ", "ا").replace("؏", "عليه السلام").replace("ؓ", "رضي الله عنه").replace("اً", "ًا")
    x = re.sub(r"(?<!ى)\u064e?\u0670(?=[ء-ي])", lambda m: "\u064e" if re.search(r"رحم|هذ|ذل|إل", L.TASH.sub("", x)) else "\u064eا", x)
    return re.sub("[\u06d6-\u06ed\u0653-\u0670]", "", x).strip()
def siraj(s, a, b):
    """غريب الآيات من «السراج» بلفظه وصفحته، على ترتيب الآيات."""
    G = J(os.path.join(D, "quran", "tafsir", "siraj", "%d.json" % s), {}) or {}; out = []
    if not hasattr(siraj, "ix"):
        siraj.ix = {}; SC.page(SJ + ":1")
        for p, pg in enumerate(SC.PG[SJ], 1):
            for l in (pg if isinstance(pg, str) else "").split("\n"):
                c = [x.strip() for x in l.strip().strip("|").split("|")]
                if len(c) >= 3: siraj.ix.setdefault((c[1].strip(" ﴿﴾"), " | ".join(c[2:]).strip()), []).append(p)
    last = 0
    for i in range(1, b + 1):
        for w, m in G.get(str(i)) or []:
            P = siraj.ix.get((w, m)) or []; p = next((x for x in P if x >= last), None)
            if p is None: continue
            last = p if len(P) == 1 else last
            if i >= a: out.append({"w": imla(w), "m": "%s [[%s:%d]]%s" % (imla(m).rstrip(" ."), SJ, p, "" if m.rstrip(" .").endswith("؟") else ".")})
    return out
def mufradat(s, a, b, have):
    """{مرجع: نص المادة} من «المفردات» للألفاظ القليلة الدور في القرآن التي لم يذكرها «السراج»."""
    if not hasattr(mufradat, "n"):
        mufradat.n = collections.Counter(r for k in L.Q for v in (J(os.path.join(D, "quran", "roots", "%d.json" % k), {}) or {}).values() for _, r in v if r)
    R = J(os.path.join(D, "quran", "roots", "%d.json" % s), {}) or {}; k0 = lambda x: re.sub("[اويء]", "", norm(x)); H = k0(" ".join(g["w"] for g in have)); out = {}
    nk = lambda r: re.sub("[أإآءؤئ]", "ا", r).replace("ى", "ي")
    for i in range(a, b + 1):
        for w, r in R.get(str(i)) or []:
            if not r or mufradat.n[r] > 60 or k0(w) in H: continue
            k = nk(r)
            for v in [k] + ([k[:2]] if k[1:2] == k[2:3] else []) + ([k[:2] + x for x in "اوي"] if k[-1] in "اوي" else []):
                e = (J(os.path.join(D, "quran", "lex", "mufradat", "%04x.json" % ord(v[0])), {}) or {}).get(v)
                if e: out.setdefault("%s:%d" % (e[0], e[1]), e[2][:900]); break
    return dict(list(out.items())[:6])
def fold(rec, have):
    """الغريب: «السراج» أولًا بلفظه، ثم ما زاد عليه غيره، فلا تُشرح كلمة مرتين."""
    H = {x for g in have for x in norm(g["w"]).split()}; H |= {re.sub(r"^(?:و|ف|ب|ل)?(?:ال)?", "", x) for x in H}
    more = [g for g in rec["s"]["gharib"] if not any(x in H or re.sub(r"^(?:و|ف|ب|ل)?(?:ال)?", "", x) in H for x in norm(g["w"]).split())]
    rec["s"]["gharib"] = have + more
def units(s): return [("%d:%d" % (s, a), s, a, b, t) for a, b, t in L.sections(s)]
def loc(s):
    p = os.path.join(OUT, "loc", "%d.json" % s); return J(p, {}) or {}
def label(s, a, b): return "%d" % a if a == b else "%d–%d" % (a, b)
def ayat(s, a, b): return " ".join("%s (%d)" % (L.TASH.sub("", L.Q[s][i - 1]).strip(), i) for i in range(a, b + 1))
def sources(u):
    """[(مرجع)] صفحات التفاسير والإعراب: الأكثر ذكرًا لألفاظ المقطع إذا زادت على الحد، على ترتيب الكتاب."""
    _, s, a, b, _ = u; X = loc(s).get("%d-%d" % (a, b)) or {}; g = {x for i in range(a, b + 1) for x in L.grams(L.ayah(s, i), 2)} | {L.ayah(s, i) for i in range(a, b + 1)}; out = []
    for k, cap in CAP.items():
        rs = [r for r in (X.get("tafsir") or {}).get(k, []) if len(SC.page(r)) > 60]
        if len(rs) > cap:
            sc = {r: sum(norm(SC.page(r)).count(x) for x in g) + 2 * len(re.findall(r"اولي الاقوال|الصواب من القول|وهو الصحيح|والمشهور", norm(SC.page(r)))) - .01 * i for i, r in enumerate(rs)}
            keep = set(sorted(rs, key=lambda r: -sc[r])[:cap]); rs = [r for r in rs if r in keep]
        out += rs
    I = [r for r in X.get("lugha") or [] if r.startswith("irabdarwish")]
    if I:
        v, p = I[0].split(":"); P = [int(r.split(":")[1]) for r in I if r.startswith(v + ":") and abs(int(r.split(":")[1]) - int(p)) <= 8]; out += ["%s:%d" % (v, i) for i in range(min(P), min(max(P) + 1, min(P) + 5) + 1)]
    out += [r for r in X.get("lugha") or [] if r.startswith("ahkamquranarabi")][:2]
    return [r for r in dict.fromkeys(out) if SC.page(r)]
_A = {}
def talk(u):
    """{مرجع: (صاحبه، اسم الموضع، نصه، imm|msh)} كلام الإمامين والمشايخ حول ألفاظ المقطع."""
    if not _A:
        cat = J(os.path.join(D, "catalog.json")); _A["b"] = {b["id"]: b for b in cat["books"]}; _A["n"] = {x["id"]: x["name"] for x in cat["authors"]}; _A["m"] = J(os.path.join(D, "sharh", "mashayikh.json"))["n"]
        _A["i"] = {b: a for a, X in L.SM.IMAMS.items() for b in X}; _A["ix"] = {x["id"]: x for x in J(os.path.join(D, "articles", "index.json"))["items"]}; _A["f"] = {}
        g = J(os.path.join(D, "text-gate.json"), {}) or {}; _A["low"] = {b for b, v in (g.get("b") or {}).items() if v < g.get("th", 80)} - set(g.get("allow") or [])
    _, s, a, b, _ = u; X = loc(s).get("%d-%d" % (a, b)) or {}; g = {x for i in range(a, b + 1) for x in L.grams(L.ayah(s, i), 3)}; out, per = {}, collections.Counter()
    def cut(t, n):
        W = [(m.start(), norm(m.group())) for m in re.finditer(r"\S+", t)]; V = [(p, w) for p, w in W if w and " " not in w]; at = next((V[i][0] for i in range(len(V) - 2) if " ".join(x[1] for x in V[i:i + 3]) in g), 0); return t[max(0, at - 900):at + n]
    for r in X.get("imam") or []:
        k = r.split(":")[0]; n = _A["i"].get(re.sub(r"-v\d+$", "", k))
        if n and SC.page(r): out[r] = (n, "", cut(SC.page(r), 2600), "imm")
    L_ = []
    for r, i in X.get("dawah") or []:
        k, p = r.split(":"); art = _A["ix"].get(k) if k.startswith("sv") else None; bk = _A["b"].get(k)
        if art:
            f = art.get("f") or "undated"; f in _A["f"] or _A["f"].__setitem__(f, J(os.path.join(D, "articles", f + ".json"), {})); P = (_A["f"][f].get(k) or {}).get("pages") or []; t = P[int(p) - 1] if int(p) <= len(P) else ""; n = _A["n"].get(art.get("a"), "")
        elif bk and not bk.get("hidden") and k not in _A["low"]: t, n = SC.page(r), _A["n"].get(bk.get("authorId"), "")
        else: continue
        if n in _A["m"] and t and r not in [x[0] for x in L_]: L_.append((r, n, t, _A["m"].index(n)))
    for r, n, t, k in sorted(L_, key=lambda x: x[3]):
        if per[n] >= 3 or sum(per.values()) >= 12: continue
        per[n] += 1; out[r] = (n, "", cut(t, 1900), "msh")
    return out

def refs(t): return REF.findall(t or "")
def bad_of(t, ok, floor=.3):
    """سبب رد النص آليًّا، أو فارغ."""
    rs = refs(t)
    if not rs: return "بلا مرجع"
    if any(r not in ok for r in rs): return "مرجع غير مرسل"
    if re.search(r"النصوص المرسلة|المواضع المرسلة|undefined", t): return "صياغة غير صالحة"
    if t.count("﴿") != t.count("﴾") or not all(in_quran(x) for x in QT.findall(t)): return "آية بغير نص المصحف"
    a = SC.words(re.sub(r"﴿[^﴾]*﴾", " ", t))
    if len(a) >= 5 and SC.score(a, *rs) < floor: return "لا يوافق صفحته"
    return ""
def walk(rec):
    """[(نوع، نص، دالة حذفه)] كل بنود الشرح على ترتيب عرضها."""
    s = rec["s"]; out = [("المعنى", t, None) for t in s["maana"]]
    out += [("غريب", "%s: %s" % (g["w"], g["m"]), lambda g=g: s["gharib"].remove(g)) for g in s["gharib"]]
    out += [("سبب النزول", s["nuzul"], lambda: s.update(nuzul=""))] if s["nuzul"] else []
    out += [("المناسبة", s["munasaba"], lambda: s.update(munasaba=""))] if s["munasaba"] else []
    out += [("الأقوال", "%s: %s" % (g["q"], g["a"]), lambda g=g: s["aqwal"].remove(g)) for g in s["aqwal"]]
    out += [("فائدة", t, lambda k=k, t=t: s["fawaid"][k].remove(t)) for k in FK for t in s["fawaid"].get(k, [])]
    for d in ("imm", "msh"): out += [("كلام " + x["an"], "%s [[%s]]" % (x["t"], x["r"]), lambda d=d, x=x: rec[d].remove(x)) for x in rec.get(d) or []]
    return out
def shape(o):
    """يرد مخرج النموذج إلى البنية المقررة، أو None."""
    if not isinstance(o, dict): return None
    tx = lambda v: re.sub(r"[ \t]+", " ", SC.refs_ok(str(v or ""))).strip() if isinstance(v, (str, int)) else ""; lst = lambda v: [x for x in map(tx, v if isinstance(v, list) else [v]) if x]
    pr = lambda v, a, b: [{a: tx(x.get(a)), b: tx(x.get(b))} for x in (v if isinstance(v, list) else []) if isinstance(x, dict) and tx(x.get(a)) and tx(x.get(b))]
    fw = o.get("fawaid") if isinstance(o.get("fawaid"), dict) else {}
    return {"maana": lst(o.get("maana")), "gharib": pr(o.get("gharib"), "w", "m"), "nuzul": tx(o.get("nuzul")), "aqwal": pr(o.get("aqwal"), "q", "a"), "munasaba": tx(o.get("munasaba")), "fawaid": {k: lst(fw.get(k)) for k in FK}}
def auto(rec, ok):
    """الفحص الآلي: يحذف ما لا يثبت، ويرد المقطع كله إن اختل معناه الإجمالي."""
    fix = []
    for kind, t, rm in walk(rec):
        if kind.startswith("كلام"): continue
        why = bad_of(t, ok)
        if not why: continue
        print("  رُد آليًّا (%s): %s — %s" % (why, kind, t[:90]))
        if rm: rm()
        else: fix.append([t, why])
    return fix  # فقرات المعنى المردودة تُصلح ولا تُحذف
def once(rec, before=()):
    """كل معنى مرة واحدة (ق-١٠١): يرفع الفائدة المكررة بلفظها لما في المقطع أو في مقاطع السورة السابقة (before)، ويحفظها في dropped. بلا نموذج."""
    seen = [x for p in rec["s"]["maana"] for x in TH.sents(p)] + list(before); n = 0
    for kind, t, rm in walk(rec):
        if kind != "فائدة" and not kind.startswith("كلام"): continue
        if any(TH.twin(t, x) for x in seen): rm(); rec.setdefault("dropped", []).append([kind, t, "مكرر"]); n += 1
        else: seen.append(t)
    return n
def plain(rec):
    """ما يُرد من صياغة المعنى بلا نموذج: كل آية تُشرح منصصة، والشرح يزيد على لفظها."""
    M = rec["s"]["maana"]; ay = ayat(int(rec["id"].split(":")[0]), rec["a"], rec["b"]) if rec.get("id") else ""; bad = []
    if M and TH.STOCK.match(M[0]): bad.append([M[0], "يبدأ بعبارة مكرورة؛ مهّد بموضوع الآيات"])
    for p in M:
        if len(QT.findall(p)) and TH.nw(QT.sub(" ", TH.bare(p))) < 8: bad.append([p, "يذكر الآية ولا يشرحها"])
    if M and ay and not any(QT.search(p) for p in M): bad.append([M[0], "لفظ الآيات غير منصص بين ﴿ ﴾ في أثناء الشرح"])
    return bad
def picks(o, tk, u):
    _, s, a, b, _ = u; Y = norm(" ".join(L.Q[s][a - 1:b])); imm, msh = [], []
    for x in (o.get("f") if isinstance(o, dict) else None) or []:
        if not isinstance(x, dict): continue
        r = str(x.get("r") or "").strip("[] "); t, q, w = (re.sub(r"\s+", " ", str(x.get(k) or "")).strip(" «»\"﴿﴾") for k in ("t", "q", "x"))
        why = "مرجع غير مرسل" if r not in tk else "طول غير مناسب" if not 45 <= len(t) <= 700 else "غير مستقلة المعنى" if L.SM.DANGLE.search(t) else "النقل غير موجود بحروفه" if len(norm(q).split()) < 5 or norm(q) not in norm(tk[r][2]) else "اللفظ ليس من الآيات" if not norm(w) or norm(w) not in Y else "آية بغير نص المصحف" if not all(in_quran(z) for z in QT.findall(t)) else ""
        if why: print("  رُد آليًّا (%s): %s" % (why, t[:90])); continue
        d = imm if tk[r][3] == "imm" else msh
        if len(d) < 5: d.append({"an": tk[r][0].replace("ابن قيم الجوزية", "الإمام ابن القيم"), "r": r, "x": w, "t": t, "q": q, "g": x["g"] if x.get("g") in FK else "adab"})
    return imm, msh

def index():
    """فهرس العرض، ومواد موسوعة التفسير المتصلة بكل مقطع (بلا نموذج)."""
    T, MW, n = [], collections.defaultdict(list), 0; ent = []
    tree = J(os.path.join(D, "mawsua", "tafsir", "_tree.json"), {}) or {}; ok = {m["id"]: m["t"] for x in tree.get("b") or [] for f in x.get("f") or [] for m in f.get("m") or [] if m.get("e") and m.get("ok")}
    for i, t in ok.items():
        e = J(os.path.join(D, "mawsua", "tafsir", "e", i + ".json"))
        if e: ent.append((i, e.get("t") or t, norm(" ".join([e.get("t") or "", e.get("bab") or "", e.get("fasl") or ""])), " ".join([norm(json.dumps(e, ensure_ascii=False))])))
    names = {s["n"]: norm(s["name"]).replace("سوره ", "", 1) for s in J(os.path.join(D, "quran", "quran.json"))["suras"]}
    for f in sorted(glob.glob(os.path.join(C, "*.json")), key=lambda f: int(os.path.basename(f)[:-5])):
        R = J(f, {}); s = int(os.path.basename(f)[:-5]); row = []
        for i, r in sorted(R.items(), key=lambda x: x[1]["a"]):
            g = {x for a in range(r["a"], r["b"] + 1) for x in L.grams(L.ayah(s, a), 4)} or {L.ayah(s, r["a"])}
            hit = sorted(((3 * (" %s " % names[s] in " %s " % h and "سوره" in h and (" %s " % names[s] in " %s " % norm(t) or any(x in b for x in g))) + min(3, sum(x in b for x in g)), i2, t) for i2, t, h, b in ent), reverse=True); mw = [[i2, t] for k, i2, t in hit if k >= 2][:4]
            r["mw"] = mw; r.pop("hold", None) if not r.get("hold") else None
            if r.get("hold"): continue
            for i2, _ in mw: MW[i2].append([i, r["t"], s, r["a"], r["b"]])
            row.append([i, r["a"], r["b"], r["t"]]); n += 1
        js(f, R); row and T.append([s, len(L.sections(s)), row])
    js(os.path.join(OUT, "toc.json"), {"n": n, "all": sum(len(L.sections(s)) for s in L.Q), "s": T}); js(os.path.join(OUT, "mw.json"), MW)
    print("رحلة التفسير: %d مقطعًا منشورًا • مواد موسوعة متصلة: %d" % (n, len(MW)))

def main():
    if "--index" in sys.argv: return index()
    only = sys.argv[sys.argv.index("--cands") + 1] if "--cands" in sys.argv else os.environ.get("TAF_ONLY", "").strip(); day = time.strftime("%Y-%m-%d"); R = {}
    get = lambda s: R.setdefault(s, J(os.path.join(C, "%d.json" % s), {}) or {}); names = {s["n"]: re.sub(r"^سوره ", "", norm(s["name"])) for s in J(os.path.join(D, "quran", "quran.json"))["suras"]}
    nm = J(os.path.join(D, "quran", "names.json"), None); NM = lambda s: (L.TASH.sub("", str(nm[s - 1])) if isinstance(nm, list) and len(nm) >= 114 and isinstance(nm[s - 1], str) else names[s])
    U = [u for s in ORDER for u in units(s)] if not only else [u for u in units(int(only.split(":")[0])) if u[0] == only]
    if "--cands" in sys.argv:
        for u in U:
            print(u); [print("  ", r, "|", norm(SC.page(r))[:90]) for r in sources(u)]; [print("  ", v[3], r, v[0], "|", norm(v[2])[:90]) for r, v in talk(u).items()]
        return
    T = mod("tj", "tashjir.py"); sw = (J(os.path.join(D, "switches.json"), {}) or {}).get("s") or {}
    if sw.get("all_jobs") is False or sw.get("tafsir_ai") is False or not T.KEYS: print("موقوف أو بلا مفاتيح"); return
    T.DEADLINE[0] = time.time() + 60 * float(os.environ.get("TAF_MINUTES", "35")); pend = J(PF, {}) or {}
    today = sum(r.get("at") == day for s in ORDER for r in get(s).values()); quota = 1 if only else max(0, int(os.environ.get("TAF_DAY", "2")) - today); done = 0
    TODO = [u for u in U if (pend.get(u[0]) or {}).get("rec") or 0 < (pend.get(u[0]) or {}).get("try", 0) < 4] + [u for u in U if u[0] not in pend and (only or not get(u[1]).get(u[0])) and not get(u[1]).get(u[0], {}).get("ed")]
    print("مقاطع تنتظر:", len(TODO), "• الجولة:", quota, flush=True)
    AGAIN = {}
    for u in TODO:
        if done >= quota: break
        if time.time() > T.DEADLINE[0] or len(T.EXH) >= max(1, len(T.KEYS) // 2): print("ضاقت الحصة أو الوقت"); break
        i, s, a, b, t0 = u; SUR, AB, AY = NM(s), label(s, a, b), ayat(s, a, b); tk = talk(u); P = pend.get(i) or {}
        maq = (J(os.path.join(D, "quran", "sections", "%d.json" % s), {}) or {}).get("maqsad") or "—"
        if not P.get("rec"):
            ok = sources(u)
            if not ok: print(i, "بلا مصادر"); continue
            [SC.pw(r) for r in ok]
            prev = "\n".join("- " + REF.sub("", t)[:200] for r in get(s).values() if r["a"] < a for L_ in r["s"]["fawaid"].values() for t in L_) or "—"
            sj = siraj(s, a, b); mf = mufradat(s, a, b, sj)
            out = T.gemini(ASK.format(sura=SUR, ab=AB, ayat=AY, maq=maq, prev=prev, siraj="\n".join("- %s: %s" % (g["w"], REF.sub("", g["m"])) for g in sj) or "—", ex="\n\n".join(["[[%s]] (المفردات للراغب)\n%s" % x for x in mf.items()] + ["[[%s]]\n%s" % (r, SC.page(r)[:5000]) for r in ok])))
            if out is None: print("تعذر المحرك (حصة)"); break
            S = shape(out)
            if not S or not S["maana"]: print(i, "رد غير صالح"); P["try"] = P.get("try", 0) + 1; pend[i] = P; js(PF, pend); continue
            rec = {"s": S, "imm": [], "msh": [], "id": i, "a": a, "b": b, "t": re.sub(r"\[\[.*?\]\]|[﴿﴾.]", "", str(out.get("t") or t0)).strip()[:90] or t0}; fold(rec, sj); ok = ok + list(mf) + list(dict.fromkeys(r for g in sj for r in refs(g["m"]))); P = pend[i] = {"rec": rec, "ok": ok, "try": P.get("try", 0), "fix": auto(rec, set(ok)) + plain(rec)}; js(PF, pend)
        rec = P["rec"]
        if not P.get("pk") and tk:
            out = T.gemini(PICK.format(sura=SUR, ab=AB, ayat=AY, have="\n".join("- " + REF.sub("", t)[:260] for _, t, _ in walk(rec)), ex="\n\n".join("[[%s]] (%s)\n%s" % (r, v[0], v[2]) for r, v in tk.items())))
            if out is None: print("تعذر المحرك (حصة)؛ حُفظت المسودة"); break
            rec["imm"], rec["msh"] = picks(out, tk, u); P["pk"] = 1; js(PF, pend)
        for _ in range(2):
            if not P.get("fix"): break
            [SC.pw(r) for r in P["ok"]]
            out = T.gemini(FIX.format(sura=SUR, ab=AB, ayat=AY, all="\n".join(rec["s"]["maana"]), bad="\n".join("%d- %s\nالسبب: %s" % (k + 1, t, w) for k, (t, w) in enumerate(P["fix"])), ex="\n\n".join("[[%s]]\n%s" % (r, SC.page(r)[:5000]) for r in P["ok"])))
            new = out.get("p") if isinstance(out, dict) else None
            if not isinstance(new, list) or len(new) != len(P["fix"]): break
            M = dict(zip((t for t, _ in P["fix"]), (re.sub(r"\s+", " ", SC.refs_ok(str(x or ""))).strip() for x in new)))
            rec["s"]["maana"] = [x for x in (M.get(t, t) for t in rec["s"]["maana"]) if x]; P["fix"] = auto(rec, set(P["ok"])); js(PF, pend)
        if P.get("fix"): print(i, "بقيت فقرات تحتاج إصلاحًا؛ حُفظت المسودة"); 
        if P.get("fix") or not rec["s"]["maana"]:
            P["try"] = P.get("try", 0) + 1
            if P["try"] >= 3 or not rec["s"]["maana"]: pend[i] = {"try": P["try"]}
            js(PF, pend); continue
        before = [t for r in get(s).values() if r["a"] < a for L_ in r["s"]["fawaid"].values() for t in L_]; once(rec, before) and print("  رُفع المكرر")
        W = walk(rec); need = list(dict.fromkeys(r for _, t, _ in W for r in refs(t))); page = lambda r: tk[r][2] if r in tk and not r.startswith(("ibnkathir", "tabari")) else SC.page(r)
        out = T.gemini(CHECK.format(sura=SUR, ab=AB, ayat=AY, items="\n".join("【%d】 (%s) %s" % (k + 1, w[0], w[1]) for k, w in enumerate(W)), prev="\n".join("- " + REF.sub("", t)[:200] for t in before) or "—", ex="\n\n".join("[[%s]]\n%s" % (r, page(r)[:5000]) for r in need)))
        if not isinstance(out, dict) or not isinstance(out.get("bad"), list) or out.get("n") != len(W): print(i, "تعذرت المراجعة؛ حُفظت المسودة"); 
        else:
            bad = {x.get("i"): str(x.get("why") or "") for x in out["bad"] if isinstance(x, dict)}; fail = 0
            for k, (kind, t, rm) in enumerate(W):
                if k + 1 not in bad: continue
                print("  ردته المراجعة:", kind, "—", t[:80], "—", bad[k + 1][:90]); fail += rm is None
                if rm: rm()
            if fail:
                P["fix"] = [[t, bad[k + 1]] for k, (kind, t, rm) in enumerate(W) if rm is None and k + 1 in bad]; P["try"] = P.get("try", 0) + 1; print(i, "تُصلح فقراته المردودة ثم تُراجع", flush=True)
                if P["try"] >= 4: pend[i] = {"try": 4}
                else: AGAIN[i] = AGAIN.get(i, 0) + 1; AGAIN[i] < 3 and TODO.insert(TODO.index(u) + 1, u)
                js(PF, pend); continue
            pend.pop(i)
            rec["refs"] = list(dict.fromkeys(r for _, t, _ in walk(rec) for r in refs(t))); rec["at"] = day; get(s)[i] = rec; js(os.path.join(C, "%d.json" % s), get(s)); js(PF, pend); done += 1
            print("-", i, rec["t"], "• بنود %d، والإمامان %d، والمشايخ %d" % (len(walk(rec)), len(rec["imm"]), len(rec["msh"])), flush=True); continue
        if out is None: break
    index()

if __name__ == "__main__": main()
