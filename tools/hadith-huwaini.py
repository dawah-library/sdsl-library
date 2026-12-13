#!/usr/bin/env python3
"""أحكام الشيخ أبي إسحاق الحويني على الأحاديث، من كتبه في المكتبة، بجوار أحكام الألباني والأعظمي وغيرهما (طلب المدير ١٣ ديسمبر ٢٠٢٦).

بلا نموذج: يقرأ نصوص كتبه ويستخرج موضع الحكم ونصه بأنماط كل كتاب، ثم يطابق لفظ الحديث بنسخة المكتبة (data/hadith/k):
  - «النافلة في الأحاديث الضعيفة والباطلة» (nafila): «# رقم» ثم «- «المتن»» ثم الحاشية «رقم- الحكم.» وتخريجه بأرقام السنن.
    يُنسب الحكم إلى رقم السنن المذكور في تخريجه بشرط تطابق اللفظ (والضعيف لا يُنسب إلا بالرقم نفسه).
  - «المنيحة بسلسلة الأحاديث الصحيحة» (manayha): «رقم/ رقم - (المتن). (رواه …). (الحكم …) (خ، م، د، س، ت، ق …)».
    لا أرقام فيها، فيُبحث عن الحديث بلفظه في الكتب المرموزة وحدها، ولا يُقبل إلا تطابق عالٍ يتميز عن غيره.
  - «الترياق بأحاديث قواها الألباني وضعفها الحويني» (tiryaq): «حديث "المتن"» ثم «أما الشيخ الحويني فقال في «الكتاب» (الموضع): الحكم».
    يُبحث عنه بلفظه في السنن والصحيحين بالشرط العالي نفسه.
الناتج: data/hadith/grades/huwaini/<كتاب>.json = {src, g: {رقم: [الحكم، "المجلد:الصفحة"]}}، ويعرضه hadith.js باسم «الحويني» مع رابط موضع الحكم.
وما لم يُطابَق لا يُنسب. وكتبه الأخرى (تنبيه الهاجد، بذل الإحسان، إسعاف اللبيث) أحكامها في ثنايا البحث لا بنمط ثابت: تُضاف بأنماطها لاحقًا.
"""
import collections, importlib.util, json, math, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_spec = importlib.util.spec_from_file_location("azami", os.path.join(ROOT, "tools", "hadith-azami.py"))
AZ = importlib.util.module_from_spec(_spec); _spec.loader.exec_module(AZ)
nz, refs, load_k, DIA, AR2EN = AZ.nz, AZ.refs, AZ.load_k, AZ.DIA, AZ.AR2EN
OUT = os.path.join(ROOT, "data", "hadith", "grades", "huwaini")
SYM = {"خ": "bukhari", "م": "muslim", "د": "abudawud", "س": "nasai", "ت": "tirmidhi", "ق": "ibnmajah", "مي": "darimi",
       "جا": "ibnjarud", "حب": "ibnhibban", "خز": "ibnkhuzayma", "ط": "malik", "حم": "ahmad"}
CORE = ["bukhari", "muslim", "abudawud", "tirmidhi", "nasai", "ibnmajah"]


def vol(bid):
    p = os.path.join(ROOT, "vols", bid + ".json")
    return json.load(open(p, encoding="utf-8"))["pages"] if os.path.exists(p) else []


GRADE = re.compile(r"صحيح|حسن|ضعيف|منكر|شاذ|موضوع|باطل|لا يصح|لا يثبت|لا أصل|معل|واه|مضطرب|مرسل|منقطع")


def short_grade(g):
    """نص الحكم موجزًا كما قاله: أول جملة بلا «هذا الحديث»، وحتى ٦٠ حرفًا. ويُرد ما ليس حكمه (نقل عن غيره، أو إحالة)."""
    g = re.sub(r"\s+", " ", DIA.sub("", g)).strip(" .،:؛-\"«»“”")
    g = re.split(r"[.؛(\"«»،:]| وفي الباب| ولم | وقد | قال | كما | لأن | فإن ", g)[0].strip(" .،")
    g = re.sub(r"^[وف](?=ال|هذا|إسناد|سند)", "", g)
    g = re.sub(r"^حديت\b", "حديث", re.sub(r"^إسنادة\b", "إسناده", g))  # أخطاء التعرف الضوئي الشائعة
    if re.match(r"(و?قال|و?ذكر|و?نقل|تنبيه|كما|انظر|راجع|اتفق|على |و?تابع|و?رواه|أخرجه)", g): return ""
    g = re.sub(r"^(?:هذا\s+)?(?:(?:ال)?حديث\s+)?", "", g).strip()
    g = re.sub(r"^(?:الصواب أن\s+)(?:(?:ال)?حديث\s+)?", "", g).strip()
    if not GRADE.search(g) or len(g) < 3 or len(g.split()) > 7: return ""
    return g[:60]


def is_weak(g):
    return bool(re.search(r"ضعيف|منكر|موضوع|باطل|لا يصح|لا يثبت|لا أصل|شاذ|معلول|واه", g))


# ———— مطابقة اللفظ في كتاب كامل (للكتب التي لا تذكر الأرقام) ————
class Book:
    def __init__(self, b):
        self.items, self.by = load_k(b)
        self.inv, self.tok = collections.defaultdict(set), {}
        for n, m in (self.by or {}).items():
            t = set(x for x in nz(m) if len(x) > 2)
            self.tok[n] = t
            for w in t: self.inv[w].add(n)
        self.N = max(1, len(self.tok))

    def find(self, src):
        """أفضل حديث يحتوي ألفاظ المتن المنقول: نسبة ألفاظ المتن (المميِّزة بوزن الندرة) الموجودة فيه، مع فارق عن التالي."""
        w = [x for x in dict.fromkeys(nz(src)) if len(x) > 2][:24]
        if len(w) < 4 or not self.tok: return None, 0
        idf = {x: math.log(self.N / (1 + len(self.inv.get(x, ())))) for x in w}
        tot = sum(max(0.1, v) for v in idf.values())
        score = collections.Counter()
        for x in w:
            for n in self.inv.get(x, ()): score[n] += max(0.1, idf[x])
        top = score.most_common(2)
        if not top: return None, 0
        s1 = top[0][1] / tot; s2 = top[1][1] / tot if len(top) > 1 else 0
        return (top[0][0], s1) if s1 - s2 >= 0.08 else (None, s1)


BOOKS = {}
def bk(b):
    if b not in BOOKS: BOOKS[b] = Book(b)
    return BOOKS[b]


# ———— الاستخراج لكل كتاب ————
def nafila():
    """(الحكم، المراجع بالأرقام، ألفاظ المتن والتخريج، الموضع)"""
    for v in ("nafila-v01", "nafila-v02"):
        ps = vol(v)
        for i, pg in enumerate(ps):
            for m in re.finditer(r"(?m)^\(([\d٠-٩]+)\)\s*([\d٠-٩]+)\s*-\s*([^\n]{2,80})\n((?:(?!^\([\d٠-٩]+\)\s*[\d٠-٩]+\s*-)[\s\S]){0,2500})", pg):
                g = short_grade(m.group(3)); body = m.group(4)
                # المتن: آخر «…» قبل الحاشية في الصفحة نفسها، وإلا ما في التخريج
                q = re.findall(r"^-\s*«([^»]{8,500})»", pg[:m.start()], re.M)
                src = (q[-1] if q else "") + " " + body[:1500]
                yield g, refs(body[:900]), src, "%s:%d" % (v, i + 1)


def _groups(t):
    """مجموعات الأقواس العليا المتتابعة في أول النص: [(النص، النهاية)]، وتتوقف عند أول نص خارجها."""
    out, i = [], 0
    while True:
        m = re.match(r"[\s.،]*\(", t[i:])
        if not m: return out
        j, d = i + m.end(), 1; k = j
        while k < len(t) and d:
            d += {"(": 1, ")": -1}.get(t[k], 0); k += 1
        if d: return out
        out.append(t[j:k - 1]); i = k


def manayha():
    """كل مدخل يُقطع وحده (من رقمه إلى الرقم التالي) فلا يتعدى حكمُ مدخل إلى غيره."""
    for v in ("manayha-v01", "manayha-v02"):
        ps = vol(v); full = "\n".join(ps); offs = []; o = 0
        for pg in ps: offs.append(o); o += len(pg) + 1
        heads = [m.start() for m in re.finditer(r"(?m)^[\d٠-٩]+/ ?[\d٠-٩]+ ?- ?\(", full)] + [len(full)]
        for a, z in zip(heads, heads[1:]):
            seg = full[a:z]; gs = _groups(seg[seg.index("("):])
            if len(gs) < 3 or not gs[1].startswith("رواه"): continue
            matn, g, books = gs[0], "", []
            for x in gs[2:]:
                parts = [p.strip() for p in re.split(r"[،,]", x)]
                if not g and not any(p in SYM for p in parts): g = short_grade(x); continue
                books = [SYM[p] for p in parts if p in SYM]; break
            if not g or not books: continue
            page = next(k for k in range(len(offs) - 1, -1, -1) if offs[k] <= a)
            yield g, books, matn, "%s:%d" % (v, page + 1)


def tiryaq():
    ps = vol("tiryaq-v01"); full = "\n".join(ps); offs = []; o = 0
    for pg in ps: offs.append(o); o += len(pg) + 1
    for m in re.finditer(r'حديث\s*:?\s*["«“]\s*([^"»”]{8,600})["»”][\s\S]{0,900}?أما الشيخ الحويني[^\n:]{0,60}(?:فقال|قال)[^\n:]{0,120}:\s*([^\n]{2,200})', full):
        g = short_grade(m.group(2).strip(' "«»'))
        if not g: continue
        page = next(k for k in range(len(offs) - 1, -1, -1) if offs[k] <= m.start())
        yield g, CORE, m.group(1), "tiryaq-v01:%d" % (page + 1)


def main():
    out = collections.defaultdict(dict); stat = collections.Counter()

    def put(b, n, g, at, src_rank):
        k = str(n); cur = out[b].get(k)
        # ما صرّح فيه بالحكم على الحديث بعينه (المنيحة والنافلة) مقدَّم على ما في الترياق
        if not cur or src_rank < cur[2]: out[b][k] = [g, at, src_rank]

    for g, rs, src, at in nafila():
        stat["النافلة: مواضع"] += 1; toks = set(nz(src)); hit = False
        for b, n in rs:
            B = bk(b)
            if not B.by or n not in B.by: continue
            if AZ.sim(toks, B.by[n]) >= 0.6: put(b, n, g, at, 0); hit = True
        stat["النافلة: نُسب"] += hit
    for g, books, matn, at in manayha():
        stat["المنيحة: مواضع"] += 1; hit = False
        for b in books:
            n, s = bk(b).find(matn)
            if n is not None and s >= 0.8: put(b, n, g, at, 0); hit = True
        stat["المنيحة: نُسب"] += hit
    for g, books, matn, at in tiryaq():
        stat["الترياق: مواضع"] += 1; hit = False
        for b in books:
            n, s = bk(b).find(matn)
            if n is not None and s >= 0.85: put(b, n, g, at, 1); hit = True
        stat["الترياق: نُسب"] += hit
    os.makedirs(OUT, exist_ok=True)
    for b, g in sorted(out.items()):
        json.dump({"src": "أحكام الشيخ أبي إسحاق الحويني من كتبه في المكتبة (المنيحة، النافلة، الترياق)، بعد مطابقة لفظ الحديث بنسخة المكتبة",
                   "g": {k: v[:2] for k, v in sorted(g.items(), key=lambda kv: int(kv[0]) if kv[0].isdigit() else 0)}},
                  open(os.path.join(OUT, b + ".json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        print(f"{b}: {len(g)} حكمًا — " + "، ".join(f"{k} {v}" for k, v in collections.Counter(x[0] for x in g.values()).most_common(4)))
    print("، ".join(f"{k} {v}" for k, v in stat.items()))


if __name__ == "__main__":
    main()
