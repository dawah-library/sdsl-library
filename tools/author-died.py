#!/usr/bin/env python3
"""سنوات وفاة المؤلفين الناقصة في الفهرس، من turath.io (بلا نموذج).
لا يُطابَق الاسم وحده: يُؤخذ رقم كتاب المؤلف عندنا في turath.io، ومنه مؤلفه وسنة وفاته، ثم يُشترط أن يشترك الاسمان في كلمة مميزة.
ما لم يثبت (مؤلفان معًا، أو اسم مخالف، أو لا سنة عندهم) يبقى بلا سنة ويُكتب في data/qa/authors-died.json للمراجعة. لا يغيّر سنة قائمة.
الاستعمال: python3 tools/author-died.py [--apply] [ملف data-v3.json محفوظ]"""
import collections, json, os, re, sys, time, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P = os.path.join(ROOT, "data", "catalog.json")
STOP = set("ابن ابو ابي بن محمد احمد عبد الله الرحمن الدين علي الامام الشيخ الحسن الحسين ابراهيم".split())
NOT = {"ta_awfi"}  # النسبة واحدة والرجلان مختلفان (روجع يدويًّا)
# كتبهم من غير turath.io، أو اسمهم فيه بصيغة أخرى: رقم المؤلف في turath.io يُثبَّت هنا، وسنته تُقرأ منه (روجعت يدويًّا)
FIX = {"ta_ibnuthaymin": "ابن عثيمين", "iw_ابوبكراحمدبنالحسينبنعليا": "أبو بكر البيهقي", "iw_موفقالدينعبداللهبناحمدبن": "ابن قدامة", "iw_احمدبنعبدالحليمبنتيميةال": "ابن تيمية"}
def words(s):
    s = re.sub("[\u064b-\u0652]", "", s or ""); s = re.sub("[أإآ]", "ا", s).replace("ى", "ي").replace("ة", "ه")
    return [w for w in re.findall("[\u0621-\u064a]+", s)]
def same(a, b):
    a, b = words(a), words(b); x = (set(a) & set(b)) - STOP
    return bool(x) or (len(a) > 1 and a == b)
def main():
    f = [x for x in sys.argv[1:] if not x.startswith("--")]
    d = json.load(open(f[0], encoding="utf-8")) if f else json.loads(urllib.request.urlopen(urllib.request.Request("https://files.turath.io/data-v3.json", headers={"User-Agent": "Mozilla/5.0 (compatible; DawahLibraryBot/1.0; +https://dawahlibrary.org)"}), timeout=60).read())
    cat = json.load(open(P, encoding="utf-8")); tid = collections.defaultdict(collections.Counter)
    for b in cat["books"]:
        m = re.search(r"(?:الكتاب|turath\.io/book/)\s*(\d+)", str(b.get("source")) + " " + str(b.get("license"))); t = (b.get("pdfSrc") or {}).get("tio") or (m and m.group(1))
        x = d["books"].get(str(t)) if t else None
        if x: tid[b.get("authorId")][str(x.get("author_id"))] += 1
    done, left = [], []
    for a in cat["authors"]:
        if a.get("died") or a.get("mergedInto") or a.get("col") == "dawah": continue
        hits = {}
        for t in tid.get(a["id"], {}):
            z = d["authors"].get(t) or {}
            if z.get("death") and int(z["death"]) > 0 and same(a["name"], z["name"]): hits[int(z["death"])] = (t, z["name"])
        if a["id"] in FIX: hits = {int(z["death"]): (t, z["name"]) for t, z in d["authors"].items() if z.get("death") and words(z["name"]) == words(FIX[a["id"]])}
        if a["id"] in NOT: hits = {}
        if len(hits) == 1 and "وابنه" not in a["name"]:
            y, (t, n) = next(iter(hits.items())); a["died"] = y; done.append({"id": a["id"], "name": a["name"], "died": y, "turath": int(t), "tname": n})
        elif a["id"] in {b.get("authorId") for b in cat["books"] if not b.get("hidden")}:
            left.append({"id": a["id"], "name": a["name"], "seen": [[(d["authors"].get(t) or {}).get("name"), (d["authors"].get(t) or {}).get("death")] for t in tid.get(a["id"], {})]})
    print("ثبتت سنة %d، وبقي %d" % (len(done), len(left)))
    for x in done: print(" ", x["name"], "←", x["tname"], x["died"])
    print("بقي:", "، ".join(x["name"] for x in left))
    if "--apply" in sys.argv and done:
        cat["version"] = int(time.time() * 1000); json.dump(cat, open(P, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        q = os.path.join(ROOT, "data", "qa", "authors-died.json"); ids = {x["id"] for x in done}
        if os.path.exists(q): done = [x for x in json.load(open(q, encoding="utf-8"))["done"] if x["id"] not in ids] + done
        json.dump({"src": "turath.io data-v3", "done": done, "left": left}, open(os.path.join(ROOT, "data", "qa", "authors-died.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
main()
