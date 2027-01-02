#!/usr/bin/env python3
"""إثراء الأقسام من كل جديد بصياغة تناسب كل قسم (ق-٩٤، طلب المدير ١ يناير ٢٠٢٧) — docs/ithra-daim.md
tools/jadid-link.py يعرف صلة الجديد بالمادة، وهذه تقرأ موضعه وتكتب منه «زيادة» قصيرة بقلم خبير القسم (data/experts.json):
  ١) الكتابة: Gemini (النماذج الكاملة) من نص الموضع وحده، وفيها نقل بحروفه بين «». وما لا يزيد المادة شيئًا يُترك.
  ٢) الفحص الآلي: النقل بحروفه في صفحته، والآيات بلفظ المصحف، ولا حديث خارج النقل، والطول.
  ٣) مراجعة مستقلة: أيدل النص عليها؟ أتناسب القسم؟ أفيها نسبة ما لم يقله الشيخ؟ وما رُد لا يُعاد.
الناتج data/jadid/add/<قسم>.json = {"m": {المادة: [{"h": عنوان، "x": النص، "b","p","t","a","at"}]}}، ويعرضه JADID في refs.js فوق روابط الجديد.
الموسوعات لها طريقها في mawsua.py grow، وشرح السنة في hadith-dawah.py، والشبهات الجديدة في shubuhat-mine.py.
  python3 tools/ithra-write.py [--check]    والمتغير ITHRA_MAX (٨)."""
import datetime, importlib.util, json, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); ROOT = os.path.dirname(HERE); D = os.path.join(ROOT, "data")
ADD, SEEN = os.path.join(D, "jadid", "add"), os.path.join(D, "jadid", "add", "_seen.json"); TODAY = datetime.date.today().isoformat()
def jl(p, d=None):
    try: return json.load(open(p, encoding="utf-8"))
    except FileNotFoundError: return d
def jw(p, o): os.makedirs(os.path.dirname(p), exist_ok=True); json.dump(o, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=1)


# القسم ← (خبيره، ما يُكتب له، ما في المادة الآن)
def t_shubuhat(i): x = next(x for x in jl(D + "/shubuhat.json")["items"] if x["id"] == i); return x["q"], x.get("brief", "") + "\n" + json.dumps(x.get("folds") or [], ensure_ascii=False)[:5000]
def t_khutab(i): x = jl(D + "/khutab/t/%s.json" % i); return x["t"], x.get("sum", "") + "\n" + str(((x.get("models") or {}).get("1") or {}).get("body", ""))[:5000]
def t_athar(i): x = next(x for x in jl(D + "/athar/_index.json")["topics"] if x["k"] == i); return x["n"], "باب من آثار السلف"
def t_tafsir(i): return next("سورة " + re.sub(r"^سورة\s+", "", s.get("name") or s.get("t") or "") for s in jl(D + "/quran/quran.json")["suras"] if str(s.get("n") or s.get("id")) == i), "رحلة التفسير: شرح السورة مقطعًا مقطعًا"
def t_bidaya(i): x = jl(D + "/bidaya/l/%s.json" % i); return x["t"], x.get("intro", "") + "\n" + "\n".join(y.get("p", "") for y in x.get("sharh") or [])[:5000]
SECS = {"shubuhat": ("radd", "حجة أو وجه في الرد لم تذكره البطاقة: الدعوى ثم وجه الرد بدليله، بعبارة هادئة قاطعة", t_shubuhat), "khutab": ("khatib", "فقرة يقولها الخطيب: معنى واحد مؤثر بدليله، بجمل قصيرة تُلقى", t_khutab),
        "athar": ("athari", "فائدة في الباب: المعنى الذي ذكره الشيخ وصلته بهدي السلف، موجزة", t_athar), "tafsir": ("mufassir", "فائدة تفسيرية: الآية، ثم المعنى أو الهداية المستنبطة منها", t_tafsir),
        "bidaya": ("mumanhij", "توضيح للدارس المبتدئ: معنى واحد بمثال قريب من كلام الشيخ، بعبارة سهلة", t_bidaya)}

WRITE = """مادة في قسم من مكتبة الدعوة السلفية: «{t}».
ما فيها الآن (مختصرًا):
{now}

أُضيف إلى المكتبة «{bt}» للشيخ {a}، وهذا موضع منه قد يتصل بالمادة:
<<<
{src}
>>>
اكتب من هذا الموضع وحده زيادة للمادة، وشكلها في هذا القسم: {kind}.
- من ٤٠ إلى ١٣٠ كلمة، فصيحة محكمة بلا حشو ولا مبالغة، وتُنسب إلى قائلها بالاسم.
- فيها نقل واحد على الأقل من كلام الشيخ بحروفه كما في الموضع بين «»، من ٦ كلمات إلى ٤٠.
- لا معلومة ولا آية ولا حديث ولا حكم ليس في الموضع. ولا تنسب إلى الشيخ ما نقله عن غيره.
- إن كان الموضع لا يتصل بالمادة حقًّا، أو معناه مذكور فيها، فاجعل "v":"skip".
أخرج JSON وحده: {{"v":"add|skip","h":"عنوان الزيادة في ٣ إلى ٨ كلمات","x":"النص","why":""}}"""
JUDGE = """أنت مراجع أخير لزيادة تُنشر للزوار في مكتبة الدعوة السلفية. المادة: «{t}». الزيادة:
{x}

مصدرها («{bt}» للشيخ {a}):
<<<
{src}
>>>
ردها ("v":"reject") إن كان فيها ما لا يدل عليه المصدر، أو نُسب إلى الشيخ ما نقله عن غيره، أو حُذف قيد مؤثر، أو لم تتصل بالمادة، أو كُرر ما في المادة:
{now}
وما كان خطأ لغويًّا أو ركيكًا فأصلحه في "fix" ولا تمس ما بين «» و﴿ ﴾.
أخرج JSON وحده: {{"v":"ok|reject","why":"","fix":[{{"old":"","new":""}}]}}"""


def pages(b):
    pg = (jl(D + "/books/%s.json" % b) or jl(ROOT + "/vols/%s.json" % b) or {}).get("pages")
    if pg is None:  # مقال أو فتوى
        import importlib; s = importlib.util.spec_from_file_location("mine", os.path.join(HERE, "shubuhat-mine.py")); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); pg = m.art_pages(b) or []
    return pg


def source(b, p, n=3, per=6500):
    """نص الموضع: كلام الشيخ وحده إن كان الكتاب تعليقًا على متن."""
    import mawsua as M; pg = pages(b)
    e = next((x for x in M.CAT["books"] if x["id"] == b), {}); f = M.notes_of if M.note_only(e) or e.get("std") else (lambda t: t)
    return "\n".join(f(t) for t in pg[max(0, int(p or 1) - 1):int(p or 1) - 1 + n])[:per]


nz = lambda s: " ".join(re.sub(r"[^ء-ي ]", " ", re.sub("[أإآٱ]", "ا", re.sub(r"[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]", "", s or ""))).split())
def where(x, p, pg):
    """صفحة أول عبارة منقولة بين الصفحات الثلاث المقروءة: المرجع يفتح على موضع النقل لا على أول المقروء."""
    p = int(p or 1); T = [nz(t) for t in pg[p - 1:p + 2]]
    for q in re.findall(r"«([^«»]{15,})»", x):
        for w in (8, 4):  # وقد تنقسم العبارة بين صفحتين، فيُعرف أولها
            k = " ".join(nz(q).split()[:w]); h = [i for i, t in enumerate(T) if k in t]
            if len(k) >= 12 and h: return p + h[0]
    return p


def gate(r, src, Q=None):
    """ما يمنع قبول الزيادة، أو لا شيء."""
    x, h, S = str(r.get("x") or "").strip(), str(r.get("h") or "").strip(), nz(src); n = len(x.split())
    if not 30 <= n <= 170: return "الطول: %d كلمة" % n
    if not 4 <= len(h) <= 90: return "العنوان"
    L = [q for q in re.findall(r"«([^«»]+)»", x) if len(nz(q).split()) > 3]
    if not any(len(nz(q).split()) >= 6 for q in L): return "بلا نقل من كلام الشيخ"
    for q in L:
        if any(nz(z) and nz(z) not in S for z in re.split(r"\.{3}|…", q)): return "نقل ليس بحروفه في المصدر: " + q[:60]
    for v in re.findall(r"﴿([^﴾]+)﴾", x):
        if nz(v) not in S: return "آية ليست في المصدر"
        if Q and (Q[1].find(v) or {"r": 1})["r"] < .9: return "آية لا توافق المصحف"
    if re.search(r"المصدر المرفق|النص المرفق|هذا الموضع|هذه الزيادة", x): return "يتكلم عن النص لا عن المعنى"
    return ""


def todo():
    """الأزواج التي لم يُنظر فيها، من كل قسم بالدور."""
    seen = jl(SEEN, {}) or {}; by = []
    for s in SECS:
        m = (jl(D + "/jadid/%s.json" % s, {}) or {}).get("m") or {}; done = (jl(ADD + "/%s.json" % s, {}) or {}).get("m") or {}
        by.append([(s, i, x, "%s|%s|%s|%s" % (s, i, x["b"], x.get("p") or 1)) for i, L in m.items() if len(done.get(i) or []) < 5 for x in L if "%s|%s|%s|%s" % (s, i, x["b"], x.get("p") or 1) not in seen])
    out = []
    while any(by):
        for L in by:
            if L: out.append(L.pop(0))
    return out, seen


def prune():
    """ما حُجب كتابه أو حُذف يخرج مع زيادته."""
    import mawsua as M
    hid = {b["id"] for b in M.CAT["books"] if b.get("hidden")}; ids = {b["id"] for b in M.CAT["books"]} | {a["id"] for a, _ in M.art_items()}
    for s in SECS:
        p = ADD + "/%s.json" % s; o = jl(p)
        if not o: continue
        m = {i: [x for x in L if x["b"] in ids and x["b"] not in hid] for i, L in o["m"].items()}; m = {i: L for i, L in m.items() if L}
        if m != o["m"]: jw(p, dict(o, m=m))


def main():
    L, seen = todo(); print("لم يُنظر فيه:", len(L))
    if "--check" in sys.argv:
        for s, i, x, _ in L[:20]: print("-", s, SECS[s][2](i)[0][:50], "←", x["t"][:50], x.get("h", "")[:50], len(source(x["b"], x.get("p"))))
        return
    prune(); sw = (jl(D + "/switches.json", {}) or {}).get("s") or {}
    if sw.get("all_jobs") is False or sw.get("ithra_write") is False: print("موقوف من المفاتيح"); return
    import tashjir as T
    sp = lambda n, f: (lambda s: (lambda m: (s.loader.exec_module(m), m)[1])(importlib.util.module_from_spec(s)))(importlib.util.spec_from_file_location(n, os.path.join(HERE, f)))
    G, q = sp("gr", "gemini-review.py"), sp("qc", "quran-check.py"); K = q.load_quran(); Q = (q, q.Index(K, q.load_tash(K))); os.environ["AIGW_PRIMARY"] = "0"; n = ok = 0
    def ask(ex, p):
        os.environ["SDSL_EXPERT"] = ex; T._SYSI[0] = None; r = T.gemini(p)
        if r is None or T.LAST_ENG[0] != "gemini": raise RuntimeError("تعذر Gemini (حصة أو قاطع)")
        return r if isinstance(r, dict) else {}
    for s, i, x, k in L[:int(os.environ.get("ITHRA_MAX", "8"))]:
        ex, kind, f = SECS[s]; t, now = f(i); src = source(x["b"], x.get("p")); n += 1; why = ""
        if len(src) < 300: seen[k] = "لا نص في الموضع"; continue
        now += "\n" + "\n".join(y["x"] for y in ((jl(ADD + "/%s.json" % s, {}) or {}).get("m") or {}).get(i, [])); a = re.sub(r"^الشيخ\s+", "", x.get("a") or ""); c = dict(t=t, now=now[:5500], bt=x["t"], a=a, src=src)
        try:
            r = ask(ex, WRITE.format(kind=kind, **c)); why = "لا زيادة فيه: " + str(r.get("why") or "")[:160] if r.get("v") != "add" else gate(r, src, Q)
            if not why:
                j = ask("muhaqqiq", JUDGE.format(x=r["h"] + "\n" + r["x"], **c)); why = "ردته المراجعة: " + str(j.get("why") or "")[:160] if j.get("v") != "ok" else ""
                if not why: o = {"h": r["h"], "x": r["x"]}; G.apply_fixes(o, j.get("fix")); why = gate(o, src, Q)
        except RuntimeError as e: print(e); break  # يُعاد في الجولة القادمة
        seen[k] = why or "ok"; print("✓" if not why else "✗", s, t[:50], "←", x["t"][:40], why, flush=True)
        if not why: p = ADD + "/%s.json" % s; z = jl(p, {}) or {"note": "tools/ithra-write.py", "m": {}}; z["m"].setdefault(i, []).append({**o, "b": x["b"], "p": where(o["x"], x.get("p"), pages(x["b"])), "t": x["t"], "a": x.get("a"), "at": TODAY}); z["at"] = TODAY; jw(p, z); ok += 1
        jw(SEEN, seen)
    jw(SEEN, seen); print("نُظر في:", n, "ونُشر:", ok)


if __name__ == "__main__": main()
