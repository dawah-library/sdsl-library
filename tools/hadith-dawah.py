#!/usr/bin/env python3
"""كلام مشايخ الدعوة على الأحاديث في كل كتبهم وتفريغاتهم ومقالاتهم (طلب المدير ٢٨ ديسمبر ٢٠٢٦) — بلا نموذج ولا حصة. docs/hadith-dawah.md
يبحث عن متون الكتب التسعة في كتب الدعوة (col=dawah) ومقالات صوت السلف: المقاطع الرباعية المميِّزة، ثم يأخذ من بعد المتن كلام الشيخ بنصه.
الناتج data/hadith/dw/<كتاب>-<مئة>.json = {رقم الحديث: [[المرجع، صفحة، اسم الكتاب أو المقال، المؤلف، الدرجة، مقتطف حرفي]]}
يعرضه hadith.js تحت الشرح، ويقرؤه sharh-ai.py نصوصًا للفوائد معزوة. ويُعاد بناؤه كل يوم، فيدخل كل كتاب جديد من نفسه.
  python3 tools/hadith-dawah.py [--stat]"""
import collections, glob, importlib.util, json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); D = os.path.join(ROOT, "data"); OUT = os.path.join(D, "hadith", "dw")
ORDER = ["bukhari", "muslim", "abudawud", "nasai", "tirmidhi", "ibnmajah", "musnadahmad", "muwatta", "darimi"]
DIA = re.compile(r"[\u0610-\u061a\u064b-\u065f\u0670\u0640\u06d6-\u06ed]"); K = 4; PER = 8
# علامات كلام على الحديث، لا مجرد سرده
SAY = re.compile(r"هذا الحديث|(?<!\S)(?:و|ف)?(?:في الحديث|الحديث (?:يدل|دل|دليل|فيه|يبين|يفيد|أصل|نص)|فيه (?:دليل|دلالة|بيان|الحث|الترغيب|أن|إثبات|فضل|النهي|وجوب|استحباب|جواز|إشارة|تحريم|الأمر)|يدل|دل(?:ت)?|تدل|دليل|دلالة|يستفاد|نستفيد|يؤخذ منه|من فوائد|قوله|معنى|معناه|المعنى|المراد|المقصود|أي|يعني|الراجح|الصحيح أن|الصواب|استدل|ففي|فبي(?:ن|َّن)|فأخبر|فجعل|فأمر|فنهى|فدل|فهذا (?:يدل|دليل|نص|الحديث))(?![ء-ي])")
TAR = re.compile(r"الراجح|الصحيح أن|والصواب|الأقرب|والأظهر|نرجح|أرجح")
HAD = re.compile(r"(?:قال|وقال|وقوله|عن|وعن)[^.]{0,40}(?:ﷺ|صلى الله عليه وسلم|رضي الله عن)|رواه|متفق عليه")
# كتب نصُّها كلام غير الشيخ (تعليقه عليه في الحاشية وحدها؛ ق-٤٤)، وشروحه المربوطة تظهر من sharh-dawah.py
SKIP = re.compile(r"^(nawawiburhami|burhamimuslim|minhajmuslim|p1f08a935)")
J = lambda p, d=None: json.load(open(p, encoding="utf-8")) if os.path.exists(p) else d


def nw(w):
    w = DIA.sub("", w); w = re.sub(r"[^ء-ي]", "", w)
    return re.sub(r"[أإآٱ]", "ا", w).replace("ى", "ي").replace("ة", "ه").replace("ؤ", "و").replace("ئ", "ي")
def toks(t):
    """(الكلمات المطبَّعة، مواضعها في النص الأصلي)"""
    W, P = [], []
    for m in re.finditer(r"\S+", t):
        x = nw(m.group(0))
        if x and x not in ("صلي", "وسلم", "عليه", "الله", "رضي", "عنه", "عنها", "تعالي"): W.append(x); P.append((m.start(), m.end()))
    return W, P
def matn_body(m):
    m = re.sub(r"\[[\d٠-٩،,\s]+\].*$", "", m or "", flags=re.S)
    q = max(re.findall(r"[«\"(]([^»\")]{25,})[»\")]", m), key=len, default="")
    if len(q) > 40: return q
    k = list(re.finditer(r"(?:رسول الله|النبي|نبي الله)[^،:]{0,30}[،:]?\s*(?:قال|يقول)?", DIA.sub("", m)))
    return m if not k else DIA.sub("", m)[k[0].start():]


def clean(t): return re.sub(r"\s+", " ", re.sub(r"<[^>]+>|^#+\s*|@@|\*\*|\[\^?[\d٠-٩]+\]", " ", t, flags=re.M)).strip()


def sources():
    cat = J(os.path.join(D, "catalog.json")); A = {a["id"]: a.get("name", "") for a in cat.get("authors") or []}
    gate = J(os.path.join(D, "text-gate.json"), {}); low = {b for b, v in (gate.get("b") or {}).items() if v < gate.get("th", 80)} - set(gate.get("allow") or [])
    for b in cat["books"]:
        # المخفي وما حُجب نصه عن الزائر لضعف تدقيقه لا يُنقل منه؛ وكتب الحديث نفسها ليست كلامًا عليه
        if b.get("col") != "dawah" or b.get("hidden") or b["id"] in low or b.get("dupOf") or SKIP.match(b["id"]): continue
        d = J(os.path.join(ROOT, "vols", b["id"] + ".json")) or J(os.path.join(D, "books", b["id"] + ".json"))
        if d: yield "b", b["id"], (b.get("setTitle") or b.get("title") or "").strip(), A.get(b.get("authorId"), ""), d.get("pages") or [], bool(b.get("notf") or "tafrigh" in (b.get("tags") or []))
    ix = [x for x in J(os.path.join(D, "articles", "index.json"))["items"] if x["id"].startswith("sv")]; by = collections.defaultdict(list)
    for x in ix: by[x.get("f") or "undated"].append(x)
    for f, L in sorted(by.items()):
        m = J(os.path.join(D, "articles", f + ".json"), {}) or {}
        for x in L:
            r = m.get(x["id"]) or {}; yield "a", x["id"], x.get("t") or "", A.get(x.get("a"), x.get("a") or ""), r.get("pages") or [], False


def main():
    M, IX = {}, collections.defaultdict(set)
    for b in ORDER:
        for f in sorted(glob.glob(os.path.join(D, "hadith", "k", b, "m*.json"))):
            for n, m in J(f, {}).items():
                if "." in n: continue
                w = toks(matn_body(m))[0][:70]
                if len(w) < 5: continue
                g = {hash(" ".join(w[i:i + K])) for i in range(len(w) - K + 1)}; M[(b, n)] = len(g)
                for h in g: IX[h].add((b, n))
    # الشائع بين أحاديث كثيرة مختلفة («قال رسول الله من») لا يميز حديثًا
    IX = {h: v for h, v in IX.items() if len(v) <= 90}; print("متون", len(M), "مقاطع", len(IX), flush=True)
    R = collections.defaultdict(list); ns = 0
    for kind, sid, title, author, pages, tf in sources():
        ns += 1
        for i, pg in enumerate(pages):
            if not isinstance(pg, str) or len(pg) < 120: continue
            t = clean(pg.split("\n______")[0]); w, p = toks(t); hit = collections.defaultdict(list)
            for j in range(len(w) - K + 1):
                for key in IX.get(hash(" ".join(w[j:j + K])), ()): hit[key].append(j)
            for key, js in hit.items():
                # متتابعة في موضع واحد: خمسة مقاطع أو نصف المتن القصير
                need = max(3, min(6, int(M[key] * .5)))
                best = max((sum(1 for y in js if x <= y < x + 60) for x in js), default=0)
                if best < need: continue
                st = next(x for x in js if sum(1 for y in js if x <= y < x + 60) == best); en = max(y for y in js if y < st + 60) + K - 1
                rest = t[p[en][1]:]; nxt = pages[i + 1] if i + 1 < len(pages) and isinstance(pages[i + 1], str) else ""
                rest = (rest + " " + clean(nxt.split("\n______")[0])[:500]) if len(rest) < 260 else rest
                rest = re.sub(r"^[^ء-ي]*(?:\([^)]{0,80}\)|\[[^\]]{0,80}\]|[»\"”\)\].،؛:]|\s)*", "", rest); say = rest[:420]
                sc = best / max(1, M[key]) * 4 + min(4, len(SAY.findall(say))) + (3 if TAR.search(say) else 0) + (0 if tf else .5)
                # الكلام بعد التخريج مباشرة، لا حديث آخر يُسرد بعده
                body_ = re.sub(r"^(?:(?:رواه|متفق|أخرجه|وصححه|صححه|حسنه|وحسنه)[^.()\[\]]{0,90}[.)\]]+\s*[-–،.]*\s*)+", "", say); m0 = SAY.search(body_)
                if not m0 or m0.start() > 110 or HAD.search(body_[:m0.start()]): continue
                say = body_
                if len(say) < 90 or re.match(r'(?:وغيره|(?:و|ف)?في الحديث الم|(?:و|ف)?في (?:إحدا|الثاني|الثالث|رواي|لفظ))', say): continue
                cut = say[:360]; k = max(cut.rfind(x) for x in (". ", "؛ ", "؟ ", "، ")); cut = cut[:k + 1] if k > 160 else cut.rsplit(" ", 1)[0]
                R[key].append([sid, i + 1, title, author, round(sc, 1), cut.strip() + ("" if cut.rstrip().endswith((".", "؟")) else "…"), 1 if TAR.search(cut) else 0, st])
    os.makedirs(OUT, exist_ok=True); files = collections.defaultdict(dict); tot = 0
    for (b, n), L in R.items():
        out, seen = [], collections.Counter(); qs = set()
        for x in sorted((x for x in L if x[4] >= 4), key=lambda x: -x[4]):
            root, q = re.sub(r"-v\d+$", "", x[0]), nw(x[5][:80].replace(" ", ""))
            if seen[root] >= 2 or q in qs: continue
            seen[root] += 1; qs.add(q); out.append(x[:7])
            if len(out) >= PER: break
        if not out: continue
        files["%s-%d" % (b, int(n) // 100)][n] = out; tot += len(out)
    if "--stat" not in sys.argv:
        for f in glob.glob(os.path.join(OUT, "*.json")):
            if os.path.basename(f)[:-5] not in files: os.remove(f)
        for f, v in files.items(): json.dump(v, open(os.path.join(OUT, f + ".json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    c = collections.Counter(k[0] for k in R); print("مصادر", ns, "أحاديث", dict(c), "مواضع", tot, "ملفات", len(files))
    return R


if __name__ == "__main__": main()
