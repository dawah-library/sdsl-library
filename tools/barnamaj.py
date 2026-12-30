#!/usr/bin/env python3
"""البرامج الدراسية (barnamaj.js، #/barnamaj): برنامج ← مقررات ← دروس، على نمط البرامج التأسيسية المنظمة.
يُبنى البرنامج من مصدره الواحد بلا نموذج ولا حصة: مقررات «البداية» هي أجزاء data/bidaya/plan.json، ودروسها بطاقات
data/bidaya/l/<id>.json نفسها (تُقرأ في الواجهة عند الدراسة، فأي تصحيح للبطاقة يظهر في البرنامج فورًا). وهذا الملف يحسب
فهرس البرنامج: المقررات ودروسها، وعدد الفقرات والأسئلة، والمدة التقديرية بالساعات، ويكتب data/barnamaj/<id>.json.
والاعتماد من data/bidaya/index.json (st=ok) يُقرأ في الواجهة، فلا يرى الزائر إلا المعتمد، والمشرف يرى المسودات.
التشغيل: python3 tools/barnamaj.py  (أو --check للفحص في CI بلا كتابة).
"""
import json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
B = os.path.join(ROOT, "data", "bidaya")
OUT = os.path.join(ROOT, "data", "barnamaj")
WPM = 110  # قراءة متأنية لنص علمي

def jl(p, d=None):
    try:
        return json.load(open(p, encoding="utf-8"))
    except Exception:
        return d

def words(*xs):
    return sum(len(re.findall(r"\S+", str(x or ""))) for x in xs)

def minutes(L):
    """تقدير زمن الدرس: القراءة بـ WPM، ودقيقة ونصف لكل سؤال، وخمس دقائق للنشاط التطبيقي."""
    w = words(L.get("intro"), *(n.get("t") for n in L.get("nusus") or []), *(s.get("p") for s in L.get("sharh") or []),
              L.get("qissa"), *(L.get("fawaid") or []), *(L.get("bina") or []))
    return round(w / WPM + 1.5 * len(L.get("qs") or []) + (5 if L.get("nashat") else 0))

def bidaya():
    global DUP, BOOKS, L2
    DUP = (jl(os.path.join(B, "merge.json")) or {}).get("dup") or {}
    BOOKS = {b["id"]: b for b in (jl(os.path.join(ROOT, "data", "catalog.json")) or {}).get("books", []) if b["id"] in {d.get("b") for d in DUP.values()}}
    L2 = (jl(os.path.join(B, "level2.json")) or {}).get("lessons") or []
    P = jl(os.path.join(B, "plan.json"))
    courses = []
    for i, pt in enumerate(P["parts"], 1):
        ls = []
        for x in pt["lessons"]:
            L = jl(os.path.join(B, "l", x["id"] + ".json"))
            if not L:
                d = DUP.get(x["id"]); bk = BOOKS.get((d or {}).get("b"))
                if d and bk and not bk.get("hidden"):  # يغطيه الكتاب الرسمي: درس قراءة من صفحاته، يظهر تلقائيًّا متى نُشر الكتاب
                    q2 = next((u.get("q") for u in L2 if u.get("id") == d.get("id")), d["p"])
                    ls.append({"id": x["id"], "t": x["t"], "u": x["u"], "m": 3 * (q2 - d["p"] + 1), "n": 0, "q": 0, "rd": {"b": d["b"], "p": d["p"], "q": q2, "bt": bk.get("title", "")}})
                else:
                    ls.append({"id": x["id"], "t": x["t"], "u": x["u"], "m": 0, "n": 0, "q": 0, "na": 1})  # لم تُصغ بطاقته بعد
                continue
            q = [y for y in L.get("qs") or [] if y.get("k") in ("tf", "mcq")]
            ls.append({"id": x["id"], "t": L.get("t") or x["t"], "u": x["u"], "m": minutes(L), "n": len(L.get("sharh") or []), "q": len(q)})
        m = sum(x["m"] for x in ls)
        courses.append({"id": "bidaya-%d" % i, "n": i, "t": pt["t"].split(":", 1)[-1].strip() if ":" in pt["t"] else "المرحلة %s: العقيدة والتفسير والحديث والفقه والسيرة والآداب" % ["الأولى", "الثانية", "الثالثة", "الرابعة"][min(i, 4) - 1], "part": pt["t"], "age": pt.get("age", ""),
                        "units": sorted({x["u"] for x in ls}, key=list(P["units"]).index), "lessons": ls,
                        "h": [max(1, round(m * 0.8 / 60)), max(2, round(m * 1.25 / 60))], "np": sum(x["n"] for x in ls), "nq": sum(x["q"] for x in ls)})
    tm = sum(sum(x["m"] for x in c["lessons"]) for c in courses)
    return {
        "id": "bidaya", "v": 1, "at": "",
        "t": "البداية", "sub": "برنامج تأسيسي في العلم الشرعي للشباب",
        "desc": "برنامج متدرج لمن يبدأ طلب العلم الشرعي: يبني عندك صورة كلية منظمة لأبواب الدين، من العقيدة والتفسير والحديث والفقه، إلى سير القدوات والآداب وقضايا الشباب والدعوة، بنصوص كتب مشايخ الدعوة السلفية وألفاظها، ودرس بعد درس على مهل.",
        "who": {"aud": "الشباب من ١٥ إلى ٢٠ سنة، وكل مبتدئ في طلب العلم الشرعي", "req": "لا شرط", "how": "تعلم ذاتي على الموقع، في أي وقت، مع مراجعة متباعدة", "src": "دروس مبنية من نصوص كتب الدعوة ومقالاتها، تراجعها الإدارة قبل ظهورها"},
        "goals": {
            "m": ["يعرف أصول اعتقاد أهل السنة والجماعة ومصادر التلقي عندهم بأدلتها.",
                  "يفهم معاني سور مختارة من القرآن ويستخرج هداياتها.",
                  "يعرف أحكام ما يلزمه من الطهارة والصلاة والصيام وسائر ما لا يسعه جهله.",
                  "يعرف سير الأنبياء والصحابة والسلف القدوات، وصحيح القصص النبوي.",
                  "يعرف منهج الدعوة السلفية في العلم والعمل والإصلاح، وموقفها من القضايا المعاصرة."],
            "s": ["يقرأ النص الشرعي ويستخرج منه الفائدة والحكم.",
                  "يرد إلى المصدر: يفتح موضع النقل في كتابه ويتحقق منه.",
                  "يطبّق ما تعلمه في نشاط عملي بعد كل درس."],
            "v": ["يزداد تعظيمًا لله وحبًّا لنبيه ﷺ وتمسكًا بالسنة.",
                  "يعتز بانتمائه إلى أهل السنة، ويحمل همّ الدعوة والإصلاح على بصيرة."]},
        "pass": {"lesson": 0.6, "final": 0.6, "fmin": 10, "fmax": 15},
        "courses": courses,
        "stat": {"c": len(courses), "l": sum(len(c["lessons"]) for c in courses), "p": sum(c["np"] for c in courses), "h": [max(1, round(tm * 0.8 / 60)), max(2, round(tm * 1.25 / 60))]},
        "cert": "شهادة من مكتبة الدعوة السلفية لكل مقرر تجتاز اختباره النهائي، وشهادة البرنامج إذا اجتزت المقررات كلها؛ بتاريخين هجري وميلادي، ورمز تحقق.",
    }

def main():
    os.makedirs(OUT, exist_ok=True)
    p = bidaya()
    ok = True
    for c in p["courses"]:
        for x in c["lessons"]:
            pass
    few = [x["id"] for c in p["courses"] for x in c["lessons"] if not x.get("na") and x["q"] < 3]
    if few:
        print("دروس بسؤالين فقط (يُشترط فيها الاثنان):", len(few))
    s = p["stat"]
    print("البرنامج «%s»: %d مقررات، %d درسًا، %d فقرة، %d–%d ساعة" % (p["t"], s["c"], s["l"], s["p"], s["h"][0], s["h"][1]))
    old = jl(os.path.join(OUT, "bidaya.json"), {})
    p["at"] = old.get("at", "") if {k: v for k, v in old.items() if k != "at"} == {k: v for k, v in p.items() if k != "at"} else __import__("datetime").date.today().isoformat()
    if "--check" in sys.argv:
        if {k: v for k, v in old.items() if k != "at"} != {k: v for k, v in p.items() if k != "at"}:
            print("data/barnamaj/bidaya.json قديم: شغّل python3 tools/barnamaj.py"); sys.exit(1)
        return
    json.dump(p, open(os.path.join(OUT, "bidaya.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    json.dump({"items": [{"id": p["id"], "t": p["t"], "sub": p["sub"], "stat": p["stat"]}]}, open(os.path.join(OUT, "_list.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))

if __name__ == "__main__":
    main()
