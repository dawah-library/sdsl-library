#!/usr/bin/env python3
"""استجلاب الكتب والتفريغات من قناة «تيسير المعرفة» إلى المكتبة مخفيةً، بلا أي نموذج ولا حصة (قرار المدير ٢٧ ديسمبر ٢٠٢٦).

القائمة وحالة كل كتاب في data/tg-intake.json. لكل ملف: جلب ← استخراج النص الرقمي (pdf_ar_text) ← قياس جودته بمعجم المكتبة ←
إن لم يكن في الملف نص صالح فقراءة محلية بـ Tesseract على الجهاز نفسه ← كتاب مخفي ينتظر اعتماد الإدارة.
العلامات التي تُبعده عن مهام Gemini: لا ocr ولا img (فلا يدخل تدقيق المصورات)، وhidden، وnotf (لا تنسيق آلي للتفريغ).

--trial <رسالة>   ملف واحد: يطبع عينة وجودة ولا يحفظ كتابًا
--run             يستجلب ما بقي بترتيب pr (TG_MAX عددًا، TG_MINUTES وقتًا، TG_PR أعلى أولوية تُجلب)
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
    def one(i):
        b = os.path.join(TMP, "t%05d" % i); subprocess.run(["pdftoppm", "-r", "220", "-gray", "-png", "-singlefile", "-f", str(i), "-l", str(i), path, b], check=True, stderr=subprocess.DEVNULL)
        t = subprocess.run(["tesseract", b + ".png", "-", "-l", "ara", "--psm", "4"], capture_output=True, text=True, env=dict(os.environ, OMP_THREAD_LIMIT="1")).stdout; os.remove(b + ".png")
        return "\n".join(P.clean(re.sub(r"\s*\n\s*", " ", x)) for x in re.split(r"\n\s*\n", t) if x.strip())
    with ThreadPoolExecutor(os.cpu_count() or 2) as e: return list(e.map(one, range(1, n + 1)))


def read(path, lex, only=None):
    if open(path, "rb").read(5) != b"%PDF-": raise RuntimeError("ليس PDF")
    r = P.extract(path, only); q = P.quality(r["pages"], lex); q["n"] = len(r["pages"]); q["badglyph"] = r["badglyph"]; q["how"] = "digital"
    if q["words"] < 20 * q["n"] or q["known"] < GOOD or q["badglyph"] > .02 * 5 * max(1, q["words"]):
        if only: q["how"] = "يحتاج قراءة محلية"; return r, q
        pg = tess(path, q["n"]); q2 = P.quality(pg, lex)
        if q2["words"] >= 20 * q["n"] and q2["known"] > q["known"]: q = dict(q2, n=len(pg), how="tesseract"); r["pages"] = pg; r["toc"] = r["toc"] if len(r["toc"]) >= 3 and q["known"] > .5 else []
    return r, q


def register(it, r, q, name):
    cat = jl(CATP); e = next((b for b in cat["books"] if b["id"] == it["id"]), None)
    if e and not e.get("hidden"): raise RuntimeError("الكتاب منشور؛ لا يُستبدل")
    n = len(r["pages"]); s = json.dumps({"id": it["id"], "pages": r["pages"], "toc": r["toc"], "pl": r["pl"]}, ensure_ascii=False, separators=(",", ":"))
    open(os.path.join(ROOT, "data", "books", it["id"] + ".json"), "w", encoding="utf-8").write(s)
    if not e: e = {"id": it["id"]}; cat["books"].append(e)
    aid = it.get("authorId")
    if not aid and it.get("author"):
        aid = next((a["id"] for a in cat["authors"] if P.key(a["name"]).endswith(P.key(it["author"]))), None)
        if not aid:
            aid = "w%d" % (max([0] + [int(a["id"][1:]) for a in cat["authors"] if re.fullmatch(r"w\d+", a["id"])]) + 1)
            cat["authors"].append({"id": aid, "name": it["author"], "col": "dawah", "bio": "", "auto": True})
    v = it.get("vol"); t = it["title"] + (" — " + it["bab"] if it.get("bab") else " — ج %d" % v if v else "")
    e.update({"title": t, "type": "book", "col": "dawah", "topicId": it["topic"], "authorId": aid or "ta_mujtamin", "added": e.get("added") or datetime.date.today().isoformat(), "tags": ["tafrigh"],
              "hidden": True, "hw": "rev", "notf": 1, "ext": "tg", "n": n, "size": len(s.encode()),
              "source": "تفريغ من %s (t.me/%s/%d)، لم يراجعه الشيخ ولم يعتمده" % (name[0], name[1], it["post"])})
    if v: e.update({"set": it["set"], "setTitle": it["title"], "vol": v, "vols": it["vols"]})
    if q["how"] == "tesseract": e["source"] += "؛ نصه مقروء آليًّا من الصور ويحتاج تدقيقًا"
    cat["version"] = int(time.time() * 1000); js(CATP, cat, separators=(",", ":"))


def main():
    a = sys.argv[1:]; D = jl(LIST); os.makedirs(TMP, exist_ok=True); src = None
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
    end = time.time() + 60 * float(os.environ.get("TG_MINUTES") or 100); done = 0; pr = int(os.environ.get("TG_PR") or 9); rep = []
    for it in sorted(D["books"], key=lambda x: x["pr"]):
        if it.get("st") or it["pr"] > pr: continue
        if done >= int(os.environ.get("TG_MAX") or 200) or time.time() > end: break
        try:
            f = src.get(it); r, q = read(f, lex); it["q"] = q
            if q["known"] < .8 or q["words"] < 20 * q["n"]: it["st"] = "bad"
            else: register(it, r, q, (D["name"], D["channel"])); it["st"] = "done"
            if isinstance(src, Channel): os.remove(f)
        except Exception as x:
            it["err"] = str(x)[:160]; print("تعذر", it["id"], type(x).__name__, it["err"])
            if type(x).__name__ == "FloodWaitError": break
            continue
        it.pop("err", None); done += 1; js(LIST, D, indent=0); print(it["st"], it["id"], q)
    js(LIST, D, indent=0); ok = [x for x in D["books"] if x.get("st") == "done"]
    print("استُجلب الآن %d؛ الجملة %d من %d، %d صفحة؛ رديء %d" % (done, len(ok), len(D["books"]), sum(x["q"]["n"] for x in ok), sum(x.get("st") == "bad" for x in D["books"])))


if __name__ == "__main__": main()
