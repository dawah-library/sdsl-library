#!/usr/bin/env python3
"""تمييز كلام المباركفوري في «شرح الرحيق المختوم» من كلام الشيخ ياسر برهامي، بلا نموذج ولا حصة.

الكتاب المطبوع يلوّن كلام صاحب الرحيق ويصدّره بـ«قال المصنف». والنسخة النصية فقدت اللون، فصار الكلامان شيئًا واحدًا.
تُقابل الأداة كل فقرة بنص «الرحيق المختوم» نفسه (تراث ٩٨٢٠):
  - ما كان من كلام المصنف يُعلَّم بعلامة المتن (%%) فيظهر غليظًا بلون المتن، وكلام الشيخ بعده بالخط المعتاد.
  - الكلمة المفردة التي أخطأت القراءة الآلية فيها داخل كلام المصنف تُرد إلى لفظ الكتاب إذا وافق ما قبلها وما بعدها.
  - حواشي آخر الصفحة تُفصل بخطها (______) على معيار الكتب.
  - عنوان الصفحة الجاري ورقمها يُخرجان من النص.
كلام الشيخ وحواشيه لا تُمس. والأداة ثابتة: تشغيلها مرة أخرى لا يغيّر شيئًا، فتعمل بعد كل مراجعة للصفحات.

python3 tools/rahiq_matn.py [--check] [--src ملف.json] [rahiq-v01 ...]
"""
import collections, difflib, json, os, re, sys, time, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(ROOT, "tools"))
from burhami_align import norm  # noqa: E402
SRC = "https://files.turath.io/books-v3/9820.json"; REPORT = "data/rahiq-report.json"
TOK = re.compile(r"[ء-ْٰٱ]+"); Q = re.compile(r"^\s*(?:ثم\s+)?(?:وقال|قال|يقول)\s+المصن?[فئ]")
HEAD = re.compile(r"^\s*شرح الر\S+ ا\S+\s*[-–—]\s*الج\S+ ال\S+\s*$|^\s*[\d٠-٩]{1,3}\s*$")


def source(path=None):
    d = json.load(open(path, encoding="utf-8")) if path else json.loads(urllib.request.urlopen(urllib.request.Request(SRC, headers={"User-Agent": "sdsl-library"}), timeout=60).read())
    t = " ".join(re.sub(r"<[^>]+>", " ", x["text"]) for x in d["pages"])
    return re.sub(r"\(\s*[\d٠-٩¬]+\s*\)|[¬]", " ", t.replace("ﷺ", " صلى الله عليه وسلم "))


class Src:
    def __init__(s, text):
        s.raw, s.w = [], []
        for m in TOK.finditer(text):
            n = norm(m.group(0))
            if len(n) == 1: s.raw.append(m.group(0)); s.w.append(n[0])
        s.v = set(s.w); s.g = collections.defaultdict(list)
        for i in range(len(s.w) - 2): s.g[tuple(s.w[i:i + 3])].append(i)

    def cover(s, line):
        w = norm(line); hit = set()
        for j in range(len(w) - 2):
            if tuple(w[j:j + 3]) in s.g: hit |= {j, j + 1, j + 2}
        return len(w), len(hit) / max(1, len(w))


def fix(S, line, log):
    """رد الكلمة المفردة المصحفة إلى لفظ الكتاب: بين كلمتين موافقتين من كل جهة، وقريبة الرسم."""
    T = [(m.start(), m.end(), n[0]) for m in TOK.finditer(line) for n in [norm(m.group(0))] if len(n) == 1]; w = [t[2] for t in T]; out, z = "", 0
    for i in range(len(w)):
        a, b = w[max(0, i - 2):i], w[i + 1:i + 3]
        if len(a) < 2 or len(b) < 2: continue
        c = {(S.raw[p + 2], S.w[p + 2]) for p in S.g2.get(tuple(a), ()) if S.w[p + 3:p + 5] == b}
        if len({x[1] for x in c}) != 1: continue
        r, n = next(iter(c))
        if n == w[i] or {n, w[i]} <= SMALL or difflib.SequenceMatcher(None, n, w[i]).ratio() < .5 or re.search(r"\d", n): continue
        k = "%s>%s" % (w[i], n)
        if k in WORDS["no"] or (k not in WORDS["ok"] and (w[i] in S.v or n.replace("ا", "").replace("ي", "") == w[i].replace("ا", "").replace("ي", ""))): continue  # لفظ صحيح لم يُراجع: يبقى
        cur = line[T[i][0]:T[i][1]]; log.append((cur, r, " ".join(a + ["[%s]" % w[i]] + b))); out += line[z:T[i][0]] + re.sub(r"[ً-ْ]", "", r); z = T[i][1]
    return out + line[z:]


WORDS = json.load(open(os.path.join(ROOT, "data/rahiq-words.json"), encoding="utf-8"))
SMALL = {"و", "ف", "من", "عن", "في", "الي", "علي", "ان", "ما", "لا", "قد", "او", "ثم"}


def page(S, p, op, log):
    """فقرات الصفحة: يعيد النص وهل بقي كلام المصنف مفتوحًا إلى الصفحة التالية."""
    L = p.split("\n"); out = []; n = 0
    for k, l in enumerate(L):
        raw = l; l = re.sub(r"^\s*%%\s*", "", l)
        if (k < 2 or k >= len(L) - 2) and HEAD.match(l): continue
        if not l.strip(): out.append(raw); continue
        c, v = S.cover(l)
        if re.match(r"^\s*(?:\([\d٠-٩]{1,3}\)|_{4,})", l) and k and not (op and c >= 8 and v >= .55): out.append(raw); continue
        q = bool(Q.match(l)); sheikh = re.match(r"^\s*(?:و|ف)?قوله", l)
        m = q or (op and not sheikh and (v >= .5 or c < 9 or (v >= .25 and re.match(r"^\s*(?:\(\S{1,2}\)|[\d٠-٩]+\s*[-–.])", l)))) or (c >= 12 and v >= .85 and not sheikh and not re.match(r"^\s*[﴿«]", l) and (")" in l[-4:] or (c >= 20 and v >= .9)))
        if not m: op = op and c < 3; out.append(l if raw == l else l); continue
        # ما بعد القوس الخاتم من كلام الشيخ في السطر نفسه يُفصل
        d, e = 0 if q else 1, len(l)
        for x in re.finditer(r"[()]", l):
            if re.match(r"\([\d٠-٩]{1,3}\)", l[x.start():]) or re.search(r"\([\d٠-٩]{1,3}$", l[:x.start()]): continue
            d += 1 if x.group(0) == "(" else -1
            if d <= 0: e = x.end(); break
        else: d = max(d, 1)
        e += re.match(r"(?:\s*\([\d٠-٩]{1,3}\))?[\s.؛،:]*", l[e:]).end(); rest = l[e:]
        if d <= 0 and len(norm(rest)) >= 4 and S.cover(rest)[1] < .6: out.append("%% " + fix(S, l[:e].rstrip(), log)); out.append(rest.strip()); op = False
        else: out.append("%% " + fix(S, l, log)); op = d > 0 or (len(norm(rest)) >= 4)
        n += 1
    k = len(out)
    while k and re.match(r"^\s*\([\d٠-٩]{1,3}\)", out[k - 1]): k -= 1
    if 0 < k < len(out) and not any(re.match(r"^\s*_{4,}", x) for x in out): out.insert(k, "______")  # الحواشي بعد خطها، على معيار الكتب
    return "\n".join(out), op, n


META = {"rahiq-v": {"matn": "الرحيق المختوم", "matnA": "صفي الرحمن المباركفوري", "source": "نسخة مصفوفة من كتاب «شرح الرحيق المختوم» للشيخ ياسر برهامي؛ يُقابل نصها على مصورتها، وكلام صاحب الرحيق مميَّز بمقابلته على كتابه، والترقيم ترقيم هذه النسخة."},
        "madar-v": {"matn": "منار السبيل في شرح الدليل", "matnA": "إبراهيم بن ضويان"}}


def meta():
    """اسم المتن المشروح في الفهرس: به يميز المراجع الآلي المتن من الشرح، ويظهر بيانه للقارئ."""
    f = "data/catalog.json"; c = json.load(open(f, encoding="utf-8")); n = 0
    for b in c["books"]:
        new = next((m for k, m in META.items() if b["id"].startswith(k)), None)
        if new and b.get("matn") != new["matn"]: b.update(new); n += 1
    if n: c["version"] = int(time.time() * 1000); json.dump(c, open(f, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("بيانات المتن في الفهرس: حُدّث %d" % n)


def main():
    a = sys.argv[1:]; check = "--check" in a; sp = a[a.index("--src") + 1] if "--src" in a else None
    os.chdir(ROOT)
    if not check: meta()
    S = Src(source(sp)); S.g2 = collections.defaultdict(list)
    for i in range(len(S.w) - 4): S.g2[(S.w[i], S.w[i + 1])].append(i)
    cat = {b["id"]: b for b in json.load(open("data/catalog.json", encoding="utf-8"))["books"]}; rep = {}
    for bid in [x for x in a if x.startswith("rahiq-")] or sorted(k for k in cat if k.startswith("rahiq-v")):
        f = "data/books/%s.json" % bid
        if not os.path.exists(f): continue
        b = json.load(open(f, encoding="utf-8")); op, log, nm, ch = False, [], 0, 0
        for i, p in enumerate(b["pages"]):
            t, op, n = page(S, p, op, log); nm += n
            g = lambda x: sum(len(norm(y)) for y in x.split("\n") if not HEAD.match(y))
            if g(t.replace("%%", "")) != g(p.replace("%%", "")): print("تُركت ص %d: عدد الكلمات تغيّر" % (i + 1)); continue
            if t != p: b["pages"][i] = t; ch += 1
        rep[bid] = {"matn": nm, "pages": ch, "fixed": len(log)}; print(bid, rep[bid])
        if "--log" in a: [print("   ", *x) for x in log]
        if ch and not check: json.dump(b, open(f, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    return rep


if __name__ == "__main__": main()
