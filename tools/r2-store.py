#!/usr/bin/env python3
"""مخزن الكتب المصورة على Cloudflare R2.

لكل كتاب مصور يُرفع إلى R2:
  books/<id>/book.pdf          الملف الأصلي (للتنزيل والحفظ الدائم)
  books/<id>/p0001.webp …      صورة خفيفة لكل صفحة (نحو 100 ك.ب) يعرضها القارئ بجوار النص
ثم يُكتب في data/catalog.json للكتاب: img="r2" و imgN (عدد الصفحات) و pdf="r2".
المخزن خاص (غير عام): القارئ يطلب روابط مؤقتة موقَّعة من /api/pages للأعضاء المسجلين فقط.

الاستعمال:
  python3 tools/r2-store.py            يرفع كل كتاب له نسخة في pdf/ ولم يُرفع بعد
  python3 tools/r2-store.py <id> ...   كتب بعينها (ولو رُفعت من قبل)
يعمل فقط إذا ضُبطت الأسرار: R2_ACCOUNT_ID و R2_ACCESS_KEY_ID و R2_SECRET_ACCESS_KEY و R2_BUCKET
وإلا يخرج بهدوء.
لا يحذف شيئًا من المستودع.
"""
import json, os, subprocess, sys, tempfile, datetime, urllib.request

# الموقع خلف جدار Cloudflare يرفض توقيع urllib الافتراضي (خطأ 1010): ترويسة متصفح لكل الطلبات
_UA_OPENER = urllib.request.build_opener(); _UA_OPENER.addheaders = [("User-Agent", "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36 sdsl-bot")]; urllib.request.install_opener(_UA_OPENER)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CAT = os.path.join(ROOT, "data", "catalog.json")
ENV = {k: os.environ.get(k, "").strip() for k in ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET"]}
WIDTH = int(os.environ.get("R2_IMG_WIDTH", "1100"))
QUALITY = int(os.environ.get("R2_IMG_QUALITY", "62"))


SITE = os.environ.get("SITE_URL", "https://dawahlibrary.org").rstrip("/")


class OidcUploader:
    """بلا مفاتيح في GitHub: المهمة تثبت هويتها برمز OIDC، فيعطيها الموقع (/api/r2put) روابط رفع مؤقتة."""
    def __init__(self): self.urls = {}
    def token(self):
        import urllib.request
        u = os.environ["ACTIONS_ID_TOKEN_REQUEST_URL"] + "&audience=sdsl-library"
        r = urllib.request.Request(u, headers={"Authorization": "bearer " + os.environ["ACTIONS_ID_TOKEN_REQUEST_TOKEN"]})
        return json.loads(urllib.request.urlopen(r, timeout=30).read())["value"]
    def prepare(self, keys):
        import urllib.request
        for i in range(0, len(keys), 200):
            body = json.dumps({"keys": keys[i:i + 200]}).encode()
            r = urllib.request.Request(SITE + "/api/r2put", data=body, method="POST", headers={"content-type": "application/json", "authorization": "Bearer " + self.token()})
            self.urls.update(json.loads(urllib.request.urlopen(r, timeout=60).read())["urls"])
    def upload_file(self, path, bucket, key, ExtraArgs=None):
        import urllib.request
        if key not in self.urls: self.prepare([key])
        h = {"Content-Type": (ExtraArgs or {}).get("ContentType", "application/octet-stream")}
        for t in range(4):
            try:
                with open(path, "rb") as f: urllib.request.urlopen(urllib.request.Request(self.urls[key], data=f.read(), method="PUT", headers=h), timeout=300).read()
                return
            except Exception as e:
                if t == 3: raise
                print("  إعادة رفع", key, e); import time; time.sleep(3 * (t + 1))


def client():
    if not (ENV["R2_ACCESS_KEY_ID"] and ENV["R2_SECRET_ACCESS_KEY"] and ENV["R2_ACCOUNT_ID"]):  # بلا رقم الحساب: رفع عبر الموقع برمز OIDC
        return OidcUploader()
    import boto3
    from botocore.config import Config
    return boto3.client("s3", endpoint_url="https://%s.r2.cloudflarestorage.com" % ENV["R2_ACCOUNT_ID"],
                        aws_access_key_id=ENV["R2_ACCESS_KEY_ID"], aws_secret_access_key=ENV["R2_SECRET_ACCESS_KEY"],
                        region_name="auto", config=Config(retries={"max_attempts": 5, "mode": "standard"}))


def pages(pdf):
    out = subprocess.run(["pdfinfo", pdf], capture_output=True, text=True).stdout
    for line in out.splitlines():
        if line.startswith("Pages:"): return int(line.split()[1])
    return 0


def fetch(bid):
    """ملف الكتاب من المخزن إلى مجلد مؤقت، بلا حفظ في المستودع."""
    from importlib import util
    argv, sys.argv = sys.argv, sys.argv[:1]; sp = util.spec_from_file_location("ocr_pdf", os.path.join(ROOT, "tools", "ocr-pdf.py")); O = util.module_from_spec(sp); sp.loader.exec_module(O); sys.argv = argv
    return O.local_pdf(bid)


def store(s3, bid, pdf, keep_pdf=False):
    from PIL import Image
    n = pages(pdf)
    if not n: print("  تعذر قراءة", pdf); return None
    pre = "books/%s/" % bid
    if hasattr(s3, "prepare"): s3.prepare(([] if keep_pdf else [pre + "book.pdf"]) + [pre + "p%04d.webp" % k for k in range(1, n + 1)])
    if not keep_pdf: s3.upload_file(pdf, ENV["R2_BUCKET"], pre + "book.pdf",
                   ExtraArgs={"ContentType": "application/pdf", "CacheControl": "public, max-age=31536000, immutable"})
    total = 0
    with tempfile.TemporaryDirectory() as tmp:
        for a in range(1, n + 1, 20):  # دفعات حتى لا يمتلئ القرص في الكتب الكبيرة
            b = min(n, a + 19)
            subprocess.run(["pdftoppm", "-r", "130", "-f", str(a), "-l", str(b), "-png", pdf, os.path.join(tmp, "x")], check=True)
            for f in sorted(os.listdir(tmp)):
                if not f.endswith(".png"): continue
                k = int(f.rsplit("-", 1)[1][:-4]); src = os.path.join(tmp, f); dst = src[:-4] + ".webp"
                im = Image.open(src); im = im.convert("RGB")
                if im.width > WIDTH: im = im.resize((WIDTH, round(im.height * WIDTH / im.width)), Image.LANCZOS)
                im.save(dst, "WEBP", quality=QUALITY, method=6)
                total += os.path.getsize(dst)
                s3.upload_file(dst, ENV["R2_BUCKET"], pre + "p%04d.webp" % k,
                               ExtraArgs={"ContentType": "image/webp", "CacheControl": "public, max-age=31536000, immutable"})
                os.remove(src); os.remove(dst)
            print("  صفحات %d–%d من %d" % (a, b, n))
    print("  تم: %d صفحة، متوسط الصورة %d ك.ب" % (n, total / n / 1024))
    return n


def main():
    if not (all(ENV.values()) or os.environ.get("ACTIONS_ID_TOKEN_REQUEST_URL")):
        print("مخزن R2 غير مضبوط بعد (الأسرار ناقصة) — تخطٍّ."); return
    ENV["R2_BUCKET"] = ENV["R2_BUCKET"] or "dawah-books"
    cat = json.load(open(CAT, encoding="utf-8"))
    want = set(sys.argv[1:])
    todo = []
    for b in cat["books"]:
        local = os.path.join(ROOT, "pdf", b["id"] + ".pdf")
        if want and b["id"] not in want: continue
        if b.get("pdf", "").startswith("pdf/") and b["pdf"] != "pdf/%s.pdf" % b["id"]: continue  # مجلد يشارك ملف كتاب آخر
        if not want and (b.get("img") or not os.path.exists(local)): continue
        if os.path.exists(local): todo.append((b, local))
        elif want and b.get("pdf") == "r2" and not b.get("img"): todo.append((b, None))  # ملفه في المخزن ولم تُجهز صور صفحاته
        elif want: print("لا توجد نسخة محلية للكتاب", b["id"])
    if not todo: print("لا جديد للرفع."); return
    s3 = client()
    for b, local in todo:
        print("==", b["id"], b.get("title", ""))
        got = local is None; local = local or fetch(b["id"])
        if not local: continue
        n = store(s3, b["id"], local, keep_pdf=got)
        if got: os.remove(local)
        if not n: continue
        b["img"] = "r2"
        b["imgN"] = n
        # النسخة المحلية لا تبقى في المستودع بعد رفعها (تُجلب من المخزن عند الحاجة)
        b["pdf"] = "r2"
        # كتب المجموعة المتعددة المجلدات التي تشترك في الملف نفسه
        for x in cat["books"]:
            if x is not b and x.get("pdf") == "pdf/%s.pdf" % b["id"]:
                x.update({k: b[k] for k in ("img", "imgN", "pdfLocal", "pdf")})
    cat["version"] = int(datetime.datetime.now().timestamp() * 1000)
    json.dump(cat, open(CAT, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__":
    main()
