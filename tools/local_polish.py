#!/usr/bin/env python3
"""تجهيز نص كتاب قبل إدخاله بأدوات المكتبة المجانية وحدها (بلا نموذج ولا حصة)، حتى يدخل في مراحله النهائية:
تنظيف الرموز ← الآيات (تصحيحها على المصحف وتمييزها) ← ترقيم العناصر والمسافات ← الفهرس ← مطابقة عينة بصورتها ← قائمة ما يُراجع.
لا تُغيَّر كلمة من كلام الشيخ: لا يُستبدل إلا نص آية ثبت موضعها في المصحف، ويُسجَّل في qfix. والكلمات المريبة تُذكر ولا تُصحَّح."""
import collections, difflib, importlib.util, os, re, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(ROOT, "tools"))
import pdf_ar_text as P


def mod(f):
    argv = sys.argv; sys.argv = argv[:1]
    try:
        sp = importlib.util.spec_from_file_location(re.sub(r"\W", "_", f), os.path.join(ROOT, "tools", f + ".py")); m = importlib.util.module_from_spec(sp); sp.loader.exec_module(m); return m
    finally: sys.argv = argv


class Kit:
    def __init__(self):
        self.F, self.NQ, self.SQ = mod("book-format"), mod("nawawi-quran"), mod("scan-qa")
        try: self.O = self.F.load_ocr()
        except Exception as x: print("تنظيف رموز الترضي غير متاح:", type(x).__name__); self.O = None
        self.qc = self.NQ.qc; self.ix, self.bi = self.NQ.build(); q = self.qc.load_quran(); self.ix = self.qc.Index(q, self.qc.load_tash(q))  # بنص المصحف المشكول
        self.qv = {w for v in self._verses(self.qc.load_quran()) for w in self.qc.norm(v).split()}

    def _verses(self, q):
        if isinstance(q, str): yield q
        elif isinstance(q, dict):
            for v in q.values(): yield from self._verses(v)
        elif isinstance(q, (list, tuple)):
            for v in q: yield from self._verses(v)


ITEM = re.compile(r"(?<=[.؛:،؟!»﴾)]) (?=(?:[(\[][0-9٠-٩]{1,2}[)\]]|[0-9٠-٩]{1,2} ?[-–.)]) ?[ء-ي])")


def tidy(t):
    """مسافات الترقيم، وكل عنصر من تعداد متتابع في سطره. لا يمس حرفًا."""
    body, sep, fn = t.partition("\n______\n"); out = []
    for l in body.split("\n"):
        l = re.sub(r" {2,}", " ", l).strip(); l = re.sub(r"\s+([،؛؟])", r"\1", l); l = re.sub(r"([،؛؟])(?=[ء-ي«﴿(])", r"\1 ", l); l = re.sub(r"(?<=[ء-ي])\.(?=[ء-ي]{3})", ". ", l)
        if not l: continue
        ps = ITEM.split(l) if not l.startswith("#") else [l]
        out += ps if len(ps) >= 3 else [l]  # عنصران فأكثر بعد المقدمة
    return "\n".join(out) + (sep + fn if sep else "")


def spell(body, kit, pi, fixes):
    """خطأ إملائي داخل آية ثبت موضعها («استعينو»): يُستبدل نصها بالمصحف إن كانت الكلمة المخالفة ليست من ألفاظ القرآن أصلًا.
    فإن كانت من ألفاظه (ملك/مالك) فقد تكون قراءة، فتُترك."""
    qc = kit.qc
    def rep(m):
        raw = m.group(1); f = kit.ix.find(raw)
        if re.search(r"\.{2,}|…|ٱ", raw) or not f or f.get("r", 0) < .97 or not f.get("uniq") or f.get("len", 0) < 4 or f.get("lead") or f.get("tail"): return m.group(0)
        new = kit.ix.exact(f); a, b = qc.norm(raw).split(), qc.norm(new or "").split(); d = [x for x, y in zip(a, b) if x != y]
        if len(a) != len(b) or not d or any(x in kit.qv for x in d): return m.group(0)
        fixes.append({"p": pi + 1, "from": raw[:300], "to": new[:300], "r": f["r"], "s": f["s"], "a": f["a"]}); return "﴿" + new + "﴾"
    return qc.VERSE.sub(rep, body)


def letters(t): return re.sub(r"[^ء-ي]", "", P.MARK.sub("", t))


def polish(sh, title, kit, ocr=False):
    """يعدّل sh في موضعه ويعيد إحصاء ما جرى."""
    st = collections.Counter(); fixes = []
    for i, p in enumerate(sh["pages"]):
        a, u = kit.F.sanitize(p, kit.O, ocr); st["رموز مجهولة"] += u
        b = tidy(a)
        if letters(b) == letters(a): a = b
        body, sep, fn = a.partition("\n______\n")
        new, log = kit.NQ.process(body, kit.ix, kit.bi)
        if log and kit.NQ.same_letters(body, new): body = new; st["آيات مُيِّزت"] += len(log)
        k = len(fixes); body = spell(kit.qc.fix_page(body, kit.ix, i, fixes), kit, i, fixes); st["آيات صُححت"] += len(fixes) - k
        sh["pages"][i] = body + (sep + fn if sep else "")
    if fixes: sh["qfix"] = fixes
    st["آيات للمراجعة"] = 0
    for i, p in enumerate(sh["pages"]):
        for m in kit.qc.VERSE.finditer(p.split("\n______\n")[0]):
            parts = [x for x in re.split(r"\.{2,}|…", m.group(1)) if len(kit.qc.norm(x).split()) >= 3]; st["آيات"] += 1
            if any((kit.ix.find(x) or {}).get("r", 0) < .97 for x in parts): st["آيات للمراجعة"] += 1
    if kit.O:
        try:
            if not sh.get("toc"): sh["toc"] = kit.O.make_toc(sh["pages"])
            nt = kit.SQ.rebuild_toc(sh, title, kit.O)
            if len(nt) >= .5 * len(sh.get("toc") or []) or not sh.get("toc"): sh["toc"] = nt
        except Exception as x: print("الفهرس تُرك كما هو:", type(x).__name__, x)
    st["عناوين"] = len(sh["toc"]); return dict(st)


def match(pages, tess, k=8):
    """شاهد مستقل: تُقرأ صور صفحات موزعة على الكتاب ويُقاس اتفاقها مع النص (كلمات). tess(i) نص صورة الصفحة i."""
    full = [i for i, p in enumerate(pages) if len(P.words(p)) >= 60]
    if not full: return None, []
    pick = sorted({full[int(j * (len(full) - 1) / max(1, k - 1))] for j in range(k)}); r = []
    for i in pick:
        n = lambda t: [re.sub("[إأآٱ]", "ا", w).replace("ة", "ه").replace("ى", "ي") for w in P.words(t)]
        r.append((round(difflib.SequenceMatcher(None, n(pages[i]), n(tess(i + 1)), autojunk=False).ratio(), 3), i + 1))
    return round(sum(x for x, _ in r) / len(r), 3), [p for x, p in r if x < .75]


def doubts(pages, lex, top=25):
    """كلمات ليست في معجم المكتبة، الأكثر ورودًا، مع أول صفحة: للمراجعة لا للتصحيح الآلي."""
    c, at = collections.Counter(), {}
    for i, p in enumerate(pages):
        for w in P.words(p):
            if len(w) > 2 and w not in lex: c[w] += 1; at.setdefault(w, i + 1)
    return [[w, n, at[w]] for w, n in c.most_common(top)]
