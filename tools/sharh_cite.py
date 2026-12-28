#!/usr/bin/env python3
"""ضبط عزو شرح السنة ونمطه الموحد (ق-٥٨، طلب المدير ٢٨ ديسمبر ٢٠٢٦): بلا نموذج ولا حصة.
يقيس اتفاق ألفاظ كل فائدة مع الصفحة المعزوة إليها (الكلمة النادرة أثقل)، فإن ضعف بحث في سائر مواضع شرح الحديث نفسه
وما جاورها، فإن وجد صفحة تتفق معها اتفاقًا بيّنًا صحّح العزو إليها، وإلا عدّها «تحتاج عزوًا» فتعيد tools/sharh-ai.py النظر فيها.
التشغيل: python3 tools/sharh_cite.py [--apply]  ← تقرير، ومع --apply يحفظ التصحيح في data/sharh/c."""
import glob, json, math, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
C = os.path.join(ROOT, "data", "sharh", "c")
FK = ("aqida", "fiqh", "adab", "ilm", "lugha", "balagha", "hadith")
REF = re.compile(r"\[\[([^\]\s]+:\d+)\]\]")
LOW, GOOD, GAIN = .3, .62, .3  # ما دون LOW عزوه مشكوك، ولا يُنقل إلا إلى صفحة بلغت GOOD وزادت على الأولى GAIN
NR = str.maketrans({"أ": "ا", "إ": "ا", "آ": "ا", "ٱ": "ا", "ى": "ي", "ة": "ه", "ؤ": "و", "ئ": "ي"})
STOP = set("النبي رسول الله صلي عليه وسلم الحديث كان هذا هذه ذلك التي الذي علي الي عند بين غير منه فيه عنه مشروعيه استحباب جواز وجوب بيان فضل دليل".split())
PG, WD, DF = {}, {}, {}


def page(r):
    v, p = r.rsplit(":", 1); p = int(p)
    if v not in PG:
        PG[v] = []
        for q in (os.path.join(ROOT, "vols", v + ".json"), os.path.join(ROOT, "data", "books", v + ".json")):
            if os.path.exists(q): PG[v] = json.load(open(q, encoding="utf-8")).get("pages") or []; break
    x = PG[v]; return (x[p - 1] or "") if 0 < p <= len(x) and isinstance(x[p - 1], str) else ""


def stem(w):
    w = re.sub(r"^(وال|فال|بال|كال|لل|ال|و|ف|ب|ل|ك|س)(?=.{3})", "", w)
    if len(w) > 4: w = re.sub(r"(ها|هم|هما|ات|ون|ين|ان|ه|ي|ا)$", "", w)
    return w[:4]


def words(t):
    t = re.sub(r"[\u0610-\u061a\u064b-\u065f\u0670\u0640]", "", re.sub(r"‹[^›]*›|\[\[[^\]]*\]\]", " ", t or "")).translate(NR)
    return {stem(w) for w in re.sub(r"[^ء-ي ]", " ", t).split() if len(w) > 2 and w not in STOP}


def pw(r):
    if r not in WD:
        WD[r] = words(page(r))
        for w in WD[r]: DF[w] = DF.get(w, 0) + 1
    return WD[r]


def score(a, *refs):
    """نصيب ألفاظ الفائدة الموجودة في الصفحات، موزونة بندرتها."""
    P = set().union(*[pw(r) for r in refs]) if refs else set(); n = max(len(WD), 50)
    wt = {w: math.log(1 + n / (1 + DF.get(w, 0))) for w in a}
    return sum(wt[w] for w in a if w in P) / (sum(wt.values()) or 1)


def near(refs):
    out = []
    for r in refs:
        v, p = r.rsplit(":", 1)
        for q in (int(p), int(p) + 1, int(p) - 1):
            x = "%s:%d" % (v, q)
            if q > 0 and x not in out and page(x): out.append(x)
    return out


def flat(rec):
    return [(k, i, v) for k, vs in ((rec.get("s") or {}).get("fawaid") or {}).items() if isinstance(vs, list) for i, v in enumerate(vs) if isinstance(v, str)]


def refs_ok(t):
    """العزو المعطوب «[[أ], [ب]]» و«[[أ، ب]]» يُكتب «[[أ]] [[ب]]» فيظهر للقارئ رقمًا لا رموزًا."""
    return re.sub(r"\[\[([^\]\[\s,،;؛]+:\d+(?:\]?\s*[,،;؛]\s*\[?[^\]\[\s,،;؛]+:\d+)+)\]\]", lambda m: " ".join("[[%s]]" % r for r in re.findall(r"[^\]\[\s,،;؛]+:\d+", m.group(1))), t)


def deep(o):
    if isinstance(o, str): return refs_ok(o)
    if isinstance(o, list): return [deep(x) for x in o]
    if isinstance(o, dict): return {k: deep(x) for k, x in o.items()}
    return o


def shape(rec):
    """الفائدة التي كتبها النموذج كائنًا {"fiqh": "…"} بدل نص تُرد نصًّا، فلا تظهر معطوبة للقارئ."""
    n = 0; s2 = deep(rec.get("s") or {})
    if s2 != rec.get("s"): rec["s"] = s2; n = 1
    fw = (rec.get("s") or {}).get("fawaid") or {}
    for k, vs in list(fw.items()):
        if not isinstance(vs, list): fw[k] = [vs] if isinstance(vs, str) and vs else []; n += 1; continue
        for i, v in enumerate(vs):
            if isinstance(v, dict): vs[i] = " ".join(str(x) for x in v.values() if isinstance(x, str)).strip(); n += 1
        fw[k] = [v for v in fw[k] if v]
    return n


def weak(rec, extra=()):
    """يعيد [(القسم، الترتيب، النص، أفضل موضع أو "")] للفوائد التي لا عزو لها أو عزوها لا يوافق صفحته."""
    out, cand = [], None
    for k, i, v in flat(rec):
        rf = REF.findall(v); a = words(v)
        if rf and len(a) < 4: continue  # أقصر من أن تُقاس
        s = score(a, *rf) if rf else 0
        if rf and s >= LOW: continue
        if cand is None: cand = near(list(rec.get("refs") or []) + [r for r in extra if r not in (rec.get("refs") or [])])
        b = max(((score(a, r), r) for r in cand), default=(0, ""))
        out.append((k, i, v, b[1] if len(a) >= 4 and b[0] >= GOOD and b[0] - s >= GAIN else ""))
    return out


def fix(rec, extra=()):
    """يصحح ما وُجد موضعه، ويعيد (عدد المصحح، قائمة ما بقي يحتاج عزوًا)."""
    n, rest = shape(rec), []
    if rec.get("ed"): return n, []  # ما عدّلته الإدارة بيدها لا يُمس
    for k, i, v, r in weak(rec, extra):
        if not r: rest.append((k, i, v)); continue
        t = REF.sub("", v).rstrip(); org = re.search(r"\s*‹[^›]*›\s*$", t); tail = org.group(0) if org else ""; t = t[:len(t) - len(tail)].rstrip(); dot = "." if t.endswith(".") else ""
        rec["s"]["fawaid"][k][i] = re.sub(r"\s+([.،؛])", r"\1", t.rstrip(". ")) + " [[%s]]" % r + dot + tail; n += 1
        if r not in (rec.get("refs") or []): rec.setdefault("refs", []).append(r)
    return n, rest


def need(rec):
    """ما ينقص الشرح عن النمط الموحد: مجموع الروايات عند تعددها، والفوائد، وعزو كل فائدة. فارغة = تام."""
    s = rec.get("s") or {}; out = []
    if len(rec.get("riw") or []) > 1 and not s.get("jami"): out.append("jami")
    if not flat(rec): out.append("fawaid")
    if not rec.get("chk") and weak(rec): out.append("cite")
    return out


def main():
    ap = "--apply" in sys.argv; F = sorted(glob.glob(os.path.join(C, "*.json"))); R = {f: json.load(open(f, encoding="utf-8")) for f in F}
    for D in R.values():
        for rec in D.values():
            for r in rec.get("refs") or []: pw(r)  # أوزان الندرة من كل الصفحات المستعملة
    tot = done = rest = 0; ex = []
    for f, D in R.items():
        ch = 0
        for cid, rec in D.items():
            old = {(k, i): v for k, i, v in flat(rec)}; tot += len(old); n, w = fix(rec); done += n; ch += n; rest += len(w)
            ex += [(cid, old.get((k, i)), v) for k, i, v in flat(rec) if old.get((k, i)) != v]
        if ch and ap: json.dump(D, open(f, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("فوائد %d، صُحح عزوها %d، وتحتاج نظرًا %d" % (tot, done, rest))
    if "-v" in sys.argv:
        for x in ex[::max(1, len(ex) // 14)]: print(x[0], "\n  -", x[1], "\n  +", x[2])


if __name__ == "__main__": main()
