#!/usr/bin/env python3
"""إشعار تليجرام من مهام GitHub Actions عبر الموقع (/api/notify) برمز OIDC — بلا مفاتيح في GitHub.
الاستعمال: python3 tools/notify.py "نص الرسالة (HTML بسيط)"  أو  --file tools/ocr-report.md "عنوان"
لا يُفشل المهمة أبدًا إن تعذر الإرسال."""
import json, os, sys, re, urllib.request

# الموقع خلف جدار Cloudflare يرفض توقيع urllib الافتراضي (خطأ 1010): ترويسة متصفح لكل الطلبات
_UA_OPENER = urllib.request.build_opener(); _UA_OPENER.addheaders = [("User-Agent", "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36 sdsl-bot")]; urllib.request.install_opener(_UA_OPENER)

SITE = os.environ.get("SITE_URL", "https://dawahlibrary.org").rstrip("/")


def esc(s): return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def ocr_brief(t):
    """ملخص قصير لتقرير التحويل: اسم كل كتاب ونتيجته فقط (دون أسماء النماذج وأخطاء الحصص وعدد إعادة القراءة)."""
    out = []
    for sec in re.split(r"(?m)^## ", t)[1:]:
        head, _, rest = sec.partition("\n")
        title = re.sub(r"\s*\([A-Za-z0-9_]{5,}\)\s*$", "", head).strip()
        title = re.sub(r"^(تدقيق|تحويل)\s+", "", title)
        m = re.search(r"مواضع شك:\s*(\d+)", rest); doubt = int(m.group(1)) if m else 0
        m = re.search(r"بقي دون مراجعة:\s*(\d+)", rest); left = int(m.group(1)) if m else 0
        line = "📘 " + esc(title) + (": ✅ اكتمل" if not doubt else ": ⚠️ يحتاج مراجعة %d موضع" % doubt)
        if left: line += " (بقي %d صفحة للتدقيق لاحقًا)" % left
        out.append(line)
    return "\n".join(out)


# وجهة الضغط على الإشعار في الجرس: ما كان خبرًا جديدًا يفتح الجديد في مكانه من الموقع، ولا يذهب إلى الإدارة؛
# وما يحتاج اعتمادًا أو تعثّرًا يبقى للإدارة (الافتراضي في الخادم). يمكن تمرير --url صريحًا.
_ROUTES = [
    (re.compile(r"تعثّر|تعثر"), None),
    (re.compile(r"الركن الإخباري|مجلة المكتبة"), "#/majalla"),
    (re.compile(r"استيراد مقالات صوت السلف|مقالات صوت السلف"), "#/articles?s=new"),
]


def route(text):
    for rx, url in _ROUTES:
        if rx.search(text or ""): return url
    return None


def book_ids(text):
    return re.findall(r"\(([A-Za-z0-9_\-]{4,})\)", text or "")


# سياسة المالك (43306697/43307643): إشعار واحد نهائي عند اكتمال خدمة على كتاب، لا إشعارات «بدء» ولا تقدم وسيط ولا تفاصيل أداء. التعثر الحقيقي يبقى.
_SKIP = re.compile(r"^\s*(⏳|<b>بدأ|بدأ)|^\s*✅ <b>[^<]*</b>:|بدأ التحويل|تعذّر: \d+")  # «✅ <b>اسم المهمة</b>: ...» إشعار تشغيل عام لا إتمام خدمة على كتاب (سياسة المالك 43306697)


def send(text, url=None):
    if _SKIP.search(text or "") and not re.search(r"تعثّر|تعثر", text or ""):
        print("notify skipped by policy (not a final completion)"); return
    try:
        u = os.environ["ACTIONS_ID_TOKEN_REQUEST_URL"] + "&audience=sdsl-library"
        tok = json.loads(urllib.request.urlopen(urllib.request.Request(u, headers={"Authorization": "bearer " + os.environ["ACTIONS_ID_TOKEN_REQUEST_TOKEN"]}), timeout=20).read())["value"]
        run = "%s/%s/actions/runs/%s" % (os.environ.get("GITHUB_SERVER_URL", "https://github.com"), os.environ.get("GITHUB_REPOSITORY", ""), os.environ.get("GITHUB_RUN_ID", ""))
        url = url or route(text)
        body = json.dumps({"text": text + '\n<a href="%s">التفاصيل</a>' % run, **({"url": url} if url else {})}).encode()
        r = urllib.request.Request(SITE + "/api/notify", data=body, method="POST", headers={"content-type": "application/json", "authorization": "Bearer " + tok, "x-auth": "oidc"})
        print("notify:", urllib.request.urlopen(r, timeout=20).read()[:120])
    except Exception as e:
        print("notify skipped:", e)


if __name__ == "__main__":
    a = sys.argv[1:]
    if a and a[0] == "--file":
        path, title = a[1], (a[2] if len(a) > 2 else "")
        t = open(path, encoding="utf-8").read() if os.path.exists(path) else ""
        if os.path.basename(path) == "ocr-report.md":
            ids = [m for m in re.findall(r"(?m)^## .*\(([A-Za-z0-9_]{5,})\)\s*$", t)]
            # كتاب واحد: يفتح في القارئ؛ عدة كتب: أحدث الكتب
            u = ("#/book/%s/1" % ids[0]) if len(ids) == 1 else ("#/library?s=new" if ids else None)
            send(("<b>" + esc(title) + "</b>\n" if title else "") + (ocr_brief(t) or "تم تحديث الكتب.")[:3300], u); sys.exit(0)
        t = re.sub(r"^# .*\n", "", t).strip()
        t = re.sub(r"^## (.*)$", lambda m: "<b>📘 " + esc(m.group(1)) + "</b>", esc(t), flags=re.M)
        send(("<b>" + esc(title) + "</b>\n" if title else "") + t[:3300])
    elif a:
        send(" ".join(a))
