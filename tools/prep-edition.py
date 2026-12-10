#!/usr/bin/env python3
"""تحليل آلي مجاني لبيانات الطبعة من صفحات العنوان (بند 46: بيانات الطبعة اختيارية بتحليل آلي).

يستخرج من نص الصفحات الأولى (والأخيرة) للكتاب: المحقق، الناشر، رقم الطبعة، سنة النشر
(هجرية/ميلادية) بأنماط نصية فحسب — بلا نماذج ولا مفاتيح ولا إنترنت.

  --pdf FILE   يحوّل الصفحات الأولى والأخيرة من PDF عبر pdftotext ثم يحللها
  --txt FILE   يحلل ملف نص
  --stdin      يقرأ النص من الدخل القياسي
يطبع JSON: {muhaqqiq, nashir, tabaa, sana_h, sana_m, source} — الحقول غير الموجودة تغيب،
و«source» سطر الطبعة المنسق الجاهز لحقل source في الفهرس.
"""
import json, re, subprocess, sys

TA3A = ["الأولى", "الثانية", "الثالثة", "الرابعة", "الخامسة", "السادسة", "السابعة", "الثامنة", "التاسعة", "العاشرة"]
BAD = re.compile(r"(الله|سبحانه|بسم|الحمد|رحمة|صلى|وسلم|الكتاب|المؤلف|تأليف|باب|فصل)")


def clean(s):
    return re.sub(r"\s+", " ", (s or "")).strip(" ،؛:-—.").strip()


def extract(text):
    t = re.sub(r"[‏‎‪-‮⁦-⁩]", "", text or "")
    lines = [l.strip() for l in t.splitlines() if 3 < len(l.strip()) < 90]
    head = "\n".join(lines)
    out = {}

    for ln in lines:  # المحقق يُؤخذ من سطر يبدأ بلفظ التحقيق صراحة حتى لا تُلتقط عبارات المتن
        m = re.match(r"^(?:تحقيق|حقّقه|حققه|حققها|دراسة وتحقيق|تخريج وتحقيق|تعليق|إعداد)\s*:?\s*(?:الشيخ|الدكتور|د\.|أ\.د\.|الأستاذ|فضيلة)?\s*(.{4,60})$", ln)
        if not m:
            continue
        v = clean(m.group(1))
        if re.match(r"^و?(تخريج|تعليق|دراسة|تحقيق|إعداد)[^:]*:\s*", v):
            v = v.split(":", 1)[1].strip()
        v = re.split(r"\s(?:دار|مكتبة|مؤسسة|الطبعة|ط\d|ج\s|\d)", v)[0].strip()
        if v and not BAD.search(v) and not re.search(r"(قال|قلت|شرح|صرف|آيات|كتاب|نص|حديث)", v) and 2 <= len(v.split()) <= 6:
            out["muhaqqiq"] = v
            break

    pubs = re.findall(r"((?:دار|مكتبة|مطابع|مطبعة|مؤسسة|مجمع|مركز|الهيئة|وزارة|جامعة|المعهد)\s[ء-ي][ء-ي\s]{2,45})", head)
    pubs = [clean(p) for p in pubs if not BAD.search(p) and not re.search(r"(أنا|قلت|قال|وهو|وهي)$", p)]
    pubs = [re.split(r"\s(?:الطبعة|ط\d|بيروت|القاهرة|الرياض|جدة|دمشق|الكويت|عمّان|مصر)\b", p)[0].strip() or p for p in pubs]
    if pubs:
        pubs.sort(key=len, reverse=True)
        out["nashir"] = pubs[0]

    m = re.search(r"الطبعة\s*[:ـ]?\s*(%s|\d+)" % "|".join(TA3A), head)
    if m:
        out["tabaa"] = "الطبعة " + m.group(1)

    m = re.search(r"(1[3-4]\d{2})\s*(?:هـ|هجري|ﻫ)", head)
    if m:
        out["sana_h"] = m.group(1) + " هـ"
    m = re.search(r"((?:19|20)\d{2})\s*(?:م|ميلادي)?", head)
    if m:
        out["sana_m"] = m.group(1) + " م"

    parts = []
    if out.get("muhaqqiq"):
        parts.append("تحقيق: " + out["muhaqqiq"])
    if out.get("nashir"):
        parts.append(out["nashir"])
    if out.get("tabaa"):
        parts.append(out["tabaa"])
    sy = [out.get("sana_h"), out.get("sana_m")]
    sy = [x for x in sy if x]
    if sy:
        parts.append("/".join(sy).replace(" هـ/", "هـ/").replace("/" + sy[-1], "/" + sy[-1]) if len(sy) > 1 else sy[0])
    if parts:
        out["source"] = " — ".join(parts) + " (تحليل آلي من صفحات الكتاب)"
    return out


def pdf_text(path):
    info = subprocess.run(["pdfinfo", path], capture_output=True, text=True).stdout
    n = 0
    for line in info.splitlines():
        if line.startswith("Pages:"):
            n = int(line.split()[1])
    txt = subprocess.run(["pdftotext", "-f", "1", "-l", "10", path, "-"], capture_output=True, text=True).stdout
    if n > 12:
        txt += "\n" + subprocess.run(["pdftotext", "-f", str(max(1, n - 2)), "-l", str(n), path, "-"], capture_output=True, text=True).stdout
    return txt


def main():
    a = sys.argv[1:]
    if not a:
        print(__doc__)
        return 2
    if a[0] == "--pdf":
        text = pdf_text(a[1])
    elif a[0] == "--txt":
        text = open(a[1], encoding="utf-8", errors="replace").read()
    elif a[0] == "--stdin":
        text = sys.stdin.read()
    else:
        print(__doc__)
        return 2
    print(json.dumps(extract(text), ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
