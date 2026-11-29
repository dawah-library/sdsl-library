import os, json, base64, urllib.request, urllib.error, subprocess
k = os.environ.get("GEMINI_API_KEY", "")
T = {"tala": "مَرْحَبًا بِكَ في قِسْمِ الطَّلَائِعِ. نَحْوَ جِيلٍ سَلَفِيٍّ رَبَّانِيٍّ مُتَمَيِّزٍ.",
     "home": "مَرْحَبًا بِكَ في مَكْتَبَةِ الدَّعْوَةِ السَّلَفِيَّةِ الرَّقْمِيَّةِ. أَوَّلُ مَكْتَبَةٍ رَقْمِيَّةٍ لِلدَّعْوَةِ السَّلَفِيَّةِ بِمِصْرَ. نَحْوَ بِنَاءٍ عِلْمِيٍّ مَنْهَجِيٍّ، عَلَى ضَوْءِ مَنْهَجِ السَّلَفِ الصَّالِحِ."}
STYLE = "Read the following Arabic text aloud in a warm, enthusiastic, slow and welcoming voice, with clear pauses. Do not read this instruction: "
MODELS = ["gemini-2.5-flash-preview-tts"]
log = []
for name, voice in [("tala", "Charon"), ("home", "Charon"), ("tala", "Kore"), ("home", "Kore")]:
    body = json.dumps({"contents": [{"parts": [{"text": STYLE + T[name]}]}], "generationConfig": {"responseModalities": ["AUDIO"], "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": voice}}}}}).encode()
    for m in MODELS:
        try:
            req = urllib.request.Request(f"https://generativelanguage.googleapis.com/v1beta/models/{m}:generateContent", data=body, headers={"content-type": "application/json", "x-goog-api-key": k})
            j = json.load(urllib.request.urlopen(req, timeout=120))
            pcm = base64.b64decode(j["candidates"][0]["content"]["parts"][0]["inlineData"]["data"])
            open("/tmp/x.pcm", "wb").write(pcm)
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "s16le", "-ar", "24000", "-ac", "1", "-i", "/tmp/x.pcm", "-b:a", "64k", f"gem-out/{name}-{voice}.mp3"], check=True)
            log.append(f"ok {name} {voice} {m}"); break
        except urllib.error.HTTPError as e:
            log.append(f"err {name} {voice} {m} {e.code}")
        except Exception as e:
            log.append(f"err {name} {voice} {m} {type(e).__name__}")
open("gem-out/log.txt", "w").write("\n".join(log))
