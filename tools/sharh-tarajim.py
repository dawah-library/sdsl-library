#!/usr/bin/env python3
"""فقه التراجم في «شرح السنة» (طلب المدير ٢٨ ديسمبر ٢٠٢٦، ق-٦٢) — docs/sharh-tarajim.md
لكل باب فيه حديث مشروح: ما أراده المصنف بعنوان الباب، ووجه دلالة كل حديث عليه، ومناسبة الباب لما قبله وترتيب أحاديثه، ولطائف صنيعه؛
ولكل كتاب: مناسبة موضعه من الجامع. كل ذلك من كلام الشراح وحده، ولا يُستنبط للمصنف مراد لم ينصوا عليه.
  ١) بلا نموذج: مواضع الكلام على الترجمة من الشروح، ومواضع تكرار البخاري للحديث وتراجمه في كل موضع (ix.json: m).
  ٢) Gemini ينتقي ويصوغ، ومع كل نقطة نقل حرفي يُتحقق منه آليًّا. ٣) مراجعة مستقلة. وما تعذرت مراجعته يُحفظ للجولة التالية.
المخرج: data/sharh/tarajim/<ملف>.json = {"bukhari:<أول حديث في الباب>" أو "bukhari:k:<أول حديث في الكتاب>": {t, k, h, f: [{k, n, t, r, q}], s, at, rev}}
  k: murad (مراد الترجمة) • rel (دلالة الحديث n عليها) • tartib (الترتيب والمناسبة) • lat (لطائف الصنيع) • hajar (نكات ابن حجر في الفتح)
  python3 tools/sharh-tarajim.py [--cands 294,1] [--index]   والمتغير TRJ_MAX أبواب الجولة (٤)، وTRJ_DAY سقف اليوم (٦).
البخاري وحده الآن: تراجمه من وضعه وعليها مدار الباب. وتراجم صحيح مسلم ليست من وضعه، فلا يُنسب إليه فقهها."""
import glob, importlib.util, json, os, re, sys, time
os.environ.setdefault("TJ_KEY_ROLE", "sharh")
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
_s = importlib.util.spec_from_file_location("sa", os.path.join(HERE, "sharh-ai.py")); SA = importlib.util.module_from_spec(_s); _s.loader.exec_module(SA)
T, jl, js, words = SA.T, SA.jl, SA.js, SA.words
OUT = os.path.join(SA.OUT, "tarajim"); PF = os.path.join(SA.OUT, "_pend-tarajim.json"); REV = 2  # ٢: نكات ابن حجر عنوانًا مستقلًّا (طلب المدير)
norm = lambda t: " ".join(words(t))
# المفردة في التراجم أولًا، ثم الشروح (وما لم يُستورد بعد يُتجاوز)
BOOKS = ["mutawari", "umdatqari", "fathbari", "tawdihmulaqqin", "fathbarirajab", "sharhibnbattal", "alamhadith", "abwabtarajim"]
RX = re.compile(r"الترجمه|للترجمه|ترجم(?:ه|ته|تي|تين)? (?:عليه|له|به|البخاري|المصنف|المولف|الباب)|ترجمه الباب|(?:ال)?تراجم|مناسبه|المناسبه|وجه (?:ادخال|ايراد|دخول)|(?:مراد|غرض|قصد|اراد) (?:البخاري|المصنف|المولف)|(?:البخاري|المصنف|المولف) (?:اراد|قصد)|(?:دخول|ادخال|ايراد) (?:هذا |هذه )?(?:ال)?(?:حديث|باب)|بوب|تبويب|عقب(?:ه)? ب")
KIND = {"murad", "rel", "tartib", "lat", "hajar"}

ASK = """أنت باحث في فقه تراجم صحيح البخاري. هذا {what} بأحاديثه، ومواضع من شروحه المعتمدة.

{head}

الشروح (كل موضع بمرجعه):
{ex}

المطلوب: بيان فقه الترجمة للقارئ المتوسط بلغة عربية فصيحة سهلة موجزة، من كلام الشراح في هذه المواضع وحده. لا تستنبط للبخاري مرادًا لم ينص عليه شارح، ولا تجزم بما ذكره الشارح احتمالًا (قل: يحتمل، أو: رأى ابن المنيّر أن…)، وإن اختلفوا فاذكر القولين بأصحابهما.
كل نقطة مستقلة تامة المعنى، من جملة إلى ثلاث، من واحد من هذه الأنواع "k":
- "murad": ما أراده البخاري بهذه الترجمة، أو المسألة التي يشير إليها، ومن يرد عليه. {km}
- "rel": وجه دلالة حديث بعينه من أحاديث الباب على الترجمة، ولا سيما إن خفي، ورقمه في "n". نقطة واحدة لكل حديث على الأكثر.
- "tartib": مناسبة الباب لما قبله أو بعده، أو سبب ترتيب أحاديثه، أو تقديم الكتاب على الكتاب.
- "lat": لطيفة في صنيع البخاري هنا: صيغة الترجمة (استفهام أو إطلاق أو اقتباس آية)، أو إشارته إلى رواية ليست على شرطه، أو سبب إعادته الحديث في موضع آخر.
- "hajar": نكتة للحافظ ابن حجر نفسه في هذه الترجمة: توجيهه لها، أو ما استظهره من مراد البخاري («والذي يظهر لي»، «كأنه أشار»)، أو جوابه عن اعتراض، أو تعقبه على من قبله. ومرجعها من فتح الباري لابن حجر العسقلاني وحده، ولا تجعل منها ما نقله عن غيره وسكت عنه، ولا تكرر بها ما في الأنواع الأخرى. فإن كان له في الموضع كلام على الترجمة فاحرص على ذكره.
وكتاب «الأبواب والتراجم» لمؤلف معاصر (الكاندهلوي) يُستأنس به في التراجم وحدها، وما أُخذ منه يُنسب إليه باسمه، ويُقدَّم عليه المتقدمون.
لا تذكر: شرح ألفاظ الحديث، ولا فوائده العامة، ولا الكلام على الإسناد الذي لا صلة له بالترجمة. وما لا كلام للشراح فيه فاتركه؛ والقائمة الفارغة جواب صحيح.
وصفات الله تعالى تُثبت على ما يليق به بلا تأويل ولا تشبيه، ولا يُنقل تأويل شارح على أنه مراد البخاري.
لكل نقطة: "r" مرجعها كما أُرسل، و"q" نقل حرفي متصل من ذلك الموضع (٦–٤٠ كلمة) هو الذي بُنيت عليه.
أخرج JSON وحده: {{"f": [{{"k": "murad", "n": "", "t": "", "r": "", "q": ""}}]}}   (ثماني نقاط على الأكثر، والأهم أولًا)"""

CHECK = """راجع بأشد الاحتياط نقاطًا في فقه تراجم صحيح البخاري قبل نشرها. لكل نقطة: عنوان الباب، والنقطة، وموضعها من كلام الشارح.
ارفض النقطة إن وُجد فيها شيء مما يأتي:
١) لا يدل عليها كلام الشارح في موضعها، أو تزيد عليه، أو تجزم بما احتمله، أو تنسب القول إلى غير قائله.
٢) كلام الشارح عن باب آخر أو حديث آخر غير المذكور.
٣) القول حكاه الشارح ثم رده، ولم يُبيَّن ذلك.
٤) ليست في الترجمة ولا في الترتيب، بل فائدة عامة أو شرح لفظ.
٥) نُسبت إلى ابن حجر وهو إنما نقلها عن غيره، أو تعقبها.
٦) غير تامة المعنى أو ركيكة، أو فيها تأويل لصفات الله تعالى.
{items}
أخرج JSON وحده: {{"bad": [{{"i": رقم النقطة المرفوضة, "why": "السبب بإيجاز"}}], "n": عدد النقاط التي راجعتها}}"""


def clean(t): return re.sub(r"\s+", " ", t or "").strip(" .،")


def babs(items):
    """أبواب الكتاب بترتيبها: [{id, t عنوان الباب, k الكتاب, h أرقام أحاديثه}]، وكتبه: [{id, t, h, b عناوين أبوابه}]."""
    B, K = [], []
    for x in items:
        n = str(x[0]); k, t = clean(x[3]), clean(x[4])
        if "." in n: continue
        if not K or K[-1]["t"] != k: K.append({"id": "bukhari:k:" + n, "t": k, "k": k, "h": [], "b": []})
        K[-1]["h"].append(n)
        if not B or (B[-1]["k"], B[-1]["t"]) != (k, t): B.append({"id": "bukhari:" + n, "t": t, "k": k, "h": []}); K[-1]["b"].append(t)
        B[-1]["h"].append(n)
    return B, [k for k in K if k["t"]]


PN = {}
def pages(bid):
    """صفحات الكتاب مجردة: [(مرجع، ألفاظ)] مرة واحدة."""
    if bid not in PN: PN[bid] = [("%s:%d" % (os.path.basename(f)[:-5], i + 1), norm(p) if isinstance(p, str) else "") for f in SA.vols_of(bid) for i, p in enumerate(jl(f, {}).get("pages") or [])]
    return PN[bid]


def places(U, links):
    """مواضع الكلام على كل ترجمة: صفحات فيها عنوان الباب أو شرح حديثه، وفيها ذكر الترجمة أو المناسبة. ولا يُقبل اسم باب شائع بلا حديثه."""
    out = {u["id"]: [] for u in U}; TS, OWN = {}, {}; U = [u for u in U if u["t"]]
    for u in U:
        w = words(re.sub(r"^(?:كتاب|باب)[\s:]*", "", u["t"])); TS[u["id"]] = SA.shingles(w[:14], 3) if len(w) > 3 else {"باب " + " ".join(w)}; OWN[u["id"]] = "باب " + " ".join(w[:4])
    AB = babs(SA.load_book("bukhari")["items"])[0]; FB = {u["id"]: hajar(u, AB) for u in U}
    for bi, bid in enumerate(BOOKS):
        P = pages(bid); at = {r: i for i, (r, _) in enumerate(P)}
        for u in U:
            near = {}  # صفحات شرح أحاديث الباب وما جاورها
            for n in u["h"][:6]:
                for v, p in (links.get(n) or {}).get("sh") or []:
                    i = at.get("%s:%d" % (v, p))
                    if i is not None:
                        for d in (-2, -1, 0, 1): near[i + d] = max(near.get(i + d, 0), 2 if d in (-1, 0) else 1)
            cand = []
            G = TS[u["id"]]  # الشرط عنوان الباب نفسه: فالحديث يتكرر في أبواب، ورابط شرحه قد يكون إلى باب آخر
            for i, (_, t) in enumerate(P):
                hit = sum(g in t for g in G) / max(1, len(G)); head = " ".join(("قوله " + OWN[u["id"]]).split()[:5]) in t; own = head or OWN[u["id"]] in t  # «قوله باب كذا»: رأس الباب في الشرح
                if not own and hit < (.3 if i in near else .7): continue
                m = len(RX.findall(t))
                if m or bid == "mutawari" or head or own and i in near: cand.append((hit * 6 + own * 4 + head * 2 + min(m, 5) + near.get(i, 0) * 2, i))
            for sc, i in sorted(cand, reverse=True)[:2]: out[u["id"]].append((sc - bi * .3, P[i][0]))
    return {k: FB.get(k, []) + [r for r in (r for _, r in sorted(v, reverse=True)) if r not in FB.get(k, [])][:8] for k, v in out.items()}


def hajar(u, B):
    """موضع الباب من فتح الباري: برأسه «قوله باب كذا»، وإلا فبين رأسي ما قبله وما بعده؛ فابن حجر يختصر العنوان («قوله باب هو منون») ويمشي على ترتيب الأبواب."""
    P = pages("fathbari"); i = next((j for j, b in enumerate(B) if b["id"] == u["id"]), None)
    if i is None: return []
    def at(b, n=4):
        w = words(re.sub(r"^باب[\s:]*", "", b["t"]))[:n]
        if len(w) < 2: return []
        h = "قوله باب " + " ".join(w); return [j for j, (_, t) in enumerate(P) if h in t]
    own = at(B[i]) or at(B[i], 3)
    if len(own) == 1: return [P[own[0]][0]]
    one = lambda js_: next((x[0] for x in (at(B[j]) for j in js_ if 0 <= j < len(B)) if len(x) == 1), None)
    a, z = one(range(i - 1, i - 7, -1)), one(range(i + 1, i + 7))
    if a is None or z is None or not 0 <= z - a <= 12: return []
    w = words(re.sub(r"^باب[\s:]*", "", B[i]["t"])); L = [j for j in range(a, z + 1) if j in own] or sorted((j for j in range(a, z + 1) if "قوله باب" in P[j][1]), key=lambda j: -sum(" %s " % g in P[j][1] for g in set(w[:8])))
    return [P[j][0] for j in L[:2]]


def kitab_places(k, bab_refs):
    """مناسبة الكتاب: صفحات أوله في الشروح، وفصل «مناسبة ترتيب الأبواب» للبلقيني في مقدمة ابن حجر حيث ذُكر الكتاب."""
    nm = norm(re.sub(r"^كتاب\s*:?", "", k["t"])); L = []
    P = pages("fathbari"); s = next((i for i, (_, t) in enumerate(P) if "ذكر مناسبه الترتيب المذكور" in t), None)
    if s is not None: L = [P[i][0] for i in range(s, min(s + 6, len(P))) if re.search(r"(?<![ء-ي])%s(?![ء-ي])" % re.escape(nm), P[i][1])][:3]
    return L + [r for r in bab_refs if r not in L][:4]


def text(r, title):
    """نص الموضع حول الكلام على الترجمة، مع أول الصفحة التالية فلا يُبتر الكلام."""
    v, _, p = r.rpartition(":"); t = SA.book_page(v, int(p)) or ""; n = SA.book_page(v, int(p) + 1) or ""
    return (t[-5200:] if len(t) > 5200 else t) + ("\n" + n[:900] if isinstance(n, str) else "")


def valid(x, ex, hs):
    if not isinstance(x, dict) or x.get("k") not in KIND: return "نوع غير معروف"
    x["r"] = str(x.get("r") or "").strip("[] "); x["n"] = str(x.get("n") or "").strip()
    t, q = clean(x.get("t")), norm(str(x.get("q") or ""))
    if x["r"] not in ex: return "مرجع غير مرسل"
    if not 40 <= len(t) <= 620: return "طول غير مناسب"
    if x["k"] == "hajar" and not x["r"].startswith("fathbari-"): return "ليست من فتح الباري لابن حجر"
    if len(q.split()) < 5 or q not in norm(ex[x["r"]]): return "النقل غير موجود بحروفه"
    if x["k"] == "rel" and x["n"] not in hs: return "حديث ليس من الباب"
    if re.match(r"(?:وجه|مناسبة|حكمة|لطيفة|نكتة|سبب|بيان)\s", t) and not re.search(r"\bأن\b|لأن|؛|:|\bهو\b|\bهي\b", t): return "عنوان بلا بيان"
    if re.search(r"\[\[|النصوص المرسلة|المواضع المرسلة|الشارح", t): return "صياغة غير صالحة"
    return ""


def at(r, q):
    """رقم الصفحة التي فيها النقل نفسه؛ فالموضع المرسل قد يمتد إلى الصفحات التالية."""
    b, _, n = r.rpartition(":"); q = norm(str(q)); w = " ".join(q.split()[:6])
    for z in (q, w):
        for d in range(4):
            if z and z in norm(SA.book_page(b, int(n) + d) or ""): return "%s:%d" % (b, int(n) + d)
    return r


def index(items):
    """ix.json — n: {رقم الحديث: [[معرف الباب أو الكتاب، الملف]…]} لما فيه نقاط؛ m: {معرف الشرح: [[الرقم، الكتاب، الباب]…]} لما أعاده البخاري في أبواب شتى."""
    N, M = {}, {}
    for f in sorted(glob.glob(os.path.join(OUT, "bukhari-*.json"))):
        for i, o in jl(f, {}).items():
            if o.get("f"):
                for n in (o["h"][:1] if ":k:" in i else o["h"]): N.setdefault(n, []).append([i, os.path.basename(f)[:-5]])
    X = {str(x[0]): x for x in items}
    for f in glob.glob(os.path.join(SA.OUT, "c", "*.json")):
        for cid, r in jl(f, {}).items():
            L, seen = [], set()
            for b, n in r.get("mem") or []:
                x = X.get(str(n)) if b == "bukhari" else None
                if not x or "." in str(n) or not clean(x[4]) or (x[3], x[4]) in seen: continue
                seen.add((x[3], x[4])); L.append([str(n), clean(x[3]), clean(x[4])])
            if len(L) > 1 and not r.get("hold"): M[cid] = sorted(L, key=lambda y: int(y[0]))
    js(os.path.join(OUT, "ix.json"), {"n": N, "m": M}); return N, M


def main():
    BK = SA.load_book("bukhari"); B, K = babs(BK["items"]); X = {str(x[0]): x for x in BK["items"]}
    if "--index" in sys.argv: N, M = index(BK["items"]); print("أبواب لها فقه ترجمة:", len({i[0] for v in N.values() for i in v}), "• أحاديث أعادها البخاري:", len(M)); return
    C = {n for n, v in jl(os.path.join(SA.OUT, "map", "bukhari.json"), {}).items()}
    held = {cid for f in glob.glob(os.path.join(SA.OUT, "c", "*.json")) for cid, r in jl(f, {}).items() if r.get("hold")}
    mp = jl(os.path.join(SA.OUT, "map", "bukhari.json"), {}); C = {n for n in C if mp[n][0] not in held}
    DN = {}
    for f in glob.glob(os.path.join(OUT, "bukhari-*.json")): DN.update(jl(f, {}))
    if "--cands" in sys.argv:
        i = sys.argv.index("--cands"); want = sys.argv[i + 1].split(","); U = [u for u in B if set(u["h"]) & set(want)]; t0 = time.time(); R = places(U, BK["links"]); cat = jl(os.path.join(SA.D, "catalog.json"), {})
        for u in U:
            print("==", u["id"], u["k"], "|", u["t"], "|", u["h"][:9])
            for r in R[u["id"]]:
                t = norm(text(r, u["t"])); m = RX.search(t); print("  ", r, SA.title_of(cat, r.rpartition(":")[0])[:30], "|", t[max(0, m.start() - 100):m.end() + 160] if m else "—")
        for k in K:
            if set(k["h"][:1]) & set(want): print("== كتاب", k["t"], kitab_places(k, places([dict(k, h=k["h"][:3])], BK["links"])[k["id"]] or R.get("bukhari:" + k["h"][0], [])))
        print(round(time.time() - t0), "ث"); return
    sw = (jl(os.path.join(SA.D, "switches.json"), {}) or {}).get("s") or {}
    if sw.get("all_jobs") is False or sw.get("sharh_ai") is False or not T.KEYS: print("موقوف أو بلا مفاتيح"); return
    T.DEADLINE[0] = time.time() + 60 * float(os.environ.get("TRJ_MINUTES", "18"))
    today = sum(o.get("at") == time.strftime("%Y-%m-%d") for o in DN.values()); mx = min(int(os.environ.get("TRJ_MAX", "4")), max(0, int(os.environ.get("TRJ_DAY", "6")) - today))
    pend = jl(PF, []); wait = {p[0]["id"] for p in pend}
    bk = [b for b in BOOKS if SA.vols_of(b)]  # إذا زاد في المكتبة شرح يُعنى بالتراجم أُعيد به ما كُتب قبله
    todo = [u for u in [y for k in K for y in ([k] if k["h"][0] in C else [])] + B if set(u["h"]) & C and u["t"] and u["id"] not in wait and not (DN.get(u["id"]) or {}).get("ed") and ((DN.get(u["id"]) or {}).get("rev") != REV or set((DN[u["id"]].get("bk") or bk)) != set(bk))]
    todo.sort(key=lambda u: (int(u["h"][0]), ":k:" not in u["id"])); print("تراجم تنتظر:", len(todo), "• مسودات:", len(pend), "• الجولة:", mx, flush=True)
    cat = jl(os.path.join(SA.D, "catalog.json"), {"books": []}); tot = 0

    def flush():
        nonlocal pend, tot
        js(PF, pend) if pend or os.path.exists(PF) else None
        if not pend: return True
        flat = [(u, x, ex) for u, L, ex in pend for x in L]; bad = {}
        if flat:
            out = T.gemini(CHECK.format(items="\n\n".join("【%d】 %s: «%s»%s\nالنقطة: %s\nموضعها (%s): …%s…" % (i + 1, "الكتاب" if ":k:" in u["id"] else "الباب", u["t"], "\nالحديث %s: «%s»" % (x["n"], SA.whole(BK, x["n"])[:350]) if x["n"] in X else "", x["t"], SA.title_of(cat, x["r"].rpartition(":")[0]), ex[x["r"]][:3800]) for i, (u, x, ex) in enumerate(flat))))
            if not isinstance(out, dict) or not isinstance(out.get("bad"), list) or out.get("n") != len(flat): return False
            bad = {b.get("i"): str(b.get("why") or "") for b in out["bad"] if isinstance(b, dict)}
        n = 0
        for u, L, ex in pend:
            keep = []
            for x in L:
                n += 1
                if n in bad: print("  رُدت:", u["id"], x["t"][:80], "—", bad[n][:90]); continue
                keep.append({"k": x["k"], "n": x["n"] if x["k"] == "rel" else "", "t": clean(x["t"]) + ".", "r": at(x["r"], x["q"]), "q": str(x["q"]).strip(" «»\"")})
            fp = os.path.join(OUT, "bukhari-%d.json" % (int(u["h"][0]) // 100)); o = jl(fp, {})
            if len(keep) < len((o.get(u["id"]) or {}).get("f") or []) / 2: keep = o[u["id"]]["f"]  # جولة ضعيفة لا تمحو ما قبلها
            o[u["id"]] = {"t": u["t"], "k": u["k"], "h": u["h"], "f": keep, "s": sorted(ex), "bk": bk, "at": time.strftime("%Y-%m-%d"), "rev": REV}; js(fp, o); tot += 1
            print("-", u["id"], u["t"][:60], "•", len(keep), "نقاط", flush=True)
        pend = []; js(PF, pend); return True

    if pend and not flush(): print("تعذرت مراجعة المسودات السابقة"); todo = []
    todo = todo[:mx]; R = places([dict(u, h=u["h"][:3]) if ":k:" in u["id"] else u for u in todo], BK["links"]) if todo else {}
    for u in todo:
        if time.time() > T.DEADLINE[0] or len(T.EXH) >= max(1, len(T.KEYS) // 2): print("ضاقت الحصة أو الوقت"); break
        kt = ":k:" in u["id"]; rs = kitab_places(u, R[u["id"]]) if kt else R[u["id"]]; ex = {r: text(r, u["t"]) for r in rs}
        if not ex: pend.append((u, [], {})); continue
        if kt:
            i = next(j for j, k in enumerate(K) if k["id"] == u["id"]); head = "الكتاب: %s\nالكتاب الذي قبله: %s\nالكتاب الذي بعده: %s\nأبوابه بترتيبها:\n%s" % (u["t"], K[i - 1]["t"] if i else "بدء الوحي", K[i + 1]["t"] if i + 1 < len(K) else "—", "\n".join("- " + b for b in u["b"][:45]))
        else:
            i = next(j for j, b in enumerate(B) if b["id"] == u["id"]); head = "%s\nالباب: %s\nالباب الذي قبله: %s\nالباب الذي بعده: %s\nأحاديث الباب بترتيبها:\n%s" % (u["k"], u["t"], B[i - 1]["t"] if i else "—", B[i + 1]["t"] if i + 1 < len(B) else "—", "\n".join("- (%s) «%s»" % (n, SA.whole(BK, n)[:700]) for n in u["h"][:12]))
        out = T.gemini(ASK.format(what="كتاب من كتبه" if kt else "باب من أبوابه", head=head, km="(وهنا: مقصود الكتاب، ومناسبة موضعه في \"tartib\".)" if kt else "", ex="\n\n".join("[[%s]] (%s)\n%s" % (r, SA.title_of(cat, r.rpartition(":")[0]), t) for r, t in ex.items())))
        if out is None: print("تعذر المحرك (حصة)"); break
        if not isinstance(out, dict) or not isinstance(out.get("f"), list): continue
        L, sn = [], []
        for x in out["f"][:8]:
            why = valid(x, ex, u["h"])
            if why: print("  رُدت آليًّا:", u["id"], why, "—", str((x or {}).get("t"))[:80] if isinstance(x, dict) else "")
            elif not SA.dup(x["t"], sn): sn.append(SA.sig(x["t"])); L.append(x)
        pend.append((u, L, ex)); js(PF, pend)
        if len(pend) >= 3 and not flush(): break
    if not flush(): print("تعذرت المراجعة؛ حُفظت المسودات للجولة التالية:", len(pend))
    index(BK["items"]); print("أبواب وكتب كُتب فقه تراجمها:", tot)


if __name__ == "__main__": main()
