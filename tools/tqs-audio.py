#!/usr/bin/env python3
"""تسجيل مسبق لقصص ركن الطلائع إلى assets/tqs/<معرف>-<مرحلة>.mp3 وفهرس assets/tqs/index.json.
الصوت: Gemini معتمد من بنك الأصوات (docs/voice-bank.md)؛ الافتراضي Laomedeia (نسائي مبهج) لأن فئة القصص بنات والغالب نسائي (٥٢٥٩١٥٢٠).
ضابطا الجودة قبل التوليد: فحص التشكيل بمرورين مستقلين متفقين (tools/aigw.py tashkeel_two_pass؛ لا توليد إلا بحالة agree)
ثم قاموس النطق (pron.speakable). ما فشل الفحص أو تعذّر يُرحَّل للجولة التالية ولا يُنشر. أصوات Edge غير معتمدة ولا تُستعمل إطلاقًا (قرار المستخدم ٣ ديسمبر ٢٠٢٦).
يعيد التسجيل فقط ما تغيّر نصه أو قاموسه أو صوته (بصمات في index.json)، ولا يُشغَّل تسجيل إلا ببصمة مطابقة وok=1 (talaqasas.js)."""
import asyncio, importlib.util, json, os, re, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))


def _load(n):
    spec = importlib.util.spec_from_file_location(n, os.path.join(ROOT, "tools", n + ".py")); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m


TTS = _load("tts"); pron = __import__("pron")
OUT = os.path.join(ROOT, "assets", "tqs"); os.makedirs(OUT, exist_ok=True)
VOICE = os.environ.get("TQS_VOICE", "Laomedeia")  # نسائي معتمد بسماع المدير المباشر (52604021-52605315)
SINGLE = os.environ.get("GEMINI_SINGLE") == "1"  # وضع الاستعادة: محاولة واحدة وتسلسل كامل وتوقف فوري عند 429/403 (tools/gemguard.py)
FEMALE = {"Kore", "Aoede", "Leda", "Despina", "Erinome", "Gacrux", "Sulafat", "Vindemiatrix", "Achernar", "Autonoe", "Callirrhoe", "Laomedeia", "Pulcherrima", "Zephyr"}
if VOICE not in FEMALE:
    print("تنبيه:", VOICE, "ليس نسائيًّا؛ الفئة بنات والغالب يبقى نسائيًّا (52591520)", flush=True)
only = [x for x in os.environ.get("TQS_ONLY", "").split(",") if x]
CHECK = os.environ.get("TQS_TASHKEEL", "1") != "0"
idxp = os.path.join(OUT, "index.json")
idx = json.load(open(idxp, encoding="utf-8")) if os.path.exists(idxp) else {"items": {}}
idx["voice"] = "gemini:" + VOICE
base = json.load(open(os.path.join(ROOT, "data", "tala-qasas.json"), encoding="utf-8"))["items"]
L = pron.lex(); lh = pron.fnv(json.dumps(L, ensure_ascii=False)); idx["lex"] = lh
jobs = []
for it in base:
    if only and it["id"] not in only: continue
    for lv, txt in it["s"].items():
        k = it["id"] + "-" + lv; h = pron.fnv(txt)
        e = idx["items"].get(k)
        if e and e.get("ok") == 1 and e.get("h") == h and e.get("l") == lh and e.get("v") == VOICE and os.path.exists(os.path.join(OUT, k + ".mp3")): continue
        jobs.append((k, lv, txt, h))
print("المطلوب:", len(jobs), flush=True)
AIGW = None
if CHECK:
    try: AIGW = _load("aigw")
    except Exception as e: print("تعذر تحميل فاحص التشكيل؛ لا توليد بلا فحص:", e, flush=True)


OVRP = os.path.join(ROOT, "data", "tqs-tashkeel.json")
OVR = json.load(open(OVRP, encoding="utf-8")) if os.path.exists(OVRP) else {}


def vocalized(k, txt):
    """النص المولَّد منه: تجاوز مراجع يدويًا (data/tqs-tashkeel.json) أو مشكّل بمرورين متفقين فقط، وإلا None فلا توليد."""
    o = OVR.get(k)
    if o:
        assert re.sub(r"[\u064B-\u0652\u0670\uFE0F]", "", o) == re.sub(r"[\u064B-\u0652\u0670\uFE0F]", "", txt), "تجاوز %s لا يطابق حروف المصدر" % k
        return o
    if not CHECK or AIGW is None: return None
    try:
        r = AIGW.tashkeel_two_pass(txt)
        if r.get("status") == "agree" and r.get("draft"): return r["draft"]
        print("فحص التشكيل:", r.get("status"), r.get("why", ""), flush=True)
    except Exception as e:
        print("تعذر فحص التشكيل:", e, flush=True)
    return None


async def one(sem, k, lv, txt, h):
    async with sem:
        v = await asyncio.to_thread(vocalized, k, txt)
        if v is None:
            print("رُحّل (فحص):", k, flush=True); return
        sp = pron.speakable("\n".join(p for p in v.split("\n")), L)
        f = os.path.join(OUT, k + ".mp3")
        for a in range(1 if SINGLE else 5):
            try:
                await asyncio.to_thread(TTS.speak_gemini, sp, VOICE, f)
                d = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]).decode().strip())
                if d < 3: raise RuntimeError("قصير")
                idx["items"][k] = {"h": h, "l": lh, "d": round(d, 1), "v": VOICE, "ok": 1}
                print("ok", k, round(d), flush=True); return
            except Exception:
                if SINGLE: raise  # قاعدة الاستعادة: لا إعادة محاولة؛ يتوقف التشغيل كله
                await asyncio.sleep(3 + 4 * a)
        print("فشل", k, flush=True)


async def main():
    sem = asyncio.Semaphore(1 if SINGLE else 2)
    await asyncio.gather(*[one(sem, *j) for j in jobs])


try:
    asyncio.run(main())
except Exception as e:
    # بلوغ السقف اليومي الذاتي توقف طوعي لا عطل: يُحفظ ما سُجّل ويخرج بنجاح ليُودَع (git-save بعده)
    if type(e).__name__ != "CapReached": raise
    print("توقف طوعي:", e, flush=True)
finally:
    json.dump(idx, open(idxp, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))  # يُحفظ ما اكتمل حتى عند التوقف الفوري
print("المسجَّل:", len(idx["items"]))
