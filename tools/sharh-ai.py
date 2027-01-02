#!/usr/bin/env python3
"""رحلة شرح السنة (طلب المدير، ١٤ نوفمبر ٢٠٢٦): شرح موجز شامل لكل حديث برواياته في الكتب التسعة، يوميًّا آليًّا.

الترتيب: صحيح البخاري، ثم زوائد مسلم، ثم أبي داود، ثم النسائي، ثم الترمذي، ثم ابن ماجه، ثم مسند أحمد، ثم الموطأ (ثم الدارمي).
«العنقود»: الحديث ورواياته في الكتب التسعة (روابط التخريج في data/hadith/links، ومواضع تكراره في البخاري)؛ يُشرح مرة واحدة،
فإذا فُتحت رواية منه في أي كتاب ظهر الشرح نفسه. فلا يبقى لكل كتاب تالٍ إلا ما لم يُشرح من زوائده.

مقاصد الشرح (من توجيه المدير):
  ١) غريب الحديث ومعاني المفردات، والمراد بالجمل والعبارات، والمبهمات، والمنسوخ والمجمل والمبيَّن والعام والخاص.
  ٢) أهم ما يُستنبط منه: فقهيًّا وعقديًّا وأدبيًّا وعلميًّا — موجزًا وافيًا لكل ألفاظ الحديث وسياقه، بلا توسع في الخلاف.
المصادر: نصوص الشروح نفسها من المكتبة، مواضعها المربوطة بكل رواية (فتح الباري لابن حجر ولابن رجب، والمنهاج للنووي،
والمفهم، ومعالم السنن، وتهذيب السنن، وعون المعبود، وعارضة الأحوذي، وتحفة الأحوذي، وحاشيتا السيوطي والسندي، والاستذكار…)،
وما يوجد فيه الحديث من نيل الأوطار والسيل الجرار وسبل السلام وفيض القدير وطرح التثريب والفتح الرباني. لا يكتب النموذج من عنده:
كل نقطة من النصوص المرسلة، بعزوها [[المجلد:الصفحة]].

المخرجات: data/sharh/c/<ملف>.json (العناقيد)، وdata/sharh/map/<كتاب>.json ({رقم: [معرّف العنقود، الملف]})،
وdata/sharh/_state.json (التقدم)، وtools/sharh-report.md. مفتاح الإيقاف: sharh_ai.
جولتان يوميًّا (٣٠ حديثًا بعناقيدها لكل جولة)، وتتنحى إذا نفدت حصة نصف المفاتيح (تفعيل ٢٠ نوفمبر بطلب المدير).
المتغيرات: SHARH_MAX (عدد العناقيد في التشغيل، ١٢)، SHARH_MINUTES (٦٠)، SHARH_ONLY (عنقود بعينه «bukhari:1»).
"""
import subprocess, os as _o, sys as _s; _s.path.insert(0,_o.path.dirname(_o.path.abspath(__file__))); import manual_guard; manual_guard.guard("sharh_ai")  # يدوي فقط
import glob, json, os, re, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import os as _kr; _kr.environ.setdefault("TJ_KEY_ROLE", "sharh")  # حصة الأداة من المفاتيح
import sharh_cite as SC  # noqa: E402  ضبط العزو والنمط الموحد، بلا نموذج
from sharh_near import Near, bugha_muslim  # noqa: E402  جمع روايات الحديث الواحد
import sharh_tahrir as TH  # noqa: E402  منع التكرار (ق-١٠١)
import tashjir as T  # noqa: E402  gemini بالمفاتيح المحجوزة لخدمات الكتب وبدائل النماذج

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); D = os.path.join(ROOT, "data"); H = os.path.join(D, "hadith"); OUT = os.path.join(D, "sharh")
ORDER = ["bukhari", "muslim", "abudawud", "nasai", "tirmidhi", "ibnmajah", "musnadahmad", "muwatta", "darimi"]
NINE = set(ORDER)
# شروح كل كتاب بترتيب الاعتماد (ما لم يُستورد بعد يُتجاوز)
SHR = {"bukhari": ["fathbari", "tawdihmulaqqin", "fathbarirajab", "alamhadith"], "muslim": ["nawawimuslim", "mufhim"], "abudawud": ["maalimsunan", "tahdhibsunan", "awnmabud", "fathwadud"],
       "tirmidhi": ["aridatahwadhi", "tuhfaahwadhi", "sinditirmidhi"], "nasai": ["suyutinasai", "sindinasai"], "ibnmajah": ["sindiibnmajah"],
       "musnadahmad": ["sindimusnad", "fathrabbani"], "muwatta": ["istidhkar", "tamhid", "qabas", "masalik"], "darimi": []}
THEMATIC = ["naylawtar", "sayljarrar", "subulsalam", "faydqadir", "tarhtathrib", "fathrabbani", "jamiulum"]
MAX = int(os.environ.get("SHARH_MAX", "30")); T.DEADLINE[0] = time.time() + 60 * float(os.environ.get("SHARH_MINUTES", "150"))
AR2EN = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")


def jl(p, d):
    try: return json.load(open(p, encoding="utf-8"))
    except Exception: return d


def js(p, o, ind=None):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    json.dump(o, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=ind, separators=None if ind else (",", ":"))


def words(s):
    s = re.sub(r"[ؐ-ًؚ-ٰٟۖ-ۭـ]", "", s or "")
    s = re.sub(r"صلى الله عليه(?: وعلى آله| وآله)?(?: وسلم)?|رضي الله عن(?:ه|ها|هما|هم)|[ﷺ﵀-﵏ﷻ]", " ", s)
    s = re.sub("[أإآٱ]", "ا", s).replace("ى", "ي").replace("ة", "ه").replace("ؤ", "و").replace("ئ", "ي")
    return [w for w in re.sub(r"[^ء-ي ]", " ", s).split() if len(w) > 1]


def clean_matn(m):
    """المتن وحده: نسخة البخاري تضع المتن بين قوسين يتبعه بيان المحقق ومواضع التكرار «[٥٤، …]»"""
    m = m or ""
    if m.lstrip().startswith("("):
        i = m.find(")")
        if i > 20: return m.lstrip()[1:i].strip() if m.lstrip()[0] == "(" else m[:i]
    k = re.search(r"\s\[[\d٠-٩،,\s]+\]", m)
    return m[:k.start()].strip() if k else m


SANAD = re.compile(r"^[\s(«]*و?(?:حدثنا|حدثني|حدثناه|أخبرنا|أخبرني|أخبرناه|أنبأنا|أنبأني|سمعت)\b")
def whole(B_, n):
    """الحديث كاملًا كما يراه القارئ: مطلعه ثم متنه؛ فالمتن المخزَّن قد يبدأ من وسط القصة."""
    m = clean_matn(B_["m"].get(n, "")); l = (B_.get("lead") or {}).get(n) or ""
    return (l + ": " + m) if m and l else m


def body(m):
    """لفظ الحديث بلا إسناده: تشابه الأسانيد وحدها كان يجمع أحاديث لا صلة بينها (كتف الشاة وصوم عرفة، ٢٧ ديسمبر ٢٠٢٦)."""
    t = re.sub(r"[\u0610-\u061a\u064b-\u065f\u0670\u0640]", "", clean_matn(m))
    if not SANAD.match(t): return t
    i = max(t.find(":"), 0) if ":" in t else -1
    return t[i + 1:] if i >= 0 else ""


GENERIC = set("النبي رسول الله قال قالت فقال فقالت كان كانت هذا هذه ذلك الذي التي على الى عليه وسلم صلى".split())
def akin(a, b):
    """هل اللفظان حديث واحد؟ خُمس الكلمات الدالة فأكثر في أقصرهما."""
    A, B = ({w for w in words(body(x))[:60] if len(w) > 2 and w not in GENERIC} for x in (a, b))
    return len(A & B) >= max(2, 0.2 * min(len(A), len(B))) if A and B else False


META = re.compile(r"النصوص (?:المرفقة|المرسلة)|الشروح المرسلة|نصوص الشرح الواردة|لم تتضمن النصوص")
def tidy(t):
    """ما يبقى بعد حذف عزو غير مطابق: فواصل يتيمة ووسوم الأقسام الإنجليزية."""
    t = re.sub(r"\s*\[(?:aqida|fiqh|adab|ilm|lugha|balagha|hadith|gharib)\]\s*", " ", t)
    t = re.sub(r"(?:\s*[،؛]){2,}", "،", t); t = re.sub(r"\s*[،؛]\s*(?=\.)", "", t); t = re.sub(r"\s+([،؛.])", r"\1", t)
    return re.sub(r"[ \t]{2,}", " ", t).strip()
def faults(s):
    """عيوب تمنع نشر الشرح: لا عزو كافيًا، أو كلام عن «النصوص المرسلة» بدل الشرح."""
    t = json.dumps(s, ensure_ascii=False)
    if META.search(t): return "يتكلم عن النصوص المرسلة لا عن الحديث"
    if "[[" not in (s.get("ijmali") or "") or t.count("[[") < 3: return "العزو ناقص"
    return ""


# ---------- الحديث بمجموع رواياته، ومأخذ الفائدة (طلب المدير ٢٧ ديسمبر ٢٠٢٦) ----------
def cut_of(t, src):
    """موضع العبارة في متن الرواية: يعيد (أول كلمة، بعد آخر كلمة، النص منقولًا من الرواية نفسها) أو None إن لم توجد بحروفها متصلة."""
    toks = src.split(); N = [(i, w) for i, x in enumerate(toks) for w in words(x)]; q = words(t)
    if not q: return None
    ws = [w for _, w in N]
    for k in range(len(ws) - len(q) + 1):
        if ws[k:k + len(q)] == q: a, z = N[k][0], N[k + len(q) - 1][0] + 1; return a, z, " ".join(toks[a:z]).strip(" «»()[]")
    return None


def jami_ok(segs, mt):
    """لا يُقبل من «الحديث بمجموع رواياته» إلا ما وُجد بحروفه في الرواية المنسوب إليها، ويُكتب بنص المكتبة لا بنص النموذج.
    k: b أصل الرواية المختارة متصلًا مرتبًا، z زيادة من رواية أخرى، l لفظ آخر. mt: {"كتاب:رقم": المتن}."""
    out, base, at, first, got = [], None, 0, None, 0
    for s in segs if isinstance(segs, list) else []:
        if not isinstance(s, dict) or s.get("k") not in ("b", "z", "l"): continue
        r = str(s.get("r") or ""); c = cut_of(str(s.get("t") or ""), mt.get(r, ""))
        if s["k"] == "b":
            if not c or (base and r != base) or c[0] < at: return []  # الأصل رواية واحدة بترتيبها، بلا حذف في وسطها
            if base and len(words(" ".join(mt[r].split()[at:c[0]]))) > 1: return []
            base = r; first = c[0] if first is None else first; at = c[1]
        elif not c or r == base or not base or len(words(c[2])) > 60: continue
        out.append({"k": s["k"], "r": r, "t": c[2]})
    if not base or sum(x["k"] != "b" for x in out) == 0: return []
    rest = len(words(" ".join(mt[base].split()[at:]))); got = len(words(" ".join(mt[base].split()[first:at])))
    miss = len(words(" ".join(mt[base].split()[:first])))  # ما قبل أول قطعة: لا يُقبل إلا سند أو مطلع قصير
    return out if rest <= max(3, .1 * got) and got >= 5 and miss <= 14 else []


ORG = re.compile(r"\s*‹([^›|]*)(?:\|([^›]*))?›")
def origin(v, seed, mt):
    """وسم مأخذ الفائدة ‹كتاب:رقم|اللفظ›: يبقى إن كانت الرواية من روايات الحديث واللفظ بحروفه فيها، وإلا حُذف الوسم."""
    def one(m):
        r, l = m.group(1).strip(), (m.group(2) or "").strip()
        if r == seed or r not in mt: return ""
        c = cut_of(l, mt[r]) if l else None
        if c and cut_of(l, mt.get(seed, "")): return ""  # اللفظ في الرواية الظاهرة نفسها: ليست مأخوذة من غيرها
        return " ‹%s|%s›" % (r, c[2]) if c else ""
    return ORG.sub(one, v)


def pick_refs(mem, BK, skip=()):
    """مواضع الشرح بالتناوب بين الشروح: موضع من كل شرح أولًا ثم الثاني، فلا يستأثر شرح البخاري بالمساحة دون شروح سائر كتب السنة."""
    per = {}
    for b, n in mem:
        for v, p in ((BK.get(b) or {}).get("links", {}).get(n) or {}).get("sh") or []:
            s = v.split("-v")[0]
            if not any(v.startswith(x) for L in SHR.values() for x in L): continue
            L = per.setdefault(s, [])
            if (v, p) not in L: L.append((v, p))
    out = []
    for i in range(max([len(L) for L in per.values()] or [0])):
        for s, L in per.items():
            if i < len(L):
                for r in ("%s:%d" % L[i], "%s:%d" % (L[i][0], L[i][1] + 1)):
                    if r not in out and r not in skip: out.append(r)
    return out


def shingles(ws, k=4): return {" ".join(ws[i:i + k]) for i in range(len(ws) - k + 1)}


# ---------- الكتب التسعة: الأرقام والمتون والروابط ----------
def load_book(b):
    idx = jl(os.path.join(H, "k", b + ".json"), {}); items = idx.get("items") or []
    M = {}
    for f in sorted(glob.glob(os.path.join(H, "k", b, "m*.json"))): M.update(jl(f, {}))
    pos = {str(x[0]): i for i, x in enumerate(items)}
    LD = {}
    for f in glob.glob(os.path.join(H, "k", b, "l*.json")): LD.update(jl(f, {}))
    return {"lead": LD, "t": idx.get("t") or b, "items": items, "pos": pos, "pg": {str(x[0]): x[2] for x in items}, "m": M, "links": jl(os.path.join(H, "links", b + ".json"), {})}


def book_page(vol, p):
    for path in (os.path.join(ROOT, "vols", vol + ".json"), os.path.join(D, "books", vol + ".json")):
        if os.path.exists(path):
            if path not in PG: PG[path] = jl(path, {}).get("pages") or []
            ps = PG[path]; return ps[p - 1] if 0 < p <= len(ps) else ""
    return ""
PG = {}


def vols_of(bid):
    return sorted(glob.glob(os.path.join(ROOT, "vols", bid + "-v*.json"))) or ([os.path.join(D, "books", bid + ".json")] if os.path.exists(os.path.join(D, "books", bid + ".json")) else [])


def title_of(cat, vol):
    b = next((x for x in cat["books"] if x["id"] == vol), None)
    return (b.get("setTitle") or b["title"]) if b else vol


def riw_txt(var, BK): return "\n".join("- ‹%s:%s› %s رقم %s: «%s»" % (x[0], x[1], BK[x[0]]["t"], x[1], m) for x, m in var[:14])


JAMI = """«الحديث بمجموع رواياته» jami: إن كان للحديث روايتان فأكثر مختلفة اللفظ فاكتب المتن بمجموع ألفاظه قطعًا مرتبة، كل قطعة منسوخة بحروفها متصلةً من روايتها، بلا إسناد ولا كلمة من عندك:
   - "k":"b" قطع الرواية الأصل (الرواية الأولى إلا أن تكون إحالة أو قطعة يسيرة فأتمّ الروايات)، من رواية واحدة، بترتيبها وبلا إسقاط شيء من متنها حتى آخره؛ وتُقطع حيث يقع بعدها زيادة أو لفظ آخر.
   - "k":"z" زيادة لا توجد في الأصل، تُوضع بعد القطعة التي تتصل بها. و"k":"l" لفظ آخر مؤثر في المعنى لما قبله مباشرة. لا تذكر الفروق اليسيرة (قال/فقال) ولا تكرر زيادة.
   - "r" رمز الرواية كما بين ‹› (مثل muslim:1907). وإن لم يكن للحديث إلا لفظ واحد فاجعلها فارغة."""
ORGN = """مأخذ الفائدة: كل فائدة مأخوذة من لفظ ليس في الرواية الأولى بل في رواية أخرى فألحق بها الوسم ‹كتاب:رقم|اللفظ› باللفظ بحروفه من تلك الرواية (مثل ‹muslim:1907|لفظ الرواية›)، ليعلم القارئ من أين أُخذت. ولا تسم فائدة مأخوذة من الرواية الأولى.
الصفحة المرسلة قد تضم شرح أحاديث أخرى قبله أو بعده: لا تأخذ منها إلا ما يخص هذا الحديث."""


def plain(v):
    """بقايا قالب النموذج في نص الفائدة: «{"fiqh": "…"}» و«(ilm) …» والمرجع بقوس واحد (٣٠ ديسمبر ٢٠٢٦)."""
    K = "aqida|fiqh|adab|ilm|lugha|balagha|hadith"
    m = re.match(r'^\s*\{\s*"(?:%s)"\s*:\s*"(.*)"\s*\}(.*)$' % K, v, re.S); v = m.group(1) + m.group(2) if m else v
    v = re.sub(r"^\s*\((?:%s)\)\s*" % K, "", v); v = re.sub(r"\s*\bvisual\b", "", v)
    v = re.sub(r"\[\[([^\[\]]+:)(\d+)\]–(\d+)\]", r"[[\1\2]] [[\1\3]]", v)
    return re.sub(r"(?<!\[)\[([a-z]+(?:-v\d+)?:\d+)\](?!\])", r"[[\1]]", v)

def recheck():
    """يعيد فحص المنشور بالضوابط الحالية (بلا نموذج): مجموع روايات ناقص الأول يُرفع ويُعاد إنتاجه، ومأخذ فائدة لفظه في الرواية الظاهرة يُرفع."""
    BK = {b: load_book(b) for b in ORDER}
    for fp in sorted(glob.glob(os.path.join(OUT, "c", "*.json"))):
        C = jl(fp, {}); ch = 0
        for cid, r in C.items():
            s = r.get("s") or {}; mt = {"%s:%s" % (b, n): whole(BK[b], n)[:4000] for b, n in (r.get("riw") or []) + (r.get("mem") or []) if b in BK}
            if s.get("jami") and not jami_ok(s["jami"], mt): s.pop("jami"); r["rev"] = UPG_REV - 1; ch += 1; print("مجموع الروايات يُعاد:", cid)
            for k, vs in (s.get("fawaid") or {}).items():
                for i, v in enumerate(vs):
                    v0 = v; v = plain(v); w = origin(v, cid, mt) if "‹" in v else v; v = v0
                    if w != v: vs[i] = w; ch += 1; print("مأخذ رُفع:", cid, v[-90:])
        if ch: js(fp, C)


def page_matn(B_, b, n):
    """متن الحديث من صفحة الكتاب حين يكون المخزون إحالة أو مقطوعًا.
    يرفض ما ينتهي عند الإسناد («قال النبي ﷺ.») وما لا تُوجد صفحته؛ فلا يُشرح كلام غير الحديث."""
    pg_no = (B_.get("pg") or {}).get(str(n))
    if not pg_no: return ""
    try: pg = book_page(b, int(pg_no))
    except Exception: return ""
    if not pg: return ""
    ar = str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩")
    m = re.search(r"(?m)^[ \t]*" + re.escape(str(n).translate(ar)) + r"[ \t]*[-–][ \t]*", pg)
    if not m: return ""
    seg = pg[m.end():]
    nxt = re.search(r"(?m)^[ \t]*[٠-٩]+[ \t]*[-–][ \t]*", seg)
    if nxt: seg = seg[:nxt.start()]
    t = " ".join(seg.split("\n"))
    for _ in range(8):  # ينزع طبقات الإسناد واحدة بعد أخرى حتى يبقى المتن
        nb = body(t)
        if not nb or nb == t: break
        t = nb
    w = words(t)
    if len(w) < 2: return ""
    if set(w[-3:]) & {"قال", "قالت", "سمعت", "رخص", "صلى", "وسلم", "عليه", "النبي", "عن", "رضي", "عنه", "عنها", "حدثنا", "اخبرنا"}: return ""  # ينتهي عند الإسناد
    return t


def pick_queue(BK, covered, HOLD, MAX, skip=lambda b, n: False):
    """طابور الجولة متتابعًا على ترتيب الكتب (ق-١٠٢، طلب المدير ٢ يناير ٢٠٢٧): البخاري حتى يتم، ثم ما ليس له رواية مشروحة في صحيح مسلم،
    ثم ما بقي في أبي داود، وهكذا إلى آخر ORDER. وما شُرحت روايته في كتاب سابق «مشروح» (covered) في كل كتاب فلا يُختار ثانية.
    (كان بالتناوب على الكتب التسعة منذ ٢٨ ديسمبر، فكان يُشرح من مسلم وأبي داود ما ستأتي روايته في البخاري.)
    ولا يتوقف الطابور عند عقبة: الكتاب المحجوز (HOLD) يُتجاوز إلى ما بعده، وما لا متن له أو تعذر شرحه (skip) يُتجاوز إلى الحديث التالي.
    الأرقام العشرية أحاديث مستقلة تدخل كغيرها. قاعدة المتن القصير باقية كما هي عمدًا: لا تُوسَّع إلا بعيّنة مُراجعة."""
    out = []
    for b in ORDER:
        if b not in BK or b in HOLD: continue
        for x in BK[b]["items"]:
            n = str(x[0])
            if covered(b, n) or skip(b, n): continue
            m = BK[b]["m"].get(n) or ""
            if len(words(body(m))) < 3:  # ليس متنًا مخزونًا (إحالة أو عنوان): يُقرأ من صفحة الكتاب
                m = page_matn(BK[b], b, n)
                if not m: continue
                BK[b]["m"][n] = m
            out.append((b, n))
            if len(out) >= MAX * 3: return out
    return out


def main():
    if "--recheck" in sys.argv: return recheck()
    sw = (jl(os.path.join(D, "switches.json"), {}) or {}).get("s") or {}
    if sw.get("all_jobs") is False or sw.get("sharh_ai") is False: print("موقوف من المفاتيح"); return
    # لا يبدأ الشرح قبل استيراد الشروح المعتمدة كلها (أمر المدير، ١٤ نوفمبر): ما في طابور الاستيراد بعلامة sharh ولم يُستورد بعد يُوقف المهمة،
    # وما تعذّر استيراده (skip) يُسجَّل للإدارة ولا يوقفها إلى الأبد؛ وSHARH_FORCE=1 يتجاوز الانتظار.
    tq = jl(os.path.join(D, "turathio-queue.json"), {"items": [], "done": []}); tdone = set(tq.get("done") or [])
    need = [x for x in tq.get("items") or [] if x.get("sharh")]
    wait = [x.get("q0") or x["q"] for x in need if x["id"] not in tdone and not x.get("skip")]
    skipped = [(x.get("q0") or x["q"]) + " (" + str(x.get("skip")) + ")" for x in need if x.get("skip") and x["id"] not in tdone]
    # (تعديل ٢٠ نوفمبر: كان انتظار شرح واحد يوقف الرحلة كلها) — الانتظار الآن لكتاب ذلك الشرح وحده، وتمضي سائر الكتب
    wait_ids = {x["id"] for x in need if x["id"] not in tdone and not x.get("skip")}
    HOLD = set() if os.environ.get("SHARH_FORCE") == "1" else {b for b, v in SHR.items() if wait_ids & set(v)}
    st0 = jl(os.path.join(OUT, "_state.json"), {"done": 0, "books": {}}); st0["wait"] = wait; st0["skipped"] = skipped; st0["hold"] = sorted(HOLD)
    if os.environ.get("SHARH_DRY") != "1": js(os.path.join(OUT, "_state.json"), st0, 1)
    if wait: print("ينتظر استيراد الشروح:", "، ".join(wait), "— فتؤجل كتبها:", "، ".join(sorted(HOLD)) or "لا شيء")
    # روابط مواضع الشرح بالشروح المستوردة: إن وُجدت شروح لم تكن عند آخر بناء للروابط أُعيد بناؤها أولًا (tools/hadith-links.py)
    if os.environ.get("SHARH_DRY") != "1":
        present = sorted({b for v in SHR.values() for b in v} | set(THEMATIC), key=str)
        present = [b for b in present if vols_of(b)]
        st1 = jl(os.path.join(OUT, "_state.json"), {"done": 0, "books": {}})
        if st1.get("links_books") != present:
            print("إعادة بناء روابط مواضع الشرح بالشروح الجديدة…", flush=True)
            r = subprocess.run([sys.executable, os.path.join(ROOT, "tools", "hadith-links.py")], cwd=ROOT)
            if r.returncode == 0: st1["links_books"] = present; js(os.path.join(OUT, "_state.json"), st1, 1)
    DRY = os.environ.get("SHARH_DRY") == "1"  # تجربة: يُبنى العنقود ونصوصه ويُطبع حجمه بلا طلب ولا حفظ
    if not T.KEYS and not DRY and "--collect" not in sys.argv: print("لا مفاتيح Gemini"); return
    cat = jl(os.path.join(D, "catalog.json"), {"books": []})
    BK = {b: load_book(b) for b in ORDER if os.path.exists(os.path.join(H, "k", b + ".json"))}
    print("الكتب:", {b: len(v["items"]) for b, v in BK.items()}, flush=True)
    # روابط الروايات في الاتجاهين (التخريج بين الكتب التسعة)، ومواضع التكرار في البخاري
    NB = {}
    def edge(a, z):
        if a != z: NB.setdefault(a, set()).add(z); NB.setdefault(z, set()).add(a)
    for b, V in BK.items():
        for n, L in V["links"].items():
            base = n.split(".")[0]
            if base != n and base in V["pos"] and akin(V["m"].get(n), V["m"].get(base)): edge((b, n), (b, base))
            for b2, n2 in L.get("t") or []:
                if b2 in NINE and b2 in BK and str(n2) in BK[b2]["pos"]: edge((b, n), (b2, str(n2)))
    if "bukhari" in BK:
        for n, m in BK["bukhari"]["m"].items():
            br = re.search(r"\[([\d٠-٩،,\s]+)\]\s*\.?\s*$", (m or "")[-200:])
            if br:
                for x in re.split(r"[،,\s]+", br.group(1).translate(AR2EN)):
                    if x and x in BK["bukhari"]["pos"]: edge(("bukhari", n), ("bukhari", x))
    # روايات لم تربطها روابط التخريج: بمقياس الندرة في المتون بلا أسانيدها (tools/sharh_near.py)
    NRS = Near({(b, n): words(body(m)) for b, V in BK.items() for n, m in V["m"].items() if "." not in n and n in V["pos"]})
    # عزو محقق البخاري إلى مسلم برقمه مقدَّم على المطابقة، ويُشترط له أدنى اتفاق في اللفظ احترازًا من اختلاف الترقيم
    TRUST = {}
    for n, k in bugha_muslim(jl(os.path.join(D, "books", "bukhari.json"), {}).get("pages") or []).items():
        x, y = ("bukhari", n), ("muslim", k); sc = NRS.pair(x, y)
        if sc >= .12: TRUST.setdefault(x, {})[y] = TRUST.setdefault(y, {})[x] = (1.0, 1.0, 99)
    # ما روجع باليد (ق-١٠٢): رواية فاتت المطابقة تُضم، وضمّ خاطئ يُمنع
    FX = jl(os.path.join(OUT, "riw-fix.json"), {}); NO = {frozenset((tuple(a.split(":")), tuple(b.split(":")))) for a, b in (FX.get("no") or {}).items()}
    for a, b in (FX.get("yes") or {}).items():
        x, y = tuple(a.split(":")), tuple(b.split(":"))
        if all(k[1] in BK.get(k[0], {"pos": {}})["pos"] for k in (x, y)): TRUST.setdefault(x, {})[y] = TRUST.setdefault(y, {})[x] = (1.0, 1.0, 99)
    def variants(key): return {k: v for k, v in {**NRS.of(key), **TRUST.get(key, {})}.items() if frozenset((key, k)) not in NO}
    MAP = {b: jl(os.path.join(OUT, "map", b + ".json"), {}) for b in ORDER}
    st = jl(os.path.join(OUT, "_state.json"), {"done": 0, "books": {}})
    # المحجوب لعيب في شرحه (hold) يُعاد شرحه أولًا، ويبقى محجوبًا عن الزائر حتى يصح
    held = {cid for f in glob.glob(os.path.join(OUT, "c", "*.json")) for cid, r in jl(f, {}).items() if r.get("hold")}
    if not held:  # ثم ما كتبه نموذج أخف (redo): يبقى معروضًا حتى يُستبدل بشرح النموذج الدقيق، حصة يوم في كل مرة
        held = set(sorted((cid for f in glob.glob(os.path.join(OUT, "c", "*.json")) for cid, r in jl(f, {}).items() if r.get("redo")), key=lambda c: int(re.sub(r"\D", "", c.split(":")[1]) or 0))[:int(os.environ.get("SHARH_DAY", "5"))])
    for b in MAP: MAP[b] = {n: v for n, v in MAP[b].items() if v[0] not in held}
    covered = lambda b, n: n in MAP.get(b, {})
    def failing(b, n):
        """تعذر ثلاثًا: يُعاد كل عشرة أيام ولا يستهلك حصة كل جولة، ولا يشغل مكانًا في الطابور."""
        fl = (st.get("fail") or {}).get("%s:%s" % (b, n))
        return bool(fl and fl[0] >= 3 and time.time() - time.mktime(time.strptime(fl[1], "%Y-%m-%d")) < 10 * 86400)
    def collect():
        """يعيد جمع روايات كل حديث مشروح بالمطابقة الحالية (بلا نموذج): ما فات من الكتب التسعة يُضم إليه فيُعاد تعزيزه بلفظه، والمشروح مرتين في موضعين يُحال أحدهما إلى الآخر (sib) (ق-٥٨)."""
        F = {fp: jl(fp, {}) for fp in sorted(glob.glob(os.path.join(OUT, "c", "*.json")))}; best, sibs, add = {}, {}, 0
        for C in F.values():
            for cid, rec in C.items():
                seed = tuple(cid.split(":"))
                if rec.get("hold"): continue
                for x, (lo, hi, _) in variants(seed).items():
                    if covered(*x): sibs.setdefault(cid, set()).add(MAP[x[0]][x[1]][0])
                    elif lo + hi > best.get(x, (0,))[0]: best[x] = (lo + hi, cid)  # الرواية لأقرب حديث إليها لا لأول حديث
        mine = {}
        for x, (_, cid) in best.items(): mine.setdefault(cid, []).append(x)
        for fp, C in F.items():
            ch = 0; fn = os.path.basename(fp)[:-5]
            for cid, rec in C.items():
                me = BK.get(cid.split(":")[0], {}).get("m", {}).get(cid.split(":")[1])
                if not me or rec.get("hold"): continue
                sib = sorted(sibs.get(cid, set()) - {cid}, key=lambda c: int(re.sub(r"\D", "", c.split(":")[1]) or 0))
                if sib != rec.get("sib", []): rec["sib"] = sib; ch = 1
                new = sorted(mine.get(cid, []), key=lambda x: (ORDER.index(x[0]), int(x[1])))[:40]
                if not new: continue
                have = {" ".join(words(clean_matn(BK[x[0]]["m"].get(x[1], "")))[:30]) for x in map(tuple, rec.get("riw") or []) if x[0] in BK}
                for x in new:
                    rec["mem"].append(list(x)); MAP.setdefault(x[0], {})[x[1]] = [cid, fn]; k = " ".join(words(clean_matn(BK[x[0]]["m"].get(x[1], "")))[:30])
                    if k and k not in have and len(rec["riw"]) < 14: have.add(k); rec["riw"].append(list(x)); rec["rev"] = min(rec.get("rev", 0), UPG_REV - 1)
                add += len(new); ch = 1
                if os.environ.get("SHARH_SHOW"): print(cid, "|", " ".join(words(body(me))[:14]), *("\n    + %s:%s %s" % (x + (" ".join(words(body(BK[x[0]]["m"][x[1]]))[:14]),)) for x in new))
            if ch: js(fp, C)
        for b in MAP:
            if MAP[b] or os.path.exists(os.path.join(OUT, "map", b + ".json")): js(os.path.join(OUT, "map", b + ".json"), {**{n: v for n, v in jl(os.path.join(OUT, "map", b + ".json"), {}).items() if v[0] in held}, **MAP[b]})
        print("جمع الروايات: ضُمت %d رواية إلى المشروح" % add, flush=True); return add
    if not DRY and not os.environ.get("SHARH_ONLY", "").strip() or "--collect" in sys.argv: collect()
    if "--collect" in sys.argv: subprocess.run([sys.executable, os.path.join(ROOT, "tools", "sharh-toc.py")]); return
    # قائمة العمل بالترتيب: ما لم يُشرح من كل كتاب
    todo = []
    only = os.environ.get("SHARH_ONLY", "").strip()
    if only: b, n = only.split(":"); todo = [(b, n)]
    else: todo = pick_queue(BK, covered, HOLD, MAX, failing)
    if not only: again = [tuple(c.split(":")) for c in sorted(held, key=lambda c: (ORDER.index(c.split(":")[0]), int(re.sub(r"\D", "", c.split(":")[1]) or 0)))]; todo = [x for x in again if not covered(*x)] + [x for x in todo if x not in again]  # المحجوب والمُعاد أولًا
    # المرشحون من الشروح الموضوعية: فهرس مقاطع لمتون العمل وحده (قراءة كل كتاب مرة واحدة)
    want = {}
    for b, n in todo[:MAX * 2]:
        for s in list(shingles(words(BK[b]["m"].get(n, ""))[:50]))[:40]: want.setdefault(s, set()).add((b, n))
    THM = {}
    bare = {b for b, n in todo[:MAX * 2] if not (BK[b]["links"].get(n) or {}).get("sh")}
    for bid in THEMATIC + [x for b in sorted(bare) for x in SHR.get(b, []) if x not in THEMATIC]:
        for path in vols_of(bid):
            vol = os.path.basename(path)[:-5]
            for i, pg in enumerate(jl(path, {}).get("pages") or []):
                if not isinstance(pg, str): continue
                hit = {}
                for s in shingles(words(pg)) & want.keys():
                    for key in want[s]: hit[key] = hit.get(key, 0) + 1
                for key, c in hit.items():
                    if c >= 3: THM.setdefault(key, []).append((c, vol, i + 1))
    rep, made = [], 0
    # سقف الجديد في اليوم كله لا في الجولة: خمسة أحاديث بدقة (طلب المدير ٢٨ ديسمبر ٢٠٢٦)، وما بقي من الحصة لتوحيد السابق
    today = sum(r.get("at") == time.strftime("%Y-%m-%d") for f in glob.glob(os.path.join(OUT, "c", "*.json")) for r in jl(f, {}).values())
    CAP = MAX if DRY or only else min(MAX, max(0, int(os.environ.get("SHARH_DAY", "5")) - today))
    def fail(seed, why):
        c = "%s:%s" % seed; f = st.setdefault("fail", {}); f[c] = [(f.get(c) or [0])[0] + 1, time.strftime("%Y-%m-%d")]; rep.append("- %s %s" % (c, why)); js(os.path.join(OUT, "_state.json"), st, 1)
    def join(seed):
        """حديث سبق شرح روايته في كتاب قبله (أو في الكتاب نفسه): لا يُكتب له شرح ثانٍ، بل تُضم روايته ولفظه إلى الشرح القائم ويُعزَّز بها (طلب المدير ٢٨ ديسمبر ٢٠٢٦)."""
        me = BK[seed[0]]["m"].get(seed[1]); near = {}
        for x in set(NB.get(seed, ())) | set(variants(seed)):
            if covered(*x) and akin(me, BK[x[0]]["m"].get(x[1])): k = tuple(MAP[x[0]][x[1]]); near[k] = near.get(k, 0) + 1
        if DRY or not near: return False
        cid, fn = max(near, key=near.get); fp = os.path.join(OUT, "c", fn + ".json"); C = jl(fp, {}); rec = C.get(cid)
        if not rec: return False
        if list(seed) not in rec["mem"]: rec["mem"].append(list(seed))
        have = {" ".join(words(clean_matn(BK[x[0]]["m"].get(x[1], "")))[:30]) for x in map(tuple, rec["riw"]) if x[0] in BK}
        if " ".join(words(clean_matn(me))[:30]) not in have:
            rec["riw"].append(list(seed)); rec["rev"] = min(rec.get("rev", 0), UPG_REV - 1)  # لفظ جديد: يُعاد تعزيز الشرح به وبمجموع الروايات
        js(fp, C); MAP.setdefault(seed[0], {})[seed[1]] = [cid, fn]; js(os.path.join(OUT, "map", seed[0] + ".json"), MAP[seed[0]])
        rep.append("- %s:%s ضُمت روايته إلى شرح %s" % (seed + (cid,))); return True
    FIRST = int(os.environ.get("SHARH_FIRST", "5")); UP = [not DRY and not only and os.environ.get("SHARH_UPG", "1") == "1"]
    def review():
        """مراجعة ما شُرح سابقًا وتعزيزه: بعد أول خمسة أحاديث جديدة، فلا يستأثر أحدهما بحصة اليوم (طلب المدير ٢٨ ديسمبر ٢٠٢٦)."""
        if UP[0]: UP[0] = False; upgrade(int(os.environ.get("SHARH_UPG_MAX", "0")) or max(1, MAX // 3), cat, rep, BK)
    for b, n in todo:
        if made >= FIRST: review()
        if made >= CAP or time.time() > T.DEADLINE[0]: break
        # خدمة غير مستعجلة: تتنحى عند أول علامة على ضيق الحصة (نفاد حصة يومية لأي مفتاح أو نموذج)، فلا تزاحم تجهيز الكتب وسائر الخدمات
        # (تعديل ٢٠ نوفمبر بطلب المدير «تفعيل الشرح»: كان التنحي عند نفاد أول مفتاح فلا يُشرح إلا ١–٣ أحاديث يوميًّا) — يتنحى عند نفاد نصف المفاتيح
        if len(T.EXH) >= max(1, len(T.KEYS) // 2): rep.append("- ضاقت حصة المفاتيح اليوم (نفد نصفها)؛ تتنحى الخدمة ويُستكمل في الجولة التالية"); break
        if covered(b, n): continue
        seed = (b, n)
        if not only and join(seed): continue
        if not only and failing(b, n): continue
        near = variants(seed); mem = [seed] + sorted((x for x in set(NB.get(seed, ())) | set(near) if (x in near or akin(BK[b]["m"].get(n), BK[x[0]]["m"].get(x[1]))) and not covered(*x) and x != seed), key=lambda x: (ORDER.index(x[0]), float(x[1]) if re.match(r"^[\d.]+$", x[1]) else 0))[:40]
        # الروايات: متن كل رواية مع كتابها ورقمها (المختلف لفظه أولًا)
        seen, var = set(), []
        for x in mem:
            m = clean_matn(BK[x[0]]["m"].get(x[1], ""))
            k = " ".join(words(m)[:30])
            if not m or k in seen: continue
            seen.add(k); var.append((x, whole(BK[x[0]], x[1])[:4000]))
        # نصوص الشروح: مواضع شرح كل رواية في شرحها، ثم الشروح الموضوعية
        refs, ex, budget = [], [], 60000
        for r in pick_refs(mem, BK):
            vol, pp = r.rpartition(":")[0], int(r.rpartition(":")[2]); t = book_page(vol, pp)
            if t and budget > 0: refs.append(r); ex.append("[[%s]] (%s، ص %d)\n%s" % (r, title_of(cat, vol), pp, t[:4500])); budget -= min(len(t), 4500)
        if not refs:  # لا رابط له: الصفحة التي فيها متنه من شروح كتابه، وما بعدها
            for c, vol, p in sorted((y for x in mem for y in THM.get(x, []) if y[1].split("-v")[0] not in THEMATIC), reverse=True)[:3]:
                for q in (p, p + 1):
                    r, t = "%s:%d" % (vol, q), book_page(vol, q)
                    if t and r not in refs and budget > 0: refs.append(r); ex.append("[[%s]] (%s، ص %d)\n%s" % (r, title_of(cat, vol), q, t[:4500])); budget -= min(len(t), 4500)
        for c, vol, p in sorted((y for x in mem for y in THM.get(x, []) if y[1].split("-v")[0] in THEMATIC), reverse=True)[:4]:  # الشروح الموضوعية لها مساحتها
            budget = max(budget, 1)
            r = vol + ":" + str(p)
            if r in refs or budget <= 0: continue
            t = book_page(vol, p); refs.append(r); ex.append("[[%s]] (%s، ص %d)\n%s" % (r, title_of(cat, vol), p, t[:3500])); budget -= min(len(t), 3500)
        if not ex:
            rep.append("- %s:%s لم تُوجد له نصوص شرح في المكتبة بعد؛ يُعاد في جولة قادمة" % seed); continue
        prompt = PROMPT.format(jami=JAMI, orgn=ORGN, riw=riw_txt(var, BK), ex="\n\n".join(ex))
        if DRY:
            print("%s:%s روايات=%d (%s) نصوص=%d %s حجم=%d" % (seed[0], seed[1], len(mem), " ".join(x[0] + ":" + x[1] for x in mem[:8]), len(refs), " ".join(refs[:6]), len(prompt)), flush=True); made += 1; continue
        out = T.gemini(prompt)
        if isinstance(out, dict) and "فوائد" in out: x = out.pop("فوائد"); out["fawaid"] = out.get("fawaid") or x  # خانة كتبها النموذج بالعربية فاختفت الفوائد عن الزائر (٢٩ ديسمبر)
        if out is None: rep.append("- تعذّر الوصول إلى النموذج (حصة أو عطل)؛ تتنحى الخدمة ويُستكمل غدًا"); break
        if not isinstance(out, dict) or not out.get("ijmali"):
            fail(seed, "تعذّر الشرح (رد غير صالح)"); continue
        ok = set(refs); mt = {"%s:%s" % x: m for x, m in var[:14]}; jm = jami_ok(out.pop("jami", None), mt)
        def clean(v):  # لا يبقى إلا العزو إلى نصوص أُرسلت فعلًا
            if isinstance(v, str): return tidy(re.sub(r"\[\[([^\]]+)\]\]", lambda m: m.group(0) if m.group(1) in ok else "", plain(origin(v, "%s:%s" % seed, mt))))
            if isinstance(v, list): return [y for y in (clean(next(iter(z.values())) if isinstance(z, dict) and len(z) == 1 else z) for z in v) if y]
            if isinstance(v, dict): return {k.strip(): clean(z) for k, z in v.items()}
            return v
        out = clean(out); why = faults(out)
        if why: fail(seed, "لم يُنشر شرحه: " + why); continue
        cid = "%s:%s" % seed
        if jm: out["jami"] = jm
        rec = {"id": cid, "mem": [[x[0], x[1]] for x in mem], "riw": [[x[0], x[1]] for x, _ in var[:14]], "s": out, "refs": refs, "at": time.strftime("%Y-%m-%d"), "rev": UPG_REV if jm or len(var) < 2 else UPG_REV - 1}  # بالقالب المستقر نفسه، فلا يُعاد إلا إذا تعذر مجموع رواياته أو جدّت له رواية
        SC.fix(rec, pick_refs(mem, BK)); TH.clean(rec)  # ضبط عزو كل فائدة إلى صفحتها، وما بقي مشكوكًا تراجعه جولة التوحيد
        fn = "%s-%d" % (b, BK[b]["pos"].get(n, 0) // 100)
        fp = os.path.join(OUT, "c", fn + ".json"); C = jl(fp, {}); C[cid] = rec; js(fp, C)
        for x in mem:
            MAP.setdefault(x[0], {})[x[1]] = [cid, fn]
            st["books"][x[0]] = st["books"].get(x[0], 0) + 1
        for bb in ({x[0] for x in mem} if cid not in held else set(MAP)): js(os.path.join(OUT, "map", bb + ".json"), MAP[bb])
        st["done"] = st.get("done", 0) + 1; st["at"] = time.strftime("%Y-%m-%d"); made += 1
        js(os.path.join(OUT, "_state.json"), st, 1)
        rep.append("- %s: %d رواية، %d نصًّا من الشروح" % (cid, len(mem), len(refs)))
        print(rep[-1], flush=True)
    review()
    if DRY: print("\n".join(rep)); return
    tot = {b: len(V["items"]) for b, V in BK.items()}
    st["cover"] = {b: "%d/%d" % (len(MAP.get(b, {})), tot[b]) for b in BK}; js(os.path.join(OUT, "_state.json"), st, 1)
    lp = os.path.join(ROOT, "tools", "sharh-report.md"); old = open(lp, encoding="utf-8").read().split("\n", 2)[-1] if os.path.exists(lp) else ""
    open(lp, "w", encoding="utf-8").write("# رحلة شرح السنة (tools/sharh-ai.py)\n\n## %s — شُرح %d عنقودًا؛ التغطية: %s\n%s\n\n%s" % (time.strftime("%Y-%m-%d"), made, json.dumps(st["cover"], ensure_ascii=False), "\n".join(rep), old[:200000]))
    open(os.path.join(ROOT, ".sharh-report.txt"), "w", encoding="utf-8").write("📜 <b>شرح السنة</b>: %d حديثًا برواياتها" % made if made else "")
    subprocess.run([sys.executable, os.path.join(ROOT, "tools", "sharh-toc.py")])  # فهرس القراءة للزائر
    print("شُرح", made)


PROMPT = """أنت شارح للحديث النبوي على منهج أهل السنة، تجمع شرحًا موجزًا لحديث برواياته من نصوص الشروح المعتمدة المرسلة إليك وحدها.

روايات الحديث في الكتب التسعة:
{riw}

نصوص الشروح من المكتبة (كل نص مسبوق بمرجعه [[...]]):
{ex}

المطلوب:
١) غريب الحديث: معاني المفردات الغريبة وحدها من ألفاظ هذا الحديث، كل كلمة مرة واحدة بمعنى موجز.
٢) الشرح الإجمالي، وهو أهم المطلوب: اكتبه لقارئ غير متخصص يريد أن يفهم الحديث، لا أن يُعاد عليه لفظه. من فقرتين إلى خمس، يفصل بينها سطر جديد:
   ابدأ في جملة أو جملتين بالموقف الذي قيل فيه الحديث، أو القاعدة التي يقررها، أو تعريف ما يتوقف عليه فهمه. ولا تبدأ بـ«يدور الحديث» ولا «في قوله».
   ثم امضِ معه على ترتيبه كله: كل عبارة تشرحها بلفظ الحديث نفسه بين «» داخل السياق، ثم «أي:» ثم المراد بها، ثم ما ينبني عليه من حكم أو أثر، وأجب عن السؤال الذي يخطر للقارئ: لماذا قيل هذا؟ ولماذا خُص هذا بالذكر؟
   والجملة التي لا تزيد القارئ على لفظ الحديث شيئًا لا تكتبها. لغة سهلة، بلا إعراب ولا إسناد ولا فروق روايات: موضعها الفوائد. والقصة تُسرد مترابطة ببيان دوافعها.
   واختر أشهر ما قيل دون تفاصيل الخلاف والاعتراضات. ويدخل فيه — إن وُجد في الشروح وحدها — بيان المبهم، والنسخ، والتخصيص والتقييد، والمجمل والمبيَّن؛
   ولا تذكر شيئًا من ذلك إن لم يرد في الشروح (فليس لكل حديث ناسخ أو مخصص).
   ولا تجزم بنسخ حديث إلا إذا نص الشراح على أنه قول أكثر العلماء أو إجماعهم، وبيّن الحكم المنسوخ بعينه وناسخه. وما كان احتمالًا أو قولًا لبعضهم فاذكره خلافًا بلا جزم.
٣) ما تزيده الروايات الأخرى من ألفاظ ومعانٍ، منسوبًا إلى كتابها، إن وُجد.
٤) الفوائد المستنبطة، من واحدة إلى خمس في القسم، والقليل المتقن خير من الكثير، مرتبةً بحسب الأهمية (الأعم الأشهر أولًا): عقدية، فقهية، تربوية وأدبية، علمية (أصول الفهم والاستنباط وآداب الطلب)، لغوية، بلاغية، حديثية (لطائف الإسناد، والعلل وأجوبتها، والرجال، وإشكالات الرواية، وقواعد أهل الحديث؛ ولا يُذكر انتقاد على الصحيحين إلا بجوابه). الفوائد البلاغية (المعاني والبيان والبديع: كالتقديم والتأخير والحصر والتشبيه والاستعارة والكناية والطباق) لا تذكر إلا ما نصّ عليه الشراح في النصوص المرسلة.
٥) {jami}
{orgn}
الجمع والانتقاء: خذ من كل الشروح المرسلة أجود ما قيل وأشهره، واعرضه في مكان واحد بلا تكرار؛ فإن اتفقت فائدتان معنًى فاذكرها مرة واحدة وأتبعها بمرجعيها معًا. ولا تكرر معنى بين الأقسام، ولا بينها وبين الشرح الإجمالي أو الغريب، ولو اختلف اللفظ.
ضوابط ملزمة:
- العزو بالصيغة [[المرجع]] كما أُرسل، لكل جملة في الشرح الإجمالي ولكل فائدة، وإلى الصفحة التي فيها المعنى نفسه. وما لا تجد له مرجعًا فلا تكتبه.
- لا تتكلم عن «النصوص المرسلة» ولا عن كفايتها. فإن لم يكن في النصوص شرح لهذا الحديث بعينه فأخرج {{}} وحدها.
- القول الذي حكاه الشارح ثم ضعّفه لا يُذكر على أنه الشرح، والخلاف لا يُحكى مسلَّمًا.
- في صفات الله تعالى: إثباتها على ما يليق به بلا تأويل ولا تشبيه. فإن أوّلها الشارح فلا تنقل تأويله تقريرًا. والعمل من الإيمان حقيقةً لا مجازًا.
- التبرك بذات النبي ﷺ وآثاره خاص به، فلا يُعمَّم على الصالحين؛ ولا تستنبط توسلًا لم يرد في الحديث.
أخرج JSON وحده:
{{"jami": [{{"k": "b|z|l", "r": "bukhari:1", "t": "القطعة بحروفها"}}],
 "gharib": [{{"w": "الكلمة", "m": "معناها [[مرجع]]"}}],
 "ijmali": "المعنى: فقرات مترابطة بينها \\n، بعزو كل جملة",
 "riwayat": "ما تزيده الروايات الأخرى، أو فارغ",
 "fawaid": {{"aqida": ["فائدة [[مرجع]]"], "fiqh": [], "adab": [], "ilm": [], "lugha": [], "balagha": [], "hadith": []}}}}
"""


UPG_REV = 4  # رقم نسخة القالب: ما شُرح بنسخة أقدم يُعزَّز (تُضاف فوائده ولا يُستبدل شرحه)
UPG = """أنت تعزز شرحًا موجودًا لحديث نبوي بما فاته من نصوص الشروح المعتمدة (ومنها شروح أُضيفت بعد كتابته كـ«التوضيح» لابن الملقن)، ولا تعيد ما كُتب.

روايات الحديث:
{riw}

الشرح القائم وفوائده المرقمة:
{cur}

نصوص الشروح من المكتبة (كل نص مسبوق بمرجعه [[...]]):
{ex}

المطلوب:
١) fawaid: خمس فوائد جديدة على الأكثر، لم يُذكر معناها في القائمة ولا في الشرح الإجمالي ولو بلفظ آخر، منتقاة من أجود ما في النصوص وحدها، بلا تكرار لمعنى قائم ولا فيما بينها، وكل فائدة معزوة [[المرجع]]، موجزة، مرتبة من الأهم: العقدية والفقهية والتربوية والعلمية واللغوية والبلاغية والحديثية مما نصّ عليه الشراح. لا تضف من عندك.
٢) gharib: مفردات غريبة من ألفاظ هذا الحديث لم تُشرح، بالعزو.
٣) orig: الفوائد القائمة المأخوذة من لفظ رواية غير الأولى: رقمها ورمز الرواية واللفظ بحروفه منها.
٤) drop: أرقام فوائد قائمة لا تتعلق بهذا الحديث أصلًا (دخلت من شرح حديث مجاور)، ولا تذكر إلا ما تقطع به.
٥) cites: كل فائدة قائمة عليها علامة «(راجع عزوها)»: رقمها i والمرجع r الذي ورد فيه معناها نفسه من النصوص المرسلة. فإن لم تجد معناها في شيء منها فاجعل r فارغًا "" ولا تتكلف لها مرجعًا.
٦) {jami}
{orgn}
- القول الذي حكاه الشارح ثم ضعّفه لا يُذكر على أنه الشرح. وصفات الله تعالى تُثبت على ما يليق به بلا تأويل ولا تشبيه، والعمل من الإيمان حقيقةً، والتبرك بذات النبي ﷺ وآثاره خاص به.
أخرج JSON وحده:
{{"fawaid": {{"aqida": [], "fiqh": [], "adab": [], "ilm": [], "lugha": [], "balagha": [], "hadith": []}}, "gharib": [{{"w": "", "m": ""}}],
 "orig": [{{"i": 1, "r": "muslim:1907", "l": "اللفظ"}}], "drop": [], "cites": [{{"i": 2, "r": "المرجع كما أُرسل"}}], "jami": [{{"k": "b|z|l", "r": "bukhari:1", "t": "القطعة بحروفها"}}]}}
"""


def sig(t): return set(shingles(words(re.sub(r"\[\[[^\]]*\]\]", "", t)), 3)) or {t}
def dup(t, seen):
    a = sig(t)
    return any(len(a & b) / max(1, min(len(a), len(b))) > .6 for b in seen)


def upgrade(limit, cat, rep, BK):
    """يعزز العناقيد المشروحة بنسخة أقدم: يضيف فوائد جديدة (لا يستبدل الشرح) بعد حذف المكرر، ثم يرفع rev."""
    n = 0
    # الجولة الأولى لما كُتب بقالب أقدم، والثانية لما نقص عن النمط الموحد (SC.need: مجموع الروايات، الفوائد، عزو كل فائدة)، مرتين على الأكثر (ق-٥٨)
    for late, fp in [(q, f) for q in (0, 1) for f in sorted(glob.glob(os.path.join(OUT, "c", "*.json")))]:
        if n >= limit or time.time() > T.DEADLINE[0]: break
        C = jl(fp, {}); changed = False
        for cid, rec in C.items():
            if n >= limit or time.time() > T.DEADLINE[0]: break
            if not rec.get("refs") or rec.get("hold") or rec.get("redo") or rec.get("ed"): continue  # ما عدّلته الإدارة بيدها لا تمسه الآلة
            if (rec.get("rev", 0) >= UPG_REV) != bool(late) or late and (rec.get("uni", 0) >= 2 or rec.get("upg") == time.strftime("%Y-%m-%d") or not SC.need(rec)): continue
            if len(T.EXH) >= max(1, len(T.KEYS) // 2): rep.append("- ضاقت الحصة؛ يتوقف التعزيز"); js(fp, C) if changed else None; return n
            ex, refs, budget = [], [], 60000
            mem = [tuple(x) for x in rec.get("mem") or [] if x[0] in BK]; used = {r.split("-v")[0].split(":")[0] for r in rec["refs"]}
            cand = pick_refs(mem, BK); fresh = [r for r in cand if r.split("-v")[0].split(":")[0] not in used]  # شروح لم يُستفد منها بعد تُقدَّم
            for r in fresh[:10] + [r for r in rec["refs"] if r not in fresh[:10]] + [r for r in cand if r not in rec["refs"] and r not in fresh[:10]]:
                vol, _, pg = r.rpartition(":")
                t = book_page(vol, int(pg)) if pg.isdigit() else ""
                if t and budget > 0 and r not in refs: refs.append(r); ex.append("[[%s]] (%s)\n%s" % (r, title_of(cat, vol), t[:4000])); budget -= min(len(t), 4000)
            seen_, var = set(), []
            for x in mem:
                m = clean_matn(BK[x[0]]["m"].get(x[1], "")); k = " ".join(words(m)[:30])
                if m and k not in seen_: seen_.add(k); var.append((x, whole(BK[x[0]], x[1])[:4000]))
            mt = {"%s:%s" % x: m for x, m in var[:14]}
            if not ex: rec["rev"] = UPG_REV; changed = True; continue
            s = rec.get("s") or {}; fw = s.get("fawaid") or {}
            _, bad = SC.fix(rec, pick_refs(mem, BK)); s = rec["s"]; fw = s.get("fawaid") or {}; bad = {v for _, _, v in bad} if not rec.get("chk") else set()
            flat = [(k, v) for k, vs in fw.items() for v in vs]
            cur = "الشرح الإجمالي: " + (s.get("ijmali") or "")[:2500] + "\n" + "\n".join("%d- [%s] %s%s" % (i + 1, k, v, " (راجع عزوها)" if v in bad else "") for i, (k, v) in enumerate(flat))
            out = T.gemini(UPG.format(riw=riw_txt(var, BK), jami=JAMI, orgn=ORGN, cur=cur, ex="\n\n".join(ex)))
            if out is None: rep.append("- تعذّر النموذج أثناء التعزيز"); js(fp, C) if changed else None; return n
            if not isinstance(out, dict) or not isinstance(out.get("fawaid"), dict): continue
            ok = set(rec["refs"]) | set(refs); add = 0
            cite = lambda v: tidy(re.sub(r"\[\[([^\]]+)\]\]", lambda m: m.group(0) if m.group(1) in ok else "", plain(origin(v, cid, mt))))
            num = lambda i: i - 1 if isinstance(i, int) and 0 < i <= len(flat) else None
            out = {k: v for k, v in out.items() if k not in ("orig", "drop", "gharib", "jami", "cites") or isinstance(v, list)}  # رد بغير الشكل المطلوب لا يُعطل الجولة
            for o in out.get("orig") or []:  # مأخذ الفوائد القائمة من الروايات الأخرى
                i = num(o.get("i")) if isinstance(o, dict) else None
                if i is None or "‹" in flat[i][1]: continue
                k, v = flat[i]; mark = origin("‹%s|%s›" % (o.get("r"), o.get("l")), cid, mt)
                if mark: fw[k][fw[k].index(v)] = flat[i][1] + mark; flat[i] = (k, v + mark); v in bad and bad.add(v + mark)
            nosrc = []  # فائدة لم يُعثر على معناها في مواضع الشرح: تُرفع من العرض وتُحفظ في dropped
            for o in out.get("cites") or []:
                i = num(o.get("i")) if isinstance(o, dict) else None
                if i is None or flat[i][1] not in bad: continue
                k, v = flat[i]; r = re.sub(r"[\[\]\s]", "", str(o.get("r") or ""))
                if r in ok:
                    org = ORG.search(v); base = tidy(re.sub(r"\s*\[\[[^\]]*\]\]", "", ORG.sub("", v))).rstrip(". "); w = base + " [[%s]]." % r + (org.group(0) if org else "")
                    if v in fw[k]: fw[k][fw[k].index(v)] = w; flat[i] = (k, w)
                elif not r: nosrc.append(i)
            if out.get("cites"): rec["chk"] = 1
            drop = [num(i) for i in out.get("drop") or []]; drop = [i for i in drop if i is not None]
            if len(drop) <= max(2, len(flat) // 5):  # ما زاد على ذلك فالحكم نفسه مشكوك فيه
                nosrc += drop
            if len(set(nosrc)) <= max(3, len(flat) // 3):
                for i in sorted(set(nosrc)): k, v = flat[i]; v not in fw[k] or fw[k].remove(v); rec.setdefault("dropped", []).append([k, v])  # محفوظ لا يُحذف
            seen = [sig(v) for vs in fw.values() for v in vs]
            for k, vs in out["fawaid"].items():
                if k not in ("aqida", "fiqh", "adab", "ilm", "lugha", "balagha", "hadith") or not isinstance(vs, list): continue
                for v in vs:
                    if not isinstance(v, str) or add >= 6: continue
                    v = re.sub(r"\[\[([^\]]+)\]\]", lambda m: m.group(0) if m.group(1) in ok else "", v); v = cite(v)
                    if len(v) < 12 or not re.search(r"\[\[", v) or dup(v, seen) or any(TH.twin(v, w) for ws in fw.values() for w in ws): continue
                    fw.setdefault(k, []).append(v); seen.append(sig(v)); add += 1
            have = {" ".join(words(str(g.get("w") or ""))) for g in s.get("gharib") or [] if isinstance(g, dict)}
            for g in out.get("gharib") or []:
                if isinstance(g, dict) and g.get("w") and "[[" in cite(str(g.get("m") or "")) and " ".join(words(str(g["w"]))) not in have: s.setdefault("gharib", []).append({"w": g["w"], "m": cite(g["m"])})
            jm = jami_ok(out.get("jami"), mt)
            if jm: s["jami"] = jm
            txt = json.dumps(s, ensure_ascii=False); rec["refs"] = rec["refs"] + [r for r in refs if r not in rec["refs"] and "[[%s]]" % r in txt]
            s["fawaid"] = fw; rec["s"] = s; TH.clean(rec); rec["rev"] = UPG_REV; rec["uni"] = rec.get("uni", 0) + late; rec["upg"] = time.strftime("%Y-%m-%d"); changed = True; n += 1
            rep.append("- تعزيز %s: +%d فائدة%s%s" % (cid, add, "، ومجموع رواياته" if s.get("jami") else "", "، ورُفعت %d لا تخصه" % len(rec["dropped"]) if rec.get("dropped") else "")); print(rep[-1], flush=True)
            js(fp, C)  # يُحفظ كل تعزيز فور إنجازه، فلا يضيع بعطل ما بعده
        if changed: js(fp, C)
    return n


if __name__ == "__main__":
    main()
