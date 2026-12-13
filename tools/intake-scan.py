#!/usr/bin/env python3
"""استقبال الكتب المصورة الجديدة: الهيكل والغلاف أولًا بلا تحويل نصي (قرار المالك: تُدخل مصورة ثم يُحوَّل نصها رويدًا بأدوات مجانية).

يقرأ scan-inbox/<id>.json (إعدادات الكتاب: title, author أو authorId, topic, col, tags, set/setTitle/vol, source)
وملف الكتاب مقسمًا scan-inbox/<id>.partNNN مع scan-inbox/<id>.ready (عدد الأجزاء)، في:
  ١) يجمع الأجزاء إلى pdf/<id>.pdf (ملف تشغيل، لا يُحفظ في المستودع؛ المصورات للأعضاء فقط ولا تبقى عامة)
  ٢) يسجل الكتاب في data/catalog.json (col=dawah غالبًا) ويكتب شظية نص فارغة بعدد الصفحات في data/books/<id>.json
     فتظهر صفحاته «بلا نص بعد» بينما تعمل المصورة للأعضاء
  ٣) يرفع المصورة إلى مخزن R2 الخاص (book.pdf + صور الصفحات) عبر tools/r2-store.py فيصبح pdf="r2"
  ٤) يحذف ملفات الاستقبال من scan-inbox
الأغلفة المصغرة ترسمها مهمة covers.yml بعد اكتمال الرفع.

--plan            يطبع JSON بمعرّفات الكتب الجاهزة (كل ملفاتها مكتملة) لمصفوفة المهمة
--one <id>        يعالج كتابًا واحدًا (وضع مصفوفة الأجهزة)
"""
import json, os, re, subprocess, sys, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INBOX = os.path.join(ROOT, "scan-inbox")
PDFDIR = os.path.join(ROOT, "pdf")
DATA = os.path.join(ROOT, "data")
CATP = os.path.join(DATA, "catalog.json")


def norm(s):
    s = re.sub(r"[ً-ٰٟـ]", "", s or "")
    s = re.sub(r"[أإآٱ]", "ا", s).replace("ى", "ي").replace("ة", "ه")
    return re.sub(r"^(الشيخ|الدكتور|د\.?|دكتور)\s*", "", s.strip())


def new_author_id(cat):
    return "w" + str(max([0] + [int(a["id"][1:]) for a in cat["authors"] if re.fullmatch(r"w\d+", a["id"])]) + 1)


def pages_count(pdf):
    out = subprocess.run(["pdfinfo", pdf], capture_output=True, text=True).stdout
    for line in out.splitlines():
        if line.startswith("Pages:"):
            return int(line.split()[1])
    return 0


def ready_ids(only=None):
    """معرّفات الكتب المكتملة الرفع: cfg + ready + كل الأجزاء."""
    ids = []
    if not os.path.isdir(INBOX):
        return ids
    for f in sorted(os.listdir(INBOX)):
        if not f.endswith(".ready"):
            continue
        base = f[:-6]
        if only and base != only:
            continue
        if not os.path.exists(os.path.join(INBOX, base + ".json")):
            continue
        n = int((open(os.path.join(INBOX, f)).read().strip() or "0"))
        parts = [x for x in os.listdir(INBOX) if x.startswith(base + ".part")]
        if n and len(parts) == n:
            ids.append(base)
        else:
            print("أجزاء ناقصة:", base, len(parts), "من", n)
    return ids


def assemble(base):
    parts = sorted(x for x in os.listdir(INBOX) if x.startswith(base + ".part"))
    dest = os.path.join(PDFDIR, base + ".pdf")
    os.makedirs(PDFDIR, exist_ok=True)
    with open(dest, "wb") as out:
        for x in parts:
            with open(os.path.join(INBOX, x), "rb") as fh:
                out.write(fh.read())
    return dest


def register(cat, cfg, bid, n):
    """سجل الفهرس + الشظية الفارغة. يعيد السجل (جديدًا أو موجودًا)."""
    existing = next((b for b in cat["books"] if b["id"] == bid), None)
    if existing:
        entry = existing
    else:
        entry = {"id": bid, "title": re.sub(r"[‏‎‪-‮⁦-⁩]", "", cfg.get("title", "").strip()) or bid,
                 "type": "book", "col": cfg.get("col", "dawah"), "topicId": cfg.get("topic", "t19"),
                 "added": datetime.date.today().isoformat()}
        aid = cfg.get("authorId")
        if aid and any(a["id"] == aid for a in cat["authors"]):
            entry["authorId"] = aid
        elif cfg.get("author"):
            nm = cfg["author"].strip()
            hit = next((a for a in cat["authors"]
                        if norm(a["name"]) and (norm(a["name"]) in norm(nm) or norm(nm) in norm(a["name"]))), None)
            if hit:
                entry["authorId"] = hit["id"]
            else:
                aid = new_author_id(cat)
                cat["authors"].append({"id": aid, "name": nm, "col": entry["col"], "bio": "", "auto": True})
                entry["authorId"] = aid
        else:
            entry["authorId"] = "ta_mujtamin"
        if cfg.get("tags"):
            entry["tags"] = sorted(set(cfg["tags"]))
        if cfg.get("set"):
            entry.update({"set": cfg["set"], "setTitle": (cfg.get("setTitle") or entry["title"]).strip(),
                          "vol": int(cfg.get("vol") or 1)})
            if cfg.get("vols"):
                entry["vols"] = int(cfg["vols"])
        entry["source"] = cfg.get("source") or "نسخة مصورة، النص قيد التحويل"
        cat["books"].append(entry)
    entry["pdf"] = "pdf/%s.pdf" % bid  # مؤقت حتى يرفعه r2-store إلى المخزن
    entry["pdfOffset"] = 0
    shard = {"id": bid, "pages": [""] * n, "toc": [], "pl": ["ص %d" % (i + 1) for i in range(n)]}
    s = json.dumps(shard, ensure_ascii=False, separators=(",", ":"))
    with open(os.path.join(DATA, "books", bid + ".json"), "w", encoding="utf-8") as fh:
        fh.write(s)
    entry["n"] = n
    entry["size"] = len(s.encode())
    if entry.get("set"):
        vs = [x for x in cat["books"] if x.get("set") == entry["set"]]
        for x in vs:
            x["vols"] = max(len(vs), max(int(y.get("vol") or 0) for y in vs), max(int(y.get("vols") or 0) for y in vs))
    return entry


def save_cat(cat):
    """كتابة الفهرس ذرّيًا: نسخة احتياطية ثم ملف مؤقت ثم استبدال — عطل في الاستقبال لا يفسد فهرس الكتب المرفوعة (بند 46)."""
    import shutil
    if os.path.exists(CATP):
        shutil.copy2(CATP, CATP + ".bak")
    tmp = CATP + ".tmp"
    with open(tmp, "w", encoding="utf-8") as fh:
        json.dump(cat, fh, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, CATP)


def edition_guess(pdf):
    """تحليل آلي لبيانات الطبعة من صفحات العنوان (tools/prep-edition.py)؛ فشله لا يعطل الاستقبال."""
    try:
        r = subprocess.run([sys.executable, os.path.join(ROOT, "tools", "prep-edition.py"), "--pdf", pdf],
                           capture_output=True, text=True, timeout=120)
        d = json.loads(r.stdout or "{}")
        return d.get("source") or ""
    except Exception:
        return ""


def cleanup(base):
    for f in os.listdir(INBOX):
        if f == base + ".json" or f == base + ".ready" or f.startswith(base + ".part"):
            os.remove(os.path.join(INBOX, f))


def main():
    args = sys.argv[1:]
    if args and args[0] == "--plan":
        only = os.environ.get("INTAKE_ONLY", "").strip() or None
        print(json.dumps(ready_ids(only), ensure_ascii=False))
        return
    only = None
    if args and args[0] == "--one":
        only = args[1]
    ids = ready_ids(only)
    if not ids:
        print("لا كتب جاهزة في scan-inbox"); return
    cat = json.load(open(CATP, encoding="utf-8"))
    done = []
    for bid in ids:
        cfg = json.load(open(os.path.join(INBOX, bid + ".json"), encoding="utf-8"))
        pdf = assemble(bid)
        n = pages_count(pdf)
        if not n:
            print("::warning::تعذر قراءة", bid); continue
        if not (cfg.get("source") or "").strip():
            auto = edition_guess(pdf)
            if auto:
                cfg["source"], cfg["sourceAuto"] = auto, True
                print("== بيانات الطبعة استُخرجت آليًا:", auto)
        e = register(cat, cfg, bid, n)
        if cfg.get("sourceAuto"):
            e["sourceAuto"] = True
        print("== سُجل:", bid, e["title"], n, "صفحة")
        cat["version"] = int(datetime.datetime.now().timestamp() * 1000)
        save_cat(cat)
        r = subprocess.run([sys.executable, os.path.join(ROOT, "tools", "r2-store.py"), bid])
        if r.returncode != 0:
            e.pop("pdf", None); e.pop("pdfOffset", None)  # لا رابط مصورة ميت: تُحذف الإشارة حتى ينجح الرفع في تكرار لاحق
            cat["version"] = int(datetime.datetime.now().timestamp() * 1000)
            save_cat(cat)
            print("::warning::تعذر رفع المصورة إلى R2 للكتاب", bid, "— يبقى مسجلًا بلا مصورة ويُستكمل رفعه لاحقًا"); continue
        cat = json.load(open(CATP, encoding="utf-8"))  # r2-store حدّث الفهرس (img/imgN/pdf)
        cleanup(bid)
        done.append(bid)
    cat["version"] = int(datetime.datetime.now().timestamp() * 1000)
    save_cat(cat)
    print("اكتمل:", len(done), "كتب")


if __name__ == "__main__":
    main()
