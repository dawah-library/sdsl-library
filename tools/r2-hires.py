#!/usr/bin/env python3
"""صور صفحات أوضح للمصورة (شكوى الدرس الجماعي: المصورة غير واضحة على الهاتف).
السبب المقيس: صور المخزن كانت تُرسَم بـ130 نقطة/بوصة (عرض ≈929 بكسل) من أصل ممسوح بـ300 نقطة (2215 بكسل) ثم WEBP جودة 62،
فتضعف أقلام الحروف الدقيقة عند التكبير. هنا: تحميل PDF الأصلي من أرشيف الإنترنت (عام) وإعادة رسم كل صفحة بـ DPI أعلى بتدرج رمادي،
ورفعها لمفاتيحها نفسها books/<id>/pNNNN.webp عبر رابط الرفع المؤقت (OIDC) بلا أسرار. الأصل PDF يبقى كما هو.
الاستعمال: r2-hires.py <id> <رابط PDF> [DPI] [العرض الأقصى] [الجودة]"""
import importlib.util, os, subprocess, sys, tempfile, urllib.request
spec = importlib.util.spec_from_file_location("r2s", os.path.join(os.path.dirname(__file__), "r2-store.py")); R = importlib.util.module_from_spec(spec); spec.loader.exec_module(R)
from PIL import Image
def main():
    bid, url = sys.argv[1], sys.argv[2]
    dpi = int(sys.argv[3]) if len(sys.argv) > 3 else 200; W = int(sys.argv[4]) if len(sys.argv) > 4 else 1500; Q = int(sys.argv[5]) if len(sys.argv) > 5 else 74
    R.ENV["R2_BUCKET"] = R.ENV["R2_BUCKET"] or "dawah-books"
    s3 = R.client(); pre = "books/%s/" % bid
    with tempfile.TemporaryDirectory() as tmp:
        pdf = os.path.join(tmp, "b.pdf"); r = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 sdsl-bot"})
        open(pdf, "wb").write(urllib.request.urlopen(r, timeout=600).read())
        n = R.pages(pdf); print(bid, "صفحات", n, flush=True)
        if hasattr(s3, "prepare"): s3.prepare([pre + "p%04d.webp" % k for k in range(1, n + 1)])
        total = 0
        for a in range(1, n + 1, 20):
            b = min(n, a + 19)
            subprocess.run(["pdftoppm", "-r", str(dpi), "-gray", "-f", str(a), "-l", str(b), "-png", pdf, os.path.join(tmp, "x")], check=True)
            for f in sorted(os.listdir(tmp)):
                if not f.endswith(".png"): continue
                k = int(f.rsplit("-", 1)[1][:-4]); src = os.path.join(tmp, f); dst = src[:-4] + ".webp"
                im = Image.open(src).convert("L")
                if im.width > W: im = im.resize((W, round(im.height * W / im.width)), Image.LANCZOS)
                im.save(dst, "WEBP", quality=Q, method=6); total += os.path.getsize(dst)
                s3.upload_file(dst, R.ENV["R2_BUCKET"], pre + "p%04d.webp" % k, ExtraArgs={"ContentType": "image/webp", "CacheControl": "public, max-age=86400"})
                os.remove(src); os.remove(dst)
        print("تم %s: متوسط الصورة %d ك.ب، المجموع %.1f م.ب" % (bid, total / n / 1024, total / 1048576), flush=True)
main()
