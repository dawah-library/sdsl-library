#!/usr/bin/env python3
"""تسجيل متون الأحاديث المشروحة بصوت جوجل «الرصين» (اعتماد المدير وإذنه ٣٠ ديسمبر ٢٠٢٦، ق-٧٥) — docs/hadith-voice.md
حصة الصوت وحدها: ١٠ تسجيلات في اليوم لكل مشروع ولكل نموذج، ولا تمس حصة تدقيق الكتب. ويُسجَّل الحديث مرة واحدة.
الفحص: يُفرَّغ التسجيل ويُقابل بالمتن، ولا يُنشر ما خالف لفظه. والحديث الذي فيه آية لا يُسجَّل (الآية لا تُتلى بصوت آلي).
  python3 tools/hadith-audio.py [--plan]     والمتغيرات HA_MAX (٦٠) وHA_MINUTES (١٥٠). المفتاح: hadith_audio في data/switches.json."""
import base64, glob, hashlib, json, os, re, subprocess, sys, time, urllib.error, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); D = os.path.join(ROOT, "data"); K = os.path.join(D, "hadith", "k")
MAN = os.path.join(D, "hadith", "audio.json"); TAG = "audio-hadith"; REPO = os.environ.get("GITHUB_REPOSITORY", "dawah-library/sdsl-library")
VOICE, MODEL, REV, CER, TRIES = "Orus", "gemini-3.1-flash-tts-preview", 1, 0.06, 3
STYLE = "Read the following prophetic hadith aloud in eloquent classical Arabic, slowly, warmly and reverently, like a master audiobook narrator, with calm pauses and exact vowel endings:"
HAR = re.compile("[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]")
# من جدول يونيكود الرسمي (unicodedata.name)
BADH = re.compile("[\u064b-\u0650\u0652][\u064b-\u0650\u0652]")  # حركتان على حرف: نص يُصلح قبل تسجيله
SYM = {"\ufdff": "عَزَّ وَجَلَّ", "ﷺ": "صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ", "ﷻ": "جَلَّ جَلَالُهُ", "\ufd40": "رَحِمَهُ اللَّهُ", "\ufd41": "رَضِيَ اللَّهُ عَنْهُ", "\ufd42": "رَضِيَ اللَّهُ عَنْهَا", "\ufd43": "رَضِيَ اللَّهُ عَنْهُمْ", "\ufd44": "رَضِيَ اللَّهُ عَنْهُمَا", "\ufd45": "رَضِيَ اللَّهُ عَنْهُنَّ", "\ufd47": "عَلَيْهِ السَّلَامُ", "\ufd48": "عَلَيْهِمُ السَّلَامُ", "\ufd49": "عَلَيْهِمَا السَّلَامُ", "\ufd4d": "عَلَيْهَا السَّلَامُ", "\ufd4f": "رَحِمَهُمُ اللَّهُ"}


def jl(p, d=None):
    try: return json.load(open(p, encoding="utf-8"))
    except Exception: return d


def nz(t): return re.sub(r"\s+", " ", re.sub("[^\u0621-\u064a ]", " ", re.sub("[أإآٱ]", "ا", HAR.sub("", t)).replace("ى", "ي").replace("ة", "ه").replace("ؤ", "و").replace("ئ", "ي").replace("ء", ""))).strip()


def hom(t): return re.sub(r"[اي]\b", "ا", t)  # «حمى» و«حما» لفظ واحد


def quran():
    """خمس كلمات متوالية من المصحف في المتن = آية، ولو بلا أقواسها."""
    S = set()
    def walk(o):
        if isinstance(o, str):
            w = nz(o).split(); S.update(" ".join(w[i:i + 5]) for i in range(len(w) - 4))
        elif isinstance(o, dict): [walk(v) for v in o.values()]
        elif isinstance(o, list): [walk(v) for v in o]
    walk(jl(os.path.join(D, "quran", "quran.json"), {})); return S


def text(b, n, C={}):
    """كما يُعرض: الراوي ثم المتن، والرموز بعباراتها."""
    if b not in C:
        C[b] = ({}, {})
        for i, p in ((0, "m"), (1, "l")): [C[b][i].update(jl(f, {})) for f in glob.glob(os.path.join(K, b, p + "[0-9]*.json"))]
    m, l = str(C[b][0].get(n) or ""), str(C[b][1].get(n) or "")
    if not m: return ""
    t = (re.sub(r"[\s،:]+$", "", l) + ": " if l else "") + m
    for a, v in SYM.items(): t = t.replace(a, " " + v + " ")
    t = re.sub(r"\[[^\]]*\]|⦗[^⦘]*⦘|[0-9٠-٩]+", " ", t); t = re.sub("[«»\"“”()]", " ", t); return re.sub(r"\s+([،.؛:؟!])", r"\1", re.sub(r"\s+", " ", t)).strip()


GL = re.compile(r"(?<=[.\])»])\s*\([^()]{1,70}\)\s+(?!(?:[فو]?َ?قَ?ا?ل|قِيلَ|قُلْتُ|ثُمَّ))[\u0621-\u064a]|\[|انظر|أخرجه|رقم:")  # بقايا حواشي المحقق
def MT(b, C={}):
    if b not in C: C[b] = {}; [C[b].update(jl(f, {})) for f in glob.glob(os.path.join(K, b, "m[0-9]*.json"))]
    return C[b]


def plan(M):
    Q = quran(); T, skip = [], {}
    for f in glob.glob(os.path.join(D, "sharh", "c", "*.json")):
        for i, c in (jl(f, {}) or {}).items():
            b, n = i.split(":", 1); t = text(b, n)
            if c.get("hold") or not t: skip[i] = "محجوب" if c.get("hold") else "بلا متن"; continue
            w = nz(t).split()
            if re.search("[﴿{]", t) or any(" ".join(w[k:k + 5]) in Q for k in range(len(w) - 4)): skip[i] = "فيه آية"; continue
            if re.search("[^\\s\u0600-\u06ff،؛؟.:!\\-–…]", t): skip[i] = "فيه رمز غير معروف"; print("رمز غير معروف", i, set(re.findall("[^\\s\u0600-\u06ff،؛؟.:!\\-–…]", t))); continue
            m = str(MT(b).get(n) or "")
            if GL.search(m) or len(re.findall("[\u064b-\u0652]", t)) < .3 * len(HAR.sub("", t)): skip[i] = "شرح ملتصق أو تشكيل ناقص"; print("يراجع", i, m[-90:]); continue
            if BADH.search(t): skip[i] = "حركات متراكبة"; print("حركات متراكبة", i, t[:80]); continue
            if len(HAR.sub("", t)) > 2500: skip[i] = "طويل جدًّا"; continue
            h = hashlib.sha1(("%s|%s|%d|%s" % (VOICE, MODEL, REV, t)).encode()).hexdigest()[:10]; o = (M.get("items") or {}).get(i)
            bad = (M.get("bad") or {}).get(i) or [0, ""]
            if o and o[1] == h or bad[1] == h and bad[0] >= TRIES: continue
            T.append((b, float(re.sub(r"[^\d.]", "", n) or 0), i, t, h))
    return sorted(T), skip


class Keys:
    """مفتاح واحد لكل مشروع، لأن الحد للمشروع لا للمفتاح."""
    def __init__(s):
        P = (jl(os.path.join(D, "gemini-projects.json"), {}) or {}).get("keys") or {}; s.k, seen = [], set()
        for i in range(1, 61):
            v = os.environ.get("GEMINI_API_KEY" + ("" if i == 1 else "_%d" % i), "").strip(); p = P.get(str(i), "k%d" % i)
            if v and p not in seen: seen.add(p); s.k.append([p, v, 0])

    def ask(s, t):
        body = json.dumps({"contents": [{"parts": [{"text": STYLE + "\n\n" + t}]}], "generationConfig": {"responseModalities": ["AUDIO"], "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": VOICE}}}}}).encode(); f = 0
        while s.k and f < 6:
            k = min(s.k, key=lambda x: x[2]); time.sleep(max(0, k[2] + 22 - time.time())); k[2] = time.time()  # ثلاثة في الدقيقة لكل مشروع
            try:
                j = json.load(urllib.request.urlopen(urllib.request.Request("https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent" % MODEL, data=body, headers={"content-type": "application/json", "x-goog-api-key": k[1]}), timeout=300))
                return base64.b64decode(j["candidates"][0]["content"]["parts"][0]["inlineData"]["data"])
            except urllib.error.HTTPError as e:
                b = e.read().decode("utf-8", "ignore"); print("  رفض", k[0], e.code, sorted(set(re.findall(r'"quotaId": "([^"]+)"', b))), flush=True)
                if e.code in (400, 401, 403, 404) or "PerDay" in b: s.k.remove(k)
                else: k[2] = time.time() + 40
            except Exception as e: print("  تعذر", k[0], type(e).__name__, flush=True)
            f += 1
        return None


def main():
    M = jl(MAN) or {"voice": "gemini:" + VOICE, "items": {}, "bad": {}}; T, skip = plan(M)
    print("ينتظر التسجيل:", len(T), "المسجَّل:", len(M["items"]), "المتروك:", {v: sum(x == v for x in skip.values()) for v in set(skip.values())}, flush=True)
    if "--plan" in sys.argv: [print(x[2], len(x[3]), x[3][:140]) for x in T[:6]]; print("فيه آية:", [k for k, v in skip.items() if v == "فيه آية"][:60]); return
    sw = (jl(os.path.join(D, "switches.json"), {}) or {}).get("s") or {}
    if sw.get("hadith_audio") is False or sw.get("gemini") is False or (jl(os.path.join(D, "gemini-budget.json"), {}) or {}).get("ban"): return print("موقوف بمفتاحه")
    if not T: return
    import numpy as np; from faster_whisper import WhisperModel; from rapidfuzz.distance import Levenshtein as L
    gh = lambda *a: subprocess.run(["gh", *a, "-R", REPO], capture_output=True, text=True)
    if gh("release", "view", TAG).returncode: gh("release", "create", TAG, "--title", "صوتيات متون الأحاديث", "--notes", "متون الأحاديث المشروحة بصوت آلي اعتمدته الإدارة، تُعرض في صفحة شرح السنة.")
    w = WhisperModel("large-v3-turbo", device="cpu", compute_type="int8"); ks = Keys(); print("المشاريع:", len(ks.k), flush=True)
    t0, ok = time.time(), 0; os.makedirs("/tmp/ha", exist_ok=True)
    for b, _, i, t, h in T[:int(os.environ.get("HA_MAX") or 60)]:
        if time.time() - t0 > 60 * float(os.environ.get("HA_MINUTES") or 150) or not ks.k: break
        pcm = ks.ask(t)
        if not pcm: continue
        x = np.frombuffer(pcm[:len(pcm) // 2 * 2], np.int16).astype(np.float32) / 32768; n16 = int(len(x) * 2 / 3)
        heard = nz(" ".join(s.text for s in w.transcribe(np.interp(np.linspace(0, len(x) - 1, n16), np.arange(len(x)), x).astype(np.float32), language="ar", beam_size=3)[0])); g = nz(t); e = L.distance(hom(heard), hom(g)) / max(len(g), 1)
        f = "/tmp/ha/%s.mp3" % i.replace(":", "-"); af = "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.15,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.4,areverse,loudnorm=I=-18:TP=-1.5:LRA=9"
        if e <= CER and subprocess.run(["ffmpeg", "-y", "-v", "error", "-f", "s16le", "-ar", "24000", "-ac", "1", "-i", "-", "-af", af, "-ar", "24000", "-b:a", "64k", f], input=pcm).returncode == 0 and gh("release", "upload", TAG, f, "--clobber").returncode == 0:
            d = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f], capture_output=True, text=True).stdout or 0)
            M["items"][i] = [round(d, 1), h]; M["bad"].pop(i, None); ok += 1
        else:
            o = M["bad"].get(i) or [0, ""]; M["bad"][i] = [(o[0] if o[1] == h else 0) + 1, h, round(e, 3), heard[:300]]
        print(i, "سُجل" if i in M["items"] and M["items"][i][1] == h else "رُد", "فرق اللفظ", round(e, 3), "" if e <= CER else heard[:160], flush=True)
        M["at"] = time.strftime("%Y-%m-%dT%H:%MZ", time.gmtime()); json.dump(M, open(MAN, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("سُجل في الجولة:", ok, "المجموع:", len(M["items"]), "ينتظر سماعًا أو إعادة:", len(M["bad"]))


if __name__ == "__main__": main()
