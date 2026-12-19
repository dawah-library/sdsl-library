#!/usr/bin/env python3
"""جلب ملف PDF من رابط Google Drive مشارك (أي شخص لديه الرابط) إلى ملف محلي، بلا مفاتيح ولا حساب.

الاستعمال من الشيفرة: download(url, dest) تُرجع (True, عدد البايتات) أو تُلقي DriveError برسالة عربية واضحة.
الاستعمال من الطرفية للاختبار:  python3 tools/drive_fetch.py <رابط> <ملف_الوجهة> [--head]   (--head يقرأ أول الملف فقط)

يدعم روابط: drive.google.com/file/d/<id>/view، و open?id=<id>، و uc?id=<id>، ويرفض المجلدات برسالة.
يمر بصفحة «تعذر فحص الفيروسات» للملفات الكبيرة (نموذج التأكيد)، ويتحقق أن الناتج PDF فعلًا (%PDF).
"""
import http.cookiejar, os, re, sys, urllib.error, urllib.parse, urllib.request, html

UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36"
NOT_SHARED = "الرابط غير مشارك أو غير موجود: افتح الملف في Google Drive واختر «مشاركة» ثم «أي شخص لديه الرابط» (مشاهد)، ثم الصق الرابط مجددًا."


class DriveError(Exception):
    pass


def file_id(url):
    u = (url or "").strip()
    if "drive.google.com/drive/folders" in u or "/folders/" in u:
        raise DriveError("الرابط لمجلد لا لملف: الصق رابط ملف PDF واحد (أو ضع كل كتاب برابطه).")
    if "docs.google.com" in u and "/document/" in u:
        raise DriveError("الرابط لمستند Google Docs لا لملف PDF: نزّله PDF أولًا أو ارفع ملف PDF إلى Drive.")
    m = re.search(r"/file/d/([A-Za-z0-9_-]{10,})", u) or re.search(r"[?&]id=([A-Za-z0-9_-]{10,})", u)
    if not m:
        raise DriveError("لم أتعرف على الرابط: الصق رابط مشاركة ملف من Google Drive (يبدأ بـ drive.google.com/file/d/…).")
    return m.group(1)


def _open(opener, url, tries=3):
    last = None
    for _ in range(tries):
        try:
            return opener.open(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=60)
        except urllib.error.HTTPError as e:
            if e.code in (404, 403, 401):
                raise DriveError(NOT_SHARED)
            last = e
        except Exception as e:  # شبكة عابرة
            last = e
    raise DriveError("تعذر الاتصال بـ Google Drive: %s" % str(last)[:120])


def download(url, dest, head_only=False, allow_zip=False):
    fid = file_id(url)
    cj = http.cookiejar.CookieJar()
    opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))
    cur = "https://drive.usercontent.google.com/download?id=%s&export=download&confirm=t" % fid
    for hop in range(4):
        r = _open(opener, cur)
        ct = (r.headers.get("content-type") or "").lower()
        if "text/html" not in ct:
            break
        page = r.read(400000).decode("utf-8", "ignore")
        if "accounts.google.com" in page and "ServiceLogin" in page or "You need access" in page or "Request access" in page:
            raise DriveError(NOT_SHARED)
        form = re.search(r'<form[^>]+action="([^"]+)"[^>]*>(.*?)</form>', page, re.S)
        if not form:
            raise DriveError(NOT_SHARED)
        qs = {k: html.unescape(v) for k, v in re.findall(r'name="([^"]+)"\s+value="([^"]*)"', form.group(2))}
        cur = html.unescape(form.group(1)) + "?" + urllib.parse.urlencode(qs)
    else:
        raise DriveError("تعذر تجاوز صفحة التأكيد في Google Drive؛ جرّب رفع الملف يدويًا أو شارك الملف بصلاحية أوسع.")
    first = r.read(1024)
    if not (first.startswith(b"%PDF") or (allow_zip and first.startswith(b"PK"))):
        raise DriveError("الملف المجلوب ليس PDF (النوع: %s). هذه الخانة تدعم ملفات PDF فقط." % (ct.split(";")[0] or "غير معروف"))
    n = len(first)
    if head_only:
        return True, n
    with open(dest, "wb") as out:
        out.write(first)
        while True:
            b = r.read(1 << 20)
            if not b:
                break
            out.write(b); n += len(b)
    if n < 2048:
        raise DriveError("الملف المجلوب صغير جدًا (%d بايت): تحقق من الرابط." % n)
    return True, n


if __name__ == "__main__":
    if len(sys.argv) < 3:
        print(__doc__); sys.exit(2)
    try:
        ok, n = download(sys.argv[1], sys.argv[2], head_only="--head" in sys.argv)
        print("OK", n)
    except DriveError as e:
        print("خطأ:", e); sys.exit(1)
