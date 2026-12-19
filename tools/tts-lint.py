#!/usr/bin/env python3
"""فحص نص الكتاب المسموع قبل تسجيله (ضوابط ٥ ديسمبر ٢٠٢٦، docs/tts-rules.md).

يبني نص كل صفحة كما يُرسل إلى الصوت (tools/tts.py: الحواشي والتخريج والاختصارات والتشكيل)، ويعدّ العيوب:
المانعة (لا تُسجَّل الصفحة معها) والتنبيهات. ويعرض نماذج من التخريج كما سيُسمع.

    python3 tools/tts-lint.py <id> [--pages 20,22] [--show] [--all]
يخرج برمز ١ إن وُجد عيب مانع.
"""
import argparse
import collections
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import tts  # noqa: E402


def page_text(bid, pages, p):
    raw = pages[p - 1]
    if not isinstance(raw, str) or tts.skip_page(bid, p, len(pages), raw):
        return ""
    return tts.speakable(tts.clean(tts.tashkeel_text(bid, p, raw)), p <= max(6, len(pages) // 25))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("id")
    ap.add_argument("--pages", default="")
    ap.add_argument("--show", action="store_true", help="اطبع نص الصفحات المحددة كما يُسمع")
    ap.add_argument("--all", action="store_true", help="كل المواضع لا ثلاثة من كل عيب")
    a = ap.parse_args()
    st = tts.jload(os.path.join(tts.AUD, "_settings.json"), {})
    tts.TAKHRIJ = st.get("takhrij") or tts.TAKHRIJ
    tts.LEX = [x for x in tts.jload(os.path.join(tts.AUD, "_lexicon.json"), {}).get("words", []) if len(x) == 2 and x[0]]
    tts.NAMES = [x for x in tts.jload(os.path.join(tts.AUD, "_names.json"), {}).get("words", []) if len(x) == 2 and x[0]]
    sh = tts.shard(a.id)
    if not sh:
        sys.exit("الكتاب غير موجود: " + a.id)
    pages = sh.get("pages") or []
    sel = [int(x) for x in a.pages.split(",") if x.strip()] or range(1, len(pages) + 1)
    blk, wrn, tk = collections.defaultdict(list), collections.defaultdict(list), []
    for p in sel:
        tx = page_text(a.id, pages, p)
        if a.show:
            print("=== ص%d\n%s\n" % (p, tx))
        b, w = tts.lint(tx)
        for n, s in b: blk[n].append((p, s))
        for n, s in w: wrn[n].append((p, s))
        tk += [(p, m.group(0)) for m in re.finditer(r"(?:رواه [^.]{2,120}|وهو حديث [^.]{2,40})\.", tts._DIA.sub("", tx))]
    print("الكتاب %s: %d صفحة مفحوصة" % (a.id, len(sel)))
    for title, d in (("عيوب مانعة", blk), ("تنبيهات", wrn)):
        print("\n## %s: %d" % (title, sum(len(v) for v in d.values())))
        for n, v in d.items():
            print("- %s: %d صفحة (%s)" % (n, len(v), "، ".join(str(p) for p, _ in v[:15])))
            for p, s in (v if a.all else v[:3]):
                print("    ص%d: …%s…" % (p, s.replace("\n", " ")))
    print("\n## التخريج كما يُسمع: %d موضعًا، نماذج:" % len(tk))
    for p, s in tk[:8]:
        print("    ص%d: %s" % (p, s))
    sys.exit(1 if blk else 0)


if __name__ == "__main__":
    main()
