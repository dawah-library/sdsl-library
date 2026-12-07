#!/usr/bin/env python3
"""استقبال فيديو لمرئيات المكتبة من رابط مؤقت (presigned أو مشاركة عامة): جلب → فحص ffprobe → غلاف → رفع إلى R2 → تسجيل draft.
الرابط يصل بمتغير البيئة MR_URL فقط ويُخفى في السجل؛ لا يُكتب في أي ملف. لا يوضع فيديو في المستودع.
المفاتيح في R2: murihat/<id>/video.<ext> و murihat/<id>/th.jpg. السجل: data/murihat.json (st=draft دائمًا؛ الاعتماد قرار المالك)."""
import importlib.util, json, os, re, subprocess, sys, tempfile, time, datetime, hashlib, urllib.request, urllib.parse, urllib.error
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REG = os.path.join(ROOT, "data", "murihat.json")
UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36"
MAX = 1500 * 1024 * 1024
EXT = {"mp4": "mp4", "webm": "webm", "mov": "mov", "m4v": "mp4"}


def die(msg):
    print("::error::" + msg); sys.exit(1)


def direct(url):
    m = re.search(r"drive\.google\.com/file/d/([A-Za-z0-9_-]{10,})", url) or re.search(r"drive\.google\.com/.*[?&]id=([A-Za-z0-9_-]{10,})", url)
    if m: return "https://drive.usercontent.google.com/download?id=%s&export=download&confirm=t" % m.group(1)
    return url


def fetch(url, dest):
    u = urllib.parse.urlparse(url)
    if u.scheme != "https": die("الرابط يجب أن يكون https.")
    last = None
    for t in range(3):
        try:
            r = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=90)
            ct = (r.headers.get("content-type") or "").lower()
            if "text/html" in ct: die("الرابط يعيد صفحة لا ملفًا: تأكد من المشاركة «لكل من لديه الرابط» أو من صلاحية الرابط المؤقت.")
            n = 0
            with open(dest, "wb") as o:
                while True:
                    b = r.read(1 << 20)
                    if not b: break
                    n += len(b)
                    if n > MAX: die("الملف أكبر من السقف (1.5 جيجابايت).")
                    o.write(b)
            return n
        except urllib.error.HTTPError as e:
            if e.code in (401, 403, 404, 410): die("تعذر الجلب (%d): الرابط منتهٍ أو غير مشارك." % e.code)
            last = e
        except Exception as e:
            last = e
        time.sleep(3 * (t + 1))
    die("تعذر الاتصال بالرابط: %s" % str(last)[:120])


def probe(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-print_format", "json", "-show_format", "-show_streams", path], capture_output=True, text=True)
    if r.returncode: die("الملف المجلوب ليس فيديو سليمًا.")
    j = json.loads(r.stdout); v = [s for s in j.get("streams", []) if s.get("codec_type") == "video"]
    if not v: die("لا مسار فيديو في الملف.")
    fm = (j.get("format", {}).get("format_name") or "")
    ext = "webm" if "webm" in fm else ("mov" if fm.startswith("mov") and "mp4" not in fm else "mp4")
    return float(j["format"].get("duration") or 0), ext, v[0].get("codec_name"), int(v[0].get("width") or 0), int(v[0].get("height") or 0)


def main():
    url = os.environ.get("MR_URL", "").strip()
    title = os.environ.get("MR_TITLE", "").strip()
    if not url or not title: die("الرابط والعنوان مطلوبان.")
    print("::add-mask::" + url)
    mid = os.environ.get("MR_ID", "").strip() or "m" + hashlib.sha1((title + str(time.time())).encode()).hexdigest()[:8]
    if not re.fullmatch(r"[A-Za-z0-9_-]{1,80}", mid): die("معرّف غير صالح.")
    reg = json.load(open(REG, encoding="utf-8"))
    if any(x["id"] == mid for x in reg["items"]): die("المعرّف مسجل من قبل: " + mid)
    with tempfile.TemporaryDirectory() as tmp:
        src = os.path.join(tmp, "in.bin"); n = fetch(direct(url), src)
        dur, ext, codec, w, h = probe(src)
        print("جُلب %d بايت، %.0f ثانية، %s %dx%d" % (n, dur, codec, w, h))
        th = os.path.join(tmp, "th.jpg")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(min(3, dur / 4)), "-i", src, "-frames:v", "1", "-vf", "scale=640:-2", "-q:v", "4", th], check=True)
        spec = importlib.util.spec_from_file_location("r2s", os.path.join(ROOT, "tools", "r2-store.py")); R = importlib.util.module_from_spec(spec); spec.loader.exec_module(R)
        s3 = R.client(); bucket = R.ENV.get("R2_BUCKET") or "dawah-books"
        vk, tk = "murihat/%s/video.%s" % (mid, ext), "murihat/%s/th.jpg" % mid
        if hasattr(s3, "prepare"): s3.prepare([vk, tk])
        s3.upload_file(src, bucket, vk, ExtraArgs={"ContentType": "video/" + ("quicktime" if ext == "mov" else ext), "CacheControl": "private, max-age=3600"})
        s3.upload_file(th, bucket, tk, ExtraArgs={"ContentType": "image/jpeg", "CacheControl": "private, max-age=3600"})
    e = {"id": mid, "title": title, "desc": os.environ.get("MR_DESC", ""), "dur": round(dur), "r2": "video." + ext, "th": True, "bytes": n, "w": w, "h": h,
         "ser": os.environ.get("MR_SER", ""), "sec": os.environ.get("MR_SEC", ""), "book": os.environ.get("MR_BOOK", ""), "lesson": os.environ.get("MR_LESSON", ""), "text": os.environ.get("MR_TEXT", ""),
         "st": "draft", "at": datetime.datetime.utcnow().strftime("%Y-%m-%dT%H:%MZ")}
    reg["items"].append({k: v for k, v in e.items() if v not in ("", None)})
    json.dump(reg, open(REG, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("سُجل draft:", mid, title)


if __name__ == "__main__":
    main()
