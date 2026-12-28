#!/usr/bin/env python3
"""استجلاب الكتب والتفريغات من قناة «تيسير المعرفة» إلى المكتبة مخفيةً، بلا أي نموذج ولا حصة (قرار المدير ٢٧ ديسمبر ٢٠٢٦).

القائمة وحالة كل كتاب في data/tg-intake.json. لكل ملف: جلب ← استخراج النص الرقمي (pdf_ar_text) ← قياس جودته بمعجم المكتبة ←
إن لم يكن في الملف نص صالح فقراءة محلية بـ Tesseract على الجهاز نفسه ← كتاب مخفي ينتظر اعتماد الإدارة.
العلامات التي تُبعده عن مهام Gemini: لا ocr (فلا يدخل تدقيق المصورات)، وhidden، وnotf (لا تنسيق آلي للتفريغ).

--trial <رسالة>   ملف واحد: يطبع عينة وجودة ولا يحفظ كتابًا
--run --out <مجلد>  يستجلب ما بقي بترتيب pr ويجهزه (tools/local_polish.py) ويرفع مصورته (TG_SHARD، TG_MAX، TG_MINUTES، TG_PR)
--save <مجلد>     يجمع نتائج الأجهزة في الفهرس، ويكتب tools/tg-intake-report.md
--dir <مجلد>      بدل القناة: ملفات PDF منزلة باسمها الأصلي
الأسرار: TG_API_ID وTG_API_HASH وTG_BOT_TOKEN (لا تُطبع)."""
import collections, datetime, glob, json, os, re, subprocess, sys, time
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(ROOT, "tools"))
import pdf_ar_text as P
LIST = os.path.join(ROOT, "data", "tg-intake.json"); CATP = os.path.join(ROOT, "data", "catalog.json"); TMP = os.environ.get("RUNNER_TEMP", "/tmp") + "/tgin"
GOOD = .93  # نسبة الكلمات المعروفة التي يُقبل عندها النص الرقمي


def jl(p): return json.load(open(p, encoding="utf-8"))
def js(p, d, **k): open(p, "w", encoding="utf-8").write(json.dumps(d, ensure_ascii=False, **k))


def lexicon():
    """معجم أداة جودة النص نفسه (tools/ocr-quality.py)، فتُقاس التفريغات بمقياس كتبنا."""
    import importlib.util
    sp = importlib.util.spec_from_file_location("oq", os.path.join(ROOT, "tools", "ocr-quality.py")); OQ = importlib.util.module_from_spec(sp); sp.loader.exec_module(OQ)
    L = OQ.lexicon()
    class W:
        def __contains__(self, w): return OQ.norm(w) in L
        def __len__(self): return len(L)
    return W()


class Channel:
    def __init__(self, name):
        from telethon.sync import TelegramClient
        from telethon.sessions import MemorySession
        miss = [k for k in ("TG_API_ID", "TG_API_HASH", "TG_BOT_TOKEN") if not os.environ.get(k, "").strip()]
        if miss: sys.exit("::error::لم تُضف الأسرار بعد: " + "، ".join(miss))
        self.c = TelegramClient(MemorySession(), int(os.environ["TG_API_ID"].strip()), os.environ["TG_API_HASH"].strip()); self.c.start(bot_token=os.environ["TG_BOT_TOKEN"].strip()); self.ch = self.c.get_entity(name)
    def get(self, it):
        m = self.c.get_messages(self.ch, ids=it["post"])
        if not m or not m.document: raise RuntimeError("الرسالة بلا ملف")
        name = next((a.file_name for a in m.document.attributes if hasattr(a, "file_name")), "")
        if name and P.key(name) != P.key(it["file"]): raise RuntimeError("تغيّر الملف في القناة: " + name)
        dst = os.path.join(TMP, "%d.pdf" % it["post"]); self.c.download_media(m, dst); return dst


class Folder:
    def __init__(self, d): self.f = {P.key(os.path.basename(x)): x for x in glob.glob(d + "/**/*.pdf", recursive=True)}
    def get(self, it):
        if P.key(it["file"]) not in self.f: raise RuntimeError("ليس في المجلد")
        return self.f[P.key(it["file"])]


def tess(path, n):
    """قراءة الصور على الجهاز نفسه (Tesseract)، صفحات متوازية."""
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(os.cpu_count() or 2) as e: return list(e.map(lambda i: tess1(path, i), range(1, n + 1)))


def tess1(path, i):
    b = os.path.join(TMP, "t%05d" % i); subprocess.run(["pdftoppm", "-r", "220", "-gray", "-png", "-singlefile", "-f", str(i), "-l", str(i), path, b], check=True, stderr=subprocess.DEVNULL)
    t = subprocess.run(["tesseract", b + ".png", "-", "-l", "ara", "--psm", "4"], capture_output=True, text=True, env=dict(os.environ, OMP_THREAD_LIMIT="1")).stdout; os.remove(b + ".png")
    return "\n".join(P.clean(re.sub(r"\s*\n\s*", " ", x)) for x in re.split(r"\n\s*\n", t) if x.strip())


def read(path, lex, only=None):
    if open(path, "rb").read(5) != b"%PDF-": raise RuntimeError("ليس PDF")
    r = P.extract(path, only); q = P.quality(r["pages"], lex); q["n"] = len(r["pages"]); q["badglyph"] = r["badglyph"]; q["how"] = "digital"
    if q["words"] < 20 * q["n"] or q["known"] < GOOD or q["badglyph"] > .02 * 5 * max(1, q["words"]):
        if only: q["how"] = "يحتاج قراءة محلية"; return r, q
        pg = tess(path, q["n"]); q2 = P.quality(pg, lex)
        if q2["words"] >= 20 * q["n"] and q2["known"] > q["known"]: q = dict(q2, n=len(pg), how="tesseract"); r["pages"] = pg; r["toc"] = r["toc"] if len(r["toc"]) >= 3 and q["known"] > .5 else []
    return r, q


def entry(it, r, q, name):
    """بطاقة الكتاب في الفهرس (مخفي)، وتُضاف إليها الصورة إن رُفعت."""
    v = it.get("vol"); t = it["title"] + (" — " + it["bab"] if it.get("bab") else " — ج %d" % v if v else "")
    e = {"id": it["id"], "title": t, "type": "book", "col": "dawah", "topicId": it["topic"], "authorId": it.get("authorId") or "", "added": datetime.date.today().isoformat(), "tags": ["tafrigh"],
         "hidden": True, "hw": "rev", "notf": 1, "ext": "tg", "n": len(r["pages"]), "pdfOffset": 0,
         "source": "تفريغ من %s (t.me/%s/%d)، لم يراجعه الشيخ ولم يعتمده" % (name[0], name[1], it["post"])}
    if v: e.update({"set": it["set"], "setTitle": it["title"], "vol": v, "vols": it["vols"]})
    if q["how"] == "tesseract": e["source"] += "؛ نصه مقروء آليًّا من الصور ويحتاج تدقيقًا"
    return e


def ready(q): return q["how"] == "digital" and q["known"] >= .97 and (q.get("match") or 0) >= .85 and not q.get("low") and q["st"]["عناوين"] >= 3


def save(out):
    """مهمة الحفظ الواحدة: تجمع نتائج الأجهزة في الفهرس والقائمة والتقرير."""
    D = jl(LIST); cat = jl(CATP); by = {b["id"]: b for b in cat["books"]}; n = 0
    for f in sorted(glob.glob(out + "/**/*.meta.json", recursive=True)):
        m = jl(f); it = next(x for x in D["books"] if x["id"] == m["id"]); it.pop("err", None)
        for k in ("q", "st", "err"):
            if m.get(k): it[k] = m[k]
        if m.get("st") != "done": continue
        e, old = m["entry"], by.get(m["id"])
        if old and not old.get("hidden"): print("منشور لا يُستبدل:", m["id"]); continue
        if not e["authorId"]:
            nm = it.get("author"); aid = "ta_mujtamin"
            if nm:
                aid = next((a["id"] for a in cat["authors"] if P.key(a["name"]).endswith(P.key(nm))), None)
                if not aid:
                    aid = "w%d" % (max([0] + [int(a["id"][1:]) for a in cat["authors"] if re.fullmatch(r"w\d+", a["id"])]) + 1); cat["authors"].append({"id": aid, "name": nm, "col": "dawah", "bio": "", "auto": True})
            e["authorId"] = aid
        s = open(f.replace(".meta.json", ".json"), encoding="utf-8").read(); open(os.path.join(ROOT, "data", "books", m["id"] + ".json"), "w", encoding="utf-8").write(s); e["size"] = len(s.encode())
        if old: old.update(e)
        else: cat["books"].append(e); by[e["id"]] = e
        n += 1
    if n: cat["version"] = int(time.time() * 1000); js(CATP, cat, separators=(",", ":"))
    js(LIST, D, indent=0); ok = [x for x in D["books"] if x.get("st") == "done"]
    R = ["# ما استُجلب من %s" % D["name"], "", "%d من %d ملفًا، %d صفحة. جاهز للاعتماد بعد نظرة: %d. الكل مخفي حتى يعتمده المدير." % (len(ok), len(D["books"]), sum(x["q"]["n"] for x in ok), sum(ready(x["q"]) for x in ok)), "",
         "| الكتاب | صفحات | طريقة النص | كلمات معروفة | مطابقة الصورة | آيات (صُححت / للمراجعة) | عناوين | الحال |", "|---|---|---|---|---|---|---|---|"]
    for x in D["books"]:
        q = x.get("q")
        if not q: continue
        z = q.get("st") or {}; R.append("| %s | %d | %s | %.1f٪ | %s | %d (%d / %d) | %d | %s |" % (by.get(x["id"], {}).get("title") or x["title"], q["n"], "رقمي" if q["how"] == "digital" else "قراءة محلية", 100 * q["known"], "%d٪" % round(100 * q["match"]) if q.get("match") else "—", z.get("آيات", 0), z.get("آيات صُححت", 0), z.get("آيات للمراجعة", 0), z.get("عناوين", 0), "جاهز للنظر" if x.get("st") == "done" and ready(q) else "يحتاج تدقيقًا" if x.get("st") == "done" else "رديء، لم يُدخل"))
    er = [x for x in D["books"] if x.get("err") and not x.get("st")]
    if er: R += ["", "## تعذر", ""] + ["- %s: %s" % (x["title"], x["err"]) for x in er]
    R += ["", "## كلمات تُراجع (لم تُغيَّر): الكلمة، عددها، أول صفحة", ""] + ["- **%s:** %s" % (by.get(x["id"], {}).get("title") or x["title"], "، ".join("%s (%d، ص %d)" % tuple(w) for w in x["q"]["doubt"][:12])) for x in ok if x["q"].get("doubt")]
    open(os.path.join(ROOT, "tools", "tg-intake-report.md"), "w", encoding="utf-8").write("\n".join(R) + "\n"); print("\n".join(R[:3]), "\nأُدخل الآن:", n)


def main():
    a = sys.argv[1:]; D = jl(LIST); os.makedirs(TMP, exist_ok=True); src = None
    if "--save" in a: return save(a[a.index("--save") + 1])
    if "--dir" in a: src = Folder(a[a.index("--dir") + 1])
    lex = lexicon(); print("معجم المكتبة:", len(lex))
    src = src or Channel(D["channel"])
    if "--trial" in a:
        it = next(x for x in D["books"] if x["post"] == int(a[a.index("--trial") + 1])); f = src.get(it)
        print("نزل:", it["file"], os.path.getsize(f)); print(subprocess.run(["pdfinfo", f], capture_output=True, text=True).stdout); print(subprocess.run(["pdffonts", "-l", "30", f], capture_output=True, text=True).stdout[:1800])
        r, q = read(f, lex, list(range(1, 41))); print("الجودة:", q)
        un = collections.Counter(w for p in r["pages"] for w in P.words(p) if w not in lex); print("غير معروفة:", un.most_common(40)); print("الفهرس:", r["toc"][:15])
        for i in (0, 4, 11, 24): print("\n=== صفحة", i + 1, r["pl"][i:i + 1]); print("".join(r["pages"][i:i + 1])[:1500])
        return
    import local_polish as LP
    kit = LP.Kit(); R2 = LP.mod("r2-store"); R2.ENV["R2_BUCKET"] = R2.ENV["R2_BUCKET"] or "dawah-books"; s3 = R2.client() if os.environ.get("ACTIONS_ID_TOKEN_REQUEST_URL") else None
    out = a[a.index("--out") + 1]; os.makedirs(out, exist_ok=True); i, k = map(int, (os.environ.get("TG_SHARD") or "0/1").split("/")); pr = int(os.environ.get("TG_PR") or 9)
    end = time.time() + 60 * float(os.environ.get("TG_MINUTES") or 100); todo = [x for x in sorted(D["books"], key=lambda x: x["pr"]) if not x.get("st") and x["pr"] <= pr][:int(os.environ.get("TG_MAX") or 200)][i::k]
    for it in todo:
        if time.time() > end: break
        m = {"id": it["id"]}
        try:
            f = src.get(it); r, q = read(f, lex)
            if q["known"] < .8 or q["words"] < 20 * q["n"]: m.update(st="bad", q=q)
            else:
                sh = {"id": it["id"], "pages": r["pages"], "toc": r["toc"], "pl": r["pl"]}; q["st"] = LP.polish(sh, it["title"], kit, q["how"] == "tesseract")
                if q["how"] == "digital": q["match"], q["low"] = LP.match(sh["pages"], lambda j: tess1(f, j))
                q["doubt"] = LP.doubts(sh["pages"], lex); e = entry(it, sh, q, (D["name"], D["channel"]))
                if s3:
                    try: n = R2.store(s3, it["id"], f)
                    except Exception as x: n = 0; print("::warning::تعذر رفع مصورة", it["id"], type(x).__name__)
                    if not n: raise RuntimeError("تعذر رفع المصورة؛ يُعاد")
                    e.update({"img": "r2", "imgN": n, "pdf": "r2"})
                js(os.path.join(out, it["id"] + ".json"), sh, separators=(",", ":")); m.update(st="done", q=q, entry=e)
            if isinstance(src, Channel): os.remove(f)
        except Exception as x:
            m["err"] = str(x)[:160]; print("تعذر", it["id"], type(x).__name__, m["err"]); js(os.path.join(out, it["id"] + ".meta.json"), m)
            if type(x).__name__ == "FloodWaitError": break
            continue
        js(os.path.join(out, it["id"] + ".meta.json"), m); print(m["st"], it["id"], {k_: v for k_, v in q.items() if k_ != "doubt"}, flush=True)


if __name__ == "__main__": main()
