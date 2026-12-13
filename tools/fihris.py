#!/usr/bin/env python3
"""الفهرس العام لكتب مكتبة الدعوة (#/fihris) — على مثال الفهارس العامة في مكتبة إسلام ويب.

يمر على نصوص كتب مكتبة الدعوة كلها (data/books/<id>.json وvols/<id>.json) ويستخرج آليًّا بلا نموذج ذكاء اصطناعي:
  ١. الآيات: ما بين ﴿ ﴾، تُعيَّن آيتها بالعزو المكتوب بعدها [السورة: رقم]، وإلا بمطابقة نصها على المصحف (data/quran/quran.json).
  ٢. الأحاديث: ما بين « » مسبوقًا بذكر النبي ﷺ، وتُجمع رواياته في الكتب بأول كلماته.
  ٣. الأعلام: الاسم الذي يتلوه الترضي أو الترحم أو التسليم (رضي الله عنه، رحمه الله، عليه السلام)، ويُربط بقسم التراجم.
  ٤. الأماكن: من قائمة أماكن مضبوطة (PLACES) تتردد في كتب الدعوة.
  ٥. الموضوعات: عناوين فهارس الكتب (toc) بصفحاتها، والكلمات المفتاحية في بطاقات الكتب.
ويكتب data/fihris/: _meta.json (الكتب والأعداد)، ayat.json، hadith.json، alam.json، amakin.json، mawdu.json.
كل موضع [رقم الكتاب في القائمة، الصفحة] والصفحة رقم صفحة القارئ (#/book/<id>/<p>).
يتجدد بالمهمة fihris.yml كلما تغيّرت نصوص الكتب، وأسبوعيًّا.
الاستعمال: python3 tools/fihris.py [--col dawah] [--stats]
"""
import json, os, re, sys, collections, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
OUT = "data/fihris"
COL = sys.argv[sys.argv.index("--col") + 1] if "--col" in sys.argv else "dawah"

DIAC = re.compile(r"[ؐ-ًؚ-ٰٟۖ-ۭـ]")
AR_DIG = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")


def norm(s):
    s = DIAC.sub("", s or "")
    s = re.sub("[إأآٱ]", "ا", s).replace("ى", "ي").replace("ة", "ه").replace("ؤ", "و").replace("ئ", "ي").replace("ء", "")
    s = re.sub(r"[^ء-ي0-9 ]+", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def norm2(s):
    """تطبيع خفيف للأماكن: حذف التشكيل وتوحيد الألف فقط (تبقى الياء والألف المقصورة والتاء فلا تلتبس «منى» بـ«مني»)."""
    s = re.sub("[إأآٱ]", "ا", DIAC.sub("", s or ""))
    return re.sub(r"\s+", " ", re.sub(r"[^\u0621-\u064A0-9 ]+", " ", s))


# ———— قاعدة التراجم (data/alam): يُقبل العلم إذا وُجد اسمه فيها، أو كان من الأنبياء والملائكة ————
def anorm(s):   # تطبيع alam.js نفسه
    s = re.sub(r"[\u064B-\u0652\u0670\u0640]", "", s or "")
    s = re.sub("[أإآٱ]", "ا", s).replace("ى", "ي").replace("ة", "ه")
    s = re.sub(r"[^\u0621-\u064A\s]", " ", s)
    s = re.sub(r"(^|\s)عبد\s+", r"\1عبد", s)
    s = re.sub(r"(^|\s)(ابي|ابا)(?=\s)", r"\1ابو", s)
    return re.sub(r"\s+", " ", s).strip()


def ashard(k):
    t = k.split(" ")
    w = t[1] if len(t) > 1 and t[0] in ("ابو", "ابن", "ام", "بنت") else t[0]
    if w.startswith("ال") and len(w) > 3:
        w = w[2:]
    c = (w[:2] if len(w) > 1 else w + "_") if w else "__"
    return "-".join("%04x" % ord(x) for x in c)


_AS = {}
def in_alam(name):
    k = anorm(name)
    sh = ashard(k)
    if sh not in _AS:
        try:
            _AS[sh] = json.load(open("data/alam/%s.json" % sh, encoding="utf-8")).get("k", {})
        except Exception:
            _AS[sh] = {}
    return k in _AS[sh]


PROPHETS = set("""آدم نوح إبراهيم إسماعيل إسحاق يعقوب يوسف موسى هارون داود سليمان عيسى المسيح يحيى زكريا يونس أيوب إلياس اليسع لوط شعيب هود صالح إدريس
جبريل ميكائيل إسرافيل مريم لقمان الخضر""".split())
GENERIC = set("الجنة الأربعة الأول التفسير الأمير الملك العلماء السلف الأئمة المفسرين الشافعية الحنابلة المالكية الحنفية الصحابة التابعين المصرية الكريم ربه قاله شرع بينهم المنار البيت".split())


def strip_d(s):
    return re.sub(r"\s+", " ", DIAC.sub("", s or "")).strip()


# ———— المصحف ————
def load_quran():
    Q = json.load(open("data/quran/quran.json", encoding="utf-8"))["suras"]
    names = json.load(open("data/quran/names.json", encoding="utf-8"))["names"]
    name2n = {}
    for i, n in enumerate(names, 1):
        k = norm(n).replace("سوره ", "").strip()
        name2n[k] = i
        name2n[re.sub(r"^ال", "", k)] = i
    extra = {"ال عمران": 3, "الاسراء": 17, "بني اسرائيل": 17, "المومنون": 23, "غافر": 40, "المومن": 40, "فصلت": 41, "حم السجده": 41,
             "محمد": 47, "القتال": 47, "التوبه": 9, "براءه": 9, "الدهر": 76, "الانسان": 76, "عم": 78, "النبا": 78, "تبارك": 67, "الملك": 67,
             "المسد": 111, "تبت": 111, "الاخلاص": 112, "الحشر": 59, "الطلاق": 65, "التحريم": 66, "يس": 36, "ص": 38, "ق": 50, "طه": 20}
    for k, v in extra.items():
        name2n.setdefault(k, v)
        name2n.setdefault(re.sub(r"^ال", "", k), v)
    big, starts = [], []     # النص المصحفي المطبَّع موصولًا، وبداية كل آية فيه
    pos = 0
    for s in Q:
        for a, t in enumerate(s["ayat"], 1):
            if s["n"] not in (1, 9) and a == 1:
                t = re.sub(r"^بسم الله الرحمن الرحيم\s*", "", t)
            nt = norm(t) + " "
            starts.append((pos, s["n"], a))
            big.append(nt)
            pos += len(nt)
    return name2n, "".join(big), starts


def ayah_at(starts, pos):
    lo, hi = 0, len(starts) - 1
    while lo < hi:
        mid = (lo + hi + 1) // 2
        if starts[mid][0] <= pos:
            lo = mid
        else:
            hi = mid - 1
    return starts[lo][1], starts[lo][2]


# ———— الأماكن (قائمة مضبوطة؛ المبهم مثل «أحد» و«المدينة» يُذكر بقيده) ————
PLACES = ["مكة", "مكة المكرمة", "المدينة المنورة", "مدينة رسول الله", "يثرب", "المسجد الحرام", "المسجد النبوي", "المسجد الأقصى", "بيت المقدس", "القدس",
          "الكعبة", "زمزم", "الصفا", "المروة", "منى", "مزدلفة", "عرفات", "غار حراء", "غار ثور", "قباء", "البقيع", "الطائف", "خيبر", "تبوك",
          "غزوة حنين", "يوم حنين", "الحديبية", "غزوة بدر", "يوم بدر", "أهل بدر", "جبل أحد", "غزوة أحد", "يوم أحد", "مؤتة", "اليرموك", "القادسية",
          "الحجاز", "أهل نجد", "بلاد نجد", "تهامة", "اليمن", "صنعاء", "حضرموت", "الجزيرة العربية", "جزيرة العرب", "الشام", "دمشق", "فلسطين", "غزة",
          "سيناء", "مصر", "القاهرة", "الإسكندرية", "صعيد مصر", "الفسطاط", "الأزهر", "العراق", "بغداد", "الكوفة", "البصرة", "سامراء", "الموصل",
          "بلاد فارس", "أهل فارس", "الروم", "القسطنطينية", "إسطنبول", "خراسان", "سمرقند", "بخارى", "نيسابور", "أصبهان", "الهند", "الحبشة",
          "بلاد المغرب", "الأندلس", "قرطبة", "غرناطة", "القيروان", "تونس", "الجزائر", "ليبيا", "السودان", "السعودية", "الكويت", "دولة قطر",
          "الإمارات", "الأردن", "لبنان", "سوريا", "تركيا", "أفغانستان", "الشيشان", "البوسنة", "كشمير", "باكستان", "إيران", "أوروبا", "أمريكا",
          "روسيا", "فرنسا", "بريطانيا", "دولة إسرائيل", "دولة اليهود"]


HONOR = r"(?:رضي الله عنهما|رضي الله عنهم|رضي الله عنها|رضي الله عنه|رضى الله عنه|رحمه الله|رحمها الله|رحمهما الله|رحمهم الله|عليه السلام|عليها السلام|عليهما السلام)"
CONN1 = {"ابن", "أبو", "أبي", "أبا", "أم", "عبد", "ذو", "ذي", "آل"}
CONN2 = {"بن", "بنت"}
STOP = set("""قال وقال فقال يقول ويقول قوله وقوله الله عنه عنها عنهما عنهم كان وكان قد وقد ثم أن إن أنه إنه هو وهو هي وهي ذلك هذا هذه التي الذي الذين
عن على في من إلى إلا ما لا لم لما كما و أو أي حتى بل لكن كذا كذلك فيه فيها به بها له لها منه منها رواه أخرجه حديث الحديث النبي رسول الصحابي الصحابة
الإمام الشيخ الحافظ العلامة شيخ الإسلام والإمام والشيخ وأما أما قالت وقالت يا أيها السلام رحمة ورحمة سيدنا أمير المؤمنين المؤمن جميعا جميعًا""".split())


def name_before(text, end):
    """الاسم الذي ينتهي قبيل الموضع end (قبل عبارة الترضي أو الترحم)."""
    left = text[max(0, end - 90):end]
    toks = re.findall(r"[ء-يً-ٰٟ]+", left)
    if not toks:
        return ""
    toks = [DIAC.sub("", t) for t in toks]
    if toks[-1] in STOP or len(toks[-1]) < 2:
        return ""
    out = [toks[-1]]
    i = len(toks) - 1
    while i > 0 and len(out) < 6:
        p = toks[i - 1]
        if p in CONN1:
            out.insert(0, p); i -= 1
        elif p[:1] in ("و", "ف") and p[1:] in CONN1:
            out.insert(0, p[1:]); i -= 1; break
        elif p in CONN2 and i >= 3 and toks[i - 2] == "الله" and toks[i - 3] in ("عبد", "وعبد"):
            out[:0] = ["عبد", "الله", p]; i -= 3
        elif p in CONN2 and i >= 2 and toks[i - 2] not in STOP:
            out[:0] = [toks[i - 2], p]; i -= 2
        else:
            break
    if out[0].startswith("و") and len(out[0]) > 3 and out[0][1:] and (len(out) > 1 or True):
        w = out[0][1:]
        if w in CONN1 or len(w) >= 3:
            out[0] = w
    if out[0].startswith(("ب", "ل", "ف")) and out[0][1:] in CONN1:
        out[0] = out[0][1:]
    if out[0] in CONN2 or (len(out) == 1 and out[0] in CONN1):
        return ""
    return " ".join(out)


PROPHET = re.compile(r"(?:ﷺ|صلى الله عليه وسلم|صلى الله عليه وآله وسلم|رسول الله|النبي|نبي الله|عليه الصلاة والسلام)")


def main():
    cat = json.load(open("data/catalog.json", encoding="utf-8"))
    auth = {a["id"]: a.get("name", "") for a in cat.get("authors", [])}
    books = [b for b in cat["books"] if b.get("col") == COL and not b.get("demo") and not b.get("hidden")]
    name2n, QT, QS = load_quran()
    place_rx = [(p, re.compile(r"(?<![ء-ي])[وبلف]?" + re.escape(norm2(p)) + r"(?![ء-ي])")) for p in PLACES]

    blist, ayat, hadith, hadtxt, alam, amakin, heads, kws = [], collections.defaultdict(list), collections.defaultdict(list), {}, collections.defaultdict(list), collections.defaultdict(list), [], collections.defaultdict(list)
    st = collections.Counter()
    for b in books:
        f = next((x for x in ("data/books/%s.json" % b["id"], "vols/%s.json" % b["id"]) if os.path.exists(x)), None)
        if not f:
            continue
        try:
            J = json.load(open(f, encoding="utf-8"))
        except Exception:
            continue
        pages = J.get("pages") or []
        pl = J.get("pl") or []
        if not pages:
            continue
        bi = len(blist)
        blist.append([b["id"], b.get("setTitle") and "%s (ج %s)" % (b["setTitle"], b.get("vol", "")) or b["title"], auth.get(b.get("authorId"), ""), pl and 1 or 0])
        for k in ((b.get("card") or {}).get("keywords") or []):
            kws[strip_d(k)].append(bi)
        for t in (J.get("toc") or []):
            if isinstance(t, dict) and t.get("t") and t.get("p"):
                heads.append([bi, int(t["p"]), strip_d(t["t"])[:140]])
        for i, pg in enumerate(pages):
            if not isinstance(pg, str):
                pg = json.dumps(pg, ensure_ascii=False)
            p = i + 1
            # ١. الآيات
            for m in re.finditer(r"﴿([^﴾]{2,1500})﴾\s*(?:[\[\(]([^\]\)]{2,40})[\]\)])?", pg):
                st["ayat_q"] += 1
                keys = []
                ref = m.group(2) or ""
                r = re.match(r"\s*(?:سورة\s+)?([^:：\d٠-٩]+?)\s*[:：]\s*([\d٠-٩]+)(?:\s*[-–،,]\s*([\d٠-٩]+))?", ref)
                if r:
                    sn = name2n.get(norm(r.group(1))) or name2n.get(re.sub(r"^ال", "", norm(r.group(1))))
                    if sn:
                        a1 = int(r.group(2).translate(AR_DIG)); a2 = int((r.group(3) or r.group(2)).translate(AR_DIG))
                        if a2 < a1 or a2 - a1 > 15:
                            a2 = a1
                        keys = ["%d:%d" % (sn, a) for a in range(a1, a2 + 1)]
                        st["ayat_ref"] += 1
                if not keys:
                    seg = max(re.split(r"\.\.\.|…|\.\.", m.group(1)), key=len)
                    q = norm(seg)
                    if len(q.split()) >= 3:
                        j = QT.find(q)
                        if j >= 0 and QT.find(q, j + 1) < 0:
                            s1, a1 = ayah_at(QS, j); s2, a2 = ayah_at(QS, j + len(q) - 1)
                            keys = ["%d:%d" % (s1, a) for a in range(a1, (a2 if s2 == s1 else a1) + 1)][:15]
                            st["ayat_match"] += 1
                for k in keys:
                    if not ayat[k] or ayat[k][-1] != [bi, p]:
                        ayat[k].append([bi, p])
            # ٢. الأحاديث
            for m in re.finditer(r"«([^«»]{20,900})»", pg):
                if not PROPHET.search(pg[max(0, m.start() - 140):m.start()]):
                    continue
                w = norm(m.group(1)).split()
                if len(w) < 4:
                    continue
                k = " ".join(w[:6])
                if not hadith[k] or hadith[k][-1] != [bi, p]:
                    hadith[k].append([bi, p])
                if k not in hadtxt or len(hadtxt[k]) < 30:
                    hadtxt[k] = strip_d(m.group(1))[:150]
                st["hadith"] += 1
            # ٣. الأعلام
            for m in re.finditer(HONOR, pg):
                nm = name_before(pg, m.start())
                if nm and 2 <= len(nm) <= 40:
                    k = nm
                    if not alam[k] or alam[k][-1] != [bi, p]:
                        alam[k].append([bi, p])
            # ٤. الأماكن
            npg = norm2(pg)
            for name, rx in place_rx:
                if norm2(name)[-3:] not in npg:
                    continue
                if rx.search(npg):
                    amakin[name].append([bi, p])

    # دمج صور الاسم الواحد (أبي هريرة = أبو هريرة، ليوسف = يوسف) والإبقاء على الموثق في قاعدة التراجم أو الأنبياء
    merged, forms = collections.defaultdict(list), collections.defaultdict(collections.Counter)
    for k, v in alam.items():
        nm = k
        if nm.split(" ")[0][:1] in ("ل", "ب", "ف") and (nm[1:] in PROPHETS or in_alam(nm[1:])) and not in_alam(nm):
            nm = nm[1:]
        if nm in GENERIC:
            continue
        key = anorm(nm)
        merged[key] += v
        forms[key][nm] += len(v)
    alam = {}
    for key, v in merged.items():
        disp = forms[key].most_common(1)[0][0]
        ok = disp in PROPHETS or in_alam(disp)
        v = sorted({tuple(x) for x in v})
        if ok and (len(v) >= 2):
            alam[disp] = [list(x) for x in v]
    os.makedirs(OUT, exist_ok=True)
    today = datetime.date.today().isoformat()

    def dump(name, obj):
        with open(os.path.join(OUT, name), "w", encoding="utf-8") as fh:
            json.dump(obj, fh, ensure_ascii=False, separators=(",", ":"))
            fh.write("\n")

    ay_sorted = dict(sorted(ayat.items(), key=lambda kv: tuple(map(int, kv[0].split(":")))))
    dump("ayat.json", {"v": 1, "a": ay_sorted})
    hd = sorted(([hadtxt[k], v] for k, v in hadith.items()), key=lambda x: (-len({o[0] for o in x[1]}), -len(x[1])))
    dump("hadith.json", {"v": 1, "h": hd})
    dump("alam.json", {"v": 1, "n": sorted(([k, v] for k, v in alam.items()), key=lambda x: -len(x[1]))})
    dump("amakin.json", {"v": 1, "p": sorted(([k, v] for k, v in amakin.items()), key=lambda x: -len(x[1]))})
    dump("mawdu.json", {"v": 1, "h": heads, "k": sorted(([k, sorted(set(v))] for k, v in kws.items()), key=lambda x: -len(x[1]))})
    meta = {"v": 1, "updated": today, "col": COL, "books": blist,
            "n": {"books": len(blist), "ayat": len(ayat), "ayat_occ": sum(len(v) for v in ayat.values()), "hadith": len(hadith),
                  "hadith_occ": sum(len(v) for v in hadith.values()), "alam": len(alam), "amakin": len(amakin), "heads": len(heads), "kws": len(kws)},
            "note": "يولّده tools/fihris.py آليًّا من نصوص الكتب؛ استخراج آلي يُراجَع، والمرجع نص الكتاب في موضعه."}
    dump("_meta.json", meta)
    print(json.dumps(meta["n"], ensure_ascii=False), dict(st))
    if "--stats" in sys.argv:
        for fn in sorted(os.listdir(OUT)):
            print(fn, os.path.getsize(os.path.join(OUT, fn)) // 1024, "KB")


if __name__ == "__main__":
    main()
