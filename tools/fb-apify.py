#!/usr/bin/env python3
"""المنشورات القديمة لحسابات المشايخ على فيسبوك عبر Apify (طلب المدير ١٩ ديسمبر ٢٠٢٦، ق-٣٥).

الجمع اليومي (tools/fb-harvest.js) يبقى كما هو بالزيارة العادية. وهذه أداة مكمّلة للقديم وحده: تطلب من أداة Apify
(الافتراضي parsebird/facebook-user-posts-scraper، ويُغيَّر بـ APIFY_ACTOR) منشورات كل حساب، ثم تمررها بالمسار نفسه
لأرشيف «تنزيل معلوماتك» (tools/fb-export-import.py enqueue): منشورات الشبهات والردود، بلا قصير ولا مكرر،
إلى «مراجعة المستجلب» بتواريخها؛ لا يُنشر شيء بلا اعتماد الإدارة.

السر: APIFY_TOKEN في أسرار GitHub (لا يُكتب في ملف). حد الإنفاق: --max منشورًا لكل حساب و--budget للتشغيلة كلها، فلا يتجاوز
الرصيد المجاني الشهري. والحالة في data/fb-apify.json (آخر جمع لكل حساب) فلا يُعاد حساب جُمع إلا بـ --again.
مدخلات الأداة تختلف بين أدوات Apify: يُرسل الرابط بأسمائه الشائعة، ويُغيَّر كله بـ APIFY_INPUT (قالب JSON فيه {url} و{max} و{since}).

الاستعمال: python3 tools/fb-apify.py [--src id1,id2] [--max N] [--budget 500] [--since 2015-01-01] [--all] [--again] [--dry]
"""
import argparse, datetime, importlib.util, json, os, re, sys, time, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
STATE = os.path.join(DATA, "fb-apify.json")
spec = importlib.util.spec_from_file_location("fbx", os.path.join(ROOT, "tools", "fb-export-import.py"))
FBX = importlib.util.module_from_spec(spec); spec.loader.exec_module(FBX)

# الترتيب والأعداد في data/fb-apify-order.json (الأولى باختيار المدير ٥٠٠، والثانية ٢٠٠، والثالثة ٥٠)


def order():
    o = J(os.path.join(DATA, "fb-apify-order.json"), {}) or {}
    seen, out = set(o.get("skip") or []), []
    for t in o.get("tiers") or []:
        for i in t.get("ids") or []:
            if i not in seen: seen.add(i); out.append((i, int(t.get("max") or 50)))
    return out, seen


def J(p, d=None):
    try: return json.load(open(p, encoding="utf-8"))
    except Exception: return d


def actor_input(url, mx, since):
    tpl = os.environ.get("APIFY_INPUT", "").strip()
    if tpl:
        return json.loads(tpl.replace("{url}", url).replace("{max}", str(mx)).replace("{since}", since or ""))
    # حقول أداة parsebird كما في مخططها (findPostsBy، targets، maxPostsPerTarget، startDate)
    d = {"findPostsBy": "timeline", "targets": [url], "maxPostsPerTarget": mx}
    if since: d["startDate"] = since
    px = (os.environ.get("APIFY_PROXY") or "").strip().upper()  # RESIDENTIAL: شبكة المنازل لما يحدّه فيسبوك من عناوين الخوادم
    if px: d["proxyConfiguration"] = {"useApifyProxy": True, "apifyProxyGroups": [px]}
    return d


def run_actor(url, mx, since):
    tok = os.environ.get("APIFY_TOKEN", "").strip()
    if not tok: sys.exit("APIFY_TOKEN غير مضبوط في أسرار GitHub.")
    actor = (os.environ.get("APIFY_ACTOR") or "parsebird~facebook-user-posts-scraper").strip().replace("/", "~")
    # سقف المال لكل طلب (لأدوات الدفع بالحدث) مع سقف العدد؛ الافتراضي سعر العدد المطلوب (٠٫٣ سنت للمنشور في الخطة المجانية) وهامش صغير، ويُغيَّر بـ APIFY_MAX_USD
    q = urllib.parse.urlencode({"maxItems": mx, "timeout": 600, "maxTotalChargeUsd": os.environ.get("APIFY_MAX_USD") or "%.2f" % (mx * 0.0031 + 0.02)})
    req = urllib.request.Request("https://api.apify.com/v2/acts/%s/run-sync-get-dataset-items?%s" % (actor, q),
                                 data=json.dumps(actor_input(url, mx, since)).encode(), method="POST",
                                 headers={"content-type": "application/json", "authorization": "Bearer " + tok})
    with urllib.request.urlopen(req, timeout=660) as r:
        return json.loads(r.read().decode("utf-8") or "[]")


def api_get(path):
    tok = os.environ.get("APIFY_TOKEN", "").strip()
    req = urllib.request.Request("https://api.apify.com/v2/" + path, headers={"authorization": "Bearer " + tok})
    with urllib.request.urlopen(req, timeout=60) as r: return r.read().decode("utf-8", "replace")


def diagnose(body):
    """عند فشل تشغيل الأداة: آخر سجلها، ومثال مدخلاتها من صفحتها، ليُضبط APIFY_INPUT (لا يُطبع الرمز)."""
    m = re.search(r"run ID: ([A-Za-z0-9]+)", body or "")
    try:
        if m:
            L = api_get("actor-runs/%s/log" % m.group(1)).splitlines()
            print("— سجل الأداة (أوله وأسطر الأخطاء) —\n" + "\n".join(L[:30] + [x for x in L[30:] if re.search(r"(?i)error|input|invalid|required|warn|exception:", x)][:40]))
    except Exception as e: print("تعذر قراءة السجل:", e)
    try:
        actor = (os.environ.get("APIFY_ACTOR") or "parsebird~facebook-user-posts-scraper").strip().replace("/", "~")
        d = json.loads(api_get("acts/" + actor)).get("data") or {}
        ex = (d.get("exampleRunInput") or {}).get("body")
        print("— مثال مدخلات الأداة —\n" + str(ex)[:1500])
        print("— التسعير —\n" + json.dumps(d.get("pricingInfos") or d.get("pricingInfo") or "", ensure_ascii=False)[:2500])
    except Exception as e: print("تعذر قراءة وصف الأداة:", e)


def log_last():
    try:
        actor = (os.environ.get("APIFY_ACTOR") or "parsebird~facebook-user-posts-scraper").strip().replace("/", "~")
        L = api_get("acts/%s/runs/last/log" % actor).splitlines()
        print("\n".join(x[25:300] for x in L if "INFO" in x or "WARN" in x or "ERROR" in x or "rror" in x)[-4000:])
    except Exception as e: print("تعذر قراءة السجل:", e)


def schema():
    """أسماء حقول مدخلات الأداة من بنائها الافتراضي، لضبط حد العدد إن رجع أقل من المطلوب."""
    try:
        actor = (os.environ.get("APIFY_ACTOR") or "parsebird~facebook-user-posts-scraper").strip().replace("/", "~")
        d = json.loads(api_get("acts/%s/builds/default" % actor)).get("data") or {}
        sc = d.get("inputSchema") or (d.get("actorDefinition") or {}).get("input") or {}
        if isinstance(sc, str): sc = json.loads(sc)
        for k, v in (sc.get("properties") or {}).items():
            print("  حقل:", k, "|", v.get("type"), "|", str(v.get("default", "")), "|", str(v.get("title", ""))[:80])
    except Exception as e: print("تعذر قراءة حقول الأداة:", e)


class _NoRedir(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k): return None


def resolve_share(s):
    """رابط مشاركة (facebook.com/share/...) ← رابط الحساب من تحويل فيسبوك نفسه، ويُحفظ في sources.json ليدخل الجمع اليومي.
    إن تعذر بقي رابط المشاركة كما هو (تفتحه أداة Apify غالبًا)."""
    u = s.get("_prof") or ""
    if "/share/" not in u: return u
    op = urllib.request.build_opener(_NoRedir)
    for _ in range(4):
        try:
            r = op.open(urllib.request.Request(u, headers={"user-agent": "Mozilla/5.0", "accept-language": "ar"}), timeout=20); loc = r.headers.get("location")
        except urllib.error.HTTPError as e: loc = e.headers.get("location")
        except Exception: return s["_prof"]
        if not loc: break
        u = urllib.parse.urljoin(u, loc)
        if "/share/" not in u: break
    m = re.match(r"https?://(?:www\.|m\.)?facebook\.com/(profile\.php\?id=(\d+)|[A-Za-z0-9.]+)/?", u or "")
    if not m or "login" in u or m.group(1) in ("share", "login"): print("تعذر تحويل رابط المشاركة:", s["id"]); return s["_prof"]
    fb = m.group(2) or m.group(1); prof = "https://www.facebook.com/" + (("profile.php?id=" + fb) if m.group(2) else fb + "/")
    p = os.path.join(DATA, "sources.json"); raw = open(p, encoding="utf-8").read(); sj = json.loads(raw)
    for x in (sj if isinstance(sj, list) else sj.get("sources") or []):
        if x.get("id") == s["id"]: x["fb"] = fb; x["url"] = prof
    out = json.dumps(sj, ensure_ascii=False, indent=1) if "\n " in raw[:50] else json.dumps(sj, ensure_ascii=False, separators=(",", ":"))  # يحفظ تنسيق الملف
    open(p, "w", encoding="utf-8").write(out + ("\n" if raw.endswith("\n") else ""))
    print("رابط المشاركة ←", prof); return prof


def pick(o, *keys):
    for k in keys:
        v = o.get(k)
        if v not in (None, "", [], {}): return v
    return None


def ts_of(v):
    if isinstance(v, (int, float)): return int(v / 1000 if v > 1e12 else v)
    s = str(v or "").strip()
    if re.fullmatch(r"\d{9,13}", s): return ts_of(int(s))
    for f in ("%Y-%m-%dT%H:%M:%S.%fZ", "%Y-%m-%dT%H:%M:%SZ", "%Y-%m-%dT%H:%M:%S%z", "%Y-%m-%d %H:%M:%S", "%Y-%m-%d"):
        try:
            d = datetime.datetime.strptime(s, f)
            return int((d if d.tzinfo else d.replace(tzinfo=datetime.timezone.utc)).timestamp())
        except ValueError: pass
    return 0


def norm_items(items):
    """[(طابع زمني، النص، العنوان، الرابط)] من مخرجات أي أداة: أسماء الحقول الشائعة للنص والتاريخ والرابط."""
    out = []
    for o in items if isinstance(items, list) else []:
        if not isinstance(o, dict): continue
        txt = pick(o, "text", "postText", "message", "content", "post_text", "caption", "description")
        ts = ts_of(pick(o, "timestamp", "time", "date", "createdAt", "created_time", "publishedAt", "postedAt", "creation_time"))
        url = pick(o, "url", "postUrl", "post_url", "link", "permalink", "facebookUrl", "topLevelUrl")
        if isinstance(txt, str) and txt.strip() and ts:
            out.append((ts, txt.strip(), "", url if isinstance(url, str) and "facebook.com" in url else ""))
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", default=""); ap.add_argument("--max", type=int, default=0); ap.add_argument("--budget", type=int, default=800)
    ap.add_argument("--since", default=""); ap.add_argument("--all", action="store_true"); ap.add_argument("--again", action="store_true")
    ap.add_argument("--dry", action="store_true"); ap.add_argument("--resolve-only", action="store_true")
    a = ap.parse_args()
    if a.resolve_only:  # تحويل روابط المشاركة وحده (يُستدعى في fb-harvest.yml فيدخل الحساب الجمع اليومي)
        sj = J(os.path.join(DATA, "sources.json"), {}); S = sj if isinstance(sj, list) else (sj.get("sources") or [])
        for x in S:
            if x.get("type") == "facebook" and not x.get("fb") and "/share/" in str(x.get("url", "")):
                s = FBX.source(x["id"]); s and resolve_share(s)
        return
    st = J(STATE, {"note": "آخر جمع لكل حساب عبر Apify (tools/fb-apify.py)", "acc": {}}); st.setdefault("acc", {})
    ordered, seen = order(); cap = dict(ordered)
    if a.src: ids = [x.strip() for x in a.src.split(",") if x.strip()]
    else:
        sj = J(os.path.join(DATA, "sources.json"), {}); S = sj if isinstance(sj, list) else (sj.get("sources") or [])
        rest = [x["id"] for x in S if x.get("aid") and x.get("on") is not False and (x.get("fb") or "facebook.com" in str(x.get("url", ""))) and x["id"] not in seen]
        ids = [i for i, _ in ordered] + rest
    left, rep = a.budget, []
    for sid in ids:
        if left <= 0: break
        if not a.again and sid in st["acc"] and not st["acc"][sid].get("err"): continue  # الخطأ لا يُعدّ جمعًا
        s = FBX.source(sid)
        if not s: print("تخطٍّ (ليس حساب فيسبوك):", sid); continue
        want = min(a.max, cap.get(sid, 50)) if a.max > 0 else cap.get(sid, 50)
        # الحساب لا يُقسم بين تشغيلتين (الأداة تبدأ من الأحدث دائمًا فيتكرر المدفوع): يُترك للتشغيلة التالية إن لم يتسع له الباقي، إلا أول حساب
        if want > left and left < a.budget: break
        mx = min(want, left)
        if not a.dry: s["_prof"] = resolve_share(s)
        try: items = run_actor(s["_prof"], mx, a.since)
        except Exception as e:
            body = ""
            try: body = e.read().decode("utf-8", "replace")[:500]  # نص خطأ Apify (لا يحوي الرمز)
            except Exception: pass
            print("تعذر الجمع لـ", sid, ":", str(e)[:200], body)
            if "run-failed" in body or "did not succeed" in body: diagnose(body); st["acc"][sid] = {"at": time.strftime("%Y-%m-%d"), "err": body[:300]}; break
            if getattr(e, "code", 0) in (401, 402, 403, 404): print("خطأ في الرمز أو اسم الأداة أو الرصيد: توقف التشغيلة"); st["acc"][sid] = {"at": time.strftime("%Y-%m-%d"), "err": (str(e) + " " + body)[:300]}; break
            st["acc"][sid] = {"at": time.strftime("%Y-%m-%d"), "err": str(e)[:200]}; continue
        if isinstance(items, list) and len(items) < mx / 2: print("رجع", len(items), "من", mx, "؛ آخر سجل الأداة:"); log_last()
        posts = norm_items(items); left -= max(len(items) if isinstance(items, list) else 0, 1)
        if items and not posts: print("تنبيه: مخرجات الأداة بلا حقول نص/تاريخ معروفة؛ أول عنصر:", json.dumps(items[0], ensure_ascii=False)[:400])
        n = FBX.enqueue(s, posts, a.all, 200, 400, a.dry, tag="apify")
        old = min((p[0] for p in posts), default=0)
        st["acc"][sid] = {"at": time.strftime("%Y-%m-%d"), "got": len(posts), "queued": n,
                          "oldest": datetime.datetime.fromtimestamp(old, datetime.timezone.utc).strftime("%Y-%m-%d") if old else ""}
        if n: rep.append("%s: %d" % (s.get("name", sid), n))
    if not a.dry:
        json.dump(st, open(STATE, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        if rep: open(os.path.join(ROOT, ".fb-export-report.txt"), "w", encoding="utf-8").write(
            "📘 <b>منشورات فيسبوك القديمة (Apify)</b> في «مراجعة المستجلب» بتواريخها:\n" + "\n".join(rep))
    print("المتبقي من حد التشغيلة:", left)


if __name__ == "__main__":
    main()
