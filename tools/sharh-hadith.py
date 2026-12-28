#!/usr/bin/env python3
"""«فوائد حديثية» في شرح السنة (طلب المدير ٢٨ ديسمبر ٢٠٢٦، ق-٦٤) — docs/sharh-hadith.md
رواية ودراية: لطائف الأسانيد، والعلل وأجوبتها، والرجال وطبقاتهم، وإشكالات الرواية، وقواعد أهل الحديث. تُضاف لما شُرح ولما سيُشرح.
  ١) بلا نموذج: صفحات الشرح التي فيها كلام على الإسناد، ومواضع الحديث من كتب العلل والتخريج، ومقدمة الفتح في الأحاديث المنتقدة.
  ٢) Gemini ينتقي بنقل حرفي يُتحقق منه آليًّا. ٣) مراجعة مستقلة، وما تعذرت مراجعته يُحفظ للجولة التالية (_pend-hadith.json).
تُكتب في s.fawaid.hadith من ملف الشرح نفسه (data/sharh/c)، والنقل الحرفي لكل فائدة في hq، والختم hfd.
  python3 tools/sharh-hadith.py [--cands bukhari:52,…]   والمتغير HAD_MAX (٨) وHAD_DAY (١٤) وHAD_MINUTES (١٥)."""
import glob, importlib.util, json, os, re, sys, time
os.environ.setdefault("TJ_KEY_ROLE", "sharh")
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
_s = importlib.util.spec_from_file_location("sa", os.path.join(HERE, "sharh-ai.py")); SA = importlib.util.module_from_spec(_s); _s.loader.exec_module(SA)
T, jl, js, words = SA.T, SA.jl, SA.js, SA.words
C, PF, REV = os.path.join(SA.OUT, "c"), os.path.join(SA.OUT, "_pend-hadith.json"), 1
norm = lambda t: " ".join(words(t))
ILAL = ["ilzamattatabbu", "ilaldaraqutni", "ilalibnabihatim", "ilalibnammar", "ilalbukhariibnmubarrad", "ilalkabirtirmidhi", "talkhishabir"]
RX = re.compile(r"اسناد|تابعي|صحابي عن|متابع|تابعه|تفرد|انفرد|مرسل|موصول|وصله|معلق|علقه|مدرج|ادراج|موقوف|مرفوع|منقطع|تدليس|عنعن|بالسماع|سماع|الدارقطني|الاختلاف علي|اختلف (?:علي|فيه)|رجاله|بصريون|كوفيون|مدنيون|مكيون|شاميون|الاقران|علي شرط|غريب|متواتر|ثلاثيات|رباعي|خماسي|طبقه|ثقه|اخرجه (?:مسلم|البخاري)|لم يخرج|ليس له في|محفوظ|شاذ|الاسماعيلي|المستخرج")

ASK = """أنت من أهل صناعة الحديث، تنتقي «الفوائد الحديثية» لحديث من نصوص العلماء المرسلة وحدها، لقارئ متوسط يحب أن يتذوق هذا العلم.

الحديث: {hid}
{matn}

الفوائد المكتوبة من قبل (لا تكررها ولا معناها):
{cur}

النصوص (كل موضع بمرجعه):
{ex}

انتقِ أجود ما فيها مما يخص هذا الحديث، من الأنواع "k":
- "isnad": لطائف الإسناد: رواية تابعي عن تابعي، والأقران، والأبناء عن الآباء، وأهل بلد واحد، والعلو، والتسلسل، والتصريح بالسماع وفائدته.
- "ilal": العلل: اختلاف الرواة في الوصل والإرسال والرفع والوقف، والإدراج، والتفرد، والوهم، وما رجحه الأئمة وسبب ترجيحهم.
- "rijal": الرجال وطبقاتهم: تمييز المشتبه، وتسمية المبهم، ومن ليس له إلا هذا الحديث، والتعريف بمن في معرفته فائدة هنا.
- "diraya": إشكال حديثي وجوابه، أو قاعدة من علوم الحديث يشهد لها هذا الحديث، أو لطيفة في صنيع المصنف في اختيار الطريق أو سياقه.
ضوابط:
- كل فائدة تامة المعنى يحسن الوقوف عليها، من جملة إلى ثلاث، بلغة سهلة قريبة من ألفاظ العالم، ويُسمى صاحب القول إن كان ترجيحًا أو جوابًا. واشرح المصطلح الغريب بكلمة بين قوسين.
- لا تذكر ترجمة راوٍ مجردة (اسمه وبلده ووفاته) ما لم تكن فيها نكتة، ولا سرد مواضع التخريج، ولا ضبط الأسماء وحده.
- ما انتُقد على الصحيحين لا يُذكر إلا مع جواب أهل العلم عنه في النصوص. فإن لم يكن فيها جواب فاتركه، ولا توهم القارئ ضعف حديث في الصحيحين.
- كلام كتب العلل على إسناد آخر أو حديث آخر يشبهه لا يُنسب إلى هذا الحديث. وما حكاه العالم ثم رده فاذكر رده معه.
- لا تحكم أنت على حديث ولا راوٍ. والقائمة الفارغة جواب صحيح.
لكل فائدة: "r" مرجعها كما أُرسل، و"q" نقل حرفي متصل منه (٦–٤٠ كلمة) هو الذي بُنيت عليه.
و"mv": أرقام ما هو حديثي من الفوائد المكتوبة المعلَّمة بـ[ilm]، ليُنقل إلى هذا القسم.
أخرج JSON وحده: {{"f": [{{"k": "isnad", "t": "", "r": "", "q": ""}}], "mv": []}}   (ست فوائد على الأكثر، والأنفس أولًا)"""

CHECK = """راجع بأشد الاحتياط فوائد حديثية قبل نشرها. لكل فائدة: الحديث، والفائدة، وموضعها من كلام العالم.
ارفض الفائدة إن وُجد فيها شيء مما يأتي:
١) لا يدل عليها كلام العالم في موضعها، أو تزيد عليه، أو تجزم بما احتمله، أو تنسب القول إلى غير قائله.
٢) كلام العالم عن حديث آخر أو إسناد آخر غير هذا الحديث.
٣) قول حكاه العالم ثم رده ولم يُبيَّن رده، أو انتقاد على حديث في الصحيحين بلا جواب.
٤) خطأ في اصطلاح أهل الحديث، أو خلط بين راويين.
٥) ليست حديثية، أو ناقصة المعنى، أو ركيكة، أو تعريف مجرد لا نكتة فيه.
{items}
أخرج JSON وحده: {{"bad": [{{"i": رقم الفائدة المرفوضة, "why": "السبب بإيجاز"}}], "n": عدد الفوائد التي راجعتها}}"""


def grams(t): w = norm(t).split(); return {" ".join(w[i:i + 3]) for i in range(len(w) - 2)}


def ilal(todo):
    """{معرف الشرح: [مرجع]}: صفحات العلل والتخريج التي فيها لفظ الحديث؛ بالعبارات النادرة وحدها، فالشائعة (سمعت رسول الله) في كل صفحة."""
    G = {c: set().union(*[grams(SA.body(m)) for m in ms]) if ms else set() for c, ms in todo.items()}; ALL = set().union(*G.values()) if G else set(); H, df = [], {}
    def scan(v, i, t):
        g = grams(t) & ALL
        if g:
            H.append((v, i, g))
            for x in g: df[x] = df.get(x, 0) + 1
    for b in ILAL:
        for f in SA.vols_of(b):
            for i, t in enumerate(jl(f, {}).get("pages") or []): isinstance(t, str) and scan(os.path.basename(f)[:-5], i + 1, t)
    f = next((f for f in SA.vols_of("fathbari") if f.endswith("fathbari-v01.json")), None)  # هدي الساري: الأحاديث المنتقدة وأجوبتها
    P = [norm(t) if isinstance(t, str) else "" for t in (jl(f, {}).get("pages") or [])] if f else []; a = next((i for i, t in enumerate(P) if "الفصل الثامن في سياق الاحاديث التي انتقدها" in t), None)
    for i in range(a or 0, (a or 0) + (40 if a else 0)): scan("fathbari-v01", i + 1, P[i])
    out = {}
    for c, g in G.items():
        L = sorted(((sum(1 / df[x] for x in h & g if df[x] <= 25), sum(df[x] <= 25 for x in h & g), v, i) for v, i, h in H if h & g), reverse=True)
        best = []
        for s, n, v, i in L:
            if n >= 4 and sum(x.split("-v")[0] == v.split("-v")[0] for x in best) < 2: best.append("%s:%d" % (v, i))
            if len(best) >= 4: break
        out[c] = best
    return out


def sharh_pages(rec, mem, BK):
    """صفحات الشروح التي فيها كلام على الإسناد، الأكثر أولًا، وفتح الباري مقدَّم."""
    L = []
    for r in list(dict.fromkeys(list(rec.get("refs") or []) + SA.pick_refs(mem, BK))):
        v, _, p = r.rpartition(":")
        if not p.isdigit(): continue
        n = len(RX.findall(norm(SA.book_page(v, int(p)) or "")))
        if n >= 2: L.append((min(n, 9) + (4 if v.startswith(("fathbari", "umdatqari", "tawdihmulaqqin")) else 0), r))
    return [r for _, r in sorted(L, reverse=True)[:7]]


def valid(x, ex):
    if not isinstance(x, dict) or x.get("k") not in ("isnad", "ilal", "rijal", "diraya"): return "نوع غير معروف"
    x["r"] = str(x.get("r") or "").strip("[] "); t, q = SA.tidy(str(x.get("t") or "")), norm(str(x.get("q") or ""))
    if x["r"] not in ex: return "مرجع غير مرسل"
    if not 40 <= len(t) <= 620: return "طول غير مناسب"
    if len(q.split()) < 5 or q not in norm(ex[x["r"]]): return "النقل غير موجود بحروفه"
    if re.search(r"\[\[|النصوص المرسلة|المواضع المرسلة|الشارح", t): return "صياغة غير صالحة"
    return ""


def fw_of(rec): return rec.setdefault("s", {}).setdefault("fawaid", {})


def main():
    F = sorted(glob.glob(os.path.join(C, "*.json"))); R = {f: jl(f, {}) for f in F}; pend = jl(PF, []); wait = {p[0] for p in pend}; day = time.strftime("%Y-%m-%d")
    for f, D in R.items():  # دمج جولتين قد يعيد إلى «العلمية» ما نُقل إلى «الحديثية»: يبقى في الحديثية وحدها
        ch = 0
        for r in D.values():
            fw = (r.get("s") or {}).get("fawaid") or {}; H = set(fw.get("hadith") or []); I = fw.get("ilm") or []
            if H & set(I) and not r.get("ed"): fw["ilm"] = [v for v in I if v not in H]; ch = 1
        if ch and "--cands" not in sys.argv: js(f, D)
    mx = min(int(os.environ.get("HAD_MAX", "8")), max(0, int(os.environ.get("HAD_DAY", "14")) - sum(r.get("hat") == day for D in R.values() for r in D.values())))
    todo = [(f, c) for f in F for c, r in R[f].items() if r.get("hfd") != REV and c not in wait and not (r.get("hold") or r.get("redo") or r.get("ed")) and (r.get("s") or {}).get("ijmali")]
    todo.sort(key=lambda x: (-(R[x[0]][x[1]].get("at") or "").__gt__(time.strftime("%Y-%m-%d", time.gmtime(time.time() - 3 * 86400))), 0))  # الجديد أولًا، ثم السابق على ترتيبه
    cands = sys.argv[sys.argv.index("--cands") + 1].split(",") if "--cands" in sys.argv else None
    if cands: todo = [(f, c) for f in F for c in R[f] if c in cands]; mx = len(todo)
    sw = (jl(os.path.join(SA.D, "switches.json"), {}) or {}).get("s") or {}
    if not cands and (sw.get("all_jobs") is False or sw.get("sharh_ai") is False or not T.KEYS): print("موقوف أو بلا مفاتيح"); return
    T.DEADLINE[0] = time.time() + 60 * float(os.environ.get("HAD_MINUTES", "15")); cat = jl(os.path.join(SA.D, "catalog.json"), {"books": []}); tot = 0
    print("شروح تنتظر الفوائد الحديثية:", len(todo), "• مسودات:", len(pend), "• الجولة:", mx, flush=True); BKS = {}

    def flush():
        nonlocal pend, tot
        if pend or os.path.exists(PF): js(PF, pend)
        if not pend: return True
        flat = [(c, x, ex, mt) for c, L, mv, ex, mt in pend for x in L]; bad = {}
        if flat:
            out = T.gemini(CHECK.format(items="\n\n".join("【%d】 الحديث %s: «%s»\nالفائدة: %s\nموضعها (%s): …%s…" % (i + 1, c, mt[:450], x["t"], SA.title_of(cat, x["r"].rpartition(":")[0]), ex[x["r"]][:4600]) for i, (c, x, ex, mt) in enumerate(flat))))
            if not isinstance(out, dict) or not isinstance(out.get("bad"), list) or out.get("n") != len(flat): return False
            bad = {b.get("i"): str(b.get("why") or "") for b in out["bad"] if isinstance(b, dict)}
        n = 0
        for c, L, mv, ex, mt in pend:
            f = next((f for f in F if c in R[f]), None); rec = R[f][c] if f else {}; fw = fw_of(rec); H = fw.setdefault("hadith", []); I = fw.get("ilm") or []; new = 0
            for v in mv:
                if v in I: I.remove(v); H.append(v)
            seen = [SA.sig(v) for vs in fw.values() if isinstance(vs, list) for v in vs if isinstance(v, str)]
            for x in L:
                n += 1
                if n in bad: print("  رُدت:", c, x["t"][:80], "—", bad[n][:90]); continue
                if SA.dup(x["t"], seen): continue
                H.append(SA.tidy(x["t"]).rstrip(". ") + " [[%s]]." % x["r"]); seen.append(SA.sig(x["t"])); new += 1
                rec.setdefault("hq", []).append([x["k"], x["r"], str(x["q"]).strip(" «»\"")])
                if x["r"] not in (rec.get("refs") or []): rec.setdefault("refs", []).append(x["r"])
            if not H: fw.pop("hadith")
            rec["hfd"], rec["hat"] = REV, day
            if f: js(f, R[f]); tot += new
            print("-", c, "• فوائد جديدة %d، ومنقولة %d" % (new, len(mv)), flush=True)
        pend = []; js(PF, pend); return True

    if pend and not cands and not flush(): print("تعذرت مراجعة المسودات السابقة"); return
    todo = todo[:mx]; M, W = {}, {}
    for f, c in todo:
        mem = [tuple(x) for x in R[f][c].get("mem") or [c.split(":")]]
        for b, _ in mem:
            if b not in BKS: BKS[b] = SA.load_book(b)
        M[c] = [x for x in mem if BKS.get(x[0])]; W[c] = [m for m in dict.fromkeys(SA.whole(BKS[b], str(n)) for b, n in M[c][:8]) if m]
    IL = ilal(W) if todo else {}
    for f, c in todo:
        rec = R[f][c]; rs = sharh_pages(rec, M[c], BKS); rs += [r for r in IL.get(c, []) if r not in rs]
        ex = {r: (SA.book_page(r.rpartition(":")[0], int(r.rpartition(":")[2])) or "")[:5200] for r in rs}
        if cands: print("==", c, (W[c] or [""])[0][:90]); [print("  ", r, SA.title_of(cat, r.rpartition(":")[0])[:34], "|", " ".join(sorted(set(RX.findall(norm(t)))))[:110]) for r, t in ex.items()]; continue
        if time.time() > T.DEADLINE[0] or len(T.EXH) >= max(1, len(T.KEYS) // 2): print("ضاقت الحصة أو الوقت"); break
        if not ex: pend.append([c, [], [], {}, ""]); continue
        flat = [(k, v) for k, vs in fw_of(rec).items() if isinstance(vs, list) for v in vs if isinstance(v, str)]
        out = T.gemini(ASK.format(hid=c, matn="\n".join("- «%s»" % m[:900] for m in W[c][:4]), cur="\n".join("%d- [%s] %s" % (i + 1, k, re.sub(r"\s*\[\[[^\]]*\]\]|‹[^›]*›", "", v)) for i, (k, v) in enumerate(flat)) or "—", ex="\n\n".join("[[%s]] (%s)\n%s" % (r, SA.title_of(cat, r.rpartition(":")[0]), t) for r, t in ex.items())))
        if out is None: print("تعذر المحرك (حصة)"); break
        if not isinstance(out, dict) or not isinstance(out.get("f"), list): continue
        L = []
        for x in out["f"][:6]:
            why = valid(x, ex)
            if why: print("  رُدت آليًّا:", c, why, "—", str(x.get("t"))[:80] if isinstance(x, dict) else "")
            else: L.append(x)
        mv = [flat[i - 1][1] for i in (out.get("mv") if isinstance(out.get("mv"), list) else []) if isinstance(i, int) and 0 < i <= len(flat) and flat[i - 1][0] == "ilm"]
        pend.append([c, L, mv, {x["r"]: ex[x["r"]] for x in L}, (W[c] or [""])[0]]); js(PF, pend)
        if len(pend) >= 3 and not flush(): break
    if cands: return
    if not flush(): print("تعذرت المراجعة؛ حُفظت المسودات للجولة التالية:", len(pend))
    print("فوائد حديثية جديدة:", tot)


if __name__ == "__main__": main()
