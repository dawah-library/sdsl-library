#!/usr/bin/env python3
"""الفيديو التعريفي بالمكتبة (docs/promo): الراوي ← توقيت المشاهد على صوته ← التصيير ← المؤثرات (ضوضاء مشكَّلة بلا موسيقى) ← المزج −16 LUFS.
الاستعمال:
  python3 tools/promo-video.py [--voice gemini:Charon|none] [--out out.mp4] [--upload] [--skip-if-done]
- النص والمدد الدنيا: docs/promo/script.json؛ والصوت يُحفظ في docs/promo/voice/<المشهد>-<بصمة>.mp3 فلا يُطلب مرتين،
  والتوقيت المحسوب في docs/promo/timing.json (تقرؤه المعاينة promo.html أيضًا).
- بلا حصة صوت اليوم: ما سُجّل يُحفظ، ويُكمَل في التشغيل التالي (promo-video.yml مجدول يوميًّا حتى يكتمل).
- --upload: يرفع promo-<بصمة>.mp4 وغلافه إلى إصدار video-promo؛ و--skip-if-done يخرج إن كان مرفوعًا للنص نفسه."""
import hashlib, importlib.util, json, os, subprocess, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PD = os.path.join(ROOT, "docs", "promo"); VD = os.path.join(PD, "voice"); TAG = "video-promo"
REPO = os.environ.get("GITHUB_REPOSITORY", "dawah-library/sdsl-library")
sp = importlib.util.spec_from_file_location("mv", os.path.join(ROOT, "tools", "motion-video.py")); MV = importlib.util.module_from_spec(sp); sp.loader.exec_module(MV)
arg = lambda k, d=None: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d


def main():
    S = json.load(open(os.path.join(PD, "script.json"), encoding="utf-8"))
    voice = arg("--voice", S.get("voice", "gemini:Charon")); lead, tail = S.get("lead", .45), S.get("tail", .55)
    sig = hashlib.sha1(json.dumps([voice, S["scenes"]], ensure_ascii=False).encode()).hexdigest()[:8]
    name = "promo-%s.mp4" % sig
    if "--skip-if-done" in sys.argv:
        r = subprocess.run(["gh", "release", "view", TAG, "-R", REPO, "--json", "assets", "-q", ".assets[].name"], capture_output=True, text=True)
        if name in r.stdout.split(): print("مرفوع من قبل:", name); return 0
    os.makedirs(VD, exist_ok=True); lex = MV.lexicon(); timing, parts, missing, t = {}, [], 0, 0.0
    for sc in S["scenes"]:
        f, v = None, 0.0
        if voice != "none":
            f = os.path.join(VD, "%s-%s.mp3" % (sc["id"], hashlib.sha1((voice + sc["say"]).encode()).hexdigest()[:8]))
            if not os.path.exists(f):
                try: MV.speak(MV.spoken(sc["say"], lex), voice, f); print("صوت:", sc["id"], "%.1fث" % MV.secs(f))
                except Exception as e: print("تعذر صوت", sc["id"], "—", str(e)[:160]); missing += 1; f = None
            v = MV.secs(f) if f and os.path.exists(f) else 0.0
        d = max(sc["d"] * .85, lead + v + tail) if v else sc["d"]
        timing[sc["id"]] = {"d": round(d, 3), **({"v": round(v, 3)} if v else {})}
        if v: parts.append((f, t + lead))
        t += d
    json.dump(timing, open(os.path.join(PD, "timing.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    if missing and voice != "none":
        print("ينقص صوت %d مشهدًا؛ يُكمل في التشغيل التالي" % missing); return 3
    tmp = tempfile.mkdtemp(); silent = os.path.join(tmp, "silent.mp4"); poster = os.path.join(tmp, "poster.jpg")
    subprocess.run(["node", os.path.join(PD, "render.js"), silent, "--timing", os.path.join(PD, "timing.json"), "--poster", poster], check=True)
    meta = json.load(open(silent + ".cues.json", encoding="utf-8"))
    audio = os.path.join(tmp, "mix.m4a"); MV.mix(meta["total"], parts, meta["cues"], tmp, audio)
    out = arg("--out", os.path.join(tmp, name))
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", silent, "-i", audio, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "copy", "-shortest", "-movflags", "+faststart", out], check=True)
    print("الفيديو:", out, "%.1fث" % MV.secs(out))
    if "--upload" in sys.argv:
        if subprocess.run(["gh", "release", "view", TAG, "-R", REPO], capture_output=True).returncode:
            subprocess.run(["gh", "release", "create", TAG, "-R", REPO, "--title", "فيديو: التعريف بالمكتبة", "--notes", "الفيديو التعريفي بمكتبة الدعوة السلفية الرقمية (docs/promo).", "--latest=false"], check=True)
        if out != os.path.join(tmp, name): subprocess.run(["cp", out, os.path.join(tmp, name)], check=True); out = os.path.join(tmp, name)
        pp = os.path.join(tmp, name.replace(".mp4", ".jpg")); os.replace(poster, pp)
        subprocess.run(["gh", "release", "upload", TAG, "-R", REPO, "--clobber", out, pp], check=True)
        print("رُفع:", "https://github.com/%s/releases/download/%s/%s" % (REPO, TAG, name))
    return 0


if __name__ == "__main__":
    sys.exit(main())
