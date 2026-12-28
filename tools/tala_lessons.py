#!/usr/bin/env python3
"""دروس «الأساس» و«البنيان» بعناوينها الصحيحة (طلب المدير، ٢٨ ديسمبر ٢٠٢٦ — ق-٥١).

كانت قائمة «القادم لك» تؤخذ من عنوان أقرب تمرين، فظهرت عناوين تمارين على أنها دروس («رتب الحديث»، «ظلل أمام العبارة الخطأ»).
والكتاب نفسه يفتتح كل درس بعنوانه ثم «الأهداف»؛ فهذه علامة الدرس هنا، وعنوانه ما فوقها في الصفحة.
لكل درس: s السلسلة، v الجزء، b الكتاب، p أول صفحة، e آخر صفحة، l العنوان، c الباب. وما أتمه الطفل من قبل يبقى محسوبًا (صفحته داخل p–e).
وما شوّهه التصوير أو لم تُكتب «أهدافه» يُصحح بيد في data/tala-lessons-fix.json:
t: {"الكتاب:الصفحة": "العنوان" أو ["العنوان","الباب"] أو null للحذف}، وc: {"الكتاب:من-إلى": "الباب"}.
يستعمله tools/tala-audit.py، ولا نموذج فيه."""
import collections, re

DIA = re.compile(r"[\u064b-\u0652\u0670\u0640\u200e\u200f]")
plain = lambda s: re.sub(r"\s+", " ", DIA.sub("", str(s or ""))).strip()
MARK = re.compile(r"^[\s@#*_|]+")
NUM = re.compile(r"^(?:[\(\[]\s*(?:[\d٠-٩]{1,2}|[أ-ي]ـ?)\s*[\)\]]|(?:[\d٠-٩]{1,2}|[أ-ي]ـ?)\s*[\)\-–.ـ/]+|[\d٠-٩]{1,2}(?=[\s\u0621-\u064a])|[❶-❿])\s*[:\-–.]*\s*")
BARE = re.compile(r"^\(?\s*الدرس\s+\S+(?:\s+عشر)?\s*\)?$")
SECT = [("quran", r"كلام ربي"), ("aqida", r"أسماء ربي|عقيدة المسلم|بم عرفت|تبدأ الحياة|العقيدة الطحاوية"), ("kawn", r"خلق الله|مخلوقات ربي"), ("hadith", r"كلام الرسول|كلام الحبيب|القصص النبوي"),
        ("fiqh", r"نتعلم ديننا"), ("adab", r"أدبني ربي"), ("sira", r"اعرف نبيك"), ("adhkar", r"^أذكار|ذكر الله$|نحفظ")]
AIMS = re.compile(r"الأهداف|أن (?:يعرف|يتعرف|يتعلم|يعلم) المتعلم")


_v = lambda w: r"\s*".join("[\u064b-\u0652\u0670]*".join(x) + "[\u064b-\u0652\u0670]*" for x in w.split())
SALLA = re.compile(r"\s*" + _v("صلى الله عليه وسلم"))
# ليست دروسًا: أغلفة الأبواب، والأناشيد والألعاب في آخر الكتاب، والمراجعات
DROP = re.compile(r"^(?:(?:رواه )?البخاري|(?:أولا|ثانيا|ثالثا|رابعا|خامسا|سادسا|سابعا)|ﷺ|.{3,12}: [\d٠-٩]+|الآداب|الأذكار|فضائل الأعمال|هيا نتعلم|س و ج|.*سودوكو|(?:مع )?العبقري|ملخص معلوماتك.*|الأصول الثلاثة)$")
SONGS = re.compile(r"^(?:غرد يا|أناشيد|أنشودتي)")


def tidy(t):
    t = re.sub(r"[\u200e\u200f]", "", MARK.sub("", str(t or ""))).strip()
    for _ in range(2): t = NUM.sub("", MARK.sub("", t)).strip()
    t = SALLA.sub(" ﷺ", t)
    t = re.sub(r"^الدرس\s+\S+(?:\s+عشر)?\s*:\s*", "", t); t = re.sub(r"^\(?الأدب\s+[^:)]{3,20}[:)]\s*", "", t); t = re.sub(r"^الدرس\s+\S+\s*\((.+)\)$", r"\1", t); t = re.sub(r"^تابع:\s*|^المرتبة الثالثة:\s*", "", t)
    return re.sub(r"\s+", " ", re.sub(r"[\s:.\"|*#]+$", "", t)).strip()


def text(pg):
    return pg if isinstance(pg, str) else str((pg or {}).get("t") or "") if isinstance(pg, dict) else ""


def build(pages, qs, book, series, vol, subj, fix):
    """pages: نصوص الصفحات، qs: [(الصفحة، باب السؤال)]، fix: تصحيحات اليد"""
    H, sect, last = {}, None, None
    for i, pg in enumerate(pages, 1):
        heads, aim = [], False
        for ln in text(pg).split("\n"):
            raw = ln.strip()
            if not raw: continue
            pl = plain(MARK.sub("", raw))
            if re.match(r"^الأهداف", plain(tidy(raw))) and len(pl) < 60: aim = True; break
            if raw[0] in "#@" and pl and not pl.startswith(("المناقشة", "[")):
                hit = next((k for k, rx in SECT if re.search(rx, plain(tidy(raw))) and len(pl) < 45), None)
                if hit: sect = hit
                heads.append((tidy(raw), hit))
        if not aim: continue
        good = [t for t, hit in heads if t and not re.match(r"[﴿«]", t) and not BARE.match(plain(t)) and not (hit and plain(t) != "ذكر الله") and 2 <= len(plain(t)) <= 70]
        if good: H[i] = [re.sub(r"^\(|\)$", "", good[-1]) if good[-1].startswith("(") and good[-1].endswith(")") else good[-1], sect]
    for k, v in fix.get("t", {}).items():
        b, p = k.rsplit(":", 1)
        if b != book: continue
        if v is None: H.pop(int(p), None)
        else: H[int(p)] = [v, H.get(int(p), [0, None])[1]] if isinstance(v, str) else [v[0], v[1]]
    P, prev = [], None
    for p in sorted(H):
        k = plain(H[p][0])
        if SONGS.match(k): end = p; break
        if DROP.match(k) or k == prev: continue   # المكرر المتتابع درس واحد
        P.append(p); prev = k
    else: end = len(pages) + 1
    out = []
    for i, p in enumerate(P):
        tl, sc = H[p]; e = max(p, (P[i + 1] - 1) if i + 1 < len(P) else min(p + 6, end - 1))
        own = collections.Counter(s for q, s in qs if p <= q <= e and s != "other")
        k = subj(tl)
        for r, c_ in fix.get("c", {}).items():
            b, z = r.rsplit(":", 1); a_, z_ = map(int, z.split("-"))
            if b == book and a_ <= p <= z_: sc = c_
        out.append({"s": series, "v": vol, "b": book, "p": p, "e": e, "l": tl, "c": sc or (k if k != "other" else own.most_common(1)[0][0] if own else "other")})
    return out
