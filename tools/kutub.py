#!/usr/bin/env python3
"""كتب السنة المشهورة في قسم الحديث (البند ٤٥): يستخرج الأحاديث المسندة من نصوص الصحيحين والسنن والموطأ وغيرها في المكتبة.
بداية الحديث: سطر يبدأ بصيغة الأداء (حدثنا/حدثني/أخبرنا/أخبرني/أنبأنا…) وقد يسبقها رقم المصنف أو «#».
لكل حديث: رقمه عند المصنف إن ورد في النص (وإلا تسلسله في نسخة المكتبة)، والكتاب والباب، والصحابي (الراوي الأعلى)،
والمتن (ما بين «» وإلا ما بعد آخر «قال» بعد ذكر النبي ﷺ)، والطرف، والصفحة للرجوع إلى النص كاملًا بإسناده.
المخرج: data/hadith/k/<الكتاب>.json = {"t": العنوان، "items": [[رقم، صفحة، كتاب، باب، صحابي، طرف]], "m": {رقم: متن}}
وdata/hadith/k/_list.json. يُحمَّل كل كتاب عند طلبه فلا يثقل القسم."""
import json, os, re, glob, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hadith_keep as HK  # لا يُكتب متن مجرد فوق مشكول طابقه حرفًا بحرف
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); D = os.path.join(ROOT, "data"); OUT = os.path.join(D, "hadith", "k")
BOOKS = [("bukhari", "صحيح البخاري"), ("muslim", "صحيح مسلم"), ("abudawud", "سنن أبي داود"), ("tirmidhi", "جامع الترمذي"), ("nasai", "سنن النسائي"), ("ibnmajah", "سنن ابن ماجه"), ("muwatta", "موطأ مالك"), ("darimi", "سنن الدارمي"),
         # كتب السنة المشهورة الأخرى (طلب المدير ١٣ نوفمبر): ما كان نصه في المكتبة يُستخرج الآن، وما يُستورد (tools/turath-list.json) يُستخرج حين يصل
         ("musnadahmad", "مسند الإمام أحمد"), ("sunankubra", "السنن الكبرى للبيهقي"), ("shuabiman", "شعب الإيمان للبيهقي"), ("adabmufrad", "الأدب المفرد للبخاري"),
         ("shamail", "الشمائل المحمدية للترمذي"), ("amalyawm", "عمل اليوم والليلة لابن السني"), ("baghawisunna", "شرح السنة للبغوي"),
         ("ibnkhuzayma", "صحيح ابن خزيمة"), ("ibnhibban", "صحيح ابن حبان"), ("mustadrak", "المستدرك على الصحيحين للحاكم"), ("daraqutni", "سنن الدارقطني"),
         ("nasaikubra", "السنن الكبرى للنسائي"), ("ibnabishayba", "مصنف ابن أبي شيبة"), ("abdrazzaq", "مصنف عبد الرزاق"), ("tayalisi", "مسند أبي داود الطيالسي"),
         ("humaydi", "مسند الحميدي"), ("abuyala", "مسند أبي يعلى الموصلي"), ("tabaranikabir", "المعجم الكبير للطبراني"), ("tabaraniawsat", "المعجم الأوسط للطبراني"),
         ("tabaranisaghir", "المعجم الصغير للطبراني"), ("ibnjarud", "المنتقى لابن الجارود"), ("saidmansur", "سنن سعيد بن منصور"), ("tahawimaani", "شرح معاني الآثار للطحاوي"),
         ("abuawana", "مستخرج أبي عوانة"), ("bazzar", "مسند البزار"), ("musnadshafii", "مسند الشافعي")]
DIA = re.compile(r"[ً-ْٰـ]")
def nz(s): s = DIA.sub("", s or ""); s = re.sub("[أإآٱ]", "ا", s).replace("ى", "ي").replace("ة", "ه"); return re.sub(r"\s+", " ", s).strip()
AR = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")
START = re.compile(r"^\s*#?\s*(?:\(?\s*([\d٠-٩]{1,5})\s*\)?\s*[-–.]?\s*)?(?:\(\s*([\d٠-٩]{1,5})\s*\)\s*[-–.]?\s*)?(?:و)?(?:حدثنا|حدثني|حدثناه|حدثنيه|أخبرنا|أخبرني|أخبرناه|أنبأنا|أنبأني|ثنا|نا)\b")
NUMLINE = re.compile(r"^\s*#?\s*([\d٠-٩]{1,5})\s*[-–]\s*$")
PROPHET = r"(?:رسول الله|النبي|نبي الله)"
LAST = [""]
def sahabi(t):
    """الراوي الأعلى من السند وحده (tools/hadith_rawi.py)؛ وما لم يثبت يبقى فارغًا."""
    import hadith_rawi as W
    c = W.clean(t); return W.rawi(c, sanad_end(c))[0]
def lead_from(t, m, r, at, c):
    """مطلع الحديث من حلقة الصحابي في السند إلى أول المتن، بلفظ الكتاب وتشكيله."""
    H = hlead(); N, ix = H.nmap(re.sub(r"⦗[^⦘]*⦘", lambda x: " " * len(x[0]), t)); w = [x for x in H.nmap(m)[0].split() if len(x) > 1]
    if not r or at < 0 or len(w) < 2: return ""
    nm = H.nmap(c[at:at + 60])[0].strip(); st = N.find(nm[:40].strip()); st0 = st
    while st0 >= 0: st, st0 = st0, N.find(nm[:40].strip(), st0 + 1)  # آخر موضع
    if st < 0: return ""
    k = -1
    for L in (6, 4, 3, 2):
        k = N.find(" ".join(w[:L]), st)
        if k >= 0: break
    if k <= st: return ""
    l = re.sub(r"⦗[^⦘]*⦘|#?\s*\[ص:[^\]]*\]", " ", t[ix[st]:ix[k]]); l = re.sub(r"\s+", " ", l).strip(); l = re.sub(r"[\s«\"(\[،:-]+$", "", l).strip()
    return l if 4 <= len(l) <= 900 and not re.search(r"\(\s*ح\s*\)", l) else ""
def matn(t):
    if " * " in t: return t.split(" * ", 1)[1][:1500].strip()  # نسخة النسائي وغيرها: «*» بين الإسناد والمتن
    q = re.findall(r"«([^»]{6,})»", t) or re.findall(r'"([^"]{6,})"', t)
    if q: return " … ".join(x.strip() for x in q)[:1500]
    m2 = list(re.finditer(PROPHET + r"(?:\s*-?\s*صلى الله عليه (?:وآله )?وسلم\s*-?)?\s*(?:(?:قال|يقول|فقال)\s*)?:\s*", t))
    if m2: return t[m2[-1].end():][:1500].strip(" *")
    m = list(re.finditer(PROPHET + r"[^:]{0,40}?(?:قال|يقول|فقال)(?![ء-ي])\s*:?\s*", t))
    r = (t[m[-1].end():] if m else t)[:1500].strip(" *")
    if re.match(r"^(?:و)?(?:حدثنا|حدثني|أخبرنا|أخبرني|أنبأنا)", r):  # لا متن ظاهر: ما بعد آخر «قال:» بعد الإسناد
        k = [x.end() for x in re.finditer(r"(?:قال|قالت|يقول)\s*:\s*", r)]
        if k: r = r[k[-1]:]
    return r
def revoc(m, t):
    """المتن المستخرج من النص المجرد ← لفظه نفسه بتشكيل الكتاب المطبوع. صيغ الاستخراج تعمل على المجرد، فكان المتن يُحفظ بلا
    حركات وإن كانت في الأصل (٢٧ ديسمبر ٢٠٢٦: البخاري كله تقريبًا). لا يُمس حرف: إن لم توجد قطعة بلفظها عاد المتن كما هو."""
    pos = [i for i, c in enumerate(t) if not DIA.match(c)]; base = "".join(t[i] for i in pos); out, at = [], 0
    for part in m.split(" … "):
        i = base.find(part, at)
        if i < 0: i = base.find(part)
        if i < 0 or not part: return m
        at = i + len(part); out.append(t[pos[i]:pos[at] if at < len(pos) else len(t)].strip())
    return " … ".join(out)
def pages_of(bid):
    fs = [os.path.join(D, "books", bid + ".json")] if os.path.exists(os.path.join(D, "books", bid + ".json")) else sorted(glob.glob(os.path.join(ROOT, "vols", bid + "-v*.json")))
    out = []
    for f in fs:
        vid = os.path.basename(f)[:-5]
        for i, p in enumerate(json.load(open(f, encoding="utf-8")).get("pages") or []): out.append((vid, i + 1, p if isinstance(p, str) else ""))
    return out
PAGEMARK = re.compile(r"\s*⦗[^⦘]*⦘\s*")
REFBLK = re.compile(r"\s*\[(?:ر:|انظر:?|وانظر:?)?\s*[٠-٩\d][^\]]*\]\.?")
TAKHRIJ = re.compile(r"\s*أخرجه (?:مسلم|أبو داود|الترمذي|النسائي|ابن ماجه|أحمد|مالك)\b")
def clean_bugha(m):
    """نسخة البخاري (تحقيق مصطفى البغا): بعد المتن تأتي كتلة أرقام الأطراف [٥٤، …] ثم «أخرجه مسلم…» ثم شرح الغريب
    (غير مشكول) فيلتصق ذلك بالمتن؛ يُقطع عند أول كتلة أرقام أو «أخرجه» (البند ٦-د من وثيقة التطوير)، وتُزال علامات الصفحات ⦗ ⦘."""
    m = PAGEMARK.sub(" ", m)
    k = [x.start() for x in (REFBLK.search(m), TAKHRIJ.search(m)) if x]
    if k and min(k) > 0: m = m[:min(k)]
    return re.sub(r"\s+", " ", m).strip()
FOLLOW = re.compile(r"^(?:و?قال أبو عبد الله|و?تابعه|و?رواه|و?زاد |و?قال [^()]{2,70}?[،:]\s*(?:حدثن|أخبرن|عن\s|سمعت))")
def hlead(p=[None]):
    if p[0] is None:
        import importlib.util as iu
        sp = iu.spec_from_file_location("hlead", os.path.join(ROOT, "tools", "hadith-lead.py")); p[0] = iu.module_from_spec(sp); sp.loader.exec_module(p[0])
    return p[0]
def sanad_end(t):
    """موضع نهاية الإسناد في سطر متصل: أول نقطتين لا يليهما صيغة تحديث (قاعدة tools/hadith-lead.py نفسها)."""
    H, q = hlead(), 0
    while True:
        c = t.find(":", q)
        if c < 0: return -1
        a = H.nmap(t[c + 1:c + 90])[0].strip()
        if not H.CONT.match(" " + a + " ") and not H.MORE.match(a + " "): return c + 1
        q = c + 1
def bugha_matn(lines, m):
    """متن البخاري من كتلته كلها حين أخطأه الاستخراج العام: كان يأخذ آخر «النبي ﷺ: …» وقد يكون متابعة أو جوابًا أخيرًا في القصة أو حاشية
    (الحديث ١٠ كان يظهر بمتابعة عبد الأعلى بدل «المسلم من سلم المسلمون»؛ ٢٨ ديسمبر ٢٠٢٦، ق-٥٨). يُرد المتن العام إن كان صحيحًا."""
    L, more = [], []  # more: متابعة فيها لفظ مرفوع تام فتبقى بعد المتن
    for i, x in enumerate(lines):
        x = PAGEMARK.sub(" ", x).strip(); d = DIA.sub("", x)
        if re.match(r"^\[(?:ر:|انظر|وانظر)?\s*[٠-٩\d]", d) or TAKHRIJ.match(" " + d): break  # ما بعد أرقام الأطراف حواشٍ
        if L and FOLLOW.match(d) and any("(" in DIA.sub("", y) or len(y) > 40 for y in L[1:] or L):  # المتابعات الإسنادية بعد تمام المتن
            if len(d) > 110 and re.search(r"\([^()]{12,}\)", d): more.append(x)
            continue
        if x: L.append(x)
    if not L: return m
    q = max(re.findall(r"\(([^()]{12,})\)", " ".join(DIA.sub("", x) for x in L)), key=len, default="")
    W = lambda t: set(re.sub(r"[^ء-ي ]", " ", nz(t)).split())
    w = W(q or ""); have = W(m)
    if q and (len(w) < 4 or len(w & have) >= .7 * len(w)): return m
    if not q and len(L) > 1 and len(W(" ".join(L[1:])) & have) >= .5 * len(W(" ".join(L[1:]))): return m
    t = " ".join(L); c = sanad_end(t)
    if c < 0: return m
    r = t[c:]
    r = re.sub(r"\s+", " ", REFBLK.sub("", r)).strip()
    if len(nz(r)) < 12: return m
    # لا يُستبدل المعروض إلا بأتم منه: فإن كان المعروض لفظًا في متابعة طويلة بقيت بعد المتن
    if more and len(have & W(" ".join(more))) > .6 * len(have) and len(have) > 6: r += " " + " ".join(more)
    return re.sub(r"\s+", " ", REFBLK.sub("", r)).strip()
TCOM = re.compile(r"^(?:و?هذا (?:حديث|الحديث|أصح|قول|الباب)|و?هكذا|و?في الباب|و?في الحديث|و?في هذا الباب|و?قد (?:روي|روى|رواه|رووا|اختلف|ذهب|رخص|كره)|و?حديث [ء-ي]+ .{0,80}حديث|حديث |و?العمل على|و?قال (?:أبو|محمد|أحمد|ابن|عبد|غير|بعض|إسحاق|قتيبة|الشافعي|سفيان|وكيع|بكر)|و?(?:لا )?نعرف|إنما |و?ذكر |سمعت |و?روى |_|#|[٠-٩\d]+ -)")
TEND = re.compile(r"\s*(?:\(ح\)\s*و?حدثن|و?في الباب عن|هذا حديث (?:حسن|غريب|صحيح|ضعيف|قد رو|رو)|هكذا حدثنا|و?قد روي هذا الحديث|حديث [ء-ي ]{2,40} حديث (?:حسن|غريب|صحيح))")
def tirmidhi_matn(lines, m):
    """نسخة الترمذي تُغلق علامة التنصيص عند أول طرف الحديث: «إنما الأعمال بالنية،» وإنما لامرئ ما نوى…، فكان المتن يُقطع هناك في ٢١٩٩ حديثًا
    (٢ يناير ٢٠٢٧، ق-١٠١). المتن من أول التنصيص إلى آخر فقرته، ويُكمَّل من الفقرة التالية إن قطعتها نهاية الصفحة، ولا يدخل كلام الترمذي بعده."""
    L = [x for x in (PAGEMARK.sub(" ", x).strip() for x in lines) if x]; T_ = ""
    for x in L:
        d = DIA.sub("", x)
        if T_ and (re.search(r"[.؟!]\s*»?\s*$", T_) or TCOM.match(d)): break
        T_ += (" " if T_ else "") + x
        if d.startswith("_"): break
    i = T_.find("«")
    if i < 0: return m
    r = T_[i:]; pos = [k for k, c in enumerate(r) if not DIA.match(c)]; b = "".join(r[k] for k in pos); z = TEND.search(b)
    if z: r = r[:pos[z.start()]]
    r = re.sub(r"\s+", " ", re.sub("[«»]", "", r)).strip()[:4000]
    sk = lambda x: re.sub(r"[^ء-ي]", "", DIA.sub("", x))
    return r if len(sk(r)) > len(sk(m)) and sk(m.split(" … ")[0])[:30] in sk(r) else m
GLOSS = re.compile(r"(?<=[.\])»])\s*\(([^()]{2,70})\)\s+(?=(\S+))")
NEXTN = re.compile(r"(?:^|\s)([٠-٩\d]{1,4}\s*-\s+(?=[(«]?[ء-ي]))")
def cut_gloss(m, lead=""):
    """يقطع الشرح، ويُبقي ما بعده إن كان حديثًا تاليًا برقمه (٣٨٦٢ وبعده «٣٨٦٣ - وعن قتادة…»)."""
    k = cut_gloss1(m, lead)
    if k == m: return m
    x = NEXTN.search(m[len(k):])
    return k + (" " + cut_gloss(m[len(k):][x.start(1):], k) if x else "")
def cut_gloss1(m, lead=""):
    """شرح الغريب للبغا الملتصق بالمتن: «…. (لفظ) شرحه» بعد تمام جملة، واللفظ المشروح مذكور قبله بحروفه في الحديث (٣٠ ديسمبر ٢٠٢٦، ق-٧٥).
    ولا يُقطع عند قوس لم يُذكر لفظه من قبل: فقد يكون من كلام النبي ﷺ في الحوار."""
    for x in GLOSS.finditer(m):
        if re.match(r"^(?:ف|و)?(?:قال|قالت|قلت|قالوا|قلنا|ثم)\b", DIA.sub("", x[2])): continue
        b = nz(lead + " " + m[:x.start()]).split(); w = [t for t in nz(x[1]).split() if len(t) > 1]
        near = lambda t: any(t == y or (len(t) > 2 and (t in y or (len(y) > 2 and y in t))) for y in b)
        tail = m[x.end():]; bare = lambda t: len(re.findall("[ً-ْ]", t)) < .12 * max(1, len(t))
        if len(tail) >= 5 and bare(x[1] + tail) and not bare(m[:x.start()]) or ".." in x[1]: return m[:x.start()].strip()  # شرح غير مشكول بعد متن مشكول
        if w and sum(map(near, w)) >= .75 * len(w) and len(nz(m[:x.start()])) >= 8: return re.sub(r"\s*\[[^\]]*[٠-٩\d][^\]]*\]\.?\s*$", "", m[:x.start()]).strip()
    return m
NUMD = [0]
def parse(bid):
    NUMD[0] = 0
    items, kitab, bab, cur, pend, seq = [], "", "", None, None, 0
    def close():
        nonlocal cur
        if cur:
            t = re.sub(r"\s+", " ", " ".join(cur["l"])).strip(); t0 = DIA.sub("", t); m = matn(t); LAST[0] = t
            if re.match(r"^(?:و)?(?:حدثنا|حدثني|أخبرنا|أخبرني|أنبأنا)", DIA.sub("", m)): m = revoc(matn(t0), t)  # النص المشكول: صيغ البحث تعمل على المجرد، والمتن يُحفظ بتشكيله
            ok = len(nz(m)) >= 12  # الشرط على النص قبل التنقية: الجواب القصير («نعم.») متن صحيح بعد القطع فلا يسقط الحديث
            if bid == "bukhari": m = bugha_matn(cur["l"], clean_bugha(m) or m); m = cut_gloss(m, t[:400])
            if bid == "tirmidhi": m = tirmidhi_matn(cur["l"], m)
            if ok and len(nz(m)) >= (2 if bid == "bukhari" else 12): items.append([cur["n"], cur["v"], cur["p"], kitab, bab, sahabi(t0), " ".join(nz(m).split()[:7]), m])
        cur = None
    for vid, p, pg in pages_of(bid):
        for line in re.sub(r"<[^>]+>", "", pg.split("______")[0]).split("\n"):
            lv = line.strip()
            if not lv: continue
            # نسخ الشاملة المشكولة (١٣ نوفمبر): التشكيل يمنع مطابقة «حدثنا» و«باب» و«كتاب»، فهبط البخاري إلى ٤٤ حديثًا ومسلم والترمذي والنسائي إلى صفر.
            # فالتعرف على البنية من النص المجرد، والمتن يُحفظ بتشكيله.
            l = DIA.sub("", lv)
            if l.startswith("[قال الشيخ") or l in ("صحيح", "حسن", "ضعيف"): continue  # حكم الألباني الملحق بنسخة الشاملة
            mn = NUMLINE.match(l)
            if mn: pend = int(mn.group(1).translate(AR)); continue
            h = l.lstrip("#").strip()
            h2 = re.sub(r"^[\(\s\d٠-٩\-–.]+|[\)\s]+$", "", h)
            if l.startswith("#") and re.match(r"^(?:كتاب|أبواب|ابواب)\b", h2) and len(h2) < 100: close(); kitab = re.sub(r"^كتاب\s+(?=أبواب)", "", h2)[:90]; continue
            if re.match(r"^\(?\s*(?:[\d٠-٩]+\s*[-–]?\s*)?باب\b", h) and len(h) < 220: close(); bab = re.sub(r"^\(?\s*[\d٠-٩]+\s*[-–]?\s*|\)\s*$", "", h)[:160]; continue
            m = START.match(l)
            if m:
                close(); seq += 1; NUMD[0] += 1 if (m.group(1) or pend) else 0; g1 = m.group(2) or m.group(1)  # «١ - (٨)» في مسلم: الأول تسلسل الكتاب، وما بين القوسين الرقم المعتمد (عبد الباقي)
                n = int(g1.translate(AR)) if g1 else (pend or seq); pend = None
                if bid == "bukhari" and n == 63 and "عوف" in l: n = 63.01  # أثر الحسن في القراءة على العالم؛ والحديث ٦٣ هو حديث ضمام بعده
                cur = {"n": n, "v": vid, "p": p, "l": [re.sub(r"^\s*#?\s*(?:\(?\s*[\d٠-٩]{1,5}\s*\)?\s*[-–.]?\s*){1,2}", "", lv)]}
            elif cur is not None and not l.startswith("#"):
                if re.match(r"^قال (?:أبو عيسى|أبو داود|أبو عبد الرحمن|مالك|أبو محمد)", l): close(); continue  # كلام المصنف بعد الحديث
                cur["l"].append(lv)
    close()
    return items
def main():
    only = set(sys.argv[1:])  # كتب بعينها: python3 tools/kutub.py tirmidhi
    os.makedirs(OUT, exist_ok=True); lst = json.load(open(os.path.join(OUT, "_list.json"), encoding="utf-8")) if only else {}
    for bid, title in BOOKS:
        if only and bid not in only: continue
        if not pages_of(bid): continue
        L = parse(bid)
        seen = set(); rows, M = [], {}; voc = HK.index(HK.load(bid, base=OUT)); M0, L0 = {}, {}
        for d0, kd in ((M0, "m"), (L0, "l")):
            for f in glob.glob(os.path.join(OUT, bid, kd + "[0-9]*.json")): d0.update(json.load(open(f, encoding="utf-8")))
        for n, v, p, k, b, s, tarf, m in L:
            key = n
            while key in seen: key = round(key + 0.01, 2)  # رقم مكرر (روايات تحت رقم واحد)
            seen.add(key); rows.append([key, v, p, k, b, s, tarf]); M[str(key)] = HK.keep(m, voc)
        # الفهرس خفيف، والمتون في أجزاء (٥٠٠ حديث للجزء) تُحمَّل عند الحاجة
        for k in range(0, len(rows), 500):
            os.makedirs(os.path.join(OUT, bid), exist_ok=True)
            json.dump({str(r[0]): M[str(r[0])] for r in rows[k:k + 500]}, open(os.path.join(OUT, bid, "m%d.json" % (k // 500)), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        # المطلع (الراوي قبل المتن) يتبع متنه: ما تغير متنه يُعاد مطلعه، وما لم يتغير يبقى مطلعه بتشكيله؛ والأجزاء على ترتيب المتون
        H, ch = hlead(), [r for r in rows if HK.skel(M0.get(str(r[0]), "")) != HK.skel(M[str(r[0])])]
        if M0 and L0 and ch:
            for r in ch:
                k = str(r[0]); l = H.lead_of(H.pages_of(r[1]), int(r[2] or 0), M[k], r[5])
                if bid in H.NINE: l = H.fuller(bid, r, M[k], l)
                L0.pop(k, None)
                if l: L0[k] = l
            for k in range(0, len(rows), 500): json.dump({str(r[0]): L0[str(r[0])] for r in rows[k:k + 500] if str(r[0]) in L0}, open(os.path.join(OUT, bid, "l%d.json" % (k // 500)), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
            print("  تغيّر متن %d حديثًا فأُعيد مطلعها" % len(ch))
        json.dump({"t": title, "items": rows}, open(os.path.join(OUT, bid + ".json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        lst[bid] = {"t": title, "n": len(rows), "seq": 1 if NUMD[0] < len(rows) * 0.5 else 0}; print(title, len(rows))
    json.dump(lst, open(os.path.join(OUT, "_list.json"), "w", encoding="utf-8"), ensure_ascii=False)
    import subprocess; subprocess.run([sys.executable, os.path.join(ROOT, "tools", "hadith_rawi.py")] + [b for b in "bukhari muslim abudawud nasai tirmidhi ibnmajah muwatta darimi musnadahmad".split() if not only or b in only], check=True)  # الراوي ومطلع الحديث
if __name__ == "__main__":
    main()
