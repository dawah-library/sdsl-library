#!/usr/bin/env python3
"""بطاقات معاينة الروابط 1200x630: غلاف الكتاب أو صورة المؤلف + شعار الموقع + اسمه المزخرف.
يقرأ data/covers.json والكتالوج، ويكتب assets/og/<مفتاح>.jpg وdata/og-ids.json (يقرؤه api/page.js).
المفتاح: معرّف الكتاب، أو a-<معرّف المؤلف>، أو اسم مجموعة تُمرَّر غلافها يدويًا في EXTRA."""
import json, os
from PIL import Image
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
J = lambda *p: os.path.join(R, *p)
home = Image.open(J("assets/og.jpg")).convert("RGB")
CREAM = home.getpixel((600, 60))
name = home.crop((70, 200, 690, 430)); logo = home.crop((740, 125, 1100, 505))
EXTRA = {"nawawimuslim": "assets/covers/nawawimuslim-v00.jpg"}
def card(src):
    bg = Image.new("RGB", (1200, 630), CREAM)
    for y, h in ((0, 22), (608, 22)):
        bg.paste(Image.new("RGB", (1200, h), home.getpixel((600, 5 if y == 0 else 625))), (0, y))
    im = Image.open(src).convert("RGB"); im.thumbnail((430, 520))
    bg.paste(im, (70 + (430 - im.width) // 2, 52 + (526 - im.height) // 2))
    lg = logo.copy(); lg.thumbnail((250, 250)); bg.paste(lg, (800 + (330 - lg.width) // 2, 70))
    nm = name.copy(); nm.thumbnail((560, 240)); bg.paste(nm, (610, 360))
    return bg
cv = json.load(open(J("data/covers.json"), encoding="utf-8")); cat = json.load(open(J("data/catalog.json"), encoding="utf-8"))
os.makedirs(J("assets/og"), exist_ok=True); done = []
srcs = {i: f"assets/covers/{i}.jpg" for i in cv["ids"]}; srcs.update(EXTRA)
for a in cat["authors"]:
    if a.get("photo"): srcs["a-" + a["id"]] = a["photo"].split("?")[0]
for k, s in srcs.items():
    if os.path.exists(J(s)): card(J(s)).save(J("assets/og", k + ".jpg"), quality=85); done.append(k)
json.dump(sorted(done), open(J("data/og-ids.json"), "w"), ensure_ascii=False)
print(len(done), "cards")
