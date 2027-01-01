#!/usr/bin/env python3
"""رحلة التفسير بالصوت المعتمد «٤ المحسَّن» (بلاغ المدير ٣٠ ديسمبر ٢٠٢٦: صوت الجهاز غير مقبول) — docs/hadith-voice.md
النص بين الآيات وحده يُسجَّل، والآيات بتلاوة المنشاوي (listen.js). ولا يُسجَّل إلا ما روجع تشكيله وكُتب في data/tafsir/_voice.json: {المقطع: {مفتاح النص: النص المشكول}}، والمفتاح من LISTEN.segs.
  python3 tools/rihla-audio.py gen <مقطع>            في rihla-audio.yml؛ الملفات في /tmp/ra والتقرير ra-<مقطع>.json
  python3 tools/rihla-audio.py publish <مجلد التقارير>   يكتب data/tafsir/audio.json (done: ما اكتملت مقاطعه)"""
import glob, hashlib, importlib.util as iu, json, os, re, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); T = os.path.join(ROOT, "data", "tafsir"); OUT = "/tmp/ra"
SEC = ["معنى الآيات", "سبب النزول", "مناسبة الآيات"]
s = iu.spec_from_file_location("nass", os.path.join(ROOT, "tools", "nass-audio.py")); N = iu.module_from_spec(s); s.loader.exec_module(N)
jl = lambda p, d=None: json.load(open(p, encoding="utf-8")) if os.path.exists(p) else d


def gen(i):
    import numpy as np, soundfile as sf
    V = jl(os.path.join(T, "_voice.json"))[i]; os.makedirs(OUT, exist_ok=True); best, sr = N.engine(); W, R, at, cut = [], {}, 0, []
    for k, t in V.items():
        r, a = [], at
        for p in N.parts(N.spoken(t)):
            c, x, h = best(p.strip()); g = np.zeros(int(sr * (0.32 if p.strip()[-1] == "،" else 0.5)), np.float32); W += [x, g]; at += len(x) + len(g); r.append([round(c, 3), p.strip(), h]); print(round(c, 3), p.strip()[:80], "" if c <= N.GOOD else "| سُمع: " + h[:90], flush=True)
        cut.append((k, a / sr, at / sr)); R[k] = {"t": t, "p": r}
    sf.write(OUT + "/x.wav", np.concatenate(W), sr)  # الجهارة تُضبط للمقطع كله ثم يُقص عند السكتات
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", OUT + "/x.wav", "-af", "loudnorm=I=-18:TP=-1.5:LRA=9", "-ar", "44100", OUT + "/y.wav"], check=True)
    for k, a, z in cut:
        f = "%s/%s.mp3" % (OUT, k); subprocess.run(["ffmpeg", "-y", "-v", "error", "-ss", "%.3f" % a, "-to", "%.3f" % z, "-i", OUT + "/y.wav", "-b:a", "96k", f], check=True)
        R[k].update(sec=round(z - a, 1), h=hashlib.sha1(open(f, "rb").read()).hexdigest()[:10])
    [os.remove(OUT + x) for x in ("/x.wav", "/y.wav")]; json.dump(R, open("%s/ra-%s.json" % (OUT, i.replace(":", "-")), "w", encoding="utf-8"), ensure_ascii=False)
    print("الخلاصة", i, "ثوانٍ", round(at / sr), "تحتاج سماعًا", sum(q[0] > N.BAD for r in R.values() for q in r["p"]), flush=True)


def publish(d):
    V = jl(os.path.join(T, "_voice.json")); p = os.path.join(T, "audio.json"); M = jl(p, {"voice": "voxcpm2:4+", "sec": SEC, "done": [], "items": {}})
    for i, S in V.items():
        R = jl("%s/ra-%s.json" % (d, i.replace(":", "-")))
        if not R: continue
        if any(k not in R or R[k]["t"] != t for k, t in S.items()): print(i, "لم يُنشر: تغيّر نصه أو نقص"); continue
        bad = [q[1] for k in S for q in R[k]["p"] if q[0] > N.BAD]
        if bad: print(i, "لم يُنشر، لفظه مخالف:", bad); continue
        M["items"].update({k: [R[k]["sec"], R[k]["h"]] for k in S}); M["done"] = sorted(set(M["done"]) | {i}); print(i, "منشور", len(S))
    json.dump(M, open(p, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__": (gen if sys.argv[1] == "gen" else publish)(sys.argv[2])
