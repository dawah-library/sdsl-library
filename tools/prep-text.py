#!/usr/bin/env python3
"""تحضير نص كتاب مصور (خارج المكتبة): يقرأ ملفات PDF من prep-inbox/ ويخرج لكل كتاب ملف txt بعلامات «[ص n]»
(هو مدخل «الرفع المزدوج» في الموقع) وتقريرًا. لا يلمس data/ ولا الفهرس ولا مفاتيح Gemini.
المحرك: Qari-OCR (مفتوح مجاني) أولًا، وTesseract احتياطًا لكل صفحة لم يتسع لها وقت Qari.
الأوضاع: --plan (يجمّع المرفوع ويقسّم على أجهزة)، --shard PDF أول آخر (قراءة صفحات)، --merge (يجمع ويكتب out/)."""
import hashlib, json, os, re, shutil, subprocess, sys, time, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INBOX, WORK, OUT = os.path.join(ROOT, "prep-inbox"), os.path.join(ROOT, "prep-work"), os.path.join(ROOT, "prep-out")
LANG = os.environ.get("OCR_LANG", "ara")
STATUS = os.path.join(INBOX, "status.json")


def pages_count(pdf):
    o = subprocess.run(["pdfinfo", pdf], capture_output=True, text=True).stdout
    m = re.search(r"Pages:\s+(\d+)", o)
    return int(m.group(1)) if m else 0


def md5f(p):
    h = hashlib.md5()
    with open(p, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""): h.update(b)
    return h.hexdigest()[:12]


def status():
    try: return json.load(open(STATUS, encoding="utf-8"))
    except Exception: return {}


def assemble(only=None):
    """ملفات صندوق الرفع الخاص: العلامتان <اسم>.store و<اسم>.ready في prep-inbox تبقيان في المستودع، والـPDF نفسه
    يُنزَّل من Supabase إلى الجهاز فقط ولا يُحفظ في المستودع (حجمه وحقوقه)."""
    fin = status()  # لا يُنزَّل كتاب انتهت معالجته (كل تنزيل يُحسب من حصة نقل Supabase)
    for f in sorted(os.listdir(INBOX)) if os.path.isdir(INBOX) else []:
        if not f.endswith(".ready"): continue
        base = f[:-6]
        if only and base != only: continue
        if not only and base in fin: continue
        dst, st = os.path.join(INBOX, base + ".pdf"), os.path.join(INBOX, base + ".store")
        if os.path.exists(dst) or not os.path.exists(st): continue
        try:
            sys.path.insert(0, os.path.join(ROOT, "tools")); from storeurl import direct_url, r2_url, r2_push
            nm = open(st).read().strip() or base + ".pdf"
            url = r2_url(nm)
            frm = "R2"
            if not url: url, frm = direct_url(nm), "Supabase"
            if not url: print("تعذر رابط", base); continue
            with urllib.request.urlopen(url, timeout=600) as r, open(dst, "wb") as o: shutil.copyfileobj(r, o, 1 << 20)
            print("نُزّل:", base, "(%s)" % frm)
            if frm == "Supabase": r2_push(nm, dst)
        except Exception as e: print("تعذر تنزيل", base, e)


def plan():
    assemble(); done = status(); shards = []
    size = int(os.environ.get("PREP_SHARD", "10"))
    for f in sorted(os.listdir(INBOX)) if os.path.isdir(INBOX) else []:
        if not f.lower().endswith(".pdf"): continue
        base = f[:-4]
        if base in done: continue
        sk = os.path.join(INBOX, "inflight.txt")  # كتب يعالجها تشغيل جارٍ: لا تُعاد جدولتها
        if os.path.exists(sk) and base in open(sk).read().split(): continue
        n = pages_count(os.path.join(INBOX, f))
        if not n: continue
        rng = [(1, n)]
        pf = os.path.join(INBOX, base + ".pages")  # معايرة: مقاطع محددة فقط «a-b,c-d» (لا تُنشر ولا تُكتب في الحالة)
        if os.path.exists(pf):
            rng = [(int(x.split("-")[0]), int(x.split("-")[-1])) for x in open(pf).read().replace("\n", ",").split(",") if x.strip()]
        for lo, hi in rng:
            for a in range(lo, hi + 1, size): shards.append({"path": "prep-inbox/" + f, "first": a, "last": min(hi, a + size - 1)})
        print("كتاب:", base, n, "صفحة")
    print("الأجزاء:", len(shards))
    if os.environ.get("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a") as g: g.write("shards=%s\nany=%s\n" % (json.dumps(shards, ensure_ascii=False), "1" if shards else "0"))


def tess(pdf, p, td):
    img = os.path.join(td, "t%d" % p)
    subprocess.run(["pdftoppm", "-r", "300", "-gray", "-png", "-f", str(p), "-l", str(p), "-singlefile", pdf, img], check=True)
    r = subprocess.run(["tesseract", img + ".png", "-", "-l", LANG, "--psm", "4"], capture_output=True, text=True)
    os.remove(img + ".png")
    return r.stdout.replace("\f", "").strip()


def words(t): return re.sub(r"[ً-ٰٟـ]", "", t).split()


def agree(a, b):
    """توافق الكلمات بين قراءتين مستقلتين (مؤشر جودة لا نسبة خطأ حقيقية)."""
    from collections import Counter
    x, y = Counter(words(a)), Counter(words(b)); n = max(sum(x.values()), sum(y.values()), 1)
    return round(sum((x & y).values()) / n, 3)


def shard(pdf, first, last):
    import tempfile
    assemble(os.path.basename(pdf)[:-4]); pdf = os.path.join(ROOT, pdf); key = os.path.basename(pdf)[:-4]; os.makedirs(WORK, exist_ok=True); res = {}
    nums = list(range(int(first), int(last) + 1))
    deadline = time.time() + 60 * float(os.environ.get("QARI_MINUTES", "150"))
    q = {}
    if os.environ.get("PREP_QARI", "1") == "1":
        try:
            sys.path.insert(0, os.path.join(ROOT, "tools")); import qari
            q = qari.qari_pages(pdf, nums, deadline=deadline)
        except Exception as e: print("تعذر Qari:", str(e)[:200], flush=True)
    with tempfile.TemporaryDirectory() as td:
        for p in nums:
            t = ""
            try: t = tess(pdf, p, td)
            except Exception as e: print("تعذر Tesseract ص", p, e)
            qt = q.get(p, "")
            use, eng = (qt, "qari") if len(qt) > 40 else (t, "tesseract")
            res[str(p)] = {"t": use, "e": eng, "a": agree(qt, t) if qt and t else None, "c": (qari.CONF.get(p) if q else None)}
    json.dump({"pdf": os.path.basename(pdf), "pages": res}, open(os.path.join(WORK, "%s~%05d.json" % (key, int(first))), "w", encoding="utf-8"), ensure_ascii=False)
    print("جزء %s-%s: qari %d، tesseract %d" % (first, last, sum(1 for v in res.values() if v["e"] == "qari"), sum(1 for v in res.values() if v["e"] != "qari")))


def merge():
    os.makedirs(OUT, exist_ok=True); done = status(); shardsd = {}
    for f in sorted(os.listdir(WORK)) if os.path.isdir(WORK) else []:
        if f.endswith(".json"):
            key = f.split("~")[0]; j = json.load(open(os.path.join(WORK, f), encoding="utf-8")); shardsd.setdefault(key, {"pdf": j["pdf"], "p": {}})["p"].update({int(k): v for k, v in j["pages"].items()})
    for key, d in shardsd.items():
        n = max(d["p"]); P = [d["p"].get(i, {"t": "", "e": "none", "a": None}) for i in range(1, n + 1)]
        name = re.sub(r"\.pdf$", "", d["pdf"], flags=re.I); safe = re.sub(r"[^\w\u0600-\u06FF.-]+", "_", name)[:80]
        txt = "\n".join("[ص %d]\n%s\n" % (i + 1, x["t"]) for i, x in enumerate(P))
        open(os.path.join(OUT, safe + ".txt"), "w", encoding="utf-8").write(txt)
        ag = [x["a"] for x in P if x["a"] is not None]; eng = {}
        for x in P: eng[x["e"]] = eng.get(x["e"], 0) + 1
        low = [i + 1 for i, x in enumerate(P) if x["a"] is not None and x["a"] < 0.6]; empty = [i + 1 for i, x in enumerate(P) if len(x["t"]) < 40]
        rep = {"book": name, "pages": n, "engines": eng, "agreement_avg": round(sum(ag) / len(ag), 3) if ag else None, "agreement_note": "توافق كلمات بين Qari وTesseract: مؤشر جودة وليس نسبة خطأ حقيقية", "low_agreement_pages": low[:200], "empty_or_short_pages": empty[:200], "conf": {str(i + 1): x.get("c") for i, x in enumerate(P) if x.get("c")}}
        json.dump(rep, open(os.path.join(OUT, safe + ".report.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        done[key] = {"book": name, "pages": n, "out": safe + ".txt", "engines": eng, "at": time.strftime("%Y-%m-%d %H:%M", time.gmtime())}
        print("كتاب", name, rep)
    json.dump(done, open(STATUS, "w", encoding="utf-8"), ensure_ascii=False, indent=1)


if __name__ == "__main__":
    a = sys.argv[1:]
    if a[:1] == ["--plan"]: plan()
    elif a[:1] == ["--shard"]: shard(a[1], a[2], a[3])
    elif a[:1] == ["--merge"]: merge()
