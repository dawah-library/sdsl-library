#!/usr/bin/env python3
"""نص الملف الأصلي لكتاب الإيمان (p1f08a935) من مخزن الموقع، قراءةً فقط (ق-٩٤، إذن المدير ١ يناير ٢٠٢٧).

يعمل في مهمة ops-iman-pdf.yml وحدها (رابط مؤقت بهوية المهمة، بلا مفاتيح). الناتج data/sharh/iman-pdf.json:
{"n": صفحات الملف, "digital": أفيه حروف رقمية, "fonts": {…}, "unk": {الخط: {بصمة الشكل: عددها}}, "pages": [{"b": نص الصلب, "n": [[الرقم، التعليق]]}]}
"""
import collections, json, os, shutil, sys, tempfile, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(ROOT, "tools"))
import burhami_pdf as B
BID, OUT = "p1f08a935", os.path.join(ROOT, "data", "sharh", "iman-pdf.json")


def oidc(path):
    E = os.environ; g = lambda u, t: json.loads(urllib.request.urlopen(urllib.request.Request(u, headers={"Authorization": "Bearer " + t, "User-Agent": "sdsl-bot"}), timeout=60).read())
    tok = g(E["ACTIONS_ID_TOKEN_REQUEST_URL"] + "&audience=sdsl-library", E["ACTIONS_ID_TOKEN_REQUEST_TOKEN"])["value"]
    return g(E.get("SITE_URL", "https://dawahlibrary.org").rstrip("/") + path, tok)


def main():
    import fitz
    d = tempfile.mkdtemp(); f = os.path.join(d, BID + ".pdf")
    with urllib.request.urlopen(oidc("/api/r2put?pdf=" + BID)["url"], timeout=600) as r, open(f, "wb") as o: shutil.copyfileobj(r, o, 1 << 20)
    D = fitz.open(f); ch = [len(p.get_text().strip()) for p in D]; fonts = collections.Counter(x[3].split("+")[-1] for p in D for x in p.get_fonts())
    o = {"n": len(D), "digital": sum(c > 200 for c in ch) > .5 * len(ch), "fonts": dict(fonts.most_common(20)), "meta": {k: D.metadata.get(k) for k in ("producer", "creator")}, "unk": {}, "pages": []}
    print({k: v for k, v in o.items() if k != "pages"}, "حروف الصفحات:", ch[::60])
    if o["digital"]:
        B.SRC = d; U = collections.defaultdict(collections.Counter)
        for pg in B.raw(BID):
            for c in pg:
                if c[1][0] == "g" and c[1][2:] not in B.GM.get(c[0], {}): U[c[0]][c[1][2:]] += 1
        o["unk"] = {k: dict(v.most_common(400)) for k, v in U.items()}; print("أشكال غير معروفة:", {k: (len(v), sum(v.values())) for k, v in U.items()})
        w = lambda p: " ".join(x + "".join(" (%d)" % k for k in p["r"].get(i, [])) for i, x in enumerate(p["w"]))
        try: o["pages"] = [{"b": "\n".join(w(p) for p in x["b"]), "n": [[k, "\n".join(t)] for k, t in x["n"]]} for x in B.parse(BID)]
        except Exception as e: print("تعذر الصف:", repr(e)[:300]); o["pages"] = [{"b": p.get_text(), "n": []} for p in D]
        o["plain"] = [p.get_text() for p in D] if not o["pages"] or sum(map(len, (x["b"] for x in o["pages"]))) < 1e5 else []
    json.dump(o, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":")); print("كُتب", OUT, os.path.getsize(OUT))


if __name__ == "__main__": main()
