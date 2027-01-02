#!/usr/bin/env python3
"""الإثراء الدوري لسائر الأقسام (طلب المدير ٣٠ ديسمبر ٢٠٢٦، ق-٧١) — بلا نموذج ولا حصة. docs/ithra-daim.md
كل كتاب أو فتوى أو مقال أو بيان يُضاف لمشايخ الدعوة المعتمدين يُطابَق بمواد الأقسام، فيظهر أسفل المادة «جديد المكتبة في هذا الموضوع».
الموسوعات لها الآلية نفسها في tools/mawsua.py link. وهذه الأداة تعيد البناء كل مرة من تاريخ الإضافة وحده (بلا حالة محفوظة)،
فما حُجب أو حُذف يخرج من نفسه، وما اكتمل تدقيقه يدخل من نفسه.
الصلة تثبت من العنوان وحده: عنوان الفتوى أو المقال أو الكتاب أو فصل الكتاب، لا من ورود لفظ في أثناء الكلام.
الناتج data/jadid/<قسم>.json = {"at", "m": {معرّف المادة: [{b, t, a, p, s, h?, at}]}}، يعرضه JADID في refs.js.
لإضافة قسم: دالة في SECS تعيد [(المعرّف، نص الموضوع، [عبارات])].
  python3 tools/jadid-link.py [--dry]"""
import collections, datetime, json, math, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(ROOT, "tools"))
D = os.path.join(ROOT, "data"); OUT = os.path.join(D, "jadid"); SINCE, DAYS, PER = "2026-12-01", 150, 8
def jl(p, d=None):
    try: return json.load(open(os.path.join(D, p), encoding="utf-8"))
    except Exception: return d


def nz(s):
    s = re.sub(r"[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]", "", s or ""); s = re.sub("[أإآٱ]", "ا", s).replace("ى", "ي").replace("ة", "ه")
    return re.sub(r"\s+", " ", re.sub(r"[^ء-ي ]", " ", s)).strip()
def stem(w):
    if len(w) > 4: w = re.sub(r"^[وف]?(?:بال|كال|لل|ال)", "", w)
    return re.sub(r"(?:ها|هم|ات|ين|ون|يه|ه)$", "", w) if len(w) > 4 else w
# كلمات لا تدل على موضوع، وأسماء ترد في أكثر العناوين
STOP = {stem(nz(w)) for w in """في من عن على إلى الى أن إن وأن وإن أو ولا لا لم لن ما بها فيها به هل كيف ماذا لماذا هذا هذه تلك الذي التي كل بعض غير بين عند مع ثم قد كان كانت لأن مثل دون حول حكم دعوى شبهة
الشبهة نسبة اتهام قول القول الرد رد موقف مسألة باب فصل شرح كتاب مقدمة الشيخ الدكتور ياسر برهامي الدعوة السلفية السلف سلف السلفي السلفيين الإسلام الإسلامي الإسلامية المسلم المسلمين الله النبي رسول محمد صلى
عليه وسلم الناس العلماء العلم أهل ابن عبد أبو يرد أي أنه أنها ليس كما بعد قبل أحكام بيان معنى أثر فضل من فضائل وقفات أهمية وأهمية ضوابط""".split()}
words = lambda s: {x for x in (stem(w) for w in nz(s).split() if len(w) > 2) if x not in STOP and len(x) > 1}
def pairs(s): W = [stem(w) for w in nz(s).split()]; return {(a, b) for a, b in zip(W, W[1:]) if a not in STOP and b not in STOP and len(a) > 2 and len(b) > 2}
def has(h, ph):
    p = nz(ph); core = re.escape(re.sub(r"^ال", "", p))  # الكلمة الواحدة المعرّفة تُطلب معرّفة: «الدعاء» لا «دعاء نوح على قومه»
    return re.search(r"(?:^| )[وف]?" + (r"[بك]?ال" if p.startswith("ال") and " " not in p else r"[بلك]?(?:ال)?") + core + r"(?= |$)", h)


ATHAR = {"aqeeda": ["التوحيد", "الإيمان بالله", "العقيدة", "الأسماء والصفات", "القضاء والقدر", "اليوم الآخر", "الشرك"],
    "sunna": ["اتباع السنة", "البدعة", "البدع", "الاعتصام بالسنة", "تعظيم السنة", "فهم السلف", "أهل البدع"],
    "ilm": ["طلب العلم", "طالب العلم", "آداب العلم", "فضل العلم", "العلم النافع", "آداب المتعلم"],
    "ibadat": ["قيام الليل", "ذكر الله", "تلاوة القرآن", "تدبر القرآن", "الخشوع", "الدعاء", "الأذكار", "حفظ القرآن"],
    "qulub": ["أعمال القلوب", "تزكية النفس", "تزكية النفوس", "محاسبة النفس", "الإخلاص", "التوكل", "الخوف والرجاء", "أمراض القلوب", "الرياء", "التوبة", "محبة الله"],
    "zuhd": ["الزهد", "الورع", "حب الدنيا", "قصر الأمل", "ذكر الموت", "الدار الآخرة"],
    "akhlaq": ["حسن الخلق", "الأخلاق", "الصدق", "الصبر", "التواضع", "الحياء", "بر الوالدين", "صلة الرحم", "حفظ اللسان", "الغيبة", "الأخوة", "الحلم والأناة"],
    "himma": ["علو الهمة", "الهمة", "اغتنام الوقت", "حفظ الوقت", "قيمة الوقت", "المسارعة إلى الخيرات"],
    "targhib": ["الترغيب والترهيب", "الجنة والنار", "عذاب القبر", "حسن الخاتمة", "سوء الخاتمة", "الاستغفار"],
    "dawa": ["الأمر بالمعروف", "النهي عن المنكر", "الدعوة إلى الله", "نصيحة الولاة", "إنكار المنكر"], "hikam": []}


def s_shubuhat(): return [(x["id"], x["q"], []) for x in (jl("shubuhat.json", {}) or {}).get("items", []) if not x.get("hidden") and x.get("st") != "draft"]
def s_khutab():  # العنوان، ومن الكلمات الدالة العبارات المركبة التي في العنوان شيء من ألفاظها («عيد الفطر» لا «العيد» ولا «العمل الصالح»)
    return [(x["s"], x["t"], [k for k in x.get("kw") or [] if " " in k.strip() and words(k) & words(x["t"]) and words(k) - {"عمل"}]) for x in (jl("khutab/index.json", {}) or {}).get("items", []) if x.get("st") == "ok"]
def s_athar(): return [(t["k"], "", ATHAR.get(t["k"], [])) for t in (jl("athar/_index.json", {}) or {}).get("topics", [])]
def s_tafsir():
    S = {s.get("n") or s.get("id"): s.get("name") or s.get("t") for s in (jl("quran/quran.json", {}) or {}).get("suras", [])}
    return [(str(s), "", ["سورة " + re.sub(r"^سوره ", "", nz(nm))]) for s, nm in ((x[0], S.get(x[0])) for x in (jl("tafsir/toc.json", {}) or {}).get("s", [])) if nm]
def s_bidaya():  # «البداية»: الدروس المعتمدة وحدها
    out = []
    for i, v in ((jl("bidaya/index.json", {}) or {}).get("lessons") or {}).items():
        if v.get("st") == "ok": out.append((i, (jl("bidaya/l/%s.json" % i, {}) or {}).get("t") or "", []))
    return [x for x in out if x[1]]
SECS = {"shubuhat": s_shubuhat, "khutab": s_khutab, "athar": s_athar, "tafsir": s_tafsir, "bidaya": s_bidaya}


def clean(t): return re.sub(r"\s*\(?\*+\)?", "", re.sub(r"^(?:[\s\-–—:٠-٩۰-۹0-9.()]+|[أ-ي]\s*[-–]\s+)+", "", t)).strip() or t


def units(frm):
    """عناوين الجديد: [(تاريخ الإضافة، نوعه، معرّفه، عنوان المصدر، مؤلفه، الصفحة، العنوان المطابَق)]"""
    import mawsua as M
    U, seen = [], set()
    for a, k in M.art_items():
        if (a.get("ad") or "") >= frm: U.append((a["ad"], k, a["id"], a["t"], M.AUTH.get(a.get("a"), ""), 1, a["t"]))
    for b in M.CAT["books"]:
        if max(b.get("added") or "", b.get("pubAt") or "") < frm or not M.is_src_book(b) or M.note_only(b): continue
        t = b.get("setTitle") or b["title"]; o = (max(b["added"], b.get("pubAt") or ""), M.book_kind(b), b["id"], t, M.AUTH.get(b.get("authorId"), ""))
        if (b.get("set") or b["id"]) not in seen: seen.add(b.get("set") or b["id"]); U.append(o + (1, t))
        for c in ((jl("books/%s.json" % b["id"]) or jl("../vols/%s.json" % b["id"]) or {}).get("toc") or []):
            if isinstance(c.get("p"), int) and 6 <= len(c.get("t") or "") <= 140: U.append(o + (c["p"], c["t"]))
    return U, [a["t"] for a, _ in M.art_items()]


def match(topic, phrases, U, idf):
    tw = {w for w in words(topic) if w in idf}; tot = sum(idf[w] for w in tw); R = {}
    for u, h, hw in U:
        s = 0
        if tw:
            c = tw & hw; g = sum(idf[w] for w in c)
            near = pairs(topic) & pairs(u[6])                                           # عبارة بعينها: «العذر بالجهل»
            if len(c) >= 2 and g >= 8 and (g >= .5 * tot or near and g >= .35 * tot): s = g                # أو كلمتان دالتان فأكثر، وهما أكثر الموضوع
            elif len(tw) <= 2 and len(c) == len(tw) and len(hw) <= 4 and g >= 4: s = g  # موضوع من كلمة أو كلمتين: يوافقه عنوان قصير
        if not s and any(has(h, p) for p in phrases): s = 6 + 6 / (1 + len(hw))
        if s and (u[2] not in R or s > R[u[2]][0]): R[u[2]] = (s, u)
    best = sorted(R.values(), key=lambda x: (-x[0], x[1][2]))[:PER]
    return sorted((u for _, u in best), key=lambda u: u[0], reverse=True)


def main():
    frm = max(SINCE, (datetime.date.today() - datetime.timedelta(days=DAYS)).isoformat()); raw, titles = units(frm); df = collections.Counter()
    for t in titles: df.update(words(t))
    N = len(titles) or 1; idf = {w: math.log(N / n) for w, n in df.items()}; U = [(u, nz(u[6]), words(u[6])) for u in raw]
    print("الجديد منذ %s: %d مصدرًا، %d عنوانًا" % (frm, len({u[2] for u in raw}), len(U))); os.makedirs(OUT, exist_ok=True)
    for sec, f in SECS.items():
        it, m = f(), {}
        for i, topic, ph in it:
            L = match(topic, ph, U, idf)
            if L: m[i] = [dict({"b": u[2], "t": u[3], "a": u[4], "p": u[5], "s": u[1], "at": u[0]}, **({"h": clean(u[6])} if u[6] != u[3] else {})) for u in L]
        print("  %s: %d مادة من %d، %d رابطًا" % (sec, len(m), len(it), sum(map(len, m.values()))))
        if "--dry" in sys.argv:
            T = {i: t or "، ".join(p[:2]) for i, t, p in it}
            for i, L in m.items(): print("   #", T[i][:80]); [print("       ", x["at"], x["s"], x["t"][:60], "|", x.get("h", "")[:70], x["p"]) for x in L]
            continue
        p = os.path.join(OUT, sec + ".json"); old = jl("jadid/%s.json" % sec, {}) or {}
        if old.get("m") != m: json.dump({"note": "tools/jadid-link.py", "at": datetime.date.today().isoformat(), "m": m}, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=1)


if __name__ == "__main__": main()
