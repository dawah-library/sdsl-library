#!/usr/bin/env python3
"""فحص data/tala-qiyam.json (لعبة «حقيبة الخير» و«قيمة الأسبوع»): البنية، وصيغ المذكر والمؤنث،
وثمانية مواقف لكل مرحلة وجنس (موقف لكل قيمة)، ومطابقة الآيات والأحاديث حرفيًّا لمصادر الموقع. يخرج بـ1 عند الخطأ."""
import json, os, re, sys
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
J = lambda p: json.load(open(os.path.join(R, "data", p), encoding="utf-8"))
D, E = J("tala-qiyam.json"), []
Q = J("quran/uthmani.json")["suras"]
AR = str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩")
stories = {x["id"] for x in J("tala-qasas.json")["items"]}
outdoor = {x["id"]: x["k"] for x in J("tala-outdoor.json")["items"]}


def gender(s, g):
    out = re.sub(r"\{([^{}|]*)\|([^{}|]*)\}", lambda m: m.group(1 if g == "b" else 2), s)
    if re.search(r"[{}|]", out): E.append("صيغة مذكر/مؤنث غير سليمة: " + s)
    return out


V = [v["id"] for v in D["values"]]
for v in D["values"]:
    q, h = v["q"], v["h"]
    many = q["b"] > q["a"]
    want = " ".join(Q[q["s"] - 1]["ayat"][i - 1].replace("۞ ", "").strip() + (" ۝" + str(i).translate(AR) if many else "") for i in range(q["a"], q["b"] + 1))
    if q["t"] != want: E.append("آية لا تطابق المصحف: " + v["id"])
    if h["t"] not in J("hadith/k/%s/%s.json" % (h["b"], h["f"])).get(h["k"], ""): E.append("حديث لا يطابق مصدره: " + v["id"])
    for s in v["story"].values():
        if s not in stories: E.append("قصة غير موجودة: " + s)
    for k, o in v["od"].items():
        if outdoor.get(o) != k: E.append("نشاط لا يناسب المرحلة: %s %s" % (k, o))
    for g in "bg":
        gender(v["ask"], g)
        for k in ("t1", "t2", "t3", "t4"): gender(v["task"][k], g)
ids = [x["id"] for x in D["items"]]
if len(set(ids)) != len(ids): E.append("معرّف مكرر")
for x in D["items"]:
    if len(x["o"]) != 3 or sorted(o["w"] for o in x["o"]) != [-2, 1, 2]: E.append("خيارات غير سليمة: " + x["id"])
    for g in ("bg" if not x["g"] else x["g"]):
        for s in [x["t"], x["fix"]] + [o[f] for o in x["o"] for f in ("t", "r")]: gender(s, g)
for k in ("t1", "t2", "t3", "t4"):
    for g in "bg":
        if sorted(x["v"] for x in D["items"] if x["k"] == k and x["g"] in ("", g)) != sorted(V): E.append("المواقف غير مكتملة: %s %s" % (k, g))
for i in J("tala-qiyam-ok.json")["ok"]:
    if i not in ids and i[2:] not in V: E.append("اعتماد لمعرّف غير موجود: " + i)
print("\n".join(E) if E else "سليم: %d قيم و%d موقفًا" % (len(V), len(ids)))
sys.exit(1 if E else 0)
