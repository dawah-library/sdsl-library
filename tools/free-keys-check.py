#!/usr/bin/env python3
"""فحص المحركات المجانية الإضافية (ق-٣٢، ١٩ ديسمبر ٢٠٢٦): NVIDIA وCohere وOpenRouter وفنار.

لكل مزوّد مفتاحه موجود: طلب قصير بالعربية عبر tools/aigw.py نفسه (المسار الذي يستعمله الموقع فعلًا)،
وحصر النماذج المتاحة بالمفتاح (لاختيار الأنسب لاحقًا: نماذج الصور والبرمجة والكلام والتضمين).
النتيجة في data/qa/free-keys.json: الحالة ورمز HTTP والزمن وأول الجواب وقائمة النماذج — لا يُكتب المفتاح ولا جزء منه.
الاستعمال: python3 tools/free-keys-check.py
"""
import json, os, sys, time, urllib.request, urllib.error

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import aigw  # noqa: E402

OUT = os.path.join(ROOT, "data", "qa", "free-keys.json")
Q_SYS = "أجب بالعربية الفصحى في سطر واحد."
Q_USER = "ما معنى «الإحسان» في حديث جبريل عليه السلام؟"
PROV = {  # المزوّد ← (السر، رابط قائمة النماذج)
    "nv": ("NVIDIA_API_KEY", "https://integrate.api.nvidia.com/v1/models"),
    "co": ("COHERE_API_KEY", "https://api.cohere.com/v1/models?page_size=1000"),
    "or": ("OPENROUTER_API_KEY", "https://openrouter.ai/api/v1/models"),
    "fanar": ("FANAR_API_KEY", "https://api.fanar.qa/v1/models"),
}


def models(url, key):
    try:
        r = urllib.request.Request(url, headers={"Authorization": "Bearer " + key, "User-Agent": "curl/8"})
        j = json.load(urllib.request.urlopen(r, timeout=60))
        items = j.get("data") or j.get("models") or []
        out = []
        for m in items:
            mid = m.get("id") or m.get("name") or ""
            if not mid: continue
            e = {"id": mid}
            for k in ("endpoints", "features", "context_length", "supports_vision"):
                if m.get(k): e[k] = m[k]
            if url.startswith("https://openrouter.ai"):
                pr = m.get("pricing") or {}
                if not (str(pr.get("prompt")) in ("0", "0.0") and str(pr.get("completion")) in ("0", "0.0")) and not mid.endswith(":free"): continue
                arch = m.get("architecture") or {}
                if arch.get("input_modalities"): e["in"] = arch["input_modalities"]
            out.append(e)
        return out
    except urllib.error.HTTPError as e:
        return {"http": e.code}
    except Exception as e:
        return {"err": type(e).__name__ + ": " + str(e)[:120]}


def probe(p, m):
    t0 = time.time()
    try:
        out = aigw._chat(p, m, Q_SYS, Q_USER, 200)
        return {"model": m, "ok": bool(out), "ms": int((time.time() - t0) * 1000), "reply": (out or "")[:160]}
    except urllib.error.HTTPError as e:
        try: body = e.read()[:300].decode("utf-8", "ignore")
        except Exception: body = ""
        import re as _re
        body = _re.sub(r'"?user_id"?\s*:\s*"[^"]*"', '"user_id":"-"', body)[:200]  # لا تُحفظ معرّفات الحساب في المستودع
        return {"model": m, "ok": False, "http": e.code, "why": body}
    except KeyError:
        return {"model": m, "ok": False, "why": "nokey"}
    except Exception as e:
        return {"model": m, "ok": False, "why": type(e).__name__ + ": " + str(e)[:120]}


AUDIO = "https://cdn.anasalafy.com/materials/Audio/dr-yasser/feqh-alsonnah/002-alsalah/010.mp3"  # درس مفرَّغ من «شرح فقه السنة»


def audio_probe():
    """تجربة تفريغ Cohere (النماذج cohere-transcribe-*) على ٤٥ ثانية من درس مفرَّغ، ومعها Groq Whisper للمقارنة بالعين.
    التوثيق محجوب عن جلسة الوكيل، فتُجرَّب الصيغة المتوافقة مع OpenAI على المسارين المحتملين ويُحفظ الرد كما هو."""
    import subprocess, tempfile
    out = {}
    with tempfile.TemporaryDirectory() as td:
        f = os.path.join(td, "a.mp3")
        try: subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-ss", "60", "-t", "45", "-i", AUDIO, "-ac", "1", "-b:a", "48k", f], check=True, timeout=180)
        except Exception as e: return {"err": "ffmpeg: " + str(e)[:120]}
        sys.path.insert(0, os.path.join(ROOT, "tools"))
        import importlib.util
        sp = importlib.util.spec_from_file_location("tr", os.path.join(ROOT, "tools", "transcribe.py"))
        tr = importlib.util.module_from_spec(sp); sp.loader.exec_module(tr)
        tries = []
        ck = os.environ.get("COHERE_API_KEY", "").strip()
        if ck:
            for url in ("https://api.cohere.com/v2/audio/transcriptions", "https://api.cohere.ai/compatibility/v1/audio/transcriptions"):
                for m in ("cohere-transcribe-03-2026", "cohere-transcribe-2.0"):
                    body, bnd = tr._multipart([("model", m), ("language", "ar")], "file", f, "audio/mpeg")
                    t0 = time.time()
                    try:
                        r = urllib.request.Request(url, data=body, headers={"content-type": "multipart/form-data; boundary=%s" % bnd, "authorization": "Bearer " + ck, "user-agent": "curl/8"})
                        j = json.load(urllib.request.urlopen(r, timeout=180))
                        tries.append({"url": url, "model": m, "ok": True, "ms": int((time.time() - t0) * 1000), "keys": sorted(j)[:8], "text": str(j.get("text") or j)[:400]})
                    except urllib.error.HTTPError as e:
                        tries.append({"url": url, "model": m, "ok": False, "http": e.code, "why": e.read()[:200].decode("utf-8", "ignore")})
                    except Exception as e:
                        tries.append({"url": url, "model": m, "ok": False, "why": type(e).__name__ + ": " + str(e)[:120]})
        out["cohere"] = tries
        if tr.GROQ_KEY:
            g = os.path.join(td, "a.ogg")
            subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", f, "-c:a", "libopus", "-b:a", "24k", g], check=False, timeout=60)
            try: out["groq"] = tr.groq_whisper(g)[:400]
            except Exception as e: out["groq"] = "تعذر: " + str(e)[:120]
    return out


def main():
    res = {"at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "providers": {}}
    for p, (env, murl) in PROV.items():
        key = os.environ.get(env, "").strip()
        if not key:
            res["providers"][p] = {"key": False}; print(p, "لا مفتاح", flush=True); continue
        ms = [m for (pp, m) in aigw.EXTRA if pp == p]
        tries = [probe(p, m) for m in ms]
        lst = models(murl, key)
        res["providers"][p] = {"key": True, "probe": tries, "n_models": len(lst) if isinstance(lst, list) else None, "models": lst}
        print(p, "مفتاح موجود:", " | ".join("%s %s" % (t["model"], "نجح" if t["ok"] else "فشل %s" % (t.get("http") or t.get("why", ""))) for t in tries),
              "| النماذج المتاحة:", len(lst) if isinstance(lst, list) else lst, flush=True)
    try: res["audio"] = audio_probe()
    except Exception as e: res["audio"] = {"err": type(e).__name__ + ": " + str(e)[:160]}
    print("التفريغ:", json.dumps(res["audio"], ensure_ascii=False)[:1500], flush=True)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    json.dump(res, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
