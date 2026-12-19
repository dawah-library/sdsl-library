#!/usr/bin/env python3
"""نبض أقسام الموقع (طلب المدير، ٢٢ نوفمبر ٢٠٢٦): «أقسام الصفحة الرئيسية لا تتجدد بحسب مستجدات الموقع».

يحسب لكل قسم عدّاد محتواه من بياناته في المستودع (مواد الموسوعات، الخطب، الاختبارات، المختصرات…)، ويقارنه بآخر لقطة:
فإن تغيّر سُجّل «آخر تحديث» اليوم والزيادة خلال سبعة أيام. وتاريخ نشأة القسم (born) يجعل له شارة «جديد» ثلاثين يومًا.
المخرج data/pulse.json يقرؤه «الجديد في أقسام الموقع» في الرئيسية (app.js) مرتبًا بآخر تحديث.
يعمل في pulse.yml كل ست ساعات (ويُنشر الموقع إن تغيّر شيء)، ويمكن تشغيله يدويًّا: python3 tools/pulse.py
إضافة قسم جديد: سطر في SECS (المفتاح، الاسم، الرابط، الوصف، وحدة العد، دالة العد، تاريخ النشأة).
"""
import datetime, glob, json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); D = os.path.join(ROOT, "data")
TODAY = datetime.date.today().isoformat()


def jl(p, d=None):
    try: return json.load(open(os.path.join(D, p), encoding="utf-8"))
    except Exception: return d


def n_mawsua():
    I = jl("mawsua/_index.json", {}) or {}; return sum(x.get("ok", 0) for x in I.get("items", []))


def n_misbar():
    n = 0
    for f in glob.glob(os.path.join(D, "misbar", "*.json")):
        if os.path.basename(f).startswith("_"): continue
        try: b = json.load(open(f, encoding="utf-8"))
        except Exception: continue
        if b.get("ok"): n += sum(1 for q in b.get("qs", []) if not q.get("x"))
    return n


def n_quiz():
    n = 0
    for f in glob.glob(os.path.join(D, "quizzes", "*.json")):
        try: n += 1 if any(q.get("ok") for q in json.load(open(f, encoding="utf-8")).get("qs", [])) else 0
        except Exception: pass
    return n


def n_list(p, ok=False):
    L = jl(p, {}) or {}
    return sum(1 for v in L.values() if not ok or (isinstance(v, dict) and v.get("ok"))) if isinstance(L, dict) else len(L)


def n_items(p, key="items"):
    x = jl(p, {}) or {}; return len(x.get(key) or []) if isinstance(x, dict) else len(x)


def n_athar():
    x = jl("athar/_index.json", {}) or {}; return x.get("count") or len(x.get("items") or [])


def n_khutab():
    return sum(1 for x in (jl("khutab/index.json", {}) or {}).get("items", []) if (x.get("st") or "ok") not in ("draft", "x"))


def n_arts(kind):
    it = (jl("articles/index.json", {}) or {}).get("items", [])
    return sum(1 for a in it if not a.get("h") and (bool(a.get("fa")) == (kind == "fatwa")))


def n_books(col):
    C = jl("catalog.json", {}) or {}
    return sum(1 for b in C.get("books", []) if (b.get("col") or "dawah") == col and not b.get("hidden") and not b.get("demo") and (b.get("type") or "book") == "book")


def n_tala():
    return n_items("tala-riddles.json") + n_items("tala-stories.json") + n_items("tala-qasas.json")


def n_sharh():
    return sum(len(json.load(open(f, encoding="utf-8")) or {}) for f in glob.glob(os.path.join(D, "sharh", "dawah", "*.json")) if not os.path.basename(f).startswith("_"))


def n_majalla():
    return n_items("majalla.json", "issues")


def mx(*xs):
    v = [str(x)[:10] for x in xs if x]; return max(v) if v else ""


def last_list(p):
    L = jl(p, {}) or {}; return mx(*[v.get("upd") for v in L.values() if isinstance(v, dict)]) if isinstance(L, dict) else ""


def last_arts(kind):
    return mx(*[a.get("ad") for a in (jl("articles/index.json", {}) or {}).get("items", []) if not a.get("h") and a.get("col") not in ("turath", "ithra") and (bool(a.get("fa")) == (kind == "fatwa"))])


# آخر تاريخ مسجل داخل بيانات القسم (يكمل مقارنة العدّاد عند أول تشغيل ولما يتغير دون أن يتغير عدده)
LAST = {
    "mawsua": lambda: mx(*[x.get("at") for x in (jl("mawsua/_growth.json", {}) or {}).get("items", [])]),
    "khutab": lambda: mx(*[x.get("upd") for x in (jl("khutab/index.json", {}) or {}).get("items", [])]),
    "quizzes": lambda: mx(*[(json.load(open(f, encoding="utf-8")) or {}).get("at") for f in glob.glob(os.path.join(D, "quizzes", "*.json"))]),
    "summary": lambda: last_list("summ/_list.json"), "tashjir": lambda: last_list("tashjir/_list.json"),
    "kurrasat": lambda: last_list("kurrasa/_list.json"), "audio": lambda: last_list("audio/_list.json"),
    "articles": lambda: last_arts("article"), "fatawa": lambda: last_arts("fatwa"),
    "dawahbooks": lambda: mx(*[b.get("readyAt") or b.get("added") for b in (jl("catalog.json", {}) or {}).get("books", []) if (b.get("col") or "dawah") == "dawah" and not b.get("hidden")]),
}

# المفتاح، الاسم، الرابط، الوصف، وحدة العد، دالة العد، تاريخ نشأة القسم
SECS = [
    ("mawsua", "الموسوعات العلمية", "#/mawsua", "موسوعات محكمة تنمو بكتب مشايخ الدعوة وشروحهم", "مادة", n_mawsua, "2026-11-20"),
    ("misbar", "المِسبار", "#/mawsua", "اختبارات تقيس مستواك في كل علم", "سؤال", n_misbar, "2026-11-20"),
    ("khutab", "خطب الجمعة", "#/khutab", "خطب موثقة الأدلة بثلاثة نماذج ووضع إلقاء", "خطبة", n_khutab, "2026-11-21"),
    ("athar", "موسوعة آثار السلف", "#/athar", "وصايا الصحابة والتابعين بألفاظها وتخريجها", "أثر", n_athar, "2026-11-20"),
    ("sharh", "من شروح مشايخ الدعوة", "#/hadith", "فوائد الأحاديث بنص المشايخ في صفحة الحديث", "حديثًا", n_sharh, "2026-11-21"),
    ("quizzes", "اختبارات الكتب", "#/quizzes", "اختبر فهمك بثلاثة مستويات", "كتاب", n_quiz, "2026-11-07"),
    ("summary", "اختصار الكتب", "#/summary", "مختصر بألفاظ المؤلف وPDF", "كتاب", lambda: n_list("summ/_list.json"), "2026-11-07"),
    ("tashjir", "تشجير الكتب", "#/tashjir", "خرائط ذهنية للكتب", "كتاب", lambda: n_list("tashjir/_list.json", True), "2026-11-07"),
    ("kurrasat", "كراسات المكتبة", "#/kurrasat", "الكتاب في كراسة مذاكرة ومراجعة", "كراسة", lambda: n_list("kurrasa/_list.json", True), "2026-10-30"),
    ("audio", "صوتيات المكتبة", "#/audio", "استمع إلى الكتب", "كتاب", lambda: n_list("audio/_list.json"), "2026-10-30"),
    ("talaea", "الطلائع", "#/talaea", "عالم الأطفال: ألعاب وألغاز وقصص وقرآن", "مادة", n_tala, "2026-10-30"),
    ("majalla", "مجلة المكتبة", "#/majalla", "أعداد دورية من كتب المكتبة ومقالاتها", "عدد", n_majalla, "2026-11-07"),
    ("dawahbooks", "كتب مكتبة الدعوة", "#/library?c=dawah", "مؤلفات مشايخ الدعوة وتفريغاتهم", "كتاب", lambda: n_books("dawah"), "2026-10-01"),
    ("articles", "المقالات", "#/articles", "مقالات صوت السلف بالموضوع والكاتب", "مقال", lambda: n_arts("article"), "2026-10-01"),
    ("fatawa", "الفتاوى", "#/fatawa", "فتاوى مشايخ الدعوة", "فتوى", lambda: n_arts("fatwa"), "2026-10-01"),
    ("releases", "جديد الإصدارات", "#/releases", "جديد الكتب ودور النشر", "إصدار", lambda: n_items("releases.json"), "2026-10-20"),
]


def main():
    P = jl("pulse.json", {}) or {}; old = {x["k"]: x for x in P.get("items", [])}; out = []
    week = (datetime.date.today() - datetime.timedelta(days=7)).isoformat()
    for k, n, h, d, unit, fn, born in SECS:
        try: c = int(fn() or 0)
        except Exception: c = 0
        o = old.get(k) or {}; hist = [x for x in (o.get("hist") or []) if x[0] >= (datetime.date.today() - datetime.timedelta(days=30)).isoformat()]
        last = o.get("last") or born
        if c and (not hist or hist[-1][1] != c):
            if hist: last = TODAY  # تغيّر المحتوى منذ اللقطة السابقة
            hist.append([TODAY, c])
        try: last = max(last, (LAST.get(k) or (lambda: ""))() or "")[:10]
        except Exception: pass
        last = min(last, TODAY)
        base = next((x[1] for x in hist if x[0] >= week), c)
        prev = [x for x in hist if x[0] < week]
        if prev: base = prev[-1][1]
        out.append({"k": k, "n": n, "h": h, "d": d, "u": unit, "c": c, "add": max(0, c - base), "last": last, "born": o.get("born") or born, "hist": hist[-20:]})
    out.sort(key=lambda x: (x["last"], x["add"]), reverse=True)
    new = {"note": "tools/pulse.py — نبض أقسام الموقع للرئيسية", "at": TODAY, "items": out}
    if new["items"] != P.get("items"):
        json.dump(new, open(os.path.join(D, "pulse.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=0)
        print("تحدّث نبض الأقسام")
    for x in out[:8]: print(x["last"], x["n"], x["c"], "+%d" % x["add"])


if __name__ == "__main__":
    main()
