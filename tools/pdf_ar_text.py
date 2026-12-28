#!/usr/bin/env python3
"""نص عربي سليم من PDF رقمي (مصدَّر من Word أو متصفح) بلا نموذج ولا حصة: يبني السطر من إحداثيات الحروف نفسها.

أدوات الاستخراج المعتادة تعكس «لا» إلى «ال» (خلائق ← خالئق) وتقلب الأقواس والأرقام وتزحزح الحركات؛ وهنا:
  - الحرف عديم العرض قبل اللام هو ألف «لا» المعكوسة: يُرد إلى موضعه (حقيقة في الملف لا تخمين).
  - ترتيب الحروف من يمين السطر إلى يساره، والأرقام واللاتيني من اليسار.
  - ترويسة الصفحة وتذييلها المتكرران يُنزعان، ورقم الصفحة المطبوع يصير تسميتها.
  - السطر الذي يبلغ الهامش يتصل بما بعده، والخط الأكبر عنوان.
"""
import re, collections, statistics, unicodedata

MARK = re.compile(r"[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed]")
ALEF = "اأإآٱ"
NUM = r"[0-9٠-٩]+(?:[.,:/٫٬][0-9٠-٩]+)*"
LTR = re.compile(r"[A-Za-z][A-Za-z0-9 .,:/@_\-&'+?=%#]*[A-Za-z0-9/]|[A-Za-z]|" + NUM)
FORMS = re.compile(r"[\ufb50-\ufdff\ufe70-\ufeff]")
KEEP = "ﷺﷻ﴾﴿ﷲ"


def flip(t):
    """الترتيب البصري (يمين ← يسار) إلى المنطقي: الأرقام واللاتيني تُقرأ من اليسار."""
    return re.sub(r"[A-Za-z0-9٠-٩.,:/٫٬@_\-&'+?=%# ]*[A-Za-z0-9٠-٩]", lambda m: _run(m.group(0)), t)


def _run(s):
    if re.search("[A-Za-z]", s):
        lead = len(s) - len(s.lstrip(" .,:/-")); return s[:lead] + s[lead:][::-1]
    return re.sub(NUM, lambda m: m.group(0)[::-1], s)


def line_text(cl):
    """cl: [[x0, x1, نص الرسم, حركاته, حجمه]]؛ كل رسم بنصه كاملًا كما في الملف («لا» رسم واحد مرتب)، والحركة على حرفها بموضعها."""
    cl = sorted(cl, key=lambda c: -(c[0] + c[1])); out = ""; prev = None
    for x0, x1, t, mk, sz in cl:
        if prev is not None and prev - x1 > .22 * sz and t != " " and not out.endswith(" "): out += " "
        m = "".join(k for _, k in sorted(mk, key=lambda k: -ord(k[1]) if k[1] == "\u0651" else 0))  # الشدة قبل الحركة كضبط المكتبة
        if len(t) == 2 and t[0] == "ل" and t[1] in ALEF and mk:  # حركة «لا»: ما وقع في يمين الرسم للام، وما في يساره للألف؛ والتنوين بعدهما
            mid = (x0 + x1) / 2; L_ = "".join(k for x, k in mk if x >= mid and k != "\u064b"); out += t[0] + L_ + t[1] + "".join(k for x, k in mk if not (x >= mid and k != "\u064b"))
        else: out += t[:1] + m + t[1:] if len(t) < 3 else t
        prev = x0
    return flip(out)


def clean(t):
    t = "".join(c if c in KEEP or not FORMS.match(c) else unicodedata.normalize("NFKC", c) for c in t)
    t = re.sub("([اويى])([\u064b-\u0652]*)([\u0653-\u0655])", lambda m: unicodedata.normalize("NFC", ("ي" if m.group(1) == "ى" else m.group(1)) + m.group(3)) + m.group(2), t)
    t = t.replace("ﷲ", "الله").replace("\u00a0", " ").replace("\u0640", "")
    t = re.sub(r"[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff\u00ad\x00-\x08\x0b-\x1f]", "", t)
    t = t.replace("ی", "ي").replace("ک", "ك") if re.search("[یک]", t) else t
    t = re.sub(r" +([،؛:.؟!»)\]])", r"\1", t); t = re.sub(r"([«(\[]) +", r"\1", t)
    return re.sub(r"[ \t]+", " ", t).strip()


def _walk(o):
    from pdfminer.layout import LTChar
    if isinstance(o, LTChar): yield o
    elif hasattr(o, "__iter__"):
        for x in o: yield from _walk(x)


def mark_dir(pages):
    """أين حرف الحركة في ترتيب الملف: الرسم التالي لها (+1، كتصدير المتصفح) أم السابق (-1، كغيره)؟ يُقاس بوقوعها داخل حدوده."""
    v = {1: 0, -1: 0}
    for pg in pages:
        cs = [c for c in _walk(pg) if c.get_text().strip()]; mk = [bool(MARK.match(c.get_text())) for c in cs]
        for i, c in enumerate(cs):
            if not mk[i]: continue
            for d in (1, -1):
                j = i + d
                while 0 <= j < len(cs) and mk[j]: j += d
                if 0 <= j < len(cs): v[d] += cs[j].x0 - .5 <= c.x0 <= cs[j].x1 + .5
    return 1 if v[1] >= v[-1] else -1


def page_lines(page, mdir=1):
    """[(أعلى، أسفل، يسار، يمين، حجم الخط، عريض، نص)] مرتبة من أعلى؛ page من pdfminer بلا تحليل تخطيط. يعيد معها عدد الرسوم المجهولة النص."""
    H = page.height; base, marks, bad, seen, order = [], [], 0, set(), []
    for c in _walk(page):
        t = c.get_text(); sz = abs(c.matrix[3]) or abs(c.matrix[0]) or c.size; sz = sz * (c.fontsize if hasattr(c, "fontsize") and abs(sz) <= 2 else 1)
        if sz <= 2: sz = c.size
        if t.startswith("(cid:") or t == "\x00" or re.search(r"[\ue000-\uf8ff\ufffd]", t):
            bad += 1; continue
        t = "".join(x if x in KEEP or not FORMS.match(x) else unicodedata.normalize("NFKC", x) for x in t)
        if len(t) > 1 and t[0] == " ": t = t.strip() or " "  # حركة منفردة بصيغة العرض
        if not t or t in "\u200b\u200c\u200d\u200e\u200f\ufeff\u0640": continue
        k = (t, round(c.x0 * 4 / sz), round(c.matrix[5] * 4 / sz))
        if k in seen: continue  # العريض المصطنع يرسم الحرف مرتين في موضعه
        seen.add(k); x0, x1, y = min(c.x0, c.x1), max(c.x0, c.x1), c.matrix[5]
        it = [x0, x1, t, [], sz, y, "bold" in c.fontname.lower()]
        (marks if MARK.match(t) else base).append(it); order.append(it)
    near = {}
    for i, it in enumerate(order):
        if not MARK.match(it[2]): continue
        j = i + mdir
        while 0 <= j < len(order) and MARK.match(order[j][2]): j += mdir
        if 0 <= j < len(order) and order[j][2].strip():
            c = order[j]
            if c[0] - .45 * it[4] <= it[0] <= c[1] + .45 * it[4] and abs(c[5] - it[5]) < 1.1 * it[4]: near[id(it)] = c
    base.sort(key=lambda c: -c[5]); L = []
    for c in base:
        l = next((l for l in L[-4:] if abs(l["y"] - c[5]) < .3 * max(l["sz"], c[4])), None)
        if not l: l = {"y": c[5], "sz": c[4], "c": []}; L.append(l)
        l["c"].append(c); l["sz"] = max(l["sz"], c[4])
    for m in marks:
        x = (m[0] + m[1]) / 2; best = None
        if id(m) in near: near[id(m)][3].append((x, m[2])); continue
        for l in L:
            dy = abs(l["y"] - m[5])
            if dy > 1.1 * l["sz"]: continue
            for c in l["c"]:
                if c[2] == " ": continue
                dx = 0 if c[0] - .01 <= x <= c[1] + .01 else min(abs(x - c[0]), abs(x - c[1])); v = dy + 3 * dx
                if best is None or v < best[0]: best = (v, c)
        if best and best[0] < 1.6 * m[4]: best[1][3].append((x, m[2]))
    out = []
    for l in L:
        cs = l["c"]; vis = [c for c in cs if c[2].strip()]
        if not vis: continue
        sz = collections.Counter(round(c[4] * 2) / 2 for c in vis).most_common(1)[0][0]
        out.append((H - l["y"] - .8 * sz, H - l["y"] + .25 * sz, min(c[0] for c in vis), max(c[1] for c in vis), sz, sum(c[6] for c in vis) > .6 * len(vis), line_text([c[:5] for c in cs])))
    out.sort(key=lambda r: r[0])
    return out, bad


def key(t): return re.sub(r"[0-9٠-٩\W_]+", " ", t).strip()


def extract(path, only=None):
    """{pages, toc, pl, stat}: الصفحات بصيغة المكتبة (# للعنوان، وفقرة في كل سطر)."""
    import logging; logging.getLogger("pdfminer").setLevel(logging.ERROR)
    from pdfminer.high_level import extract_pages
    L, H, bad = [], [], 0
    head = []; it = extract_pages(path, laparams=None, page_numbers=only and [i - 1 for i in only])
    for pg in it:
        head.append(pg)
        if len(head) >= 12: break
    md = mark_dir(head); import itertools
    for pg in itertools.chain(head, it):
        r, b = page_lines(pg, md); L.append(r); H.append(pg.height); bad += b
    N = len(L)
    # الأقواس تُرسم معكوسة في السطر العربي، وبعض البرامج يسجلها بصورتها وبعضها بمعناها: يُحسم بالأغلب في الكتاب
    o = c = 0
    for ls in L:
        for x in ls:
            for a, b in ("()", "[]", "«»", "﴿﴾"): o += len(re.findall(r"\%s[^()\[\]«»﴿﴾]{1,60}\%s" % (a, b), x[6])); c += len(re.findall(r"\%s[^()\[\]«»﴿﴾]{1,60}\%s" % (b, a), x[6]))
    if c > o:
        T = str.maketrans("()[]«»﴿﴾<>{}", ")(][»«﴾﴿><}{")
        L = [[x[:6] + (x[6].translate(T),) for x in ls] for ls in L]
    L = [[x[:6] + (clean(x[6]),) for x in ls] for ls in L]
    size = collections.Counter(); rep = collections.Counter()
    for ls, h in zip(L, H):
        for x in ls: size[x[4]] += len(x[6])
        for t in {key(x[6]) for x in ls[:2] + ls[-2:] if x[1] < h * .13 or x[0] > h * .87}: rep[t] += 1
    body = size.most_common(1)[0][0] if size else 12
    pages, pl, heads = [], [], []
    for i, (ls, h) in enumerate(zip(L, H)):
        lab = None; keep = []
        for x in ls:
            edge = x[1] < h * .13 or x[0] > h * .87
            if edge and re.fullmatch(r"[\W_]*(?:صفحة|ص)?[\W_]*([0-9٠-٩]{1,4})[\W_]*", x[6]):
                lab = lab or re.search(r"[0-9٠-٩]+", x[6]).group(0); continue
            if edge and key(x[6]) and rep[key(x[6])] >= max(4, .04 * N):  # ترويسة أو تذييل متكرر
                m = re.search(r"(?:^|\s)([0-9٠-٩]{1,4})(?:$|\s)", x[6]); lab = lab or (m and m.group(1)); continue
            if x[6]: keep.append(x)
        left = min((x[2] for x in keep if x[4] == body), default=0); right = max((x[3] for x in keep if x[4] == body), default=1); w = max(1, right - left)
        # الحاشية: ذيل متصل في أسفل الصفحة بخط أصغر من المتن
        fi = len(keep)
        while fi and keep[fi - 1][4] <= body * .9: fi -= 1
        if fi == 0 or fi == len(keep) or keep[fi][0] < .45 * h or not re.match(r"[(\[*]?\s*[0-9٠-٩*]", keep[fi][6]): fi = len(keep) + 1
        par, prev = [], None
        for xi, x in enumerate(keep):
            if xi == fi: par.append("______"); prev = None
            t = x[6]; hd = x[4] >= body * 1.14 and len(t) <= 110 and re.search("[ء-ي]", t) and not re.search("[﴿﴾]", t)
            if hd:
                lv = 1 if x[4] >= body * 1.55 else 2
                if par and prev and prev[7] == lv and x[0] - prev[1] < .9 * (x[1] - x[0]) and par[-1].startswith("#" * lv + " "): par[-1] += " " + t
                else: par.append("#" * lv + " " + t)
                prev = x + (lv,); continue
            join = par and prev and not prev[7] and prev[2] <= left + .06 * w and x[4] <= prev[4] * 1.05 and x[4] >= prev[4] * .95 \
                and x[0] - prev[1] < 1.1 * (x[1] - x[0]) and not re.match(r"(?:[-•▪◆*]|[(\[]?[0-9٠-٩]{1,3}[)\].-])\s*", t)
            if join: par[-1] += " " + t
            else: par.append(t)
            prev = x + (0,)
        for p in par:
            m = re.match(r"(#+) (.+)", p)
            if m: heads.append({"t": m.group(2), "p": i + 1, "l": len(m.group(1))})
        pages.append("\n".join(par)); pl.append(lab)
    toc = [] if only else outline(path, N)
    if len(toc) < 3:
        c = collections.Counter(x["t"] for x in heads)
        toc = [{k: v for k, v in x.items() if k != "l" or v > 1} for x in heads if c[x["t"]] < 4]
    A = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")
    return {"pages": pages, "toc": toc, "pl": ["ص %s" % (int(x.translate(A)) if x else i + 1) for i, x in enumerate(pl)], "body": body, "badglyph": bad}


def outline(path, n):
    """فهرس الملف نفسه (الإشارات المرجعية) إن وُجد، برقم صفحته."""
    from pypdf import PdfReader
    try:
        rd = PdfReader(path); out = []
        def go(xs, l):
            for x in xs:
                if isinstance(x, list): go(x, l + 1); continue
                try: p = rd.get_destination_page_number(x) + 1
                except Exception: continue
                t = clean(str(x.title or ""))
                if t and 1 <= p <= n: out.append({"t": t, "p": p, **({"l": min(l, 4)} if l > 1 else {})})
        go(rd.outline, 1); return out
    except Exception: return []


def words(t): return re.findall(r"[ء-ي]{2,}", MARK.sub("", t))


def quality(pages, lex):
    """نسبة الكلمات المعروفة في معجم المكتبة، ورموز الخط المجهولة (كخطوط المصحف المرسومة رموزًا)."""
    ws = [w for p in pages for w in words(p)]; pua = sum(len(re.findall(r"[\ue000-\uf8ff\ufffd]", p)) for p in pages)
    return {"words": len(ws), "known": round(sum(w in lex for w in ws) / max(1, len(ws)), 4), "pua": pua, "empty": sum(len(words(p)) < 5 for p in pages)}
