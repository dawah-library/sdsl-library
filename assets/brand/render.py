#!/usr/bin/env python3
"""يولّد صور المنصات الإعلامية من قالب tpl.html بمقاسات كل منصة (Chrome بلا رأس). الاستعمال: python3 assets/brand/render.py <خرج> """
import subprocess, sys, os, urllib.parse
D = os.path.dirname(os.path.abspath(__file__)); OUT = sys.argv[1] if len(sys.argv) > 1 else "/tmp/brand"; os.makedirs(OUT, exist_ok=True)
SZ = {"sq": (1080, 1080), "post": (1080, 1350), "story": (1080, 1920), "fb": (1640, 624), "yt": (2560, 1440), "thumb": (1280, 720), "profile": (800, 800), "x": (1500, 500), "sm": (640, 640)}
def shot(name, f, **kw):
    w, h = SZ[f]; q = urllib.parse.urlencode(dict(kw, f=f))
    subprocess.run(["google-chrome", "--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1", "--virtual-time-budget=4000",
                    "--allow-file-access-from-files", "--screenshot=%s/%s.png" % (OUT, name), "--window-size=%d,%d" % (w, h), "file://%s/tpl.html?%s" % (D, q)], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
if __name__ == "__main__":
    shot("profile", "profile", t="brand")
    shot("fb-cover", "fb", t="brand", title="أول مكتبة رقمية لتراث الدعوة السلفية بمصر", sub="كتب ومقالات وبيانات وفتاوى، بتحقيق وسرعة ومتعة قراءة")
    shot("yt-banner", "yt", t="brand", title="علم وعمل ودعوة", sub="على منهج أهل السنة والجماعة")
    shot("post-book", "post", t="book", title="موسوعة الطلائع", sub="دروس مناسبة لكل عمر من ٦ إلى ٢٠ سنة، بالنص الموثّق من كتب أهل العلم", foot="كراسات المكتبة")
    shot("post-section", "post", t="section", title="الحديث النبوي", sub="اضغط الموضوع فتجد كل أحاديثه في قائمة واحدة مرتبة بالأصح فالأقل")
    shot("post-feature", "post", t="feature", title="هدايات وفوائد الآيات", sub="في المصحف: هدية قصيرة لكل آية من التفاسير المعتمدة، مع التنزيل")
    shot("post-wasiyya", "post", t="wasiyya", title="يَرْفَعِ اللَّهُ الَّذِينَ آمَنُوا مِنْكُمْ وَالَّذِينَ أُوتُوا الْعِلْمَ دَرَجَاتٍ", src="المجادلة: ١١ • رياض الصالحين", k="ayah")
    shot("post-news", "post", t="news", title="أضفنا «الجامع الكامل» للأعظمي", sub="١٢ مجلدًا في الحديث الصحيح مرتبة على أبواب الفقه، بنصه المضبوط", foot="جديد المكتبة")
    shot("story-feature", "story", t="feature", title="كل أحاديث الموضوع في قائمة واحدة", sub="الصحيحان أولًا ثم السنن ثم بقية الكتب")
    shot("x-header", "x", t="brand", title="علم وعمل ودعوة", sub="على منهج أهل السنة والجماعة")
    shot("profile-640", "sm", t="brand")
    shot("welcome-1080x1080", "sq", t="brand", title="مرحبًا بكم في مكتبة الدعوة السلفية الرقمية", sub="كتب ومقالات وبيانات وفتاوى من تراث الدعوة السلفية بمصر", foot="علم وعمل ودعوة")
    shot("welcome-1080x1350", "post", t="brand", title="مرحبًا بكم في مكتبة الدعوة السلفية الرقمية", sub="على منهج أهل السنة والجماعة", foot="علم وعمل ودعوة")
    shot("thumb", "thumb", t="feature", title="جولة في مكتبة الدعوة السلفية الرقمية", sub="٥ دقائق تعرّفك بأقسامها")
