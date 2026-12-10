#!/usr/bin/env python3
"""مراجعة مواضع تعليقات الشيخ ياسر برهامي على «شرح كتاب المنهاج للنووي على صحيح مسلم» (طلب المدير ٤ ديسمبر ٢٠٢٦).

الطبقة المنشورة data/shp/nawawimuslim/burhami.json تربط مقاطع التفريغ (minhajmuslim وأخواته) بوحدات نص النووي (vols/nawawimuslim-vNN).
والتفريغ نفسه مصفوف على شرح النووي: صلب الصفحة نص النووي، وفيه رقم الحاشية (١) في الموضع الذي علّق عنده الشيخ، والحاشية تحت ______.
فالموضع الصحيح لكل تعليق يُعرف حتميًّا بلا نموذج: الكلمات التي قبل رقم الحاشية في صلب التفريغ ← موضعها في نص النووي في المكتبة.

يفحص هذا السكربت لكل حاشية:
  (١) أهي إسناد من صحيح مسلم (fna، أو بدأت بصيغة تحديث مشكولة) فلا تُعدّ من كلام الشيخ ولا تُراجع مواضعها؛
  (٢) موضعها الصحيح في نص النووي (مجلد، صفحة، وحدة «صفحة.فقرة» كما في sharh.js)؛
  (٣) الموضع الذي وضعتها فيه الطبقة الحالية (المقطع الذي يحويها) وحالته (auto/review/none)؛ والحكم: صحيح/قريب/خاطئ/غير معروض.
ويقيس أيضًا ما يدخل في نص المقاطع المعروضة من صلب التفريغ (نص النووي مكررًا) ومن الأسانيد.

الاستعمال: python3 tools/minhaj-audit.py [--json مسار] [--md مسار]   (لا يعدّل شيئًا في data/)
"""
import json, os, re, sys, collections, bisect

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "data")
DI = re.compile(r"[ً-ْٰـ]")
ARN = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")
SEP = re.compile(r"^\s*_{4,}\s*$")
FNL = re.compile(r"^\s*[\(\[]?\s*([0-9٠-٩]{1,3})\s*[\)\]]\s*[-–:]?\s*")  # بداية حاشية «(١)»
GAR = re.compile(r"(?:[ٟ٤٦٨٩٥ٕ٘ٛٝٞ]م|ُمـ|اإل|ذم |ؿم|قمـ|ٟم)")  # نص حاشية مشوه من ترميز خط المصورة: يُعاد تحويله من الصورة
ISNAD = re.compile(r"^(?:و?حَ?دَّ?ثَ?ن|و?أَ?خْ?بَ?رَ?ن|و?حدثن|و?أخبرن|و?حدثني|و?أخبرني|قال أبو الحسين)")


def jl(p):
    return json.load(open(p, encoding="utf-8"))


def git_book(vb, rev):
    import subprocess
    r = subprocess.run(["git", "-C", ROOT, "show", "%s:data/books/%s.json" % (rev, vb)], capture_output=True, text=True)
    return json.loads(r.stdout) if r.returncode == 0 else None


def git_rev(vb):
    """آخر إيداع لملف التفريغ إن كانت نسخة العمل مطابقة له."""
    import subprocess
    f = "data/books/%s.json" % vb
    if subprocess.run(["git", "-C", ROOT, "diff", "--quiet", "HEAD", "--", f]).returncode: return None
    r = subprocess.run(["git", "-C", ROOT, "log", "-1", "--format=%h", "--", f], capture_output=True, text=True)
    return r.stdout.strip() or None


def norm_words(s):
    s = DI.sub("", s or "")
    s = re.sub("[إأآٱ]", "ا", s).replace("ة", "ه").replace("ى", "ي").replace("ئ", "ي").replace("ؤ", "و").replace("ء", "")
    s = re.sub(r"[0-9٠-٩]", " ", s)
    return re.sub(r"[^ء-ي ]+", " ", s).split()


def body_of(pg):
    return re.split(r"^\s*_{4,}\s*$", pg or "", flags=re.M)[0]


def units_of(pages):  # مطابقة لـunits_of في sharh-align.py ولـunitsOf في sharh.js
    out = []
    for i, pg in enumerate(pages, 1):
        k = 0
        for para in [l.strip() for l in body_of(pg).split("\n") if l.strip()]:
            parts = [para] if len(para) <= 420 else [x.strip() for x in re.split(r"(?<=[.؟!:])\s+", para) if x.strip()]
            for t in parts:
                out.append(("%d.%d" % (i, k), re.sub(r"^#+\s*", "", t))); k += 1
    return out


def paras_of(pages):  # مطابقة لـparas_of
    out = []
    for i, pg in enumerate(pages, 1):
        for l in (pg or "").split("\n"):
            if l.strip() and not SEP.match(l): out.append((i, l.strip()))
    return out


# ---------- نص النووي: سيل كلمات موحد مع موضع كل كلمة ----------
def nawawi_stream():
    P = jl(os.path.join(D, "shp", "nawawimuslim.json"))
    W, POS = [], []  # الكلمة، (المجلد، الوحدة)
    vstart = {}
    for v in P["matn"]:
        f = os.path.join(ROOT, "vols", v + ".json")
        if not os.path.exists(f): f = os.path.join(D, "books", v + ".json")
        vstart[v] = len(W)
        for u, t in units_of(jl(f)["pages"]):
            for w in norm_words(t):
                W.append(w); POS.append((v, u))
    idx = collections.defaultdict(list)
    for i in range(len(W) - 2):
        idx[(W[i], W[i + 1], W[i + 2])].append(i)
    return W, POS, idx, P


def locate(ctx, W, idx, hint):
    """يبحث عن تتابع كلمات السياق (آخرها الكلمة التي قبل رقم الحاشية) في سيل النووي؛ يعيد موضع الكلمة الأخيرة.
    يُفضَّل الموضع الأقرب بعد التلميح (ترتيب التفريغ يتبع ترتيب الشرح)."""
    for k in (10, 8, 6, 5, 4, 3):
        if len(ctx) < k: continue
        q = ctx[-k:]
        cands = []
        for s in idx.get(tuple(q[:3]), ()):
            if W[s:s + k] == q: cands.append(s + k - 1)
        if not cands:  # يتحمل كلمة مختلفة واحدة (فروق النسخ/التحويل)
            for off in range(0, k - 2):
                for s0 in idx.get(tuple(q[off:off + 3]), ()):
                    s = s0 - off
                    if s < 0: continue
                    seg = W[s:s + k]
                    if len(seg) == k and sum(a != b for a, b in zip(seg, q)) <= max(1, k // 5): cands.append(s + k - 1)
            cands = sorted(set(cands))
        if cands:
            if len(cands) == 1: return cands[0], k, 1
            best = min(cands, key=lambda c: abs(c - hint)) if hint is not None else cands[0]
            return best, k, len(cands)
    return None, 0, 0


# ---------- حواشي التفريغ ----------
MARK = r"(?:\(\s*([0-9٠-٩]{1,3})\s*\)|(?<=[^\s0-9٠-٩(\[])([0-9]{1,2})(?=[\s.،:؛]|$))"


def footnotes(pages, fna):
    """يعيد قائمة الحواشي: {page, n, lines:[(pi, text)], isnad, ctx_before, ctx_after}؛ pi فهرس السطر في paras_of."""
    flat = paras_of(pages); pidx = collections.defaultdict(list)
    for k, (p, t) in enumerate(flat): pidx[p].append(k)
    out = []; last = None
    for p, pg in enumerate(pages, 1):
        lines = (pg or "").split("\n"); sep_at = next((i for i, l in enumerate(lines) if SEP.match(l)), None)
        ks = pidx[p]; ki = 0; cur = None
        body_lines = lines if sep_at is None else lines[:sep_at]
        body = "\n".join(body_lines)
        for i, l in enumerate(lines):
            if not l.strip() or SEP.match(l): continue
            k = ks[ki]; ki += 1
            if sep_at is None or i < sep_at: continue
            m = FNL.match(l)
            if m:
                n = int(m.group(1).translate(ARN))
                cur = {"page": p, "n": n, "lines": [(k, l.strip())]}; out.append(cur); last = cur
            elif cur is not None: cur["lines"].append((k, l.strip()))
            elif last is not None: last["lines"].append((k, l.strip())); last.setdefault("cont", []).append(p)  # تتمة حاشية الصفحة السابقة
        # موضع الرقم في الصلب
        for f in [x for x in out if x["page"] == p]:
            n = f["n"]; pos = None
            for m in re.finditer(MARK, body):
                g = (m.group(1) or m.group(2) or "").translate(ARN)
                if g.isdigit() and int(g) == n: pos = m; break
            if pos is None: f["ctx"] = None; continue
            f["ctx"] = norm_words(body[:pos.start()])[-12:]
            f["ctx_after"] = norm_words(body[pos.end():])[:12]
            f["mark_at_start"] = len(norm_words(body[:pos.start()])) < 3
    keys = {p: set(v) for p, v in (fna or {}).items()}
    for f in out:
        t0 = f["lines"][0][1]
        txt = FNL.sub("", t0, count=1)
        f["isnad"] = t0[:60] in keys.get(str(f["page"]), set()) or bool(ISNAD.match(txt)) or txt.startswith("الحديث في مسلم")
        f["text"] = " ".join(t for _, t in f["lines"])
    return out, flat


COLLECT = None


def main():
    args = sys.argv[1:]
    jout = args[args.index("--json") + 1] if "--json" in args else None
    mout = args[args.index("--md") + 1] if "--md" in args else None
    fix = None
    if "--fix" in args: fix = set(a for a in args[args.index("--fix") + 1:] if not a.startswith("--"))  # مجلدات تضاف إلى الطبقة غير ما فيها
    W, POS, idx, P = nawawi_stream()
    vol_order = {v: i for i, v in enumerate(P["matn"])}
    ustart = {}
    uend = {}
    for i, pu in enumerate(POS): ustart.setdefault(pu, i); uend[pu] = i
    A = jl(os.path.join(D, "shp", "nawawimuslim", "burhami.json"))
    work = next(w for w in P["works"] if w["w"] == "burhami")
    cat = {b["id"]: b for b in jl(os.path.join(D, "catalog.json"))["books"]}
    rep = {"vols": {}, "items": []}
    for vb in [x["b"] for x in work["vols"]]:
        f = os.path.join(D, "books", vb + ".json")
        bk = jl(f) if os.path.exists(f) else {}
        pages = bk.get("pages") or []
        txtlen = sum(len(x or "") for x in pages)
        R = {"title": cat.get(vb, {}).get("title", vb), "pages": len(pages), "chars": txtlen, "inLayer": vb in A["vols"]}
        rep["vols"][vb] = R
        if not txtlen: R["state"] = "لم يُحوَّل نصه بعد"; continue
        fns, flat = footnotes(pages, bk.get("fna"))
        rev = (A["vols"].get(vb) or {}).get("rev")
        if rev and A["vols"][vb].get("np") != len(flat) and not (fix is not None and vb in fix):
            # أُعيد تحويل التفريغ بعد الربط: تُقرأ النسخة التي رُبطت عليها الطبقة من git (لا يُمس ملف التفريغ). و`--fix <المجلد>` يعيد الربط على النص الجديد
            ob = git_book(vb, rev)
            if ob:
                f2, fl2 = footnotes(ob.get("pages") or [], ob.get("fna"))
                if len(fl2) == A["vols"][vb]["np"]: bk, pages, fns, flat = ob, ob["pages"], f2, fl2; R["pinned"] = rev
        segs = (A["vols"].get(vb) or {}).get("segs") or []
        if segs and (A["vols"][vb].get("np") != len(flat)):  # تغير نص التفريغ بعد الربط: فهارس الأسطر a..z لم تعد تشير إلى النص نفسه
            R["stale"] = {"np": A["vols"][vb].get("np"), "now": len(flat)}
            segs = [s for s in segs if s["z"] < len(flat)]
        starts = [s["a"] for s in segs]
        def seg_of(k):
            j = bisect.bisect_right(starts, k) - 1
            return segs[j] if 0 <= j < len(segs) else None
        # نسبة صلب التفريغ (نص النووي) في المقاطع المعروضة
        body_k = set(); fn_k = set(); isn_k = set()
        for fx in fns:
            for k, _ in fx["lines"]:
                fn_k.add(k)
                if fx["isnad"]: isn_k.add(k)
        shown = [s for s in segs if s.get("u") and s["st"] in ("auto", "ok", "moved")]
        sh_lines = [k for s in shown for k in range(s["a"], s["z"] + 1)]
        sh_body = sum(1 for k in sh_lines if k not in fn_k and not flat[k][1].startswith("#"))
        sh_isn = sum(1 for k in sh_lines if k in isn_k)
        sh_body_ch = sum(len(flat[k][1]) for k in sh_lines if k not in fn_k)
        sh_fn_ch = sum(len(flat[k][1]) for k in sh_lines if k in fn_k and k not in isn_k)
        hint = None; C = collections.Counter(); its = []
        for fx in fns:
            it = {"vol": vb, "page": fx["page"], "n": fx["n"], "isnad": fx["isnad"], "text": fx["text"][:160]}
            if fx["isnad"]: C["isnad"] += 1; it["verdict"] = "إسناد"; rep["items"].append(it); continue
            C["sheikh"] += 1
            pos = None; k = 0; nc = 0
            if fx.get("ctx") is not None:
                ctx = fx["ctx"]
                if fx.get("mark_at_start") and fx.get("ctx_after"):  # الرقم أول الصفحة: نبحث بما بعده ثم نرجع
                    p2, k, nc = locate(fx["ctx_after"][:8], W, idx, hint)
                    pos = None if p2 is None else max(0, p2 - min(8, len(fx["ctx_after"])))
                if pos is None and len(ctx) >= 3: pos, k, nc = locate(ctx, W, idx, hint)
            if pos is not None and hint is not None and abs(pos - hint) > 60000 and nc > 1: pos = None  # التباس بعيد عن السياق
            if pos is not None: hint = pos
            it.update({"true": POS[pos] if pos is not None else None, "_pos": pos, "ctxk": k, "amb": nc,
                       "noMark": fx.get("ctx") is None})
            s = seg_of(fx["lines"][0][0])
            if s is not None and vb in A["vols"]: it["layer"] = [s.get("m"), s.get("u"), s["st"], s.get("c")]; it["seg"] = [s["a"], s["z"]]
            else: it["layer"] = None
            its.append(it)
        # الحواشي تتبع ترتيب النص: أطول تتابع متزايد من المواضع هو المعتمد، وما خرج عنه (التباس لفظ يتكرر في موضع بعيد) لا يُعتمد
        # إلا إن وقع بين جاريه المعتمدين بهامش يسير
        L = [(i, it["_pos"]) for i, it in enumerate(its) if it["_pos"] is not None]
        tails, tix, prev = [], [], [None] * len(L)
        for j, (_, v) in enumerate(L):
            q = bisect.bisect_right(tails, v)
            if q == len(tails): tails.append(v); tix.append(j)
            else: tails[q] = v; tix[q] = j
            prev[j] = tix[q - 1] if q else None
        keep = set(); j = tix[-1] if tix else None
        while j is not None: keep.add(L[j][0]); j = prev[j]
        kp = sorted(keep)
        for i, v in L:
            if i in keep: continue
            lo = next((its[k]["_pos"] for k in reversed(kp) if k < i), None); hi = next((its[k]["_pos"] for k in kp if k > i), None)
            if lo is not None and hi is not None and lo - 500 <= v <= hi + 500: continue
            its[i]["outlier"] = its[i]["true"]; its[i]["_pos"] = None; its[i]["true"] = None
        located = [i for i, x in enumerate(its) if x["_pos"] is not None]; PS = [x["_pos"] for x in its]
        for it, fx in zip(its, [f for f in fns if not f["isnad"]]):
            it["garbled"] = len(GAR.findall(fx["text"])) >= 3
            it["_lines"] = [k for k, _ in fx["lines"]]
        for i, it in enumerate(its):
            lay = it["layer"]; pos = it["_pos"]
            if lay is None: v = "غير مُعالَج في الطبقة"
            elif not lay[1] or lay[2] == "none": v = "غير معروض (بلا موضع)"
            else:
                lp = ustart.get((lay[0], lay[1]))
                if pos is not None:
                    true = it["true"]; it["dist"] = None if lp is None else pos - lp
                    tp, lpg = int(true[1].split(".")[0]), int(lay[1].split(".")[0])
                    if lay[0] == true[0] and lay[1] == true[1]: v = "صحيح"
                    elif lay[0] == true[0] and tp == lpg: v = "قريب (الصفحة نفسها)"
                    elif lay[0] == true[0] and abs(tp - lpg) == 1: v = "قريب (صفحة مجاورة)"
                    else: v = "خاطئ"
                else:  # رقم الحاشية ساقط من صلب التفريغ: الموضع بين جارتيها المعروفتين
                    lo = next((PS[j] for j in reversed(located) if j < i), None)
                    hi = next((PS[j] for j in located if j > i), None)
                    it["range"] = [lo, hi]
                    if lp is None or lo is None or hi is None or not 0 <= hi - lo <= 20000: v = "تعذر تحديد الموضع الصحيح"
                    elif lp <= hi + 50 and uend.get((lay[0], lay[1]), lp) >= lo - 300: v = "ضمن النطاق (رقمها ساقط من التفريغ)"
                    else: v = "خارج النطاق المتوقع"
                if lay[2] == "review": v += " — للمراجعة لا يُعرض"
            if lay is None and pos is None: v += "؛ وتعذر تحديد موضعه"
            it["verdict"] = v; C[v] += 1; rep["items"].append(it)
        if fix is not None and (vb in A["vols"] or vb in fix):
            R["fixed"] = fix_vol(vb, pages, flat, fns, its, PS, located, segs if not R.get("stale") else [], POS, ustart, A)
            rv = R.get("pinned") or git_rev(vb)
            if rv: A["vols"][vb]["rev"] = rv  # نسخة النص التي رُبطت عليها، لتبقى الطبقة صالحة إن أُعيد التحويل
        if COLLECT is not None:  # tools/minhaj-book.py: موضع كل حاشية بالكلمة لبناء كتاب «المنهاج بتعليقات الشيخ»
            COLLECT[vb] = {"flat": flat, "pages": pages, "unrev": set(bk.get("unrev") or []), "fna": bk.get("fna") or {}, "items": [{"lines": list(it["_lines"]), "pos": PS[i], "garbled": it.get("garbled")} for i, it in enumerate(its)]}
        for it in its: it.pop("_pos", None); it.pop("_lines", None)
        R.update({"footnotes": len(fns), "counts": dict(C), "segs": len(segs), "shownSegs": len(shown),
                  "shownLines": len(sh_lines), "shownBodyLines": sh_body, "shownIsnadLines": sh_isn,
                  "shownBodyChars": sh_body_ch, "shownSheikhChars": sh_fn_ch})
    if fix is not None:
        A_p = os.path.join(D, "shp", "nawawimuslim", "burhami.json")
        json.dump(A, open(A_p, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
        segs_all = [x for v in A["vols"].values() for x in v.get("segs", [])]
        work["log"] = {"up": len(work.get("vols", [])), "done": sum(1 for v in work["vols"] if (A["vols"].get(v["b"]) or {}).get("done")),
                       "segs": len(segs_all), "ok": sum(1 for x in segs_all if x["st"] in ("ok", "moved")), "auto": sum(1 for x in segs_all if x["st"] == "auto"),
                       "rev": sum(1 for x in segs_all if x["st"] == "review"), "none": sum(1 for x in segs_all if x["st"] == "none")}
        P["rev"] = work["log"]["rev"]
        tot = work["log"]["segs"] or 1; P["prog"] = round(100 * (work["log"]["ok"] + work["log"]["none"]) / tot)
        json.dump(P, open(os.path.join(D, "shp", "nawawimuslim.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    if jout: json.dump(rep, open(jout, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    for vb, R in rep["vols"].items():
        print(vb, R.get("title", "")[-40:], R.get("state", ""), json.dumps({k: v for k, v in R.items() if k not in ("title",)}, ensure_ascii=False))
    if mout: write_md(rep, mout)


def unit_nums(P):
    """المرساة القانونية لكل وحدة (رقم الحديث «٢٤٠ - (١٥٣)» الأقرب قبلها) — كما في sharh-align.py."""
    HNUM = re.compile(r"^\s*[\d٠-٩]+\s*[-–]\s*\(([\d٠-٩]+)\)"); H = {}
    for v in P["matn"]:
        f = os.path.join(ROOT, "vols", v + ".json")
        if not os.path.exists(f): f = os.path.join(D, "books", v + ".json")
        d = {}; last = None
        for u, t in units_of(jl(f)["pages"]):
            m = HNUM.match(t)
            if m: last = m.group(1).translate(ARN)
            if last: d[u] = last
        H[v] = d
    return H


_H = None


def fix_vol(vb, pages, flat, fns, its, PS, located, old, POS, ustart, A):
    """يعيد بناء ربط المجلد من أرقام الحواشي: لكل حاشية من كلام الشيخ مقطع (أسطرها)، وصلب التفريغ والأسانيد مقاطع «غير مربوطة» لا تُعرض.
    الموضع: (١) موضع رقمها في نص النووي إن وُجد (auto)؛ (٢) وإلا موضع الطبقة القائمة إن وقع بين جارتيها؛
    (٣) وإلا بعد جارتها السابقة إذا كانت الجارتان في صفحة واحدة من النووي (auto ٠٫٨)؛ (٤) وإلا للمراجعة. والمشوه نصه للمراجعة دائمًا. ما اعتمده مراجع (ok/moved) لا يُمس."""
    global _H, P_ORDER
    P_ORDER = jl(os.path.join(D, "shp", "nawawimuslim.json"))["matn"]
    import datetime, hashlib
    if _H is None: _H = unit_nums(jl(os.path.join(D, "shp", "nawawimuslim.json")))
    starts = [s["a"] for s in old]
    def old_of(k):
        j = bisect.bisect_right(starts, k) - 1
        return old[j] if 0 <= j < len(old) else None
    fnak = {p: set(v) for p, v in (jl(os.path.join(D, "books", vb + ".json")).get("fna") or {}).items()}
    fid = {}  # سطر ← رقم الحاشية: أسطر الحاشية الواحدة المتتالية مقطع واحد (حاشية واحدة في العرض)
    place = {}  # سطر ← (m, u, st, c, src)
    C = collections.Counter()
    for i, it in enumerate(its):
        pos = PS[i]; o = old_of(it["_lines"][0]) if old else None
        lo = next((PS[j] for j in reversed(located) if j < i), None); hi = next((PS[j] for j in located if j > i), None)
        if o and o.get("st") in ("ok", "moved"): rec = (o.get("m"), o.get("u"), o["st"], o.get("c", 1), "kept-reviewed")
        elif pos is not None: rec = POS[pos] + ("auto", 0.95 if it.get("amb", 1) <= 1 else 0.85, "mark")
        elif o and o.get("u") and o["st"] in ("auto", "review") and lo is not None and hi is not None and hi - lo <= 20000 and lo - 300 <= ustart.get((o["m"], o["u"]), -10**9) <= hi + 50:
            rec = (o["m"], o["u"], o["st"], o.get("c", 0.8), "kept-in-range")
        elif lo is not None and hi is not None and POS[lo][0] == POS[hi][0] and POS[lo][1].split(".")[0] == POS[hi][1].split(".")[0]:
            rec = POS[lo] + ("auto", 0.8, "between")
        elif lo is not None and hi is not None and 0 <= hi - lo <= 3000: rec = POS[lo] + ("review", 0.6, "between-far")
        else: rec = (None, None, "none", 0.3, "unplaced")
        st0 = (jl(os.path.join(D, "shp", "nawawimuslim.json")) or {}).get("start") or {}
        if rec[0] and st0.get("vol") and (P_ORDER.index(rec[0]) < P_ORDER.index(st0["vol"]) or (rec[0] == st0["vol"] and int(rec[1].split(".")[0]) < st0["page"])):
            rec = (None, None, "none", 0.3, "before-start")  # تعليق الشيخ يبدأ من «كتاب الإيمان»: لا تعليق قبله (تأكيد المدير ٤ ديسمبر)
        if it.get("garbled") and rec[2] == "auto": rec = rec[:2] + ("review", 0.5, rec[4] + "+garbled")
        C[rec[4]] += 1
        for k in it["_lines"]:
            if flat[k][1][:60] in fnak.get(str(flat[k][0]), ()): continue  # سطر إسناد داخل الحاشية: من صحيح مسلم لا من كلام الشيخ
            place[k] = rec; fid[k] = i
    segs = []; k = 0; n = len(flat)
    while k < n:
        if k in place:
            m, u, st, c, src = place[k]
            x = {"a": k, "z": k, "p": flat[k][0], "lem": "", "c": round(c, 2), "m": m, "u": u, "st": st, "src": src}
            h = u and _H.get(m, {}).get(u)
            if h: x["h"] = h
            z = k
            while z + 1 < n and fid.get(z + 1) == fid[k] and place.get(z + 1) == place[k]: z += 1
            x["z"] = z; segs.append(x); k = z + 1
        else:
            z = k
            while z + 1 < n and (z + 1) not in place: z += 1
            segs.append({"a": k, "z": z, "p": flat[k][0], "lem": "", "c": 0.3, "m": None, "u": None, "st": "none"}); k = z + 1
    assert sum(s["z"] - s["a"] + 1 for s in segs) == n
    A["vols"][vb] = {"done": True, "at": datetime.date.today().isoformat(), "np": n, "segs": segs, "by": "minhaj-audit (أرقام الحواشي)",
                     "h": hashlib.md5(json.dumps(pages, ensure_ascii=False).encode()).hexdigest()[:10]}
    return dict(C)


def write_md(rep, path):
    L = ["# مراجعة مواضع تعليقات الشيخ ياسر برهامي على «المنهاج» (آلي، tools/minhaj-audit.py)", ""]
    for vb, R in rep["vols"].items():
        L.append("## %s (`%s`)" % (R["title"], vb))
        if R.get("state"): L.append("- " + R["state"]); L.append(""); continue
        if R.get("pinned"): L.append("- **النص مثبت:** أُعيد تحويل التفريغ بعد الربط، فتُقرأ النسخة التي رُبطت عليها الطبقة (`%s`)" % R["pinned"])
        if R.get("stale"): L.append("- **الطبقة قديمة:** رُبطت على %d سطرًا والنص الآن %d سطرًا؛ مواضع الأسطر فيها لا تشير إلى النص الحالي" % (R["stale"]["np"], R["stale"]["now"]))
        L.append("- الحواشي: %d؛ %s" % (R["footnotes"], "، ".join("%s: %d" % kv for kv in sorted(R["counts"].items(), key=lambda x: -x[1]))))
        L.append("- المقاطع المعروضة: %d من %d؛ أسطرها %d، منها %d سطر من صلب التفريغ (نص النووي مكرر) و%d سطر إسناد" % (R["shownSegs"], R["segs"], R["shownLines"], R["shownBodyLines"], R["shownIsnadLines"]))
        L.append("")
    open(path, "w", encoding="utf-8").write("\n".join(L) + "\n")


if __name__ == "__main__":
    main()
