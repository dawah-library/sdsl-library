#!/usr/bin/env python3
"""تحويل الصوتيات والمرئيات إلى نصوص ثم إلى كتب (البند ٣٨).
الطابور data/transcribe/_queue.json: {"items": [{"id": "...", "t": "عنوان الدرس أو السلسلة", "a": "معرّف المؤلف",
   "src": ["رابط مباشر أو يوتيوب أو فيسبوك", ...]  (أجزاء السلسلة بالترتيب), "date": "...", "note": "..."}]}
   ومن ملفات الجهاز (نموذج الإدارة): "store:au….mp3" في صندوق الرفع الخاص (رابط مؤقت من /api/r2put برمز OIDC)،
   أو "parts:<أساس>:<عدد>:<امتداد>" أجزاءً في data/transcribe/in/ تُجمع ثم تُحذف بعد اكتمال الكتاب. "fn": أسماء الملفات الأصلية.
المراحل:
 ١) التنزيل: yt-dlp (يوتيوب وفيسبوك وغيرهما) أو الرابط المباشر، ثم ffmpeg إلى صوت أحادي مضغوط، ويُقسَّم مقاطع (٢٠ دقيقة).
 ٢) التفريغ الحرفي: Gemini يستمع لكل مقطع ويكتب كلام الشيخ بلفظه (بالعربية الفصحى كما نطق، مع ضبط الآيات والأحاديث)،
    دون زيادة ولا حذف إلا التكرار اللفظي العارض؛ وما لم يتبين يُكتب [غير واضح]. وعند عدم توفر Gemini: Groq Whisper
    بمفتاحه المجاني الموجود (٨ ساعات صوت يوميًّا)، ثم faster-whisper محليًّا آخر بديل.
 ٣) الكتاب: يُحفظ التفريغ كتابًا في data/books/<id>.json (صفحات بنحو ٢٥٠٠ حرف، وكل جزء من السلسلة باب) مع بطاقة في الفهرس
    موسومة «tafrigh» وروابط الأصل، ثم يُضاف إلى طابور «النسخة المحررة» (data/tfedit/_queue.json) فتُبنى منه نسخة مرتبة
    بعناوين وفقرات (وبأسلوب كتابي عند الطلب) — على منهج دليل معايير التحرير (#/standards).
لا يُنشر للأعضاء إلا بعد مراجعة الإدارة (hidden حتى الاعتماد)."""
import os as _o, sys as _s; _s.path.insert(0,_o.path.dirname(_o.path.abspath(__file__))); import manual_guard; manual_guard.guard("transcribe")  # يدوي فقط
import shutil, json, os, re, subprocess, sys, time, tempfile, glob, base64, urllib.request, urllib.error, datetime
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); D = os.path.join(ROOT, "data"); Q = os.path.join(D, "transcribe", "_queue.json")
from gkeys import keys as _gkeys  # noqa: E402  (tools/gkeys.py)
KEYS = _gkeys("study")  # التفريغ خدمة كتب: يبدأ بالمفاتيح المحجوزة
MODELS = [m for m in os.environ.get("TR_MODELS", "gemini-3.7-flash,gemini-3.6-flash,gemini-3.5-flash,gemini-3.8-flash,gemini-flash-latest").split(",") if m]
# محرك احتياطي مجاني بلا مفتاح جديد: Groq Whisper (السر GROQ_API_KEY الموجود أصلًا في أسرار المستودع؛
# طبقته المجانية ٢٨٨٠٠ ثانية صوت يوميًّا ≈ ٨ ساعات، و٢٠ طلبًا في الدقيقة — console.groq.com/docs/rate-limits)
GROQ_KEY = os.environ.get("GROQ_API_KEY", "").strip()
TR_GROQ = os.environ.get("TR_GROQ_MODEL", "whisper-large-v3")  # الأدق للعربية؛ whisper-large-v3-turbo أسرع وأدنى دقة
TR_GROQ_CHAT = os.environ.get("TR_GROQ_CHAT", "qwen/qwen3.8-27b,openai/gpt-oss-120b")  # لجولة التصحيح عند نفاد حصة Gemini
SEG = int(os.environ.get("TR_SEG_MIN", "10")) * 60  # مقاطع أقصر أدق (كانت ٢٠ دقيقة)
# ق-٣٢ (طلب المدير ١٨ ديسمبر ٢٠٢٦: «كل مفتاح وأداة تستطيع عمل شيء لتوفر حصص Gemini»): الصوت يُفرَّغ بـ Groq Whisper المجاني أولًا،
# ولا يُطلب Gemini للصوت إلا إذا تعذّر Groq؛ وجولة التصحيح النصية تبقى لـ Gemini (أدق، وطلب واحد لكل ٦٠٠٠ حرف). TR_FREE_FIRST=0 يعيد الترتيب القديم.
FREE_FIRST = os.environ.get("TR_FREE_FIRST", "1") != "0"
# ق-٣٢ (١٩ ديسمبر ٢٠٢٦، طلب المدير تفعيل مفتاح Cohere): نموذج تفريغ Cohere قبل Groq، لأنه أدق منه في تجربة على درس
# من «شرح فقه السنة» (data/qa/free-keys.json ← audio: «حديث أبي محذورة في الأذان» صحيحة، وكتبها Whisper «حدث… الأدام»).
# حصته المجانية الشهرية محدودة: أول رفض بالحد أو الصلاحية يُغلقه بقية التشغيلة، فيكمل Groq ثم Gemini. TR_COHERE=0 يعطّله.
CO_KEY = os.environ.get("COHERE_API_KEY", "").strip() if os.environ.get("TR_COHERE", "1") != "0" else ""
TR_CO = os.environ.get("TR_COHERE_MODEL", "cohere-transcribe-2.0")
CO_OFF = []
WAIT_DAYS = float(os.environ.get("TR_WAIT_DAYS", "3"))  # لا يُلجأ إلى Whisper إلا إذا تعذّر Gemini هذه المدة
PUBLISH_RAW = os.environ.get("TR_PUBLISH_RAW", "") == "1"  # توجيه المالك 55177638: يُنشر التفريغ الخام فورًا بشارة «آلي يراجع»، والتصحيح لاحقًا عبر طابور النسخة المحررة
class Defer(Exception): pass  # تعذّر Gemini اليوم: يُستكمل في التشغيل القادم بدل التفريغ الضعيف
DEADLINE = time.time() + 60 * float(os.environ.get("TR_MINUTES", "300"))
PROMPT = ("فرّغ هذا التسجيل الصوتي لدرس شرعي تفريغًا حرفيًا أمينًا بالعربية: اكتب كلام المتكلم بلفظه كما قاله، "
          "واضبط الآيات بين ﴿ ﴾ والأحاديث بين « »، وقسّم الكلام فقرات بحسب المعنى، واحذف التكرار اللفظي العارض وأصوات التردد فقط. "
          "لا تلخص ولا تضف شرحًا ولا عناوين من عندك. ما لم يتبين لك اكتبه [غير واضح]. وإن تكلم سائل فاكتب: السائل: … ثم: الشيخ: …")
def jl(p, d):
    try: return json.load(open(p, encoding="utf-8"))
    except Exception: return d
def js(p, o): os.makedirs(os.path.dirname(p), exist_ok=True); json.dump(o, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
def sh(*a, **k): return subprocess.run(list(a), capture_output=True, text=True, **k)

INB = os.path.join(D, "transcribe", "in")


sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from storeurl import direct_url  # noqa: E402


def oidc_url(name):
    d = direct_url(name)
    if d: return d
    tok = json.loads(urllib.request.urlopen(urllib.request.Request(os.environ["ACTIONS_ID_TOKEN_REQUEST_URL"] + "&audience=sdsl-library",
                     headers={"Authorization": "bearer " + os.environ["ACTIONS_ID_TOKEN_REQUEST_TOKEN"]}), timeout=20).read())["value"]
    site = os.environ.get("SITE_URL", "https://dawahlibrary.org").rstrip("/")
    try: return json.loads(urllib.request.urlopen(urllib.request.Request(site + "/api/r2put?f=" + name, headers=dict(UA, Authorization="Bearer " + tok)), timeout=30).read())["url"]
    except urllib.error.HTTPError as e: raise RuntimeError("الموقع رفض طلب الرابط: %s %s" % (e.code, e.read()[:200]))


UA = {"User-Agent": "dawahlibrary-transcribe/1.0"}
SB_URL = os.environ.get("SUPABASE_URL", "https://nqxkkdexpodjjwfdkxoq.supabase.co").rstrip("/")


def _http_err(e):
    return "%s %s" % (getattr(e, "code", ""), (e.read()[:200].decode("utf-8", "ignore") if hasattr(e, "read") else e))


_PUSH = None

def store_get(name, dest):
    """تنزيل ملف من صندوق الرفع الخاص: رابط مؤقت من الموقع (OIDC)، وإن تعذّر فمباشرة من Supabase Storage بالمفتاح السري للمهمة.
    (١٣ نوفمبر: ظل «شرح فقه السنة» عالقًا منذ ١٠ نوفمبر بخطأ 403 لا يُعرف مصدره، فصار الخطأ يُسجَّل بتفصيله وتُجرَّب الطريق الثانية.)"""
    errs = []
    try:
        from storeurl import r2_url, r2_push
        u2 = r2_url(name)
        if u2:
            try:
                with urllib.request.urlopen(urllib.request.Request(u2, headers=UA), timeout=900) as r, open(dest, "wb") as o: shutil.copyfileobj(r, o, 1 << 20)
                print("  نُزّل من أرشيف R2 (بلا رسوم نقل):", name, flush=True); return
            except Exception as e:
                errs.append("R2: " + _http_err(e))
        global _PUSH
        _PUSH = (r2_push, name, dest)
    except Exception:
        pass
    try:
        u = oidc_url(name)
        with urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=900) as r, open(dest, "wb") as o: shutil.copyfileobj(r, o, 1 << 20)
        try:
            _PUSH[0](_PUSH[1], _PUSH[2])
        except Exception: pass
        return
    except Exception as e:
        errs.append("الرابط المؤقت: " + _http_err(e))
    key = os.environ.get("SUPABASE_SECRET_KEY", "").strip()
    if key:
        for auth in (False, True):
            h = dict(UA, apikey=key)
            if auth or not key.startswith("sb_"): h["Authorization"] = "Bearer " + key
            try:
                with urllib.request.urlopen(urllib.request.Request(SB_URL + "/storage/v1/object/inbox/" + name, headers=h), timeout=900) as r, open(dest, "wb") as o:
                    shutil.copyfileobj(r, o, 1 << 20)
                print("  نُزّل مباشرة من Supabase Storage:", name, flush=True)
                try:
                    _PUSH[0](_PUSH[1], _PUSH[2])
                except Exception: pass
                return
            except Exception as e:
                errs.append("Supabase مباشرة: " + _http_err(e))
    raise RuntimeError(" | ".join(errs))


def part_files(src):
    m = re.match(r"parts:([0-9a-z]+):(\d+):(\w+)$", src or "")
    return sorted(glob.glob(os.path.join(INB, m.group(1) + ".part*"))) if m else []


def fetch_audio(url, tmp, n):
    out = os.path.join(tmp, "src%d" % n)
    if url.startswith("store:"):  # ملف رفعه المشرف من جهازه إلى صندوق الرفع الخاص
        src = out + os.path.splitext(url)[1]
        store_get(url[6:], src)
    elif url.startswith("parts:"):  # ملف كبير أو فيديو رُفع أجزاءً إلى المستودع
        _, base, cnt, ext = url.split(":"); ps = part_files(url)
        if len(ps) != int(cnt): raise RuntimeError("أجزاء ناقصة %d من %s" % (len(ps), cnt))
        src = out + "." + ext
        with open(src, "wb") as o:
            for x in ps: o.write(open(x, "rb").read())
    elif re.search(r"youtu|facebook\.com|fb\.watch|soundcloud|archive\.org/details", url):
        r = sh("yt-dlp", "-q", "-f", "bestaudio/best", "-o", out + ".%(ext)s", "--no-playlist", url)
        files = glob.glob(out + ".*")
        if not files: raise RuntimeError("تعذّر التنزيل: " + (r.stderr or "")[-300:])
        src = files[0]
    else:
        src = out + ".bin"
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) dawahlibrary-transcribe/1.0"}), timeout=900) as r, open(src, "wb") as o: shutil.copyfileobj(r, o, 1 << 20)  # المواقع تحجب وكيل urllib الافتراضي بـ403
    if not os.path.exists(src) or os.path.getsize(src) < 1000: raise RuntimeError("الملف فارغ أو لم يُنزَّل")
    mono = os.path.join(tmp, "a%d.ogg" % n)
    sh("ffmpeg", "-y", "-loglevel", "error", "-i", src, "-vn", "-ac", "1", "-ar", "16000", "-c:a", "libopus", "-b:a", "24k", mono)
    os.remove(src)
    dur = float(sh("ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", mono).stdout.strip() or 0)
    parts = []
    for k, s in enumerate(range(0, int(dur) + 1, SEG)):
        p = os.path.join(tmp, "a%d_%03d.ogg" % (n, k))
        sh("ffmpeg", "-y", "-loglevel", "error", "-ss", str(s), "-t", str(SEG + 5), "-i", mono, "-c", "copy", p)
        if os.path.exists(p) and os.path.getsize(p) > 2000: parts.append(p)
    return parts, dur

def context(it, cat):
    """سياق الدرس للنموذج: العنوان والشيخ والكتاب المشروح، فيُضبط ما يشتبه سماعه من الأسماء والمصطلحات."""
    a = next((x for x in cat.get("authors", []) if x.get("id") == it.get("a")), {})
    t = it.get("t") or ""; bk = it.get("ctx") or (re.sub(r"^شرح\s+", "", t) if t.startswith("شرح") else "")
    return "سياق التسجيل: درس بعنوان «%s»%s%s. استعن بهذا السياق في ضبط أسماء الأعلام والكتب والمصطلحات الشرعية." % (
        t, (" للشيخ " + re.sub(r"^الشيخ\s+", "", a["name"])) if a.get("name") else "", ("، وهو شرح لكتاب «%s»" % bk) if bk else "")


DEAD = set()  # (مفتاح، نموذج) نفدت حصته اليومية


def gemini_call(parts, timeout=900):
    err = None
    for m in MODELS:
        for k in KEYS:
            if (k, m) in DEAD: continue
            try:
                body = json.dumps({"contents": [{"parts": parts}], "generationConfig": {"temperature": 0.1}}).encode()
                req = urllib.request.Request("https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent" % m, data=body, headers={"content-type": "application/json", "x-goog-api-key": k})
                j = json.load(urllib.request.urlopen(req, timeout=timeout))
                return "".join(p.get("text", "") for p in j["candidates"][0]["content"]["parts"] if not p.get("thought")).strip()
            except urllib.error.HTTPError as e:
                msg = e.read()[:600].decode("utf-8", "ignore"); err = "HTTP %d %s" % (e.code, msg[:80])
                if e.code in (400, 403, 404) or (e.code == 429 and re.search(r"PerDay|per day|exceeded your current quota", msg, re.I)): DEAD.add((k, m))
                continue
            except Exception as e: err = str(e)[:120]; continue
    raise Defer("Gemini: %s" % err)


def gemini_audio(path, ctx="", prev=""):
    data = base64.b64encode(open(path, "rb").read()).decode()
    note = ctx + ("\nآخر ما قيل قبل هذا المقطع (للاتصال فقط، لا تكرره): «%s»" % prev[-300:] if prev else "")
    return gemini_call([{"text": PROMPT + "\n" + note}, {"inline_data": {"mime_type": "audio/ogg", "data": data}}])


CORRECT = ("أمامك تفريغ آلي لدرس شرعي فيه أخطاء سماع. صحّحه تصحيحًا محافظًا: أصلح الكلمات التي أخطأ فيها التفريغ بما يقتضيه السياق "
           "(الأعلام والكتب والمصطلحات الشرعية، وألفاظ الآيات والأحاديث والأدعية المشهورة)، وضع علامات الترقيم، واجمع الأسطر المتقطعة جملًا وفقرات بحسب المعنى، "
           "واضبط الآيات بين ﴿ ﴾ بلفظ المصحف والأحاديث بين « ». لا تلخّص ولا تحذف ولا تضف شرحًا، ولا تغيّر عبارة المتكلم إذا كانت صحيحة ولو كانت عامية. "
           "ما لم تتبين صوابه فاتركه كما هو. أخرج النص المصحَّح وحده.")


def correct(text, ctx):
    """جولة تصحيح نصية بعد التفريغ؛ تُرفض نتيجتها إن اختلف طولها كثيرًا (حذف أو زيادة)."""
    out, chunks, cur = [], [], ""
    for para in re.split(r"\n\s*\n", text):
        if len(cur) + len(para) > 6000 and cur: chunks.append(cur); cur = ""
        cur += para + "\n\n"
    if cur.strip(): chunks.append(cur)
    for c in chunks:
        try: r = gemini_call([{"text": CORRECT + "\n" + ctx + "\n\nالنص:\n" + c}], timeout=300)
        except Defer:
            r = groq_correct(c, ctx)  # بديل مجاني فوري بمفتاح Groq الموجود؛ None يؤجّل كما كان
            if r is None: return None
        r = (r or "").strip()
        out.append(r if r and 0.75 * len(c) <= len(r) <= 1.3 * len(c) else c.strip())
    return "\n\n".join(out)


def gemini_audio_old(path):
    data = base64.b64encode(open(path, "rb").read()).decode()
    body = json.dumps({"contents": [{"parts": [{"text": PROMPT}, {"inline_data": {"mime_type": "audio/ogg", "data": data}}]}], "generationConfig": {"temperature": 0.1}}).encode()
    err = None
    for m in MODELS:
        for k in KEYS:
            try:
                req = urllib.request.Request("https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent" % m, data=body, headers={"content-type": "application/json", "x-goog-api-key": k})
                j = json.load(urllib.request.urlopen(req, timeout=900))
                return "".join(p.get("text", "") for p in j["candidates"][0]["content"]["parts"]).strip()
            except urllib.error.HTTPError as e: err = "HTTP %d" % e.code; continue
            except Exception as e: err = str(e)[:120]; continue
    raise RuntimeError("Gemini: %s" % err)

def _fw_segments(path, prompt=True):
    from faster_whisper import WhisperModel
    global WM
    try: WM
    except NameError: WM = WhisperModel(os.environ.get("TR_WHISPER", "large-v3-turbo"), device="cpu", compute_type="int8")
    segs, _ = WM.transcribe(path, language="ar", vad_filter=True, beam_size=5, condition_on_previous_text=prompt,
                            initial_prompt=None if not prompt else "درس علمي شرعي باللغة العربية الفصحى: بسم الله الرحمن الرحيم، الحمد لله، قال الله تعالى، قال رسول الله صلى الله عليه وسلم، رضي الله عنه، رحمه الله.")
    return [(sg.start, sg.end, sg.text.strip()) for sg in segs if sg.text.strip()]


# المحرك المحلي الثاني (قياس data/bench/local-asr.json، ١٢ ديسمبر ٢٠٢٦): NVIDIA FastConformer العربي، أسرع من faster-whisper
# ثماني مرات بتوافق مقارب (0.607 مقابل 0.611)، ورخصته CC-BY-4.0. يعمل بجوار faster-whisper لا بدلًا منه:
# النص الأساسي من faster-whisper، وكل نافذة (٢٠ ثانية) يختلف فيها المحركان تُحفظ بقراءتيها في "alt" للمراجعة.
# TR_LOCAL: dual (الافتراضي) | whisper | fc (الأسرع وحده). يُثبَّت nemo عند الحاجة فقط فلا يبطئ التشغيلات المعتادة.
TR_LOCAL = os.environ.get("TR_LOCAL", "dual")
FC_MODEL = os.environ.get("TR_FC_MODEL", "nvidia/stt_ar_fastconformer_hybrid_large_pc_v1.0")
FC_WIN, FC_MIN = 20, float(os.environ.get("TR_FC_AGREE", "0.45"))
LAST_ALT = []


def _fc_windows(path):
    """تفريغ FastConformer لكل نافذة ٢٠ ثانية: [(بداية النافذة، النص)]، أو None إن تعذّر المحرك."""
    global FCM
    try: FCM
    except NameError:
        FCM = None
        try:
            try: import nemo.collections.asr  # noqa: F401
            except ImportError:
                print("  تثبيت FastConformer (nemo)…", flush=True)
                subprocess.run([sys.executable, "-m", "pip", "install", "-q", "torch", "torchaudio", "--index-url", "https://download.pytorch.org/whl/cpu"], check=True)
                subprocess.run([sys.executable, "-m", "pip", "install", "-q", "nemo_toolkit[asr]"], check=True)
                subprocess.run([sys.executable, "-m", "pip", "install", "-q", "protobuf>=6.31.1"], check=True)  # onnx مبني على 6.31، وتثبيت nemo ينزل به إلى 5.29 فلا يعمل
            import nemo.collections.asr as nemo_asr
            FCM = nemo_asr.models.ASRModel.from_pretrained(FC_MODEL, map_location="cpu"); FCM.eval()
        except Exception as e:
            print("  FastConformer غير متاح:", str(e)[:150], flush=True)
    if FCM is None: return None
    with tempfile.TemporaryDirectory() as d:
        sh("ffmpeg", "-y", "-loglevel", "error", "-i", path, "-ac", "1", "-ar", "16000", "-f", "segment", "-segment_time", str(FC_WIN), os.path.join(d, "%05d.wav"))
        ch = sorted(glob.glob(os.path.join(d, "*.wav")))
        if not ch: return None
        out = FCM.transcribe(ch, batch_size=4)
        if isinstance(out, tuple): out = out[0]
        return [(i * FC_WIN, (o.text if hasattr(o, "text") else str(o)).strip()) for i, o in enumerate(out)]


def _agree(a, b):
    import difflib
    n = lambda t: re.sub(r"[\u064B-\u0652\u0640]", "", re.sub(r"[^\u0621-\u064A\s]", " ", t)).split()
    return difflib.SequenceMatcher(None, n(a), n(b), autojunk=False).ratio()


def _paras(segs):
    # المقاطع جمل قصيرة متقطعة: تُجمع فقرات عند الوقفات الطويلة (أكثر من ثانيتين) أو كل نحو ٦٠٠ حرف
    paras, cur, last = [], "", 0.0
    for st, en, t in segs:
        if cur and (st - last > 2.0 or len(cur) > 600): paras.append(cur.strip()); cur = ""
        cur += " " + t; last = en
    if cur.strip(): paras.append(cur.strip())
    return "\n\n".join(paras)


def whisper(path):
    """المحرك المحلي (آخر بديل بعد Gemini وGroq): faster-whisper وFastConformer معًا بحسب TR_LOCAL."""
    LAST_ALT.clear()
    fc = _fc_windows(path) if TR_LOCAL in ("dual", "fc") else None
    if TR_LOCAL == "fc" and fc:
        return "\n\n".join(t for _, t in fc if t)
    segs = _fw_segments(path)
    if fc:
        for w0, ft in fc:
            wt = " ".join(t for st, _, t in segs if w0 <= st < w0 + FC_WIN)
            if (wt or ft) and _agree(wt, ft) < FC_MIN:
                LAST_ALT.append({"s": w0, "w": wt[:600], "f": ft[:600]})
        print("  المحركان المحليان: %d نافذة من %d يختلفان فيها (تُحفظ للمراجعة)" % (len(LAST_ALT), len(fc)), flush=True)
    return _paras(segs)

def _multipart(fields, filefield, path, ctype):
    """بناء طلب multipart/form-data بلا مكتبات خارجية."""
    bnd = "----sdslgroq%x" % int(time.time() * 1000)
    buf = []
    for k, v in fields:
        buf.append(("--%s\r\nContent-Disposition: form-data; name=\"%s\"\r\n\r\n%s\r\n" % (bnd, k, v)).encode())
    buf.append(("--%s\r\nContent-Disposition: form-data; name=\"%s\"; filename=\"%s\"\r\nContent-Type: %s\r\n\r\n"
                % (bnd, filefield, os.path.basename(path), ctype)).encode())
    buf.append(open(path, "rb").read())
    buf.append(("\r\n--%s--\r\n" % bnd).encode())
    return b"".join(buf), bnd


WHISPER_PROMPT = "درس علمي شرعي باللغة العربية الفصحى: بسم الله الرحمن الرحيم، الحمد لله، قال الله تعالى، قال رسول الله صلى الله عليه وسلم، رضي الله عنه، رحمه الله."


def _segs_to_paras(segs):
    """تجميع مقاطع Whisper الزمنية فقرات عند الوقفات الطويلة أو كل نحو ٦٠٠ حرف (نفس أسلوب whisper المحلي)."""
    paras, cur, last = [], "", 0.0
    for sg in segs:
        t = (sg.get("text") or "").strip()
        if not t: continue
        s0, e0 = float(sg.get("start") or 0), float(sg.get("end") or 0)
        if cur and (s0 - last > 2.0 or len(cur) > 600): paras.append(cur.strip()); cur = ""
        cur += " " + t; last = e0
    if cur.strip(): paras.append(cur.strip())
    return "\n\n".join(paras)


def _split_paras(t, n=600):
    """نص بلا مقاطع زمنية ← فقرات نحو ٦٠٠ حرف تُقطع عند علامة وقف أو مسافة (كما يجمع _segs_to_paras)."""
    out, cur = [], ""
    for w in (t or "").split():
        cur += (" " if cur else "") + w
        if len(cur) > n and re.search(r"[.،؛:؟!]$", w) or len(cur) > n * 1.5: out.append(cur); cur = ""
    if cur: out.append(cur)
    return "\n\n".join(out)


def cohere_transcribe(path):
    """تفريغ المقطع بنموذج Cohere (الصيغة المتوافقة مع OpenAI)؛ يُحوَّل المقطع إلى mp3 لأنه المجرَّب."""
    if not CO_KEY or CO_OFF: raise RuntimeError("Cohere غير متاح")
    mp3 = path.rsplit(".", 1)[0] + ".co.mp3"
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", path, "-ac", "1", "-b:a", "48k", mp3], check=True, timeout=300)
    body, bnd = _multipart([("model", TR_CO), ("language", "ar")], "file", mp3, "audio/mpeg")
    try:
        req = urllib.request.Request("https://api.cohere.com/v2/audio/transcriptions", data=body,
                                     headers={"content-type": "multipart/form-data; boundary=%s" % bnd, "authorization": "Bearer " + CO_KEY, "user-agent": "curl/8"})
        txt = (json.load(urllib.request.urlopen(req, timeout=600)).get("text") or "").strip()
    except urllib.error.HTTPError as e:
        if e.code in (401, 402, 403, 429): CO_OFF.append(e.code)  # الحد الشهري أو الصلاحية: لا يُكرَّر في هذه التشغيلة
        raise RuntimeError("Cohere: HTTP %d" % e.code)
    finally:
        try: os.remove(mp3)
        except OSError: pass
    if len(txt) < 40: raise RuntimeError("Cohere: تفريغ فارغ")
    return _split_paras(txt)


def groq_whisper(path):
    """تفريغ المقطع بـ Groq Whisper (verbose_json لاستخراج المقاطع الزمنية ثم تجميعها فقرات).
    المقاطع هنا عشر دقائق ogg/opus مضغوطة (نحو ٢ م.ب) فهي دون حد الملف المجاني (٢٥ م.ب) بكثير."""
    if not GROQ_KEY: raise RuntimeError("لا مفتاح Groq")
    body, bnd = _multipart([("model", TR_GROQ), ("language", "ar"), ("response_format", "verbose_json"),
                            ("temperature", "0"), ("prompt", WHISPER_PROMPT)], "file", path, "audio/ogg")
    err = None
    for attempt in range(2):
        try:
            req = urllib.request.Request("https://api.groq.com/openai/v1/audio/transcriptions", data=body,
                                         headers={"content-type": "multipart/form-data; boundary=%s" % bnd, "authorization": "Bearer " + GROQ_KEY,
                                                  "user-agent": "dawahlibrary-transcribe/1.0 (+https://dawahlibrary.org)"})
            j = json.load(urllib.request.urlopen(req, timeout=600))
            txt = _segs_to_paras(j.get("segments") or []) or (j.get("text") or "").strip()
            if not txt: raise RuntimeError("تفريغ فارغ")
            return txt
        except urllib.error.HTTPError as e:
            err = "HTTP %d" % e.code
            if e.code == 429 and attempt == 0: time.sleep(20); continue  # حد الدقيقة غالبًا؛ إعادة واحدة ثم يُسلَّم للبديل
            raise RuntimeError("Groq Whisper: %s" % err)
        except Exception as e:
            raise RuntimeError("Groq Whisper: %s" % str(e)[:150])


def groq_correct(c, ctx):
    """جولة التصحيح النصية عبر نماذج Groq المجانية حين تتعذر Gemini؛ ترجع None عند التعذر."""
    if not GROQ_KEY: return None
    for m in [x for x in TR_GROQ_CHAT.split(",") if x]:
        try:
            body = json.dumps({"model": m, "temperature": 0.1, "max_tokens": 8000,
                               "messages": [{"role": "user", "content": CORRECT + "\n" + ctx + "\n\nالنص:\n" + c}]}).encode()
            req = urllib.request.Request("https://api.groq.com/openai/v1/chat/completions", data=body,
                                         headers={"content-type": "application/json", "authorization": "Bearer " + GROQ_KEY,
                                                  "user-agent": "dawahlibrary-transcribe/1.0 (+https://dawahlibrary.org)"})
            j = json.load(urllib.request.urlopen(req, timeout=300))
            r = (j["choices"][0]["message"].get("content") or "").strip()
            if r: return r
        except Exception:
            continue
    return None


def paginate(chunks):
    pages = []
    for title, text in chunks:
        cur = "# " + title + "\n" if title else ""
        for para in [p.strip() for p in re.split(r"\n\s*\n|\n", text) if p.strip()]:
            if len(cur) + len(para) > 2500 and cur.strip(): pages.append(cur.strip()); cur = ""
            cur += para + "\n\n"
        if cur.strip(): pages.append(cur.strip())
    return pages

def fair_order(items):
    """قاعدة توزيع حصة التفريغ اليومية (توجيه المالك 56938273): لا يستأثر مشروع واحد (فقه السنة أو شرح المنهاج) بالدفعة.
    المجموعة = it.grp، وإلا it.ser، وإلا المؤلف it.a. الترتيب تناوب موزون: كل دورة تأخذ درسًا من كل مجموعة
    (الحصة المتساوية)، ومجموعات «الشروح الكبرى» (TR_BIG، افتراضيًا fiqhsunna وminhaj) سقفها معًا TR_BIG_SHARE من الدفعة (٠٫٥) متى وُجد غيرها
    في الطابور؛ وإن لم يوجد غيرها استُكملت الدفعة منها (لا تُهدر الحصة). الحصة اليومية: ٢٨٨٠٠ ث Groq بعد احتياطي ١٠٪."""
    big = set(x for x in os.environ.get("TR_BIG", "fiqhsunna,minhaj").split(",") if x)
    share = float(os.environ.get("TR_BIG_SHARE", "0.5")); per_run = int(os.environ.get("TR_PER_RUN", "8"))
    g = lambda it: str(it.get("grp") or it.get("ser") or it.get("a") or "-")
    groups = {}
    for it in items: groups.setdefault(g(it), []).append(it)
    if len(groups) < 2: return list(items)
    cap_big = max(1, int(per_run * share)); out, nbig = [], 0
    while any(groups.values()):
        moved = False
        for k in list(groups):
            if not groups[k]: continue
            if k in big and nbig >= cap_big and any(groups[o] for o in groups if o not in big): continue
            out.append(groups[k].pop(0)); moved = True
            if k in big: nbig += 1
        if not moved:
            for k in groups:
                out += groups[k]; groups[k] = []
    return out
def main():
    q = jl(Q, {"items": []}); cat = jl(os.path.join(D, "catalog.json"), {"books": []}); done = []
    open_n = 0  # دروس بدأت ولم تكتمل في هذه الجولة؛ قرار المالك (٢ ديسمبر): درسًا بعد درس، ويبدأ التالي حين يبلغ السابق ٥٠٪ من تجهيزه (نصف الخطوات: تفريغ كل جزء ثم تصحيحه)
    for it in fair_order(list(q.get("items", []))):
        if time.time() > DEADLINE: break
        if open_n >= 2: print("حدّ الدروس المفتوحة معًا ٢: يُستكمل التالي بعد اكتمال السابق", flush=True); break
        bid = it["id"]; work = os.path.join(D, "transcribe", "_work", bid + ".json"); W = jl(work, {"parts": {}})
        print("تفريغ:", it.get("t"), flush=True)
        ctx = context(it, cat); W.setdefault("since", time.time())
        # Whisper لا يُلجأ إليه إلا إذا تعذّر Gemini أيامًا (TR_WAIT_DAYS)، ثم بالنموذج الكبير وجولة التصحيح
        allow_whisper = not KEYS or (time.time() - W["since"]) > WAIT_DAYS * 86400
        with tempfile.TemporaryDirectory() as tmp:
            for n, url in enumerate(it.get("src") or []):
                if str(n) in W["parts"]: continue
                try:
                    parts, dur = fetch_audio(url, tmp, n); texts = []; eng = "gemini"; ALTS = []
                    for p in parts:
                        if time.time() > DEADLINE: raise TimeoutError()
                        if FREE_FIRST and CO_KEY and not CO_OFF:
                            try: texts.append(cohere_transcribe(p)); eng = "cohere-transcribe"; continue
                            except Exception as ce: print("  Cohere:", str(ce)[:150], "← Groq", flush=True)
                        if FREE_FIRST and GROQ_KEY:
                            try: texts.append(groq_whisper(p)); eng = "groq-whisper"; continue
                            except Exception as ge: print("  Groq Whisper:", str(ge)[:150], "← Gemini", flush=True)
                        try:
                            if KEYS: texts.append(gemini_audio(p, ctx, texts[-1] if texts else ""))
                            elif GROQ_KEY: texts.append(groq_whisper(p)); eng = "groq-whisper"
                            else: texts.append(whisper(p)); eng = "whisper"; ALTS += [dict(a, p=len(texts) - 1) for a in LAST_ALT]
                        except Defer as e:
                            if GROQ_KEY:
                                try:
                                    print("  Gemini:", e, "← Groq Whisper (مجاني، ٨ ساعات صوت يوميًّا)", flush=True)
                                    texts.append(groq_whisper(p)); eng = "groq-whisper"; continue
                                except Exception as ge:
                                    print("  Groq Whisper:", str(ge)[:150], flush=True)
                            if not allow_whisper: raise Defer("تعذّر Gemini وGroq معًا" if GROQ_KEY else "تعذّر Gemini")
                            print("  ← المحرك المحلي (faster-whisper + FastConformer)", flush=True); texts.append(whisper(p)); eng = "whisper"; ALTS += [dict(a, p=len(texts) - 1) for a in LAST_ALT]
                    W["parts"][str(n)] = {"u": url, "d": round(dur), "t": "\n\n".join(texts), "e": eng}
                    if eng == "whisper" and ALTS: W["parts"][str(n)]["alt"] = ALTS[:200]; W["parts"][str(n)]["e"] = "whisper+fastconformer"
                    js(work, W)
                    print("  الجزء %d: %d دقيقة (%s)" % (n + 1, dur // 60, eng), flush=True)
                except TimeoutError:
                    break
                except Defer as e:
                    print("  تعذّر Gemini اليوم؛ يُستكمل في التشغيل القادم:", e, flush=True); W.setdefault("err", {})[str(n)] = str(e)[:300]; js(work, W); break
                except Exception as e:
                    print("  تعذّر الجزء", n + 1, e, flush=True); W.setdefault("err", {})[str(n)] = str(e)[:300]; js(work, W)
            # جولة التصحيح النصية لكل جزء لم يُصحَّح بعد
            for n, P in sorted(W["parts"].items()):
                if P.get("fix") or time.time() > DEADLINE: continue
                r = correct(P["t"], ctx)
                if r is None: print("  التصحيح: تعذّر Gemini؛ يُستكمل لاحقًا", flush=True); break
                P["raw"] = P["t"]; P["t"] = r; P["fix"] = 1; js(work, W); print("  صُحّح الجزء", int(n) + 1, flush=True)
        srcs = it.get("src") or []
        steps = 2 * max(1, len(srcs)); got = sum(1 for n in range(len(srcs)) if str(n) in W["parts"]) + sum(1 for P in W["parts"].values() if P.get("fix"))
        prog = got / steps
        if not all(str(n) in W["parts"] for n in range(len(srcs))) or (not PUBLISH_RAW and not all(W["parts"][str(n)].get("fix") for n in range(len(srcs))) and (time.time() - W["since"]) < WAIT_DAYS * 86400):
            print("  تقدم الدرس %d%%" % round(prog * 100), flush=True)
            if prog < 0.5: break  # لا يُبدأ درس آخر قبل أن يبلغ هذا ٥٠٪
            open_n += 1; continue  # يُستكمل في الجولة القادمة
        multi = len(srcs) > 1
        pages = paginate([(("المجلس %d" % (n + 1)) if multi else "", W["parts"][str(n)]["t"]) for n in range(len(srcs))])
        toc = []; acc = 0
        if multi:
            for i, p in enumerate(pages):
                m = re.match(r"# (المجلس \d+)", p)
                if m: toc.append({"t": m.group(1), "p": i + 1, "l": 1})
        # الآيات بلفظ المصحف (أداة فحص الآيات نفسها)
        try:
            import importlib.util
            spq = importlib.util.spec_from_file_location("qc", os.path.join(ROOT, "tools", "quran-check.py")); qc = importlib.util.module_from_spec(spq); spq.loader.exec_module(qc)
            QQ = qc.load_quran(); IXQ = qc.Index(QQ, qc.load_tash(QQ)); fx = []
            pages = [qc.fix_page(pg, IXQ, i, fx) for i, pg in enumerate(pages)]
            if fx: print("  ضُبطت %d آية بلفظ المصحف" % len(fx), flush=True)
        except Exception as e: print("  فحص الآيات:", str(e)[:120], flush=True)
        js(os.path.join(D, "books", bid + ".json"), {"id": bid, "pages": pages, "toc": toc})
        meta = {"id": bid, "title": it.get("t") or bid, "authorId": it.get("a") or "", "topicId": it.get("tp") or "", "col": "dawah", "type": "book", "n": len(pages),
                "added": str(datetime.date.today()), "size": sum(len(p) for p in pages), "tags": ["tafrigh"], "source": "تفريغ آلي لدروس صوتية: " + (" ، ".join((it.get("fn") or [])[:3]) or " ، ".join(x for x in srcs[:3] if x.startswith("http"))) + (" …" if len(srcs) > 3 else ""),
                "unrev": len(pages), **({} if PUBLISH_RAW else {"hidden": True}), "tfauto": 1, "trsrc": srcs, "treng": sorted({W["parts"][str(n)].get("e", "gemini") for n in range(len(srcs))})}
        # الكتاب المشروح وسلسلة الشرح (تُكمَّل بدروس لاحقة): it.ser سلسلة قائمة، it.ctx الكتاب المشروح
        import series as SR
        if it.get("trt"): meta["trt"] = it["trt"][:200]  # عنوان الدرس الموضوعي من منشوره (fq-feed.py) لإسناده إلى باب الطبعة في fq-assign.py
        if it.get("ser") and not SR.cont(cat, it["ser"], meta, vol=it.get("vol"), unit="الدرس") and it.get("sert"):  # أول درس من سلسلة مستجلبة (silsila.py)
            meta.update({"set": it["ser"], "setTitle": it["sert"], "vol": it.get("vol") or 1, "title": "%s — الدرس %d" % (it["sert"], it.get("vol") or 1)})
        if it.get("ctx") and not meta.get("sharh") and not meta.get("matn"):
            mid, mname = SR.matn_of(cat, it["ctx"])
            if mid: meta["sharh"] = mid
            elif mname: meta["matn"] = mname
        web = [x for x in srcs if x.startswith("http")]
        if web: meta["audio"] = web[0]
        cat["books"] = [b for b in cat["books"] if b["id"] != bid] + [meta]; cat["version"] = int(time.time() * 1000)
        js(os.path.join(D, "catalog.json"), cat)
        # إدخال موحد للشروح (شاشة «درس أو شرح لكتاب قائم»): ربط الكتاب الجديد بمشروع الشرح وإدراجه في طابور المعالجة، دون نشر
        sh = it.get("shp")
        if isinstance(sh, dict) and re.fullmatch(r"[\w-]{1,40}", str(sh.get("pid") or "")):
            try:
                pf = os.path.join(D, "shp", sh["pid"] + ".json")
                if os.path.exists(pf):
                    PJ = json.load(open(pf, encoding="utf-8")); ws = PJ.setdefault("works", [])
                    if not any(v.get("b") == bid for w in ws for v in (w.get("vols") or [])):
                        tgt = None
                        if sh.get("w"): tgt = next((w for w in ws if w.get("w") == sh["w"]), None)
                        elif isinstance(sh.get("i"), int) and 0 <= sh["i"] < len(ws): tgt = ws[sh["i"]]
                        if tgt is not None: tgt.setdefault("vols", []).append({"b": bid, "m": None})
                        elif sh.get("kind") in ("sharh", "hashiya", "taliq", "tafrigh"):
                            cols = ["#1f6f8b", "#a3462f", "#6b4fa3", "#3c7a3b", "#b88a2e", "#2f5e9e"]
                            ws.append({"w": "w" + format(int(time.time() * 1000), "x"), "kind": sh["kind"], "t": (sh.get("wt") or it.get("t") or "")[:160], "a": it.get("a") or "", "col": cols[len(ws) % 6], "vols": [{"b": bid, "m": None}]})
                        js(pf, PJ)
                        sq = jl(os.path.join(D, "shp", "_queue.json"), {"items": []})
                        if sh["pid"] not in sq["items"]: sq["items"].append(sh["pid"]); js(os.path.join(D, "shp", "_queue.json"), sq)
                        print("  ربط بمشروع الشرح:", sh["pid"], flush=True)
            except Exception as e: print("  تعذر ربط المشروع:", str(e)[:120], flush=True)
        tq = jl(os.path.join(D, "tfedit", "_queue.json"), {"items": []})
        if not any((x.get("id") if isinstance(x, dict) else x) == bid for x in tq["items"]): tq["items"].append({"id": bid}); js(os.path.join(D, "tfedit", "_queue.json"), tq)
        done.append(bid); q["items"] = [x for x in q["items"] if x["id"] != bid]; js(Q, q)
        for x in [y for u in srcs for y in part_files(u)] + [work]:  # أجزاء الملفات المرفوعة لم تعد لازمة بعد اكتمال الكتاب
            try: os.remove(x)
            except Exception: pass
        print("  ✓ كتاب «%s»: %d صفحة (%s)، وأُضيف إلى طابور النسخة المحررة" % (meta["title"], len(pages), "منشور بشارة آلي يراجع" if PUBLISH_RAW else "مخفي حتى المراجعة"), flush=True)
    open(os.path.join(ROOT, ".tr-report.txt"), "w", encoding="utf-8").write(("🎙️ <b>تفريغ الصوتيات</b>: " + "، ".join(done)) if done else "")

if __name__ == "__main__":
    main()
