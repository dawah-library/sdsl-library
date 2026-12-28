#!/usr/bin/env python3
"""«قصتي أختار» للطلائع (المرحلة د من «حلقتي»، docs/tala-halaqa.md): قصة قصيرة لكل قيمة من قيم «حقيبة الخير»
ولكل مرحلة عمرية، في ثلاثة مشاهد أو أربعة؛ في كل مشهد يختار الطفل تصرف البطل فيرى العاقبة، والخيار غير الموفق
يُريه أثره ثم يعيد المحاولة. والختام آية القيمة وحديثها من data/tala-qiyam.json نفسها (لا يكتب النموذج آية ولا حديثًا).

تُصاغ بحصة الطلائع القائمة (TJ_KEY_ROLE=tala) ثم تمر بمراجعة آلية مستقلة (نداء ثانٍ) على منهج الدعوة السلفية
وملاءمة السن والضوابط الشرعية؛ فما قبله المراجع نُشر مباشرة (rev=1)، وما رُدّ حُفظ مع سببه (rev=-1) ويُعاد صوغه مرة
واحدة في تشغيل لاحق. ويعدّل المدير أو يحجب من data/tala-paths.json (hide=1).
TP_MAX أقصى عدد قصص في التشغيل (٨)، TP_ONLY قيم بعينها (rahma,sidq)، TP_DRY=1 يطبع المطلوب فقط.
"""
import json, os, re, sys, time, datetime, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault("TJ_KEY_ROLE", "tala")  # حصة الطلائع القائمة، بلا زيادة
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "tala-paths.json")
QY = os.path.join(ROOT, "data", "tala-qiyam.json")
AGE = {"t1": "٦–٨ سنوات: جمل قصيرة جدًّا وكلمات سهلة، والبيت والأسرة والمسجد والحديقة",
       "t2": "٩–١٢ سنة: جمل قصيرة، والمدرسة والأصدقاء والجيران",
       "t3": "١٢–١٥ سنة: مواقف المدرسة والهاتف والأصدقاء وضغط الزملاء، بلا اختلاط",
       "t4": "١٥–٢٠ سنة: مواقف الجامعة والعمل والإنترنت وبر الوالدين، بلا اختلاط ولا علاقات محرمة"}
BAD = re.compile(r"﴿|قال (?:الله )?تعالى|قال الله|قال (?:النبي|رسول)|رواه|ﷺ|صلى الله عليه وسلم|موسيق|أغني|غناء|معازف|عيد ميلاد|حبيب(?:ي|تي)")
PROMPT = """أنت كاتب قصص تربوية للأطفال في ركن «الطلائع» بمكتبة الدعوة السلفية بمصر، على منهج أهل السنة والجماعة.
اكتب قصة تفاعلية قصيرة «أختار فيها» عن قيمة «{n}» لمرحلة {age}.
- البطل هو القارئ نفسه، ويحكي بضمير المتكلم «أنا» (خرجتُ، رأيتُ، قلتُ) حتى يصلح النص للولد والبنت معًا؛ فلا تصف البطل
  بصفة أو حال تختلف بين المذكر والمؤنث (متعبًا/متعبة، سعيدًا/سعيدة)، ولا تستعمل الأقواس {{ }} أبدًا. والخيارات بضمير المتكلم أيضًا.
- ثلاثة مشاهد متصلة في يوم واحد (أو أربعة للمراحل الكبيرة). في كل مشهد ٢–٣ جمل ثم ثلاثة خيارات، واحد منها فقط هو التصرف الموفق.
- لكل خيار عاقبة واقعية لطيفة في جملة أو جملتين؛ وعاقبة الخيار غير الموفق تُظهر أثره بلا تخويف ولا سخرية.
- لا تكتب آية ولا حديثًا ولا «قال الله» ولا «قال النبي» ولا تنسب قولًا لعالم، ولا تقتبس ألفاظ الآية أو الحديث ولا تعيد صياغتها:
  ستُعرض آية القيمة وحديثها من مصدرهما بعد القصة. ولا تذكر من أسماء الله إلا «الله» و«ربي».
- عاقبة كل خيار نتيجةُ ذلك الخيار نفسه لا غيره، والفصحى سليمة الإملاء والنحو، والجمل قصيرة واضحة.
- لا موسيقى ولا أغاني ولا أعياد ميلاد ولا اختلاط ولا ما يخالف الشرع، ولا أسماء أشخاص حقيقيين معاصرين.
- آية القيمة للاستئناس (لا تنقلها): {q}. والحديث: {h}.
أعد JSON وحده بهذا الشكل:
{{"t":"عنوان قصير","s":[{{"x":"نص المشهد","o":[{{"t":"الخيار","ok":true,"r":"العاقبة"}},{{"t":"...","ok":false,"r":"..."}},{{"t":"...","ok":false,"r":"..."}}]}}],"end":"خاتمة في جملتين","fa":"الفائدة في جملة"}}"""
REVIEW = """أنت مراجع شرعي وتربوي لركن الأطفال في مكتبة الدعوة السلفية بمصر. راجع هذه القصة التفاعلية لمرحلة {age} عن قيمة «{n}».
كن صارمًا: هذه القصة تُنشر للأطفال مباشرة بلا مراجعة بشرية. ارفضها إذا وجدت ولو واحدًا مما يلي:
١. خطأ إملائي أو نحوي أو كلمة محرفة، وخاصة في أسماء الله تعالى (أي اسم غير «الله» و«ربي» يُرفض إن كان محرفًا).
٢. عاقبة لا تتبع خيارها (مثل خيار غير موفق عاقبته وصف تصرف آخر)، أو خيار موفق غير صحيح شرعًا، أو خياران صحيحان في مشهد.
٣. نص منسوب إلى الوحي أو إلى عالم، أو اقتباس ألفاظ الآية أو الحديث أو إعادة صياغتهما: الآية «{q}»، والحديث «{h}».
٤. خطأ عقدي أو فقهي على منهج أهل السنة، أو ما يخالف الضوابط (موسيقى، اختلاط، تشبه، احتفالات بدعية)، أو تخويف أو سخرية.
٥. وصف للبطل يختلف بين المذكر والمؤنث (البطل يتكلم بضمير «أنا» ويصلح للولد والبنت)، أو أقواس {{ }}.
٦. ما لا يناسب السن، أو جمل ركيكة أو غامضة.
القصة: {j}
أعد JSON وحده: {{"ok":true}} أو {{"ok":false,"why":"أول خلل وجدته في جملة"}}
"""


def jl(p, d):
    try:
        return json.load(open(p, encoding="utf-8"))
    except Exception:
        return d


def valid(r, k):
    """البنية والضوابط: ٣–٤ مشاهد، ٢–٣ خيارات لكل مشهد، موفق واحد، ونصوص معقولة بلا نصوص منسوبة."""
    if not isinstance(r, dict) or not isinstance(r.get("s"), list) or not (3 <= len(r["s"]) <= 4):
        return "مشاهد"
    txt = [r.get("t", ""), r.get("end", ""), r.get("fa", "")]
    for sc in r["s"]:
        o = sc.get("o") if isinstance(sc, dict) else None
        if not isinstance(o, list) or not (2 <= len(o) <= 3) or sum(1 for x in o if isinstance(x, dict) and x.get("ok") is True) != 1:
            return "خيارات"
        if not (10 <= len(sc.get("x", "")) <= 420):
            return "طول المشهد"
        txt.append(sc["x"])
        for x in o:
            if not (2 <= len(x.get("t", "")) <= 120 and 4 <= len(x.get("r", "")) <= 300):
                return "طول الخيار"
            txt += [x["t"], x["r"]]
    if not (3 <= len(r.get("t", "")) <= 60) or not r.get("end"):
        return "العنوان أو الخاتمة"
    j = " ".join(txt)
    if BAD.search(j):
        return "نص ممنوع: " + BAD.search(j).group(0)
    if "{" in j or "}" in j:
        return "أقواس الصيغتين"
    if SRC and grams(j) & SRC:
        return "اقتباس من الآية أو الحديث: " + " ".join(sorted(grams(j) & SRC)[0])
    return ""


SRC = set()
AR = re.compile(r"[\u064B-\u0652\u0670ـ]")
def grams(s, n=3):
    w = [AR.sub("", x).replace("أ", "ا").replace("إ", "ا").replace("آ", "ا").replace("ة", "ه").replace("ى", "ي") for x in re.findall(r"[\u0600-\u06FF]+", s)]
    return {tuple(w[i:i + n]) for i in range(len(w) - n + 1)}


def clean(r):
    c = lambda s: re.sub(r"\s+", " ", str(s or "")).strip()
    return {"t": c(r["t"]), "s": [{"x": c(sc["x"]), "o": [{"t": c(x["t"]), "ok": x.get("ok") is True, "r": c(x["r"])} for x in sc["o"]]} for sc in r["s"]],
            "end": c(r["end"]), "fa": c(r.get("fa", ""))}


def commit(msg):
    if os.environ.get("TP_COMMIT") == "1":
        subprocess.run(["bash", "tools/git-save.sh", msg, "data/tala-paths.json"], cwd=ROOT)


def todo_list(out, Q):
    have = {x["id"]: x for x in out["items"]}
    only = [x for x in os.environ.get("TP_ONLY", "").split(",") if x]
    L = []
    for v in Q.get("values", []):
        if only and v["id"] not in only:
            continue
        for k in ("t1", "t2", "t3", "t4"):
            x = have.get(k + "-" + v["id"])
            if not x or (x.get("rev") == -1 and x.get("tries", 0) < 3):
                L.append((k, v))
    return L


def main():
    Q, out = jl(QY, {}), jl(OUT, {"note": "قصص «أختار» للطلائع (tools/tala-paths.py). rev=1 منشورة، rev=-1 ردّها المراجع الآلي، hide=1 يحجبها المدير.", "items": []})
    L = todo_list(out, Q)
    print("المطلوب:", len(L), flush=True)
    if os.environ.get("TP_DRY") or not L:
        return
    import tashjir as T
    T.DEADLINE[0] = time.time() + 60 * float(os.environ.get("TP_MINUTES", "40"))
    n = 0
    for k, v in L[: int(os.environ.get("TP_MAX", "8"))]:
        if time.time() > T.DEADLINE[0] or (T.KEYS and len(T.EXH) >= len(T.KEYS)):
            break
        sid, old = k + "-" + v["id"], next((x for x in out["items"] if x["id"] == k + "-" + v["id"]), {})
        print("قصة:", sid, flush=True)
        SRC.clear(); SRC.update(grams(v.get("q", {}).get("t", "")) | grams(v.get("h", {}).get("t", "")))
        r = T.gemini(PROMPT.format(n=v["n"], age=AGE[k], q=v.get("q", {}).get("t", ""), h=v.get("h", {}).get("t", "")))
        if isinstance(r, list) and r:
            r = r[0]
        why = valid(r, k)
        if why:
            print("  رد غير صالح:", why, flush=True); continue
        it = clean(r)
        rv = T.gemini(REVIEW.format(age=AGE[k], n=v["n"], q=v.get("q", {}).get("t", ""), h=v.get("h", {}).get("t", ""), j=json.dumps(it, ensure_ascii=False)))
        if isinstance(rv, list) and rv:
            rv = rv[0]
        if not isinstance(rv, dict) or "ok" not in rv:
            print("  لا رد من المراجع؛ يُعاد لاحقًا", flush=True); continue
        it.update({"id": sid, "k": k, "v": v["id"], "rev": 1 if rv.get("ok") is True else -1, "why": "" if rv.get("ok") is True else str(rv.get("why", ""))[:200],
                   "tries": old.get("tries", 0) + 1, "at": str(datetime.date.today()), "eng": getattr(T, "LAST_ENG", [None])[0] or ""})
        out["items"] = [x for x in out["items"] if x["id"] != sid] + [it]
        json.dump(out, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        n += 1
        print("  ✓ نُشرت" if it["rev"] == 1 else "  ✗ ردّها المراجع: " + it["why"], flush=True)
    print("صيغت %d؛ المنشور %d من %d" % (n, sum(1 for x in out["items"] if x.get("rev") == 1), 4 * len(Q.get("values", []))), flush=True)
    commit("الطلائع: قصص «أختار» (%d)" % n)


if __name__ == "__main__":
    main()
