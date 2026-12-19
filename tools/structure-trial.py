#!/usr/bin/env python3
"""تجربة «البنية» لدرس شرح واحد (قرار المالك ٢ ديسمبر): المتن من النص المطبوع فقط، والحواشي مما ذكره الشيخ فقط.
لا نموذج ولا شبكة: مطابقة نصية فقط. الناتج ملف تجريبي تحت tools/ (لا يُنشر ولا يُنشر الموقع).
الاستخدام: python3 tools/structure-trial.py <معرّف كتاب الدرس> <مجلد/ملفات المطبوع، مثل vols/fiqhsunna-v01.json ...>"""
import json, re, sys, difflib, collections, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TASH = re.compile(r"[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]")
def norm(w):
    w = TASH.sub("", w); w = re.sub("[\u0623\u0625\u0622]", "\u0627", w).replace("\u0649", "\u064a").replace("\u0629", "\u0647")
    return re.sub(r"[^\u0621-\u064a0-9\u0660-\u0669]", "", w)
def load_printed(files):
    toks = []  # (norm, original, vol, page)
    for f in files:
        d = json.load(open(f, encoding="utf-8")); vid = d.get("id") or os.path.basename(f)
        for pi, pg in enumerate(d["pages"]):
            for w in pg.split():
                n = norm(w)
                if n: toks.append((n, w, vid, pi + 1))
    return toks
def build_index(toks, k=4):
    ix = collections.defaultdict(list)
    for i in range(len(toks) - k + 1): ix[tuple(t[0] for t in toks[i:i + k])].append(i)
    return ix
def match(q, toks, ix, k=4):
    qt = [(norm(w), w) for w in q.split() if norm(w)]
    if len(qt) < 6: return None
    votes = collections.Counter()
    for j in range(len(qt) - k + 1):
        for i in ix.get(tuple(t[0] for t in qt[j:j + k]), [])[:50]: votes[i - j] += 1
    if not votes: return None
    best = None
    for off, v in votes.most_common(3):
        a = max(0, off - 3); b = min(len(toks), off + int(len(qt) * 1.15) + 3)
        sm = difflib.SequenceMatcher(None, [t[0] for t in qt], [t[0] for t in toks[a:b]], autojunk=False)
        blocks = [m for m in sm.get_matching_blocks() if m.size]
        if not blocks: continue
        s = blocks[0].b; e = blocks[-1].b + blocks[-1].size
        ratio = sum(m.size for m in blocks) / max(len(qt), 1)
        if best is None or ratio > best[0]: best = (ratio, a + s, a + e)
    if not best or best[0] < 0.8: return None
    r, s, e = best; seg = toks[s:e]
    return {"ratio": round(r, 2), "text": " ".join(t[1] for t in seg), "vol": seg[0][2], "page": seg[0][3]}
def clean(t): return re.sub(r"\s+", " ", t.replace("«", " ").replace("»", " ")).strip()
INTRO = re.compile(r"^(?:و?(?:يقول|قال|قوله|مقدمة المؤلف)[^:]{0,35})?[:،\s]*$")
def structure(pages, toks, ix):
    """يعيد صفحات بصيغة الموقع: سطر «%% » = المتن (من المطبوع فقط)، وما سواه شرح الشيخ كما هو. ما لا يطابق المطبوع يُنزَّل إلى شرح عادي.
    المقتبس بين « » يُفصل عن كلام الشيخ قبله وبعده في السطر نفسه."""
    out = []; rep = {"matn": 0, "demoted": 0, "promoted": 0, "log": []}
    for pg in pages:
        lines = []
        for para in pg.split("\n\n"):
            ps = para.strip()
            if not ps: continue
            marked = ps.startswith("%% "); body = ps[3:] if marked else ps
            tries = []
            for rx in (r"«([^»]{25,}?)»", r"«(.{25,})»"):
                m = re.search(rx, body, re.S)
                if m: tries.append((body[:m.start()], m.group(1), body[m.end():]))
            if marked and not tries: tries.append(("", body, ""))
            if not marked: tries = [t for t in tries if not t[0].strip() or INTRO.match(t[0].strip())]
            hit = None
            for pre, q, post in tries:
                r = match(clean(q), toks, ix)
                if r: hit = (pre, r, post); break
            if not hit:
                if marked: rep["demoted"] += 1; rep["log"].append(["demoted", clean(body)[:50]])
                lines.append(body.strip()); continue
            pre, r, post = hit; pre = pre.strip()
            if pre and not INTRO.match(pre): lines.append(pre)
            lines.append("%% " + r["text"]); rep["matn"] += 1; rep["promoted"] += (not marked); rep["log"].append([r["vol"], r["page"], r["ratio"]])
            post = re.sub(r"^[»\s،؛.:]+", "", post).strip()
            if post: lines.append(post)
        out.append("\n\n".join(lines))
    return out, rep
if __name__ == "__main__":
    bid = sys.argv[1]; files = sys.argv[2:]
    B = json.load(open(os.path.join(ROOT, "data", "books", bid + ".json"), encoding="utf-8"))
    toks = load_printed(files); ix = build_index(toks)
    S, st = structure(B["pages"], toks, ix)
    os.makedirs(os.path.join(ROOT, "tools", "structure-trial"), exist_ok=True)
    json.dump({"id": bid, "stats": {k: v for k, v in st.items() if k != "log"}, "log": st["log"], "pages": S}, open(os.path.join(ROOT, "tools", "structure-trial", bid + ".json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(st)
