#!/usr/bin/env python3
"""قياس نماذج قراءة الصور المجانية مقابل Gemini على صفحات الكتب المصورة (ق-٣٢، طلب المدير ١٩ ديسمبر ٢٠٢٦:
«فعّل قدرات هذه المفاتيح وحصصها لتسريع عمليات الموقع»، مع الشرط الدائم: لا تمس دقة Gemini).

العينة الذهبية: صفحات حكم Gemini في القياس المقيس (data/qa/verify) بأن نصها يطابق صورتها بلا خطأ، ولم يتغير نصها بعده (sig).
مهمتان لكل صفحة ولكل محرك:
  read   يقرأ المحرك الصورة وحدها ← نسبة تطابق كلماته مع النص الذهبي (بعد تجريد التشكيل وتوحيد الهمزات).
  check  يُعطى الصورة والنص الذهبي بعد دسّ ٣ أخطاء معروفة (إبدال كلمة، وحذف كلمة، وزيادة كلمة) ← كم كشف منها (الاسترجاع)،
         وكم موضعًا زعمه خطأً وليس منها (الإنذار الكاذب). وهذا عمل التدقيق في scan-verify وocr نفسه.
لا يغيّر شيئًا في الكتب. الناتج: tools/aigw-state/vision-bench.json وملخصه vision-bench-<تاريخ>.md.
  python3 tools/vision-bench.py [--n 12] [--per-book 3]
"""
import argparse, base64, importlib.util, difflib, glob, json, os, random, re, subprocess, sys, tempfile, time, urllib.request, urllib.error

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
D = os.path.join(ROOT, "data")
ST = os.path.join(ROOT, "tools", "aigw-state")
SEED = 20261219

ENGINES = [  # المزوّد، النموذج — من قوائم المفاتيح الفعلية (data/qa/free-keys.json)
    # Gemini خارج القياس افتراضيًّا: النص الذهبي حكم Gemini نفسه بمطابقته للصورة، فهو المرجع (VB_GEMINI=1 يضيفه)
    ("nv", "nvidia/nemotron-3.5-super-vl-120b-a12b"),
    ("co", "command-a-vision-07-2025"),
    ("co", "c4ai-aya-vision-32b"),
    ("or", "nvidia/nemotron-3.5-super-vl:free"),
]
URL = {"nv": ("https://integrate.api.nvidia.com/v1/chat/completions", "NVIDIA_API_KEY"),
       "co": ("https://api.cohere.ai/compatibility/v1/chat/completions", "COHERE_API_KEY"),
       "or": ("https://openrouter.ai/api/v1/chat/completions", "OPENROUTER_API_KEY")}

READ = "انسخ النص العربي المطبوع في هذه الصورة كما هو كلمةً كلمة بترتيبه، متنًا وحواشي. لا تشرح ولا تلخص ولا تضف شيئًا. أخرج النص وحده."
CHECK = """أمامك صورة صفحة من كتاب عربي مطبوع، وتحتها نص يُفترض أنه نصها.
قارن النص بالصورة كلمةً كلمة، وأخرج كل موضع يخالف فيه النصُّ الصورة: كلمة مبدلة أو ساقطة من النص أو زائدة فيه.
لا تعدّ اختلاف التشكيل ولا الترقيم ولا تقسيم الأسطر خطأً.
أخرج JSON وحده: {"errs":[{"t":"sub|miss|add","img":"ما في الصورة","txt":"ما في النص"}]}

النص:
%s"""

TASHK = re.compile(r"[\u064B-\u0652\u0670\u0640]")


if os.environ.get("VB_GEMINI") == "1": ENGINES.insert(0, ("gemini", "flash"))


def norm_words(t):
    t = TASHK.sub("", t or "")
    t = re.sub(r"[أإآٱ]", "ا", t).replace("ة", "ه").replace("ى", "ي")
    return re.findall(r"[ء-ي]+", t)


def jl(p, d):
    try: return json.load(open(p, encoding="utf-8"))
    except Exception: return d


def gold(n, per_book):
    spec = importlib.util.spec_from_file_location("sv", os.path.join(ROOT, "tools", "scan-verify.py"))
    sv = importlib.util.module_from_spec(spec); spec.loader.exec_module(sv)
    cand = {}
    for f in sorted(glob.glob(os.path.join(D, "qa", "verify", "*.json"))):
        v = jl(f, {}); bid = v.get("id")
        P = (sv.book_pages(bid).get("pages") or []) if bid else []
        for p in v.get("pages") or []:
            i = int(p["i"])
            if p.get("errs") or i >= len(P) or p.get("w", 0) < 120: continue
            if sv.sig(P[i]) != p.get("sig"): continue  # تغير النص بعد الحكم: لم يعد ذهبيًّا
            cand.setdefault(bid, []).append(i)
    rnd = random.Random(SEED); books = sorted(cand); rnd.shuffle(books)
    out = []
    for bid in books:
        pages = cand[bid][:]; rnd.shuffle(pages)
        out += [(bid, i) for i in pages[:per_book]]
        if len(out) >= n: break
    return sv, out[:n]


def render(O, sv, bid, i, td):
    cat = jl(os.path.join(D, "catalog.json"), {"books": []}); b = next((x for x in cat["books"] if x["id"] == bid), {})
    sh = sv.book_pages(bid); pmap, off = sh.get("pmap") or [], int(b.get("pdfOffset") or 0)
    pn = pmap[i] if i < len(pmap) and pmap[i] else i + 1 + off
    pdf = O.local_pdf(bid)
    if not pdf: return None
    base = os.path.join(td, "%s-%d" % (bid, i))
    subprocess.run(["pdftoppm", "-r", "170", "-gray", "-jpeg", "-f", str(pn), "-l", str(pn), "-singlefile", pdf, base], check=True, capture_output=True, timeout=120)
    return base + ".jpg"


def plant(text, rnd):
    """ثلاثة أخطاء معروفة: إبدال كلمة بكلمة أخرى من الصفحة، وحذف كلمة، وزيادة كلمة. يعيد (النص المعدّل، الكلمات المستهدفة)."""
    toks = text.split()
    idx = [k for k, w in enumerate(toks) if len(norm_words(w)) == 1 and len(norm_words(w)[0]) >= 4]
    if len(idx) < 6: return None, []
    a, b, c = sorted(rnd.sample(idx, 3))
    other = toks[rnd.choice([k for k in idx if k not in (a, b, c)])]
    targets = [norm_words(toks[a])[0], norm_words(toks[b])[0]]
    extra = "والمقصود"
    toks[a] = other
    del toks[b]
    toks.insert(c, extra)
    targets.append(norm_words(extra)[0])
    return " ".join(toks), targets


def call(O, p, m, img, prompt):
    if p == "gemini":
        return O.gemini_call([O.img_part(img), {"text": prompt}], max_tokens=4096, models=O.GMODELS_FULL or None) or ""
    url, env = URL[p]; k = os.environ.get(env, "").strip()
    if not k: raise KeyError(env)
    b64 = base64.b64encode(open(img, "rb").read()).decode()
    body = {"model": m, "temperature": 0, "max_tokens": 4096, "messages": [{"role": "user", "content": [
        {"type": "text", "text": prompt}, {"type": "image_url", "image_url": {"url": "data:image/jpeg;base64," + b64}}]}]}
    r = urllib.request.Request(url, json.dumps(body).encode(), {"Authorization": "Bearer " + k, "Content-Type": "application/json", "User-Agent": "curl/8"})
    j = json.load(urllib.request.urlopen(r, timeout=120))
    out = (j["choices"][0]["message"].get("content") or "")
    if isinstance(out, list): out = "".join(x.get("text", "") for x in out if isinstance(x, dict))
    return re.sub(r"<think>.*?</think>", "", out, flags=re.S).strip()


def score_check(out, targets):
    try:
        t = re.sub(r"^```(?:json)?|```$", "", out.strip()).strip()
        if "{" in t: t = t[t.index("{"):t.rindex("}") + 1]
        errs = json.loads(t).get("errs") or []
    except Exception:
        return None
    found, false = set(), 0
    for e in errs:
        ws = set(norm_words(str(e.get("img", ""))) + norm_words(str(e.get("txt", ""))))
        hit = [x for x in targets if x in ws]
        if hit: found.update(hit)
        else: false += 1
    return {"recall": len(found) / len(targets), "false": false}


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--n", type=int, default=12); ap.add_argument("--per-book", type=int, default=3)
    a = ap.parse_args()
    sv, pages = gold(a.n, a.per_book)
    O = sv.load_ocr()
    print("العينة الذهبية:", len(pages), "صفحة من", len({b for b, _ in pages}), "كتب", flush=True)
    rnd = random.Random(SEED)
    res = {k: {"read": [], "check": [], "err": 0, "ms": []} for k in ("%s|%s" % e for e in ENGINES)}
    with tempfile.TemporaryDirectory() as td:
        for bid, i in pages:
            try: img = render(O, sv, bid, i, td)
            except Exception as e: print("تعذر تصيير", bid, i, e, flush=True); continue
            if not img: continue
            gt = sv.book_pages(bid)["pages"][i]; gw = norm_words(gt)
            planted, targets = plant(gt, rnd)
            for p, m in ENGINES:
                key = "%s|%s" % (p, m); R = res[key]
                if R.get("fails", 0) >= 3: continue  # ثلاثة إخفاقات متتالية: يُترك بقية القياس
                try:
                    t0 = time.time(); out = call(O, p, m, img, READ); R["ms"].append(int((time.time() - t0) * 1000))
                    R["read"].append(round(difflib.SequenceMatcher(None, gw, norm_words(out), autojunk=False).ratio(), 3)); R["fails"] = 0
                    if len(R.setdefault("sample", [])) < 2: R["sample"].append({"page": "%s:%d" % (bid, i), "gold": gt[:160], "out": (out or "")[:300]})
                    if planted:
                        sc = score_check(call(O, p, m, img, CHECK % planted[:9000]), targets)
                        if sc: R["check"].append(sc)
                except KeyError:
                    R["err"] += 1; R["nokey"] = True; R["fails"] = 9
                except urllib.error.HTTPError as e:
                    R["err"] += 1; R["fails"] = R.get("fails", 0) + 1
                    try: R.setdefault("why", "HTTP %d %s" % (e.code, e.read()[:160].decode("utf-8", "ignore")))
                    except Exception: R.setdefault("why", "HTTP %d" % e.code)
                except Exception as e:
                    R["err"] += 1; R["fails"] = R.get("fails", 0) + 1; R.setdefault("why", type(e).__name__ + ": " + str(e)[:120])
            print(" ", bid, i, " | ".join("%s %s" % (k.split("|")[1][-22:], res[k]["read"][-1] if res[k]["read"] else "خطأ") for k in res), flush=True)
            save(res, pages)


def save(res, pages):
    summ = {}
    for k, R in res.items():
        n = len(R["read"]); c = R["check"]
        summ[k] = {"pages": n, "read": round(sum(R["read"]) / n, 3) if n else None,
                   "check_recall": round(sum(x["recall"] for x in c) / len(c), 3) if c else None,
                   "check_false": round(sum(x["false"] for x in c) / len(c), 2) if c else None,
                   "p50_ms": sorted(R["ms"])[len(R["ms"]) // 2] if R["ms"] else None, "err": R["err"], **({"why": R["why"]} if R.get("why") else {}),
                   **({"sample": R["sample"]} if R.get("sample") else {})}
    ref = summ.get("gemini|flash") or {"read": 1.0, "check_recall": None}  # بلا Gemini: المرجع النص الذهبي نفسه (قراءة = ١)
    for k, s in summ.items():
        if ref.get("read") and s.get("read") is not None: s["read_vs_gemini"] = round(s["read"] / ref["read"], 3)
        if ref.get("check_recall") and s.get("check_recall") is not None: s["check_vs_gemini"] = round(s["check_recall"] / ref["check_recall"], 3)
    day = time.strftime("%Y-%m-%d", time.gmtime())
    os.makedirs(ST, exist_ok=True)
    json.dump({"at": day, "seed": SEED, "pages": ["%s:%d" % x for x in pages], "engines": summ}, open(os.path.join(ST, "vision-bench.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    L = ["# قياس قراءة الصور مقابل Gemini — " + day, "", "العينة: %d صفحة ذهبية (حكم Gemini بمطابقتها لصورتها). القراءة = تطابق الكلمات مع النص الذهبي؛ الكشف = نسبة ما كُشف من ٣ أخطاء مدسوسة، والإنذار الكاذب = مواضع زعمها خطأً وليست منها." % len(pages), "",
         "| المحرك | صفحات | القراءة | نسبةً إلى Gemini | الكشف | نسبةً إلى Gemini | إنذار كاذب/صفحة | p50 (مللي ث) | أخطاء |", "|---|---|---|---|---|---|---|---|---|"]
    for k, s in summ.items():
        L.append("| %s | %s | %s | %s | %s | %s | %s | %s | %s |" % (k, s["pages"], s["read"], s.get("read_vs_gemini", "-"), s["check_recall"], s.get("check_vs_gemini", "-"), s["check_false"], s["p50_ms"], s["err"]))
    open(os.path.join(ST, "vision-bench-%s.md" % day), "w", encoding="utf-8").write("\n".join(L) + "\n")
    return L


if __name__ == "__main__":
    main()
