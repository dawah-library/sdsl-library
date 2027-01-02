#!/usr/bin/env python3
"""مدقق Gemini لما كتبته المحركات المجانية (طلب المدير ١٣ ديسمبر ٢٠٢٦، ق-٢٤): «تصحيح ما قام بوضعه المفاتيح الأضعف من غير
جيميني من شروح أو ردود على الشبهات».
المحرك المجاني (aigw: Cloudflare وGroq) يكتب مسودات الموسوعات و«البداية» والشبهات أولًا توفيرًا لحصة Gemini، ويراجعها «الناقد»
من محرك مجاني آخر؛ وهذه الطبقة الأخيرة: يعرض Gemini (النموذج الأساسي، بتعليمات خبير القسم من data/experts.json) المادة مع نصوص
مصادرها المعزوة (صفحات الكتب في المكتبة) فيدققها: نسبة الأقوال لأصحابها، والآيات والأحاديث وعزوها، ومطابقة الكلام لمصدره، والأخطاء
العقدية والمنهجية، واللغة. ويخرج تصحيحات محددة (النص الخطأ بحروفه ← الصواب، وسببه).
التطبيق محافظ ولا يُنشر شيء بلا الإدارة:
- الموسوعات: المنشور يبقى كما هو، والمصحَّح يُكتب تحديثًا مقترحًا بجواره (<id>.new.json بسجل chg.fix) فتعتمده الإدارة أو ترفضه
  من #/mawsua كسائر التحديثات المحافظة؛ وإن كان للمادة تحديث مقترح قائم صُحح هو نفسه.
- «البداية» ومسودات الشبهات: مسودات أصلًا، فتُصحح في مكانها وتبقى مسودة، وتُضاف ملاحظات المدقق إلى تنبيهاتها.
- التصحيح لا يُطبق إلا إذا وُجد النص الخطأ بحروفه مرة واحدة في المادة؛ وما لم يُطبق يُعرض ملاحظةً للمراجعة.
والمادة المدققة تُختم gx {at, v: ok|fix|reject, n} فلا تُعاد إلا إذا تغيرت.
  python3 tools/gemini-review.py --plan      يطبع ما يحتاج التدقيق (بلا طلبات)
  python3 tools/gemini-review.py [--max N]   يدقق (GEMINI_REVIEW_MAX، الافتراضي ٢٠ مادة) ويكتب .gemini-review.txt للإشعار
المرشحات: ما خُتم eng بالمحرك المجاني (aigw:…) أو «texts» (مسودة شبهة مجمعة من النصوص بلا نموذج)، وما بُني بعد تحويل الموسوعات
إلى المحرك المجاني (١٢ ديسمبر) ولا ختم له. والأولوية: المنشور الظاهر للزوار، ثم التحديثات المقترحة، ثم المسودات."""
import datetime, glob, hashlib, json, os, re, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import mawsua_publish as PUB

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
ROOT = os.path.dirname(HERE); D = os.path.join(ROOT, "data")
FREE_SINCE = "2026-12-12"  # بدء الجولات المجدولة للموسوعات و«البداية» بالمحرك المجاني أولًا (ق-١٩)
DI = re.compile(r"[\u064B-\u0652\u0670\u0640]")
jl = lambda p, d=None: json.load(open(p, encoding="utf-8")) if os.path.exists(p) else d
TODAY = datetime.date.today().isoformat()


def jw(p, o, indent=1):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    json.dump(o, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=indent)


def free(eng, built):
    """كتبه محرك مجاني (أو جُمع بلا نموذج)، أو بُني في عهد المحرك المجاني ولا ختم له."""
    if eng: return (str(eng).startswith("aigw") and not str(eng).endswith("+gx")) or eng == "texts"  # +gx: حكم Gemini بصحتها عند كتابتها (ق-٢٦)
    return (built or "") >= FREE_SINCE


def sig(o):
    """بصمة المحتوى (بلا الحقول الإدارية): التدقيق لا يُعاد إلا إذا تغيرت المادة."""
    x = {k: v for k, v in o.items() if k not in ("gx", "ok", "okAt", "hist", "chg", "warn", "st", "at")}
    return hashlib.md5(json.dumps(x, ensure_ascii=False, sort_keys=True).encode()).hexdigest()[:12]


def reviewed(o):
    g = o.get("gx") or {}
    return g.get("sig") == sig(o)


# ---------- المرشحات ----------
FIRST = {"aqeeda": 0, "fiqh": 1}  # ق-٩٥: العقيدة ثم الفقه قبل سائر الموسوعات


def visible():
    """ما يراه الزائر: علامته ok في المخطط (_tree.json) ولو لم يُعتمد ملفه؛ وكانت ١٤٠٠ مادة من الاعتماد الجماعي تُحسب مسودات فتتأخر (ق-٩٥)."""
    return {m["id"] for f in glob.glob(os.path.join(D, "mawsua", "*", "_tree.json")) for m in PUB.each(jl(f, {"b": []})) if m.get("e") and m.get("ok")}


def fixq():
    """ما أُخفي حتى يُصحح (mawsua_publish.py hide): أول الدور حتى لا يطول غيابه."""
    return {m["id"] for f in glob.glob(os.path.join(D, "mawsua", "*", "_tree.json")) for m in PUB.each(jl(f, {"b": []})) if m.get("fixq")}


def shown_pri(k, o):
    """أولوية الظاهر للزائر ولم يعتمده المدقق: العقيدة والفقه قبل كل شيء، ثم مراجعتهما الثانية، وسائر الموسوعات بعد تحديثات المنشور."""
    if k in FIRST: return (-6 if not o.get("gx") else -4) + FIRST[k]
    return -0.5 if not o.get("gx") else 0.5


def targets():
    out, VIS, FQ = [], visible(), fixq()
    for f in sorted(glob.glob(os.path.join(D, "mawsua", "*", "e", "*.json"))):
        if f.endswith(".prev.json"): continue
        k = f.split(os.sep)[-3]; o = jl(f, {}) or {}
        if not isinstance(o, dict) or not o.get("s"): continue
        isnew = f.endswith(".new.json")
        if not isnew and os.path.exists(f[:-5] + ".new.json"): continue  # للمادة تحديث مقترح: يُدقق هو
        # تحديث مادة منشورة أولًا (ق-٧١): بختمه يُنشر آليًّا (mawsua_publish.py)؛ ومنه ما أعاد Gemini تحريره كله «ترقية»، فيراجعه مدقق مستقل
        upd = isnew and bool((jl(f[:-9] + ".json", {}) or {}).get("ok"))
        # الاعتماد كله بالمدقق (طلب المدير ٣٠ ديسمبر): كل مادة لم تُراجع تدخل الدور أيًّا كان كاتبها، ويُعاد مرة ما لم يُجَز، أو كان حساسًا
        if reviewed(o) and not PUB.again(o): continue
        late = 0 if o.get("ok") or upd or o.get("id") in VIS else 2 if PUB.check(dict(o, gx={})) else 0  # مسودة لا تجتاز الفحص الآلي (مصدرها لم يكتمل تدقيقه مثلًا): آخر الدور
        shown = o.get("id") in VIS and not o.get("ok") and not upd
        out.append({"kind": "mawsua", "k": k, "f": f, "id": o.get("id"), "t": o.get("t"), "pri": -7 if o.get("id") in FQ else shown_pri(k, o) if shown else -2 if o.get("ok") and not o.get("gx") and (o.get("okAt") or "") >= "2026-12-30" else -1 if upd else late + (1 if isnew else (0 if o.get("ok") else 2)) + (1 if reviewed(o) and not o.get("ok") else 0),
                    "x": "faqih" if o.get("meth") == "fiqh3" else ("aqadi" if o.get("meth") == "disc3" else "bahith")})
    for f in sorted(glob.glob(os.path.join(D, "bidaya", "l", "*.json"))):
        o = jl(f, {}) or {}
        if o.get("st") != "draft" or not free(o.get("eng"), o.get("at")) or reviewed(o): continue
        out.append({"kind": "bidaya", "f": f, "id": o.get("id"), "t": o.get("t"), "pri": 2, "x": "murabbi"})
    dp = os.path.join(D, "shubuhat", "drafts.json"); dd = jl(dp, {}) or {}
    for i, it in enumerate(dd.get("items") or []):
        if it.get("st") != "draft" or not free(it.get("eng"), it.get("at")) or reviewed(it): continue
        out.append({"kind": "shubuhat", "f": dp, "i": i, "id": it.get("did"), "t": ((it.get("item") or {}).get("q") or "")[:80], "pri": 2, "x": "radd"})
    out += had_targets() + ra_targets() + improve_targets()
    return sorted(out, key=lambda r: (r["pri"], r["kind"] != "mawsua"))


# ---------- نصوص المصادر ----------
_PG = {}
_NB = {b["id"] for b in (jl(os.path.join(D, "catalog.json"), {}) or {}).get("books") or [] if (b.get("col") or "dawah") == "dawah" and b.get("authorId") == "a2" and "ياسر برهامي" in (b.get("fnLabel") or "")}


def M_notes(pg):
    import mawsua
    return mawsua.notes_of(pg) or "(لا تعليق للشيخ في هذه الصفحة: كلامها للنووي، فلا يُنسب إلى الشيخ ياسر)"


def page_text(b, p):
    """نص صفحة العزو من الكتب والفتاوى والمقالات معًا (كانت المقالات تُسقط صامتةً، فيمنع المدقق النشر لغياب مصادرها، ق-٩٥)."""
    P = PUB.pages(b)
    try: p = int(p)
    except Exception: return ""
    if not P or not (1 <= p <= len(P)): return ""
    if b in _NB:  # تعليق الشيخ مميز من كلام النووي الذي يعلّق عليه
        return M_notes(P[p - 1]) + "\n(ومتن الصفحة، وليس فيه تعليق مميز للشيخ؛ والأصل أنه من كلام النووي أو مسلم فلا يُنسب إلى الشيخ: " + re.sub(r"<[^>]+>", "", P[p - 1])[:1500] + ")"
    return P[p - 1]  # رقم الصفحة في العزو = ترتيبها في نص الكتاب (مقيس: ٩٠ من ٩٣ اقتباسًا)


def cited(o, tag):
    """كلام المادة المعزو إلى هذا المصدر."""
    L = []
    def walk(x):
        if isinstance(x, dict):
            if tag in (x.get("c") or []): L.append(" ".join(str(x.get(f) or "") for f in ("t", "nass")))
            for v in x.values(): walk(v)
        elif isinstance(x, list):
            for v in x: walk(v)
    walk({f: o.get(f) for f in ("fq", "s", "q")})
    return " ".join(L)


def window(t, want, per):
    """من الصفحة الطويلة: القطع الأقرب إلى الكلام المعزو إليها بترتيبها، لا أولها وحده."""
    if len(t) <= per: return t
    W = set(w for w in PUB.norm(want).split() if len(w) > 3); n = 800
    C = [t[i:i + n] for i in range(0, len(t), n)]
    best = sorted(range(len(C)), key=lambda i: (-len(W & set(PUB.norm(C[i]).split())), i))[:max(1, per // n)]
    return " … ".join(C[i] for i in sorted(best))


def sources_block(src, lim=16, per=2400, o=None):
    L = []
    for tag, s in list((src or {}).items())[:lim]:
        t = page_text(s.get("b", ""), s.get("p"))
        if t: t = window(t, cited(o or {}, tag), per)
        L.append("[%s] «%s» — %s، ص %s:\n%s" % (tag, s.get("t", ""), s.get("a", ""), s.get("p"), t or "(تعذر فتح نص هذا الموضع في الأداة: لا يُمنع النشر لغيابه وحده، واذكره في note)"))
    return "\n\n".join(L)


PROMPT = """أنت المدقق العلمي الأخير في مكتبة الدعوة السلفية. المادة الآتية ({what}) كتبها محرك ذكاء اصطناعي أضعف منك، وحكمك هو
الاعتماد: ما أجزته نُشر للزوار بلا مراجعة بعدك. دققها تدقيقًا علميًّا صارمًا:
١) نسبة الأقوال والمذاهب والترجيحات إلى أصحابها، ومطابقة كل كلام معزوٍّ (برموز مثل م1 ود2) لنص مصدره المرفق إن وُجد.
٢) الآيات بحروفها وأرقامها وسورها، والأحاديث بألفاظها وعزوها ودرجتها؛ ولا تقبل حديثًا بلا عزو ولا تصحيحًا بلا مستند.
٣) الأخطاء العقدية والمنهجية المخالفة لمنهج أهل السنة والجماعة، والتعميم والمبالغة، وما لا يصح نسبته إلى مشايخ الدعوة.
٤) الأخطاء اللغوية والنحوية الظاهرة، والكلام الركيك أو المكرر أو المبتور.
٥) ما فات المادة: كلمة سقطت فاختل المعنى، أو تتمة آية أو حديث أو قول مبتورة، أو قيد لازم من نص المصدر المرفق أغفلته.
لا تعيد كتابة المادة، ولا تصحح ما هو صواب، ولا تضف معلومة بلا مصدر. اذكر كل خطأ بنصه الخطأ منقولًا بحروفه كما في المادة
(عبارة قصيرة تكفي لتعيينها، لا تتجاوز سطرين، منسوخة من نص المادة لا بصيغة الحقول مثل "tasw": [])، والصواب الذي يحل محله، وسببه. وللإضافة: اجعل old عبارة قصيرة من المادة بحروفها
يقع الناقص بعدها، وnew العبارة نفسها متبوعة بالمضاف (ولا تضف إلا ما في المصدر المرفق أو ما تقطع بصحته من نص آية أو حديث).
٦) الإثراء والتحسين: فائدة لازمة أو دليل أو قول معتبر في نصوص المصادر المرفقة لم تذكره المادة، وعبارة ركيكة تُحسَّن بلا تغيير معناها؛
بالطريقة نفسها (مرساة فريدة ثم المضاف)، ولا تزد على ثلاث إضافات، ولا تُضف شيئًا لا يدل عليه مصدر.
٧) بنية الملف ليست من المادة: القسم s والحقل fq نسختان من الكلام نفسه للعرض فلا يُعدّ ذلك تكرارًا، والخانة الفارغة لا تظهر للقارئ فلا يمنع فراغها النشر.
٨) الترتيب والصياغة: تصوير المسألة ثم الحكم ثم الأقوال بأدلتها ثم الترجيح، بلا تكرار فقرة بين قسمين، وبعبارة فقهية منضبطة؛ وما لا يُصحح بتبديل نص فاذكره في note.
أخرج JSON وحده:
{{"v":"ok|fix|reject","why":"خلاصة الحكم في سطر","fix":[{{"old":"النص الخطأ بحروفه","new":"الصواب","why":"السبب"}}],"note":["ملاحظات لا تُصحح بتبديل نص (مثل مصدر لا يدل على المعزو إليه)"],"pub":true,"must":["ما يمنع النشر"]}}
pub: true إذا كانت المادة بعد تطبيق تصحيحاتك صالحة للنشر علميًّا ونصيًّا؛ وfalse إذا بقي فيها خطأ أو عزو لا يدل عليه مصدره أو نسبة مشكوك فيها، واذكره في must.
reject: إذا كانت المادة في جملتها لا تصلح للنشر (خطأ عقدي جوهري، أو مادة بلا مستند، أو مخالفة لموضوعها).

نصوص المصادر المعزو إليها (صفحاتها من المكتبة):
<<<
{src}
>>>

المادة:
<<<
{body}
>>>"""


def strip_meta(o):
    return {k: v for k, v in o.items() if k not in ("gx", "hist", "chg", "src", "ok", "okAt", "auto", "v", "v2", "built", "see", "warn", "st", "at", "eng", "sig", "pack", "books")}


def ask(T, expert, what, body, src_txt):
    os.environ["SDSL_EXPERT"] = expert; T._SYSI[0] = None  # تعليمات خبير القسم (data/experts.json)
    r = T.gemini(PROMPT.format(what=what, src=src_txt or "— (لا نصوص مرفقة: دقق بعلمك ولا تصحح المعزو إلا بيقين)", body=json.dumps(body, ensure_ascii=False, indent=0)[:40000]))
    if T.LAST_ENG[0] != "gemini": return None  # لا يُقبل تدقيق إلا من Gemini نفسه
    if isinstance(r, list): r = next((x for x in r if isinstance(x, dict)), None)
    return r if isinstance(r, dict) and r.get("v") in ("ok", "fix", "reject") else None


def field_fix(o, old, new, skip):
    """تصحيح كُتب بصيغة الحقل («"who": "أ"» ← «"who": "ب"»): يُطبق على القائل والعنوان والإحالة وحدها، إذا كان موضعه واحدًا (أو نسختيه في المتن وfq)، والإحالة الجديدة من مصادر المادة. وما أضاف نصًّا جديدًا يبقى للمراجعة (ق-٩٥)."""
    try: a, b = json.loads("{%s}" % old.rstrip(",")), json.loads("{%s}" % new.rstrip(","))
    except ValueError: return False
    k = next(iter(a), None)
    if len(a) != 1 or list(b) != [k] or k not in ("who", "h", "c") or type(a[k]) is not type(b[k]) or not a[k] or not b[k]: return False
    if k == "c" and not all(isinstance(x, str) and x in (o.get("src") or {}) for x in b[k]): return False
    N = []
    def walk(x, top):
        if isinstance(x, dict):
            if x.get(k) == a[k]: N.append(x)
            for kk, vv in x.items():
                if not (top and kk in skip): walk(vv, False)
        elif isinstance(x, list):
            for vv in x: walk(vv, False)
    walk(o, True)
    body = lambda x: json.dumps(x.get("t") or x.get("p") or "", ensure_ascii=False)
    if not N or len(N) > 1 and (not (N[0].get("t") or N[0].get("p")) or len({body(x) for x in N}) > 1): return False
    for x in N: x[k] = b[k]
    return True


def apply_fixes(o, fixes):
    """يطبق كل تصحيح يوجد نصه الخطأ بحروفه مرة واحدة في نصوص المادة (لا في الحقول الإدارية)؛ ويعيد (المطبق، غير المطبق)."""
    done, left = [], []
    skip = {"gx", "hist", "chg", "src", "id", "eng", "st", "at", "built", "ok", "okAt", "sig", "pack"}
    for fx in fixes or []:
        old, new = str(fx.get("old") or "").strip(), str(fx.get("new") or "").strip()
        if not old or old == new: continue
        hits = []
        def walk(x, path):
            if isinstance(x, dict):
                for kk, vv in x.items():
                    if not path and kk in skip: continue
                    walk(vv, path + [kk])
            elif isinstance(x, list):
                for j, vv in enumerate(x): walk(vv, path + [j])
            elif isinstance(x, str) and old in x:
                hits.append((path, x.count(old), x))
        walk(o, [])
        mirror = len(hits) > 1 and old not in new and all(h[1] == 1 and h[2] == hits[0][2] for h in hits)  # الفقرة نفسها بنسختيها (المتن وfq): موضع واحد، فيُطبق ولو طال البديل
        # مواد الموسوعات تُكتب فقراتها مرتين (المتن s، والحقول fq)، فكان ٦٨٠ تصحيحًا صحيحًا يُترك لأنه «متكرر» (ق-٧١): يُبدل التصويب اليسير في مواضعه كلها
        if len(hits) == 1 and hits[0][1] == 1 or mirror or hits and len(old) >= 4 and len(new) <= 1.6 * len(old) + 25 and old not in new and not re.match(r"^[\[(][^\])]*[\])]$", old):
            for path, *_ in hits:
                ref = o
                for key in path[:-1]: ref = ref[key]
                ref[path[-1]] = ref[path[-1]].replace(old, new)
            done.append("«%s» ← «%s»%s" % (old[:120], new[:120], (" (%s)" % str(fx.get("why") or "")[:160]) if fx.get("why") else ""))
        elif not hits and field_fix(o, old, new, skip):
            done.append("«%s» ← «%s»%s" % (old[:120], new[:120], (" (%s)" % str(fx.get("why") or "")[:160]) if fx.get("why") else ""))
        else:
            left.append("«%s» ← «%s» (%s)%s" % (old[:120], new[:120], str(fx.get("why") or "")[:160], " — لم يُعثر على النص بحروفه" if not hits else " — النص متكرر فلم يُبدل آليًّا"))
    return done, left


def stamp(o, r, n):
    # pub: حكم الصلاحية للنشر، وpass: عدد المراجعات (ق-٧١: الاعتماد يتوقف على التدقيق؛ mawsua_publish.py ينشر بهذا الختم)
    o["gx"] = {"at": TODAY, "v": r["v"], "n": n, "why": str(r.get("why") or "")[:300], "pub": 1 if r.get("pub") is True and not r.get("must") and r["v"] != "reject" else 0, "pass": int((o.get("gx") or {}).get("pass") or 0) + 1}
    o["gx"]["sig"] = sig(o)


def hide_rejected(k, i):
    """ما ردّه المدقق وهو ظاهر من المخطط وحده (بلا اعتماد في ملفه) يُخفى حتى يُصحح ويُجاز (ق-٧١، ق-٩٥)؛ وما اعتُمد بعينه أو عدّله المدير لا يُمس."""
    o = jl(PUB.ep(k, i), {}) or {}
    if o.get("ok") or o.get("man"): return False
    tp, t = PUB.tree_of(k); hit = [m for m in PUB.each(t) if m.get("id") == i and m.get("ok")]
    for m in hit: m["ok"] = 0
    if hit: jw(tp, t); PUB.log(id=i, mawsua=k, stage="hide", agent="gemini-review", result="reject", note="ردّها المدقق فأُخفيت حتى تُصحح")
    return bool(hit)


def review_one(T, t):
    if t["kind"] == "hadith": return review_hadith(T, t)
    if t["kind"] == "tr": return review_tr(T, t)
    if t["kind"] == "tf": return review_tf(T, t)
    if t["kind"] == "shbpub": return review_shbpub(T, t)
    if t["kind"] == "mawsua":
        o = jl(t["f"], {}); body = strip_meta(o)
        r = ask(T, t["x"], "مادة موسوعية: «%s»" % o.get("t", ""), body, sources_block(o.get("src"), o=o))
        if r is None: return None
        if r["v"] == "reject" and not t["f"].endswith(".new.json"): hide_rejected(t["k"], t["id"])  # ردّ التحديث المقترح لا يمس المنشور
        notes = [str(x)[:300] for x in r.get("note") or [] if x] + ["يمنع النشر: " + str(x)[:280] for x in r.get("must") or [] if x]
        if r["v"] == "ok" and not r.get("fix") and not notes:
            if isinstance(o.get("chg"), dict): o["chg"]["gnote"] = []  # ملاحظات المراجعة السابقة زالت بإجازته
            stamp(o, r, 0); jw(t["f"], o); return "✓ %s «%s»: سليمة" % (t["k"], o.get("t", ""))
        new = json.loads(json.dumps(o)); done, left = apply_fixes(new, r.get("fix"))
        isnew = t["f"].endswith(".new.json")
        c = new.get("chg") if isnew and isinstance(new.get("chg"), dict) else {"at": TODAY, "why": "تدقيق Gemini لما كتبه المحرك المجاني"}
        if not isnew: c = {"at": TODAY, "why": ("تحسين Gemini الدوري للمنشور (تصحيح وتكميل وإثراء)" if t.get("imp") else "تدقيق Gemini لما كتبه المحرك المجاني") + ("؛ يوصي بعدم النشر: " + str(r.get("why") or "") if r["v"] == "reject" else "")}
        elif r["v"] == "reject": c["why"] = (c.get("why") or "") + "؛ Gemini يوصي بعدم النشر: " + str(r.get("why") or "")
        c["fix"] = done; c["gnote"] = left + notes
        new["chg"] = c; new["ok"] = 0; stamp(new, r, len(done))
        if isnew: jw(t["f"], new)
        else:
            jw(t["f"][:-5] + ".new.json", new); stamp(o, r, len(done)); jw(t["f"], o)  # المنشور يبقى، ويُختم فلا يُعاد
            tp = os.path.join(D, "mawsua", t["k"], "_tree.json"); tr = jl(tp, {}) or {}
            for b in tr.get("b") or []:
                for f in b.get("f") or []:
                    for m in f.get("m") or []:
                        if m.get("id") == t["id"]: m["rev"] = 1
            jw(tp, tr)
        return "%s %s «%s»: %d تصحيحًا، %d للمراجعة" % ("⛔" if r["v"] == "reject" else "✎", t["k"], o.get("t", ""), len(done), len(left) + len(notes))
    if t["kind"] == "bidaya":
        o = jl(t["f"], {}); body = strip_meta(o)
        src = "\n\n".join("[%s] %s" % (x.get("ref", ""), (x.get("text") or "")[:1500]) for x in ((jl(os.path.join(D, "bidaya", "src", (o.get("id") or "") + ".json"), {}) or {}).get("pack") or [])[:6])
        r = ask(T, t["x"], "درس من منهج «البداية» للناشئة: «%s»" % o.get("t", ""), body, src)
        if r is None: return None
        done, left = apply_fixes(o, r.get("fix"))
        o["warn"] = list(o.get("warn") or []) + ["مدقق Gemini: " + x for x in left + [str(n)[:300] for n in r.get("note") or []]] + (["مدقق Gemini يوصي بعدم النشر: " + str(r.get("why") or "")] if r["v"] == "reject" else [])
        stamp(o, r, len(done)); jw(t["f"], o)
        return "%s البداية «%s»: %d تصحيحًا، %d للمراجعة" % ("⛔" if r["v"] == "reject" else "✓" if r["v"] == "ok" and not (done or left or r.get("note")) else "✎", o.get("t", ""), len(done), len(left) + len(r.get("note") or []))
    if t["kind"] == "shubuhat":
        dd = jl(t["f"], {}); it = dd["items"][t["i"]]; body = it.get("item") or {}
        s = it.get("src") or {}; src = page_text(s.get("id", ""), s.get("p"))
        r = ask(T, t["x"], "رد على شبهة", body, ("«%s» — %s، ص %s:\n%s" % (s.get("t", ""), s.get("a", ""), s.get("p"), src[:3000])) if src else "")
        if r is None: return None
        done, left = apply_fixes(it["item"], r.get("fix"))
        it["warn"] = list(it.get("warn") or []) + ["مدقق Gemini: " + x for x in left + [str(n)[:300] for n in r.get("note") or []]] + (["مدقق Gemini يوصي بعدم النشر: " + str(r.get("why") or "")] if r["v"] == "reject" else [])
        stamp(it, r, len(done)); jw(t["f"], dd)
        return "%s شبهة «%s»: %d تصحيحًا، %d للمراجعة" % ("⛔" if r["v"] == "reject" else "✓" if r["v"] == "ok" and not (done or left or r.get("note")) else "✎", t["t"][:60], len(done), len(left) + len(r.get("note") or []))


# ---------- محولات إضافية (ق-٢٥، طلب المدير ١٣ ديسمبر: «أي مهمة يقوم بها غير مفاتيح جيميني» تراجعها Gemini وتصححها) ----------
HAD = ("arbain", "bulugh")
HAD_BATCH = int(os.environ.get("GR_HADITH_BATCH", "10"))
FIXLOG = os.path.join(D, "qa", "gemini-fixes.jsonl")  # سجل كل تبديل طُبق على نص منشور (قبل/بعد) للتراجع


def hsig(d):
    return hashlib.md5((d.get("m", "") + "|" + d.get("mv", "")).encode()).hexdigest()[:12]


def logfix(**kw):
    os.makedirs(os.path.dirname(FIXLOG), exist_ok=True)
    with open(FIXLOG, "a", encoding="utf-8") as fh: fh.write(json.dumps(dict(at=TODAY, **kw), ensure_ascii=False) + "\n")


def had_targets():
    out = []
    for f in HAD:
        p = os.path.join(D, "hadith", f + ".json"); Dd = jl(p, {}) or {}
        ids = [k for k, d in Dd.items() if isinstance(d, dict) and d.get("mva") and d.get("mv") and (d.get("mvg") or {}).get("sig") != hsig(d)]
        for i in range(0, len(ids), HAD_BATCH):
            ch = ids[i:i + HAD_BATCH]
            out.append({"kind": "hadith", "f": p, "ids": ch, "id": ch[0], "t": "%d حديثًا من %s" % (len(ch), f), "pri": 1, "x": "nahwi"})
    return out


HPROMPT = """أنت خبير النحو والضبط في مكتبة الدعوة السلفية. هذه متون أحاديث شكّلها محرك آلي أضعف منك (m: المتن بلا تشكيل، mv: تشكيله).
دقق تشكيل كل متن كلمةً كلمة بحسب الإعراب والصرف واللغة والضبط المشهور في الرواية، وصحح الخطأ وأكمل ما نقص ضبطه من الكلمات.
القيد الصارم: لا تغيّر حرفًا ولا همزة ولا علامة ترقيم ولا مسافة ولا ترتيبًا؛ الحركات (والشدة والسكون والتنوين) وحدها.
أخرج JSON وحده: [{{"id":"…","v":"ok|fix","mv":"المتن كاملًا بتشكيله المصحح (مع fix وحده)","why":"مواضع التصحيح باختصار"}}]

{items}"""


def review_hadith(T, t):
    import aigw
    Dd = jl(t["f"], {}); items = [{"id": k, "m": Dd[k]["m"], "mv": Dd[k]["mv"]} for k in t["ids"] if k in Dd]
    os.environ["SDSL_EXPERT"] = t["x"]; T._SYSI[0] = None
    r = T.gemini(HPROMPT.format(items=json.dumps(items, ensure_ascii=False, indent=0)))
    if T.LAST_ENG[0] != "gemini": return None
    if isinstance(r, dict): r = r.get("items") or [r]
    if not isinstance(r, list): return None
    by = {str(x.get("id")): x for x in r if isinstance(x, dict)}
    nfix = nok = nbad = 0
    for k in t["ids"]:
        d = Dd.get(k); x = by.get(k)
        if not d or not x: continue
        v = x.get("v"); nv = str(x.get("mv") or "").strip()
        if v == "fix" and nv and nv != d["mv"]:
            if aigw.strip(nv) == aigw.strip(d["m"]):  # الحروف كما في الأصل حرفًا حرفًا
                logfix(kind="hadith-tashkeel", id=k, old=d["mv"], new=nv, why=str(x.get("why") or "")[:200])
                d["mv"] = nv; d["mvg"] = {"at": TODAY, "v": "fix", "why": str(x.get("why") or "")[:200]}; nfix += 1
            else:
                d["mvg"] = {"at": TODAY, "v": "err", "why": "اقترح Gemini تشكيلًا غيّر الحروف فرُفض"}; nbad += 1
        elif v in ("ok", "fix"):
            d["mvg"] = {"at": TODAY, "v": "ok"}; nok += 1
        else: continue
        d["mvg"]["sig"] = hsig(d)
    json.dump(Dd, open(t["f"], "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    return "%s تشكيل %s: %d سليمًا، %d صُحح، %d رُفض تصحيحه (غيّر الحروف)" % ("✎" if nfix else "✓", t["t"], nok, nfix, nbad)


RA = os.path.join(D, "draft", "review-audit.json")


def ra_targets():
    q = (jl(RA, {}) or {}).get("queue") or []
    tr = [i for i, x in enumerate(q) if x.get("kind") == "tr" and not x.get("void") and not x.get("gx")]
    tf = {}
    for i, x in enumerate(q):
        if x.get("kind") == "tf" and not x.get("gx") and x.get("book"): tf.setdefault((x["book"], x.get("page")), []).append(i)
    out = []
    if tr: out.append({"kind": "tr", "f": RA, "ix": tr[:15], "id": "tr", "t": "%d ترجمة أنذر بها المراجع المجاني" % len(tr[:15]), "pri": 2, "x": "mutarjim"})
    for (b, pg), ix in tf.items():
        out.append({"kind": "tf", "f": RA, "ix": ix, "b": b, "p": pg, "id": "%s:%s" % (b, pg), "t": "تفريغ %s ص %s" % (b, pg), "pri": 2, "x": "mudaqqiq"})
    return out


TRPROMPT = """أنت مراجع الترجمة الإنجليزية في مكتبة الدعوة السلفية. مراجع آلي أضعف أنذر بأن هذه الترجمات لا تؤدي العربية؛ احكم أنت:
ok إن كانت الترجمة سليمة (والإنذار خاطئ)، أو fix مع الترجمة الصحيحة. أسماء الكتب: نقحرة الاسم العربي ثم معناه بين قوسين كسائر الفهرس.
أخرج JSON وحده: [{{"i":رقم,"v":"ok|fix","en":"الترجمة الصحيحة (مع fix)","why":"السبب"}}]

{items}"""


def review_tr(T, t):
    ra = jl(RA, {}); q = ra["queue"]
    ui = jl(os.path.join(D, "i18n-en.json"), {}); ca = jl(os.path.join(D, "i18n-cat-en.json"), {})
    titles = {b["id"]: b.get("title", "") for b in (jl(os.path.join(D, "catalog.json"), {}) or {}).get("books", [])}
    byt = {v: k for k, v in titles.items()}
    rows = []
    for j, i in enumerate(t["ix"]):
        x = q[i]; ar = x.get("ar", "")
        rows.append("%d) %s\n   الحالية: %s\n   الإنذار: %s" % (j, ("(عنوان كتاب) " + titles.get(ar, ar)) if x.get("src") == "cat" else ar, x.get("en", ""), x.get("why", "")))
    os.environ["SDSL_EXPERT"] = t["x"]; T._SYSI[0] = None
    r = T.gemini(TRPROMPT.format(items="\n".join(rows)))
    if T.LAST_ENG[0] != "gemini": return None
    if isinstance(r, dict): r = r.get("items") or [r]
    if not isinstance(r, list): return None
    nf = no = 0; chu = chc = False
    for y in r:
        if not isinstance(y, dict): continue
        try: j = int(y.get("i"))
        except Exception: continue
        if not (0 <= j < len(t["ix"])): continue
        x = q[t["ix"][j]]; v = y.get("v"); en = str(y.get("en") or "").strip()
        if v == "fix" and en and en != x.get("en"):
            if x.get("src") == "ui" and x.get("ar") in (ui.get("ui") or {}):
                logfix(kind="tr-ui", id=x["ar"][:80], old=ui["ui"][x["ar"]], new=en, why=str(y.get("why") or "")[:200]); ui["ui"][x["ar"]] = en; chu = True
            else:
                bid = x["ar"] if x["ar"] in (ca.get("books") or {}) else byt.get(x["ar"])
                if not bid or bid not in (ca.get("books") or {}): continue
                logfix(kind="tr-cat", id=bid, old=ca["books"][bid], new=en, why=str(y.get("why") or "")[:200]); ca["books"][bid] = en; chc = True
            x["gx"] = {"at": TODAY, "v": "fix", "en": en}; nf += 1
        elif v in ("ok", "fix"):
            x["gx"] = {"at": TODAY, "v": "ok", "why": str(y.get("why") or "")[:160]}; no += 1
    if chu: jw(os.path.join(D, "i18n-en.json"), ui, indent=0)
    if chc: json.dump(ca, open(os.path.join(D, "i18n-cat-en.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    jw(RA, ra)
    return "%s الترجمات: %d صُححت، %d سليمة (إنذار خاطئ)" % ("✎" if nf else "✓", nf, no)


TFPROMPT = """أنت مدقق التفريغ في مكتبة الدعوة السلفية. هذه صفحة من تفريغ آلي لدرس صوتي، وأنذر مراجع آلي أضعف بمواضع يشك أنها خطأ سماع أو إملاء.
احكم في كل موضع: ok إن كان صوابًا، أو fix إن قطعت بالخطأ من السياق (آية أو حديث أو مصطلح أو تركيب لا يستقيم)، فاذكر old نصًّا قصيرًا
من الصفحة بحروفه يحوي الخطأ، وnew صوابه. لا تحسّن الأسلوب ولا تغير كلام الشيخ العامي ما دام صحيح السماع.
أخرج JSON وحده: [{{"q":"الموضع كما ورد","v":"ok|fix","old":"…","new":"…","why":"…"}}]

المواضع:
{sus}

الصفحة:
<<<
{page}
>>>"""


def review_tf(T, t):
    ra = jl(RA, {}); q = ra["queue"]
    bp = None
    for cand in (os.path.join(D, "books", t["b"] + ".json"), os.path.join(ROOT, "vols", t["b"] + ".json")):
        if os.path.exists(cand): bp = cand; break
    B = jl(bp, {}) if bp else {}
    P = B.get("pages") or []
    try: pi = int(t["p"]) - 1
    except Exception: pi = -1
    if not (0 <= pi < len(P)):
        for i in t["ix"]: q[i]["gx"] = {"at": TODAY, "v": "skip", "why": "الصفحة غير موجودة"}
        jw(RA, ra); return "· تفريغ %s: الصفحة غير موجودة" % t["id"]
    sus = "\n".join("- «%s»: %s" % (q[i].get("q", ""), q[i].get("why", "")) for i in t["ix"])
    os.environ["SDSL_EXPERT"] = t["x"]; T._SYSI[0] = None
    r = T.gemini(TFPROMPT.format(sus=sus, page=P[pi][:12000]))
    if T.LAST_ENG[0] != "gemini": return None
    if isinstance(r, dict): r = r.get("items") or [r]
    if not isinstance(r, list): return None
    page = P[pi]; nf = 0
    for y in r:
        if not isinstance(y, dict) or y.get("v") != "fix": continue
        old, new = str(y.get("old") or "").strip(), str(y.get("new") or "").strip()
        if old and new and old != new and page.count(old) == 1 and len(new) <= 2 * len(old) + 20:
            page = page.replace(old, new); nf += 1
            logfix(kind="tafrigh", id=t["id"], old=old, new=new, why=str(y.get("why") or "")[:200])
    if nf:
        P[pi] = page; json.dump(B, open(bp, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    for i in t["ix"]: q[i]["gx"] = {"at": TODAY, "v": "fix" if nf else "ok"}
    jw(RA, ra)
    return "%s تفريغ %s: %d تصحيحًا" % ("✎" if nf else "✓", t["id"], nf)


# ---------- إثراء المنشور وتصحيحه وتكميله وتحسينه (ق-٢٩، طلب المدير ١٣ ديسمبر: «إثراءً وتغذيةً وتصحيحًا وتكميلًا وتحسينًا») ----------
# ما كتبه Gemini قديمًا من الموسوعات، وبطاقات الشبهات والردود المنشورة، تُعرض على Gemini الأدق دوريًّا (الأقدم أولًا، ولا يُعاد ما لم يتغير)،
# فيخرج تحسينًا مقترحًا: الموسوعات تحديثًا مقترحًا .new.json كسائر التحديثات المحافظة، والشبهات مسودة تحسين في data/shubuhat/drafts.json
# (of = معرف البطاقة) تفتحها الإدارة في محرر البطاقة نفسها فتعتمدها أو تتركها. المنشور لا يُمس.
IMPROVE_MAX = int(os.environ.get("GR_IMPROVE_MAX", "15"))
SHB = os.path.join(D, "shubuhat.json"); SHB_ST = os.path.join(D, "shubuhat", "improve-state.json")


def improve_targets():
    out = []
    for f in sorted(glob.glob(os.path.join(D, "mawsua", "*", "e", "*.json"))):
        if f.endswith((".prev.json", ".new.json")) or os.path.exists(f[:-5] + ".new.json"): continue
        k = f.split(os.sep)[-3]; o = jl(f, {}) or {}
        if not isinstance(o, dict) or not o.get("s") or free(o.get("eng"), o.get("built")) or reviewed(o): continue
        out.append({"kind": "mawsua", "k": k, "f": f, "id": o.get("id"), "t": o.get("t"), "pri": 3, "imp": 1, "built": o.get("built") or "",
                    "x": "faqih" if o.get("meth") == "fiqh3" else ("aqadi" if o.get("meth") == "disc3" else "bahith")})
    st = jl(SHB_ST, {}) or {}
    for it in (jl(SHB, {}) or {}).get("items") or []:
        if it.get("hidden") or st.get(it.get("id")) == sig(it): continue
        out.append({"kind": "shbpub", "f": SHB, "id": it.get("id"), "t": (it.get("q") or "")[:80], "pri": 3, "imp": 1, "built": "", "x": "radd"})
    out.sort(key=lambda r: r["built"])  # الأقدم أولًا
    m = [r for r in out if r["kind"] == "mawsua"][:max(1, IMPROVE_MAX * 2 // 3)]
    return m + [r for r in out if r["kind"] == "shbpub"][:max(1, IMPROVE_MAX - len(m))]


def review_shbpub(T, t):
    d = jl(SHB, {}); it = next((x for x in d.get("items") or [] if x.get("id") == t["id"]), None)
    if not it: return "· بطاقة %s غير موجودة" % t["id"]
    if it.get("man"): stt = jl(SHB_ST, {}) or {}; stt[t["id"]] = sig(it); jw(SHB_ST, stt); return "· بطاقة %s عدّلها المدير بيده، فلا تمسها الآلة" % t["id"]
    body = {k: v for k, v in it.items() if k not in ("id", "num", "hidden", "st", "gx", "related", "relx", "chips", "ax", "axis", "corner")}
    src = []
    for c in (it.get("cites") or [])[:6]:
        if c.get("kind") == "library" and c.get("id") and c.get("p"):
            tx = page_text(c["id"], c["p"])
            if tx: src.append("[%s] %s ص %s:\n%s" % (c.get("n", ""), c["id"], c["p"], tx[:1500]))
    r = ask(T, t["x"], "بطاقة شبهة ورد منشورة: «%s»" % (it.get("q") or ""), body, "\n\n".join(src))
    if r is None: return None
    new = json.loads(json.dumps(it)); done, left = apply_fixes(new, r.get("fix"))
    notes = [str(n)[:300] for n in r.get("note") or [] if n]
    stt = jl(SHB_ST, {}) or {}; stt[t["id"]] = sig(it); jw(SHB_ST, stt)
    if not (done or left or notes) and r["v"] == "ok": return "✓ بطاقة %s «%s»: سليمة" % (t["id"], t["t"][:50])
    if done:  # طلب المدير ٢٨ ديسمبر ٢٠٢٦: لا مسودات؛ يُطبَّق التصحيح على البطاقة المنشورة مباشرة، والاقتباسات تبقى بحروفها
        if it.get("cites") is not None: new["cites"] = it["cites"]
        keep = {k: it.get(k) for k in ("id", "num", "ax", "axis", "corner", "hidden", "relx", "related") if k in it}; new.update(keep)
        it.clear(); it.update(new); open(SHB, "w", encoding="utf-8").write(json.dumps(d, ensure_ascii=False, indent=2) + "\n"); stt[t["id"]] = sig(it); jw(SHB_ST, stt)
    if not (left or notes) and r["v"] == "ok": return "✎ بطاقة %s «%s»: طُبق %d تصحيحًا" % (t["id"], t["t"][:50], len(done))
    # ما لا يُطبَّق آليًّا (ملاحظة علمية) يبقى تنبيهًا للإدارة وحدها
    dp = os.path.join(D, "shubuhat", "drafts.json"); dd = jl(dp, {"items": []}) or {"items": []}
    dd.setdefault("items", [])
    dd["items"] = [x for x in dd["items"] if not (x.get("of") == t["id"] and x.get("st") == "draft")]  # مسودة تحسين واحدة لكل بطاقة: الأحدث
    new.pop("hidden", None)
    dd["items"].append({"did": "imp-%s-%s" % (t["id"], TODAY), "st": "draft", "of": t["id"], "at": TODAY, "eng": "gemini", "kind": "improve",
                        "item": new, "src": {"t": "تحسين مدقق Gemini للبطاقة المنشورة %s" % t["id"]}, "nev": 0,
                        "warn": ["تصحيح مطبق في المسودة: " + x for x in done] + ["للمراجعة: " + x for x in left + notes] + (["Gemini يرى البطاقة بحاجة إلى مراجعة جوهرية: " + str(r.get("why") or "")] if r["v"] == "reject" else []),
                        "gx": {"at": TODAY, "v": r["v"], "n": len(done), "why": str(r.get("why") or "")[:300]}})
    jw(dp, dd)
    return "✎ بطاقة %s «%s»: مسودة تحسين (%d تصحيحًا، %d للمراجعة)" % (t["id"], t["t"][:50], len(done), len(left) + len(notes))


def main():
    a = sys.argv[1:]
    T_ = targets()
    if "--plan" in a:
        for t in T_: print(t["kind"], t.get("k", ""), t["id"], t["t"])
        print(len(T_), "مادة"); return
    mx = int(a[a.index("--max") + 1]) if "--max" in a else int(os.environ.get("GEMINI_REVIEW_MAX", "20"))
    os.environ.pop("AIGW_PRIMARY", None); os.environ.pop("AIGW_FALLBACK", None)  # التدقيق بـ Gemini وحده
    import tashjir as T
    rep, n, end = [], 0, time.time() + 60 * float(os.environ.get("GEMINI_REVIEW_MIN", "45"))  # يقف قبل حد المهمة ليُحفظ ما رُوجع (ق-٩٥)
    for t in T_[:mx]:
        if time.time() > end: rep.append("- توقف: انتهى وقت الجولة (يُستكمل في الجولة التالية)"); break
        try: line = review_one(T, t)
        except Exception as e: line = "تعذر %s %s: %s" % (t["kind"], t["id"], str(e)[:120])
        if line is None: rep.append("- توقف: حصة Gemini (يُستكمل في الجولة التالية)"); break
        rep.append("- " + line); n += 1; print(line, flush=True)
    PUB.counts()  # أعداد المنشور بعد إخفاء المردود
    msg = "🔎 <b>مدقق Gemini لما كتبه المحرك المجاني</b>: %d من %d مادة\n%s" % (n, len(T_), "\n".join(rep[:40]))
    open(os.path.join(ROOT, ".gemini-review.txt"), "w", encoding="utf-8").write(msg)
    print(msg)


if __name__ == "__main__":
    main()
