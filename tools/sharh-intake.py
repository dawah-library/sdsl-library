#!/usr/bin/env python3
"""استقبال تفريغات شرح الشيخ ياسر على مسلم: نشر النسخة المصورة أولًا (شرط المالك 50781383).

يأخذ PDF من ocr-inbox/sharh-muslim/ و:
1) ينسخه إلى pdf/<id>.pdf (workflow r2.yml يرفعه ويولد صور الصفحات تلقائيًا عند الدفع).
2) يسجله في data/catalog.json ككتاب مصور قائم بذاته (printed, pdf:r2, imgN) بجانب الكتاب المدمج.
3) ينشئ shard نصيًا فارغ الصفحات؛ كل صفحة تعرض «يمكنك رؤيتها في النسخة المصورة» حتى يكتمل النص.
ثم يُحوَّل نصه على الكتاب نفسه عبر ocr.yml (workflow_dispatch reocr=<id>)، وبعدها يُدمج.

الاستعمال: python3 tools/sharh-intake.py <مسار PDF> "<عنوان الجزء>" [id]
"""
import json, os, re, shutil, subprocess, sys, hashlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
MERGED = "p1f08a935"  # الكتاب المدمج: تعليقات على شرح النووي لصحيح مسلم

def pages_count(pdf):
    out = subprocess.run(["pdfinfo", pdf], capture_output=True, text=True).stdout
    m = re.search(r"^Pages:\s+(\d+)", out, re.M)
    if not m: sys.exit("تعذر عد صفحات الملف (pdfinfo)")
    return int(m.group(1))

def main():
    src, part = sys.argv[1], sys.argv[2]
    bid = sys.argv[3] if len(sys.argv) > 3 else "p" + hashlib.md5(src.encode()).hexdigest()[:8]
    n = pages_count(src)
    catp = os.path.join(DATA, "catalog.json")
    cat = json.load(open(catp, encoding="utf-8"))
    if any(b["id"] == bid for b in cat["books"]): sys.exit("المعرّف مسجل: " + bid)
    shutil.copyfile(src, os.path.join(ROOT, "pdf", bid + ".pdf"))
    shard = {"id": bid, "pages": [""] * n, "toc": [], "pl": ["ص %d" % i for i in range(1, n + 1)], "pmap": list(range(1, n + 1))}
    json.dump(shard, open(os.path.join(DATA, "books", bid + ".json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    cat["books"].append({
        "id": bid, "title": "تفريغ شرح النووي لصحيح مسلم — " + part, "type": "book", "col": "dawah",
        "topicId": "t13", "authorId": "a2", "printed": True, "pdf": "r2", "imgN": n, "tags": ["tafrigh"],
        "sharh": "muslim", "source": "نسخة مصورة من التفريغ كما رُفعت؛ تُدمج تعليقاتها في الكتاب المدمج " + MERGED,
        "added": __import__("datetime").date.today().isoformat()})
    json.dump(cat, open(catp, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(json.dumps({"id": bid, "pages": n}, ensure_ascii=False))

if __name__ == "__main__":
    main()
