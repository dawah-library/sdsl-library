#!/usr/bin/env python3
"""تسجيل النصوص الطويلة بصوت بلا سقف ولا حصص: «٤ المحسَّن» (VoxCPM2 على خادم المستودع)، اعتمده المدير ٣٠ ديسمبر ٢٠٢٦ (ق-٧٥) — docs/hadith-voice.md
البداية: ركن «معنى الحديث» من شرح السنة. يُقرأ من النص المشكول جملة جملة، وتُفرَّغ كل جملة وتُقابل بأصلها وتُعاد إن خالفت.
لا يُسجَّل نص فيه آية (لا تُتلى بصوت آلي) ولا أرقام ولا نص بلا تشكيل محفوظ. والعينات في إصدار voice-bench، ولا يُنشر منها إلا ما أذن فيه المدير: publish يكتب data/sharh/audio.json بعد نقل الملفات إلى audio-sharh (nass-audio.yml بخيار publish).
  python3 tools/nass-audio.py plan [أرقام]      python3 tools/nass-audio.py gen <رقم حديث البخاري>      python3 tools/nass-audio.py publish <أرقام> <مجلد العينات>"""
import glob, hashlib, importlib.util as iu, json, os, re, subprocess, sys, time
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); D = os.path.join(ROOT, "data"); OUT = "/tmp/na"
ANCHOR = "https://github.com/dawah-library/sdsl-library/releases/download/voice-bench/vox-4-6.mp3"  # عينة الصوت الرابع: حديث البخاري ٦
STEPS, SEEDS, GOOD, BAD = 24, (7, 21, 99, 1234), 0.03, 0.12


def mod(n):
    s = iu.spec_from_file_location(n.replace("-", "_"), os.path.join(ROOT, "tools", n + ".py")); m = iu.module_from_spec(s); s.loader.exec_module(m); return m


sys.path.insert(0, os.path.join(ROOT, "tools")); HA, TK = mod("hadith-audio"), mod("tashkeel")


def spoken(t):
    """المكتوب ← المقروء: تُحذف المراجع وعلامات التنصيص، وتُفك الرموز إلى عباراتها."""
    t = re.sub(r"\[\[[^\]]*\]\]", "", t)
    for a, v in HA.SYM.items(): t = t.replace(a, " " + v + " ")
    t = re.sub("[«»\"“”()\\[\\]*]", " ", t); return re.sub(r"\s+([،.؛:؟!])", r"\1", re.sub(r"\s+", " ", t)).strip()


def text(n, Q=[None]):
    """(النص المقروء، سبب الترك)."""
    if Q[0] is None: Q[0] = HA.quran()
    i = "bukhari:" + n
    for f in glob.glob(os.path.join(D, "sharh", "c", "bukhari-*.json")):
        c = json.load(open(f, encoding="utf-8")).get(i)
        if not c: continue
        if c.get("hold"): return "", "محجوب"
        V = json.load(open(os.path.join(D, "tashkeel", "_sharh", os.path.basename(f)), encoding="utf-8")); P = []
        for k in ("murad", "ijmali", "usul"):
            t = (c.get("s") or {}).get(k)
            if not t: continue
            if TK.fnv(t) not in V: return "", "بلا تشكيل"
            P += [spoken(x) for x in TK.unpack(t, V[TK.fnv(t)]).split("\n") if x.strip()]
        t = "\n".join(P); w = HA.nz(t).split()
        if re.search("[{﴿0-9٠-٩]", t) or any(" ".join(w[k:k + 5]) in Q[0] for k in range(len(w) - 4)): return "", "فيه آية أو رقم"
        return t, "" if t else "فارغ"
    return "", "غير موجود"


def parts(t):
    P, b = [], ""
    for x in re.findall(r"[^.؟!:؛،\n]+[.؟!:؛،\n]*\s*", t):
        if len(b) > 90 or (b and re.search(r"[.؟!؛\n]\s*$", b) and len(b) > 25): P.append(b); b = ""
        b += x
    if HA.nz(b): P.append(b)
    return P


def engine():
    """(قارئ الجملة: يعيدها حتى يطابق لفظها، ومعدل العينات)؛ ومنه tools/rihla-audio.py."""
    import numpy as np, torch; from faster_whisper import WhisperModel; from rapidfuzz.distance import Levenshtein as L; from voxcpm import VoxCPM
    m = VoxCPM.from_pretrained("openbmb/VoxCPM2", load_denoiser=False, optimize=False); sr = m.tts_model.sample_rate; w = WhisperModel("large-v3-turbo", device="cpu", compute_type="int8")
    subprocess.run(["curl", "-sfL", "--retry", "3", "-o", "/tmp/a.mp3", ANCHOR], check=True); subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", "/tmp/a.mp3", "-ac", "1", "/tmp/anchor.wav"], check=True); at = mod("voice-bench").mt("6")
    rs = lambda x: np.interp(np.linspace(0, len(x) - 1, int(len(x) * 16000 / sr)), np.arange(len(x)), x).astype(np.float32)
    def best(s):
        B, g = None, HA.hom(HA.nz(s))
        for sd in SEEDS:
            torch.manual_seed(sd); x = np.asarray(m.generate(text=s, cfg_value=2.0, inference_timesteps=STEPS, reference_wav_path="/tmp/anchor.wav", prompt_wav_path="/tmp/anchor.wav", prompt_text=at), dtype=np.float32).squeeze()
            h = HA.hom(HA.nz(" ".join(z.text for z in w.transcribe(rs(x), language="ar", beam_size=3)[0]))); c = L.distance(h, g) / max(len(g), 1)
            if B is None or c < B[0]: k = np.where(np.abs(x) > 0.008)[0]; B = (c, x[max(0, k[0] - sr // 25):k[-1] + sr // 12] if len(k) else x, h)
            if c <= GOOD: break
        return B
    return best, sr


def gen(n):
    t, why = text(n)
    if not t: return print(n, "تُرك:", why)
    import numpy as np, soundfile as sf
    os.makedirs(OUT, exist_ok=True); t0 = time.time(); best, sr = engine(); O, R = [], []
    for s in parts(t):
        c, x, h = best(s.strip()); O += [x, np.zeros(int(sr * (0.9 if "\n" in s else 0.32 if s.strip()[-1] == "،" else 0.55)), np.float32)]; R.append([round(c, 3), s.strip(), h]); print(round(c, 3), HA.nz(s)[:70], "" if c <= GOOD else "| سُمع: " + h[:90], flush=True)
    sf.write(OUT + "/x.wav", np.concatenate(O), sr); f = "%s/sharh-%s.mp3" % (OUT, n)
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", OUT + "/x.wav", "-af", "loudnorm=I=-18:TP=-1.5:LRA=9", "-ar", "44100", "-b:a", "96k", f], check=True); os.remove(OUT + "/x.wav")
    d = sf.info(f).duration; bad = [r for r in R if r[0] > BAD]
    json.dump({"n": n, "sec": round(d, 1), "gen": round(time.time() - t0), "avg": round(sum(r[0] * len(r[1]) for r in R) / sum(len(r[1]) for r in R), 4), "bad": bad, "parts": R}, open("%s/sharh-%s.json" % (OUT, n), "w", encoding="utf-8"), ensure_ascii=False)
    print("الخلاصة", n, "ثوانٍ", round(d), "زمن", round(time.time() - t0), "جمل", len(R), "تحتاج سماعًا", len(bad), flush=True)


def publish(ns, d):
    """سطر لكل تسجيل: [ثوانٍ، بصمة الملف، بصمة النص المكتوب]؛ والواجهة تخفي ما تغيّر نصه بعد تسجيله. ويُرد ما خالف نصُّه الحالي ما سُجِّل."""
    p = os.path.join(D, "sharh", "audio.json"); M = json.load(open(p, encoding="utf-8")) if os.path.exists(p) else {"voice": "voxcpm2:4+", "items": {}}
    for n in ns.split(","):
        i = "bukhari:" + n; t, why = text(n); r = json.load(open("%s/sharh-%s.json" % (d, n), encoding="utf-8"))
        if why or HA.nz(t) != HA.nz(" ".join(x[1] for x in r["parts"])): print(n, "لم يُنشر:", why or "تغيّر نصه"); M["items"].pop(i, None); continue
        s = next(c[i]["s"] for c in (json.load(open(f, encoding="utf-8")) for f in glob.glob(os.path.join(D, "sharh", "c", "bukhari-*.json"))) if i in c)
        M["items"][i] = [r["sec"], hashlib.sha1(open("%s/sharh-%s.mp3" % (d, n), "rb").read()).hexdigest()[:10], TK.fnv("\n".join(s[k] for k in ("murad", "ijmali", "usul") if s.get(k)))]
    json.dump(M, open(p, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":")); print(len(M["items"]), "منشور")


if __name__ == "__main__":
    if sys.argv[1] == "publish": publish(sys.argv[2], sys.argv[3])
    elif sys.argv[1] == "gen": gen(sys.argv[2])
    else:
        for n in (sys.argv[2] if len(sys.argv) > 2 else "1,2,9,10,12,13,14,16,39,52").split(","):
            t, y = text(n); print(n, y or "%d حرفًا، %d جملة" % (len(HA.HAR.sub("", t)), len(parts(t))), "|", t[:230])
