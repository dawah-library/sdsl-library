"""سماع سريع للسلسلتين كاملتين بأداة NVIDIA العربية: النموذج يُحمّل مرة، ويُحفظ كل درس فور تمامه. python3 sama3.py <الجهاز> <عدد الأجهزة>"""
import json, os, subprocess, sys, time, urllib.request
import sharh_tr as s
from sama2 import cuts
K, N = int(sys.argv[1]), int(sys.argv[2]); sh = lambda c: subprocess.run(c, shell=True, capture_output=True, text=True); t0 = time.time()
sh('git config user.name "sdsl-bot"; git config user.email "sdsl-bot@users.noreply.github.com"')
OLD = {int(x) for l in open("sama2.txt", encoding="utf-8") if l.strip().endswith(": nemo") for x in l.split(":")[1].split(",")}
L = [(it, no, v) for it in ("dr-yasser-mudareg-2", "dr-yasser-mudareg-1") for no, v in sorted(s.items(it).items()) if not os.path.exists("out/%s/%03d.nemo.json" % (it, no)) and not (it.endswith("-1") and no in OLD)]
print("الدروس كلها", len(L)); L = L[K::N]
import nemo.collections.asr as A
m = A.models.ASRModel.from_pretrained("nvidia/stt_ar_fastconformer_hybrid_large_pc_v1.0", map_location="cpu"); m.eval(); print("تحميل", round(time.time() - t0), flush=True)
def push(f, msg):
    sh('git add "%s"' % f); sh('git commit -qm "%s"' % msg)
    for i in range(15):
        if sh("git pull -q --rebase origin tafrigh-madarij && git push -q origin HEAD:tafrigh-madarij").returncode == 0: return
        time.sleep(3 + (K * 7 + i * 5) % 20)
    print("تعذر الحفظ", f)
for it, no, (title, src) in L:
    if time.time() - t0 > 310 * 60: break
    t1 = time.time()
    try:
        with urllib.request.urlopen(urllib.request.Request(src, headers=s.UA), timeout=900) as r, open("/tmp/s.mp3", "wb") as f: f.write(r.read())
        subprocess.run("ffmpeg -y -loglevel error -i /tmp/s.mp3 -vn -ac 1 -ar 16000 -af highpass=f=80,loudnorm /tmp/m.wav", shell=True, check=True)
        C = cuts("/tmp/m.wav"); sh("rm -rf /tmp/c; mkdir /tmp/c"); P = ["/tmp/c/%04d.wav" % i for i in range(len(C))]
        for (x, y), p in zip(C, P): subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", str(x), "-to", str(y), "-i", "/tmp/m.wav", p], check=True)
        T = [getattr(h, "text", h) for h in m.transcribe(P, batch_size=4, verbose=False)]
        f = "out/%s/%03d.nemo.json" % (it, no); os.makedirs(os.path.dirname(f), exist_ok=True)
        json.dump({"no": no, "title": title, "src": src, "engine": "nemo", "rows": [dict(at=round(x, 1), to=round(y, 1), t=t) for (x, y), t in zip(C, T)]}, open(f, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        push(f, "سماع سريع للدرس %d (%s)" % (no, it)); print(it, no, title, "ثانية", round(time.time() - t1), "طول", round(C[-1][1]), flush=True)
    except Exception as e: print("تعذر", it, no, str(e)[:200], flush=True)
