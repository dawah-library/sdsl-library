#!/usr/bin/env python3
"""رصد تحديثات المواقع المقارنة في دراسة الموقع (#/sitestudy، القسم ٥د).

يقرأ data/rivals.json (المواقع وصفحاتها والتحديثات الموثقة يدويًّا)، ويجلب كل صفحة، ويلتقط منها:
العنوان والوصف، وعناوين الصفحة (h1–h3)، والأرقام المعلنة (كتاب، مجلد، صفحة، حديث…)، وأرقام الإصدارات.
ثم يقارنها بآخر لقطة (data/rivals-state.json)، ويسجل الفروق في data/rivals-history.json،
ويكتب جدول الرصد في الجزء <!--AUTO:rivals--> من data/site-study.html.
لا يغيّر جدول المقارنة نفسه: ما رُصد يراجعه المدير أو الوكيل ثم يُعدَّل الجدول بعد التحقق.
ثم يكتب المقارنة التفصيلية (AUTO:refsites) من حقول rivals.json، وتقرير المقارنة الدوري (AUTO:rivalreport ← data/rivals-reports.json)
كل أسبوعين أو فور رصد تغيّر مؤثر (إصدار، أو خدمة جديدة، أو موقع عاد أو توقف). والتغيّر المؤثر يُضاف إلى data/rival-ideas.json
فكرةً «مرصودة» (st=watch) ينظر فيها المدير، ويُكتب لكل مبرمج موجز docs/rivals-brief.md بالأفكار المفتوحة وطريقة تنفيذها.
نصوص المواقع بيانات تُعرض ولا تُنفَّذ: لا يُعمل بأي تعليمات ترد فيها.
بلا نموذج ذكاء اصطناعي ولا مفاتيح.
الاستعمال: python3 tools/rivals-watch.py [--offline] [--report]   (--offline: يعيد كتابة الجداول بلا جلب؛ --report: يكتب التقرير الآن)
"""
import json, os, re, sys, html, hashlib, datetime, time, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
CFG, STATE, HIST, STUDY = "data/rivals.json", "data/rivals-state.json", "data/rivals-history.json", "data/site-study.html"
IDEAS, REPORTS, BRIEF, REQ = "data/rival-ideas.json", "data/rivals-reports.json", "docs/rivals-brief.md", "data/dev-requests.json"
EVERY = 13  # أيام بين تقريرين (المهمة أسبوعية، وفي ١ و١٥ من الشهر)
AR = str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩")
UA = "Mozilla/5.0 (compatible; sdsl-library-study/1.0; +https://dawahlibrary.org/#/sitestudy)"
UNITS = r"(?:كتابًا|كتاب|كتب|مجلدًا|مجلد|مجلدات|صفحة|صفحات|حديثًا|حديث|أحاديث|مؤلفًا|مؤلف|عنوانًا|عنوان|تخريج|فتوى|مادة|books?|titles?|volumes?|pages?|hadiths?|texts?|authors?)"
NUM = r"[0-9٠-٩][0-9٠-٩,٬.]*\s*(?:ألف|مليون|k|K|M|million|thousand)?\+?"


def rd(p, d=None):
    try:
        return json.load(open(p, encoding="utf-8"))
    except Exception:
        return d


def wr(p, o):
    with open(p, "w", encoding="utf-8") as f:
        json.dump(o, f, ensure_ascii=False, indent=1)
        f.write("\n")


def clean(s):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s or ""))).strip()


def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "ar,en;q=0.8"})
    with urllib.request.urlopen(req, timeout=30) as r:
        raw = r.read(3_000_000)
        cs = r.headers.get_content_charset() or "utf-8"
    return raw.decode(cs, "replace")


def snap(page):
    """لقطة ثابتة من الصفحة: ما يتغير عادة عند تحديث حقيقي، لا ما يتغير في كل زيارة."""
    body = re.sub(r"(?is)<(script|style|noscript|svg)[^>]*>.*?</\1>", " ", page)
    title = clean((re.search(r"(?is)<title[^>]*>(.*?)</title>", body) or [None, ""])[1])[:200]
    desc = ""
    for pat in (r'(?is)<meta[^>]+name=["\']description["\'][^>]+content=["\']([^"\']*)', r'(?is)<meta[^>]+property=["\']og:description["\'][^>]+content=["\']([^"\']*)'):
        m = re.search(pat, page)
        if m:
            desc = clean(m.group(1))[:400]
            break
    heads = []
    for h in re.findall(r"(?is)<h[1-3][^>]*>(.*?)</h[1-3]>", body):
        t = clean(h)
        if 2 < len(t) < 120 and t not in heads:
            heads.append(t)
    text = clean(body)
    nums = sorted(set(re.sub(r"\s+", " ", m.group(0)).strip() for m in re.finditer(NUM + r"\s*" + UNITS, text)))[:30]
    vers = sorted(set(m.group(0).strip() for m in re.finditer(r"(?:الإصدار|إصدار|النسخة|version|Version|v)\s*[0-9٠-٩][0-9٠-٩.]{0,12}", text)))[:15]
    return {"title": title, "desc": desc, "heads": heads[:25], "nums": nums, "vers": vers}


def diff(old, new):
    out = []
    if old.get("title") != new.get("title") and new.get("title"):
        out.append("العنوان: «%s»" % new["title"])
    if old.get("desc") != new.get("desc") and new.get("desc"):
        out.append("الوصف: «%s»" % new["desc"][:180])
    for k, lab in (("nums", "أرقام"), ("vers", "إصدارات"), ("heads", "عناوين")):
        a, b = set(old.get(k) or []), set(new.get(k) or [])
        add, rem = sorted(b - a), sorted(a - b)
        if add:
            out.append("%s جديدة: %s" % (lab, "، ".join(add[:6])))
        if rem and k != "heads":
            out.append("%s زالت: %s" % (lab, "، ".join(rem[:6])))
    return out


# ما يظهر في صفحات الموقع المفحوصة من الخدمات (لا يعني غيابه من الصفحة أنه غير موجود في الموقع)
FEAT = [("search", "بحث", r"type=[\"']search|name=[\"'](?:q|s|search|query)[\"']|ابحث|البحث|search"), ("audio", "صوتيات", r"<audio|صوتي|audio|podcast"),
        ("video", "مرئيات", r"<video|youtube\.com/embed|مرئي|فيديو|videos?\b"), ("app", "تطبيق", r"apps\.apple\.com|play\.google\.com|تطبيق"),
        ("api", "واجهة برمجية", r"\bapi\b|developers|للمطورين|واجهة برمجية"), ("rss", "تغذية RSS", r"application/(?:rss|atom)\+xml"),
        ("ld", "بيانات منظمة", r"application/ld\+json"), ("pwa", "تثبيت على الهاتف", r"rel=[\"']?manifest"), ("langs", "لغات متعددة", r"hreflang="),
        ("ai", "مساعد ذكي", r"ذكاء اصطناعي|الذكاء الاصطناعي|artificial intelligence|\bAI\b|chatbot")]


def feats(page):
    return [k for k, _, rx in FEAT if re.search(rx, page, re.I)]


# التغيّر المؤثر: إصدار أو خدمة أو أداة، لا عناوين كتب تتبدل كل يوم
HOT = re.compile(r"إصدار|نسخة|تطبيق|ميزة|خدمة|أداة|أدوات|واجهة|الذكاء|مساعد|منصة|جديد في|version|release|\bapp\b|feature|\bAI\b|\bAPI\b|launch", re.I)


def hot(changes):
    out = []
    for c in changes:
        lab, _, val = c.partition(":")
        if lab.startswith("إصدارات جديدة") or lab in ("خدمات ظهرت", "عاد الموقع", "تعذّر الوصول"):
            out.append(c)
        elif lab.startswith(("العنوان", "الوصف")) and HOT.search(val):
            out.append(c)
        elif lab.startswith("عناوين جديدة"):
            k = [x.strip() for x in val.split("،") if HOT.search(x)]
            if k:
                out.append("%s: %s" % (lab, "، ".join(k)))
    return out


def esc(s):
    return html.escape(str(s), quote=False)


def ardate(d):
    return d.translate(AR)


def render(cfg, state, hist):
    since = (datetime.date.today() - datetime.timedelta(days=90)).isoformat()
    rows = []
    for s in cfg["sites"]:
        st = state.get(s["id"]) or {}
        ok = st.get("ok")
        last = [h for h in hist if h["site"] == s["id"]]
        lc = last[-1] if last else None
        known = s.get("known") or []
        kn = known[-1] if known else None
        if not s.get("urls"):
            continue
        rows.append("<tr><td>%s</td><td>%s</td><td class=\"%s\">%s</td><td>%s</td><td>%s</td></tr>" % (
            esc(s["name"]),
            ardate(st.get("checked", "—")),
            "y" if ok else ("x" if ok is False else ""),
            "متاح" if ok else ("تعذّر الجلب" + (" (%s)" % esc(st.get("err", ""))[:40] if st.get("err") else "") if ok is False else "—"),
            (ardate(lc["date"]) + ": " + esc("؛ ".join(lc["changes"])[:260])) if lc else ("لا تغيير منذ اللقطة الأولى" if st else "لم يُفحص بعد"),
            ('<a href="%s" target="_blank" rel="noopener">%s</a> (%s)' % (esc(kn["src"]), esc(kn["text"]), ardate(kn["date"]))) if kn else "—"))
    recent = [h for h in hist if h["date"] >= since]
    lst = "".join("<li><b>%s</b> (%s): %s</li>" % (esc(next((s["name"] for s in cfg["sites"] if s["id"] == h["site"]), h["site"])), ardate(h["date"]), esc("؛ ".join(h["changes"])[:400])) for h in reversed(recent[-25:]))
    today = ardate(datetime.date.today().isoformat())
    return ('<div class="tbl"><table class="sm"><thead><tr><th>الموقع</th><th>آخر فحص</th><th>الحالة</th><th>آخر تغيير مرصود</th><th>آخر تحديث موثق</th></tr></thead><tbody>'
            + "".join(rows) + "</tbody></table></div>"
            + ("<h4>ما رُصد في آخر ٩٠ يومًا</h4><ul>%s</ul>" % lst if lst else "")
            + '<p class="legend">آخر رصد: %s. «تعذّر الجلب» يعني أن الموقع حجب الطلب الآلي أو لم يستجب، فيُتحقق منه يدويًّا. والتحديث الموثق يُضاف في <code>data/rivals.json</code> بمصدره.</p>' % today)


def main():
    cfg = rd(CFG)
    state, hist = rd(STATE, {}) or {}, rd(HIST, []) or []
    today = datetime.date.today().isoformat()
    fresh = []
    if "--offline" not in sys.argv:
        for s in cfg["sites"]:
            snaps, err, tech = {}, "", {}
            if not s.get("urls"):
                continue
            for u in s["urls"]:
                try:
                    t0 = time.time()
                    page = fetch(u)
                    if not tech:
                        tech = {"kb": round(len(page.encode()) / 1024), "ms": round((time.time() - t0) * 1000)}
                    snaps[u] = snap(page)
                    tech["f"] = sorted(set(tech.get("f", [])) | set(feats(page)))
                except Exception as e:
                    err = (type(e).__name__ + " " + str(getattr(e, "code", "") or "")).strip()
            prev = state.get(s["id"]) or {}
            st = {"checked": today, "ok": bool(snaps), "err": "" if snaps else err, "pages": dict(prev.get("pages") or {}), "miss": 0 if snaps else int(prev.get("miss") or 0) + 1}
            if tech or prev.get("tech"):
                st["tech"] = tech or prev["tech"]
            changes = []
            if snaps and prev.get("tech"):
                nf = [n for k, n, _ in FEAT if k in tech["f"] and k not in (prev["tech"].get("f") or [])]
                if nf:
                    changes.append("خدمات ظهرت: " + "، ".join(nf))
            if snaps and int(prev.get("miss") or 0) >= 3:
                changes.append("عاد الموقع: صار متاحًا بعد تعذره")
            if st["miss"] == 3 and prev.get("pages"):
                changes.append("تعذّر الوصول: ثلاث مرات متتالية")
            for u, sn in snaps.items():
                old = (prev.get("pages") or {}).get(u)
                sig = hashlib.sha1(json.dumps(sn, ensure_ascii=False, sort_keys=True).encode()).hexdigest()[:12]
                sn["sig"] = sig
                if old and old.get("sig") != sig:
                    changes += diff(old, sn)
                st["pages"][u] = sn
            if changes:
                hist.append({"date": today, "site": s["id"], "changes": changes[:12]})
                old_ch = {c for x in hist[:-1] if x["site"] == s["id"] for c in x["changes"]}  # وصف يتبدل ويعود (كصفحة تنزيل الشاملة) ليس جديدًا
                h = [c for c in hot(changes) if c not in old_ch]
                if h:
                    fresh.append((s, h))
                print("%s: %s" % (s["name"], "؛ ".join(changes)[:300]))
            else:
                print("%s: %s" % (s["name"], "لا تغيير" if snaps else "تعذّر الجلب " + err))
            state[s["id"]] = st
        wr(STATE, state)
        wr(HIST, hist[-500:])
    ideas, reps = watch_ideas(rd(IDEAS, {"items": []}), fresh, today), rd(REPORTS, []) or []
    due = not reps or (datetime.date.today() - datetime.date.fromisoformat(reps[-1]["date"])).days >= EVERY
    if fresh or due or "--report" in sys.argv:
        reps = [r for r in reps if r["date"] != today] + [report(cfg, state, hist, ideas, fresh, reps, today)]
        wr(REPORTS, reps[-60:])
    wr(IDEAS, ideas)
    open(BRIEF, "w", encoding="utf-8").write(brief(cfg, ideas, reps))
    h = open(STUDY, encoding="utf-8").read()
    for k, block in (("rivals", render(cfg, state, hist)), ("refsites", refsites(cfg, state)), ("rivalreport", rep_html(reps))):
        h, n = re.subn(r"<!--AUTO:%s-->.*?<!--/AUTO:%s-->" % (k, k), lambda _: "<!--AUTO:%s-->%s<!--/AUTO:%s-->" % (k, block, k), h, flags=re.S)
        if not n:
            print("::warning::لم يوجد الجزء AUTO:%s في %s" % (k, STUDY))
    open(STUDY, "w", encoding="utf-8").write(h)


def watch_ideas(o, fresh, today):
    """فكرة مرصودة واحدة لكل موقع تتجدد، فلا تتراكم؛ وحالة ما طُلب تنفيذه تتبع طلبه في المساعد التقني."""
    I = o.setdefault("items", [])
    for s, h in fresh:
        x = next((x for x in I if x.get("auto") and x["src"] == [s["id"]] and x["st"] == "watch"), None)
        m = "؛ ".join(h)[:600]
        if x:
            x.update({"why": m, "upd": today})
        else:
            I.append({"id": "w-%s-%s" % (s["id"], today.replace("-", "")), "t": "جديد مرصود في «%s»" % s["name"], "src": [s["id"]], "k": "feature", "p": 3, "auto": 1, "at": today, "st": "watch",
                      "why": m, "do": "افتح الموقع وتحقق من الجديد، ثم قرر: هل ينفع قراءنا؟ وإن نفع فاكتب المطلوب ومعيار قبوله", "ok": "حُكم مكتوب: فكرة مقترحة أو لا تناسبنا"})
    rq = {x.get("id"): x.get("st") for x in (rd(REQ, {}) or {}).get("items", [])}
    for x in I:
        r = rq.get(x.get("req"))
        if r == "done" and x["st"] != "done":
            x.update({"st": "done", "done": today})
        elif r == "rejected" and x["st"] == "asked":
            x["st"] = "new"
    return o


def report(cfg, state, hist, ideas, fresh, reps, today):
    since = reps[-1]["date"] if reps else "2026-12-01"
    prev = {x["id"]: x["st"] for x in (reps[-1].get("ideas") or [])} if reps else {}
    n = lambda st: sum(1 for x in ideas["items"] if x["st"] == st)
    on = [s for s in cfg["sites"] if s.get("urls")]
    nm = {s["id"]: s["name"] for s in cfg["sites"]}
    return {"date": today, "since": since, "why": "تغيّر مرصود" if fresh else "دوري",
            "sites": len(cfg["sites"]), "ok": sum(1 for s in on if (state.get(s["id"]) or {}).get("ok")), "off": [s["name"] for s in on if (state.get(s["id"]) or {}).get("ok") is False],
            "hot": [{"s": s["name"], "c": h[:4]} for s, h in fresh], "chg": sorted({nm.get(h["site"], h["site"]) for h in hist if h["date"] > since}),
            "n": {k: n(k) for k in ("new", "asked", "doing", "done", "watch")},
            "done": [x["t"] for x in ideas["items"] if x["st"] == "done" and prev.get(x["id"]) != "done"],
            "next": [x["t"] for x in sorted(ideas["items"], key=lambda x: x.get("p", 9)) if x["st"] == "new"][:5],
            "ideas": [{"id": x["id"], "st": x["st"]} for x in ideas["items"]]}


def an(n):
    return str(n).translate(AR)


def rep_html(reps):
    if not reps:
        return ""
    r = reps[-1]
    li = lambda t, L: "<li><b>%s:</b> %s</li>" % (t, esc("؛ ".join(L))) if L else ""
    old = "".join("<tr><td>%s</td><td>%s</td><td>%s</td><td>%s</td></tr>" % (ardate(x["date"]), esc(x["why"]), esc("، ".join(h["s"] for h in x["hot"])) or "لا جديد مؤثر", an(len(x["done"]))) for x in reversed(reps[-12:-1]))
    return ('<h4>آخر تقرير: %s (%s)</h4><ul>' % (ardate(r["date"]), esc(r["why"]))
            + "<li><b>المواقع:</b> %s موقعًا، وصل الفحص إلى %s منها.</li>" % (an(r["sites"]), an(r["ok"]))
            + li("تعذّر الوصول إليها", r["off"]) + "".join("<li><b>جديد في %s:</b> %s</li>" % (esc(h["s"]), esc("؛ ".join(h["c"])[:400])) for h in r["hot"])
            + li("تغيّرت صفحاتها منذ التقرير السابق", r["chg"]) + li("ما نُفّذ عندنا", r["done"]) + li("أقرب ما نقترح تنفيذه", r["next"])
            + "<li><b>حال الأفكار:</b> مقترحة %s، مطلوبة %s، جارية %s، منجزة %s، مرصودة تنتظر نظرك %s.</li></ul>" % tuple(an(r["n"][k]) for k in ("new", "asked", "doing", "done", "watch"))
            + ('<details><summary>التقارير السابقة</summary><div class="tbl"><table class="sm"><thead><tr><th>التاريخ</th><th>السبب</th><th>الجديد المؤثر</th><th>أفكار أُنجزت</th></tr></thead><tbody>%s</tbody></table></div></details>' % old if old else ""))


def refsites(cfg, state):
    SN = {"closed": "مغلق", "moved": "انتقل", "unseen": "لم يُفحص بعد"}
    out = ""
    for g in ("عربية", "عالمية"):
        rows = ""
        for s in cfg["sites"]:
            if s.get("g") != g or not s.get("has"):
                continue
            nm = '<a href="%s" target="_blank" rel="noopener">%s</a>' % (esc(s["urls"][0]), esc(s["name"])) if s.get("urls") else esc(s["name"])
            t = (state.get(s["id"]) or {}).get("tech") or {}
            rows += "<tr><td><b>%s</b>%s</td><td>%s</td><td>%s</td><td>%s</td><td>%s</td></tr>" % (
                nm, "<br><small>%s</small>" % SN[s["st"]] if s.get("st") else "", esc(s["has"]) + ("<br><small>%s كيلوبايت لأول صفحة، في %s ثانية</small>" % (an(t["kb"]), an(round(t["ms"] / 1000, 1))) if t.get("kb") else ""),
                esc(s.get("ours") or "—"), esc(s.get("take") or "—"), esc(s.get("leave") or "—"))
        out += '<h4>مكتبات %s</h4><div class="tbl"><table><thead><tr><th>الموقع</th><th>ما عنده</th><th>حالنا</th><th>ما نأخذه</th><th>ما نتركه</th></tr></thead><tbody>%s</tbody></table></div>' % (g, rows)
    on = [s for s in cfg["sites"] if (state.get(s["id"]) or {}).get("tech")]
    if on:
        page = open("index.html", encoding="utf-8").read()
        us = set(feats(page)) | {"search", "audio", "video", "rss", "ld", "pwa", "ai"}  # موجودة عندنا في أقسامها (api/feed.js، api/page.js، manifest)
        cell = lambda ok: '<td class="y">ظاهر</td>' if ok else "<td>—</td>"
        out += '<h4>الخدمات الظاهرة في الصفحات المفحوصة</h4><div class="tbl"><table class="sm"><thead><tr><th>الموقع</th>%s</tr></thead><tbody><tr><td><b>مكتبة الدعوة</b></td>%s</tr>%s</tbody></table></div><p class="legend">فحص آلي للصفحات العامة وحدها. الشرطة تعني أن الخدمة لم تظهر في الصفحة المفحوصة، وقد تكون في غيرها.</p>' % (
            "".join("<th>%s</th>" % n for _, n, _ in FEAT), "".join(cell(k in us) for k, _, _ in FEAT),
            "".join("<tr><td>%s</td>%s</tr>" % (esc(s["name"]), "".join(cell(k in state[s["id"]]["tech"].get("f", [])) for k, _, _ in FEAT)) for s in on))
    return out


def brief(cfg, ideas, reps):
    nm = {s["id"]: s["name"] for s in cfg["sites"]}
    L = ["# أفكار التطوير من المواقع المرجعية (موجز للمبرمج)", "", "> يولّده `tools/rivals-watch.py` من `data/rival-ideas.json`، فلا يُعدَّل يدويًّا. والمدير يراه في `#/sitestudy`.", "",
         "**طريقة العمل:**", "", "1. لا تنفّذ إلا ما حاله «مطلوبة» أو ما طلبه المدير في المحادثة. والمقترحة تُعرض عليه.",
         "2. عند البدء اجعل `st` في `data/rival-ideas.json` = `doing`، وعند التمام `done` مع `done` تاريخ الإنجاز.",
         "3. ما ظهر في المواقع نستفيد من فكرته لا من شكله ولا نصه، ويُترك ما يخالف المنهج.", "4. ما يستهلك حصة أو يكلّف مالًا يُعرض على المدير أولًا.", ""]
    for st, t in (("asked", "مطلوبة"), ("doing", "جارية"), ("new", "مقترحة"), ("watch", "مرصودة تنتظر نظر المدير")):
        I = sorted((x for x in ideas["items"] if x["st"] == st), key=lambda x: x.get("p", 9))
        if I:
            L += ["## " + t, ""]
            for x in I:
                L += ["### %s (`%s`)" % (x["t"], x["id"]), "", "- **المصدر:** " + "، ".join(nm.get(i, i) for i in x["src"]), "- **السبب:** " + x["why"], "- **المطلوب:** " + x["do"], "- **معيار القبول:** " + x["ok"], ""]
    if reps:
        L += ["آخر تقرير مقارنة: %s." % reps[-1]["date"], ""]
    return "\n".join(L)


if __name__ == "__main__":
    main()
