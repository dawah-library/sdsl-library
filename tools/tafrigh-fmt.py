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
    run = lambda *a: subprocess.run(list(a), cwd=ROOT)
    run("git", "add", "data/tfedit")
    if subprocess.run(["git", "diff", "--cached", "--quiet"], cwd=ROOT).returncode == 0:
        return
    run("git", "commit", "-qm", msg)
    for _ in range(5):
        run("git", "pull", "-q", "--rebase", "-X", "theirs", "origin", "main")
        if subprocess.run(["git", "push", "-q", "origin", "HEAD:main"], cwd=ROOT).returncode == 0:
            return
        time.sleep(5)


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
    todo = [i + 1 for i, pg in enumerate(pages) if (d["pages"].get(str(i + 1)) or {}).get("m", 0) < MK and len(body(pg).strip()) > 30]
    k = 0
    while k < len(todo):
        if time.time() > T.DEADLINE[0]:
            break
        grp, size = [], 0
        while k < len(todo) and len(grp) < 4 and size < 9000:
            p = todo[k]; grp.append(p); size += len(body(pages[p - 1])); k += 1
        text = "\n".join("[ص %d]\n%s" % (p, body(pages[p - 1])[:6000]) for p in grp)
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
                d["pages"][str(p)] = {"f": str(x.get("f") or "").strip(), "r": str(x.get("r") or "").strip(), "m": MK}
                src_t = body(pages[p - 1]); gf = novelty(src_t, d["pages"][str(p)]["f"]); gr = novelty(src_t, d["pages"][str(p)]["r"])
                d["pages"][str(p)]["g"] = [gf, gr]  # ضابط الأمانة: العتبة ٠٫١٨ (ما فوقها «مسودة» لا تُعرض بديلًا عن الأصل)
        d.update({"t": title, "a": au, "n": len(pages), "built": str(datetime.date.today()), "model": T.MODEL})
        jsave(fp, d)
        print("  %s: %d/%d صفحة" % (title, len(d["pages"]), len(pages)), flush=True)
    full = len(d["pages"]) >= sum(1 for pg in pages if len(body(pg).strip()) > 30)
    mk = MK if full and all((d["pages"].get(str(i + 1)) or {}).get("m", 0) >= MK for i, pg in enumerate(pages) if len(body(pg).strip()) > 30) else 0
    lst[bid] = {"t": title, "n": len(d["pages"]), "of": len(pages), "done": 1 if full else 0, "mk": mk, "upd": str(datetime.date.today())}
    jsave(os.path.join(OUT, "_list.json"), lst)
    return full


def main():
    os.makedirs(OUT, exist_ok=True)
    cat = jload(os.path.join(ROOT, "data", "catalog.json"), {"books": []})
    qp, lp = os.path.join(OUT, "_queue.json"), os.path.join(OUT, "_list.json")
    q, lst = jload(qp, {"items": []}), jload(lp, {})
    T.DEADLINE[0] = time.time() + 60 * float(os.environ.get("TF_MINUTES", "120"))
    only = [x for x in os.environ.get("TF_ONLY", "").split(",") if x]
    todo = only or [x["id"] if isinstance(x, dict) else x for x in q.get("items", [])]
    if not only:
        tf = [b for b in cat["books"] if not b.get("notf") and ("tafrigh" in (b.get("tags") or []) or re.search(r"تفريغ|دروس صوتية", b.get("source") or "")) and not b.get("hidden") and not b.get("demo")
              and not ((b.get("unrev") and not b.get("tfauto")) or b.get("lite")) and not (lst.get(b["id"]) or {}).get("done")]
        tf.sort(key=lambda b: b.get("n") or 999)
        todo += [b["id"] for b in tf if b["id"] not in todo]
        # بعد الجديد: ما جُهِّز قبل قواعد التمييز يُعاد ليلحق بها (الأقصر أولًا)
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
    open(os.path.join(ROOT, ".tf-report.txt"), "w", encoding="utf-8").write(("🎙 <b>تجهيز التفريغات</b>\n" + "\n".join(REPORT)) if REPORT else "")
    print("\n".join(REPORT))


if __name__ == "__main__":
    main()
