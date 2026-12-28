#!/usr/bin/env python3
"""تنبيهات المصادر الإثرائية (طلب المدير ٢٨ ديسمبر ٢٠٢٦، ق-٥٣): ما ورد في مادة إثرائية مخالفًا لما تتبناه الدعوة السلفية بمصر
(العقيدة والمنهج والفكر أولًا، ثم ما رجّح مشايخها خلافه في الأحكام) يُنبَّه عليه آخر المادة بنص الدعوة وعزوه. ولا يُغيَّر نص المادة.
  ١) Gemini يستخرج من المادة أقوالها في المسائل التي هي مظنة الخلاف، بنصها وكلمات البحث عنها.
  ٢) البحث في كتب الدعوة ومقالاتها وفتاوى صوت السلف وحدها — بلا نموذج.
  ٣) Gemini يوازن بين القول ونصوص الدعوة: مخالف أو موافق أو غير واضح. ولا يُكتب تنبيه إلا بنقل حرفي من نص الدعوة يُتحقق منه آليًّا.
المخرج data/ithra-notes.json: {معرف المادة: [{q نص المادة، t التنبيه، k manhaj|fiqh، r: [{r: "الكتاب:الصفحة"، q نص الدعوة، t العنوان، a الكاتب}]، ed}]}
والسجل data/ithra-notes-state.json. المتغيرات: ITH_MAX (٤٥ مادة)، ITH_MINUTES (٣٠). التعديل من الموقع يضع ed فلا تمسه الآلة. --find "كلمات" لتجربة البحث."""
import importlib.util, json, os, re, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
_s = importlib.util.spec_from_file_location("mine", os.path.join(HERE, "shubuhat-mine.py")); M = importlib.util.module_from_spec(_s); _s.loader.exec_module(M)
D = os.path.join(M.ROOT, "data"); FP = os.path.join(D, "ithra-notes.json"); SP = os.path.join(D, "ithra-notes-state.json"); norm = M.norm
def jl(p, d):
    try: return json.load(open(p, encoding="utf-8"))
    except Exception: return d

ASK = """أنت باحث في مكتبة الدعوة السلفية بمصر. هذه مواد من مواقع أخرى (المصادر الإثرائية). استخرج من كل مادة ما يقرره كاتبها من أقوال هي مظنة أن تخالف ما تتبناه الدعوة السلفية بمصر، لنبحث بعدها عن نصوصها في المسألة.

المظان: مسائل الاعتقاد (الأسماء والصفات، الإيمان والكفر، التكفير والعذر بالجهل، القدر، الصحابة، التوسل والقبور والبدع)، ومسائل المنهج (العمل الجماعي والجماعات، المشاركة السياسية والانتخابات والدساتير، الحاكم والخروج والمظاهرات، الموازنات، التعامل مع المخالف والتبديع والهجر، الديمقراطية، الولاء والبراء، الجهاد)، والقضايا الفكرية، ثم الأحكام الفقهية المشهورة الخلاف التي جزم فيها الكاتب بقول.
قواعد:
١) ما كان محل اتفاق عند أهل السنة لا يُذكر. وأكثر المواد لا شيء فيها: أعد لها قائمة فارغة.
٢) ما نقله الكاتب عن غيره ليرده لا يُنسب إليه.
٣) "q" نص المادة بحروفه (من ٤٠ إلى ٣٠٠ حرف)، و"m" المسألة في جملة محايدة، و"kw" أربع إلى سبع كلمات مفردة دالة على المسألة ترد في كتب العلماء عادة (بلا كلمات عامة).
٤) ثلاثة أقوال على الأكثر في المادة، والأهم أولًا.

المواد:
{x}

أخرج JSON وحده: {{"items": [{{"id": "معرف المادة", "c": [{{"q": "", "m": "", "kw": ["", ""]}}]}}]}}"""

JUDGE = """أنت محرر علمي في مكتبة الدعوة السلفية بمصر. أمامك أقوال وردت في مواد من مواقع أخرى، ومع كل قول نصوص من كتب مشايخ الدعوة ومقالاتهم وفتاواهم في المسألة. انظر: أتقرر نصوص الدعوة خلاف هذا القول في المسألة نفسها؟

- "khilaf": في النصوص تقرير صريح بخلاف القول في المسألة نفسها وبالقيود نفسها.
- "wifaq": توافقه، أو الخلاف لفظي أو في جزء لا أثر له.
- "unsure": النصوص لا تتكلم في المسألة نفسها، أو تحتمل. وهذا هو الأصل عند أي تردد؛ فلا يُنسب إلى الدعوة موقف بلا نص صريح، ولا يُتهم كاتب بما لم يقله.
- "by": انظر في السياق: "katib" إن كان القول من تقرير الكاتب نفسه، و"manqul" إن كان ينقله عن غيره (كفرقة أو شخص ينتقده أو يحكي قوله).
وإن اختلفت نصوص الدعوة في المسألة باختلاف الزمان والحال فالعبرة بآخرها، وما لم يتبين فيه الأخير فهو "unsure".
وعند "khilaf" وحده اكتب "t": تنبيهًا من جملتين إلى أربع يحسن السكوت عليه: ما ورد في المادة بإنصاف، ثم ما تقرره الدعوة السلفية فيه كما في النصوص، ووجهه باختصار إن ذُكر. بلغة علمية هادئة بلا تجريح ولا وصف للكاتب، مع حفظ قدر العلماء. وفي "r" من نص إلى ثلاثة: رقم النص، و"q" موضع الشاهد منه بحروفه (من ٥٠ إلى ٤٠٠ حرف). و"k": "manhaj" للعقيدة والمنهج والفكر، و"fiqh" للأحكام.

{x}

أخرج JSON وحده: {{"items": [{{"n": 1, "v": "khilaf|wifaq|unsure", "by": "katib|manqul", "k": "", "t": "", "r": [{{"n": 1, "q": ""}}]}}]}}"""


# قول مسبوق بـ«يقول في (ص …): «» أو نحوه كلام غير الكاتب (في ٢٨ ديسمبر نُسب كلام الحوثي إلى من يرد عليه)
QUOTED = re.compile(r"(?:يقول|قال|قوله|كقوله|فيقول|زعم|ذكر)[^.«»]{0,60}[:：]?\s*[«\"“]\s*$")


def around(t, q, w=450):
    k = t.find(q[:25]); return t[max(0, k - w):k + len(q) + 200] if k >= 0 else q


def evidence(claims, minutes=12):
    """أقوى ستة مواضع من كلام الدعوة لكل قول: بعدد كلماته المجتمعة في نافذة واحدة من الصفحة."""
    t0 = time.time(); KW = [[k for k in dict.fromkeys(norm(w) for w in c["kw"]) if len(k) > 2] for c in claims]; H = [[] for _ in claims]
    src = [("b", b["id"]) for b in M.cat()["b"].values() if b.get("col") == "dawah" and not b.get("hidden")] + [("a", i) for i, v in sorted(M.articles().items(), key=lambda x: x[1][3]) if v[2] == "dawah"]
    for kind, sid in src:
        if time.time() - t0 > 60 * minutes: print("::warning::لم يكتمل البحث في نصوص الدعوة"); break
        for pi, p in enumerate(M.pages_of(sid) if kind == "b" else M.art_pages(sid)):
            if not isinstance(p, str) or len(p) < 80: continue
            n = norm(p)
            for i, kw in enumerate(KW):
                hit = [k for k in kw if k in n]
                if len(hit) < max(2, len(kw) - 2): continue
                H[i].append((len(hit) * 10 + min(8, sum(min(3, n.count(k)) for k in hit)), kind, sid, pi + 1, hit))
    out = []
    for i, L in enumerate(H):
        got, seen = [], {}
        for sc, kind, sid, p, hit in sorted(L, key=lambda x: (-x[0], x[2])):
            g = re.sub(r"-v\d+$", "", sid)
            if seen.get(g, 0) >= 2: continue
            seen[g] = seen.get(g, 0) + 1; t = M.plain((M.pages_of(sid) if kind == "b" else M.art_pages(sid))[p - 1])
            # النافذة حول أكثف موضع للكلمات
            P = [x for x in re.split(r"(?<=[.؟!\n])\s*", t) if x.strip()]; nP = [norm(x) for x in P]
            best = max(range(len(P)), key=lambda j: sum(any(k in y for y in nP[max(0, j - 2):j + 3]) for k in hit)) if P else 0
            w = " ".join(P[max(0, best - 4):best + 7])[:1800]; tt, au = M.label(kind, sid)
            got.append({"r": "%s:%d" % (sid, p), "t": tt, "a": au, "x": w})
            if len(got) >= 6: break
        out.append(got)
    return out


def main():
    if "--find" in sys.argv:
        t = time.time()
        for e in evidence([{"kw": sys.argv[sys.argv.index("--find") + 1].split()}])[0]: print("-", e["r"], e["t"], "|", e["a"], "|", e["x"][:300].replace("\n", " "))
        print(round(time.time() - t), "ثانية"); return
    sw = jl(os.path.join(D, "switches.json"), {}).get("s") or {}
    if sw.get("all_jobs") is False or sw.get("ithra_notes") is False: print("موقوف من المفاتيح"); return
    os.environ["AIGW_PRIMARY"] = "0"; os.environ["SDSL_EXPERT"] = "manhaji"
    import tashjir as T
    T.DEADLINE[0] = time.time() + 60 * float(os.environ.get("ITH_MINUTES", "30"))
    N, S = jl(FP, {}), jl(SP, {}); I = {x["id"]: x for x in jl(os.path.join(D, "articles", "index.json"), {}).get("items") or [] if x.get("col") == "ithra" and not x.get("hidden")}
    first = {"salaf": 0, "mdarek": 1, "furqan": 2}  # ما يكثر فيه المنهج والفكر أولًا
    todo = sorted((i for i in I if i not in S), key=lambda i: (first.get(I[i].get("src"), 3), i))[:int(os.environ.get("ITH_MAX", "45"))]
    print("مواد إثرائية:", len(I), "• فُحصت:", len(S), "• الجولة:", len(todo), flush=True)
    now = time.strftime("%Y-%m-%d"); C, seen, TX = [], [], {}
    def text(i): return M.plain("\n".join(p for p in M.art_pages(i) if isinstance(p, str)))[:14000]
    bat, cur, size = [], [], 0
    for i in todo:
        TX[i] = text(i)
        if cur and (size + len(TX[i]) > 24000 or len(cur) >= 4): bat.append(cur); cur, size = [], 0
        cur.append(i); size += len(TX[i])
    if cur: bat.append(cur)
    for b in bat:
        r = T.gemini(ASK.format(x="\n\n".join("=== المعرف: %s — العنوان: %s — المصدر: %s\n%s" % (i, I[i]["t"], I[i].get("c") or "", TX[i]) for i in b)))
        if r is None or T.LAST_ENG[0] != "gemini": print("ضاقت الحصة؛ يُستكمل لاحقًا"); break
        for x in (r.get("items") if isinstance(r, dict) else None) or []:
            i = x.get("id") if isinstance(x, dict) else None
            if i not in b: continue
            seen.append(i)
            for c in (x.get("c") or [])[:3]:
                if isinstance(c, dict) and isinstance(c.get("kw"), list) and 40 <= len(str(c.get("q"))) <= 420 and norm(c["q"])[:60] in norm(TX[i]): C.append({"id": i, "q": c["q"].strip(), "m": str(c.get("m") or ""), "kw": [str(k) for k in c["kw"]][:7]})
    print("فُحص:", len(set(seen)), "• أقوال تُوازن:", len(C), flush=True)
    E = evidence(C) if C else []; L = [(c, e) for c, e in zip(C, E) if e]; fail = set(); add = 0
    for k in range(0, len(L), 3):
        G = L[k:k + 3]; x = "\n\n".join("######## القول %d — من مادة «%s»\nالمسألة: %s\nنص المادة: «%s»\nسياقه في المادة: …%s…\n%s" % (n + 1, I[c["id"]]["t"], c["m"], c["q"], around(TX[c["id"]], c["q"]), "\n".join("[نص %d] %s — %s: %s" % (m + 1, y["t"], y["a"], y["x"]) for m, y in enumerate(e))) for n, (c, e) in enumerate(G))
        r = T.gemini(JUDGE.format(x=x))
        if r is None or T.LAST_ENG[0] != "gemini": fail |= {c["id"] for c, _ in L[k:]}; print("ضاقت الحصة في الموازنة"); break
        for y in (r.get("items") if isinstance(r, dict) else None) or []:
            try: c, e = G[int(y["n"]) - 1]
            except Exception: continue
            t = str(y.get("t") or "").strip()
            if y.get("v") == "khilaf" and (y.get("by") != "katib" or QUOTED.search(around(TX[c["id"]], c["q"]).split(c["q"][:25])[0])): print("  أُهمل، منقول عن غير الكاتب:", c["q"][:80]); continue
            if y.get("v") != "khilaf" or not 80 <= len(t) <= 900: continue
            R = []
            for z in (y.get("r") or [])[:3]:
                try: ev = e[int(z["n"]) - 1]
                except Exception: continue
                q = str(z.get("q") or "").strip(" «»\"")
                if len(q) >= 40 and norm(q) in norm(ev["x"]): R.append({"r": ev["r"], "q": q, "t": ev["t"], "a": ev["a"]})
            if not R: print("  أُهمل بلا نقل ثابت:", t[:80]); continue
            N.setdefault(c["id"], []).append({"q": c["q"], "t": t, "k": "fiqh" if y.get("k") == "fiqh" else "manhaj", "r": R, "at": now}); add += 1; print("  +", I[c["id"]]["t"][:60], "|", t[:200], "|", [q["r"] for q in R], flush=True)
    for i in set(seen) - fail: S[i] = now
    for p, o in ((FP, N), (SP, S)): json.dump(o, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("تنبيهات جديدة:", add, "• مجموعها:", sum(map(len, N.values())), "• بقي:", len(I) - len(S))


if __name__ == "__main__": main()
