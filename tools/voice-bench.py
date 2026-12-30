#!/usr/bin/env python3
"""مقارنة الأصوات العربية المفتوحة على متون البخاري (طلب المدير ٣٠ ديسمبر ٢٠٢٦: قراءة الحديث بصوت مجاني بلا حصص) — docs/hadith-voice.md
لا مفتاح ولا حصة: النماذج على خادم المستودع نفسه. ولا تغيّر شيئًا في الموقع: العينات أثر للاستماع، والأرقام في سجل التشغيل.
  python3 tools/voice-bench.py gen <silma|omni|habibi|super-M1|piper>     ثم     python3 tools/voice-bench.py score <اسم>"""
import json, os, re, subprocess, sys, time
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = "/tmp/vb"; os.makedirs(OUT, exist_ok=True)
IDS = os.environ.get("VB_IDS") or "1,6,9,13,33"


def texts():
    """المتن المشكول من بيانات الموقع بحروفه؛ والرموز تُفك إلى عبارتها."""
    M = json.load(open(os.path.join(ROOT, "data", "hadith", "k", "bukhari", "m0.json"), encoding="utf-8")); T = []
    for n in IDS.split(","):
        t = re.sub(r"\s+", " ", str(M[n]).replace("ﷺ", " صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ ")); t = re.sub(r"\[[^\]]*\]|[«»\"“”()]", " ", t)
        T.append((n, re.sub(r"\s+", " ", t).strip()[:420]))
    return T


def curl(u, f): os.path.exists(f) or subprocess.run(["curl", "-sfL", "--retry", "3", "-o", f, u], check=True); return f


def engine(e):
    """دالة (نص، ملف) لكل محرك؛ والصوت المرجعي عينة منشورة مع النموذج نفسه."""
    if e == "silma":
        from silma_tts.api import SilmaTTS
        m = SilmaTTS(); ref = curl("https://raw.githubusercontent.com/SILMA-AI/silma-tts/main/src/silma_tts/infer/ref_audio_samples/ar.ref.24k.wav", "/tmp/ref.wav")
        rt = "ويدقق النظر في القرآن الكريم وسائر الكتب السماوية ويتبع مسالك الرسل العظام عليهم الصلاة والسلام."
        return lambda t, f: m.infer(ref_file=ref, ref_text=rt, gen_text=t, file_wave=f, seed=7, speed=1)
    if e == "omni":
        import soundfile as sf, torch; from omnivoice import OmniVoice
        m = OmniVoice.from_pretrained("k2-fsa/OmniVoice", device_map="cpu", dtype=torch.float32)
        ref = curl("https://raw.githubusercontent.com/SILMA-AI/silma-tts/main/src/silma_tts/infer/ref_audio_samples/ar.ref.24k.wav", "/tmp/ref.wav")
        rt = "ويدقق النظر في القرآن الكريم وسائر الكتب السماوية ويتبع مسالك الرسل العظام عليهم الصلاة والسلام."
        return lambda t, f: sf.write(f, m.generate(text=t, ref_audio=ref, ref_text=rt, num_step=16)[0], 24000)
    if e == "vox":  # تصميم الصوت بالوصف، بلا تقليد لأحد
        import soundfile as sf; from voxcpm import VoxCPM
        m = VoxCPM.from_pretrained("openbmb/VoxCPM2", load_denoiser=False)
        return lambda t, f: sf.write(f, m.generate(text="(A mature man with a deep, warm, dignified voice, calm classical Arabic narration, slow and clear)" + t, cfg_value=2.0, inference_timesteps=10), m.tts_model.sample_rate)
    if e == "chatter":
        import soundfile as sf; from chatterbox.mtl_tts import ChatterboxMultilingualTTS
        m = ChatterboxMultilingualTTS.from_pretrained(device="cpu")
        return lambda t, f: sf.write(f, m.generate(t, language_id="ar", exaggeration=0.4, cfg_weight=0.5).squeeze().cpu().numpy(), m.sr)
    if e == "habibi":
        ref = curl("https://raw.githubusercontent.com/SWivid/Habibi-TTS/main/src/habibi_tts/assets/MSA.mp3", "/tmp/msa.mp3")
        rt = "كان اللعيب حاضرًا في العديد من الأنشطة والفعاليات المرتبطة بكأس العالم، مما سمح للجماهير بالتفاعل معه والتقاط الصور التذكارية."
        return lambda t, f: subprocess.run(["habibi-tts_infer-cli", "-m", "Specialized", "--dialect", "MSA", "--ref_audio", ref, "--ref_text", rt, "--gen_text", t, "--output_dir", OUT, "--output_file", os.path.basename(f), "--device", "cpu", "--nfe_step", "16"], check=True)
    if e.startswith("super"):  # super-M1 … super-M5
        from supertonic import TTS
        m = TTS(auto_download=True); st = m.get_voice_style(voice_name=(e.split("-") + ["M1"])[1])
        def go(t, f): w, _ = m.synthesize(text=t, voice_style=st, total_steps=10, speed=0.95, lang="ar"); m.save_audio(w, f)
        return go
    if e == "piper":
        b = "https://huggingface.co/rhasspy/piper-voices/resolve/main/ar/ar_JO/kareem/medium/ar_JO-kareem-medium.onnx"; curl(b, "/tmp/k.onnx"); curl(b + ".json", "/tmp/k.onnx.json")
        return lambda t, f: subprocess.run([sys.executable, "-m", "piper", "-m", "/tmp/k.onnx", "-f", f], input=t, text=True, check=True)
    raise SystemExit("محرك غير معروف: " + e)


def secs(f): return float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f], capture_output=True, text=True).stdout or 0)


def gen(e):
    t0 = time.time(); go = engine(e); print("تحميل النموذج: %d ث" % (time.time() - t0), flush=True); R = []
    for n, t in texts():
        f, t1 = "%s/%s-%s.wav" % (OUT, e, n), time.time()
        try: go(t, f); d = secs(f); g = time.time() - t1; R.append({"n": n, "gen": round(g, 1), "sec": round(d, 1), "rtf": round(g / max(d, .1), 2)})
        except Exception as x: R.append({"n": n, "err": str(x)[:300]})
        print(e, R[-1], flush=True); json.dump(R, open("%s/%s.json" % (OUT, e), "w"))
    if not any("rtf" in r for r in R): raise SystemExit("لم تُولَّد عينة")


def score(e):
    """الوضوح: يُفرَّغ الصوت ويُقابل بالمتن بلا حركات. قياس نسبي بين الأصوات، والحكم للسمع."""
    import numpy as np; from faster_whisper import WhisperModel; from rapidfuzz.distance import Levenshtein as L
    nz = lambda t: re.sub(r"\s+", " ", re.sub(r"[^\u0621-\u064a ]", "", re.sub(r"[أإآٱ]", "ا", t).replace("ى", "ي").replace("ة", "ه"))).strip()
    w = WhisperModel("large-v3-turbo", device="cpu", compute_type="int8"); T = dict(texts()); pcm = lambda f: np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", f, "-ac", "1", "-ar", "16000", "-f", "s16le", "-"], capture_output=True, check=True).stdout, np.int16).astype(np.float32) / 32768; R = json.load(open("%s/%s.json" % (OUT, e)))
    for r in R:
        if "rtf" not in r: continue
        h = nz(" ".join(s.text for s in w.transcribe(pcm("%s/%s-%s.wav" % (OUT, e, r["n"])), language="ar", beam_size=1)[0])); g = nz(T[r["n"]]); r["cer"] = round(L.distance(h, g) / max(len(g), 1), 3); r["heard"] = h[:200]; print(e, r, flush=True)
    ok = [r for r in R if "cer" in r]; print("الخلاصة", e, "خطأ الحروف", round(sum(r["cer"] for r in ok) / max(len(ok), 1), 3), "زمن التوليد لكل ثانية صوت", round(sum(r["gen"] for r in ok) / max(sum(r["sec"] for r in ok), .1), 2))
    json.dump(R, open("%s/%s.json" % (OUT, e), "w"), ensure_ascii=False)


def google(voices):
    """عينة بأصوات جوجل المعتمدة (إذن المدير ٣٠ ديسمبر): طلب واحد لكل صوت من نماذج الصوت وحدها، ويُذكر سبب كل رفض ليُعرف نوع الحصة."""
    import base64, urllib.error, urllib.request
    ks = [os.environ[k] for k in sorted(os.environ, key=lambda k: int(re.sub(r"\D", "", k) or 1)) if k.startswith("GEMINI_API_KEY") and os.environ[k]]; at = 0
    t = "\n\n".join(x[1] for x in texts())
    for v in voices.split(","):
        body = json.dumps({"contents": [{"parts": [{"text": t}]}], "generationConfig": {"responseModalities": ["AUDIO"], "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": v}}}}}).encode(); ok = 0
        for m in ("gemini-3.8-flash-tts", "gemini-3.1-flash-tts-preview", "gemini-2.5-flash-preview-tts"):
            for i in range(min(4, len(ks))):
                n = (at + i) % len(ks)
                try:
                    j = json.load(urllib.request.urlopen(urllib.request.Request("https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent" % m, data=body, headers={"content-type": "application/json", "x-goog-api-key": ks[n]}), timeout=240))
                    pcm = base64.b64decode(j["candidates"][0]["content"]["parts"][0]["inlineData"]["data"]); subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "s16le", "-ar", "24000", "-ac", "1", "-i", "-", "%s/google-%s.wav" % (OUT, v)], input=pcm, check=True)
                    print("نجح", v, m, "ترتيب المفتاح", n + 1, "ثوانٍ", round(len(pcm) / 48000, 1), j.get("usageMetadata"), flush=True); at = n + 1; ok = 1; break
                except urllib.error.HTTPError as e:
                    b = e.read().decode("utf-8", "ignore"); print("رُفض", v, m, "ترتيب المفتاح", n + 1, e.code, sorted(set(re.findall(r'"quota(?:Id|Value)": "([^"]+)"', b))), re.sub(r"\s+", " ", b)[:160] if e.code != 429 else "", flush=True)
                except Exception as e: print("تعذر", v, m, type(e).__name__, flush=True)
            if ok: break


if __name__ == "__main__": {"gen": gen, "score": score, "google": google}[sys.argv[1]](sys.argv[2])
