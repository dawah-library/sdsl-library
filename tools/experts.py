#!/usr/bin/env python3
"""خبراء المكتبة للأدوات الخلفية (نظير lib/experts.js، والسجل data/experts.json).

- system_for_tool(اسم الأداة): تعليمات الخبير الذي يذكر الأداة في «tools»؛ يستعملها tashjir.gemini
  (المحرك المشترك لنحو ٢١ أداة) وkhutab.py تعليمات نظام (systemInstruction) لكل طلب.
- SDSL_EXPERT=<معرف> يفرض خبيرًا للتشغيل، وSDSL_EXPERTS=0 يوقف الطبقة كلها.
- python3 tools/experts.py <معرف> يطبع تعليمات الخبير؛ و--json لمطابقتها مع lib/experts.js.
"""
import json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_REG = [None]


def reg():
    if _REG[0] is None:
        try:
            _REG[0] = json.load(open(os.path.join(ROOT, "data", "experts.json"), encoding="utf-8"))
        except Exception:
            _REG[0] = {}
    return _REG[0]


def authors(n=12):
    try:
        d = json.load(open(os.path.join(ROOT, "data", "mawsua", "_sources.json"), encoding="utf-8"))
        return list(d.get("opinion_authors") or [])[:n]
    except Exception:
        return []


def by_id(i):
    return next((e for e in reg().get("experts", []) if e.get("id") == i), None)


def for_tool(tool):
    tool = os.path.basename(tool or "")
    e = next((x for x in reg().get("experts", []) if tool in (x.get("tools") or [])), None)
    return e["id"] if e else None


def prompt(i, authors_list=None, no_output=False):
    e = by_id(i)
    if not e:
        return ""
    M = reg().get("manhaj") or {}
    L = ["## " + (M.get("title") or "الهوية المنهجية")]
    L += ["%d. %s" % (k + 1, r) for k, r in enumerate(M.get("rules") or [])]
    if authors_list:
        L.append("مشايخ الدعوة المعتمدون في الترجيح وبيان المنهج: " + "، ".join(authors_list) + ".")
    L += ["", "## الخبير المكلَّف: " + e["name"] + " — " + e["title"], e.get("about", "")]
    if e.get("method"):
        L.append("منهج عملك:")
        L += ["%d. %s" % (k + 1, m) for k, m in enumerate(e["method"])]
    if e.get("checklist"):
        L.append("قبل أن تسلّم الناتج راجعه بهذه القائمة وأصلح ما نقص: " + "؛ ".join(e["checklist"]) + ".")
    if e.get("output") and not no_output:
        L.append("شكل الناتج: " + e["output"])
    if e.get("limits"):
        L.append("حدودك: " + "؛ ".join(e["limits"]) + ".")
    return "\n".join(L)


def system_for_tool(tool=None):
    """تعليمات النظام لأداة خلفية. الأدوات تخرج JSON بصيغتها الخاصة، فيُحذف «شكل الناتج» ويبقى المنهج والفحص."""
    if os.environ.get("SDSL_EXPERTS") == "0":
        return ""
    i = os.environ.get("SDSL_EXPERT") or for_tool(tool or (sys.argv[0] if sys.argv else ""))
    if not i:
        return ""
    return prompt(i, authors(), no_output=True) + "\nالتزم صيغة الإخراج المطلوبة في الطلب نفسه حرفيًّا (JSON أو غيره)، فهي مقدَّمة على كل شكل آخر."


def critic(i):
    """تعليمات الناقد (مرحلة critic؛ نظير critic في lib/experts.js حرفيًّا): جولة ثانية تراجع مسودة الخبير بقائمة فحصه."""
    e = by_id(i)
    if not e: return ""
    return ("أنت ناقد علمي يراجع ما كتبه «" + e["name"] + "». افحص المسودة بهذه القائمة: " + "؛ ".join((e.get("checklist") or []) + ["الالتزام بالهوية المنهجية لمكتبة الدعوة السلفية", "لا نقل بين «» إلا بحروفه من مصدره", "لا قول بلا قائل وموضع"])
            + ". أعد المسودة مصححة كاملة، ثم قائمة قصيرة بما صححته وسببه. لا تضف معلومة ليس لها مصدر في المسودة أو المادة.")


def expert_for_tool(tool=None):
    if os.environ.get("SDSL_EXPERTS") == "0": return ""
    return os.environ.get("SDSL_EXPERT") or for_tool(tool or (sys.argv[0] if sys.argv else ""))


# ===== الموجّه (نظير route في lib/experts.js حرفًا بحرف؛ يفحص تطابقهما tools/check-experts.py) =====
def norm(s):
    s = re.sub(r"[\u064B-\u0652\u0670\u0640]", "", str(s or ""))
    s = re.sub(r"[أإآٱ]", "ا", s).replace("ى", "ي").replace("ة", "ه")
    s = re.sub(r"[^\u0621-\u064Aa-zA-Z0-9 ]+", " ", s)
    return re.sub(r"\s+", " ", s).strip().lower()


def canon(w):
    return re.sub(r"^(?:[وف]?[بك]?ال|[وف]?لل)(?=..)", "", w)


def _vars(w):
    v = {w, canon(w)}
    if re.match(r"^[وف]..", w):
        v.add(w[1:]); v.add(canon(w[1:]))
    return v


def _toks(s):
    return [t for t in norm(s).split(" ") if t]


def scores(q="", mode="", section="", tool=""):
    """درجات الخبراء كلهم مرتبة: [(درجة، معرف، أسباب)]؛ الأداة ١٠ ثم الخدمة ٥ ثم القسم ٣ ثم الكلمات (حتى ٦)."""
    qt = _toks(str(q or "")[:1500]); qv = [_vars(t) for t in qt]; qc = " " + " ".join(canon(t) for t in qt) + " "
    def hit(w):
        k = [canon(t) for t in _toks(w)]
        if not k: return 0
        if len(k) > 1: return 2 if (" " + " ".join(k) + " ") in qc else 0
        c = k[0]
        return 1.5 if any(x == c or (len(c) >= 4 and x.startswith(c) and len(x) - len(c) <= 2) for v in qv for x in v) else 0
    out = []
    for e in reg().get("experts", []):
        s, why = 0, []
        if tool and tool in (e.get("tools") or []): s += 10; why.append("الأداة")
        if mode and mode != "ask" and mode in (e.get("modes") or []): s += 5; why.append("الخدمة")
        if section and section in (e.get("sections") or []): s += 3; why.append("القسم")
        k = sum(hit(w) for w in e.get("kw") or [])
        if k: s += min(k, 6); why.append("الموضوع")
        out.append((s, e["id"], why))
    out.sort(key=lambda x: -x[0])  # ترتيب مستقر كترتيب sort في JS
    return out


def route(q="", mode="", section="", tool=""):
    sc = scores(q, mode, section, tool)
    if sc and sc[0][0] >= 1.5:
        return {"id": sc[0][1], "s": sc[0][0], "why": sc[0][2], "alts": [x[1] for x in sc[1:3] if x[0] >= 1.5]}
    t = " " + norm(q) + " "
    for f in reg().get("fallback") or []:
        if re.search(f["rx"], t): return {"id": f["id"], "s": 1, "why": ["صيغة السؤال"], "alts": [x[1] for x in sc[1:3] if x[0] >= 1.5]}
    return {"id": reg().get("default", "bahith"), "s": 0, "why": ["افتراضي"], "alts": []}


if __name__ == "__main__":
    a = sys.argv[1:]
    if "--route" in a:  # للمطابقة مع route في lib/experts.js: [[q, mode, section], …] من stdin
        print(json.dumps([route(q, m, sec)["id"] for q, m, sec in json.load(sys.stdin)], ensure_ascii=False))
    elif "--json" in a:  # للمطابقة مع lib/experts.js
        print(json.dumps({e["id"]: prompt(e["id"], ["أ", "ب"]) for e in reg().get("experts", [])}, ensure_ascii=False))
    elif a:
        print(prompt(a[0], authors()) or "لا خبير بهذا المعرف")
    else:
        for e in reg().get("experts", []):
            print(e["id"].ljust(18), e["name"], "—", e["title"])
