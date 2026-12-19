#!/usr/bin/env python3
"""التحديث الدوري للدليل الشامل وصفحة التعريف (المهمة الأسبوعية guide-refresh.yml).

١. يعيد حساب «المكتبة بالأرقام» من الفهرس والملفات، فيكتبها في الدليل (docs/pipelines-guide.md، الباب الأول ٣)
   وفي data/about-live.json التي تعرضها صفحة التعريف (#/about) في مربع «المكتبة اليوم».
٢. يرصد الخدمات الجديدة في ABOUT_SECS (about.js) بتاريخ أول ظهورها، وأحدث كتب مكتبة الدعوة (حقل added)،
   فتظهر في صفحة التعريف تحت «أُضيف حديثًا».
٣. يعيد توليد ملحق (ب) «كل المهام» بالأداة tools/pipelines-appendix.py (--live يقرأ الحالة وآخر تشغيل من GitHub).
ثم تُنتج المهمة نسخة Word بالأداة tools/md2docx.js.
لا يمس مقال التعريف الذي كتبه المدير ولا نصوص الدليل اليدوية: يعيد كتابة الجداول المولَّدة وحدها.
الاستعمال: python3 tools/guide-refresh.py [--live] [--dry]
"""
import json, os, re, sys, glob, datetime, subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
GUIDE, LIVE_F = "docs/pipelines-guide.md", "data/about-live.json"
AR = str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩")
MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"]
DRY, LIVE = "--dry" in sys.argv, "--live" in sys.argv


def ar(n):
    s = "{:,}".format(n) if isinstance(n, int) else str(n)
    return s.replace(",", "٬").translate(AR)


def ardate(d):
    return "%s %s %s" % (str(d.day).translate(AR), MONTHS[d.month - 1], str(d.year).translate(AR))


def rd(p, d=None):
    try:
        return json.load(open(p, encoding="utf-8"))
    except Exception:
        return d


def count_dir(p):
    return len(os.listdir(p)) if os.path.isdir(p) else 0


def measure():
    cat = rd("data/catalog.json", {}) or {}
    books = [b for b in cat.get("books", []) if not b.get("demo")]
    sh = rd("data/shubuhat.json", {}) or {}
    ex = rd("data/experts.json", {}) or {}
    nexp = len(ex.get("experts") or [])
    return {
        "books": len(books),
        "dawah": sum(1 for b in books if b.get("col") == "dawah"),
        "turath": sum(1 for b in books if b.get("col") == "turath"),
        "pdf": sum(1 for b in books if b.get("pdf")),
        "authors": len(cat.get("authors", [])),
        "mawsua": len(glob.glob("data/mawsua/*/e/*.json")),
        "shubuhat": len(sh.get("items") or []),
        "hadith_books": count_dir("data/hadith/k"),
        "khutab": len(glob.glob("data/khutab/t/*.json")),
        "experts": nexp,
        "workflows": len(glob.glob(".github/workflows/*.yml")),
        "tools": len(glob.glob("tools/*.py")) + len(glob.glob("tools/*.js")),
        "ui": len(glob.glob("*.js")),
        "api": len(glob.glob("api/*.js")),
    }


def about_services():
    """أسماء الخدمات في ABOUT_SECS بأقسامها."""
    src = open("about.js", encoding="utf-8").read()
    out = []
    m = re.search(r"const ABOUT_SECS = (\[[\s\S]*?\n\]);", src)
    if not m:
        return out
    r = subprocess.run(["node", "-e", "const S=eval(require('fs').readFileSync(0,'utf8'));console.log(JSON.stringify(S.map(([t,L])=>[t,L.map(x=>[x[0],x[1],x[2]||''])])))"],
                       input=m.group(1), capture_output=True, text=True)
    try:
        for sec, items in json.loads(r.stdout):
            for n, d, routes in items:
                if n != "خدمات إضافية":
                    out.append({"sec": sec, "name": n, "desc": d[:220], "route": (routes.split() or [""])[0]})
    except Exception:
        pass
    return out


def git_first(name):
    """تاريخ أول إيداع أدخل اسم الخدمة في about.js (يحتاج سجلًّا كاملًا؛ في النسخة السطحية يعود فارغًا)."""
    try:
        if subprocess.run(["git", "rev-parse", "--is-shallow-repository"], capture_output=True, text=True).stdout.strip() == "true":
            return ""   # النسخة السطحية تنسب كل شيء إلى أول إيداع فيها، فلا يُعتمد تاريخها
        r = subprocess.run(["git", "log", "-S", '["%s"' % name, "--format=%as", "--reverse", "--", "about.js"], capture_output=True, text=True, timeout=120)
        return (r.stdout.split() or [""])[0]
    except Exception:
        return ""


def guide_numbers(m, today):
    rows = [
        ("مداخل الكتب في الفهرس (والمجلد مدخل)", "%s: مكتبة الدعوة %s، والمكتبة العامة %s" % (ar(m["books"]), ar(m["dawah"]), ar(m["turath"]))),
        ("كتب لها نسخة مصورة", ar(m["pdf"])),
        ("المؤلفون والجهات", ar(m["authors"])),
        ("مواد الموسوعات المحررة", ar(m["mawsua"])),
        ("بطاقات الشبهات المنشورة", ar(m["shubuhat"])),
        ("كتب الحديث في قسم الحديث", ar(m["hadith_books"])),
        ("الخبراء في سجل الخبراء", ar(m["experts"])),
        ("مهام التشغيل الآلي", ar(m["workflows"])),
        ("الأدوات الخلفية (`tools/`)", ar(m["tools"])),
        ("ملفات الواجهة", ar(m["ui"])),
        ("دوال الخادم (`api/`)", ar(m["api"])),
        ("المقالات والفتاوى والبيانات", "أكثر من ١٤٬٩٠٠ (لقطة ٢١ نوفمبر في قصة الموقع)"),
    ]
    return ("### ٣. المكتبة بالأرقام (تُحدَّث آليًّا كل أسبوع؛ آخر تحديث %s)\n| البند | العدد |\n|---|---|\n" % ardate(today)
            + "".join("| %s | %s |\n" % r for r in rows))


def main():
    today = datetime.date.today()
    iso = today.isoformat()
    m = measure()

    # ———— صفحة التعريف: الأرقام وما أُضيف حديثًا ————
    old = rd(LIVE_F, {}) or {}
    seen = dict(old.get("seen") or {})
    svcs = about_services()
    first = not seen
    for s in svcs:
        if s["name"] not in seen:
            seen[s["name"]] = git_first(s["name"]) if first else iso   # اللقطة الأولى تؤرَّخ من سجل about.js
    new_svcs = sorted([dict(s, date=seen[s["name"]]) for s in svcs if seen.get(s["name"])], key=lambda x: x["date"], reverse=True)[:8]
    cat = rd("data/catalog.json", {}) or {}
    auth = {a.get("id"): a.get("name", "") for a in cat.get("authors", [])}
    dawah = sorted([b for b in cat.get("books", []) if b.get("col") == "dawah" and not b.get("demo") and not b.get("hidden")],
                   key=lambda b: b.get("added", ""), reverse=True)
    seen_sets, new_books = set(), []
    for b in dawah:   # الكتاب متعدد المجلدات مرة واحدة
        k = b.get("set") or b["id"]
        if k in seen_sets:
            continue
        seen_sets.add(k)
        new_books.append({"id": b["id"], "title": b.get("setTitle") or b["title"], "author": auth.get(b.get("authorId"), ""), "date": b.get("added", "")})
        if len(new_books) >= 6:
            break
    live = {"note": "يولّده tools/guide-refresh.py أسبوعيًّا (guide-refresh.yml)؛ تعرضه صفحة التعريف في «المكتبة اليوم». seen: أول ظهور لكل خدمة في ABOUT_SECS.",
            "updated": iso, "numbers": m, "services": len(svcs), "new_services": new_svcs, "new_books": new_books, "seen": seen}

    # ———— الدليل: الأرقام والملحق ————
    g = open(GUIDE, encoding="utf-8").read()
    g = re.sub(r"### ٣\. المكتبة بالأرقام[^\n]*\n(?:\|[^\n]*\n)+", lambda _: guide_numbers(m, today), g, count=1)
    cmd = [sys.executable, "tools/pipelines-appendix.py"] + (["--live"] if LIVE else [])
    tbl = subprocess.run(cmd, capture_output=True, text=True).stdout
    if tbl.count("\n") > 10:
        head = "## ملحق (ب): كل المهام (%s)\nيُولَّد آليًّا كل أسبوع بالمهمة `guide-refresh.yml` (الأمر `python3 tools/pipelines-appendix.py --live`) من ملفات المهام وGitHub؛ آخر توليد %s.\n\n" % (ar(m["workflows"]), ardate(today))
        g = re.sub(r"## ملحق \(ب\)[\s\S]*$", lambda _: head + tbl, g, count=1)
    if DRY:
        print(json.dumps({k: v for k, v in live.items() if k != "seen"}, ensure_ascii=False, indent=1)[:1500])
        return
    open(GUIDE, "w", encoding="utf-8").write(g)
    with open(LIVE_F, "w", encoding="utf-8") as f:
        json.dump(live, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print("الكتب %d · الخدمات %d · الجديد منها %d · المهام %d" % (m["books"], len(svcs), len(new_svcs), m["workflows"]))


if __name__ == "__main__":
    main()
