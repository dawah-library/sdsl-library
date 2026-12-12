#!/usr/bin/env python3
"""قياس النماذج المفتوحة المحلية على معالج runner المجاني (طلب المدير ١٢ ديسمبر ٢٠٢٦؛ docs/local-models-research.md).
دراسة جدوى فقط: لا يغيّر شيئًا قائمًا، ويكتب data/bench/local-<مهمة>.json ثم يجمعها report في data/bench/local-bench.md.

  embed   البحث بالمعنى: multilingual-e5 (والمضغوط الثنائي) مقابل BM25 والمزيج، والترتيب بـ bge-reranker-v2-m3
          الأسئلة: عناوين فهارس كتب الدعوة، والجواب الصحيح: صفحة العنوان أو التي تليها (يُحذف سطر العنوان من النص)
  ner     CAMeL Tools: الكيانات (أعلام/أماكن/جهات) وسرعة التحليل الصرفي، ومطابقة الأعلام لأسماء مؤلفي المكتبة
  asr     NVIDIA FastConformer العربي على درس faster-whisper نفسه (data/bench/wh-bench.json) ومرجعه
  tts     Piper ar_JO-kareem: سرعة التوليد، ووضوحه بإعادة تفريغه بـ faster-whisper ومقارنته بالنص (والصوت أثرًا للاستماع)
  ocr     PaddleOCR العربي مقابل Tesseract على صفحات كتاب مصور منشور نصه المدقق (CER بالتشكيل وبدونه)
"""
import json, os, re, sys, time, random, resource, subprocess, statistics, difflib, glob

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "bench")
TODAY = time.strftime("%Y-%m-%d")
random.seed(20261212)
HARAKAT = re.compile(r"[ً-ْٰـ]")


def env(k, d): return os.environ.get(k, "").strip() or d


def rss(): return resource.getrusage(resource.RUSAGE_SELF).ru_maxrss // 1024


def machine():
    mem = int([l for l in open("/proc/meminfo") if l.startswith("MemTotal")][0].split()[1]) // 1024
    cpu = ""
    try: cpu = [l.split(":", 1)[1].strip() for l in open("/proc/cpuinfo") if l.startswith("model name")][0]
    except Exception: pass
    return {"cpu": os.cpu_count(), "cpu_model": cpu, "mem_mb": mem, "date": TODAY}


def save(task, res):
    os.makedirs(OUT, exist_ok=True)
    res = {"task": task, "machine": machine(), **res}
    json.dump(res, open(os.path.join(OUT, "local-%s.json" % task), "w"), ensure_ascii=False, indent=1)
    print(json.dumps(res, ensure_ascii=False)[:3000])


def letters(t, keep_harakat=False):
    t = re.sub(r"[#*@_>\[\]{}()«»]", " ", t)
    t = re.sub(r"[ًٌٍَُِّْٰ]" if not keep_harakat else r"ـ", "", t)
    t = re.sub(r"[أإآٱ]", "ا", t); t = t.replace("ى", "ي").replace("ة", "ه")
    t = re.sub(r"[^ء-يً-ْ\s]" if keep_harakat else r"[^ء-ي\s]", " ", t)
    return re.sub(r"\s+", " ", t).strip()


def words(t): return letters(t).split()


def agree(hyp, ref):
    """نسبة توافق الكلمات (difflib) كما في wh-bench.py، ليمكن المقارنة بنتائجه."""
    return round(difflib.SequenceMatcher(None, words(hyp), words(ref), autojunk=False).ratio(), 3)


def books(col="dawah"):
    cat = json.load(open(os.path.join(ROOT, "data", "catalog.json")))
    for b in cat["books"]:
        if b.get("hidden") or b.get("col") != col: continue
        p = os.path.join(ROOT, "data", "books", b["id"] + ".json")
        if not os.path.exists(p): continue
        try: d = json.load(open(p))
        except Exception: continue
        if d.get("pages"): yield b, d


# ---------------------------------------------------------------- embed
def embed():
    from rank_bm25 import BM25Okapi
    import numpy as np
    MAXP, NQ = int(env("EMB_MAX", "3000")), int(env("EMB_Q", "300"))
    T0, BUDGET = time.time(), int(env("EMB_BUDGET_MIN", "55")) * 60  # تشغيل ١٢ ديسمبر تجاوز ٧٥ دقيقة بلا نتيجة: حدّ زمني وحفظ جزئي
    MODELS = [m for m in env("EMB_MODELS", "intfloat/multilingual-e5-small,intfloat/multilingual-e5-base").split(",") if m]
    docs, keys, qs = [], [], []
    for b, d in books():
        toc = d.get("toc") or []
        pages = d["pages"]
        heads = {}
        for e in toc:
            t = re.sub(r"^[@#\s\d\-–.)(٠-٩]+", "", str(e.get("t", ""))).strip()
            if len(t.split()) >= 3 and not t.startswith("@@") and isinstance(e.get("p"), int) and 1 <= e["p"] <= len(pages):
                heads.setdefault(e["p"], []).append(t)
        for i, pg in enumerate(pages):
            if len(docs) >= MAXP: break
            txt = "\n".join(l for l in str(pg).split("\n") if not l.lstrip().startswith(("#", "@@")))
            for h in heads.get(i + 1, []): txt = txt.replace(h, " ")
            if len(txt) < 200: continue
            docs.append(txt[:2000]); keys.append((b["id"], i + 1))
        for p, hs in heads.items():
            for h in hs: qs.append((h, b["id"], p))
        if len(docs) >= MAXP: break
    pos = {k: j for j, k in enumerate(keys)}
    qs = [q for q in qs if (q[1], q[2]) in pos or (q[1], q[2] + 1) in pos]
    random.shuffle(qs); qs = qs[:NQ]
    gold = [{pos[k] for k in ((b, p), (b, p + 1)) if k in pos} for _, b, p in qs]
    print("passages", len(docs), "queries", len(qs), flush=True)

    def score(ranks, k=10):
        r = [1 if g & set(rk[:k]) else 0 for rk, g in zip(ranks, gold)]
        mrr = [next((1 / (i + 1) for i, x in enumerate(rk[:10]) if x in g), 0) for rk, g in zip(ranks, gold)]
        return {"recall@10": round(sum(r) / len(r), 3), "mrr@10": round(sum(mrr) / len(mrr), 3)}

    res = {"passages": len(docs), "queries": len(qs), "books": len({k[0] for k in keys}), "methods": {},
           "note": "الأسئلة عناوين فهارس، والجواب صفحة العنوان أو التي تليها بعد حذف العنوان من نصها؛ BM25 تقريب للفهرس اللفظي لا الفهرس الصرفي نفسه"}
    t0 = time.time(); bm = BM25Okapi([words(x) for x in docs])
    bm_rank = [list(np.argsort(-bm.get_scores(words(q)))[:100]) for q, _, _ in qs]
    res["methods"]["bm25"] = {**score(bm_rank), "sec": round(time.time() - t0, 1)}
    print("bm25", res["methods"]["bm25"], flush=True)
    best = None
    for m in MODELS:
        if time.time() - T0 > BUDGET * 0.6: res["methods"][m] = {"skipped": "الوقت"}; continue
        try:
            from sentence_transformers import SentenceTransformer
            t0 = time.time(); st = SentenceTransformer(m, device="cpu"); st.max_seq_length = int(env("EMB_SEQ", "256")); tl = time.time() - t0
            pre_q, pre_d = ("query: ", "passage: ") if "e5" in m else ("", "")
            t1 = time.time(); D = st.encode([pre_d + x for x in docs], batch_size=16, normalize_embeddings=True, show_progress_bar=False); te = time.time() - t1
            Q = st.encode([pre_q + q for q, _, _ in qs], normalize_embeddings=True)
            S = Q @ D.T
            dense = [list(np.argsort(-s)[:100]) for s in S]
            # المضغوط الثنائي (بت لكل بُعد، ٣٢ ضعفًا أصغر): أقرب ١٠٠ بمسافة هامنج ثم إعادة الحساب بالمتجه الكامل
            Db, Qb = np.packbits(D > 0, axis=1), np.packbits(Q > 0, axis=1)
            binr = []
            for qi in range(len(qs)):
                ham = np.unpackbits(np.bitwise_xor(Db, Qb[qi]), axis=1).sum(1)
                cand = np.argsort(ham)[:100]
                binr.append(list(cand[np.argsort(-S[qi][cand])]))
            rrf = []
            for a, b2 in zip(bm_rank, dense):
                sc = {}
                for rk in (a, b2):
                    for i, x in enumerate(rk): sc[x] = sc.get(x, 0) + 1 / (60 + i)
                rrf.append(sorted(sc, key=lambda x: -sc[x])[:100])
            short = m.split("/")[-1]
            res["methods"][short] = {**score(dense), "load_s": round(tl, 1), "encode_s": round(te, 1), "passages_per_s": round(len(docs) / te, 2),
                                     "dim": int(D.shape[1]), "peak_rss_mb": rss()}
            res["methods"][short + "+binary"] = {**score(binr), "bytes_per_passage": int(Db.shape[1])}
            res["methods"]["hybrid(bm25+" + short + ")"] = score(rrf)
            for k in (short, short + "+binary", "hybrid(bm25+" + short + ")"): print(k, res["methods"][k], flush=True)
            if best is None or res["methods"]["hybrid(bm25+" + short + ")"]["recall@10"] >= best[0]: best = (res["methods"]["hybrid(bm25+" + short + ")"]["recall@10"], short, rrf)
            del st, D
            save("embed", res)  # حفظ جزئي بعد كل نموذج
        except Exception as e:
            res["methods"][m] = {"error": str(e)[:300]}; print(m, "ERR", e, flush=True)
    rr = env("EMB_RERANK", "BAAI/bge-reranker-v2-m3")
    if rr != "off" and best:
        try:
            from sentence_transformers import CrossEncoder
            n, top = int(env("RR_Q", "60")), int(env("RR_TOP", "20"))
            t0 = time.time(); ce = CrossEncoder(rr, device="cpu", max_length=512); tl = time.time() - t0
            t1 = time.time(); out = []
            for qi in range(min(n, len(qs))):
                if time.time() - T0 > BUDGET: break
                cand = best[2][qi][:top]
                sc = ce.predict([(qs[qi][0], docs[c]) for c in cand], batch_size=10)
                out.append([cand[i] for i in np.argsort(-sc)] + best[2][qi][top:])
            tr = time.time() - t1
            g0 = gold; gold = g0[:len(out)]
            before = score([r[:100] for r in best[2][:len(out)]]); after = score(out); gold = g0
            res["methods"]["rerank(" + rr.split("/")[-1] + ") on hybrid " + best[1]] = {"before": before, "after": after, "queries": len(out), "top": top,
                                                                                    "load_s": round(tl, 1), "sec_per_query": round(tr / max(1, len(out)), 2), "peak_rss_mb": rss()}
            print("rerank", res["methods"]["rerank(" + rr.split("/")[-1] + ") on hybrid " + best[1]], flush=True)
        except Exception as e:
            res["methods"]["rerank"] = {"error": str(e)[:300]}; print("rerank ERR", e, flush=True)
    save("embed", res)


# ---------------------------------------------------------------- ner
def ner():
    N = int(env("NER_PAGES", "200"))
    pages = []
    for b, d in books():
        for pg in d["pages"][2:]:
            if len(str(pg)) > 400: pages.append((b["id"], str(pg)[:3000]))
    random.shuffle(pages); pages = pages[:N]
    res = {"pages": len(pages)}
    from camel_tools.tokenizers.word import simple_word_tokenize
    toks = [simple_word_tokenize(re.sub(r"[#*@]", " ", p)) for _, p in pages]
    nw = sum(len(t) for t in toks)
    try:
        from camel_tools.ner import NERecognizer
        t0 = time.time(); rec = NERecognizer.pretrained(); tl = time.time() - t0
        t1 = time.time(); labs = rec.predict(toks, batch_size=16); tn = time.time() - t1
        ents = {}
        for ts, ls in zip(toks, labs):
            cur, typ = [], None
            for w, l in list(zip(ts, ls)) + [("", "O")]:
                if l.startswith("B-") or l == "O" or (typ and l[2:] != typ):
                    if cur: ents.setdefault(typ, {}).setdefault(" ".join(cur), 0); ents[typ][" ".join(cur)] += 1
                    cur, typ = ([w], l[2:]) if l != "O" else ([], None)
                else: cur.append(w)
        cat = json.load(open(os.path.join(ROOT, "data", "catalog.json")))
        names = {letters(a.get("name", "")) for a in cat.get("authors", [])}
        nameparts = {w for n in names for w in n.split() if len(w) > 3}
        pers = ents.get("PERS", {})
        hit = sum(c for e, c in pers.items() if any(w in nameparts for w in letters(e).split()))
        res["ner"] = {"model": "CAMeL NERecognizer.pretrained (CAMeLBERT-MSA ANERcorp)", "load_s": round(tl, 1), "words": nw, "words_per_s": round(nw / tn, 1),
                      "entities": {k: sum(v.values()) for k, v in ents.items()},
                      "top": {k: sorted(v.items(), key=lambda x: -x[1])[:25] for k, v in ents.items()},
                      "pers_match_catalog_authors": round(hit / max(1, sum(pers.values())), 3), "peak_rss_mb": rss()}
        print("ner", res["ner"]["entities"], res["ner"]["words_per_s"], flush=True)
    except Exception as e:
        res["ner"] = {"error": str(e)[:300]}; print("ner ERR", e, flush=True)
    try:
        from camel_tools.disambig.mle import MLEDisambiguator
        t0 = time.time(); mle = MLEDisambiguator.pretrained(); tl = time.time() - t0
        sample = [t for t in toks[:60]]
        t1 = time.time(); out = [mle.disambiguate(t) for t in sample]; tm = time.time() - t1
        ex = [(d.word, d.analyses[0].analysis.get("diac"), d.analyses[0].analysis.get("lex"), d.analyses[0].analysis.get("pos")) for d in out[0][:20] if d.analyses]
        res["morph"] = {"model": "CAMeL MLEDisambiguator (calima-msa-r13)", "load_s": round(tl, 1), "words": sum(len(t) for t in sample),
                        "words_per_s": round(sum(len(t) for t in sample) / tm, 1), "example": ex, "peak_rss_mb": rss()}
        print("morph", res["morph"]["words_per_s"], flush=True)
    except Exception as e:
        res["morph"] = {"error": str(e)[:300]}; print("morph ERR", e, flush=True)
    save("ner", res)


# ---------------------------------------------------------------- asr
WH_SRC = "https://cdn.anasalafy.com/materials/Audio/dr-yasser/feqh-alsonnah/001-2013-4-16-aqsam-almyaah.mp3"


def asr():
    SEC, CH = int(env("ASR_SEC", "600")), int(env("ASR_CHUNK", "20"))
    MODELS = [m for m in env("ASR_MODELS", "nvidia/stt_ar_fastconformer_hybrid_large_pcd_v1.0,nvidia/stt_ar_fastconformer_hybrid_large_pc_v1.0").split(",") if m]
    subprocess.run(["curl", "-sL", "-o", "/tmp/a.mp3", WH_SRC], check=True)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", "/tmp/a.mp3", "-t", str(SEC), "-ac", "1", "-ar", "16000", "/tmp/a.wav"], check=True)
    os.makedirs("/tmp/ch", exist_ok=True)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", "/tmp/a.wav", "-f", "segment", "-segment_time", str(CH), "-c", "copy", "/tmp/ch/%04d.wav"], check=True)
    chunks = sorted(glob.glob("/tmp/ch/*.wav"))
    ref = " ".join(json.load(open(os.path.join(ROOT, "data", "books", "tfqfsth01.orig.json")))["pages"])
    base = {}
    try: base = {k: {x: v.get(x) for x in ("rtf", "agree_with_groq")} for k, v in json.load(open(os.path.join(OUT, "wh-bench.json")))["models"].items()}
    except Exception: pass
    res = {"audio_sec": SEC, "chunk_sec": CH, "baseline_faster_whisper": base, "models": {},
           "note": "التوافق مع تفريغ Groq الخام للدرس (whisper-large-v3) لا مع تفريغ بشري؛ فهو مقياس نسبي يقارن بنتائج wh-bench.json على الصوت نفسه"}
    import nemo.collections.asr as nemo_asr
    for m in MODELS:
        try:
            t0 = time.time(); md = nemo_asr.models.ASRModel.from_pretrained(m, map_location="cpu"); md.eval(); tl = time.time() - t0
            t1 = time.time(); out = md.transcribe(chunks, batch_size=4)
            if isinstance(out, tuple): out = out[0]
            txt = " ".join((o.text if hasattr(o, "text") else str(o)) for o in out); tt = time.time() - t1
            w = words(txt); r = words(ref)[:int(len(w) * 1.15) + 20]
            res["models"][m.split("/")[-1]] = {"load_s": round(tl, 1), "transcribe_s": round(tt, 1), "rtf": round(tt / SEC, 3), "words": len(w),
                                               "agree_with_groq": round(difflib.SequenceMatcher(None, w, r, autojunk=False).ratio(), 3),
                                               "harakat_ratio": round(len(HARAKAT.findall(txt)) / max(1, len(txt)), 3), "peak_rss_mb": rss(), "sample": txt[:400]}
            print(m, res["models"][m.split("/")[-1]], flush=True)
            del md
        except Exception as e:
            res["models"][m.split("/")[-1]] = {"error": str(e)[:300]}; print(m, "ERR", e, flush=True)
    save("asr", res)


# ---------------------------------------------------------------- tts
def tts():
    VOICE = env("TTS_VOICE", "ar_JO-kareem-medium")
    lang, rest = VOICE.split("-", 1)
    url = "https://huggingface.co/rhasspy/piper-voices/resolve/main/ar/%s/%s/%s/%s.onnx" % (lang, rest.rsplit("-", 1)[0], rest.rsplit("-", 1)[1], VOICE)
    os.makedirs("/tmp/tts", exist_ok=True)
    for suf in ("", ".json"): subprocess.run(["curl", "-sfL", "-o", "/tmp/tts/%s.onnx%s" % (VOICE, suf), url + suf], check=True)
    texts = []
    d = json.load(open(os.path.join(ROOT, "data", "books", "riyad.json")))
    for pg in d["pages"][30:400:40]:
        s = re.split(r"(?<=[.؟!:])\s", re.sub(r"\s+", " ", re.sub(r"[#*@]", "", str(pg))))
        t = " ".join(s[:3])[:400]
        if len(t) > 120: texts.append(("مشكول", t))
    for b, dd in books():
        if len(texts) >= 10: break
        pg = str(dd["pages"][min(5, len(dd["pages"]) - 1)])
        t = re.sub(r"\s+", " ", re.sub(r"[#*@]", "", pg))[:400]
        if len(t) > 150 and len(HARAKAT.findall(t)) / len(t) < 0.05: texts.append(("غير مشكول", t))
    texts = texts[:10]
    from faster_whisper import WhisperModel
    wm = WhisperModel(env("TTS_ASR", "large-v3-turbo"), device="cpu", compute_type="int8")
    rows, gen, dur = [], 0.0, 0.0
    for i, (kind, t) in enumerate(texts):
        wav = "/tmp/tts/s%02d.wav" % i
        t0 = time.time()
        p = subprocess.run([sys.executable, "-m", "piper", "-m", "/tmp/tts/%s.onnx" % VOICE, "-f", wav], input=t, text=True, capture_output=True)
        if p.returncode != 0:
            p = subprocess.run(["piper", "--model", "/tmp/tts/%s.onnx" % VOICE, "--output_file", wav], input=t, text=True, capture_output=True)
        g = time.time() - t0
        if p.returncode != 0 or not os.path.exists(wav):
            rows.append({"kind": kind, "error": (p.stderr or "")[-300:]}); continue
        sec = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", wav], capture_output=True, text=True).stdout or 0)
        segs, _ = wm.transcribe(wav, language="ar", beam_size=1)
        back = " ".join(s.text for s in segs)
        gen += g; dur += sec
        rows.append({"kind": kind, "chars": len(t), "gen_s": round(g, 2), "audio_s": round(sec, 1), "rtf": round(g / max(sec, .1), 3), "roundtrip_agree": agree(back, t), "text": t[:160], "heard": back[:160]})
        print(rows[-1], flush=True)
    ok = [r for r in rows if "roundtrip_agree" in r]
    by = {k: round(statistics.mean([r["roundtrip_agree"] for r in ok if r["kind"] == k]), 3) for k in {r["kind"] for r in ok}}
    save("tts", {"voice": VOICE, "samples": rows, "rtf": round(gen / max(dur, .1), 3), "roundtrip_agree_by_kind": by,
                 "note": "الوضوح يقاس بإعادة تفريغ الصوت بـ faster-whisper ومقارنته بالنص؛ والملفات الصوتية أثر (artifact) للاستماع في صفحة التشغيل"})


# ---------------------------------------------------------------- ocr
def cer(h, r):
    from rapidfuzz.distance import Levenshtein
    return round(Levenshtein.distance(h, r) / max(1, len(r)), 4)


def ocr():
    BID, P0, P1 = env("OCR_BOOK", "p2d64fddf"), int(env("OCR_FIRST", "5")), int(env("OCR_LAST", "14"))
    sys.path.insert(0, os.path.join(ROOT, "tools"))
    import importlib.util
    sys.argv = ["x"]
    spec = importlib.util.spec_from_file_location("o", os.path.join(ROOT, "tools", "ocr-pdf.py")); o = importlib.util.module_from_spec(spec); spec.loader.exec_module(o)
    pdf = o.local_pdf(BID)
    if not pdf: return save("ocr", {"error": "تعذر تنزيل المصورة"})
    cat = {b["id"]: b for b in json.load(open(os.path.join(ROOT, "data", "catalog.json")))["books"]}
    off = int(cat.get(BID, {}).get("pdfOffset") or 0)
    pages = json.load(open(os.path.join(ROOT, "data", "books", BID + ".json")))["pages"]
    os.makedirs("/tmp/ocr", exist_ok=True)
    subprocess.run(["pdftoppm", "-r", env("OCR_DPI", "200"), "-png", "-f", str(P0 + off), "-l", str(P1 + off), pdf, "/tmp/ocr/p"], check=True)
    imgs = sorted(glob.glob("/tmp/ocr/p*.png"))
    res = {"book": BID, "pages": [P0, P1], "engines": {}}
    from paddleocr import PaddleOCR
    import paddleocr
    eng = {}
    t0 = time.time()
    # oneDNN في paddlepaddle 3.x على المعالج يفشل بـ ConvertPirAttribute2RuntimeAttribute (تشغيل ١٢ ديسمبر)، فيُعطَّل
    os.environ.setdefault("FLAGS_use_mkldnn", "0")
    try:
        po = PaddleOCR(lang="ar", use_doc_orientation_classify=False, use_doc_unwarping=False, use_textline_orientation=False, enable_mkldnn=False)
    except (TypeError, ValueError):
        po = PaddleOCR(lang="ar")
    eng["paddle_load_s"] = round(time.time() - t0, 1)

    def paddle(img):
        r = po.predict(img) if hasattr(po, "predict") else po.ocr(img)
        items = []
        for page in r:
            if isinstance(page, dict) or hasattr(page, "get"):
                for t, poly in zip(page.get("rec_texts", []), page.get("rec_polys", page.get("dt_polys", []))):
                    ys = [p[1] for p in poly]; xs = [p[0] for p in poly]
                    items.append((sum(ys) / len(ys), -max(xs), t))
            else:
                for box, (t, _) in page or []:
                    items.append((sum(p[1] for p in box) / 4, -max(p[0] for p in box), t))
        items.sort(key=lambda x: (round(x[0] / 25), x[1]))
        return "\n".join(t for _, _, t in items)

    def tess(img): return subprocess.run(["tesseract", img, "-", "-l", "ara", "--psm", "3"], capture_output=True, text=True).stdout

    for name, fn in (("tesseract-ara", tess), ("paddleocr-ar " + getattr(paddleocr, "__version__", ""), paddle)):
        rows, tt = [], 0.0
        for img in imgs:
            n = int(re.findall(r"(\d+)\.png$", img)[0]) - off
            if not 1 <= n <= len(pages): continue
            ref = str(pages[n - 1])
            t1 = time.time()
            try: h = fn(img)
            except Exception as e: rows.append({"page": n, "error": str(e)[:200]}); continue
            dt = time.time() - t1; tt += dt
            r0, h0 = letters(ref), letters(h)
            hr = " ".join(w[::-1] for w in h0.split())  # إن خرج النص معكوس الحروف (ترتيب العرض)
            c = cer(h0, r0); cr = cer(hr, r0)
            rows.append({"page": n, "sec": round(dt, 1), "cer": min(c, cr), "reversed": cr < c, "cer_harakat": cer(letters(h, True), letters(ref, True)), "sample": h[:120]})
            print(name, rows[-1], flush=True)
        ok = [r for r in rows if "cer" in r]
        res["engines"][name] = {"pages": len(ok), "sec_per_page": round(tt / max(1, len(ok)), 1),
                                "cer_mean": round(statistics.mean([r["cer"] for r in ok]), 4) if ok else None,
                                "cer_harakat_mean": round(statistics.mean([r["cer_harakat"] for r in ok]), 4) if ok else None, "rows": rows}
    res["engines"]["_load"] = eng
    res["note"] = "المرجع نص الكتاب المنشور (مدقق)؛ CER بلا تشكيل بعد توحيد الهمزات والتاء المربوطة والألف المقصورة. QARI قيس سابقًا (qari-bench)."
    res["peak_rss_mb"] = rss()
    save("ocr", res)


# ---------------------------------------------------------------- report
def report():
    L = ["# قياس النماذج المحلية على خوادم GitHub — " + TODAY, "",
         "دراسة جدوى (tools/local-bench.py، local-bench.yml)؛ لا يُعتمد نموذج قبل مراجعة هذه النتائج. البحث: docs/local-models-research.md.", ""]
    def J(t):
        p = os.path.join(OUT, "local-%s.json" % t)
        return json.load(open(p)) if os.path.exists(p) else None
    e = J("embed")
    if e:
        L += ["## البحث بالمعنى (%s مقطعًا من %s كتابًا، %s سؤالًا) — %s" % (e.get("passages"), e.get("books"), e.get("queries"), e["machine"]["date"]), "",
              "| الطريقة | Recall@10 | MRR@10 | السرعة / الحجم |", "|---|---|---|---|"]
        for k, v in e.get("methods", {}).items():
            if "error" in v: L.append("| %s | خطأ | | %s |" % (k, v["error"][:80])); continue
            if "after" in v:
                L.append("| %s | %s ← %s | %s ← %s | %s ث/سؤال (أعلى %s) |" % (k, v["before"]["recall@10"], v["after"]["recall@10"], v["before"]["mrr@10"], v["after"]["mrr@10"], v["sec_per_query"], v["top"])); continue
            sp = ("%s مقطع/ث، بُعد %s" % (v["passages_per_s"], v["dim"])) if "passages_per_s" in v else (("%s بايت/مقطع" % v["bytes_per_passage"]) if "bytes_per_passage" in v else "")
            L.append("| %s | %s | %s | %s |" % (k, v.get("recall@10"), v.get("mrr@10"), sp))
        L += ["", "> " + e.get("note", ""), ""]
    n = J("ner")
    if n:
        L += ["## الكيانات والصرف (CAMeL Tools) — %s" % n["machine"]["date"], ""]
        x = n.get("ner", {})
        if "error" in x: L.append("- الكيانات: خطأ: " + x["error"][:200])
        else:
            L.append("- الكيانات: %s كلمة/ث؛ العدد %s؛ مطابقة الأعلام لأسماء مؤلفي المكتبة %s" % (x["words_per_s"], x["entities"], x["pers_match_catalog_authors"]))
            for k, v in x.get("top", {}).items(): L.append("  - %s: %s" % (k, "، ".join("%s (%s)" % (a, c) for a, c in v[:15])))
        m = n.get("morph", {})
        L.append("- الصرف: " + (("خطأ: " + m["error"][:200]) if "error" in m else "%s كلمة/ث؛ مثال: %s" % (m["words_per_s"], m.get("example", [])[:6])))
        L.append("")
    a = J("asr")
    if a:
        L += ["## التفريغ الصوتي (%s ث من درس) — %s" % (a.get("audio_sec"), a["machine"]["date"]), "", "| النموذج | RTF (أقل أسرع) | التوافق | الذاكرة |", "|---|---|---|---|"]
        for k, v in a.get("baseline_faster_whisper", {}).items(): L.append("| faster-whisper %s (قياس سابق) | %s | %s | |" % (k, v.get("rtf"), v.get("agree_with_groq")))
        for k, v in a.get("models", {}).items():
            L.append("| %s | %s | %s | %s م.ب |" % (k, v.get("rtf"), v.get("agree_with_groq"), v.get("peak_rss_mb")) if "error" not in v else "| %s | خطأ | | %s |" % (k, v["error"][:80]))
        L += ["", "> " + a.get("note", ""), ""]
    t = J("tts")
    if t:
        L += ["## الصوت المحلي (%s) — %s" % (t.get("voice"), t["machine"]["date"]), "",
              "- سرعة التوليد RTF %s (أقل من ١ أسرع من الزمن الحقيقي)؛ وضوح الإعادة: %s" % (t.get("rtf"), t.get("roundtrip_agree_by_kind")), "- " + t.get("note", ""), ""]
    o = J("ocr")
    if o:
        L += ["## القراءة الآلية (%s، الصفحات %s) — %s" % (o.get("book"), o.get("pages"), o["machine"]["date"]), "", "| المحرك | CER بلا تشكيل | CER بالتشكيل | ث/صفحة |", "|---|---|---|---|"]
        for k, v in o.get("engines", {}).items():
            if k.startswith("_"): continue
            L.append("| %s | %s | %s | %s |" % (k, v.get("cer_mean"), v.get("cer_harakat_mean"), v.get("sec_per_page")))
        L += ["", "> " + o.get("note", o.get("error", "")), ""]
    os.makedirs(OUT, exist_ok=True)
    open(os.path.join(OUT, "local-bench.md"), "w").write("\n".join(L) + "\n")
    print("\n".join(L))


if __name__ == "__main__":
    {"embed": embed, "ner": ner, "asr": asr, "tts": tts, "ocr": ocr, "report": report}[sys.argv[1]]()
