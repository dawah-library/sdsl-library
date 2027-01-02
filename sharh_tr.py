#!/usr/bin/env python3
"""تفريغ سلسلة دروس صوتية بسماعين ومقابلتهما.
  python3 sharh_tr.py --item dr-yasser-mudareg-1 --only 49,71,72 --out out --matn madarij.txt
  python3 sharh_tr.py --files a.mp3 b.mp3 --out out
لكل درس: <الرقم>.txt نص بالدقائق، و<الرقم>.json الأصل، ومواضع الخلاف بين السماعين معلَّمة ⟦…⟧ للمراجعة.
السماع الأول: Cohere إن وُجد COHERE_API_KEY، وإلا Whisper large-v3. والثاني: Whisper دائمًا، ومنه التوقيت."""
import argparse, difflib, json, os, re, subprocess, sys, tempfile, time, urllib.error, urllib.parse, urllib.request, uuid
UA = {"User-Agent": "Mozilla/5.0 sharh-tr/1.0"}; SEG = 300
GHOST = re.compile(r"اشتركوا? في القناة|ترجمة نانسي|نانسي قنقر|شكرا للمشاهدة")
def norm(w): return re.sub(r"[^\w]|[\u064b-\u0652\u0670\u0640]", "", w).translate(str.maketrans("أإآىة", "اااية"[:3] + "يه"))
def run(*a): subprocess.run(a, check=True, capture_output=True)
def items(item):
    d = json.load(urllib.request.urlopen(urllib.request.Request("https://archive.org/metadata/" + item, headers=UA), timeout=60)); R = {}
    for f in d["files"]:
        m = re.match(r"(\d{1,3})", os.path.basename(f["name"]))
        if m and f["name"].lower().endswith((".mp3", ".ogg")) and f.get("source") == "original":
            R[int(m[1])] = (os.path.basename(f["name"]), "https://archive.org/download/%s/%s" % (item, urllib.parse.quote(f["name"])))
    return R
def cohere(p):
    k = os.environ.get("COHERE_API_KEY", "").strip()
    if not k: return None
    b = uuid.uuid4().hex; body = b"".join(('--%s\r\nContent-Disposition: form-data; name="%s"\r\n\r\n%s\r\n' % (b, x, y)).encode() for x, y in (("model", os.environ.get("CO_MODEL", "cohere-transcribe-2.0")), ("language", "ar")))
    body += ('--%s\r\nContent-Disposition: form-data; name="file"; filename="a.mp3"\r\nContent-Type: audio/mpeg\r\n\r\n' % b).encode() + open(p, "rb").read() + ("\r\n--%s--\r\n" % b).encode()
    for i in range(3):
        try: return json.load(urllib.request.urlopen(urllib.request.Request("https://api.cohere.com/v2/audio/transcriptions", data=body, headers={"content-type": "multipart/form-data; boundary=" + b, "authorization": "Bearer " + k}), timeout=600)).get("text")
        except urllib.error.HTTPError as e:
            if e.code in (401, 402, 403): return None
            time.sleep(20 * (i + 1))
        except Exception: time.sleep(5)
    return None
def pcm(p):
    import numpy as np  # فك الصوت بـ ffmpeg لا بمكتبة av، لاختلاف نسخها
    r = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", p, "-f", "s16le", "-ac", "1", "-ar", "16000", "-"], check=True, capture_output=True).stdout
    return np.frombuffer(r, dtype=np.int16).astype(np.float32) / 32768
def merge(a, b):
    """نص السماع الأول، وما خالفه فيه الثاني يُعلَّم: ⟦الأول|الثاني⟧."""
    A, B = a.split(), b.split(); out = []; dif = 0
    for t, i, j, k, l in difflib.SequenceMatcher(None, [norm(x) for x in A], [norm(x) for x in B], autojunk=False).get_opcodes():
        if t == "equal": out += A[i:j]
        else: out.append("⟦%s|%s⟧" % (" ".join(A[i:j]), " ".join(B[k:l]))); dif += max(j - i, l - k)
    return " ".join(out), 1 - dif / max(len(A), len(B), 1)
def lesson(no, title, src, out, model, prompt):
    with tempfile.TemporaryDirectory() as T:
        if src.startswith("http"):
            s = T + "/src"
            with urllib.request.urlopen(urllib.request.Request(src, headers=UA), timeout=900) as r, open(s, "wb") as o: o.write(r.read())
        else: s = src
        run("ffmpeg", "-y", "-i", s, "-vn", "-ac", "1", "-ar", "16000", "-af", "highpass=f=80,loudnorm", T + "/m.wav")
        run("ffmpeg", "-y", "-i", T + "/m.wav", "-f", "segment", "-segment_time", str(SEG), "-b:a", "64k", T + "/p%03d.mp3")
        rows = []
        for n, p in enumerate(sorted(x for x in os.listdir(T) if x.startswith("p"))):
            p = T + "/" + p; c = cohere(p)
            S = [x for x in model.transcribe(pcm(p), language="ar", beam_size=5, vad_filter=True, condition_on_previous_text=False, initial_prompt=prompt)[0] if not GHOST.search(x.text)]
            w = " ".join(x.text.strip() for x in S); t, ag = merge(c, w) if c else (w, None)
            rows.append({"at": n * SEG, "first": c, "second": w, "text": t, "agree": ag, "seg": [[round(n * SEG + x.start, 1), x.text.strip(), round(x.avg_logprob, 2)] for x in S]})
    json.dump({"no": no, "title": title, "src": src, "rows": rows}, open("%s/%03d.json" % (out, no), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    with open("%s/%03d.txt" % (out, no), "w", encoding="utf-8") as f:
        f.write("# %s\n" % title + "".join("\n[%02d:%02d]%s\n%s\n" % (r["at"] // 60, r["at"] % 60, "" if r["agree"] is None else " اتفاق السماعين %d%%" % (r["agree"] * 100), r["text"]) for r in rows))
    return sum(len(r["second"].split()) for r in rows)
def main():
    a = argparse.ArgumentParser(); a.add_argument("--item"); a.add_argument("--only", default=""); a.add_argument("--files", nargs="*", default=[]); a.add_argument("--out", default="out")
    a.add_argument("--model", default="large-v3"); a.add_argument("--minutes", type=float, default=300)
    a.add_argument("--prompt", default="درس للشيخ ياسر برهامي في شرح كتاب مدارج السالكين لابن القيم على منازل السائرين للهروي: الفناء والشهود والجمع والفرق والاصطلام والحقيقة الكونية.")
    o = a.parse_args(); os.makedirs(o.out, exist_ok=True); from faster_whisper import WhisperModel
    L = {i + 1: (os.path.basename(f), f) for i, f in enumerate(o.files)} if o.files else items(o.item)
    W = [int(x) for x in o.only.split(",") if x] or sorted(L); m = WhisperModel(o.model, device="cpu", compute_type="int8"); end = time.time() + o.minutes * 60
    for no in W:
        if no not in L or os.path.exists("%s/%03d.json" % (o.out, no)): continue
        if time.time() > end: print("انتهى الوقت، ويُستأنف من", no); break
        t = time.time()
        try: print(no, L[no][0], "كلمات:", lesson(no, *L[no], o.out, m, o.prompt), "ثانية:", round(time.time() - t), flush=True)
        except Exception as e: print("تعذر", no, str(e)[:200], flush=True)
if __name__ == "__main__": main()
