#!/usr/bin/env python3
"""قياس faster-whisper على معالج runner المجاني (مقارنة فقط، لا يغيّر شيئًا قائمًا): السرعة (RTF) والذاكرة وتوافق النص مع تفريغ Groq الخام لنفس الدرس."""
import json, os, re, resource, subprocess, sys, time, difflib
SRC = "https://cdn.anasalafy.com/materials/Audio/dr-yasser/feqh-alsonnah/001-2013-4-16-aqsam-almyaah.mp3"
SEC = int(os.environ.get("WB_SEC", "600"))
MODELS = [m for m in os.environ.get("WB_MODELS", "small,medium,large-v3-turbo,large-v3").split(",") if m]
def norm(t): return re.sub(r"[\u064B-\u0652\u0640]", "", re.sub(r"[^\u0621-\u064A\s]", " ", t)).split()
subprocess.run(["curl", "-sL", "-o", "/tmp/a.mp3", SRC], check=True)
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", "/tmp/a.mp3", "-t", str(SEC), "-ac", "1", "-ar", "16000", "/tmp/a.wav"], check=True)
ref = " ".join(json.load(open("data/books/tfqfsth01.orig.json"))["pages"])
res = {"cpu": os.cpu_count(), "mem_kb": int([l for l in open("/proc/meminfo") if l.startswith("MemTotal")][0].split()[1]), "audio_sec": SEC, "models": {}}
from faster_whisper import WhisperModel
for m in MODELS:
    try:
        t0 = time.time(); wm = WhisperModel(m, device="cpu", compute_type="int8"); tl = time.time() - t0
        t1 = time.time()
        segs, info = wm.transcribe("/tmp/a.wav", language="ar", vad_filter=True, beam_size=1, condition_on_previous_text=False)
        txt = " ".join(s.text.strip() for s in segs); tt = time.time() - t1
        w = norm(txt); r = norm(ref)[:int(len(w) * 1.15) + 20]
        sm = difflib.SequenceMatcher(None, w, r, autojunk=False).ratio()
        res["models"][m] = {"load_s": round(tl, 1), "transcribe_s": round(tt, 1), "rtf": round(tt / SEC, 3), "words": len(w), "agree_with_groq": round(sm, 3),
                            "peak_rss_mb": resource.getrusage(resource.RUSAGE_SELF).ru_maxrss // 1024, "sample": txt[:300]}
        print(m, res["models"][m], flush=True)
        del wm
    except Exception as e:
        res["models"][m] = {"error": str(e)[:200]}; print(m, "ERR", e, flush=True)
os.makedirs("data/bench", exist_ok=True)
json.dump(res, open("data/bench/wh-bench.json", "w"), ensure_ascii=False, indent=1)
