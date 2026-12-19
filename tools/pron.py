#!/usr/bin/env python3
"""مساعد النطق للقراءة الصوتية عند الطلب: تنظيف النص وتطبيق قاموس النطق data/audio/_lexicon.json، وبصمة النص (FNV-1a على وحدات UTF-16) تطابق دالة المتصفح."""
import json, os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AR = "\u0621-\u064A"
SYMS = [("ﷺ", " صلى الله عليه وسلم "), ("﷽", " بسم الله الرحمن الرحيم "), ("ﷻ", " جل جلاله ")]
def lex():
    p = os.path.join(ROOT, "data", "audio", "_lexicon.json")
    w = json.load(open(p, encoding="utf-8")).get("words", []) if os.path.exists(p) else []
    return sorted([x for x in w if len(x) == 2 and x[0]], key=lambda x: -len(x[0]))
def speakable(t, L=None):
    t = re.sub("[\U0001F300-\U0001FAFF\u2600-\u27BF\uFE0F]", "", str(t or ""))
    for a, b in SYMS: t = t.replace(a, b)
    for w, r in (L if L is not None else lex()):
        pre = "" if " " in w or len(w) < 3 else "(?:[وفبلك](?=" + re.escape(w[0]) + "))?"
        t = re.sub("(?<![" + AR + "])(" + pre + ")" + re.escape(w) + "(?![" + AR + "])", lambda m: m.group(1) + r, t)
    t = re.sub(r"[﴿﴾]", " ", t)
    return re.sub(r"[ \t]+", " ", t).strip()
def fnv(s):
    b = s.encode("utf-16-le"); h = 2166136261
    for i in range(0, len(b), 2):
        h ^= b[i] | (b[i + 1] << 8); h = (h * 16777619) & 0xFFFFFFFF
    return format(h, "x")
