#!/usr/bin/env python3
"""كتاب «شرح كتاب المنهاج للنووي على صحيح مسلم — بتعليقات الشيخ ياسر برهامي» (طلب المدير ٤ ديسمبر ٢٠٢٦).

كتاب مستقل: نص النووي كاملًا بترتيب طبعته (vols/nawawimuslim-vNN، لا يتغير)، وتعليقات الشيخ ياسر برهامي حواشيَ في مواضعها،
تؤخذ من تفريغات شرحه (minhajmuslim) عبر طبقة الربط data/shp/nawawimuslim/burhami.json (tools/minhaj-audit.py).
- الموضع: رقم الحاشية في صلب التفريغ ← الكلمة نفسها في نص النووي (بدقة الكلمة)؛ وما عُرف موضعه بالوحدة فقط يوضع رقمه آخر الوحدة.
- لا يدخل إلا ما في الطبقة بحالة auto/ok/moved؛ والأسانيد (fna) ووسوم «[المحقق]:» ونحوها لا تدخل.
- ما لم يعلّق عليه الشيخ يبقى نص النووي بلا حاشية.
المخرج: vols/nawawiburhami-vNN.json (١٩ مجلدًا) وسجلاتها في data/catalog.json. يُعاد تشغيله بعد كل `minhaj-audit.py --fix` (مجلد تفريغ جديد).
الاستعمال: python3 tools/minhaj-book.py
"""
import contextlib, datetime, importlib.util, io, json, os, re, sys, collections

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "data")
sp = importlib.util.spec_from_file_location("ma", os.path.join(ROOT, "tools", "minhaj-audit.py"))
ma = importlib.util.module_from_spec(sp); sp.loader.exec_module(ma)
SET = "nawawiburhami"
SETTITLE = "شرح كتاب المنهاج للنووي على صحيح مسلم — بتعليقات الشيخ ياسر برهامي"
AR = str.maketrans("0123456789", "٠١٢٣٤٥٦٧٨٩")
NUM = re.compile(r"^\s*(?:[\(\[]?\s*[0-9٠-٩]{1,3}\s*[\)\]]|[0-9٠-٩]{1,3}\s*\(\))\s*[-–:]?\s*")
SPK = re.compile(r"^\[(?:المحقّ?ق|الشارح|الشرح|المصنف|المؤلف|المشار إليه|تعليق)\]\s*:\s*")


def clean(t):
    t = NUM.sub("", t, count=1)
    return SPK.sub("", t).strip()


def main():
    ma.COLLECT = {}
    argv = sys.argv; sys.argv = [argv[0]]
    with contextlib.redirect_stdout(io.StringIO()): ma.main()
    sys.argv = argv
    W, POS, idx, P = ma.nawawi_stream()
    # سيل الكلمات نفسه بمواضعه في النص الخام: (مجلد، صفحة، سطر، نهاية الكلمة)
    RAW, BOOKS = [], {}
    for v in P["matn"]:
        f = os.path.join(ROOT, "vols", v + ".json")
        bk = json.load(open(f, encoding="utf-8")); BOOKS[v] = bk
        for pi, pg in enumerate(bk["pages"]):
            body = ma.body_of(pg)
            for li, line in enumerate(body.split("\n")):
                for m in re.finditer(r"\S+", line):
                    for _ in ma.norm_words(m.group()): RAW.append((v, pi, li, m.end()))
    assert len(RAW) == len(W), (len(RAW), len(W))
    uend = {}
    for i, pu in enumerate(POS): uend[pu] = i
    A = json.load(open(os.path.join(D, "shp", "nawawimuslim", "burhami.json"), encoding="utf-8"))
    notes = []  # (pos, text)
    for vb, V in A["vols"].items():
        C = ma.COLLECT.get(vb)
        if not C: continue
        flat = C["flat"]; fk = {p: set(x) for p, x in C["fna"].items()}
        l2i = {k: i for i, it in enumerate(C["items"]) for k in it["lines"]}
        by = collections.OrderedDict()
        for s in V["segs"]:
            if not s.get("u") or s["st"] not in ("auto", "ok", "moved"): continue
            i = l2i.get(s["a"])
            if i is None: continue
            it = C["items"][i]; key = (s["m"], s["u"])
            pos = it["pos"] if it["pos"] is not None and POS[it["pos"]] == key else uend.get(key)
            if pos is None: continue
            e = by.setdefault(i, {"pos": pos, "lines": []})
            for k in range(s["a"], s["z"] + 1):
                if flat[k][1][:60] in fk.get(str(flat[k][0]), ()): continue
                e["lines"].append(k)
        for i, e in by.items():
            txt = " ".join(clean(flat[k][1]) if j == 0 else flat[k][1].strip() for j, k in enumerate(sorted(set(e["lines"]))))
            txt = re.sub(r"\s+", " ", txt).strip()
            if len(txt) >= 2: notes.append((e["pos"], txt, vb))
    notes.sort(key=lambda x: x[0])
    perpage = collections.defaultdict(list)
    for pos, txt, vb in notes: perpage[RAW[pos][:2]].append((pos, txt))
    cat = json.load(open(os.path.join(D, "catalog.json"), encoding="utf-8"))
    src = {b["id"]: b for b in cat["books"] if b.get("set") == "nawawimuslim"}
    stats = {}; new = []
    vols = [v for v in P["matn"] if sum(len(x or "") for x in BOOKS[v]["pages"]) >= 50]  # «المقدمة» في نسخة المكتبة صفحة فارغة: لا تُنسخ
    for v in vols:
        bk = BOOKS[v]; pages = list(bk["pages"]); cnt = 0
        for pi in range(len(pages)):
            L = perpage.get((v, pi))
            if not L: continue
            lines = pages[pi].split("\n"); fns = []
            ins = collections.defaultdict(list)
            for n, (pos, txt) in enumerate(L, 1):
                _, _, li, end = RAW[pos]; ins[li].append((end, n)); fns.append("(%s) %s" % (str(n).translate(AR), txt))
            for li, xs in ins.items():
                ln = lines[li]
                for end, n in sorted(xs, reverse=True): ln = ln[:end] + " (%s)" % str(n).translate(AR) + ln[end:]
                lines[li] = ln
            pages[pi] = "\n".join(lines).rstrip("\n") + "\n______\n" + "\n".join(fns); cnt += len(fns)
        nid = v.replace("nawawimuslim", SET)
        out = {"id": nid, "toc": bk.get("toc") or [], "pl": bk.get("pl") or [], "pages": pages}
        p = os.path.join(ROOT, "vols", nid + ".json")
        json.dump(out, open(p, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        s = src[v]; vol = s.get("vol")
        e = {"id": nid, "title": SETTITLE + (" — المقدمة" if vol == 0 else " — ج %s" % str(vol).translate(AR)), "set": SET, "setTitle": SETTITLE,
             "vol": vol, "vols": len(vols), "notf": 1, "vf": 1, "big": 1, "authorId": "a2", "sharh": "nawawimuslim-v01", "st": 1, "topicId": s.get("topicId", "t3"), "col": "dawah", "type": "book",
             "kind": "taliq", "fnLabel": "تعليق الشيخ ياسر برهامي", "n": len(pages), "size": os.path.getsize(p),
             "source": "نص «المنهاج شرح صحيح مسلم بن الحجاج» للإمام النووي كما في نسخة المكتبة (دار إحياء التراث العربي)، وتعليقات الشيخ ياسر برهامي حواشيَ في مواضعها مأخوذة من تفريغات شرحه لكتاب المنهاج — الوضع آلي بأرقام الحواشي في التفريغ، يُرجى الإبلاغ عن أي خطأ",
             "license": s.get("license"), "added": datetime.date.today().isoformat(), "fnCount": cnt}
        new.append(e); stats[nid] = cnt
    keep = [b for b in cat["books"] if b.get("set") != SET]
    at = max(i for i, b in enumerate(keep) if b.get("set") == "nawawimuslim") + 1
    cat["books"] = keep[:at] + new + keep[at:]
    json.dump(cat, open(os.path.join(D, "catalog.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(json.dumps(stats, ensure_ascii=False), "المجموع", sum(stats.values()))


if __name__ == "__main__":
    main()
