#!/usr/bin/env python3
"""إثراء أسئلة دروس «البداية» آليًّا (طلب المدير ٣٠ ديسمبر ٢٠٢٦: «تابع إكمال الأمر وإثراءه آليًّا»).

يكمل أسئلة التقييم (صح/خطأ واختيار من متعدد) في كل درس إلى QS_TARGET (٦)، فيقوى تقييم الدرس ويتسع بنك الاختبار النهائي للمقرر.
- الأسئلة من نص الدرس نفسه (المدخل والشرح والفوائد والنصوص) لا من غيره، والمحرك المجاني أولًا (AIGW_PRIMARY في bidaya.yml).
- الفحص الآلي قبل الحفظ: البنية، وأربعة خيارات للاختيار من متعدد ورقم جواب صحيح، ولا تكرار لسؤال قائم،
  وأن تكون كلمات الجواب الصحيح موجودة في نص الدرس (لا جواب من خارجه)، وأن يكون للسؤال تعليل (w) من الدرس.
- كل سؤال مضاف يحمل ax=1 وeng (مصدره)، فيعرفه المدقق tools/gemini-review.py والإدارة، ولا يُمس سؤال قائم.
المراجعة (--review، في gemini-review.yml بمفاتيح Gemini): ما كتبه المحرك المجاني (eng يبدأ بـ aigw) يُعرض على Gemini مع نص الدرس،
  فيُحذف السؤال الخاطئ أو الملتبس، ويُصحح الجواب أو التعليل، ويُختم الباقي rv=1.
الاستعمال: python3 tools/bidaya-qs.py [--max 15] [--only ID] [--dry] | --review [--max 20]"""
import glob, json, os, re, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "data", "bidaya", "l")
TARGET = int(os.environ.get("QS_TARGET", "6"))
DIAC = re.compile(r"[ً-ْٰـ]")
def norm(s): return re.sub(r"\s+", " ", re.sub(r"[^ء-ي0-9 ]", " ", DIAC.sub("", str(s or "")).replace("أ", "ا").replace("إ", "ا").replace("آ", "ا").replace("ة", "ه").replace("ى", "ي"))).strip()
STOP = set(norm("من في على الى عن ان او و ثم لا ما هو هي هذا هذه ذلك التي الذي كل بعض مع به له لها كان يكون قد لم لن").split())
def words(s): return [w for w in norm(s).split() if len(w) > 2 and w not in STOP]
def closed(L): return [q for q in L.get("qs", []) if q.get("k") in ("tf", "mcq")]
def body(L):
    return "\n".join([L.get("intro", "")] + ["%s: %s" % (x.get("h", ""), x.get("p", "")) for x in L.get("sharh", [])] + list(L.get("fawaid", [])) + [n.get("t", "") for n in L.get("nusus", [])] + list(L.get("fard", [])))

PROMPT = """أنت معلم في منهج «البداية» لشباب ١٥–٢٠ سنة. اكتب {n} أسئلة تقييم جديدة لدرس «{t}» من نص الدرس الآتي وحده.
الشروط:
- نصفها تقريبًا «صح أو خطأ» والباقي «اختيار من متعدد» بأربعة خيارات، خيار واحد صحيح والبقية خطأ واضح لمن فهم الدرس.
- تقيس فهم المعنى لا حفظ الألفاظ، ولا تكرر هذه الأسئلة القائمة: {old}
- الجواب الصحيح مأخوذ من نص الدرس، ولا تأتِ بمعلومة ليست فيه. ولا تذكر آية أو حديثًا بلفظ ليس في النص.
- لكل سؤال تعليل قصير (w) من الدرس يبين وجه الصواب.
- عربية فصيحة سهلة، بلا أقواس معقوفة ولا ترقيم.
أخرج JSON فقط: {{"qs":[{{"k":"tf","q":"...","a":true,"w":"..."}},{{"k":"mcq","q":"...","o":["...","...","...","..."],"a":0,"w":"..."}}]}}

نص الدرس:
{src}"""

def valid(q, L, seen):
    if not isinstance(q, dict) or q.get("k") not in ("tf", "mcq"): return "نوع"
    qt, w = str(q.get("q") or "").strip(), str(q.get("w") or "").strip()
    if len(qt) < 12 or len(qt) > 260 or not w: return "نص"
    if re.search(r"[{}\[\]]", qt + w): return "أقواس"
    if norm(qt) in seen: return "مكرر"
    src = set(words(body(L)))
    if q["k"] == "tf":
        if not isinstance(q.get("a"), bool): return "جواب"
        key = qt
    else:
        o = q.get("o")
        if not (isinstance(o, list) and len(o) == 4 and all(isinstance(x, str) and x.strip() for x in o)) or len({norm(x) for x in o}) < 4: return "خيارات"
        if not isinstance(q.get("a"), int) or not 0 <= q["a"] < 4: return "جواب"
        key = o[q["a"]]
    kw = words(key)
    if kw and sum(w_ in src for w_ in kw) / len(kw) < .5: return "من خارج الدرس"
    return None

RPROMPT = """أنت مراجع علمي لأسئلة تقييم درس «{t}» في منهج للشباب. راجع كل سؤال على نص الدرس الآتي:
هل هو صحيح علميًّا، وجوابه هو المذكور، ولا لبس فيه، ومأخوذ من الدرس، وصياغته عربية سليمة واضحة؟
- ارفض الخاطئ والملتبس وما لا يصلح، وارفض الخيار الهزلي أو الواضح البطلان لكل قارئ.
- وإن كانت صياغة السؤال ضعيفة والمعنى صحيحًا فأعد صياغته في q.
أخرج JSON فقط: {{"bad":[أرقام الأسئلة المرفوضة],"fix":[{{"i":رقم,"q":"صياغة مصححة إن لزم","a":الجواب الصحيح,"w":"تعليل مصحح"}}]}} — والمقبول كما هو لا يُذكر.

الأسئلة:
{qs}

نص الدرس:
{src}"""

def review(a):
    mx = int(a[a.index("--max") + 1]) if "--max" in a else 20; done = 0
    os.environ.setdefault("TJ_KEY_ROLE", "tala"); T = None
    for f in sorted(glob.glob(os.path.join(D, "*.json"))):
        L = json.load(open(f, encoding="utf-8")); qs = L.get("qs", [])
        idx = [i for i, q in enumerate(qs) if q.get("ax") and not q.get("rv") and str(q.get("eng", "")).startswith("aigw")]
        if not idx: continue
        if done >= mx: break
        if T is None: import tashjir as T
        txt = "\n".join("%d) [%s] %s%s — الجواب: %s — التعليل: %s" % (j, qs[i]["k"], qs[i]["q"], (" الخيارات: " + " / ".join("%d: %s" % (k, o) for k, o in enumerate(qs[i].get("o", [])))) if qs[i]["k"] == "mcq" else "", qs[i]["a"], qs[i].get("w", "")) for j, i in enumerate(idx))
        r = T.gemini(RPROMPT.format(t=L.get("t", ""), qs=txt, src=body(L)[:24000]))
        if not isinstance(r, dict): print("تعذرت المراجعة الآن"); break
        bad = {idx[j] for j in r.get("bad") or [] if isinstance(j, int) and 0 <= j < len(idx)}
        for x in r.get("fix") or []:
            j = x.get("i") if isinstance(x, dict) else None
            if not isinstance(j, int) or not 0 <= j < len(idx) or idx[j] in bad: continue
            q = qs[idx[j]]
            if q["k"] == "tf" and isinstance(x.get("a"), bool): q["a"] = x["a"]
            if q["k"] == "mcq" and isinstance(x.get("a"), int) and 0 <= x["a"] < 4: q["a"] = x["a"]
            if x.get("w"): q["w"] = str(x["w"])[:300]
            if x.get("q") and 12 <= len(str(x["q"])) <= 260 and not re.search(r"[{}\[\]]", str(x["q"])): q["q"] = str(x["q"]).strip()
        for i in idx:
            if i not in bad: qs[i]["rv"] = 1
        L["qs"] = [q for i, q in enumerate(qs) if i not in bad]; done += 1
        json.dump(L, open(f, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        print(" ", L["id"], "مقبول %d، محذوف %d" % (len(idx) - len(bad), len(bad)))
    print("مراجعة أسئلة «البداية» المضافة:", done, "درسًا")

def main(a):
    if "--review" in a: return review(a)
    mx = int(a[a.index("--max") + 1]) if "--max" in a else int(os.environ.get("QS_MAX", "15")); only = a[a.index("--only") + 1] if "--only" in a else None
    todo = []
    for f in sorted(glob.glob(os.path.join(D, "*.json"))):
        L = json.load(open(f, encoding="utf-8"))
        if (only and L.get("id") != only) or len(closed(L)) >= TARGET or (L.get("qx") or {}).get("tries", 0) >= 3: continue
        todo.append((len(closed(L)), f, L))
    todo.sort(key=lambda x: x[0])  # الأقل أسئلة أولًا
    print("المطلوب:", len(todo), "درسًا دون", TARGET, "أسئلة")
    if "--dry" in a or not todo: return
    os.environ.setdefault("TJ_KEY_ROLE", "tala"); import tashjir as T
    t0, done, added, rep = time.time(), 0, 0, []
    for n0, f, L in todo[:mx]:
        if time.time() - t0 > 60 * float(os.environ.get("QS_MINUTES", "20")): break
        need = TARGET - n0
        out = T.gemini(PROMPT.format(n=need + 1, t=L.get("t", ""), old=" | ".join(q.get("q", "") for q in L.get("qs", [])), src=body(L)[:24000]))
        eng = T.LAST_ENG[0] or "gemini"
        if out is None: rep.append("تعذر الوصول إلى المحرك؛ يُستكمل في الجولة التالية"); break
        seen = {norm(q.get("q")) for q in L.get("qs", [])}; ok = []
        for q in (out.get("qs") if isinstance(out, dict) else None) or []:
            why = valid(q, L, seen)
            if why: continue
            seen.add(norm(q["q"])); x = {"k": q["k"], "q": q["q"].strip(), "a": q["a"], "w": q["w"].strip(), "ax": 1, "eng": eng}
            if q["k"] == "mcq":  # موضع الجواب يُوزَّع (المحرك يميل إلى الخيار الأول)
                o = [s.strip() for s in q["o"]]; ans = o[q["a"]]; k = (len(L.get("qs", [])) + len(ok)) % 4
                rest = [v for i, v in enumerate(o) if i != q["a"]]; o = rest[:k] + [ans] + rest[k:]; x["o"], x["a"] = o, k
            ok.append(x)
            if len(ok) >= need: break
        qx = L.get("qx") or {}; qx.update(at=time.strftime("%Y-%m-%d"), tries=qx.get("tries", 0) + (0 if ok else 1), n=qx.get("n", 0) + len(ok))
        L["qs"] = L.get("qs", []) + ok; L["qx"] = qx
        json.dump(L, open(f, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        done += 1; added += len(ok); print(" ", L["id"], "+%d" % len(ok), eng)
    msg = "إثراء أسئلة «البداية»: %d درسًا، و%d سؤالًا مضافًا (يراجعها المدقق آليًّا)" % (done, added)
    print(msg)
    if added or rep: open(os.path.join(ROOT, ".bidaya-qs-report.txt"), "w", encoding="utf-8").write("\n".join([msg] + rep))

if __name__ == "__main__": main(sys.argv[1:])
