#!/usr/bin/env python3
"""مواضع الأعلام والأماكن بنموذج الكيانات CAMeL (قياس data/bench/local-ner.json، ١٢ ديسمبر ٢٠٢٦؛ docs/local-models-research.md).

يكمّل فهرس الأعلام الآلي (tools/indexes.py: الأسماء قبل «رحمه الله/رضي الله عنه») ولا يحل محله:
النموذج يلتقط الأعلام المذكورة بلا ترضٍّ ولا ترحم (البخاري، الألباني، ابن تيمية…) والأماكن (مكة، خيبر، بغداد…).
يكتب data/idx-ner/<كتاب>.json = {"a": [[العلم, [الصفحات]], …], "l": [[المكان, [الصفحات]], …]}
ثم يضمها tools/alam.py إلى «مواضع الذكر» بشرط أن يكون للاسم مدخل في فهرس الأعلام (ترجمة أو مؤلف)، فلا يُربط اسم بلا ترجمة.
تدريجي: كتب الدعوة أولًا، ثم سائر الكتب، وما تغيّر نصه فقط (بصمة النص)، في حدود NER_MINUTES.
بلا مفاتيح ولا نموذج لغوي خارجي؛ والربط آلي يُميَّز في الواجهة كما في فهرس الأعلام (ب2-34).
"""
import json, os, re, sys, glob, hashlib, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "idx-ner")
VER = "n1:"
DEADLINE = time.time() + 60 * float(os.environ.get("NER_MINUTES", "300"))
TASH = re.compile(r"[ً-ْٰـ]")
PFX = re.compile(r"^(?:و|ف|ب|ل|وب|ول|فب)(?=ال|ابن|أبي|أبو)")
STOPN = set("الله النبي الرسول رسول نبي الشيخ الإمام".split())
CHUNK = 200  # النموذج BERT: حدّ ٥١٢ رمزًا فرعيًّا للمقطع


def clean(e):
    e = TASH.sub("", re.sub(r"[^ء-يً-ْ\s]", " ", e))
    e = re.sub(r"\s+", " ", e).strip()
    return PFX.sub("", e)


def books():
    cat = json.load(open(os.path.join(ROOT, "data", "catalog.json"), encoding="utf-8"))
    col = {b["id"]: b.get("col") for b in cat["books"]}
    files = glob.glob(os.path.join(ROOT, "data", "books", "*.json")) + glob.glob(os.path.join(ROOT, "vols", "*.json"))
    files = [f for f in files if not os.path.basename(f).startswith("_") and ".orig." not in f and ".new." not in f]
    base = lambda f: re.sub(r"-v\d+$", "", os.path.basename(f)[:-5])
    return sorted(files, key=lambda f: (col.get(base(f)) != "dawah", os.path.getsize(f)))


def main():
    from camel_tools.ner import NERecognizer
    from camel_tools.tokenizers.word import simple_word_tokenize
    rec = NERecognizer.pretrained()
    os.makedirs(OUT, exist_ok=True)
    sp = os.path.join(OUT, "_stamps.json")
    stamps = json.load(open(sp)) if os.path.exists(sp) else {}
    done = words = 0
    for f in books():
        if time.time() > DEADLINE: break
        bid = os.path.basename(f)[:-5]
        raw = open(f, "rb").read(); sig = VER + hashlib.md5(raw).hexdigest()[:12]
        if stamps.get(bid) == sig: continue
        try: pages = json.loads(raw).get("pages") or []
        except Exception: continue
        A, L = {}, {}
        pi = -1
        for pi, pg in enumerate(pages):
            toks = simple_word_tokenize(re.sub(r"[#*@]", " ", str(pg)))
            if not toks: continue
            sents = [toks[i:i + CHUNK] for i in range(0, len(toks), CHUNK)]
            words += len(toks)
            for ts, ls in zip(sents, rec.predict(sents, batch_size=16)):
                cur, typ = [], None
                for w, l in list(zip(ts, ls)) + [("", "O")]:
                    if l.startswith("B-") or l == "O" or (typ and l[2:] != typ):
                        if cur and typ in ("PERS", "LOC"):
                            e = clean(" ".join(cur))
                            if len(e) >= 3 and e not in STOPN and len(e.split()) <= 6:
                                (A if typ == "PERS" else L).setdefault(e, set()).add(pi + 1)
                        cur, typ = ([w], l[2:]) if l != "O" else ([], None)
                    else: cur.append(w)
            if time.time() > DEADLINE: break
        if time.time() > DEADLINE and pi + 1 < len(pages): break  # كتاب لم يكتمل: يُعاد في الجولة القادمة ولا يُحفظ ناقصًا
        stamps[bid] = sig; done += 1
        p = os.path.join(OUT, bid + ".json")
        srt = lambda D: sorted([[k, sorted(v)[:200]] for k, v in D.items()], key=lambda x: -len(x[1]))[:3000]
        if A or L: json.dump({"a": srt(A), "l": srt(L)}, open(p, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        elif os.path.exists(p): os.remove(p)
        print(bid, len(pages), "صفحة:", len(A), "علمًا،", len(L), "مكانًا", flush=True)
        json.dump(stamps, open(sp, "w"), separators=(",", ":"))
    left = sum(1 for f in books() if stamps.get(os.path.basename(f)[:-5]) is None)
    print("كتب هذه الجولة:", done, "| كلمات:", words, "| باقٍ لم يُفهرس:", left, flush=True)


if __name__ == "__main__":
    main()
