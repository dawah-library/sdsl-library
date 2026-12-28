#!/usr/bin/env python3
"""استخراج الشبهات من مكتبة الدعوة السلفية خاصة، وجمع الردود عليها من كافة محتوى الموقع (طلب المدير، ١٢ ديسمبر ٢٠٢٦).

خبير القسم: «radd» في data/experts.json (المحاور والمفنِّد). المراحل:
  ١) الاستخراج (بلا نموذج): مواضع الشبهة في كتب الدعوة ومقالات مشايخها (col=dawah) بصيغها المعروفة
     («فإن قيل»، «قد يقول قائل»، «يزعم»، «شبهة»…) يتبعها جواب في الموضع نفسه («فالجواب»، «قلنا»، «والرد»…):
     نص الشبهة ونص الجواب حرفيًّا بموضعهما (الكتاب/المقال والصفحة).
  ٢) الشواهد (بلا نموذج): لكل شبهة تُجمع نصوص الرد من كل المحتوى: كتب الدعوة ومقالاتها أولًا، ثم المقالات كلها، ثم كتب التراث
     (حتى SHB_SCAN_MIN دقيقة)، بمطابقة الكلمات الدالة؛ وكل شاهد نص حرفي بموضعه.
  ٣) الصياغة (اختيارية، SHB_DRAFT=1): المحرك المجاني أولًا (tashjir.gemini مع AIGW_PRIMARY=1) بتعليمات الخبير radd،
     من النصوص المجموعة وحدها؛ ثم الضوابط: لا اقتباس إلا ما وُجد حرفيًّا في مصدره، ولا عزو إلا إلى نص أُرسل.
الناتج data/shubuhat/drafts.json: مسودات لا تظهر للزوار؛ تفتحها الإدارة من #/shubuhat في المحرر القائم (محجوبة ابتداءً) فتراجعها وتنشرها.
لا يمس data/shubuhat.json، ولا يكرر شبهة منشورة.

الاستعمال:
  python3 tools/shubuhat-mine.py [--max 6] [--only <معرف المصدر>] [--no-draft]
  الطابور data/shubuhat/queue.json (يملؤه موزّع الخبراء tools/dispatch.py بالجديد من كتب الدعوة) يُقدَّم على المسح العام."""
import glob, json, os, re, sys, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
D = os.path.join(ROOT, "data", "shubuhat")
J = lambda p: json.load(open(p, encoding="utf-8"))
def W(p, o):
    os.makedirs(os.path.dirname(p), exist_ok=True); json.dump(o, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=1)

DIAC = re.compile(r"[ً-ْٰـ]")
def norm(s):
    s = re.sub(r"[\u200e\u200f\u202a-\u202e\u2066-\u2069]", "", DIAC.sub("", str(s or ""))); s = re.sub(r"[أإآٱ]", "ا", s).replace("ى", "ي").replace("ة", "ه")
    return re.sub(r"\s+", " ", re.sub(r"[^ء-ي0-9 ]", " ", s)).strip()
def plain(s): return re.sub(r"[ \t]+", " ", re.sub(r"<[^>]+>|^#+\s*|@@\s*|\[\^?\d+\]", "", str(s or ""), flags=re.M)).strip()

# صيغ الشبهة في كلام أهل العلم، وصيغ الجواب بعدها
Q_RX = re.compile(r"(?:ف?إن قيل|فإن قال قائل|وإن قيل|قد يقول قائل|ربما قال قائل|ولو قال قائل|فإن اعترض|فإن احتجوا|واحتج(?:وا)? المخالف|"
                  r"ي(?:زعم|زعمون)|زعم(?:وا)? أن|ومن شبهات?هم|الشبهة (?:الأولى|الثانية|الثالثة|الرابعة|الخامسة)|شبهة:|"
                  r"يشغب(?:ون)? ب|يستدل(?:ون)? بعض(?:هم)?|ويعترض(?:ون)?|اعتراض:|يتهم(?:ون)? (?:الدعوة|السلفي))")
A_RX = re.compile(r"(?:ف?الجواب|والجواب|فالرد|والرد عليه|والرد على ذلك|قلنا|قلت|فيقال|فنقول|والجواب عن ذلك|وهذا مردود|وهذا باطل|ويجاب)")
STOP = set(norm("وبذلك وغيرها وغير معروفه المعروفه ايضا أيضا كذلك هناك هنا يقولون يقول البعض بعضهم الناس شيء شيئا امر أمر قول قوله فهذا وهذا "
                "في من على عن الى إلى مع بين ما لا او أو ثم التي الذي الذين هذا هذه ذلك تلك وهو هي هو ان أن إن كان كانت قد قال قيل لم لن كل بل "
                "حتى عند منه فيه به له لهم بعض غير اذا إذا انه أنه لان لأن وقد وكان فان فإن يكون يقول يزعم زعم الشبهه شبهه قائل الجواب والجواب فالجواب الله").split())

CAT = None
def cat():
    global CAT
    if CAT is None:
        c = J(os.path.join(ROOT, "data", "catalog.json")); CAT = {"b": {b["id"]: b for b in c["books"]}, "a": {a["id"]: a["name"] for a in c["authors"]}}
    return CAT
def pages_of(bid):
    for f in (os.path.join(ROOT, "vols", bid + ".json"), os.path.join(ROOT, "data", "books", bid + ".json")):
        if os.path.exists(f):
            try: return J(f).get("pages") or []
            except Exception: return []
    return []
_ART = None
def articles():
    """المقالات كلها: {معرف: (العنوان، الكاتب، المجموعة، ملف الشهر)}."""
    global _ART
    if _ART is None:
        _ART = {}
        try:
            for x in J(os.path.join(ROOT, "data", "articles", "index.json"))["items"]:
                # مقالات «صوت السلف» (sv…) هي مقالات مشايخ الدعوة وفتاواهم
                _ART[x["id"]] = (x.get("t", ""), x.get("a", ""), x.get("col") or ("dawah" if x["id"].startswith("sv") else "art"), x.get("f") or "undated")
        except Exception: pass
    return _ART
_FB = None
def fb_posts():
    """منشورات فيسبوك لحسابات المؤلفين المرتبطة بالموقع (data/sources.json: حساب مفعّل له aid) كما جلبها fb-harvest إلى data/posts.json:
    {معرف: (النص، معرف المؤلف، التاريخ، الرابط)}. طلب المدير ١٩ ديسمبر ٢٠٢٦: ردود الحسابات المرتبطة (شريف طه، غريب أبو الحسن،
    محمد سعد الأزهري، عبد الرحمن سليمان، عبد الرحمن العماري…) شواهدُ رد بعد مكتبة الدعوة وبياناتها وصوت السلف، وقبل المكتبة العامة."""
    global _FB
    if _FB is None:
        _FB = {}
        try:
            sj = J(os.path.join(ROOT, "data", "sources.json")); S = sj if isinstance(sj, list) else (sj.get("sources") or sj.get("items") or [])
            linked = {x.get("aid") for x in S if x.get("aid") and x.get("on") is not False and (x.get("fb") or "facebook.com" in str(x.get("url", "")))}
            for x in J(os.path.join(ROOT, "data", "posts.json")).get("items") or []:
                if str(x.get("id", "")).startswith("fb") and x.get("authorId") in linked and len(x.get("text") or "") >= 200:
                    _FB[x["id"]] = (x.get("text") or "", x["authorId"], x.get("date") or "", x.get("url") or "")
        except Exception: pass
    return _FB
_WT = None
def watch():
    """الاتهامات المرصودة خارج المكتبة (tools/shubuhat-watch.py ← data/shubuhat/watch.json)."""
    global _WT
    if _WT is None:
        p = os.path.join(D, "watch.json"); _WT = J(p) if os.path.exists(p) else {"items": []}
    return _WT
def watch_due():
    """الجديد، ثم ما لم يوجد له رد: يُعاد كل أسبوعين حتى أربع مرات لأن المكتبة ومنشورات المشايخ تزيد."""
    old = time.strftime("%Y-%m-%d", time.gmtime(time.time() - 14 * 86400)); I = watch()["items"]
    return [x for x in I if x["st"] == "new"] + [x for x in I if x["st"] == "needs" and x.get("tr", "") < old and x.get("n", 0) < 4]
_AF = {}
def art_pages(aid):
    f = (articles().get(aid) or ("", "", "", ""))[3]
    if f not in _AF:
        p = os.path.join(ROOT, "data", "articles", f + ".json")
        try: _AF.clear(); _AF[f] = J(p) if os.path.exists(p) else {}
        except Exception: _AF[f] = {}
    return ((_AF.get(f) or {}).get(aid) or {}).get("pages") or []

def dawah_sources():
    """مصادر الشبهة: كتب الدعوة ثم مقالاتها (مكتبة الدعوة السلفية خاصة)."""
    out = [("f", i) for i, _ in sorted(fb_posts().items(), key=lambda x: x[1][2], reverse=True)]  # منشورات الحسابات المرتبطة: الجديد يُفحص كل يوم
    out += [("b", b["id"]) for b in cat()["b"].values() if b.get("col") == "dawah" and b.get("type") != "article"]
    out += [("a", i) for i, v in sorted(articles().items(), key=lambda x: (not (ACC.search(x[1][0]) and DAWAH_RX.search(norm(x[1][0]))), x[1][3])) if v[2] == "dawah"]  # ما عنوانه رد على اتهام أولًا، ثم بترتيب ملف الشهر: يُحمَّل كل ملف مرة
    return out
def label(kind, sid):
    if kind == "w":
        v = next((x for x in watch()["items"] if x["id"] == sid), {}); return "%s (%s%s)" % (v.get("t", ""), v.get("src", ""), "، " + v["d"] if v.get("d") else ""), v.get("src", "")
    if kind == "f":
        v = fb_posts().get(sid) or ("", "", "", ""); return "منشور على فيسبوك" + (" (" + v[2] + ")" if v[2] else ""), cat()["a"].get(v[1], v[1])
    if kind == "b":
        b = cat()["b"].get(sid) or {}; return b.get("title") or sid, cat()["a"].get(b.get("authorId"), "")
    v = articles().get(sid) or (sid, "", "", ""); return v[0] or sid, cat()["a"].get(v[1], v[1])

# موضوع القسم: شبهة على الإسلام والسنة ومنهج السلف أو على الدعوة السلفية ورموزها (لا إشكالات الشروح العادية)
TOPIC = re.compile("|".join(norm(w) for w in ("السلف|السلفي|السنة النبوية|السنه النبويه|منكري السنة|حجية|الصحابة|الشريعة|الإسلام|الاسلام|الدين|البدع|التكفير|تكفير|الحجاب|المرأة|المراه|الجهاد|"
                        "العلماني|الديمقراط|الإلحاد|الالحاد|الملحد|النصار|اليهود|المستشرق|الشيعة|الرافض|الأشاعر|الاشاعر|المعتزل|الصوفي|القبور|الأضرحة|"
                        "التوسل|الولاء|البراء|الخوارج|المرجئ|حزب النور|الدعوة|الدعوه|الوهابي|التطرف|الإرهاب|الارهاب|الحاكمية|الخلافة|الملاحدة|العقل|الردة|الرده|الرق|تعدد").split("|")))
STRONG = re.compile(r"شبه|يزعم|زعم|يشغب|يتهم|يعترض|اعتراض|احتج")
def relevant(claim):
    # إشكالات الشروح («فإن قيل» في معنى حديث) ليست شبهات: لا بد من صيغة شبهة صريحة وموضوع من موضوعات القسم
    return bool(STRONG.search(claim)) and bool(TOPIC.search(norm(claim)))

# الركنان المعمول بهما في القسم (data/shubuhat.json corners؛ توجيه المدير ١٢ ديسمبر ٢٠٢٦):
#   dawah: شبهات حول كيان الدعوة السلفية ورموزها ومواقفها (الدعوة وحزب النور ومشايخها ومواقفها السياسية والعلمية)
#   islam: شبهات تتعلق بالإسلام والسنة والشريعة والصحابة ومنهج السلف والفرق (ولو ذُكرت «السلفية» منهجًا عامًّا)
def _wpat(w):
    """كلمة/عبارة كاملة مع سوابقها (و، ف، ب، ك، ل، لل) لا جزءًا من كلمة أخرى (فلا تطابق «المقدم» «المقدمة»)."""
    w = norm(w); core = w[2:] if w.startswith("ال") else w; pre = r"(?:[وف]?(?:[بك]?ال|لل))" if w.startswith("ال") else r"[وفبكل]{0,2}"
    return r"(?:^|\s)" + pre + re.escape(core) + r"(?=\s|$)"
DAWAH_RX = re.compile("|".join(_wpat(w) for w in (
    "الدعوة السلفية|الدعوه السلفيه|دعوتنا|حزب النور|ابناء الدعوة|مشايخ الدعوة|شيوخ الدعوة|رموز الدعوة|الشيخ ياسر|برهامي|المقدم|حطيبة|"
    "عبد المنعم الشحات|الشحات|سعيد عبد العظيم|أحمد فريد|احمد فريد|أبو إدريس|ابو ادريس|محمد إسماعيل|نائب رئيس الدعوة|موقع أنا السلفي|انا السلفي|"
    "صوت السلف|المدرسة السلفية بالإسكندرية|سلفيو الإسكندرية|سلفيي الاسكندرية|30 يونيو|٣٠ يونيو|رابعة|الانتخابات|الترشح|البرلمان|الدستور|"
    "المادة الثانية|مرسي|السيسي|الإخوان|الاخوان|المشاركة السياسية").split("|")))
CORNER_HINT = ("dawah: شبهة حول كيان الدعوة السلفية ورموزها ومشايخها ومواقفها (ومنها حزب النور ومواقفه السياسية)؛ "
               "islam: شبهة تتعلق بالإسلام أو السنة أو الشريعة أو الصحابة أو منهج السلف عمومًا أو الفرق والأفكار المخالفة")
def corner(c):
    """تصنيف محلي بلا نموذج: ذكر كيان الدعوة أو رموزها أو مواقفها في الشبهة (وزن ٢) أو جوابها (وزن ١)."""
    k = 2 * len(DAWAH_RX.findall(norm(c["claim"]))) + len(DAWAH_RX.findall(norm(c.get("ans", ""))))
    return "dawah" if k >= 2 else "islam"

def stem(w):
    if len(w) > 5 and w[0] in "وف" and w[1:3] == "ال": w = w[1:]
    if w.startswith("ال") and len(w) > 4: w = w[2:]
    elif len(w) > 4 and w[0] in "وف" and w[1:] not in STOP: w = w[1:]
    return w

def keyterms(t, n=6):
    """الكلمات الدالة على الشبهة: أطول الكلمات غير الشائعة."""
    ws = [stem(w) for w in norm(t).split() if not re.search(r"(.)\1\1|^اا", w)]
    seen, out = set(), []
    for w in sorted((w for w in ws if len(w) > 3 and w not in STOP), key=lambda w: -len(w)):
        if w not in seen: seen.add(w); out.append(w)
    return out[:n]

def mine_source(kind, sid):
    """مواضع «شبهة ← جواب» في المصدر: النصان حرفيًّا والصفحة."""
    pg = pages_of(sid) if kind == "b" else [(fb_posts().get(sid) or ("",))[0]] if kind == "f" else art_pages(sid); found = mine_rebut(kind, sid)
    if found: return found
    for i, p in enumerate(pg):
        t = plain(p)
        for m in Q_RX.finditer(t):
            a0 = m.start(); s0 = max(t.rfind(".", 0, a0), t.rfind("\n", 0, a0)) + 1
            nxt = t[m.end():m.end() + 1600]; am = A_RX.search(nxt)
            if not am or am.start() < 25: continue  # لا شبهة بلا جواب في الموضع نفسه
            claim = re.sub(r"^[□•▪◦\-–\s]+", "", t[s0:m.end() + am.start()].strip(" :؛،\n"))
            if not (40 <= len(claim) <= 700) or re.search(r"\.{5,}|…{2,}|□", claim): continue  # أسطر الفهارس ليست شبهات
            ans = nxt[am.start():am.start() + 1400]; cut = max(ans.rfind("."), ans.rfind("\n"))
            ans = (ans[:cut + 1] if cut > 300 else ans).strip()
            if len(ans) < 120 or not relevant(claim): continue
            found.append({"src": {"k": kind, "id": sid, "p": i + 1}, "claim": claim, "ans": ans, "kw": keyterms(claim)})
    return found

# مقال أو منشور كتبه صاحبه كله ردًّا على اتهام (طلب المدير ٢٨ ديسمبر): لا تجتمع فيه صيغتا «فإن قيل… فالجواب»، فيُعرف بعنوانه أو مطلعه
ACC = re.compile(r"(?<![ء-ي])(?:و|ب|ل)?(?:ال)?(?:رد(?:ود)?(?:ًا|ا)? على|اتهام|اتهامات|متهم|تهمة|افتراء|افتراءات|فرية|أكذوبة|أكاذيب|كذب|شبهة|شبهات|توضيح|حقيقة|تلبيس|مغالطة|مغالطات|دعوى|مزاعم|يزعم|زعموا|خيانة|خان|مداهنة|ركون|تناقض|متناقض|عمالة|عملاء|باعوا|خذلان)(?![ء-ي])")
def mine_rebut(kind, sid):
    if kind == "b": return []
    if kind == "f": v = fb_posts().get(sid) or ("",); ttl, pg = "", [v[0]]
    else: ttl, pg = articles().get(sid, ("",))[0], art_pages(sid)
    t = plain("\n".join(x for x in pg[:3] if isinstance(x, str))); hd = ttl if kind == "a" else t[:220]
    if re.search(r"هل يجوز|ما حكم|حكم |فتوى", hd) or not ACC.search(hd) or len(t) < 500: return []  # الفتاوى لها قسمها
    t = re.sub(r"^\s*(?:الحمد لله[^؛\n]{0,160}أما بعد\s*[؛،:.]?|السؤال\s*:)\s*", "", t)
    if kind == "f" and not re.search(r"اتهام|يتهم|افتراء|شبه|زعم|أكاذيب|يكذب|كذب|رد(?:ا|ًا)? على|تناقض|خيان|ينتقد|تشويه|مداهن", hd): return []
    ent = len(DAWAH_RX.findall(norm(hd + " " + t[:2500])))
    if ent < 2 and not (STRONG.search(hd) and TOPIC.search(norm(hd))): return []
    p0 = t[:700]; cut = max(p0.rfind(x) for x in (".", "؛", "؟", "\n")); cut = cut if cut > 120 else 500
    claim = (ttl + ": " if ttl else "") + t[:cut + 1].strip(); ans = t[cut + 1:cut + 2600]; z = max(ans.rfind("."), ans.rfind("\n")); ans = (ans[:z + 1] if z > 600 else ans).strip()
    if len(ans) < 250: return []
    return [{"src": {"k": kind, "id": sid, "p": 1}, "claim": claim[:900], "ans": ans, "kw": keyterms(hd + " " + t[:cut])}]

def jacc(a, b):
    a, b = set(a), set(b); return len(a & b) / max(1, len(a | b))

def published():
    try: return [(x["id"], keyterms(" ".join([x.get("q", ""), x.get("claim", "")]), 10)) for x in J(os.path.join(ROOT, "data", "shubuhat.json"))["items"]]
    except Exception: return []

def witnesses(cands, minutes):
    """شواهد الرد لكل شبهة من كل المحتوى: الدعوة أولًا (كتبها ثم مقالاتها وصوت السلف)، ثم منشورات حسابات مؤلفيها على فيسبوك، ثم سائر المقالات، ثم كتب التراث؛ نص حرفي (≤ ٥٠٠ حرف) بموضعه."""
    t0 = time.time(); need = {i: c["kw"] for i, c in enumerate(cands) if len(c["kw"]) >= 3}
    for c in cands: c.setdefault("ev", [])
    def scan(kind, sid, cl):
        pg = pages_of(sid) if kind == "b" else [fb_posts().get(sid, ("",))[0]] if kind == "f" else art_pages(sid)
        b = cat()["b"].get(sid) or {}; grp = ("fb:" + fb_posts().get(sid, ("", ""))[1]) if kind == "f" else (b.get("set") or re.sub(r"-v\d+$", "", sid))
        for pi, p in enumerate(pg):
            n = norm(p)
            for i, kw in need.items():
                c = cands[i]
                if len(c["ev"]) >= 6 or c["src"]["id"] == sid or any(e["g"] == grp for e in c["ev"]): continue
                h = sum(1 for w in kw if w in n)
                if h < max(3, len(kw) - 2): continue
                t = plain(p); k = norm(t).find(kw[0])
                # الموضع في النص الأصلي تقريبيًّا: بداية الفقرة التي فيها أولى الكلمات
                pos = max(0, int(len(t) * k / max(1, len(norm(t)))) - 150); s = t[pos:pos + 500]
                s = s[s.find(" ") + 1:] if pos else s
                c["ev"].append({"k": kind, "id": sid, "g": grp, "p": pi + 1, "col": cl, "h": h, "q": s.strip()})
    order = [("b", b["id"], "dawah") for b in cat()["b"].values() if b.get("col") == "dawah"]
    # الترتيب (طلب المدير ١٩ ديسمبر): كتب الدعوة، ثم مقالاتها وبياناتها وفتاوى صوت السلف، ثم منشورات حسابات مؤلفي الدعوة على فيسبوك،
    # ثم سائر المقالات، ثم كتب أهل العلم في المكتبة العامة (للجانب العلمي الشرعي)
    order += [("a", i, "dawah") for i, v in sorted(articles().items(), key=lambda x: x[1][3]) if v[2] == "dawah"]
    order += [("f", i, "fb") for i in fb_posts()]
    order += [("a", i, v[2] or "art") for i, v in sorted(articles().items(), key=lambda x: x[1][3]) if v[2] != "dawah"]
    order += [("b", b["id"], "turath") for b in cat()["b"].values() if b.get("col") != "dawah"]
    done = 0
    for kind, sid, cl in order:
        if time.time() - t0 > 60 * minutes or all(len(c["ev"]) >= 6 for c in cands): break
        scan(kind, sid, cl); done += 1
    for c in cands: c["ev"].sort(key=lambda e: ({"dawah": 0, "fb": 1}.get(e["col"], 2), -e["h"]))
    return done, len(order)

DRAFT = """المطلوب: بطاقة «شبهة ورد» لقسم «شبهات وردود» في مكتبة الدعوة السلفية، من النصوص التالية وحدها.

الشبهة كما وردت في مصدرها من مكتبة الدعوة [[S]]:
{claim}

الجواب في الموضع نفسه [[S]]:
{ans}

شواهد الرد من محتوى الموقع (كل شاهد بمرجعه):
{ev}

هذه بطاقة رد على شبهة، لا فتوى: لا تبدأ بـ«يجوز» أو «لا يجوز»، ولا تكتب جواب مستفتٍ. رتب الرد هكذا: تحرير الدعوى كما يقولها أصحابها بإنصاف، ثم موضع الخلل فيها، ثم الوقائع الثابتة بتواريخها ومصادرها، ثم التأصيل الشرعي، ثم خلاصة الموقف الصحيح. والواقعة التي لا دليل عليها في النصوص لا تُذكر، ولا يُتهم صاحب الشبهة في نيته.
اكتب بعربية علمية هادئة، بلا سباب ولا تهويل، ولا تضف قولًا ولا حديثًا ولا حكمًا من عندك، وأتبع كل معلومة بمرجعها [[…]] كما ورد.
أخرج JSON وحده:
{{"q": "الشبهة بصيغة دعوى تُنسب إلى قائلها، لا سؤالًا: «دعوى أن …» أو «اتهام … بـ…» أو «شبهة أن …» (≤ ٢٠ كلمة)",
 "corner": "dawah أو islam — {hint}",
 "ax": ["محور أو محوران"],
 "brief": "الرد المختصر (٢–٣ جمل) [[مرجع]]",
 "flaws": [{{"t": "وجه من وجوه الخلل في الشبهة [[مرجع]]"}}],
 "detail": ["فقرات الرد التفصيلي [[مرجع]]"],
 "cites": [{{"ref": "المرجع", "q": "اقتباس حرفي قصير من نصه"}}]}}"""

def draft(c, refs):
    import tashjir as T
    if c["src"]["k"] == "w": c = {**c, "ans": "(هذا اتهام منشور خارج المكتبة وليس معه جواب. الرد من الشواهد وحدها. ولا تنسب إلى صاحب الاتهام إلا ما في نصه أعلاه. وإن لم يكن في الشواهد رد على هذه الدعوى بعينها فأخرج {\"q\": \"\"} ولا تتكلف ردًّا.)"}
    ev = "\n\n".join("[[E%d]] %s\n%s" % (i + 1, refs["E%d" % (i + 1)][0], e["q"]) for i, e in enumerate(c["ev"][:5]))
    os.environ["AIGW_PRIMARY"] = "0"  # الصياغة بـGemini الأدق من نصيب الشبهات نفسه (ق-٢٨)، والمجاني بديلًا إذا لم يُجب: أول جولة رصد أظهرت ضعف صياغة المجاني
    out = T.gemini(DRAFT.format(claim=c["claim"], ans=c["ans"], ev=ev or "(لا شواهد)", hint=CORNER_HINT))
    if not isinstance(out, dict) or not out.get("q"): return None, ["رد غير صالح من المحرك"]
    if c["src"]["k"] == "w" and re.search(r"لم يرد في النصوص|لا يوجد دليل نصي|لم يرد في الشواهد|لا تتضمن النصوص|لا يوجد في النصوص", str(out.get("brief"))): return None, ["لا رد في الشواهد على هذه الدعوى"]
    texts = {"S": norm(c["claim"] + " " + c["ans"]), **{"E%d" % (i + 1): norm(e["q"]) for i, e in enumerate(c["ev"][:5])}}
    warn = []
    def clean(v):
        if isinstance(v, str): return re.sub(r"\[\[([^\]]+)\]\]", lambda m: m.group(0) if m.group(1) in texts else "", v).strip()
        if isinstance(v, list): return [y for y in (clean(z) for z in v) if y not in ("", None, [], {})]
        if isinstance(v, dict): return {k: clean(z) for k, z in v.items()}
        return v
    warn += list(getattr(T, "CRITIC_LAST", []))  # ملاحظات الناقد (مزوّد مختلف بقائمة فحص الخبير radd)
    out = clean(out); cites = []
    for x in out.get("cites") or []:
        r, q = (x or {}).get("ref", "").strip("[] "), norm((x or {}).get("q"))
        if r in texts and q and q[:60] in texts[r]: cites.append((r, x["q"]))
        else: warn.append("اقتباس لم يوجد حرفيًّا فحُذف: " + str((x or {}).get("q"))[:60])
    out["cites"] = cites
    return out, warn

def eng_of():
    import tashjir as T
    return (getattr(T, "LAST_ENG", None) or [None])[0] or "aigw"

def to_item(c, out, refs):
    """بذرة بطاقة على صيغة data/shubuhat.json يفتحها المحرر القائم (محجوبة حتى تعتمدها الإدارة)."""
    def lib(r, q):
        k, i, p = refs[r][1]
        if k == "w":  # موضع الاتهام خارج المكتبة برابطه وتاريخه
            v = next((x for x in watch()["items"] if x["id"] == i), {}); return {"kind": "external", "id": i, "q": q, "t": v.get("t", ""), "a": v.get("src", ""), "d": v.get("d", ""), "l": v.get("u", "")}
        if k == "f":  # منشور فيسبوك: شاهد خارجي برابطه وتاريخه
            v = fb_posts().get(i) or ("", "", "", ""); return {"kind": "external", "id": i, "q": q, "t": "منشور على فيسبوك", "a": refs[r][2], "d": v[2], "l": v[3]}
        return {"kind": "library", "id": i, "p": p, "q": q, "t": refs[r][0].split(" — ص")[0], "a": refs[r][2]}
    cites = [lib("S", c["claim"][:300])] + [lib(r, q) for r, q in (out or {}).get("cites", []) if r != "S"]
    if not out:  # بلا صياغة: البطاقة من النصين وشواهدهما فقط، والإدارة تصوغ السؤال والرد المختصر
        cites += [lib("E%d" % (i + 1), e["q"][:300]) for i, e in enumerate(c["ev"][:4])]
    for i, x in enumerate(cites): x["n"] = i + 1
    sub = lambda s: re.sub(r"\[\[(S|E\d+)\]\]", lambda m: "[" + str(next((x["n"] for x in cites if x["id"] == refs[m.group(1)][1][1]), "")) + "]", s or "")
    def sub(s, one=sub):
        """شاهد حُذف لأن نصه لم يثبت: تُرفع الجملة التي لم يبق لها عزو سواه، ولا يبقى قوس فارغ."""
        s = one(s)
        if "[]" not in s: return s
        P = re.split(r"(?<=[.؟!])\s+", s); return " ".join(re.sub(r"\s*\[+\]+", "", p) for p in P if "[]" not in p or re.search(r"\[\d+\]", p)).strip()
    det = [y for y in (sub(p) for p in (out or {}).get("detail") or []) if y] or [c["ans"]]
    q0 = re.sub(r"\s+", " ", re.sub(r"^[\u200e\u200f\s]*(?:ال)?شبهة(?: \S+)?\s*[:：]\s*(?:قولهم\s*[:：]\s*)?", "", c["claim"])).strip()
    return {"q": (out or {}).get("q") or q0[:160], "claim": c["claim"], "brief": sub((out or {}).get("brief", "")),
            "flaws": [{"t": sub(f.get("t", ""))} for f in (out or {}).get("flaws") or [] if isinstance(f, dict)],
            "folds": [{"t": "الرد التفصيلي", "p": det}, {"t": "الروابط والشواهد", "p": ["%s — %s" % (refs["E%d" % (i + 1)][0], e["q"][:240]) for i, e in enumerate(c["ev"][:5])]}],
            "cites": cites, "corner": c["corner"],
            "ax": (out or {}).get("ax") or [], "chips": [], "closing": [], "refs": [], "confirm": [], "related": [], "relx": []}

def main():
    a = sys.argv[1:]
    mx = int(a[a.index("--max") + 1]) if "--max" in a else int(os.environ.get("SHB_MAX", "6"))
    only = a[a.index("--only") + 1] if "--only" in a else None
    dodraft = "--no-draft" not in a and os.environ.get("SHB_DRAFT", "1") == "1"
    sp, qp, dp = os.path.join(D, "mine-state.json"), os.path.join(D, "queue.json"), os.path.join(D, "drafts.json")
    st = J(sp) if os.path.exists(sp) else {"done": []}; qu = J(qp) if os.path.exists(qp) else {"q": []}
    dr = J(dp) if os.path.exists(dp) else {"note": "مسودات «شبهات وردود» المستخرجة آليًّا (tools/shubuhat-mine.py): لا تظهر للزوار؛ تُفتح في محرر #/shubuhat محجوبةً، وتنشرها الإدارة بعد المراجعة.", "items": []}
    for x in dr["items"]:  # المسودات السابقة لتصنيف الركنين تُصنَّف محليًّا
        if not x.get("corner"):
            it = x.get("item") or {}; x["corner"] = it["corner"] = it.get("corner") or corner({"claim": it.get("claim", ""), "ans": " ".join((it.get("folds") or [{}])[0].get("p") or [])})
    done = set(st["done"]); pub = published(); have = [x["kw"] for x in dr["items"]]
    rb = set(st.get("rb") or [])  # مقالات الرد على الاتهام تُفحص مرة بالطريقة الجديدة ولو سبق فحصها
    again = lambda k, i: k == "a" and i not in rb and ACC.search(articles()[i][0])
    srcs = [(k, i) for k, i in dawah_sources() if (only and i == only) or (not only and (i not in done or again(k, i)))]
    qd = [x["id"] for x in qu["q"]]; srcs.sort(key=lambda s: (s[1] not in qd, {"f": 0, "b": 2}.get(s[0], 1 if ACC.search(articles().get(s[1], ("",))[0]) and DAWAH_RX.search(norm(articles()[s[1]][0])) else 3)))
    cands, used, t0 = [], [], time.time()
    for kind, sid in srcs:
        if len(cands) >= mx * 3 or time.time() - t0 > 60 * float(os.environ.get("SHB_MINE_MIN", "15")): break
        if kind == "f" and sum(c["src"]["k"] == "f" for c in cands) >= max(1, mx // 3): continue  # لا تستأثر المنشورات بالجولة؛ والباقي للغد
        for c in mine_source(kind, sid):
            if any(jacc(c["kw"], k) >= .5 for _, k in pub) or any(jacc(c["kw"], k) >= .5 for k in have + [x["kw"] for x in cands]): continue
            cands.append(c)
        used.append(sid)
    if not only:  # المرصود خارج المكتبة أولًا: نصف الجولة، والاتهام بلا شاهدين من المكتبة لا يُصاغ له رد
        W0 = [{"src": {"k": "w", "id": x["id"], "p": 1}, "claim": x["t"] + ((". " + x["x"]) if x.get("x") else ""), "ans": "", "kw": x["kw"][:6]} for x in watch_due()[:max(1, mx // 2) * 3]]
        cands = W0 + cands
    nw = sum(c["src"]["k"] == "w" for c in cands); mx = mx + nw
    late = {c["src"]["id"] for c in cands[mx:]} - {c["src"]["id"] for c in cands[:mx]}; used = [u for u in used if u not in late]  # ما لم يسعه اليوم يعود غدًا ولا يضيع
    cands = cands[:mx]
    n, tot = witnesses(cands, float(os.environ.get("SHB_SCAN_MIN", "25"))) if cands else (0, 0)
    rep, made, wst, wq = [], 0, {x["id"]: x for x in watch()["items"]}, 0
    for c in cands:
        if c["src"]["k"] == "w":
            x = wst[c["src"]["id"]]; good = [e for e in c["ev"] if e["col"] in ("dawah", "fb")]
            if len(good) < 2 and not (x["c"] == "islam" and len(c["ev"]) >= 2): x.update(st="needs", tr=time.strftime("%Y-%m-%d"), n=x.get("n", 0) + 1); continue
            if wq >= max(1, (mx - nw) // 2): continue  # ما زاد على نصف الجولة يبقى جديدًا للغد
        s = c["src"]; t, au = label(s["k"], s["id"])
        refs = {"S": ("%s — ص %d" % (t, s["p"]), (s["k"], s["id"], s["p"]), au)}
        for i, e in enumerate(c["ev"][:5]):
            et, ea = label(e["k"], e["id"]); refs["E%d" % (i + 1)] = ((et if e["k"] == "f" else "%s — ص %d" % (et, e["p"])), (e["k"], e["id"], e["p"]), ea)
        out, warn = (draft(c, refs) if dodraft else (None, []))
        if s["k"] == "w":
            wq += 1; x = wst[s["id"]]
            if dodraft and not out:  # لا رد مناسب في الشواهد، أو لم يجب المحرك: لا تُختلق بطاقة
                x.update(st="needs", tr=time.strftime("%Y-%m-%d"), n=x.get("n", 0) + 1); continue
            x["st"] = "draft"; warn.append("اتهام مرصود خارج المكتبة: راجع رابطه الأصلي وسياقه قبل النشر")
        loc = corner(c) if s["k"] != "w" else x["c"]; ai = (out or {}).get("corner")
        c["corner"] = "dawah" if loc == "dawah" else (ai if ai in ("dawah", "islam") else "islam")
        if ai in ("dawah", "islam") and ai != c["corner"]: warn.append("اقترح المحرك الركن «%s» وصنّفها الفحص المحلي «%s»؛ تُراجع" % (ai, c["corner"]))
        item = to_item(c, out, refs)
        did = "d%s-%d-%d" % (s["id"], s["p"], len(dr["items"]) + 1)
        dr["items"].append({"did": did, "st": "draft", "corner": c["corner"], "at": time.strftime("%Y-%m-%d"), "x": "radd", "kw": c["kw"],
                            "src": {**s, "t": t, "a": au}, "nev": len(c["ev"]), "eng": eng_of() if out else "texts", "warn": warn, "item": item})
        made += 1; rep.append("- «%s» (%s ص %d)، %d شاهدًا%s" % (item["q"][:70], t[:40], s["p"], len(c["ev"]), "، صياغة مسودة" if out else ""))
        print(rep[-1], flush=True)
    st["done"] = sorted(done | set(used)); st["rb"] = sorted(rb | {i for i in used if i in articles() and ACC.search(articles()[i][0])}); st["at"] = time.strftime("%Y-%m-%d"); W(sp, st)
    if watch()["items"]: W(os.path.join(D, "watch.json"), watch())
    nd = sum(x["st"] == "needs" for x in watch()["items"])
    if nd: rep.append("• اتهامات مرصودة لا رد لها في المكتبة بعد: %d (تنتظر رد المشايخ)" % nd)
    qu["q"] = [x for x in qu["q"] if x["id"] not in used]; W(qp, qu)
    dr["at"] = time.strftime("%Y-%m-%d"); W(dp, dr)
    open(os.path.join(ROOT, ".shubuhat-report.txt"), "w", encoding="utf-8").write(
        ("🛡️ <b>شبهات وردود</b>: %d مسودة جديدة من مكتبة الدعوة للمراجعة (#/shubuhat)\n" % made + "\n".join(rep[:12])) if made else "")
    print("مصادر مفحوصة:", len(used), "• مسودات:", made, "• مصادر الشواهد الممسوحة: %d/%d" % (n, tot))

if __name__ == "__main__":
    main()
