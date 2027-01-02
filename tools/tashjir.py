#!/usr/bin/env python3
"""تشجير الكتب (خرائط ذهنية): للكتب التي تختارها الإدارة فقط (data/tashjir/_queue.json).

ثلاثة مستويات: تشجير عام للكتاب (أقسامه الكبرى)، ومتوسط للفصول والأبواب، وتفصيلي للموضوعات ونقاطها.
كل عقدة مربوطة بصفحاتها، ولكل نقطة تفصيلية عبارة قصيرة منقولة بلفظها من الكتاب يُتحقق من وجودها في الصفحة (v=1)،
وما لم يُعثر عليه يُعلَّم v=0 للمراجعة. ثم جولة تدقيق علمي ثانية تقارن كل نقطة بنص صفحتها وتصحح أو تحذف.
المخرجات: data/tashjir/<كتاب>.json و data/tashjir/_list.json (ok=1: يُنشر مباشرة، وللإدارة إيقافه).
"""
import os as _o, sys as _s; _s.path.insert(0,_o.path.dirname(_o.path.abspath(__file__))); import manual_guard; manual_guard.guard("tashjir")  # يدوي فقط
import json, os, re, sys, time, urllib.request, urllib.error
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from frontmatter import content_range  # noqa: E402  صفحات العنوان والنشر والفهارس لا تُشجَّر

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "tashjir")
from gkeys import keys as _gkeys, Pool as _Pool  # noqa: E402  خدمات الكتب تبدأ بالمفاتيح المحجوزة لها (tools/gkeys.py)
KEYS = _gkeys(_o.environ.get("TJ_KEY_ROLE", "study"))  # sharh/tala/request: حصة الأداة اليومية (tools/gkeys.py)
if _o.environ.get("GEMINI_SINGLE") == "1":  # وضع الاستعادة: بوابات الأدوات على T.KEYS تبقى صادقة (مفتاح واحد موجود)، والطلب نفسه لا يمر إلا عبر gemguard بلا تدوير
    _k1 = _o.environ.get("GEMINI_API_KEY", "").strip()
    KEYS = [_k1] if _k1 else []
POOL = _Pool(KEYS)
MODEL = os.environ.get("TJ_MODEL", "gemini-flash-latest")
DIAC = re.compile(r"[ً-ْٰـ]")
EXH = set()


def norm(s):
    s = DIAC.sub("", s or "")
    s = re.sub(r"[أإآٱ]", "ا", s).replace("ى", "ي").replace("ة", "ه")
    return re.sub(r"[^ء-ي0-9 ]+", " ", s).split()


# (gemini-2.5-flash أُوقف ٤٠٤ في ٢١ نوفمبر فحُذف من البدائل) gemini-2.5-flash لا يستعمله التحويل فحصته كاملة لخدمات الكتب؛ ثم بقية نماذج flash (لا النماذج الخفيفة حفاظًا على الدقة).
# لكل نموذج حصة يومية مستقلة لكل مفتاح: تُوزَّع الخدمات على نماذج مختلفة (TJ_MODEL لكل مهمة) ويُنتقل إلى البديل عند نفاد الحصة
MODELS = list(dict.fromkeys([MODEL] + [x.strip() for x in os.environ.get("TJ_FALLBACK", "gemini-3.8-flash,gemini-3.5-flash,gemini-3.6-flash,gemini-3.7-flash,gemini-flash-latest,gemini-3-flash-preview,gemini-flash-lite-latest,gemini-3.1-flash-lite").split(",") if x.strip()]))
# أولوية الأقسام المولَّدة (قرار المالك 76952579، 76955088): مهام priority_tasks تبدأ بأقوى النماذج (TJ_PRIORITY_MODELS) ثم تنزل تلقائيًا إلى سلسلة flash
try:
    import gbudget as _gb
    if _gb.task_of() in (_gb._j(_gb.POLICY, {}).get("priority_tasks") or []) and os.environ.get("TJ_PRIORITY") != "0":
        MODELS = list(dict.fromkeys([x.strip() for x in os.environ.get("TJ_PRIORITY_MODELS", "gemini-pro-latest,gemini-2.5-pro").split(",") if x.strip()] + MODELS))
except Exception:
    pass
PRIO_N = len([m for m in MODELS if "pro" in m and "flash" not in m])
MEXH = set()  # (مفتاح، نموذج) نفدت حصته اليومية أو النموذج غير متاح


_SYSI = [None]


def _sysi():
    """تعليمات خبير الأداة (data/experts.json عبر tools/experts.py): الهوية المنهجية ومنهج الخبير وقائمة فحصه، تُرسل
    systemInstruction لكل طلب؛ فتسري على كل الأدوات التي تستعمل هذا المحرك. SDSL_EXPERTS=0 يوقفها."""
    if _SYSI[0] is None:
        try:
            import experts as _ex
            t = _ex.system_for_tool()
        except Exception:
            t = ""
        _SYSI[0] = {"systemInstruction": {"parts": [{"text": t}]}} if t else {}
        if t:
            print("  الخبير:", t.split("## الخبير المكلَّف: ")[-1].split("\n")[0], flush=True)
    return _SYSI[0]


LAST_ENG = [None]  # مصدر آخر رد: "gemini" أو "aigw:<مزود>|<نموذج>" — يُختم به المولَّد (eng) فيُعرف ما كتبه المحرك المجاني فيدققه Gemini (tools/gemini-review.py)


def gemini(prompt, schema_hint=""):
    LAST_ENG[0] = None
    r = _gemini_route(prompt, schema_hint)
    if r is not None and LAST_ENG[0] is None: LAST_ENG[0] = "gemini"
    return r


def _gemini_route(prompt, schema_hint=""):
    """طلب Gemini موزَّع على المفاتيح (gkeys.Pool): يبدأ كل طلب بالمفتاح التالي، وبفاصل أدنى على المفتاح الواحد، والمرفوض بحد الدقيقة
    يُهدَّأ ويُنتقل فورًا إلى غيره؛ ونفاد الحصة اليومية لمفتاح/نموذج ينقل إلى النموذج البديل ثم إلى المفتاح التالي.
    وضع الاستعادة GEMINI_SINGLE=1 (63170100): مفتاح واحد ونموذج واحد ومحاولة واحدة عبر حارس gemguard — سقف يومي مشترك
    (tools/aigw-state/gemini-cap.json) وتباعد إلزامي، وعند 429/403 أو بلوغ السقف تنتهي الجولة (None) بلا إعادة ولا تدوير ولا بديل."""
    sm = _smart_route(prompt)
    if sm is not None: return sm
    if os.environ.get("AIGW_PRIMARY") == "1":  # المحرك المجاني أولًا (موزع الخبراء والموسوعات والبداية): لا يُمس Gemini إلا إن أُذن به بعده
        r = aigw_fallback(prompt)
        if r is not None or os.environ.get("AIGW_THEN_GEMINI") != "1":
            return r
    if os.environ.get("GEMINI_SINGLE") == "1":
        r = _gemini_single(prompt)
        return r if r is not None else aigw_fallback(prompt)  # aigw_fallback لا يعمل إلا بـ AIGW_FALLBACK=1
    return _gemini_pool(prompt)


def _gemini_single(prompt):
    if True:
        import gemguard as gg
        key = os.environ.get("GEMINI_API_KEY", "").strip()
        if not key:
            print("  حارس Gemini: لا GEMINI_API_KEY؛ تُوقف الجولة", flush=True); return None
        try:
            g = gg.before()
        except gg.CapReached as e:
            print("  حارس Gemini:", e, flush=True); return None
        try:
            body = json.dumps({**_sysi(), "contents": [{"role": "user", "parts": [{"text": prompt}]}],
                               "generationConfig": {"temperature": 0.2, "responseMimeType": "application/json", "maxOutputTokens": 30000}}).encode()
            req = urllib.request.Request("https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent" % MODEL, data=body,
                                         headers={"content-type": "application/json", "x-goog-api-key": key})
            with urllib.request.urlopen(req, timeout=150) as r:
                j = json.loads(r.read())
            gg.after(g); g = None
            t = "".join(p.get("text", "") for p in j["candidates"][0]["content"]["parts"] if not p.get("thought"))
            return json.loads(re.sub(r"^```json|```$", "", t.strip()))
        except urllib.error.HTTPError as e:
            if g is not None: gg.after(g)
            print("  حارس Gemini:", MODEL, e.code, "— توقف فوري بلا إعادة ولا تدوير (قاعدة الاستعادة)", flush=True)
            return None
        except Exception as e:
            if g is not None: gg.after(g)
            print("  حارس Gemini: خطأ", str(e)[:120], flush=True)
            return None


def _gemini_pool(prompt):
    for rnd in range(8):
        for k in POOL.order(EXH):
            if not POOL.ready(k): continue
            for model in MODELS:
                if (k, model) in MEXH:
                    continue
                if time.time() > DEADLINE[0] + 20 * 60:  # حد صارم قبل مهلة المهمة حتى لا تُلغى ويضيع المنجز
                    print("  تجاوز المهلة؛ أُوقفت طلبات Gemini", flush=True)
                    return None
                POOL.pace(k)
                try:
                    body = json.dumps({**_sysi(), "contents": [{"role": "user", "parts": [{"text": prompt}]}],
                                       "generationConfig": {"temperature": 0.2, "responseMimeType": "application/json", "maxOutputTokens": 30000}}).encode()
                    req = urllib.request.Request("https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent" % model, data=body,
                                                 headers={"content-type": "application/json", "x-goog-api-key": KEYS[k]})
                    with urllib.request.urlopen(req, timeout=150) as r:
                        j = json.loads(r.read())
                    t = "".join(p.get("text", "") for p in j["candidates"][0]["content"]["parts"] if not p.get("thought"))
                    return json.loads(re.sub(r"^```json|```$", "", t.strip()))
                except urllib.error.HTTPError as e:
                    msg = e.read()[:4000].decode("utf-8", "ignore")
                    print("  Gemini", model, "مفتاح#%d" % (k + 1), e.code, msg[:100], flush=True)
                    # نفاد الحصة اليومية (رسالته «exceeded your current quota» وتفصيلها PerDay في آخرها) أو نموذج غير متاح: إلى البديل فورًا
                    if (e.code == 429 and re.search(r"PerDay|per day|exceeded your current quota", msg, re.I) and not re.search(r"PerMinute", msg)) or e.code in (400, 403, 404):
                        MEXH.add((k, model))
                        if e.code == 404:  # اسم نموذج غير موجود: عيب في الاسم لا في المفتاح، فلا يُكرَّر على كل مفتاح (٣١ ديسمبر: ١٢ محاولة 404 على gemini-pro-latest)
                            for _k in range(len(KEYS)): MEXH.add((_k, model))
                        if "pro" in model and "flash" not in model and sum(1 for (_k, _m) in MEXH if _m == model) >= 2:
                            for _k in range(len(KEYS)): MEXH.add((_k, model))  # لا حصة مجانية لهذا النموذج الأقوى: يُترك لبقية التشغيل ولا يستهلك محاولات
                        continue
                    POOL.cool(k, 45 if e.code == 429 else 15); break  # حد الدقيقة أو خطأ الخادم: تهدئة المفتاح والانتقال إلى غيره
                except Exception as e:
                    print("  خطأ", str(e)[:120], flush=True)
                    POOL.cool(k, 10); break
            if all((k, m) in MEXH for m in MODELS):
                EXH.add(k)
        if len(EXH) >= len(KEYS):
            break
        w = POOL.wait(EXH)
        if w > 0: time.sleep(min(w, 60))
    return ghm(prompt)


# محرك ثانٍ مجاني: GitHub Models برمز المهمة نفسها (permissions: models: read)، حين تنفد حصص Gemini كلها.
# حدّه في الطلب الواحد نحو ٨ آلاف وحدة، فيُختصر النص المرسل إليه (العبارات المقتبسة تُتحقق منها بعدُ في الصفحات).
# أُوقفت خدمة GitHub Models نهائيًّا في ٣٠ يوليو ٢٠٢٦ (عنوانها يرد بنص «OK» فيفشل كل طلب ويضيّع وقت المهمة)؛ فلا تُستعمل إلا بـ GHM_ENABLE=1.
GHM_TOKEN = os.environ.get("GITHUB_MODELS_TOKEN", "").strip() if os.environ.get("GHM_ENABLE") == "1" else ""
GHM_MODELS = [m for m in os.environ.get("GHM_MODELS", "openai/gpt-4.1,openai/gpt-4.1-mini").split(",") if m.strip()]
GHM_EXH = set()


AIGW_FB = os.environ.get("AIGW_FALLBACK", "0") == "1" or os.environ.get("AIGW_PRIMARY") == "1"  # اختياري لكل مهمة؛ مغلق افتراضيًا
AIGW_STAT = {"ok": 0, "bad": 0}


# ---- المجاني أولًا مع تحقق Gemini بالعينة (ق-٢٦، طلب المدير ١٣ ديسمبر: «الاستفادة القصوى من المفاتيح الأخرى ما دامت دقتها قريبة») ----
# المهام المدرجة في data/ai-routing.json (free_first) تكتب مسودتها بالمحركات المجانية (Groq وCloudflare وNVIDIA وOpenRouter…) توفيرًا
# لحصة Gemini ووقته، ثم يحكم Gemini على عينة منها (sample_pct) فيقبلها أو يعيدها مصححة بالصيغة نفسها؛ والمصحح يحل محل المسودة.
# ودقة المجاني تُقاس باستمرار: إذا نزلت نسبة القبول في آخر window حكمًا عن close (الافتراضي ٠٫٨٥) عادت المهمة إلى Gemini أولًا
# بقية اليوم، وإذا علت عن relax خُفضت العينة. وما لم يُحكم فيه يبقى مختومًا eng=aigw فيلحقه مدقق gemini-review حيث يغطي نوعه.
_SM = {}


def _smart_pol():
    if "pol" not in _SM:
        pol = {}
        try:
            import gbudget as _g
            m = re.search(r"workflows/([^@/]+\.ya?ml)", os.environ.get("GITHUB_WORKFLOW_REF", ""))
            wf = m.group(1) if m else (os.environ.get("AI_ROUTE_WF") or "")
            P = json.load(open(os.path.join(ROOT, "data", "ai-routing.json"), encoding="utf-8"))
            if wf and wf in (P.get("free_first") or {}) and os.environ.get("AI_SMART", "1") != "0" and os.environ.get("AIGW_PRIMARY") != "1":
                pol = dict(P.get("defaults") or {}, **(P["free_first"][wf] or {})); pol["wf"] = wf
        except Exception:
            pol = {}
        _SM["pol"] = pol
        _SM["st_p"] = os.path.join(ROOT, "tools", "aigw-state", "free-first.json")
        try: _SM["st"] = json.load(open(_SM["st_p"], encoding="utf-8"))
        except Exception: _SM["st"] = {}
    return _SM["pol"]


def _smart_state():
    pol = _smart_pol(); st = _SM["st"].setdefault(pol["wf"], {"h": [], "off": ""})
    return pol, st


def _smart_save():
    try:
        os.makedirs(os.path.dirname(_SM["st_p"]), exist_ok=True)
        json.dump(_SM["st"], open(_SM["st_p"], "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    except Exception: pass


JUDGE = """أنت المحكّم الأخير (Gemini). هذه مهمة من مكتبة الدعوة السلفية، وأجاب عنها محرك أضعف منك. احكم على إجابته بدقة:
صحة المعلومات والنقول والعزو والآيات والأحاديث، والتزام الطلب وصيغته، وسلامة اللغة والمنهج.
إن كانت صحيحة يُعتمد عليها فأخرج {"ok": true}. وإن كان فيها خطأ أو نقص مؤثر فأخرج {"ok": false, "why": "السبب باختصار",
"fixed": الإجابة كاملة مصححة بالصيغة نفسها المطلوبة في المهمة (المفاتيح نفسها)}. أخرج JSON وحده.

المهمة:
<<<
%s
>>>

إجابة المحرك الأضعف:
<<<
%s
>>>"""


def _smart_route(prompt):
    pol = _smart_pol()
    if not pol: return None
    pol, st = _smart_state()
    today = time.strftime("%Y-%m-%d", time.gmtime())
    if st.get("off") == today: return None  # نزلت الدقة اليوم: Gemini أولًا
    r = aigw_fallback(prompt, force=True)
    if r is None: return None  # المجاني لم يُجب: Gemini كالمعتاد
    eng = LAST_ENG[0]
    h = st["h"]; win = int(pol.get("window", 30))
    acc = (sum(h[-win:]) / len(h[-win:])) if h else 1.0
    pct = float(pol.get("sample_pct", 30))
    if len(h) >= win and acc >= float(pol.get("relax", 0.95)): pct = float(pol.get("sample_min", 10))
    if len(h) < int(pol.get("warmup", 10)): pct = 100.0  # أول الأحكام كلها تُحكَّم لقياس الدقة
    import random as _r
    if _r.random() * 100 >= pct: return r  # بلا تحكيم: يبقى مختومًا aigw
    mat = prompt if len(prompt) <= 30000 else prompt[:20000] + "\n…\n" + prompt[-9000:]
    os.environ["GEMINI_PRECISE"] = "1"  # التحكيم من الحصة الأدق ولو كانت المهمة نفسها على flash-lite (ق-٢٨)
    try: j = _gemini_pool(JUDGE % (mat, json.dumps(r, ensure_ascii=False)[:20000]))
    finally: os.environ.pop("GEMINI_PRECISE", None)
    if not isinstance(j, dict) or "ok" not in j:
        LAST_ENG[0] = eng; return r  # تعذر التحكيم (حصة): تبقى المسودة مختومة aigw فيلحقها المدقق
    ok = bool(j.get("ok")); h.append(1 if ok else 0); del h[:-100]
    AIGW_STAT["judged"] = AIGW_STAT.get("judged", 0) + 1; AIGW_STAT["judged_ok"] = AIGW_STAT.get("judged_ok", 0) + (1 if ok else 0)
    acc = sum(h[-win:]) / len(h[-win:])
    if len(h) >= int(pol.get("warmup", 10)) and acc < float(pol.get("close", 0.85)):
        st["off"] = today; print("  المجاني أولًا: نزلت الدقة إلى %.0f%% فعادت المهمة إلى Gemini أولًا بقية اليوم" % (acc * 100), flush=True)
    _smart_save()
    if ok:
        LAST_ENG[0] = eng + "+gx"; return r  # حكم Gemini بصحتها
    fx = j.get("fixed")
    if isinstance(r, dict) and isinstance(fx, dict) and len(set(fx) & set(r)) >= .8 * len(r):
        LAST_ENG[0] = "gemini"; return fx  # صححها Gemini بالصيغة نفسها
    if isinstance(r, list) and isinstance(fx, list) and fx:
        LAST_ENG[0] = "gemini"; return fx
    g = _gemini_pool(prompt)  # رفضها ولم يُعد صيغة صالحة: Gemini يكتبها بنفسه
    if g is not None: LAST_ENG[0] = "gemini"; return g
    LAST_ENG[0] = eng; return r


def aigw_fallback(prompt, force=False):
    """بديل مجاني عند نفاد Gemini: بوابة aigw (Groq وCloudflare Workers AI). المخرج JSON مسودة، وتبقى بوابات التحقق في المستدعي (اقتباس حرفي، صحة الصفحات...).
    حدودها المجانية لها سقف يومي ودقيقي أيضًا؛ وعند أول 429 تتوقف البوابة عن ضغط الحصة (aigw.STOP)."""
    if not (AIGW_FB or force):
        return None
    try:
        import aigw
    except Exception:
        return None
    if getattr(aigw, "STOP", False):
        return None
    # الطويل يُختصر من وسطه (المصادر) لا من آخره: صيغة الإخراج والشروط في ذيل الطلب
    lim = int(os.environ.get("AIGW_MAX_CHARS", "24000"))
    p = prompt if len(prompt) <= lim else prompt[:lim - 7000] + "\n…\n" + prompt[-6500:]
    # تعليمات الخبير نفسها (data/experts.json) لا تعليمات عامة: الهوية المنهجية ومنهج الخبير وقائمة فحصه
    xs = ((_sysi().get("systemInstruction") or {}).get("parts") or [{}])[0].get("text") or ""
    sysm = (xs + "\n\n" if xs else "") + "أخرج JSON صالحًا فقط بلا شرح ولا أسوار شيفرة."
    out, prov, model = aigw.call(os.environ.get("AIGW_TASK", "general"), sysm, p, max_tokens=int(os.environ.get("AIGW_MAX_TOKENS", "6000")))
    if out and "quran" in out: import quran_marks; out = quran_marks.strip(out)  # رموز بعض المحركات حول الآيات لا تصل إلى الزائر (ق-٩٥)
    if not out:
        return None
    try:
        t = re.sub(r"^```(?:json)?|```$", "", re.sub(r"<think>.*?</think>", "", out, flags=re.S).strip()).strip()
        if not t.startswith(("{", "[")) and "{" in t: t = t[t.index("{"):t.rindex("}") + 1]
        r = json.loads(t)
    except ValueError:
        AIGW_STAT["bad"] += 1
        return None
    AIGW_STAT["ok"] += 1
    print("  بديل aigw:", prov, model, flush=True)
    LAST_ENG[0] = "aigw:%s|%s" % (prov, model)
    if os.environ.get("AIGW_CRITIC") == "1" and isinstance(r, dict):
        r = _critic(p, r, prov)
    return r


CRITIC_LAST = []  # ملاحظات الناقد على آخر مسودة (يضيفها المستدعي إلى تنبيهات المراجعة)


def _critic(prompt, draft, prov):
    """مرحلة «الناقد» من خط الخبير (draft ← critic ← verify ← approve): مزوّد مختلف عن كاتب المسودة يراجعها بقائمة فحص الخبير
    والهوية المنهجية على المادة نفسها، ويعيدها مصححة بالصيغة نفسها. لا يُقبل التصحيح إلا إن حفظ مفاتيح المسودة؛ وتبقى بوابات التحقق
    في المستدعي (الاقتباس الحرفي والعزو والآيات) تسري على الناتج كما هي."""
    del CRITIC_LAST[:]
    try:
        import aigw, experts as _ex
        xid = _ex.expert_for_tool()
        if not xid: return draft
        sysm = _ex.critic(xid) + "\nأخرج JSON وحده: {\"fixed\": المسودة المصححة بالمفاتيح نفسها, \"notes\": [\"ما صححته وسببه\"]}"
        mat = prompt if len(prompt) <= 14000 else prompt[:8000] + "\n…\n" + prompt[-5000:]
        out, p2, m2 = aigw.call("review", sysm, "المادة والطلب الأصلي:\n" + mat + "\n\nالمسودة:\n" + json.dumps(draft, ensure_ascii=False)[:12000], max_tokens=6000, exclude=(prov,))
        if not out: return draft
        t = re.sub(r"^```(?:json)?|```$", "", re.sub(r"<think>.*?</think>", "", out, flags=re.S).strip()).strip()
        if not t.startswith("{") and "{" in t: t = t[t.index("{"):t.rindex("}") + 1]
        j = json.loads(t); fx = j.get("fixed")
        notes = [str(x)[:200] for x in (j.get("notes") or []) if x][:8]
        if isinstance(fx, dict) and len(set(fx) & set(draft)) >= .8 * len(draft):
            CRITIC_LAST.extend("الناقد (%s): %s" % (p2, n) for n in notes); AIGW_STAT["critic"] = AIGW_STAT.get("critic", 0) + 1
            print("  الناقد:", p2, m2, "—", len(notes), "ملاحظة", flush=True)
            return {**draft, **fx}
        CRITIC_LAST.append("الناقد (%s): رد بصيغة مخالفة فبقيت المسودة كما هي" % p2)
    except Exception as e:
        print("  الناقد: تعذر", str(e)[:100], flush=True)
    return draft


def ghm(prompt):
    if not GHM_TOKEN:
        return aigw_fallback(prompt)
    p = prompt if len(prompt) <= 14000 else prompt[:13000] + "\n…"
    for m in GHM_MODELS:
        if m in GHM_EXH:
            continue
        for attempt in range(3):
            if time.time() > DEADLINE[0] + 20 * 60:
                return None
            try:
                body = json.dumps({"model": m, "messages": [{"role": "user", "content": p + "\n\nأخرج JSON صالحًا فقط."}], "temperature": 0.2, "max_tokens": 4000, "response_format": {"type": "json_object"}}).encode()
                req = urllib.request.Request("https://models.github.ai/inference/chat/completions", data=body, headers={"content-type": "application/json", "authorization": "Bearer " + GHM_TOKEN, "accept": "application/vnd.github+json", "x-github-api-version": "2022-11-28"})
                with urllib.request.urlopen(req, timeout=200) as r:
                    j = json.loads(r.read())
                t = ((j.get("choices") or [{}])[0].get("message") or {}).get("content") or ""
                return json.loads(re.sub(r"^```json|```$", "", t.strip()))
            except urllib.error.HTTPError as e:
                msg = e.read()[:2000].decode("utf-8", "ignore")
                print("  GitHub Models", m, e.code, msg[:100], flush=True)
                if e.code in (401, 403, 404) or (e.code == 429 and re.search(r"day|UserByDay|daily", msg, re.I)) or e.code == 413:
                    GHM_EXH.add(m); break
                time.sleep(30 * (attempt + 1))
            except Exception as e:
                print("  GitHub Models خطأ", str(e)[:100], flush=True)
                time.sleep(5)
    return None


def found(quote, pages, p):
    """هل العبارة موجودة بلفظها في الصفحة (أو جارتيها)؟"""
    q = " ".join(norm(quote))
    if len(q) < 6:
        return False
    for i in (p - 1, p - 2, p):
        if 0 <= i < len(pages) and q in " ".join(norm(pages[i])):
            return True
    return False


CH_PROMPT = """أنت باحث شرعي متقن تُعدّ خريطة ذهنية (تشجيرًا) دقيقة لفصل من كتاب «{title}» لـ{author}، من الصفحة {a} إلى {b}.
النص مقسّم بعلامات [ص N]. أخرج JSON بهذا الشكل حرفيًا:
{{"t": "عنوان الفصل كما في الكتاب أو أقرب عنوان دال", "s": "خلاصة الفصل في جملة واحدة أمينة", "p": [{a}, {b}],
 "c": [ {{"t": "الفكرة الجامعة لهذا الموضوع في عبارة خبرية (لا مجرد اسم الباب)", "s": "خلاصته في جملة", "p": [من, إلى],
          "c": [ {{"t": "مضمون النقطة نفسه في جملة خبرية تامة تُحفظ (لا تزيد على ١٨ كلمة)", "k": "نوعها", "p": رقم_الصفحة, "q": "عبارة قصيرة من ٤ إلى ١٢ كلمة منقولة بلفظها حرفيًا من النص تدل على النقطة"}} ] }} ],
 "m": [ {{"t": "مصطلح عرّفه المؤلف في هذا الفصل", "d": "تعريفه بلفظ الكتاب أو أقرب ما يكون إليه", "p": رقم_الصفحة}} ]}}
نوع النقطة k واحد من: تعريف، حكم، دليل، قاعدة، شرط، قسم، مثال، تنبيه، خلاف، فائدة، رد (على شبهة أو قول).
الغاية: تثبيت معلومات الكتاب في ذهن القارئ وفهمه، لا وصف الكتاب ولا فهرسته. فكل نقطة تحمل المعلومة نفسها: التعريف بنصه، والحكم ودليله، والقاعدة، والشروط والأقسام بأعدادها وأسمائها، ووجه الاستدلال، والرد وحجته.
ممنوع: النقطة التي تعيد عنوانًا أو تصف ما فعله المؤلف («يتحدث المؤلف عن…»، «بيان…»، «ذكر…»، «أهمية…» دون ذكر ما هي)؛ فإن لم تستطع صياغة المضمون فاترك النقطة.
مثال خطأ: «تعريف الإيمان». مثال صواب: «الإيمان قول باللسان واعتقاد بالقلب وعمل بالجوارح، يزيد بالطاعة وينقص بالمعصية».
القواعد: لا تُدخل رأيًا ولا معلومة من خارج النص؛ رتّب الموضوعات بترتيب ورودها؛ من ٣ إلى ٨ موضوعات، ولكل موضوع من ٢ إلى ٦ نقاط؛ الصفحات من الأرقام المذكورة فقط؛ العبارة q يجب أن تكون منسوخة كما هي.
تجاهل تمامًا: صفحة العنوان، وبيانات الطبعة والنشر والحقوق والتوزيع، والفهارس، والإهداء، وأسماء الدور والمطابع؛ فلا تجعل منها موضوعًا ولا نقطة. والمصطلحات m ما عرّفه المؤلف صراحةً فقط (قد تكون فارغة).

النص:
{text}"""

BOOK_PROMPT = """هذه خلاصات فصول كتاب «{title}» لـ{author} بترتيبها. أخرج JSON: {{"s": "خلاصة الكتاب في جملتين أمينتين", "g": [ {{"t": "عنوان قسم كبير من أقسام الكتاب", "s": "خلاصته", "i": [أرقام الفصول التابعة له بالترتيب] }} ]}}
اجعل الأقسام من ٢ إلى ٧، ولا يتكرر فصل في قسمين، وتشمل كل الفصول.

الفصول:
{chs}"""

REV_PROMPT = """أنت مدقق علمي. لكل نقطة أدناه نص صفحتها من كتاب «{title}». تحقق هل النقطة تعبّر عن مراد الكتاب بأمانة ودقة.
أخرج JSON: {{"r": [ {{"i": رقم_النقطة, "ok": true أو false, "fix": "صياغة مصححة أمينة إن لزم وإلا فارغ"}} ]}}

{items}"""


def chapters(sh, n):
    toc = [t for t in (sh.get("toc") or []) if t.get("l", 1) == 1 and t.get("p")]
    starts = sorted(set([1] + [t["p"] for t in toc]))
    if len(starts) < 3:  # بلا فهرس: أجزاء من ١٥ صفحة
        starts = list(range(1, n + 1, 15))
    out = []
    for i, a in enumerate(starts):
        b = (starts[i + 1] - 1) if i + 1 < len(starts) else n
        while b - a + 1 > 30:  # الفصول الطويلة تُقسّم
            out.append((a, a + 24)); a += 25
        if b >= a:
            out.append((a, b))
    return out


ARTS = None


def source(bid, cat):
    """الكتاب أو المقال: (العنوان، المؤلف، الصفحات، الفهرس) أو None إن لم يوجد."""
    global ARTS
    au = {a["id"]: a["name"] for a in cat["authors"]}
    b = next((x for x in cat["books"] if x["id"] == bid), None)
    if b:
        for p in (os.path.join(ROOT, "data", "books", bid + ".json"), os.path.join(ROOT, "vols", bid + ".json")):
            if os.path.exists(p):
                sh = json.load(open(p, encoding="utf-8"))
                return b.get("setTitle") or b["title"], au.get(b.get("authorId"), ""), sh.get("pages") or [], sh
        return None
    if ARTS is None:
        ip = os.path.join(ROOT, "data", "articles", "index.json")
        ARTS = {x["id"]: x for x in json.load(open(ip, encoding="utf-8"))["items"]} if os.path.exists(ip) else {}
    x = ARTS.get(bid)
    if not x:
        return None
    g = json.load(open(os.path.join(ROOT, "data", "articles", x["f"] + ".json"), encoding="utf-8"))
    pages = []
    for pg in (g.get(bid) or {}).get("pages") or []:  # المقال الطويل يُقسَّم مقاطع (~٣٠٠٠ حرف) تُعامل كالصفحات
        cur = ""
        for para in (pg or "").split("\n"):
            if len(cur) + len(para) > 3000 and cur:
                pages.append(cur); cur = ""
            cur += para + "\n"
        if cur.strip():
            pages.append(cur)
    return x["t"], au.get(x.get("a"), ""), pages, {}


def build(bid, cat):
    src = source(bid, cat)
    if not src or not any((p or "").strip() for p in src[2]):
        print("  غير موجود أو بلا نص:", bid, flush=True)
        return "missing"
    title, au, pages, sh = src
    # ذاكرة التقدّم: الفصول المنجزة تُحفظ وتُودَع في المستودع، فتُستأنف من حيث توقفت إن انتهت مهلة المهمة
    wp = os.path.join(OUT, "_work", bid + ".json")
    work = json.load(open(wp, encoding="utf-8")) if os.path.exists(wp) else {}
    chs = []
    ca, cz = content_range(pages)
    for a, z in chapters(sh, len(pages)):
        a, z = max(a, ca), min(z, cz)
        if a > z:
            continue
        key = "%d-%d" % (a, z)
        if key in work:
            if work[key]:
                chs.append(work[key])
            continue
        if time.time() > DEADLINE[0]:
            print("  انتهت مهلة الجولة؛ يُستأنف الكتاب في الجولة القادمة", flush=True)
            return None
        text = "\n".join("[ص %d]\n%s" % (i + 1, re.sub(r"^\s*_{4,}[\s\S]*$", "", pages[i] or "", flags=re.M)[:4000]) for i in range(a - 1, z))
        if len(re.sub(r"\s", "", text)) < 300:
            work[key] = None
            continue
        r = gemini(CH_PROMPT.format(title=title, author=au, a=a, b=z, text=text[:60000]))
        if not r:
            print("  تعذر الفصل", a, z, flush=True)
            if len(EXH) >= len(KEYS):
                return None
            continue
        for tp in r.get("c", []):
            for pt in tp.get("c", []):
                pt["v"] = 1 if found(pt.get("q", ""), pages, int(pt.get("p") or a)) else 0
        chs.append(r); work[key] = r
        os.makedirs(os.path.dirname(wp), exist_ok=True)
        json.dump(work, open(wp, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        print("  الفصل %d-%d: %d موضوعات" % (a, z, len(r.get("c", []))), flush=True)
        if len(work) % 6 == 0:
            commit("تشجير «%s»: تقدّم (%d فصلًا)" % (title, len(work)))
    if not chs:
        return None
    top = gemini(BOOK_PROMPT.format(title=title, author=au, chs="\n".join("%d. %s — %s (ص %s)" % (i + 1, c.get("t", ""), c.get("s", ""), c.get("p")) for i, c in enumerate(chs)))) or {}
    groups = []
    used = set()
    for g in top.get("g", []):
        idx = [i - 1 for i in g.get("i", []) if isinstance(i, int) and 0 < i <= len(chs) and i - 1 not in used]
        used.update(idx)
        if idx:
            kids = [chs[i] for i in idx]
            groups.append({"t": g.get("t", ""), "s": g.get("s", ""), "p": [kids[0]["p"][0], kids[-1]["p"][-1]], "c": kids})
    rest = [chs[i] for i in range(len(chs)) if i not in used]
    if rest:
        groups.append({"t": "فصول أخرى", "s": "", "p": [rest[0]["p"][0], rest[-1]["p"][-1]], "c": rest})
    # تدقيق علمي للنقاط غير الموثقة أو كلها إن اتسعت الحصة
    pts = []
    for g in groups:
        for ch in g["c"]:
            for tp in ch.get("c", []):
                for pt in tp.get("c", []):
                    pts.append(pt)
    for k in range(0, len(pts), 25):
        part = pts[k:k + 25]
        items = "\n\n".join("نقطة %d: %s\nنص الصفحة %s: %s" % (i, pt.get("t", ""), pt.get("p"), (pages[int(pt.get("p") or 1) - 1] or "")[:1800]) for i, pt in enumerate(part))
        rv = None if time.time() > DEADLINE[0] else gemini(REV_PROMPT.format(title=title, items=items))
        if not rv:
            break
        for r in rv.get("r", []):
            i = r.get("i")
            if isinstance(i, int) and 0 <= i < len(part):
                if r.get("ok") is False and r.get("fix"):
                    part[i]["t"] = r["fix"]; part[i]["r"] = "fix"
                elif r.get("ok") is False:
                    part[i]["r"] = "bad"
                else:
                    part[i]["r"] = "ok"
    terms = []
    for ch in chs:
        for x in ch.pop("m", None) or []:
            if isinstance(x, dict) and x.get("t") and x.get("d") and not any(norm(x["t"]) == norm(y["t"]) for y in terms):
                terms.append({"t": x["t"].strip(), "d": x["d"].strip(), "p": int(x.get("p") or ch["p"][0])})
    m = {"id": bid, "t": title, "a": au, "s": top.get("s", ""), "p": [1, len(pages)], "c": groups, "m": terms, "built": time.strftime("%Y-%m-%d"), "model": MODEL}
    k = [0]
    def ids(n):  # معرّف ثابت لكل عقدة (للتصحيح اليدوي)
        k[0] += 1; n["i"] = k[0]
        for c in n.get("c", []):
            ids(c)
    for g in m["c"]:
        ids(g)
    return m


DEADLINE = [time.time() + 3e4]


def commit(msg):
    """إيداع فوري في المستودع (حتى لا يضيع المنجز إن انتهت مهلة المهمة قبل خطوة الحفظ)."""
    if os.environ.get("TJ_COMMIT") != "1":
        return
    # git-save.sh لا pull --rebase: سجل Gemini المتتبَّع (tools/aigw-state) يتغير أثناء التشغيل فكان يُفشل الدمج ويضيع الناتج (٢٣ ديسمبر ٢٠٢٦)
    import subprocess
    subprocess.run(["bash", "tools/git-save.sh", msg, "data/tashjir"], cwd=ROOT)


FRONT_RX = re.compile(r"صفحة العنوان|بيانات (النشر|الطبع|الكتاب)|حقوق الطبع|منافذ (توزيع|النشر)|الناشر|دار النشر|الفهرس|فهرس الموضوعات")


def prune(bid):
    """تنقية خريطة قائمة: حذف فروع صفحة العنوان وبيانات النشر والفهارس، وإعادة حساب عدد النقاط."""
    fp = os.path.join(OUT, bid + ".json")
    m = json.load(open(fp, encoding="utf-8"))
    src = source(bid, json.load(open(os.path.join(ROOT, "data", "catalog.json"), encoding="utf-8")))
    ca, cz = content_range(src[2]) if src else (1, 10 ** 6)

    def bad(n):
        p = n.get("p")
        a, z = (p[0], p[-1]) if isinstance(p, list) and p else (p or 0, p or 0)
        return (z and z < ca) or (a and a > cz) or bool(FRONT_RX.search(n.get("t", "")))

    def walk(n):
        n["c"] = [walk(c) for c in n.get("c", []) if not bad(c)]
        n["c"] = [c for c in n["c"] if c.get("c") or c.get("q") or not isinstance(c.get("p"), list)]
        return n
    before = json.dumps(m, ensure_ascii=False)
    for g in m.get("c", []):
        walk(g)
    m["c"] = [g for g in m["c"] if g.get("c")]
    for g in m["c"]:  # نطاق كل غصن بعد التنقية
        ps = [c["p"] for c in g["c"] if isinstance(c.get("p"), list)]
        if ps:
            g["p"] = [min(p[0] for p in ps), max(p[-1] for p in ps)]
    if json.dumps(m, ensure_ascii=False) != before:
        json.dump(m, open(fp, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        lp = os.path.join(OUT, "_list.json"); lst = json.load(open(lp, encoding="utf-8"))
        if bid in lst:
            lst[bid]["n"] = sum(1 for g in m["c"] for ch in g["c"] for tp in ch.get("c", []) for pt in tp.get("c", []))
            json.dump(lst, open(lp, "w", encoding="utf-8"), ensure_ascii=False)
        print("نُقّيت:", bid)


def main():
    os.makedirs(OUT, exist_ok=True)
    cat = json.load(open(os.path.join(ROOT, "data", "catalog.json"), encoding="utf-8"))
    qp, lp = os.path.join(OUT, "_queue.json"), os.path.join(OUT, "_list.json")
    q = json.load(open(qp, encoding="utf-8")) if os.path.exists(qp) else {"items": []}
    lst = json.load(open(lp, encoding="utf-8")) if os.path.exists(lp) else {}
    only = [x for x in os.environ.get("TJ_ONLY", "").split(",") if x]
    todo = only or [x["id"] if isinstance(x, dict) else x for x in q.get("items", [])]
    done = []
    drop = []
    t0 = time.time()
    DEADLINE[0] = t0 + 60 * float(os.environ.get("TJ_MINUTES", "280"))
    # طلبات الإدارة أولًا، ثم الأقصر فالأطول (فيظهر المنجز سريعًا)
    size = {b["id"]: b.get("n") or 9999 for b in cat["books"]}
    req = {x["id"] for x in q.get("items", []) if isinstance(x, dict) and not x.get("auto")}
    if not only:
        todo.sort(key=lambda b: (0 if b in req else 1, size.get(b, 50)))
    for bid in todo[: int(os.environ.get("TJ_MAX", "6"))]:
        if time.time() > DEADLINE[0] or (KEYS and len(EXH) >= len(KEYS)):
            break
        print("تشجير:", bid, flush=True)
        try:
            m = build(bid, cat)
        except Exception as e:  # خطأ في كتاب لا يوقف البقية
            print("  خطأ في", bid, str(e)[:200], flush=True); m = None
        if m == "missing":
            drop.append(bid); continue
        if not m:
            continue
        json.dump(m, open(os.path.join(OUT, bid + ".json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        n = sum(1 for g in m["c"] for ch in g["c"] for tp in ch.get("c", []) for pt in tp.get("c", []))
        # يُنشر مباشرة (بقرار المالك)، وللإدارة إيقاف عرضه من صفحته
        lst[bid] = {"t": m["t"], "n": n, "upd": m["built"], "ok": (lst.get(bid) or {}).get("ok", 1)}
        done.append(bid)
        # حفظ بعد كل كتاب حتى لا يضيع المنجز إن انقطعت المهمة
        q["items"] = [x for x in q.get("items", []) if (x["id"] if isinstance(x, dict) else x) not in done + drop]
        json.dump(q, open(qp, "w", encoding="utf-8"), ensure_ascii=False)
        json.dump(lst, open(lp, "w", encoding="utf-8"), ensure_ascii=False)
        wp = os.path.join(OUT, "_work", bid + ".json")
        if os.path.exists(wp):
            os.remove(wp)
        commit("تشجير الكتب: «%s»" % m["t"])
    q["items"] = [x for x in q.get("items", []) if (x["id"] if isinstance(x, dict) else x) not in done + drop]
    json.dump(q, open(qp, "w", encoding="utf-8"), ensure_ascii=False)
    json.dump(lst, open(lp, "w", encoding="utf-8"), ensure_ascii=False)
    if done:
        open(os.path.join(ROOT, ".tj-report.txt"), "w", encoding="utf-8").write("🌳 <b>تشجير الكتب</b>: جُهّز تشجير %s، ونُشر في صفحة التشجير." % "، ".join("«%s»" % lst[d]["t"] for d in done))


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "--prune":
        for f in sorted(os.listdir(OUT)):
            if f.endswith(".json") and not f.startswith("_"):
                prune(f[:-5])
    else:
        main()
