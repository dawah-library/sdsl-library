#!/usr/bin/env python3
"""توليد صورة فنية لغلاف قسم (art/heads/head-<k>.webp شريط ١٢٠٠×٣٠٠، وart/pages/cover-<k>.webp بطاقة ٨٠٠×٨٠٠)
بنمط أغلفة الأقسام القائمة: مكتبة علمية ضبابية الخلفية، وقطعة مركزية ذهبية، بألوان الكحلي والذهبي والبني.

يجرّب نماذج الصور بالترتيب (Imagen ثم Gemini للصور) على مفاتيح GEMINI_API_KEY…_20 حتى تنجح واحدة.
الاستخدام: python3 tools/art-gen.py <k> "<وصف القطعة المركزية بالإنجليزية>"
"""
import base64, io, json, os, sys, urllib.request, urllib.error
from PIL import Image
import gkeys  # لا طلب Gemini إلا عبر بوابة الميزانية (82704017 بند 3)
import sys as _s, os as _o; _s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))

STYLE = ("Photorealistic cinematic 3D render. Setting: a classic Islamic scholarly library interior, softly blurred "
         "background of dark wooden bookshelves with navy-blue and gold leather-bound books, a brass globe, warm window "
         "light, shallow depth of field, polished dark wooden desk in the foreground. Warm golden glow, subtle light rays, "
         "rich navy blue, gold and warm brown palette, elegant and calm, high detail. The centerpiece is centered and "
         "fully inside the middle horizontal band of the frame. No text, no letters, no writing, no people, no faces, no logos. Centerpiece: ")
KEYS = [os.environ.get(n, "").strip() for n in ["GEMINI_API_KEY"] + ["GEMINI_API_KEY_%d" % i for i in range(2, 21)]]
KEYS = [k for k in KEYS if k]
API = "https://generativelanguage.googleapis.com/v1beta/models/"


def post(url, body, key):
    rq = urllib.request.Request(url, json.dumps(body).encode(), {"Content-Type": "application/json", "x-goog-api-key": key})
    with urllib.request.urlopen(rq, timeout=180) as r:
        return json.loads(r.read())


def imagen(model, prompt, ar, key):
    j = post(API + model + ":predict", {"instances": [{"prompt": prompt}], "parameters": {"sampleCount": 1, "aspectRatio": ar}}, key)
    return base64.b64decode(j["predictions"][0]["bytesBase64Encoded"])


def gemini(model, prompt, ar, key):
    j = post(API + model + ":generateContent", {"contents": [{"parts": [{"text": prompt + " Aspect ratio " + ar + "."}]}],
                                                "generationConfig": {"responseModalities": ["TEXT", "IMAGE"], "imageConfig": {"aspectRatio": ar}}}, key)
    for p in j["candidates"][0]["content"]["parts"]:
        d = p.get("inlineData") or p.get("inline_data")
        if d: return base64.b64decode(d["data"])
    raise RuntimeError("no image part")


MODELS = [(imagen, "imagen-4.0-generate-001"), (imagen, "imagen-4.0-fast-generate-001"), (imagen, "imagen-3.0-generate-002"),
          (gemini, "gemini-2.5-flash-image"), (gemini, "gemini-2.0-flash-preview-image-generation")]


def gen(prompt, ar):
    for fn, m in MODELS:
        for i, k in enumerate(KEYS):
            try:
                b = fn(m, prompt, ar, k); print(f"✓ {m} (مفتاح {i + 1}) {ar}"); return Image.open(io.BytesIO(b)).convert("RGB")
            except urllib.error.HTTPError as e:
                msg = e.read().decode("utf8", "ignore")[:160].replace("\n", " "); print(f"✗ {m} مفتاح {i + 1}: {e.code} {msg}")
                if e.code in (400, 404) and "not found" in msg.lower(): break  # النموذج غير متاح: لا جدوى من بقية المفاتيح
                if e.code == 403 and i >= 2: break
            except Exception as e:
                print(f"✗ {m} مفتاح {i + 1}: {e}")
    raise SystemExit("تعذر توليد الصورة بكل النماذج والمفاتيح")


def fit(im, w, h):
    W, H = im.size; r = w / h
    if W / H > r: nw = int(H * r); im = im.crop(((W - nw) // 2, 0, (W - nw) // 2 + nw, H))
    else: nh = int(W / r); im = im.crop((0, (H - nh) // 2, W, (H - nh) // 2 + nh))
    return im.resize((w, h), Image.LANCZOS)


if __name__ == "__main__":
    k, subj = sys.argv[1], sys.argv[2]
    root = os.path.join(os.path.dirname(__file__), "..")
    wide = gen(STYLE + subj, "16:9")
    fit(wide, 1200, 300).save(os.path.join(root, "art/heads/head-%s.webp" % k), "WEBP", quality=80, method=6)
    sq = gen(STYLE + subj, "1:1")
    fit(sq, 800, 800).save(os.path.join(root, "art/pages/cover-%s.webp" % k), "WEBP", quality=78, method=6)
    print("حُفظ head-%s.webp وcover-%s.webp" % (k, k))
