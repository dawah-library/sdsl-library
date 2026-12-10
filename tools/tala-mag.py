#!/usr/bin/env python3
"""مجلة «تحت العشرين» للطلائع — تجهيز مسودة العدد الشهري من مصادر المكتبة (talamag.js يعرضها).

لا ذكاء اصطناعي ولا إعادة صياغة: كل فقرة مقتطف حرفي من كلام مشايخ الدعوة (كتب مكتبة الدعوة، ومقالات صوت السلف وفتاواه،
ومنشوراتهم في data/posts.json) أو من موسوعة آثار السلف (data/athar)، مع الإحالة إلى موضعه. العناوين والأسئلة التفاعلية
(أكمل الوصية، من القائل؟، المسابقة) تُبنى آليًّا من نصوص العدد نفسه، والتحدي واختبر نفسك والاستطلاع من قوالب الموضوع.
موضوع العدد بحسب الشهر الهجري (المواسم أولًا: رجب، شعبان، رمضان، شوال، ذو الحجة، المحرم) وإلا بالتناوب.

الاستخدام:  python3 tools/tala-mag.py            ← مسودة لعدد الشهر الهجري الحالي إن لم يوجد
            python3 tools/tala-mag.py --force    ← مسودة جديدة ولو وُجد عدد للشهر (لا يمس المنشور)
            python3 tools/tala-mag.py --theme ilm ← موضوع بعينه
المسودة st=draft لا تظهر للطلائع حتى تعتمدها الإدارة من صفحة العدد (#/talaea/mag?n=...)."""
import json, os, re, sys, glob, datetime, random, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = lambda *p: os.path.join(ROOT, "data", *p)
J = lambda p, d=None: json.load(open(p, encoding="utf-8")) if os.path.exists(p) else d
AR = lambda n: str(n).translate(str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩"))
HM = ["المحرم", "صفر", "ربيع الأول", "ربيع الآخر", "جمادى الأولى", "جمادى الآخرة", "رجب", "شعبان", "رمضان", "شوال", "ذو القعدة", "ذو الحجة"]
GM = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"]
FIQH = r"مهر|المهر|الطلاق|الزكاة|يجوز|لا بأس|الوصي|أوصى|الحيض|الحائض|البيع|يبايع|الربا|العبد|المملوك|أمة|مكاتب|السلاح|الغزو|الإمارة|يغتسل|الغسل|الدية|الحد|القتال|الولاء|السلطان|الفيء|الخيل|صدقة الفطر|العصير|يغل|الفرائض|المهدي|الوليمة|شعرك|نار قليلة|\(\s*\d|000"
MORAL = r"العلم|القلب|النفس|الدنيا|الآخرة|الصبر|اللسان|الحياء|الصدق|أخيه|الأخ|الصاحب|الجليس|الوقت|العمل|الله|الجنة|التقوى|الخير|الحلم|الغضب|الهوى|تعلموا|حاسبوا|الموت|العمر|الشباب"
YOUTH = r"شباب|الشاب|الشابة|الفتاة|فتاة|الطلاب|الطالب|طالبة|أبناء|الأبناء|الناشئ|النشء|المراهق|الامتحان|المذاكرة|الدراسة|الجامعة|المدرسة"

def hijri(d):
    """التقويم الهجري الجدولي (تقريبي بيوم)، يكفي لتسمية الشهر."""
    jd = d.toordinal() + 1721425 - 1948440 + 10632
    n = (jd - 1) // 10631; jd = jd - 10631 * n + 354
    j = ((10985 - jd) // 5316) * ((50 * jd) // 17719) + (jd // 5670) * ((43 * jd) // 15238)
    jd = jd - ((30 - j) // 15) * ((17719 * j) // 50) - (j // 16) * ((15238 * j) // 43) + 29
    m = (24 * jd) // 709; return 30 * n + j - 30, m, jd - (709 * m) // 24

# الموضوعات: kw كلمات المطابقة، ath أبواب موسوعة الآثار، وقوالب الفقرات التفاعلية
THEMES = {
 "rajab": dict(m=7, theme="رجب: موسم الزرع", sub="الاستعداد لرمضان من الآن", ic="🌱", pal=["#16a34a", "#0ea5a4", "#ffd166", "#ff6b6b"], kw=r"رجب|الأشهر الحرم|الاستعداد لرمضان|التوبة", ath=["ibadat", "qulub"],
   ch=["الأسبوع ١: توبة صادقة وترك معصية واحدة", "الأسبوع ٢: ورد يومي من القرآن لا ينقطع", "الأسبوع ٣: صيام يوم تطوعًا", "الأسبوع ٤: صدقة ولو قليلة وبرّ بالوالدين"]),
 "shaban": dict(m=8, theme="شعبان: شهر السقي", sub="تمرين قبل السباق الكبير", ic="💧", pal=["#0ea5a4", "#3a86ff", "#ffd166", "#06d6a0"], kw=r"شعبان|رمضان|الصيام|الاستعداد", ath=["ibadat"],
   ch=["صم يومين من شعبان", "اختم نصف جزء يوميًّا", "اكتب خطتك لرمضان", "قلّل ساعات الهاتف إلى النصف"]),
 "ramadan": dict(m=9, theme="رمضان: شهر الانتصار على النفس", sub="صيام وقيام وقرآن", ic="🌙", pal=["#3a0ca3", "#7c3aed", "#ffd166", "#06d6a0"], kw=r"رمضان|الصيام|القيام|القرآن|ليلة القدر", ath=["ibadat", "qulub"],
   ch=["صلاة التراويح كل ليلة", "ختمة في الشهر", "إفطار صائم", "الاعتكاف أو إحياء العشر الأواخر"]),
 "shawwal": dict(m=10, theme="الثبات بعد رمضان", sub="كن ربانيًّا لا رمضانيًّا", ic="⚓", pal=["#0f766e", "#3a86ff", "#ffd166", "#ff6b6b"], kw=r"الثبات|الاستقامة|بعد رمضان|ست من شوال", ath=["qulub", "himma"],
   ch=["صيام الست من شوال", "المحافظة على ورد القرآن", "صلاة الوتر كل ليلة", "صحبة صالحة تعينك"]),
 "hijja": dict(m=12, theme="عشر ذي الحجة: أفضل الأيام", sub="ذكر وصيام وأضحية", ic="🕋", pal=["#b45309", "#16a34a", "#ffd166", "#3a86ff"], kw=r"ذي الحجة|العشر|عرفة|الأضحية|الحج|التكبير", ath=["ibadat"],
   ch=["التكبير في الأيام العشر", "صيام يوم عرفة", "صدقة أو مساعدة في الأضحية", "حفظ دعاء ودعاء عرفة"]),
 "muharram": dict(m=1, theme="عام جديد وهمة جديدة", sub="الهجرة وعاشوراء ومحاسبة النفس", ic="🗓️", pal=["#1d4ed8", "#e0559b", "#ffd166", "#06d6a0"], kw=r"الهجرة|عاشوراء|المحرم|محاسبة|العام الجديد", ath=["himma", "qulub"],
   ch=["اكتب أهدافك للعام", "صيام تاسوعاء وعاشوراء", "اقرأ قصة الهجرة", "حاسب نفسك كل ليلة"]),
 "himma": dict(theme="همّة لا تعرف المستحيل", sub="الوقت والطموح والجد", ic="🚀", pal=["#5b2ee5", "#ff6b6b", "#ffd166", "#06d6a0"], kw=r"الهمة|همة|الوقت|الطموح|الجد|الكسل|التسويف", ath=["himma", "ilm"],
   ch=["نم مبكرًا واستيقظ للفجر", "ساعة إنجاز يوميًّا بلا هاتف", "اقرأ ٢٠ صفحة من كتاب نافع أسبوعيًّا", "أنجز مهمة أجّلتها طويلًا"]),
 "ilm": dict(theme="طالب العلم الصغير", sub="العلم قبل القول والعمل", ic="📚", pal=["#3a86ff", "#5b2ee5", "#ffd166", "#06d6a0"], kw=r"طلب العلم|طالب العلم|العلم|التعلم|المذاكرة", ath=["ilm"],
   ch=["احضر درسًا علميًّا أسبوعيًّا", "احفظ حديثًا كل أسبوع", "اقرأ في كتاب «البداية» درسًا", "علّم غيرك ما تعلمت"]),
 "suhba": dict(theme="قل لي من تصاحب", sub="الصحبة الصالحة والقدوة", ic="🤝", pal=["#ea580c", "#e0559b", "#ffd166", "#3a86ff"], kw=r"الصحبة|الصاحب|الصديق|الرفقة|الجليس|القدوة", ath=["akhlaq"],
   ch=["زر صديقًا صالحًا", "ادعُ لأصدقائك بأسمائهم", "اترك مجلسًا فيه غيبة", "شارك صديقك في عمل خير"]),
 "birr": dict(theme="بر الوالدين: طريقك إلى الجنة", sub="البر والإحسان في البيت", ic="🏡", pal=["#e0559b", "#7c3aed", "#ffd166", "#06d6a0"], kw=r"بر الوالدين|الوالدين|الأم|الأب|البر|العقوق", ath=["akhlaq"],
   ch=["قبّل يد والديك كل يوم", "ساعد في عمل منزلي دون طلب", "ادعُ لوالديك في سجودك", "اترك الجدال مع والديك أسبوعًا"]),
 "haya": dict(theme="الحياء زينة", sub="العفة وغض البصر وحفظ اللسان", ic="🌿", pal=["#16a34a", "#0ea5a4", "#ffd166", "#e0559b"], kw=r"الحياء|العفة|غض البصر|اللسان|الفتنة|الشهوات", ath=["akhlaq", "qulub"],
   ch=["غض البصر عن كل محرم", "حفظ اللسان من الغيبة", "تنقية الهاتف من كل ما لا يرضي الله", "الإكثار من الصيام"]),
 "hawiya": dict(theme="أنا مسلم وأفتخر", sub="الهوية والاعتزاز بالدين", ic="🛡️", pal=["#1d4ed8", "#16a34a", "#ffd166", "#ff6b6b"], kw=r"الهوية|الاعتزاز|العزة|التقليد|التشبه|الغرب", ath=["sunna", "aqeeda"],
   ch=["تعلم معنى الولاء والبراء من قضايا الفرقان", "ترك التشبه في اللباس أو الكلام", "اقرأ سيرة صحابي شاب", "انشر خيرًا بلغة راقية"]),
 "tawasul": dict(theme="الشاشة الصغيرة والعمر الكبير", sub="وسائل التواصل بين النفع والضرر", ic="📱", pal=["#7c3aed", "#3a86ff", "#ffd166", "#ff6b6b"], kw=r"وسائل التواصل|الإنترنت|الهاتف|الجوال|الألعاب|فيس|المواقع", ath=["himma", "akhlaq"],
   ch=["ساعة بلا هاتف قبل النوم", "احذف تطبيقًا يضيع وقتك", "انشر فائدة واحدة يوميًّا", "يوم كامل بلا ألعاب"]),
 "ikhlas": dict(theme="لمن تعمل؟", sub="الإخلاص وتصحيح النية", ic="💎", pal=["#0ea5a4", "#7c3aed", "#ffd166", "#ff6b6b"], kw=r"الإخلاص|النية|الرياء|السمعة|إخلاص", ath=["qulub", "ilm"],
   ch=["اكتب نيتك قبل كل عمل", "عمل خفي لا يعلمه أحد", "دعاء «اللهم إني أعوذ بك أن أشرك بك وأنا أعلم»", "راجع نيتك في الدراسة"]),
}
ROTA = ["himma", "suhba", "ilm", "birr", "haya", "tawasul", "hawiya", "ikhlas"]
SELF = ["أصلي الفجر في وقتها", "أعرف ماذا سأفعل غدًا قبل أن أنام", "أقرأ وِردًا من القرآن كل يوم", "أترك الهاتف وقت المذاكرة", "أنهي ما أبدؤه ولا أؤجله", "أحفظ شيئًا جديدًا كل أسبوع"]
POLL = {"tawasul": ("ما أكثر تطبيق يأخذ وقتك؟", ["فيديوهات قصيرة", "ألعاب", "محادثات", "أخبار ومنشورات"]),
        "suhba": ("ما أهم صفة في الصديق؟", ["يعينني على الطاعة", "يصدقني النصيحة", "يحفظ سري", "يشاركني الهواية"])}
POLL_DEF = ("ما أكثر ما يسرق وقتك؟", ["الهاتف ومواقع التواصل", "الألعاب الإلكترونية", "السهر بلا فائدة", "التأجيل والتسويف"])

def W(kw):
    """كلمات كاملة مع السوابق واللواحق الشائعة: «الأم» لا تطابق «الأمانة» ولا «الأمة»."""
    ts = [re.sub(r"^ال", "", t) for t in kw.split("|") if t]
    return r"(?<!\w)[وفبلك]?(?:ال)?(?:" + "|".join(ts) + r")(?:ه|ها|هم|هما|ي|ك|كم|نا|ين|ان|ون|ات|ة|تي|تك)?(?!\w)"
GIRL = r"الفتاة|فتاة|أختي|الفتيات|ابنتي|المسلمة|يا بنيتي"
BOY = r"شباب|الشاب|الفتيان|ابني|يا بني|الفتى|الطلاب|الطالب"
NOAGE = r"الزواج|زوج|الطلاق|الميراث|الوريث|الحيض|النكاح|الخطبة|المهر|الحمل|الرضاع|عقارب|حادث|السيارة"
def clean(t): return re.sub(r"[ \t]+", " ", re.sub(r"\(\d+\)", "", t or "")).strip()
def score(t, kw): return len(re.findall(kw, t)) * 3 + len(re.findall(YOUTH, t))

# ---------- الفقرات الثابتة في كل عدد (طلب المدير، ٢٩ نوفمبر): آية وهداية، تغريدات، صورة وتعليق، طرائف ----------
FIXED = ["kalima", "ayah", "allamani", "manshurat", "tweets", "fatwa", "sura", "faiz", "tarif", "shahr"]  # ترتيبها في أول العدد، ثم فقرات الشهر المستجدة
def blk_ayah(used, kw, rnd):
    """آية وهداية: من هدايات القرآن (data/hidayat، بنص تفسير السعدي) ونص الآية من مصحف المكتبة."""
    Q = J(D("quran", "quran-tash.json"))["suras"]; QN = J(D("quran", "quran.json"))["suras"]; C = []
    for fn in glob.glob(D("hidayat", "[0-9]*.json")):
        s_ = int(os.path.basename(fn)[:-5])
        for a_, L in (J(fn, {}) or {}).get("a", {}).items():
            for h in L:
                k = "ayah:%d:%s" % (s_, a_)
                if k in used or not h.get("t"): continue
                C.append((2 * len(re.findall(kw, h["t"] + " " + h.get("q", ""))) + rnd.random(), s_, int(a_), h))
    if not C: return None
    _, s_, a_, h = max(C, key=lambda x: x[0]); used.add("ayah:%d:%d" % (s_, a_))
    t = Q[s_ - 1]["ayat"][a_ - 1].replace("\ufeff", ""); su = QN[s_ - 1]
    if a_ == 1 and s_ not in (1, 9): t = re.sub(r"^بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ\s*", "", t)
    return {"t": "ayah", "id": "ayah", "title": "آية وهداية", "ic": "🌿", "txt": "﴿" + t.strip() + "﴾", "ref": "[%s: %s]" % (re.sub(r"^سورة\s+", "", re.sub(r"[\u064B-\u0652\u0670]", "", su["name"])), AR(a_)),
            "hid": h["t"], "q": h.get("q", ""), "by": "تفسير السعدي" if h.get("s") == "saddi" else "", "src": {"l": "الآية وتفسيرها في مصحف المكتبة", "u": "#/mushaf/%d?a=%d" % (s_, a_)}}
def blk_tweets(used, AU, dawah, today):
    """تغريدات: كلمات قصيرة من منشورات مشايخ الدعوة (حتى ٣٠٠ حرف)، الأحدث أولًا."""
    lim = (today - datetime.timedelta(days=90)).isoformat()
    P = [p for p in J(D("posts.json"))["items"] if p.get("authorId") in dawah and p["id"] not in used and 60 <= len(p.get("text", "").strip()) <= 300 and p.get("date", "") >= lim
         and not re.search(r"https?://|حزب|انتخاب|مرشح|سمير مصطفى|" + NOAGE + "|" + FIQH, p["text"])]
    P.sort(key=lambda p: p["date"], reverse=True); out = []; seen = set()
    for p in P:
        if p["authorId"] in seen: continue
        seen.add(p["authorId"]); out.append(p); used.add(p["id"])
        if len(out) == 4: break
    return {"t": "tweets", "id": "tweets", "title": "تغريدات", "ic": "🕊️", "lead": "كلمات قصيرة غرّد بها مشايخنا", "items": [{"txt": p["text"].strip(), "by": AU[p["authorId"]]["name"], "date": p["date"], "u": "#/post/" + p["id"]} for p in out]} if out else None
def blk_photo(used, rnd):
    """صورة وتعليق: صورة لم تُستعمل من data/tala-mag/photos.json، يعلّق عليها الأعضاء وتختار الإدارة أفضل تعليق."""
    P = [x for x in (J(D("tala-mag", "photos.json"), {}) or {}).get("items", []) if not x.get("used") and "photo:" + x["id"] not in used]
    if not P: P = [x for x in (J(D("tala-mag", "photos.json"), {}) or {}).get("items", [])]
    if not P: return None
    x = rnd.choice(P); used.add("photo:" + x["id"])
    return {"t": "photoc", "id": "sura", "title": "صورة وتعليق", "ic": "📸", "img": x["src"], "q": x.get("q", ""), "open": True}
def blk_tarif(used, rnd):
    """طرائف: موقف منتقى من data/tala-mag/tarif.json (من «الأذكياء» لابن الجوزي بلفظه) لم يُستعمل. النص الكامل للكتاب لا تُنتقى منه آليًّا لأن مواقفه متصلة بلا تنقيط وفيها ما لا يناسب السن."""
    P = [x for x in (J(D("tala-mag", "tarif.json"), {}) or {}).get("items", []) if not x.get("used") and "tarif:" + x["id"] not in used]
    if not P: return None
    x = rnd.choice(P); used.add("tarif:" + x["id"])
    return {"t": "rukn", "id": "tarif", "title": "طرائف", "ic": "😄", "txt": x["txt"], "src": {"l": "الأذكياء لابن الجوزي، ص %s" % AR(x["p"]), "u": "#/book/adhkiya/%d" % x["p"]}}
def blk_pools(used, hm, rnd):
    """فقرات من مخازن data/tala-mag/pools.json (منقولة من الأعداد الورقية ويضيف إليها المشرف): حدث في مثل هذا الشهر بالشهر الهجري،
    وفقرتان متجددتان بالتناوب من: أسماء الله الحسنى، سنن مهجورة، صحابي تحت العشرين، قطوف شعرية."""
    P = J(D("tala-mag", "pools.json"), {}) or {}; out = []
    ok = lambda k, x: not x.get("used") and "%s:%s" % (k, x["id"]) not in used
    ev = [x for x in P.get("events", {}).get("items", []) if x.get("m") == hm and ok("ev", x)]
    if ev:
        for x in ev: used.add("ev:" + x["id"])
        out.append({"t": "rukn", "id": "shahr", "title": "حدث في مثل هذا الشهر", "ic": "🗓️", "txt": "\n".join("!!%s!!\n%s" % (x["d"], x["txt"]) for x in ev)})
    K = [("asmaa", "أسماء الله الحسنى", "✨"), ("sunan", "سنن مهجورة", "🚪"), ("sahabi", "صحابي تحت العشرين", "⚔️"), ("shiir", "قطوف شعرية", "📜")]
    rnd.shuffle(K); n = 0
    for k, t, ic in K:
        C = [x for x in P.get(k, {}).get("items", []) if ok(k, x)]
        if not C or n == 2: continue
        x = rnd.choice(C); used.add("%s:%s" % (k, x["id"])); n += 1
        out.append({"t": "rukn", "id": k, "title": t + (": " + x["n"] if x.get("n") else ""), "ic": ic, "txt": ("{{%s}}" % x["txt"].replace("\n", "}}\n{{")) if k == "shiir" else x["txt"]})
    return out
def blk_faiz(IX):
    """التعليق الفائز: أفضل تعليق اختاره المشرف في «صورة وتعليق» بالعدد الشهري السابق، كما كانت المجلة الورقية تنشره في العدد التالي."""
    M = sorted([x for x in IX.get("issues", []) if not x.get("arc") and x.get("st") == "ok"], key=lambda x: -x["n"])
    for x in M[:1]:
        I = J(D("tala-mag", "%d.json" % x["n"]), {}) or {}
        b = next((b for b in I.get("blocks", []) if b.get("t") == "photoc" and b.get("best")), None)
        if b: return dict(b, id="faiz", title="التعليق الفائز في العدد الماضي", ic="🏆", open=False, q=b.get("q", ""))
    return None
def order(B):
    rank = {k: i for i, k in enumerate(FIXED)}
    return sorted(B, key=lambda b: (rank.get(b["id"], len(FIXED)), B.index(b)))
def fixed_all(B, used, kw, rnd, AU, dawah, today):
    have = {b["id"] for b in B}
    for k, fn in [("ayah", lambda: blk_ayah(used, kw, rnd)), ("tweets", lambda: blk_tweets(used, AU, dawah, today)), ("sura", lambda: blk_photo(used, rnd)), ("tarif", lambda: blk_tarif(used, rnd))]:
        if k not in have:
            b = fn()
            if b: B.append(b)
    return order(B)

# ======================================================================================================
# (طلب المدير، ٢٩ نوفمبر) المجلة متجددة تفاعلية دقيقة: خطة المحرر (data/tala-mag/plan.json)، والسلاسل العلمية المتدرجة،
# ولمسة إبداعية (عنوان جاذب ومدخل بأسلوب الشباب) بالذكاء الاصطناعي مع بقاء النصوص الشرعية بلفظ مصادرها،
# وتصفية منشورات المشايخ غير التربوية، وطلبات «بديل» لكل فقرة، وطلبات «ولّد الآن»، وبنك صفحة المجلة على فيسبوك.
# ======================================================================================================
PLANP, REQP, FBP, CACHEP = D("tala-mag", "plan.json"), D("tala-mag", "requests.json"), D("tala-mag", "fb.json"), D("tala-mag", "ai-cache.json")
FB_SRC = "fb-ta7tel20"
DROP = ["rihla", "raik", "self", "kitab", "alqail", "akmil", "shabab", "fatayat", "shiir", "sunan", "asmaa", "sahabi", "hadath", "salaf"]  # ما يُحذف أولًا إن زاد العدد على المطلوب
_AI = [None]
def ai(prompt):
    """Gemini بمفاتيح خدمات الكتب (tashjir.gemini) إن وُجدت؛ وبلا مفاتيح يرجع None وتبقى المسودة بلا لمسة."""
    if not any(k.startswith("GEMINI_API_KEY") for k in os.environ): return None
    if _AI[0] is None:
        try:
            sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import os as _kr; _kr.environ.setdefault("TJ_KEY_ROLE", "tala"); import tashjir; _AI[0] = tashjir.gemini
        except Exception as e:
            print("تعذر تحميل Gemini:", e); _AI[0] = False
    if not _AI[0]: return None
    try: return _AI[0](prompt)
    except Exception as e: print("Gemini:", e); return None
def jw(p, o): json.dump(o, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=1)

def edu_ok(items):
    """يصنّف المنشورات: هل هي توجيه تربوي أو علمي يصلح للشباب؟ (لا: التحيات والمنشورات الشخصية والسياسة والإعلانات والنعي).
    النتيجة تُحفظ في ai-cache.json فلا يُسأل عن المنشور مرتين. بلا مفاتيح: قاعدة لفظية."""
    C = J(CACHEP, {}) or {}; ed = C.setdefault("edu", {}); todo = [p for p in items if p["id"] not in ed]
    bad = r"سمير مصطف|محكمة|فاجعة|مباريات|الخبر كاذب|الإعلان عن|إطلاق|بالحرق|صباح الخير|مساء الخير|صباح النور|جمعة مباركة|كل عام وأنتم|عيد مبارك|تقبل الله منا|البقاء لله|إنا لله وإنا إليه راجعون|نعي|توفي|وفاة|ندوة|لقاء|محاضرة|بث مباشر|انتخاب|مرشح|حزب|مباراة|يسعدني|أشكر|شكرا"
    for k in range(0, len(todo), 25):
        part = todo[k:k + 25]
        r = ai("أنت محرر مجلة إسلامية للشباب (١٢–٢٠ سنة). لكل منشور مما يلي قرر: هل هو توجيه تربوي أو فائدة علمية أو نصيحة تنفع الشباب؟ "
               "أجب false للتحيات (صباح الخير…)، والمنشورات الشخصية، والتهاني والتعازي، والإعلان عن دروس أو لقاءات، والسياسة والانتخابات، والجدل مع أشخاص بأعيانهم، وما لا يناسب السن.\n"
               "أخرج JSON فقط: {\"r\": {\"<id>\": true|false}}\n\n" + "\n\n".join("[%s] %s" % (p["id"], p["text"][:700]) for p in part))
        rr = (r or {}).get("r", {}) if isinstance(r, dict) else {}
        for p in part:
            ed[p["id"]] = bool(rr[p["id"]]) if p["id"] in rr else not re.search(bad, p["text"])
    jw(CACHEP, C)
    return [p for p in items if ed.get(p["id"])]

def polish(B, theme, avoid):
    """لمسة إبداعية: عنوان جاذب (hl) ومدخل قصير (hook) بأسلوب يناسب الشباب لكل فقرة نصية، دون مساس بالنص المنقول.
    avoid: عناوين سبقت (أعداد سابقة وصفحة المجلة على فيسبوك) لئلا تتكرر."""
    T = [b for b in B if b.get("t") in ("edit", "art", "event", "rukn", "fatwa", "series", "shaykh", "quotes", "tweets", "ayah", "hadith", "tips", "ask", "cards", "profile", "book") and not b.get("hl")]
    if not T: return B
    def txt(b):
        if b.get("txt"): return b["txt"]
        if b.get("q") and b.get("a"): return b["q"] + "\n" + b["a"]
        return " / ".join((x.get("txt") or x.get("q") or x.get("h") or "") if isinstance(x, dict) else str(x) for x in (b.get("items") or b.get("fields") or [])[:4])
    r = ai("أنت محرر مبدع لمجلة «تحت العشرين» الإسلامية السلفية للشباب (١٢–٢٠ سنة)، موضوع العدد: «%s». لكل فقرة مما يلي اكتب:\n"
           "- hl: عنوانًا جاذبًا قصيرًا (٢–٦ كلمات) بأسلوب شبابي مشوّق، فصيح أو قريب من الفصحى، بلا مبالغة ولا عامية مبتذلة.\n"
           "- hook: جملة مدخل واحدة (حتى ٢٥ كلمة) تشد القارئ الشاب وتربط الفقرة بحياته.\n"
           "قواعد ملزمة: لا تنسب قولًا لأحد، ولا تذكر آية ولا حديثًا ولا حكمًا شرعيًا من عندك، ولا تخالف مضمون الفقرة، ولا تكرر هذه العناوين السابقة: %s\n"
           "أخرج JSON فقط: {\"r\": [{\"id\": \"…\", \"hl\": \"…\", \"hook\": \"…\"}]}\n\n" % (theme, "، ".join(list(avoid)[-80:]))
           + "\n\n".join("[%s] (%s) %s" % (b["id"], b.get("title", ""), txt(b)[:900]) for b in T))
    for x in ((r or {}).get("r", []) if isinstance(r, dict) else []):
        b = next((b for b in T if b["id"] == x.get("id")), None)
        if b and x.get("hl"): b["hl"] = str(x["hl"])[:60]; b["hook"] = str(x.get("hook", ""))[:220]
    return B

def toc_top(bk):
    T = bk.get("toc") or []
    if not T: return []
    lv = min((t.get("l", 1) for t in T), default=1)
    return [t for t in T if t.get("l", 1) == lv]

class Ctx:
    """سياق بناء العدد: كل فقرة لها دالة بمعرّفها، فيُعاد بناء الفقرة وحدها عند طلب «بديل»."""
    def __init__(s, th, hm, iid, IX, plan, today):
        s.cat = J(D("catalog.json")); s.AU = {x["id"]: x for x in s.cat["authors"]}; s.dawah = {k for k, v in s.AU.items() if v.get("col") == "dawah"}
        s.IX, s.plan, s.today, s.hm, s.iid, s.th = IX, plan, today, hm, iid, th
        s.used = set(IX.get("used", [])); s.TH = THEMES[th]; nx = plan.get("next") or {}
        extra = "|".join(re.escape(w) for w in re.findall(r"[ء-ي]{4,}", " ".join([nx.get("theme", "")] + nx.get("topics", [])))[:12])
        s.kw = W(s.TH["kw"] + ("|" + extra if extra else "")); s.YW = W(YOUTH); s.rnd = random.Random(iid + str(len(s.used)))
        s.arts = [x for x in J(D("articles", "index.json"))["items"] if x["id"].startswith("sv") and (x.get("a") in s.dawah or x.get("a") == "a8")]
        s.QS = []; s._posts = None
    # --- أدوات ---
    def name(s, a): return s.AU.get(a, {}).get("name", "")
    def body(s, x):
        d = J(D("articles", x["f"] + ".json"), {}) or {}; return "\n".join((d.get(x["id"]) or {}).get("pages", []))
    def excerpt(s, t, lim=1100):
        t = re.sub(r"^.*?أما بعد[؛,،]?\s*\n?", "", t, count=1, flags=re.S); out = []
        for p in t.split("\n"):
            p = p.strip()
            if p: out.append(p)
            if sum(map(len, out)) > lim: break
        return "\n".join(out)
    def pick(s, cond, kwx=None):
        kwx = kwx or s.kw
        C = [x for x in s.arts if x["id"] not in s.used and cond(x) and re.search(kwx, x["t"]) and not re.search(NOAGE, x["t"]) and not re.search(r"\((?:[2-9]|\d\d)\)", x["t"])]
        C.sort(key=lambda x: (-len(re.findall(kwx, x["t"])) - len(re.findall(s.YW, x["t"])), -(int(x["id"][2:]) if x["id"][2:].isdigit() else 0)))
        for x in C[:20]:
            t = s.body(x)
            if len(t) > 300 and not re.search(NOAGE, t[:1500]): s.used.add(x["id"]); return x, t
        return None, ""
    isf = staticmethod(lambda x: x.get("tp", "").startswith("st") or "?" in x["t"] or "؟" in x["t"])
    def posts(s, days=60, lo=150, hi=1300, youth=True):
        P = [p for p in J(D("posts.json"))["items"] if p.get("authorId") in s.dawah and p.get("date", "") >= (s.today - datetime.timedelta(days=days)).isoformat() and lo <= len(p.get("text", "").strip()) <= hi
             and p["id"] not in s.used and not re.search(r"https?://|حزب|انتخاب|مرشح|سمير مصطفى|" + FIQH, p["text"]) and not re.search(NOAGE, p["text"]) and (not youth or re.search(s.YW, p["text"]) or re.search(s.kw, p["text"]))]
        P = edu_ok(P)  # يستبعد «صباح الخير» والمنشورات الشخصية وغير التربوية
        P.sort(key=lambda p: (2 * len(re.findall(s.kw, p["text"])) + len(re.findall(s.YW, p["text"])), p["date"]), reverse=True)
        return P
    # --- الفقرات ---
    def b_kalima(s):
        best = None
        for b in s.cat["books"]:
            if b.get("col") != "dawah" or b.get("type") != "book" or b.get("hidden"): continue
            bk = J(D("books", b["id"] + ".json"))
            if not bk: continue
            for i, pg in enumerate(bk.get("pages", [])):
                for para in pg.split("\n"):
                    p = clean(para)
                    if not (220 <= len(p) <= 900) or p.startswith("#") or "..." in p or re.search(NOAGE, p) or not re.search(s.kw, p): continue
                    ref = "%s:%d" % (b["id"], i + 1)
                    if ref in s.used: continue
                    sc = 2 * len(re.findall(s.kw, p)) + len(re.findall(s.YW, p)) + (2 if re.search(r"يا شباب|أيها الشاب|أخي|أختي|ينبغي|احرص|عليك أن|فاحرص", p) else 0) + (3 if re.search(r"ترب|همة|شباب|الفتيان|السيرة", b["title"]) else 0) + s.rnd.random()
                    if sc >= 4 and (not best or sc > best[0]): best = (sc, p, b, i + 1, ref)
        if not best: return None
        _, p, b, pg, ref = best; s.used.add(ref)
        return {"t": "edit", "id": "kalima", "title": "كلمة العدد", "ic": "✍️", "txt": p, "by": s.name(b.get("authorId")), "src": {"l": "%s، ص %s" % (b["title"], AR(pg)), "u": "#/book/%s/%d" % (b["id"], pg)}}
    def b_salaf(s):
        Q = []
        for t in s.TH["ath"] + ["himma", "ilm", "akhlaq"]:
            for x in (J(D("athar", t + ".json"), {}) or {}).get("items", []):
                q = x.get("q", "")
                if not (35 <= len(q) <= 170) or x["id"] in s.used or re.search(FIQH, q) or re.match(r"(أنس|والذي|أويس|قال|فقال|عن|إن هذا|هذا|ذاك)\b", q): continue
                x["_s"] = 5 * len(re.findall(s.kw, q)) + 3 * bool(re.search(s.kw, x.get("t", ""))) + (len(re.findall(MORAL, q)) if t in s.TH["ath"] else 0)
                if x["_s"] >= 3: Q.append(x)
        Q.sort(key=lambda x: (-x["_s"], s.rnd.random())); seen = set(); s.QS = []
        for x in Q:
            if x["w"] in seen: continue
            seen.add(x["w"]); s.QS.append(x)
            if len(s.QS) == 6: break
        for x in s.QS: s.used.add(x["id"])
        if not s.QS: return None
        return {"t": "quotes", "id": "salaf", "title": "من وصايا السلف", "ic": "📜", "lead": "كلمات قصيرة قالها الصحابة والتابعون، احفظ منها واحدة كل أسبوع",
                "items": [{"q": x["q"], "w": x["w"], "id": x["id"], "src": {"l": "موسوعة آثار السلف" + (" — " + x["r"]["l"] if x["r"].get("l") else ""), "u": "#/book/%s/%s" % (x["r"]["b"], x["r"]["p"])}} for x in s.QS],
                "more": {"l": "المزيد في موسوعة آثار السلف", "u": "#/athar/t/" + s.TH["ath"][0]}}
    def b_maqal(s):
        x, t = s.pick(lambda x: x.get("tp") in ("at9", "at5", "at3", "at10", "at7", "at15") and not s.isf(x))
        return {"t": "art", "id": "maqal", "title": "مقال العدد: " + x["t"], "ic": "📰", "txt": s.excerpt(t), "by": s.name(x["a"]), "src": {"l": x["t"] + " (صوت السلف)", "u": "#/book/" + x["id"]}} if x else None
    def b_fatwa(s, q=None):
        for kwx in ([W("|".join(re.findall(r"[ء-ي]{4,}", q)[:8]))] if q else []) + [s.YW, None]:
            x, t = s.pick(s.isf, kwx)
            if x and "الجواب" in t:
                qq, aa = t.split("الجواب", 1); qq = re.sub(r"^\s*السؤال\s*:?", "", qq).strip(); aa = s.excerpt(aa.lstrip(":\n "), 700)
                if len(qq) < 700: return {"t": "fatwa", "id": "fatwa", "title": "فتاوى تحت العشرين", "ic": "🙋", "q": qq, "a": aa, "by": s.name(x["a"]), "src": {"l": x["t"], "u": "#/book/" + x["id"]}}
        return None
    def b_hadath(s):
        P = s.posts(45)
        if not P: return None
        e = P[0]; s.used.add(e["id"])
        return {"t": "event", "id": "hadath", "title": "حدث وتعليق", "ic": "🗞️", "lead": "من أحدث ما كتبه مشايخنا في شأن يهم الشباب:", "txt": e["text"].strip(), "by": s.name(e["authorId"]), "date": e["date"], "src": {"l": "من منشورات الشيخ", "u": "#/post/" + e["id"]}, "ask": "ناقش مع أصدقائك: ما الذي تستطيع فعله أنت في هذا الأمر؟"}
    def b_allamani(s):
        items = []; q = (s.plan.get("next") or {}).get("quote") or {}
        if q.get("txt"): items.append({"txt": q["txt"].strip(), "by": q.get("by", "")})  # مقولة الشيخ التي حددها المحرر
        P = s.posts(60, 80, 700, youth=False)[:3 - len(items)]
        for p in P: s.used.add(p["id"])
        items += [{"txt": p["text"].strip(), "by": s.name(p["authorId"]), "date": p["date"], "u": "#/post/" + p["id"]} for p in sorted(P, key=lambda p: len(p["text"]))]
        return {"t": "shaykh", "id": "allamani", "title": "علمني شيخي", "ic": "🎓", "lead": "نصائح مشايخنا، كأنها رسالة إليك", "items": items} if items else None
    def b_tweets(s):
        P = [p for p in s.posts(90, 60, 300, youth=False)]; out = []; seen = set()
        for p in sorted(P, key=lambda p: p["date"], reverse=True):
            if p["authorId"] in seen: continue
            seen.add(p["authorId"]); out.append(p); s.used.add(p["id"])
            if len(out) == 4: break
        return {"t": "tweets", "id": "tweets", "title": "تغريدات", "ic": "🕊️", "lead": "كلمات قصيرة غرّد بها مشايخنا", "items": [{"txt": p["text"].strip(), "by": s.name(p["authorId"]), "date": p["date"], "u": "#/post/" + p["id"]} for p in out]} if out else None
    def b_fatayat(s):
        x, t = s.pick(lambda x: x.get("tp") in ("at8", "at9", "at5") and not s.isf(x), W(GIRL))
        return {"t": "art", "id": "fatayat", "title": "ركن الفتيات: " + x["t"], "ic": "🌸", "g": "g", "txt": s.excerpt(t, 800), "by": s.name(x["a"]), "src": {"l": x["t"], "u": "#/book/" + x["id"]}} if x else None
    def b_shabab(s):
        x, t = s.pick(lambda x: x.get("tp") in ("at9", "at5", "at10") and not s.isf(x), W(BOY))
        return {"t": "art", "id": "shabab", "title": "ركن الشباب: " + x["t"], "ic": "🛡️", "g": "b", "txt": s.excerpt(t, 800), "by": s.name(x["a"]), "src": {"l": x["t"], "u": "#/book/" + x["id"]}} if x else None
    def b_shakhsiya(s):
        want = ((s.plan.get("next") or {}).get("person") or "").strip()  # شخصية العدد التي حددها المحرر (معرّف المؤلف أو اسمه)
        A = [a for a in s.cat["authors"] if a.get("col") == "dawah" and a.get("bio")]
        a = next((a for a in s.cat["authors"] if want and (a["id"] == want or want in a["name"])), None)
        if not a:
            nart = {}
            for x in J(D("articles", "index.json"))["items"]: nart[x.get("a")] = nart.get(x.get("a"), 0) + 1
            C = sorted([a for a in A if "author:" + a["id"] not in s.used], key=lambda a: (-bool(a.get("photo")), -sum(1 for b in s.cat["books"] if b.get("authorId") == a["id"]), -nart.get(a["id"], 0)))
            if not C: return None
            a = C[0]
        s.used.add("author:" + a["id"]); nb = sum(1 for b in s.cat["books"] if b.get("authorId") == a["id"] and not b.get("hidden")); na = sum(1 for x in s.arts if x.get("a") == a["id"])
        F = ([["نبذة", a["bio"]]] if a.get("bio") else []) + ([["في المكتبة", "%s كتابًا و%s مقالًا وفتوى" % (AR(nb), AR(na))]] if nb or na else [])
        return {"t": "profile", "id": "shakhsiya", "title": "شخصية العدد", "ic": "👤", "name": a["name"], "photo": a.get("photo", ""), "u": "#/author/" + a["id"], "fields": F}
    def b_kitab(s):
        bb = sorted([b for b in s.cat["books"] if b.get("col") == "dawah" and b.get("type") == "book" and not b.get("hidden") and "book:" + b["id"] not in s.used], key=lambda b: -(3 * len(re.findall(s.kw, b["title"])) + len(re.findall(r"ترب|همة|الشباب|الفتيان|السيرة|البداية", b["title"])) + s.rnd.random()))
        if not bb: return None
        s.used.add("book:" + bb[0]["id"]); return {"t": "book", "id": "kitab", "title": "كتاب الشهر", "ic": "📗", "b": bb[0]["id"], "why": "من كتب مشايخ الدعوة المناسبة لموضوع العدد. ابدأ بفصل واحد كل أسبوع، وسجّل فائدة من كل فصل."}
    def b_ayah(s): return blk_ayah(s.used, s.kw, s.rnd)
    def b_sura(s): return blk_photo(s.used, s.rnd)
    def b_tarif(s): return blk_tarif(s.used, s.rnd)
    def interactive(s):
        out = []; QS = s.QS; ws = [x["w"] for x in QS]
        if len(QS) >= 3:
            cz = []
            for x in QS[:4]:
                w = x["q"].rstrip(".،؛ ").split(); last = w[-1]; others = [y["q"].rstrip(".،؛ ").split()[-1] for y in QS if y is not x]
                o = list(dict.fromkeys([last] + [z for z in others if z != last]))[:3]
                if len(w) >= 4 and len(o) == 3: cz.append({"q": " ".join(w[:-1]) + " ____", "a": last, "o": o, "w": x["w"]})
            if cz: out.append({"t": "cloze", "id": "akmil", "title": "أكمل الوصية", "ic": "🧩", "items": cz})
            out.append({"t": "who", "id": "alqail", "title": "من القائل؟", "ic": "🕵️", "items": [{"q": x["q"], "a": x["w"], "o": [x["w"]] + [w for w in ws if w != x["w"]][:2]} for x in QS[4:6] + QS[:1]]})
            out.append({"t": "quiz", "id": "musabaqa", "title": "مسابقة العدد", "ic": "🏆", "lead": "أجب من صفحات هذا العدد، ولكل إجابة صحيحة نجمتان ⭐⭐", "qs": [["مَن قال: «%s»؟" % x["q"][:90], x["w"]] + [w for w in ws if w != x["w"]][:2] for x in QS[:3]]})
        out.append({"t": "self", "id": "self", "title": "اختبر نفسك", "ic": "🔋", "lead": "أجب بصدق، فالنتيجة لك وحدك ولا يراها أحد:", "qs": SELF,
                    "res": [[0, "🔋 البطارية تحتاج شحنًا", "البداية من هنا: اختر أمرًا واحدًا والتزمه هذا الأسبوع."], [5, "⚡ همة في الطريق", "عندك أساس طيب! ركّز على أضعف أمرين، واطلب من صديق صالح أن يتابعك."], [9, "🚀 همة عالية", "ما شاء الله! ثبتك الله، وكن قدوة لإخوانك."]]})
        out.append({"t": "challenge", "id": "tahaddi", "title": "تحدي الشهر", "ic": "🔥", "lead": "أربعة أسابيع، ومهمة كل أسبوع. علّم ما أنجزته، وتقدمك محفوظ على جهازك:", "items": s.TH["ch"]})
        pq = POLL.get(s.th, POLL_DEF); out.append({"t": "poll", "id": "raik", "title": "رأيك يهمنا", "ic": "🗳️", "q": pq[0], "o": pq[1]})
        return out
    def links(s):
        return {"t": "links", "id": "rihla", "title": "واصل رحلتك في المكتبة", "ic": "🧭", "items": [["📜", "موسوعة آثار السلف", "وصايا الصحابة والتابعين", "#/athar/t/" + s.TH["ath"][0]], ["📗", "منهج البداية", "دروس الناشئة ١٥–٢٠ بالترتيب", "#/talaea/bidaya"], ["⚖️", "قضايا الفرقان للناشئة", "البوصلة التي تضبط منهجك", "#/talaea/furqan"], ["📚", "قصص الأبطال", "سير الصحابة والتابعين", "#/talaea/qasas"], ["💬", "مقالات «شبابنا»", "مقالات صوت السلف للشباب", "#/articles?q=الشباب"]]}
    def topic(s, t, k):
        """فقرة لعنوان أو موضوع وضعه المحرر: أنسب مقال أو فقرة من كتب مكتبة الدعوة بنصها، ويُبنى حولها العنوان الجاذب لاحقًا."""
        ws = [w for w in re.findall(r"[ء-ي]{3,}", t) if w not in ("الذي", "التي", "هذا", "هذه", "عن", "على", "في", "من")][:8]
        if not ws: return None
        kx = W("|".join(re.escape(re.sub(r"^ال", "", w)) for w in ws))
        x, tx = s.pick(lambda x: not s.isf(x), kx)
        if x: return {"t": "art", "id": "t%d" % k, "title": t, "ic": "🎯", "txt": s.excerpt(tx, 1000), "by": s.name(x["a"]), "src": {"l": x["t"] + " (صوت السلف)", "u": "#/book/" + x["id"]}, "topic": t}
        old = s.kw; s.kw = kx; b = s.b_kalima(); s.kw = old
        if b: return dict(b, id="t%d" % k, title=t, ic="🎯", topic=t)
        return {"t": "rukn", "id": "t%d" % k, "title": t, "ic": "🎯", "txt": "((لم يُعثر في المكتبة على نص مناسب لهذا العنوان بعد؛ اكتب الفقرة من الاستوديو أو اطلب بديلًا.))", "topic": t, "empty": 1}
    def series(s):
        """السلاسل العلمية المتدرجة: حلقة واحدة في كل عدد من فصول كتاب لأحد مشايخ الدعوة، حتى يكتمل تصور الموضوع بالمتابعة."""
        out = []
        for sr in s.plan.get("series", []):
            if not sr.get("on", 1): continue
            bk = J(D("books", sr["b"] + ".json"))
            if not bk: continue
            T = toc_top(bk); i = int(sr.get("i", 0))
            nd = lambda x: re.sub(r"[\u064B-\u0652\u0670\u0640]", "", x or "")
            while i < len(T) and re.search(r"مقدم|تقديم|تمهيد|إهداء|فهرس|المحتويات|خطبة الحاجة|بين يدي|ترجمة", nd(T[i].get("t"))): i += 1  # تتخطى المقدمات والفهارس
            if i >= len(T): continue
            p0 = T[i]["p"]; p1 = T[i + 1]["p"] if i + 1 < len(T) else p0 + 2
            raw = "\n".join(bk["pages"][p0 - 1:min(max(p1, p0 + 1), p0 + 2)])
            lines = [clean(re.sub(r"@@\s*|\[رسم:[^\]]*\]", "", x)) for x in raw.split("\n") if clean(x) and not x.startswith("#")]
            lines = [l for l in lines if l and not re.match(r"إن الحمد لله", nd(l)) and not re.match(r"وأشهد أن", nd(l))]
            txt = []
            for l in lines:
                txt.append(l)
                if sum(map(len, txt)) > 1300: break
            b = next((b for b in s.cat["books"] if b["id"] == sr["b"]), {})
            out.append({"t": "series", "id": "s-" + sr["id"], "title": "سلسلة: " + sr["t"], "ic": sr.get("ic", "🧱"), "ep": i + 1, "of": len(T), "sub": T[i]["t"], "txt": "\n".join(txt),
                        "by": s.name(b.get("authorId")), "src": {"l": "%s، ص %s" % (b.get("title", ""), AR(p0)), "u": "#/book/%s/%d" % (sr["b"], p0)}, "sid": sr["id"]})
            sr["i"] = i + 1
        return out
    def fill_pools(s): return blk_pools(s.used, s.hm, s.rnd)
    BUILD = {"kalima": "b_kalima", "salaf": "b_salaf", "maqal": "b_maqal", "fatwa": "b_fatwa", "hadath": "b_hadath", "allamani": "b_allamani", "tweets": "b_tweets",
             "fatayat": "b_fatayat", "shabab": "b_shabab", "shakhsiya": "b_shakhsiya", "kitab": "b_kitab", "ayah": "b_ayah", "sura": "b_sura", "tarif": "b_tarif"}
    def build(s):
        nx = s.plan.get("next") or {}; B = []
        for k in ["kalima", "ayah", "allamani", "tweets", "fatwa", "sura", "tarif", "salaf", "maqal", "hadath", "fatayat", "shabab"]:
            b = getattr(s, s.BUILD[k])()
            if b: B.append(b)
        fz = blk_faiz(s.IX)
        if fz: B.append(fz)
        B += s.fill_pools()
        for k, t in enumerate([t.strip() for t in nx.get("topics", []) if t.strip()][:12], 1):  # عناوين المحرر وموضوعاته
            b = s.topic(t, k)
            if b: B.append(b)
        B += s.series() + s.interactive()
        for k in ("shakhsiya", "kitab"):
            b = getattr(s, s.BUILD[k])()
            if b: B.append(b)
        B.append(s.links())
        B = order(B); cnt = int(s.plan.get("count") or 20)
        for k in DROP:  # العدد المطلوب من الفقرات (٢٠ افتراضيًّا)؛ لا يُحذف الثابت ولا عناوين المحرر ولا السلاسل
            if len(B) <= cnt: break
            B = [b for b in B if b["id"] != k]
        return B
    def alt(s, I, bid):
        """بديل لفقرة واحدة: يُبنى من مرشح لم يُستعمل، ويُستبدل في موضعه."""
        old = next((b for b in I["blocks"] if b["id"] == bid), None)
        if not old: return False
        if bid in s.BUILD: nb = getattr(s, s.BUILD[bid])()
        elif re.match(r"t\d+$", bid): nb = s.topic(old.get("topic") or old.get("title", ""), int(bid[1:]))
        elif bid in ("asmaa", "sunan", "sahabi", "shiir", "shahr"): nb = next((b for b in s.fill_pools() if b["id"] == bid), None)
        elif bid == "musabaqa" or bid in ("akmil", "alqail"): s.b_salaf(); nb = next((b for b in s.interactive() if b["id"] == bid), None)
        else: nb = None
        if not nb: return False
        nb = polish([nb], I.get("theme", ""), set())[0]
        I["blocks"] = [nb if b["id"] == bid else b for b in I["blocks"]]; return True

def load_plan():
    P = J(PLANP, None)
    if P is None:
        P = {"note": "خطة مجلة «تحت العشرين» يحررها المشرف من #/talaea/mag?plan=1", "count": 20, "auto_day": 1, "next": {}, "done": [],
             "series": [{"id": "aqida", "t": "عقيدتي", "b": "p233d2641", "i": 0, "on": 1, "ic": "🧱"}, {"id": "yusuf", "t": "تأملات في سورة يوسف", "b": "p09a85a8d", "i": 0, "on": 1, "ic": "📖"}, {"id": "tazkiya", "t": "تزكية النفوس", "b": "p60fd2fc2", "i": 0, "on": 1, "ic": "💗"}]}
    return P

def fbsync():
    """بنك صفحة المجلة على فيسبوك: ينقل منشورات «تحت العشرين» من صندوق الزائر (fb-harvest ← data/fb-inbox.json) إلى data/tala-mag/fb.json
    ويصنّفها: فقرة من فقرات المجلة أم تذكير/إعلان عن لقاء؛ وتُستعمل عناوينها لتجنب التكرار ومرجعًا للمحرر في الاستوديو."""
    L = J(D("fb-links.json"), {"items": []}) or {"items": []}; lk = next((x for x in L["items"] if "1MjAfkX8To" in x.get("share", "") and x.get("fb")), None)
    if lk:  # فتح fb-resolve رابط المشاركة: اسم الصفحة الحقيقي يصحّح المصدر إن اختلف عن ta7tel20 المأخوذ من الأعداد الورقية
        SR = J(D("sources.json")); src = next((x for x in SR["sources"] if x["id"] == FB_SRC), None)
        if src and src.get("fb") != lk["fb"]: src["fb"] = lk["fb"]; src["url"] = lk.get("url") or src.get("url"); jw(D("sources.json"), SR); print("صفحة المجلة على فيسبوك:", lk["fb"])
    box = J(D("fb-inbox.json"), {"items": []}) or {"items": []}; bank = J(FBP, {"items": []}) or {"items": []}; have = {x["k"] for x in bank["items"]}
    new = [p for p in box.get("items", []) if p.get("src") == FB_SRC and p.get("k") not in have and len(p.get("text", "")) > 40]
    if not new: return 0
    r = ai("هذه منشورات صفحة مجلة «تحت العشرين» الإسلامية للشباب على فيسبوك. لكل منشور: هل هو فقرة من فقرات المجلة (توجيه، فائدة، قصة، سؤال وجواب، تحدٍّ…) أم منشور جانبي (تذكير بعبادة، إعلان عن لقاء أو ندوة، تهنئة)؟ واقترح اسم الفقرة وعنوانًا قصيرًا.\n"
           "أخرج JSON فقط: {\"r\": {\"<k>\": {\"mag\": true|false, \"sec\": \"اسم الفقرة\", \"t\": \"عنوان قصير\"}}}\n\n" + "\n\n".join("[%s] %s" % (p["k"], p["text"][:800]) for p in new))
    rr = (r or {}).get("r", {}) if isinstance(r, dict) else {}
    for p in new:
        src = next((x for x in (J(D("sources.json"), {"sources": []}) or {"sources": []})["sources"] if x["id"] == FB_SRC), {})
        c = rr.get(p["k"], {}); side = bool(re.search(src.get("skipTextRx") or r"ندوة|لقاء|محاضرة|يتشرف|ندعوكم|موعدنا|بث مباشر|تذكير|لا تنس", p["text"][:1500], re.I))
        bank["items"].insert(0, {"k": p["k"], "u": p.get("u", ""), "t": c.get("t") or p["text"].split("\n")[0][:80], "sec": c.get("sec", ""), "mag": (bool(c["mag"]) if "mag" in c else True) and not side,  # الإعلانات والتذكيرات لا تُعد فقرات مجلة ولو صنّفها النموذج كذلك
                                 "d": datetime.datetime.fromtimestamp(p["t"], datetime.timezone.utc).date().isoformat() if p.get("t") else "", "text": p["text"][:4000]})
    jw(FBP, bank); return len(new)

def save_issue(I, IX):
    jw(D("tala-mag", "%d.json" % I["n"]), I)
    IX["issues"] = [x for x in IX["issues"] if x["n"] != I["n"]] + [{k: I[k] for k in ("n", "no", "id", "th", "st", "hm", "gm", "date", "theme", "sub", "pal", "ic") if k in I}]
    jw(D("tala-mag", "index.json"), IX)

def new_issue(plan, IX, force=False, th=None, today=None):
    today = today or datetime.date.today(); hy, hm, _ = hijri(today.replace(day=15)); iid = "%d-%02d" % (hy, hm)
    cur = next((x for x in IX["issues"] if x["id"] == iid), None)
    if cur and not force: print("عدد الشهر موجود:", iid); return None
    if not force and any(not x.get("arc") and x.get("date", "") >= today.replace(day=1).isoformat() for x in IX["issues"]):
        print("للشهر الحالي عدد (أو عدد أحدث) بالفعل؛ لا يُولَّد عدد متأخر"); return None
    if cur and cur.get("st") == "ok": print("عدد الشهر منشور؛ لا يُستبدل:", iid); return None
    nx = plan.get("next") or {}
    if not th: th = nx.get("th") if nx.get("th") in THEMES else None
    if not th: th = next((k for k, v in THEMES.items() if v.get("m") == hm), None)
    if not th:
        done = [x.get("th") for x in IX["issues"]]; th = next((k for k in ROTA if k not in done[-len(ROTA) + 1:]), ROTA[len(IX["issues"]) % len(ROTA)])
    C = Ctx(th, hm, iid, IX, plan, today); B = C.build(); TH = THEMES[th]
    theme = nx.get("theme") or TH["theme"]
    avoid = {b.get("hl", "") for x in IX["issues"] for b in (J(D("tala-mag", "%d.json" % x["n"]), {}) or {}).get("blocks", []) if b.get("hl")} | {x.get("t", "") for x in (J(FBP, {"items": []}) or {"items": []})["items"][:120]}
    B = polish(B, theme, avoid)
    n = cur["n"] if cur else max([x["n"] for x in IX["issues"]] or [0]) + 1; g = today.replace(day=1)
    no = cur.get("no") if cur else len([x for x in IX["issues"] if not x.get("arc")]) + 1
    I = {"n": n, "no": no, "id": iid, "th": th, "st": "draft", "hm": "%s %sهـ" % (HM[hm - 1], AR(hy)), "gm": "%s %sم" % (GM[g.month - 1], AR(g.year)), "date": g.isoformat(),
         "theme": theme, "sub": nx.get("sub") or TH["sub"], "pal": TH["pal"], "ic": TH["ic"], "plan": bool(nx),
         "intro": "أهلًا بك في العدد %s من «تحت العشرين»: «%s». فيه كلام مشايخنا ووصايا السلف، وحدث الشهر، وسلاسل علمية تكتمل معك عددًا بعد عدد، ومسابقة وتحدٍّ ونجوم ⭐" % (AR(no), theme), "blocks": B}
    IX["used"] = sorted(C.used); save_issue(I, IX)
    if nx: plan.setdefault("done", []).append({"n": n, "next": nx, "at": today.isoformat()}); plan["next"] = {}
    jw(PLANP, plan)  # تقدّم السلاسل وتفريغ الخطة المستعملة
    print("مسودة العدد %d (%s، %s): %d فقرة" % (n, iid, th, len(B))); return I

def requests(plan, IX):
    """طلبات المشرف من صفحة العدد والاستوديو (data/tala-mag/requests.json): alt بديل لفقرة، gen ولّد العدد الآن، make فقرة لموضوع."""
    R = J(REQP, {"items": []}) or {"items": []}; did = 0
    for q in R["items"]:
        if q.get("st") != "new": continue
        try:
            if q["k"] == "gen":
                I = new_issue(plan, IX, force=True); q["st"] = "done" if I else "fail"; q["n"] = I["n"] if I else None
            else:
                n = int(q["n"]); I = J(D("tala-mag", "%d.json" % n)); mm = re.match(r"\d+-(\d+)$", I.get("id", "")); C = Ctx(I.get("th") if I.get("th") in THEMES else "himma", int(mm.group(1)) if mm else 0, I["id"] + str(time.time()), IX, plan, datetime.date.today())
                if q["k"] == "alt": ok = C.alt(I, q["id"])
                elif q["k"] == "make":
                    k = 1 + max([int(b["id"][1:]) for b in I["blocks"] if re.match(r"t\d+$", b["id"])] or [0]); b = C.topic(q.get("topic", ""), k)
                    ok = bool(b)
                    if ok: I["blocks"].append(polish([b], I.get("theme", ""), set())[0])
                else: ok = False
                if ok: IX["used"] = sorted(C.used); save_issue(I, IX)
                q["st"] = "done" if ok else "fail"
        except Exception as e:
            q["st"] = "fail"; q["err"] = str(e)[:200]
        q["done"] = datetime.datetime.now(datetime.timezone.utc).isoformat()[:19]; did += 1
    R["items"] = R["items"][-200:]; jw(REQP, R); return did

def main():
    a = sys.argv[1:]; force = "--force" in a; th = a[a.index("--theme") + 1] if "--theme" in a else None
    IX = J(D("tala-mag", "index.json"), {"issues": []}); plan = load_plan()
    if "--fill" in a:  # يضيف الفقرات الثابتة الناقصة إلى عدد قائم ويرتبها (لا يمس غيرها)
        cat = J(D("catalog.json")); AU = {x["id"]: x for x in cat["authors"]}; dawah = {k for k, v in AU.items() if v.get("col") == "dawah"}; used = set(IX.get("used", []))
        nf = int(a[a.index("--fill") + 1]); fp = D("tala-mag", "%d.json" % nf); I = J(fp); T_ = THEMES.get(I.get("th"), THEMES["himma"])
        I["blocks"] = fixed_all(I["blocks"], used, W(T_["kw"]), random.Random(I["id"]), AU, dawah, datetime.date.today())
        jw(fp, I); IX["used"] = sorted(used); jw(D("tala-mag", "index.json"), IX); print("العدد %d: %s" % (nf, "، ".join(b["title"] for b in I["blocks"]))); return
    if "--polish" in a:  # لمسة إبداعية لعدد قائم
        nf = int(a[a.index("--polish") + 1]); I = J(D("tala-mag", "%d.json" % nf)); I["blocks"] = polish(I["blocks"], I.get("theme", ""), set()); save_issue(I, IX); return
    if "--daily" in a:  # الجولة اليومية: بنك فيسبوك، والطلبات، والعدد الشهري متى حلّ يومه (auto_day) ولم يُنشأ
        print("فيسبوك:", fbsync(), "منشورًا جديدًا"); print("طلبات:", requests(plan, IX))
        if datetime.date.today().day >= int(plan.get("auto_day") or 1): new_issue(plan, IX)
        return
    if "--requests" in a: print("طلبات:", requests(plan, IX)); return
    new_issue(plan, IX, force, th)

if __name__ == "__main__": main()
