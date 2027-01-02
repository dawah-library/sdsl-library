#!/usr/bin/env python3
"""هوية الكتاب: هل العنوان والمؤلف والقسم المسجلة في الفهرس هي حقًّا لهذا الكتاب؟ (طلب المدير ٢ يناير ٢٠٢٧، ق-١٠٠)

فحص مستقل لكل كتاب، الظاهر والمخفي، بلا حصة، من شواهد لا علاقة لها بمن أدخل الكتاب:
  • فهرس «تراث»: الكتاب المستجلب منه يُعرف برقمه، وغيره بعنوانه؛ ومنه المؤلف والفن.
  • صفحة العنوان المطبوعة (data/qa/authors-verify.json، يقرؤها tools/author-verify.py في المهمة نفسها).
الشرح يُنسب إلى شارحه لا إلى صاحب المتن (تنبيه المدير ٢ يناير ٢٠٢٧): فاسم صاحب المتن على الغلاف ليس مخالفة، وشرح مسجل باسم صاحب
المتن مخالفة، والشرح الذي متنه عندنا يُربط به (sharh في الفهرس).
  • بطاقة الكتاب المستخرجة من نصه، وصفحاته الأولى.
ولا يُغيَّر الفهرس إلا بما في data/identity.json (ok صحيح كما هو، وfix تصحيح ثابت بشاهده)، ولا يُكتب فوق تعديل لاحق (was).

  python3 tools/identity.py check              الفحص ← data/qa/identity.json وdocs/identity-report.md
  python3 tools/identity.py apply [--dry]      يطبق التصحيحات المعتمدة على data/catalog.json
  python3 tools/identity.py gate <المعرّفات>    يمنع إظهار كتاب لم تثبت هويته
  python3 tools/identity.py covers <المعرّفات>  صور الغلاف وصفحة العنوان للمراجعة ← out/covers"""
import datetime, importlib.util, json, os, re, sys, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
P = lambda *a: os.path.join(ROOT, *a)
CAT, DEC, OUT, REP = P("data", "catalog.json"), P("data", "identity.json"), P("data", "qa", "identity.json"), P("docs", "identity-report.md")
jl = lambda p, d=None: json.load(open(p, encoding="utf-8")) if os.path.exists(p) else d
_s = importlib.util.spec_from_file_location("author_verify", P("tools", "author-verify.py")); AV = importlib.util.module_from_spec(_s); _s.loader.exec_module(AV)
TODAY = datetime.date.today().isoformat()
NAMES = {"author": "المؤلف", "title": "العنوان", "topic": "القسم", "col": "المكتبة", "proof": "الشاهد", "matn": "المتن المشروح"}
# فن الكتاب في فهرس «تراث» ← أقسامنا المقبولة له؛ وما ليس هنا (الجوامع، كتب عامة، الفهارس) لا يُحكم به
CATS = {1: "t1", 2: "t1 t19", 3: "t2 t12 t15", 4: "t12 t2 t16 t15", 5: "t12", 6: "t3 t4 t11 t6", 7: "t3 t4 t11", 8: "t3 t13", 9: "t3 t13", 10: "t13 t3 t11", 11: "t14", 12: "t4 t14",
        14: "t4", 15: "t4", 16: "t4", 17: "t4", 18: "t4", 19: "t4", 20: "t7 t4", 21: "t4", 22: "t4 t1", 23: "t6 t11 t17 t20", 24: "t5", 25: "t18 t5", 26: "t18 t5", 27: "t18", 28: "t18",
        29: "t15 t16 t17", 30: "t16 t12", 31: "t15", 32: "t17 t15", 33: "t15 t17", 34: "t17", 35: "t15 t17"}
# ما يدل عليه العنوان دلالة ظاهرة، أولها أولاها (كتب لا يعرفها «تراث»)
RULES = [(r"اصول الفقه|الورقات", "t14"), (r"^(ال)?فقه (المنهجي|السنه|الصيام|الصلاه|الحج|الزكاه)|منار السبيل|احكام (الصيام|الحج|الصلاه)|بلوغ المرام", "t4"),
         (r"اشراط الساعه|العقيده|التوحيد|الايمان|توسل|القدر|الارجاء|الالحاد|اسماء الله|الواسطيه|الشهادتان|كلمه النجاه|كشف الشبهات|الدين الابراهيمي|الولاء والبراء|الشرك", "t1 t19"),
         (r"^تفسير|سوره|قصص القران", "t2"), (r"التجويد|التلاوه", "t12"), (r"مصطلح", "t13"), (r"صحيح (مسلم|البخاري)|^سنن|^مسند", "t3"),
         (r"السيره|الرحيق", "t5"), (r"اعلام السلف|^تاريخ|^ذكريات", "t18"), (r"الفتن|التجريح|المنهج السلفي|السلفيه", "t19 t1 t20 t18 t7"), (r"حزب النور|الامامه|العمل السياسي", "t7"),
         (r"الاجروميه|النحو|الصرف", "t15"), (r"الاذكار|طلب العلم", "t11"), (r"تزكيه|القلوب|الزهد", "t6"), (r"تربيه|وعاشروهن", "t8")]


def key(t):
    """كلمات العنوان وحدها: بلا الجزء والطبعة والمحقق وما بين القوسين."""
    return " ".join(AV.bare(re.split(r"\s[—–-]\s*ج|:|\s-\s?(?:ط|ت)\s|\sط\s", t or "")[0])).replace("اسحق", "اسحاق")


def turath(path=None):
    f = path or os.environ.get("TURATH_INDEX")
    try: d = jl(f) if f else json.loads(urllib.request.urlopen(urllib.request.Request("https://files.turath.io/data-v3.json", headers={"User-Agent": "sdsl-bot"}), timeout=120).read())
    except Exception as e: print("تعذر فهرس «تراث»:", str(e)[:120]); return None
    ix = {}
    for x in d["books"].values():
        k = key(x["name"]); ix.setdefault(k, []).append(x)
        for w in k.split(): ix.setdefault(("w", w), []).append(x)
    return {"b": d["books"], "a": {i: a["name"] for i, a in d["authors"].items()}, "ix": ix}


def works(cat):
    """العمل الواحد مرة واحدة ولو كان مجلدات؛ والمدموج في غيره لا يُفحص."""
    S = {}
    for b in cat["books"]:
        if b.get("type", "book") != "book" or b.get("mergedInto") or b.get("demo"): continue
        S.setdefault(b.get("set") or b["id"], []).append(b)
    return {k: sorted(v, key=lambda b: b.get("vol") if b.get("vol") is not None else 1) for k, v in S.items()}


def same(a, b, alias):
    if not a or not b: return False
    n = lambda s: " ".join(AV.bare(s)).replace("اسحق", "اسحاق")
    return AV.same(n(a), n(b)) or any({n(a), n(b)} <= {n(x) for x in g} for g in alias)


SHARH = re.compile(r" (ال|ل|ب|بال)?(شرح|شروح|حاشيه|تعليق|تعليقات|شرحها|شرحه) | علي (متن|كتاب|شرح) ")
DROP = {"متن", "كتاب", "نص", "مشكول"}


def find_matn(k, title, W):
    """الكتاب المشروح: كتاب عندنا عنوانه داخل عنوان هذا الشرح. يعيد مدخله أو None."""
    S = " " + " ".join(AV.bare(re.sub(r"[()«»]", " ", title))) + " "
    if not SHARH.search(S) or " مختصر " in S: return None
    best, n = None, 0
    for k2, v in W.items():
        w = [x for x in key(v[0].get("setTitle") or v[0].get("title")).split() if x not in DROP]; m = " ".join(w)
        if k2 == k or not (len(w) >= 2 or len(m) >= 8) or SHARH.search(" " + m + " ") or m == S.strip(): continue
        if any(" " + p + m + " " in S for p in ("", "ل", "ب")) and len(w) > n: best, n = v[0], len(w)
    return best


def first_text(b):
    t = jl(P("data", "books", b["id"] + ".json")) or {}
    return " ".join((t.get("pages") or [])[:5])


def find_turath(T, b, name, title, alias):
    """سجل الكتاب في «تراث»: برقمه إن استُجلب منه، وإلا بعنوانه مع مؤلفه، وإلا بعنوان لا يشاركه فيه غيره."""
    m = re.search(r"كتاب (\d+)", b.get("source") or "") if re.search(r"turath|تراث", b.get("source") or "") else None
    if m and m.group(1) in T["b"]: return T["b"][m.group(1)], "رقم"
    for alt in re.findall(r"\((.*?)\)", title):  # «… (تفسير ابن كثير)»: الاسم المشهور بين القوسين
        x, how = find_turath(T, {}, name, alt, alias) if len(AV.bare(alt)) >= 2 else (None, None)
        if how == "عنوان ومؤلف": return x, how
    k = key(title); W = set(k.split())
    if not W: return None, None
    au = lambda x: T["a"].get(str(x["author_id"]), "")
    ex = T["ix"].get(k) or []
    for x in ex:
        if same(au(x), name, alias): return x, "عنوان ومؤلف"
    if len(W) >= 2:
        near = min((T["ix"].get(("w", w)) or [] for w in W), key=len)
        for x in sorted(near, key=lambda x: abs(len(key(x["name"]).split()) - len(W))):
            X = set(key(x["name"]).split())
            if len(X) >= 2 and (W <= X or X <= W) and same(au(x), name, alias): return x, "عنوان ومؤلف"
    if len(W) >= 3 and len({x["author_id"] for x in ex}) == 1: return ex[0], "عنوان"
    return None, None


def judge(v, A, T, V, dec, text=None, W=None):
    """الحكم على كتاب: المخالفات، وما ثبت، والمقترح."""
    b = v[0]; k = b.get("set") or b["id"]; title = b.get("setTitle") or b.get("title") or ""; name = (A.get(b.get("authorId")) or {}).get("name", ""); alias = dec.get("alias") or []
    bad, proof, prop = {}, [], {}
    ok = (dec.get("ok") or {}).get(k) or {}
    card = b.get("card") or {}; ver = V.get(b["id"]) or {}
    nm_ = lambda i: (A.get(i) or {}).get("name", ""); W = W or {}
    m = next((z for q in W.values() for z in q if z["id"] == b.get("sharh")), None) or find_matn(k, title, W)
    ma = [nm_(m.get("authorId"))] if m else []; ma += [b["matnA"]] if b.get("matnA") else []
    is_sharh = bool(m or b.get("matn") or SHARH.search(" " + " ".join(AV.bare(title)) + " "))
    of_matn = lambda n: is_sharh and any(same(n, a, alias) for a in ma)  # الاسم المقروء اسم صاحب المتن
    x, how = find_turath(T, b, name, title, alias) if T else (None, None)
    if x:
        ta = T["a"].get(str(x["author_id"]), "")
        if same(ta, name, alias): proof.append("تراث %s: %s" % (x["id"], ta))
        else: bad["author"] = "في «تراث» (%s): %s" % (x["id"], ta); prop["author"] = ta
        if how == "رقم" and not set(key(x["name"]).split()) & set(key(title).split()): bad["title"] = "في «تراث» (%s): %s" % (x["id"], x["name"]); prop["title"] = x["name"]
        allow = CATS.get(x.get("cat_id"))
        if allow and b.get("topicId") not in allow.split(): bad["topic"] = "فنه في «تراث» غير هذا القسم"; prop["topic"] = allow.split()[0]
    if ver.get("main"):
        if same(ver["main"], name, alias) or AV.matches(ver, name): proof.append("صفحة العنوان: " + ver["main"]); bad.pop("author", None); prop.pop("author", None)
        elif of_matn(ver["main"]): proof.append("صاحب المتن على صفحة العنوان: " + ver["main"])
        else: bad["author"] = "على صفحة العنوان: " + ver["main"]; prop["author"] = ver["main"]
        sh = next((z.get("n") for z in ver.get("names") or [] if isinstance(z, dict) and re.search("شرح|تعليق|شارح|حاشي", z.get("role") or "")), None)
        if is_sharh and sh and not same(sh, name, alias): bad["author"] = "الشارح على صفحة العنوان: " + sh; prop["author"] = sh
    if ver.get("title"):
        a, c = set(key(ver["title"]).split()), set(key(title).split())
        if a and c and len(a & c) * 2 < min(len(a), len(c)): bad["title"] = "على صفحة العنوان: " + ver["title"]; prop["title"] = ver["title"]
    if not proof and not ver.get("main") and "author" not in bad:
        t = text if text is not None else first_text(b); nt = " ".join(AV.bare(t)); nm = " ".join(AV.bare(name))
        if card.get("author") and of_matn(card["author"]): proof.append("صاحب المتن في أول الكتاب: " + card["author"])
        elif card.get("author") and not same(card["author"], name, alias): bad["author"] = "في أول الكتاب: " + card["author"]; prop["author"] = card["author"]
        elif nm and nm in nt: proof.append("الاسم في صفحاته الأولى")
        elif card.get("author"): proof.append("البطاقة: " + card["author"])
    if "title" not in bad and not x and not ver.get("title") and (b.get("ocr") or b.get("col") == "dawah"):
        w = set(key(title).split()); t = text if text is not None else first_text(b)
        if w and len(w & set(AV.bare(t + " " + (card.get("title") or "")))) * 2 < len(w): bad["title"] = "لم يُعثر على العنوان في صفحاته الأولى"
    if "topic" not in bad and not (x and CATS.get(x.get("cat_id"))):
        r = next((r for p, r in RULES if re.search(p, key(title))), None)
        if r and b.get("topicId") not in r.split(): bad["topic"] = "العنوان ظاهر في قسم آخر"; prop["topic"] = r.split()[0]
    if m and same(nm_(m.get("authorId")), name, alias) and "author" not in bad: bad["author"] = "شرح مسجل باسم صاحب المتن: يُنسب إلى شارحه"
    if "author" in bad and not is_sharh and prop.get("author"):  # قد يكون شرحًا لكتاب هذا المؤلف ولم يُكتب ذلك في عنوانه
        o = next((z[0] for q, z in W.items() if q != k and same(nm_(z[0].get("authorId")), prop["author"], alias)), None)
        if o: bad["author"] += " (وله كتب في الموقع: تأكد أن الكتاب ليس شرحًا لأحدها، فالشرح لشارحه)"; prop.pop("author")
    if m and not b.get("sharh"): bad["matn"] = "شرح لكتاب «%s» لـ%s وهو في الموقع غير مربوط به" % (m.get("setTitle") or m.get("title"), nm_(m.get("authorId"))); prop["matn"] = m["id"]
    if not b.get("topicId"): bad["topic"] = "بلا قسم"
    ac = (A.get(b.get("authorId")) or {}).get("col")
    if ac == "dawah" and b.get("col") == "turath": bad["col"] = "المؤلف من مشايخ الدعوة والكتاب في قسم آخر"
    if len({(z.get("authorId"), z.get("topicId")) for z in v}) > 1: bad["topic"] = "مجلداته مختلفة القسم أو المؤلف"
    if not proof and not bad: bad["proof"] = "لا شاهد مستقل على المؤلف بعد"
    for f in list(bad):
        if f in (ok.get("f") or []): bad.pop(f); prop.pop(f, None); proof.append("راجعه %s: %s" % (ok.get("by", "الوكيل"), ok.get("why", "")))
    return {"id": k, "b": b["id"], "t": title, "a": name, "tp": b.get("topicId") or "", "hid": bool(b.get("hidden")), "bad": bad, "prop": prop, "proof": proof[:3]}


def check(ids=None, T=None):
    cat = jl(CAT); dec = jl(DEC, {}) or {}; A = {a["id"]: a for a in cat["authors"]}; V = jl(AV.OUT, {}) or {}
    T = T or turath(); R = {}; W = works(cat)
    for k, v in W.items():
        if ids and k not in ids and not any(b["id"] in ids for b in v): continue
        R[k] = judge(v, A, T, V, dec, W=W)
    return R, cat, bool(T)


def write(R, cat):
    tp = {t["id"]: t["name"] for t in cat["topics"]}; bad = [r for r in R.values() if set(r["bad"]) - {"proof"}]; un = [r for r in R.values() if set(r["bad"]) == {"proof"}]
    json.dump({"at": TODAY, "n": len(R), "ok": len(R) - len(bad) - len(un), "bad": bad, "un": [{k: r[k] for k in ("id", "b", "t", "a", "hid")} for r in un]}, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    c = lambda s: str(s or "—").replace("|", "/").replace("\n", " ")
    L = ["# هوية الكتب: العنوان والمؤلف والقسم", "", "> يولّده `tools/identity.py` يوميًّا بلا حصة. لا يُغيَّر الفهرس إلا بما اعتُمد في `data/identity.json`. آخر تحديث: %s." % TODAY, "",
         "| البند | العدد |", "|---|---|", "| كل الكتب | %d |" % len(R), "| ثبتت هويتها بشاهد مستقل | %d |" % (len(R) - len(bad) - len(un)), "| **فيها مخالفة تنتظر المراجعة** | %d |" % len(bad), "| بلا شاهد بعد | %d |" % len(un), "",
         "## ما ينتظر المراجعة", "", "| الكتاب | المعرّف | المسجل | الملاحظة | المقترح |", "|---|---|---|---|---|"]
    L += ["| %s%s | `%s` | %s، %s | %s | %s |" % (c(r["t"]), " (مخفي)" if r["hid"] else "", r["id"], c(r["a"]), c(tp.get(r["tp"])), "؛ ".join("%s: %s" % (NAMES[f], c(w)) for f, w in r["bad"].items()),
          "؛ ".join("%s: %s" % (NAMES[f], c(tp.get(w, w))) for f, w in r["prop"].items()) or "—") for r in bad]
    L += ["", "## بلا شاهد مستقل بعد", ""] + ["- %s — %s `%s`" % (c(r["t"]), c(r["a"]), r["id"]) for r in un]
    open(REP, "w", encoding="utf-8").write("\n".join(L) + "\n"); return bad, un


FIELDS = {"topicId", "authorId", "title", "setTitle", "col", "source", "sharh", "matn", "matnA", "lnk"}


def apply(cat, dec):
    """يطبق التصحيحات المعتمدة. was القيمة التي صُححت: إن غيّرها أحد بعدها لم تُمس."""
    done = []; A = cat["authors"]
    for k, f in (dec.get("fix") or {}).items():
        v = [b for b in cat["books"] if k in (b.get("set") or b["id"], b["id"]) and not b.get("mergedInto")]
        for fld, (was, new) in (f.get("set") or {}).items():
            if fld not in FIELDS: sys.exit("حقل لا يُصحح هنا: " + fld)
            if fld == "authorId" and isinstance(new, dict):  # مؤلف غير مسجل: يُضاف مرة واحدة
                a = next((a for a in A if a["id"] == new["id"]), None)
                if not a: A.append(new); done.append("مؤلف جديد: " + new["name"])
                new = new["id"]
            elif fld == "authorId" and not any(a["id"] == new for a in A): sys.exit("مؤلف غير موجود: %s" % new)
            elif fld == "sharh" and not any(b["id"] == new for b in cat["books"]): sys.exit("متن غير موجود: %s" % new)
            elif fld == "topicId" and not any(t["id"] == new for t in cat["topics"]): sys.exit("قسم غير موجود: %s" % new)
            for b in v:
                if fld == "title" and len(v) > 1: sys.exit("عنوان المجلدات يصحح بـsetTitle: " + k)
                if (b.get(fld) or "") == (was or "") and b.get(fld) != new: b[fld] = new; done.append("%s: %s ← %s" % (b["id"], fld, str(new)[:60]))
    return done


def covers(ids):
    import subprocess
    argv, sys.argv = sys.argv, sys.argv[:1]; O = AV.load_ocr(); sys.argv = argv
    os.makedirs("out/covers", exist_ok=True)
    for i in ids:
        pdf = O.local_pdf(i)
        if pdf: subprocess.run(["pdftoppm", "-r", "60", "-jpeg", "-f", "1", "-l", "5", pdf, "out/covers/" + i], check=False)


def stored(i, get=None):
    """هل صور الكتاب في المخزن حقًّا؟ علامة img في الفهرس لا تكفي («الرحيق» ج ٢، ٢ يناير ٢٠٢٧)؛ وتعذر السؤال يمنع الإظهار."""
    u = "https://dawahlibrary.org/api/pages?check=1&obj=" + i
    get = get or (lambda: urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "sdsl-bot"}), timeout=30).read())
    for _ in range(3):
        try: return json.loads(get()).get("p1") is True
        except Exception: continue
    return False


def main():
    c, a = sys.argv[1], [x for x in sys.argv[2:] if not x.startswith("--")]
    if c == "covers": return covers(a)
    if c == "apply":
        cat = jl(CAT); done = apply(cat, jl(DEC, {}) or {}); print("\n".join(done) or "لا جديد يُطبَّق")
        if done and "--dry" not in sys.argv:
            import time
            cat["version"] = int(time.time() * 1000); json.dump(cat, open(CAT, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        return
    R, cat, T = check(set(a) if c == "gate" else None)
    if c == "gate":
        if not T: sys.exit("::error::فهرس «تراث» غير متاح، فلا يُحكم على الهوية الآن")
        tg = jl(P("data", "text-gate.json"), {}) or {}; tg = {**(tg.get("b") or {}), **(tg.get("open") or {})}  # محجوب نصه، أو ثبتت صحة ٧٠٪ منه (ق-١٠١)
        for b in cat["books"]:  # يظهر بصوره: فلا بد أن تكون جاهزة، وأن يكون نصه قد قيس: محجوبًا أو بالغًا الحد
            if b["id"] not in a or not b.get("pdf") or not (int(b.get("lite") or 0) or b.get("hw") == "ocr"): continue
            k = b.get("set") or b["id"]
            if not b.get("img"): R[k]["bad"]["proof"] = "صور صفحات %s لم تُجهز (r2.yml)" % b["id"]
            elif b["id"] not in tg: R[k]["bad"]["proof"] = "نص %s الآلي لم يُقس في data/text-gate.json" % b["id"]
            elif not stored(b["id"]): R[k]["bad"]["proof"] = "الفهرس يقول إن صور %s جاهزة، والمخزن لا يجدها (prep-promote.yml بـforce=1)" % b["id"]
        bad = [r for r in R.values() if r["bad"]]
        for r in bad: print("::error::%s «%s»: %s" % (r["id"], r["t"], "؛ ".join(NAMES[f] + ": " + w for f, w in r["bad"].items())))
        if bad: sys.exit("لم تثبت هوية %d كتابًا: يُصحح أو يُعتمد في data/identity.json" % len(bad))
        print("ثبتت هوية %d كتابًا" % len(R)); return
    if not T: print("لا يُكتب تقرير ناقص بلا فهرس «تراث»"); return
    old = {r["id"] for r in (jl(OUT, {}) or {}).get("bad", [])}; bad, un = write(R, cat); new = [r for r in bad if r["id"] not in old]
    print("الكتب %d، تنتظر المراجعة %d، بلا شاهد %d" % (len(R), len(bad), len(un)))
    if new: open(P(".identity.txt"), "w", encoding="utf-8").write("🪪 <b>هوية الكتب</b>: %d كتابًا يحتاج التأكد من عنوانه أو مؤلفه أو قسمه (الإدارة ← هوية الكتب)\n" % len(new) + "\n".join("- %s: %s" % (r["t"][:60], "، ".join(NAMES[f] for f in r["bad"])) for r in new[:25]))


if __name__ == "__main__": main()
