#!/usr/bin/env python3
"""مراجعة تشكيل ما سيُسجَّل صوتًا قبل تسجيله (ق-٩٠) — docs/hadith-voice.md
ثلاث مراحل: قراءة تذكر الكلمات الخاطئة الضبط، ثم تشكيل مستقل للنص مجردًا يُقابل بالموجود ويُحكَّم في فروقه، ثم قراءة ختامية.
لا يُقبل تغيير حرف أبدًا. وما بقي المراجع يغيّره بعد القراءة الختامية، أو رُد تصحيحه إلى ما كان، فهو مختلف فيه ولا يُسجَّل نصه.
  python3 tools/voice-review.py bench [أرقام]   القياس على ما صُحّح باليد (data/qa/voice-gold.json)"""
import json, os, re, sys, time
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(ROOT, "tools"))
MARK = re.compile("[\u064b-\u0652\u0670]")
MODELS = ["gemini-3.6-flash", "gemini-3.8-flash", "gemini-3.5-flash", "gemini-3.7-flash", "gemini-flash-latest"]  # قياس ١ يناير ٢٠٢٧: المحركات المجانية الأخرى لا تكشف الخطأ
READ = """أنت إمام في النحو والصرف وضبط ألفاظ الحديث. هذا نص شرعي شكّله محرك آلي، وسيُقرأ بالصوت على تشكيله هذا، فالخطأ فيه يُسمع.
كل كلمة قبلها رقمها. أعرب كل جملة في نفسك، ثم راجع كل كلمة:
- الحركة الأخيرة بحسب إعرابها: المعطوف والنعت والبدل على إعراب متبوعه، واسم إنّ وخبر كان، والمضاف إليه، والممنوع من الصرف، والفعل المنصوب والمجزوم.
- البناء للمعلوم والمجهول، والضمير المقصود، وأَنْ وأَنَّ وإِنَّ.
- ضبط بنية الكلمة ومعناها في هذا السياق، وضبط الأعلام والأنساب والغريب كما في المعاجم وكتب الضبط.
اذكر الكلمات الخاطئة الضبط وحدها. ولا تذكر ما له وجه صحيح، ولا الكلمة التي نقصت حركة لا تُلبس، ولا تغيّر حرفًا ولا همزة.
أخرج JSON وحده: [{"n": رقم الكلمة, "w": "الكلمة بضبطها الصحيح"}]، وإن سلم النص فأخرج [].

"""
WRITE = """أنت إمام في النحو والصرف وضبط ألفاظ الحديث. شكّل هذا النص تشكيلًا تامًّا بحسب إعرابه ومعناه، كل حرف وكل آخر كلمة، واضبط الأعلام والغريب كما في كتب الضبط.
لا تغيّر حرفًا ولا همزة ولا علامة ولا ترتيبًا. أخرج JSON وحده: {"t": "النص كاملًا مشكولًا"}

"""
JUDGE = """أنت إمام في النحو والصرف وضبط ألفاظ الحديث. في هذا النص كلمات اختُلف في ضبطها، كل منها بين ⟦ ⟧ وبعد رقمها وجهان: أ ثم ب. احكم لكل كلمة بحسب إعرابها ومعناها في جملتها.
v: "أ" إن كان الأول وحده الصحيح، و"ب" إن كان الثاني وحده الصحيح، و"س" إن صح الوجهان.
أخرج JSON وحده: [{"n": الرقم, "v": "أ أو ب أو س"}]

"""
nom = lambda t: re.sub("[\u064b-\u0652\u0670]{2,}", lambda m: "".join(sorted(m[0], key=lambda c: (c != "\u0651", c))), t)  # الشدة قبل الحركة
bare = lambda t: MARK.sub("", t)


def gem(p, k):
    """k يبدّل أول نموذج يُسأل، فلا يراجع النموذج كلامه ما أمكن."""
    import tashjir as T; T.MODELS = MODELS[k:] + MODELS[:k]
    for _ in range(2):
        r = T._gemini_pool(p)
        if r is not None: return r


def rows(r):
    if isinstance(r, dict): r = next((v for v in r.values() if isinstance(v, list)), None)
    return [x for x in r if isinstance(x, dict)] if isinstance(r, list) else None


def put(w, n):
    """الكلمة w بضبط n مع علاماتها؛ وNone إن اختلف حرف."""
    cut = lambda x: re.sub("^[^\u0621-\u064a]+|[^\u0621-\u0652\u0670]+$", "", x); a, b = cut(w), cut(nom(re.sub(r"^\d+:", "", str(n).strip())))
    return w.replace(a, b) if a and bare(a) == bare(b) else None


def read(t, k):
    """{رقم الكلمة: ضبطها الصحيح}"""
    W = t.split(); n = iter(range(len(W))); r = rows(gem(READ + "\n".join(" ".join("%d:%s" % (next(n), w) for w in l.split()) for l in t.split("\n")), k)); O = {}
    if r is None: return None
    for x in r:
        try: i = int(x["n"]); w = put(W[i], x["w"]) if 0 <= i < len(W) else None
        except (KeyError, TypeError, ValueError): continue
        if w and clash(W[i], w): O[i] = w
    return O


def clash(a, b):
    """اختلاف يُسمع: حركتان مختلفتان على حرف واحد، أو شدة هنا دون هناك؛ لا حركة ناقصة ولا سكون متروك."""
    def u(w):
        O = []
        for c in w:
            if MARK.match(c): O and O[-1].append(c)
            else: O.append([c])
        for i, x in enumerate(O):  # تنوين الفتح على الألف أو قبلها سواء
            if x[0] in "اى" and "\u064b" in x and i: x.remove("\u064b"); O[i - 1].append("\u064b")
        return [set(x[1:]) - {"\u0670"} for x in O]
    for x, y in zip(u(a), u(b)):
        v, z = x - {"\u0651", "\u0652"}, y - {"\u0651", "\u0652"}
        if v != z and ((v and z) or (v and "\u0652" in y) or (z and "\u0652" in x)): return True
        if ("\u0651" in x) != ("\u0651" in y) and v and z: return True
    return False


def review(t):
    """{t: النص المصحح، fix: [من، إلى]، open: المختلف فيه}؛ وNone إذا تعذر المراجع."""
    t = nom(t); W0 = t.split(); W = list(W0); op = {}
    def text():
        n = iter(W); return "\n".join(" ".join(next(n) for _ in l.split()) for l in t.split("\n"))
    def take(O, last=False):
        for i, w in O.items():
            if last or (W[i] != W0[i] and not clash(W0[i], w)): op[i] = [W[i], w]  # رجوع إلى ما صُحح، أو تصحيح بعد الختام
            else: W[i] = w
    O = read(text(), 0)
    if O is None: return None
    take(O); r = gem(WRITE + bare(text()), 1); r = r.get("t") if isinstance(r, dict) else None; X = str(r or "").split()
    if len(X) != len(W): return None
    D = {i: w for i, x in enumerate(X) for w in [put(W[i], x)] if w and clash(W[i], w)}
    if D:
        n = iter(range(len(W))); J = lambda i, w: "⟦%d: أ %s | ب %s⟧" % (i, w, D[i]) if i in D else w
        r = rows(gem(JUDGE + "\n".join(" ".join(J(next(n), w) for w in l.split()) for l in text().split("\n")), 2))
        if r is None: return None
        take({int(x["n"]): D[int(x["n"])] for x in r if str(x.get("n", "")).isdigit() and int(x["n"]) in D and x.get("v") == "ب"})
    for k in (1, 0):
        O = read(text(), k)
        if O is None: return None
        if not O: break
        take(O, last=k == 0)
    return {"t": text(), "fix": [[a, b] for a, b in zip(W0, W) if a != b], "open": list(op.values())}


def bench(ks):
    G = json.load(open(os.path.join(ROOT, "data", "qa", "voice-gold.json"), encoding="utf-8"))
    for k in ks: t0 = time.time(); r = review(G[k]["before"]); print("RESULT " + json.dumps([k, r, round(time.time() - t0)], ensure_ascii=False), flush=True)


if __name__ == "__main__":
    if sys.argv[1] == "bench": bench([int(x) for x in sys.argv[2].split(",")])
