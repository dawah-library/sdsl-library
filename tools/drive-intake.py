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

ORD = {"الأول": 1, "الثاني": 2, "الثالث": 3, "الرابع": 4, "الخامس": 5, "السادس": 6, "السابع": 7, "الثامن": 8, "التاسع": 9, "العاشر": 10,
       "الحادي عشر": 11, "الثاني عشر": 12, "الثالث عشر": 13, "الرابع عشر": 14, "الخامس عشر": 15, "السادس عشر": 16, "السابع عشر": 17,
       "الثامن عشر": 18, "التاسع عشر": 19, "العشرون": 20}


def zip_volumes(zpath, outdir):
    """يفك ملف zip فيه أجزاء PDF لكتاب واحد: يعيد [(رقم الجزء، مسار PDF)] مرتبة. رقم الجزء من «الجزء <ترتيبي>» أو من أول رقم في الاسم؛ وإلا بترتيب الأسماء."""
    import re, zipfile
    z = zipfile.ZipFile(zpath); names = [n for n in z.namelist() if n.lower().endswith(".pdf") and not n.startswith("__MACOSX")]
    rows = []
    for n in names:
        b = os.path.basename(n); m = re.search(r"الجزء\s+(.+?)\.pdf$", b)
        v = ORD.get(m.group(1).strip()) if m else None
        if v is None:
            d = re.findall(r"\d+", b); v = int(d[-1]) if d else None
        rows.append((v, n))
    if any(v is None for v, _ in rows) or len({v for v, _ in rows}) != len(rows):
        rows = [(i + 1, n) for i, (_, n) in enumerate(sorted(rows, key=lambda r: r[1]))]
    out = []
    for v, n in sorted(rows, key=lambda r: r[0]):
        dest = os.path.join(outdir, "zipvol-%02d.pdf" % v)
        with z.open(n) as src, open(dest, "wb") as o:
            while True:
                b = src.read(1 << 20)
                if not b: break
                o.write(b)
        out.append((v, dest))
    return out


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
    # التشغيل اليدوي بمدخل drive_url (طلب المدير في المحادثة): الرابط في متغير بيئة مُقنَّع في السجل، لا في المستودع ولا في الصندوق
    url = os.environ.get("DRIVE_URL", "").strip()
    if not url:
        su = direct_url(base + ".drive.txt")
        if not su: fail(base, "تعذر الوصول إلى رابط Drive المحفوظ في صندوق الموقع.")
        url = urllib.request.urlopen(su, timeout=60).read().decode("utf-8").strip()
    os.makedirs(IS.PDFDIR, exist_ok=True)
    dest = os.path.join(IS.PDFDIR, base + ".pdf")
    try:
        _, nbytes = download(url, dest, allow_zip=True)
    except DriveError as e:
        fail(base, str(e))
    if open(dest, "rb").read(2) == b"PK":  # ملف zip فيه أجزاء كتاب واحد: كل جزء كتاب في مجموعة واحدة
        vols = zip_volumes(dest, IS.PDFDIR); os.remove(dest)
        if not vols: fail(base, "ملف zip لا يحوي ملفات PDF.")
        st = cfg.get("setTitle") or cfg.get("title") or base
        ids = []
        for v, vp in vols:
            bid = "%s-v%02d" % (base, v); final = os.path.join(IS.PDFDIR, bid + ".pdf"); os.replace(vp, final)
            cv = dict(cfg, set=cfg.get("set") or base, setTitle=st, vol=v, vols=len(vols), title="%s — ج %d" % (st, v))
            core(bid, cv, final); ids.append(bid)
        print("zip: %d جزءًا: %s" % (len(ids), ",".join(ids)))
        record(ids)
    else:
        core(base, cfg, dest, nbytes); record([base])
    for f in os.listdir(INBOX):
        if f.startswith(base + "."): os.remove(os.path.join(INBOX, f))


def record(ids):
    """معرّفات الكتب المسجلة (لتشغيل OCR عليها): قد تختلف عن اسم الطلب عند ملف zip."""
    open("/tmp/drive-ids.txt", "a", encoding="utf-8").write(" ".join(ids) + " ")


def core(base, cfg, dest, nbytes=0):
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
    if cfg.get("vtitle"):  # عنوان المجلد كما طُبع (مثل «المستوى الثاني») بدل «ج ٢»
        e["title"] = cfg["vtitle"]
    for k in ("printed", "pdfOffset"):  # ترقيم المطبوع يطابق صفحات المصورة (اختياري)
        if k in cfg: e[k] = cfg[k]
    e["source"] = cfg.get("source") or "رابط Google Drive من الإدارة — نسخة مصورة، النص قيد التحويل"
    cat["version"] = int(datetime.datetime.now().timestamp() * 1000)
    json.dump(cat, open(IS.CATP, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    if subprocess.run([sys.executable, os.path.join(ROOT, "tools", "r2-store.py"), base]).returncode != 0:
        fail(base, "تعذر رفع المصورة إلى R2؛ الكتاب مسجل مخفيًا ويُستكمل رفعه.")
    os.makedirs(os.path.join(ROOT, "prep-queue"), exist_ok=True)
    json.dump({"title": e["title"], "col": e["col"], "scan": 1, "source": e["source"], "n": n, "id": base, "ocr_done": 0, "sitepdf": True},
              open(os.path.join(ROOT, "prep-queue", base + ".json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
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
