#!/usr/bin/env python3
"""فيديو «قراءة صفحة من كتاب»: الصفحة كما في الكتاب، يُقرأ نصها حرفًا بصوت عصبي، وعلى الصفحة تظليل يمشي على الكلمة
الجارية وشريط للسطر. لا إعادة صياغة: النص المعروض هو المنطوق نفسه.
spec.json: {"title","sub","brand","top","paras":[{"t":"النص","mute":false,"cls":"verse|head|sign"}],
  "voice":"gemini:Charon|eleven:<id>|ar-SA-HamedNeural", "rate","max":ثوانٍ,"w","h","fs","out",
  "logo":"مسار صورة الشعار", "side":{"img":"مسار الغلاف أو صورة المؤلف","lines":["سطر تعريفي",...]}}
الصوت: edge-tts (المجاني بلا مفتاح) يعيد توقيت كل كلمة (WordBoundary). أصوات Gemini وElevenLabs لا تعيد مواضع الكلمات،
فنولّد قراءة مرجعية بـ edge-tts للنص نفسه ثم ننقل توقيتات كلماتها إلى زمن الصوت الفعلي جملةً جملة (نفس النص ونفس الترتيب).
فقرة mute (آية): تُعرض ولا تُنطق (لا نقرأ القرآن بصوت اصطناعي)، وتبقى ثانيتين."""
import asyncio, html, importlib.util, json, os, re, subprocess, sys, tempfile
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
S = json.load(open(sys.argv[1], encoding="utf-8")); W, H = int(S.get("w", 1920)), int(S.get("h", 1080)); TMP = tempfile.mkdtemp(); FPS = 25
VOICE, RATE = S.get("voice", "gemini:Charon"), S.get("rate", "-5%")
# صدى اختياري نظيف (aecho من ffmpeg): خفيف/متوسط/قوي، بلا إضافات خارجية، وبمستويات تحفظ وضوح الكلام
REVERB = {"off": "", "light": "aecho=0.8:0.9:40:0.15", "medium": "aecho=0.8:0.85:50:0.25", "strong": "aecho=0.75:0.75:60|90:0.32|0.22"}
REV = REVERB.get(S.get("reverb", "off"), "")
MAX = float(S.get("max", 1e9)); GAP = 0.45
spec = importlib.util.spec_from_file_location("tts", os.path.join(ROOT, "tools", "tts.py")); TTS = importlib.util.module_from_spec(spec)
try: spec.loader.exec_module(TTS)
except Exception: TTS = None
def letters(s): return re.sub(r"[^\u0621-\u064A]", "", re.sub("[ً-ٰٟۖ-ۭـ]", "", s))
def spoken(t): return re.sub(r"[﴿﴾«»\[\]#*]", " ", t).replace("ﷺ", "صلى الله عليه وسلم").replace("ﷻ", "جل جلاله")
def need(w): return len(spoken(w).split()) if letters(spoken(w)) else 0
def dur(f): return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]).decode())
async def edge_events(text, mp3):
    raise RuntimeError("مسار توقيت الكلمات كان يعتمد على قراءة مرجعية بصوت Edge؛ أصوات Edge غير معتمدة وأُزيلت من الموقع (قرار المستخدم ٣ ديسمبر ٢٠٢٦) — مسار read-video متوقف حتى اعتماد بديل")
    async for ch in c.stream():
        if ch["type"] == "audio": f.write(ch["data"])
        elif ch["type"] == "WordBoundary": ev.append((ch["offset"] / 1e7, (ch["offset"] + ch["duration"]) / 1e7, ch["text"]))
    f.close(); return ev
SENTS = lambda t: [x for x in re.split(r"(?<=[.؟!:؛])\s+|\n+", t) if x.strip()]
def pro_audio(text, mp3):
    """التسجيل بصوت احترافي (gemini:/eleven:) عبر أدوات الصوتيات. يعيد توقيتات الجمل المقدرة."""
    if not TTS: raise RuntimeError("أدوات الصوتيات غير متاحة")
    if VOICE.startswith("gemini:"): return TTS.speak_gemini(spoken(text), VOICE.split(":", 1)[1], mp3)
    TTS.ELS.update({}); return TTS.speak_eleven(spoken(text), VOICE.split(":", 1)[1], mp3)
async def tts(text, mp3):
    """يعيد (الملف، توقيتات الكلمات [(بداية، نهاية)]) بأي صوت."""
    if not (VOICE.startswith("gemini:") or VOICE.startswith("eleven:")):
        ev = await edge_events(text, mp3); return [(s, e) for (s, e, tx) in ev if letters(tx)]
    st = pro_audio(text, mp3)  # [[ms, جملة]]
    dg = dur(mp3)
    tmp_e = os.path.join(TMP, "edge-ref.mp3")
    try:
        ev = await edge_events(text, tmp_e); toks = [(s, e) for (s, e, tx) in ev if letters(tx)]; de = dur(tmp_e)
    except Exception:
        toks, de = [], 0
    if not toks or not st:  # تعذرت المرجعية: توزيع نسبي على الزمن الكلي
        n = max(1, len(spoken(text).split())); return [(i * dg / n, (i + 1) * dg / n) for i in range(n)]
    spans_g, at = [], 0  # زمن كل جملة في صوت Gemini من توقيتاته المقدرة
    ss = SENTS(spoken(text))
    ends = [x[0] / 1000 for x in st[1:]] + [dg]
    for i, x in enumerate(st):
        if i < len(ss): spans_g.append((x[0] / 1000, ends[i]))
    if len(spans_g) != len(ss):  # اختلف تقسيم الجمل: تحويل خطي عام
        return [(s * dg / de, e * dg / de) for (s, e) in toks]
    out = []; q = 0
    for i, sent in enumerate(ss):
        n = max(1, len(sent.split())); grp = toks[q:q + n]; q += n
        if not grp: break
        e0, e1 = grp[0][0], grp[-1][1]; g0, g1 = spans_g[i]; sc = (g1 - g0) / max(0.05, e1 - e0)
        out += [(g0 + (s - e0) * sc, g0 + (e - e0) * sc) for (s, e) in grp]
    out += toks[q:]  # ما بقي من كلمات المرجعية (لا يحدث عادة): بلا إزاحة
    return out
async def main():
    words = []; parts = []; t = 1.2  # ثانية ونصف للعنوان قبل القراءة
    for i, P in enumerate(S["paras"]):
        ws = P["t"].split(); base = len(words)
        if P.get("mute"):
            for w in ws: words.append({"w": w, "s": None, "e": None, "cls": P.get("cls", "")})
            parts.append(("sil", 2.0)); t += 2.0; continue
        mp3 = os.path.join(TMP, "p%d.mp3" % i); toks = await tts(P["t"], mp3); d = dur(mp3)
        got = 0
        for k, w in enumerate(ws): words.append({"w": w, "s": None, "e": None, "cls": P.get("cls", "")})
        q = 0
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
    au = os.path.join(TMP, "a.m4a"); subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", cl, "-af", "aresample=24000,%sapad=pad_dur=2,afade=t=in:d=0.4,loudnorm=I=-18" % (REV + "," if REV else ""), "-t", str(total), "-c:a", "aac", "-b:a", "128k", au], check=True)
    # الصفحة: تخطيط أفقي (صفحة + جانب تعريفي) أو رأسي (شريط تعريفي أعلى الصفحة)
    ft = os.path.join(ROOT, "assets", "fonts")
    def datauri(p):
        if not p or not os.path.exists(p): return ""
        import base64, mimetypes; return "data:%s;base64,%s" % (mimetypes.guess_type(p)[0] or "image/jpeg", base64.b64encode(open(p, "rb").read()).decode())
    logo, side = datauri(S.get("logo")), S.get("side") or {}
    simg = datauri(side.get("img")); slines = "".join("<div class='sl'>%s</div>" % html.escape(x) for x in (side.get("lines") or []) if x)
    inner = "".join("<p class='%s'>%s</p>" % (P.get("cls", ""), " ".join("<span class='w'>%s</span>" % html.escape(w) for w in P["t"].split())) for P in S["paras"])
    land = W >= H
    pw = min(1500, int(W * (0.62 if (simg and land) else 0.82))) if land else W - 120
    logotag = "<img id='logo' src='%s'>" % logo if logo else ""
    sidetags = ""
    if simg or slines:
        sidetags = ("<div id='side'><img id='cv' src='%s'><div id='inf'>%s</div></div>" % (simg, slines)) if simg else ("<div id='side'><div id='inf'>%s</div></div>" % slines)
    doc = """<!doctype html><meta charset=utf-8><style>
@font-face{font-family:K;src:url(file://%s/kit-400.woff2)}@font-face{font-family:K;font-weight:700;src:url(file://%s/kit-700.woff2)}
html,body{margin:0;width:%dpx;height:%dpx;background:radial-gradient(ellipse at 50%% 30%%,#1b5e4a,#0c2f27 70%%);font-family:K,serif;overflow:hidden}
#top{position:absolute;top:26px;left:0;right:0;text-align:center;color:#e9d9a6;font-size:34px;letter-spacing:.5px}
#logo{position:absolute;top:22px;left:26px;width:74px;height:74px;border-radius:14px;box-shadow:0 4px 14px #0006}
#wrap{position:absolute;inset:0;display:flex;%s;align-items:center;justify-content:center;gap:40px;padding:0 48px}
#pg{direction:rtl;width:%dpx;padding:36px 54px;background:#fbf6e8;border-radius:14px;box-shadow:0 18px 60px #0008, inset 0 0 0 3px #d9c58a;color:#2a2418;font-size:%dpx;line-height:1.95;text-align:justify;position:relative}
#pg h1{margin:0 0 8px;text-align:center;font-size:1.25em;color:#0f5a43}#pg h2{margin:0 0 14px;text-align:center;font-size:.8em;font-weight:400;color:#6b5a2a;border-bottom:2px solid #d9c58a;padding-bottom:10px}
#pg p{margin:0 0 12px}#pg p.verse,#pg p.head{text-align:center;color:#0f5a43;font-weight:700}#pg p.sign{text-align:left}
.w{position:relative;z-index:2;padding:0 2px;border-radius:6px;color:#2a2418}.w.cur{background:#f2c94c;color:#000;box-shadow:0 0 0 3px #f2c94c}
#band{display:none;position:absolute;left:14px;right:14px;background:#f2c94c33;border-radius:8px;z-index:1}
#side{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;max-width:%dpx;height:100%%}
#cv{width:%dpx;border-radius:12px;box-shadow:0 12px 40px #0009;border:3px solid #d9c58a}
#inf{background:#fbf6e8;border-radius:12px;padding:16px 26px;box-shadow:0 8px 24px #0007;color:#2a2418;text-align:center;width:%dpx;box-sizing:border-box}
#inf .sl{font-size:30px;line-height:1.7}#inf .sl:first-child{font-weight:700;color:#0f5a43;font-size:34px}
#foot{position:absolute;bottom:22px;left:0;right:0;text-align:center;color:#cdbd86;font-size:26px}
</style><div id=top>%s</div>%s<div id=wrap><div id=pg><h1>%s</h1><h2>%s</h2><div id=band></div>%s</div>%s</div><div id=foot>%s</div>""" % (
        ft, ft, W, H, "flex-direction:row" if land else "flex-direction:column;padding-top:100px", pw, S.get("fs", 34) if land else S.get("fs", 34) - 6,
        int(W * 0.26) if land else W - 160, (300 if land else 150), (300 if land else 150), html.escape(S.get("top", "")), logotag, html.escape(S["title"]), html.escape(S.get("sub", "")), inner, sidetags, html.escape(S.get("brand", "")))
    # حالات الإطارات
    ev = [(0.0, -1)]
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
