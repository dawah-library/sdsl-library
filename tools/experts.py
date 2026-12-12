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


if __name__ == "__main__":
    a = sys.argv[1:]
    if "--json" in a:  # للمطابقة مع lib/experts.js
        print(json.dumps({e["id"]: prompt(e["id"], ["أ", "ب"]) for e in reg().get("experts", [])}, ensure_ascii=False))
    elif a:
        print(prompt(a[0], authors()) or "لا خبير بهذا المعرف")
    else:
        for e in reg().get("experts", []):
            print(e["id"].ljust(18), e["name"], "—", e["title"])
