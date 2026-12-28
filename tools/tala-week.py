#!/usr/bin/env python3
"""«خطتي هذا الأسبوع» في الطلائع (طلب المدير، ٢٨ ديسمبر ٢٠٢٦ — ق-٥١، docs/tala-week.md): محرّك التجديد الدائم، بلا نموذج ولا حصة.

ينتقي لكل أسبوع ومرحلة (وقسم): قصة، ونشاطًا، وقراءة، ومفهومًا من كتب الدعوة، وسؤال محاسبة، ومقالًا للوالدين. ويكتب data/tala-week.json:
  weeks: {رقم الأسبوع: {v: القيمة، t1..t4: {s:{b,g} القصة، o النشاط، r القراءة، c المفهوم، q سؤال المحاسبة}، p: مقال الوالدين}}
  used: آخر أسبوع عُرض فيه كل بند، فلا يعود بند حتى يمر غيره.
الأولوية: كتب الشيخ مصطفى دياب والدكتور محمود عمارة ومقالاتهما أولًا، ثم كتب الدعوة في التزكية والعقيدة والتربية والفقه، ثم مقالات صوت السلف.
ويدخل الجديد من تلقاء نفسه: أي كتاب يُرفع لأحد الشيخين، وأي مقال جديد مناسب. والأسبوع الجاري ثابت لا يتغير، وما بعده يُعاد انتقاؤه بالجديد.
الاستعمال: python3 tools/tala-week.py [--check]   (tala-week.yml أسبوعيًّا وبعد استيراد المقالات والكتب)"""
import json, os, re, sys, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def rd(p, d=None):
    try:
        with open(os.path.join(ROOT, p), encoding="utf-8") as f: return json.load(f)
    except FileNotFoundError: return d


plain = lambda s: re.sub(r"\s+", " ", re.sub(r"[\u064b-\u0652\u0670\u0640\u200e\u200f]", "", str(s or ""))).strip()
fold = lambda s: re.sub(r"[أإآ]", "ا", plain(s)).replace("ة", "ه").replace("ى", "ي")
SHEIKHS = ("w5", "w107")   # الشيخ مصطفى دياب، والدكتور محمود عمارة: الأساس في محتوى الطلائع (data/tala-manhaj.json)
AHEAD = 5

# المفاهيم: مواضع من كتب الدعوة انتُقيت بيد من فهارسها. (الكتاب، {الصفحة: العنوان})، والباب، والمراحل
CONCEPTS = [
    ("p39243190", "tazkiya", ("t3", "t4"), {15: "عبادة الحب", 69: "عبادة الخوف", 93: "عبادة الإخلاص", 105: "الرجاء وحسن الظن بالله", 116: "عبادة التوكل", 133: "عبادة الصبر", 155: "عبادة الشكر", 173: "عبادة التوبة", 176: "عبادة المراقبة", 180: "عبادة المحاسبة", 193: "عبادة التفكر", 210: "عبادة التواضع"}),
    ("p39243190", "tazkiya", ("t4",), {30: "الأسباب الجالبة لمحبة الله", 59: "علامات المحبة", 201: "عبادة الزهد", 206: "عبادة الورع"}),
    ("p233d2641", "aqida", ("t3", "t4"), {113: "فضل شهادة أن لا إله إلا الله", 116: "معنى شهادة أن لا إله إلا الله", 180: "الإسلام والإيمان والإحسان", 211: "الإيمان بالكتب", 251: "الحوض والكوثر", 300: "حديث الإسراء والمعراج", 305: "حديث الهجرة", 316: "من معجزات النبي ﷺ"}),
    ("p233d2641", "aqida", ("t4",), {40: "أسماء الله الحسنى", 117: "شروط شهادة أن لا إله إلا الله", 133: "الشرك ضد التوحيد", 216: "الإيمان باليوم الآخر", 262: "الإيمان بالقضاء والقدر", 281: "الإيمان يزيد وينقص", 323: "أفضل الأمة بعد رسول الله ﷺ"}),
    ("p0d9227b8", "tarbiya", ("t3", "t4"), {35: "صدق الصحابة رضي الله عنهم", 42: "مسارعتهم إلى التوبة", 43: "تكافلهم ومواساتهم لإخوانهم", 62: "الأدب مع الله ومع رسوله ﷺ", 65: "محبة أصحاب رسول الله ﷺ", 72: "معرفة قيمة الأوقات", 102: "التفكر في مخلوقات الله", 115: "أمثلة من حسن خلق السلف", 124: "آداب بر الوالدين", 125: "آداب صلة الرحم", 127: "آداب الجوار", 128: "آداب طلب العلم", 130: "آداب اللسان", 144: "آداب السفر"}),
    ("uluwhimma", "tarbiya", ("t3", "t4"), {4: "ما هي الهمة؟", 32: "كبير الهمة لا ينقض عزمه", 142: "حرص السلف على طلب العلم", 176: "مبادرتهم الأزمان حرصًا على العلم", 184: "شدة محبتهم للكتب", 214: "سلمان الفارسي: الباحث عن الحق"}),
    ("p1ca33acd", "tazkiya", ("t3", "t4"), {39: "آداب طالب العلم", 66: "آفات اللسان", 72: "الغيبة", 97: "فوائد الذكر", 103: "فضل تلاوة القرآن وحملته", 110: "الدعاء", 189: "كيف كانت حياة النبي ﷺ"}),
    ("p1ca33acd", "tazkiya", ("t4",), {45: "القلب السليم", 86: "فضول المخالطة", 136: "محاسبة النفس", 143: "داء الرياء", 150: "معالجة الكبر واكتساب التواضع", 161: "علامات صحة التوبة"}),
    ("p3976b9b3", "aqida", ("t3", "t4"), {19: "وجوب محبة النبي ﷺ والأدب معه", 27: "وجوب طاعة النبي ﷺ", 33: "الدوافع إلى زيادة محبة النبي ﷺ", 195: "مصعب بن عمير رضي الله عنه"}),
    ("p5d530ade", "tarbiya", ("t3", "t4"), {24: "الحياة أوراد", 27: "الحث على المداومة على الأوراد", 32: "داوم على الطاعة في شبابك", 50: "أعظم قاطع عن الأوراد: مواقع التواصل"}),
    ("p55661c88", "fiqh", ("t3", "t4"), {11: "فضائل الصيام", 15: "آداب الصيام", 25: "ما يفسد الصوم وما لا يفسده", 32: "صلاة القيام", 45: "أحكام العيد وآدابه"}),
]
# أسئلة المحاسبة: من «أوقف الشمس» للشيخ مصطفى دياب بلفظه
HISAB = {10: "هل تحافظ على جميع الصلوات في المسجد في جماعة؟", 14: "هل تصلي الفجر في المسجد كل يوم؟", 17: "هل تواظب على قيام الليل؟", 25: "هل قرأت شيئًا من أحاديث النبي ﷺ؟", 29: "هل تثابر على الأذكار والأوراد عقب كل صلاة؟",
         36: "هل ذكرت الله بأذكار الصباح والمساء؟", 46: "هل كنت خاشعًا اليوم في صلاتك متدبرًا ما تقول؟", 42: "هل تحافظ على السنن الراتبة القبلية والبعدية؟", 52: "هل اغتنمت ساعات الإجابة إذ دعوت؟", 61: "هل سألت الله أن يدخلك الجنة؟", 70: "هل استغفرت لوالديك وللمؤمنين والمؤمنات؟",
         85: "هل حمدت الله على نعمه عليك؟", 87: "هل تعوذت بالله من الشرك؟", 90: "هل استرجعت واحتسبت عند المصيبة؟", 94: "هل تجنبت الإكثار من الضحك والمزاح؟", 96: "هل حرصت على بر الوالدين؟", 105: "هل تصدقت بصدقة على الفقراء والمساكين؟", 110: "هل تحافظ على الصيام؟",
         115: "هل قمت بزيارة إخوانك في الله؟", 117: "هل عدت مريضًا؟", 120: "هل صليت على النبي ﷺ؟", 124: "هل حرصت على سلامة صدرك؟", 130: "هل ابتعدت عن جلساء السوء وقرناء السوء؟", 139: "هل تحضر مجالس العلم الشرعي بانتظام؟",
         153: "هل أنت سريع الغضب؟", 171: "هل ذاكرت دروسك وأتقنت عملك؟"}
MOSQUE = {10, 14}   # سؤال صلاة الجماعة في المسجد للبنين؛ وللبنات سؤال غيره
SUN = "pd0e9a575"

# كلمات كل قيمة في عناوين المقالات
VALRX = {"rahma": r"رحم|رفق|لين", "birr": r"والدين|والديك|(?:^| )امك|رحم|(?:^| )بر ", "sidq": r"صدق|كذب", "amana": r"امان|الامين|يكتم|مسئولي", "waqt": r"وقت|اوقات|عمرك|العمر|فراغ|اجاز|امتحان|كسل|فتور|همه", "suhba": r"صحب|صديق|رفق[هاء]|اخوان|قدوه|يقتدي|الاعلي",
         "hilm": r"غضب|حلم|صبر|عفو|هون|تسامح", "haya": r"حياء|حجاب|غض البصر|عفه|عفاف"}
# مقالات غير الشيخين: لا تدخل إلا بلفظ القيمة صريحًا في العنوان، حتى لا يدخل «رحمه الله» في الرحمة
STRICT = {"rahma": r"(?:^|\s)(?:ال|وال)?(?:رفق|تراحم)|(?:^|\s)الرحمه(?! المهداه)", "birr": r"بر الوالدين|صله الرحم|صله الارحام", "sidq": r"(?:^|\s)(?:ال)?صدق(?:\s|$)", "amana": r"(?:^|\s)(?:ال)?امانه", "waqt": r"فتور|اغتنام|الهمه|الوقت|الاوقات",
          "suhba": r"الصحبه|الصديق|الصاحب", "hilm": r"العفو|الحلم|الغضب|(?:^|\s)الصبر", "haya": r"الحياء|العفه"}
BAD = re.compile(r"اخوان|قيادات|حضار|امام المسئول|سياس|انتخاب|حزب|برلمان|ثور[ةه]|فتن|قتال|جهاد|ارهاب|اغتيال|شيع|الحاد|طلاق|زواج|زوج|نكاح|حيض|جماع|عور[ةه]|الحدود|الرجم|قصاص|خمر|مخدر|انتحار|تحرش|اغتصاب|زنا|لواط|شذوذ|داعش|تكفير|علماني|ليبرال|يهود|غز[ةه]|مجزر|دماء|رئيس|حكوم|دستور|مظاهر|اخوان المسلمين|النور\b|بيان|فتوي|حكم |هل يجوز|حب من|غرام|عشق|ابتزاز|اباحي|الصدر الاول|ازم[ةه]|كرون|قراءه في|تعليق|ردا|الرد |مشكله ال")
TPS = {"st7", "at9", "at5", "at15", "at6", "st55", "at7", "at10"}
# لا تدخل مقالات غير الشيخين آليًّا إلا لمن عُرف بالكتابة في التربية والتزكية والسيرة في صوت السلف
WRITERS = r"احمد فريد|سعيد محمود|عصام حسنين|شحاته صقر|زين العابدين كامل|محمد سرحان|ياسر برهامي|سعيد عبدالعظيم|محمد اسماعيل المقدم|البرتاوي|احمد حطيبه"
SERIES_NO = re.compile(r"\(\s*[\d٠-٩]+\s*\)|[\d٠-٩]+\s*[-–]|\s[\d٠-٩]+$")


def week(t=None): return int((((t or time.time()) + 7200) / 86400 + 5) // 7)   # الأسبوع يبدأ السبت بتوقيت القاهرة، كما في الواجهة (TQY.wk)


def articles():
    cat = rd("data/catalog.json"); W = {a["id"]: a.get("name") or "" for a in cat["authors"]}
    hide = set((rd("data/tala.json", {}) or {}).get("planHide") or []); hide = {str(h).split(":")[-1] for h in hide}
    groups, out = {}, {"t2": [], "t3": [], "t4": [], "p": []}
    for x in rd("data/articles/index.json")["items"]:
        a, t = x.get("a"), x.get("t") or ""; ft = fold(t); sh = a in SHEIKHS
        if x["id"] in hide or x.get("tp") not in TPS | ({"at8"} if a == "w107" else set()) or (x.get("src") and x["src"] != "salaf"): continue
        if not sh and not re.search(WRITERS, fold(W.get(a, ""))): continue
        if BAD.search(ft) and not (sh and not re.search(r"زوج|نكاح", ft)): continue
        par = x["tp"] in ("at10", "at8") or a == "w107" or re.search(r"تربيه (?:الا|البن)|ابنا[ءئؤ]|اولادنا|طفل|اطفال", ft)
        if not sh and not par and SERIES_NO.search(plain(t)): continue   # حلقة من سلسلة طويلة لا تُقرأ وحدها
        if not sh and "رمضان" in ft: continue
        g = groups.setdefault(x["f"], rd("data/articles/%s.json" % x["f"], {}))
        n = len(plain(" ".join((g.get(x["id"]) or {}).get("pages") or [])))
        if n < 500: continue
        it = {"a": x["id"], "t": re.sub(r"\s+", " ", t).strip(), "w": W.get(a, ""), "m": max(2, round(n / 900)), "sh": sh, "tp": x["tp"], "val": [v for v, rx in (VALRX if sh else STRICT).items() if re.search(rx, ft)], "d": x.get("d") or ""}
        if par:
            if n <= 14000 and not re.search(r"الجنسي|ابناء (?:الدعوه|الصحوه)", ft): out["p"].append(it)
            continue
        if x["tp"] == "at7": continue
        if x["tp"] == "st7" and sh and n <= 7000 and not re.search(r"شبابنا|اوقف الشمس", ft): out["t2"].append(it)
        if (sh or it["val"]) and n <= 9000: out["t3"].append(it)
        if (sh or it["val"]) and n <= 14000: out["t4"].append(it)
    num = lambda x: (lambda m: int(m[-1].translate(str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789"))) if m else 0)(re.findall(r"[\d٠-٩]+", x["t"]))
    base = lambda x: re.sub(r"[\d٠-٩()\s\-–]+", " ", fold(x["t"])).strip()[:9]
    for k in out:   # حلقات السلسلة بترتيبها، والسلاسل بترتيب ظهورها
        first = {}; [first.setdefault(base(x), i) for i, x in enumerate(out[k])]
        out[k].sort(key=lambda x: (first[base(x)], num(x)))
    out["t2"].sort(key=lambda x: 0 if fold(x["t"]).startswith("الامين") else 1)   # سلسلة «الأمين» للشيخ مصطفى دياب أولًا: قصة واحدة في حلقات أسبوعية
    return out


def concepts():
    """المنتقى بيد، ثم ما يُرفع من كتب الشيخين بعد ذلك: عناوين فهرسه الرئيسة."""
    cat = rd("data/catalog.json"); B = {b["id"]: b for b in cat["books"]}; W = {a["id"]: a.get("name") or "" for a in cat["authors"]}
    man = {x[0] for x in CONCEPTS} | {SUN}; L = {k: [] for k in ("t1", "t2", "t3", "t4", "p")}
    for b, th, ks, P in CONCEPTS:
        x = B.get(b)
        if not x or x.get("hidden"): continue
        for p, t in P.items():
            for k in ks: L[k].append({"b": b, "p": p, "t": t, "th": th, "bt": x["title"], "w": W.get(x["authorId"], "")})
    for x in cat["books"]:
        if x.get("authorId") not in SHEIKHS or x.get("hidden") or x["id"] in man or re.search(r"الأساس|البنيان|البداية", x["title"]): continue
        ks = [t[5:] for t in x.get("tags") or [] if re.match(r"tala:t[1-4]$", t)] or (["p"] if re.search(r"ابنا|اولاد|طفل|اطفال|مرب|بيوت|بيت", fold(x["title"])) else ["t3", "t4"])
        toc = [t for t in (rd("data/books/%s.json" % x["id"], {}) or {}).get("toc") or [] if t.get("l") in (None, 1) and 6 <= len(plain(t.get("t"))) <= 60 and not re.search(r"مقدم|فهرس|مراجع|خاتم|تقديم|تمهيد|^\W|@@|CHECK", plain(t["t"])) and not (ks != ["p"] and BAD.search(fold(t["t"])))]
        for t in toc or [{"p": 1, "t": x["title"]}]:
            for k in ks: L[k].append({"b": x["id"], "p": t["p"], "t": re.sub(r"\s+", " ", t["t"]).strip(), "th": "tarbiya", "bt": x["title"], "w": W.get(x["authorId"], ""), "new": 1})
    return L


key = lambda x: ("a:" + x["a"]) if "a" in x else "%s:%s" % (x["b"], x["p"])
slim = lambda x: {k: v for k, v in x.items() if k in ("a", "b", "p", "t", "w", "m", "bt", "th")} if x else None


def build(old=None, now=None):
    now = now or week(); old = old or {}
    U = {k: v for k, v in (old.get("used") or {}).items() if v <= now}   # ما بعد الأسبوع الجاري مؤقت فيُعاد
    qy = rd("data/tala-qiyam.json"); ok = (rd("data/tala-qiyam-ok.json") or {}).get("ok") or {}
    V = [v for v in qy["values"] if ok.get("v:" + v["id"]) == 1]
    ST = {s["id"]: s for s in rd("data/tala-qasas.json")["items"]}; OD = [o for o in rd("data/tala-outdoor.json")["items"] if o["c"] != "camp"]
    A, C = articles(), concepts()

    def lru(L, ns, w, rank=lambda x: 0, gap=0):
        """الأقدم عرضًا أولًا (وما لم يُعرض قط قبل الجميع)، ثم الأنسب."""
        if not L: return None
        u = lambda x: U.get(ns + key_(x), -1)
        x = min(L, key=lambda x: (rank(x) if w - u(x) > gap or u(x) < 0 else 9, u(x)))
        U[ns + key_(x)] = w; return x
    key_ = lambda x: x if isinstance(x, str) else x.get("id") or key(x)

    weeks = {k: v for k, v in (old.get("weeks") or {}).items() if now - 1 <= int(k) <= now}
    for w in range(now, now + AHEAD + 1):
        if str(w) in weeks: continue
        v = V[w % len(V)] if V else None; W = {"v": v and v["id"]}
        for k in ("t1", "t2", "t3", "t4"):
            R = {"s": {}}
            for g in "bg":
                cats = ("anb", "sah", "tab") if g == "b" else ("anb", "sahb", "tabt")
                R["s"][g] = lru([i for i, s in ST.items() if s["c"] in cats], "s:%s%s:" % (k, g), w, lambda i: 0 if v and i == v["story"][g] else 1, 24)
            R["o"] = lru([o["id"] for o in OD if o["k"] == k], "o:", w, lambda i: 0 if v and i == (v.get("od") or {}).get(k) else 1, 7)
            if k != "t1": R["r"] = slim(lru(A[k], "r%s:" % k, w, lambda x: 0 if k == "t2" else (0 if v and v["id"] in x["val"] else 4) + (0 if x["sh"] else 2) + (0 if x["tp"] in (("st7",) if k == "t3" else ("at9", "at5")) else 1), 60))
            if C[k]:
                th = ("aqida", "tazkiya", "tarbiya", "fiqh")[w % 4]
                R["c"] = slim(lru(C[k], "c%s:" % k, w, lambda x: 0 if x.get("new") else 1 if x["th"] == th else 2, 60))
            if k in ("t3", "t4"):
                q = lru([str(p) for p in HISAB], "q%s:" % k, w); R["q"] = {"b": SUN, "p": int(q), "t": HISAB[int(q)]}
                if int(q) in MOSQUE: g_ = lru([str(p) for p in HISAB if p not in MOSQUE], "q%s:" % k, w); R["q"]["g"] = {"b": SUN, "p": int(g_), "t": HISAB[int(g_)]}
            W[k] = R
        W["p"] = slim(lru(C["p"] + A["p"], "p:", w, lambda x: 0 if x.get("new") or "محمود عمار" in x["w"] else 1, 60))
        weeks[str(w)] = W
    return {"v": 1, "at": time.strftime("%Y-%m-%d"), "note": "tools/tala-week.py — خطة أسبوع الطلائع، بلا نموذج. لا يُعدَّل بيد: ما لا يناسب يُخفى من «الإدارة ← الطلائع» (planHide).",
            "n": {"r": {k: len(A[k]) for k in A}, "c": {k: len(C[k]) for k in C}}, "weeks": weeks, "used": U}


def check(d):
    """سلامة المواضع: كل عنوان منتقى موجود في صفحته أو فهرسها، وكل أسبوع مكتمل."""
    bad, warn, books = [], [], {}   # warn: لا يوقف طلبات الدمج (نص كتاب صُحّح آليًّا، أو تأخر التجديد)؛ والواجهة تعمل معه
    bk = lambda b: books.setdefault(b, rd("data/books/%s.json" % b, {}))
    for b, P in [(x[0], x[3]) for x in CONCEPTS] + [(SUN, HISAB)]:
        D = bk(b)
        for p, t in P.items():
            z = fold(" ".join(str(D["pages"][i]) for i in range(max(0, p - 1), min(len(D["pages"]), p + 1))) + " " + " ".join(x["t"] for x in D.get("toc") or [] if x.get("p") == p))
            ws = [re.sub(r"^(?:وال|بال|ال|و)", "", x) for x in fold(t).split() if len(x) > 3 and "ﷺ" not in x]
            if sum(x.strip("؟:،") in z for x in ws) < max(1, round(len(ws) * .6)): warn.append("%s:%s لا يطابق «%s»" % (b, p, t))
    now = week()
    if str(now) not in d["weeks"] and max(map(int, d["weeks"])) < now - 8: warn.append("الخطة متأخرة أكثر من ثمانية أسابيع: شغّل tala-week.yml")
    for w, W in d["weeks"].items():
        for k in ("t1", "t2", "t3", "t4"):
            miss = [f for f in ("s", "o") + (("r",) if k != "t1" else ()) + (("c", "q") if k in ("t3", "t4") else ()) if not W[k].get(f)]
            if miss: bad.append("أسبوع %s مرحلة %s بلا: %s" % (w, k, "، ".join(miss)))
    H = rd("data/tala-home.json")["lessons"]
    for k in ("t1", "t2", "t3"):
        if len(H[k]) < 60: bad.append("دروس %s قليلة: %d" % (k, len(H[k])))
        for x in H[k]:
            if not x.get("c") or x["e"] < x["p"] or re.match(r"(رتب|ظلل|اختر|أكمل|مع معلمك|هات|المناقشة)(?:\s|$)", plain(x["l"])): bad.append("درس معيب: %s" % x)
    return bad, warn


if __name__ == "__main__":
    f = "data/tala-week.json"
    if "--check" in sys.argv:
        b, wn = check(rd(f)); print("\n".join(["! " + x for x in wn] + ["✗ " + x for x in b]) or "✓ خطة أسبوع الطلائع سليمة"); sys.exit(bool(b))
    d = build(rd(f, {}))
    with open(os.path.join(ROOT, f), "w", encoding="utf-8") as h: json.dump(d, h, ensure_ascii=False, separators=(",", ":")); h.write("\n")
    print("الأسابيع:", " ".join(d["weeks"]), "| المقالات:", d["n"]["r"], "| المفاهيم:", d["n"]["c"])
