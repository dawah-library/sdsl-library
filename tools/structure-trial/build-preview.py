#!/usr/bin/env python3
"""معاينة مستقلة (لا علاقة لها بواجهة الموقع الحالية) لنمطي صفحة الشرح: trad (المتن أعلى والشرح حواشٍ مرقمة) وmix (ممزوج بتصميم عصري).
المصدر البياني: سطر «%% » = متن، وما سواه شرح. الاستخدام: python3 build-preview.py <trial.json> <رقم الصفحة من ١> <trad|mix> > out.html"""
import json, sys, html, re
AR = str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩")
def n(x): return str(x).translate(AR)
d = json.load(open(sys.argv[1], encoding="utf-8")); pi = int(sys.argv[2]); mode = sys.argv[3]
title = "شرح فقه السنة"; paras = [p.strip() for p in d["pages"][pi - 1].split("\n\n") if p.strip()]
blocks = [("m", p[3:]) if p.startswith("%% ") else ("p", p) for p in paras]
e = html.escape
body = []
if mode == "trad":
    fns = []; cur = None
    for k, t in blocks:
        if k == "m": fns.append([]); cur = fns[-1]; body.append('<div class="mt">%s<sup>%s</sup></div>' % (e(t), n(len(fns))))
        elif cur is None: body.append('<p class="lead">%s</p>' % e(t))
        else: cur.append(t)
    foot = '<div class="fns">' + "".join('<p class="fn"><b>%s</b> %s</p>' % (n(i + 1), e(" ".join(f))) for i, f in enumerate(fns) if f) + "</div>"
else:
    for k, t in blocks:
        if k == "m": body.append('<div class="mm"><span class="tag">المتن</span>%s</div>' % e(t))
        else: body.append('<p class="sh">%s</p>' % e(t))
    foot = ""
sw = '<div class="sw"><a class="%s">التقليدي</a><a class="%s">الممزوج</a></div>' % ("on" if mode == "trad" else "", "on" if mode == "mix" else "")
css = open(__file__.replace("build-preview.py", "preview.css"), encoding="utf-8").read()
print('<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width"><style>%s</style>%s<div class="pg %s"><div class="run"><span>%s</span><span>الصفحة %s</span></div>%s%s<div class="no">%s</div></div>' % (css, sw, mode, title, n(pi), "".join(body), foot, n(pi)))
