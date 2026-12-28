#!/usr/bin/env python3
"""مطابقة صفحات الكتب المصورة المحوَّلة (الخفيفة/غير المدققة) بطبعة رقمية موثقة (api.turath.io: نصوص الشاملة بترقيم الطبعة).

لكل صفحة من الكتاب: يطبّع الكلمات (بلا تشكيل)، ويبحث عن أقرب صفحات الطبعة الرقمية بفهرس أرباع الكلمات،
ثم يقيس كم كلمة من صفحتنا تتطابق بالترتيب مع نافذة (الصفحة الأقرب ± جارتها) فتخرج: التغطية وعدد الكلمات غير المتطابقة.
لا يغيّر الكتاب أبدًا في وضع القياس؛ يكتب data/match/digital-<id>.json (الدرجة لكل صفحة + الكلمات غير المتطابقة للمراجعة).
الآيات والأشعار لا تُصحَّح من الطبعة الرقمية: مرجعها المصحف (data/quran).

الاستعمال: DM_BOOK=<معرفنا> DM_TID=<رقم الكتاب في turath> [DM_ALL=1 كل الصفحات للقياس، وإلا الخفيفة وغير المدققة فقط]
           [DM_APPLY=1 ليرفع علامة «خفيفة/غير مدققة» عن الصفحات التي بلغت العتبة] [DM_MIN=0.985] [DM_MAXMISS=3]
           DM_FILE=<ملف نص محفوظ {book, url, pages:[{text, page, vol}]}> بدل turath.io (كناتج tools/import-thahabi.py)، بلا شبكة.
           ومعه DM_PLACE=1: يوزّع النص على صفحات مصورتنا ويكتبه مقترحًا مستقلًّا (DM_OUT) مع تقرير، ولا يغيّر الكتاب ولا الفهرس."""
import difflib, json, os, re, sys, time, urllib.request, urllib.parse
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BID, TID = os.environ.get("DM_BOOK", ""), os.environ.get("DM_TID", "0")
ALL = os.environ.get("DM_ALL") == "1"; APPLY = os.environ.get("DM_APPLY") == "1"
MIN = float(os.environ.get("DM_MIN", "0.985")); MAXMISS = int(os.environ.get("DM_MAXMISS", "3"))
FILE = os.environ.get("DM_FILE", ""); SRC = json.load(open(FILE, encoding="utf-8")) if FILE else None
CACHE = os.environ.get("DM_CACHE", "/tmp/dm-cache"); os.makedirs(os.path.join(CACHE, TID), exist_ok=True)
UA = {"User-Agent": "Mozilla/5.0 (compatible; DawahLibraryBot/1.0; +https://dawahlibrary.org)"}

def norm(s):
    s = re.sub(r"[ً-ٰٟۖ-ۭـ]", "", s or "")
    s = re.sub(r"[أإآٱ]", "ا", s).replace("ى", "ي").replace("ة", "ه").replace("ؤ", "و").replace("ئ", "ي")
    s = re.sub(r"[^ء-ي\s]", " ", s)
    # عبارات الترضي والتصلية تُكتب رموزًا في الطبعة الرقمية: تُحذف من الجانبين فلا تُحسب فروقًا
    s = re.sub(r"صلي الله عليه و?اله? ?وسلم|صلي الله عليه وسلم|عليه السلام|عليهم السلام|عليها السلام|رضي الله عن\S*|رحمه الله|رحمهم الله|عز وجل|سبحانه وتعالي|تبارك وتعالي|جل وعلا", " ", s)
    return [w for w in s.split() if len(w) > 1]

def fetch_page(pg):
    cp = os.path.join(CACHE, TID, "%d.json" % pg)
    if os.path.exists(cp):
        return json.load(open(cp, encoding="utf-8"))
    for i in range(4):
        try:
            d = json.loads(urllib.request.urlopen(urllib.request.Request(
                "https://api.turath.io/page?" + urllib.parse.urlencode({"book_id": TID, "pg": pg}), headers=UA), timeout=30).read())
            json.dump(d, open(cp, "w", encoding="utf-8"), ensure_ascii=False)
            return d
        except Exception:
            time.sleep(2 * (i + 1))
    return None

def load_digital():
    if SRC:
        return [{"pg": i, "page": p.get("page"), "vol": p.get("vol"), "w": norm(p.get("text"))} for i, p in enumerate(SRC["pages"], 1)]
    from concurrent.futures import ThreadPoolExecutor
    mx = int(os.environ.get("DM_MAXPG", "0") or 0)
    if mx:  # جلب متوازٍ هادئ (6 خيوط) لحد أقصى معروف
        with ThreadPoolExecutor(6) as ex: list(ex.map(fetch_page, range(1, mx + 1)))
    pages, misses = [], 0
    pg = 1
    while misses < 3 and pg < 4000:
        d = fetch_page(pg)
        t = (d or {}).get("text") or ""
        if not t.strip():
            misses += 1
        else:
            misses = 0
            try: m = json.loads(d.get("meta") or "{}")
            except Exception: m = {}
            pages.append({"pg": pg, "page": m.get("page"), "vol": m.get("vol"), "w": norm(t)})
        pg += 1
    return pages

def undo_main(path):
    u = json.load(open(path, encoding="utf-8")); bid = u["book"]
    p = os.path.join(ROOT, "data", "books", bid + ".json"); shard = json.load(open(p, encoding="utf-8"))
    shard["lite"] = sorted(set(shard.get("lite") or []) | set(u["lite_removed"])); shard["unrev"] = sorted(set(shard.get("unrev") or []) | set(u["unrev_removed"]))
    for i in u["lite_removed"] + u["unrev_removed"]: (shard.get("dverified") or {}).pop(str(i), None)
    json.dump(shard, open(p, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    cat = json.load(open(os.path.join(ROOT, "data", "catalog.json"), encoding="utf-8"))
    b = next(x for x in cat["books"] if x["id"] == bid); b["lite"] = len(shard["lite"]); b["unrev"] = len(shard["unrev"]); b["dmatch"] = {"t": u["turath"], "n": len(shard.get("dverified") or {})}
    cat["version"] = int(time.time() * 1000)
    json.dump(cat, open(os.path.join(ROOT, "data", "catalog.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("استُرجع:", len(u["lite_removed"]) + len(u["unrev_removed"]), "صفحة للكتاب", bid)

def place_main():
    """توزيع النص المحفوظ على صفحاتنا: ملف مقترح مستقل، والكتاب لا يُمس."""
    from digital_place import place
    ours = json.load(open(os.path.join(ROOT, "data", "books", BID + ".json"), encoding="utf-8"))["pages"]
    rows, lost, st = place(ours, SRC["pages"])
    out = os.environ.get("DM_OUT") or os.path.join(ROOT, "tools", "thahabi", BID + ".json")
    os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
    json.dump({"book": BID, "draft": 1, "from": {k: SRC.get(k) for k in ("book", "url", "source", "license", "title", "author", "edition")}, "stats": st,
               "lost_notes": lost, "pages": rows}, open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    full = [r for r in rows if r["n"] >= 25]
    print("وُزِّع على %d صفحة (%d فيها نص)؛ صفحات في حدّها شك: %d؛ حواشٍ لم توضع: %d؛ %s" % (len(rows), len(full), sum(r["doubt"] > 3 for r in full), len(lost), st))

def main():
    shard = json.load(open(os.path.join(ROOT, "data", "books", BID + ".json"), encoding="utf-8"))
    ours = shard["pages"]
    todo = list(range(len(ours))) if ALL else sorted(set(shard.get("lite") or []) | set(shard.get("unrev") or []))
    dig = load_digital()
    print("طبعة رقمية: %d صفحة؛ صفحاتنا: %d؛ المراد قياسه: %d" % (len(dig), len(ours), len(todo)), flush=True)
    K = 4; idx = {}
    for j, p in enumerate(dig):
        w = p["w"]
        for i in range(len(w) - K + 1):
            idx.setdefault(tuple(w[i:i + K]), set()).add(j)
    res = {}
    for i in todo:
        txt = (ours[i] or "").split("\n____")[0]
        w = norm(txt)
        if len(w) < 25:
            res[i] = {"n": len(w), "skip": "قصيرة"}; continue
        votes = {}
        for a in range(len(w) - K + 1):
            for j in idx.get(tuple(w[a:a + K]), ()):
                votes[j] = votes.get(j, 0) + 1
        if not votes:
            res[i] = {"n": len(w), "cov": 0.0, "miss": len(w), "_all": w}; continue
        best = max(votes, key=votes.get)
        lo, hi = max(0, best - 1), min(len(dig) - 1, best + 1)
        win = [x for j in range(lo, hi + 1) for x in dig[j]["w"]]
        sm = difflib.SequenceMatcher(None, w, win, autojunk=False)
        blocks = [b for b in sm.get_matching_blocks() if b.size]
        matched = sum(b.size for b in blocks)
        # الكلمات غير المتطابقة داخل مجال صفحتنا (لا ما زاد في النافذة)
        cov = matched / len(w)
        mm, last = [], 0
        for b in blocks:
            mm += w[last:b.a]; last = b.a + b.size
        mm += w[last:]
        res[i] = {"n": len(w), "cov": round(cov, 4), "miss": len(mm), "dg": dig[best]["pg"], "dp": dig[best].get("page"), "dv": dig[best].get("vol"), "mm": mm[:12], "_all": mm}
    # كلمات التخطيط: كلمة غير متطابقة في 15% فأكثر من الصفحات المقيسة (ترويسة جدول أو رأس جارٍ في المطبوع لا في الرقمية)
    meas = [r for r in res.values() if "cov" in r]
    cnt = {}
    for r in meas:
        for w in set(r.get("_all", [])): cnt[w] = cnt.get(w, 0) + 1
    lay = {w for w, c in cnt.items() if len(meas) >= 20 and c >= 0.15 * len(meas)}
    for r in meas:
        m2 = [w for w in r.get("_all", []) if w not in lay]
        r["miss_raw"], r["cov_raw"] = r["miss"], r["cov"]
        r["miss"] = len(m2); r["cov"] = round(1 - len(m2) / r["n"], 4); r["mm"] = m2[:12]
        r.pop("_all", None)
    ok = [i for i, r in res.items() if "cov" in r and r["cov"] >= MIN and r["miss"] <= max(MAXMISS, 0)]
    covs = sorted(r["cov"] for r in res.values() if "cov" in r)
    pct = lambda q: covs[int(q * (len(covs) - 1))] if covs else None
    out = {"book": BID, "turath": TID, "edition": SRC.get("url") if SRC else "turath.io/book/" + TID, "min": MIN, "maxmiss": MAXMISS, "layout_words": sorted(lay), "measured": len(res), "pass": len(ok),
           "p10": pct(.1), "p50": pct(.5), "p90": pct(.9), "pages": {str(k + 1): v for k, v in res.items()}}
    os.makedirs(os.path.join(ROOT, "data", "match"), exist_ok=True)
    json.dump(out, open(os.path.join(ROOT, "data", "match", "digital-%s.json" % BID), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print("قيست %d صفحة؛ بلغت العتبة (≥%s وغير متطابق ≤%d): %d؛ التغطية p10=%s p50=%s p90=%s" % (len(res), MIN, MAXMISS, len(ok), out["p10"], out["p50"], out["p90"]))
    if APPLY and ok and not SRC:  # النص المحفوظ يُقترح ولا يُطبَّق آليًّا
        flagged = set(shard.get("lite") or []) | set(shard.get("unrev") or [])
        done = [i for i in ok if i in flagged]
        lim = int(os.environ.get("DM_LIMIT", "0") or 0)
        if lim: done = sorted(done)[:lim]  # دفعة صغيرة: أول lim صفحة بلغت العتبة
        undo = {"book": BID, "turath": TID, "at": time.strftime("%Y-%m-%d %H:%M"), "lite_removed": [i for i in done if i in set(shard.get("lite") or [])], "unrev_removed": [i for i in done if i in set(shard.get("unrev") or [])], "pl_before": {str(i): (shard.get("pl") or [None] * (i + 1))[i] for i in done}}
        json.dump(undo, open(os.path.join(ROOT, "data", "match", "undo-%s-%s.json" % (BID, time.strftime("%Y%m%d%H%M"))), "w", encoding="utf-8"), ensure_ascii=False)
        shard["lite"] = sorted(set(shard.get("lite") or []) - set(done)); shard["unrev"] = sorted(set(shard.get("unrev") or []) - set(done))
        shard.setdefault("dverified", {}); 
        for i in done: shard["dverified"][str(i)] = {"t": TID, "cov": res[i]["cov"]}
        json.dump(shard, open(os.path.join(ROOT, "data", "books", BID + ".json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        cat = json.load(open(os.path.join(ROOT, "data", "catalog.json"), encoding="utf-8"))
        b = next(x for x in cat["books"] if x["id"] == BID)
        b["lite"] = len(shard["lite"]); b["unrev"] = len(shard["unrev"]); b["dmatch"] = {"t": TID, "n": len(done)}
        cat["version"] = int(time.time() * 1000)
        json.dump(cat, open(os.path.join(ROOT, "data", "catalog.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        print("رُفعت العلامة عن %d صفحة" % len(done))

if __name__ == "__main__":
    undo_main(os.environ["DM_UNDO"]) if os.environ.get("DM_UNDO") else place_main() if SRC and os.environ.get("DM_PLACE") == "1" else main()
