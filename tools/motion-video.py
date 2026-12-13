#!/usr/bin/env python3
"""خط القوالب الحديثة (طلب المدير ٥ ديسمبر ٢٠٢٦): أوامر استوديو الموقع (#/videos/studio?st=modern) ← فيديو MP4 بانتظار الاعتماد.
الأمر: data/motion/orders/<id>.json — {"id","at","by","title","tpl","style","aspects":["9:16"],"voice","digits","script","scenes","sec","ser","ep","brand"}
والطابور: data/motion/_orders.json {"items":[{"id","at","by","st","title"}]}؛ والحالة: data/motion/orders/<id>.status.json.
المراحل: التحقق (العزو، الآية لا تُتلى) ← صوت الراوي لكل مشهد (Gemini/ElevenLabs، بقاموس النطق) فتُمدّ المشاهد على طول الكلام
← tools/motion-render.js (motionkit.js نفسه الذي في المعاينة) ← مؤثرات ناعمة مولَّدة بلا موسيقى (أنفاس هوائية ونقرات) في مواضع الحركة
← مزج وتسوية الجهارة (‎-16 LUFS) ← إصدار video-motion والسجل data/video/_list.json تحت المفتاح "motion" (ok:0 حتى تعتمده الإدارة).
بلا حصة صوت: يخرج المقطع بالتعليق والمؤثرات وحالته needs_audio (ويُعاد بعد تجدد الحصة بإعادة الأمر إلى queued).
تجربة محلية: python3 tools/motion-video.py --local spec.json out.mp4 [--voice none]"""
import datetime, hashlib, importlib.util, json, os, re, shutil, subprocess, sys, tempfile, time, urllib.request, urllib.error

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MD = os.path.join(ROOT, "data", "motion"); QP = os.path.join(MD, "_orders.json"); OD = os.path.join(MD, "orders")
LP = os.path.join(ROOT, "data", "video", "_list.json")
REPO = os.environ.get("GITHUB_REPOSITORY", "dawah-library/sdsl-library"); TAG = "video-motion"; KEY = "motion"
VOICES = ("gemini:Charon", "gemini:Orus", "gemini:Iapetus", "gemini:Sadaltager", "gemini:Despina", "none")
LEAD = 0.35  # بدء الراوي بعد دخول المشهد (ث) — يترك للانتقال نفَسه
RENDER = os.path.join(ROOT, "tools", "motion-render.js")


def jl(p, d):
    try: return json.load(open(p, encoding="utf-8"))
    except Exception: return d


def jw(p, o):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    json.dump(o, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=1)


def secs(f):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f], capture_output=True, text=True)
    try: return float(r.stdout.strip())
    except Exception: return 0.0


_TTS = None
def tts():
    global _TTS
    if _TTS is None:
        sp = importlib.util.spec_from_file_location("tts", os.path.join(ROOT, "tools", "tts.py")); _TTS = importlib.util.module_from_spec(sp); sp.loader.exec_module(_TTS)
    return _TTS


DIAC = re.compile(r"[ً-ْٰـ]")
def lexicon():
    L = []
    for p in (os.path.join(ROOT, "data", "video", "_lexicon.json"), os.path.join(ROOT, "data", "audio", "_lexicon.json")):
        L += [x for x in jl(p, {}).get("words", []) if isinstance(x, list) and len(x) == 2 and x[0]]
    return sorted(L, key=lambda x: -len(x[0]))


def spoken(text, lex):
    t = str(text or "")
    for w, r in lex:
        pat = "".join(re.escape(ch) + "[ً-ْٰ]*" for ch in DIAC.sub("", w))
        t = re.sub(r"(?<![ء-يً-ْ])" + pat + r"(?![ء-ي])", r, t)
    t = t.replace("ﷺ", "صلى الله عليه وسلم")
    t = re.sub(r"﴿[^﴾]*﴾", " الآيةَ ", t)  # القرآن يُعرض على الشاشة ولا يُتلى بصوت مصنَّع (ق-١٧)
    return t


def speak(text, voice, path):
    """صوت الراوي للمشهد؛ أصوات Edge محظورة (قرار ٣ ديسمبر)، فلا بديل غير المعتمد."""
    T = tts()
    if voice.startswith("gemini:"): T.speak_gemini(text, voice.split(":", 1)[1], path); return
    if voice.startswith("eleven:"):
        T.ELS.update(jl(os.path.join(ROOT, "data", "audio", "_settings.json"), {}).get("eleven") or {}); T.speak_eleven(text, voice.split(":", 1)[1], path); return
    raise RuntimeError("صوت غير معتمد: " + voice)


# ———— المؤثرات: ضوضاء مشكَّلة فقط (لا نغمات ولا آلات ولا إيقاع) ————
SFX = {
    "whoosh": "anoisesrc=color=pink:amplitude=0.6:d=0.55:r=44100|highpass=f=250,lowpass=f=3800,afade=t=in:d=0.28:curve=qsin,afade=t=out:st=0.28:d=0.27,volume=0.22",
    "swish": "anoisesrc=color=pink:amplitude=0.6:d=0.32:r=44100|highpass=f=900,lowpass=f=6000,afade=t=in:d=0.12,afade=t=out:st=0.12:d=0.2,volume=0.16",
    "pop": "anoisesrc=color=white:amplitude=0.7:d=0.07:r=44100|bandpass=f=1700:width_type=h:w=1400,afade=t=out:st=0.005:d=0.065:curve=exp,volume=0.42",
    "key": "anoisesrc=color=white:amplitude=0.6:d=0.03:r=44100|highpass=f=2500,afade=t=out:st=0.002:d=0.028:curve=exp,volume=0.16",
    "rise": "anoisesrc=color=pink:amplitude=0.6:d=0.8:r=44100|highpass=f=200,lowpass=f=1800,afade=t=in:d=0.7:curve=exp,afade=t=out:st=0.7:d=0.1,volume=0.14",
    "thud": "anoisesrc=color=brown:amplitude=0.9:d=0.32:r=44100|lowpass=f=170,afade=t=out:st=0.02:d=0.3:curve=exp,volume=0.75",
    # نقرات رقمية كأزرار الواجهة: دفقة ضوضاء قصيرة جدًّا عبر مرشح ضيق (لا نغمة مولَّدة)، تقع مع ظهور العنصر نفسه
    "tap": "anoisesrc=color=white:amplitude=0.9:d=0.05:r=44100|bandpass=f=2300:width_type=q:w=5,afade=t=out:st=0.002:d=0.045:curve=exp,volume=0.75",
    "soft": "anoisesrc=color=white:amplitude=0.9:d=0.08:r=44100|bandpass=f=1100:width_type=q:w=4,lowpass=f=2600,afade=t=out:st=0.003:d=0.075:curve=exp,volume=1.2",
    "tick": "anoisesrc=color=white:amplitude=0.8:d=0.03:r=44100|bandpass=f=4200:width_type=q:w=5,afade=t=out:st=0.001:d=0.028:curve=exp,volume=0.5",
}


# ———— الخلفية الطبيعية (اختيار صانع الفيديو لكل مقطع، طلب المدير ١٣ ديسمبر ٢٠٢٦؛ الافتراضي بلا خلفية) ————
# ضوضاء مشكَّلة كصوت المطر والريح والموج والماء الجاري، لا نغمة فيها ولا إيقاع ولا ملف خارجي، وتبقى تحت الراوي بنحو ‎20 dB (قرابة ‎-40 dB قبل التسوية)
AMB = {
    "rain": ("anoisesrc=color=white:amplitude=0.5:r=44100", "highpass=f=1200,lowpass=f=7000,volume=0.11"),
    "wind": ("anoisesrc=color=pink:amplitude=0.6:r=44100", "bandpass=f=420:width_type=h:w=500,tremolo=f=0.15:d=0.6,volume=0.6"),
    "sea": ("anoisesrc=color=brown:amplitude=0.8:r=44100", "lowpass=f=900,tremolo=f=0.11:d=0.8,volume=0.19"),
    "stream": ("anoisesrc=color=pink:amplitude=0.5:r=44100", "bandpass=f=1800:width_type=h:w=2400,tremolo=f=7:d=0.25,volume=0.5"),
}
AMB_NAMES = {"rain": "مطر خفيف", "wind": "ريح هادئة", "sea": "موج البحر", "stream": "ماء جارٍ"}


def amb_file(tmp, k, total):
    """ملف الخلفية بطول الفيديو، يدخل ويخرج بتلاشٍ ناعم."""
    f = os.path.join(tmp, "amb-%s.wav" % k)
    src, af = AMB[k]
    fo = max(0.0, total - 1.5)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-t", "%.3f" % total, "-i", src,
                    "-af", af + ",afade=t=in:d=1.2,afade=t=out:st=%.3f:d=1.5" % fo, "-ac", "2", f], check=True)
    return f


def sfx_file(tmp, k):
    f = os.path.join(tmp, "sfx-" + k + ".wav")
    if not os.path.exists(f):
        src, af = SFX[k].split("|", 1)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", src, "-af", af, "-ac", "2", f], check=True)
    return f


def mix(total, voice_parts, cues, tmp, outp, sfx_on=True, amb=""):
    """مزج الراوي والمؤثرات والخلفية الطبيعية المختارة على خط زمني واحد بطول الفيديو، ثم تسوية الجهارة للمنصات (‎-16 LUFS، ذروة ‎-1.5)."""
    ins, fl, n = ["-f", "lavfi", "-t", "%.3f" % total, "-i", "anullsrc=r=44100:cl=stereo"], [], 1
    if amb in AMB:
        ins += ["-i", amb_file(tmp, amb, total)]; fl.append("[%d:a]anull[a%d]" % (n, n)); n += 1
    for f, t in voice_parts:
        ins += ["-i", f]; ms = int(t * 1000); fl.append("[%d:a]aresample=44100,aformat=channel_layouts=stereo,adelay=%d|%d[a%d]" % (n, ms, ms, n)); n += 1
    if sfx_on:
        # مؤثرات النقر المتقاربة تُخفَّف حتى لا تزدحم، والمؤثرات تنخفض تحت الراوي ذاتيًّا بمستواها المنخفض
        last = {}
        for c in cues:
            k, t = c["k"], c["t"]
            if k not in SFX or t - last.get(k, -9) < (0.06 if k == "key" else 0.12): continue
            last[k] = t; ins += ["-i", sfx_file(tmp, k)]; ms = int(t * 1000); fl.append("[%d:a]adelay=%d|%d[a%d]" % (n, ms, ms, n)); n += 1
    lab = "".join("[a%d]" % i for i in range(1, n))
    fl.append("[0:a]%samix=inputs=%d:duration=first:normalize=0,loudnorm=I=-16:TP=-1.5:LRA=11[m]" % (lab, n))
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error"] + ins + ["-filter_complex", ";".join(fl), "-map", "[m]", "-c:a", "aac", "-b:a", "160k", "-ar", "44100", outp], check=True)


# ———— مسودة النص من موجز (brief): Gemini يكتب بالترميز وفق قواعد المهارات، والإدارة تراجعها قبل التصيير ————
BRIEF = """أنت كاتب سيناريو ومخرج موشن جرافيك عربي لمكتبة الدعوة السلفية الرقمية. اكتب نص مقطع قصير بترميز «القوالب الحديثة» حرفيًّا.
الموضوع: {topic}
الجمهور: {aud}. المدة المستهدفة: {dur} ثانية تقريبًا (الراوي ≈ ٢٫٣ كلمة/ثانية). البنية المقترحة: {tpl}.
المادة المصدر (لا تنقل نصًّا ولا رقمًا ولا عزوًا إلا منها، ولا تخترع حديثًا ولا قولًا ولا رقم صفحة؛ وإن لم تكفِ فاكتب [يُستكمل]):
<<<
{material}
>>>
نوع الإنتاج: {kind}. وصفته: {recipe}
طلب الإدارة الإبداعي (التزمه ما لم يخالف القواعد): {req}
قواعد الترميز: كل مشهد يبدأ بسطر «@نوع العنوان {{خيارات}}» والأنواع: خطاف، عنوان، مشكلة، بطاقات، عداد، شبكة، خطوة، قائمة، محادثة، جوال، اقتباس، آية، نقاط، دعوة،
كتاب (غلاف: العنوان، ! المؤلف، - معلومة)، صفحة (قراءة نص حرفي من المادة بكلام الراوي، ! ص كذا)، حركي (كلمات كبيرة مع النطق، *كلمة* تُبرز)، سؤال (- ✓ الصحيح، - خطأ، - خطأ).
بعده: «> كلام الراوي» و«- عنصر» و«= قيمة/رقم» و«! تسمية أو عزو». الخيارات: داكن|فاتح|لوني، ورقم المدة، واسم أيقونة Lucide.
قواعد المهارات (إلزامية):
- الثواني الثلاث الأولى: مشهد @خطاف بسؤال أو مفارقة أو وعد بفائدة محددة، بلا تحية ولا مقدمات.
- مشهد واحد = فكرة واحدة؛ العنوان ٢–٦ كلمات؛ كلام الراوي ٨–٣٠ كلمة للمشهد؛ العناصر ٢–٦ قصيرة (١–٤ كلمات).
- نوّع الأنواع والنغمات (داكن/فاتح/لوني) ولا تكرر النوع نفسه ثلاث مرات متتالية.
- الاقتباس والآية: النص في سطر «-» حرفيًّا من المادة، والعزو في «!» إلزامي. الآية لا يقرؤها الراوي: يمهد لها فقط («قال الله تعالى في سورة…»).
- العربية الفصحى السهلة، بلا عامية ولا مبالغات تسويقية، وبلا موسيقى أو إشارة إليها.
- اختم بمشهد @دعوة بفعل واحد واضح و«! dawahlibrary.org».
أخرج JSON فقط: {{"title": "عنوان المقطع", "script": "النص بالترميز كاملًا"}}"""


def gemini_json(prompt):
    sys.path.insert(0, os.path.join(ROOT, "tools"))
    from gkeys import keys as _k, Pool as _P
    K = _k("study"); POOL = _P(K); exh = set(); model = os.environ.get("MOTION_MODEL", "gemini-flash-latest")
    if not K: return None
    for _ in range(4):
        for k in POOL.order(exh):
            if not POOL.ready(k): continue
            POOL.pace(k)
            try:
                body = json.dumps({"contents": [{"role": "user", "parts": [{"text": prompt}]}], "generationConfig": {"temperature": 0.7, "responseMimeType": "application/json", "maxOutputTokens": 8000}}).encode()
                req = urllib.request.Request("https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent" % model, data=body, headers={"content-type": "application/json", "x-goog-api-key": K[k]})
                with urllib.request.urlopen(req, timeout=180) as r: j = json.loads(r.read())
                t = "".join(p.get("text", "") for p in j["candidates"][0]["content"]["parts"] if not p.get("thought"))
                return json.loads(re.sub(r"^```json|```$", "", t.strip()))
            except urllib.error.HTTPError as e:
                if e.code == 429 and re.search(r"PerDay", e.read()[:300].decode("utf-8", "ignore")): exh.add(k); continue
                POOL.cool(k, 30)
            except Exception as e: print("gemini:", str(e)[:120]); POOL.cool(k, 10)
        if len(exh) >= len(K): return None
        time.sleep(min(max(POOL.wait(exh), 1), 30))
    return None


# وصفات أنواع الإنتاج (معالج «إنتاج جديد» في vstudio.js) — البنية المقترحة لكل نوع
RECIPES = {
    "faida": "خطاف ← اقتباس الفائدة حرفيًّا بعزوه ← حركي يبرز كلمتها المفتاحية ← نقاط تطبيقية قصيرة ← دعوة. ٣٠–٤٥ث.",
    "ayah": "خطاف ← آية تُعرض ولا تُتلى بعزوها [السورة: الآية] ← وقفات من التفسير المنقول حرفيًّا بعزوه ← دعوة. ٤٠–٦٠ث.",
    "hadith": "خطاف ← اقتباس الحديث بتخريجه ← نقاط فوائده من المادة ← سؤال تثبيت ← دعوة.",
    "intro": "خطاف ← كتاب (غلاف) ← لماذا هذا الكتاب (مشكلة أو قائمة) ← ماذا فيه من أبوابه ← اقتباس منه ← دعوة لقراءته. ٤٥–٧٥ث.",
    "review": "خطاف ← كتاب ← عداد (صفحات أو أبواب) ← أبرز الأفكار نقاطًا مختصرة أمينة ← اقتباس ← سؤال للمشاهد ← دعوة.",
    "audio": "مقدمة قصيرة فقط (خطاف ← كتاب) وخاتمة (دعوة)؛ صفحات الكتاب الصوتي تُدرج آليًّا بينهما بصوتها الأصلي فلا تكتبها.",
    "read": "كتاب ← صفحات قراءة (@صفحة) تنقل النص حرفيًّا مقسمًا ≤ ٨٥ كلمة للمشهد ← دعوة.",
    "topic": "خطاف بسؤال المسألة ← عنوان الباب ← مشكلة أو تصور شائع إن وُجد في المادة ← تقرير المؤلف باقتباس حرفي ← نقاط الخلاصة ← دعوة.",
    "service": "خطاف ← محادثة طلب ← جوال إشعار ← شبكة أو نقاط المزايا ← خطوات الاستعمال ← دعوة برابط الخدمة.",
    "tala": "للأطفال: جمل قصيرة جدًّا، سؤال، نقاط مرقمة، حركي لكلمة واحدة، نبرة مرحة وقورة، بلا شخصيات مصورة.",
}


def audio_scenes(a, title=""):
    """مشاهد صفحات الكتاب الصوتي بالترميز (تُدرج في المسودة قبل الدعوة)."""
    m = jl(os.path.join(ROOT, "data", "audio", a["b"] + ".json"), {}); out = []
    for p in range(int(a.get("p1") or 1), int(a.get("p2") or a.get("p1") or 1) + 1):
        pg = (m.get("pages") or {}).get(str(p)) or {}
        if pg.get("d"): out.append("@صفحة %s {%d}\n~ صوت %s %d\n! ص %d" % ((title or m.get("title") or "")[:30], int(pg["d"] + 1.8), a["b"], p, p))
    return "\n\n".join(out)


def draft(o):
    b = o.get("brief") or {}
    r = gemini_json(BRIEF.format(kind=b.get("kindName") or b.get("kind") or "مقطع قصير", recipe=RECIPES.get(b.get("kind"), "خطاف ← فكرة ← دعوة"), req=b.get("req") or "لا طلب خاص",
                                 topic=b.get("topic", ""), aud=b.get("aud") or "عموم المسلمين", dur=b.get("dur") or 45, tpl=b.get("tpl") or "خطاف ← مشكلة/سؤال ← حل/فوائد ← دعوة", material=(b.get("material") or "")[:24000]))
    if not r or not r.get("script"): return None
    o["script"] = r["script"].strip(); o["title"] = o.get("title") or r.get("title") or b.get("topic", "")
    if b.get("audio") and b["audio"].get("b"):  # الكتاب الصوتي: صفحاته بصوتها الأصلي قبل مشهد الدعوة
        au = audio_scenes(b["audio"], o.get("src", {}).get("book", "") if isinstance(o.get("src"), dict) else "")
        i = o["script"].rfind("@دعوة"); o["script"] = (o["script"][:i].rstrip() + "\n\n" + au + "\n\n" + o["script"][i:]) if i > 0 else o["script"] + "\n\n" + au
    return o


def node(*a, capture=False):
    r = subprocess.run(["node", RENDER] + list(a), capture_output=capture, text=True)
    if r.returncode and not capture: raise RuntimeError("تعذر التصيير")
    return r


def scenes_of(o):
    sc = o.get("scenes")
    if sc: return sc
    with tempfile.NamedTemporaryFile("w", suffix=".txt", delete=False, encoding="utf-8") as f: f.write(o.get("script", "")); p = f.name
    return json.loads(node("--parse", p, capture=True).stdout or "[]")


def produce(o, tmp, upload=True, voice_override=None, outdir=None):
    """أمر واحد ← فيديو لكل مقاس. يعيد (الحالة، الملفات، الملاحظة)."""
    sc = scenes_of(o); sp = os.path.join(tmp, "check.json"); jw(sp, {"scenes": sc})
    ck = json.loads(node("--check", sp, capture=True).stdout or '{"err":["تعذر التحقق"]}')
    if ck.get("err"): return "failed", [], "؛ ".join(ck["err"])
    voice = voice_override or o.get("voice") or "gemini:Charon"; lex = lexicon(); status, note = "done", ""
    # ٠) صفحات الكتاب الصوتي (~ صوت كتاب صفحة): الصوت الأصلي من إصدار audio-<id>، والنص المتزامن من بيانه
    for i, s in enumerate(sc):
        a = s.get("audio")
        if not a: continue
        m = jl(os.path.join(ROOT, "data", "audio", str(a["b"]) + ".json"), {}); pg = (m.get("pages") or {}).get(str(a["p"])) or {}
        f = os.path.join(tmp, "au-%s-p%04d.mp3" % (a["b"], int(a["p"])))
        if not os.path.exists(f):
            subprocess.run(["gh", "release", "download", m.get("rel") or "audio-" + str(a["b"]), "-R", REPO, "-p", "p%04d.mp3" % int(a["p"]), "-D", tmp, "--clobber"], capture_output=True)
            g = os.path.join(tmp, "p%04d.mp3" % int(a["p"]))
            if os.path.exists(g): os.replace(g, f)
            else:  # احتياط: رابط الإصدار العام مباشرة
                try: urllib.request.urlretrieve("https://github.com/%s/releases/download/%s/p%04d.mp3" % (REPO, m.get("rel") or "audio-" + str(a["b"]), int(a["p"])), f)
                except Exception as e: print("  صوت:", str(e)[:100])
        if not os.path.exists(f) or secs(f) < 0.3: return "failed", [], "تعذر جلب صوت %s ص%s من إصداره." % (a["b"], a["p"])
        d = secs(f); s["_audio"], s["lead"], s["speech"] = f, LEAD, d
        s["sents"] = [[x[0] / 1000.0, x[1]] for x in (pg.get("s") or [])]
        if not s.get("items") and s["sents"]: s["items"] = [" ".join(x[1] for x in s["sents"])]
        s["dur"] = max(float(s.get("dur") or 0), LEAD + d + 0.6)
    # ١) الراوي لكل مشهد، وتمديد المشهد على طول كلامه
    for i, s in enumerate(sc):
        if voice == "none" or s.get("_audio") or not (s.get("say") or "").strip(): continue
        f = os.path.join(tmp, "v%02d-%s.wav" % (i, hashlib.sha1((voice + s["say"]).encode()).hexdigest()[:10]))
        try:
            if not os.path.exists(f): speak(spoken(s["say"].replace("*", ""), lex), voice, f)
            d = secs(f)
            if d < 0.3: raise RuntimeError("صوت فارغ")
            s["_audio"], s["lead"], s["speech"], s["_tts"] = f, LEAD, d, 1
            s["dur"] = max(float(s.get("dur") or 0), LEAD + d + 0.55)
        except Exception as e:
            status, note = "needs_audio", "تعذر صوت الراوي (%s)؛ خرج بالتعليق والمؤثرات فقط — أعد الأمر بعد تجدد الحصة." % str(e)[:120]
            print("  " + note); break
    if status == "needs_audio":
        for s in sc:
            if s.get("_tts"): [s.pop(k, None) for k in ("_audio", "lead", "speech", "_tts")]
    files = []
    for a in (o.get("aspects") or [o.get("aspect") or "9:16"]):
        spec = {"style": o.get("style") or "azraq", "skin": o.get("skin") or "modern", "aspect": a, "digits": o.get("digits") or "ar", "brand": o.get("brand", True) is not False,
                "brandText": o.get("brandText") or "dawahlibrary.org", "scenes": [{k: v for k, v in s.items() if not k.startswith("_")} for s in sc]}
        if spec["brand"] is True: spec.pop("brand")
        p = os.path.join(tmp, "spec-%s.json" % a.replace(":", "x")); jw(p, spec)
        stem = "%s-%s" % (o["id"], a.replace(":", "x")); silent = os.path.join(tmp, stem + "-v.mp4"); poster = os.path.join(outdir or tmp, stem + ".jpg")
        node(p, silent, "--poster", poster)
        meta = jl(silent + ".cues.json", {}); total = meta.get("total") or secs(silent)
        parts = []
        for s, m in zip(sc, meta.get("scenes", [])):
            if s.get("_audio"): parts.append((s["_audio"], m["t0"] + LEAD))
        aud = os.path.join(tmp, stem + ".m4a"); mix(total, parts, meta.get("cues", []), tmp, aud, o.get("sfx", True) is not False, str(o.get("amb") or ""))
        outp = os.path.join(outdir or tmp, stem + ".mp4")
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", silent, "-i", aud, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "copy", "-shortest", "-movflags", "+faststart", outp], check=True)
        files.append({"f": os.path.basename(outp), "th": os.path.basename(poster), "aspect": a, "d": round(secs(outp)), "path": outp, "poster": poster})
        print("  ✓", outp, "%.1fث" % total)
    if upload and files:
        if subprocess.run(["gh", "release", "view", TAG, "-R", REPO], capture_output=True).returncode:
            subprocess.run(["gh", "release", "create", TAG, "-R", REPO, "--title", "فيديو: القوالب الحديثة", "--notes", "مقاطع استوديو الموقع بقوالب الموشن الحديثة (motionkit.js).", "--latest=false"], check=True)
        subprocess.run(["gh", "release", "upload", TAG, "-R", REPO, "--clobber"] + [x["path"] for x in files] + [x["poster"] for x in files], check=True)
        L = jl(LP, {}); arr = L.setdefault(KEY, [])
        for x in files:
            arr[:] = [v for v in arr if v.get("f") != x["f"]]
            rec = {"f": x["f"], "t": o.get("title") or o["id"], "style": "motion", "tpl": o.get("tpl") or "", "look": o.get("style") or "azraq", "aspect": x["aspect"], "d": x["d"],
                   "voice": voice if status == "done" else "none", "at": datetime.date.today().isoformat(), "order": o["id"], "ok": 0, "th": x["th"], "v420": 1}
            for k in ("sec", "ser", "ep", "skin", "kind", "src"):
                if o.get(k): rec[k] = o[k]
            if status == "needs_audio": rec["mute"] = 1
            arr.append(rec)
        jw(LP, L)
    return status, [x["f"] for x in files], note


def main():
    if "--local" in sys.argv:  # تجربة بلا رفع: spec فيه scenes أو script
        i = sys.argv.index("--local"); spec, outp = sys.argv[i + 1], sys.argv[i + 2]
        vo = sys.argv[sys.argv.index("--voice") + 1] if "--voice" in sys.argv else None
        o = jl(spec, {}); o.setdefault("id", os.path.splitext(os.path.basename(outp))[0]); o["aspects"] = o.get("aspects") or [o.get("aspect") or "9:16"]
        tmp = tempfile.mkdtemp(); st, fs, note = produce(o, tmp, upload=False, voice_override=vo, outdir=tmp)
        for f in fs: shutil.copy(os.path.join(tmp, f), outp if len(fs) == 1 else os.path.join(os.path.dirname(outp) or ".", f))
        print(st, note); return
    Q = jl(QP, {"items": []}); want = [a for a in sys.argv[1:] if not a.startswith("-")]
    todo = [it for it in Q.get("items", []) if it["id"] in want] if want else [it for it in Q.get("items", []) if it.get("st", "queued") == "queued"]
    if not todo: print("لا أوامر بانتظار التصيير."); return
    for it in todo[:6]:
        o = jl(os.path.join(OD, it["id"] + ".json"), None)
        if not o: it["st"] = "failed"; continue
        print("أمر", it["id"], o.get("title", ""))
        stp = os.path.join(OD, it["id"] + ".status.json"); jw(stp, {"status": "rendering", "at": datetime.datetime.now().isoformat(timespec="minutes")})
        if o.get("brief") and not (o.get("script") or o.get("scenes")):  # مرحلة المسودة: لا تصيير قبل مراجعة الإدارة
            d = draft(o); st = "draft" if d else "failed"
            if d: jw(os.path.join(OD, it["id"] + ".json"), d)
            it["st"] = st; jw(stp, {"status": st, "note": "" if d else "تعذر توليد المسودة (حصة Gemini؟)", "at": datetime.datetime.now().isoformat(timespec="minutes")}); jw(QP, Q); continue
        tmp = tempfile.mkdtemp()
        try: st, fs, note = produce(o, tmp)
        except Exception as e: st, fs, note = "failed", [], str(e)[:300]
        it["st"] = st; jw(stp, {"status": st, "files": fs, "note": note, "at": datetime.datetime.now().isoformat(timespec="minutes")})
        jw(QP, Q); shutil.rmtree(tmp, ignore_errors=True)
        print(" ", st, note)


if __name__ == "__main__":
    main()
