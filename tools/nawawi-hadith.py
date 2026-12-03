#!/usr/bin/env python3
"""تمييز كلام النبي ﷺ المنقول في شرح النووي بعلامتي « »: تُوضع داخل القوسين الأصليين فقط حين تسبقهما صيغة «قوله ﷺ» (حتميًّا)، فلا يُحذف حرف ولا قوس. الاستعمال: python3 tools/nawawi-hadith.py nawawimuslim-v01 [آخر صفحة]"""
import json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAT = re.compile(r"((?:قوله|وقوله|قال|وقال|في قوله|وفي قوله|لقوله|ولقوله)\s+(?:رسول الله\s+)?(?:صلى الله عليه وسلم|ﷺ)\s*)\(([^()«»]{12,700})\)")
def run(bid, last=None):
    f = os.path.join(ROOT, "vols", bid + ".json"); d = json.load(open(f, encoding="utf-8")); n = 0; pages = 0
    for i, pg in enumerate(d["pages"], 1):
        if last and i > last: break
        new, k = PAT.subn(lambda m: m.group(1) + "(«" + m.group(2).strip() + "»)", pg)
        if k:
            d["pages"][i - 1] = new; n += k; pages += 1
    json.dump(d, open(f, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    return n, pages
if __name__ == "__main__":
    print(run(sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else None))
