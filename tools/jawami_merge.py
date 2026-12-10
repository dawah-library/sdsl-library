#!/usr/bin/env python3
"""دمج شروح العلماء في شرح موحد لكل حديث من «جوامع الكلم» (طلب المستخدم ٢٨ نوفمبر ٢٠٢٦).
المدخل: data/hadith/jawami-sharh.json (نقول حرفية مقتطعة بمرساتين من كتب المكتبة، مع الكتاب والجزء والصفحة) وjawami-u.json (نص الحديث).
العمل: لكل حديث يُرسل للنموذج نصه والنقول المرقمة، فيكتب أقسام القالب الستة فقرات موحدة بسبك متقن، تُعزى كل فقرة إلى أرقام النقول.
التحقق الآلي (لا يُقبل ناتج يفشل فيه شيء): وجود أرقام العزو، وأن كل عبارة بين «» موجودة حرفيًا في النقول المعزوة لفقرتها،
وألا تنسخ الفقرة تسلسلًا طويلًا من نص منقول، وألا يتكرر تسلسل طويل بين الفقرات، وأن تكون الأقسام الستة كلها موجودة.
الفقرة بلا عزو (r فارغ) تُعرض فقرةً عادية بلا أي وسم. المخرج: data/hadith/jawami-merge.json.
المفاتيح: دور jawami في tools/gkeys.py (JAWAMI_KEYS). المتغيرات: JM_ONLY («1,3,5»)، JM_FORCE=1 لإعادة ما سبق.
"""
import json, os, re, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import tashjir as T  # noqa: E402
import gkeys  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); H = os.path.join(ROOT, "data", "hadith")
OUT = os.path.join(H, "jawami-merge.json")
SEC = [("gh", "شرح غريب الكلمات"), ("ij", "الشرح الإجمالي"), ("tf", "الشرح التفصيلي"), ("fw", "هدايات وفوائد")]
OLD = ["ij", "fw", "ej", "sr", "dn", "bq"]  # مفاتيح طبقة الشواهد القديمة في jawami-sharh.json
if "--offline" not in sys.argv:
    _n = int(os.environ.get("JM_KEYS_N", "1") or 1)  # مفتاح واحد معتمد فقط: حصة Gemini لكل مشروع لا لكل مفتاح، فلا نوزّع للالتفاف على 429
    T.KEYS[:] = gkeys.keys("jawami")[:_n]; T.MODELS[:] = [m for m in (os.environ.get('JM_MODELS') or T.MODEL + ',gemini-3.5-flash').split(',') if m.strip()];  T.POOL = gkeys.Pool(T.KEYS); T.EXH.clear()
    T.DEADLINE[0] = time.time() + 60 * float(os.environ.get("JM_MINUTES", "100"))


def nz(s):
    s = re.sub(r"[\u064b-\u0652\u0670\u0640]", "", s).translate(str.maketrans("إأآٱىة", "اااايه"))
    return re.sub(r"[^\w]|_", "", s)


def words(s): return re.sub(r"[\u064b-\u0652\u0670\u0640]", "", s).translate(str.maketrans("إأآٱى", "ااااي")).split()


def longest_run(a, b):
    """أطول تسلسل كلمات مشترك متتالٍ (للكشف عن النسخ)."""
    wa, wb = [re.sub(r"[^\w]", "", x) for x in words(a)], [re.sub(r"[^\w]", "", x) for x in words(b)]
    best = 0; pos = {}
    for j, w in enumerate(wb): pos.setdefault(w, []).append(j)
    for i, w in enumerate(wa):
        for j in pos.get(w, []):
            k = 0
            while i + k < len(wa) and j + k < len(wb) and wa[i + k] == wb[j + k]: k += 1
            best = max(best, k)
    return best


def validate(R, P):
    """R: ناتج النموذج، P: قائمة النقول (نصوص). يعيد قائمة الأخطاء."""
    err = []
    if not isinstance(R, dict): return ["الناتج ليس كائنًا"]
    allp = []
    for k, _ in SEC:
        L = R.get(k)
        if not isinstance(L, list) or not L: err.append("قسم ناقص: " + k); continue
        for i, z in enumerate(L):
            if not isinstance(z, dict) or not isinstance(z.get("t"), str) or len(z["t"]) < (8 if k == "gh" else 40): err.append("فقرة قصيرة أو مشوهة في " + k); continue
            if k == "gh" and not (isinstance(z.get("w"), str) and 1 < len(z["w"]) < 40): err.append("كلمة ناقصة في شرح غريب الكلمات"); continue
            r = z.get("r") or []
            if not all(isinstance(x, int) and 1 <= x <= len(P) for x in r): err.append("رقم عزو غير موجود في %s" % k); continue
            src = " ".join(nz(P[x - 1]) for x in r)
            for q in re.findall(r"«([^»]{3,})»", z["t"]):
                if nz(q) not in src: err.append("عبارة بين «» ليست في النقول المعزوة (%s): %s" % (k, q[:40]))
            for x in r:
                if longest_run(z["t"], P[x - 1]) > 14: err.append("نسخ تسلسل طويل من النص المنقول رقم %d في %s" % (x, k))
            if k == "gh": continue
            for pk, pt in allp:
                if longest_run(z["t"], pt) > 9: err.append("تكرار تسلسل طويل بين فقرتين (%s و%s)" % (pk, k))
            allp.append((k, z["t"]))
    return err


PROMPT = """أنت محرر علمي شرعي. اكتب شرح حديث من «جوامع الكلم» بأسلوب علمي رصين بسيط كما تُكتب شروح السنة المحققة: جمل قصيرة واضحة (لا تتجاوز الجملة ثلاثين كلمة)، بلا زخرفة ولا سجع ولا مبالغة ولا أوصاف إنشائية مثل «جليل» و«عظيم» و«بديع» و«معجز»، يدمج فيه كلام الشراح دمجًا حقيقيًا في نسيج واحد، بلا اقتباسات متتابعة، وبلا عناوين فرعية ولا قوائم ولا عبارات إنشائية ولا تكرار.
الحديث: {title}
نصه: {matn}

النقول المرقمة من كتب المكتبة (هي مادتك الوحيدة للأفكار المنقولة؛ كل نقل مقتطع حرفيًا ومعزو إلى كتابه وجزئه وصفحته):
{passages}

ملاحظات صياغة مبدئية (كلام غير منقول، تُدمج في صلب الشرح بعد إعادة صياغتها إن صلحت، ولا تُوسم بوسم):
{sabk}

المطلوب أربعة أقسام فقط بمفاتيحها:
gh شرح غريب الكلمات: عناصر قصيرة، لكل عنصر الكلمة الغريبة أو المفتاحية في الحديث في الحقل w ومعناها في الحقل t (جملة أو جملتان) و r.
ij الشرح الإجمالي: فقرة إلى فقرتين تبيّنان مقصود الحديث ومحور معناه وموضعه من الدين.
tf الشرح التفصيلي: من ثلاث فقرات إلى خمس، تجمع كلام الشراح في بيان ما اشتمل عليه الحديث من معانٍ وأحكام وفوائد، وتمضي مع ألفاظ الحديث جملةً جملة، وتدمج أقوالهم دمجًا منهجيًا: تبدأ بالمعنى المتفق عليه، ثم تُبرز ما انفرد به كل شارح أو زاده على غيره، ثم تُبيّن موضع الاتفاق والاختلاف إن وُجد، في سياق واحد متصل لا تعداد فيه. دون عناوين فرعية.
fw هدايات وفوائد: فقرة إلى ثلاث فقرات: فوائد وهدايات علمية وعملية متصلة بالحديث، وتُبرز فيها بوضوح الوجوه التي من أجلها عُدّ الحديث من جوامع الكلم (قلة اللفظ مع سعة المعنى، وشمول الحديث للأصول والفروع، وما دلت عليه النقول من ذلك) دون لفظ «إعجاز» أو «دلائل النبوة»، ودون وصف إنشائي.
القواعد الصارمة:
١) كل فقرة من ثلاث إلى ست جمل بأسلوب واحد متصل، تُدمج فيه أقوال الشراح معًا، فلا تعدّد «قال فلان... وقال فلان...» تعدادًا آليًا؛ ولا تبدأ فقرتين بالصيغة نفسها.
٢) كل فكرة منقولة تُعزى بأرقام النقول في الحقل r؛ لا تنسب لأحد ما ليس في النقول؛ لا تضف حكمًا أو معلومة من خارج النقول.
٣) إن أردت اقتباس لفظ فاجعله بين «» ونسخه حرفيًا من النقل المعزو؛ ولا تنسخ جملًا طويلة.
٤) إن لم يخص نقلٌ هذا الحديث فعلًا فلا تستعمله، وأضف رقمه في flags، وتأكد أن النقل في سياق هذا الحديث لا غيره.
٥) الفقرة التي لا تستند إلى نقل اجعل r فيها فارغًا، ولا تنسب إلى عالم ما لم يقله.
٦) لا تذكر في الفقرة ناقلًا أو قائلًا لم يُسمَّ في النقل (مثل «بعض السلف») ما لم يكن اسمه في النقول؛ ودقّق لغتك فلا ألفاظ مشوهة أو ركيكة.
٧) لا تذكر في أي قسم مثالًا أو مسألة أو حكمًا أو أمرًا واقعيًا (كالقتل والسب والطلاق والقضاء) ما لم يكن مذكورًا نصًّا في النقول المعزوة؛ والفائدة التي لا سند لها في النقول تُترك. ولا تستعمل كلمة «الموحد» ولا «الموحّد» ولا «مدموج» في النص.
٦ م) اذكر العالم باسمه في صلب الجملة حين تنقل رأيه، دون ذكر رقم الصفحة (يظهر العزو في الحواشي).
الناتج JSON فقط: {{"gh":[{{"w":"...","t":"...","r":[1]}}],"ij":[{{"t":"...","r":[1,2]}}],"tf":[...],"fw":[...],"flags":[]}}"""


def build_sources(SP):
    P = []; seen = {}
    for k in OLD:
        for z in SP.get(k, []):
            if z["k"] != "naql": continue
            key = (z["id"], z["pg"], z["t"][:40])
            if key not in seen: seen[key] = len(P) + 1; P.append(z)
    return P


def one(n, SP, item):
    P = build_sources(SP)
    ps = "\n".join("[%d] %s، %s، %s: %s" % (i + 1, z["w"], z["bk"], z["loc"], z["t"]) for i, z in enumerate(P))
    sb = "\n".join("- " + z["t"].replace("سبك: ", "") for k in OLD for z in SP.get(k, []) if z["k"] == "sabk")
    base = PROMPT.format(title=item["title"], matn=item["matn"], passages=ps, sabk=sb or "-")
    errs = []
    for att in range(3):
        pr = base + ("\n\nأخطاء الإجابة السابقة فأصلحها: " + "؛ ".join(errs[:8]) if errs else "")
        R = T.gemini(pr)
        if R is None: return None, ["لا رد من النموذج"]
        errs = validate(R, [z["t"] for z in P])
        if not errs:
            out = {k: [dict({"t": z["t"].strip(), "r": z.get("r") or []}, **({"w": z["w"].strip()} if k == "gh" else {})) for z in R[k]] for k, _ in SEC}
            return {"sec": out, "src": [{k2: z[k2] for k2 in ("w", "bk", "id", "pg", "loc", "t")} for z in P], "flags": R.get("flags") or []}, []
        print("  n=%s محاولة %d فشلت: %s" % (n, att + 1, errs[:3]), flush=True)
    return None, errs


def main():
    SP = json.load(open(os.path.join(H, "jawami-sharh.json"), encoding="utf-8"))
    D = {str(x["n"]): x for x in json.load(open(os.path.join(H, "jawami-u.json"), encoding="utf-8"))["items"]}
    try: M = json.load(open(OUT, encoding="utf-8"))
    except Exception: M = {}
    _o = os.environ.get("JM_ONLY", "")
    if not _o and os.environ.get("JM_REQ") and os.path.exists(os.environ["JM_REQ"]):
        _o = open(os.environ["JM_REQ"], encoding="utf-8").read().strip()
    only = [x.strip() for x in _o.split(",") if x.strip()]
    todo = [n for n in (only or sorted(SP, key=int)) if n in SP and n in D and (os.environ.get("JM_FORCE") == "1" or only or n not in M)]
    print("المطلوب:", todo, "المفاتيح:", len(T.KEYS), flush=True)
    done = 0; rep = []
    for n in todo:
        if time.time() > T.DEADLINE[0] or (T.KEYS and len(T.EXH) >= len(T.KEYS)): rep.append("توقف لضيق الوقت أو الحصة"); break
        res, errs = one(n, SP[n], D[n])
        if res: M[n] = res; done += 1; json.dump(M, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1); rep.append("%s: تم" % n)
        else: rep.append("%s: رُفض (%s)" % (n, "؛".join(errs[:2])))
    print("\n".join(rep)); print("USAGE_KEYS", T.POOL.report())


if __name__ == "__main__": main()
