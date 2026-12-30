#!/usr/bin/env python3
"""ناشر الموسوعات (طلب المدير ٣٠ ديسمبر ٢٠٢٦، ق-٧١): آخر حلقة في الإثراء المستمر، بلا نموذج ولا حصة — docs/ithra-daim.md
كان الجديد يُطابَق بالمسائل ويُحرَّر ويُدقَّق ثم يقف عند باب الاعتماد فلا يراه الزائر. فهذه الأداة تنشر ما اجتاز:
  auto     تحديثات المواد المنشورة (<id>.new.json): ما كتبه المحرك المجاني يُشترط له ختم مدقق Gemini بلا ملاحظة معلقة، وما دمجه Gemini
           من «مصدر جديد» يكفيه الفحص الآلي (والمادة المعاد تحريرها كلها «ترقية» تنتظر المراجعة)؛ وفي الحالين ألا يسقط من المنشور مصدر ولا قسم. والسابق يُحفظ (<id>.prev.json). وما عدّله المدير بيده (man) لا يُمس،
           والسياسة الشرعية وما كان في التكفير والحكام والقتال يبقى للمدير.
  refix    يطبق من ملاحظات المدقق تصحيحاته التي تُركت لأن النص متكرر (كل فقرة مكتوبة مرتين: في المتن وفي حقول الفقه).
  approve <id>…  نشر مواد بعينها اعتمدها المدير، بعد الفحص الآلي نفسه (تُسجل في _audit.jsonl).
  check [k]      ما يجتاز الفحص الآلي من المسودات (بلا كتابة).
  revert <id>…   يعيد المادة إلى نسختها السابقة، أو إلى المسودة إن لم تكن لها نسخة.
مفتاح الإيقاف: mawsua_publish."""
import collections, datetime, glob, hashlib, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); D = os.path.join(ROOT, "data"); M = os.path.join(D, "mawsua")
TODAY = datetime.date.today().isoformat()
def jl(p, d=None):
    try: return json.load(open(p, encoding="utf-8"))
    except Exception: return d
def jw(p, o): json.dump(o, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
_CAT = {b["id"]: b for b in (jl(os.path.join(D, "catalog.json"), {}) or {}).get("books") or []}
_ART = {a["id"]: a for a in (jl(os.path.join(D, "articles", "index.json"), {}) or {}).get("items") or []}
_GATE = set((jl(os.path.join(D, "text-gate.json"), {}) or {}).get("b") or {})
_PG, _AF = {}, {}


def norm(s):
    s = re.sub(r"[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u200b-\u200f]", "", s or "")
    s = re.sub("[أإآٱ]", "ا", s).replace("ى", "ي").replace("ة", "ه")
    return re.sub(r"\s+", " ", re.sub(r"[^\u0621-\u064A ]", " ", s)).strip()


def pages(b):
    if b not in _PG:
        P = None
        if b in _ART:
            f = _ART[b].get("f")
            if f not in _AF: _AF[f] = jl(os.path.join(D, "articles", "%s.json" % f), {}) or {}
            P = (_AF[f].get(b) or {}).get("pages")
        for c in (os.path.join(D, "books", b + ".json"), os.path.join(ROOT, "vols", b + ".json")):
            if P is None and os.path.exists(c): P = (jl(c, {}) or {}).get("pages")
        _PG[b] = P
    return _PG[b]


def near(s):
    """نص صفحة العزو وما يجاورها (العبارة قد تمتد إلى الصفحة التالية)."""
    P, p = pages(s.get("b", "")), s.get("p")
    return None if not P or not isinstance(p, int) or not 1 <= p <= len(P) else norm(" ".join(P[max(0, p - 2):p + 1]))


# «شرح المنهاج» وتفريغات شرح مسلم: المتن للنووي، ولا يُنسب إلى الشيخ إلا تعليقه في الحاشية (ق-٤٤)
def _notes(b): x = _CAT.get(b) or {}; return (x.get("col") or "dawah") == "dawah" and x.get("authorId") == "a2" and "ياسر برهامي" in (x.get("fnLabel") or "")
def notes(s):
    global _NOF
    if _NOF is None:
        src = open(os.path.join(ROOT, "tools", "mawsua.py"), encoding="utf-8").read(); g = {"re": re}  # الدالة نفسها بلا تحميل الوحدة وفهارسها
        exec(src[src.index("NOTE_SPLIT = "):src.index("def note_only")] + src[src.index("def notes_of"):src.index("GATE = (jl")], g); _NOF = g["notes_of"]
    P, p = pages(s["b"]) or [], s.get("p")
    return norm(_NOF(P[p - 1])) if isinstance(p, int) and 1 <= p <= len(P) else ""
_NOF = None


_Q = None
def ayat():
    global _Q
    if _Q is None:
        q = jl(os.path.join(D, "quran", "quran.json"), {"suras": []})["suras"]
        _Q = " ".join(norm(a if isinstance(a, str) else a.get("t") or a.get("text") or "") for s in q for a in s["ayat"]).replace(" ", "")
        _Q = re.sub("[اوي]", "", _Q)  # رسم المصحف يخالف الإملاء في حروف المد
    return _Q


def quotes(e):
    F = e.get("fq") or {}; L = [(q["t"], [q.get("c")]) for q in e.get("q") or []]
    for k in ("dawah", "tarjih"): L += [(x["nass"], x.get("c") or []) for x in F.get(k) or [] if x.get("nass")]
    for j in F.get("ijma") or []: L += [(x["nass"], x.get("c") or []) for x in j.get("naql") or [] if x.get("nass")]
    return L


def check(e):
    """الفحص الآلي: أسباب المنع (قائمة فارغة = اجتاز)."""
    bad, src, F = [], e.get("src") or {}, e.get("fq") or {}
    if len(e.get("lead") or "") < 40 or not e.get("s"): bad.append("مادة ناقصة")
    if F.get("misattr"): bad.append("نسبة مشكوك فيها")
    if (e.get("gx") or {}).get("v") == "reject": bad.append("ردّها المدقق")
    for s in src.values():
        b = s.get("b", "")
        if b in _GATE: bad.append("مصدر لم يكتمل تدقيقه: " + s.get("t", b)[:40])
        elif (_CAT.get(b) or {}).get("hidden"): bad.append("مصدر محجوب: " + s.get("t", b)[:40])
        elif _notes(b) and not notes(s): bad.append("كلام النووي منسوب إلى الشيخ: %s ص %s" % (s.get("t", b)[:40], s.get("p")))
        elif near(s) is None: bad.append("موضع لا يُفتح: %s ص %s" % (s.get("t", b)[:40], s.get("p")))
    tags = {c for x in e.get("s") or [] for p in x.get("p") or [] for c in p.get("c") or []}
    if tags - set(src): bad.append("عزو بلا مصدر")
    for t, cs in quotes(e):
        T = [(notes(src[c]) if _notes(src[c].get("b", "")) else near(src[c])) or "" for c in cs if c in src]; fr = [norm(f) for f in re.split(r"\.{3,}|…", t)]
        if not any(all(f in x for f in fr if len(f) > 8) for x in T): bad.append("اقتباس لا يوجد بحروفه: «%s»" % t[:50])
    for a in F.get("aqwal") or []:
        for d in a.get("adl") or []:
            if d.get("ty") != "قرآن": continue
            for f in re.split(r"\.{2,}|…", re.sub(r"\[[^\]]*\]|\([^)]*\)", "|", d.get("t") or "").replace("|", "...")):
                f = re.sub(r"^\s*(قوله|قول الله|قال الله|قال)?\s*(تعالى|سبحانه|عز وجل)?\s*[:：]?", "", f); g = re.sub("[اوي]", "", norm(f).replace(" ", ""))
                if len(g) > 8 and g not in ayat(): bad.append("آية تحتاج مراجعة: «%s»" % f.strip()[:50])
    txt = json.dumps([e.get("lead"), [p["t"] for x in e.get("s") or [] for p in x.get("p") or []]], ensure_ascii=False)
    if re.search(r"[A-Za-z\u4e00-\u9fff\u0400-\u04ff\u3040-\u30ff]{3,}", txt): bad.append("حروف أجنبية في النص")
    return list(dict.fromkeys(bad))


def tree_of(k): p = os.path.join(M, k, "_tree.json"); return p, jl(p, {"b": []})
def each(t): return (m for b in t["b"] for f in b["f"] for m in f["m"])
def ep(k, i, x=""): return os.path.join(M, k, "e", i + x + ".json")
def log(**r):
    r["at"] = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%MZ")
    with open(os.path.join(M, "_audit.jsonl"), "a", encoding="utf-8") as f: f.write(json.dumps(r, ensure_ascii=False) + "\n")


def by_gemini(eng): return str(eng or "").startswith("gemini") or str(eng or "").endswith("+gx")  # كما في gemini-review.free
def losses(old, new):
    """ما كان في المنشور وليس في التحديث: التحديث يضيف ولا يُسقط."""
    a = {(s.get("b"), s.get("p")) for s in (old.get("src") or {}).values()}; b = {(s.get("b"), s.get("p")) for s in (new.get("src") or {}).values()}
    L = []
    if a - b: L.append("مصادر سقطت: %d" % len(a - b))
    if {x.get("h") for x in old.get("s") or []} - {x.get("h") for x in new.get("s") or []}: L.append("أقسام سقطت")
    n = lambda e: sum(len(p["t"]) for x in e.get("s") or [] for p in x.get("p") or [])
    if n(new) < 0.9 * n(old): L.append("نص أقصر من المنشور")
    return L


NOTE_RX = re.compile(r"^«(.{4,119}?)» ← «(.{1,119}?)» \((.*)\) — النص متكرر فلم يُبدل آليًّا$", re.S)
def sig(o):  # بصمة gemini-review.py نفسها: التصويب المعتمد لا يعيد المادة إلى دور المدقق
    x = {k: v for k, v in o.items() if k not in ("gx", "ok", "okAt", "hist", "chg", "warn", "st", "at")}
    return hashlib.md5(json.dumps(x, ensure_ascii=False, sort_keys=True).encode()).hexdigest()[:12]
def small(old, new): return len(new) <= 1.6 * len(old) + 25  # تصويب لفظ أو عزو، لا زيادة كلام في كل موضع يتكرر فيه
def refix(dry=False):
    n = f = 0
    for p in sorted(glob.glob(os.path.join(M, "*", "e", "*.new.json"))):
        o = jl(p) or {}; c = o.get("chg") or {}; left = []; ok_sig = (o.get("gx") or {}).get("sig") == sig(o)
        for g in c.get("gnote") or []:
            m = NOTE_RX.match(str(g)); old, new = (m.group(1), m.group(2)) if m else ("", "")
            if not m or not small(old, new) or re.match(r"^[\[(][^\])]*[\])]$", old): left.append(g); continue
            hit = [0]
            def walk(x, top=False):
                if isinstance(x, str): hit[0] += x.count(old); return x.replace(old, new)
                if isinstance(x, list): return [walk(y) for y in x]
                return {k: v if top and k in ("gx", "hist", "chg", "src", "id", "eng", "built", "sig") else walk(v) for k, v in x.items()} if isinstance(x, dict) else x
            if new in json.dumps(o, ensure_ascii=False) and old in new: left.append(g); continue  # طُبق من قبل
            z = walk(o, True); keep = check(z) and not check(o)  # تصحيح يفسد نقلًا حرفيًّا أو آية يُرد
            if not hit[0] or keep: left.append(g); continue
            o = z; (o["chg"].setdefault("fix", [])).append("«%s» ← «%s» (%s)" % (old, new, m.group(3))); n += 1
        if left != (c.get("gnote") or []):
            o["chg"]["gnote"] = left; f += 1
            if ok_sig: o["gx"]["sig"] = sig(o)
            if not dry: jw(p, o)
    print("طُبق %d تصحيحًا متكررًا في %d مادة" % (n, f))


HOLD = re.compile("تكفير|كفر (?:الحاكم|من لم يحكم)|الخروج على|عزل (?:الحاكم|الإمام|الولاة)|الديمقراطي|الانتخاب|البرلمان|المظاهرات|الجهاد|الردة|المرتد|الاغتيال|العمليات")
def auto(cap=30, dry=False):
    why, done = collections.Counter(), []
    for tp in sorted(glob.glob(os.path.join(M, "*", "_tree.json"))):
        k = os.path.basename(os.path.dirname(tp)); t = jl(tp); ch = False
        for m in each(t):
            np = ep(k, m["id"], ".new"); old = jl(ep(k, m["id"])) if m.get("ok") else None
            if len(done) >= cap or not old or not old.get("ok") or not os.path.exists(np): continue
            N = jl(np) or {}; g, c = N.get("gx") or {}, N.get("chg") or {}
            r = "عدّلها المدير بيده" if old.get("man") else "حساسة تبقى للمدير" if k == "siyasa" or HOLD.search(m["t"]) else "تنتظر المدقق" if g.get("v") not in ("ok", "fix") and not (by_gemini(N.get("eng")) and str(c.get("why") or "").startswith("مصدر جديد")) else "ملاحظات معلقة للمراجعة" if c.get("gnote") else ""
            if not r: L = check(N) or losses(old, N); r = re.split(r"[:«]", L[0])[0].strip() if L else ""
            if r: why[r] += 1; continue
            done.append((k, m["id"], m["t"]))
            if dry: continue
            N.update(ok=1, okAt=TODAY, okBy="auto"); jw(ep(k, m["id"], ".prev"), old); jw(ep(k, m["id"]), N); os.remove(np)
            m.pop("rev", None); m["v"] = N.get("v") or m.get("v"); ch = True; log(id=m["id"], mawsua=k, stage="publish", agent="mawsua_publish auto", result="pass", note="تحديث: " + str(c.get("why") or "")[:160])
        if ch: jw(tp, t)
    print("نُشر %d تحديثًا%s" % (len(done), " (تجربة)" if dry else "")); [print("  ✓", *x) for x in done]
    print("بقي:", "، ".join("%s %d" % x for x in why.most_common()) or "لا شيء"); return done


def counts():
    """أعداد المنشور في صفحة الموسوعات (_index.json)، وما يظهر للزائر من آخر التحديثات."""
    p = os.path.join(M, "_index.json"); I = jl(p); OKS = set()
    if not I: return
    for x in I.get("items") or []:
        ms = list(each(tree_of(x["k"])[1])); x.update(m=len(ms), e=sum(1 for m in ms if m.get("e")), ok=sum(1 for m in ms if m.get("ok")), rev=sum(1 for m in ms if m.get("rev"))); OKS |= {m["id"] for m in ms if m.get("e") and m.get("ok")}
    for x in I.get("recent") or []: x["ok"] = 1 if x.get("id") in OKS else 0
    jw(p, I)


def approve(ids, note):
    n = 0
    for i in ids:
        k = i.split("-")[0]; e = jl(ep(k, i)); L = check(e) if e else ["لا توجد"]
        if L: print("  ✗", i, L[:3]); continue
        tp, t = tree_of(k); e.update(ok=1, okAt=TODAY); jw(ep(k, i), e)
        for m in each(t):
            if m["id"] == i: m["ok"] = 1
        jw(tp, t); n += 1; log(id=i, mawsua=k, stage="publish", agent="claude", result="pass", note=note)
    print("اعتُمد %d من %d" % (n, len(ids)))


def revert(ids):
    for i in ids:
        k = i.split("-")[0]; tp, t = tree_of(k); pv = jl(ep(k, i, ".prev")); e = pv if pv and pv.get("ok") else dict(jl(ep(k, i)), ok=0)
        jw(ep(k, i), e)
        for m in each(t):
            if m["id"] == i: m["ok"] = e.get("ok") or 0
        jw(tp, t); log(id=i, mawsua=k, stage="revert", agent="mawsua_publish", result="ok", note=""); print("  ↩", i)


def main():
    a = sys.argv[1:] or ["check"]
    if a[0] == "auto": auto(int(os.environ.get("PUB_MAX", "30")), "--dry" in a)
    elif a[0] == "refix": refix("--dry" in a)
    elif a[0] == "approve": approve([x for x in a[1:] if not x.startswith("--")], os.environ.get("NOTE", "اعتماد المدير"))
    elif a[0] == "revert": revert(a[1:])
    else:
        for tp in sorted(glob.glob(os.path.join(M, "*", "_tree.json"))):
            k = os.path.basename(os.path.dirname(tp)); C = collections.Counter(); ok = []
            if len(a) > 1 and k not in a[1:]: continue
            for m in each(jl(tp)):
                e = jl(ep(k, m["id"])) if m.get("e") and not m.get("ok") else None
                if not e: continue
                L = check(e); C.update({re.split(r"[:«]", x)[0].strip() for x in L}); ok += [] if L else [m["id"]]
            print(k, "يجتاز", len(ok), dict(C)); print("   ", " ".join(ok))
    if a[0] in ("auto", "approve", "revert") and "--dry" not in a: counts()


if __name__ == "__main__": main()
