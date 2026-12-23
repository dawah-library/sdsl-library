#!/usr/bin/env python3
"""«العقل المتعلّم» للمساعد العلمي: يقرأ المكتبة آليًّا، ويتعلم من محادثات الأعضاء وتقييمهم، ويختبر نفسه ليقيس تقدّمه.

لا يُعاد تدريب أوزان نموذج (لا يتاح مجانًا ولا يؤمن معه الخطأ)، بل يتطور «ما يعرفه المساعد وكيف يعمل» حول النماذج:
١) القراءة (read): يقرأ صفحات الكتب بالترتيب (كتب مشايخ الدعوة، ثم التفريغات، ثم المقالات والفتاوى، ثم المكتبة العامة)،
   ويقدّم ما سأل عنه الأعضاء ولم يجد له المساعد جوابًا كافيًا (الفجوات)، ويستخرج من كل مقطع «بطاقات علمية»:
   سؤال تجيب عنه الصفحة، وخلاصة الجواب، ونص مقتبس بلفظه، ومرجعه (الكتاب:الصفحة)، ونوعه، وبابه.
   لا تُقبل بطاقة إلا إن وُجد اقتباسها بحروفه في الصفحة نفسها، وتُحذف المكررة.
٢) التعلّم من المحادثات (learn): من جدول ask_learn (أسئلة وأجوبة بلا هوية أصحابها، وتقييم 👍/👎 وتصحيح العضو):
   - الجواب المستحسن الموثق بمراجع موجودة يصير بطاقة «سؤال متكرر» (faq) يستدعيها المساعد بعدُ.
   - الجواب المنتقد مع التصحيح يُستخلص منه «درس» عام قصير (توجيه في طريقة العمل) يضاف إلى تعليمات المساعد تلقائيًّا،
     وللإدارة إيقاف أي درس من صفحة «العقل المتعلّم» (#/brain).
   - الأسئلة الضعيفة (بلا مراجع أو منتقدة) تصير «فجوات» توجّه القراءة القادمة إلى موضوعها.
٣) الاختبار الذاتي (eval): أسئلة من البطاقات بصياغة جديدة، يُقاس هل يسترجع الفهرس بطاقتها الصحيحة (دقة الاسترجاع)،
   مع نسبة رضا الأعضاء؛ ويُحفظ المنحنى في data/brain/_meta.json ليُرى التطور يومًا بيوم.
المخرجات: data/brain/cards/<n>.json (البطاقات)، data/brain/ix/<n>.json (فهرس الكلمات)، lessons.json، gaps.json، _meta.json.
المتغيرات: GROQ_API_KEY وNVIDIA_API_KEY وOPENROUTER_API_KEY (ولا يستعمل Gemini)، SUPABASE_URL وSUPABASE_SERVICE_ROLE_KEY (للتعلّم من المحادثات)،
BRAIN_MINUTES، BRAIN_CHUNKS (حد المقاطع في الجولة)، BRAIN_ENGINES (ترتيب المحركات، الافتراضي groq,free).
"""
import os as _o, sys as _s; _s.path.insert(0,_o.path.dirname(_o.path.abspath(__file__))); import manual_guard; manual_guard.guard("brain")  # يدوي فقط
import json, os, re, sys, time, zlib, random, urllib.request, urllib.error, importlib.util, collections

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
ROOT = os.path.dirname(HERE)
OUT = os.path.join(ROOT, "data", "brain")
T0, LIMIT = time.time(), int(os.environ.get("BRAIN_MINUTES", "150")) * 60
CHUNKS = int(os.environ.get("BRAIN_CHUNKS", "160"))
# حظر Gemini (قرار المالك 63169125): المحرك groq وحده، وأي طلب لغيره يُتجاهل حتى يُرفع الحظر رسميًا
ENGINES = [e.strip() for e in os.environ.get("BRAIN_ENGINES", "groq,free").split(",") if e.strip() in ("groq", "free")] or ["groq"]  # free: NVIDIA وOpenRouter المجانيان عبر aigw
PER_SHARD, IXN = 500, 128
REPORT = []


def _mod(name, file):
    spec = importlib.util.spec_from_file_location(name, os.path.join(HERE, file)); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m


SX = _mod("build_sx", "build-sx.py")  # التطبيع والجذوع مطابقة لـ terms() في search.js
import tashjir as T  # noqa: E402  مصدر النصوص (الكتب والمقالات) ومحرك Gemini بمفاتيح خدمات الكتب
from frontmatter import content_range  # noqa: E402
T.DEADLINE[0] = T0 + LIMIT - 25 * 60

KINDS = {"hukm": "حكم", "dalil": "دليل", "tarif": "تعريف", "tarjih": "ترجيح", "qaida": "قاعدة", "faida": "فائدة", "manhaj": "منهج", "aqida": "عقيدة", "tarbiya": "تزكية وتربية", "faq": "سؤال متكرر", "qa": "سؤال وجواب"}

PROMPT = """أنت باحث شرعي يبني «ذاكرة علمية» لمساعد بحثي. أمامك صفحات من «{title}» لـ{author}، كل صفحة تبدأ بعلامة [ص N].
استخرج أهم المسائل العلمية في هذه الصفحات (من ٠ إلى {k} مسائل)، لكل مسألة:
q: سؤال طبيعي قصير يسأله طالب علم وتجيب عنه الصفحة (بلا إحالة إلى الكتاب).
a: خلاصة الجواب كما في النص في سطر أو سطرين، بلا زيادة من عندك ولا ترجيح لم يذكره المؤلف.
s: اقتباس حرفي من الصفحة (٨ إلى ٤٠ كلمة) يدل على الجواب، منسوخ بحروفه تمامًا، ينتهي عند تمام الجملة أو الآية أو الحديث لا في وسطها.
شرط: كل معنى في a موجود في s نفسه، ولا يكون q أوسع مما في s؛ فإن لم يتسع الاقتباس للجواب كله فضيّق السؤال والخلاصة.
p: رقم الصفحة N التي فيها الاقتباس.
k: نوعها، واحد من: {kinds}.
t: الباب في كلمتين أو ثلاث (مثل: الطهارة، التوحيد، طلب العلم، الدعوة، السيرة).
تجاهل: الفهارس، والمقدمات الشكلية، وكلام الناشر والمحقق، والأسانيد المجردة، والمسائل التي لا يفهم جوابها إلا بسياق طويل.
أخرج JSON حرفيًا: {{"r": [{{"q": "…", "a": "…", "s": "…", "p": 0, "k": "…", "t": "…"}}]}}

الصفحات:
{text}"""

LESSON = """أنت مشرف على جودة «المساعد العلمي» لمكتبة شرعية. هذه أسئلة أعضاء وأجوبة المساعد التي انتقدوها مع ملاحظاتهم.
استخلص منها دروسًا عامة في طريقة العمل تمنع تكرار الخطأ (لا أحكامًا في مسائل بعينها)، كل درس جملة واحدة آمرة واضحة،
مثل: «إذا سُئلت عن حكم حديث فانقل حكم المحدّث بلفظه ولا تحكم من عندك». لا تكرر ما في الدروس الحالية، ولا تخالف المنهج: النقل من نصوص المكتبة موثقًا.
الدروس الحالية:
{cur}

الحالات:
{cases}

أخرج JSON: {{"r": [{{"t": "الدرس", "why": "سببه في كلمات"}}]}} (من ٠ إلى ٥ دروس)."""

PARA = """أعد صياغة كل سؤال من الأسئلة التالية بألفاظ مختلفة كما يسأله عضو عادي (بلا نسخ ألفاظه)، بنفس المعنى.
أخرج JSON: {{"r": ["…", "…"]}} بالترتيب نفسه.
{qs}"""


# ---------- المحركات ----------
GROQ_KEY = os.environ.get("GROQ_API_KEY", "").strip()
GROQ_MODELS = [m.strip() for m in os.environ.get("GROQ_MODELS", "openai/gpt-oss-20b").split(",") if m.strip()]
GDEAD = set()
# ق-٣٩: gpt-oss-120b متروك للمساعد العلمي (أول نماذجه في Groq) حتى لا يستنفد الجمع حصته اليومية. ومراجعة البطاقات لا تُسند إلى الأضعف.
WEAK = {"openai/gpt-oss-20b"}
FREE_BAD = [0]  # إخفاقات متتالية لمحركات free
import aigw as AG  # noqa: E402


def free(prompt):
    """NVIDIA وOpenRouter. لا Gemini، ولا Cloudflare (تستعمله أعمال الكتب)، ولا Cohere (حصتها الشهرية صغيرة)."""
    if FREE_BAD[0] >= 4: return None
    t, _, _ = AG.call("general", "أجب بـ JSON صالح فقط، بلا شرح ولا أسوار.", prompt, max_tokens=5000, exclude=("groq", "gemini", "gh", "cf", "co", "fanar"))
    try:
        t = re.sub(r"<think>[\s\S]*?</think>", "", t or "").strip(); r = json.loads(re.sub(r"^```(?:json)?|```$", "", t).strip()); FREE_BAD[0] = 0; return r
    except Exception: FREE_BAD[0] += 1; return None


def groq(prompt, strong=False):
    if not GROQ_KEY: return None
    for m in GROQ_MODELS:
        if m in GDEAD or (strong and m in WEAK): continue
        body = json.dumps({"model": m, "messages": [{"role": "user", "content": prompt}], "temperature": 0.1, "max_tokens": 5000, "response_format": {"type": "json_object"}}).encode()
        for attempt in range(3):
            try:
                req = urllib.request.Request("https://api.groq.com/openai/v1/chat/completions", data=body, headers={"content-type": "application/json", "authorization": "Bearer " + GROQ_KEY, "user-agent": "dawahlibrary-brain/1.0 (+https://dawahlibrary.org)", "accept": "application/json"})
                j = json.load(urllib.request.urlopen(req, timeout=150))
                t = re.sub(r"<think>[\s\S]*?</think>", "", j["choices"][0]["message"]["content"]).strip()
                return json.loads(re.sub(r"^```json|```$", "", t))
            except urllib.error.HTTPError as e:
                msg = e.read()[:300].decode("utf-8", "ignore"); print("  Groq", m, e.code, msg[:420], flush=True)
                if e.code == 413 or "Request too large" in msg: break  # هذا الطلب وحده أكبر من حد الدقيقة: لا يُعاد ولا يُخرَج النموذج، وينتقل للتالي
                if e.code in (401, 403, 404) or (e.code == 429 and re.search(r"per day|TPD|RPD|daily", msg, re.I)): GDEAD.add(m); break
                time.sleep(15 * (attempt + 1))
            except Exception as e:
                print("  Groq خطأ", m, str(e)[:100], flush=True); time.sleep(4)
    return None


def llm(prompt, strong=False):
    for e in ENGINES:
        if time.time() - T0 > LIMIT: return None
        r = groq(prompt, strong) if e == "groq" else free(prompt)
        if r: return r
    return None


def dead(strong=False):
    g = not GROQ_KEY or all(m in GDEAD or (strong and m in WEAK) for m in GROQ_MODELS)
    return g and ("free" not in ENGINES or FREE_BAD[0] >= 4)


# ---------- التخزين ----------
def jl(p, d):
    try: return json.load(open(p, encoding="utf-8"))
    except Exception: return d


def jw(p, o, ind=None):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    tmp = p + ".tmp"; json.dump(o, open(tmp, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":") if ind is None else None, indent=ind); os.replace(tmp, p)


class Store:
    """البطاقات في شرائح من ٥٠٠، والفهرس في ١٢٨ ملفًّا بحسب crc32 للكلمة (كفهرس البحث data/sx)."""
    def __init__(self):
        self.meta = jl(os.path.join(OUT, "_meta.json"), {})
        self.n = self.meta.get("cards", 0); self.shards = {}; self.ix = {}; self.dirty = set(); self.ixdirty = set()
        self.seen = None

    def shard(self, s):
        if s not in self.shards: self.shards[s] = jl(os.path.join(OUT, "cards", "%d.json" % s), [])
        return self.shards[s]

    def ixf(self, k):
        if k not in self.ix: self.ix[k] = jl(os.path.join(OUT, "ix", "%d.json" % k), {})
        return self.ix[k]

    def terms(self, c):
        ts = list(dict.fromkeys(SX.stems(c["q"] + " " + c.get("t", "")) + SX.stems(c["a"])[:10]))
        return ts[:24]

    def candidates(self, ts, cap=60):
        sc = collections.Counter()
        for t in ts:
            for i in self.ixf(zlib.crc32(t.encode()) % IXN).get(t, [])[-400:]: sc[i] += 1
        return [i for i, _ in sc.most_common(cap)]

    def get(self, i):
        sh = self.shard(i // PER_SHARD); j = i % PER_SHARD
        return sh[j] if j < len(sh) else None

    def dup(self, c):
        ts = self.terms(c); a = grams(c["q"] + " " + c["a"])
        for i in self.candidates(ts, 30):
            o = self.get(i)
            if not o: continue
            if o.get("r") == c.get("r") and sim(grams(o["q"]), grams(c["q"])) > 0.5: return True
            if sim(grams(o["q"] + " " + o["a"]), a) > 0.62: return True
        return False

    def add(self, c):
        if self.dup(c): return False
        return self.put(c)

    def put(self, c):
        i = self.n; self.n += 1; c["i"] = i
        s = i // PER_SHARD; self.shard(s).append(c); self.dirty.add(s)
        for t in self.terms(c):
            k = zlib.crc32(t.encode()) % IXN; self.ixf(k).setdefault(t, []).append(i); self.ixdirty.add(k)
        return True

    def save(self):
        for s in self.dirty: jw(os.path.join(OUT, "cards", "%d.json" % s), self.shards[s])
        for k in self.ixdirty: jw(os.path.join(OUT, "ix", "%d.json" % k), self.ix[k])
        self.dirty.clear(); self.ixdirty.clear()
        self.meta.update({"cards": self.n, "per": PER_SHARD, "ixn": IXN, "at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())})
        jw(os.path.join(OUT, "_meta.json"), self.meta, 1)


def grams(s):
    w = SX.NONW.sub(" ", SX.norm(s)).split()
    return {" ".join(w[i:i + 3]) for i in range(max(1, len(w) - 2))}


def sim(a, b):
    return len(a & b) / max(1, min(len(a), len(b)))


def nz(s):
    return re.sub(r"\s+", " ", SX.TASH.sub("", s or "")).strip()


def exact(page, quote):
    """الاقتباس بلفظه من الصفحة (مع تجاهل التشكيل والمسافات)، أو None."""
    q = nz(quote).strip(" «»\"،.:")
    if len(q.split()) < 5: return None
    src, idx, out = page, [], []
    for i, ch in enumerate(src):
        if SX.TASH.match(ch): continue
        if ch.isspace():
            if out and out[-1] == " ": continue
            ch = " "
        out.append(ch); idx.append(i)
    n = "".join(out); j = n.find(q)
    if j < 0: return None
    return src[idx[j]: idx[j + len(q) - 1] + 1].strip()


# ---------- القراءة ----------
def order(cat, gaps):
    """ترتيب القراءة: الكتب المتصلة بالفجوات أولًا، ثم كتب الدعوة، ثم التفريغات، ثم مقالات الدعوة وفتاواها، ثم المكتبة العامة."""
    tr = lambda b: "tafrigh" in (b.get("tags") or []) or re.search("تفريغ|دروس صوتية", b.get("source") or "")
    books = [b for b in cat["books"] if not b.get("hidden") and not b.get("demo") and b.get("type") != "pdf"]
    gw = [w for g in gaps[:20] for w in SX.stems(g["q"])]
    def gscore(b):
        s = SX.norm((b.get("setTitle") or "") + " " + b.get("title", "") + " " + " ".join(t.get("t", "") for t in (b.get("toc") or [])[:80]))
        return sum(1 for w in gw if w in s)
    rank = lambda b: (-min(gscore(b), 5), 0 if b.get("col", "dawah") == "dawah" and not tr(b) else 1 if tr(b) else 3 if b.get("col") == "turath" else 2, b.get("n") or 0)
    ids = [b["id"] for b in sorted(books, key=rank)]
    try:
        arts = [x for x in jl(os.path.join(ROOT, "data", "articles", "index.json"), {"items": []})["items"] if x.get("col", "dawah") == "dawah" and not x.get("h")]
        k = next((i for i, x in enumerate(ids) if (next((b for b in books if b["id"] == x), {}).get("col") == "turath")), len(ids))
        ids[k:k] = [x["id"] for x in arts]
    except Exception: pass
    return ids


def read(st):
    cat = jl(os.path.join(ROOT, "data", "catalog.json"), {"books": [], "authors": []})
    prog = st.meta.setdefault("read", {})  # معرف ← آخر صفحة قُرئت
    gaps = jl(os.path.join(OUT, "gaps.json"), {"items": []})["items"]
    done = added = 0
    for bid in order(cat, gaps):
        if done >= CHUNKS or time.time() - T0 > LIMIT or dead(): break
        pos = prog.get(bid, 0)
        if pos == -1: continue
        try: src = T.source(bid, cat)
        except Exception as e: print("تعذر:", bid, e); continue
        if not src: continue
        title, au, pages, _ = src
        if not pages: prog[bid] = -1; continue
        a, z = content_range(pages) if len(pages) > 8 else (1, len(pages))
        p = max(pos + 1, a)
        while p <= z and done < CHUNKS and time.time() - T0 < LIMIT and not dead():
            grp, size = [], 0
            while p <= z and size < 5200:
                body = re.split(r"^\s*_{4,}\s*$", pages[p - 1] or "", maxsplit=1, flags=re.M)[0].strip()
                if len(body) > 120: grp.append((p, body[:4500])); size += len(body[:4500])
                p += 1
            if not grp: continue
            k = max(2, min(8, size // 900))
            r = llm(PROMPT.format(title=title, author=au, k=k, kinds="، ".join(k_ for k_ in KINDS if k_ not in ("faq", "qa")), text="\n\n".join("[ص %d]\n%s" % x for x in grp)))
            if r is None: p = grp[0][0]; break  # تعذر المحرك: تُعاد هذه الصفحات في الجولة القادمة
            done += 1; P = dict(grp)
            if isinstance(r, list): r = {"r": r}  # يرد النموذج أحيانًا بالقائمة مباشرة
            for x in ((r.get("r") if isinstance(r, dict) else None) or [])[:10]:
                try:
                    pg = int(x.get("p") or 0); q, ans = str(x.get("q") or "").strip(), str(x.get("a") or "").strip()
                    if pg not in P or len(q) < 8 or len(ans) < 8: continue
                    s = exact(P[pg], str(x.get("s") or "")) or next((exact(P[o], str(x.get("s") or "")) for o in P if o != pg), None)
                    if not s: continue
                    c = {"q": q[:220], "a": ans[:500], "s": s[:700], "r": "%s:%d" % (bid, pg), "k": x.get("k") if x.get("k") in KINDS and x.get("k") not in ("faq", "qa") else "faida", "t": str(x.get("t") or "")[:40]}
                    if st.add(c): added += 1
                except Exception: continue
            prog[bid] = grp[-1][0]
            if done % 10 == 0: st.save(); print("  قُرئ %d مقطعًا، أضيفت %d بطاقة (الكتاب %s ص %d)" % (done, added, bid, prog[bid]), flush=True)
        if p > z: prog[bid] = -1  # اكتملت قراءته
    st.meta["pages_read"] = sum(v for v in prog.values() if v > 0) + 0
    st.meta["books_done"] = sum(1 for v in prog.values() if v == -1)
    st.save(); REPORT.append("📚 قرأ %d مقطعًا وأضاف %d بطاقة علمية (المجموع %d)" % (done, added, st.n))


# ---------- التعلّم من المحادثات ----------
SB, SK = (os.environ.get("SUPABASE_URL", "").strip() or "https://nqxkkdexpodjjwfdkxoq.supabase.co").rstrip("/"), (os.environ.get("SUPABASE_SERVICE_ROLE_KEY") or os.environ.get("SUPABASE_SECRET_KEY") or "").strip()


def sb(path, method="GET", body=None):
    req = urllib.request.Request(SB + "/rest/v1/" + path, method=method, data=json.dumps(body).encode() if body is not None else None,
                                 headers={"apikey": SK, "authorization": "Bearer " + SK, "content-type": "application/json", "prefer": "return=minimal"})
    with urllib.request.urlopen(req, timeout=60) as r:
        t = r.read(); return json.loads(t) if t else None


def bookids():
    cat = jl(os.path.join(ROOT, "data", "catalog.json"), {"books": []})
    s = {b["id"] for b in cat["books"]}
    try: s |= {x["id"] for x in jl(os.path.join(ROOT, "data", "articles", "index.json"), {"items": []})["items"]}
    except Exception: pass
    return s


# المستودع عام: لا يُحفظ فيه نص سؤال فيه حال شخصية (ق-٤٢)
PERSONAL = re.compile(r"\d{4,}|@|(?:^| )(?:انا|اني|لي|عندي|زوجي|زوجتي|ابي|والدي|امي|والدتي|ابني|ابنتي|بنتي|اختي|اخي|خطيبي|خطيبتي|طلقت|طلقني|قلت|فعلت|وقعت|كنت|اسمي|حماتي|جارتي|جاري)(?= |$)")


def trail(T_, searches, refs, vote, day):
    """مسار البحث الناجح: عبارات بحث المساعد (لا نص السؤال) والمراجع التي أحال إليها في جوابه؛ يبدأ منها في السؤال المشابه (ق-٤٢)."""
    s = list(dict.fromkeys(re.sub(r"\s+", " ", str(x)).strip()[:80] for x in searches if str(x).strip()))[:6]
    s = [x for x in s if not PERSONAL.search(SX.norm(x))]; r = list(dict.fromkeys(refs))[:8]
    if not s: return
    g = set(SX.stems(" ".join(s)))
    if not g: return
    hit = next((t for t in T_ if len(g & set(SX.stems(" ".join(t["s"])))) / len(g | set(SX.stems(" ".join(t["s"])))) >= .6), None)
    if vote < 0:  # جواب منتقد: تُسحب مواضعه من المسار
        if hit: hit["r"] = [y for y in hit["r"] if y not in r]; hit["n"] = max(0, hit["n"] - 1)
        if hit and not hit["r"]: T_.remove(hit)
        return
    if len(r) < 2: return
    if hit: hit["r"] = list(dict.fromkeys((r + hit["r"]) if vote > 0 else (hit["r"] + r)))[:10]; hit["n"] += 1 + max(0, vote); hit["at"] = day
    else: T_.append({"s": s, "r": r, "n": 1 + max(0, vote), "at": day})


def learn(st):
    if not SB or not SK: REPORT.append("ℹ️ التعلّم من المحادثات ينتظر مفتاح Supabase للخادم في أسرار المستودع"); return
    since = st.meta.get("learn_at", "2000-01-01T00:00:00Z")
    try: rows = sb("ask_learn?select=id,at,q,a,refs,searches,vote,note,mode&at=gt.%s&order=at.asc&limit=2000" % urllib.request.quote(since)) or []
    except Exception as e: REPORT.append("⚠️ تعذرت قراءة المحادثات: %s" % str(e)[:120]); return
    ids, fb = bookids(), st.meta.setdefault("feedback", {"up": 0, "down": 0, "n": 0, "days": {}})
    gaps = jl(os.path.join(OUT, "gaps.json"), {"items": []}); G = {g["k"]: g for g in gaps["items"]}
    bad, faq = [], 0
    TP = os.path.join(OUT, "trails.json"); trails = jl(TP, {"items": []})["items"]
    for x in rows:
        day = str(x.get("at", ""))[:10]; d = fb["days"].setdefault(day, [0, 0, 0]); d[0] += 1; fb["n"] += 1
        v = int(x.get("vote") or 0)
        if v > 0: fb["up"] += 1; d[1] += 1
        if v < 0: fb["down"] += 1; d[2] += 1
        refs = [r for r in (x.get("refs") or []) if r.split(":")[0] in ids]
        q, a = (x.get("q") or "").strip(), (x.get("a") or "").strip()
        if not q: continue
        trail(trails, x.get("searches") or [], refs, v, day)
        if v > 0 and refs and len(a) > 80 and len(q) <= 160 and not PERSONAL.search(SX.norm(q)):  # جواب مستحسن موثق: سؤال متكرر يُسترجع بعدُ
            summ = re.sub(r"\[\[[^\]]+\]\]", "", re.split(r"\n##\s*للمتابعة", a)[0]); summ = re.sub(r"[#*>]+", "", summ).strip()
            if st.add({"q": q[:220], "a": summ[:900], "s": "", "r": refs[0], "rs": refs[:6], "k": "faq", "t": "أسئلة الأعضاء"}): faq += 1
        if v < 0 or not refs:  # فجوة: سؤال لم يُجب جوابًا موثقًا أو انتقده العضو
            key = " ".join(sorted(set(SX.stems(q)))[:6])
            if key: g = G.setdefault(key, {"k": key, "q": (str((x.get("searches") or [""])[0])[:120] or ("(سؤال خاص)" if PERSONAL.search(SX.norm(q)) else q[:200])), "n": 0}); g["n"] += 1; g["at"] = day
        if v < 0 and (x.get("note") or "").strip(): bad.append(x)
    gaps["items"] = sorted(G.values(), key=lambda g: (-g["n"], g.get("at", "")), reverse=False)[:300]
    jw(os.path.join(OUT, "gaps.json"), gaps, 1)
    jw(TP, {"items": sorted(trails, key=lambda t: (t["n"], t["at"]), reverse=True)[:3000]}, None)
    L = jl(os.path.join(OUT, "lessons.json"), {"items": []})
    if bad and not dead():
        cur = "\n".join("- " + l["t"] for l in L["items"] if l.get("on", True)) or "(لا شيء)"
        cases = "\n\n".join("سؤال: %s\nمقتطف الجواب: %s\nملاحظة العضو: %s" % (b["q"][:300], (b.get("a") or "")[:700], b["note"][:400]) for b in bad[-25:])
        r = llm(LESSON.format(cur=cur, cases=cases))
        if isinstance(r, list): r = {"r": r}
        for y in ((r if isinstance(r, dict) else {}).get("r") or [])[:5]:
            if not isinstance(y, dict): continue
            t = str(y.get("t") or "").strip()
            if 12 < len(t) < 260 and not any(sim(grams(t), grams(l["t"])) > 0.5 for l in L["items"]):
                L["items"].append({"id": "l%d" % (int(time.time()) % 10**8 + len(L["items"])), "t": t, "why": str(y.get("why") or "")[:160], "at": time.strftime("%Y-%m-%d"), "on": True, "auto": 1})
        L["items"] = L["items"][-60:]; jw(os.path.join(OUT, "lessons.json"), L, 1)
    if rows: st.meta["learn_at"] = rows[-1]["at"]
    fb["days"] = dict(sorted(fb["days"].items())[-120:])
    st.save(); REPORT.append("💬 تعلّم من %d محادثة: %d مسارًا محفوظًا، %d سؤالًا متكررًا موثقًا، %d فجوة، %d درسًا فعّالًا" % (len(rows), len(trails), faq, len(gaps["items"]), sum(1 for l in L["items"] if l.get("on", True))))


# ---------- ضم «سؤال وجواب» المنشور (بلا أي نموذج، ق-٣٩) ----------
def seed(st):
    """أجوبة كتب مكتبة الدعوة وفتاواها المنشورة في قسم «سؤال وجواب» بنصها تصير بطاقات جاهزة (k=qa، qid).
    ويُزامَن كل جولة: ما حجزه التدقيق أو أخفته الإدارة أو حُذف تُخفى بطاقته (rv.ok=0)، وما صُحح نصه يُحدَّث."""
    D = os.path.join(ROOT, "data", "qa"); rev = jl(os.path.join(D, "_review.json"), {})
    items = jl(os.path.join(D, "_index.json"), {"items": []})["items"]
    if not items: return
    cat = jl(os.path.join(ROOT, "data", "catalog.json"), {"books": []})
    ok = {b["id"] for b in cat["books"] if not b.get("hidden") and b.get("col", "dawah") == "dawah"}
    ok |= {x["id"] for x in jl(os.path.join(ROOT, "data", "articles", "index.json"), {"items": []})["items"] if x.get("col", "dawah") == "dawah" and not x.get("h")}
    want, files = {}, {}
    for r in items:
        if r[4] not in ("sj", "fatwa") or r[2] not in ok or (rev.get(r[0]) or {}).get("s") in ("held", "flag", "hide"): continue
        if r[2] not in files: files[r[2]] = {x["id"]: x for x in jl(os.path.join(D, r[2] + ".json"), {"items": []})["items"]}
        x = files[r[2]].get(r[0]); a = re.sub(r"\s+", " ", (x or {}).get("a") or "").strip()
        q = re.sub(r"\s+", " ", (x or {}).get("q") or "").strip()
        if not (8 <= len(q) <= 220) or len(a) < 40: continue
        cut = len(a) > 700
        if cut: a = a[:700].rsplit(" ", 1)[0]
        want[r[0]] = {"q": q, "a": a, "s": "", "r": "%s:%d" % (r[2], x.get("p") or r[3]), "k": "qa", "t": "سؤال وجواب", "qid": r[0], **({"m": 1} if cut or x.get("more") else {})}
    have = {}
    for i in range(st.n):
        c = st.get(i)
        if c and c.get("qid"): have[c["qid"]] = c
    add = upd = hid = 0
    for qid, c in have.items():
        w = want.get(qid); hide = (c.get("rv") or {}).get("ok") == 0
        if w and w["q"] == c["q"]:
            if hide or any(c.get(f) != w.get(f) for f in ("a", "r", "m")):
                c.pop("rv", None); c.pop("m", None); c.update(w); st.dirty.add(c["i"] // PER_SHARD); upd += 1
        elif not hide: c["rv"] = {"ok": 0, "at": time.strftime("%Y-%m-%d"), "why": "لم يعد منشورًا في «سؤال وجواب»"}; st.dirty.add(c["i"] // PER_SHARD); hid += 1
    for qid, w in want.items():
        if qid not in have: st.put(w); add += 1
    st.save(); REPORT.append("🗂 سؤال وجواب: ضُمّ %d، حُدّث %d، أُخفي %d (المجموع %d)" % (add, upd, hid, len(want)))


# ---------- الاختبار الذاتي ----------
def evaluate(st):
    if st.n < 20: return
    rnd = random.Random(int(time.strftime("%Y%m%d")))
    sample = [c for c in (st.get(i) for i in rnd.sample(range(st.n), min(40, st.n))) if c and c.get("k") not in ("faq", "qa")][:30]
    r = llm(PARA.format(qs="\n".join("%d. %s" % (i + 1, c["q"]) for i, c in enumerate(sample)))) if sample else None
    if isinstance(r, list): r = {"r": r}
    qs = [str(x) for x in ((r if isinstance(r, dict) else {}).get("r") or [])][:len(sample)]
    if len(qs) < len(sample) * 0.6:  # تعذرت إعادة الصياغة (نفاد الحصة): لا يُقاس بالسؤال الأصلي لأنه يضخّم الدقة زيفًا
        REPORT.append("🧪 تأجل الاختبار الذاتي: تعذرت إعادة صياغة الأسئلة في هذه الجولة"); return
    hit = sum(1 for c, q in zip(sample, qs) if c["i"] in rank(st, q)[:5])
    fb = st.meta.get("feedback", {}); nv = fb.get("up", 0) + fb.get("down", 0); sat = round(100 * fb.get("up", 0) / nv) if nv else None
    h = st.meta.setdefault("eval", []); h.append({"d": time.strftime("%Y-%m-%d"), "recall": round(100 * hit / max(1, len(qs))), "n": len(qs), "cards": st.n, "sat": sat})
    st.meta["eval"] = h[-180:]; st.save()
    REPORT.append("🧪 الاختبار الذاتي: دقة الاسترجاع %d٪ من %d سؤالًا مُعاد الصياغة، ورضا الأعضاء %s" % (h[-1]["recall"], len(qs), "%d٪" % sat if sat is not None else "— (لا تقييمات بعد)"))


def rank(st, q):
    """الترتيب نفسه في المتصفح (askx.js recall): تطابق الكلمات موزونًا بندرتها."""
    ts = list(dict.fromkeys(SX.stems(q))); sc = collections.Counter()
    for t in ts:
        post = st.ixf(zlib.crc32(t.encode()) % IXN).get(t, [])
        w = 1 / (1 + len(post) / 50)
        for i in post: sc[i] += w
    return [i for i, _ in sc.most_common(10)]


# ---------- المراجعة الآلية للبطاقات (قرار المالك 71944179/71983034) ----------
# معيار حاكم: (١) السؤال يطابق ما يجيب عنه الاقتباس فعلًا، (٢) سياق الجواب صحيح فلا يُقتطع من موضع يغير معناه
# (شرط/استثناء/قول مخالف قبله أو بعده)، (٣) الجواب تام لا مبتور. من لم يجتز الثلاثة: rv.ok=0 وتُخفى (لا حذف).
RVPROMPT = """أنت مدقق علمي صارم. لكل بطاقة أدناه: سؤال (q)، وخلاصة (a)، واقتباس حرفي (s)، وسياق الصفحة (ctx) الذي فيه الاقتباس بما قبله وبعده.
احكم بثلاثة معايير، كلٌّ true أو false:
- q_ok: السؤال يطابق ما يجيب عنه الاقتباس فعلًا (لا أوسع منه ولا يسأل عن غيره).
- ctx_ok: سياق الجواب صحيح: لا يُقتطع من موضع يغيّر معناه، فلا شرط ولا استثناء ولا قول مخالف ولا تفصيل قبل الاقتباس أو بعده في ctx ينقض الخلاصة أو يقيّدها.
- complete: الجواب تام لا مبتور: الاقتباس والخلاصة يكملان المعنى، لا تنتهي بـ«أولًا» دون بقية، ولا بآية أو حديث مبتور.
والخلاصة a لا تزيد على ما في الاقتباس.
أعد JSON فقط: {{"items":[{{"i":رقم البطاقة,"q_ok":true,"ctx_ok":true,"complete":true,"why":"سبب مختصر عند الفشل"}}]}}
البطاقات:
{cards}"""


def _pages(bid):
    for f in (os.path.join(ROOT, "data", "books", bid + ".json"), os.path.join(ROOT, "vols", bid + ".json")):
        if os.path.exists(f):
            try: return json.load(open(f, encoding="utf-8")).get("pages") or []
            except Exception: return []
    return []


def _ctx(c, cache):
    bid, _, pg = str(c.get("r", "")).partition(":")
    if bid not in cache: cache[bid] = _pages(bid)
    P = cache[bid]
    try: pg = int(pg)
    except Exception: return None
    if not P: return None
    q = nz(c.get("s", ""))[:40]
    for k in (pg - 1, pg - 2, pg):
        if 0 <= k < len(P) and q and q[:30] in nz(P[k]):
            prev = P[k - 1][-500:] if k > 0 else ""
            nxt = P[k + 1][:500] if k + 1 < len(P) else ""
            body = P[k]; j = nz(body).find(q[:30]); lo = max(0, j - 600)
            return (prev[-300:] + "\n" + body[lo: lo + 1500] + "\n" + nxt[:300])[:2400]
    return None


def review(st):
    """مراجعة البطاقات غير المراجَعة بدفعات صغيرة؛ تتوقف عند 429 اليومي أو نفاد المهلة. لا تحذف: rv.ok=0 يعني مخفية."""
    cache, batch, done, bad = {}, [], 0, 0
    cap = int(os.environ.get("BRAIN_REVIEW_MAX", "400"))
    def flush():
        nonlocal batch, done, bad
        if not batch: return
        txt = "\n".join("[{}] q: {}\n a: {}\n s: {}\n ctx: {}\n".format(c["i"], c["q"], c["a"], c.get("s", ""), x) for c, x in batch)
        r = llm(RVPROMPT.format(cards=txt), strong=True)
        # قد يعيد النموذج قائمة مباشرة بدل {"items": [...]}
        items = r if isinstance(r, list) else ((r.get("items") if isinstance(r, dict) else None) or [])
        got = {}
        for it in items:
            if not isinstance(it, dict): continue
            try: got[int(it.get("i", -1))] = it
            except (TypeError, ValueError): continue
        for c, _ in batch:
            it = got.get(c["i"])
            if not it: continue
            ok = bool(it.get("q_ok")) and bool(it.get("ctx_ok")) and bool(it.get("complete"))
            c["rv"] = {"ok": 1 if ok else 0, "at": time.strftime("%Y-%m-%d"), **({} if ok else {"why": str(it.get("why", ""))[:160]})}
            st.dirty.add(c["i"] // PER_SHARD); done += 1; bad += 0 if ok else 1
        batch = []
    for i in range(st.n):
        if done >= cap or time.time() - T0 > LIMIT or dead(True): break
        c = st.get(i)
        if not c or c.get("rv") or c.get("k") in ("faq", "qa"): continue  # هذه أجوبة منشورة أو مستحسنة بلا اقتباس مستقل، فكانت المراجعة تُخفيها
        x = _ctx(c, cache)
        if x is None:
            c["rv"] = {"ok": 0, "at": time.strftime("%Y-%m-%d"), "why": "الاقتباس غير موجود حرفيًا في صفحة المرجع"}; st.dirty.add(i // PER_SHARD); done += 1; bad += 1; continue
        batch.append((c, x))
        if len(batch) >= 4: flush(); st.save()
    flush(); st.save()
    tot = sum(1 for i in range(st.n) if (st.get(i) or {}).get("rv") and st.get(i).get("k") != "qa")
    REPORT.append("🧪 المراجعة الآلية: راجعت %d بطاقة (رسب %d)، إجمالي المراجَع %d من %d" % (done, bad, tot, st.n))

def models(st):
    """يطبع النماذج المتاحة لمفتاح groq (للاختيار من المجاني) دون أي طلب توليد."""
    if not GROQ_KEY: print("لا مفتاح groq"); return
    r = urllib.request.Request("https://api.groq.com/openai/v1/models", headers={"authorization": "Bearer " + GROQ_KEY, "user-agent": "dawahlibrary-brain/1.0 (+https://dawahlibrary.org)", "accept": "application/json"})
    j = json.load(urllib.request.urlopen(r, timeout=60))
    for m in sorted(j.get("data", []), key=lambda x: x.get("id", "")): print("MODEL", m.get("id"), m.get("context_window"), m.get("active"))


def main():
    cmds = sys.argv[1:] or ["seed", "learn", "read", "eval"]
    st = Store()
    for c in cmds:
        if time.time() - T0 > LIMIT: break
        {"read": read, "learn": learn, "eval": evaluate, "review": review, "seed": seed, "models": models}[c](st)
    if AG._use: REPORT.append("🔌 المحركات الإضافية: " + "، ".join("%s ×%d" % x for x in sorted(AG._use.items())))
    print("\n".join(REPORT))
    rp = os.environ.get("GITHUB_STEP_SUMMARY")
    if rp: open(rp, "a", encoding="utf-8").write("\n".join(REPORT) + "\n")


if __name__ == "__main__":
    main()
