#!/usr/bin/env python3
"""فهرس المراجع: اسم كل كتاب ومؤلفه وأرقام صفحات المطبوع، ليُكتب كل عزو في الموقع بالعربية وبرقم المطبوع (ق-٦١، طلب المدير ٢٨ ديسمبر ٢٠٢٦).
يُنشأ عند كل نشر (cf-deploy.yml) في data/refpg/<0-63>.json ولا يُودع. وrefs.js يقرؤه.
الصيغة: {معرّف: [الاسم, المؤلف, ج في الفهرس, [بداية, جزء, صفحة], [بداية, "وصف كما هو"], …]}؛ من «بداية» يزيد رقم المطبوع واحدًا مع كل صفحة حتى التي بعدها."""
import json, os, re, sys
from concurrent.futures import ProcessPoolExecutor
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(ROOT)
OUT, N = "data/refpg", 64
AR = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")
PAT = re.compile(r"\s*(?:ج\s*(\d+)\s*[،,]?\s*)?ص\s*(\d+)\s*(?:\(تتمة\)|[أ-ي])?\s*")


def runs(pl):
    out, pv = [], ()
    for i, x in enumerate(pl or []):
        s = str(x or "").translate(AR); m = PAT.fullmatch(s)
        c = (int(m[1] or 0), int(m[2]) - i) if m else (s.strip()[:60],)
        if c != pv: out.append([i + 1, c[0], int(m[2])] if m else [i + 1, c[0]]); pv = c
    return out


def one(b):
    p = ("vols/" if b.get("vf") else "data/books/") + b["id"] + ".json"
    try: pl = json.load(open(p, encoding="utf-8")).get("pl")
    except (OSError, ValueError): pl = None
    return b["id"], runs(pl)


def shard(i):
    h = 0
    for c in i: h = (h * 31 + ord(c)) % 65521
    return h % N


def main():
    C = json.load(open("data/catalog.json", encoding="utf-8")); A = {a["id"]: a["name"] for a in C["authors"]}
    B = [b for b in C["books"] if not b.get("hidden")]; S = [{} for _ in range(N)]; by = {b["id"]: b for b in B}; no = 0
    with ProcessPoolExecutor(min(8, os.cpu_count() or 2)) as ex:
        for i, r in ex.map(one, B, chunksize=20):
            b = by[i]; no += not r
            S[shard(i)][i] = [re.sub(r" — .*$", "", b.get("setTitle") or b["title"]), A.get(b.get("authorId"), ""), b.get("vol") or 0] + r
    os.makedirs(OUT, exist_ok=True)
    for k, d in enumerate(S):
        with open(f"{OUT}/{k}.json", "w", encoding="utf-8") as f: json.dump(d, f, ensure_ascii=False, separators=(",", ":"))
    print(f"فهرس المراجع: {len(B)} كتابًا، منها {no} بلا ترقيم مطبوع")


if __name__ == "__main__": main()
