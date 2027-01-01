#!/usr/bin/env python3
"""«شرح صحيح مسلم: تعليقات الشيخ ياسر برهامي على المنهاج للنووي»: نسخة واحدة على ترتيب مجلدات التفريغ وصفحاته (طلب المدير ٣٠ ديسمبر).

كل صفحة من ثلاث طبقات: حديث مسلم بإسناده من نسخة المكتبة («%% »)، وشرح النووي كاملًا من نسخة المكتبة (nawawimuslim)، وتعليق الشيخ حاشيةً
برقمها في موضعه من التفريغ. وكل كلمة من المتنين تُسند إلى فقرة واحدة من التفريغ، فلا يسقط ما اختصره المفرغون ولا يتكرر.
    python3 tools/burhami_sharh.py zakat           # يبني ويكتب vols/<id>.json وسجله في الفهرس ويطبع تقرير الفحص (يفشل إن اختلت بوابة)
    python3 tools/burhami_sharh.py zakat --check   # فحص بلا كتابة
docs/burhami-sharh.md
"""
import fcntl, json, os, re, sys
from bisect import bisect_right
from collections import Counter, defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import burhami_pdf as BP  # noqa: E402
from burhami_align import align, norm  # noqa: E402

# المجلد: ملف التفريغ، وحدوده في نسختي المكتبة: بداية القسم ونهايته بأول سطر عنوان (المجلد، النص بعد التطبيع) أو برقم الصفحة
BOOKS = {
    "iman": {"id": "burhamimuslim-v01", "scan": "p1f08a935", "src": "iman_src", "front": 13, "fronthead": "ترجمة الإمام النووي من طبقات الشافعية", "vol": 1,
        # عناوين قطعها صف نسخة المكتبة: أولها، وآخر عبارة منها
        "heads": [("باب السؤال عن أركان", "أركان الإسلام"), ("باب بيان أركان الإسلام ودعائمه", "ودعائمه العظام"), ("باب الدعاء إلى الشهادتين", "وشرائع الإسلام"),
                  ("باب الدليل على صحة إسلام", "شيء من الوسائل)"), ("باب الدليل على أن من رضي بالله", "المعاصي الكبائر)")], "name": "كتاب الإيمان",
        "nw": [(1, "كتاب الايمان"), (3, "كتاب الطهارة")], "ms": ["كتاب الايمان", "كتاب الطهارة"]},
    "tahara": {"id": "burhamimuslim-v02", "scan": "p69369cf8", "pdf": "كتاب الطهارة وكتاب الحيض", "vol": 2, "name": "كتاب الطهارة وكتاب الحيض",
        "nw": [(3, "كتاب الطهارة"), (4, "كتاب الصلاة")], "ms": ["كتاب الطهارة", "كتاب الصلاة"]},
    "salat": {"ref": [(93, 3, "التسبيح وتكبيرات"), (235, 2, "التخلف عنها")], "id": "burhamimuslim-v03", "scan": "pff8b77a2", "pdf": "كتاب الصلاة", "vol": 3, "name": "كتاب الصلاة",
        "nw": [(4, "كتاب الصلاة"), (5, "كتاب المساجد")], "ms": ["كتاب الصلاة", "كتاب المساجد"]},
    "masajid": {"ref": [(210, 5, "مصير ظل كل شيء")], "id": "burhamimuslim-v04", "scan": "p74e3b604", "pdf": "كتاب المساجد", "vol": 4, "name": "كتاب المساجد",
        "nw": [(5, "كتاب المساجد"), (5, "كتاب صلاة المسافرين")], "ms": ["كتاب المساجد", "باب صلاة المسافرين وقصرها"]},
    "musafirin": {"id": "burhamimuslim-v05", "scan": "p7d7be28c", "pdf": "كتاب صلاة المسافرين", "vol": 5, "name": "كتاب صلاة المسافرين",
        "nw": [(5, "كتاب صلاة المسافرين"), (6, "كتاب الجمعة")], "ms": ["باب صلاة المسافرين وقصرها", "كتاب الجمعة"]},
    "juma": {"id": "burhamimuslim-v06", "scan": "p8eb73902", "pdf": "كتاب صلاة الجمعة وإلى آخر", "vol": 6, "name": "كتاب الجمعة إلى كتاب الجنائز",
        "nw": [(6, "كتاب الجمعة"), (7, "كتاب الزكاة")], "ms": ["كتاب الجمعة", "كتاب الزكاة"]},
    "siyam": {"id": "burhamimuslim-v08", "scan": "p79fed76f", "pdf": "كتاب الصيام والاعتكاف", "vol": 8, "name": "كتاب الصيام والاعتكاف",
        "nw": [(7, 184), (8, "كتاب الحج")], "ms": ["كتاب الصيام", "كتاب الحج"]},
    "hajj": {"id": "burhamimuslim-v09", "scan": "p62abd85b", "pdf": "كتاب الحج", "vol": 9, "name": "كتاب الحج",
        "nw": [(8, "كتاب الحج"), (9, "كتاب النكاح")], "ms": ["كتاب الحج", "كتاب النكاح"]},
    "nikah": {"aside": ["*************************** لم أجد تفريغاً من هذا المقطع****"], "ref": [(450, 1, "في أول هذا الباب")], "id": "burhamimuslim-v10", "scan": "pc7ccd2a5", "pdf": "كتاب النكاح إلى كتاب العتق", "vol": 10, "name": "كتاب النكاح إلى كتاب العتق",
        "nw": [(9, "كتاب النكاح"), (10, "كتاب البيوع")], "ms": ["كتاب النكاح", "كتاب البيوع"]},
    "buyu": {"id": "burhamimuslim-v11", "scan": "p54be7fca", "pdf": "كتاب البيوع", "vol": 11, "name": "كتاب البيوع",
        "nw": [(10, "كتاب البيوع"), (10, "كتاب المساقاة")], "ms": ["كتاب البيوع", "باب المساقاة والمعاملة"]},
    "musaqa": {"id": "burhamimuslim-v12", "scan": "p0c50b1a6", "pdf": "كتاب المساقاة", "vol": 12, "name": "كتاب المساقاة",
        "nw": [(10, "كتاب المساقاة"), (11, "كتاب الفرائض")], "ms": ["باب المساقاة والمعاملة", "كتاب الفرائض"]},
    "faraid": {"aside": ["[البائس: شديد الفقر [أو الحزين]؛ أشفيت: قاربت وأشرفت؛ العالة: الفقراء؛ يتكففون: يمدون أكفهم يسألون الناس]"], "id": "burhamimuslim-v13", "scan": "p770dc172", "pdf": "الفرائض والهبات والوصية", "vol": 13, "name": "كتاب الفرائض والهبات والوصية",
        "nw": [(11, "كتاب الفرائض"), (11, 93)], "ms": ["كتاب الفرائض", "كتاب النذر"]},
    "nudhur": {"id": "burhamimuslim-v14", "scan": "p24b0c45f", "pdf": "كتاب النذور والأيمان", "vol": 14, "name": "كتاب النذور والأيمان",
        "nw": [(11, 93), (11, "كتاب القسامة")], "ms": ["كتاب النذر", "كتاب القسامة"]},
    "qasama": {"id": "burhamimuslim-v15", "scan": "pa6ecf74a", "pdf": "كتاب القسامة", "vol": 15, "name": "كتاب القسامة",
        "nw": [(11, "كتاب القسامة"), (11, "كتاب الحدود")], "ms": ["كتاب القسامة", "كتاب الحدود"]},
    "hudud": {"id": "burhamimuslim-v16", "scan": "pf4545de7", "pdf": "كتاب الحدود", "vol": 16, "name": "كتاب الحدود",
        "nw": [(11, "كتاب الحدود"), (12, "كتاب الأقضية")], "ms": ["كتاب الحدود", "كتاب الأقضية"]},
    "aqdiya": {"id": "burhamimuslim-v17", "scan": "pc565e3ed", "pdf": "كتاب الأقضية واللقطة", "vol": 17, "name": "كتاب الأقضية واللقطة",
        "nw": [(12, "كتاب الأقضية"), (12, "كتاب الجهاد")], "ms": ["كتاب الأقضية", "كتاب الجهاد"]},
    "jihad": {"ref": [(72, 1, "أو منصوبا أو")], "id": "burhamimuslim-v18", "scan": "pd7c20261", "pdf": "كتاب الجهاد والسير", "vol": 18, "name": "كتاب الجهاد والسير",
        "nw": [(12, "كتاب الجهاد"), (12, "كتاب الإمارة")], "ms": ["كتاب الجهاد", "كتاب الإمارة"]},
    "imara": {"id": "burhamimuslim-v19", "scan": "p2ed81f54", "pdf": "كتاب الإمارة", "vol": 19, "name": "كتاب الإمارة",
        "nw": [(12, "كتاب الإمارة"), (13, "كتاب الصيد")], "ms": ["كتاب الإمارة", "كتاب الصيد"]},
    "sayd": {"id": "burhamimuslim-v20", "scan": "pbfb165a7", "pdf": "كتاب الصيد والذبائح والأضحى", "vol": 20, "name": "كتاب الصيد والذبائح والأضاحي",
        "nw": [(13, "كتاب الصيد"), (13, "كتاب الأشربة")], "ms": ["كتاب الصيد", "كتاب الأشربة"]},
    "ashriba": {"id": "burhamimuslim-v21", "scan": "pc8f08516", "pdf": "كتاب الأشربة واللباس والزينة", "vol": 21, "name": "كتاب الأشربة واللباس والزينة",
        "nw": [(13, "كتاب الأشربة"), (14, "كتاب الآداب")], "ms": ["كتاب الأشربة", "كتاب الآداب"]},
    "adab": {"id": "burhamimuslim-v22", "scan": "pc535b970", "pdf": "كتاب الآداب إلى الرؤيا", "vol": 22, "name": "كتاب الآداب إلى الرؤيا",
        "nw": [(14, "كتاب الآداب"), (15, "كتاب الفضائل")], "ms": ["كتاب الآداب", "كتاب الفضائل"]},
    "fadail": {"id": "burhamimuslim-v23", "scan": "p1c08fdc1", "pdf": "كتاب الفضائل وفضائل الصحابة", "vol": 23, "name": "كتاب الفضائل وفضائل الصحابة",
        "nw": [(15, "كتاب الفضائل"), (16, "كتاب البر")], "ms": ["كتاب الفضائل", "كتاب البر"]},
    "birr": {"id": "burhamimuslim-v24", "scan": "p32862651", "pdf": "كتاب البر والذكر والدعاء إلى التوبة", "vol": 24, "name": "كتاب البر والصلة إلى كتاب التوبة",
        "nw": [(16, "كتاب البر"), (17, "كتاب صفات")], "ms": ["كتاب البر", "كتاب صفات"]},
    "munafiqin": {"aside": ['274|وَيُحْصَرُ نَبِىُّ اللَّهُ عِيسَى وَأَصْحَابُهُ حَتَّى يَكُونَ رَأْسُ الثَّوْرِ لأَحَدِهِمْ خَيْرًا مِنْ مِائَةِ دِينَارٍ لأَحَدِكُمُ الْيَوْمَ'], "id": "burhamimuslim-v25", "scan": "p31149803", "pdf": "كتاب صفات المنافقين إلى كتاب التفسير", "vol": 25, "name": "كتاب صفات المنافقين إلى كتاب التفسير",
        "nw": [(17, "كتاب صفات"), (18, "~")], "ms": ["كتاب صفات", "~"]},
    "zakat": {"id": "burhamimuslim-v07", "scan": "p015f44bc", "pdf": "كتاب الزكاة", "vol": 7, "name": "كتاب الزكاة",
              "nw": [(7, "كتاب الزكاه"), (7, 184)], "ms": ["كتاب الزكاه", "كتاب الصيام"],
              # باب إرضاء الساعي [٩٨٩] آخر الكتاب ساقط من نسخة المكتبة المفتوحة، فنصه من التفريغ
              "keep": [289, 290], "aside": ["(ما الفرق بينهم؟)", "فهذه التي أتت في غير مكانها،"],
              # أخطاء طباعة ظاهرة في نسخة المكتبة (وصل وفصل وتكرار)
              "fix": ["الإنفاق معنى في وجوه>الإنفاق في وجوه", "لو فسق لا نعزل>لو فسق لانعزل", "بالخياران شاء>بالخيار إن شاء", "أبي ذران>أبي ذر إن",
                      "أكثركما قال>أكثر كما قال", "وقله صلى>وقوله صلى", "لاهلاك>لا هلاك", "بفتح الواو وبكسرة>بفتح الواو وبكسره", "واناثا>وإناثا"],
              # روجعت مواضع الاختلاف كلها: الأصل لفظ نسخة المكتبة، وهذه أخطاء طباعة فيها صوابها في التفريغ
              "take": "لكن>لكم يقطع>تقطع طراق>إطراق وورى>وروي ومعتد>ومتعد تخبر>تخبره الهوجر>الهواجر عابد>عائذ يمانهم>إيمانهم وألجأونى>وألجئوني وسائل>وسائر مولى>مول فالبراء>فبالراء"},
}
AR = str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩")
HEAD = ("AGA ", "Traditional", "ALAWI", "Al Moharib", "DecoType Naskh Sw", "AL-Qair", "Al-Mujahed")
EDGE_L = "([{«\"'"
EDGE_R = "،؛:.؟!»)]}\"'"


OK_HEAD = ("باب", "كتاب", "فصل")


def load(p): return json.load(open(os.path.join(ROOT, p), encoding="utf-8"))


def sect(lines, a, b):
    """أسطر القسم بين عنوانين."""
    key = lambda l: " ".join(norm(l["t"]))
    hit = lambda l, x: l["at"][-1] == x and l["at"][0] == v if isinstance(x, int) else l["h"] and key(l).startswith(" ".join(norm(x)) or "~")
    v = lines[0]["at"][0]; i = next(k for k, l in enumerate(lines) if hit(l, a))
    v = lines[-1]["at"][0]; j = len(lines) if b == "~" else next(k for k in range(i + 1, len(lines)) if hit(lines[k], b))
    return lines[i:j]


def nawawi(cfg):
    (v0, a), (v1, b) = cfg["nw"]; L = []
    for v in range(v0, v1 + 1):
        for i, pg in enumerate(load("vols/nawawimuslim-v%02d.json" % v)["pages"]):
            inh = False
            for l in re.split(r"\n_{4,}", pg)[0].split("\n"):
                l = re.sub(r"(?<!\S)ص(?!\S)", "ﷺ", l.strip())
                if not l or l == "#": continue
                h = l.startswith("#") and (norm(l) or [""])[0] in OK_HEAD or l in ("كتاب المساقاة والمزارعة",)
                # عنوان انكسر على سطرين أو ثلاثة: تتمته قصيرة وتنتهي بقوس
                cont = inh and not h and not l.startswith("[") and (l.startswith("(") and l.endswith(")") or len(l) < 90 and l.endswith(")"))
                x = re.match(r"# *\(?(كتاب \S+) ((?:ه[يو] في اللغة|\S+ بفتح) .*)", l)
                if x:  # عنوان الكتاب اتصل به أول الشرح
                    L += [{"t": x[1], "h": True, "at": (v, i + 1)}, {"t": x[2], "h": False, "at": (v, i + 1), "j": 1}]; inh = False; continue
                if L and L[-1].pop("j", 0): L[-1]["t"] += " " + l; continue
                L.append({"t": re.sub(r"^#+ *", "", l), "h": h or cont, "at": (v, i + 1)}); inh = h or cont
    L = sect(L, a, b)
    for x in cfg.get("fix", []):
        a, b = x.split(">"); n = 0
        for l in L:
            if a in l["t"]: n += 1; l["t"] = l["t"].replace(a, b)
        if not n: print("تنبيه: لم يوجد في النسخة:", a)
    return L


def unhead(lines, paras, mh):
    """عنوان الباب في نسخة المكتبة اتصل به أول الشرح (باب كذا قوله…): يُقطع حيث يبدأ كلام النووي في صلب التفريغ."""
    G = defaultdict(set)
    for p in paras:
        if p["f"].startswith(HEAD): continue
        w = [x for t in p["w"] for x in norm(t)]
        if (w or [""])[0] in OK_HEAD and len(w) < 30: continue
        for i in range(len(w)):
            for n in (3, 4): G[n].add(tuple(w[i:i + n]))
    out = []; i = 0
    while i < len(lines):
        if not lines[i]["h"]: out.append(lines[i]); i += 1; continue
        j = i
        while j < len(lines) and lines[j]["h"] and (j == i or norm(lines[j]["t"])[:1] not in (["باب"], ["كتاب"], ["فصل"])): j += 1
        T = [(t, l["at"]) for l in lines[i:j] for t in l["t"].split()]; W = [(w, k) for k, (t, _) in enumerate(T) for w in norm(t)]
        nx = [w for l in lines[j:j + 1] if not l["h"] for w in norm(l["t"])[:3]]; ws = [w for w, _ in W] + nx; c = None
        whole = {w for w, _ in W}
        for q in range(2, len(W) - 2 if not any(len(whole & x) >= 0.85 * len(whole) for x in mh) else 0):
            m = len(ws) - q
            # من هنا إلى آخر السطر كله في صلب التفريغ
            if m >= 3 and all(tuple(ws[x:x + 3]) in G[3] for x in range(q, len(ws) - 2)) and (m < 4 or tuple(ws[q:q + 4]) in G[4]): c = W[q][1]; break
        if c is None or not W: out += lines[i:j]
        else:
            out.append({"t": " ".join(t for t, _ in T[:c]), "h": True, "at": T[0][1]})
            out.append({"t": " ".join(t for t, _ in T[c:]), "h": False, "at": T[c][1], "cut": 1})
        i = j
    return out


def rehead(L, heads):
    """عنوان قطعه صف النسخة يُرد إليه تمامه، ويُرد إلى الشرح ما ليس منه."""
    for a, z in heads:
        a = norm(a); H = [i for i, l in enumerate(L) if l["h"] and (norm(l["t"]) + [w for x in L[i + 1:i + 4] for w in norm(x["t"])])[:len(a)] == a]
        if len(H) != 1: sys.exit("عنوان heads وُجد %d مرة: %s" % (len(H), a))
        i = H[0]; j = i; t = L[i]["t"]
        while z not in t: j += 1; t += " " + L[j]["t"]
        k = t.index(z) + len(z); h, r = t[:k], t[k:].strip(); m = re.search(r"\[\d+\]", h)
        if m: h = h.replace(m[0], ""); r = (m[0] + " " + r).strip()
        L[i:j + 1] = [{"t": re.sub(r"[()]| +(?= )", "", h).strip(), "h": True, "at": L[i]["at"]}] + ([{"t": r, "h": False, "at": L[j]["at"]}] if r else [])
    return L


def muslim(cfg):
    L = []
    for i, pg in enumerate(load("data/books/muslim.json")["pages"]):
        for l in re.split(r"(?:^|\n)_{4,}", pg)[0].split("\n"):  # ما بعده خاتمة الناشر لا من مسلم
            l = l.strip()
            m = re.match(r"⦗[٠-٩]+⦘ *", l)  # رقم صفحة المطبوع انقطع عنده السطر
            if m and L and not L[-1]["h"]: L[-1]["t"] += " " + l[m.end():]; continue
            l = re.sub(r"⦗[٠-٩]+⦘ *", "", l)
            if L and not L[-1]["h"] and re.match(r"[،؛.]", l): L[-1]["t"] += l; continue
            # عنوان انكسر على سطرين: «باب كذا،» ثم تتمته
            if l and L and L[-1]["h"] and L[-1]["t"].rstrip()[-1:] == "،" and not re.match(r"#|[٠-٩]+ - |\(?ح?دثن|و?حدثن", BP.MK.sub("", l)): L[-1]["t"] += " " + l; continue
            if re.fullmatch(r"[٠-٩]+ -|\(\^?[٠-٩]+\)\.?", l): continue  # رقم أو علامة حاشية انفردت بسطر
            if l: L.append({"t": re.sub(r"^#+ *", "", l), "h": l.startswith("#"), "at": (i + 1,)})
    return sect(L, *cfg["ms"])


class Side:
    """أحد المتنين: وحداته المفصولة بمسافات، وكلماته المطبَّعة."""
    def __init__(s, lines):
        s.lines = lines; s.tok = []; s.w = []; s.wt = []; s.line = []
        for li, l in enumerate(lines):
            if l["h"]: continue
            for t in l["t"].split():
                for w in norm(t): s.w.append(w); s.wt.append(len(s.tok))
                s.tok.append(t); s.line.append(li)
        s.own = [None] * len(s.tok)
        s.src = [None] * len(s.tok)  # (الفقرة، كلمة التفريغ) المقابلة


def glue(p):
    """القوس أو الواو المنفردة في التفريغ تُضم إلى كلمتها."""
    W, M, pre, q = [], {}, "", 0
    for i, x in enumerate(p["w"]):
        b = BP.MK.sub("", x)
        if b[:1] == '"' and not norm(b): q += 1; op = q % 2
        else: op = b in ("{", "[", "(", "«", "و", "و(")
        if op: pre += x; M[i] = len(W); continue
        if not pre and W and re.fullmatch(r'["}\])»،؛:.؟!]+', b): W[-1] += x; M[i] = len(W) - 1; continue
        W.append(pre + x); pre = ""; M[i] = len(W) - 1
    if pre: W.append(pre)
    p["w"] = W; R = defaultdict(list)
    for i, L in sorted(p["r"].items()): R[min(M.get(i, -1), len(W) - 1)] += L
    p["r"] = dict(R)


GH = re.compile(r"\[[^\[\]]*[ء-ي\u064b-\u0652][^\[\]]*:(?!\s*[\d٠-٩])[^\[\]]*\]\.?")  # «[السانية: الناقة…]»، لا «[البقرة: ٤٣]»


GP = re.compile(r"\([^()]*[ء-ي\u064b-\u0652][^()]*:(?!\s*[\d٠-٩])[^()]*\)\.?")  # «(خب: عدا عدوا)» بعد الحديث، إن لم يكن من لفظ مسلم


def aside(p, extra=(), ms="", op=None):
    """ما في صلب التفريغ وليس من مسلم ولا النووي (قرار المدير ٣٠ ديسمبر): يُنزع من الفقرة إلى الحاشية بلا نسبة إلى الشيخ.
    معاني الغريب بين معقوفين بعد الحديث، والعبارات المراجَعة باليد (extra)."""
    W = p["w"]; pos = []; k = 0
    for w in W: pos.append(k); k += len(w) + 1
    s = " ".join(W); gl = lambda x: "معاني الغريب: " + x.rstrip(".").strip("[]() "); cut = []
    if not p["f"].startswith("AAA"):
        cut = [(m.start(), m.end(), gl(m[0])) for m in GH.finditer(s)] + [(m.start(), m.end(), gl(m[0])) for m in GP.finditer(s) if " ".join(norm(m[0])) not in ms]
        # المعاني المنكسرة على فقرتين أو صفحتين
        if op and op[0]:
            z = s.find("]"); z = len(s) if z < 0 or "[" in s[:z] else z + 1
            if z < len(s) or len(s) < 700: cut.append((0, z, gl(s[:z])))
            op[0] = z == len(s) and s[-1:] != "]" and s[-2:] != "]."
        a = s.rfind("[")
        if op is not None and a >= 0 and "]" not in s[a:] and re.match(r"\[[^:]{2,25}:", s[a:]): cut.append((a, len(s), gl(s[a:]))); op[0] = True
    for x in extra:
        i = s.find(x)
        if i >= 0: cut.append((i, i + len(x), gl(x) if x[0] == "[" and ":" in x[:25] else "عبارة في أصل التفريغ" + (" بعد «%s»" % " ".join(s[:i].split()[-5:]) if s[:i].strip() else "") + ": " + x.strip("()*،؛ ")))
    for a, z, t in sorted(cut, reverse=True):
        q = [i for i in range(len(W)) if pos[i] < z and pos[i] + len(W[i]) > a]; i0, i1 = q[0], q[-1]
        rest = [x for x in (W[i0][:max(0, a - pos[i0])], W[i1][z - pos[i1]:]) if x]  # ما اتصل بالقوس من كلام الحديث يبقى
        if len(rest) == 2 and not norm(rest[1]): rest = ["".join(rest)]
        new = W[:i0] + rest + W[i1 + 1:]; R = defaultdict(list); d = len(rest) - (i1 + 1 - i0)
        for i, L in sorted(p["r"].items()): R[i if i < i0 else max(0, i0 + len(rest) - 1) if i <= i1 else i + d] += L
        W[:] = new; p["r"] = dict(R)
    return [t for _, _, t in sorted(cut)]


def split_joined(lines, bi):
    """كلمتان اتصلتا في نسخة المكتبة (ولابد، لاتجب، عبدود) تُفصلان إذا وردتا مفصولتين في التفريغ."""
    def f(t):
        m = re.fullmatch(r"([(\[]*[وف]?(?:لا|ما|يا|أبو|عبد|أو|او))([ء-ي]{2,}[^ء-ي]*)", t)
        if not m: return t
        a, b = norm(m[1]), norm(m[2])
        return m[1] + " " + m[2] if a and b and ((a[0], b[0]) in bi or a[0] in ("لا", "ولا", "فلا") and b[0] in bi["w"]) and norm(t)[0] not in bi["w"] else t
    for l in lines: l["t"] = " ".join(f(t) for t in l["t"].split())
    return lines


def cluster(js, gap=60):
    """أكبر كتلة متقاربة من مواضع المطابقة، وكل كتلة أخرى لا تقل عن ثماني كلمات."""
    js = sorted(js); G = [[js[0]]]
    for j in js[1:]:
        if j - G[-1][-1] <= gap: G[-1].append(j)
        else: G.append([j])
    m = max(map(len, G)); return {j for g in G if len(g) == m or len(g) >= 8 for j in g}


def match(paras, side, idx):
    """{(الفقرة، الكلمة الفرعية): موضع} لفقرات idx، في جولتين: بترتيب الكتاب، ثم ما نُقل من موضعه."""
    A = [(p, wi, w) for p in idx for wi, t in enumerate(paras[p]["w"]) for w in norm(t)]
    m = align([a[2] for a in A], side.w)
    for _ in range(3):
        by = defaultdict(list)
        for i, j in m.items(): by[A[i][0]].append(j)
        ok = {p: cluster(v) for p, v in by.items()}
        m = {i: j for i, j in m.items() if j in ok[A[i][0]]}
        used = set(m.values()); ua = [i for i in range(len(A)) if i not in m]; ub = [j for j in range(len(side.w)) if j not in used]
        m2 = align([A[i][2] for i in ua], [side.w[j] for j in ub])
        # الجديد يُقبل متصلًا: ثلاث كلمات فأكثر، أو مجاورًا لما ثبت
        new = {ua[a]: ub[b] for a, b in m2.items()}; add = {}
        run = []
        for i in sorted(new) + [None]:
            if run and (i is None or i != run[-1] + 1 or new[i] != new[run[-1]] + 1):
                a, z = run[0], run[-1]
                if len(run) >= 3 or m.get(a - 1) == new[a] - 1 or m.get(z + 1) == new[z] + 1: add.update({k: new[k] for k in run})
                run = []
            if i is not None: run.append(i)
        if not add: break
        m.update(add)
    # ما اختلف لفظه بين النسختين كلمةً بكلمة بين متطابقين
    ks = sorted(m)
    for a, z in zip(ks, ks[1:]):
        n = z - a - 1
        if 0 < n <= 3 and m[z] - m[a] - 1 == n and A[a][0] == A[z][0]:
            for q in range(1, n + 1): m[a + q] = m[a] + q
    return A, m


NEXT = re.compile(r"و?قول[هي]م?ا?$|وفيه$|والثاني$|والحجى$|والمراد$")  # ما يفتتح به الكلام: يلحق بالفقرة التالية لا بآخر السابقة


def give(side, A, m, paras):
    for i, j in m.items():
        t = side.wt[j]
        if side.own[t] is None: side.own[t] = A[i][0]; side.src[t] = (A[i][0], A[i][1])
    n = len(side.tok); nxt = [None] * n; k = None
    for t in range(n - 1, -1, -1):
        if side.src[t]: k = side.own[t]
        nxt[t] = k
    prev = None; pl = None; up = False
    for t in range(n):
        if side.src[t]: prev = side.own[t]; pl = side.line[t]; continue
        # بقية السطر لصاحبها، والسطر الجديد لما بعده
        if side.src[t - 1] if t else True:
            up = nxt[t] not in (None, prev) and bool(NEXT.match(side.tok[t]))
            if not up and prev is not None and nxt[t] not in (None, prev):  # انتهت الفقرة بآخر كلماتها، والساقط كلمات قليلة موصولة بأول التالية
                e = t
                while not side.src[e]: e += 1
                W = paras[prev]["w"]; up = e - t <= 3 and side.src[t - 1][1] >= len(W) - 1 and W[-1][-1:] in ".)؟:" and side.tok[e - 1][-1:] not in ".)؟:" and side.src[e][1] <= 2
        side.own[t] = prev if prev is not None and not up and (side.line[t] == pl or nxt[t] is None) else nxt[t]
        if side.own[t] is None: side.own[t] = prev


def core(t):
    a = 0
    while a < len(t) and t[a] in EDGE_L: a += 1
    z = len(t)
    while z > a and t[z - 1] in EDGE_R: z -= 1
    return t[:a], t[a:z], t[z:]


def bal(s):
    """أقواس فقرة التفريغ والنسخة قد لا تتوازن بعد الجمع: يُحذف القوس اليتيم وحده."""
    bad = set()
    for o, z in ("()", "{}", "[]", "«»"):
        st = []
        for i, c in enumerate(s):
            if c == o: st.append(i)
            elif c == z:
                if st: st.pop()
                else: bad.add(i)
        bad |= set(st)
    return "".join(c for i, c in enumerate(s) if i not in bad)


def emit(p, paras, side, toks, notes_at, hadith, st, ins=(), end=True):
    """نص الفقرة: [أسطر]؛ والرقم \x01k\x01 بعد كلمته."""
    W = paras[p]["w"]; refs = sorted(paras[p]["r"].items()); out = []; ri = 0; pend = []
    src_of = [side.src[t][1] if side.src[t] and side.src[t][0] == p else None for t in toks]
    cnt = Counter(x for x in src_of if x is not None)
    cur = None; seen = set(); cov = set()

    def flush(limit):
        nonlocal ri
        while ri < len(refs) and refs[ri][0] < limit:
            for x in notes_at[(p, refs[ri][0])]:
                if out: out[-1][1] += "\x01%d\x01" % x
                else: pend.append(x)
            ri += 1

    def put(limit):
        """ما سقط من نسخة المكتبة يُثبت من التفريغ في موضعه."""
        while ins and ins[0][0] < limit:
            a, z = ins.pop(0)
            for k in range(a, z + 1): flush(k); out.append([" ", W[k] + "".join("\x01%d\x01" % x for x in pend)]); pend.clear()
    last = None
    for q, t in enumerate(toks):
        s = src_of[q]; tk = side.tok[t]
        if s is not None and (last is None or s > last): put(s)
        if s is not None and (last is None or s > last): flush(s)
        # السطر الجديد في الحديث كما في نسخته، وفي الشرح عند رقم الحديث وحده (فانقطاع أسطر النسخة عند صفحاتها)
        nl = cur is not None and side.line[t] != cur and (hadith or bool(re.match(r"\[[\d٠-٩]+\]", tk))); cur = side.line[t]
        # بند «-» جديد في وسط ما جُمع في فقرة واحدة
        item = not hadith and s is not None and s > 1 and re.fullmatch(r"[-–•]", W[s - 1]) and W[s - 2][-1] in ".:" and s not in seen
        if hadith: w = tk
        elif s is None:
            w = tk; st["added"] += len(norm(tk)); st["runs"].append((p, tk, side.lines[side.line[t]]["at"], t))
        elif s in seen:
            w = None if s in cov else tk
        else:
            seen.add(s); a, c, z = core(W[s])
            if len(norm(W[s])) > 1 and cnt[s] >= len(norm(W[s])) - 1: w = W[s]; cov.add(s)
            elif norm(c) == norm(tk): w = W[s]
            else:
                b = core(tk)[1]; ok = {("".join(norm(b)), "".join(norm(c)) + y) for y in ("", "@" + "".join(norm(W[s + 1] if s + 1 < len(W) else "")))} & st["take"]; w = W[s] if ok else a + (b or c) + z; st["var"].append((" ".join(W[max(0, s - 2):s + 3]), tk))
            # علامة قائمة برأسها قبل الكلمة أو بعدها
            if s == 1 and re.fullmatch(r"[-–•]", W[0]): w = "- " + w
            if s + 1 < len(W) and re.fullmatch(r"[-–][:،.]?", W[s + 1]) and not (z[-1:] in ".:" and z and len(W[s + 1]) == 1): w += " " + W[s + 1]
        if w is None: continue
        if item: nl = True; w = "- " + w
        out.append(["\n" if nl else " ", w])
        if pend: out[-1][1] += "".join("\x01%d\x01" % x for x in pend); pend.clear()
        if s is not None:
            if last is None or s == last + 1 or s == last: flush(s + 1)  # الرقم بعد كلمته نفسها، لا بعد ما أُكمل بعدها
            last = s
    if end: put(10 ** 9)
    flush(10 ** 9)
    s = "".join(a + b for a, b in out).strip()
    if pend: s += "".join("\x01%d\x01" % x for x in pend)
    return s


def build(key):
    cfg = BOOKS[key]; D = __import__(cfg["src"]).load()[0] if cfg.get("src") else BP.parse(cfg["pdf"]); st = {"added": 0, "runs": [], "var": [], "err": [], "kept": [], "rep": [], "ins": []}
    st["take"] = {tuple("@".join("".join(norm(z)) for z in y.split("@")) for y in x.split(">")) for x in cfg.get("take", "").split() + load("tools/burhami-take.json").get(key, [])}
    paras = []; ML = muslim(cfg); ms = " ".join(w for l in ML for w in norm(l["t"])); op = [False]
    side = defaultdict(list); want = dict.fromkeys(cfg.get("aside", []), 0)
    for pi, pg in enumerate(D):
        for p in pg["b"]:
            p["pg"] = pi; glue(p); T = " ".join(p["w"]); X = [x for x in want if x.split("|")[-1] in T and ("|" not in x or int(x.split("|")[0]) == pi + 1)]  # «٢٧٤|العبارة»: في صفحتها وحدها
            for x in X: want[x] += 1
            side[pi] += aside(p, [x.split("|")[-1] for x in X], ms, op)
            if p["w"] or p["r"]: paras.append(p)
    for x, n in want.items():
        if n != 1: st["err"].append("عبارة aside وُجدت %d مرة: %s" % (n, x))
    st["aside"] = sum(map(len, side.values()))
    # رقم سقط من صلب الأصل أو تكرر فيه، وموضعه بعد النظر في صورة الصفحة: (الصفحة، الرقم، آخر كلمة قبله) أو (الصفحة، الرقم، None) لحذف المكرر
    for pg, x, a in cfg.get("ref", []):
        H = [(p, i) for p in paras if p["pg"] == pg - 1 for i in range(len(p["w"])) if (x in p["r"].get(i, []) if a is None else norm(" ".join(p["w"][:i + 1]))[-len(norm(a)):] == norm(a) and norm(p["w"][i]))]
        if len(H) != (2 if a is None else 1): st["err"].append("ref %d/%d: المواضع %d" % (pg, x, len(H))); continue
        p, i = H[-1]
        if a is None: p["r"][i].remove(x)
        else: p["r"].setdefault(i, []).append(x)
    # الأرقام والتعليقات بالتسلسل على مستوى المجلد
    refs = [(p, w, x) for p in range(len(paras)) for w in sorted(paras[p]["r"]) for x in paras[p]["r"][w]]
    notes = []
    for pi, pg in enumerate(D):
        for k, L in pg["n"]:
            if k is None:
                if not notes: st["err"].append("تتمة بلا تعليق ص %d" % (pi + 1)); continue
                notes[-1]["more"].append((pi, L))
            else: notes.append({"k": k, "pg": pi, "t": list(L), "more": []})
    if len(refs) != len(notes): st["err"].append("الأرقام %d والتعليقات %d" % (len(refs), len(notes)))
    at = defaultdict(list)
    for i, ((p, w, x), n) in enumerate(zip(refs, notes)):
        d = n["pg"] - paras[p]["pg"]
        if not (d == 0 and x == n["k"] or d >= 1 and not any(D[q]["b"] for q in range(paras[p]["pg"] + 1, n["pg"]))): st["err"].append("الرقم %d (ص %d) لا يوافق التعليق %d (ص %d)" % (x, paras[p]["pg"] + 1, n["k"], n["pg"] + 1))
        if not n["t"]: st["err"].append("تعليق فارغ ص %d" % (n["pg"] + 1))
        at[(p, w)].append(i)
    # تعليق له تتمة في الصفحة التالية، وبعده في صفحته تعليق آخر: تُضم تتمته إليه حتى لا ينقطع
    if len(refs) == len(notes):
        for (r0, n), (r1, _) in zip(zip(refs, notes), zip(refs[1:], notes[1:])):
            if n["more"] and paras[r0[0]]["pg"] == paras[r1[0]]["pg"]:
                for _, L in n["more"]:
                    if L: n["t"] = n["t"][:-1] + [(n["t"][-1:] or [""])[0] + " " + L[0]] + list(L[1:])
                n["more"] = []
    fl = [w for p in paras for t in p["w"] for w in norm(t)]; bi = dict.fromkeys(zip(fl, fl[1:])); bi["w"] = set(fl)
    N, M = Side(split_joined(rehead(unhead(nawawi(cfg), paras, [set(norm(l["t"])) for l in ML if l["h"]]), cfg.get("heads", [])), bi)), Side(ML)
    st["cut"] = [(a["t"][-50:], b["t"][:50]) for a, b in zip(N.lines, N.lines[1:]) if b.get("cut")]
    front = cfg.get("front", 0)  # صفحات التعريف بالمؤلفَين أول الملف: من المفرغين، تُثبت كما هي
    body = [i for i, p in enumerate(paras) if not p["f"].startswith(HEAD) and p["pg"] >= front]
    # الفقرة للنووي أو لمسلم: بخطها، ثم بما يطابقها أكثر
    A, mn = match(paras, N, body); B, mm = match(paras, M, body)
    cn, cm = Counter(A[i][0] for i in mn), Counter(B[i][0] for i in mm)
    isM = {p: (cm[p] > cn[p] if paras[p]["f"].startswith("AAA") else cm[p] >= cn[p] * 0.8) for p in body}
    A, mn = match(paras, N, [p for p in body if not isM[p]]); B, mm = match(paras, M, [p for p in body if isM[p]])
    # فقرة لا يطابقها إلا كلمات متفرقة: ليست من هذه النسخة، فلا يُسند إليها شيء منها
    nw = Counter(a[0] for a in A); cn = Counter(A[i][0] for i in mn); weak = {p for p in nw if nw[p] > 4 and cn[p] < 0.3 * nw[p]}
    mn = {i: j for i, j in mn.items() if A[i][0] not in weak}
    give(N, A, mn, paras); give(M, B, mm, paras)
    # زيادات التفريغ على المتنين: تُسجل ولا تُدرج
    extra = []; g3 = lambda w: list(zip(w, w[1:], w[2:])); N3 = set(g3(N.w)); ins = defaultdict(list)
    for X, m, sd in ((A, mn, N), (B, mm, M)):
        T3 = set(g3(sd.w))
        i = 0
        while i < len(X):
            if i in m: i += 1; continue
            j = i
            while j + 1 < len(X) and j + 1 not in m and X[j + 1][0] == X[i][0]: j += 1
            if j - i >= 2 and X[i][0] not in weak:
                # سقطت من نسخة المكتبة عبارة في موضعها: لا مقابل لها هناك ولا ذكر لها في غيره
                q = X[i][0]; a = m.get(i - 1) if i and X[i - 1][0] == q else None; z = m.get(j + 1) if j + 1 < len(X) and X[j + 1][0] == q else None
                w3 = g3([x[2] for x in X[i:j + 1]]); gap = z - a - 1 if a is not None and z is not None and z > a else 0
                if norm(" ".join(paras[q]["w"][X[i][1]:X[j][1] + 1]))[0] not in ("باب", "بسم", "كتاب") and sum(x in T3 for x in w3) <= 0.34 * len(w3) and (gap < 0.5 * (j - i + 1) and j - i >= 5 or sd is N and z == (a or 0) + 1 and a is not None):
                    k0, k1 = X[i][1], X[j][1]
                    if not (i and X[i - 1][:2] == (q, k0)) and not (j + 1 < len(X) and X[j + 1][:2] == (q, k1)):
                        ins[q].append((k0, k1)); st["ins"].append((paras[q]["pg"] + 1, isM[q], " ".join(paras[q]["w"][k0:k1 + 1]))); i = j + 1; continue
            if j - i >= 2: extra.append((paras[X[i][0]]["pg"] + 1, isM[X[i][0]], " ".join(paras[X[i][0]]["w"][X[i][1]:X[j][1] + 1])))
            i = j + 1
    by = {False: defaultdict(list), True: defaultdict(list)}
    for h, sd in ((False, N), (True, M)):
        for t, p in enumerate(sd.own): by[h][p].append(t)
    # عناوين الأبواب من نسخة مسلم قبل أول حديث في الباب، وعنوان النووي إن لم يوافق أحدها
    hd = defaultdict(list); mh = []
    fl = {}
    for t, li in enumerate(M.line): fl.setdefault(li, t)
    for li, l in enumerate(M.lines):
        if l["h"]:
            q = next((fl[x] for x in range(li + 1, len(M.lines)) if x in fl), None)
            if q is None: continue
            if not " ".join(norm(l["t"])).startswith(" ".join(norm(cfg["ms"][0]))): hd[(True, q)].append(l["t"].strip(". "))
            mh.append(set(norm(l["t"])))
    nl = defaultdict(list); fn = {}
    for t, li in enumerate(N.line): fn.setdefault(li, t)
    li = 0
    while li < len(N.lines):
        if N.lines[li]["h"]:
            e = li; tx = []
            while e < len(N.lines) and N.lines[e]["h"]: tx.append(N.lines[e]["t"]); e += 1
            t = " ".join(tx); w = set(norm(t))
            if not any(len(w & x) >= 0.6 * min(len(w), len(x)) for x in mh) and e in fn: hd[(False, fn[e])].append(bal(t.strip("() ")) if t.count("(") != t.count(")") else t.strip("()"))
            li = e
        else: li += 1
    st["nheads"] = [h for (k, _), v in hd.items() if not k for h in v]
    pages = [[] for _ in D]; pages[0].append("# " + cfg["name"]); toc = [{"t": cfg["name"], "p": 1, "l": 1}]
    hp = []
    for p in range(len(paras)):
        if paras[p]["pg"] < front:
            W = paras[p]["w"]; R = paras[p]["r"]; t = " ".join(w + "".join("\x01%d\x01" % x for x in at[(p, i)] if i in R) for i, w in enumerate(W)); h = len(W) < 7 and norm(t)[:1] == ["التعريف"]
            if not W and R: h = True; t = cfg["fronthead"] + "".join("\x01%d\x01" % x for i in R for x in at[(p, i)])  # عنوان بخط مزخرف لا يُفك
            if h: toc.append({"t": re.sub("\x01.*", "", t), "p": paras[p]["pg"] + 1, "l": 2})
            pages[paras[p]["pg"]].append(("# " if h else "") + t); continue
        if p not in isM: 
            for w in paras[p]["r"]:
                hp += [(paras[p]["pg"], x) for x in at[(p, w)]]  # علّق الشيخ على عنوان الباب: الرقم على العنوان الآتي
            continue
        h = isM[p]; sd = M if h else N; toks = by[h].get(p, []); pg = paras[p]["pg"]; W = paras[p]["w"]
        first = (norm(" ".join(W[:2])) or [""])[0]
        if not toks and paras[p]["r"] and (h or first in OK_HEAD):  # علّق الشيخ على عنوان الباب نفسه
            pages[pg].append("## " + bal(" ".join(W)).strip("()") + "".join("\x01%d\x01" % x for w in sorted(paras[p]["r"]) for x in at[(p, w)])); continue
        if not h and not toks and (p in weak or len(W) > 4 or paras[p]["r"]) and first not in OK_HEAD:
            w3 = g3([w for t in W for w in norm(t)]); rep = sum(x in N3 for x in w3) / max(1, len(w3))
            if rep >= 0.8 and not paras[p]["r"] and pg + 1 not in cfg.get("keep", []): st["rep"].append((pg + 1, round(rep, 2), " ".join(W)))  # كرره المفرغون، وهو في موضعه من النووي
            else:
                st["kept"].append((pg + 1, round(rep, 2), " ".join(W)))  # سقط من نسخة المكتبة المفتوحة: نصه من التفريغ
                R = paras[p]["r"]; pages[pg].append(" ".join(w + "".join("\x01%d\x01" % x for x in at[(p, i)] if i in R) for i, w in enumerate(W))); continue
        # العنوان قد يقع وسط ما لحق بالفقرة: تُقطع عنده
        cut = [i for i, t in enumerate(toks) if (h, t) in hd]
        segs = []; prev = 0
        for c in cut + [len(toks)]: segs.append(toks[prev:c]); prev = c
        full = emit(p, paras, sd, toks, at, h, st, ins[p]) if not cut else None
        if full is not None: pieces = [(None, full)]
        else:
            pieces = []
            for si, sg in enumerate(segs):
                heads = hd[(h, toks[cut[si - 1]])] if si else None
                pieces.append((heads, sg))
            # أرقام الحواشي تُعطى للقطعة التي فيها كلمتها
            R = dict(paras[p]["r"]); done = []
            for si, (heads, sg) in enumerate(pieces):
                ws = [sd.src[t][1] for t in sg if sd.src[t] and sd.src[t][0] == p]; mx = max(ws) if ws else -1
                later = any(sd.src[t] and sd.src[t][0] == p for _, g in pieces[si + 1:] if isinstance(g, list) for t in g)
                paras[p]["r"] = {k: v for k, v in R.items() if k not in done and (k <= mx or not later)}; done += list(paras[p]["r"])
                pieces[si] = (heads, emit(p, paras, sd, sg, at, h, st, ins[p], not later) if sg else "")
            paras[p]["r"] = R
        for heads, tx in pieces:
            for hh in heads or []:
                if hp: pages[hp[0][0]].append("## " + hh + "".join("\x01%d\x01" % x for _, x in hp)); hp = []
                else: pages[pg].append("# " + hh)
                toc.append({"t": hh, "p": pg + 1, "l": 2})
            if not tx: continue
            for l in tx.split("\n"):
                if not l.strip(): continue
                if not h: l = re.sub(r"\[(\d+)\]", lambda m: m[0].translate(AR), l)
                pages[pg].append(("%% " if h else "") + (re.sub(r" +([،؛:.؟»)])", r"\1", l).replace("« ", "«") if h else bal(l)).strip())
    if hp: st["err"].append("رقم في عنوان بلا باب بعده ص %d" % (hp[0][0] + 1))
    # «قوله» انفردت بسطر قبل رقم الحديث: تُضم إلى ما بعدها
    for L in pages:
        i = 0
        while i + 1 < len(L):
            x = BP.MK.sub("", L[i]); m = re.match(r"(\[[٠-٩]+\]) *", L[i + 1])
            if m and re.fullmatch(r"و?قول[هي]م?ا?( *ﷺ| *عز وجل)?[:، ]*", x):
                rest = L[i + 1][m.end():]; L[i] = m[1] + " " + (rest if re.match(r"و?قول", BP.MK.sub("", rest)) else L[i] + " " + rest); del L[i + 1]
            i += 1
    # ترقيم التعليقات في كل صفحة من ١ بترتيب مواضعها
    res = []; placed = []
    for pi, L in enumerate(pages):
        t = "\n".join(L); num = []

        def rep(m):
            k = int(m[1]); placed.append(k); num.append(k); return " (%s)" % str(len(num)).translate(AR)
        t = re.sub("\x01(\\d+)\x01", rep, t)
        # الرقم قبل علامة الوقف كما في التفريغ لا يهم، والمسافة قبله لازمة ليُقرأ
        F = [note(x) for n in notes for q, L in n["more"] if q == pi for x in L]  # تتمة تعليق الصفحة السابقة كما في الأصل
        F2 = ["* " + note(x) for x in side[pi]]
        if num or F or F2:
            for q, k in enumerate(num):
                b = [note(x) for x in notes[k]["t"]]
                F.append("(%s) %s" % (str(q + 1).translate(AR), "\n".join(b)))
            t += "\n______\n" + "\n".join(F + F2)
        if not t.strip():
            if D[pi]["n"]: t = "______\n" + MOVED; st["moved"] = st.get("moved", []) + [pi + 1]
            elif TITLES.get(key, {}).get(pi + 1): t = "# " + TITLES[key][pi + 1]
            else: t = "(صفحة بيضاء في الأصل)"; st["blank"] = st.get("blank", []) + [(pi + 1, [x["f"][:12] + ":" + " ".join(x["w"])[:40] for x in D[pi]["b"]])]
        res.append(t)
    # البوابات
    if placed != sorted(placed) or len(placed) != len(notes) or len(set(placed)) != len(notes):
        st["err"].append("المواضع %d من %d، المختلف ترتيبه %d" % (len(set(placed)), len(notes), sum(a > b for a, b in zip(placed, placed[1:]))))
    allw = Counter(w for t in res for w in norm(re.split(r"\n_{4,}", t)[0]))
    need = Counter(w for sd in (N, M) for w in sd.w); miss = need - allw
    st["miss"] = miss; st["words"] = (len(N.w), len(M.w)); st["extra"] = extra; st["notes"] = len(notes)
    st["ncomm"] = [(len(re.findall(r"%% ", t))) for t in res]
    st["num"] = len({x for l in M.lines if not l["h"] for x in re.findall(r"^[٠-٩]+ - \([٠-٩]+\)", l["t"])})
    return cfg, res, toc, st


# صفحات العناوين المزخرفة في التفريغ (خطها لا يُفك)
TITLES = {
    "tahara": {3: "كتاب الطهارة", 221: "كتاب الحيض"},
    "salat": {3: "كتاب الصلاة", 197: "كتاب الصلاة: الجزء الثاني"},
    "masajid": {3: "كتاب المساجد ومواضع الصلاة"},
    "musafirin": {3: "كتاب صلاة المسافرين وقصرها"},
    "nikah": {2: "كتاب النكاح", 212: "كتاب الرضاع", 296: "كتاب الطلاق", 426: "كتاب اللعان", 456: "كتاب العتق"},
}
MOVED = "تعليق هذه الصفحة موصول بأوله في الصفحة السابقة."


def note(s):
    s = re.sub(r"^\s*(?:ال)?فتاوى?\s*:?\s*$", "من أسئلة الدرس:", s)
    s = re.sub(r"\s+", " ", s.replace("\ue000", " ")).strip()
    s = re.sub(r"(?<=[ء-ي\u064b-\u0652]) ([ءة])(?=\s|$)", r"\1", s); s = re.sub(r"\.{4,}", "...", s)
    s = re.sub(r"^[–•]\s*", "- ", s)
    return s.translate(AR)


def save_pending(cfg, pages, toc):
    """مجلد سجله في الفهرس من قبل: يُكتب ملفه، ويُحدَّث سجله بعد الدمج (sharh_std.py register)، ثم يعود إليه ما قُبل من استدراكات التسجيل."""
    import sharh_gaps, sharh_std
    json.dump({"id": cfg["id"], "toc": toc, "pages": pages}, open(os.path.join(ROOT, "vols", cfg["id"] + ".json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    sharh_std.recount([cfg["id"]]); pp = os.path.join(ROOT, sharh_std.PEND); L = json.load(open(pp, encoding="utf-8")); e = next(b for b in L if b["id"] == cfg["id"])
    e.update(scan=cfg["scan"], imgN=len(pages), source="تعليقات الشيخ ياسر برهامي في دروسه على «المنهاج شرح صحيح مسلم بن الحجاج» للإمام النووي، من ملف التفريغ الأصلي وعلى ترتيب صفحاته ومواضع التعليق فيه؛ "
             "ونص شرح النووي كاملًا وأحاديث صحيح مسلم من نسختي المكتبة")
    json.dump(L, open(pp, "w", encoding="utf-8"), ensure_ascii=False, indent=0); sharh_gaps.apply("as1cbf3f0", False)


def save(cfg, pages, toc, st, pl=None):
    """ملف الكتاب في vols وسجله في الفهرس؛ مخفي (hidden) حتى يعتمده المدير، ولا يُمس الإخفاء بعد رفعه."""
    bk = {"id": cfg["id"], "toc": toc, "pages": pages}
    if pl: bk["pl"] = pl
    p = os.path.join(ROOT, "vols", cfg["id"] + ".json")
    json.dump(bk, open(p, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    cp = os.path.join(ROOT, "data", "catalog.json"); lk = open(os.path.join(BP.CACHE, "catalog.lock"), "w"); fcntl.flock(lk, fcntl.LOCK_EX); cat = json.load(open(cp, encoding="utf-8"))
    old = next((b for b in cat["books"] if b["id"] == cfg["id"]), None)
    rec = {"id": cfg["id"], "title": "شرح صحيح مسلم: " + cfg["name"], "set": "burhamimuslim",
           "setTitle": "شرح صحيح مسلم: تعليقات الشيخ ياسر برهامي على المنهاج للنووي", "vol": cfg["vol"], "vols": 25, "notf": 1, "vf": 1, "big": 1,
           "authorId": "a2", "sharh": "nawawimuslim-v01", "topicId": "t3", "col": "dawah", "type": "book", "kind": "taliq",
           "shNote": "حديث صحيح مسلم بإسناده بالخط الغامق، ثم شرح الإمام النووي كاملًا، وتعليق الشيخ ياسر برهامي في الحاشية برقمه.",
           "lg": ["صحيح مسلم", "شرح النووي"], "fnLabel": "تعليق الشيخ ياسر برهامي", "scan": cfg["scan"], "imgN": len(pages),
           "n": len(pages), "size": os.path.getsize(p), "fnCount": st["notes"],
           "source": "تعليقات الشيخ ياسر برهامي في دروسه على «المنهاج شرح صحيح مسلم بن الحجاج» للإمام النووي، على ترتيب مجلدات التفريغ وصفحاته ومواضع التعليق فيه؛ "
                     "ونص شرح النووي كاملًا من نسخة المكتبة، وأحاديث صحيح مسلم من نسخة المكتبة (طبعة محمد فؤاد عبد الباقي)",
           "added": (old or {}).get("added") or __import__("datetime").date.today().isoformat()}
    if not cfg["scan"]:  # المقدمة: بلا مصورة ولا تعليق
        for k in ("scan", "imgN", "fnLabel", "fnCount"): rec.pop(k)
        rec.update(shNote="مقدمة الإمام مسلم بالخط الغامق، ثم شرح الإمام النووي. ليس للشيخ تعليق على المقدمة، وشرحه يبدأ من كتاب الإيمان.",
                   source="مقدمة «المنهاج شرح صحيح مسلم بن الحجاج» للإمام النووي، ومقدمة صحيح مسلم، من نسختي المكتبة؛ وليس للشيخ ياسر برهامي تعليق عليها")
    if not old: rec["hidden"] = True; rec["hw"] = "rev"; cat["books"].append(rec)
    else:
        for k in ("hidden", "hw"):
            if k in old: rec[k] = old[k]
        old.clear(); old.update(rec)
    cat["version"] = int(__import__("time").time() * 1000)
    json.dump(cat, open(cp, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__":
    key = sys.argv[1]; cfg, pages, toc, st = build(key)
    print("صفحات %d، تعليقات %d، كلمات النووي %d ومسلم %d، عناوين %d" % (len(pages), st["notes"], *st["words"], len(toc)))
    print("كلمات أُكملت من المنهاج:", st["added"], "| اختلاف لفظ بين النسختين:", len(st["var"]), "| زيادات في التفريغ لم تُدرج:", len(st["extra"]), "| أُنزل إلى الحاشية:", st["aside"])
    print("كلمات ناقصة:", sum(st["miss"].values()), dict(st["miss"].most_common(12)))
    print("صفحات بلا نص:", [i + 1 for i, t in enumerate(pages) if not t.strip()])
    for e in st["err"]: print("خطأ:", e)
    if "--show" in sys.argv:
        for p in sys.argv[sys.argv.index("--show") + 1:]: print("=== %s\n%s" % (p, pages[int(p) - 1]))
    if "-v" in sys.argv:
        for e in st["extra"]: print("  زيادة:", e)
        for e in st["ins"]: print("  أُثبت من التفريغ:", e)
        for e in st["kept"]: print("  سقط من النسخة:", e)
        for e in st["rep"]: print("  مكرر:", e)
        for v in st["var"]: print("  لفظ:", v)
        print("  عناوين النووي:", st["nheads"]); print("  فُصل عن عنوانه:", st["cut"])
    bad = {w: n for w, n in st["miss"].items() if (w not in {a for a, _ in st["take"]})}
    if sum(bad.values()) > 5: st["err"].append("كلمات من المتنين سقطت: %s" % bad)
    if st["err"]: sys.exit("لم يُكتب: %d خطأ" % len(st["err"]))
    if "--check" not in sys.argv: save_pending(cfg, pages, toc) if cfg.get("src") else save(cfg, pages, toc, st); print("كُتب vols/%s.json" % cfg["id"])
