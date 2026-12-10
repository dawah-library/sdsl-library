#!/usr/bin/env python3
"""مواءمة «تمام المنة» (حواشي الألباني) مع صفحات «فقه السنة» (vols/fiqhsunna-v0N.json، pl = «ج١ ص٥»):
لكل مقطع يبدأ بـ«قوله…» يُؤخذ المنقول عن المؤلف ويُبحث عن أقرب صفحة بتقاطع كلمات (شنغلات)، ولا يُقبل إلا
بدرجة عالية وفاصل واضح عن الثانية وترتيب غير متراجع. ما لم يُقبل يُترك بلا مواءمة (لا يُخمَّن).
المخرج: data/takhrij/albani-tamam.json  {entries:[{tm,para,vol,page,pl,score,q}], stats}
لا يخزّن نص الحواشي كاملًا: مقتطف قصير (≤ 320 حرف) للتعريف فقط."""
import json, re, os, collections
def nz(s):
    s = re.sub(r"[\u064B-\u0652\u0640\u0670]", "", s); s = re.sub("[إأآ]", "ا", s); s = s.replace("ى", "ي").replace("ة", "ه")
    return re.sub(r"[^\u0621-\u064A ]", " ", s).split()
def grams(w, n=3): return {" ".join(w[i:i + n]) for i in range(len(w) - n + 1)}
P = []  # (vol, idx, pl, gramset)
for v in (1, 2, 3):
    d = json.load(open("vols/fiqhsunna-v0%d.json" % v, encoding="utf-8"))
    for i, t in enumerate(d["pages"]): P.append((v, i + 1, (d.get("pl") or [""] * 9999)[i], grams(nz(t))))
inv = collections.defaultdict(set)
for k, (_, _, _, g) in enumerate(P):
    for x in g: inv[x].add(k)
tm = json.load(open("data/books/tamamminna.json", encoding="utf-8"))["pages"]
ents = []; CM = {}
def cut(t, n=320):
    if len(t) <= n: return t
    k = max(t.rfind(x, 0, n) for x in ("。", ".", "؟", "!", "؛"))
    return (t[:k + 1] if k > 120 else t[:n].rsplit(" ", 1)[0]) + " …"
for pi, p in enumerate(tm):
    ps = re.split(r"\n+", p)
    for qi, para in enumerate(ps):
        m = re.match(r"^\s*(?:قوله|وقوله|قول المؤلف)[^:]*:\s*(.+)", para)
        if m:
            ents.append((pi + 1, qi, m.group(1).strip()))
            body = []
            for nx in ps[qi + 1:qi + 6]:
                if re.match(r"^\s*(?:قوله|وقوله|قول المؤلف|القاعدة)", nx): break
                body.append(nx.strip())
            CM[(pi + 1, qi)] = cut(" ".join(body).strip())
out = []; last = 0; st = collections.Counter()
for pi, qi, q in ents:
    G = grams(nz(q)[:60])
    if len(G) < 4: st["short"] += 1; continue
    c = collections.Counter()
    for x in G:
        for k in inv.get(x, ()): c[k] += 1
    top = c.most_common(2)
    if not top: st["nomatch"] += 1; continue
    k, s1 = top[0]; s2 = top[1][1] if len(top) > 1 else 0
    sc = s1 / len(G)
    if sc < 0.6 or (s2 and s1 - s2 < max(2, 0.15 * s1)): st["weak"] += 1; continue
    if k < last - 40: st["order"] += 1; continue  # قفزة للخلف: مشبوهة
    if out and (out[-1]["vol"], out[-1]["page"], out[-1]["c"]) == (P[k][0], P[k][1], CM.get((pi, qi), "")): st["dup"] += 1; continue
    last = max(last, k); st["ok"] += 1
    out.append({"tm": pi, "para": qi, "vol": P[k][0], "page": P[k][1], "pl": P[k][2], "score": round(sc, 2), "q": q[:200], "c": CM.get((pi, qi), "")})
os.makedirs("data/takhrij", exist_ok=True)
json.dump({"entries": out, "stats": dict(st, total=len(ents))}, open("data/takhrij/albani-tamam.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(dict(st), len(ents))

# ——— دروس الشرح الصوتية: صفحة الدرس ← صفحات فقه السنة التي يقرؤها الشيخ (بالمنقول بين «» أو بعد «قال») ———
cat = json.load(open("data/catalog.json", encoding="utf-8"))["books"]
SH = {}
for b in cat:
    if not (b.get("tfauto") and b.get("matn") == "فقه السنة"): continue
    pages = json.load(open("data/books/%s.json" % b["id"], encoding="utf-8"))["pages"]; M = {}
    for i, t in enumerate(pages):
        got = []
        for q in re.findall(r"«([^»]{40,})»", t.replace("%%", " ")):
            G = grams(nz(q)[:50])
            if len(G) < 4: continue
            c = collections.Counter()
            for x in G:
                for k in inv.get(x, ()): c[k] += 1
            top = c.most_common(2)
            if not top: continue
            k, s1 = top[0]; s2 = top[1][1] if len(top) > 1 else 0
            if s1 / len(G) >= 0.6 and not (s2 and s1 - s2 < max(2, 0.15 * s1)): got.append([P[k][0], P[k][1]])
        if got: M[str(i + 1)] = sorted({tuple(g) for g in got})
        M = {k: [list(x) for x in v] for k, v in M.items()}
    SH[b["id"]] = M
o = json.load(open("data/takhrij/albani-tamam.json", encoding="utf-8")); o["sharh"] = SH
json.dump(o, open("data/takhrij/albani-tamam.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print({k: len(v) for k, v in SH.items()})
