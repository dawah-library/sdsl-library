#!/usr/bin/env python3
"""دفعات فتح الصفحات الداخلية للفهرسة بالتدريج (مالك 55344813): data/seo/open-batches.json = {"batches":[{"name":..,"ids":[..],"at":..}]}.
يولّد: sitemap-open-N.xml (ملفات ثابتة على النطاق نفسه، فلا حاجة إلى نطاق فرعي) ومقطع # OPEN-BATCHES وأسطر الخرائط في robots.txt.
يُستبعد أي كتاب hidden أو demo، وما لم يكتمل تدقيق نصه (data/text-gate.json). لا يحذف شيئًا.

--auto (cf-usage.yml يوميًّا): يفتح الدفعة التالية من كتب الدعوة المدققة إذا اجتمعت الشروط: قياس كامل لاستهلاك الدوال أمس (cf-usage.json)،
وكان دون SEO_MAX_FN (٤٠ ألفًا من ١٠٠ ألف)، ومضى على آخر دفعة SEO_DAYS (٣ أيام). الدفعة حتى SEO_PAGES صفحة (٤٠٠٠)."""
import datetime, json, os, re, sys
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
J = lambda p, d=None: json.load(open(os.path.join(R, p), encoding="utf-8")) if os.path.exists(os.path.join(R, p)) else d
MAXFN, DAYS, PAGES = int(os.environ.get("SEO_MAX_FN", 40000)), int(os.environ.get("SEO_DAYS", 3)), int(os.environ.get("SEO_PAGES", 4000))
SITE = "https://dawahlibrary.org/"

def ready(b, gate):
    return b.get("col") == "dawah" and not (b.get("hidden") or b.get("demo") or b.get("lite") or b.get("unrev") or b["id"] in gate) and (b.get("n") or 0) > 1

def usage(cu, day):
    """(استدعاءات اليوم، سبب التعذر). الأعلى من لوحة Cloudflare وعدّادنا، ولا يُقبل قياس ناقص."""
    d, off = (cu.get("fn_days") or {}).get(day) or {}, (cu.get("functions_per_day") or {}).get(day) or {}
    if off.get("requests"): return max(off["requests"], d.get("n") or 0), None
    if not d.get("n") or d.get("partial") is not False: return None, "لا قياس كامل ليوم " + day
    return d["n"], None

def static_ids():
    """كتب لها صفحات فصول ثابتة (tools/kitab.py): لا تُفتح صفحاتها الداخلية فتتكرر وتستهلك الدوال."""
    try:
        import importlib.util
        s = importlib.util.spec_from_file_location("kitab", os.path.join(R, "tools", "kitab.py")); m = importlib.util.module_from_spec(s); s.loader.exec_module(m)
        return set(m.ids()) | set((J("data/seo/kitab.json", {}) or {}).get("skip") or {})
    except Exception as e: print("::warning::تعذرت قائمة الصفحات الثابتة:", e); return None

def pick(books, opened, gate):
    out, tot = [], 0
    for b in sorted((b for b in books if ready(b, gate) and b["id"] not in opened), key=lambda b: (b.get("added") or "", b["id"])):
        if out and tot + b["n"] > PAGES: continue
        out.append(b["id"]); tot += b["n"]
        if tot >= PAGES: break
    return out, tot

def main():
    books = J("data/catalog.json")["books"]; cat = {b["id"]: b for b in books}; gate = (J("data/text-gate.json", {}) or {}).get("b") or {}
    o = J("data/seo/open-batches.json"); B = o["batches"]; today = datetime.datetime.now(datetime.timezone.utc).date()
    if "--auto" in sys.argv:
        n, why = usage(J("data/cf-usage.json", {}) or {}, (today - datetime.timedelta(days=1)).isoformat()); last = max([b.get("at") or "" for b in B] or [""])
        if not why and n >= MAXFN: why = "استهلاك أمس %d بلغ الحد %d" % (n, MAXFN)
        if not why and last and (today - datetime.date.fromisoformat(last)).days < DAYS: why = "آخر دفعة %s" % last
        st = static_ids() if not why else set()
        if st is None: why = "لم تُعرف الكتب ذات الصفحات الثابتة"
        ids, tot = pick(books, {i for b in B for i in b["ids"]} | st, gate) if not why else ([], 0)
        if ids:
            B.append({"name": "كتب الدعوة المدققة (%d)" % (len(B)), "at": today.isoformat(), "fn": n, "ids": ids}); print("فُتحت دفعة: %d كتابًا، %d صفحة؛ استهلاك أمس %d" % (len(ids), tot, n))
            json.dump(o, open(os.path.join(R, "data/seo/open-batches.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        else: print("لا دفعة جديدة:", why or "لا كتب جاهزة")
    allow = []
    for i, b in enumerate(B, 1):
        urls = []
        for bid in b["ids"]:
            bk = cat.get(bid)
            if not bk or bk.get("hidden") or bk.get("demo") or bid in gate: continue
            allow.append("Allow: /book/%s/" % bid)
            urls += ["<url><loc>%sbook/%s/%d</loc></url>" % (SITE, bid, p) for p in range(1, int(bk.get("n") or bk.get("imgN") or 1) + 1)]
        open(os.path.join(R, "sitemap-open-%d.xml" % i), "w", encoding="utf-8").write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "\n".join(urls) + "\n</urlset>\n")
        print("دفعة", i, b["name"], "كتب", len(b["ids"]), "صفحات", len(urls))
    p = os.path.join(R, "robots.txt"); s = open(p, encoding="utf-8").read()
    s2, k = re.subn(r"(# OPEN-BATCHES[^\n]*\n)(?:Allow: /book/[^\n]*\n)*", lambda m: m.group(1) + "".join(a + "\n" for a in allow), s, count=1)
    if k != 1: sys.exit("robots.txt: مقطع # OPEN-BATCHES غير موجود")
    s2 = re.sub(r"Sitemap: \S+sitemap-open-\d+\.xml\n?", "", s2).rstrip("\n") + "\n" + "".join("Sitemap: %ssitemap-open-%d.xml\n" % (SITE, i) for i in range(1, len(B) + 1))
    open(p, "w", encoding="utf-8").write(s2)
if __name__ == "__main__": main()
