#!/usr/bin/env python3
"""حواشي الكتب المستوردة بصيغة «(^١)» (طلب المدير، ٢٢ ديسمبر ٢٠٢٦: «فيض الجليل على متن الدليل» للقعيمي).

في هذه الكتب المتنُ أعلى الصفحة، وتعليقات المؤلف بعد سطر فارغ بأرقام «(^١)»، وتتمة الحاشية من الصفحة السابقة سطرٌ يبدأ بـ«=».
لكن بلا سطر الشرطات ____ الذي يفصل به القارئ الحواشي، فكانت التعليقات تظهر فقرات ممزوجة بالمتن.
هذه الأداة (حتمية، بلا نموذج، لا تغيّر حرفًا من الكلام):
  - تضع «____» قبل كتلة الحواشي (أول سطر فارغ يليه «(^ن)» أو «=») فتظهر التعليقات في الحاشية كما في المطبوع؛
  - تحوّل «(^ن)» إلى «(ن)» في المتن والحاشية فتصير أرقام الحواشي تفاعلية (تفتح التعليق، ورقم الحاشية يعيد إلى موضعه)؛
  - والرقم الواقف وحده في سطر (بعد عنوان مثلًا) يُضم إلى السطر الذي قبله.
الصفحات بلا كتلة حواشي (المقدمات وما شابهها) لا تُمس.
الاستعمال: python3 tools/fn-caret.py <id>... [--apply]   (بلا --apply: تقرير فقط)
"""
import json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CAR = re.compile(r"\(\^([\d٠-٩]{1,3})\)")
FNSTART = re.compile(r"\n[ \t]*\n(?=[ \t]*(?:\(\^[\d٠-٩]{1,3}\)|=))")


def fix_page(p):
    p = p or ""
    if re.search(r"^\s*_{4,}\s*$", p, re.M) or "(^" not in p and "\n=" not in p: return p, False
    m = FNSTART.search(p)
    body, fns = (p[:m.start()], p[m.end():]) if m else (p, "")
    body = CAR.sub(r"(\1)", body)
    lines = []
    for l in body.split("\n"):
        if re.fullmatch(r"\s*\([\d٠-٩]{1,3}\)\s*", l) and lines and lines[-1].strip():
            lines[-1] = lines[-1].rstrip() + " " + l.strip()  # رقم حاشية واقف وحده بعد عنوان
        else: lines.append(l)
    body = "\n".join(lines).rstrip()
    if not fns: return body, body != p
    fns = CAR.sub(r"(\1)", fns).strip()
    return body + "\n____\n" + fns, True


def main():
    a = [x for x in sys.argv[1:] if not x.startswith("--")]; apply = "--apply" in sys.argv
    for bid in a:
        path = next((x for x in (os.path.join(ROOT, "vols", bid + ".json"), os.path.join(ROOT, "data", "books", bid + ".json")) if os.path.exists(x)), None)
        if not path: print("لا نص:", bid); continue
        raw = open(path, encoding="utf-8").read(); d = json.loads(raw); P = d.get("pages") or []; n = 0
        for i, p in enumerate(P):
            q, ch = fix_page(p)
            if ch and q != p: P[i] = q; n += 1
        print("%s: %d صفحة من %d" % (bid, n, len(P)))
        if apply and n:
            with open(path, "w", encoding="utf-8") as f:
                json.dump(d, f, ensure_ascii=False, **({"indent": 1} if raw.lstrip().startswith("{\n") else {"separators": (",", ":")}))


if __name__ == "__main__":
    main()
