#!/usr/bin/env python3
"""تحرير شرح السنة (ق-١٠١، طلب المدير ٢ يناير ٢٠٢٧): المعنى الإجمالي شرحٌ لا إعادة صياغة، ولا تكرار في الفوائد ولا في الغريب — docs/sharh-tahrir.md
كان كل «تعزيز» يزيد فوائد على ما قبله ولا يمنع إلا المتطابق لفظًا، ويُلحق بالمعنى الإجمالي جملًا في آخره. فهذه المرحلة تعيد كتابة المعنى وتجمع المكرر:
  ١) التنظيف الآلي بلا نموذج (--clean): ما اتفق لفظه يصير فائدة واحدة بمراجعها كلها، والغريب المكرر مدخلًا واحدًا.
  ٢) التحرير بالنموذج الدقيق: معنى جديد من صفحات الشروح نفسها، وإشارة إلى المكرر معنًى وما لا صلة له بالحديث، ثم فحص آلي.
  ٣) مراجعة مستقلة على الصفحات. وما لم يجزها لا يُمس به المنشور.
ولا يضيع شيء: المعنى السابق في data/sharh/_old-ijmali.json، وما رُفع من الفوائد في dropped.
  python3 tools/sharh_tahrir.py [--clean | --report | --file تحرير.json]   والمتغيرات THR_MAX (١٥) وTHR_MINUTES (٥٠) وTHR_ONLY (bukhari:7)"""
import glob, importlib.util, json, math, os, re, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import sharh_cite as SC
ROOT = os.path.dirname(HERE); OUT = os.path.join(ROOT, "data", "sharh"); OLD = os.path.join(OUT, "_old-ijmali.json")
REV, GROW = 1, 4  # نسخة القالب، وعدد الفوائد الجديدة بعد التحرير التي تستدعي إعادته
REF, FK = SC.REF, SC.FK
ORG = re.compile(r"\s*‹[^›]*›")
def jl(p, d=None):
    try: return json.load(open(p, encoding="utf-8"))
    except FileNotFoundError: return d
def js(p, o):
    t = p + ".tmp"; json.dump(o, open(t, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":")); os.replace(t, p)
def bare(t): return re.sub(r"\s+", " ", REF.sub("", ORG.sub("", t or ""))).strip()
def refs(t): return list(dict.fromkeys(REF.findall(t or "")))
def nw(t): return len(bare(t).split())
def files(): return sorted(glob.glob(os.path.join(OUT, "c", "*.json")))


# ---------- التكرار اللفظي ----------
DF, N = {}, [0]
def weigh(texts):
    for t in texts:
        N[0] += 1
        for w in SC.words(t): DF[w] = DF.get(w, 0) + 1
def _w(w): return math.log(1 + (N[0] + 50) / (1 + DF.get(w, 0)))
def like(a, b):
    """(نصيب المشترك من الأقصر، ونصيبه من المجموع)، والكلمة النادرة أثقل."""
    A, B = SC.words(a), SC.words(b); i = sum(map(_w, A & B)); lo = min(sum(map(_w, A)), sum(map(_w, B))); un = sum(map(_w, A | B))
    return (i / lo, i / un) if lo else (0, 0)
def twin(a, b):
    """مكرر باللفظ يقينًا: عتبتان قيستا على المنشور (٣٥٠٠ فائدة) حتى لا يُدمج مختلفان بينهما كلمات مشتركة؛ والمكرر بالمعنى للنموذج."""
    lo, un = like(a, b); return lo >= .8 and un >= .42
def with_refs(t, more):
    """يُلحق بالفائدة مراجع أختها المحذوفة (أربعة على الأكثر) قبل وسم المأخذ والنقطة."""
    rs = refs(t); add = [r for r in more if r not in rs][:max(0, 4 - len(rs))]
    if not add: return t
    org = "".join(ORG.findall(t)); x = REF.sub("", ORG.sub("", t)).strip(); dot = "." if x.endswith(".") else ""
    return re.sub(r"\s+([.،؛])", r"\1", x.rstrip(". ")) + " " + " ".join("[[%s]]" % r for r in rs + add) + dot + org


def gharib(G):
    """الكلمة الواحدة مدخل واحد، ومعناها مرة واحدة ولو جاء بعبارتين."""
    key = lambda w: re.sub(r"^(وال|ال|و)(?=.{3})", "", re.sub(r"[^ء-ي ]", "", re.sub(r"[\u064b-\u065f\u0670\u0640]", "", w or "")).translate(SC.NR)).strip(); out = {}
    for g in G or []:
        if not isinstance(g, dict): continue
        k = key(g.get("w")) or str(len(out)); parts = [x.strip() for x in str(g.get("m") or "").split("\n") if x.strip()]
        o = out.setdefault(k, {"w": g.get("w"), "p": []})
        for p in parts:
            i = next((i for i, q in enumerate(o["p"]) if like(p, q)[0] >= .5), None)
            if i is None: o["p"].append(p)
            else: a, b = sorted((o["p"][i], p), key=lambda x: -nw(x)); o["p"][i] = with_refs(a, refs(b))
    return [{"w": o["w"], "m": "\n".join(o["p"])} for o in out.values()]
def clean(rec):
    """التنظيف الآلي لشرح واحد: يعيد عدد ما دُمج."""
    if rec.get("ed"): return 0
    s = rec.get("s") or {}; fw = s.get("fawaid") or {}; n = 0; kept = []
    for k in [k for k in fw if isinstance(fw[k], list)]:
        new = []
        for v in fw[k]:
            hit = next((x for x in kept if twin(x[2], v)), None) if isinstance(v, str) else None
            if not hit: kept.append([k, len(new), v]); new.append(v); continue
            n += 1; k0, i, a = hit; long, short = (v, a) if nw(v) > nw(a) * 1.15 else (a, v); w = with_refs(long, refs(short))
            (new if k0 == k else fw[k0])[i] = w; hit[2] = w; rec.setdefault("dropped", []).append([k, short, "مكرر"])
        fw[k] = new
    g = gharib(s.get("gharib"))
    if g != (s.get("gharib") or []): n += 1; s["gharib"] = g
    return n


# ---------- مقياس «إعادة الصياغة» ----------
def told(ij, matn):
    """نصيب ألفاظ المعنى التي ليست من ألفاظ الحديث (خارج المقتبس بين «»): الشرح يزيد بيانًا، وإعادة الصياغة تكرر اللفظ."""
    a = SC.words(re.sub(r"«[^»]*»|﴿[^﴾]*﴾", " ", bare(ij))); return len(a - SC.words(matn)) / (len(a) or 1)
STOCK = re.compile(r"^\s*(?:يدور (?:هذا )?الحديث|يتناول (?:هذا )?الحديث|يتحدث (?:هذا )?الحديث|معنى الحديث|في قوله|وقوله|الإيمان في هذا الحديث يراد)")
SCHOLAR = re.compile(r"(?:مبتدأ محذوف|بدل(?:ية)? من|منصوب على|مسند عائشة|يشترط ثبوت اللقاء|رواية الكشميهني|بتخفيف الميم|بكسر الهمزة)")
META = re.compile(r"النصوص (?:المرفقة|المرسلة)|الشروح المرسلة|الصفحات المرسلة")
def quoted(ij, matn):
    """عبارات الحديث المنصصة «» (أو ما فيه من آية ﴿﴾) في المعنى: يُعد منها ما هو من لفظ الحديث فعلًا (طلب المدير ٢ يناير ٢٠٢٧)."""
    M = SC.words(matn); out = set()
    for q in re.findall(r"«([^»]+)»|﴿([^﴾]+)﴾", bare(ij)):
        w = SC.words(q[0] or q[1])
        if w and len(w & M) >= .7 * len(w): out.add(" ".join(sorted(w)))
    return len(out)
def need(matn): n = nw(matn); return 0 if n < 4 else 1 if n < 14 else 2
def sents(p): return [x for x in re.split(r"(?<=[.؟!])(?:\s+|(?=\[\[))(?!\[\[)", p) if nw(x) > 3]
def paras(ij): return [p.strip() for p in (ij if isinstance(ij, list) else str(ij or "").split("\n")) if str(p).strip()]
def faults(ij, ok, matn):
    """عيوب المعنى الإجمالي التي تُعرف بلا نموذج؛ [] = سليم."""
    P, bad = paras(ij), []; n = sum(map(nw, P)); m = len(SC.words(matn))
    if n < 55: bad.append("قصير لا يوضح المعنى (%d كلمة)" % n)
    if n > max(330, 3 * nw(matn)): bad.append("طويل (%d كلمة)" % n)
    if P and STOCK.match(P[0]): bad.append("يبدأ بعبارة مكرورة؛ ابدأ بالموقف أو بالمعنى نفسه")
    for i, p in enumerate(P):
        rs = refs(p)
        if not rs: bad.append("الفقرة %d بلا مرجع" % (i + 1))
        elif [r for r in rs if r not in ok]: bad.append("الفقرة %d فيها مرجع غير مرسل" % (i + 1))
        elif len(SC.words(bare(p))) >= 5 and SC.score(SC.words(re.sub(r"«[^»]*»", " ", bare(p))), *rs) < .3: bad.append("الفقرة %d لا توافق صفحاتها" % (i + 1))
        if META.search(p) or SCHOLAR.search(p): bad.append("الفقرة %d فيها إعراب أو صنعة إسناد، وموضعها الفوائد" % (i + 1))
    S = [s for p in P for s in sents(p)]
    if any(twin(a, b) for i, a in enumerate(S) for b in S[i + 1:]): bad.append("فيه جملتان بمعنى واحد")
    if m and told("\n".join(P), matn) < .5: bad.append("يعيد ألفاظ الحديث ولا يشرحها")
    if matn and quoted("\n".join(P), matn) < need(matn): bad.append("عبارات الحديث المشروحة غير منصصة بين «»؛ انقل كل عبارة تشرحها بلفظها بين «» في سياق الكلام")
    return bad


# ---------- تطبيق التحرير ----------
def flat(rec): return [(k, v) for k in FK for v in ((rec["s"].get("fawaid") or {}).get(k) or []) if isinstance(v, str)]
def apply(rec, ed, ok, matn=""):
    """يطبق تحريرًا {"ijmali": [فقرات], "gharib": [...], "drop": [{"i","of"}], "edit": [{"i","t"}], "move": [{"i","g"}]} على نسخة من الشرح.
    الأرقام تبدأ من ١ على ترتيب flat. يعيد (الشرح الجديد، العيوب)."""
    r = json.loads(json.dumps(rec, ensure_ascii=False)); s = r["s"]; F = flat(r); ok = set(ok) | set(r.get("refs") or [])
    P = [SC.refs_ok(re.sub(r"[ \t]+", " ", str(p))).strip() for p in paras(ed.get("ijmali"))]; bad = faults(P, ok, matn)
    num = lambda x: x - 1 if isinstance(x, int) and not isinstance(x, bool) and 0 < x <= len(F) else None
    T, G, out = {i: v for i, (_, v) in enumerate(F)}, {i: k for i, (k, _) in enumerate(F)}, {}
    for x in ed.get("edit") or []:
        i = num(x.get("i")) if isinstance(x, dict) else None; t = re.sub(r"\s+", " ", SC.refs_ok(str((x or {}).get("t") or ""))).strip()
        if i is None or nw(t) < 3: continue
        if not refs(t): t = with_refs(t, refs(T[i]))
        if all(z in ok for z in refs(t)) and refs(t) and (len(SC.words(t)) < 5 or SC.score(SC.words(t), *refs(t)) >= .3): T[i] = t + ("".join(ORG.findall(T[i])) if not ORG.search(t) else "")
    for x in ed.get("move") or []:
        i = num(x.get("i")) if isinstance(x, dict) else None
        if i is not None and x.get("g") in FK: G[i] = x["g"]
    for x in ed.get("drop") or []:
        i = num(x.get("i")) if isinstance(x, dict) else None
        if i is not None and num(x.get("of")) != i: out[i] = num(x.get("of")) if isinstance(x.get("of"), int) else str(x.get("of") or "")
    for i in list(out):  # سلسلة «مكرر لكذا، وكذا مكرر لغيره» تنتهي إلى الباقية، والدائرة تُبقي أولها
        seen, j = {i}, out[i]
        while isinstance(j, int) and j in out:
            if j in seen: del out[j]; break
            seen.add(j); j = out[j]
        if i in out and (isinstance(j, int) or isinstance(out[i], int)): out[i] = j
    if len(out) > .7 * len(F): bad.append("رفع أكثر الفوائد")
    for i, j in out.items():
        if isinstance(j, int): T[j] = with_refs(T[j], refs(T[i]))
    fw = {k: [] for k in FK}
    for i in range(len(F)):
        if i in out: r.setdefault("dropped", []).append([F[i][0], F[i][1], "مكرر" if isinstance(out[i], int) or out[i] in ("ijmali", "gharib") else "لا يخص الحديث"])
        else: fw[G[i]].append(T[i])
    s["fawaid"] = {k: v for k, v in fw.items() if v}
    g = [{"w": str(x["w"]).strip(), "m": SC.refs_ok(str(x["m"])).strip()} for x in ed.get("gharib") or [] if isinstance(x, dict) and x.get("w") and x.get("m") and refs(str(x["m"])) and all(z in ok for z in refs(str(x["m"])))]
    if g or "gharib" in ed and not ed["gharib"] and not s.get("gharib"): s["gharib"] = gharib(g)
    s["ijmali"] = "\n".join(P); [s.pop(k, None) for k in ("murad", "usul", "mubhamat")]; clean(r)
    t = json.dumps(s, ensure_ascii=False); r["refs"] = [x for x in r.get("refs") or [] if x] + [x for x in dict.fromkeys(REF.findall(t)) if x not in (r.get("refs") or [])]
    r["thr"], r["thn"], r["thd"] = REV, len(flat(r)), time.strftime("%Y-%m-%d"); r.pop("thf", None)
    return r, bad
def keep_old(cid, rec):
    o = jl(OLD, {}) or {}; x = "\n".join(rec["s"][k] for k in ("murad", "ijmali", "usul") if rec["s"].get(k))
    if x and (not o.get(cid) or o[cid][-1][1] != x): o.setdefault(cid, []).append([time.strftime("%Y-%m-%d"), x]); js(OLD, o)
def due(rec):
    """هل يحتاج الشرح إلى تحرير؟ لم يُحرَّر بهذا القالب، أو زيد عليه بعد تحريره ما يُخشى تكراره."""
    if rec.get("hold") or rec.get("ed") or rec.get("redo") or not (rec.get("s") or {}).get("ijmali"): return False
    f = rec.get("thf") or [0, ""]
    if f[0] >= 3 and time.time() - time.mktime(time.strptime(f[1], "%Y-%m-%d")) < 10 * 86400: return False  # تعذر ثلاثًا: يُعاد كل عشرة أيام
    return rec.get("thr", 0) < REV or len(flat(rec)) >= rec.get("thn", 0) + GROW


EDIT = """أنت محرر شروح الحديث على منهج أهل السنة. بين يديك حديث وشرح له جُمع على دفعات، فتكررت فوائده، وصار معناه الإجمالي جملًا متفرقة. حرّره من صفحات الشروح المرسلة وحدها.

الحديث ورواياته:
{riw}

المعنى الإجمالي الحالي (للاستئناس، لا يُنسخ):
{ij}

غريب الحديث الحالي:
{gh}

الفوائد الحالية مرقمة:
{fw}
{ex2}
صفحات الشروح (كل صفحة بمرجعها [[...]]):
{ex}

المطلوب:
١) "ijmali": المعنى الإجمالي، وهو أهم المطلوب. اكتبه لقارئ غير متخصص يريد أن يفهم الحديث، لا أن يُعاد عليه لفظه. من فقرتين إلى خمس بحسب طول الحديث:
   - ابدأ بما يمهد للفهم في جملة أو جملتين: الموقف الذي قيل فيه الحديث، أو القاعدة التي يقررها، أو تعريف ما يتوقف عليه فهمه (كتعريف الحَدَث قبل شرح حديث فيه). ولا تبدأ بـ«يدور الحديث» ولا «في هذا الحديث يبين النبي ﷺ» ولا «في قوله».
   - ثم امضِ مع الحديث من أوله إلى آخره على ترتيبه كله، بلا إسقاط لأوله أو وسطه. وكل عبارة تشرحها تُنقل بلفظ الحديث نفسه بين «» داخل السياق، ولو في أثناء القصة؛ ولا يُنصص ما ليس من لفظه. ضع عبارته بين «» ثم «أي:» ثم المراد بها، ثم ما ينبني عليه من حكم أو أثر، وبمثال من الواقع إن كان في الصفحات. وأجب في موضعه عن السؤال الذي يخطر للقارئ: لماذا قيل هذا؟ ولماذا خُص هذا بالذكر دون غيره؟ ومن المقصود؟
   - لغة سهلة قريبة وجمل قصيرة، بلا عبارات الشراح الصعبة ولا مصطلحات تحتاج إلى شرح.
   - لا تكتفِ باستبدال كلمة بمرادفها. الجملة التي لا تزيد القارئ على لفظ الحديث شيئًا تُحذف.
   - كل معنى مرة واحدة. ولا تلحق بآخره جملًا متفرقة.
   - لا إعراب، ولا فروق روايات، ولا كلام عن الإسناد أو صنيع البخاري أو ترجمة راوٍ: موضعها الفوائد. ولا تسرد خلافًا؛ اذكر المعنى الذي عليه أكثر الشراح، وإن قوي الخلاف فأشر إليه بجملة.
   - إن كان الحديث قصة فاسردها سردًا مترابطًا يبيّن دوافعها ومغزاها.
   - العزو [[المرجع]] في آخر كل فقرة أو جملة، إلى الصفحة التي فيها المعنى نفسه. ولا تزد من علمك شيئًا.
٢) "gharib": القائمة النهائية للغريب: كل كلمة مرة واحدة بمعنى واحد موجز وبمرجعه. احذف الواضح الذي لا يحتاج بيانًا، وما ليس من ألفاظ الحديث ولا رواياته.
٣) "drop": أرقام الفوائد التي تُرفع من العرض، ومع كل رقم سببه في "of":
   - رقم الفائدة الباقية إن كانت مكررة لها في المعنى ولو اختلف اللفظ أو القسم؛ وأبقِ الأتم الأوضح.
   - "ijmali" إن كانت لا تزيد على ما في المعنى الإجمالي الذي كتبته، أو "gharib" إن كانت معنى كلمة مشروحة في الغريب.
   - "out" إن كانت لا تتعلق بهذا الحديث (دخلت من شرح حديث مجاور، أو من باب آخر في الصفحة).
   والفائدتان المتقاربتان اللتان في كل منهما حكم أو استنباط ليس في الأخرى ليستا مكررتين.
٤) "edit": فوائد باقية تحتاج إصلاح عبارة: ركيكة، أو مبهمة لا تُفهم وحدها، أو تناقض أختها. اكتب النص المصلح بمراجعه. ولا تعدّل السليم.
٥) "move": فوائد في غير قسمها، والقسم الصحيح في "g": aqida|fiqh|adab|ilm|lugha|balagha|hadith.
ضوابط: القول الذي حكاه الشارح ثم ضعفه لا يُذكر على أنه الشرح. وصفات الله تعالى تُثبت على ما يليق به بلا تأويل ولا تشبيه. والأعمال من الإيمان حقيقةً لا مجازًا، فإن قال الشارح بخلاف ذلك فلا تنقله تقريرًا. والتبرك بذات النبي ﷺ وآثاره خاص به. ولا تتكلم عن «النصوص المرسلة».
{fix}
أخرج JSON وحده:
{{"ijmali": ["فقرة [[مرجع]]"], "gharib": [{{"w": "", "m": "[[مرجع]]"}}], "drop": [{{"i": 5, "of": 2}}, {{"i": 9, "of": "ijmali"}}, {{"i": 12, "of": "out"}}], "edit": [{{"i": 1, "t": "[[مرجع]]"}}], "move": [{{"i": 3, "g": "fiqh"}}]}}"""

CHECK = """راجع بأشد الاحتياط شرحًا لحديث قبل نشره، مستقلًا عمن كتبه. الفقرات والبنود مرقمة ومعها مراجعها، والصفحات بعدها.

الحديث ورواياته:
{riw}

البنود:
{items}

فوائد رُفعت من العرض، ومع كل منها ما رُفعت لأجله:
{drops}

الصفحات:
{ex}

ارفض البند إن وُجد فيه شيء مما يأتي:
١) معنى لا تدل عليه الصفحة المعزو إليها، أو زيادة عليها، أو جزم بما احتمله الشارح، أو قول ضعفه الشارح ذُكر على أنه الشرح.
٢) تأويل لصفة من صفات الله تعالى، أو إخراج العمل من الإيمان، أو ما يخالف عقيدة السلف.
٣) فقرة من المعنى الإجمالي تعيد لفظ الحديث بمرادفه ولا توضح مراده، أو تسقط جزءًا من الحديث لا يُفهم بدونه، أو تكرر معنى فقرة أخرى، أو ركيكة.
وارفض الرفع في "back" إن كانت الفائدة المرفوعة فيها حكم أو استنباط يخص الحديث ولا يوجد فيما رُفعت لأجله.
أخرج JSON وحده: {{"bad": [{{"i": رقم البند, "why": "السبب بإيجاز"}}], "back": [أرقام المرفوع الذي يجب أن يعود], "n": عدد البنود التي راجعتها}}"""


def main():
    R = {f: jl(f) for f in files()}; weigh(v for D in R.values() for r in D.values() if r.get("s") for _, v in flat(r))
    if "--clean" in sys.argv:
        n = 0
        for f, D in R.items():
            c = sum(clean(r) for r in D.values() if r.get("s")); n += c
            if c: js(f, D)
        return print("التنظيف الآلي: دُمج %d من المكرر" % n)
    sp = importlib.util.spec_from_file_location("sharh_ai", os.path.join(HERE, "sharh-ai.py")); A = importlib.util.module_from_spec(sp); os.environ.setdefault("TJ_KEY_ROLE", "sharh"); sp.loader.exec_module(A)
    BK = {}; book = lambda b: BK.setdefault(b, A.load_book(b))
    def variants(rec):
        out, seen = [], set()
        for b, n in rec.get("riw") or rec.get("mem") or []:
            m = A.whole(book(b), n); k = " ".join(A.words(A.clean_matn(book(b)["m"].get(n, "")))[:30])
            if m and k not in seen: seen.add(k); out.append(((b, n), m[:5000]))
        return out
    allm = lambda V: " ".join(m for _, m in V)
    if "--report" in sys.argv:  # المتن من كتاب الحديث نفسه وحده، فلا تُحمَّل الكتب التسعة
        L = [(c, r) for D in R.values() for c, r in D.items() if (r.get("s") or {}).get("ijmali") and not r.get("hold")]; B = {}
        for c, r in L:
            b, n = c.split(":")
            for x in faults(r["s"]["ijmali"], set(refs(r["s"]["ijmali"])), A.whole(book(b), n)): x = re.sub(r"الفقرة \d+|\(.*\)", "", x).strip(); B.setdefault(x, []).append(c)
        print("شروح %d، حُرر منها %d، وتنتظر %d" % (len(L), sum(r.get("thr", 0) >= REV for _, r in L), sum(due(r) for _, r in L)))
        for k, v in sorted(B.items(), key=lambda x: -len(x[1])): print("  %d %s: %s" % (len(v), k, " ".join(v[:6])))
        return
    where = {c: f for f, D in R.items() for c in D}
    if "--file" in sys.argv:  # تحرير مكتوب باليد بالصيغة نفسها: {معرّف: تحرير}
        E = jl(sys.argv[sys.argv.index("--file") + 1]); bad_ = 0
        for c, ed in E.items():
            rec = R[where[c]][c]; new, bad = apply(rec, ed, [r for r in refs(json.dumps(ed, ensure_ascii=False)) if SC.page(r)], allm(variants(rec)))
            print(c, "الفوائد %d ← %d، الغريب %d ← %d، المعنى %d ← %d كلمة" % (len(flat(rec)), len(flat(new)), len(rec["s"].get("gharib") or []), len(new["s"].get("gharib") or []), nw(rec["s"]["ijmali"]), nw(new["s"]["ijmali"])), bad or "سليم")
            if bad: bad_ = 1; continue
            if "--dry" not in sys.argv: keep_old(c, rec); R[where[c]][c] = new; js(where[c], R[where[c]])
        sys.exit(bad_)
    sw = (jl(os.path.join(ROOT, "data", "switches.json"), {}) or {}).get("s") or {}; T = A.T
    if sw.get("all_jobs") is False or sw.get("sharh_ai") is False or not T.KEYS: return print("موقوف أو بلا مفاتيح")
    T.DEADLINE[0] = time.time() + 60 * float(os.environ.get("THR_MINUTES", "50")); only = os.environ.get("THR_ONLY", "").strip(); day = time.strftime("%Y-%m-%d")
    X = {d: {c: o for f in glob.glob(os.path.join(OUT, d, "*.json")) for c, o in (jl(f, {}) or {}).items()} for d in ("imm", "msh")}  # فوائد الإمامين والمشايخ تُعرض مع الفوائد
    num = lambda c: (A.ORDER.index(c.split(":")[0]), float(re.sub(r"[^\d.]", "", c.split(":")[1]) or 0))
    TODO = [only] if only else sorted((c for c, f in where.items() if due(R[f][c])), key=lambda c: (R[where[c]][c].get("at") != day, num(c)))  # شرح اليوم أولًا ثم على الترتيب
    print("تنتظر التحرير:", len(TODO), flush=True); done = 0
    for c in TODO:
        if done >= int(os.environ.get("THR_MAX", "15")) or time.time() > T.DEADLINE[0] or len(T.EXH) >= max(1, len(T.KEYS) // 2): break
        f = where[c]; rec = R[f][c]; V = variants(rec); F = flat(rec); M = allm(V); cnt = {}
        for r in REF.findall(json.dumps(rec["s"], ensure_ascii=False)): cnt[r] = cnt.get(r, 0) + 1
        ok, ex, budget = [], [], 60000
        for r in sorted(dict.fromkeys(list(cnt) + list(rec.get("refs") or [])), key=lambda r: -cnt.get(r, 0)):
            t = SC.page(r)[:4500]
            if t and budget > 0: ok.append(r); ex.append("[[%s]]\n%s" % (r, t)); budget -= len(t)
        y = [x["t"] for d in X for x in (X[d].get(c) or {}).get("f") or [] if x.get("t")]
        ex2 = ("\nفوائد أخرى تُعرض معها ولا تُمس (وما كان من المرقمة في معناها فارفعه بسبب \"ijmali\"):\n" + "\n".join("- " + t for t in y) + "\n") if y else ""
        fix, new, stop = "", None, False
        for _ in range(2):
            ed = T.gemini(EDIT.format(riw=A.riw_txt(V, BK), ij=rec["s"]["ijmali"], gh="\n".join("- %s: %s" % (g.get("w"), g.get("m")) for g in rec["s"].get("gharib") or []) or "—", fw="\n".join("%d- [%s] %s" % (i + 1, k, v) for i, (k, v) in enumerate(F)) or "—", ex2=ex2, ex="\n\n".join(ex), fix=fix))
            if ed is None: stop = True; break
            if not isinstance(ed, dict): continue
            ed = {k: v if isinstance(v, list) else [] for k, v in ed.items()}; cand, bad = apply(rec, ed, ok, M)
            if bad: fix = "رُدّ تحريرك السابق لما يأتي، فأصلحه كله:\n- " + "\n- ".join(bad); continue
            # المراجعة المستقلة: الفقرات والغريب وما عُدّل، وما رُفع لغير التكرار اللفظي
            P = paras(cand["s"]["ijmali"]); was = {v for _, v in F}; I = [("المعنى", p) for p in P] + [("غريب", "%s: %s" % (g["w"], g["m"])) for g in cand["s"].get("gharib") or []] + [("فائدة معدلة", v) for _, v in flat(cand) if bare(v) not in {bare(w) for w in was}]
            DR = [x for x in ed.get("drop") or [] if isinstance(x, dict) and isinstance(x.get("i"), int) and 0 < x["i"] <= len(F)]
            why = lambda o: bare(F[o - 1][1]) if isinstance(o, int) and 0 < o <= len(F) else {"ijmali": "المعنى الإجمالي أعلاه", "gharib": "غريب الحديث أعلاه"}.get(o, "لا تتعلق بالحديث")
            need = list(dict.fromkeys(r for _, t in I for r in refs(t)))
            ck = T.gemini(CHECK.format(riw=A.riw_txt(V, BK), items="\n".join("【%d】 (%s) %s" % (i + 1, k, t) for i, (k, t) in enumerate(I)), drops="\n".join("%d- %s ⟵ %s" % (x["i"], bare(F[x["i"] - 1][1]), why(x.get("of"))) for x in DR) or "—", ex="\n\n".join("[[%s]]\n%s" % (r, SC.page(r)[:4500]) for r in need)))
            if ck is None: stop = True; break
            if not isinstance(ck, dict) or not isinstance(ck.get("bad"), list) or ck.get("n") != len(I): fix = ""; continue
            back = {i for i in ck.get("back") or [] if isinstance(i, int)}; ed["drop"] = [x for x in DR if x["i"] not in back]
            B = [(x["i"] - 1, str(x.get("why") or "")) for x in ck["bad"] if isinstance(x, dict) and isinstance(x.get("i"), int) and 0 < x["i"] <= len(I)]
            if any(I[i][0] == "المعنى" for i, _ in B): fix = "ردّت المراجعة من تحريرك السابق ما يأتي، فأصلحه:\n- " + "\n- ".join("%s: %s" % (bare(I[i][1])[:160], w) for i, w in B); continue
            no = {bare(I[i][1]) for i, _ in B}  # غريب أو فائدة معدلة ردّتها المراجعة: يبقى أصلها
            ed["edit"] = [x for x in ed.get("edit") or [] if isinstance(x, dict) and bare(str(x.get("t"))) not in no]; ed["gharib"] = [g for g in ed.get("gharib") or [] if isinstance(g, dict) and bare("%s: %s" % (g.get("w"), g.get("m"))) not in no]
            new, bad = apply(rec, ed, ok, M); new = None if bad else new; break
        if stop: print("تعذر المحرك (حصة)؛ تُستكمل في الجولة التالية"); break
        if not new:
            rec["thf"] = [(rec.get("thf") or [0])[0] + 1, day]; js(f, R[f]); print("-", c, "لم يجز التحرير:", fix[:200].replace("\n", " ") or "تعذرت المراجعة", flush=True); continue
        keep_old(c, rec); R[f][c] = new; js(f, R[f]); done += 1
        print("- حُرر %s: الفوائد %d ← %d" % (c, len(F), len(flat(new))), flush=True)
    print("حُرر في الجولة:", done)


if __name__ == "__main__": main()
