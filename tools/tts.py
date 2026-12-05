#!/usr/bin/env python3
"""صوتيات المكتبة: تحويل نصوص الكتب إلى صوت بالأصوات المعتمدة (Gemini، وElevenLabs عند توفره) وحفظها في «إصدارات» GitHub. أصوات Edge غير معتمدة وأُزيلت من الموقع (قرار المستخدم ٣ ديسمبر ٢٠٢٦).

لكل كتاب إصدار باسم audio-<المعرف>، وفيه ملف صوتي لكل صفحة pNNNN.mp3، وملف بيان data/audio/<المعرف>.json
فيه مدة كل صفحة وتوقيت جملها (لإظهار النص متزامنًا أثناء الاستماع)، وبصمة نصها (تُعاد الصفحة إذا تغيّر نصها بعد التدقيق).
الطابور data/audio/_queue.json:
  {"items": [{"id": "<كتاب>", "voice": "gemini:Charon", "rate": "-5%"},   # "pages": [3, 7] لإعادة صفحات بعينها، "refresh": 1 لإعادة ما تغيّر نصه أو تشكيله (derived-sync)
             {"id": "<كتاب>", "rec": {"f": "au....mp3", "t": "عنوان التسجيل", "p": 1}}]}
المتغيرات: TTS_MAX_MIN (حد دقائق التشغيل)، TTS_CONC (التوازي)، TTS_ONLY (كتب بعينها)، TTS_REFRESH=1 (إعادة الصفحات التي تغيّر نصها)
"""
import os as _o, sys as _s; _s.path.insert(0,_o.path.dirname(_o.path.abspath(__file__))); import manual_guard; manual_guard.guard("tts")  # يدوي فقط
import asyncio, glob, hashlib, json, os, re, subprocess, sys, time, urllib.request

# الموقع خلف جدار Cloudflare يرفض توقيع urllib الافتراضي (خطأ 1010): ترويسة متصفح لكل الطلبات
_UA_OPENER = urllib.request.build_opener(); _UA_OPENER.addheaders = [("User-Agent", "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36 sdsl-bot")]; urllib.request.install_opener(_UA_OPENER)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AUD = os.path.join(ROOT, "data", "audio")
REPO = os.environ.get("GITHUB_REPOSITORY", "dawah-library/sdsl-library")
T0 = time.time()
MAXMIN = float(os.environ.get("TTS_MAX_MIN", "300"))
CONC = int(os.environ.get("TTS_CONC", "6"))
VOICE = os.environ.get("TTS_VOICE", "gemini:Charon")  # الافتراضي صوت Gemini معتمد؛ أصوات Edge غير معتمدة وأُزيلت من الموقع (قرار المستخدم ٣ ديسمبر ٢٠٢٦)
VOICES = {}  # أصوات Edge الثمانية أُزيلت ولا تُعتمد (قرار المستخدم ٣ ديسمبر ٢٠٢٦)
WORK = os.path.join(ROOT, ".tts-work")
REPORT = []


def log(*a):
    print(*a, flush=True)


def jload(p, d):
    try:
        return json.load(open(p, encoding="utf-8"))
    except Exception:
        return d


def jsave(p, o):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    json.dump(o, open(p, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))


def left():
    return MAXMIN * 60 - (time.time() - T0)


_ARTIDX = {}


def article(bid):
    """المقالات (data/articles/<شهر>.json) ليست في فهرس الكتب: بياناتها من data/articles/index.json."""
    if not _ARTIDX:
        for it in jload(os.path.join(ROOT, "data", "articles", "index.json"), {}).get("items", []): _ARTIDX[it["id"]] = it
    return _ARTIDX.get(bid)


def shard(bid):
    for p in (os.path.join(ROOT, "data", "books", bid + ".json"), os.path.join(ROOT, "vols", bid + ".json")):
        if os.path.exists(p):
            return jload(p, None)
    a = article(bid)
    if a and a.get("f"):
        return (jload(os.path.join(ROOT, "data", "articles", a["f"] + ".json"), {}) or {}).get(bid)
    return None


def catalog():
    return jload(os.path.join(ROOT, "data", "catalog.json"), {"books": [], "authors": []})


FN = re.compile(r"^\s*_{4,}\s*$", re.M)


LEX = []
NAMES = []  # قاموس أسماء الكتب والرواة المشكّل (data/audio/_names.json، ضوابط ٦ ديسمبر ٢٠٢٦)


# الرموز والاختصارات التي يخطئ محرك الصوت في نطقها ← عبارتها الكاملة (طلب المدير dmw9f3f44)
SYMS = [("ﷺ", " صلى الله عليه وسلم "), ("ﷻ", " جل جلاله "), ("ؐ", " صلى الله عليه وسلم "), ("ؑ", " عليه السلام "), ("ؒ", " رحمه الله "), ("ؓ", " رضي الله عنه "),
        ("﵀", " رحمه الله "), ("﵁", " رضي الله عنه "), ("﵂", " رضي الله عنها "), ("﵃", " رضي الله عنهم "), ("﵄", " رضي الله عنهما "), ("﵅", " رضي الله عنهن "),
        ("﵆", " صلى الله عليه وسلم "), ("﵇", " عليه السلام "), ("﵈", " عليها السلام "), ("﵉", " عليهم السلام "), ("﵊", " عليهما السلام "), ("﵌", " صلى الله عليه وآله وسلم "),
        ("﵍", " عليهم الصلاة والسلام "), ("﵎", " تبارك وتعالى "), ("﵏", " رحمهم الله "), ("ﷲ", " الله "), ("ﷳ", " أكبر "), ("ﷴ", " محمد "), ("ﷵ", " صلعم "), ("ﷶ", " رسول "),
        ("ﷷ", " عليه "), ("ﷸ", " وسلم "), ("ﷹ", " صلى "), ("﷽", " بسم الله الرحمن الرحيم "), ("ؔ", " "), ("؎", " "), ("؏", " "), ("؞", " "), ("۞", " "), ("ۖ", ""), ("ۗ", ""), ("ۚ", ""), ("ۛ", ""), ("ۘ", ""), ("ۙ", "")]
ABBR = [(r"\(\s*(?:ص|صلعم|ﷺ)\s*\)", " صلى الله عليه وسلم "), (r"\(\s*(?:رض|رضه)\s*\)", " رضي الله عنه "), (r"\(\s*(?:رح|رحه)\s*\)", " رحمه الله "), (r"\(\s*(?:عليه السلام|ع)\s*\)", " عليه السلام "),
        (r"(?<![\u0621-\u0652\u0670])(?:ا\.\s?هـ|اهـ|اه\.|أ\.هـ|إ\.هـ)(?![\u0621-\u0652\u0670])", " انتهى. "), (r"(?<![\u0621-\u0652\u0670])[إا][\u064B-\u0652]*ل[\u064B-\u0652]*خ[\u064B-\u0652]*(?![\u0621-\u0652\u0670])\.?", " إلى آخره "),
        (r"(?<![\u0621-\u0652\u0670])تعالى(?![\u0621-\u0652\u0670])", "تعالى"), (r"([\d٠-٩]{3,4})\s*هـ(?![\u0621-\u0652\u0670])", r"\1 هجرية"), (r"([\d٠-٩]{3,4})\s*م(?![\u0621-\u0652\u0670])", r"\1 ميلادية"),
        (r"\(\s*ت\s*([\d٠-٩]{2,4})", r"(المتوفى سنة \1"), (r"(?<![\u0621-\u0652\u0670])د\.\s*(?=[\u0621-\u064A])", "الدكتور "), (r"(?<![\u0621-\u0652\u0670])أ\.\s*د\.\s*(?=[\u0621-\u064A])", "الأستاذ الدكتور ")]
# رموز كتب الحديث في التخريج (طلب المدير ٢١ نوفمبر: «الجامع لأحكام الصيام» وأمثاله): «خ (8)، م (16)» ← «البخاري، ومسلم»؛
# تُقرأ أسماء الكتب وتُحذف أرقام الأحاديث والأجزاء بين القوسين (لا يفيد السامعَ سردُها).
HCODES = {"خ": "البخاري", "خت": "البخاري تعليقًا", "م": "مسلم", "د": "أبو داود", "ت": "الترمذي", "ن": "النسائي", "جه": "ابن ماجه", "حم": "أحمد",
          "مي": "الدارمي", "ط": "مالك في الموطأ", "هق": "البيهقي", "هب": "البيهقي في شعب الإيمان", "ش": "ابن أبي شيبة", "ك": "الحاكم", "قط": "الدارقطني",
          "حب": "ابن حبان", "خز": "ابن خزيمة", "طب": "الطبراني في الكبير", "طس": "الطبراني في الأوسط", "طص": "الطبراني في الصغير", "عب": "عبد الرزاق",
          "بز": "البزار", "ع": "أبو يعلى", "حل": "أبو نعيم في الحلية", "عه": "أبو عوانة", "ق": "البيهقي"}
_HC = "|".join(sorted(map(re.escape, HCODES), key=len, reverse=True))
_HNUM = r"\(\s*[\d٠-٩][\d٠-٩\s/،,.\-–]*(?:\.\.\.)?\s*\)"
def hadith_codes(t):
    # رمز يليه رقم بين قوسين
    t = re.sub(r"(?<![\u0621-\u0652\u0670])(%s)(?![\u0621-\u0652\u0670])\s*%s" % (_HC, _HNUM), lambda m: HCODES[m.group(1)], t)
    # قائمة رموز بلا أرقام: «د، ت» و«خ، م)»
    t = re.sub(r"(?<![\u0621-\u0652\u0670])(%s)((?:\s*[،,]\s*(?:%s))+)(?![\u0621-\u0652\u0670])" % (_HC, _HC),
               lambda m: "، ".join(HCODES[x.strip()] for x in [m.group(1)] + re.split(r"\s*[،,]\s*", m.group(2))[1:]), t)
    # «رواه ن» و«أخرجه جه»
    t = re.sub(r"((?:رواه|أخرجه|وعند|عند)\s+)(%s)(?![\u0621-\u0652\u0670])" % _HC, lambda m: m.group(1) + HCODES[m.group(2)], t)
    return re.sub(r"(البخاري|مسلم|داود|الترمذي|النسائي|ماجه|أحمد|الدارمي|الموطأ|البيهقي|شيبة|الحاكم|الدارقطني|حبان|خزيمة|الكبير|الأوسط|الصغير|الرزاق|البزار|يعلى|الحلية|عوانة)،\s*(?=البخاري|مسلم|أبو|الترمذي|النسائي|ابن|أحمد|الدارمي|مالك|البيهقي|الحاكم|الدارقطني|الطبراني|عبد|البزار)", r"\1، و", t)


# اختصارات المحدثين في الأسانيد (في كتب الحديث المسندة وحدها)
ISNAD = [(r"(?<![\u0621-\u0652\u0670])ثنا(?![\u0621-\u0652\u0670])", "حدثنا"), (r"(?<![\u0621-\u0652\u0670])ثني(?![\u0621-\u0652\u0670])", "حدثني"), (r"(?<![\u0621-\u0652\u0670])دثنا(?![\u0621-\u0652\u0670])", "حدثنا"),
         (r"(?<=[\s،])نا(?=\s[\u0621-\u064A])", "حدثنا"), (r"(?<=[\s،])أنا(?=\s(?:[\u0621-\u064A]{2,}\s){0,1}(?:بن|ابن|أبو|أبي|عبد)\b)", "أخبرنا"),
         (r"(?<![\u0621-\u0652\u0670])أنبا(?![\u0621-\u0652\u0670])", "أنبأنا"), (r"(?<![\u0621-\u0652\u0670])أنبأ(?=\s)", "أنبأنا"), (r"(?<![\u0621-\u0652\u0670])نبأ(?=\s(?:[\u0621-\u064A]+\s)?(?:بن|ابن|أبو|عبد))", "أنبأنا"),
         (r"(?<=\s)ح(?=\s)", "حاء")]
HADB = re.compile(r"صحيح|سنن|السنن|مسند|المسند|مصنف|المصنف|معجم|المعجم|مستدرك|المستدرك|موطأ|الموطأ|جامع|الأدب المفرد|شعب الإيمان|شرح السنة|مستخرج|المنتقى|الزهد|حلية|الآثار|الأمالي|الجزء|جزء")
ISHAD = False


# ---------- تخريج الأحاديث في الحواشي (ضوابط ٥ ديسمبر ٢٠٢٦، docs/tts-rules.md) ----------
# كان التخريج يُدرج كما هو بعد متن الحديث: «...خريفًا»، [حسن صحيح] أحمد، والحاكم عن عبد الله...» فيُسمع الحكم كأنه
# اسم كتاب («صحيحُ أحمد») ويتصل بلفظ النبي ﷺ، ويتكرر الصحابي. الآن يُقرأ جملةً مستقلة مؤطَّرة: «رواه أحمد والحاكم، وهو حديث حسن صحيح.»
# الوضع من _settings.json ← "takhrij": "short" (الافتراضي) أو "none" (لا يُقرأ التخريج).
TAKHRIJ = "short"
_DIA = re.compile(r"[ً-ْـٰ]")
_GRADE = re.compile(r"^\s*:?\s*\[\s*([^\]\[]{2,40}?)\s*\]\s*:?\s*")


def takhrij(note):
    """None إن لم تكن الحاشية تخريجًا؛ وإلا العبارة المسموعة («رواه البخاري ومسلم، وهو حديث صحيح») أو "" في وضع none.
    ما بعد التخريج من شرح غريب أو فائدة («وقوله: ...») يبقى ويُقرأ بعده."""
    u = _DIA.sub("", str(note or "")).replace("ﷺ", "صلى الله عليه وسلم")
    g = _GRADE.match(u)
    grade, pos = (g.group(1).strip(), g.end()) if g else ("", 0)
    code = r"(?<![ء-ي])(%s)\s*\(\s*[\d٠-٩]" % _HC
    lead = re.match(r"\s*:?\s*(?:رواه|أخرجه)?\s*", u[pos:])
    if not re.match(code, u[pos + lead.end():]):
        return None
    numrx = r"(?<![\u0621-\u064a])(%s)\s*\(\s*([\d\u0660-\u0669][\d\u0660-\u0669/\u060c,.\-\u2013 ]*)" % _HC
    srcs, seen = [], set()
    _ar = lambda x: re.sub(r"\s*[\u060c,]+\s*", " \u0648", x.translate(str.maketrans("0123456789", "\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669")).strip(" /.- \u060c,"))
    for m in re.finditer(numrx, u):
        nm = HCODES[m.group(1)]
        if nm in seen: continue
        seen.add(nm); srcs.append((nm, _ar(m.group(2))))
    # نهاية التخريج: آخر قوس معقوف فيه حكم (الألباني وغيره) وإلا أول نقطة بعد آخر رمز؛ وما بعدها شرح غريب أو فائدة يُقرأ.
    # ما بين ذلك (الصحابي المكرر، وأقوال الترمذي والحاكم في الحكم) لا يُقرأ.
    last = max(m.end() for m in re.finditer(code, u))
    br = [m for m in re.finditer(r"\[[^\]]*\]", u) if m.start() >= last and re.search(r"الألباني|صحح|حسن|ضعف|صحيح|إسناد", m.group(0))]
    dot = u.find(".", last)
    end = br[-1].end() if br else (dot if dot >= 0 else len(u))
    tail = u[end:].lstrip(" .،")
    judge = ""
    if not grade:
        for b in br:
            m = re.search(r"(صححه|حسنه|ضعفه|صححهما|حسنهما|ضعفهما)\s*الألباني", b.group(0).replace("و ", "و"))
            if m: judge = m.group(1) + " الألباني"; break
            m = re.search(r"قال الألباني[^:]*:\s*([^\]]+)", b.group(0))
            if m: judge = "قال الألباني: " + m.group(1).strip(" ."); break
    if TAKHRIJ == "none":
        return tail.strip()
    if len(srcs) > 3: srcs = srcs[:3] + [("غيرهم", "")]
    def _ref(num):
        m2 = re.fullmatch(r"([\d\u0660-\u0669]+)\s*/\s*([\d\u0660-\u0669]+)", num)
        return (" في الجزء %s الصفحة %s" % (m2.group(1), m2.group(2))) if m2 else (" برقم " + num)
    out = "رواه " + " و".join(nm + (_ref(num) if num else "") for nm, num in srcs)  # الرقم يُقرأ: «رواه البخاري برقم ٦١٧» (64690370)
    if grade:
        out += "، وهو " + (grade if re.search(r"إسناد", grade) else "حديث " + grade)
    elif judge:
        out += "، و" + judge
    return out + (". " + tail.rstrip(".") if tail and len(tail) > 2 else "")


# ---------- فحص نص التسجيل قبل إرساله إلى الصوت (ضوابط ٥ ديسمبر ٢٠٢٦، docs/tts-rules.md) ----------
_GR = r"(?:صحيح|حسن|ضعيف|موضوع|منكر|شاذ)[^\]]{0,25}"
_SRCN = r"(?:البخاري|مسلم|أحمد|أبو داود|الترمذي|النسائي|ابن ماجه|الحاكم|البيهقي|الطبراني|مالك|الدارمي|الدارقطني|ابن حبان|ابن خزيمة|ابن أبي شيبة)"
LINT_BLOCK = [  # عيوب تمنع تسجيل الصفحة حتى تُصلح
    ("توسيع اختصار داخل كلمة (الخُدري ← إلى آخره دري)", re.compile(r"إلى آخره\s*[ً-ْ]")),
    ("حكم بين معقوفين قبل المخرِّج يُسمع اسمَ كتاب ([صحيح] أحمد)", re.compile(r"\[\s*" + _GR + r"\]\s*:?\s*" + _SRCN)),
    ("تخريج ملتصق بمتن الحديث بلا فاصل («...»، البخاري)", re.compile(r"»\s*[،,]\s*(?:\[[^\]]*\]\s*)?" + _SRCN)),
    ("نص مفكك الحروف (عيب تحويل ضوئي: ت ع ا لى)", re.compile(r"(?:(?<![\u0621-\u064A])[\u0621-\u064A]{1,2}\s+){7,}")),
    ("رمز تخريج مع رقم لم يُفك (خ (١٢٣))", re.compile(r"(?<![ء-ي])(?:%s)\s*\(\s*[\d٠-٩]" % _HC)),
]
LINT_WARN = [
    ("أرقام بين أقواس تُقرأ", re.compile(r"\(\s*[\d٠-٩][\d٠-٩\s،,/\-–]*\)")),
    ("معقوف غير مغلق", re.compile(r"\[[^\]\n]*$|^[^\[\n]*\]", re.M)),
]


def lint(tx):
    """عيوب نص الصفحة المسموع: (المانعة, التنبيهات) — كل منهما قائمة (الوصف، المقطع)."""
    u = _DIA.sub("", tx)
    blk = [(n, u[max(0, m.start() - 30):m.end() + 30]) for n, rx in LINT_BLOCK for m in [rx.search(tx if "آخره" in n else u)] if m]
    wrn = [(n, u[max(0, m.start() - 30):m.end() + 30]) for n, rx in LINT_WARN for m in [rx.search(u)] if m]
    return blk, wrn


def notes_inline(t):
    """الحواشي تُقرأ في مواضعها بلا أرقامها (طلب المدير dmw7m04fh): نص الحاشية يُدرج عند علامتها في المتن،
    وما لم تُعرف علامته يُقرأ في آخر الصفحة."""
    m = FN.search(t)
    if not m:
        return t
    body, foot = t[:m.start()], t[m.end():]
    notes, cur = {}, None
    for l in foot.split("\n"):
        l = l.strip()
        if not l or re.fullmatch(r"_{4,}", l):
            continue
        mm = re.match(r"^\(?\s*([\d٠-٩]{1,3})\s*\)?\s*[-–.:)]?\s*(.+)$", l)
        if mm:
            cur = str(int(mm.group(1).translate(str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789"))))
            notes[cur] = mm.group(2)
        elif cur:
            notes[cur] += " " + l
        else:
            notes.setdefault("_", ""); notes["_"] += " " + l
    used = set()
    def rep(mm):
        k = str(int(mm.group(1).translate(str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789"))))
        if k in notes and k not in used:
            used.add(k); x = notes[k].strip().rstrip(".")
            tk = takhrij(x)
            if tk is not None:  # تخريج حديث: جملة مستقلة بعد متن الحديث لا تُدرج فيه (docs/tts-rules.md)
                m2 = re.match(r"رواه ([^،.]+)(?:، (وهو [^.]+|و[^.]+الألباني[^.]*))?(.*)$", tk)
                if m2:  # المتن سمّى المخرّجين («وروى البخاري ومسلم...»): لا يُعاد ذكرهم، ويبقى الحكم وحده
                    para = _DIA.sub("", body[:mm.start()].rsplit("\n", 1)[-1])
                    if all(n in para for n in re.split(r" و(?=[^ ])", re.sub(r" برقم [\d\u0660-\u0669 \u0648]+", "", m2.group(1))) if n != "غيرهم"):
                        tk = ((m2.group(2) or "").strip() + (m2.group(3) or "")).strip(" .")
                return (". " + tk + ". ") if tk else " "
            return "، " + x + "، "
        return " "
    body = re.sub(r"\(\s*([\d٠-٩]{1,3})\s*\)", rep, body)
    rest = [v.strip() for k, v in notes.items() if k not in used and v.strip()]
    rest = [x for x in ((takhrij(v.rstrip(".")) if takhrij(v.rstrip(".")) is not None else v) for v in rest) if x]
    return body + ("\n" + "\n".join(x if re.search(r"[.؟!]$", x) else x + "." for x in rest) if rest else "")


def clean(t):
    """نص الصفحة كما يُقرأ: الحواشي في مواضعها بلا أرقامها، بلا علامات تنسيق ولا أرقام إحالات، والرموز بعبارتها الكاملة."""
    t = notes_inline(str(t or ""))
    t = re.sub(r"-*\s*NO PAGE\s*NO\s*-*", " ", t, flags=re.I)
    t = re.sub(r"\[\[[^\]]*\]\]", " ", t)
    t = re.sub(r"\[(?:مخطوط|رسم[^\]]*|جدول[^\]]*|صورة[^\]]*)\]", " ", t)
    t = re.sub(r"^(?:#+|@@|<<|%%)\s*(.+?)\s*$", lambda m: m.group(1) + ("" if re.search(r"[.؟!:؛]$", m.group(1)) else "."), t, flags=re.M)  # العنوان جملة مستقلة بوقفة
    t = t.replace("**", "")
    for a, b2 in SYMS:
        t = t.replace(a, b2)
    for rx, r in ABBR:
        t = re.sub(rx, r, t)
    t = hadith_codes(t)
    if ISHAD:
        for rx, r in ISNAD:
            t = re.sub(rx, r, t)
    t = re.sub(r"،\s*(?=[.؟!:،])", "", t)
    t = re.sub(r"(?<!\.)\.(?:\s+\.)+(?!\.)", ".", t); t = re.sub(r"(?<!\.)\.\.(?!\.)", ".", t); t = re.sub(r"([؟!])\s*\.(?!\.)", r"\1", t)  # «...». رواه فلان. . ← نقطة واحدة (لا يمس علامة الحذف ...)
    t = re.sub(r"\s+([،.؟!:])", r"\1", t)
    for w, r in LEX:  # قاموس النطق من الإدارة (data/audio/_lexicon.json): كلمة كاملة ← نطقها
        t = re.sub(r"(?<![\u0621-\u0652\u0670])" + re.escape(w) + r"(?![\u0621-\u0652\u0670])", r, t)
    for w, r in NAMES:  # أسماء الكتب والرواة بتشكيلها (data/audio/_names.json) بعد قاموس الإدارة
        t = re.sub(r"(?<![\u0621-\u0652\u0670])" + re.escape(w) + r"(?![\u0621-\u0652\u0670])", r, t)
    t = re.sub(r"(?<![\u0621-\u064A])ج\s*([\d\u0660-\u0669]{1,2})(?![\d\u0660-\u0669])", r"الجزء \1", t)  # ج٣ ← الجزء ٣
    t = re.sub(r"(?<![\u0621-\u064A])ص\s*([\d\u0660-\u0669]{1,4})(?![\d\u0660-\u0669])", r"الصفحة \1", t)  # ص١٢٥ ← الصفحة ١٢٥
    t = re.sub(r"[﴿﴾{}]", " ", t)
    t = re.sub(r"\(\s*[\d٠-٩]{1,3}\s*\)", " ", t)  # أرقام الحواشي
    t = re.sub(r"^\s*[-–—]?\s*[\d٠-٩]{1,4}\s*[-–—]?\s*$", "", t, flags=re.M)  # أرقام الصفحات المنفردة
    t = re.sub(r"[ \t]+", " ", t)
    lines = [l.strip() for l in t.split("\n")]
    out = []
    for l in lines:  # دمج الأسطر المكسورة في جمل
        if out and l and out[-1] and not re.search(r"[.؟!:؛»)\]]$", out[-1]) and not re.search(r"\.\.\.|…", out[-1]):  # بيت الشعر لا يُدمج
            out[-1] += " " + l
        else:
            out.append(l)
    t = "\n".join(x for x in out if x)
    return t.strip()


# ---------- ما لا يُقرأ صوتيًا: بيانات الكتاب والطبعة والنشر والفهارس (tools/frontmatter.py)، والعلامات والأرقام الخارجة عن المضمون ----------
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from frontmatter import PUB, TOCL, NUMSYM, skip_page as _skip  # noqa: E402
SKIP_AUD = {}


def skip_page(bid, p, n, raw):
    return _skip(bid, p, n, raw, SKIP_AUD.get(bid))


# عناوين الأبواب والفصول المرقّمة («الفصل ٣»، «المسألة ١٢») تُقرأ ولا تُعدّ أسطر فهرس
HEADW = re.compile(r"^(?:الباب|باب|الفصل|فصل|المبحث|المطلب|المسألة|مسألة|الدرس|الجزء|القسم|الكتاب|الحديث|المجلس|الفائدة|التنبيه|القاعدة)\b")
LEADER = re.compile(r"(\.{3,}|…{2,}|[-ـ_]{4,})\s*[\d٠-٩]+\s*$")
# أسطر التاريخ وحدها (١٤٣٠ هـ - ٢٠٠٩ م)، وأسطر بيانات الطبعة في أول الكتاب (تأليف فلان، دار كذا، تحقيق…)
DATEL = re.compile(r"^[\s\d٠-٩/\-–—()]*(?:هـ|ه|م|ميلادية|هجرية)?[\s\d٠-٩/\-–—()]*(?:هـ|ه|م|ميلادية|هجرية)\s*\.?$")
SIGDATE = re.compile(r"[\d٠-٩]{3,4}\s*هـ.{0,40}(?:الموافق|[\d٠-٩]{4}\s*م\b)")  # سطر التوقيع والتاريخ في آخر المقدمة
FRONTL = re.compile(r"^(?:تأليف|بقلم|كتبه|جمع وترتيب|جمع وإعداد|إعداد|تحقيق|حققه|تحقيق وتعليق|قدم له|قدّم له|قدَّم له|راجعه|مراجعة|توزيع|دار\s|مكتبة\s|مؤسسة\s|الناشر|طبعة|الطبعة)")


def speakable(t, front=False):
    """حذف الأسطر والعلامات والأرقام التي لا تُقرأ: بيانات النشر، أسطر الفهرس، أرقام التعداد والإحالات والآيات، والزخارف."""
    out = []
    for l in t.split("\n"):
        s = l.strip()
        if not s or NUMSYM.match(s) or DATEL.match(s) or SIGDATE.search(s) and len(s) < 140 or PUB.search(s) and len(s) < 160:
            continue
        if LEADER.search(s) and len(s) < 120 or TOCL.search(s) and len(s) < 80 and not re.search(r"[.؟!]", s) and not HEADW.match(s):
            continue
        if front and len(s) < 90 and FRONTL.match(re.sub(r"[\u064B-\u0652\u0640]", "", s)):  # بيانات الطبعة والمؤلف في صفحات الكتاب الأولى
            continue
        s = re.sub(r"^\s*(\(?[\d٠-٩]{1,3}\)?|\(?[أ-ي]\))\s*[-–—.)]\s*", "", s)  # أرقام التعداد في أول السطر
        s = re.sub(r"\[\s*[\u0621-\u064A\s]+\s*:\s*[\d٠-٩\-–، ]+\]", " ", s)  # [البقرة: ٢٥٥]
        s = re.sub(r"\(\s*(ص|ج|رقم|ح|حديث رقم)\s*\.?\s*[\d٠-٩/\-– ،]+\)", " ", s)  # (ص ١٢) (ج ٢) (رقم ٣٤)
        s = re.sub(r"\(\s*[\d٠-٩]{1,4}\s*/\s*[\d٠-٩]{1,4}\s*\)", " ", s)  # (٢/ ٣٤)
        s = re.sub(r"\b(رقم|ح)\s*[:\(]?\s*[\d٠-٩]{1,6}\s*\)?", " ", s)  # «رقم ١٢٣» عارضة؛ أما «برقم N» في التخريج فتُقرأ (64690370)
        s = re.sub(r"\[\s*[\d٠-٩]{1,4}\s*\]", " ", s)  # [١٢]
        s = re.sub(r"\(\s*[\d٠-٩]{1,5}(?:\s*[/،,\-–]\s*[\d٠-٩]{1,5})+\s*\)", " ", s)  # (١/ ٥٩٥، ٢/ ٢٢٨) أرقام الأجزاء والأحاديث
        s = re.sub(r"\(\s*[\d٠-٩]{1,4}\s*\)", " ", s)  # (١٢)
        s = re.sub(r"\b(?:ص|صـ|صفحة)\s*[\d٠-٩]{1,4}\b", " ", s)  # ص ١٢
        s = re.sub(r"[*•·■□◆◇●○★☆~|_=※◊❖✽❁]+", " ", s)
        s = re.sub(r"[-–—ـ]{2,}", " ", s)
        s = re.sub(r"\s+", " ", s).strip()
        if len(re.sub(r"[^\u0621-\u064Aa-zA-Z]", "", s)) >= 2:
            out.append(s)
    return "\n".join(out)


def _nz(s):
    s = re.sub(r"[\u064B-\u0652\u0670\u0640]", "", s or "")
    return re.sub(r"\s+", " ", re.sub(r"[أإآٱ]", "ا", s).replace("ى", "ي").replace("ة", "ه")).strip(" .-–—:|")


def running_heads(pages, b, cat):
    """الترويسات والتذييلات المتكررة أعلى الصفحات وأسفلها (اسم الكتاب أو المؤلف أو الباب): سطر قصير يتكرر في ٥٪ من الصفحات فأكثر."""
    from collections import Counter
    c = Counter()
    for pg in pages:
        ls = [l for l in str(pg or "").split("\n") if l.strip()]
        for l in set(ls[:2] + ls[-2:]):
            k = _nz(re.sub(r"[\d٠-٩]+", "", l))
            if 2 <= len(k) <= 60: c[k] += 1
    lim = max(4, len(pages) * 0.05)
    hs = {k for k, n in c.items() if n >= lim}
    au = next((a.get("name") for a in cat.get("authors", []) if a["id"] == b.get("authorId")), "")
    for x in (b.get("title"), b.get("setTitle"), au):
        if x: hs.add(_nz(x))
    return hs


def noheads(t, hs):
    """يحذف الترويسة المتكررة إن جاءت سطرًا مستقلًا في أول الصفحة أو آخرها."""
    ls = t.split("\n")
    while ls and _nz(re.sub(r"[\d٠-٩]+", "", ls[0])) in hs: ls.pop(0)
    while ls and _nz(re.sub(r"[\d٠-٩]+", "", ls[-1])) in hs: ls.pop()
    return "\n".join(ls)


def h(t):
    return hashlib.md5(t.encode("utf-8")).hexdigest()[:10]


def gh(*args, check=True):
    r = subprocess.run(["gh"] + list(args), capture_output=True, text=True)
    if check and r.returncode:
        raise RuntimeError("gh %s: %s" % (" ".join(args[:3]), r.stderr.strip()[:300]))
    return r


def ensure_release(tag, title):
    if gh("release", "view", tag, "-R", REPO, check=False).returncode == 0:
        return
    gh("release", "create", tag, "-R", REPO, "--title", title, "--notes", "ملفات صوتية لكتاب في مكتبة الدعوة السلفية الرقمية (تُعرض في قسم صوتيات المكتبة).", "--latest=false")


def upload(tag, files):
    for i in range(0, len(files), 25):
        part = files[i:i + 25]
        for attempt in range(4):
            r = gh("release", "upload", tag, "-R", REPO, "--clobber", *part, check=False)
            if r.returncode == 0:
                break
            log("  إعادة الرفع:", r.stderr.strip()[:200])
            time.sleep(5 * (attempt + 1))
        else:
            raise RuntimeError("تعذر رفع الملفات الصوتية")


def commit(msg):
    if os.environ.get("TTS_COMMIT") != "1":
        return
    subprocess.run(["git", "add", "data/audio", "data/review-requests.json", "data/tashkeel/_queue.json"], cwd=ROOT)  # وما أُحيل إلى التدقيق والتشكيل قبل التسجيل
    if subprocess.run(["git", "diff", "--cached", "--quiet"], cwd=ROOT).returncode == 0:
        return
    subprocess.run(["git", "commit", "-qm", msg], cwd=ROOT, check=True)
    for _ in range(5):
        subprocess.run(["git", "pull", "-q", "--rebase", "-X", "theirs", "origin", "main"], cwd=ROOT)
        if subprocess.run(["git", "push", "-q", "origin", "HEAD:main"], cwd=ROOT).returncode == 0:
            return
        time.sleep(4)


PUN = re.compile(r"[.؟!:؛،\n]")


def phrases(text, words):
    """تقسيم نص الصفحة إلى عبارات قصيرة بتوقيتها، بمطابقة كلمات الصوت على النص الأصلي (لإبراز العبارة أثناء الاستماع)."""
    pos, cur = [], 0
    for ms, w in words:
        w = w.strip()
        if not w:
            continue
        i = text.find(w, cur)
        if i < 0 or i - cur > 200:
            continue
        pos.append((ms, i, i + len(w)))
        cur = i + len(w)
    if not pos:
        return []
    out, start, n = [], 0, 0
    for k, (ms, a, b) in enumerate(pos):
        n += 1
        nxt = pos[k + 1][1] if k + 1 < len(pos) else len(text)
        gap = text[b:nxt]
        if k + 1 == len(pos) or (n >= 4 and PUN.search(gap)) or n >= 22:
            seg = text[pos[start][1]:nxt].strip()
            if seg:
                out.append([pos[start][0], seg])
            start, n = k + 1, 0
    return out


# الأحدث أولًا، ثم الأقدم عند عدم توفره أو نفاد حصته
GEM_TTS_MODELS = [m for m in os.environ.get("GEMINI_TTS_MODEL", "gemini-3.8-flash-tts,gemini-3.1-flash-tts-preview,gemini-2.5-flash-preview-tts").split(",") if m.strip()]
GEM_DEAD = set()  # (مفتاح، نموذج) نفدت حصته في هذا التشغيل
PV = 2  # نسخة طريقة التسجيل: ما سُجّل قبل ٦ نوفمبر ٢٠٢٦ (pv<2) كانت التعليمات تُقرأ في أوله، فيعاد تسجيله تلقائيًا
SECS_PER_CHAR = 1 / 14.0  # متوسط القراءة المسجلة: نحو ١٤ حرفًا في الثانية


def speak_gemini(text, voice, path, style=""):
    """أصوات Gemini (طبقات صوتية أقرب إلى الطبيعية، ضمن الحصة المجانية لمفاتيح Gemini). الصوت: Charon أو Orus أو Kore…
    لا يعيد مواضع الكلمات، فيُقدَّر توقيت الجمل بنسبة طولها إلى مدة المقطع."""
    import base64, json as _j, urllib.request, tempfile
    single = os.environ.get("GEMINI_SINGLE") == "1"  # وضع الاستعادة بعد الحظر: مفتاح ونموذج ومحاولة واحدة وسقف يومي (tools/gemguard.py)
    if single:
        k0 = os.environ.get("GEMINI_API_KEY", "").strip(); keys = [k0] if k0 else []
    else:
        keys = [os.environ[k] for k in sorted(os.environ) if k.startswith("GEMINI_API_KEY") and os.environ[k]]
        try:  # موازنة الحمل: كل مهمة تبدأ بمفتاح مختلف (tools/gkeys.py _rot)
            sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from gkeys import _rot; keys = _rot(keys)
        except Exception: pass
    if not keys: raise RuntimeError("لا مفتاح Gemini")
    gg = None
    if single:
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import gemguard as gg
    # النص وحده بلا تعليمات: التعليمات المرسلة مع النص كان الصوت يقرؤها في أول كل مقطع
    prompt = (style + "\n\n" + text) if style else text
    body = _j.dumps({"contents": [{"parts": [{"text": prompt}]}], "generationConfig": {"responseModalities": ["AUDIO"], "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": voice}}}}}).encode()
    err = None
    import urllib.error
    pairs = [(m, k) for m in GEM_TTS_MODELS[:1 if single else len(GEM_TTS_MODELS)] for k in keys if (k, m) not in GEM_DEAD]
    for m, k in pairs:
        g = gg.before() if gg else None
        try:
            req = urllib.request.Request(f"https://generativelanguage.googleapis.com/v1beta/models/{m}:generateContent", data=body, headers={"content-type": "application/json", "x-goog-api-key": k})
            j = _j.load(urllib.request.urlopen(req, timeout=300))
            if gg: gg.after(g); g = None
            pcm = base64.b64decode(j["candidates"][0]["content"]["parts"][0]["inlineData"]["data"])
            try:  # يقص تشويش الختام الذي يضيفه Gemini في آخر المقطع: دفقة «تش» أو ذيل ضوضائي متلاشٍ (tools/audio_tail.py)
                import struct as _st; from audio_tail import find_cut, find_decay_cut
                _x = _st.unpack("<%dh" % (len(pcm) // 2), pcm[:len(pcm) // 2 * 2]); _x = [v / 32768 for v in _x[-24000 * 10:]]
                _cuts = [t for t in (find_cut(_x, 24000), find_decay_cut(_x, 24000)) if t is not None]
                if _cuts: pcm = pcm[:2 * (len(pcm) // 2 - len(_x) + int(min(_cuts) * 24000))]
            except Exception: pass
            with tempfile.NamedTemporaryFile(suffix=".pcm", delete=False) as f: f.write(pcm)
            af = "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.15,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.4,areverse,loudnorm=I=-18:TP=-1.5:LRA=9"
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "s16le", "-ar", "24000", "-ac", "1", "-i", f.name, "-af", af, "-ar", "24000", "-b:a", "48k", path], check=True)
            os.unlink(f.name)
            _d = mp3_secs(path)
            if _d and _d > 1.0:  # تلاشٍ ناعم في آخر المقطع يستر أي بقية حافة ويمنع القطع الفجائي
                _f2 = path + ".fade.mp3"
                subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", path, "-af", "afade=t=out:st=%.3f:d=0.25" % max(0, _d - 0.25), "-b:a", "48k", _f2], check=True)
                os.replace(_f2, path)
            secs, want = mp3_secs(path) or 0, len(text) * SECS_PER_CHAR
            if want > 20 and (secs > want * 1.9 + 8 or secs < want * 0.35):  # زيادة كلام أو تكرار أو قطع: يُعاد بالنموذج التالي
                err = RuntimeError("طول المقطع %.0f ث غير متناسب مع نصه (المتوقع نحو %.0f ث)" % (secs, want)); continue
            break
        except urllib.error.HTTPError as e:
            if gg: gg.after(g); g = None
            err = e
            if single:
                if e.code in (429, 403): raise gg.QuotaStop("Gemini TTS %d: توقف فوري بلا إعادة (قاعدة الاستعادة)" % e.code)
                raise
            if e.code in (429, 404, 403): GEM_DEAD.add((k, m))
            continue
        except Exception as e:
            if gg and g is not None: gg.after(g)
            err = e
            if single: raise
            continue
    else:
        raise RuntimeError("Gemini TTS: %s" % err)
    dur = mp3_secs(path) * 1000
    sents = [x for x in re.split(r"(?<=[.؟!:؛])\s+|\n+", text) if x.strip()]
    tot = sum(len(x) for x in sents) or 1; at = 0; out = []
    for x in sents: out.append([int(at / tot * dur), x.strip()]); at += len(x)
    return out


class QuotaOut(Exception):
    pass


# ---------- ElevenLabs (المرحلة ٥): ربط حقيقي بواجهة ElevenLabs ----------
# الصوت "eleven:<voice_id>"، والإعدادات من data/audio/_settings.json → "eleven" (يحفظها المشرف من إدارة الصوتيات):
# model (eleven_multilingual_v2 الأدق للكتب الطويلة، eleven_v3 الأكثر تعبيرًا، eleven_flash_v2_5/turbo_v2_5 الأسرع بنصف التكلفة)،
# stability، similarity، style، speed، boost. المفتاح ELEVENLABS_API_KEY في أسرار GitHub فقط. سقف شهري للأحرف ELEVEN_MONTHLY_CHARS
# (الافتراضي ٢٠٠ ألف) مع سجل الاستهلاك data/audio/_eleven-usage.json، فلا تُتجاوز الباقة دون قرار.
ELS = {}
EL_USAGE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "audio", "_eleven-usage.json")


def el_prepare(text, model):
    """الوقفات: سطر جديد (عنوان أو فقرة) وقفة أطول؛ علامات الترقيم يحترمها النموذج. وسوم <break> لا تدعمها v3 فتبقى أسطرًا."""
    t = re.sub(r"[ \t]+", " ", text).strip()
    if model == "eleven_v3": return t
    return re.sub(r"\n+", ' <break time="0.8s" /> ', t)


def speak_eleven(text, voice_id, path):
    import base64, json as _j, urllib.request, urllib.error, datetime
    key = os.environ.get("ELEVENLABS_API_KEY", "").strip()
    if not key: raise QuotaOut("لا مفتاح ElevenLabs (ELEVENLABS_API_KEY)")
    cap = int(os.environ.get("ELEVEN_MONTHLY_CHARS", "9000") or 0); mon = datetime.date.today().strftime("%Y-%m")
    use = jload(EL_USAGE, {}); used = int(use.get(mon, {}).get("chars", 0))
    if cap and used + len(text) > cap: raise QuotaOut("بلغ استهلاك ElevenLabs السقف الشهري (%d حرف)" % cap)
    o = ELS or {}; model = o.get("model") or "eleven_multilingual_v2"
    body = {"text": el_prepare(text, model), "model_id": model,
            "voice_settings": {"stability": float(o.get("stability", 0.55)), "similarity_boost": float(o.get("similarity", 0.8)), "style": float(o.get("style", 0.1)),
                               "use_speaker_boost": bool(o.get("boost", True)), "speed": float(o.get("speed", 0.95))}}
    if model in ("eleven_flash_v2_5", "eleven_turbo_v2_5"): body["language_code"] = "ar"  # فرض العربية في النماذج السريعة
    req = urllib.request.Request("https://api.elevenlabs.io/v1/text-to-speech/%s/with-timestamps?output_format=mp3_44100_128" % voice_id,
                                 data=_j.dumps(body).encode(), headers={"content-type": "application/json", "xi-api-key": key})
    try: j = _j.load(urllib.request.urlopen(req, timeout=300))
    except urllib.error.HTTPError as e:
        msg = e.read().decode("utf-8", "ignore")[:200]
        if e.code in (401, 402, 429) or "quota" in msg: raise QuotaOut("ElevenLabs %d: %s" % (e.code, msg))
        raise RuntimeError("ElevenLabs %d: %s" % (e.code, msg))
    open(path, "wb").write(base64.b64decode(j["audio_base64"]))
    e = use.setdefault(mon, {"chars": 0, "req": 0, "books": {}}); e["chars"] += len(text); e["req"] += 1; jsave(EL_USAGE, use)
    # توقيت الجمل من محاذاة الأحرف التي تعيدها الواجهة
    al = j.get("normalized_alignment") or j.get("alignment") or {}; ch, st = al.get("characters") or [], al.get("character_start_times_seconds") or []
    spoken = "".join(ch); out = []; pos = 0
    for x in [x for x in re.split(r"(?<=[.؟!:؛])\s+|\n+", text) if x.strip()]:
        k = spoken.find(x.strip()[:12], pos)
        if k < 0: k = pos
        out.append([int((st[k] if k < len(st) else (st[-1] if st else 0)) * 1000), x.strip()]); pos = k + 1
    return out


async def speak(text, voice, rate, path):
    if str(voice).startswith("eleven:"):  # ElevenLabs (لا يُكمَل بصوت آخر عند نفاد الباقة أو السقف)
        return speak_eleven(text, voice.split(":", 1)[1], path)
    if str(voice).startswith("gemini:"):  # محرك Gemini بدل Edge
        # لا يُكمَل الكتاب بصوت آخر عند نفاد الحصة: يتوقف ويكمل في الجولة التالية بالصوت نفسه
        try: return speak_gemini(text, voice.split(":", 1)[1], path)
        except Exception as e: raise QuotaOut(str(e)[:160])
    raise RuntimeError("أصوات Edge غير معتمدة وأُزيلت من الموقع (قرار المستخدم ٣ ديسمبر ٢٠٢٦)؛ لا توليد بهذا الصوت: " + str(voice))
    return phrases(text, words) or sents


def mp3_secs(path):
    try:
        r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path], capture_output=True, text=True)
        return round(float(r.stdout.strip()), 1)
    except Exception:
        return round(os.path.getsize(path) / 6000.0, 1)  # 48 كيلوبت/ث تقريبًا


def _fnv(s):
    h = 0x811c9dc5
    for c in s: h ^= ord(c); h = (h * 0x01000193) & 0xffffffff
    d, out = "0123456789abcdefghijklmnopqrstuvwxyz", ""
    while True:
        h, r = divmod(h, 36); out = d[r] + out
        if not h: return out


_TK = {}
def tashkeel_text(bid, p, raw):
    """النص المشكول المدقق للصفحة إن وُجد ولم يتغير نصها بعده (data/tashkeel)، فيتحسن النطق كثيرًا؛ وإلا النص كما هو."""
    k = (p - 1) // 50; key = (bid, k)
    if key not in _TK: _TK[key] = jload(os.path.join(ROOT, "data", "tashkeel", bid, "%d.json" % k), {})
    e = _TK[key].get(str(p))
    return e["t"] if e and e.get("h") == _fnv(raw) and e.get("t") else raw


def tk_stale(bid, p, raw):
    """للكتاب تشكيل مدقق وصفحته صُحّح نصها بعد تشكيلها (البصمة لا تطابق): يُنتظر tashkeel.py أولًا فلا يُسجَّل نص بلا تشكيل."""
    k = (p - 1) // 50; key = (bid, k)
    if key not in _TK: _TK[key] = jload(os.path.join(ROOT, "data", "tashkeel", bid, "%d.json" % k), {})
    e = _TK[key].get(str(p))
    return bool(e and e.get("t") and e.get("h") != _fnv(raw))


ORD = ["", "الأول", "الثاني", "الثالث", "الرابع", "الخامس", "السادس", "السابع", "الثامن", "التاسع", "العاشر", "الحادي عشر", "الثاني عشر", "الثالث عشر", "الرابع عشر", "الخامس عشر",
       "السادس عشر", "السابع عشر", "الثامن عشر", "التاسع عشر", "العشرون"]


def book_intro(b, cat):
    """جملة الافتتاح: عنوان الكتاب (والجزء) واسم المؤلف فقط."""
    t = re.sub(r"\s*[—–-]\s*(?:ج|الجزء|المجلد)\s*[\d٠-٩]+\s*$", "", b.get("setTitle") or b.get("title") or "").strip()
    m = re.search(r"(?:ج|الجزء|المجلد)\s*([\d٠-٩]+)\s*$", b.get("title") or "")
    vol = ""
    if m:
        n = int(m.group(1).translate(str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")))
        vol = "، الجزء " + (ORD[n] if 0 < n < len(ORD) else str(n)) if n else "، المقدمة"
    au = next((a.get("name") for a in cat.get("authors", []) if a["id"] == b.get("authorId")), "")
    if not t: return ""
    return "كتاب: " + t + vol + "." + ((" تأليف: " + au + ".") if au and au not in t else "")


async def tts_book(item, lst):
    bid = item["id"]
    sh = shard(bid)
    cat = catalog()
    b = next((x for x in cat["books"] if x["id"] == bid), None)
    if not b and article(bid):
        a = article(bid); b = {"id": bid, "title": a.get("t") or bid, "authorId": a.get("a"), "type": "article", "col": "dawah"}
    if not sh or not b:
        REPORT.append("%s: الكتاب غير موجود" % bid)
        return True
    voice = item.get("voice") or VOICE
    rate = item.get("rate") or "-5%"
    tag = "audio-" + bid
    mp = os.path.join(AUD, bid + ".json")
    man = jload(mp, {"id": bid, "v": voice, "rel": tag, "pages": {}, "rec": []})
    if not item.get("voice") and man.get("pages") and man.get("v"): voice = man["v"]  # كتاب بدأ بصوت يكمل به فلا تختلط الأصوات
    if man.get("v") != voice and item.get("force"):
        man["pages"] = {}
    man["v"] = voice
    man["title"] = b.get("setTitle") or b["title"]
    pages = sh.get("pages") or []
    first, last = int(item.get("from") or 1), int(item.get("to") or len(pages))
    only_p = {int(x) for x in (item.get("pages") or [])}  # صفحات بعينها يعيد تسجيلها المشرف بعد مراجعة السماع
    todo = []
    heads = running_heads(pages, b, cat)
    front = max(6, len(pages) // 25)
    global ISHAD
    ISHAD = bool(HADB.search(b.get("setTitle") or b["title"])) and not re.search(r"شرح|فتح|عون|تحفة|منهاج|المنهاج", b["title"])
    # قاعدة عامة: يبدأ التسجيل من أول موضع يبدأ فيه المؤلف موضوعه — تُتخطى في أول الكتاب مقدمات غيره (التقديم والتقريظ ومقدمة المحقق أو الناشر وترجمة المؤلف ومنهج التحقيق ووصف النسخ)
    OTH = re.compile(r"^(?:تقديم|تقدمة|تقريظ|تقاريظ|مقدمة (?:المحقق|التحقيق|المعتني|الناشر|الطبعة|المترجم|المراجع)|كلمة (?:الناشر|المحقق)|ترجمة (?:المؤلف|المصنف|الناظم|الشارح)|منهج(?:ي)? (?:التحقيق|العمل)|وصف (?:النسخ|المخطوط)|بين يدي الكتاب|صور (?:المخطوط|النسخ))")
    pre = set(); inpre = False
    for p in range(1, max(6, len(pages) // 6) + 1):
        hs = [re.sub(r"^#+\s*|[\u064B-\u0652\u0640]", "", l).strip() for l in str(pages[p - 1] or "").split("\n") if re.match(r"^#{1,3}\s", l)]
        if hs and OTH.match(hs[0]): inpre = True
        elif hs: inpre = False
        if inpre: pre.add(p)
    if pre: log("%s: تُتخطى مقدمات غير المؤلف في الصفحات %s" % (bid, sorted(pre)))
    txt_of = lambda p: "" if p in pre or skip_page(bid, p, len(pages), pages[p - 1]) else speakable(noheads(clean(tashkeel_text(bid, p, pages[p - 1])), heads), p <= front)
    # أول تسجيل: «كتاب كذا، تأليف فلان» ثم يبدأ مضمون الكتاب (لا تعليمات ولا بيانات طبعة أو نشر)
    p0 = next((p for p in range(1, len(pages) + 1) if len(txt_of(p)) >= 3), 0)
    intro = book_intro(b, cat)
    for p in range(first, min(last, len(pages)) + 1):
        if only_p and p not in only_p:
            continue
        tx = txt_of(p)
        if p == p0 and intro: tx = intro + "\n" + tx
        cur = man["pages"].get(str(p))
        if len(tx) < 3:
            man["pages"][str(p)] = {"d": 0, "h": h(tx)}
            continue
        force = bool(item.get("force")) or p in only_p or (p == p0 and cur and cur.get("h") != h(tx)) or bid in [x.strip() for x in os.environ.get("TTS_FORCE", "").split(",")]
        if cur and cur.get("d") and not force and (cur.get("pv", 0) >= PV or not str(voice).startswith("gemini:")) and (cur.get("h") == h(tx) or (os.environ.get("TTS_REFRESH") != "1" and not item.get("refresh"))):
            continue
        blk = [] if item.get("nolint") else lint(tx)[0]
        if blk:  # لا تُرسل إلى الصوت صفحة فيها عيب قراءة معروف (ضوابط ٥ ديسمبر): تُصلح القاعدة أو النص أولًا (tools/tts-lint.py)
            REPORT.append("%s ص%d: لم تُسجَّل — %s" % (bid, p, blk[0][0])); continue
        if item.get("refresh") and cur and cur.get("d") and tk_stale(bid, p, pages[p - 1]):
            REPORT.append("%s ص%d: تُنتظر إعادة تشكيلها بعد تصحيح نصها قبل إعادة تسجيلها" % (bid, p)); continue
        todo.append((p, tx))
    if not todo:
        save_book(man, b, lst, len(pages))
        return True
    ensure_release(tag, "صوتيات: " + man["title"])
    os.makedirs(WORK, exist_ok=True)
    log("%s «%s»: %d صفحة للتحويل بصوت %s" % (bid, man["title"], len(todo), voice))
    sem = asyncio.Semaphore(CONC)
    done = []
    STOP = []

    async def one(p, tx):
        async with sem:
            if left() < 240:
                return
            path = os.path.join(WORK, "p%04d.mp3" % p)
            for attempt in range(5):
                if STOP: return
                try:
                    sents = await speak(tx, voice, rate, path)
                    done.append((p, tx, path, sents))
                    return
                except QuotaOut as e:
                    STOP.append(str(e))
                    why = ("مفتاح ElevenLabs بلا صلاحية تحويل النص إلى صوت (text_to_speech): تُفعَّل من إعدادات المفتاح في حساب ElevenLabs" if re.search(r"missing_permission|missing the permission", str(e))
                           else "مفتاح ElevenLabs غير صالح" if re.search(r"ElevenLabs 401", str(e)) else "حصة الصوت نفدت")
                    log("  توقف «%s»: %s، ويكمل في الجولة التالية بالصوت نفسه (%s)" % (man["title"], why, str(e)[:200])); return
                except Exception as e:
                    log("  ص %d محاولة %d: %s" % (p, attempt + 1, str(e)[:120]))
                    await asyncio.sleep(3 * (attempt + 1))

    BATCH = 40
    for i in range(0, len(todo), BATCH):
        if left() < 300 or STOP:
            break
        done.clear()
        await asyncio.gather(*[one(p, tx) for p, tx in todo[i:i + BATCH]])
        if not done:
            continue
        upload(tag, [d[2] for d in done])
        for p, tx, path, sents in done:
            man["pages"][str(p)] = {"d": mp3_secs(path), "h": h(tx), "s": sents, "pv": PV}
            os.remove(path)
        save_book(man, b, lst, len(pages))
        if (i // BATCH) % 3 == 2 or i + BATCH >= len(todo) or left() < 600:  # حفظ دوري كل ١٢٠ صفحة تقريبًا
            commit("صوتيات المكتبة: «%s» (%d صفحة)" % (man["title"], sum(1 for v in man["pages"].values() if v.get("d"))))
        log("  حُفظت %d صفحة، بقي من الوقت %d دقيقة" % (len(done), left() // 60))
    remaining = [p for p, _ in todo if not (man["pages"].get(str(p)) or {}).get("d")]
    REPORT.append("%s «%s»: %d صفحة مسموعة%s" % (bid, man["title"], sum(1 for v in man["pages"].values() if v.get("d")), (" — بقي %d" % len(remaining)) if remaining else " — اكتمل"))
    return not remaining


def save_book(man, b, lst, total):
    jsave(os.path.join(AUD, man["id"] + ".json"), man)
    ps = man["pages"]
    secs = sum(v.get("d", 0) for v in ps.values()) + sum(r.get("d", 0) for r in man.get("rec", []))
    prev = lst.get(man["id"]) or {}
    old = sum(1 for v in ps.values() if v.get("d") and v.get("pv", 0) < PV)  # صفحات سُجلت بالطريقة القديمة (فيها عبارة التعليمات)
    ok = prev.get("ok", 1) if not prev.get("hold") else (1 if not old else 0)  # المحجوب لإعادة التسجيل يعود منشورًا عند اكتماله
    lst[man["id"]] = {"ok": ok, "n": sum(1 for v in ps.values() if v.get("d")), "of": total, "d": round(secs), "v": man["v"], "vn": VOICES.get(man["v"], man["v"]),
                      "t": man["title"], "a": b.get("authorId", ""), "c": b.get("col", ""), "rec": len(man.get("rec", [])), "upd": time.strftime("%Y-%m-%d"),
                      "ds": [round((ps.get(str(i)) or {}).get("d", 0)) for i in range(1, total + 1)],
                      "rd": [[r.get("f"), round(r.get("d", 0)), r.get("t", "")] for r in man.get("rec", [])]}
    if prev.get("hold") and old: lst[man["id"]]["hold"] = 1
    jsave(os.path.join(AUD, "_list.json"), lst)


def oidc_get(path):
    tok = json.loads(urllib.request.urlopen(urllib.request.Request(os.environ["ACTIONS_ID_TOKEN_REQUEST_URL"] + "&audience=sdsl-library", headers={"Authorization": "bearer " + os.environ["ACTIONS_ID_TOKEN_REQUEST_TOKEN"]}), timeout=20).read())["value"]
    site = os.environ.get("SITE_URL", "https://dawahlibrary.org").rstrip("/")
    return json.loads(urllib.request.urlopen(urllib.request.Request(site + path, headers={"Authorization": "Bearer " + tok}), timeout=30).read())


def rec_book(item, lst):
    """تسجيل بشري رفعه المشرف إلى صندوق الرفع: يُنقل إلى إصدار الكتاب ويُضاف إلى بيانه."""
    bid, r = item["id"], item["rec"]
    b = next((x for x in catalog()["books"] if x["id"] == bid), None)
    if not b:
        REPORT.append("%s: الكتاب غير موجود" % bid)
        return True
    ext = os.path.splitext(r["f"])[1].lower() or ".mp3"
    os.makedirs(WORK, exist_ok=True)
    tmp = os.path.join(WORK, "rec" + ext)
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from storeurl import direct_url, r2_url, r2_push
    url = r2_url(r["f"]) or direct_url(r["f"]) or oidc_get("/api/r2put?f=" + r["f"])["url"]
    with urllib.request.urlopen(url, timeout=900) as s, open(tmp, "wb") as o:
        o.write(s.read())
    tag = "audio-" + bid
    mp = os.path.join(AUD, bid + ".json")
    man = jload(mp, {"id": bid, "v": "", "rel": tag, "pages": {}, "rec": []})
    man["title"] = b.get("setTitle") or b["title"]
    man.setdefault("v", "")
    n = len(man.setdefault("rec", [])) + 1
    name = os.path.join(WORK, "rec%03d%s" % (n, ext))
    os.replace(tmp, name)
    ensure_release(tag, "صوتيات: " + man["title"])
    upload(tag, [name])
    man["rec"].append({"t": r.get("t") or "تسجيل %d" % n, "f": os.path.basename(name), "p": int(r.get("p") or 1), "d": mp3_secs(name), "by": r.get("by", "")})
    os.remove(name)
    sh = shard(bid)
    save_book(man, b, lst, len((sh or {}).get("pages") or []))
    REPORT.append("%s «%s»: أضيف التسجيل «%s»" % (bid, man["title"], man["rec"][-1]["t"]))
    return True


SAMPLE = "بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ، الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ، وَالصَّلَاةُ وَالسَّلَامُ عَلَى رَسُولِ اللَّهِ. أَمَّا بَعْدُ: فَإِنَّ طَلَبَ الْعِلْمِ مِنْ أَفْضَلِ الْقُرُبَاتِ، وَبِهِ يَعْرِفُ الْعَبْدُ رَبَّهُ وَيَعْبُدُهُ عَلَى بَصِيرَةٍ."


async def samples():
    """عينات الأصوات للاختيار في «إدارة الصوتيات»: إصدار audio-voices، ملف لكل صوت معتمد (gemini-Charon.mp3…)."""
    V = jload(os.path.join(AUD, "_voices.json"), {})
    names = ["gemini:" + v[0] for v in V.get("gemini", [])]  # الأصوات المعتمدة فقط؛ أصوات Edge غير معتمدة وأُزيلت من الموقع (قرار المستخدم ٣ ديسمبر ٢٠٢٦)
    have = set()
    r = gh("release", "view", "audio-voices", "-R", REPO, "--json", "assets", check=False)
    if r.returncode == 0:
        have = {a["name"] for a in json.loads(r.stdout).get("assets", [])}
    ensure_release("audio-voices", "عينات أصوات الصوتيات")
    tmp = os.path.join(ROOT, ".voices"); os.makedirs(tmp, exist_ok=True)
    files, done = [], []
    for v in names:
        fn = v.replace(":", "-") + ".mp3"
        if fn in have and os.environ.get("TTS_SAMPLES") != "all":
            continue
        try:
            if v.startswith("gemini:"):
                speak_gemini(SAMPLE, v.split(":", 1)[1], os.path.join(tmp, fn))
            else:
                await speak(SAMPLE, v, "-5%", os.path.join(tmp, fn))
            files.append(os.path.join(tmp, fn)); done.append(v)
        except Exception as e:
            log("عينة", v, "تعذرت:", str(e)[:150])
    if files:
        upload("audio-voices", files)
    log("عينات الأصوات:", len(done), "جديدة من", len(names))


def del_book(it, lst):
    """حذف الكتاب المسموع (من الإدارة): إصداره وملف بيانه وسطره في القائمة؛ ثم إعادة تسجيله (redo) أو استبعاده من التلقائي."""
    bid = it["id"]
    gh("release", "delete", "audio-" + bid, "-R", REPO, "--yes", "--cleanup-tag", check=False)
    p = os.path.join(AUD, bid + ".json")
    if os.path.exists(p):
        os.remove(p)
    lst.pop(bid, None)
    jsave(os.path.join(AUD, "_list.json"), lst)
    sp = os.path.join(AUD, "_settings.json"); st = jload(sp, {}); skip = set(st.get("skip") or [])
    if it.get("redo"):
        skip.discard(bid)
        it.clear(); it.update({"id": bid})  # يبقى في الطابور فيُسجَّل من جديد بالصوت الافتراضي
        REPORT.append("%s: حُذف التسجيل ويُعاد تسجيله" % bid)
        st["skip"] = sorted(skip); jsave(sp, st)
        commit("صوتيات: حذف «%s» لإعادة تسجيله" % bid)
        return False
    skip.add(bid); st["skip"] = sorted(skip); jsave(sp, st)
    REPORT.append("%s: حُذف التسجيل" % bid)
    commit("صوتيات: حذف «%s»" % bid)
    return True


async def main():
    os.makedirs(AUD, exist_ok=True)
    if os.environ.get("TTS_SAMPLES"):
        return await samples()
    global VOICE
    VOICE = jload(os.path.join(AUD, "_settings.json"), {}).get("voice") or VOICE  # الصوت الافتراضي الذي تختاره الإدارة
    ELS.update(jload(os.path.join(AUD, "_settings.json"), {}).get("eleven") or {})
    global TAKHRIJ
    TAKHRIJ = jload(os.path.join(AUD, "_settings.json"), {}).get("takhrij") or TAKHRIJ
    global LEX
    SKIP_AUD.update(jload(os.path.join(AUD, "_settings.json"), {}).get("omit") or {})  # من الإدارة: {"<كتاب>": {"front": 4, "back": 6, "pages": [9]}}
    LEX = [x for x in jload(os.path.join(AUD, "_lexicon.json"), {}).get("words", []) if len(x) == 2 and x[0]]
    global NAMES
    NAMES = [x for x in jload(os.path.join(AUD, "_names.json"), {}).get("words", []) if len(x) == 2 and x[0]]
    qp = os.path.join(AUD, "_queue.json")
    q = jload(qp, {"items": []})
    lst = jload(os.path.join(AUD, "_list.json"), {})
    only = [x for x in os.environ.get("TTS_ONLY", "").split(",") if x.strip()]
    items = q.get("items", [])
    if only:
        vsel = os.environ.get("TTS_VOICE_SEL", "").strip().split(" ")[0]  # اختيار الصوت عند التشغيل اليدوي (62769276): يخص كتب TTS_ONLY وحدها، لا الكتب الجارية ولا الراديو
        if vsel:
            VV = {v[0] for v in jload(os.path.join(AUD, "_voices.json"), {}).get("gemini", [])}
            if not vsel.startswith("gemini:") or vsel.split(":", 1)[1] not in VV: vsel = ""  # لا صوت خارج بنك الأصوات المعتمد
        items = [dict({"id": x}, **({"voice": vsel} if vsel else {})) for x in only] + [i for i in items if i["id"] not in only]
    if os.environ.get("TTS_AUTO") == "1" and not only:  # التحويل التلقائي (قرار المدير ٣١ أكتوبر): كتب مكتبة الدعوة أولًا، الأقصر فالأطول، ثم المختار من المكتبة العامة
        cat = catalog(); have = {i["id"] for i in items}
        pick = set(jload(os.path.join(AUD, "_auto.json"), {}).get("turath") or [])
        skip = set(jload(os.path.join(AUD, "_settings.json"), {}).get("skip") or [])
        cands = [b for b in cat["books"] if b["id"] not in skip and not b.get("hidden") and not b.get("demo") and b.get("type", "book") == "book" and not b.get("vf") and b["id"] not in have
                 and not (b.get("ocr") and (b.get("unrev") or b.get("lite")))  # الأولوية للتدقيق: لا صوت قبل اكتمال مراجعة النص على الصور
                 and ((b.get("col") or "dawah") == "dawah" or b.get("upl") or b["id"] in pick) and not (lst.get(b["id"], {}).get("n") and lst[b["id"]].get("n", 0) >= lst[b["id"]].get("of", 1))]
        cands.sort(key=lambda b: (0 if (b.get("col") or "dawah") == "dawah" else 1, b.get("n") or 9999))
        items += [{"id": b["id"]} for b in cands[:int(os.environ.get("TTS_AUTO_BOOKS", "6"))]]
    if os.environ.get("TTS_REFRESH") == "1":  # الكتب المسموعة التي تغيّر نصها بعد التدقيق
        cb = {b["id"]: b for b in catalog()["books"]}
        unrev = lambda k: bool(cb.get(k, {}).get("ocr") and (cb[k].get("unrev") or cb[k].get("lite")))  # يُنتظر اكتمال مراجعة النص قبل إعادة التسجيل
        items += [{"id": k, "voice": v.get("v")} for k, v in lst.items() if v.get("n") and not unrev(k) and not any(i["id"] == k for i in items)]
    ONLY = set(jload(os.path.join(AUD, "_settings.json"), {}).get("only") or [])  # قصر التسجيل على كتب بعينها (قرار المدير ٧ نوفمبر: تمام المنة وحده)
    if ONLY:
        # ما اختارته الإدارة بنفسها (الطابور أو TTS_ONLY) يُسجَّل دائمًا؛ والقيد يحصر الاختيار التلقائي وحده.
        # (كان القيد يحذف بصمت كل كتاب يختاره المدير للتحويل الصوتي، ١٤ نوفمبر)
        chosen = {i.get("id") for i in q.get("items", [])} | set(only)
        items = [i for i in items if i.get("id") in ONLY or i.get("id") in chosen or i.get("del")]
        cb = {b["id"]: b for b in catalog()["books"]}
        for k in ONLY:  # يُسجَّل بعد اكتمال تدقيق نصه فقط (لا يُسجَّل نص لم يُراجَع على الصور)
            ready = not (cb.get(k, {}).get("ocr") and (cb[k].get("unrev") or cb[k].get("lite")))
            if ready and not any(i.get("id") == k for i in items): items.append({"id": k, "voice": (lst.get(k) or {}).get("v")})
        items = [i for i in items if i.get("del") or i.get("now") or not (cb.get(i["id"], {}).get("ocr") and (cb[i["id"]].get("unrev") or cb[i["id"]].get("lite")))]  # now=1: بطلب المدير دون انتظار التدقيق
    # كل ما يُطلب تحويله صوتيًّا (كتابًا أو مقالًا، من أي قسم) يُجهَّز أولًا: تدقيق النص على الصور، ثم التشكيل، ثم التسجيل (طلب المدير ١٤ نوفمبر)
    cbk = {b["id"]: b for b in catalog()["books"]}
    rr_p, tq_p = os.path.join(ROOT, "data", "review-requests.json"), os.path.join(ROOT, "data", "tashkeel", "_queue.json")
    rr, tq = jload(rr_p, {"items": []}), jload(tq_p, {"items": []})
    tk_list = jload(os.path.join(ROOT, "data", "tashkeel", "_list.json"), {})
    waiting = []
    def prep(it):
        bid = it.get("id")
        if not bid or it.get("del") or it.get("rec") or it.get("now") or it.get("pages") or (lst.get(bid) or {}).get("n"): return True
        b = cbk.get(bid, {})
        if b.get("ocr") and (b.get("unrev") or b.get("lite")):  # النص لم يكتمل تدقيقه: يُقدَّم في طابور التدقيق
            if bid not in rr.setdefault("items", []): rr["items"].insert(0, bid)
            REPORT.append("%s: ينتظر اكتمال تدقيق النص (قُدّم في طابور التدقيق)" % bid); return False
        sh = shard(bid) or {}; pages = sh.get("pages") or []
        txt = " ".join(p for p in pages[:40] if isinstance(p, str))
        letters = len(re.findall(r"[\u0621-\u064A]", txt)); dia = len(re.findall(r"[\u064B-\u0652]", txt))
        t = tk_list.get(bid) or {}
        if b and letters and dia / letters < 0.35 and not (t.get("n") and t.get("n", 0) >= t.get("of", 1)):  # يحتاج تشكيلًا قبل التسجيل
            if not any((x.get("id") if isinstance(x, dict) else x) == bid for x in tq.setdefault("items", [])): tq["items"].insert(0, {"id": bid})
            REPORT.append("%s: يُشكَّل أولًا ثم يُسجَّل (أُضيف إلى طابور التشكيل)" % bid); return False
        return True
    ready_items = []
    for it in items:
        (ready_items if prep(it) else waiting).append(it)
    items = ready_items
    jsave(rr_p, rr); jsave(tq_p, tq)
    left_items = list(waiting)
    for it in items:
        if left() < 300:
            left_items.append(it)
            continue
        try:
            ok = del_book(it, lst) if it.get("del") else rec_book(it, lst) if it.get("rec") else await tts_book(it, lst)
        except Exception as e:
            log("خطأ في", it.get("id"), e)
            REPORT.append("%s: خطأ — %s" % (it.get("id"), str(e)[:160]))
            ok = False
            it["err"] = (it.get("err") or 0) + 1
        if not ok and (it.get("err") or 0) < 4:
            left_items.append(it)
    keep = [i for i in left_items if i.get("id")]
    q["items"] = keep
    jsave(qp, q)
    commit("صوتيات المكتبة: تحديث الطابور")
    rep = "🎧 <b>صوتيات المكتبة</b>\n" + "\n".join(REPORT[:30]) if REPORT else ""
    if rep:
        open(os.path.join(ROOT, ".tts-report.txt"), "w", encoding="utf-8").write(rep)
    log("\n".join(REPORT))


if __name__ == "__main__":
    asyncio.run(main())
