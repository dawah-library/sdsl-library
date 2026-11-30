#!/usr/bin/env python3
"""فيديو «قراءة صفحة من كتاب»: الصفحة كما في الكتاب، يُقرأ نصها حرفًا بصوت عصبي مجاني (edge-tts)، وعلى الصفحة تظليل يمشي على الكلمة
الجارية وشريط للسطر. لا إعادة صياغة: النص المعروض هو المنطوق نفسه، وتوقيت كل كلمة من الصوت الفعلي (WordBoundary).
spec.json: {"title","sub","brand","paras":[{"t":"النص","mute":false,"cls":"verse|head|sign"}],"voice","rate","max":ثوانٍ,"w","h","out"}
فقرة mute (آية): تُعرض ولا تُنطق (لا نقرأ القرآن بصوت اصطناعي)، وتبقى ثانيتين."""
import asyncio, html, json, os, re, subprocess, sys, tempfile
import edge_tts
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
S = json.load(open(sys.argv[1], encoding="utf-8")); W, H = S.get("w", 1920), S.get("h", 1080); TMP = tempfile.mkdtemp(); FPS = 25
VOICE, RATE = S.get("voice", "ar-SA-HamedNeural"), S.get("rate", "-5%")
MAX = float(S.get("max", 1e9)); GAP = 0.45
def letters(s): return re.sub(r"[^\u0621-\u064A]", "", re.sub("[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]", "", s))
def spoken(t): return re.sub(r"[﴿﴾«»\[\]#*]", " ", t).replace("ﷺ", "صلى الله عليه وسلم").replace("ﷻ", "جل جلاله")
def need(w): return len(spoken(w).split()) if letters(spoken(w)) else 0
async def tts(text, mp3):
    c = edge_tts.Communicate(spoken(text), VOICE, rate=RATE, boundary="WordBoundary"); ev = []; f = open(mp3, "wb")
    async for ch in c.stream():
        if ch["type"] == "audio": f.write(ch["data"])
        elif ch["type"] == "WordBoundary": ev.append((ch["offset"] / 1e7, (ch["offset"] + ch["duration"]) / 1e7, ch["text"]))
    f.close(); return ev
def dur(f): return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]).decode())
async def main():
    words = []; parts = []; t = 1.2  # ثانية ونصف للعنوان قبل القراءة
    for i, P in enumerate(S["paras"]):
        ws = P["t"].split(); base = len(words); pstart = t
        if P.get("mute"):
            for w in ws: words.append({"w": w, "s": None, "e": None, "cls": P.get("cls", "")})
            parts.append(("sil", 2.0)); t += 2.0; continue
        mp3 = os.path.join(TMP, "p%d.mp3" % i); ev = await tts(P["t"], mp3); d = dur(mp3)
        got = 0
        for k, w in enumerate(ws): words.append({"w": w, "s": None, "e": None, "cls": P.get("cls", "")})
        toks = [(s, e) for (s, e, tx) in ev if letters(tx)]; q = 0
        for k, w in enumerate(ws):
            n = need(w)
            if n == 0: continue
            if q + n > len(toks): break
            words[base + k]["s"] = t + toks[q][0]; words[base + k]["e"] = t + toks[q + n - 1][1]; q += n; got += 1
        print("para", i, "words", len(ws), "timed", got, "dur", round(d, 1))
        parts.append(("aud", mp3, d)); t += d + GAP
        if t > MAX: break
    total = min(t + 1.5, MAX + 1.5)
    # الصوت: تجميع الأجزاء مع الصمت
    lst = []; sil = os.path.join(TMP, "sil.wav"); subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", "anullsrc=r=24000:cl=mono", "-t", "30", sil])
    def silence(sec, n):
        f = os.path.join(TMP, "s%s.wav" % n); subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", sil, "-t", str(sec), f]); return f
    lst.append(silence(1.2, "a"))
    def wav(m, n):
        f = os.path.join(TMP, "w%s.wav" % n); subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", m, "-ar", "24000", "-ac", "1", f], check=True); return f
    for n, p in enumerate(parts):
        lst.append(silence(p[1], "m%d" % n) if p[0] == "sil" else wav(p[1], n)); lst.append(silence(GAP, "g%d" % n))
    cl = os.path.join(TMP, "l.txt"); open(cl, "w").write("".join("file '%s'\n" % x for x in lst))
    au = os.path.join(TMP, "a.m4a"); subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", cl, "-af", "aresample=24000,apad=pad_dur=2,afade=t=in:d=0.4,loudnorm=I=-18", "-t", str(total), "-c:a", "aac", "-b:a", "128k", au], check=True)
    # الصفحة
    ft = os.path.join(ROOT, "assets", "fonts")
    inner = "".join("<p class='%s'>%s</p>" % (P.get("cls", ""), " ".join("<span class='w'>%s</span>" % html.escape(w) for w in P["t"].split())) for P in S["paras"])
    doc = """<!doctype html><meta charset=utf-8><style>
@font-face{font-family:K;src:url(file://%s/kit-400.woff2)}@font-face{font-family:K;font-weight:700;src:url(file://%s/kit-700.woff2)}
html,body{margin:0;width:%dpx;height:%dpx;background:radial-gradient(ellipse at 50%% 30%%,#1b5e4a,#0c2f27 70%%);font-family:K,serif;overflow:hidden}
#top{position:absolute;top:26px;left:0;right:0;text-align:center;color:#e9d9a6;font-size:34px;letter-spacing:.5px}
#pg{position:absolute;direction:rtl;right:%dpx;top:%dpx;width:%dpx;padding:36px 54px;background:#fbf6e8;border-radius:14px;box-shadow:0 18px 60px #0008, inset 0 0 0 3px #d9c58a;color:#2a2418;font-size:%dpx;line-height:1.95;text-align:justify}
#pg h1{margin:0 0 8px;text-align:center;font-size:1.25em;color:#0f5a43}#pg h2{margin:0 0 14px;text-align:center;font-size:.8em;font-weight:400;color:#6b5a2a;border-bottom:2px solid #d9c58a;padding-bottom:10px}
#pg p{margin:0 0 12px}#pg p.verse,#pg p.head{text-align:center;color:#0f5a43;font-weight:700}#pg p.sign{text-align:left}
.w{position:relative;z-index:2;padding:0 2px;border-radius:6px;transition:none;color:#2a2418}.w.cur{background:#f2c94c;color:#000;box-shadow:0 0 0 3px #f2c94c}
#band{display:none;position:absolute;left:14px;right:14px;background:#f2c94c33;border-radius:8px;z-index:1}
#foot{position:absolute;bottom:22px;left:0;right:0;text-align:center;color:#cdbd86;font-size:26px}
</style><div id=top>%s</div><div id=pg><h1>%s</h1><h2>%s</h2><div id=band></div>%s</div><div id=foot>%s</div>""" % (ft, ft, W, H, (W - 1500) // 2, 90, 1500, S.get("fs", 34), html.escape(S.get("top", "")), html.escape(S["title"]), html.escape(S.get("sub", "")), inner, html.escape(S.get("brand", "")))
    # حالات الإطارات
    ev = [(0.0, -1)]; 
    for k, w in enumerate(words):
        if w["s"] is not None and w["s"] < total: ev.append((w["s"], k))
    ev.sort(); states = []; frames = []
    for n, (ts, k) in enumerate(ev):
        f = os.path.join(TMP, "f%04d.png" % n); states.append({"k": k, "f": f}); nxt = ev[n + 1][0] if n + 1 < len(ev) else total; frames.append((f, max(0.04, nxt - ts)))
    sp = os.path.join(TMP, "spec.json"); hf = os.path.join(TMP, "p.html")
    json.dump({"html": doc, "w": W, "h": H, "states": states, "htmlFile": hf}, open(sp, "w"), ensure_ascii=False)
    subprocess.run(["node", os.path.join(ROOT, "tools", "read-video.js"), sp], check=True)
    ff = os.path.join(TMP, "f.txt")
    with open(ff, "w") as o:
        for f, d in frames: o.write("file '%s'\nduration %.3f\n" % (f, d))
        o.write("file '%s'\n" % frames[-1][0])
    out = S["out"]; subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", ff, "-i", au, "-vf", "fps=%d,format=yuv420p,fade=t=in:d=0.5,fade=t=out:st=%.2f:d=0.8" % (FPS, total - 0.8), "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-c:a", "aac", "-shortest", "-movflags", "+faststart", out], check=True)
    print("OK", out, round(dur(out), 1), "s; frames", len(frames), "timed words", sum(1 for w in words if w["s"] is not None), "/", len(words))
asyncio.run(main())
