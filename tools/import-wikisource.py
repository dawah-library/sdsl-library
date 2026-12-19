#!/usr/bin/env python3
"""استجلاب مختارات شعرية من ويكي مصدر العربية (واجهة MediaWiki العامة، بلا مفتاح ولا حساب).
الاستعمال: import-wikisource.py <معرّف الكتاب> "<العنوان>" "<صفحة المؤلف في ويكي مصدر>" "<اسم المؤلف>" [وفاة]
يجمع القصائد المرتبطة بصفحة المؤلف (قوالب {{أبيات}} فقط)، صفحة لكل قصيدة، ويسجّل الرابط والمراجعة لكل صفحة.
المخرج: data/books/<id>.json + إدخال في data/catalog.json. لا يلمس غيرهما."""
import json, os, re, sys, time, urllib.parse, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = "https://ar.wikisource.org/w/api.php"
UA = {"User-Agent": "dawahlibrary-importer/1.0 (https://dawahlibrary.org)"}
def api(**k):
    k["format"] = "json"
    for t in range(5):
        try:
            return json.load(urllib.request.urlopen(urllib.request.Request(W + "?" + urllib.parse.urlencode(k), headers=UA), timeout=30))
        except Exception:
            time.sleep(2 + t * 3)
    raise SystemExit("تعذّر الاتصال بويكي مصدر")
def verses(wt):
    out = []
    for m in re.finditer(r"\{\{أبيات\s*\|(.*?)\}\}", wt, re.S):
        for ln in m.group(1).split("\n"):
            ln = ln.strip()
            if not ln: continue
            parts = [re.sub(r"\s+", " ", re.sub(r"\[\[(?:[^\]|]*\|)?([^\]]*)\]\]|<[^>]+>|\{\{[^}]*\}\}", lambda x: x.group(1) or "", p)).strip() for p in ln.split("\\\\")]
            out.append(" … ".join(p for p in parts if p))
    if not out:  # صيغة الأسطر بفاصل ***
        for ln in wt.split("\n"):
            if "***" in ln:
                parts = [re.sub(r"\s+", " ", x).strip() for x in ln.split("***")]
                out.append(" … ".join(x for x in parts if x))
    return out
def main():
    bid, title, author_page, an = sys.argv[1:5]
    death = int(sys.argv[5]) if len(sys.argv) > 5 else None
    r = api(action="query", titles=author_page, prop="links", pllimit=500)
    links = [l["title"] for p in r["query"]["pages"].values() for l in p.get("links", []) if ":" not in l["title"]]
    pages, pl, toc = [], [], []
    for t in links:
        j = api(action="query", titles=t, prop="revisions", rvprop="content|ids", rvslots="main")
        p = next(iter(j["query"]["pages"].values()))
        if "revisions" not in p: continue
        rev = p["revisions"][0]
        if t in set(filter(None, os.environ.get('WS_SKIP', '').split('|'))): continue
        vs = verses(rev["slots"]["main"]["*"])
        if len(vs) < 3: continue
        name = re.sub(r"^.* - ", "", t)
        pages.append("# %s\n\n%s" % (name, "\n".join(vs)))
        pl.append("ويكي مصدر: %s (مراجعة %s) https://ar.wikisource.org/wiki/%s" % (t, rev["revid"], urllib.parse.quote(t.replace(" ", "_"))))
        toc.append({"t": name, "p": len(pages)})
        time.sleep(0.3)
    if not pages: sys.exit("لا قصائد")
    s = json.dumps({"id": bid, "pages": pages, "toc": toc, "pl": pl}, ensure_ascii=False, separators=(",", ":"))
    open(os.path.join(ROOT, "data", "books", bid + ".json"), "w", encoding="utf-8").write(s)
    cp = os.path.join(ROOT, "data", "catalog.json")
    cat = json.load(open(cp, encoding="utf-8"))
    aid = "ad_ws_" + bid
    ex = next((a["id"] for a in cat["authors"] if a["name"] == an), None)
    if not ex: cat["authors"].append({"id": aid, "name": an, "col": "turath", "bio": "", **({"death": death} if death else {})})
    cat["books"] = [b for b in cat["books"] if b["id"] != bid]
    cat["books"].append({"id": bid, "title": title, "authorId": ex or aid, "topicId": "t17", "col": "turath", "type": "book", "n": len(pages), "size": len(s.encode()),
        "source": "ويكي مصدر العربية (%s) — مختارات من القصائد المنشورة نصًّا هناك، لا الديوان كاملًا؛ رابط كل قصيدة ومراجعتها في صفحتها" % ("https://ar.wikisource.org/wiki/" + urllib.parse.quote(author_page.replace(" ", "_"))),
        "license": "نص مفتوح من ويكي مصدر (CC BY-SA 4.0)؛ شعر المؤلف في الملك العام", "added": time.strftime("%Y-%m-%d")})
    cat["version"] = int(time.time() * 1000)
    json.dump(cat, open(cp, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("%s: %d قصيدة" % (title, len(pages)))
main()
