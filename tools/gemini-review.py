#!/usr/bin/env python3
"""مدقق Gemini لما كتبته المحركات المجانية (طلب المدير ١٣ ديسمبر ٢٠٢٦، ق-٢٤): «تصحيح ما قام بوضعه المفاتيح الأضعف من غير
جيميني من شروح أو ردود على الشبهات».
المحرك المجاني (aigw: Cloudflare وGroq) يكتب مسودات الموسوعات و«البداية» والشبهات أولًا توفيرًا لحصة Gemini، ويراجعها «الناقد»
من محرك مجاني آخر؛ وهذه الطبقة الأخيرة: يعرض Gemini (النموذج الأساسي، بتعليمات خبير القسم من data/experts.json) المادة مع نصوص
مصادرها المعزوة (صفحات الكتب في المكتبة) فيدققها: نسبة الأقوال لأصحابها، والآيات والأحاديث وعزوها، ومطابقة الكلام لمصدره، والأخطاء
العقدية والمنهجية، واللغة. ويخرج تصحيحات محددة (النص الخطأ بحروفه ← الصواب، وسببه).
التطبيق محافظ ولا يُنشر شيء بلا الإدارة:
- الموسوعات: المنشور يبقى كما هو، والمصحَّح يُكتب تحديثًا مقترحًا بجواره (<id>.new.json بسجل chg.fix) فتعتمده الإدارة أو ترفضه
  من #/mawsua كسائر التحديثات المحافظة؛ وإن كان للمادة تحديث مقترح قائم صُحح هو نفسه.
- «البداية» ومسودات الشبهات: مسودات أصلًا، فتُصحح في مكانها وتبقى مسودة، وتُضاف ملاحظات المدقق إلى تنبيهاتها.
- التصحيح لا يُطبق إلا إذا وُجد النص الخطأ بحروفه مرة واحدة في المادة؛ وما لم يُطبق يُعرض ملاحظةً للمراجعة.
والمادة المدققة تُختم gx {at, v: ok|fix|reject, n} فلا تُعاد إلا إذا تغيرت.
  python3 tools/gemini-review.py --plan      يطبع ما يحتاج التدقيق (بلا طلبات)
  python3 tools/gemini-review.py [--max N]   يدقق (GEMINI_REVIEW_MAX، الافتراضي ٢٠ مادة) ويكتب .gemini-review.txt للإشعار
المرشحات: ما خُتم eng بالمحرك المجاني (aigw:…) أو «texts» (مسودة شبهة مجمعة من النصوص بلا نموذج)، وما بُني بعد تحويل الموسوعات
إلى المحرك المجاني (١٢ ديسمبر) ولا ختم له. والأولوية: المنشور الظاهر للزوار، ثم التحديثات المقترحة، ثم المسودات."""
import datetime, glob, hashlib, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
ROOT = os.path.dirname(HERE); D = os.path.join(ROOT, "data")
FREE_SINCE = "2026-12-12"  # بدء الجولات المجدولة للموسوعات و«البداية» بالمحرك المجاني أولًا (ق-١٩)
DI = re.compile(r"[\u064B-\u0652\u0670\u0640]")
jl = lambda p, d=None: json.load(open(p, encoding="utf-8")) if os.path.exists(p) else d
TODAY = datetime.date.today().isoformat()


def jw(p, o, indent=1):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    json.dump(o, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=indent)


def free(eng, built):
    """كتبه محرك مجاني (أو جُمع بلا نموذج)، أو بُني في عهد المحرك المجاني ولا ختم له."""
    if eng: return str(eng).startswith("aigw") or eng == "texts"
    return (built or "") >= FREE_SINCE


def sig(o):
    """بصمة المحتوى (بلا الحقول الإدارية): التدقيق لا يُعاد إلا إذا تغيرت المادة."""
    x = {k: v for k, v in o.items() if k not in ("gx", "ok", "okAt", "hist", "chg", "warn", "st", "at")}
    return hashlib.md5(json.dumps(x, ensure_ascii=False, sort_keys=True).encode()).hexdigest()[:12]


def reviewed(o):
    g = o.get("gx") or {}
    return g.get("sig") == sig(o)


# ---------- المرشحات ----------
def targets():
    out = []
    for f in sorted(glob.glob(os.path.join(D, "mawsua", "*", "e", "*.json"))):
        if f.endswith(".prev.json"): continue
        k = f.split(os.sep)[-3]; o = jl(f, {}) or {}
        if not isinstance(o, dict) or not o.get("s"): continue
        isnew = f.endswith(".new.json")
        if not isnew and os.path.exists(f[:-5] + ".new.json"): continue  # للمادة تحديث مقترح: يُدقق هو
        if not free(o.get("eng"), o.get("built")) or reviewed(o): continue
        out.append({"kind": "mawsua", "k": k, "f": f, "id": o.get("id"), "t": o.get("t"), "pri": 1 if isnew else (0 if o.get("ok") else 2),
                    "x": "faqih" if o.get("meth") == "fiqh3" else ("aqadi" if o.get("meth") == "disc3" else "bahith")})
    for f in sorted(glob.glob(os.path.join(D, "bidaya", "l", "*.json"))):
        o = jl(f, {}) or {}
        if o.get("st") != "draft" or not free(o.get("eng"), o.get("at")) or reviewed(o): continue
        out.append({"kind": "bidaya", "f": f, "id": o.get("id"), "t": o.get("t"), "pri": 2, "x": "murabbi"})
    dp = os.path.join(D, "shubuhat", "drafts.json"); dd = jl(dp, {}) or {}
    for i, it in enumerate(dd.get("items") or []):
        if it.get("st") != "draft" or not free(it.get("eng"), it.get("at")) or reviewed(it): continue
        out.append({"kind": "shubuhat", "f": dp, "i": i, "id": it.get("did"), "t": ((it.get("item") or {}).get("q") or "")[:80], "pri": 2, "x": "radd"})
    return sorted(out, key=lambda r: (r["pri"], r["kind"] != "mawsua"))


# ---------- نصوص المصادر ----------
_PG = {}


def page_text(b, p):
    if b not in _PG:
        P = None
        for cand in (os.path.join(D, "books", b + ".json"), os.path.join(ROOT, "vols", b + ".json")):
            if os.path.exists(cand): P = (jl(cand, {}) or {}).get("pages"); break
        _PG[b] = P
    P = _PG[b]
    try: p = int(p)
    except Exception: return ""
    if not P or not (1 <= p <= len(P)): return ""
    return P[p - 1]  # رقم الصفحة في العزو = ترتيبها في نص الكتاب (مقيس: ٩٠ من ٩٣ اقتباسًا)


def sources_block(src, lim=6, per=1600):
    L = []
    for tag, s in list((src or {}).items()):
        if len(L) >= lim: break
        t = page_text(s.get("b", ""), s.get("p"))
        if t: L.append("[%s] «%s» — %s، ص %s:\n%s" % (tag, s.get("t", ""), s.get("a", ""), s.get("p"), t[:per]))
    return "\n\n".join(L)


PROMPT = """أنت المدقق العلمي الأخير في مكتبة الدعوة السلفية. المادة الآتية ({what}) كتبها محرك ذكاء اصطناعي أضعف منك، وستُعرض على الإدارة
لتعتمدها ثم تُنشر للزوار. دققها تدقيقًا علميًّا صارمًا:
١) نسبة الأقوال والمذاهب والترجيحات إلى أصحابها، ومطابقة كل كلام معزوٍّ (برموز مثل م1 ود2) لنص مصدره المرفق إن وُجد.
٢) الآيات بحروفها وأرقامها وسورها، والأحاديث بألفاظها وعزوها ودرجتها؛ ولا تقبل حديثًا بلا عزو ولا تصحيحًا بلا مستند.
٣) الأخطاء العقدية والمنهجية المخالفة لمنهج أهل السنة والجماعة، والتعميم والمبالغة، وما لا يصح نسبته إلى مشايخ الدعوة.
٤) الأخطاء اللغوية والنحوية الظاهرة، والكلام الركيك أو المكرر أو المبتور.
لا تعيد كتابة المادة، ولا تصحح ما هو صواب، ولا تضف معلومة بلا مصدر. اذكر كل خطأ بنصه الخطأ منقولًا بحروفه كما في المادة
(عبارة قصيرة تكفي لتعيينها، لا تتجاوز سطرين)، والصواب الذي يحل محله، وسببه.
أخرج JSON وحده:
{{"v":"ok|fix|reject","why":"خلاصة الحكم في سطر","fix":[{{"old":"النص الخطأ بحروفه","new":"الصواب","why":"السبب"}}],"note":["ملاحظات لا تُصحح بتبديل نص (مثل مصدر لا يدل على المعزو إليه)"]}}
reject: إذا كانت المادة في جملتها لا تصلح للنشر (خطأ عقدي جوهري، أو مادة بلا مستند، أو مخالفة لموضوعها).

نصوص المصادر المعزو إليها (صفحاتها من المكتبة):
<<<
{src}
>>>

المادة:
<<<
{body}
>>>"""


def strip_meta(o):
    return {k: v for k, v in o.items() if k not in ("gx", "hist", "chg", "src", "ok", "okAt", "auto", "v", "v2", "built", "see", "warn", "st", "at", "eng", "sig", "pack", "books")}


def ask(T, expert, what, body, src_txt):
    os.environ["SDSL_EXPERT"] = expert; T._SYSI[0] = None  # تعليمات خبير القسم (data/experts.json)
    r = T.gemini(PROMPT.format(what=what, src=src_txt or "— (لا نصوص مرفقة: دقق بعلمك ولا تصحح المعزو إلا بيقين)", body=json.dumps(body, ensure_ascii=False, indent=0)[:40000]))
    if T.LAST_ENG[0] != "gemini": return None  # لا يُقبل تدقيق إلا من Gemini نفسه
    if isinstance(r, list): r = next((x for x in r if isinstance(x, dict)), None)
    return r if isinstance(r, dict) and r.get("v") in ("ok", "fix", "reject") else None


def apply_fixes(o, fixes):
    """يطبق كل تصحيح يوجد نصه الخطأ بحروفه مرة واحدة في نصوص المادة (لا في الحقول الإدارية)؛ ويعيد (المطبق، غير المطبق)."""
    done, left = [], []
    skip = {"gx", "hist", "chg", "src", "id", "eng", "st", "at", "built", "ok", "okAt", "sig", "pack"}
    for fx in fixes or []:
        old, new = str(fx.get("old") or "").strip(), str(fx.get("new") or "").strip()
        if not old or old == new: continue
        hits = []
        def walk(x, path):
            if isinstance(x, dict):
                for kk, vv in x.items():
                    if not path and kk in skip: continue
                    walk(vv, path + [kk])
            elif isinstance(x, list):
                for j, vv in enumerate(x): walk(vv, path + [j])
            elif isinstance(x, str) and old in x:
                hits.append((path, x.count(old)))
        walk(o, [])
        if len(hits) == 1 and hits[0][1] == 1:
            path = hits[0][0]; ref = o
            for key in path[:-1]: ref = ref[key]
            ref[path[-1]] = ref[path[-1]].replace(old, new)
            done.append("«%s» ← «%s»%s" % (old[:120], new[:120], (" (%s)" % str(fx.get("why") or "")[:160]) if fx.get("why") else ""))
        else:
            left.append("«%s» ← «%s» (%s)%s" % (old[:120], new[:120], str(fx.get("why") or "")[:160], " — لم يُعثر على النص بحروفه" if not hits else " — النص متكرر فلم يُبدل آليًّا"))
    return done, left


def stamp(o, r, n):
    o["gx"] = {"at": TODAY, "v": r["v"], "n": n, "why": str(r.get("why") or "")[:300]}
    o["gx"]["sig"] = sig(o)


def review_one(T, t):
    if t["kind"] == "mawsua":
        o = jl(t["f"], {}); body = strip_meta(o)
        r = ask(T, t["x"], "مادة موسوعية: «%s»" % o.get("t", ""), body, sources_block(o.get("src")))
        if r is None: return None
        notes = [str(x)[:300] for x in r.get("note") or [] if x]
        if r["v"] == "ok" and not r.get("fix") and not notes:
            stamp(o, r, 0); jw(t["f"], o); return "✓ %s «%s»: سليمة" % (t["k"], o.get("t", ""))
        new = json.loads(json.dumps(o)); done, left = apply_fixes(new, r.get("fix"))
        isnew = t["f"].endswith(".new.json")
        c = new.get("chg") if isnew and isinstance(new.get("chg"), dict) else {"at": TODAY, "why": "تدقيق Gemini لما كتبه المحرك المجاني"}
        if not isnew: c = {"at": TODAY, "why": "تدقيق Gemini لما كتبه المحرك المجاني" + ("؛ يوصي بعدم النشر: " + str(r.get("why") or "") if r["v"] == "reject" else "")}
        elif r["v"] == "reject": c["why"] = (c.get("why") or "") + "؛ Gemini يوصي بعدم النشر: " + str(r.get("why") or "")
        c["fix"] = done; c["gnote"] = left + notes
        new["chg"] = c; new["ok"] = 0; stamp(new, r, len(done))
        if isnew: jw(t["f"], new)
        else:
            jw(t["f"][:-5] + ".new.json", new); stamp(o, r, len(done)); jw(t["f"], o)  # المنشور يبقى، ويُختم فلا يُعاد
            tp = os.path.join(D, "mawsua", t["k"], "_tree.json"); tr = jl(tp, {}) or {}
            for b in tr.get("b") or []:
                for f in b.get("f") or []:
                    for m in f.get("m") or []:
                        if m.get("id") == t["id"]: m["rev"] = 1
            jw(tp, tr)
        return "%s %s «%s»: %d تصحيحًا، %d للمراجعة" % ("⛔" if r["v"] == "reject" else "✎", t["k"], o.get("t", ""), len(done), len(left) + len(notes))
    if t["kind"] == "bidaya":
        o = jl(t["f"], {}); body = strip_meta(o)
        src = "\n\n".join("[%s] %s" % (x.get("ref", ""), (x.get("text") or "")[:1500]) for x in ((jl(os.path.join(D, "bidaya", "src", (o.get("id") or "") + ".json"), {}) or {}).get("pack") or [])[:6])
        r = ask(T, t["x"], "درس من منهج «البداية» للناشئة: «%s»" % o.get("t", ""), body, src)
        if r is None: return None
        done, left = apply_fixes(o, r.get("fix"))
        o["warn"] = list(o.get("warn") or []) + ["مدقق Gemini: " + x for x in left + [str(n)[:300] for n in r.get("note") or []]] + (["مدقق Gemini يوصي بعدم النشر: " + str(r.get("why") or "")] if r["v"] == "reject" else [])
        stamp(o, r, len(done)); jw(t["f"], o)
        return "%s البداية «%s»: %d تصحيحًا، %d للمراجعة" % ("⛔" if r["v"] == "reject" else "✓" if r["v"] == "ok" and not (done or left or r.get("note")) else "✎", o.get("t", ""), len(done), len(left) + len(r.get("note") or []))
    if t["kind"] == "shubuhat":
        dd = jl(t["f"], {}); it = dd["items"][t["i"]]; body = it.get("item") or {}
        s = it.get("src") or {}; src = page_text(s.get("id", ""), s.get("p"))
        r = ask(T, t["x"], "رد على شبهة", body, ("«%s» — %s، ص %s:\n%s" % (s.get("t", ""), s.get("a", ""), s.get("p"), src[:3000])) if src else "")
        if r is None: return None
        done, left = apply_fixes(it["item"], r.get("fix"))
        it["warn"] = list(it.get("warn") or []) + ["مدقق Gemini: " + x for x in left + [str(n)[:300] for n in r.get("note") or []]] + (["مدقق Gemini يوصي بعدم النشر: " + str(r.get("why") or "")] if r["v"] == "reject" else [])
        stamp(it, r, len(done)); jw(t["f"], dd)
        return "%s شبهة «%s»: %d تصحيحًا، %d للمراجعة" % ("⛔" if r["v"] == "reject" else "✓" if r["v"] == "ok" and not (done or left or r.get("note")) else "✎", t["t"][:60], len(done), len(left) + len(r.get("note") or []))


def main():
    a = sys.argv[1:]
    T_ = targets()
    if "--plan" in a:
        for t in T_: print(t["kind"], t.get("k", ""), t["id"], t["t"])
        print(len(T_), "مادة"); return
    mx = int(a[a.index("--max") + 1]) if "--max" in a else int(os.environ.get("GEMINI_REVIEW_MAX", "20"))
    os.environ.pop("AIGW_PRIMARY", None); os.environ.pop("AIGW_FALLBACK", None)  # التدقيق بـ Gemini وحده
    import tashjir as T
    rep, n = [], 0
    for t in T_[:mx]:
        try: line = review_one(T, t)
        except Exception as e: line = "تعذر %s %s: %s" % (t["kind"], t["id"], str(e)[:120])
        if line is None: rep.append("- توقف: حصة Gemini (يُستكمل في الجولة التالية)"); break
        rep.append("- " + line); n += 1; print(line, flush=True)
    msg = "🔎 <b>مدقق Gemini لما كتبه المحرك المجاني</b>: %d من %d مادة\n%s" % (n, len(T_), "\n".join(rep[:40]))
    open(os.path.join(ROOT, ".gemini-review.txt"), "w", encoding="utf-8").write(msg)
    print(msg)


if __name__ == "__main__":
    main()
