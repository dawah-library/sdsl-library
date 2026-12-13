#!/usr/bin/env python3
"""رصد تحديثات المواقع المقارنة في دراسة الموقع (#/sitestudy، القسم ٥د).

يقرأ data/rivals.json (المواقع وصفحاتها والتحديثات الموثقة يدويًّا)، ويجلب كل صفحة، ويلتقط منها:
العنوان والوصف، وعناوين الصفحة (h1–h3)، والأرقام المعلنة (كتاب، مجلد، صفحة، حديث…)، وأرقام الإصدارات.
ثم يقارنها بآخر لقطة (data/rivals-state.json)، ويسجل الفروق في data/rivals-history.json،
ويكتب جدول الرصد في الجزء <!--AUTO:rivals--> من data/site-study.html.
لا يغيّر جدول المقارنة نفسه: ما رُصد يراجعه المدير أو الوكيل ثم يُعدَّل الجدول بعد التحقق.
بلا نموذج ذكاء اصطناعي ولا مفاتيح.
الاستعمال: python3 tools/rivals-watch.py [--offline]   (--offline: يعيد كتابة الجدول من السجل بلا جلب)
"""
import json, os, re, sys, html, hashlib, datetime, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
CFG, STATE, HIST, STUDY = "data/rivals.json", "data/rivals-state.json", "data/rivals-history.json", "data/site-study.html"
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
    if "--offline" not in sys.argv:
        for s in cfg["sites"]:
            snaps, err = {}, ""
            for u in s["urls"]:
                try:
                    snaps[u] = snap(fetch(u))
                except Exception as e:
                    err = (type(e).__name__ + " " + str(getattr(e, "code", "") or "")).strip()
            prev = state.get(s["id"]) or {}
            st = {"checked": today, "ok": bool(snaps), "err": "" if snaps else err, "pages": dict(prev.get("pages") or {})}
            changes = []
            for u, sn in snaps.items():
                old = (prev.get("pages") or {}).get(u)
                sig = hashlib.sha1(json.dumps(sn, ensure_ascii=False, sort_keys=True).encode()).hexdigest()[:12]
                sn["sig"] = sig
                if old and old.get("sig") != sig:
                    changes += diff(old, sn)
                st["pages"][u] = sn
            if changes:
                hist.append({"date": today, "site": s["id"], "changes": changes[:12]})
                print("%s: %s" % (s["name"], "؛ ".join(changes)[:300]))
            else:
                print("%s: %s" % (s["name"], "لا تغيير" if snaps else "تعذّر الجلب " + err))
            state[s["id"]] = st
        wr(STATE, state)
        wr(HIST, hist[-500:])
    h = open(STUDY, encoding="utf-8").read()
    block = render(cfg, state, hist)
    h, n = re.subn(r"<!--AUTO:rivals-->.*?<!--/AUTO:rivals-->", lambda _: "<!--AUTO:rivals-->" + block + "<!--/AUTO:rivals-->", h, flags=re.S)
    if n:
        open(STUDY, "w", encoding="utf-8").write(h)
    else:
        print("::warning::لم يوجد الجزء AUTO:rivals في " + STUDY)


if __name__ == "__main__":
    main()
