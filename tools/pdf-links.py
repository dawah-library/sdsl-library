#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# طبقة روابط تفاعلية فوق الكتب المصورة (66673024 + 66674324): كل صفحة مصورة تربط بصفحة النص المقابلة في الموقع.
# الاستخدام التجريبي: python3 tools/pdf-links.py <book-id> <output.pdf>  (يسحب book.pdf من R2 بأسرار البيئة، بلا استبدال)
import json, os, sys, re
sys.path.insert(0, os.path.dirname(__file__))

ORIGIN = "https://dawahlibrary.org"

def load_book(bid):
    cat = json.load(open(os.path.join(os.path.dirname(__file__), "..", "data", "catalog.json"), encoding="utf-8"))
    for b in cat["books"]:
        if b["id"] == bid:
            return b
    raise SystemExit("كتاب غير موجود: " + bid)

def pdf_page_for(b, p):
    off = int(b.get("pdfOffset") or 0)
    pmap = b.get("pmap")
    if pmap and p - 1 < len(pmap) and pmap[p - 1]:
        return pmap[p - 1] + off
    pl = b.get("pl")
    if b.get("pdfByLabel") and pl and p - 1 < len(pl):
        m = re.search(r"(\d+)\s*$", pl[p - 1] or "")
        if m:
            return int(m.group(1)) + off
    return p + off

def text_page_for(b, n):
    N = len(b.get("pages") or []) or int(b.get("n") or 1)
    best, bd = 1, 1e9
    for p in range(1, N + 1):
        d = abs(pdf_page_for(b, p) - n)
        if d < bd:
            bd, best = d, p
            if not d:
                break
    return best

def main():
    bid, outp = sys.argv[1], sys.argv[2]
    b = load_book(bid)
    src = "/tmp/pilot-src.pdf"
    if os.environ.get("R2_ACCOUNT_ID"):
        import boto3
        s3 = boto3.client("s3",
            endpoint_url="https://" + os.environ["R2_ACCOUNT_ID"] + ".r2.cloudflarestorage.com",
            aws_access_key_id=os.environ["R2_ACCESS_KEY_ID"],
            aws_secret_access_key=os.environ["R2_SECRET_ACCESS_KEY"])
        s3.download_file(os.environ["R2_BUCKET"], f"books/{bid}/book.pdf", src)
    else:
        # بلا مفاتيح في GitHub: رمز OIDC يثبت هوية المهمة والموقع يعطي رابط تنزيل موقعًا (مثل r2-store.py)
        import urllib.request
        u = os.environ["ACTIONS_ID_TOKEN_REQUEST_URL"] + "&audience=sdsl-library"
        r = urllib.request.Request(u, headers={"Authorization": "bearer " + os.environ["ACTIONS_ID_TOKEN_REQUEST_TOKEN"]})
        tok = json.loads(urllib.request.urlopen(r, timeout=30).read())["value"]
        import base64
        claims = json.loads(base64.urlsafe_b64decode(tok.split(".")[1] + "==").decode())
        print("  مطالبات الرمز:", {k: claims.get(k) for k in ("aud", "repository", "ref", "iss", "event_name")})
        # Cloudflare يحجب بصمة متصفح urllib الافتراضية (خطأ 1010) قبل وصول الطلب إلى الدالة؛ نرسل بصمة متصفح عادية
        r2 = urllib.request.Request("https://dawahlibrary.org/api/r2put?pdf=" + bid, headers={"Authorization": "Bearer " + tok, "User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36"})
        try:
            url = json.loads(urllib.request.urlopen(r2, timeout=30).read())["url"]
        except urllib.error.HTTPError as he:
            raise SystemExit("رفض الموقع: " + str(he.code) + " " + he.read().decode()[:200])
        urllib.request.urlretrieve(url, src)

    from pypdf import PdfReader, PdfWriter
    from pypdf.generic import ArrayObject, DictionaryObject, FloatObject, NameObject, NumberObject, TextStringObject
    r, w = PdfReader(src), PdfWriter()
    N = len(r.pages)
    links = 0
    for i, page in enumerate(r.pages, start=1):
        tp = text_page_for(b, i)
        mb = page.mediabox
        x0, y0, x1, y1 = float(mb.left), float(mb.bottom), float(mb.right), float(mb.top)
        strip = max(18.0, (y1 - y0) * 0.04)
        # شريط سفلي: صفحة النص المقابلة — وشريط علوي في أول صفحة: بطاقة الكتاب في الموقع
        annots = [((x0, y0, x1, y0 + strip), f"{ORIGIN}/book/{bid}/{tp}", f"صفحة النص {tp} من هذا الكتاب في مكتبة الدعوة السلفية — انسخ وابحث وشجّر من هناك")]
        if i == 1:
            annots.append(((x0, y1 - strip, x1, y1), f"{ORIGIN}/book/{bid}/1", "بطاقة الكتاب في مكتبة الدعوة السلفية"))
        for rect, uri, tip in annots:
            a = DictionaryObject()
            a.update({
                NameObject("/Type"): NameObject("/Annot"),
                NameObject("/Subtype"): NameObject("/Link"),
                NameObject("/Rect"): ArrayObject([FloatObject(v) for v in rect]),
                NameObject("/Border"): ArrayObject([NumberObject(0), NumberObject(0), NumberObject(0)]),
                NameObject("/Contents"): TextStringObject(tip),
                NameObject("/A"): DictionaryObject({
                    NameObject("/S"): NameObject("/URI"),
                    NameObject("/URI"): TextStringObject(uri),
                }),
            })
            page.setdefault(NameObject("/Annots"), ArrayObject()).append(a)
            links += 1
        w.add_page(page)
    w.add_metadata({"/Title": (b.get("title") or bid) + " — نسخة مصورة تفاعلية (روابط لمواضع النص في مكتبة الدعوة السلفية)"})
    with open(outp, "wb") as f:
        w.write(f)
    print(json.dumps({"book": bid, "pages": N, "links": links, "offset": b.get("pdfOffset") or 0}, ensure_ascii=False))

if __name__ == "__main__":
    main()
