#!/usr/bin/env python3
"""فحص سجل الخبراء (data/experts.json):
- البنية: معرفات فريدة، والحقول اللازمة، والميادين، والخبير الافتراضي، والمراحل.
- الشمول: كل قسم في موجّه app.js، وكل خدمة في المساعد (MODES في search.js)، وكل خدمة في api/edit.js (XMODE)
  لها خبير؛ وكل أداة مذكورة موجودة في tools/.
- التطابق: تعليمات كل خبير من lib/experts.js (المتصفح والخادم) هي نفسها من tools/experts.py (الأدوات الخلفية).
- الموجّه: أمثلة معروفة تذهب إلى خبيرها، وتوزيع أسئلة مجموعة التقييم (data/eval/ask-questions.json) على الخبراء.
يخرج بـ 1 عند أي خلل."""
import json, os, re, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rd = lambda f: open(os.path.join(ROOT, f), encoding="utf-8").read()
R = json.loads(rd("data/experts.json"))
E, err, warn = R.get("experts", []), [], []
ids = [e.get("id") for e in E]
if len(ids) != len(set(ids)): err.append("معرفات مكررة: " + ", ".join(sorted({i for i in ids if ids.count(i) > 1})))
doms = {d["id"] for d in R.get("domains", [])}
for e in E:
    for k in ("id", "domain", "name", "title", "about", "method", "checklist", "pipeline"):
        if not e.get(k): err.append("%s: الحقل %s ناقص" % (e.get("id"), k))
    if e.get("domain") not in doms: err.append("%s: ميدان غير معروف %s" % (e["id"], e.get("domain")))
    for p in e.get("pipeline", []):
        if p not in R.get("pipeline_names", {}): err.append("%s: مرحلة غير معروفة %s" % (e["id"], p))
    for t in e.get("tools", []):
        if not os.path.exists(os.path.join(ROOT, "tools", t)): err.append("%s: الأداة tools/%s غير موجودة" % (e["id"], t))
if R.get("default") not in ids: err.append("الخبير الافتراضي غير موجود")
for d in doms:
    if not any(e.get("domain") == d for e in E): err.append("ميدان بلا خبير: " + d)
# الشمول: الأقسام
IGNORE = {"pick"}
# اسم متغير الموجّه يتغير إذا ضُغط app.js (كان v)، فيُعرف من مقارنته بـbarnamaj، وتُؤخذ المقارنات من دالته وحدها
def router(src):
    m = re.search(r'(?<![\w$.])([\w$]+)==="barnamaj"', src)
    if not m: return set()
    hits = [(x.start(), x.group(1)) for x in re.finditer(r'(?<![\w$.])%s==="([a-z-]+)"' % re.escape(m.group(1)), src)]
    k = next(i for i, h in enumerate(hits) if h[0] == m.start()); lo = hi = k
    while lo and hits[lo][0] - hits[lo - 1][0] < 3000: lo -= 1
    while hi + 1 < len(hits) and hits[hi + 1][0] - hits[hi][0] < 3000: hi += 1
    return {h[1] for h in hits[lo:hi + 1]}
routes = router(rd("app.js")) - IGNORE
if len(routes) < 60: err.append("لم تُقرأ أقسام الموجّه من app.js (قُرئ %d)؛ راجع router في هذا الفاحص" % len(routes))
cov = {s for e in E for s in e.get("sections", [])}
miss = sorted(routes - cov)
if miss: err.append("أقسام بلا خبير: " + "، ".join("#/" + r for r in miss))
bad = sorted(cov - routes - {"experts"})
if bad: warn.append("أقسام في السجل ليست في الموجّه: " + "، ".join(bad))
# الشمول: خدمات المساعد وخدمات النص
modes = set(re.findall(r'^\s{4}([a-z]+): "', rd("search.js"), re.M))
mcov = {m for e in E for m in e.get("modes", [])}
mm = sorted(modes - mcov - {"ask"})
if mm: err.append("خدمات المساعد بلا خبير: " + "، ".join(mm))
xm = re.search(r"const XMODE = (\{[^}]*\})", rd("api/edit.js"))
if xm:
    for k, v in re.findall(r'(\w+): "(\w+)"', xm.group(1)):
        if v not in ids: err.append("api/edit.js: الخدمة %s تشير إلى خبير غير موجود %s" % (k, v))
# التطابق بين JS وPython
js = subprocess.run(["node", "-e", """const X=require('./lib/experts.js'),R=require('./data/experts.json');const o={};R.experts.forEach(e=>o[e.id]=X.prompt(R,e.id,{authors:['أ','ب']}));process.stdout.write(JSON.stringify(o))"""], cwd=ROOT, capture_output=True, text=True)
py = subprocess.run([sys.executable, "tools/experts.py", "--json"], cwd=ROOT, capture_output=True, text=True)
try:
    J, P = json.loads(js.stdout), json.loads(py.stdout)
    diff = [i for i in ids if J.get(i) != P.get(i)]
    if diff: err.append("تعليمات مختلفة بين lib/experts.js وtools/experts.py: " + ", ".join(diff))
except Exception as x:
    err.append("تعذرت المطابقة: %s %s" % (x, (js.stderr or py.stderr)[:300]))
# الموجّه
CASES = [("ما حكم صيام الحامل والمرضع؟", "fatwa", "", "faqih"), ("خرّج حديث إنما الأعمال بالنيات", "hadith", "", "muhaddith"),
         ("فسّر قوله تعالى: الرحمن على العرش استوى", "tafsir", "", "mufassir"), ("أعرب: جاء زيد راكبًا", "irab", "", "nahwi"),
         ("ما الرد على شبهة أن السنة لم تدوّن إلا متأخرة؟", "ask", "", "radd"), ("ما موقف الدعوة السلفية من المشاركة السياسية والانتخابات؟", "ask", "", "manhaji"),
         ("ما معنى الإيمان بالأسماء والصفات عند أهل السنة؟", "ask", "", "aqadi"), ("لخّص كتاب رياض الصالحين", "summarize", "", "mulakhkhis"),
         ("اختبرني في أحكام الطهارة", "quiz", "", "muqawwim"), ("عندي مشكلة في الفتور عن طلب العلم", "solve", "", "murabbi"),
         ("من قائل هذا البيت وأين ورد؟", "ask", "", "azw"), ("اشرح هذه الصفحة", "explain", "sharh", "sharih"),
         ("هل هذا من الأخطاء الشائعة أم له وجه فصيح؟", "ask", "", "musawwib"), ("ما الصواب لغة في كتابة همزة القطع هنا؟", "ask", "", "musawwib"),
         ("سؤال عام عن المكتبة", "ask", "", R.get("default"))]
rt = subprocess.run(["node", "-e", """const X=require('./lib/experts.js'),R=require('./data/experts.json');const C=JSON.parse(process.argv[1]);const out=C.map(([q,m,s])=>X.route(R,{q,mode:m,section:s}).id);let ev=[];try{ev=require('./data/eval/ask-questions.json').items.map(x=>X.route(R,{q:x.q,mode:'ask'}).id)}catch(e){}process.stdout.write(JSON.stringify({out,ev}))""", json.dumps([c[:3] for c in CASES], ensure_ascii=False)], cwd=ROOT, capture_output=True, text=True)
try:
    O = json.loads(rt.stdout)
    for (q, m, s, want), got in zip(CASES, O["out"]):
        if got != want: err.append("الموجّه: «%s» ذهب إلى %s والمتوقع %s" % (q, got, want))
    # الموجّه في Python (tools/experts.py route، يستعمله موزّع الخبراء) يطابق موجّه JS في كل الحالات وأسئلة التقييم
    try: EVQ = [[x["q"], "ask", ""] for x in json.load(open(os.path.join(ROOT, "data", "eval", "ask-questions.json"), encoding="utf-8"))["items"]]
    except Exception: EVQ = []
    pr = subprocess.run([sys.executable, os.path.join(ROOT, "tools", "experts.py"), "--route"], input=json.dumps([list(c[:3]) for c in CASES] + EVQ, ensure_ascii=False), capture_output=True, text=True)
    PY = json.loads(pr.stdout or "[]")
    dif = [i for i, (a, b) in enumerate(zip(O["out"] + O["ev"], PY)) if a != b]
    if len(PY) != len(O["out"]) + len(O["ev"]) or dif:
        err.append("موجّه Python يخالف موجّه JS في %d حالة (أولها رقم %s) %s" % (len(dif), dif[:1], pr.stderr[:200]))
    # تعليمات الناقد (مرحلة critic) في Python تطابق JS لكل الخبراء
    cj = subprocess.run(["node", "-e", "const X=require('./lib/experts.js'),R=require('./data/experts.json');process.stdout.write(JSON.stringify(Object.fromEntries(R.experts.map(e=>[e.id,X.critic(R,e.id)]))))"], cwd=ROOT, capture_output=True, text=True)
    sys.path.insert(0, os.path.join(ROOT, "tools")); import experts as _XP
    CJ = json.loads(cj.stdout or "{}"); bad = [i for i, t in CJ.items() if _XP.critic(i) != t]
    if not CJ or bad: err.append("تعليمات الناقد في Python تخالف JS: %s" % (bad[:5] or "تعذر التشغيل"))
    from collections import Counter
    c = Counter(O["ev"])
    print("توزيع أسئلة التقييم (%d) على الخبراء: %s" % (len(O["ev"]), "، ".join("%s %d" % (k, v) for k, v in c.most_common())))
except Exception as x:
    err.append("تعذر فحص الموجّه: %s %s" % (x, rt.stderr[:300]))
for w in warn: print("::warning::" + w)
if err:
    print("\n".join("::error::" + x for x in err)); sys.exit(1)
print("سجل الخبراء سليم: %d خبيرًا في %d ميادين، يغطي %d قسمًا و%d خدمة للمساعد." % (len(E), len(doms), len(routes), len(modes)))
