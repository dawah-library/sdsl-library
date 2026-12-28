#!/usr/bin/env python3
"""التحويل النصي المجاني المحلي (tesseract ara) لكتب مسار التجهيز prep/ — بلا Gemini ولا أي خدمة مدفوعة.

لكل كتاب في prep-queue/<id>.json:
  ١) ينزّل prep/<id>/book.pdf من R2 برابط مؤقت (GET /api/r2put?prep=<id> برمز OIDC)
  ٢) يحوّل كل صفحة 300dpi رمادي ويمررها tesseract ara --psm 4
  ٣) يرفع النص إلى prep/<id>/txt/pNNNN.txt ويحدّث prep/<id>/meta.json (ocr_done) كل 50 صفحة
الاستئناف: يبدأ من meta.ocr_done + 1.

--plan    يطبع JSON بمعرّفات prep-queue
--one <id>
"""
import hashlib, json, os, random, subprocess, sys, tempfile, urllib.error, urllib.request, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
QUEUE = os.path.join(ROOT, "prep-queue")
SITE = os.environ.get("SITE_URL", "https://dawahlibrary.org").rstrip("/")
UA = {"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36 sdsl-bot"}
os.environ["OMP_THREAD_LIMIT"] = "1"


def oidc_token():
    u = os.environ["ACTIONS_ID_TOKEN_REQUEST_URL"] + "&audience=sdsl-library"
    r = urllib.request.Request(u, headers={"Authorization": "bearer " + os.environ["ACTIONS_ID_TOKEN_REQUEST_TOKEN"]})
    return json.loads(urllib.request.urlopen(r, timeout=30).read())["value"]


def api_get(qs):
    r = urllib.request.Request(SITE + "/api/r2put?" + qs, headers={"authorization": "Bearer " + oidc_token(), **UA})
    return json.loads(urllib.request.urlopen(r, timeout=60).read())["url"]


def api_post(keys):
    out = {}
    for i in range(0, len(keys), 200):
        body = json.dumps({"keys": keys[i:i + 200]}).encode()
        r = urllib.request.Request(SITE + "/api/r2put", data=body, method="POST",
                                   headers={"content-type": "application/json", "authorization": "Bearer " + oidc_token(), **UA})
        out.update(json.loads(urllib.request.urlopen(r, timeout=60).read())["urls"])
    return out


def put(url, data, ctype):
    for t in range(4):
        try:
            urllib.request.urlopen(urllib.request.Request(url, data=data, method="PUT", headers={"Content-Type": ctype, **UA}), timeout=300).read()
            return
        except Exception as e:
            if t == 3:
                raise
            print("  إعادة رفع", e); time.sleep(3 * (t + 1))


_RURL = {}  # (bid, صفحة) ← (رابط قراءة موقّع، وقت انتهائه)


def read_url(bid, p):
    """رابط قراءة الصفحة من دفعة روابط (٥٠٠ صفحة باستدعاء دالة واحد) بدل استدعاء لكل صفحة؛
    كانت إيصالات الصفحات تستهلك حصة دوال Cloudflare اليومية (١٠٠ ألف) فيتعطل الموقع كله.
    إن لم تدعم الواجهة الدفعات بعد يُرجع إلى الطلب المفرد."""
    hit = _RURL.get((bid, p))
    if hit and hit[1] > time.time():
        return hit[0]
    a = ((p - 1) // 500) * 500 + 1
    try:
        r = urllib.request.Request(SITE + "/api/r2put?prepts=%s:%d-%d" % (bid, a, a + 499),
                                   headers={"authorization": "Bearer " + oidc_token(), **UA})
        urls = json.loads(urllib.request.urlopen(r, timeout=120).read()).get("urls") or {}
        exp = time.time() + 3000
        for k, u in urls.items():
            _RURL[(bid, int(k))] = (u, exp)
    except Exception:
        pass
    hit = _RURL.get((bid, p))
    if hit:
        return hit[0]
    r = urllib.request.Request(SITE + "/api/r2put?prept=%s:%d" % (bid, p),
                               headers={"authorization": "Bearer " + oidc_token(), **UA})
    with urllib.request.urlopen(r, timeout=120) as resp:
        # الواجهة تعيد رابط الكائن لا نصه: كان الإيصال يقارن النص بـJSON الرابط فيفشل دائمًا
        return (json.loads(resp.read()) or {}).get("url") or ""


def get_page_text(bid, p):
    """قراءة صفحة من المخزن نفسه (إيصال). None يعني غير موجودة."""
    for t in range(4):
        try:
            u = read_url(bid, p)
            if not u:
                return None
            with urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=120) as obj:
                return obj.read()
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            if t == 3:
                return None
            time.sleep(2 * (t + 1))
        except Exception:
            if t == 3:
                return None
            time.sleep(2 * (t + 1))


def mark_failed(bid, reason):
    """لا علامة إتمام بلا إيصال: عند أي نقص تُكتب حالة الفشل في prep-queue وفي المخزن."""
    qp = os.path.join(QUEUE, bid + ".json")
    try:
        m = json.load(open(qp, encoding="utf-8"))
    except Exception:
        m = {}
    m["ocr_state"] = "ocr_failed"
    m["ocr_failed_reason"] = str(reason)[:300]
    m["ocr_failed_at"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    try:
        json.dump(m, open(qp, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    except Exception:
        pass
    try:
        u = api_post(["prep/%s/meta.json" % bid])["prep/%s/meta.json" % bid]
        put(u, json.dumps(m, ensure_ascii=False).encode(), "application/json")
    except Exception as e:
        print("  تعذر كتابة حالة الفشل في المخزن", e)
    print("== OCR_FAILED", bid, str(reason)[:200])


def put_verified(url, key, bid, p, data):
    """رفع ثم قراءة تحقق فورية من المخزن نفسه: لا نجاح بلا إيصال."""
    put(url, data, "text/plain; charset=utf-8")
    back = get_page_text(bid, p)
    if back is None:
        mark_failed(bid, "VERIFY_FAIL missing after put: " + key)
        raise RuntimeError("VERIFY_FAIL missing after put: " + key)
    if data.strip():
        if hashlib.sha256(back).hexdigest() != hashlib.sha256(data).hexdigest():
            if back.decode("utf-8", "replace").strip() != data.decode("utf-8", "replace").strip():
                mark_failed(bid, "VERIFY_FAIL checksum mismatch: " + key)
                raise RuntimeError("VERIFY_FAIL checksum mismatch: " + key)
            print("  تنبيه: اختلاف فراغات فقط في", key)
    return True


def norm_text(t):
    import unicodedata, re
    t = unicodedata.normalize("NFKC", t)
    return re.sub(r"[‎‏‪-‮⁦-⁩]", "", t)


def norm_grep(t):
    """تطبيع أشد للمطابقة: يزيل التشكيل والتطويل ويوحّد الألف والياء."""
    import re as _re
    t = norm_text(t)
    t = _re.sub(r"[\u064b-\u0652\u0670\u0640]", "", t)
    t = _re.sub(r"[\u0623\u0625\u0622\u0671]", "\u0627", t)
    return t.replace("\u0649", "\u064a")

def extract_pages(pdf, n):
    """طبقة نص جاهزة (textLayer): استخراج محلي فوري بلا OCR."""
    out = subprocess.run(["pdftotext", pdf, "-"], capture_output=True, text=True).stdout
    pages = out.split("\f")
    if pages and not pages[-1].strip():
        pages = pages[:-1]
    pages = [norm_text(p).strip() for p in pages]
    if len(pages) < n:  # صفحات خالية آخر الكتاب لا يخرجها pdftotext
        pages += [""] * (n - len(pages))
    return pages[:n]


def fetch_r2_meta(bid):
    """آخر تقدم محفوظ في R2 (meta.json) للاستئناف بعد مقاطعة المهمة."""
    try:
        url = api_get("prepm=" + bid)
        r = urllib.request.Request(url, headers=UA)
        return json.loads(urllib.request.urlopen(r, timeout=60).read())
    except Exception as e:
        print("  لا ميتا في R2:", e); return None


def garbled(t):
    """طبقة نص مشوهة ترميزيًا: U+FFFD أو أنماط خط ملتصق خاطئ الربط (اهلل/عىل/امللك)."""
    return "\ufffd" in t or any(m in t for m in ("اهلل", "عىل", "اهلمة", "احلمد", "امللك"))


def ocr_book(bid):
    meta = json.load(open(os.path.join(QUEUE, bid + ".json"), encoding="utf-8"))
    rm = fetch_r2_meta(bid)
    if rm and int(rm.get("ocr_done") or 0) > int(meta.get("ocr_done") or 0):
        meta["ocr_done"] = rm["ocr_done"]
        json.dump(meta, open(os.path.join(QUEUE, bid + ".json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    n = int(meta["n"]); start = int(meta.get("ocr_done") or 0) + 1
    dpi = os.environ.get("OCR_DPI", "300"); psm = os.environ.get("OCR_PSM", "4")
    rescan = start > n and meta.get("fixq") and meta.get("textLayer")
    reocr = start > n and not rescan and bool(meta.get("reocr"))
    if start > n and not rescan and not reocr:
        print(bid, "مكتمل سلفًا"); return
    url = api_get(("pdf=" if meta.get("sitepdf") else "prep=") + bid)  # sitepdf: كتاب مصور مسجل في الموقع (books/<id>/book.pdf) مخفيًا
    tmp = tempfile.mkdtemp()
    pdf = os.path.join(tmp, "book.pdf")
    print("تنزيل", bid, meta.get("title"), n, "صفحة، البدء من", start, "(طبقة نص)" if meta.get("textLayer") else "(OCR)")
    urllib.request.urlretrieve(url, pdf)
    extracted = extract_pages(pdf, n) if meta.get("textLayer") else None
    if rescan:
        # الكتاب مكتمل لكن fixq بعده: أعد معالجة صفحات U+FFFD وحدها من طبقة النص
        bad = garbled if meta.get("forceocr") else (lambda t: "\ufffd" in t)
        todo = [p for p in range(1, n + 1) if bad(extracted[p - 1])]
        if not todo:
            print(bid, "fixq: لا صفحات مشوهة"); return
        print(bid, "fixq: إعادة معالجة", len(todo), "صفحة مشوهة من", n)
    else:
        todo = list(range(start, n + 1))
    if reocr:
        a, b = int(meta["reocr"][0]), int(meta["reocr"][1])
        todo = list(range(max(1, a), min(n, b) + 1))
        print(bid, "reocr: إعادة تحسين", len(todo), "صفحة —", dpi, "dpi، psm", psm)
    verified = set()
    for i in range(0, len(todo), 50):
        chunk = todo[i:i + 50]
        keys = ["prep/%s/txt/p%04d.txt" % (bid, p) for p in chunk]
        urls = api_post(keys)
        for p in chunk:
            if extracted is not None:
                txt = extracted[p - 1]
                # مقاطع بخطوط خاصة (كالآيات) تخرج حروفًا مشوهة U+FFFD في طبقة النص:
                # fixq يعيد OCR للصفحة الموسومة ويأخذ الأصلح عربيًا
                if meta.get("forceocr") and garbled(txt):
                    # forceocr: طبقة النص مشوهة الربط (الحروف عربية فلا يكشفها عدّ الحروف): نص الصورة يحل محلها دائمًا
                    prefix = os.path.join(tmp, "pg%06d" % p)
                    subprocess.run(["pdftoppm", "-f", str(p), "-l", str(p), "-r", "300", "-gray", "-png", "-singlefile", pdf, prefix],
                                   check=True, capture_output=True)
                    img = prefix + ".png"
                    r = subprocess.run(["tesseract", img, "stdout", "-l", "ara", "--psm", "4"], capture_output=True, text=True)
                    os.remove(img)
                    alt = (r.stdout or "").strip()
                    if len(alt) > 0.5 * len(txt):
                        txt = alt
                elif meta.get("fixq") and ("\ufffd" in txt):
                    prefix = os.path.join(tmp, "pg%06d" % p)
                    subprocess.run(["pdftoppm", "-f", str(p), "-l", str(p), "-r", "300", "-gray", "-png", "-singlefile", pdf, prefix],
                                   check=True, capture_output=True)
                    img = prefix + ".png"
                    r = subprocess.run(["tesseract", img, "stdout", "-l", "ara", "--psm", "4"], capture_output=True, text=True)
                    os.remove(img)
                    alt = (r.stdout or "").strip()
                    ar = lambda t: sum(1 for c in t if "\u0600" <= c <= "\u06ff")
                    if ar(alt) > ar(txt):
                        txt = alt
            else:
                prefix = os.path.join(tmp, "pg%06d" % p)
                subprocess.run(["pdftoppm", "-f", str(p), "-l", str(p), "-r", dpi, "-gray", "-png", "-singlefile", pdf, prefix],
                               check=True, capture_output=True)
                img = prefix + ".png"
                r = subprocess.run(["tesseract", img, "stdout", "-l", "ara", "--psm", psm], capture_output=True, text=True)
                os.remove(img)
                txt = (r.stdout or "").strip()
            key = "prep/%s/txt/p%04d.txt" % (bid, p)
            put_verified(urls[key], key, bid, p, txt.encode("utf-8"))
            verified.add(p)
            if not rescan:
                meta["ocr_done"] = p
            if p % 10 == 0:
                print("  صفحة", p, "/", n, "— موثّقة", len(verified))
        put(api_post(["prep/%s/meta.json" % bid])["prep/%s/meta.json" % bid],
            json.dumps(meta, ensure_ascii=False).encode(), "application/json")
        json.dump(meta, open(os.path.join(QUEUE, bid + ".json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        print("== تقدم", bid, meta["ocr_done"], "/", n)
    # ---- إيصال نهاية المجلد: عدد الملفات + عينة عشوائية ----
    expect = len(todo)
    if len(verified) < expect:
        mark_failed(bid, "SHORTFALL verified %d of %d pages" % (len(verified), expect))
        raise RuntimeError("SHORTFALL verified %d of %d pages" % (len(verified), expect))
    sample = random.sample(sorted(verified), min(5, len(verified)))
    gone = [p for p in sample if get_page_text(bid, p) is None]
    if gone:
        mark_failed(bid, "AUDIT_FAIL sample missing at end of volume: %s" % gone)
        raise RuntimeError("AUDIT_FAIL sample missing at end of volume: %s" % gone)
    meta["ocr_state"] = "verified"
    meta["ocr_verified_at"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    meta.pop("ocr_failed_reason", None)
    print("== إيصال", bid, "| صفحات مطلوبة", expect, "| موثّقة", len(verified), "| عينة النهاية", len(sample), "سليمة")
    if reocr:
        meta.pop("reocr", None)
    # الحالة تُكتب دائمًا: كان السجل يبقى على ocr_failed القديم بعد نجاح كل الصفحات
    json.dump(meta, open(os.path.join(QUEUE, bid + ".json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    try:
        _u = api_post(["prep/%s/meta.json" % bid])["prep/%s/meta.json" % bid]
        put(_u, json.dumps(meta, ensure_ascii=False).encode(), "application/json")
    except Exception as e:
        print("  تعذر كتابة meta في المخزن", e)
    print("== اكتمل OCR:", bid)


def main():
    args = sys.argv[1:]
    if args and args[0] == "--plan":
        ids = []
        if os.path.isdir(QUEUE):
            for f in sorted(os.listdir(QUEUE)):
                if f.endswith(".json"):
                    m = json.load(open(os.path.join(QUEUE, f), encoding="utf-8"))
                    if int(m.get("ocr_done") or 0) < int(m.get("n") or 0):
                        ids.append(f[:-5])
        print(json.dumps(ids, ensure_ascii=False))
        return
    if args[:1] == ["--sample"]:
        # عينة صفحات من النص المخزن في R2 للتحقق البشري (تُطبع في سجل المهمة الخاص)
        bid, pages = args[1], [int(x) for x in args[2].split(",") if x.strip()]
        for pg in pages:
            url = api_get("prept=%s:%d" % (bid, pg))
            r = urllib.request.Request(url, headers=UA)
            txt = urllib.request.urlopen(r, timeout=60).read().decode("utf-8", "replace")
            print("== عينة", bid, "صفحة", pg, "==")
            print(txt[:800])
        return
    if args[:1] == ["--verify"]:
        # تحقق رقمي من جودة OCR بلا إظهار محتوى: ثقة tesseract من TSV + نسبة اتفاق النص المخزن مع OCR جديد + مؤشرات التشوه
        import re, unicodedata
        bid, spec = args[1], args[2]
        meta = json.load(open(os.path.join(QUEUE, bid + ".json"), encoding="utf-8"))
        n = int(meta["n"])
        if spec == "auto":
            pages = sorted({max(2, min(n - 1, int(round(n * f)))) for f in (0.05, 0.25, 0.5, 0.75, 0.95)})
        else:
            pages = [int(x) for x in spec.split(",") if x.strip()]
        url = api_get(("pdf=" if meta.get("sitepdf") else "prep=") + bid)
        tmp = tempfile.mkdtemp(); pdf = os.path.join(tmp, "book.pdf")
        urllib.request.urlretrieve(url, pdf)
        def wset(t):
            t = unicodedata.normalize("NFKC", t)
            t = re.sub(r"[\u064b-\u0652\u0670\u0640]", "", t)
            return set(w for w in re.split(r"\s+", t) if sum(1 for c in w if "\u0621" <= c <= "\u064a") >= 3)
        sums = []
        for p in pages:
            try:
                turl = api_get("prept=%s:%d" % (bid, p))
                stored = urllib.request.urlopen(urllib.request.Request(turl, headers=UA), timeout=60).read().decode("utf-8", "replace")
            except Exception as e:
                print("== verify", bid, p, "لا نص مخزن:", e); continue
            prefix = os.path.join(tmp, "pg%06d" % p)
            subprocess.run(["pdftoppm", "-f", str(p), "-l", str(p), "-r", "300", "-gray", "-png", "-singlefile", pdf, prefix],
                           check=True, capture_output=True)
            img = prefix + ".png"
            r = subprocess.run(["tesseract", img, "stdout", "-l", "ara", "--psm", "4", "tsv"], capture_output=True, text=True)
            os.remove(img)
            confs, words = [], []
            for l in (r.stdout or "").splitlines()[1:]:
                c = l.split("\t")
                if len(c) > 11 and c[0] == "5" and c[11].strip():
                    words.append(c[11])
                    try:
                        cf = float(c[10])
                        if cf >= 0: confs.append(cf)
                    except ValueError:
                        pass
            conf = sum(confs) / len(confs) if confs else 0
            sw, fw = wset(stored), wset(" ".join(words))
            agree = len(sw & fw) / max(len(sw), 1)
            ar = sum(1 for c in stored if "\u0600" <= c <= "\u06ff") / max(len(stored), 1)
            g = garbled(stored)
            sums.append((conf, agree, ar, g))
            print("== verify", bid, "صفحة", p, "— ثقة %.1f، اتفاق %.2f، عربية %.2f%s" % (conf, agree, ar, "، مشوه!" if g else ""))
        if sums:
            mc = sum(x[0] for x in sums) / len(sums); ma = sum(x[1] for x in sums) / len(sums)
            ng = sum(1 for x in sums if x[3])
            print("== VERIFY-SUMMARY", bid, meta.get("title"), "— صفحات", len(sums), "، ثقة %.1f، اتفاق %.2f، مشوه %d، %s" %
                  (mc, ma, ng, "مقبول مبدئيًا" if mc >= 80 and ma >= 0.8 and ng == 0 else "يحتاج مراجعة"))
        return
    if args[:1] == ["--grep"]:
        # بحث في النص المخزن بـ R2: يطبع نص أي صفحة تطابق أي لفظ (بعد التطبيع) مع رقمها — لتحديد مواضع الاستشهاد الحرفي
        bid = args[1]
        terms = [norm_grep(x.strip()) for x in args[2].split(",") if x.strip()]
        meta = json.load(open(os.path.join(QUEUE, bid + ".json"), encoding="utf-8"))
        n = int(meta["n"]); hits = 0
        for pg in range(1, n + 1):
            try:
                url = api_get("prept=%s:%d" % (bid, pg))
                r = urllib.request.Request(url, headers=UA)
                txt = urllib.request.urlopen(r, timeout=60).read().decode("utf-8", "replace")
            except Exception:
                continue
            nt = norm_grep(txt)
            found = [t for t in terms if t and t in nt]
            if found:
                hits += 1
                print("== نتيجة", bid, "صفحة", pg, "(مطابقة:", "، ".join(found)[:200], ") ==")
                print(txt[:2500])
        print("== grep:", bid, "—", hits, "صفحة مطابقة من", n)
        return
    if args[:1] == ["--export"]:
        # تجميع نص الكتاب كاملًا في ملف واحد بعلامات الصفحات — لتسليم المراجع المحوّلة (تُرفع كمخرَج مهمة)
        bid = args[1]
        meta = json.load(open(os.path.join(QUEUE, bid + ".json"), encoding="utf-8"))
        n = int(meta["n"]); got = 0
        out = open("export-%s.txt" % bid, "w", encoding="utf-8")
        for pg in range(1, n + 1):
            try:
                url = api_get("prept=%s:%d" % (bid, pg))
                r = urllib.request.Request(url, headers=UA)
                txt = urllib.request.urlopen(r, timeout=60).read().decode("utf-8", "replace")
            except Exception:
                continue
            got += 1
            out.write("\n===== %s | صفحة %d =====\n" % (bid, pg))
            out.write(txt)
        out.close()
        print("== export:", bid, "—", got, "صفحة من", n)
        return
    if args[:1] == ["--rmprep"]:
        # حذف كتاب من مخزن prep الخاص (book.pdf + meta.json + صفحات النص) — بأمر المالك
        bid = args[1]
        meta = {}
        try:
            meta = json.load(open(os.path.join(QUEUE, bid + ".json"), encoding="utf-8"))
        except Exception:
            pass
        n = int(meta.get("n") or 0)
        body = json.dumps({"prep": bid, "pages": n}).encode()
        req = urllib.request.Request(SITE + "/api/r2put?prep=%s&pages=%d" % (bid, n), method="DELETE",
                                     headers={"authorization": "Bearer " + oidc_token(), **UA})
        urls = json.loads(urllib.request.urlopen(req, timeout=60).read())["urls"]
        ok = 0
        for k, u in urls.items():
            try:
                urllib.request.urlopen(urllib.request.Request(u, method="DELETE", headers=UA), timeout=60).read()
                ok += 1
            except Exception as e:
                print("  تعذر حذف", k, e)
        print("== rmprep:", bid, "— حُذف", ok, "من", len(urls))
        return
    if args[:1] == ["--one"]:
        ocr_book(args[1])
        return
    fails = 0
    for f in sorted(os.listdir(QUEUE)):
        if f.endswith(".json"):
            try:
                ocr_book(f[:-5])
            except Exception as e:
                fails += 1
                print("== فشل", f[:-5], e)
    if fails:
        print("== إجمالي الكتب الفاشلة:", fails)
        sys.exit(1)


if __name__ == "__main__":
    main()
