#!/usr/bin/env python3
"""أداة دائمة: إعادة بناء books-intake/_meta.json من مجلدات books-intake.

القاعدة: لا يُحذف مدخل قائم أبدًا؛ يُضاف الناقص ويُصحَّح الموجود إن اختلف عن book.json.
site: من book.json إن وُجد، وإلا فالمحفوظ في _meta، وإلا «مُبين» إن ذُكر في الملاحظة، وإلا «مكتبة الدعوة».
"""
import glob
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BI = os.path.join(ROOT, "books-intake")
MP = os.path.join(BI, "_meta.json")


def main():
    meta = {}
    if os.path.exists(MP):
        meta = json.load(open(MP, encoding="utf-8"))
    before = len(meta)
    added, changed = [], []
    for d in sorted(glob.glob(os.path.join(BI, "p*"))):
        bj = os.path.join(d, "book.json")
        if not os.path.isfile(bj):
            continue
        try:
            b = json.load(open(bj, encoding="utf-8"))
        except ValueError as e:
            print("::warning::book.json غير صالح:", bj, e)
            continue
        pid = b.get("owner_id") or os.path.basename(d)
        old = meta.get(pid) or {}
        note = b.get("note") or ""
        site = b.get("site") or old.get("site") or ("مُبين" if "مُبين" in note else "مكتبة الدعوة")
        entry = {
            "section": b.get("section") or old.get("section") or "",
            "site": site,
            "title": b.get("title") or old.get("title") or "",
            "pages": int(b.get("pages") or old.get("pages") or 0),
            "vols": int(b.get("volumes") or old.get("vols") or 1),
        }
        if old != entry:
            meta[pid] = entry
            (added if not old else changed).append(pid)
    if len(meta) < before:
        sys.exit("::error::رفض: العدد نقص من %d إلى %d" % (before, len(meta)))
    with open(MP, "w", encoding="utf-8") as fh:
        json.dump(meta, fh, ensure_ascii=False, separators=(",", ":"))
    print("قبل %d، بعد %d، مضاف %d %s، مصحَّح %d %s" % (before, len(meta), len(added), added[:20], len(changed), changed[:20]))
    if not added and not changed:
        print("لا تغيير")


if __name__ == "__main__":
    main()
