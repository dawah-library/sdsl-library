#!/usr/bin/env python3
"""تسجيل مسبق لقصص ركن الطلائع إلى assets/tqs/<معرف>-<مرحلة>.mp3 وفهرس assets/tqs/index.json.
معطَّل: كان يولّد بصوت Edge (حامد)، وأصوات Edge غير معتمدة وأُزيلت من الموقع (قرار المستخدم ٣ ديسمبر ٢٠٢٦)؛ لا إعادة تسجيل حتى اعتماد صوت بديل. الملفات المنشورة القائمة تبقى كما هي بانتظار قرار الاستبدال."""
import sys
sys.exit("معطَّل: أصوات Edge غير معتمدة وأُزيلت من الموقع (قرار المستخدم ٣ ديسمبر ٢٠٢٦)؛ لا يُعاد تسجيل قصص الطلائع حتى اعتماد صوت بديل")
import asyncio, json, os, subprocess
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pron
import edge_tts
ROOT = pron.ROOT; OUT = os.path.join(ROOT, "assets", "tqs"); os.makedirs(OUT, exist_ok=True)
VOICE = os.environ.get("TQS_VOICE", "ar-SA-HamedNeural")
RATE = {"t1": "-12%", "t2": "-8%", "t3": "-4%"}
only = [x for x in os.environ.get("TQS_ONLY", "").split(",") if x]
idxp = os.path.join(OUT, "index.json")
idx = json.load(open(idxp, encoding="utf-8")) if os.path.exists(idxp) else {"items": {}}
idx["voice"] = VOICE
base = json.load(open(os.path.join(ROOT, "data", "tala-qasas.json"), encoding="utf-8"))["items"]
L = pron.lex(); lh = pron.fnv(json.dumps(L, ensure_ascii=False)); idx["lex"] = lh
jobs = []
for it in base:
    if only and it["id"] not in only: continue
    for lv, txt in it["s"].items():
        k = it["id"] + "-" + lv; h = pron.fnv(txt)
        e = idx["items"].get(k)
        if e and e.get("h") == h and e.get("l") == lh and os.path.exists(os.path.join(OUT, k + ".mp3")): continue
        jobs.append((k, lv, txt, h))
print("المطلوب:", len(jobs))
async def one(sem, k, lv, txt, h):
    async with sem:
        sp = pron.speakable("\n".join(p for p in txt.split("\n")), L)
        f = os.path.join(OUT, k + ".mp3")
        for a in range(5):
            try:
                await edge_tts.Communicate(sp, VOICE, rate=RATE.get(lv, "-8%")).save(f)
                d = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]).decode().strip())
                if d < 3: raise RuntimeError("قصير")
                idx["items"][k] = {"h": h, "l": lh, "d": round(d, 1)}; print("ok", k, round(d)); return
            except Exception as e:
                await asyncio.sleep(3 + 4 * a)
        print("فشل", k)
async def main():
    sem = asyncio.Semaphore(3)
    await asyncio.gather(*[one(sem, *j) for j in jobs])
asyncio.run(main())
json.dump(idx, open(idxp, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print("المسجَّل:", len(idx["items"]))
