#!/usr/bin/env python3
"""جعل «شرح صحيح مسلم: تعليقات الشيخ ياسر برهامي» (burhamimuslim) النسخة الوحيدة الظاهرة (ق-٨٢).

- يُظهر مجلدات الكتاب الجديد، ويُخفي النسخ القديمة دون حذف ملف ولا سجل.
- data/merged-pages.json: لكل صفحة من النسخ القديمة موضعها في الجديد، فيفتح القارئ الرابط القديم على موضعه (vBook في app.js).
- مشروع «صحيح مسلم وشروحه» (data/shp/muslim): الشرح الجديد مربوط بأحاديث مسلم بأرقامها المكتوبة فيه.
التراجع: git revert للإيداع.
الاستعمال: python3 tools/burhami_switch.py [--check]"""
import datetime, json, os, re, sys
from collections import defaultdict
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); D = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")
SET = "burhamimuslim"
KEY = re.compile(r"^(?:%% )?([٠-٩]+) - [(\[]([٠-٩]+)[)\]]")


def jl(p): return json.load(open(os.path.join(ROOT, p), encoding="utf-8"))
def jw(p, o): json.dump(o, open(os.path.join(ROOT, p), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
def pages(i): return jl(next(p for p in ("vols/%s.json" % i, "vols-hidden/%s.json" % i, "data/books/%s.json" % i) if os.path.exists(os.path.join(ROOT, p))))["pages"]
def hv(i):
    """كتب المجموعات المخفية صارت في vols-hidden/ (خارج حزمة النشر)؛ نقرأ منها مع بديل vols/."""
    for p in ("vols-hidden/%s.json" % i, "vols/%s.json" % i):
        if os.path.exists(os.path.join(ROOT, p)): return jl(p)
    raise FileNotFoundError(i)


def keys(l):
    m = KEY.match(l); return m and (int(m[1].translate(D)), int(m[2].translate(D)))


def main():
    cat = jl("data/catalog.json"); B = {b["id"]: b for b in cat["books"]}
    new = sorted((b for b in cat["books"] if b.get("set") == SET), key=lambda b: b["vol"]); by = {b["scan"]: b["id"] for b in new if b.get("scan")}
    P = {b["id"]: pages(b["id"]) for b in new}
    if sorted(b["vol"] for b in new if b["vol"]) != list(range(1, 26)): sys.exit("الكتاب الجديد لم يكتمل: %s" % [b["vol"] for b in new])
    first = {}  # رقم الحديث ← أول موضع له في الجديد
    for b in new:
        for i, t in enumerate(P[b["id"]]):
            for l in t.split("\n"):
                k = l.startswith("%% ") and keys(l)
                if k: first.setdefault(k, [b["id"], i + 1]); first.setdefault(k[1], [b["id"], i + 1])
    V0 = jl("vols/%s-v00.json" % SET); num = lambda l: [int(x) for x in re.findall(r"\d+", l.translate(D))]; last0 = num(V0["pl"][-1])

    def in_intro(l):  # صفحة من مقدمة النووي أو مقدمة مسلم: إلى موضعها في المجلد التمهيدي
        l = num(l)
        if len(l) != 2 or l > last0: return None
        return [SET + "-v00", max([i + 1 for i, x in enumerate(V0["pl"]) if num(x) < l] + [2]) if l > num(V0["pl"][1]) else 1]
    M = {}; intro = next((b["id"] for b in new if b["vol"] == 0), new[0]["id"])

    def by_number(old):
        H = []  # (الصفحة، موضع الحديث في الجديد)، ثم أطول سلسلة صاعدة منها: رقم تكرر في كتاب آخر لا يرد القارئ إليه
        for i, t in enumerate(pages(old)):
            for l in t.split("\n"):
                k = l.startswith("%% ") and keys(l); x = k and (first.get(k) or first.get(k[1]))
                if x: H.append((i, x))
        best = []
        for i, x in H:
            p = max((b for b in best if b[2] <= x), key=lambda b: b[0], default=None); best.append(((p[0] if p else 0) + 1, i, x, p))
        b = max(best, key=lambda b: b[0]); good = []
        while b: good.append((b[1], b[2])); b = b[3]
        at = defaultdict(list)
        for i, x in reversed(good): at[i].append(x)
        cur = None; out = []
        for i in range(len(pages(old))):
            out.append(at[i][0] if at[i] else cur); cur = at[i][-1] if at[i] else cur
        nx = None
        for i in range(len(out) - 1, -1, -1):
            if out[i]: nx = out[i]
            else: out[i] = nx
        return out
    for b in cat["books"]:
        if b.get("set") == "nawawiburhami": M[b["id"]] = [in_intro(l) or x for l, x in zip(hv(b["id"])["pl"], by_number(b["id"]))]
    # كتاب الإيمان: موضع كل صفحة منه في المجلد الأول (data/sharh/iman-pages.json)؛ وما بعده من شرح النووي كصفحة طبعته نفسها في النسخة المجمعة
    iman = jl("data/books/p1f08a935.json"); lab = {}; im = jl("data/sharh/iman-pages.json")
    for b in cat["books"]:
        if b.get("set") == "nawawiburhami":
            for i, l in enumerate(hv(b["id"]).get("pl", [])): lab.setdefault(l, M[b["id"]][i])
    L = []
    for i, l in enumerate(iman["pl"]):
        q = im["at"][i + 1 - im["from"]] if 0 <= i + 1 - im["from"] < len(im["at"]) else 0
        L.append([SET + "-v01", q] if q else lab.get(l) or (L[-1] if L and i >= 159 else [intro, 1]))
    M["p1f08a935"] = L; M["minhajmuslim-v01"] = L[:len(pages("minhajmuslim-v01"))]
    M["minhajmuslim-v00"] = [lab.get(l, [intro, 1]) for l in hv("minhajmuslim-v00")["pl"]]
    for k, v in M.items():
        if not all(x and 1 <= x[1] <= B[x[0]]["n"] for x in v): sys.exit("خريطة ناقصة: %s %s" % (k, [i + 1 for i, x in enumerate(v) if not x][:5]))
    old = []
    for b in cat["books"]:
        i = b["id"]
        if b.get("set") == SET: b.pop("hidden", None); b.pop("hw", None); b["vols"] = len(new)
        elif i in M: b.update(hidden=True, mergedInto=M[i][0][0], mergedMap=1); old.append(i)
        elif i in by: b.update(hidden=True, mergedInto=by[i], mergedSame=1); old.append(i)
    print("ظهر %d، أُخفي %d" % (len(new), len(old)))
    shp = project(new, P, B)
    if "--check" in sys.argv: return
    jw("data/catalog.json", cat); jw("data/merged-pages.json", {**(jl("data/merged-pages.json") if os.path.exists(os.path.join(ROOT, "data/merged-pages.json")) else {}), **M}); shp()


def project(new, P, B):
    """طبقة الربط: كل حديث في الجديد إلى حديثه في صحيح مسلم برقمه وترتيب طرقه."""
    U = defaultdict(list)
    for i, t in enumerate(pages("muslim"), 1):
        for l in t.split("\n"):
            k = keys(l.strip())
            if k: U[k].append("%d.0" % i if l.strip() == next(x.strip() for x in t.split("\n") if x.strip()) else None)
    bad = sum(x is None for v in U.values() for x in v); used = defaultdict(int); vols = {}; n = ok = 0; today = datetime.date.today().isoformat()
    for b in new:
        paras = [(i, l.strip()) for i, t in enumerate(P[b["id"]], 1) for l in t.split("\n") if l.strip() and not re.match(r"^\s*_{4,}\s*$", l)]
        st = [0] + [j for j, (_, l) in enumerate(paras) if j and l.startswith("%% ") and keys(l)]; segs = []
        for a, z in zip(st, st[1:] + [len(paras)]):
            k = paras[a][1].startswith("%% ") and keys(paras[a][1]); s = {"a": a, "z": z - 1, "p": paras[a][0], "lem": " ".join(paras[a][1][3:].split()[:14]) if k else "", "c": 0, "alt": [], "m": None, "u": None, "st": "none"}
            if k and k in U:
                u = U[k][min(used[k], len(U[k]) - 1)]; used[k] += 1
                if u: s.update(c=1, m="muslim", u=u, h=str(k[1]), st="auto"); ok += 1
            segs.append(s); n += 1
        vols[b["id"]] = {"done": True, "at": today, "np": len(paras), "segs": segs}
    print("مقاطع الربط %d، مربوط %d، أحاديث ليست أول صفحتها %d" % (n, ok, bad))

    def save():
        W = jl("data/shp/muslim.json"); w = next(x for x in W["works"] if x["w"] == "burhami")
        w.update(t="شرح صحيح مسلم: تعليقات الشيخ ياسر برهامي على المنهاج للنووي", vols=[{"b": b["id"], "m": None} for b in new],
                 log={"up": len(new), "done": len(new), "segs": n, "ok": 0, "auto": ok, "rev": 0, "none": n - ok})
        W.update(rev=0, prog=0, at=today); json.dump(W, open(os.path.join(ROOT, "data/shp/muslim.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        jw("data/shp/muslim/burhami.json", {"w": "burhami", "vols": vols})
        L = jl("data/shp/_list.json"); L["muslim"].update(rev=0, prog=0, at=today); json.dump(L, open(os.path.join(ROOT, "data/shp/_list.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    return save


if __name__ == "__main__": main()
