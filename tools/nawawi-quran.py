#!/usr/bin/env python3
"""تمييز الآيات في نص النووي (مجلدات vols/nawawimuslim-vNN) حتميًّا بالمصحف، بلا نموذج.

القاعدة: ما يلي عبارة الاستشهاد («قوله تعالى»، «قال الله تعالى»، «عز وجل»…) مباشرةً ويطابق تسلسلًا متصلًا من المصحف
(كلمتان فأكثر؛ والكلمتان تُقبلان إن لم يتكرر زوجهما في المصحف أكثر من ٣ مرات) يُحاط بـ ﴿ ﴾؛ فإن كان محاطًا بقوسين استُبدلا بهما.
لا يُغيَّر حرف من النص: يُتحقق بحذف ﴿ ﴾ والأقواس المستبدلة أن الأصل يعود حرفًا بحرف. سجل التغييرات في data/nawawi-qfix/<id>.json.
الاستعمال: python3 tools/nawawi-quran.py [--write] nawawimuslim-v01 ...
"""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib.util
spec = importlib.util.spec_from_file_location("qc", os.path.join(os.path.dirname(os.path.abspath(__file__)), "quran-check.py"))
qc = importlib.util.module_from_spec(spec); spec.loader.exec_module(qc)
ROOT = qc.ROOT
CUE = re.compile(r"(?:قوله|وقوله|كقوله|لقوله|بقوله|قال|وقال|كما قال|فقال|ولقوله|وقد قال|وفي قوله)\s+(?:الله\s+)?(?:سبحانه وتعالى|جل وعلا|عز وجل|تعالى|سبحانه)\s*[:،]?\s*")
OPEN = "(«﴿"; CLOSE = ")»﴾"


def build():
    q = qc.load_quran(); ix = qc.Index(q, None)
    bi = {}
    for i in range(len(ix.words) - 1):
        bi.setdefault((ix.words[i], ix.words[i + 1]), []).append(i)
    return ix, bi


def key(w):
    k = qc.skel(qc.norm(w).replace(" ", ""))
    return k or None


def match(ix, bi, toks):
    """أطول بادئة من toks (قائمة (كلمة، مفتاح)) تطابق المصحف؛ يعيد (عدد الرموز المستهلكة، عدد الكلمات المطابقة)."""
    ks = [(i, k) for i, (w, k) in enumerate(toks) if k]
    if len(ks) < 2: return 0, 0
    cands = bi.get((ks[0][1], ks[1][1]), [])
    if not cands or (len(ks) >= 2 and len(cands) > 3 and False): return 0, 0
    best = (0, 0, 0)
    for s in cands[:400]:
        n = 0
        while n < len(ks) and s + n < len(ix.words) and ix.words[s + n] == ks[n][1]: n += 1
        if n > best[1]: best = (ks[n - 1][0] + 1, n, len(cands))
    used, nw, nc = best
    if nw < 2 or (nw == 2 and nc > 3): return 0, 0
    return used, nw


def process(text, ix, bi):
    out, pos, log = [], 0, []
    for m in CUE.finditer(text):
        if m.start() < pos: continue
        rest = text[m.end():m.end() + 600]
        raw = list(re.finditer(r"\S+", rest))
        toks = []
        for r in raw[:60]:
            w = r.group(0).strip("()«»﴿﴾،:.؛؟,")
            toks.append((w, key(w)))
        if toks and toks[0][0] in ("وتعالى", "تعالى", "سبحانه", "وجل", "وعلا", "عز", "جل"): continue
        used, nw = match(ix, bi, toks)
        if not used: continue
        a = m.end() + raw[0].start(); z = m.end() + raw[used - 1].end()
        seg = text[a:z]
        if "﴿" in text[m.end():z]: continue
        pre = text[a - 1] if a > 0 else ""; post = text[z] if z < len(text) else ""
        if pre == "(" and post == ")":
            rep = (a - 1, z + 1, "﴿" + seg + "﴾")
        else:
            seg2 = seg.strip("()«»،:.؛؟,")
            lead = seg[:len(seg) - len(seg.lstrip("()«»،:.؛؟,"))]; tail = seg[len(lead) + len(seg2):]
            if lead == "(" and tail.startswith(")"): rep = (a, z, "﴿" + seg2 + "﴾" + tail[1:])
            else: rep = (a, z, lead + "﴿" + seg2 + "﴾" + tail)
        out.append(rep); log.append({"w": nw, "t": seg[:80]})
        pos = z
    if not out: return text, []
    res, last = [], 0
    for a, z, mid in out:
        res.append(text[last:a]); res.append(mid); last = z
    res.append(text[last:])
    return "".join(res), log


def same_letters(a, b):
    f = lambda t: re.sub(r"[﴿﴾()]", "", t)  # الأقواس العادية المستبدلة بـ﴿﴾ تُستثنى من المقارنة
    return f(a) == f(b)


def run(bid, write=False):
    path = os.path.join(ROOT, "vols", bid + ".json")
    d = json.load(open(path, encoding="utf-8"))
    ix, bi = build()
    n = pg = 0; log = []
    for i, p in enumerate(d["pages"]):
        new, lg = process(p, ix, bi)
        if lg:
            assert same_letters(p, new), (bid, i + 1)
            d["pages"][i] = new; n += len(lg); pg += 1
            log += [dict(x, p=i + 1) for x in lg]
    print("%s: %d آية في %d صفحة" % (bid, n, pg))
    if write and n:
        json.dump(d, open(path, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        os.makedirs(os.path.join(ROOT, "data", "nawawi-qfix"), exist_ok=True)
        json.dump({"n": n, "items": log}, open(os.path.join(ROOT, "data", "nawawi-qfix", bid + ".json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    return log


if __name__ == "__main__":
    ids = [a for a in sys.argv[1:] if not a.startswith("--")]
    for b in ids:
        lg = run(b, "--write" in sys.argv)
        if "--show" in sys.argv:
            for x in lg[:int(os.environ.get("SHOW", "25"))]: print("  ", x["p"], x["w"], x["t"])
