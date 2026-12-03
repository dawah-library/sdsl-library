#!/usr/bin/env python3
"""تقسيم فقرات المنهاج الطويلة (نص النووي) عند مواضع القول المبين: [رقم] / قوله ( / فصل / وأما بعد حد طول. تغيير مسافات فقط (أسطر جديدة)، وتحقق من ثبات الحروف. سجل الأسبق في data/nawawi-paras/<id>.json
الاستعمال: python3 tools/nawawi-paras.py nawawimuslim-v01 [آخر صفحة]"""
import json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CUT = re.compile(r"\s(?=(?:\[\d+\]\s|و?قوله\s*(?:صلى الله عليه وسلم\s*)?\(|فصل\s|\(?باب\s))")
SOFT = re.compile(r"\s(?=(?:وأما|قال القاضي|وقال القاضي|قال العلماء|قال الخطابي|وقال الخطابي|قال الإمام|قلت|فرع|فائدة|وفي هذا الحديث|وفي هذه الأحاديث|وفي الحديث)\s)")
SOFT2 = re.compile(r"\s(?=(?:وقال|قال|وروينا|ورويناه|وقيل|وقد|ثم|فإن|وإن|وهذا|فهذا)\s)")
def split(line):
    if len(line) < 700 or line.startswith("#"): return [line]
    parts = CUT.split(line)
    out = []
    for p in parts:  # دمج القطع القصيرة جدًا بما قبلها
        if out and len(p) < 160: out[-1] += " " + p
        else: out.append(p)
    fin = []
    for p in out:
        while len(p) > 1500:
            m = next((m for m in SOFT.finditer(p) if m.start() > 500), None) or next((m for m in SOFT2.finditer(p) if m.start() > 700), None)
            if not m: break
            fin.append(p[:m.start()]); p = p[m.end():]
        fin.append(p)
    return fin
def run(bid, last=None):
    f = os.path.join(ROOT, "vols", bid + ".json"); d = json.load(open(f, encoding="utf-8")); changed = 0; log = []
    for i, pg in enumerate(d["pages"], 1):
        if last and i > last: break
        new = []
        for l in pg.split("\n"): new += split(l) if l.strip() else [l]
        np_ = "\n".join(new)
        assert "".join(np_.split()) == "".join(pg.split()), (bid, i)
        if np_ != pg: changed += 1; log.append(i); d["pages"][i - 1] = np_
    json.dump(d, open(f, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    return changed
if __name__ == "__main__":
    print(run(sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else None))
