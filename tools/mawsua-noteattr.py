#!/usr/bin/env python3
"""تصحيح نسبة: كلام النووي المنسوب إلى الشيخ ياسر برهامي في الموسوعات (٢٧ ديسمبر ٢٠٢٦).
كتب «شرح المنهاج» وتفريغات شرح مسلم متنها للنووي وتعليق الشيخ في الحاشية، وكان المحرر الآلي يقرأ المتن وحده وينسبه إليه.
يُرفع من «اختيارات المشايخ» والترجيح ما ليس في تعليق الشيخ في الصفحة المعزوة، ويُحفظ في fq.misattr للمراجعة ولا يُحذف.
  python3 tools/mawsua-noteattr.py [--write]"""
import glob, json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mawsua as M

NB = {b["id"] for b in M.CAT["books"] if M.note_only(b)}
key = lambda s: re.sub(r"\s+", "", M.nz(s or ""))


def his(v, ns):
    """هل في تعليق الشيخ في الصفحة المعزوة ما يشهد للمنسوب إليه؟"""
    pg = M.pages_of(v.get("b")); p = int(v.get("p") or 0)
    t = key(M.notes_of(pg[p - 1])) if 0 < p <= len(pg) else ""
    return bool(t) and (not ns or key(ns)[:50] in t)


NW = ""


def nawawi(vs, ns):
    """الثابت أنه ليس كلام الشيخ: نصه في شرح النووي، أو متن مشكول، أو لا نص له وصفحته من شرح النووي. وما احتمل أنه تعليق ممتد بلا فاصل يبقى."""
    global NW
    if not NW: NW = key(" ".join(p for i in range(19) for p in M.pages_of("nawawimuslim-v%02d" % i)))
    if ns:
        k = key(ns); let = len(re.findall(r"[\u0621-\u064a]", ns)); dia = len(re.findall(r"[\u064b-\u0652]", ns))
        return k[:40] in NW or k[20:55] in NW or dia > 0.4 * let
    for v in vs:
        pg = M.pages_of(v.get("b")); p = int(v.get("p") or 0); t = key(M.body(pg[p - 1])) if 0 < p <= len(pg) else ""
        if not any(t[i:i + 35] in NW for i in range(40, max(41, len(t) - 40), max(1, len(t) // 8))): return False
    return True


def main(write):
    from collections import Counter
    n = Counter()
    for f in sorted(glob.glob(os.path.join(M.OUT, "*", "e", "*.json"))):
        if f.endswith(".prev.json"): continue
        raw = open(f, encoding="utf-8").read()
        if not any(x in raw for x in NB): continue
        o = json.loads(raw); src = o.get("src") or {}; fq = o.get("fq") or {}; out = []
        st = "new" if f.endswith(".new.json") else "ok" if o.get("ok") else "draft"
        for part in ("dawah", "tarjih"):
            keep = []
            for x in fq.get(part) or []:
                cs = x.get("c") if isinstance(x.get("c"), list) else [x.get("c")]; vs = [src.get(c) or {} for c in cs]
                if "ياسر" in (x.get("who") or "") and vs and all(v.get("b") in NB for v in vs) and not any(his(v, x.get("nass")) for v in vs) and nawawi(vs, x.get("nass")): out.append(dict(x, part=part))
                else: keep.append(x)
            if part in fq: fq[part] = keep
        for q in list(o.get("q") or []):
            v = src.get(q.get("c") if isinstance(q.get("c"), str) else (q.get("c") or [""])[0]) or {}
            if v.get("b") in NB and not his(v, q.get("t")) and nawawi([v], q.get("t")): o["q"].remove(q); out.append(dict(q, part="q"))
        if not out: continue
        for x in out:
            n[st, x["part"]] += 1
            if x["part"] == "q": continue
            for s in o.get("s") or []:
                m = [p for p in s.get("p") or [] if not (x["t"] in p.get("t", "") and (x["who"] in p["t"]))]
                n["فقرات"] += len(s.get("p") or []) - len(m); s["p"] = m
        o["s"] = [s for s in o.get("s") or [] if s.get("p")]
        fq["misattr"] = (fq.get("misattr") or []) + out; n["مواد", st] += 1
        if write:
            ind = len(re.match(r"\{\n( *)", raw).group(1)) if re.match(r"\{\n( *)", raw) else None
            open(f, "w", encoding="utf-8").write(json.dumps(o, ensure_ascii=False, indent=ind, separators=None if ind else ((",", ":") if '":"' in raw[:200] else None)) + ("\n" if raw.endswith("\n") else ""))
    print(dict(n))


if __name__ == "__main__": main("--write" in sys.argv)
