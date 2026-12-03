#!/usr/bin/env python3
"""عينات أصوات Orpheus الستة (canopylabs/orpheus-arabic-saudi عبر Groq، مجاني) للمراجعة ثم اعتماد المستخدم.
ترفع orpheus-<الاسم>.wav إلى إصدار audio-voices. ORPHEUS_ONLY=فهد,نورة لأصوات بعينها."""
import json, os, sys, time, urllib.request, urllib.error

KEY = os.environ.get("GROQ_API_KEY", "").strip()
if not KEY: sys.exit("لا مفتاح Groq (GROQ_API_KEY)")
MODEL = "canopylabs/orpheus-arabic-saudi"
VOICES = [("عبدالله", "abdullah"), ("فهد", "fahad"), ("سلطان", "sultan"), ("لولوة", "lulwa"), ("نورة", "noura"), ("عائشة", "aisha")]  # (الاسم للعرض، معرف Groq)
TEXT = "قَالَ مَالِكُ بْنُ دِينَارٍ رَحِمَهُ اللَّهُ: إِنَّ العَالِمَ إِذَا لَمْ يَعْمَلْ زَلَّتْ مَوْعِظَتُهُ عَنِ القُلُوبِ، كَمَا يَزِلُّ القَطْرُ عَنِ الصَّفَا. وَقَالَتْ حُورٌ: بِسْمِ اللَّهِ، نَبْدَأُ دَرْسَنَا بِإِذْنِ اللَّهِ."
only = [x for x in os.environ.get("ORPHEUS_ONLY", "").split(",") if x]
out = ".orpheus"; os.makedirs(out, exist_ok=True)
done = []
for v, vid in VOICES:
    if only and v not in only and vid not in only: continue
    body = json.dumps({"model": MODEL, "voice": vid, "input": TEXT, "response_format": "wav"}).encode()
    req = urllib.request.Request("https://api.groq.com/openai/v1/audio/speech", data=body,
                                 headers={"Authorization": "Bearer " + KEY, "Content-Type": "application/json", "User-Agent": "curl/8"})
    for a in range(4):
        try:
            data = urllib.request.urlopen(req, timeout=120).read()
            if len(data) < 2000: raise RuntimeError("صوت قصير: %d بايت" % len(data))
            open(os.path.join(out, "orpheus-%s.wav" % vid), "wb").write(data)  # اسم لاتيني: gh يلغي العربية من أسماء الملفات
            done.append(v); print("ok", v, len(data), flush=True); break
        except urllib.error.HTTPError as e:
            msg = e.read().decode("utf-8", "replace")[:300]
            print("HTTP", e.code, v, msg, flush=True)
            if e.code in (400, 404, 422): break
            time.sleep(5 + 5 * a)
        except Exception as e:
            print("err", v, str(e)[:200], flush=True); time.sleep(5 + 5 * a)
print("تم:", len(done), "من", len(only or VOICES))
