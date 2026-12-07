#!/usr/bin/env python3
"""استقبال كتاب من رابط Google Drive (يضعه المشرف في نموذج «رفع وتحويل»).

النموذج يكتب drive-inbox/<base>.json (إعدادات الكتاب بلا الرابط) و<base>.ready، ويحفظ الرابط نفسه في صندوق الموقع الخاص
(Supabase inbox/<base>.drive.txt) فلا يظهر في المستودع العام. هذه المهمة:
  ١) تقرأ الرابط من الصندوق الخاص وتجلب الملف بلا حد المتصفح (tools/drive_fetch.py)
  ٢) تسجل الكتاب مخفيًا في الفهرس وتكتب شظية فارغة بعدد الصفحات (منطق intake-scan نفسه) وترفعه إلى R2
  ٣) تضيفه إلى prep-queue (sitepdf) ليبدأ OCR، والكتاب يبقى مخفيًا حتى تقرر الإدارة رفع الإخفاء
عند أي تعثر (رابط غير مشارك مثلًا) تُكتب رسالة واضحة في drive-inbox/<base>.err وإشعار تليجرام، ولا يُحذف شيء.
--plan يطبع JSON بالمعرّفات الجاهزة.   --one <id> يعالج كتابًا.
"""
import importlib.util, json, os, subprocess, sys, datetime
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
from drive_fetch import download, DriveError
from storeurl import direct_url
import urllib.request
INBOX = os.path.join(ROOT, "drive-inbox")
spec = importlib.util.spec_from_file_location("intake_scan", os.path.join(ROOT, "tools", "intake-scan.py"))
IS = importlib.util.module_from_spec(spec); spec.loader.exec_module(IS)


def plan():
    if not os.path.isdir(INBOX): return []
    return [f[:-6] for f in sorted(os.listdir(INBOX)) if f.endswith(".ready") and os.path.exists(os.path.join(INBOX, f[:-6] + ".json"))
            and not os.path.exists(os.path.join(INBOX, f[:-6] + ".err"))]


def fail(base, msg):
    print("::error::" + msg)
    open(os.path.join(INBOX, base + ".err"), "w", encoding="utf-8").write(msg)
    subprocess.run([sys.executable, os.path.join(ROOT, "tools", "notify.py"), "⚠️ <b>تعثّر جلب كتاب من رابط Drive</b>: %s" % msg[:300]])
    sys.exit(1)


def one(base):
    cfg = json.load(open(os.path.join(INBOX, base + ".json"), encoding="utf-8"))
    su = direct_url(base + ".drive.txt")
    if not su: fail(base, "تعذر الوصول إلى رابط Drive المحفوظ في صندوق الموقع.")
    url = urllib.request.urlopen(su, timeout=60).read().decode("utf-8").strip()
    os.makedirs(IS.PDFDIR, exist_ok=True)
    dest = os.path.join(IS.PDFDIR, base + ".pdf")
    try:
        _, nbytes = download(url, dest)
    except DriveError as e:
        fail(base, str(e))
    n = IS.pages_count(dest)
    if not n: fail(base, "الملف المجلوب لا يُقرأ كـ PDF سليم.")
    print("جُلب %d بايت، %d صفحة" % (nbytes, n))
    cat = json.load(open(IS.CATP, encoding="utf-8"))
    e = IS.register(cat, cfg, base, n)
    e["hidden"] = True; e["hw"] = "ocr"
    key = cfg.get("cont")
    if key:  # تكملة لعمل قائم اختاره المشرف صراحةً (لا ربط آلي): مثل volCont في الواجهة
        g = [b for b in cat["books"] if b.get("set") == key or (b["id"] == key and not b.get("set"))]
        if g and e["id"] != g[0]["id"]:
            base = g[0]
            if not base.get("set"):
                base.update({"set": base["id"], "setTitle": base["title"], "vol": 1})
            v = int(cfg.get("vol") or 0) or max([b.get("vol") or 1 for b in cat["books"] if b.get("set") == base["set"] and b["id"] != e["id"]] + [1]) + 1
            e.update({"set": base["set"], "setTitle": base["setTitle"], "vol": v, "cont": key, "title": "%s — ج %d" % (base["setTitle"], v)})
            for k in ("authorId", "topicId", "col"):
                if base.get(k): e[k] = base[k]
            vs = [b for b in cat["books"] if b.get("set") == base["set"]]
            for b in vs: b["vols"] = max(len(vs), max(int(x.get("vol") or 0) for x in vs), max(int(x.get("vols") or 0) for x in vs), int(cfg.get("vols") or 0))
    elif e.get("set") and e.get("vol"):
        e["title"] = "%s — ج %d" % (e["setTitle"], e["vol"])
    e["source"] = cfg.get("source") or "رابط Google Drive من الإدارة — نسخة مصورة، النص قيد التحويل"
    cat["version"] = int(datetime.datetime.now().timestamp() * 1000)
    json.dump(cat, open(IS.CATP, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    if subprocess.run([sys.executable, os.path.join(ROOT, "tools", "r2-store.py"), base]).returncode != 0:
        fail(base, "تعذر رفع المصورة إلى R2؛ الكتاب مسجل مخفيًا ويُستكمل رفعه.")
    os.makedirs(os.path.join(ROOT, "prep-queue"), exist_ok=True)
    json.dump({"title": e["title"], "col": e["col"], "scan": 1, "source": e["source"], "n": n, "id": base, "ocr_done": 0, "sitepdf": True},
              open(os.path.join(ROOT, "prep-queue", base + ".json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    for f in os.listdir(INBOX):
        if f.startswith(base + "."): os.remove(os.path.join(INBOX, f))
    print("اكتمل:", base, e["title"])


def dry(url):
    """اختبار الجلب فقط (بلا تسجيل ولا رفع ولا حفظ): للتحقق من الرابط والحجم وعدد الصفحات."""
    dest = "/tmp/drive-dry.pdf"
    try:
        _, nb = download(url, dest)
    except DriveError as e:
        print("فشل الجلب:", e); sys.exit(1)
    print("اختبار جاف ناجح: %d بايت (%.1f م.ب)، %d صفحة؛ لم يُسجَّل شيء" % (nb, nb / 1048576, IS.pages_count(dest)))
    os.remove(dest)


if __name__ == "__main__":
    a = sys.argv[1:]
    if a and a[0] == "--dry": dry(a[1]); sys.exit(0)
    if a and a[0] == "--plan": print(json.dumps(plan()))
    elif a and a[0] == "--one": one(a[1])
    else:
        for b in plan(): one(b)
