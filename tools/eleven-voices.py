"""فحص مفتاح ElevenLabs بلا استهلاك أحرف (GET /v1/voices) وحفظ قائمة الأصوات المتاحة في data/audio/_eleven-voices.json (بلا المفتاح)."""
import os, re, json, urllib.request, urllib.error, datetime
key = os.environ.get("ELEVENLABS_API_KEY", "").strip()
if not key: print("لا مفتاح في البيئة"); raise SystemExit(1)
try:
    with urllib.request.urlopen(urllib.request.Request("https://api.elevenlabs.io/v1/voices", headers={"xi-api-key": key}), timeout=60) as r:
        j = json.loads(r.read()); print("HTTP", r.status)
except urllib.error.HTTPError as e:
    print("HTTP", e.code, e.read().decode("utf-8", "replace")[:300]); raise SystemExit(1)
V = [{"id": v["voice_id"], "name": v.get("name"), "category": v.get("category"), "labels": v.get("labels") or {}, "desc": (v.get("description") or "")[:200], "preview": v.get("preview_url")} for v in j.get("voices", [])]
print("عدد الأصوات", len(V))
for v in V: print(v["id"], v["name"], v["category"], json.dumps(v["labels"], ensure_ascii=False))
os.makedirs("data/audio", exist_ok=True)
json.dump({"upd": str(datetime.date.today()), "voices": V}, open("data/audio/_eleven-voices.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)

# عينات اختيارية قصيرة (بطلب صريح): إن وُجد data/audio/_eleven-sample.req ({"items":[{"name","voice_id","text"}]}) تُولَّد لكل عنصر عينة (≤320 حرفًا، eleven_multilingual_v2)
# وتُحفظ في data/usage/eleven-sample-<name>.mp3، وعدّاد الشهر في data/usage/eleven-month.json (وأساسه data/audio/_eleven-usage.json)؛ يُمنع تجاوز 9000 حرف في الشهر.
rq = "data/audio/_eleven-sample.req"
if os.path.exists(rq):
    q = json.load(open(rq, encoding="utf-8")); mon = datetime.date.today().strftime("%Y-%m")
    mp = "data/usage/eleven-month.json"; base = "data/audio/_eleven-usage.json"
    us = json.load(open(mp, encoding="utf-8")) if os.path.exists(mp) else (json.load(open(base, encoding="utf-8")) if os.path.exists(base) else {})
    os.makedirs("data/usage", exist_ok=True)
    for it in q.get("items", []):
        txt = str(it.get("text", ""))[:320]; nm = re.sub(r"[^A-Za-z0-9_-]", "", str(it.get("name", "x")))[:30] or "x"
        used = int(us.get(mon, {}).get("chars", 0))
        if used + len(txt) > 9000: print("تجاوز السقف الشهري: لا عينة", nm, used, len(txt)); continue
        body = {"text": txt, "model_id": "eleven_multilingual_v2", "voice_settings": {"stability": 0.55, "similarity_boost": 0.8, "style": 0.1, "use_speaker_boost": True, "speed": 0.95}}
        try:
            with urllib.request.urlopen(urllib.request.Request("https://api.elevenlabs.io/v1/text-to-speech/%s?output_format=mp3_44100_128" % it["voice_id"], data=json.dumps(body).encode(), headers={"content-type": "application/json", "xi-api-key": key}), timeout=120) as r:
                open("data/usage/eleven-sample-%s.mp3" % nm, "wb").write(r.read())
            e = us.setdefault(mon, {"chars": 0, "req": 0, "books": {}}); e["chars"] += len(txt); e["req"] += 1; json.dump(us, open(mp, "w", encoding="utf-8"), ensure_ascii=False)
            print("عينة محفوظة", nm, len(txt), "حرفًا")
        except urllib.error.HTTPError as ex:
            print("فشلت العينة", nm, ex.code, ex.read().decode("utf-8", "replace")[:200])
