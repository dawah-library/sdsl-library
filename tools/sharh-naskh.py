#!/usr/bin/env python3
"""التنبيه على النسخ في «شرح السنة» (طلب المدير ٢٨ ديسمبر ٢٠٢٦) — docs/hadith-dawah.md
لا يُقال عن حديث إنه منسوخ إلا إذا نص الشراح على أن ذلك قول أكثر العلماء أو إجماعهم، ولا يُعطَّل حديث بمجرد احتمال أو قول قائل.
المرشح: كل شرح في نصوصه المعتمدة ذكر للنسخ. ثم سؤال واحد لـGemini، ثم فحص آلي للنقل، ثم مراجعة مستقلة.
المخرج: data/sharh/naskh.json = {معرف الشرح: {st, t, q, r, at}}
  st: mansukh (حكمه منسوخ عند الأكثر أو بالإجماع) • juz (بعض أحكامه) • nasikh (هو الناسخ) • khilaf (اختُلف في نسخه) • muhkam (قيل بنسخه والأكثر على خلافه) • no (لا يُعرض)
  python3 tools/sharh-naskh.py [--plan]   والمتغير NSK_MAX (١٢)."""
import glob, importlib.util, json, os, re, sys, time
os.environ.setdefault("TJ_KEY_ROLE", "sharh")
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
_s = importlib.util.spec_from_file_location("sa", os.path.join(HERE, "sharh-ai.py")); SA = importlib.util.module_from_spec(_s); _s.loader.exec_module(SA)
T, jl, js, words = SA.T, SA.jl, SA.js, SA.words
FP = os.path.join(SA.OUT, "naskh.json"); REV = 1
RX = re.compile(r"منسوخ|ناسخ|(?<![ء-ي])(?:و|ف)?(?:ال)?نسخ(?:ه|ها|ت|ته|تها|هما)?(?![ء-ي])|يُ?نسخ")
CPY = re.compile(r"(?:بعض|في|أكثر|سائر|اختلاف|جميع)\s+(?:ال)?نسخ|نسخ(?:ة|تي)|النسخ (?:المعتمدة|الصحيحة|المطبوعة)")  # نسخ الكتاب لا نسخ الحكم
MOST = re.compile(r"[اإ]جماع|[اأ]جمع|جمهور|الجماهير|جماهير|عامة|اكثر|أكثر|كافة|[اا]تفق|اتفاق|لا خلاف|الجميع|مذهب العلماء|استقر")
norm = lambda t: " ".join(words(t))

ASK = """حديث نبوي برواياته، ومواضع من شروحه المعتمدة ورد فيها ذكر النسخ.

الحديث:
{matn}

المواضع (كل موضع بمرجعه):
{ex}

المطلوب: بيان حال الحديث من جهة النسخ من هذه المواضع وحدها، بأشد الاحتياط؛ فلا يُعطَّل حديث لمجرد احتمال أو قول قائل.
اختر "st" واحدًا:
- "mansukh": حكم الحديث كله منسوخ، ونص الشراح على أنه قول أكثر العلماء أو إجماعهم.
- "juz": بعض أحكامه وحده منسوخ عند أكثر العلماء أو بالإجماع، وسائره محكم.
- "nasikh": هذا الحديث هو الناسخ لحكم سابق عند الأكثر.
- "khilaf": اختلف العلماء في نسخه، ولم يذكر الشراح أن الأكثر على نسخه.
- "muhkam": قيل بنسخه، والأكثر أو المحققون على أنه محكم غير منسوخ.
- "no": ذكر النسخ في المواضع لا يخص حكم هذا الحديث، أو هو عن نسخ آية أو حكم في حديث آخر، أو النص غير كاف للحكم. وهو الجواب عند أدنى شك.
"t": تنبيه للقارئ من جملتين إلى أربع: ما الحكم المقصود بعينه، وما ناسخه إن وُجد، ومن قال به (إجماع أو جمهور كما في النص)، وما الذي عليه العمل. وفي "khilaf" تُذكر الأقوال بلا جزم ويُذكر أن الجمع مقدَّم على النسخ عند إمكانه إن ورد ذلك في المواضع. كل جملة معزوة [[المرجع]]. لا تضف من عندك، ولا تقل «الشارح» أو «لم يذكر الشارح»: سمِّ القائل باسمه، وما لم يُذكر يُسكت عنه.
"q": نقل حرفي متصل من موضع واحد (٦–٤٥ كلمة) هو أقوى ما يدل على حكمك، وفيه في "mansukh" و"juz" و"nasikh" التصريح بالإجماع أو الأكثر، و"r" مرجعه.
أخرج JSON وحده: {{"st": "", "t": "", "q": "", "r": ""}}"""

CHECK = """راجع بأشد الاحتياط تنبيهًا على النسخ قبل نشره في موقع علمي. الخطأ في دعوى النسخ يعطل حديثًا نبويًّا.
الحديث: «{matn}»
التنبيه (الحال: {st}): {t}
نص المواضع التي بُني عليها:
{ex}
اقبله فقط إذا كانت المواضع تدل صراحة على كل ما فيه، والحكم المنسوب إليه النسخ هو حكم هذا الحديث لا حديث آخر، ونُسب إلى الأكثر أو الإجماع ما نسبه الشراح إليهم وحده، ولا تعلم من كلام أهل العلم المشهور ما ينقضه.
أخرج JSON وحده: {{"ok": true أو false, "why": "السبب بإيجاز"}}"""


BOOKS = ["itibarhazimi", "rusukhjabari"]  # كتب الناسخ والمنسوخ في الحديث: يُبحث فيها بمتن الحديث نفسه
def from_books(C, BKS):
    """{معرف الشرح: [موضع]} من كتب الناسخ والمنسوخ."""
    IX, out = {}, {}
    for cid, r in C.items():
        for b, n in r["mem"][:20]:
            if b not in BKS: BKS[b] = SA.load_book(b)
            for g in SA.shingles(words(SA.body(BKS[b]["m"].get(str(n)) or ""))[:60]): IX.setdefault(g, set()).add(cid)
    for bid in BOOKS:
        for path in SA.vols_of(bid):
            vol = os.path.basename(path)[:-5]
            for i, pg in enumerate(jl(path, {}).get("pages") or []):
                if not isinstance(pg, str): continue
                hit = {}
                for g in SA.shingles(words(pg)):
                    for cid in IX.get(g, ()): hit[cid] = hit.get(cid, 0) + 1
                for cid, c in hit.items():
                    if c >= 4: out.setdefault(cid, []).append((c, "%s:%d" % (vol, i + 1), pg))
    return {c: sorted(v, reverse=True)[:3] for c, v in out.items()}


def places(rec, cat):
    """المواضع التي فيها ذكر نسخ الحكم من نصوص شرح الحديث نفسه، مقتطعة حوله."""
    out = {}
    for r in rec.get("refs") or []:
        vol, _, p = r.rpartition(":"); t = SA.book_page(vol, int(p)) if p.isdigit() else ""
        if not isinstance(t, str): continue
        ms = [m for m in RX.finditer(t) if not CPY.search(t[max(0, m.start() - 14):m.end() + 14])]
        if not ms: continue
        a, z = max(0, ms[0].start() - 900), min(len(t), ms[-1].end() + 900); out[r] = "[[%s]] (%s)\n%s" % (r, SA.title_of(cat, vol), t[a:z][:4200])
        if len(out) >= 8: break
    return out


def main():
    C = {}
    for f in glob.glob(os.path.join(SA.OUT, "c", "*.json")): C.update({k: v for k, v in jl(f, {}).items() if not v.get("hold")})
    cat = jl(os.path.join(SA.D, "catalog.json"), {"books": []}); N = jl(FP, {})
    BK = {}; NB = from_books(C, BK); todo = []
    for cid, r in C.items():
        o = N.get(cid) or {}
        if o.get("ed") or o.get("rev") == REV and set(r.get("refs") or []) | {x[1] for x in NB.get(cid, [])} <= set(o.get("s") or []): continue
        ex = {x[1]: "[[%s]] (%s)\n%s" % (x[1], SA.title_of(cat, x[1].rpartition(":")[0]), x[2][:4200]) for x in NB.get(cid, [])}; ex.update(places(r, cat))
        if ex: todo.append((cid not in NB and not RX.search(CPY.sub("", json.dumps(r["s"], ensure_ascii=False))), SA.ORDER.index(cid.split(":")[0]), cid, ex))  # ما ذُكر النسخ في شرحه أولًا
    todo.sort(key=lambda x: x[:2]); print("أحاديث في شروحها ذكر النسخ تنتظر الفحص:", len(todo))
    if "--plan" in sys.argv: print([x[2] for x in todo][:60]); return
    sw = (jl(os.path.join(SA.D, "switches.json"), {}) or {}).get("s") or {}
    if sw.get("all_jobs") is False or sw.get("sharh_ai") is False or not T.KEYS: print("موقوف أو بلا مفاتيح"); return
    def matn(rec):
        o = []
        for b, n in (rec.get("riw") or rec["mem"])[:5]:
            if b not in BK: BK[b] = SA.load_book(b)
            m = SA.whole(BK[b], str(n))
            if m: o.append("- %s %s: «%s»" % (BK[b]["t"], n, m[:900]))
        return "\n".join(o)
    for _, _, cid, ex in todo[:int(os.environ.get("NSK_MAX", "12"))]:
        if time.time() > T.DEADLINE[0] or len(T.EXH) >= max(1, len(T.KEYS) // 2): print("ضاقت الحصة"); break
        rec = C[cid]; mt = matn(rec); allx = "\n\n".join(ex.values())
        out = T.gemini(ASK.format(matn=mt, ex=allx))
        if out is None: print("تعذر المحرك"); break
        if not isinstance(out, dict) or out.get("st") not in ("mansukh", "juz", "nasikh", "khilaf", "muhkam", "no"): continue
        o = {"st": out["st"], "s": sorted(set(rec.get("refs") or []) | set(ex)), "at": time.strftime("%Y-%m-%d"), "rev": REV}; why = ""
        if o["st"] != "no":
            t = SA.tidy(re.sub(r"\[\[([^\]]+)\]\]", lambda m: m.group(0) if m.group(1) in ex else "", str(out.get("t") or ""))); q, r = str(out.get("q") or "").strip(" «»"), str(out.get("r") or "").strip("[] ")
            if r not in ex or len(words(q)) < 5 or norm(q) not in norm(ex[r]): why = "النقل غير موجود بحروفه"
            elif "[[" not in t or not 40 <= len(t) <= 1200: why = "التنبيه ناقص العزو"
            elif o["st"] in ("mansukh", "juz", "nasikh") and not MOST.search(re.sub(r"[\u064b-\u0652]", "", q)): why = "لا تصريح بقول الأكثر أو الإجماع"
            else:
                k = T.gemini(CHECK.format(matn=mt[:1500], st=o["st"], t=t, ex=allx[:16000]))
                if k is None: print("تعذرت المراجعة"); break
                if not isinstance(k, dict) or k.get("ok") is not True: why = "ردته المراجعة: " + str((k or {}).get("why") if isinstance(k, dict) else "")[:200]
            if why: o.update(st="no", why=why)
            else: o.update(t=t, q=q, r=r)
        N[cid] = o; js(FP, N, 1); print("-", cid, o["st"], o.get("t") or o.get("why") or "", flush=True)


if __name__ == "__main__": main()
