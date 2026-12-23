#!/usr/bin/env python3
"""فهرس البحث المقلوب للمساعد العلمي (data/sx/) — يُبنى عند النشر ولا يُحفظ في المستودع.

لماذا: كان المساعد يحمّل نصوص المكتبة كلها (~٥٥٠ م.ب) في الخادم مع كل سؤال، فلا يعمل على الاستضافة المجانية.
الآن يبحث المتصفح في هذا الفهرس (يجلب بضعة ملفات صغيرة لكلمات السؤال)، ثم يحمّل نصوص الكتب المرشحة فقط
ويرتّبها بمحرك البحث نفسه (search.js). يشمل كتب المكتبة كلها بمجلداتها (vols) والمقالات.

البنية:
  data/sx/_docs.json         {"k": {مفتاح: معرف}, "n": عدد الصفحات المفهرسة}
  data/sx/<0..2047>.json     {"كلمة": [عدد الصفحات الكلي, "مفتاح.صفحة.تكرار ...", ملف, بداية, طول]}
الفهرس الكامل للبحث اللحظي الشامل (٧ ديسمبر ٢٠٢٦؛ الشرائح أعلاه باقية للمساعد كما هي):
  data/sx/f<n>.bin           قوائم المواضع الكاملة: varint لفرق الرمز (مادة<<20|صفحة) ×٤ + أدنى(التكرار،٤)−١، حتى ٢٠ م.ب للملف
  data/sx/d/<0..511>.json    {"كلمة" | "s:جذع" | "r:جذر": [عدد الصفحات، ملف، بداية، طول]} — الجذع والجذر بمحلل armorph.js نفسه
                             (tools/sx-morph.js)، فالبحث «بالمشتقات» و«بالجذر» كامل وفوري كالكلمة
  data/sx/v<n>.txt           كل الكلمات «كلمة<TAB>عدد» مرتبة بالشيوع: للبحث بجزء الكلمة
المفتاح ثابت لكل كتاب (crc32 للمعرف) فلا تتغير الملفات كلها حين يُضاف كتاب.
التطبيع مطابق لـ terms() في search.js.
"""
import json, os, re, sys, zlib, array, collections, pathlib, time

R = pathlib.Path(__file__).resolve().parent.parent
OUT = R / "data" / "sx"
SHARDS, CAP = 2048, 160          # عدد الملفات، وأقصى عدد صفحات محفوظ لكل كلمة (الأعلى تكرارًا)
ART_SEATS = 96  # مقاعد إضافية مضمونة لأفضل صفحة من كل مقال/فتوى حين تزاحم الكتب على قائمة الكلمة
COL_SEATS = 56  # توازن المصادر (ق-٤١): حد أدنى لصفحات كل قسم (الدعوة، العامة، الإثرائية) في الكلمة المزدحمة، يُزاد على CAP ولا يُنقص منه شيء
TASH = re.compile("[ً-ٰٟۖ-ۭـ]")
NONW = re.compile("[^ء-ي0-9a-z\\s]")
STOP = set("في من على عن الى إلى ما ماذا هل كيف لماذا متى اين أين هو هي هم ذلك هذا هذه التي الذي الذين كان كانت ان أن إن او أو ثم مع عند كل بين قد لا لم لن حتى اذا إذا يا".split())
P1 = re.compile("^(و|ف)(?=ال)"); P2 = re.compile("^(وال|فال|بال|كال|لل|ال)(?=..)"); P3 = re.compile("^[وفبلك](?=...)")

def norm(s):
    s = TASH.sub("", s)
    return s.replace("أ", "ا").replace("إ", "ا").replace("آ", "ا").replace("ٱ", "ا").replace("ى", "ي").replace("ة", "ه").lower()

def stems(text):
    out = []
    for w in NONW.sub(" ", norm(text.replace("# ", ""))).split():
        if len(w) < 2 or w in STOP: continue
        v = P2.sub("", P1.sub("", w))
        if len(v) < 2: v = w
        out.append(v)
        v2 = P3.sub("", v)
        if v2 != v: out.append(v2)
    return out

def key(i): return format(zlib.crc32(i.encode()) & 0xFFFFFF, "x")

OSH = 64  # شرائح مواضع الصفحات بالبايت (data/sx/o/<n>.json)


def page_offsets(raw):
    """مواضع نصوص الصفحات داخل ملف الكتاب كما يُنشر (بايتات UTF-8): [حجم الملف، بداية أول صفحة، أطوال الصفحات…]
    إن تتابعت الصفحات بفاصلة واحدة (json.dump المضغوط)، وإلا {"s": البدايات، "l": الأطوال}. يجلب بها المتصفح صفحة بعينها
    بطلب نطاق (Range) بدل تحميل الكتاب كله — وهو أكبر سبب لبطء المساعد العلمي في المجلدات الكبيرة."""
    i = raw.find(b'"pages":[')
    if i < 0: return None
    i += 9; st, ln, n = [], [], len(raw)
    while i < n:
        c = raw[i]
        if c in b" \n\r\t,": i += 1; continue
        if c == 0x5D: break  # ]
        if c != 0x22: return None  # صفحة ليست نصًّا
        j = i + 1
        while j < n:
            if raw[j] == 0x5C: j += 2; continue
            if raw[j] == 0x22: break
            j += 1
        st.append(i); ln.append(j + 1 - i); i = j + 1
    if all(st[k + 1] == st[k] + ln[k] + 1 for k in range(len(st) - 1)): return [len(raw), st[0] if st else 0] + ln
    return {"z": len(raw), "s": st, "l": ln}

def entry_spans(raw):
    """مواضع كل مقال داخل ملف التجميعة data/articles/<f>.json (بايتات UTF-8): {المعرف: (البداية، الطول)} لقيمة المقال وحدها،
    فيجلب المتصفح المقال المرشح بطلب نطاق (Range) بدل تحميل التجميعة كلها (undated.json وحده 9.5MB). الملف مضغوط بلا فواصل زائدة."""
    text = raw.decode("utf-8"); dec = json.JSONDecoder(); out = {}; n = len(text); pos = 1; bpos = 1; prev = 1
    while pos < n:
        while pos < n and text[pos] in " \n\r\t,": pos += 1
        if pos >= n or text[pos] == "}": break
        k, pos = dec.raw_decode(text, pos)
        while text[pos] in " \n\r\t:": pos += 1
        st = pos; v, pos = dec.raw_decode(text, pos)
        b0 = bpos + len(text[prev:st].encode("utf-8")); ln = len(text[st:pos].encode("utf-8"))
        out[k] = (b0, ln); bpos = b0 + ln; prev = pos
    return out

FULL_MAX = 20 * 1048576  # حجم ملف المواضع الكاملة (حد Cloudflare ٢٥ م.ب للملف، وعدد الملفات قليل لحد ٢٠ ألف ملف)

def venc(ds, tf):
    """قائمة مواضع كاملة بترميز varint: لكل موضع (فرق الرمز عن سابقه ×٤ + أدنى(التكرار،٤)−١). الرموز تصاعدية أصلًا (ترتيب الفهرسة)."""
    try:
        if len(ds) < 48: raise ImportError  # القوائم القصيرة (أكثر الكلمات) أسرع بلا numpy
        import numpy as np
        c = np.frombuffer(ds, dtype=np.uint64); t = np.minimum(np.frombuffer(tf, dtype=np.uint8), 4).astype(np.uint64) - np.uint64(1)
        if len(c) > 1 and not (c[1:] >= c[:-1]).all():
            o = np.argsort(c, kind="stable"); c = c[o]; t = t[o]
        v = np.diff(c, prepend=np.uint64(0)) * np.uint64(4) + t
        n = np.ones(len(v), dtype=np.int64)
        for k in range(1, 9): n += (v >= np.uint64(1 << (7 * k)))
        pos = np.concatenate(([0], np.cumsum(n)[:-1])); out = np.zeros(int(n.sum()), np.uint8)
        for k in range(9):
            m = n > k
            if not m.any(): break
            b = ((v[m] >> np.uint64(7 * k)) & np.uint64(127)).astype(np.uint8) | np.where(n[m] > k + 1, 128, 0).astype(np.uint8)
            out[pos[m] + k] = b
        return out.tobytes()
    except ImportError:
        pr = sorted(zip((int(x) for x in ds), (int(x) for x in tf))); out = bytearray(); last = 0
        for c, f in pr:
            v = (c - last) * 4 + min(f, 4) - 1; last = c
            while v >= 128: out.append((v & 127) | 128); v >>= 7
            out.append(v)
        return bytes(out)

DSH = 512  # شرائح القاموس الكامل

def merge(lists):
    """دمج قوائم كلمات مجموعة واحدة (جذع أو جذر): المواضع بلا تكرار، والتكرار مجموع."""
    try:
        import numpy as np
        c = np.concatenate([np.frombuffer(a, dtype=np.uint64) for a, _ in lists])
        f = np.concatenate([np.frombuffer(b, dtype=np.uint8).astype(np.uint32) for _, b in lists])
        u, inv = np.unique(c, return_inverse=True); sm = np.zeros(len(u), np.uint32); np.add.at(sm, inv, f)
        return u, np.minimum(sm, 255).astype(np.uint8)
    except ImportError:
        m = {}
        for a, b in lists:
            for c, f in zip(a, b): m[c] = min(255, m.get(c, 0) + f)
        ks = sorted(m); return array.array("Q", ks), array.array("B", [m[k] for k in ks])

def build_full(term_doc, term_tf):
    """الفهرس الكامل: قائمة كل كلمة، وقوائم مجموعات الجذع والجذر مدمجة مسبقًا، والقاموس، وقائمة الكلمات لجزء الكلمة."""
    import subprocess, tempfile
    blobs = Blobs(OUT); D = [dict() for _ in range(DSH)]; ptr = {}
    put = lambda k, v: D[zlib.crc32(k.encode()) % DSH].__setitem__(k, v)
    for t, ds in term_doc.items():
        ptr[t] = blobs.put(venc(ds, term_tf[t])); put(t, [len(ds)] + ptr[t])
    terms = list(term_doc)
    groups = 0
    with tempfile.TemporaryDirectory() as td:
        fi, fo = os.path.join(td, "w.txt"), os.path.join(td, "m.txt")
        open(fi, "w", encoding="utf-8").write("\n".join(terms))
        r = subprocess.run(["node", str(R / "tools" / "sx-morph.js"), fi, fo], capture_output=True, text=True)
        if r.returncode == 0:
            ms = open(fo, encoding="utf-8").read().split("\n"); G = collections.defaultdict(list)
            for t, m in zip(terms, ms):
                st, rt = (m.split("\t") + [""])[:2]
                if st: G["s:" + st].append(t)
                if rt: G["r:" + rt].append(t)
            for k, mem in G.items():
                if len(mem) == 1: put(k, [len(term_doc[mem[0]])] + ptr[mem[0]]); continue  # مجموعة من كلمة واحدة: قائمتها نفسها
                u, f = merge([(term_doc[m], term_tf[m]) for m in mem]); put(k, [len(u)] + blobs.put(venc(u, f))); groups += 1
        else: print("sx-morph تعذر (لا مشتقات ولا جذر في الفهرس الكامل):", r.stderr[-300:])
    blobs.close()
    (OUT / "d").mkdir(parents=True, exist_ok=True)
    for i, d in enumerate(D): (OUT / "d" / f"{i}.json").write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    for old in OUT.glob("v*.txt"): old.unlink()
    lines = [f"{t}\t{len(term_doc[t])}" for t in sorted(terms, key=lambda x: -len(term_doc[x]))]; nv = 0; cur = []; sz = 0
    for ln in lines + [None]:
        if ln is None or sz > 12 * 1048576:
            (OUT / f"v{nv}.txt").write_text("\n".join(cur), encoding="utf-8"); nv += 1; cur = []; sz = 0
            if ln is None: break
        cur.append(ln); sz += len(ln.encode()) + 1
    mb = sum(f.stat().st_size for f in OUT.glob("f*.bin")) / 1048576
    return {"d": DSH, "v": nv, "files": blobs.n + 1, "mb": round(mb, 1), "groups": groups}

class Blobs:
    def __init__(self, d):
        self.d, self.n, self.f, self.off = d, -1, None, 0
        for old in d.glob("f*.bin"): old.unlink()
    def put(self, b):
        if self.f is None or self.off + len(b) > FULL_MAX:
            if self.f: self.f.close()
            self.n += 1; self.f = open(self.d / f"f{self.n}.bin", "wb"); self.off = 0
        at = self.off; self.f.write(b); self.off += len(b); return [self.n, at, len(b)]
    def close(self):
        if self.f: self.f.close()

def main():
    t0 = time.time()
    cat = json.loads((R / "data" / "catalog.json").read_text(encoding="utf-8"))
    docs, codes = {}, {}
    def add_doc(i):
        k = key(i)
        if k in docs and docs[k] != i: print("تصادم مفتاح:", i, docs[k]); return None
        docs[k] = i; codes.setdefault(k, len(codes)); return codes[k]
    term_doc, term_tf = collections.defaultdict(lambda: array.array("Q")), collections.defaultdict(lambda: array.array("B"))
    npages = 0; offs = [dict() for _ in range(OSH)]; plen = {}  # طول كل صفحة بالكلمات (لاختيار أفضل الصفحات لكل كلمة بتطبيع الطول)
    art_docs = set()  # أرقام مواد المقالات والفتاوى (تُفهرس بعد الكتب): لها مقاعد مضمونة في قوائم الكلمات المزدحمة
    dcol = {}  # رقم المادة ← قسمها
    def index(i, pages, art=False, col=""):
        nonlocal npages
        d = add_doc(i)
        if d is None: return
        if art: art_docs.add(d)
        dcol[d] = col or "dawah"
        for p, txt in enumerate(pages):
            body = re.split(r"^\s*_{4,}\s*$", txt or "", maxsplit=1, flags=re.M)[0]
            st_ = stems(body); c = collections.Counter(st_)
            npages += 1
            code = (d << 20) | p; plen[code] = len(st_)
            for t, n in c.items():
                term_doc[t].append(code); term_tf[t].append(min(n, 255))
    for b in cat["books"]:
        if b.get("hidden") or b.get("demo"): continue
        f = (R / "vols" / (b["id"] + ".json")) if b.get("vf") else (R / "data" / "books" / (b["id"] + ".json"))
        if not f.exists(): continue
        try:
            raw = f.read_bytes(); pages = json.loads(raw.decode("utf-8")).get("pages") or []; index(b["id"], pages, col=b.get("col") or "")
            o = page_offsets(raw)
            if o and len(o["l"] if isinstance(o, dict) else o[2:]) == len(pages): offs[zlib.crc32(key(b["id"]).encode()) % OSH][key(b["id"])] = o
        except Exception as e: print("تعذر:", b["id"], e)
    try:
        items = json.loads((R / "data" / "articles" / "index.json").read_text(encoding="utf-8"))["items"]
        groups = collections.defaultdict(list)
        tmap = {x["id"]: x.get("t") or "" for x in items}
        cmap = {x["id"]: x.get("col") or "" for x in items}
        for x in items:
            if not x.get("h"): groups[x["f"]].append(x["id"])
        for g, ids in groups.items():
            gf = R / "data" / "articles" / (g + ".json")
            if not gf.exists(): continue
            graw = gf.read_bytes(); data = json.loads(graw.decode("utf-8"))
            try: spans = entry_spans(graw)
            except Exception as e: spans = {}; print("تعذر مواضع التجميعة:", g, e)
            for i in ids:
                if i in data:
                    pages = data[i].get("pages") or []
                    t = tmap.get(i) or ""
                    if t and pages: pages = [t + "\n" + (pages[0] or "")] + pages[1:]  # العنوان يُفهرس مع نص الصفحة الأولى (أسئلة الأعضاء كثيرًا ما تكون بصيغة العنوان)
                    index(i, pages, True, cmap.get(i) or "")
                    if i in spans: offs[zlib.crc32(key(i).encode()) % OSH][key(i)] = {"z": len(graw), "e": list(spans[i])}  # مقال: نطاق قيمته داخل التجميعة
    except FileNotFoundError: pass
    inv = {v: k for k, v in codes.items()}
    shards = [dict() for _ in range(SHARDS)]
    limit = max(50, int(npages * 0.25))           # كلمة في أكثر من ربع الصفحات لا تفيد البحث
    av = (sum(plen.values()) / max(1, len(plen))) or 1
    for t, ds in term_doc.items():
        df = len(ds)
        if df > limit: continue
        tf = term_tf[t]
        if df > CAP:  # اختيار أفضل CAP صفحة بتشبّع التكرار وتطبيع الطول (BM25) لا بالتكرار الخام، مع مقعد مضمون لأفضل صفحة من كل كتاب فلا تسقط كتب قصيرة كاملة من قائمة الكلمة
            def sc(j):
                pl = plen.get(ds[j], av); return -(tf[j] * 2.2 / (tf[j] + 1.2 * (0.25 + 0.75 * pl / av)))
            best = {}
            for j in range(df):
                bk = ds[j] >> 20
                if bk not in best or sc(j) < sc(best[bk]): best[bk] = j
            keep = set(best.values())
            if len(keep) > CAP:
                # المقالات والفتاوى صفحاتها قصيرة وتكرارها قليل فكنّا نُقصيها جميعًا من الكلمات المزدحمة (أسئلة الأعضاء لا تجد فتاواها):
                # مقاعد مضمونة لأفضل صفحة من كل مقال، ثم يُكمل الباقي بالأعلى ترتيبًا (قياس: tools/ask-eval.js يرتفع من 86 إلى 98)
                arts = sorted((j for j in keep if (ds[j] >> 20) in art_docs), key=sc)
                chosen = arts[:ART_SEATS]; cs = set(chosen)
                idx = chosen + sorted((j for j in keep if j not in cs), key=sc)[:CAP - len(chosen)]
            else:
                rest = sorted((j for j in range(df) if j not in keep), key=sc)
                idx = list(keep) + rest[:CAP - len(keep)]
            have = collections.Counter(dcol.get(ds[j] >> 20) for j in idx); add = []; ins = set(idx)
            for c in ("dawah", "turath", "ithra"):
                if have[c] < COL_SEATS: add += sorted((j for bk, j in best.items() if dcol.get(bk) == c and j not in ins), key=sc)[:COL_SEATS - have[c]]
            idx = list(idx) + add
        else: idx = range(df)
        post = " ".join(f"{inv[ds[j] >> 20]}.{(ds[j] & 0xFFFFF) + 1}.{tf[j]}" for j in idx)
        shards[zlib.crc32(t.encode()) % SHARDS][t] = [df, post]
    OUT.mkdir(parents=True, exist_ok=True)
    fx = build_full(term_doc, term_tf)
    for i, s in enumerate(shards):
        (OUT / f"{i}.json").write_text(json.dumps(s, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    (OUT / "o").mkdir(parents=True, exist_ok=True)
    for i, o in enumerate(offs): (OUT / "o" / f"{i}.json").write_text(json.dumps(o, separators=(",", ":")), encoding="utf-8")
    (OUT / "_docs.json").write_text(json.dumps({"k": docs, "n": npages, "shards": SHARDS, "osh": OSH, "c": [inv[i] for i in range(len(inv))], "fx": fx}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    size = sum(f.stat().st_size for f in OUT.rglob("*") if f.is_file())
    print(f"sx: {len(docs)} مادة، {npages} صفحة، {len(term_doc)} كلمة، {size/1048576:.1f} م.ب (الفهرس الكامل: {fx['mb']} م.ب في {fx['files']} ملفًا، {fx['groups']} مجموعة اشتقاق وجذر)، {time.time()-t0:.0f} ث")
    # تصغير ملفات الواجهة قبل الرفع (في نشر Cloudflare فقط؛ محليًا تُبقى مقروءة للتطوير) — يوفر نحو 12% من حجم التحميل المضغوط
    if os.environ.get("GITHUB_ACTIONS"):
        try:
            import subprocess
            js = sorted(f for f in os.listdir(R) if f.endswith(".js") and f not in ("sw.js", "config.js"))
            ok = bad = 0
            def mini(f, extra):
                # esbuild يرفض الكتابة فوق ملف الإدخال نفسه: يُكتب في ملف مؤقت ثم يحلّ محله؛ وفشل ملف واحد لا يوقف البقية (يبقى كما هو)
                tmp = os.path.join(R, f + ".min.tmp")
                r = subprocess.run(["npx", "--yes", "esbuild@0.24.2", f, "--minify", f"--outfile={f}.min.tmp"] + extra, cwd=R, capture_output=True, timeout=120)
                if r.returncode == 0 and os.path.getsize(tmp) > 0: os.replace(tmp, os.path.join(R, f)); return True
                if os.path.exists(tmp): os.remove(tmp)
                print("minify فشل:", f, (r.stderr or b"").decode("utf-8", "ignore")[:160].replace("\n", " "))
                return False
            for f in js:
                if mini(f, ["--charset=utf8"]): ok += 1
                else: bad += 1
            if mini("style.css", []): ok += 1
            else: bad += 1
            print(f"minify: {ok} ملفًا، فشل {bad}")
        except Exception as e: print("minify تعذر (يُنشر غير مُصغّر):", e)
    # قياس الاسترجاع بعد بناء الفهرس (المرحلة أ، tools/ask-eval.js): تُنشر النتيجة مع الموقع في data/eval/ask-eval.json. لا يُفشل البناء أبدًا.
    try:
        import subprocess
        r = subprocess.run(["node", str(R / "tools" / "ask-eval.js")], capture_output=True, text=True, timeout=240)
        print("ask-eval:", (r.stdout or r.stderr)[-400:].strip())
    except Exception as e: print("ask-eval تعذر:", e)

if __name__ == "__main__":
    main()
