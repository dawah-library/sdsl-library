#!/usr/bin/env python3
"""مواضع الحذف في «شرح صحيح مسلم» (p1f08a935) مقابل نسخة النووي في الموقع (vols/nawawimuslim-v01..v03): مطابقة نصية فقط.
يُخرج لكل صفحة ما بين آخر كلمة مطابقة فيها وأول كلمة مطابقة في الصفحة التي تليها من النسخة المرجعية (الفجوة)، دون نموذج ولا اختلاق."""
import json, re, difflib, collections, glob, importlib.util, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sp = importlib.util.spec_from_file_location("st", os.path.join(ROOT, "tools", "structure-trial.py")); st = importlib.util.module_from_spec(sp); sp.loader.exec_module(st)
def run(book="p1f08a935", lo_pg=140, hi_pg=97):
    toks = st.load_printed(sorted(glob.glob(os.path.join(ROOT, "vols", "nawawimuslim-v0[1-3].json")))); ix = st.build_index(toks)
    B = json.load(open(os.path.join(ROOT, "data", "books", book + ".json"), encoding="utf-8")); P = B["pages"]
    lo = next(i for i, t in enumerate(toks) if t[2].endswith("v01") and t[3] >= lo_pg)
    hi = next(i for i, t in enumerate(toks) if t[2].endswith("v03") and t[3] >= hi_pg)
    pgof = [0] * len(toks)  # رقم صفحة الكتاب التي غطّت الكلمة المرجعية (٠ = غير مغطاة)
    for pi, p in enumerate(P):
        body = re.split(r"^\s*_{4,}\s*$", p, flags=re.M)[0].replace("%% ", "")
        bw = [w for w in (st.norm(x) for x in body.split()) if w]
        for a in range(0, len(bw), 50):
            win = bw[a:a + 50]; votes = collections.Counter()
            for j in range(len(win) - 3):
                for i in ix.get(tuple(win[j:j + 4]), [])[:20]: votes[i - j] += 1
            if not votes: continue
            off, v = votes.most_common(1)[0]
            if v < 2 or not (lo - 200 <= off <= hi + 200): continue
            s = max(0, off - 8); e = min(len(toks), off + len(win) + 8)
            sm = difflib.SequenceMatcher(None, win, [t[0] for t in toks[s:e]], autojunk=False)
            for m in sm.get_matching_blocks():
                for k in range(m.size): pgof[s + m.b + k] = pi + 1
    return toks, pgof, P, lo, hi
def gaps(toks, pgof, lo, hi, minw=15):
    out = []; i = lo
    while i < hi:
        if not pgof[i]:
            j = i
            while j < hi and not pgof[j]: j += 1
            if j - i >= minw and i > lo and j < hi: out.append({"before": pgof[i - 1], "after": pgof[j], "words": j - i, "from": i, "to": j})
            i = j
        else: i += 1
    return out
if __name__ == "__main__":
    toks, pgof, P, lo, hi = run(); g = gaps(toks, pgof, lo, hi)
    adj = [x for x in g if x["after"] - x["before"] in (0, 1)]
    print("gaps", len(g), "words", sum(x["words"] for x in g), "| بين صفحتين متجاورتين أو داخل صفحة:", len(adj), sum(x["words"] for x in adj))
    json.dump(g, open("/tmp/muslim-gaps2.json", "w"))
    for x in [y for y in adj if y["after"] - y["before"] == 1 and 100 <= y["words"] <= 400][:6]: print(x["before"], x["after"], x["words"], toks[x["from"]][2][-3:], toks[x["from"]][3], " ".join(t[1] for t in toks[x["from"]:x["from"] + 10]))
