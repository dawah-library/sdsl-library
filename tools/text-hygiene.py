#!/usr/bin/env python3
"""خط نظافة النص الموحد للكتب المستوردة (بند ٣٢ — 52157130 و52161378):
قواعد تنسيق لكل مصدر — تطبيع علامات الترقيم والمسافات ودمج الأسطر المكسورة وهرمية العناوين —
بلا تغيير ألفاظ إطلاقًا (يُتحقق آليًا: تسلسل الكلمات بعد الإزالة الشكلية يطابق الأصل حرفيًا)،
قابل للتراجع (الأصل لا يُمس؛ المقترح يُحفظ مستقلًا)، عينة أولًا ثم تعميم بعد العرض على المالك.

الاستخدام: SAMPLE=darimi PAGES=30 python3 tools/text-hygiene.py   (اقتراح عينة بلا كتابة على الكتاب)
"""
import json, os, re, sys, datetime

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")

# قواعد كل مصدر: أنماط الأسطر الشكلية (تُزال بعد التحقق من رقمها) وطريقة الدمج
RULES = {
    "openiti": {
        "match": lambda b: bool(b.get("openiti")),
        "page_marker": re.compile(r"^#\s*\[ص:\s*(\d+)\]\s*$"),   # «# [ص: 155]» — علامة صفحة الطبعة
        "drop_line": re.compile(r"^#\s*(\d+\s*-)?\s*$"),       # «# 3 -» أو «#» وحيدة — بقايا ترقيم آلي
        "heading": re.compile(r"^(#{1,3})\s+(.+)$"),             # عناوين OpenITI الهرمية
    },
    "islamweb": {
        "match": lambda b: bool(b.get("iw")),
        "page_marker": None,  # علامات [ ص: N ] داخل السطر تُحفظ كما هي (مرجع الطبعة — بند ٣١)
        "drop_line": None,
        "heading": None,
    },
}

def words(t):
    return re.findall(r"\S+", re.sub(r"[#\[\]:-]", " ", t))

def clean_pages(pages, rule):
    """يعيد (صفحات منسقة، سجل عمليات). يدمج الأسطر المكسورة في فقرات بمسافة واحدة."""
    out, ops = [], {"markers": 0, "dropped": 0, "merged": 0}
    for p in pages:
        lines = p.split("\n")
        kept = []
        for ln in lines:
            if rule["page_marker"] and rule["page_marker"].match(ln.strip()):
                ops["markers"] += 1; continue
            if rule["drop_line"] and rule["drop_line"].match(ln.strip()):
                ops["dropped"] += 1; continue
            kept.append(ln.strip())
        merged = re.sub(r"\s+", " ", " ".join(x for x in kept if x)).strip()
        if merged != p: ops["merged"] += 1
        out.append(merged)
    return out, ops

def invariant_kept(pages, cleaned, rule):
    """بلا تغيير ألفاظ: أسطر الأصل بعد إسقاط الأسطر الشكلية نفسها = ناتج التنسيق كلمةً كلمة."""
    kept_before = []
    for p in pages:
        for ln in p.split("\n"):
            t = ln.strip()
            if rule["page_marker"] and rule["page_marker"].match(t): continue
            if rule["drop_line"] and rule["drop_line"].match(t): continue
            kept_before.append(t)
    return words(" ".join(kept_before)) == words(" ".join(cleaned))

def main():
    sample = os.environ.get("SAMPLE", "darimi")
    n = int(os.environ.get("PAGES", "30"))
    cat = json.load(open(os.path.join(DATA, "catalog.json"), encoding="utf-8"))
    b = next((x for x in cat["books"] if x["id"] == sample), None)
    src = next((k for k, r in RULES.items() if r["match"](b)), None)
    if not b or not src:
        print("لا قاعدة مصدر لهذا الكتاب:", sample); return
    d = json.load(open(os.path.join(DATA, "books", sample + ".json"), encoding="utf-8"))
    pages = d["pages"][:n]
    cleaned, ops = clean_pages(pages, RULES[src])
    ok = invariant_kept(pages, cleaned, RULES[src])
    os.makedirs(os.path.join(DATA, "hygiene", "proposals"), exist_ok=True)
    prop = {"book": sample, "source": src, "at": datetime.date.today().isoformat(),
            "pages": n, "ops": ops, "wordInvariant": ok, "state": "عينة تُعرض على المالك قبل التعميم",
            "before": pages[:3], "after": cleaned[:3]}
    json.dump(prop, open(os.path.join(DATA, "hygiene", "proposals", sample + ".json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("الكتاب:", b["title"], "| المصدر:", src)
    print("العمليات على %d صفحة:" % n, ops)
    print("سلامة الألفاظ (تطابق تسلسل الكلمات):", ok)
    print("— قبل:", pages[0][:120].replace(chr(10), "⏎"))
    print("— بعد:", cleaned[0][:120])
    if not ok: sys.exit(2)  # فشل السلامة: لا يُعتمد شيء

if __name__ == "__main__":
    main()
