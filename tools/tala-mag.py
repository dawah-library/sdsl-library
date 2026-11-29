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
import json, os, re, sys, glob, datetime, random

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

def main():
    a = sys.argv[1:]; force = "--force" in a; th = a[a.index("--theme") + 1] if "--theme" in a else None
    cat = J(D("catalog.json")); AU = {x["id"]: x for x in cat["authors"]}; dawah = {k for k, v in AU.items() if v.get("col") == "dawah"}
    IX = J(D("tala-mag", "index.json"), {"issues": []}); used = set(IX.get("used", []))
    if "--fill" in a:  # يضيف الفقرات الثابتة الناقصة إلى عدد قائم ويرتبها (لا يمس غيرها)
        nf = int(a[a.index("--fill") + 1]); fp = D("tala-mag", "%d.json" % nf); I = J(fp); T_ = THEMES.get(I.get("th"), THEMES["himma"])
        I["blocks"] = fixed_all(I["blocks"], used, W(T_["kw"]), random.Random(I["id"]), AU, dawah, datetime.date.today())
        json.dump(I, open(fp, "w", encoding="utf-8"), ensure_ascii=False, indent=1); IX["used"] = sorted(used)
        json.dump(IX, open(D("tala-mag", "index.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        print("العدد %d: %s" % (nf, "، ".join(b["title"] for b in I["blocks"]))); return
    today = datetime.date.today(); hy, hm, _ = hijri(today.replace(day=15)); iid = "%d-%02d" % (hy, hm)  # عدد شهري بالشهر الميلادي، ويُسمّى بالشهر الهجري الغالب عليه
    if any(x["id"] == iid for x in IX["issues"]) and not force: print("عدد الشهر موجود:", iid); return
    if not th: th = next((k for k, v in THEMES.items() if v.get("m") == hm), None)
    if not th:
        done = [x.get("th") for x in IX["issues"]]; th = next((k for k in ROTA if k not in done[-len(ROTA) + 1:]), ROTA[len(IX["issues"]) % len(ROTA)])
    TH = THEMES[th]; kw = W(TH["kw"]); YW = W(YOUTH); n = max([x["n"] for x in IX["issues"]] or [0]) + 1; B = []
    rnd = random.Random(iid)
    # ١) كلمة العدد: فقرة من كتب مكتبة الدعوة
    best = None
    for b in cat["books"]:
        if b.get("col") != "dawah" or b.get("type") != "book" or b.get("hidden"): continue
        bk = J(D("books", b["id"] + ".json"))
        if not bk: continue
        for i, pg in enumerate(bk.get("pages", [])):
            for para in pg.split("\n"):
                p = clean(para)
                if not (220 <= len(p) <= 900) or p.startswith("#") or "..." in p: continue
                ref = "%s:%d" % (b["id"], i + 1)
                if ref in used: continue
                if re.search(NOAGE, p): continue
                s = 2 * len(re.findall(kw, p)) + len(re.findall(YW, p)) + (2 if re.search(r"يا شباب|أيها الشاب|أخي|أختي|ينبغي|احرص|عليك أن|فاحرص", p) else 0) + (3 if re.search(r"ترب|همة|شباب|الفتيان|السيرة", b["title"]) else 0)
                if not re.search(kw, p): continue
                if s >= 4 and (not best or s > best[0]): best = (s, p, b, i + 1, ref)
    if best:
        _, p, b, pg, ref = best; used.add(ref)
        B.append({"t": "edit", "id": "kalima", "title": "كلمة العدد", "ic": "✍️", "txt": p, "by": AU.get(b.get("authorId"), {}).get("name", ""), "src": {"l": "%s، ص %s" % (b["title"], AR(pg)), "u": "#/book/%s/%d" % (b["id"], pg)}})
    # ٢) وصايا السلف: من أبواب موسوعة الآثار المناسبة
    Q = []
    for t in TH["ath"] + ["himma", "ilm", "akhlaq"]:
        for x in (J(D("athar", t + ".json"), {}) or {}).get("items", []):
            q = x.get("q", "")
            if not (35 <= len(q) <= 170) or x["id"] in used or re.search(FIQH, q) or re.match(r"(أنس|والذي|أويس|قال|فقال|عن|إن هذا|هذا|ذاك)\b", q): continue
            x["_s"] = 5 * len(re.findall(kw, q)) + 3 * bool(re.search(kw, x.get("t", ""))) + (len(re.findall(MORAL, q)) if t in TH["ath"] else 0)
            if x["_s"] >= 3: Q.append(x)
    Q.sort(key=lambda x: (-x["_s"], rnd.random())); seen = set(); QS = []
    for x in Q:
        if x["w"] in seen: continue
        seen.add(x["w"]); QS.append(x)
        if len(QS) == 6: break
    for x in QS: used.add(x["id"])
    if QS:
        B.append({"t": "quotes", "id": "salaf", "title": "من وصايا السلف", "ic": "📜", "lead": "كلمات قصيرة قالها الصحابة والتابعون، احفظ منها واحدة كل أسبوع",
                  "items": [{"q": x["q"], "w": x["w"], "id": x["id"], "src": {"l": "موسوعة آثار السلف" + (" — " + x["r"]["l"] if x["r"].get("l") else ""), "u": "#/book/%s/%s" % (x["r"]["b"], x["r"]["p"])}} for x in QS],
                  "more": {"l": "المزيد في موسوعة آثار السلف", "u": "#/athar/t/" + TH["ath"][0]}})
    # ٣) المقالات والفتاوى من صوت السلف
    arts = [x for x in J(D("articles", "index.json"))["items"] if x["id"].startswith("sv") and (x.get("a") in dawah or x.get("a") == "a8") and x["id"] not in used]
    def body(x):
        d = J(D("articles", x["f"] + ".json"), {}) or {}; t = "\n".join((d.get(x["id"]) or {}).get("pages", []))
        return t
    def excerpt(t, lim=1100):
        t = re.sub(r"^.*?أما بعد[؛,،]?\s*\n?", "", t, count=1, flags=re.S); out = []
        for p in t.split("\n"):
            p = p.strip()
            if p: out.append(p)
            if sum(map(len, out)) > lim: break
        return "\n".join(out)
    def pick(cond, kwx=kw):
        C = [x for x in arts if x["id"] not in used and cond(x) and re.search(kwx, x["t"]) and not re.search(NOAGE, x["t"]) and not re.search(r"\((?:[2-9]|\d\d)\)", x["t"])]
        C.sort(key=lambda x: (-len(re.findall(kwx, x["t"])) - len(re.findall(YW, x["t"])), -(int(x["id"][2:]) if x["id"][2:].isdigit() else 0)))
        for x in C[:20]:
            t = body(x)
            if len(t) > 300 and not re.search(NOAGE, t[:1500]): used.add(x["id"]); return x, t
        return None, ""
    isf = lambda x: x.get("tp", "").startswith("st") or "?" in x["t"] or "؟" in x["t"]
    x, t = pick(lambda x: x.get("tp") in ("at9", "at5", "at3", "at10", "at7", "at15") and not isf(x))
    if x: B.append({"t": "art", "id": "maqal", "title": "مقال العدد: " + x["t"], "ic": "📰", "txt": excerpt(t), "by": AU.get(x["a"], {}).get("name", ""), "src": {"l": x["t"] + " (صوت السلف)", "u": "#/book/" + x["id"]}})
    x, t = pick(isf, YW)
    if not x: x, t = pick(isf)
    if x and "الجواب" in t:
        qq, aa = t.split("الجواب", 1); qq = re.sub(r"^\s*السؤال\s*:?", "", qq).strip(); aa = excerpt(aa.lstrip(":\n "), 700)
        if len(qq) < 700: B.append({"t": "fatwa", "id": "fatwa", "title": "فتاوى تحت العشرين", "ic": "🙋", "q": qq, "a": aa, "by": AU.get(x["a"], {}).get("name", ""), "src": {"l": x["t"], "u": "#/book/" + x["id"]}})
    # ٤) حدث وتعليق ومنشورات المشايخ: آخر ٤٥ يومًا من منشورات مشايخ الدعوة
    lim = (today - datetime.timedelta(days=45)).isoformat()
    P = [p for p in J(D("posts.json"))["items"] if p.get("authorId") in dawah and p.get("date", "") >= lim and 150 <= len(p.get("text", "")) <= 1300 and p["id"] not in used and not re.search(r"https?://|حزب|انتخاب|مرشح|سمير مصطفى|" + FIQH, p["text"]) and not re.search(NOAGE, p["text"]) and re.search(YW, p["text"])]
    P.sort(key=lambda p: (2 * len(re.findall(kw, p["text"])) + len(re.findall(YW, p["text"])), p["date"]), reverse=True)
    if P:
        e = P.pop(0); used.add(e["id"])
        B.append({"t": "event", "id": "hadath", "title": "حدث وتعليق", "ic": "🗞️", "lead": "من أحدث ما كتبه مشايخنا في شأن يهم الشباب:", "txt": e["text"].strip(), "by": AU[e["authorId"]]["name"], "date": e["date"], "src": {"l": "من منشورات الشيخ", "u": "#/post/" + e["id"]}, "ask": "ناقش مع أصدقائك: ما الذي تستطيع فعله أنت في هذا الأمر؟"})
    PS = P[:3]
    for p in PS: used.add(p["id"])
    # «علمني شيخي»: فقرة ثابتة في كل عدد كما في المجلة الورقية، نصائح المشايخ بنصها من منشوراتهم (الأقصر أولًا)
    PS.sort(key=lambda p: len(p["text"]))
    if PS: B.append({"t": "shaykh", "id": "allamani", "title": "علمني شيخي", "ic": "🎓", "lead": "نصائح كتبها مشايخنا هذا الشهر، كأنها رسالة إليك", "items": [{"txt": p["text"].strip(), "by": AU[p["authorId"]]["name"], "date": p["date"], "u": "#/post/" + p["id"]} for p in PS]})
    # ٥) ركن الفتيات وركن الشباب
    x, t = pick(lambda x: x.get("tp") in ("at8", "at9", "at5") and not isf(x), W(GIRL))
    if x: B.append({"t": "art", "id": "fatayat", "title": "ركن الفتيات: " + x["t"], "ic": "🌸", "g": "g", "txt": excerpt(t, 800), "by": AU.get(x["a"], {}).get("name", ""), "src": {"l": x["t"], "u": "#/book/" + x["id"]}})
    x, t = pick(lambda x: x.get("tp") in ("at9", "at5", "at10") and not isf(x), W(BOY))
    if x: B.append({"t": "art", "id": "shabab", "title": "ركن الشباب: " + x["t"], "ic": "🛡️", "g": "b", "txt": excerpt(t, 800), "by": AU.get(x["a"], {}).get("name", ""), "src": {"l": x["t"], "u": "#/book/" + x["id"]}})
    # ٦) الفقرات التفاعلية من نصوص العدد
    ws = [x["w"] for x in QS]
    if len(QS) >= 3:
        cz = []
        for x in QS[:4]:
            w = x["q"].rstrip(".،؛ ").split(); last = w[-1]
            others = [y["q"].rstrip(".،؛ ").split()[-1] for y in QS if y is not x]
            o = list(dict.fromkeys([last] + [z for z in others if z != last]))[:3]
            if len(w) >= 4 and len(o) == 3: cz.append({"q": " ".join(w[:-1]) + " ____", "a": last, "o": o, "w": x["w"]})
        if cz: B.append({"t": "cloze", "id": "akmil", "title": "أكمل الوصية", "ic": "🧩", "items": cz})
        wh = [{"q": x["q"], "a": x["w"], "o": [x["w"]] + [w for w in ws if w != x["w"]][:2]} for x in QS[4:6] + QS[:1]]
        B.append({"t": "who", "id": "alqail", "title": "من القائل؟", "ic": "🕵️", "items": wh})
        qz = [["مَن قال: «%s»؟" % x["q"][:90], x["w"]] + [w for w in ws if w != x["w"]][:2] for x in QS[:3]]
        writers = [b.get("by") for b in B if b.get("t") == "art" and b.get("by")]
        if writers and len(set(AU[k]["name"] for k in dawah)) > 3:
            alts = [v["name"] for k, v in AU.items() if k in dawah and v["name"] != writers[0]]; rnd.shuffle(alts)
            qz.append(["مَن كاتب «%s» في هذا العدد؟" % next(b["title"].split(": ", 1)[-1] for b in B if b.get("by") == writers[0]), writers[0]] + alts[:2])
        B.append({"t": "quiz", "id": "musabaqa", "title": "مسابقة العدد", "ic": "🏆", "lead": "أجب من صفحات هذا العدد، ولكل إجابة صحيحة نجمتان ⭐⭐", "qs": qz})
    B.append({"t": "self", "id": "self", "title": "اختبر نفسك", "ic": "🔋", "lead": "أجب بصدق، فالنتيجة لك وحدك ولا يراها أحد:", "qs": SELF,
              "res": [[0, "🔋 البطارية تحتاج شحنًا", "البداية من هنا: اختر أمرًا واحدًا والتزمه هذا الأسبوع."], [5, "⚡ همة في الطريق", "عندك أساس طيب! ركّز على أضعف أمرين، واطلب من صديق صالح أن يتابعك."], [9, "🚀 همة عالية", "ما شاء الله! ثبتك الله، وكن قدوة لإخوانك."]]})
    B.append({"t": "challenge", "id": "tahaddi", "title": "تحدي الشهر", "ic": "🔥", "lead": "أربعة أسابيع، ومهمة كل أسبوع. علّم ما أنجزته، وتقدمك محفوظ على جهازك:", "items": TH["ch"]})
    pq = POLL.get(th, POLL_DEF); B.append({"t": "poll", "id": "raik", "title": "رأيك يهمنا", "ic": "🗳️", "q": pq[0], "o": pq[1]})
    # «شخصية العدد»: فقرة ثابتة كما في المجلة الورقية، من بطاقات مشايخ الدعوة في المكتبة (النبذة والصورة وعدد الكتب والمقالات)، ولا يتكرر الشيخ
    nart = {}
    for x in J(D("articles", "index.json"))["items"]: nart[x.get("a")] = nart.get(x.get("a"), 0) + 1
    SH = [a for a in cat["authors"] if a.get("col") == "dawah" and a.get("bio") and "author:" + a["id"] not in used]
    SH.sort(key=lambda a: (-bool(a.get("photo")), -sum(1 for b in cat["books"] if b.get("authorId") == a["id"]), -nart.get(a["id"], 0)))
    if SH:
        a = SH[0]; used.add("author:" + a["id"]); nb = sum(1 for b in cat["books"] if b.get("authorId") == a["id"] and not b.get("hidden"))
        F = [["نبذة", a["bio"]]] + ([["في المكتبة", "%s كتابًا و%s مقالًا وفتوى" % (AR(nb), AR(nart.get(a["id"], 0)))]] if nb or nart.get(a["id"]) else [])
        B.append({"t": "profile", "id": "shakhsiya", "title": "شخصية العدد", "ic": "👤", "name": a["name"], "photo": a.get("photo", ""), "u": "#/author/" + a["id"], "fields": F})
    # ٧) كتاب الشهر: أنسب كتب الدعوة للموضوع لم يُرشَّح قبل
    bb = sorted([b for b in cat["books"] if b.get("col") == "dawah" and b.get("type") == "book" and not b.get("hidden") and "book:" + b["id"] not in used], key=lambda b: -(3 * len(re.findall(kw, b["title"])) + len(re.findall(r"ترب|همة|الشباب|الفتيان|السيرة|البداية", b["title"]))))
    if bb: used.add("book:" + bb[0]["id"]); B.append({"t": "book", "id": "kitab", "title": "كتاب الشهر", "ic": "📗", "b": bb[0]["id"], "why": "من كتب مشايخ الدعوة المناسبة لموضوع العدد. ابدأ بفصل واحد كل أسبوع، وسجّل فائدة من كل فصل."})
    B.append({"t": "links", "id": "rihla", "title": "واصل رحلتك في المكتبة", "ic": "🧭", "items": [["📜", "موسوعة آثار السلف", "وصايا الصحابة والتابعين", "#/athar/t/" + TH["ath"][0]], ["📗", "منهج البداية", "دروس الناشئة ١٥–٢٠ بالترتيب", "#/talaea/bidaya"], ["⚖️", "قضايا الفرقان للناشئة", "البوصلة التي تضبط منهجك", "#/talaea/furqan"], ["📚", "قصص الأبطال", "سير الصحابة والتابعين", "#/talaea/qasas"], ["💬", "مقالات «شبابنا»", "مقالات صوت السلف للشباب", "#/articles?q=الشباب"]]})
    B = fixed_all(B, used, kw, rnd, AU, dawah, today)
    fz = blk_faiz(IX)
    if fz: B.append(fz)
    B = order(B + blk_pools(used, hm, rnd))
    g = today.replace(day=1)
    no = len([x for x in IX["issues"] if not x.get("arc")]) + 1  # رقم العدد المعروض: الأعداد الشهرية وحدها (أعداد الأرشيف الورقي لا تُحسب)
    I = {"n": n, "no": no, "id": iid, "th": th, "st": "draft", "hm": "%s %sهـ" % (HM[hm - 1], AR(hy)), "gm": "%s %sم" % (GM[g.month - 1], AR(g.year)), "date": g.isoformat(),
         "theme": TH["theme"], "sub": TH["sub"], "pal": TH["pal"], "ic": TH["ic"],
         "intro": "أهلًا بك في العدد %s من «تحت العشرين»: «%s». فيه كلام مشايخنا ووصايا السلف، وحدث الشهر، ومسابقة وتحدٍّ ونجوم ⭐" % (AR(no), TH["theme"]), "blocks": B}
    os.makedirs(D("tala-mag"), exist_ok=True)
    json.dump(I, open(D("tala-mag", "%d.json" % n), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    IX["issues"].append({k: I[k] for k in ("n", "no", "id", "th", "st", "hm", "gm", "date", "theme", "sub", "pal", "ic")}); IX["used"] = sorted(used)
    json.dump(IX, open(D("tala-mag", "index.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("مسودة العدد %d (%s، %s): %d فقرة" % (n, iid, th, len(B)))

if __name__ == "__main__": main()
