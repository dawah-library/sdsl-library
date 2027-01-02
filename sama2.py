"""سماع ثالث ورابع مستقلان: Qwen3-ASR (بلا نص المدارج، لأنه ينسخه) وNVIDIA FastConformer العربي. الناتج out/<المادة>/<الرقم>.<الأداة>.json"""
import argparse, collections, gzip, json, os, re, subprocess, time, urllib.parse, urllib.request
import sharh_tr as s
N = lambda t: re.sub(r"\s+", " ", re.sub(r"[^ء-ي ]", " ", re.sub("[إأآٱ]", "ا", re.sub("[\u064b-\u0652\u0670\u0640]", "", t))).replace("ى", "ي").replace("ة", "ه")).strip()
TERMS = "ابن القيم، مدارج السالكين، منازل السائرين، الهروي، الفناء، الشهود، الربوبية، الإلهية، الأسماء والصفات، الصراط المستقيم."
class Ref:
    def __init__(r):
        r.L = [l.rstrip("\n").split("\t", 1) for l in gzip.open("ref/madarij.txt.gz", "rt", encoding="utf-8")]; r.ix = collections.defaultdict(set)
        for i, (_, t) in enumerate(r.L):
            w = N(t).split()
            for j in range(len(w) - 2): r.ix[tuple(w[j:j + 3])].add(i)
    def near(r, text, k=3):
        w = N(text).split(); c = collections.Counter()
        for j in range(len(w) - 2):
            h = r.ix.get(tuple(w[j:j + 3]), ())
            for i in h: c[i] += 1 / len(h)
        top = [i for i, v in c.most_common(k) if v >= 2]
        return " ".join(r.L[i][1] for i in sorted(top))[:2200]
def cuts(wav, lo=18, hi=28):
    """يقطع عند السكتات"""
    e = subprocess.run(["ffmpeg", "-i", wav, "-af", "silencedetect=noise=-32dB:d=0.25", "-f", "null", "-"], capture_output=True, text=True).stderr
    S = [(float(a) + float(b)) / 2 for a, b in zip(re.findall(r"silence_start: ([\d.]+)", e), re.findall(r"silence_end: ([\d.]+)", e))]
    D = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", wav], capture_output=True, text=True).stdout); C = [0.0]
    while D - C[-1] > hi:
        g = [x for x in S if C[-1] + lo <= x <= C[-1] + hi]; C.append(g[-1] if g else C[-1] + hi)
    return list(zip(C, C[1:] + [D]))
def main():
    a = argparse.ArgumentParser(); a.add_argument("--item"); a.add_argument("--no", type=int); a.add_argument("--engine"); o = a.parse_args(); t0 = time.time()
    title, src = s.items(o.item)[o.no]; out = "out/" + o.item
    with urllib.request.urlopen(urllib.request.Request(src, headers=s.UA), timeout=900) as r, open("src.mp3", "wb") as f: f.write(r.read())
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", "src.mp3", "-vn", "-ac", "1", "-ar", "16000", "-af", "highpass=f=80,loudnorm", "m.wav"], check=True)
    C = cuts("m.wav"); P = []
    for i, (x, y) in enumerate(C):
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", str(x), "-to", str(y), "-i", "m.wav", "c%04d.wav" % i], check=True); P.append("c%04d.wav" % i)
    if o.engine == "qwen":
        import torch; from qwen_asr import Qwen3ASRModel
        m = Qwen3ASRModel.from_pretrained("Qwen/Qwen3-ASR-1.7B", dtype=torch.float32, device_map="cpu", max_inference_batch_size=1, max_new_tokens=512); R = Ref()
        W = [g for r in json.load(open("%s/%03d.json" % (out, o.no), encoding="utf-8"))["rows"] for g in r["seg"]]; T = []
        for (x, y), p in zip(C, P):
            c = R.near(" ".join(g[1] for g in W if x - 8 <= g[0] <= y + 4)); T.append({"t": m.transcribe(audio=p, context=TERMS,  # لا يُعطى نص المدارج: جُرِّب فصار ينسخه بدل أن يسمع
                 language="Arabic")[0].text, "ctx": False}); print(round(x), T[-1]["t"][:80], flush=True)
    else:
        import nemo.collections.asr as A
        if o.engine == "sabeq":
            from huggingface_hub import hf_hub_download
            m = A.models.EncDecHybridRNNTCTCBPEModel.restore_from(hf_hub_download("MostafaAhmed98/Sabeq-ASR", "model.nemo"), map_location="cpu")
        else: m = A.models.ASRModel.from_pretrained("nvidia/stt_ar_fastconformer_hybrid_large_pc_v1.0", map_location="cpu")
        m.eval(); print("تحميل", round(time.time() - t0), flush=True)
        T = [{"t": getattr(h, "text", h)} for h in m.transcribe(P, batch_size=4)]
    json.dump({"no": o.no, "title": title, "engine": o.engine, "rows": [dict(at=round(x, 1), to=round(y, 1), **t) for (x, y), t in zip(C, T)]}, open("%s/%03d.%s.json" % (out, o.no, o.engine), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("ثانية", round(time.time() - t0), "طول", round(C[-1][1]))
if __name__ == "__main__": main()
