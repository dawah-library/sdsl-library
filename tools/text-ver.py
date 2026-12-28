#!/usr/bin/env python3
"""بصمات النصوص في نسخة النشر (يشغّله cf-deploy.yml قبل الرفع، ولا تُحفظ مخرجاته في المستودع):
data/tv.json {معرّف الكتاب: بصمة محتوى ملفه}، يطلب بها القارئ النص (BV في app.js)، فأي تصحيح ولو لم يغيّر حجم الملف يصل فورًا؛
data/catalog-v.json {"v": الإصدار-بصمة الفهرس}، فلا يبقى فهرس قديم إن عُدّل دون رفع رقمه."""
import concurrent.futures as cf, hashlib, json, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def h(p):
    with open(p, "rb") as f: return hashlib.sha1(f.read()).hexdigest()[:8]
def ver(b):
    p = os.path.join(ROOT, "vols" if b.get("vf") else "data/books", b["id"] + ".json")
    return b["id"], h(p) if os.path.exists(p) else None
def main():
    D = os.path.join(ROOT, "data"); c = json.load(open(os.path.join(D, "catalog.json"), encoding="utf-8"))
    with cf.ThreadPoolExecutor(8) as ex: v = {i: x for i, x in ex.map(ver, c["books"]) if x}
    json.dump(v, open(os.path.join(D, "tv.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    json.dump({"v": "%s-%s" % (c["version"], h(os.path.join(D, "catalog.json")))}, open(os.path.join(D, "catalog-v.json"), "w"))
    print("بصمات %d كتاب من %d" % (len(v), len(c["books"])))
if __name__ == "__main__": main()
