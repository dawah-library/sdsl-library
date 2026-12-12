#!/usr/bin/env python3
"""فحص مفاتيح Gemini (GEMINI_API_KEY … _20): يجرّب كل مفتاح بطلب صغير ويكتب حالته في data/keys-status.json
بالاسم فقط (لا يُكتب المفتاح ولا جزء منه)، فيرى المدير في الإدارة أي المفاتيح تعمل وأيها نفدت حصته أو تعطّل."""
import json, os, urllib.request, urllib.error, datetime
import gkeys  # لا طلب Gemini إلا عبر بوابة الميزانية (82704017 بند 3)
import sys as _s, os as _o; _s.path.insert(0, _o.path.dirname(_o.path.abspath(__file__)))
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
names = ["GEMINI_API_KEY"] + ["GEMINI_API_KEY_%d" % i for i in range(2, 21)]
out, seen, models = [], {}, []


def project_of(k):
    """مشروع Google للمفتاح آليًّا (١٢ ديسمبر ٢٠٢٦): الحصة لكل مشروع لا لكل مفتاح، فيلزم gkeys أن يعرف أي المفاتيح تتقاسم حصة.
    يُسأل بالمفتاح طلبُ قراءة مجاني من خدمة أخرى (الترجمة ثم النطق)، فيرد Google برفض يذكر رقم المشروع المستهلك
    (consumer: projects/N أو «used in project N»). لا يُكتب الرقم ولا المفتاح: يُكتب وسم ثابت مشتق (p + ٦ من sha1 الرقم)."""
    import hashlib, re
    dbg = os.environ.get("KC_PDEBUG") == "1" and not _PDBG
    for u in PROBES:
        code = 200
        try:
            b = urllib.request.urlopen(urllib.request.Request(u, headers={"x-goog-api-key": k}), timeout=30).read().decode("utf-8", "ignore")
        except urllib.error.HTTPError as e:
            code = e.code
            try: b = e.read().decode("utf-8", "ignore")
            except Exception: b = ""
        except Exception as e:
            if dbg: print("  probe", u.split("/")[2], "ERR", type(e).__name__)
            continue
        if dbg:  # بنية الرد فقط: الأرقام مقنَّعة ولا يُطبع المفتاح
            print("  probe", u.split("/")[2], code, re.sub(r"\d", "N", re.sub(r"\s+", " ", b))[:400])
        m = re.search(r"projects/(\d{5,})", b) or re.search(r"project[ _-]?(?:number|id)?[\"': #]*(\d{5,})", b, re.I)
        if m:
            if dbg: _PDBG.append(1)
            return "p" + hashlib.sha1(m.group(1).encode()).hexdigest()[:6]
    if dbg: _PDBG.append(1)
    return ""


_PDBG = []
PROBES = ("https://translation.googleapis.com/language/translate/v2/languages",
          "https://texttospeech.googleapis.com/v1/voices?languageCode=ar",
          "https://generativelanguage.googleapis.com/v1beta/corpora",
          "https://generativelanguage.googleapis.com/v1beta/tunedModels",
          "https://youtube.googleapis.com/youtube/v3/videos?part=id&id=x",
          "https://vision.googleapis.com/v1/images:annotate")
for n in names:
    k = os.environ.get(n, "").strip()
    if not k: continue
    st = "ok"
    if k in seen: st = "dup:" + seen[k]
    else:
        seen[k] = n
        body = json.dumps({"contents": [{"parts": [{"text": "قل: نعم"}]}], "generationConfig": {"maxOutputTokens": 5}}).encode()
        if not models and os.environ.get("KC_FULL") == "1":  # قائمة النماذج المتاحة (للتحقق من أسماء نماذج الصوت والتشكيل)
            try:
                j = json.load(urllib.request.urlopen(urllib.request.Request("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", headers={"x-goog-api-key": k}), timeout=40))
                models.extend(m["name"].split("/")[-1] for m in j.get("models", []))
            except Exception as e: print("models:", e)
        req = urllib.request.Request("https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-lite-latest:generateContent", data=body, headers={"content-type": "application/json", "x-goog-api-key": k})
        try: urllib.request.urlopen(req, timeout=40).read()
        except urllib.error.HTTPError as e:
            _b = e.read()[:300].decode("utf-8", "ignore")
            # حظر بوابة الميزانية المحلية يأتي 403 كمنع API لكن المفتاح لم يُختبر — يظهر منفصلًا ولا يُحتسب مفتاحًا معطلًا
            st = "budget_blocked" if "gemini budget" in _b else {429: "quota", 400: "invalid", 401: "invalid", 403: "denied"}.get(e.code, "http%d" % e.code)
        except Exception as e: st = "error"
    pj = project_of(k)
    out.append({"name": n, "status": st, "type": "AQ" if k.startswith("AQ.") else "AIza" if k.startswith("AIza") else "other", "project": pj})
    print(n, st)
# تجربة نماذج الصوت بأول مفتاح يعمل
tts = {}
k0 = next((os.environ[x["name"]] for x in out if x["status"] == "ok"), None)
for m in ([] if os.environ.get("KC_FULL") != "1" else ["gemini-3.8-flash-tts", "gemini-3.1-flash-tts-preview", "gemini-2.5-flash-preview-tts"]):
    if not k0: break
    b = json.dumps({"contents": [{"parts": [{"text": "اقرأ بالعربية الفصحى: بِسْمِ اللَّهِ، الْحَمْدُ لِلَّهِ."}]}], "generationConfig": {"responseModalities": ["AUDIO"], "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": "Charon"}}}}}).encode()
    try:
        j = json.load(urllib.request.urlopen(urllib.request.Request("https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent" % m, data=b, headers={"content-type": "application/json", "x-goog-api-key": k0}), timeout=120))
        tts[m] = "ok:%d" % len(j["candidates"][0]["content"]["parts"][0]["inlineData"]["data"])
    except urllib.error.HTTPError as e: tts[m] = "http%d %s" % (e.code, e.read()[:150].decode("utf-8", "ignore"))
    except Exception as e: tts[m] = "err " + str(e)[:100]
    print(m, tts[m])
# ElevenLabs: فحص بلا استهلاك أحرف (GET /v1/voices). لا يُطبع المفتاح ولا يُحفظ.
eleven = {"status": "nokey", "voices": 0}
ek = (os.environ.get("ELEVENLABS_API_KEY_2") or os.environ.get("ELEVENLABS_API_KEY") or "").strip()
if ek:
    try:
        ej = json.load(urllib.request.urlopen(urllib.request.Request("https://api.elevenlabs.io/v1/voices", headers={"xi-api-key": ek}), timeout=40))
        eleven = {"status": "ok", "voices": len(ej.get("voices", []))}
    except urllib.error.HTTPError as e:
        body = e.read()[:300].decode("utf-8", "ignore")
        eleven = {"status": "no_voices_read" if "voices_read" in body else "http%d" % e.code, "voices": 0}
    except Exception as e: eleven = {"status": "err", "voices": 0}
print("elevenlabs", eleven)
# استهلاك الحصة اليوم من سجلات data/usage (بلا طلبات إضافية): «يعمل» في الفحص يعني أن المفتاح صالح ويجيب بالنموذج الخفيف،
# لا أن حصة نماذج flash الكبيرة باقية؛ فيُعرض هنا ما قُبل وما رُفض (429) لكل نموذج ولكل مهمة، فيظهر سبب بطء الخدمات.
def _quota_today():
    import glob, collections
    day = datetime.datetime.utcnow().strftime("%Y%m%d"); bym = collections.defaultdict(lambda: [0, 0]); byw = collections.defaultdict(lambda: [0, 0])
    for f in glob.glob(os.path.join(R, "data", "usage", day + "*.json")):
        try: d = json.load(open(f, encoding="utf-8"))
        except Exception: continue
        for k, v in (d.get("by_model_status") or {}).items():
            m, _, s = k.rpartition("|"); i = 0 if s == "200" else 1 if s == "429" else None
            if i is None: continue
            bym[m][i] += v; byw[d.get("workflow", "?")][i] += v
    ok = sum(v[0] for v in bym.values()); rej = sum(v[1] for v in bym.values())
    top = lambda D: [{"n": k, "ok": v[0], "rej": v[1]} for k, v in sorted(D.items(), key=lambda x: -(x[1][0] + x[1][1]))[:12]]
    return {"day": day, "ok": ok, "rej": rej, "rej_pct": round(100 * rej / (ok + rej)) if ok + rej else 0, "models": top(bym), "jobs": top(byw)}
quota = _quota_today(); print("الحصة اليوم:", quota["ok"], "مقبول،", quota["rej"], "مرفوض (429)")
res = {"eleven": eleven, "quota": quota, "tts": tts, "models": [m for m in models if "gemini" in m], "at": datetime.datetime.utcnow().strftime("%Y-%m-%dT%H:%MZ"), "keys": out, "working": sum(1 for x in out if x["status"] in ("ok", "quota")), "untested_budget": sum(1 for x in out if x["status"] == "budget_blocked")}
res["projects"] = len({x["project"] for x in out if x.get("project")})
json.dump(res, open(os.path.join(R, "data", "keys-status.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
# خريطة المفتاح ← مشروعه لـ gkeys (توزيع متوازن على المشروعات ونفاد مشترك داخل المشروع). المجهول لا يُكتب فيُعامل مفتاحًا منفردًا.
_pm = {x["name"]: x["project"] for x in out if x.get("project")}
if _pm:
    _idx = {n: str(i + 1) for i, n in enumerate(names)}
    json.dump({"at": res["at"], "keys": {_idx[n]: v for n, v in _pm.items()}, "n_projects": res["projects"]},
              open(os.path.join(R, "data", "gemini-projects.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("المشروعات المكتشفة:", res["projects"], "—", ", ".join("%s:%s" % (n.replace("GEMINI_API_KEY", "K") or "K", v) for n, v in _pm.items()))
print("العاملة:", res["working"], "من", len(out), "— لم تُختبر بسبب سقف الحصة:", res["untested_budget"])
