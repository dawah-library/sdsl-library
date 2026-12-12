#!/usr/bin/env python3
"""الفيديو التعريفي بالمكتبة (docs/promo): الراوي ← توقيت المشاهد على صوته ← التصيير بكل المقاسات ← المؤثرات (ضوضاء مشكَّلة بلا موسيقى) ← المزج −16 LUFS.
الاستعمال:
  python3 tools/promo-video.py [--voice eleven:<id>|gemini:Charon|none] [--aspects 16x9,9x16,1x1,4x5] [--out-dir dir] [--upload] [--skip-if-done]
- الطلب docs/promo/order.json: نسخ الفيديو (versions: اسم وصوت وإعدادات ElevenLabs لكل نسخة) والمقاسات، وعينات اختيارية لأصوات عدة.
  تعديله في main يشغّل promo-video.yml.
- النص والمدد الدنيا: docs/promo/script.json. صوت كل مشهد يُحفظ في docs/promo/voice/ ببصمة (الصوت+الإعدادات+النص) فلا يُطلب مرتين،
  والتوقيت المحسوب في docs/promo/timing-<نسخة>.json، وtiming.json توقيت النسخة الأولى (تقرؤه المعاينة promo.html).
- المقاسات من خط زمني واحد وصوت واحد: 16x9 (يوتيوب)، 9x16 (ريلز وشورتس وتيك توك والحالة)، 1x1 (المنشورات)، 4x5 (منشورات إنستغرام وفيسبوك).
- --upload: يرفع promo-<نسخة>-<بصمة>-<مقاس>.mp4 وأغلفتها إلى إصدار video-promo؛ و--skip-if-done يخرج إن كانت كلها مرفوعة للنص والصوت نفسيهما."""
import hashlib, importlib.util, json, os, subprocess, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PD = os.path.join(ROOT, "docs", "promo"); VD = os.path.join(PD, "voice"); TAG = "video-promo"
REPO = os.environ.get("GITHUB_REPOSITORY", "dawah-library/sdsl-library")
sp = importlib.util.spec_from_file_location("mv", os.path.join(ROOT, "tools", "motion-video.py")); MV = importlib.util.module_from_spec(sp); sp.loader.exec_module(MV)
arg = lambda k, d=None: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
jl = lambda p, d: json.load(open(p, encoding="utf-8")) if os.path.exists(p) else d


def say(text, voice, settings, path):
    """صوت مشهد واحد: ElevenLabs بإعدادات الطلب، أو Gemini عبر motion-video."""
    if voice.startswith("eleven:"):
        T = MV.tts(); T.ELS.clear(); T.ELS.update(settings or {}); T.speak_eleven(text, voice.split(":", 1)[1], path)
    else:
        MV.speak(text, voice, path)


def released():
    r = subprocess.run(["gh", "release", "view", TAG, "-R", REPO, "--json", "assets", "-q", ".assets[].name"], capture_output=True, text=True)
    return set(r.stdout.split())


def upload(files, tag=TAG, title="فيديو: التعريف بالمكتبة"):
    if subprocess.run(["gh", "release", "view", tag, "-R", REPO], capture_output=True).returncode:
        subprocess.run(["gh", "release", "create", tag, "-R", REPO, "--title", title, "--notes", "الفيديو التعريفي بمكتبة الدعوة السلفية الرقمية (docs/promo).", "--latest=false"], check=True)
    subprocess.run(["gh", "release", "upload", tag, "-R", REPO, "--clobber"] + files, check=True)


def samples(O, S, lex, tmp, have):
    """عينات للمقارنة: جملة مشهد واحد بكل صوت ونموذج؛ تُرفع مرة واحدة لكل بصمة."""
    sm = O.get("samples") or {}
    if not sm.get("voices"): return
    sc = next((x for x in S["scenes"] if x["id"] == sm.get("scene", "hook")), S["scenes"][0])
    out = []
    for model in sm.get("models") or [O.get("eleven", {}).get("model", "eleven_multilingual_v2")]:
        for name, vid in sm["voices"]:
            st = dict(O.get("eleven") or {}, model=model)
            h = hashlib.sha1(json.dumps([vid, st, sc["say"]], ensure_ascii=False).encode()).hexdigest()[:6]
            fn = "sample-%s-%s-%s.mp3" % (name, model.replace("eleven_", "").replace("_", ""), h)
            if fn in have: continue
            f = os.path.join(tmp, fn)
            try: say(MV.spoken(sc["say"], lex), "eleven:" + vid, st, f); out.append(f); print("عينة:", fn)
            except Exception as e: print("تعذرت عينة", fn, "—", str(e)[:160])
    if out and "--upload" in sys.argv: upload(out)


SFXV = 2  # إصدار المؤثرات (نقرات رقمية مع ظهور العناصر)؛ يدخل في البصمة فيُعاد التصيير عند تغييرها


def pace(f, P, tmp):
    """إيقاع الراوي بلا إعادة تسجيل: تقصير الوقفات الطويلة إلى P.pause ثانية (لا يمس الصوت نفسه)، ثم تسريع خفيف P.tempo
    بـ atempo؛ فمعظم السرعة من الوقفات، والتسريع لا يتجاوز ما تحتمله نبرة الراوي (≈١٫١٢)."""
    if not P or (P.get("tempo", 1) == 1 and not P.get("pause")): return f
    af = []
    if P.get("pause"):
        ps = float(P["pause"])
        af.append("silenceremove=start_periods=1:start_threshold=-35dB:start_silence=0.04:stop_periods=-1:stop_duration=%.2f:stop_threshold=-35dB:stop_silence=%.2f" % (ps + .04, ps))
    if P.get("tempo", 1) != 1:
        # atempo (WSOLA في مجال الزمن) يحفظ نبرة الكلام عند النسب الخفيفة؛ وrubberband (مرحلي) يغيّر طبقة الصوت ويُسمع معدنيًّا عند ×١٫٢٥ (ملاحظة المدير ١٢ ديسمبر)
        af.append(("rubberband=tempo=%.3f:pitchq=quality:formant=preserved" if P.get("method") == "rubberband" else "atempo=%.3f") % float(P["tempo"]))
    o = os.path.join(tmp, "paced-" + os.path.basename(f).replace(".mp3", ".wav"))
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", f, "-af", ",".join(af), "-ar", "44100", o], check=True)
    return o


def versions(O, S):
    """نسخ الفيديو: لكل نسخة صوتها وإعداداتها (order.json → versions)، وإلا نسخة واحدة من voice/eleven."""
    vs = O.get("versions") or [{"name": "", "voice": O.get("voice") or S.get("voice", "gemini:Charon"), "eleven": O.get("eleven")}]
    if "--voice" in sys.argv: vs = [{"name": "", "voice": arg("--voice"), "eleven": O.get("eleven")}]
    for V in vs: V.setdefault("pace", O.get("pace"))  # الإيقاع العام ما لم تحدد النسخة غيره
    return vs


def produce(V, S, aspects, lex, tmp, have, first, partial=False, done=None):
    """نسخة واحدة: صوت المشاهد ← توقيتها على صوته ← التصيير بكل المقاسات ← المزج والرفع. تعيد 3 إن نقص صوت."""
    voice, name = V["voice"], V.get("name") or ""; st = V.get("eleven") if voice.startswith("eleven:") else None
    lead, tail, P = S.get("lead", .45), S.get("tail", .55), V.get("pace")
    sig = hashlib.sha1(json.dumps([voice, st, S["scenes"], P, SFXV, lead, tail], ensure_ascii=False).encode()).hexdigest()[:8]
    pre = "promo-%s%s" % (name + "-" if name else "", sig)
    names = {a: "%s-%s.mp4" % (pre, a) for a in aspects}
    if not partial and "--skip-if-done" in sys.argv and all(n in have for n in names.values()): print("مرفوع من قبل:", pre); return 0
    os.makedirs(VD, exist_ok=True); timing, parts, missing, t = {}, [], 0, 0.0
    for sc in S["scenes"]:
        f, v = None, 0.0
        if voice != "none":
            h = hashlib.sha1(json.dumps([voice, st, sc["say"]], ensure_ascii=False).encode()).hexdigest()[:8]
            f = os.path.join(VD, "%s-%s.mp3" % (sc["id"], h))
            if not os.path.exists(f):
                try: say(MV.spoken(sc["say"], lex), voice, st, f); print("صوت:", name, sc["id"], "%.1fث" % MV.secs(f))
                except Exception as e: print("تعذر صوت", name, sc["id"], "—", str(e)[:160]); missing += 1; f = None
            if f and os.path.exists(f): f = pace(f, P, tmp)
            v = MV.secs(f) if f and os.path.exists(f) else 0.0
        d = max(sc["d"] * S.get("floor", .85), lead + v + tail) if v else sc["d"]
        timing[sc["id"]] = {"d": round(d, 3), **({"v": round(v, 3)} if v else {})}
        if v: parts.append((f, t + lead))
        t += d
    tf = os.path.join(PD, "timing-%s.json" % name if name else "timing.json")
    for x in {tf, os.path.join(PD, "timing.json")} if first else {tf}:  # timing.json للمعاينة: توقيت النسخة الأولى
        json.dump(timing, open(x, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    if done is not None: done.update(sig=sig, missing=missing, total=round(t, 1))
    if missing and voice != "none" and not partial:
        print("ينقص صوت %d مشهدًا في %s؛ يُكمل في التشغيل التالي" % (missing, pre)); return 3
    od = arg("--out-dir", tmp); os.makedirs(od, exist_ok=True); audio = None; outs = []
    for a in aspects:
        silent = os.path.join(tmp, "silent-%s.mp4" % a); poster = os.path.join(od, names[a].replace(".mp4", ".jpg"))
        subprocess.run(["node", os.path.join(PD, "render.js"), silent, "--ar", a, "--timing", tf, "--poster", poster], check=True)
        if audio is None:  # الصوت واحد لكل المقاسات: الخط الزمني نفسه
            meta = json.load(open(silent + ".cues.json", encoding="utf-8")); audio = os.path.join(tmp, "mix-%s.m4a" % sig); MV.mix(meta["total"], parts, meta["cues"], tmp, audio)
        out = os.path.join(od, names[a])
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", silent, "-i", audio, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "copy", "-shortest", "-movflags", "+faststart", out], check=True)
        print("الفيديو:", a, out, "%.1fث" % MV.secs(out)); outs += [out, poster]
        if done is not None: done.setdefault("files", {})[a] = (out, poster)
    if "--upload" in sys.argv and not partial:
        upload(outs)
        for a in aspects: print("رُفع:", "https://github.com/%s/releases/download/%s/%s" % (REPO, TAG, names[a]))
    return 0


def main():
    S = jl(os.path.join(PD, "script.json"), {}); O = jl(os.path.join(PD, "order.json"), {})
    aspects = (arg("--aspects") or ",".join(O.get("aspects") or ["16x9"])).split(",")
    lex = MV.lexicon(); tmp = tempfile.mkdtemp(); vs = versions(O, S)
    have = released() if ("--upload" in sys.argv or "--skip-if-done" in sys.argv) else set()
    if "--upload" in sys.argv and O.get("samples"): samples(O, S, lex, tmp, have)
    rc = [produce(V, S, aspects, lex, tmp, have, i == 0) for i, V in enumerate(vs)]
    if O.get("publish") and "--upload" in sys.argv: publish(O, S, vs, lex, tmp)
    return 3 if 3 in rc else 0


LIST = os.path.join(ROOT, "data", "video", "_list.json")


def publish(O, S, vs, lex, tmp):
    """النشر في «مرئيات المكتبة» (#/videos): نسخة ومقاس من order.json → publish، بجودته الكاملة و480p و360p،
    إلى إصدار video-<bid> وسطر في data/video/_list.json. يُنشر ولو نقص صوت مشهد (معاينة)، ويُحدَّث تلقائيًّا متى اكتمل."""
    P = O["publish"]; bid = P["bid"]; a = P.get("aspect", "9x16")
    V = next((x for x in vs if x.get("name") == P.get("version")), vs[0])
    L = json.load(open(LIST, encoding="utf-8")) if os.path.exists(LIST) else {}
    cur = (L.get(bid) or [{}])[0]; info = {}
    od = os.path.join(tmp, "pub"); os.makedirs(od, exist_ok=True); sys.argv += ["--out-dir", od] if "--out-dir" not in sys.argv else []
    # التوقيت والصوت أولًا لمعرفة البصمة واكتمال الصوت، ثم التصيير إن تغيّر شيء عن المنشور
    probe = {}; produce(V, S, [], lex, tmp, set(), False, partial=True, done=probe)
    key = "%s%s" % (probe["sig"], "-partial" if probe["missing"] else "")
    if cur.get("key") == key: print("منشور في المرئيات من قبل:", bid, key); return
    produce(V, S, [a], lex, tmp, set(), False, partial=True, done=info)
    mp4, jpg = info["files"][a]; base = "%s-%s" % (bid, a); files = {}
    for k, src in (("", mp4), ("jpg", jpg)):
        dst = os.path.join(od, base + (".jpg" if k else ".mp4")); os.replace(src, dst); files[k or "mp4"] = dst
    q, qb = {}, {"1080": os.path.getsize(files["mp4"])}
    for r in (480, 360):
        dst = os.path.join(od, "%s-%dp.mp4" % (base, r))
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", files["mp4"], "-vf", "scale=%d:-2" % r, "-c:v", "libx264", "-preset", "slow", "-crf", "27",
                        "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "80k", "-movflags", "+faststart", dst], check=True)
        q[str(r)] = os.path.basename(dst); qb[str(r)] = os.path.getsize(dst); files[r] = dst
    upload(list(files.values()), "video-" + bid, "فيديو: " + P["t"])
    import datetime
    L[bid] = [{"f": base + ".mp4", "t": P["t"], "style": "promo", "aspect": a.replace("x", ":"), "d": round(info["total"]), "voice": V["voice"],
               "at": cur.get("at") or str(datetime.date.today()), "scenes": P.get("scenes", []), "ok": 1, "sec": P.get("sec", "tarif"), "ser": P.get("ser", ""),
               "ep": 1, "q": q, "qb": qb, "th": base + ".jpg", "key": key}]
    json.dump(L, open(LIST, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("نُشر في المرئيات:", bid, key)


if __name__ == "__main__":
    sys.exit(main())
