#!/usr/bin/env python3
"""مطلع الحديث من روايته في الكتاب (طلب المدير، ٢١ نوفمبر ٢٠٢٦): يُعرض الحديث في قسم الحديث بأسلوب القراءة المعتاد —
«عَنْ أَبِي هُرَيْرَةَ رَضِيَ اللهُ عَنْهُ، قَالَ: قَالَ رَسُولُ اللهِ ﷺ: …» أو «سَمِعْتُ رَسُولَ اللهِ ﷺ يَقُولُ» أو «حَدَّثَنَا الصَّادِقُ الْمَصْدُوقُ» —
بلفظ الكتاب والرواية نفسها، لا اسم الصحابي وحده.
لكل حديث: يُطابَق أول متنه في صفحته من الكتاب (والسابقة لها)، ويُرجع إلى أول سطر الحديث (صيغ التحديث)، ثم يُقتطع من النص الواقع
قبل المتن ما يبدأ بذكر الصحابي («عن فلان»، «سمعت»، «أن فلانًا») أو بذكر النبي ﷺ — فهو المطلع، وما قبله الإسناد.
المخرج: data/hadith/k/<كتاب>/l<i>.json بجانب أجزاء المتون (m<i>.json، ٥٠٠ حديث لكل جزء): {"رقم": "المطلع"}، وما لم يُعرف مطلعه لا يُكتب.
الاستعمال: python3 tools/hadith-lead.py [كتاب…] [--fix-matn]  (بلا وسائط: الكتب كلها)
--fix-matn: المتن المختلط بتعليق المحقق أو الإحالات (نسخة البغا من البخاري: «(…). [٢٨، ٥٨٨٢]. أخرجه…») يُستبدل به متن الكتاب نفسه
مشكولًا من فقرته في الصفحة، إذا اتفق أوله مع المخزَّن."""
import glob, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); K = os.path.join(ROOT, "data", "hadith", "k")
DIA = re.compile(r"[ً-ْٰـ]")
CHAIN0 = re.compile(r"^\s*(?:[\(\[]?[\d٠-٩]+[\)\]]?\s*[-–.ـ/]*\s*)*(?:و)?(?:حدثنا|حدثني|أخبرنا|أخبرني|أنبأنا|أنبأني|ثنا|سمعت|قال\s+(?:أبو|حدثنا|أخبرنا))")
PROPH = re.compile(r"(?:^|\s)(?:و?قال|أن|عن|سمعت|سمع|قالت|يقول|رأيت|كان)\s+(?:رسول\s+الله|النبي|نبي\s+الله)")
LEADV = r"(?:عن|سمعت|أن|أنه|أنها|قال|قالت|حدثني|حدثنا|أخبرني|أخبرنا)"


def nmap(s):
    out, idx = [], []
    for i, c in enumerate(s):
        if DIA.match(c): continue
        c = {"أ": "ا", "إ": "ا", "آ": "ا", "ٱ": "ا", "ى": "ي", "ة": "ه"}.get(c, c)
        if not re.match(r"[ء-ي0-9٠-٩]", c): c = " "
        if c == " " and out and out[-1] == " ": continue
        out.append(c); idx.append(i)
    return "".join(out), idx


def body(t): return re.sub(r"<[^>]+>", "", re.split(r"^\s*_{4,}\s*$", t or "", flags=re.M)[0])


POLLUTED = re.compile(r"\)\s*[.،]?\s*\(|\[[\d٠-٩][\d٠-٩،,\s]*\]|أخرجه|رقم\s*:|\(ر\s*:")


def book_matn(pages, p, matn):
    """المتن كما في صفحة الكتاب (مشكولًا): من أوله إلى آخر فقرته، بلا إحالات [..] ولا شرح المحقق بعده.
    يُستعمل حين يكون المتن المخزَّن مختلطًا بالتعليق (نسخة البغا من صحيح البخاري)."""
    prev = body(pages[p - 2]) if p >= 2 else ""
    txt = prev + "\n" + body(pages[p - 1] if 0 < p <= len(pages) else "")
    N, idx = nmap(txt); w = [x for x in nmap(matn)[0].split() if len(x) > 1]
    if len(w) < 3: return ""
    k = -1; pn = len(nmap(prev)[0])
    for L in (6, 4, 3):
        key = " ".join(w[:L]); k = N.find(key, max(0, pn - 400))
        if k < 0: k = N.find(key)
        if k >= 0: break
    if k < 0: return ""
    pos = idx[k]
    while pos > 0 and txt[pos - 1] in "(«\"": pos -= 1
    rest = txt[pos:]
    end = re.search(r"\n\s*\n|\n\s*[\d٠-٩]+\s*[-–]|\n\s*(?:باب|كتاب)\b", rest)
    seg = rest[:end.start()] if end else rest[:2500]
    seg = re.sub(r"\s*\[[\d٠-٩][\d٠-٩،,\s]*\]\s*\.?", " ", seg)
    seg = re.sub(r"#?\s*\[ص:\s*[\d٠-٩]+\]\s*", " ", seg)
    seg = re.sub(r"\s+", " ", seg).strip()
    # شرح المحقق في الفقرة نفسها بعد المتن («…). وهكذا نجد…»): يُقطع عند أول قوس إغلاق يليه كلام غير مشكول
    for m in re.finditer(r"\)\s*\.?", seg):
        after = seg[m.end():m.end() + 40]
        ar = len(re.findall(r"[\u0621-\u064A]", after))
        if not after.strip() or (ar >= 8 and len(DIA.findall(after)) < ar * 0.15):
            seg = seg[:m.end()].strip(); break
    return seg if 15 <= len(seg) <= 4000 else ""


def lead_of(pages, p, matn, sah):
    prev = body(pages[p - 2]) if p >= 2 else ""
    txt = prev + "\n" + body(pages[p - 1] if 0 < p <= len(pages) else "")
    N, idx = nmap(txt); w = [x for x in nmap(matn)[0].split() if len(x) > 1]
    if len(w) < 2: return ""
    k = -1; pn = len(nmap(prev)[0])
    for L in (6, 4, 3):
        key = " ".join(w[:L]); k = N.find(key, max(0, pn - 400))
        if k < 0: k = N.find(key)
        if k >= 0: break
    if k < 0: return ""
    pos = idx[k]; lines = txt[:pos].split("\n"); j = len(lines) - 1
    while j >= 0 and not CHAIN0.match(DIA.sub("", lines[j])): j -= 1
    if j < 0 or len(lines) - 1 - j > 6: return ""
    pre = "\n".join(lines[j:]); pn2, pidx = nmap(pre)
    st = -1
    if sah:
        sn = nmap(sah)[0].strip()
        if len(sn) >= 3:
            for m in re.finditer(r"(?:^|\s)%s\s+(?:\S+\s+){0,1}%s" % (LEADV, re.escape(sn)), pn2): st = m.start()
            if st < 0:
                i = pn2.rfind(sn)
                if i >= 0: st = i
    if st < 0:
        ms = list(PROPH.finditer(pn2))
        if ms: st = ms[-1].start()
    if st < 0: return ""
    while st < len(pn2) and pn2[st] == " ": st += 1
    lead = pre[pidx[st]:] if st < len(pidx) else ""
    lead = re.sub(r"#?\s*\[ص:\s*[\d٠-٩]+\]\s*|^#+\s*", " ", lead, flags=re.M)
    lead = re.sub(r"\s+", " ", lead).strip()
    lead = re.sub(r"[\s«\"(\[،:-]+$", "", lead).strip()
    if len(lead) < 4 or len(lead) > 400: return ""
    if nmap(lead)[0].strip() and nmap(matn)[0].startswith(nmap(lead)[0].strip()[:20]): return ""  # المتن يبدأ بالمطلع نفسه
    return lead


LINK = re.compile(r"(?:^|\s)(?:عن|سمعت|سمع|ان|حدثنا|حدثني|اخبرنا|اخبرني|انبانا|حدثته|حدثه|اخبره|اخبرته)\s")
CONT = re.compile(r"\s*(?:و|ف)?(?:حدثنا|حدثني|حدثه|حدثهم|اخبرنا|اخبرني|اخبره|اخبرهم|انبانا|انباني|ثنا|نا|انا|سمعت|سمع|قرات|قرئ|عن|قال|قالوا|قالا|حدثك|ح)\s")


# «… التيمي: أنه سمع علقمة يقول: سمعت عمر»، «… يعمر: أن أبا الأسود حدثه عن أبي ذر»: السند لم ينته بعد
MORE = re.compile(r"(?:و|ف)?(?:انه|انها|انهما|انهم|كان|كنت|ان(?:\s+\S+){1,7}?)\s+(?:سمع\S*|حدث(?:ه|ها|هم|ني|نا)|اخبر(?:ه|ها|هم|ني|نا)|يحدث|تحدث|يخبر|عن|زعم)\s|(?:يحدث|يخبر|تحدث|يذكر|يرفعه|زعم)\s")


def full_lead(pages, p, matn):
    """أول الحديث كاملًا (٢٧ ديسمبر ٢٠٢٦): المتن المخزَّن يبدأ أحيانًا من وسط القصة (بدء الوحي من «له ورقة: هذا الناموس»)، فيُؤخذ ما قبله
    من صفحة الكتاب نفسها: من آخر حلقة في الإسناد (عن الصحابي) إلى أول المخزَّن، في الحديث نفسه لا يتجاوزه إلى رقم آخر."""
    prev = body(pages[p - 2]) if p >= 2 else ""
    txt = prev + "\n" + body(pages[p - 1] if 0 < p <= len(pages) else "")
    N, idx = nmap(txt); w = [x for x in nmap(matn)[0].split()]; pn = len(nmap(prev)[0])
    if len(w) < 4: return ""
    key = " ".join(w[:6]); at = [m.start() for m in re.finditer(re.escape(key), N)]
    if len(at) != 1: return ""  # موضع واحد لا لبس فيه
    pos = idx[at[0]]; lines = txt[:pos].split("\n"); j = len(lines) - 1
    while j >= 0 and not CHAIN0.match(DIA.sub("", lines[j])): j -= 1
    if j < 0: return ""
    if any(re.match(r"\s*[\d٠-٩]+\s*(?:/[\d٠-٩ ]+)?[-–.]|\s*#|\s*\[[\d٠-٩]|\s*(?:باب|كتاب|أخرجه|\()\s", l) and not l.strip().startswith("(") for l in lines[j + 1:]): return ""
    pre = "\n".join(lines[j:]); q = 0; end = -1
    while True:  # نهاية الإسناد: أول نقطتين لا يليهما صيغة تحديث
        c = pre.find(":", q)
        if c < 0: break
        aft = nmap(pre[c + 1:c + 60])[0]
        if not CONT.match(" " + aft.strip() + " ") and not MORE.match(aft.strip() + " "): end = c; break
        q = c + 1
    if end < 0: return ""
    head, hi = nmap(pre[:end]); L = [m.start() for m in LINK.finditer(head + " ")]
    L = [i for i in L if not head[i:].strip().startswith("ان ")] or L
    if not L: return ""
    i = L[-1]
    while i < len(head) and head[i] == " ": i += 1
    out = re.sub(r"⦗[^⦘]*⦘|#?\s*\[ص:\s*[\d٠-٩]+\]|\[[\d٠-٩][\d٠-٩،,\s-]*\]", " ", pre[hi[i]:])
    out = re.sub(r"[\s«\"(\[،:-]+$", "", re.sub(r"\s+", " ", out).strip())
    out = re.sub(r"\s*\([\d٠-٩]{1,3}\)", "", out)  # أرقام الحواشي
    out = re.sub(r"^(?:%s\S*،?\s+)(?=(?:عن|عَنْ|عَنِ)\s)" % "[حأ]" , "", out)  # «حدثه، عن ابن عمر»
    if re.search("واللفظ ل|وقال الاخر|قال الاخر|جميعا عن", nmap(out)[0][:300]): return ""  # سند متشعب
    return out if len(out) <= 5000 else ""


def pages_of(vid, cache={}):
    if vid not in cache:
        cache.clear()
        for f in (os.path.join(ROOT, "data", "books", vid + ".json"), os.path.join(ROOT, "vols", vid + ".json")):
            if os.path.exists(f):
                try: cache[vid] = json.load(open(f, encoding="utf-8")).get("pages") or []
                except Exception: cache[vid] = []
                break
        else: cache[vid] = []
    return cache[vid]


NINE = "bukhari muslim abudawud nasai tirmidhi ibnmajah musnadahmad muwatta darimi".split(); FULL = []
FIXM = "--fix-matn" in sys.argv; fixed = [0]


def fuller(b, x, m, L):
    """المطلع كاملًا إن كان فيه من لفظ الحديث ما ليس في المطلع المختصر؛ وما كان إسنادًا محضًا لا يُبدَّل."""
    F = full_lead(pages_of(x[1]), int(x[2] or 0), m); f, l = nmap(F)[0].split(), nmap(L)[0].split()
    said = nmap(F.split(":", 1)[1])[0].split() if ":" in F else []
    if l and f[-len(l):] == l:  # ما زاد على المطلع القديم سند لا قصة: يبقى القديم
        add = " ".join(f[:-len(l)]); core = re.sub(r"(?:^|\s)(?:و)?(?:عن|سمعت|سمع|انه|انها|ان|حدثنا|حدثني|حدثه|اخبرنا|اخبرني|اخبره|قال|قالت|يقول|يحدث|رضي|الله|عنه|عنها|عنهما|بن|ابن|بنت|ابي|ابو|ابا|ام|عبد|النبي|رسول)(?=\s|$)", " ", add).split()
        if len(core) < 12: return L
    if len(f) <= len(l) + 5 or len(said) < 6 or re.search(r"\(\s*ح\s*\)", F): return L
    if L and " ".join(l)[-40:] != " ".join(f)[-len(" ".join(l)[-40:]):]: return L
    if L:  # يبقى ما كان مشكولًا من المطلع القديم بتشكيله
        N, ix = nmap(F); k = N.rstrip().rfind(" ".join(l))
        if k >= 0 and len(DIA.findall(L)) > len(DIA.findall(F[ix[k]:])): F = F[:ix[k]] + L
    FULL.append((b, x[0], F)); return F


def complete(b):
    """--full: يُكمل أوائل الأحاديث في الملفات القائمة وحدها، ولا يمس سائر المطالع ولا تشكيلها."""
    ix = json.load(open(os.path.join(K, b + ".json"), encoding="utf-8")).get("items") or []; n0 = len(FULL)
    for c in range(0, len(ix), 500):
        mf, lf = (os.path.join(K, b, "%s%d.json" % (t, c // 500)) for t in "ml")
        if not os.path.exists(mf): continue
        M = json.load(open(mf, encoding="utf-8")); O = json.load(open(lf, encoding="utf-8")) if os.path.exists(lf) else {}; ch = False
        for x in ix[c:c + 500]:
            k = str(x[0]); m = M.get(k) or ""
            if not m: continue
            L = fuller(b, x, m, O.get(k, ""))
            if L != O.get(k, ""): O[k] = L; ch = True
        if ch: json.dump(O, open(lf, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("%-12s أُكمل أول %d حديثًا" % (b, len(FULL) - n0), flush=True)


def run(b):
    ix = json.load(open(os.path.join(K, b + ".json"), encoding="utf-8")).get("items") or []
    got = tot = 0
    for c in range(0, len(ix), 500):
        mf = os.path.join(K, b, "m%d.json" % (c // 500))
        if not os.path.exists(mf): continue
        M = json.load(open(mf, encoding="utf-8")); out = {}; f0 = fixed[0]
        for x in ix[c:c + 500]:
            m = M.get(str(x[0])) or ""
            if not m: continue
            tot += 1
            if FIXM and POLLUTED.search(DIA.sub("", m)):  # متن مختلط بتعليق المحقق: يُستبدل به متن الكتاب نفسه مشكولًا
                bm = book_matn(pages_of(x[1]), int(x[2] or 0), m)
                if bm and nmap(bm)[0][:30] == nmap(m)[0][:30]: M[str(x[0])] = bm; m = bm; fixed[0] += 1
            L = lead_of(pages_of(x[1]), int(x[2] or 0), m, x[5] if len(x) > 5 else "")
            if b in NINE: L = fuller(b, x, m, L)
            if L: out[str(x[0])] = L; got += 1
        if FIXM and fixed[0] != f0: json.dump(M, open(mf, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        lf = os.path.join(K, b, "l%d.json" % (c // 500))
        if out: json.dump(out, open(lf, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        elif os.path.exists(lf): os.remove(lf)
    print("%-16s %6d/%6d (%d%%)" % (b, got, tot, 100 * got // max(1, tot)), flush=True)
    return got, tot


if __name__ == "__main__":
    L = json.load(open(os.path.join(K, "_list.json"), encoding="utf-8"))
    bs = [a for a in sys.argv[1:] if not a.startswith("--")] or list(L)
    G = T = 0
    if "--full" in sys.argv:
        for b in bs: complete(b)
        sys.exit()
    for b in bs:
        g, t = run(b); G += g; T += t
    print("المجموع: %d من %d%s" % (G, T, ("؛ ونُقّي %d متنًا مختلطًا بالتعليق" % fixed[0]) if FIXM else ""))
