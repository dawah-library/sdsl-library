#!/usr/bin/env python3
"""بطاقة معاينة قسم «شبهات وردود»: صورة الحصن المعتمدة (المالك 79393516 و79410829) خلفيةً، وشعار الموقع، واسم القسم بخط نوتو سانس عربي عريض مقروء عند 300px.
الاستعمال: python3 tools/og_shubuhat.py [مسار الصورة الأصلية 4:1]  (الافتراضي assets/shubuhat-cover-1200.webp). يكتب assets/og/s-shubuhat.jpg.
og_text_cards.py لا يعيد توليدها (يتخطى shubuhat)."""
import sys, os
from PIL import Image, ImageDraw, ImageFont
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); J = lambda *p: os.path.join(R, *p)
src = sys.argv[1] if len(sys.argv) > 1 else J("assets/shubuhat-cover-1200.webp")
im = Image.open(src).convert("RGB"); W, H = 1200, 630
s = H / im.height; im = im.resize((round(im.width * s), H), Image.LANCZOS); x = (im.width - W) // 2; bg = im.crop((x, 0, x + W, H))
ov = Image.new("RGBA", (W, H)); px = ov.load()
for y in range(H):
    a = int(min(1, max(0, (y - 200) / (H - 330))) * 240)
    for xx in range(W): px[xx, y] = (8, 30, 25, a)
bg = Image.alpha_composite(bg.convert("RGBA"), ov); d = ImageDraw.Draw(bg)
GOLD = (201, 162, 74); CREAM = (250, 245, 232)
d.rectangle((22, 22, 1178, 608), outline=GOLD, width=4)
D = 190; disc = Image.new("RGBA", (D, D), (0, 0, 0, 0)); ImageDraw.Draw(disc).ellipse((0, 0, D - 1, D - 1), fill=CREAM)
lg = Image.open(J("assets/logo-sdsl.png")).convert("RGBA"); lg.thumbnail((146, 146)); disc.paste(lg, ((D - lg.width) // 2, (D - lg.height) // 2), lg)
bg.alpha_composite(disc, (1200 - 56 - D, 50))
F = lambda p, n: ImageFont.truetype("/usr/share/fonts/truetype/noto/NotoSansArabic-" + p + ".ttf", n, layout_engine=ImageFont.Layout.RAQM)
k = F("Bold", 44); kw = d.textlength("قسم", font=k, direction="rtl", language="ar")
d.rounded_rectangle((1200 - 56 - D - 28 - kw - 52, 92, 1200 - 56 - D - 28, 92 + 72), 36, fill=GOLD)
d.text((1200 - 56 - D - 28 - 26, 128), "قسم", font=k, fill=(18, 48, 40), anchor="rm", direction="rtl", language="ar")
d.text((1136, 318), "شبهات وردود", font=F("Bold", 132), fill=CREAM, anchor="ra", direction="rtl", language="ar")
d.text((1136, 478), "أجوبة مشايخ الدعوة عن الشبهات", font=F("Medium", 50), fill=GOLD, anchor="ra", direction="rtl", language="ar")
bg.convert("RGB").save(J("assets/og/s-shubuhat.jpg"), quality=78, optimize=True)
