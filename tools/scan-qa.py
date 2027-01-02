#!/usr/bin/env python3
"""الحصر الشامل لجودة الكتب المصورة المحوَّلة إلى نص (طلب المدير، ١٢ ديسمبر ٢٠٢٦: مراجعة قوية قبل تدشين الموقع).
يفحص كل كتاب من مكتبة الدعوة له مصورة، بلا نموذج ذكاء اصطناعي (حتمي ومجاني)، في خمسة محاور:
  ١) النص: نسبة الكلمات المجهولة في معجم المكتبة الموثوق، والصفحات المشوهة (page_bad)، والفارغة، والمكررة عن سابقتها.
  ٢) الترتيب: صفحة تكرر نص سابقتها (إزاحة أو صورة مكررة)، وترقيم المطبوع غير التصاعدي أو المكرر، وعدد الصفحات مقابل المصورة.
  ٣) الترقيم: هل قُرئت أرقام الطبعة الورقية (pl) أم بقيت ترتيب المصورة؟
  ٤) الفهرس: كل عنوان يُطابَق بنص صفحته؛ والعناوين المشوهة (ترويسات الصفحات المقروءة عناوين) وغير الموجودة في صفحتها.
  ٥) حالة التدقيق: صفحات لم تُراجَع على الصورة، أو قرأها النموذج الخفيف.
ويعطي «درجة جودة حقيقية» من ١٠٠ لكل كتاب، مستقلة عن نسبة الإنجاز في data/progress.json.

الإصلاحات (--fix)، وكلها آمنة قابلة للرجوع (النسخة السابقة من الفهرس تُحفظ في data/qa/scan-qa-toc/):
  أ) الفهرس الفاسد (ثلثه فأكثر مشوه أو في غير صفحته) يُعاد بناؤه من عناوين النص المدقق، مع إبقاء عناوينه الصحيحة. لا يُمس tocManual.
  ب) كتب «مسار التجهيز» المنشورة بنص Tesseract خام (ليست ocr) تُدخل حلقة التدقيق على الصور: ocr=true وكل صفحاتها في unrev.
  ج) الصفحات المعيبة (مشوهة، مكررة، فارغة بين صفحتين ممتلئتين) تُقدَّم في focus فيقرؤها ocr.yml أولًا بالنموذج الأساسي لا الخفيف.
  د) ترتيب الكتب في data/review-requests.json: طلبات الإدارة القائمة أولًا كما هي، ثم الأسوأ جودة من كتب الدعوة.
المخرجات: data/qa/scan-qa.json (لكل كتاب درجته ومشكلاته وصفحاتها) وdocs/scan-qa-report.md (تقرير مرتب للإدارة).
الاستعمال: python3 tools/scan-qa.py [--fix] [معرّفات…]"""
import collections, datetime, importlib.util, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "data")
sys.path.insert(0, os.path.join(ROOT, "tools"))
_sp = importlib.util.spec_from_file_location("ocr_quality", os.path.join(ROOT, "tools", "ocr-quality.py"))
OQ = importlib.util.module_from_spec(_sp); _sp.loader.exec_module(OQ)
_sv = importlib.util.spec_from_file_location("scan_verify", os.path.join(ROOT, "tools", "scan-verify.py"))
SV = importlib.util.module_from_spec(_sv); _sv.loader.exec_module(SV)  # القياس بالعينة على المصورة (ق-٢٣)
VER_READY = float(os.environ.get("QA_VER_READY", "2"))  # أقصى معدل خطأ لكل ألف كلمة للحكم «جاهز للإطلاق»

AR = re.compile(r"[ء-ي]+")
DI = re.compile(r"[ً-ْٰـ]")
SEP = re.compile(r"^\s*_{4,}\s*$", re.M)
FOCUS_MAX = int(os.environ.get("QA_FOCUS_MAX", "120"))  # أقصى ما يُقدَّم من صفحات كتاب واحد في الجولة
TRAIL = re.compile(r"[\s\d٠-٩‎‏\-–:|ـ.]+$")


def nrm(t):
    return OQ.norm(DI.sub("", t or ""))


def body(t):
    return SEP.split(t or "")[0]


def words(t):
    return AR.findall(nrm(t))


def shingles(t):
    w = words(body(t))
    return {" ".join(w[i:i + 5]) for i in range(max(0, len(w) - 4))}


def jl(p, d):
    try: return json.load(open(p, encoding="utf-8"))
    except Exception: return d


def unk_rate(pages):
    """نسبة الكلمات المجهولة في الكتاب كله (الصفحات القصيرة مستبعدة)."""
    L = OQ.lexicon(); u = t = 0
    for p in pages:
        ws = [OQ.norm(w) for w in AR.findall(DI.sub("", body(p)))]
        if len(ws) < 15: continue
        u += sum(1 for w in ws if w not in L); t += len(ws)
    return u / t if t else None


def title_junk(t):
    """عنوان فهرس مشوه: بلا كلمة عربية معتبرة، أو أغلب كلماته مجهولة، أو حروف مبعثرة بالتشكيل."""
    ws = [w for w in AR.findall(DI.sub("", t)) if len(w) > 2]
    if not ws: return True
    L = OQ.lexicon()
    unk = sum(1 for w in ws if OQ.norm(w) not in L) / len(ws)
    return unk > 0.5 or (len(ws) <= 3 and unk >= 0.34)


def fragmented(t):
    """عنوان فيه بقايا حروف مفتتة («ول المتقين»، «للج م»): أثر ترويسة أو رقم صفحة مقروء خطأً."""
    toks = AR.findall(DI.sub("", re.sub(r"^\s*[\(\[]?[ء-ي]\s*[-–)\]]", "", t)))
    frag = [w for w in toks if len(w) <= 2 and w not in OQ._OKS]
    return bool(frag) and (len(toks) <= 4 or len(frag) / len(toks) > 0.3)


def locate(t, P, p, win=25):
    """أقرب صفحة يرد فيها العنوان سطرَ عنوان (#) أو نصًّا، حول p (من ١)."""
    best = None
    for d in sorted(range(-win, win + 1), key=abs):
        j = p - 1 + d
        if not (0 <= j < len(P)): continue
        hl = [l.lstrip("#@ ").strip() for l in P[j].split("\n") if l.startswith(("#", "@@"))]
        if any(on_page(t, l) and on_page(l, t) for l in hl): return j + 1
        if best is None and abs(d) <= 3 and on_page(t, P[j]): best = j + 1
    return best


def on_page(t, page):
    ws = [w for w in AR.findall(nrm(t)) if len(w) > 2][:5]
    if not ws: return False
    pg = set(AR.findall(nrm(page)))
    return sum(1 for w in ws if w in pg) >= max(1, round(len(ws) * 0.6))


def running_heads(pages, title):
    """عناوين هي ترويسة الصفحة (اسم الكتاب أو الفصل أعلى الصفحات) قُرئت عنوانًا: تتكرر بعد نزع الأرقام والحروف الزائدة."""
    tw = set(w for w in words(title) if len(w) > 2)
    def is_head(t):
        w = set(x for x in words(TRAIL.sub("", t)) if len(x) > 2)
        return bool(tw) and bool(w) and all(len(x) <= 3 for x in w - tw) and len(w & tw) >= (len(tw) - 1 if len(tw) >= 4 else len(tw))
    return is_head


def audit_toc(sh, title):
    P = sh.get("pages") or []; n = len(P); toc = sh.get("toc") or []
    head = running_heads(P, title)
    bad = []
    for k, x in enumerate(toc):
        t, p = x.get("t", ""), x.get("p", 0)
        if not isinstance(p, int) or not (1 <= p <= n): bad.append((k, "خارج الكتاب")); continue
        if k > 0 and head(t): bad.append((k, "ترويسة صفحة")); continue
        if title_junk(t) or fragmented(t): bad.append((k, "مشوه")); continue
        if not on_page(t, P[p - 1]) and not (p < n and on_page(t, P[p])): bad.append((k, "ليس في صفحته"))
    order = sum(1 for k in range(1, len(toc)) if isinstance(toc[k].get("p"), int) and isinstance(toc[k - 1].get("p"), int) and toc[k]["p"] < toc[k - 1]["p"])
    return bad, order


def heading_on(t, page):
    """سطر العنوان في نص الصفحة المدقق الذي يطابق عنوان الفهرس (لتصحيح لفظ العنوان من النص)."""
    for l in page.split("\n"):
        if not l.startswith(("#", "@@")): continue
        c = re.sub(r"\s+", " ", l.lstrip("#@ ").replace("ـ", "")).strip(" :")
        if 1 < len(c) <= 110 and on_page(t, c) and on_page(c, t) and not title_junk(c): return c
    return None


def rebuild_toc(sh, title, O):
    """فهرس من عناوين النص المدقق + ما صح من الفهرس القديم (بلفظه المصحح في النص، وفي صفحته الصحيحة).
    يُسقط: المشوه، وترويسات الصفحات، وما خرج عن الكتاب، وما لم يوجد في صفحته ولا فيما حولها (±٢٥ صفحة)."""
    P = sh["pages"]; head = running_heads(P, title)
    bad, _ = audit_toc(sh, title); why = dict(bad)
    keep = []
    for k, x in enumerate(sh.get("toc") or []):
        w = why.get(k)
        if w and w != "ليس في صفحته": continue
        q = x["p"] if not w else locate(x["t"], P, x["p"])
        if not q: continue
        h = heading_on(x["t"], P[q - 1])
        keep.append(dict(x, p=q, **({"t": h} if h else {})))
    cand = [x for x in O.make_toc(P) if not title_junk(x["t"]) and not fragmented(x["t"]) and not head(x["t"]) and len(x["t"]) <= 110] if len(keep) < len(sh.get("toc") or []) * 0.5 else []
    out, key = [], set()
    for x in sorted([(0, x) for x in keep] + [(1, x) for x in cand], key=lambda kx: (kx[1]["p"], kx[0])):
        x = x[1]; k = (x["p"], nrm(x["t"])[:24])
        if k in key or title_junk(x["t"]) or (x is not out and head(x["t"]) and out): continue
        key.add(k); out.append(x)
    # عنوانان في صفحة واحدة أحدهما صورة مشوهة من الآخر: يبقى ما ورد سطرَ عنوان في النص
    ws = lambda t: set(w for w in words(t) if len(w) > 2)
    res = []
    for x in out:
        twin = next((y for y in out if y is not x and y["p"] == x["p"] and ws(x["t"]) and len(ws(x["t"]) & ws(y["t"])) / len(ws(x["t"]) | ws(y["t"])) >= 0.5), None)
        if twin and len(ws(x["t"])) <= len(ws(twin["t"])) and heading_on(twin["t"], P[x["p"] - 1]) == twin["t"] and heading_on(x["t"], P[x["p"] - 1]) != x["t"]: continue
        res.append(x)
    return res


def labels_info(sh):
    pl = sh.get("pl") or []; n = len(sh.get("pages") or [])
    default = (not pl) or all((x or "") == "ص %d" % (i + 1) for i, x in enumerate(pl))
    nums = []
    for x in pl:
        m = re.search(r"(\d+)\s*[أ-ي]?\s*$", x or ""); nums.append(int(m.group(1)) if m else None)
    vol = [re.match(r"ج\s*(\d+)", x or "") for x in pl]
    nonmono = [i for i in range(1, len(nums)) if nums[i] is not None and nums[i - 1] is not None and nums[i] <= nums[i - 1]
               and not (vol[i] and vol[i - 1] and vol[i].group(1) != vol[i - 1].group(1))]
    return {"default": default, "nonmono": nonmono, "len_ok": len(pl) == n}


def unrev_n(sh):
    return len(sh.get("unrev") or [])


def audit_book(b, sh):
    P = sh.get("pages") or []; n = len(P)
    textlen = sum(len(words(p)) for p in P)
    r = {"id": b["id"], "t": b.get("setTitle") and "%s — ج %s" % (b.get("setTitle"), b.get("vol")) or b.get("title"), "n": n, "imgN": b.get("imgN"),
         "ocr": bool(b.get("ocr")), "hidden": bool(b.get("hidden"))}
    if textlen < max(50, n * 3):
        r.update(kind="image", score=None, grade="مصورة فقط", issues=["لا نص للكتاب (مصورة فقط أو قيد التحويل)"]); return r
    bad = [i for i, p in enumerate(P) if OQ.page_bad(p) or ((b.get("ocr") or b.get("pdf")) and OQ.foreign(p))]
    S = [shingles(p) for p in P]
    dup = [i for i in range(1, n) if len(S[i]) >= 20 and len(S[i - 1]) >= 20 and len(S[i] & S[i - 1]) / min(len(S[i]), len(S[i - 1])) > 0.4]
    wc = [len(words(p)) for p in P]
    empty = [i for i in range(2, n - 2) if wc[i] < 5 and wc[i - 1] >= 60 and wc[i + 1] >= 60]
    unk = unk_rate(P) or 0.0
    tb, torder = audit_toc(sh, b.get("title", ""))
    toc = sh.get("toc") or []
    li = labels_info(sh)
    unrev, lite = len(sh.get("unrev") or []), len(sh.get("lite") or [])
    scan = bool(b.get("img") or b.get("pdf"))  # له مصورة يُطابَق عليها؛ وغيره (نص إلكتروني أو تفريغ صوتي) تُفحص ألفاظه وصفحاته وفهرسه فقط
    tfa = bool(b.get("tfauto"))  # تفريغ آلي من الصوت
    raw = scan and (not b.get("ocr")) and unk > 0.04  # نص Tesseract خام لم يدخل التدقيق على الصور
    pn = jl(os.path.join(D, "qa", "pnum", b["id"] + ".json"), {})
    no_print = bool(pn) and pn.get("engine") == "gemini" and not pn.get("fail") and pn.get("read", 0) < max(8, n * 0.1)  # قُرئت الصور فلا أرقام مطبوعة أصلًا
    raw_q = b.get("ocrEngine") == "tesseract" and unrev_n(sh) > n * 0.5  # أُدخل التدقيق ولم يكتمل بعد
    issues = []
    if raw: issues.append("نص خام من التحويل المجاني (Tesseract) لم يُدقَّق على الصور قط")
    if raw_q: issues.append("نص خام من التحويل المجاني (Tesseract)، دخل طابور التدقيق على الصور")
    if unk > 0.03: issues.append("كلمات مجهولة كثيرة: %.1f٪ (الكتب الموثوقة نحو ٠٫٦٪)" % (unk * 100))
    if bad: issues.append("%d صفحة مشوهة" % len(bad))
    if dup: issues.append("%d صفحة تكرر نص سابقتها (إزاحة أو صورة مكررة)" % len(dup))
    if empty: issues.append("%d صفحة فارغة بين صفحتين ممتلئتين" % len(empty))
    if toc and len(tb) / len(toc) >= 0.1: issues.append("الفهرس: %d عنوانًا معيبًا من %d (%s)" % (len(tb), len(toc), "، ".join("%s %d" % kv for kv in collections.Counter(w for _, w in tb).most_common())))
    if not toc: issues.append("لا فهرس للكتاب")
    if torder: issues.append("الفهرس غير مرتب بالصفحات في %d موضعًا" % torder)
    if tfa and unrev: issues.append("تفريغ آلي من الصوت لم يُراجَع: %d صفحة" % unrev)
    if scan and li["default"] and not no_print and b.get("printed") is not False: issues.append("أرقام صفحات المطبوع لم تُقرأ: الترقيم المعروض هو ترتيب المصورة")
    if scan and li["nonmono"]: issues.append("ترقيم المطبوع غير تصاعدي في %d موضعًا" % len(li["nonmono"]))
    if scan and not li["len_ok"]: issues.append("عدد أرقام الصفحات لا يساوي عدد الصفحات")
    if b.get("imgN") and abs(int(b["imgN"]) - n) > 0 and not b.get("pmap") and not b.get("dual") and not b.get("spread"): issues.append("صفحات النص %d والمصورة %d بلا خريطة مطابقة" % (n, b["imgN"]))
    if (unrev or lite) and not tfa: issues.append("بقي في طابور التدقيق: %d لم تُراجَع، %d بالنموذج الخفيف" % (unrev, lite))
    # المطابقة المقيسة (ق-٢٣): المرور بمراحل التحويل لا يثبت المطابقة، فلا تُعطى إلا بقياس العينة على الصور (tools/scan-verify.py)؛
    # والنص الإلكتروني بلا مصورة بحسب مصدره: نسخة منضدة من طبعة (الشاملة/OpenITI) ٠٫٧، ونص مركب آليًّا أو تفريغ آلي أو محوَّل من مصورة غير مربوطة به ٠٫٣، وما اعتمدته الإدارة ١
    vs = SV.status(b["id"], sh) if scan else None
    src = (b.get("source") or "") + " " + (b.get("license") or "")
    if b.get("verified"): s_ver = 1.0
    elif scan: s_ver = 0.0 if not vs else max(0.0, min(1.0, 1 - (vs["rate"] - 1) / 9))
    elif tfa or b.get("ocr") or re.search(r"الوضع آلي|آليًا|آليًّا|آلي،|تفريغ آلي|محوَّل|محول", src): s_ver = 0.3
    else: s_ver = 0.7
    if scan and not vs: issues.append("لم تُقَس مطابقة النص للمصورة بعد (المرور بمراحل التحويل لا يثبتها)")
    elif vs: issues.append("المطابقة على المصورة (عينة %d صفحة): %.1f خطأ لكل ألف كلمة%s" % (vs["n"], vs["rate"], "، أُصلحت صفحات منها وينتظر إعادة القياس" if vs["stale"] else ""))
    elif s_ver < 0.7: issues.append("نص مركب أو مفرغ آليًّا لم يُطابَق على أصل مطبوع")
    # الدرجة: الألفاظ ٤٠، المطابقة المقيسة ١٥، سلامة الصفحات ١٥، الفهرس ١٠، الترقيم ١٠، اكتمال التدقيق ١٠
    s_text = max(0.0, min(1.0, 1 - (unk - 0.01) / 0.07))
    if raw or raw_q: s_text = min(s_text, 0.3)
    s_pages = max(0.0, 1 - (len(bad) + 2 * len(dup) + len(empty)) / max(1, n) * 4)
    s_toc = 0.0 if not toc else max(0.0, 1 - len(tb) / len(toc) * 1.5 - min(0.3, torder * 0.05))
    s_num = 1.0 if not scan else (0.4 if li["default"] and not no_print else 1.0) * (1 - min(0.5, len(li["nonmono"]) / max(1, n) * 10)) * (1 if li["len_ok"] else 0.5)
    s_rev = 0.0 if raw else max(0.0, 1 - (unrev + 0.5 * lite) / max(1, n))
    score = round(40 * s_text + 15 * s_ver + 15 * s_pages + 10 * s_toc + 10 * s_num + 10 * s_rev, 1)
    done = not (raw or raw_q) and not unrev and not lite  # لا «جاهز» قبل أن تُراجَع كل صفحة
    if scan: done = done and bool(vs) and vs["rate"] <= VER_READY  # ولا قبل أن تُقاس مطابقته فتثبت
    elif s_ver < 0.7: done = False
    grade = "جاهز للإطلاق" if score >= 90 and done else "مقبول يحتاج مراجعة" if score >= 75 and not (raw or raw_q) else "غير جاهز"
    r.update(kind="text" if scan else ("tafrigh" if tfa else "digital"), score=score, grade=grade, unk=round(unk * 100, 2), raw=raw or raw_q, bad=bad, dup=dup, empty=empty,
             toc_n=len(toc), toc_bad=len(tb), toc_bad_k=[k for k, _ in tb][:400], toc_order=torder, pl_default=li["default"],
             pl_nonmono=li["nonmono"][:200], unrev=unrev, lite=lite, issues=issues,
             ver=(None if not vs else {"rate": vs["rate"], "stale": vs["stale"], "date": vs["date"], "n": vs["n"]}), verified=bool(vs) or bool(b.get("verified")),
             parts={"text": round(s_text, 2), "ver": round(s_ver, 2), "pages": round(s_pages, 2), "toc": round(s_toc, 2), "num": round(s_num, 2), "rev": round(s_rev, 2)})
    return r


def load_ocr():
    argv = sys.argv; sys.argv = argv[:1]
    sp = importlib.util.spec_from_file_location("ocr_pdf", os.path.join(ROOT, "tools", "ocr-pdf.py"))
    O = importlib.util.module_from_spec(sp); sp.loader.exec_module(O); sys.argv = argv
    return O


def main():
    fix = "--fix" in sys.argv
    only = [a for a in sys.argv[1:] if not a.startswith("--")]
    cp = os.path.join(D, "catalog.json"); cat = json.load(open(cp, encoding="utf-8"))
    books = [b for b in cat["books"] if ((b.get("col") or "dawah") == "dawah" or b.get("upl")) and b.get("type", "book") == "book" and not b.get("demo") and (not only or b["id"] in only)]
    O = load_ocr() if fix else None
    today = datetime.date.today().isoformat()
    res, log, cat_changed = [], [], False
    rq_path = os.path.join(D, "review-requests.json"); rq = jl(rq_path, {"items": []})
    for b in books:
        sp = os.path.join(D, "books", b["id"] + ".json")
        if not os.path.exists(sp): sp = os.path.join(ROOT, "vols", b["id"] + ".json")  # الكتب الكبيرة متعددة المجلدات
        sh = jl(sp, None)
        if not sh: continue
        r = audit_book(b, sh)
        if fix and r["kind"] == "text":
            changed = False
            # أ) الفهرس
            if r["toc_n"] and r["toc_bad"] / r["toc_n"] >= 0.1 and not sh.get("tocManual"):
                nt = rebuild_toc(sh, b.get("title", ""), O)
                tmp = dict(sh, toc=nt); nb, _ = audit_toc(tmp, b.get("title", ""))
                if len(nt) >= 3 and len(nb) / len(nt) < 0.5 * r["toc_bad"] / r["toc_n"]:
                    bk = os.path.join(D, "qa", "scan-qa-toc"); os.makedirs(bk, exist_ok=True)
                    if not os.path.exists(os.path.join(bk, b["id"] + ".json")):
                        json.dump({"id": b["id"], "date": today, "toc": sh.get("toc")}, open(os.path.join(bk, b["id"] + ".json"), "w", encoding="utf-8"), ensure_ascii=False)
                    log.append("الفهرس: %s «%s» %d عنوانًا (%d معيبًا) ← %d (%d معيبًا)" % (b["id"], r["t"], r["toc_n"], r["toc_bad"], len(nt), len(nb)))
                    sh["toc"] = nt; sh["tocQA"] = 1; changed = True
            # ب) نص خام لم يدقق: يدخل حلقة التدقيق على الصور
            if r["raw"] and not b.get("ocr") and not b.get("hidden") and b.get("img") == "r2":
                sh["unrev"] = sorted(set(sh.get("unrev") or []) | {i for i, p in enumerate(sh["pages"]) if len(words(p)) >= 5})
                b.update({"ocr": True, "ocrEngine": "tesseract", "unrev": len(sh["unrev"]), "lite": len(sh.get("lite") or [])}); cat_changed = True; changed = True
                log.append("أُدخل التدقيق على الصور: %s «%s» (%d صفحة)" % (b["id"], r["t"], len(sh["unrev"])))
            # ج) الصفحات المعيبة أولًا بالنموذج الأساسي
            if b.get("ocr"):
                vs = SV.status(b["id"], sh)  # صفحات العينة المخالفة للصورة (لم يتغير نصها بعد)
                vbad = [] if not vs else [p["i"] for p in (SV.jl(os.path.join(SV.OUT, b["id"] + ".json"), {}).get("pages") or []) if p["errs"] and p["sig"] == SV.sig(sh["pages"][p["i"]] if p["i"] < len(sh["pages"]) else "")]
                want = [i for i in vbad + r["dup"] + r["bad"] + r["empty"]]
                cur = list(sh.get("focus") or [])
                tries = {int(k): v for k, v in (sh.get("qaTry") or {}).items()}  # محاولتان لكل صفحة: ما بقي معيبًا بعدهما يُترك للمراجعة البشرية
                add = [i for i in dict.fromkeys(want) if i not in cur and tries.get(i, 0) < 2][:max(0, FOCUS_MAX - len(cur))]
                if add:
                    for i in add: tries[i] = tries.get(i, 0) + 1
                    sh["focus"] = cur + add; sh["qaTry"] = {str(k): v for k, v in sorted(tries.items())}; changed = True
                    log.append("قُدّمت للقراءة من الصورة: %s %d صفحة" % (b["id"], len(add)))
            if changed:
                open(sp, "w", encoding="utf-8").write(json.dumps(sh, ensure_ascii=False, separators=(",", ":")))
                r = audit_book(b, sh)
        res.append(r)
    # د) الأولوية: طلبات الإدارة كما هي، ثم كتب الدعوة الأسوأ جودة (الظاهرة للزوار أولًا)
    if fix:
        items = list(rq.get("items") or [])
        worst = sorted([r for r in res if r["kind"] == "text" and r["score"] is not None and r["score"] < 90 and not r["hidden"]],
                       key=lambda r: (0 if r.get("raw") else 1, r["score"]))
        for r in worst:
            if r["id"] not in items: items.append(r["id"])
        if items != rq.get("items"):
            rq["items"] = items; json.dump(rq, open(rq_path, "w", encoding="utf-8"), ensure_ascii=False)
        if cat_changed:
            cat["version"] = int(datetime.datetime.now().timestamp() * 1000)
            json.dump(cat, open(cp, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    if only:
        for r in res: print(json.dumps({k: v for k, v in r.items() if k not in ("bad", "dup", "empty", "toc_bad_k", "pl_nonmono")}, ensure_ascii=False))
        print("\n".join(log)); return
    txt = [r for r in res if r["kind"] == "text"]
    oth = [r for r in res if r["kind"] in ("digital", "tafrigh")]
    sc = [r for r in res if r["kind"] in ("text", "image")]
    grade = lambda L, g: sum(1 for r in L if r["grade"] == g)
    summ = {"date": today, "books": len(sc), "text": len(txt), "image_only": len(sc) - len(txt),
            "other": len(oth), "tafrigh": sum(1 for r in oth if r["kind"] == "tafrigh"), "other_ready": grade(oth, "جاهز للإطلاق"),
            "other_ok": grade(oth, "مقبول يحتاج مراجعة"), "other_not": grade(oth, "غير جاهز"),
            "other_avg": round(sum(r["score"] for r in oth) / max(1, len(oth)), 1),
            "ready": sum(1 for r in txt if r["grade"] == "جاهز للإطلاق"), "ok": sum(1 for r in txt if r["grade"] == "مقبول يحتاج مراجعة"),
            "not_ready": sum(1 for r in txt if r["grade"] == "غير جاهز"), "raw": sum(1 for r in txt if r.get("raw")),
            "bad_pages": sum(len(r["bad"]) for r in txt), "dup_pages": sum(len(r["dup"]) for r in txt), "empty_pages": sum(len(r["empty"]) for r in txt),
            "toc_bad": sum(r["toc_bad"] for r in txt), "toc_n": sum(r["toc_n"] for r in txt), "pl_default": sum(1 for r in txt if r["pl_default"]),
            "pending": sum(r["unrev"] + r["lite"] for r in txt), "verified": sum(1 for r in txt if r.get("ver")),
            "ver_ok": sum(1 for r in txt if r.get("ver") and r["ver"]["rate"] <= VER_READY), "avg": round(sum(r["score"] for r in txt) / max(1, len(txt)), 1)}
    os.makedirs(os.path.join(D, "qa"), exist_ok=True)
    json.dump({"upd": today, "summary": summ, "fix_log": log, "books": sorted(res, key=lambda r: (r["score"] is None, r["score"] or 0))},
              open(os.path.join(D, "qa", "scan-qa.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    write_report(summ, res, log)
    print(json.dumps(summ, ensure_ascii=False)); print("\n".join(log))


def write_report(s, res, log):
    L = ["# تقرير الحصر الشامل لجودة الكتب المصورة — مكتبة الدعوة", "",
         "> يولّده `tools/scan-qa.py` (حتمي، بلا نموذج). آخر تشغيل: %s. المنهج والقرارات في docs/scan-qa.md." % s["date"], "",
         "## الخلاصة", "",
         "| البند | العدد |", "|---|---|",
         "| كتب مكتبة الدعوة ذات المصورة | %d (نصية %d، مصورة فقط %d) |" % (s["books"], s["text"], s["image_only"]),
         "| جاهز للإطلاق (٩٠ فأكثر) | %d |" % s["ready"], "| مقبول يحتاج مراجعة (٧٥–٩٠) | %d |" % s["ok"], "| غير جاهز (دون ٧٥ أو نص خام) | %d |" % s["not_ready"],
         "| كتب نصها خام من Tesseract (لم يكتمل تدقيقها على الصور) | %d |" % s["raw"],
         "| صفحات مشوهة / مكررة عن سابقتها / فارغة بين ممتلئتين | %d / %d / %d |" % (s["bad_pages"], s["dup_pages"], s["empty_pages"]),
         "| عناوين فهارس معيبة | %d من %d |" % (s["toc_bad"], s["toc_n"]),
         "| كتب لم تُقرأ أرقام مطبوعها | %d |" % s["pl_default"],
         "| صفحات تنتظر التدقيق على الصور | %d |" % s["pending"],
         "| كتب قيست مطابقتها للمصورة بالعينة / ثبتت مطابقتها (≤ %s خطأ لكل ألف كلمة) | %d / %d من %d |" % (VER_READY, s["verified"], s["ver_ok"], s["text"]),
         "| متوسط الدرجة الحقيقية | %s |" % s["avg"], "",
         "### كتب الدعوة بلا مصورة (نص إلكتروني أو تفريغ صوتي)", "",
         "| البند | العدد |", "|---|---|",
         "| الكتب | %d (منها تفريغ آلي من الصوت %d) |" % (s["other"], s["tafrigh"]),
         "| جاهز / مقبول / غير جاهز | %d / %d / %d |" % (s["other_ready"], s["other_ok"], s["other_not"]),
         "| متوسط الدرجة | %s |" % s["other_avg"], ""]
    if log: L += ["## ما أُصلح في آخر تشغيل", ""] + ["- " + x for x in log] + [""]
    for head, kinds in (("الكتب المصورة مرتبة من الأسوأ", ("text", "image")), ("كتب بلا مصورة مرتبة من الأسوأ", ("digital", "tafrigh"))):
      L += ["", "## " + head, "", "| الدرجة | الحكم | الكتاب | المعرّف | المشكلات |", "|---|---|---|---|---|"]
      for r in sorted([r for r in res if r["kind"] in kinds], key=lambda r: (r["score"] is None, r["score"] or 0)):
        L.append("| %s | %s | %s | `%s` | %s |" % ("—" if r["score"] is None else r["score"], r["grade"], (r["t"] or "").replace("|", "/"), r["id"], "؛ ".join(r["issues"]) or "—"))
    open(os.path.join(ROOT, "docs", "scan-qa-report.md"), "w", encoding="utf-8").write("\n".join(L) + "\n")


if __name__ == "__main__":
    main()
