#!/usr/bin/env python3
"""تجهيز التفريغات: تدقيق لغوي وتنسيق، وإعادة صياغة بأسلوب كتابي (خدمة للقارئ بجانب النص كما أُلقي).

لكل صفحة من التفريغ نسختان محفوظتان في data/tfedit/<كتاب>.json:
  f «منسَّق ومدقَّق»: ألفاظ الشيخ نفسها بعد تصحيح أخطاء التفريغ الإملائية والنحوية الظاهرة، وعلامات الترقيم والفقرات
    والعناوين الفرعية، وحذف الحشو الكلامي والتكرار اللفظي الذي لا معنى له (مثل: يعني، طيب، إيه، التكرار المتتابع).
  r «بأسلوب كتابي»: صياغة فصيحة متصلة للمضمون نفسه، بلا زيادة ولا نقص في المعنى، والآيات والأحاديث بلفظها.
التفريغ المصور (PDF) لا يُجهَّز إلا بعد اكتمال تحويله ومراجعته على الصور (unrev وlite صفر).
الطابور: data/tfedit/_queue.json ثم كل التفريغات (وسم tafrigh) التي لم تُجهَّز، الأقصر فالأطول.
المتغيرات: TF_ONLY، TF_MINUTES، TF_MAX، TF_COMMIT=1.
"""
import os as _o, sys as _s; _s.path.insert(0,_o.path.dirname(_o.path.abspath(__file__))); import manual_guard; manual_guard.guard("tafrigh_fmt")  # مجدول بطلب المدير (١٣ ديسمبر ٢٠٢٦) في tafrigh-fmt.yml، ويُوقف بمفتاح tafrigh_fmt
import json, os, re, sys, time, subprocess, datetime

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import tashjir as T  # noqa: E402
import series as S  # noqa: E402
SH_EXTRA = ""

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "tfedit")
REPORT = []
MK = 1  # إصدار قواعد التمييز: الصفحة المجهزة قبله (بلا "m") تُعاد بعد إتمام الجديد، فتلحق النسخ القديمة بتمييز الآيات والأحاديث

PROMPT = """أنت محرر لغوي متقن لتفريغات الدروس الشرعية. هذه صفحات من تفريغ «{title}» لـ{author}، مقسّمة بعلامات [ص N].
لكل صفحة أخرج نسختين، بصيغة JSON حرفيًا: {{"pages": [ {{"p": رقم_الصفحة, "f": "…", "r": "…"}} ]}}
f — «منسَّق ومدقَّق»: ألفاظ الشيخ نفسها، مع:
  • تصحيح أخطاء التفريغ الإملائية والنحوية الظاهرة والكلمات التي أخطأ المفرّغ في سماعها إن كان صوابها بيّنًا من السياق.
  • علامات الترقيم، وتقسيم الكلام فقرات، وعنوان فرعي قصير يبدأ بـ «# » عند انتقال الكلام إلى مسألة جديدة.
  • حذف الحشو الكلامي (يعني، طيب، إيه، ها، فاهمين) والتكرار اللفظي المتتابع الذي لا يضيف معنى، دون حذف شيء من المضمون.
  • الإبقاء على الآيات والأحاديث بلفظها، وعلى الأسلوب الخطابي للشيخ.
  • التمييز على قواعد المكتبة (في f وr كلتيهما): كل آية بين القوسين ﴿ ﴾ بلفظ المصحف، ويُصحَّح لفظها على المصحف إذا تيقّنتَه ولا تُكمَل آية لم يتلها الشيخ؛
    وكل حديث مرفوع بين « » بعد ذكر النبي ﷺ مباشرة، مثل: قال رسول الله ﷺ: «…»؛ والآثار وأقوال الأئمة المنقولة بلفظها بين « » بعد اسم قائلها. ولا تضع « » لغير المنقول.
  • الإبقاء على العناوين الموجودة في الأصل (السطور التي تبدأ بـ «# » مثل: الدرس الأول) كما هي في أول موضعها، فهي فهرس الكتاب.
r — «بأسلوب كتابي» (بالتمييز نفسه للآيات والأحاديث والآثار): صياغة المضمون نفسه بعربية فصيحة متصلة كأنه مقال مكتوب، بلا زيادة معلومة ولا نقص ولا تغيير لرأي الشيخ أو ترجيحه،
  مع حذف ما لا يناسب الكتابة (النداءات والتكرار والاستطراد الشفهي)، والآيات والأحاديث بلفظها، وبالعناوين الفرعية نفسها.
لا تضف شرحًا ولا تعليقًا من عندك. إن كانت الصفحة فارغة أو غير مفهومة فاجعل f وr فارغتين.

النص:
{text}"""


def jload(p, d):
    try:
        return json.load(open(p, encoding="utf-8"))
    except Exception:
        return d


def jsave(p, o):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    json.dump(o, open(p, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))


def commit(msg):
    if os.environ.get("TF_COMMIT") != "1":
        return
    # git-save.sh لا pull --rebase: سجل Gemini المتتبَّع (tools/aigw-state) يتغير أثناء التشغيل فكان يُفشل الدمج ويضيع الناتج (٢٣ ديسمبر ٢٠٢٦)
    subprocess.run(["bash", "tools/git-save.sh", msg, "data/tfedit", "data/tf-approved.json"], cwd=ROOT)


def body(pg):
    return re.split(r"^\s*_{4,}\s*$", pg or "", flags=re.M)[0]


_DI = re.compile(r"[ً-ْٰـ]")
_PRE = re.compile(r"^(وال|بال|كال|فال|لل|ال|و|ف|ب|ل|ك)")


def _stems(t):
    t = _DI.sub("", t or "")
    t = re.sub("[إأآٱ]", "ا", t).replace("ة", "ه").replace("ى", "ي")
    return [_PRE.sub("", w) for w in re.findall(r"[ء-ي]{3,}", t)]


def novelty(src, f):
    """ضابط الأمانة: نسبة كلمات المضمون في المحرَّر التي لا أصل لها في التفريغ (بجذع مبسَّط). ما زاد على العتبة يُعلَّم ولا يُعرض بديلًا عن الأصل."""
    S0 = set(_stems(src)); W = [w for w in _stems(re.sub(r"^#.*$", "", f or "", flags=re.M))]
    if not W: return 0.0
    def known(w):
        return w in S0 or any(w[:-1] == x or w == x[:-1] for x in S0 if abs(len(x) - len(w)) <= 1 and (w[:-1] == x or w == x[:-1]))
    new = sum(1 for w in W if not known(w))
    return round(new / len(W), 3)


HI = 0.18  # عتبة الأمانة
SELF = re.compile(r"(?:قال|ذكر|روى|أوضح|بيّن|أشار) الشيخ[ :]|^# خلاصة", re.M)


def unfaithful(src, x):
    """سبب حجب الصفحة المحررة، وفارغ إذا وافقت الأصل: كلمات لا أصل لها، أو اختصار مخل، أو حكاية عن الشيخ بدل كلامه."""
    f = x.get("f") or ""; g = novelty(src, f); a, b = len(_stems(src)), len(_stems(f))
    if g > HI: return "كلمات لا أصل لها في التفريغ (%d%%)" % round(g * 100)
    if a > 60 and b < a * 0.4: return "اختصار مخل (%d%% من الأصل)" % round(b * 100 / a)
    S0 = set(_stems(src))
    for q in re.findall(r"«([^»]{25,})»", f):  # نص منقول (حديث أو أثر) لا يكاد يوجد في التفريغ: أخطر ما يُدخله المحرك
        w = _stems(q)
        if len(w) >= 5 and sum(x in S0 for x in w) < len(w) * 0.4: return "نص بين قوسين لا أصل له: «%s»" % q[:60]
    if SELF.search(f) and not SELF.search(src): return "حكاية عن الشيخ لا كلامه"
    return ""


def screen(d, pages):
    """المخالف يُنقل من pages إلى held: لا يُحذف ولا يُعرض، ويظهر للقارئ نص الصفحة كما أُلقي حتى تُعاد كتابتها."""
    H = d.setdefault("held", {}); n = 0
    for k in list(d["pages"]):
        i = int(k) - 1
        why = unfaithful(body(pages[i]), d["pages"][k]) if i < len(pages) else ""
        if why: H[k] = dict(d["pages"].pop(k), why=why); n += 1
    if not H: d.pop("held")
    return n


def do_book(bid, cat, lst):
    global SH_EXTRA
    mn = S.matn_name(cat, next((x for x in cat["books"] if x["id"] == bid), None))
    SH_EXTRA = ("\n\nتمييز المتن والشرح (في f وr كلتيهما): " + S.SHARH_HINT.format(m=mn) + "\nوفي r خاصة: يبقى الشرح ممزوجًا بالمتن، وما في كلام الشارح من تخريج الأحاديث والحكم عليها وتعريف الأعلام والمصطلحات والغريب يُنقل موجزًا إلى الحاشية. "
                + S.FN_HINT) if mn else ""
    src = T.source(bid, cat)
    if not src:
        return "missing"
    title, au, pages, sh = src
    fp = os.path.join(OUT, bid + ".json")
    d = jload(fp, {"id": bid, "pages": {}})
    screen(d, pages)
    # المحجوبة تُعاد مرة بـ Gemini؛ فإن بقيت مخالفة بقي نصها كما أُلقي
    fin = lambda k: (d["pages"].get(k) or {}).get("m", 0) >= MK or (d.get("held") or {}).get(k, {}).get("e") == "gemini"
    todo = [i + 1 for i, pg in enumerate(pages) if not fin(str(i + 1)) and len(body(pg).strip()) > 30]
    # المحرك المجاني يكتب أولًا (ق-٣٢)، وما حجبه ضابط الأمانة يعيده Gemini وحده في الجولة نفسها (AI_SMART=0)
    again = [p for p in todo if str(p) in (d.get("held") or {})]; todo = [p for p in todo if p not in again]
    k, redo = 0, False
    while True:
        if k >= len(todo):
            if redo: break
            todo, k, redo = sorted(set(again) | {int(x) for x, v in (d.get("held") or {}).items() if v.get("e") != "gemini"}), 0, True
            if not todo: break
        if time.time() > T.DEADLINE[0]:
            break
        grp, size = [], 0
        while k < len(todo) and len(grp) < 4 and size < 9000:
            p = todo[k]; grp.append(p); size += len(body(pages[p - 1])); k += 1
        text = "\n".join("[ص %d]\n%s" % (p, body(pages[p - 1])[:6000]) for p in grp)
        if os.environ.get("AI_SMART") != ("0" if redo else "1"): os.environ["AI_SMART"] = "0" if redo else "1"; T._SM.clear()  # السياسة محفوظة في الذاكرة فتُقرأ من جديد
        r = T.gemini(PROMPT.format(title=title, author=au, text=text) + SH_EXTRA)
        if not r:
            if len(T.EXH) >= len(T.KEYS):
                break
            continue
        items = r if isinstance(r, list) else (r.get("pages") or []) if isinstance(r, dict) else []
        for x in items:
            if not isinstance(x, dict):
                continue
            try:
                p = int(x.get("p"))
            except Exception:
                continue
            if p in grp and (x.get("f") or x.get("r")):
                d["pages"][str(p)] = {"f": str(x.get("f") or "").strip(), "r": str(x.get("r") or "").strip(), "m": MK, "e": str(T.LAST_ENG[0] or "").split(":")[0]}
                (d.get("held") or {}).pop(str(p), None)
                src_t = body(pages[p - 1]); gf = novelty(src_t, d["pages"][str(p)]["f"]); gr = novelty(src_t, d["pages"][str(p)]["r"])
                d["pages"][str(p)]["g"] = [gf, gr]
        screen(d, pages)
        d.update({"t": title, "a": au, "n": len(pages), "built": str(datetime.date.today()), "model": T.MODEL})
        jsave(fp, d)
        print("  %s: %d/%d صفحة" % (title, len(d["pages"]), len(pages)), flush=True)
    jsave(fp, d)
    full = all(str(i + 1) in d["pages"] or fin(str(i + 1)) for i, pg in enumerate(pages) if len(body(pg).strip()) > 30)
    mk = MK if full and all(fin(str(i + 1)) for i, pg in enumerate(pages) if len(body(pg).strip()) > 30) else 0
    lst[bid] = {"t": title, "n": len(d["pages"]), "of": len(pages), "done": 1 if full else 0, "mk": mk, "held": len(d.get("held") or {}), "rv": 1 if d["pages"] and all(x.get("v") for x in d["pages"].values()) else 0, "upd": str(datetime.date.today())}
    jsave(os.path.join(OUT, "_list.json"), lst)
    return full


REV = """أنت مدقق علمي ولغوي لتفريغات دروس شرعية، وحكمك هو الاعتماد: ما أجزته نُشر للقراء منسوبًا إلى الشيخ بلا مراجعة بعدك.
لكل صفحة من تفريغ «{title}» لـ{author} ثلاثة نصوص: [الأصل] كما أُلقي (وفيه أخطاء سماع)، و[f] المنسق بألفاظ الشيخ، و[r] المصوغ بأسلوب كتابي.
قارن f وr بالأصل. أجز الصفحة إذا كان المعنى معنى الشيخ بلا زيادة ولا نقص مؤثر. وتصحيح خطأ السماع الظاهر وردّ الآية أو الحديث المشهور إلى لفظه الصحيح جائز، وحذف الحشو والتكرار جائز.
ولا تُجزها إذا كان في f أو r: حكم أو ترجيح لم يقله الشيخ أو يخالف قوله، أو آية أو حديث أو أثر ليس في الأصل ما يدل عليه، أو نسبة قول إلى غير قائله، أو مسألة سقطت.
وما أمكن إصلاحه بتبديل نص قصير فضعه في fix بحروفه كما في النسخة (in: f أو r)، وأجز الصفحة إن كانت تصلح بعده.
أخرج JSON فقط: {{"pages":[{{"p":رقم,"ok":true,"why":"سبب المنع إن مُنعت","fix":[{{"in":"f","old":"…","new":"…"}}]}}]}}

{text}"""


def review_book(bid, cat, lst):
    """الاعتماد بالمدقق (ق-٧٦): صفحة بعد صفحة على الأصل. المجازة تُختم v=1، والمردودة تُحجب ويبقى نصها كما أُلقي. يعيد True إذا رُوجعت كلها."""
    src = T.source(bid, cat); fp = os.path.join(OUT, bid + ".json"); d = jload(fp, None)
    if not src or not d: return False
    title, au, pages, _ = src; todo = sorted((int(k) for k, x in d["pages"].items() if not x.get("v")))
    if os.environ.get("AI_SMART") != "0": os.environ["AI_SMART"] = "0"; T._SM.clear()  # الحكم لـ Gemini وحده
    for i in range(0, len(todo), 3):
        if time.time() > T.DEADLINE[0]: return False
        grp = todo[i:i + 3]
        r = T.gemini(REV.format(title=title, author=au, text="\n\n".join("[ص %d]\n[الأصل]\n%s\n[f]\n%s\n[r]\n%s" % (p, body(pages[p - 1])[:6000], d["pages"][str(p)].get("f"), d["pages"][str(p)].get("r")) for p in grp)))
        if not r or T.LAST_ENG[0] != "gemini": return False
        for x in (r if isinstance(r, list) else r.get("pages") or []) if isinstance(r, (dict, list)) else []:
            try: k = str(int(x.get("p")))
            except Exception: continue
            if int(k) not in grp or k not in d["pages"] or not isinstance(x.get("ok"), bool): continue
            pg = d["pages"][k]; miss = ""
            for f in x.get("fix") or []:
                w, a, b = (f.get("in"), str(f.get("old") or ""), str(f.get("new") or "")) if isinstance(f, dict) else ("", "", "")
                if w in ("f", "r") and a and a != b and (pg.get(w) or "").count(a) == 1: pg[w] = pg[w].replace(a, b)
                elif a != b: miss = "تصحيح للمدقق لم يُطبق: " + a[:80]
            why = "" if x["ok"] else "ردّها المدقق: " + str(x.get("why") or "")[:200]
            why = why or miss or unfaithful(body(pages[int(k) - 1]), pg)
            if why: d.setdefault("held", {})[k] = dict(d["pages"].pop(k), why=why)
            else: pg["v"] = 1
        jsave(fp, d)
    ok = sum(1 for x in d["pages"].values() if x.get("v")); left = len(d["pages"]) - ok; H = d.get("held") or {}
    e = lst.setdefault(bid, {}); e.update(n=len(d["pages"]), held=len(H), rv=0 if left else 1)
    if any(x.get("e") != "gemini" for x in H.values()): e.update(done=0, mk=0)  # يعيد Gemini كتابتها في جولة التنسيق ثم تُراجع
    jsave(os.path.join(OUT, "_list.json"), lst)
    print("  المدقق %s: أجاز %d، وحُجبت %d، وبقي %d" % (bid, ok, len(H), left), flush=True)
    return not left


def approve_all(cat, lst, cap):
    """يراجع المكتمل غير المعتمد أولًا، ثم المعتمد قديمًا بلا مراجعة. ويدخل قائمة النشر ما أُجيز نصف صفحاته فأكثر (وسائرها بنصها كما أُلقي)."""
    ap = os.path.join(ROOT, "data", "tf-approved.json"); A = jload(ap, None)
    if not isinstance(A, list): return
    todo = sorted((k for k, v in lst.items() if v.get("done") and v.get("n") and not v.get("rv")), key=lambda k: (k in A, lst[k].get("of") or 999))
    for bid in todo[:cap]:
        if time.time() > T.DEADLINE[0] or (T.KEYS and len(T.EXH) >= len(T.KEYS)): break
        try: full = review_book(bid, cat, lst)
        except Exception as e: print("  خطأ:", str(e)[:200], flush=True); continue
        v = lst[bid]
        if full and bid not in A and v["n"] >= v["held"]:
            A.append(bid); json.dump(A, open(ap, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
            b = next((x for x in cat["books"] if x["id"] == bid), {}); REPORT.append("✓ اعتمد المدقق تفريغ «%s» فيظهر منسقًا للزائر" % b.get("title", bid))
        commit("مراجعة التفريغات: %s" % bid)


def screen_all():
    """--screen: تطبيق ضابط الأمانة على المجهز كله بلا نموذج ولا حصة."""
    cat = jload(os.path.join(ROOT, "data", "catalog.json"), {"books": []}); lp = os.path.join(OUT, "_list.json"); lst = jload(lp, {}); tot = 0
    for bid in list(lst):
        src = T.source(bid, cat); fp = os.path.join(OUT, bid + ".json"); d = jload(fp, None)
        if not src or not d: print("  بلا أصل:", bid); continue
        n = screen(d, src[2]); tot += n
        if n: jsave(fp, d); lst[bid].update(n=len(d["pages"]), held=len(d["held"]), done=0, mk=0); print("  %s: حُجبت %d وبقيت %d" % (bid, n, len(d["pages"])))
    jsave(lp, lst); print("حُجبت %d صفحة" % tot)


def main():
    if "--screen" in sys.argv: return screen_all()
    os.makedirs(OUT, exist_ok=True)
    cat = jload(os.path.join(ROOT, "data", "catalog.json"), {"books": []})
    qp, lp = os.path.join(OUT, "_queue.json"), os.path.join(OUT, "_list.json")
    q, lst = jload(qp, {"items": []}), jload(lp, {})
    T.DEADLINE[0] = time.time() + 60 * float(os.environ.get("TF_MINUTES", "120"))
    only = [x for x in os.environ.get("TF_ONLY", "").split(",") if x]
    if not only: approve_all(cat, lst, int(os.environ.get("TF_REVIEW", "8")))
    todo = only or [x["id"] if isinstance(x, dict) else x for x in q.get("items", [])]
    if not only:
        tf = [b for b in cat["books"] if not b.get("notf") and ("tafrigh" in (b.get("tags") or []) or re.search(r"تفريغ|دروس صوتية", b.get("source") or "")) and not b.get("hidden") and not b.get("demo")
              and not ((b.get("unrev") and not b.get("tfauto")) or b.get("lite")) and not (lst.get(b["id"]) or {}).get("done")]
        tf.sort(key=lambda b: b.get("n") or 999)
        todo += [b["id"] for b in tf if b["id"] not in todo]
        # بعد الجديد: ما جُهِّز قبل قواعد التمييز يُعاد ليلحق بها (الأقصر أولًا)
        redo = sorted([k for k, v in lst.items() if v.get("held") and not v.get("done")], key=lambda k: lst[k].get("of") or 999)
        todo = redo[:3] + [k for k in todo if k not in redo[:3]]  # ثلاثة مما حُجب بعض صفحاته أول كل جولة، ثم الطابور
        old = sorted([k for k, v in lst.items() if v.get("done") and v.get("mk", 0) < MK and k not in todo], key=lambda k: lst[k].get("of") or 999)
        todo += old
    for bid in todo[: int(os.environ.get("TF_MAX", "8"))]:
        if time.time() > T.DEADLINE[0] or (T.KEYS and len(T.EXH) >= len(T.KEYS)):
            break
        b = next((x for x in cat["books"] if x["id"] == bid), {})
        if (b.get("unrev") and not b.get("tfauto")) or b.get("lite"):
            print("  لم تكتمل مراجعة تحويله بعد:", bid); continue
        print("تفريغ:", bid, b.get("title", ""), flush=True)
        try:
            r = do_book(bid, cat, lst)
        except Exception as e:
            print("  خطأ:", str(e)[:200], flush=True); r = False
        if r in ("missing", True):
            q["items"] = [x for x in q.get("items", []) if (x["id"] if isinstance(x, dict) else x) != bid]
            jsave(qp, q)
        if r is True:
            REPORT.append("✓ تفريغ «%s»: منسَّق ومدقَّق وبأسلوب كتابي، بتمييز الآيات والأحاديث" % b.get("title", bid))
        commit("تجهيز التفريغات: %s" % b.get("title", bid))
    if not only: approve_all(cat, lst, 8)  # ما اكتمل في هذه الجولة
    open(os.path.join(ROOT, ".tf-report.txt"), "w", encoding="utf-8").write(("🎙 <b>تجهيز التفريغات</b>\n" + "\n".join(REPORT)) if REPORT else "")
    print("\n".join(REPORT))


if __name__ == "__main__":
    main()
