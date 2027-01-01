#!/usr/bin/env python3
"""موجز يومي واحد للمدير بكل أعمال الموقع (طلب المدير ٢٨ ديسمبر ٢٠٢٦) بدل رسائل GitHub الكثيرة. docs/daily-brief.md
يجمع آخر ٢٤ ساعة: حال النشر، وما أُضيف وصُحح (من سجل الإيداعات ونبض الأقسام)، والأعطال القائمة وحدها:
العطل القائم = آخر تشغيلة مكتملة للمهمة فاشلة. وما فشل ثم نجح بعده لا يُذكر، ولا يُعد الإلغاء ولا التخطي فشلًا.
يُرسل بـ tools/notify.py (تليجرام والجرس)، وبالبريد إن وُجد السران RESEND_API_KEY وBRIEF_EMAIL (العنوان لا يُكتب في المستودع).
  python3 tools/daily-brief.py [--dry] [--hours 24]"""
import collections, datetime as D, importlib.util, json, os, re, subprocess, sys, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REPO = os.environ.get("GITHUB_REPOSITORY") or "dawah-library/sdsl-library"
AR = str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩")
n_ = lambda x: str(x).translate(AR)
BAD = {"failure", "timed_out", "startup_failure"}
# ما يعني المدير من سجل الإيداعات: (العنوان، النمط). يُعد عدد الجولات لا تفاصيلها
WORK = [("تحويل الكتب المصورة وتدقيقها", r"^تحويل كتب مصورة|^تدقيق الكتب"), ("تجهيز كتب جديدة", r"^تجهيز|^ترقية مصورات|^تسجيل كتب|^استيراد كتاب|^إضافة كتاب"),
        ("تشكيل النصوص والأحاديث", r"^تشكيل"), ("التسجيل الصوتي", r"^تسجيل معنى|^مراجعة تشكيل ما يُسجَّل"), ("شرح السنة", r"^رحلة شرح السنة|^شرح السنة"), ("الموسوعات والآثار", r"^الموسوعات|^موسوعة|^تغذية الموسوعات|^إثراء"),
        ("الشبهات والردود", r"شبهات|الشبهات"), ("المقالات والمنشورات", r"^منشورات|^استيراد مقالات|صوت السلف|^الركن الإخباري"),
        ("التنسيق والفهارس", r"^التنسيق|^تنظيف|فهرس|الفهرس"), ("الطلائع والبداية", r"الطلائع|البداية|تحت العشرين"), ("تعديلات الإدارة", r"^إدارة المواد|^سجل التعديلات")]


def api(path):
    q = urllib.request.Request("https://api.github.com/repos/%s/%s" % (REPO, path), headers={"Authorization": "Bearer " + (os.environ.get("GH_TOKEN") or ""), "Accept": "application/vnd.github+json", "User-Agent": "sdsl-bot"})
    return json.load(urllib.request.urlopen(q, timeout=40))


def runs(since, now, get=api):
    """كل التشغيلات في المدة؛ تُقسم أربع نوافذ لأن الواجهة لا تعيد أكثر من ألف في الطلب الواحد."""
    out, step = {}, (now - since) / 4
    f = lambda t: t.strftime("%Y-%m-%dT%H:%M:%SZ")
    for i in range(4):
        for p in range(1, 11):
            r = get("actions/runs?per_page=100&page=%d&created=%s..%s" % (p, f(since + step * i), f(since + step * (i + 1)))).get("workflow_runs") or []
            for x in r: out[x["id"]] = x
            if len(r) < 100: break
    return list(out.values())


def standing(rs):
    """الأعطال القائمة: آخر تشغيلة مكتملة لكل مهمة، ويُستبعد المؤقت (tmp-) وفحوص الفروع."""
    last = {}
    for r in sorted(rs, key=lambda r: r["created_at"]):
        if r["conclusion"] in BAD or r["conclusion"] == "success":
            if r.get("event") != "pull_request": last[r["path"].split("/")[-1]] = r
    return sorted((r for f, r in last.items() if r["conclusion"] in BAD and not f.startswith("tmp-")), key=lambda r: r["name"])


def works(subjects):
    c = collections.Counter()
    for s in subjects:
        for name, rx in WORK:
            if re.search(rx, s): c[name] += 1; break
    return c.most_common()


def growth(pulse, now):
    """زيادة كل قسم في يوم آخر نبض، ولا يُذكر نبض أقدم من أمس."""
    out, day = [], pulse.get("at") or ""
    if day < (now - D.timedelta(days=1)).strftime("%Y-%m-%d"): return out
    for i in pulse.get("items") or []:
        h = [x for x in i.get("hist") or [] if x[0] < day]
        if h and i.get("c", 0) > h[-1][1]: out.append("%s: +%s (صار %s)" % (i["n"], n_(i["c"] - h[-1][1]), n_(i["c"])))
    return out


def deploy(rs, live, now):
    d = sorted((r for r in rs if r["path"].endswith("cf-deploy.yml")), key=lambda r: r["created_at"])
    ok = [r for r in d if r["conclusion"] == "success"]; bad = 0
    for r in reversed(d):
        if r["conclusion"] == "success": break
        bad += r["conclusion"] in BAD
    at = (live or {}).get("at") or ""
    # الموقع الحي أحدث من بدء آخر محاولة فاشلة: النشر سليم وإن بقيت تشغيلته في الفحص الأخير
    fails = [r["created_at"] for r in d if r["conclusion"] in BAD]; healed = bool(bad and at > max(fails) and any(r["status"] == "in_progress" for r in d if r["created_at"] > max(fails)))
    if healed: bad = 0
    h = (now - D.datetime.strptime(at, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=D.timezone.utc)).total_seconds() / 3600 if at else None
    age = "" if h is None else "، وآخر نشر قبل %s" % ("أقل من ساعة" if h < 1 else n_(round(h)) + " ساعة")
    if bad: return "🔴 النشر متعثر (المحاولات الفاشلة منذ آخر نجاح: %s)%s" % (n_(bad), age)
    return ("🟢 الموقع يُنشر بانتظام (مرات النشر: %s)%s" % (n_(len(ok) + healed), age)) if ok or healed else "🟡 لم يُنشر جديد في هذه المدة" + age


def compose(rs, subjects, pulse, live, now):
    L = ["<b>🌙 موجز المكتبة</b>", "", deploy(rs, live, now)]
    g = growth(pulse, now)
    if g: L += ["", "<b>الجديد</b>"] + ["• " + x for x in g[:6]]
    w = works(subjects)
    if w: L += ["", "<b>ما عملت فيه المهام</b>"] + ["• %s (%s)" % (a, n_(b)) for a, b in w[:7]]
    s = standing(rs)
    if not L[2].startswith("🔴"): s = [r for r in s if not r["path"].endswith("cf-deploy.yml")]  # لا يناقض سطر النشر
    esc = lambda t: t.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
    L += ["", "<b>⚠️ أعطال قائمة (%s)</b>" % n_(len(s))] + ["• " + esc(r["name"]) for r in s[:8]] if s else ["", "✅ لا أعطال قائمة"]
    if len(s) > 8: L.append("• وغيرها %s" % n_(len(s) - 8))
    c = collections.Counter(r["conclusion"] for r in rs)
    L += ["", "المهام: %s ناجحة، و%s فاشلة، و%s ألغيت لأن أحدث منها حلّ محلها أو أُوقفت." % (n_(c["success"]), n_(sum(c[b] for b in BAD)), n_(c["cancelled"]))]
    return "\n".join(L)


def mail(text):
    k, to = os.environ.get("RESEND_API_KEY"), os.environ.get("BRIEF_EMAIL")
    if not (k and to): print("البريد: غير مفعّل (يحتاج RESEND_API_KEY وBRIEF_EMAIL)"); return
    b = {"from": os.environ.get("MAIL_FROM") or "مكتبة الدعوة السلفية الرقمية <noreply@dawahlibrary.org>", "to": to, "subject": "موجز المكتبة اليومي",
         "html": '<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;line-height:1.9;max-width:560px;margin:auto">%s</div>' % text.replace("\n", "<br>")}
    try:
        urllib.request.urlopen(urllib.request.Request("https://api.resend.com/emails", data=json.dumps(b).encode(), headers={"Authorization": "Bearer " + k, "Content-Type": "application/json", "User-Agent": "sdsl-bot"}), timeout=30); print("البريد: أُرسل")
    except Exception as e: print("::warning::تعذر البريد:", type(e).__name__, getattr(e, "code", ""))


def main():
    a = sys.argv[1:]; H = int(a[a.index("--hours") + 1]) if "--hours" in a else 24
    now = D.datetime.now(D.timezone.utc); since = now - D.timedelta(hours=H)
    rs = runs(since, now)
    subj = subprocess.run(["git", "-C", ROOT, "log", "--since=" + since.isoformat(), "--format=%s"], capture_output=True, text=True).stdout.splitlines()
    pulse = json.load(open(os.path.join(ROOT, "data/pulse.json"), encoding="utf-8"))
    try: live = json.load(urllib.request.urlopen(urllib.request.Request("https://dawahlibrary.org/deploy.json", headers={"User-Agent": "Mozilla/5.0 sdsl-bot"}), timeout=20))
    except Exception: live = None
    t = compose(rs, subj, pulse, live, now); print(t)
    if "--dry" in a: return
    s = importlib.util.spec_from_file_location("notify", os.path.join(ROOT, "tools/notify.py")); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); m.send(t); mail(t)


if __name__ == "__main__": main()
